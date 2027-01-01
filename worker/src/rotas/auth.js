// Registo, entrada, saída e entrada com Google. Corre antes da sessão.
import { newUserId, createSession, destroySession, sessionCookie, tokensDoPedido, randomToken, sha256hex,
  palavraNova, conferePalavra, gastarComoUmaConta, tokenNoCorpo, aparelhoConhecido, comAparelho } from '../auth.js';
import { verifyIdToken } from '../oauth.js';
import { json, err, body, now, clientIp, weakPassword, TERMS_VERSION } from '../lib/http.js';
import { rateLimit, devolverAoLimite } from '../lib/limites.js';
import { ligarAoEntrar } from '../lib/rasto.js';
import { fotoDaGoogle, enderecoDaGoogle } from '../lib/foto.js';
import { apagarFotosDaConta, purgeAccount } from '../lib/acesso.js';

// Quanto vale uma ligação de reposição da palavra-passe: 1 hora, uma vez.
const REPOR_VALIDADE = 3600 * 1000;

/* Os emails de repor (KAN-453): no máximo REPOR_POR_CONTA por hora para a
   mesma conta, venham os pedidos de onde vierem, e REPOR_POR_DIA por dia em
   todas as contas — metade dos 100 por dia do Resend grátis, que também leva
   as confirmações do email e os avisos dos planeados. Passado um limite, a
   resposta é a mesma «Se esse email tiver conta…» e não sai nada. */
export const REPOR_POR_CONTA = 3;
export const REPOR_POR_DIA = 50;

// O travão por conta da entrada: falhas numa conta em 15 minutos (KAN-456: só as falhas contam).
export const FALHAS_POR_CONTA = 30;
// O que ouve quem passou esse limite num aparelho onde a conta nunca entrou.
const FRASE_CONTA_TRAVADA = 'Demasiadas tentativas nesta conta. Espera uns minutos, ou usa «Esqueci-me da palavra-passe».';

/* As duas recusas que só o suporte resolve dizem a quem escrever: quem as lê
   está à porta, sem a Ajuda da app. A da conta suspensa só a ouve quem provou
   ser o dono (a palavra-passe certa, ou a conta Google). */
const EMAIL_SUPORTE = 'support@rendorium.com';
const FRASE_SEM_LUGAR = 'O Rendorium chegou ao limite de contas que pode ter por agora. Tenta daqui a uns dias, ou escreve para ' +
  EMAIL_SUPORTE + ' a pedir uma conta.';
const FRASE_SUSPENSA = 'Esta conta está suspensa. Para saberes porquê e o que podes fazer, escreve para ' + EMAIL_SUPORTE + '.';

/* A confirmação do email (migração 0027; decisão do Martinho de 2026-10-29,
   «Entra durante 7 dias»): uma conta nova com palavra-passe funciona 7 dias
   sem confirmar, com a faixa a lembrar; depois, só o ecrã «Confirma o teu
   email» (api.js:portaoDoEmail). A ligação do email vale a mesma janela. */
export const GRACA_EMAIL_MS = 7 * 86400 * 1000;
const CONFIRMAR_VALIDADE = GRACA_EMAIL_MS;

/* O estado da confirmação do email de uma conta com sessão. A sessão
   (auth.js:sessaoDe) já traz o created_at e o email_verified_at, e o
   portão não gasta outra consulta; um `me` montado de outra forma, sem
   eles, lê-os aqui uma vez e guarda-os nele.
   Recebe: env — o ambiente do worker (DB); me — o utilizador da sessão
   (c.me), que ganha created_at e email_verified_at se ainda não os tiver;
   agora (opcional) — ms de época (now() por omissão).
   Devolve: promessa de { confirmado, ate, travada } — ate é o fim dos 7
   dias (ms, null quando confirmado), e travada diz se já passaram sem
   confirmar. */
export async function estadoDoEmail(env, me, agora) {
  if (!('email_verified_at' in me) || !('created_at' in me)) {
    const u = await env.DB.prepare('SELECT created_at, email_verified_at FROM users WHERE id = ?').bind(me.id).first();
    me.created_at = u ? u.created_at : 0;
    me.email_verified_at = u ? u.email_verified_at : null;
  }
  const confirmado = me.email_verified_at != null;
  const ate = confirmado ? null : Number(me.created_at || 0) + GRACA_EMAIL_MS;
  return { confirmado, ate, travada: !confirmado && (agora == null ? now() : agora) > ate };
}

/* Se a equipa já mudou o email desta conta (a ação «Mudar email» do back
   office, equipa-api.js, que escreve no audit_log antes de mudar). A linha do
   audit_log acaba ao fim de 2 anos, e antes de sair deixa a marca na conta
   (users.email_da_equipa, lib/auditoria.js:podarRegisto). Essa conta
   é de alguém que a usa, com um email que pode ter sido mal escrito: quem o
   recebe não a pode apagar pelo «Não fui eu», nem com um email reenviado.
   Vai como condição de SQL para o apagar a conferir no mesmo passo em que
   gasta a ligação.
   Recebe: coluna — a coluna com o id da conta (texto nosso, nunca do pedido).
   Devolve: a condição de SQL. */
const sqlMudadoPelaEquipa = (coluna) => "(EXISTS (SELECT 1 FROM audit_log a WHERE a.alvo = " + coluna + " AND a.acao = 'conta.email')" +
  " OR EXISTS (SELECT 1 FROM users m WHERE m.id = " + coluna + " AND m.email_da_equipa = 1))";

