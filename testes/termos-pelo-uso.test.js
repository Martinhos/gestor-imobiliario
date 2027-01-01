// KAN-582 (decisão do Martinho a 2026-12-31): continuar a usar a app é aceitar
// a versão nova dos Termos e da Política. No servidor, contra o SQL a sério
// (testes/lib/bd.js) com a migração 0051: quem ainda aceita com um toque; os 30
// dias, contados do primeiro aviso; a versão nova só vale depois do primeiro
// toque a seguir a esse dia; o que se guarda e o que não se guarda; o email com
// o dia. Na app: o aviso que não tranca, o «Fechar», e o uso que só conta
// quando é a pessoa a tocar.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';

import { ambiente, conta, pedir, resp } from './lib/api.js';
import { carregarTudo } from './arnes.js';
import { TERMS_VERSION } from '../worker/src/lib/http.js';
import { TERMOS_PASSAGEM, DIAS_DE_AVISO, temDeAceitar, termosDaPessoa, guardarNosTermos } from '../worker/src/lib/termos.js';
import { avisarTermos } from '../worker/src/lib/avisos-termos.js';
import { cartaTermos } from '../worker/src/lib/correio.js';
import { purgeAccount } from '../worker/src/lib/acesso.js';
import worker from '../worker/src/index.js';

const DIA = 86400000;
const NOVA = '2027-06-01';
const T = (s) => Date.parse(s);

const fetchDeAntes = globalThis.fetch;
afterEach(() => { globalThis.fetch = fetchDeAntes; });

// Recebe: env; id. Devolve: a promessa da linha dessa conta, só com as colunas dos Termos.
const linha = async (env, id) => ({ ...await env.DB.prepare(
  'SELECT terms_version, termos_avisados, termos_vistos, termos_vistos_em, termos_usados, termos_usados_em FROM users WHERE id = ?').bind(id).first() });
// Recebe: env; id; campos — colunas de users a mudar. Devolve: a promessa da escrita.
const mudar = (env, id, campos) => env.DB.prepare('UPDATE users SET ' + Object.keys(campos).map((k) => k + ' = ?').join(', ') + ' WHERE id = ?')
  .bind(...Object.values(campos), id).run();

