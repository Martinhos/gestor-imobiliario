// A escrita da casa nos ecrãs da nuvem, nos emails, nos guias e nas respostas
// do servidor: uma só maneira de dizer cada coisa. Cada texto lê-se de quem o
// escreve: a função do ecrã, a rota ou a página.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarTudo, repor, limpar } from './arnes.js';
import { janelasFalsas } from './lib/dom.js';
import { ambiente, conta, casa, pedir, resp } from './lib/api.js';
import { cartaPedidoRecebido, cartaRespostaPedido } from '../worker/src/lib/correio.js';
import { paginaGuia } from '../worker/src/guia-vista.js';
import { GUIAS, guiaPorSlug } from '../worker/src/guias/indice.js';
import { paginaLanding } from '../worker/src/landing.js';
import '../web/legal.js';

const app = carregarTudo();
afterEach(() => repor(app));

/* O texto que se lê de um pedaço de HTML: sem etiquetas, com os espaços juntos.
   Recebe: h — o HTML.
   Devolve: o texto. */
const ler = (h) => String(h).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

/* A app com sessão, sem rede: as janelas e os avisos ficam em listas.
   Recebe: base (opcional) — os registos da base, por lista.
   Devolve: {janelas, avisos}. */
function entrar(base) {
  limpar(app);
  const avisos = [];
  const janelas = janelasFalsas(app, 'render', 'save', 'buildNav', 'setSyncBadge', 'subirPendentes');
  app.modalStack.length = 0;
  app.toast = (t) => { avisos.push(t); };
  app.api = () => Promise.resolve({});
  app.CW.user = { id: 'EU', name: 'Eu', email: 'eu@exemplo.pt' };
  Object.assign(app.db, base);
  return { janelas, avisos };
}

describe('KAN-287: as aspas são as angulares', () => {
  test('recusar um planeado e apagar um inquilino citam o nome entre «»', () => {
    const { janelas } = entrar({
      recurring: [{ id: 'R1', name: 'Condomínio', every: 'month', next: '2026-12-01', tx: { kind: 'expense' } }],
      tenants: [{ id: 'P1', name: 'Ana Sousa' }],
    });
    app.CW.rejectRec('R1');
    assert.match(ler(janelas[0].b), /Salta «Condomínio» desta vez: não cria nenhum movimento/);
    app.selLApagarInquilinos(['P1']);
    assert.match(ler(janelas[1].b), /Apagar «Ana Sousa»\?/);
  });

  test('as instruções do iPhone dizem o nome da opção entre «»', () => {
    entrar();
    app.navigator = Object.assign(Object.create(app.navigator || null), { userAgent: 'iPhone' });
    const t = ler(app.cartaoDaAppNoTelemovel());
    assert.match(t, /Desliza e escolhe «Adicionar ao ecrã principal» e confirma\./);
    assert.match(t, /→ «Adicionar ao ecrã inicial»\./);
  });
});

/* Tudo o que as apresentações dizem: o título e o texto de cada imagem.
   Recebe: como (opcional) — o que fazer a cada frase; por omissão, tira-lhe as
   etiquetas.
   Devolve: as frases, por ordem. */
function textosDasApresentacoes(como = ler) {
  const frases = [];
  for (const id of Object.keys(app.APRESENTACOES)) {
    for (const i of app.APRESENTACOES[id].imagens) {
      frases.push(como(typeof i.titulo === 'function' ? i.titulo() : i.titulo), como(typeof i.texto === 'function' ? i.texto() : i.texto));
    }
  }
  return frases;
}

describe('KAN-285: o «Como se faz» tem um nome só', () => {
  test('as apresentações dizem «Como se faz», e nunca «tutorial»', () => {
    entrar();
    const frases = textosDasApresentacoes();
    assert.ok(frases.length > 40, 'leu as apresentações todas');
    assert.ok(frases.includes('O «Como se faz» fica na Ajuda'));
    assert.deepEqual(frases.filter((f) => /tutoria/i.test(f)), []);
  });
});

describe('KAN-327: a entidade são «as Finanças»', () => {
  test('a apresentação da ficha de um contrato', () => {
    entrar();
    const t = ler(app.aprCContratosFichaTexto());
    assert.match(t, /os inquilinos e o que há a comunicar às Finanças\./);
    assert.deepEqual(textosDasApresentacoes().filter((f) => /\bAT\b/.test(f)), []);
  });
});

