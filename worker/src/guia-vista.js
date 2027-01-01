/* O guia «Declarar as rendas», em público.
   ---------------------------------------
   Um senhorio que pesquisa como declarar as rendas no IRS chega aqui, e o
   guia acompanha-o do princípio ao fim (ticket a89a5fcb, 2026-11-09): 1. se
   tem de declarar, 2. onde, 3. como preenche o Anexo F, 4. o que pode
   deduzir — e as fontes oficiais no fim. É informação, não uma função da
   app; a Declaração (em produção desde 2026-11-12) abre-o no botão «Guia»,
   e por isso a nota do fim leva o aviso dela, à letra (IRS_AVISO_GUIA).

   A 2026-11-17 (auditoria ao IRS, KAN-126) o guia corrigiu-se onde a
   auditoria o achou errado ou curto, cada frase nova com a fonte aberta
   nesse dia: a caução (D03), o seguro de renda (D07), as letras A e B do
   rosto (D30), os limites do n.º 23 desde a Portaria 454/2026/1 (D78), as
   rendas isentas e os outros quadros (D79), o Modelo 44 só para os
   dispensados do recibo eletrónico (D80), o prazo das substituições do 8B
   (D84), o quadro 4.4 (D106) e o limite das rendas moderadas como o
   Decreto-Lei n.º 97/2026 o escreve (D109). O Martinho verifica-as antes de
   promover, como as de 2026-11-09. No mesmo dia, a ronda 2 da auditoria
   (KAN-128): o que não vai ao Anexo F (a categoria B nos seus dois casos,
   D134; os imóveis fora de Portugal, D133, também na ficha «Para quem»; sem
   alojamento local, que a app não trata, por decisão do Martinho), a renda que se declara quando não chega inteira
   (D112, D113), os 5 % da reabilitação e os quadros 4.3, 6A, 6B e 6C (D118)
   e a caderneta atual depois da reposição das freguesias (D137).
   A 2026-11-23 (segunda auditoria de raiz, ronda 2 das correções) o guia
   passou a dizer o que a Declaração faz: o recibo eletrónico salvo nas rendas
   de um arrendamento rural e nas da categoria B (N029, N093), o IMI e o selo
   fora do período arrendado (N094), o regime de 2019 e o n.º 24 nos contratos
   longos (N095), o quadro 10 dos programas de arrendamento (N155), os
   benefícios fiscais e as dívidas (N151), a cozinha e a casa de banho «a
   confirmar» (N045) e os gastos de antes do contrato, que na dúvida não se
   abatem (N046, decisão D9 b do Martinho). O Martinho verifica-as antes de
   promover.

   A parte 4 (a regra geral, o que podes, o que não podes, o que pede
   cuidado, os documentos) e os quatro pontos do Anexo F na parte 3 são o
   texto que o Martinho verificou a 2026-11-08 contra o artigo 41.º do Código
   do IRS e as informações vinculativas da AT, palavra a palavra. As partes
   1 a 3 escreveram-se a 2026-11-09 só a partir de fontes oficiais abertas
   (o Código do IRS e o EBF na AT, as instruções do Anexo F, a Portaria
   104/2026/1, o folheto das senhas, o Diário da República), cada frase com a
   sua fonte em FONTES; o Martinho verifica-as antes de promover. A
   2026-11-09 (tickets de QA 75c3536b e 33db56fc) a parte 3 recebeu o que a
   Declaração da app dizia e o guia não dizia — os quadros 8, 9 e 10, o
   resultado negativo, os quatro anos dos documentos, o que mudou em 2025 —,
   também só de fontes oficiais abertas nesse dia; e o botão da parte 2 passou
   a levar à entrega do IRS (ticket 720b5908). Escrito por tu, como o resto da
   casa. Nenhuma regra fiscal se acrescenta aqui sem passar por ele.

   A página é da família dos documentos legais (legal-vista.js): o cabeçalho
   de vidro, a leitura num cartão a 820 px, as duas letras auto-alojadas. Não
   leva JavaScript nenhum: o conteúdo vive como dados (GUIA) e o HTML sai
   deles no servidor. O que se pode deduzir leva um visto, o que não se pode
   leva uma cruz — formas diferentes, e não só cores, porque o Samsung
   Internet escurece à força e pode trocar a cor de fundo.

   Desde 2026-11-08 o guia é a porta do IRS na pesquisa (decisão do
   Martinho): o título, a descrição e o h1 dizem IRS, e na raiz vão os dados
   estruturados (o caminho e o artigo). A montra leva até ele pelo cartão e
   pelo rodapé; daqui volta-se a ela pelo caminho no topo e pelo «Voltar ao
   início».

   Desde 2026-12-02 (scope guias-rendas, KAN-195 e KAN-196) há mais guias, e
   este módulo desenha-os todos (paginaGuia) a partir dos dados de cada um,
   no formato do GUIA_IRS: o do IRS vive aqui, os outros em
   worker/src/guias/<slug>.js, e o registo, pela ordem, em
   worker/src/guias/indice.js. Como decidido a 2026-11-08, com o segundo
   guia o «IRS» do cabeçalho passou a «Guias» e nasceu a página /guias
   (paginaGuias), e o caminho de cada guia passou a Início › Guias › o nome
   curto. Os guias novos trazem quatro blocos: a tabela (`tabela`, que no
   telemóvel passa a cartões), a calculadora (`calculadora`, um formulário
   GET que o servidor lê e calcula, sem JavaScript), a carta para copiar
   (`minuta`) e o cartão da app (`app`). O corpo do guia do IRS saiu igual,
   byte a byte (.unlazy/guias-rendas/base-guia-irs.json).

   Desde 2026-12-03 (KAN-213) um guia pode ter dois campos para os motores de
   busca e os modelos de linguagem o citarem: a `resposta` curta, duas ou três
   frases com o número, a regra e a fonte, desenhada logo por baixo do h1
   (respostaCurta), e de 4 a 8 `perguntas` frequentes ({p, r}), numa parte
   própria antes das fontes (partesDaPagina), cada uma num <details> que abre
   sem JavaScript, e no FAQPage dos dados estruturados, só na raiz, com o
   texto sem as marcas das ligações (textoParaOsMotores). Os dois campos podem
   faltar; quando estão, conferem-se antes de desenhar (conferirPerguntas).
   No mesmo dia, o guia do IRS ganhou as dele e as respostas do KAN-205 (a
   coluna do 1,02, a conservação e manutenção, a caução, os não residentes),
   e duas correções: o Decreto-Lei n.º 68/2019 revogado a 1 de setembro de
   2026, e as rendas isentas que, ao englobar, contam para a taxa dos outros
   rendimentos. O Martinho verifica as regras novas antes de promover.

   Ainda a 2026-12-03 (KAN-205), a resposta de uma pergunta frequente pode
   ser uma lista de blocos em vez de um texto: parágrafos ({p}) e listas de
   factos ({info: […]}), os mesmos blocos das partes, para uma resposta que
   enumera (os casos, as condições, os exemplos, as colunas 01 e 02) se ler
   como uma lista a sério. No FAQPage vai o mesmo texto, corrido
   (textoDaResposta). */

import { CSP_ESTRITA } from './lib/http.js';
import { guiasEmDestaque, indiceDaPesquisa, procurar, temasDosGuias, mesEmLisboa, normalizar, ORDENS } from './guias/pesquisa.js';

const APP = 'https://app.rendorium.com';
const SITIO = 'https://rendorium.com';
// a página com a lista dos guias (paginaGuias), a do «Guias» do cabeçalho da montra e dos guias
export const CAMINHO_GUIAS = '/guias';
// o endereço do guia, o mesmo em todos os hosts (index.js) e no rodapé da montra
export const CAMINHO_GUIA = '/guias/declarar-rendas';
// a última verificação do texto contra as fontes: a data de modificação do Article e
// do mapa do sítio (a ficha da página escreve-a por extenso, «Verificado a», pela
// dataPorExtenso: as duas mudam juntas)
export const GUIA_REVISTO = '2026-12-03';
// o dia em que o guia saiu, a data de publicação do Article (não muda com as revisões)
const GUIA_PUBLICADO = '2026-11-09';

/* O aviso da Declaração, à letra (web/app/irs.js:IRS_AVISO, decisão do
   Martinho de 2026-11-13: «igual em todos os sítios», o guia incluído). O
   guia é do worker e não pode ler o irs.js, que é um script do browser: o
   texto copia-se, e o testes/irs-guia-textos.test.js confere que é igual. */
export const IRS_AVISO_GUIA = 'A app resume; quem declara és tu, no Portal das Finanças. Confirma cada valor antes ' +
  'de entregar: o imposto aqui é uma estimativa.';

const MESES_POR_EXTENSO = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro',
  'outubro', 'novembro', 'dezembro'];

/* Uma data AAAA-MM-DD por extenso, como se escreve em Portugal.
   Recebe: iso — a data. Devolve: o texto, ex.: «17 de novembro de 2026». */
export function dataPorExtenso(iso) {
  const [a, m, d] = String(iso).split('-').map(Number);
  return d + ' de ' + MESES_POR_EXTENSO[m - 1] + ' de ' + a;
}

/* O que os motores de busca e as redes mostram (≤ 60 e ≤ 160 caracteres),
   com os termos de quem pesquisa: IRS, rendas, declarar, Anexo F, deduzir.
   O título é o h1 (decisão do Martinho, 2026-11-09), sem o « — Rendorium»,
   que o passava dos 60. O h1 é também o título do cartão da montra
   (landing.js, que o importa) e da secção dele no rasto (equipa-guiao.js);
   o nome curto é o do caminho e do rasto. Era «Guia do IRS das rendas» até
   2026-12-02: no caminho de agora (Início › Guias › …) o «Guia» repetia-se, e
   os outros guias também não o levam. */
export const H1 = 'IRS das rendas: como declarar e o que podes deduzir';
const DESCRICAO = 'Vê se tens de declarar as rendas no IRS, como preencher o Anexo F e o que podes deduzir: ' +
  'IMI, condomínio, obras, seguro de renda e os documentos a guardar.';
const NOME_CURTO = 'IRS das rendas';

// os ícones de traço da casa (grelha de 24, traço 1.8), como os da montra
const VISTO = 'M5 12.5l4.5 4.5L19 7';
const CRUZ = 'M6.5 6.5l11 11M17.5 6.5l-11 11';
const AVISO = 'M12 8v5M12 16.5v.5M10.3 3.8L2.6 17.5A2 2 0 0 0 4.3 20.5h15.4a2 2 0 0 0 1.7-3L13.7 3.8a2 2 0 0 0-3.4 0z';
const ESCUDO = 'M12 3l7 3v5.5c0 4.3-2.9 8-7 9.5-4.1-1.5-7-5.2-7-9.5V6z';
const VOLTAR = 'M19 12H5M11 6l-6 6 6 6';
// a seta de voltar ao topo (KAN-217): o mesmo desenho do «Topo» da app
// (index.html:#toTop), a 20 px e com traço 2 (CSS_GUIA, .topo-seta .i)
const SUBIR = 'M12 19V5M5 12l7-7 7 7';
// a folha com as linhas de texto, a dos cartões da lista dos guias (a mesma do cartão do guia na montra)
const DOCUMENTO = 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6';
// a gaveta do cabeçalho (a mesma da montra, landing.js:gavetaDoCabecalho): as riscas e o chevron
const MENU = 'M4 7h16M4 12h16M4 17h16';
const SEGUIR = 'M9 6l6 6-6 6';
// a lupa da pesquisa dos guias (KAN-254): o aro e o cabo, no mesmo traço
const LUPA = 'M10.5 4a6.5 6.5 0 1 1 0 13a6.5 6.5 0 0 1 0-13zM15.5 15.5L20 20';
// a página com todos os guias e a pesquisa por GET (paginaTodosOsGuias), para onde vai cada pesquisa
export const CAMINHO_TODOS = '/guias/todos';
// o exemplo do campo da pesquisa: um imposto, uma palavra do contrato e uma data (procura-se por todos)
const PESQUISA_EXEMPLO = 'Ex: IMI, fiador, dezembro 2026';

/* A marca: o quadrado cobalto com a casa branca do cabeçalho da app (o
   mesmo desenho do index.html, na .brand .marca, e da landing.js:marca),
   e não outra marca só das páginas públicas (KAN-226). O tamanho vem do
   CSS de cada sítio (.mark); a casa ocupa 60 % do quadrado, como na app.
   Devolve: o HTML do <span class="mark">, escondido dos leitores de ecrã. */
function marca() {
  return '<span class="mark" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false">' +
    '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9.5 21v-5h5v5"/></svg></span>';
}
// o copiar da carta (KAN-212): a folha da frente e a de trás, a espreitar por cima e à esquerda
const COPIAR = 'M11 9h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2zM15 9V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h4';
// o chevron de cada pergunta frequente (KAN-213): para baixo fechada, para cima aberta (roda no CSS)
const ABRIR = 'M6 9l6 6 6-6';

// a parte das perguntas frequentes (KAN-213), que a página junta antes das fontes: a chave e o título
export const PERGUNTAS_ID = 'perguntas';
const PERGUNTAS_TITULO = 'Perguntas frequentes';
// quantas perguntas um guia pode ter (o contrato em .unlazy/guias-rendas/PLAN.md)
export const PERGUNTAS_MIN = 4;
export const PERGUNTAS_MAX = 8;

/* As fontes oficiais, pela ordem do guia, cada uma com a chave (`id`) por
   que o texto, os blocos `fonte` e o `ir` a citam, e o endereço confirmado a
   abrir — uma ligação errada num guia fiscal é pior do que nenhuma.

   Desde 2026-11-26 (KAN-164, ticket de QA 457D3B07: «todas as referências
   devem estar inline… se for legislação, deve ser sempre no Diário da
   República») cada referência do texto é uma ligação para a fonte, escrita
   {o que se lê|chave} (comLigacoes). A legislação liga ao Diário da
   República: a versão consolidada quando existe, senão o diploma
   publicado. Os códigos, que antes ligavam às páginas da AT, ligam agora ao
   DR. O que é da AT (os ofícios-circulados, as informações vinculativas, as
   instruções dos anexos, o folheto, a tabela das freguesias, a entrega)
   continua na AT.

   Um artigo abre o documento, no artigo (noArtigo), e não a página do
   artigo: no telemóvel, essa página só mostra se ele está em vigor (KAN-164
   reaberto, 2026-11-27: «Devo poder ler o artigo (no documento)»). O
   documento consolidado é sempre a versão em vigor, por isso o endereço não
   envelhece. O artigo 71.º do EBF abre na redação em vigor, com o n.º 7
   revogado pela Lei n.º 56/2023 (o DR não tem a de antes). Os 75 endereços
   abriram-se um a um a 2026-11-27 com um toque na ligação, num telemóvel
   (os do DR à espera do texto, com o artigo, a epígrafe e uma frase dele
   no documento): .unlazy/kanban-11-27/guia/ligacoes.md.

   As das partes 1 a 3 abriram-se a 2026-11-09: as páginas do Código do IRS
   e do EBF na AT pelo texto em vigor; os PDF da AT (as instruções do Anexo
   F, «modelo em vigor a partir de janeiro de 2025»; a Portaria 104/2026/1,
   arts. 1.º e 2.º; o folheto das senhas) lidos por inteiro; a entrega do
   IRS no Portal das Finanças pelo endereço, que leva à autenticação; as do
   Diário da República (a app deles só mostra o texto com JavaScript) no
   headless, com o diploma e o artigo
   citados à vista (.unlazy/qa-ronda8/guia-fontes-dr.mjs). O que se cita de
   cada uma:
   - cirs8: n.º 1, as rendas são rendimentos da categoria F, salvo a opção
     pela categoria B;
   - cirs57: n.º 1, a declaração anual, relativa aos rendimentos do ano
     anterior;
   - cirs60: n.º 1, de 1 de abril a 30 de junho;
   - cirs22: n.º 3 b), as rendas do art. 72.º não se englobam, salvo opção;
     n.º 5, quem opta engloba todos os rendimentos da mesma categoria;
   - cirs72: n.º 1 e) 28 %; n.º 2 25 % no habitacional; n.os 3 a 5 as
     reduções da habitação permanente; n.º 13 a opção pelo englobamento;
     n.º 20 a perda das reduções; n.º 23 sem reduções acima do limite;
   - ebf45c: n.º 1, 10 % nos contratos só para habitação com renda até aos
     limites do DL 97/2026, rendimentos até 31 de dezembro de 2029, salvo
     taxa mais favorável;
   - dl97: art. 2.º n.º 2 a), o limite é 2,5 vezes a retribuição mínima
     mensal de 2026; art. 18.º n.º 2, o 45.º-C produz efeitos desde 1 de
     janeiro de 2026;
   - dl139: art. 3.º, a retribuição mínima mensal de 2026 é 920 € (art. 2.º:
     no continente);
   - portaria104 (e portaria104a2, no artigo): art. 2.º n.º 1, a declaração Modelo 3 e os anexos entregam-se por
     transmissão eletrónica de dados; art. 1.º n.º 3 a), o Anexo F e as
     instruções da Portaria 72-B/2025/1 mantêm-se em vigor;
   - entrega: a entrega do IRS no Portal das Finanças (ticket 720b5908; a
     2026-11-09 respondia 302 para a autenticação do Modelo 3, acesso.gov.pt
     com partID=M3SV) — antes o botão levava à página inicial do Portal;
   - senhas: os meios de entrar no Portal (NIF e senha, ou Autenticação.gov
     com o Cartão de Cidadão ou a Chave Móvel Digital) e o registo;
   - anexoF: quem apresenta o anexo, uma linha por prédio e por fração, o
     número do contrato, a identificação matricial, o titular (B só na
     tributação conjunta), as rendas e a natureza (06 e 07), as retenções,
     o inquilino, os gastos, as obras dos 24 meses, os quadros 4.1, 4.2,
     4.2A e 6G, os quadros 8A e 8B (rendas de anos anteriores, incluídas
     nos 4.1 e 4.2), 9 (o AIMI, os prédios e os campos 9101 e 9102) e 10
     (os contratos com redução que cessaram, com a data e o motivo), e a
     comunicação da Portaria 110/2019 até 15 de fevereiro.
   As que entraram a 2026-11-09 com a parte 3 (tickets 75c3536b e 33db56fc),
   abertas nesse dia, as páginas da AT pelo texto em vigor e os PDF lidos:
   - cirs74: n.º 1, as rendas de anos anteriores englobadas dividem-se pelos
     anos a que respeitam; n.º 3, em alternativa, declarações de
     substituição até ao quinto ano anterior ao do pagamento;
   - cirs78: n.º 1 l), o AIMI deduz-se à coleta, nos termos do 135.º-I CIMI;
   - cimi135i: n.º 1, o AIMI é dedutível à coleta do IRS de quem tem rendas
     dos prédios sobre que incidiu, até a um limite (alíneas a) e b));
   - cirs55: n.º 1 b), o resultado negativo da categoria F reporta-se aos
     seis anos seguintes; n.º 8, perde-se se os prédios não derem rendas em
     36 meses dos cinco anos seguintes;
   - cirs128: n.os 1 a 3, 15 dias (25 com dificuldade) para apresentar os
     documentos que a AT pedir, durante os quatro anos seguintes;
   - cirs101b: n.º 1 a), a dispensa de retenção abaixo do limite do 53.º do
     CIVA; n.º 1 d), sem retenção abaixo de 25 € por retenção, na redação
     do DL 49/2025, em vigor desde 1 de julho de 2025 (a redação até junho
     de 2025 só dispensava a categoria E, abaixo de 5 €); n.os 2 e 3, a
     menção no recibo e quando não se pode usar;
   - civa53: n.º 1, o limite de 15 000 € (já era 15 000 € na redação da
     Lei 24-D/2022: em 2025 não subiu);
   - cirs115: n.º 5 b), a declaração anual das rendas até ao fim de
     fevereiro, na redação do DL 49/2025, desde 1 de julho de 2025 (a
     redação até junho de 2025 dizia janeiro);
   - cis60: n.º 1, o senhorio comunica o contrato à AT; n.º 4, se não o
     fizer, o inquilino pode fazê-lo;
   - portaria106: arts. 2.º e 3.º, a comunicação do inquilino, facultativa,
     com efeitos desde 1 de agosto de 2025.
   As que entraram a 2026-11-17 (auditoria ao IRS, KAN-126), abertas nesse
   dia: as páginas da AT pelo texto em vigor e os PDF da AT lidos por
   inteiro (pdftotext), com o que se cita de cada uma:
   - portaria454 (e portaria454a7, no art. 7.º): a Portaria 454/2026/1, de 13 de outubro (DR n.º 198/2026),
     fixa os limites máximos de renda do RSAA por tipologia e concelho; art.
     6.º b), revoga a Portaria 176/2019, com efeitos a 1 de setembro de 2026
     (art. 7.º n.º 2); art. 7.º n.º 3, entre 1 de setembro de 2026 e a
     entrada em vigor (14 de outubro) valem os valores da Portaria 176/2019;
     com ela, o dl97 (lido no PDF da AT, decreto-lei-97-2026.pdf): art. 14.º
     b), desde 1 de setembro de 2026 as referências aos limites da Portaria
     176/2019 são aos do art. 4.º do anexo III (o RSAA); anexo III, art. 6.º
     n.os 1 e 3, a isenção do RSAA e a submissão ao IHRU até 15 de janeiro
     do ano seguinte ao da celebração; art. 15.º n.º 2, os contratos do
     Programa de Arrendamento Acessível em vigor mantêm os efeitos fiscais;
     art. 2.º n.º 2 a), o limite das rendas moderadas, à letra;
   - dl68: art. 20.º n.º 1, a isenção das rendas do Programa de
     Arrendamento Acessível;
   - ebf71a: n.os 3 a 6, a isenção das rendas dos programas municipais de
     arrendamento a custos acessíveis e de alojamento estudantil, pelo tempo
     do contrato, que depende de reconhecimento (n.º 6);
   - ebf74a: n.os 1 e 2, a isenção das rendas do alojamento local passado a
     arrendamento para habitação permanente (registado e afeto até
     2022-12-31, contrato celebrado e inscrito no Portal até 2024-12-31),
     até às rendas de 2029;
   - ebf46a: n.º 1, a isenção, pelo tempo do contrato, das rendas dos
     contratos para habitação anteriores ao RAU (DL 321-B/90) e sujeitos aos
     arts. 35.º ou 36.º do NRAU;
   - cirs59: n.º 2 a), na tributação conjunta uma declaração com a
     totalidade dos rendimentos do agregado;
   - oc20256: o Ofício-Circulado 20256, de 2023-06-07, ponto 4 (a caução é
     renda no ano em que se recebe) e ponto 6 (a devolução pode ser gasto
     do Anexo F do ano em que se devolve);
   - portaria98a: art. 5.º n.º 1, o recibo de renda eletrónico é
     obrigatório, «ainda que a título de caução»; n.os 2 e 3, quem está
     dispensado; art. 8.º n.º 1, a declaração anual (Modelo 44) é de quem
     está dispensado (n.º 2 e n.º 3 b)) e não optou pelo recibo;
   - e, já na lista, o cirs74 (n.os 7 e 8: a opção pelo 8B faz-se na
     declaração do ano do pagamento, e as substituições entregam-se no prazo
     do art. 60.º n.º 2, contado do fim do prazo do n.º 1), o cirs60 (n.º 2,
     30 dias) e o anexoF (quadros 4.2C, 4.4, 5, 6D, 6F e 6H; a coluna
     Titular, A e B como no rosto; os gastos «a seguros de renda»).
   As da ronda 2 (KAN-128), abertas a 2026-11-17, as páginas da AT pelo
   texto em vigor e os PDF da AT lidos (pdftotext):
   - cirs3: n.º 2 a), os rendimentos prediais imputáveis a atividades
     empresariais e profissionais são categoria B;
   - cirs4: n.º 1 n), o arrendamento com opção pela categoria B; n.º 5, a
     opção na declaração de início ou de alterações;
   - anexoB: «modelo em vigor a partir de janeiro de 2026»; o campo 410 do
     quadro 4A (os dois casos da categoria B);
   - cirs15: n.º 1, os residentes pagam IRS sobre os rendimentos obtidos
     fora do território;
   - anexoJ: «modelo em vigor a partir de janeiro de 2026»; quadro 7A, o
     código F01, o país onde se situa o imóvel (tabela X), o rendimento
     líquido dos gastos do período arrendado e o imposto pago no estrangeiro;
   - cirs81: n.º 1, o crédito de imposto por dupla tributação internacional;
   - ebf71: o artigo 71.º, n.º 7, na redação até outubro de 2023 (os 5 %;
     até 2026-11-26 na página da AT dessa redação, ebf71_ra202310);
   - piv28153: despacho de 2026-09-25, pontos 10 e 11 — o antigo n.º 7
     continua a aplicar-se a quem era dono a 6-10-2023 de imóvel cuja
     reabilitação começou entre 2-1-2008 e 6-10-2023, mesmo nas rendas
     depois dessa data;
   - piv23119: despacho de 2025-05-26 — só as rendas até 2024 de contratos
     celebrados até 6-10-2023 (a posição anterior);
   - ebf59i: n.º 2, os gastos do art. 41.º, n.º 7, do CIRS a 110 % nas
     lojas com história (o quadro 6B, nas instruções do Anexo F, com a Lei
     42/2017);
   - ebf59g: n.os 11, 14 e 15, as rendas de arrendamentos a EGF ou UGF a
     50 %, até 2020 e por 12 anos; a vigência até 31-12-2026 (Lei 73-A/2025,
     art. 260.º, n.º 3);
   - cimi113: n.º 1, o IMI liquida-se com as matrizes a 31 de dezembro;
   - reposicao: os prédios passaram às freguesias repostas com a entrada em
     vigor da Lei 25-A/2025, em outubro de 2025;
   - lei25a: a ficha da AT da Lei n.º 25-A/2025, de 13 de março;
   - e, já na lista, o anexoF (os quadros 4.3, 6A, 6B e 6C, cada benefício
     indicado pelos campos do quadro 4.1) e o processo 615/2016 (a comissão
     da gestora).
   O «cerca de 300» das freguesias repostas é de propósito: a imprensa falou
   de 302, e a tabela da AT tem 303 linhas.
   As da segunda auditoria de raiz (2026-11-23, ronda 2 das correções),
   abertas nesse dia (a página da AT pelo texto em vigor e os PDF da AT lidos
   em pdftotext):
   - ebf14: n.º 5 a) e b), os impostos ou contribuições por pagar, sem
     reclamação, impugnação ou oposição com garantia; n.º 6, os benefícios
     automáticos não se aplicam no ano em que isso acontece; n.º 7 a), nos
     impostos sobre o rendimento conta o fim do ano, se se mantiver no fim
     do prazo de audição da liquidação (N151);
   - oc20268: o Ofício-Circulado 20268, de 2024-03-12, ponto 4 (os contratos
     de 2 a menos de 5 anos mantêm a taxa inferior a 25 % até ao termo ou à
     renovação, o n.º 8 do artigo 50.º da Lei 56/2023), ponto 6 (o regime
     novo é dos contratos e renovações desde 7 de outubro de 2023, o n.º 7),
     pontos 7 e 8 (na renovação, a redução conta-se a partir dos 25 %; o
     exemplo dos 13 %) e ponto 5 c) (o n.º 24) (N095);
   - o processo 26713 (despacho de 2024-08-29), ponto 7: antes do
     arrendamento, só as obras de conservação e manutenção dos 24 meses
     (N046, com o 1115/2017 em sentido contrário no certificado energético);
   - e, já na lista, a portaria98a (art. 5.º n.º 1, o recibo é de quem não
     optou pela categoria B; n.º 3 a), as rendas do arrendamento rural; art.
     8.º n.º 4, o Modelo 44 delas por opção — N029, N093, N030), o cirs115
     (n.º 1 a), a fatura, a fatura-recibo ou o recibo da categoria B), o
     cirs41 (n.º 5, o IMI e o selo — N094), a Lei 56/2023 (art. 50.º n.os 7 e
     8), o cirs72 (n.º 24), o anexoF (os quadros 4.2B e 10 — N155) e os
     processos 1115/2017 e 4074/2017 (a cozinha e a casa de banho — N045).
   As da resposta curta e das perguntas frequentes (KAN-213 e KAN-205,
   2026-12-03), abertas nesse dia (o DR no headless, a página da AT pelo
   texto em vigor e os PDF da AT em pdftotext):
   - anexoF: a coluna «Atualização da renda superior a 1,02?» (ano de
     2023), só nos contratos em vigor antes de 1 de janeiro de 2022: 01 se
     as rendas devidas e pagas em 2023 subiram acima de 1,02, 02 se não;
   - lei19a2: art. 2.º n.º 2, o coeficiente de 1,02 em 2023; lei19a3: art.
     3.º n.os 1, 2 e 5, o coeficiente de apoio (0,90 e abaixo) às rendas de
     2023 desses contratos não atualizadas acima de 1,02;
   - cirs101: n.º 1 e) 25 % e f) 10 % (45.º-C), retidos por quem tem
     contabilidade organizada, no pagamento (n.º 8); oc20256, ponto 5, a
     caução também, e ponto 6, a retenção dela conta no ano em que se
     recebeu;
   - cirs18: n.º 1 h), as rendas de imóveis em Portugal são obtidas cá;
     rosto: os não residentes com rendas declaram, no quadro 8B; cirs72:
     n.os 13 e 15, o englobamento por opção é dos residentes, e a opção
     dos residentes na UE e no EEE;
   - cirs22: n.os 4 e 7 a), os isentos que a lei manda englobar contam,
     sem deduções, para a taxa; dl97x3 (anexo III, art. 6.º n.º 2), dl97a15
     (n.º 2, os contratos do Programa de Apoio ao Arrendamento que se
     mantêm), dl68a20 (n.º 2) e ebf71a (n.º 3) mandam englobá-los; os
     74.º-A e 46.º-A do EBF não;
   - dl97a17 e dl97a18: o DL 68/2019 revogado com efeitos a 1 de setembro
     de 2026, a data do RSAA (a página do diploma no DR diz «Revogado»; o
     consolidado ainda não).
   A pesquisa inteira, com as citações à letra:
   .unlazy/kanban-12-03/folha-2.1/pesquisa.md.
   As da parte 4, do texto do Martinho, verificadas a 2026-11-08. */
const DR = 'https://diariodarepublica.pt/dr/';
// os documentos consolidados do DR de onde saem os artigos (o texto inteiro, sempre na versão em vigor)
const CIRS = DR + 'legislacao-consolidada/lei/2014-70048167';
const EBF = DR + 'legislacao-consolidada/decreto-lei/1989-34554075';
const CIMI = DR + 'legislacao-consolidada/decreto-lei/2003-34499575';
const DL97 = DR + 'legislacao-consolidada/decreto-lei/2026-1124729375';
const NRAU = DR + 'legislacao-consolidada/lei/2006-34578375';
const DL68 = DR + 'legislacao-consolidada/decreto-lei/2019-150114015';
const LEI56_CONS = DR + 'legislacao-consolidada/lei/2023-222471959';
const LEI19 = DR + 'legislacao-consolidada/lei/2022-202436963';
const PORTARIA98A = DR + 'legislacao-consolidada/portaria/2015-71124567';
const CIS = DR + 'legislacao-consolidada/lei/1999-34540175';
const CIVA = DR + 'legislacao-consolidada/decreto-lei/2008-34500675';
// os diplomas publicados (sem versão consolidada) de que o guia cita um artigo
const P454 = DR + 'detalhe/portaria/454-2026-1179722108';
const P104 = DR + 'detalhe/portaria/104-2026-1066993467';

/* Um pedaço de texto para um fragmento de texto (#:~:text=): em URL, e o
   hífen, a vírgula e o «&», que separam as partes do fragmento, também.
   Recebe: t — o texto. Devolve: o texto codificado. */
const noFragmento = (t) => encodeURIComponent(t).replace(/-/g, '%2D');

/* O endereço de um documento do DR aberto num artigo: o documento inteiro,
   com um fragmento de texto (o título do artigo seguido da epígrafe) que o
   browser procura e põe à vista, realçado. Não é garantido: o browser só o
   procura uns segundos depois de a página carregar, e o DR desenha o texto
   do diploma depois (num código grande, já tarde de mais); aí, e nos
   browsers que não conhecem o fragmento, o documento abre no topo. Não há
   melhor: a página do próprio artigo, no telemóvel, só mostra se ele está
   em vigor (KAN-164), e o DR não tem âncoras nem parâmetro para o artigo
   (os ids no documento mudam a cada carga, o índice leva à página do
   artigo, a pesquisa no texto não muda o endereço).
   Recebe: doc — o endereço do documento; titulo — «Artigo 8.º» (ou «Anexo
   III»), como o DR o escreve; epigrafe — a epígrafe, idem.
   Devolve: o endereço. */
