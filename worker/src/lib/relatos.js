// Erros apanhados sozinhos abrem um pedido na mesma fila dos que as
// pessoas contam, agrupados por assinatura para nao encher o canal.

import { now } from './http.js';
import { notifyDev, errorEmbed } from '../notify.js';
import { medirRelato } from './medidas.js';

/* Quantas pessoas distintas apanharam esta assinatura.

   Duzentas ocorrências de uma pessoa e duzentas de duzentas pessoas contavam
   igual no `n`, e são problemas de gravidade muito diferente. A chave
   primária da tabela faz a distinção sozinha: a mesma pessoa a repetir o
   mesmo erro não acrescenta linha.
   Recebe: env — o ambiente do worker (D1 em env.DB); fp — a assinatura do
   erro (string); userId — o id de quem o apanhou (ou nada, quando não se
   sabe); t — o instante em milissegundos.
   Devolve: { total, novo } — quantas pessoas distintas já apanharam esta
   assinatura e se esta pessoa é nova nela; { total: null, novo: false } sem
   utilizador ou com a base em baixo. */
async function marcarPessoa(env, fp, userId, t) {
  if (!userId) return { total: null, novo: false };
  try {
    // o `changes` diz se esta pessoa é nova nesta assinatura, sem precisar de
    // guardar em lado nenhum quem já foi avisado
    const r = await env.DB.prepare(
      'INSERT OR IGNORE INTO ticket_users (fingerprint, user_id, first_at) VALUES (?, ?, ?)'
    ).bind(fp, userId, t).run();
    const novo = !!(r && r.meta && r.meta.changes);
    const c = await env.DB.prepare(
      'SELECT COUNT(*) AS n FROM ticket_users WHERE fingerprint = ?'
    ).bind(fp).first();
    return { total: (c && c.n) || 1, novo };
  } catch (e) {
    return { total: null, novo: false };   // a contagem é informação, não pode travar o relato
  }
}

/* A conta do sistema: o dono dos pedidos que nenhuma pessoa abriu — um erro
   do servidor, da infraestrutura, um relato do browser sem sessão.
   tickets.user_id é NOT NULL REFERENCES users(id), e pendurá-los na conta viva
   mais antiga fazia essa pessoa «ter» erros que nunca viu (e mudava de dono no
   dia em que ela se apagasse). Nasce apagada — não entra, não conta nas
   contas, não recebe correio —, com o nome que o back office mostra, e com um
   email sem ponto no domínio, que o registo recusa (ninguém o toma antes).
   A migração 0016 devolve-lhe os pedidos antigos. */
export const CONTA_SISTEMA = 'SISTEMA';

// Garante a linha da conta do sistema (cria-a na primeira vez).
// Recebe: env — o ambiente do worker (D1 em env.DB).
// Devolve: promessa do id da conta do sistema.
async function contaDoSistema(env) {
  await env.DB.prepare(
    `INSERT OR IGNORE INTO users (id, email, name, pass_hash, pass_salt, created_at, deleted_at)
     VALUES (?, 'sistema@invalido', 'Sem utilizador', '', '', 0, 1)`
  ).bind(CONTA_SISTEMA).run();
  return CONTA_SISTEMA;
}

// Os tokens de convite e da ligação de partilha nunca podem ficar num relato
// (as tabelas leem-se no back office e o Discord recebe o embed): um caminho
// /api/convite/<64 hex>, /api/ligar/<64 hex>, /api/calendario/<64 hex>/… (a
// ligação do calendário do telemóvel, rotas/calendario.js) ou um
// ?convite=<64 hex> perde o token e fica «…». O caminho de uma foto de perfil
// (/api/foto/<conta>/<versão>) perde a conta de quem se via.
// Recebe: s — o texto (um caminho, uma mensagem, um detalhe; nada vale '').
// Devolve: o mesmo texto com cada token substituído por «…».
export function mascararTokens(s) {
  return String(s == null ? '' : s)
    .replace(/\/(convite|ligar|calendario)\/[a-f0-9]{64}/gi, '/$1/…')
    .replace(/\/foto\/[^/\s]+\/[a-f0-9]{32}/gi, '/foto/…')
    .replace(/([?&])(convite|ligar)=[a-f0-9]{64}/gi, '$1$2=…');
}

