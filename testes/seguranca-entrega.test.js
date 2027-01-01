// A cadeia de entrega (os workflows do GitHub) num repositório público: cada
// passo vê só o que precisa. O token da Cloudflare, que manda na conta
// inteira, vai só no env: dos passos que falam com a Cloudflare, nunca no do
// workflow nem no de um job, onde as ações de terceiros e o build o liam; as
// ações vão presas pelo SHA do commit (40 hex), com a versão num comentário
// para o Dependabot as continuar a subir; e o wrangler é o do
// package-lock.json, nunca um «npx wrangler@…» que traz a versão do dia
// (KAN-448). E o estado do terraform não se lê do repositório (KAN-369): o
// limpar-dev acha a base de dev pelo nome na API da Cloudflare, e o deploy
// traz o estado do R2; o que ainda venha versionado no checkout só vale de
// passagem, e vai para o R2 quando o R2 diz que não o tem.
//
// Os workflows não se correm aqui: leem-se como quem os vai correr. O bash e
// o Python que decidem sem a Cloudflare correm-se a sério, com um npx falso e
// respostas da API escritas à mão.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, writeFileSync, mkdirSync, mkdtempSync, rmSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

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
    assert.ok(n >= 13, 'leram-se as ações (' + n + ')');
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
        'Achar a base da equipa', 'Aplicar migrações D1', 'Publicar o worker e os segredos',
        'Passar a versão nova a 100 %', 'Recuar para a versão anterior', 'Aplicar as rotinas e os domínios'],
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

/* Um programa que responda a «--version» com 0, de uma lista de candidatos.
   Recebe: nomes — os candidatos, por ordem; args — os argumentos da prova.
   Devolve: o primeiro que respondeu, ou null. */
function primeiroQueCorre(nomes, args) {
  for (const n of nomes) {
    const r = spawnSync(n, args, { encoding: 'utf8' });
    if (r.status === 0 && (r.stdout || r.stderr)) return n;
  }
  return null;
}
const PYTHON = primeiroQueCorre(['python3', 'python'], ['--version']);
/* O bash que tem o node à mão: no CI o do sistema; no Windows o do Git (o
   «bash» do PATH pode ser o do WSL, que não vê o node do Windows). */
const BASH = primeiroQueCorre(process.platform === 'win32'
  ? [join(process.env.ProgramFiles || 'C:\\Program Files', 'Git', 'bin', 'bash.exe'), 'bash'] : ['bash'], ['-c', 'command -v node']);

// Recebe: p — um caminho do Windows ou do Unix. Devolve: o mesmo com barras para a frente.
const barra = (p) => p.replace(/\\/g, '/');

const LIMPAR = passos(WORKFLOWS['limpar-dev.yml']).find((p) => p.name === 'Apagar as contas e o que lhes pertence');
const ESCOLHE = (/<<'PY'\n([\s\S]*?)\nPY\n/.exec((LIMPAR && LIMPAR.run) || '') || [])[1];
const TRAZER = passos(WORKFLOWS['deploy.yml']).find((p) => p.name === 'Trazer o estado do terraform');

/* Corre o Python do limpar-dev que escolhe a base, com uma resposta da API.
   Recebe: resposta — o objeto que a API da Cloudflare devolveria.
   Devolve: {status, saida} — o código de saída e o que escreveu (o uuid). */
function escolher(resposta) {
  const r = spawnSync(PYTHON, ['-c', ESCOLHE, 'gestor-imobiliario-dev'], { input: JSON.stringify(resposta), encoding: 'utf8' });
  return { status: r.status, saida: (r.stdout || '').trim(), erro: r.stderr || '' };
}

/* Corre o bash do passo «Trazer o estado do terraform» numa pasta nova, com um
   npx falso que faz de wrangler e escreve num registo cada chamada.
   Recebe: o — {local: o estado que vem no checkout (ou nada), r2: o que o R2
   tem (ou nada), r2Erro: o R2 responde com um erro que não é «não existe»,
   putFalha: o put falha, semEstado: o valor do SEM_ESTADO}.
   Devolve: {status, saida, estado, chamadas} — o código de saída, o que
   escreveu, o estado local no fim (ou null) e as chamadas ao wrangler. */
