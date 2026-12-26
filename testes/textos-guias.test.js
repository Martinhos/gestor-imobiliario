// O que lê quem chega às páginas públicas, sem saber Direito nem finanças:
// os guias, a montra, a página dos assistentes e a de entrar com o Google.
// As siglas vêm por extenso na primeira vez, os termos da lei explicam-se
// onde aparecem, e as frases dizem o que se faz a seguir. Os guias leem-se
// na página desenhada (guia-vista.js:paginaGuia), pela ordem de leitura.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

import { paginaGuia, lerCalculadora } from '../worker/src/guia-vista.js';
import { GUIAS, guiaPorSlug } from '../worker/src/guias/indice.js';
import { paginaLanding, quadroDaMontra } from '../worker/src/landing.js';
import { paginaAssistentes } from '../worker/src/assistentes.js';
import { paginaLegal } from '../worker/src/legal-vista.js';

/* O texto que se vê num pedaço de HTML: sem etiquetas, com as entidades
   desfeitas, os espaços que não quebram como normais e uma linha por bloco.
   Recebe: html. Devolve: o texto. */
const visivel = (html) => html.replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>|<svg[\s\S]*?<\/svg>/g, '')
  .replace(/<\/(p|li|h\d|td|th|dt|dd|div|summary|label)>/g, '\n').replace(/<[^>]+>/g, '')
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
  .replace(/[ \u00a0\u202f]+/g, ' ').replace(/\s*\n\s*/g, '\n');

/* A página de um guia, em HTML. Recebe: slug. Devolve: a promessa do HTML. */
const pagina = (slug) => paginaGuia({ guia: guiaPorSlug(slug), guias: GUIAS }).text();

/* O que se lê na página de um guia, a partir do título.
   Recebe: slug. Devolve: a promessa do texto. */
const lida = async (slug) => visivel((await pagina(slug)).split('<h1>')[1]);

/* O resultado do simulador do IRS das rendas, como quem preenche o
   formulário. Recebe: campos — o que se escreveu. Devolve: a leitura (guia-vista.js:lerCalculadora). */
const simular = (campos) => lerCalculadora(guiaPorSlug('simulador-irs-rendas').calculadora,
  new URLSearchParams({ renda: '800', fim: 'hp', declaracao: 'sozinho', ...campos }));

describe('KAN-392: a primeira vez de cada sigla vem por extenso', () => {
  // a sigla e o nome por extenso que tem de vir antes dela, ou colado a ela
  const SIGLAS = {
    AT: /Autoridade Tributária/, IAS: /indexante dos apoios sociais/, IHRU: /Instituto da Habitação e da Reabilitação Urbana/,
    RSAA: /arrendamento acessível/i, NRAU: /Novo Regime do Arrendamento Urbano/, RAU: /Regime do Arrendamento Urbano/i,
    VPT: /valor patrimonial tributário/, AIMI: /adicional ao I/i, INE: /Instituto Nacional de Estatística/,
  };
  for (const g of GUIAS) {
    test(g.slug, async () => {
      // sem o título, o índice e os títulos das partes, que só nomeiam
      const html = (await pagina(g.slug)).split('</h1>')[1].replace(/<nav[\s\S]*?<\/nav>/g, '').replace(/<h\d[\s\S]*?<\/h\d>/g, '');
      const t = visivel(html.split('id="fontes"')[0]);
      for (const [sigla, extenso] of Object.entries(SIGLAS)) {
        const onde = t.search(new RegExp('(?<![\\p{L}])' + sigla + '(?![\\p{L}])', 'u'));
        if (onde < 0) continue;
        const antes = t.slice(0, onde + 110);
        assert.match(antes, extenso, sigla + ' sem o nome por extenso: «' + t.slice(Math.max(0, onde - 80), onde + 60) + '»');
      }
    });
  }

  test('o «Em resumo» dos recibos diz o IAS por extenso e quanto é', async () => {
    const t = await lida('recibos-de-renda');
    assert.match(t, /até duas vezes o indexante dos apoios sociais \(IAS\), ou seja, 1 045 € nas rendas de 2025/);
  });

  test('o resultado do simulador diz por extenso a quem se envia o contrato', () => {
    const linha = simular({ inicio: '01/10/2026', prazo: '5' }).resultado.tabela.linhas.find((l) => /RSAA/.test(l[0]));
    assert.equal(linha[0], 'Arrendamento acessível (RSAA)');
    assert.match(linha[3], /enviado ao Instituto da Habitação e da Reabilitação Urbana \(IHRU\) até/);
  });
});

