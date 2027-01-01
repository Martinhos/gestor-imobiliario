// Os documentos legais, e as duas páginas públicas que os mostram.
//
// O que aqui se guarda não é o texto — é que ele seja VÁLIDO: que identifique
// quem opera o serviço, que a versão que o servidor compara seja a mesma que
// os documentos dizem, e que a página pública não passe a ter uma cópia do
// contrato a divergir da que a app mostra: o servidor escreve-a a partir do
// mesmo web/legal.js, e lê-se sem JavaScript.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { paginaLegal, GUIAO_LEGAL } from '../worker/src/legal-vista.js';
import { TERMS_VERSION } from '../worker/src/lib/http.js';
import * as AUTZ from '../worker/src/lib/autorizacao-equipa.js';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const ler = (p) => fs.readFileSync(path.join(AQUI, '..', p), 'utf8');
const legal = ler('web/legal.js');

// o legal.js é um script de browser: corre-se com um window de mentira
function carregarLegal() {
  const janela = {};
  new Function('window', legal)(janela);
  return janela.LEGAL;
}
const L = carregarLegal();

describe('os documentos legais', () => {
  /* Estavam com os textos de exemplo em produção. Numa Política de
     Privacidade, quem trata os dados e como se lhe fala é o que a lei manda
     dizer — e o que permite exercer os direitos que o documento promete. */
  test('identificam quem opera o serviço, sem textos por preencher', () => {
    assert.ok(L.operador && !/\[.*\]/.test(L.operador), 'operador preenchido: ' + L.operador);
    assert.ok(L.email && /@/.test(L.email) && !/\[.*\]/.test(L.email), 'email preenchido: ' + L.email);
    assert.ok(!/\[O TEU NOME|\[EMAIL DE CONTACTO\]/.test(legal), 'nenhum texto de exemplo ficou');
    [L.termos, L.privacidade].forEach((d) => {
      assert.ok(d.includes(L.operador), 'o documento diz quem opera o serviço');
    });
  });

  /* Duas constantes, dois ficheiros, e uma tem de ser a outra: a do servidor é
     a que decide se alguém já aceitou esta versão. Divergirem quer dizer ou
     pedir a aceitação de um documento que ninguém mudou, ou não a pedir de um
     que mudou. */
  test('a versão dos documentos é a que o servidor compara', () => {
    assert.equal(L.version, TERMS_VERSION,
      'web/legal.js:VERSION tem de ser igual a worker/src/lib/http.js:TERMS_VERSION');
    assert.match(L.version, /^\d{4}-\d{2}-\d{2}$/, 'a chave fica em ISO: é comparada, não lida');
  });

  test('mas o que se LÊ está em dd/mm/aaaa, como no resto da app', () => {
    [L.termos, L.privacidade].forEach((d) => {
      const texto = d.replace(/<[^>]+>/g, ' ');
      assert.ok(!/\d{4}-\d{2}-\d{2}/.test(texto), 'nenhuma data ISO no texto visível');
      assert.match(texto, /Em vigor desde \d{2}\/\d{2}\/\d{4}/, 'a data escrita como cá se escreve');
    });
  });

  /* A versão de 01/01/2027 é a última que se aceita com um toque (KAN-582), e
     traz os emails das novidades (KAN-581) e o sino (KAN-381). A de 02/01/2027
     dá um prazo ao registo das ações (KAN-542) e já vai pelo uso. O que muda
     vai no aviso e no ecrã da aceitação (L.muda), com as linhas das versões que
     cada pessoa saltou. */
  test('a versão é a de 02/01/2027, sem alteração depois dela; a lista do que muda vai no ecrã dos termos', () => {
    const texto = L.privacidade.replace(/<[^>]+>/g, ' ');
    assert.match(texto, /^\s*Em vigor desde 02\/01\/2027\.\s+Podes ler a\s+versão anterior\s*, de 01\/01\/2027\. Esta política explica/);
    assert.match(L.termos.replace(/<[^>]+>/g, ' '), /^\s*Em vigor desde 02\/01\/2027\.\s+Podes ler a\s+versão anterior\s*, de 01\/01\/2027\. Estes termos regulam/);
    assert.match(L.mudaDesde('2026-12-26').join(' '), /30 dias antes[\s\S]*sem custos[\s\S]*email com as novidades[\s\S]*O sino mostra, durante 90 dias/);
    assert.match(L.mudaDesde('2027-01-01').join(' '), /^O registo de quem fez o quê na app[\s\S]*apagar-se ao fim de 2 anos[\s\S]*Quando apagas a conta, o teu nome e o teu email saem logo desse registo\. A sessão em cada aparelho renova-se enquanto usas a app: só acaba depois de 30 dias sem a abrires\./);
    assert.ok(Array.isArray(L.muda) && L.muda.length >= 3, 'o que muda nesta versão');
    assert.match(L.muda.join(' '), /foto de perfil[\s\S]*conta Google[\s\S]*partilha aceite/);
    // quem a vê, na Política: as três relações diretas de worker/src/lib/foto.js, e o que não se promete (numa ligação por aceitar vê-se também o email)
    const quem = /A tua foto de perfil só a vê[\s\S]*?deixa de aparecer/.exec(L.privacidade.replace(/<[^>]+>/g, ''))[0].replace(/\s+/g, ' ');
    assert.match(quem, /uma ligação que os dois aceitaram, os membros dos grupos partilhados em que estás e, nas colaborações, quem te deu o cargo ou quem o recebeu de ti\. Com um convite, um pedido ou uma ligação por aceitar, a foto não aparece\./);
    assert.doesNotMatch(quem, /proprietários de um imóvel|só se vê o nome/);
    assert.match(L.muda.join(' '), /pedidos de ajuda[\s\S]*90 dias[\s\S]*12 meses[\s\S]*Continuar com o Google/);
  });
});

describe('as páginas públicas dos documentos', () => {
  test('há uma para cada, e mais nenhuma', async () => {
    for (const q of ['termos', 'privacidade']) {
      const r = paginaLegal(q, { raiz: true });
      assert.ok(r, q + ' tem página');
      assert.equal(r.headers.get('Content-Type'), 'text/html; charset=utf-8');
      const html = await r.text();
      assert.match(html, new RegExp('<link rel="canonical" href="https://rendorium.com/' + q + '">'));
      assert.ok(!html.includes('${'), 'nada por interpolar');
    }
    assert.equal(paginaLegal('outra-coisa', { raiz: true }), undefined, 'um nome que não é de um documento não dá página');
  });

  /* O texto não é copiado para a página: o servidor escreve-o a partir do
     MESMO ficheiro que a app carrega (legal-vista.js importa o web/legal.js).
     Duas cópias do mesmo contrato divergem em silêncio, e a que está errada
     é sempre a que a pessoa leu. E escreve-o o servidor, não o browser: um
     revisor ou um robô que leia a página sem JavaScript vê a política toda
     (KAN-214: os diretórios de conectores recusam uma política que pareça
     vazia). */
  test('mostram o documento da app, escrito no servidor e igual ao da app', async () => {
    for (const q of ['termos', 'privacidade']) {
      const html = await paginaLegal(q, { raiz: true }).text();
      assert.ok(html.includes('<div class="lg documento" id="doc" data-campo="' + q + '">' + L[q] + '</div>'),
        q + ': o documento inteiro, tal e qual a app o mostra');
      assert.doesNotMatch(html, /<script/, q + ': sem JavaScript nenhum');
      assert.doesNotMatch(html, /<noscript>/, q + ': nada a pedir JavaScript');
    }
    const src = ler('worker/src/legal-vista.js');
    assert.match(src, /^import '\.\.\/\.\.\/web\/legal\.js';/m, 'a fonte é o ficheiro da app, importado');
    assert.doesNotMatch(src, /Quem opera o serviço|Responsável pelo tratamento/, 'nenhum pedaço do texto copiado para o módulo');
  });

  test('a Política diz o que acontece nas calculadoras dos assistentes, e os Termos também', async () => {
    const texto = L.privacidade.replace(/<[^>]+>/g, '');
    assert.match(L.privacidade, /<h3 class="lg-h" id="assistentes">13\. As calculadoras nos assistentes/);
    assert.match(texto, /https:\/\/rendorium\.com\/mcp/);
    assert.match(texto, /Não recebemos a conversa nem quem és, e não precisas de conta/);
    assert.match(texto, /Não guardamos esses valores\. Podemos guardar só contagens, sem os valores nem o endereço IP/);
    assert.match(texto, /nas calculadoras usadas por assistentes, os valores que a calculadora precisa, usados só para a conta e não guardados/);
    assert.match(L.termos.replace(/<[^>]+>/g, ''), /As calculadoras dos guias, no site ou dentro de um assistente, dão estimativas pela regra geral da lei/);
    const pagina = await paginaLegal('privacidade', { raiz: true }).text();
    assert.match(pagina, /id="assistentes"/, 'a âncora para onde a página /assistentes aponta');
    assert.match(pagina, /<a href="\/assistentes">/, 'e o rodapé leva lá');
  });

  /* O que escrevia o documento era um <script> em linha; com a CSP_ESTRITA
     passou ao /paginas/documento.js, que lê o nome do documento do
     data-campo do #doc — e só aceita os dois nomes. Desde o KAN-214 é o
     servidor que o escreve; o guião fica para as páginas antigas em cache. */
  test('o documento.js escreve o documento que o #doc pede, e só um dos dois', () => {
    const correr = (campo) => {
      const doc = { innerHTML: '', getAttribute: (a) => (a === 'data-campo' ? campo : null) };
      const janela = { LEGAL: L };
      new Function('window', 'document', GUIAO_LEGAL)(janela, { getElementById: (id) => (id === 'doc' ? doc : null) });
      return doc.innerHTML;
    };
    assert.equal(correr('termos'), L.termos);
    assert.equal(correr('privacidade'), L.privacidade);
    assert.equal(correr('version'), '', 'outra propriedade do LEGAL não se escreve');
    assert.equal(correr('__proto__'), '');
  });

  test('quem não tem JavaScript lê o documento inteiro', async () => {
    const texto = (await paginaLegal('privacidade', { raiz: true }).text()).replace(/<[^>]+>/g, '');
    assert.match(texto, /1\. Responsável pelo tratamento/);
    assert.match(texto, /15\. Alterações/);
  });

  test('uma leva à outra, e as duas ao início', async () => {
    const t = await paginaLegal('termos', { raiz: true }).text();
    assert.match(t, /href="\/privacidade"/);
    assert.match(t, /href="\/"/);
    const p = await paginaLegal('privacidade', { raiz: true }).text();
    assert.match(p, /href="\/termos"/);
  });
});

describe('a autorização da equipa para ver a conta, na Política (KAN-528)', () => {
  /* O texto foi revisto por um verificador independente: diz o que a equipa
     vê sem autorização e o que só vê com ela, o fundamento de cada coisa
     (o consentimento para ver, o interesse legítimo e o dever de demonstrar
     para guardar o registo, o interesse legítimo para os dados partilhados por
     outra pessoa) e o ano de conservação. Uma frase absoluta («só vê os dados
     da tua conta se a autorizares») era falsa: o back office já mostra a
     ficha da conta. */
  const P = L.privacidade.replace(/<[^>]+>/g, '');
  test('o que a equipa vê sem autorização e o que só vê com ela', () => {
    assert.match(P, /Sem a tua autorização, a nossa equipa vê só o que precisa para gerir a tua conta/);
    assert.match(P, /O que tens dentro da app — os imóveis, os contratos, os movimentos, os documentos e o teu perfil — só o vê se a autorizares/);
    assert.match(P, /perde logo o acesso/);
    assert.doesNotMatch(P, /A nossa equipa só vê os dados da tua conta se a autorizares/);
  });
  test('a finalidade e os fundamentos, com as referências por extenso', () => {
    assert.match(P, /Ver a tua conta para te ajudar com o que nos pediste/);
    assert.match(P, /artigo 6\.º, n\.º 1, alínea a\), do Regulamento Geral sobre a Proteção de Dados, o Regulamento \(UE\) 2016\/679/);
    assert.match(P, /Guardar o registo dos pedidos da equipa para ver a tua conta, das tuas respostas e de quem a viu[\s\S]*artigo 6\.º, n\.º 1, alínea f\)[\s\S]*artigo 7\.º, n\.º 1/);
    assert.match(P, /dados que outra pessoa partilhou contigo[\s\S]*interesse legítimo de te ajudar/);
    assert.match(P, /A equipa vê só o que tu já vês na app\./);
  });
  test('um ano depois de acabar, e as cópias pela regra geral', () => {
    assert.match(P, /Os pedidos da equipa para ver a tua conta, a tua resposta e a lista de quem a viu ficam um ano depois de cada pedido acabar \(por passarem os 7 dias, por recusares ou removeres a autorização, ou por o teu pedido de ajuda ficar concluído\)/);
    assert.match(P, /nas cópias de segurança, seguem a regra geral acima/);
    assert.match(P, /pontos 4 e 5\), e nunca para finalidades próprias/);
  });
  /* KAN-528 (2026-12-17): a autorização deixou de ser geral, dada na Ajuda
     por 24 horas ou 7 dias; é pedida pela equipa num pedido da pessoa, e
     vale enquanto o pedido estiver aberto, até 7 dias. A Política diz o
     mesmo que o código (lib/autorizacao-equipa.js:PRAZO_MS, o gatilho
     autorizacao_fim_do_pedido da migração 0043). */
  test('por pedido, até 7 dias, e acaba quando o pedido fica concluído', () => {
    const { PRAZO_MS } = AUTZ;
    assert.equal(PRAZO_MS, 7 * 24 * 3600 * 1000);
    assert.match(P, /só quando a equipa pede para a ver num pedido de ajuda teu e tu autorizas nesse pedido, em Definições → Ajuda e sugestões \(recebes o pedido da equipa na app e por email\)/);
    assert.match(P, /até o pedido de ajuda ficar concluído ou até 7 dias depois de autorizares, o que vier primeiro/);
    assert.match(P, /só o vê se a autorizares num pedido teu \(ponto 4\)/);
    assert.match(P, /Quando removes a autorização, quando o teu pedido de ajuda fica concluído ou quando passam os 7 dias, quem estiver a ver a tua conta perde logo o acesso/);
    assert.match(P, /só quando a equipa a pede num pedido de ajuda teu: o pedido de ajuda, quem da equipa pediu a autorização, quando e com que motivo, se autorizaste ou recusaste/);
    assert.match(P, /está no pedido em que a deste, em Definições → Ajuda e sugestões, onde a removes/);
    assert.doesNotMatch(P, /24 horas ou 7 dias/);
    assert.doesNotMatch(P, /à tua escolha\)/);
  });
});

