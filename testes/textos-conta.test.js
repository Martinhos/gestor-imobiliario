// O que lê quem entra, cria conta, recebe um email ou aceita os Termos: as
// recusas da entrada dizem o que fazer e a quem escrever, os emails dizem
// porque chegaram e o que fazer com eles (no texto e no HTML), e os ecrãs da
// conta não deixam ninguém a meio. As contas do servidor correm contra o SQL
// a sério (testes/lib/bd.js), e o fetch do Google e o do Resend são falsos.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto, createHash, generateKeyPairSync, sign as assinarNode } from 'node:crypto';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

import { ambiente, conta, pedir } from './lib/api.js';
import { carregarTudo, repor } from './arnes.js';
import { TERMS_VERSION } from '../worker/src/lib/http.js';
import { paginaLegal } from '../worker/src/legal-vista.js';
import { avisarTermos } from '../worker/src/lib/avisos-termos.js';
import {
  REMETENTES, emailPedidoRecebido, emailConfirmarEmail, emailEmailMudou, emailReporPassword, emailRespostaPedido, emailPedidoVerConta,
  cartaConfirmarEmail, cartaReporPassword, cartaRecuperarEquipa, cartaRespostaPedido, cartaAtrasos, cartaEmailMudou, cartaTermos,
} from '../worker/src/lib/correio.js';

const EMAIL_DO_SUPORTE = REMETENTES.suporte.responderA;
const PASS = 'Certa#2026';
const fetchDeAntes = globalThis.fetch;
afterEach(() => { globalThis.fetch = fetchDeAntes; });

/* O que se lê num email em HTML: sem etiquetas, com as entidades desfeitas e
   os espaços juntos.
   Recebe: html — o email.
   Devolve: o texto visível. */
const visivel = (html) => html.replace(/<!--[\s\S]*?-->/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<title>[\s\S]*?<\/title>/, '')
  .replace(/<br>/g, ' ').replace(/<[^>]+>/g, ' ')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ');

// Recebe: c — a carta ({html, texto}). Devolve: as duas versões, já em texto.
const versoes = (c) => [c.texto, visivel(c.html)];

const app = carregarTudo();
afterEach(() => repor(app));

// Espera que as promessas pendentes andem. Devolve: a promessa.
const andar = () => new Promise((r) => setTimeout(r, 0));

// cada pedido sem sessão vem de um IP novo: o limite por IP não se mete
let ips = 0;

/* Um POST sem sessão às rotas da entrada, fora de produção.
   Recebe: env; rota; corpo.
   Devolve: a promessa de {status, ...o JSON}. */
async function entrada(env, rota, corpo) {
  const r = await pedir(env, null, rota, 'POST', corpo, { 'CF-Connecting-IP': '10.12.' + (++ips % 250) + '.' + ips, 'X-Rendorium-Token': '1' });
  let j = null;
  try { j = await r.json(); } catch (e) {}
  return Object.assign({ status: r.status }, j || {});
}

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwk = Object.assign(publicKey.export({ format: 'jwk' }), { kid: 'kt', alg: 'RS256', use: 'sig' });

/* Um ID token do Google assinado com a chave deste ficheiro, e o fetch das
   chaves públicas a responder com ela.
   Recebe: extra — o que troca no conteúdo ({sub, email, aud, exp…}).
   Devolve: o token (texto). */
function tokenDoGoogle(extra) {
  globalThis.fetch = async () => new Response(JSON.stringify({ keys: [jwk] }), { status: 200 });
  const b64u = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const agora = Math.floor(Date.now() / 1000);
  const corpo = Object.assign({ iss: 'https://accounts.google.com', aud: 'cid', exp: agora + 600, iat: agora, sub: 'g-1', email: 'g@exemplo.pt', email_verified: true, name: 'G' }, extra);
  const t = b64u({ alg: 'RS256', kid: 'kt', typ: 'JWT' }) + '.' + b64u(corpo);
  return t + '.' + assinarNode('sha256', Buffer.from(t), privateKey).toString('base64url');
}

