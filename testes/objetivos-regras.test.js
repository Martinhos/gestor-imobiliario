// As regras dos objetivos e dos roadmaps (worker/src/lib/objetivos.js), que o
// servidor, o script do Claude e o guião do back office partilham: o dia
// AAAA-MM-DD, o intervalo, as dependências sem ciclos, o nível, o estado de
// um passo e o JSON do roadmap que o Claude escreve.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import {
  diaValido, hojeEmLisboa, somarDias, diasEntre, confereTexto, confereTitulo, confereData, confereIntervalo,
  temCiclo, confereDependencias, nivelDoFilho, estadoDoPasso, progresso, confereRoadmap,
  MAX_NIVEIS, MAX_POR_NIVEL, MAX_PASSOS, PASSO_POSICAO,
} from '../worker/src/lib/objetivos.js';

// a frase e o campo de uma recusa, para as comparações
function recusaDe(fn) {
  try { fn(); } catch (e) { return e.recusa || { erro: e.message }; }
  return null;
}

describe('os dias', () => {
  test('diaValido aceita só dias que existem, escritos AAAA-MM-DD', () => {
    assert.equal(diaValido('2026-12-11'), true);
    assert.equal(diaValido('2028-02-29'), true);
    assert.equal(diaValido('2027-02-29'), false);
    assert.equal(diaValido('2026-13-01'), false);
    assert.equal(diaValido('2026-1-01'), false);
    assert.equal(diaValido(20261211), false);
    assert.equal(diaValido(null), false);
  });

  test('hojeEmLisboa dá o dia de Lisboa, também perto da meia-noite em UTC', () => {
    // 2026-07-01 23:30 UTC já é dia 2 em Lisboa (hora de verão, +1)
    assert.equal(hojeEmLisboa(Date.UTC(2026, 6, 1, 23, 30)), '2026-07-02');
    // 2026-12-31 23:30 UTC ainda é dia 31 em Lisboa (inverno, +0)
    assert.equal(hojeEmLisboa(Date.UTC(2026, 11, 31, 23, 30)), '2026-12-31');
    assert.equal(diaValido(hojeEmLisboa()), true);
  });

  test('somarDias e diasEntre atravessam meses, anos e a mudança da hora', () => {
    assert.equal(somarDias('2026-12-30', 3), '2027-01-02');
    assert.equal(somarDias('2027-03-28', 1), '2027-03-29');
    assert.equal(somarDias('2027-01-02', -3), '2026-12-30');
    assert.equal(diasEntre('2026-12-11', '2027-01-11'), 31);
    assert.equal(diasEntre('2027-01-11', '2026-12-11'), -31);
  });
});

describe('os campos', () => {
  test('confereTexto apara, exige e corta no teto', () => {
    assert.equal(confereTexto('  Lançar a app  ', 'titulo', 200, true, 'O título'), 'Lançar a app');
    assert.deepEqual(recusaDe(() => confereTexto('   ', 'titulo', 200, true, 'O título')), { status: 400, frase: 'O título é obrigatório.', campo: 'titulo' });
    assert.equal(recusaDe(() => confereTexto('x'.repeat(201), 'titulo', 200, true, 'O título')).campo, 'titulo');
    assert.equal(recusaDe(() => confereTexto(5, 'nota', 10, false, 'A nota')).frase, 'A nota é um texto.');
    assert.equal(confereTexto(null, 'nota', 10, false, 'A nota'), '');
  });

  test('confereTitulo põe o título numa linha só e exige-o', () => {
    assert.equal(confereTitulo('  Lançar\n\n a   app\t ', 'titulo'), 'Lançar a app');
    assert.equal(recusaDe(() => confereTitulo('\n \t', 'titulo')).frase, 'O título é obrigatório.');
    assert.equal(recusaDe(() => confereTitulo('x'.repeat(201), 'p1')).campo, 'p1');
    assert.equal(recusaDe(() => confereTitulo(7, 'titulo')).frase, 'O título é um texto.');
    const r = confereRoadmap({ passos: [{ ref: 'a', titulo: 'Fase\num' }] }, { nivel: 1, intervalo: null, jaHa: 0 });
    assert.equal(r[0].titulo, 'Fase um');
  });

  test('confereData aceita nada ou um dia, e recusa o resto no campo', () => {
    assert.equal(confereData('', 'inicio'), null);
    assert.equal(confereData(undefined, 'inicio'), null);
    assert.equal(confereData('2027-01-31', 'fim'), '2027-01-31');
    assert.equal(recusaDe(() => confereData('2027-02-31', 'fim')).campo, 'fim');
  });

  test('confereIntervalo: as duas datas ou nenhuma, o fim nunca antes, e obrigatórias com data-alvo', () => {
    assert.deepEqual(confereIntervalo(null, null, false), { inicio: null, fim: null });
    assert.equal(recusaDe(() => confereIntervalo(null, null, true)).campo, 'inicio');
    assert.equal(recusaDe(() => confereIntervalo('2027-01-01', null, false)).campo, 'fim');
    assert.equal(recusaDe(() => confereIntervalo(null, '2027-01-01', false)).campo, 'inicio');
    assert.equal(recusaDe(() => confereIntervalo('2027-01-02', '2027-01-01', false)).frase, 'O fim não pode vir antes do início.');
    assert.deepEqual(confereIntervalo('2027-01-01', '2027-01-01', true), { inicio: '2027-01-01', fim: '2027-01-01' });
  });
});

