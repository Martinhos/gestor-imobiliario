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
