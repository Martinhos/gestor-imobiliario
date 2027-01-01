/* Visao geral: movimentos por tras dos indicadores, pendentes e ordem dos cartoes. */
'use strict';

/* =====================================================================
   Painel: movimentos por trás de cada indicador, pendentes nas vistas de
   imóveis e contratos, recusa de planeados e ordem dos cartões da visão
   geral (o modo de edição entra pelo botão «Personalizar a Visão geral»).
   ===================================================================== */

var KPI_KINDS = { income: ['income'], op: ['expense'], loan: ['loan'], cf: ['income', 'expense', 'loan'] };

// os indicadores em euros passam a dizer que movimentos os compõem
var _evoMoney = evoMoney;
evoMoney = function (field, pid, fmt) {
  var d = _evoMoney(field, pid, fmt);
  if (d && KPI_KINDS[field]) d.txq = { field: field, pid: pid || null, year: YEAR };
  return d;
};

// mesma regra do metrics(): ano, tipo, fora-dos-totais e o peso único de
// txWeight (imóvel, grupo e quota do proprietário); em Prestações as
// amortizações antecipadas ficam de fora, como no KPI
// Recebe: q — objeto {field, pid, year}: field é a chave do indicador ('income',
// 'op', 'loan' ou 'cf'), pid o id do imóvel a que se limita (ou null para todos)
// e year o ano por que a data do movimento tem de começar.
// Devolve: array de {t, v} — t o movimento e v o valor ponderado em euros —,
// ordenado do mais recente para o mais antigo (no mesmo dia, o adicionado
// depois primeiro: dados.js:txPorDataECriacao).
function kpiTxs(q) {
  var kinds = KPI_KINDS[q.field] || [];
  return (db.transactions || [])
    .filter(function (t) {
      if (String(t.date || '').indexOf(String(q.year)) !== 0) return false;
      if (kinds.indexOf(t.kind) < 0) return false;
      if ((t.kind === 'income' || t.kind === 'expense') && !countsInTotals(t)) return false;
      if (q.field === 'loan' && isAmort(t)) return false;
      return txWeight(t, q.pid, true) !== 0;
    })
    .map(function (t) { return { t: t, v: t.amount * txWeight(t, q.pid, true) }; })
    .sort(function (a, b) { return -txPorDataECriacao(a.t, b.t); });
}

var _kpiModal = kpiModal;
kpiModal = function (id) {
  if (CW.editMode) return;   // a arrastar cartões, não se abrem indicadores
  var k = KPI_REG[id];
  if (!k) return;
  _kpiModal(id);
  var top = modalTop();
  if (!top) return;
  var d;
  try { d = k.evo(); } catch (e) { d = null; }
  if (!d || !d.txq) return;

  var q = d.txq, rows = kpiTxs(q), show = rows.slice(0, 50);
  var total = rows.reduce(function (a, r) { return a + r.v; }, 0);
  var html = '<div><div class="flabel">Movimentos que somam este valor</div>' +
    (rows.length
      ? '<div class="list u-g-7px">' + show.map(function (r) {
          var t = r.t, col = t.kind === 'income' ? 'pos' : (t.kind === 'loan' ? 'amber' : 'neg');
          return '<div class="card tap u-p-10px-12px" data-toca="camada" data-click="CW.openTx(\'' + t.id + '\')">' +
            '<div class="row-between u-ai-center u-g-10px">' +
            '<div class="u-minw-0"><b class="u-d-block u-ov-hidden u-to-ellipsis u-ws-nowrap">' + esc(t.label) + '</b>' +
            '<span class="small">' + dPT(t.date) + ' · ' + esc((KIND[t.kind] || {}).short || '') +
            (t.category ? ' · ' + esc(t.category) : '') +
            (t.propertyId ? ' · ' + esc(propName(t.propertyId)) : '') + '</span></div>' +
            '<b class="' + col + ' u-fx-0-0-auto">' + euro2(r.v) + '</b></div></div>';
        }).join('') + '</div>' +
        (rows.length > show.length
          ? '<div class="hint u-mt-8px">A mostrar os ' + show.length + ' mais recentes de ' + rows.length + '. Vê todos em Movimentos.</div>'
          : '') +
        '<div class="stat u-mt-8px"><span>Total</span><b>' + euro2(total) + '</b></div>'
      : '<div class="hint">Nenhum movimento registado em ' + q.year + '.</div>') +
    '</div>';

  var body = top.el.querySelector('.body');
  if (body) { var w = document.createElement('div'); w.innerHTML = html; body.appendChild(w.firstChild); }
  var foot = top.el.querySelector('.foot');
  if (foot) {
    foot.innerHTML =
      '<button class="btn" data-toca="ecra" data-click="CW.backToDash(1)">' + ic('chev', 15) + ' Visão geral</button>' +
      '<button class="btn primary" data-toca="ecra" data-click="CW.kpiToTx()">' + ic('swap', 15) + ' Ver nos movimentos</button>';
  }
  CW._kpiQ = { field: q.field, pid: q.pid, year: q.year, title: k.title };
};

// abre a ficha de um movimento a partir da lista do indicador — só se ele ainda existir
// Recebe: id — o id (string) do movimento a abrir.
// Devolve: nada — abre o modal do movimento, se ele ainda existir.
CW.openTx = function (id) {
  if ((db.transactions || []).some(function (x) { return x.id === id; })) txView(id);
};

// salta para os Movimentos já com os filtros do indicador aplicados
// Devolve: nada — muda para a vista de Movimentos (ou não faz nada sem indicador aberto).
CW.kpiToTx = function () {
  var q = CW._kpiQ;
  if (!q) return;
  CW._fromKpi = {
    title: q.title, year: q.year,
    /* as datas entram no que se guarda: o salto passou a mexer-lhes, e sem
       isto voltar a visao geral deixava lá as do salto por cima das que a
       pessoa tinha posto */
    prev: { f: txFilter, p: txProp, c: txCat, s: txSub, pd: txPaid, np: txNoPayer, q: txSearch,
      de: txDe, ate: txAte },
  };
  txFilter = q.field === 'income' ? 'income' : q.field === 'op' ? 'expense' : q.field === 'loan' ? 'loan' : '';
  txProp = q.pid || '';
  txCat = ''; txSub = ''; txPaid = ''; txNoPayer = true;
  /* O ano diz-se com o filtro de datas, que e o que existe para isso. Estava a
     ser dito com a PESQUISA — «2026-» — e isso era errado de duas maneiras: o
     resumo dos filtros mostrava «pesquisa: "2026-"», que nao quer dizer nada a
     quem le, e a pesquisa varre o texto todo do movimento, por isso um titulo
     ou uma nota com «2026-» la dentro entrava na lista sem ser desse ano. */
  txSearch = '';
  txDe = String(q.year) + '-01-01';
  txAte = String(q.year) + '-12-31';
  closeAllModals();
  go('transactions');
};

// regressa à visão geral e repõe nos Movimentos os filtros que lá estavam antes do salto
// Recebe: fromModal (opcional) — verdadeiro quando a chamada vem de um modal, para o fechar antes.
// Devolve: nada — muda para a visão geral.
CW.backToDash = function (fromModal) {
  var f = CW._fromKpi;
  if (f && f.prev) {
    txFilter = f.prev.f; txProp = f.prev.p; txCat = f.prev.c; txSub = f.prev.s;
    txPaid = f.prev.pd; txNoPayer = f.prev.np; txSearch = f.prev.q;
    txDe = f.prev.de || ''; txAte = f.prev.ate || '';
  }
  CW._fromKpi = null;
  if (fromModal) closeAllModals();
  go('dashboard');
};

// barra de regresso quando se chega aos Movimentos vindo de um indicador
var _vTransactions = vTransactions;
vTransactions = function () {
  var h = _vTransactions();
  var f = CW._fromKpi;
  if (!f) return h;
  return '<div class="card u-mb-12px u-p-11px-13px u-d-flex u-ai-center u-g-11px">' +
    '<span class="small u-fx-1 u-minw-0">Movimentos de <b>' + esc(f.title) + '</b> em ' + f.year + ', vindos da visão geral.</span>' +
    '<button class="btn sm u-fx-0-0-auto" data-toca="ecra" data-click="CW.backToDash()">' + ic('chev', 14) + ' Visão geral</button></div>' + h;
};

/* ---------------- recusar um movimento planeado ---------------- */

// Recusar a ocorrência de um planeado: pede confirmação e depois avança o plano
// sem criar movimento nenhum (um "once" desaparece de vez). Numa renda de
// contrato fixa o chão na nova data (planeados.js:recRecusadaFixa), para o
// arranque seguinte não a puxar de volta ao mês recusado. Grava e re-renderiza.
// Numa renda, a confirmação lembra que recusar não a tira do IRS
// (rendaAindaSeDeclara).
// Recebe: id — o id (string) do plano recorrente cuja ocorrência se recusa.
// Devolve: nada — abre o modal de confirmação; só ao confirmar é que grava e redesenha.
CW.rejectRec = function (id) {
  var r = (db.recurring || []).find(function (x) { return x.id === id; });
  if (!r) return;
  var once = r.every === 'once';
  confirmModal('Recusar movimento',
    'Salta «' + esc(r.name) + '» desta vez: não cria nenhum movimento' +
    (once ? ' e, como só acontecia uma vez, deixa de ser pedido.' : ' e passa à data seguinte. O plano continua ativo.') +
    rendaAindaSeDeclara(r, 1),
    function () {
      recAdvance(r);
      recRecusadaFixa(r);
      save(); buildNav(); render();
      toast(once ? 'Movimento recusado.' : 'Recusado — segue para a próxima data.');
    });
};