describe('KAN-400: as recusas que só o suporte resolve dizem a quem escrever', () => {
  const SUSPENSA = 'Esta conta está suspensa. Para saberes porquê e o que podes fazer, escreve para ' + EMAIL_DO_SUPORTE + '.';

  test('com as contas todas ocupadas, o registo diz o que fazer; com lugar, cria a conta', async () => {
    const env = ambiente({ MAX_USERS: '1' });
    const nova = (email) => entrada(env, '/api/auth/register', { email, password: PASS, terms: TERMS_VERSION });
    assert.equal((await nova('a@exemplo.pt')).status, 201);
    const r = await nova('b@exemplo.pt');
    assert.equal(r.status, 503);
    assert.equal(r.error, 'O Rendorium chegou ao limite de contas que pode ter por agora. Tenta daqui a uns dias, ou escreve para ' + EMAIL_DO_SUPORTE + ' a pedir uma conta.');
  });

  test('a conta suspensa diz a quem escrever, só a quem prova ser o dono', async () => {
    const env = ambiente({ GOOGLE_CLIENT_ID: 'cid' });
    const A = await conta(env, 'Ana', { pass: PASS });
    await env.DB.prepare('UPDATE users SET suspended_at = 1 WHERE id = ?').bind(A.id).run();
    const certa = await entrada(env, '/api/auth/login', { email: A.email, password: PASS });
    assert.equal(certa.status, 403);
    assert.equal(certa.error, SUSPENSA);
    // quem só adivinha o email lê o mesmo que leria com um email sem conta
    const errada = await entrada(env, '/api/auth/login', { email: A.email, password: 'Errada#2026' });
    const semConta = await entrada(env, '/api/auth/login', { email: 'ninguem@exemplo.pt', password: 'Errada#2026' });
    assert.deepEqual(errada, semConta);
    assert.equal(errada.error, 'Email ou palavra-passe errados.');
    // e pelo Google, que também prova quem é
    const google = await entrada(env, '/api/auth/google', { credential: tokenDoGoogle({ email: A.email }) });
    assert.equal(google.status, 403);
    assert.equal(google.error, SUSPENSA);
  });
});

describe('KAN-394: cada email da conta diz o que fazer a quem não o pediu', () => {
  const URL_ = 'https://app.rendorium.com/?x=abc';

  test('o de confirmar leva a apagar a conta, porque ela já existe; nunca manda ignorar', () => {
    for (const t of versoes(cartaConfirmarEmail(URL_))) {
      assert.ok(t.includes('Se não foste tu a criar esta conta, toca em «Não fui eu». Abre-se uma página onde podes apagá-la logo.'), t);
      assert.doesNotMatch(t, /ignora/);
    }
    for (const t of versoes(cartaConfirmarEmail(URL_, true))) {
      assert.ok(t.includes('Se não pediste esta mudança, responde a este email. A equipa revê a mudança e fala contigo.'), t);
      assert.doesNotMatch(t, /criar esta conta|ignora/);
    }
    // a resposta tem de chegar a alguém
    assert.equal(REMETENTES.maquina.responderA, EMAIL_DO_SUPORTE);
  });

  test('os de repor e de recuperar dizem uma vez só que se pode ignorar, e o que fica na mesma', () => {
    for (const t of versoes(cartaReporPassword(URL_))) {
      assert.ok(t.includes('Se não pediste isto, ignora este email: a palavra-passe fica como está.'), t);
      assert.equal(t.match(/ignora/g).length, 1);
    }
    for (const t of versoes(cartaRecuperarEquipa(URL_))) assert.equal(t.match(/ignora/g).length, 1);
  });

  test('nenhum email leva a frase genérica, nem um rodapé vazio', () => {
    for (const c of [cartaConfirmarEmail(URL_), cartaReporPassword(URL_), cartaRecuperarEquipa(URL_), cartaEmailMudou('b@exemplo.pt'), cartaTermos({})]) {
      for (const t of versoes(c)) assert.doesNotMatch(t, /sem o teu clique|Se não foste tu, ignora —|undefined/);
      assert.match(c.html, /<td class="rd-rodape"[^>]*>[^<]+<\/td>/);
    }
  });
});

describe('KAN-296: a recusa do Google diz o que fazer, sem a razão técnica', () => {
  const FRASE = 'O Google não confirmou a tua conta. Toca outra vez em «Continuar com o Google». Se continuar a falhar, entra com o email e a palavra-passe.';
  const TECNICO = /token|fornecedor|audiência|emissor|assinatura|identificador/i;

  test('no servidor, cada razão de recusa dá a mesma frase, e a razão vai à parte', async () => {
    const env = ambiente({ GOOGLE_CLIENT_ID: 'cid' });
    const agora = Math.floor(Date.now() / 1000);
    for (const [troca, razao] of [[{ aud: 'outro' }, 'audiência inválida'], [{ iss: 'x' }, 'emissor inválido'],
      [{ exp: agora - 600 }, 'token expirado'], [{ iat: agora + 900 }, 'token do futuro'], [{ email_verified: false }, 'email não confirmado no fornecedor']]) {
      const r = await entrada(env, '/api/auth/google', { credential: tokenDoGoogle(troca) });
      assert.deepEqual(r, { status: 401, error: FRASE, erro: 'google: ' + razao });
    }
    const sem = await entrada(env, '/api/auth/google', {});
    assert.deepEqual(sem, { status: 400, error: FRASE, erro: 'google: pedido sem token' });
    // o token bom continua a entrar
    assert.equal((await entrada(env, '/api/auth/google', { credential: tokenDoGoogle() })).status, 200);
  });

  test('sem o Google configurado, ou sem email na conta Google, diz como entrar', async () => {
    const semId = await entrada(ambiente(), '/api/auth/google', { credential: 'x' });
    assert.deepEqual(semId, { status: 400, error: 'A entrada com o Google não está disponível neste momento. Entra com o email e a palavra-passe.' });
    const semEmail = await entrada(ambiente({ GOOGLE_CLIENT_ID: 'cid' }), '/api/auth/google', { credential: tokenDoGoogle({ email: '' }) });
    assert.equal(semEmail.status, 400);
    assert.match(semEmail.error, /Cria a conta com um email e uma palavra-passe\./);
    assert.doesNotMatch(semEmail.error, TECNICO);
  });

  test('no browser, o ecrã de entrada mostra a frase e a equipa recebe a razão', async () => {
    const relatos = [];
    app.reportErr = (m, d) => relatos.push([m, d]);
    app.api = () => Promise.reject(Object.assign(new Error('Token rejeitado: audiência inválida'), { status: 401, erro: 'google: audiência inválida' }));
    app.socialLogin('google', { credential: 'a.b.c' });
    await andar();
    assert.equal(app.document.getElementById('cwa_err').textContent, FRASE);
    assert.deepEqual(relatos, [['Entrada com o Google: o servidor recusou o token', 'google: audiência inválida']]);
    // uma recusa que não é do token diz a frase dela, e não se relata
    app.api = () => Promise.reject(Object.assign(new Error('Esta conta está suspensa.'), { status: 403 }));
    app.socialLogin('google', { credential: 'a.b.c' });
    await andar();
    assert.equal(app.document.getElementById('cwa_err').textContent, 'Esta conta está suspensa.');
    assert.equal(relatos.length, 1);
  });
});