describe('KAN-582: que versão vale para cada pessoa', () => {
  test('até à versão da passagem, aceita-se com um toque; depois dela, nunca mais', () => {
    for (const v of [null, '', '2026-11-28', '2026-12-26']) assert.equal(temDeAceitar(v), true, String(v));
    for (const v of [TERMOS_PASSAGEM, NOVA]) assert.equal(temDeAceitar(v), false, v);
    assert.deepEqual(termosDaPessoa({ terms_version: '2026-12-26' }, T('2027-07-01'), NOVA), { aceitar: true, aviso: null, uso: false });
    assert.deepEqual(termosDaPessoa({ terms_version: TERMOS_PASSAGEM }, T('2027-01-02'), TERMOS_PASSAGEM), { aceitar: false, aviso: null, uso: false });
  });

  test('uma versão nova vale 30 dias inteiros depois do primeiro aviso, na app ou por email', () => {
    const u = { terms_version: TERMOS_PASSAGEM };
    const t = termosDaPessoa(u, T('2027-06-10T15:00Z'), NOVA);
    assert.deepEqual(t, { aceitar: false, aviso: { versao: NOVA, desde: TERMOS_PASSAGEM, vale: '2027-07-11', porVer: true, passou: false }, uso: false });
    const porEmail = { ...u, termos_avisados: NOVA, termos_avisados_em: T('2027-06-02T09:00Z') };
    assert.equal(termosDaPessoa(porEmail, T('2027-06-10'), NOVA).aviso.vale, '2027-07-03');
    // o primeiro dos dois é que conta, e ver o aviso na app depois não o empurra
    const osDois = { ...porEmail, termos_vistos: NOVA, termos_vistos_em: T('2027-06-20T09:00Z') };
    assert.deepEqual(termosDaPessoa(osDois, T('2027-06-21'), NOVA).aviso, { versao: NOVA, desde: TERMOS_PASSAGEM, vale: '2027-07-03', porVer: false, passou: false });
  });

  test('quem só abre a app depois do dia vê primeiro o aviso: um email que saiu não prova que o leu', async () => {
    const u = { terms_version: TERMOS_PASSAGEM, termos_avisados: NOVA, termos_avisados_em: T('2027-06-02T09:00Z') };
    const t = termosDaPessoa(u, T('2027-09-01'), NOVA);
    assert.deepEqual(t, { aceitar: false, aviso: { versao: NOVA, desde: TERMOS_PASSAGEM, vale: '2027-07-03', porVer: true, passou: true }, uso: false });
    const env = ambiente(), A = await conta(env, 'Ana');
    await mudar(env, A.id, u);
    assert.equal((await guardarNosTermos(env, A.id, { uso: NOVA }, T('2027-09-01'), NOVA)).uso, false, 'e o uso não se grava antes disso');
    assert.equal((await linha(env, A.id)).termos_usados, null);
    assert.deepEqual(await guardarNosTermos(env, A.id, { visto: NOVA }, T('2027-09-01'), NOVA), { aceitar: false, aviso: null, uso: true });
  });

  test('sem aviso nenhum nunca passa a valer, por mais tempo que passe', () => {
    const t = termosDaPessoa({ terms_version: TERMOS_PASSAGEM }, T('2028-06-01'), NOVA);
    assert.equal(t.uso, false);
    assert.equal(t.aviso.vale, new Date(T('2028-06-01') + DIAS_DE_AVISO * DIA).toISOString().slice(0, 10));
  });

  test('o aviso de outra versão não serve, e um email reservado que não saiu também não', () => {
    const u = { terms_version: TERMOS_PASSAGEM, termos_vistos: '2027-02-01', termos_vistos_em: T('2027-02-02'), termos_avisados: null, termos_avisados_em: T('2027-06-01') };
    const t = termosDaPessoa(u, T('2027-07-20'), NOVA);
    assert.deepEqual([t.uso, t.aviso.porVer], [false, true]);
  });

  test('passado o dia, falta o primeiro uso; depois dele, nada; e a versão seguinte conta dessa', () => {
    const u = { terms_version: TERMOS_PASSAGEM, termos_vistos: NOVA, termos_vistos_em: T('2027-06-02') };
    assert.equal(termosDaPessoa(u, T('2027-07-01T23:59Z'), NOVA).uso, false);
    assert.deepEqual(termosDaPessoa(u, T('2027-07-02T00:00Z'), NOVA), { aceitar: false, aviso: null, uso: true });
    const usou = { ...u, termos_usados: NOVA };
    assert.deepEqual(termosDaPessoa(usou, T('2027-08-01'), NOVA), { aceitar: false, aviso: null, uso: false });
    assert.equal(termosDaPessoa(usou, T('2028-01-01'), '2027-12-01').aviso.desde, NOVA, 'só o que mudou depois da que já vale');
  });

  test('uma versão depois da passagem traz a ligação ao texto anterior, que ainda vale durante 30 dias', () => {
    assert.ok(TERMS_VERSION >= TERMOS_PASSAGEM);
    if (TERMS_VERSION === TERMOS_PASSAGEM) return;
    for (const d of [globalThis.LEGAL.termos, globalThis.LEGAL.privacidade]) {
      assert.match(d, /<a href="[^"]+">[^<]*versão anterior/i, 'lê «Uma versão nova dos Termos» no docs/armadilhas.md');
    }
  });

  test('e essa ligação abre o texto dessa versão, que diz que já não é a de agora e não se indexa', async () => {
    const abrir = (c) => worker.fetch(new Request('https://rendorium.com' + c), {}, { waitUntil() {} });
    for (const q of ['termos', 'privacidade']) {
      const [, liga, versao] = /<a href="(\/[a-z]+\/(\d{4}-\d{2}-\d{2}))">versão anterior/.exec(globalThis.LEGAL[q]);
      assert.ok(versao < TERMS_VERSION, versao);
      const r = await abrir(liga), html = await r.text();
      assert.equal(r.status, 200);
      assert.ok(html.includes('data-campo="' + q + '">' + globalThis.LEGAL.versoes[versao][q] + '</div>'), 'o texto inteiro desse dia');
      assert.match(html, new RegExp('Esta é uma versão anterior\\. <a href="/' + q + '">Ver a versão de agora</a>'));
      assert.match(html, /<meta name="robots" content="noindex,nofollow">/);
      assert.doesNotMatch(html, /rel="canonical"/);
      assert.equal((await abrir('/' + q + '/2020-01-01')).status, 404, 'uma data que não está guardada');
    }
  });
});