/* Cria uma ligação de confirmação do email e manda-a, como o repor da
   palavra-passe: um token aleatório, só o SHA-256 na D1
   (email_verifications), válido 7 dias e de uso único. As ligações anteriores
   desta conta que ainda estavam por usar caem (só a última vale; ficam na base
   como gastas até expirarem, para o «Não fui eu» de um email antigo poder dizer
   que há outro mais recente), e as expiradas de toda a gente vão de caminho. Nunca lança: uma falha da base
   ou do Resend vem no motivo, e quem chama decide se isso conta.
   Recebe: env — o ambiente do worker (DB, RESEND_API_KEY…); conta — { id,
   email, mudou? } da conta (mudou: o email acabou de ser mudado pela
   equipa, e a carta diz isso; num reenvio, lê-se da base:
   sqlMudadoPelaEquipa); origem — o início do endereço da app (ex.:
   'https://app.rendorium.com'), onde a ligação abre.
   Devolve: promessa de { enviado, motivo } — o que o enviarEmail disser. */
export async function pedirConfirmacao(env, conta, origem) {
  try {
    const t = randomToken();
    const agora = now();
    const mudou = conta.mudou || !!(await env.DB.prepare('SELECT 1 AS sim FROM users u WHERE u.id = ? AND ' + sqlMudadoPelaEquipa('u.id')).bind(conta.id).first());
    await env.DB.batch([
      env.DB.prepare('DELETE FROM email_verifications WHERE expires_at < ?').bind(agora),
      env.DB.prepare('UPDATE email_verifications SET used_at = ? WHERE user_id = ? AND used_at IS NULL').bind(agora, conta.id),
      env.DB.prepare('INSERT INTO email_verifications (token_hash, user_id, email, created_at, expires_at) VALUES (?, ?, ?, ?, ?)')
        .bind(await sha256hex(t), conta.id, String(conta.email), agora, agora + CONFIRMAR_VALIDADE),
    ]);
    const { emailConfirmarEmail } = await import('../lib/correio.js');
    return await emailConfirmarEmail(env, conta.email, String(origem || '') + '/?confirmar=' + t, mudou);
  } catch (e) {
    return { enviado: false, motivo: String((e && e.message) || e) };
  }
}

/* Manda a confirmação sem fazer esperar quem pediu: num ctx.waitUntil quando
   o há (o registo não espera pelo Resend nem falha por ele), e à espera
   quando não. Um email que não sai fica no console.error, como no repor.
   Recebe: c — o contexto do pedido (env, request e, se houver, ctx); conta —
   { id, email }.
   Devolve: promessa que acaba quando o envio foi entregue ao waitUntil (ou
   feito, sem ele). */
export async function confirmacaoEmFundo(c, conta) {
  const envio = pedirConfirmacao(c.env, conta, new URL(c.request.url).origin).then((r) => {
    if (!r.enviado) console.error('confirmar: email não enviado —', r.motivo);
  });
  if (c.ctx && typeof c.ctx.waitUntil === 'function') c.ctx.waitUntil(envio);
  else await envio;
}

// Uma ligação «Não fui eu» sem a chave inteira (copiada a meio do email em texto).
const FRASE_LIGACAO_CORTADA = 'A ligação não está completa. Abre-a outra vez a partir do email, ou copia-a até ao fim.';

/* O que se responde a uma ligação «Não fui eu» que não serve para apagar, por
   estado (situacaoDoNaoFuiEu): o código HTTP e a frase. A app dá o título a
   cada um pelo código que vai no campo erro (web/cloud/entrada.js:NAO_FUI_EU). */
const NAO_FUI_EU = {
  confirmado: [409, 'Por isso a conta já não se apaga por aqui. Se é tua, podes apagá-la em Definições → Segurança → Apagar a conta. ' +
    'Se não é tua, escreve para ' + EMAIL_SUPORTE + ' e a equipa ajuda-te.'],
  apagada: [410, 'Quem a criou já não consegue entrar. Não precisas de fazer mais nada.'],
  substituida: [410, 'Foi enviado outro email para confirmar a mesma conta, e só o último serve. Abre esse email e toca em «Não fui eu».'],
  velha: [410, 'A ligação vale 7 dias, e a conta pode já ter sido apagada. Se ainda existir, responde ao email que recebeste e a equipa ajuda-te.'],
};

/* O que uma ligação «Não fui eu» pode fazer, sem mexer em nada. A chave é a
   do email de confirmar (email_verifications). Uma chave que não existe, uma
   expirada, uma enviada para um email que já não é o da conta e uma de uma
   conta com o email mudado pela equipa respondem igual ('velha'): não se diz a
   ninguém o que há do outro lado.
   Recebe: env — o ambiente do worker (DB); h — o SHA-256 da chave; agora — ms
   de época.
   Devolve: promessa de { estado, email? } — 'pode' (com o email da conta) ou
   uma das chaves do NAO_FUI_EU. */
async function situacaoDoNaoFuiEu(env, h, agora) {
  const l = await env.DB.prepare(
    `SELECT v.email, v.used_at, v.expires_at, u.email AS da_conta, u.email_verified_at, u.deleted_at, ${sqlMudadoPelaEquipa('u.id')} AS mudado
       FROM email_verifications v JOIN users u ON u.id = v.user_id WHERE v.token_hash = ?`
  ).bind(h).first();
  if (!l) return { estado: 'velha' };
  if (l.deleted_at) return { estado: 'apagada' };
  if (l.mudado || l.da_conta !== l.email) return { estado: 'velha' };
  if (l.email_verified_at != null) return { estado: 'confirmado' };
  if (l.expires_at < agora) return { estado: 'velha' };
  if (l.used_at != null) return { estado: 'substituida' };
  return { estado: 'pode', email: l.email };
}

/* A resposta de uma ligação «Não fui eu» que não serve.
   Recebe: estado — uma das chaves do NAO_FUI_EU.
   Devolve: a Response, com { error, erro: 'nao_fui_eu_<estado>' }. */
function naoFuiEuRecusa(estado) {
  const [status, frase] = NAO_FUI_EU[estado];
  return json({ error: frase, erro: 'nao_fui_eu_' + estado }, status);
}

