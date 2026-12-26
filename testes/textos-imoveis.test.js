// Os imóveis, lidos por quem os gere: partilhar começa no próprio imóvel, e
// só a quem o pode partilhar; as frases das quotas, das contagens e da
// transferência dizem o que fazer; uma hipoteca por guardar não tem o
// caixote; um banco que a app não conhece não torna um documento suspeito; e
// as despesas fixas têm entrada própria na ficha, com os mesmos planeados do
// formulário inteiro.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { carregarTudo, repor } from './arnes.js';
import { validar } from '../worker/src/lib/fine.js';
import { janelasFalsas, menuDe } from './lib/dom.js';

const app = carregarTudo();
afterEach(() => repor(app));

// o que se lê de um HTML, sem etiquetas
const texto = (h) => String(h).replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

/* O estado do servidor, por papel: a Sozinha (H1) e a Meias (H2, com o
   Bruno) são minhas; a do Rui (H3) partilhou-a ele comigo; na da Ana (H4)
   colaboro com um cargo que edita a ficha. Estou ligado ao Bruno e ao Zé, e
   convidei a Eva, que ainda não aceitou. */
const ESTADO = () => ({
  me: { id: 'EU' },
  houses: [
    { id: 'H1', ownerId: 'EU', ownerName: 'Eu', mine: true, participants: ['EU'], updatedAt: 1, data: { id: 'H1', name: 'Sozinha' } },
    { id: 'H2', ownerId: 'EU', ownerName: 'Eu', mine: true, participants: ['EU', 'BRUNO'], updatedAt: 1,
      data: { id: 'H2', name: 'Meias', ownerShares: { EU: 60, BRUNO: 40 }, comproprietariosFora: [] } },
    { id: 'H3', ownerId: 'RUI', ownerName: 'Rui', mine: false, participants: ['RUI', 'EU'], updatedAt: 1, data: { id: 'H3', name: 'Do Rui' } },
    { id: 'H4', ownerId: 'ANA', ownerName: 'Ana', mine: false, participants: ['ANA'], updatedAt: 1,
      collab: { roleId: 'R1', roleName: 'Gestor', perms: ['house.edit', 'tx.view'] }, data: { id: 'H4', name: 'Da Ana' } },
  ],
  records: [], userRecords: [], profiles: [{ userId: 'BRUNO', name: 'Bruno', data: null }, { userId: 'RUI', name: 'Rui', data: null }],
  connections: [
    { id: 'L1', status: 'accepted', peer: { id: 'BRUNO', name: 'Bruno' }, myShares: ['H2'], peerShares: [] },
    { id: 'L2', status: 'accepted', peer: { id: 'ZE', name: 'Zé' }, myShares: [], peerShares: [] },
    { id: 'L3', status: 'pending', incoming: false, peer: { id: 'EVA', name: 'Eva' }, myShares: [], peerShares: [] },
  ],
  roles: [], collaborators: [], invites: [], people: [], proposals: [],
  shareLink: null, shareRequests: { incoming: [], outgoing: [] }, sharedGroupRequests: { incoming: [], outgoing: [] }, sharedGroups: [],
  departures: [], transfers: { incoming: [], outgoing: [] },
});

/* Entra na conta com o estado de cima.
   Recebe: mexe (opcional) — muda o estado antes de entrar.
   Devolve: as janelas que se abrem (janelasFalsas). */
function entrar(mexe) {
  const st = ESTADO();
  if (mexe) mexe(st);
  app.CW.user = { id: 'EU', name: 'Eu', email: 'eu@exemplo.pt' };
  app.CW._pulled = true;
  app.db = app.rebuildDb(st);
  app.CW.state = st;
  app.modalStack.length = 0;
  return janelasFalsas(app, 'render', 'save', 'buildNav');
}

