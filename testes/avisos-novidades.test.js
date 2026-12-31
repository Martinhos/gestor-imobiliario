// O email das novidades (KAN-581, decisão do Martinho a 2026-12-31: «Mandar a
// todos»), no servidor, contra o SQL a sério (testes/lib/bd.js) com a migração
// 0050 e o fetch do Resend falso: quem o recebe e quem não — só quem já
// aceitou a Política que o diz —; uma vez por versão e nunca dois em 24
// horas; o que se acumula num só; os tetos; o correio a recusar ou a não
// responder; as escritas, sempre as mesmas; o cron; a carta, com a saída à
// vista e nos cabeçalhos; a página de saída; a escolha nas Definições; e o
// apagar da conta.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';

import worker from '../worker/src/index.js';
import avisos from '../web/avisos.js';
import { ambiente, conta, pedir, resp } from './lib/api.js';
import { purgeAccount } from '../worker/src/lib/acesso.js';
import { TERMS_VERSION } from '../worker/src/lib/http.js';
import {
  avisarNovidades, novidadesDesde, MAX_NOVIDADES_POR_DIA,
} from '../worker/src/lib/avisos-novidades.js';
import { TERMOS_PASSAGEM } from '../worker/src/lib/termos.js';
import { cartaNovidades } from '../worker/src/lib/correio.js';

const HORA = 3600000;
const DIA = 24 * HORA;
// 12/01/2027 às 09:00 UTC (09:00 em Lisboa)
const AGORA = Date.UTC(2027, 0, 12, 9, 0);

/* Uma lista de novidades de faz-de-conta: a 203 só com o que não existe em
   produção, a 202 e a 201 com o que se vê. */
const LISTA = [
  { v: 203, data: '2027-01-11', titulo: 'Só para a equipa', seccoes: [{ titulo: 'Lab', soDev: true, itens: ['Uma coisa do dev.'] }] },
  { v: 202, data: '2027-01-10', titulo: 'Rendas <mais> claras', seccoes: [
    { titulo: 'Dinheiro', itens: ['A renda & o mês aparecem juntos.', 'Outra coisa.'] }, { titulo: 'Lab', soDev: true, itens: ['Outra do dev.'] }] },
  { v: 201, data: '2027-01-05', titulo: 'Fotos mais rápidas', seccoes: [{ titulo: 'Fotos', itens: ['As fotos abrem logo.'] }] },
];
const V202 = { pausa: 0, versao: 202, lista: LISTA };

const fetchDeAntes = globalThis.fetch;
afterEach(() => { globalThis.fetch = fetchDeAntes; });

/* O Resend de faz-de-conta: guarda cada email que aceita e a chave com que veio.
   Recebe: falha (opcional) — função (endereço, tentativa) que devolve 'recusa',
   'cala' (não responde) ou nada.
   Devolve: { aceites, chaves } — os corpos aceites e todas as Idempotency-Key. */
function resendFalso(falha) {
  const aceites = [], chaves = [];
  globalThis.fetch = async (url, op) => {
    if (!String(url).includes('api.resend.com')) return new Response('', { status: 404 });
    const corpo = JSON.parse(op.body);
    chaves.push(op.headers['Idempotency-Key']);
    const f = falha && falha(corpo.to[0], chaves.length);
    if (f === 'recusa') return new Response('recusado', { status: 422 });
    if (f === 'cala') throw new Error('sem resposta');
    aceites.push(corpo);
    return new Response('{"id":"e1"}', { status: 200 });
  };
  return { aceites, chaves };
}

/* Uma conta que aceitou a Política que fala deste email, com o email
   confirmado e as novidades vistas até à 200, com o que o teste quiser mudar.
   Recebe: env; nome; campos (opcional) — colunas de users a mudar.
   Devolve: a promessa da conta ({id, email, …}). */
async function pessoa(env, nome, campos) {
  const c = await conta(env, nome);
  const v = Object.assign({ terms_version: TERMOS_PASSAGEM, email_verified_at: 1, novidades_avisadas: 200 }, campos || {});
  await env.DB.prepare('UPDATE users SET ' + Object.keys(v).map((k) => k + ' = ?').join(', ') + ' WHERE id = ?')
    .bind(...Object.values(v), c.id).run();
  return c;
}
// Recebe: env; id. Devolve: a promessa da linha dessa conta, só com as colunas deste email.
const linha = async (env, id) => ({ ...await env.DB.prepare(
  'SELECT novidades_email, novidades_escolha_em, novidades_avisadas, novidades_avisadas_em, novidades_chave FROM users WHERE id = ?').bind(id).first() });
