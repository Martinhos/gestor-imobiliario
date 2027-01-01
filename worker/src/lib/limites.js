// Travão contra força bruta e abuso. Os contadores vivem na D1: o KV gratuito
// só aceita mil escritas por dia e cada gravação de dados gastava uma.
//
// Um limite atingido abre (ou engorda) um ticket de segurança na fila do back
// office: uma força bruta, um script descontrolado ou um limite baixo de mais
// para quem usa a app deixam rasto. Nenhum se trata sem alguém da equipa
// escrever a resolução proposta (equipa-api.js, ação aceitar).

import { now } from './http.js';
import { medirRelato } from './medidas.js';
import { notifyDev, limiteEmbed } from '../notify.js';

// o dono dos tickets sem conta (o mesmo id de lib/relatos.js:CONTA_SISTEMA;
// este ficheiro não importa o relatos.js, que tem a sua própria cadência)
const SISTEMA = 'SISTEMA';

/* O que cada travão conta, por extenso, e de quem é a chave: 'conta' (o id
   de uma conta, que vai como dono do ticket), 'ip' (o endereço) ou
   'visitante' (o pseudónimo do rasto, ou o IP enquanto não o há). As frases
   são curtas de propósito: a mensagem do ticket (e a assinatura, os primeiros
   120 caracteres) leva ainda o id da conta ou o IP inteiros.
   Ficam de fora (fora: true) o aviso:, que é a deduplicação dos avisos dos
   tetos da Cloudflare (um por dia, não é abuso de ninguém; hoje já não passa
   por aqui, vai pelo notify.js:avisoDeHoje, mas se voltar não relata), e as chaves dos
   relatos de erro (rp:, rpa:): um relato a abrir um relato fazia um ciclo.
   Um teto de todos ('nenhum' sem fora, como o reporg:) relata sem dono.
   Um prefixo que não esteja aqui também relata, com a chave crua. */
