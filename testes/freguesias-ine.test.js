// Os nomes de todas as freguesias, do INE (KAN-173): o código da AT preenche
// o distrito, o concelho e o nome da freguesia, seja ela qual for. O nome vem
// do web/freguesias-ine.json, gerado pelo scripts/freguesias-ine.mjs a partir
// da exportação do SMI guardada em scripts/dados/freguesias-ine/, e chega ao
// formulário quando ele o pede (freguesias.js:fregIneCarregar); sem ele, o
// distrito e o concelho continuam a sair das tabelas, sem erros. Um código de
// uma união extinta em 2025 não tem nome e continua com o aviso de sempre.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { carregarTudo, limpar, repor, igual, elementos } from './arnes.js';
import { janelasFalsas } from './lib/dom.js';
import { lerExportacao, lerFonteGuardada, conferirTabelas, tabelasDaApp, jsonDaApp } from '../scripts/freguesias-ine.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.join(AQUI, '..');
const ler = (f) => fs.readFileSync(path.join(RAIZ, f), 'utf8').replace(/\r\n/g, '\n');
const DADOS = JSON.parse(ler('web/freguesias-ine.json'));

const app = carregarTudo({ hoje: '2026-11-28' });
const el = elementos(app);
afterEach(() => repor(app));

/* Os nomes do INE já chegaram (como depois do fregIneCarregar); o repor
   tira-os no fim do teste.
   Devolve: nada. */
function comINE() {
  app._fregIne = null;
  app._fregIneEspera = null;
  assert.equal(app.fregIneUsar(DADOS), true);
}

/* Sem nuvem, com as janelas numa pilha e os avisos guardados.
   Devolve: os avisos (array). */
function local() {
  limpar(app);
  app.CW.user = null;
  app.db.owners = [app.normPerson({ id: 'O1', name: 'Ana' })];
  janelasFalsas(app, 'paintThumbs', 'render', 'buildNav', 'save', 'syncPropRecs', 'syncAllLoanRecs');
  const avisos = [];
  app.toast = (m) => { avisos.push(m); };
  app.crescerEmAltura = (q, f) => f();
  return avisos;
}

/* Um fetch falso que entrega o web/freguesias-ine.json quando se manda.
   Devolve: {pedidos, entregar} — quantos pedidos houve e a função que os
   responde todos. */
function redeLenta() {
  const espera = [];
  const r = { pedidos: 0, entregar: () => espera.splice(0).forEach((f) => f({ ok: true, json: () => Promise.resolve(DADOS) })) };
  app._fregIne = null;
  app._fregIneEspera = null;
  app.fetch = (url) => { r.pedidos++; assert.equal(url, '/freguesias-ine.json'); return new Promise((res) => espera.push(res)); };
  return r;
}

/* Deixa correr as promessas pendentes.
   Devolve: Promise. */
const assentar = () => new Promise((r) => setTimeout(r, 0));

describe('KAN-173 · o lugar com os nomes do INE', () => {
  test('códigos de vários distritos dão os três campos, com a designação do INE', () => {
    comINE();
    igual(app.freguesiaLugar('110659'), { codigo: '110659', distrito: 'Lisboa', concelho: 'Lisboa', freguesia: 'Campo de Ourique' });
    igual(app.freguesiaLugar('040201'), { codigo: '040201', distrito: 'Bragança', concelho: 'Bragança', freguesia: 'Alfaião' });
    igual(app.freguesiaLugar('080503'), { codigo: '080503', distrito: 'Faro', concelho: 'Faro', freguesia: 'Santa Bárbara de Nexe' });
    igual(app.freguesiaLugar('182301'), { codigo: '182301', distrito: 'Viseu', concelho: 'Viseu', freguesia: 'Abraveses' });
    igual(app.freguesiaLugar('131217'), { codigo: '131217', distrito: 'Porto', concelho: 'Porto', freguesia: 'União das freguesias de Cedofeita, Santo Ildefonso, Sé, Miragaia, São Nicolau e Vitória' });
    igual(app.freguesiaLugar('0302fj'), { codigo: '0302FJ', distrito: 'Braga', concelho: 'Barcelos', freguesia: 'Rio Covo (Santa Eulália)' });
  });

  test('uma ilha da Madeira e uma dos Açores: a região no distrito, o concelho da ilha e a freguesia', () => {
    comINE();
    igual(app.freguesiaLugar('310301'), { codigo: '310301', distrito: 'Região Autónoma da Madeira', concelho: 'Funchal', freguesia: 'Imaculado Coração de Maria' });
    igual(app.freguesiaLugar('420301'), { codigo: '420301', distrito: 'Região Autónoma dos Açores', concelho: 'Ponta Delgada', freguesia: 'Arrifes' });
    igual(app.freguesiaLugar('490101'), { codigo: '490101', distrito: 'Região Autónoma dos Açores', concelho: 'Corvo', freguesia: 'Corvo' });
  });

  test('uma união extinta em 2025 dá o distrito e o concelho, sem freguesia; um código que não existe dá o que dava', () => {
    comINE();
    igual(app.freguesiaLugar('010121'), { codigo: '010121', distrito: 'Aveiro', concelho: 'Águeda', freguesia: '' });
    igual(app.freguesiaLugar('110699'), { codigo: '110699', distrito: 'Lisboa', concelho: 'Lisboa', freguesia: '' });
    assert.equal(app.freguesiaLugar('992201'), null);
    // as 135 uniões extintas não têm nome; as 302 repostas têm o do INE, que é o da tabela da AT
    for (const [u, , reps] of app.IRS_FREGUESIAS_2025) {
      assert.equal(app.freguesiaLugar(u).freguesia, '', u);
      for (const [c, n] of reps) assert.equal(app.freguesiaLugar(c).freguesia, n, c);
    }
  });

  test('os dados só servem com códigos da AT e nomes em texto', () => {
    app._fregIne = null;
    for (const mau of [null, 7, {}, { freguesias: null }, { freguesias: { x: 'y', '110659': 3 } }]) assert.equal(app.fregIneUsar(mau), false, JSON.stringify(mau));
    assert.equal(app.fregIneTem(), false);
  });

  test('a app arranca sem os nomes: não carregam com os scripts, só quando o formulário os pede', () => {
    assert.equal(app.fregIneTem(), false);
    const html = ler('web/index.html');
    assert.doesNotMatch(html, /freguesias-ine/, 'não é um <script> do arranque');
    const sw = ler('web/sw.js');
    assert.match(/const SHELL = \[([\s\S]*?)\]/.exec(sw)[1], /'\/freguesias-ine\.json'/, 'o service worker guarda-o com a app');
  });
});