describe('KAN-582: o que o servidor guarda', () => {
  test('o aviso visto e o primeiro uso, cada um uma vez, e nunca como aceitação', async () => {
    const env = ambiente(), A = await conta(env, 'Ana');
    await mudar(env, A.id, { terms_version: TERMOS_PASSAGEM });
    const visto = T('2027-06-05T10:00Z');
    assert.equal((await guardarNosTermos(env, A.id, { visto: NOVA }, visto, NOVA)).aviso.porVer, false);
    await guardarNosTermos(env, A.id, { visto: NOVA }, visto + 5 * DIA, NOVA);
    assert.equal((await linha(env, A.id)).termos_vistos_em, visto, 'a segunda vez não muda o dia');
    await guardarNosTermos(env, A.id, { uso: NOVA }, visto + 10 * DIA, NOVA);
    assert.equal((await linha(env, A.id)).termos_usados, null, 'antes do dia, usar não conta');
    const uso = visto + 40 * DIA;
    assert.deepEqual(await guardarNosTermos(env, A.id, { uso: NOVA }, uso, NOVA), { aceitar: false, aviso: null, uso: false });
    assert.deepEqual(await linha(env, A.id), { terms_version: TERMOS_PASSAGEM, termos_avisados: null, termos_vistos: NOVA,
      termos_vistos_em: visto, termos_usados: NOVA, termos_usados_em: uso });
  });

  test('uma versão que não é a publicada, ou de quem ainda tem de aceitar, não escreve nada', async () => {
    const env = ambiente(), A = await conta(env, 'Ana');
    const antes = await linha(env, A.id);
    for (const v of [NOVA, '1999-01-01', TERMS_VERSION, '']) {
      for (const k of ['visto', 'uso']) assert.equal((await resp(pedir(env, A, '/api/me/terms', 'POST', { [k]: v }))).status, 200);
    }
    assert.deepEqual(await linha(env, A.id), antes);
    await mudar(env, A.id, { terms_version: '2026-11-28' });
    const r = await resp(pedir(env, A, '/api/me/terms', 'POST', { uso: TERMS_VERSION }));
    assert.deepEqual(r.termos, { aceitar: true, aviso: null, uso: false });
    assert.equal((await resp(pedir(env, A, '/api/state/qualquer', 'POST', {}))).erro, 'termos_por_aceitar', 'o portão continua fechado');
  });

  test('o /api/me diz o que falta, e aceitar não mexe na escolha das novidades (KAN-581)', async () => {
    const env = ambiente(), A = await conta(env, 'Ana');
    await mudar(env, A.id, { terms_version: '2026-12-26' });
    assert.deepEqual((await resp(pedir(env, A, '/api/me'))).termos, { aceitar: true, aviso: null, uso: false });
    assert.equal((await resp(pedir(env, A, '/api/me/terms', 'POST', { accept: true, novidades: false }))).status, 200);
    const me = await resp(pedir(env, A, '/api/me'));
    assert.deepEqual([me.terms, me.termos.aceitar], [TERMS_VERSION, false]);
    assert.equal((await resp(pedir(env, A, '/api/conta/novidades'))).ligado, true, 'só se desligam nas Definições ou no email');
  });

  test('uma conta nova nasce com as novidades por email ligadas, diga o pedido o que disser', async () => {
    const env = ambiente();
    for (const nov of [undefined, false]) {
      const email = 'n' + String(nov) + '@exemplo.pt';
      const r = await resp(pedir(env, null, '/api/auth/register', 'POST', { email, password: 'Certa#2026', name: 'N', terms: TERMS_VERSION, novidades: nov }));
      assert.equal(r.status, 201, JSON.stringify(r));
      const u = await env.DB.prepare('SELECT novidades_email AS e, novidades_escolha_em AS q FROM users WHERE email = ?').bind(email).first();
      assert.deepEqual([u.e, u.q], [1, null], 'ligadas, e sem escolha feita');
    }
  });

  test('apagar a conta leva tudo isto', async () => {
    const env = ambiente(), A = await conta(env, 'Ana');
    await mudar(env, A.id, { termos_vistos: NOVA, termos_vistos_em: 1, termos_usados: NOVA, termos_usados_em: 2 });
    await purgeAccount(env, A.id);
    const l = await linha(env, A.id);
    assert.deepEqual([l.terms_version, l.termos_vistos, l.termos_vistos_em, l.termos_usados, l.termos_usados_em], [null, null, null, null, null]);
  });
});

