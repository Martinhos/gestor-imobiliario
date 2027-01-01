// O que os scripts do Claude escrevem no terminal (scripts/ticket.mjs,
// kanban.mjs e objetivos.mjs) não traz o nome nem o email de quem escreveu um
// pedido, e tapa os contactos do texto livre (worker/src/lib/tapar.js, KAN-596).

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { baseDeTeste, baseDaEquipa } from './lib/bd.js';
import { tapar, taparSaida, taparDoAutor, semAutor } from '../worker/src/lib/tapar.js';
import { principal as ticket, sqlListar, erroDoWrangler } from '../scripts/ticket.mjs';
import { principal as kanban } from '../scripts/kanban.mjs';
import { principal as objetivos } from '../scripts/objetivos.mjs';
import '../web/legal.js';

const NOME = 'Benedita Falcão', EMAIL = 'benedita@exemplo.pt', CONTA = 'ABCD2345';
const TEXTO = `Olá, sou a ${NOME} (${EMAIL}), 912 345 678, NIF 123456789, IBAN PT50 0002 0123 1234 5678 9015 4. Obrigada,\nBenedita`;
// o nome e o email escritos de outras maneiras
const SOLTOS = 'obrigada, benedita / BENEDITA / Benedita! Benedita? (Benedita) Benedita: «Benedita» benedita falcão, BENEDITA  FALCÃO; Benedita Falcao BENEDITA@Exemplo.PT';
// o que nunca pode sair, e o nome próprio como palavra solta
const PROIBIDO = /Benedita|Falc|@exemplo|912 345|123456789|0123 1234/;

/* A base com uma conta de exemplo que escreveu o nome e os contactos em todo o
   lado: num pedido aceite com conversa, num erro e num ticket de segurança.
   Recebe: nada.
   Devolve: a base SQLite. */
function base() {
  const db = baseDeTeste()._db;
  const poe = (tabela, l) => { const c = Object.keys(l); db.prepare(`INSERT INTO ${tabela} (${c.join(', ')}) VALUES (${c.map(() => '?').join(', ')})`).run(...c.map((k) => l[k])); };
  poe('users', { id: CONTA, email: EMAIL, name: NOME, pass_hash: 'h', pass_salt: 's', created_at: 1 });
  poe('users', { id: 'EQPA2345', email: 'rita@exemplo.pt', name: 'Rita Equipa', pass_hash: 'h', pass_salt: 's', created_at: 1 });
  const t = { user_id: CONTA, kind: 'problema', subject: 'Da ' + NOME, body: TEXTO, context: EMAIL, status: 'resolucao', created_at: 1, updated_at: 1 };
  poe('tickets', Object.assign({}, t, { id: 'p1', category: 'user', reply: `Olá Benedita, já vimos.`, accepted_at: 2, accepted_by: 'd1', accepted_by_nome: 'Dina', accepted_changes: 'Ligar à ' + NOME, draft_reply: 'Benedita, está feito.', draft_at: 3, assignee: 'd1', assignee_nome: 'Dina' }));
  poe('tickets', Object.assign({}, t, { id: 'p2', category: 'user' }));
  poe('tickets', Object.assign({}, t, { id: 'e1', category: 'client', fingerprint: 'f1', n: 1 }));
  poe('tickets', Object.assign({}, t, { id: 's1', category: 'seguranca', fingerprint: 'f2', n: 1 }));
  poe('ticket_msgs', { id: 'm1', ticket_id: 'p1', tipo: 'pessoa', texto: TEXTO, autor: CONTA, nome: NOME, papel: '', at: 2 });
  poe('ticket_msgs', { id: 'm2', ticket_id: 'p1', tipo: 'resposta', texto: 'Olá Benedita. Já vimos.', autor: 'd1', nome: 'Dina', papel: 'suporte', at: 3 });
  db.exec("INSERT INTO kanban_cartoes (id, numero, tipo, titulo, descricao, coluna_id, posicao, prioridade, origem_tipo, origem_id, origem_estado, relator_id, relator_nome, created_at, updated_at)"
    + " SELECT 'k1', 1, 'historia', 'Um pedido', 'Escrever para " + EMAIL + " ou 912345678.', 'a-fazer', 1, 3, 'pedido', 'p1', 'aceite', 'claude', 'Claude', 1, 1");
  db.exec("INSERT INTO kanban_cartoes (id, numero, tipo, titulo, descricao, coluna_id, posicao, prioridade, origem_tipo, origem_id, origem_estado, relator_id, relator_nome, created_at, updated_at)"
    + " SELECT 'k2', 2, 'erro', 'Um ticket de QA', '', 'a-fazer', 2, 3, 'qa', 'q1', 'a-fazer', 'claude', 'Claude', 1, 1");
  db.exec("INSERT INTO qa_tickets (id, user_id, body, status, created_at, updated_at) VALUES ('q1', 'EQPA2345', 'O botão', 'a-fazer', 1, 1)");
  return db;
}

