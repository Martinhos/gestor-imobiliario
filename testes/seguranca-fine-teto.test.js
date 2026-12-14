// O teto global da leitura da FINE reparte a quota do Workers AI pelos dois
// ambientes (KAN-378): a quota é uma só para a conta Cloudflare (a produção e
// o dev usam o mesmo binding AI), mas cada ambiente conta as leituras na sua
// D1, por isso o teto da produção mais o do dev não passam das 450 leituras
// por dia que cabem em 80% dos 10 000 neurons, com o pior caso de uma
// leitura. A rota usa a parte do ambiente em que corre: 400 na produção (e no
// percurso local), 50 no dev. Quem lê na produção continua com as 5 por
// conta e por dia. Contra o SQL a sério, com um Workers AI de faz-de-conta.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

import { ambiente, conta, resp } from './lib/api.js';
import { handleApi } from '../worker/src/api.js';
import { QUOTA_LEITURAS, TETO_GLOBAL, TETO_GLOBAL_DEV, tetoGlobal, LEITURAS_POR_DIA } from '../worker/src/rotas/fine.js';
import { MODELO, SISTEMA, TETO_TEXTO, MAX_TOKENS_RESPOSTA } from '../worker/src/lib/fine.js';

/* ------------------------------ armações ------------------------------- */

const FINE_MD = '# documento.pdf\n## Contents\n### Page 1\n' +
  'Ficha de Informação Normalizada Europeia (FINE). 1. Mutuante Nome Caixa Geral de Depósitos, S.A. ' +
  'Montante e moeda do empréstimo a conceder 180.000,00 EUR. Duração do empréstimo 360 meses. ' +
  'Tipo de taxa de juro aplicável Variável. Indexante Euribor a 6 meses, com o valor de 2,150 %. ' +
  'Spread 0,850 %. Prestação mensal (capital e juros) 758,89 EUR.\n';

const BRUTO = {
  banco: 'Caixa Geral de Depósitos, S.A.', montante: 180000, prazo_meses: 360, tipo_taxa: 'variavel', taxa_fixa: 3,
  anos_taxa_fixa: null, indexante: '6m', euribor: 2.15, spread: 0.85, comissao_reembolso_fixa: null,
  comissao_reembolso_variavel: 0.5, prestacao: 758.89,
};

/* Um Workers AI de faz-de-conta que lê sempre a mesma FINE e conta as chamadas.
   Devolve: o binding, com .chamadas. */
function aiFalso() {
  const ai = { chamadas: 0 };
  ai.toMarkdown = async () => { ai.chamadas++; return { format: 'markdown', data: FINE_MD }; };
  ai.run = async () => ({ choices: [{ message: { role: 'assistant', content: JSON.stringify(BRUTO) } }] });
  return ai;
}

/* Pede a leitura da FINE, como a app pede.
   Recebe: env; quem — a conta.
   Devolve: promessa de {status, ...o JSON}. */
function ler(env, quem) {
  const h = { 'Content-Type': 'application/pdf', Authorization: 'Bearer ' + quem.token };
  const corpo = new TextEncoder().encode('%PDF-1.7\n%conteúdo\n');
  return resp(handleApi(new Request('https://app.x.pt/api/creditos/fine', { method: 'POST', headers: h, body: corpo }), env, { waitUntil() {} }));
}

/* Põe o contador global do dia num número.
   Recebe: env; n.
   Devolve: a promessa do run. */
const gastas = (env, n) => env.DB.prepare("INSERT OR REPLACE INTO rate_limits (k, n, expires_at) VALUES ('fineg:', ?, ?)")
  .bind(n, Date.now() + 3600e3).run();

const FRASE_TETO = 'Hoje já não dá para ler mais documentos. Preenche à mão, ou tenta amanhã.';

/* -------------------------------- a conta --------------------------------- */

