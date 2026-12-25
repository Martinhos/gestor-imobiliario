// A foto de perfil na app (KAN-565): um só ajudante a põe por cima das
// iniciais (web/app/componentes.js:avatarDentro), a imagem pede-se uma vez
// por versão (web/cloud/utilizadores.js:CW.fotoDaConta), e o aparelho corta-a
// e recodifica-a antes de subir. Prova que só aparece onde o servidor a diz
// (CW.state.fotos), que uma ligação ou um pedido por aceitar fica com as
// iniciais, e que sem rede não fica nada por enviar.

import { test, describe, afterEach, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarTudo, repor, limpar } from './arnes.js';

const app = carregarTudo();
const V1 = 'a'.repeat(32), V2 = 'b'.repeat(32);
const espera = () => new Promise((r) => setTimeout(r, 5));

/* A resposta de um pedido, com o que a app lê dela.
   Recebe: status; corpo (opcional) — o JSON, ou um Blob. Devolve: a resposta. */
const resposta = (status, corpo) => ({
  ok: status < 400, status, headers: { get: () => null },
  json: async () => corpo || {}, blob: async () => corpo, text: async () => JSON.stringify(corpo || {}),
});
const imagem = () => new Blob([new Uint8Array([255, 216, 255, 1])], { type: 'image/jpeg' });

/* Uma <img class="av-foto"> como a que está no ecrã.
   Recebe: chave — conta/versão. Devolve: o elemento falso, com `saiu`. */
function imgNoEcra(chave) {
  return { src: '', hidden: true, saiu: false, getAttribute: (n) => (n === 'data-foto' ? chave : null), remove() { this.saiu = true; } };
}

let pedidos;
beforeEach(() => {
  limpar(app);
  pedidos = [];
  app.CW.user = { id: 'eu', name: 'Ana Sousa', email: 'ana@teste.pt', token: 't' };
  app.CW.state = Object.assign(app.estadoVazio(), { fotos: { eu: V1, rui: V1 } });
  app.fetch = async (url, o) => { pedidos.push({ url: String(url), o: o || {} }); return resposta(200, imagem()); };
});
afterEach(() => {
  app.CW.state = app.estadoVazio();
  app.CW.arrumarFotos();   // as imagens que ficaram em memória
  app.CW.user = null;
});
afterEach(() => repor(app));