describe('KAN-293: um email que pede resposta não chega de «no-reply»', () => {
  test('o pedido de ajuda, a confirmação do email e a mudança dele saem do suporte; o de repor continua na máquina', async () => {
    const env = { RESEND_API_KEY: 'k' }, ID = 'ab12cd34-e5f6-7890-abcd-ef1234567890', para = 'a@exemplo.pt';
    const enviados = [];
    globalThis.fetch = async (u, o) => { enviados.push(JSON.parse(o.body)); return new Response('{"id":"x"}', { status: 200 }); };
    await emailPedidoRecebido(env, para, ID, 'O gráfico não aparece');
    await emailRespostaPedido(env, para, 'O gráfico não aparece', 'Já está.', ID);
    await emailPedidoVerConta(env, para, ID, 'O gráfico não aparece');
    await emailConfirmarEmail(env, para, 'https://x.pt/?confirmar=a');
    await emailEmailMudou(env, para, 'b@exemplo.pt');
    await emailReporPassword(env, para, 'https://x.pt/?repor=a');
    assert.equal(enviados.length, 6);
    for (const c of enviados) {
      const pede = /responde a este email|responderes a este email/.test(c.text);
      assert.equal(/no-reply@/.test(c.from), !pede, c.subject + ' · ' + c.from);
      assert.equal(c.reply_to, EMAIL_DO_SUPORTE);
    }
    assert.match(enviados[5].from, /no-reply@/);
    for (const c of enviados.slice(0, 3)) for (const t of [c.text, visivel(c.html)]) {
      assert.ok(t.includes('Se responderes a este email, a resposta chega ao suporte.'), t);
    }
  });
});

describe('KAN-292: o assunto da resposta separa o número do que a pessoa escreveu', () => {
  test('com o mesmo « · » do corpo, e sem separador a mais quando falta um dos dois', () => {
    const c = cartaRespostaPedido({}, 'O gráfico das rendas não aparece', 'Já está.', '1a2b3c4d-0000-4000-8000-000000000000');
    assert.equal(c.assunto, 'Respondemos ao teu pedido #1A2B3C4D · O gráfico das rendas não aparece');
    for (const t of versoes(c)) assert.ok(t.includes('#1A2B3C4D · O gráfico das rendas não aparece'), t);
    assert.equal(cartaRespostaPedido({}, '', 'Já está.', 'T1').assunto, 'Respondemos ao teu pedido #T1');
    assert.equal(cartaRespostaPedido({}, 'Ajuda', 'Já está.').assunto, 'Respondemos ao teu pedido: Ajuda');
    assert.equal(cartaRespostaPedido({}, '', 'Já está.').assunto, 'Respondemos ao teu pedido');
  });
});

