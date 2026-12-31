// A conta de quem está ligado: dados, termos, avisos por email, palavra-passe, sessões e apagar.
import { createSession, destroySession, sessionCookie, palavraNova, conferePalavra, tokenNoCorpo } from '../auth.js';
import { json, err, body, now, weakPassword, TERMS_VERSION } from '../lib/http.js';
import { termosDaPessoa, guardarNosTermos, temDeAceitar } from '../lib/termos.js';
import { rateLimit } from '../lib/limites.js';
import { purgeAccount } from '../lib/acesso.js';
import { estadoDoEmail, pedirConfirmacao } from './auth.js';

/* O pass_hash ao acaso das contas de teste de antes de 2026-09-04 (dd4d893):
   48 algarismos hexadecimais, que nenhuma palavra-passe dá (um hash de
   verdade, auth.js:hashPassword, é o base64 de 32 bytes: 44 caracteres). */
const PALAVRA_AO_ACASO = /^[0-9a-f]{48}$/;

/* Uma conta de teste do /test, fora de produção, com a palavra-passe que
   ninguém conhece: as de antes do dd4d893 nasciam com um pass_hash ao acaso
   (PALAVRA_AO_ACASO), e o .github/workflows/limpar-dev.yml, que se corre à
   mão e apaga todas as contas, correu pela última vez na véspera (2026-09-03),
   por isso o dev ainda as pode ter. Desde o dd4d893 nascem sem palavra-passe
   (pass_hash vazio), e uma de teste só a tem quando alguém lha deu (o
   «Email por confirmar» do Lab, teste.js:emailPorConfirmar, ou o back
   office): essa conhece-se, e conta como a de qualquer conta.
   Recebe: env — o ambiente do worker (ENV_NAME); me — o utilizador da
   sessão (email); full — a linha de users (pass_hash), ou null.
   Devolve: booleano. */
function palavraQueNinguemConhece(env, me, full) {
  const eDeTeste = !!env.ENV_NAME && /@teste\.rendorium\.com$/i.test(me.email || '');
  return eDeTeste && !!full && PALAVRA_AO_ACASO.test(String(full.pass_hash || ''));
}

/* Se a conta tem palavra-passe que se possa pedir: o /api/me diz-lho à app
   (temPalavraPasse), e apagar a conta e recusar os termos (KAN-454) pedem-na.
   As só Google não a têm e confirmam só com o APAGAR; as de teste com uma
   palavra-passe ao acaso (palavraQueNinguemConhece) também não contam.
   Recebe: env — o ambiente do worker (ENV_NAME); me — o utilizador da
   sessão (email); full — a linha de users (pass_hash), ou null.
   Devolve: booleano. */
function pedePalavraPasse(env, me, full) {
  return !!(full && full.pass_hash) && !palavraQueNinguemConhece(env, me, full);
}

/* As rotas da própria conta: /api/me (ver e apagar), os termos, os avisos
   por email (/api/conta/avisos), a palavra-passe e as sessões. Tudo aqui
   chega já autenticado — o `me` vem no contexto. O que mexe em credenciais sobe o sess_epoch, que é o que deita
   abaixo as sessões dos outros aparelhos, e põe um cookie novo para este
   continuar dentro (o token só vai no corpo fora de produção, a pedido —
   tokenNoCorpo, auth.js). Sem rota que sirva não devolve nada, e o worker segue.
   Recebe: c — o contexto do pedido montado pelo handleApi (env, request,
   path, method e o utilizador em c.me).
   Devolve: a Response da rota que casar com o pedido, ou nada (undefined)
   para o encaminhador tentar a seguinte. */