export const LIMITES = {
  'login:': { o: 'tentativas de entrada', quem: 'ip' },
  'auth:': { o: 'registos, Google e recuperações de conta', quem: 'ip' },
  'gtroca:': { o: 'trocas da entrada com o Google na app', quem: 'ip' },
  'acct:': { o: 'tentativas de entrada numa conta', quem: 'conta' },
  // o mesmo travão num email sem conta (rotas/auth.js, KAN-455): a chave é um SHA-256 do email, não diz quem
  'acctx:': { o: 'tentativas de entrada num email sem conta', quem: 'nenhum' },
  // o repor da palavra-passe (rotas/auth.js, KAN-453): por conta, e o teto do dia em todas
  'reporc:': { o: 'emails de repor a palavra-passe', quem: 'conta' },
  'reporg:': { o: 'emails de repor a palavra-passe, todas as contas', quem: 'nenhum' },
  'pw:': { o: 'mudanças de palavra-passe', quem: 'conta' },
  'verif:': { o: 'reenvios do email de confirmação', quem: 'conta' },
  'w:': { o: 'gravações de dados', quem: 'conta' },
  'foto:': { o: 'mudanças da foto de perfil', quem: 'conta' },
  'conv:': { o: 'convites de colaborador abertos', quem: 'ip' },
  'lig:': { o: 'ligações de partilha abertas', quem: 'ip' },
  'invc:': { o: 'convites de colaborador criados', quem: 'conta' },
  'invp:': { o: 'convites de colaborador aceites', quem: 'conta' },
  'ligc:': { o: 'ligações de partilha criadas', quem: 'conta' },
  'ligp:': { o: 'pedidos por ligação de partilha', quem: 'conta' },
  'grp:': { o: 'ligações de grupo abertas', quem: 'ip' },
  'grpe:': { o: 'pedidos para entrar num grupo', quem: 'conta' },
  'grpc:': { o: 'grupos criados', quem: 'conta' },
  'grpl:': { o: 'ligações de grupo criadas', quem: 'conta' },
  'conn:': { o: 'convites entre contas', quem: 'conta' },
  'up:': { o: 'anexos carregados', quem: 'conta' },
  'tn:': { o: 'miniaturas geradas', quem: 'conta' },
  'tk:': { o: 'pedidos de ajuda', quem: 'conta' },
  'tkm:': { o: 'mensagens nos pedidos de ajuda', quem: 'conta' },
  'tkc:': { o: 'capturas nos pedidos de ajuda', quem: 'conta' },
  'qa:': { o: 'tickets de QA', quem: 'conta' },
  'rasto:': { o: 'lotes do rasto', quem: 'visitante' },
  'fine:': { o: 'leituras de documentos do crédito', quem: 'conta' },
  // o teto global das leituras (rotas/fine.js:TETO_GLOBAL) é a quota do
  // Workers AI da conta Cloudflare, não abuso de ninguém: não relata
  'fineg:': { o: 'leituras de documentos do crédito, todas as contas', quem: 'nenhum', fora: true },
  'aviso:': { o: 'avisos dos tetos da Cloudflare', quem: 'nenhum', fora: true },
  'rp:': { o: 'relatos de erro da app', quem: 'conta', fora: true },
  'rpa:': { o: 'relatos de erro sem sessão', quem: 'ip', fora: true },
  // a ligação do calendário do telemóvel (rotas/calendario.js, KAN-227)
  'cal:': { o: 'leituras da ligação do calendário', quem: 'ip' },
  'calc:': { o: 'leituras da ligação do calendário de uma conta', quem: 'conta' },
  'calt:': { o: 'ligações do calendário criadas ou trocadas', quem: 'conta' },
  // a autorização da equipa para ver a conta (rotas/autorizacao.js, KAN-528)
  'autz:': { o: 'autorizações à equipa dadas, recusadas ou removidas', quem: 'conta' },
  'autzl:': { o: 'leituras da autorização à equipa', quem: 'conta' },
  // os pedidos da equipa para ver uma conta (equipa-api.js, «Pedir para ver a conta»): a chave é a conta pedida
  'autzp:': { o: 'pedidos da equipa para ver a conta', quem: 'conta' },
  // o aparelho das notificações no telemóvel (rotas/push.js, KAN-527-6)
  'push:': { o: 'registos do telemóvel para as notificações', quem: 'conta' },
  // a entrada da equipa com chave de acesso (equipa-chaves.js, KAN-514): por IP; de todos só o
  // alarme das recusas (eqg:, não tranca) e o teto largo da tabela dos desafios (eqdes:)
  'eqip:': { o: 'entradas da equipa com chave de acesso', quem: 'ip' },
  'eqg:': { o: 'entradas da equipa com chave de acesso recusadas, todos', quem: 'nenhum' },
  'eqdes:': { o: 'desafios de entrada da equipa pedidos, todos', quem: 'nenhum' },
  'eqconv:': { o: 'convites e recuperações da equipa abertos', quem: 'ip' },
  // o «Perdi a minha chave de acesso»: por IP numa hora, de todos numa hora e num dia
  'eqrecip:': { o: 'pedidos de recuperação do master', quem: 'ip' },
  'eqrec:': { o: 'emails de recuperação do master', quem: 'nenhum' },
  'eqrecd:': { o: 'emails de recuperação do master num dia', quem: 'nenhum' },
  // as chaves que alguém da equipa adiciona com sessão: 'eqchave:equipa:' e o id do membro (ou o do Discord, no arranque)
  'eqchave:': { o: 'chaves de acesso adicionadas', quem: 'conta' },
  // os avisos da equipa (rotas/avisos-equipa.js, KAN-513): 'equipa:' e o id do membro
  'eqaviso:': { o: 'avisos de teste da equipa pedidos', quem: 'conta' },
  'eqcodigo:': { o: 'códigos do email dos avisos da equipa pedidos', quem: 'conta' },
};

/* O ticket que um limite atingido abre: a mensagem, estável por limite e por
   quem (é ela que junta as repetições no mesmo ticket), e o id da conta,
   quando a chave é de uma. A chave de um ticket de QA escrito no back office
   é 'qa:equipa:<id do Discord>', que não é conta nenhuma.
   Recebe: key — a chave do contador (ex.: 'login:' + ip).
   Devolve: { mensagem, userId } (userId null sem conta), ou null quando a
   chave fica de fora (LIMITES, fora: true). */