// Recusar uma renda, ou largá-la com o «Começar a partir de hoje», só mexe no
// planeado: se o dinheiro entrou, a renda declara-se na mesma, e a Declaração
// só conta as que estão registadas (D04). Uma renda é o que a Declaração lê
// como tal (irs-papeis.js:irsReceitaDe); a caução e as outras receitas não
// têm planeado que se recuse assim.
// Recebe: r — o planeado; n — quantas rendas ficam por registar (1 ou mais).
// Devolve: a frase (texto, com um espaço à frente), ou '' quando não é uma renda.
function rendaAindaSeDeclara(r, n) {
  var t = (r && r.tx) || {};
  if (t.kind !== 'income') return '';
  var papel = irsReceitaDe(Object.assign({}, t, { date: r.next || '' })).papel;
  if (papel !== 'renda') return '';
  return n === 1 ? ' Se recebeste esta renda, continua a declarar-se no IRS: sem a registar, a página do IRS não a conta.'
    : ' Se recebeste estas rendas, continuam a declarar-se no IRS: sem as registar, a página do IRS não as conta.';
}

/* ---------------- começar um planeado a partir de hoje ----------------
   Um planeado que «começou» numa data passada (o contrato, a hipoteca, um
   movimento à mão) e que só se quer registar daqui para a frente: larga todas
   as datas em falta de uma vez, sem criar movimentos, e passa para a primeira
   ocorrência de hoje em diante (planeados.js:recComecarHoje). O chão fica no
   planeado (r.desde): o preenchimento e o cursor da renda já não voltam aos
   meses largados (planeados.js:recDesde). Numa hipoteca não abate capital
   nenhum. Ticket de QA e0450533. */

// O texto da confirmação: quantas datas ficam por registar, de quando a
// quando, e para onde passa o planeado — ou que termina e é removido. Numa
// renda, que largá-las não as tira do IRS (rendaAindaSeDeclara).
// Recebe: r — o planeado; s — o resumo do planeados.js:recComecarHojeResumo.
// Devolve: HTML (string) para o corpo da confirmação.
function comecarHojeFrase(r, s) {
  var n = s.datas.length, a = dPT(s.datas[0]), b = dPT(s.datas[n - 1]);
  var de = ' de <b>' + esc(r.name) + '</b>';
  var quais = n === 1 ? 'A data em falta' + de + ', ' + a + ', fica' : 'As ' + n + ' datas em falta' + de + ', de ' + a + ' a ' + b + ', ficam';
  return quais + ' por registar: nenhum movimento é criado. ' +
    (s.fim ? 'Como não há mais nenhuma data a partir de hoje, o planeado termina e é removido.'
      : 'O próximo fica a <b>' + dPT(s.next) + '</b>.') +
    ((r.tx || {}).loanId ? ' O capital em dívida da hipoteca não muda.' : '') +
    (r.muted && !s.fim ? ' Os avisos voltam a ficar ligados.' : '') +
    rendaAindaSeDeclara(r, n);
}

// Começar a partir de hoje: confirma, larga as datas em falta, passa o
// planeado para a primeira ocorrência de hoje em diante (ou remove-o, quando
// já não há nenhuma), tira o silêncio e dá o Anular, que repõe o next, o
// until, o muted e o chão de antes — ou o planeado inteiro, se saiu. Pede o
// mesmo que recusar (podeEditar com 'confirmar'); remover um alheio, o que o
// servidor aceita (podeEditar com true). Vindo da janela do preenchimento,
// fecha-a primeiro, e cancelar ou confirmar seguem para o plano seguinte da
// fila (CW.fillNext), como o Cancelar dela.
// Recebe: id — o id (string) do planeado; doPreencher (opcional) — verdadeiro
// quando vem do segundo botão da janela do CW.fillMissed.
// Devolve: nada — abre a confirmação (ou avisa num toast que não há nada a largar).
CW.startFromToday = function (id, doPreencher) {
  if (doPreencher && modalStack.length) closeModal();
  var r = (db.recurring || []).find(function (x) { return x.id === id; });
  if (!r) return doPreencher ? CW.fillNext() : undefined;
  var s = recComecarHojeResumo(r), hid = (r.tx || {}).propertyId;
  var recusa = motivoRecusa(hid, 'rec.add', r, s.fim ? true : 'confirmar');
  if (recusa || !recPodeComecarHoje(r)) {
    if (recusa) avisoComAjuda(recusa, 'sem-permissao');
    else toast('Não há datas em falta para largar.');
    return doPreencher ? CW.fillNext() : undefined;
  }
  openModal('Começar a partir de hoje', '<div class="hint u-fs-14px">' + comecarHojeFrase(r, s) + '</div>',
    '<button class="btn" data-toca="camada" data-click="' + (doPreencher ? 'CW.fillNext()' : 'closeModal()') + '">Cancelar</button>' +
    '<button class="btn primary" data-toca="dados" data-click="_ok()">Confirmar</button>');
  _ok = function () {
    closeModal();
    var vivo = (db.recurring || []).find(function (x) { return x.id === id; });
    if (vivo) comecarHojeAplicar(vivo);
    if (doPreencher) CW.fillNext();
  };
};

// Aplica o «Começar a partir de hoje» a um planeado já confirmado pela
// pessoa: recalcula (a base pode ter mudado com a confirmação aberta), muda
// ou remove, grava, redesenha e arma o Anular.
// Recebe: r — o planeado vivo (de db.recurring).
// Devolve: nada — grava e mostra o aviso com o Anular.
function comecarHojeAplicar(r) {
  if (!recPodeComecarHoje(r)) return toast('Não há datas em falta para largar.');
  var s = recComecarHojeResumo(r), id = r.id, n = s.datas.length;
  var copia = JSON.parse(JSON.stringify(r)), pos = db.recurring.indexOf(r);
  var antes = { next: r.next, until: r.until, muted: r.muted, temDesde: Object.prototype.hasOwnProperty.call(r, 'desde'), desde: r.desde };
  if (s.fim) db.recurring = db.recurring.filter(function (x) { return x.id !== id; });
  else { r.next = s.next; r.until = s.until; r.muted = false; r.desde = s.next; }
  save(); buildNav(); render();
  var quantas = n === 1 ? '1 data fica' : n + ' datas ficam';
  comDesfazer(s.fim ? 'Planeado removido: ' + quantas + ' por registar.' : 'Começa a ' + dPT(s.next) + ': ' + quantas + ' por registar.',
    function () {
      /* o planeado vivo pela base de agora: um sync pelo meio troca os objetos */
      var vivo = (db.recurring || []).find(function (x) { return x.id === id; });
      if (s.fim) {
        if (!vivo) db.recurring.splice(Math.max(0, Math.min(pos, db.recurring.length)), 0, normRec(copia));
        return;
      }
      if (!vivo) return;
      vivo.next = antes.next; vivo.until = antes.until; vivo.muted = antes.muted;
      /* '' e não delete: num planeado alheio o servidor só funde os campos que
         chegam (permissoes.js:fundirPlaneado), e um campo que não vem ficava */
      vivo.desde = antes.temDesde ? antes.desde : '';
    });
}

/* ---------- preencher por estimativa os períodos já passados ----------
   Quem regista um contrato ou uma hipoteca que já vem de trás não vai
   confirmar dezenas de meses um a um. Oferecemos criá-los de uma vez,
   deixando claro que são estimativas. As funções puras (origemDoPlano,
   jaRegistado, datasEmFalta, linhasPorPreencher, planoPrestacoesEmFalta) vivem em
   app/planeados.js, para os testes as apanharem sem a camada cloud.
   Numa hipoteca a lista é a simulada para a frente a partir do capital em
   dívida gravado (o da data de início), e cada prestação abate o seu capital. */

var EVERY_WORD = { once: 'ocorrência', week: 'semana', month: 'mês', quarter: 'trimestre', year: 'ano' };

// A linha que identifica o plano no modal: a hipoteca (nome e banco, início,
// dívida) ou o contrato (nome, renda, início), sempre com o imóvel — só o
// r.name não distingue duas hipotecas do mesmo imóvel.
// Recebe: r — o plano recorrente.
// Devolve: HTML (string) com a identificação; '' quando o plano não é de hipoteca nem de contrato.
function planoQuem(r) {
  var tx = r.tx || {};
  if (tx.loanId) {
    var x = anyLoan(tx.loanId);
    if (!x) return '';
    return '<div class="hint">Hipoteca: <b>' + esc(loanName(x.l)) + '</b>' +
      (x.l.start ? ' · início ' + dPT(x.l.start) : '') + ' · ' + euro(x.l.outstanding) + ' em dívida · ' + esc(x.p.name) + '</div>';
  }
  if (tx.contractId) {
    var c = contract(tx.contractId);
    if (!c) return '';
    return '<div class="hint">Contrato: <b>' + esc(ctName(c)) + '</b> · ' + euro2(c.rent) + '/mês' +
      (c.start ? ' · início ' + dPT(c.start) : '') + (c.propertyId ? ' · ' + esc(propName(c.propertyId)) : '') + '</div>';
  }
  return '';
}

