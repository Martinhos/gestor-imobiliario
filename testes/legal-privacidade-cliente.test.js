// O ecrã dos termos novos deixa levar os dados antes de decidir (KAN-434): os
// Termos prometem «se não aceitares, podes apagar a conta e exportar os teus
// dados antes disso», e o ecrã tapava as Definições, onde está a cópia. O
// ecrã e a janela da recusa têm o «Guardar uma cópia», que faz a mesma cópia
// das Definições (só com o que é meu) e, num aparelho que ainda não leu a
// conta, lê-a primeiro. E a Política diz o que a cópia leva, e como se
// levam as fotos e os documentos, que não vão nela (KAN-363): dizia «podes
// exportar tudo». Os Termos dizem como se avisa uma alteração: na app, no
// ecrã que pede a aceitação, e por um email a quem ainda não aceitou, que o
// worker manda mesmo (KAN-364; o envio está em avisos-termos.test.js).
// No browser, o ecrã de entrada só carrega o SDK da Google quando a pessoa
// toca em «Continuar com o Google» (KAN-436): até lá a página não fala com
// a Google, como a Política diz nos pontos 5 e 11.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { carregarTudo } from './arnes.js';
import { janelasFalsas } from './lib/dom.js';
import { readFileSync } from 'node:fs';
import '../web/legal.js';

/* A app inteira com a nuvem por cima, sem rede, com uma sessão, e o que o
   ecrã dos termos acrescenta ao body guardado.
   Devolve: { a, postos } — a app e os elementos acrescentados ao body. */
function comTermos() {
  const a = carregarTudo();
  a.document.documentElement.style.removeProperty = () => {};
  a.api = () => Promise.resolve({});
  a.toast = () => {};
  a.CW.user = { id: 'EU', name: 'Eu', email: 'eu@exemplo.pt', token: 't' };
  const postos = [];
  a.document.body.appendChild = (el) => { postos.push(el); return el; };
  return { a, postos };
}
const depois = () => new Promise((r) => setImmediate(r));

describe('o «Guardar uma cópia» no ecrã dos termos (KAN-434)', () => {
  test('o ecrã e a janela da recusa têm o botão', async () => {
    const { a, postos } = comTermos();
    // o documento falso acha qualquer id: o ecrã só abre se ainda não estiver aberto
    const getEl = a.document.getElementById;
    a.document.getElementById = (id) => (id === 'cwTerms' ? null : getEl.call(a.document, id));
    a.showTermsGate();
    a.document.getElementById = getEl;
    const ecra = postos.find((e) => e.id === 'cwTerms');
    assert.ok(ecra, 'o ecrã abriu');
    assert.match(ecra.innerHTML, /data-click="CW\.copiaNosTermos\(\)"[^>]*>[\s\S]*?Guardar uma cópia<\/button>/);
    // e diz o que muda na versão nova (KAN-338), da lista do web/legal.js
    assert.match(ecra.innerHTML, /<p class="tg-aviso-tit">O que muda<\/p><ul><li>O registo de quem fez o quê na app/);
    assert.match(ecra.innerHTML, /<li>Das próximas vezes que estes documentos mudarem/);
    assert.match(ecra.innerHTML, /<li>Podes ter uma foto de perfil/);
    assert.match(ecra.innerHTML, /Esse registo apaga-se 90 dias depois da última tentativa/);
    assert.equal((ecra.innerHTML.match(/<li>/g) || []).length, globalThis.LEGAL.muda.length + 4, 'a lista do que muda e os quatro avisos');
    const abertas = janelasFalsas(a);
    a.CW.refuseTerms();
    await depois();
    assert.match(abertas[0].b, /data-click="CW\.copiaNosTermos\(\)"/, 'a recusa também');
    assert.doesNotMatch(abertas[0].b, /cancela e exporta-os primeiro em Definições/, 'já não manda para onde não se chega');
  });

  test('guarda a cópia das Definições; num aparelho por ler, lê a conta primeiro', async () => {
    const { a } = comTermos();
    const feitas = [];
    a.exportarSoMeu = (fn) => feitas.push(fn === a.guardarCopia ? 'guardarCopia' : 'outra');
    a.CW._pulled = 1;
    a.CW.copiaNosTermos();
    assert.deepEqual(feitas, ['guardarCopia'], 'com a conta lida, guarda logo');
    a.CW._pulled = 0;
    let leu = 0;
    a.pullNow = (forcar) => { leu++; assert.equal(forcar, true); a.CW._pulled = 1; return Promise.resolve(); };
    a.CW.copiaNosTermos();
    await depois();
    assert.equal(leu, 1, 'leu a conta');
    assert.deepEqual(feitas, ['guardarCopia', 'guardarCopia'], 'e só depois guardou');
  });

  test('sem rede não guarda uma cópia vazia, e di-lo', async () => {
    const { a } = comTermos();
    const erro = { textContent: '' };
    const getEl = a.document.getElementById;
    a.document.getElementById = (id) => (id === 'cwt_err' ? erro : id === 'cw_ref_e' ? null : getEl.call(a.document, id));
    let guardou = 0;
    a.exportarSoMeu = () => { guardou++; };
    a.CW._pulled = 0;
    a.pullNow = () => Promise.resolve();
    a.CW.copiaNosTermos();
    await depois();
    assert.equal(guardou, 0);
    assert.match(erro.textContent, /Ainda não deu para ler a tua conta/);
  });
});

