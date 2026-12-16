// Os tickets de segurança da produção que o admin aceita chegam ao kanban do
// dev (KAN-506): o scripts/kanban.mjs sincronizar lê-os na produção (só
// SELECT) e cria ou move o cartão no dev, pela regra de
// worker/src/lib/kanban.js (estadoDaSeguranca, cartaoDaSeguranca). O cartão
// leva o limite, as janelas, a proposta por extenso, quem aceitou e quando, e
// o id curto, e nunca o email, o nome nem o IP de quem bateu no limite. Um
// recusado não cria cartão; o cartão anda com o estado do ticket; os do dev
// ficam sem cartão; e o comecar, o resolver e o reabrir do kanban.mjs mandam
// para o scripts/ticket.mjs com --prod. Corre o SQL verdadeiro contra o
// esquema verdadeiro.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { baseDeTeste } from './lib/bd.js';
import {
  estadoDaSeguranca, cartaoDaSeguranca, semDadosPessoais, colunaDaOrigem, passosDaSincronizacao,
} from '../worker/src/lib/kanban.js';
import { principal, confereLeitura, confereAlvo, textoDoFicheiro, soLeitura } from '../scripts/kanban.mjs';

let seq = 0;
let relogio = 5000000;
const IP = '203.0.113.9';
const IP6 = '2001:db8::7334';
const EMAIL = 'maria@x.pt';

/* Uma base nova com o esquema verdadeiro, o contador a zero e a conta de quem bateu no limite.
   Devolve: a base (SQLite). */
function base() {
  const db = baseDeTeste()._db;
  db.exec("INSERT INTO users (id, email, name, pass_hash, pass_salt, created_at) VALUES ('U1', '" + EMAIL + "', 'Maria Silva', 'h', 's', 1)");
  db.exec('UPDATE kanban_contador SET ultimo = 0');
  return db;
}

/* Um ticket de segurança, como o lib/limites.js o abre, com a decisão dada.
   Recebe: db; id; extra — as colunas a mais (status, accepted_*, refused_*, n).
   Devolve: nada. */
function poeSeguranca(db, id, extra) {
  const l = Object.assign({
    id, user_id: 'U1', kind: 'problema', status: 'criado', category: 'seguranca', fingerprint: 'seguranca:' + id, n: 3,
    subject: 'Limite atingido: entradas com palavra-passe errada · IP ' + IP,
    body: 'Chave: login:' + IP + '\nLimite: 10 em 15 min, a contar do primeiro pedido\nJanela: até 15/12/2026, 10:15:00 (hora de Lisboa)',
    context: '', created_at: 1, updated_at: 1,
  }, extra || {});
  const cols = Object.keys(l);
  db.prepare('INSERT INTO tickets (' + cols.join(', ') + ') VALUES (' + cols.map(() => '?').join(', ') + ')').run(...cols.map((c) => l[c]));
}

// a decisão do admin: a proposta, com um email, um IPv4 e um IPv6 lá dentro
const ACEITE = {
  accepted_at: Date.UTC(2026, 11, 15, 10, 30), accepted_by: 'a1', accepted_by_nome: 'Ana',
  accepted_changes: 'Bloquear o ' + IP + ' e o ' + IP6 + ' por 24 h e avisar ' + EMAIL + ' de que a conta fica trancada.',
};

/* Corre o kanban.mjs como na linha de comandos, com as bases de cada alvo:
   a leitura passa pela guarda do só SELECT e a escrita pela que recusa a produção.
   Recebe: argv; bases — { dev, prod }.
   Devolve: { codigo, out, err, chamadas }. */
function kanban(argv, bases) {
  let out = '', err = '';
  const chamadas = [];
  const deps = {
    ler(a, instrucoes) {
      confereLeitura(a, instrucoes);
      chamadas.push({ tipo: 'ler', alvo: a.nome, instrucoes });
      return instrucoes.map((s) => bases[a.nome].prepare(s).all());
    },
    escrever(a, instrucoes) {
      confereAlvo(a);
      chamadas.push({ tipo: 'escrever', alvo: a.nome, instrucoes });
      bases[a.nome].exec('BEGIN;\n' + textoDoFicheiro(instrucoes, 'teste') + '\nCOMMIT;');
    },
    agora: () => (relogio += 1000),
    uuid: () => 'seg-' + String(++seq).padStart(5, '0'),
  };
  const codigo = principal(argv, deps, { out: (x) => { out += x; }, err: (x) => { err += x; } });
  return { codigo, out, err, chamadas };
}

// Recebe: db; id — o id do ticket. Devolve: o cartão dele no dev (ou undefined).
const cartaoDe = (db, id) => db.prepare("SELECT * FROM kanban_cartoes WHERE origem_tipo = 'seguranca' AND origem_id = ?").get(id);

