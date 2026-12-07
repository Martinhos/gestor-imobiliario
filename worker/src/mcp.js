/* O servidor MCP público do Rendorium: as calculadoras dos guias dentro dos
   assistentes (o Claude e, mais tarde, o ChatGPT), em https://rendorium.com/mcp.
   ---------------------------------------------------------------------------
   Sem conta, sem dados pessoais e sem estado (KAN-214; o estudo e as decisões
   do Martinho de 2026-12-03 estão no Rendorium-mcp.md, na pasta-mãe). Escrito
   à mão, sem biblioteca: só ferramentas, sem autenticação nem interface, e a
   biblioteca da Cloudflare pedia o nodejs_compat no Worker inteiro.

   Fala as duas eras do protocolo no mesmo endereço:
   - a antiga (2025-03-26 a 2025-11-25), a que o Claude e o ChatGPT falam
     hoje: o aperto de mão `initialize`, sem Mcp-Session-Id (a sessão era
     opcional), e depois cada pedido sozinho;
   - a nova (2026-07-28): sem aperto de mão, cada pedido traz a versão no
     `_meta` e nos cabeçalhos MCP-Protocol-Version, Mcp-Method e Mcp-Name, que
     se conferem com o corpo (-32020), e uma versão desconhecida leva a lista
     das que servem (-32022).
   Sempre: só POST (o GET e o DELETE dão 405), um pedido de cada vez (sem
   lotes), respostas em JSON e nunca SSE (as contas são instantâneas), o corpo
   até 16 KB, e o Origin, quando vem, numa lista curta (403 fora dela).

   O que vem do modelo é dado, nunca instrução: as entradas são só números,
   com esquema fechado e validadas aqui; as respostas só levam texto nosso (o
   do guia) e números, e nunca repetem o que veio no pedido. Nada se grava:
   nem a D1 (cada pedido gastava as escritas da app), nem os valores, nem o
   IP. Mede-se só a contagem por método, ferramenta, resultado e cliente em
   grosso (lib/medidas.js:medirFerramenta, inerte sem o Analytics Engine), e o
   registo do Worker leva essa mesma linha, sem mais nada.

   Uma ferramenta por calculadora, cada uma a chamar a função que o guia já
   tem (GUIA.calculadora.calcular): nenhuma lógica nova aqui. O simulador do
   IRS (KAN-197) entra como segunda ferramenta quando o guia dele existir. */

import { GUIA as GUIA_RENDA } from './guias/atualizar-a-renda.js';
import { medirFerramenta } from './lib/medidas.js';

// a versão nova (sem sessões) e as antigas, com o initialize, da mais recente para a mais velha
export const VERSAO_MODERNA = '2026-07-28';
export const VERSOES_ANTIGAS = ['2025-11-25', '2025-06-18', '2025-03-26'];
const SUPORTADAS = [VERSAO_MODERNA].concat(VERSOES_ANTIGAS);

const SITIO = 'https://rendorium.com';
const APP = 'https://app.rendorium.com';
export const SERVIDOR = { name: 'Rendorium', title: 'Rendorium', version: '1.0.0', websiteUrl: SITIO + '/assistentes' };
const INSTRUCOES = 'Calculadoras públicas das rendas em Portugal, pela regra geral da lei. Cada resultado é uma ' +
  'estimativa, com as fontes oficiais do Diário da República.';
export const AVISO = 'É uma estimativa; confirma com o contrato e com as fontes oficiais.';
export const MAX_CORPO = 16384;

/* As origens que podem chamar (o Origin, quando vem): os dois assistentes, o
   próprio site, e o browser de quem prova com o MCP Inspector no seu
   computador. As chamadas do Claude e do ChatGPT vêm dos servidores deles e,
   em regra, sem Origin; a Anthropic avisa que uma lista estreita de mais dá
   «Couldn't reach the MCP server», por isso só se recusa o que é de outro
   site. O servidor não tem segredos nem sessões: o 403 é o que o protocolo
   manda contra o DNS rebinding. */
const ORIGENS = ['https://claude.ai', 'https://claude.com', 'https://chatgpt.com', 'https://chat.openai.com',
  'https://platform.openai.com', SITIO, 'https://www.rendorium.com', APP, 'https://dev.rendorium.com'];
