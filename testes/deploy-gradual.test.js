// O deploy por versões (KAN-475): a decisão de seguir ou recuar, as provas da
// versão que ainda ninguém recebe, as leituras da taxa de erro e a ordem dos
// passos no deploy.yml. Nada fala com a Cloudflare: as respostas são
// inventadas, com a forma que a documentação dela dá.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { decidir, REGRAS, versaoAnterior, versaoCarregada, sondas, cabecalhoDaVersao, provar, pedidosPorVersao, errosPorVersao, lerTaxas, vigiar, ATRASO_DOS_PEDIDOS } from '../scripts/taxa-de-erro.mjs';

const RAIZ = new URL('../', import.meta.url);
const ler = (f) => readFileSync(new URL(f, RAIZ), 'utf8').replace(/\r\n/g, '\n');
const ANTIGA = '11111111-1111-4111-8111-111111111111', NOVA = '22222222-2222-4222-8222-222222222222';
const m = (pedidos, erros) => ({ pedidos, erros });
const de = (nova, antiga, mais) => decidir({ nova, antiga, leitura: 'ok', acabou: true, ...mais }).acao;

describe('KAN-475: a decisão', () => {
  test('sem tráfego não recua, e diz que não houve com que decidir', () => {
    const d = decidir({ nova: m(0, 0), antiga: m(500, 1), leitura: 'ok', acabou: true });
    assert.equal(d.acao, 'passar');
    assert.match(d.porque, /não houve tráfego para decidir/);
  });

  test('abaixo do mínimo de pedidos não recua, nem que falhem todos; no mínimo, já recua', () => {
    assert.equal(de(m(REGRAS.minimoPedidos - 1, REGRAS.minimoPedidos - 1), m(500, 0)), 'passar');
    assert.equal(de(m(REGRAS.minimoPedidos, REGRAS.minimoPedidos), m(500, 0)), 'recuar');
  });

  test('os erros que já havia na versão anterior não fazem recuar a nova', () => {
    assert.equal(de(m(100, 10), m(1000, 100)), 'passar');
  });

  test('erros só na nova fazem recuar, mesmo antes de acabar o tempo', () => {
    assert.equal(de(m(100, 10), m(1000, 0)), 'recuar');
    assert.equal(de(m(100, 10), m(1000, 0), { acabou: false }), 'recuar');
  });

  test('na fronteira do limite fica; um erro acima recua', () => {
    // a anterior a 5 %: o limite é o dobro, 10 %
    assert.equal(de(m(100, 10), m(1000, 50)), 'passar');
    assert.equal(de(m(100, 11), m(1000, 50)), 'recuar');
    // a anterior a zero: o limite são os dois pontos
    assert.equal(de(m(200, 4), m(1000, 0)), 'passar');
    assert.equal(de(m(200, 5), m(1000, 0)), 'recuar');
  });

  test('um ou dois erros não são uma taxa, por poucos que sejam os pedidos', () => {
    assert.equal(de(m(20, 2), m(1000, 0)), 'passar');
    assert.equal(de(m(20, 3), m(1000, 0)), 'recuar');
  });

  test('uma leitura falhada espera enquanto há tempo, e no fim nem passa nem recua: diz que não sabe', () => {
    assert.equal(de(m(0, 0), m(0, 0), { leitura: 'falhou', acabou: false }), 'esperar');
    assert.equal(de(m(100, 100), m(100, 0), { leitura: 'falhou' }), 'sem-leitura');
  });
});