function noArtigo(doc, titulo, epigrafe) {
  return doc + '#:~:text=' + noFragmento(titulo) + '-,' + noFragmento(epigrafe);
}
const AT_DOC = 'https://info.portaldasfinancas.gov.pt/pt/informacao_fiscal/';
const PIV = AT_DOC + 'informacoes_vinculativas/rendimento/cirs/Documents/';
export const FONTES = [
  { id: 'cirs8', nome: 'Diário da República, Código do IRS, artigo 8.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 8.º', 'Rendimentos da categoria F') },
  { id: 'cirs57', nome: 'Diário da República, Código do IRS, artigo 57.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 57.º', 'Declaração de rendimentos') },
  { id: 'anexoF', nome: 'AT, Anexo F da declaração Modelo 3 e instruções de preenchimento, modelo em vigor desde janeiro de 2025', url: 'https://info.portaldasfinancas.gov.pt/pt/apoio_contribuinte/modelos_formularios/irs/Documents/Mod_3_anexo_F.pdf' },
  { id: 'cirs4', nome: 'Diário da República, Código do IRS, artigo 4.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 4.º', 'Atividades comerciais e industriais, agrícolas, silvícolas e pecuárias') },
  { id: 'cirs3', nome: 'Diário da República, Código do IRS, artigo 3.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 3.º', 'Rendimentos da categoria B') },
  { id: 'anexoB', nome: 'AT, Anexo B da declaração Modelo 3 e instruções de preenchimento, modelo em vigor desde janeiro de 2026', url: 'https://info.portaldasfinancas.gov.pt/pt/apoio_contribuinte/modelos_formularios/irs/Documents/Mod_3_anexo_B.pdf' },
  { id: 'cirs15', nome: 'Diário da República, Código do IRS, artigo 15.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 15.º', 'Âmbito da sujeição') },
  { id: 'anexoJ', nome: 'AT, Anexo J da declaração Modelo 3 e instruções de preenchimento, modelo em vigor desde janeiro de 2026', url: 'https://info.portaldasfinancas.gov.pt/pt/apoio_contribuinte/modelos_formularios/irs/Documents/Mod_3_anexo_J.pdf' },
  { id: 'cirs81', nome: 'Diário da República, Código do IRS, artigo 81.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 81.º', 'Eliminação da dupla tributação jurídica internacional') },
  { id: 'cirs60', nome: 'Diário da República, Código do IRS, artigo 60.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 60.º', 'Prazo de entrega da declaração') },
  { id: 'cirs22', nome: 'Diário da República, Código do IRS, artigo 22.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 22.º', 'Englobamento') },
  { id: 'cirs72', nome: 'Diário da República, Código do IRS, artigo 72.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 72.º', 'Taxas especiais') },
  { id: 'ebf45c', nome: 'Diário da República, Estatuto dos Benefícios Fiscais, artigo 45.º-C, versão consolidada', url: noArtigo(EBF, 'Artigo 45.º-C', 'Rendimentos prediais no âmbito do arrendamento para habitação') },
  // KAN-354 (2026-12-19): as votações de 20 de novembro, as mesmas do guia «Renda moderada e RSAA»
  { id: 'vot20', nome: 'Assembleia da República, resultado das votações do Plenário de 20 de novembro de 2026 no Orçamento do Estado para 2027', url: 'https://app.parlamento.pt/webutils/docs/doc.pdf?path=wbPreX3yj8FuE67BvKUN6UYawrMw5NYaeAicDLGydjBpx4IgYMOdJPR0%2b2xZik7OhTFQdCqiCDRUfr2r%2ftgE7XPs%2f%2beHgVOlWPzB1TvOW8BjWrlV1RvYRkAb89s%2f87ax32QwDrn3hM063UgQRMAyYf2udiVZFHEjSG6rP506HTDarwxg%2fNyvV5b3jUr8Rzqk4lbty3yiTB1JGN4k2HHXWyaRf28fyO28NW%2fZFOtvjD6%2bwYiffIS122U5eYW7c85Mr5ITV4ZERjM5pZIXsNaLNlcBnVT3ydsr%2f%2bDMHul374DeLt5GBUBDzYaLeN7ou7Ey9w4b7AlaSIiFqnPMZwx3yZxOMLibvqot50jNItpLB%2fwpcfA0jjox62nc4z4vUkWY4gdV%2fMQmEz7oLej5GRV5%2bQ%3d%3d&fich=Resultado+das+vota%c3%a7%c3%b5es+-+20-11-2026.pdf&Inline=true' },
  { id: 'dl97a2', nome: 'Diário da República, Decreto-Lei n.º 97/2026, de 20 de maio, artigo 2.º, versão consolidada', url: noArtigo(DL97, 'Artigo 2.º', 'Âmbito de aplicação') },
  { id: 'dl139', nome: 'Diário da República, Decreto-Lei n.º 139/2025, de 29 de dezembro', url: DR + 'detalhe/decreto-lei/139-2025-992879809' },
  // o n.º 7 foi revogado pela Lei n.º 56/2023: o DR não tem a redação de antes, e o documento mostra-o revogado
  { id: 'ebf71', nome: 'Diário da República, Estatuto dos Benefícios Fiscais, artigo 71.º, versão consolidada (o n.º 7, revogado pela Lei n.º 56/2023)', url: noArtigo(EBF, 'Artigo 71.º', 'Incentivos à reabilitação urbana') },
  { id: 'lei56', nome: 'Diário da República, Lei n.º 56/2023, de 6 de outubro', url: DR + 'detalhe/lei/56-2023-222477692' },
  { id: 'nrau', nome: 'Diário da República, Novo Regime do Arrendamento Urbano (Lei n.º 6/2006, de 27 de fevereiro), versão consolidada', url: NRAU },
  { id: 'piv28153', nome: 'AT, Informação Vinculativa, processo 28153: a taxa de 5 % dos imóveis reabilitados depois da Lei n.º 56/2023', url: AT_DOC + 'informacoes_vinculativas/EBF/PIV_28153.pdf' },
  { id: 'piv23119', nome: 'AT, Informação Vinculativa, processo 23119: a posição anterior da AT sobre a mesma taxa', url: PIV + 'PIV_23119.pdf' },
  { id: 'dl68a20', nome: 'Diário da República, Decreto-Lei n.º 68/2019, de 22 de maio, artigo 20.º, versão consolidada (o decreto-lei foi revogado com efeitos a 1 de setembro de 2026)', url: noArtigo(DL68, 'Artigo 20.º', 'Regime fiscal') },
  { id: 'ebf71a', nome: 'Diário da República, Estatuto dos Benefícios Fiscais, artigo 71.º-A, versão consolidada', url: noArtigo(EBF, 'Artigo 71.º-A', 'Incentivos ao arrendamento habitacional a custos acessíveis e à venda de imóveis ao Estado') },
  { id: 'dl97a15', nome: 'Diário da República, Decreto-Lei n.º 97/2026, artigo 15.º, versão consolidada', url: noArtigo(DL97, 'Artigo 15.º', 'Norma transitória') },
  { id: 'dl97a17', nome: 'Diário da República, Decreto-Lei n.º 97/2026, artigo 17.º, versão consolidada', url: noArtigo(DL97, 'Artigo 17.º', 'Norma revogatória') },
  { id: 'dl97a18', nome: 'Diário da República, Decreto-Lei n.º 97/2026, artigo 18.º, versão consolidada', url: noArtigo(DL97, 'Artigo 18.º', 'Produção de efeitos') },
  { id: 'portaria454',nome: 'Diário da República, Portaria n.º 454/2026/1, de 13 de outubro: os limites de renda do Regime Simplificado de Arrendamento Acessível', url: P454 },
  { id: 'portaria454a7', nome: 'Diário da República, Portaria n.º 454/2026/1, artigo 7.º', url: noArtigo(P454, 'Artigo 7.º', 'Entrada em vigor e produção de efeitos') },
  { id: 'dl97x3', nome: 'Diário da República, Decreto-Lei n.º 97/2026, anexo III: o Regime Simplificado de Arrendamento Acessível, versão consolidada', url: noArtigo(DL97, 'Anexo III', 'Regime simplificado de arrendamento acessível') },
  { id: 'ebf74a', nome: 'Diário da República, Estatuto dos Benefícios Fiscais, artigo 74.º-A, versão consolidada', url: noArtigo(EBF, 'Artigo 74.º-A', 'Transferência de imóveis de alojamento local para arrendamento') },
  { id: 'dl321b', nome: 'Diário da República, Decreto-Lei n.º 321-B/90, de 15 de outubro: o Regime do Arrendamento Urbano', url: DR + 'detalhe/decreto-lei/321-b-1990-667147' },
  { id: 'nrau35', nome: 'Diário da República, Novo Regime do Arrendamento Urbano (Lei n.º 6/2006), artigo 35.º, versão consolidada', url: noArtigo(NRAU, 'Artigo 35.º', 'Arrendatário com RABC inferior a cinco RMNA') },
  { id: 'nrau36', nome: 'Diário da República, Novo Regime do Arrendamento Urbano (Lei n.º 6/2006), artigo 36.º, versão consolidada', url: noArtigo(NRAU, 'Artigo 36.º', 'Arrendatário com idade igual ou superior a 65 anos ou com deficiência com grau de incapacidade superior a 60 %') },
  { id: 'ebf46a', nome: 'Diário da República, Estatuto dos Benefícios Fiscais, artigo 46.º-A, versão consolidada', url: noArtigo(EBF, 'Artigo 46.º-A', 'Arrendamentos para habitação celebrados antes do Regime do Arrendamento Urbano') },
  { id: 'ebf14', nome: 'Diário da República, Estatuto dos Benefícios Fiscais, artigo 14.º, versão consolidada', url: noArtigo(EBF, 'Artigo 14.º', 'Extinção dos benefícios fiscais') },
  { id: 'lei56a50', nome: 'Diário da República, Lei n.º 56/2023, artigo 50.º, versão consolidada', url: noArtigo(LEI56_CONS, 'Artigo 50.º', 'Norma transitória em matéria fiscal') },
  { id: 'oc20268', nome: 'AT, Ofício-Circulado n.º 20268, de 12 de março de 2024: a Lei n.º 56/2023 e as rendas', url: AT_DOC + 'legislacao/instrucoes_administrativas/Documents/Oficio_circulado_20268_2024.pdf' },
  { id: 'portaria176', nome: 'Diário da República, Portaria n.º 176/2019, de 6 de junho, versão consolidada', url: DR + 'legislacao-consolidada/portaria/2019-853115784' },
  { id: 'dl97a14', nome: 'Diário da República, Decreto-Lei n.º 97/2026, artigo 14.º, versão consolidada', url: noArtigo(DL97, 'Artigo 14.º', 'Referências legais') },
  { id: 'portaria110', nome: 'Diário da República, Portaria n.º 110/2019, de 12 de abril', url: DR + 'detalhe/portaria/110-2019-122086336' },
  { id: 'cirs68', nome: 'Diário da República, Código do IRS, artigo 68.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 68.º', 'Taxas gerais') },
  { id: 'portaria104', nome: 'Diário da República, Portaria n.º 104/2026/1, de 5 de março: os modelos da declaração Modelo 3', url: P104 },
  { id: 'portaria104a2', nome: 'Diário da República, Portaria n.º 104/2026/1, artigos 2.º e 3.º', url: noArtigo(P104, 'Artigo 2.º', 'Cumprimento da obrigação') },
  { id: 'entrega', nome: 'Portal das Finanças, entrega da declaração de IRS', url: 'https://irs.portaldasfinancas.gov.pt/app/entrega' },
  { id: 'senhas', nome: 'AT, folheto «Acesso ao Portal das Finanças: autenticação e senhas»', url: 'https://info.portaldasfinancas.gov.pt/pt/apoio_contribuinte/Folhetos_informativos/Documents/senhas.pdf' },
  { id: 'lei25a', nome: 'Diário da República, Lei n.º 25-A/2025, de 13 de março: a reposição das freguesias agregadas, versão consolidada', url: DR + 'legislacao-consolidada/lei/2025-911088740' },
  { id: 'reposicao', nome: 'AT, «Reposição de freguesias agregadas 2025»: a tabela de correspondência', url: 'https://info.portaldasfinancas.gov.pt/pt/destaques/Paginas/Reposicao-freguesias-agregadas-2025-tab-correspondencia.aspx' },
  { id: 'cimi113', nome: 'Diário da República, Código do IMI, artigo 113.º, versão consolidada', url: noArtigo(CIMI, 'Artigo 113.º', 'Competência e prazo da liquidação') },
  { id: 'cirs59', nome: 'Diário da República, Código do IRS, artigo 59.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 59.º', 'Tributação de casados e de unidos de facto') },
  { id: 'cirs41', nome: 'Diário da República, Código do IRS, artigo 41.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 41.º', 'Deduções') },
  { id: 'piv615', nome: 'AT, Informação Vinculativa, processo 615/2016: mediação e gestão imobiliária', url: PIV + 'PIV_10049_Cat_F_despesas_com_agencia_imobiliaria_intermediacao_e_gestao_do_arrendamento.pdf' },
  { id: 'oc20256', nome: 'AT, Ofício-Circulado n.º 20256, de 7 de junho de 2023: a tributação da caução', url: AT_DOC + 'legislacao/instrucoes_administrativas/Documents/Oficio_Circulado_20256_2023.pdf' },
  { id: 'portaria98a5', nome: 'Diário da República, Portaria n.º 98-A/2015, de 31 de março, artigo 5.º, versão consolidada', url: noArtigo(PORTARIA98A, 'Artigo 5.º', 'Âmbito de aplicação') },
  { id: 'portaria98a', nome: 'Diário da República, Portaria n.º 98-A/2015: o recibo de renda eletrónico e a declaração Modelo 44, versão consolidada', url: PORTARIA98A },
  { id: 'portaria98a8', nome: 'Diário da República, Portaria n.º 98-A/2015, artigo 8.º, versão consolidada', url: noArtigo(PORTARIA98A, 'Artigo 8.º', 'Declaração de rendas') },
  { id: 'dl1', nome: 'Diário da República, Decreto-Lei n.º 1/2020, de 9 de janeiro: o direito real de habitação duradoura', url: DR + 'detalhe/decreto-lei/1-2020-127899795' },
  { id: 'lei42', nome: 'Diário da República, Lei n.º 42/2017, de 14 de junho: os estabelecimentos de interesse histórico, versão consolidada', url: DR + 'legislacao-consolidada/lei/2017-107516777' },
  { id: 'ebf59i', nome: 'Diário da República, Estatuto dos Benefícios Fiscais, artigo 59.º-I, versão consolidada', url: noArtigo(EBF, 'Artigo 59.º-I', 'Prédios ou parte de prédios afetos a lojas com história') },
  { id: 'ebf59g', nome: 'Diário da República, Estatuto dos Benefícios Fiscais, artigo 59.º-G, versão consolidada', url: noArtigo(EBF, 'Artigo 59.º-G', 'Entidades de gestão florestal e unidades de gestão florestal') },
  { id: 'cirs74', nome: 'Diário da República, Código do IRS, artigo 74.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 74.º', 'Rendimentos produzidos em anos anteriores') },
  { id: 'cirs78', nome: 'Diário da República, Código do IRS, artigo 78.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 78.º', 'Deduções à coleta') },
  { id: 'cimi135i', nome: 'Diário da República, Código do IMI, artigo 135.º-I, versão consolidada', url: noArtigo(CIMI, 'Artigo 135.º-I', 'Dedução em IRS') },
  { id: 'dl68', nome: 'Diário da República, Decreto-Lei n.º 68/2019, de 22 de maio: o Programa de Apoio ao Arrendamento, antes Programa de Arrendamento Acessível, revogado com efeitos a 1 de setembro de 2026, versão consolidada', url: DL68 },
  { id: 'cirs55', nome: 'Diário da República, Código do IRS, artigo 55.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 55.º', 'Dedução de perdas') },
  { id: 'cirs128', nome: 'Diário da República, Código do IRS, artigo 128.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 128.º', 'Obrigação de comprovar os elementos das declarações') },
  // o 101.º-B foi aditado pela Lei n.º 82-E/2014, e o consolidado do DR mostra primeiro o texto de 2014 dele com o
  // mesmo título e a mesma epígrafe (5 €, só a categoria E): a ligação abre na alínea d) em vigor, que só existe uma vez
  { id: 'cirs101b', nome: 'Diário da República, Código do IRS, artigo 101.º-B, versão consolidada', url: CIRS + '#:~:text=' + noFragmento('Os rendimentos das categorias B, E e F, sempre que o montante de cada retenção seja inferior a') },
  { id: 'dl49', nome: 'Diário da República, Decreto-Lei n.º 49/2025, de 27 de março', url: DR + 'detalhe/decreto-lei/49-2025-912653926' },
  { id: 'cirs115', nome: 'Diário da República, Código do IRS, artigo 115.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 115.º', 'Emissão de recibos e faturas') },
  { id: 'cis60', nome: 'Diário da República, Código do Imposto do Selo, artigo 60.º, versão consolidada', url: noArtigo(CIS, 'Artigo 60.º', 'Contratos de arrendamento') },
  { id: 'portaria106', nome: 'Diário da República, Portaria n.º 106/2025/1, de 13 de março: a comunicação do contrato pelo inquilino', url: DR + 'detalhe/portaria/106-2025-910702650' },
  { id: 'civa53', nome: 'Diário da República, Código do IVA, artigo 53.º, versão consolidada', url: noArtigo(CIVA, 'Artigo 53.º', 'Âmbito de aplicação no território nacional') },
  { id: 'apoio', nome: 'AT, página de apoio sobre rendimentos prediais', url: 'https://info.portaldasfinancas.gov.pt/pt/apoio_ao_contribuinte/Cidadaos/Rendimentos/Prediais/Paginas/default.aspx' },
  { id: 'piv1115', nome: 'AT, Informação Vinculativa, processo 1115/2017: certificado energético, seguro, IMI, condomínio e reparações', url: PIV + 'PIV_11676_Cat_F_Despesas_elegiveis_certificado_energetico_pintura_proporcionalidade_mensal_IMI.pdf' },
  { id: 'piv4074', nome: 'AT, Informação Vinculativa, processo 4074/2017: instalações, sanita e eletrodomésticos', url: PIV + 'PIV_12846.pdf' },
  { id: 'piv26713', nome: 'AT, Informação Vinculativa, processo 26713: os gastos de antes do arrendamento e a reconstrução de um imóvel', url: PIV + 'PIV_26713.pdf' },
  { id: 'piv27168', nome: 'AT, Informação Vinculativa, processo 27168: fundo comum de reserva', url: PIV + 'PIV_27168.pdf' },
  { id: 'piv23002', nome: 'AT, Informação Vinculativa, processo 23002: água, luz e gás', url: PIV + 'PIV_23002.pdf' },
  { id: 'piv28509', nome: 'AT, Informação Vinculativa, processo 28509: água, eletricidade e Internet', url: PIV + 'PIV_28509.pdf' },
  // as fontes das perguntas frequentes (KAN-213 e KAN-205, 2026-12-03), pela ordem delas
  { id: 'lei19a2', nome: 'Diário da República, Lei n.º 19/2022, de 21 de outubro, artigo 2.º, versão consolidada', url: noArtigo(LEI19, 'Artigo 2.º', 'Coeficiente de atualização de rendas') },
  { id: 'lei19a3', nome: 'Diário da República, Lei n.º 19/2022, de 21 de outubro, artigo 3.º, versão consolidada', url: noArtigo(LEI19, 'Artigo 3.º', 'Apoio extraordinário ao arrendamento') },
  { id: 'cirs101', nome: 'Diário da República, Código do IRS, artigo 101.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 101.º', 'Retenção sobre rendimentos de outras categorias') },
  { id: 'cirs18', nome: 'Diário da República, Código do IRS, artigo 18.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 18.º', 'Rendimentos obtidos em território português') },
  { id: 'cirs130', nome: 'Diário da República, Código do IRS, artigo 130.º: os representantes, versão consolidada', url: noArtigo(CIRS, 'Artigo 130.º', 'Representantes') },
  { id: 'rosto', nome: 'AT, rosto da declaração Modelo 3 e instruções de preenchimento, modelo em vigor desde janeiro de 2025', url: 'https://info.portaldasfinancas.gov.pt/pt/apoio_contribuinte/modelos_formularios/irs/Documents/Mod_3_rosto.pdf' },
];

/* O conteúdo do guia. Cada secção tem o id da âncora, o título e os blocos,
   por ordem: `p` (parágrafo), `sim`/`nao` (listas com visto ou cruz), `cond`
   (condições, que se cumprem todas), `info` (factos soltos, com o ponto das
   condições), `doc` (papéis a guardar), `grupo` (um subtítulo com os seus
   blocos), `nota` (uma caixa âmbar), `fonte` (a linha da fonte principal,
   com a chave da fonte) e `ir` (o botão para um sítio oficial, idem).

   A parte 4, «As deduções», são as cinco secções do texto verificado pelo
   Martinho, com os mesmos factos, artigos e linhas, escritas no tom próximo
   que ele pediu para o guia todo (ticket 8615e719), cada uma com o id de
   antes (há ligações de fora para #pode-deduzir e as outras). */
const DEDUCOES = [
  { id: 'regra', titulo: 'A regra geral', blocos: [
    { p: 'Às rendas brutas de cada prédio, ou de cada parte de um prédio, podes abater os gastos que cumpram estas ' +
      'cinco condições, todas ao mesmo tempo ({artigo 41.º, n.os 1 e 9, do Código do IRS|cirs41}):' },
    { cond: [
      'Foste tu quem os suportou.',
      'Já estão pagos.',
      'Foram precisos para receberes ou garantires as rendas.',
      'São do imóvel que te deu essas rendas.',
      'Tens os documentos que os provam.',
    ] },
    { p: 'E há gastos que a lei deixa de fora com todas as letras: os gastos financeiros, as depreciações, o ' +
      'mobiliário, os eletrodomésticos, os artigos de conforto ou decoração e o Adicional ao IMI (AIMI).' },
    // N094 (2026-11-23): o período arrendado e a exceção do IMI e do selo (artigo 41.º, n.º 5)
    { p: 'Contam os gastos do tempo em que o imóvel esteve arrendado, como pedem as {instruções do Anexo F|anexoF}. O IMI e ' +
      'o imposto do selo são a exceção: contam os que pagaste no ano em que o imóvel deu rendas, mesmo que no dia ' +
      'do pagamento estivesse vazio ({artigo 41.º, n.º 5|cirs41}).' },
    { fonte: 'cirs41', texto: 'Fonte principal: artigo 41.º do Código do IRS, Diário da República.' },
  ] },

  { id: 'pode-deduzir', titulo: 'O que podes deduzir', blocos: [
    { grupo: 'Impostos e contrato', blocos: [{ sim: [
      'O IMI que pagaste no ano, se for de um imóvel, ou de parte dele, cujas rendas são tributadas nesse mesmo ano. ' +
        'Não tens de o dividir pelos meses em que esteve arrendado: a AT já aceitou o valor do ano inteiro quando o ' +
        'imóvel deu rendas nesse ano.',
      'O Imposto do Selo do contrato de arrendamento, pago no ano, de um imóvel que deu rendas tributadas nesse ano.',
      'O seguro de renda, que o {artigo 41.º, n.º 1|cirs41}, inclui expressamente.',
    ] }] },
    { grupo: 'Condomínio', blocos: [
      { sim: [
        'As quotas e os encargos obrigatórios do condomínio da fração arrendada, desde que tenhas sido tu a pagá-los.',
        'Se tens várias frações no mesmo prédio, só a parte da fração arrendada, calculada pela permilagem dela.',
        'As obras nas partes comuns, no ano em que o condomínio usa mesmo o dinheiro para pagar a obra, com um ' +
          'documento do administrador que diga qual é a obra e a parte que toca à tua fração.',
      ] },
      { nota: 'Fundo comum de reserva', texto: 'O dinheiro que entregas ao fundo não se abate no ano em que o ' +
        'entregas, se ainda não tiver sido usado. Conta no ano em que o condomínio o usa para pagar obras que se podem ' +
        'abater e te passa o documento, como condómino.' },
    ] },
    { grupo: 'Conservação e manutenção', blocos: [
      { p: 'Desde que sirvam para manter ou repor o imóvel, e tenhas os documentos que o provam:' },
      { sim: [
        'Pintura.',
        'Reparação de paredes, tetos e pavimentos.',
        'Reparação de infiltrações e telhado.',
        'Canalização e instalação elétrica.',
        'Reparação ou substituição de portas e janelas integradas no imóvel.',
        // N045 (2026-11-23): os armários, as bancadas e a sanita passaram para «O que pede cuidado» (Cozinha e
        // casa de banho): repor o que havia deduz-se, uma cozinha ou casa de banho nova não
        'Inspeção da instalação de gás.',
        'Restauro, reparação e limpeza ligados à conservação do edifício.',
      ] },
    ] },
    { grupo: 'Despesas anteriores ao arrendamento', blocos: [{ sim: [
      'As obras de conservação e manutenção que pagaste nos 24 meses antes de o arrendamento começar, desde que, ' +
        'entretanto, não tenhas usado o imóvel para outro fim que não o de o arrendar.',
    ] }] },
    // N046 (2026-11-23): pagos antes de o contrato começar, a AT responde nos dois sentidos — vê «O que pede cuidado»
    { grupo: 'Serviços ligados ao arrendamento', blocos: [{ sim: [
      'O certificado energético e a comissão da imobiliária por te encontrar inquilino, pagos com o imóvel ' +
        'arrendado — a comissão, se os documentos mostrarem, sem margem para dúvidas, a ligação ao contrato e ao ' +
        'imóvel. Pagos antes de o arrendamento começar, vê «O que pede cuidado».',
      'A gestão do arrendamento por uma imobiliária, com a mesma prova e a mesma ligação direta.',
    ] }] },
    { grupo: 'Situação especial: mudança da habitação própria', blocos: [
      { p: 'Se mudaste de casa e arrendaste a antiga, podes abater às rendas que recebes as que pagas pela tua nova ' +
        'habitação própria e permanente, até ao valor das rendas brutas. Para isso, têm de se cumprir todas estas ' +
        'condições ({artigo 41.º, n.º 8|cirs41}):' },
      { cond: [
        'A casa que agora arrendas foi a tua habitação própria e permanente, ou a do teu agregado, durante pelo menos ' +
          '12 meses.',
        'Mudaste o domicílio fiscal para mais de 100 km de distância.',
        'A casa de onde saíste está arrendada para habitação.',
        'Os dois contratos de arrendamento estão registados no Portal das Finanças.',
      ] },
      { p: 'Estas rendas têm um quadro próprio: declara-las no quadro 4.4 do Anexo F. Cada linha ' +
        'pede quatro dados ({instruções do quadro 4.4 do Anexo F|anexoF}):' },
      { info: [
        'Quadro/Campo: o número do campo da linha do quadro 4.1 ou 4.2 onde declaraste a casa de onde saíste. No 4.1 é ' +
          '4001, 4002 e por aí fora; no 4.2 começa em 4501.',
        'Número de contrato: o do contrato da casa nova, a que arrendas para viver.',
        'Identificação matricial: a freguesia, o tipo, o artigo e a fração ou secção da casa nova, como no quadro 4.1.',
        'Rendas pagas: o que pagaste pela casa nova no ano da declaração.',
      ] },
    ] },
  ] },

  { id: 'nao-pode-deduzir', titulo: 'O que não podes deduzir', blocos: [{ nao: [
    'O AIMI, o Adicional ao Imposto Municipal sobre Imóveis: o {artigo 41.º, n.º 1|cirs41}, deixa-o de fora expressamente.',
    'Os juros do crédito à habitação ou de outro financiamento.',
    'A amortização do capital do empréstimo.',
    'As comissões bancárias e outros gastos financeiros.',
    'O seguro de vida do empréstimo.',
    'A depreciação ou desvalorização contabilística do imóvel.',
    'Comprar ou substituir eletrodomésticos, como o frigorífico, o forno, a placa, a máquina de lavar, a televisão e ' +
      'afins.',
    'Reparar eletrodomésticos, incluindo os esquentadores que contam como eletrodomésticos, segundo a {posição ' +
      'expressa da AT|piv1115}.',
    'Móveis, como camas, sofás, mesas, cadeiras e armários que não fazem parte do imóvel.',
    'Lâmpadas, artigos de conforto e decoração.',
    'O seguro multirriscos facultativo da casa, segundo a {informação vinculativa da AT de 2017|piv1115}. O seguro obrigatório ' +
      'do prédio pode entrar nas despesas de manutenção, mas a parte facultativa ou do recheio não a deves deduzir se ' +
      'não estiver separada nos documentos.',
    'O dinheiro que entregas ao fundo comum de reserva, enquanto o condomínio não o usar numa obra que se possa abater.',
    'As despesas que o inquilino pagou.',
    'O trabalho que fizeste tu, sem fatura nem pagamento que o prove.',
    'As despesas das frações que não estão arrendadas.',
    'Multas, coimas e juros de mora.',
    'Na sublocação, nenhuma dedução à diferença entre a renda que recebes e a que pagas como sublocador.',
  ] }] },

  { id: 'cuidado', titulo: 'O que pede cuidado', blocos: [
    { nota: 'Água, eletricidade, gás e Internet', texto: 'Pagá-las não chega para as abateres. Pelas informações ' +
      'vinculativas mais recentes da AT ({processo 23002|piv23002} e {processo 28509|piv28509}), só contam quando:',
    cond: [
      'O contrato diz expressamente que estão incluídas na renda e que ficam a cargo do senhorio.',
      'Isso aparece na declaração Modelo 2 do Imposto do Selo, incluindo o campo do valor das despesas.',
      'Tens as faturas e a prova legal do pagamento.',
    ],
    fim: 'Se faltar alguma destas condições, não deduzas os consumos do inquilino.' },
    { nota: 'Honorários de advogado, solicitador, contabilista ou custos judiciais', texto: 'O {artigo 41.º|cirs41} tem uma ' +
      'regra geral ampla, mas não encontrámos orientação oficial concreta o bastante para dizer que todas estas ' +
      'despesas se abatem sempre. Não as incluas só por uma descrição genérica. Se o valor for alto, pede uma ' +
      'resposta escrita no e-balcão ou uma informação vinculativa, e diz qual é o serviço, o imóvel e a ligação ' +
      'direta às rendas que recebes ou garantes.' },
    { nota: 'Obras de melhoria ou ampliação', texto: 'A conservação e a manutenção abatem-se; uma ampliação, uma ' +
      'valorização ou uma transformação de fundo podem não se abater. Se a fatura junta reparação e melhoria, pede ao ' +
      'empreiteiro que separe os materiais e a mão de obra de cada intervenção.' },
    // N045 (2026-11-23): a cozinha e a casa de banho dependem do que se fez
    { nota: 'Cozinha e casa de banho', texto: 'Depende do que fizeste. Reparar ou substituir o que já lá estava é ' +
      'conservação: a AT já aceitou a reparação ou a substituição dos armários fixos e das bancadas da cozinha, desde ' +
      'que não sejam tratados como mobiliário, e a substituição da sanita (informações vinculativas, {processos ' +
      '1115/2017|piv1115} e {4074/2017|piv4074}). Uma cozinha ou uma casa de banho nova, que acrescenta ao que havia e valoriza o ' +
      'imóvel, é uma melhoria, e pode não se abater; os eletrodomésticos nunca se abatem. Guarda a fatura ' +
      'discriminada e as fotografias do antes e do depois.' },
    // N046 (2026-11-23, decisão D9 b do Martinho): na dúvida, não se abatem
    { nota: 'Gastos pagos antes de o arrendamento começar', texto: 'Antes de o arrendamento começar, só as obras de ' +
      'conservação e manutenção dos 24 meses anteriores têm regra própria ({artigo 41.º, n.º 7|cirs41}). O certificado ' +
      'energético, a comissão da imobiliária e os anúncios pagos antes do início do contrato não têm resposta certa: ' +
      'a AT já aceitou o certificado energético, por ser obrigatório para arrendar ({informação vinculativa, processo ' +
      '1115/2017|piv1115}), e noutra resposta disse que, antes do arrendamento, só as obras de conservação e manutenção se ' +
      'abatem ({processo 26713, de 2024|piv26713}). Na dúvida, não os abatas. Se o valor for alto, pede uma resposta escrita no ' +
      'e-balcão ou uma informação vinculativa.' },
  ] },

  { id: 'documentos', titulo: 'Os documentos a guardar', blocos: [
    { p: 'De cada imóvel, e em cada ano, guarda:' },
    { doc: [
      'A fatura ou o documento fiscal com o teu NIF.',
      'Uma descrição que diga qual foi o serviço e, de preferência, a morada ou o artigo matricial.',
      'O recibo e a prova bancária do pagamento.',
      'A liquidação e o comprovativo do IMI.',
      'O comprovativo do Imposto do Selo.',
      'O contrato de arrendamento e os aditamentos.',
      'A declaração e os recibos do condomínio.',
      'As atas que aprovaram quotas extraordinárias ou obras.',
      'A declaração do administrador sobre o uso do fundo de reserva e a parte da obra que toca à tua fração.',
      'O orçamento, o contrato e a fatura discriminada das obras.',
      'Fotografias do antes e do depois, sobretudo nas obras maiores.',
      'As apólices e os recibos dos seguros, com as coberturas separadas.',
      'O contrato e a fatura da imobiliária.',
      'O certificado energético e a fatura dele.',
    ] },
    { nota: 'Os três elementos', texto: 'Uma fatura sozinha pode não provar que pagaste, nem que é daquele imóvel. ' +
      'Guarda os três: o que foi a despesa, de que imóvel é e a prova de que a pagaste.' },
  ] },
];

