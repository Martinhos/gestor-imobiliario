// O email das alterações aos Termos (KAN-364, decisão do Martinho a
// 2026-12-25), no servidor, contra o SQL a sério (testes/lib/bd.js) com a
// migração 0047 e o fetch do Resend falso: quem o recebe — quem aceitou uma
// versão mais antiga e tem o email confirmado — e quem não; uma vez por
// versão; só em produção; os tetos por execução e por 24 horas; o correio a
// recusar (tenta-se outra vez, sem tapar os outros) ou a não responder
// (repete-se com a mesma chave, e a pessoa recebe um só); a base a falhar
// antes, a meio e no fim (ninguém recebe de hora a hora, e ninguém fica por
// avisar); o cron de hora a hora, só de manhã, com os lugares que os avisos
// de atraso deixam e dentro dos 50 pedidos para fora que o plano gratuito dá
// a uma invocação; a carta; e o apagar da conta.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';

import worker from '../worker/src/index.js';
import { ambiente, conta, casa, registo } from './lib/api.js';
import { CRON_DIARIO } from '../worker/src/lib/auditoria.js';
import { purgeAccount } from '../worker/src/lib/acesso.js';
import { TERMS_VERSION } from '../worker/src/lib/http.js';
import { avisarTermos, horaDosTermos, MAX_TERMOS_POR_DIA } from '../worker/src/lib/avisos-termos.js';
import { cartaTermos } from '../worker/src/lib/correio.js';

const HORA = 3600000;
const DIA = 24 * HORA;
// 12/01/2027 às 09:00 UTC (09:00 em Lisboa)
const AGORA = Date.UTC(2027, 0, 12, 9, 0);
const VELHA = '2026-11-28';

const fetchDeAntes = globalThis.fetch;
afterEach(() => { globalThis.fetch = fetchDeAntes; });

/* O Resend de faz-de-conta: guarda cada email que aceita.
   Recebe: recusa (opcional) — função do endereço que diz se o recusa.
   Devolve: o array dos corpos aceites ({to, subject, html, text}). */
function resendFalso(recusa) {
  const aceites = [];
  globalThis.fetch = async (url, op) => {
    if (!String(url).includes('api.resend.com')) return new Response('', { status: 404 });
    const corpo = JSON.parse(op.body);
    if (recusa && recusa(corpo.to[0])) return new Response('recusado', { status: 422 });
    aceites.push(corpo);
    return new Response('{"id":"e1"}', { status: 200 });
  };
  return aceites;
}

/* Uma conta que aceitou uma versão antiga e tem o email confirmado, com o
   que o teste quiser mudar.
   Recebe: env; nome; campos (opcional) — colunas de users a mudar.
   Devolve: a promessa da conta ({id, email, …}). */
async function pessoa(env, nome, campos) {
  const c = await conta(env, nome);
  const v = Object.assign({ terms_version: VELHA, email_verified_at: 1 }, campos || {});
  await env.DB.prepare('UPDATE users SET ' + Object.keys(v).map((k) => k + ' = ?').join(', ') + ' WHERE id = ?')
    .bind(...Object.values(v), c.id).run();
  return c;
}

// Recebe: env; id. Devolve: a promessa de {termos_avisados, termos_avisados_em} dessa conta.
const marca = (env, id) => env.DB.prepare('SELECT termos_avisados, termos_avisados_em FROM users WHERE id = ?').bind(id).first();
// Recebe: env; agora (AGORA); maximo (20). Devolve: a promessa do resultado do passo, sem pausa entre emails.
const correr = (env, agora = AGORA, maximo = 20) => avisarTermos(env, agora, maximo, { pausa: 0 });
const producao = (extra) => ambiente(Object.assign({ RESEND_API_KEY: 'k', ENV_NAME: undefined }, extra || {}));

