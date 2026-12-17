// O que um colaborador recebe da ficha do imóvel é o que o ecrã lhe mostra
// (KAN-449): sem «Ver valores e avaliação» (report.view) não vão o valor de
// mercado, o de aquisição, o VPT nem a data de aquisição; sem «Ver
// planeados» (rec.view) não vão as despesas fixas, o IMI, o condomínio, o
// seguro e o mês dele. Quando ele grava a ficha (com «Editar a ficha»), o
// que não recebeu fica como o dono o tem. Uma lista só, igual no servidor e
// no cliente, presa ao que o ecrã esconde (o cartão das despesas fixas só
// com rec.view, a linha fiscal só com report.view). Contra o SQL a sério.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

import { ambiente, conta, pedir, resp, estado, casa, cargo, darCargo } from './lib/api.js';
import { CAMPOS_DA_CASA, projetarCasa, fundirCasa, normalizarPerms } from '../worker/src/lib/permissoes.js';

const require = createRequire(import.meta.url);
const acessos = require('../web/app/acessos.js');

/* ------------------------------ armações ------------------------------- */

// A ficha do dono, com tudo preenchido.
const FICHA = {
  name: 'Casa com valores', value: 310000, purchase: 180000, purchaseDate: '2015-06-01', vpt: 98765,
  imi: 345.67, seguro: 210, seguroMes: 3, condominio: 45, notes: 'nota', registry: '123/Lx',
};
const VALORES = ['value', 'purchase', 'vpt', 'purchaseDate'];
const FIXAS = ['imi', 'condominio', 'seguro', 'seguroMes'];

/* O dono, a casa e um colaborador com um cargo dado.
   Recebe: perms — as permissões do cargo.
   Devolve: {env, D, V}. */
async function armar(perms) {
  const env = ambiente();
  const D = await conta(env, 'Dono');
  const V = await conta(env, 'Colab');
  await casa(env, D, 'H1', FICHA);
  await cargo(env, D, 'Cargo', perms, 'r1');
  await darCargo(env, D, V, 'r1', ['H1']);
  return { env, D, V };
}

/* A ficha como o /api/state a dá a uma conta.
   Recebe: env; quem.
   Devolve: o data da casa H1. */
const fichaDe = async (env, quem) => (await estado(env, quem)).houses.find((h) => h.id === 'H1').data;

/* ------------------------------- o estado --------------------------------- */

describe('o /api/state de um colaborador leva só o que o ecrã lhe mostra', () => {
  test('o «Gestor de visitas» (sem valores nem planeados) não recebe o VPT, a data de compra, o IMI, o seguro nem o condomínio', async () => {
    const { env, D, V } = await armar(['visit.view', 'visit.add', 'tenant.view', 'tenant.add']);
    const d = await fichaDe(env, V);
    for (const k of VALORES.concat(FIXAS, ['notes'])) assert.ok(!(k in d), k + ' não vai');
    assert.equal(d.name, 'Casa com valores');
    assert.equal(d.registry, '123/Lx', 'os dados registais ficam');
    // o dono continua a ver tudo
    const dono = await fichaDe(env, D);
    for (const k of VALORES.concat(FIXAS)) assert.equal(dono[k], FICHA[k], k);
  });

  test('com report.view vão os valores e não as despesas fixas; com rec.view o contrário', async () => {
    const a = await armar(['report.view']);
    const dA = await fichaDe(a.env, a.V);
    for (const k of VALORES) assert.equal(dA[k], FICHA[k], k);
    for (const k of FIXAS) assert.ok(!(k in dA), k);
    const b = await armar(['rec.view']);
    const dB = await fichaDe(b.env, b.V);
    for (const k of FIXAS) assert.equal(dB[k], FICHA[k], k);
    for (const k of VALORES) assert.ok(!(k in dB), k);
  });

  test('o «Contabilista» (com valores e planeados) vê a ficha como antes', async () => {
    const { env, V } = await armar(['tx.view', 'tx.add', 'rec.view', 'rec.add', 'contract.view', 'loan.view', 'file.view', 'file.add', 'report.view']);
    const d = await fichaDe(env, V);
    for (const k of VALORES.concat(FIXAS)) assert.equal(d[k], FICHA[k], k);
  });
});

/* ------------------------------ a gravação -------------------------------- */