/* O guia, pela ordem de quem declara: se tens de declarar, onde, como, o
   que podes deduzir (a parte com `intro` e `seccoes`, numeradas 4.1 a 4.5)
   e as fontes. Nas partes 1 a 3 cada frase fiscal tem a fonte entre
   parênteses e em FONTES (o comentário diz o artigo de cada uma). O id
   `onde-declarar` era o da nota curta do Anexo F, que passou para a parte 3:
   fica com a parte 2, que é onde quem chega por ele quer ir. */
const GUIA = [
  { id: 'tens-de-declarar', titulo: 'Tens de declarar?', blocos: [
    { p: 'As rendas que recebes de um prédio arrendado são rendimentos prediais, da categoria F do IRS, a não ser ' +
      'que sejam da categoria B, nos dois casos que vês mais abaixo ({artigo 8.º, n.º 1, do Código do IRS|cirs8}).' },
    { p: 'Recebeste rendas num ano, tu ou um dependente do teu agregado? Então declara-las no IRS desse ano, no ' +
      'Modelo 3, com o Anexo F ({artigo 57.º|cirs57} e {instruções do Anexo F|anexoF}).' },
    // D133, D134 (2026-11-17): as rendas que saem do Anexo F, e para que anexo vão. Sem alojamento local
    // (decisão do Martinho, 2026-11-17: a app é só de arrendamento com contratos)
    { grupo: 'Quando não vão ao Anexo F', blocos: [
      { p: 'Há rendas que não se declaram no Anexo F:' },
      { info: [
        'As rendas da categoria B, em dois casos: optaste por tributar o arrendamento na categoria B, na ' +
          'declaração de início de atividade ou na de alterações ({artigo 4.º, n.º 1, alínea n), e n.º 5|cirs4}), ou o ' +
          'prédio está afeto a uma atividade tua, empresarial ou profissional, e as rendas são-lhe imputáveis ' +
          '({artigo 3.º, n.º 2, alínea a)|cirs3}). Nos dois, o resultado vai ao Anexo B, no campo 410 do quadro 4A ' +
          '({instruções do Anexo B|anexoB}), ou ao Anexo C, se a atividade tem contabilidade organizada.',
        'As rendas de um imóvel fora de Portugal. Se és residente, declara-las no Anexo J, no quadro 7A, com o ' +
          'código F01, o país onde fica o imóvel, o rendimento já líquido dos gastos do tempo em que esteve ' +
          'arrendado e o imposto que lá pagaste: o Anexo F é só dos rendimentos obtidos em Portugal ({artigo 15.º, ' +
          'n.º 1|cirs15}; {instruções do Anexo F|anexoF} e {do Anexo J|anexoJ}). O imposto pago no país do imóvel abate-se ao ' +
          'IRS, até a um limite ({artigo 81.º, n.º 1|cirs81}).',
      ] },
    ] },
    { grupo: 'O prazo', blocos: [
      { p: 'Entregas a declaração de 1 de abril a 30 de junho do ano seguinte ao das rendas. Ou seja, as rendas de ' +
        '2026 declaras de 1 de abril a 30 de junho de 2027 ({artigo 60.º, n.º 1|cirs60}).' },
    ] },
    { grupo: 'A taxa', blocos: [
      { p: 'Normalmente, as rendas não se juntam aos teus outros rendimentos: pagam uma taxa só delas, a taxa ' +
        'autónoma ({artigos 22.º, n.º 3|cirs22}, e {72.º|cirs72}).' },
      { info: [
        '25 % nas rendas de arrendamento habitacional ({artigo 72.º, n.º 2|cirs72}).',
        '28 % nas outras rendas prediais, como as de um arrendamento não habitacional ({artigo 72.º, n.º 1, alínea e)|cirs72}).',
        // D109: o limite como o Decreto-Lei n.º 97/2026 o escreve, sem «no continente», que sugeria outro nas
        // regiões autónomas; a lei não as distingue, e a AT ainda não disse qual retribuição vale nelas.
        // KAN-354 (2026-12-19): o fim dos 10 %, aprovado e por publicar, com a data da verificação no DR
        '10 % nas rendas de 2026 a 2029 de contratos só para habitação com renda mensal até 2,5 vezes o valor ' +
          'da retribuição mínima mensal prevista para 2026 (2 300 €, com a retribuição de 920 € do ' +
          '{Decreto-Lei n.º 139/2025|dl139}), salvo se tiveres direito a uma taxa mais baixa ({artigo 45.º-C do Estatuto dos ' +
          'Benefícios Fiscais|ebf45c}; {Decreto-Lei n.º 97/2026, artigo 2.º, n.º 2, alínea a)|dl97a2}). O Parlamento ' +
          'aprovou o fim destes 10 % no Orçamento do Estado para 2027 ({votações do Parlamento de 20 de novembro de ' +
          '2026|vot20}). A 19 de dezembro de 2026, a lei ainda não estava publicada no Diário da República: até lá vale ' +
          'a lei em vigor, e o texto aprovado não diz que a mudança conta para as rendas de 2026.',
        // D118 (2026-11-17): os 5 % da reabilitação, pela doutrina da AT, que já mudou uma vez
        '5 % nas rendas de um imóvel reabilitado, em área de reabilitação urbana ou do {Novo Regime do ' +
          'Arrendamento Urbano|nrau}, com a reabilitação comprovada pela câmara, se ela começou entre 2 de janeiro de ' +
          '2008 e 6 de outubro de 2023 e o imóvel já era teu a 6 de outubro de 2023. A norma que dava esta ' +
          'taxa ({artigo 71.º, n.º 7, do Estatuto dos Benefícios Fiscais|ebf71}) foi revogada pela {Lei n.º 56/2023|lei56}, ' +
          'mas a AT continua a aplicá-la a estes donos, também nas rendas depois dessa data ({informação vinculativa, ' +
          'processo 28153, de 25 de setembro de 2026|piv28153}). A AT já mudou de posição: em 2025 só a aplicava às rendas ' +
          'até 2024 de contratos feitos até 6 de outubro de 2023 ({processo 23119|piv23119}). Declaras estas rendas no ' +
          'quadro 4.1, e indicas a linha no quadro 6A ({instruções do quadro 6A|anexoF}).',
      ] },
    ] },
    { grupo: 'Rendas isentas', blocos: [
      { p: 'Algumas rendas estão isentas de IRS. No modelo do Anexo F em vigor, as que têm quadro próprio ' +
        'declaram-se na mesma no quadro 4.1, e o contrato identifica-se no 6D, no 6F ou no 6H ({instruções desses ' +
        'quadros do Anexo F|anexoF}):' },
      { info: [
        'As dos contratos do Programa de Apoio ao Arrendamento, que nasceu como Programa de Arrendamento Acessível ' +
          '({Decreto-Lei n.º 68/2019, artigo 20.º|dl68a20}), e as dos ' +
          'programas municipais de arrendamento a custos acessíveis ou de alojamento estudantil, depois de a isenção ' +
          'ser reconhecida ({artigo 71.º-A, n.os 3 a 6, do Estatuto dos Benefícios Fiscais|ebf71a}). Identificam-se no ' +
          'quadro 6D. O {Decreto-Lei n.º 68/2019|dl68} foi revogado com efeitos a 1 de setembro de 2026, a mesma data em que ' +
          'o Regime Simplificado de Arrendamento Acessível começou a produzir efeitos ({Decreto-Lei n.º 97/2026, ' +
          'artigos 17.º|dl97a17} e {18.º, n.º 1|dl97a18}), mas os contratos do programa que estavam em vigor à data de ' +
          'entrada em vigor do Regime Simplificado mantêm os efeitos fiscais ({artigo 15.º, n.º 2, do mesmo ' +
          'decreto-lei|dl97a15}). Se o teu contrato é de 2026, confirma com a AT se está abrangido.',
        'As dos contratos do Regime Simplificado de Arrendamento Acessível, desde 1 de setembro de 2026, se o ' +
          'contrato cumprir as condições dele, entre elas a renda até ao limite da tipologia no concelho, que a ' +
          '{Portaria n.º 454/2026/1|portaria454} fixou, e se o submeteres ao Instituto da Habitação e da Reabilitação Urbana (IHRU) até 15 de janeiro do ano seguinte ao da ' +
          'celebração ({Decreto-Lei n.º 97/2026, anexo III, artigos 4.º e 6.º|dl97x3}). O modelo do Anexo F em vigor ainda ' +
          'não tem código para ele no quadro 6D: confirma o quadro nas instruções do modelo do teu ano.',
        'As de um imóvel que passou do alojamento local para arrendamento para habitação permanente, se o ' +
          'alojamento local estava registado e afeto a esse fim até 31 de dezembro de 2022 e o contrato foi ' +
          'celebrado e inscrito no Portal das Finanças até 31 de dezembro de 2024. Estão isentas até às rendas de ' +
          '2029, e o imóvel identifica-se no quadro 6F ({artigo 74.º-A do Estatuto dos Benefícios Fiscais|ebf74a}).',
        'As dos contratos de arrendamento para habitação celebrados antes do Regime do Arrendamento Urbano (o RAU, ' +
          'do {Decreto-Lei n.º 321-B/90|dl321b}) e sujeitos ao regime dos {artigos 35.º|nrau35} ou {36.º do Novo ' +
          'Regime do Arrendamento Urbano|nrau36}, enquanto o contrato durar. Não são todos os contratos antigos: só os que ficaram ' +
          'nesse regime. Identificam-se no quadro 6H ({artigo 46.º-A do Estatuto dos Benefícios Fiscais|ebf46a}).',
      ] },
      // N151 (2026-11-23): os benefícios fiscais caem com dívidas por regularizar (EBF, artigo 14.º). KAN-433
      // (2026-12-19): o momento é o do n.º 7: a dívida do fim do ano que se mantém no fim do prazo da audição da
      // liquidação do IRS (alínea a)) e, na Segurança Social, a situação na consulta (alínea d))
      { p: 'Os benefícios fiscais — as isenções, a taxa de 10 % das rendas moderadas e os dos quadros 6A a 6C, ' +
        'que vês na parte 3 — só valem num ano em que não tiveres dívidas por regularizar às Finanças nem à Segurança ' +
        'Social, contadas assim: os impostos por pagar no fim do ano que continuem por pagar quando acaba o prazo para ' +
        'te pronunciares sobre a liquidação do IRS desse ano, e as contribuições à Segurança Social por regularizar ' +
        'quando a tua situação é consultada. Contam as dívidas sem reclamação, impugnação ou ' +
        // o verificador (2026-12-19): a garantia «quando exigível» (n.º 5, b)), e a dívida num plano de prestações
        // cumprido não está em incumprimento (n.º 5, a))
        'oposição com garantia, quando a lei a exige, e fora de um plano de prestações autorizado que estejas a ' +
        'cumprir ({artigo 14.º, n.os 5 a 7, do Estatuto dos Benefícios Fiscais|ebf14}). Se pagares o ' +
        'imposto em dívida até ao fim desse prazo, não perdes o benefício.' },
    ] },
    { grupo: 'Os contratos longos', blocos: [
      { p: 'Num contrato de arrendamento para habitação permanente, a taxa autónoma baixa quanto mais longo for o ' +
        'contrato ({artigo 72.º, n.os 3 a 5|cirs72}):' },
      { info: [
        'De 5 a menos de 10 anos: menos 10 pontos percentuais, e menos 2 por cada renovação com a mesma duração, até ' +
          'mais 10 pontos.',
        'De 10 a menos de 20 anos: menos 15 pontos percentuais.',
        '20 anos ou mais: menos 20 pontos percentuais.',
      ] },
      // N095 (2026-11-23): o regime de 2019 dos contratos de antes de 7 de outubro de 2023, o recálculo na
      // renovação (o exemplo é o do ofício-circulado, ponto 8) e o n.º 24
      { p: 'Estas são as reduções da {Lei n.º 56/2023|lei56}, a partir dos 25 %, para os contratos celebrados ou renovados ' +
        'desde 7 de outubro de 2023. Um contrato celebrado ou renovado de 1 de janeiro de 2019 a 6 de outubro de 2023 ' +
        'mantém as reduções do regime anterior, que contavam a partir dos 28 %, até à renovação seguinte ({Lei ' +
        'n.º 56/2023, artigo 50.º, n.º 7|lei56a50}): 23 % num contrato de 5 a menos de 10 anos, por exemplo. Os de 2 a menos ' +
        'de 5 anos, que no regime novo deixaram de ter redução, mantêm a taxa que tinham, se for mais baixa do que ' +
        '25 %, até ao fim do prazo ou à renovação ({artigo 50.º, n.º 8|lei56a50}). Na primeira renovação desde 7 de outubro de ' +
        '2023, a redução conta-se de novo a partir dos 25 %, como se o contrato tivesse sido feito já no regime ' +
        'novo: um contrato de 5 anos de 2019, renovado em 2024 por mais 5, fica com 13 % (25 %, menos 10 pontos ' +
        'e menos 2 pela renovação) ({Ofício-Circulado n.º 20268, de 12 de março de 2024, pontos 4 e 6 a 8|oc20268}).' },
      { p: 'Num contrato novo com uma destas reduções, se a renda for inferior, em pelo menos 5 pontos percentuais, à ' +
        'do contrato anterior sobre o mesmo imóvel, a taxa desce mais 5 pontos ({artigo 72.º, n.º 24|cirs72}). No Anexo F, ' +
        'indicas as duas rendas no quadro 4.2B ({instruções do quadro 4.2B|anexoF}).' },
      { p: 'A redução não vale para os contratos de arrendamento habitacional feitos desde 1 de janeiro de 2024 cuja ' +
        'renda mensal exceda em 50 % os limites gerais de preço de renda por tipologia e concelho ({artigo 72.º, ' +
        'n.º 23|cirs72}). Até 31 de agosto de 2026 esses limites eram os da {Portaria n.º 176/2019|portaria176}. Desde 1 de ' +
        'setembro de 2026 são os limites máximos de renda do Regime Simplificado de Arrendamento Acessível, que a ' +
        '{Portaria n.º 454/2026/1|portaria454} fixou ({Decreto-Lei n.º 97/2026, artigo 14.º, alínea b)|dl97a14}); até ela ' +
        'entrar em vigor, a 14 de outubro de 2026, valeram ainda os valores da {Portaria n.º 176/2019|portaria176} ' +
        '({Portaria n.º 454/2026/1, artigo 7.º, n.º 3|portaria454a7}). No Anexo F, confirmas isto no quadro 4.2C, para os contratos que declaras no 4.2.' },
      { p: 'Se o contrato acabar antes do prazo por causa tua, senhorio, perdes as reduções desde o início do contrato ' +
        'ou da renovação. No ano em que acabou, declaras isso, para pagares a diferença com juros compensatórios ' +
        '({artigo 72.º, n.º 20|cirs72}).' },
      { p: 'Para teres direito à redução, além de comunicares o contrato na declaração Modelo 2 do Imposto do Selo, ' +
        'indicas no Portal das Finanças, até 15 de fevereiro do ano seguinte, quando começou e quanto dura o ' +
        'contrato, e mais tarde as renovações e o fim dele ({Portaria n.º 110/2019|portaria110}, nas {instruções do ' +
        'Anexo F|anexoF}).' },
    ] },
    { grupo: 'Ou o englobamento', blocos: [
      { p: 'Em vez da taxa autónoma, podes optar por englobar as rendas: juntam-se aos teus outros rendimentos e ' +
        'pagam as taxas gerais do {artigo 68.º|cirs68} ({artigo 72.º, n.º 13|cirs72}; {instruções do quadro 6G do ' +
        'Anexo F|anexoF}).' },
      { p: 'Se escolheres englobar, entram todas as rendas da categoria F desse ano, e não só as de um imóvel ' +
        '({artigo 22.º, n.º 5|cirs22}).' },
      // KAN-205 (2026-12-03): as rendas isentas que, ao englobar, contam para a taxa dos outros rendimentos
      { p: 'E entram também as rendas isentas do Regime Simplificado de Arrendamento Acessível, do Programa de ' +
        'Apoio ao Arrendamento (os contratos que se mantêm) e dos programas municipais de arrendamento a custos ' +
        'acessíveis ou de alojamento estudantil: não pagam imposto, mas contam, sem deduções, para a taxa a ' +
        'aplicar aos teus outros rendimentos ({artigo 22.º, n.os 4 e 7|cirs22}; {Decreto-Lei n.º 97/2026, anexo ' +
        'III, artigo 6.º, n.º 2|dl97x3}, e {artigo 15.º, n.º 2|dl97a15}; {Decreto-Lei n.º 68/2019, artigo 20.º, ' +
        'n.º 2|dl68a20}; {artigo 71.º-A, n.º 3, do Estatuto dos Benefícios Fiscais|ebf71a}). Nos programas ' +
        'municipais, o {n.º 8 do mesmo artigo|ebf71a} repete a regra sem falar da opção: se tens rendas destes ' +
        'programas e não englobas, confirma com a AT.' },
    ] },
    { fonte: 'cirs72', texto: 'Fonte principal: artigo 72.º do Código do IRS, Diário da República.' },
  ] },

  { id: 'onde-declarar', titulo: 'Onde declaras', blocos: [
    { p: 'É tudo pela Internet, no Portal das Finanças: a declaração Modelo 3 e os anexos, como o Anexo F, só se ' +
      'entregam por transmissão eletrónica de dados ({Portaria n.º 104/2026/1, artigos 2.º e 3.º|portaria104a2}).' },
    { ir: 'Entregar o IRS no Portal das Finanças', fonte: 'entrega' },
    { p: 'Para entrar, usas o teu NIF e a senha de acesso, ou a Autenticação.gov, com a Chave Móvel Digital ou o ' +
      'Cartão de Cidadão. Se ainda não tens senha, registas-te no Portal e pedes uma ({folheto da AT sobre o acesso ' +
      'ao Portal|senhas}).' },
    { fonte: 'portaria104a2', texto: 'Fonte principal: Portaria n.º 104/2026/1, artigos 2.º e 3.º, Diário da República.' },
  ] },

  { id: 'como-preencher', titulo: 'Como preenches', blocos: [
    { p: 'No Anexo F da declaração Modelo 3, declara:' },
    { cond: [
      'As rendas pelo valor bruto, sem descontar antes os gastos.',
      'Os gastos à parte, cada um no seu campo e no imóvel certo.',
      'Só a tua parte: a da tua quota no imóvel, e só do imóvel, ou da parte dele, que esteve mesmo arrendada.',
      'As obras nas partes comuns no campo de conservação e manutenção, e não como uma simples quota de condomínio, ' +
        'quando a despesa foi mesmo uma obra.',
    ] },
    { grupo: 'Linha a linha', blocos: [
      { p: 'Cada prédio vai numa linha própria, e cada fração em separado, mesmo que sejam do mesmo contrato. Um ' +
        'prédio que não deu rendas no ano não se declara. Em cada linha indicas:' },
      { info: [
        'O número do contrato, que vem da declaração Modelo 2 do Imposto do Selo (ou do registo do contrato no Portal ' +
          'das Finanças, se for anterior a 1 de abril de 2015), e a data de início.',
        // D137 (2026-11-17): de que caderneta, e a reposição das freguesias. KAN-361 (2026-12-19): as letras não são
        // «desde 2025»: a tabela da AT tem-nas nas uniões de antes da reposição (0302FE) e nas freguesias repostas (D136)
        'A identificação matricial: o código da freguesia, de seis caracteres (quatro algarismos e dois algarismos ou, ' +
          'nalgumas freguesias, duas letras, como mostra a {tabela de correspondência das freguesias da AT|reposicao}), ' +
          'que está nos documentos de cobrança do ' +
          'IMI, o tipo de prédio (U, urbano, ou R, rústico), o artigo e a fração. Copia-os da caderneta predial ' +
          'atual, que obténs no Portal das Finanças, ou da nota de cobrança do IMI mais recente.',
        'Em outubro de 2025 foram repostas cerca de 300 freguesias que estavam agregadas em uniões de freguesias, ' +
          'e os prédios delas passaram para as freguesias repostas ({Lei n.º 25-A/2025|lei25a}; {AT, reposição das ' +
          'freguesias agregadas|reposicao}). Se o teu prédio era de uma união de freguesias, o código e o artigo podem ter ' +
          'mudado, e a caderneta da compra ou uma nota do IMI antiga trazem os de antes. O IMI de cada ano ' +
          'liquida-se com as matrizes a 31 de dezembro ({artigo 113.º, n.º 1, do Código do IMI|cimi113}): a nota do IMI de ' +
          '2025, que pagas em 2026, já traz os novos.',
        'O titular das rendas: A ou B, a posição de cada um no rosto da declaração (o sujeito passivo A no quadro ' +
          '3, o B no quadro 5A), ou o código do dependente (D1, D2…). O B só existe quando há casamento ou união ' +
          'de facto e optam pela tributação conjunta. Aí a declaração é uma só, com as rendas de todo o agregado, as ' +
          'tuas e as do teu cônjuge também, cada linha ' +
          'com a letra de quem é titular delas ({artigo 59.º, n.º 2, alínea a)|cirs59}; {instruções do quadro 3 e da ' +
          'coluna Titular do Anexo F|anexoF}).',
        'As rendas pelo valor ilíquido (a renda do recibo, antes da retenção, da comissão e de descontos), pagas ' +
          'ou colocadas à tua disposição no ano, e a natureza: 07 no arrendamento habitacional, 06 no não ' +
          'habitacional.',
        'As retenções na fonte de IRS feitas sobre essas rendas.',
        'O NIF português do inquilino ou, se ele não o tiver, o código do país.',
        // N094 (2026-11-23): o IMI e o selo pelo ano em que o prédio deu rendas, sem o período (artigo 41.º, n.º 5)
        'Os gastos suportados e pagos no ano, enquanto o prédio esteve arrendado, cada um na sua coluna: conservação ' +
          'e manutenção, condomínio, IMI, imposto do selo, taxas autárquicas e outros. O IMI e o imposto do selo são ' +
          'a exceção: contam os que pagaste no ano, mesmo com o prédio vazio, desde que ele tenha dado rendas ' +
          'tributadas nesse ano ({artigo 41.º, n.º 5|cirs41}; vê a parte 4).',
        'As obras de conservação e manutenção pagas nos 24 meses antes do arrendamento, nas colunas próprias, só no ' +
          'ano em que o arrendamento começa.',
      ] },
    ] },
    // D112, D113 (2026-11-17): a renda é a do recibo, e o que fica pelo caminho é gasto, se for
    { grupo: 'Quando a renda não chega inteira', blocos: [
      { p: 'Declaras a renda do recibo, antes da retenção, da comissão e de descontos: a que o inquilino paga, ou ' +
        'que fica à tua disposição, e não só o que chega à tua conta ({artigo 8.º, n.º 1|cirs8}; {instruções do ' +
        'quadro 4.1 do Anexo F|anexoF}).' },
      { info: [
        'Se uma imobiliária ou gestora cobra a renda em teu nome e te transfere o resto, declaras a renda inteira, e a ' +
          'comissão dela é um gasto, na coluna de outros, com os documentos que a ligam ao contrato e ao imóvel ' +
          '({artigo 41.º, n.º 1|cirs41}; {informação vinculativa, processo 615/2016|piv615}).',
        'Se o inquilino pagou uma obra e a descontou na renda, declaras a renda inteira. A obra só se deduz se for ' +
          'de conservação ou manutenção e tiveres a fatura em teu nome; uma melhoria não se deduz ({artigo 41.º, ' +
          'n.os 1 e 9|cirs41}).',
      ] },
    ] },
    { grupo: 'A caução', blocos: [
      { p: 'Para a AT, a caução que recebes do inquilino é renda do ano em que a recebes: entra nas rendas desse ano, ' +
        'na linha do contrato ({Ofício-Circulado n.º 20256, de 7 de junho de 2023, ponto 4|oc20256}). E passas recibo de ' +
        'renda eletrónico dela, como das outras rendas ({Portaria n.º 98-A/2015, artigo 5.º, n.º 1|portaria98a5}).' },
      { p: 'Quando a devolves ao inquilino, o que devolves pode ser abatido como gasto no Anexo F do ano em que o ' +
        'devolves (o {mesmo ofício-circulado, ponto 6|oc20256}).' },
    ] },
    { grupo: 'O quadro de cada contrato', blocos: [
      { p: 'No modelo do Anexo F em vigor desde janeiro de 2025, que a {Portaria n.º 104/2026/1|portaria104} manteve:' },
      { info: [
        'Quadro 4.1: os contratos sem redução de taxa pela duração.',
        'Quadro 4.2: os contratos para habitação permanente com essa redução, celebrados ou renovados desde 1 de ' +
          'janeiro de 2019, com o quadro 4.2A preenchido (as datas do contrato e da última renovação). Um contrato ' +
          'celebrado desde 1 de janeiro de 2024 com a renda acima do limite do {artigo 72.º, n.º 23|cirs72}, vai para o 4.1.',
        // D118 (2026-11-17)
        'Quadro 4.3: o direito real de habitação duradoura ({Decreto-Lei n.º 1/2020|dl1}): a prestação mensal que o ' +
          'morador te paga, com a taxa reduzida em 20 pontos, como nos contratos de 20 anos ou mais ({artigo 72.º, ' +
          'n.º 5|cirs72}; {instruções do quadro 4.3|anexoF}).',
        'Quadro 6G: a opção pelo englobamento (campo 06).',
      ] },
      { p: 'Se sair um modelo novo para o ano das tuas rendas, confirma os quadros nas instruções dele.' },
    ] },
    { grupo: 'Os outros quadros', blocos: [
      { p: 'Conforme o teu caso, há outros quadros a preencher ({instruções do Anexo F|anexoF}):' },
      { info: [
        'Quadro 4.4: as rendas que pagas pela tua nova habitação própria e permanente, a mais de 100 km da casa que ' +
          'arrendaste, se esta foi a tua habitação própria e permanente durante pelo menos 12 meses e os dois ' +
          'contratos estão registados no Portal das Finanças. Abatem às rendas brutas de arrendamento habitacional, até ao valor ' +
          'delas ({artigo 41.º, n.º 8|cirs41}; vê a parte 4).',
        'Quadro 5: a sublocação. Se arrendas um imóvel de outra pessoa e o subarrendas, declaras aqui a renda que recebes e ' +
          'a que pagas ao senhorio, e não no 4.1 nem no 4.2.',
        'Quadros 6D, 6F e 6H: os contratos com rendas isentas, que declaraste no quadro 4.1 (vê «Rendas isentas», ' +
          'na parte 1).',
        // KAN-461: o subarrendamento isento (instruções do quadro 6E do Anexo F)
        'Quadro 6E: os subarrendamentos isentos, num imóvel que arrendas e subarrendas, de um programa municipal de ' +
          'arrendamento acessível ou de alojamento estudantil (e, desde setembro de 2026, do Regime Simplificado de Arrendamento Acessível, o RSAA): indicas o número do campo ' +
          'do quadro 5 onde ficou a renda (5001, 5002 e por aí fora), a identificação matricial, o n.º do contrato e o código do programa. Vão ao 6E, ' +
          'e não ao 6D.',
        // D118 (2026-11-17): os benefícios raros, cada um indicado pelos campos do quadro 4.1
        'Quadros 6A, 6B e 6C: benefícios de linhas que declaraste no quadro 4.1. Para dizeres qual é a linha, ' +
          'escreves o número do campo dela (4001, 4002 e por aí fora). No 6A, o imóvel reabilitado com a taxa de 5 % (vê «A taxa», na parte 1). No 6B, um prédio ' +
          'arrendado que o município reconheceu como loja com história ({Lei n.º 42/2017|lei42}): as obras de conservação ' +
          'e manutenção dos 24 meses antes do arrendamento contam 110 % ({artigo 59.º-I, n.º 2, do Estatuto dos ' +
          'Benefícios Fiscais|ebf59i}). No 6C, um prédio rústico florestal arrendado a uma entidade ou unidade de gestão ' +
          'florestal reconhecida: as rendas contam 50 %, nos arrendamentos feitos até 31 de dezembro de 2020 e ' +
          'durante 12 anos a contar do ano do contrato, com o artigo em vigor até 31 de dezembro de 2026 ({artigo ' +
          '59.º-G, n.os 11, 14 e 15, do Estatuto dos Benefícios Fiscais|ebf59g}).',
        'Quadro 8: as rendas de anos anteriores que recebeste no ano, e que já estão no valor da linha. Se quiseres ' +
          'usar o {artigo 74.º|cirs74}, indicas de que ano é cada uma: no 8A, se englobares, e o valor reparte-se pelos ' +
          'anos a que respeita ({artigo 74.º, n.º 1|cirs74}); ou no 8B, se em vez disso entregares declarações de ' +
          'substituição desses anos, até ao quinto ano anterior ao do pagamento ({artigo 74.º, n.º 3|cirs74}). O 8B escolhe-se na declaração do ano em que recebeste as rendas, e as ' +
          'declarações de substituição entregam-se até 30 dias depois do fim do prazo dela, ou seja, até 30 de ' +
          'julho do ano em que a entregas ({artigo 74.º, n.os 7 e 8|cirs74}; {artigo 60.º, n.º 2|cirs60}).',
        'Quadro 9: o Adicional ao IMI (AIMI) dos prédios que te deram rendas. Não entra nos gastos da linha, mas abate-se ' +
          'ao imposto, até a um limite: indicas cada prédio, com o valor patrimonial tributário, e os totais da ' +
          'liquidação do AIMI ({artigo 78.º, n.º 1, alínea l), do Código do IRS|cirs78}; {artigo 135.º-I do Código do ' +
          'IMI|cimi135i}).',
        // N155 (2026-11-23): também os do Programa de Apoio ao Arrendamento e dos programas municipais, com isenção
        'Quadro 10: os contratos para habitação permanente que tiveram redução de taxa, e os do Programa de Apoio ao ' +
          'Arrendamento ({Decreto-Lei n.º 68/2019|dl68}) ou de um programa municipal com isenção, que acabaram ou saíram do ' +
          'programa, com a data e o motivo ({instruções do quadro 10|anexoF}).',
      ] },
    ] },
    { grupo: 'Se os gastos passarem as rendas', blocos: [
      { p: 'O resultado negativo das rendas de um ano não se perde: abate ao resultado positivo das rendas dos seis anos ' +
        'seguintes ({artigo 55.º, n.º 1, alínea b)|cirs55}). Perdes esse direito se os prédios desses gastos não derem ' +
        'rendas durante pelo menos 36 meses, seguidos ou não, nos cinco anos seguintes ({artigo 55.º, n.º 8|cirs55}).' },
    ] },
    { grupo: 'Depois de entregares', blocos: [
      { p: 'A AT pode pedir-te os documentos do que declaraste durante os quatro anos seguintes ao ano a que respeitam. ' +
        'Tens 15 dias para os apresentar, ou 25 se explicares que te é difícil obtê-los ({artigo 128.º|cirs128}).' },
    ] },
    { grupo: 'O que mudou em 2025', blocos: [
      { info: [
        'Desde 1 de julho de 2025, não há retenção na fonte sobre as rendas quando o valor de cada retenção seria ' +
          'inferior a 25 € ({artigo 101.º-B, n.º 1, alínea d)|cirs101b}, na redação do {Decreto-Lei n.º 49/2025|dl49}).',
        // N029, N093, N030 (2026-11-23): sem recibo nas rendas de um arrendamento rural (o Modelo 44 delas é uma
        // opção) e nas da categoria B (o documento é o da atividade); e a outra hipótese da dispensa do n.º 2
        'Desde 1 de julho de 2025, a declaração anual das rendas (Modelo 44) entrega-se até ao fim de fevereiro do ' +
          'ano seguinte, e já não até ao fim de janeiro ({artigo 115.º, n.º 5, alínea b)|cirs115}, na mesma redação). Não é ' +
          'uma escolha: o recibo de renda eletrónico de cada renda é obrigatório, salvo nas rendas de um arrendamento ' +
          'rural (agrícola, florestal ou de campanha) e nas que tributas na categoria B, que levam a fatura, a ' +
          'fatura-recibo ou o recibo da tua atividade ({artigo 115.º, n.º 1, alínea a)|cirs115}). E o Modelo 44 é só de quem ' +
          'está dispensado dele e não o passa — quem não tem nem é obrigado a ter caixa postal eletrónica e, no ano ' +
          'anterior, não recebeu mais de duas vezes o indexante dos apoios sociais (IAS) em rendas (ou não as recebeu e não conta passar esse ' +
          'valor), ou quem tinha 65 anos ou mais a 31 de dezembro do ano anterior ({Portaria n.º 98-A/2015, artigos ' +
          '5.º e 8.º|portaria98a}). As rendas de um arrendamento rural podes declará-las no Modelo 44, se quiseres; isso não te ' +
          'dispensa dos recibos das outras rendas ({artigo 5.º, n.º 3, alínea a)|portaria98a5}, e {artigo 8.º, n.º 4, ' +
          'da mesma portaria|portaria98a8}).',
        'Desde 1 de agosto de 2025, se não comunicares o contrato à AT no prazo, o inquilino pode comunicá-lo ele. A obrigação ' +
          'continua a ser tua ({artigo 60.º, n.os 1 e 4, do Código do Imposto do Selo|cis60}; {Portaria n.º ' +
          '106/2025/1|portaria106}).',
      ] },
      { p: 'O que não mudou: podes dispensar a retenção se previres receber menos de 15 000 € de rendas no ano, ' +
        'o limite do {artigo 53.º do Código do IVA|civa53}. Para isso, escreves no recibo «Sem retenção, nos termos do n.º 1 do ' +
        'artigo 101.º-B do Código do IRS.» Não o podes fazer se, no ano anterior, recebeste esse valor ou mais ({artigo ' +
        '101.º-B, n.os 1 a 3|cirs101b}).' },
    ] },
    { fonte: 'anexoF', texto: 'Fonte principal: instruções de preenchimento do Anexo F, AT.' },
  ] },

  { id: 'deducoes', titulo: 'As deduções', intro: [
    'Aqui vês o que a lei te deixa abater às rendas, o que não deixa e os documentos que deves guardar de cada imóvel.',
    'Seguimos a redação atual do {artigo 41.º do Código do IRS|cirs41}, publicada pela Autoridade Tributária e Aduaneira ' +
      '(AT), e as informações vinculativas da AT. Quando uma despesa não está claramente coberta pela lei, nem por ' +
      'uma orientação concreta da AT, dizemos-te que é duvidosa, em vez de a darmos como certa.',
  ], seccoes: DEDUCOES },

  { id: 'fontes', titulo: 'As fontes oficiais', blocos: [{ fontes: true }] },
];

