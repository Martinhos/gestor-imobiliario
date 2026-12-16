// A análise estática de segurança no CI (o Semgrep CE, KAN-477): o que se
// prende sem o Semgrep à mão.
//
// O gitleaks só procura segredos. O Semgrep procura os padrões perigosos da
// casa (o valor de um registo cru no HTML, que foi o XSS do KAN-462; o SQL da
// D1 montado com texto; o redirecionamento para um endereço do pedido; o
// postMessage sem origem; o eval) e algumas regras de JavaScript do conjunto
// público. O passo do testes.yml corre o semgrep --test das regras e a
// varredura da árvore, e trava com qualquer achado.
//
// Aqui confere-se, a ler os ficheiros: que o passo existe e está fixado à
// versão e ao digest da imagem, sem rede e sem métricas; que cada regra de
// .semgrep/ tem o ficheiro de casos dela, com um caso que acusa e um que não
// acusa; que o padrão do KAN-462 está nos casos, tal como estava antes da
// correção; que as regras copiadas dizem de onde vêm; e que ninguém cala uma
// regra com um nosemgrep no código.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';

const RAIZ = new URL('../', import.meta.url);

// Recebe: p — caminho relativo à raiz do repositório.
// Devolve: o texto do ficheiro, com os fins de linha normalizados para \n.
const lerTexto = (p) => readFileSync(new URL(p, RAIZ), 'utf8').replace(/\r\n/g, '\n');

/* Os ficheiros de uma pasta e das de dentro.
   Recebe: rel — a pasta, relativa à raiz, com a barra no fim.
   Devolve: os caminhos relativos à raiz, ordenados. */
function arvoreDe(rel) {
  const out = [];
  for (const nome of readdirSync(new URL(rel, RAIZ))) {
    const p = rel + nome;
    if (statSync(new URL(p, RAIZ)).isDirectory()) out.push(...arvoreDe(p + '/'));
    else out.push(p);
  }
  return out.sort();
}

/* O bloco de um passo do workflow, do «- name: …» até ao passo seguinte.
   Recebe: yml — o texto do workflow; nome — o name: do passo.
   Devolve: o texto do passo, ou null se não existe. */
function passoDoWorkflow(yml, nome) {
  const linhas = yml.split('\n');
  const i = linhas.findIndex((l) => l.trim() === '- name: ' + nome);
  if (i < 0) return null;
  let j = i + 1;
  while (j < linhas.length && !/^ {6}- /.test(linhas[j]) && !/^ {0,4}\S/.test(linhas[j])) j++;
  return linhas.slice(i, j).join('\n');
}

const TESTES_YML = lerTexto('.github/workflows/testes.yml');
const PASSO = passoDoWorkflow(TESTES_YML, 'Análise estática de segurança (Semgrep)');
const REGRAS = existsSync(new URL('.semgrep/', RAIZ)) ? arvoreDe('.semgrep/').filter((f) => /\.ya?ml$/.test(f)) : [];

/* Os ids das regras de um ficheiro de regras.
   Recebe: yml — o texto do ficheiro.
   Devolve: os ids, pela ordem. */
const idsDasRegras = (yml) => [...yml.matchAll(/^\s*- id:\s*([\w.-]+)\s*$/gm)].map((m) => m[1]);