// Abre o modal que propõe registar de uma vez os períodos em falta do plano,
// com o total e o aviso de que é tudo estimativa. Numa hipoteca são as
// prestações do plano (juros, selo e capital) e o modal diz para quanto
// desce o capital em dívida. Não escreve nada na base — isso é o
// doFillMissed, ao confirmar. A quem pode recusar, um segundo botão,
// «Começar a partir de hoje» (CW.startFromToday), larga-os em vez de os
// registar.
// Recebe: id — o id (string) do plano recorrente com períodos em falta.
// Devolve: nada — abre o modal (ou avisa num toast que não há nada por preencher).
CW.fillMissed = function (id) {
  var r = (db.recurring || []).find(function (x) { return x.id === id; });
  if (r) fillAbrir(r);
};

// A mesma janela pelo botão da ficha de um contrato (contrato.js:ctValores).
// Num que já terminou (KAN-132), o plano é o de planeados.js:ctPlanoTerminado,
// que não vive em db.recurring, e a janela vem sem «Começar a partir de hoje»
// (não há planeado a mudar). Num em vigor, é a do planeado da renda
// (CW.fillMissed), desde o início do contrato (planeados.js:ctRendasPorRegistar).
// Recebe: cid — o id do contrato.
// Devolve: nada — abre a janela (ou avisa num toast que não falta nenhuma renda).
CW.fillContrato = function (cid) {
  var c = contract(cid);
  var r = ctPlanoTerminado(c);
  if (r && linhasPorPreencher(r).length) return fillAbrir(r);
  var por = c ? ctRendasPorRegistar(c) : { recId: '' };
  if (por.recId) return CW.fillMissed(por.recId);
  toast('Não há rendas por registar neste contrato.');
};

// O nome de uma data na lista dos valores: o mês e o ano nos planos mensais
// («jan 2024»), a data inteira nos outros.
// Recebe: d — a data AAAA-MM-DD; every — o período do plano.
// Devolve: o texto.
function fillRotulo(d, every) {
  if (every !== 'month') return dPT(d);
  return (MES[Number(String(d).slice(5, 7)) - 1] || '') + ' ' + String(d).slice(0, 4);
}

// O valor com que uma linha da janela abre: o resto de uma renda paga só em
// parte (planeados.js:linhasPorPreencher, KAN-129-9), senão o do plano.
// Recebe: l — a linha ({date, resto}); val0 — o valor do plano.
// Devolve: euros (número).
function fillValorDaLinha(l, val0) {
  return l && l.resto ? l.resto.amount : val0;
}

// A lista dos valores da janela do preenchimento (KAN-131): uma linha por
// data, com o valor do plano já escrito e por mudar — um aumento, um mês
// diferente; vazio ou 0, esse mês não se regista. A renda paga só em parte
// vem no lugar do seu mês, com «· resto» e o que falta dela escrito.
// Recebe: linhas — as de planeados.js:linhasPorPreencher; val0 — o valor do
// plano; every — o período.
// Devolve: o HTML da lista.
function fillLista(linhas, val0, every) {
  return '<div class="fill-lista" id="fill_lista" role="group" aria-label="Valor de cada período">' +
    linhas.map(function (l, i) {
      var x = fillValorDaLinha(l, val0), v = x ? String(x).replace('.', ',') : '';
      var rot = fillRotulo(l.date, every) + (l.resto ? ' · resto' : '');
      return '<label class="fill-linha"><span>' + esc(rot) + '</span>' +
        '<input id="fill_v_' + i + '" type="text" inputmode="decimal" class="num" value="' + esc(v) + '" placeholder="Ex: ' + esc(v || '450') + '"' +
        ' aria-label="' + esc(l.resto ? 'Valor do resto de ' + fillRotulo(l.date, every) : 'Valor de ' + rot) + '" autocomplete="off" data-toca="rascunho" data-input="CW.fillTotal()"></label>';
    }).join('') + '</div>';
}

// Os valores escritos na lista da janela, um por linha, pela ordem delas;
// sem a lista inteira no ecrã, o valor com que cada linha abre.
// Recebe: linhas — as de planeados.js:linhasPorPreencher; val0 — o valor do plano.
// Devolve: array de números (0 = esse período não se regista).
function fillValores(linhas, val0) {
  var els = [].slice.call(document.querySelectorAll('#fill_lista input'));
  if (els.length !== linhas.length) return linhas.map(function (l) { return fillValorDaLinha(l, val0); });
  return els.map(function (el) { return Math.max(0, num(el.value)); });
}

// Refaz o total e a contagem da janela ao escrever um valor.
// Devolve: nada — muda o texto do total e a contagem dos que se registam.
CW.fillTotal = function () {
  var n = document.querySelectorAll('#fill_lista input').length, linhas = [];
  for (var i = 0; i < n; i++) linhas.push({ resto: null });
  var vs = fillValores(linhas, 0), tot = 0, k = 0;
  vs.forEach(function (v) { if (v > 0) { tot += v; k++; } });
  var t = document.getElementById('fill_total');
  if (t) t.textContent = euro2(Math.round(tot * 100) / 100);
  var c = document.getElementById('fill_conta');
  if (c) c.textContent = k === n ? '' : ' · ' + k + ' de ' + n;
};

// Monta e abre a janela do preenchimento de um plano (um planeado de
// db.recurring, ou o plano virtual de um contrato terminado).
// Recebe: r — o plano.
// Devolve: nada — abre a janela (ou avisa num toast que não há nada por preencher).
function fillAbrir(r) {
  var id = r.id, virtual = !!r.virtual;
  var body, n;
  if ((r.tx || {}).loanId) {
    var lista = planoPrestacoesEmFalta(r);
    n = lista.length;
    if (!n) return toast('Não há prestações por preencher.');
    var total = lista.reduce(function (a, x) { return a + x.amount; }, 0);
    var x0 = anyLoan(r.tx.loanId), fim = lista[n - 1].bal;
    body = '<div class="form">' +
      '<div class="hint">Vais registar <b>' + n + '</b> prestaç' + (n === 1 ? 'ão' : 'ões') + ' de <b>' + esc(r.name) + '</b>, de <b>' +
      dPT(lista[0].date) + '</b> a <b>' + dPT(lista[n - 1].date) + '</b>, com os juros, o selo e o capital do plano da hipoteca.</div>' +
      planoQuem(r) +
      '<div class="hint u-bl-3px-solid-v-warn u-pl-10px">' +
      '<b>O capital em dívida desce com cada uma</b>, como se as confirmasses uma a uma' +
      (x0 ? ': de <b>' + euro2(x0.l.outstanding) + '</b> para <b>' + euro2(fim) + '</b>' : '') +
      (fim > 0 ? '' : ', e a hipoteca fica paga') + '. Apagar uma repõe o capital dela. ' +
      '<b>É uma estimativa:</b> o que o banco cobrou pode ter sido diferente. Confere e corrige depois o que não bater certo.</div>' +
      '<div class="hint">Ficam marcadas com a etiqueta <b>Estimativa</b> — procura por «estimativa» nos Movimentos para as veres todas.</div>' +
      '<div class="stat u-mt-6px"><span>Total a registar</span><b>' + euro2(total) + '</b></div></div>';
  } else {
    /* as datas em falta e, numa renda, os restos das pagas só em parte, cada
       um no lugar do seu mês (planeados.js:linhasPorPreencher, KAN-129-9) */
    var linhas = linhasPorPreencher(r);
    var dates = linhas.map(function (l) { return l.date; });
    n = dates.length;
    if (!n) return toast('Não há períodos por preencher.');
    var val0 = Number(r.tx.amount) || 0;
    var per = EVERY_WORD[r.every] || 'período';
    var k = linhas.filter(function (l) { return l.resto; }).length;
    var total0 = linhas.reduce(function (a, l) { return a + fillValorDaLinha(l, val0); }, 0);
    var quando = n === 1 ? ', a <b>' + dPT(dates[0]) + '</b>, ' : ', de <b>' + dPT(dates[0]) + '</b> a <b>' + dPT(dates[n - 1]) + '</b>, ';
    var comValor = k === n
      ? 'com o que falta ' + (k === 1 ? 'da renda paga só em parte' : 'de cada renda paga só em parte') + '.'
      : 'com o valor ' + (virtual ? 'do contrato' : 'atual') + ', <b>' + euro2(val0) + '</b> por ' + per + '.' +
        (k ? (k === 1 ? ' A renda paga só em parte entra com o que falta dela.' : ' As rendas pagas só em parte entram com o que falta de cada uma.') : '');
    // o plano começa antes da compra da casa: as datas começam nela, e diz-se porquê
    var compra = planoAntesDaCompra(r);
    /* as rendas de um contrato vão à Declaração do IRS como rendas recebidas
       (N079): a janela diz que são estimativas a conferir com os recibos, e
       que a etiqueta se tira de cada uma depois de conferida — a Declaração
       avisa enquanto houver rendas do ano com ela (fisco-avisos.js) */
    var renda = (r.tx || {}).kind === 'income' && !!(r.tx || {}).contractId;
    var ctR = renda ? contract(r.tx.contractId) : null;
    var atualiza = !!ctR && ctR.increase != null && Number(ctR.increase) !== 0;
    body = '<div class="form">' +
      '<div class="hint">Vais registar <b>' + n + '</b> movimento' + (n === 1 ? '' : 's') +
      ' de <b>' + esc(r.name) + '</b>' + quando + comValor +
      (n === 1 ? ' Muda o valor se foi outro; vazio, não se regista.</div>'
        : renda ? ' Muda o valor de cada um se foi outro. Se um mês não foi pago, deixa-o vazio: fica por pagar.</div>'
          : ' Muda o valor de cada um se foi outro; vazio, esse não se regista.</div>') +
      planoQuem(r) +
      (compra ? '<div class="hint">O imóvel foi comprado a <b>' + compra + '</b>: antes disso não há nada a registar.</div>' : '') +
      fillLista(linhas, val0, r.every) +
      '<div class="hint u-bl-3px-solid-v-warn u-pl-10px">' +
      (renda
        ? '<b>Isto é uma estimativa, e entra no IRS como rendas recebidas</b>, cada uma no dia de pagamento do seu mês. Confere-as com os recibos: o valor' + (atualiza ? ' (antes da última atualização a renda era outra)' : '') + ', o dia em que entrou e os meses que não foram pagos.</div>' +
          '<div class="hint">Ficam com a etiqueta <b>Estimativa</b>: remove-a de cada uma depois de a conferires (Editar, na renda). Enquanto houver rendas com ela, a página do IRS avisa.</div>'
        : '<b>Isto é uma estimativa.</b> Confere e corrige depois o que não bater certo: atrasos, aumentos ou meses por pagar.</div>' +
          '<div class="hint">Ficam marcados com a etiqueta <b>Estimativa</b> — procura por «estimativa» nos Movimentos para os veres todos.</div>') +
      '<div class="stat u-mt-6px"><span>Total a registar<span id="fill_conta"></span></span><b id="fill_total">' + euro2(Math.round(total0 * 100) / 100) + '</b></div></div>';
  }
  /* a outra resposta: não registar o que ficou para trás e começar hoje
     (CW.startFromToday), a quem pode recusar. Vai primeiro e numa linha só
     (estilos.css:.preencher-hoje): três botões lado a lado a 384px partiam o
     rótulo em três linhas. Um contrato terminado não tem planeado a mudar. */
  var hoje = !virtual && podeEditar((r.tx || {}).propertyId, 'rec.add', r, 'confirmar') && recPodeComecarHoje(r);
  var registar = virtual ? 'CW.doFillContrato(\'' + jsq(r.tx.contractId) + '\')' : 'CW.doFillMissed(\'' + id + '\')';
  openModal('Preencher ' + n + ' ' + (n === 1 ? 'período' : 'períodos'), body,
    (hoje ? '<button class="btn preencher-hoje" data-toca="camada" data-click="CW.startFromToday(\'' + id + '\',1)">Começar a partir de hoje</button>' : '') +
    '<button class="btn" data-toca="camada" data-click="CW.fillNext()">Cancelar</button>' +
    '<button class="btn primary" data-toca="dados" data-click="' + registar + '">Registar estimativa</button>');
}

