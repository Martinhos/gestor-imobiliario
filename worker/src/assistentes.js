/* A página /assistentes: o Rendorium dentro dos assistentes (KAN-214).
   ---------------------------------------------------------------
   A documentação pública do servidor MCP (mcp.js), que a Anthropic pede para
   a ficha do diretório e que serve também quem adiciona o endereço à mão: o
   endereço, como se adiciona ao Claude (com a ligação que abre a janela já
   preenchida), o que a calculadora faz, o que se envia e o que não se guarda,
   e que o ChatGPT vem depois.

   É uma página pública como os guias: o cabeçalho, o fecho e o rodapé são os
   deles (importados de guia-vista.js, nunca copiados), com o CSS deles
   (/paginas/guia.css), sem JavaScript e com a CSP_ESTRITA. O coeficiente, o
   ano e o nome da ferramenta vêm do mcp.js, que os lê da calculadora do guia:
   a página nunca diz uma coisa e o servidor outra.

   Fora do domínio raiz é uma pré-visualização (noindex, sem canonical, o
   «início» em /montra), e o endereço que mostra é o do próprio host: no dev,
   https://dev.rendorium.com/mcp, que é o que se adiciona para provar. */

import * as vista from './guia-vista.js';
import { GUIA as GUIA_RENDA } from './guias/atualizar-a-renda.js';
import { FERRAMENTAS, coeficienteDoGuia } from './mcp.js';
import { CSP_ESTRITA } from './lib/http.js';

const SITIO = 'https://rendorium.com';
export const CAMINHO_ASSISTENTES = '/assistentes';
const ABRIR = 'M6 9l6 6 6-6';

/* Escapa texto para HTML.
   Recebe: t — o texto. Devolve: o texto com & < > " escapados. */
function esc(t) {
  return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/* A ligação do Claude que abre a janela de adicionar um conector com o nome
   e o endereço preenchidos (a forma que a Anthropic documenta em «Add a
   connector that isn't in the directory»).
   Recebe: endereco — o URL do servidor MCP. Devolve: o URL da ligação. */
export function ligacaoDoClaude(endereco) {
  return 'https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=Rendorium&connectorUrl=' +
    encodeURIComponent(endereco);
}

/* As perguntas frequentes da página: as dúvidas de quem vai ligar um
   assistente a um serviço de fora (conta, custo, dados, o que a conta vale).
   Recebe: coef — {ano, texto} do coeficiente. Devolve: [{p, r}], texto simples. */
function perguntas(coef) {
  return [
    { p: 'Preciso de conta no Rendorium?', r: 'Não. A calculadora no assistente é pública, como a do guia: não pede conta, ' +
      'nome nem email.' },
    { p: 'O Rendorium fica a saber o que escrevo ao Claude?', r: 'Não. O Claude manda-nos só a renda que a conta precisa. ' +
      'A conversa fica do lado da Anthropic, e nós não guardamos a renda nem o endereço IP: só contamos quantas vezes a ' +
      'calculadora foi usada.' },
    { p: 'A conta serve para o meu contrato?', r: 'É a conta da regra geral de ' + coef.ano + ', com o coeficiente de ' +
      coef.texto + '. Se o contrato tem uma cláusula de atualização, vale a cláusula, e a renda nova só conta depois de ' +
      'avisares o inquilino por escrito, com 30 dias de antecedência. É uma estimativa: confirma no guia e nas fontes.' },
    { p: 'Quanto custa?', r: 'Nada. A calculadora no assistente é grátis, como os guias e a app.' },
  ];
}

/* Os dados estruturados da página, só na raiz: o caminho (Início ›
   Assistentes) e as perguntas frequentes (FAQPage).
   Recebe: lista — as perguntas, [{p, r}]. Devolve: o HTML do <script> de dados. */
function dadosDaPagina(lista) {
  return vista.blocoDeDados([
    { '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Início', item: SITIO + '/' },
      { '@type': 'ListItem', position: 2, name: 'Assistentes', item: SITIO + CAMINHO_ASSISTENTES },
    ] },
    { '@type': 'FAQPage', mainEntity: lista.map((q) => (
      { '@type': 'Question', name: q.p, acceptedAnswer: { '@type': 'Answer', text: q.r } })) },
  ]);
}