describe('a Política diz o que a cópia leva (KAN-363)', () => {
  const P = globalThis.LEGAL.privacidade;
  test('não promete «exportar tudo»: diz o que vai no ficheiro, com os anexos se a pessoa quiser, e o que a da equipa traz a mais (KAN-603)', () => {
    assert.doesNotMatch(P, /exportar tudo/);
    assert.match(P, /guardas num ficheiro os imóveis, os contratos, as pessoas, os movimentos, as definições e, se quiseres, as fotografias e os documentos/);
    assert.match(P, /a cópia que nos pedires traz também os teus pedidos de ajuda e o registo do que fizeste na aplicação/);
    assert.doesNotMatch(P, /descarregam-se um a um/);
  });

  test('o que a Política diz bate com o que a cópia e os anexos fazem', () => {
    const def = readFileSync(new URL('../web/app/definicoes.js', import.meta.url), 'utf8');
    assert.match(def, /imóveis, contratos, pessoas, movimentos e definições\. Podes levar também as fotografias e os documentos: a app diz o tamanho antes\./);
    const anexos = readFileSync(new URL('../web/app/anexos.js', import.meta.url), 'utf8');
    assert.match(anexos, /data-click="downloadMeta\([^"]*\)">Descarregar</, 'cada documento tem o «Descarregar»');
    assert.match(anexos, /data-click="fotoDescarregar\(\)">Descarregar</, 'e cada foto');
  });

  test('a janela da recusa deixa levar as fotos e os documentos sem aceitar', async () => {
    const { a } = comTermos();
    const abertas = janelasFalsas(a);
    a.CW.refuseTerms();
    await depois();
    assert.match(abertas[0].b, /guarda primeiro uma cópia: pode levar também as fotografias e os documentos\. Se os preferires soltos, toca em «Descarregar as fotos e os documentos», antes de apagares a conta\./);
    assert.match(abertas[0].b, /data-click="CW\.anexosNosTermos\(\)"[^>]*>[\s\S]*?Descarregar as fotos e os documentos<\/button>/);
    assert.doesNotMatch(abertas[0].b, /para os guardares, aceita/, 'não obriga a aceitar para levar os ficheiros');
  });

  test('o botão descarrega os anexos que são meus, um a um, com o nome original, mesmo os que estão só no servidor', async () => {
    const { a } = comTermos();
    a.CW._pulled = 1;
    let soMeu = 0;
    a.exportarSoMeu = (fn) => { soMeu++; fn(); };
    a.allFileMetas = () => [{ id: 'F1', name: 'contrato.pdf' }, { id: 'F2', name: 'sala.jpg' }, { id: 'F1', name: 'contrato.pdf' }];
    // F1 está no aparelho; F2 vem do servidor (o idbGet da nuvem); nenhum passa por um PUT
    a.idbGet = (id) => Promise.resolve(new a.Blob(['x' + id]));
    const descargas = [];
    a.descarregarBlob = (blob, nome) => descargas.push(nome);
    const avisos = [];
    a.toast = (t) => avisos.push(t);
    const relogio = a.setTimeout;
    a.setTimeout = (fn) => setImmediate(fn);
    a.CW.anexosNosTermos();
    for (let k = 0; k < 10; k++) await depois();
    a.setTimeout = relogio;
    assert.equal(soMeu, 1, 'só o que é meu, pelo filtro da cópia');
    assert.deepEqual(descargas, ['contrato.pdf', 'sala.jpg'], 'cada um uma vez');
    assert.deepEqual(avisos, ['Descarregaste 2 ficheiros.']);
  });

  test('e o servidor deixa ler os anexos a quem ainda não aceitou', async () => {
    const { portaoDosTermos } = await import('../worker/src/api.js');
    const antiga = { terms_version: '2020-01-01' };
    assert.equal(portaoDosTermos({ method: 'GET', path: '/api/files/F2', me: antiga }), null);
    assert.equal(portaoDosTermos({ method: 'PUT', path: '/api/files/F2', me: antiga }).status, 403, 'subir é que não');
  });
});