/* O guia do IRS no formato de todos os guias (o contrato em
   .unlazy/guias-rendas/PLAN.md, «Os dados de um guia»), para o mesmo
   desenho (paginaGuia) o servir como serve os outros. Os textos são os de
   antes de 2026-12-02, tal e qual: a introdução leva a quebra de linha que a
   página sempre teve, porque o corpo (da introdução ao aviso do fim) tem
   de sair igual, byte a byte. O aviso do fim é o `aviso`, com o da
   Declaração por baixo (`destaque`), à letra. */
export const GUIA_IRS = {
  slug: 'declarar-rendas',
  h1: H1,
  descricao: DESCRICAO,
  nomeCurto: NOME_CURTO,
  chapeu: 'Guia · IRS do senhorio',
  sub: 'Se tens de declarar as rendas no IRS, como o fazes e que despesas podes deduzir.',
  paraQuem: 'Para ti, se és residente em Portugal e recebes rendas de imóveis em Portugal, que declaras como rendimentos ' +
    'prediais, da categoria F, sem teres escolhido as regras da categoria B. As de um imóvel fora de Portugal vão ao ' +
    'Anexo J.',
  publicado: GUIA_PUBLICADO,
  revisto: GUIA_REVISTO,
  intro: 'Começas por ver se tens de declarar, depois onde e como, e no fim o que podes deduzir. Tudo o que\n  aqui está ' +
    'vem da lei ou da Autoridade Tributária e Aduaneira (AT), e tens as fontes oficiais no fim.',
  partes: GUIA,
  // a resposta curta, por baixo do h1, e as perguntas frequentes, antes das fontes e no FAQPage
  // (KAN-213; as perguntas 1, 3, 4 e 5 com o KAN-205): o texto da folha 2.1, 2026-12-03
  resposta: 'As rendas de um imóvel em Portugal declaram-se no IRS do ano seguinte, de 1 de abril a 30 de junho, ' +
    'no Modelo 3, com o Anexo F ({artigo 57.º do Código do IRS|cirs57}; {artigo 60.º, n.º 1|cirs60}). Pagam uma ' +
    'taxa autónoma, à parte dos teus outros rendimentos, de 25 % no arrendamento habitacional e de 28 % no não habitacional, mais baixa nos contratos longos ' +
    '({artigo 72.º|cirs72}) e nas rendas moderadas de contratos só para habitação ({artigo 45.º-C do Estatuto dos ' +
    'Benefícios Fiscais|ebf45c}), ou as taxas gerais, se optares por englobar, ou seja, por juntá-las aos teus outros rendimentos ({artigo 72.º, n.º 13|cirs72}). Abates às rendas os ' +
    'gastos que pagaste para as obter, como o IMI, o imposto do selo, o condomínio, o seguro de renda e as obras de ' +
    'conservação e manutenção, com os documentos que o provam ({artigo 41.º|cirs41}).',
  perguntas: [
    // KAN-205: NOVA — o Martinho verifica
    { p: '«Atualização da renda superior a 1,02?»: o que respondo no Anexo F?',
      // KAN-205-1 (2026-12-03): as respostas que enumeram são listas, com o mesmo texto partido
      r: [
        { p: 'As {instruções do Anexo F|anexoF} pedem a resposta nos contratos que já estavam em vigor antes de 1 de janeiro de 2022, e ' +
          'sempre sobre as rendas devidas e pagas em 2023, seja qual for o ano que declaras:' },
        { info: [
          '01 (Sim) se foram atualizadas com um coeficiente acima de 1,02.',
          '02 (Não) se o coeficiente foi de 1,02 ou menos, ou se a renda não subiu.',
        ] },
        { p: 'A pergunta vem de 2023, o ano em que a lei fixou o coeficiente de ' +
          'atualização em 1,02 ({Lei n.º 19/2022, artigo 2.º|lei19a2}): nesses contratos, as rendas de 2023 que não ' +
          'subiram mais do que isso podiam ter um apoio no IRS, nas condições do {artigo 3.º da mesma lei|lei19a3}: o ' +
          'rendimento, já depois das deduções, multiplicado por um coeficiente menor do que 1, como 0,90. Num contrato mais ' +
          'recente as {instruções|anexoF} não dizem o que assinalar: se o Portal te pedir resposta, confirma com a AT.' },
      ] },
    // KAN-205: as regras já estão na parte 4; a frase do Rendorium é a app (web/app/dados.js:IRS_COLUNAS)
    { p: 'O que conta como «conservação e manutenção» no Anexo F?',
      r: [
        { p: 'Os gastos que mantêm ou repõem o imóvel, pagos por ti no tempo em que esteve arrendado e com os ' +
          'documentos que o provam ({artigo 41.º, n.os 1 e 9|cirs41}; {instruções do Anexo F|anexoF}), como:' },
        { info: [
          'A pintura.',
          'A reparação de paredes, tetos, pavimentos, telhado e infiltrações, da canalização e da instalação elétrica.',
          'A reparação ou a troca das portas e janelas do imóvel.',
          'A inspeção do gás.',
        ] },
        { p: 'A lista e os casos que a AT já respondeu estão em {As deduções|#deducoes}. Não contam os móveis nem os ' +
          'eletrodomésticos, uma obra que amplia ou valoriza o imóvel pode não contar, e as obras dos 24 meses antes do ' +
          'arrendamento têm colunas próprias ({artigo 41.º, n.os 1 e 7|cirs41}).' },
        { p: 'No Rendorium, cada despesa que registas fica no imóvel a que pertence, e o resumo do Anexo F leva-a à ' +
          'coluna da sua categoria, diz-te quando não é dedutível ou pede-te que a confirmes.' },
      ] },
    // KAN-213 (sugestões do Google: «rendimentos prediais retenção na fonte»): NOVA — o Martinho verifica
    { p: 'As rendas têm retenção na fonte?',
      r: [
        { p: 'Só quando o inquilino é uma entidade que tem, ou deve ter, contabilidade organizada, como uma empresa:' },
        { info: [
          'Retém 25 % da renda ilíquida quando a paga, ou 10 % nas rendas com a taxa de 10 % das rendas moderadas ' +
            '({artigo 101.º, n.os 1 e 8, do Código do IRS|cirs101}).',
          'Não retém quando a retenção seria inferior a 25 € ({artigo 101.º-B, n.º 1, alínea d)|cirs101b}).',
        ] },
        { p: 'O que te retiveram declara-lo no Anexo F, na linha do contrato ({instruções do Anexo F|anexoF}). Se ' +
          'previres receber no ano menos do que o limite do {artigo 101.º-B, n.º 1, alínea a)|cirs101b} e no ano ' +
          'anterior não o atingiste, podes dispensar a retenção com a menção que a lei pede no recibo (o valor e a ' +
          'menção estão na parte 3, em «O que mudou em 2025»).' },
      ] },
    // KAN-205: declarar já estava no guia; a retenção é NOVA — o Martinho verifica
    { p: 'A caução declara-se no IRS? E tem retenção na fonte?',
      r: 'Declara-se: para a AT, a caução é renda do ano em que a recebes, e entra nas rendas desse ano, na ' +
        'linha do contrato ({Ofício-Circulado n.º 20256, ponto 4|oc20256}). Tem retenção na fonte se o inquilino ' +
        'for uma entidade que tem, ou deve ter, contabilidade organizada, que retém sobre ela como sobre as rendas, em regra 25 % ' +
        '({ponto 5 do mesmo ofício|oc20256}; {artigo 101.º, n.º 1, alínea e), do Código do IRS|cirs101}). ' +
        'Quando a devolves, o que devolves pode ser abatido como gasto no Anexo F desse ano, e a retenção que ' +
        'houve já contou no ano em que a recebeste ({ponto 6 do mesmo ofício|oc20256}).' },
    // KAN-205: NOVA — o Martinho verifica
    { p: 'Um não residente paga IRS pelas rendas de uma casa em Portugal?',
      r: 'Sim: as rendas de um imóvel em Portugal são rendimentos obtidos cá, mesmo que vivas fora ({artigo ' +
        '18.º, n.º 1, alínea h), do Código do IRS|cirs18}), e declara-las no Modelo 3, com o Anexo F, ' +
        'assinalando no quadro 8B do rosto que és não residente ({instruções do rosto do Modelo 3|rosto}). Se ' +
        'vives fora da União Europeia e do Espaço Económico Europeu, a lei pede-te um representante fiscal em ' +
        'Portugal, cujo NIF indicas no mesmo quadro ({artigo 130.º do Código do IRS|cirs130}): confirma com a AT ' +
        'se o teu caso o dispensa. ' +
        'Pagam as mesmas taxas autónomas, 25 % no arrendamento habitacional e 28 % no não habitacional ({artigo ' +
        '72.º, n.os 1 e 2|cirs72}). O englobamento por opção é só dos residentes (quem reside noutro país da União ' +
        'Europeia ou do Espaço Económico Europeu tem opções próprias no quadro 8B), e o resto deste guia é ' +
        'escrito para residentes: confirma o teu caso com a AT ({artigo 72.º, n.os 13 e 15|cirs72}).' },
    // KAN-213 (sugestões do Google: «simulador englobamento») e a correção (b) do KAN-205: NOVA — o Martinho verifica
    { p: 'Compensa englobar as rendas no IRS?',
      r: [
        { p: 'Depende dos teus outros rendimentos: ao englobar, as rendas, depois das deduções, juntam-se a eles e ' +
          'pagam as taxas gerais, por escalões, em vez da taxa autónoma, e a opção vale para todas as rendas da ' +
          'categoria F do ano ({artigo 22.º, n.os 1 e 5|cirs22}; {artigo 68.º|cirs68}; {artigo 72.º, n.º ' +
          '13|cirs72}). Faz a conta aos dois cenários antes de escolher.' },
        { p: 'Se tens rendas isentas por um destes regimes, ao englobar elas entram também, não para pagarem imposto, ' +
          'mas para determinar a taxa dos teus outros rendimentos ({artigo 22.º, n.os 4 e 7|cirs22}; {Decreto-Lei n.º 97/2026, ' +
          'anexo III, artigo 6.º, n.º 2|dl97x3}, e {Decreto-Lei n.º 97/2026, artigo 15.º, n.º 2|dl97a15}; ' +
          '{Decreto-Lei n.º 68/2019, artigo 20.º, n.º 2|dl68a20}; {artigo 71.º-A, n.º 3, do Estatuto dos Benefícios ' +
          'Fiscais|ebf71a}):' },
        { info: [
          'O Regime Simplificado de Arrendamento Acessível.',
          'O antigo Programa de Apoio ao Arrendamento.',
          'Um programa municipal de arrendamento a custos acessíveis ou de alojamento estudantil.',
        ] },
      ] },
  ],
  aviso: {
    titulo: 'Na dúvida, não deduzas',
    paragrafos: [
      'As informações vinculativas que a AT publica mostram como ela leu casos concretos. Se o teu caso for diferente, ' +
        'ou a despesa for fora do comum, não substituem uma informação vinculativa pedida por ti. Se tiveres uma ' +
        'despesa importante que não encaixe bem nas listas de cima, o mais seguro é não a deduzir até teres uma ' +
        'resposta escrita da AT.',
      'Se preparas a declaração com o resumo do IRS do Rendorium, lembra-te:',
    ],
    destaque: IRS_AVISO_GUIA,
  },
  fecho: {
    titulo: 'As rendas e as despesas, imóvel a imóvel',
    texto: 'O Rendorium regista cada renda e cada despesa no imóvel a que pertence, e lembra-te de cada pagamento. ' +
      'Grátis, sem planos.',
  },
  fontes: FONTES,
  calculadora: null,
};

/* Escapa texto para HTML (o conteúdo é nosso, mas um «<» ou um «&» num texto
   futuro não pode partir a página).
   Recebe: t — o texto. Devolve: o texto com & < > " escapados. */