describe('KAN-173 · o formulário do imóvel e os nomes do INE', () => {
  test('o código de uma freguesia que não foi reposta em 2025 preenche os três campos quando os nomes chegam', async () => {
    const avisos = local();
    const rede = redeLenta();
    app.propModal();
    el.p_freguesiaCodigo.value = '110659';
    app.imvMatrizEscrito();
    assert.deepEqual([el.p_distrito.value, el.p_concelho.value, el.p_freguesia.value], ['Lisboa', 'Lisboa', ''], 'o distrito e o concelho já, das tabelas');
    await assentar();
    rede.entregar();
    await assentar();
    assert.deepEqual([el.p_distrito.value, el.p_concelho.value, el.p_freguesia.value], ['Lisboa', 'Lisboa', 'Campo de Ourique']);
    assert.match(el.imv_lugar.innerHTML, /Freguesia Campo de Ourique · concelho Lisboa · distrito Lisboa\. Preenchido nos Dados registais\./);
    assert.equal(rede.pedidos, 1, 'um pedido só, mesmo com o código escrito antes de chegar');
    assert.deepEqual(avisos, []);
  });

  test('um código dos Açores, com os nomes já cá, preenche os três campos logo', () => {
    local();
    comINE();
    app.propModal();
    el.p_freguesiaCodigo.value = '420301';
    app.imvMatrizEscrito();
    assert.deepEqual([el.p_distrito.value, el.p_concelho.value, el.p_freguesia.value], ['Região Autónoma dos Açores', 'Ponta Delgada', 'Arrifes']);
    assert.match(el.imv_lugar.innerHTML, /Freguesia Arrifes · concelho Ponta Delgada · Região Autónoma dos Açores\./);
  });

  test('uma união que existe vai por inteiro, sem «Freguesia» à frente', () => {
    local();
    comINE();
    app.propModal();
    el.p_freguesiaCodigo.value = '010124';
    app.imvMatrizEscrito();
    assert.equal(el.p_freguesia.value, 'União das freguesias de Recardães e Espinhel');
    assert.match(el.imv_lugar.innerHTML, /<div class="hint imv-colado">União das freguesias de Recardães e Espinhel · concelho Águeda · distrito Aveiro\./);
  });

  test('o código de uma união extinta avisa, como sempre, e não tem freguesia', () => {
    local();
    comINE();
    app.propModal();
    el.p_freguesiaCodigo.value = '010121';
    app.imvMatrizEscrito();
    assert.deepEqual([el.p_distrito.value, el.p_concelho.value, el.p_freguesia.value], ['Aveiro', 'Águeda', '']);
    assert.match(el.imv_matriz.innerHTML, /imv-nota-aviso/);
    assert.match(el.imv_matriz.innerHTML, /desagregada em outubro de 2025/);
  });

  test('o nome que o código guardado escreveu continua a ser dele quando os nomes chegam depois de abrir', async () => {
    local();
    app.db.properties.push(app.normProp({ id: 'P1', name: 'T2', ownerIds: ['O1'], freguesiaCodigo: '110659', distrito: 'Lisboa', concelho: 'Lisboa', freguesia: 'Campo de Ourique' }));
    const rede = redeLenta();
    app.propModal('P1');
    el.p_distrito.value = 'Lisboa'; el.p_concelho.value = 'Lisboa'; el.p_freguesia.value = 'Campo de Ourique';
    await assentar();
    rede.entregar();
    await assentar();
    el.p_freguesiaCodigo.value = '420301';
    app.imvMatrizEscrito();
    assert.deepEqual([el.p_distrito.value, el.p_concelho.value, el.p_freguesia.value], ['Região Autónoma dos Açores', 'Ponta Delgada', 'Arrifes']);
  });

  test('sem rede: o distrito e o concelho, sem erros; o código seguinte tenta de novo', async () => {
    const avisos = local();
    app._fregIne = null;
    app._fregIneEspera = null;
    let pedidos = 0;
    app.fetch = () => { pedidos++; return Promise.reject(new Error('sem rede')); };
    app.propModal();
    el.p_freguesiaCodigo.value = '182301';
    app.imvMatrizEscrito();
    await assentar();
    assert.deepEqual([el.p_distrito.value, el.p_concelho.value, el.p_freguesia.value], ['Viseu', 'Viseu', '']);
    assert.deepEqual(avisos, []);
    app.fetch = () => { pedidos++; return Promise.resolve({ ok: true, json: () => Promise.resolve(DADOS) }); };
    el.p_freguesiaCodigo.value = '040201';
    app.imvMatrizEscrito();
    await assentar();
    assert.deepEqual([el.p_distrito.value, el.p_concelho.value, el.p_freguesia.value], ['Bragança', 'Bragança', 'Alfaião']);
    assert.equal(pedidos, 2);
  });

  test('um formulário fechado não recebe os nomes que pediu', async () => {
    local();
    const rede = redeLenta();
    app.propModal();
    el.p_freguesiaCodigo.value = '110659';
    app.imvMatrizEscrito();
    app.propModal();   // outro formulário
    await assentar();
    rede.entregar();
    await assentar();
    assert.equal(el.p_freguesia.value, '', 'o formulário novo não tinha código nenhum');
  });
});

