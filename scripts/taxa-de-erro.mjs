// O deploy por versões (KAN-475): prova a versão nova antes de alguém a
// receber, vigia a taxa de erro depois de toda a gente a ter e diz ao workflow
// (.github/workflows/deploy.yml) se segue ou se recua.
//
//   node scripts/taxa-de-erro.mjs marcar                    põe a marca deste deploy no web/versao.json
//   node scripts/taxa-de-erro.mjs anterior <status.json>    escreve o id da versão que está a servir
//   node scripts/taxa-de-erro.mjs carregada <saida.ndjson>  escreve o id da versão acabada de carregar
//   node scripts/taxa-de-erro.mjs provar                    faz pedidos só à versão nova, que está a 0 %
//   node scripts/taxa-de-erro.mjs ler                       lê a taxa da versão anterior (e prova que se consegue ler)
//   node scripts/taxa-de-erro.mjs vigiar                    compara as duas depois dos 100 %
//
// A versão nova fica a 0 % enquanto se prova: só lhe chega quem mandar o
// cabeçalho Cloudflare-Workers-Version-Overrides com o id dela. Ninguém anda
// entre duas versões, porque um telemóvel que guardasse metade dos ficheiros
// de cada uma ficava com a app partida (web/sw.js:encherSeVazia).
//
// A taxa sai de duas leituras da Cloudflare, com o CF_ANALYTICS_TOKEN (só lê):
// os pedidos por versão (GraphQL, Account Analytics) e os erros por versão
// (os registos do servidor, Workers Observability). Os pedidos sozinhos não
// chegam: um 500 que o worker apanha e responde não conta lá como erro.
// Nenhum comando escreve um token.

import { readFileSync, writeFileSync, appendFileSync } from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { corpoDaConsulta, eventosDe } from './registos.mjs';

const { jsonDoWrangler, raizFechada } = createRequire(import.meta.url)('./entrega.js');
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const API = 'https://api.cloudflare.com/client/v4';
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

/* As regras da decisão. Com menos pedidos do que o mínimo não se decide nada:
   um erro em três pedidos não é uma taxa. */
export const REGRAS = {
  minimoPedidos: 20,
  minimoErros: 3,
  vezes: 2,        // recua acima do dobro da taxa anterior…
  pontos: 0.02,    // …e nunca por menos de dois pontos percentuais a mais
};

/* Os erros chegam à Cloudflare antes dos pedidos: no ensaio de 2027-01-02 a
   vigia leu 32 erros em 16 pedidos. Contam-se os erros só até este tempo antes
   da leitura, senão uma dúzia de pedidos por contar fazia recuar sem razão. */
export const ATRASO_DOS_PEDIDOS = 30000;

/* A taxa de erro, de 0 a 1.
   Recebe: m — {pedidos, erros}. Devolve: o número (0 sem pedidos). */
export const taxa = (m) => (m && m.pedidos > 0 ? m.erros / m.pedidos : 0);

/* Uma taxa em percentagem, para ler. Recebe: um número de 0 a 1. Devolve: o texto. */
const emPercentagem = (x) => (Math.round(x * 1000) / 10).toLocaleString('pt-PT') + ' %';

/* A decisão, sem rede: passar, esperar, recuar, ou dizer que não se sabe.
   Recebe: m — {nova, antiga: {pedidos, erros}, leitura: 'ok' | 'falhou',
   acabou: true quando já não há mais tempo para esperar}; r — as REGRAS.
   Devolve: {acao: 'passar' | 'esperar' | 'recuar' | 'sem-leitura', porque}. */