describe('KAN-392: a sigla por extenso não muda o que se pede nem quem tem direito', () => {
  test('o valor de aquisição é o da casa, e não o imposto que se pagou', async () => {
    const t = await lida('mais-valias-casa-arrendada');
    assert.match(t, /o valor da casa que serviu para calcular o imposto municipal sobre as transmissões \(IMT\), e não o imposto que pagaste/);
    assert.doesNotMatch(t, /o valor que pagou o imposto/);
  });

  test('o contrato anterior ao RAU diz o limite do rendimento da lei', async () => {
    const t = await lida('imi-e-aimi');
    assert.match(t, /o rendimento anual do agregado do inquilino é inferior a cinco salários mínimos anuais, ou porque o inquilino tem 65 anos ou mais/);
    assert.doesNotMatch(t, /rendimentos baixos/);
  });
});

describe('KAN-391: um termo da lei vem com a explicação ao lado', () => {
  // o guia, a explicação que se lê e o termo cru que já não aparece sozinho
  const FRASES = [
    ['acabar-o-contrato', /Por resolução: um dos dois acaba o contrato porque o outro falhou de forma grave, por exemplo com três meses de renda em atraso/, /por resolução, por caducidade, por denúncia/],
    ['acabar-o-contrato', /Por caducidade: o contrato acaba por si, por exemplo no fim do prazo, se não se renova/],
    ['acabar-o-contrato', /Por denúncia: um dos dois acaba o contrato com um aviso feito com antecedência\. O senhorio só o pode fazer num contrato sem prazo, e nos casos da lei/],
    ['acabar-o-contrato', /Se o contrato fixa a morada para onde vão as cartas, o «domicílio convencionado», a lei abre uma exceção.*mesmo com essa morada, envia a segunda carta/],
    ['acabar-o-contrato', /o dobro desde que fica em mora, isto é, em atraso na entrega/],
    ['atualizar-a-renda', /as regras das cláusulas contratuais gerais, as que já vêm escritas e que quem assina só pode aceitar/],
    ['atualizar-a-renda', /em contratos de prestações sucessivas, os que se pagam período a período, como a renda, permitam aumentos/],
    ['comunicar-o-contrato', /O contrato de comodato, o empréstimo de uma casa sem pagar renda, que não está sujeito a esta comunicação/],
    ['comunicar-o-contrato', /Quem tem de pagar o imposto às Finanças, o «sujeito passivo», é quem entrega a declaração, mas qualquer dos senhorios pode ter de responder se a declaração faltar/],
    ['imi-e-aimi', /até ao imposto calculado à taxa especial do IRS \(uma taxa fixa, fora dos escalões\) que esse artigo indica/, /para que a lei remete/],
    ['mais-valias-casa-arrendada', /taxas liberatórias, em que o imposto fica logo retido na fonte, se não os englobares e se, somados aos dos teus dependentes, passarem 14 vezes o indexante dos apoios sociais por contribuinte \(os dependentes não contam para o limite\)/],
    ['renda-em-atraso', /fica em mora, isto é, em atraso, e se não pagar nos 8 dias seguintes/],
    ['declarar-rendas', /taxa autónoma, à parte dos teus outros rendimentos, de 25 %.*englobar, ou seja, por juntá-las aos teus outros rendimentos/],
  ];
  for (const [slug, tem, saiu] of FRASES) {
    test(slug + ': ' + String(tem).slice(1, 60), async () => {
      const t = await lida(slug);
      assert.match(t, tem);
      if (saiu) assert.doesNotMatch(t, saiu);
    });
  }
});