const producao = () => ambiente({ ENV_NAME: undefined, RESEND_API_KEY: 'k' });

describe('KAN-581: a quem vai o email das novidades', () => {
  test('a Política que o diz já existe, e a lista da app é a que se manda', () => {
    assert.ok(TERMS_VERSION >= TERMOS_PASSAGEM, 'a versão em vigor já fala deste email');
    assert.match(globalThis.LEGAL.privacidade, /Contar-te por email as novidades da aplicação/);
    assert.equal(novidadesDesde(avisos.VERSAO).length, 0);
    assert.equal(novidadesDesde(avisos.VERSAO - 1)[0].titulo, avisos.AVISOS[0].titulo);
  });

  test('vai a quem tem o email confirmado e aceitou essa Política; aos outros não', async () => {
    const env = producao(), { aceites } = resendFalso();
    const sim = await pessoa(env, 'Sim');
    const nao = [
      await pessoa(env, 'PoliticaVelha', { terms_version: '2026-12-26' }),
      await pessoa(env, 'SemTermos', { terms_version: null }),
      await pessoa(env, 'PorConfirmar', { email_verified_at: null }),
      await pessoa(env, 'Suspensa', { suspended_at: 1 }),
      await pessoa(env, 'DeTeste', { test_owner: 'x' }),
      await pessoa(env, 'Desligou', { novidades_email: 0 }),
    ];
    const r = await avisarNovidades(env, AGORA, 20, V202);
    assert.deepEqual(r, { ok: true, tentados: 1, enviados: 1, detalhe: 'v202: 1 pessoa, 1 email enviado' });
    assert.deepEqual(aceites.map((a) => a.to[0]), [sim.email]);
    assert.equal((await linha(env, sim.id)).novidades_avisadas, 202);
    for (const c of nao.slice(0, 5)) assert.equal((await linha(env, c.id)).novidades_avisadas, 200, c.name);
  });

  test('fora de produção, sem a chave do correio ou sem lugares, não manda nem escreve', async () => {
    for (const [extra, max] of [[{ ENV_NAME: 'dev', RESEND_API_KEY: 'k' }, 20], [{ ENV_NAME: undefined }, 20], [{ ENV_NAME: undefined, RESEND_API_KEY: 'k' }, 0]]) {
      const env = ambiente(extra), { aceites } = resendFalso(), c = await pessoa(env, 'Ana');
      assert.equal((await avisarNovidades(env, AGORA, max, V202)).tentados, 0);
      assert.equal(aceites.length, 0);
      assert.equal((await linha(env, c.id)).novidades_avisadas_em, null);
    }
  });

  test('uma conta nova começa na versão em que nasceu, sem email', async () => {
    const env = producao(), { aceites } = resendFalso();
    const c = await pessoa(env, 'Nova', { novidades_avisadas: null });
    await avisarNovidades(env, AGORA, 20, V202);
    assert.equal(aceites.length, 0);
    assert.equal((await linha(env, c.id)).novidades_avisadas, 202);
  });

  test('quem os desligou e os volta a ligar não recebe o atrasado', async () => {
    const env = producao(), { aceites } = resendFalso(), c = await pessoa(env, 'Volta', { novidades_email: 0 });
    await avisarNovidades(env, AGORA, 20, V202);
    await env.DB.prepare('UPDATE users SET novidades_email = 1 WHERE id = ?').bind(c.id).run();
    await avisarNovidades(env, AGORA + 2 * DIA, 20, V202);
    assert.equal(aceites.length, 0);
  });

  test('uma versão só com o que não existe em produção fica em dia sem email', async () => {
    const env = producao(), { aceites } = resendFalso(), c = await pessoa(env, 'Ana', { novidades_avisadas: 202 });
    const r = await avisarNovidades(env, AGORA, 20, { pausa: 0, versao: 203, lista: LISTA });
    assert.deepEqual([r.tentados, aceites.length, (await linha(env, c.id)).novidades_avisadas], [0, 0, 203]);
  });
});