const ORIGEM_LOCAL = /^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d{1,5})?$/;

/* O contador em memória, por isolado e por endereço: a segunda rede, por
   baixo da regra de limite da Cloudflare (no painel). Aproximado (cada
   isolado conta o seu) mas sem escritas. O endereço é o da plataforma (os
   pedidos chegam dos servidores da Anthropic e da OpenAI), por isso o teto é
   largo: trava um script, não um assistente. O endereço vive só aqui, na
   memória, durante a janela; nunca se grava nem se regista. */
const JANELA_MS = 10000;
const MAX_NA_JANELA = 60;
const MAX_ENDERECOS = 5000;
const contagens = new Map();   // endereço → {inicio, n}

/* O coeficiente e o ano que o guia da renda usa, lidos da própria
   calculadora (a linha «Coeficiente de AAAA»), para a descrição da
   ferramenta e o valido_para nunca ficarem para trás quando o guia mudar.
   Recebe: guia — os dados do guia (o GUIA de guias/atualizar-a-renda.js).
   Devolve: {ano, coeficiente (número, 1.0256), texto ('1,0256'),
   percentagem ('2,56 %')}; lança se a calculadora deixar de dizer o
   coeficiente, para o teste o apanhar antes da produção. */
export function coeficienteDoGuia(guia) {
  const r = guia.calculadora.calcular({ renda: 100 });
  const linha = (r.linhas || []).find((l) => /^Coeficiente de \d{4}$/.test(l.rotulo));
  const m = linha && /^(\d+,\d+)\D+mais (\d+(?:,\d+)?) %/.exec(String(linha.valor));
  if (!m) throw new Error('a calculadora do guia ' + guia.slug + ' já não diz o coeficiente');
  return { ano: Number(linha.rotulo.slice(-4)), coeficiente: Number(m[1].replace(',', '.')), texto: m[1], percentagem: m[2] + ' %' };
}

const COEF = coeficienteDoGuia(GUIA_RENDA);
// as fontes de cada resposta: o aviso do coeficiente, a regra geral, o coeficiente e o arredondamento
const FONTES_DA_RENDA = ['aviso' + COEF.ano, 'cc1077', 'nrau24', 'nrau25'];

/* As ferramentas, como o tools/list as mostra. Nomes em português, sem
   acentos e em snake_case (cabem no Mcp-Name sem codificação); as anotações
   explícitas, como a OpenAI e a Anthropic pedem; a descrição diz o que faz e
   quando usar, sem promoção nem ordens ao modelo. */
