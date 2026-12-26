// As perguntas frequentes da montra (KAN-243).
//
// Antes do fecho, a montra responde às dúvidas de quem ainda está a decidir:
// primeiro as cinco objeções de quem chega pela pesquisa (é mesmo grátis, os
// dados, o trabalho de começar, os quartos, o comproprietário), depois as
// práticas. Este teste guarda a lista (6 a 10, pela ordem, texto simples e na
// voz da casa), a marcação (um <details> por pergunta, sem JavaScript, antes
// do fecho), a folha (o alvo de toque, o estado pela frente, o hover só com
// rato, menos movimento) e que cada afirmação das respostas continua
// verdadeira no código da app que a sustenta.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { paginaLanding, CSS_LANDING, PERGUNTAS_DA_MONTRA } from '../worker/src/landing.js';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const ler = (f) => fs.readFileSync(path.join(AQUI, '..', f), 'utf8');

const HTML = await paginaLanding({ raiz: true }).text();
const SECCAO = /<section class="wrap perguntas-seccao" id="perguntas"[\s\S]*?<\/section>/.exec(HTML)?.[0] || '';
const css = CSS_LANDING;

describe('as perguntas frequentes da montra: a lista', () => {
  test('de 6 a 10, cada uma uma pergunta com resposta, sem repetir', () => {
    const n = PERGUNTAS_DA_MONTRA.length;
    assert.ok(n >= 6 && n <= 10, 'de 6 a 10: ' + n);
    for (const q of PERGUNTAS_DA_MONTRA) {
      assert.match(q.p, /\?$/, 'acaba em «?»: ' + q.p);
      assert.equal(typeof q.r, 'string');
      assert.ok(q.r.length >= 80 && q.r.length <= 420, 'resposta curta mas completa: ' + q.p + ' (' + q.r.length + ')');
      assert.match(q.r, /\.$/, 'a resposta acaba em ponto: ' + q.p);
    }
    assert.equal(new Set(PERGUNTAS_DA_MONTRA.map((q) => q.p)).size, n, 'perguntas únicas');
  });

  test('começa pelas cinco objeções de quem decide, por esta ordem', () => {
    const ordem = [/grátis/i, /dados/i, /trabalho/i, /quartos/i, /dono/i];
    ordem.forEach((re, i) => assert.match(PERGUNTAS_DA_MONTRA[i].p, re, 'a ' + (i + 1) + '.ª: ' + PERGUNTAS_DA_MONTRA[i].p));
  });

  test('texto simples: o que se lê é o que os motores citam', () => {
    for (const q of PERGUNTAS_DA_MONTRA) {
      for (const t of [q.p, q.r]) assert.doesNotMatch(t, /[<>&"{}|]|\s{2}/, 'sem marcas nem espaços dobrados: ' + t);
    }
  });

  test('na voz da casa: por tu, sem «pôr/tirar», sem «cabe», sem exclamações nem hífen de pontuação', () => {
    const tudo = PERGUNTAS_DA_MONTRA.map((q) => q.p + ' ' + q.r).join(' ');
    assert.doesNotMatch(tudo, /\b(?:pôr|põe|pões|tirar|tira|tiras)\b/i, 'adicionar e remover');
    assert.doesNotMatch(tudo, /\b(?:cabe|cabem|caber)\b/i, 'nada de «cabe»');
    assert.doesNotMatch(tudo, /!/, 'sem pontos de exclamação');
    assert.doesNotMatch(tudo, /\(s\)|\(as\)|\(os\)/, 'plurais escritos, nunca «(s)»');
    assert.doesNotMatch(tudo, /\s[-–]\s/, 'sem hífen como pontuação');
    assert.doesNotMatch(tudo, /\p{Extended_Pictographic}/u, 'sem emojis');
    // «vocês» é o plural de tu (tu e o outro dono); «você» seria o trato de cerimónia
    assert.doesNotMatch(tudo, /\bvocê(?!s)|\bo senhor\b|\bpode o utilizador\b/i, 'por tu');
    assert.match(tudo, /\b(?:tens|escolhes|podes|começas|vês|guardas|apagas)\b/, 'e fala contigo');
    assert.doesNotMatch(tudo, /eleva|sem esforço|revoluciona|potencia/i, 'sem os clichés');
  });

  test('não fala do IRS: na montra ele vive no ecrã do Anexo F, no cartão do guia e no rodapé', () => {
    for (const q of PERGUNTAS_DA_MONTRA) assert.doesNotMatch(q.p + ' ' + q.r, /IRS|Anexo F|\bAT\b|Modelo 2|declar/i, q.p);
  });

  test('não promete nem inventa: sem testemunhos, números de utilizadores ou preços', () => {
    const tudo = PERGUNTAS_DA_MONTRA.map((q) => q.p + ' ' + q.r).join(' ');
    assert.doesNotMatch(tudo, /\d+\s*(?:mil\s+)?(?:utilizadores|senhorios|pessoas)|subscri|mensalidade|€/i);
  });

  /* Cada resposta só diz o que a app faz. Aqui ficam presas as afirmações
     que mais facilmente deixariam de ser verdade, ao sítio do código que as
     sustenta: se a app mudar, este teste falha e a resposta reescreve-se. */
  test('cada afirmação das respostas continua verdadeira na app', () => {
    const resposta = (re) => PERGUNTAS_DA_MONTRA.find((q) => re.test(q.p)).r;
    const legal = ler('web/legal.js');
    const def = ler('web/app/definicoes.js');
    const partilha = ler('web/cloud/partilha.js');
    const casos = [
      // é mesmo grátis
      [resposta(/grátis/), /Não há planos, pagamentos nem publicidade, nem limite de imóveis, contratos ou movimentos/,
        legal, /não há subscrições, ' \+\s*'pagamentos, escalões nem publicidade, e não há limites ao número de imóveis, contratos ou ' \+\s*'movimentos/],
      [resposta(/grátis/), /não se vendem nem se cedem para publicidade/, legal, /Não vendemos dados pessoais nem os cedemos para fins publicitários/],
      // os dados
      [resposta(/dados estão seguros/), /Cloudflare, com cópias de segurança diárias/, legal, /Cloudflare, Inc\.[\s\S]*?base de dados/],
      [resposta(/dados estão seguros/), /cópias de segurança diárias/, legal, /Fazemos cópias de segurança diárias/],
      [resposta(/dados estão seguros/), /resumo criptográfico e o acesso aos dados é verificado a cada pedido/, legal,
        /resumo criptográfico, que não as deixa ler e que é diferente em cada ' \+\s*'conta mesmo quando a palavra-passe é igual, a ligação é encriptada, ' \+\s*'as sessões podem ser revogadas em todos os aparelhos e o acesso aos dados é verificado a cada ' \+\s*'pedido/],
      [resposta(/dados estão seguros/), /Definições → Importar e cópias/, def, /label:'Importar e cópias'/],
      // o trabalho de começar
      [resposta(/trabalho/), /começas a partir de hoje/, ler('web/app/planeados.js'), /label:'Começar a partir de hoje'/],
      [resposta(/trabalho/), /registar de uma vez as rendas que faltam/, ler('web/app/planeados.js'), /label:'Preencher '\+n\+' em falta'/],
      [resposta(/trabalho/), /Splitwise/, def, /<h3>Importar do Splitwise<\/h3>/],
      // os quartos e as visitas por quarto
      [resposta(/quartos/), /inteiro ou por quartos/, ler('web/app/imovel.js'), /Por quartos/],
      // o comproprietário: o id e a quota que só muda com todos
      [resposta(/dono\?$/), /escreve o código de partilha do outro, o outro aceita/, partilha, /escreve lá o código do outro, e o outro aceita/],
      [resposta(/dono\?$/), /a divisão só muda quando todos a confirmam/, legal, /a divisão de quotas entre ' \+\s*'comproprietários só muda com a confirmação de todos/],
      // quem ajuda
      [resposta(/acesso a quem me ajuda/), /só edita o que ela própria adicionou/, partilha, /só edita o que ele próprio adicionar/],
      // instalar
      [resposta(/instalar/), /Partilhar → Adicionar ao ecrã principal/, partilha, /Partilha → <b>Adicionar ao ecrã principal<\/b>|Partilhar → <b>Adicionar ao ecrã principal<\/b>/],
      [resposta(/instalar/), /app para Android que descarregas nas Definições/, partilha, /Descarregar a app para Android/],
      // levar os dados e apagar a conta
      [resposta(/apagar a conta/), /exportas os movimentos para uma folha de cálculo/, def, /Os movimentos numa folha de cálculo \(\.xlsx\)/],
      [resposta(/apagar a conta/), /Definições → Segurança apagas a conta/, partilha, /label: 'Segurança'[\s\S]{0,120}apagar a conta/],
      [resposta(/apagar a conta/), /eliminados de imediato/, legal, /os dados são eliminados de imediato/],
    ];
    for (const [texto, diz, fonte, sustenta] of casos) {
      assert.match(texto, diz, 'a resposta diz ' + diz);
      assert.match(fonte, sustenta, 'e a app sustenta-o: ' + sustenta);
    }
  });
});

describe('as perguntas frequentes da montra: a página', () => {
  test('uma secção antes do fecho, depois do cartão do guia, com o título e uma pergunta por <details>', () => {
    assert.ok(SECCAO, 'a secção existe');
    const i = (id) => HTML.indexOf('id="' + id + '"');
    assert.ok(i('guia') < i('perguntas') && i('perguntas') < i('comecar'), 'entre o cartão do guia e o fecho');
    assert.match(SECCAO, /aria-labelledby="t-perguntas"[\s\S]*<h2 id="t-perguntas">Perguntas frequentes<\/h2>/);
    const detalhes = [...SECCAO.matchAll(/<details class="pergunta">\s*<summary><h3 class="pergunta-p">([^<]+)<\/h3><svg[^>]*class="i abrir"[\s\S]*?<\/summary>\s*<p class="pergunta-r">([^<]+)<\/p>\s*<\/details>/g)];
    assert.deepEqual(detalhes.map((m) => ({ p: m[1], r: m[2] })), PERGUNTAS_DA_MONTRA, 'todas, pela ordem e à letra');
    assert.doesNotMatch(SECCAO, /<details[^>]*\sopen/, 'todas fechadas ao chegar');
  });

  test('sem JavaScript: abre e fecha pelo browser, sem data-click nem on…=, sem style=', () => {
    assert.doesNotMatch(SECCAO, /<script|\sdata-click=|\son[a-z]+=|\sstyle=|\shref="#"/i);
    assert.match(SECCAO, /<summary>/);
  });

  test('a pré-visualização mostra as mesmas perguntas, sem os dados estruturados', async () => {
    const previa = await paginaLanding({ raiz: false }).text();
    assert.ok(previa.includes(SECCAO), 'a mesma secção');
    assert.ok(!previa.includes('FAQPage'));
  });
});

describe('as perguntas frequentes da montra: a folha', () => {
  test('a linha da pergunta é um alvo de toque de 48 px ou mais, com o marcador do browser fora', () => {
    assert.match(css, /\.pergunta summary\{[^}]*min-height:48px/);
    assert.match(css, /\.pergunta summary::-webkit-details-marker\{display:none\}/);
    assert.match(css, /\.pergunta summary::marker\{content:''\}/);
    assert.match(css, /\.pergunta summary:focus-visible\{outline:2px solid var\(--accent\)/, 'o anel do foco');
  });

  test('aberta, vê-se pela frente e pela forma, não pelo fundo', () => {
    assert.match(css, /\.pergunta summary:active,\.pergunta\[open\] summary\{color:var\(--accent-text\)\}/);
    assert.match(css, /\.pergunta\[open\] \.i\.abrir\{transform:rotate\(180deg\);color:var\(--accent-text\)\}/);
    const regras = css.match(/\.pergunta[^{]*\{[^}]*\}/g).join('\n');
    assert.doesNotMatch(regras, /\[open\][^{]*\{[^}]*background/, 'nenhum fundo marca o aberto');
  });

  test('o hover só existe com rato, e só muda a cor', () => {
    const semPortao = css.replace(/@media\(hover:hover\) and \(pointer:fine\)\{[\s\S]*?\n\}/g, '');
    assert.doesNotMatch(semPortao, /\.pergunta[^{]*:hover/);
    assert.match(css, /@media\(hover:hover\) and \(pointer:fine\)\{[\s\S]*?\.pergunta summary:hover\{color:var\(--accent-text\)\}/);
  });

  test('o movimento: o chevron por transição, a resposta a chegar, e menos movimento sem deslocar', () => {
    assert.match(css, /\.pergunta \.i\.abrir\{[^}]*transition:transform \.2s var\(--curva\)/);
    assert.match(css, /\.pergunta\[open\] \.pergunta-r\{animation:pergunta-chega \.2s var\(--curva\)\}/);
    assert.match(css, /@keyframes pergunta-chega\{from\{opacity:0;transform:translateY\(-4px\)\}\}/);
    const menos = /@media\(prefers-reduced-motion:reduce\)\{\.pergunta \.i\.abrir\{transition:none\}\s*\.pergunta\[open\] \.pergunta-r\{animation:pergunta-funde \.2s ease\}\}/;
    assert.match(css, menos, 'com menos movimento: o chevron vira sem rodar, e a resposta só funde');
    assert.match(css, /@keyframes pergunta-funde\{from\{opacity:0\}\}/);
    // a resposta não fica escondida em lado nenhum fora das animações
    assert.doesNotMatch(css, /\.pergunta-r\{[^}]*opacity:0/);
  });

  test('as letras e os espaços da secção ficam na escala da montra', () => {
    const letras = [12, 14, 16, 18, 20, 24, 30, 36, 48, 60, 72];
    const espacos = [0, 2, 4, 8, 12, 16, 24, 32, 40, 48, 64, 80, 96];
    const regras = css.match(/\.(?:perguntas|pergunta)[^{]*\{[^}]*\}/g).join('\n');
    for (const m of regras.matchAll(/font-size:([^;}]+)/g)) {
      for (const px of m[1].matchAll(/(\d+)px/g)) assert.ok(letras.includes(Number(px[1])), 'letra ' + m[1]);
    }
    for (const m of regras.matchAll(/(?:padding(?:-top|-bottom)?|gap):([^;}]+)/g)) {
      for (const px of m[1].matchAll(/(\d+)px/g)) assert.ok(espacos.includes(Number(px[1])), 'espaço ' + m[0]);
    }
  });

  test('as perguntas revelam-se ao scroll como o resto, atrás de @supports', () => {
    const bloco = /@supports \(animation-timeline: view\(\)\)\{[\s\S]*?animation-range:entry 8% entry 42%\}/.exec(css)[0];
    assert.match(bloco, /\.perguntas-cab,\.perguntas,/);
  });
});