export function decidir(m, r = REGRAS) {
  if (m.leitura !== 'ok') {
    return m.acabou
      ? { acao: 'sem-leitura', porque: 'não se conseguiu ler a taxa de erro. A versão nova fica a servir, porque passou nas provas, e uma pessoa confirma' }
      : { acao: 'esperar', porque: 'a leitura falhou; tenta-se outra vez' };
  }
  const nova = taxa(m.nova), antiga = taxa(m.antiga);
  const limite = Math.max(antiga * r.vezes, antiga + r.pontos);
  const contas = m.nova.erros + ' erros em ' + m.nova.pedidos + ' pedidos (' + emPercentagem(nova) + '), contra ' + emPercentagem(antiga) + ' na anterior';
  if (m.nova.pedidos >= r.minimoPedidos && m.nova.erros >= r.minimoErros && nova > limite) {
    return { acao: 'recuar', porque: contas + '; o limite era ' + emPercentagem(limite) };
  }
  if (!m.acabou) return { acao: 'esperar', porque: contas };
  if (m.nova.pedidos < r.minimoPedidos) {
    return { acao: 'passar', porque: 'não houve tráfego para decidir: ' + m.nova.pedidos + ' pedidos, e o mínimo são ' + r.minimoPedidos };
  }
  return { acao: 'passar', porque: contas };
}

/* ------------------------------ o wrangler -------------------------------- */

/* A versão que está a servir toda a gente. Um deploy interrompido pode ter
   deixado outra a 0 %: conta a que tem mais pedidos.
   Recebe: texto — a saída do `wrangler deployments status --json`.
   Devolve: o id; lança se não houver uma versão clara. */
export function versaoAnterior(texto) {
  // um aviso do wrangler pode vir antes do JSON
  const j = jsonDoWrangler(texto) || jsonDoWrangler(texto.slice(texto.indexOf('\n{') + 1));
  const v = ((j && j.versions) || []).filter((x) => x && UUID.test(x.version_id)).sort((a, b) => b.percentage - a.percentage)[0];
  if (!v || !(v.percentage > 50)) throw new Error('não se percebe que versão está a servir: o wrangler não disse uma com mais de metade dos pedidos');
  return v.version_id;
}

/* A versão que o `wrangler versions upload` acabou de carregar.
   Recebe: texto — o ficheiro do WRANGLER_OUTPUT_FILE_PATH, um JSON por linha.
   Devolve: o id; lança se não estiver lá. */
export function versaoCarregada(texto) {
  const ids = texto.split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch (e) { return {}; } })
    .filter((x) => x.type === 'version-upload' && UUID.test(x.version_id)).map((x) => x.version_id);
  if (!ids.length) throw new Error('o wrangler não disse o id da versão que carregou');
  return ids[ids.length - 1];
}

/* ------------------------------ as provas --------------------------------- */

/* Os pedidos que provam a versão nova. Nenhum traz sessão, e por isso nenhum
   lê nem escreve a conta de uma pessoa, conta para um limite ou entra no
   rasto: o /api/state e o /api/sync respondem o 401 de quem não entrou, o que
   prova que o encaminhador e a leitura da sessão correm, e não que os dados
   de uma conta se leem. No dev a porta dá 404 ao que não é público.
   Recebe: base — o endereço do ambiente, sem barra no fim.
   Devolve: [{url, metodo, espera}] — espera é o estado HTTP certo. */
export function sondas(base) {
  const dev = raizFechada(base);
  const s = (caminho, producao, noDev, metodo = 'GET', host = base) => ({ url: host + caminho, metodo, espera: dev ? noDev : producao });
  const lista = [
    s('/', 200, 404), s('/api/auth/config', 200, 200), s('/api/state', 401, 404), s('/api/sync', 401, 404, 'POST'), s('/estilos.css', 200, 200),
  ];
  // a montra vive na raiz do domínio, que o dev não tem
  if (!dev) lista.push(s('/', 200, 0, 'GET', 'https://rendorium.com'), s('/guias', 200, 0, 'GET', 'https://rendorium.com'));
  return lista;
}

/* O cabeçalho que escolhe a versão. A Cloudflare ignora-o calada quando a
   versão ainda não chegou ao sítio: por isso se confirma a marca primeiro.
   Recebe: worker — o nome; versao — o id. Devolve: o objeto dos cabeçalhos. */
