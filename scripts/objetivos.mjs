// Os objetivos da equipa, do lado do Claude: o script com que o Claude lê os
// pedidos de roadmap e de detalhe que a equipa faz no back office (secção
// Objetivos) e escreve os passos pedidos, nas tabelas da base da equipa
// (migrations-equipa/0001_objetivos.sql). As regras (os tetos, as datas, as
// dependências, a profundidade, o JSON do roadmap) vivem em
// worker/src/lib/objetivos.js, as mesmas das rotas (worker/src/rotas/
// objetivos.js); este script não as repete.
//
//   node scripts/objetivos.mjs pedidos [--json] [--local]
//   node scripts/objetivos.mjs ver <objetivo> [--json] [--local]
//   node scripts/objetivos.mjs escrever <objetivo> --ficheiro <roadmap.json> [--local]
//   node scripts/objetivos.mjs detalhar <passo> --ficheiro <subpassos.json> [--local]
//   node scripts/objetivos.mjs juntar [--de prod|dev] [--local]
//
// pedidos mostra o trabalho por fazer, com o contexto todo que quem escreve
// precisa: os objetivos vivos com um pedido de roadmap aberto e sem passos
// vivos (o dono, o título, a descrição, a data-alvo e os dias até lá, a nota
// do pedido e o intervalo em que os passos têm de caber) e os passos vivos de
// objetivos vivos com um pedido de detalhe (o objetivo, o caminho dos pais, o
// nível, as datas do passo, a nota dele, os irmãos e a nota do pedido). ver
// mostra um objetivo inteiro, em árvore (com --json, na forma Objetivo da
// rota GET /api/equipa/objetivos/:id). Os ids aceitam os primeiros 8
// caracteres (ou mais), quando só servem a um.
//
// escrever grava o roadmap de um objetivo a partir do JSON de
// lib/objetivos.js:confereRoadmap (nível 1; os passos cabem de hoje, em
// Lisboa, à data-alvo, ou não levam datas se o objetivo não tem data-alvo):
// recusa um objetivo removido, com passos vivos ou com a data-alvo já passada.
// detalhar grava os subpassos de um passo (o nível dele + 1; dentro das datas
// dele, ou sem datas): recusa um passo removido, de um objetivo removido, que
// já tem subpassos vivos ou que está no último nível. Os dois conferem tudo
// antes de escrever (uma recusa não chega ao wrangler) e escrevem numa só
// chamada, numa transação: os passos (autor 'claude', com o nome Claude), as
// ligações e o pedido limpo. Cada instrução leva a mesma guarda (o objetivo
// vivo, sem outros passos vivos onde se escreve, as datas que se leram, o
// teto de passos), por isso, se alguém mexeu no objetivo entre a leitura e a
// escrita, não fica nada. Depois relê os passos pelos uuids e diz quantos
// ficaram. A base da equipa não tem audit_log: o rasto de uma escrita do
// Claude são os próprios passos (autor 'claude' e o created_at).
//
// juntar copia para a base da equipa os objetivos que viviam na base de cada
// ambiente (a 0039, antes do KAN-555): lê os objetivos, os passos e as
// ligações da produção e do dev só com SELECT (o nome de quem escreveu cada
// passo sai do audit_log de lá, para a coluna autor_nome), escreve primeiro o
// que vai copiar e grava com INSERT OR IGNORE, por isso repete-se sem
// duplicar; depois relê e diz quantos ficaram. Com --de dev (ou --de prod)
// lê só essa: o dev passa a ler a base da equipa com o deploy do dev, e a
// produção só com o promove, e um objetivo copiado cedo de mais já não recebe
// o que se mudar depois na base antiga (o INSERT OR IGNORE não o volta a
// escrever). Com --local, a origem é a base isolada do ambiente
// (gestor-imobiliario na mesma pasta) e o destino a base isolada da equipa.
//
// Os objetivos vivem numa base só, a da equipa (gestor-imobiliario-equipa,
// a ligação EQUIPA_DB dos dois back offices; a decisão do Martinho,
// 2026-12-18): é o alvo por omissão, na Cloudflare. O --prod saiu, porque já
// não há objetivos da produção à parte. O --local é a base isolada da equipa
// (na pasta .wrangler/state-revisao, ou na de OBJETIVOS_PERSIST=<pasta>, como
// o KANBAN_PERSIST do scripts/kanban.mjs). O dev e a produção só se leem, e só
// no juntar (ORIGENS): confereEscrita recusa-os. O wrangler.toml do
// repositório tem PLACEHOLDER nos ids das bases remotas: o id vem de
// `wrangler d1 list --json` e vai num wrangler.toml temporário
// (configRemota), passado com -c. As leituras vão por --command (só SELECT);
// as escritas por --file, num ficheiro temporário. O SQL leva os valores lá
// dentro (kanban.mjs:instrucao, plicas dobradas) e passa pelo
// kanban.mjs:paraWrangler (o wrangler corta o primeiro «BEGIN TRANSACTION»).
// Com OBJETIVOS_VERBOSO=1, cada chamada ao wrangler é escrita no stderr antes
// de correr.

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { instrucao, paraWrangler, erroDoWrangler, pastaDaBaseIsolada, quando, soLeitura, ErroKanban } from './kanban.mjs';
import { comRepeticao, lerJsonDoWrangler, ErroTicket } from './ticket.mjs';
import { taparSaida } from '../worker/src/lib/tapar.js';
import {
  confereRoadmap, hojeEmLisboa, diasEntre, estadoDoPasso, progresso, nivelDoFilho, lerEtiquetas, MAX_NIVEIS, MAX_PASSOS,
} from '../worker/src/lib/objetivos.js';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WRANGLER = path.join(RAIZ, 'node_modules', 'wrangler', 'bin', 'wrangler.js');
// a pasta da base isolada (--local): a .wrangler/state-revisao, ou a de OBJETIVOS_PERSIST (relativa à raiz)
const PERSIST = pastaDaBaseIsolada(process.env.OBJETIVOS_PERSIST);
const PASTA_TEMP = path.join(os.tmpdir(), 'rendorium-objetivos');

export const COMANDOS = ['pedidos', 'ver', 'escrever', 'detalhar', 'juntar'];
// os dois sítios onde o script lê e escreve os objetivos, e só estes: a base da equipa e a isolada
export const ALVOS = {
  equipa: { nome: 'equipa', local: false, base: 'gestor-imobiliario-equipa' },
  local: { nome: 'local', local: true, base: 'gestor-imobiliario-equipa' },
};
// as bases dos ambientes, de onde o juntar copia os objetivos de antes do KAN-555: só se leem
export const ORIGENS = {
  prod: { nome: 'prod', local: false, base: 'gestor-imobiliario' },
  dev: { nome: 'dev', local: false, base: 'gestor-imobiliario-dev' },
  'local-ambiente': { nome: 'local-ambiente', local: true, base: 'gestor-imobiliario' },
};
// quem assina o que o script escreve
export const CLAUDE = { id: 'claude', nome: 'Claude' };
// um id dado na linha de comandos: o uuid inteiro ou os primeiros 8 caracteres (ou mais)
const RE_ID = /^[A-Za-z0-9-]{8,64}$/;
const NOMES_DOS_ESTADOS = { feito: 'feito', atrasado: 'atrasado', 'a-decorrer': 'a decorrer', 'por-fazer': 'por fazer' };

export const USO = [
  'Uso:',
  '  node scripts/objetivos.mjs pedidos [--json] [--local]',
  '  node scripts/objetivos.mjs ver <objetivo> [--json] [--local]',
  '  node scripts/objetivos.mjs escrever <objetivo> --ficheiro <roadmap.json> [--local]',
  '  node scripts/objetivos.mjs detalhar <passo> --ficheiro <subpassos.json> [--local]',
  '  node scripts/objetivos.mjs juntar [--de prod|dev] [--local]',
  '',
  'Os ids aceitam os primeiros 8 caracteres. O JSON: {"passos": [{"ref", "titulo", "nota", "inicio", "fim", "depende": [refs], "passos": [...]}]}',
  '(worker/src/lib/objetivos.js:confereRoadmap). Sem --local é a base da equipa na Cloudflare (gestor-imobiliario-equipa), a',
  'mesma dos dois back offices; com --local, a base isolada (.wrangler/state-revisao; OBJETIVOS_PERSIST=<pasta> muda-a).',
  'O juntar copia para lá os objetivos da produção e do dev (--de prod ou --de dev só os de uma; com --local, os da base isolada',
  'do ambiente), sem duplicar.',
].join('\n');

// O erro que a linha de comandos mostra sem pilha: a mensagem chega para agir.
export class ErroObjetivos extends Error {
  /* Recebe: mensagem — o que correu mal, em português, já com o que fazer;
     codigo (opcional) — o código de saída (1 por omissão, 2 nos argumentos).
     Devolve: o erro, com .codigo. */
  constructor(mensagem, codigo = 1) {
    super(mensagem);
    this.codigo = codigo;
  }
}

/* ------------------------- textos pequenos ------------------------------ */

/* «1 passo», «3 passos»: o plural certo.
   Recebe: n — a contagem; um — a forma singular; varios — a forma plural.
   Devolve: o texto com o número. */
function conta(n, um, varios) {
  return n + ' ' + (n === 1 ? um : varios);
}

/* Indenta um texto de várias linhas.
   Recebe: t — o texto; margem — o que vai à frente de cada linha.
   Devolve: o texto indentado. */
function indenta(t, margem) {
  return String(t).split('\n').map((l) => margem + l).join('\n');
}

/* Os primeiros 8 caracteres de um id, como se escreve na linha de comandos.
   Recebe: id — o id (texto).
   Devolve: o id curto. */
export function curto(id) {
  return String(id == null ? '' : id).slice(0, 8);
}

/* Os dias até à data-alvo, ditos para pessoas.
   Recebe: hoje — 'AAAA-MM-DD'; alvo — 'AAAA-MM-DD'.
   Devolve: «faltam 34 dias», «falta 1 dia», «é hoje», «passou há 1 dia», «passou há 5 dias». */
export function diasAte(hoje, alvo) {
  const n = diasEntre(hoje, alvo);
  if (n === 0) return 'é hoje';
  if (n > 0) return n === 1 ? 'falta 1 dia' : 'faltam ' + n + ' dias';
  return 'passou há ' + conta(-n, 'dia', 'dias');
}

