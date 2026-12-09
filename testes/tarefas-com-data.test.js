// Uma data nas tarefas (KAN-227): uma tarefa pode ter um dia e, nele, uma
// hora (sem hora é do dia todo). O modelo guarda-os (dados.js:normTarefas,
// com as tarefas de antes sem dia), o formulário escreve-os (a hora sem dia
// não passa), a lista mostra o dia de uma por cumprir (e diz «em atraso»
// quando passou), o Calendário mostra as tarefas por cumprir no dia delas
// (um ponto na grelha, uma linha no painel do dia que a abre), e com os
// Imóveis ou os Contratos desligados as deles não entram. Nas Definições, a
// linha «Calendário do telemóvel» aparece com sessão e com os Imóveis, e a
// subpágina cria, mostra, copia e troca a ligação da subscrição, com a frase
// de que quem a tiver vê as tarefas.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { carregarApp, limpar, repor, elementos, igual } from './arnes.js';
import { janelasFalsas } from './lib/dom.js';

const HOJE = '2026-12-07';
const app = carregarApp({ hoje: HOJE });
afterEach(() => repor(app));
const NUCLEO = fs.readFileSync(new URL('../web/cloud/nucleo.js', import.meta.url), 'utf8');
vm.runInContext(NUCLEO.slice(NUCLEO.indexOf('// <fusao>'), NUCLEO.indexOf('// </fusao>')), app.__ctx);

/* As tarefas de um imóvel com dias: uma hoje às 10:00, uma amanhã do dia
   todo, uma em atraso, uma cumprida com dia, e uma sem dia.
   Devolve: as tarefas em bruto. */
const LISTA = () => ({
  seccoes: [],
  itens: [
    { id: 'K1', nome: 'Ligar ao canalizador', dia: HOJE, hora: '10:00' },
    { id: 'K2', nome: 'Entregar as chaves', dia: '2026-12-08' },
    { id: 'K3', nome: 'Pedir o certificado', dia: '2026-12-01', hora: '9:30' },
    { id: 'K4', nome: 'Pintar a sala', dia: HOJE, feita: true, feitaEm: HOJE },
    { id: 'K5', nome: 'Sem dia' },
  ],
});

/* Uma base com um imóvel (com as tarefas da LISTA) e um contrato nele com
   uma tarefa hoje às 09:00; as janelas numa pilha observável.
   Devolve: {abertas, toasts}. */
function base() {
  limpar(app);
  app.definirServicosDesligados([]);
  app.calMes = ''; app.calDiaSel = '';
  app.db.owners = [app.normPerson({ id: 'O1', name: 'Eu' })];
  app.db.tenants = [app.normPerson({ id: 'I1', name: 'Ana' })];
  app.db.properties = [app.normProp({ id: 'P1', name: 'T2 Lisboa', use: 'investimento', ownerIds: ['O1'], tarefas: LISTA() })];
  app.db.contracts = [app.normContract({ id: 'C1', propertyId: 'P1', rent: 600, tenantIds: ['I1'], start: '2026-01-01',
    tarefas: { itens: [{ id: 'T1', nome: 'Rever a caução', dia: HOJE, hora: '09:00' }] } })];
  const abertas = janelasFalsas(app, 'render', 'buildNav', 'save', 'paintThumbs', 'setModal');
  const toasts = [];
  app.toast = (m) => { toasts.push(m); };
  return { abertas, toasts };
}

describe('o modelo', () => {
  test('o normTarefas guarda o dia e a hora; uma tarefa de antes fica sem dia, e uma hora sem dia cai', () => {
    const t = app.normTarefas({ itens: [
      { id: 'A', nome: 'a', dia: '2026-12-10', hora: '7:05' },
      { id: 'B', nome: 'b', dia: '2026-02-30', hora: '10:00' },
      { id: 'C', nome: 'c', hora: '10:00' },
      { id: 'D', nome: 'd', dia: '2026-12-10', hora: '24:00' },
      { id: 'E', nome: 'e', dia: '2026-12-10', hora: '10:00:00' },
      { id: 'F', nome: 'f' },
      { id: 'G', nome: 'g', dia: 20261210, hora: { x: 1 } },
    ] });
    igual(t.itens.map((x) => [x.dia, x.hora]), [
      ['2026-12-10', '07:05'], ['', ''], ['', ''], ['2026-12-10', ''], ['2026-12-10', '10:00'], ['', ''], ['', ''],
    ]);
    const p = app.normProp({ id: 'P1', name: 'X', tarefas: t });
    igual(app.normProp(JSON.parse(JSON.stringify(p))).tarefas, JSON.parse(JSON.stringify(p.tarefas)), 'ida e volta sem perdas');
  });
});