describe('KAN-291: o email dos atrasos diz o que falta confirmar, e não que a pessoa deve', () => {
  const euros = (t) => t.replace(/[\u202f\u00a0]/g, ' ');
  const renda = { casa: 'Casa Soure', casaId: 'h', descricao: 'Renda de Ana', data: '2026-10-08', montante: 600, fluxo: 'in', datas: ['2026-10-08'] };
  const imi = { casa: 'Casa Soure', casaId: 'h', descricao: 'IMI', data: '2026-11-30', montante: 300, fluxo: 'out', datas: ['2026-11-30'] };

  test('o assunto diz se é a receber ou a pagar, quantos são e desde quando', () => {
    assert.equal(cartaAtrasos({}, [renda], []).assunto, 'Falta confirmar 1 recebimento de 08/10/2026');
    assert.equal(cartaAtrasos({}, [imi], []).assunto, 'Falta confirmar 1 pagamento de 30/11/2026');
    assert.equal(cartaAtrasos({}, [imi], [renda]).assunto, 'Falta confirmar 2 movimentos, desde 08/10/2026');
    for (const t of versoes(cartaAtrasos({}, [renda], []))) {
      assert.ok(t.includes('a app ainda não sabe se aconteceu. Se já foi recebido ou pago, confirma-o nos Planeados.'), t);
      assert.doesNotMatch(t, /\bTens\b/);
    }
  });

  test('três rendas do mesmo contrato contam-se como três, com o total e as datas', () => {
    const tres = { ...renda, datas: ['2026-10-08', '2026-11-08', '2026-12-08'] };
    const c = cartaAtrasos({}, [tres], []);
    assert.equal(c.assunto, 'Falta confirmar 3 recebimentos, desde 08/10/2026');
    assert.ok(euros(c.texto).includes('- Renda de Ana · previsto para 08/10/2026, 08/11/2026 e 08/12/2026 · 1 800,00 € a receber (3 × 600,00 €)'), c.texto);
    assert.match(c.texto, /\nNovos em atraso\n/);
    const h = euros(visivel(c.html));
    assert.ok(h.includes('Previsto para 08/10/2026, 08/11/2026 e 08/12/2026'), h);
    assert.match(h, /1 800,00 €\s+a receber\s+3 × 600,00 €/);
    const cinco = { ...renda, datas: ['2026-08-08', '2026-09-08', '2026-10-08', '2026-11-08', '2026-12-08'] };
    assert.match(cartaAtrasos({}, [cinco], []).texto, /previsto para 08\/08\/2026 e mais 4 datas/);
  });
});

describe('KAN-288: aceitar os termos novos diz o que se fez', () => {
  test('o aviso é «Termos aceites.»; se não se registou, o erro fica no ecrã e não há aviso', async () => {
    const avisos = [];
    app.toast = (t) => avisos.push(t);
    app.lockScroll = () => {};
    app.api = () => Promise.resolve({});
    app.CW.acceptTerms();
    await andar();
    assert.deepEqual(avisos, ['Termos aceites.']);
    app.api = () => Promise.reject(new Error('Sem ligação ao servidor.'));
    app.CW.acceptTerms();
    await andar();
    assert.equal(avisos.length, 1);
    assert.equal(app.document.getElementById('cwt_err').textContent, 'Sem ligação ao servidor.');
  });
});

describe('KAN-284: na entrada diz-se «o Google», como no botão', () => {
  test('uma conta sem palavra-passe manda para o botão pelo nome dele', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana');
    await env.DB.prepare("UPDATE users SET pass_hash = '', pass_salt = '', google_sub = 'g' WHERE id = ?").bind(A.id).run();
    const r = await entrada(env, '/api/auth/login', { email: A.email, password: PASS });
    assert.deepEqual(r, { status: 401, error: 'Esta conta entra com o Google. Toca em «Continuar com o Google».' });
  });

  test('no browser, abrir o Google e a falha a abri-lo', async () => {
    app.CW.user = null;
    app.authCfg = { google: 'cid', ambiente: 'dev' };
    app.document.head.children.length = 0;
    app.loadSocial();
    await andar();
    assert.match(app.document.getElementById('cwa_gbtn').innerHTML, /Continuar com o Google/);
    app.CW.entrarComGoogleNoBrowser();
    const msg = () => app.document.getElementById('cwa_gapp_msg').textContent;
    assert.equal(msg(), 'A abrir o Google…');
    app.document.head.children[0].onerror();
    assert.equal(msg(), 'Não foi possível abrir o Google. Confirma que tens internet e tenta de novo.');
  });
});

describe('KAN-271: «Esqueci-me da palavra-passe» tira o erro da tentativa anterior', () => {
  const el = (id) => app.document.getElementById(id);
  const depoisDeErrar = () => {
    el('cwa_err').textContent = 'Email ou palavra-passe errados.';
    el('cwa_info').textContent = '';
  };

  test('com o email escrito, fica só a confirmação', async () => {
    depoisDeErrar();
    el('cwa_email').value = 'ana@exemplo.pt';
    app.api = () => Promise.resolve({ msg: 'Se esse email tiver conta, recebes lá uma ligação para repor a palavra-passe.' });
    app.CW.esqueci();
    assert.equal(el('cwa_err').textContent, '', 'sai logo, sem esperar pela resposta');
    await andar();
    assert.equal(el('cwa_err').textContent, '');
    assert.match(el('cwa_info').textContent, /^Se esse email tiver conta, recebes lá/);
  });

  test('sem email, fica só o erro do campo e não se pede nada', async () => {
    depoisDeErrar();
    el('cwa_email').value = '';
    const campos = [];
    app.falhaCampo = (id, msg) => { campos.push([id, msg]); };
    app.api = () => { throw new Error('não se pede'); };
    app.CW.esqueci();
    assert.equal(el('cwa_err').textContent, '');
    assert.deepEqual(campos, [['cwa_email', 'Escreve o email da tua conta: é para lá que vai a ligação.']]);
  });

  test('sem rede, diz o que fazer', async () => {
    depoisDeErrar();
    el('cwa_email').value = 'ana@exemplo.pt';
    app.api = () => Promise.reject(new Error('x'));
    app.CW.esqueci();
    await andar();
    assert.equal(el('cwa_info').textContent, 'Não foi possível pedir a ligação. Tenta daqui a pouco.');
  });
});