/* As datas de um passo, numa linha.
   Recebe: p — {inicio, fim}.
   Devolve: «2026-12-11 a 2027-01-10», ou «sem datas». */
function datasDe(p) {
  return p.inicio && p.fim ? p.inicio + ' a ' + p.fim : 'sem datas';
}

/* O sufixo do alvo num comando sugerido.
   Recebe: a — o alvo.
   Devolve: '' ou ' --local'. */
function sufixoDoAlvo(a) {
  return a.nome === 'local' ? ' --local' : '';
}

/* ------------------------- argumentos ----------------------------------- */

// as opções de cada comando: as que são só um sinal, as que levam valor e os valores soltos que pede
const OPCOES = {
  pedidos: { sinais: ['--local', '--json'], valores: [], soltos: [] },
  ver: { sinais: ['--local', '--json'], valores: [], soltos: ['o id do objetivo'] },
  escrever: { sinais: ['--local'], valores: ['--ficheiro'], soltos: ['o id do objetivo'] },
  detalhar: { sinais: ['--local'], valores: ['--ficheiro'], soltos: ['o id do passo'] },
  juntar: { sinais: ['--local'], valores: ['--de'], soltos: [] },
};
// o que se diz a quem ainda escreve --prod (a skill roadmap de antes do KAN-555)
const SEM_PROD = 'O --prod saiu: os objetivos dos dois back offices vivem numa base só, a da equipa (gestor-imobiliario-equipa), '
  + 'que é a de omissão. Corre o mesmo comando sem --prod.';

/* Um id dado na linha de comandos: o inteiro ou os primeiros 8 caracteres (ou
   mais), só letras, algarismos e hífenes.
   Recebe: texto — o que veio; oQue — 'do objetivo' ou 'do passo' (para a frase).
   Devolve: o id aparado; lança ErroObjetivos (código 2) se não servir. */
export function confereId(texto, oQue) {
  const t = String(texto == null ? '' : texto).trim();
  if (!RE_ID.test(t)) throw new ErroObjetivos('O id ' + oQue + ' «' + t + '» não serve: dá o id inteiro ou os primeiros 8 caracteres.\n\n' + USO, 2);
  return t;
}

/* Lê a linha de comandos: o comando, o id, o alvo e as opções, aceitando
   «--ficheiro f» e «--ficheiro=f». Recusa o que não conhece em vez de o
   ignorar: uma opção mal escrita (--loca) ia ao dev em vez da base local.
   Recebe: argv — os argumentos depois do script (array de texto).
   Devolve: { comando, alvo ('equipa' ou 'local'), json, id, ficheiro, de (no juntar, 'prod' ou 'dev', quando vem) };
   lança ErroObjetivos (código 2) com a razão e o uso. */
export function lerArgumentos(argv) {
  const lista = Array.isArray(argv) ? argv.slice() : [];
  const comando = lista.shift();
  const falha = (porque) => { throw new ErroObjetivos(porque + '\n\n' + USO, 2); };
  if (!comando) falha('Falta o comando.');
  if (!COMANDOS.includes(comando)) falha('Não conheço o comando «' + comando + '».');
  const { sinais, valores, soltos: pedidos } = OPCOES[comando];
  const vistos = new Set();
  const dados = {};
  const soltos = [];
  for (let i = 0; i < lista.length; i++) {
    const a = String(lista[i]);
    if (!a.startsWith('--')) { soltos.push(a); continue; }
    const igual = a.indexOf('=');
    const nome = igual > 0 ? a.slice(0, igual) : a;
    if (nome === '--prod') falha(SEM_PROD);
    if (sinais.includes(nome)) {
      if (igual > 0) falha('A opção ' + nome + ' não leva valor.');
      vistos.add(nome);
    } else if (valores.includes(nome)) {
      let v;
      if (igual > 0) v = a.slice(igual + 1);
      else {
        v = lista[++i];
        if (v === undefined || String(v).startsWith('--')) falha('A opção ' + nome + ' precisa de um valor (um valor que comece por -- escreve-se ' + nome + '=valor).');
      }
      if (Object.prototype.hasOwnProperty.call(dados, nome)) falha('A opção ' + nome + ' vem duas vezes.');
      dados[nome] = String(v);
    } else falha('O comando ' + comando + ' não aceita a opção ' + nome + '.');
  }
  if (soltos.length < pedidos.length) falha('Falta ' + pedidos[soltos.length] + '.');
  if (soltos.length > pedidos.length) falha('Não sei o que fazer com «' + soltos.slice(pedidos.length).join(' ') + '».');
  const r = {
    comando, alvo: vistos.has('--local') ? 'local' : 'equipa', json: vistos.has('--json'), id: null, ficheiro: null,
  };
  if (Object.prototype.hasOwnProperty.call(dados, '--de')) {
    if (!['prod', 'dev'].includes(dados['--de'])) falha('O --de é prod ou dev (a base de onde se copia).');
    if (r.alvo === 'local') falha('O --de não vale com --local: a origem é a base isolada do ambiente.');
    r.de = dados['--de'];
  }
  if (pedidos.length) r.id = confereId(soltos[0], comando === 'detalhar' ? 'do passo' : 'do objetivo');
  if (valores.includes('--ficheiro')) {
    if (!Object.prototype.hasOwnProperty.call(dados, '--ficheiro')) falha('O ' + comando + ' precisa de --ficheiro com o JSON dos passos.');
    r.ficheiro = dados['--ficheiro'].trim();
    if (!r.ficheiro) falha('O --ficheiro precisa de um caminho.');
  }
  return r;
}

/* ------------------------- o alvo: a base da equipa ou a local --------- */

/* O alvo pelo nome.
   Recebe: nome — 'equipa' ou 'local'.
   Devolve: uma cópia do alvo ({ nome, local, base }); lança ErroObjetivos se não for nenhum dos dois. */
export function alvoDe(nome) {
  if (!Object.prototype.hasOwnProperty.call(ALVOS, nome)) throw new ErroObjetivos('Não conheço o alvo «' + nome + '».');
  return Object.assign({}, ALVOS[nome]);
}

/* Um par exato de uma lista (o nome, o local e a base), ou nada.
   Recebe: a — o alvo; lista — os pares aceites.
   Devolve: booleano. */
function umDe(a, lista) {
  return !!a && typeof a === 'object' && lista.some((b) => b.nome === a.nome && b.local === a.local && b.base === a.base);
}

/* Uma base dita para a frase de uma recusa.
   Recebe: a — o alvo (ou o que veio).
   Devolve: o texto. */
function ditaDa(a) {
  return a && typeof a === 'object' ? (a.local ? 'local ' : 'remota ') + (a.base || '?') + ' (' + (a.nome || 'sem nome') + ')' : 'nenhuma';
}

/* A guarda das escritas (e das leituras dos objetivos): só passam os dois
   pares de ALVOS, exatamente — a base da equipa, na Cloudflare, e a isolada.
   As bases dos ambientes (ORIGENS) não passam: o script nunca lhes escreve.
   Recebe: a — o alvo ({ nome, local, base }).
   Devolve: o mesmo alvo; lança ErroObjetivos se não for um dos dois. */
export function confereAlvo(a) {
  if (!umDe(a, Object.values(ALVOS))) {
    throw new ErroObjetivos('Recuso a base ' + ditaDa(a) + ': este script só escreve na base da equipa (gestor-imobiliario-equipa) ou na base isolada (--local).');
  }
  return a;
}

/* A guarda das leituras: um dos alvos, ou uma das bases dos ambientes de
   onde o juntar copia, e só SELECT.
   Recebe: a — o alvo; instrucoes — o SQL (array de texto).
   Devolve: o mesmo alvo; lança ErroObjetivos se a base não for uma destas ou se alguma instrução não for um SELECT só. */
export function confereLeitura(a, instrucoes) {
  if (!umDe(a, Object.values(ALVOS).concat(Object.values(ORIGENS)))) {
    throw new ErroObjetivos('Recuso ler a base ' + ditaDa(a) + ': este script só lê a base da equipa, a isolada e, para o juntar, a produção e o dev.');
  }
  if (!Array.isArray(instrucoes) || !instrucoes.length) throw new ErroObjetivos('Nada para ler.');
  const ma = instrucoes.find((s) => !soLeitura(s));
  if (ma !== undefined) throw new ErroObjetivos('Recuso: as leituras são só SELECT, e isto não é: ' + String(ma).slice(0, 120));
  return a;
}

/* Onde fica o alvo (ou a origem do juntar), dito para pessoas.
   Recebe: a — o alvo.
   Devolve: «na base da equipa (gestor-imobiliario-equipa)», «na base isolada (--local)», «no dev (…)», «na produção (…)» ou
   «na base isolada do ambiente». */
export function ondeFica(a) {
  return {
    equipa: 'na base da equipa (gestor-imobiliario-equipa)', local: 'na base isolada (--local)',
    dev: 'no dev (gestor-imobiliario-dev)', prod: 'na produção (gestor-imobiliario)', 'local-ambiente': 'na base isolada do ambiente (gestor-imobiliario, --local)',
  }[a && a.nome] || '?';
}

/* O que dizer quando faltam as tabelas dos objetivos (ou uma coluna de uma
   migração mais nova, como as etiquetas da 0002), conforme o sítio.
   Recebe: a — o alvo; tabela — a que falta (ou 'objetivos.etiquetas', a coluna).
   Devolve: a mensagem (texto). */
export function mensagemPorMigrar(a, tabela) {
  const nossa = /^objetivos/.test(String(tabela || ''));
  if (String(tabela || '').indexOf('.') > 0 && !(a && ORIGENS[a.nome])) {
    const pasta = path.relative(RAIZ, PERSIST).split(path.sep).join('/') || PERSIST;
    return 'A coluna ' + tabela + ' ainda não existe ' + ondeFica(a) + ': falta uma migração de migrations-equipa/' + (a && a.local
      ? ' (aplica-as com `npx wrangler d1 migrations apply gestor-imobiliario-equipa --local --persist-to ' + pasta + '`).'
      : ', que chega lá com o próximo deploy do ramo dev.');
  }
  const pasta = path.relative(RAIZ, PERSIST).split(path.sep).join('/') || PERSIST;
  if (a && ORIGENS[a.nome] && umDe(a, [ORIGENS[a.nome]])) {
    return 'A tabela ' + tabela + ' não existe ' + ondeFica(a) + (nossa ? ': não há objetivos de antes do KAN-555 para copiar de lá.' : ' (falta uma migração).');
  }
  if (a && a.local) {
    return 'A tabela ' + tabela + ' ainda não existe na base isolada da equipa' + (nossa
      ? ': aplica as migrações com `npx wrangler d1 migrations apply gestor-imobiliario-equipa --local --persist-to ' + pasta + '`.'
      : ' (falta uma migração).');
  }
  return 'A tabela ' + tabela + ' ainda não existe na base da equipa' + (nossa
    ? ': as migrations-equipa/ chegam lá com o próximo deploy do ramo dev.' : ' (falta uma migração).');
}