export const FERRAMENTAS = [{
  name: 'atualizar_renda',
  title: 'Atualizar a renda pelo coeficiente legal',
  description: 'Calcula a renda de um arrendamento em Portugal atualizada pelo coeficiente legal de ' + COEF.ano +
    ' (' + COEF.texto + '), com o arredondamento ao cêntimo de cima do artigo 25.º do NRAU. Usa quando alguém pergunta ' +
    'quanto pode subir a renda em ' + COEF.ano + ' pela regra geral. Não serve para contratos com outra cláusula de ' +
    'atualização. Devolve a renda nova, o aumento por mês, as fontes do Diário da República e a ligação para o guia.',
  inputSchema: {
    type: 'object',
    properties: {
      renda: { type: 'number', exclusiveMinimum: 0, maximum: 9999999, description: 'A renda mensal atual, em euros (por exemplo 650 ou 812.5).' },
    },
    required: ['renda'],
    additionalProperties: false,
  },
  outputSchema: {
    type: 'object',
    properties: {
      renda_atual: { type: 'number', description: 'A renda mensal atual, em euros.' },
      renda_nova: { type: 'number', description: 'A renda mensal atualizada, em euros.' },
      aumento_mensal: { type: 'number', description: 'Quanto a renda sobe por mês, em euros.' },
      coeficiente: { type: 'number', description: 'O coeficiente de atualização.' },
      valido_para: { type: 'integer', description: 'O ano das atualizações a que o coeficiente se aplica.' },
      nota: { type: 'string' },
      aviso: { type: 'string' },
      fontes: { type: 'array', items: { type: 'object', properties: { nome: { type: 'string' }, url: { type: 'string' } }, required: ['nome', 'url'] } },
      guia: { type: 'string', description: 'O guia completo, no site do Rendorium.' },
      criar_conta: { type: 'string', description: 'Para acompanhar os contratos e as rendas no Rendorium.' },
    },
    required: ['renda_atual', 'renda_nova', 'aumento_mensal', 'coeficiente', 'valido_para', 'nota', 'aviso', 'fontes', 'guia', 'criar_conta'],
    additionalProperties: false,
  },
  annotations: { title: 'Atualizar a renda pelo coeficiente legal', readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
}];

/* O dinheiro como a casa o escreve (guia-vista.js:eurosDaPagina): o espaço
   fino nos milhares, a vírgula, dois decimais e o € no fim.
   Recebe: v — o valor (número). Devolve: o texto («1 025,60 €»). */
function euros(v) {
  const [inteiro, decimal] = Math.abs(v).toFixed(2).split('.');
  return (v < 0 ? '−' : '') + inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ',' + decimal + ' €';
}

/* Um resultado de erro da ferramenta (isError), com uma frase nossa e fixa:
   o modelo lê-a e corrige o pedido; nunca leva o que veio na entrada.
   Recebe: texto — a frase. Devolve: o CallToolResult. */
function erroDaFerramenta(texto) {
  return { isError: true, content: [{ type: 'text', text: texto }] };
}

/* A ferramenta atualizar_renda: valida a entrada e chama a calculadora do
   guia tal e qual. Passado o ano do coeficiente (o guia ainda não tem o do
   ano seguinte), não dá a conta velha como se valesse.
   Recebe: args — os argumentos do tools/call (o que o modelo mandou);
   agora — o instante em milissegundos (Date.now() na rota; fixo nos testes).
   Devolve: {resultado: o CallToolResult, estado: 'ok' | 'entrada_invalida' | 'ano_por_atualizar'}. */
export function atualizarRenda(args, agora) {
  const chaves = args && typeof args === 'object' && !Array.isArray(args) ? Object.keys(args) : null;
  const v = chaves && args.renda;
  if (!chaves || chaves.some((k) => k !== 'renda') || typeof v !== 'number' || !Number.isFinite(v) || v <= 0 || v > 9999999) {
    return { estado: 'entrada_invalida', resultado: erroDaFerramenta('A entrada é só a renda mensal atual: um número em euros, maior que 0, por exemplo 650.') };
  }
  const guia = SITIO + '/guias/' + GUIA_RENDA.slug;
  if (new Date(agora).getUTCFullYear() > COEF.ano) {
    return { estado: 'ano_por_atualizar', resultado: erroDaFerramenta('O coeficiente de ' + (COEF.ano + 1) + ' ainda não está ' +
      'nesta calculadora: o de ' + COEF.ano + ' já não serve para as atualizações deste ano. Confirma o coeficiente em vigor ' +
      'no Diário da República (o aviso do INE sai em regra no outono) ou no guia: ' + guia) };
  }
  const r = GUIA_RENDA.calculadora.calcular({ renda: v });
  if (r.erro) return { estado: 'entrada_invalida', resultado: erroDaFerramenta(r.erro) };
  const porId = new Map(GUIA_RENDA.fontes.map((f) => [f.id, f]));
  const fontes = FONTES_DA_RENDA.map((id) => porId.get(id)).filter(Boolean).map((f) => ({ nome: f.nome, url: f.url }));
  const dados = {
    renda_atual: Math.round(v * 100) / 100,
    renda_nova: r.linhas[0].valor,
    aumento_mensal: r.linhas[1].valor,
    coeficiente: COEF.coeficiente,
    valido_para: COEF.ano,
    nota: r.nota,
    aviso: AVISO,
    fontes,
    guia,
    criar_conta: APP + '/?criar=1',
  };
  const texto = 'Renda nova em ' + COEF.ano + ': ' + euros(dados.renda_nova) + ' por mês (mais ' + euros(dados.aumento_mensal) +
    '), com o coeficiente de ' + COEF.texto + ' (mais ' + COEF.percentagem + ') sobre ' + euros(dados.renda_atual) + '. ' +
    r.nota + ' ' + AVISO +
    '\nFontes oficiais: ' + fontes.map((f) => f.nome + ' (' + f.url + ')').join('; ') + '.' +
    '\nO guia completo: ' + guia +
    '\nCriar conta no Rendorium: ' + dados.criar_conta;
  return { estado: 'ok', resultado: { content: [{ type: 'text', text: texto }], structuredContent: dados } };
}

// as ferramentas pelo nome: o que o tools/call chama
const CHAMAR = { atualizar_renda: atualizarRenda };

/* O cliente em grosso, para as contagens: o nome que ele diz de si (o
   clientInfo, que não é autenticado e serve só para isto) ou o User-Agent.
   Recebe: nome — texto ou nada. Devolve: 'claude', 'chatgpt', 'inspector' ou 'outro'. */
export function clienteEmGrosso(nome) {
  const t = String(nome || '');
  if (/claude|anthropic/i.test(t)) return 'claude';
  if (/openai|chatgpt/i.test(t)) return 'chatgpt';
  if (/inspector/i.test(t)) return 'inspector';
  return 'outro';
}

/* A mensagem JSON-RPC de sucesso.
   Recebe: id; result. Devolve: o objeto. */
const ok = (id, result) => ({ jsonrpc: '2.0', id, result });

/* A mensagem JSON-RPC de erro (sem id quando o pedido não se leu).
   Recebe: id; code; message; data (opcional). Devolve: o objeto. */
function erro(id, code, message, data) {
  const e = data ? { code, message, data } : { code, message };
  return id === undefined || id === null ? { jsonrpc: '2.0', id: null, error: e } : { jsonrpc: '2.0', id, error: e };
}

/* A resposta JSON, sem cache em lado nenhum.
   Recebe: corpo — o objeto; status — o código HTTP; extra — cabeçalhos a juntar.
   Devolve: a Response. */
function json(corpo, status = 200, extra = {}) {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, extra),
  });
}

