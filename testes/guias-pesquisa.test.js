// O núcleo da pesquisa e dos destaques dos guias (worker/src/guias/pesquisa.js,
// KAN-254): os termos como na app (palavras e frases entre aspas, sem acentos),
// a pontuação pelo sítio onde o termo aparece, a época do ano, as três ordens,
// os quatro destaques da /guias, e as funções que o cliente leva com
// .toString() a darem o mesmo fora do módulo.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import {
  EPOCAS, FIXOS, DESTAQUES, ORDENS, FUNCOES_DO_CLIENTE, normalizar, termosDaPesquisa, pontuar, naEpoca, procurar,
  temaDoGuia, textoDaPesquisa, indiceDaPesquisa, mesEmLisboa, guiasEmDestaque, temasDosGuias,
} from '../worker/src/guias/pesquisa.js';
import { GUIAS } from '../worker/src/guias/indice.js';
import { dataPorExtenso } from '../worker/src/guia-vista.js';

const INDICE = indiceDaPesquisa(GUIAS);
// Recebe: op — as opções do procurar. Devolve: os slugs, pela ordem.
const slugs = (op) => procurar(INDICE, op).map((e) => e.slug);
// Recebe: mes — 1 a 12. Devolve: uma Date a meio desse mês de 2026, ao meio-dia em Lisboa.
const emMes = (mes) => new Date(Date.UTC(2026, mes - 1, 15, 12));

describe('os termos e a comparação', () => {
  test('normalizar tira acentos e maiúsculas e junta os espaços', () => {
    assert.equal(normalizar('  Março  ÉPOCA\tçã '), 'marco epoca ca');
    assert.equal(normalizar(null), '');
  });

  test('palavras e frases entre aspas, como o lfHit da app', () => {
    assert.deepEqual(termosDaPesquisa('IMI "renda em atraso" Fiador'), ['renda em atraso', 'imi', 'fiador']);
    assert.deepEqual(termosDaPesquisa('   '), []);
    assert.deepEqual(termosDaPesquisa('"sem fecho'), ['sem', 'fecho']);
    assert.deepEqual(termosDaPesquisa(undefined), []);
  });

  test('a pontuação: 3 no título, 2 no tema, 1 no resto, 0 quando um termo falta', () => {
    const e = { campos: { titulo: 'atualizar a renda', tema: 'arrendamento', resto: 'coeficiente outubro' } };
    assert.equal(pontuar(e, ['renda']), 3);
    assert.equal(pontuar(e, ['arrendamento']), 2);
    assert.equal(pontuar(e, ['coeficiente']), 1);
    assert.equal(pontuar(e, ['renda', 'coeficiente']), 4);
    assert.equal(pontuar(e, ['renda', 'quartos']), 0);
    assert.equal(pontuar(e, []), 1);
  });
});

describe('o índice', () => {
  test('uma entrada por guia, com o tema do chapéu e o texto que se pesquisa', () => {
    assert.equal(INDICE.length, GUIAS.length);
    for (const e of INDICE) {
      assert.ok(e.tema && !/^Guia/.test(e.tema), e.slug + ': o tema sem o «Guia · »');
      assert.ok(e.campos.titulo && e.campos.tema && e.campos.resto, e.slug);
      assert.ok(!/[{}|]/.test(e.campos.resto), e.slug + ': as marcas das ligações saem');
      assert.equal(e.campos.resto, normalizar(e.campos.resto), e.slug + ': já normalizado');
    }
    assert.equal(temaDoGuia({ chapeu: 'Guia · Impostos do senhorio' }), 'Impostos do senhorio');
  });

  test('as datas por extenso são as dos guias, e pesquisam-se por mês e por ISO', () => {
    for (const g of GUIAS) {
      const t = textoDaPesquisa(g).resto;
      assert.ok(t.includes(normalizar(dataPorExtenso(g.revisto))), g.slug + ': ' + dataPorExtenso(g.revisto));
      assert.ok(t.includes(g.publicado), g.slug + ': a data ISO');
    }
    const novembro = slugs({ q: '"novembro de 2026"' });
    assert.ok(novembro.includes('declarar-rendas'), 'o do IRS foi publicado a 9 de novembro de 2026');
    assert.ok(!novembro.includes('arrendar-quartos'));
    assert.ok(slugs({ q: '2026-12-07' }).includes('imi-e-aimi'));
  });

  test('cada guia do registo tem época decidida e lugar nos fixos; nada a mais', () => {
    for (const g of GUIAS) {
      assert.ok(Array.isArray(EPOCAS[g.slug]), g.slug + ' sem época decidida em EPOCAS');
      for (const m of EPOCAS[g.slug]) assert.ok(Number.isInteger(m) && m >= 1 && m <= 12, g.slug + ': ' + m);
      assert.ok(FIXOS.includes(g.slug), g.slug + ' fora dos FIXOS');
    }
    const registo = new Set(GUIAS.map((g) => g.slug));
    for (const s of Object.keys(EPOCAS)) assert.ok(registo.has(s), 'EPOCAS fala de ' + s + ', que não está no registo');
    for (const s of FIXOS) assert.ok(registo.has(s), 'FIXOS fala de ' + s + ', que não está no registo');
    assert.equal(new Set(FIXOS).size, FIXOS.length, 'sem repetidos nos FIXOS');
    assert.deepEqual(ORDENS, ['relevancia', 'recentes', 'az']);
  });
});