export const cabecalhoDaVersao = (worker, versao) => ({ 'Cloudflare-Workers-Version-Overrides': worker + '="' + versao + '"' });

/* Prova a versão nova com pedidos só a ela.
   Recebe: o — {base, marca, cabecalhos, pedir: (url, {metodo, cabecalhos}) →
   Promise de {status, texto}, dormir, voltas: quantas vezes se faz cada
   pedido, tentativas: quantas vezes se procura a marca, intervalo: ms}.
   Devolve: promessa de {ok, pedidos, porque}. Um pedido falhado isolado
   perdoa-se; dois na mesma rota não. */
export async function provar(o) {
  const eANova = async (i) => {
    const r = await o.pedir(o.base + '/versao.json?prova=' + o.marca + '-' + i, { metodo: 'GET', cabecalhos: o.cabecalhos });
    try { return JSON.parse(r.texto).publicacao === o.marca; } catch (e) { return false; }
  };
  // três respostas seguidas da nova: uma só podia ser de um sítio onde a outra ainda responde
  let seguidas = 0;
  for (let i = 0; i < o.tentativas && seguidas < 3; i++) {
    seguidas = (await eANova(i)) ? seguidas + 1 : 0;
    if (!seguidas) await o.dormir(o.intervalo);
  }
  if (seguidas < 3) return { ok: false, pedidos: 0, porque: 'a versão nova não respondeu aos pedidos que eram só para ela' };
  let pedidos = 0;
  const maus = new Map();
  for (let v = 0; v < o.voltas; v++) {
    for (const s of sondas(o.base)) {
      const r = await o.pedir(s.url, { metodo: s.metodo, cabecalhos: o.cabecalhos });
      pedidos++;
      if (r.status !== s.espera) {
        const k = s.metodo + ' ' + s.url;
        maus.set(k, [...(maus.get(k) || []), (r.status || 'sem resposta') + ' em vez de ' + s.espera]);
      }
    }
  }
  const falham = [...maus].filter(([, l]) => l.length > 1);
  if (falham.length) return { ok: false, pedidos, porque: falham.map(([k, l]) => k + ' deu ' + l[0] + ' (' + l.length + ' vezes)').join('; ') };
  if (!(await eANova('fim'))) return { ok: false, pedidos, porque: 'a meio das provas deixou de responder a versão nova: não se sabe o que se provou' };
  return { ok: true, pedidos, porque: pedidos + ' pedidos à versão nova, todos com a resposta certa' + (maus.size ? ' menos ' + maus.size + ' isolado(s)' : '') };
}

/* ------------------------------ as leituras ------------------------------- */

/* Os pedidos de cada versão, da resposta do GraphQL.
   Recebe: corpo — o JSON da resposta. Devolve: Map de id → {pedidos, erros};
   lança quando a resposta traz erros ou não é o que se espera. */
export function pedidosPorVersao(corpo) {
  if (corpo && Array.isArray(corpo.errors) && corpo.errors.length) throw new Error('o GraphQL recusou: ' + String(corpo.errors[0].message || '').slice(0, 200));
  const contas = corpo && corpo.data && corpo.data.viewer && corpo.data.viewer.accounts;
  const linhas = Array.isArray(contas) && contas[0] && contas[0].workersInvocationsAdaptive;
  if (!Array.isArray(linhas)) throw new Error('a resposta do GraphQL não traz os pedidos do worker');
  const m = new Map();
  for (const l of linhas) {
    const id = String((l.dimensions && l.dimensions.scriptVersion) || '');
    const x = m.get(id) || { pedidos: 0, erros: 0 };
    x.pedidos += Number(l.sum && l.sum.requests) || 0;
    x.erros += Number(l.sum && l.sum.errors) || 0;
    m.set(id, x);
  }
  return m;
}