export function relatoDoLimite(key) {
  const k = String(key == null ? '' : key);
  const i = k.indexOf(':');
  const prefixo = i < 0 ? '' : k.slice(0, i + 1);
  const l = Object.prototype.hasOwnProperty.call(LIMITES, prefixo) ? LIMITES[prefixo] : null;
  if (!l) return { mensagem: 'Limite atingido: chave ' + k, userId: null };
  if (l.fora) return null;
  // um teto de todos (sem dono): a mensagem é só o que conta
  if (l.quem === 'nenhum') return { mensagem: 'Limite atingido: ' + l.o, userId: null };
  const resto = k.slice(prefixo.length);
  let quem, userId = null;
  if (l.quem === 'conta' && resto.startsWith('equipa:')) quem = 'equipa ' + resto.slice(7);
  else if (l.quem === 'conta') { quem = 'conta ' + resto; userId = resto || null; }
  else if (l.quem === 'ip') quem = 'IP ' + resto;
  else quem = (/[.:]/.test(resto) ? 'IP ' : 'pseudónimo ') + resto;
  return { mensagem: 'Limite atingido: ' + l.o + ' · ' + quem, userId };
}

/* O que um limite conta, por extenso (LIMITES), sem a conta nem o IP: é o
   que vai ao Discord no aviso (notify.js:limiteEmbed, KAN-458).
   Recebe: key — a chave do contador.
   Devolve: o texto (ex.: 'tentativas de entrada'), ou null num prefixo
   desconhecido (a chave crua podia levar um IP). */
export function rotuloDoLimite(key) {
  const k = String(key == null ? '' : key);
  const i = k.indexOf(':');
  const prefixo = i < 0 ? '' : k.slice(0, i + 1);
  return Object.prototype.hasOwnProperty.call(LIMITES, prefixo) ? LIMITES[prefixo].o : null;
}

const HORA_DE_LISBOA = new Intl.DateTimeFormat('pt-PT', {
  timeZone: 'Europe/Lisbon', day: '2-digit', month: '2-digit', year: 'numeric',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
});

/* Uma janela em segundos como se diz: 900 → «15 min», 3600 → «1 h».
   Recebe: s — a janela em segundos.
   Devolve: o texto. */
function janelaLegivel(s) {
  const n = Number(s) || 0;
  if (n >= 3600 && n % 3600 === 0) return n / 3600 + ' h';
  if (n >= 60 && n % 60 === 0) return n / 60 + ' min';
  return n + ' s';
}

/* O detalhe do ticket: a chave, o limite, a janela e a hora (de Lisboa).
   Recebe: key — a chave; limit — o máximo na janela; windowSec — a janela em
   segundos; t — o instante da recusa (ms); fim — quando a janela acaba (ms).
   Devolve: o texto, várias linhas. */
export function detalheDoLimite(key, limit, windowSec, t, fim) {
  return [
    'Chave: ' + key,
    'Limite: ' + limit + ' em ' + janelaLegivel(windowSec) + ', a contar do primeiro pedido',
    'Janela: até ' + HORA_DE_LISBOA.format(new Date(fim)) + ' (hora de Lisboa)',
    'Hora: ' + HORA_DE_LISBOA.format(new Date(t)) + ' (hora de Lisboa), a primeira recusa',
    '',
    'Cada janela em que o limite volta a ser atingido soma uma vez a este ticket; as recusas seguintes dentro da mesma janela não se contam (nem gastam escritas).',
    'Nada se faz sem a resolução proposta de alguém da equipa (Aceitar, no back office).',
  ].join('\n');
}

// quanto o 429 espera, no máximo, pelo aviso no Discord (só ao abrir ou reabrir um ticket)
export const ESPERA_DO_AVISO_MS = 2000;

/* Avisa quem programa no Discord de um ticket de segurança aberto ou
   reaberto. Sem ctx (o rateLimit não o recebe) não há waitUntil, e um pedido
   por esperar morre com a resposta: por isso espera-se, mas nunca mais do que
   ESPERA_DO_AVISO_MS — um Discord lento não segura o 429. Nunca lança.
   Recebe: env — o ambiente do worker (canal ou webhook de quem programa);
   embed — o de limiteEmbed; id — o do ticket, para o aviso à equipa.
   Devolve: promessa de nada — o aviso seguiu, falhou ou demorou de mais. */