/* Uma lista de pontos, como as dos guias (o .lista do CSS_GUIA).
   Recebe: itens — o HTML de cada linha (já escapado); ordenada — true para <ol>.
   Devolve: o HTML da lista. */
function lista(itens, ordenada) {
  const t = ordenada ? 'ol' : 'ul';
  return `<${t} class="lista info">
${itens.map((i) => `      <li><span class="ponto" aria-hidden="true"></span><span>${i}</span></li>`).join('\n')}
    </${t}>`;
}

/* A página /assistentes.
   Recebe: op — {raiz, origem, qa}: raiz verdadeiro em rendorium.com; origem
   — a origem do pedido (por exemplo https://dev.rendorium.com), para o
   endereço do servidor fora da raiz; qa — o HTML da pílula do QA ('' sem ela).
   Devolve: uma Response HTML, com a CSP_ESTRITA. */
export function paginaAssistentes(op) {
  const raiz = !!(op && op.raiz);
  const qa = op && typeof op.qa === 'string' ? op.qa : '';
  const origem = !raiz && op && /^https?:\/\/[a-z0-9.:[\]-]+$/i.test(String(op.origem || '')) ? String(op.origem) : SITIO;
  const endereco = origem + '/mcp';
  const inicio = raiz ? '/' : '/montra';
  const coef = coeficienteDoGuia(GUIA_RENDA);
  const ferramenta = FERRAMENTAS[0].name;
  const guia = '/guias/' + GUIA_RENDA.slug;
  const faq = perguntas(coef);
  const titulo = 'A calculadora da renda no Claude e noutros assistentes';
  const descricao = 'Adiciona o Rendorium ao Claude e pergunta quanto pode subir uma renda em ' + coef.ano +
    '. Sem conta, com as fontes oficiais, e sem guardarmos o que envias.';
  const html = `${vista.cabecaDoDocumento({ titulo, descricao, raiz, caminho: CAMINHO_ASSISTENTES, tipo: 'website',
    dados: raiz ? dadosDaPagina(faq) : '' })}
${vista.cabecalhoDasPaginas(inicio, false)}
<main class="wrap" id="conteudo">
  <nav class="caminho" aria-label="Caminho">
    <ol>
      <li><a href="${inicio}">Início</a></li>
      <li><span class="separador" aria-hidden="true">›</span><span class="atual" aria-current="page">Assistentes</span></li>
    </ol>
  </nav>
  <div class="cabeca">
    <p class="chapeu">Assistentes · Sem conta</p>
    <h1>A calculadora da renda dentro do Claude</h1>
    <p class="sub">Adiciona o Rendorium ao Claude como conector e pergunta, na conversa, quanto pode subir uma renda em
    ${coef.ano}. A conta é a do guia, com as fontes do Diário da República.</p>
  </div>

  <section class="resposta" aria-labelledby="t-endereco">
    <p class="resposta-tit" id="t-endereco">O endereço do servidor</p>
    <p class="resposta-texto"><strong>${esc(endereco)}</strong></p>
    <div class="fecho-botoes">
      <a class="btn primary" href="${esc(ligacaoDoClaude(endereco))}" target="_blank" rel="noopener noreferrer">Adicionar ao Claude</a>
      <a class="btn" href="${guia}">Ver o guia da renda</a>
    </div>
  </section>

  <section class="bloco" id="claude" aria-labelledby="t-claude">
    <h2 id="t-claude"><span class="num" aria-hidden="true">1</span>Como o adicionas ao Claude</h2>
    ${lista([
      'Toca em «Adicionar ao Claude», acima: o Claude abre a janela de adicionar um conector, já com o nome Rendorium ' +
      'e o endereço. Também o podes fazer à mão, nos conectores do Claude, com um conector personalizado e o endereço ' +
      'de cima.',
      'Não há autenticação: deixa em branco os campos do OAuth e adiciona.',
      'Numa conversa, pergunta por exemplo «A minha renda é 812,50 €. Quanto pode subir em ' + coef.ano + '?». O Claude ' +
      'chama a calculadora e responde com a renda nova, as fontes e a ligação para o guia.',
    ], true)}
    <p>Funciona no Claude no browser, na app do computador e no telemóvel, em todos os planos: no plano grátis cabe um
    conector personalizado.</p>
  </section>

  <section class="bloco" id="calculadora" aria-labelledby="t-calculadora">
    <h2 id="t-calculadora"><span class="num" aria-hidden="true">2</span>O que a calculadora faz</h2>
    <p>A ferramenta <strong>${esc(ferramenta)}</strong> faz a mesma conta da <a class="ref" href="${guia}#quanto-em-${coef.ano}">calculadora
    do guia</a>: a renda atual multiplicada pelo coeficiente de ${coef.ano}, ${coef.texto} (mais ${coef.percentagem}),
    arredondada ao cêntimo de cima, como manda o artigo 25.º do Novo Regime do Arrendamento Urbano (NRAU), a lei das
    rendas.</p>
    ${lista([
      'Recebe só a renda mensal atual, em euros.',
      'Devolve a renda nova, o aumento por mês, a nota do arredondamento e do aviso ao inquilino, as fontes do Diário ' +
      'da República e a ligação para o guia.',
      'É uma estimativa pela regra geral: se o contrato tem outra regra de atualização, vale a do contrato.',
    ], false)}
  </section>

  <section class="bloco" id="dados" aria-labelledby="t-dados">
    <h2 id="t-dados"><span class="num" aria-hidden="true">3</span>O que se envia e o que não se guarda</h2>
    ${lista([
      'O assistente manda-nos só o que a conta precisa (a renda atual) e o nome dele. Não recebemos a conversa nem ' +
      'quem és, e não precisas de conta.',
      'Não guardamos a renda nem o endereço IP. Contamos só quantas vezes a calculadora foi usada, por que ' +
      'assistente e se a conta deu certo.',
      'O que escreves no assistente é tratado por quem o gere (no Claude, a Anthropic), segundo a política de ' +
      'privacidade dele.',
    ], false)}
    <p>Está tudo no <a class="ref" href="/privacidade#assistentes">ponto 13 da Política de Privacidade</a>.</p>
  </section>

  <section class="bloco" id="chatgpt" aria-labelledby="t-chatgpt">
    <h2 id="t-chatgpt"><span class="num" aria-hidden="true">4</span>E o ChatGPT?</h2>
    <p>O ChatGPT vem depois. O mesmo endereço já responde a qualquer assistente que use o MCP (Model Context Protocol), a
    forma comum de ligar um assistente a um serviço de fora. No ChatGPT, só alguns planos pagos deixam adicionar um
    endereço destes à mão.</p>
  </section>

  <section class="bloco" id="tecnico" aria-labelledby="t-tecnico">
    <h2 id="t-tecnico"><span class="num" aria-hidden="true">5</span>Para quem programa</h2>
    ${lista([
      'Um servidor MCP remoto, em Streamable HTTP, só por POST, com respostas em JSON e sem autenticação.',
      'Sem estado: fala a versão 2026-07-28 do protocolo e as anteriores com o initialize (2025-03-26 a 2025-11-25).',
      'Uma ferramenta, ' + esc(ferramenta) + ', só de leitura, com o esquema de entrada fechado.',
    ], false)}
  </section>

  <section class="bloco" id="perguntas" aria-labelledby="t-perguntas">
    <h2 id="t-perguntas"><span class="num" aria-hidden="true">6</span>Perguntas frequentes</h2>
    <div class="perguntas">
${faq.map((q) => `      <details class="pergunta">
        <summary><h3 class="pergunta-p">${esc(q.p)}</h3>${vista.icone(ABRIR, 'abrir')}</summary>
        <div class="pergunta-r"><p>${esc(q.r)}</p></div>
      </details>`).join('\n')}
    </div>
  </section>

${vista.fimDasPaginas(GUIA_RENDA.fecho, inicio, qa, null)}`;
  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Security-Policy': CSP_ESTRITA,
      'Cache-Control': raiz ? 'public, max-age=3600' : 'no-store',
    },
  });
}