describe('KAN-270: o ecrã da palavra-passe nova tem o que o registo tem', () => {
  const el = (id) => app.document.getElementById(id);

  test('o servidor diz o email só a quem gastou a ligação', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana');
    const t = 'a'.repeat(64);
    const agora = Date.now();
    await env.DB.prepare('INSERT INTO password_resets (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
      .bind(createHash('sha256').update(t).digest('hex'), A.id, agora, agora + 60000).run();
    const repor = async (x) => { const r = await pedir(env, null, '/api/auth/repor/confirmar', 'POST', { t: x, password: 'Nova#20261' }); return [r.status, await r.json()]; };
    assert.deepEqual(Object.keys((await repor('b'.repeat(64)))[1]), ['error']);
    assert.deepEqual(await repor(t), [200, { ok: true, email: A.email }]);
    const outra = await repor(t);
    assert.deepEqual([outra[0], Object.keys(outra[1])], [410, ['error']], 'a mesma ligação, outra vez, já não o diz');
  });

  test('os campos: «Mostrar» nos dois e a caixa dos requisitos', () => {
    const h = app.camposDeRepor();
    assert.equal(h.match(/>Mostrar<\/button>/g).length, 2);
    assert.match(h, /aria-controls="rp_1"/);
    assert.match(h, /aria-controls="rp_2"/);
    assert.match(h, /id="rp_req" class="ent-reqs"/);
  });

  test('guardar leva o email para a entrada, e um segundo Enter não gasta a ligação outra vez', async () => {
    app.CW.user = null;
    app.CW._reporToken = 'c'.repeat(64);
    app.CW.showAuthMode = 'register';
    el('rp_1').value = el('rp_2').value = 'Nova#20261';
    el('cwa_email').value = '';
    let pedidos = 0;
    app.api = (m, rota) => { if (/repor/.test(rota)) pedidos++; return Promise.resolve({ ok: true, email: 'ana@exemplo.pt' }); };
    app.CW.reporConfirmar();
    app.CW.reporConfirmar();
    await andar();
    assert.equal(pedidos, 1);
    assert.equal(app.CW.showAuthMode, 'login');
    assert.equal(el('cwa_email').value, 'ana@exemplo.pt');
    assert.equal(el('cwa_info').textContent, 'Palavra-passe mudada. Entra com a nova.');
  });

  test('a entrada depois de sair traz o email da conta, e o que já estava escrito manda', () => {
    app.CW.user = null;
    el('cwa_email').value = '';
    app.CW._emailDaEntrada = 'ana@exemplo.pt';
    app.showAuth();
    assert.equal(el('cwa_email').value, 'ana@exemplo.pt');
    el('cwa_email').value = 'rui@exemplo.pt';
    app.showAuth();
    assert.equal(el('cwa_email').value, 'rui@exemplo.pt');
    app.CW._emailDaEntrada = '';
  });

  test('terminar a sessão deixa o email na entrada, e não o deixa se os dados saem ou se não é a pessoa da conta', () => {
    const sair = (o) => { app.CW.user = { id: 'u1', name: 'Ana', email: 'ana@exemplo.pt' }; app.CW._emailDaEntrada = ''; app.encerrarSessao(o); return app.CW._emailDaEntrada; };
    assert.equal(sair({}), 'ana@exemplo.pt');
    assert.equal(sair({ apagarDados: true }), '');
    assert.equal(sair({ outraPessoa: true }), '');
    app.CW._emailDaEntrada = '';
  });

  test('o email escrito antes de entrar não volta quando a conta sai do aparelho', () => {
    app.CW.user = null;
    app.showAuth();
    el('cwa_email').value = 'ana@exemplo.pt';
    app.authEl.style.display = 'none';   // entrou: o ecrã fica escondido, com o campo escrito
    app.CW._emailDaEntrada = '';         // saiu com «Não, apagar daqui»
    el('cwa_email').value = 'ana@exemplo.pt';
    const antes = app.authEl.innerHTML;
    const campo = el('cwa_email'); let escrito = null;
    Object.defineProperty(campo, 'value', { configurable: true, get: () => 'ana@exemplo.pt', set: (v) => { escrito = v; } });
    try { app.showAuth(); } finally { delete campo.value; campo.value = ''; }
    assert.ok(antes);
    assert.equal(escrito, null, 'não se volta a escrever');
    assert.equal(app.authEl.style.display, 'flex');
  });
});