async function avisarDoLimite(env, embed, id) {
  let relogio;
  try {
    await Promise.race([
      Promise.resolve(notifyDev(env, null, embed, undefined, { tipo: 'seguranca', alvo: id })).catch(() => false),
      new Promise((pronto) => { relogio = setTimeout(pronto, ESPERA_DO_AVISO_MS); }),
    ]);
  } catch (e) { /* um aviso que falha não muda o 429 */ }
  clearTimeout(relogio);
}

/* Abre (ou engorda) o ticket de segurança de um limite atingido, na mesma
   tabela e com a mesma assinatura dos erros (lib/relatos.js:recordReport:
   categoria + ':' + os primeiros 120 caracteres da mensagem). Não passa pelo
   recordReport, que mede, avisa e junta pessoas de outra maneira (a cadência
   dos erros): um limite já só relata uma vez por janela.
   Um ticket que já existe soma uma vez, numa só escrita; se estava concluído
   reabre e larga a decisão antiga (a resolução proposta ou a recusa), para
   se decidir de novo: o que se decidiu da outra vez já foi feito, ou era um
   falso alarme. Sem conta, o dono é a conta do sistema (CONTA_SISTEMA de
   lib/relatos.js, criada aqui se ainda não existir, como lá). Abrir e
   reabrir avisam quem programa no Discord e a equipa (avisarDoLimite); somar a um
   aberto não avisa — o ticket já está na fila. Nunca lança.
   Recebe: env — o ambiente do worker (D1 em env.DB); key — a chave; limit,
   windowSec — o limite e a janela; t — o instante da recusa (ms); fim —
   quando a janela acaba (ms).
   Devolve: promessa de nada — o ticket fica gravado (ou não, se a base falhar). */
async function relatarLimite(env, key, limit, windowSec, t, fim) {
  const r = relatoDoLimite(key);
  if (!r) return;
  const msg = r.mensagem.slice(0, 2000);
  const fp = 'seguranca:' + msg.slice(0, 120);
  const detalhe = detalheDoLimite(key, limit, windowSec, t, fim);
  // nos registos do servidor, só que limite foi (KAN-484): a conta e o IP ficam no ticket
  console.error({ relato: 'seguranca', limite: rotuloDoLimite(key) || 'um limite sem nome' });
  medirRelato(env, 'seguranca', fp);
  let aviso = null;
  try {
    const antes = await env.DB.prepare('SELECT id, status, n FROM tickets WHERE fingerprint = ?').bind(fp).first();
    if (antes) {
      // num UPDATE, o lado direito lê os valores de antes: o CASE vê o estado antigo em todas as colunas
      const largar = (c) => c + " = CASE WHEN status = 'concluido' THEN NULL ELSE " + c + ' END';
      await env.DB.prepare(
        'UPDATE tickets SET n = n + 1, updated_at = ?, ' +
        ['accepted_at', 'accepted_by', 'accepted_by_nome', 'accepted_changes', 'refused_at', 'refused_by', 'refused_by_nome'].map(largar).join(', ') +
        ", status = CASE WHEN status = 'concluido' THEN 'criado' ELSE status END WHERE id = ?"
      ).bind(t, antes.id).run();
      if (antes.status === 'concluido') aviso = { id: antes.id, n: (Number(antes.n) || 0) + 1, reaberto: true };
    } else {
      if (!r.userId) {
        await env.DB.prepare(
          `INSERT OR IGNORE INTO users (id, email, name, pass_hash, pass_salt, created_at, deleted_at)
           VALUES (?, 'sistema@invalido', 'Sem utilizador', '', '', 0, 1)`
        ).bind(SISTEMA).run();
      }
      const id = crypto.randomUUID();
      await env.DB.prepare(
        `INSERT INTO tickets (id, user_id, kind, subject, body, status, category, fingerprint, n, context, created_at, updated_at)
         VALUES (?, ?, 'problema', ?, ?, 'criado', 'seguranca', ?, 1, '', ?, ?)`
      ).bind(id, r.userId || SISTEMA, msg.slice(0, 140), detalhe, fp, t, t).run();
      aviso = { id, n: 1, reaberto: false };
    }
    // quem bateu no limite conta nas pessoas do ticket, como nos erros
    if (r.userId) {
      await env.DB.prepare('INSERT OR IGNORE INTO ticket_users (fingerprint, user_id, first_at) VALUES (?, ?, ?)')
        .bind(fp, r.userId, t).run();
    }
  } catch (e) { /* um relato que falha não muda o 429 */ }
  if (aviso) {
    // ao Discord só o que o limite conta, se era de uma conta e o número (KAN-458): a conta e o IP ficam no ticket
    await avisarDoLimite(env, limiteEmbed(Object.assign(aviso, { o: rotuloDoLimite(key), user_id: r.userId, created_at: t }), env), aviso.id);
  }
}