describe('KAN-383: partilhar começa no imóvel', () => {
  const rotulos = (id) => [...app.imvMenuDaFicha(id)].map((x) => x.label);

  test('a quem criou o imóvel: no ⋯, no toque longo, no cartão das quotas e na ficha, sozinho ou já partilhado', () => {
    entrar();
    for (const id of ['H1', 'H2']) {
      assert.equal(rotulos(id)[0], 'Partilhar', id);
      assert.ok(menuDe(app, 'lpImovel', ['prop', id]).includes('Partilhar'), id);
      const h = app.propFicha(id);
      assert.match(h, new RegExp(`data-click="imvPartilhar\\('${id}'\\)">[\\s\\S]*? Partilhar</button>`), id);
    }
    assert.match(texto(app.propFicha('H2')), /Mudar as quotas Partilhar/, 'o partilhado continua a ter «Mudar as quotas»');
  });

  test('a quem recebeu o imóvel de outro dono: não há «Partilhar», nem a frase no formulário', () => {
    entrar();
    assert.equal(app.souDono('H3'), true);
    assert.ok(!rotulos('H3').includes('Partilhar'));
    assert.ok(!menuDe(app, 'lpImovel', ['prop', 'H3']).includes('Partilhar'));
    assert.doesNotMatch(app.propFicha('H3'), /imvPartilhar/);
    assert.equal(app.imvFrasePartilhar(app.prop('H3')), '');
  });

  test('a um colaborador: nunca, mesmo com um cargo que edita a ficha', () => {
    entrar();
    assert.equal(app.pode('H4', 'house.edit'), true);
    assert.equal(app.souDono('H4'), false);
    assert.ok(!rotulos('H4').includes('Partilhar'));
    assert.ok(!menuDe(app, 'lpImovel', ['prop', 'H4']).includes('Partilhar'));
    assert.doesNotMatch(app.propFicha('H4'), /imvPartilhar/);
    assert.equal(app.imvFrasePartilhar(app.prop('H4')), '');
    const avisos = [], abertas = janelasFalsas(app);
    app.toast = (m) => avisos.push(m);
    app.imvPartilhar('H4');
    app.imvPartilharCom('L2', 'H4');
    assert.deepEqual(avisos, Array(2).fill('Só quem criou o imóvel o pode partilhar.'));
    assert.equal(abertas.length, 0);
  });

  test('sem sessão, ou sem o serviço da partilha nesta conta, não há «Partilhar»', () => {
    entrar();
    app.servicoLigado = (s) => s !== 'colaboradores';
    assert.ok(!rotulos('H1').includes('Partilhar'));
    assert.equal(app.imvFrasePartilhar(app.prop('H1')), '');
    repor(app);
    app.CW.user = null; app.CW.state = null; app.CW.cargos = null;
    app.db.properties = [app.normProp({ id: 'X', name: 'Local' })];
    assert.ok(!rotulos('X').includes('Partilhar'));
    assert.equal(app.imvFrasePartilhar(app.prop('X')), '');
  });

  test('a janela mostra as contas ligadas, o convite à espera e o código; não leva a ligação de partilha', () => {
    const abertas = entrar();
    app.imvPartilhar('H2');
    assert.equal(abertas[0].t, 'Partilhar «Meias»');
    const lido = texto(abertas[0].b);
    assert.match(lido, /Bruno Já partilhas este imóvel/);
    assert.match(lido, /Zé Ainda não partilhas este imóvel/);
    assert.match(lido, /Eva À espera que aceite o convite\./);
    assert.match(lido, /O teu código de partilha EU/);
    assert.match(abertas[0].b, /id="cw_peer_casa"/);
    assert.match(abertas[0].b, /data-click="CW\.addConn\('cw_peer_casa'\)"/);
    assert.doesNotMatch(lido, /ligação de partilha/);
  });

  test('sem contas ligadas, diz o primeiro passo', () => {
    const abertas = entrar((st) => { st.connections = []; });
    app.imvPartilhar('H1');
    assert.match(texto(abertas[0].b), /^Primeiro liga a tua conta à da outra pessoa, com o código de partilha\. Quando o convite for aceite, volta aqui/);
  });

  test('a janela só se repinta quando as ligações mudam: o código a meio não se apaga', () => {
    entrar();
    let f = null;
    app.abrirFicha = (o) => { f = o; o.corpo(); return {}; };
    app.imvPartilhar('H1');
    assert.equal(f.corpo(), '', 'nada mudou: fica como está');
    app.CW.state.connections[2].status = 'accepted';
    assert.match(texto(f.corpo()), /Eva Ainda não partilhas este imóvel/);
    assert.equal(f.corpo(), '');
  });

  test('escolher a pessoa abre as casas partilhadas com este imóvel marcado, e não desmarca um que já lá estava', () => {
    entrar();
    const passos = [], caixa = { checked: false };
    app.document.getElementById = (id) => (id === 'cw_sh_H1' ? caixa : null);
    app.closeModal = () => passos.push('fecha');
    app.CW.sharesModal = (l) => passos.push('casas ' + l);
    app.CW.shareCasaMudou = (h) => passos.push('marca ' + h);
    app.imvPartilharCom('L2', 'H1');
    assert.deepEqual(passos, ['fecha', 'casas L2', 'marca H1']);
    assert.equal(caixa.checked, true);
    app.imvPartilharCom('L1', 'H1');
    assert.deepEqual(passos.slice(3), ['fecha', 'casas L1'], 'já marcado: não se mexe');
  });

  test('no formulário, a frase é uma ligação num guardado, e diz onde se partilha num novo', () => {
    entrar();
    const guardado = app.imvFrasePartilhar(app.prop('H1'));
    assert.equal(texto(guardado), 'Para outra conta o ver e gerir contigo, partilha este imóvel .');
    assert.match(guardado, /<a href="#"[^>]*data-click="event\.preventDefault\(\);imvPartilhar\('H1'\)"/);
    const novo = app.imvFrasePartilhar({ id: 'NOVO', name: '' });
    assert.equal(texto(novo), 'Para outra conta o ver e gerir contigo, guarda-o e toca em «Partilhar», na ficha do imóvel.');
    assert.doesNotMatch(novo, /<a /);
  });
});