describe('KAN-475: que versões são', () => {
  test('a anterior é a que serve mais de metade, mesmo com outra esquecida a 0 %', () => {
    const j = (...v) => JSON.stringify({ id: 'd', versions: v.map(([version_id, percentage]) => ({ version_id, percentage })) });
    assert.equal(versaoAnterior(j([NOVA, 0], [ANTIGA, 100])), ANTIGA);
    assert.equal(versaoAnterior('▲ [WARNING] há uma versão mais nova do wrangler\n' + j([ANTIGA, 100])), ANTIGA);
    assert.throws(() => versaoAnterior(j([NOVA, 50], [ANTIGA, 50])), /não se percebe que versão/);
    assert.throws(() => versaoAnterior('sem sessão'), /não se percebe que versão/);
  });

  test('a nova é a que o wrangler disse que carregou; sem a dizer, pára', () => {
    assert.equal(versaoCarregada('{"type":"wrangler-session"}\n{"type":"version-upload","version_id":"' + NOVA + '"}\n'), NOVA);
    assert.throws(() => versaoCarregada('{"type":"wrangler-session"}\n'), /não disse o id/);
  });
});

/* Um ambiente de faz-de-conta com as duas versões.
   Recebe: o — {estraga: (url, n) → estado ou nada, chega: a partir de que pedido à versão a nova responde}.
   Devolve: {pedir, pedidos}. */
function ambienteFalso({ estraga = () => 0, chega = 0 } = {}) {
  const pedidos = [];
  let versoes = 0;
  return {
    pedidos,
    pedir: async (url, o) => {
      pedidos.push({ url, ...o });
      const u = new URL(url);
      if (u.pathname === '/versao.json') return { status: 200, texto: JSON.stringify({ versao: 1, publicacao: versoes++ >= chega ? 'marca' : 'outra' }) };
      const s = sondas('https://app.rendorium.com').find((x) => x.url === url && x.metodo === o.metodo);
      return { status: estraga(u.pathname, pedidos.length) || s.espera, texto: '' };
    },
  };
}
const provarCom = (a, mais) => provar({ base: 'https://app.rendorium.com', marca: 'marca', cabecalhos: cabecalhoDaVersao('gestor-imobiliario', NOVA), pedir: a.pedir, dormir: async () => {}, voltas: 6, tentativas: 10, intervalo: 1, ...mais });

describe('KAN-475: as provas a 0 %', () => {
  test('todos os pedidos levam o cabeçalho da versão nova, e nenhum leva sessão nem escreve', async () => {
    const a = ambienteFalso();
    const r = await provarCom(a);
    assert.equal(r.ok, true);
    assert.ok(r.pedidos >= 30, 'dezenas de pedidos (' + r.pedidos + ')');
    for (const p of a.pedidos) assert.deepEqual(p.cabecalhos, { 'Cloudflare-Workers-Version-Overrides': 'gestor-imobiliario="' + NOVA + '"' });
    assert.deepEqual([...new Set(a.pedidos.filter((p) => p.metodo !== 'GET').map((p) => p.metodo + ' ' + new URL(p.url).pathname))], ['POST /api/sync'], 'o único que não é um GET é o sync sem sessão');
  });

  test('o sync e o estado sem sessão acabam no 401, sem uma única escrita na base', async () => {
    const { ambiente, pedir } = await import('./lib/api.js');
    const { handleApi } = await import('../worker/src/api.js');
    assert.ok(pedir, 'controlo');
    const env = ambiente();
    const antes = env.DB._db.prepare('SELECT total_changes() AS n').get().n;
    for (const s of sondas('https://app.rendorium.com').filter((x) => x.url.includes('/api/'))) {
      const r = await handleApi(new Request(s.url, { method: s.metodo }), env, { waitUntil() {} });
      assert.equal(r.status, s.espera, s.url);
    }
    assert.equal(env.DB._db.prepare('SELECT total_changes() AS n').get().n, antes, 'nem contas, nem limites, nem rasto, nem pedidos');
  });

  test('enquanto a versão nova não chega, espera: não prova a antiga a pensar que é a nova', async () => {
    assert.equal((await provarCom(ambienteFalso({ chega: 4 }))).ok, true);
    const nunca = await provarCom(ambienteFalso({ chega: 999 }));
    assert.equal(nunca.ok, false);
    assert.equal(nunca.pedidos, 0);
  });

  test('uma rota que dá 500 chumba; um tropeção isolado não', async () => {
    const mau = await provarCom(ambienteFalso({ estraga: (p) => (p === '/api/auth/config' ? 500 : 0) }));
    assert.equal(mau.ok, false);
    assert.match(mau.porque, /\/api\/auth\/config deu 500 em vez de 200 \(6 vezes\)/);
    let uma = false;
    assert.equal((await provarCom(ambienteFalso({ estraga: (p) => { if (p === '/' && !uma) { uma = true; return 502; } return 0; } }))).ok, true);
  });

  test('no dev as mesmas rotas esperam o 404 da porta, e a montra, que o dev não tem, fica de fora', () => {
    const d = sondas('https://dev.rendorium.com');
    assert.ok(d.every((s) => s.url.startsWith('https://dev.rendorium.com/')));
    assert.equal(d.find((s) => s.url.endsWith('/api/state')).espera, 404);
    assert.equal(d.find((s) => s.url.endsWith('/api/auth/config')).espera, 200);
  });
});