describe('a Política diz o que é preciso para criar a conta (KAN-363, RGPD 13.º/2/e)', () => {
  const P = globalThis.LEGAL.privacidade;
  test('o email e a palavra-passe, ou a conta Google; o nome e o perfil são opcionais', () => {
    const tres = P.slice(P.indexOf('3. Que dados tratamos'), P.indexOf('4. Para quê e com que fundamento'));
    assert.match(tres, /Para criar a conta precisamos do teu email e de uma palavra-passe, ou da entrada com a conta Google: sem eles não a podemos criar\. Nenhuma lei te obriga a dá-los\. O nome, o perfil e o resto são opcionais/);
  });

  test('e é o que o registo pede: o servidor recusa sem email ou palavra-passe, e o nome é opcional no ecrã', () => {
    const auth = readFileSync(new URL('../worker/src/rotas/auth.js', import.meta.url), 'utf8');
    assert.match(auth, /if \(!b \|\| !b\.email \|\| !b\.password\) return err\(400, 'Email e palavra-passe são obrigatórios\.'\);/);
    const entrada = readFileSync(new URL('../web/cloud/entrada.js', import.meta.url), 'utf8');
    assert.match(entrada, /<label>Nome \(opcional\)<input id="cwa_name"/);
  });
});

describe('as alterações dos Termos avisam-se na app e por email (KAN-364)', () => {
  const T = globalThis.LEGAL.termos;
  const P = globalThis.LEGAL.privacidade;
  test('os Termos e a Política dizem que avisam 30 dias antes, na app e, com o email confirmado, por email', () => {
    const frase = /pelo menos 30 dias antes<\/b>, na aplicação e, se tiveres o email confirmado, (também )?por email/i;
    assert.match(T, frase);
    assert.match(P, frase);
    assert.match(T, /<b>Se continuares a usar a aplicação a partir desse dia, passa a valer para ti a versão nova\.<\/b>/);
    assert.match(P, /alterações aos termos e a esta política e os avisos dos movimentos planeados em atraso dos imóveis que geres; só estes últimos podes desligar, nas Definições/);
  });

  test('e o que prometem é o que se faz: o ecrã dos termos abre com a versão nova por aceitar', () => {
    const entrada = readFileSync(new URL('../web/cloud/entrada.js', import.meta.url), 'utf8');
    assert.equal((entrada.match(/tratarTermos\(\w\);/g) || []).length, 2, 'ao entrar e ao abrir com a sessão guardada (testes/termos-pelo-uso.test.js)');
    const indice = readFileSync(new URL('../worker/src/index.js', import.meta.url), 'utf8');
    assert.match(indice, /await avisarTermos\(env, agora,/, 'e o cron manda o email');
  });
});

describe('o Google só se carrega quando se escolhe (KAN-436)', () => {
  const GIS = 'https://accounts.google.com/gsi/client';
  /* O ecrã de entrada no browser, sem sessão, com o client id da Google.
     Devolve: { a, scripts } — a app e os src dos <script> acrescentados. */
  function entrada() {
    const a = carregarTudo();
    a.CW.user = null;
    a.authCfg = { google: 'cid' };
    a.__ctx.Android = undefined;
    a.document.head.children.length = 0;
    const scripts = () => a.document.head.children.map((s) => s.src).filter(Boolean);
    return { a, scripts };
  }

  test('abrir a entrada não carrega nada da Google: mostra o nosso botão', async () => {
    const { a, scripts } = entrada();
    a.loadSocial();
    await depois();
    assert.deepEqual(scripts(), [], 'nenhum script da Google antes do toque');
    const html = a.document.getElementById('cwa_gbtn').innerHTML;
    assert.match(html, /<button type="button" class="btn ent-gapp" id="cwa_gweb" data-toca="camada" data-click="CW\.entrarComGoogleNoBrowser\(\)">/);
    assert.match(html, /<span>Continuar com o Google<\/span>/);
    assert.doesNotMatch(html, /style=|on[a-z]+=/, 'nada que a CSP recuse');
  });

  test('o toque carrega o SDK, desenha o botão dela e abre a escolha de conta', async () => {
    const { a, scripts } = entrada();
    a.loadSocial();
    await depois();
    a.CW.entrarComGoogleNoBrowser();
    assert.deepEqual(scripts(), [GIS], 'só depois do toque, e só o URL fixo');
    const feito = [];
    a.__ctx.google = { accounts: { id: {
      initialize: (o) => feito.push('initialize:' + o.client_id),
      renderButton: () => feito.push('renderButton'),
      prompt: () => feito.push('prompt'),
    } } };
    const s = a.document.head.children[0];
    s.onload();
    assert.deepEqual(feito, ['initialize:cid', 'renderButton', 'prompt']);
  });

  test('a Política diz que antes do toque a página não fala com a Google', () => {
    const P = globalThis.LEGAL.privacidade;
    assert.match(P, /Só quando tocas em «Continuar com o Google» é que a página fala com a Google/);
    assert.match(P, /Antes desse toque, a página não fala com a Google\./);
  });
});
