// A página /assistentes (worker/src/assistentes.js): a documentação pública
// do servidor MCP. O endereço certo em cada host, a ligação do Claude com o
// endereço codificado, o coeficiente e a ferramenta iguais aos do servidor,
// o que se envia e o que não se guarda (com a âncora na Política), o
// ChatGPT para depois, sem JavaScript, com a CSP_ESTRITA, o cabeçalho e o
// rodapé dos guias, e as regras de escrita da casa.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import worker from '../worker/src/index.js';
import { paginaAssistentes, ligacaoDoClaude } from '../worker/src/assistentes.js';
import { FERRAMENTAS, coeficienteDoGuia } from '../worker/src/mcp.js';
import { GUIA } from '../worker/src/guias/atualizar-a-renda.js';
import { paginaLegal } from '../worker/src/legal-vista.js';
import { CSP_ESTRITA } from '../worker/src/lib/http.js';
import { ambiente } from './lib/api.js';

/* O texto visível de uma página: sem as etiquetas, sem o bloco de dados.
   Recebe: html. Devolve: o texto. */
const visivel = (html) => html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ');

describe('a página /assistentes', () => {
  test('na raiz: o endereço de produção, a ligação do Claude, indexada e com as perguntas nos dados', async () => {
    const r = paginaAssistentes({ raiz: true, origem: 'https://rendorium.com' });
    assert.equal(r.headers.get('Content-Type'), 'text/html; charset=utf-8');
    assert.equal(r.headers.get('Content-Security-Policy'), CSP_ESTRITA);
    const html = await r.text();
    assert.ok(!html.includes('${'), 'nada por interpolar');
    assert.match(html, /<strong>https:\/\/rendorium\.com\/mcp<\/strong>/);
    assert.ok(html.includes('href="https://claude.ai/customize/connectors?modal=add-custom-connector&amp;connectorName=Rendorium&amp;connectorUrl=https%3A%2F%2Frendorium.com%2Fmcp"'),
      'a ligação que abre a janela do Claude já preenchida');
    assert.match(html, /<link rel="canonical" href="https:\/\/rendorium\.com\/assistentes">/);
    assert.match(html, /<meta name="robots" content="index,follow">/);
    assert.match(html, /"@type":"FAQPage"/);
    assert.match(html, /<link rel="stylesheet" href="\/paginas\/guia\.css">/, 'o CSS dos guias');
  });

  test('fora da raiz: o endereço do próprio host (o do dev, para provar), sem indexar', async () => {
    const html = await paginaAssistentes({ raiz: false, origem: 'https://dev.rendorium.com' }).text();
    assert.match(html, /<strong>https:\/\/dev\.rendorium\.com\/mcp<\/strong>/);
    assert.ok(html.includes(ligacaoDoClaude('https://dev.rendorium.com/mcp').replace(/&/g, '&amp;')));
    assert.match(html, /noindex,nofollow/);
    assert.doesNotMatch(html, /rel="canonical"|FAQPage/);
    assert.match(html, /href="\/montra">/, 'o início é a montra, ali «/» é a app');
    const estranha = await paginaAssistentes({ raiz: false, origem: '"><script>x()</script>' }).text();
    assert.doesNotMatch(estranha, /<script>x/, 'uma origem que não é um endereço não entra');
    assert.match(estranha, /<strong>https:\/\/rendorium\.com\/mcp<\/strong>/);
  });

  test('diz o mesmo que o servidor: a ferramenta, o ano e o coeficiente', async () => {
    const c = coeficienteDoGuia(GUIA);
    const texto = visivel(await paginaAssistentes({ raiz: true }).text());
    assert.ok(texto.includes(FERRAMENTAS[0].name));
    assert.ok(texto.includes(c.texto) && texto.includes(String(c.ano)) && texto.includes(c.percentagem));
    assert.match(texto, /artigo 25\.º do Novo Regime do Arrendamento Urbano \(NRAU\)/);
  });

  test('diz o que se envia e o que não se guarda, e leva ao ponto da Política que existe', async () => {
    const html = await paginaAssistentes({ raiz: true }).text();
    const texto = visivel(html);
    assert.match(texto, /Não recebemos a conversa nem\s+quem és/);
    assert.match(texto, /Não guardamos a renda nem o endereço IP/);
    assert.match(texto, /O ChatGPT vem depois/);
    assert.match(html, /href="\/privacidade#assistentes"/);
    assert.match(await paginaLegal('privacidade', { raiz: true }).text(), /id="assistentes"/, 'a âncora existe na Política');
    assert.match(html, /href="\/guias\/atualizar-a-renda"/);
  });

  test('é uma página pública dos guias: o cabeçalho, o rodapé, sem JavaScript nem nada em linha', async () => {
    const html = await paginaAssistentes({ raiz: true }).text();
    assert.match(html, /<a class="saltar" href="#conteudo">/, 'a ligação de saltar ao conteúdo');
    assert.match(html, /<details class="gaveta">/, 'o cabeçalho dos guias');
    assert.match(html, /<footer class="wrap rodape">[\s\S]*href="\/termos"[\s\S]*href="\/privacidade"/, 'o rodapé, com os documentos');
    const scripts = html.match(/<script\b[^>]*>/g) || [];
    assert.deepEqual(scripts, ['<script type="application/ld+json">'], 'só o bloco de dados, que não corre');
    assert.doesNotMatch(html, /\sstyle\s*=|\son[a-z]+\s*=|<style/i);
  });

  test('as regras de escrita da casa', async () => {
    const texto = visivel(await paginaAssistentes({ raiz: true }).text());
    assert.doesNotMatch(texto, /!/, 'sem pontos de exclamação');
    assert.doesNotMatch(texto, /\b(pôr|põe|tirar|tira)\b/i, 'adicionar e remover, nunca pôr e tirar');
    assert.doesNotMatch(texto, /\s-\s/, 'sem hífen como pontuação');
    assert.doesNotMatch(texto, /\(s\)/, 'plurais certos');
  });

  test('o worker serve-a em qualquer endereço, antes do reencaminhamento da raiz', async () => {
    const env = ambiente({ ASSETS: { fetch: async () => new Response('não há', { status: 404 }) } });
    const r = await worker.fetch(new Request('https://rendorium.com/assistentes'), env, { waitUntil() {} });
    assert.equal(r.status, 200);
    assert.equal(r.headers.get('Content-Security-Policy'), CSP_ESTRITA, 'o harden deixa a estrita');
    assert.match(await r.text(), /<strong>https:\/\/rendorium\.com\/mcp<\/strong>/);
  });
});