const graphql = (linhas) => ({ data: { viewer: { accounts: [{ workersInvocationsAdaptive: linhas.map(([scriptVersion, requests, errors]) => ({ sum: { requests, errors }, dimensions: { scriptVersion } })) }] } }, errors: null });
const erro = (id, requestId, source = {}) => ({ source, $metadata: { requestId, level: 'error' }, $workers: { scriptVersion: { id } } });
const registos = (evs) => ({ success: true, result: { events: { count: evs.length, events: evs } } });

describe('KAN-475: as leituras', () => {
  const o = (g, l) => ({ conta: 'c', worker: 'w', token: 't', pedirJson: async (url) => (/graphql$/.test(url) ? g : l) });
  const DIA = 86400000;

  test('junta os pedidos de uma versão e os pedidos dela que deixaram um erro', async () => {
    const t = await lerTaxas(o({ estado: 200, corpo: graphql([[ANTIGA, 60, 0], [ANTIGA, 40, 1], [NOVA, 30, 0]]) },
      { estado: 200, corpo: registos([erro(NOVA, 'r1'), erro(NOVA, 'r1', { relato: 'server' }), erro(NOVA, 'r2')]) }), 0, DIA, [ANTIGA, NOVA]);
    assert.deepEqual(t.get(ANTIGA), m(100, 1), 'o que ninguém apanhou conta, mesmo sem registo');
    assert.deepEqual(t.get(NOVA), m(30, 2), 'duas linhas do mesmo pedido são um erro');
  });

  test('os erros contam-se até uns segundos antes: os pedidos deles ainda não chegaram à contagem', async () => {
    const janelas = [];
    const ver = { conta: 'c', worker: 'w', token: 't', pedirJson: async (url, _t, corpo) => {
      if (url.endsWith('/graphql')) { janelas.push(Date.parse(corpo.variables.ate)); return { estado: 200, corpo: graphql([]) }; }
      janelas.push(corpo.timeframe); return { estado: 200, corpo: registos([]) };
    } };
    await lerTaxas(ver, 0, 90000, [NOVA]);
    assert.deepEqual(janelas, [90000, { from: 0, to: 90000 - ATRASO_DOS_PEDIDOS }]);
    await lerTaxas(ver, 0, 5000, [NOVA]);
    assert.ok(janelas[3].to > janelas[3].from, 'logo a seguir ao deploy a janela não fica ao contrário');
  });

  test('o que a app, as pessoas e os limites relatam não conta: de fora não se faz recuar um deploy', () => {
    assert.equal(errosPorVersao(['client', 'user', 'seguranca'].map((relato, i) => erro(NOVA, 'r' + i, { relato }))).size, 0);
    assert.equal(errosPorVersao([erro(NOVA, 'r', { relato: 'infra' })]).get(NOVA), 1);
  });

  test('uma recusa, uma resposta estranha ou ids que não batem são uma leitura falhada, nunca «zero erros»', async () => {
    const bom = { estado: 200, corpo: registos([]) };
    await assert.rejects(lerTaxas(o({ estado: 403, corpo: null }, bom), 0, DIA, [ANTIGA]), /Account Analytics/);
    await assert.rejects(lerTaxas(o({ estado: 200, corpo: graphql([[ANTIGA, 5, 0]]) }, { estado: 403, corpo: null }), 0, DIA, [ANTIGA]), /Workers Observability/);
    await assert.rejects(lerTaxas(o({ estado: 200, corpo: graphql([['v1', 5, 0]]) }, bom), 0, DIA, [ANTIGA, NOVA]), /nenhum com o id/);
    assert.throws(() => pedidosPorVersao({ data: null, errors: [{ message: 'unknown field' }] }), /unknown field/);
    assert.throws(() => pedidosPorVersao({}), /não traz os pedidos/);
  });
});