describe('as dependências', () => {
  test('temCiclo vê ciclos diretos e longos, e não vê o que não é ciclo', () => {
    assert.equal(temCiclo([]), false);
    assert.equal(temCiclo([['b', 'a'], ['c', 'b'], ['c', 'a']]), false);
    assert.equal(temCiclo([['a', 'b'], ['b', 'a']]), true);
    assert.equal(temCiclo([['a', 'b'], ['b', 'c'], ['c', 'd'], ['d', 'a']]), true);
  });

  test('confereDependencias só aceita irmãos vivos, sem o próprio e sem ciclo', () => {
    const irmaos = ['a', 'b', 'c'];
    const ligacoes = [['b', 'a']];
    assert.deepEqual(confereDependencias('c', ['b', 'a', 'b'], irmaos, ligacoes), ['b', 'a']);
    assert.deepEqual(confereDependencias('c', null, irmaos, ligacoes), []);
    assert.equal(recusaDe(() => confereDependencias('c', ['c'], irmaos, ligacoes)).campo, 'depende');
    assert.equal(recusaDe(() => confereDependencias('c', ['z'], irmaos, ligacoes)).frase, 'Um passo só depende de outro do mesmo nível.');
    // a já tem b a depender dele; a depender de b fecha o ciclo
    assert.match(recusaDe(() => confereDependencias('a', ['b'], irmaos, ligacoes)).frase, /ciclo/);
    // as ligações que o próprio passo já tinha são substituídas, não somadas
    assert.deepEqual(confereDependencias('b', ['c'], irmaos, ligacoes), ['c']);
    assert.equal(recusaDe(() => confereDependencias('c', 'a', irmaos, ligacoes)).frase, 'As dependências vão numa lista.');
  });

  test('nivelDoFilho conta os pais até ao objetivo', () => {
    const pais = { s1: null, s2: 's1', s3: 's2' };
    const paiDe = (id) => pais[id];
    assert.equal(nivelDoFilho(null, paiDe), 1);
    assert.equal(nivelDoFilho('s1', paiDe), 2);
    assert.equal(nivelDoFilho('s3', paiDe), 4);
  });
});

describe('o estado e o progresso', () => {
  test('estadoDoPasso: feito ganha a tudo; atrasado só quando o fim já passou', () => {
    const hoje = '2026-12-11';
    assert.equal(estadoDoPasso({ feito_at: 1, fim: '2026-12-01' }, hoje), 'feito');
    assert.equal(estadoDoPasso({ inicio: '2026-11-01', fim: '2026-12-10' }, hoje), 'atrasado');
    assert.equal(estadoDoPasso({ inicio: '2026-11-01', fim: '2026-12-11' }, hoje), 'a-decorrer');
    assert.equal(estadoDoPasso({ inicio: '2026-12-12', fim: '2026-12-20' }, hoje), 'por-fazer');
    assert.equal(estadoDoPasso({}, hoje), 'por-fazer');
  });

  test('progresso conta os feitos', () => {
    assert.deepEqual(progresso([{ feito_at: 5 }, {}, { feito_at: null }, { feito_at: 9 }]), { feitos: 2, total: 4 });
    assert.deepEqual(progresso([]), { feitos: 0, total: 0 });
  });
});