function esc(t) {
  return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/* Um ícone de traço da casa, decorativo (o mesmo desenho de landing.js:icone).
   Recebe: d — o caminho SVG; classe — a classe a somar à .i.
   Devolve: o HTML do <svg>, escondido dos leitores de ecrã. */
export function icone(d, classe) {
  return `<svg class="i ${classe}" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${d}"/></svg>`;
}

/* Uma lista do guia. O sentido (pode, não pode, condição, papel) vai no
   ícone e na classe, e também no texto escondido de cada linha — quem ouve a
   página não vê o visto nem a cruz. Os factos soltos (`info`) levam o mesmo
   ponto das condições: não dizem que se pode nem que não se pode.
   Recebe: tipo — 'sim', 'nao', 'cond', 'info' ou 'doc'; linhas — os textos;
   cx — o guia que se desenha (desenhoDoGuia).
   Devolve: o HTML da <ul>. */
function lista(tipo, linhas, cx) {
  const ponto = '<span class="ponto" aria-hidden="true"></span>';
  const marca = {
    sim: icone(VISTO, 'sim') + '<span class="so-leitor">Podes deduzir: </span>',
    nao: icone(CRUZ, 'nao') + '<span class="so-leitor">Não podes deduzir: </span>',
    doc: icone(VISTO, 'doc'),
    cond: ponto,
    info: ponto,
  }[tipo];
  return `<ul class="lista ${tipo}">
${linhas.map((t) => `      <li>${marca}<span>${comLigacoes(t, cx)}</span></li>`).join('\n')}
    </ul>`;
}

/* Uma ligação para um sítio oficial (o Diário da República ou a AT), com o
   padrão das ligações para fora do guia: abre noutra aba, sem dar a esta
   página acesso à que abre nem lhe dizer de onde se veio (KAN-164).
   Recebe: url — o endereço; html — o conteúdo da ligação, já escapado;
   classe — a classe da <a>, ou nada. Devolve: o HTML da <a>. */
function ligacaoExterna(url, html, classe) {
  return `<a${classe ? ` class="${classe}"` : ''} href="${esc(url)}" target="_blank" rel="noopener noreferrer">${html}</a>`;
}

/* Um texto do guia em HTML, com as referências em ligação no próprio texto
   (KAN-164: cada artigo, diploma, ofício, informação vinculativa e instrução
   leva à fonte). No texto de um guia uma referência escreve-se
   {o que se lê|chave}, com a chave de uma das fontes dele; uma parte da
   própria página, {o que se lê|#chave} (seccaoPorId); outro guia,
   {o que se lê|/guias/<slug>} (ligacaoParaGuia); o resto escapa-se.
   Recebe: t — o texto; cx — o guia que se desenha (desenhoDoGuia).
   Devolve: o HTML; falha alto com uma chave que não existe ou uma chaveta
   que sobrou (a referência ficava sem ligação). */
function comLigacoes(t, cx) {
  const html = esc(t).replace(/\{([^{}|]+)\|(#[a-z0-9-]+|\/guias\/[a-z0-9-]+|[A-Za-z0-9]+)\}/g, (_, texto, id) => {
    if (id[0] === '#') return `<a class="ref" href="#${seccaoPorId(id.slice(1), cx)}">${texto}</a>`;
    if (id[0] === '/') return ligacaoParaGuia(id.slice(CAMINHO_GUIAS.length + 1), texto, cx);
    return ligacaoExterna(fontePorId(id, cx).url, texto, 'ref');
  });
  if (/[{}|]/.test(html)) throw new Error('referência do guia mal escrita: ' + t);
  return html;
}

/* Uma ligação para outro guia, no texto: {o nome do guia|/guias/<slug>}
   (KAN-225, ticket de QA do Martinho: «O nome do guia em referência deve
   ter um link que leva o utilizador para lá. Abre uma nova aba»). Abre
   noutra aba, como as fontes, para quem lê não perder o sítio onde estava;
   é do mesmo sítio, por isso leva só o noopener, sem o noreferrer das
   fontes de fora. O registo vem do index.js (op.guias): este módulo não
   importa o indice.js, que importa daqui o do IRS.
   Recebe: slug — o endereço do guia, depois de /guias/; html — o texto da
   ligação, já escapado; cx — o guia que se desenha.
   Devolve: o HTML da <a>; falha alto sem o registo, com um guia que não
   está no registo (uma ligação para um 404) ou com o próprio guia. */
function ligacaoParaGuia(slug, html, cx) {
  if (!cx.guias) throw new Error('o guia ' + cx.guia.slug + ' liga a outro guia (' + slug + ') sem o registo dos guias (op.guias)');
  if (!cx.guias.some((g) => g.slug === slug)) throw new Error('guia que não existe no registo, citado no guia ' + cx.guia.slug + ': ' + slug);
  if (slug === cx.guia.slug) throw new Error('o guia ' + slug + ' liga a si próprio: usa {texto|#parte}');
  return `<a class="ref" href="${CAMINHO_GUIAS}/${slug}" target="_blank" rel="noopener">${html}</a>`;
}

/* Uma parte ou secção do guia pela chave, para uma ligação dentro da página:
   no texto, {o que se lê|#chave} (KAN-209: o limite de 2027 leva aos casos à
   parte que o explicam). Abre no mesmo separador, sem o rel das externas.
   Recebe: id — a chave da parte ou da secção; cx — o guia que se desenha.
   Devolve: a chave; falha alto se o guia não tem parte nem secção com ela
   (uma ligação para lado nenhum). */
function seccaoPorId(id, cx) {
  const ids = partesDaPagina(cx.guia).flatMap((p) => [p.id, ...(p.seccoes || []).map((s) => s.id)]);
  if (!ids.includes(id)) throw new Error('secção do guia ' + cx.guia.slug + ' que não existe: ' + id);
  return id;
}

/* Um texto com referências sem as ligações: só o que se lê, para um
   atributo (o nome de uma coluna da tabela, que o telemóvel escreve por CSS)
   e para os dados estruturados (a resposta curta e as perguntas, KAN-213:
   textoParaOsMotores).
   Recebe: t — o texto. Devolve: o texto, sem as chavetas nem as chaves. */
export function semLigacoes(t) {
  return String(t).replace(/\{([^{}|]+)\|(?:#|\/guias\/)?[A-Za-z0-9-]+\}/g, '$1');
}

/* Um texto do guia para os dados estruturados (o FAQPage e o resumo do
   artigo, KAN-213): sem as marcas das ligações, que os motores e os modelos
   de linguagem leriam à letra.
   Recebe: t — o texto, com {referências|chave}. Devolve: o texto simples;
   falha alto se sobrar uma chaveta ou uma barra (uma referência mal
   escrita ia parar ao que os motores citam). */
function textoParaOsMotores(t) {
  const sem = semLigacoes(t);
  if (/[{}|]/.test(sem)) throw new Error('referência do guia mal escrita: ' + t);
  return sem;
}

/* Os blocos da resposta de uma pergunta frequente (KAN-205): um texto é um
   parágrafo só; uma lista de blocos ({p} e {info}) fica como está.
   Recebe: r — a resposta (texto ou [{p} | {info: [textos]}]).
   Devolve: os blocos. */
function blocosDaResposta(r) {
  return typeof r === 'string' ? [{ p: r }] : r;
}

/* A resposta de uma pergunta frequente em texto corrido, para o FAQPage
   (KAN-205): os parágrafos e as linhas das listas pela ordem, separados por
   um espaço, sem as marcas das ligações. Cada linha de uma lista acaba em
   ponto e o parágrafo que a apresenta em dois pontos (conferirPerguntas),
   por isso o texto lê-se em frases, sem marcas de lista.
   Recebe: r — a resposta (texto ou blocos).
   Devolve: o texto simples. */
export function textoDaResposta(r) {
  return blocosDaResposta(r).flatMap((b) => (b.info ? b.info : [b.p])).map(textoParaOsMotores).join(' ');
}

/* As fontes oficiais do guia, todas com o endereço confirmado a abrir.
   Recebe: cx — o guia que se desenha. Devolve: o HTML da <ul> das fontes. */
function listaDeFontes(cx) {
  return `<ul class="fontes">
${cx.fontes.map((f) => `      <li>${ligacaoExterna(f.url, esc(f.nome))}</li>`).join('\n')}
    </ul>`;
}

/* Uma fonte do guia pela chave.
   Recebe: id — a chave; cx — o guia que se desenha. Devolve: a fonte; falha
   alto se a chave não existe (um bloco a citar uma fonte que não está na
   lista partia a regra do guia). */
function fontePorId(id, cx) {
  const f = cx.fontes.find((x) => x.id === id);
  if (!f) throw new Error('fonte do guia ' + cx.guia.slug + ' sem entrada nas fontes: ' + id);
  return f;
}

/* Um bloco do guia em HTML (ver o formato em DEDUCOES, e os quatro dos
   guias novos no comentário do topo: tabela, calculadora, minuta e app).
   Recebe: b — o bloco; nivel — o nível do subtítulo de um grupo (3 numa
   secção das partes 1 a 3, 4 numa secção da parte 4, que já é um h3), que é
   também o do título da calculadora, da minuta e do cartão da app; cx — o
   guia que se desenha (desenhoDoGuia).
   Devolve: o HTML dele. */
function bloco(b, nivel, cx) {
  if (b.grupo) return `<div class="grupo">
    <h${nivel}>${esc(b.grupo)}</h${nivel}>
    ${b.blocos.map((x) => bloco(x, nivel, cx)).join('\n    ')}
    </div>`;
  if (b.nota) return `<div class="nota" role="note">
      ${icone(AVISO, 'aviso')}
      <div class="nota-corpo">
        <p class="nota-tit">${esc(b.nota)}</p>
        <p>${comLigacoes(b.texto, cx)}</p>${b.cond ? '\n        ' + lista('cond', b.cond, cx) : ''}${b.fim ? `\n        <p>${comLigacoes(b.fim, cx)}</p>` : ''}
      </div>
    </div>`;
  if (b.fontes) return listaDeFontes(cx);
  if (b.ir) {
    const f = fontePorId(b.fonte, cx);
    return `<p class="ir">${ligacaoExterna(f.url, `<span>${esc(b.ir)}</span>${icone(SEGUIR, 'seguir')}`, 'btn')}</p>`;
  }
  if (b.fonte != null) return `<p class="fonte">${ligacaoExterna(fontePorId(b.fonte, cx).url, esc(b.texto))}</p>`;
  if (b.tabela) return tabela(b.tabela, cx);
  if (b.calculadora) return calculadora(nivel, cx);
  if (b.minuta) return minuta(b.minuta, nivel, cx);
  if (b.app) return cartaoDaApp(b.app, nivel, cx);
  if (b.perguntas) return perguntasFrequentes(b.perguntas, nivel, cx);
  if (b.p) return `<p>${comLigacoes(b.p, cx)}</p>`;
  for (const tipo of ['sim', 'nao', 'cond', 'info', 'doc']) if (b[tipo]) return lista(tipo, b[tipo], cx);
  throw new Error('bloco do guia sem tipo');
}

/* Uma tabela do guia (o bloco `tabela`): a legenda é o <caption>, a primeira
   coluna diz de que é cada linha (o cabeçalho dela), e as células aceitam
   referências. Com três colunas ou mais, no telemóvel cada linha passa a um
   cartão (data-cartoes, no CSS_GUIA): a tabela inteira não cabia nos 360 px
   sem scroll de lado, e um cartão lê-se de cima para baixo, com o nome da
   coluna antes de cada valor (data-col). Os papéis de tabela vão escritos,
   porque um display:block tira-os à tabela em alguns browsers. Com duas
   colunas cabe sempre, e fica tabela; o scroll de lado, se um dia faltar
   espaço, fica só dentro dela (.tabela).
   Uma linha pode ir em destaque (`destaque`, o índice dela: a opção que o
   resultado da calculadora aponta), com a classe .destaque.
   Uma conta passo a passo (`passos`, KAN-203: a mais-valia e o IRS dos
   exemplos e do resultado) é uma tabela de duas colunas, o passo e o valor,
   com a classe .passos: o passo em letra de texto e o valor à direita, sem
   partir, para os números se lerem em coluna, como numa conta feita à mão.
   Recebe: t — {colunas, linhas, legenda, destaque, passos}; cx — o guia que
   se desenha. Devolve: o HTML do bloco. */
function tabela(t, cx) {
  const id = 'tab-' + (++cx.n);
  if (t.passos && t.colunas.length !== 2) throw new Error('uma tabela de passos tem duas colunas, o passo e o valor: ' + t.legenda);
  const celula = (c, i) => (i === 0
    ? `<th scope="row" role="rowheader">${comLigacoes(c, cx)}</th>`
    : `<td role="cell" data-col="${esc(semLigacoes(t.colunas[i]))}">${comLigacoes(c, cx)}</td>`);
  return `<div class="tabela${t.passos ? ' passos' : ''}"${t.colunas.length >= 3 ? ' data-cartoes' : ''}>
      <table role="table" aria-labelledby="${id}">
        <caption id="${id}">${comLigacoes(t.legenda, cx)}</caption>
        <thead role="rowgroup"><tr role="row">${t.colunas.map((c) => `<th scope="col" role="columnheader">${comLigacoes(c, cx)}</th>`).join('')}</tr></thead>
        <tbody role="rowgroup">
${t.linhas.map((l, i) => `          <tr role="row"${i === t.destaque ? ' class="destaque"' : ''}>${l.map(celula).join('')}</tr>`).join('\n')}
        </tbody>
      </table>
    </div>`;
}

/* Um valor escrito num campo da calculadora, lido como o servidor o entende.
   Os euros aceitam o que um senhorio escreve: «650», «650,5», «1 234,56»
   (com o espaço normal, o inquebrável ou o fino), «1.234,56», «1234.56» e
   um € no fim; um ponto seguido de três algarismos é o dos milhares
   («1.234» são mil duzentos e trinta e quatro), e mais de dois decimais não
   se lê. O ano é um inteiro de quatro algarismos.
   Desde o simulador do IRS (KAN-197) há mais três tipos, para qualquer guia:
   o `inteiro` (só algarismos, entre o `min` e o `max` do campo: um fora
   deles não se lê, e o erro di-lo), a `data` (a do <input type="date">,
   AAAA-MM-DD, ou como se escreve à mão, 01/03/2024; uma data que não existe,
   como 31/02, não se lê) e a `escolha` (o valor de uma das `opcoes` do
   campo, que chega dos botões de opção).
   Recebe: tipo — 'euros', 'ano', 'inteiro', 'data' ou 'escolha'; texto — o
   que veio na consulta (ou null); campo (opcional) — o campo, para o min, o
   max e as opções.
   Devolve: {valor, ilegivel, fora} — valor é o número (o texto 'AAAA-MM-DD'
   na data, o valor da opção na escolha), ou null quando não há nada escrito
   ou não se lê; ilegivel é verdadeiro quando havia texto e não se leu; fora
   é verdadeiro quando o inteiro passa os limites. */
export function lerValor(tipo, texto, campo = {}) {
  const t = String(texto == null ? '' : texto).replace(/[\s  ]/g, '').replace(/€$/, '');
  if (!t) return { valor: null, ilegivel: false };
  if (tipo === 'ano') return /^\d{4}$/.test(t) ? { valor: Number(t), ilegivel: false } : { valor: null, ilegivel: true };
  if (tipo === 'escolha') {
    return (campo.opcoes || []).some((o) => o.valor === t) ? { valor: t, ilegivel: false } : { valor: null, ilegivel: true };
  }
  if (tipo === 'inteiro') {
    if (!/^\d{1,6}$/.test(t)) return { valor: null, ilegivel: true };
    const n = Number(t);
    if ((campo.min != null && n < campo.min) || (campo.max != null && n > campo.max)) return { valor: null, ilegivel: true, fora: true };
    return { valor: n, ilegivel: false };
  }
  if (tipo === 'data') {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t) || /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(t);
    if (!m) return { valor: null, ilegivel: true };
    const [a, me, d] = m[1].length === 4 ? [m[1], m[2], m[3]] : [m[3], m[2], m[1]];
    const iso = a + '-' + me.padStart(2, '0') + '-' + d.padStart(2, '0');
    const x = new Date(iso + 'T00:00:00Z');
    if (Number.isNaN(x.getTime()) || x.toISOString().slice(0, 10) !== iso || Number(a) < 1900) return { valor: null, ilegivel: true };
    return { valor: iso, ilegivel: false };
  }
  let n = null;
  if (/^\d+(?:,\d{1,2})?$/.test(t)) n = t.replace(',', '.');
  else if (/^\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?$/.test(t)) n = t.replace(/\./g, '').replace(',', '.');
  else if (/^\d+\.\d{1,2}$/.test(t)) n = t;
  else if (/^\d{1,3}(?:,\d{3})+\.\d{1,2}$/.test(t)) n = t.replace(/,/g, '');
  return n == null ? { valor: null, ilegivel: true } : { valor: Number(n), ilegivel: false };
}

/* O dinheiro como a casa o escreve: o espaço fino nos milhares, a vírgula,
   dois decimais e o € no fim («1 025,60 €»). É a regra de
   landing.js:eurosDaMontra (a cópia do formato.js:money da app), sempre com
   os cêntimos, copiada e não importada: o landing.js importa este módulo.
   Recebe: v — o valor (número). Devolve: o texto. */
function eurosDaPagina(v) {
  const [inteiro, decimal] = Math.abs(v).toFixed(2).split('.');
  return (v < 0 ? '−' : '') + inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ',' + decimal + ' €';
}

/* A frase do erro de um campo da calculadora, com o exemplo do próprio
   campo (o «Ex: …» sem o «Ex:»).
   Recebe: campo — {tipo, exemplo, min, max}; vazio — verdadeiro se não se
   escreveu nada; fora (opcional) — verdadeiro se o inteiro passa os limites.
   Devolve: a frase. */
function erroDoCampo(campo, vazio, fora) {
  const ex = String(campo.exemplo || '').replace(/^Ex:\s*/, '');
  if (campo.tipo === 'ano') return vazio ? 'Escreve o ano, por exemplo ' + ex + '.' : 'Escreve o ano com quatro algarismos, por exemplo ' + ex + '.';
  if (campo.tipo === 'escolha') return 'Escolhe uma das opções.';
  if (campo.tipo === 'data') return vazio ? 'Escreve a data, por exemplo ' + ex + '.' : 'Não se lê como uma data. Escreve-a como ' + ex + '.';
  if (campo.tipo === 'inteiro') {
    if (fora) return 'Escreve um número de ' + campo.min + ' a ' + campo.max + '.';
    return vazio ? 'Escreve um número, por exemplo ' + ex + '.' : 'Escreve só o número, sem casas decimais, por exemplo ' + ex + '.';
  }
  return vazio ? 'Escreve um valor em euros, por exemplo ' + ex + '.' : 'Não se lê como um valor em euros. Escreve só o número, por exemplo ' + ex + '.';
}

/* A calculadora lida da consulta do endereço: o que se escreveu em cada
   campo, o erro de cada um, e o resultado do `calcular` do guia quando
   todos se leem. Sem nenhum dos campos na consulta, não houve pedido: nada
   de erros nem de resultado.
   Uma escolha com `omissao` vem marcada nessa opção enquanto não houve
   pedido (um formulário novo).
   Recebe: calc — o GUIA.calculadora; consulta — URLSearchParams (ou null).
   Devolve: {enviado, campos: [{campo, escrito, valor, erro}], resultado,
   erro} — resultado é o que o calcular devolveu (as linhas, a tabela, as
   notas), erro a frase de um erro que não é de um campo só. */
export function lerCalculadora(calc, consulta) {
  const q = consulta || new URLSearchParams();
  const enviado = calc.campos.some((c) => q.has(c.nome));
  const campos = calc.campos.map((c) => {
    const escrito = (q.get(c.nome) || (!enviado && c.tipo === 'escolha' && c.omissao ? c.omissao : '')).slice(0, 40);
    const lido = lerValor(c.tipo, escrito, c);
    let erro = '';
    if (enviado && lido.ilegivel) erro = erroDoCampo(c, false, lido.fora);
    else if (enviado && lido.valor == null && !c.opcional) erro = erroDoCampo(c, true);
    return { campo: c, escrito, valor: lido.valor, erro };
  });
  const r = { enviado, campos, resultado: null, erro: '' };
  if (!enviado || campos.some((x) => x.erro)) return r;
  let saida;
  try {
    saida = calc.calcular(Object.fromEntries(campos.map((x) => [x.campo.nome, x.valor])));
  } catch (e) {
    console.error('calculadora do guia (' + String((e && e.name) || 'Error').slice(0, 40) + ')');
    saida = { erro: 'Não foi possível fazer a conta. Confirma os valores e tenta outra vez.' };
  }
  if (saida && saida.erro) {
    const alvo = campos.find((x) => x.campo.nome === saida.campo);
    if (alvo) alvo.erro = saida.erro;
    else r.erro = saida.erro;
  } else if (saida && (Array.isArray(saida.linhas) || saida.tabela)) r.resultado = saida;
  return r;
}

/* Um valor do resultado da calculadora: o dinheiro no formato da casa, o
   texto como o guia o escreve (com as referências).
   Recebe: l — {valor, tipo}; cx — o guia que se desenha. Devolve: o HTML. */
function valorDoResultado(l, cx) {
  if (l.tipo === 'euros') return Number.isFinite(l.valor) ? eurosDaPagina(l.valor) : '—';
  return comLigacoes(String(l.valor), cx);
}

/* A calculadora do guia vai por POST? Só a que o pede (`metodo: 'post'`):
   as que pedem dados pessoais. As outras ficam em GET, que se pode guardar
   e partilhar como ligação (a da renda).
   Recebe: guia — os dados do guia. Devolve: true ou false. */
export function calculadoraPorPost(guia) {
  return !!(guia && guia.calculadora && guia.calculadora.metodo === 'post');
}

/* A calculadora do guia (o bloco `calculadora`), sem JavaScript: um
   formulário GET (ou POST, calculadoraPorPost) para a própria página, que volta à âncora dela; o servidor
   lê a consulta (lerCalculadora), e o mesmo bloco mostra o que se escreveu
   em cada campo, o erro junto do campo (aria-invalid e aria-describedby,
   com o aviso da casa à frente: a cor e a forma, para o escuro forçado do
   Samsung Internet) e o resultado. Os campos seguem a regra dos
   formulários da app: o rótulo por cima, o * vermelho do obrigatório, o
   «(opcional)» no rótulo do que não é, o placeholder «Ex: …», e o teclado
   dos números (inputmode). O «Limpar» volta à página sem a consulta.
   Desde o simulador do IRS (KAN-197), para qualquer guia: a `ajuda` de um
   campo (uma linha por baixo dele, com o «Em branco: …» de um valor por
   omissão, ligada ao campo por aria-describedby); o `grupo` (os campos
   seguidos com o mesmo grupo vão num <fieldset> com o nome dele, para um
   formulário comprido se ler por partes); a `data` num <input type="date">
   (o seletor do telemóvel; as datas não levam exemplo); a `escolha` em
   botões de opção dentro de um <fieldset> com a pergunta na <legend>, cada
   opção um cartão de 48 px que se toca inteiro, a escolhida pela frente (o
   contorno e a tinta cobalto, além do ponto do botão), que o escuro forçado
   do Samsung Internet deixa; e o resultado com uma tabela (resultadoDaCalculadora).
   Uma calculadora que pede dados pessoais (os salários do simulador do IRS)
   leva `metodo: 'post'`: o formulário vai por POST, e os valores não ficam
   no endereço nem no histórico do browser; o index.js lê o corpo do pedido
   e passa-o como a consulta (calculadoraPorPost).
   Recebe: nivel — o nível do título; cx — o guia que se desenha (com a
   consulta do pedido). Devolve: o HTML do bloco. */
function calculadora(nivel, cx) {
  const calc = cx.guia.calculadora;
  if (!calc) throw new Error('o guia ' + cx.guia.slug + ' tem o bloco calculadora sem GUIA.calculadora');
  const lido = lerCalculadora(calc, cx.consulta);
  const acao = CAMINHO_GUIAS + '/' + cx.guia.slug;
  const metodo = calculadoraPorPost(cx.guia) ? 'post' : 'get';
  const campo = (x) => {
    const c = x.campo, id = 'calc-' + c.nome;
    const descr = [c.ajuda ? id + '-ajuda' : '', x.erro ? id + '-erro' : ''].filter(Boolean).join(' ');
    const ajuda = c.ajuda ? `
          <p class="campo-ajuda" id="${id}-ajuda">${comLigacoes(c.ajuda, cx)}</p>` : '';
    const erro = x.erro ? `
          <p class="erro-campo" id="${id}-erro">${icone(AVISO, 'aviso')}<span>${esc(x.erro)}</span></p>` : '';
    const marca = c.opcional ? ' (opcional)' : '<span class="req">*</span>';
    if (c.tipo === 'escolha') {
      return `<fieldset class="campo escolha" role="radiogroup" aria-labelledby="${id}-rot"${c.opcional ? '' : ' aria-required="true"'}${x.erro ? ' aria-invalid="true"' : ''}${descr ? ` aria-describedby="${descr}"` : ''}>
          <legend id="${id}-rot">${esc(c.rotulo)}${marca}</legend>
          <div class="opcoes">
${c.opcoes.map((o, i) => `            <label class="opcao"><input type="radio" id="${id}-${i}" name="${esc(c.nome)}" value="${esc(o.valor)}"${o.valor === x.valor ? ' checked' : ''}><span>${esc(o.rotulo)}</span></label>`).join('\n')}
          </div>${ajuda}${erro}
        </fieldset>`;
    }
    const atributos = x.erro ? ` aria-invalid="true" aria-describedby="${descr}"` : descr ? ` aria-describedby="${descr}"` : '';
    const entrada = c.tipo === 'data'
      ? `<input id="${id}" name="${esc(c.nome)}" type="date" autocomplete="off" value="${esc(x.valor || x.escrito)}"${c.opcional ? '' : ' aria-required="true"'}${atributos}>`
      : `<input id="${id}" name="${esc(c.nome)}" type="text" inputmode="${c.tipo === 'euros' ? 'decimal' : 'numeric'}" autocomplete="off" placeholder="${esc(c.exemplo)}" value="${esc(x.escrito)}"${c.opcional ? '' : ' aria-required="true"'}${atributos}>`;
    return `<div class="campo">
          <label for="${id}">${esc(c.rotulo)}${marca}</label>
          <div class="campo-caixa${c.tipo === 'euros' ? ' euros' : ''}">
            ${entrada}${c.tipo === 'euros' ? '\n            <span class="unidade" aria-hidden="true">€</span>' : ''}
          </div>${ajuda}${erro}
        </div>`;
  };
  // os campos, seguidos, partidos pelos grupos (sem grupo nenhum, uma caixa só, como antes)
  const grupos = [];
  lido.campos.forEach((x) => {
    const g = grupos[grupos.length - 1];
    if (g && g.nome === (x.campo.grupo || '')) g.campos.push(x);
    else grupos.push({ nome: x.campo.grupo || '', campos: [x] });
  });
  const caixas = grupos.map((g) => (g.nome ? `<fieldset class="calc-grupo">
        <legend class="calc-grupo-tit">${esc(g.nome)}</legend>
        <div class="calc-campos">
        ${g.campos.map(campo).join('\n        ')}
        </div>
        </fieldset>` : `<div class="calc-campos">
        ${g.campos.map(campo).join('\n        ')}
        </div>`)).join('\n        ');
  const erro = lido.erro ? `
    <p class="calc-erro" role="alert">${icone(AVISO, 'aviso')}<span>${esc(lido.erro)}</span></p>` : '';
  return `<div class="calc" id="calculadora">
      <h${nivel} class="calc-tit">${esc(calc.titulo)}</h${nivel}>
      <form class="calc-form" method="${metodo}" action="${acao}#calculadora">
        ${caixas}
        <p class="calc-botoes"><button class="btn primary" type="submit">${esc(calc.botao || 'Calcular')}</button>${lido.enviado ? `<a class="btn fantasma" href="${acao}#calculadora">Limpar</a>` : ''}</p>
      </form>${erro}${lido.resultado ? resultadoDaCalculadora(lido.resultado, cx) : ''}
    </div>`;
}

/* O resultado da calculadora: o título (o `titulo` do calcular, ou «O
   resultado»), as linhas em pares rótulo e valor (a do `destaque` em
   grande), a `tabela` quando o calcular a dá — várias opções lado a lado,
   desenhada como a tabela dos guias (no telemóvel, um cartão por linha),
   com as células de dinheiro no formato da casa e a linha do `destaque`
   pela frente (a tinta cobalto e, no cartão, o contorno) — e as notas
   (`nota`, e `notas` para várias), com as referências em ligação.
   Recebe: res — {titulo, linhas, tabela: {colunas, linhas, legenda,
   destaque}, nota, notas}; cx — o guia que se desenha.
   Devolve: o HTML do cartão do resultado. */
function resultadoDaCalculadora(res, cx) {
  const linhas = res.linhas || [];
  const destaque = Math.max(0, linhas.findIndex((l) => l.destaque));
  const dl = linhas.length ? `
      <dl>
${linhas.map((l, i) => `        <div${i === destaque ? ' class="destaque"' : ''}><dt>${esc(l.rotulo)}</dt><dd>${valorDoResultado(l, cx)}</dd></div>`).join('\n')}
      </dl>` : '';
  const celula = (c) => (c && typeof c === 'object' ? (c.tipo === 'euros' ? (Number.isFinite(c.valor) ? eurosDaPagina(c.valor) : '—') : String(c.valor)) : String(c));
  const tab = res.tabela ? `
      ${tabela({ ...res.tabela, linhas: res.tabela.linhas.map((l) => l.map(celula)) }, cx)}` : '';
  const notas = [res.nota, ...(res.notas || [])].filter(Boolean).map((n) => `
      <p class="calc-nota">${comLigacoes(n, cx)}</p>`).join('');
  return `
    <div class="calc-resultado" role="status">
      <p class="calc-res-tit">${icone(VISTO, 'sim')}<span>${esc(res.titulo || 'O resultado')}</span></p>${dl}${tab}${notas}
    </div>`;
}

/* O aviso de todas as cartas dos guias (KAN-210): é uma proposta, e
   confirmar e adaptar o texto antes de o enviar é de quem o envia. Fica por
   cima da carta, na caixa âmbar das notas, à vista antes de se copiar. */
export const AVISO_DA_MINUTA = {
  titulo: 'Esta carta é só uma proposta',
  texto: 'Foi escrita a partir da lei, mas não conhece o teu contrato. Confirmar o texto e adaptá-lo ao teu caso, ' +
    'antes de a enviares, é sempre responsabilidade tua, como senhorio.',
};

/* As palavras de cada tipo de minuta (KAN-235): uma carta envia-se, um
   contrato assina-se. O `minuta.tipo` de um guia escolhe uma delas (sem
   tipo, é uma carta): o aviso por cima, a linha de como se usa com o
   botão, o nome do botão de copiar e a confirmação de que se copiou.
   As partes são as mesmas (PARTES_DA_CARTA): num contrato, o remetente e o
   destinatário são as partes, a saudação é a frase que o abre e o fecho a
   dos exemplares. */
export const TIPOS_DE_MINUTA = {
  carta: { aviso: AVISO_DA_MINUTA, comBotao: 'Copia a carta com o botão ao canto', copiar: 'Copiar a carta', copiado: 'Carta copiada' },
  contrato: {
    aviso: {
      titulo: 'Este contrato é só uma proposta',
      texto: 'Foi escrito a partir da lei, mas não conhece a tua casa nem o teu inquilino. Confirmar o texto e adaptá-lo ' +
        'ao teu caso, antes de o assinares, é sempre responsabilidade tua, como senhorio.',
    },
    comBotao: 'Copia o contrato com o botão ao canto', copiar: 'Copiar o contrato', copiado: 'Contrato copiado',
  },
};

/* As palavras de uma minuta pelo tipo dela (TIPOS_DE_MINUTA).
   Recebe: m — a minuta. Devolve: {aviso, comBotao, copiar, copiado}; falha
   alto com um tipo que não existe (a página dizia «carta» de um contrato). */
export function palavrasDaMinuta(m) {
  const tipo = (m && m.tipo) || 'carta';
  if (!Object.hasOwn(TIPOS_DE_MINUTA, tipo)) {
    throw new Error('minuta «' + ((m && m.titulo) || '?') + '» com um tipo que não existe: ' + tipo + ' (' + Object.keys(TIPOS_DE_MINUTA).join(', ') + ')');
  }
  return TIPOS_DE_MINUTA[tipo];
}

/* As partes de uma carta portuguesa, pela ordem em que se escreve, e as que
   uma carta dos guias tem de ter (o registo e o assunto podem faltar).
   Cada parte é um texto; o corpo é uma lista de parágrafos; uma quebra de
   linha (\n) junta as linhas de um bloco, como o nome e a morada. */
const PARTES_DA_CARTA = ['remetente', 'destinatario', 'data', 'registo', 'assunto', 'saudacao', 'corpo', 'fecho', 'assinatura'];
const PARTES_OPCIONAIS = ['registo', 'assunto'];

/* Os blocos de uma carta dos guias pela ordem da carta, um por parágrafo
   (cada parágrafo do corpo é um bloco), com o papel de cada um.
   Recebe: m — a minuta ({titulo, remetente, destinatario, data, registo?,
   assunto?, saudacao, corpo: [], fecho, assinatura}).
   Devolve: [{papel, texto}]; falha alto com uma parte obrigatória em falta
   (a carta saía sem ela) ou com o formato antigo ({paragrafos}). */
export function blocosDaMinuta(m) {
  if (!m || m.paragrafos) throw new Error('minuta no formato antigo: escreve-a por partes (' + PARTES_DA_CARTA.join(', ') + ')');
  const blocos = [];
  for (const papel of PARTES_DA_CARTA) {
    const v = m[papel];
    const vazio = papel === 'corpo' ? !Array.isArray(v) || !v.length || v.some((t) => typeof t !== 'string' || !t.trim())
      : typeof v !== 'string' || !v.trim();
    if (vazio) {
      if (PARTES_OPCIONAIS.includes(papel) && v == null) continue;
      throw new Error('minuta «' + (m.titulo || '?') + '» sem ' + papel);
    }
    if (papel === 'corpo') for (const t of v) blocos.push({ papel, texto: t });
    else blocos.push({ papel, texto: v });
  }
  return blocos;
}

/* O texto que o botão «Copiar a carta» leva para a área de transferência:
   a carta em texto simples, um bloco por parágrafo, uma linha em branco
   entre blocos, as linhas de um bloco (a morada) seguidas, os [campos] como
   estão e as referências sem as chavetas.
   Recebe: m — a minuta (blocosDaMinuta). Devolve: o texto. */
export function textoDaMinuta(m) {
  return blocosDaMinuta(m).map((b) => semLigacoes(b.texto)).join('\n\n');
}

/* Uma carta para copiar (o bloco `minuta`): o título, o aviso de que é uma
   proposta (AVISO_DA_MINUTA, à vista antes de a copiar), a linha que diz
   como se usa, e a carta na sua folha, com o botão de copiar no canto de
   cima à direita (KAN-212).

   A carta lê-se como uma carta portuguesa (KAN-211): o remetente e o
   destinatário em blocos (o nome e a morada juntos, numa linha cada), a
   localidade e a data à direita, o registo, o assunto realçado, a
   saudação, o corpo, o fecho e o espaço para assinar. Cada bloco é um <p>
   com a classe do papel (carta-remetente…; o corpo vai sem classe), e o CSS
   dá-lhe o espaço. Nada de <div> dentro da .minuta-carta: os testes das
   referências tiram as cartas pela primeira </div>.

   Cada [campo a preencher] vai realçado pela frente — a tinta cobalto, o
   peso e o sublinhado pontilhado —, e não só pelo fundo, que o escuro
   forçado do Samsung Internet troca; os parênteses retos ficam à vista:
   quem copia a carta leva-os, e sabe o que falta trocar. Cada campo vai
   num .junto, com o que se lhe cola — o € a seguir (com um espaço que não
   parte), a vírgula, o ponto, os parênteses —, que o CSS faz bloco em
   linha: o campo fica inteiro na linha quando cabe, e passa à seguinte
   quando não cabe, sem deixar uma vírgula ou um € a começar a linha.

   O botão nasce escondido (hidden) e só o /paginas/guia.js (GUIAO_GUIA) o
   mostra, quando há área de transferência; leva no data-texto o texto da
   carta (textoDaMinuta), para o que se copia ser o dos dados e não o que o
   browser desenhou. Sem JavaScript a carta lê-se e seleciona-se à mão, e a
   linha de como se usa diz isso; com ele, a linha fala do botão.

   Um contrato (`tipo: 'contrato'`, KAN-235) diz «contrato» no aviso, na
   linha do botão, no nome do botão e na confirmação, que vai no
   data-copiado do botão (palavrasDaMinuta); uma carta desenha-se como
   sempre, sem o data-copiado (o guião diz «Carta copiada»).
   Recebe: m — a minuta (blocosDaMinuta; o `tipo`, palavrasDaMinuta);
   nivel — o nível do título; cx — o guia que se desenha.
   Devolve: o HTML do bloco. */
function minuta(m, nivel, cx) {
  const id = 'min-' + (++cx.n);
  const blocos = blocosDaMinuta(m);
  const palavras = palavrasDaMinuta(m);
  const copiado = palavras === TIPOS_DE_MINUTA.carta ? '' : ` data-copiado="${esc(palavras.copiado)}"`;
  const campos = (html) => html.replace(/\[([^\]\n<>]+)\]/g, '<mark class="preencher">[$1]</mark>');
  const paragrafo = (b) => {
    const html = campos(comLigacoes(b.texto, cx)).replace(/<\/mark> €/g, '</mark>&nbsp;€')
      .replace(/\(?<mark class="preencher">[^<]*<\/mark>(?:&nbsp;€|[,.;:)])*/g, '<span class="junto">$&</span>')
      .replace(/\n/g, '<br>');
    return `          <p${b.papel === 'corpo' ? '' : ` class="carta-${b.papel}"`}>${html}</p>`;
  };
  return `<div class="minuta">
      <h${nivel} class="minuta-tit" id="${id}">${esc(m.titulo)}</h${nivel}>
      <div class="nota minuta-aviso" role="note">
        ${icone(AVISO, 'aviso')}
        <div class="nota-corpo">
          <p class="nota-tit">${esc(palavras.aviso.titulo)}</p>
          <p>${esc(palavras.aviso.texto)}</p>
        </div>
      </div>
      <p class="minuta-uso"><span class="uso-sem-botao">Seleciona e copia o texto</span><span class="uso-com-botao" hidden>${esc(palavras.comBotao)}</span> e troca o que está ${campos('[entre parênteses retos]')} pelos teus dados.</p>
      <div class="minuta-folha">
        <button class="minuta-copiar" type="button" hidden aria-label="${esc(palavras.copiar)}" data-texto="${esc(textoDaMinuta(m))}"${copiado}>${icone(COPIAR, 'copiar')}${icone(VISTO, 'visto')}</button>
        <span class="minuta-estado" aria-hidden="true"></span>
        <span class="so-leitor minuta-anuncio" role="status" aria-live="polite"></span>
        <div class="minuta-carta" role="group" aria-labelledby="${id}">
${blocos.map(paragrafo).join('\n')}
        </div>
      </div>
    </div>`;
}

/* Se um guia tem alguma carta para copiar (o bloco `minuta`, em qualquer
   parte, secção ou grupo): só então a página carrega o /paginas/guia.js.
   Recebe: guia — os dados do guia. Devolve: verdadeiro ou falso. */
function temMinuta(guia) {
  const ha = (blocos) => (blocos || []).some((b) => b.minuta || (b.grupo && ha(b.blocos)));
  return guia.partes.some((s) => ha(s.blocos) || (s.seccoes || []).some((x) => ha(x.blocos)));
}

/* O JavaScript das páginas dos guias, servido em /paginas/guia.js
   (paginas-recursos.js) e carregado com defer só nas páginas com uma carta
   (temMinuta): mostra o botão «Copiar a carta» de cada minuta quando há área
   de transferência (navigator.clipboard), troca a linha de como se usa pela
   que fala do botão, e copia o data-texto do botão (guia-vista.js:
   textoDaMinuta). A confirmação, «Carta copiada» (ou a do data-copiado do
   botão, «Contrato copiado» num contrato), vê-se ao lado do botão
   (o visto no lugar do ícone e a pílula) e ouve-se (um role="status" só
   para o leitor de ecrã, ao lado da pílula); volta ao normal ao fim de
   2 s. Uma falha diz-se também, e fica 5 s: quem lê tem de a ler. Sem área de transferência não muda
   nada: a carta lê-se e seleciona-se à mão. O movimento (a troca do ícone e
   a pílula) é do CSS, por transições, que um segundo toque retoma a meio.
   Não fala com o rasto: as páginas dos guias não o carregam. */
export const GUIAO_GUIA = String.raw`(function () {
  'use strict';
  var area = navigator.clipboard;
  if (!area || typeof area.writeText !== 'function') return;
  var COPIADA = 'Carta copiada';
  var FALHOU = 'Não foi possível copiar. Seleciona o texto e copia-o à mão.';
  Array.prototype.forEach.call(document.querySelectorAll('.minuta-copiar[data-texto]'), function (botao) {
    var folha = botao.parentNode;
    var estado = folha.querySelector('.minuta-estado');
    var anuncio = folha.querySelector('.minuta-anuncio');
    var minuta = folha.parentNode;
    var copiada = botao.getAttribute('data-copiado') || COPIADA;
    var espera = 0;
    if (!estado || !anuncio) return;
    Array.prototype.forEach.call(minuta.querySelectorAll('.uso-sem-botao'), function (s) { s.hidden = true; });
    Array.prototype.forEach.call(minuta.querySelectorAll('.uso-com-botao'), function (s) { s.hidden = false; });
    botao.hidden = false;
    function mostrar(qual, texto) {
      clearTimeout(espera);
      botao.setAttribute('data-estado', qual);
      estado.setAttribute('data-estado', qual);
      estado.textContent = texto;
      estado.setAttribute('data-visivel', '');
      /* o leitor de ecrã só ouve o que muda: o anúncio esvazia-se e volta a
         escrever-se, para um segundo toque se ouvir outra vez (a pílula, à
         vista, não pisca) */
      anuncio.textContent = '';
      setTimeout(function () { anuncio.textContent = texto; }, 60);
      espera = setTimeout(function () {
        botao.removeAttribute('data-estado');
        estado.removeAttribute('data-visivel');
        espera = setTimeout(function () { estado.textContent = ''; estado.removeAttribute('data-estado'); anuncio.textContent = ''; }, 250);
      }, qual === 'falhou' ? 5000 : 2000);
    }
    botao.addEventListener('click', function () {
      var texto = botao.getAttribute('data-texto');
      var promessa;
      try { promessa = area.writeText(texto); } catch (e) { promessa = Promise.reject(e); }
      Promise.resolve(promessa).then(function () { mostrar('copiado', copiada); }, function () { mostrar('falhou', FALHOU); });
    });
  });
})();
`;

/* O cartão da app (o bloco `app`), no sítio do guia em que o leitor acabou
   de perceber o trabalho que a app lhe poupa: a marca da casa, o título, o
   texto e o «Criar conta grátis». Da família do fecho (o cobalto, aqui no
   tom suave, para não pesar a meio da leitura) e do cartão do guia na
   montra (a mesma disposição: o ícone, o texto, o botão).
   Recebe: a — {titulo, texto}; nivel — o nível do título; cx — o guia que se
   desenha. Devolve: o HTML do bloco. */
function cartaoDaApp(a, nivel, cx) {
  const id = 'app-' + (++cx.n);
  return `<aside class="app-cartao" aria-labelledby="${id}">
      ${marca()}
      <div class="app-texto">
        <h${nivel} id="${id}">${esc(a.titulo)}</h${nivel}>
        <p>${comLigacoes(a.texto, cx)}</p>
      </div>
      <a class="btn primary" href="${APP}/?criar=1">Criar conta grátis</a>
    </aside>`;
}

/* As partes que a página mostra, pela ordem: as do guia e, quando ele tem
   perguntas frequentes (KAN-213), a parte delas antes das fontes, numerada
   como as outras e com a sua linha no índice. Um guia sem perguntas fica
   como era.
   Recebe: guia — os dados do guia.
   Devolve: as partes, com a das perguntas ({id: PERGUNTAS_ID, titulo,
   blocos: [{perguntas}]}) antes da das fontes (ou no fim, num guia sem ela). */
export function partesDaPagina(guia) {
  if (!guia.perguntas) return guia.partes;
  const n = guia.partes.length;
  const fim = n && guia.partes[n - 1].id === 'fontes' ? n - 1 : n;
  const perguntas = { id: PERGUNTAS_ID, titulo: PERGUNTAS_TITULO, blocos: [{ perguntas: guia.perguntas }] };
  return [...guia.partes.slice(0, fim), perguntas, ...guia.partes.slice(fim)];
}

/* Confere a resposta curta e as perguntas frequentes de um guia antes de o
   desenhar (KAN-213; o contrato em .unlazy/guias-rendas/PLAN.md, «Os dados
   de um guia»). As duas podem faltar (um guia sem elas desenha-se como
   antes); quando estão, têm de estar inteiras, porque é o pedaço que os
   motores de busca e os modelos de linguagem tiram da página.
   Recebe: guia — os dados do guia.
   Devolve: nada; falha alto com a resposta vazia, menos de 4 ou mais de 8
   perguntas, uma pergunta sem «?» no fim, com uma referência ou repetida,
   uma resposta vazia ou com blocos mal formados (conferirBlocosDaResposta),
   ou uma parte do guia com a chave da das perguntas. */
function conferirPerguntas(guia) {
  const nome = 'o guia ' + guia.slug;
  if (guia.resposta != null && (typeof guia.resposta !== 'string' || !guia.resposta.trim())) {
    throw new Error(nome + ': a resposta curta está vazia');
  }
  if (guia.perguntas == null) return;
  const ps = guia.perguntas;
  if (!Array.isArray(ps) || ps.length < PERGUNTAS_MIN || ps.length > PERGUNTAS_MAX) {
    throw new Error(nome + ': as perguntas frequentes são de ' + PERGUNTAS_MIN + ' a ' + PERGUNTAS_MAX +
      ' (tem ' + (Array.isArray(ps) ? ps.length : 'nenhuma lista') + ')');
  }
  const vistas = new Set();
  for (const q of ps) {
    if (!q || typeof q.p !== 'string' || !q.p.trim().endsWith('?')) {
      throw new Error(nome + ': uma pergunta acaba em «?»: ' + JSON.stringify(q && q.p));
    }
    // a pergunta vai no <summary>, que é um botão: nada clicável lá dentro
    if (/[{}|]/.test(q.p)) throw new Error(nome + ': uma pergunta sem referências (vão na resposta): ' + q.p);
    if (typeof q.r === 'string' ? !q.r.trim() : !Array.isArray(q.r) || !q.r.length) {
      throw new Error(nome + ': a pergunta sem resposta: ' + q.p);
    }
    if (Array.isArray(q.r)) conferirBlocosDaResposta(q.r, nome + ', «' + q.p + '»');
    if (vistas.has(q.p)) throw new Error(nome + ': a pergunta repetida: ' + q.p);
    vistas.add(q.p);
  }
  const ids = guia.partes.flatMap((p) => [p.id, ...(p.seccoes || []).map((s) => s.id)]);
  if (ids.includes(PERGUNTAS_ID)) throw new Error(nome + ': uma parte com a chave das perguntas: ' + PERGUNTAS_ID);
}

/* Os blocos de uma resposta em lista (KAN-205): só parágrafos ({p}) e
   listas de factos ({info}), os que se leem numa resposta (o visto e a cruz
   das deduções diriam «podes deduzir» a quem ouve). A resposta começa por um
   parágrafo; uma lista vem a seguir ao parágrafo que a apresenta, acabado em
   dois pontos, tem duas linhas ou mais, e cada linha acaba em ponto: assim o
   texto corrido do FAQPage (textoDaResposta) lê-se em frases.
   Recebe: bs — os blocos; onde — o guia e a pergunta, para o erro.
   Devolve: nada; falha alto com o que está mal. */
function conferirBlocosDaResposta(bs, onde) {
  const texto = (t) => typeof t === 'string' && t.trim();
  bs.forEach((b, i) => {
    const chaves = b && typeof b === 'object' ? Object.keys(b) : [];
    if (chaves.length !== 1 || !['p', 'info'].includes(chaves[0])) {
      throw new Error(onde + ': um bloco da resposta é {p} ou {info}: ' + JSON.stringify(b));
    }
    if (b.p != null) {
      if (!texto(b.p)) throw new Error(onde + ': um parágrafo vazio na resposta');
      return;
    }
    if (i === 0) throw new Error(onde + ': a resposta começa por um parágrafo, antes da lista');
    if (!Array.isArray(b.info) || b.info.length < 2 || !b.info.every(texto)) {
      throw new Error(onde + ': uma lista da resposta tem duas linhas ou mais, nenhuma vazia');
    }
    if (bs[i - 1].p == null || !bs[i - 1].p.trim().endsWith(':')) {
      throw new Error(onde + ': a lista vem a seguir ao parágrafo que a apresenta, acabado em «:»');
    }
    const solta = b.info.find((t) => !t.trim().endsWith('.'));
    if (solta) throw new Error(onde + ': cada linha da lista acaba em ponto: ' + solta);
  });
}

/* A resposta curta (KAN-213), logo por baixo do h1 e do parágrafo de
   baixo: duas ou três frases que respondem à pergunta do título, com o
   número, a regra e a fonte em ligação. É o pedaço que um motor de busca ou
   um modelo de linguagem cita, por isso vem antes de tudo o resto e lê-se
   sozinho. Um cartão no cobalto suave, com o rótulo «Em resumo» na tinta da
   marca: no escuro forçado do Samsung Internet o fundo pode mudar, e o
   rótulo e o texto (a frente) ficam.
   Recebe: guia — os dados do guia; cx — o guia que se desenha.
   Devolve: o HTML do bloco, ou '' num guia sem resposta curta. */
function respostaCurta(guia, cx) {
  if (!guia.resposta) return '';
  return `

  <section class="resposta" aria-labelledby="t-resposta">
    <p class="resposta-tit" id="t-resposta">Em resumo</p>
    <p class="resposta-texto">${comLigacoes(guia.resposta, cx)}</p>
  </section>`;
}

/* As perguntas frequentes (KAN-213), o bloco da parte delas: cada uma é um
   <details>, que abre e fecha sem JavaScript, com a pergunta no <summary>
   (um título do nível da parte, para se navegar por elas) e a resposta por
   baixo, com as referências em ligação. A pesquisa do browser abre a que
   tem o que se procura. Aberta, a pergunta passa à tinta da marca e o
   chevron vira para cima: o estado vê-se pela frente e pela forma.
   Uma resposta que enumera (KAN-205) vem em blocos: os parágrafos e as
   listas de factos desenham-se como nas partes (bloco), com o ponto da
   marca em cada linha de uma <ul>; uma resposta de um texto só continua
   um parágrafo.
   Recebe: ps — as perguntas ([{p, r}], r um texto ou [{p} | {info}]);
   nivel — o nível do título de cada pergunta; cx — o guia que se desenha.
   Devolve: o HTML da lista. */
function perguntasFrequentes(ps, nivel, cx) {
  const resposta = (r) => (typeof r === 'string'
    ? `<p>${comLigacoes(r, cx)}</p>`
    : '\n          ' + r.map((b) => bloco(b, nivel, cx)).join('\n          ') + '\n        ');
  return `<div class="perguntas">
${ps.map((q) => `      <details class="pergunta">
        <summary><h${nivel} class="pergunta-p">${esc(q.p)}</h${nivel}>${icone(ABRIR, 'abrir')}</summary>
        <div class="pergunta-r">${resposta(q.r)}</div>
      </details>`).join('\n')}
    </div>`;
}

/* As secções pela ordem de leitura, com o número que a página lhes mostra
   — as partes (1 a 5) e, dentro da 4, as cinco secções (4.1 a 4.5); com
   perguntas frequentes, a parte delas antes das fontes (partesDaPagina) —,
   para os testes conferirem a página e o índice.
   Recebe: guia (opcional) — os dados do guia (por omissão, o do IRS).
   Devolve: [{id, titulo, num, parte}] — parte é o id da parte de uma secção
   de dentro, ou null. */
export function seccoesDoGuia(guia = GUIA_IRS) {
  return partesDaPagina(guia).flatMap((s, i) => {
    const num = String(i + 1);
    return [{ id: s.id, titulo: s.titulo, num, parte: null },
      ...(s.seccoes || []).map((x, j) => ({ id: x.id, titulo: x.titulo, num: num + '.' + (j + 1), parte: s.id }))];
  });
}

/* Uma secção em cartão: o título com o número e os blocos.
   Recebe: s — a secção ({id, titulo, blocos}); num — o número à vista
   ('2', '4.1'); nivel — 2 numa parte, 3 numa secção da parte 4; cx — o guia
   que se desenha.
   Devolve: o HTML da <section>. */
function seccaoEmCartao(s, num, nivel, cx) {
  return `  <section class="bloco" id="${s.id}" aria-labelledby="t-${s.id}">
    <h${nivel} id="t-${s.id}"><span class="num" aria-hidden="true">${num}</span>${esc(s.titulo)}</h${nivel}>
    ${s.blocos.map((b) => bloco(b, nivel + 1, cx)).join('\n    ')}
  </section>`;
}

/* Uma parte do guia. A que tem secções dentro (a 4 do IRS, as deduções)
   abre com o título e a introdução sobre o fundo, e as secções seguem em
   cartões, cada uma com o seu h3 e o seu número (4.1…); as outras são um
   cartão só.
   Recebe: s — a parte; i — a posição nas partes; cx — o guia que se desenha.
   Devolve: o HTML dela. */
function parteDoGuia(s, i, cx) {
  const num = String(i + 1);
  if (!s.seccoes) return seccaoEmCartao(s, num, 2, cx);
  return `  <section class="parte" id="${s.id}" aria-labelledby="t-${s.id}">
    <div class="parte-cabeca">
      <h2 id="t-${s.id}"><span class="num" aria-hidden="true">${num}</span>${esc(s.titulo)}</h2>
      ${s.intro.map((t) => `<p>${comLigacoes(t, cx)}</p>`).join('\n      ')}
    </div>
${s.seccoes.map((x, j) => seccaoEmCartao(x, num + '.' + (j + 1), 3, cx)).join('\n')}
  </section>`;
}

/* O índice: as partes numeradas pela lista e, dentro de uma parte com
   secções, as secções com o número escrito (4.1…), que a lista não sabe
   fazer.
   Recebe: guia — os dados do guia.
   Devolve: o HTML das <li> do índice (sem a do aviso do fim). */
function linhasDoIndice(guia) {
  return partesDaPagina(guia).map((s, i) => {
    if (!s.seccoes) return `      <li><a href="#${s.id}">${esc(s.titulo)}</a></li>`;
    return `      <li><a href="#${s.id}">${esc(s.titulo)}</a>
        <ol>
${s.seccoes.map((x, j) => `          <li><a href="#${x.id}"><span class="num-ind" aria-hidden="true">${i + 1}.${j + 1}</span>${esc(x.titulo)}</a></li>`).join('\n')}
        </ol>
      </li>`;
  }).join('\n');
}

/* Um bloco de dados para os motores de busca, num
   <script type="application/ld+json">, que não corre (a CSP_ESTRITA
   deixa-o). O «<» sai escapado (a sequência unicode 003C do JSON), para
   nenhum texto futuro fechar o bloco antes do tempo.
   Recebe: grafo — os nós do @graph. Devolve: o HTML do bloco. */
export function blocoDeDados(grafo) {
  const dados = { '@context': 'https://schema.org', '@graph': grafo };
  return '<script type="application/ld+json">' + JSON.stringify(dados).replace(/</g, '\\u003c') + '</script>';
}

// quem publica os guias, nos dados estruturados
const CASA = { '@type': 'Organization', name: 'Rendorium', url: SITIO + '/' };

/* Os dados estruturados de um guia, só na raiz (a pré-visualização não se
   apresenta como a original): o caminho (BreadcrumbList, Início › Guias ›
   o guia) e o artigo (Article), com a data da publicação e a da última
   revisão. Desde o KAN-213, com a resposta curta no resumo do artigo
   (abstract) e, num guia com perguntas frequentes, o FAQPage com cada
   pergunta e a sua resposta — o texto que está na página, sem as marcas das
   ligações (textoParaOsMotores), para um motor ou um modelo de linguagem as
   citarem como estão.
   Recebe: guia — os dados do guia. Devolve: o HTML do bloco. */
function dadosEstruturados(guia) {
  const url = SITIO + CAMINHO_GUIAS + '/' + guia.slug;
  const artigo = { '@type': 'Article', headline: guia.h1, description: guia.descricao, inLanguage: 'pt-PT', url,
    mainEntityOfPage: url, datePublished: guia.publicado, dateModified: guia.revisto, author: CASA,
    publisher: { ...CASA, logo: { '@type': 'ImageObject', url: SITIO + '/icon-512.png' } } };
  if (guia.resposta) artigo.abstract = textoParaOsMotores(guia.resposta);
  const grafo = [
    { '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Início', item: SITIO + '/' },
      { '@type': 'ListItem', position: 2, name: 'Guias', item: SITIO + CAMINHO_GUIAS },
      { '@type': 'ListItem', position: 3, name: guia.nomeCurto, item: url },
    ] },
    artigo,
  ];
  if (guia.perguntas) {
    grafo.push({ '@type': 'FAQPage', url: url + '#' + PERGUNTAS_ID, inLanguage: 'pt-PT',
      mainEntity: guia.perguntas.map((q) => ({ '@type': 'Question', name: textoParaOsMotores(q.p),
        acceptedAnswer: { '@type': 'Answer', text: textoDaResposta(q.r) } })) });
  }
  return blocoDeDados(grafo);
}

/* A cabeça do documento, a mesma em todas as páginas dos guias: as letras, a
   folha, as cores do browser e, na raiz, o que os motores e as redes leem
   (robots, canonical sem consulta, og e os dados estruturados). Fora da raiz,
   noindex e mais nada. Numa página dos guias, o /paginas/guias-pesquisa.js
   (a pesquisa enquanto se escreve, KAN-254), com defer; numa página com uma
   carta para copiar, a seguir a ele, o /paginas/guia.js (GUIAO_GUIA), com
   defer. Uma página com parâmetros de pesquisa (a /guias/todos?q=…) leva
   noindex,follow e nada do que se lê só na raiz: é a mesma lista, filtrada.
   Recebe: op — {titulo, descricao, raiz, caminho (o endereço canónico, sem
   consulta), tipo (o og:type), dados (o HTML do bloco de dados), guiao
   (verdadeiro numa página com carta: temMinuta), pesquisa (verdadeiro nas
   páginas dos guias), filtrada (verdadeiro com parâmetros de pesquisa)}.
   Devolve: o HTML de <!doctype html> até ao <body>. O <body> leva o id
   «topo», o alvo da seta de voltar ao topo (setaDoTopo): saltar para ele é
   ir ao princípio da página, com o cabeçalho e o caminho à vista. */
export function cabecaDoDocumento(op) {
  const naRaiz = op.raiz && op.filtrada ? '<meta name="robots" content="noindex,follow">' : op.raiz
    ? `<meta name="robots" content="index,follow">
<link rel="canonical" href="${SITIO}${op.caminho}">
<meta property="og:type" content="${op.tipo}">
<meta property="og:title" content="${esc(op.titulo)}">
<meta property="og:description" content="${esc(op.descricao)}">
<meta property="og:url" content="${SITIO}${op.caminho}">
<meta property="og:locale" content="pt_PT">
<meta name="twitter:card" content="summary">
${op.dados}`
    : '<meta name="robots" content="noindex,nofollow">';
  return `<!doctype html>
<html lang="pt-PT"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="#F2F3F6" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0B111E" media="(prefers-color-scheme: dark)">
<title>${esc(op.titulo)}</title>
<meta name="description" content="${esc(op.descricao)}">
${naRaiz}
<link rel="icon" href="/icon-192.png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preload" href="/fonts/bricolage-grotesque.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/geist.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/paginas/guia.css">${op.pesquisa ? '\n<script src="/paginas/guias-pesquisa.js" defer></script>' : ''}${op.guiao ? '\n<script src="/paginas/guia.js" defer></script>' : ''}
</head><body id="topo">`;
}

/* O form da pesquisa dos guias (KAN-254), o mesmo em todo o lado: vai por
   GET para a /guias/todos, onde o servidor faz a mesma pesquisa sem
   JavaScript; com ele, o /paginas/guias-pesquisa.js filtra enquanto se
   escreve e lê o mês da época (data-mes). O rótulo é só para o leitor de
   ecrã: a lupa à frente do campo e o «Ex: …» dizem o que é. A marcação é o
   contrato com o script (o comentário do topo de guias/pesquisa-cliente.js).
   Recebe: op — {id (o prefixo dos ids, único na página), mes (1 a 12), q
   (o que se escreveu, ou ''), sugestoes (verdadeiro para levar a caixa das
   sugestões, que o script enche), escondidos ({nome: valor} dos
   <input type="hidden">: o tema e a ordem escolhidos na /guias/todos),
   limpar (o endereço do «×» que limpa a pesquisa, ou null sem ele), classe
   (uma classe a somar, ou '')}.
   Devolve: o HTML do <form>. */
function formDaPesquisa(op) {
  const q = op.q || '';
  const escondidos = Object.entries(op.escondidos || {}).filter(([, v]) => v)
    .map(([k, v]) => `
  <input type="hidden" name="${esc(k)}" value="${esc(v)}">`).join('');
  const limpar = op.limpar ? `
    <a class="pesquisa-limpar" href="${esc(op.limpar)}" aria-label="Limpar a pesquisa" data-limpar-guias${q ? '' : ' hidden'}>${icone(CRUZ, 'cruz')}</a>` : '';
  const sugestoes = op.sugestoes ? `
  <div class="pesquisa-sugestoes" id="${op.id}-sugestoes" data-sugestoes-guias hidden></div>` : '';
  return `<form class="pesquisa-guias${op.classe ? ' ' + op.classe : ''}" role="search" action="${CAMINHO_TODOS}" method="get" data-pesquisa-guias data-mes="${op.mes}">
  <label class="so-leitor" for="${op.id}-campo">Pesquisar nos guias</label>
  <div class="pesquisa-caixa">
    ${icone(LUPA, 'procurar')}
    <input type="search" name="q" id="${op.id}-campo" data-campo-guias placeholder="${PESQUISA_EXEMPLO}" autocomplete="off" enterkeyhint="search" value="${esc(q)}">${limpar}
  </div>${escondidos}${sugestoes}
</form>`;
}

/* O cabeçalho de vidro, o mesmo da montra (landing.js:paginaLanding): a
   marca, o «Guias», o «Entrar» e o «Criar conta» em linha no computador, e
   no telemóvel a marca, o «Criar conta» e o ☰ da gaveta, com o «Guias» e o
   «Entrar». Na página /guias o «Guias» é a página atual (aria-current, e a
   tinta da frente no CSS); na /guias/todos é a secção atual
   (aria-current="true": a página é outra, dentro dos guias).

   Em cada guia, a pesquisa (KAN-254, decisão do Martinho): no computador,
   uma lupa ao lado do «Guias» (um <details>, sem JavaScript) que abre o
   campo num painel por baixo do cabeçalho; no telemóvel, o campo no topo da
   gaveta. Na /guias e na /guias/todos não há nem uma nem outro: o campo já
   está à vista na página. Na /assistentes, também não (não é um guia).
   Recebe: inicio — o endereço da montra ('/' ou '/montra'); naLista —
   verdadeiro na página /guias, 'todos' na /guias/todos; mes — o mês da
   época (1 a 12) para a pesquisa de um guia, ou nada sem ela.
   Devolve: o HTML do cabeçalho, da ligação de saltar à faixa. */
export function cabecalhoDasPaginas(inicio, naLista, mes) {
  const atual = naLista === 'todos' ? ' aria-current="true"' : naLista ? ' aria-current="page"' : '';
  const comPesquisa = !naLista && !!mes;
  const lupa = comPesquisa ? `
    <details class="lupa">
      <summary class="lupa-botao" aria-label="Pesquisar nos guias">${icone(LUPA, 'procurar')}${icone(CRUZ, 'cruz')}</summary>
      <div class="lupa-painel">
${recuar(formDaPesquisa({ id: 'lupa', mes, sugestoes: true }), 8)}
      </div>
    </details>` : '';
  const ligacoes = `<a href="${CAMINHO_GUIAS}"${atual}><span>Guias</span>${icone(SEGUIR, 'seguir')}</a>
        <a href="${APP}"><span>Entrar</span>${icone(SEGUIR, 'seguir')}</a>`;
  const painel = comPesquisa
    ? `<div class="gaveta-painel">
${recuar(formDaPesquisa({ id: 'gaveta', mes, sugestoes: true, classe: 'na-gaveta' }), 8)}
        <nav class="gaveta-ligacoes" aria-label="Menu">
        ${ligacoes}
        </nav>
      </div>`
    : `<nav class="gaveta-painel" aria-label="Menu">
        ${ligacoes}
      </nav>`;
  return `<a class="saltar" href="#conteudo">Saltar para o conteúdo</a>
<div class="faixa-topo">
  <header>
    <a class="marca" href="${inicio}">${marca()}<span>Rendorium</span></a>
    <a class="btn fantasma em-linha guias" href="${CAMINHO_GUIAS}"${atual}>Guias</a>${lupa}
    <a class="btn fantasma em-linha entrar" href="${APP}">Entrar</a>
    <a class="btn primary" href="${APP}/?criar=1">Criar conta</a>
    <details class="gaveta">
      <summary class="gaveta-botao" aria-label="Menu">${icone(MENU, 'riscas')}${icone(CRUZ, 'cruz')}</summary>
      ${painel}
    </details>
  </header>
</div>`;
}

/* Recua um pedaço de HTML, para a página sair legível a quem a abre.
   Recebe: html — o texto; n — quantos espaços à frente de cada linha.
   Devolve: o texto recuado. */
function recuar(html, n) {
  const r = ' '.repeat(n);
  return html.split('\n').map((l) => r + l).join('\n');
}

/* O caminho no topo: Início › Guias numa página de guia (com o nome curto
   dele no fim), ou Início › Guias na lista. A página atual não é ligação,
   e diz-se com aria-current.
   Recebe: inicio — o endereço da montra; atual — o nome curto do guia, ou
   null na lista. Devolve: o HTML do <nav>. */
function caminhoDasPaginas(inicio, atual) {
  const guias = atual
    ? `<li><span class="separador" aria-hidden="true">›</span><a href="${CAMINHO_GUIAS}">Guias</a></li>
      <li><span class="separador" aria-hidden="true">›</span><span class="atual" aria-current="page">${esc(atual)}</span></li>`
    : '<li><span class="separador" aria-hidden="true">›</span><span class="atual" aria-current="page">Guias</span></li>';
  return `<nav class="caminho" aria-label="Caminho">
    <ol>
      <li><a href="${inicio}">Início</a></li>
      ${guias}
    </ol>
  </nav>`;
}

/* O fecho e o rodapé, os mesmos em todas as páginas dos guias: o cartão
   cobalto com o «Criar conta grátis» e as ligações do fim.
   Recebe: fecho — {titulo, texto}; inicio — o endereço da montra; qa — o
   HTML da pílula do QA ('' sem ela); cx — o guia que se desenha, para as
   referências do texto (ou null na lista); seta — o HTML da seta de voltar
   ao topo (setaDoTopo), entre o </main> e o rodapé, ou '' (na lista, que
   é curta).
   Devolve: o HTML, do fecho ao </html>. */
export function fimDasPaginas(fecho, inicio, qa, cx, seta = '') {
  return `  <section class="fecho" aria-labelledby="t-fecho">
    <div class="fecho-texto">
      <h2 id="t-fecho">${esc(fecho.titulo)}</h2>
      <p>${cx ? comLigacoes(fecho.texto, cx) : esc(fecho.texto)}</p>
    </div>
    <div class="fecho-botoes">
      <a class="btn claro" href="${APP}/?criar=1">Criar conta grátis</a>
    </div>
  </section>
</main>
${seta}<footer class="wrap rodape">
  <span class="rodape-marca">${marca()}<span>© ${new Date().getFullYear()} Rendorium</span></span>
  <a href="${inicio}">Início</a>
  <a href="${CAMINHO_GUIAS}">Guias</a>
  <a href="/assistentes">A calculadora no Claude</a>
  <a href="/termos">Termos e Condições</a>
  <a href="/privacidade">Política de Privacidade</a>
</footer>
${qa}</body></html>`;
}

/* A seta de voltar ao topo (KAN-217): uma ligação para o <body id="topo">,
   sem JavaScript, igual ao «Topo» da app (index.html:#toTop): ao centro, em
   baixo. Só aparece depois de a pessoa ter descido 420 px, como na app, e o
   salto é suave só sem «menos movimento»; tudo no CSS
   (CSS_GUIA, «a seta de voltar ao topo»). Filha do <body> (o CSS pergunta-lhe
   o --descido), entre o </main> e o rodapé: no Tab vem a seguir ao «Criar
   conta grátis» do fecho, e o rodapé e a pílula do QA ficam como estavam.
   Devolve: o HTML da ligação, com a quebra de linha do fim. */
function setaDoTopo() {
  return `<a class="topo-seta" href="#topo">${icone(SUBIR, 'subir')}<span class="so-leitor">Voltar ao topo</span></a>
`;
}

/* A resposta de uma página dos guias, com a CSP_ESTRITA.
   Recebe: html — a página; raiz — verdadeiro em rendorium.com.
   Devolve: a Response. */
function respostaDaPagina(html, raiz) {
  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Security-Policy': CSP_ESTRITA,
      // como os documentos: uma hora na raiz, nada na pré-visualização
      'Cache-Control': raiz ? 'public, max-age=3600' : 'no-store',
    },
  });
}

