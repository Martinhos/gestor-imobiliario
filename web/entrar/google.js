/* A página do browser da entrada com o Google na app Android (KAN-189).

   A Google não deixa entrar dentro de uma WebView, por isso a APK abre
   /entrar/google?desafio=… num separador do browser (um Custom Tab) por cima
   da app. O desafio é o SHA-256 de um verificador que só a app conhece
   (RFC 7636; web/cloud/entrada.js:CW.entrarComGoogleNaApp). Aqui: lê o
   desafio, carrega o botão da Google com o client id do /api/auth/config e,
   com a credencial, grava a entrada no servidor (POST /api/auth/google/app,
   worker/src/rotas/auth.js), que devolve um código. A página devolve a app à
   frente com esse código no endereço (<esquema>://google?codigo=…, pelo
   intent:// do browser) e a app troca o verificador e o código pela sessão.

   Esta página nunca cria sessão no browser, e o token da Google nunca vai num
   endereço. Os estados escrevem-se no #eg_texto e no #eg_erro; os estilos são
   os do web/estilos.css (o bloco «kanban-12-01 leaf-1.1»). */
'use strict';

(function () {
  // o desafio: base64url(SHA-256), 43 caracteres sem «=»
  var DESAFIO_RE = /^[A-Za-z0-9_-]{43}$/;
  var GIS = 'https://accounts.google.com/gsi/client';

  /* É um desafio que a app podia ter gerado?
     Recebe: d — o texto do ?desafio= (ou null).
     Devolve: true ou false. */
  function desafioValido(d) {
    return typeof d === 'string' && DESAFIO_RE.test(d);
  }

  /* A app de cada ambiente: o esquema do endereço de regresso e o pacote,
     como o android/app/build.gradle os dá a cada flavor (o dev instala-se ao
     lado da produção, e as duas não podem disputar o mesmo esquema).
     Recebe: host — o location.hostname desta página.
     Devolve: {esquema, pacote}. */
  function appDoHost(host) {
    return host === 'dev.rendorium.com'
      ? { esquema: 'rendorium-dev', pacote: 'pt.gestorimobiliario.app.dev' }
      : { esquema: 'rendorium', pacote: 'pt.gestorimobiliario.app' };
  }

  /* O endereço que devolve a app à frente com o código: um intent:// que o
     browser do Android abre na app do pacote certo (com o singleTask, a
     MainActivity volta à frente e o separador do browser fecha-se). O código
     sozinho não serve de nada: a troca pede também o verificador, que nunca
     saiu da app.
     Recebe: host — o location.hostname; codigo — os 64 hex do servidor.
     Devolve: o endereço (texto). */
  function enderecoDeVolta(host, codigo) {
    var a = appDoHost(host);
    return 'intent://google?codigo=' + encodeURIComponent(String(codigo || '')) +
      '#Intent;scheme=' + a.esquema + ';package=' + a.pacote + ';end';
  }

  /* O tema do aparelho, como a app o faz (web/app/tema.js): a classe dark
     no <html>, que é o que o web/estilos.css lê.
     Devolve: nada. */
  function aplicarTema() {
    try {
      var mq = window.matchMedia('(prefers-color-scheme: dark)');
      var pintar = function () { document.documentElement.classList.toggle('dark', !!mq.matches); };
      pintar();
      if (mq.addEventListener) mq.addEventListener('change', pintar);
    } catch (e) {}
  }

  /* Escreve o estado da página: o título, a frase e o erro.
     Recebe: titulo (null mantém o que está); texto; erro (opcional).
     Devolve: nada. */
  function dizer(titulo, texto, erro) {
    var t = document.getElementById('eg_tit');
    if (t && titulo != null) t.textContent = titulo;
    var p = document.getElementById('eg_texto');
    if (p) p.textContent = texto || '';
    var e = document.getElementById('eg_erro');
    if (e) e.textContent = erro || '';
  }

  /* Põe uma ligação em forma de botão na zona das ações (troca a que lá
     estiver).
     Recebe: rotulo; href; principal — true para o botão cheio.
     Devolve: o elemento <a>. */
  function acao(rotulo, href, principal) {
    var zona = document.getElementById('eg_acoes');
    var a = document.createElement('a');
    a.className = 'btn ent-botao' + (principal ? ' primary' : '');
    a.href = href;
    a.textContent = rotulo;
    if (zona) { zona.textContent = ''; zona.appendChild(a); }
    return a;
  }

  /* Mostra ou esconde o botão da Google.
     Recebe: ver — true para o mostrar.
     Devolve: nada. */
  function botaoDaGoogle(ver) {
    var g = document.getElementById('eg_gbtn');
    if (g) g.classList.toggle('u-d-none', !ver);
  }

  /* A entrada ficou gravada: diz que está pronto, com o «Voltar à app», e
     tenta abrir a app logo (o botão fica para quando o browser não deixa).
     Recebe: codigo — os 64 hex que o servidor devolveu.
     Devolve: nada. */
  function pronto(codigo) {
    botaoDaGoogle(false);
    try { if (window.google && google.accounts && google.accounts.id) google.accounts.id.disableAutoSelect(); } catch (e) {}
    dizer('Pronto', 'Volta à app para acabar de entrar. Se ela não abrir sozinha, toca em «Voltar à app».');
    var volta = enderecoDeVolta(location.hostname, codigo);
    acao('Voltar à app', volta, true);
    setTimeout(function () { try { location.href = volta; } catch (e) {} }, 150);
  }

  /* Grava no servidor a entrada com o desafio desta página e a credencial que
     a Google acabou de dar. Um erro fica escrito, e o botão da Google fica
     para tentar outra vez (menos num pedido já usado, que só a app renova).
     Recebe: desafio; credencial — o ID token do callback da Google.
     Devolve: promessa que acaba com o estado escrito. */
  function gravar(desafio, credencial) {
    dizer(null, 'A confirmar a tua conta…');
    botaoDaGoogle(false);
    return fetch('/api/auth/google/app', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ credential: credencial, desafio: desafio }),
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (r.ok && j && typeof j.codigo === 'string') { pronto(j.codigo); return; }
        // um token recusado traz a razão técnica da verificação (em inglês): a página diz o que fazer
        var msg = r.status === 401 ? 'A Google não confirmou a tua conta. Tenta outra vez.'
          : (j && j.error) || 'Não foi possível entrar com o Google. Tenta outra vez.';
        if (r.status === 409 || r.status === 400) {
          dizer(null, 'Volta à app e toca outra vez em «Continuar com o Google».', msg);
        } else {
          dizer(null, 'Escolhe a tua conta Google para tentar outra vez.', msg);
          botaoDaGoogle(true);
        }
      });
    }).catch(function () {
      dizer(null, 'Escolhe a tua conta Google para tentar outra vez.', 'Sem ligação ao servidor. Verifica a rede e tenta outra vez.');
      botaoDaGoogle(true);
    });
  }

  /* Espera pelo script da Google, que a página traz escrito (#eg_gis, async):
     pode já ter carregado, ou ainda não.
     Recebe: cb — chamado sem argumentos quando ele está pronto.
     Devolve: nada. */
  function esperarGis(cb) {
    if (window.google && google.accounts && google.accounts.id) { cb(); return; }
    var s = document.getElementById('eg_gis');
    var falhou = function () {
      dizer(null, '', 'Não foi possível carregar a entrada com o Google. Verifica a rede e recarrega a página.');
    };
    if (!s || s.getAttribute('src') !== GIS) { falhou(); return; }
    s.addEventListener('load', function () { if (window.google && google.accounts && google.accounts.id) cb(); else falhou(); });
    s.addEventListener('error', falhou);
  }

  /* O arranque: o tema, o desafio do endereço e, com ele, o botão da Google.
     Sem desafio (ou mal formado) diz que a página se abre a partir da app,
     e não faz mais nada.
     Devolve: nada. */
  function arrancar() {
    aplicarTema();
    var desafio = null;
    try { desafio = new URLSearchParams(location.search).get('desafio'); } catch (e) {}
    if (!desafioValido(desafio)) {
      dizer('Entrar com o Google',
        'Esta página abre-se a partir da app Rendorium para Android, quando tocas em «Continuar com o Google» no ecrã de entrada.');
      acao('Abrir a Rendorium no browser', '/', false);
      return;
    }
    fetch('/api/auth/config', { credentials: 'same-origin' })
      .then(function (r) { return r.json(); })
      .then(function (cfg) {
        if (!cfg || !cfg.google) {
          dizer(null, 'A entrada com o Google não está disponível neste momento. Volta à app e entra com o email e a palavra-passe.');
          return;
        }
        dizer(null, 'Escolhe a tua conta Google. Depois voltas à app, já com a sessão iniciada.');
        esperarGis(function () {
          try {
            google.accounts.id.initialize({
              client_id: cfg.google,
              callback: function (resp) { gravar(desafio, resp && resp.credential); },
              auto_select: false,
              cancel_on_tap_outside: true,
            });
            var g = document.getElementById('eg_gbtn');
            // no escuro, o botão escuro da Google: o claro era um rectângulo branco a meio da noite
            var escuro = document.documentElement.classList.contains('dark');
            if (g) google.accounts.id.renderButton(g, { theme: escuro ? 'filled_black' : 'outline', size: 'large', width: 320, text: 'continue_with', locale: 'pt-PT' });
            botaoDaGoogle(true);
          } catch (e) {
            dizer(null, '', 'Não foi possível mostrar a entrada com o Google. Recarrega a página.');
          }
        });
      })
      .catch(function () {
        dizer(null, '', 'Sem ligação ao servidor. Verifica a rede e recarrega a página.');
      });
  }

  // as peças puras, para os testes (testes/google-app.test.js)
  window.EntrarGoogle = { desafioValido: desafioValido, appDoHost: appDoHost, enderecoDeVolta: enderecoDeVolta };

  if (document.getElementById('eg')) arrancar();
})();
