// A matriz de autorização das rotas da API da app: o leitor que tira do
// código cada condição que decide uma rota, e a tabela que diz, rota a rota,
// quem passa e quem é recusado (testes/seguranca-matriz.test.js).

import { readFileSync } from 'node:fs';
import { ambiente, conta, casa, registo, dadoGlobal, cargo, convidar, darCargo, comproprietario } from './api.js';
import { handleApi } from '../../worker/src/api.js';
import { pedirAutorizacao } from '../../worker/src/lib/autorizacao-equipa.js';
import { TERMS_VERSION } from '../../worker/src/lib/http.js';
import { guardarCopia } from '../../worker/src/lib/copia-dos-dados.js';
import { rotasEstado } from '../../worker/src/rotas/estado.js';

const RAIZ = new URL('../../', import.meta.url);

/* O texto de um ficheiro do repositório, com os fins de linha da casa.
   Recebe: rel — o caminho a partir da raiz da app.
   Devolve: o texto. */
export const lerFonte = (rel) => readFileSync(new URL(rel, RAIZ), 'utf8').replace(/\r\n/g, '\n');

/* O código sem os comentários, com o mesmo comprimento (cada comentário vira
   espaços, as mudanças de linha ficam): as posições e as linhas são as do
   ficheiro. As cadeias, os modelos e as expressões regulares ficam como estão.
   Recebe: src — o texto do ficheiro.
   Devolve: o texto sem comentários. */