/* Apaga a conta de quem usou o email de outra pessoa, pelo mesmo caminho do
   «Apagar a conta» (lib/acesso.js:purgeAccount): as sessões deixam de valer, os
   dados saem e as casas partilhadas ficam para os outros donos. A ligação
   gasta-se antes, num UPDATE condicional que confere tudo no mesmo passo (por
   usar, dentro do prazo, conta viva, email ainda por confirmar e o mesmo a que
   foi enviada, sem mudança pela equipa): uma ligação de confirmar aberta ao
   mesmo tempo gasta a mesma chave, e só uma das duas ganha. Se o apagar falhar,
   a chave volta a servir. No fim fica só o hash da chave, sem o email, até
   expirar, para a ligação aberta outra vez dizer que a conta já foi apagada.
   Recebe: env — o ambiente do worker (DB, FILES); h — o SHA-256 da chave;
   agora — ms de época.
   Devolve: promessa da Response. */
async function apagarPorNaoFuiEu(env, h, agora) {
  const gasto = await env.DB.prepare(
    `UPDATE email_verifications SET used_at = ?1 WHERE token_hash = ?2 AND used_at IS NULL AND expires_at >= ?1
       AND EXISTS (SELECT 1 FROM users u WHERE u.id = email_verifications.user_id AND u.deleted_at IS NULL
         AND u.email_verified_at IS NULL AND u.email = email_verifications.email AND NOT ${sqlMudadoPelaEquipa('u.id')})`
  ).bind(agora, h).run();
  if (!(gasto.meta && gasto.meta.changes === 1)) {
    const s = await situacaoDoNaoFuiEu(env, h, agora);
    return naoFuiEuRecusa(s.estado === 'pode' ? 'velha' : s.estado);
  }
  const l = await env.DB.prepare('SELECT user_id, created_at, expires_at FROM email_verifications WHERE token_hash = ?').bind(h).first();
  try {
    await purgeAccount(env, l.user_id);
  } catch (e) {
    console.error('não fui eu: a conta não se apagou —', String((e && e.message) || e));
    await env.DB.prepare('UPDATE email_verifications SET used_at = NULL WHERE token_hash = ?').bind(h).run();
    return err(500, 'Não foi possível apagar a conta agora. Tenta outra vez daqui a pouco.');
  }
  try {
    await env.DB.prepare("INSERT OR IGNORE INTO email_verifications (token_hash, user_id, email, created_at, expires_at, used_at) VALUES (?, ?, '', ?, ?, ?)")
      .bind(h, l.user_id, l.created_at, l.expires_at, agora).run();
  } catch (e) { /* a conta já foi: a ligação aberta outra vez diz só que já não serve */ }
  return json({ ok: true });
}

/* O que o «Esqueci-me da palavra-passe» faz depois de responder (KAN-455):
   procura a conta do email e, se houver, passa pelos travões do repor
   (KAN-453) — o da conta primeiro (pela conta, não pelo email escrito), e só
   depois o do dia, para um pedido travado pela conta não gastar o teto de
   todos —, grava a ligação (só o hash) e manda o email. Travado, ou sem
   conta, não faz mais nada.
   Recebe: env — o ambiente do worker (DB, RESEND_API_KEY…); email — o email
   escrito, já normalizado; origem — o início do endereço da app, onde a
   ligação abre.
   Devolve: promessa de nada (um email que não sai fica no console.error). */