describe('KAN-582: o email', () => {
  test('a quem já passou a regra diz o dia; aos outros pede que aceitem; e não vai a quem já a usa', async () => {
    const env = ambiente({ RESEND_API_KEY: 'k', ENV_NAME: undefined });
    const enviados = {};
    globalThis.fetch = async (u, op) => { const c = JSON.parse(op.body); enviados[c.to[0]] = c; return new Response('{"id":"e"}', { status: 200 }); };
    const agora = T('2027-06-02T09:00Z');
    const nova = await conta(env, 'Nova'), velha = await conta(env, 'Velha'), viu = await conta(env, 'Viu'), usou = await conta(env, 'Usou');
    await mudar(env, nova.id, { terms_version: TERMOS_PASSAGEM, email_verified_at: 1 });
    await mudar(env, velha.id, { terms_version: '2026-11-28', email_verified_at: 1 });
    await mudar(env, viu.id, { terms_version: TERMOS_PASSAGEM, email_verified_at: 1, termos_vistos: NOVA, termos_vistos_em: agora - DIA });
    await mudar(env, usou.id, { terms_version: TERMOS_PASSAGEM, email_verified_at: 1, termos_usados: NOVA });
    assert.equal((await avisarTermos(env, agora, 20, { pausa: 0, versao: NOVA })).enviados, 3);
    assert.equal(enviados[nova.email].subject, 'Os Termos do Rendorium mudam a 03/07/2027');
    assert.match(enviados[nova.email].text, /Se continuares a usar a app a partir de 03\/07\/2027, passa a valer para ti\. Até lá, vale a versão anterior\./);
    assert.equal(enviados[viu.email].subject, 'Os Termos do Rendorium mudam a 02/07/2027', 'conta do dia em que o viu na app');
    assert.equal(enviados[velha.email].subject, 'Os Termos do Rendorium mudaram');
    assert.match(enviados[velha.email].text, /pedimos-te que a aceites/);
    assert.equal(enviados[usou.email], undefined);
    // e o dia do email é o que a app e o servidor usam depois
    const u = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(nova.id).first();
    assert.equal(termosDaPessoa(u, agora + DIA, NOVA).aviso.vale, '2027-07-03');
  });

  test('nenhuma das duas cartas mistura o que é da outra', () => {
    const comDia = cartaTermos({}, TERMOS_PASSAGEM, '2027-07-03').texto, semDia = cartaTermos({}, '2026-12-26').texto;
    assert.doesNotMatch(comDia, /pedimos-te que a aceites|não aceitaste/);
    assert.match(comDia, /apaga a conta em Definições → Segurança\. Não tem custos\./);
    assert.doesNotMatch(semDia, /mudam a \d|a partir desse dia/);
  });
});