/* ------------------------- SQL: as leituras ----------------------------- */

const COLS_OBJETIVO = 'o.id, o.dono_id, o.dono_nome, o.titulo, o.descricao, o.data_alvo, o.etiquetas, o.pedido_at, o.pedido_nota, o.created_at, o.updated_at, o.removed_at';
const COLS_PASSO = 'p.id, p.objetivo_id, p.pai_id, p.titulo, p.nota, p.inicio, p.fim, p.feito_at, p.posicao, p.autor_id, p.autor_nome,'
  + ' p.detalhe_pedido_at, p.detalhe_pedido_nota, p.created_at, p.updated_at, p.removed_at';

/* A condição de um id dado pelo começo (sem caixa), com o valor lá dentro.
   Recebe: coluna — 'o.id', 'p.id', …; dado — o id ou o começo dele (já conferido).
   Devolve: o texto da condição. */
function peloComeco(coluna, dado) {
  return instrucao('lower(substr(' + coluna + ', 1, ?)) = lower(?)', [dado.length, dado]);
}

/* O SQL dos pedidos, numa só leitura: [os objetivos vivos com pedido aberto e
   sem passos vivos; os passos vivos com pedido de detalhe, de objetivos vivos;
   esses objetivos; os passos vivos desses objetivos (para o caminho e os irmãos)].
   Recebe: nada.
   Devolve: as instruções (array de texto, só SELECT). */
export function sqlPedidos() {
  const comDetalhe = 'SELECT q.objetivo_id FROM objetivos_passos q JOIN objetivos k ON k.id = q.objetivo_id'
    + ' WHERE q.detalhe_pedido_at IS NOT NULL AND q.removed_at IS NULL AND k.removed_at IS NULL';
  return [
    'SELECT ' + COLS_OBJETIVO + ' FROM objetivos o WHERE o.pedido_at IS NOT NULL AND o.removed_at IS NULL'
      + ' AND NOT EXISTS (SELECT 1 FROM objetivos_passos p WHERE p.objetivo_id = o.id AND p.removed_at IS NULL) ORDER BY o.pedido_at, o.id',
    'SELECT ' + COLS_PASSO + ' FROM objetivos_passos p JOIN objetivos o ON o.id = p.objetivo_id'
      + ' WHERE p.detalhe_pedido_at IS NOT NULL AND p.removed_at IS NULL AND o.removed_at IS NULL ORDER BY p.detalhe_pedido_at, p.id',
    'SELECT ' + COLS_OBJETIVO + ' FROM objetivos o WHERE o.id IN (' + comDetalhe + ')',
    'SELECT ' + COLS_PASSO + ' FROM objetivos_passos p WHERE p.removed_at IS NULL AND p.objetivo_id IN (' + comDetalhe + ')'
      + ' ORDER BY p.posicao, p.created_at',
  ];
}

/* O SQL de um objetivo dado pelo id (ou pelo começo dele), numa só leitura:
   [os objetivos que servem (até 5); os passos deles, vivos e removidos (o
   teto conta com os removidos); as ligações deles].
   Recebe: dado — o id ou o começo dele (já conferido).
   Devolve: as instruções (array de texto, só SELECT). */
export function sqlObjetivo(dado) {
  const ids = 'SELECT o.id FROM objetivos o WHERE ' + peloComeco('o.id', dado);
  return [
    'SELECT ' + COLS_OBJETIVO + ' FROM objetivos o WHERE ' + peloComeco('o.id', dado) + ' ORDER BY o.created_at, o.id LIMIT 5',
    'SELECT ' + COLS_PASSO + ' FROM objetivos_passos p WHERE p.objetivo_id IN (' + ids + ') ORDER BY p.posicao, p.created_at',
    'SELECT l.passo_id, l.depende_de, l.objetivo_id FROM objetivos_ligacoes l WHERE l.objetivo_id IN (' + ids + ') ORDER BY l.created_at, l.passo_id, l.depende_de',
  ];
}

/* O SQL de um passo dado pelo id (ou pelo começo dele), numa só leitura: [os
   passos que servem (até 5); os objetivos deles; os passos desses objetivos,
   vivos e removidos].
   Recebe: dado — o id ou o começo dele (já conferido).
   Devolve: as instruções (array de texto, só SELECT). */
export function sqlPasso(dado) {
  const objs = 'SELECT p.objetivo_id FROM objetivos_passos p WHERE ' + peloComeco('p.id', dado);
  return [
    'SELECT ' + COLS_PASSO + ' FROM objetivos_passos p WHERE ' + peloComeco('p.id', dado) + ' ORDER BY p.created_at, p.id LIMIT 5',
    'SELECT ' + COLS_OBJETIVO + ' FROM objetivos o WHERE o.id IN (' + objs + ')',
    'SELECT ' + COLS_PASSO + ' FROM objetivos_passos p WHERE p.objetivo_id IN (' + objs + ') ORDER BY p.posicao, p.created_at',
  ];
}

/* O SQL que relê uma escrita pelos uuids: [os passos que ficaram; as
   ligações entre eles; onde ficou o pedido (o do objetivo, ou o do passo)].
   Recebe: ids — os uuids dos passos escritos; objetivoId — o id do objetivo;
   passoId — o id do passo detalhado (ou null no roadmap).
   Devolve: as instruções (array de texto, só SELECT). */
export function sqlReler(ids, objetivoId, passoId) {
  const lista = JSON.stringify(ids);
  return [
    instrucao('SELECT id FROM objetivos_passos WHERE id IN (SELECT value FROM json_each(?))', [lista]),
    instrucao('SELECT COUNT(*) AS n FROM objetivos_ligacoes WHERE passo_id IN (SELECT value FROM json_each(?))', [lista]),
    passoId
      ? instrucao('SELECT detalhe_pedido_at AS pedido_at FROM objetivos_passos WHERE id = ?', [passoId])
      : instrucao('SELECT pedido_at FROM objetivos WHERE id = ?', [objetivoId]),
  ];
}

/* ------------------------- SQL: as escritas ----------------------------- */

/* A guarda de uma escrita: o que se leu continua verdade. No roadmap, o
   objetivo vivo, com a mesma data-alvo e sem outros passos vivos; no detalhe,
   o objetivo vivo, o passo vivo com as mesmas datas e sem outros subpassos
   vivos; nos dois, o teto de passos do objetivo com os novos. Os passos da
   própria escrita não contam, por isso a guarda continua verdade de uma
   instrução para a seguinte, e falsa em todas se alguém mexeu entretanto.
   Recebe: g — { objetivoId, dataAlvo (roadmap), passo ({id, inicio, fim}, só no
   detalhe), ids (os uuids novos) }.
   Devolve: o texto da condição, com os valores lá dentro. */
export function sqlGuarda(g) {
  const lista = JSON.stringify(g.ids);
  const partes = [];
  if (g.passo) {
    partes.push(instrucao('EXISTS (SELECT 1 FROM objetivos WHERE id = ? AND removed_at IS NULL)', [g.objetivoId]));
    partes.push(instrucao('EXISTS (SELECT 1 FROM objetivos_passos WHERE id = ? AND objetivo_id = ? AND removed_at IS NULL AND inicio IS ? AND fim IS ?)',
      [g.passo.id, g.objetivoId, g.passo.inicio || null, g.passo.fim || null]));
    partes.push(instrucao('NOT EXISTS (SELECT 1 FROM objetivos_passos WHERE pai_id = ? AND removed_at IS NULL AND id NOT IN (SELECT value FROM json_each(?)))',
      [g.passo.id, lista]));
  } else {
    partes.push(instrucao('EXISTS (SELECT 1 FROM objetivos WHERE id = ? AND removed_at IS NULL AND data_alvo IS ?)', [g.objetivoId, g.dataAlvo || null]));
    partes.push(instrucao('NOT EXISTS (SELECT 1 FROM objetivos_passos WHERE objetivo_id = ? AND removed_at IS NULL AND id NOT IN (SELECT value FROM json_each(?)))',
      [g.objetivoId, lista]));
  }
  partes.push(instrucao('(SELECT COUNT(*) FROM objetivos_passos WHERE objetivo_id = ? AND id NOT IN (SELECT value FROM json_each(?))) + ? <= ?',
    [g.objetivoId, lista, g.ids.length, MAX_PASSOS]));
  return partes.join(' AND ');
}

/* O SQL de uma escrita do Claude (o roadmap de um objetivo ou o detalhe de um
   passo), numa transação: os passos (autor 'claude', com o nome), as
   ligações, o pedido limpo e o updated_at do objetivo (e do passo, no
   detalhe), cada instrução com a guarda. Sem linha no audit_log: a base da
   equipa não o tem, e o rasto são os próprios passos (autor e created_at).
   Recebe: e — { objetivo ({id, data_alvo}), passo (o passo detalhado, ou null), itens (de
   confereRoadmap), ids (Map ref → uuid), agora (ms) }.
   Devolve: as instruções (array de texto). */