describe('o formulário e a lista', () => {
  test('o formulário tem o dia e a hora, lado a lado, e leva-os ao rascunho numa nova e numa editada', () => {
    const { abertas } = base();
    app.tfAbrir('imovel', 'P1');
    app.tfNovaTarefa('');
    const form = abertas[abertas.length - 1];
    assert.match(form.b, /<div class="vis-par">\s*<label>Dia<input id="tf_dia" type="date" value=""><\/label>\s*<label>Hora<input id="tf_hora" type="time" value=""><\/label><\/div>/);
    assert.match(form.b, /Sem hora, fica o dia todo\./);
    assert.doesNotMatch(form.b, /Dia <span class="req">/, 'o dia é opcional');
    const el = elementos(app);
    el.tf_nome.value = 'Trocar a fechadura';
    el.tf_sec.value = '';
    el.tf_notas.value = '';
    el.tf_dia.value = '2026-12-15';
    el.tf_hora.value = '18:30';
    app.tfGuardarTarefa();
    const nova = app.tfRascunho.itens[app.tfRascunho.itens.length - 1];
    assert.equal(nova.dia, '2026-12-15');
    assert.equal(nova.hora, '18:30');
    app.tfEditarTarefa(nova.id);
    const ed = abertas[abertas.length - 1];
    assert.match(ed.b, /id="tf_dia" type="date" value="2026-12-15"/);
    assert.match(ed.b, /id="tf_hora" type="time" value="18:30"/);
    el.tf_nome.value = 'Trocar a fechadura';
    el.tf_dia.value = '';
    el.tf_hora.value = '';
    app.tfGuardarTarefa();
    const depois = app.tfRascunho.itens.find((x) => x.id === nova.id);
    assert.equal(depois.dia, '', 'tirar o dia também se aplica');
    assert.equal(depois.hora, '');
  });

  test('uma hora sem dia não passa: o campo do dia diz porquê e o formulário fica aberto', () => {
    const { abertas, toasts } = base();
    app.tfAbrir('imovel', 'P1');
    app.tfNovaTarefa('');
    const antes = app.modalStack.length, n = app.tfRascunho.itens.length;
    const el = elementos(app);
    el.tf_nome.value = 'X';
    el.tf_sec.value = '';
    el.tf_dia.value = '';
    el.tf_hora.value = '10:00';
    app.tfGuardarTarefa();
    assert.equal(app.modalStack.length, antes, 'o formulário fica aberto');
    assert.equal(app.tfRascunho.itens.length, n, 'nada entrou no rascunho');
    assert.match(toasts.join('|'), /Escolhe o dia: a hora é desse dia\./);
    assert.ok(abertas.length >= 2);
  });

  test('a linha de uma tarefa por cumprir mostra o dia e a hora, «Hoje», «Amanhã», e «em atraso» quando passou', () => {
    base();
    const t = app.tarefasDe(app.db.properties[0]);
    const linha = (id) => app.tfItemHtml(t.itens.find((x) => x.id === id), true);
    assert.match(linha('K1'), /<small class="tf-dia">[\s\S]*<span>Hoje às 10:00<\/span><\/small>/);
    assert.match(linha('K2'), /<span>Amanhã<\/span>/);
    assert.match(linha('K3'), /<small class="tf-dia tf-atrasada">[\s\S]*<span>01\/12\/2026 às 09:30 · em atraso<\/span>/);
    assert.doesNotMatch(linha('K4'), /tf-dia/, 'uma cumprida diz quando se cumpriu, e não o dia');
    assert.match(linha('K4'), /cumprida a 07\/12\/2026/);
    assert.doesNotMatch(linha('K5'), /tf-dia/);
  });

  test('o cartão da ficha mostra o dia de uma por cumprir à direita', () => {
    base();
    const h = app.tfCartaoDaFicha('imovel', 'P1');
    assert.match(h, /<span class="small num tf-fl-dia">07\/12 10:00<\/span>/);
    assert.match(h, /<span class="small num tf-fl-dia tf-atrasada">01\/12 09:30<\/span>/);
  });
});

