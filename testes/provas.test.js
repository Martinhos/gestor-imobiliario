// As provas do que se dá a testar (scripts/provas.mjs e o --provas do
// scripts/kanban.mjs): nenhum «O que testar» chega ao kanban sem os passos
// terem sido percorridos na app, com as frases que citam à vista no ecrã. A
// regra nasceu de dois cartões devolvidos a 2026-12-26, com passos escritos a
// partir do código que não batiam com a app.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { citacoes, comparavel, faltasDoPasso, faltasDaProva, porPercorrer, testesDaProva } from '../scripts/provas.mjs';
import { principal, lerArgumentos } from '../scripts/kanban.mjs';

/* Uma prova de dois testes que serve, para cada teste estragar o que quer.
   Recebe: por (opcional) — os campos por cima.
   Devolve: a prova. */
function prova(por) {
  return Object.assign({ chave: 'KAN-7', versao: 146, testes: [
    { titulo: 'A ficha', passos: [{ texto: 'Abre a despesa.', vi: 'Condomínio 60 €' }, { texto: 'Confirma que diz «Não conta no IRS».', vi: 'Anexo F\nNÃO CONTA NO IRS o imóvel não tem contrato' }] },
    { titulo: 'O email', passos: [{ texto: 'Pede a senha nova.', vi: 'Enviámos-te um email' }, { texto: 'Confirma que o email chega em português.', semApp: 'o email só se lê na caixa de correio' }] },
  ] }, por || {});
}
/* Corre o kanban.mjs com uma prova em memória e uma base que falha se lhe tocarem.
   Recebe: argv; p — a prova; versao — a da app no commit.
   Devolve: { codigo, err }. */
function corre(argv, p, versao) {
  let err = '';
  const nada = () => { throw new Error('chegou à base'); };
  const codigo = principal(argv, { ler: nada, escrever: nada, lerFicheiro: () => (typeof p === 'string' ? p : JSON.stringify(p)), versaoEm: () => versao || 146 }, { out: () => {}, err: (x) => { err += x; } });
  return { codigo, err };
}

describe('scripts/provas.mjs · o que falta a um passo para contar', () => {
  test('as frases entre « », as de fora, comparadas sem espaços nem maiúsculas', () => {
    assert.deepEqual(citacoes('Toca em «Guardar» e vê «fica «Transferência» aqui».'), ['Guardar', 'fica «Transferência» aqui']);
    assert.equal(comparavel('Não conta\n no  IRS…'), 'nãocontanoirs');
    assert.deepEqual(faltasDoPasso({ texto: 'Confirma que diz «Não conta no IRS».', vi: 'NÃO CONTA\nNO IRS' }), []);
    assert.deepEqual(faltasDoPasso({ texto: 'Confirma que diz «Não conta no IRS».', vi: 'Condomínio' }), ['«Não conta no IRS» não estava no ecrã']);
  });
  test('uma frase que não devia aparecer, um «confirma» sem verificação, um passo que rebentou e uma razão curta', () => {
    assert.deepEqual(faltasDoPasso({ texto: 'Confirma que não aparece «Mudar».', vi: 'Coluna Mudar', ausentes: ['Mudar'] }), ['«Mudar» devia não aparecer, e estava no ecrã']);
    assert.deepEqual(faltasDoPasso({ texto: 'Confirma que não aparece «Mudar».', vi: 'Coluna', ausentes: ['Mudar'] }), []);
    assert.deepEqual(faltasDoPasso({ texto: 'Confirma que alinham.', vi: 'x' }), ['pede para confirmar e não tem nenhuma verificação']);
    assert.deepEqual(faltasDoPasso({ texto: 'Confirma que alinham.', vi: 'x', confirmado: [{ o: 'as larguras', ok: false }] }), ['não se confirmou: as larguras']);
    assert.deepEqual(faltasDoPasso({ texto: 'Abre.', vi: 'x', erro: 'não encontrei' }), ['rebentou: não encontrei']);
    assert.equal(faltasDoPasso({ texto: 'Vê o email.', semApp: 'email' }).length, 1);
  });
  test('a chave, a versão e os testes sem nenhum passo percorrido', () => {
    assert.deepEqual(faltasDaProva(prova(), { chave: 'KAN-7', versao: 146 }), []);
    assert.match(faltasDaProva(prova(), { chave: 'KAN-8', versao: 146 })[0], /são do KAN-7, e o cartão é o KAN-8/);
    assert.match(faltasDaProva(prova({ versao: 145 }), { chave: 'KAN-7', versao: 146 })[0], /percorridos na v145, e o commit é da v146/);
    assert.match(faltasDaProva({ chave: 'KAN-7', testes: [] })[0], /não tem testes/);
    assert.equal(porPercorrer(prova()), 'Não percorri na app: «O email», passo 2 (o email só se lê na caixa de correio).');
    assert.equal(testesDaProva(prova())[0].passos, '1. Abre a despesa. 2. Confirma que diz «Não conta no IRS».');
  });
});