export function sqlEscrita(e) {
  const uuids = e.itens.map((it) => e.ids.get(it.ref));
  const cond = sqlGuarda({ objetivoId: e.objetivo.id, dataAlvo: e.objetivo.data_alvo, passo: e.passo, ids: uuids });
  const guarda = ' WHERE ' + cond;
  const ligacoes = e.itens.flatMap((it) => it.depende.map((r) => [e.ids.get(it.ref), e.ids.get(r)]));
  const out = [];
  for (const it of e.itens) {
    const pai = it.paiRef ? e.ids.get(it.paiRef) : (e.passo ? e.passo.id : null);
    out.push(instrucao('INSERT INTO objetivos_passos (id, objetivo_id, pai_id, titulo, nota, inicio, fim, posicao, autor_id, autor_nome, created_at, updated_at)'
      + ' SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?',
    [e.ids.get(it.ref), e.objetivo.id, pai, it.titulo, it.nota || '', it.inicio || null, it.fim || null, it.posicao, CLAUDE.id, CLAUDE.nome, e.agora, e.agora]) + guarda);
  }
  for (const [passo, dependeDe] of ligacoes) {
    out.push(instrucao('INSERT INTO objetivos_ligacoes (passo_id, depende_de, objetivo_id, created_at) SELECT ?, ?, ?, ?',
      [passo, dependeDe, e.objetivo.id, e.agora]) + guarda);
  }
  if (e.passo) {
    out.push(instrucao("UPDATE objetivos_passos SET detalhe_pedido_at = NULL, detalhe_pedido_nota = '', updated_at = ? WHERE id = ?", [e.agora, e.passo.id])
      + ' AND ' + cond);
    out.push(instrucao('UPDATE objetivos SET updated_at = ? WHERE id = ?', [e.agora, e.objetivo.id]) + ' AND ' + cond);
  } else {
    out.push(instrucao("UPDATE objetivos SET pedido_at = NULL, pedido_nota = '', updated_at = ? WHERE id = ?", [e.agora, e.objetivo.id])
      + ' AND ' + cond);
  }
  return out;
}

/* O texto do ficheiro de SQL de uma escrita: uma linha de comentário com a
   marca (o import remoto reconhece um ficheiro igual pelo md5, e cada escrita
   é outra) e as instruções, cada uma acabada em «;».
   Recebe: instrucoes — o SQL (array de texto); marca — o que distingue esta escrita.
   Devolve: o texto do ficheiro. */
export function textoDoFicheiro(instrucoes, marca) {
  return '-- scripts/objetivos.mjs ' + String(marca).replace(/\s+/g, ' ') + '\n' + paraWrangler(instrucoes) + ';\n';
}

/* ------------------------- o que se lê, arrumado ------------------------ */

/* Escolhe o registo que um id dado serve: o igual, ou o único que começa assim.
   Recebe: linhas — as que vieram (até 5); dado — o id ou o começo dele; oQue —
   'objetivo' ou 'passo'; a — o alvo (para a frase).
   Devolve: a linha; lança ErroObjetivos se não houver nenhuma ou houver várias. */
export function escolherUm(linhas, dado, oQue, a) {
  const igual = linhas.find((l) => String(l.id).toLowerCase() === dado.toLowerCase());
  if (igual) return igual;
  if (!linhas.length) {
    throw new ErroObjetivos('Não há nenhum ' + oQue + ' «' + dado + '» ' + ondeFica(a) + ' (o id inteiro ou os primeiros 8 caracteres; é --local?).');
  }
  if (linhas.length > 1) {
    throw new ErroObjetivos('O «' + dado + '» serve a mais do que um ' + oQue + ' (' + linhas.map((l) => l.id).join(', ') + '): dá mais caracteres.');
  }
  return linhas[0];
}

/* Os passos de um objetivo pela ordem da árvore (cada pai antes dos filhos,
   os irmãos pela posição), com o nível de cada um.
   Recebe: passos — as linhas dos passos (já só as que se querem mostrar).
   Devolve: [{...linha, nivel}] pela ordem da árvore; os que têm um pai que
   não está na lista ficam no fim, no nível que dá para saber. */
export function porArvore(passos) {
  const filhos = new Map();
  const ids = new Set(passos.map((p) => p.id));
  for (const p of passos) {
    const pai = p.pai_id && ids.has(p.pai_id) ? p.pai_id : (p.pai_id ? '?' : '');
    if (!filhos.has(pai)) filhos.set(pai, []);
    filhos.get(pai).push(p);
  }
  for (const l of filhos.values()) l.sort((a, b) => (a.posicao - b.posicao) || (a.created_at - b.created_at) || String(a.id).localeCompare(String(b.id)));
  const out = [];
  const vistos = new Set();
  const descer = (pai, nivel) => {
    for (const p of filhos.get(pai) || []) {
      if (vistos.has(p.id)) continue;
      vistos.add(p.id);
      out.push(Object.assign({}, p, { nivel }));
      descer(p.id, nivel + 1);
    }
  };
  descer('', 1);
  for (const p of filhos.get('?') || []) {
    if (vistos.has(p.id)) continue;
    vistos.add(p.id);
    out.push(Object.assign({}, p, { nivel: 2 }));
    descer(p.id, 3);
  }
  return out;
}

/* Um passo na forma Passo das rotas (mais o nível e o estado).
   Recebe: p — a linha (com nivel, de porArvore); dono — {id, nome} do objetivo; hoje — 'AAAA-MM-DD'.
   Devolve: o objeto. */
function passoDaLinha(p, dono, hoje) {
  const autor = p.autor_id === CLAUDE.id ? CLAUDE : { id: p.autor_id, nome: p.autor_id === dono.id ? dono.nome : p.autor_nome || '' };
  return {
    id: p.id, pai_id: p.pai_id || null, nivel: p.nivel, titulo: p.titulo, nota: p.nota || '', inicio: p.inicio || null, fim: p.fim || null,
    feito_at: p.feito_at == null ? null : p.feito_at, estado: estadoDoPasso(p, hoje), posicao: p.posicao, autor: { id: autor.id, nome: autor.nome },
    detalhe_pedido: p.detalhe_pedido_at == null ? null : { at: p.detalhe_pedido_at, nota: p.detalhe_pedido_nota || '' },
    created_at: p.created_at, updated_at: p.updated_at,
  };
}

/* Um objetivo na forma Objetivo das rotas (Resumo + os passos vivos pela
   ordem da árvore, as ligações entre vivos e o hoje), mais o removed_at.
   Recebe: o — a linha do objetivo; passos — as linhas dos passos dele (vivos
   e removidos); ligacoes — as linhas das ligações dele; hoje — 'AAAA-MM-DD'.
   Devolve: o objeto. */
export function objetivoDasLinhas(o, passos, ligacoes, hoje) {
  const dono = { id: o.dono_id, nome: o.dono_nome || '' };
  const vivos = porArvore(passos.filter((p) => p.objetivo_id === o.id && p.removed_at == null)).map((p) => passoDaLinha(p, dono, hoje));
  const ids = new Set(vivos.map((p) => p.id));
  return {
    id: o.id, titulo: o.titulo, descricao: o.descricao || '', data_alvo: o.data_alvo || null, etiquetas: lerEtiquetas(o.etiquetas), dono,
    pedido: o.pedido_at == null ? null : { at: o.pedido_at, nota: o.pedido_nota || '' },
    progresso: progresso(vivos.filter((p) => !p.pai_id)), atrasados: vivos.filter((p) => p.estado === 'atrasado').length,
    passos: vivos,
    ligacoes: ligacoes.filter((l) => ids.has(l.passo_id) && ids.has(l.depende_de)).map((l) => ({ passo_id: l.passo_id, depende_de: l.depende_de })),
    hoje, created_at: o.created_at, updated_at: o.updated_at, removed_at: o.removed_at == null ? null : o.removed_at,
  };
}

/* Os pedidos arrumados, com o contexto de cada um.
   Recebe: linhas — as quatro listas do sqlPedidos; hoje — 'AAAA-MM-DD'.
   Devolve: { hoje, objetivos: [{id, titulo, descricao, data_alvo, dias, dono,
   pedido, intervalo, recusa}], passos: [{id, titulo, nota, inicio, fim, nivel,
   objetivo: {id, titulo, data_alvo, dono}, caminho: [{id, titulo}], irmaos:
   [{id, titulo, inicio, fim, estado}], subpassos, pedido, intervalo, recusa}] };
   recusa é null ou a razão por que o escrever/detalhar o recusa agora. */
export function dadosDosPedidos(linhas, hoje) {
  const [objs, comDetalhe, objsDosPassos, vivos] = linhas;
  const objetivos = objs.map((o) => {
    const passou = !!o.data_alvo && o.data_alvo < hoje;
    return {
      id: o.id, titulo: o.titulo, descricao: o.descricao || '', data_alvo: o.data_alvo || null, etiquetas: lerEtiquetas(o.etiquetas),
      dias: o.data_alvo ? diasEntre(hoje, o.data_alvo) : null, dono: { id: o.dono_id, nome: o.dono_nome || '' },
      pedido: { at: o.pedido_at, nota: o.pedido_nota || '' },
      intervalo: o.data_alvo && !passou ? { inicio: hoje, fim: o.data_alvo } : null,
      recusa: passou ? 'a data-alvo (' + o.data_alvo + ') já passou: o dono tem de a mudar no back office' : null,
    };
  });
  const objPorId = new Map(objsDosPassos.map((o) => [o.id, o]));
  const porId = new Map(vivos.map((p) => [p.id, p]));
  const paiDe = (id) => (porId.has(id) ? porId.get(id).pai_id || null : null);
  const passos = comDetalhe.map((p) => {
    const o = objPorId.get(p.objetivo_id) || { id: p.objetivo_id, titulo: '', data_alvo: null, dono_id: '', dono_nome: '' };
    const caminho = [];
    for (let q = p.pai_id, n = 0; q && porId.has(q) && n < MAX_NIVEIS; q = paiDe(q), n++) caminho.unshift({ id: q, titulo: porId.get(q).titulo });
    const nivel = nivelDoFilho(p.pai_id || null, paiDe);
    const irmaos = porArvore(vivos.filter((x) => x.objetivo_id === p.objetivo_id && (x.pai_id || null) === (p.pai_id || null) && x.id !== p.id))
      .map((x) => ({ id: x.id, titulo: x.titulo, inicio: x.inicio || null, fim: x.fim || null, estado: estadoDoPasso(x, hoje) }));
    const subpassos = vivos.filter((x) => x.pai_id === p.id).length;
    const recusa = subpassos ? 'já tem ' + conta(subpassos, 'subpasso vivo', 'subpassos vivos')
      : nivel >= MAX_NIVEIS ? 'está no nível ' + nivel + ', o último' : null;
    return {
      id: p.id, titulo: p.titulo, nota: p.nota || '', inicio: p.inicio || null, fim: p.fim || null, nivel,
      objetivo: { id: o.id, titulo: o.titulo, data_alvo: o.data_alvo || null, dono: { id: o.dono_id, nome: o.dono_nome || '' } },
      caminho, irmaos, subpassos, pedido: { at: p.detalhe_pedido_at, nota: p.detalhe_pedido_nota || '' },
      intervalo: p.inicio && p.fim ? { inicio: p.inicio, fim: p.fim } : null, recusa,
    };
  });
  return { hoje, objetivos, passos };
}

