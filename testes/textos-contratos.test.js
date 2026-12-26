// O que se lê nos Contratos, nas Visitas e no contrato em PDF: os selos dizem
// o que tem de acontecer e a quem, as frases acabam, e cada aviso diz o que
// falta e como se resolve (a auditoria de textos de 2026-12-10).

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarApp, limpar, repor, igual } from './arnes.js';

const HOJE = '2026-12-10';
const app = carregarApp({ hoje: HOJE });
afterEach(() => repor(app));

/* Uma base com o imóvel P1, o inquilino T1 e o contrato C1, e o que pinta e
   grava calado. Os avisos ficam em app.__avisos.
   Recebe: ct — os campos do contrato que mudam; casa — os do imóvel.
   Devolve: o contrato que ficou na base. */
function monta(ct, casa) {
  limpar(app);
  app.db.owners = [app.normPerson({ id: 'O1', name: 'Rui Alves' })];
  app.db.tenants = [app.normPerson({ id: 'T1', name: 'Ana Rodrigues' })];
  app.db.properties = [app.normProp(Object.assign({ id: 'P1', name: 'T1 Graça', ownerIds: ['O1'], use: 'investimento' }, casa))];
  app.db.contracts = [app.normContract(Object.assign({ id: 'C1', propertyId: 'P1', tenantIds: ['T1'], rent: 800, active: true, start: '2026-01-01', end: '2027-12-31' }, ct))];
  app.__avisos = [];
  ['render', 'save'].forEach((n) => { app[n] = () => {}; });
  app.toast = (m) => { app.__avisos.push(m); };
  return app.db.contracts[0];
}

describe('KAN-411: os selos da lista dos contratos dizem o que fazer', () => {
  /* o selo de um prazo, com os dias que faltam */
  const selo = (tipo, dias, evento) => app.ctTextoDoPrazo({ tipo, dias, evento, alvo: '2027-01-31', chave: tipo + ':C1' });

  test('a data da oposição e a do aumento são as da chegada do aviso, e não as do envio', () => {
    assert.equal(selo('oposicao', 20), 'Aviso de não renovação tem de chegar até 31/01');
    assert.equal(selo('aumento', 20), 'Aviso do aumento tem de chegar até 31/01');
    for (const t of ['oposicao', 'aumento']) assert.doesNotMatch(selo(t, 20), /avisar até|enviar até/i);
  });

  test('o que se comunica diz «às Finanças», sem o nome do formulário', () => {
    assert.equal(selo('modelo2', 20), 'Comunicar às Finanças até 31/01');
    assert.equal(selo('modelo2', -3), 'Comunicação às Finanças em atraso');
    assert.equal(selo('elementos', 0), 'Registar nas Finanças');
  });

  test('o contrato declarado sem número diz que número falta; com ele, nada', () => {
    const c = monta({ fisco: { estado: 'declarado', finalidade: 'hp' } });
    const avisos = () => Array.from(app.ctAvisos(c, app.prop('P1'), { pz: {} }), (x) => x.txt);
    igual(avisos(), ['Falta o n.º do contrato']);
    c.fisco.numero = '123456';
    igual(avisos(), []);
  });

  test('a frase do formulário também conta pela chegada', () => {
    const c = monta();
    assert.match(app.ctFraseDoPrazo(c), /Para não renovar, o aviso ao inquilino tem de chegar até 02\/09\/2027 \(120 dias\)/);
  });
});