describe('KAN-582: a app', () => {
  /* A app com sessão, sem ecrã dos Termos aberto, e com os ouvintes do documento à mão.
     Devolve: { a, postos, pedidos, ouvintes } — os elementos postos no body, os
     pedidos à API e os ouvintes por tipo. */
  function appComSessao() {
    const a = carregarTudo();
    const postos = [], pedidos = [], ouvintes = {}, getEl = a.document.getElementById;
    a.CW.user = { id: 'EU', name: 'Eu', email: 'eu@exemplo.pt' };
    a.api = (m, p, d) => { pedidos.push([m, p, JSON.parse(JSON.stringify(d || null))]); return Promise.resolve({}); };
    a.toast = () => {};
    a.lockScroll = () => {};
    a.document.getElementById = (id) => (id === 'cwTerms' ? postos.find((e) => e.id === id && !e.fora) || null : getEl.call(a.document, id));
    a.document.body.appendChild = (el) => { el.remove = () => { el.fora = true; }; postos.push(el); return el; };
    a.document.addEventListener = (t, f) => { (ouvintes[t] = ouvintes[t] || new Set()).add(f); };
    a.document.removeEventListener = (t, f) => { if (ouvintes[t]) ouvintes[t].delete(f); };
    return { a, postos, pedidos, ouvintes, ecra: () => postos.find((e) => e.id === 'cwTerms' && !e.fora) };
  }
  const AVISO = { versao: NOVA, desde: TERMS_VERSION, vale: '2027-07-03', porVer: true };
  const me = (termos, mais) => ({ terms: TERMS_VERSION, termsCurrent: NOVA, termos: Object.assign({ aceitar: false, aviso: null, uso: false }, termos), ...mais });

  test('quem já aceitou e está em dia não vê nada', () => {
    const x = appComSessao();
    x.a.tratarTermos(me({}));
    x.a.tratarTermos(me({ aviso: { ...AVISO, porVer: false } }));
    assert.equal(x.postos.length, 0);
  });

  test('o aviso diz o dia, não pede que se aceite nem deixa recusar, e o «Fechar» fecha-o e guarda-o', () => {
    const x = appComSessao();
    x.a.LEGAL.mudancas.push({ versao: NOVA, linhas: ['Uma linha de junho.'] });
    x.a.tratarTermos(me({ aviso: AVISO }));
    const h = x.ecra().innerHTML;
    assert.match(h, /Os termos mudam a 03\/07\/2027/);
    assert.match(h, /<li>Uma linha de junho\.<\/li><\/ul>/, 'só o que mudou depois da que vale para a pessoa');
    assert.match(h, /data-click="CW\.termosVistos\(\)">Fechar<\/button>/);
    assert.match(h, /data-click="CW\.copiaNosTermos\(\)"/);
    assert.doesNotMatch(h, /acceptTerms|refuseTerms/);
    x.a.CW.termosVistos();
    assert.equal(x.ecra(), undefined);
    assert.deepEqual(x.pedidos.filter((p) => p[1] === '/api/me/terms'), [['POST', '/api/me/terms', { visto: NOVA }]]);
  });

  test('depois do dia, o aviso diz que mudaram, e só o toque a seguir ao «Fechar» é uso', async () => {
    const x = appComSessao(), api = x.a.api;
    x.a.api = (m, p, d) => { api(m, p, d); return Promise.resolve(d && d.visto ? { termos: { aceitar: false, aviso: null, uso: true } } : {}); };
    x.a.tratarTermos(me({ aviso: { ...AVISO, passou: true } }));
    const h = x.ecra().innerHTML;
    assert.match(h, /Os termos mudaram a 03\/07\/2027/);
    assert.doesNotMatch(h, /a partir desse dia|Até lá/);
    x.a.CW.termosVistos();
    await new Promise((r) => setTimeout(r, 0));
    assert.deepEqual(x.pedidos.map((p) => p[2]), [{ visto: NOVA }]);
    [...x.ouvintes.click].forEach((f) => f({ isTrusted: true }));
    assert.deepEqual(x.pedidos.map((p) => p[2]), [{ visto: NOVA }, { uso: NOVA }]);
  });

  test('o uso só conta quando é a pessoa a tocar, e guarda-se uma vez', () => {
    const x = appComSessao();
    x.a.tratarTermos(me({ uso: true }));
    x.a.tratarTermos(me({ uso: true }));
    const tocar = (e) => [...(x.ouvintes.click || [])].forEach((f) => f(e));
    assert.equal(x.pedidos.length, 0, 'abrir a app não chega');
    tocar({ isTrusted: false });
    assert.equal(x.pedidos.length, 0, 'um clique feito por código também não');
    tocar({ isTrusted: true });
    tocar({ isTrusted: true });
    assert.deepEqual(x.pedidos, [['POST', '/api/me/terms', { uso: NOVA }]]);
    assert.equal(x.ouvintes.click.size + x.ouvintes.keydown.size, 0);
  });

  test('a última aceitação é só isso: «Aceitar e continuar» manda a aceitação e mais nada', () => {
    const x = appComSessao();
    x.a.tratarTermos(me({ aceitar: true }, { terms: '2026-12-26' }));
    assert.match(x.ecra().innerHTML, /data-click="CW\.acceptTerms\(\)">Aceitar e continuar/);
    x.a.CW.acceptTerms();
    assert.deepEqual(x.pedidos.at(-1), ['POST', '/api/me/terms', { accept: true }]);
  });

  test('na vista só de leitura da equipa não faz nada', () => {
    const x = appComSessao();
    x.a.window.CW_LEITURA = {};
    for (const t of [{ aceitar: true }, { aviso: AVISO }, { uso: true }]) x.a.tratarTermos(me(t));
    assert.equal(x.postos.length + Object.keys(x.ouvintes).length, 0);
  });
});
