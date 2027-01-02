/* A vista da equipa (KAN-527): alguém do suporte abre, no back office, a
   conta de uma pessoa que o autorizou, e a app abre-se aqui numa janela
   própria, em /?leitura=<id da vista>, depois de o bilhete entrar
   (worker/src/leitura.js). Este ficheiro carrega antes de todos os outros,
   e sem o ?leitura no endereço não faz nada.

   A vista é um ensaio: quem vê adiciona, muda e remove como a pessoa (para
   testar de ponta a ponta), e nada disso fica. A base da app vive na memória
   desta janela, o envio não corre, e tudo desaparece quando a janela fecha,
   recarrega ou a vista acaba. A pessoa nunca o vê.

   Com ele:
   - nada desta janela fica no aparelho: o localStorage e o sessionStorage
     passam a viver só em memória, sem IndexedDB, sem Cache Storage e sem
     service worker (a app normal, noutro separador, não se mistura com
     esta). Se o browser não deixar trocar algum deles, a janela pára antes
     de carregar o resto (fecha em caso de falha). Os anexos e as fotos que
     se adicionam no ensaio ficam na memória da janela (anexos.js:memFiles);
   - nada da conta sai para o aparelho por outro caminho: sem descargas
     (<a download>, a cópia, as folhas, os PDFs, os anexos), sem a folha de
     partilha nem a área de transferência, e sem a ponte da APK
     (window.Android: saveAs, shareText, openFile, os lembretes). Os botões
     ficam à vista, como a pessoa os vê, mas o ficheiro não nasce;
   - cada pedido à mesma origem leva o cabeçalho X-Rendorium-Leitura com o id
     da vista: é só com ele que o servidor aceita o cookie de leitura, e só
     com ele que a identidade é a da pessoa (sem ele, o pedido seria de quem
     é da equipa, na conta dele). As escritas recusam-se aqui antes de
     saírem, e o servidor recusa-as outra vez: o que só o servidor faz
     (convidar, partilhar, mudar o email, um pedido de ajuda…) não se finge;
     o sendBeacon (que não leva cabeçalhos) cala-se, menos o do fecho;
   - a faixa de cima diz de quem é a conta, que o que se muda não fica, até
     quando, e tem o «Sair»;
   - fechar ou recarregar a janela fecha a vista no servidor (o sendBeacon do
     pagehide, só com o cookie), e a vista acabada mostra o ecrã que o diz.

   As outras peças da app perguntam por window.CW_LEITURA: o envio não corre
   (cloud/nucleo.js:schedulePush, cloud/nucleo.js:pushNow), o arranque é o
   desta vista (cloud/entrada.js), e o rasto, as apresentações e as novidades
   ficam de fora. */
'use strict';

/* O id da vista no endereço, se esta janela é uma vista da equipa.
   Recebe: busca — o location.search.
   Devolve: o id (um UUID) ou ''. */
