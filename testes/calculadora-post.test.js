// O simulador do IRS das rendas vai por POST (KAN-197, decisão do Martinho de 2026-12-07): os salários
// e as pensões que se escrevem chegam no corpo do pedido e não ficam no endereço nem no histórico do
// browser. A calculadora da renda, sem dados pessoais, continua em GET. Prova-o pelo worker inteiro
// (o index.js lê o corpo e passa-o ao guia como a consulta) e pelo formulário que o guia desenha.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../worker/src/index.js';
import { ambiente } from './lib/api.js';
import { paginaGuia, calculadoraPorPost } from '../worker/src/guia-vista.js';
import { GUIAS, guiaPorSlug } from '../worker/src/guias/indice.js';

// os ficheiros estáticos: nenhum (as páginas dos guias vêm do worker)
const ASSETS = { fetch: async () => new Response('', { status: 404 }) };
const SIMULADOR = 'https://rendorium.com/guias/simulador-irs-rendas';
const VALORES = 'renda=750&despesas=1200&fim=hp&declaracao=sozinho&outros=20000';

/* Pede uma página dos guias ao worker, na raiz (rendorium.com).
   Recebe: url; init — o RequestInit (o método, o corpo, os cabeçalhos).
   Devolve: {status, cache, allow, html}. */
async function pedirPagina(url, init) {
  const r = await worker.fetch(new Request(url, init), ambiente({ ASSETS, ENV_NAME: undefined }), { waitUntil() {} });
  return { status: r.status, cache: r.headers.get('Cache-Control'), allow: r.headers.get('Allow'), html: await r.text() };
}
const comResultado = (h) => /class="calc-res/.test(h);

describe('a calculadora do simulador vai por POST, e a da renda por GET', () => {
  test('só o simulador pede o POST; o formulário de cada um leva o método dele', async () => {
    assert.deepEqual(GUIAS.filter(calculadoraPorPost).map((g) => g.slug), ['simulador-irs-rendas', 'mais-valias-casa-arrendada']);
    const sim = await paginaGuia({ raiz: true, guia: guiaPorSlug('simulador-irs-rendas'), guias: GUIAS }).text();
    assert.match(sim, /<form class="calc-form" method="post" action="\/guias\/simulador-irs-rendas#calculadora">/);
    const renda = await paginaGuia({ raiz: true, guia: guiaPorSlug('atualizar-a-renda'), guias: GUIAS }).text();
    assert.match(renda, /<form class="calc-form" method="get" action="\/guias\/atualizar-a-renda#calculadora">/);
  });

  test('um POST com os valores no corpo dá o resultado, sem os guardar em cache', async () => {
    const r = await pedirPagina(SIMULADOR, { method: 'POST', body: VALORES, headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
    assert.equal(r.status, 200);
    assert.ok(comResultado(r.html), 'o resultado do simulador');
    assert.equal(r.cache, 'no-store');
  });

  test('os valores no endereço não contam no simulador', async () => {
    const r = await pedirPagina(SIMULADOR + '?' + VALORES);
    assert.equal(r.status, 200);
    assert.ok(!comResultado(r.html), 'sem resultado: a consulta do endereço não se lê');
  });

  test('um corpo de outro tipo, ou grande de mais, não se lê', async () => {
    const json = await pedirPagina(SIMULADOR, { method: 'POST', body: JSON.stringify({ renda: 750 }), headers: { 'Content-Type': 'application/json' } });
    assert.equal(json.status, 200);
    assert.ok(!comResultado(json.html));
    const grande = await pedirPagina(SIMULADOR, { method: 'POST', body: VALORES + '&x=' + 'a'.repeat(5000), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
    assert.ok(!comResultado(grande.html));
  });

  test('um POST a uma calculadora GET é um 405, e a renda continua a ler o endereço', async () => {
    const post = await pedirPagina('https://rendorium.com/guias/atualizar-a-renda', { method: 'POST', body: 'renda=650', headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
    assert.equal(post.status, 405);
    assert.equal(post.allow, 'GET');
    const get = await pedirPagina('https://rendorium.com/guias/atualizar-a-renda?renda=650');
    assert.ok(comResultado(get.html), 'a calculadora da renda dá o resultado pelo endereço');
  });
});