/* O texto dos pedidos, para quem os vai escrever.
   Recebe: dados — o de dadosDosPedidos; a — o alvo.
   Devolve: o texto. */
export function textoDosPedidos(dados, a) {
  const { hoje, objetivos, passos } = dados;
  if (!objetivos.length && !passos.length) return 'Não há pedidos de roadmap nem de detalhe ' + ondeFica(a) + ' (hoje é ' + hoje + ').';
  const suf = sufixoDoAlvo(a);
  const linhas = ['Pedidos ' + ondeFica(a) + ', hoje ' + hoje + ' (Lisboa).'];
  if (objetivos.length) {
    linhas.push('', (objetivos.length === 1 ? 'Roadmap pedido' : 'Roadmaps pedidos') + ' (' + objetivos.length + '):');
    for (const o of objetivos) {
      linhas.push('', '  Objetivo ' + curto(o.id) + ' — «' + o.titulo + '»');
      linhas.push('    Dono: ' + (o.dono.nome || '(sem nome)') + ' (' + o.dono.id + ')');
      if (o.data_alvo) {
        linhas.push('    Data-alvo: ' + o.data_alvo + ' (' + diasAte(hoje, o.data_alvo) + ')'
          + (o.intervalo ? '; os passos vão de ' + o.intervalo.inicio + ' a ' + o.intervalo.fim + ', com as duas datas' : ''));
      } else linhas.push('    Sem data-alvo: os passos ficam sem datas.');
      linhas.push(o.descricao ? '    Descrição:\n' + indenta(o.descricao, '      ') : '    Sem descrição.');
      if (o.etiquetas.length) linhas.push('    Etiquetas: ' + o.etiquetas.join(', '));
      linhas.push('    Pedido a ' + quando(o.pedido.at) + (o.pedido.nota ? ':\n' + indenta(o.pedido.nota, '      ') : ', sem nota.'));
      if (o.recusa) linhas.push('    O escrever recusa-o agora: ' + o.recusa + '.');
      else linhas.push('    Escreve com: node scripts/objetivos.mjs escrever ' + curto(o.id) + ' --ficheiro <roadmap.json>' + suf);
    }
  }
  if (passos.length) {
    linhas.push('', (passos.length === 1 ? 'Detalhe pedido' : 'Detalhes pedidos') + ' (' + passos.length + '):');
    for (const p of passos) {
      linhas.push('', '  Passo ' + curto(p.id) + ' — «' + p.titulo + '» (nível ' + p.nivel
        + (p.nivel < MAX_NIVEIS ? '; os subpassos ficam no nível ' + (p.nivel + 1) : '') + ')');
      linhas.push('    Objetivo: ' + curto(p.objetivo.id) + ' «' + p.objetivo.titulo + '», de ' + (p.objetivo.dono.nome || p.objetivo.dono.id)
        + (p.objetivo.data_alvo ? ', data-alvo ' + p.objetivo.data_alvo + ' (' + diasAte(hoje, p.objetivo.data_alvo) + ')' : ', sem data-alvo'));
      linhas.push('    Caminho: ' + ['«' + p.objetivo.titulo + '»'].concat(p.caminho.map((c) => '«' + c.titulo + '»'), ['«' + p.titulo + '»']).join(' › '));
      linhas.push('    Datas: ' + (p.intervalo ? datasDe(p) + ' (os subpassos ficam dentro, com as duas datas)' : 'sem datas (os subpassos ficam sem datas)'));
      if (p.nota) linhas.push('    Nota do passo:\n' + indenta(p.nota, '      '));
      if (p.irmaos.length) {
        linhas.push('    Irmãos (' + p.irmaos.length + '):');
        for (const x of p.irmaos) linhas.push('      - [' + NOMES_DOS_ESTADOS[x.estado] + '] «' + x.titulo + '» (' + datasDe(x) + ')');
      } else linhas.push('    Sem irmãos.');
      linhas.push('    Pedido a ' + quando(p.pedido.at) + (p.pedido.nota ? ':\n' + indenta(p.pedido.nota, '      ') : ', sem nota.'));
      if (p.recusa) linhas.push('    O detalhar recusa-o agora: ' + p.recusa + '.');
      else linhas.push('    Escreve com: node scripts/objetivos.mjs detalhar ' + curto(p.id) + ' --ficheiro <subpassos.json>' + suf);
    }
  }
  return linhas.join('\n');
}

/* O texto de um objetivo inteiro, com os passos em árvore.
   Recebe: obj — o de objetivoDasLinhas; a — o alvo.
   Devolve: o texto. */
export function textoDoObjetivo(obj, a) {
  const linhas = ['Objetivo ' + obj.id + ' — «' + obj.titulo + '» ' + ondeFica(a)
    + (obj.removed_at != null ? ' (removido a ' + quando(obj.removed_at) + ')' : '')];
  linhas.push('Dono: ' + (obj.dono.nome || '(sem nome)') + ' (' + obj.dono.id + ')');
  linhas.push(obj.data_alvo ? 'Data-alvo: ' + obj.data_alvo + ' (' + diasAte(obj.hoje, obj.data_alvo) + ')' : 'Sem data-alvo.');
  if (obj.descricao) linhas.push('Descrição:\n' + indenta(obj.descricao, '  '));
  if (obj.etiquetas.length) linhas.push('Etiquetas: ' + obj.etiquetas.join(', '));
  linhas.push(obj.pedido ? 'Pedido de roadmap aberto desde ' + quando(obj.pedido.at) + (obj.pedido.nota ? ':\n' + indenta(obj.pedido.nota, '  ') : ', sem nota.')
    : 'Sem pedido de roadmap aberto.');
  if (!obj.passos.length) {
    linhas.push('Ainda sem passos.');
    return linhas.join('\n');
  }
  linhas.push('Feitos: ' + obj.progresso.feitos + ' de ' + conta(obj.progresso.total, 'passo', 'passos') + ' de cima'
    + (obj.atrasados ? '; ' + conta(obj.atrasados, 'atrasado', 'atrasados') + ' (em todos os níveis)' : '') + '.');
  const porId = new Map(obj.passos.map((p) => [p.id, p]));
  const ordem = new Map(obj.passos.map((p, i) => [p.id, i]));
  const deps = new Map();
  for (const l of obj.ligacoes) {
    if (!deps.has(l.passo_id)) deps.set(l.passo_id, []);
    deps.get(l.passo_id).push(l.depende_de);
  }
  linhas.push('Passos:');
  for (const p of obj.passos) {
    const m = '  ' + '   '.repeat(p.nivel - 1);
    linhas.push(m + '[' + NOMES_DOS_ESTADOS[p.estado] + '] «' + p.titulo + '» (' + datasDe(p) + ') · ' + curto(p.id)
      + (p.autor.id === CLAUDE.id ? ' · do Claude' : ''));
    const d = (deps.get(p.id) || []).slice().sort((x, y) => (ordem.get(x) ?? 0) - (ordem.get(y) ?? 0));
    if (d.length) linhas.push(m + '   depende de: ' + d.map((x) => '«' + (porId.has(x) ? porId.get(x).titulo : x) + '»').join(', '));
    if (p.nota) linhas.push(indenta(p.nota, m + '   │ '));
    if (p.detalhe_pedido) linhas.push(m + '   pedido de detalhe a ' + quando(p.detalhe_pedido.at) + (p.detalhe_pedido.nota ? ': ' + p.detalhe_pedido.nota.replace(/\s+/g, ' ') : ''));
  }
  return linhas.join('\n');
}

/* ------------------------- os planos das escritas (puros) --------------- */

/* Uma recusa da lib (confereRoadmap) dita na linha de comandos.
   Recebe: e — o erro (com .recusa, ou outro).
   Devolve: o ErroObjetivos (ou o mesmo erro, se não for uma recusa). */
function deRecusa(e) {
  if (!e || !e.recusa) return e;
  const c = e.recusa.campo;
  const onde = c && c !== 'passos' && c !== 'ref' && !e.recusa.frase.includes('«' + c + '»') ? ' (no passo «' + c + '»)' : '';
  return new ErroObjetivos('O JSON não serve: ' + e.recusa.frase + onde + ' Nada foi escrito.');
}

/* O plano do roadmap de um objetivo: confere tudo e dá o SQL, sem escrever.
   Recebe: p — { objetivo (a linha), passos (as linhas dele, vivos e
   removidos), entrada (o JSON lido), hoje, agora (ms), novoId (função que dá
   um uuid) }.
   Devolve: { itens, ids (Map ref → uuid), intervalo, sql }; lança
   ErroObjetivos com a razão (e então não há SQL nenhum). */
export function planoDoRoadmap(p) {
  const o = p.objetivo;
  if (o.removed_at != null) throw new ErroObjetivos('O objetivo ' + curto(o.id) + ' foi removido a ' + quando(o.removed_at) + ': não se lhe escreve o roadmap.');
  const doObjetivo = p.passos.filter((x) => x.objetivo_id === o.id);
  const vivos = doObjetivo.filter((x) => x.removed_at == null);
  if (vivos.length) {
    throw new ErroObjetivos('O objetivo ' + curto(o.id) + ' já tem ' + conta(vivos.length, 'passo vivo', 'passos vivos')
      + ': o roadmap só se escreve num objetivo sem passos (para mais detalhe num passo, o detalhar).');
  }
  if (o.data_alvo && o.data_alvo < p.hoje) {
    throw new ErroObjetivos('A data-alvo do objetivo ' + curto(o.id) + ' (' + o.data_alvo + ') já passou: o dono tem de a mudar no back office antes do roadmap.');
  }
  const intervalo = o.data_alvo ? { inicio: p.hoje, fim: o.data_alvo } : null;
  let itens;
  try {
    itens = confereRoadmap(p.entrada, { nivel: 1, intervalo, jaHa: doObjetivo.length });
  } catch (e) { throw deRecusa(e); }
  const ids = new Map(itens.map((it) => [it.ref, p.novoId()]));
  return { itens, ids, intervalo, sql: sqlEscrita({ objetivo: o, passo: null, itens, ids, agora: p.agora }) };
}

