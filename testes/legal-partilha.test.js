// As frases da partilha dizem o que a app faz, e não o que a lei decide
// (KAN-422): aceitar um convite, entrar num grupo ou sair de um imóvel não
// dá nem tira a propriedade, que vem da escritura ou da herança. Quem entra
// passa a ver e a gerir os imóveis; quem sai deixa de os ver, e a parte dele
// passa, na app, para quem fica. As frases não presumem o género de quem lê
// («passas a comproprietário», «foste dono»). E junto de cada convite para
// dono há uma linha a dizer quem convidar: a ligação de partilha dos
// Proprietários, o id do outro, a janela e a ligação de um grupo, a pergunta
// antes de partilhar um grupo e a apresentação dos Grupos.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { carregarApp } from './arnes.js';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const le = (p) => fs.readFileSync(path.join(RAIZ, p), 'utf8').replace(/\r\n/g, '\n');

const FICHEIROS = ['web/cloud/grupos.js', 'web/cloud/partilha.js', 'web/cloud/colaboradores.js', 'web/cloud/apresentacao-casas.js',
  'web/cloud/utilizadores.js', 'web/cloud/selecao-listas.js', 'web/app/notificacoes.js', 'web/cloud/entrada.js',
  'web/app/definicoes.js'];

/* O que uma frase da partilha não pode dizer: que o convite dá a
   compropriedade, que sair a tira, ou que quem lê é dono no masculino. */
const MAU = /passa(?:s|m)? a comproprietári|fica(?:s|m)? comproprietári|com a compropriedade|em compropriedade|seres comproprietári|passasse a comproprietári|torna-te comproprietári|tornar comproprietári|é comproprietári[oa] de todos|já é comproprietári|deixou de ser don|deixas de ser don|foste don|eras don|de que és don/i;

const CONVIDAR = 'Convida só quem é dono pela escritura ou pela herança; para ajudar a gerir, convida como colaborador.';

/* As frases entre aspas de um ficheiro, fora dos comentários de linha e de bloco.
   Recebe: src — o código.
   Devolve: [{linha, texto}]. */
function frases(src) {
  const out = [];
  let bloco = false;
  src.split('\n').forEach((l, i) => {
    const t = l.trim();
    if (t.startsWith('/*')) bloco = true;
    const era = bloco;
    if (t.includes('*/')) bloco = false;
    if (era || t.startsWith('//')) return;
    for (const q of l.match(/(['"`])(?:(?!\1).)*\1/g) || []) out.push({ linha: i + 1, texto: q });
  });
  return out;
}

/* A app com a nuvem da partilha e dos grupos por cima, com sessão e sem rede.
   Devolve: a app do arnês. */
function montar() {
  const app = carregarApp();
  const ctx = app.__ctx;
  for (const nome of ['nucleo', 'utilizadores', 'partilha', 'colaboradores', 'grupos']) {
    vm.runInContext(le('web/cloud/' + nome + '.js'), ctx, { filename: 'cloud/' + nome + '.js' });
  }
  app.api = () => Promise.resolve({});
  app.toast = () => {};
  app.CW.user = { id: 'EU', name: 'Eu', email: 'eu@exemplo.pt', token: 't' };
  app.CW._pulled = 1;
  app.CW.state = { connections: [], shareLink: { ativo: true, uses: 0 }, shareRequests: { incoming: [], outgoing: [] } };
  return app;
}

describe('as frases da partilha não dão nem tiram a propriedade', () => {
  test('nenhuma frase diz que o convite dá a compropriedade, que sair a tira, ou que quem lê «foi dono»', () => {
    const mas = [];
    for (const f of FICHEIROS) for (const q of frases(le(f))) if (MAU.test(q.texto)) mas.push(f + ':' + q.linha + ' ' + q.texto.slice(0, 120));
    assert.deepEqual(mas, []);
  });

  test('o sino de quem fica diz que a pessoa apagou a conta e saiu, sem «deixou de ser dono»', () => {
    const app = carregarApp();
    const t = app.notifFraseDoAviso({ kind: 'casa.sair_conta', houseName: 'Dupla', actorName: 'Rui', at: 0 }).titulo;
    assert.match(t, /^Rui apagou a conta e saiu de Dupla/);
    assert.doesNotMatch(t, /deixou de ser/);
  });
});

describe('junto de cada convite para dono, a linha de quem convidar', () => {
  test('a ligação de partilha dos Proprietários e o id do outro', () => {
    const app = montar();
    assert.ok(app.ligacaoCard().includes(CONVIDAR), 'o cartão da ligação de partilha');
    const corpo = app.comproprietariosCorpo(false);
    const ligar = corpo.indexOf('O código do outro utilizador');
    assert.ok(ligar > -1 && corpo.indexOf(CONVIDAR, ligar) > -1, 'por baixo do campo do id do outro');
  });

  test('a janela de um grupo meu, ao pé da ligação de convite; a de um grupo de outra pessoa não a tem', () => {
    const app = montar();
    const meu = app.corpoDoGrupo({ id: 'G1', name: 'Porto', _meu: true, _dono: 'EU', _membros: [{ id: 'EU', name: 'Eu' }], ids: [], _ligacao: null });
    const lig = meu.indexOf('Ligação de convite');
    assert.ok(lig > -1 && meu.indexOf(CONVIDAR, lig) > -1);
    const dele = app.corpoDoGrupo({ id: 'G2', name: 'Lisboa', _meu: false, _dono: 'RUI', _donoNome: 'Rui', _membros: [], ids: [] });
    assert.ok(!dele.includes(CONVIDAR), 'quem não é dono do grupo não convida');
  });

  test('a ligação nova de um grupo, a partilha de um grupo e a apresentação dos Grupos', () => {
    const app = montar();
    for (const nome of ['ligacaoDoGrupoNova', 'partilharGrupoDeUmaVez']) {
      assert.match(app.__ctx[nome].toString(), /FRASE_QUEM_CONVIDAR/, nome);
    }
    assert.match(app.CW.grupoPartilhar.toString(), /FRASE_QUEM_CONVIDAR/, 'a pergunta antes de partilhar');
    assert.equal(app.FRASE_QUEM_CONVIDAR, CONVIDAR);
    assert.ok(le('web/cloud/apresentacao-casas.js').includes(CONVIDAR), 'a imagem «Partilhar um grupo»');
  });
});
