// Os casos das regras casa-postmessage-qualquer-origem e
// casa-mensagem-sem-origem (semgrep --test).

function enviar(janela, dados) {
  // ruleid: casa-postmessage-qualquer-origem
  janela.postMessage(dados, '*');
  // ruleid: casa-postmessage-qualquer-origem
  window.parent.postMessage({ tipo: 'pronto' }, "*");
  // ok: casa-postmessage-qualquer-origem
  janela.postMessage(dados, location.origin);
  // ok: casa-postmessage-qualquer-origem
  janela.postMessage(dados, 'https://app.rendorium.com');
}

/* o service worker em espera: o postMessage de um ServiceWorker não tem
   origem de destino (vai só para ele) */
function assumir(reg) {
  // ok: casa-postmessage-qualquer-origem
  reg.waiting.postMessage({ tipo: 'assumir' });
}

// ruleid: casa-mensagem-sem-origem
window.addEventListener('message', (e) => {
  abrir(e.data.id);
});

// ruleid: casa-mensagem-sem-origem
window.addEventListener('message', function (ev) {
  if (ev.data && ev.data.tipo === 'abrir') abrir(ev.data.id);
});

// ruleid: casa-mensagem-sem-origem
window.onmessage = (e) => abrir(e.data.id);

// ruleid: casa-mensagem-sem-origem
window.addEventListener('message', tratarMensagem);

// ok: casa-mensagem-sem-origem
window.addEventListener('message', (e) => {
  if (e.origin !== location.origin) return;
  abrir(e.data.id);
});

// ok: casa-mensagem-sem-origem
window.addEventListener('message', function (ev) {
  if (ev.origin === 'https://app.rendorium.com' && ev.data) abrir(ev.data.id);
});

// ok: casa-mensagem-sem-origem
window.addEventListener('message', (e) => origemDaApp(e.origin) && abrir(e.data.id));

/* a exceção da casa: o service worker (web/sw.js) só recebe mensagens das
   páginas da própria origem */
// ok: casa-mensagem-sem-origem
self.addEventListener('message', (e) => {
  if (e.data && e.data.tipo === 'assumir') self.skipWaiting();
});