describe('KAN-412: a primeira sigla de cada ecrã vem por extenso', () => {
  test('mudar a coluna de vários movimentos diz o que é o AIMI', () => {
    const uma = app.selRazoes({ aimi: 1 }, ['aimi']), duas = app.selRazoes({ aimi: 2 }, ['aimi']);
    assert.equal(uma[0], 'Uma despesa do adicional ao IMI (AIMI) não leva coluna: vai ao quadro do AIMI.');
    assert.equal(duas[0], '2 despesas do adicional ao IMI (AIMI) não levam coluna: vão ao quadro do AIMI.');
  });
});

/* O que se lê na página de um guia, sem o estilo nem os guiões.
   Recebe: slug. Devolve: a promessa do texto. */
const guia = async (slug) => ler((await paginaGuia({ guia: guiaPorSlug(slug), guias: GUIAS }).text())
  .replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/g, '')).replace(/[\u00a0\u202f]/g, ' ');

describe('KAN-416: a página chama-se IRS', () => {
  test('recusar uma renda lembra que se declara, e diz onde não conta', () => {
    const { janelas } = entrar({
      recurring: [{ id: 'R1', name: 'Renda T2', every: 'month', next: '2026-12-01', tx: { kind: 'income', category: 'Rendas', sub: 'Renda mensal' } }],
    });
    app.CW.rejectRec('R1');
    assert.match(ler(janelas[0].b), /continua a declarar-se no IRS: sem a registar, a página do IRS não a conta\./);
  });

  test('os guias mandam à página do IRS, e nunca à «página Declaração»', async () => {
    for (const g of GUIAS) assert.doesNotMatch(await guia(g.slug), /página Declaração/, g.slug);
    assert.match(await guia('recibos-de-renda'), /Se tens dispensa, marca-a na página do IRS do Rendorium/);
  });
});

describe('KAN-393: os guias não presumem quem os lê', () => {
  const FRASES = [
    ['acabar-o-contrato', 'A casa é tua, por inteiro, em compropriedade ou em usufruto, há mais de dois anos, ou recebeste-a por herança'],
    ['declarar-rendas', 'e o imóvel já era teu a 6 de outubro de 2023'],
    ['recibos-de-renda', 'Não tens caixa postal eletrónica, nem a lei te obriga a tê-la'],
    ['comunicar-o-contrato', 'não tiveste nenhuma condenação por uma infração tributária nem uma coima dispensada'],
    ['atualizar-a-renda', 'Sem a cláusula, por tua iniciativa só podes subir até ao coeficiente'],
  ];
  for (const [slug, frase] of FRASES) {
    test(slug, async () => assert.ok((await guia(slug)).includes(frase), frase));
  }

  test('nenhum guia trata quem lê por «dono», «condenado», «obrigado» ou «sozinho»', async () => {
    for (const g of GUIAS) {
      assert.doesNotMatch(await guia(g.slug), /\b(és|eras) (dono|obrigado)|foste condenado|estás atrasado|Sozinho\b/, g.slug);
    }
  });
});

describe('KAN-324: adiciona-se e remove-se', () => {
  test('quem criou um imóvel e o quer fora da lista lê «removeres»', async () => {
    const env = ambiente(), eu = await conta(env, 'Eu');
    await casa(env, eu, 'H1', { id: 'H1', name: 'T2 Arroios' });
    const r = await resp(pedir(env, eu, '/api/houses/H1/participacao', 'DELETE'));
    assert.equal(r.status, 400);
    assert.equal(r.error, 'Criaste este imóvel: para o removeres da tua lista, apaga-o.');
  });

  test('os guias não «tiram» nem «põem»', async () => {
    for (const g of GUIAS) assert.doesNotMatch(await guia(g.slug), /(?<!\p{L})(tir(a|as|e|es|ar|am|ou)(-\p{L}+)?|p[õo]e(m)?(-\p{L}+)?|pôr)(?!\p{L})/iu, g.slug);
  });
});

