// Os casos da regra casa-codigo-de-texto (semgrep --test).

function correr(texto, registo) {
  // ruleid: casa-codigo-de-texto
  eval(texto);
  // ruleid: casa-codigo-de-texto
  window.eval('1 + 1');
  // ruleid: casa-codigo-de-texto
  const f = new Function('a', 'return a.' + registo.campo);
  // ruleid: casa-codigo-de-texto
  const g = Function('return this')();
  // ruleid: casa-codigo-de-texto
  setTimeout('abrir(' + registo.id + ')', 10);
  // ruleid: casa-codigo-de-texto
  setInterval('tique()', 1000);
  return [f, g];
}

function bem(registo) {
  // ok: casa-codigo-de-texto
  setTimeout(() => abrir(registo.id), 10);
  // ok: casa-codigo-de-texto
  setInterval(tique, 1000);
  // ok: casa-codigo-de-texto
  const n = JSON.parse(registo.texto);
  // ok: casa-codigo-de-texto
  return avaliar(n);
}