async function reporEmFundo(env, email, origem) {
  const u = await env.DB.prepare('SELECT id, email FROM users WHERE email = ? AND deleted_at IS NULL').bind(email).first();
  if (!u) return;
  if (!(await rateLimit(env, 'reporc:' + u.id, REPOR_POR_CONTA, 3600))) return;
  if (!(await rateLimit(env, 'reporg:', REPOR_POR_DIA, 86400))) return;
  const t = randomToken();
  const agora = now();
  await env.DB.batch([
    // as ligações que já expiraram vão de caminho
    env.DB.prepare('DELETE FROM password_resets WHERE expires_at < ?').bind(agora),
    env.DB.prepare('INSERT INTO password_resets (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
      .bind(await sha256hex(t), u.id, agora, agora + REPOR_VALIDADE),
  ]);
  const { emailReporPassword } = await import('../lib/correio.js');
  const r = await emailReporPassword(env, u.email, origem + '/?repor=' + t);
  if (!r.enviado) console.error('repor: email não enviado —', r.motivo);
}

/* Trata as rotas /api/auth/*: registo, entrada (email e Google), reposição de
   palavra-passe, configuração pública e saída. Recebe o contexto partilhado do
   worker; devolve uma Response quando a rota é dele e undefined para o pedido
   seguir para as rotas com sessão. Os POST (menos o logout) têm limite por IP.
   Nenhuma resposta leva o token da sessão no corpo em produção: vai no
   cookie HttpOnly (tokenNoCorpo, auth.js).
   Recebe: c — o contexto do pedido montado pelo handleApi (env, request,
   path, method; aqui ainda sem `me`, porque corre antes da sessão).
   Devolve: a Response da rota que casar com o pedido, ou nada (undefined)
   para o pedido seguir para as rotas com sessão. */
export async function rotasAuth(c) {
  const { env, request, path, method } = c;

  // ---- Autenticação (sem sessão) -----------------------------------------

  /* registo, entrada e entrada com Google: limitados por IP. A troca da app
     (/api/auth/google/app/trocar) fica fora deste teto de 5: a app chama-a
     de cada vez que volta à frente com uma entrada pendente, e tem o seu. */
  if (path.startsWith('/api/auth/') && method === 'POST' && !path.endsWith('/logout') && path !== ROTA_TROCAR) {
    const ip = clientIp(request);
    const isLogin = path.endsWith('/login');
    if (!(await rateLimit(env, (isLogin ? 'login:' : 'auth:') + ip, isLogin ? 10 : 5, 900))) {
      return err(429, 'Demasiadas tentativas. Espera uns minutos e tenta de novo.');
    }
  }

  if (path === '/api/auth/register' && method === 'POST') {
    const b = await body(request);
    if (!b || !b.email || !b.password) return err(400, 'Email e palavra-passe são obrigatórios.');
    if (b.terms !== TERMS_VERSION) {
      return err(400, 'Tens de aceitar os termos e a política de privacidade.');
    }
    // enquanto o serviço vive do plano gratuito, o número de contas é limitado
    const max = Number(env.MAX_USERS || 0);
    if (max > 0) {
      const c = await env.DB.prepare('SELECT COUNT(*) AS n FROM users WHERE deleted_at IS NULL').first();
      if ((c && c.n) >= max) {
        return err(503, FRASE_SEM_LUGAR);
      }
    }
    if (weakPassword(b.password)) {
      return err(400, 'A palavra-passe precisa de pelo menos 8 caracteres, com maiúsculas, minúsculas, números e um símbolo.');
    }
    const email = String(b.email).trim().toLowerCase();
    if (email.length > 254 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return err(400, 'Email inválido.');
    {
      // os endereços da casa não são de ninguém: contas @rendorium.com só
      // as de teste, e essas nascem pela porta própria (/test)
      const { dominioDaCasa } = await import('../lib/correio.js');
      if (dominioDaCasa(email)) return err(400, 'Os endereços @rendorium.com são da casa — usa o teu email pessoal.');
    }
    if (String(b.name || '').length > 120) return err(400, 'Nome demasiado longo.');
    const existing = await env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(email).first();
    if (existing) return err(409, 'Já existe uma conta com este email.');
    const { hash, salt, v } = await palavraNova(env, String(b.password));
    let id = newUserId();
    // colisão de id curto é improvável mas barata de evitar
    while (await env.DB.prepare('SELECT 1 FROM users WHERE id = ?').bind(id).first()) id = newUserId();
    await env.DB.prepare(
      `INSERT INTO users (id, email, name, pass_hash, pass_salt, pass_v, created_at, terms_version, terms_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(id, email, String(b.name || '').trim(), hash, salt, v, now(), TERMS_VERSION, now())
      .run();
    const token = await createSession(env, id);
    // o email «Confirma o teu email» sai em fundo: o registo não espera nem falha por ele
    await confirmacaoEmFundo(c, { id, email });
    // o visitante da montra que disse sim passa a ser esta conta (lib/rasto.js; nunca lança)
    await ligarAoEntrar(env, request, id);
    // este aparelho fica conhecido da conta nova (o travão por conta, na entrada)
    return comAparelho(env, request, id, json({ id, email, name: String(b.name || '').trim(), ...tokenNoCorpo(env, request, token) }, 201, {
      'Set-Cookie': sessionCookie(token),
    }));
  }

  /* Esqueci-me da palavra-passe. Duas rotas: pedir (manda o email com a
     ligação) e confirmar (troca a palavra-passe). A resposta do pedido é
     sempre a mesma, exista a conta ou não — enumerar emails registados é
     um presente que não se dá. A ligação vale 1 hora e uma só utilização,
     e serve também a quem entrou sempre pela Google e quer uma palavra-
     passe: é o mesmo gesto. O token vive na D1 (password_resets, migração
     0016), só o hash dele, como os convites: no KV, que é eventualmente
     consistente, nascia no ponto de presença de quem pediu e era lido no de
     quem abre o email — noutro aparelho, noutra rede —, e a primeira abertura
     dava «já foi usada ou expirou», que era falso (a lição da 0010). */
  if (path === '/api/auth/repor' && method === 'POST') {
    const b = await body(request);
    const email = String((b && b.email) || '').trim().toLowerCase();
    const sempre = json({ ok: true, msg: 'Se esse email tiver conta, recebes lá uma ligação para repor a palavra-passe.' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return sempre;
    /* A resposta sai antes de tudo o resto (KAN-455): procurar a conta, os
       travões, gravar a ligação e mandar o email correm depois, num
       ctx.waitUntil (reporEmFundo). Com conta, sem conta ou com um limite
       atingido, quem pediu espera o mesmo e lê o mesmo. */
    const fundo = reporEmFundo(env, email, new URL(request.url).origin).catch((e) => {
      console.error('repor: falhou em fundo —', String((e && e.message) || e));
    });
    if (c.ctx && typeof c.ctx.waitUntil === 'function') c.ctx.waitUntil(fundo);
    else await fundo;
    return sempre;
  }

  if (path === '/api/auth/repor/confirmar' && method === 'POST') {
    const b = await body(request);
    const t = String((b && b.t) || '');
    const pass = String((b && b.password) || '');
    if (!/^[a-f0-9]{64}$/.test(t)) return err(400, 'Essa ligação não é válida.');
    if (weakPassword(pass)) return err(400, 'A palavra-passe precisa de 8+ caracteres com maiúscula, minúscula, número e símbolo.');
    // uso único e atómico: um UPDATE condicional que tem de mudar uma linha —
    // dois cliques ao mesmo tempo, só um troca a palavra-passe
    const h = await sha256hex(t);
    const agora = now();
    const gasto = await env.DB.prepare(
      'UPDATE password_resets SET used_at = ? WHERE token_hash = ? AND used_at IS NULL AND expires_at >= ?'
    ).bind(agora, h, agora).run();
    const linha = gasto.meta && gasto.meta.changes === 1
      ? await env.DB.prepare('SELECT r.user_id, u.email FROM password_resets r LEFT JOIN users u ON u.id = r.user_id WHERE r.token_hash = ?').bind(h).first()
      : null;
    if (!linha) return err(410, 'Essa ligação já foi usada ou expirou. Pede outra no ecrã de entrada.');
    const { hash, salt, v } = await palavraNova(env, pass);
    /* trocar a palavra-passe termina as sessões todas (se foi um estranho a
       pedir a troca, as sessões dele morrem aqui) e as outras ligações por
       usar. E confirma o email (KAN-375): abrir a ligação prova que a pessoa
       recebe os emails deste endereço, como a ligação de confirmar; uma conta
       já confirmada guarda a data que tinha. */
    await env.DB.batch([
      env.DB.prepare(
        'UPDATE users SET pass_hash = ?, pass_salt = ?, pass_v = ?, sess_epoch = COALESCE(sess_epoch, 0) + 1, ' +
        'email_verified_at = COALESCE(email_verified_at, ?) WHERE id = ?'
      ).bind(hash, salt, v, agora, linha.user_id),
      env.DB.prepare('UPDATE password_resets SET used_at = ? WHERE user_id = ? AND used_at IS NULL').bind(agora, linha.user_id),
    ]);
    /* quem abriu a ligação do email provou que é o dono: o aparelho fica
       conhecido, e a entrada a seguir passa o travão por conta mesmo com um
       ataque a decorrer (o dono num aparelho novo sai por aqui). O email da
       conta segue só para quem gastou a ligação, que lhe chegou lá: a entrada
       a seguir já o traz escrito */
    return comAparelho(env, request, linha.user_id, json({ ok: true, email: linha.email || '' }));
  }

  /* Confirmar o email pela ligação do email (?confirmar=<token>). Sem sessão:
     a ligação abre-se muitas vezes noutro aparelho. Uso único e atómico,
     como o repor: um UPDATE condicional que tem de mudar uma linha. Um token
     que não existe, um já usado e um expirado respondem igual (410), e
     também um que foi enviado para um email que já não é o da conta — não
     se diz a ninguém o que há do outro lado de um token. */
  if (path === '/api/auth/confirmar' && method === 'POST') {
    const b = await body(request);
    const t = String((b && b.t) || '');
    if (!/^[a-f0-9]{64}$/.test(t)) return err(400, 'Essa ligação não é válida.');
    const h = await sha256hex(t);
    const agora = now();
    const gasto = await env.DB.prepare(
      'UPDATE email_verifications SET used_at = ? WHERE token_hash = ? AND used_at IS NULL AND expires_at >= ?'
    ).bind(agora, h, agora).run();
    const linha = gasto.meta && gasto.meta.changes === 1
      ? await env.DB.prepare(
        `SELECT v.user_id FROM email_verifications v JOIN users u ON u.id = v.user_id
          WHERE v.token_hash = ? AND u.deleted_at IS NULL AND u.email = v.email`
      ).bind(h).first()
      : null;
    if (!linha) {
      return err(410, 'Essa ligação já foi usada ou expirou. Se o teu email ainda não está confirmado, entra na app e toca em «Reenviar».');
    }
    // confirmado fica com a primeira data; as outras ligações por usar caem
    await env.DB.batch([
      env.DB.prepare('UPDATE users SET email_verified_at = COALESCE(email_verified_at, ?) WHERE id = ?').bind(agora, linha.user_id),
      env.DB.prepare('UPDATE email_verifications SET used_at = ? WHERE user_id = ? AND used_at IS NULL').bind(agora, linha.user_id),
    ]);
    return json({ ok: true });
  }

  /* «Não fui eu» (KAN-394): quem recebeu o email de confirmar de uma conta que
     não criou apaga-a. São dois pedidos, porque há leitores de email que abrem
     sozinhos todas as ligações: a página pergunta de que email é a conta, e só
     o toque em «Apagar a conta» manda o segundo. A chave vem no corpo dos dois,
     e nunca no endereço de um pedido à API. O limite é o de todo o /api/auth/. */
  if (path === '/api/auth/nao-fui-eu' && method === 'POST') {
    const b = await body(request);
    const t = String((b && b.t) || '');
    if (!/^[a-f0-9]{64}$/.test(t)) return err(400, FRASE_LIGACAO_CORTADA);
    const s = await situacaoDoNaoFuiEu(env, await sha256hex(t), now());
    return s.estado === 'pode' ? json({ ok: true, email: s.email }) : naoFuiEuRecusa(s.estado);
  }

  if (path === '/api/auth/nao-fui-eu/apagar' && method === 'POST') {
    const b = await body(request);
    const t = String((b && b.t) || '');
    if (!/^[a-f0-9]{64}$/.test(t)) return err(400, FRASE_LIGACAO_CORTADA);
    return apagarPorNaoFuiEu(env, await sha256hex(t), now());
  }

  if (path === '/api/auth/login' && method === 'POST') {
    const b = await body(request);
    if (!b || !b.email || !b.password) return err(400, 'Email e palavra-passe são obrigatórios.');
    const email = String(b.email).trim().toLowerCase();
    const user = await env.DB.prepare('SELECT * FROM users WHERE email = ? AND deleted_at IS NULL').bind(email).first();
    /* O travão por conta (força bruta a partir de vários IP; KAN-456) conta
       só as falhas. A tentativa ocupa um lugar antes de se conferir a
       palavra-passe — contar e decidir são um passo só
       (lib/limites.js:rateLimit), senão uma rajada passava toda —, e a
       entrada certa devolve-o. Passado o limite, a palavra-passe certa só
       entra vinda de um aparelho onde esta conta já entrou (o cookie
       gi_aparelho, auth.js:aparelhoConhecido): quem sabe o email de alguém
       já não o deixa à porta no aparelho de sempre, e o dono num aparelho
       novo sai pelo repor, que deixa o cookie.
       Um email sem conta faz o mesmo trabalho (KAN-455, decisão do Martinho
       «Só o que não se vê»): o travão corre na chave acctx: do email (um
       SHA-256 com rótulo, calculado em todas as entradas), com o mesmo limite
       e a mesma frase passado ele, e o cálculo da palavra-passe também
       (gastarComoUmaConta). Sem isto, as escritas do travão só numa conta
       que existe diziam, pelo tempo, que emails têm conta. */
    const chaveDoEmail = 'acctx:' + (await sha256hex('rendorium/entrada-sem-conta|' + email));
    const chave = user ? 'acct:' + user.id : chaveDoEmail;
    const cabe = await rateLimit(env, chave, FALHAS_POR_CONTA, 900);
    if (!cabe && !(await aparelhoConhecido(env, request, user ? user.id : ''))) {
      return err(429, FRASE_CONTA_TRAVADA);
    }
    if (user && !user.pass_hash) return err(401, 'Esta conta entra com o Google. Toca em «Continuar com o Google».');
    if (!user) {
      // gasta o mesmo tempo de uma palavra-passe errada numa conta real: sem
      // isto, a diferença de resposta dizia a um atacante que emails existem
      await gastarComoUmaConta(env, String(b.password));
      return err(401, 'Email ou palavra-passe errados.');
    }
    const conf = await conferePalavra(env, String(b.password), user);
    if (!conf.ok) return err(401, 'Email ou palavra-passe errados.');
    // a palavra-passe certa não é uma falha: o lugar que a tentativa ocupou volta
    if (cabe) await devolverAoLimite(env, chave);
    /* Depois da password certa, de propósito: dizer "suspensa" a quem não
       provou ser o dono era contar a estranhos o estado da conta. */
    if (user.suspended_at) {
      return err(403, FRASE_SUSPENSA);
    }
    // um hash sem pimenta refaz-se agora que se sabe a palavra-passe (fica pass_v 2)
    if (conf.refazer) {
      try {
        const n = await palavraNova(env, String(b.password));
        await env.DB.prepare('UPDATE users SET pass_hash = ?, pass_salt = ?, pass_v = ? WHERE id = ?')
          .bind(n.hash, n.salt, n.v, user.id).run();
      } catch (e) { /* fica para a próxima entrada: entrar não depende disto */ }
    }
    const token = await createSession(env, user.id, user.sess_epoch || 0);
    await ligarAoEntrar(env, request, user.id);
    // o aparelho fica (ou continua) conhecido desta conta, por mais um ano
    return comAparelho(env, request, user.id, json({ id: user.id, email: user.email, name: user.name, ...tokenNoCorpo(env, request, token) }, 200, {
      'Set-Cookie': sessionCookie(token),
    }));
  }

  // Que fornecedores de entrada social estão configurados (ids públicos).
  if (path === '/api/auth/config' && method === 'GET') {
    // o ambiente vai junto: é o que permite à app esconder o que só faz
    // sentido em desenvolvimento, como carregar dados de exemplo
    return json({ google: env.GOOGLE_CLIENT_ID || null, ambiente: env.ENV_NAME || 'producao' });
  }

  // Entrada com Google: o cliente envia o ID token do fornecedor;
  // verificamos a assinatura e criamos/ligamos a conta pelo email. Chegam
  // aqui o botão da web e a escolha de conta nativa da APK 25.0 (o Credential
  // Manager pede o token com o GOOGLE_CLIENT_ID como serverClientId, por isso
  // a audiência é a mesma: web/cloud/entrada.js:__googleNativo).
  if (path === '/api/auth/google' && method === 'POST') {
    const b = await body(request);
    const v = await tokenDaGoogle(env, b);
    if (v.erro) return v.erro;
    return entrarPelaGoogle(c, v.payload, b && b.name);
  }

  /* A entrada com o Google na app Android, pelo browser (KAN-189). A Google
     não deixa entrar dentro de uma WebView, por isso a app abre a página
     /entrar/google (web/entrar/google.html) num separador do browser, com o
     desafio de um verificador que só ela conhece (RFC 7636). Esta rota é a
     da página: verifica o token, grava o que a entrada precisa dele (nunca o
     token) com o desafio, por 10 minutos, e devolve o código que a página
     entrega à app pelo endereço de regresso. Não cria sessão nenhuma: quem
     entra é a app, na troca, com o verificador e o código. */
  if (path === '/api/auth/google/app' && method === 'POST') {
    const b = await body(request);
    const desafio = String((b && b.desafio) || '');
    if (!DESAFIO_RE.test(desafio)) return err(400, FRASE_PEDIDO_INVALIDO);
    const v = await tokenDaGoogle(env, b);
    if (v.erro) return v.erro;
    const email = String(v.payload.email || '').trim().toLowerCase();
    {
      const { dominioDaCasa } = await import('../lib/correio.js');
      if (dominioDaCasa(email)) return err(400, FRASE_DA_CASA);
    }
    if (!v.payload.sub) return googleRecusou(401, 'sem identificador da conta');
    const codigo = randomToken();
    const agora = now();
    // as entradas que ninguém foi buscar vão de caminho
    await env.DB.prepare('DELETE FROM google_app_entradas WHERE expires_at < ?').bind(agora).run();
    const gravou = await env.DB.prepare(
      `INSERT OR IGNORE INTO google_app_entradas (desafio, codigo_hash, google_sub, email, name, created_at, expires_at, picture)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(desafio, await sha256hex(codigo), String(v.payload.sub), email,
      String((b && b.name) || v.payload.name || '').trim().slice(0, 120), agora, agora + GOOGLE_APP_VALIDADE,
      // o endereço da foto, só se for um que o worker vá buscar (lib/foto.js)
      enderecoDaGoogle(v.payload.picture)).run();
    if (!(gravou.meta && gravou.meta.changes === 1)) {
      /* Um desafio que já lá estava: a app gera um por toque, por isso dois a
         gravar com o mesmo não é ela. Nenhum dos dois fica — nem o primeiro,
         que pode ser de quem viu o endereço e se adiantou para meter a sua
         conta na app de outra pessoa. A app tenta de novo com outro. */
      await env.DB.prepare('DELETE FROM google_app_entradas WHERE desafio = ?').bind(desafio).run();
      return err(409, 'Este pedido de entrada já tinha sido usado. Volta à app e toca outra vez em «Continuar com o Google».');
    }
    return json({ ok: true, codigo });
  }

  /* A troca: a app, de volta à frente, entrega o verificador e o código que a
     página lhe passou, e recebe a sessão do /api/auth/google. Uso único e
     atómico (um DELETE … RETURNING só de uma linha por expirar: dois pedidos
     ao mesmo tempo, só um a encontra). Sem linha, a mesma resposta curta,
     exista ou não, tenha expirado ou não. Fora do teto auth: (acima), com o
     seu, mais largo: o verificador tem 256 bits, adivinhá-lo não é caminho. */
  if (path === ROTA_TROCAR && method === 'POST') {
    if (!(await rateLimit(env, 'gtroca:' + clientIp(request), TROCAS_POR_JANELA, 900))) {
      return err(429, 'Demasiadas tentativas. Espera uns minutos e tenta de novo.');
    }
    const b = await body(request);
    const verificador = String((b && b.verificador) || '');
    const codigo = String((b && b.codigo) || '');
    if (!VERIFICADOR_RE.test(verificador) || !/^[a-f0-9]{64}$/.test(codigo)) return err(400, FRASE_PEDIDO_INVALIDO);
    const linha = await env.DB.prepare(
      `DELETE FROM google_app_entradas WHERE desafio = ? AND codigo_hash = ? AND expires_at >= ?
       RETURNING google_sub, email, name, picture`
    ).bind(await desafioDoVerificador(verificador), await sha256hex(codigo), now()).first();
    if (!linha) return err(404, 'Não há nenhuma entrada com o Google à espera. Tenta outra vez.');
    return entrarPelaGoogle(c, { sub: linha.google_sub, email: linha.email, name: linha.name, picture: linha.picture }, linha.name);
  }

  if (path === '/api/auth/logout' && method === 'POST') {
    /* As contas de teste são persistentes: sair fecha a sessão e mais nada.
       No dia seguinte, a ligação nova do /test retoma a conta com os dados
       intactos — apagar é só com a opção limpar, de propósito. */
    // o Bearer e o cookie: um aparelho da versão anterior pode trazer os dois, diferentes
    const falhou = (await Promise.allSettled(tokensDoPedido(request).map((t) => destroySession(env, t)))).find((f) => f.status === 'rejected');
    if (falhou) throw falhou.reason;
    return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie('', true) });
  }
}

/* ------------------------- a entrada com a Google ------------------------- */

// A rota da troca da app, que fica fora do teto auth: de 5 (rotasAuth).
const ROTA_TROCAR = '/api/auth/google/app/trocar';
// Quanto tempo a app tem para ir buscar a entrada que a página gravou: 10 minutos.
export const GOOGLE_APP_VALIDADE = 10 * 60 * 1000;
// O teto da troca, por IP, em 15 minutos: largo, porque a app chama-a a cada regresso à frente.
export const TROCAS_POR_JANELA = 30;
// O desafio: base64url(SHA-256), 32 bytes em 43 caracteres sem «=».
const DESAFIO_RE = /^[A-Za-z0-9_-]{43}$/;
// O verificador (RFC 7636, 4.1): 43 a 128 caracteres; a app manda 43, de 32 bytes aleatórios.
const VERIFICADOR_RE = /^[A-Za-z0-9._~-]{43,128}$/;
const FRASE_PEDIDO_INVALIDO = 'Esse pedido de entrada não é válido. Volta à app e toca outra vez em «Continuar com o Google».';
const FRASE_GOOGLE_RECUSOU = 'O Google não confirmou a tua conta. Toca outra vez em «Continuar com o Google». ' +
  'Se continuar a falhar, entra com o email e a palavra-passe.';
const FRASE_DA_CASA = 'Os endereços @rendorium.com são da casa — entra com o teu email pessoal.';

/* O desafio de um verificador, como a app o calcula
   (web/cloud/entrada.js:apkGoogleDesafio): base64url, sem «=», do SHA-256
   dos caracteres do verificador (RFC 7636, 4.2, o método S256).
   Recebe: verificador — o texto do verificador.
   Devolve: promessa do desafio (43 caracteres). */
export async function desafioDoVerificador(verificador) {
  const b = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(verificador))));
  let s = '';
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/* A recusa de um token do Google: a pessoa lê sempre a mesma frase, com o que
   fazer, e a razão técnica da verificação vai à parte, no erro, para a app a
   pôr no relato da equipa (web/cloud/entrada.js:fraseDaRecusaDoGoogle).
   Recebe: status — 400 ou 401; razao — a razão técnica.
   Devolve: a Response. */
