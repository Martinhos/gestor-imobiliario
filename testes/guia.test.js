// O guia público «Declarar as rendas» (worker/src/guia-vista.js).
//
// O que aqui se guarda: que a página existe nos dois endereços com o que a
// cada um cabe (indexada na raiz, com os dados estruturados; pré-visualização
// fora dela), que não traz JavaScript nem estilos em linha, que se encontra
// pelo IRS, que o caminho e o «Voltar ao início» levam à montra, que segue a
// ordem de quem declara (ticket a89a5fcb: se tens de declarar, onde, como, o
// que podes deduzir, as fontes), que nenhuma secção do texto verificado se
// perde nem muda de id, que as partes novas citam a fonte oficial, que o que
// se deduz e o que não se deduz se distinguem pela forma e pelo que se ouve,
// e que as fontes só apontam para domínios oficiais.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { paginaGuia, seccoesDoGuia, CSS_GUIA, CAMINHO_GUIA, H1, GUIA_REVISTO, dataPorExtenso } from '../worker/src/guia-vista.js';
import { CSS_LANDING } from '../worker/src/landing.js';

const html = await paginaGuia({ raiz: true }).text();
const previa = await paginaGuia({ raiz: false }).text();
// Recebe: h — o HTML. Devolve: o texto visível, sem etiquetas.
// (as ligações das referências, KAN-164, saem sem espaço à volta: a frase lê-se como no ecrã)
const texto = (h) => h.replace(/<\/?a\b[^>]*>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
// Recebe: h — o HTML; classe — a classe da lista. Devolve: as linhas dessa lista, todas.
const linhas = (h, classe) => {
  const listas = h.match(new RegExp('<ul class="lista ' + classe + '">[\\s\\S]*?</ul>', 'g')) || [];
  return listas.flatMap((l) => l.match(/<li>[\s\S]*?<\/li>/g) || []);
};

describe('o guia «Declarar as rendas»', () => {
  test('vive em /guias/declarar-rendas, indexado só na raiz', () => {
    assert.equal(CAMINHO_GUIA, '/guias/declarar-rendas');
    assert.match(html, /<meta name="robots" content="index,follow">/);
    assert.match(html, /<link rel="canonical" href="https:\/\/rendorium\.com\/guias\/declarar-rendas">/);
    assert.match(previa, /<meta name="robots" content="noindex,nofollow">/);
    assert.doesNotMatch(previa, /canonical/, 'a pré-visualização não se declara a original');
    assert.match(previa, /class="marca" href="\/montra"/, 'e o início é a montra de lá');
  });

  /* Os <script> são o bloco de dados dos motores de busca (ld+json), que
     não corre, só na raiz, e o da pesquisa dos guias (KAN-254), de fora e com
     defer, em todas as páginas dos guias. Nada em linha. */
  test('não traz JavaScript nem estilos em linha (CSP_ESTRITA)', async () => {
    const r = paginaGuia({ raiz: true });
    assert.match(r.headers.get('Content-Security-Policy'), /default-src 'self'/);
    assert.equal(r.headers.get('Content-Type'), 'text/html; charset=utf-8');
    const pesquisa = '<script src="/paginas/guias-pesquisa.js" defer>';
    assert.deepEqual(html.match(/<script\b[^>]*>/gi), ['<script type="application/ld+json">', pesquisa], 'na raiz, o bloco de dados e a pesquisa');
    assert.deepEqual(previa.match(/<script\b[^>]*>/gi), [pesquisa], 'na pré-visualização, só a pesquisa');
    assert.doesNotMatch(html, /\sstyle=|<style/i);
    assert.doesNotMatch(html, /\son[a-z]+=/i);
    assert.match(html, /<link rel="stylesheet" href="\/paginas\/guia\.css">/);
    assert.equal(paginaGuia({ raiz: false }).headers.get('Cache-Control'), 'no-store', 'a pré-visualização não fica em cache');
  });

  /* A ordem de quem declara (ticket a89a5fcb, 2026-11-09): 1 se tens de
     declarar, 2 onde, 3 como, 4 o que podes deduzir — as cinco secções do
     texto verificado, com os ids de antes, para as ligações de fora não
     partirem —, 5 as fontes. O índice segue a mesma ordem, e cada âncora tem
     o seu alvo uma vez só. */
  test('a ordem nova: tens de declarar, onde, como, as deduções (4.1 a 4.5), as perguntas frequentes, as fontes', () => {
    const s = seccoesDoGuia();
    assert.deepEqual(s.map((x) => x.num + ' ' + x.id), ['1 tens-de-declarar', '2 onde-declarar', '3 como-preencher',
      '4 deducoes', '4.1 regra', '4.2 pode-deduzir', '4.3 nao-pode-deduzir', '4.4 cuidado', '4.5 documentos', '5 perguntas', '6 fontes']);
    assert.deepEqual(s.slice(0, 3).map((x) => x.titulo), ['Tens de declarar?', 'Onde declaras', 'Como preenches']);
    assert.deepEqual(s.filter((x) => x.parte === 'deducoes').map((x) => x.titulo), ['A regra geral', 'O que podes deduzir',
      'O que não podes deduzir', 'O que pede cuidado', 'Os documentos a guardar'], 'os títulos do Martinho, tal e qual');
    // na página, pela mesma ordem, cada uma uma vez, com o número à vista
    const ids = [...html.matchAll(/<section class="(?:bloco|parte)" id="([a-z-]+)"/g)].map((m) => m[1]);
    assert.deepEqual(ids, s.map((x) => x.id), 'as secções na página, pela ordem');
    for (const x of s) {
      const nivel = x.parte ? 3 : 2;
      assert.match(html, new RegExp('<h' + nivel + ' id="t-' + x.id + '"><span class="num" aria-hidden="true">' +
        x.num.replace('.', '\\.') + '</span>'), x.id + ': o título h' + nivel + ' com o número ' + x.num);
    }
    // a parte 4 é uma secção que contém as cinco: até às perguntas frequentes (KAN-213) abrem-se seis e fecham-se seis
    const parte = html.slice(html.indexOf('<section class="parte" id="deducoes"'), html.indexOf('<section class="bloco" id="perguntas"'));
    for (const x of s.filter((y) => y.parte)) assert.match(parte, new RegExp('<section class="bloco" id="' + x.id + '"'));
    assert.equal((parte.match(/<section\b/g) || []).length, 6);
    assert.equal((parte.match(/<\/section>/g) || []).length, 6);
    assert.match(parte, /<\/section>\n {2}<\/section>\s*$/, 'a parte fecha depois da última das cinco');
    // o índice: a mesma ordem, a nota de segurança no fim, e a parte 4 com as suas (4.1 a 4.5)
    const indice = /<nav class="indice" aria-label="Neste guia">([\s\S]*?)<\/nav>/.exec(html)[1];
    assert.deepEqual([...indice.matchAll(/<a href="#([a-z-]+)">/g)].map((m) => m[1]), [...s.map((x) => x.id), 'seguranca']);
    for (const x of s.filter((y) => y.parte)) {
      assert.match(indice, new RegExp('<a href="#' + x.id + '"><span class="num-ind" aria-hidden="true">' +
        x.num.replace('.', '\\.') + '</span>' + x.titulo + '</a>'));
    }
    for (const id of [...s.map((x) => x.id), 'seguranca']) {
      assert.equal(html.split(' id="' + id + '"').length - 1, 1, 'o alvo #' + id + ' uma vez só');
    }
    // o «onde-declarar» de antes continua a existir, agora a parte 2
    assert.ok(html.indexOf('id="onde-declarar"') < html.indexOf('id="como-preencher"'));
  });

  test('o texto verificado chega inteiro: cada lista com as suas linhas', () => {
    // a conservação perdeu os armários e bancadas e a sanita (N045: passaram à nota «Cozinha e casa de banho»), e
    // os serviços juntaram o certificado e a comissão numa linha, pagos com o imóvel arrendado (N046)
    assert.equal(linhas(html, 'sim').length, 3 + 3 + 7 + 1 + 2, 'o que podes deduzir');
    assert.equal(linhas(html, 'nao').length, 17, 'o que não podes deduzir');
    assert.equal(linhas(html, 'doc').length, 14, 'os documentos a guardar');
    // a regra geral (5), a mudança de habitação (4), a água e a luz (3), os quatro pontos do Anexo F (4)
    assert.equal(linhas(html, 'cond').length, 5 + 4 + 3 + 4, 'as condições');
    // os quatro pontos do Anexo F (antes «Onde declarar») estão agora em «Como preenches»
    const como = /<section class="bloco" id="como-preencher"[\s\S]*?\n {2}<\/section>/.exec(html)[0];
    assert.equal(linhas(como, 'cond').length, 4);
    assert.match(como, /<p>No Anexo F da declaração Modelo 3, declara:<\/p>/);
    const t = texto(html);
    for (const frase of [
      'O seguro de renda, que o artigo 41.º, n.º 1, inclui expressamente',
      'calculada pela permilagem dela',
      'nos 24 meses antes de o arrendamento começar',
      'para mais de 100 km de distância',
      'O AIMI, o Adicional ao Imposto Municipal sobre Imóveis',
      'O seguro multirriscos facultativo da casa',
      'Na sublocação',
      'declaração Modelo 2 do Imposto do Selo',
      'e-balcão',
      'No Anexo F da declaração Modelo 3',
      'o mais seguro é não a deduzir até teres uma resposta escrita da AT',
      // a ficha diz a data da última verificação, por extenso (a de GUIA_REVISTO)
      'Verificado a ' + dataPorExtenso(GUIA_REVISTO),
      'sem teres escolhido as regras da categoria B',
    ]) assert.ok(t.includes(frase), 'falta: ' + frase);
  });

  test('o que se deduz e o que não se deduz distinguem-se pela forma e pelo que se ouve', () => {
    for (const l of linhas(html, 'sim')) {
      assert.match(l, /class="i sim"/);
      assert.match(l, /<span class="so-leitor">Podes deduzir: <\/span>/);
    }
    for (const l of linhas(html, 'nao')) {
      assert.match(l, /class="i nao"/);
      assert.match(l, /<span class="so-leitor">Não podes deduzir: <\/span>/);
    }
    assert.match(CSS_GUIA, /\.ir a\.btn\{[^}]*max-width:100%;white-space:normal/, 'o botão do Portal das Finanças quebra o rótulo em vez de sair do ecrã (KAN-99)');
    assert.match(CSS_GUIA, /\.i\.sim\{color:var\(--in\)\}/);
    assert.match(CSS_GUIA, /\.i\.nao\{color:var\(--danger\)\}/);
  });

  test('por tu, sem a forma de cortesia do texto de origem', () => {
    const t = texto(html);
    // as instruções do texto de origem, uma a uma (o «declare» do conjuntivo, «o contrato declare», fica)
    for (const voce of ['Guarde os três', 'não deduza os','Não as inclua ', 'obtenha resposta', 'apresente um pedido',
      'peça ao empreiteiro', 'Modelo 3, declare', 'ano, conserve']) {
      assert.ok(!t.includes(voce), 'por você: ' + voce);
    }
    for (const tu of ['Guarda os três', 'não deduzas', 'Não as incluas', 'pede uma resposta escrita', 'ou uma informação vinculativa',
      'pede ao empreiteiro', 'Modelo 3, declara', 'em cada ano, guarda']) {
      assert.ok(t.includes(tu), 'por tu: ' + tu);
    }
    assert.doesNotMatch(t, /\(s\)|\bpôr\b|\btirar\b/, 'as regras de escrita da casa');
  });

  /* As partes 1 a 3 escreveram-se só de fontes oficiais abertas (2026-11-09):
     o que nelas se diz de prazos, taxas, contratos, entrega e preenchimento
     vem com o artigo entre parênteses e com a fonte principal no fim de cada
     uma, e cada ligação de dentro do guia é uma das fontes da lista. */
  test('as partes 1 a 3 dizem o essencial, cada uma com a fonte oficial', () => {
    const parte = (id) => new RegExp('<section class="bloco" id="' + id + '"[\\s\\S]*?\\n {2}</section>').exec(html)[0];
    const [p1, p2, p3] = ['tens-de-declarar', 'onde-declarar', 'como-preencher'].map(parte);
    const t1 = texto(p1), t2 = texto(p2), t3 = texto(p3);
    for (const frase of ['rendimentos prediais, da categoria F do IRS', 'no Modelo 3, com o Anexo F',
      'de 1 de abril a 30 de junho do ano seguinte ao das rendas', 'de 1 de abril a 30 de junho de 2027 (artigo 60.º, n.º 1)',
      '25 % nas rendas de arrendamento habitacional (artigo 72.º, n.º 2)', '28 % nas outras rendas prediais',
      '10 % nas rendas de 2026 a 2029', '2,5 vezes o valor da retribuição mínima mensal prevista para 2026',
      '(2 300 €, com a retribuição de 920 € do Decreto-Lei n.º 139/2025)', 'artigo 45.º-C do Estatuto dos Benefícios Fiscais',
      'menos 20 pontos percentuais',
      '(artigo 72.º, n.º 23)', '(artigo 72.º, n.º 20)', 'até 15 de fevereiro do ano seguinte', 'podes optar por englobar',
      '(artigo 22.º, n.º 5)']) assert.ok(t1.includes(frase), '1, falta: ' + frase);
    // o dinheiro e as percentagens como na casa: o espaço fino que não parte a linha (o texto() de cima troca-o)
    for (const v of ['25 %', '28 %', '10 %', '50 %', '2 300 €']) assert.ok(p1.includes(v), 'com o espaço fino: ' + v);
    assert.doesNotMatch(p1, /\d %|\d €/, 'nenhum espaço normal antes de % ou €');
    for (const frase of ['só se entregam por transmissão eletrónica de dados', 'o teu NIF e a senha de acesso',
      'Chave Móvel Digital', 'registas-te no Portal']) assert.ok(t2.includes(frase), '2, falta: ' + frase);
    // ticket 720b5908: o botão leva à entrega do IRS (a autenticação do Modelo 3), e não à página inicial do Portal
    assert.match(p2, /<p class="ir"><a class="btn" href="https:\/\/irs\.portaldasfinancas\.gov\.pt\/app\/entrega" target="_blank" rel="noopener noreferrer"><span>Entregar o IRS no Portal das Finanças<\/span><svg class="i seguir"/);
    assert.doesNotMatch(html, /href="https:\/\/www\.portaldasfinancas\.gov\.pt\/"/, 'nenhuma ligação à página inicial do Portal');
    for (const frase of ['Cada prédio vai numa linha própria', 'código da freguesia, de seis caracteres','pelo valor ilíquido',
      '07 no arrendamento habitacional, 06 no não habitacional', 'retenções na fonte', 'O NIF português do inquilino',
      'nos 24 meses antes do arrendamento', 'Quadro 4.1', 'Quadro 4.2', 'quadro 4.2A', 'Quadro 6G']) {
      assert.ok(t3.includes(frase), '3, falta: ' + frase);
    }
    // a fonte principal de cada parte, no fim, ligada ao sítio oficial: a lei ao Diário da República (KAN-164), as
    // instruções do Anexo F à AT
    for (const [p, fonte] of [[p1, 'diariodarepublica\\.pt/dr/legislacao-consolidada/lei/2014-70048167#:~:text=Artigo%2072\\.%C2%BA-,Taxas%20especiais'],
      [p2, 'diariodarepublica\\.pt/dr/detalhe/portaria/104-2026-1066993467#:~:text=Artigo%202\\.%C2%BA-,Cumprimento%20da%20obriga%C3%A7%C3%A3o'],
      [p3, 'info\\.portaldasfinancas\\.gov\\.pt/[^"]*Mod_3_anexo_F\\.pdf']]) {
      assert.match(p, new RegExp('<p class="fonte"><a href="https://' + fonte +
        '" target="_blank" rel="noopener noreferrer">Fonte principal: [^<]+</a></p>\\n {2}</section>$'));
    }
    assert.match(p1, /Fonte principal: artigo 72\.º do Código do IRS, Diário da República\./);
    // os factos soltos levam o ponto, sem o visto nem a cruz do que se deduz
    for (const l of linhas(p1 + p3, 'info')) assert.match(l, /^<li><span class="ponto" aria-hidden="true"><\/span><span>/);
    assert.equal(linhas(p1 + p2 + p3, 'sim').length + linhas(p1 + p2 + p3, 'nao').length, 0);
    // cada ligação de dentro do guia (fontes e o botão do Portal) é uma das fontes da lista
    const lista = /<ul class="fontes">([\s\S]*?)<\/ul>/.exec(html)[1];
    const daLista = new Set([...lista.matchAll(/href="([^"]+)"/g)].map((m) => m[1]));
    const corpo = html.slice(html.indexOf('<section class="bloco" id="tens-de-declarar"'), html.indexOf('<section class="bloco" id="fontes"'));
    for (const m of corpo.matchAll(/href="(https?:[^"]+)"/g)) assert.ok(daLista.has(m[1]), 'fora da lista de fontes: ' + m[1]);
  });

  /* Tickets de QA 75c3536b e 33db56fc (2026-11-09): a Declaração da app
     deixou de ter o cartão do ano e a dobra «Como preencher, passo a passo»,
     e o que eles diziam e o guia não dizia passou para a parte 3 — os
     quadros 8, 9 e 10, o resultado negativo, os quatro anos dos documentos,
     o que mudou em 2025 —, cada facto com o artigo à vista e a fonte oficial
     na lista. O guia é informação: não fala da app. O «sobe para 15 000 €»
     da app não se confirmou (o limite já era esse desde a Lei 24-D/2022):
     aqui é o que não mudou. */
  test('a parte 3 traz o que a Declaração da app dizia, cada facto com a fonte oficial', () => {
    const p3 = /<section class="bloco" id="como-preencher"[\s\S]*?\n {2}<\/section>/.exec(html)[0];
    const t3 = texto(p3);
    const grupos = [...p3.matchAll(/<div class="grupo">\s*<h3>([^<]+)<\/h3>/g)].map((m) => m[1]);
    assert.deepEqual(grupos, ['Linha a linha', 'Quando a renda não chega inteira', 'A caução', 'O quadro de cada contrato', 'Os outros quadros',
      'Se os gastos passarem as rendas', 'Depois de entregares', 'O que mudou em 2025'], 'os grupos da parte 3, pela ordem');
    for (const frase of [
      'O B só existe quando há casamento ou união de facto e optam pela tributação conjunta',
      'Quadro 8: as rendas de anos anteriores', 'no 8A, se englobares', '(artigo 74.º, n.º 1)',
      'até ao quinto ano anterior ao do pagamento (artigo 74.º, n.º 3)',
      'Quadro 9: o Adicional ao IMI (AIMI)', 'Não entra nos gastos da linha, mas abate-se ao imposto',
      'artigo 135.º-I do Código do IMI', 'Quadro 10: os contratos para habitação permanente que tiveram redução de taxa',
      'abate ao resultado positivo das rendas dos seis anos seguintes (artigo 55.º, n.º 1, alínea b))',
      'pelo menos 36 meses', 'durante os quatro anos seguintes', '(artigo 128.º)',
      'Desde 1 de julho de 2025, não há retenção na fonte', '(artigo 101.º-B, n.º 1, alínea d), na redação do Decreto-Lei n.º 49/2025)',
      'até ao fim de fevereiro do ano seguinte, e já não até ao fim de janeiro',
      'Desde 1 de agosto de 2025', 'o inquilino pode comunicá-lo ele', 'A obrigação continua a ser tua',
      'Portaria n.º 106/2025/1', 'O que não mudou', 'o limite do artigo 53.º do Código do IVA',
      '«Sem retenção, nos termos do n.º 1 do artigo 101.º-B do Código do IRS.»',
    ]) assert.ok(t3.includes(frase), '3, falta: ' + frase);
    // o dinheiro como na casa, com o espaço fino que não parte a linha
    for (const v of ['25 €', '15 000 €']) assert.ok(p3.includes(v), 'com o espaço fino: ' + v);
    assert.doesNotMatch(p3, /\d €|\d %/, 'nenhum espaço normal antes de € ou %');
    // o que a app dizia sem fonte oficial confirmada não entra
    assert.doesNotMatch(t3, /IRS Automático|sobe para|simula/i);
    // as fontes novas, cada uma na lista, no Diário da República (KAN-164: a lei liga ao DR, o artigo à versão
    // consolidada)
    const lista = /<ul class="fontes">([\s\S]*?)<\/ul>/.exec(html)[1];
    for (const nome of ['Código do IRS, artigo 74.º', 'Código do IRS, artigo 78.º', 'Código do IMI, artigo 135.º-I',
      'Código do IRS, artigo 55.º', 'Código do IRS, artigo 128.º', 'Código do IRS, artigo 101.º-B', 'Código do IVA, artigo 53.º',
      'Código do IRS, artigo 115.º', 'Código do Imposto do Selo, artigo 60.º', 'Portaria n.º 106/2025/1']) {
      assert.match(lista, new RegExp('href="https://diariodarepublica\\.pt/dr/[^"]+"[^>]*>Diário da República, ' +
        nome.replace(/[.]/g, '\\.') + '[,:]'), 'a fonte ' + nome);
    }
    // as partes 1 a 3 são informação: não falam da app nem prometem fazer o IRS por ti
    const corpo = texto(html.slice(html.indexOf('<section class="bloco" id="tens-de-declarar"'), html.indexOf('<section class="parte" id="deducoes"')));
    assert.doesNotMatch(corpo, /Rendorium|\bapp\b|por ti\b/i);
  });

  test('as fontes apontam só para domínios oficiais', () => {
    const fontes = /<ul class="fontes">([\s\S]*?)<\/ul>/.exec(html)[1];
    const urls = [...fontes.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
    // as oito de 2026-11-17 (auditoria ao IRS): a 454/2026/1, o DL 68/2019, os EBF 71.º-A, 74.º-A e 46.º-A, o CIRS 59.º, o OC 20256 e a 98-A/2015;
    // e as catorze da ronda 2 (KAN-128): os CIRS 3.º, 4.º, 15.º e 81.º, os Anexos B e J, o EBF 71.º de antes de 2023,
    // os processos 28153 e 23119, os EBF 59.º-I e 59.º-G, o CIMI 113.º, a reposição das freguesias e a Lei 25-A/2025
    // e as três da segunda auditoria de raiz (2026-11-23): o EBF 14.º e o OC 20268/2024 nas partes 1 a 3, o processo
    // 26713 nas deduções. Desde o KAN-164 (2026-11-26) cada referência do texto é uma ligação, e a lista tem todas as
    // que o texto liga: a lei no Diário da República (55, cada artigo pela versão consolidada), a AT na AT (18). Desde o
    // KAN-164 reaberto (2026-11-27) cada artigo abre o documento no artigo, e os dois artigos citados das Portarias
    // 454/2026/1 e 104/2026/1 têm a fonte deles: a lei no DR passa a 57. Desde as perguntas frequentes (KAN-213 e
    // KAN-205, 2026-12-03), mais sete: os DL 97/2026 17.º e 18.º, a Lei 19/2022 2.º e 3.º, os CIRS 101.º e 18.º no DR
    // (63) e o rosto do Modelo 3 na AT; e o CIRS 130.º (os representantes dos não residentes, 64). Desde o KAN-354
    // (2026-12-19), as votações do Plenário de 20 de novembro de 2026 no Parlamento: o fim dos 10 % aprovado no
    // Orçamento do Estado para 2027, como nos outros guias (testes/guia-referencias.js: DOMINIOS_PARLAMENTO)
    assert.equal((fontes.match(/<li>/g) || []).length, 84, 'as oitenta e quatro fontes');
    assert.equal(urls.length, 84, 'todas com o endereço confirmado');
    assert.equal(new Set(urls).size, urls.length, 'nenhuma repetida');
    assert.equal(urls.filter((u) => u.startsWith('https://diariodarepublica.pt/dr/')).length, 64, 'a lei no DR');
    for (const u of urls) {
      assert.match(u, /^https:\/\/(?:info\.portaldasfinancas\.gov\.pt|irs\.portaldasfinancas\.gov\.pt|diariodarepublica\.pt|app\.parlamento\.pt)\//, u);
    }
  });

  /* Quem pesquisa «IRS» chega aqui (decisão do Martinho, 2026-11-08): o
     título, a descrição e o h1 dizem-no, e o h1 é o título do cartão da
     montra — quem clica encontra o que lhe prometeram. Desde 2026-11-09 o
     título da página é o h1 (decisão do Martinho), sem o « — Rendorium», que
     o passava dos 60. */
  test('título e descrição cabem no que os motores mostram, dizem IRS, e as redes dizem o mesmo', () => {
    const titulo = /<title>([^<]+)<\/title>/.exec(html)[1];
    const desc = /<meta name="description" content="([^"]+)">/.exec(html)[1];
    const h1 = /<h1>([^<]+)<\/h1>/.exec(html)[1];
    assert.ok(titulo.length <= 60, 'título com ' + titulo.length);
    assert.ok(desc.length >= 110 && desc.length <= 160, 'descrição com ' + desc.length);
    for (const [nome, t] of [['o título', titulo], ['a descrição', desc], ['o h1', h1]]) assert.match(t, /\bIRS\b/, nome);
    assert.equal(h1, 'IRS das rendas: como declarar e o que podes deduzir');
    assert.equal(H1, h1);
    assert.equal(titulo, h1, 'o título da página é o h1');
    assert.ok(html.includes('<meta property="og:description" content="' + desc + '">'), 'as redes dizem o mesmo');
    assert.ok(html.includes('<meta property="og:title" content="' + h1 + '">'), 'e o título das redes é o h1');
    assert.doesNotMatch(html, /og:image/, 'a imagem da montra ainda fala da Declaração: não se usa aqui');
    assert.doesNotMatch(html + previa, /na hora de/i, 'nada do português do Brasil');
  });

  /* O caminho no topo (Início › Guias › o guia, desde que há mais guias,
     2026-12-02) e o «Voltar ao início» no fim da leitura levam à montra: «/»
     na raiz, «/montra» fora dela, onde a raiz é a app. A página atual
     marca-se com aria-current e na tinta da frente (o escuro forçado do
     Samsung Internet mexe nos fundos). */
  test('o caminho no topo e o «Voltar ao início» levam à montra de cada sítio', () => {
    for (const [h, inicio] of [[html, '/'], [previa, '/montra']]) {
      const caminho = /<nav class="caminho" aria-label="Caminho">([\s\S]*?)<\/nav>/.exec(h);
      assert.ok(caminho, 'o caminho existe');
      assert.ok(h.indexOf('class="caminho"') < h.indexOf('<h1>'), 'no topo, antes do título');
      const itens = caminho[1].match(/<li>[\s\S]*?<\/li>/g);
      assert.equal(itens.length, 3, 'Início › Guias › o guia');
      assert.match(itens[0], new RegExp('<a href="' + inicio + '">Início</a>'), 'o início de ' + inicio);
      assert.match(itens[1], /<span class="separador" aria-hidden="true">›<\/span><a href="\/guias">Guias<\/a>/, 'a lista dos guias');
      assert.match(itens[2], /<span class="separador" aria-hidden="true">›<\/span><span class="atual" aria-current="page">IRS das rendas<\/span>/);
      assert.match(h, new RegExp('<p class="voltar"><a class="btn" href="' + inicio + '"><svg [^>]*aria-hidden="true"[^>]*>[\\s\\S]*?</svg><span>Voltar ao início</span></a></p>'));
      assert.ok(h.indexOf('class="voltar"') > h.indexOf('id="seguranca"'), 'no fim da leitura');
    }
    assert.match(CSS_GUIA, /\.caminho \.atual\{color:var\(--ink\);font-weight:600\}/, 'a página atual pela tinta e pelo peso');
    assert.match(CSS_GUIA, /\.caminho a\{[^}]*min-height:44px/, 'o Início com alvo de dedo: 44 de altura');
    assert.match(CSS_GUIA, /\.caminho a::after\{content:'';position:absolute;top:0;bottom:0;left:-8px;right:-8px\}/,
      'e alargado para os lados, porque a palavra é curta');
  });

  /* O cabeçalho é o da montra: no computador o «Guias», o «Entrar» e o
     «Criar conta» em linha; no telemóvel a marca inteira, o «Criar conta» e
     o ☰, que abre (sem JavaScript, um <details>) o «Guias» e o «Entrar». O
     «IRS» de antes passou a «Guias» com o segundo guia (decisão do
     Martinho, 2026-11-08), e leva à lista: aqui não é a página atual (é na
     /guias, testes/guias.test.js). */
  test('o cabeçalho: em linha no computador, a gaveta no telemóvel, e o «Guias» leva à lista', () => {
    for (const h of [html, previa]) {
      const cab = /<header>[\s\S]*?<\/header>/.exec(h)[0];
      const gaveta = /<details class="gaveta">([\s\S]*?)<\/details>/.exec(cab);
      assert.ok(gaveta, 'a gaveta é um <details> dentro do cabeçalho');
      const emLinha = [...cab.replace(gaveta[0], '').matchAll(/<a class="([^"]*)" href="([^"]*)"[^>]*>([^<]*)<\/a>/g)]
        .map((m) => [m[3], m[2], /\bem-linha\b/.test(m[1])]);
      assert.deepEqual(emLinha, [['Guias', '/guias', true], ['Entrar', 'https://app.rendorium.com', true],
        ['Criar conta', 'https://app.rendorium.com/?criar=1', false]]);
      assert.match(cab, /<a class="btn fantasma em-linha guias" href="\/guias">Guias<\/a>/);
      assert.doesNotMatch(cab, /aria-current|>IRS</, 'nem o «IRS» de antes, nem a página atual, que aqui é o guia');
      assert.match(gaveta[1], /<summary class="gaveta-botao" aria-label="Menu">/, 'o ☰ chama-se «Menu»');
      const ligacoes = [...gaveta[1].matchAll(/<a href="([^"]+)"[^>]*><span>([^<]+)<\/span><svg class="i seguir"/g)].map((m) => [m[2], m[1]]);
      assert.deepEqual(ligacoes, [['Guias', '/guias'], ['Entrar', 'https://app.rendorium.com']]);
      assert.doesNotMatch(gaveta[1], /Criar conta/, 'o «Criar conta» fica sempre à vista');
    }
    assert.match(CSS_GUIA, /@media\(max-width:439px\)\{a\.btn\.em-linha\{display:none\}\}/);
    assert.match(CSS_GUIA, /@media\(min-width:440px\)\{\.gaveta\{display:none\}\}/);
    assert.doesNotMatch(CSS_GUIA, /a\.btn\.entrar\{display:none\}|\.marca span:last-child\{position:absolute/, 'a marca fica inteira');
    assert.match(CSS_GUIA, /a\.btn\[aria-current="page"\]\{color:var\(--accent-text\);text-decoration:underline/, 'a página atual pela frente');
    assert.match(CSS_GUIA, /\.gaveta-painel a\[aria-current="page"\]\{color:var\(--accent-text\)\}/);
    assert.match(CSS_GUIA, /\.gaveta\[open\] \.gaveta-botao\{border-color:var\(--accent\);color:var\(--accent-text\)\}/);
    assert.match(CSS_GUIA, /\.gaveta-botao::-webkit-details-marker\{display:none\}/);
    assert.match(CSS_GUIA, /@keyframes gaveta-desce\{from\{clip-path:inset\(0 0 100% 0\);opacity:0\}\}/);
    assert.match(CSS_GUIA, /@media\(prefers-reduced-motion:reduce\)\{[^\n]*\.gaveta-painel\{animation:none\}/, 'quieta com menos movimento');
  });

  /* Os dados estruturados, só na raiz: o caminho (BreadcrumbList, Início ›
     Guias › o guia) e o artigo (Article), com a data fixa da revisão, para
     os motores mostrarem o guia como o que é. */
  test('os dados estruturados dizem o caminho e o artigo, só na raiz', () => {
    const bloco = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)[1];
    assert.doesNotMatch(bloco, /</, 'nenhum «<» cru dentro do bloco');
    const dados = JSON.parse(bloco);
    assert.equal(dados['@context'], 'https://schema.org');
    const de = (tipo) => dados['@graph'].find((d) => d['@type'] === tipo);
    const url = 'https://rendorium.com' + CAMINHO_GUIA;
    assert.deepEqual(de('BreadcrumbList').itemListElement.map((i) => [i.position, i.name, i.item]),
      [[1, 'Início', 'https://rendorium.com/'], [2, 'Guias', 'https://rendorium.com/guias'], [3, 'IRS das rendas', url]]);
    const a = de('Article');
    assert.equal(a.headline, /<h1>([^<]+)<\/h1>/.exec(html)[1], 'o título do artigo é o h1');
    assert.equal(a.description, /<meta name="description" content="([^"]+)">/.exec(html)[1]);
    assert.equal(a.inLanguage, 'pt-PT');
    assert.equal(a.url, url);
    assert.equal(a.mainEntityOfPage, url);
    assert.equal(a.dateModified, GUIA_REVISTO, 'a data da última verificação');
    assert.equal(a.datePublished, '2026-11-09', 'e a de publicação, que não muda com as revisões');
    assert.deepEqual([a.publisher['@type'], a.publisher.name], ['Organization', 'Rendorium']);
    assert.match(a.publisher.logo.url, /^https:\/\/rendorium\.com\/icon-512\.png$/);
    assert.doesNotMatch(previa, /ld\+json/, 'a pré-visualização não se apresenta como a original');
  });

  /* A pílula do QA (equipa-qa.js:pilulaDasPaginas) entra no dev pelo
     index.js, já pronta: o guia só lhe guarda o sítio, antes do </body>. */
  test('o espaço da pílula do QA: o op.qa entra tal e qual antes do </body>', async () => {
    const qa = '<link rel="stylesheet" href="/paginas/qa.css"><script src="/paginas/qa.js"></script>';
    assert.ok((await paginaGuia({ raiz: false, qa }).text()).endsWith('</footer>\n' + qa + '</body></html>'));
    assert.ok(previa.endsWith('</footer>\n</body></html>'), 'sem op.qa, nada');
  });

  test('a folha usa as letras e o tema da montra, e o hover só com rato', () => {
    const letras = (t) => (t.match(/@font-face\{[^}]*\}/g) || []).join('\n');
    assert.equal(letras(CSS_GUIA), letras(CSS_LANDING));
    assert.match(CSS_GUIA, /@media\(prefers-color-scheme:dark\)\{:root\{/);
    const semPortao = CSS_GUIA.replace(/@media\(hover:hover\) and \(pointer:fine\)\{[\s\S]*?\n\}/g, '');
    assert.doesNotMatch(semPortao, /:hover/, 'nenhum :hover fora do portão');
  });

  test('tem a ligação para saltar ao conteúdo, e o fecho não promete a Declaração', () => {
    assert.match(html, /<a class="saltar" href="#conteudo">/);
    assert.match(html, /<main class="wrap" id="conteudo">/);
    const fecho = /<section class="fecho"[\s\S]*?<\/section>/.exec(html)[0];
    assert.doesNotMatch(fecho, /IRS|Declara|Anexo|calcula/i, 'o fecho fala da app de produção');
    assert.match(fecho, /\?criar=1/);
  });
});