describe('KAN-269: o aviso «Antes de começares» diz quando aparece', () => {
  test('uma vez em cada aparelho, e é assim que se porta', () => {
    app.CW.user = { id: 'u269', name: 'Ana', email: 'ana@exemplo.pt' };
    app.CW._legalShown = false;
    app.localStorage.removeItem('gi_demo_visto');
    const montados = [];
    const antes = app.document.body.appendChild;
    app.document.body.appendChild = (el) => { montados.push(el.innerHTML || ''); return el; };
    try {
      app.showLegalGate();
      assert.equal(montados.length, 1);
      assert.match(montados[0], /Antes de começares/);
      assert.match(montados[0], /Aparece uma vez em cada aparelho</);
      app.CW.acceptLegal();
      app.CW._legalShown = false;   // a app reabre
      app.showLegalGate();
      assert.equal(montados.length, 1, 'neste aparelho não volta');
      // uns Termos novos têm o ecrã deles: este aviso não volta por causa disso
      app.localStorage.setItem('gi_demo_visto', '2026-11-28');
      app.CW._legalShown = false;
      app.showLegalGate();
      assert.equal(montados.length, 1, 'com os Termos atualizados também não volta');
      app.localStorage.removeItem('gi_demo_visto');   // outro aparelho
      app.showLegalGate();
      assert.equal(montados.length, 2);
    } finally { app.document.body.appendChild = antes; app.CW.user = null; }
  });
});

/* Uma conta por escolher o rasto, com o ecrã livre, o relógio na mão do teste
   e as janelas numa pilha à vista (por baixo dos embrulhos do rasto).
   Recebe: uid — a conta.
   Devolve: { abertas, passa(ms) }. */
function porPerguntar(uid) {
  const r = { agora: 1_800_000_000_000, abertas: [], passa(ms) { r.agora += ms; } };
  app.CW.user = { id: uid, name: 'Ana', email: 'ana@exemplo.pt' };
  app.CW._pulled = true;
  app.modalStack.length = 0;
  app.localStorage.removeItem('gi_rasto_perguntado');
  app.rstAgora = () => r.agora;
  app.setTimeout = () => ({ unref() {} });
  app.document.querySelector = (s) => (s === 'body' ? {} : null);
  app.aprEcraOcupado = () => ''; app.aprOcupaOEcra = () => false; app.aprQueAbrir = () => ''; app.ecraLivre = () => true;
  app.rstOpenModalDeAntes = (t) => { const L = { t, el: null }; app.modalStack.push(L); r.abertas.push(L); return L; };
  app.rstCloseModalDeAntes = (origem) => { const L = app.modalStack.pop(); if (L && L.aoFechar) L.aoFechar(origem || ''); };
  app.rstPerguntou = false; app.rstLivreAntes = false; app.rstMexeuEm = 0; app.rstPerguntaTempo = null;
  app.db.properties = [{ id: 'h1', name: 'Casa Soure' }];   // já guardou um registo
  app.rstAdotarEscolha(null, uid);
  return r;
}

describe('KAN-332: a pergunta do rasto não abre debaixo do dedo', () => {
  const guardado = () => app.localStorage.getItem('gi_rasto_perguntado');

  test('só abre com a pessoa parada há 3 segundos', () => {
    const r = porPerguntar('u332a');
    app.rstMexeu();
    r.passa(1500); app.rstTentarPergunta();
    app.rstMexeu();
    r.passa(1500); app.rstTentarPergunta();
    r.passa(1500); app.rstTentarPergunta();
    assert.equal(r.abertas.length, 0, 'parou há 3 s: esta tentativa só o confirma');
    r.passa(1500); app.rstTentarPergunta();
    assert.equal(r.abertas.length, 1);
  });

  test('o toque no véu no primeiro segundo não a fecha nem a dá por perguntada; a seguir, fecha-a como hoje', () => {
    const r = porPerguntar('u332b');
    app.rstTentarPergunta(); app.rstTentarPergunta();
    r.passa(900);
    app.closeModal('fundo');
    assert.equal(app.modalStack.length, 1, 'continua aberta');
    assert.equal(guardado(), null, 'nada guardado');
    r.passa(100);
    app.closeModal('fundo');
    assert.equal(app.modalStack.length, 0);
    assert.deepEqual(JSON.parse(guardado()), { u332b: r.agora }, 'os 7 dias contam daqui, como antes');
    assert.equal(app.rstEscolha, null, 'fechar não é escolher');
  });

  test('o ✕, o Esc e o «voltar» fecham-na logo, e o véu das outras janelas não muda', () => {
    for (const origem of ['x', 'esc', 'voltar']) {
      porPerguntar('u332-' + origem);
      app.rstTentarPergunta(); app.rstTentarPergunta();
      app.closeModal(origem);
      assert.equal(app.modalStack.length, 0, origem);
    }
    app.openModal('Outra');
    app.closeModal('fundo');
    assert.equal(app.modalStack.length, 0);
  });
});