describe('o Calendário', () => {
  test('as tarefas por cumprir com dia entram no dia delas, pela hora (as do dia todo primeiro); as cumpridas não', () => {
    base();
    const ts = app.calTarefas('2026-12-01', '2026-12-31');
    igual(ts.map((o) => [o.date, o.hora, o.nome, o.tipo]), [
      ['2026-12-01', '09:30', 'Pedir o certificado', 'imovel'],
      [HOJE, '09:00', 'Rever a caução', 'contrato'],
      [HOJE, '10:00', 'Ligar ao canalizador', 'imovel'],
      ['2026-12-08', '', 'Entregar as chaves', 'imovel'],
    ]);
    assert.equal(ts[1].onde, 'Ana · T2 Lisboa', 'o contrato e o imóvel dele');
    assert.equal(app.calTarefas(HOJE, HOJE).length, 2);
  });

  test('a grelha marca os dias com tarefas e conta-as; o painel do dia lista-as e tocar abre a tarefa', () => {
    const { abertas } = base();
    const v = app.vCalendar();
    assert.match(v, /data-d="2026-12-07"[^>]*aria-label="7 de dezembro, hoje, 2 tarefas"[\s\S]*?<i class="pt tar"><\/i>/);
    assert.match(v, /4 tarefas/, 'o mês conta as tarefas');
    assert.match(v, /<i class="pt tar"><\/i>Tarefas/, 'e a legenda tem-nas');
    const p = app.calDiaPanel(HOJE);
    assert.match(p, /<p class="lbl">Tarefas<\/p>/);
    assert.match(p, /data-click="calAbrirTarefa\('contrato','C1','T1'\)"[\s\S]*<p>09:00<\/p>[\s\S]*Rever a caução/);
    assert.match(app.calDiaPanel('2026-12-08'), /<p class="small">dia todo<\/p>[\s\S]*Entregar as chaves[\s\S]*T2 Lisboa/);
    app.calAbrirTarefa('imovel', 'P1', 'K1');
    assert.match(abertas[0].t, /^Tarefas · T2 Lisboa/, 'abre a lista do registo');
    assert.equal(abertas[1].t, 'Editar tarefa', 'e o formulário da tarefa por cima');
    assert.match(abertas[1].b, /value="Ligar ao canalizador"/);
  });

  test('com os Contratos desligados as deles saem; com os Imóveis desligados não há tarefas nem legenda', () => {
    base();
    app.modalStack.length = 0;
    app.definirServicosDesligados(['contracts']);
    igual(app.calTarefas(HOJE, HOJE).map((o) => o.tipo), ['imovel']);
    app.calAbrirTarefa('contrato', 'C1', 'T1');
    assert.equal(app.modalStack.length, 0, 'uma tarefa de contrato não abre');
    app.definirServicosDesligados(['properties']);
    assert.equal(app.calTarefas('2026-12-01', '2026-12-31').length, 0);
    assert.doesNotMatch(app.vCalendar(), /pt tar/);
    app.calAbrirTarefa('imovel', 'P1', 'K1');
    assert.equal(app.modalStack.length, 0);
  });
});