/* Cria os movimentos de um plano que não é hipoteca, um por data, com o
   valor escrito na lista da janela (fillValores; 0 salta a data) e a
   etiqueta «Estimativa», partidos por imóvel quando o plano é de um grupo.
   A renda de um contrato leva o mês da data em periodo. O resto de uma renda
   paga só em parte é uma renda desse mês como as outras (não é parcial), com
   a retenção que o Confirmar lhe daria (planeados.js:recRestoDaRenda): com
   ela, o mês fica pago e deixa de estar em dívida.
   Recebe: r — o plano; linhas — as de planeados.js:linhasPorPreencher (uma
   data AAAA-MM-DD sozinha vale por uma linha sem resto).
   Devolve: quantos movimentos criou (número). */
function fillCriar(r, linhas) {
  linhas = linhas.map(function (l) { return typeof l === 'string' ? { date: l, resto: null } : l; });
  var val0 = Number(r.tx.amount) || 0, vs = fillValores(linhas, val0), n = 0;
  var tags = db.settings.tags || (db.settings.tags = []);
  for (var i = 0; i < linhas.length; i++) {
    if (!(vs[i] > 0)) continue;
    if (tags.indexOf('Estimativa') < 0) tags.push('Estimativa');
    var d = linhas[i].date, t = recTx(r, d);
    /* a renda guarda o mês a que respeita, como a que se confirma (D88): é o
       mês da própria data, e fica escrito se a data mudar depois */
    if (t.kind === 'income' && t.contractId) t.periodo = String(d).slice(0, 7);
    if (linhas[i].resto) t.retencao = linhas[i].resto.retencao;
    t.amount = Math.round(vs[i] * 100) / 100;
    t.label = (t.label || r.name) + ' (estimativa)';
    t.tags = (t.tags || []).concat(['Estimativa']);
    if (t.kind === 'loan') applyLoan(t);
    /* um planeado de grupo ou de «Todos os imóveis» entra partido por imóvel,
       como no Confirmar (movimento.js:registarMolde); sem os Movimentos, ou se
       não se partir, entra como sempre, e o arranque seguinte parte-o */
    var reg = typeof registarMolde === 'function' ? registarMolde(t) : null;
    (reg && reg.partes ? reg.partes : [t]).forEach(function (x) { db.transactions.push(x); });
    n++;
  }
  return n;
}

/* Onde o plano pára depois do preenchimento: a primeira data deixada vazia,
   que é a de um mês que não foi pago (decisão de 2026-11-14, KAN-131) e fica
   por confirmar logo, sem esperar pelo arranque (KAN-388: o plano saltava
   para o mês que vem, e o atraso só voltava ao recarregar). Numa renda, a
   primeira a partir do r.next, e o Confirmar salta as que já têm renda. Fora
   das rendas o Confirmar não as salta: só conta uma vazia sem nenhuma
   registada depois dela, senão pedia-se outra vez o que já lá está.
   Recebe: r — o plano; linhas — as de planeados.js:linhasPorPreencher; vs — o
   valor de cada uma (0 ou vazio não se regista).
   Devolve: a data (AAAA-MM-DD), ou '' quando todas se registaram. */
function fillParaEm(r, linhas, vs) {
  var renda = (r.tx || {}).kind === 'income' && !!(r.tx || {}).contractId, i = linhas.length, para = '';
  while (i-- > 0) {
    if (linhas[i].date.slice(0, 7) < String(r.next).slice(0, 7)) break;
    if (!(vs[i] > 0)) para = linhas[i].date;
    else if (!renda) break;
  }
  return para;
}

// Sem nenhum valor na lista, a janela fica aberta com o erro junto dela.
// Recebe: linhas — as de planeados.js:linhasPorPreencher; val0 — o valor do plano.
// Devolve: true quando não há valor nenhum (e já disse o erro).
function fillSemValores(linhas, val0) {
  if (fillValores(linhas, val0).some(function (v) { return v > 0; })) return false;
  falhaCampo('fill_v_0', 'Escreve o valor de pelo menos um período.');
  return true;
}

// O «Registar estimativa» de um contrato terminado (CW.fillContrato): cria
// as rendas com os valores da lista; não há planeado a empurrar.
// Recebe: cid — o id do contrato.
// Devolve: nada — grava, redesenha e diz quantas registou.
CW.doFillContrato = function (cid) {
  var c = contract(cid), r = ctPlanoTerminado(c);
  if (!r) return closeModal();
  if (!pode(c.propertyId, 'tx.add')) { closeModal(); return avisoComAjuda(motivoRecusa(c.propertyId, 'tx.add') || 'Não tens permissão para registar movimentos.', 'sem-permissao'); }
  var linhas = linhasPorPreencher(r);
  if (fillSemValores(linhas, Number(r.tx.amount) || 0)) return;
  var n = fillCriar(r, linhas);
  save(); buildNav(); render(); closeAllModals();
  toast(n + ' renda' + (n === 1 ? '' : 's') + ' registada' + (n === 1 ? '' : 's') + ' por estimativa.');
  CW.fillNext();
};

/* Cria de facto os movimentos em falta. Numa hipoteca entrega a lista
   simulada a inserirPrestacoesEmFalta (cada uma abate o seu capital; grava
   e dá Anular em bloco). Nos outros planos, todos com o valor atual e
   a etiqueta "Estimativa" (que fica registada nas etiquetas das definições),
   e no fim empurra o plano até à próxima data futura, ou até ao primeiro mês
   deixado vazio (fillParaEm), grava e fecha os modais. A faixa «vem de trás»
   não volta a propor os vazios (planeados.js:recRetroCalar). Se a oferta automática deixou mais planos na fila, segue para o
   próximo.
   Recebe: id — o id (string) do plano recorrente a preencher.
   Devolve: nada — grava os movimentos novos e redesenha a vista. */