describe('o roadmap que o Claude escreve', () => {
  const intervalo = { inicio: '2026-12-11', fim: '2027-03-31' };
  const bom = () => ({
    passos: [
      { ref: 'pesquisa', titulo: 'Perceber o que falta', inicio: '2026-12-11', fim: '2026-12-31', passos: [
        { ref: 'entrevistas', titulo: 'Falar com cinco senhorios', inicio: '2026-12-11', fim: '2026-12-20' },
        { ref: 'resumo', titulo: 'Escrever o resumo', inicio: '2026-12-21', fim: '2026-12-31', depende: ['entrevistas'] },
      ] },
      { ref: 'desenho', titulo: 'Desenhar', inicio: '2027-01-01', fim: '2027-01-31', depende: ['pesquisa'] },
      { ref: 'contas', titulo: 'Fazer as contas', inicio: '2027-01-01', fim: '2027-02-15', depende: ['pesquisa'] },
      { ref: 'construir', titulo: 'Construir', inicio: '2027-02-15', fim: '2027-03-31', depende: ['desenho', 'contas'] },
    ],
  });

  test('aplana pela ordem de gravar (os pais antes dos filhos) e numera as posições', () => {
    const out = confereRoadmap(bom(), { nivel: 1, intervalo });
    assert.deepEqual(out.map((p) => [p.ref, p.paiRef, p.nivel]), [
      ['pesquisa', null, 1], ['entrevistas', 'pesquisa', 2], ['resumo', 'pesquisa', 2],
      ['desenho', null, 1], ['contas', null, 1], ['construir', null, 1],
    ]);
    assert.deepEqual(out.find((p) => p.ref === 'construir').depende, ['desenho', 'contas']);
    assert.equal(out.find((p) => p.ref === 'contas').posicao, 3 * PASSO_POSICAO);
    assert.equal(out.find((p) => p.ref === 'resumo').posicao, 2 * PASSO_POSICAO);
    assert.ok(out.every((p) => !('filhos' in p)));
  });

  test('recusa cada regra partida, no passo que a parte', () => {
    const partir = (mexer) => { const r = bom(); mexer(r); return recusaDe(() => confereRoadmap(r, { nivel: 1, intervalo })); };
    assert.equal(partir((r) => { r.passos[1].ref = 'pesquisa'; }).frase, 'A ref «pesquisa» repete-se.');
    assert.equal(partir((r) => { r.passos[1].ref = 'Desenho!'; }).campo, 'ref');
    assert.equal(partir((r) => { r.passos[1].titulo = ' '; }).campo, 'desenho');
    assert.equal(partir((r) => { delete r.passos[1].fim; }).campo, 'desenho');
    assert.match(partir((r) => { r.passos[3].fim = '2027-04-01'; }).frase, /sai de 2026-12-11 a 2027-03-31/);
    assert.match(partir((r) => { r.passos[0].passos[1].fim = '2027-01-05'; }).frase, /sai de 2026-12-11 a 2026-12-31/);
    assert.match(partir((r) => { r.passos[3].depende = ['resumo']; }).frase, /só depende de passos do mesmo nível/);
    assert.match(partir((r) => { r.passos[1].inicio = '2026-12-20'; }).frase, /começa antes de «pesquisa» acabar/);
    assert.match(partir((r) => { r.passos[1].depende = ['construir']; r.passos[1].inicio = '2027-03-31'; r.passos[1].fim = '2027-03-31'; r.passos[3].inicio = '2027-03-31'; }).frase, /ciclo/);
    assert.equal(partir((r) => { r.passos[2].depende = ['contas']; }).frase, 'O passo «contas» não pode depender de si próprio.');
    assert.equal(partir((r) => { r.passos = []; }).frase, 'Cada nível tem pelo menos um passo.');
    assert.equal(recusaDe(() => confereRoadmap({ passo: [] }, { nivel: 1, intervalo })).frase, 'O roadmap é um objeto com a lista «passos».');
  });

  test('sem intervalo, nenhum passo leva datas; com intervalo, todos levam', () => {
    const semDatas = { passos: [{ ref: 'a', titulo: 'A' }, { ref: 'b', titulo: 'B', depende: ['a'], passos: [{ ref: 'b1', titulo: 'B1' }] }] };
    assert.equal(confereRoadmap(semDatas, { nivel: 1, intervalo: null }).length, 3);
    const comData = { passos: [{ ref: 'a', titulo: 'A', inicio: '2027-01-01', fim: '2027-01-02' }] };
    assert.match(recusaDe(() => confereRoadmap(comData, { nivel: 1, intervalo: null })).frase, /fica sem datas/);
    assert.match(recusaDe(() => confereRoadmap(semDatas, { nivel: 1, intervalo })).frase, /precisa do início e do fim/);
  });

  test('os tetos: níveis, passos por nível e passos do objetivo', () => {
    // a partir do nível 3, só cabem mais dois níveis
    const fundo = { passos: [{ ref: 'a', titulo: 'A', passos: [{ ref: 'b', titulo: 'B', passos: [{ ref: 'c', titulo: 'C' }] }] }] };
    assert.equal(confereRoadmap(fundo, { nivel: MAX_NIVEIS - 2 }).length, 3);
    assert.match(recusaDe(() => confereRoadmap(fundo, { nivel: MAX_NIVEIS - 1 })).frase, /níveis/);
    const largo = { passos: Array.from({ length: MAX_POR_NIVEL + 1 }, (_, i) => ({ ref: 'p' + i, titulo: 'P' + i })) };
    assert.match(recusaDe(() => confereRoadmap(largo, { nivel: 1 })).frase, /até 20 passos/);
    const dois = { passos: [{ ref: 'a', titulo: 'A' }, { ref: 'b', titulo: 'B' }] };
    assert.equal(confereRoadmap(dois, { nivel: 1, jaHa: MAX_PASSOS - 2 }).length, 2);
    assert.match(recusaDe(() => confereRoadmap(dois, { nivel: 1, jaHa: MAX_PASSOS - 1 })).frase, /até 300 passos/);
  });
});