describe('o passo do Semgrep no testes.yml', () => {
  test('existe, ao lado do gitleaks, e corre as duas coisas: o semgrep --test e a varredura que trava', () => {
    assert.ok(PASSO, 'falta o passo «Análise estática de segurança (Semgrep)»');
    assert.ok(TESTES_YML.indexOf('- name: Procurar segredos na árvore') < TESTES_YML.indexOf('- name: Análise estática de segurança (Semgrep)'),
      'fica a seguir ao gitleaks');
    assert.match(PASSO, /semgrep --test\b[^\n]*\.semgrep\//, 'o semgrep --test das regras');
    assert.match(PASSO, /semgrep scan\b[^\n]*--config \.semgrep\//, 'a varredura com as regras do repositório');
    assert.match(PASSO, /semgrep scan\b[^\n]*--error\b/, 'a varredura trava com qualquer achado (--error)');
  });

  test('a imagem vai fixada à versão e ao digest, e nada se vai buscar a um registo de fora', () => {
    const m = PASSO.match(/semgrep\/semgrep:(\d+\.\d+\.\d+)@sha256:([0-9a-f]{64})\b/);
    assert.ok(m, 'a imagem semgrep/semgrep:<versão>@sha256:<digest>');
    // uma só imagem, e sempre pelo digest
    const imagens = [...PASSO.matchAll(/semgrep\/semgrep[:@][^\s"']*/g)].map((x) => x[0]);
    assert.ok(imagens.length > 0 && imagens.every((x) => x === imagens[0]), 'uma só imagem: ' + imagens.join(', '));
    assert.doesNotMatch(PASSO, /--config[= ](?!\.semgrep\/)/, 'as regras são só as de .semgrep/ (nada de p/…, auto ou r/…)');
    assert.doesNotMatch(PASSO, /semgrep (login|ci)\b/, 'sem login nem semgrep ci');
  });

  test('o código não sai do runner: sem rede no contentor e sem métricas', () => {
    assert.match(PASSO, /docker run\b[^\n]*--network[= ]none\b/, 'o contentor corre sem rede');
    const corridas = PASSO.match(/semgrep (--test|scan)\b[^\n]*/g) || [];
    assert.equal(corridas.length, 2);
    for (const c of corridas) assert.match(c, /--metrics=off\b/, 'métricas desligadas: ' + c);
  });
});

describe('as regras de .semgrep/', () => {
  // as regras copiadas vêm com os casos delas tal como estão no conjunto
  // público (alguns sem «ok:»); as da casa têm sempre os dois, e os «ok:» são
  // as exceções legítimas da casa
  test('cada ficheiro de regras tem o ficheiro de casos, e cada regra um caso que acusa (e, nas da casa, um que não)', () => {
    assert.ok(REGRAS.length >= 5, 'as regras da casa e as públicas: ' + REGRAS.join(', '));
    const faltas = [];
    for (const f of REGRAS) {
      const casos = f.replace(/\.ya?ml$/, '.js');
      if (!existsSync(new URL(casos, RAIZ))) { faltas.push(f + ': sem ' + casos); continue; }
      const js = lerTexto(casos);
      const ids = idsDasRegras(lerTexto(f));
      if (!ids.length) faltas.push(f + ': sem regras');
      for (const id of ids) {
        if (!new RegExp('ruleid:\\s*' + id.replace(/[.-]/g, '\\$&') + '\\b').test(js)) faltas.push(casos + ': sem «ruleid: ' + id + '»');
        if (f.startsWith('.semgrep/casa/') && !new RegExp('\\bok:\\s*' + id.replace(/[.-]/g, '\\$&') + '\\b').test(js)) {
          faltas.push(casos + ': sem «ok: ' + id + '»');
        }
      }
    }
    assert.deepEqual(faltas, []);
  });

  test('as regras da casa cobrem o que o cartão pede', () => {
    const ids = REGRAS.filter((f) => f.startsWith('.semgrep/casa/')).flatMap((f) => idsDasRegras(lerTexto(f)));
    for (const id of ['casa-html-value-sem-esc', 'casa-html-id-ou-dec-sem-esc', 'casa-innerhtml-sem-esc',
      'casa-d1-prepare-com-texto', 'casa-redirecionamento-aberto', 'casa-postmessage-qualquer-origem',
      'casa-mensagem-sem-origem', 'casa-codigo-de-texto']) {
      assert.ok(ids.includes(id), 'falta a regra ' + id);
    }
  });

  test('o padrão do KAN-462 está nos casos, tal como estava antes da correção, e acusa', () => {
    const js = lerTexto('.semgrep/casa/html-sem-esc.js');
    const linhas = js.split('\n');
    // linhas do commit anterior a 606fe49 (web/app/imovel.js e web/app/movimento.js)
    const antes = [
      ['value="${p.purchaseDate||\'\'}"', 'casa-html-value-sem-esc'],
      ['data-click="delLoan(\'${l.id}\')"', 'casa-html-id-ou-dec-sem-esc'],
      ['id="l_name_${l.id}"', 'casa-html-id-ou-dec-sem-esc'],
      ['value="${l.rate?dec(l.rate):\'\'}"', 'casa-html-value-sem-esc'],
      ['value="${t.retencao?dec(t.retencao):\'\'}"', 'casa-html-value-sem-esc'],
    ];
    for (const [pedaco, id] of antes) {
      const i = linhas.findIndex((l) => l.includes(pedaco));
      assert.ok(i > 0, 'falta o caso do KAN-462: ' + pedaco);
      assert.match(linhas[i - 1], new RegExp('ruleid:\\s*' + id + '\\b'), 'o caso ' + pedaco + ' tem de acusar (' + id + ')');
    }
    assert.match(js, /KAN-462/);
  });

  test('as regras copiadas do conjunto público dizem de onde vêm, de que commit, e trazem o aviso da licença', () => {
    const publicas = REGRAS.filter((f) => f.startsWith('.semgrep/publicas/'));
    assert.ok(publicas.length > 0);
    assert.ok(existsSync(new URL('.semgrep/publicas/LICENSE', RAIZ)), 'o aviso da licença');
    assert.match(lerTexto('.semgrep/publicas/LICENSE'), /Semgrep Rules License/);
    for (const f of publicas) {
      const yml = lerTexto(f);
      assert.match(yml, /^# Copiada de github\.com\/semgrep\/semgrep-rules, javascript\/[\w/-]+\.yaml,\n# no commit [0-9a-f]{40}/, f);
      assert.match(yml, /Semgrep Rules License v1\.0/, f);
    }
  });
});

describe('o que a varredura lê', () => {
  test('o .semgrepignore não deixa de fora o código que chega a uma pessoa', () => {
    const ign = lerTexto('.semgrepignore').split('\n').filter((l) => l.trim() && !l.startsWith('#'));
    for (const l of ign) assert.doesNotMatch(l.trim(), /^\/?(web|worker|scripts)(\/|$)/, 'fica de fora: ' + l);
    assert.ok(ign.includes('.semgrep/'), 'os casos das regras ficam de fora da varredura');
  });

  test('ninguém cala uma regra com um nosemgrep: as exceções vivem nas regras, pelo nome', () => {
    // O worker/src/docs-gerados.js é a documentação embrulhada (scripts/gerar-docs.js), fora do git e da varredura:
    // os docs podem falar do nosemgrep sem calar nada.
    const codigo = [...arvoreDe('web/'), ...arvoreDe('worker/'), ...arvoreDe('scripts/')]
      .filter((f) => /\.(m?js|cjs|html)$/.test(f) && f !== 'worker/src/docs-gerados.js');
    const calados = codigo.filter((f) => /nosemgrep/.test(lerTexto(f)));
    assert.deepEqual(calados, []);
  });
});