CW.doFillMissed = function (id) {
  var r = (db.recurring || []).find(function (x) { return x.id === id; });
  if (!r) return closeModal();
  if ((r.tx || {}).loanId) {
    var x = anyLoan(r.tx.loanId), lista = planoPrestacoesEmFalta(r);
    closeAllModals();
    if (x && lista.length) inserirPrestacoesEmFalta(x.p, x.l, lista);
    // as ocorrências do próprio plano já vencidas (de r.next até hoje) registam-se como
    // no caminho genérico — abatem capital como as da lista, uma a uma
    var n2 = 0, live2 = r, guard2 = 0;
    var tags2 = db.settings.tags || (db.settings.tags = []);
    while (live2 && live2.next && live2.next <= today() && guard2++ < 600) {
      if (!jaRegistado(live2, live2.next) && !recDepoisDaVenda(live2, live2.next)) {
        var t2 = recTx(live2, live2.next);
        t2.label = (t2.label || live2.name) + ' (estimativa)';
        t2.tags = (t2.tags || []).concat(['Estimativa']);
        if (tags2.indexOf('Estimativa') < 0) tags2.push('Estimativa');
        applyLoan(t2); db.transactions.push(t2); n2++;
      }
      recAdvance(live2);
      live2 = (db.recurring || []).find(function (x2) { return x2.id === id; });
    }
    if (n2) { save(); buildNav(); render(); toast(n2 + ' prestaç' + (n2 === 1 ? 'ão' : 'ões') + ' do plano registada' + (n2 === 1 ? '' : 's') + ' por estimativa.'); }
    else if (!(x && lista.length)) toast('Não há prestações por preencher.');
    CW.fillNext();
    return;
  }
  var linhas = linhasPorPreencher(r);
  if (fillSemValores(linhas, Number(r.tx.amount) || 0)) return;
  /* cada linha com o valor escrito na lista da janela (KAN-131), os restos
     das rendas pagas só em parte também (KAN-129-9) */
  var para = fillParaEm(r, linhas, fillValores(linhas, Number(r.tx.amount) || 0));
  var n = fillCriar(r, linhas);
  // as ocorrências já vencidas ficam saldadas: empurra o plano para a frente,
  // até à primeira que ficou vazia (numa semana vê-se o dia, no resto o mês).
  // O guarda é largo: o cursor de uma renda pode estar 600 meses atrás (sem
  // data de compra na casa), e parar aos 600 deixava-o um ou dois meses aquém
  var live = r, guard = 0, corte = r.every === 'week' ? 10 : 7;
  while (live && live.next && live.next <= today() && guard++ < 100000) {
    if (para && live.next.slice(0, corte) >= para.slice(0, corte)) break;
    recAdvance(live);
    live = (db.recurring || []).find(function (x) { return x.id === id; });
  }
  if (para) recRetroCalar(r);
  save(); buildNav(); render(); closeAllModals();
  toast(n + ' movimento' + (n === 1 ? '' : 's') + ' registado' + (n === 1 ? '' : 's') + ' por estimativa.');
  CW.fillNext();
};

// Fecha o modal do preenchimento e, se a oferta automática deixou mais planos
// na fila (vários criados na mesma gravação), marca e abre o seguinte.
// Devolve: nada — abre o modal do plano seguinte, ou não faz nada sem fila.
CW.fillNext = function () {
  if (modalStack.length) closeModal();
  var q = CW._fillQueue || [], id = q.shift();
  if (!id) return;
  markAsked([id]);
  CW.fillMissed(id);
};

// Quem acabou de ganhar recorrência: o contrato gravado (ficha, terminar,
// reativar) fica em CW.lastSaved, para o offerFill o preferir entre vários
// planos novos da mesma gravação. Um contrato novo já terminado também: não
// ganha planeado, e é ele o candidato (contratoTerminadoNovo).
var _syncContractRec = syncContractRec;
syncContractRec = function (c) {
  var antes = ctRecOf(c);
  _syncContractRec(c);
  var depois = ctRecOf(c);
  if ((depois && (!antes || antes.id !== depois.id)) || (!depois && !knownCts[c.id] && ctEstado(c) === 'terminado'))
    CW.lastSaved = { contractId: c.id, propertyId: c.propertyId || null };
};

// Depois de gravar um contrato antigo, perguntar uma vez.
var LS_ASKED = 'gi_est_asked';
// os ids dos planos por que já perguntámos, guardados neste aparelho
// Devolve: array de ids (strings) lido do localStorage — vazio se não houver ou a leitura falhar.
function asked() {
  try { return JSON.parse(localStorage.getItem(LS_ASKED) || '[]'); } catch (e) { return []; }
}
// junta estes ids à lista dos já perguntados (só ficam os últimos 200)
// Recebe: ids — array de ids (strings) de planos a marcar como já perguntados.
// Devolve: nada — grava a lista atualizada no localStorage.
function markAsked(ids) {
  try { localStorage.setItem(LS_ASKED, JSON.stringify(asked().concat(ids).slice(-200))); } catch (e) {}
}

// Só se pergunta por planos acabados de criar: nada de abordar o
// utilizador por causa de recorrências que já lá estavam.
var knownRecs = null, knownCts = {};
// fotografa os planos e os contratos que existem neste momento, para
// reconhecer os acabados de criar
// Devolve: nada — refaz os mapas knownRecs e knownCts em memória.
function refreshKnown() {
  knownRecs = {}; knownCts = {};
  (db.recurring || []).forEach(function (r) { knownRecs[r.id] = 1; });
  (db.contracts || []).forEach(function (c) { knownCts[c.id] = 1; });
}

// Um contrato acabado de adicionar que já terminou e tem rendas em falta
// (planeados.js:ctRendasEmFalta), por que ainda não se perguntou neste
// aparelho — o candidato do offerFill quando não há planeado novo (KAN-132).
// Recebe: seen — os ids já perguntados (asked()).
// Devolve: o contrato, ou null.
function contratoTerminadoNovo(seen) {
  var ls = CW.lastSaved || {};
  var cs = (db.contracts || []).filter(function (c) {
    return !knownCts[c.id] && !c._atServidor && !c._author && seen.indexOf('ct:' + c.id) < 0 &&
      pode(c.propertyId, 'tx.add') && ctRendasEmFalta(c).length >= 1;
  });
  return cs.filter(function (c) { return c.id === ls.contractId; })[0] || cs[0] || null;
}

/* Os dados de exemplo (arranque.js:seed) não são contratos antigos acabados
   de gravar: os planeados que eles criam ficam logo conhecidos, e o offerFill
   (700 ms depois do save) não abre o «Preencher N períodos» para rendas de
   contratos inventados — abria sozinho por cima dos Imóveis assim que o
   exemplo tinha dois meses em falta, e o percurso da interface media-o a
   meio da entrada. */
if (typeof seed === 'function') {
  var seedDeAntes = seed;
  seed = function () {
    var r = seedDeAntes.apply(this, arguments);
    refreshKnown();
    return r;
  };
}

/* Corre pouco depois de cada save(): se entretanto apareceu um plano novo de
   contrato com 2 ou mais períodos em atraso, abre-lhe logo o modal de
   preenchimento — uma única vez por plano; nunca por cima de outro modal
   aberto (aí não marca nada e tenta no save seguinte) e nunca por planos
   que chegaram do servidor (_atServidor/_author: outro aparelho). As
   hipotecas ficam de fora: é a camada app que pergunta pelas prestações
   antigas ao gravar (perguntarPrestacoesEmFalta), para não perguntar duas
   vezes. Com vários planos novos, prefere o do contrato acabado de gravar
   (CW.lastSaved), marca só esse e deixa os restantes na fila (CW._fillQueue)
   para o doFillMissed/Cancelar encadearem.
   Devolve: nada — quando há candidato, abre-lhe o modal de preenchimento. */
function offerFill() {
  if (!CW.user) return;
  if (knownRecs === null) return refreshKnown();
  var novos = (db.recurring || []).filter(function (r) { return !knownRecs[r.id] && !r._atServidor && !r._author; });
  if (modalStack.length) return;   // sem marcar como conhecidos: tenta no save seguinte
  var seen = asked();
  /* um contrato adicionado já terminado não ganha planeado: pergunta-se por
     ele (uma vez, pela chave ct:<id>), mesmo com uma só renda em falta — não
     há outro caminho para as registar de uma vez */
  var terminado = contratoTerminadoNovo(seen);
  refreshKnown();
  var cand = novos.filter(function (r) {
    return !(r.tx || {}).loanId && seen.indexOf(r.id) < 0 && datasEmFalta(r).length >= 2;
  });
  if (!cand.length) {
    if (terminado) { markAsked(['ct:' + terminado.id]); CW._fillQueue = []; CW.fillContrato(terminado.id); }
    return;
  }
  var ls = CW.lastSaved || {};
  var alvo = cand.filter(function (r) { return ls.contractId && r.tx.contractId === ls.contractId; })[0] ||
    cand.filter(function (r) { return ls.propertyId && r.tx.propertyId === ls.propertyId; })[0] || cand[0];
  markAsked([alvo.id]);
  CW._fillQueue = cand.filter(function (r) { return r !== alvo; }).map(function (r) { return r.id; });
  CW.fillMissed(alvo.id);
}

/* O «Recusar desta vez», o «Preencher N em falta» e o «Começar a partir de
   hoje» das linhas dos por confirmar vivem no ⋯ de cada linha
   (planeados.js:pendMenuItens, que os mostra quando a nuvem tem
   CW.rejectRec, CW.fillMissed e CW.startFromToday); já não se acrescentam ao
   cartão por cima. */

