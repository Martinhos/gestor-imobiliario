// A cadeia de entrega (os workflows do GitHub) num repositório público: cada
// passo vê só o que precisa. O token da Cloudflare, que manda na conta
// inteira, vai só no env: dos passos que falam com a Cloudflare, nunca no do
// workflow nem no de um job, onde as ações de terceiros e o build o liam; as
// ações vão presas pelo SHA do commit (40 hex), com a versão num comentário
// para o Dependabot as continuar a subir; e o wrangler é o do
// package-lock.json, nunca um «npx wrangler@…» que traz a versão do dia
// (KAN-448).
//
// Os workflows não se correm aqui: leem-se como quem os vai correr.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const RAIZ = new URL('../', import.meta.url);

// Recebe: p — caminho relativo à raiz do repositório.
// Devolve: o texto do ficheiro, com os fins de linha normalizados para \n.
const ler = (p) => readFileSync(new URL(p, RAIZ), 'utf8').replace(/\r\n/g, '\n');

const PASTA = '.github/workflows/';
const NOMES = readdirSync(new URL(PASTA, RAIZ)).filter((f) => /\.ya?ml$/.test(f)).sort();
const WORKFLOWS = Object.fromEntries(NOMES.map((f) => [f, ler(PASTA + f)]));

// Recebe: l — uma linha do YAML. Devolve: true se é só um comentário (ou vazia).
const comentario = (l) => /^\s*(#|$)/.test(l);

/* Os passos de todos os jobs de um workflow, lidos do texto: cada «- » à
   indentação dos passos (6 espaços) abre um; dentro dele, as chaves (name,
   uses, if, run…) a 8 espaços, as variáveis do env: a 10, e o bloco do run.
   Recebe: yml — o texto do workflow.
   Devolve: array de {job, name, uses, run, env, texto} pela ordem do ficheiro. */
function passos(yml) {
  const linhas = yml.split('\n');
  const out = [];
  let job = null;
  let atual = null;
  let emSteps = false;
  for (let i = 0; i < linhas.length; i++) {
    const l = linhas[i];
    const j = l.match(/^ {2}([\w-]+):\s*$/);
    if (j) { job = j[1]; emSteps = false; atual = null; continue; }
    if (/^ {4}steps:\s*$/.test(l)) { emSteps = true; atual = null; continue; }
    if (/^ {0,4}\S/.test(l) && !comentario(l)) { emSteps = false; atual = null; continue; }
    if (!emSteps) continue;
    if (/^ {6}- /.test(l)) { atual = { job, env: {}, linhas: [] }; out.push(atual); }
    if (atual) atual.linhas.push(l);
  }
  return out.map((p) => {
    const t = p.linhas;
    for (let k = 0; k < t.length; k++) {
      const m = t[k].match(/^(?: {6}- | {8})([\w-]+):\s*(.*)$/);
      if (!m) continue;
      if (m[1] === 'env' && !m[2]) {
        for (let n = k + 1; n < t.length && (/^ {10}/.test(t[n]) || !t[n].trim()); n++) {
          const v = t[n].match(/^ {10}([\w-]+):\s*(.*)$/);
          if (v) p.env[v[1]] = v[2].trim();
        }
      } else if (m[1] === 'run' && /^[|>]-?$/.test(m[2])) {
        const bloco = [];
        for (let n = k + 1; n < t.length && (/^ {10}/.test(t[n]) || !t[n].trim()); n++) bloco.push(t[n].slice(10));
        p.run = bloco.join('\n').replace(/\s+$/, '');
      } else if (p[m[1]] === undefined) {
        p[m[1]] = m[2].trim();
      }
    }
    p.texto = t.join('\n');
    delete p.linhas;
    return p;
  });
}

const TOKEN = /\bsecrets\.CLOUDFLARE_API_TOKEN\b/;

// Recebe: p — um passo. Devolve: true se o env: do passo leva o token.
const levaToken = (p) => Object.values(p.env).some((v) => TOKEN.test(v));

/* O que fala com a Cloudflare: o wrangler fora do modo local, o terraform
   (que lê o token do ambiente) e a API dela. O «wrangler dev --local» e as
   migrações «--local» do percurso não precisam de credenciais. */
const FALA_COM_A_CLOUDFLARE = /\bnpx wrangler (?!dev\b)(?![^\n]*--local)|\bterraform (?:init|plan|apply)\b|api\.cloudflare\.com/;

describe('as ações dos workflows vão presas por SHA (KAN-448)', () => {
  test('todos os uses: levam o SHA de 40 hex do commit e a versão num comentário', () => {
    assert.ok(NOMES.length >= 5, 'leram-se os workflows (' + NOMES.join(', ') + ')');
    const maus = [];
    let n = 0;
    for (const [f, yml] of Object.entries(WORKFLOWS)) {
      for (const l of yml.split('\n')) {
        const m = l.match(/^\s*(?:- )?uses:\s*(.*)$/);
        if (!m) continue;
        n++;
        if (m[1].startsWith('./')) continue;     // uma ação do próprio repositório vem com o commit
        if (!/^[\w.-]+\/[\w./-]+@[0-9a-f]{40} # v\d+\.\d+\.\d+$/.test(m[1])) maus.push(f + ': ' + m[1]);
      }
    }
    assert.ok(n >= 14, 'leram-se as ações (' + n + ')');
    assert.deepEqual(maus, [], 'uma etiqueta move-se, um SHA não');
  });

  test('o gradle/actions continua na v5 (a v6 tem outros termos), agora preso', () => {
    assert.match(WORKFLOWS['deploy.yml'], /uses: gradle\/actions\/setup-gradle@[0-9a-f]{40} # v5\.\d+\.\d+$/m);
  });
});

describe('o token da Cloudflare só no passo que o usa (KAN-448)', () => {
  test('nunca no env: do workflow nem no de um job: todos os que o leem são env: de um passo', () => {
    for (const [f, yml] of Object.entries(WORKFLOWS)) {
      const total = yml.split('\n').filter((l) => !comentario(l) && TOKEN.test(l)).length;
      const emPassos = passos(yml).reduce((s, p) => s + Object.values(p.env).filter((v) => TOKEN.test(v)).length, 0);
      assert.equal(emPassos, total, f + ': o token aparece ' + total + ' vez(es), e só ' + emPassos + ' no env: de um passo');
      assert.doesNotMatch(yml, /^ {0,4}env:\s*\n(?:(?: {2,6}#.*| {2,6}[\w-]+:.*)\n)*? {2,6}[\w-]+:.*secrets\.CLOUDFLARE_API_TOKEN/m,
        f + ': um env: do workflow ou do job com o token');
    }
  });

  test('nenhuma ação de terceiros o recebe, e nenhum script o passa aos passos seguintes', () => {
    for (const [f, yml] of Object.entries(WORKFLOWS)) {
      for (const p of passos(yml)) {
        if (p.uses) assert.doesNotMatch(p.texto, TOKEN, f + ': a ação ' + p.uses + ' recebe o token');
        assert.doesNotMatch(p.run || '', /CLOUDFLARE_API_TOKEN|secrets\./, f + ': «' + (p.name || p.uses) + '» mexe no token dentro do script');
      }
    }
  });

  test('cada passo que fala com a Cloudflare tem o token, e só esses o têm', () => {
    const comToken = {};
    for (const [f, yml] of Object.entries(WORKFLOWS)) {
      for (const p of passos(yml)) {
        const fala = FALA_COM_A_CLOUDFLARE.test(p.run || '');
        if (fala) assert.ok(levaToken(p), f + ': «' + p.name + '» fala com a Cloudflare e não tem o token');
        if (levaToken(p)) {
          assert.ok(fala, f + ': «' + (p.name || p.uses) + '» tem o token e não fala com a Cloudflare');
          (comToken[f] = comToken[f] || []).push(p.name);
        }
      }
    }
    assert.deepEqual(comToken, {
      'deploy.yml': ['Trazer o estado do terraform', 'Terraform', 'Guardar o estado do terraform no R2',
        'Aplicar migrações D1', 'Publicar o worker e os segredos', 'Recuar para a versão anterior'],
      'limpar-dev.yml': ['Apagar as contas e o que lhes pertence'],
    }, 'os passos com o token, nem mais nem menos');
  });

  test('o wrangler que publica tem o id da conta com o token, e o terraform a variável dele', () => {
    for (const p of passos(WORKFLOWS['deploy.yml'])) {
      if (/\bnpx wrangler /.test(p.run || '')) {
        assert.match(p.env.CLOUDFLARE_ACCOUNT_ID || '', /^\$\{\{ secrets\.CLOUDFLARE_ACCOUNT_ID \}\}$/, '«' + p.name + '» tem o id da conta');
      }
      if (/\bterraform plan\b/.test(p.run || '')) {
        assert.match(p.env.TF_VAR_cloudflare_account_id || '', /secrets\.CLOUDFLARE_ACCOUNT_ID/, 'o terraform tem a conta');
      }
    }
    const junta = passos(WORKFLOWS['deploy.yml']).find((p) => p.name === 'Juntar os segredos');
    assert.match(junta.env.CF_ACCOUNT_ID || '', /secrets\.CLOUDFLARE_ACCOUNT_ID/, 'o worker de produção recebe o id da conta');
    assert.match(junta.run, /put CF_ACCOUNT_ID "\$CF_ACCOUNT_ID"/);
    assert.doesNotMatch(junta.texto, TOKEN, 'e nunca o token de deploy');
  });
});

describe('o wrangler dos workflows é o do package-lock.json (KAN-448)', () => {
  test('nenhum npx pede o wrangler por etiqueta ou versão, e o npm ci vem antes do primeiro', () => {
    const lock = JSON.parse(ler('package-lock.json'));
    assert.match((lock.packages['node_modules/wrangler'] || {}).version || '', /^\d+\.\d+\.\d+$/, 'o lock fixa a versão do wrangler');
    assert.ok(JSON.parse(ler('package.json')).devDependencies.wrangler, 'e o package.json declara-o');
    let usados = 0;
    for (const [f, yml] of Object.entries(WORKFLOWS)) {
      const codigo = yml.split('\n').filter((l) => !comentario(l)).join('\n');
      assert.doesNotMatch(codigo, /\bnpx\s+(?:-\S+\s+)*wrangler@/, f + ': um npx wrangler@… ignora o lock');
      const ps = passos(yml);
      const primeiro = ps.findIndex((p) => /\bnpx wrangler\b/.test(p.run || ''));
      if (primeiro < 0) continue;
      usados++;
      const ci = ps.findIndex((p) => /^npm ci\b/m.test(p.run || ''));
      assert.ok(ci >= 0 && ci < primeiro, f + ': o npm ci instala o wrangler do lock antes de o usar');
    }
    assert.ok(usados >= 2, 'o deploy e a interface usam o wrangler');
  });
});