describe('KAN-321: as quotas dizem o que escrever, com a mesma palavra', () => {
  test('a soma que falta diz quanto somam, sem espaço antes do %', () => {
    assert.equal(app.imvAcertarQuotas({ a: 60, b: 30 }).erro, 'As quotas somam 90%, e têm de somar 100%.');
    assert.equal(app.imvQuotasEntreContas({ a: 25, b: 25 }, 33.33).erro, 'As quotas somam 83,33%, e têm de somar 100%.');
    assert.match(app.imvFraseQuotasSoma(80), /^As quotas somam 80%, e têm de somar 100%\. Se o resto é de alguém sem conta na app/);
  });

  test('um valor que não serve pede a quota, em vez de dizer que é inválido', () => {
    const pede = 'Escreve uma quota entre 0 e 100 para cada dono.';
    assert.equal(app.imvAcertarQuotas({ a: -1, b: 101 }).erro, pede);
    assert.equal(app.imvQuotasEntreContas({ a: 'x' }, 0).erro, pede);
  });

  test('o formulário fala de quotas: o título e a frase por baixo', () => {
    app.db.owners = [{ id: 'A', name: 'Ana Lima' }, { id: 'B', name: 'Bruno Reis' }];
    app.pForm = app.normProp({ id: 'N', name: 'N', ownerIds: ['A', 'B'] });
    assert.match(app.donosSect(), /<h3>Proprietários e quotas<\/h3>/);
    const donos = app.db.owners;
    assert.match(app.shareHint(donos, false, 0), /Escreve a quota de cada um para uma divisão diferente\./);
    assert.match(app.shareHint([], false, 0), /dividem-se pela quota de cada um\.$/);
    app.pForm.ownerShares = { A: 60, B: 40 };
    assert.match(app.shareHint(donos, true, 100), /^As quotas somam 100%\. /);
    app.pForm.ownerShares = { A: 60 };
    assert.match(app.shareHint(donos, true, 60), /^Quem não tem quota escrita fica com o restante\. /);
  });
});