/* A página de um guia, desenhada a partir dos dados dele (o formato do
   GUIA_IRS): o cabeçalho, o caminho (Início › Guias › o nome curto), a
   cabeça (o chapéu, o h1, o parágrafo de baixo), a resposta curta (quando
   o guia a tem, KAN-213), a ficha (para quem e quando foi verificado), a
   introdução, o índice, as partes em cartões numerados (com as perguntas
   frequentes antes das fontes, quando o guia as tem), o aviso do fim (a caixa do escudo, quando o guia o tem), o
   «Voltar ao início», o fecho, o rodapé e a seta de voltar ao topo
   (setaDoTopo).

   Fora do domínio raiz é uma pré-visualização, como os documentos legais:
   leva `noindex`, não declara canonical nem dados estruturados, e o «início»
   aponta para /montra — ali a raiz é a app. Com a consulta de uma
   calculadora o canonical continua o do guia, sem ela.
   Recebe: op — {raiz, qa, guia, consulta, guias}: raiz verdadeiro quando
   está a ser servido em rendorium.com; qa — o HTML da pílula do QA
   (equipa-qa.js:pilulaDasPaginas), já pronto e escrito tal e qual antes do
   </body>; só o index.js o passa, e só no dev (por omissão, nada); guia —
   os dados do guia (por omissão, o do IRS); consulta — os URLSearchParams
   do pedido, que a calculadora lê (por omissão, nenhuns); guias — o
   registo dos guias (o GUIAS do indice.js, que o index.js passa, como na
   paginaGuias), com que se confere cada ligação a outro guia
   (ligacaoParaGuia); sem ele, um guia que cite outro falha alto; data — a
   Date de agora (por omissão; os testes passam outra), cujo mês em Lisboa
   vai para a pesquisa do cabeçalho (data-mes), a da lupa e a da gaveta.
   Devolve: uma Response HTML. */
export function paginaGuia(op) {
  const raiz = !!(op && op.raiz);
  const qa = op && typeof op.qa === 'string' ? op.qa : '';
  const guia = (op && op.guia) || GUIA_IRS;
  conferirPerguntas(guia);
  const guias = op && Array.isArray(op.guias) ? op.guias : null;
  const cx = { guia, fontes: guia.fontes, consulta: (op && op.consulta) || null, n: 0, guias };
  const inicio = raiz ? '/' : '/montra';
  const caminho = CAMINHO_GUIAS + '/' + guia.slug;
  const aviso = guia.aviso ? `

  <aside class="seguranca" id="seguranca" aria-labelledby="t-seguranca">
    ${icone(ESCUDO, 'escudo')}
    <div>
      <h2 id="t-seguranca">${esc(guia.aviso.titulo)}</h2>
      ${guia.aviso.paragrafos.map((t) => `<p>${comLigacoes(t, cx)}</p>`).join('\n      ')}${guia.aviso.destaque ? `
      <p class="aviso-app">${esc(guia.aviso.destaque)}</p>` : ''}
    </div>
  </aside>` : '';
  const html = `${cabecaDoDocumento({ titulo: guia.h1, descricao: guia.descricao, raiz, caminho, tipo: 'article',
    dados: raiz ? dadosEstruturados(guia) : '', guiao: temMinuta(guia), pesquisa: true })}
${cabecalhoDasPaginas(inicio, false, mesEmLisboa((op && op.data) || new Date()))}
<main class="wrap" id="conteudo">
  ${caminhoDasPaginas(inicio, guia.nomeCurto)}
  <div class="cabeca">
    <p class="chapeu">${esc(guia.chapeu)}</p>
    <h1>${esc(guia.h1)}</h1>
    <p class="sub">${esc(guia.sub)}</p>
  </div>${respostaCurta(guia, cx)}

  <dl class="ficha">
    <div><dt>Para quem</dt><dd>${comLigacoes(guia.paraQuem, cx)}</dd></div>
    <div><dt>Verificado a</dt><dd><time datetime="${guia.revisto}">${dataPorExtenso(guia.revisto)}</time></dd></div>
  </dl>

  <p class="intro">${comLigacoes(guia.intro, cx)}</p>

  <nav class="indice" aria-label="Neste guia">
    <p class="indice-tit">Neste guia</p>
    <ol>
${linhasDoIndice(guia)}${guia.aviso ? `
      <li><a href="#seguranca">${esc(guia.aviso.indice || guia.aviso.titulo)}</a></li>` : ''}
    </ol>
  </nav>

${partesDaPagina(guia).map((s, i) => parteDoGuia(s, i, cx)).join('\n\n')}${aviso}

  <p class="voltar"><a class="btn" href="${inicio}">${icone(VOLTAR, 'seta')}<span>Voltar ao início</span></a></p>

${fimDasPaginas(guia.fecho, inicio, qa, cx, setaDoTopo())}`;
  const corpo = html.indexOf('<main');
  return respostaDaPagina(html.slice(0, corpo) + percentagensJuntas(html.slice(corpo)), raiz);
}

/* O número e o % na mesma linha: o espaço entre os dois passa a um que não
   parte. É aqui, na página já escrita, e não frase a frase, para valer em
   todos os guias e nos que vierem (KAN-308: no telemóvel lia-se «Os 20» numa
   linha e «% não entram» na seguinte). Só mexe no texto entre as etiquetas:
   os atributos (a minuta que se copia) ficam como estão.
   Recebe: html — o corpo da página. Devolve: o mesmo, com as percentagens juntas. */
function percentagensJuntas(html) {
  return html.replace(/>[^<]*</g, (t) => t.replace(/(\d) %/g, '$1&nbsp;%'));
}

/* O cartão de um guia nas listas (a /guias e a /guias/todos): o chapéu, o
   título (o h1 do guia, o que quem clica vai encontrar), a descrição e a
   data da verificação. O cartão inteiro é a ligação (o ::after da ligação
   do título estica-se por cima dele), e o leitor de ecrã ouve só o título.
   Recebe: g — os dados do guia; escondido — verdadeiro para o cartão sair
   com hidden (a /guias/todos deixa-o no HTML, fora da pesquisa).
   Devolve: o HTML do <li>. */
function cartaoDoGuia(g, escondido) {
  return `    <li class="guia-item" data-slug="${esc(g.slug)}"${escondido ? ' hidden' : ''}>
      <span class="ic" aria-hidden="true">${icone(DOCUMENTO, 'doc')}</span>
      <div class="guia-item-texto">
        <p class="chapeu">${esc(g.chapeu)}</p>
        <h2><a href="${CAMINHO_GUIAS}/${g.slug}">${esc(g.h1)}</a></h2>
        <p class="guia-desc">${esc(g.descricao)}</p>
        <p class="guia-meta"><span>Verificado a <time datetime="${g.revisto}">${dataPorExtenso(g.revisto)}</time></span><span class="guia-ler" aria-hidden="true">Ler o guia${icone(SEGUIR, 'seguir')}</span></p>
      </div>
    </li>`;
}

/* A lista dos guias dos dados estruturados (ItemList), pela ordem da página.
   Recebe: nome — o nome da lista; guias — os dados dos guias, pela ordem.
   Devolve: o nó ItemList. */
function listaDosDados(nome, guias) {
  return { '@type': 'ItemList', name: nome, itemListElement: guias.map((g, i) => (
    { '@type': 'ListItem', position: i + 1, name: g.h1, url: SITIO + CAMINHO_GUIAS + '/' + g.slug })) };
}

/* A página /guias: os guias mais relevantes e a pesquisa (KAN-254). Por
   cima, o campo à vista, com as sugestões enquanto se escreve (o
   /paginas/guias-pesquisa.js) e, sem JavaScript, o Enter leva à
   /guias/todos com a pesquisa feita no servidor. Por baixo, os quatro em
   destaque (guias/pesquisa.js:guiasEmDestaque): os da época do ano
   primeiro, e fora dela os fixos — a época escolhe, mas não se anuncia: o
   título da secção não promete prazos nem datas. No fim, «Ver todos os N
   guias», para a /guias/todos. Na raiz leva o caminho (BreadcrumbList) e
   os destaques (ItemList) nos dados estruturados; fora dela, noindex, como
   as outras páginas.
   Recebe: op — {raiz, qa, guias, data}: raiz e qa como na paginaGuia;
   guias — os dados dos guias, pela ordem (o GUIAS do indice.js, que o
   index.js passa: este módulo não o importa, porque o registo importa
   daqui o do IRS); data — a Date de agora (por omissão; os testes passam
   outra), que escolhe a época.
   Devolve: uma Response HTML. */
export function paginaGuias(op) {
  const raiz = !!(op && op.raiz);
  const qa = op && typeof op.qa === 'string' ? op.qa : '';
  const guias = op && op.guias;
  if (!Array.isArray(guias) || !guias.length) throw new Error('a página /guias precisa da lista dos guias');
  const data = (op && op.data) || new Date();
  const destaques = guiasEmDestaque(guias, data);
  const inicio = raiz ? '/' : '/montra';
  const titulo = 'Guias para senhorios: rendas, contratos e IRS';
  const descricao = 'Guias grátis para senhorios, com a lei e as fontes oficiais: o IRS das rendas, atualizar a renda, ' +
    'rendas moderadas, rendas em atraso e recibos de renda.';
  const dados = blocoDeDados([
    { '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Início', item: SITIO + '/' },
      { '@type': 'ListItem', position: 2, name: 'Guias', item: SITIO + CAMINHO_GUIAS },
    ] },
    listaDosDados('Guias para senhorios em destaque', destaques),
  ]);
  const html = `${cabecaDoDocumento({ titulo, descricao, raiz, caminho: CAMINHO_GUIAS, tipo: 'website', dados, pesquisa: true })}
${cabecalhoDasPaginas(inicio, true)}
<main class="wrap" id="conteudo">
  ${caminhoDasPaginas(inicio, null)}
  <div class="cabeca">
    <p class="chapeu">Grátis, com as fontes oficiais</p>
    <h1>Guias para senhorios</h1>
    <p class="sub">O que a lei diz sobre as tuas rendas, explicado passo a passo. Cada guia diz onde está escrita cada
    regra, com a ligação para a fonte oficial.</p>
  </div>

${recuar(formDaPesquisa({ id: 'pesquisa', mes: mesEmLisboa(data), sugestoes: true, classe: 'na-pagina' }), 2)}

  <section class="destaques" aria-labelledby="t-destaques">
    <h2 class="seccao-tit" id="t-destaques">Em destaque</h2>
    <ul class="guias-lista" role="list">
${destaques.map((g) => cartaoDoGuia(g, false)).join('\n')}
    </ul>
    <p class="ver-todos"><a class="btn" href="${CAMINHO_TODOS}"><span>Ver todos os ${guias.length} guias</span>${icone(SEGUIR, 'seguir')}</a></p>
  </section>

${fimDasPaginas(GUIA_IRS.fecho, inicio, qa, null)}`;
  return respostaDaPagina(html, raiz);
}

// os nomes das ordens da /guias/todos, pelo valor do parâmetro «ordem» (guias/pesquisa.js:ORDENS)
const NOMES_DAS_ORDENS = { relevancia: 'Relevância', recentes: 'Mais recentes', az: 'A a Z' };

/* O endereço da /guias/todos com uma pesquisa, para os chips, as ordens e o
   «×»: só os parâmetros com valor, e a ordem por omissão (a relevância) fica
   de fora, para o mesmo resultado ter um endereço só.
   Recebe: p — {q, tema, ordem}.
   Devolve: o endereço (por escapar). */
function enderecoDaLista(p) {
  const u = new URLSearchParams();
  if (p.q) u.set('q', p.q);
  if (p.tema) u.set('tema', p.tema);
  if (p.ordem && p.ordem !== 'relevancia') u.set('ordem', p.ordem);
  const c = u.toString();
  return CAMINHO_TODOS + (c ? '?' + c : '');
}