/* Corre a vigia num relógio que só anda quando se dorme.
   Recebe: leituras — o que cada leitura devolve (um Error lança); a última repete-se. Devolve: promessa do resultado, com gasto (ms). */
async function vigiaCom(leituras) {
  let agora = 0, i = 0;
  const r = await vigiar({ antiga: m(1000, 0), duracao: 180000, intervalo: 20000, escrever: () => {}, agora: () => agora, dormir: async (ms) => { agora += ms; },
    ler: async () => { const x = leituras[Math.min(i++, leituras.length - 1)]; if (x instanceof Error) throw x; return x; } });
  return { ...r, gasto: agora };
}

describe('KAN-475: a vigia', () => {
  test('recua logo que a taxa sobe, sem esperar pelo fim', async () => {
    const r = await vigiaCom([m(5, 0), m(40, 8)]);
    assert.equal(r.acao, 'recuar');
    assert.ok(r.gasto < 60000);
  });

  test('uma leitura que falha no fim repete-se, e a seguinte ainda faz recuar', async () => {
    const r = await vigiaCom([...Array(9).fill(m(5, 0)), new Error('fora'), m(40, 8)]);
    assert.equal(r.acao, 'recuar');
    assert.ok(r.gasto > 180000 && r.gasto < 200000, 'espera só mais uns segundos: ' + r.gasto);
  });

  test('sem erros espera os três minutos todos e passa', async () => {
    const r = await vigiaCom([m(50, 0)]);
    assert.equal(r.acao, 'passar');
    assert.equal(r.gasto, 180000);
  });

  test('uma leitura falhada a meio não decide; se falhar sempre, acaba em «sem-leitura» e não fica presa', async () => {
    assert.equal((await vigiaCom([new Error('HTTP 500'), m(50, 0)])).acao, 'passar');
    const r = await vigiaCom([new Error('HTTP 500')]);
    assert.equal(r.acao, 'sem-leitura');
    assert.ok(r.gasto <= 200000);
  });
});