describe('KAN-581: quando e quantos', () => {
  test('um por versão, e nunca dois em 24 horas: o que sai entretanto vai junto no seguinte', async () => {
    const env = producao(), { aceites } = resendFalso();
    await pessoa(env, 'Ana');
    const v201 = { pausa: 0, versao: 201, lista: LISTA.slice(2) };
    await avisarNovidades(env, AGORA, 20, v201);
    await avisarNovidades(env, AGORA + HORA, 20, v201);
    assert.equal(aceites.length, 1, 'a mesma versão não se repete');
    await avisarNovidades(env, AGORA + 2 * HORA, 20, V202);
    assert.equal(aceites.length, 1, 'duas versões no mesmo dia: o segundo espera');
    await avisarNovidades(env, AGORA + DIA, 20, V202);
    assert.equal(aceites.length, 2);
    assert.ok(aceites[1].text.includes('A renda & o mês aparecem juntos.') && !aceites[1].text.includes('As fotos abrem logo.'), 'só o que mudou desde o último');
  });

  test('o teto por execução e o de 24 horas, somando as execuções', async () => {
    const env = producao(), { aceites } = resendFalso();
    for (let i = 0; i < MAX_NOVIDADES_POR_DIA + 4; i++) await pessoa(env, 'P' + i);
    assert.equal((await avisarNovidades(env, AGORA, 20, V202)).enviados, 20);
    assert.equal((await avisarNovidades(env, AGORA + HORA, 20, V202)).enviados, MAX_NOVIDADES_POR_DIA - 20);
    assert.equal((await avisarNovidades(env, AGORA + 2 * HORA, 20, V202)).tentados, 0);
    assert.equal((await avisarNovidades(env, AGORA + DIA + HORA, 20, V202)).enviados, 4);
    assert.equal(new Set(aceites.map((a) => a.to[0])).size, MAX_NOVIDADES_POR_DIA + 4, 'cada pessoa recebeu um');
  });

  test('recusado: tenta-se outra vez no dia seguinte, sem tapar os outros; sem resposta: repete-se com a mesma chave', async () => {
    const env = producao();
    const ana = await pessoa(env, 'Ana'), rui = await pessoa(env, 'Rui');
    const um = resendFalso((para) => (para === ana.email ? 'recusa' : ''));
    const r = await avisarNovidades(env, AGORA, 20, V202);
    assert.deepEqual([r.ok, r.tentados, r.enviados], [false, 2, 1]);
    assert.match(r.detalhe, /1 falha: resend 422/);
    assert.deepEqual([(await linha(env, ana.id)).novidades_avisadas, (await linha(env, rui.id)).novidades_avisadas], [200, 202]);
    assert.equal(um.aceites.length, 1);
    const dois = resendFalso((para, n) => (n === 1 ? 'cala' : ''));
    assert.equal((await avisarNovidades(env, AGORA + DIA, 20, V202)).enviados, 1);
    assert.deepEqual(dois.chaves, ['novidades/202/' + ana.id, 'novidades/202/' + ana.id]);
  });

  test('são sempre três escritas, com uma pessoa ou com vinte', async () => {
    for (const n of [1, 20]) {
      const env = producao();
      resendFalso();
      for (let i = 0; i < n; i++) await pessoa(env, 'P' + i);
      const sql = [], prepare = env.DB.prepare;
      env.DB = Object.assign({}, env.DB, { prepare: (q) => { sql.push(q.trim().slice(0, 40)); return prepare.call(env.DB, q); } });
      await avisarNovidades(env, AGORA, 20, V202);
      assert.equal(sql.length, 3, sql.join(' | '));
    }
  });

  test('a base a falhar não lança, e quem recebeu não fica por marcar em silêncio', async () => {
    const env = producao();
    resendFalso();
    await pessoa(env, 'Ana');
    const prepare = env.DB.prepare;
    env.DB = Object.assign({}, env.DB, { prepare: (q) => { if (/json_each/.test(q)) throw new Error('D1 em baixo'); return prepare.call(env.DB, q); } });
    const r = await avisarNovidades(env, AGORA, 20, V202);
    assert.equal(r.ok, false);
    assert.match(r.detalhe, /os emails saíram mas a marca não se gravou/);
  });

  test('o cron manda-as de manhã, depois dos Termos, e deixa a linha no registo', async () => {
    const corre = async (hora) => {
      const env = producao(), { aceites } = resendFalso();
      await pessoa(env, 'Ana', { novidades_avisadas: avisos.VERSAO - 1, terms_version: TERMS_VERSION });
      const esperas = [];
      await worker.scheduled({ cron: '0 * * * *', scheduledTime: Date.UTC(2027, 0, 12, hora) }, env, { waitUntil: (p) => esperas.push(p) });
      await Promise.all(esperas);
      const { results } = await env.DB.prepare("SELECT ok, detalhe FROM op_log WHERE op = 'novidades'").all();
      return { aceites, results };
    };
    const manha = await corre(9), tarde = await corre(15);
    assert.deepEqual([manha.aceites.length, manha.results.length], [1, 1]);
    assert.match(manha.results[0].detalhe, new RegExp('^v' + avisos.VERSAO + ': 1 pessoa, 1 email enviado$'));
    assert.deepEqual([tarde.aceites.length, tarde.results.length], [0, 0]);
  });
});