describe('KAN-325: apagar uma hipoteca conta as prestações no singular e no plural', () => {
  /* A pergunta de apagar a hipoteca L1 com n prestações registadas.
     Recebe: funcao — 'delLoan' (o formulário do imóvel) ou 'delMort' (os Créditos); n — quantas.
     Devolve: o texto da pergunta. */
  function pergunta(funcao, n) {
    app.db.properties = [app.normProp({ id: 'P', name: 'T2', loans: [{ id: 'L1', name: 'Aquisição', outstanding: 1000 }] })];
    app.db.transactions = Array.from({ length: n }, (_, i) => app.normTx({ id: 't' + i, kind: 'loan', amount: 10, propertyId: 'P', loanId: 'L1', date: '2026-01-05' }));
    app.pForm = app.normProp(JSON.parse(JSON.stringify(app.prop('P'))));
    app.collectProp = () => {};
    let dito = '';
    app.confirmModal = (t, h) => { dito = texto(h); };
    app[funcao]('L1');
    return dito;
  }

  test('no formulário do imóvel', () => {
    assert.equal(pergunta('delLoan', 1), 'Há 1 prestação registada em “Aquisição”. O movimento fica, mas deixa de estar ligado a esta hipoteca.');
    assert.equal(pergunta('delLoan', 3), 'Há 3 prestações registadas em “Aquisição”. Os movimentos ficam, mas deixam de estar ligados a esta hipoteca.');
  });

  test('nos Créditos', () => {
    assert.equal(pergunta('delMort', 0), 'Apagar “Aquisição”?');
    assert.equal(pergunta('delMort', 1), 'Apagar “Aquisição”? 1 prestação fica sem hipoteca associada.');
    assert.equal(pergunta('delMort', 2), 'Apagar “Aquisição”? 2 prestações ficam sem hipoteca associada.');
  });
});

describe('KAN-320: «N.º», com o ponto', () => {
  test('a ordenação dos inquilinos e a dos proprietários', () => {
    const fonte = readFileSync(new URL('../web/app/lista-pessoas.js', import.meta.url), 'utf8');
    assert.match(fonte, /label:'N\.º de contratos'/);
    assert.match(fonte, /label:'N\.º de imóveis'/);
    for (const f of ['imovel', 'lista-imoveis', 'lista-pessoas', 'creditos', 'fine'])
      assert.doesNotMatch(readFileSync(new URL(`../web/app/${f}.js`, import.meta.url), 'utf8'), /\b[Nn]º/, f);
  });
});

describe('KAN-318: transferir o controlo, em frases inteiras', () => {
  test('diz quem gere e quem pode apagar, e o que muda quando todos aceitam', () => {
    entrar((st) => { st.houses.push({ id: 'H5', ownerId: 'EU', ownerName: 'Eu', mine: true, participants: ['EU', 'BRUNO', 'RUI'], updatedAt: 1, data: { id: 'H5', name: 'Loja' } }); });
    app.imvTransferir('H2');
    assert.match(app.imvTrfFrase(), /<b>Bruno<\/b> passa a gerir as partilhas e os colaboradores, e é quem pode apagar o imóvel\./);
    app.modalStack.length = 0;
    app.imvTransferir(['H2', 'H5']);
    const f = app.imvTrfFrase();
    assert.match(f, /e é quem pode apagar os imóveis\./);
    assert.match(f, /O controlo de cada imóvel muda quando todos os comproprietários dele aceitarem/);
    assert.doesNotMatch(f, /o apagar|Cada imóvel passa/);
  });
});