describe('a ligação do calendário nas Definições', () => {
  /* Uma sessão de faz-de-conta e a API que responde como o servidor.
     Recebe: estado — o que o GET devolve.
     Devolve: {pedidos}. */
  function sessao(estado) {
    const pedidos = [];
    app.CW = { user: { id: 'U1' } };
    app.window.CW = app.CW;
    app.api = (m, p) => {
      pedidos.push(m + ' ' + p);
      if (m === 'GET') return Promise.resolve(estado);
      if (m === 'POST') return Promise.resolve({ endereco: 'https://app.x.pt/api/calendario/' + 'a'.repeat(64) + '/tarefas.ics', criadaEm: 111, ativa: true, lidaEm: null });
      return Promise.resolve({ ativa: false });
    };
    app.calLig = { de: '', estado: null, aPedir: false, falhou: false, ocupado: false };
    return { pedidos };
  }
  const espera = () => new Promise((r) => setTimeout(r, 0));

  test('a linha aparece com sessão e com os Imóveis ligados', () => {
    base();
    assert.ok(!app.calLigVisivel(), 'sem sessão não');
    sessao({ ativa: false });
    assert.ok(app.calLigVisivel());
    app.definirServicosDesligados(['properties']);
    assert.ok(!app.calLigVisivel(), 'sem os Imóveis não');
  });

  test('sem ligação oferece criá-la; criada, mostra-a com Copiar e o webcal://, e diz quem a vê', async () => {
    base();
    const { pedidos } = sessao({ ativa: false, criadaEm: null, lidaEm: null });
    app.tab = 'settings'; app.setPage = 'calendario';
    // o webcal:// só sai onde subscreve (definicoes.js:calLigSubscreveAqui): aqui, um iPhone
    app.navigator = { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1' };
    app.vCalLigacao();
    await espera();
    let h = app.vCalLigacao();
    assert.match(h, /data-click="calLigCriar\(\)"[^>]*>[\s\S]*Criar a ligação/);
    assert.match(h, /Quem tiver a ligação vê as tuas tarefas por cumprir com dia[\s\S]*As notas nunca vão\./);
    // uma ligação nova leva tudo o que a conta vê (KAN-227): a página di-lo antes de a criar
    assert.match(h, /Cria-a e junta-a ao calendário do telemóvel: as tarefas, as visitas e os planeados aparecem lá e mantêm-se atualizados\. Depois escolhes o que vai\./);
    assert.match(h, /Quem tiver a ligação vê as tuas tarefas por cumprir com dia \([^)]*\), as visitas marcadas \([^)]*\) e os planeados/);
    app.definirServicosDesligados(['visits', 'recurring']);
    h = app.vCalLigacao();
    assert.match(h, /Cria-a e junta-a ao calendário do telemóvel: as tarefas aparecem lá e mantêm-se atualizadas\./, 'sem as Visitas nem os Planeados, só as tarefas');
    assert.doesNotMatch(h, /as visitas marcadas|os planeados/);
    app.definirServicosDesligados([]);
    app.calLigCriar();
    await espera();
    h = app.vCalLigacao();
    assert.match(h, /<input id="calLigEnd" class="cal-lig-end" readonly value="https:\/\/app\.x\.pt\/api\/calendario\/a{64}\/tarefas\.ics"/);
    assert.match(h, /href="webcal:\/\/app\.x\.pt\/api\/calendario\/a{64}\/tarefas\.ics"/);
    assert.match(h, /data-click="calLigCopiar\(\)"/);
    assert.match(h, /data-click="calLigTrocar\(\)"/);
    assert.match(h, /Ainda nenhum calendário a leu\./);
    assert.deepEqual(pedidos, ['GET /api/conta/calendario', 'POST /api/conta/calendario']);
    const guardado = JSON.parse(app.localStorage.getItem('gi_cal_ligacao:U1'));
    assert.equal(guardado.criadaEm, 111, 'este aparelho guarda-a, para a copiar outra vez');
  });

  test('ativa noutro aparelho (ou trocada lá): diz que está ativa e oferece trocá-la, sem endereço', async () => {
    base();
    // lida agora pelo relógio da app (o dia HOJE): o Date.now() de cá é o dia verdadeiro, e a frase só diz «hoje» no dia em que a bateria corre
    sessao({ ativa: true, criadaEm: 222, lidaEm: app.__ctx.Date.now() });
    app.localStorage.setItem('gi_cal_ligacao:U1', JSON.stringify({ endereco: 'https://app.x.pt/api/calendario/' + 'b'.repeat(64) + '/tarefas.ics', criadaEm: 111 }));
    app.tab = 'settings'; app.setPage = 'calendario';
    app.vCalLigacao();
    await espera();
    const h = app.vCalLigacao();
    assert.doesNotMatch(h, /calLigEnd/, 'a de outra criação não se mostra');
    assert.match(h, /só a mostramos no aparelho onde a criaste/);
    assert.match(h, /Um calendário leu-a pela última vez hoje às \d\d:\d\d; o que mudou depois disso chega lá na leitura seguinte\./);
    assert.match(h, /Trocar a ligação/);
  });
});