/* Quantos pedidos de cada versão deixaram um erro do servidor nos registos.
   Conta pedidos e não linhas, porque um erro escreve duas (o sítio onde caiu e
   o relato). Ficam de fora o que as pessoas e a app relatam e os limites
   atingidos: não dizem nada sobre a versão do servidor, e quem os manda de
   fora não pode fazer recuar um deploy.
   Recebe: eventos — os de registos.mjs:eventosDe. Devolve: Map de id → número. */
export function errosPorVersao(eventos) {
  const m = new Map();
  for (const ev of eventos) {
    const s = ev.source && typeof ev.source === 'object' ? ev.source : {};
    if (['client', 'user', 'seguranca'].includes(s.relato)) continue;
    const w = ev.$workers || {}, id = (w.scriptVersion && w.scriptVersion.id) || '';
    if (!m.has(id)) m.set(id, new Set());
    m.get(id).add((ev.$metadata && ev.$metadata.requestId) || w.requestId || (ev.$metadata && ev.$metadata.id));
  }
  return new Map([...m].map(([k, v]) => [k, v.size]));
}

/* Lê as duas coisas de uma versão numa janela e junta-as.
   Recebe: o — {conta, worker, token, pedirJson: (url, token, corpo) → Promise
   de {estado, corpo}}; de, ate — ms (os erros param ATRASO_DOS_PEDIDOS antes do
   ate); versoes — os ids conhecidos neste deploy.
   Devolve: promessa de Map de id → {pedidos, erros}; lança se uma das duas
   leituras falhar, ou se houver pedidos e nenhum for de uma versão conhecida
   (a API podia estar a chamar outra coisa às versões, e dava «sem tráfego»). */
export async function lerTaxas(o, de, ate, versoes) {
  const iso = (t) => new Date(t).toISOString();
  const g = await o.pedirJson(API + '/graphql', o.token, {
    query: 'query($acc:String!,$w:String!,$de:Time!,$ate:Time!){viewer{accounts(filter:{accountTag:$acc}){' +
      'workersInvocationsAdaptive(limit:1000,filter:{scriptName:$w,datetime_geq:$de,datetime_leq:$ate}){sum{requests errors} dimensions{scriptVersion}}}}}',
    variables: { acc: o.conta, w: o.worker, de: iso(de), ate: iso(ate) },
  });
  if (g.estado !== 200) throw new Error('os pedidos por versão deram HTTP ' + g.estado + ' (permissão Account Analytics · Read)');
  const pedidos = pedidosPorVersao(g.corpo);
  const total = [...pedidos.values()].reduce((n, x) => n + x.pedidos, 0);
  if (total && !versoes.some((v) => pedidos.has(v)) && ate - de > 3600000) throw new Error('há pedidos, mas nenhum com o id de uma versão conhecida: a API pode ter mudado');
  const corpo = corpoDaConsulta(o.worker, de, Math.max(de + 1000, ate - ATRASO_DOS_PEDIDOS), 2000);
  corpo.parameters.filters.push({ key: '$metadata.level', operation: 'eq', type: 'string', value: 'error' });
  const l = await o.pedirJson(API + '/accounts/' + o.conta + '/workers/observability/telemetry/query', o.token, corpo);
  if (l.estado !== 200) throw new Error('os erros por versão deram HTTP ' + l.estado + ' (permissão Workers Observability · Read no CF_ANALYTICS_TOKEN)');
  const erros = errosPorVersao(eventosDe(l.corpo));
  return new Map(versoes.map((v) => {
    const p = pedidos.get(v) || { pedidos: 0, erros: 0 };
    return [v, { pedidos: p.pedidos, erros: Math.max(p.erros, erros.get(v) || 0) }];
  }));
}

