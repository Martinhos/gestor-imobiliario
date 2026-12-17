// Os documentos legais, e as duas páginas públicas que os mostram.
//
// O que aqui se guarda não é o texto — é que ele seja VÁLIDO: que identifique
// quem opera o serviço, que a versão que o servidor compara seja a mesma que
// os documentos dizem, e que a página pública não passe a ter uma cópia do
// contrato a divergir da que a app mostra.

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

  test('a Política diz quando o texto mudou sem pedir nova aceitação, e o que mudou; os Termos não', () => {
    const texto = L.privacidade.replace(/<[^>]+>/g, ' ');
    const m = /Em vigor desde (\d{2})\/(\d{2})\/(\d{4})\. Última alteração: (\d{2})\/(\d{2})\/(\d{4})\./.exec(texto);
    assert.ok(m, 'as duas datas, a da versão e a da última alteração');
    assert.ok(m[6] + m[5] + m[4] > m[3] + m[2] + m[1], 'a alteração é depois da versão');
    assert.match(texto, /Última alteração: [^.]+\.\s+A equipa só vê a tua conta com a tua autorização, dada num pedido de ajuda teu \(ponto 4\)\./);
    assert.doesNotMatch(L.termos, /Última alteração/);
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

  /* O texto não é copiado para a página: ela carrega o MESMO ficheiro que a
     app carrega. Duas cópias do mesmo contrato divergem em silêncio, e a que
     está errada é sempre a que a pessoa leu. */
  test('mostram o documento da app, e não uma cópia dele', async () => {
    const html = await paginaLegal('termos', { raiz: true }).text();
    assert.match(html, /<script src="\/legal\.js"><\/script>\s*<script src="\/paginas\/documento\.js"><\/script>/,
      'carrega a fonte única, e depois o que a escreve');
    assert.match(html, /id="doc" data-campo="termos"/, 'e diz qual dos dois escrever');
    // um pedaço do texto verdadeiro não pode estar embutido na página
    const pedaco = L.termos.replace(/<[^>]+>/g, '').slice(60, 120).trim();
    assert.ok(pedaco.length > 20 && !html.includes(pedaco), 'o contrato não está copiado para aqui');
  });

  /* O que escrevia o documento era um <script> em linha; com a CSP_ESTRITA
     passou ao /paginas/documento.js, que lê o nome do documento do
     data-campo do #doc — e só aceita os dois nomes. */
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

  test('quem não tem JavaScript fica a saber onde o encontrar', async () => {
    const html = await paginaLegal('privacidade', { raiz: true }).text();
    assert.match(html, /<noscript>/);
    assert.match(html, /Definições → Aviso legal/);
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
    assert.match(P, /só quando a equipa pede para a ver num pedido de ajuda teu e tu autorizas nesse pedido, em Ajuda e sugestões \(recebes o pedido da equipa na app e por email\)/);
    assert.match(P, /até o pedido de ajuda ficar concluído ou até 7 dias depois de autorizares, o que vier primeiro/);
    assert.match(P, /só o vê se a autorizares num pedido teu \(ponto 4\)/);
    assert.match(P, /Quando removes a autorização, quando o teu pedido de ajuda fica concluído ou quando passam os 7 dias, quem estiver a ver a tua conta perde logo o acesso/);
    assert.match(P, /só quando a equipa a pede num pedido de ajuda teu: o pedido de ajuda, quem da equipa pediu a autorização e quando, se autorizaste ou recusaste/);
    assert.match(P, /está no pedido em que a deste, em Ajuda e sugestões, onde a removes/);
    assert.doesNotMatch(P, /24 horas ou 7 dias/);
    assert.doesNotMatch(P, /à tua escolha\)/);
  });
});