describe('quem edita a ficha sem os ver não apaga o que o dono escreveu', () => {
  test('house.edit sem report.view nem rec.view: os campos que não recebeu ficam, os outros mudam', async () => {
    const { env, D, V } = await armar(['house.edit']);
    const vista = await fichaDe(env, V);
    for (const k of VALORES.concat(FIXAS)) assert.ok(!(k in vista), k + ' não lhe chega');
    // o formulário manda a ficha com esses campos a zero (dados.js:normProp) e o nome mudado
    const mandada = Object.assign({}, vista, { name: 'Nome novo', vpt: 0, purchaseDate: '', imi: 0, condominio: 0, seguro: 0, seguroMes: 0, value: 0, purchase: 0 });
    const r = await resp(pedir(env, V, '/api/sync', 'POST', { ops: [{ op: 'put', scope: 'house', houseId: 'H1', data: mandada }] }));
    assert.equal(r.status, 200, JSON.stringify(r));
    assert.equal(r.results[0].ok, true, JSON.stringify(r.results[0]));
    const dono = await fichaDe(env, D);
    assert.equal(dono.name, 'Nome novo');
    for (const k of VALORES.concat(FIXAS)) assert.equal(dono[k], FICHA[k], k + ' ficou o do dono');
  });

  test('fundirCasa e projetarCasa usam a mesma lista', () => {
    const base = JSON.stringify(FICHA);
    for (const perm of Object.keys(CAMPOS_DA_CASA)) {
      const sem = new Set(normalizarPerms(['visit.view']));
      const com = new Set(normalizarPerms([perm]));
      for (const k of CAMPOS_DA_CASA[perm]) {
        const dados = Object.assign({}, FICHA, { [k]: 'x' });
        assert.ok(!(k in projetarCasa(dados, sem)), k + ' sai sem ' + perm);
        assert.equal(projetarCasa(dados, com)[k], 'x', k + ' vai com ' + perm);
        assert.equal(fundirCasa(base, { [k]: 'mudado' }, sem)[k], FICHA[k], k + ' não se grava sem ' + perm);
        assert.equal(fundirCasa(base, { [k]: 'mudado' }, com)[k], 'mudado', k + ' grava-se com ' + perm);
      }
    }
  });
});

/* ------------------------- a lista, uma só -------------------------------- */

describe('a lista dos campos é a mesma no servidor, no cliente e no ecrã', () => {
  test('o cliente tem a mesma lista', () => {
    assert.deepEqual(acessos.CAMPOS_DA_CASA, CAMPOS_DA_CASA);
  });

  test('o ecrã esconde os mesmos: a linha fiscal com report.view, as despesas fixas com rec.view', () => {
    const src = readFileSync(new URL('../web/app/imovel.js', import.meta.url), 'utf8');
    // a linha fiscal (imvRegistais): o VPT e a data de aquisição só com vRep, que é o report.view
    const linha = /const fisco=\[vRep\?\[([^\n]*)/.exec(src);
    assert.ok(linha, 'a linha fiscal de imvRegistais');
    for (const k of ['vpt', 'purchaseDate']) assert.ok(linha[1].includes('p.' + k), k + ' na linha do vRep');
    assert.match(src, /rep:pode\(id,'report\.view'\)/, 'o vRep é o report.view');
    // o cartão das despesas fixas (imvFixas) só com rec.view, e lê os quatro campos
    const fixas = /function imvFixas\(p,c\)\{([\s\S]*?)\n\}/.exec(src);
    assert.ok(fixas, 'imvFixas');
    assert.match(fixas[1], /pode\(p\.id,'rec\.view'\)/);
    for (const k of CAMPOS_DA_CASA['rec.view']) assert.ok(fixas[1].includes('p.' + k), k + ' em imvFixas');
    for (const k of CAMPOS_DA_CASA['report.view'].filter((x) => x === 'vpt' || x === 'purchaseDate')) {
      assert.ok(!fixas[1].includes('p.' + k), k + ' não está nas despesas fixas');
    }
  });

  test('o rótulo das permissões diz o que elas abrem', () => {
    assert.match(acessos.ROTULOS['report.view'].hint, /VPT/);
    assert.match(acessos.ROTULOS['rec.view'].hint, /IMI, condomínio e seguro/);
  });
});