/* Vigia a versão nova até haver uma decisão ou acabar o tempo.
   Recebe: o — {ler: () → Promise de {pedidos, erros} da nova, antiga, agora,
   dormir, duracao, intervalo (ms), escrever, antes (opcional): corre antes de
   cada leitura}. Uma leitura falhada no fim repete-se duas vezes.
   Devolve: promessa do {acao, porque} final, com nova. */
export async function vigiar(o) {
  const fim = o.agora() + o.duracao;
  let extra = 2;
  for (;;) {
    if (o.antes) await o.antes();
    let nova = { pedidos: 0, erros: 0 }, leitura = 'ok';
    try { nova = await o.ler(); } catch (e) { leitura = 'falhou'; o.escrever('leitura falhada: ' + String(e.message || e).slice(0, 200)); }
    const passou = o.agora() >= fim;
    const d = decidir({ nova, antiga: o.antiga, leitura, acabou: passou && (leitura === 'ok' || extra-- <= 0) });
    o.escrever(d.acao + ': ' + d.porque);
    if (d.acao !== 'esperar') return { ...d, nova };
    await o.dormir(Math.min(o.intervalo, passou ? 5000 : Math.max(1000, fim - o.agora())));
  }
}

/* ------------------------------ a linha de comandos ----------------------- */

/* Espera antes da tentativa seguinte. Recebe: ms. Devolve: promessa. */
const dormir = (ms) => new Promise((ok) => setTimeout(ok, ms));

/* Acrescenta texto a um dos ficheiros que o GitHub Actions dá aos passos; fora dele não faz nada.
   Recebe: variavel — GITHUB_OUTPUT ou GITHUB_STEP_SUMMARY; texto. Devolve: nada. */
function paraOActions(variavel, texto) {
  if (process.env[variavel]) appendFileSync(process.env[variavel], texto + '\n');
}

/* Uma variável de ambiente obrigatória. Recebe: nome. Devolve: o valor; lança sem ela. */
function precisa(nome) {
  if (!process.env[nome]) throw new Error('falta a variável ' + nome);
  return process.env[nome];
}

/* Um pedido que nunca lança. Recebe: url; o — {metodo, cabecalhos}. Devolve: promessa de {status, texto} (0 sem resposta). */
async function pedirHttp(url, o) {
  try {
    const r = await fetch(url, { method: o.metodo, redirect: 'manual', signal: AbortSignal.timeout(15000),
      headers: { 'user-agent': 'rendorium-deploy (GitHub Actions)', 'cache-control': 'no-cache', ...o.cabecalhos } });
    return { status: r.status, texto: await r.text() };
  } catch (e) { return { status: 0, texto: '' }; }
}