describe('a pesquisa', () => {
  test('pelo nome, sem acentos nem maiúsculas, o título primeiro', () => {
    const r = slugs({ q: 'IMI' });
    assert.equal(r[0], 'imi-e-aimi');
    assert.deepEqual(slugs({ q: 'Simulador' }).slice(0, 1), ['simulador-irs-rendas']);
    assert.ok(slugs({ q: 'mais valias' }).includes('mais-valias-casa-arrendada'));
    assert.ok(slugs({ q: 'atualizacao' }).length >= 1, 'atualização sem acento');
  });

  test('pelo tema, por escrito ou pelo filtro', () => {
    const arr = slugs({ tema: 'Arrendamento' });
    assert.ok(arr.length >= 5);
    for (const s of arr) assert.equal(INDICE.find((e) => e.slug === s).tema, 'Arrendamento');
    assert.deepEqual(slugs({ tema: 'arrendamento' }), arr, 'o filtro não liga a maiúsculas');
    assert.deepEqual(slugs({ tema: 'Tema que não existe' }), []);
    assert.ok(slugs({ q: 'impostos do senhorio' }).includes('imi-e-aimi'));
  });

  test('uma pesquisa sem resultados dá a lista vazia', () => {
    assert.deepEqual(slugs({ q: 'xyzzy' }), []);
    assert.deepEqual(slugs({ q: 'renda xyzzy' }), []);
  });

  test('as ordens: recentes pela verificação, A a Z pelo nome curto, e a relevância pela época', () => {
    const rec = procurar(INDICE, { ordem: 'recentes' });
    for (let i = 1; i < rec.length; i++) assert.ok(rec[i - 1].revisto >= rec[i].revisto, 'recentes primeiro');
    const az = procurar(INDICE, { ordem: 'az' }).map((e) => e.nomeCurto);
    assert.deepEqual(az, az.slice().sort((a, b) => a.localeCompare(b, 'pt', { sensitivity: 'base' })));
    assert.deepEqual(slugs({ ordem: 'qualquer coisa', mes: 3 }), slugs({ ordem: 'relevancia', mes: 3 }));
    const maio = slugs({ mes: 5 });
    assert.deepEqual(maio.slice(0, 4), ['declarar-rendas', 'renda-moderada-e-rsaa', 'imi-e-aimi', 'simulador-irs-rendas']);
    assert.equal(maio.length, GUIAS.length, 'sem pesquisa, todos');
  });

  test('com termos, a pontuação manda e o empate vai para a época', () => {
    const r = procurar(INDICE, { q: 'renda', mes: 10 });
    const pontos = r.map((e) => pontuar(e, ['renda']));
    for (let i = 1; i < pontos.length; i++) assert.ok(pontos[i - 1] >= pontos[i]);
    const empatados = r.filter((e) => pontuar(e, ['renda']) === pontos[0]);
    assert.equal(empatados[0].slug, 'atualizar-a-renda', 'em outubro, o da atualização à frente dos outros com «renda» no título');
  });

  test('naEpoca: só nos meses do guia; um guia sem época nunca está', () => {
    const imi = INDICE.find((e) => e.slug === 'imi-e-aimi');
    assert.ok(naEpoca(imi, 9) && naEpoca(imi, '5') && !naEpoca(imi, 3));
    assert.ok(!naEpoca(INDICE.find((e) => e.slug === 'renda-em-atraso'), 1));
  });
});