describe('KAN-323: um registo novo é «adicionado», e a edição «guardada»', () => {
  test('o mesmo Guardar de um cargo diz qual dos dois foi', async () => {
    const { avisos } = entrar();
    app.pullNow = () => Promise.resolve();
    app.document.getElementById = (id) => (id === 'cg_nome' ? { value: 'Gestor' } : null);
    app.document.querySelectorAll = (q) => (q === 'input[data-perm]' ? [{ checked: true, dataset: { perm: 'visit.view' } }] : []);
    app.CW._cargoId = null;
    app.CW.guardarCargo();
    await new Promise((r) => setTimeout(r, 5));
    app.CW._cargoId = 'R7';
    app.CW.guardarCargo();
    await new Promise((r) => setTimeout(r, 5));
    assert.deepEqual([...avisos], ['Cargo adicionado.', 'Cargo guardado.']);
  });

  test('sem imóveis, as apresentações e as boas-vindas pedem para adicionar um', () => {
    entrar({ properties: [] });
    assert.equal(app.aprBVFimTitulo(), 'Adiciona o teu primeiro imóvel');
    assert.deepEqual(textosDasApresentacoes().filter((f) => /\bcria (primeiro|o teu primeiro)/i.test(f)), []);
  });
});

describe('KAN-304: uma voz só, impessoal ou «a app»', () => {
  test('os avisos por email dizem o que a pessoa recebe', () => {
    entrar();
    assert.equal(app.aveTextos.desligado, 'Desligado: não recebes estes avisos');
    assert.equal(app.aveTextos.avisoLigado, 'Avisos ligados. Recebes um email no dia em que um planeado ficar em atraso.');
    assert.equal(app.aveTextos.avisoDesligado, 'Avisos desligados. Deixas de receber emails dos planeados em atraso.');
  });

  test('o servidor confirma o reenvio e recusa o quarto sem falar em «nós»', async () => {
    const env = ambiente(), eu = await conta(env, 'Eu');
    const msgs = [];
    for (let i = 0; i < 4; i++) {
      const r = await resp(pedir(env, eu, '/api/me/confirmar/reenviar', 'POST', {}));
      msgs.push(r.msg || r.error);
    }
    assert.equal(msgs[0], 'Ligação nova enviada para ' + eu.email + '.');
    assert.equal(msgs[3], 'Já pediste 3 emails nesta hora. Espera um pouco, e vê também a pasta de spam.');
  });

  test('as apresentações falam à pessoa, e não em «nós»', () => {
    entrar();
    assert.deepEqual(textosDasApresentacoes().filter((f) => /\b(Vamos|Registamos|Guardamos|Enviámos|Mandamos|Encontrámos)\b/i.test(f)), []);
  });
});

describe('KAN-294: o caminho inteiro, com «→»', () => {
  test('cada caminho das apresentações e das perguntas frequentes existe na gaveta ou nas Definições', () => {
    entrar();
    const grupos = Array.from(app.NAV_GROUPS).map((g) => g.label).filter(Boolean);
    const textos = [...textosDasApresentacoes(String), ...Array.from(app.PERGUNTAS_FREQUENTES).map((p) => p.resposta)];
    const caminhos = textos.flatMap((t) => [...t.matchAll(/<b>([^<]+ → [^<]+)<\/b>/g)].map((m) => m[1]));
    assert.ok(caminhos.length > 10, 'há caminhos para conferir');
    for (const c of caminhos) assert.ok([...grupos, 'Definições', 'Criar', 'Samsung Internet'].includes(c.split(' → ')[0]), c);
    for (const t of textos) assert.doesNotMatch(t, /(Definições|Pessoas|Casas|Dinheiro|Análise|Agenda) › /);
  });

  test('os emails da equipa dizem onde está o pedido', () => {
    const ID = 'ab12cd34-0000';
    for (const c of [cartaPedidoRecebido({}, ID, 'Ajuda'), cartaRespostaPedido({}, 'Ajuda', 'Já está.', ID)]) {
      assert.match(c.texto, /na app, em Definições → Ajuda e sugestões\./);
      assert.doesNotMatch(c.html, /›/);
    }
  });
});

describe('KAN-308: o % escreve-se de uma só maneira', () => {
  test('cada guia usa um só espaço antes do %, do princípio ao fim da página', async () => {
    for (const g of GUIAS) {
      const h = (await (await paginaGuia({ guia: g, guias: GUIAS })).text()).replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/g, '');
      const formas = new Set([...h.replace(/<[^>]+>/g, '').matchAll(/\d(\s*)%/g)].map((m) => m[1]));
      assert.ok(formas.size < 2, g.slug + ': ' + JSON.stringify([...formas]));
    }
  });

  test('a página inicial e os documentos legais não misturam as duas', () => {
    for (const h of [paginaLanding({}), globalThis.LEGAL.termos, globalThis.LEGAL.privacidade]) {
      const limpo = String(h).replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>|<[^>]+>/g, '');
      assert.ok(new Set([...limpo.matchAll(/\d(\s*)%/g)].map((m) => m[1])).size < 2);
    }
  });
});
