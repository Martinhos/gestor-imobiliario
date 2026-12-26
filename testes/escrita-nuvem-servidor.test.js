// A escrita da casa nos ecrãs da nuvem, nos emails, nos guias e nas respostas
// do servidor: uma só maneira de dizer cada coisa. Cada texto lê-se de quem o
// escreve: a função do ecrã, a rota ou a página.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarTudo, repor, limpar } from './arnes.js';
import { janelasFalsas } from './lib/dom.js';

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
   Devolve: as frases, por ordem. */
function textosDasApresentacoes() {
  const frases = [];
  for (const id of Object.keys(app.APRESENTACOES)) {
    for (const i of app.APRESENTACOES[id].imagens) {
      frases.push(ler(typeof i.titulo === 'function' ? i.titulo() : i.titulo), ler(typeof i.texto === 'function' ? i.texto() : i.texto));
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