/* O plano do detalhe de um passo: confere tudo e dá o SQL, sem escrever.
   Recebe: p — { passo (a linha), objetivo (a linha, ou null), passos (as
   linhas do objetivo, vivos e removidos), entrada, agora, novoId }.
   Devolve: { itens, ids, intervalo, nivel (o dos subpassos), sql }; lança
   ErroObjetivos com a razão (e então não há SQL nenhum). */
export function planoDoDetalhe(p) {
  const s = p.passo;
  const o = p.objetivo;
  if (s.removed_at != null) throw new ErroObjetivos('O passo ' + curto(s.id) + ' foi removido a ' + quando(s.removed_at) + ': não se lhe escrevem subpassos.');
  if (!o) throw new ErroObjetivos('O objetivo do passo ' + curto(s.id) + ' não existe.');
  if (o.removed_at != null) throw new ErroObjetivos('O objetivo ' + curto(o.id) + ' deste passo foi removido a ' + quando(o.removed_at) + ': não se lhe escreve nada.');
  const doObjetivo = p.passos.filter((x) => x.objetivo_id === o.id);
  const filhos = doObjetivo.filter((x) => x.pai_id === s.id && x.removed_at == null);
  if (filhos.length) {
    throw new ErroObjetivos('O passo ' + curto(s.id) + ' já tem ' + conta(filhos.length, 'subpasso vivo', 'subpassos vivos')
      + ': o detalhe só se escreve num passo sem subpassos (mexe-se nos que há no back office).');
  }
  const porId = new Map(doObjetivo.map((x) => [x.id, x]));
  const nivel = nivelDoFilho(s.id, (id) => (porId.has(id) ? porId.get(id).pai_id || null : null));
  if (nivel > MAX_NIVEIS) {
    throw new ErroObjetivos('O passo ' + curto(s.id) + ' está no nível ' + (nivel - 1) + ', o último (um roadmap tem até ' + MAX_NIVEIS + ' níveis): não leva subpassos.');
  }
  const intervalo = s.inicio && s.fim ? { inicio: s.inicio, fim: s.fim } : null;
  let itens;
  try {
    itens = confereRoadmap(p.entrada, { nivel, intervalo, jaHa: doObjetivo.length });
  } catch (e) { throw deRecusa(e); }
  const ids = new Map(itens.map((it) => [it.ref, p.novoId()]));
  return { itens, ids, intervalo, nivel, sql: sqlEscrita({ objetivo: o, passo: s, itens, ids, agora: p.agora }) };
}

/* O que a releitura diz de uma escrita.
   Recebe: linhas — as três listas do sqlReler; plano — o da escrita (itens, ids).
   Devolve: { passos (quantos ficaram), esperados, ligacoes, esperadas, pedidoLimpo }. */
export function resultadoDaReleitura(linhas, plano) {
  const [ps, ls, pedido] = linhas;
  return {
    passos: ps.length, esperados: plano.itens.length,
    ligacoes: Number((ls[0] && ls[0].n) || 0), esperadas: plano.itens.reduce((n, it) => n + it.depende.length, 0),
    pedidoLimpo: !!pedido[0] && pedido[0].pedido_at == null,
  };
}

/* ------------------------- o juntar (puro) ------------------------------ */

// as colunas que o juntar copia de cada tabela, pela ordem do INSERT
export const COLUNAS_DO_JUNTAR = {
  objetivos: ['id', 'dono_id', 'dono_nome', 'titulo', 'descricao', 'data_alvo', 'pedido_at', 'pedido_nota', 'created_at', 'updated_at', 'removed_at'],
  objetivos_passos: ['id', 'objetivo_id', 'pai_id', 'titulo', 'nota', 'inicio', 'fim', 'feito_at', 'posicao', 'autor_id', 'autor_nome',
    'detalhe_pedido_at', 'detalhe_pedido_nota', 'created_at', 'updated_at', 'removed_at'],
  objetivos_ligacoes: ['passo_id', 'depende_de', 'objetivo_id', 'created_at'],
};

/* O SQL que lê numa base de um ambiente (a 0039) tudo o que o juntar copia,
   os removidos também (o Anular e a história ficam). O nome do autor de cada
   passo resolve-se lá, como as rotas o faziam antes do KAN-555: o Claude, o
   dono pelo nome do objetivo, outra pessoa pelo nome mais recente no rasto.
   Recebe: nada.
   Devolve: as instruções (array de texto, só SELECT): [objetivos; passos; ligações]. */
export function sqlDaOrigem() {
  return [
    'SELECT ' + COLUNAS_DO_JUNTAR.objetivos.join(', ') + ' FROM objetivos ORDER BY created_at, id',
    'SELECT ' + COLUNAS_DO_JUNTAR.objetivos_passos.filter((c) => c !== 'autor_nome').map((c) => 'p.' + c).join(', ')
      + ", CASE WHEN p.autor_id = 'claude' THEN 'Claude' WHEN p.autor_id = o.dono_id THEN o.dono_nome"
      + " ELSE COALESCE((SELECT a.nome FROM audit_log a WHERE a.quem = p.autor_id AND a.papel <> 'utilizador' ORDER BY a.at DESC LIMIT 1), '') END AS autor_nome"
      + ' FROM objetivos_passos p LEFT JOIN objetivos o ON o.id = p.objetivo_id ORDER BY p.created_at, p.id',
    'SELECT ' + COLUNAS_DO_JUNTAR.objetivos_ligacoes.join(', ') + ' FROM objetivos_ligacoes ORDER BY created_at, passo_id, depende_de',
  ];
}

/* A chave de uma linha de uma tabela do juntar (as ligações não têm id).
   Recebe: tabela; l — a linha.
   Devolve: o texto. */
function chaveDe(tabela, l) {
  return tabela === 'objetivos_ligacoes' ? l.passo_id + ' ' + l.depende_de : String(l.id);
}

/* O SQL que lê o que já está no destino, das chaves que se vão copiar.
   Recebe: chaves — {objetivos: [ids], objetivos_passos: [ids], objetivos_ligacoes: ['passo depende']}.
   Devolve: as instruções (array de texto, só SELECT), pela mesma ordem. */
export function sqlDoDestino(chaves) {
  return [
    instrucao('SELECT id FROM objetivos WHERE id IN (SELECT value FROM json_each(?))', [JSON.stringify(chaves.objetivos)]),
    instrucao('SELECT id FROM objetivos_passos WHERE id IN (SELECT value FROM json_each(?))', [JSON.stringify(chaves.objetivos_passos)]),
    instrucao("SELECT passo_id, depende_de FROM objetivos_ligacoes WHERE passo_id || ' ' || depende_de IN (SELECT value FROM json_each(?))",
      [JSON.stringify(chaves.objetivos_ligacoes)]),
  ];
}

/* O plano do juntar: as linhas de cada origem, sem repetidas (a mesma chave
   em duas origens fica com a primeira), e o que ainda falta no destino.
   Recebe: origens — [{alvo, linhas: [objetivos, passos, ligações]}], pela
   ordem em que mandam; noDestino — as três listas do sqlDoDestino (ou null,
   antes de as ler).
   Devolve: { porOrigem: [{alvo, objetivos, passos, ligacoes, lista: [{id,
   titulo, dono, passos, removido}]}], linhas: {tabela: [linhas]}, chaves,
   novas: {tabela: [linhas]}, repetidas (as chaves que vinham em mais do que uma origem) }. */
export function planoDoJuntar(origens, noDestino) {
  const tabelas = Object.keys(COLUNAS_DO_JUNTAR);
  const linhas = Object.fromEntries(tabelas.map((x) => [x, []]));
  const vistas = Object.fromEntries(tabelas.map((x) => [x, new Set()]));
  const repetidas = [];
  const porOrigem = origens.map((o) => {
    const [objs, ps, ls] = o.linhas;
    [objs, ps, ls].forEach((lista, i) => {
      const tab = tabelas[i];
      for (const l of lista) {
        const k = chaveDe(tab, l);
        if (vistas[tab].has(k)) { repetidas.push(tab + ' ' + k); continue; }
        vistas[tab].add(k);
        linhas[tab].push(l);
      }
    });
    return {
      alvo: o.alvo, objetivos: objs.length, passos: ps.length, ligacoes: ls.length,
      lista: objs.map((x) => ({ id: x.id, titulo: x.titulo, dono: x.dono_nome || x.dono_id, removido: x.removed_at != null,
        passos: ps.filter((p) => p.objetivo_id === x.id).length })),
    };
  });
  const chaves = Object.fromEntries(tabelas.map((x) => [x, linhas[x].map((l) => chaveDe(x, l))]));
  const ja = noDestino ? tabelas.map((x, i) => new Set((noDestino[i] || []).map((l) => chaveDe(x, l)))) : tabelas.map(() => new Set());
  const novas = Object.fromEntries(tabelas.map((x, i) => [x, linhas[x].filter((l) => !ja[i].has(chaveDe(x, l)))]));
  return { porOrigem, linhas, chaves, novas, repetidas };
}

/* O SQL que grava as linhas novas no destino, com INSERT OR IGNORE: uma
   segunda corrida (ou uma linha que entretanto lá chegou) não duplica nem
   escreve por cima. Os objetivos primeiro, depois os passos e as ligações.
   Recebe: novas — {tabela: [linhas]}, do planoDoJuntar.
   Devolve: as instruções (array de texto). */
export function sqlJuntar(novas) {
  const out = [];
  for (const [tab, cols] of Object.entries(COLUNAS_DO_JUNTAR)) {
    for (const l of novas[tab] || []) {
      out.push(instrucao('INSERT OR IGNORE INTO ' + tab + ' (' + cols.join(', ') + ') VALUES (' + cols.map(() => '?').join(', ') + ')',
        cols.map((c) => (l[c] === undefined ? null : l[c]))));
    }
  }
  return out;
}

/* O texto do que o juntar vai copiar, escrito antes de escrever.
   Recebe: plano — o do planoDoJuntar (com noDestino); destino — o alvo.
   Devolve: o texto. */