/* O que sai de um texto antes de ir para os registos do servidor (KAN-484),
   pela ordem em que se aplica. Os registos ficam 7 dias na Cloudflare, leem-se
   no painel por quem tem a conta, e não levam dados de pessoas: o texto de um
   erro pode trazer um endereço de email (o Resend cita-o), um pedaço do que
   se estava a ler (o JSON.parse cita-o) ou o id de quem pediu. */
const FORA_DOS_REGISTOS = [
  // o JSON.parse cita o texto que não leu: entre aspas vai o que a pessoa escreveu
  [/"[\s\S]*"(?=[\s\S]*\bJSON\b)/g, '"…"'],
  [/\beyJ[\w-]+(?:\.[\w-]+)*/g, '(token)'],
  [/\b(Bearer|Basic)\s+\S+/gi, '$1 …'],
  // o valor de um parâmetro de um endereço, qualquer que seja
  [/([?&][\w.-]{1,40})=[^\s&#"')]+/g, '$1=…'],
  [/[^\s@<>"'(),;:]+@[^\s@<>"'(),;:]+/g, '(email)'],
  [/\b\d{1,3}(?:\.\d{1,3}){3}\b/g, '(ip)'],
  [/(?<![\w:])(?:[a-f0-9]{1,4}:){3,7}[a-f0-9]{1,4}(?![\w:])|(?<![\w:])(?:[a-f0-9]{1,4}:){1,6}(?::[a-f0-9]{1,4}){1,6}(?![\w:])/gi, '(ip)'],
  [/\b[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\b/gi, '(id)'],
  // um número de 9 ou mais algarismos, junto ou em grupos: NIF, telemóvel, cartão, IBAN
  [/\d(?:[ .-]?\d){8,}/g, '(número)'],
  // tokens e chaves: 16 ou mais hexadecimais, ou 21 ou mais caracteres de base64 com algarismos pelo meio
  [/\b[a-f0-9]{16,}\b/gi, '(token)'],
  [/(?<![\w-])(?=[\w-]*\d)(?=[\w-]*[a-z])[\w-]{21,}(?![\w-])/gi, '(token)'],
  // o id de uma conta: 8 caracteres do alfabeto de auth.js:newUserId
  [/\b(?=[A-Z]*\d)[A-HJ-NP-Z2-9]{8}\b/g, '(conta)'],
];
const TETO_DO_REGISTO = 300;

/* A única função que limpa o que um console.* escreve (KAN-484). De um erro
   fica o nome, quando diz alguma coisa, e a mensagem: nunca a pilha nem os
   campos que alguém lhe pendurou. De outro objeto não fica nada, porque não
   se sabe o que traz.
   Recebe: x — um erro, ou um texto.
   Devolve: o texto limpo, com 300 caracteres no máximo. */
export function limparRegisto(x) {
  let s;
  if (x && typeof x === 'object') {
    const nome = typeof x.name === 'string' && x.name !== 'Error' ? x.name : '';
    const mensagem = typeof x.message === 'string' ? x.message : '';
    s = [nome, mensagem].filter(Boolean).join(': ') || '(sem mensagem)';
  } else s = String(x == null ? '(sem mensagem)' : x);
  s = mascararTokens(s);
  for (const [re, por] of FORA_DOS_REGISTOS) s = s.replace(re, por);
  return s.slice(0, TETO_DO_REGISTO);
}

/* Escreve uma falha nos registos do servidor, já limpa (KAN-484). É por aqui
   que o worker regista um erro: um console.* com o erro inteiro levava a
   pilha e o que ela trouxesse (testes/registos-servidor.test.js vê-os todos).
   Recebe: onde — o que falhou, em texto fixo; erro — o erro, ou a razão em texto.
   Devolve: nada. */
export function registarErro(onde, erro) {
  console.error(limparRegisto(onde) + ': ' + limparRegisto(erro));
}

// Um erro apanhado sozinho abre um pedido na mesma fila dos que as pessoas
// contam. Erros repetidos somam-se ao pedido que já existe, em vez de abrirem
// um novo de cada vez. Tokens nos textos são mascarados antes de qualquer
// escrita (mascararTokens) — também na assinatura, para o mesmo erro com
// tokens diferentes não abrir um pedido por token.
// Recebe: env — o ambiente do worker; ctx — o contexto de execução (para as
// notificações); categoria — uma das CATEGORIAS ('user', 'client', 'server',
// 'infra', 'seguranca'); message — a mensagem do erro (corta a 2000);
// detail — o detalhe ou stack (corta a 4000); userId (opcional) — o id de
// quem o apanhou, se se souber; extra (opcional) — { versao, contexto }.
// Devolve: nada — grava ou engorda o pedido na D1 e avisa quem programa no
// Discord quando vale a pena.
export async function recordReport(env, ctx, categoria, message, detail, userId, extra) {
  const msg = mascararTokens(message).slice(0, 2000);
  const fp = categoria + ':' + msg.slice(0, 120);
  const t = now();
  const versao = extra && extra.versao != null ? String(extra.versao).slice(0, 20) : null;
  const contexto = extra && extra.contexto ? mascararTokens(extra.contexto).slice(0, 200) : '';
  /* Um registo por relato nos registos do servidor, como objeto e não como
     texto, e limpo (KAN-484). De quem o apanhou não diz nada, nem o id da
     conta: isso está no pedido, na D1. De um relato do browser vai só a
     categoria, porque a mensagem é o que lá chegar e qualquer um a pode
     mandar; lê-se no mesmo pedido. */
  const nosso = categoria !== 'client' && categoria !== 'user';
  console.error(nosso
    ? { relato: categoria, msg: limparRegisto(msg), contexto: limparRegisto(contexto), versao: limparRegisto(versao || '') }
    : { relato: categoria });
  medirRelato(env, categoria, fp);
  try {
    const ex = await env.DB.prepare('SELECT * FROM tickets WHERE fingerprint = ?').bind(fp).first();
    if (ex) {
      // um erro que volta depois de fechado reabre o pedido
      const estado = ex.status === 'concluido' ? 'criado' : ex.status;
      await env.DB.prepare(
        'UPDATE tickets SET n = n + 1, status = ?, updated_at = ?, versao = COALESCE(?, versao) WHERE id = ?'
      ).bind(estado, t, versao, ex.id).run();
      const pessoas = await marcarPessoa(env, fp, userId, t);
      /* Avisa-se nas primeiras vezes, quando volta depois de fechado, quando
         passou uma hora — e quando aparece alguém que ainda não o tinha
         apanhado. Um erro que passa de uma pessoa para várias mudou de
         gravidade, e isso vale um aviso mesmo que já se saiba dele. */
      const alguemNovo = pessoas.novo && pessoas.total > 1;
      if (ex.n < 3 || t - ex.updated_at > 3600000 || ex.status === 'concluido' || alguemNovo) {
        notifyDev(env, ctx, errorEmbed({
          id: ex.id, kind: categoria, message: ex.subject, detail: ex.body,
          user_id: ex.user_id, n: ex.n + 1, created_at: t,
          versao: versao || ex.versao, contexto, pessoas: pessoas.total,
        }, env));
      }
      return;
    }
    const id = crypto.randomUUID();
    // sem pessoa, o pedido é da conta do sistema — nunca de alguém que não o viu
    const dono = userId || (await contaDoSistema(env));
    const detalhe = mascararTokens(detail).slice(0, 4000);
    await env.DB.prepare(
      `INSERT INTO tickets (id, user_id, kind, subject, body, status, category, fingerprint, n, versao, context, created_at, updated_at)
       VALUES (?, ?, 'problema', ?, ?, 'criado', ?, ?, 1, ?, ?, ?, ?)`
    ).bind(id, dono, msg.slice(0, 140), detalhe, categoria, fp, versao, contexto, t, t).run();
    const pessoas = await marcarPessoa(env, fp, userId, t);
    notifyDev(env, ctx, errorEmbed({
      id, kind: categoria, message: msg, detail: detalhe, user_id: userId,
      n: 1, created_at: t, versao, contexto, pessoas: pessoas.total,
    }, env));
  } catch (e) {
    // um relatório que falha não pode piorar o problema que estava a relatar
  }
}