describe('KAN-390: os quadros do Anexo F dizem o que se escreve em cada campo', () => {
  test('o quadro 4.4 pede quatro dados, um por linha', async () => {
    const t = await lida('declarar-rendas');
    assert.match(t, /quadro 4\.4 do Anexo F\. Cada linha pede quatro dados \([^)]*\):\nQuadro\/Campo: o número do campo da linha do quadro 4\.1 ou 4\.2 onde declaraste a casa de onde saíste\. No 4\.1 é 4001, 4002 e por aí fora; no 4\.2 começa em 4501\.\nNúmero de contrato: [^\n]+\nIdentificação matricial: [^\n]+\nRendas pagas: [^\n]+\n/);
    assert.doesNotMatch(t, /com o campo da linha da casa que arrendaste/);
  });

  test('os quadros 6A, 6B, 6C e 6E dizem que número se escreve', async () => {
    const t = await lida('declarar-rendas');
    assert.match(t, /Para dizeres qual é a linha, escreves o número do campo dela \(4001, 4002 e por aí fora\)/);
    assert.match(t, /o número do campo do quadro 5 onde ficou a renda \(5001, 5002 e por aí fora\)/);
  });
});

describe('KAN-334: o simulador do IRS das rendas não diz um mês pelo número', () => {
  test('um contrato de setembro de 2026 com 12 meses de renda faz a conta, sem erro nenhum', () => {
    const r = simular({ inicio: '01/09/2026', meses: '12' });
    assert.deepEqual(r.campos.map((c) => c.erro).filter(Boolean), []);
    assert.equal(r.resultado.linhas[0].rotulo, 'Rendas de 2026 (12 meses)');
  });

  test('nem o erro nem o resultado escrevem «do 9.º mês»', () => {
    for (const campos of [{ inicio: '01/09/2026', meses: '12' }, { inicio: '01/09/2026', meses: '25' }, { inicio: '01/09/2027' }]) {
      assert.doesNotMatch(JSON.stringify(simular(campos)), /\.º mês/);
    }
  });
});

describe('KAN-282: o estado de uma proposta de lei diz-se pela consequência, e a fase explica-se', () => {
  for (const slug of ['acabar-o-contrato', 'renda-em-atraso']) {
    test(slug, async () => {
      const t = await lida(slug);
      assert.match(t, /A 26 de dezembro de 2026 não é lei, e valem [^:]+: a 30 de setembro, o Parlamento aprovou a ideia geral \(a votação na generalidade\), e a proposta está numa comissão, à espera da discussão artigo a artigo \(a especialidade\)\. Depois faltam essa votação, a votação final/);
      assert.doesNotMatch(t, /aprovada na generalidade|Parlamento, na especialidade|a discutir (o texto )?artigo a artigo/);
    });
  }

  test('o guia da renda moderada explica cada votação, e continua a dizer que ainda não é lei', async () => {
    const t = await lida('renda-moderada-e-rsaa');
    assert.match(t, /na votação final global, a do texto inteiro \([^)]*\), e a 23 de dezembro o Presidente da República assinou-o e anunciou que pede ao Tribunal Constitucional que veja esta norma/);
    assert.match(t, /O pedido não impede a lei de entrar em vigor/);
    assert.match(t, /A 26 de dezembro de 2026, o Orçamento ainda não estava publicado/);
    assert.match(t, /votação artigo a artigo, a votação na especialidade\./);
    assert.match(t, /a redação final, o acerto do texto aprovado, até 9 de dezembro/);
  });
});

describe('KAN-281: uma nota de cobrança do IMI de 100 € cai numa linha só', () => {
  test('a resposta «Quando se paga o IMI?» tem os limites da tabela', () => {
    const q = guiaPorSlug('imi-e-aimi').perguntas.find((x) => x.p === 'Quando se paga o IMI?');
    const linhas = q.r.find((b) => b.info).info.map(visivel);
    assert.deepEqual(linhas, ['Até 100 €: tudo em maio.', 'Mais de 100 € e até 500 €: em maio e em novembro.',
      'Mais de 500 €: em maio, em agosto e em novembro.']);
  });
});