/* Um POST de JSON à API da Cloudflare. Recebe: url; token; corpo. Devolve: promessa de {estado, corpo}. */
async function pedirJson(url, token, corpo) {
  const r = await fetch(url, { method: 'POST', body: JSON.stringify(corpo), signal: AbortSignal.timeout(20000),
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' } });
  return { estado: r.status, corpo: await r.json().catch(() => null) };
}

/* A marca deste deploy, no campo «publicacao» do /versao.json: a versão da app
   pode ser a mesma em dois deploys.
   Devolve: o commit curto, a corrida e a tentativa, com «-» no meio. */
const marcaDoDeploy = () => precisa('GITHUB_SHA').slice(0, 12) + '-' + precisa('GITHUB_RUN_ID') + '-' + (process.env.GITHUB_RUN_ATTEMPT || '1');

/* De onde se lê a taxa, pelo ambiente do passo.
   Devolve: { conta, worker, token, pedirJson }; pára o passo se faltar um. */
const fonte = () => ({ conta: precisa('CLOUDFLARE_ACCOUNT_ID'), worker: precisa('WORKER'), token: precisa('CF_ANALYTICS_TOKEN'), pedirJson });

const COMANDOS = {
  marcar() {
    const f = path.join(RAIZ, 'web', 'versao.json');
    writeFileSync(f, JSON.stringify({ ...JSON.parse(readFileSync(f, 'utf8')), publicacao: marcaDoDeploy() }, null, 2) + '\n');
    return 0;
  },
  anterior(f) { console.log(versaoAnterior(readFileSync(f, 'utf8'))); return 0; },
  carregada(f) { console.log(versaoCarregada(readFileSync(f, 'utf8'))); return 0; },
  async provar() {
    const r = await provar({ base: precisa('APP_URL'), marca: marcaDoDeploy(), cabecalhos: cabecalhoDaVersao(precisa('WORKER'), precisa('NOVA')),
      pedir: pedirHttp, dormir, voltas: 6, tentativas: 24, intervalo: 5000 });
    console.log((r.ok ? 'provada: ' : 'NÃO PROVADA: ') + r.porque);
    paraOActions('GITHUB_STEP_SUMMARY', (r.ok ? '- Antes de alguém a receber: ' : '### A versão nova não passou nas provas\n\nNinguém a recebeu. ') + r.porque + '.');
    return r.ok ? 0 : 1;
  },
  async ler() {
    const nova = precisa('NOVA'), antiga = precisa('ANTERIOR');
    try {
      const m = (await lerTaxas(fonte(), Date.now() - 86400000, Date.now(), [antiga, nova])).get(antiga);
      console.log('a versão anterior, nas últimas 24 horas: ' + m.erros + ' erros em ' + m.pedidos + ' pedidos');
      paraOActions('GITHUB_OUTPUT', 'leitura=ok\npedidos=' + m.pedidos + '\nerros=' + m.erros);
      return 0;
    } catch (e) {
      const aceite = process.env.SEM_TAXA === 'true';
      console.error('SEM LEITURA: ' + e.message);
      paraOActions('GITHUB_OUTPUT', 'leitura=falhou');
      paraOActions('GITHUB_STEP_SUMMARY', '### Não se conseguiu ler a taxa de erro\n\n' + e.message + '.\n\n' + (aceite
        ? 'Publica-se na mesma, sem vigia, porque foi pedido à mão (sem_taxa).'
        : 'A versão nova não chegou a ninguém. Para publicar sem esta vigia: Actions → Deploy → Run workflow, com «sem_taxa».'));
      return aceite ? 0 : 1;
    }
  },
  async vigiar() {
    const nova = precisa('NOVA'), base = precisa('APP_URL'), f = fonte(), desde = Date.now();
    const ensaio = process.env.ENSAIO === 'true';
    if (ensaio && !raizFechada(base)) throw new Error('o ensaio só corre no dev');
    const r = await vigiar({
      ler: async () => (await lerTaxas(f, desde, Date.now(), [nova])).get(nova),
      antiga: { pedidos: Number(process.env.PEDIDOS) || 0, erros: Number(process.env.ERROS) || 0 },
      // no ensaio o tráfego é nosso: pedidos à rota que a versão de ensaio parte
      antes: ensaio ? async () => { for (let i = 0; i < 15; i++) await pedirHttp(base + '/api/ensaio-500', { metodo: 'GET', cabecalhos: {} }); } : null,
      agora: Date.now, dormir, duracao: (ensaio ? 300 : 180) * 1000 + ATRASO_DOS_PEDIDOS, intervalo: 20000, escrever: (t) => console.log(t),
    });
    paraOActions('GITHUB_OUTPUT', 'veredicto=' + r.acao);
    paraOActions('GITHUB_STEP_SUMMARY', '- Depois de toda a gente a receber: ' + r.porque + '.');
    return r.acao === 'recuar' ? 1 : 0;
  },
};

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const [comando, arg] = process.argv.slice(2);
  try {
    if (!Object.prototype.hasOwnProperty.call(COMANDOS, comando)) throw new Error('não conheço o comando «' + comando + '»');
    process.exitCode = await COMANDOS[comando](arg);
  } catch (e) {
    console.error('taxa-de-erro: ' + e.message);
    process.exitCode = 1;
  }
}