/* Os passos do deploy.yml, pelo nome, com o texto de cada um. Devolve: [{nome, texto}]. */
const PASSOS = ler('.github/workflows/deploy.yml').split(/\n(?= {6}- )/).slice(1).map((t) => ({ nome: (t.match(/^ {6}- name: (.*)$/m) || [])[1] || '', texto: t.split('\n').filter((l) => !/^\s*#/.test(l)).join('\n') }));
const i = (nome) => { const k = PASSOS.findIndex((p) => p.nome === nome); assert.ok(k >= 0, 'há o passo «' + nome + '»'); return k; };
const passo = (nome) => PASSOS[i(nome)].texto;

describe('KAN-475: os passos do deploy', () => {
  const ORDEM = ['Aplicar migrações D1', 'Gerar a versao', 'Marcar a versão deste deploy', 'Juntar os segredos', 'Publicar o worker e os segredos', 'Provar a versão nova antes de alguém a receber',
    'Ler a taxa de erro da versão anterior', 'Passar a versão nova a 100 %', 'Confirmar que a publicação responde', 'Vigiar a taxa de erro da versão nova', 'Recuar para a versão anterior',
    'Aplicar as rotinas e os domínios', 'Marcar o que está em produção', 'Dizer que a vigia não conseguiu ler', 'Avisar quem programa se isto falhou'];

  test('por esta ordem: a etiqueta só se move depois da vigia, e as rotinas também', () => {
    const k = ORDEM.map(i);
    assert.deepEqual(k, [...k].sort((a, b) => a - b));
  });

  test('a nova só recebe pessoas de uma vez, e depois das provas: nunca uma parte delas', () => {
    const todos = PASSOS.map((p) => p.texto).join('\n');
    assert.deepEqual([...todos.matchAll(/@(\d+)%/g)].map((x) => x[1]), ['100', '0', '100']);
    assert.match(passo('Publicar o worker e os segredos'), /npx wrangler versions deploy "\$anterior@100%" "\$nova@0%" --yes/);
    assert.match(passo('Passar a versão nova a 100 %'), /npx wrangler versions deploy "\$NOVA@100%" --yes/);
    assert.doesNotMatch(todos, /npx wrangler deploy /, 'o wrangler deploy punha-a logo a 100 %');
  });

  test('recua para a versão que estava a servir, dita pelo id, em cada caso em que se sabe que a nova não serve', () => {
    const p = passo('Recuar para a versão anterior');
    for (const c of ["steps.provar.outcome == 'failure'", "steps.ler.outcome == 'failure'", "steps.passar.outcome == 'failure'", "steps.confirmar.outputs.veredicto == 'avaria'", "steps.vigiar.outputs.veredicto == 'recuar'"]) assert.ok(p.includes(c), c);
    assert.doesNotMatch(p, /sem-leitura|sem-resposta|outra-versao/, 'sem saber, não recua');
    assert.match(p, /ANTERIOR: \$\{\{ steps\.publicar\.outputs\.anterior \}\}/);
    assert.match(p, /npx wrangler rollback [^\n]*"\$ANTERIOR"/);
  });

  test('cada passo novo tem tempo máximo', () => {
    for (const n of ['Publicar o worker e os segredos', 'Provar a versão nova antes de alguém a receber', 'Ler a taxa de erro da versão anterior', 'Passar a versão nova a 100 %', 'Vigiar a taxa de erro da versão nova', 'Recuar para a versão anterior', 'Aplicar as rotinas e os domínios']) {
      assert.match(passo(n), /^ {8}timeout-minutes: [1-8]$/m, n);
    }
  });

  test('a taxa lê-se com o token que só lê, e as provas não levam token nenhum', () => {
    for (const n of ['Ler a taxa de erro da versão anterior', 'Vigiar a taxa de erro da versão nova']) {
      assert.match(passo(n), /secrets\.CF_ANALYTICS_TOKEN/);
      assert.doesNotMatch(passo(n), /CLOUDFLARE_API_TOKEN/);
    }
    assert.doesNotMatch(passo('Provar a versão nova antes de alguém a receber'), /secrets\./);
  });

  test('o dev salta a vigia, a não ser num ensaio; e há um deploy de cada vez por ambiente', () => {
    assert.match(passo('Ler a taxa de erro da versão anterior'), /^ {8}if: env\.IS_PROD \|\| inputs\.ensaio$/m);
    assert.match(passo('Vigiar a taxa de erro da versão nova'), /^ {8}if: steps\.ler\.outputs\.leitura == 'ok'$/m);
    assert.match(ler('.github/workflows/deploy.yml'), /group: deploy-\$\{\{ github\.ref_name == 'main' && inputs\.ambiente != 'dev' && 'producao' \|\| 'dev' \}\}/);
  });

  test('a versão anterior continua a servir com a base já migrada: nenhuma migração tira ou muda o nome ao que ela lê', () => {
    for (const pasta of ['migrations/', 'migrations-equipa/']) {
      for (const f of readdirSync(new URL(pasta, RAIZ)).filter((x) => x.endsWith('.sql'))) {
        // a 0008 apagou a tabela reports, há muito tempo; daí para a frente, nada
        if (f.startsWith('0008_')) continue;
        const sql = ler(pasta + f).replace(/--.*$/gm, '');
        assert.doesNotMatch(sql, /\bDROP\s+(TABLE|COLUMN)\b|\bRENAME\s+(TO|COLUMN)\b/i, f);
      }
    }
  });
});