describe('KAN-280: a minuta do quarto separa a escolha do exemplo', () => {
  test('a cláusula 7 dá a escolha num campo e a parte do inquilino noutro', async () => {
    const t = (await lida('arrendar-quartos')).replace(/\s+/g, ' ');
    const c7 = t.split('7. As despesas.')[1].split('8. A caução.')[0];
    assert.match(c7, /\[estão incluídas na renda e ficam a cargo do senhorio, ou são pagas em parte pelo inquilino\]\. A parte do inquilino, \[parte, se houver, Ex: um terço\], paga-se com a renda do mês seguinte/);
    assert.doesNotMatch(c7, /na parte de Ex:/);
  });
});

describe('KAN-275: o cartão da app diz até quando fica o aviso do fim do prazo', () => {
  test('o aviso continua depois do fim do prazo, até ao que o faz sair', async () => {
    assert.match(await lida('acabar-o-contrato'),
      /aparece o aviso «Fim do prazo do contrato»\. Depois do fim do prazo, o aviso continua lá até registares a renovação ou terminares o contrato\./);
  });
});

describe('KAN-273: o aviso do fim do guia do IRS diz o que tem', () => {
  test('o título e a linha do índice são «Na dúvida, não deduzas»', async () => {
    const h = await pagina('declarar-rendas');
    assert.match(h, /<h2 id="t-seguranca">Na dúvida, não deduzas<\/h2>/);
    assert.match(h, /<li><a href="#seguranca">Na dúvida, não deduzas<\/a><\/li>/);
    assert.doesNotMatch(visivel(h), /nota de segurança/i);
  });
});

/* A página de entrar com o Google aberta sem o desafio da app, com um
   documento a fingir. Devolve: {titulo, texto, botao}, o que ela escreve. */
function entrarSemDesafio() {
  const el = () => ({ textContent: '', className: '', href: '', filhos: [], appendChild(f) { this.filhos.push(f); } });
  const ids = { eg: el(), eg_tit: el(), eg_texto: el(), eg_erro: el(), eg_acoes: el() };
  const janela = { URLSearchParams, setTimeout, location: { search: '', hostname: 'rendorium.com' },
    document: { getElementById: (id) => ids[id] || null, createElement: el, documentElement: { classList: { toggle() {} } } } };
  janela.window = janela;
  vm.runInNewContext(fs.readFileSync(new URL('../web/entrar/google.js', import.meta.url), 'utf8'), janela);
  return { titulo: ids.eg_tit.textContent, texto: ids.eg_texto.textContent, botao: ids.eg_acoes.filhos[0].textContent };
}