export function semComentarios(src) {
  let out = '', i = 0, ultimo = '';
  const branco = (s) => s.replace(/[^\n]/g, ' ');
  while (i < src.length) {
    const ch = src[i], nx = src[i + 1];
    if (ch === '/' && nx === '/') {
      const fim = src.indexOf('\n', i);
      const j = fim < 0 ? src.length : fim;
      out += branco(src.slice(i, j)); i = j; continue;
    }
    if (ch === '/' && nx === '*') {
      const j = src.indexOf('*/', i + 2) + 2;
      out += branco(src.slice(i, j)); i = j; continue;
    }
    if (ch === '\'' || ch === '"' || ch === '`') {
      let j = i + 1;
      while (j < src.length && src[j] !== ch) j += src[j] === '\\' ? 2 : 1;
      out += src.slice(i, j + 1); i = j + 1; ultimo = ch; continue;
    }
    // uma barra depois de um operador, de um parêntese aberto ou do return abre uma expressão regular
    if (ch === '/' && (/[(,=:[!&|?{};+\-*%<>~^]/.test(ultimo) || ultimo === '' || /\breturn$/.test(out.trimEnd()))) {
      let j = i + 1, classe = false;
      while (j < src.length && (src[j] !== '/' || classe)) {
        if (src[j] === '\\') j++;
        else if (src[j] === '[') classe = true;
        else if (src[j] === ']') classe = false;
        j++;
      }
      while (/[a-z]/.test(src[j + 1] || '')) j++;
      out += src.slice(i, j + 1); i = j + 1; ultimo = 'x'; continue;
    }
    out += ch;
    if (!/\s/.test(ch)) ultimo = ch;
    i++;
  }
  return out;
}

/* O texto entre um parêntese aberto e o que o fecha, a saltar cadeias.
   Recebe: s — o código sem comentários; i — a posição do «(».
   Devolve: {texto, fim} — fim é a posição do «)». */
function entreParenteses(s, i) {
  let d = 0, j = i;
  for (; j < s.length; j++) {
    const ch = s[j];
    if (ch === '\'' || ch === '"' || ch === '`') {
      let k = j + 1;
      while (k < s.length && s[k] !== ch) k += s[k] === '\\' ? 2 : 1;
      j = k; continue;
    }
    if (ch === '(') d++;
    else if (ch === ')' && --d === 0) break;
  }
  return { texto: s.slice(i + 1, j), fim: j };
}

// o que faz de uma condição uma condição de rota: lê o método, os pedaços ou o caminho do pedido
const DE_ROTA = /\b(method|seg|path|pathname)\b/;
// e compara-os com alguma coisa (um «const id = seg[2]» só dá nome, não decide)
const COMPARA = /===|!==|[<>]=?|\.startsWith\(|\.endsWith\(|\.includes\(|\.has\(|\.test\(|\.exec\(|\.match\(|^\s*!/;

/* As condições que decidem rotas num ficheiro: cada «if (…)» e cada
   «const x = …;» que compara o método, os pedaços (seg) ou o caminho do
   pedido, com a função onde vive e a linha.
   Recebe: rel — o ficheiro, a partir da raiz da app; opcoes — {so: os nomes
   das funções a ler (todas por omissão), fora: os nomes das funções a deixar
   de fora, filtro: uma expressão que a condição tem de casar}.
   Devolve: [{ficheiro, funcao, condicao, linha, chave}] — a chave é
   «ficheiro › função › condição», com « #N» a partir da segunda igual. */
export function condicoesDe(rel, opcoes) {
  const o = opcoes || {};
  const s = semComentarios(lerFonte(rel));
  // as funções de topo (coluna zero) e os métodos do objeto exportado (o
  // fetch do index.js, a dois espaços), pela ordem: cada condição é da última antes dela
  const funcoes = [...s.matchAll(/^(?:export\s+)?(?:async\s+)?function\s+(\w+)|^(?:export\s+)?const\s+(\w+)\s*=\s*(?:async\s*)?\(|^ {2}(?:async\s+)?(?!if\b|for\b|while\b|switch\b|return\b)(\w+)\s*\([^)\n]*\)\s*\{\s*$/gm)]
    .map((m) => ({ nome: m[1] || m[2] || m[3], pos: m.index }));
  const funcaoEm = (pos) => {
    let f = '(topo)';
    for (const x of funcoes) if (x.pos <= pos) f = x.nome;
    return f;
  };
  const linhaEm = (pos) => s.slice(0, pos).split('\n').length;
  const achadas = [];
  for (const m of s.matchAll(/\bif\s*\(/g)) {
    const p = entreParenteses(s, m.index + m[0].length - 1);
    achadas.push({ pos: m.index, condicao: p.texto });
  }
  for (const m of s.matchAll(/\b(?:const|let)\s+\w+\s*=\s*([^;{}]*?);/g)) {
    achadas.push({ pos: m.index, condicao: m[1] });
  }
  const vistas = new Map();
  return achadas
    .sort((a, b) => a.pos - b.pos)
    .map((a) => ({ ficheiro: rel, funcao: funcaoEm(a.pos), condicao: a.condicao.replace(/\s+/g, ' ').trim(), linha: linhaEm(a.pos) }))
    .filter((a) => DE_ROTA.test(a.condicao) && COMPARA.test(a.condicao))
    .filter((a) => (!o.so || o.so.includes(a.funcao)) && !(o.fora || []).includes(a.funcao))
    .filter((a) => !o.filtro || o.filtro.test(a.condicao))
    .map((a) => {
      const base = a.ficheiro.replace(/^worker\/src\//, '') + ' › ' + a.funcao + ' › ' + a.condicao;
      const n = (vistas.get(base) || 0) + 1;
      vistas.set(base, n);
      return Object.assign(a, { chave: n > 1 ? base + ' #' + n : base });
    });
}

/* ============================ onde vivem as rotas ============================ */

/* Os ficheiros que o leitor percorre, e o que lê em cada um: o encaminhador
   (api.js), as rotas /api/ que o index.js trata antes dele, as das contas de
   teste (teste.js:rotasContasDeTeste), as dos anexos (files.js, chamadas por
   rotas/anexos.js) e cada ficheiro de rotas/, menos os do back office. */
export const FONTES_FIXAS = [
  { ficheiro: 'worker/src/api.js' },
  { ficheiro: 'worker/src/index.js', filtro: /\/api/ },
  { ficheiro: 'worker/src/teste.js', so: ['rotasContasDeTeste'] },
  { ficheiro: 'worker/src/files.js', so: ['handleFiles', 'handleMiniatura', 'handlePrender'] },
];

/* Os ficheiros de rotas/ que não são da API da app, e porquê: só respondem
   debaixo de /api/equipa/, com a sessão de equipa (a entrada
   «ANY /api/equipa/*» prova que nenhuma sessão da app lá entra). */
export const ROTAS_SO_DO_BACK_OFFICE = {
  'kanban.js': 'o kanban da equipa, em /api/equipa/kanban (equipa-api.js)',
  'objetivos.js': 'os objetivos da equipa, em /api/equipa/objetivos (equipa-api.js)',
  'avisos-equipa.js': 'os avisos da equipa, em /api/equipa/avisos (equipa-api.js), e o deploy que falhou, com a assinatura dele (equipa.js)',
};

/* As condições que não são uma rota: um prefixo que só diz «este ficheiro»,
   um travão ou um serviço desligado que corre antes de qualquer rota, um
   método que não existe. A chave é a do leitor (condicoesDe). */
export const GUARDAS = {
  "rotas/novidades.js › rotaSemNovidades › request.method !== 'GET' && request.method !== 'POST'": 'a página pública de saída dos emails de novidades: quem manda é a chave do email, e não há sessão (testes/avisos-novidades.test.js)',
  "rotas/novidades.js › rotaSemNovidades › request.method === 'GET' && Number(u.novidades_email) !== 0": 'na mesma página: o GET só mostra o botão, e é o POST que desliga',
  "api.js › portaoDoEmail › PASSA_SEM_EMAIL.has(c.method + ' ' + c.path) || c.path.startsWith('/api/teste/') || c.path.startsWith('/api/tickets/')":
    'o portão do email por confirmar: diz o que passa, não é rota',
  "api.js › portaoDosTermos › c.method === 'GET' || c.method === 'HEAD'":
    'o portão dos Termos (KAN-338): as leituras passam sempre, não é rota',
  "api.js › portaoDosTermos › PASSA_SEM_TERMOS.has(c.method + ' ' + c.path) || PASSA_SEM_TERMOS_PREFIXO.some((p) => c.path.startsWith(p))":
    'o portão dos Termos: diz o que passa sem os aceitar, não é rota (provado em testes/legal-privacidade-termos.test.js)',
  "index.js › fetch › url.pathname.startsWith('/api/')": 'a porta da API: a Origin e o handleApi',
  "index.js › fetch › url.pathname.startsWith('/api/auth/') ? '' : ' Se continuar, conta-nos em «Ajuda e sugestões».'":
    'a frase do 500: no ecrã de entrada não há Ajuda para onde mandar; não é rota (KAN-403, provado em testes/textos-plataforma.test.js)',
  "api.js › handleApi › method !== 'GET' && method !== 'HEAD'":
    'a segunda rede da vista só de leitura da equipa (só com c.me.leitura): as escritas são 403, provado em testes/leitura-equipa.test.js',
  "api.js › handleApi › method === 'GET' && path === '/api/state' ? await renovarSessao(env, request, c.me) : null":
    'a renovação da sessão de quem já entrou (KAN-590): só escreve o prazo da própria sessão, não é rota (testes/sessao-renovada.test.js)',
  "api.js › handleApi › path === '/api/auth/logout' && method === 'POST'":
    'sair larga os aparelhos das notificações que esta sessão registou (lib/push.js:largarAparelhosDaSessao), antes da rota POST /api/auth/logout: provado em testes/push-servidor.test.js',
  "teste.js › rotasContasDeTeste › !path.startsWith('/api/teste/')": 'o prefixo das contas de teste',
  "files.js › handleMiniatura › method !== 'GET' && method !== 'PUT'": 'os outros métodos da miniatura são 404',
  "rotas/auth.js › rotasAuth › path.startsWith('/api/auth/') && method === 'POST' && !path.endsWith('/logout') && path !== ROTA_TROCAR":
    'o travão das entradas por IP, antes das rotas',
  "rotas/auth.js › rotasAuth › path.endsWith('/login')": 'o travão das entradas por email',
  "rotas/calendario.js › rotasCalendarioPublico › !path.startsWith('/api/calendario/')": 'o prefixo da ligação do calendário',
  "rotas/calendario.js › rotasCalendarioPublico › method !== 'GET' && method !== 'HEAD'": 'os outros métodos não servem',
  "rotas/calendario.js › rotasCalendario › path !== '/api/conta/calendario'": 'o caminho das quatro rotas da ligação',
  "rotas/autorizacao.js › rotasAutorizacao › path !== CAMINHO && !path.startsWith(CAMINHO + '/')": 'o caminho das rotas da autorização da equipa',
  "rotas/calendario.js › rotasCalendario › (method === 'POST' || method === 'PUT') && await servicoDesligado(env, me.id, SERVICO)":
    'o Calendário desligado na conta',
  "rotas/casas.js › operacaoREST › method === 'PUT' ? 'put' : method === 'DELETE' ? 'del' : null": 'o método das escritas REST',
  "rotas/casas.js › rotasCasas › seg[1] !== 'houses' && seg[1] !== 'user-records'": 'o prefixo das casas',
  "rotas/casas.js › rotasTransferencias › seg[1] !== 'transfers'": 'o prefixo das transferências',
  "rotas/casas.js › rotasTransferencias › !pedir && badId(seg[2])": 'o lote com forma de id',
  "rotas/colaboradores.js › rotasPreVisualizacao › method !== 'GET' || seg.length !== 3": 'as pré-visualizações são GET de três pedaços',
  "rotas/colaboradores.js › rotasColaboradores › !CAMINHOS_COLAB.includes(seg[1])": 'o prefixo dos colaboradores',
  "rotas/colaboradores.js › rotasColaboradores › method !== 'GET' && colabDesligado(await servicosDesligados(env, me.id))":
    'os Colaboradores desligados na conta',
  "rotas/conexoes.js › rotasConexoes › seg[1] !== 'connections'": 'o prefixo das conexões',
  "rotas/estado.js › recusaPelaVersao › c.path !== '/api/sync' || c.method !== 'POST'": 'a versão mínima do cliente, só no sync',
  "rotas/grupos.js › rotasGrupos › !CAMINHOS_GRUPOS.includes(seg[1])": 'o prefixo dos grupos',
  "rotas/grupos.js › rotasGrupos › method !== 'GET' && colabDesligado(await servicosDesligados(env, me.id))":
    'os Colaboradores desligados na conta',
  "rotas/grupos.js › rotasGrupos › seg.length < 3 || seg.length > 6": 'o tamanho dos caminhos de um grupo',
  "rotas/modelos.js › rotasModelos › c.seg[1] !== 'modelos'": 'o prefixo dos modelos',
  "rotas/modelos.js › tratar › badId(id) || seg.length > 4": 'o id do modelo com forma de id',
  "rotas/qa.js › rotasQa › seg[1] !== 'qa'": 'o prefixo do QA',
  "rotas/qa.js › rotasQa › badId(id) || seg.length > 5 || (seg.length === 5 && seg[3] !== 'anexos' && !(seg[3] === 'comentarios' && method === 'DELETE'))":
    'o id e o tamanho dos caminhos do QA',
  "rotas/qa.js › rotasQa › method === 'POST' && seg.length === 4 && (seg[3] === 'reabrir' || seg[3] === 'mover' || eIdaDeQuemTesta(seg[3]))":
    'a recusa ao pai virtual, antes do reabrir, do mover e das idas',
  "rotas/qa.js › rotasDoCartao › k.pai_virtual && method === 'POST' && seg.length === 4 && (seg[3] === 'reabrir' || seg[3] === 'mover' || eIdaDeQuemTesta(seg[3]))":
    'a recusa ao pai virtual, antes do reabrir, do mover e das idas',
};

/* ================================ o cenário ================================ */


// o que só A sabe: vai no nome de cada objeto de A, e nunca pode aparecer na resposta a outra conta
export const SEGREDO = 'SEGREDO-DE-A';
// a data de tudo o que o cenário escreve: fixa, para o teste não depender do dia
export const DIA = '2026-12-01';
// os bytes de um PNG de 1×1 (assinatura, IHDR, IDAT e IEND)
const PNG = Uint8Array.from(Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==', 'base64'));
// um PDF mínimo, para os anexos e para a FINE
export const PDF = new TextEncoder().encode('%PDF-1.7\n' + SEGREDO + '\n%%EOF\n');

/* Um pedido à API como o index.js o faz, com qualquer corpo: um objeto vai em
   JSON, um texto e uns bytes vão tal e qual.
   Recebe: env; quem — a conta ({token}), ou null sem sessão; metodo; caminho;
   corpo (opcional); cabecalhos (opcional).
   Devolve: a promessa de {status, texto, j} — j é o JSON, ou null. */
export async function bater(env, quem, metodo, caminho, corpo, cabecalhos) {
  const h = Object.assign({}, cabecalhos || {});
  if (quem) h.Authorization = 'Bearer ' + quem.token;
  let b = corpo;
  if (corpo !== undefined && typeof corpo !== 'string' && !(corpo instanceof Uint8Array)) {
    h['Content-Type'] = 'application/json';
    b = JSON.stringify(corpo);
  }
  if (b instanceof Uint8Array) h['Content-Length'] = String(b.byteLength);
  const r = await handleApi(new Request('https://app.x.pt' + caminho, { method: metodo, headers: h, body: b }), env, { waitUntil() {} });
  const texto = metodo === 'HEAD' ? '' : await r.text();
  let j = null;
  try { j = JSON.parse(texto); } catch (e) {}
  return { status: r.status, texto, j };
}

/* O retrato da base inteira (menos o travão, que conta qualquer pedido) e dos
   anexos no R2: dois iguais provam que um pedido não deixou rasto.
   Recebe: env.
   Devolve: {tabela: [linhas em JSON, ordenadas], '(r2)': [chave:tamanho]}. */
export async function retrato(env) {
  const tabelas = env.DB._db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name <> 'rate_limits' ORDER BY name").all();
  const out = {};
  for (const { name } of tabelas) out[name] = env.DB._db.prepare('SELECT * FROM "' + name + '"').all().map((r) => JSON.stringify(r)).sort();
  out['(r2)'] = [...env.FILES.m.entries()].map(([k, v]) => k + ':' + v.length).sort();
  return out;
}

/* As linhas de A num retrato: as que trazem o id dele ou o SEGREDO.
   Recebe: foto — um retrato; A — a conta.
   Devolve: as linhas (texto), ordenadas. */
export function fatiaDe(foto, A) {
  const out = [];
  for (const [t, linhas] of Object.entries(foto)) {
    for (const l of linhas) if (l.includes(A.id) || l.includes(SEGREDO)) out.push(t + ' ' + l);
  }
  return out.sort();
}

/* Passa uma conta a conta de teste: o email do /test e o dev do Discord dono dela.
   Recebe: env; quem — a conta; dono — o id do Discord.
   Devolve: a mesma conta, com o email novo. */
export async function deTeste(env, quem, dono) {
  const email = quem.id.toLowerCase() + '@teste.rendorium.com';
  await env.DB.prepare('UPDATE users SET email = ?, test_owner = ? WHERE id = ?').bind(email, dono, quem.id).run();
  return Object.assign({}, quem, { email });
}

// Um ambiente por ENV_NAME, partilhado pelas entradas (criar a base com as
// migrações é o mais caro): cada entrada tem contas e ids novos, e corre
// sozinha, por isso o retrato antes e depois de um pedido é só dele.
const AMBIENTES = new Map();
let ids = 0;

/* O cenário de uma entrada: o ambiente, A (o dono dos objetos), B (uma conta
   sem relação nenhuma com A) e os ajudantes que criam os objetos de A.
   Recebe: extra (opcional) — {ENV_NAME}: undefined finge a produção.
   Devolve: a promessa do cenário m. */
export async function montar(extra) {
  const qual = extra && 'ENV_NAME' in extra ? String(extra.ENV_NAME) : 'teste';
  if (!AMBIENTES.has(qual)) AMBIENTES.set(qual, ambiente(extra));
  const env = AMBIENTES.get(qual);
  // o travão conta por conta e por IP: cada entrada começa sem ele
  await env.DB.prepare('DELETE FROM rate_limits').run();
  const m = { env };
  m.A = await conta(env, 'Ana ' + SEGREDO);
  m.B = await conta(env, 'Bruno');
  // um id novo, com forma de id; e o id de Discord de um dev novo
  m.id = (p) => p + '_' + (++ids);
  m.dev = () => String(900000 + (++ids));
  m.conta = (nome, o) => conta(env, nome, o);
  // uma casa viva de quem (A por omissão), com o SEGREDO no nome
  m.casa = async (quem) => { const h = m.id('casa'); await casa(env, quem || m.A, h, { name: 'Casa ' + SEGREDO, ownerIds: [(quem || m.A).id] }); return h; };
  // um movimento na casa h, escrito por autor
  m.movimento = async (h, autor) => {
    const r = m.id('tx');
    await registo(env, h, 'tx', r, { propertyId: h, kind: 'expense', amount: 10, date: DIA, note: SEGREDO }, autor || m.A);
    return r;
  };
  // um anexo carregado por quem na casa h e preso a um movimento dela; foto: uma imagem presa às fotos da casa, com miniatura
  m.anexo = async (h, quem, foto) => {
    const f = m.id('anexo');
    const q = quem || m.A;
    const tipo = foto ? 'image/png' : 'application/pdf';
    const up = await bater(env, q, 'PUT', '/api/files/' + f + '?casa=' + h, foto ? PNG : PDF, { 'X-Ficheiro-Tipo': tipo, 'X-Ficheiro-Nome': SEGREDO + (foto ? '.png' : '.pdf') });
    if (up.status !== 200) throw new Error('anexo de ' + q.name + ': ' + up.status + ' ' + up.texto);
    const op = foto
      ? { op: 'put', scope: 'house', houseId: h, data: { id: h, name: 'Casa ' + SEGREDO, ownerIds: [m.A.id], photos: [{ id: f }] } }
      : { op: 'put', scope: 'record', houseId: h, kind: 'tx', id: m.id('tx'), data: { kind: 'expense', amount: 10, date: DIA, files: [{ id: f }] } };
    const s = await bater(env, q, 'POST', '/api/sync', { ops: [op] });
    if (!s.j || !s.j.results || !s.j.results[0].ok) throw new Error('anexo preso: ' + s.texto);
    if (foto) {
      const t = await bater(env, q, 'PUT', '/api/files/' + f + '/miniatura', PNG, { 'X-Ficheiro-Tipo': 'image/png' });
      if (t.status !== 200) throw new Error('miniatura: ' + t.texto);
    }
    return f;
  };
  // um cargo de A com estas permissões, e o convite (o token) para ele numa casa
  m.cargo = async (perms, h) => {
    const rid = m.id('cargo');
    await cargo(env, m.A, 'Cargo ' + SEGREDO, perms, rid);
    const inv = h ? await convidar(env, m.A, rid, [h], SEGREDO) : null;
    return { rid, inv };
  };
  // dá a quem um cargo de A com estas permissões na casa h
  m.darCargo = async (quem, perms, h) => {
    const rid = m.id('cargo');
    await cargo(env, m.A, 'Cargo ' + SEGREDO, perms, rid);
    await darCargo(env, m.A, quem, rid, [h]);
    return rid;
  };
  m.comproprietario = (dono, outro, hs) => comproprietario(env, dono, outro, hs);
  m.deTeste = (quem, dono) => deTeste(env, quem, dono);
  /* um pedido de ajuda de quem, com o SEGREDO no assunto, em que a equipa
     pediu para ver a conta (KAN-528); autorizar: quem já autorizou */
  m.pedidoDeConta = async (quem, autorizar) => {
    const r = await bater(env, quem, 'POST', '/api/tickets', { subject: SEGREDO, body: SEGREDO });
    if (r.status !== 201 || !r.j || !r.j.id) throw new Error('pedido de ' + quem.name + ': ' + r.status + ' ' + r.texto);
    // a equipa só pede num pedido tomado e aceite (equipa-api.js:foraDeOrdem), com o motivo (KAN-527-7)
    await env.DB.prepare("UPDATE tickets SET assignee = 'm1', assignee_nome = 'Mestre', accepted_at = 1 WHERE id = ?").bind(r.j.id).run();
    if (!(await pedirAutorizacao(env, { userId: quem.id, pedidoId: r.j.id, quem: 'm1', nome: 'Mestre', motivo: 'Ver ' + SEGREDO }))) throw new Error('pedir a conta');
    if (autorizar) {
      const a = await bater(env, quem, 'POST', '/api/conta/autorizacao-equipa/' + r.j.id, { resposta: 'autorizar' });
      if (a.status !== 201) throw new Error('autorizar: ' + a.status + ' ' + a.texto);
    }
    return r.j.id;
  };
  m.bater = (quem, metodo, caminho, corpo, cab) => bater(env, quem, metodo, caminho, corpo, cab);
  return m;
}

/* Tudo o que A pode ter de seu, para as rotas da própria conta provarem que
   não lhe tocam: uma casa com um movimento e um anexo, um dado global, um
   cargo com um convite, a ligação de partilha, um grupo partilhado, um pedido
   de ajuda, a ligação do calendário, a autorização da equipa para ver a
   conta e uma conexão aceite com outra pessoa.
   Recebe: m — o cenário.
   Devolve: a promessa de nada. */
export async function semearA(m) {
  const { env, A } = m;
  const h = await m.casa();
  await m.movimento(h);
  await m.anexo(h);
  await dadoGlobal(env, A, 'profile', 'main', { id: A.id, name: SEGREDO, nif: '123456789' });
  await m.cargo(['tx.view'], h);
  await m.bater(A, 'POST', '/api/share-link');
  await m.bater(A, 'POST', '/api/shared-groups/' + m.id('grupo') + '/partilhar', { name: 'Grupo ' + SEGREDO, houseIds: [h] });
  await m.bater(A, 'POST', '/api/conta/calendario');
  await m.pedidoDeConta(A, true);
  const Z = await m.conta('Zé');
  await m.comproprietario(A, Z, [h]);
}

/* ================================= a matriz =================================
   Uma entrada por rota. Cada uma lê-se sozinha:
   · rota — o método e o caminho, com :nome nos pedaços que variam;
   · onde — as condições do código que a decidem (as chaves do leitor);
   · tipo — 'objeto' (um objeto de A: B é recusado e o objeto fica igual),
     'conta' (a rota só mexe na conta de quem pede: B usa-a na dele e nada
     de A muda), 'publica' (sem sessão), 'ficha' (quem tem o token é quem
     pode: sem ele, 404), 'partilhado' (do dev, partilhado por quem testa),
     'teste' (das contas de teste) ou 'equipa' (o back office);
   · objeto — o que é de A, ou porque não há;
   · criar(m, autor) — cria o objeto de A (autor: quem o escreve, A por
     omissão) e devolve {casa?, ator?, …}: casa é onde vive (para os cargos),
     ator quem faz o pedido que passa (A por omissão);
   · pedido(o, quem, m) — [método, caminho, corpo?, cabeçalhos?];
   · dono — o que recebe o ator (a prova de que a rota existe e serve);
   · estranho — o que recebe B; recusa(j) — quando o código é 200, o corpo
     que prova a recusa;
   · cargos — [[permissões, o que recebe, 'proprio'?]]: um colaborador de A
     com esse cargo na casa do objeto ('proprio': no objeto que ele próprio criou);
   · passa(j) — o corpo que prova que passou (o sync responde sempre 200);
     recusaCargo — por cargo, o corpo que prova a recusa, ou 'intacto';
   · comFicha — o que recebe B com o token verdadeiro (tipo 'ficha');
     semSessao — o pedido com o token vai sem sessão; falso(o) — o pedido
     com o token inventado, quando o token não é o o.token;
   · publico — o que dá a rota sem sessão e com a de B (tipo 'publica');
     tocaEmA — porque a rota pública mexe em A por desenho (null: não mexe);
     peloWorker — a rota vive no index.js, antes do handleApi;
   · antes(m) — o que se prepara antes de tudo (contas de teste, um terceiro);
     passeB — B com palavra-passe (PASSE_B), para as rotas que a pedem;
   · provar(m, assert) — a prova das rotas das contas de teste;
   · producao — o que dá a rota sem ENV_NAME (as do dev e das contas de teste);
   · porque — o que não é óbvio no esperado;
   · achado — quando a rota deixa passar quem não devia: o teste fica
     { todo: 'achado: …' } com o esperado certo, até o worker ser corrigido. */

/* O PUT de uma casa com outro nome.
   Recebe: o — o objeto ({casa, dono}).
   Devolve: o pedido. */
const casaPut = (o) => ['PUT', '/api/houses/' + o.casa, { data: { id: o.casa, name: 'Mudada', ownerIds: [o.dono] } }];
/* O corpo do PUT de um movimento numa casa.
   Recebe: o — o objeto ({casa}); id — o do movimento.
   Devolve: o corpo. */
const txDe = (o, id) => ({ data: { id, propertyId: o.casa, kind: 'expense', amount: 99, date: DIA } });

export const MATRIZ = [
  /* ------------------------------ casas e registos ------------------------------ */
  {
    rota: 'PUT /api/houses/:id',
    onde: ["rotas/casas.js › operacaoREST › seg[1] === 'houses' && seg.length === 3"],
    tipo: 'objeto', objeto: 'uma casa de A',
    criar: async (m) => ({ casa: await m.casa(), dono: m.A.id }),
    pedido: casaPut,
    dono: 200, estranho: 403,
    cargos: [['house.edit', 200], ['tx.add', 403]],
  },
  {
    rota: 'DELETE /api/houses/:id',
    onde: ["rotas/casas.js › operacaoREST › seg[1] === 'houses' && seg.length === 3"],
    tipo: 'objeto', objeto: 'uma casa de A',
    criar: async (m) => ({ casa: await m.casa() }),
    pedido: (o) => ['DELETE', '/api/houses/' + o.casa],
    dono: 200, estranho: 403,
    cargos: [['house.edit', 403]],
    porque: 'apagar a casa é só do dono: nenhum cargo o dá',
  },
  {
    rota: 'PUT /api/houses/:id/records/:kind/:rid',
    onde: ["rotas/casas.js › operacaoREST › seg[1] === 'houses' && seg[3] === 'records' && seg.length === 6"],
    tipo: 'objeto', objeto: 'um movimento de A numa casa de A',
    criar: async (m, autor) => { const h = await m.casa(); return { casa: h, r: await m.movimento(h, autor) }; },
    pedido: (o) => ['PUT', '/api/houses/' + o.casa + '/records/tx/' + o.r, txDe(o, o.r)],
    dono: 200, estranho: 403,
    cargos: [['tx.add', 200, 'proprio'], ['tx.add', 403], ['tx.view', 403]],
    porque: 'um colaborador com tx.add só edita os movimentos que ele próprio criou',
  },
  {
    rota: 'DELETE /api/houses/:id/records/:kind/:rid',
    onde: ["rotas/casas.js › operacaoREST › seg[1] === 'houses' && seg[3] === 'records' && seg.length === 6"],
    tipo: 'objeto', objeto: 'um movimento de A numa casa de A',
    criar: async (m, autor) => { const h = await m.casa(); return { casa: h, r: await m.movimento(h, autor) }; },
    pedido: (o) => ['DELETE', '/api/houses/' + o.casa + '/records/tx/' + o.r],
    dono: 200, estranho: 200, recusa: (j) => j && j.gone === true,
    cargos: [['tx.add', 200, 'proprio'], ['tx.add', 403], ['tx.view', 403]],
    porque: 'sem acesso à casa o apagar responde { ok, gone } sem tocar em nada (como a um registo que não existe)',
  },
  {
    rota: 'PUT /api/user-records/:kind/:id',
    onde: ["rotas/casas.js › operacaoREST › seg[1] === 'user-records' && seg.length === 4"],
    tipo: 'conta', objeto: 'nenhum: os dados globais são de quem pede (user_records da própria conta)',
    pedido: () => ['PUT', '/api/user-records/profile/main', { data: { id: 'main', name: 'Bruno' } }],
    estranho: 200,
  },
  {
    rota: 'DELETE /api/user-records/:kind/:id',
    onde: ["rotas/casas.js › operacaoREST › seg[1] === 'user-records' && seg.length === 4"],
    tipo: 'conta', objeto: 'nenhum: os dados globais são de quem pede',
    pedido: () => ['DELETE', '/api/user-records/profile/main'],
    estranho: 200,
  },
  {
    rota: 'DELETE /api/houses/:id/participacao',
    onde: ["rotas/casas.js › rotasCasas › seg[1] === 'houses' && seg.length === 4 && seg[3] === 'participacao' && method === 'DELETE'"],
    tipo: 'objeto', objeto: 'a participação numa casa de A',
    criar: async (m) => { const h = await m.casa(); const Z = await m.conta('Zé'); await m.comproprietario(m.A, Z, [h]); return { casa: h, ator: Z }; },
    pedido: (o) => ['DELETE', '/api/houses/' + o.casa + '/participacao'],
    dono: 200, estranho: 404,
    cargos: [['tx.view', 200]],
    porque: 'sair é de quem participa: o comproprietário e o colaborador saem; B leva o 404 de uma casa que não existe',
  },
  {
    rota: 'POST /api/houses/:id/proposal',
    onde: [
      "rotas/casas.js › rotasCasas › seg[1] === 'houses' && seg[3] === 'proposal' && method === 'POST'",
      "rotas/casas.js › rotasCasas › seg.length === 4",
    ],
    tipo: 'objeto', objeto: 'as quotas de uma casa de A',
    criar: async (m) => ({ casa: await m.casa(), dono: m.A.id }),
    pedido: (o, quem) => ['POST', '/api/houses/' + o.casa + '/proposal', { shares: { [quem.id]: 100 } }],
    dono: 201, estranho: 403,
    cargos: [['house.edit', 403]],
    porque: 'as quotas são só dos donos: nenhum cargo as propõe',
  },
  ...['accept', 'reject'].map((acao) => ({
    rota: 'POST /api/houses/:id/proposal/' + acao,
    onde: [
      "rotas/casas.js › rotasCasas › seg[1] === 'houses' && seg[3] === 'proposal' && method === 'POST'",
      "rotas/casas.js › rotasCasas › seg[4] === '" + acao + "' && seg.length === 5",
    ],
    tipo: 'objeto', objeto: 'uma proposta de quotas pendente numa casa de A (feita pelo comproprietário)',
    criar: async (m) => {
      const h = await m.casa();
      const Z = await m.conta('Zé');
      await m.comproprietario(m.A, Z, [h]);
      const p = await m.bater(Z, 'POST', '/api/houses/' + h + '/proposal', { shares: { [m.A.id]: 30, [Z.id]: 70 } });
      if (p.status !== 201) throw new Error('proposta: ' + p.texto);
      return { casa: h };
    },
    pedido: (o) => ['POST', '/api/houses/' + o.casa + '/proposal/' + acao],
    dono: 200, estranho: 403,
    cargos: [['house.edit', 403]],
  })),
  {
    rota: 'POST /api/sync',
    onde: ["rotas/sync.js › rotasSync › path === '/api/sync' && method === 'POST'", "rotas/estado.js › recusaPelaVersao › c.path !== '/api/sync' || c.method !== 'POST'"],
    tipo: 'objeto', objeto: 'uma casa de A, escrita por uma operação do sync',
    criar: async (m) => ({ casa: await m.casa(), dono: m.A.id }),
    pedido: (o) => ['POST', '/api/sync', { ops: [{ op: 'put', scope: 'house', houseId: o.casa, data: { id: o.casa, name: 'Mudada', ownerIds: [o.dono] } }] }],
    dono: 200, estranho: 200, recusa: (j) => j && j.results && j.results.every((r) => !r.ok && r.status === 403),
    passa: (j) => j && j.results && j.results.every((r) => r.ok),
    cargos: [['house.edit', 200], ['tx.add', 200]],
    recusaCargo: { 'tx.add': (j) => j && j.results && j.results.every((r) => !r.ok && r.status === 403) },
    porque: 'o sync responde 200 com um resultado por operação: a recusa é o 403 da operação',
  },
  {
    rota: 'GET /api/state',
    onde: ["rotas/estado.js › rotasEstado › path === '/api/state' && method === 'GET'"],
    tipo: 'conta', objeto: 'nenhum: o estado é o que a conta vê (e B não vê nada de A)',
    pedido: () => ['GET', '/api/state'],
    estranho: 200,
  },

  /* ------------------------------- transferências ------------------------------- */
  ...[['POST /api/transfers', ["rotas/casas.js › rotasTransferencias › seg.length === 2 && method === 'POST'"], '/api/transfers', 200, 404],
    ['POST /api/transfers/check', ["rotas/casas.js › rotasTransferencias › seg.length === 3 && method === 'POST' && seg[2] === 'check'"], '/api/transfers/check', 200, 404]]
    .map(([rota, onde, caminho, dono, estranho]) => ({
      rota, onde,
      tipo: 'objeto', objeto: 'uma casa de A com um comproprietário (a quem se passa o controlo)',
      criar: async (m) => { const h = await m.casa(); const Z = await m.conta('Zé'); await m.comproprietario(m.A, Z, [h]); return { casa: h, para: Z.id }; },
      pedido: (o) => ['POST', caminho, { houseIds: [o.casa], toUserId: o.para }],
      dono, estranho,
      cargos: [['house.edit', 403]],
      porque: 'só quem criou a casa a transfere: o colaborador que a vê leva 403, B o 404 de uma casa que não existe',
    })),
  ...[['DELETE /api/transfers/:lote', ["rotas/casas.js › rotasTransferencias › seg.length === 3 && method === 'DELETE'"], 'DELETE', '', false],
    ['POST /api/transfers/:lote/accept', ["rotas/casas.js › rotasTransferencias › seg.length === 4 && method === 'POST' && (seg[3] === 'accept' || seg[3] === 'reject')"], 'POST', '/accept', true],
    ['POST /api/transfers/:lote/reject', ["rotas/casas.js › rotasTransferencias › seg.length === 4 && method === 'POST' && (seg[3] === 'accept' || seg[3] === 'reject')", "rotas/casas.js › rotasTransferencias › seg[3] === 'reject'"], 'POST', '/reject', true]]
    .map(([rota, onde, metodo, fim, doOutro]) => ({
      rota, onde,
      tipo: 'objeto', objeto: 'o pedido de A para passar o controlo de uma casa ao comproprietário',
      criar: async (m) => {
        const h = await m.casa();
        const Z = await m.conta('Zé');
        await m.comproprietario(m.A, Z, [h]);
        const r = await m.bater(m.A, 'POST', '/api/transfers', { houseIds: [h], toUserId: Z.id });
        if (!r.j || !r.j.lote) throw new Error('transferência: ' + r.texto);
        return { casa: h, lote: r.j.lote, ator: doOutro ? Z : m.A };
      },
      pedido: (o) => [metodo, '/api/transfers/' + o.lote + fim],
      dono: 200, estranho: 404,
      cargos: [['house.edit', 404]],
      porque: doOutro ? 'responde quem recebe (e os comproprietários); quem pediu cancela' : 'só quem pediu cancela',
    })),

  /* ------------------------------ a foto de perfil ------------------------------ */
  {
    rota: 'GET /api/foto/:conta/:versao',
    onde: ["rotas/foto.js › rotasFoto › seg[1] === 'foto' && seg.length === 4 && method === 'GET'"],
    tipo: 'objeto', objeto: 'a foto de perfil de A',
    criar: async (m) => {
      const r = await m.bater(m.A, 'PUT', '/api/me/foto', PNG, { 'Content-Type': 'image/png' });
      if (!r.j || !r.j.versao) throw new Error('foto: ' + r.texto);
      return { casa: await m.casa(), conta: m.A.id, versao: r.j.versao };
    },
    pedido: (o) => ['GET', '/api/foto/' + o.conta + '/' + o.versao],
    dono: 200, estranho: 404,
    cargos: [['tx.view', 200]],
    porque: 'só quem tem partilha aceite com A a vê, seja qual for o cargo; a tabela das relações está em testes/foto-de-perfil.test.js',
  },
  {
    rota: 'PUT /api/me/foto',
    onde: ["rotas/foto.js › rotasFoto › path === '/api/me/foto' && (method === 'PUT' || method === 'DELETE')"],
    tipo: 'conta', objeto: 'nenhum: a foto é a de quem pede',
    pedido: () => ['PUT', '/api/me/foto', PNG, { 'Content-Type': 'image/png' }],
    estranho: 200,
  },
  {
    rota: 'DELETE /api/me/foto',
    onde: ["rotas/foto.js › rotasFoto › path === '/api/me/foto' && (method === 'PUT' || method === 'DELETE')", "rotas/foto.js › rotasFoto › method === 'DELETE'"],
    tipo: 'conta', objeto: 'nenhum: a foto é a de quem pede',
    pedido: () => ['DELETE', '/api/me/foto'],
    estranho: 200,
  },

  /* ---------------------------------- anexos ---------------------------------- */
  {
    rota: 'PUT /api/files/:id',
    onde: ["rotas/anexos.js › rotasAnexos › seg[1] === 'files' && seg.length === 3", "files.js › handleFiles › method === 'PUT'"],
    tipo: 'objeto', objeto: 'uma casa de A, onde o anexo entra (?casa=)',
    criar: async (m) => ({ casa: await m.casa(), f: m.id('novo') }),
    pedido: (o) => ['PUT', '/api/files/' + o.f + '?casa=' + o.casa, PDF, { 'X-Ficheiro-Tipo': 'application/pdf', 'X-Ficheiro-Nome': 'x.pdf' }],
    dono: 200, estranho: 403,
    cargos: [['file.add', 200], ['file.view', 403]],
  },
  {
    rota: 'PUT /api/files/:id (um anexo que já é de A)',
    onde: ["rotas/anexos.js › rotasAnexos › seg[1] === 'files' && seg.length === 3", "files.js › handleFiles › method === 'PUT'"],
    tipo: 'objeto', objeto: 'um anexo de A preso a um movimento de uma casa de A',
    criar: async (m, autor) => { const h = await m.casa(); if (autor && autor !== m.A) await m.darCargo(autor, ['file.add', 'tx.add'], h); return { casa: h, f: await m.anexo(h, autor) }; },
    pedido: (o) => ['PUT', '/api/files/' + o.f, PDF, { 'X-Ficheiro-Tipo': 'application/pdf', 'X-Ficheiro-Nome': 'trocado.pdf' }],
    dono: 200, estranho: 409,
    cargos: [['file.add tx.add', 409], ['file.view tx.view', 409]],
    porque: 'trocar o conteúdo é só de quem o carregou: qualquer outro leva o 409 de um id que já existe',
  },
  {
    rota: 'GET /api/files/:id',
    onde: ["rotas/anexos.js › rotasAnexos › seg[1] === 'files' && seg.length === 3", "files.js › handleFiles › method === 'GET'"],
    tipo: 'objeto', objeto: 'um anexo de A preso a um movimento de uma casa de A',
    criar: async (m) => { const h = await m.casa(); return { casa: h, f: await m.anexo(h) }; },
    pedido: (o) => ['GET', '/api/files/' + o.f],
    dono: 200, estranho: 404,
    cargos: [['file.view tx.view', 200], ['file.view', 404], ['tx.view', 404]],
    porque: 'um anexo de um movimento abre-se com file.view e tx.view; o 404 não confirma que existe',
  },
  {
    rota: 'DELETE /api/files/:id',
    onde: ["rotas/anexos.js › rotasAnexos › seg[1] === 'files' && seg.length === 3", "files.js › handleFiles › method === 'DELETE'"],
    tipo: 'objeto', objeto: 'um anexo de A preso a um movimento de uma casa de A',
    criar: async (m) => { const h = await m.casa(); return { casa: h, f: await m.anexo(h) }; },
    pedido: (o) => ['DELETE', '/api/files/' + o.f],
    dono: 200, estranho: 200,
    cargos: [['file.add tx.add', 200]],
    recusaCargo: { 'file.add tx.add': 'intacto' },
    porque: 'o DELETE do que não se pode apagar responde { ok } sem tocar em nada (files.js:handleFiles): a prova é a base e o R2 iguais',
  },
  {
    rota: 'GET /api/files/:id/miniatura',
    onde: ["rotas/anexos.js › rotasAnexos › seg[1] === 'files' && seg.length === 4 && seg[3] === 'miniatura'", "files.js › handleMiniatura › method === 'GET'"],
    tipo: 'objeto', objeto: 'a miniatura de uma foto de uma casa de A',
    criar: async (m) => { const h = await m.casa(); return { casa: h, f: await m.anexo(h, m.A, true) }; },
    pedido: (o) => ['GET', '/api/files/' + o.f + '/miniatura'],
    dono: 200, estranho: 404,
    cargos: [['file.view', 200], ['tx.view', 404]],
  },
  {
    rota: 'PUT /api/files/:id/miniatura',
    onde: ["rotas/anexos.js › rotasAnexos › seg[1] === 'files' && seg.length === 4 && seg[3] === 'miniatura'"],
    tipo: 'objeto', objeto: 'a miniatura de uma foto de uma casa de A',
    criar: async (m) => { const h = await m.casa(); return { casa: h, f: await m.anexo(h, m.A, true) }; },
    pedido: (o) => ['PUT', '/api/files/' + o.f + '/miniatura', PNG, { 'X-Ficheiro-Tipo': 'image/png' }],
    dono: 200, estranho: 404,
    cargos: [['file.add', 403], ['tx.view', 404]],
    porque: 'muda a miniatura só quem pode apagar a foto; o colaborador que a vê leva 403, quem não a vê 404',
  },
  {
    rota: 'POST /api/files/:id/prender',
    onde: ["rotas/anexos.js › rotasAnexos › seg[1] === 'files' && seg.length === 4 && seg[3] === 'prender' && method === 'POST'"],
    tipo: 'objeto', objeto: 'um anexo de A preso a um movimento de uma casa de A',
    criar: async (m) => { const h = await m.casa(); return { casa: h, f: await m.anexo(h) }; },
    pedido: (o) => ['POST', '/api/files/' + o.f + '/prender?casa=' + o.casa, undefined, { 'X-Ficheiro-Nome': 'renomeado.pdf' }],
    dono: 200, estranho: 404,
    cargos: [['file.add tx.add', 404]],
    porque: 'prender é só de quem carregou o anexo',
  },
];

/* ------------------------- colaboradores e partilha ------------------------- */
MATRIZ.push(
  {
    rota: 'GET /api/roles',
    onde: ["rotas/colaboradores.js › rotasColaboradores › path === '/api/roles' && method === 'GET'"],
    tipo: 'conta', objeto: 'nenhum: lista os cargos de quem pede',
    pedido: () => ['GET', '/api/roles'], estranho: 200,
  },
  ...['PUT', 'DELETE'].map((metodo) => ({
    rota: metodo + ' /api/roles/:id',
    onde: ["rotas/colaboradores.js › rotasColaboradores › seg[1] === 'roles' && seg.length === 3 && (method === 'PUT' || method === 'DELETE')"]
      .concat(metodo === 'PUT' ? ["rotas/colaboradores.js › rotasColaboradores › method === 'PUT'"] : []),
    tipo: 'objeto', objeto: 'um cargo de A',
    criar: async (m) => ({ rid: (await m.cargo(['tx.view'])).rid }),
    pedido: (o) => [metodo, '/api/roles/' + o.rid, metodo === 'PUT' ? { name: 'Outro', perms: ['tx.view', 'tx.add'] } : undefined],
    dono: 200, estranho: 404,
  })),
  {
    rota: 'GET /api/collab-invites',
    onde: ["rotas/colaboradores.js › rotasColaboradores › path === '/api/collab-invites' && method === 'GET'"],
    tipo: 'conta', objeto: 'nenhum: lista os convites de quem pede',
    pedido: () => ['GET', '/api/collab-invites'], estranho: 200,
  },
  {
    rota: 'POST /api/collab-invites',
    onde: ["rotas/colaboradores.js › rotasColaboradores › path === '/api/collab-invites' && method === 'POST'"],
    tipo: 'objeto', objeto: 'um cargo e uma casa de A (o convite leva os dois)',
    criar: async (m) => { const h = await m.casa(); return { casa: h, rid: (await m.cargo(['tx.view'])).rid }; },
    pedido: (o) => ['POST', '/api/collab-invites', { roleId: o.rid, houseIds: [o.casa] }],
    dono: 201, estranho: 404,
    cargos: [['house.edit', 404]],
    porque: 'convidar é do dono do cargo: quem não o tem leva o 404 do cargo',
  },
  {
    rota: 'DELETE /api/collab-invites/:id',
    onde: ["rotas/colaboradores.js › rotasColaboradores › seg[1] === 'collab-invites' && seg.length === 3 && method === 'DELETE'"],
    tipo: 'objeto', objeto: 'um convite por usar de A',
    criar: async (m) => { const h = await m.casa(); return { casa: h, inv: (await m.cargo(['tx.view'], h)).inv.id }; },
    pedido: (o) => ['DELETE', '/api/collab-invites/' + o.inv],
    dono: 200, estranho: 404,
  },
  {
    rota: 'GET /api/convite/:token',
    onde: ["rotas/colaboradores.js › rotasPreVisualizacao › seg[1] !== 'convite' && seg[1] !== 'ligar'", "rotas/colaboradores.js › rotasPreVisualizacao › seg[1] === 'convite'"],
    tipo: 'ficha', objeto: 'um convite de colaborador de A: quem tem o token vê o cargo e os nomes das casas',
    criar: async (m) => { const h = await m.casa(); return { casa: h, token: (await m.cargo(['tx.view'], h)).inv.token }; },
    pedido: (o) => ['GET', '/api/convite/' + o.token],
    semSessao: true, dono: 200, comFicha: 200, estranho: 404,
  },
  {
    rota: 'POST /api/convite/:token/aceitar',
    onde: ["rotas/colaboradores.js › rotasColaboradores › seg[1] === 'convite' && seg.length === 4 && seg[3] === 'aceitar' && method === 'POST'"],
    tipo: 'ficha', objeto: 'um convite de colaborador de A: quem tem o token entra com o cargo',
    criar: async (m) => { const h = await m.casa(); return { casa: h, token: (await m.cargo(['tx.view'], h)).inv.token }; },
    pedido: (o) => ['POST', '/api/convite/' + o.token + '/aceitar', {}],
    dono: 400, comFicha: 200, estranho: 404,
    porque: 'A não aceita o próprio convite (400)',
  },
  {
    rota: 'GET /api/collaborators',
    onde: ["rotas/colaboradores.js › rotasColaboradores › path === '/api/collaborators' && method === 'GET'"],
    tipo: 'conta', objeto: 'nenhum: lista os colaboradores de quem pede',
    pedido: () => ['GET', '/api/collaborators'], estranho: 200,
  },
  ...['PUT', 'DELETE'].map((metodo) => ({
    rota: metodo + ' /api/collaborators/:id',
    onde: ["rotas/colaboradores.js › rotasColaboradores › seg[1] === 'collaborators' && seg.length === 3 && (method === 'PUT' || method === 'DELETE')"]
      .concat(metodo === 'DELETE' ? ["rotas/colaboradores.js › rotasColaboradores › method === 'DELETE'"] : []),
    tipo: 'objeto', objeto: 'um colaborador de A (a linha que lhe dá o cargo)',
    criar: async (m) => {
      const h = await m.casa();
      const Z = await m.conta('Zé');
      await m.darCargo(Z, ['tx.view'], h);
      const row = await m.env.DB.prepare('SELECT id FROM collaborators WHERE owner_id = ? AND user_id = ?').bind(m.A.id, Z.id).first();
      return { casa: h, cid: row.id };
    },
    pedido: (o) => [metodo, '/api/collaborators/' + o.cid, metodo === 'PUT' ? { houseIds: [o.casa] } : undefined],
    dono: 200, estranho: 404,
    cargos: [['house.edit', 404]],
    porque: 'gere o colaborador o dono; o próprio só sai (DELETE); outro colaborador leva o 404',
  })),
  {
    rota: 'GET /api/share-link',
    onde: ["rotas/colaboradores.js › rotasColaboradores › path === '/api/share-link' && method === 'GET'"],
    tipo: 'conta', objeto: 'nenhum: a ligação de partilha de quem pede',
    pedido: () => ['GET', '/api/share-link'], estranho: 200,
  },
  {
    rota: 'POST /api/share-link',
    onde: ["rotas/colaboradores.js › rotasColaboradores › path === '/api/share-link' && method === 'POST'"],
    tipo: 'conta', objeto: 'nenhum: cria ou roda a ligação de quem pede',
    pedido: () => ['POST', '/api/share-link'], estranho: 201,
  },
  {
    rota: 'DELETE /api/share-link',
    onde: ["rotas/colaboradores.js › rotasColaboradores › path === '/api/share-link' && method === 'DELETE'"],
    tipo: 'conta', objeto: 'nenhum: revoga a ligação de quem pede',
    pedido: () => ['DELETE', '/api/share-link'], estranho: 200,
  },
  {
    rota: 'GET /api/ligar/:token',
    onde: ["rotas/colaboradores.js › rotasPreVisualizacao › seg[1] !== 'convite' && seg[1] !== 'ligar'"],
    tipo: 'ficha', objeto: 'a ligação de partilha de A: quem tem o token vê o nome de A',
    criar: async (m) => {
      const r = await m.bater(m.A, 'POST', '/api/share-link');
      return { token: new URL(r.j.url).searchParams.get('ligar') };
    },
    pedido: (o) => ['GET', '/api/ligar/' + o.token],
    semSessao: true, dono: 200, comFicha: 200, estranho: 404,
  },
  {
    rota: 'POST /api/ligar/:token/pedir',
    onde: ["rotas/colaboradores.js › rotasColaboradores › seg[1] === 'ligar' && seg.length === 4 && seg[3] === 'pedir' && method === 'POST'"],
    tipo: 'ficha', objeto: 'a ligação de partilha de A: quem tem o token pede para lhe partilhar uma casa sua',
    criar: async (m) => {
      const r = await m.bater(m.A, 'POST', '/api/share-link');
      return { token: new URL(r.j.url).searchParams.get('ligar'), casaB: await m.casa(m.B), casaA: await m.casa() };
    },
    pedido: (o, quem, m) => ['POST', '/api/ligar/' + o.token + '/pedir', { houseIds: [quem === m.A ? o.casaA : o.casaB] }],
    dono: 400, comFicha: 200, estranho: 404,
    porque: 'a ligação é de A: A não pede a si próprio (400)',
  },
  ...[['DELETE /api/share-requests/:id', 'DELETE', '', "rotas/colaboradores.js › rotasColaboradores › seg.length === 3 && method === 'DELETE'", false],
    ['POST /api/share-requests/:id/accept', 'POST', '/accept', "rotas/colaboradores.js › rotasColaboradores › seg.length === 4 && method === 'POST' && (seg[3] === 'accept' || seg[3] === 'reject')", true],
    ['POST /api/share-requests/:id/reject', 'POST', '/reject', "rotas/colaboradores.js › rotasColaboradores › seg[3] === 'reject'", true]]
    .map(([rota, metodo, fim, chave, recebido]) => ({
      rota,
      onde: ["rotas/colaboradores.js › rotasColaboradores › seg[1] === 'share-requests' && seg.length >= 3", chave]
        .concat(fim === '/reject' ? ["rotas/colaboradores.js › rotasColaboradores › seg.length === 4 && method === 'POST' && (seg[3] === 'accept' || seg[3] === 'reject')"] : []),
      tipo: 'objeto',
      objeto: recebido ? 'um pedido de partilha que chegou a A (pela ligação dele)' : 'um pedido de partilha que A fez (pela ligação de outra pessoa)',
      criar: async (m) => {
        const Z = await m.conta('Zé');
        const [dono, pede] = recebido ? [m.A, Z] : [Z, m.A];
        const l = await m.bater(dono, 'POST', '/api/share-link');
        const h = await m.casa(pede);
        const p = await m.bater(pede, 'POST', '/api/ligar/' + new URL(l.j.url).searchParams.get('ligar') + '/pedir', { houseIds: [h] });
        if (p.status !== 200) throw new Error('pedido: ' + p.texto);
        const row = await m.env.DB.prepare('SELECT id FROM share_requests WHERE from_user = ? AND to_user = ?').bind(pede.id, dono.id).first();
        return { pid: row.id };
      },
      pedido: (o) => [metodo, '/api/share-requests/' + o.pid + fim],
      dono: 200, estranho: 404,
    })),

  /* -------------------------------- conexões -------------------------------- */
  {
    rota: 'POST /api/connections',
    onde: ["rotas/conexoes.js › rotasConexoes › path === '/api/connections' && method === 'POST'"],
    tipo: 'conta', objeto: 'nenhum: um pedido de ligação de quem pede a uma terceira pessoa',
    pedido: (o, quem, m) => ['POST', '/api/connections', { peerId: m.terceiro.id }],
    antes: async (m) => { m.terceiro = await m.conta('Terceiro'); },
    estranho: 201,
  },
  ...[['POST /api/connections/:id/accept', 'POST', '/accept', "rotas/conexoes.js › rotasConexoes › seg[1] === 'connections' && seg.length === 4 && seg[3] === 'accept' && method === 'POST'", 'pending'],
    ['DELETE /api/connections/:id', 'DELETE', '', "rotas/conexoes.js › rotasConexoes › seg[1] === 'connections' && seg.length === 3 && method === 'DELETE'", 'accepted'],
    ['PUT /api/connections/:id/shares', 'PUT', '/shares', "rotas/conexoes.js › rotasConexoes › seg[1] === 'connections' && seg.length === 4 && seg[3] === 'shares' && method === 'PUT'", 'accepted']]
    .map(([rota, metodo, fim, chave, status]) => ({
      rota, onde: [chave],
      tipo: 'objeto', objeto: 'uma conexão entre A e outra pessoa (' + status + ')',
      criar: async (m) => {
        const Z = await m.conta('Zé');
        const cid = m.id('conn');
        await m.env.DB.prepare('INSERT INTO connections (id, requester_id, target_id, status, created_at) VALUES (?, ?, ?, ?, 1)').bind(cid, Z.id, m.A.id, status).run();
        return { cid, casa: await m.casa() };
      },
      pedido: (o) => [metodo, '/api/connections/' + o.cid + fim, metodo === 'PUT' ? { houseIds: [o.casa] } : undefined],
      dono: 200, estranho: 404,
    })),
);

/* --------------------------------- grupos --------------------------------- */

/* Um grupo partilhado de A com uma casa e uma ligação, e quem lá está.
   Recebe: m — o cenário; extra (opcional) — {membro: uma conta que entra e é
   aceite, pede: uma conta que só pede}.
   Devolve: a promessa de {g, casa, token}. */
async function grupoDeA(m, extra) {
  const e = extra || {};
  const g = m.id('grupo');
  const casaG = await m.casa();
  const r = await m.bater(m.A, 'POST', '/api/shared-groups/' + g + '/partilhar', { name: 'Grupo ' + SEGREDO, houseIds: [casaG] });
  if (r.status !== 201) throw new Error('grupo: ' + r.texto);
  const token = new URL(r.j.url).searchParams.get('grupo');
  for (const quem of [e.membro, e.pede].filter(Boolean)) {
    const p = await m.bater(quem, 'POST', '/api/grupo/' + token + '/entrar');
    if (p.status !== 201) throw new Error('entrar: ' + p.texto);
  }
  if (e.membro) {
    const a = await m.bater(m.A, 'POST', '/api/shared-groups/' + g + '/requests/' + e.membro.id + '/accept');
    if (a.status !== 200) throw new Error('aceitar: ' + a.texto);
  }
  return { g, casa: casaG, token };
}

MATRIZ.push(
  {
    rota: 'GET /api/grupo/:token',
    onde: ["rotas/grupos.js › rotasPreVisualizacaoGrupo › method !== 'GET' || seg.length !== 3 || seg[1] !== 'grupo'"],
    tipo: 'ficha', objeto: 'a ligação de um grupo de A: quem tem o token vê o nome do grupo e das casas',
    criar: (m) => grupoDeA(m),
    pedido: (o) => ['GET', '/api/grupo/' + o.token],
    semSessao: true, dono: 200, comFicha: 200, estranho: 404,
  },
  {
    rota: 'POST /api/grupo/:token/entrar',
    onde: ["rotas/grupos.js › rotasGrupos › seg[1] === 'grupo'", "rotas/grupos.js › rotasGrupos › seg.length !== 4 || seg[3] !== 'entrar' || method !== 'POST'"],
    tipo: 'ficha', objeto: 'a ligação de um grupo de A: quem tem o token pede para entrar',
    criar: (m) => grupoDeA(m),
    pedido: (o) => ['POST', '/api/grupo/' + o.token + '/entrar'],
    dono: 400, comFicha: 201, estranho: 404,
    porque: 'o grupo é de A: A não pede para entrar (400)',
  },
  {
    rota: 'PUT /api/shared-groups/:id',
    onde: ["rotas/grupos.js › rotasGrupos › seg.length === 3 && method === 'PUT'"],
    tipo: 'objeto', objeto: 'um grupo partilhado de A',
    criar: (m) => grupoDeA(m),
    pedido: (o) => ['PUT', '/api/shared-groups/' + o.g, { name: 'Outro nome' }],
    dono: 200, estranho: 404,
  },
  {
    rota: 'DELETE /api/shared-groups/:id',
    onde: ["rotas/grupos.js › rotasGrupos › seg.length === 3 && method === 'DELETE'"],
    tipo: 'objeto', objeto: 'um grupo partilhado de A',
    criar: (m) => grupoDeA(m),
    pedido: (o) => ['DELETE', '/api/shared-groups/' + o.g],
    dono: 200, estranho: 404,
  },
  {
    rota: 'POST /api/shared-groups/:id/partilhar',
    onde: ["rotas/grupos.js › rotasGrupos › seg.length === 4 && seg[3] === 'partilhar' && method === 'POST'"],
    tipo: 'objeto', objeto: 'um grupo partilhado de A (o id já existe)',
    criar: async (m, autor) => {
      const o = await grupoDeA(m);
      return Object.assign(o, { novo: m.id('grupo'), outra: await m.casa(autor || m.A) });
    },
    pedido: (o, quem, m) => ['POST', '/api/shared-groups/' + (quem === m.A ? o.novo : o.g) + '/partilhar', { name: 'Meu', houseIds: [quem === m.A ? o.outra : o.casa] }],
    dono: 201, estranho: 404,
    porque: 'A partilha um grupo novo (201); o id de um grupo de A dá 404 a B',
  },
  {
    rota: 'POST /api/shared-groups/:id/privado',
    onde: ["rotas/grupos.js › rotasGrupos › seg.length === 4 && seg[3] === 'privado' && method === 'POST'"],
    tipo: 'objeto', objeto: 'um grupo partilhado de A, só com A',
    criar: (m) => grupoDeA(m),
    pedido: (o) => ['POST', '/api/shared-groups/' + o.g + '/privado'],
    dono: 200, estranho: 404,
  },
  {
    rota: 'DELETE /api/shared-groups/:id/requests/:uid',
    onde: ["rotas/grupos.js › rotasGrupos › seg.length === 5 && seg[3] === 'requests' && method === 'DELETE'"],
    tipo: 'objeto', objeto: 'o pedido de A para entrar no grupo de outra pessoa',
    criar: async (m) => {
      const Z = await m.conta('Zé');
      const g = m.id('grupo');
      const r = await m.bater(Z, 'POST', '/api/shared-groups/' + g + '/partilhar', { name: 'Grupo do Zé', houseIds: [await m.casa(Z)] });
      const token = new URL(r.j.url).searchParams.get('grupo');
      const p = await m.bater(m.A, 'POST', '/api/grupo/' + token + '/entrar');
      if (p.status !== 201) throw new Error('entrar: ' + p.texto);
      return { g, uid: m.A.id };
    },
    pedido: (o) => ['DELETE', '/api/shared-groups/' + o.g + '/requests/' + o.uid],
    dono: 200, estranho: 403,
    porque: 'só quem pediu cancela: o id de A no caminho dá 403 a B',
  },
  ...['accept', 'reject'].map((acao) => ({
    rota: 'POST /api/shared-groups/:id/requests/:uid/' + acao,
    onde: ["rotas/grupos.js › rotasGrupos › seg.length === 6 && seg[3] === 'requests' && method === 'POST' && (seg[5] === 'accept' || seg[5] === 'reject')"]
      .concat(acao === 'reject' ? ["rotas/grupos.js › rotasGrupos › seg[5] === 'reject'"] : []),
    tipo: 'objeto', objeto: 'um pedido para entrar num grupo de A',
    criar: async (m) => { const Z = await m.conta('Zé'); return Object.assign(await grupoDeA(m, { pede: Z }), { uid: Z.id }); },
    pedido: (o) => ['POST', '/api/shared-groups/' + o.g + '/requests/' + o.uid + '/' + acao],
    dono: 200, estranho: 404,
  })),
  ...['POST', 'DELETE'].map((metodo) => ({
    rota: metodo + ' /api/shared-groups/:id/link',
    onde: ["rotas/grupos.js › rotasGrupos › seg.length === 4 && seg[3] === 'link' && method === '" + metodo + "'"],
    tipo: 'objeto', objeto: 'a ligação de um grupo de A',
    criar: (m) => grupoDeA(m),
    pedido: (o) => [metodo, '/api/shared-groups/' + o.g + '/link'],
    dono: 200, estranho: 404,
  })),
  {
    rota: 'PUT /api/shared-groups/:id/houses',
    onde: ["rotas/grupos.js › rotasGrupos › seg.length === 4 && seg[3] === 'houses' && method === 'PUT'"],
    tipo: 'objeto', objeto: 'as casas de um grupo de A',
    criar: async (m) => Object.assign(await grupoDeA(m), { outra: await m.casa() }),
    pedido: (o) => ['PUT', '/api/shared-groups/' + o.g + '/houses', { houseIds: [o.casa, o.outra] }],
    dono: 200, estranho: 404,
  },
  {
    rota: 'DELETE /api/shared-groups/:id/houses/:hid',
    onde: ["rotas/grupos.js › rotasGrupos › seg.length === 5 && seg[3] === 'houses' && method === 'DELETE'"],
    tipo: 'objeto', objeto: 'uma casa num grupo de A',
    criar: (m) => grupoDeA(m),
    pedido: (o) => ['DELETE', '/api/shared-groups/' + o.g + '/houses/' + o.casa],
    dono: 200, estranho: 404,
  },
  {
    rota: 'DELETE /api/shared-groups/:id/members/:uid',
    onde: ["rotas/grupos.js › rotasGrupos › seg.length === 5 && seg[3] === 'members' && method === 'DELETE'"],
    tipo: 'objeto', objeto: 'um membro de um grupo de A',
    criar: async (m) => { const Z = await m.conta('Zé'); return Object.assign(await grupoDeA(m, { membro: Z }), { uid: Z.id }); },
    pedido: (o) => ['DELETE', '/api/shared-groups/' + o.g + '/members/' + o.uid],
    dono: 200, estranho: 404,
  },
);

/* ------------------------------ a própria conta ------------------------------ */

// a palavra-passe de B nas rotas que a pedem (forte o bastante para o weakPassword)
export const PASSE_B = 'Passe-de-B-2026!';

MATRIZ.push(
  ...[
    ['GET /api/me', "path === '/api/me' && method === 'GET'", ['GET', '/api/me'], 200],
    ['POST /api/me/confirmar/reenviar', "path === '/api/me/confirmar/reenviar' && method === 'POST'", ['POST', '/api/me/confirmar/reenviar'], 200],
    ['POST /api/me/terms', "path === '/api/me/terms' && method === 'POST'", ['POST', '/api/me/terms', { accept: true }], 200],
    ['GET /api/conta/avisos', "path === '/api/conta/avisos' && method === 'GET'", ['GET', '/api/conta/avisos'], 200],
    ['POST /api/conta/avisos', "path === '/api/conta/avisos' && method === 'POST'", ['POST', '/api/conta/avisos', { email: false }], 200],
    ['GET /api/conta/novidades', "path === '/api/conta/novidades' && method === 'GET'", ['GET', '/api/conta/novidades'], 200],
    ['POST /api/conta/novidades', "path === '/api/conta/novidades' && method === 'POST'", ['POST', '/api/conta/novidades', { ligado: false }], 200],
    ['POST /api/me/password', "path === '/api/me/password' && method === 'POST'", ['POST', '/api/me/password', { current: PASSE_B, next: 'Outra-Passe-2026!' }], 200, true],
    ['DELETE /api/me/sessions', "path === '/api/me/sessions' && method === 'DELETE'", ['DELETE', '/api/me/sessions'], 200],
    ['DELETE /api/me', "path === '/api/me' && method === 'DELETE'", ['DELETE', '/api/me', { confirm: 'APAGAR', password: PASSE_B }], 200, true],
  ].map(([rota, cond, pedido, estranho, passeB]) => ({
    rota, onde: ['rotas/conta.js › rotasConta › ' + cond],
    tipo: 'conta', objeto: 'nenhum: a rota é da conta de quem pede (a sessão diz qual)',
    pedido: () => pedido, estranho, passeB: !!passeB,
  })),
  {
    rota: 'POST /api/tickets',
    onde: ["rotas/tickets.js › rotasTickets › path === '/api/tickets' && method === 'POST'"],
    tipo: 'conta', objeto: 'nenhum: o pedido de ajuda fica na conta de quem o escreve',
    pedido: () => ['POST', '/api/tickets', { subject: 'Ajuda', body: 'Preciso de ajuda.' }], estranho: 201,
  },
  {
    rota: 'GET /api/tickets',
    onde: ["rotas/tickets.js › rotasTickets › path === '/api/tickets' && method === 'GET'"],
    tipo: 'conta', objeto: 'nenhum: lista os pedidos de quem pede (os de A não vêm)',
    pedido: () => ['GET', '/api/tickets'], estranho: 200,
  },
  {
    rota: 'POST /api/tickets/:pedido/mensagens',
    onde: ["rotas/tickets.js › rotasTickets › seg[1] === 'tickets' && seg.length === 4 && seg[3] === 'mensagens' && method === 'POST'"],
    tipo: 'objeto', objeto: 'um pedido de ajuda de A, e a conversa dele',
    criar: async (m) => ({ pedido: await m.pedidoDeConta(m.A, false) }),
    pedido: (o) => ['POST', '/api/tickets/' + o.pedido + '/mensagens', { texto: 'Ainda acontece.' }],
    dono: 201, estranho: 404,
    porque: 'só quem escreveu o pedido o continua: o pedido de outra conta não se encontra',
  },
  {
    rota: 'POST /api/tickets/dados',
    onde: ["rotas/tickets.js › rotasTickets › path === '/api/tickets/dados' && method === 'POST'"],
    tipo: 'conta', objeto: 'nenhum: o pedido sobre os dados fica na conta de quem o faz',
    pedido: () => ['POST', '/api/tickets/dados', { direito: 'copia' }], estranho: 201,
  },
  {
    rota: 'GET /api/tickets/copias/:copia',
    onde: ["rotas/tickets.js › rotasTickets › seg[1] === 'tickets' && seg.length === 4 && seg[2] === 'copias' && method === 'GET'"],
    tipo: 'objeto', objeto: 'a cópia dos dados de A, que a equipa lhe enviou',
    criar: async (m) => {
      const pedido = await m.pedidoDeConta(m.A, false);
      return { copia: (await guardarCopia(m.env, m.A, pedido, Date.now(), rotasEstado)).id };
    },
    pedido: (o) => ['GET', '/api/tickets/copias/' + o.copia],
    dono: 200, estranho: 404,
    porque: 'só a dona da conta a descarrega; a equipa faz a cópia e não a abre',
  },
  {
    rota: 'PUT /api/tickets/capturas',
    onde: ["rotas/tickets.js › rotasTickets › path === '/api/tickets/capturas' && method === 'PUT'"],
    tipo: 'conta', objeto: 'nenhum: a captura nasce da conta que pede',
    pedido: () => ['PUT', '/api/tickets/capturas', PNG, { 'Content-Type': 'image/png' }], estranho: 201,
  },
  ...['GET', 'DELETE'].map((metodo) => ({
    rota: metodo + ' /api/tickets/capturas/:captura',
    onde: ["rotas/tickets.js › rotasTickets › seg[1] === 'tickets' && seg.length === 4 && seg[2] === 'capturas' && method === '" + metodo + "'"],
    tipo: 'objeto', objeto: 'uma captura de ecrã de A, ainda por enviar',
    criar: async (m) => {
      const r = await m.bater(m.A, 'PUT', '/api/tickets/capturas', PNG, { 'Content-Type': 'image/png' });
      if (!r.j || !r.j.id) throw new Error('captura: ' + r.texto);
      return { captura: r.j.id };
    },
    pedido: (o) => [metodo, '/api/tickets/capturas/' + o.captura],
    dono: 200, estranho: 404,
    porque: 'só quem enviou a captura a abre ou a remove; a equipa abre-a dentro do pedido, no back office',
  })),
  {
    rota: 'GET /api/conta/autorizacao-equipa',
    onde: ["rotas/autorizacao.js › rotasAutorizacao › method === 'GET' && !pedidoId"],
    tipo: 'conta', objeto: 'nenhum: o estado da autorização da equipa em cada pedido e as vistas de quem pede (os de A não se leem)',
    pedido: () => ['GET', '/api/conta/autorizacao-equipa'], estranho: 200,
  },
  ...[['POST', 410], ['DELETE', 410]].map(([metodo, estranho]) => ({
    rota: metodo + ' /api/conta/autorizacao-equipa',
    onde: ["rotas/autorizacao.js › rotasAutorizacao › method !== 'GET' && !pedidoId"],
    tipo: 'conta', objeto: 'nenhum: a autorização geral acabou (KAN-528), e a rota responde 410 a toda a gente',
    pedido: () => [metodo, '/api/conta/autorizacao-equipa', metodo === 'POST' ? { prazo: '24h' } : undefined],
    estranho,
  })),
  {
    rota: 'POST /api/conta/autorizacao-equipa/:pedido',
    onde: ["rotas/autorizacao.js › rotasAutorizacao › method === 'POST'"],
    tipo: 'objeto', objeto: 'o pedido da equipa para ver a conta de A, num pedido de ajuda de A, à espera da resposta dela',
    criar: async (m) => ({ pedido: await m.pedidoDeConta(m.A, false) }),
    pedido: (o) => ['POST', '/api/conta/autorizacao-equipa/' + o.pedido, { resposta: 'autorizar' }],
    dono: 201, estranho: 404,
    porque: 'só a pessoa do pedido responde: o pedido de outra conta não se encontra',
  },
  {
    rota: 'DELETE /api/conta/autorizacao-equipa/:pedido',
    onde: ["rotas/autorizacao.js › rotasAutorizacao › method === 'DELETE'"],
    tipo: 'objeto', objeto: 'a autorização em vigor que A deu à equipa num pedido de ajuda dela',
    criar: async (m) => ({ pedido: await m.pedidoDeConta(m.A, true) }),
    pedido: (o) => ['DELETE', '/api/conta/autorizacao-equipa/' + o.pedido],
    dono: 200, estranho: 404,
    porque: 'só a pessoa do pedido remove: a autorização de outra conta não se encontra',
  },
  // as notificações no telemóvel (rotas/push.js, KAN-527-6): o aparelho é de quem tem a sessão nele
  ...[
    ['POST', { fid: 'cMatrizB0123456789abcd', ambiente: 'dev', plataforma: 'android' }],
    ['DELETE', { fid: 'cMatrizB0123456789abcd' }],
  ].map(([metodo, corpo]) => ({
    rota: metodo + ' /api/push/aparelho',
    onde: ["rotas/push.js › rotasPush › path !== CAMINHO || (method !== 'POST' && method !== 'DELETE')"]
      .concat(metodo === 'DELETE' ? ["rotas/push.js › rotasPush › method === 'DELETE'"] : []),
    tipo: 'conta', objeto: 'nenhum: o aparelho das notificações de quem pede (o FID de outra conta só sai com a sessão dela)',
    pedido: () => [metodo, '/api/push/aparelho', corpo], estranho: 200,
  })),
  {
    rota: 'POST /api/rasto',
    onde: ["rotas/rasto.js › rotasRasto › path === '/api/rasto' && method === 'POST'"],
    tipo: 'conta', objeto: 'nenhum: os passos do rasto de quem pede',
    pedido: () => ['POST', '/api/rasto', { passos: [] }], estranho: 204,
  },
  {
    rota: 'GET /api/rasto/escolha',
    onde: ["rotas/rasto.js › rotasRasto › path === '/api/rasto/escolha' && method === 'GET'"],
    tipo: 'conta', objeto: 'nenhum: a escolha do rasto de quem pede',
    pedido: () => ['GET', '/api/rasto/escolha'], estranho: 200,
  },
  {
    rota: 'POST /api/rasto/escolha',
    onde: ["rotas/rasto.js › rotasRasto › path === '/api/rasto/escolha' && method === 'POST'"],
    tipo: 'conta', objeto: 'nenhum: a escolha do rasto de quem pede',
    pedido: () => ['POST', '/api/rasto/escolha', { escolha: 'nao' }], estranho: 200,
  },
  {
    rota: 'POST /api/creditos/fine',
    onde: ["rotas/fine.js › rotasFine › c.path !== CAMINHO", "rotas/fine.js › rotasFine › method !== 'POST'"],
    tipo: 'conta', objeto: 'nenhum: lê o PDF que vem no pedido e não guarda nada',
    pedido: () => ['POST', '/api/creditos/fine', PDF, { 'Content-Type': 'application/pdf' }], estranho: 503,
    porque: 'com um Workers AI falso que falha, a leitura responde 503 (indisponível)',
  },
  ...[['GET', 200], ['POST', 200], ['PUT', 200], ['DELETE', 200]].map(([metodo, estranho]) => ({
    rota: metodo + ' /api/conta/calendario',
    onde: ["rotas/calendario.js › rotasCalendario › method === '" + metodo + "'"],
    tipo: 'conta', objeto: 'nenhum: a ligação do calendário de quem pede',
    antes: metodo === 'PUT' ? async (m) => { await m.bater(m.B, 'POST', '/api/conta/calendario'); } : undefined,
    pedido: () => [metodo, '/api/conta/calendario', metodo === 'PUT' ? { leva: ['tarefas'] } : undefined],
    estranho,
  })),
  {
    rota: 'GET /api/calendario/:segredo/tarefas.ics',
    onde: ['rotas/calendario.js › rotasCalendarioPublico › CAMINHO_RE.exec(path)'],
    tipo: 'ficha', objeto: 'a ligação do calendário de A: quem tem o segredo lê as tarefas',
    criar: async (m) => {
      const r = await m.bater(m.A, 'POST', '/api/conta/calendario');
      return { caminho: new URL(r.j.endereco).pathname };
    },
    pedido: (o) => ['GET', o.caminho],
    semSessao: true, dono: 200, comFicha: 200, estranho: 404,
    falso: (o) => ['GET', o.caminho.replace(/[a-f0-9]{64}/, 'a'.repeat(64))],
  },
);

/* --------------------------- públicas (sem sessão) --------------------------- */
MATRIZ.push(
  {
    rota: 'POST /api/auth/register',
    onde: ["rotas/auth.js › rotasAuth › path === '/api/auth/register' && method === 'POST'"],
    tipo: 'publica', objeto: 'nenhum: cria uma conta nova, com um email que ninguém tem',
    pedido: (o, quem, m) => ['POST', '/api/auth/register', { email: m.id('nova') + '@x.pt', password: 'Uma-Passe-2026!', name: 'Nova', terms: TERMS_VERSION }],
    publico: 201, tocaEmA: null,
  },
  {
    rota: 'POST /api/auth/login',
    onde: ["rotas/auth.js › rotasAuth › path === '/api/auth/login' && method === 'POST'"],
    tipo: 'publica', objeto: 'nenhum: entrar com o email de A e a palavra-passe errada não entra nem muda A',
    antes: async (m) => { m.A = await m.conta('Ana ' + SEGREDO, { pass: PASSE_B }); },
    pedido: (o, quem, m) => ['POST', '/api/auth/login', { email: m.A.email, password: 'Errada-2026!' }],
    publico: 401, tocaEmA: null,
  },
  ...[
    ['POST /api/auth/repor', ['POST', '/api/auth/repor', { email: '@A' }], 200, 'repor a palavra-passe de A é pedir o email para A: o pedido fica na conta dele'],
    ['POST /api/auth/repor/confirmar', ['POST', '/api/auth/repor/confirmar', { token: 'f'.repeat(64), password: 'Uma-Passe-2026!' }], 400],
    ['POST /api/auth/confirmar', ['POST', '/api/auth/confirmar', { token: 'f'.repeat(64) }], 400],
    ['POST /api/auth/nao-fui-eu', ['POST', '/api/auth/nao-fui-eu', { t: 'f'.repeat(64) }], 410],
    ['POST /api/auth/nao-fui-eu/apagar', ['POST', '/api/auth/nao-fui-eu/apagar', { t: 'f'.repeat(64) }], 410],
    ['GET /api/auth/config', ['GET', '/api/auth/config'], 200],
    ['POST /api/auth/google', ['POST', '/api/auth/google', { credential: 'x' }], 400],
    ['POST /api/auth/google/app', ['POST', '/api/auth/google/app', {}], 400],
    ['POST /api/auth/google/app/trocar', ['POST', '/api/auth/google/app/trocar', {}], 400, null, 'path === ROTA_TROCAR && method === \'POST\''],
    ['POST /api/auth/logout', ['POST', '/api/auth/logout'], 200],
  ].map(([rota, pedido, publico, tocaEmA, cond]) => ({
    rota,
    onde: ['rotas/auth.js › rotasAuth › ' + (cond || "path === '" + rota.split(' ')[1] + "' && method === '" + rota.split(' ')[0] + "'")],
    tipo: 'publica', objeto: 'nenhum: a rota é antes da sessão (entrar, registar, repor)',
    pedido: (o, quem, m) => pedido.map((x) => (x && x.email === '@A' ? Object.assign({}, x, { email: m.A.email }) : x)),
    publico, tocaEmA: tocaEmA || null,
  })),
  {
    rota: 'POST /api/reports',
    onde: ["rotas/relatos.js › rotasRelatos › path !== '/api/reports' || method !== 'POST'"],
    tipo: 'publica', objeto: 'nenhum: um relato de erro da app, que não lê nada de ninguém',
    pedido: () => ['POST', '/api/reports', { message: 'erro de teste', stack: '' }],
    publico: 200, tocaEmA: null,
  },
  {
    rota: 'GET /api/incidente',
    onde: ["index.js › fetch › url.pathname === '/api/incidente'", "rotas/incidente.js › rotaIncidente › path !== '/api/incidente' || method !== 'GET'"],
    tipo: 'publica', objeto: 'nenhum: o aviso de incidente que a equipa ligou, igual para toda a gente (testes/incidente.test.js)',
    pedido: () => ['GET', '/api/incidente'],
    publico: 200, tocaEmA: null, peloWorker: true,
  },
  {
    rota: 'POST /api/discord',
    onde: ["index.js › fetch › url.pathname === '/api/discord' && request.method === 'POST'"],
    tipo: 'publica', objeto: 'nenhum: as interações do bot, autenticadas pela assinatura do Discord e não pela sessão',
    pedido: () => ['POST', '/api/discord', { type: 1 }],
    publico: 401, tocaEmA: null, peloWorker: true,
  },
  {
    rota: 'POST /api/leitura/sair',
    onde: ["index.js › fetch › url.pathname === '/leitura/entrar' || (url.pathname === '/api/leitura/sair' && request.method === 'POST')"],
    tipo: 'publica', objeto: 'nenhum: o «Sair» da vista só de leitura da equipa só fecha a vista do cookie de leitura (__Host-gi_leitura), que nenhuma sessão da app traz; sem ele não faz nada (testes/leitura-equipa.test.js)',
    pedido: () => ['POST', '/api/leitura/sair'],
    publico: 200, tocaEmA: null, peloWorker: true,
  },
);

/* ---------------------------- as contas de teste ---------------------------- */

/* Três contas de teste: duas do mesmo dev (d1) e uma de outro (d2).
   Recebe: m — o cenário.
   Devolve: a promessa de {T1, T1b, T2}. */
async function contasDeTeste(m) {
  const d1 = m.dev(), d2 = m.dev();
  const T1 = await m.deTeste(await m.conta('T1'), d1);
  const T1b = await m.deTeste(await m.conta('T1b'), d1);
  const T2 = await m.deTeste(await m.conta('T2 ' + SEGREDO), d2);
  return { T1, T1b, T2, d1 };
}

MATRIZ.push(
  {
    rota: 'GET /api/teste/contas',
    onde: ["teste.js › rotasContasDeTeste › path === '/api/teste/contas' && method === 'GET'"],
    tipo: 'teste', objeto: 'as contas de teste de um dev: cada dev vê só as suas',
    pedido: () => ['GET', '/api/teste/contas'],
    producao: 404,
    provar: async (m, assert) => {
      const { T1, T1b, T2 } = await contasDeTeste(m);
      const r = await m.bater(T1, 'GET', '/api/teste/contas');
      assert.equal(r.status, 200);
      assert.deepEqual(r.j.contas.map((c) => c.id).sort(), [T1.id, T1b.id].sort(), 'só as do mesmo dev');
      assert.ok(!r.texto.includes(T2.id), 'a conta de outro dev não aparece');
      assert.equal((await m.bater(m.B, 'GET', '/api/teste/contas')).status, 403, 'uma conta normal leva 403');
    },
  },
  {
    rota: 'POST /api/teste/trocar',
    onde: ["teste.js › rotasContasDeTeste › path === '/api/teste/trocar' && method === 'POST'"],
    tipo: 'teste', objeto: 'uma conta de teste de outro dev',
    pedido: () => ['POST', '/api/teste/trocar', { para: 'x' }],
    producao: 404,
    provar: async (m, assert) => {
      const { T1, T1b, T2 } = await contasDeTeste(m);
      const antes = await retrato(m.env);
      const r = await m.bater(T1, 'POST', '/api/teste/trocar', { para: T2.id });
      assert.equal(r.status, 404, 'para a conta de outro dev: ' + r.texto);
      assert.ok(!r.texto.includes(SEGREDO));
      assert.equal((await m.bater(m.B, 'POST', '/api/teste/trocar', { para: T1.id })).status, 403, 'uma conta normal leva 403');
      assert.deepEqual(await retrato(m.env), antes, 'as recusas não deixam rasto');
      assert.equal((await m.bater(T1, 'POST', '/api/teste/trocar', { para: T1b.id })).status, 200, 'para uma do mesmo dev passa');
    },
  },
  {
    rota: 'POST /api/teste/nova',
    onde: ["teste.js › rotasContasDeTeste › path === '/api/teste/nova' && method === 'POST'"],
    tipo: 'teste', objeto: 'nenhum: cria uma conta de teste do mesmo dev',
    pedido: () => ['POST', '/api/teste/nova'],
    producao: 404,
    provar: async (m, assert) => {
      const { T1, d1 } = await contasDeTeste(m);
      const antes = await retrato(m.env);
      assert.equal((await m.bater(m.B, 'POST', '/api/teste/nova')).status, 403, 'uma conta normal leva 403');
      assert.deepEqual(await retrato(m.env), antes, 'a recusa não deixa rasto');
      const r = await m.bater(T1, 'POST', '/api/teste/nova');
      assert.equal(r.status, 200, r.texto);
      const nova = await m.env.DB.prepare('SELECT test_owner FROM users WHERE id = ?').bind(r.j.id).first();
      assert.equal(nova.test_owner, d1, 'a nova é do mesmo dev');
    },
  },
);

/* --------------------------- os modelos do Lab (dev) --------------------------- */

/* Um modelo gravado por A (uma conta de teste do dev 111) a partir dos dados dele.
   Recebe: m — o cenário; removido (opcional) — true para o deixar removido.
   Devolve: a promessa de {mid}. */
async function modeloDeA(m, removido) {
  await m.casa();
  const r = await m.bater(m.A, 'POST', '/api/modelos', { nome: 'Modelo ' + SEGREDO });
  if (r.status !== 201 && r.status !== 200) throw new Error('modelo: ' + r.texto);
  const mid = r.j.modelo.id;
  if (removido) await m.bater(m.A, 'DELETE', '/api/modelos/' + mid);
  return { mid };
}

/* A e B passam a contas de teste de dois devs: os modelos são de cada dev.
   Recebe: m — o cenário.
   Devolve: a promessa de nada (m.A e m.B mudam). */
const doisDevs = async (m) => { m.A = await m.deTeste(m.A, m.dev()); m.B = await m.deTeste(m.B, m.dev()); };

MATRIZ.push(
  {
    rota: 'GET /api/modelos',
    onde: ["rotas/modelos.js › tratar › seg.length === 2", "rotas/modelos.js › tratar › method === 'GET'"],
    tipo: 'conta', objeto: 'nenhum: lista os modelos do dev de quem pede (os de A não vêm)',
    antes: async (m) => { await doisDevs(m); await modeloDeA(m); },
    pedido: () => ['GET', '/api/modelos'], estranho: 200, producao: 404,
  },
  {
    rota: 'POST /api/modelos',
    onde: ["rotas/modelos.js › tratar › seg.length === 2", "rotas/modelos.js › tratar › method === 'POST'"],
    tipo: 'conta', objeto: 'nenhum: grava os dados de quem pede como modelo do dev dele',
    antes: doisDevs,
    pedido: () => ['POST', '/api/modelos', { nome: 'Meu' }], estranho: 201, producao: 404,
  },
  {
    rota: 'PUT /api/modelos/ordem',
    onde: ["rotas/modelos.js › tratar › seg.length === 3 && seg[2] === 'ordem' && method === 'PUT'"],
    tipo: 'objeto', objeto: 'a ordem dos modelos de A',
    antes: doisDevs,
    criar: (m) => modeloDeA(m),
    pedido: (o) => ['PUT', '/api/modelos/ordem', { ids: [o.mid] }],
    dono: 200, estranho: 200, producao: 404,
    porque: 'reordena só os modelos de quem pede: o id de A é ignorado e nada de A muda',
  },
  ...[
    ['PATCH /api/modelos/:id', "rotas/modelos.js › tratar › seg.length === 3 && method === 'PATCH'", 'PATCH', '', { nome: 'Outro' }],
    ['DELETE /api/modelos/:id', "rotas/modelos.js › tratar › seg.length === 3 && method === 'DELETE'", 'DELETE', ''],
    ['POST /api/modelos/:id/repor', "rotas/modelos.js › tratar › seg[3] === 'repor' && method === 'POST'", 'POST', '/repor', undefined, true],
    ['POST /api/modelos/:id/usar', "rotas/modelos.js › tratar › seg[3] === 'usar' && method === 'POST'", 'POST', '/usar', { confirmar: 'substituir' }],
    ['POST /api/modelos/:id/atualizar', "rotas/modelos.js › tratar › seg[3] === 'atualizar' && method === 'POST'", 'POST', '/atualizar', {}],
  ].map(([rota, chave, metodo, fim, corpo, removido]) => ({
    rota, onde: [chave],
    tipo: 'objeto', objeto: 'um modelo do dev de A (A é uma conta de teste)',
    antes: doisDevs,
    criar: (m) => modeloDeA(m, removido),
    pedido: (o) => [metodo, '/api/modelos/' + o.mid + fim, corpo],
    dono: 200, estranho: 404, producao: 404,
    porque: 'B é uma conta de teste de outro dev: o modelo de A não existe para ele',
  })),
);

/* ----------------------------- o QA do dev (pílula) ----------------------------- */

/* Um ticket de QA de A, e o que se pede para a rota ter onde agir.
   Recebe: m — o cenário; estado (opcional) — 'removido', 'human-tests',
   'para-depois', 'imagem', 'comentario' ou 'anexo'.
   Devolve: a promessa de {q, c?, anexo?}. */
async function ticketDeA(m, estado) {
  const r = await m.bater(m.A, 'POST', '/api/qa', { body: 'Ticket ' + SEGREDO, severity: 'bloqueia' });
  if (r.status !== 201) throw new Error('ticket: ' + r.texto);
  const q = r.j.id, o = { q };
  const mover = async (coluna) => {
    const x = await m.bater(m.A, 'POST', '/api/qa/' + q + '/mover', { coluna });
    if (x.status !== 200) throw new Error('mover: ' + x.texto);
  };
  if (estado === 'removido') await m.bater(m.A, 'DELETE', '/api/qa/' + q);
  if (estado === 'human-tests') await mover('human-tests');
  if (estado === 'para-depois') { await mover('human-tests'); await m.bater(m.A, 'POST', '/api/qa/' + q + '/para-depois'); }
  if (estado === 'imagem') await m.bater(m.A, 'PUT', '/api/qa/' + q + '/imagem', PNG, { 'Content-Type': 'image/png' });
  if (estado === 'comentario') {
    await m.bater(m.A, 'POST', '/api/qa/' + q + '/comentarios', { texto: 'Comentário ' + SEGREDO });
    const l = await m.bater(m.A, 'GET', '/api/qa/' + q + '/comentarios');
    o.c = l.j.comentarios[0].id;
  }
  if (estado === 'anexo') {
    const a = await m.bater(m.A, 'PUT', '/api/qa/' + q + '/anexos', PNG, { 'X-Nome': 'captura.png' });
    if (a.status !== 201) throw new Error('anexo do QA: ' + a.texto);
    o.anexo = a.j.anexo.id;
  }
  return o;
}

// a condição das duas rotas sem id (/api/qa)
const QA_LISTA = 'rotas/qa.js › rotasQa › seg.length === 2';

MATRIZ.push(
  {
    rota: 'POST /api/qa',
    onde: [QA_LISTA, "rotas/qa.js › rotasQa › method === 'POST'"],
    tipo: 'conta', objeto: 'nenhum: o ticket fica com quem o escreve',
    pedido: () => ['POST', '/api/qa', { body: 'Um ticket do B' }], estranho: 201, producao: 404,
  },
  {
    rota: 'GET /api/qa',
    onde: [QA_LISTA, "rotas/qa.js › rotasQa › method === 'GET'"],
    tipo: 'partilhado', objeto: 'os tickets de QA do dev: quem testa vê todos (uma lista da equipa)',
    criar: (m) => ticketDeA(m),
    pedido: () => ['GET', '/api/qa'], dono: 200, estranho: 200, producao: 404,
  },
  ...[
    ['DELETE /api/qa/:id', ["rotas/qa.js › rotasQa › seg.length === 3 && method === 'DELETE'", "rotas/qa.js › rotasDoCartao › (seg.length === 3 && method === 'DELETE') || (seg[3] === 'repor' && method === 'POST')"], 'DELETE', '', undefined, null, 200],
    ['POST /api/qa/:id/repor', ["rotas/qa.js › rotasQa › seg[3] === 'repor' && method === 'POST'", "rotas/qa.js › rotasDoCartao › (seg.length === 3 && method === 'DELETE') || (seg[3] === 'repor' && method === 'POST')"], 'POST', '/repor', undefined, 'removido', 200],
    ['POST /api/qa/:id/reabrir', ["rotas/qa.js › rotasQa › seg[3] === 'reabrir' && method === 'POST'", "rotas/qa.js › rotasDoCartao › seg[3] === 'reabrir' && method === 'POST'"], 'POST', '/reabrir', undefined, 'human-tests', 200],
    ['POST /api/qa/:id/mover', ["rotas/qa.js › rotasQa › seg[3] === 'mover' && method === 'POST'", "rotas/qa.js › rotasDoCartao › seg[3] === 'mover' && method === 'POST'"], 'POST', '/mover', { coluna: 'human-tests' }, null, 200],
    ['POST /api/qa/:id/pedir-mais', ["rotas/qa.js › rotasQa › seg[3] === 'pedir-mais' && seg.length === 4 && method === 'POST'", "rotas/qa.js › rotasDoCartao › seg[3] === 'pedir-mais' && seg.length === 4 && method === 'POST'"], 'POST', '/pedir-mais', { titulo: 'Mais uma coisa' }, null, 201],
    ['POST /api/qa/:id/para-depois', ["rotas/qa.js › rotasQa › seg.length === 4 && eIdaDeQuemTesta(seg[3]) && method === 'POST'", "rotas/qa.js › rotasDoCartao › seg.length === 4 && eIdaDeQuemTesta(seg[3]) && method === 'POST'"], 'POST', '/para-depois', undefined, 'human-tests', 200],
    ['POST /api/qa/:id/voltar', ["rotas/qa.js › rotasQa › seg.length === 4 && eIdaDeQuemTesta(seg[3]) && method === 'POST'", "rotas/qa.js › rotasDoCartao › seg.length === 4 && eIdaDeQuemTesta(seg[3]) && method === 'POST'"], 'POST', '/voltar', undefined, 'para-depois', 200],
    ['PUT /api/qa/:id/imagem', ["rotas/qa.js › rotasQa › seg[3] === 'imagem' && method === 'PUT'", "rotas/qa.js › rotasDoCartao › seg[3] === 'imagem' && (method === 'GET' || method === 'PUT')"], 'PUT', '/imagem', PNG, null, 200, { 'Content-Type': 'image/png' }],
    ['GET /api/qa/:id/imagem', ["rotas/qa.js › rotasQa › seg[3] === 'imagem' && method === 'GET'", "rotas/qa.js › rotasDoCartao › seg[3] === 'imagem' && (method === 'GET' || method === 'PUT')"], 'GET', '/imagem', undefined, 'imagem', 200],
    ['POST /api/qa/:id/comentarios', ["rotas/qa.js › rotasQa › seg[3] === 'comentarios' && (method === 'POST' || method === 'GET')", "rotas/qa.js › rotasDoCartao › seg[3] === 'comentarios' && method === 'POST'"], 'POST', '/comentarios', { texto: 'Um comentário' }, null, 201],
    ['GET /api/qa/:id/comentarios', ["rotas/qa.js › rotasQa › seg[3] === 'comentarios' && (method === 'POST' || method === 'GET')", "rotas/qa.js › rotasDoCartao › seg[3] === 'comentarios' && method === 'GET'"], 'GET', '/comentarios', undefined, 'comentario', 200],
    ['PUT /api/qa/:id/anexos', ["rotas/qa.js › rotasQa › seg[3] === 'anexos'", "rotas/qa.js › rotasDoCartao › seg[3] === 'anexos'", "rotas/qa.js › rotasDosAnexos › seg.length === 4 && method === 'PUT'"], 'PUT', '/anexos', PNG, null, 201, { 'X-Nome': 'b.png' }],
  ].map(([rota, onde, metodo, fim, corpo, estado, ok, cab]) => ({
    rota, onde,
    tipo: 'partilhado', objeto: 'um ticket de QA de A: no dev, quem testa vê e move os tickets de todos (a equipa testa em conjunto)',
    criar: (m) => ticketDeA(m, estado),
    pedido: (o) => [metodo, '/api/qa/' + o.q + fim, corpo, cab],
    dono: ok, estranho: ok, producao: 404,
  })),
  {
    rota: 'GET /api/qa/:id/anexos/:anexo',
    onde: ["rotas/qa.js › rotasQa › seg[3] === 'anexos'", "rotas/qa.js › rotasDoCartao › seg[3] === 'anexos'", "rotas/qa.js › rotasDosAnexos › seg.length === 5 && (method === 'GET' || method === 'HEAD')"],
    tipo: 'partilhado', objeto: 'um anexo do ticket de QA de A',
    criar: (m) => ticketDeA(m, 'anexo'),
    pedido: (o) => ['GET', '/api/qa/' + o.q + '/anexos/' + o.anexo],
    dono: 200, estranho: 200, producao: 404,
  },
  {
    rota: 'DELETE /api/qa/:id/comentarios/:comentario',
    onde: ["rotas/qa.js › rotasQa › seg[3] === 'comentarios' && seg.length === 5", "rotas/qa.js › rotasDoCartao › seg[3] === 'comentarios' && seg.length === 5"],
    tipo: 'objeto', objeto: 'um comentário de A num ticket de QA',
    criar: (m) => ticketDeA(m, 'comentario'),
    pedido: (o) => ['DELETE', '/api/qa/' + o.q + '/comentarios/' + o.c],
    dono: 200, estranho: 403, producao: 404,
    porque: 'o ticket é de todos, o comentário só de quem o escreveu',
  },
);

/* ------------------------------- o back office ------------------------------- */
MATRIZ.push({
  rota: 'ANY /api/equipa/*',
  onde: [
    "index.js › fetch › url.pathname.startsWith('/equipa') || url.pathname.startsWith('/api/equipa/')",
    "index.js › fetch › url.pathname.startsWith('/api/equipa/')",
    "index.js › fetch › url.pathname === '/api/equipa/lab/modelos' || url.pathname.startsWith('/api/equipa/lab/modelos/')",
    "rotas/qa.js › rotasQaDaEquipa › path !== '/api/equipa/qa' && !path.startsWith('/api/equipa/qa/')",
    "rotas/modelos.js › rotasModelosDaEquipa › path !== LAB_DA_EQUIPA && !path.startsWith(LAB_DA_EQUIPA + '/')",
  ],
  tipo: 'equipa', objeto: 'o back office: só a sessão de equipa entra, e nenhuma sessão da app vale lá',
});

/* Os caminhos do back office que o código conhece: cada texto '/api/equipa/…'
   dos ficheiros do worker, sem a pesquisa, com um id inventado onde acaba
   numa barra, e cada um também com dois pedaços a mais (os :id e as ações).
   Recebe: nada.
   Devolve: os caminhos, sem repetidos e ordenados. */
export function caminhosDaEquipa() {
  const fich = ['worker/src/index.js', 'worker/src/equipa.js', 'worker/src/equipa-api.js', 'worker/src/equipa-chaves.js',
    'worker/src/rotas/kanban.js',
    'worker/src/rotas/objetivos.js', 'worker/src/rotas/avisos-equipa.js', 'worker/src/rotas/qa.js', 'worker/src/rotas/modelos.js'];
  const out = new Set();
  for (const f of fich) {
    for (const mm of lerFonte(f).matchAll(/'(\/api\/equipa[^'?]*)/g)) {
      const c = mm[1].endsWith('/') ? mm[1] + 'X1' : mm[1];
      out.add(c);
      out.add(c + '/X2/X3');
    }
  }
  return [...out].sort();
}