/* Corre um dos scripts contra uma base.
   Recebe: principal — o do script; argv; db; lidas (opcional) — onde juntar as linhas que a base deu.
   Devolve: { codigo, tudo } — o stdout e o stderr juntos. */
function corre(principal, argv, db, lidas = []) {
  let tudo = '';
  const le = (a, sqls) => sqls.map((s) => { const r = db.prepare(s).all(); lidas.push(...r); return r; });
  const deps = { executar: le, ler: le, agora: () => 5, uuid: () => 'u1' };
  const codigo = principal(argv, deps, { out: (x) => { tudo += x; }, err: (x) => { tudo += x; } });
  return { codigo, tudo };
}

describe('KAN-596: o que sai dos scripts não diz quem escreveu', () => {
  test('o listar e o --json trazem a conta pelo id, sem o nome, o email nem os contactos', () => {
    for (const mais of [[], ['--json'], ['--todos']]) {
      const r = corre(ticket, ['listar', '--local', ...mais], base());
      assert.equal(r.codigo, 0, r.tudo);
      assert.doesNotMatch(r.tudo, PROIBIDO, mais.join(' '));
      assert.match(r.tudo, mais[0] === '--json' ? /"user_id": "ABCD2345"/ : /Quem: conta ABCD2345\n/);
      assert.match(r.tudo, /Dina/, 'os nomes da equipa ficam');
      assert.match(r.tudo, /Olá \[nome\], já vimos/);
      if (mais[0] === '--json') assert.equal(JSON.parse(r.tudo).local.tickets.length, 4);
    }
  });

  test('escrito de qualquer maneira, o nome sai tapado no listar e no --json', () => {
    const db = base();
    db.prepare('UPDATE tickets SET subject = ?, body = ?, reply = ?, context = ?, accepted_changes = ?, draft_reply = ?').run(...Array(6).fill(SOLTOS));
    db.prepare('UPDATE ticket_msgs SET texto = ?').run(SOLTOS);
    for (const argv of [['listar', '--local', '--todos'], ['listar', '--local', '--json']]) {
      const r = corre(ticket, argv, db);
      assert.equal(r.codigo, 0, r.tudo);
      assert.doesNotMatch(r.tudo, /benedita|falc[aã]o|@exemplo/i, argv.join(' '));
      assert.doesNotMatch(r.tudo, /de_nome|de_email/);
    }
    // o assunto do pedido, na origem do cartão
    for (const argv of [['fila', '--local', '--json'], ['ver', 'KAN-1', '--local', '--json']]) {
      assert.doesNotMatch(corre(kanban, argv, db).tudo, /benedita|falc[aã]o|@exemplo|de_nome|de_email/i, argv.join(' '));
    }
  });

  test('uma resposta da base que ficou a meio não sai no erro', () => {
    const e = erroDoWrangler('[{"results": [{"subject": "x", "de_nome": "' + NOME + '"},\n✘ [ERROR] ' + NOME);
    assert.equal(e.tipo, 'outro');
    assert.doesNotMatch(e.mensagem, /Benedita/);
    assert.match(e.mensagem, /a meio/);
  });

  test('o kanban: a fila e o ver tapam os contactos, e o nome de quem escreveu um ticket de QA fica sem o email', () => {
    for (const argv of [['fila', '--local'], ['fila', '--local', '--json'], ['ver', 'KAN-1', '--local'], ['ver', 'KAN-1', '--local', '--json'], ['listar', '--local', '--json']]) {
      const r = corre(kanban, argv, base());
      assert.equal(r.codigo, 0, r.tudo);
      assert.doesNotMatch(r.tudo, /Benedita|Falc|@exemplo|912345678/, argv.join(' '));
    }
    assert.match(corre(kanban, ['fila', '--local'], base()).tudo, /Rita Equipa/);
  });

  test('os objetivos também passam por lá', () => {
    const db = baseDaEquipa()._db;
    db.exec(`INSERT INTO objetivos (id, dono_id, dono_nome, titulo, descricao, pedido_at, created_at, updated_at) VALUES ('0b000000-0000-4000-8000-000000000001', '1', 'Marina', 'Falar com ${EMAIL}', 'Ligar 912345678', 1, 1, 1)`);
    for (const mais of [[], ['--json']]) {
      const r = corre(objetivos, ['pedidos', '--local', ...mais], db);
      assert.equal(r.codigo, 0, r.tudo);
      assert.match(r.tudo, /Falar com \[email\]/);
      assert.doesNotMatch(r.tudo, PROIBIDO);
    }
  });

  test('uma mensagem de erro também sai tapada', () => {
    const r = corre(ticket, ['nota', 'p1', '--texto', 'x', '--local', EMAIL], base());
    assert.notEqual(r.codigo, 0);
    assert.doesNotMatch(r.tudo, /@exemplo/);
  });

  test('os contactos saem tapados, escritos de qualquer maneira', () => {
    const casos = {
      '(Maria.Silva+1@mail.exemplo.com).': '([email]).', '912345678': '[telefone ou NIF]', '91 234 56 78': '[telefone ou NIF]', '912 34 56 78': '[telefone ou NIF]',
      '21 123 4567': '[telefone ou NIF]', '912.345.678': '[telefone ou NIF]', '+351 912 345 678': '[telefone]', '00351912345678': '[telefone]', '351912345678': '[telefone ou NIF]',
      '+49 30 901820': '[telefone]', 'tel912345678': 'tel[telefone ou NIF]', 'nif123456789': 'nif[telefone ou NIF]', 'NIF: 123 456 789.': 'NIF: [telefone ou NIF].', 'PT123456789': '[telefone ou NIF]',
      '912345678/961234567': '[telefone ou NIF]/[telefone ou NIF]', 'PT50000201231234567890154 para': '[IBAN] para', 'pt50-0002-0123-12345678901-54': '[IBAN]',
      'GB29 NWBK 6016 1331 9268 19 obrigado': '[IBAN] obrigado', 'ES91 2100 0418 4502 0005 1332 isto é': '[IBAN] isto é',
      // no meio de uma frase, com pontuação a seguir, e os grupos menos habituais
      'IBAN PT50 0002 0123 1234 5678 9015 4.': 'IBAN [IBAN].', 'PT50 0002 0123 1234 5678 9015 5': '[IBAN]', 'NO9386011117947': '[IBAN]', 'AD12 0001 2030 2003 5910 0100': '[IBAN]',
      'Liga +351 912 345 678.': 'Liga [telefone].', '+358123456789012': '[telefone]', '00358123456789012': '[telefone]',
      '21 1234567': '[telefone ou NIF]', '912 345678': '[telefone ou NIF]', '21 12 34 567': '[telefone ou NIF]',
      'a@3com.pt': '[email]', 'ana@rendorium.com.pt': '[email]',
    };
    Object.keys(casos).forEach((de) => assert.equal(tapar(de), casos[de], de));
    assert.equal(tapar(null), null);
    assert.equal(tapar(undefined), undefined);
  });

  test('as versões, as datas, os ids, os shas, os valores e os endereços da casa ficam', () => {
    ['v1.2.3 e a 160 (APK 38.0)', '2026-12-09 14:30', '2026-12-09 3 casas', '09/12/2026 e 09-12-2026', '1793456789123', 'c6f13c9f 606fe49..3e3515d', '9f3c1b2a'.repeat(5),
      '00123456-7890-4123-8123-001234567890', '11111111-1111-4111-8111-351912345678', '1.250.000,00 € e 450,00', '192.168.100.200', 'wrangler@4.60.0', 'apoio@rendorium.com',
      'ana@equipa.rendorium.com', 'às 3@ casa.pt', 'GB29NWBK60161331926819ab', 'KAN-596', '20261209143000', 'ABCD2345', 'GB29 NWBK 6016 1331 9268 10'].forEach((t) => assert.equal(tapar(t), t));
  });

  test('um JSON continua a ler-se, e só os textos mudam', () => {
    assert.deepEqual(JSON.parse(taparSaida('{"tamanho":123456789,"t":["912345678"]}\n')), { tamanho: 123456789, t: ['[telefone ou NIF]'] });
    assert.equal(taparSaida('[kanban] 912345678'), '[kanban] [telefone ou NIF]');
    assert.equal(taparSaida('{"a":1}\n'), '{\n  "a": 1\n}\n');
    assert.equal(taparSaida(' {"tamanho":123456789}'), '{\n  "tamanho": 123456789\n}');
    assert.equal(taparSaida('912345678'), '[telefone ou NIF]', 'um número só é texto');
  });

  test('o nome sai como palavra solta, com qualquer pontuação à volta, sem olhar a maiúsculas nem a acentos', () => {
    const casos = [
      ['Ana Sá', 'Ana Sá\nAnalisar, Ana. Anabela, mariana, Joana e Anaïs', '[nome]\nAnalisar, [nome]. Anabela, mariana, Joana e Anaïs'],
      ['Ana Sá', 'obrigada, ana', 'obrigada, [nome]'],
      ['Ana Sá', 'ANA Ana! Ana? (Ana) Ana: «Ana» "Ana" Ana/Ana _Ana_ Ana\tAna', '[nome] [nome]! [nome]? ([nome]) [nome]: «[nome]» "[nome]" [nome]/[nome] _[nome]_ [nome]\t[nome]'],
      ['Ana Sá', 'ana sá, ANA SA e Ana   Sá', '[nome], [nome] e [nome]'],
      ['  Ana   Sá ', 'Ana Sá', '[nome]'],
      ['Conceição Gonçalves', 'conceicao, Conceic\u0327a\u0303o e CONCEIÇÃO GONCALVES', '[nome], [nome] e [nome]'],
      ['Conceic\u0327a\u0303o', 'Conceição', '[nome]'],
      ['Andrè Nuñez', 'andré nunez', '[nome]'],
      ['Léo Luís', 'leo luis', '[nome]'],
      ['Antónia Sá', 'a antonia', 'a [nome]'],
      ['João Raúl', 'joao raul', '[nome]'],
      ['Rui', 'Ruína do Rui', 'Ruína do [nome]'],
      ['Zé Pó', 'O Zé e o azé', 'O [nome] e o azé'],
      // qualquer dos nomes, e não só o primeiro; o «de» do nome fica no texto
      ['Ana Maria de Sá', 'Ana Sá, da casa de Lisboa. Cumprimentos, MARIA SA', '[nome] [nome], da casa de Lisboa. Cumprimentos, [nome] [nome]'],
      // uma letra só não é um nome, e os sinais de um nome não são de uma expressão regular
      ['A Silva', 'A casa a ver com a silva.', 'A casa a ver com [nome].'],
      ['J. (Jó)*', 'sou J. (jó)* e J. e jx', 'sou [nome] e [nome] e jx'],
      ['Ana', 'rua da Ana2', 'rua da Ana2'],
    ];
    casos.forEach(([nome, de, para]) => assert.equal(taparDoAutor(de, nome, ''), para, nome + ': ' + de));
  });

  test('o email da conta sai inteiro, com qualquer maiúscula e mesmo num endereço da casa', () => {
    assert.equal(taparDoAutor('ANA@Exemplo.PT, ana@exemplo.pt.', 'Ana Sá', 'ana@exemplo.pt'), '[email], [email].');
    assert.equal(taparDoAutor('Ana@Rendorium.com e apoio@rendorium.com', 'Ana Sá', ' ana@rendorium.com '), '[email] e apoio@rendorium.com');
    assert.equal(taparDoAutor('mariana@rendorium.com, ana@rendorium.com.pt', '', 'ana@rendorium.com'), 'mariana@rendorium.com, [email]');
  });

  test('uma conta sem nome ou sem linha não estraga o texto, e o nome e o email nunca ficam na linha', () => {
    for (const nada of ['', null, undefined]) assert.equal(taparDoAutor('Olá , tudo  bem.', nada, nada), 'Olá , tudo  bem.');
    assert.equal(taparDoAutor(null, 'Ana', 'a@b.pt'), null);
    assert.equal(taparDoAutor(undefined, 'Ana', 'a@b.pt'), undefined);
    assert.deepEqual(semAutor({ id: 1, subject: 'A Ana', nome: 'Ana', de_nome: 'Ana', de_email: null }), { id: 1, subject: 'A [nome]', nome: 'Ana' });
    assert.deepEqual(semAutor({ texto: 'a@b.pt', de_nome: null, de_email: 'a@b.pt' }), { texto: '[email]' });
    assert.deepEqual(semAutor({ resumo: 'Ana 912345678', de_nome: null, de_email: null }), { resumo: 'Ana 912345678' });
    assert.deepEqual(semAutor({ texto: 'Ana', de_nome: 'Ana' }), { texto: '[nome]' });
    assert.deepEqual(semAutor({ texto: 'a@b.pt', de_email: 'a@b.pt' }), { texto: '[email]' });
    const l = { subject: 'Ana' };
    assert.equal(semAutor(l), l);
  });

  test('o SQL do listar cabe numa linha de comandos do Windows', () => {
    assert.ok(sqlListar(true).join(';\n').length < 20000);
  });
});