function idDaVistaNoEndereco(busca) {
  var m = /[?&]leitura=([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:&|$)/.exec(String(busca || ''));
  return m ? m[1] : '';
}

/* A segunda rede das saídas para o aparelho: as funções da app que
   descarregam, partilham ou gravam pela APK perguntam-na primeiro (a cópia,
   as folhas, os PDFs, os anexos, o relatório, os lembretes). Numa vista da
   equipa diz porque não e a função não gera o ficheiro.
   Devolve: true quando esta janela é uma vista da equipa (e já avisou). */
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
  // o que só o servidor faz não se finge: diz-se porquê
  var FRASE_SO_SERVIDOR = 'Na vista, isto não se faz: mudava a conta da pessoa.';
  var FRASE_SEM_FICHEIRO = 'Na vista, isto não se faz: levava os dados da pessoa para este aparelho.';
  // os métodos da ponte da APK (MainActivity, @JavascriptInterface): calam-se todos, se a ponte não sair
  var PONTE = ['saveAs', 'copiaAbrir', 'copiaEscrever', 'copiaFechar', 'abrirPdf', 'openFile', 'shareText', 'scheduleReminders', 'descarregarApk', 'entrarComGoogle', 'entrarComGoogleNativo', 'toast', 'versaoApk'];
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
    window.CW_LEITURA = { vistaId: vistaId, bloqueada: true, acabou: function () {}, sair: function () {}, arrancar: function () {} };
    try { if (beaconDeAntes) beaconDeAntes(SAIR + '?porque=janela'); } catch (e) {}
    try { window.stop(); } catch (e) {}
    try { document.documentElement.textContent = 'Este browser não deixa abrir a vista da equipa sem guardar nada no aparelho. Fecha esta janela.'; } catch (e) {}
    throw new Error('vista só de leitura: o armazenamento não ficou isolado');
  }

  var avisadoFicheiroEm = 0;
  /* O aviso de quando se tenta levar um ficheiro: no máximo um a cada três
     segundos (um gesto pode tentar duas saídas, a da app e a do browser).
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

  /* A resposta que a recusa local dá: o código do servidor (so_leitura), com
     a frase de porque não. Quem chama a API mostra-a como mostra qualquer
     recusa (cloud/nucleo.js:api).
     Devolve: uma Response 403 com { error, erro: 'so_leitura' }. */
  function recusa() {
    return new Response(JSON.stringify({ error: FRASE_SO_SERVIDOR, erro: 'so_leitura' }), {
      status: 403, headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }

  /* O fetch desta janela: à mesma origem, leituras com o cabeçalho da vista;
     escritas recusadas aqui, sem saírem. As dos anexos (/api/files/…: subir
     um anexo ou uma miniatura do ensaio, prendê-lo, apagá-lo) falham como
     uma falta de rede: a camada da nuvem (cloud/anexos.js) cala-se nesse
     caminho, e o anexo fica na memória da janela, que é onde o ensaio vive.
     Com um 403 ela dizia «fica neste aparelho», o que não é verdade. Outras
     origens seguem como estavam (não levam os cookies da app).
     Recebe: entrada — o URL ou o Request; init (opcional) — as opções.
     Devolve: a promessa da Response (rejeitada nas escritas dos anexos). */
  function fetchDaLeitura(entrada, init) {
    var url;
    try { url = new URL(typeof entrada === 'string' || entrada instanceof URL ? String(entrada) : entrada.url, location.href); } catch (e) { return Promise.reject(e); }
    if (url.origin !== location.origin) return fetchDeAntes(entrada, init);
    var metodo = String((init && init.method) || (entrada && typeof entrada === 'object' && entrada.method) || 'GET').toUpperCase();
    if (metodo !== 'GET' && metodo !== 'HEAD') {
      if (url.pathname.indexOf('/api/files/') === 0) return Promise.reject(new TypeError('vista da equipa: o anexo fica nesta janela'));
      return Promise.resolve(recusa());
    }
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
    acabada: false,   // o ecrã do fim já está à vista
    fechada: false,   // a vista já se fechou no servidor (o «Sair» ou o fecho da janela)
  };

  /* O nome na faixa: o primeiro nome (de um email, o que vem antes do @),
     até 14 letras. A 384px, com o «o que mudares não fica» e a hora, um nome
     inteiro de três palavras passava das duas linhas da faixa e a hora
     cortava-se; quem vê sabe de quem é a conta, que a escolheu na ficha.
     Recebe: nome — o nome ou o email da conta.
     Devolve: o nome curto ('uma pessoa' sem nome). */
  L.nomeCurto = function (nome) {
    var n = String(nome || '').trim();
    if (n.indexOf('@') > 0) n = n.slice(0, n.indexOf('@'));
    n = n.split(/\s+/)[0] || '';
    if (n.length > 14) n = n.slice(0, 13) + '…';
    return n || 'uma pessoa';
  };

  /* O texto da faixa: de quem é a conta, que o que se muda não fica, e até
     quando (a hora num bloco que não se parte).
     Recebe: nome — o nome da pessoa; fimAt — o fim da vista em ms (0: sem hora).
     Devolve: [{ texto, tipo }] — tipo '' (texto), 'nome' ou 'ate'. */
  L.textoDaFaixa = function (nome, fimAt) {
    var partes = [{ texto: 'A ver a conta de ', tipo: '' }, { texto: L.nomeCurto(nome), tipo: 'nome' }, { texto: ' · o que mudares não fica', tipo: '' }];
    if (fimAt) {
      var d = new Date(fimAt);
      partes.push({ texto: ' · ', tipo: '' });
      partes.push({ texto: 'até ' + (d.getHours() < 10 ? '0' : '') + d.getHours() + ':' + (d.getMinutes() < 10 ? '0' : '') + d.getMinutes(), tipo: 'ate' });
    }
    return partes;
  };

  /* Pinta a faixa de cima: de quem é a conta, que o que se muda não fica,
     até quando, e o «Sair».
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
      L._faixaTxt = txt;
    }
    var t = L._faixaTxt || f.querySelector('.leitura-faixa-txt');
    if (!t) return;
    t.textContent = '';
    L.textoDaFaixa(L.nome, L.fimAt).forEach(function (p) {
      if (!p.tipo) { t.appendChild(document.createTextNode(p.texto)); return; }
      var el = document.createElement(p.tipo === 'nome' ? 'strong' : 'span');
      if (p.tipo === 'ate') el.className = 'leitura-faixa-ate';
      if (p.tipo === 'nome' && L.nome && L.nome !== p.texto) el.title = L.nome;   // o nome inteiro, ao passar por cima
      el.textContent = p.texto;
      t.appendChild(el);
    });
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
      try { armarEspera(); } catch (e) {}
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
