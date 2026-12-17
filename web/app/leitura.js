/* A vista só de leitura da equipa (KAN-527): alguém do suporte abre, no back
   office, a conta de uma pessoa que o autorizou, e a app abre-se aqui numa
   janela própria, em /?leitura=<id da vista>, depois de o bilhete entrar
   (worker/src/leitura.js). Este ficheiro carrega antes de todos os outros,
   e sem o ?leitura no endereço não faz nada.

   Com ele:
   - nada desta janela fica no aparelho: o localStorage e o sessionStorage
     passam a viver só em memória, sem IndexedDB, sem Cache Storage e sem
     service worker (a app normal, noutro separador, não se mistura com
     esta). Se o browser não deixar trocar algum deles, a janela pára antes
     de carregar o resto (fecha em caso de falha);
   - nada da conta sai para o aparelho por outro caminho: sem descargas
     (<a download>, a cópia, as folhas, os PDFs, os anexos), sem a folha de
     partilha nem a área de transferência, e sem a ponte da APK
     (window.Android: saveAs, shareText, openFile, os lembretes). Os botões
     ficam à vista, como a pessoa os vê, mas o ficheiro não nasce;
   - cada pedido à mesma origem leva o cabeçalho X-Rendorium-Leitura com o id
     da vista: é só com ele que o servidor aceita o cookie de leitura, e só
     com ele que a identidade é a da pessoa (sem ele, o pedido seria de quem
     é da equipa, na conta dele). As escritas recusam-se aqui antes de
     saírem, e o servidor recusa-as outra vez; o sendBeacon (que não leva
     cabeçalhos) cala-se, menos o do fecho;
   - a faixa de cima diz de quem é a conta, até quando, e tem o «Sair»;
   - fechar ou recarregar a janela fecha a vista no servidor (o sendBeacon do
     pagehide, só com o cookie), e a vista acabada mostra o ecrã que o diz.

   As outras peças da app perguntam por window.CW_LEITURA: o save repõe o que
   estava e diz «Só leitura» (cloud/nucleo.js), o envio não corre, o arranque
   é o desta vista (cloud/entrada.js), e o rasto, as apresentações e as
   novidades ficam de fora. */
'use strict';

/* O id da vista no endereço, se esta janela é uma vista só de leitura.
   Recebe: busca — o location.search.
   Devolve: o id (um UUID) ou ''. */