function googleRecusou(status, razao) {
  return json({ error: FRASE_GOOGLE_RECUSOU, erro: 'google: ' + razao }, status);
}

/* O ID token da Google que vem no corpo, verificado (assinatura, emissor,
   audiência, validade e email confirmado: oauth.js:verifyIdToken).
   Recebe: env — o ambiente do worker (GOOGLE_CLIENT_ID); b — o corpo do
   pedido, com o token em credential (ou id_token).
   Devolve: promessa de {payload} com o conteúdo do token, ou de {erro} com a
   Response a devolver (400 sem configuração ou sem token, 401 rejeitado). */
async function tokenDaGoogle(env, b) {
  const clientId = env.GOOGLE_CLIENT_ID;
  if (!clientId) return { erro: err(400, 'A entrada com o Google não está disponível neste momento. Entra com o email e a palavra-passe.') };
  const token = b && (b.credential || b.id_token);
  if (!token) return { erro: googleRecusou(400, 'pedido sem token') };
  try {
    return { payload: await verifyIdToken('google', token, clientId) };
  } catch (e) {
    return { erro: googleRecusou(401, e.message) };
  }
}

/* A entrada pela Google a partir de um token já verificado, igual para o
   botão da web (/api/auth/google) e para a troca da app
   (/api/auth/google/app/trocar): recusa os endereços da casa, acha a conta
   pelo google_sub ou pelo email (e liga-lhe o google_sub), cria-a se não há
   (nasce confirmada), fecha a pré-apropriação de uma conta por confirmar,
   recusa uma suspensa, cria a sessão e liga o rasto. A foto da conta Google
   entra depois da resposta (lib/foto.js:fotoDaGoogle, KAN-565): a entrada não
   espera por ela nem falha com ela.
   Recebe: c — o contexto do pedido (env, request e, se houver, ctx); payload —
   {sub, email, name, picture?} do token; nome (opcional) — o nome que o cliente mandou, que ganha ao
   do token numa conta nova.
   Devolve: promessa da Response — {id, email, name, novo?} com o cookie da
   sessão, ou o erro (400 da casa ou sem email, 403 suspensa). */
