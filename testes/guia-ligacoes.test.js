// As referências do guia «IRS das rendas» são ligações no próprio texto (KAN-164).
//
// O ticket do Martinho (QA, #457D3B07): «todas as referências devem estar
// inline», com uma ligação para a fonte; a legislação sempre no Diário da
// República. O que aqui se guarda: nenhuma referência fica só em texto, a
// lei liga ao DR, o que é da AT liga à AT, as ligações para fora abrem
// noutra aba sem dar acesso a esta página, e cada uma é das fontes da lista.
// O que conta como referência, e as menções que não o são, estão em
// testes/guia-referencias.js; os endereços abriram-se um a um a 2026-11-26,
// e a lista com o resultado de cada um ficou no registo do KAN-164.
// Desde o KAN-225, o nome de outro guia citado no texto também é uma
// ligação, para esse guia, noutra aba; e desde o KAN-224, o passo de entrar
// num serviço do Portal das Finanças leva à entrada do Portal e diz o caminho.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { paginaGuia, CSS_GUIA } from '../worker/src/guia-vista.js';
import { GUIAS } from '../worker/src/guias/indice.js';
import { referenciasSemLigacao, problemasDasLigacoes, ligacoesParaFora, tipoDaLigacao, DOMINIO_DR, guiasSemLigacao,
  ligacoesParaGuias, DOMINIOS_DOS_SERVICOS } from './guia-referencias.js';

const html = await paginaGuia({ raiz: true }).text();
const noTexto = ligacoesParaFora(html).filter((l) => l.classe === 'ref');

