// O «Email por confirmar» do Lab é um modelo de dados, e não um botão da
// pílula (KAN-537-2, decisão do Martinho a 2026-12-16): para testar no dev o
// ecrã «Confirma o teu email» sem esperar 7 dias nem mexer na base, o cenário
// email-por-confirmar (web/app/modelos-cenarios.js) pede, além dos dados do
// «Vazio», o estado da conta (o email por confirmar há 8 dias); o «Usar» dos
// modelos (POST /api/modelos/:id/usar, com conta: {emailPorConfirmarHa,
// palavra?}) aplica-o pelo teste.js:emailPorConfirmar no mesmo lote que troca
// os dados, e a palavra-passe, opcional, escreve-se na hora: vai para o hash
// da conta e nunca para o modelo guardado (qa_modelos). Só fora de produção,
// só numa conta de teste com dono. O menu da pílula já não tem o botão, e a
// rota /api/teste/email-por-confirmar saiu. Uma conta de teste com a
// palavra-passe que alguém lhe deu conta como qualquer conta com
// palavra-passe; as de antes de 2026-09-04, com um hash ao acaso que ninguém
// conhece, continuam a não contar.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

import { ambiente, pedir, resp, conta, auditoria } from './lib/api.js';
import { createSession } from '../worker/src/auth.js';
import { TERMS_VERSION } from '../worker/src/lib/http.js';
import { carregarTudo } from './arnes.js';
import { janelasFalsas } from './lib/dom.js';

const DIA = 86400000;
const CENARIO = 'email-por-confirmar';
const PW = 'Lab-teste-1';
let seq = 0;

/* Uma conta de teste do /test, escrita na base como o teste.js a cria: sem
   palavra-passe, por confirmar, criada agora, com dono.
   Recebe: env; extra (opcional) — {dono, pass, confirmada, criada}.
   Devolve: {id, email, token}. */
async function contaDeTeste(env, extra) {
  const o = Object.assign({ dono: '111', pass: '', confirmada: false, criada: Date.now() }, extra);
  const id = 'T' + String(++seq).padStart(7, '0');
  const email = 'teste-' + id.toLowerCase() + '@teste.rendorium.com';
  await env.DB.prepare(
    `INSERT INTO users (id, email, name, pass_hash, pass_salt, created_at, terms_version, terms_at, test_owner, email_verified_at)
     VALUES (?, ?, 'Conta de teste', ?, ?, ?, ?, 1, ?, ?)`
  ).bind(id, email, o.pass, o.pass ? 'c2FsdA==' : '', o.criada, TERMS_VERSION, o.dono, o.confirmada ? Date.now() : null).run();
  return { id, email, token: await createSession(env, id, 0) };
}

const linha = (env, id) => env.DB.prepare('SELECT created_at, email_verified_at, pass_hash FROM users WHERE id = ?').bind(id).first();

/* O modelo do cenário na lista da pessoa (o GET semeia-o, como a janela faz).
   Recebe: env; quem — a conta.
   Devolve: promessa do modelo ({id, tipo, cenario…}). */
async function modeloDoCenario(env, quem) {
  const l = await resp(pedir(env, quem, '/api/modelos?base=' + CENARIO));
  return l.modelos.find((m) => m.cenario === CENARIO);
}

/* «Usar» o modelo do cenário, como o cliente o manda.
   Recebe: env; quem — a conta; conta — o estado pedido; mid (opcional) — o id do modelo.
   Devolve: promessa da resposta (resp). */
async function usar(env, quem, contaPedida, mid) {
  const id = mid || (await modeloDoCenario(env, quem)).id;
  return resp(pedir(env, quem, '/api/modelos/' + id + '/usar', 'POST', { confirmar: 'substituir', entidades: [], conta: contaPedida }));
}