export async function entrarPelaGoogle(c, payload, nome) {
  const { env, request } = c;
  const col = 'google_sub';
  const email = String(payload.email || '').trim().toLowerCase();
  {
    const { dominioDaCasa } = await import('../lib/correio.js');
    if (dominioDaCasa(email)) return err(400, FRASE_DA_CASA);
  }
  let user = await env.DB.prepare(`SELECT * FROM users WHERE ${col} = ? AND deleted_at IS NULL`)
    .bind(payload.sub)
    .first();
  if (!user && email) {
    user = await env.DB.prepare('SELECT * FROM users WHERE email = ? AND deleted_at IS NULL').bind(email).first();
    if (user) await env.DB.prepare(`UPDATE users SET ${col} = ? WHERE id = ?`).bind(payload.sub, user.id).run();
  }
  /* a conta nasce neste pedido? É o que a app precisa de saber para abrir as
     boas-vindas (web/cloud/entrada.js:socialLogin), e só o servidor o sabe:
     a resposta é a mesma para quem já tinha conta, mais o novo:true de quem
     a acabou de criar */
  let nova = false;
  if (!user) {
    if (!email) return err(400, 'A tua conta Google não tem um email que a app possa usar. Cria a conta com um email e uma palavra-passe.');
    const name = String(nome || payload.name || '').trim();
    let id = newUserId();
    while (await env.DB.prepare('SELECT 1 FROM users WHERE id = ?').bind(id).first()) id = newUserId();
    // nasce confirmada: a Google só dá contas com o email confirmado (oauth.js)
    await env.DB.prepare(
      `INSERT INTO users (id, email, name, pass_hash, pass_salt, created_at, ${col}, email_verified_at) VALUES (?, ?, ?, '', '', ?, ?, ?)`
    )
      .bind(id, email, name, now(), payload.sub, now())
      .run();
    user = { id, email, name, email_verified_at: now() };
    nova = true;
  }
  /* Uma conta de palavra-passe por confirmar com o mesmo email fica
     confirmada: o fornecedor acabou de provar que o email é de quem entra.
     E fecha-se a pré-apropriação (decisão do Martinho, 2026-10-29): quem
     criou a conta com este email nunca provou que era dele, por isso a
     palavra-passe sai (fica como uma conta só da Google, pass_hash '') e
     as outras sessões caem (sess_epoch + 1; a sessão desta entrada já
     nasce com o epoch novo). A foto de perfil que lá estivesse também sai
     (KAN-565): era de quem a criou, e aparecia com o nome de quem entra. Quem a criou e quer palavra-passe usa o
     «Esqueci-me da palavra-passe», que chega a este email. */
  if (user.email_verified_at == null && email && String(user.email || '').toLowerCase() === email) {
    await env.DB.batch([
      env.DB.prepare(
        `UPDATE users SET email_verified_at = COALESCE(email_verified_at, ?), pass_hash = '', pass_salt = '',
           foto_versao = NULL, foto_origem = NULL,
           sess_epoch = COALESCE(sess_epoch, 0) + 1 WHERE id = ?`
      ).bind(now(), user.id),
      // as ligações de repor que alguém tenha pedido com a palavra-passe antiga também deixam de valer
      env.DB.prepare('UPDATE password_resets SET used_at = ? WHERE user_id = ? AND used_at IS NULL').bind(now(), user.id),
    ]);
    user.sess_epoch = (user.sess_epoch || 0) + 1;
    user.pass_hash = '';
    // a imagem: se o R2 falhar, já ninguém a serve, e sai com a conta
    if (user.foto_versao) try { await apagarFotosDaConta(env, user.id); } catch (e) { console.error('foto: a de uma conta por confirmar não saiu do R2'); }
  }
  if (user.suspended_at) {
    return err(403, FRASE_SUSPENSA);
  }
  const token2 = await createSession(env, user.id, user.sess_epoch || 0);
  await ligarAoEntrar(env, request, user.id);
  const foto = fotoDaGoogle(env, user.id, payload.picture);
  if (c.ctx && typeof c.ctx.waitUntil === 'function') c.ctx.waitUntil(foto);
  else await foto;
  // a Google provou quem entra: o aparelho fica conhecido da conta (o travão por conta, na entrada)
  return comAparelho(env, request, user.id, json({ id: user.id, email: user.email, name: user.name, ...(nova ? { novo: true } : {}), ...tokenNoCorpo(env, request, token2) }, 200, {
    'Set-Cookie': sessionCookie(token2),
  }));
}