describe('KAN-173 · a fonte guardada e o script', () => {
  test('o conferir: o JSON da app é o que a fonte dá, e as tabelas batem com o INE', () => {
    const out = execFileSync(process.execPath, [path.join(RAIZ, 'scripts', 'freguesias-ine.mjs'), 'conferir'], { cwd: RAIZ, encoding: 'utf8' });
    assert.match(out, /FREGUESIAS CONFEREM \(V00017, Revisão 2025/);
    assert.doesNotMatch(out, /DIFERE/);
  });

  test('a fonte: V00017, 29 distritos e ilhas (31 e 32 na Madeira, 41 a 49 nos Açores), 308 municípios, 3259 freguesias', () => {
    const { fonte, lista } = lerFonteGuardada();
    assert.equal(fonte.versao, 'V00017');
    assert.equal(fonte.revisao, 'Revisão 2025');
    assert.match(fonte.sha256, /^[0-9a-f]{64}$/);
    assert.deepEqual(Array.from(lista.distritos.keys()).filter((c) => c >= '30'), ['31', '32', '41', '42', '43', '44', '45', '46', '47', '48', '49']);
    assert.equal(lista.concelhos.size, 308);
    assert.equal(lista.freguesias.size, 3259);
    const r = conferirTabelas(lista, tabelasDaApp());
    assert.deepEqual(r.erros, []);
    assert.equal(r.contagem.unioes, 135);
    assert.equal(jsonDaApp(fonte, lista), ler('web/freguesias-ine.json'));
  });

  test('o ficheiro de fora só se lê com a forma certa', () => {
    const cab = 'Versão,V00017 - Código\nTipo de exportação,Total\nData de referência,28-11-2026\n\nNível,Código,Designação\n';
    const mau = (corpo) => Buffer.from(cab + corpo, 'utf8');
    assert.throws(() => lerExportacao(mau('1,01,Aveiro\n2,0101,Águeda\n3,010103,<img src=x>\n')), /designação estranha/);
    assert.throws(() => lerExportacao(mau('1,01,Aveiro\n3,010103,Aguada\n')), /sem o nível de cima/);
    assert.throws(() => lerExportacao(mau('1,01,Aveiro\n2,0101,Águeda\n3,01010,Aguada\n')), /fora do formato/);
    assert.throws(() => lerExportacao(mau('1,01,Aveiro\n2,0101,"Águeda\n')), /aspas por fechar/);
    assert.throws(() => lerExportacao(mau('1,01,Aveiro\n')), /curta/);
    assert.throws(() => lerExportacao(Buffer.from('<html>erro</html>')), /Nível,Código,Designação|versão/);
  });
});