/* Conta mais um acontecimento na chave e diz se ainda cabe: true deixa
   passar, false é para responder 429. A janela é fixa — windowSec segundos a
   contar do primeiro acontecimento.
   Contar e decidir são um passo só na D1 (KAN-466): um INSERT … ON CONFLICT
   DO UPDATE … RETURNING, que a base faz de uma vez. Ler o contador e
   escrevê-lo em dois passos deixava uma rajada ler o mesmo número em todos
   os pedidos e passar toda, sem ticket nenhum.
   O contador sobe até limit + 1 e para aí: a escrita que o leva de limit a
   limit + 1 é a primeira recusa da janela (a base faz as escritas uma a uma,
   por isso é uma só) e é ela que abre o ticket de segurança (relatarLimite).
   As recusas seguintes não mudam linha nenhuma (o WHERE do DO UPDATE já não
   casa e o RETURNING não devolve nada): uma força bruta não pode virar uma
   escrita na D1 por pedido. As chaves que ficam de fora (LIMITES, fora:
   true) param no limite e recusam sem relatar.
   Se a base falhar, deixa passar: um contador em baixo não pode deitar o
   serviço abaixo. Um relato que falha não muda a resposta.
   Recebe: env — o ambiente do worker (D1 em env.DB); key — a chave do
   contador (ex.: 'login:' + ip); limit — o máximo de acontecimentos na
   janela; windowSec — a janela em segundos, a contar do primeiro.
   Devolve: true se ainda cabe (ou se a base falhou), false quando o limite
   foi atingido — é para responder 429. */
export async function rateLimit(env, key, limit, windowSec) {
  // na vista só de leitura da equipa (api.js, KAN-527) o contador é da vista, não da pessoa
  if (env && env.LEITURA_VISTA) key = 'leitura:' + env.LEITURA_VISTA + ':' + key;
  const t = now();
  const relata = !!relatoDoLimite(key);
  // até onde o contador ainda sobe: limit + 1 marca a primeira recusa, a que relata
  const teto = relata ? Number(limit) + 1 : Number(limit);
  let row;
  try {
    // num UPDATE, o lado direito lê os valores de antes: os dois CASE veem a janela antiga
    row = await env.DB.prepare(
      `INSERT INTO rate_limits (k, n, expires_at) VALUES (?1, 1, ?2)
       ON CONFLICT (k) DO UPDATE SET
         n = CASE WHEN rate_limits.expires_at < ?3 THEN 1 ELSE rate_limits.n + 1 END,
         expires_at = CASE WHEN rate_limits.expires_at < ?3 THEN excluded.expires_at ELSE rate_limits.expires_at END
       WHERE rate_limits.expires_at < ?3 OR rate_limits.n < ?4
       RETURNING n, expires_at`
    ).bind(key, t + windowSec * 1000, t, teto).first();
  } catch (e) {
    return true;   // um contador em baixo não pode deitar o serviço abaixo
  }
  if (!row) return false;   // já passou o limite nesta janela: recusa sem escrever
  if (Number(row.n) <= Number(limit)) return true;
  // a primeira recusa da janela (o contador acabou de passar o limite): relata
  if (relata) await relatarLimite(env, key, limit, windowSec, t, Number(row.expires_at));
  return false;
}

