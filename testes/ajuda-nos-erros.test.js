// O aviso de uma coisa que a pessoa quis fazer e não conseguiu leva «Pedir
// ajuda»: abre a pergunta frequente que responde a esse erro, ou o pedido já
// escrito, com o contexto técnico e sem dados de ninguém. O que estava por
// baixo fica como estava. Os avisos de um campo por preencher, os que já têm
// outro botão e os que saem onde a Ajuda não abre ficam como eram.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { carregarTudo, carregarApp, limpar, repor } from './arnes.js';
import { janelasFalsas } from './lib/dom.js';
import { ambiente, conta, pedir, resp } from './lib/api.js';

const HOJE = '2026-12-31';
const app = carregarTudo({ hoje: HOJE });
afterEach(() => repor(app));
const semNuvem = carregarApp({ hoje: HOJE });
afterEach(() => repor(semNuvem));

const PORTOES = ['cwTerms', 'cwLegal', 'cwEmail', 'cwDoc', 'cwRepor', 'cwUpd', 'cwUpd2'];
const el = (id) => app.document.getElementById(id);
const esperar = () => new Promise((r) => setImmediate(r));
const lido = (html) => String(html).replace(/<[^>]*>/g, ' ').replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();

/* Uma conta com sessão e a app à vista: nenhum portão, nenhum ecrã de
   entrada, o imóvel «T2 Arroios» comprado a 1 de março de 2026 com uma
   hipoteca de 60 000 €, e um inquilino. Os avisos ficam em `avisos`, as
   janelas em `abertas`, e o que se manda ao servidor em `enviados`.
   Recebe: portao (opcional) — o id de um portão que está no ecrã.
   Devolve: {avisos, abertas, enviados}. */
function comSessao(portao) {
  repor(app); limpar(app);
  app.definirServicosDesligados([]);
  app.modalStack.length = 0;
  const de = app.document.getElementById;
  app.document.getElementById = (id) => (PORTOES.includes(id) && id !== portao ? null : de(id));
  app.navigator.onLine = true;
  Object.assign(app.CW, { user: { id: 'eu', name: 'Rita Moura', email: 'rita@exemplo.pt' }, cargos: {}, trancado: false,
    state: {}, tickets: [], _pulled: true, _ajErro: null, _tkErro: null, _ajEnviados: {} });
  app.authEl = null;
  app.db.owners = [app.normPerson({ id: 'eu', name: 'Rita Moura' })];
  app.db.tenants = [app.normPerson({ id: 'I1', name: 'Duarte Pinho', nif: '245678901' })];
  app.db.properties = [app.normProp({ id: 'P1', name: 'T2 Arroios', ownerIds: ['eu'], use: 'investimento', purchaseDate: '2026-03-01',
    loans: [{ id: 'L1', name: 'Crédito da Caixa', outstanding: 60000, initial: 60000, principal: 60000, start: '2026-03-01' }] })];
  const abertas = janelasFalsas(app, 'render', 'buildNav', 'save');
  const avisos = [], enviados = [];
  app.toast = (m, op) => { avisos.push({ m, op: op || null }); };
  app.falhaCampo = (id, m) => { avisos.push({ m, op: null }); };
  app.api = (metodo, rota, corpo) => {
    enviados.push({ metodo, rota, corpo });
    return Promise.resolve(metodo === 'POST' ? { id: 'K1' } : { tickets: [] });
  };
  return { avisos, abertas, enviados };
}
/* O botão de um aviso, ou null. Recebe: a — o aviso apanhado. */
const botao = (a) => (a && a.op ? a.op.rotulo || null : null);
/* Os campos do pedido como a janela os abriu, postos no DOM do teste, onde o
   Enviar os lê. Recebe: html — o corpo da janela. Devolve: {assunto, texto}. */
function camposDoPedido(html) {
  const limpo = (s) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  const assunto = limpo(/<input id="tk_s"[^>]*? value="([^"]*)"/.exec(html)[1]);
  const texto = limpo(/<textarea id="tk_b"[^>]*>([\s\S]*?)<\/textarea>/.exec(html)[1]);
  el('tk_s').value = assunto; el('tk_b').value = texto;
  return { assunto, texto };
}