describe('KAN-596: a Política diz do Claude e das visitas', () => {
  const L = globalThis.LEGAL, P = L.privacidade;
  const cinco = P.slice(P.indexOf('5. Quem tem acesso'), P.indexOf('6. Transferências'));
  const CLAUDE = 'Para tratar os pedidos de ajuda usamos o Claude, um assistente de inteligência artificial da Anthropic, que lê o texto do pedido sem o teu nome nem o teu email.';
  const VISITAS = 'A Cloudflare conta as visitas às páginas, sem cookies e sem te identificar.';

  test('o Claude num parágrafo seu do ponto 5, fora da lista de subcontratantes', () => {
    assert.ok(cinco.includes('<p>' + CLAUDE + '</p>'));
    assert.doesNotMatch(cinco.slice(cinco.indexOf('<ul'), cinco.indexOf('</ul>')), /Anthropic|Claude/);
  });

  test('as visitas ao lado do que se diz da Cloudflare, e os cookies não a contradizem', () => {
    assert.match(cinco, /<li><b>Cloudflare, Inc\.<\/b>[^<]*quando a pedes\. A Cloudflare conta as visitas às páginas, sem cookies e sem te identificar\.<\/li>/);
    const onze = P.slice(P.indexOf('11. Cookies'), P.indexOf('12. Rasto'));
    assert.doesNotMatch(onze, /Cloudflare/);
  });

  test('o que muda traz as duas, depois de dizer o que já vale e o que espera pelos 30 dias; a versão de antes não as tem', () => {
    const l = L.mudaDesde('2027-01-01'), ja = l.findIndex((x) => x.startsWith('Estas mudanças já valem para todos'));
    assert.equal(l[ja + 1], 'As que se seguem valem para ti a partir do dia que o aviso disser.');
    for (const f of [CLAUDE, VISITAS]) {
      assert.ok(l.indexOf(f) > ja + 1, f);
      assert.ok(!L.versoes['2027-01-01'].privacidade.includes(f), f);
    }
  });
});
