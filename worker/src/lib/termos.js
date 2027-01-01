/* Que versão dos Termos e da Política vale para cada pessoa (KAN-582,
   decisão do Martinho a 2026-12-31).
   ------------------------------------------------------------------------
   Até à TERMOS_PASSAGEM, uma versão nova trancava a app até a pessoa a
   aceitar. A partir dela, uma versão nova avisa-se com 30 dias, por email e
   na app, e quem continua a usar a app depois desse dia aceita-a (web/legal.js,
   ponto 11 dos Termos e ponto 14 da Política). Quem ainda não aceitou a
   TERMOS_PASSAGEM aceita uma versão com um toque, uma última vez: a regra
   nova não se pode dar por aceite por uma pessoa que nunca a leu.

   O que se guarda é o que aconteceu, e cada coisa no seu campo: a versão
   aceite com um toque (terms_version, terms_at), o aviso visto na app
   (termos_vistos), o email que o correio aceitou (termos_avisados) e o
   primeiro toque na app depois do dia (termos_usados). Uma sincronização
   sozinha não é usar. E usar nunca é consentir: o rasto, as notificações e a
   autorização à equipa continuam a pedir-se à parte. */

import { TERMS_VERSION } from './http.js';

// A última versão que se aceita com um toque. Fica fixa: subi-la volta a
// trancar a app a toda a gente. É o que se faz com uma mudança que não pode ir
// pelo uso (cobrar, ou mudar as condições do ponto 9 da Política).
export const TERMOS_PASSAGEM = '2027-01-01';
const DIA_MS = 86400000;
// Quantos dias se avisa antes de uma versão nova valer.
export const DIAS_DE_AVISO = 30;

/* A pessoa tem de aceitar com um toque antes de continuar?
   Recebe: aceite — a versão que aceitou (terms_version; vazia sem nenhuma).
   Devolve: true enquanto não aceitou a TERMOS_PASSAGEM ou uma mais nova. */
export function temDeAceitar(aceite) {
  return !(String(aceite || '') >= TERMOS_PASSAGEM);
}

/* O que falta a uma pessoa quanto aos Termos e à Política.
   O dia em que a versão nova vale é o primeiro que começa 30 dias inteiros
   depois do primeiro aviso que ela teve, na app ou por email, e nunca antes
   de 30 dias da data da versão. Sem aviso nenhum, conta-se de agora.
   Recebe: u — a linha da tabela users (terms_version, termos_avisados,
   termos_avisados_em, termos_vistos, termos_vistos_em, termos_usados); agora —
   ms de época; versao (opcional) — a versão publicada (a TERMS_VERSION por
   omissão).
   Devolve: { aceitar, aviso, uso } — aceitar: tem de aceitar com um toque;
   aviso: null, ou { versao, desde (a versão que ainda vale para ela, para
   dizer só o que muda depois dessa), vale (AAAA-MM-DD), porVer (ainda não o
   viu na app), passou (o dia já foi) } enquanto a versão nova não vale para
   ela; uso: true quando o dia já passou, ela viu o aviso na app e falta
   guardar o primeiro toque. Quem só abre a app depois do dia vê primeiro o
   aviso: um email que o correio aceitou não prova que a pessoa o leu (DL
   446/85, artigo 19.º, alínea d)). */
export function termosDaPessoa(u, agora, versao) {
  const nova = versao || TERMS_VERSION;
  if (temDeAceitar(u.terms_version)) return { aceitar: true, aviso: null, uso: false };
  if (u.terms_version >= nova || u.termos_usados === nova) return { aceitar: false, aviso: null, uso: false };
  const avisos = [
    u.termos_vistos === nova ? Number(u.termos_vistos_em) : 0,
    u.termos_avisados === nova ? Number(u.termos_avisados_em) : 0,
  ].filter((ms) => ms > 0);
  const primeiro = Math.max(avisos.length ? Math.min(...avisos) : agora, Date.parse(nova));
  const vale = Math.ceil((primeiro + DIAS_DE_AVISO * DIA_MS) / DIA_MS) * DIA_MS;
  const passou = avisos.length > 0 && agora >= vale;
  if (passou && u.termos_vistos === nova) return { aceitar: false, aviso: null, uso: true };
  return {
    aceitar: false,
    aviso: {
      versao: nova,
      desde: String(u.termos_usados || '') > u.terms_version ? u.termos_usados : u.terms_version,
      vale: new Date(vale).toISOString().slice(0, 10),
      porVer: u.termos_vistos !== nova,
      passou,
    },
    uso: false,
  };
}

/* Guarda que a pessoa viu o aviso de uma versão nova, ou que usou a app
   depois de ela valer. Só escreve o que é verdade agora: a versão publicada,
   o aviso ainda por ver, o dia já passado. Um pedido a mais não faz nada.
   Recebe: env — o ambiente do worker; id — a conta; o — { visto } ou { uso },
   com a versão a que se refere (AAAA-MM-DD); agora — ms de época; versao
   (opcional) — a versão publicada (a TERMS_VERSION por omissão).
   Devolve: promessa do termosDaPessoa depois de guardar, ou null sem conta. */
export async function guardarNosTermos(env, id, o, agora, versao) {
  const nova = versao || TERMS_VERSION;
  const ler = () => env.DB.prepare(
    `SELECT terms_version, termos_avisados, termos_avisados_em, termos_vistos, termos_vistos_em, termos_usados
       FROM users WHERE id = ? AND deleted_at IS NULL`).bind(id).first();
  const u = await ler();
  if (!u) return null;
  const t = termosDaPessoa(u, agora, nova);
  if (o.visto === nova && t.aviso && t.aviso.porVer) {
    await env.DB.prepare('UPDATE users SET termos_vistos = ?1, termos_vistos_em = ?2 WHERE id = ?3').bind(nova, agora, id).run();
  } else if (o.uso === nova && t.uso) {
    await env.DB.prepare('UPDATE users SET termos_usados = ?1, termos_usados_em = ?2 WHERE id = ?3').bind(nova, agora, id).run();
  } else return t;
  return termosDaPessoa(await ler(), agora, nova);
}