describe('KAN-570: quem salta uma versão dos Termos vê também o que mudou na que saltou', () => {
  const NOVA = { versao: '2027-03-01', linhas: ['Uma linha da versão de março.'] };
  /* Corre com mais uma versão na lista, nas duas cópias do legal.js (a do
     servidor e a da app).
     Recebe: f — o que correr.
     Devolve: a promessa do que o f devolver. */
  const comMaisUma = async (f) => {
    const listas = [globalThis.LEGAL.mudancas, app.LEGAL.mudancas];
    listas.forEach((l) => l.push(NOVA));
    try { return await f(); } finally { listas.forEach((l) => l.pop()); }
  };
  const ANTIGAS = globalThis.LEGAL.mudancas[0].linhas;

  test('a lista acaba na versão em vigor, e as versões sobem', () => {
    const v = globalThis.LEGAL.mudancas.map((m) => m.versao);
    assert.equal(v.at(-1), globalThis.LEGAL.version);
    assert.deepEqual(v, [...new Set(v)].sort());
    assert.ok(globalThis.LEGAL.mudancas.every((m) => m.linhas.length));
  });

  test('as linhas são as posteriores à versão aceite, as mais recentes primeiro', () => comMaisUma(() => {
    const L = globalThis.LEGAL;
    assert.deepEqual(L.mudaDesde('2026-11-28'), [...NOVA.linhas, ...ANTIGAS]);
    assert.deepEqual(L.mudaDesde('2026-12-26'), NOVA.linhas);
    assert.deepEqual(L.mudaDesde('2027-03-01'), []);
    assert.deepEqual(L.mudaDesde(null), [...NOVA.linhas, ...ANTIGAS]);
  }));

  test('o ecrã da aceitação mostra-as a cada pessoa', () => comMaisUma(() => {
    const getEl = app.document.getElementById, por = app.document.body.appendChild;
    const abrir = (aceite) => {
      let html = '';
      app.document.getElementById = (id) => (id === 'cwTerms' ? null : getEl.call(app.document, id));
      app.document.body.appendChild = (el) => { html = el.innerHTML; return el; };
      app.api = () => Promise.resolve({});
      app.lockScroll = () => {};
      try { app.showTermsGate(aceite); } finally { app.document.getElementById = getEl; app.document.body.appendChild = por; }
      return html;
    };
    const saltou = abrir('2026-11-28'), seguiu = abrir('2026-12-26');
    assert.ok(saltou.includes(NOVA.linhas[0]) && saltou.includes('Podes ter uma foto de perfil.'));
    assert.ok(seguiu.includes(NOVA.linhas[0]) && !seguiu.includes('Podes ter uma foto de perfil.'));
  }));

  test('o email também, pela versão que está na conta de cada pessoa', () => comMaisUma(async () => {
    const env = ambiente({ RESEND_API_KEY: 'k', ENV_NAME: undefined });
    const enviados = [];
    globalThis.fetch = async (u, op) => { enviados.push(JSON.parse(op.body)); return new Response('{"id":"e"}', { status: 200 }); };
    const A = await conta(env, 'Ana'), B = await conta(env, 'Rui');
    for (const [c, v] of [[A, '2026-11-28'], [B, '2026-12-01']]) {
      await env.DB.prepare('UPDATE users SET terms_version = ?, email_verified_at = 1 WHERE id = ?').bind(v, c.id).run();
    }
    assert.equal((await avisarTermos(env, Date.UTC(2027, 2, 2, 9), 20, { pausa: 0 })).enviados, 2);
    for (const e of enviados) assert.ok(e.text.includes(NOVA.linhas[0]) && e.text.includes(ANTIGAS[0]));
    // e quem aceitou a de dezembro recebe só a de março, no texto e no HTML
    for (const t of versoes(cartaTermos({}, '2026-12-26'))) {
      assert.ok(t.includes(NOVA.linhas[0]) && !t.includes(ANTIGAS[0]), t);
    }
  }));
});