describe('KAN-278: a marca é «o Rendorium» em todas as páginas públicas', () => {
  const FEMININO = /(^|[\s>"«(])(a|da|na|à|pela|numa) Rendorium/i;
  test('os guias e os simuladores', async () => {
    for (const g of GUIAS) assert.doesNotMatch(await pagina(g.slug), FEMININO, g.slug);
  });

  test('a montra, com o texto das imagens, e a página dos assistentes', async () => {
    const h = await paginaLanding({ raiz: true }).text();
    assert.doesNotMatch(h, FEMININO);
    assert.match(h, /aria-label="A Visão geral do Rendorium num telemóvel:/);
    assert.match(h, /aria-label="O Rendorium no computador:/);
    assert.doesNotMatch(await paginaAssistentes({ raiz: true }).text(), FEMININO);
  });

  test('o botão da página de entrar com o Google, aberta fora da app', () => {
    assert.equal(entrarSemDesafio().botao, 'Abrir o Rendorium no browser');
  });
});

describe('KAN-277: a montra diz o que acontece a um pagamento que não chega', () => {
  test('fica marcado em atraso e aparece primeiro', async () => {
    const t = visivel(await paginaLanding({ raiz: true }).text());
    assert.match(t, /Se um pagamento não chega, fica marcado em atraso e aparece primeiro: o controlo de rendas faz-se sozinho\./);
    assert.doesNotMatch(t, /passa a em atraso/);
  });
});

describe('KAN-276: a secção dos Imóveis da montra acaba numa frase com verbo', () => {
  test('mantém «gestão de imóveis arrendados», que é como se procura', async () => {
    const t = visivel(await paginaLanding({ raiz: true }).text());
    assert.match(t, /e quais têm rendas em atraso\. Fazes a gestão de imóveis arrendados sem folhas de Excel, porque a app soma por ti\./);
  });
});

describe('KAN-272: a ligação do rodapé e a página dos assistentes percebem-se sozinhas', () => {
  test('a montra, os guias e os documentos dizem «A calculadora no Claude»', async () => {
    const paginas = [paginaLanding({ raiz: true }), paginaGuia({ guia: guiaPorSlug('declarar-rendas'), guias: GUIAS }), paginaLegal('termos')];
    for (const p of paginas) {
      const h = await p.text();
      assert.ok(h.includes('<a href="/assistentes">A calculadora no Claude</a>'));
      assert.doesNotMatch(h, /Nos assistentes/);
    }
  });

  test('na página, o MCP e o NRAU vêm por extenso na primeira vez, e o OAuth fica com o nome que o Claude mostra', async () => {
    const t = visivel(await paginaAssistentes({ raiz: true }).text()).replace(/\s+/g, ' ');
    assert.match(t, /artigo 25\.º do Novo Regime do Arrendamento Urbano \(NRAU\), a lei das rendas\./);
    assert.equal(t.indexOf('MCP'), t.indexOf('MCP (Model Context Protocol), a forma comum de ligar um assistente a um serviço de fora'));
    assert.match(t, /deixa em branco os campos do OAuth/);
  });
});

describe('KAN-559: o IMI do T2 Paranhos na montra, nas três prestações que a app conta', () => {
  /* A linha do IMI no ecrã dos Planeados da montra, num dia.
     Recebe: t e o dia (AAAA-MM-DD). Devolve: a promessa do texto da linha. */
  const linhaDoImi = async (t, dia) => {
    t.mock.timers.enable({ apis: ['Date'], now: new Date(dia + 'T12:00:00Z') });
    const h = await paginaLanding({ raiz: true }).text();
    t.mock.timers.reset();
    return visivel(/<b>IMI — T2 Paranhos<\/b>[\s\S]*?<\/b>/.exec(h)[0]);
  };
  for (const [dia, data, valor] of [['2026-02-10', '31/05/2026', '94,66'], ['2026-06-15', '31/08/2026', '94,67'],
    ['2026-09-20', '30/11/2026', '94,67'], ['2026-12-26', '31/05/2027', '94,66']]) {
    test('a ' + dia + ', a próxima é a de ' + data, async (t) => {
      const l = await linhaDoImi(t, dia);
      assert.match(l, new RegExp('em maio, agosto e novembro · próxima ' + data.slice(0, 5)));
      assert.ok(l.includes('−' + valor + ' €'), l);
    });
  }

  test('o resumo do IRS conta as duas prestações dos dez meses, e o imposto desce com elas', () => {
    const t2 = quadroDaMontra(2026).find((l) => l.nome === 'T2 Paranhos');
    assert.equal(Math.round(t2.gastos * 100), 18933);
    assert.equal(t2.imposto, 931.07);
  });
});

describe('KAN-274: o subtítulo do guia do IRS é a frase direta', () => {
  test('por baixo do título, e em mais nenhum sítio fica a de antes', async () => {
    const h = await pagina('declarar-rendas');
    assert.match(h, /<p class="sub">Se tens de declarar as rendas no IRS, como o fazes e que despesas podes deduzir\.<\/p>/);
    assert.doesNotMatch(h, /podes encontrar se/);
    assert.doesNotMatch(await paginaLanding({ raiz: true }).text(), /podes encontrar se/);
  });
});

describe('KAN-308: o % não fica sozinho no princípio de uma linha', () => {
  for (const g of GUIAS) {
    test(g.slug, async () => {
      const h = await pagina(g.slug), corpo = h.slice(h.indexOf('<main'));
      const soltas = [...corpo.matchAll(/>[^<]*</g)].map((m) => m[0]).filter((t) => /\d %/.test(t));
      assert.deepEqual(soltas, [], 'o espaço antes do % é um que não parte');
    });
  }
  test('e há percentagens juntas no guia da renda em atraso', async () => {
    assert.match(await pagina('renda-em-atraso'), /Os 20&nbsp;% não entram neste título/);
  });
});