/* O Origin passa? Sem ele (o caso dos servidores dos assistentes), passa.
   Recebe: origem — o cabeçalho Origin, ou null. Devolve: true/false. */
export function origemAceite(origem) {
  if (origem === null || origem === undefined) return true;
  return ORIGENS.indexOf(origem) > -1 || ORIGEM_LOCAL.test(origem);
}

/* Conta um pedido no contador em memória e diz se passa do teto.
   Recebe: endereco — o CF-Connecting-IP (ou '' sem ele); agora — ms.
   Devolve: true quando o pedido passa do teto da janela. */
export function passouDoLimite(endereco, agora) {
  const k = endereco || '-';
  let c = contagens.get(k);
  if (!c || agora - c.inicio >= JANELA_MS) {
    if (!c && contagens.size >= MAX_ENDERECOS) contagens.clear();
    c = { inicio: agora, n: 0 };
    contagens.set(k, c);
  }
  c.n++;
  return c.n > MAX_NA_JANELA;
}

/* Esquece as contagens (só para os testes começarem do zero).
   Devolve: nada. */
export function esquecerContagens() {
  contagens.clear();
}

/* O Mcp-Name como o cliente o pode mandar: tal e qual, ou em
   «=?base64?…?=» quando o nome não cabe num cabeçalho.
   Recebe: valor — o cabeçalho, ou null. Devolve: o texto, ou null se não se ler. */
function lerMcpName(valor) {
  if (valor === null || valor === undefined) return null;
  const m = /^=\?base64\?([A-Za-z0-9+/=]*)\?=$/.exec(valor);
  if (!m) return valor;
  try {
    return new TextDecoder().decode(Uint8Array.from(atob(m[1]), (ch) => ch.charCodeAt(0)));
  } catch (e) {
    return null;
  }
}

/* O que cada método responde, nas duas eras.
   Recebe: msg — o pedido JSON-RPC (já validado); moderna — true quando veio
   com o _meta de 2026-07-28; agora — ms.
   Devolve: {status, corpo, estado, ferramenta}: o código HTTP, a mensagem e,
   para as contagens, o resultado e o nome da ferramenta chamada ('' fora do tools/call). */