describe('scripts/kanban.mjs · nada a testar sem provas', () => {
  const RES = ['resolver', 'KAN-7', '--nota', 'Feito.', '--sem-commit'];
  test('o resolver, o partir, o comentar e o editar recusam um «O que testar» sem provas nem razão', () => {
    for (const argv of [RES.concat(['--testar', '1. a 2. b']), RES.concat(['--teste', 'Um :: 1. a', '--teste', 'Dois :: 1. b']),
      ['partir', 'KAN-7', '--teste', 'Um :: 1. a', '--teste', 'Dois :: 1. b'], ['comentar', 'KAN-7', '--texto', 'Feito.\nO que testar: 1. a'],
      ['editar', 'KAN-7-1', '--descricao', 'O que testar: 1. a 2. b']]) {
      const r = corre(argv, prova());
      assert.equal(r.codigo, 2, JSON.stringify(argv));
      assert.match(r.err, /O que se dá a testar precisa de provas/);
    }
    assert.equal(lerArgumentos(['comentar', 'KAN-7', '--texto', 'Vou ver o que testar.']).texto, 'Vou ver o que testar.', 'um comentário normal passa');
  });
  test('a razão do --sem-provas é por palavras, e o --provas não se junta a passos escritos à mão', () => {
    assert.match(corre(RES.concat(['--testar', '1. a', '--sem-provas', 'porque'])).err, /precisa da razão/);
    assert.match(corre(RES.concat(['--testar', '1. a', '--provas', 'p.json']), prova()).err, /já traz os passos/);
  });
  test('uma prova que não bate, de outra versão ou de outro cartão não chega à base', () => {
    const ma = prova(); ma.testes[0].passos[1].vi = 'Condomínio';
    const r = corre(RES.concat(['--provas', 'p.json']), ma);
    assert.equal(r.codigo, 1);
    assert.match(r.err, /As provas do KAN-7 não servem, e não mexi em nada:\n {2}- teste 1 \(A ficha\), passo 2: «Não conta no IRS» não estava no ecrã/);
    assert.match(corre(RES.concat(['--provas', 'p.json']), prova(), 147).err, /percorridos na v146, e o commit é da v147/);
    assert.match(corre(['resolver', 'KAN-9', '--nota', 'x', '--sem-commit', '--provas', 'p.json'], prova()).err, /são do KAN-7, e o cartão é o KAN-9/);
    assert.match(corre(RES.concat(['--provas', 'p.json']), 'isto não é JSON').err, /Não consegui ler as provas/);
  });
  test('uma prova que serve segue para a base', () => {
    assert.match(corre(RES.concat(['--provas', 'p.json']), prova()).err, /chegou à base/);
    assert.match(corre(['editar', 'KAN-7-1', '--titulo', 'A ficha', '--provas', 'p.json'], prova()).err, /chegou à base/);
    assert.match(corre(['editar', 'KAN-7-1', '--titulo', 'Outro título', '--provas', 'p.json'], prova()).err, /não têm um teste com o título «Outro título»/);
  });
});