/* O que a /guias/todos lê da consulta: o texto, o tema e a ordem. Um tema
   que não existe e uma ordem que não é uma das ORDENS contam como nenhum; o
   tema lê-se sem ligar a acentos nem a maiúsculas, e fica com o nome do
   índice. A relevância, por ser a ordem por omissão, fica vazia.
   Recebe: consulta — os URLSearchParams do pedido (ou null); temas — os de
   temasDosGuias.
   Devolve: {q, tema, ordem, filtrada}: filtrada é verdadeiro quando o
   endereço traz q, tema ou ordem (mesmo vazios: é uma pesquisa). */
function pesquisaDaConsulta(consulta, temas) {
  const ler = (k) => (consulta && typeof consulta.get === 'function' && consulta.get(k)) || '';
  const t = normalizar(ler('tema'));
  const achado = t ? temas.find((x) => normalizar(x.tema) === t) : null;
  const o = ler('ordem');
  return {
    q: ler('q').slice(0, 200),
    tema: achado ? achado.tema : '',
    ordem: ORDENS.includes(o) && o !== 'relevancia' ? o : '',
    filtrada: !!consulta && typeof consulta.has === 'function' && ['q', 'tema', 'ordem'].some((k) => consulta.has(k)),
  };
}

/* A página /guias/todos (KAN-254): todos os guias já escritos, com a
   pesquisa. Por cima, o campo (com o «×» que limpa só o texto), os chips dos
   temas (o «Todos» e um por tema, cada um com quantos guias tem pelos olhos
   do texto escrito, como os chips da app) e a barra com a contagem e as
   ordens (Relevância, Mais recentes, A a Z). Por baixo, a lista: os onze
   cartões estão sempre no HTML, pela ordem da pesquisa (procurar), e os que
   ela deixa de fora saem depois, com hidden — o /paginas/guias-pesquisa.js
   mostra-os e esconde-os enquanto se escreve, sem pedir nada ao servidor. O
   vazio diz o que fazer e leva «Limpar a pesquisa».

   Sem JavaScript tudo vai por GET: o Enter manda o form (com o tema e a
   ordem escolhidos em campos escondidos), e os chips e as ordens são
   ligações que guardam os outros parâmetros. Sem parâmetros a página é
   indexável, com o canonical e os dados estruturados (o caminho e a lista
   toda); com eles, noindex,follow, sem canonical nem dados: é a mesma
   lista, filtrada.
   Recebe: op — {raiz, qa, guias, consulta, data}: raiz, qa e guias como na
   paginaGuias; consulta — os URLSearchParams do pedido (por omissão,
   nenhuns); data — a Date de agora (por omissão), que dá o mês da época.
   Devolve: uma Response HTML. */
export function paginaTodosOsGuias(op) {
  const raiz = !!(op && op.raiz);
  const qa = op && typeof op.qa === 'string' ? op.qa : '';
  const guias = op && op.guias;
  if (!Array.isArray(guias) || !guias.length) throw new Error('a página /guias/todos precisa da lista dos guias');
  const mes = mesEmLisboa((op && op.data) || new Date());
  const indice = indiceDaPesquisa(guias);
  const temas = temasDosGuias(indice);
  const p = pesquisaDaConsulta((op && op.consulta) || null, temas);
  const porSlug = new Map(guias.map((g) => [g.slug, g]));
  const passam = procurar(indice, { q: p.q, tema: p.tema, ordem: p.ordem, mes });
  const ficam = new Set(passam.map((e) => e.slug));
  const fora = procurar(indice, { ordem: p.ordem, mes }).filter((e) => !ficam.has(e.slug));
  const ordenados = [...passam, ...fora].map((e) => porSlug.get(e.slug));
  const n = passam.length;
  const inicio = raiz ? '/' : '/montra';
  const titulo = 'Todos os guias para senhorios: pesquisa e temas';
  const descricao = 'Todos os guias grátis para senhorios, com a lei e as fontes oficiais: pesquisa pelo nome, pelo tema ' +
    'ou pela data, e vê primeiro os mais recentes.';
  const dados = raiz && !p.filtrada ? blocoDeDados([
    { '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Início', item: SITIO + '/' },
      { '@type': 'ListItem', position: 2, name: 'Guias', item: SITIO + CAMINHO_GUIAS },
      { '@type': 'ListItem', position: 3, name: 'Todos os guias', item: SITIO + CAMINHO_TODOS },
    ] },
    listaDosDados('Todos os guias para senhorios', ordenados),
  ]) : '';
  const quantos = (t) => procurar(indice, { q: p.q, tema: t, mes }).length;
  const chip = (t, nome) => `      <li><a class="chip" href="${esc(enderecoDaLista({ ...p, tema: t }))}" data-tema="${esc(t)}"${t === p.tema ? ' aria-current="true"' : ''}>${esc(nome)} <span class="chip-n" data-n>${quantos(t)}</span></a></li>`;
  const ordem = (o) => `      <li><a class="chip" href="${esc(enderecoDaLista({ ...p, ordem: o }))}" data-ordem="${o}"${o === (p.ordem || 'relevancia') ? ' aria-current="true"' : ''}>${NOMES_DAS_ORDENS[o]}</a></li>`;
  const html = `${cabecaDoDocumento({ titulo, descricao, raiz, caminho: CAMINHO_TODOS, tipo: 'website', dados, pesquisa: true, filtrada: p.filtrada })}
${cabecalhoDasPaginas(inicio, 'todos')}
<main class="wrap" id="conteudo">
  ${caminhoDasPaginas(inicio, 'Todos os guias')}
  <div class="cabeca">
    <p class="chapeu">Guias para senhorios</p>
    <h1>Todos os guias</h1>
    <p class="sub">Os ${guias.length} guias, com a lei e as fontes oficiais. Pesquisa pelo nome, pelo tema ou pela data.</p>
  </div>

${recuar(formDaPesquisa({ id: 'pesquisa', mes, q: p.q, escondidos: { tema: p.tema, ordem: p.ordem },
    limpar: enderecoDaLista({ ...p, q: '' }), classe: 'na-pagina' }), 2)}

  <nav class="guias-temas" aria-label="Temas">
    <ul class="chips" role="list">
${[chip('', 'Todos'), ...temas.map((t) => chip(t.tema, t.tema))].join('\n')}
    </ul>
  </nav>

  <div class="guias-barra">
    <p class="guias-contagem" data-contagem-guias aria-live="polite" data-singular="{n} guia" data-plural="{n} guias">${n} ${n === 1 ? 'guia' : 'guias'}</p>
    <nav class="guias-ordens" aria-labelledby="t-ordem">
      <span class="ordens-rotulo" id="t-ordem">Ordenar</span>
      <ul class="chips" role="list">
${ORDENS.map(ordem).join('\n')}
      </ul>
    </nav>
  </div>

  <ul class="guias-lista" role="list" data-lista-guias data-mes="${mes}">
${ordenados.map((g) => cartaoDoGuia(g, !ficam.has(g.slug))).join('\n')}
  </ul>

  <div class="guias-vazio" data-guias-vazio${n ? ' hidden' : ''}>
    ${icone(LUPA, 'procurar')}
    <p class="vazio-tit">Nenhum guia encontrado</p>
    <p>Experimenta outra palavra, ou escolhe outro tema.</p>
    <a class="btn" href="${CAMINHO_TODOS}">Limpar a pesquisa</a>
  </div>

${fimDasPaginas(GUIA_IRS.fecho, inicio, qa, null, setaDoTopo())}`;
  return respostaDaPagina(html, raiz);
}

/* Os estilos do guia, servidos em /paginas/guia.css (paginas-recursos.js):
   a página vai com a CSP_ESTRITA, que não aplica estilos escritos no HTML.
   As letras e os tokens são os da montra (landing.js:CSS_LANDING), e a
   escala de letra e de espaço é a da skill da montra (B1, B2). */