describe('quem recebe o email dos Termos', () => {
  test('só quem aceitou uma versão mais antiga e tem o email confirmado', async () => {
    const env = producao();
    const aceites = resendFalso();
    const sim = await pessoa(env, 'Antiga');
    const ja = await pessoa(env, 'JaAceitou', { terms_version: TERMS_VERSION });
    const fora = [
      await pessoa(env, 'PorConfirmar', { email_verified_at: null }),
      await pessoa(env, 'Suspensa', { suspended_at: 5 }),
      await pessoa(env, 'DeTeste', { test_owner: '123' }),
      await pessoa(env, 'NuncaAceitou', { terms_version: null }),
      await pessoa(env, 'Apagada', { deleted_at: 5 }),
    ];
    const r = await correr(env);
    assert.deepEqual(aceites.map((e) => e.to[0]), [sim.email]);
    assert.deepEqual([r.ok, r.tentados, r.enviados], [true, 1, 1]);
    assert.equal(r.detalhe, 'versão ' + TERMS_VERSION + ': 1 pessoa, 1 email enviado');
    assert.deepEqual({ ...await marca(env, sim.id) }, { termos_avisados: TERMS_VERSION, termos_avisados_em: AGORA });
    for (const c of [ja, ...fora]) assert.equal((await marca(env, c.id)).termos_avisados, null, c.name);
  });

  test('uma vez por versão: na hora e no dia seguintes já não, e quem foi avisado de uma anterior recebe esta', async () => {
    const env = producao();
    const aceites = resendFalso();
    await pessoa(env, 'Uma');
    const outra = await pessoa(env, 'Outra', { termos_avisados: '2026-12-01', termos_avisados_em: 1 });
    await correr(env);
    assert.equal(aceites.length, 2);
    assert.equal((await marca(env, outra.id)).termos_avisados, TERMS_VERSION);
    await correr(env, AGORA + HORA);
    await correr(env, AGORA + 3 * DIA);
    assert.equal(aceites.length, 2);
  });

  test('só em produção e com o correio configurado: no dev ninguém recebe nada, nem fica marcado', async () => {
    for (const extra of [{ ENV_NAME: 'dev' }, { ENV_NAME: 'percurso' }, { RESEND_API_KEY: '' }]) {
      const env = producao(extra);
      const aceites = resendFalso();
      const c = await pessoa(env, 'Uma');
      const r = await correr(env);
      assert.deepEqual([r.ok, r.tentados, aceites.length], [true, 0, 0], JSON.stringify(extra));
      assert.equal((await marca(env, c.id)).termos_avisados, null);
    }
  });
});

describe('os tetos', () => {
  test('o da execução é o que lhe dão, e o das 24 horas é metade do que o Resend deixa mandar', async () => {
    assert.equal(MAX_TERMOS_POR_DIA, 50);
    const env = producao();
    const aceites = resendFalso();
    for (let i = 0; i < 57; i++) await pessoa(env, 'P' + i);
    const porHora = [];
    for (let h = 0; h < 5; h++) porHora.push((await correr(env, AGORA + h * HORA)).enviados);
    assert.deepEqual(porHora, [20, 20, 10, 0, 0], '50 no primeiro dia');
    assert.equal((await correr(env, AGORA + DIA)).enviados, 7, 'o resto no dia seguinte, à mesma hora');
    assert.equal(new Set(aceites.map((e) => e.to[0])).size, 57, 'cada pessoa uma vez');
    assert.equal((await correr(env, AGORA + DIA, 0)).tentados, 0, 'sem lugares não faz nada');
  });

  test('um endereço que o correio recusa tenta-se outra vez no dia seguinte, e não tapa os outros', async () => {
    const env = producao();
    const maus = [];
    for (let i = 0; i < 3; i++) maus.push(await pessoa(env, 'Mau' + i));
    await env.DB.prepare("UPDATE users SET id = '0' || id").run();   // à frente na ordem dos ids
    const aceites = resendFalso((para) => maus.some((m) => m.email === para));
    const bons = [];
    for (let i = 0; i < 3; i++) bons.push(await pessoa(env, 'Bom' + i));
    const r = await correr(env, AGORA, 3);
    assert.deepEqual([r.ok, r.tentados, r.enviados], [false, 3, 0]);
    assert.match(r.detalhe, /3 pessoas, 0 emails enviados; 3 falhas: resend 422: recusado$/);
    assert.equal((await marca(env, '0' + maus[0].id)).termos_avisados, null, 'não fica como avisado');
    await correr(env, AGORA + HORA, 3);
    assert.deepEqual(aceites.map((e) => e.to[0]).sort(), bons.map((b) => b.email).sort(), 'na hora seguinte vão os outros');
    assert.equal((await correr(env, AGORA + 2 * HORA, 3)).tentados, 0, 'os recusados não se tentam de hora a hora');
    const nova = await pessoa(env, 'Nova');
    assert.equal((await correr(env, AGORA + DIA, 4)).tentados, 4, 'tentam-se no dia seguinte');
    assert.equal(aceites.at(-1).to[0], nova.email);
    assert.equal(aceites.length, 4);
  });

  test('sem se conseguir reservar as pessoas, o email não sai', async () => {
    const env = producao();
    const aceites = resendFalso();
    await pessoa(env, 'Uma');
    const prepare = env.DB.prepare.bind(env.DB);
    env.DB.prepare = (sql) => { if (/^\s*UPDATE users/.test(sql)) throw new Error('D1 em baixo'); return prepare(sql); };
    const r = await correr(env);
    assert.equal(aceites.length, 0);
    assert.deepEqual([r.ok, r.enviados], [false, 0]);
    assert.match(r.detalhe, /D1 em baixo/);
  });
});