describe('a quota do Workers AI repartida pelos dois ambientes', () => {
  test('a produção e o dev somados não passam das 450 leituras por dia', () => {
    assert.equal(QUOTA_LEITURAS, 450, 'a decisão de 2026-11-01 (com a descida de 500 para 450)');
    assert.ok(TETO_GLOBAL + TETO_GLOBAL_DEV <= QUOTA_LEITURAS, TETO_GLOBAL + ' + ' + TETO_GLOBAL_DEV);
    assert.ok(TETO_GLOBAL + TETO_GLOBAL_DEV <= 450);
    assert.ok(TETO_GLOBAL_DEV >= 1 && TETO_GLOBAL >= 100, 'cada um lê alguma coisa, e a produção mais do que um punhado de contas');
    assert.ok(TETO_GLOBAL > TETO_GLOBAL_DEV, 'a produção fica com a parte maior');
  });

  test('os dois juntos, no pior caso de uma leitura, cabem em 80% dos 10 000 neurons', () => {
    // a mesma conta do «o teto global cabe em 80%» de fine-servidor.test.js
    assert.equal(MODELO, '@cf/ibm-granite/granite-4.0-h-micro');
    const prompt = 126 + Math.ceil(SISTEMA.length * 0.2863);
    const pior = ((prompt + 0.3 * TETO_TEXTO) * 1542 + MAX_TOKENS_RESPOSTA * 10158) / 1e6;
    assert.ok((TETO_GLOBAL + TETO_GLOBAL_DEV) * pior <= 8000, (TETO_GLOBAL + TETO_GLOBAL_DEV) + ' × ' + pior.toFixed(2));
  });

  test('cada ambiente tem a sua parte: o dev pelo ENV_NAME, o resto como a produção', () => {
    assert.equal(tetoGlobal({ ENV_NAME: 'dev' }), TETO_GLOBAL_DEV);
    assert.equal(tetoGlobal({}), TETO_GLOBAL, 'a produção não tem ENV_NAME');
    assert.equal(tetoGlobal({ ENV_NAME: 'percurso' }), TETO_GLOBAL);
    assert.equal(TETO_GLOBAL, 400);
    assert.equal(TETO_GLOBAL_DEV, 50);
  });
});

/* -------------------------------- a rota ---------------------------------- */

describe('a rota usa a parte do ambiente em que corre', () => {
  test('no dev, a leitura n.º 50 do dia passa e a 51.ª é 429 sem chegar ao Workers AI', async () => {
    const env = ambiente({ ENV_NAME: 'dev', AI: aiFalso() });
    const quem = await conta(env, 'Ana');
    await gastas(env, TETO_GLOBAL_DEV - 1);
    assert.equal((await ler(env, quem)).status, 200);
    const r = await ler(env, quem);
    assert.equal(r.status, 429);
    assert.equal(r.error, FRASE_TETO);
    assert.equal(env.AI.chamadas, 1);
  });

  test('na produção, a leitura n.º 400 passa e a 401.ª é 429; as 5 por conta ficam como estavam', async () => {
    const env = ambiente({ ENV_NAME: undefined, AI: aiFalso() });
    const quem = await conta(env, 'Ana');
    await gastas(env, TETO_GLOBAL - 1);
    assert.equal((await ler(env, quem)).status, 200);
    const r = await ler(env, quem);
    assert.equal(r.status, 429);
    assert.equal(r.error, FRASE_TETO);
    // com o dia novo do teto global, o limite da conta continua o de sempre
    await env.DB.prepare("DELETE FROM rate_limits WHERE k = 'fineg:'").run();
    await env.DB.prepare("DELETE FROM rate_limits WHERE k LIKE 'fine:%'").run();
    assert.equal(LEITURAS_POR_DIA, 5);
    for (let i = 0; i < 5; i++) assert.equal((await ler(env, quem)).status, 200, 'leitura ' + (i + 1));
    assert.match((await ler(env, quem)).error, /^Já leste 5 documentos hoje/);
  });
});