describe('KAN-303: o aviso de uma falha abre a resposta ou o pedido já escrito', () => {
  test('um erro com pergunta frequente abre-a já aberta, por cima, e o pedido fica a um toque', () => {
    const { avisos, abertas } = comSessao();
    app.avisoComAjuda('Não havia imóveis nesta data.', 'mov-sem-imoveis');
    assert.equal(avisos.length, 1);
    assert.equal(avisos[0].m, 'Não havia imóveis nesta data.', 'a frase não muda');
    assert.equal(botao(avisos[0]), 'Pedir ajuda');
    assert.ok(avisos[0].op.ms >= 10000, 'fica o tempo de o ler e de tocar no botão');
    avisos[0].op.fn();
    assert.equal(abertas.length, 1);
    assert.equal(abertas[0].t, 'Perguntas frequentes');
    const texto = lido(abertas[0].b);
    assert.ok(texto.startsWith('Porque não consigo registar um movimento de vários imóveis?'), texto);
    assert.match(texto, /confirma a data do movimento e a data de compra/);
    assert.match(abertas[0].f, />Enviar um pedido</);
  });

  test('um erro sem pergunta abre o pedido com o tipo «Problema», o assunto e a descrição na voz da pessoa', async () => {
    const { avisos, abertas, enviados } = comSessao();
    app.tab = 'transactions';
    app.modalStack.push({ el: { querySelector: () => null }, title: 'Novo movimento' });
    app.avisoComAjuda('Só faltam 60 000,00 € pagar nesta hipoteca — não podes amortizar mais do que isso.', 'mov-amortizar');
    avisos[0].op.fn();
    assert.equal(abertas[0].t, 'Novo pedido');
    assert.match(abertas[0].b, /role="radio" aria-checked="true" data-tk="problema"/);
    const { assunto, texto } = camposDoPedido(abertas[0].b);
    assert.equal(assunto, 'Não foi possível registar uma amortização');
    assert.equal(texto, 'Tentei registar uma amortização e a app disse «Só faltam 60 000,00 € pagar nesta hipoteca — não podes amortizar mais do que isso».');
    assert.match(lido(abertas[0].b), /Com o pedido vão a versão da app, o browser que usas e o erro: o aviso, o ecrã onde estavas e o código, sem nomes nem valores\./, 'a pessoa vê o que segue antes de enviar');
    el('tk_b').value = texto + ' Queria pagar tudo.';
    app.CW.sendTicket();
    assert.equal(enviados[0].metodo + ' ' + enviados[0].rota, 'POST /api/tickets');
    const c = enviados[0].corpo;
    assert.equal(c.kind, 'problema');
    assert.equal(c.subject, assunto);
    assert.ok(c.body.endsWith('Queria pagar tudo.'), 'o texto muda-se');
    for (const parte of ['v' + app.VERSAO + ' · ', 'erro mov-amortizar', 'ecrã ', 'janela Novo movimento', 'aviso: Só faltam # € pagar nesta hipoteca'])
      assert.ok(c.context.includes(parte), parte + ' em: ' + c.context);
    await esperar();
    assert.equal(app.modalStack.length, 1, 'fechou só o pedido');
    assert.equal(app.modalStack[0].title, 'Novo movimento', 'e o formulário está lá');
    assert.match(avisos[avisos.length - 1].m, /^Enviado\. A resposta chega por email e a Definições → Ajuda e sugestões\.$/);
  });

  test('uma frase que já traz aspas segue a dois pontos, sem aspas dentro de aspas', () => {
    const { avisos, abertas } = comSessao();
    app.avisoComAjuda('«obra.pdf» não se abre neste aparelho.', 'anexo-abrir');
    avisos[0].op.fn();
    assert.equal(camposDoPedido(abertas[0].b).texto, 'Tentei abrir um anexo e a app disse: «obra.pdf» não se abre neste aparelho.');
  });

  test('o código e a mensagem do servidor vão no contexto', () => {
    const { avisos } = comSessao();
    app.avisoComAjuda('Não foi possível guardar o cargo.', 'cargo-guardar', { erro: Object.assign(new Error('O cargo «Limpezas» já tem 3 pessoas.'), { status: 409, erro: 'cargo_em_uso' }) });
    avisos[0].op.fn();
    const c = app.CW._tkErro.contexto;
    assert.match(c, /HTTP 409 cargo_em_uso/);
    assert.match(c, /servidor: O cargo … já tem # pessoas\./);
  });

  test('o contexto não leva nomes, valores, emails, datas nem o NIF de ninguém', () => {
    const { avisos } = comSessao();
    const frase = 'Não foi possível guardar «Renda de abril» de Duarte Pinho em T2 Arroios: 1 250,50 € a 03/04/2026, NIF 245678901, rita@exemplo.pt. O Duarte e a Rita já a têm no Crédito da Caixa.';
    app.modalStack.push({ el: { querySelector: () => null }, title: 'T2 Arroios', ficha: true });
    app.avisoComAjuda(frase, 'envio-recusado', { erro: Object.assign(new Error(frase + ' (servidor)'), { status: 422 }) });
    avisos[0].op.fn();
    const c = app.CW._tkErro.contexto;
    assert.match(c, /janela ficha/, 'de uma ficha não vai o título, que é o nome do registo');
    for (const dado of ['Renda de abril', 'Duarte', 'Pinho', 'Arroios', 'Rita', 'rita@', '250', '2026', '245678901', 'Caixa'])
      assert.ok(!c.includes(dado), dado + ' em: ' + c);
    assert.match(c, /Não foi possível guardar … de … em …/, 'a frase continua a ler-se');
  });

  test('um nome curto só sai quando é a palavra inteira', () => {
    comSessao();
    app.db.owners.push(app.normPerson({ id: 'X', name: 'Ana Reis' }));
    assert.equal(app.ajSemDados('A Ana e a Anabela têm uma análise.'), 'A … e a Anabela têm uma análise.');
  });

  test('o contexto inteiro cabe no que o servidor guarda, e o erro vem antes do browser', async () => {
    const { avisos, abertas, enviados } = comSessao();
    app.avisoComAjuda('Só faltam 60 000,00 € pagar nesta hipoteca — não podes amortizar mais do que isso.', 'mov-amortizar');
    avisos[0].op.fn();
    camposDoPedido(abertas[0].b);
    app.CW.sendTicket();
    const env = ambiente(), quem = await conta(env, 'Rita');
    const r = await resp(pedir(env, quem, '/api/tickets', 'POST', enviados[0].corpo));
    assert.equal(r.status, 201);
    const linha = await env.DB.prepare('SELECT kind, context FROM tickets WHERE id = ?').bind(r.id).first();
    assert.equal(linha.kind, 'problema');
    assert.match(linha.context, /erro mov-amortizar · .*aviso: Só faltam # €/);
  });
});

describe('KAN-303: o botão não aparece onde a Ajuda não abre', () => {
  const FRASE = 'Não havia imóveis nesta data.';
  const semBotao = (avisos, porque) => {
    assert.equal(avisos.length, 1, porque);
    assert.equal(avisos[0].m, FRASE, porque + ': o aviso sai na mesma');
    assert.equal(botao(avisos[0]), null, porque);
  };

  test('sem a nuvem carregada', () => {
    const avisos = [];
    semNuvem.toast = (m, op) => { avisos.push({ m, op: op || null }); };
    semNuvem.avisoComAjuda(FRASE, 'mov-sem-imoveis');
    semBotao(avisos, 'sem nuvem');
  });

  test('sem sessão, no ecrã de entrada, com um portão por cima, com a versão trancada e na vista só de leitura', () => {
    const casos = {
      'sem sessão': () => { app.CW.user = null; },
      'no ecrã de entrada': () => { app.authEl = { style: { display: 'flex' } }; },
      'versão trancada': () => { app.CW.trancado = true; },
      'vista só de leitura': () => { app.CW_LEITURA = { nome: 'Rita' }; },
    };
    for (const [nome, faz] of Object.entries(casos)) {
      const { avisos } = comSessao(); faz();
      app.avisoComAjuda(FRASE, 'mov-sem-imoveis');
      semBotao(avisos, nome);
      app.CW_LEITURA = undefined;
    }
    for (const id of PORTOES) {
      const { avisos } = comSessao(id);
      app.avisoComAjuda(FRASE, 'mov-sem-imoveis');
      semBotao(avisos, id);
    }
  });

  test('sem ligação ao servidor, com o servidor a mandar esperar, e nos erros que abrem um portão', () => {
    const erros = {
      'sem rede': new Error(app.FRASES_API.semRede),
      'sem resposta a tempo': Object.assign(new Error(FRASE), { semResposta: true }),
      'esperar': Object.assign(new Error(FRASE), { status: 429 }),
      'email por confirmar': Object.assign(new Error(FRASE), { status: 403, erro: 'email_por_confirmar' }),
      'termos por aceitar': Object.assign(new Error(FRASE), { status: 403, erro: 'termos_por_aceitar' }),
    };
    for (const [nome, erro] of Object.entries(erros)) {
      const { avisos } = comSessao();
      app.avisoComAjuda(FRASE, 'grupo-mudar', { erro, ms: 6000 });
      semBotao(avisos, nome);
      assert.equal(avisos[0].op.ms, 6000, 'e fica o tempo de sempre');
    }
  });

  test('sem rede, a resposta que está na app abre-se, e o pedido, que não seguia, não', () => {
    const { avisos } = comSessao();
    app.navigator.onLine = false;
    app.avisoComAjuda(FRASE, 'mov-sem-imoveis');
    app.avisoComAjuda('Só faltam 10 €.', 'mov-amortizar');
    assert.equal(botao(avisos[0]), 'Pedir ajuda');
    assert.equal(botao(avisos[1]), null);
  });
});

describe('KAN-303: o que a pessoa estava a escrever fica lá, e um pedido repetido não se perde de vista', () => {
  test('abrir a pergunta, e depois o pedido, não fecha nada; enviar fecha as duas e fica o formulário', async () => {
    const { avisos, abertas } = comSessao();
    const form = { el: { querySelector: () => null }, title: 'Novo movimento', escrito: 'Obras do telhado' };
    app.modalStack.push(form);
    app.avisoComAjuda('O grupo não tem imóveis.', 'mov-grupo-vazio');
    avisos[0].op.fn();
    app.CW.newTicket('problema', 'erro');
    assert.equal(app.modalStack.length, 3, 'a pergunta e o pedido por cima do formulário');
    assert.equal(app.modalStack[0], form);
    camposDoPedido(abertas[1].b);
    app.CW.sendTicket();
    await esperar();
    assert.deepEqual([app.modalStack.length, app.modalStack[0].escrito], [1, 'Obras do telhado']);
  });

  test('com um pedido em aberto sobre o mesmo erro, a janela diz isso e leva até ele', async () => {
    const { avisos, abertas } = comSessao();
    app.avisoComAjuda('Só faltam 10 €.', 'mov-amortizar');
    avisos[0].op.fn();
    assert.equal(el('tk_ja').innerHTML, '', 'o primeiro não avisa nada');
    camposDoPedido(abertas[0].b);
    app.CW.sendTicket();
    await esperar();
    app.CW.tickets = [{ id: 'K1', subject: 'Mudei o assunto', status: 'criado', created_at: Date.parse(HOJE + 'T10:00:00') }];
    avisos.length = 0;
    app.avisoComAjuda('Só faltam 5 €.', 'mov-amortizar');
    avisos[0].op.fn();
    assert.match(lido(el('tk_ja').innerHTML), /^Já enviaste um pedido sobre isto a 31\/12\/2026, e ainda está em aberto\..*Ver o pedido$/);
    assert.match(el('tk_ja').innerHTML, /CW\.pedidoAbrir\('K1'\)/);
    app.CW.tickets[0].status = 'concluido';
    app.ajDizPedidoAberto();
    assert.equal(el('tk_ja').innerHTML, '', 'um já concluído não trava um novo');
  });

  test('o «Novo pedido» da Ajuda abre em branco, também depois de um erro', () => {
    const { avisos, abertas } = comSessao();
    app.avisoComAjuda('Só faltam 10 €.', 'mov-amortizar');
    avisos[0].op.fn();
    app.CW.newTicket('problema');
    assert.doesNotMatch(abertas[1].b, /Tentei|<input id="tk_s"[^>]* value=/);
    assert.match(lido(abertas[1].b), /Com o pedido vai a versão da app e o browser que usas/);
    assert.equal(app.CW._tkErro, null);
  });
});

describe('KAN-303: que avisos levam o botão', () => {
  /* O que está no formulário do movimento, e o Guardar.
     Recebe: o — o que o txModal recebe; campos — os campos que mudam. */
  function guardar(o, campos) {
    app.txModal(o);
    const base = { t_label: 'Obras', t_amount: '100', t_date: '2026-09-01', t_prop: 'P1', t_cat: '', t_sub: '', t_irscol: '', t_split: '', t_psplit: '', t_paid: '', t_ct: '', t_loan: '', t_retencao: '' };
    for (const [k, v] of Object.entries(Object.assign(base, campos))) el(k).value = v;
    app.onSave();
  }

  test('um campo em falta diz o que fazer, e fica sem botão', () => {
    const { avisos } = comSessao();
    guardar({ kind: 'expense', propId: 'P1' }, { t_amount: '' });
    assert.ok(avisos.length >= 1);
    assert.deepEqual(avisos.map(botao).filter(Boolean), []);
  });

  test('um movimento de todos os imóveis antes de haver algum fica por gravar, com o botão', () => {
    const { avisos } = comSessao();
    const r = app.partirMovimento(app.normTx({ id: 'T1', kind: 'expense', todos: true, amount: 100, date: '2026-01-10' }));
    assert.deepEqual([r.erro, r.id], ['Não havia imóveis nesta data.', 'mov-sem-imoveis']);
    const g = app.partirMovimento(app.normTx({ id: 'T2', kind: 'expense', groupId: 'NAO', amount: 100, date: HOJE }));
    assert.equal(g.id, 'mov-grupo-fora');
    app.avisoComAjuda(r.erro, r.id);
    assert.equal(botao(avisos[0]), 'Pedir ajuda');
  });

  test('uma recusa por permissão leva à pergunta que a explica', () => {
    const { avisos, abertas } = comSessao();
    app.lpShow('Opções', []);
    assert.equal(botao(avisos[0]), 'Pedir ajuda');
    avisos[0].op.fn();
    assert.match(lido(abertas[0].b), /^A app diz que não tenho permissão, ou que não posso alterar um registo\. Porquê\?/);
  });

  test('a recusa do servidor ao enviar leva o botão; a que passa sozinha não', () => {
    const { avisos } = comSessao();
    app.avisoDoServidor('O montante não pode ser negativo.', Object.assign(new Error('x'), { status: 400 }));
    app.avisoDoServidor('O servidor está ocupado.', Object.assign(new Error('x'), { status: 503 }));
    app.avisoDoServidor('', Object.assign(new Error(''), { status: 400 }));
    assert.deepEqual(avisos.map(botao), ['Pedir ajuda', null, null]);
  });

  test('o «Anular» e o «Ver» ficam com o botão deles', () => {
    const { avisos } = comSessao();
    app.comDesfazer('Imóvel apagado.', () => {}, () => {});
    app.avisoComVer('Imóvel adicionado.', 'properties', () => {});
    assert.deepEqual(avisos.map(botao), ['Anular', 'Ver']);
    clearTimeout(app._desfazer && app._desfazer.h);
  });

  test('cada erro que a app usa tem o texto dele, e cada pergunta ligada existe', () => {
    const ids = new Set();
    for (const d of ['app', 'cloud']) for (const f of readdirSync(new URL('../web/' + d + '/', import.meta.url)).filter((x) => x.endsWith('.js'))) {
      const s = readFileSync(new URL('../web/' + d + '/' + f, import.meta.url), 'utf8');
      for (const m of s.matchAll(/avisoComAjuda\([^\n]*?,\s?'([a-z]+(?:-[a-z]+)+)'/g)) ids.add(m[1]);
      for (const m of s.matchAll(/erro:[^\n]*?,id:'([a-z]+(?:-[a-z]+)+)'/g)) ids.add(m[1]);
    }
    assert.ok(ids.size >= 8, 'leu os ids: ' + [...ids].join(', '));
    for (const id of ids) assert.ok(app.ERROS_COM_AJUDA[id], id + ' está na tabela');
    const perguntas = Array.from(app.PERGUNTAS_FREQUENTES).map((q) => q.id);
    assert.equal(new Set(perguntas).size, perguntas.length, 'sem perguntas repetidas');
    for (const [id, d] of Object.entries(app.ERROS_COM_AJUDA)) {
      assert.match(d.tentei, /^[a-zç]+r /, id + ' lê-se a seguir a «Tentei»');
      if (d.pergunta) assert.ok(perguntas.includes(d.pergunta), id + ' → ' + d.pergunta);
    }
  });
});