export async function rotasConta(c) {
  const { env, request, path, method, me } = c;

  if (path === '/api/me' && method === 'GET') {
    // a confirmação do email: a app pinta a faixa (até confirmarAte) ou o ecrã
    const em = await estadoDoEmail(env, me);
    // se apagar a conta (e recusar os termos) pede a palavra-passe: a janela mostra o campo, ou não
    const full = await env.DB.prepare(
      `SELECT pass_hash, terms_version, termos_avisados, termos_avisados_em, termos_vistos, termos_vistos_em, termos_usados, novidades_email
         FROM users WHERE id = ?`).bind(me.id).first();
    return json({
      id: me.id, email: me.email, name: me.name,
      terms: me.terms_version || null,
      termsCurrent: TERMS_VERSION,
      // o que falta quanto aos Termos: aceitar com um toque, ver o aviso de uma versão nova, ou guardar o uso (lib/termos.js)
      termos: termosDaPessoa(full || {}, now()),
      // o interruptor das novidades por email, como o ecrã dos Termos o mostra (KAN-581)
      novidades: !full || Number(full.novidades_email) !== 0,
      emailConfirmado: em.confirmado,
      confirmarAte: em.ate,
      temPalavraPasse: pedePalavraPasse(env, me, full),
      // na vista só de leitura da equipa (KAN-527): até quando dura, para a faixa da app
      ...(me.leitura ? { leitura: { fimAt: me.leitura.fimAt } } : {}),
    });
  }

  /* Reenviar o email «Confirma o teu email». Só com sessão — sem ela, era uma
     porta para saber que emails têm conta e para encher a caixa de alguém.
     Uma ligação nova larga as anteriores por usar (pedirConfirmacao), e há um
     teto de 3 por hora por conta. Sem RESEND_API_KEY (um servidor local) não
     é uma falha, como em todo o correio; com ele, um email que não saiu diz-se. */
  if (path === '/api/me/confirmar/reenviar' && method === 'POST') {
    const em = await estadoDoEmail(env, me);
    if (em.confirmado) return json({ ok: true, emailConfirmado: true, msg: 'O teu email já está confirmado.' });
    if (!(await rateLimit(env, 'verif:' + me.id, 3, 3600))) {
      return err(429, 'Já pediste 3 emails nesta hora. Espera um pouco, e vê também a pasta de spam.');
    }
    const r = await pedirConfirmacao(env, me, new URL(request.url).origin);
    if (!r.enviado) {
      console.error('confirmar: email não enviado —', r.motivo);
      if (env.RESEND_API_KEY) return err(502, 'Não deu para enviar o email agora. Tenta daqui a pouco.');
    }
    return json({ ok: true, emailConfirmado: false, msg: 'Ligação nova enviada para ' + me.email + '.' });
  }

  /* Aceitar os termos em vigor. Recusar apaga a conta — está explicado no
     ecrã que faz o pedido — e por isso pede o mesmo que o «Apagar a minha
     conta» das Definições (KAN-454): escrever APAGAR e, numa conta com
     palavra-passe, a palavra-passe (pedePalavraPasse); sem isto, quem tivesse
     a sessão de outra pessoa por instantes apagava-lhe a conta por aqui. E só
     se recusa o que há para recusar: com os termos em vigor já aceites, a
     recusa não apaga nada. A palavra-passe errada é 403, não 401: a app lê
     um 401 nesta rota como sessão caída (cloud/nucleo.js:sessaoCaiu) e punha
     a pessoa no ecrã de entrada. As tentativas contam no travão da
     palavra-passe (pw:, o mesmo da mudança).
     Uma versão nova depois da TERMOS_PASSAGEM não se aceita aqui (KAN-582):
     { visto } guarda que o aviso dela foi visto na app, e { uso } o primeiro
     toque depois do dia em que passou a valer (lib/termos.js). */
  if (path === '/api/me/terms' && method === 'POST') {
    const b = await body(request);
    if (b && b.accept === true) {
      await env.DB.prepare('UPDATE users SET terms_version = ?, terms_at = ? WHERE id = ?')
        .bind(TERMS_VERSION, now(), me.id)
        .run();
      // o interruptor das novidades por email do mesmo ecrã (KAN-581)
      if (typeof b.novidades === 'boolean') {
        await env.DB.prepare('UPDATE users SET novidades_email = ?, novidades_escolha_em = ? WHERE id = ?').bind(b.novidades ? 1 : 0, now(), me.id).run();
      }
      return json({ ok: true, terms: TERMS_VERSION });
    }
    if (b && b.accept === false) {
      if (String(b.confirm || '').trim().toUpperCase() !== 'APAGAR') {
        return err(400, 'Escreve APAGAR para confirmar que queres apagar a conta.');
      }
      if (!temDeAceitar(me.terms_version)) {
        return err(400, 'Já aceitaste os termos em vigor. Para apagar a conta, usa Definições → Segurança → Apagar a conta.');
      }
      const full = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(me.id).first();
      if (pedePalavraPasse(env, me, full)) {
        if (!String(b.password || '').trim()) return err(400, 'Escreve a tua palavra-passe.');
        if (!(await rateLimit(env, 'pw:' + me.id, 10, 900))) return err(429, 'Demasiadas tentativas. Espera uns minutos.');
        if (!(await conferePalavra(env, String(b.password), full)).ok) return err(403, 'A palavra-passe está errada.');
      }
      await purgeAccount(env, me.id);
      await destroySession(env, me.token);
      return json({ ok: true, deleted: true }, 200, { 'Set-Cookie': sessionCookie('', true) });
    }
    if (b && (typeof b.visto === 'string' || typeof b.uso === 'string')) {
      return json({ ok: true, termos: await guardarNosTermos(env, me.id, b, now()) });
    }
    return err(400, 'Corpo inválido.');
  }

  // Os avisos por email dos planeados em atraso (lib/avisos-atraso.js):
  // ligados por omissão, a linha «Avisos por email» das Definições lê-os e
  // muda-os aqui. O corpo é { email: true|false }, e mais nada.
  if (path === '/api/conta/avisos' && method === 'GET') {
    const u = await env.DB.prepare('SELECT avisos_email FROM users WHERE id = ?').bind(me.id).first();
    return json({ email: !u || Number(u.avisos_email) !== 0 });
  }
  if (path === '/api/conta/avisos' && method === 'POST') {
    const b = await body(request);
    if (!b || typeof b !== 'object' || typeof b.email !== 'boolean') return err(400, 'Corpo inválido.');
    await env.DB.prepare('UPDATE users SET avisos_email = ? WHERE id = ?').bind(b.email ? 1 : 0, me.id).run();
    return json({ email: b.email });
  }

  /* O email das novidades de cada versão (KAN-581, lib/avisos-novidades.js):
     ligado por omissão. A linha «Novidades por email» das Definições lê-o e
     muda-o aqui; o corpo é { ligado: true|false }. Fica quando se escolheu: é
     a lista de quem se opôs (Lei 41/2004, artigo 13.º-B). */
  if (path === '/api/conta/novidades' && method === 'GET') {
    const u = await env.DB.prepare('SELECT novidades_email FROM users WHERE id = ?').bind(me.id).first();
    return json({ ligado: !u || Number(u.novidades_email) !== 0 });
  }
  if (path === '/api/conta/novidades' && method === 'POST') {
    const b = await body(request);
    if (!b || typeof b !== 'object' || typeof b.ligado !== 'boolean') return err(400, 'Corpo inválido.');
    await env.DB.prepare('UPDATE users SET novidades_email = ?, novidades_escolha_em = ? WHERE id = ?').bind(b.ligado ? 1 : 0, now(), me.id).run();
    return json({ ligado: b.ligado });
  }

  // Mudar a palavra-passe (ou definir uma, numa conta que entra com Google).
  // Todas as outras sessões caem: é a forma de expulsar quem tenha roubado
  // um token, já que a sessão continua válida por 30 dias.
  if (path === '/api/me/password' && method === 'POST') {
    const b = await body(request);
    if (!b || !b.next) return err(400, 'Falta a nova palavra-passe.');
    if (weakPassword(b.next)) {
      return err(400, 'A palavra-passe precisa de pelo menos 8 caracteres, com maiúsculas, minúsculas, números e um símbolo.');
    }
    const full = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(me.id).first();
    // a atual só se pede a quem a pode saber: uma conta de teste com a ao acaso define uma, como a só Google
    if (pedePalavraPasse(env, me, full)) {
      if (!(await rateLimit(env, 'pw:' + me.id, 10, 900))) return err(429, 'Demasiadas tentativas. Espera uns minutos.');
      if (!b.current || !(await conferePalavra(env, String(b.current), full)).ok) {
        return err(401, 'A palavra-passe atual está errada.');
      }
    }
    const { hash, salt, v } = await palavraNova(env, String(b.next));
    const epoch = (full.sess_epoch || 0) + 1;
    /* as ligações de repor ainda por usar caem com a troca (KAN-374), como
       no repor e na entrada com Google (rotas/auth.js): quem muda a
       palavra-passe por desconfiar de alguém não deixa uma ligação pendente
       a trocá-la outra vez */
    await env.DB.batch([
      env.DB.prepare('UPDATE users SET pass_hash = ?, pass_salt = ?, pass_v = ?, sess_epoch = ? WHERE id = ?')
        .bind(hash, salt, v, epoch, me.id),
      env.DB.prepare('UPDATE password_resets SET used_at = ? WHERE user_id = ? AND used_at IS NULL').bind(now(), me.id),
    ]);
    // este aparelho continua com sessão (o cookie novo); os outros ficam de fora
    const token = await createSession(env, me.id, epoch);
    return json({ ok: true, ...tokenNoCorpo(env, request, token) }, 200, { 'Set-Cookie': sessionCookie(token) });
  }

  // Terminar a sessão em todos os outros aparelhos.
  if (path === '/api/me/sessions' && method === 'DELETE') {
    const full = await env.DB.prepare('SELECT sess_epoch FROM users WHERE id = ?').bind(me.id).first();
    const epoch = ((full && full.sess_epoch) || 0) + 1;
    await env.DB.prepare('UPDATE users SET sess_epoch = ? WHERE id = ?').bind(epoch, me.id).run();
    const token = await createSession(env, me.id, epoch);
    return json({ ok: true, ...tokenNoCorpo(env, request, token) }, 200, { 'Set-Cookie': sessionCookie(token) });
  }

  // Apagar a conta: os dados próprios desaparecem e a identidade fica como
  // «Conta apagada», para as referências noutras contas continuarem a fazer
  // sentido sem revelar quem era.
  if (path === '/api/me' && method === 'DELETE') {
    const b = await body(request);
    if (!b || String(b.confirm || '').trim().toUpperCase() !== 'APAGAR') {
      return err(400, 'Escreve APAGAR para confirmar.');
    }
    const full = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(me.id).first();
    // quem tem palavra-passe confirma com ela; contas Google confirmam so com a
    // palavra, e as de teste so sem a palavra-passe ao acaso (pedePalavraPasse)
    if (pedePalavraPasse(env, me, full)) {
      if (!b.password) return err(401, 'Escreve a tua palavra-passe.');
      if (!(await conferePalavra(env, String(b.password), full)).ok) {
        return err(401, 'Palavra-passe errada.');
      }
    }
    /* uma conta de teste com dono não deixa quem testa no ecrã de login:
       apagada esta, entra-se logo na irmã — ou numa acabada de criar */
    let proxima = null;
    if (env.ENV_NAME && /@teste\.rendorium\.com$/i.test(me.email || '')) {
      try {
        const eu2 = await env.DB.prepare('SELECT test_owner FROM users WHERE id = ?').bind(me.id).first();
        if (eu2 && eu2.test_owner) {
          const { proximaContaDeTeste, agenteDe, largarSessoesDoBrowser } = await import('../teste.js');
          await purgeAccount(env, me.id);
          await destroySession(env, me.token);
          proxima = await proximaContaDeTeste(env, eu2.test_owner, agenteDe(request));
          await largarSessoesDoBrowser(env, request, proxima.token);   // e a do cookie, se for outra
          return json({ ok: true, proxima }, 200, { 'Set-Cookie': sessionCookie(proxima.token) });
        }
      } catch (e) { /* sem próxima, segue o caminho normal */ }
    }
    await purgeAccount(env, me.id);
    await destroySession(env, me.token);
    return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie('', true) });
  }
}