describe('KAN-581: a carta', () => {
  const CHAVE = 'a'.repeat(64);
  test('diz o que mudou, com o texto da app, quem envia e como sair, sem nada de fora do serviço', () => {
    const c = cartaNovidades({}, novidadesDesde(200, LISTA), CHAVE);
    const sair = 'https://app.rendorium.com/sem-novidades?c=' + CHAVE;
    for (const t of [c.texto, c.html]) {
      for (const s of ['Outra coisa.', 'As fotos abrem logo.', 'Deixar de receber', sair, globalThis.LEGAL.operador, globalThis.LEGAL.email]) assert.ok(t.includes(s), s);
      assert.ok(!/do dev/.test(t), 'nada do que só existe fora de produção');
    }
    assert.ok(c.html.includes('A renda &amp; o mês') && !c.html.includes('<mais>'), 'o texto vai escapado');
    assert.ok(c.html.indexOf(sair) < c.html.indexOf('class="rd-rodape"'), 'a saída está no corpo, e não só no rodapé');
    assert.doesNotMatch(c.html, /<img\b|<link\b|<script\b|\bsrc\s*=|url\(|@import/i, 'nada que diga se o email foi aberto');
    assert.doesNotMatch(c.texto, /[!\u{1F300}-\u{1FAFF}]|grátis|convid|promo/iu);
  });

  test('com muitas, as mais recentes vão por extenso e as outras pelo título', () => {
    const muitas = Array.from({ length: 5 }, (_, i) => ({ v: 210 - i, data: '2027-01-01', titulo: 'Versão ' + (210 - i),
      seccoes: [{ titulo: 'S' + i, itens: Array.from({ length: 5 }, (__, j) => 'ponto ' + i + '-' + j) }] }));
    const t = cartaNovidades({}, muitas, CHAVE).texto;
    assert.ok(t.includes('ponto 0-4') && t.includes('ponto 1-4') && !t.includes('ponto 2-0'));
    assert.match(t, /Mais novidades\n- Versão 208\n- Versão 207\n- Versão 206\nLê-as por extenso/);
    const enorme = [{ v: 1, titulo: 'Uma', seccoes: [{ titulo: 'S', itens: Array.from({ length: 30 }, (_, j) => 'p' + j) }] }];
    assert.ok(cartaNovidades({}, enorme, CHAVE).texto.includes('- p29'), 'a mais recente vai sempre inteira');
  });

  test('os cabeçalhos dão o botão do Gmail, com a chave da conta, que não muda', async () => {
    const env = producao(), { aceites } = resendFalso(), c = await pessoa(env, 'Ana');
    await avisarNovidades(env, AGORA, 20, { pausa: 0, versao: 201, lista: LISTA.slice(2) });
    await avisarNovidades(env, AGORA + DIA, 20, V202);
    const { novidades_chave: chave } = await linha(env, c.id);
    assert.match(chave, /^[0-9a-f]{64}$/);
    for (const a of aceites) {
      assert.deepEqual(a.headers, { 'List-Unsubscribe': '<https://app.rendorium.com/sem-novidades?c=' + chave + '>', 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' });
    }
  });
});

describe('KAN-581: deixar de receber', () => {
  const pagina = async (env, c, op) => {
    const r = await worker.fetch(new Request('https://app.rendorium.com/sem-novidades?c=' + c, op), env, { waitUntil() {} });
    return { status: r.status, texto: await r.text(), cab: r.headers };
  };
  const comChave = async (env) => {
    const c = await pessoa(env, 'Ana'), chave = 'b'.repeat(64);
    await env.DB.prepare('UPDATE users SET novidades_chave = ? WHERE id = ?').bind(chave, c.id).run();
    return { c, chave };
  };

  test('abrir a ligação não muda nada; o botão desliga, sem sessão, e a segunda vez diz que já está', async () => {
    const env = producao(), { c, chave } = await comChave(env);
    const antes = await pagina(env, chave);
    assert.equal(antes.status, 200);
    assert.match(antes.texto, /<form method="POST" action="\/sem-novidades\?c=b{64}">/);
    assert.equal((await linha(env, c.id)).novidades_email, 1, 'um antivírus que abre a ligação não desliga');
    const depois = await pagina(env, chave, { method: 'POST' });
    assert.match(depois.texto, /Já não recebes as novidades/);
    const l = await linha(env, c.id);
    assert.equal(l.novidades_email, 0);
    assert.ok(l.novidades_escolha_em > 0, 'fica quando se opôs');
    assert.match((await pagina(env, chave)).texto, /Já não recebes as novidades/);
    assert.match(antes.cab.get('Cache-Control'), /no-store/);
    assert.equal(antes.cab.get('Referrer-Policy'), 'no-referrer');
    assert.ok(!antes.texto.includes(c.email), 'não diz de quem é a conta');
  });

  test('o botão do Gmail (RFC 8058) desliga com um POST', async () => {
    const env = producao(), { c, chave } = await comChave(env);
    const r = await pagina(env, chave, { method: 'POST', body: 'List-Unsubscribe=One-Click', headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
    assert.equal(r.status, 200);
    assert.equal((await linha(env, c.id)).novidades_email, 0);
  });

  test('uma chave que não serve não diz se há conta, e não mexe em nenhuma', async () => {
    const env = producao(), { c } = await comChave(env);
    for (const m of ['GET', 'POST']) {
      for (const k of ['', 'abc', 'c'.repeat(64), "' OR 1=1 --"]) {
        const r = await pagina(env, encodeURIComponent(k), { method: m });
        assert.equal(r.status, 404);
        assert.match(r.texto, /Esta ligação já não serve/);
      }
    }
    assert.equal((await linha(env, c.id)).novidades_email, 1);
    assert.equal((await pagina(env, 'c'.repeat(64), { method: 'DELETE' })).status, 405);
  });

  test('nas Definições: ligado por omissão, lê-se e muda-se, e só com sessão', async () => {
    const env = ambiente(), A = await conta(env, 'Ana'), B = await conta(env, 'Bruno');
    assert.deepEqual(await resp(pedir(env, A, '/api/conta/novidades')), { status: 200, ligado: true });
    assert.deepEqual(await resp(pedir(env, A, '/api/conta/novidades', 'POST', { ligado: false })), { status: 200, ligado: false });
    assert.deepEqual(await resp(pedir(env, A, '/api/conta/novidades')), { status: 200, ligado: false });
    assert.deepEqual(await resp(pedir(env, B, '/api/conta/novidades')), { status: 200, ligado: true });
    assert.ok((await linha(env, A.id)).novidades_escolha_em > 0);
    for (const corpo of [null, {}, { ligado: 'sim' }, { ligado: 0 }]) assert.equal((await resp(pedir(env, A, '/api/conta/novidades', 'POST', corpo))).status, 400);
    assert.equal((await pedir(env, null, '/api/conta/novidades')).status, 401);
  });

  test('quem ainda não aceitou os Termos também as pode desligar', async () => {
    const env = ambiente(), A = await conta(env, 'Ana');
    await env.DB.prepare("UPDATE users SET terms_version = '2026-11-28' WHERE id = ?").bind(A.id).run();
    assert.equal((await resp(pedir(env, A, '/api/conta/novidades', 'POST', { ligado: false }))).status, 200);
  });

  test('apagar a conta leva a chave e as datas', async () => {
    const env = producao(), { c } = await comChave(env);
    resendFalso();
    await avisarNovidades(env, AGORA, 20, V202);
    await purgeAccount(env, c.id);
    const l = await linha(env, c.id);
    assert.deepEqual([l.novidades_escolha_em, l.novidades_avisadas, l.novidades_avisadas_em, l.novidades_chave], [null, null, null, null]);
  });
});