describe('o que fica pelo meio tenta-se no dia seguinte, e nunca de hora a hora', () => {
  /* A base com uma falha posta de propósito nas escritas em users.
     Recebe: env; quando — função do SQL que diz 'antes' (a escrita não se
     faz), 'depois' (faz-se e a resposta perde-se) ou nada.
     Devolve: a função que repõe a base. */
  function partir(env, quando) {
    const prepare = env.DB.prepare;
    env.DB.prepare = (sql) => {
      const p = prepare.call(env.DB, sql), falha = quando(sql);
      if (!falha) return p;
      return { bind: (...v) => {
        const q = p.bind(...v);
        const corre = (como) => async () => { if (falha === 'depois') await q[como](); throw new Error('a ligação à D1 caiu'); };
        return { all: corre('all'), run: corre('run') };
      } };
    };
    return () => { env.DB.prepare = prepare; };
  }
  const reserva = (sql) => /^\s*UPDATE users SET termos_avisados_em/.test(sql);
  const gravacao = (sql) => /^\s*UPDATE users SET termos_avisados =/.test(sql);

  test('a reserva gravou-se mas a resposta perdeu-se: ninguém recebeu, e recebem no dia seguinte', async () => {
    const env = producao();
    const aceites = resendFalso();
    for (let i = 0; i < 3; i++) await pessoa(env, 'P' + i);
    const repor = partir(env, (sql) => reserva(sql) && 'depois');
    assert.deepEqual([(await correr(env)).ok, aceites.length], [false, 0]);
    repor();
    assert.equal((await correr(env, AGORA + HORA)).tentados, 0);
    assert.equal((await correr(env, AGORA + DIA)).enviados, 3);
  });

  test('a marca do fim falha uma vez: repete-se, e fica gravada', async () => {
    const env = producao();
    const aceites = resendFalso();
    const c = await pessoa(env, 'Uma');
    let vezes = 0;
    partir(env, (sql) => gravacao(sql) && !vezes++ && 'antes');
    assert.equal((await correr(env)).ok, true);
    assert.equal((await marca(env, c.id)).termos_avisados, TERMS_VERSION);
    await correr(env, AGORA + DIA);
    assert.equal(aceites.length, 1);
  });

  test('a marca do fim falha sempre: diz-se no registo, e só se repete no dia seguinte', async () => {
    const env = producao();
    const aceites = resendFalso();
    await pessoa(env, 'Uma');
    const repor = partir(env, (sql) => gravacao(sql) && 'antes');
    const r = await correr(env);
    assert.deepEqual([r.ok, r.enviados], [false, 1]);
    assert.match(r.detalhe, /os emails saíram mas a marca não se gravou/);
    repor();
    for (let h = 1; h < 24; h++) await correr(env, AGORA + h * HORA);
    assert.equal(aceites.length, 1);
    await correr(env, AGORA + DIA);
    await correr(env, AGORA + 2 * DIA);
    assert.equal(aceites.length, 2);
  });

  test('o Resend aceita mas a resposta não chega: repete-se com a mesma chave, e a pessoa recebe um só', async () => {
    const env = producao();
    const entregues = new Map();
    let pedidos = 0;
    globalThis.fetch = async (url, op) => {
      pedidos++;
      const chave = op.headers['Idempotency-Key'];
      const repetido = entregues.has(chave);
      entregues.set(chave, JSON.parse(op.body).to[0]);
      if (!repetido) throw new Error('a ligação caiu');
      return new Response('{"id":"e1"}', { status: 200 });
    };
    const c = await pessoa(env, 'Uma');
    const d = await pessoa(env, 'Duas');
    const r = await correr(env);
    assert.deepEqual([r.ok, r.enviados, pedidos], [true, 2, 4]);
    assert.deepEqual([...entregues.keys()].sort(), [c.id, d.id].map((id) => 'termos/' + TERMS_VERSION + '/' + id).sort());
    await correr(env, AGORA + DIA);
    assert.equal(pedidos, 4);
  });

  test('uma recusa não se repete na mesma hora, e o Resend sem resposta tenta-se duas vezes e fica para amanhã', async () => {
    for (const [resposta, vezes] of [[() => new Response('não', { status: 429 }), 1], [() => { throw new Error('sem rede'); }, 2]]) {
      const env = producao();
      let pedidos = 0;
      globalThis.fetch = async () => { pedidos++; return resposta(); };
      const c = await pessoa(env, 'Uma');
      assert.equal((await correr(env)).ok, false);
      assert.equal(pedidos, vezes);
      assert.equal((await marca(env, c.id)).termos_avisados, null);
    }
  });
});