describe('o ajudante do avatar', () => {
  test('sem conta, ou com uma conta que o estado não diz, ficam só as iniciais e não se pede nada', () => {
    assert.equal(app.avatarDentro('Rui Costa'), 'RC');
    assert.equal(app.avatarDentro('Rui Costa', ''), 'RC');
    assert.equal(app.avatarDentro('Rui Costa', 'estranho'), 'RC');
    assert.equal(app.avatarDentro('Rui Costa', 'constructor'), 'RC');
    assert.equal(pedidos.length, 0);
  });

  test('com foto, as iniciais ficam por baixo, a imagem é decorativa e não há estilo nem handler em linha', () => {
    const h = app.avatarDentro('Rui Costa', 'rui');
    assert.match(h, /^RC<img class="av-foto"/);
    assert.match(h, / alt=""/);
    assert.match(h, / hidden>$/, 'escondida enquanto não chega');
    assert.doesNotMatch(h, / src=| style=| on[a-z]+=/);
  });

  test('pede-se uma vez, com a versão no endereço, e chega aos avatares que já estão no ecrã', async () => {
    const dele = imgNoEcra('rui/' + V1), outro = imgNoEcra('eu/' + V1);
    app.document.querySelectorAll = () => [dele, outro];
    app.avatarDentro('Rui Costa', 'rui');
    app.avatarDentro('Rui Costa', 'rui');
    await espera();
    assert.deepEqual(pedidos.map((p) => p.url), ['/api/foto/rui/' + V1]);
    assert.equal(pedidos[0].o.headers.Authorization, 'Bearer t');
    assert.match(dele.src, /^blob:/);
    assert.equal(dele.hidden, false);
    assert.equal(outro.src, '', 'a foto de um não vai para o avatar de outro');
    assert.match(app.avatarDentro('Rui Costa', 'rui'), / src="blob:[^"]+">$/, 'a pintura seguinte já a leva');
    assert.equal(pedidos.length, 1);
  });

  test('um 404 ou a falta de rede deixam as iniciais, e não se insiste a cada pintura', async () => {
    app.fetch = async (url) => { pedidos.push(url); return resposta(404); };
    app.avatarDentro('Rui Costa', 'rui');
    await espera();
    assert.match(app.avatarDentro('Rui Costa', 'rui'), /^RC<img [^>]* hidden>$/);
    app.fetch = async (url) => { pedidos.push(url); throw new Error('sem rede'); };
    app.avatarDentro('Ana Sousa', 'eu');
    await espera();
    assert.match(app.avatarDentro('Ana Sousa', 'eu'), /^AS<img [^>]* hidden>$/);
    assert.equal(pedidos.length, 2);
  });

  test('quando o estado deixa de a trazer, sai da memória e do ecrã; com versão nova, pede-se a nova', async () => {
    app.avatarDentro('Rui Costa', 'rui');
    await espera();
    const dele = imgNoEcra('rui/' + V1), minha = imgNoEcra('eu/' + V1);
    app.document.querySelectorAll = () => [dele, minha];
    app.CW.state.fotos = { eu: V1 };
    app.CW.arrumarFotos();
    assert.equal(dele.saiu, true);
    assert.equal(minha.saiu, false);
    assert.equal(app.avatarDentro('Rui Costa', 'rui'), 'RC');
    app.CW.state.fotos = { eu: V1, rui: V2 };
    app.avatarDentro('Rui Costa', 'rui');
    await espera();
    assert.equal(pedidos[pedidos.length - 1].url, '/api/foto/rui/' + V2);
  });

  test('uma foto que chega depois de a partilha acabar não se mostra', async () => {
    let chega;
    app.fetch = () => new Promise((r) => { chega = r; });
    const dele = imgNoEcra('rui/' + V1);
    app.avatarDentro('Rui Costa', 'rui');
    app.CW.state.fotos = {};
    app.CW.arrumarFotos();
    app.document.querySelectorAll = () => [dele];
    chega(resposta(200, imagem()));
    await espera();
    assert.equal(dele.src, '');
    assert.equal(app.avatarDentro('Rui Costa', 'rui'), 'RC');
  });
});

describe('onde aparece', () => {
  const comFoto = (h, conta) => new RegExp('data-foto="' + conta + '/').test(h);

  test('uma ligação aceite mostra a foto; por aceitar, nos dois sentidos, nunca, mesmo que a versão viesse', () => {
    const c = (status, incoming) => ({ id: 'c1', status, incoming, peer: { id: 'rui', name: 'Rui Costa' }, myShares: [], peerShares: [] });
    assert.ok(comFoto(app.connCard(c('accepted', false)), 'rui'));
    assert.ok(!comFoto(app.connCard(c('pending', true)), 'rui'));
    assert.ok(!comFoto(app.connCard(c('pending', false)), 'rui'));
  });

  test('no grupo, os membros têm foto e quem pediu para entrar não', () => {
    app.CW.state.fotos.zeca = V1;
    app.pedidosParaEntrar = () => [{ userId: 'zeca', name: 'Zeca Lima' }];
    const h = app.corpoDoGrupo({ id: 'g1', _meu: true, _dono: 'eu', ids: [], _membros: [{ id: 'eu', name: 'Ana Sousa' }, { id: 'rui', name: 'Rui Costa' }] });
    assert.match(h, /Zeca Lima/);
    assert.ok(comFoto(h, 'rui') && comFoto(h, 'eu'));
    assert.ok(!comFoto(h, 'zeca'));
  });

  test('um proprietário com conta tem foto; sem conta, e um inquilino, têm as iniciais', () => {
    assert.ok(comFoto(app.pesAvatar({ id: 'o1', name: 'Rui Costa', _userId: 'rui' }), 'rui'));
    assert.ok(comFoto(app.pesAvatar({ id: 'eu', name: 'Ana Sousa' }), 'eu'));
    assert.doesNotMatch(app.pesAvatar({ id: 'o2', name: 'Rita Dias' }), /<img/);
    assert.doesNotMatch(app.pesAvatar({ id: 'rui', name: 'Inquilino' }), /<img/);
  });

  test('a gaveta e o cartão das Definições mostram a minha', () => {
    assert.ok(comFoto(app.gavetaFundo(), 'eu'));
    assert.ok(comFoto(app.cartaoDoPerfil(), 'eu'));
    app.CW.state.fotos = {};
    assert.doesNotMatch(app.gavetaFundo() + app.cartaoDoPerfil(), /<img/);
  });

  test('a atividade partilhada diz de que conta é cada linha', () => {
    app.db.settings.notifLidoAte = 1;
    app.db.transactions = [{ id: 't1', label: 'Renda', _author: 'rui', _atServidor: 5000 }];
    assert.equal(app.notifPartilha()[0].quemId, 'rui');
    app.CW.state.departures = [{ id: 'd1', kind: 'casa.sair', actorId: 'rui', actorName: 'Rui Costa', houseName: 'T2', at: 6000 }];
    assert.equal(app.notifSaidas()[0].quemId, 'rui');
  });

  test('um estado sem fotos, ou com elas estragadas, não parte a app', () => {
    for (const fotos of [undefined, null, [], 'x']) {
      app.CW.state.fotos = fotos;
      assert.equal(app.avatarDentro('Rui Costa', 'rui'), 'RC');
      assert.doesNotThrow(() => app.CW.arrumarFotos());
    }
  });
});