export function textoDoPlanoDoJuntar(plano, destino) {
  const linhas = ['Juntar os objetivos ' + ondeFica(destino) + '.'];
  for (const o of plano.porOrigem) {
    linhas.push('', 'Lidos ' + ondeFica(o.alvo) + ': ' + conta(o.objetivos, 'objetivo', 'objetivos') + ', ' + conta(o.passos, 'passo', 'passos')
      + ' e ' + conta(o.ligacoes, 'ligação', 'ligações') + '.');
    for (const x of o.lista) {
      linhas.push('  ' + curto(x.id) + ' «' + x.titulo + '», de ' + (x.dono || '(sem dono)') + ', ' + conta(x.passos, 'passo', 'passos')
        + (x.removido ? ' (removido)' : ''));
    }
  }
  if (plano.repetidas.length) linhas.push('', 'Em mais do que uma origem (fica a primeira): ' + plano.repetidas.join(', ') + '.');
  const n = plano.novas;
  const total = n.objetivos.length + n.objetivos_passos.length + n.objetivos_ligacoes.length;
  linhas.push('', total
    ? 'Vou copiar ' + conta(n.objetivos.length, 'objetivo', 'objetivos') + ', ' + conta(n.objetivos_passos.length, 'passo', 'passos') + ' e '
      + conta(n.objetivos_ligacoes.length, 'ligação', 'ligações') + ' (o resto já lá está).'
    : 'Nada a copiar: tudo o que se leu já está ' + ondeFica(destino) + '.');
  return linhas.join('\n');
}

/* ------------------------- o wrangler ----------------------------------- */

/* Escreve no stderr a chamada que vai correr, com OBJETIVOS_VERBOSO=1.
   Recebe: args — os argumentos do wrangler.
   Devolve: nada. */
function mostraChamada(args) {
  if (process.env.OBJETIVOS_VERBOSO === '1') process.stderr.write('[objetivos] wrangler ' + args.map((a) => (/\s/.test(a) ? JSON.stringify(a) : a)).join(' ') + '\n');
}

/* Corre o wrangler do repositório (node_modules), sem shell. Com a sessão
   OAuth expirada, o `wrangler whoami` renova-a e repete-se uma vez; a falha
   passageira 7403 repete-se (ticket.mjs:comRepeticao).
   Recebe: args — os argumentos do wrangler (array de texto).
   Devolve: { status, stdout, stderr }; lança ErroObjetivos se o wrangler não estiver instalado. */
function correWrangler(args) {
  if (!existsSync(WRANGLER)) throw new ErroObjetivos('Não encontro o wrangler em ' + WRANGLER + ': corre `npm install` na raiz do repositório.');
  mostraChamada(args);
  const umaVez = (a) => {
    const r = spawnSync(process.execPath, [WRANGLER].concat(a), {
      cwd: RAIZ, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, timeout: 300000, windowsHide: true,
      env: Object.assign({}, process.env, { WRANGLER_SEND_METRICS: 'false', NO_COLOR: '1', FORCE_COLOR: '0' }),
    });
    if (r.error) throw new ErroObjetivos('O wrangler não correu: ' + r.error.message);
    return { status: r.status, stdout: r.stdout || '', stderr: r.stderr || '' };
  };
  return comRepeticao(() => {
    const r = umaVez(args);
    if (r.status === 0 || erroDoWrangler(r.stdout + '\n' + r.stderr).tipo !== 'sem-sessao') return r;
    mostraChamada(['whoami']);
    umaVez(['whoami']);
    return umaVez(args);
  });
}

const configs = {};
let basesDaConta = null;

/* O wrangler.toml temporário de uma base remota: só a ligação dela, com o id
   que o `wrangler d1 list` deu (o do repositório tem PLACEHOLDER).
   Recebe: a — o alvo ou a origem (remota); uuid — o id da base.
   Devolve: o texto do ficheiro; lança ErroObjetivos se a base não for uma das
   conhecidas, se for local ou se o id vier estranho. */
export function configRemota(a, uuid) {
  confereLeitura(a, ['SELECT 1']);
  if (a.local) throw new ErroObjetivos('A base isolada usa o wrangler.toml do repositório, não um temporário.');
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(uuid || ''))) {
    throw new ErroObjetivos('O id da base ' + a.base + ' veio estranho do wrangler («' + uuid + '»).');
  }
  return [
    '# Temporário, escrito por scripts/objetivos.mjs (os objetivos ' + ondeFica(a) + ').',
    'name = "rendorium-objetivos-' + a.nome + '"',
    'compatibility_date = "2026-08-01"',
    '',
    '[[d1_databases]]',
    'binding = "DB"',
    'database_name = "' + a.base + '"',
    'database_id = "' + uuid + '"',
    '',
  ].join('\n');
}

/* Os argumentos do wrangler que apontam para o alvo: --local com a pasta
   isolada, ou --remote com o wrangler.toml temporário da base
   (os.tmpdir()/rendorium-objetivos/wrangler-<alvo>.toml, pelo configRemota,
   com o id que o `wrangler d1 list` dá).
   Recebe: a — o alvo.
   Devolve: array de argumentos. */
function argsDoAlvo(a) {
  confereLeitura(a, ['SELECT 1']);
  if (a.local) return ['--local', '--persist-to', PERSIST];
  if (!configs[a.nome]) {
    if (!basesDaConta) {
      const r = correWrangler(['d1', 'list', '--json']);
      const lista = lerJsonDoWrangler(r.stdout);
      if (r.status !== 0 || !Array.isArray(lista)) throw new ErroObjetivos(erroDoWrangler(r.stdout + '\n' + r.stderr).mensagem);
      basesDaConta = lista;
    }
    const b = basesDaConta.find((d) => d && d.name === a.base);
    if (!b) throw new ErroObjetivos('A conta do wrangler não tem a base ' + a.base + ' (wrangler d1 list não a mostra): é a conta certa?');
    mkdirSync(PASTA_TEMP, { recursive: true });
    const f = path.join(PASTA_TEMP, 'wrangler-' + a.nome + '.toml');
    writeFileSync(f, configRemota(a, b.uuid));
    configs[a.nome] = f;
  }
  return ['--remote', '-c', configs[a.nome]];
}

/* Lança o erro do wrangler, se a chamada falhou (o código, o JSON com error,
   ou um JSON que não é a lista de resultados).
   Recebe: a — o alvo; r — { status, stdout, stderr }; j — o JSON lido do stdout.
   Devolve: nada; lança ErroObjetivos (com .tipo). */
function falhaDoWrangler(a, r, j) {
  const erro = j && !Array.isArray(j) && j.error;
  const falhou = Array.isArray(j) && j.some((x) => x && x.success === false);
  if (r.status === 0 && !erro && Array.isArray(j) && !falhou) return;
  const texto = [erro ? (erro.text || '') + ' ' + JSON.stringify(erro.notes || '') : '', r.stdout, r.stderr].join('\n');
  const coluna = /no such column:?\s*(?:o\.)?([A-Za-z0-9_]+)/i.exec(texto);
  const e = coluna ? { tipo: 'por-migrar', tabela: 'objetivos.' + coluna[1] } : erroDoWrangler(texto);
  const x = new ErroObjetivos(e.tipo === 'por-migrar' ? mensagemPorMigrar(a, e.tabela) : e.mensagem);
  x.tipo = e.tipo;
  throw x;
}

/* Lê no alvo: as instruções (só SELECT) numa chamada ao wrangler, por --command.
   Recebe: a — o alvo; instrucoes — o SQL (array).
   Devolve: as linhas de cada instrução (array de arrays); lança ErroObjetivos. */
function lerNoWrangler(a, instrucoes) {
  confereLeitura(a, instrucoes);
  const r = correWrangler(['d1', 'execute', a.base].concat(argsDoAlvo(a), ['--json', '--yes', '--command', paraWrangler(instrucoes)]));
  const j = lerJsonDoWrangler(r.stdout);
  falhaDoWrangler(a, r, j);
  return instrucoes.map((s, i) => (j[i] && Array.isArray(j[i].results) ? j[i].results : []));
}

/* Escreve no alvo: as instruções num ficheiro temporário, que o wrangler corre
   numa transação (--file). Se falhar, o ficheiro fica, e o erro diz onde.
   Recebe: a — o alvo; instrucoes — o SQL (array).
   Devolve: nada; lança ErroObjetivos se falhar. */
function escreverNoWrangler(a, instrucoes) {
  confereAlvo(a);
  mkdirSync(PASTA_TEMP, { recursive: true });
  const marca = new Date().toISOString() + ' ' + randomUUID();
  const f = path.join(PASTA_TEMP, 'escrita-' + marca.replace(/[^0-9A-Za-z-]/g, '').slice(0, 40) + '.sql');
  writeFileSync(f, textoDoFicheiro(instrucoes, marca), 'utf8');
  const r = correWrangler(['d1', 'execute', a.base].concat(argsDoAlvo(a), ['--json', '--yes', '--file', f]));
  try {
    falhaDoWrangler(a, r, lerJsonDoWrangler(r.stdout));
  } catch (e) {
    e.message += ' (O SQL está em ' + f + '.)';
    throw e;
  }
  rmSync(f, { force: true });
}

/* ------------------------- os comandos ---------------------------------- */

/* As dependências de fora (o wrangler, o relógio, os ids, o ficheiro), com as
   verdadeiras por omissão: os testes trocam-nas para correr sem rede.
   Recebe: deps — as que se querem trocar ({ ler, escrever, agora, uuid, lerFicheiro, out }).
   Devolve: as dependências completas. */
function dependencias(deps = {}) {
  return {
    ler: deps.ler || lerNoWrangler,
    escrever: deps.escrever || escreverNoWrangler,
    agora: deps.agora || (() => Date.now()),
    uuid: deps.uuid || (() => randomUUID()),
    lerFicheiro: deps.lerFicheiro || ((f) => readFileSync(path.resolve(f), 'utf8')),
    out: deps.out || ((t) => process.stdout.write(t)),
  };
}

/* Lê no alvo, depois de a guarda das leituras o conferir (também com um executor de testes).
   Recebe: d — as dependências; a — o alvo; instrucoes — o SQL (array, só SELECT).
   Devolve: as linhas de cada instrução (array de arrays). */
function ler(d, a, instrucoes) {
  confereLeitura(a, instrucoes);
  return d.ler(a, instrucoes);
}

/* Lê o JSON dos passos de um ficheiro, antes de qualquer chamada ao wrangler.
   Recebe: d — as dependências; ficheiro — o caminho.
   Devolve: o valor lido; lança ErroObjetivos se não se ler ou não for JSON. */
function lerJson(d, ficheiro) {
  let texto;
  try {
    texto = d.lerFicheiro(ficheiro);
  } catch (e) {
    throw new ErroObjetivos('Não consigo ler o ficheiro ' + ficheiro + ': ' + (e && e.code === 'ENOENT' ? 'não existe.' : e.message));
  }
  try {
    return JSON.parse(String(texto).replace(/^\uFEFF/, ''));
  } catch (e) {
    throw new ErroObjetivos('O ficheiro ' + ficheiro + ' não é JSON: ' + e.message);
  }
}