function idDaVistaNoEndereco(busca) {
  var m = /[?&]leitura=([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:&|$)/.exec(String(busca || ''));
  return m ? m[1] : '';
}

/* A segunda rede das saídas para o aparelho: as funções da app que
   descarregam, partilham ou gravam pela APK perguntam-na primeiro (a cópia,
   as folhas, os PDFs, os anexos, o relatório, os lembretes). Numa vista só
   de leitura diz «Só leitura» e a função não gera o ficheiro.
   Devolve: true quando esta janela é uma vista só de leitura (e já avisou). */
function soLeituraSemFicheiro() {
  var L = typeof window !== 'undefined' ? window.CW_LEITURA : null;
  if (!L) return false;
  try { if (typeof L.semFicheiro === 'function') L.semFicheiro(); } catch (e) { /* o aviso não trava a recusa */ }
  return true;
}

/* Um Storage que vive só em memória: o mesmo feitio do localStorage, para a
   app o usar sem saber, e nada no disco.
   Devolve: o objeto com getItem, setItem, removeItem, clear, key e length. */
function armazemEmMemoria() {
  var dados = {};
  return {
    getItem: function (k) { k = String(k); return Object.prototype.hasOwnProperty.call(dados, k) ? dados[k] : null; },
    setItem: function (k, v) { dados[String(k)] = String(v); },
    removeItem: function (k) { delete dados[String(k)]; },
    clear: function () { dados = {}; },
    key: function (i) { var ks = Object.keys(dados); return i >= 0 && i < ks.length ? ks[i] : null; },
    get length() { return Object.keys(dados).length; },
  };
}

(function () {
  var vistaId = idDaVistaNoEndereco(typeof location !== 'undefined' && location ? location.search : '');
  if (!vistaId) return;
  var CABECALHO = 'X-Rendorium-Leitura';
  var SAIR = '/api/leitura/sair';
  var FRASE_SO_LEITURA = 'Só leitura: nesta vista não se muda nada.';
  var FRASE_SEM_FICHEIRO = 'Só leitura: nesta vista não se descarrega nem se partilha nada.';
  // os métodos da ponte da APK (MainActivity, @JavascriptInterface): calam-se todos, se a ponte não sair
  var PONTE = ['saveAs', 'openFile', 'shareText', 'scheduleReminders', 'descarregarApk', 'entrarComGoogle', 'entrarComGoogleNativo', 'toast', 'versaoApk'];
  var fetchDeAntes = window.fetch ? window.fetch.bind(window) : null;
  var beaconDeAntes = navigator.sendBeacon ? navigator.sendBeacon.bind(navigator) : null;

  /* Troca uma propriedade do window ou do navigator, sem rebentar se o
     browser não deixar.
     Recebe: alvo — o objeto; nome — a propriedade; valor — o que fica.
     Devolve: nada. */
  function trocar(alvo, nome, valor) {
    try { Object.defineProperty(alvo, nome, { value: valor, configurable: true, writable: true }); } catch (e) { /* fica o do browser */ }
  }

  var memL = armazemEmMemoria(), memS = armazemEmMemoria();
  trocar(window, 'localStorage', memL);
  trocar(window, 'sessionStorage', memS);
  trocar(window, 'indexedDB', undefined);
  trocar(window, 'caches', undefined);
  trocar(navigator, 'serviceWorker', undefined);
  trocar(navigator, 'sendBeacon', function () { return true; });

  /* Fecha em caso de falha: se algum dos armazéns não ficou trocado, a app
     gravaria a conta vista no aparelho de quem é da equipa, por cima dos
     dados dele. Fecha a vista no servidor, pára a página antes dos outros
     scripts e diz porquê. */
  var isolada = false;
  try {
    isolada = window.localStorage === memL && window.sessionStorage === memS &&
      window.indexedDB === undefined && window.caches === undefined && navigator.serviceWorker === undefined;
  } catch (e) { isolada = false; }
  if (!isolada) {
    window.CW_LEITURA = { vistaId: vistaId, bloqueada: true, repor: function () {}, guardarCopia: function () {}, acabou: function () {}, sair: function () {}, arrancar: function () {} };
    try { if (beaconDeAntes) beaconDeAntes(SAIR + '?porque=janela'); } catch (e) {}
    try { window.stop(); } catch (e) {}
    try { document.documentElement.textContent = 'Este browser não deixa abrir a vista só de leitura sem guardar nada no aparelho. Fecha esta janela.'; } catch (e) {}
    throw new Error('vista só de leitura: o armazenamento não ficou isolado');
  }

  var avisadoFicheiroEm = 0;
  /* O aviso de quando se tenta levar um ficheiro: no máximo um a cada três
     segundos, como o «Só leitura» do save.
     Devolve: nada. */
  function semFicheiro() {
    var agora = Date.now();
    if (agora - avisadoFicheiroEm < 3000) return;
    avisadoFicheiroEm = agora;
    try { if (typeof toast === 'function') toast(FRASE_SEM_FICHEIRO); } catch (e) {}
  }

  /* A ponte da APK sai; se não se deixar tirar, cada método dela fica mudo
     (os lembretes da conta vista não se agendam no telemóvel de quem vê, e
     nada se grava nem se partilha). */
  if (window.Android) {
    var ponte = window.Android;
    trocar(window, 'Android', undefined);
    if (window.Android) {
      PONTE.forEach(function (k) {
        try { if (typeof ponte[k] === 'function') trocar(ponte, k, function () { semFicheiro(); }); } catch (e) {}
      });
    }
  }
  trocar(navigator, 'share', undefined);
  trocar(navigator, 'clipboard', undefined);
  /* As descargas: um <a download> (o descarregarBlob, o da APK, um que a
     pessoa tenha) não descarrega, nem pelo clique de código nem pelo dedo.
     Abrir um anexo para o ver numa janela continua. */
  try {
    var clicarDeAntes = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () {
      if (this.hasAttribute && this.hasAttribute('download')) { semFicheiro(); return; }
      return clicarDeAntes.apply(this, arguments);
    };
  } catch (e) { /* sem o protótipo: fica a guarda do clique abaixo e a das funções da app */ }
  window.addEventListener('click', function (e) {
    var a = e.target && e.target.closest && e.target.closest('a[download]');
    if (a) { e.preventDefault(); e.stopImmediatePropagation(); semFicheiro(); }
  }, true);

  /* A resposta que a recusa local dá: a mesma que o servidor daria.
     Devolve: uma Response 403 com { error, erro: 'so_leitura' }. */
  function recusa() {
    return new Response(JSON.stringify({ error: FRASE_SO_LEITURA, erro: 'so_leitura' }), {
      status: 403, headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }

  /* O fetch desta janela: à mesma origem, leituras com o cabeçalho da vista;
     escritas recusadas aqui. Outras origens seguem como estavam (não levam
     os cookies da app).
     Recebe: entrada — o URL ou o Request; init (opcional) — as opções.
     Devolve: a promessa da Response. */
  function fetchDaLeitura(entrada, init) {
    var url;
    try { url = new URL(typeof entrada === 'string' || entrada instanceof URL ? String(entrada) : entrada.url, location.href); } catch (e) { return Promise.reject(e); }
    if (url.origin !== location.origin) return fetchDeAntes(entrada, init);
    var metodo = String((init && init.method) || (entrada && typeof entrada === 'object' && entrada.method) || 'GET').toUpperCase();
    if (metodo !== 'GET' && metodo !== 'HEAD') return Promise.resolve(recusa());
    var h = new Headers((init && init.headers) || (entrada && typeof entrada === 'object' && entrada.headers) || undefined);
    h.set(CABECALHO, vistaId);
    return fetchDeAntes(entrada, Object.assign({}, init || {}, { headers: h, credentials: 'same-origin' }));
  }
  if (fetchDeAntes) window.fetch = fetchDaLeitura;

  var L = window.CW_LEITURA = {
    vistaId: vistaId,
    semFicheiro: semFicheiro,
    nome: '',
    fimAt: 0,
    copia: null,
    acabada: false,   // o ecrã do fim já está à vista
    fechada: false,   // a vista já se fechou no servidor (o «Sair» ou o fecho da janela)
  };

  /* Guarda a cópia do que o servidor mandou da última vez, para o save a
     repor. Quem chama: o applyState (cloud/nucleo.js), depois de aplicar.
     Recebe: base — o db aplicado.
     Devolve: nada. */
  L.guardarCopia = function (base) {
    try { L.copia = JSON.stringify(base); } catch (e) { L.copia = null; }
  };

  var avisadoEm = 0, gestoEm = 0;
  /* A última vez que a pessoa da equipa tocou ou escreveu na janela: um
     save logo a seguir é dela (um «Guardar», um interruptor); um save sem
     gesto perto é da própria app a arrumar-se (a marca do sino ao pintar, uma
     migração), e esse fica só na memória desta janela. */
  ['pointerdown', 'keydown', 'click', 'input', 'change', 'submit'].forEach(function (t) {
    window.addEventListener(t, function () { gestoEm = Date.now(); }, true);
  });

  /* Quem chama: o save (cloud/nucleo.js), no lugar de gravar. Uma alteração
     feita pela mão desfaz-se: o db volta à última cópia do servidor, a
     página redesenha logo a seguir (fora do save, que pode vir de dentro de
     um render) e o aviso diz «Só leitura» (no máximo um a cada três
     segundos). Um save sem gesto perto é a app a arrumar-se: não se desfaz
     (desfazê-lo fazia-a gravar outra vez ao pintar, sem fim), fica só em
     memória e passa a ser a cópia. Nada disto sai da janela.
     Devolve: nada. */
  L.repor = function () {
    if (Date.now() - gestoEm > 1500) { L.guardarCopia(db); return; }
    if (L._aRepor) return;
    L._aRepor = true;
    try { if (L.copia) db = JSON.parse(L.copia); } catch (e) { /* fica o que está */ }
    setTimeout(function () {
      try { if (typeof render === 'function') render(); } catch (e) {}
      L._aRepor = false;
    }, 0);
    var agora = Date.now();
    if (agora - avisadoEm > 3000) {
      avisadoEm = agora;
      try { if (typeof toast === 'function') toast(FRASE_SO_LEITURA); } catch (e) {}
    }
  };

  /* Pinta a faixa de cima: de quem é a conta, até quando, e o «Sair».
     Devolve: nada. */
  L.pintarFaixa = function () {
    if (!document.body) return;
    var f = document.getElementById('leituraFaixa');
    if (!f) {
      f = document.createElement('div');
      f.id = 'leituraFaixa';
      f.className = 'leitura-faixa';
      f.setAttribute('role', 'status');
      var txt = document.createElement('p');
      txt.className = 'leitura-faixa-txt';
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'leitura-faixa-sair';
      b.textContent = 'Sair';
      b.addEventListener('click', function () { L.sair(); });
      f.appendChild(txt);
      f.appendChild(b);
      document.body.insertBefore(f, document.body.firstChild);
    }
    var t = f.querySelector('.leitura-faixa-txt');
    t.textContent = '';
    t.appendChild(document.createTextNode('A ver a conta de '));
    var n = document.createElement('strong');
    n.textContent = L.nome || 'uma pessoa';
    t.appendChild(n);
    t.appendChild(document.createTextNode(' (só leitura)'));
    if (L.fimAt) {
      var d = new Date(L.fimAt);
      var s = document.createElement('span');
      s.className = 'leitura-faixa-ate';
      s.textContent = ' · até ' + (d.getHours() < 10 ? '0' : '') + d.getHours() + ':' + (d.getMinutes() < 10 ? '0' : '') + d.getMinutes();
      t.appendChild(s);
    }
  };

  /* O ecrã de quando a vista acaba: tapa a app inteira e diz o que fazer.
     Recebe: titulo; frase.
     Devolve: nada. */
  function ecraFinal(titulo, frase) {
    L.acabada = true;
    try { document.documentElement.classList.add('leitura-acabou'); } catch (e) {}
    if (!document.body) return;
    var velho = document.getElementById('leituraFim');
    if (velho) velho.remove();
    var c = document.createElement('div');
    c.id = 'leituraFim';
    c.className = 'leitura-fim';
    c.setAttribute('role', 'alertdialog');
    c.setAttribute('aria-labelledby', 'leituraFimTit');
    var caixa = document.createElement('div');
    caixa.className = 'leitura-fim-caixa';
    var h = document.createElement('h1');
    h.id = 'leituraFimTit';
    h.textContent = titulo;
    var p = document.createElement('p');
    p.textContent = frase;
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'leitura-faixa-sair';
    b.textContent = 'Fechar a janela';
    b.addEventListener('click', function () { try { window.close(); } catch (e) {} });
    caixa.appendChild(h);
    caixa.appendChild(p);
    caixa.appendChild(b);
    c.appendChild(caixa);
    document.body.appendChild(c);
    try { b.focus(); } catch (e) {}
  }

  /* A vista acabou (o servidor respondeu 401: os 30 minutos, a autorização
     removida, uma recarga, o «Sair» noutra janela). Para os ciclos e mostra
     o ecrã com a frase.
     Devolve: nada. */
  L.acabou = function () {
    if (L.acabada) return;
    clearInterval(L._ciclo);
    clearTimeout(L._fim);
    ecraFinal('A vista acabou', 'A vista acabou. Para voltar a ver a conta, abre-a outra vez no back office.');
  };

  /* O «Sair» da faixa: fecha a vista no servidor (só com o cookie de leitura,
     que o servidor apaga) e fecha a janela; se o browser não a deixar
     fechar, mostra o ecrã de saída.
     Devolve: a promessa do pedido. */
  L.sair = function () {
    if (L.fechada) { try { window.close(); } catch (e) {} return Promise.resolve(); }
    L.fechada = true;
    clearInterval(L._ciclo);
    clearTimeout(L._fim);
    return fetchDeAntes(SAIR, { method: 'POST', credentials: 'same-origin' }).catch(function () {}).then(function () {
      ecraFinal('Saíste da vista', 'Saíste da vista. Podes fechar esta janela.');
      try { window.close(); } catch (e) {}
    });
  };

  var conferidoEm = 0;
  // de quanto em quanto tempo se pergunta se a vista ainda vale
  L.cicloMs = 15000;
  /* Pergunta ao servidor se a vista ainda vale (o /api/me com o cabeçalho):
     um 401 leva ao ecrã do fim (o api do nucleo.js chama o acabou). No
     máximo uma vez a cada dois segundos (o foco e a visibilidade chegam
     juntos).
     Devolve: nada. */
  L.conferir = function () {
    if (!L.arrancada || L.acabada || L.fechada) return;
    var agora = Date.now();
    if (agora - conferidoEm < 2000) return;
    conferidoEm = agora;
    try { api('GET', '/api/me').catch(function () {}); } catch (e) {}
  };

  /* O arranque desta vista, no lugar do da app (cloud/entrada.js): quem é a
     conta (o /api/me com o cabeçalho), a faixa, e o estado da conta. Sem
     termos, apresentações, portões nem rasto: a pessoa não está aqui.
     Devolve: nada. */
  L.arrancar = function () {
    try { setSyncBadge('liga'); } catch (e) {}
    var pEstado = pedirEstado(false);
    pEstado.catch(function () {});
    api('GET', '/api/me').then(function (u) {
      CW.user = { id: u.id, name: u.name, email: u.email };
      L.nome = u.name || u.email || '';
      L.fimAt = (u.leitura && Number(u.leitura.fimAt)) || 0;
      L.pintarFaixa();
      startSync(pEstado);
      setTimeout(function () { try { fimDaEspera(); } catch (e) {} }, 6000);
      /* o servidor diz se a vista ainda vale (a pessoa pode ter removido a
         autorização): a cada 15 segundos, e logo que a janela volta a estar
         à vista, para os dados saírem do ecrã depressa */
      L.arrancada = true;
      L._ciclo = setInterval(L.conferir, L.cicloMs);
      if (L.fimAt) L._fim = setTimeout(function () { api('GET', '/api/me').catch(function () {}); }, Math.max(0, L.fimAt - Date.now()) + 1000);
    }).catch(function (e) {
      if (e && e.status === 401) L.acabou();
      else ecraFinal('Sem ligação', 'Não deu para abrir a conta. Fecha esta janela e abre-a outra vez no back office.');
    });
  };

  /* A janela que volta a estar à vista (ou ganha o foco) pergunta logo. */
  try {
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') L.conferir(); });
  } catch (e) { /* fica o foco e o ciclo */ }
  window.addEventListener('focus', function () { L.conferir(); });

  /* A janela a fechar (ou a recarregar) fecha a vista no servidor: o
     sendBeacon só leva o cookie, e o servidor só fecha com ele. */
  window.addEventListener('pagehide', function () {
    if (L.fechada || !beaconDeAntes) return;
    L.fechada = true;
    try { beaconDeAntes(SAIR + '?porque=janela'); } catch (e) {}
  });
  /* E se o browser a trouxer de volta da cache de páginas (o «voltar»), a
     vista já fechou: diz-se logo. */
  window.addEventListener('pageshow', function (e) { if (e && e.persisted && L.fechada) L.acabou(); });

  try { document.documentElement.classList.add('em-leitura'); } catch (e) {}
})();