// acrescenta uma opção ao menu de toque longo que acabou de abrir
// Recebe: opts — objeto com icon (nome do ícone), label (texto principal) e act
// (função chamada ao tocar, já com os modais fechados); opcionais: sub (linha
// pequena por baixo), danger (pinta a vermelho) e first (entra logo a seguir à
// primeira opção da lista).
// Devolve: nada — pendura o botão no modal aberto (ou não faz nada sem lista).
function menuOption(opts) {
  var top = modalTop();
  var list = top && top.el.querySelector('.body .list');
  if (!list) return;
  var b = document.createElement('button');
  b.type = 'button';
  b.className = 'card tap';
  b.style.cssText = 'padding:12px 14px;display:flex;align-items:center;gap:11px';
  /* o par fundo+cor vive numa classe do módulo (estilos.css, g08-painel): o
     background:var(--danger-soft) não tem utilitário, e partir o par deixava
     meio estado por escrever */
  b.innerHTML = '<span class="ic u-w-34px u-h-34px u-br-10px u-d-grid u-pi-center u-fx-0-0-34px ' +
    (opts.danger ? 'painel-ic-destroi' : 'painel-ic-normal') +
    '">' + ic(opts.icon, 18) + '</span>' +
    '<span class="u-fx-1 u-minw-0 u-ta-left"><b class="u-d-block u-fs-14px">' + esc(opts.label) + '</b>' +
    (opts.sub ? '<span class="small">' + esc(opts.sub) + '</span>' : '') + '</span>';
  b.onclick = function () { closeAllModals(); opts.act(); };
  if (opts.first && list.firstChild) list.insertBefore(b, list.firstChild.nextSibling);
  else list.appendChild(b);
}

// salta para os Movimentos já filtrados por um imóvel
// Recebe: pid — o id (string) do imóvel pelo qual filtrar.
// Devolve: nada — muda para a vista de Movimentos.
CW.txOfProp = function (pid) {
  txFilter = ''; txProp = pid; txCat = ''; txSub = ''; txPaid = ''; txNoPayer = true; txSearch = '';
  CW._fromKpi = null;
  go('transactions');
};

var _lpMenu = lpMenu;
lpMenu = function (v) {
  var s = String(v);
  _lpMenu(v);
  var a = s.split(':');
  if (a[0] === 'rec') {
    var r = (db.recurring || []).find(function (x) { return x.id === a[1]; });
    var n = r ? linhasPorPreencher(r).length : 0;   // com os restos das rendas pagas só em parte
    if (n >= 2) {
      menuOption({ icon: 'clock', label: 'Preencher ' + n + ' períodos em falta', first: true,
        sub: (r.tx || {}).loanId ? 'prestações antigas do plano; o capital em dívida desce com elas' : 'de uma vez, por estimativa',
        act: function () { CW.fillMissed(a[1]); } });
    }
    /* a quem pode recusar, como no ⋯ da linha (planeados.js:pendMenuItens) */
    if (r && podeEditar((r.tx || {}).propertyId, 'rec.add', r, 'confirmar') && recPodeComecarHoje(r)) {
      menuOption({ icon: 'cal', label: 'Começar a partir de hoje',
        sub: 'as datas em falta ficam por registar, sem criar movimentos', act: function () { CW.startFromToday(a[1]); } });
    }
    menuOption({ icon: 'x', danger: true, label: 'Recusar desta vez',
      sub: 'não cria o movimento e passa à data seguinte', act: function () { CW.rejectRec(a[1]); } });
  } else if (a[0] === 'prop') {
    // num imóvel onde sou colaborador, só com o cargo a deixar ver movimentos
    if (pode(a[1], 'tx.view')) {
      menuOption({ icon: 'swap', label: 'Ver movimentos', sub: 'lista filtrada por este imóvel', first: true,
        act: function () { CW.txOfProp(a[1]); } });
    }
  } else if (a[0] === 'ct') {
    var c = contract(a[1]);
    if (c && c.propertyId && pode(c.propertyId, 'tx.view')) {
      menuOption({ icon: 'swap', label: 'Ver movimentos', sub: 'lista filtrada pelo imóvel do contrato', first: true,
        act: function () { CW.txOfProp(c.propertyId); } });
    }
  }
};

/* ------- pendentes dentro de cada imóvel e de cada contrato ------- */

// o HTML da lista "por confirmar" que se pendura no cartão de um contrato:
// as mesmas linhas do cartão dos Planeados (planeados.js:pendLinha — Confirmar,
// Rever e o ⋯, cada ação só a quem a pode fazer), sem borda colorida
// Recebe: list — array de planos recorrentes por confirmar (cada um com id, name, next, tx…).
// Devolve: o HTML (string) do bloco.
function pendBlock(list) {
  // um por período, como o sino e os Planeados: três meses por pagar do mesmo contrato são três (KAN-389)
  var n = recNPorConfirmar(list);
  return '<div class="cw-pend">' +
    '<p class="small cw-pend-tit">' +
    n + ' movimento' + (n === 1 ? '' : 's') + ' por confirmar</p>' +
    list.map(pendLinha).join('') + '</div>';
}

// Depois de cada render dos Contratos, acrescenta a cada cartão os seus
// movimentos por confirmar. Mexe no DOM já desenhado, e não duplica o bloco
// se ele já lá estiver. Os Imóveis não: o cartão diz «N rendas em atraso»
// num selo, e a ficha do imóvel tem o seu «Por confirmar»
// (imovel.js:imvPorConfirmar).
// Devolve: nada — pendura os blocos diretamente nos cartões do DOM.
function decoratePending() {
  if (tab !== 'contracts') return;
  /* Este é o pior dos três: além de afirmar «1 movimento por confirmar» a
     partir do que está no aparelho, punha lá o botão de Confirmar. Confirmar
     um fantasma criava a renda em duplicado — o rendaJaLancada não a via,
     porque o movimento verdadeiro ainda não tinha chegado do servidor. */
  if (!sabemosOEstado()) return;
  var pend = recActive();
  if (!pend.length) return;
  [].slice.call(document.querySelectorAll('[data-lp^="ct:"]')).forEach(function (cardEl) {
    var id = cardEl.getAttribute('data-lp').slice(3);
    var mine = pend.filter(function (r) { return r.tx.contractId === id; });
    if (!mine.length || cardEl.querySelector('.cw-pend')) return;
    var w = document.createElement('div');
    w.innerHTML = pendBlock(mine);
    cardEl.appendChild(w.firstChild);
  });
}

/* ---------- ordem dos cartões da visão geral (modo de edição) ---------- */

var DASH_TITLES = ['Entradas e saídas', 'Cashflow acumulado', 'Renda por contrato',
  'Cashflow por imóvel', 'Despesas sem imóvel', 'Contas entre proprietários'];

/* Chave estável que identifica um bloco da visão geral (título de secção,
   indicador, gráfico…), para a ordem guardada sobreviver a re-renderizações.
   Vive do texto visível, porque os blocos não trazem ids próprios.
   Recebe: el — o elemento DOM do bloco a identificar.
   Devolve: a chave (string) — "titulo:…", "kpi:…", "card:…", "despesas" ou
   "portefolio"; vazia quando nada encaixa. */
function dashKey(el) {
  /* um bloco que diz a sua chave (o aviso das despesas sem imóvel, que deixou
     de ter título e guardou a chave do cartão de antes) */
  var dita = el.getAttribute && el.getAttribute('data-bloco');
  if (dita) return dita;
  if (el.classList && el.classList.contains('section-title')) return 'titulo:' + el.textContent.trim();
  var kl = el.querySelector('.kpi .label');
  if (kl) return 'kpi:' + kl.textContent.trim();
  if (el.id === 'donutCard' || el.querySelector('#donutCard')) return 'despesas';
  var titles = [].slice.call(el.querySelectorAll('.title')).map(function (x) { return x.textContent.trim(); });
  for (var i = 0; i < titles.length; i++) if (DASH_TITLES.indexOf(titles[i]) > -1) return 'card:' + titles[i];
  // o cartão do portefólio muda de título com o filtro: identifica-se pelas linhas de estatística
  if (el.querySelector('.stat')) return 'portefolio';
  return titles.length ? 'card:' + titles[0] : '';
}

/* O cartão dos pedidos dentro do «Pede atenção» (painel-geral.js:pedeAtencao,
   o lugar <!--vg-pedidos-->): sem o espaço e sem a marca do fim com que ele
   vem para a cabeça da vista — dentro de uma coluna o espaço é do CSS, e a
   marca diria ao guia que pendurasse os passos ali dentro. Com convites de
   ligação (que o sino não mostra, e por isso a linha do telemóvel também
   não), o cartão fica à vista no telemóvel (.com-convites).
   Recebe: pedidos — o HTML do partilha.js:pedidosDashCard.
   Devolve: o HTML do cartão, embrulhado para a coluna dos pedidos. */
function pedidosNoAtencao(pedidos) {
  var limpo = pedidos.split('<!--fim-pedidos-->').join('').split('<div class="u-h-14px"></div>').join('');
  return '<div class="vg-atencao-pedidos' + (temConvitesDeLigacao() ? ' com-convites' : '') + '">' + limpo + '</div>';
}

// Há convites de ligação por responder? (o sino não os mostra: no telemóvel
// é o cartão dos pedidos que os leva, e por isso fica à vista)
// Devolve: verdadeiro com pelo menos um convite recebido pendente.
function temConvitesDeLigacao() {
  return ((CW.state || {}).connections || []).some(function (c) { return c && c.status === 'pending' && c.incoming; });
}

/* Enche o lugar dos pedidos no «Pede atenção». Com atividade nas casas
   partilhadas, os pedidos e a atividade são UM cartão, «Pedidos e atividade»
   (o canvas Main): as linhas dos pedidos (partilha.js:linhasDosPedidos) entram
   no cimo do cartão da atividade (painel-geral.js:atividadeCard). Sem
   atividade — ou com convites de ligação, que no telemóvel precisam do cartão
   dos pedidos à vista — vai o cartão dos pedidos inteiro, como antes.
   Recebe: html — a vista geral da base, com o lugar <!--vg-pedidos-->;
   pedidos — o cartão dos pedidos (partilha.js:pedidosDashCard) ou ''.
   Devolve: o HTML com o lugar cheio (ou vazio). */