describe('o cenário «Email por confirmar»', () => {
  test('é de base, diz o que acontece, pede o email por confirmar há 8 dias e uma palavra-passe opcional, com os dados do «Vazio»', () => {
    const a = carregarTudo();
    const c = a.cenarioDeBase(CENARIO);
    assert.ok(c, 'o cenário existe');
    assert.equal(c.nome, 'Email por confirmar');
    assert.notEqual(c.base, false, 'de base: nasce a toda a gente, como o botão que substitui');
    assert.match(c.descricao, /^A conta fica vazia, no ecrã «Confirma o teu email»/);
    assert.match(c.descricao, /com uma palavra-passe, aparece também «Mudar a palavra-passe»\.$/);
    assert.deepEqual(JSON.parse(JSON.stringify(c.conta)), { emailPorConfirmarHa: 8, pedePalavraPasse: true });
    assert.equal(c.construir, a.cenVazio, 'os dados são os do «Vazio»');
    assert.ok(!JSON.stringify(c.conta).match(/palavra"\s*:/), 'o cenário não traz palavra-passe nenhuma');
    a.CW.user = { id: 'EU', name: 'Eu', email: 'teste-t1@teste.rendorium.com' };
    assert.ok(a.mdlIdsDeBase().includes(CENARIO), 'vai no ?base= da lista');
  });
});

describe('o «Usar» do modelo, no servidor', () => {
  test('recua o created_at, apaga a confirmação, e o portão fecha no pedido seguinte; fica na auditoria', async () => {
    const env = ambiente();
    const t = await contaDeTeste(env, { confirmada: true });
    assert.equal((await pedir(env, t, '/api/state')).status, 200, 'antes, a app abre');
    const r = await usar(env, t, { emailPorConfirmarHa: 8 });
    assert.equal(r.status, 200, JSON.stringify(r));
    const u = await linha(env, t.id);
    assert.ok(Math.abs(u.created_at - (Date.now() - 8 * DIA)) < 60000, 'criada há 8 dias');
    assert.equal(u.email_verified_at, null, 'o email volta a estar por confirmar');
    const estado = await resp(pedir(env, t, '/api/state'));
    assert.equal(estado.status, 403);
    assert.equal(estado.erro, 'email_por_confirmar', 'o portão do servidor fecha');
    const me = await resp(pedir(env, t, '/api/me'));
    assert.equal(me.status, 200, 'a sessão continua');
    assert.ok(me.confirmarAte < Date.now(), 'os 7 dias já passaram');
    assert.equal(me.temPalavraPasse, false, 'sem palavra-passe no pedido, a conta continua sem ela');
    const a = (await auditoria(env)).find((x) => x.acao === 'teste.email');
    assert.ok(a, 'a linha na auditoria');
    assert.equal(a.alvo, t.id);
  });

  test('com uma palavra-passe: o /api/me diz temPalavraPasse, e mudar a palavra-passe pede-a e funciona com ela', async () => {
    const env = ambiente();
    const t = await contaDeTeste(env);
    assert.equal((await usar(env, t, { emailPorConfirmarHa: 8, palavra: PW })).status, 200);
    const me = await resp(pedir(env, t, '/api/me'));
    assert.equal(me.temPalavraPasse, true, 'o «Mudar a palavra-passe» do ecrã aparece');
    const semPw = await resp(pedir(env, t, '/api/me', 'DELETE', { confirm: 'APAGAR' }));
    assert.equal(semPw.status, 401);
    assert.equal(semPw.error, 'Escreve a tua palavra-passe.', 'é a palavra-passe que falta, não a sessão');
    const errada = await resp(pedir(env, t, '/api/me/password', 'POST', { current: 'Outra-coisa-9', next: 'Nova-palavra-2' }));
    assert.equal(errada.status, 401, 'a atual pede-se, e errada não passa');
    const certa = await resp(pedir(env, t, '/api/me/password', 'POST', { current: PW, next: 'Nova-palavra-2' }));
    assert.equal(certa.status, 200, 'no portão, com a que se escreveu no «Usar»');
  });

  test('nenhuma palavra-passe fica no modelo guardado: nem no cenário, nem depois de o atualizar, nem na auditoria', async () => {
    const env = ambiente();
    const t = await contaDeTeste(env);
    const m = await modeloDoCenario(env, t);
    assert.equal((await usar(env, t, { emailPorConfirmarHa: 8, palavra: PW }, m.id)).status, 200);
    const tudo = async () => JSON.stringify((await env.DB.prepare('SELECT * FROM qa_modelos').all()).results);
    assert.ok(!(await tudo()).includes(PW), 'a qa_modelos não tem a palavra-passe');
    assert.notEqual((await linha(env, t.id)).pass_hash, PW, 'na conta fica o hash, não o texto');
    // «Atualizar» grava os dados da conta no modelo: o estado da conta (e a palavra-passe) não vai
    await env.DB.prepare('UPDATE users SET email_verified_at = ? WHERE id = ?').bind(Date.now(), t.id).run();
    const at = await resp(pedir(env, t, '/api/modelos/' + m.id + '/atualizar', 'POST', { nome: 'Email por confirmar' }));
    assert.equal(at.status, 200, JSON.stringify(at));
    assert.ok(!(await tudo()).includes(PW), 'nem depois de atualizado');
    assert.ok(!JSON.stringify(await auditoria(env)).includes(PW), 'nem na auditoria');
  });

  test('um pedido que não se confere é 400, e nada muda: nem a conta, nem os dados', async () => {
    const env = ambiente();
    const t = await contaDeTeste(env);
    await env.DB.prepare("INSERT INTO houses (id, owner_id, data, updated_at, deleted) VALUES ('casa-t', ?, '{\"id\":\"casa-t\"}', 1, 0)").bind(t.id).run();
    const antes = await linha(env, t.id);
    for (const pedido of [{ emailPorConfirmarHa: 8, palavra: 'curta' }, { emailPorConfirmarHa: 31 }, { emailPorConfirmarHa: -1 },
      { emailPorConfirmarHa: '8' }, { emailPorConfirmarHa: 8, palavra: 12345678 }, 'oito', null]) {
      const r = await usar(env, t, pedido);
      assert.equal(r.status, 400, JSON.stringify(pedido));
    }
    assert.match((await usar(env, t, { emailPorConfirmarHa: 8, palavra: 'curta' })).error, /8 caracteres/);
    assert.deepEqual(await linha(env, t.id), antes);
    assert.ok(await env.DB.prepare("SELECT id FROM houses WHERE id = 'casa-t'").first(), 'os dados ficam: o lote não correu');
  });

  test('um modelo gravado não muda o estado da conta (400)', async () => {
    const env = ambiente();
    const t = await contaDeTeste(env);
    const g = await resp(pedir(env, t, '/api/modelos', 'POST', { nome: 'Gravado' }));
    assert.equal(g.status, 201);
    const antes = await linha(env, t.id);
    const r = await usar(env, t, { emailPorConfirmarHa: 8 }, g.modelo.id);
    assert.equal(r.status, 400);
    assert.match(r.error, /Só um cenário muda o estado da conta/);
    assert.deepEqual(await linha(env, t.id), antes);
  });

  test('numa conta que não é de teste, ou de teste sem dono, recusa e nada muda', async () => {
    const env = ambiente();
    const normal = await conta(env, 'Maria');
    const antes = await linha(env, normal.id);
    const m = await modeloDoCenario(env, normal);
    assert.equal((await usar(env, normal, { emailPorConfirmarHa: 8 }, m.id)).status, 403);
    assert.deepEqual(await linha(env, normal.id), antes, 'uma conta a sério não se mexe');
    const orfa = await contaDeTeste(env, { dono: null });
    const antesOrfa = await linha(env, orfa.id);
    const r = await usar(env, orfa, { emailPorConfirmarHa: 8 });
    assert.equal(r.status, 403);
    assert.match(r.error, /não tem dono registado/);
    assert.deepEqual(await linha(env, orfa.id), antesOrfa);
  });

  test('em produção não existe: sem ENV_NAME, ou com o producao de um wrangler local, é 404', async () => {
    for (const ENV_NAME of [undefined, 'producao']) {
      const env = ambiente({ ENV_NAME });
      const t = await contaDeTeste(env);
      const antes = await linha(env, t.id);
      const r = await pedir(env, t, '/api/modelos/qualquer/usar', 'POST', { confirmar: 'substituir', entidades: [], conta: { emailPorConfirmarHa: 8, palavra: PW } });
      assert.equal(r.status, 404, String(ENV_NAME));
      assert.deepEqual(await linha(env, t.id), antes);
    }
  });

  test('a rota antiga saiu: POST /api/teste/email-por-confirmar já não muda nada', async () => {
    const env = ambiente();
    const t = await contaDeTeste(env, { confirmada: true });
    const antes = await linha(env, t.id);
    assert.equal((await pedir(env, t, '/api/teste/email-por-confirmar', 'POST', {})).status, 404);
    assert.deepEqual(await linha(env, t.id), antes);
  });
});

describe('a palavra-passe das contas de teste', () => {
  // o pass_hash das contas de teste de antes do dd4d893: 48 algarismos hexadecimais ao acaso
  const AO_ACASO = 'a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718';

  test('uma de antes de 2026-09-04, com o hash ao acaso, continua sem palavra-passe que se peça', async () => {
    const env = ambiente();
    const velha = await contaDeTeste(env, { pass: AO_ACASO });
    assert.equal((await resp(pedir(env, velha, '/api/me'))).temPalavraPasse, false);
    const define = await resp(pedir(env, velha, '/api/me/password', 'POST', { next: 'Nova-palavra-2' }));
    assert.equal(define.status, 200, 'define uma sem a atual, que ninguém sabe');
    const outra = await contaDeTeste(env, { pass: AO_ACASO });
    const apaga = await resp(pedir(env, outra, '/api/me', 'DELETE', { confirm: 'APAGAR' }));
    assert.equal(apaga.status, 200, 'e apaga-se sem ela, como antes');
  });

  test('numa conta normal nada muda: o hash ao acaso não é uma exceção fora das de teste', async () => {
    const env = ambiente();
    const normal = await conta(env, 'Maria', { pass: 'Certa-palavra-1' });
    await env.DB.prepare('UPDATE users SET pass_hash = ? WHERE id = ?').bind(AO_ACASO, normal.id).run();
    assert.equal((await resp(pedir(env, normal, '/api/me'))).temPalavraPasse, true);
    assert.equal((await pedir(env, normal, '/api/me/password', 'POST', { next: 'Nova-palavra-2' })).status, 401);
  });
});

describe('o Lab no cliente', () => {
  /* A app com a nuvem e uma sessão, a API e as janelas observáveis, e o
     modelo do cenário (e o «Exemplo completo») na lista.
     Recebe: email — o da conta.
     Devolve: {a, chamadas, abertas, recargas, campos}. */
  function lab(email) {
    const a = carregarTudo();
    a.CW.user = { id: 'EU', name: 'Eu', email };
    const chamadas = [], recargas = [];
    a.api = (m, rota, corpo) => { chamadas.push([m, rota, corpo === undefined ? undefined : JSON.parse(JSON.stringify(corpo))]); return Promise.resolve({ ok: true }); };
    a.location.reload = () => { recargas.push(1); };
    a.pushNow = () => Promise.resolve();
    a.mdlPorEnviar = () => 0;
    a.pullNow = () => Promise.resolve();
    a.toast = () => {};
    const abertas = janelasFalsas(a);
    a.mdlLista.modelos = [
      { id: 'me', tipo: 'cenario', cenario: CENARIO, nome: null, ordem: 0, origem: 'base', criadoEm: 1, resumo: null },
      { id: 'mx', tipo: 'cenario', cenario: 'exemplo', nome: null, ordem: 1, origem: 'base', criadoEm: 2, resumo: null },
    ];
    const campos = { mdl_usar_pw: { value: '' }, mdl_usar_e: { textContent: '' }, mdl_usar_ok: { disabled: false, textContent: '' } };
    a.document.getElementById = (id) => campos[id] || null;
    return { a, chamadas, abertas, recargas, campos };
  }
  const rotulos = (h) => [...h.matchAll(/<button\b[^>]*>([\s\S]*?)<\/button>/g)].map((m) => m[1].replace(/<svg[\s\S]*?<\/svg>/g, '').trim());

  test('o menu da pílula já não tem «Email por confirmar», numa conta de teste; tem os «Modelos de dados»', () => {
    const { a } = lab('teste-t1@teste.rendorium.com');
    const h = a.qaHtmlMenu(0);
    assert.ok(!rotulos(h).includes('Email por confirmar'));
    assert.ok(rotulos(h).includes('Modelos de dados'));
    assert.doesNotMatch(h, /qa-menu-email|mdlEmailPorConfirmar\(\)/);
    assert.equal(typeof a.mdlEnviarEmailPorConfirmar, 'undefined', 'a janela antiga saiu');
  });

  test('«Usar» o modelo diz o que acontece à conta e pede a palavra-passe, opcional', () => {
    const { a, abertas } = lab('teste-t1@teste.rendorium.com');
    a.mdlUsar('me');
    const L = abertas.at(-1);
    assert.equal(L.t, 'Substituir os dados?');
    assert.match(L.b, /A conta fica também com o email por confirmar há 8 dias e abre no ecrã «Confirma o teu email»\./);
    assert.match(L.b, /<label>Palavra-passe<input type="password" id="mdl_usar_pw" autocomplete="new-password" placeholder="Opcional"><\/label>/);
    assert.match(L.b, /Com uma palavra-passe, o ecrã mostra também «Mudar a palavra-passe»\. Sem ela, só «Terminar sessão nos outros aparelhos»\./);
    assert.doesNotMatch(L.b, /\sstyle=|\son[a-z]+=/);
    // um modelo sem estado da conta fica como era
    a.mdlUsar('mx');
    assert.doesNotMatch(abertas.at(-1).b, /mdl_usar_pw|email por confirmar/);
    assert.match(abertas.at(-1).b, /Ficas na mesma conta e na mesma sessão\./);
  });

  test('o sim confere a palavra-passe, manda o estado da conta com o usar e recarrega; sem ela, vai só o estado', async () => {
    const { a, chamadas, recargas, campos } = lab('teste-t1@teste.rendorium.com');
    const usos = () => chamadas.filter((c) => c[1] === '/api/modelos/me/usar');
    // fraca: o erro fica na janela, sem pedir nada
    a.mdlUsar('me');
    campos.mdl_usar_pw.value = 'curta';
    await a.mdlConfirmarUsar('me');
    assert.match(campos.mdl_usar_e.textContent, /8 caracteres/);
    assert.equal(usos().length, 0);
    // vazia: só o email por confirmar
    campos.mdl_usar_pw.value = '';
    await a.mdlConfirmarUsar('me');
    assert.equal(usos().length, 1);
    assert.equal(usos()[0][0], 'POST');
    assert.equal(usos()[0][2].confirmar, 'substituir');
    assert.ok(Array.isArray(usos()[0][2].entidades), 'os dados do «Vazio» vão como os de qualquer cenário');
    assert.deepEqual(usos()[0][2].conta, { emailPorConfirmarHa: 8 });
    assert.equal(recargas.length, 1, 'a app recarrega, e abre no ecrã do email');
    // com uma palavra-passe forte: vai no pedido
    a.mdlUsar('me');
    campos.mdl_usar_pw.value = PW;
    await a.mdlConfirmarUsar('me');
    assert.deepEqual(usos()[1][2].conta, { emailPorConfirmarHa: 8, palavra: PW });
    assert.equal(recargas.length, 2);
    // um modelo sem estado da conta não manda conta nem recarrega
    a.mdlUsar('mx');
    await a.mdlConfirmarUsar('mx');
    const x = chamadas.find((c) => c[1] === '/api/modelos/mx/usar');
    assert.ok(x && !('conta' in x[2]));
    assert.equal(recargas.length, 2);
  });

  test('numa conta normal o modelo não se usa', () => {
    const { a, abertas } = lab('maria@exemplo.pt');
    a.mdlUsar('me');
    assert.equal(abertas.length, 0);
  });
});