describe('os destaques da /guias', () => {
  test('quatro, os da época primeiro e completados pelos fixos', () => {
    assert.equal(DESTAQUES, 4);
    const nomes = (mes) => guiasEmDestaque(GUIAS, emMes(mes)).map((g) => g.slug);
    assert.deepEqual(nomes(5), ['declarar-rendas', 'renda-moderada-e-rsaa', 'imi-e-aimi', 'simulador-irs-rendas']);
    assert.deepEqual(nomes(10), ['atualizar-a-renda', 'declarar-rendas', 'renda-moderada-e-rsaa', 'renda-em-atraso']);
    assert.deepEqual(nomes(3), FIXOS.slice(0, 4), 'fora de época, os fixos');
    assert.deepEqual(nomes(2), ['recibos-de-renda', 'comunicar-o-contrato', 'declarar-rendas', 'atualizar-a-renda']);
    assert.deepEqual(nomes(8), ['arrendar-quartos', 'imi-e-aimi', 'declarar-rendas', 'atualizar-a-renda']);
    for (let m = 1; m <= 12; m++) {
      const d = guiasEmDestaque(GUIAS, emMes(m));
      assert.equal(d.length, 4, 'mês ' + m);
      assert.equal(new Set(d.map((g) => g.slug)).size, 4, 'sem repetidos no mês ' + m);
      assert.ok(d.every((g) => GUIAS.includes(g)), 'devolve os próprios guias do registo');
    }
    assert.equal(guiasEmDestaque(GUIAS, emMes(5), 2).length, 2);
  });

  test('o mês é o de Lisboa: a meia-noite de 1 de maio já é maio cá', () => {
    assert.equal(mesEmLisboa(new Date('2026-04-30T23:30:00Z')), 5, 'em Lisboa já é 1 de maio (hora de verão)');
    assert.equal(mesEmLisboa(new Date('2026-12-31T23:30:00Z')), 12, 'no inverno, Lisboa está em UTC');
  });

  test('os temas para os chips, pela ordem do registo e com a contagem', () => {
    const t = temasDosGuias(INDICE);
    assert.equal(t[0].tema, temaDoGuia(GUIAS[0]));
    assert.equal(t.reduce((s, x) => s + x.n, 0), GUIAS.length);
    assert.equal(new Set(t.map((x) => x.tema)).size, t.length);
  });
});

describe('as funções do cliente', () => {
  test('levadas com .toString() para fora do módulo, dão o mesmo que o servidor', () => {
    const fonte = FUNCOES_DO_CLIENTE.map((f) => f.toString()).join('\n');
    assert.doesNotMatch(fonte, /\b(EPOCAS|FIXOS|DESTAQUES|ORDENS|MESES|import|require)\b/, 'não leem nada do módulo');
    const fora = new Function(fonte + '\nreturn { procurar, termosDaPesquisa, pontuar, naEpoca, normalizar };')();
    for (const op of [{ q: 'renda' }, { q: '"renda em atraso"' }, { q: 'IMI', ordem: 'recentes' }, { tema: 'Arrendamento', ordem: 'az' },
      { mes: 5 }, { mes: 10 }, { q: 'dezembro 2026', mes: 1 }, { q: 'xyzzy' }]) {
      assert.deepEqual(fora.procurar(INDICE, op).map((e) => e.slug), slugs(op), JSON.stringify(op));
    }
    // o índice em JSON (o que o cliente recebe) dá o mesmo que o objeto
    const json = JSON.parse(JSON.stringify(INDICE));
    assert.deepEqual(fora.procurar(json, { q: 'renda', mes: 10 }).map((e) => e.slug), slugs({ q: 'renda', mes: 10 }));
  });
});