/* Escreve o plano e relê-o pelos uuids, mesmo que a escrita falhe (para dizer o que ficou).
   Recebe: d — as dependências; a — o alvo; plano — o de planoDoRoadmap ou
   planoDoDetalhe; objetivoId; passoId (ou null).
   Devolve: o resultadoDaReleitura; lança ErroObjetivos se não ficou tudo. */
function escreverERelar(d, a, plano, objetivoId, passoId) {
  confereAlvo(a);
  let erro = null;
  try { d.escrever(a, plano.sql); } catch (e) { erro = e; }
  let r;
  try {
    r = resultadoDaReleitura(ler(d, a, sqlReler([...plano.ids.values()], objetivoId, passoId)), plano);
  } catch (e) {
    if (!erro) throw e;
    erro.message += ' (Não consegui reler o que ficou: ' + e.message + ')';
    throw erro;
  }
  if (erro) {
    erro.message += ' Ficaram ' + r.passos + ' de ' + r.esperados + ' passos.';
    throw erro;
  }
  if (r.passos === 0) {
    throw new ErroObjetivos('Nada ficou escrito: ' + (passoId ? 'o passo' : 'o objetivo') + ' mudou entre a leitura e a escrita (passos novos, outras datas, '
      + 'removido, ou o teto de ' + MAX_PASSOS + ' passos). Corre o ver e tenta de novo.');
  }
  if (r.passos !== r.esperados || r.ligacoes !== r.esperadas || !r.pedidoLimpo) {
    throw new ErroObjetivos('A escrita ficou a meio: ' + r.passos + ' de ' + r.esperados + ' passos, ' + r.ligacoes + ' de ' + r.esperadas + ' ligações'
      + (r.pedidoLimpo ? '' : ', o pedido continua aberto') + '. Vê com o ver.');
  }
  return r;
}

/* pedidos: os pedidos de roadmap e de detalhe, em texto ou em JSON.
   Recebe: o — as opções lidas; d — as dependências.
   Devolve: o texto a escrever no stdout. */
function cmdPedidos(o, d) {
  const a = alvoDe(o.alvo);
  const dados = dadosDosPedidos(ler(d, a, sqlPedidos()), hojeEmLisboa(d.agora()));
  return o.json ? JSON.stringify(Object.assign({ alvo: a.nome }, dados), null, 2) : textoDosPedidos(dados, a);
}

/* ver: um objetivo inteiro, em árvore ou em JSON.
   Recebe: o — as opções lidas; d — as dependências.
   Devolve: o texto a escrever no stdout. */
function cmdVer(o, d) {
  const a = alvoDe(o.alvo);
  const [objs, passos, ligacoes] = ler(d, a, sqlObjetivo(o.id));
  const linha = escolherUm(objs, o.id, 'objetivo', a);
  const obj = objetivoDasLinhas(linha, passos, ligacoes, hojeEmLisboa(d.agora()));
  return o.json ? JSON.stringify({ alvo: a.nome, objetivo: obj }, null, 2) : textoDoObjetivo(obj, a);
}

/* escrever: o roadmap de um objetivo, numa só escrita, relida pelos uuids.
   Recebe: o — as opções lidas; d — as dependências.
   Devolve: o texto a escrever no stdout. */
function cmdEscrever(o, d) {
  const a = alvoDe(o.alvo);
  const entrada = lerJson(d, o.ficheiro);
  const [objs, passos] = ler(d, a, sqlObjetivo(o.id));
  const objetivo = escolherUm(objs, o.id, 'objetivo', a);
  const agora = d.agora();
  const plano = planoDoRoadmap({ objetivo, passos, entrada, hoje: hojeEmLisboa(agora), agora, novoId: d.uuid });
  const r = escreverERelar(d, a, plano, objetivo.id, null);
  return 'Roadmap escrito ' + ondeFica(a) + ' no objetivo ' + curto(objetivo.id) + ' «' + objetivo.titulo + '»: '
    + conta(r.passos, 'passo', 'passos') + ' (de ' + r.esperados + ') e ' + conta(r.ligacoes, 'ligação', 'ligações')
    + (plano.intervalo ? ', de ' + plano.intervalo.inicio + ' a ' + plano.intervalo.fim : ', sem datas') + '; o pedido ficou limpo.\n'
    + 'Vê com: node scripts/objetivos.mjs ver ' + curto(objetivo.id) + sufixoDoAlvo(a);
}

/* detalhar: os subpassos de um passo, numa só escrita, relida pelos uuids.
   Recebe: o — as opções lidas; d — as dependências.
   Devolve: o texto a escrever no stdout. */
function cmdDetalhar(o, d) {
  const a = alvoDe(o.alvo);
  const entrada = lerJson(d, o.ficheiro);
  const [ps, objs, passos] = ler(d, a, sqlPasso(o.id));
  const passo = escolherUm(ps, o.id, 'passo', a);
  const objetivo = objs.find((x) => x.id === passo.objetivo_id) || null;
  const plano = planoDoDetalhe({ passo, objetivo, passos, entrada, agora: d.agora(), novoId: d.uuid });
  const r = escreverERelar(d, a, plano, objetivo.id, passo.id);
  return 'Detalhe escrito ' + ondeFica(a) + ' no passo ' + curto(passo.id) + ' «' + passo.titulo + '»: '
    + conta(r.passos, 'subpasso', 'subpassos') + ' (de ' + r.esperados + ', a partir do nível ' + plano.nivel + ') e '
    + conta(r.ligacoes, 'ligação', 'ligações') + (plano.intervalo ? ', de ' + plano.intervalo.inicio + ' a ' + plano.intervalo.fim : ', sem datas')
    + '; o pedido de detalhe ficou limpo.\n'
    + 'Vê com: node scripts/objetivos.mjs ver ' + curto(objetivo.id) + sufixoDoAlvo(a);
}

/* juntar: copia para a base da equipa os objetivos das bases dos ambientes
   (a produção e o dev, ou só a do --de; com --local, a base isolada do ambiente). Escreve
   primeiro o que leu e o que vai copiar, grava só o que falta (INSERT OR
   IGNORE, numa transação), relê e diz quantos ficaram. Sem nada novo, não
   escreve.
   Recebe: o — as opções lidas; d — as dependências (com out, onde vai o plano).
   Devolve: o texto final a escrever no stdout; lança ErroObjetivos se não ficou tudo. */
function cmdJuntar(o, d) {
  const destino = alvoDe(o.alvo);
  const origens = (destino.local ? [ORIGENS['local-ambiente']] : o.de ? [ORIGENS[o.de]] : [ORIGENS.prod, ORIGENS.dev]).map((x) => Object.assign({}, x));
  const lidas = origens.map((a) => ({ alvo: a, linhas: ler(d, a, sqlDaOrigem()) }));
  const antes = planoDoJuntar(lidas, null);
  const plano = planoDoJuntar(lidas, ler(d, destino, sqlDoDestino(antes.chaves)));
  d.out(textoDoPlanoDoJuntar(plano, destino) + '\n');
  const sql = sqlJuntar(plano.novas);
  if (sql.length) d.escrever(destino, sql);
  const depois = ler(d, destino, sqlDoDestino(plano.chaves));
  const [objs, ps, ls] = depois.map((x) => x.length);
  const esperados = [plano.chaves.objetivos.length, plano.chaves.objetivos_passos.length, plano.chaves.objetivos_ligacoes.length];
  const texto = 'Ficaram ' + ondeFica(destino) + ': ' + objs + ' de ' + conta(esperados[0], 'objetivo', 'objetivos') + ', ' + ps + ' de '
    + conta(esperados[1], 'passo', 'passos') + ' e ' + ls + ' de ' + conta(esperados[2], 'ligação', 'ligações')
    + (sql.length ? ' (' + conta(plano.novas.objetivos.length, 'objetivo novo', 'objetivos novos') + ').' : '; não se escreveu nada.');
  if (objs !== esperados[0] || ps !== esperados[1] || ls !== esperados[2]) throw new ErroObjetivos(texto + ' Falta alguma coisa: vê com o ver.');
  return texto;
}

/* A linha de comandos: lê os argumentos, corre o comando e escreve o
   resultado (ou o erro, sem pilha quando é um dos nossos). Tudo o que escreve
   passa pelo taparSaida (os contactos no texto livre, KAN-596).
   Recebe: argv — os argumentos depois do script; deps (opcional) — as
   dependências a trocar ({ ler, escrever, agora, uuid, lerFicheiro }), para
   os testes; saida (opcional) — { out, err }, onde escrever.
   Devolve: o código de saída (0 bem, 1 falhou, 2 argumentos). */
export function principal(argv, deps, saida) {
  const para = (onde) => (t) => onde(taparSaida(t));
  const out = para((saida && saida.out) || ((t) => process.stdout.write(t)));
  const err = para((saida && saida.err) || ((t) => process.stderr.write(t)));
  try {
    const o = lerArgumentos(argv);
    const d = dependencias(Object.assign({ out }, deps));
    const fazer = { pedidos: cmdPedidos, ver: cmdVer, escrever: cmdEscrever, detalhar: cmdDetalhar, juntar: cmdJuntar }[o.comando];
    out(fazer(o, d) + '\n');
    return 0;
  } catch (e) {
    if (e instanceof ErroObjetivos || e instanceof ErroTicket || e instanceof ErroKanban) {
      err('objetivos: ' + e.message + '\n');
      return e.codigo || 1;
    }
    err('objetivos: falha inesperada: ' + (e && e.stack || e) + '\n');
    return 1;
  }
}

/* O caminho verdadeiro de um ficheiro, para comparar: o Windows chega a dar o
   mesmo sítio com nomes curtos (MARTIN~1) ou com outras maiúsculas.
   Recebe: p — o caminho.
   Devolve: o caminho resolvido, em minúsculas. */
function caminhoReal(p) {
  try { return realpathSync.native(p).toLowerCase(); } catch (e) { return path.resolve(p).toLowerCase(); }
}

// só corre a linha de comandos quando é o ponto de entrada (os testes importam as funções)
if (process.argv[1] && caminhoReal(process.argv[1]) === caminhoReal(fileURLToPath(import.meta.url))) {
  process.exitCode = principal(process.argv.slice(2));
}