function trazer(o) {
  const tmp = mkdtempSync(join(tmpdir(), 'estado-tf-'));
  try {
    mkdirSync(join(tmp, 'terraform'));
    mkdirSync(join(tmp, 'bin'));
    if (o.local) writeFileSync(join(tmp, 'terraform', 'terraform.tfstate'), o.local);
    writeFileSync(join(tmp, 'bin', 'npx'), [
      '#!/bin/sh',
      'echo "$*" >> "$NPX_REGISTO"',
      'case "$*" in',
      '  *"object get"*)',
      '    f=""; antes=""; for a in "$@"; do [ "$antes" = "--file" ] && f="$a"; antes="$a"; done',
      '    if [ -n "$R2_TEM" ]; then printf "%s" "$R2_TEM" > "$f"; exit 0; fi',
      '    if [ -n "$R2_ERRO" ]; then echo "Authentication error [code: 10000]"; exit 1; fi',
      '    : > "$f"; echo "The specified key does not exist."; exit 1 ;;',
      '  *"object put"*) [ -n "$PUT_FALHA" ] && exit 1; exit 0 ;;',
      '  *"bucket create"*) exit 1 ;;',
      'esac',
      'exit 0',
    ].join('\n') + '\n', { mode: 0o755 }); // executável: no Linux, um npx sem o x salta-se e corre o verdadeiro
    const registo = join(tmp, 'npx.txt');
    writeFileSync(registo, '');
    const r = spawnSync(BASH, ['-eo', 'pipefail', '-c', TRAZER.run], {
      cwd: tmp,
      encoding: 'utf8',
      env: {
        ...process.env, PATH: barra(join(tmp, 'bin')) + ':' + process.env.PATH, RUNNER_TEMP: barra(tmp), TF_BALDE: 'balde',
        SEM_ESTADO: o.semEstado || '', NPX_REGISTO: barra(registo), R2_TEM: o.r2 || '', R2_ERRO: o.r2Erro ? '1' : '', PUT_FALHA: o.putFalha ? '1' : '',
      },
    });
    const f = join(tmp, 'terraform', 'terraform.tfstate');
    return {
      status: r.status,
      saida: (r.stdout || '') + (r.stderr || ''),
      estado: existsSync(f) ? readFileSync(f, 'utf8') : null,
      chamadas: readFileSync(registo, 'utf8').split('\n').filter(Boolean),
    };
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

describe('o estado do terraform não se lê do repositório, que é público (KAN-369)', () => {
  test('só o deploy toca no terraform.tfstate, e o limpar-dev acha a base de dev pelo nome, na API', () => {
    for (const [f, yml] of Object.entries(WORKFLOWS)) {
      if (f === 'deploy.yml') continue;
      const codigo = yml.split('\n').filter((l) => !comentario(l)).join('\n');
      assert.doesNotMatch(codigo, /tfstate/, f + ' lê o estado do terraform');
    }
    assert.ok(LIMPAR, 'o limpar-dev tem o passo que apaga');
    assert.doesNotMatch(WORKFLOWS['limpar-dev.yml'], /uses: actions\/checkout/, 'e não precisa do repositório');
    assert.equal(LIMPAR.env.NOME_BD, 'gestor-imobiliario-dev', 'a base de dev, pelo nome');
    assert.match(ler('wrangler.toml'), /\[\[env\.dev\.d1_databases\]\][^[]*database_name = "gestor-imobiliario-dev"/, 'o mesmo nome do wrangler.toml');
    assert.match(ler('terraform/main.tf'), /"db_dev"[^}]*name\s*=\s*"\$\{var\.app_name\}-dev"/, 'e do terraform');
    assert.match(LIMPAR.run, /curl -sS --get "https:\/\/api\.cloudflare\.com\/client\/v4\/accounts\/\$CF_CONTA\/d1\/database"/);
    assert.match(LIMPAR.run, /--data-urlencode "name=\$NOME_BD"/);
    assert.match(LIMPAR.run, /python3 -c "\$ESCOLHE" "\$NOME_BD"\)/);
    assert.ok(ESCOLHE, 'o Python que escolhe a base está num heredoc PY');

    // no deploy, o do checkout só se olha no passo que traz o estado, antes do terraform
    const ps = passos(WORKFLOWS['deploy.yml']);
    const olham = ps.filter((p) => /-[sfe] terraform\/terraform\.tfstate|open\(['"]terraform\/terraform\.tfstate/.test(p.run || '')).map((p) => p.name);
    assert.deepEqual(olham, ['Trazer o estado do terraform'], 'só o passo que traz o estado olha para o do checkout');
    assert.ok(ps.indexOf(TRAZER) < ps.findIndex((p) => p.name === 'Terraform'), 'e traz-se antes de o terraform correr');
  });

  test('a escolha da base de dev, corrida: só a de nome igual, e tem de haver exatamente uma', { skip: PYTHON && ESCOLHE ? false : 'sem python' }, () => {
    const base = (nome, uuid) => ({ name: nome, uuid, version: 'production', created_at: '2026-08-31T23:32:12Z' });
    const certo = escolher({ success: true, errors: [], result: [base('gestor-imobiliario', 'PROD'), base('gestor-imobiliario-dev', 'DEV'), base('gestor-imobiliario-dev-copia', 'OUTRA')] });
    assert.equal(certo.status, 0, certo.erro);
    assert.equal(certo.saida, 'DEV', 'a de nome igual, nunca a de produção nem a parecida');

    assert.notEqual(escolher({ success: true, result: [base('gestor-imobiliario', 'PROD')] }).status, 0, 'sem a de dev, para');
    assert.notEqual(escolher({ success: true, result: [base('gestor-imobiliario-dev', 'A'), base('gestor-imobiliario-dev', 'B')] }).status, 0, 'duas com o mesmo nome, para');
    assert.notEqual(escolher({ success: false, errors: [{ code: 10000, message: 'Authentication error' }], result: null }).status, 0, 'um erro da API, para');
  });

  test('o deploy: o estado do R2 manda, e o do checkout só vale de passagem, a caminho do R2', { skip: BASH && TRAZER ? false : 'sem um bash com o node à mão' }, () => {
    const NO_R2 = '{"version":4,"serial":40}';
    const NO_GIT = '{"version":4,"serial":34}';
    const PUT = 'wrangler r2 object put balde/terraform.tfstate --file terraform/terraform.tfstate --remote';

    // o R2 tem-no: é esse que vale, e o do git, se ainda lá estiver, é para sair
    const r2 = trazer({ local: NO_GIT, r2: NO_R2 });
    assert.equal(r2.status, 0, r2.saida);
    assert.equal(r2.estado, NO_R2, 'o estado do R2 por cima do do checkout');
    assert.ok(!r2.chamadas.some((c) => /object put|bucket create/.test(c)), 'e não se escreve nada no R2');
    assert.match(r2.saida, /git rm --cached terraform\/terraform\.tfstate/, 'o aviso diz como o tirar do git');
    const so = trazer({ r2: NO_R2 });
    assert.equal(so.status, 0, so.saida);
    assert.equal(so.estado, NO_R2);
    assert.doesNotMatch(so.saida, /git rm/, 'sem ficheiro no git, sem aviso');

    // o R2 diz que não o tem e o checkout ainda o traz: vale o do checkout, e vai para o R2
    const passa = trazer({ local: NO_GIT });
    assert.equal(passa.status, 0, passa.saida);
    assert.equal(passa.estado, NO_GIT, 'o estado do checkout fica intacto');
    const criar = passa.chamadas.findIndex((c) => c === 'wrangler r2 bucket create balde');
    const por = passa.chamadas.indexOf(PUT);
    assert.ok(criar >= 0 && por > criar, 'cria o balde (se faltar) e põe lá o estado: ' + passa.chamadas.join(' | '));
    assert.match(passa.saida, /estado posto em r2:\/\/balde\/terraform\.tfstate/);

    // um erro que não é «não existe»: não se escreve por cima do que o R2 possa ter
    const erro = trazer({ local: NO_GIT, r2Erro: true });
    assert.equal(erro.status, 0, erro.saida);
    assert.equal(erro.estado, NO_GIT);
    assert.ok(!erro.chamadas.some((c) => /object put|bucket create/.test(c)), 'nada vai para o R2: ' + erro.chamadas.join(' | '));
    assert.match(erro.saida, /não se escreve lá nada/);

    // o put falha: o deploy segue com o do checkout, e o próximo tenta outra vez
    const falha = trazer({ local: NO_GIT, putFalha: true });
    assert.equal(falha.status, 0, falha.saida);
    assert.equal(falha.estado, NO_GIT);
    assert.match(falha.saida, /Não se conseguiu pôr o estado/);

    // sem estado em lado nenhum, para — a não ser que se peça de propósito
    const nada = trazer({});
    assert.equal(nada.status, 1, 'sem estado, o plano proporia criar tudo de novo');
    assert.ok(!nada.chamadas.some((c) => /object put/.test(c)), 'e não se põe nada no R2');
    assert.equal(trazer({ semEstado: 'true' }).status, 0, 'a não ser que se peça');
  });
});