/* Devolve o lugar que um acontecimento ocupou no contador: a entrada com a
   palavra-passe certa não é uma falha (rotas/auth.js, o travão por conta só
   conta as falhas). Só se chama quando o rateLimit deixou passar; nunca
   desce de zero. Se a base falhar, fica contado, que é o lado seguro.
   Recebe: env — o ambiente do worker (D1 em env.DB); key — a chave.
   Devolve: promessa de nada. */
export async function devolverAoLimite(env, key) {
  try {
    await env.DB.prepare('UPDATE rate_limits SET n = n - 1 WHERE k = ? AND n > 0').bind(key).run();
  } catch (e) { /* fica contado */ }
}

/* Leva o lixo à frente: apaga os contadores cuja janela já acabou. Corre na
   vigia de hora a hora (index.js). Vivia dentro do rateLimit, «de vez em
   quando» — quando o contador era múltiplo de 25 —, mas o contador nunca
   passa do limite mais um, e com limites até 24 (as chaves por IP da entrada, uma
   linha por endereço que tentou uma vez) o ramo nunca corria.
   Recebe: env — o ambiente do worker (D1 em env.DB); agora (opcional) — o
   instante de referência em milissegundos (por omissão, agora).
   Devolve: promessa de quantas linhas saíram (0 se a base falhar — limpar
   nunca pode travar a vigia). */
export async function limparLimites(env, agora) {
  const t = agora || now();
  // e, de caminho, os tickets de segurança velhos (podarSeguranca, KAN-438)
  await podarSeguranca(env, t);
  try {
    const r = await env.DB.prepare('DELETE FROM rate_limits WHERE expires_at < ?').bind(t).run();
    return (r && r.meta && r.meta.changes) || 0;
  } catch (e) {
    return 0;
  }
}

/* Quanto tempo fica um ticket de segurança depois da última vez que o limite
   foi atingido (KAN-438). A mensagem leva o IP ou a conta por extenso, e a
   Política de Privacidade (web/legal.js, ponto 7) promete os registos de
   segurança só por um período curto: 90 dias chegam para ver um ataque que
   volta e para a equipa decidir, e são o prazo do op_log
   (lib/auditoria.js:registarOp). */
export const DIAS_DA_SEGURANCA = 90;

/* Apaga os tickets de segurança (os limites atingidos) em que a última
   tentativa ou a última vez que a equipa tratou o registo têm mais de
   DIAS_DA_SEGURANCA dias, decididos ou não: é o updated_at, que sobe com uma
   e com a outra (relatarLimite, equipa-api.js, discord.js). A Política diz o
   mesmo (web/legal.js, ponto 7). Leva o que lhes está
   ligado: as mensagens do fio (ticket_msgs) e as contas que lá bateram
   (ticket_users, pela assinatura). Um limite que volte depois abre um ticket
   novo. Corre na vigia de hora a hora, pelo limparLimites. Nunca lança.
   Recebe: env — o ambiente do worker (D1 em env.DB); agora (opcional) — o
   instante de referência em milissegundos (por omissão, agora).
   Devolve: promessa de quantos tickets saíram (0 se a base falhar). */
export async function podarSeguranca(env, agora) {
  const antes = (agora || now()) - DIAS_DA_SEGURANCA * 86400000;
  const velhos = "SELECT id FROM tickets WHERE category = 'seguranca' AND updated_at < ?1";
  try {
    const r = await env.DB.batch([
      env.DB.prepare('DELETE FROM ticket_msgs WHERE ticket_id IN (' + velhos + ')').bind(antes),
      env.DB.prepare("DELETE FROM ticket_users WHERE fingerprint IN (SELECT fingerprint FROM tickets WHERE category = 'seguranca' AND updated_at < ?1)").bind(antes),
      env.DB.prepare("DELETE FROM tickets WHERE category = 'seguranca' AND updated_at < ?1").bind(antes),
    ]);
    return (r && r[2] && r[2].meta && r[2].meta.changes) || 0;
  } catch (e) {
    return 0;
  }
}