function responder(msg, moderna, agora) {
  const id = msg.id;
  const comum = moderna ? { resultType: 'complete', _meta: { 'io.modelcontextprotocol/serverInfo': SERVIDOR } } : {};
  const cache = moderna ? { ttlMs: 3600000, cacheScope: 'public' } : {};
  const p = msg.params && typeof msg.params === 'object' ? msg.params : {};
  switch (msg.method) {
    case 'initialize': {
      const versao = VERSOES_ANTIGAS.indexOf(p.protocolVersion) > -1 ? p.protocolVersion : VERSOES_ANTIGAS[0];
      return { status: 200, estado: 'ok', ferramenta: '', corpo: ok(id, {
        protocolVersion: versao, capabilities: { tools: { listChanged: false } }, serverInfo: SERVIDOR, instructions: INSTRUCOES }) };
    }
    case 'ping':
      return { status: 200, estado: 'ok', ferramenta: '', corpo: ok(id, Object.assign({}, comum)) };
    case 'server/discover':
      return { status: 200, estado: 'ok', ferramenta: '', corpo: ok(id, Object.assign({
        supportedVersions: SUPORTADAS, capabilities: { tools: {} }, instructions: INSTRUCOES }, cache, comum)) };
    case 'tools/list':
      return { status: 200, estado: 'ok', ferramenta: '', corpo: ok(id, Object.assign({ tools: FERRAMENTAS }, cache, comum)) };
    case 'tools/call': {
      const f = Object.prototype.hasOwnProperty.call(CHAMAR, p.name) ? CHAMAR[p.name] : null;
      if (!f) return { status: 200, estado: 'ferramenta_desconhecida', ferramenta: 'outra', corpo: erro(id, -32602, 'Ferramenta desconhecida. As ferramentas estão no tools/list.') };
      const r = f(p.arguments, agora);
      return { status: 200, estado: r.estado, ferramenta: p.name, corpo: ok(id, Object.assign(r.resultado, comum)) };
    }
    default:
      return { status: moderna ? 404 : 200, estado: 'metodo_desconhecido', ferramenta: '', corpo: erro(id, -32601, 'Method not found') };
  }
}

// os métodos que se contam pelo nome; o resto conta como 'outro'
const METODOS_CONTADOS = ['initialize', 'notifications/initialized', 'ping', 'server/discover', 'tools/list', 'tools/call'];

/* Conta o pedido (medidas.js) e deixa a mesma linha no registo do Worker:
   método, ferramenta, resultado e cliente em grosso. Nunca os valores, o
   corpo, o IP nem o texto da resposta.
   Recebe: env; metodo; ferramenta; estado; cliente. Devolve: nada. */
function contar(env, metodo, ferramenta, estado, cliente) {
  const m = METODOS_CONTADOS.indexOf(metodo) > -1 ? metodo : (metodo ? 'outro' : '-');
  medirFerramenta(env, m, ferramenta || '', estado, cliente);
  console.log('mcp ' + m + ' ' + (ferramenta || '-') + ' ' + estado + ' ' + cliente);
}

/* O ponto de entrada da rota /mcp (o index.js chama-a antes do
   reencaminhamento da raiz para a app, e veste a resposta com o harden).
   Recebe: request — o pedido; env — o ambiente (usa env.MEDIDAS, se existir);
   op — {agora} opcional, o instante em ms (por omissão Date.now()).
   Devolve: promessa da Response (JSON, 202 sem corpo, ou 405). */