describe('o cron de hora a hora', () => {
  /* Um cron inteiro, à espera do que ficou em fundo.
     Recebe: env; qual — o horário; quando — o scheduledTime (ms). Devolve: a promessa do fim. */
  const cron = async (env, qual, quando) => {
    const fundo = [];
    await worker.scheduled({ cron: qual, scheduledTime: quando }, env, { waitUntil(p) { fundo.push(p); } });
    await Promise.all(fundo);
  };
  // Recebe: env. Devolve: a promessa das linhas do op_log ({op, ok, detalhe}).
  const ops = async (env) => (await env.DB.prepare('SELECT op, ok, detalhe FROM op_log ORDER BY rowid').all()).results;

  test('a hora dos Termos é a manhã de Lisboa, das 9h às 12h59, com a mudança da hora contada', () => {
    const horas = (mes) => [...Array(24).keys()].filter((h) => horaDosTermos(Date.UTC(2027, mes, 12, h, 0)));
    assert.deepEqual(horas(0), [9, 10, 11, 12], 'inverno');
    assert.deepEqual(horas(6), [8, 9, 10, 11], 'verão, em UTC');
  });

  test('uma versão que chega à tarde só sai na manhã seguinte', async () => {
    const env = producao();
    const aceites = resendFalso();
    await pessoa(env, 'Uma');
    for (let h = 4; h < 24; h++) await cron(env, '0 * * * *', AGORA + h * HORA);
    assert.equal(aceites.length, 0);
    await cron(env, '0 * * * *', AGORA + DIA);
    assert.equal(aceites.length, 1);
  });

  test('manda depois dos avisos de atraso, a partir das 9h de Lisboa, e nunca no diário', async () => {
    const env = producao();
    const aceites = resendFalso();
    await pessoa(env, 'Uma');
    await cron(env, '0 * * * *', AGORA - HORA);
    await cron(env, CRON_DIARIO, AGORA);
    assert.equal(aceites.length, 0);
    await cron(env, '0 * * * *', AGORA);
    assert.equal(aceites.length, 1);
    const linhas = await ops(env);
    assert.deepEqual(linhas.slice(-2).map((l) => l.op), ['atrasos', 'termos']);
    assert.equal(linhas.at(-1).detalhe, 'versão ' + TERMS_VERSION + ': 1 pessoa, 1 email enviado');
    await cron(env, '0 * * * *', AGORA + HORA);
    assert.equal((await ops(env)).filter((l) => l.op === 'termos').length, 1, 'sem ninguém por avisar não deixa linha');
  });

  /* Uma hora do cron com avisos de atraso e emails dos Termos por mandar.
     Recebe: atrasos — a quantas pessoas em dia com os Termos falta um aviso
     de atraso; termos — quantas têm a versão nova por aceitar; recusa — como
     a do resendFalso.
     Devolve: a promessa de { atrasos, termos, consultas, fora } — os emails
     que saíram, por tipo, as consultas que a invocação fez à D1 e os pedidos
     que fez para fora. */
  async function umaHora(atrasos, termos, recusa) {
    const env = producao();
    const aceites = resendFalso(recusa);
    for (let i = 0; i < atrasos; i++) {
      const c = await pessoa(env, 'A' + i, { terms_version: TERMS_VERSION });
      await casa(env, c, 'h' + i);
      await registo(env, 'h' + i, 'rec', 'r' + i, { name: 'Planeado', every: 'monthly', next: '2027-01-02', until: '', muted: false,
        tx: { kind: 'expense', amount: 40, label: '', category: 'Condomínio' } }, c);
    }
    for (let i = 0; i < termos; i++) await pessoa(env, 'T' + i, i ? {} : { email: 'recusada@x.pt' });
    let consultas = 0;
    const prepare = env.DB.prepare.bind(env.DB);
    env.DB.prepare = (sql) => { consultas++; return prepare(sql); };
    let fora = 0;
    const falso = globalThis.fetch;
    globalThis.fetch = (...a) => { fora++; return falso(...a); };
    const relogio = globalThis.setTimeout;
    globalThis.setTimeout = (fn, ms, ...a) => relogio(fn, ms === 600 ? 0 : ms, ...a);   // sem a pausa entre emails
    try { await cron(env, '0 * * * *', AGORA); } finally { globalThis.setTimeout = relogio; }
    const dosTermos = aceites.filter((e) => /Termos/.test(e.subject)).length;
    return { atrasos: aceites.length - dosTermos, termos: dosTermos, consultas, fora };
  }

  test('os dois avisos juntos: até 20 emails, e nunca mais de 50 pedidos para fora por invocação', async () => {
    const casos = [[0, 30, 0, 20], [2, 30, 2, 18], [11, 30, 11, 9], [21, 30, 20, 0]];
    for (const [a, t, saemA, saemT] of casos) {
      const r = await umaHora(a, t);
      assert.deepEqual([r.atrasos, r.termos], [saemA, saemT], a + ' atrasos e ' + t + ' Termos');
      assert.ok(r.fora <= 50, a + ' atrasos: ' + r.fora + ' pedidos');
    }
    // o Resend sem responder a nenhum dos 20: cada um tenta-se duas vezes
    const pior = await umaHora(0, 30, () => { throw new Error('sem rede'); });
    assert.equal(pior.termos, 0);
    assert.ok(pior.fora >= 40 && pior.fora <= 50, 'sem resposta: ' + pior.fora + ' pedidos');
  });

  test('os emails dos Termos não gastam consultas por pessoa', async () => {
    // com 20 já não há lugar para o email das novidades (KAN-581), que tem a consulta dele
    const [um, muitos] = [await umaHora(0, 1), await umaHora(0, 19)];
    assert.deepEqual([um.termos, muitos.termos], [1, 19]);
    assert.equal(muitos.consultas, um.consultas);
  });
});