describe('a regra dos tickets de segurança da produção', () => {
  test('só o aceite ganha cartão; com cartão, o reaberto e o recusado mexem-no', () => {
    const s = (x) => Object.assign({ category: 'seguranca', status: 'criado', accepted_at: null, refused_at: null }, x);
    assert.equal(estadoDaSeguranca(s({ accepted_at: 1 }), false), 'aceite');
    assert.equal(estadoDaSeguranca(s({ accepted_at: 1, status: 'resolucao' }), true), 'resolucao');
    assert.equal(estadoDaSeguranca(s({ accepted_at: 1, status: 'concluido' }), true), 'concluido');
    assert.equal(estadoDaSeguranca(s({}), false), null, 'por decidir: nada');
    assert.equal(estadoDaSeguranca(s({ refused_at: 2, status: 'concluido' }), false), null, 'recusado sem cartão: nada');
    assert.equal(estadoDaSeguranca(s({}), true), 'reaberto', 'a decisão apagada (reabriu sozinho)');
    assert.equal(estadoDaSeguranca(s({ refused_at: 2, status: 'concluido' }), true), 'recusado');
    assert.equal(estadoDaSeguranca(s({ accepted_at: 1, category: 'user' }), true), null, 'só a categoria seguranca');
    assert.deepEqual(['aceite', 'resolucao', 'concluido', 'reaberto', 'recusado'].map((e) => colunaDaOrigem('seguranca', e)),
      ['a-fazer', 'auto-tests', 'human-tests', 'a-fazer', 'para-depois']);
  });

  test('os emails e os IPs (v4 e v6) da proposta saem trocados, e o resto fica intacto', () => {
    assert.equal(semDadosPessoais(ACEITE.accepted_changes),
      'Bloquear o [IP: ver o ticket] e o [IP: ver o ticket] por 24 h e avisar [email: ver o ticket] de que a conta fica trancada.');
    assert.equal(semDadosPessoais('Subir para 20 às 10:30:00, de 15 em 15 min.'), 'Subir para 20 às 10:30:00, de 15 em 15 min.', 'as horas não são IPs');
    assert.equal(semDadosPessoais('fe80::1 e 2001:0db8:85a3:0000:0000:8a2e:0370:7334'), '[IP: ver o ticket] e [IP: ver o ticket]');
  });

  test('o cartão: Tarefa, Alta, seguranca e producao, com o limite, as janelas, a proposta, quem aceitou e o id curto, sem dados de ninguém', () => {
    const k = cartaoDaSeguranca(Object.assign({
      id: 'abcd1234-0000-4000-8000-000000000000', n: 3,
      subject: 'Limite atingido: entradas com palavra-passe errada · IP ' + IP,
      body: 'Chave: login:' + IP + '\nLimite: 10 em 15 min, a contar do primeiro pedido',
    }, ACEITE));
    assert.deepEqual([k.tipo, k.prioridade, k.etiquetas], ['tarefa', 2, ['seguranca', 'producao']]);
    assert.equal(k.titulo, 'Segurança na produção: entradas com palavra-passe errada');
    assert.equal(k.descricao, [
      'Limite atingido: entradas com palavra-passe errada (10 em 15 min, a contar do primeiro pedido).',
      'Janelas em que foi atingido: 3.',
      'Aceite por Ana a 15/12/2026, 10:30 (hora de Lisboa).',
      '',
      'A conta ou o IP estão no ticket de produção (node scripts/ticket.mjs listar --prod).',
      'Resolução proposta (é o que se faz):',
      'Bloquear o [IP: ver o ticket] e o [IP: ver o ticket] por 24 h e avisar [email: ver o ticket] de que a conta fica trancada.',
      '',
      'Ticket de segurança da produção #ABCD1234.',
    ].join('\n'));
    const tudo = k.titulo + '\n' + k.descricao;
    for (const pessoal of [IP, IP6, EMAIL, 'Maria']) assert.ok(tudo.indexOf(pessoal) < 0, 'sem ' + pessoal);
    // uma chave sem descrição (a mensagem traz a chave, que pode ser o IP) não se mostra
    const sem = cartaoDaSeguranca({ id: 'x', subject: 'Limite atingido: chave zz:' + IP, body: 'Chave: zz:' + IP, accepted_changes: 'Ver.' });
    assert.ok((sem.titulo + sem.descricao).indexOf(IP) < 0);
    assert.match(sem.titulo, /um limite sem descrição/);
  });

  test('um reaberto ou um recusado nunca criam cartão: só mexem no que existe', () => {
    for (const estado of ['reaberto', 'recusado']) {
      const passos = passosDaSincronizacao({ tipo: 'seguranca', id: 's', estado, agora: 1, novo: { uuid: 'u', tipo: 'tarefa', titulo: 'T' } });
      assert.ok(passos.length > 0 && passos.every((p) => !/INSERT INTO kanban_cartoes/.test(p.sql)), estado);
    }
  });
});