export async function rotaMcp(request, env, op) {
  const agora = (op && op.agora) || Date.now();
  const h = request.headers;
  const cliente = clienteEmGrosso(h.get('User-Agent'));
  if (!origemAceite(h.get('Origin'))) {
    contar(env, '', '', 'origem', cliente);
    return json(erro(null, -32600, 'Origem não autorizada.'), 403);
  }
  if (passouDoLimite(h.get('CF-Connecting-IP') || '', agora)) {
    contar(env, '', '', 'limite', cliente);
    return json(erro(null, -32000, 'Pedidos a mais. Tenta outra vez daqui a 10 segundos.'), 429, { 'Retry-After': '10' });
  }
  if (request.method !== 'POST') {
    contar(env, '', '', 'http_metodo', cliente);
    return new Response(null, { status: 405, headers: { Allow: 'POST', 'Cache-Control': 'no-store' } });
  }
  const declarado = Number(h.get('Content-Length'));
  if (declarado > MAX_CORPO) {
    contar(env, '', '', 'grande', cliente);
    return json(erro(null, -32600, 'Pedido grande de mais.'), 413);
  }
  const bytes = await request.arrayBuffer();
  if (bytes.byteLength > MAX_CORPO) {
    contar(env, '', '', 'grande', cliente);
    return json(erro(null, -32600, 'Pedido grande de mais.'), 413);
  }
  let msg;
  try {
    msg = JSON.parse(new TextDecoder().decode(bytes));
  } catch (e) {
    contar(env, '', '', 'pedido_invalido', cliente);
    return json(erro(null, -32700, 'Parse error'), 400);
  }
  if (Array.isArray(msg)) {
    contar(env, '', '', 'pedido_invalido', cliente);
    return json(erro(null, -32600, 'Um pedido de cada vez: os lotes não são aceites.'), 400);
  }
  // uma resposta do cliente (sem método) não tem nada a que responder
  if (msg && typeof msg === 'object' && msg.jsonrpc === '2.0' && msg.method === undefined && ('result' in msg || 'error' in msg)) {
    return new Response(null, { status: 202, headers: { 'Cache-Control': 'no-store' } });
  }
  if (!msg || typeof msg !== 'object' || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string' ||
    (msg.params !== undefined && (msg.params === null || typeof msg.params !== 'object' || Array.isArray(msg.params)))) {
    contar(env, '', '', 'pedido_invalido', cliente);
    return json(erro(msg && (typeof msg.id === 'string' || typeof msg.id === 'number') ? msg.id : null, -32600, 'Invalid Request'), 400);
  }
  const meta = msg.params && msg.params._meta && typeof msg.params._meta === 'object' ? msg.params._meta : null;
  const quem = clienteEmGrosso((msg.params && msg.params.clientInfo && msg.params.clientInfo.name) ||
    (meta && meta['io.modelcontextprotocol/clientInfo'] && meta['io.modelcontextprotocol/clientInfo'].name) || h.get('User-Agent'));
  const pedida = meta && meta['io.modelcontextprotocol/protocolVersion'];
  const cabecalho = h.get('MCP-Protocol-Version');
  const moderna = msg.method !== 'initialize' && (pedida !== undefined && pedida !== null ? true : cabecalho === VERSAO_MODERNA);
  if (moderna) {
    // a versão pedida tem de ser uma que servimos, e os cabeçalhos têm de bater com o corpo
    if (pedida !== undefined && pedida !== null && pedida !== VERSAO_MODERNA) {
      contar(env, msg.method, '', 'versao', quem);
      return json(erro(msg.id, -32022, 'Unsupported protocol version', { supported: SUPORTADAS, requested: String(pedida).slice(0, 32) }), 400);
    }
    const nomeNoCorpo = msg.method === 'tools/call' ? (msg.params && msg.params.name) : undefined;
    const falta = cabecalho !== pedida || h.get('Mcp-Method') !== msg.method ||
      (msg.method === 'tools/call' && lerMcpName(h.get('Mcp-Name')) !== nomeNoCorpo);
    if (falta) {
      contar(env, msg.method, '', 'cabecalhos', quem);
      return json(erro(msg.id, -32020, 'Header mismatch: os cabeçalhos MCP-Protocol-Version, Mcp-Method e Mcp-Name têm de bater com o corpo.'), 400);
    }
  } else if (cabecalho !== null && SUPORTADAS.indexOf(cabecalho) < 0) {
    // a era antiga: um MCP-Protocol-Version que não servimos responde 400
    contar(env, msg.method, '', 'versao', quem);
    return json(erro(msg.id, -32022, 'Unsupported protocol version', { supported: SUPORTADAS, requested: String(cabecalho).slice(0, 32) }), 400);
  }
  // uma notificação (notifications/initialized, cancelled): aceite, sem corpo
  if (msg.id === undefined) {
    contar(env, msg.method, '', 'ok', quem);
    return new Response(null, { status: 202, headers: { 'Cache-Control': 'no-store' } });
  }
  const r = responder(msg, moderna, agora);
  contar(env, msg.method, r.ferramenta, r.estado, quem);
  return json(r.corpo, r.status);
}