describe('as referências do guia, cada uma com a ligação à fonte', () => {
  test('nenhuma referência fica só em texto', () => {
    assert.deepEqual(referenciasSemLigacao(html), []);
    assert.ok(noTexto.length >= 120, 'as referências do texto são ligações: ' + noTexto.length);
  });

  test('a lei liga ao Diário da República, o da AT à AT, e todas abrem noutra aba', () => {
    assert.deepEqual(problemasDasLigacoes(html), []);
    for (const l of noTexto) assert.ok(tipoDaLigacao(l.texto), 'a ligação diz o que é: «' + l.texto + '»');
    // os artigos dos códigos levam ao documento consolidado no DR, aberto no artigo (o fragmento de texto com o título
    // e a epígrafe, testes/guia-11-27.test.js), e não à AT
    for (const t of ['artigo 8.º, n.º 1, do Código do IRS', 'artigo 45.º-C do Estatuto dos Benefícios Fiscais',
      'artigo 113.º, n.º 1, do Código do IMI', 'artigo 53.º do Código do IVA', 'artigo 60.º, n.os 1 e 4, do Código do Imposto do Selo']) {
      const l = noTexto.find((x) => x.texto === t);
      assert.ok(l, 'em ligação: ' + t);
      assert.match(l.href, /^https:\/\/diariodarepublica\.pt\/dr\/legislacao-consolidada\/[a-z-]+\/\d{4}-\d+#:~:text=[^,&]+-,[^,&]+$/, t);
    }
    // os ofícios-circulados e as informações vinculativas na AT
    for (const t of ['Ofício-Circulado n.º 20256, de 7 de junho de 2023, ponto 4', 'informação vinculativa, processo 615/2016']) {
      assert.match(noTexto.find((x) => x.texto === t).href, /^https:\/\/info\.portaldasfinancas\.gov\.pt\//, t);
    }
  });

  test('o texto de cada ligação é a referência, nunca «aqui»', () => {
    for (const l of noTexto) assert.doesNotMatch(l.texto, /^(?:aqui|ver|link|ligação)$/i, l.texto);
    assert.ok(noTexto.filter((l) => new URL(l.href).host === DOMINIO_DR).length > noTexto.length / 2, 'a maior parte é lei');
  });

  test('cada ligação do texto é uma das fontes da lista do fim', () => {
    const lista = new Set([.../<ul class="fontes">([\s\S]*?)<\/ul>/.exec(html)[1].matchAll(/href="([^"]+)"/g)].map((m) => m[1]));
    for (const l of noTexto) assert.ok(lista.has(l.href), 'fora da lista de fontes: ' + l.href);
    // e a lista não tem nenhuma que o texto não use, salvo a página de apoio e o fundo de reserva (só da parte 4)
    const usados = new Set(ligacoesParaFora(html).filter((l) => l.classe !== '').map((l) => l.href));
    const soNaLista = [...lista].filter((u) => !usados.has(u));
    assert.deepEqual(soNaLista.map((u) => u.replace(/^.*\//, '')), ['default.aspx', 'PIV_27168.pdf']);
  });

  test('as ligações do texto têm o seu estilo, e o hover só com rato', () => {
    assert.match(CSS_GUIA, /\.ref\{text-decoration-thickness:1px;text-underline-offset:2px\}/);
    assert.match(CSS_GUIA, /@media\(hover:hover\) and \(pointer:fine\)\{[^@]*a\.ref:hover\{text-decoration-thickness:2px\}/);
  });

  /* O teste tem de falhar sem as ligações: tirada uma, o detetor apanha-a;
     uma lei a ligar à AT, ou uma ligação sem a nova aba, também. */
  test('o detetor apanha uma referência sem ligação, uma lei fora do DR e uma ligação sem o padrão', () => {
    const a = /<a class="ref" href="[^"]*diariodarepublica[^"]*"[^>]*>([^<]*)<\/a>/.exec(html);
    const semLigacao = referenciasSemLigacao(html.replace(a[0], a[1]));
    assert.equal(semLigacao.length >= 1, true, 'sem a ligação, a referência aparece');
    assert.match(semLigacao[0].contexto, new RegExp(a[1].replace(/[.()]/g, '\\$&').slice(0, 20)));
    const naAT = a[0].replace(/href="[^"]*"/, 'href="https://info.portaldasfinancas.gov.pt/x.aspx"');
    assert.match(problemasDasLigacoes(html.replace(a[0], naAT)).join('\n'), /legislação fora do Diário da República/);
    assert.match(problemasDasLigacoes(html.replace(a[0], a[0].replace(' target="_blank"', ''))).join('\n'), /sem o padrão/);
    // e sem nenhuma ligação no texto, falha por todo o lado
    const nua = html.replace(/<a class="ref"[^>]*>([^<]*)<\/a>/g, '$1');
    assert.ok(referenciasSemLigacao(nua).length >= 100, 'sem as ligações, mais de cem referências soltas');
  });
});

/* As mesmas regras em todos os guias do registo (worker/src/guias/indice.js),
   os de 2026-12-02 incluídos: nenhuma referência só em texto (uma carta para
   copiar, a minuta, cita a lei como uma carta, e fica de fora), cada ligação
   para uma fonte oficial no sítio dela (a lei no DR, a AT na AT, o INE no
   INE, o IHRU no Portal da Habitação, uma proposta de lei no Parlamento),
   noutra aba, e cada uma das fontes do próprio guia, que estão todas na
   lista do fim. Sem contagens: o texto dos guias novos é dos guias. */
describe('as ligações de todos os guias seguem as mesmas regras', () => {
  for (const guia of GUIAS) {
    test(guia.slug, async () => {
      const h = await paginaGuia({ raiz: true, guia, guias: GUIAS }).text();
      assert.deepEqual(referenciasSemLigacao(h), [], 'referências sem ligação');
      // KAN-225: cada nome de outro guia citado é uma ligação para ele, que o registo tem, noutra aba
      assert.deepEqual(guiasSemLigacao(h, GUIAS, guia.slug), [], 'nomes de guias sem a ligação para o guia');
      for (const l of ligacoesParaGuias(h)) {
        const alvo = GUIAS.find((g) => g.slug === l.slug);
        assert.ok(alvo, 'um guia do registo: ' + l.slug);
        assert.ok([alvo.nomeCurto, alvo.h1].includes(l.texto), 'o texto é o nome do guia: «' + l.texto + '» → ' + l.slug);
        assert.deepEqual([l.target, l.rel], ['_blank', 'noopener'], 'noutra aba: ' + l.slug);
      }
      assert.deepEqual(problemasDasLigacoes(h), [], 'ligações fora do sítio ou sem o padrão');
      const lista = new Set([.../<ul class="fontes">([\s\S]*?)<\/ul>/.exec(h)[1].matchAll(/href="([^"]+)"/g)].map((m) => m[1]));
      assert.equal(lista.size, guia.fontes.length, 'a lista do fim tem as fontes do guia, sem repetidas');
      for (const l of ligacoesParaFora(h)) assert.ok(lista.has(l.href.replace(/&/g, '&amp;')) || lista.has(l.href), 'fora da lista de fontes: ' + l.href);
    });
  }

  test('controlo: as fontes oficiais novas têm o sítio delas', () => {
    assert.equal(tipoDaLigacao('Proposta de Lei n.º 37/XVII'), 'parlamento', 'uma proposta de lei não é do DR');
    assert.equal(tipoDaLigacao('INE'), 'ine');
    assert.equal(tipoDaLigacao('IHRU'), 'ihru');
    assert.equal(tipoDaLigacao('Aviso n.º 21357/2026'), 'dr', 'um aviso publicado é do DR');
    const ligacao = (href, texto) => '<main><a class="ref" href="' + href + '" target="_blank" rel="noopener noreferrer">' + texto + '</a></main>';
    assert.deepEqual(problemasDasLigacoes(ligacao('https://www.ine.pt/x', 'INE')), []);
    assert.deepEqual(problemasDasLigacoes(ligacao('https://app.parlamento.pt/x', 'Proposta de Lei n.º 37/XVII')), []);
    assert.match(problemasDasLigacoes(ligacao('https://diariodarepublica.pt/x', 'INE')).join('\n'), /do INE fora do INE/);
    assert.match(problemasDasLigacoes(ligacao('https://www.idealista.pt/x', 'artigo 24.º do NRAU')).join('\n'), /fora das fontes oficiais/);
    // a carta para copiar fica de fora; o resto da página não
    const carta = '<main><div class="minuta-carta"><p>nos termos do artigo 24.º</p></div><p>o artigo 24.º</p></main>';
    assert.equal(referenciasSemLigacao(carta).length, 1, 'só a referência fora da carta');
  });

  /* KAN-224: o passo de entrar num serviço do Portal das Finanças leva à
     entrada do Portal (o «Iniciar Sessão», que pede a entrada e abre a área
     pessoal), noutra aba, e diz o caminho no menu (com «›») e o que escrever
     na pesquisa do Portal. As ligações diretas aos serviços davam uma página
     de erro depois da entrada; nenhum guia as tem. */
  test('o passo de entrar num serviço do Portal leva à entrada do Portal, e diz o caminho no menu', async () => {
    const ENTRADA = 'https://sitfiscal.portaldasfinancas.gov.pt/geral/dashboard';
    const ESPERADOS = {
      'recibos-de-renda': [2, ['Arrendamento › Recibos de Renda › Emitir Recibo de Renda', '«emitir recibo de renda» na pesquisa do Portal',
        'Modelo 44 › Preencher Declaração', '«modelo 44» na pesquisa do Portal']],
      'comunicar-o-contrato': [3, ['Arrendamento › Contratos › Comunicar Inicio', '«comunicar contrato» na pesquisa do Portal',
        'Arrendamento › Contratos › Comunicar Alteração', 'Arrendamento › Contratos › Comunicar Cessação', 'Arrendamento › Contratos › Consultar Contratos']],
      'atualizar-a-renda': [1, ['Arrendamento › Contratos › Comunicar Alteração']],
      'imi-e-aimi': [2, ['Adicional ao IMI › Entregar opção casados ou em união de facto', 'Adicional ao IMI › Entregar declaração herança indivisa',
        'Adicional ao IMI › Entregar confirmação herdeiros']],
    };
    for (const [slug, [quantas, caminhos]] of Object.entries(ESPERADOS)) {
      const h = await paginaGuia({ raiz: true, guia: GUIAS.find((g) => g.slug === slug), guias: GUIAS }).text();
      const doPortal = ligacoesParaFora(h).filter((l) => l.classe === 'ref' && tipoDaLigacao(l.texto) === 'portal');
      assert.deepEqual(doPortal.map((l) => [l.texto, l.href]), Array(quantas).fill(['Portal das Finanças', ENTRADA]),
        slug + ': as ligações do texto ao Portal vão à entrada');
      for (const l of doPortal) assert.deepEqual([l.target, l.rel], ['_blank', 'noopener noreferrer'], slug + ': ' + l.texto);
      const texto = h.replace(/<[^>]+>/g, '').replace(/&laquo;/g, '«').replace(/&raquo;/g, '»');
      for (const c of caminhos) assert.ok(texto.includes(c), slug + ': o caminho «' + c + '»');
      assert.ok(/Portal das Finanças, a entrada/.test(texto), slug + ': a entrada na lista das fontes');
      assert.deepEqual(problemasDasLigacoes(h), [], slug);
    }
    // nenhum guia liga a um serviço do Portal, nem no texto nem nas fontes
    for (const guia of [null, ...GUIAS]) {
      const h = await paginaGuia({ raiz: true, ...(guia ? { guia, guias: GUIAS } : {}) }).text();
      const aosServicos = ligacoesParaFora(h).filter((l) => DOMINIOS_DOS_SERVICOS.includes(new URL(l.href).host) || tipoDaLigacao(l.texto) === 'servico');
      assert.deepEqual(aosServicos.map((l) => l.href), [], (guia ? guia.slug : 'IRS das rendas') + ': sem ligações aos serviços');
    }
    // controlo: a entrada fora do sítio dela, um serviço ligado, ou uma página de apoio da AT com o nome de um serviço, falha
    const ligacao = (href, texto) => '<main><a class="ref" href="' + href + '" target="_blank" rel="noopener noreferrer">' + texto + '</a></main>';
    assert.deepEqual(problemasDasLigacoes(ligacao(ENTRADA, 'Portal das Finanças')), []);
    assert.match(problemasDasLigacoes(ligacao('https://www.portaldasfinancas.gov.pt/', 'Portal das Finanças')).join('\n'), /fora da entrada do Portal/);
    assert.match(problemasDasLigacoes(ligacao('https://imoveis.portaldasfinancas.gov.pt/arrendamento/criarContrato', 'Contratos › Comunicar Inicio')).join('\n'),
      /fora das fontes oficiais[^]*serviço do Portal das Finanças ligado/);
    assert.match(problemasDasLigacoes(ligacao('https://info.portaldasfinancas.gov.pt/x', 'Comunicar Cessação')).join('\n'), /serviço do Portal das Finanças ligado/);
    assert.match(problemasDasLigacoes(ligacao(ENTRADA, 'Arrendamento › Contratos › Comunicar Inicio')).join('\n'), /serviço do Portal das Finanças ligado/);
  });

  test('controlo: o detetor apanha o nome de um guia sem a ligação, e não o próprio guia', async () => {
    const h = await paginaGuia({ raiz: true, guia: GUIAS.find((g) => g.slug === 'recibos-de-renda'), guias: GUIAS }).text();
    const a = /<a class="ref" href="\/guias\/renda-moderada-e-rsaa"[^>]*>([^<]*)<\/a>/.exec(h);
    assert.ok(a, 'a ligação ao guia das rendas moderadas');
    const solto = guiasSemLigacao(h.replace(a[0], a[1]), GUIAS, 'recibos-de-renda');
    assert.deepEqual(solto.map((x) => x.nome), ['Renda moderada e RSAA'], 'sem a ligação, o nome aparece');
    assert.deepEqual(guiasSemLigacao('<main><p>O guia «Recibos de renda».</p></main>', GUIAS, 'recibos-de-renda'), [], 'o próprio guia');
    assert.equal(guiasSemLigacao('<main><p>O guia «IRS das rendas: como declarar e o que podes deduzir».</p></main>', GUIAS, 'x').length, 1,
      'o título inteiro também conta');
    assert.equal(ligacoesParaGuias(h).length, 1, 'e a ligação conta como ligação para um guia, e não para fora');
    assert.equal(ligacoesParaFora(h).filter((l) => l.href.includes('/guias/')).length, 0);
  });
});