describe('o sincronizar leva os aceites da produção ao kanban do dev', () => {
  /* As duas bases: na produção um aceite, um em resolução, um concluído, um
     recusado e um por decidir; no dev um aceite do próprio dev.
     Devolve: { prod, dev }. */
  function bases() {
    const prod = base(), dev = base();
    poeSeguranca(prod, 's-aceite', ACEITE);
    poeSeguranca(prod, 's-res', Object.assign({}, ACEITE, { status: 'resolucao', subject: 'Limite atingido: registos de contas novas · IP 198.51.100.4' }));
    poeSeguranca(prod, 's-fim', Object.assign({}, ACEITE, { status: 'concluido', subject: 'Limite atingido: pedidos à API · conta U1' }));
    poeSeguranca(prod, 's-recusado', { status: 'concluido', refused_at: 9, refused_by: 'a1', refused_by_nome: 'Ana' });
    poeSeguranca(prod, 's-decidir', {});
    poeSeguranca(dev, 'd-seg', Object.assign({}, ACEITE));
    return { prod, dev };
  }

  test('um aceite cria o cartão com a proposta e sem o email nem o IP; o recusado e o do dev não; a produção só se lê', () => {
    const b = bases();
    const r = kanban(['sincronizar'], b);
    assert.equal(r.codigo, 0, r.err);
    assert.match(r.out, /\nTickets de segurança da produção: 5 lidos\.\nCriei 3 cartões: KAN-1 «Segurança na produção: entradas com palavra-passe errada» \(A fazer\), /);
    assert.match(r.out, /Não movi nenhum cartão\.\nOs outros de segurança: 2 sem cartão \(por decidir ou recusados\)\.$/m);
    assert.deepEqual(['s-aceite', 's-res', 's-fim'].map((id) => [cartaoDe(b.dev, id).coluna_id, cartaoDe(b.dev, id).origem_estado, cartaoDe(b.dev, id).tipo, cartaoDe(b.dev, id).prioridade]), [
      ['a-fazer', 'aceite', 'tarefa', 2], ['auto-tests', 'resolucao', 'tarefa', 2], ['concluido', 'concluido', 'tarefa', 2],
    ]);
    assert.equal(cartaoDe(b.dev, 's-recusado'), undefined, 'um recusado não cria cartão');
    assert.equal(cartaoDe(b.dev, 's-decidir'), undefined, 'um por decidir também não');
    assert.equal(cartaoDe(b.dev, 'd-seg'), undefined, 'os de segurança do dev ficam no back office do dev');
    const k = cartaoDe(b.dev, 's-aceite');
    assert.match(k.descricao, /Resolução proposta \(é o que se faz\):\nBloquear o \[IP: ver o ticket\] e o \[IP: ver o ticket\] por 24 h e avisar \[email: ver o ticket\] de que a conta fica trancada\./);
    assert.match(k.descricao, /A conta ou o IP estão no ticket de produção \(node scripts\/ticket\.mjs listar --prod\)\./);
    assert.match(k.descricao, /Janelas em que foi atingido: 3\.\nAceite por Ana a 15\/12\/2026, 10:30 \(hora de Lisboa\)\./);
    assert.match(k.descricao, /#SACEITE\.$/);
    assert.deepEqual(b.dev.prepare('SELECT etiqueta FROM kanban_etiquetas WHERE cartao_id = ? ORDER BY etiqueta').all(k.id).map((x) => x.etiqueta), ['producao', 'seguranca']);
    const escrito = JSON.stringify(b.dev.prepare('SELECT titulo, descricao FROM kanban_cartoes').all()) +
      JSON.stringify(b.dev.prepare('SELECT texto FROM kanban_comentarios').all());
    for (const pessoal of [IP, IP6, '198.51.100.4', EMAIL, 'Maria', 'U1']) assert.ok(escrito.indexOf(pessoal) < 0, 'o kanban do dev não tem ' + pessoal);
    assert.equal(b.prod.prepare('SELECT COUNT(*) AS n FROM kanban_cartoes').get().n, 0, 'nada se escreveu na produção');
    const naProducao = r.chamadas.filter((c) => c.alvo === 'prod');
    assert.ok(naProducao.length >= 2 && naProducao.every((c) => c.tipo === 'ler' && c.instrucoes.every(soLeitura)), 'na produção, só SELECT');
    assert.deepEqual([...new Set(r.chamadas.filter((c) => c.tipo === 'escrever').map((c) => c.alvo))], ['dev']);
    assert.match(kanban(['sincronizar'], b).out, /Nada a acertar nos de segurança\.\nOs outros de segurança: 3 já em dia, 2 sem cartão/);
  });

  test('o cartão anda com o ticket: em resolução, concluído, reaberto sozinho (volta a A fazer), recusado (Para depois)', () => {
    const b = bases();
    kanban(['sincronizar'], b);
    const coluna = () => cartaoDe(b.dev, 's-aceite').coluna_id;
    b.prod.exec("UPDATE tickets SET status = 'resolucao' WHERE id = 's-aceite'");
    assert.match(kanban(['sincronizar'], b).out, /Movi 1 cartão: KAN-1 A fazer → Auto Tests\./);
    b.prod.exec("UPDATE tickets SET status = 'concluido' WHERE id = 's-aceite'");
    kanban(['sincronizar'], b);
    assert.equal(coluna(), 'human-tests', 'concluído → Human Tests');
    // o limite voltou a ser atingido: lib/limites.js reabre-o e larga a decisão
    b.prod.exec("UPDATE tickets SET status = 'criado', accepted_at = NULL, accepted_by = NULL, accepted_by_nome = NULL, accepted_changes = NULL WHERE id = 's-aceite'");
    assert.match(kanban(['sincronizar'], b).out, /Movi 1 cartão: KAN-1 Human Tests → A fazer\./);
    assert.equal(cartaoDe(b.dev, 's-aceite').origem_estado, 'reaberto');
    const comentarios = () => b.dev.prepare('SELECT texto, autor_id FROM kanban_comentarios WHERE cartao_id = ?').all(cartaoDe(b.dev, 's-aceite').id).map((x) => x.texto);
    assert.match(comentarios().join('\n'), /reabriu na produção sem decisão/);
    // agora recusado: sai da fila para Para depois, com o comentário
    b.prod.exec("UPDATE tickets SET status = 'concluido', refused_at = 99, refused_by_nome = 'Ana' WHERE id = 's-aceite'");
    assert.match(kanban(['sincronizar'], b).out, /Movi 1 cartão: KAN-1 A fazer → Para depois\./);
    assert.match(comentarios().join('\n'), /recusado na produção: não há nada a fazer/);
    // e, se reabrir outra vez, volta a A fazer
    b.prod.exec("UPDATE tickets SET status = 'criado', refused_at = NULL, refused_by_nome = NULL WHERE id = 's-aceite'");
    kanban(['sincronizar'], b);
    assert.equal(coluna(), 'a-fazer');
    assert.equal(b.dev.prepare("SELECT COUNT(*) AS n FROM kanban_cartoes WHERE origem_tipo = 'seguranca'").get().n, 3, 'nunca um segundo cartão');
  });

  test('o comecar, o resolver e o reabrir recusam o cartão e dizem o comando do ticket.mjs com --prod', () => {
    const b = bases();
    kanban(['sincronizar'], b);
    const n = cartaoDe(b.dev, 's-aceite').numero;
    const c = kanban(['comecar', 'KAN-' + n], b);
    assert.notEqual(c.codigo, 0);
    assert.match(c.err, new RegExp('KAN-' + n + ' vem do ticket de segurança da produção s-aceite: trata-se pelo scripts/ticket\\.mjs \\(a skill ticket\\), com o id do ticket de segurança da produção: node scripts/ticket\\.mjs comecar s-aceite --prod'));
    const r = kanban(['resolver', 'KAN-' + n, '--nota', 'Feito', '--sem-commit'], b);
    assert.match(r.err, /node scripts\/ticket\.mjs concluir s-aceite --nota "…" \(--commit <sha> \| --sem-commit\) --prod/);
    const a = kanban(['reabrir', 'KAN-' + n], b);
    assert.match(a.err, /reabrir é do admin, no back office de produção; daqui só uma nota: node scripts\/ticket\.mjs nota s-aceite --texto "…" --prod/);
    assert.equal(cartaoDe(b.dev, 's-aceite').coluna_id, 'a-fazer', 'nenhum mexeu no cartão');
    assert.match(kanban(['ver', 'KAN-' + n], b).out, /Origem: ticket de segurança s-aceite \(último estado visto: aceite\) — não está nesta base \(vive na produção\)/);
  });

  test('com --local não se leem tickets de segurança: os pedidos sincronizam como sempre', () => {
    const local = base();
    poeSeguranca(local, 'l-seg', ACEITE);
    const r = kanban(['sincronizar', '--local'], { local });
    assert.equal(r.codigo, 0, r.err);
    assert.doesNotMatch(r.out, /segurança/);
    assert.equal(cartaoDe(local, 'l-seg'), undefined);
  });
});