describe('KAN-279: os documentos explicam as siglas e os termos técnicos', () => {
  const L = globalThis.LEGAL;
  const [T, P] = [visivel(L.termos), visivel(L.privacidade)];

  test('cada expressão vem com o que quer dizer', () => {
    assert.ok(T.includes('licença AMI, a licença que a lei exige a quem faz mediação imobiliária'));
    assert.ok(T.includes('o foro da comarca do domicílio do prestador, ou seja, o tribunal da zona onde vive quem opera o serviço'));
    assert.ok(P.includes('a FINE é a Ficha de Informação Normalizada Europeia'));
    assert.ok(P.includes('decisões de adequação da Comissão Europeia (reconhecem que um país protege os dados a um nível equivalente ao da União)'));
    assert.ok(P.includes('Cláusulas Contratuais-Tipo (um contrato com o texto aprovado pela Comissão'));
    assert.ok(P.includes('Subcontratantes ulteriores (as empresas a que nós recorremos para prestar o serviço)'));
    assert.ok(P.indexOf('Regulamento Geral sobre a Proteção de Dados, o RGPD') < P.indexOf('artigo 28.º do RGPD'), 'por extenso antes da sigla');
    for (const t of [T, P]) assert.doesNotMatch(t, /com sal\b|\[deleted\]|[“”]/);
    assert.ok(T.includes('«Conta apagada» nas referências') && P.includes('o nome passa a «Conta apagada»'));
  });

  test('/termos e /privacidade abrem com a última alteração e o que mudou', async () => {
    for (const [qual, frase] of [['termos', 'Os teus direitos e deveres não mudaram.'], ['privacidade', 'O que fazemos com os teus dados não mudou.']]) {
      const t = visivel(await paginaLegal(qual, {}).text());
      assert.ok(t.includes('Em vigor desde 26/12/2026. Última alteração: 27/12/2026.') && t.includes(frase), t.slice(0, 600));
    }
  });

  test('a versão não sobe: quem aceitou a de 26/12/2026 não volta ao ecrã nem entra no email', async () => {
    assert.equal(L.version, '2026-12-26');
    assert.equal(TERMS_VERSION, '2026-12-26');
    const env = ambiente({ RESEND_API_KEY: 'k', ENV_NAME: undefined });
    const A = await conta(env, 'Ana');
    await env.DB.prepare("UPDATE users SET terms_version = '2026-12-26', email_verified_at = 1 WHERE id = ?").bind(A.id).run();
    const me = await (await pedir(env, A, '/api/me')).json();
    assert.equal(me.terms, me.termsCurrent, 'é esta a comparação que abre o ecrã (entrada.js)');
    let saiu = 0;
    globalThis.fetch = async () => { saiu++; return new Response('{}', { status: 200 }); };
    assert.equal((await avisarTermos(env, Date.UTC(2027, 0, 5, 9), 20, { pausa: 0 })).tentados, 0);
    assert.equal(saiu, 0);
  });
});

describe('KAN-268: a pergunta do rasto espera pelo primeiro registo', () => {
  const comBase = (dados) => { for (const k of ['properties', 'tenants', 'contracts', 'transactions', 'recurring', 'settlements', 'visits']) app.db[k] = dados[k] || []; };
  const tentar = () => { for (let i = 0; i < 3; i++) app.rstTentarPergunta(); };

  test('conta nova: não abre nem se agenda; ao guardar o primeiro imóvel, o render agenda-a e ela abre', () => {
    const r = porPerguntar('u268a');
    comBase({});
    app.rstAgendarPergunta();
    assert.equal(app.rstPerguntaTempo, null, 'nem se agenda');
    tentar();
    assert.equal(r.abertas.length, 0);
    assert.equal(app.rstEscolha, null, 'conta como sem resposta');
    assert.equal(app.rstLigado(), false, 'e sem resposta não se recolhe nada');
    assert.equal(app.localStorage.getItem('gi_rasto_perguntado'), null);
    comBase({ properties: [{ id: 'h1', name: 'Casa Soure' }] });
    app.rstSincronizar();   // o que cada render chama
    assert.ok(app.rstPerguntaTempo, 'agendada');
    tentar();
    assert.equal(r.abertas.length, 1);
  });

  test('quem já tem registos vê-a como antes, também sem imóvel nenhum', () => {
    for (const [i, dados] of [{ properties: [{ id: 'h1' }] }, { transactions: [{ id: 't1' }] }, { visits: [{ id: 'v1', _createdBy: 'u268b2', _atServidor: 1 }] }].entries()) {
      const r = porPerguntar('u268b' + i);
      comBase(dados);
      tentar();
      assert.equal(r.abertas.length, 1, JSON.stringify(dados));
    }
  });

  test('o que outra conta partilhou não é um registo da pessoa', () => {
    const r = porPerguntar('u268c');
    comBase({ properties: [{ id: 'h9', _sharedFrom: 'Rui' }], contracts: [{ id: 'c9', _createdBy: 'rui', _atServidor: 1 }], transactions: [{ id: 't9', _atServidor: 1 }] });
    tentar();
    assert.equal(r.abertas.length, 0);
    app.db.transactions.push({ id: 't10' });
    tentar();
    assert.equal(r.abertas.length, 1, 'o primeiro movimento que ela regista');
  });

  test('quem já respondeu não volta a ser perguntado', () => {
    for (const escolha of ['sim', 'nao']) {
      const r = porPerguntar('u268d');
      comBase({ properties: [{ id: 'h1' }] });
      app.rstAdotarEscolha(escolha, 'u268d');
      app.rstSincronizar();
      tentar();
      assert.equal(r.abertas.length, 0, escolha);
    }
  });
});