describe('adicionar, trocar e remover', () => {
  let avisos, desenho;
  beforeEach(async () => {
    app.avatarDentro('Ana Sousa', 'eu');   // a de agora já está no aparelho, como quando se abre o perfil
    await espera();
    pedidos.length = 0;
    avisos = []; desenho = null;
    app.toast = (t) => avisos.push(t);
    app.render = () => {}; app.buildNav = () => {};
    app.createImageBitmap = async () => ({ width: 400, height: 1000, close() {} });
    app.document.createElement = () => ({
      getContext: () => ({ fillRect() {}, drawImage: (...a) => { desenho = a.slice(1); } }),
      toBlob(f, tipo) { this.tipo = tipo; desenho.push(this.width, this.height, tipo); f(new Blob([new Uint8Array(9)], { type: tipo })); },
    });
  });
  const ficheiro = { files: [{ name: 'IMG_2031.heic', type: 'image/heic' }], value: 'x' };
  const erro = () => app.document.getElementById('pf_foto_erro').textContent;

  test('corta ao centro, recodifica a 256 px em JPEG e sobe o desenho novo, não o ficheiro', async () => {
    app.fetch = async (url, o) => { pedidos.push({ url, o }); return resposta(200, { ok: true, versao: V2 }); };
    assert.equal(await app.CW.escolherFoto(ficheiro), true);
    assert.deepEqual(desenho, [0, 300, 400, 400, 0, 0, 256, 256, 256, 256, 'image/jpeg']);
    assert.equal(pedidos.length, 1, 'a que acabou de subir não se descarrega outra vez');
    assert.equal(pedidos[0].url, '/api/me/foto');
    assert.equal(pedidos[0].o.method, 'PUT');
    assert.equal(pedidos[0].o.headers['Content-Type'], 'image/jpeg');
    assert.ok(pedidos[0].o.body instanceof Blob && pedidos[0].o.body.size === 9);
    assert.equal(app.CW.state.fotos.eu, V2);
    assert.match(app.avatarDentro('Ana Sousa', 'eu'), new RegExp('data-foto="eu/' + V2 + '"[^>]* src="blob:'));
    assert.deepEqual(avisos, ['Foto de perfil guardada.']);
  });

  test('sem rede, di-lo, a foto fica como estava e não fica nada por enviar', async () => {
    app.fetch = async (url) => { pedidos.push(url); throw new TypeError('Failed to fetch'); };
    assert.equal(await app.CW.escolherFoto(ficheiro), false);
    assert.match(erro(), /^Não há ligação, e a foto ficou como estava\./);
    assert.equal(app.CW.state.fotos.eu, V1);
    assert.deepEqual(avisos, []);
    await espera();
    assert.equal(pedidos.length, 1, 'não há segunda tentativa sozinha');
  });

  test('a recusa do servidor lê-se junto da foto', async () => {
    app.fetch = async () => resposta(429, { error: 'Já mudaste a foto muitas vezes.' });
    assert.equal(await app.CW.escolherFoto(ficheiro), false);
    assert.equal(erro(), 'Já mudaste a foto muitas vezes.');
  });

  test('um ficheiro que o browser não abre não sobe', async () => {
    app.createImageBitmap = async () => { throw new Error('x'); };
    assert.equal(await app.CW.escolherFoto(ficheiro), false);
    assert.match(erro(), /^Esta imagem não se deixa ler\./);
    assert.equal(pedidos.length, 0);
  });

  test('remover volta às iniciais', async () => {
    app.fetch = async (url, o) => { pedidos.push({ url, o }); return resposta(200, { ok: true }); };
    assert.equal(await app.CW.removerFoto(), true);
    assert.equal(pedidos[0].o.method, 'DELETE');
    assert.equal(app.avatarDentro('Ana Sousa', 'eu'), 'AS');
    assert.deepEqual(avisos, ['Foto de perfil removida.']);
  });

  test('uma mudança de cada vez, e uma sessão que mudou a meio não fica com a foto da outra', async () => {
    let chega;
    app.fetch = () => new Promise((r) => { chega = r; });
    const primeira = app.CW.escolherFoto(ficheiro);
    await espera();
    assert.equal(await app.CW.removerFoto(), false);
    app.CW.user = { id: 'outra', name: 'Rita', token: 'u' };
    app.CW.state.fotos = {};
    chega(resposta(200, { ok: true, versao: V2 }));
    assert.equal(await primeira, false);
    assert.equal(Object.keys(app.CW.state.fotos).length, 0);
  });

  test('enquanto sobe, os botões ficam sem ação: não se escolhe uma foto que se ia perder', () => {
    const h = app.perfilFotoHtml(true);
    assert.match(h, /A guardar…/);
    assert.equal(h.split('aria-disabled="true"').length - 1, 2);
    assert.doesNotMatch(h, /data-click=/);
    assert.equal(app.perfilFotoHtml().split('data-click=').length - 1, 2, 'e livres voltam a tê-la');
  });

  test('se o estado trouxe a foto nova antes da resposta, a imagem repetida larga-se', async () => {
    const largados = [], URL2 = app.URL;
    app.URL = { createObjectURL: URL2.createObjectURL.bind(URL2), revokeObjectURL: (u) => { largados.push(u); } };
    try {
      let chega;
      app.fetch = async (url, o) => (o && o.method === 'PUT' ? new Promise((r) => { chega = r; }) : resposta(200, imagem()));
      const ida = app.CW.escolherFoto(ficheiro);
      await espera();
      app.CW.state.fotos = { eu: V2 };          // a leitura do estado chegou primeiro
      app.CW.arrumarFotos();
      app.avatarDentro('Ana Sousa', 'eu');
      await espera();
      const repetida = / src="(blob:[^"]+)"/.exec(app.avatarDentro('Ana Sousa', 'eu'))[1];
      chega(resposta(200, { ok: true, versao: V2 }));
      assert.equal(await ida, true);
      assert.ok(largados.includes(repetida));
      assert.notEqual(/ src="(blob:[^"]+)"/.exec(app.avatarDentro('Ana Sousa', 'eu'))[1], repetida);
    } finally { app.URL = URL2; }
  });

  test('a linha do perfil: «Adicionar foto» sem foto, «Trocar foto» e «Remover» com ela', () => {
    const com = app.perfilFotoHtml();
    assert.match(com, /Trocar foto/); assert.match(com, /CW\.removerFoto\(\)/);
    assert.match(com, /aria-label="Remover foto">Remover</, 'quem ouve o ecrã sabe o que se remove');
    app.CW.state.fotos = {};
    const sem = app.perfilFotoHtml();
    assert.match(sem, /Adicionar foto/); assert.doesNotMatch(sem, /Remover|Trocar/);
    assert.match(sem, /Só a vê quem tem uma partilha aceite contigo\./);
  });
});