describe('KAN-262: uma hipoteca por guardar não tem o caixote vermelho', () => {
  /* Um imóvel com a hipoteca L1 guardada, e no formulário (pForm) mais uma, a
     L2, ainda por guardar.
     Devolve: nada. */
  function casa() {
    app.db.properties = [app.normProp({ id: 'P', name: 'T2', loans: [{ id: 'L1', name: 'Aquisição', outstanding: 1000 }] })];
    app.pForm = app.normProp(JSON.parse(JSON.stringify(app.prop('P'))));
    app.pForm.loans.push(app.normLoan({ id: 'L2', name: 'Obras' }));
    app.collectProp = () => {};
    app.repaintProp = () => {};
  }
  const caixote = /class="btn sm danger so-icone" aria-label="Apagar a hipoteca"/;

  test('na janela «Nova hipoteca» não há botão nenhum ao lado do título; na guardada, o caixote', () => {
    casa();
    assert.doesNotMatch(app.mortBody('L2'), /delLoan/);
    assert.match(app.mortBody('L1'), caixote);
  });

  test('no formulário do imóvel, a nova tem o «Remover» neutro, que a tira logo e deixa o resto', () => {
    casa();
    const nova = app.loanSect(app.pForm.loans[1], 1);
    assert.doesNotMatch(nova, /danger|data-risco/);
    assert.match(nova, /class="btn ghost so-icone" aria-label="Remover Obras" data-toca="rascunho" data-click="delLoan\('L2'\)"/);
    let perguntas = 0;
    app.confirmModal = () => { perguntas++; };
    app.delLoan('L2');
    assert.equal(perguntas, 0);
    assert.deepEqual([...app.pForm.loans].map((l) => l.id), ['L1']);
    app.delLoan('L1');
    assert.equal(perguntas, 1, 'a guardada pergunta primeiro');
    assert.equal(app.pForm.loans.length, 1);
  });

  test('num imóvel novo, nenhuma hipoteca tem o caixote', () => {
    app.pForm = app.normProp({ id: 'NOVO', loans: [{ id: 'L3' }] });
    assert.doesNotMatch(app.loanSect(app.pForm.loans[0], 0), caixote);
  });
});

describe('KAN-264: um banco que a app não conhece não torna o documento suspeito', () => {
  /* O que o servidor devolve de um documento e o que a janela da hipoteca diz.
     Recebe: bruto — o que o modelo leu.
     Devolve: {ignorados, lido} — os recusados pelo servidor e o texto da janela. */
  function ler(bruto) {
    const r = validar(bruto);
    app.CW.user = { id: 'EU' };
    app.db.properties = [app.normProp({ id: 'P', name: 'T2', loans: [{ id: 'L1' }] })];
    app.pForm = app.normProp(JSON.parse(JSON.stringify(app.prop('P'))));
    const l = app.pForm.loans[0];
    app.fineAplicar(l, r.campos, app.fineDe('L1'), r.ignorados, r.produtos, r.prestacaoComProdutos);
    return { ignorados: r.ignorados, lido: texto(app.fineMiolo(l)) };
  }
  const CERTO = { banco: 'Banco Pequeno de Teste', montante: 150000, prazo_meses: 360, tipo_taxa: 'fixa', taxa_fixa: 3.5 };

  test('o banco desconhecido fica só em «Ficou por ler», e o resto entra', () => {
    const r = ler(CERTO);
    assert.deepEqual(r.ignorados, ['bank']);
    assert.match(r.lido, /Ficou por ler: o banco/);
    assert.doesNotMatch(r.lido, /não fazem sentido|de confiança/);
    assert.equal(app.pForm.loans[0].capitalInicio, 150000);
  });

  test('os valores fora de gama continuam a avisar, com ou sem um banco desconhecido, e sem o citar', () => {
    const r = ler(Object.assign({}, CERTO, { montante: 99999999, prazo_meses: 9999 }));
    assert.match(r.lido, /O documento traz valores que não fazem sentido num crédito \(o capital e o prazo\)\. Pode não ser de confiança: confirma cada campo/);
    const b = ler(Object.assign({}, CERTO, { banco: 'BPI', montante: 99999999 }));
    assert.match(b.lido, /não fazem sentido num crédito \(o capital\)/);
  });
});