describe('a carta', () => {
  const L = globalThis.LEGAL;

  test('diz a data e tudo o que mudou, no HTML e no texto, com a app e os textos completos', () => {
    const c = cartaTermos({});
    assert.equal(c.assunto, 'Os Termos do Rendorium mudaram');
    const [a, m, d] = TERMS_VERSION.split('-');
    const visivel = c.html.replace(/<style>[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    for (const t of [c.texto, visivel]) {
      assert.ok(t.includes('Há uma nova versão dos Termos e da Política de Privacidade, de ' + d + '/' + m + '/' + a + '.'));
      for (const linha of L.muda) assert.ok(t.includes(linha), linha);
      assert.match(t, /Se não aceitares, podes guardar uma cópia dos teus dados no ecrã que pede a aceitação e apagar a conta\./);
      assert.match(t, /É um aviso sobre o serviço, e não publicidade\./);
    }
    for (const u of ['https://app.rendorium.com', 'https://rendorium.com/termos', 'https://rendorium.com/privacidade']) {
      assert.ok(c.html.includes('href="' + u + '"') && c.texto.includes(u), u);
    }
  });

  test('as linhas do que mudou são texto: nenhuma traz HTML, que no email saía escapado', () => {
    for (const linha of L.muda) assert.doesNotMatch(linha, /[<>]|&\w+;/, linha);
    assert.doesNotMatch(cartaTermos({}).html, /<img\b|<link\b|<script\b|\bsrc\s*=|url\(|@import/i);
  });
});

test('apagar a conta leva as duas marcas', async () => {
  const env = producao();
  resendFalso();
  const c = await pessoa(env, 'Uma');
  await correr(env);
  assert.equal((await marca(env, c.id)).termos_avisados, TERMS_VERSION);
  await purgeAccount(env, c.id);
  assert.deepEqual({ ...await marca(env, c.id) }, { termos_avisados: null, termos_avisados_em: null });
});