function pedidosNaPilha(html, pedidos) {
  var cab = '<h3 class="title vg-tit">Atividade nas casas partilhadas</h3>';
  var linhas = pedidos && !temConvitesDeLigacao() && typeof linhasDosPedidos === 'function' ? linhasDosPedidos() : '';
  var i = html.indexOf(cab);
  if (linhas && i > -1) {
    html = html.split('<!--vg-pedidos-->').join('');
    i = html.indexOf(cab);
    var j = html.indexOf('<div class="vg-itens">', i);
    if (j > -1) {
      return html.slice(0, i) + '<h3 class="title vg-tit">Pedidos e atividade</h3>' + html.slice(i + cab.length, j) +
        '<div class="pd-lista vg-pedidos-linhas">' + linhas + '</div>' + html.slice(j);
    }
  }
  return html.split('<!--vg-pedidos-->').join(pedidos ? pedidosNoAtencao(pedidos) : '');
}

/* Os pedidos por responder (partilha.js:pedidosDashCard) vão à cabeça da
   vista geral em todos os estados dela — também nos vazios, que é onde uma
   conta nova que recebeu um pedido está — e nunca entram na ordenação dos
   cartões. Quando a vista tem o «Pede atenção» (o canvas de 2026-10), vão
   para dentro dele, na coluna dos pedidos e da atividade, e a marca do fim
   dos pedidos passa para o fim do bloco: os primeiros passos do guia
   (cloud/guia.js) continuam a entrar depois do que é urgente. */
var _vDashboard = vDashboard;
vDashboard = function () {
  var pedidos = pedidosDashCard();
  var html = _vDashboard();
  if (html.indexOf('<!--vg-pedidos-->') > -1) {
    html = pedidosNaPilha(html, pedidos).split('<!--fim-atencao-->').join('<!--fim-pedidos-->');
    pedidos = '';
  }
  var tmp = document.createElement('div');
  tmp.innerHTML = html;
  var kids = [].slice.call(tmp.children), first = -1;
  for (var i = 0; i < kids.length; i++) if (kids[i].classList.contains('grid')) { first = i; break; }
  if (first < 0) return pedidos + html; // estado vazio: nada para ordenar

  /* os filhos de um elemento não incluem os comentários: a marca do fim dos
     pedidos, posta a seguir ao «Pede atenção», perdia-se ao recompor a vista,
     e o guia pendurava os passos por cima de tudo — volta a escrever-se aqui */
  var fixed = pedidos + kids.slice(0, first).map(function (n) {
    return n.outerHTML + (n.classList.contains('vg-atencao') ? '<!--fim-pedidos-->' : '');
  }).join('');
  var items = [], j = first;
  // largura: 'full' atravessa a grelha toda, 'wide' é metade e 'terco' um
  // terço no computador (no telemóvel, todos a largura toda; os indicadores
  // repartem-se lá dentro em duas colunas, estilos.css:.cw-dash).
  var push = function (html, larg) {
    var d = document.createElement('div');
    d.innerHTML = html;
    items.push({ h: html, k: dashKey(d.firstElementChild || d) || 'bloco', larg: larg || '' });
  };
  while (j < kids.length) {
    var n = kids[j];
    if (n.classList.contains('section-title') || n.classList.contains('vg-cheia')) { push(n.outerHTML, 'full'); j++; continue; }
    if (n.classList.contains('cols')) {
      // cada cartão de uma fila é independente: move-se sozinho; a largura é a
      // da fila em que a vista o pôs — dois numa fila dão metades, três dão
      // terços (o canvas: as despesas, o cashflow por imóvel e as rendas lado
      // a lado), e um sozinho atravessa a grelha em vez de deixar meia vazia
      var filhos = [].slice.call(n.children);
      var larg = filhos.length >= 3 ? 'terco' : filhos.length === 2 ? 'wide' : 'full';
      filhos.forEach(function (c) { push(c.outerHTML, larg); });
    } else if (n.classList.contains('grid')) {
      // A fila de indicadores é um bloco só: pertencem uns aos outros e
      // movem-se juntos. Por dentro reparte-se em duas ou quatro colunas,
      // conforme o espaço — é o que põe os quatro em linha em paisagem.
      push(n.outerHTML, 'full');
    } else {
      push(n.outerHTML, 'wide');
    }
    j++;
  }
  var seen = {};
  items.forEach(function (it) {
    if (seen[it.k]) it.k += '#' + (++seen[it.k]); else seen[it.k] = 1;
  });
  // dashOrder2: o conjunto de chaves mudou quando os indicadores passaram a
  // ser células próprias, e aplicar meia ordem antiga baralhava a vista
  var order = (db.settings || {}).dashOrder2 || [];
  items.forEach(function (it, ix) {
    var at = order.indexOf(it.k);
    it._r = at < 0 ? 1000 + ix : at;   // cartões novos ficam no fim, pela ordem de origem
  });
  items.sort(function (a, b) { return a._r - b._r; });

  return fixed + '<div class="cw-cont"><div class="cw-dash">' + items.map(function (it) {
    return '<div class="cw-blk' + (it.larg ? ' cw-' + it.larg : '') + '" data-k="' + esc(it.k) + '">' +
      it.h + '<span class="cw-h">' + ic('grip', 15) + '</span></div>';
  }).join('') + '</div></div>';
};

// grava em db.settings.dashOrder2 a ordem em que os blocos estão agora no DOM
// Devolve: nada — grava a lista de chaves nas definições (ou não faz nada sem blocos).
function saveDashOrder() {
  var keys = [].slice.call(document.querySelectorAll('#view .cw-blk')).map(function (x) { return x.getAttribute('data-k'); });
  if (!keys.length) return;
  db.settings.dashOrder2 = keys;
  save();
}

// esquece a ordem personalizada e volta à de origem, redesenhando a vista
// Devolve: nada — grava e redesenha a vista.
CW.resetDashOrder = function () {
  delete db.settings.dashOrder2;
  delete db.settings.dashOrder;   // limpa também a ordem do esquema antigo
  save(); render();
  toast('Ordem reposta.');
};

// insere no topo da vista a barra do modo de edição (repor ordem / concluir), sem duplicar
// Devolve: nada — insere a barra no DOM (ou não faz nada se já lá estiver).
function editBar() {
  var v = view();
  if (!v || document.getElementById('cwEditBar')) return;
  var el = document.createElement('div');
  el.id = 'cwEditBar';
  el.className = 'card';
  el.style.cssText = 'margin-bottom:12px;padding:11px 13px;display:flex;align-items:center;gap:11px;flex-wrap:wrap';
  el.innerHTML = '<span class="small u-fx-1 u-minw-140px">Arrasta os cartões para mudar a ordem.</span>' +
    '<button class="btn sm" data-toca="dados" data-click="CW.resetDashOrder()">Repor ordem</button>' +
    '<button class="btn sm primary" data-toca="modo" data-click="CW.exitEdit()">' + ic('check', 14) + ' Concluir</button>';
  var grid = v.querySelector('.cw-cont');
  v.insertBefore(el, grid || v.firstChild);
}

/* O nome e o título que o «Concluir» veste no botão do cabeçalho: ao despir,
   só sai o que ainda for isto. */
var HDR_CONCLUIR = { rotulo: 'Concluir a edição dos cartões', titulo: 'Terminar a edição dos cartões' };

/* Em modo de edição, o botão de filtros do cabeçalho passa a dizer
   «Concluir». Fora dele despe só o que vestiu: o nome e o título que ainda
   forem os do «Concluir» (HDR_CONCLUIR). Corre depois de cada render, e o
   botão já foi pintado por quem é dono dele nesse ecrã — o funil
   (vistas.js:pintarBotaoFiltros), a roda dentada das Projeções e da
   Avaliação (vistas.js:pintarRoda), que escreve o seu nome; repor aqui o
   título dos filtros e apagar o aria-label a cada render tirava à roda o
   nome que ela acabou de escrever.
   Recebe: nada.
   Devolve: nada — mexe no botão do cabeçalho já desenhado. */
function patchHdr() {
  var hb = document.getElementById('hdrFilt');
  if (!hb) return;
  if (CW.editMode && tab === 'dashboard') {
    hb.style.display = '';
    /* no telemóvel só o visto (o texto some por CSS): o cabeçalho de 375px não
       leva o título, o selo, o sino e «Concluir» — e a barra da edição, logo
       por baixo, tem o seu «Concluir» por extenso */
    hb.innerHTML = ic('check', 16) + '<span class="hdr-concluir"> Concluir</span>';
    hb.setAttribute('aria-label', HDR_CONCLUIR.rotulo);
    hb.classList.add('primary');
    // é o «Concluir», e não o botão dos filtros: não abre nem fecha painel nenhum
    hb.removeAttribute('aria-expanded');
    hb.title = HDR_CONCLUIR.titulo;
  } else {
    if (hb.title === HDR_CONCLUIR.titulo) hb.title = 'Filtros e parâmetros';
    // o nome volta a ser o do título
    if (hb.getAttribute('aria-label') === HDR_CONCLUIR.rotulo) hb.removeAttribute('aria-label');
  }
}