export const CSS_GUIA = `/* As letras da app, auto-alojadas (a CSP só deixa font-src 'self'): as
   mesmas declarações do CSS_LANDING (landing.js), do CSS_LEGAL e do CSS_TESTE,
   e um teste confere que não divergem. */
@font-face{font-family:'Geist';src:url(/fonts/geist.woff2) format('woff2');font-weight:100 900;font-style:normal;font-display:swap;
  unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}
@font-face{font-family:'Bricolage Grotesque';src:url(/fonts/bricolage-grotesque.woff2) format('woff2');font-weight:200 800;font-style:normal;font-display:swap;
  unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}

/* os tokens da app que o guia usa; a marca é cobalto nos dois temas */
:root{color-scheme:light dark;
  --bg:#F2F3F6;--card:#FFFFFF;--tint:#F6F7F9;--press:#E9ECF2;
  --ink:#121826;--muted:#4F586B;--faint:#687083;--line:#E2E5EB;--line2:#CDD2DB;
  --accent:#2952D9;--accent-ink:#FFFFFF;--accent-soft:#E9EEFC;--accent-text:#1D3FB0;--accent-press:#1D3FB0;
  --in:#16775A;--in-soft:#E2F3EB;--warn:#8F5600;--warn-soft:#FFF1D1;--danger:#B42318;--danger-soft:#FDE8E6;
  --blur:rgba(242,243,246,.94);--marca:#2952D9;--marca-casa:#FFFFFF;
  --fecho-fundo:#2952D9;--fecho-tinta:#FFFFFF;--fecho-sub:#DCE4FB;
  --fecho-botao:#FFFFFF;--fecho-botao-tinta:#1D3FB0;--fecho-botao-hover:#E9EEFC;
  --rapido:.12s;--medio:.2s;--curva:cubic-bezier(.22,1,.36,1);--curva-sai:cubic-bezier(.4,0,1,1);
  --sombra-topo:0 8px 22px rgba(0,0,0,.24);
  /* a área segura, com os nomes da app (estilos.css): no browser é o env();
     dentro da APK o env() vale 0 (as barras descem a zero até à WebView), e
     é a APK que escreve as quatro no <html> (MainActivity.java:INSETS_JS),
     por cima destas. Ninguém lê o env() direto (KAN-223) */
  --inset-top:env(safe-area-inset-top,0px);--inset-bottom:env(safe-area-inset-bottom,0px);
  --inset-left:env(safe-area-inset-left,0px);--inset-right:env(safe-area-inset-right,0px)}
@media(prefers-color-scheme:dark){:root{
  --bg:#0B111E;--card:#141C2C;--tint:#1A2335;--press:#253049;
  --ink:#E9EDF5;--muted:#AEB7C9;--faint:#8C96AB;--line:#253049;--line2:#33405C;
  --accent:#7C9BFF;--accent-ink:#0B111E;--accent-soft:#1E2A4D;--accent-text:#B5C6FF;--accent-press:#9DB3FF;
  --in:#4CC79A;--in-soft:#123327;--warn:#F2C25A;--warn-soft:#352A12;--danger:#FF8A80;--danger-soft:#3D1A1A;
  --blur:rgba(11,17,30,.92);
  --fecho-fundo:#1E2A4D;--fecho-tinta:#E9EDF5;--fecho-sub:#AEB7C9;
  --fecho-botao:#7C9BFF;--fecho-botao-tinta:#0B111E;--fecho-botao-hover:#9DB3FF}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);
  font-family:'Geist',system-ui,-apple-system,'Segoe UI',sans-serif;
  font-size:16px;line-height:1.6;-webkit-font-smoothing:antialiased;-webkit-text-size-adjust:100%;
  padding:0 var(--inset-right) 0 var(--inset-left)}
h1,h2,h3,h4{font-family:'Bricolage Grotesque','Geist',system-ui,sans-serif;font-weight:650;letter-spacing:-.02em;
  margin:0;text-wrap:balance}
p{margin:0;text-wrap:pretty}
a{color:var(--accent-text)}
a:focus-visible{outline:2px solid var(--accent);outline-offset:3px;border-radius:4px}
.wrap{max-width:820px;margin:0 auto;padding-left:clamp(16px,4vw,32px);padding-right:clamp(16px,4vw,32px)}
.i{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;flex:none}
/* o que só o leitor de ecrã ouve */
.so-leitor{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);
  white-space:nowrap;border:0}

/* a ligação para saltar o cabeçalho, que só aparece com o foco do teclado */
.saltar{position:absolute;left:16px;top:-64px;z-index:30;display:inline-flex;align-items:center;min-height:44px;
  padding:0 16px;border-radius:12px;background:var(--card);color:var(--ink);font-weight:600;
  border:1px solid var(--line2);text-decoration:none}
.saltar:focus{top:calc(12px + var(--inset-top))}

/* o cabeçalho de vidro da montra e dos documentos, que acompanha o scroll */
.faixa-topo{position:sticky;top:0;z-index:20;padding-top:var(--inset-top);background:var(--blur);
  -webkit-backdrop-filter:blur(12px) saturate(140%);backdrop-filter:blur(12px) saturate(140%);
  border-bottom:1px solid var(--line)}
header{display:flex;align-items:center;gap:8px;max-width:820px;margin:0 auto;min-height:64px;
  padding:0 clamp(16px,4vw,32px)}
.marca{display:flex;align-items:center;gap:8px;min-height:44px;margin-right:auto;color:var(--ink);text-decoration:none;
  font-family:'Bricolage Grotesque','Geist',system-ui,sans-serif;font-weight:650;font-size:20px;letter-spacing:-.02em}
/* a marca da app (estilos.css:.marca): o quadrado cobalto com a casa branca
   ao centro (guia-vista.js:marca), em 60 % do quadrado, para servir aos 30,
   44 e 24 px; o traço de 1,8 na grelha de 24 escala com ela */
.mark{display:grid;place-items:center;flex:none;width:30px;height:30px;border-radius:8px;
  background:var(--marca);color:var(--marca-casa)}
.mark svg{display:block;width:60%;height:60%;fill:none;stroke:currentColor;stroke-width:1.8;
  stroke-linecap:round;stroke-linejoin:round}

/* os botões da montra: os da app, 44 px e raio 12 (o <button> da calculadora também) */
a.btn,button.btn{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 16px;border-radius:12px;
  border:1px solid var(--line2);background:var(--card);color:var(--ink);text-decoration:none;
  font-family:inherit;font-weight:600;font-size:16px;white-space:nowrap;cursor:pointer;
  -webkit-tap-highlight-color:transparent;
  transition:transform var(--rapido) var(--curva),background-color var(--rapido) var(--curva),
    border-color var(--rapido) var(--curva)}
a.btn.primary,button.btn.primary{background:var(--accent);color:var(--accent-ink);border-color:var(--accent)}
a.btn.fantasma{background:transparent;border-color:transparent}
a.btn:active,button.btn:active{transform:scale(.97)}
a.btn:focus-visible,button.btn:focus-visible{outline:2px solid var(--accent);outline-offset:3px;border-radius:12px}

/* ------------------------------------------------------------ o caminho
   Início › Guias › o guia, no topo (na lista, Início › Guias). A página atual distingue-se pela tinta e pelo
   peso, e a ligação pelo cobalto e pelo sublinhado: o escuro forçado do
   Samsung Internet mexe nos fundos, e a frente sobrevive. */
.caminho{padding-top:16px;font-size:14px}
.caminho ol{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;align-items:center;column-gap:8px}
.caminho li{display:flex;align-items:center;gap:8px;min-width:0}
.caminho a{position:relative;display:inline-flex;align-items:center;min-height:44px;font-weight:500;
  text-decoration:underline;text-decoration-color:color-mix(in srgb,var(--accent-text) 40%,transparent);
  text-underline-offset:3px}
/* o «Início» é curto: o alvo do dedo alarga-se 8 px para cada lado, sem
   empurrar o separador (44 px ou mais) */
.caminho a::after{content:'';position:absolute;top:0;bottom:0;left:-8px;right:-8px}
.caminho .separador{color:var(--muted)}
.caminho .atual{color:var(--ink);font-weight:600}

/* ------------------------------------------------------------ a cabeça */
.cabeca{display:flex;flex-direction:column;gap:12px;padding-top:16px;max-width:680px}
.chapeu{font-size:14px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:var(--accent-text)}
h1{font-size:clamp(30px,5.4vw,48px);line-height:1.08}
.sub{font-size:18px;color:var(--muted)}
.ficha{display:flex;flex-wrap:wrap;gap:12px 32px;margin:24px 0 0;padding:16px 24px;border-radius:16px;
  background:var(--card);border:1px solid var(--line);font-size:14px}
.ficha div{flex:1 1 220px;min-width:0}
.ficha div:last-child{flex:0 1 auto}
.ficha dt{font-weight:600;color:var(--muted);text-transform:uppercase;letter-spacing:.04em;font-size:12px}
.ficha dd{margin:4px 0 0}
.intro{margin-top:24px;color:var(--muted);max-width:70ch}
/* a resposta curta (KAN-213): logo por baixo do h1, o pedaço que um motor
   ou um modelo de linguagem cita. O cartão no cobalto suave, com o contorno à
   volta toda, o rótulo na tinta da marca e o texto na tinta da página, um
   degrau acima do texto corrido; a frente (o rótulo, o texto, as ligações)
   sobrevive ao escuro forçado do Samsung Internet, que mexe no fundo */
.resposta{margin-top:24px;padding:16px 24px;border-radius:16px;background:var(--accent-soft);
  border:1px solid color-mix(in srgb,var(--accent) 32%,var(--accent-soft));display:flex;flex-direction:column;gap:8px}
.resposta-tit{font-size:12px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:var(--accent-text)}
.resposta-texto{font-size:18px;line-height:1.55;color:var(--ink);max-width:70ch}

/* o índice: as partes numeradas, com os alvos de 44 px de um dedo; dentro
   da parte 4, as secções com o número escrito (4.1…), sem o da lista. A
   parte 4 pode partir-se entre as duas colunas do computador (os números
   dizem a ordem), para as colunas ficarem do mesmo tamanho */
.indice{margin-top:32px;padding:16px 24px;border-radius:16px;border:1px solid var(--line);background:var(--card)}
.indice-tit{font-weight:600;font-size:14px;color:var(--muted);text-transform:uppercase;letter-spacing:.04em}
.indice ol{margin:8px 0 0;padding-left:24px;columns:2 240px;column-gap:32px}
.indice li{break-inside:avoid}
.indice li:has(> ol){break-inside:auto}
.indice ol ol{columns:auto;margin:0;padding-left:0;list-style:none}
.indice a{display:inline-flex;align-items:center;min-height:44px;font-weight:500;text-decoration:none}
.indice ol ol a{gap:8px}
.num-ind{min-width:3ch;color:var(--muted);font-variant-numeric:tabular-nums}

/* ------------------------------------------------------------ as secções */
.bloco{margin-top:32px;padding:clamp(24px,4vw,40px);border-radius:16px;background:var(--card);
  border:1px solid var(--line);display:flex;flex-direction:column;gap:16px;
  /* a âncora do índice pousa abaixo do cabeçalho pegajoso (64 px, mais a
     barra de estado dentro da APK) */
  scroll-margin-top:calc(80px + var(--inset-top))}
.bloco > p,.grupo > p{max-width:70ch}
h2{font-size:clamp(24px,3.6vw,30px);line-height:1.15;display:flex;align-items:baseline;gap:12px}
.num{display:inline-flex;align-items:center;justify-content:center;flex:none;min-width:32px;height:32px;
  padding:0 8px;border-radius:999px;background:var(--accent-soft);color:var(--accent-text);
  font-family:'Geist',system-ui,sans-serif;font-size:16px;font-weight:600;letter-spacing:0;
  font-variant-numeric:tabular-nums;align-self:center}
.grupo{display:flex;flex-direction:column;gap:12px;padding-top:16px;border-top:1px solid var(--line)}
.bloco > h2 + .grupo,.bloco > h3 + .grupo{border-top:0;padding-top:0}
h3,h4{font-size:20px;line-height:1.25}
.fonte{font-size:14px;color:var(--muted)}
/* as referências no próprio texto (KAN-164): a ligação da casa, no cobalto e sublinhada (a
   frente sobrevive ao escuro forçado do Samsung Internet), com o traço fino para a frase se ler
   de seguida; mais grosso com o rato por cima, no portão do hover */
.ref{text-decoration-thickness:1px;text-underline-offset:2px}

/* a parte 4, as deduções: o título e a introdução sobre o fundo, como a
   cabeça da página, e as cinco secções em cartões mais juntos (24 px) do
   que as partes (48 px), cada uma com o seu h3 numerado (4.1…) */
.parte{margin-top:48px;scroll-margin-top:calc(80px + var(--inset-top))}
.parte-cabeca{display:flex;flex-direction:column;gap:12px}
.parte-cabeca p{max-width:70ch;color:var(--muted)}
.parte .bloco{margin-top:24px}
.bloco > h3{font-size:24px;line-height:1.15;display:flex;align-items:baseline;gap:12px}

/* o botão para o sítio oficial (o Portal das Finanças), o secundário da
   casa, com o chevron. O rótulo é comprido: num telemóvel estreito quebra
   em duas linhas dentro do botão, em vez de o alargar para fora do ecrã
   (o nowrap dos botões da página), e continua com 44 px de altura */
.ir a.btn{gap:8px;padding-right:12px;max-width:100%;white-space:normal;text-align:left;padding-top:8px;padding-bottom:8px}
.ir .i{width:20px;height:20px}

/* as listas: o visto do que podes deduzir, a cruz do que não podes, o visto
   neutro dos papéis, e o ponto das condições — formas diferentes, para o
   sentido sobreviver ao escuro forçado, que mexe nas cores */
.lista{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:12px}
.lista li{display:flex;gap:12px;align-items:flex-start;max-width:70ch}
.lista .i{margin-top:0}
.i.sim{color:var(--in)}
.i.nao{color:var(--danger)}
.i.doc{color:var(--accent)}
.ponto{flex:none;width:8px;height:8px;margin:8px 8px 0;border-radius:999px;background:var(--accent);
  border:2px solid var(--accent)}

/* o que pede cuidado: a caixa âmbar da app (o aviso dos prazos) */
.nota{display:flex;gap:12px;align-items:flex-start;padding:16px 24px 16px 16px;border-radius:16px;
  background:var(--warn-soft);border:1px solid color-mix(in srgb,var(--warn) 24%,var(--warn-soft))}
.i.aviso{color:var(--warn)}
.nota-corpo{display:flex;flex-direction:column;gap:8px;min-width:0}
.nota-tit{font-weight:600;color:var(--ink)}
.nota .lista{gap:8px;margin:4px 0}

.fontes{margin:0;padding-left:24px;display:flex;flex-direction:column;gap:8px}
.fontes a{text-decoration:underline;text-underline-offset:3px}

/* ------------------------------------------------- as perguntas frequentes
   (KAN-213) Cada uma é um <details>: abre e fecha sem JavaScript. A linha da
   pergunta é o alvo inteiro (48 px ou mais), separada da seguinte por um fio;
   aberta, a pergunta passa à tinta da marca e o chevron vira para cima — o
   estado vê-se pela frente e pela forma, nunca só pelo fundo. Ao premir, a
   tinta da marca também (uma linha da largura do cartão a encolher mexia o
   texto todo). O movimento: o chevron roda (.2s, a curva da casa, uma
   transição, que retoma do meio se se tocar duas vezes) e a resposta chega
   (opacidade e 4 px, .2s); fechar é de uma vez. Com menos movimento, só a
   opacidade da resposta, e o chevron vira sem rodar. */
.perguntas{display:flex;flex-direction:column}
.pergunta + .pergunta{border-top:1px solid var(--line)}
.pergunta summary{display:flex;align-items:center;justify-content:space-between;gap:16px;min-height:48px;
  padding:12px 0;cursor:pointer;list-style:none;border-radius:8px;-webkit-tap-highlight-color:transparent;
  transition:color var(--rapido) var(--curva)}
.pergunta summary::-webkit-details-marker{display:none}
.pergunta summary::marker{content:''}
.pergunta summary:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.pergunta summary:active,.pergunta[open] summary{color:var(--accent-text)}
.pergunta-p{font-size:18px;line-height:1.35;color:inherit}
.pergunta .i.abrir{width:20px;height:20px;color:var(--muted);transition:transform .2s var(--curva)}
.pergunta[open] .i.abrir{transform:rotate(180deg);color:var(--accent-text)}
.pergunta-r{padding:0 0 16px;max-width:70ch;display:flex;flex-direction:column;gap:12px}
/* uma resposta em lista (KAN-205): a lista das partes, com as linhas mais juntas (8 px), como na nota */
.pergunta-r .lista{gap:8px}
.pergunta[open] .pergunta-r{animation:pergunta-chega .2s var(--curva)}
@keyframes pergunta-chega{from{opacity:0;transform:translateY(-4px)}}
@keyframes pergunta-funde{from{opacity:0}}

/* ------------------------------------------------------------ a tabela
   Contorno à volta toda, raio 12 (o dos campos, dentro do cartão de 16), a
   legenda por cima a fazer de título, o cabeçalho no tom de fundo, as linhas
   separadas por um fio. Os números em tabular-nums. O scroll de lado, se um
   dia faltar espaço, fica só aqui dentro, nunca na página. */
.tabela{overflow-x:auto;border:1px solid var(--line);border-radius:12px}
.tabela table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}
.tabela caption{caption-side:top;text-align:left;padding:12px 16px;font-weight:600;color:var(--ink);
  border-bottom:1px solid var(--line)}
.tabela th,.tabela td{padding:12px 16px;text-align:left;vertical-align:top;border-top:1px solid var(--line)}
.tabela thead th{border-top:0;background:var(--tint);font-size:14px;font-weight:600;color:var(--muted)}
.tabela tbody th{font-weight:600}
/* a conta passo a passo (KAN-203): o passo em letra de texto, o valor à
   direita e inteiro, para os números se lerem em coluna */
.tabela.passos tbody th{font-weight:400}
.tabela.passos td,.tabela.passos thead th:last-child{text-align:right;white-space:nowrap;padding-left:8px}

/* ------------------------------------------------------------ a calculadora
   Um painel no tom de fundo dentro do cartão, com os campos da app (o rótulo
   por cima a 14 e 600, o * vermelho, a caixa de 48 com raio 12, o «Ex: …»
   mais claro), o botão principal e, depois de calcular, o resultado num
   cartão de contorno cobalto com o visto — a frente diz que há resultado,
   que o escuro forçado do Samsung Internet mexe nos fundos. O erro diz-se
   junto do campo, na cor do perigo e com o aviso à frente, e o campo ganha
   o contorno vermelho. */
.calc{display:flex;flex-direction:column;gap:16px;padding:clamp(16px,3vw,24px);border-radius:16px;
  background:var(--tint);border:1px solid var(--line);scroll-margin-top:calc(80px + var(--inset-top))}
.calc-tit{font-size:20px;line-height:1.25}
.calc-form{display:flex;flex-direction:column;gap:16px}
.calc-campos{display:flex;flex-wrap:wrap;gap:16px}
.campo{display:flex;flex-direction:column;gap:8px;flex:1 1 220px;max-width:320px;min-width:0}
.campo label{font-size:14px;font-weight:600;color:var(--ink)}
.req{color:var(--danger);font-weight:700;margin-left:4px}
.campo-caixa{position:relative}
.campo input{width:100%;min-height:48px;margin:0;padding:12px 16px;border:1px solid var(--line2);border-radius:12px;
  background:var(--card);color:var(--ink);font-family:inherit;font-size:16px;font-variant-numeric:tabular-nums;
  -webkit-appearance:none;appearance:none}
.campo-caixa.euros input{padding-right:40px}
.campo-caixa .unidade{position:absolute;right:16px;top:0;bottom:0;display:flex;align-items:center;color:var(--muted);
  pointer-events:none}
.campo input::placeholder{color:var(--faint);opacity:1}
.campo input:focus-visible{outline:2px solid var(--accent);outline-offset:2px;border-color:var(--accent)}
.campo input[aria-invalid="true"]{border-color:var(--danger);box-shadow:0 0 0 1px var(--danger)}
.erro-campo,.calc-erro{display:flex;gap:8px;align-items:flex-start;color:var(--danger);font-size:14px;font-weight:600}
.erro-campo .i,.calc-erro .i{width:20px;height:20px;color:var(--danger)}
.calc-botoes{display:flex;flex-wrap:wrap;gap:12px}
.calc-resultado{display:flex;flex-direction:column;gap:12px;padding:16px 24px;border-radius:12px;background:var(--card);
  border:2px solid var(--accent)}
.calc-res-tit{display:flex;align-items:center;gap:8px;font-size:14px;font-weight:600;color:var(--muted);
  text-transform:uppercase;letter-spacing:.04em}
.calc-res-tit .i{width:20px;height:20px}
.calc-resultado dl{margin:0;display:flex;flex-direction:column;gap:8px}
.calc-resultado dl div{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:4px 16px}
.calc-resultado dt{color:var(--muted)}
.calc-resultado dd{margin:0;font-weight:600;font-variant-numeric:tabular-nums}
.calc-resultado .destaque dt{color:var(--ink);font-weight:600}
.calc-resultado .destaque dd{font-family:'Bricolage Grotesque','Geist',system-ui,sans-serif;font-size:30px;font-weight:650;
  line-height:1.15;letter-spacing:-.02em;color:var(--accent-text)}
.calc-nota{font-size:14px;color:var(--muted);max-width:70ch}
/* Os campos novos do simulador (KAN-197), para qualquer guia: a linha de
   ajuda por baixo do campo; os grupos, cada um com o nome por cima (16 e
   600) e sem moldura, que o painel já é a moldura; a escolha numa coluna
   inteira, com as opções em cartões de 48 px (raio 12, o dos campos) que se
   tocam inteiros, a escolhida pela frente — o contorno e a tinta cobalto e
   o ponto do botão na cor da marca —, a errada com o contorno do perigo, o
   foco no cartão, e o premido da casa (.97). No resultado, a tabela das
   opções com a linha em destaque pela tinta (e, no telemóvel, pelo
   contorno do cartão). */
.campo-ajuda{margin:0;font-size:14px;color:var(--muted)}
.calc-grupo{display:flex;flex-direction:column;gap:12px;min-width:0;margin:0;padding:0;border:0}
.calc-grupo-tit{padding:0;margin-bottom:12px;font-size:16px;font-weight:600;color:var(--ink)}
.campo.escolha{flex-basis:100%;max-width:none;margin:0;padding:0;border:0}
.campo.escolha legend{padding:0;margin-bottom:8px;font-size:14px;font-weight:600;color:var(--ink)}
.opcoes{display:flex;flex-wrap:wrap;gap:8px}
.opcao{display:flex;align-items:center;gap:12px;flex:1 1 220px;min-height:48px;padding:8px 16px;border:1px solid var(--line2);
  border-radius:12px;background:var(--card);color:var(--ink);cursor:pointer;-webkit-tap-highlight-color:transparent;
  transition:transform var(--rapido) var(--curva),border-color var(--rapido) var(--curva),color var(--rapido) var(--curva)}
/* o botão de opção é o do sistema, na cor da marca: tira-se-lhe o desenho da caixa dos campos (.campo input) */
.campo .opcao input{flex:none;width:20px;height:20px;min-height:0;margin:0;padding:0;border:0;border-radius:50%;background:none;
  box-shadow:none;-webkit-appearance:radio;appearance:auto;accent-color:var(--accent)}
.campo .opcao input:focus-visible{outline:none}
.opcao:has(input:checked){border-color:var(--accent);box-shadow:0 0 0 1px var(--accent);color:var(--accent-text);font-weight:600}
.opcao:has(input:focus-visible){outline:2px solid var(--accent);outline-offset:2px}
.opcao:active{transform:scale(.97)}
.escolha[aria-invalid="true"] .opcao{border-color:var(--danger)}
.calc-resultado .tabela{margin-top:4px}
.tabela tr.destaque th,.tabela tr.destaque td{color:var(--accent-text);font-weight:600}

/* ------------------------------------------------------------ a minuta
   A carta para copiar: o aviso de que é uma proposta (a caixa âmbar das
   notas), a linha de como se usa, e a carta numa folha no tom de fundo, com
   o botão de copiar no canto de cima à direita.

   A carta por blocos, como uma carta portuguesa (KAN-211): 16 entre os
   parágrafos do corpo; 24 entre os blocos de cima (o remetente, o
   destinatário, a data, a saudação); a data à direita; o registo mais
   pequeno, o assunto a 600; 48 por cima da assinatura, o espaço para
   assinar. Onde a folha tem largura (480 ou mais, uma pergunta ao contentor
   e não ao ecrã), o destinatário e a data passam à metade da direita, como
   na carta em papel. As linhas de um bloco (o nome e a morada) seguem-se,
   sem espaço de parágrafo.

   Cada [campo] diz-se pela frente — a tinta cobalto, o peso e o sublinhado
   pontilhado —, com o fundo suave por cima. Dentro da carta vai num
   .junto (com a pontuação e o € que se lhe colam), um bloco em linha:
   inteiro na linha quando cabe, a passar para a linha seguinte quando não
   cabe, e só se parte por dentro se for mais largo do que a folha — e aí o
   realce segue o texto, linha a linha, como o resto da carta. */
.minuta{display:flex;flex-direction:column;gap:12px}
.minuta-tit{font-size:20px;line-height:1.25}
.minuta-aviso{max-width:70ch}
.minuta-uso{font-size:14px;color:var(--muted);max-width:70ch}
.minuta-folha{position:relative;max-width:70ch;container-type:inline-size}
.minuta-carta{display:flex;flex-direction:column;gap:16px;padding:clamp(16px,4vw,32px);border-radius:12px;
  background:var(--tint);border:1px solid var(--line)}
.carta-destinatario,.carta-data,.carta-saudacao{margin-top:8px}
.carta-data{text-align:right}
.carta-registo{font-size:14px;font-weight:600}
.carta-assunto{font-weight:600}
.carta-assinatura{margin-top:32px}
@container (min-width:480px){
  .carta-destinatario{margin-left:50%}
}
mark.preencher{background:var(--accent-soft);color:var(--accent-text);font-weight:600;border-radius:4px;padding:0 2px;
  text-decoration:underline dotted;text-decoration-thickness:1px;text-underline-offset:3px;
  -webkit-box-decoration-break:clone;box-decoration-break:clone}
.minuta-carta .junto{display:inline-block;max-width:100%}

/* O botão de copiar (KAN-212): 44 de lado, a 4 do canto da folha (raio 12
   − 4 = 8), por cima da carta; o primeiro bloco afasta-se dele. Nasce
   escondido, e só o guião o mostra. O estado vê-se pela frente — o visto no
   lugar do ícone, a tinta e o contorno verdes (ou vermelhos, numa falha) —,
   que o escuro forçado do Samsung Internet deixa. A pílula ao lado diz o
   que aconteceu e não apanha toques. O movimento: o ícone troca por
   opacidade e escala (de .6, nunca de 0), e a pílula chega de 8 px à
   direita, os dois em 160 ms na curva da casa, por transições — um segundo
   toque retoma a meio. */
.minuta-copiar{position:absolute;top:4px;right:4px;z-index:1;display:inline-flex;align-items:center;justify-content:center;
  width:44px;height:44px;padding:0;border-radius:8px;border:1px solid var(--line2);background:var(--card);color:var(--ink);
  cursor:pointer;-webkit-tap-highlight-color:transparent;
  transition:transform var(--rapido) var(--curva),color var(--rapido) var(--curva),border-color var(--rapido) var(--curva)}
.minuta-copiar[hidden]{display:none}
.minuta-copiar:not([hidden]) ~ .minuta-carta > :first-child{padding-right:40px}
.minuta-copiar .i{position:absolute;width:20px;height:20px;transition:opacity .16s var(--curva),transform .16s var(--curva)}
.minuta-copiar .visto{opacity:0;transform:scale(.6)}
.minuta-copiar[data-estado="copiado"]{color:var(--in);border-color:var(--in)}
.minuta-copiar[data-estado="copiado"] .copiar{opacity:0;transform:scale(.6)}
.minuta-copiar[data-estado="copiado"] .visto{opacity:1;transform:none}
.minuta-copiar[data-estado="falhou"]{color:var(--danger);border-color:var(--danger)}
.minuta-copiar:active{transform:scale(.97)}
.minuta-copiar:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.minuta-estado{position:absolute;top:10px;right:56px;z-index:1;max-width:calc(100% - 72px);min-height:32px;
  display:flex;align-items:center;padding:4px 12px;border-radius:12px;background:var(--card);border:1px solid var(--line2);
  color:var(--ink);font-size:14px;font-weight:600;line-height:1.3;pointer-events:none;
  opacity:0;transform:translateX(8px);transition:opacity .16s var(--curva),transform .16s var(--curva)}
.minuta-estado[data-visivel]{opacity:1;transform:none}
.minuta-estado[data-estado="copiado"]{color:var(--in);border-color:var(--in)}
.minuta-estado[data-estado="falhou"]{color:var(--danger);border-color:var(--danger)}

/* ------------------------------------------------------------ o cartão da app
   Da família do fecho (o cobalto, aqui no tom suave, para não pesar a meio
   da leitura; no escuro é o fundo do próprio fecho) e do cartão do guia na
   montra (a marca, o texto, o botão). A marca da casa diz, antes de se ler,
   que isto é a app e não o guia. */
.app-cartao{display:flex;flex-wrap:wrap;align-items:center;gap:16px 24px;padding:24px;border-radius:16px;
  background:var(--accent-soft);border:1px solid color-mix(in srgb,var(--accent) 32%,var(--accent-soft))}
.app-cartao .mark{width:44px;height:44px;border-radius:12px;align-self:flex-start}
.app-texto{flex:1 1 300px;min-width:0;display:flex;flex-direction:column;gap:8px}
.app-texto h3,.app-texto h4{font-size:20px;line-height:1.25}
.app-texto p{max-width:60ch}
.app-cartao a.btn{flex:none}

/* ------------------------------------------------------------ a lista dos guias
   Um cartão por guia, à maneira do cartão do guia na montra (o ícone num
   quadrado de 44, o texto ao lado). O cartão inteiro é a ligação: o ::after
   da ligação do título estica-se por cima dele; o foco do teclado mostra-se
   no cartão, e o premido encolhe-o (.97, a régua da app). */
.guias-lista{list-style:none;margin:32px 0 0;padding:0;display:flex;flex-direction:column;gap:16px}
.guia-item{position:relative;display:flex;gap:16px 24px;align-items:flex-start;padding:clamp(16px,4vw,32px);
  border-radius:16px;background:var(--card);border:1px solid var(--line);
  transition:transform var(--rapido) var(--curva),border-color var(--rapido) var(--curva)}
.ic{display:flex;align-items:center;justify-content:center;flex:none;width:44px;height:44px;border-radius:12px;
  background:var(--accent-soft);color:var(--accent-text)}
.ic .i.doc{color:var(--accent-text)}
.guia-item-texto{flex:1;min-width:0;display:flex;flex-direction:column;gap:8px}
.guia-item h2{font-size:24px;line-height:1.2;display:block}
.guia-item h2 a{color:var(--ink);text-decoration:none}
.guia-item h2 a::after{content:'';position:absolute;inset:0;border-radius:16px}
.guia-item h2 a:focus-visible{outline:none}
.guia-item:has(a:focus-visible){outline:2px solid var(--accent);outline-offset:3px}
.guia-item:has(a:active){transform:scale(.97)}
.guia-desc{color:var(--muted);max-width:70ch}
.guia-meta{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 16px;font-size:14px;
  color:var(--muted)}
.guia-ler{display:inline-flex;align-items:center;gap:4px;font-size:16px;font-weight:600;color:var(--accent-text)}
.guia-ler .i{width:20px;height:20px}
/* um cartão que a pesquisa deixa de fora sai com hidden (a /guias/todos) */
.guia-item[hidden]{display:none}

/* ------------------------------------------------- a pesquisa dos guias
   KAN-254. O campo é o da app (a caixa de 48 com raio 12, o «Ex: …» mais
   claro, o anel cobalto no foco), com a lupa à frente, que diz o que é; o
   rótulo fica para o leitor de ecrã. O «×» nativo do type=search sai (cada
   browser desenha o seu); na /guias/todos fica o nosso, uma ligação de 44 a
   2 do canto (raio 12 − 2 = 10), que limpa só o texto: sem JavaScript, o
   mesmo endereço sem o q.
   As sugestões, que o /paginas/guias-pesquisa.js escreve: uma caixa de
   contorno com raio 12, e as linhas a 4 dela com raio 8 (12 − 4), cada uma
   com o nome e o tema por baixo, 48 de alvo. A escolhida pelo teclado
   (aria-selected) e a premida dizem-se pela frente, a tinta e o contorno
   cobalto, que o escuro forçado do Samsung Internet mexe nos fundos; uma
   linha da largura da caixa não encolhe ao premir (mexia o texto todo, como
   nas perguntas). Na /guias as sugestões descem por cima dos cartões; no
   painel da lupa e na gaveta seguem no fio do painel. */
.pesquisa-guias{position:relative;display:flex;flex-direction:column;gap:8px}
.pesquisa-guias.na-pagina{margin-top:24px;max-width:680px}
.pesquisa-caixa{position:relative;display:flex;align-items:center}
.pesquisa-caixa .i.procurar{position:absolute;left:16px;width:20px;height:20px;color:var(--muted);pointer-events:none}
.pesquisa-guias input[type="search"]{width:100%;min-height:48px;margin:0;padding:12px 48px;border:1px solid var(--line2);
  border-radius:12px;background:var(--card);color:var(--ink);font-family:inherit;font-size:16px;-webkit-appearance:none;appearance:none}
.pesquisa-guias input[type="search"]::-webkit-search-cancel-button,
  .pesquisa-guias input[type="search"]::-webkit-search-decoration{-webkit-appearance:none;appearance:none;display:none}
.pesquisa-guias input::placeholder{color:var(--faint);opacity:1}
.pesquisa-guias input:focus-visible{outline:2px solid var(--accent);outline-offset:2px;border-color:var(--accent)}
.pesquisa-limpar{position:absolute;top:2px;right:2px;display:flex;align-items:center;justify-content:center;width:44px;height:44px;
  border-radius:10px;color:var(--muted);-webkit-tap-highlight-color:transparent;
  transition:transform var(--rapido) var(--curva),color var(--rapido) var(--curva)}
.pesquisa-limpar[hidden]{display:none}
.pesquisa-limpar .i{width:20px;height:20px}
.pesquisa-limpar:active{transform:scale(.97);color:var(--ink)}
.pesquisa-limpar:focus-visible{outline:2px solid var(--accent);outline-offset:0;border-radius:10px}
.pesquisa-sugestoes{display:flex;flex-direction:column;border:1px solid var(--line2);border-radius:12px;background:var(--card);
  overflow:hidden}
.pesquisa-sugestoes[hidden]{display:none}
.na-pagina .pesquisa-sugestoes{position:absolute;top:calc(100% + 8px);left:0;right:0;z-index:10;box-shadow:var(--sombra-topo)}
.sugestoes-lista{list-style:none;margin:0;padding:4px;display:flex;flex-direction:column}
a.sugestao{display:flex;flex-direction:column;justify-content:center;gap:2px;min-height:48px;padding:8px 12px;border-radius:8px;
  border:1px solid transparent;color:var(--ink);text-decoration:none;-webkit-tap-highlight-color:transparent;
  transition:color var(--rapido) var(--curva),border-color var(--rapido) var(--curva)}
.sugestao-nome{font-weight:600;line-height:1.3}
.sugestao-tema{font-size:14px;line-height:1.3;color:var(--muted)}
a.sugestao[aria-selected="true"],a.sugestao:active{color:var(--accent-text);border-color:var(--accent)}
a.sugestao[aria-selected="true"] .sugestao-tema,a.sugestao:active .sugestao-tema{color:inherit}
a.sugestao:focus-visible{outline:2px solid var(--accent);outline-offset:-2px;border-radius:8px}
a.sugestoes-todos{display:flex;align-items:center;min-height:48px;padding:0 16px;border-top:1px solid var(--line);
  color:var(--accent-text);font-weight:600;text-decoration:none;-webkit-tap-highlight-color:transparent}
a.sugestoes-todos[aria-selected="true"],a.sugestoes-todos:active{text-decoration:underline;text-decoration-thickness:2px;
  text-underline-offset:4px}
a.sugestoes-todos:focus-visible{outline:2px solid var(--accent);outline-offset:-2px;border-radius:0 0 12px 12px}
.sugestoes-vazio{padding:12px 16px;font-size:14px;color:var(--muted)}

/* a lupa do cabeçalho de cada guia (KAN-254): um <details>, sem
   JavaScript, ao lado do «Guias» e do mesmo peso (fantasma, 44 de lado);
   aberta, diz-se pela frente (o contorno e o ícone cobalto, a lupa troca
   pela cruz) e o painel desce por baixo do cabeçalho como a gaveta, com o
   campo alinhado com o resto da página. Com o cabeçalho cheio não cabe:
   abaixo dos 560 px, nos guias, o «Guias» e o «Entrar» vão para a gaveta,
   como abaixo dos 440 na montra, e o campo vai com eles, no topo dela. */
.lupa{flex:none}
.lupa-botao{display:flex;align-items:center;justify-content:center;width:44px;height:44px;border-radius:12px;
  border:1px solid transparent;color:var(--ink);cursor:pointer;list-style:none;-webkit-tap-highlight-color:transparent;
  transition:transform var(--rapido) var(--curva),border-color var(--rapido) var(--curva),color var(--rapido) var(--curva),
    background-color var(--rapido) var(--curva)}
.lupa-botao::-webkit-details-marker{display:none}
.lupa-botao::marker{content:''}
.lupa-botao .i{width:20px;height:20px}
.lupa-botao:active{transform:scale(.97)}
.lupa-botao:focus-visible{outline:2px solid var(--accent);outline-offset:3px}
.lupa[open] .lupa-botao{border-color:var(--accent);color:var(--accent-text)}
.lupa-botao .i.cruz,.lupa[open] .lupa-botao .i.procurar{display:none}
.lupa[open] .lupa-botao .i.cruz{display:block}
.lupa-painel{position:absolute;top:100%;left:0;right:0;padding:16px 0 24px;background:var(--bg);
  border-top:1px solid var(--line);border-bottom:1px solid var(--line);animation:gaveta-desce .2s var(--curva)}
.lupa:not([open]) .lupa-painel{display:none}
.lupa-painel .pesquisa-guias{max-width:820px;margin:0 auto;padding:0 clamp(16px,4vw,32px)}
@media(max-width:559px){
  header:has(> .lupa) a.btn.em-linha,.lupa{display:none}
  header:has(> .lupa) .gaveta{display:block}
}
/* o campo no topo da gaveta, separado das ligações por um fio */
.gaveta-painel .pesquisa-guias{padding:8px 0 16px;border-bottom:1px solid var(--line)}
.gaveta-ligacoes{display:flex;flex-direction:column}

/* ------------------------------------------------- a /guias e a /guias/todos
   Na /guias, os quatro em destaque com o título da secção e, por baixo, o
   «Ver todos os N guias», o botão secundário com o chevron.
   Na /guias/todos, os chips dos temas e das ordens são os da app e da
   montra (44 de altura, raio 999, o premido de .97): o ligado diz-se pela
   frente — a tinta e o contorno cobalto, mais grosso — e só depois pelo
   fundo suave, que o escuro forçado do Samsung Internet pode trocar. A
   contagem fala ao leitor de ecrã quando muda (aria-live). O vazio é o da
   app: o contorno tracejado com raio 14, o que aconteceu, o que fazer e o
   «Limpar a pesquisa». */
.destaques{margin-top:40px}
.seccao-tit{font-size:24px;line-height:1.2}
.destaques .guias-lista{margin-top:16px}
.ver-todos{margin-top:24px}
.ver-todos a.btn{gap:8px;padding-right:12px}
.ver-todos .i{width:20px;height:20px}
.guias-temas{margin-top:16px}
.chips{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:8px}
a.chip{display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:0 16px;border-radius:999px;
  border:1px solid var(--line2);background:var(--card);color:var(--ink);text-decoration:none;font-size:14px;font-weight:500;
  white-space:nowrap;-webkit-tap-highlight-color:transparent;
  transition:transform var(--rapido) var(--curva),color var(--rapido) var(--curva),border-color var(--rapido) var(--curva),
    background-color var(--rapido) var(--curva)}
.chip-n{color:var(--muted);font-variant-numeric:tabular-nums}
a.chip[aria-current="true"]{color:var(--accent-text);border-color:var(--accent);box-shadow:inset 0 0 0 1px var(--accent);
  background:var(--accent-soft);font-weight:600}
a.chip[aria-current="true"] .chip-n{color:inherit}
a.chip:active{transform:scale(.97)}
a.chip:focus-visible{outline:2px solid var(--accent);outline-offset:3px;border-radius:999px}
.guias-barra{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px 24px;margin-top:24px;
  padding-top:16px;border-top:1px solid var(--line)}
.guias-contagem{font-weight:600;font-variant-numeric:tabular-nums}
.guias-ordens{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px}
.ordens-rotulo{font-size:14px;color:var(--muted)}
.guias-barra + .guias-lista{margin-top:16px}
.guias-vazio{margin-top:16px;display:flex;flex-direction:column;align-items:flex-start;gap:8px;padding:24px;
  border:1px dashed var(--line2);border-radius:14px;color:var(--muted)}
.guias-vazio[hidden]{display:none}
.guias-vazio .i.procurar{color:var(--muted)}
.vazio-tit{font-size:18px;font-weight:600;color:var(--ink)}
.guias-vazio a.btn{margin-top:8px}

/* o aviso do fim: um cartão de contorno cobalto, que fecha o guia */
.seguranca{margin-top:32px;display:flex;gap:16px;align-items:flex-start;padding:clamp(24px,4vw,40px);
  border-radius:16px;background:var(--card);border:2px solid var(--accent);scroll-margin-top:calc(80px + var(--inset-top))}
.seguranca h2{font-size:24px;margin-bottom:8px}
.seguranca p{max-width:70ch}
/* o aviso da Declaração (IRS_AVISO_GUIA), à letra, a seguir à nota: separado
   dela por 12 px e no peso dos rótulos, para se ler como a frase da app que é */
.seguranca p + p{margin-top:12px}
.seguranca .aviso-app{font-weight:600}
.i.escudo{color:var(--accent);width:32px;height:32px}

/* o voltar ao início: o botão secundário, com a seta da casa, no fim da leitura */
.voltar{margin-top:32px}
.voltar a.btn{gap:8px;padding-left:12px}
.i.seta{width:20px;height:20px}

/* o fecho: o bloco cobalto da montra, em ponto pequeno */
.fecho{margin-top:48px;display:flex;flex-wrap:wrap;align-items:center;gap:24px;padding:clamp(24px,5vw,48px);
  border-radius:20px;background:var(--fecho-fundo);color:var(--fecho-tinta)}
.fecho-texto{flex:1 1 320px;min-width:0;display:flex;flex-direction:column;gap:8px}
.fecho h2{font-size:clamp(24px,3.6vw,30px)}
.fecho p{color:var(--fecho-sub)}
.fecho-botoes{display:flex;flex-wrap:wrap;gap:12px}
.fecho a.btn.claro{background:var(--fecho-botao);border-color:var(--fecho-botao);color:var(--fecho-botao-tinta)}
.fecho a.btn:focus-visible{outline-color:var(--fecho-tinta)}

.rodape{display:flex;flex-wrap:wrap;align-items:center;gap:4px 24px;margin-top:48px;padding-top:24px;padding-bottom:calc(40px + var(--inset-bottom));
  border-top:1px solid var(--line);font-size:16px}
.rodape-marca{display:flex;align-items:center;gap:8px;margin-right:auto;color:var(--muted)}
.rodape .mark{width:24px;height:24px;border-radius:6px}
.rodape a{display:inline-flex;align-items:center;min-height:44px;text-decoration:none}

/* ------------------------------------------------- a seta de voltar ao topo
   KAN-217: um guia tem 36 a 49 ecrãs de um telemóvel. A seta é uma ligação
   para o <body id="topo"> (guia-vista.js:setaDoTopo), igual ao «Topo» da app
   (index.html:#toTop, a .totop do estilos.css), para quem usa a app a
   reconhecer: um círculo de 44 px ao centro, a 20 px do fundo por cima da
   área segura, no fundo do cartão com o contorno da linha e a sombra da app,
   e a seta com haste a 20 px e traço 2, na tinta da frente (o escuro forçado
   do Samsung Internet mexe no fundo, e a frente sobrevive). Premida, encolhe
   para .94 e escurece para o --press; o foco é o anel da app. Nada muda ao
   passar o rato, como na app.
   Aparece aos 420 px de descida, como na app (componentes.js, o ouvinte de
   scroll do #toTop), mas sem JavaScript: o --descido do body passa de 0 a 1
   quando o scroll da página chega aos 420 px (uma animação presa ao scroll,
   em degrau), e a seta pergunta-o ao body com uma consulta de estilo. A
   entrada e a saída são as da app: opacidade e um resto de escala (.9 → 1),
   em --medio, com a --curva a entrar e a --curva-sai a sair, e a visibility
   só no fim da saída; transições, que se retomam a meio se a pessoa sobe e
   desce à volta dos 420. Com «menos movimento», só a opacidade. Um motor sem
   animações presas ao scroll mostra a seta sempre: nunca fica escondida sem
   forma de a ver.
   No fim da página, o rodapé ganha folga por baixo, para a seta pousar no
   vazio e não tapar as ligações dele nem o cartão do fecho. Ao centro, a
   seta não se cruza com a pílula do QA do dev, que encaixa sempre num dos
   lados a 12 px da borda (124 px de largura, medidos a 384 px de ecrã). */
.topo-seta{position:fixed;z-index:15;left:0;right:0;margin-inline:auto;bottom:calc(20px + var(--inset-bottom));
  display:flex;align-items:center;justify-content:center;width:44px;height:44px;border-radius:50%;
  border:1px solid var(--line);background:var(--card);color:var(--ink);box-shadow:var(--sombra-topo);
  text-decoration:none;-webkit-tap-highlight-color:transparent;
  transition:opacity var(--medio) var(--curva),transform var(--medio) var(--curva),
    background-color var(--rapido) var(--curva),border-color var(--rapido) var(--curva),color var(--rapido) var(--curva),
    visibility 0s}
.topo-seta .i{width:20px;height:20px;stroke-width:2}
.topo-seta:active{transform:scale(.94);background:var(--press)}
.topo-seta:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
body:has(> .topo-seta) .rodape{padding-bottom:calc(80px + var(--inset-bottom))}
@property --descido{syntax:'<integer>';inherits:false;initial-value:0}
@keyframes descido{from{--descido:0}to{--descido:1}}
@supports (animation-timeline:scroll()){
  body{animation:descido steps(1,end) both;animation-timeline:scroll(root);animation-range:0 420px}
  @container style(--descido:0){
    .topo-seta{opacity:0;transform:scale(.9);visibility:hidden;
      transition:opacity var(--medio) var(--curva-sai),transform var(--medio) var(--curva-sai),
        background-color var(--rapido) var(--curva),border-color var(--rapido) var(--curva),color var(--rapido) var(--curva),
        visibility 0s var(--medio)}
  }
}
@media print{.topo-seta{display:none}}

/* o hover só existe onde há rato: só cor, nada levanta */
@media(hover:hover) and (pointer:fine){
  a.btn:hover{background:var(--tint)}
  a.btn.primary:hover,button.btn.primary:hover{background:var(--accent-press);border-color:var(--accent-press)}
  a.btn.fantasma:hover{background:var(--press);border-color:var(--press)}
  .guia-item:hover{border-color:var(--accent)}
  .guia-item:hover .guia-ler{text-decoration:underline;text-underline-offset:3px}
  .campo input:hover:not(:focus){border-color:var(--muted)}
  .opcao:hover:not(:has(input:checked)){border-color:var(--muted)}
  .fecho a.btn.claro:hover{background:var(--fecho-botao-hover);border-color:var(--fecho-botao-hover)}
  .indice a:hover,.rodape a:hover{text-decoration:underline}
  .caminho a:hover{text-decoration-color:currentColor}
  .minuta-copiar:hover:not([data-estado]){border-color:var(--accent);color:var(--accent-text)}
  a.ref:hover{text-decoration-thickness:2px}
  .pergunta summary:hover{color:var(--accent-text)}
  .pesquisa-guias input:hover:not(:focus){border-color:var(--muted)}
  .pesquisa-limpar:hover,.lupa-botao:hover{color:var(--ink);background:var(--press)}
  a.sugestao:hover:not([aria-selected="true"]){border-color:var(--line2)}
  a.sugestoes-todos:hover{text-decoration:underline;text-underline-offset:4px}
  a.chip:hover:not([aria-current]){border-color:var(--muted)}
}

/* ------------------------------------------------------------ telemóvel */
@media(max-width:619px){
  .rodape-marca{flex-basis:100%}
  .seguranca{flex-direction:column;gap:12px}
  /* uma tabela de três colunas ou mais não cabe: cada linha passa a um
     cartão, com o nome da coluna antes de cada valor (data-col). O
     cabeçalho sai da vista e fica para o leitor de ecrã; os papéis de
     tabela estão escritos no HTML, que o display:block tirava-os */
  .tabela[data-cartoes]{overflow:visible;border:0;border-radius:0}
  .tabela[data-cartoes] table,.tabela[data-cartoes] caption,.tabela[data-cartoes] tbody,.tabela[data-cartoes] tr,
    .tabela[data-cartoes] th,.tabela[data-cartoes] td{display:block}
  .tabela[data-cartoes] caption{padding:0 0 4px;border:0}
  .tabela[data-cartoes] thead{position:absolute;width:1px;height:1px;margin:-1px;overflow:hidden;clip:rect(0 0 0 0)}
  .tabela[data-cartoes] tbody tr{margin-top:8px;padding:12px 16px;border:1px solid var(--line);border-radius:12px}
  .tabela[data-cartoes] tbody th{padding:0 0 4px;border:0}
  .tabela[data-cartoes] td{padding:8px 0 0;border:0}
  .tabela[data-cartoes] td::before{content:attr(data-col);display:block;color:var(--muted);font-size:14px}
  .tabela[data-cartoes] tbody tr.destaque{border:2px solid var(--accent)}
  .tabela[data-cartoes] tr.destaque td::before{font-weight:400}
  .guia-item{flex-direction:column;gap:12px}
}
@media(max-width:480px){
  /* os botões do cabeçalho mais justos num telemóvel, como os da montra */
  header{gap:4px}
  header a.btn{padding:0 12px}
  .caminho{padding-top:8px}
  .cabeca{padding-top:8px}
  .ficha,.indice{padding:16px}
  .nota{padding:16px}
  .resposta{padding:16px}
  .resposta-texto{font-size:16px}
  .fecho-botoes,.fecho-botoes a.btn{flex:1 1 100%}
  .app-cartao{padding:16px}
  .app-cartao a.btn,.calc-botoes .btn{flex:1 1 100%}
  .campo{max-width:none}
  .calc-resultado{padding:16px}
  /* a conta passo a passo mais justa: o passo fica com a largura que o valor não leva */
  .tabela.passos th,.tabela.passos td{padding:8px 12px}
  .tabela.passos td,.tabela.passos thead th:last-child{padding-left:4px}
}
/* ------------------------------------------------- a gaveta do cabeçalho
   A mesma da montra (landing.js, «a gaveta do cabeçalho»). Medido no
   Chromium (2026-12-02, .unlazy/guias-rendas/folha-A/medir-cabecalho.mjs):
   aos 440 px a marca ocupa 139, o «Guias» 66, o «Entrar» 70 e o «Criar
   conta» 105, com 4 de intervalo e 18 de margem — 427 px, 13 de folga. Até
   aos 439 o «Guias» e o «Entrar» passam para a gaveta, e o topo fica com a
   marca, o «Criar conta» e o ☰ (139 + 105 + 44, 296 px); dos 440 para cima
   vão em linha. Na página /guias o «Guias» é a página atual: diz-se com
   aria-current e na tinta da frente, no cabeçalho e na gaveta. */
@media(max-width:439px){a.btn.em-linha{display:none}}
@media(min-width:440px){.gaveta{display:none}}
/* abaixo dos 360 (o ecrã de fora de um dobrável, 320) aperta-se tudo um
   pouco, e a marca continua inteira */
@media(max-width:359px){
  .marca{font-size:18px}
  header a.btn{padding:0 8px}
}
a.btn[aria-current="true"],a.btn[aria-current="page"]{color:var(--accent-text);text-decoration:underline;text-decoration-thickness:2px;
  text-underline-offset:6px}
.gaveta{flex:none}
.gaveta-botao{display:flex;align-items:center;justify-content:center;width:44px;height:44px;border-radius:12px;
  border:1px solid var(--line2);color:var(--ink);cursor:pointer;list-style:none;-webkit-tap-highlight-color:transparent;
  transition:transform var(--rapido) var(--curva),border-color var(--rapido) var(--curva),color var(--rapido) var(--curva)}
.gaveta-botao::-webkit-details-marker{display:none}
.gaveta-botao::marker{content:''}
.gaveta-botao:active{transform:scale(.97)}
.gaveta-botao:focus-visible{outline:2px solid var(--accent);outline-offset:3px}
.gaveta[open] .gaveta-botao{border-color:var(--accent);color:var(--accent-text)}
.gaveta .i.cruz,.gaveta[open] .i.riscas{display:none}
.gaveta[open] .i.cruz{display:block}
.gaveta-painel{position:absolute;top:100%;left:0;right:0;display:flex;flex-direction:column;
  padding:8px clamp(16px,4vw,32px) 16px;background:var(--bg);border-top:1px solid var(--line);
  border-bottom:1px solid var(--line);animation:gaveta-desce .2s var(--curva)}
/* fechada, o painel não existe: preso ao ::details-content do <details>
   fechado, saía pela direita do ecrã (o mesmo da montra, landing.js) */
.gaveta:not([open]) .gaveta-painel{display:none}
@keyframes gaveta-desce{from{clip-path:inset(0 0 100% 0);opacity:0}}
.gaveta-painel > a,.gaveta-ligacoes > a{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:48px;
  color:var(--ink);text-decoration:none;font-weight:600;font-size:16px;border-bottom:1px solid var(--line)}
.gaveta-painel > a:last-child,.gaveta-ligacoes > a:last-child{border-bottom:0}
.gaveta-painel a[aria-current="true"],.gaveta-painel a[aria-current="page"]{color:var(--accent-text)}
.gaveta-painel a:active{color:var(--accent-text)}
.gaveta-painel a:focus-visible{outline:2px solid var(--accent);outline-offset:2px;border-radius:4px}
.gaveta-painel .i{width:20px;height:20px;color:var(--muted)}
@media(hover:hover) and (pointer:fine){
  .gaveta-botao:hover{border-color:var(--accent)}
  .gaveta-painel > a:hover,.gaveta-ligacoes > a:hover{color:var(--accent-text)}
}

@media(prefers-reduced-motion:reduce){a.btn:active,button.btn:active,.gaveta-botao:active,.guia-item:has(a:active),.minuta-copiar:active{transform:none}.gaveta-painel{animation:none}
  /* o copiar: a troca do ícone e a pílula só pela opacidade, sem escala nem deslize */
  .minuta-copiar .i,.minuta-estado{transform:none!important}
  /* as perguntas: o chevron vira sem rodar, e a resposta chega só pela opacidade */
  .pergunta .i.abrir{transition:none}
  .pergunta[open] .pergunta-r{animation:pergunta-funde .2s ease}}
/* a seta do topo, com «menos movimento»: entra e sai só pela opacidade, e não encolhe ao premir */
@media(prefers-reduced-motion:reduce){.topo-seta,.topo-seta:active{transform:none}}
/* as opções da calculadora, com «menos movimento»: não encolhem ao premir */
@media(prefers-reduced-motion:reduce){.opcao:active{transform:none}}
/* a pesquisa, com «menos movimento»: os chips, a lupa e o «×» não encolhem, e o painel da lupa não desce */
@media(prefers-reduced-motion:reduce){a.chip:active,.lupa-botao:active,.pesquisa-limpar:active{transform:none}.lupa-painel{animation:none}}
/* o salto da seta do topo desliza; com «menos movimento», salta. Só quando o
   alvo é o #topo (o :target muda antes de o salto começar): no html inteiro,
   uma página aberta já com âncora (a calculadora volta com #calculadora, uma
   ligação para #perguntas) deslizava desde o topo, 4 000 a 30 000 px (medido
   a 2026-12-03, Chromium 151). Preso ao foco da seta também não serve: o
   salto para um alvo que não se foca tira o foco antes de o salto começar. */
@media(prefers-reduced-motion:no-preference){html:has(#topo:target){scroll-behavior:smooth}}
/* quem pediu menos transparência recebe o cabeçalho sólido, e quem pediu
   mais contraste recebe contornos e texto secundário que se veem */
@media(prefers-reduced-transparency:reduce){
  .faixa-topo{background:var(--bg);-webkit-backdrop-filter:none;backdrop-filter:none}}
@media(prefers-contrast:more){:root{--line:#8A93A5;--line2:#6B7385;--muted:#384152}}
@media(prefers-contrast:more) and (prefers-color-scheme:dark){:root{--line:#56627D;--line2:#6E7A96;--muted:#C9D0DD}}
`;