describe('as notificações no telemóvel, na Política (KAN-527-6; o nome no KAN-527-13)', () => {
  /* A app para Android pode receber notificações pelo Firebase Cloud
     Messaging, só com o sim de cada um (a janela «Notificações», web/cloud/push.js):
     o identificador do telemóvel é um dado pessoal novo (ponto 3), para quê e
     com que fundamento (ponto 4), a Google LLC nos Estados Unidos como
     subcontratante só de quem os quer (ponto 5), a transferência (ponto 6),
     quanto tempo fica, connosco e na Google (ponto 7), e o que fica no
     telemóvel (ponto 11). Os avisos nunca levam dados dos imóveis nem dos
     inquilinos (worker/src/lib/push.js), por isso a Google não recebe dados
     de terceiros (ponto 9). */
  const P = L.privacidade.replace(/<[^>]+>/g, '');
  test('o dado: o identificador do telemóvel, só de quem disser que os quer, ligado à conta e à sessão', () => {
    assert.match(P, /Notificações no telemóvel, só se usares a app para Android e disseres que as queres: o identificador que o serviço de notificações da Google \(Firebase Cloud Messaging\) dá à app nesse telemóvel, ligado à tua conta e à sessão em que a app o registou, quando o registou e, se for o caso, quando um aviso não chegou\./);
    assert.doesNotMatch(P, /Notificações no telemóvel, se usares a app/);
  });
  test('para quê e com que fundamento, a teu pedido, o que o aviso leva e como se desliga', () => {
    assert.match(P, /Mandar-te notificações para o telemóvel na app para Android, só se disseres que as queres: o pedido da equipa para ver a tua conta num pedido de ajuda teu e outros avisos sobre a tua conta\./);
    assert.match(P, /nunca dados dos teus imóveis, contratos ou inquilinos — execução do contrato, a teu pedido\./);
    assert.match(P, /Desligas quando quiseres em Definições → Comunicações, na app, ou nas definições de notificações do Android: a app deixa então de registar esse telemóvel e apaga o identificador\./);
    assert.match(P, /Por estas notificações, só te mandamos novidades ou promoções com o teu consentimento, pedido à parte\./);
  });
  test('a Google LLC, nos Estados Unidos, só de quem os quer; a Google Ireland só na entrada com Google, fora dos subcontratantes', () => {
    assert.match(P, /Fora desta lista fica a Google Ireland Ltd\., como responsável pelo tratamento que faz: apenas se optares por entrar com a conta Google\. Só quando tocas em «Continuar com o Google» é que a página fala com a Google, que trata essa entrada segundo a política de privacidade dela e nos devolve o identificador da tua conta Google, o teu email e o teu nome\. Se a tua conta Google tiver foto, devolve-nos também o endereço dela, e é o nosso servidor que a vai buscar e guarda uma cópia, a cada entrada: nem o teu aparelho nem o de quem a vê pedem essa foto à Google\./);
    // a lista do ponto 5 é a dos subcontratantes ulteriores do ponto 9: a Google Ireland não trata dados por conta de ninguém
    const lista = P.slice(P.indexOf('Recorremos aos seguintes subcontratantes'), P.indexOf('Fora desta lista'));
    assert.doesNotMatch(lista, /Google Ireland/);
    assert.match(P, /Conta: email, nome, palavra-passe \(guardada apenas como resumo criptográfico, um código que não deixa ler a palavra-passe, e nunca em texto\) e, se entrares com o Google, o identificador da tua conta Google, o email e o nome que a Google nos devolve\./);
    assert.match(P, /Google LLC \(Estados Unidos\) — a entrega das notificações no telemóvel na app para Android \(Firebase Cloud Messaging\), só se as quiseres: recebe o identificador do telemóvel, o endereço IP dele e cada aviso, com o título, a frase e a ligação\. Nunca recebe os dados dos teus imóveis, contratos ou inquilinos, por isso não trata dados de terceiros que introduzas \(ponto 9\)\./);
    assert.doesNotMatch(P, /para todos os que usam a app para Android/);
  });
  test('a transferência para os Estados Unidos: o Data Privacy Framework e, na falta dele, as Cláusulas Contratuais-Tipo', () => {
    const seis = P.slice(P.indexOf('6. Transferências fora da União Europeia'), P.indexOf('7. Durante quanto tempo'));
    assert.match(seis, /A Google LLC, que entrega as notificações no telemóvel, está nos Estados Unidos e aderiu ao Quadro de Privacidade de Dados UE-EUA \(Data Privacy Framework\), reconhecido pela decisão de adequação da Comissão Europeia de 10 de julho de 2023\. Na falta dele, valem as Cláusulas Contratuais-Tipo dos termos de tratamento de dados do Firebase\./);
  });
  test('quanto tempo fica: connosco enquanto os quiseres e houver sessão; na Google, 270 e 180 dias, e um aviso um dia', () => {
    assert.match(P, /O identificador do telemóvel para os avisos fica enquanto os quiseres e tiveres sessão iniciada na app nesse telemóvel\. Apaga-se dos nossos registos, e deixam logo de chegar avisos, quando os desligas, quando terminas a sessão, quando ela acaba \(depois de 30 dias sem abrires a app\), quando terminas as sessões nos outros aparelhos ou mudas a palavra-passe, quando a Google nos diz que já não vale/);
    assert.match(P, /Quando os desligas ou terminas a sessão, a app pede também à Google que o apague\. Se não o puder pedir \(por exemplo, porque desinstalaste a app\), a Google apaga-o ao fim de 270 dias sem uso\. Em qualquer dos casos, a Google remove-o dos sistemas dela, cópias incluídas, até 180 dias depois\. Um aviso que não consiga entregar fica na Google no máximo um dia\./);
  });
  test('o que fica no telemóvel: só com o sim, e é necessário para os avisos pedidos', () => {
    assert.match(P, /Na app para Android, só se quiseres as notificações no telemóvel: o identificador dos avisos \(ponto 3\) fica guardado no telemóvel, pela app e pelo serviço de notificações da Google\. É necessário para os avisos que pediste chegarem, e a app só o pede à Google depois do teu sim\./);
  });
});