// Entra no modo de edição dos cartões — pelo botão «Personalizar a Visão geral»
// (web/app/painel-geral.js). O toque longo não entra: na app inteira ele só
// seleciona vários, onde há seleção (cloud/selecao-listas.js). Já em edição,
// o arrasto começa ao primeiro toque num cartão (o pointerdown, mais abaixo).
// Devolve: nada — ativa o modo de edição na visão geral.
CW.enterEdit = function () {
  if (tab !== 'dashboard' || CW.editMode) return;
  CW.editMode = true;
  var v = view();
  if (v) v.classList.add('cw-edit');
  editBar(); patchHdr();
};

// sai do modo de edição: solta o arrasto, re-renderiza e avisa com um toast (salvo silent)
// Recebe: silent (opcional) — verdadeiro para sair sem mostrar o toast.
// Devolve: nada — redesenha a vista.
CW.exitEdit = function (silent) {
  if (!CW.editMode) return;
  endDrag();
  CW.editMode = false;
  var v = view();
  if (v) v.classList.remove('cw-edit');
  var b = document.getElementById('cwEditBar');
  if (b) b.remove();
  render();   // devolve o botão de filtros ao cabeçalho
  if (!silent) toast('Ordem guardada.');
};

// o botão do cabeçalho fecha o modo de edição em vez de abrir os filtros
var _hdrFiltToggle = hdrFiltToggle;
hdrFiltToggle = function () {
  if (CW.editMode && tab === 'dashboard') return CW.exitEdit();
  _hdrFiltToggle();
};

var drag = null, lastY = 0, lastX = 0;

// começa a arrastar um bloco: marca-o, trava a seleção de texto e liga o scroll automático
// Recebe: el — o elemento .cw-blk a arrastar; clientY — a posição vertical do dedo
// em píxeis do ecrã; clientX (opcional) — a horizontal (sem ela usa a última conhecida).
// Devolve: nada — prepara o estado do arrasto (nada acontece se já houver um em curso).
function startDrag(el, clientY, clientX) {
  if (!el || drag) return;
  drag = { el: el, cont: el.parentNode, startY: clientY, startX: clientX == null ? lastX : clientX };
  el.classList.add('cw-drag');
  document.body.style.userSelect = 'none';
  comecarAuto();
}

// os blocos da grelha onde decorre o arrasto (irmãos do que vai na mão)
// Devolve: array de elementos DOM — os .cw-blk da grelha do arrasto em curso.
function blocks() {
  return [].slice.call(drag.cont.children).filter(function (x) { return x.classList.contains('cw-blk'); });
}

// troca só quando o centro do cartão segurado entra no espaço do outro
// (ou seja, quando está maioritariamente já na nova posição)
// Recebe: target — o bloco (elemento DOM) com que se troca; cx, cy — a posição
// atual do dedo em píxeis do ecrã.
// Devolve: nada — move o cartão no DOM e reacerta o deslocamento para o manter no dedo.
function shuffle(target, cx, cy) {
  var vr = drag.el.getBoundingClientRect();
  var after = !!(drag.el.compareDocumentPosition(target) & Node.DOCUMENT_POSITION_FOLLOWING);
  if (after) drag.cont.insertBefore(drag.el, target.nextElementSibling);
  else drag.cont.insertBefore(drag.el, target);
  drag.el.style.transform = '';
  var nr = drag.el.getBoundingClientRect();
  var offY = vr.top - nr.top, offX = vr.left - nr.left;
  drag.el.style.transform = 'translate(' + offX + 'px,' + offY + 'px)';
  drag.startY = cy - offY;   // o cartão continua colado ao dedo
  drag.startX = cx - offX;
  drag.ultimo = target;      // não se troca outra vez com este sem sair de cima dele
}

// desenha o cartão onde o dedo está e, se ele já cobre o espaço de outro,
// troca-os. Chamada pelo movimento do dedo e pelo scroll automático, porque
// com o dedo parado na margem não chega nenhum pointermove.
// 'm' encolhe o rectangulo por dentro: para trocar e preciso entrar mesmo,
// nao basta roçar a borda. Sem isso, um dedo a hesitar em cima da fronteira
// trocava os cartoes dezenas de vezes por segundo.
var cobre = function (r, x, y, m) {
  var dx = (m || 0) * r.width, dy = (m || 0) * r.height;
  return x >= r.left + dx && x <= r.right - dx && y >= r.top + dy && y <= r.bottom - dy;
};
var ENTRADA = 0.18;   // quanto e preciso entrar para a troca contar

// Põe o cartão debaixo do dedo e, quando o centro dele entra a sério no espaço
// de outro bloco (ver cobre/ENTRADA acima), troca-os. Também solta o bloqueio
// anti-oscilação assim que o centro sai de cima do último bloco trocado.
// Recebe: cx, cy — a posição do dedo em píxeis do ecrã (clientX/clientY).
// Devolve: nada — atualiza a posição do cartão e troca blocos quando é caso disso.
function dragTo(cx, cy) {
  if (!drag) return;
  drag.el.style.transform = 'translate(' + (cx - drag.startX) + 'px,' + (cy - drag.startY) + 'px)';
  var r = drag.el.getBoundingClientRect(), mx = r.left + r.width / 2, my = r.top + r.height / 2;

  // solta o bloqueio assim que o centro sai de cima de quem acabámos de trocar
  if (drag.ultimo && !cobre(drag.ultimo.getBoundingClientRect(), mx, my)) drag.ultimo = null;

  var list = blocks();
  for (var i = 0; i < list.length; i++) {
    var t = list[i];
    if (t === drag.el || t === drag.ultimo) continue;
    if (cobre(t.getBoundingClientRect(), mx, my, ENTRADA)) return shuffle(t, cx, cy);
  }
}

/* Scroll enquanto se arrasta.
   Num telemóvel a vista geral não cabe no ecrã, e sem isto não havia como
   levar um cartão do fundo para o topo: o dedo chegava à margem e parava.
   Perto das margens a página anda sozinha, tanto mais depressa quanto mais
   perto se está, e o cartão desloca-se com ela — daí o acerto do startY, sem
   o qual o cartão descolava do dedo a cada pixel de scroll. */
var MARGEM = 90, VEL_MAX = 18, auto = 0;

// Um passo do scroll automático: perto das margens a página desliza (tanto mais
// depressa quanto mais perto) e o arrasto é reavaliado para o cartão seguir o dedo.
// Devolve: nada — faz a página andar (e, sem arrasto em curso, desliga o temporizador).
function passoAuto() {
  if (!drag) return pararAuto();
  var h = window.innerHeight, d = 0;
  if (lastY < MARGEM) d = -VEL_MAX * (1 - lastY / MARGEM);
  else if (lastY > h - MARGEM) d = VEL_MAX * (1 - (h - lastY) / MARGEM);
  if (!d) return;
  var antes = window.scrollY;
  window.scrollBy(0, d);
  var andou = window.scrollY - antes;   // no topo ou no fundo, não anda nada
  if (andou) { drag.startY -= andou; dragTo(lastX, lastY); }
}

// Um temporizador e não requestAnimationFrame: o cartão tem de continuar a
// andar com o dedo parado na margem, e um rAF que não dispare (aba sem pintar)
// deixaria o arrasto preso sem dar sinal.
// Devolve: nada — liga o temporizador do scroll automático, se ainda não estiver ligado.
function comecarAuto() { if (!auto) auto = setInterval(passoAuto, 16); }
// desliga o temporizador do scroll automático
// Devolve: nada — limpa o temporizador, se estiver ligado.
function pararAuto() { if (auto) { clearInterval(auto); auto = 0; } }

document.addEventListener('pointermove', function (e) {
  lastY = e.clientY; lastX = e.clientX;
  if (!drag) return;
  e.preventDefault();
  dragTo(e.clientX, e.clientY);
}, { passive: false, capture: true });

// já em modo de edição, o arrasto começa ao primeiro toque (sem esperar)
document.addEventListener('pointerdown', function (e) {
  lastY = e.clientY; lastX = e.clientX;
  if (!CW.editMode || tab !== 'dashboard') return;
  var blk = e.target && e.target.closest ? e.target.closest('.cw-blk') : null;
  if (blk) startDrag(blk, e.clientY, e.clientX);
}, true);

// larga o cartão: para o scroll automático, limpa o estado visual e grava a ordem nova
// Devolve: nada — limpa o estado do arrasto e grava a ordem nas definições.
function endDrag() {
  if (!drag) return;
  pararAuto();
  drag.el.classList.remove('cw-drag');
  drag.el.style.transform = '';
  drag = null;
  document.body.style.userSelect = '';
  saveDashOrder();
}
['pointerup', 'pointercancel'].forEach(function (t) {
  document.addEventListener(t, function () { endDrag(); }, true);
});

/* A folha da grelha (.cw-dash, .cw-blk, .cw-cont, o modo de edição) era feita
   aqui, num elemento de folha criado por JavaScript e pendurado na cabeça do
   documento. Isso é CSS em linha, que a CSP sem 'unsafe-inline' recusa tal
   como recusa um atributo de estilo, por isso as regras passaram para o
   web/estilos.css, na secção «g08-painel» das classes dos módulos — tal e
   qual, pela mesma ordem e com os mesmos comentários. Nenhum nome .cw-…
   aparece noutra regra da folha, e o «.cw-dash .grid» continua a ganhar ao
   «.grid» por especificidade. */
