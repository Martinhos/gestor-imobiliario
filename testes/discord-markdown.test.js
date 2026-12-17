// O texto de fora não monta markdown nos avisos do Discord (KAN-370): um
// relato anónimo com três crases e uma ligação com máscara
// ([Entrar no back office](https://…)) chegava ao canal da equipa com a
// ligação fora do bloco de código, clicável, e o «Onde» com outra. Prova-se
// pelo caminho real (POST /api/reports sem sessão, o webhook fingido) e pelas
// funções dos embeds, com um leitor que só aceita markdown escapado.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

import * as notify from '../worker/src/notify.js';
import worker from '../worker/src/index.js';
import { ambiente } from './lib/api.js';

const { errorEmbed, ticketEmbed, limiteEmbed } = notify;
const LIGACAO = '[Entrar no back office](https://ataque.example/equipa/entrar)';
const FUGA = 'TypeError x\n```\n**Sessão da equipa expirada** — ' + LIGACAO + '\n```';
const WEBHOOK = 'https://discord.example/api/webhooks/1/x';

const fetchReal = globalThis.fetch;
afterEach(() => { globalThis.fetch = fetchReal; });

/* Texto corrido morto: cada carácter que o markdown do Discord lê vem
   escapado com uma barra (a barra seguida de outro carácter é um par).
   Recebe: s — o valor de um campo ou de uma descrição.
   Devolve: true quando nada fica vivo. */
function soTextoMorto(s) {
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '\\') { i++; continue; }
    if ('`*_~|>#-[]()<@!:'.includes(s[i])) return false;
  }
  return true;
}

/* Um bloco de código que não se abre por dentro: três crases, uma linha, o
   texto sem crase nenhuma, uma linha, três crases.
   Recebe: s — o valor.
   Devolve: true quando é um bloco fechado só nas pontas. */
function blocoFechado(s) {
  return s.startsWith('```\n') && s.endsWith('\n```') && !s.slice(4, -4).includes('`');
}

describe('as formas mortas', () => {
  test('textoSemMarkdown: a ligação com máscara, as crases, as menções e um endereço solto ficam mortos, e lê-se o mesmo', () => {
    const t = notify.textoSemMarkdown('ecrã ' + LIGACAO + ' ``` <@123> @everyone https://ataque.example **x**', 500);
    assert.ok(soTextoMorto(t), t);
    assert.equal(t.replace(/\\(.)/g, '$1'), 'ecrã ' + LIGACAO + ' ``` <@123> @everyone https://ataque.example **x**', 'sem as barras, o texto é o mesmo');
    assert.doesNotMatch(t, /https:\/\//, 'o «://» também vai escapado: um endereço solto não vira ligação');
    assert.equal(notify.textoSemMarkdown(null, 10), '');
    assert.equal(notify.textoSemMarkdown('a'.repeat(50), 10), 'a'.repeat(9) + '…', 'corta antes de escapar');
  });

  test('blocoDeCodigo: as crases do texto não fecham o bloco', () => {
    const b = notify.blocoDeCodigo(FUGA, 900);
    assert.ok(blocoFechado(b), b);
    assert.equal(b.split('```').length, 3, 'só as crases das pontas');
    assert.ok(b.includes(LIGACAO), 'a ligação lê-se, mas dentro do bloco, onde o Discord não a monta');
    assert.equal(notify.blocoDeCodigo('', 10), '```\n—\n```');
    assert.ok(notify.blocoDeCodigo('`'.repeat(2000), 1000).length <= 1024, 'cabe num campo');
  });
});

describe('os embeds com texto de fora', () => {
  test('errorEmbed: a mensagem, o detalhe, o «Onde», a versão e o «Quem»', () => {
    const e = errorEmbed({ id: 'r1', kind: 'client', message: FUGA, detail: '```\n' + LIGACAO, user_id: 'U1 [x](https://a.example)',
      n: 1, created_at: Date.now(), versao: '9](https://a.example)', contexto: 'ecrã [ver](https://ataque.example)', pessoas: 1 }, {});
    assert.ok(blocoFechado(e.description), e.description);
    const campo = (n) => e.fields.find((f) => f.name === n).value;
    assert.ok(blocoFechado(campo('Detalhe')));
    for (const n of ['Onde', 'Versão da app', 'Quem']) assert.ok(soTextoMorto(campo(n)), n + ': ' + campo(n));
    assert.equal(errorEmbed({ id: 'r', kind: 'server', message: 'm', created_at: 0 }, {}).fields[0].value, 'sem sessão');
  });

  test('ticketEmbed: o assunto, o corpo, o nome de quem escreveu e o contexto', () => {
    const e = ticketEmbed({ id: 't1', kind: 'problema', subject: 'Ajuda ' + LIGACAO, body: FUGA, context: '[ver](https://a.example)', created_at: Date.now() },
      { id: 'U1', name: '**Equipa** [oficial](https://a.example)' }, {});
    assert.ok(soTextoMorto(e.description), e.description);
    assert.ok(soTextoMorto(e.title.split(' · ').slice(1).join(' · ')), e.title);
    for (const f of e.fields) assert.ok(soTextoMorto(f.value), f.name + ': ' + f.value);
  });

  test('limiteEmbed: a mensagem e o detalhe em blocos fechados', () => {
    const e = limiteEmbed({ id: 'l1', message: FUGA, detail: FUGA, user_id: null, n: 1, created_at: Date.now() }, {});
    assert.ok(blocoFechado(e.description));
    assert.ok(blocoFechado(e.fields.find((f) => f.name === 'Detalhe').value));
    assert.equal(e.fields[0].value, 'sem conta (pelo IP)');
  });
});

describe('o caminho real: um relato anónimo até ao webhook', () => {
  test('POST /api/reports sem sessão: o embed que sai para o canal não tem a ligação viva', async () => {
    const enviados = [];
    globalThis.fetch = async (url, o) => {
      if (String(url) === WEBHOOK) { enviados.push(JSON.parse(o.body)); return new Response(null, { status: 204 }); }
      return new Response('não fingido', { status: 404 });
    };
    const env = ambiente({ ENV_NAME: undefined, DISCORD_DEV_WEBHOOK: WEBHOOK, ASSETS: { fetch: async () => new Response('', { status: 404 }) } });
    const fundo = [];
    const r = await worker.fetch(new Request('https://app.rendorium.com/api/reports', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: FUGA, detail: 'nada', ecra: '[ver](https://ataque.example)' }),
    }), env, { waitUntil(p) { fundo.push(p); } });
    await Promise.all(fundo);
    assert.equal(r.status, 200);
    assert.equal(enviados.length, 1, 'um aviso no canal dos erros');
    const e = enviados[0].embeds[0];
    assert.ok(blocoFechado(e.description), e.description);
    const fora = e.description.split('```').filter((_, i) => i % 2 === 0).join('');
    assert.doesNotMatch(fora, /\[[^\]]+\]\(https:\/\/ataque\.example/, 'nada fora do bloco');
    const onde = e.fields.find((f) => f.name === 'Onde');
    assert.ok(onde, 'o «Onde» vem do ecrã do relato');
    assert.ok(soTextoMorto(onde.value), onde.value);
  });
});
