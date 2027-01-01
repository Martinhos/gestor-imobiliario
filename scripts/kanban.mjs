// O kanban da equipa, do lado do Claude: o quadro onde vivem todas as tarefas
// (as que vieram do board KAN do Jira, as que nascem na conversa e as que os
// tickets de QA e os pedidos aceites criam sozinhos), nas tabelas da migração
// 0028_kanban.sql. Vive só no dev: o back office do dev mostra-o (a secção
// Kanban) e o Claude lê-o e escreve-o daqui.
//
//   node scripts/kanban.mjs listar [--coluna <id>] [--etiqueta <e>] [--todos] [--json] [--local]
//   node scripts/kanban.mjs ver <KAN-N> [--json] [--local]
//   node scripts/kanban.mjs criar --titulo "…" [--descricao "…"] [--tipo tarefa] [--etiquetas a,b]
//        [--coluna a-fazer] [--pai KAN-N] [--prioridade 3] [--prazo AAAA-MM-DD] [--local]
//   node scripts/kanban.mjs editar <KAN-N> [--titulo …] [--descricao …] [--tipo …] [--etiquetas a,b]
//        [--prioridade 1-5] [--pai KAN-N|nenhum] [--prazo AAAA-MM-DD|nenhum] [--local]
//   node scripts/kanban.mjs mover <KAN-N> <coluna> [--local]
//   node scripts/kanban.mjs comentar <KAN-N> --texto "…" [--foto "nome=<imagem>"]… [--local]
//   node scripts/kanban.mjs ligar <KAN-N> bloqueia|bloqueado|relaciona <KAN-M> [--local]
//   node scripts/kanban.mjs importar-jira <ficheiro.json> [--local]
//   node scripts/kanban.mjs sincronizar [--local]
//
// A fila de trabalho (a forma do scripts/qa.mjs, para os cartões todos):
//   node scripts/kanban.mjs fila [--json] [--local]
//   node scripts/kanban.mjs anexo <KAN-N> [<id-do-anexo>] [--para <pasta>] [--local]
//   node scripts/kanban.mjs comecar <KAN-N> [<KAN-N>…] [--local]
//   node scripts/kanban.mjs resolver <KAN-N> --nota "…" (--commit <sha> --pontos-cegos <ficheiro.json> | --sem-commit)
//        [--provas <provas.json> | (--testar "…" | --teste "Título :: 1. … 2. …" --teste "…") --sem-provas "razão"]
//        [--foto "nome=<imagem>"]… [--local]
//   node scripts/kanban.mjs reabrir <KAN-N> [--local]
//   node scripts/kanban.mjs partir <KAN-N> (--provas <provas.json> | --teste "Título :: 1. … 2. …" --teste "…" --sem-provas "razão") [--local]
//
// As provas (a regra do Martinho, 2026-12-26: «Isto não pode voltar a
// acontecer!»): o que se dá a testar sai de um ficheiro de provas, escrito
// pelo testes/ui/passos.mjs depois de percorrer os passos na app
// (scripts/provas.mjs confere-o: as frases citadas estavam no ecrã, e a versão
// é a do commit ou mais nova). O texto dos passos vem do próprio ficheiro. Vale
// também para o comentar e o editar que escrevem um «O que testar». O que não
// se percorre na app (um email, o Android) leva --sem-provas "razão", e a
// razão fica escrita para quem testa.
//
// Os pontos cegos (KAN-483): com --commit, o resolver pede também o
// --pontos-cegos <ficheiro.json>, as respostas à lista fixa do que costuma
// ficar por testar (scripts/pontos-cegos.mjs: testado e a prova, ou não se
// aplica e não se conseguiu, com o porquê). Recusa-o incompleto, antes de
// tocar no cartão. No cartão fica só o que não se conseguiu testar, numa linha
// por baixo do «O que testar» (ou da nota, sem ele); sem nada, nada se escreve.
//
// As fotografias (KAN-497): --foto, as vezes que forem precisas, no resolver e
// no comentar. O nome diz o que se vê («depois-384-claro=C:/…/foto.png»); sem
// ele, fica o do ficheiro. Cada imagem entra como anexo, assinada pelo Claude,
// com as regras dos anexos da equipa (lib/kanban.js: o tipo lido dos bytes, 10
// MB, o teto por cartão). No resolver são do cartão (com subtickets, do pai),
// e resolver outra vez com a mesma imagem não a repete; no comentar são do
// comentário. Confere-se tudo antes de enviar, enviam-se as imagens ao R2, e
// só com todas lá é que a base se escreve, numa transação com o resto: uma que
// falhe a meio tira do R2 as que já tinham ido e deixa o cartão como estava.
//
// Os subtickets (KAN-162, as decisões do Martinho, 2026-11-25): um cartão que
// testa várias coisas diferentes parte-se em cartões próprios, um por teste,
// com a chave do pai e «-X» (KAN-126-1, KAN-126-2…), Subtarefas do pai em
// Human Tests, cada uma com o seu «O que testar» numerado na descrição, os
// seus comentários e o seu Aceitar. O pai é virtual (a decisão do Martinho,
// 2026-11-28): é o contentor dos filhos, e a coluna dele é o resultado de
// todos (worker/src/lib/kanban.js:colunaDoPai, passosDoPaiSegue): algum em A
// fazer ou Auto Tests (um comentado) → A fazer; algum em Human Tests → Human
// Tests; os que sobram em Para depois → Para depois; algum Adiado com os
// outros em Staging ou Produção → Adiado; todos em Staging ou Produção →
// Staging; todos em Produção → Produção. O mover recusa um pai com
// subtickets vivos para outra coluna que não a do resultado (move-se os
// subtickets); o comecar, o resolver, o reabrir e o partir mexem nele, e o
// promover.mjs fechar também. Todos os comandos aceitam a chave KAN-N-X. O resolver com dois ou mais
// --teste cria-os (com um só, é o --testar de sempre); resolver o pai de novo
// traz os que voltaram a A fazer para Human Tests (com todos já decididos, o
// pai vai para a coluna do resultado e diz onde ficou), ou, com --teste, troca os
// que ainda não foram aceites pelos novos (os aceites ficam). partir faz o
// mesmo a um cartão que já está em Human Tests e ainda não tem subtickets
// (para os que foram resolvidos antes disto). O comecar, o resolver e o
// reabrir de um subticket recusam-se: trata-se o pai, que os leva; o reabrir
// do pai devolve a A fazer os que ainda estavam em Human Tests.
//
// listar mostra o quadro por coluna (chave, tipo, prioridade, etiquetas e
// título de cada cartão), sem as colunas de fim (Staging, Adiado, Produção) a não ser com
// --todos ou --coluna; --json dá as colunas e os cartões na forma da rota
// GET /api/equipa/kanban. ver mostra um cartão inteiro: a descrição, a origem,
// as subtarefas, as ligações, os anexos, os comentários e o histórico. criar
// escreve a chave nova (o número a seguir ao maior, como as rotas), no topo da
// coluna; editar muda só o que se der («nenhum» remove o pai ou o prazo, e
// --etiquetas "" remove as etiquetas); mover leva o cartão para o topo da
// coluna (o id ou o nome dela): o pedido de onde um cartão veio não se mexe,
// mas o ticket de QA vai com o cartão (o gatilho kanban_qa_coluna, da
// migração 0029); comentar e ligar acrescentam. Cada escrita deixa as linhas
// certas no histórico do cartão (kanban_historico) e uma no audit_log,
// assinadas pelo Claude ({id: 'claude', nome: 'Claude'}).
//
// fila é o trabalho por fazer: os cartões não removidos em A fazer e em Auto
// Tests, uma secção por coluna pela ordem do quadro e, em cada uma, pela
// prioridade (Mais alta primeiro) e pela posição; cada cartão por extenso,
// como o ver (sem o histórico), com os bloqueios à cabeça, o comando que
// busca os anexos e os comentários todos, com os por responder (os de
// pessoas depois do último do Claude, qa.mjs:porResponder) contados e
// marcados. Lê tudo numa só chamada ao wrangler, sejam quantos forem os
// cartões. O cartão de um ticket de QA trata-se aqui, como os outros (desde
// 2026-11-24, KAN-158: fica tudo como kanban), e a fila mostra o ticket por
// extenso: a gravidade, quem o escreveu, o contexto do ecrã
// (qa.mjs:contextoLegivel), se tem captura e a resolução anterior. O cartão de
// um pedido trata-se pelo scripts/ticket.mjs (a skill ticket; um pedido que
// não está na base do dev é da produção, --prod), e a fila diz o comando.
// anexo descarrega os anexos de um cartão do R2
// (kanban/<cartao>/<anexo>, as rotas) — imagens, PDF, Word, Excel,
// PowerPoint, texto e CSV — e, num cartão de QA, a captura do ticket
// (qa/<id>, com o id «captura»), para os.tmpdir()/rendorium-kanban (ou --para),
// com a extensão do tipo verdadeiro (worker/src/lib/imagens.js:tipoDoFicheiro,
// o mesmo das rotas). comecar leva os cartões a Auto
// Tests, no topo; confere-os todos antes de escrever e recusa sem mexer em
// nenhum se um não existe, foi removido, está em Human Tests ou numa coluna
// de fim (reabre-se primeiro), vem de um pedido ou de um ticket de QA
// removido. resolver leva um cartão de A fazer ou de Auto Tests a Human
// Tests, numa só escrita, com a nota como comentário do Claude (e «Commit:
// <sha curto>» por baixo) e, com --testar, o comentário «O que testar: …»;
// com --commit, e fora da base isolada, só se o commit estiver publicado no
// dev (ticket.mjs:publicadoDev: no origin/dev e com o CI verde). reabrir
// devolve um cartão ao topo de A fazer, de qualquer coluna. Num cartão de
// QA, os três levam o ticket na mesma escrita, antes do cartão
// (worker/src/lib/kanban.js:ticketQaNaColuna, a regra das rotas e do
// qa.mjs), e o resolver grava a resolução no ticket (a nota, o commit e o
// que testar: é o que a pílula mostra); o reabrir guarda-a.
// Depois da Human Tests, o Aceitar do quadro leva o cartão a Staging (vai no
// próximo «promove») ou a Adiado (resolvido, fica no dev); Produção (o id
// concluido) é do scripts/promover.mjs fechar, depois do deploy de produção.
// importar-jira lê a exportação do board KAN ({issues: {nodes: [{key,
// fields}]}}) e cria os cartões com as mesmas chaves, as colunas pelos
// estados, os tipos, as prioridades, as etiquetas, o pai, o prazo, a
// descrição, os comentários (do «Claude (Jira)») e as datas do Jira, numa só
// escrita; uma chave que já existe salta-se e diz-se, e o contador fica no
// maior número. Confere tudo antes de escrever: um estado, um tipo ou uma
// prioridade que não conhece param o comando sem mexer na base.
// sincronizar cria e move os cartões dos pedidos de pessoas aceites, pela
// regra de worker/src/lib/kanban.js (a mesma das rotas): lê os pedidos da
// produção e do dev e escreve os cartões no dev. Repetir não muda nada. Faz
// o mesmo aos tickets de segurança da produção que o admin aceitou (KAN-506:
// estadoDaSeguranca e cartaoDaSeguranca, sem o email, o nome nem o IP de
// ninguém); os do dev ficam no back office do dev, sem cartão, e com --local
// não se leem. O cartão de um ticket de segurança trata-se, como o de um
// pedido, pelo scripts/ticket.mjs com --prod.
//
// Os alvos são dois para ler e escrever: o dev na Cloudflare (a base
// gestor-imobiliario-dev, por omissão) e a base isolada do servidor 8788
// (--local: gestor-imobiliario em .wrangler/state-revisao; a variável de
// ambiente KANBAN_PERSIST=<pasta> muda a pasta, para provas numa base própria
// sem tocar na de um servidor de pé). A produção nunca
// para escrever: confereAlvo recusa-a antes de o wrangler correr, e não há
// opção que o mude. Só o sincronizar a lê, e só com SELECT (confereLeitura
// recusa outra coisa), pela mesma via do scripts/ticket.mjs: o wrangler.toml
// do repositório tem PLACEHOLDER nos ids, por isso o id de cada base remota
// vem de `wrangler d1 list --json` e vai num wrangler.toml temporário,
// passado com -c.
//
// O SQL leva os valores escritos lá dentro (sqlEmTexto: plicas dobradas), porque
// o wrangler d1 execute não aceita parâmetros ligados. As leituras vão por
// --command (o --file remoto só devolve contagens, não as linhas); as escritas
// vão por --file, num ficheiro temporário que o wrangler corre numa transação
// (o batch local, o import remoto): o texto do Jira não cabe numa linha de
// comandos do Windows. O wrangler corre-se com o process.execPath e os
// argumentos em lista, sem shell. Com KANBAN_VERBOSO=1, cada chamada ao
// wrangler é escrita no stderr antes de correr.

import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  chaveDe, numeroDaChave, estadoDoPedido, cartaoDoPedido, estadoDaSeguranca, cartaoDaSeguranca, passosDaSincronizacao, sqlEmTexto, ticketQaNaColuna,
  TIPOS, NOMES_DOS_TIPOS, PRIORIDADES, NOMES_DAS_PRIORIDADES, numeroDoSubticket, numeroDoPai, passosDoPaiSegue, SUB_BASE,
  colunaDoPai, PAI_VIRTUAL, MAX_ANEXO, TETO_ANEXOS_CARTAO, limpaNomeDoAnexo,
} from '../worker/src/lib/kanban.js';
import {
  configDoAlvo, comRepeticao, erroDoWrangler as erroDoWranglerTicket, lerJsonDoWrangler, ErroTicket, publicadoDev,
} from './ticket.mjs';
import { faltasDaProva, porPercorrer, testesDaProva } from './provas.mjs';
import { faltasDosPontos, lerRespostas, porTestar } from './pontos-cegos.mjs';
import { porResponder, comentariosPorExtenso, contextoLegivel, quemDoTicket, ticketDaLinha, notaDaResolucao } from './qa.mjs';
import { tipoDaImagem, tipoDoFicheiro, TIPOS_DOS_ANEXOS } from '../worker/src/lib/imagens.js';
import { SQL_DO_AUTOR, semAutor, taparSaida } from '../worker/src/lib/tapar.js';

// O worker/src não tem um package.json com "type": "module", e o Node avisa no
// stderr, a cada corrida, que leu a lib/kanban.js como ES module: cala-se esse
// aviso (o código MODULE_TYPELESS_PACKAGE_JSON), e só esse.
const avisosDoNode = process.listeners('warning');
process.removeAllListeners('warning');
process.on('warning', (w) => { if (!(w && w.code === 'MODULE_TYPELESS_PACKAGE_JSON')) avisosDoNode.forEach((f) => f(w)); });

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WRANGLER = path.join(RAIZ, 'node_modules', 'wrangler', 'bin', 'wrangler.js');
// a pasta da base isolada (--local): a do 8788, ou a de KANBAN_PERSIST (relativa ao app/)
const PERSIST = pastaDaBaseIsolada(process.env.KANBAN_PERSIST);
const PASTA_TEMP = path.join(os.tmpdir(), 'rendorium-kanban');

/* A pasta da base isolada do --local: a .wrangler/state-revisao do 8788 ou,
   com a variável KANBAN_PERSIST, a que ela disser (relativa ao app/ ou
   absoluta), para provar escritas numa base própria enquanto o 8788 usa a
   dele (dois wrangler no mesmo state rebentam o SQLite).
   Recebe: valor — o da variável (ou nada).
   Devolve: o caminho absoluto. */
export function pastaDaBaseIsolada(valor) {
  const v = String(valor == null ? '' : valor).trim();
  return v ? path.resolve(RAIZ, v) : path.join(RAIZ, '.wrangler', 'state-revisao');
}

/* A pasta da base isolada como se escreve num comando (relativa ao app/, com /).
   Recebe: nada.
   Devolve: o texto («.wrangler/state-revisao», ou a de KANBAN_PERSIST). */
function persistDito() {
  const r = path.relative(RAIZ, PERSIST);
  return (r && !r.startsWith('..') && !path.isAbsolute(r) ? r : PERSIST).split(path.sep).join('/');
}

export const COMANDOS = ['listar', 'ver', 'criar', 'editar', 'mover', 'comentar', 'ligar', 'importar-jira', 'sincronizar',
  'fila', 'anexo', 'comecar', 'resolver', 'reabrir', 'partir'];
// os dois sítios onde o script lê e escreve, e só estes
export const ALVOS = {
  remoto: { nome: 'dev', local: false, base: 'gestor-imobiliario-dev' },
  local: { nome: 'local', local: true, base: 'gestor-imobiliario' },
};
// o bucket do R2 de cada um (o FILES do wrangler.toml: o env.dev e o do topo), onde vivem os anexos
const BUCKETS = { dev: 'gestor-imobiliario-dev', local: 'gestor-imobiliario' };
// a fila de trabalho: as colunas que o fila mostra, pela ordem do quadro
export const FILA = ['a-fazer', 'auto-tests'];
const A_FAZER = 'a-fazer', AUTO_TESTS = 'auto-tests', HUMAN_TESTS = 'human-tests';
// Para depois: o que quem testa tirou da frente (KAN-171); um subticket lá conta como por decidir
const PARA_DEPOIS = 'para-depois';
// a produção, só para o sincronizar LER os pedidos aceites (nunca para escrever)
export const PRODUCAO = { nome: 'prod', local: false, base: 'gestor-imobiliario' };
// quem assina o que o script escreve, e os comentários que vêm do Jira
export const CLAUDE = { id: 'claude', nome: 'Claude' };
export const AUTOR_JIRA = { id: 'claude', nome: 'Claude (Jira)' };
const PAPEL = 'script';

// o nome de cada origem de um cartão, nas linhas do listar e do ver
const NOME_DA_ORIGEM = { qa: 'ticket de QA', pedido: 'pedido', seguranca: 'ticket de segurança' };

const TETO_TITULO = 200;
const TETO_TITULO_JIRA = 255;        // o do Jira: o importar guarda o título inteiro
const TETO_DESCRICAO = 20000;
const TETO_COMENTARIO = 8000;        // o mesmo da rota dos comentários
const TETO_TEXTO_JIRA = 50000;       // uma instrução da D1 não passa dos 100 KB
const TETO_ETIQUETAS = 20;
const TETO_NOTA = 4000;              // a nota e o «o que testar» do resolver (os do qa.mjs)
const TIPOS_DE_LIGACAO = ['bloqueia', 'bloqueado', 'relaciona'];
// o id com que o anexo dá a captura de um ticket de QA (as dos anexos são uuid)
export const ID_DA_CAPTURA = 'captura';

// os estados do board KAN e a coluna de cada um (o nome sem caixa nem acentos)
export const ESTADOS_DO_JIRA = { 'a fazer': 'a-fazer', 'auto tests': 'auto-tests', 'human tests': 'human-tests', concluido: 'concluido', 'para depois': 'para-depois' };
export const TIPOS_DO_JIRA = { tarefa: 'tarefa', task: 'tarefa', epico: 'epico', epic: 'epico', historia: 'historia', story: 'historia', subtarefa: 'subtarefa', subtask: 'subtarefa', 'sub-task': 'subtarefa', bug: 'erro', erro: 'erro' };
export const PRIORIDADES_DO_JIRA = { highest: 1, 'mais alta': 1, high: 2, alta: 2, medium: 3, media: 3, low: 4, baixa: 4, lowest: 5, 'mais baixa': 5 };

export const USO = [
  'Uso:',
  '  node scripts/kanban.mjs listar [--coluna <id>] [--etiqueta <e>] [--todos] [--json] [--local]',
  '  node scripts/kanban.mjs ver <KAN-N> [--json] [--local]',
  '  node scripts/kanban.mjs criar --titulo "…" [--descricao "…"] [--tipo tarefa] [--etiquetas a,b] [--coluna a-fazer] [--pai KAN-N] [--prioridade 3] [--prazo AAAA-MM-DD] [--local]',
  '  node scripts/kanban.mjs editar <KAN-N> [--titulo …] [--descricao …] [--tipo …] [--etiquetas a,b] [--prioridade 1-5] [--pai KAN-N|nenhum] [--prazo AAAA-MM-DD|nenhum] [--provas <provas.json> | --sem-provas "razão"] [--local]',
  '  node scripts/kanban.mjs mover <KAN-N> <coluna> [--local]',
  '  node scripts/kanban.mjs comentar <KAN-N> --texto "…" [--provas <provas.json> | --sem-provas "razão"] [--foto "nome=<imagem>"]… [--local]',
  '  node scripts/kanban.mjs ligar <KAN-N> bloqueia|bloqueado|relaciona <KAN-M> [--local]',
  '  node scripts/kanban.mjs importar-jira <ficheiro.json> [--local]',
  '  node scripts/kanban.mjs sincronizar [--local]',
  '  node scripts/kanban.mjs fila [--json] [--local]',
  '  node scripts/kanban.mjs anexo <KAN-N> [<id-do-anexo>] [--para <pasta>] [--local]',
  '  node scripts/kanban.mjs comecar <KAN-N> [<KAN-N>…] [--local]',
  '  node scripts/kanban.mjs resolver <KAN-N> --nota "…" (--commit <sha> --pontos-cegos <ficheiro.json> | --sem-commit) [--provas <provas.json> | (--testar "…" | --teste "Título :: 1. … 2. …" --teste "…") --sem-provas "razão"] [--foto "nome=<imagem>"]… [--local]',
  '  node scripts/kanban.mjs reabrir <KAN-N> [--local]',
  '  node scripts/kanban.mjs partir <KAN-N> (--provas <provas.json> | --teste "Título :: 1. … 2. …" --teste "…" --sem-provas "razão") [--local]',
  '',
  'As chaves aceitam os subtickets (KAN-N-X). Um --teste é uma coisa diferente a testar: o título curto, «::», e os passos.',
  'Com dois ou mais, o resolver (e o partir, num cartão já em Human Tests) cria um subticket por teste, KAN-N-1, KAN-N-2…,',
  'em Human Tests, e o pai segue-os (todos em Staging → Staging; algum em Adiado → Adiado; um comentado → A fazer).',
  'O que se dá a testar vem de um --provas: os passos percorridos na app com node testes/ui/passos.mjs <guião> --saida <pasta>. Sem elas, só com --sem-provas "razão", que fica escrita no cartão.',
  'Com --commit, o --pontos-cegos diz o que se testou e o que não: node scripts/pontos-cegos.mjs modelo <ficheiro.json> escreve-o por preencher. No cartão fica só o que não se conseguiu testar.',
  'Cada --foto é uma imagem (PNG, JPEG ou WebP, até 10 MB) que fica como anexo; o nome diz o que se vê, por exemplo --foto "depois-384-claro=<caminho>". Sem nome, fica o do ficheiro.',
  'Tipos: ' + TIPOS.join(', ') + '. Prioridades: 1 (Mais alta) a 5 (Mais baixa), 3 é a Média.',
  'Sem --local é o kanban do dev na Cloudflare (gestor-imobiliario-dev); com --local, a base isolada do 8788 (.wrangler/state-revisao;',
  'KANBAN_PERSIST=<pasta> muda-a, para provas numa base própria).',
].join('\n');

// O erro que a linha de comandos mostra sem pilha: a mensagem chega para agir.
export class ErroKanban extends Error {
  /* Recebe: mensagem — o que correu mal, em português, já com o que fazer;
     codigo (opcional) — o código de saída (1 por omissão, 2 nos argumentos).
     Devolve: o erro, com .codigo. */
  constructor(mensagem, codigo = 1) {
    super(mensagem);
    this.codigo = codigo;
  }
}

/* ------------------------- textos pequenos ------------------------------ */

/* Um texto sem acentos, em minúsculas e com os espaços juntos: a forma de
   comparar nomes escritos à mão («Concluído», «concluido», «CONCLUÍDO»).
   Recebe: t — o texto (qualquer valor).
   Devolve: o texto normalizado. */
export function normal(t) {
  return String(t == null ? '' : t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

/* Um texto livre pronto a guardar: sem o carácter nulo (que o SQLite corta) e
   com as quebras de linha do Windows passadas a \n.
   Recebe: t — o texto (qualquer valor).
   Devolve: o texto limpo (sem aparar). */
function limpo(t) {
  return String(t == null ? '' : t).replace(/\u0000/g, '').replace(/\r\n?/g, '\n');
}

/* «1 cartão», «3 cartões»: o plural certo.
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

const DATA = new Intl.DateTimeFormat('pt-PT', {
  timeZone: 'Europe/Lisbon', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

/* Um instante em ms como data e hora de Lisboa.
   Recebe: ms — o instante (número) ou nada.
   Devolve: «28/10/2026, 14:03», ou '' sem instante. */
export function quando(ms) {
  const n = Number(ms);
  return ms == null || !Number.isFinite(n) ? '' : DATA.format(new Date(n));
}

/* Uma data do Jira em ms. O Jira escreve o fuso sem os dois pontos
   ('2026-11-08T13:00:44.217+0000'); passa-se a '+00:00' antes do Date.parse,
   e só se aceita uma data com o fuso dito (sem ele, o Date.parse leria a
   hora da máquina).
   Recebe: texto — a data do Jira.
   Devolve: o instante em ms, ou null se não for uma data com fuso. */
export function msDoJira(texto) {
  if (typeof texto !== 'string') return null;
  const t = texto.trim().replace(/([+-]\d{2})(\d{2})$/, '$1:$2');
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/.test(t)) return null;
  const ms = Date.parse(t);
  return Number.isFinite(ms) ? ms : null;
}

/* Se um texto é uma data AAAA-MM-DD que existe (o 2026-02-30 não).
   Recebe: t — o texto.
   Devolve: true ou false. */
export function dataValida(t) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(t == null ? '' : t));
  if (!m) return false;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.getUTCFullYear() === Number(m[1]) && d.getUTCMonth() === Number(m[2]) - 1 && d.getUTCDate() === Number(m[3]);
}

/* ------------------------- os valores de cada campo --------------------- */

/* Uma chave de cartão dada na linha de comandos (KAN-77, kan-77 ou 77).
   Recebe: texto — o que veio.
   Devolve: o número; lança ErroKanban (código 2) se não for uma chave. */
export function confereChave(texto) {
  const n = numeroDaChave(texto);
  if (n == null) throw new ErroKanban('«' + String(texto == null ? '' : texto) + '» não é uma chave de cartão (KAN-N, como no listar).', 2);
  return n;
}

/* O título de um cartão: uma linha só, aparada, sem o carácter nulo.
   Recebe: texto — o que veio; teto (opcional) — o máximo de caracteres.
   Devolve: o título; lança ErroKanban (código 2) se vier vazio ou comprido. */
export function confereTitulo(texto, teto = TETO_TITULO) {
  const t = limpo(texto).replace(/\s+/g, ' ').trim();
  if (!t) throw new ErroKanban('O título não pode ficar vazio.', 2);
  if (t.length > teto) throw new ErroKanban('O título passa dos ' + teto + ' caracteres.', 2);
  return t;
}

/* A descrição de um cartão (markdown, pode ficar vazia).
   Recebe: texto — o que veio.
   Devolve: a descrição aparada; lança ErroKanban (código 2) se for comprida. */
export function confereDescricao(texto) {
  const t = limpo(texto).trim();
  if (t.length > TETO_DESCRICAO) throw new ErroKanban('A descrição passa dos ' + TETO_DESCRICAO + ' caracteres.', 2);
  return t;
}

/* O texto de um comentário: de 1 a 8000 caracteres, como na rota.
   Recebe: texto — o que veio.
   Devolve: o texto aparado; lança ErroKanban (código 2) se vier vazio ou comprido. */
export function confereComentario(texto) {
  const t = limpo(texto).trim();
  if (!t) throw new ErroKanban('O comentário precisa de --texto com alguma coisa.', 2);
  if (t.length > TETO_COMENTARIO) throw new ErroKanban('O comentário passa dos ' + TETO_COMENTARIO + ' caracteres.', 2);
  return t;
}

/* O tipo de um cartão, pelo id ou pelo nome, sem caixa nem acentos
   («história», «Erro», «epico»).
   Recebe: texto — o que veio.
   Devolve: o id (de TIPOS); lança ErroKanban (código 2) com a lista se não o conhecer. */
export function confereTipo(texto) {
  const t = normal(texto);
  const id = TIPOS.find((k) => k === t || normal(NOMES_DOS_TIPOS[k]) === t);
  if (!id) throw new ErroKanban('Não conheço o tipo «' + String(texto) + '»: os tipos são ' + TIPOS.join(', ') + '.', 2);
  return id;
}

/* A prioridade de um cartão: de 1 (Mais alta) a 5 (Mais baixa), pelo número
   ou pelo nome («média», «Alta»).
   Recebe: texto — o que veio.
   Devolve: o número; lança ErroKanban (código 2) se não for uma prioridade. */
export function conferePrioridade(texto) {
  const t = normal(texto);
  const n = /^[1-5]$/.test(t) ? Number(t) : PRIORIDADES.find((p) => normal(NOMES_DAS_PRIORIDADES[p]) === t);
  if (!n) throw new ErroKanban('A prioridade «' + String(texto) + '» não existe: vai de 1 (Mais alta) a 5 (Mais baixa); 3 é a Média.', 2);
  return n;
}

/* Um prazo: uma data AAAA-MM-DD que existe, ou nada.
   Recebe: texto — o que veio; podeTirar — true para aceitar «nenhum» ou ''
   (o editar, que tira o prazo).
   Devolve: a data, ou null para tirar; lança ErroKanban (código 2) se não for uma data. */
export function conferePrazo(texto, podeTirar) {
  const t = String(texto == null ? '' : texto).trim();
  if (podeTirar && (t === '' || normal(t) === 'nenhum')) return null;
  if (!dataValida(t)) throw new ErroKanban('O prazo «' + t + '» não é uma data AAAA-MM-DD' + (podeTirar ? ' (ou «nenhum», para o remover)' : '') + '.', 2);
  return t;
}

/* O pai de um cartão: a chave, ou «nenhum» (ou '') para o remover.
   Recebe: texto — o que veio.
   Devolve: o número do pai, ou null para tirar; lança ErroKanban (código 2) se não for uma chave. */
export function conferePai(texto) {
  const t = String(texto == null ? '' : texto).trim();
  if (t === '' || normal(t) === 'nenhum') return null;
  return confereChave(t);
}

/* Uma etiqueta, normalizada como nas rotas: minúsculas, os espaços (e as
   vírgulas) passados a hífen («Em espera» → «em-espera»), até 40
   caracteres, sem caracteres de controlo.
   Recebe: texto — a etiqueta.
   Devolve: a etiqueta normalizada, ou null se não servir (vazia, comprida ou com controlo). */
export function etiquetaValida(texto) {
  const t = String(texto == null ? '' : texto).normalize('NFC').trim().toLowerCase().replace(/[\s,]+/g, '-');
  return t && t.length <= 40 && !/[\u0000-\u001f\u007f]/.test(t) ? t : null;
}

/* As etiquetas de um cartão, separadas por vírgulas («qa, design»), sem
   repetidas; '' é nenhuma.
   Recebe: texto — o que veio (ou um array).
   Devolve: as etiquetas, pela ordem do alfabeto; lança ErroKanban (código 2)
   se alguma não servir ou se passarem de 20. */
export function confereEtiquetas(texto) {
  const partes = (Array.isArray(texto) ? texto : String(texto == null ? '' : texto).split(',')).map((e) => String(e).trim()).filter(Boolean);
  const mas = partes.filter((e) => !etiquetaValida(e));
  if (mas.length) throw new ErroKanban('Etiquetas que não servem: ' + mas.map((e) => '«' + e + '»').join(', ') + ' (até 40 caracteres cada, separadas por vírgulas).', 2);
  const lista = [...new Set(partes.map(etiquetaValida))].sort();
  if (lista.length > TETO_ETIQUETAS) throw new ErroKanban('Um cartão leva até ' + TETO_ETIQUETAS + ' etiquetas.', 2);
  return lista;
}

/* Um sha de commit (7 a 40 algarismos hexadecimais), em minúsculas.
   Recebe: sha — o texto do --commit.
   Devolve: o sha aparado em minúsculas; lança ErroKanban (código 2) se não o for. */
export function confereCommit(sha) {
  const t = String(sha == null ? '' : sha).trim().toLowerCase();
  if (!/^[0-9a-f]{7,40}$/.test(t)) throw new ErroKanban('O --commit «' + t + '» não é um sha (7 a 40 algarismos hexadecimais; git log --oneline mostra-o).', 2);
  return t;
}

/* Um texto obrigatório do resolver (a --nota, o --testar): aparado, não vazio
   e até 4000 caracteres, como no scripts/qa.mjs.
   Recebe: texto — o que veio; opcao — o nome da opção, para a mensagem.
   Devolve: o texto aparado; lança ErroKanban (código 2) se vier vazio ou comprido. */
export function confereNota(texto, opcao) {
  const t = limpo(texto).trim();
  if (!t) throw new ErroKanban('O ' + opcao + ' não pode ficar vazio.', 2);
  if (t.length > TETO_NOTA) throw new ErroKanban('O ' + opcao + ' passa dos ' + TETO_NOTA + ' caracteres.', 2);
  return t;
}

/* Um --teste do resolver e do partir: uma coisa diferente a testar, «Título
   curto :: os passos» (os passos numerados, «1. … 2. …», numa linha ou em
   várias). O título vai até 120 caracteres; os passos são um texto
   obrigatório como o --testar (até 4000).
   Recebe: texto — o que veio.
   Devolve: { titulo, passos }; lança ErroKanban (código 2) sem o «::», sem
   título ou sem passos. */
export function confereTeste(texto) {
  const t = limpo(texto);
  const i = t.indexOf('::');
  if (i < 0) throw new ErroKanban('O --teste escreve-se «Título curto :: 1. … 2. …» (o título, dois pontos duas vezes e os passos): «' + t.slice(0, 80) + '».', 2);
  return { titulo: confereTitulo(t.slice(0, i), 120), passos: confereNota(t.slice(i + 2), '--teste (os passos)') };
}

/* O id de um anexo (o uuid que a rota lhe dá, como o ver e a fila o mostram),
   antes de chegar ao SQL.
   Recebe: texto — o que veio.
   Devolve: o id aparado; lança ErroKanban (código 2) se não tiver a forma. */
export function confereIdDoAnexo(texto) {
  const t = String(texto == null ? '' : texto).trim();
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(t)) throw new ErroKanban('«' + t + '» não é um id de anexo (letras, algarismos e hífenes, como a fila o mostra).', 2);
  return t;
}

/* Uma --foto da linha de comandos: «nome=caminho», ou só o caminho (fica o
   nome do ficheiro). O que vem antes do primeiro «=» só é um nome se não
   tiver barras nem dois pontos; senão, é um caminho com um «=» lá dentro.
   Recebe: texto — o que veio.
   Devolve: {nome, ficheiro}; lança ErroKanban (código 2) sem caminho ou sem nome. */
export function confereFoto(texto) {
  const t = String(texto == null ? '' : texto).trim();
  const m = /^([^=\\/:]*)=([\s\S]*)$/.exec(t);
  const ficheiro = (m ? m[2] : t).trim();
  if (!ficheiro) throw new ErroKanban('A --foto precisa do caminho da imagem («nome=<caminho>», ou só o caminho).', 2);
  const nome = limpaNomeDoAnexo(m ? m[1] : ficheiro.split(/[\\/]/).pop());
  if (!nome) throw new ErroKanban('A --foto «' + t + '» precisa de um nome antes do «=», que diga o que se vê.', 2);
  return { nome, ficheiro };
}

/* ------------------------- argumentos ----------------------------------- */

// um texto que dá passos a testar («O que testar: …» no princípio de uma linha)
const DA_A_TESTAR = /^\s*O que testar\b/im;
const CAMPOS = ['--titulo', '--descricao', '--tipo', '--etiquetas', '--prioridade', '--pai', '--prazo'];
// as opções de cada comando (as que levam valor e as que são só um sinal), os
// valores soltos que pede, os que pode levar a mais (opcionais) e se aceita
// vários do último (varios: as chaves do comecar)
const OPCOES = {
  fila: { sinais: ['--local', '--json'], valores: [], soltos: [] },
  anexo: { sinais: ['--local'], valores: ['--para'], soltos: ['a chave do cartão'], opcionais: ['o id do anexo'] },
  comecar: { sinais: ['--local'], valores: [], soltos: ['a chave do cartão'], varios: true },
  resolver: { sinais: ['--local', '--sem-commit'], valores: ['--nota', '--commit', '--pontos-cegos', '--testar', '--provas', '--sem-provas'], repetidos: ['--teste', '--foto'], soltos: ['a chave do cartão'] },
  reabrir: { sinais: ['--local'], valores: [], soltos: ['a chave do cartão'] },
  partir: { sinais: ['--local'], valores: ['--provas', '--sem-provas'], repetidos: ['--teste'], soltos: ['a chave do cartão'] },
  listar: { sinais: ['--local', '--todos', '--json'], valores: ['--coluna', '--etiqueta'], soltos: [] },
  ver: { sinais: ['--local', '--json'], valores: [], soltos: ['a chave do cartão'] },
  criar: { sinais: ['--local'], valores: CAMPOS.concat(['--coluna']), soltos: [] },
  editar: { sinais: ['--local'], valores: CAMPOS.concat(['--provas', '--sem-provas']), soltos: ['a chave do cartão'] },
  mover: { sinais: ['--local'], valores: [], soltos: ['a chave do cartão', 'a coluna'] },
  comentar: { sinais: ['--local'], valores: ['--texto', '--provas', '--sem-provas'], repetidos: ['--foto'], soltos: ['a chave do cartão'] },
  ligar: { sinais: ['--local'], valores: [], soltos: ['a chave do cartão', 'o tipo da ligação (bloqueia, bloqueado ou relaciona)', 'a chave do outro cartão'] },
  'importar-jira': { sinais: ['--local'], valores: [], soltos: ['o ficheiro .json da exportação'] },
  sincronizar: { sinais: ['--local'], valores: [], soltos: [] },
};

/* O id ou o nome de uma coluna dado na linha de comandos (confere-se com as
   colunas da base depois de as ler).
   Recebe: texto — o que veio.
   Devolve: o texto aparado; lança ErroKanban (código 2) se vier vazio ou estranho. */
function confereColunaDada(texto) {
  const t = limpo(texto).trim();
  if (!t || t.length > 80 || /[\u0000-\u001f]/.test(t)) throw new ErroKanban('A coluna «' + t + '» não serve: dá o id (a-fazer, human-tests, …) ou o nome.', 2);
  return t;
}

/* Lê a linha de comandos: o comando, os valores soltos (chaves, coluna, tipo
   de ligação, ficheiro) e as opções, aceitando «--titulo texto» e
   «--titulo=texto». Recusa o que não conhece em vez de o ignorar: uma opção
   mal escrita (--loca) ia ao dev em vez da base local.
   Recebe: argv — os argumentos depois do script (array de texto).
   Devolve: { comando, local, todos, json, numero, numeros, outro, coluna,
   etiqueta, ligacao, ficheiro, texto, campos, anexo, para, nota, commit,
   semCommit, pontosCegos, testar, testes, fotos, provas, semProvas } — campos tem só os campos dados (no criar, com os
   valores de omissão); numeros só no comecar (as chaves, sem repetidas);
   lança ErroKanban (código 2) com a razão e o uso. */
export function lerArgumentos(argv) {
  const lista = Array.isArray(argv) ? argv.slice() : [];
  const comando = lista.shift();
  const falha = (porque) => { throw new ErroKanban(porque + '\n\n' + USO, 2); };
  if (!comando) falha('Falta o comando.');
  if (!COMANDOS.includes(comando)) falha('Não conheço o comando «' + comando + '».');
  const { sinais, valores, repetidos = [], soltos: pedidos, opcionais = [], varios = false } = OPCOES[comando];
  const r = {
    comando, local: false, todos: false, json: false, numero: null, numeros: null, outro: null, coluna: null, etiqueta: null,
    ligacao: null, ficheiro: null, texto: null, campos: {}, anexo: null, para: null, nota: null, commit: null, semCommit: false, pontosCegos: null, testar: null, testes: [], fotos: [], provas: null, semProvas: null,
  };
  const dados = {};
  const varias = {};
  const soltos = [];
  for (let i = 0; i < lista.length; i++) {
    const a = String(lista[i]);
    if (!a.startsWith('--')) { soltos.push(a); continue; }
    const igual = a.indexOf('=');
    const nome = igual > 0 ? a.slice(0, igual) : a;
    if (sinais.includes(nome)) {
      if (igual > 0) falha('A opção ' + nome + ' não leva valor.');
      r[nome === '--sem-commit' ? 'semCommit' : nome.slice(2)] = true;
    } else if (valores.includes(nome) || repetidos.includes(nome)) {
      let v;
      if (igual > 0) v = a.slice(igual + 1);
      else {
        v = lista[++i];
        if (v === undefined || String(v).startsWith('--')) falha('A opção ' + nome + ' precisa de um valor (um valor que comece por -- escreve-se ' + nome + '=valor).');
      }
      if (repetidos.includes(nome)) (varias[nome] = varias[nome] || []).push(String(v));
      else if (Object.prototype.hasOwnProperty.call(dados, nome)) falha('A opção ' + nome + ' vem duas vezes.');
      else dados[nome] = String(v);
    } else falha('O comando ' + comando + ' não aceita a opção ' + nome + '.');
  }
  if (soltos.length < pedidos.length) falha('Falta ' + pedidos[soltos.length] + '.');
  const cabem = pedidos.length + opcionais.length;
  if (!varios && soltos.length > cabem) falha('Não sei o que fazer com «' + soltos.slice(cabem).join(' ') + '».');
  const tem = (k) => Object.prototype.hasOwnProperty.call(dados, k);

  if (['ver', 'editar', 'mover', 'comentar', 'ligar', 'anexo', 'comecar', 'resolver', 'reabrir', 'partir'].includes(comando)) r.numero = confereChave(soltos[0]);
  r.testes = (varias['--teste'] || []).map(confereTeste);
  r.fotos = (varias['--foto'] || []).map(confereFoto);
  if (tem('--provas')) {
    r.provas = dados['--provas'].trim();
    if (!r.provas) falha('O --provas precisa do ficheiro (o provas.json que o testes/ui/passos.mjs escreve).');
    if (r.testes.length || ['--testar', '--sem-provas', '--descricao'].some(tem)) falha('O --provas já traz os passos: não leva --testar, --teste, --descricao nem --sem-provas.');
  }
  if (tem('--sem-provas')) {
    r.semProvas = dados['--sem-provas'].replace(/\s+/g, ' ').trim().replace(/\.$/, '');
    if (r.semProvas.length < 12) falha('O --sem-provas precisa da razão, por palavras (fica escrita no cartão, para quem testa).');
  }
  // o que se dá a testar foi percorrido na app, ou diz-se que não e porquê
  if (!r.provas && !r.semProvas && (r.testes.length || tem('--testar') || ['--texto', '--descricao'].some((k) => comando !== 'criar' && tem(k) && DA_A_TESTAR.test(dados[k])))) {
    falha('O que se dá a testar precisa de provas: percorre os passos na app (node testes/ui/passos.mjs <guião> --saida <pasta>) e dá o --provas <pasta>/<KAN-N>/provas.json. Se não se percorrem na app, --sem-provas "razão".');
  }
  if (comando === 'comecar') r.numeros = soltos.map(confereChave).filter((n, i, todos) => todos.indexOf(n) === i);
  if (comando === 'anexo') {
    if (soltos.length > 1) r.anexo = confereIdDoAnexo(soltos[1]);
    if (tem('--para')) {
      r.para = dados['--para'].trim();
      if (!r.para) falha('O --para precisa de uma pasta.');
    }
  }
  if (comando === 'resolver') {
    if (!tem('--nota')) falha('O resolver precisa de --nota com o que se fez (fica como comentário do Claude no cartão).');
    r.nota = confereNota(dados['--nota'], '--nota');
    if (tem('--commit') && r.semCommit) falha('Ou --commit ou --sem-commit, não os dois.');
    if (!tem('--commit') && !r.semCommit) falha('O resolver precisa de --commit <sha> (a mudança, publicada no dev) ou de --sem-commit (não houve código a mudar).');
    if (tem('--commit')) r.commit = confereCommit(dados['--commit']);
    if (tem('--pontos-cegos')) r.pontosCegos = dados['--pontos-cegos'].trim();
    if (r.commit && !r.pontosCegos) {
      falha('Com --commit, o resolver precisa de --pontos-cegos <ficheiro.json>: o que se testou, o que não se aplica e o que não se conseguiu testar. Faz o ficheiro com node scripts/pontos-cegos.mjs modelo <ficheiro.json> e preenche-o.');
    }
    if (tem('--testar')) r.testar = confereNota(dados['--testar'], '--testar');
    if (r.testar && r.testes.length) falha('Ou --testar (um teste só) ou --teste (um por coisa diferente a testar), não os dois.');
    // um --teste só é um teste só: vai como o --testar de sempre, sem subtickets
    if (r.testes.length === 1) { r.testar = r.testes[0].titulo + ': ' + r.testes[0].passos; r.testes = []; }
  }
  if (comando === 'partir' && !r.provas && r.testes.length < 2) {
    falha('O partir precisa de dois ou mais --teste "Título :: passos" (um subticket por coisa diferente a testar).');
  }
  if (r.testes.length > SUB_BASE - 1) falha('Um cartão leva até ' + (SUB_BASE - 1) + ' subtickets.');
  if (comando === 'mover') r.coluna = confereColunaDada(soltos[1]);
  if (comando === 'ligar') {
    const tipo = normal(soltos[1]);
    if (!TIPOS_DE_LIGACAO.includes(tipo)) falha('Não conheço a ligação «' + soltos[1] + '»: é bloqueia, bloqueado ou relaciona.');
    r.ligacao = tipo;
    r.outro = confereChave(soltos[2]);
    if (r.outro === r.numero) falha('Um cartão não se liga a si mesmo.');
  }
  if (comando === 'importar-jira') {
    r.ficheiro = soltos[0].trim();
    if (!r.ficheiro) falha('Falta o ficheiro .json da exportação.');
  }
  if (comando === 'listar') {
    if (tem('--coluna')) r.coluna = confereColunaDada(dados['--coluna']);
    if (tem('--etiqueta')) {
      r.etiqueta = etiquetaValida(dados['--etiqueta']);
      if (!r.etiqueta) falha('A etiqueta «' + dados['--etiqueta'] + '» não serve (até 40 caracteres).');
    }
  }
  if (comando === 'comentar') {
    if (!tem('--texto') && !r.provas) falha('O comentar precisa de --texto com o comentário.');
    r.texto = tem('--texto') ? confereComentario(dados['--texto']) : '';
  }
  if (comando === 'criar' || comando === 'editar') {
    const c = r.campos;
    if (tem('--titulo')) c.titulo = confereTitulo(dados['--titulo']);
    if (tem('--descricao')) c.descricao = confereDescricao(dados['--descricao']);
    if (tem('--tipo')) c.tipo = confereTipo(dados['--tipo']);
    if (tem('--etiquetas')) c.etiquetas = confereEtiquetas(dados['--etiquetas']);
    if (tem('--prioridade')) c.prioridade = conferePrioridade(dados['--prioridade']);
    if (tem('--pai')) c.pai = conferePai(dados['--pai']);
    if (tem('--prazo')) c.prazo = conferePrazo(dados['--prazo'], comando === 'editar');
    if (comando === 'criar') {
      if (!tem('--titulo')) falha('O criar precisa de --titulo.');
      r.coluna = tem('--coluna') ? confereColunaDada(dados['--coluna']) : 'a-fazer';
      r.campos = Object.assign({ descricao: '', tipo: 'tarefa', etiquetas: [], prioridade: 3, pai: null, prazo: null }, c);
    } else if (!Object.keys(c).length && !r.provas) {
      falha('O editar precisa de pelo menos um campo: ' + CAMPOS.join(', ') + '.');
    }
  }
  return r;
}

/* ------------------------- o alvo: dev ou local; a produção só a ler ---- */

/* O alvo de um comando: o dev na Cloudflare ou a base isolada do 8788.
   Recebe: local — true para a base isolada (--local).
   Devolve: uma cópia do alvo ({ nome, local, base }). */
export function alvoDe(local) {
  return Object.assign({}, local ? ALVOS.local : ALVOS.remoto);
}

/* Onde fica o alvo, dito para pessoas.
   Recebe: a — o alvo.
   Devolve: «no dev (gestor-imobiliario-dev)», «na base isolada (--local)» ou «na produção (…)». */
export function ondeFica(a) {
  return { dev: 'no dev (gestor-imobiliario-dev)', local: 'na base isolada (--local)', prod: 'na produção (gestor-imobiliario)' }[a && a.nome] || '?';
}

/* Se o alvo é, tal e qual, um dos dados.
   Recebe: a — o alvo; lista — os alvos permitidos.
   Devolve: true ou false. */
function umDe(a, lista) {
  return !!a && typeof a === 'object' && lista.some((b) => b.nome === a.nome && b.local === a.local && b.base === a.base);
}

/* A guarda das escritas: só passam os dois pares de ALVOS, exatamente. A
   base gestor-imobiliario sem --local É a produção (o mesmo nome, outro
   sítio), e recusa-se aqui, antes de qualquer chamada ao wrangler.
   Recebe: a — o alvo ({ nome, local, base }).
   Devolve: o mesmo alvo; lança ErroKanban se não for o dev nem a base isolada. */
export function confereAlvo(a) {
  if (!umDe(a, Object.values(ALVOS))) {
    const onde = a && typeof a === 'object' ? (a.local ? 'local ' : 'remota ') + (a.base || '?') + ' (' + (a.nome || 'sem nome') + ')' : 'nenhuma';
    throw new ErroKanban('Recuso escrever na base ' + onde + ': este script só escreve no kanban do dev (gestor-imobiliario-dev) ou da base isolada (--local). A produção não se toca.');
  }
  return a;
}

/* Se uma instrução só lê: um SELECT só, sem «;» nem comentários fora das
   plicas (um SELECT não escreve, e sem «;» não leva outra instrução atrás).
   Recebe: sql — a instrução (texto).
   Devolve: true se só lê. */
export function soLeitura(sql) {
  const fora = String(sql == null ? '' : sql).replace(/'(?:[^']|'')*'/g, "''");
  return /^\s*SELECT\b/i.test(fora) && !/;|--|\/\*/.test(fora);
}

/* A guarda das leituras: o dev, a base isolada ou a produção, e só SELECT.
   Recebe: a — o alvo; instrucoes — o SQL (array de texto).
   Devolve: o mesmo alvo; lança ErroKanban se o alvo não for um destes ou se
   alguma instrução não for um SELECT só. */
export function confereLeitura(a, instrucoes) {
  if (!umDe(a, Object.values(ALVOS).concat([PRODUCAO]))) {
    throw new ErroKanban('Recuso ler a base ' + (a && a.base ? a.base : '?') + ': este script só lê o dev, a base isolada (--local) e, para sincronizar, a produção.');
  }
  if (!Array.isArray(instrucoes) || !instrucoes.length) throw new ErroKanban('Nada para ler.');
  const ma = instrucoes.find((s) => !soLeitura(s));
  if (ma !== undefined) throw new ErroKanban('Recuso: as leituras são só SELECT, e isto não é: ' + String(ma).slice(0, 120));
  return a;
}

/* ------------------------- SQL ------------------------------------------ */

/* Uma instrução com os valores escritos lá dentro (plicas dobradas: a
   worker/src/lib/kanban.js:sqlEmTexto).
   Recebe: sql — o SQL com um ? por valor; params (opcional) — os valores.
   Devolve: o texto da instrução. */
export function instrucao(sql, params) {
  return sqlEmTexto({ sql, params: (params || []).map((v) => (typeof v === 'string' ? limpo(v) : v)) });
}

/* O texto que o wrangler corre: as instruções separadas por «;» e uma
   quebra de linha. O wrangler tira do texto o primeiro «BEGIN TRANSACTION;» e
   o primeiro «COMMIT;» que encontrar — mesmo dentro de um texto entre plicas
   — e recusa um segundo BEGIN TRANSACTION; um texto livre que os traga parte-se
   em dois pedaços colados com || (o valor guardado é o mesmo). Só há texto
   livre entre plicas: o SQL do script não tem estas palavras.
   Recebe: instrucoes — o SQL (array de texto).
   Devolve: o texto. */
export function paraWrangler(instrucoes) {
  return instrucoes.map((s) => String(s).replace(/BEGIN TRANSACTION/g, "BEGIN TRANS' || 'ACTION")).join(';\n');
}

/* O ficheiro de SQL de uma escrita: uma linha de comentário com a marca (o
   import remoto reconhece um ficheiro igual pelo md5, e cada escrita é outra)
   e as instruções, cada uma acabada em «;».
   Recebe: instrucoes — o SQL (array de texto); marca — o que distingue esta escrita.
   Devolve: o texto do ficheiro. */
export function textoDoFicheiro(instrucoes, marca) {
  return '-- scripts/kanban.mjs ' + String(marca).replace(/\s+/g, ' ') + '\n' + paraWrangler(instrucoes) + ';\n';
}

// as colunas de um cartão na forma curta (a CartaoCurto das rotas); c é o cartão, p o pai, k a coluna
const CURTO = 'c.id, c.numero, c.sub, c.tipo, c.titulo, c.coluna_id, c.posicao, c.prioridade, c.responsavel_id, c.responsavel_nome, c.prazo,'
  + ' c.origem_tipo, c.origem_id, c.origem_estado, c.created_at, c.updated_at, c.concluido_at, c.removed_at,'
  + ' p.numero AS pai_numero, p.titulo AS pai_titulo, p.tipo AS pai_tipo,'
  + " (SELECT GROUP_CONCAT(e.etiqueta, ',') FROM kanban_etiquetas e WHERE e.cartao_id = c.id) AS etiquetas,"
  + ' (SELECT COUNT(*) FROM kanban_comentarios m WHERE m.cartao_id = c.id AND m.removed_at IS NULL) AS comentarios,'
  + ' (SELECT COUNT(*) FROM kanban_anexos x WHERE x.cartao_id = c.id) AS anexos,'
  + ' (SELECT COUNT(*) FROM kanban_cartoes f WHERE f.pai_id = c.id AND f.removed_at IS NULL) AS sub_total,'
  + ' (SELECT COUNT(*) FROM kanban_cartoes f JOIN kanban_colunas fc ON fc.id = f.coluna_id WHERE f.pai_id = c.id AND f.removed_at IS NULL AND fc.fim = 1) AS sub_feitas,'
  + ' EXISTS (SELECT 1 FROM kanban_ligacoes l JOIN kanban_cartoes b ON b.id = l.de_id LEFT JOIN kanban_colunas bc ON bc.id = b.coluna_id'
  + " WHERE l.para_id = c.id AND l.tipo = 'bloqueia' AND b.removed_at IS NULL AND COALESCE(bc.fim, 0) = 0) AS bloqueado";
const DE_CARTOES = ' FROM kanban_cartoes c LEFT JOIN kanban_cartoes p ON p.id = c.pai_id LEFT JOIN kanban_colunas k ON k.id = c.coluna_id';
const ORDEM_DO_QUADRO = ' ORDER BY COALESCE(k.ordem, 999999), c.posicao, c.numero';
// o id de um cartão pelo número, para as subconsultas
const ID_DO_NUMERO = '(SELECT id FROM kanban_cartoes WHERE numero = ?)';

/* O SELECT das colunas, pela ordem, cada uma com o total de cartões (sem filtros).
   Recebe: nada.
   Devolve: o SQL (texto). */
export function sqlColunas() {
  return 'SELECT k.id, k.nome, k.ordem, k.fim, k.fixa,'
    + ' (SELECT COUNT(*) FROM kanban_cartoes c WHERE c.coluna_id = k.id AND c.removed_at IS NULL) AS total'
    + ' FROM kanban_colunas k ORDER BY k.ordem, k.id';
}

/* O listar numa só chamada: as colunas e os cartões não removidos, por coluna
   e posição; sem todos, só os das colunas que não são de fim.
   Recebe: todos — true para juntar os das colunas de fim (Staging, Adiado, Produção).
   Devolve: as duas instruções (array de texto). */
export function sqlListar(todos) {
  return [sqlColunas(), 'SELECT ' + CURTO + DE_CARTOES + ' WHERE c.removed_at IS NULL' + (todos ? '' : ' AND COALESCE(k.fim, 0) = 0') + ORDEM_DO_QUADRO];
}

/* O ver numa só chamada: o cartão (também removido), as subtarefas, os
   comentários, o histórico, as ligações (dos dois lados), os anexos, a
   origem (o texto do ticket de QA ou o assunto do pedido) e as colunas.
   Recebe: numero — o N do cartão.
   Devolve: as oito instruções (array de texto). */
export function sqlVer(numero) {
  const id = ID_DO_NUMERO;
  return [
    instrucao('SELECT ' + CURTO + ', c.descricao, c.relator_id, c.relator_nome, c.removed_by' + DE_CARTOES + ' WHERE c.numero = ?', [numero]),
    instrucao('SELECT ' + CURTO + DE_CARTOES + ' WHERE c.pai_id = ' + id + ' AND c.removed_at IS NULL' + ORDEM_DO_QUADRO, [numero]),
    instrucao('SELECT id, autor_id, autor_nome, texto, created_at, updated_at FROM kanban_comentarios WHERE cartao_id = ' + id + ' AND removed_at IS NULL ORDER BY created_at, id', [numero]),
    instrucao('SELECT at, autor_id, autor_nome, campo, antes, depois FROM kanban_historico WHERE cartao_id = ' + id + ' ORDER BY at, id', [numero]),
    instrucao("SELECT l.id, CASE WHEN l.tipo = 'relaciona' THEN 'relaciona' WHEN l.de_id = x.id THEN 'bloqueia' ELSE 'bloqueado' END AS tipo,"
      + ' o.numero, o.titulo, o.tipo AS cartao_tipo, o.coluna_id, o.removed_at'
      + ' FROM kanban_ligacoes l JOIN (SELECT id FROM kanban_cartoes WHERE numero = ?) x ON l.de_id = x.id OR l.para_id = x.id'
      + ' JOIN kanban_cartoes o ON o.id = CASE WHEN l.de_id = x.id THEN l.para_id ELSE l.de_id END'
      + ' ORDER BY l.created_at, l.id', [numero]),
    // a.* e não a lista: o comentario_id (a 0034, KAN-165) vem quando a base já o tem, e uma base de antes não rebenta
    instrucao('SELECT a.* FROM kanban_anexos a WHERE a.cartao_id = ' + id + ' ORDER BY a.created_at, a.id', [numero]),
    sqlOrigens('c.numero = ?', [numero]),
    sqlColunas(),
  ];
}

/* O cartão, para se mexer nele: a forma curta e a descrição.
   Recebe: numero — o N.
   Devolve: o SQL (texto). */
export function sqlUmCartao(numero) {
  return instrucao('SELECT ' + CURTO + ', c.descricao' + DE_CARTOES + ' WHERE c.numero = ?', [numero]);
}

/* Todos os cartões, só com o que a árvore dos pais pede (os ciclos e os tipos).
   Recebe: nada.
   Devolve: o SQL (texto). */
export function sqlArvore() {
  return 'SELECT id, numero, tipo, titulo, pai_id, removed_at FROM kanban_cartoes';
}

// os cartões da fila (não removidos, nas colunas de FILA), para as subconsultas
const IDS_DA_FILA = 'SELECT id FROM kanban_cartoes WHERE removed_at IS NULL AND coluna_id IN (' + FILA.map(() => '?').join(', ') + ')';

// o que se lê de um ticket de QA para o tratar pelo cartão (os nomes de qa.mjs:ticketDaLinha): o nome é o
// de alguém da equipa, que é quem os escreve, e fica; o email nem se pede (KAN-596)
const DO_TICKET_QA = ['q.body', 'q.severity', 'q.context', 'q.image_key', 'q.resolution', 'q.resolved_at', 'q.created_at', 'q.updated_at',
  'q.removed_at AS ticket_removed_at', 'q.user_id', 'q.discord_id', 'q.discord_nome', 'u.name AS autor_nome'];

/* A origem dos cartões dados (o ticket de QA ou o pedido, se estiver nesta
   base): o tipo, o id, o estado e o resumo (o texto do ticket, o assunto do
   pedido), com o número do cartão; num ticket de QA, também o resto do
   ticket (DO_TICKET_QA: a gravidade, o contexto, a captura, a resolução,
   quem o escreveu e se foi removido), que num pedido vem a NULL. Num pedido
   vem quem o escreveu, que o ler tapa no assunto e tira.
   Recebe: onde — a condição sobre os cartões c (texto com ?); params — os valores dela.
   Devolve: a instrução (texto). */
function sqlOrigens(onde, params) {
  return instrucao("SELECT c.numero, 'qa' AS tipo, q.id, q.status AS estado, q.body AS resumo, " + DO_TICKET_QA.join(', ') + ', NULL AS de_nome, NULL AS de_email FROM qa_tickets q'
    + " JOIN kanban_cartoes c ON c.origem_tipo = 'qa' AND c.origem_id = q.id LEFT JOIN users u ON u.id = q.user_id WHERE " + onde
    + " UNION ALL SELECT c.numero, 'pedido', t.id, t.status, t.subject, " + DO_TICKET_QA.map(() => 'NULL').join(', ') + ', ' + SQL_DO_AUTOR + ' FROM tickets t'
    + " JOIN kanban_cartoes c ON c.origem_tipo = 'pedido' AND c.origem_id = t.id LEFT JOIN users u ON u.id = t.user_id WHERE " + onde, params.concat(params));
}

/* A fila numa só chamada, sejam quantos forem os cartões: as colunas, os
   cartões não removidos de A fazer e de Auto Tests (por extenso, pela coluna,
   pela prioridade e pela posição), as subtarefas deles, os comentários, as
   ligações dos dois lados (com a coluna do outro cartão), os anexos e as
   origens.
   Recebe: nada.
   Devolve: as sete instruções (array de texto). */
export function sqlFila() {
  const naFila = 'c.removed_at IS NULL AND c.coluna_id IN (' + FILA.map(() => '?').join(', ') + ')';
  return [
    sqlColunas(),
    instrucao('SELECT ' + CURTO + ', c.descricao, c.relator_id, c.relator_nome' + DE_CARTOES + ' WHERE ' + naFila
      + ' ORDER BY COALESCE(k.ordem, 999999), c.prioridade, c.posicao, c.numero', FILA),
    instrucao('SELECT ' + CURTO + DE_CARTOES + ' WHERE c.removed_at IS NULL AND c.pai_id IN (' + IDS_DA_FILA + ')' + ORDEM_DO_QUADRO, FILA),
    instrucao('SELECT x.numero AS cartao, m.id, m.autor_id, m.autor_nome, m.texto, m.created_at, m.updated_at'
      + ' FROM kanban_comentarios m JOIN kanban_cartoes x ON x.id = m.cartao_id'
      + ' WHERE m.removed_at IS NULL AND m.cartao_id IN (' + IDS_DA_FILA + ') ORDER BY m.created_at, m.id', FILA),
    instrucao("SELECT x.numero AS cartao, l.id, CASE WHEN l.tipo = 'relaciona' THEN 'relaciona' WHEN l.de_id = x.id THEN 'bloqueia' ELSE 'bloqueado' END AS tipo,"
      + ' o.numero, o.titulo, o.tipo AS cartao_tipo, o.coluna_id, o.removed_at'
      + ' FROM kanban_ligacoes l JOIN (SELECT id, numero FROM kanban_cartoes WHERE id IN (' + IDS_DA_FILA + ')) x ON l.de_id = x.id OR l.para_id = x.id'
      + ' JOIN kanban_cartoes o ON o.id = CASE WHEN l.de_id = x.id THEN l.para_id ELSE l.de_id END'
      + ' ORDER BY l.created_at, l.id', FILA),
    // a.*, como no sqlVer: com o comentario_id de um anexo que veio com uma resposta da pílula (a 0034), quando a base o tem
    instrucao('SELECT x.numero AS cartao, a.*'
      + ' FROM kanban_anexos a JOIN kanban_cartoes x ON x.id = a.cartao_id WHERE a.cartao_id IN (' + IDS_DA_FILA + ') ORDER BY a.created_at, a.id', FILA),
    sqlOrigens(naFila, FILA),
  ];
}

/* Os cartões dados, para os conferir antes de lhes mexer (o comecar, o
   resolver, o reabrir): a forma curta e a descrição de cada um (também os
   removidos), as colunas e as origens deles.
   Recebe: numeros — os N (array de inteiros).
   Devolve: as três instruções (array de texto). */
export function sqlConferir(numeros) {
  const lugares = numeros.map(() => '?').join(', ');
  return [
    instrucao('SELECT ' + CURTO + ', c.descricao' + DE_CARTOES + ' WHERE c.numero IN (' + lugares + ') ORDER BY c.numero', numeros),
    sqlColunas(),
    sqlOrigens('c.numero IN (' + lugares + ')', numeros),
  ];
}

/* Os anexos de um cartão, com a chave do R2, o próprio cartão (para dizer
   se não existe) e, num cartão de QA, a captura do ticket (se a tiver e o
   ticket não foi removido).
   Recebe: numero — o N.
   Devolve: as três instruções (array de texto). */
export function sqlAnexos(numero) {
  return [
    instrucao('SELECT id, numero, removed_at FROM kanban_cartoes WHERE numero = ?', [numero]),
    instrucao('SELECT a.id, a.chave, a.nome, a.tipo, a.tamanho FROM kanban_anexos a WHERE a.cartao_id = ' + ID_DO_NUMERO + ' ORDER BY a.created_at, a.id', [numero]),
    instrucao("SELECT q.id, q.image_key FROM qa_tickets q JOIN kanban_cartoes c ON c.origem_tipo = 'qa' AND c.origem_id = q.id"
      + ' WHERE c.numero = ? AND q.removed_at IS NULL AND q.image_key IS NOT NULL', [numero]),
  ];
}

/* A linha do audit_log de uma escrita do script (quem 'claude', papel
   'script'), como as rotas da equipa deixam; com condicao, só se ela se
   cumprir (um INSERT … SELECT … WHERE).
   Recebe: acao — 'kanban.criar', …; alvo — 'KAN-N' (ou outro texto); detalhe
   — texto curto (ou null); agora — o instante em ms; condicao (opcional) — o
   SQL do FROM … WHERE … que confirma que a escrita pegou, já com os valores.
   Devolve: a instrução (texto). */
export function sqlAuditoria(acao, alvo, detalhe, agora, condicao) {
  const d = detalhe == null ? null : String(detalhe).replace(/\s+/g, ' ').trim().slice(0, 500);
  return instrucao('INSERT INTO audit_log (at, quem, nome, papel, acao, alvo, detalhe) SELECT ?, ?, ?, ?, ?, ?, ?', [agora, CLAUDE.id, CLAUDE.nome, PAPEL, acao, alvo, d])
    + (condicao ? ' ' + condicao : '');
}

/* Uma linha do histórico de um cartão.
   Recebe: cartaoId — o id do cartão; agora — o instante em ms; autor —
   {id, nome}; campo — o que mudou; antes e depois — o texto (ou null).
   Devolve: a instrução (texto). */
function sqlHistorico(cartaoId, agora, autor, campo, antes, depois) {
  return instrucao('INSERT INTO kanban_historico (cartao_id, at, autor_id, autor_nome, campo, antes, depois) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [cartaoId, agora, autor.id, autor.nome || '', campo, antes == null ? null : String(antes), depois == null ? null : String(depois)]);
}

/* O criar: sobe o contador (para o maior de ultimo e do maior número que
   exista, mais um), insere o cartão no topo da coluna com esse número, as
   etiquetas, o pai, a linha «criado» do histórico e o rasto. Tudo pega no
   cartão pelo uuid, numa transação.
   Recebe: c — {titulo, descricao, tipo, etiquetas, prioridade, pai (o número
   ou null), prazo}; coluna — {id, fim}; agora — ms; uuid — o id novo; autor — {id, nome}.
   Devolve: as instruções (array de texto). */
export function sqlCriar(c, coluna, agora, uuid, autor = CLAUDE) {
  const out = [
    'UPDATE kanban_contador SET ultimo = MAX(ultimo, (SELECT COALESCE(MAX(numero), 0) FROM kanban_cartoes)) + 1 WHERE id = 1',
    instrucao('INSERT INTO kanban_cartoes (id, numero, tipo, titulo, descricao, coluna_id, posicao, prioridade, relator_id, relator_nome,'
      + ' pai_id, prazo, created_at, updated_at, concluido_at)'
      + ' SELECT ?, (SELECT ultimo FROM kanban_contador WHERE id = 1), ?, ?, ?, ?,'
      + ' (SELECT COALESCE(MIN(posicao), 1024) - 1024 FROM kanban_cartoes WHERE coluna_id = ? AND removed_at IS NULL),'
      + ' ?, ?, ?, (SELECT id FROM kanban_cartoes WHERE numero = ? AND removed_at IS NULL), ?, ?, ?, ?',
    [uuid, c.tipo, c.titulo, c.descricao || '', coluna.id, coluna.id, c.prioridade, autor.id, autor.nome || '', c.pai == null ? null : c.pai,
      c.prazo || null, agora, agora, coluna.fim ? agora : null]),
  ];
  (c.etiquetas || []).forEach((e) => out.push(instrucao('INSERT OR IGNORE INTO kanban_etiquetas (cartao_id, etiqueta) VALUES (?, ?)', [uuid, e])));
  out.push(sqlHistorico(uuid, agora, autor, 'criado', null, coluna.id));
  // o alvo do rasto é a chave, que só a base sabe: lê-se do próprio cartão
  out.push(instrucao("INSERT INTO audit_log (at, quem, nome, papel, acao, alvo, detalhe) SELECT ?, ?, ?, ?, 'kanban.criar', 'KAN-' || numero, ? FROM kanban_cartoes WHERE id = ?",
    [agora, CLAUDE.id, CLAUDE.nome, PAPEL, c.titulo.slice(0, 500), uuid]));
  return out;
}

/* O editar: um UPDATE e uma linha de histórico por campo que mudou (o pai e
   o tipo pela chave e pelo id, as etiquetas como lista separada por vírgulas),
   o updated_at e o rasto.
   Recebe: cartao — o cartão como está (cartaoDaLinha, com id); mudancas — a
   lista de {campo, antes, depois, valor} (mudancasDoEditar); paiId — o id do
   pai novo (quando o pai muda); agora — ms; autor — {id, nome}.
   Devolve: as instruções (array de texto). */
export function sqlEditar(cartao, mudancas, paiId, agora, autor = CLAUDE) {
  const out = [];
  const coluna = { titulo: 'titulo', descricao: 'descricao', tipo: 'tipo', prioridade: 'prioridade', prazo: 'prazo' };
  mudancas.forEach((m) => {
    if (m.campo === 'etiquetas') {
      out.push(instrucao('DELETE FROM kanban_etiquetas WHERE cartao_id = ?', [cartao.id]));
      m.valor.forEach((e) => out.push(instrucao('INSERT OR IGNORE INTO kanban_etiquetas (cartao_id, etiqueta) VALUES (?, ?)', [cartao.id, e])));
    } else if (m.campo === 'pai') {
      out.push(instrucao('UPDATE kanban_cartoes SET pai_id = ? WHERE id = ?', [paiId, cartao.id]));
    } else {
      out.push(instrucao('UPDATE kanban_cartoes SET ' + coluna[m.campo] + ' = ? WHERE id = ?', [m.valor, cartao.id]));
    }
    out.push(sqlHistorico(cartao.id, agora, autor, m.campo, m.antes, m.depois));
  });
  if (out.length) {
    out.push(instrucao('UPDATE kanban_cartoes SET updated_at = ? WHERE id = ?', [agora, cartao.id]));
    out.push(sqlAuditoria('kanban.editar', cartao.chave, mudancas.map((m) => m.campo).join(', '), agora));
  }
  return out;
}

/* O mover: para o topo da coluna (a posição a 1024 acima do primeiro que lá
   está). Mudar de coluna deixa a linha «coluna» no histórico e acerta o
   concluido_at (posto ao chegar a uma coluna de fim, tirado ao sair); subir
   na mesma coluna não deixa linha. O pedido de onde um cartão veio não se
   mexe; o ticket de QA sim: o gatilho kanban_qa_coluna (a migração 0029) leva-o
   para a coluna do cartão, na mesma escrita.
   Recebe: cartao — o cartão como está (id, chave, coluna_id); coluna — a
   coluna de destino ({id, fim}); agora — ms; autor — {id, nome}; acao
   (opcional) — a ação do rasto ('kanban.mover' por omissão; o comecar, o
   resolver e o reabrir dizem a sua).
   Devolve: as instruções (array de texto). */
export function sqlMover(cartao, coluna, agora, autor = CLAUDE, acao = 'kanban.mover') {
  const muda = cartao.coluna_id !== coluna.id;
  const out = [];
  if (muda) out.push(sqlHistorico(cartao.id, agora, autor, 'coluna', cartao.coluna_id, coluna.id));
  out.push(instrucao('UPDATE kanban_cartoes SET coluna_id = ?,'
    + ' posicao = (SELECT COALESCE(MIN(k.posicao), 1024) - 1024 FROM kanban_cartoes k WHERE k.coluna_id = ? AND k.removed_at IS NULL AND k.id <> ?),'
    + ' concluido_at = ' + (coluna.fim ? (muda ? '?' : 'COALESCE(concluido_at, ?)') : 'NULL') + ', updated_at = ? WHERE id = ?',
  [coluna.id, coluna.id, cartao.id].concat(coluna.fim ? [agora] : [], [agora, cartao.id])));
  out.push(sqlAuditoria(acao, cartao.chave, muda ? cartao.coluna_id + ' → ' + coluna.id : 'topo de ' + coluna.id, agora));
  return out;
}

/* O mover de sqlMover para um lote (moverEmLote): o mesmo histórico, o
   mesmo UPDATE e o mesmo rasto, mas cada um só se o cartão ainda estiver na
   coluna em que foi lido e não removido. O histórico e o rasto vão antes do
   UPDATE, porque depois dele a condição já não se cumpre. Assim, um pai que
   os subtickets já levaram no mesmo lote (sqlPaiSegue) não fica com a linha
   «coluna» duas vezes, e um cartão que alguém mexeu entre a leitura e a
   escrita fica onde a pessoa o pôs.
   Recebe: cartao — o cartão como foi lido (id, chave, coluna_id); coluna — a
   de destino ({id, fim}); agora — ms; autor — {id, nome}; acao (opcional) —
   a ação do rasto.
   Devolve: as instruções (array de texto). */
export function sqlMoverSeAinda(cartao, coluna, agora, autor = CLAUDE, acao = 'kanban.mover') {
  const muda = cartao.coluna_id !== coluna.id;
  const ainda = instrucao('FROM kanban_cartoes WHERE id = ? AND coluna_id = ? AND removed_at IS NULL', [cartao.id, cartao.coluna_id]);
  const out = [];
  if (muda) {
    out.push(instrucao('INSERT INTO kanban_historico (cartao_id, at, autor_id, autor_nome, campo, antes, depois) SELECT ?, ?, ?, ?, ?, ?, ?',
      [cartao.id, agora, autor.id, autor.nome || '', 'coluna', String(cartao.coluna_id), String(coluna.id)]) + ' ' + ainda);
  }
  out.push(sqlAuditoria(acao, cartao.chave, muda ? cartao.coluna_id + ' → ' + coluna.id : 'topo de ' + coluna.id, agora, ainda));
  out.push(instrucao('UPDATE kanban_cartoes SET coluna_id = ?,'
    + ' posicao = (SELECT COALESCE(MIN(k.posicao), 1024) - 1024 FROM kanban_cartoes k WHERE k.coluna_id = ? AND k.removed_at IS NULL AND k.id <> ?),'
    + ' concluido_at = ' + (coluna.fim ? (muda ? '?' : 'COALESCE(concluido_at, ?)') : 'NULL') + ', updated_at = ?'
    + ' WHERE id = ? AND coluna_id = ? AND removed_at IS NULL',
  [coluna.id, coluna.id, cartao.id].concat(coluna.fim ? [agora] : [], [agora, cartao.id, cartao.coluna_id])));
  return out;
}

/* O resolver numa escrita: o comentário do Claude com a nota (e, com commit,
   a linha «Commit: <sha curto>» por baixo, como o qa.mjs:notaDaResolucao), o
   comentário «O que testar: …» quando o há (um instante depois, para ficar por
   baixo), e o cartão para o topo de Human Tests, com a linha «coluna» no
   histórico e uma só linha no rasto ('kanban.resolver').
   Recebe: cartao — o cartão (id, chave, coluna_id); coluna — Human Tests
   ({id, fim}); nota — o texto (já com o commit, notaDoResolver); testar — o
   que testar (ou null); agora — ms; uuids — [o id do comentário da nota, o do
   «o que testar»].
   Devolve: as instruções (array de texto). */
export function sqlResolver(cartao, coluna, nota, testar, agora, uuids) {
  const comentario = (uuid, texto, quando) => instrucao('INSERT INTO kanban_comentarios (id, cartao_id, autor_id, autor_nome, texto, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [uuid, cartao.id, CLAUDE.id, CLAUDE.nome, texto, quando, quando]);
  const out = [comentario(uuids[0], nota, agora)];
  if (testar) out.push(comentario(uuids[1], 'O que testar: ' + testar, agora + 1));
  return out.concat(sqlMover(cartao, coluna, agora + 1, CLAUDE, 'kanban.resolver'));
}

/* A nota do resolver como fica no comentário: o texto e, com commit, a linha
   «Commit: <sha curto>» (os 7 primeiros algarismos) por baixo.
   Recebe: nota — o que se fez; commit (opcional) — o sha.
   Devolve: o texto do comentário. */
export function notaDoResolver(nota, commit) {
  const n = String(nota || '').trim();
  return commit ? n + '\n\nCommit: ' + String(commit).slice(0, 7) : n;
}

/* Os anexos novos de um cartão (as --foto), já no R2: cada um com a linha
   «anexo» no histórico e a do rasto, como as rotas os deixam
   (rotas/kanban.js:guardarAnexo), pela ordem em que vieram.
   Recebe: cartao — o cartão (id, chave); fotos — [{id, chave (a do R2), nome,
   tipo, bytes}]; agora — ms; comentarioId — o do comentário que as traz, ou null.
   Devolve: as instruções (array de texto, vazio sem fotos). */
export function sqlAnexarFotos(cartao, fotos, agora, comentarioId) {
  return fotos.flatMap((f, i) => [
    instrucao('INSERT INTO kanban_anexos (id, cartao_id, chave, nome, tipo, tamanho, autor_id, autor_nome, created_at, comentario_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [f.id, cartao.id, f.chave, f.nome, f.tipo, f.bytes.length, CLAUDE.id, CLAUDE.nome, agora + i, comentarioId || null]),
    sqlHistorico(cartao.id, agora + i, CLAUDE, 'anexo', null, f.nome),
    sqlAuditoria('kanban.anexar', cartao.chave, f.nome + ' (' + f.bytes.length + ' bytes)', agora + i),
  ]);
}

/* O id do anexo de uma --foto: sai do cartão, do comentário e dos bytes, com
   a forma de um uuid. A mesma imagem no mesmo sítio dá o mesmo id, e é assim
   que resolver outra vez não a repete.
   Recebe: cartaoId; comentarioId — ou null; bytes — os da imagem.
   Devolve: o id (texto). */
export function idDaFoto(cartaoId, comentarioId, bytes) {
  const h = createHash('sha256').update(cartaoId + '\n' + (comentarioId || '') + '\n').update(bytes).digest('hex');
  return [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20, 32)].join('-');
}

/* Os subtickets de um cartão, também os removidos (o X não se repete): o
   id, o numero, o X, a coluna, o título e se foi removido.
   Recebe: paiId — o id do pai.
   Devolve: a instrução (texto). */
export function sqlSubtickets(paiId) {
  return instrucao('SELECT id, numero, sub, coluna_id, titulo, removed_at FROM kanban_cartoes WHERE pai_id = ? AND sub IS NOT NULL ORDER BY sub', [paiId]);
}

/* A descrição de um subticket: o «O que testar» com os passos dele (a
   pílula e o back office mostram-nos como lista numerada:
   lib/kanban.js:passosDoTexto).
   Recebe: passos — o texto dos passos.
   Devolve: o texto. */
export function descricaoDoSubticket(passos) {
  return 'O que testar: ' + String(passos).trim();
}

/* Os subtickets novos de um pai: um cartão por teste, Subtarefa do pai, com
   a chave KAN-N-X (o numero de lib/kanban.js:numeroDoSubticket e o X no
   sub), o título do teste, o «O que testar» na descrição, a prioridade e as
   etiquetas do pai, na coluna dada (Human Tests), no topo e pela ordem (o 1
   em cima), com a linha «criado» do histórico e o rasto de cada um.
   Recebe: pai — o cartão (id, numero, prioridade, etiquetas); testes —
   [{titulo, passos}]; x0 — o X do primeiro; coluna — {id}; agora — ms;
   uuids — um id por teste.
   Devolve: as instruções (array de texto). */
export function sqlCriarSubtickets(pai, testes, x0, coluna, agora, uuids) {
  const out = [];
  testes.map((t, i) => ({ t, x: x0 + i, uuid: uuids[i] })).reverse().forEach(({ t, x, uuid }) => {
    const numero = numeroDoSubticket(pai.numero, x);
    out.push(instrucao('INSERT INTO kanban_cartoes (id, numero, sub, tipo, titulo, descricao, coluna_id, posicao, prioridade, relator_id, relator_nome,'
      + " pai_id, created_at, updated_at) SELECT ?, ?, ?, 'subtarefa', ?, ?, ?,"
      + ' (SELECT COALESCE(MIN(posicao), 1024) - 1024 FROM kanban_cartoes WHERE coluna_id = ? AND removed_at IS NULL), ?, ?, ?, ?, ?, ?',
    [uuid, numero, x, t.titulo, descricaoDoSubticket(t.passos), coluna.id, coluna.id, pai.prioridade, CLAUDE.id, CLAUDE.nome, pai.id, agora, agora]));
    (pai.etiquetas || []).forEach((e) => out.push(instrucao('INSERT OR IGNORE INTO kanban_etiquetas (cartao_id, etiqueta) VALUES (?, ?)', [uuid, e])));
    out.push(sqlHistorico(uuid, agora, CLAUDE, 'criado', null, coluna.id));
    out.push(sqlAuditoria('kanban.criar', chaveDe(numero), 'subticket de ' + chaveDe(pai.numero) + ': ' + t.titulo, agora));
  });
  return out;
}

/* Um subticket que sai (remoção branda, como a do master: repõe-se no back
   office) porque o «O que testar» novo do pai o redefine.
   Recebe: f — o subticket ({id, numero}); agora — ms.
   Devolve: as instruções (array de texto). */
export function sqlRemoverSubticket(f, agora) {
  return [
    instrucao('UPDATE kanban_cartoes SET removed_at = ?, removed_by = ?, updated_at = ? WHERE id = ? AND removed_at IS NULL', [agora, CLAUDE.id, agora, f.id]),
    sqlHistorico(f.id, agora, CLAUDE, 'removido', null, null),
    sqlAuditoria('kanban.remover', chaveDe(f.numero), 'trocado pelo «O que testar» novo do pai', agora),
  ];
}

/* O «O que testar» do pai quando se parte em subtickets: quantos, e a chave
   e o título de cada um (os passos vivem em cada subticket).
   Recebe: criados — [{chave, titulo}].
   Devolve: o texto (sem o «O que testar:» da frente). */
export function testarDosSubtickets(criados) {
  return 'em ' + criados.length + ' subtickets, cada um com os seus passos, aceite ou comentado à parte (o cartão segue-os):\n'
    + criados.map((c) => c.chave + ' — ' + c.titulo).join('\n');
}

/* Os passos de «o pai segue» de um subticket que mudou, em texto para o
   wrangler (lib/kanban.js:passosDoPaiSegue).
   Recebe: k — o cartão que mudou (id, chave, sub); agora — ms.
   Devolve: as instruções (array de texto; vazio num cartão que não é subticket). */
function sqlPaiSegue(k, agora) {
  if (!k || k.sub == null) return [];
  return passosDoPaiSegue(k.id, { chave: k.chave, nome: CLAUDE.nome }, agora).map((p) => instrucao(p.sql, p.params));
}

/* O comentar: o comentário, assinado pelo autor, e o updated_at do cartão.
   Recebe: cartao — o cartão (id, chave); texto — o comentário; agora — ms;
   uuid — o id do comentário; autor — {id, nome}.
   Devolve: as instruções (array de texto). */
export function sqlComentar(cartao, texto, agora, uuid, autor = CLAUDE) {
  return [
    instrucao('INSERT INTO kanban_comentarios (id, cartao_id, autor_id, autor_nome, texto, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [uuid, cartao.id, autor.id, autor.nome || '', texto, agora, agora]),
    instrucao('UPDATE kanban_cartoes SET updated_at = ? WHERE id = ?', [agora, cartao.id]),
    sqlAuditoria('kanban.comentar', cartao.chave, texto, agora),
  ];
}

/* O ligar: a ligação (bloqueado grava-se como bloqueia ao contrário;
   relaciona guarda-se uma vez), uma linha «ligacao» no histórico de cada um
   dos dois cartões, dita do lado dele (bloqueia KAN-9 de um lado, bloqueado
   KAN-5 do outro), o updated_at dos dois e o rasto.
   Recebe: um — o cartão dado primeiro (id, chave); tipo — 'bloqueia' |
   'bloqueado' | 'relaciona'; outro — o segundo cartão; agora — ms; uuid — o
   id da ligação; autor — {id, nome}.
   Devolve: as instruções (array de texto). */
export function sqlLigar(um, tipo, outro, agora, uuid, autor = CLAUDE) {
  const de = tipo === 'bloqueado' ? outro : um;
  const para = tipo === 'bloqueado' ? um : outro;
  const guardado = tipo === 'relaciona' ? 'relaciona' : 'bloqueia';
  const inverso = { bloqueia: 'bloqueado', bloqueado: 'bloqueia', relaciona: 'relaciona' }[tipo];
  return [
    instrucao('INSERT INTO kanban_ligacoes (id, de_id, para_id, tipo, autor_id, created_at) VALUES (?, ?, ?, ?, ?, ?)', [uuid, de.id, para.id, guardado, autor.id, agora]),
    sqlHistorico(um.id, agora, autor, 'ligacao', null, tipo + ' ' + outro.chave),
    sqlHistorico(outro.id, agora, autor, 'ligacao', null, inverso + ' ' + um.chave),
    instrucao('UPDATE kanban_cartoes SET updated_at = ? WHERE id IN (?, ?)', [agora, um.id, outro.id]),
    sqlAuditoria('kanban.ligar', um.chave, tipo + ' ' + outro.chave, agora),
  ];
}

/* ------------------------- as linhas da base ---------------------------- */

/* As etiquetas de uma linha (o GROUP_CONCAT), pela ordem do alfabeto.
   Recebe: texto — 'qa,design' ou null.
   Devolve: o array. */
function etiquetasDe(texto) {
  return texto ? String(texto).split(',').filter(Boolean).sort() : [];
}

/* Uma linha da base na forma curta das rotas (CartaoCurto), com o id e o
   sub (o X de um subticket, KAN-N-X; null nos outros).
   Recebe: l — a linha (as colunas de CURTO).
   Devolve: o cartão. */
export function cartaoDaLinha(l) {
  return {
    id: l.id, chave: chaveDe(l.numero), numero: Number(l.numero), sub: l.sub == null ? null : Number(l.sub), tipo: l.tipo, titulo: l.titulo, coluna_id: l.coluna_id,
    posicao: Number(l.posicao), prioridade: Number(l.prioridade), etiquetas: etiquetasDe(l.etiquetas),
    responsavel: l.responsavel_id ? { id: l.responsavel_id, nome: l.responsavel_nome || '' } : null,
    pai: l.pai_numero != null ? { chave: chaveDe(l.pai_numero), titulo: l.pai_titulo, tipo: l.pai_tipo } : null,
    prazo: l.prazo || null,
    origem: l.origem_tipo ? { tipo: l.origem_tipo, id: l.origem_id, estado: l.origem_estado == null ? null : l.origem_estado } : null,
    comentarios: Number(l.comentarios) || 0, anexos: Number(l.anexos) || 0,
    subtarefas: { total: Number(l.sub_total) || 0, feitas: Number(l.sub_feitas) || 0 },
    bloqueado: !!Number(l.bloqueado),
    created_at: l.created_at, updated_at: l.updated_at, concluido_at: l.concluido_at == null ? null : l.concluido_at,
    removed_at: l.removed_at == null ? null : l.removed_at,
  };
}

/* Uma coluna da base, com os números como números.
   Recebe: l — a linha de sqlColunas.
   Devolve: { id, nome, ordem, fim, fixa, total }. */
function colunaDaLinha(l) {
  return { id: l.id, nome: l.nome, ordem: Number(l.ordem), fim: !!Number(l.fim), fixa: !!Number(l.fixa), total: Number(l.total) || 0 };
}

/* A coluna que um texto quer dizer: o id tal e qual, ou o id ou o nome sem
   caixa nem acentos («Human Tests», «human-tests», «concluído»).
   Recebe: colunas — as da base; texto — o que veio.
   Devolve: a coluna; lança ErroKanban com as que existem se não houver nenhuma. */
export function colunaPorTexto(colunas, texto) {
  const t = normal(texto);
  const c = colunas.find((k) => k.id === texto) || colunas.find((k) => normal(k.id) === t || normal(k.nome) === t || normal(k.nome).replace(/ /g, '-') === t);
  if (!c) throw new ErroKanban('Não há a coluna «' + texto + '». As colunas são: ' + colunas.map((k) => k.id + ' («' + k.nome + '»)').join(', ') + '.');
  return c;
}

/* ------------------------- o texto do listar e do ver ------------------- */

/* Um cartão numa linha, como o listar o escreve: a chave, o tipo, a
   prioridade, as etiquetas e o título, e entre parênteses o que houver mais
   (pai, subtarefas, bloqueado, prazo, responsável, origem, comentários, anexos).
   Recebe: k — o cartão (cartaoDaLinha).
   Devolve: o texto (uma linha). */
export function linhaDoCartao(k) {
  const partes = [k.chave, NOMES_DOS_TIPOS[k.tipo] || k.tipo, NOMES_DAS_PRIORIDADES[k.prioridade] || 'prioridade ' + k.prioridade];
  if (k.etiquetas.length) partes.push(k.etiquetas.join(', '));
  const extra = [];
  if (k.pai) extra.push('pai ' + k.pai.chave);
  if (k.subtarefas.total) extra.push('subtarefas ' + k.subtarefas.feitas + '/' + k.subtarefas.total);
  if (k.bloqueado) extra.push('bloqueado');
  if (k.prazo) extra.push('prazo ' + k.prazo);
  if (k.responsavel) extra.push('com ' + (k.responsavel.nome || k.responsavel.id));
  if (k.origem) extra.push(NOME_DA_ORIGEM[k.origem.tipo] || 'pedido');
  if (k.comentarios) extra.push(conta(k.comentarios, 'comentário', 'comentários'));
  if (k.anexos) extra.push(conta(k.anexos, 'anexo', 'anexos'));
  return partes.join(' · ') + ' — ' + k.titulo + (extra.length ? ' (' + extra.join('; ') + ')' : '');
}

/* O texto do listar: o cabeçalho (onde, quantos, os filtros, as colunas de fim
   escondidas) e cada coluna com os cartões dela, pela posição.
   Recebe: colunas — as da base (colunaDaLinha); cartoes — os cartões à
   vista, já filtrados (cartaoDaLinha); o — { local, todos, coluna (o id), etiqueta }.
   Devolve: o texto. */
export function textoDoQuadro(colunas, cartoes, o) {
  const vistas = o.coluna ? colunas.filter((k) => k.id === o.coluna) : colunas.filter((k) => o.todos || !k.fim);
  const escondidas = o.coluna || o.todos ? [] : colunas.filter((k) => k.fim);
  const filtro = o.etiqueta ? ', com a etiqueta «' + o.etiqueta + '»' : '';
  const quais = escondidas.map((k) => k.nome + ' (' + k.total + ')').join(', ');
  const linhas = ['Kanban ' + ondeFica(alvoDe(o.local)) + filtro + ': ' + conta(cartoes.length, 'cartão', 'cartões') + '.'
    + (escondidas.length === 1 ? ' A coluna ' + quais + ' fica escondida (--todos mostra-a).' : '')
    + (escondidas.length > 1 ? ' As colunas ' + quais + ' ficam escondidas (--todos mostra-as).' : '')];
  vistas.forEach((k) => {
    const deles = cartoes.filter((c) => c.coluna_id === k.id);
    linhas.push('');
    linhas.push('## ' + k.nome + ' (' + (o.etiqueta ? deles.length + ' de ' + k.total : k.total) + ')');
    if (!deles.length) linhas.push('  (vazia)');
    deles.forEach((c) => linhas.push('  ' + linhaDoCartao(c)));
  });
  return linhas.join('\n');
}

const NOMES_DOS_CAMPOS = {
  titulo: 'título', descricao: 'descrição', tipo: 'tipo', prioridade: 'prioridade', etiquetas: 'etiquetas', responsavel: 'responsável',
  pai: 'pai', prazo: 'prazo', ligacao: 'ligação', anexo: 'anexo', origem: 'origem', coluna: 'coluna',
};

/* Uma linha do histórico dita para pessoas.
   Recebe: h — {campo, antes, depois}; nomeDaColuna — função id → nome.
   Devolve: o texto («coluna: «A fazer» → «Auto Tests»», «criado em «A fazer»», …). */
export function textoDoHistorico(h, nomeDaColuna) {
  const col = (id) => (id == null ? '—' : '«' + nomeDaColuna(id) + '»');
  const val = (v, f) => (v == null || v === '' ? '—' : f ? f(v) : v);
  if (h.campo === 'criado') return 'criado' + (h.depois ? ' em ' + col(h.depois) : '');
  if (h.campo === 'removido' || h.campo === 'reposto') return h.campo;
  if (h.campo === 'coluna') return 'coluna: ' + col(h.antes) + ' → ' + col(h.depois);
  if (h.campo === 'descricao') return 'descrição alterada';
  if (h.campo === 'prioridade') return 'prioridade: ' + val(h.antes, (v) => NOMES_DAS_PRIORIDADES[v] || v) + ' → ' + val(h.depois, (v) => NOMES_DAS_PRIORIDADES[v] || v);
  if (h.campo === 'tipo') return 'tipo: ' + val(h.antes, (v) => NOMES_DOS_TIPOS[v] || v) + ' → ' + val(h.depois, (v) => NOMES_DOS_TIPOS[v] || v);
  if (h.campo === 'ligacao') return h.depois != null ? 'ligação adicionada: ' + h.depois : 'ligação removida: ' + val(h.antes);
  if (h.campo === 'anexo') return h.depois != null ? 'anexo adicionado: ' + h.depois : 'anexo removido: ' + val(h.antes);
  return (NOMES_DOS_CAMPOS[h.campo] || h.campo) + ': ' + val(h.antes) + ' → ' + val(h.depois);
}

/* As linhas do ver na forma do GET /api/equipa/kanban/cartoes/:chave.
   Recebe: linhas — os resultados das instruções de sqlVer, pela ordem.
   Devolve: { cartao, subtarefas, comentarios, historico, ligacoes, anexos,
   origem, colunas }, ou null se o cartão não existir. */
export function detalheDasLinhas(linhas) {
  const [cs, subs, coms, hist, ligs, anexos, origens, colunas] = linhas;
  if (!cs || !cs[0]) return null;
  return detalheDoCartao(cs[0], {
    subtarefas: subs, comentarios: coms, historico: hist, ligacoes: ligs, anexos, origem: origens && origens[0], colunas: (colunas || []).map(colunaDaLinha),
  });
}

/* Uma pessoa (autor, relator) na forma das rotas.
   Recebe: id; nome — o nome (ou nada).
   Devolve: { id, nome }. */
function pessoa(id, nome) {
  return { id, nome: nome || '' };
}

/* Um cartão por extenso, na forma do GET /api/equipa/kanban/cartoes/:chave,
   a partir da linha dele e das linhas que lhe pertencem (o ver lê-as para um
   cartão, a fila para todos de uma vez).
   Recebe: l — a linha do cartão (CURTO, com descricao, relator_id e
   relator_nome); partes — { subtarefas, comentarios, historico, ligacoes,
   anexos (as linhas de cada coisa, ou nada), origem (a linha da origem nesta
   base, ou nada), colunas (já colunaDaLinha) }.
   Devolve: { cartao, subtarefas, comentarios, historico, ligacoes, anexos,
   origem, colunas } — origem com naBase (se o ticket está nesta base). */
function detalheDoCartao(l, partes) {
  const o = partes.origem;
  return {
    cartao: Object.assign(cartaoDaLinha(l), {
      descricao: l.descricao || '', relator: pessoa(l.relator_id, l.relator_nome), removed_by: l.removed_by == null ? null : l.removed_by,
    }),
    subtarefas: (partes.subtarefas || []).map(cartaoDaLinha),
    comentarios: (partes.comentarios || []).map((m) => ({ id: m.id, autor: pessoa(m.autor_id, m.autor_nome), texto: m.texto, created_at: m.created_at, updated_at: m.updated_at })),
    historico: (partes.historico || []).map((h) => ({ at: h.at, autor: pessoa(h.autor_id, h.autor_nome), campo: h.campo, antes: h.antes, depois: h.depois })),
    ligacoes: (partes.ligacoes || []).map((g) => ({
      id: g.id, tipo: g.tipo, cartao: { chave: chaveDe(g.numero), titulo: g.titulo, tipo: g.cartao_tipo, coluna_id: g.coluna_id, removido: g.removed_at != null },
    })),
    anexos: (partes.anexos || []).map((a) => ({
      id: a.id, nome: a.nome, tipo: a.tipo, tamanho: Number(a.tamanho) || 0, url: '/api/equipa/kanban/anexos/' + a.id, autor: pessoa(a.autor_id, a.autor_nome), created_at: a.created_at,
      comentario_id: a.comentario_id || null,
    })),
    origem: l.origem_tipo ? Object.assign({
      tipo: l.origem_tipo, id: l.origem_id, estado: l.origem_estado == null ? null : l.origem_estado,
      resumo: o && o.resumo != null ? String(o.resumo).slice(0, 600) : null, estado_do_ticket: o ? o.estado : null, naBase: !!o,
    }, o && l.origem_tipo === 'qa' ? { ticket: ticketQaDaOrigem(o) } : {}) : null,
    colunas: partes.colunas || [],
  };
}

/* O ticket de QA de um cartão, na forma do qa.mjs:ticketDaLinha (a do GET
   /api/qa: gravidade, contexto como objeto, imagem, resolução, autor), com
   removido.
   Recebe: o — a linha da origem (sqlOrigens, tipo 'qa').
   Devolve: { id, body, severity, context, imagem, status, resolution,
   resolved_at, created_at, updated_at, autor, removido }. */
function ticketQaDaOrigem(o) {
  const t = ticketDaLinha(Object.assign({}, o, { status: o.estado, cartao: null }));
  delete t.cartao;
  return Object.assign(t, { removido: o.ticket_removed_at != null });
}

/* As linhas da fila (sqlFila) em cartões por extenso, pela ordem da base.
   Recebe: linhas — os resultados das sete instruções de sqlFila, pela ordem.
   Devolve: { colunas: as da base (colunaDaLinha), cartoes: os detalhes
   (detalheDoCartao, sem histórico), cada um com comentariosPorResponder e
   bloqueadoPor }. */
export function filaDasLinhas(linhas) {
  const [cols, cs, subs, coms, ligs, anexos, origens] = linhas;
  const colunas = (cols || []).map(colunaDaLinha);
  // as linhas de cada coisa, pelo número do cartão a que pertencem
  const porCartao = (lista, chave) => {
    const m = new Map();
    (lista || []).forEach((x) => { const n = Number(x[chave]); if (!m.has(n)) m.set(n, []); m.get(n).push(x); });
    return m;
  };
  const s = porCartao(subs, 'pai_numero'), c = porCartao(coms, 'cartao'), g = porCartao(ligs, 'cartao'), a = porCartao(anexos, 'cartao'), o = porCartao(origens, 'numero');
  const cartoes = (cs || []).map((l) => {
    const n = Number(l.numero);
    const det = detalheDoCartao(l, { subtarefas: s.get(n), comentarios: c.get(n), ligacoes: g.get(n), anexos: a.get(n), origem: (o.get(n) || [])[0], colunas });
    return Object.assign(det, { comentariosPorResponder: porResponder(det.comentarios), bloqueadoPor: bloqueiosDe(det) });
  });
  return { colunas, cartoes };
}

/* Os cartões que ainda bloqueiam este: os «é bloqueado por» cujo outro
   cartão não foi removido nem está numa coluna de fim (a regra do bloqueado
   das rotas e do listar).
   Recebe: det — o detalhe (detalheDoCartao), com as colunas.
   Devolve: a lista de { chave, titulo, coluna_id }. */
export function bloqueiosDe(det) {
  const fim = new Set((det.colunas || []).filter((k) => k.fim).map((k) => k.id));
  return det.ligacoes.filter((x) => x.tipo === 'bloqueado' && !x.cartao.removido && !fim.has(x.cartao.coluna_id))
    .map((x) => ({ chave: x.cartao.chave, titulo: x.cartao.titulo, coluna_id: x.cartao.coluna_id }));
}

/* O alvo do scripts/ticket.mjs para um pedido: o da base em que o cartão
   está, se o pedido estiver nela; senão a produção (os pedidos da produção
   chegam ao kanban do dev pelo sincronizar e não estão na base do dev).
   Recebe: origem — a do detalhe ({naBase}); local — true na base isolada.
   Devolve: '--prod', '--dev' ou '--local'. */
export function alvoDoPedido(origem, local) {
  if (!origem || !origem.naBase) return '--prod';
  return local ? '--local' : '--dev';
}

/* O comando com que se trata um cartão com origem: o de um ticket de QA
   aqui mesmo, pela chave (o kanban.mjs leva o ticket com o cartão); o de um
   pedido pelo scripts/ticket.mjs, com o id do pedido.
   Recebe: origem — a do detalhe ({tipo, id, naBase}); local — true na base
   isolada; acao — 'comecar', 'resolver' ou 'reabrir'; chave (num de QA) — 'KAN-N'.
   Devolve: o comando (texto). */
export function comandoDaOrigem(origem, local, acao, chave) {
  if (origem.tipo === 'seguranca') return comandoDaSeguranca(origem, acao);
  if (origem.tipo === 'qa') {
    const resto = acao === 'resolver' ? ' --nota "…" (--commit <sha> --pontos-cegos <ficheiro.json> | --sem-commit) [--testar "…"]' : '';
    return 'node scripts/kanban.mjs ' + acao + ' ' + chave + resto + (local ? ' --local' : '');
  }
  const resto = acao === 'resolver' ? ' --resposta "…" --nota "…" (--commit <sha> | --sem-commit)' : '';
  return 'node scripts/ticket.mjs ' + (acao === 'resolver' ? 'propor' : acao) + ' ' + origem.id + resto + ' ' + alvoDoPedido(origem, local);
}

/* O comando com que se trata o cartão de um ticket de segurança da produção
   (KAN-506): o ticket vive na produção, por isso sempre --prod; começar é o
   comecar, resolver é o concluir (seguindo a resolução proposta), e reabrir
   é do admin no back office de produção: daqui só se escreve uma nota.
   Recebe: origem — a do detalhe ({id}); acao — 'comecar', 'resolver' ou 'reabrir'.
   Devolve: o comando (texto). */
function comandoDaSeguranca(origem, acao) {
  if (acao === 'resolver') return 'node scripts/ticket.mjs concluir ' + origem.id + ' --nota "…" (--commit <sha> | --sem-commit) --prod';
  if (acao === 'reabrir') return 'node scripts/ticket.mjs nota ' + origem.id + ' --texto "…" --prod';
  return 'node scripts/ticket.mjs comecar ' + origem.id + ' --prod';
}

/* A frase que diz por onde se trata o cartão de um pedido, com o comando.
   Recebe: origem — a do detalhe (um pedido); local — true na base isolada; acao — como em comandoDaOrigem.
   Devolve: o texto («trata-se pelo scripts/ticket.mjs (a skill ticket), com o id do pedido: node scripts/ticket.mjs comecar …»). */
export function porOndeSeTrata(origem, local, acao) {
  if (origem.tipo === 'seguranca') return 'trata-se pelo scripts/ticket.mjs (a skill ticket), com o id do ticket de segurança da produção: ' + comandoDaOrigem(origem, local, acao);
  return 'trata-se pelo scripts/ticket.mjs (a skill ticket), com o id do pedido: ' + comandoDaOrigem(origem, local, acao);
}

/* As linhas do ticket de QA de um cartão, como a fila e o ver as escrevem:
   quem o escreveu e quando, a gravidade, a captura (com o comando do anexo),
   o contexto do ecrã (qa.mjs:contextoLegivel) e, num reaberto, a resolução
   anterior; num ticket removido, só isso.
   Recebe: t — o ticket (ticketQaDaOrigem); chave — 'KAN-N'; local — true na base isolada.
   Devolve: as linhas (array de texto), já indentadas. */
export function linhasDoTicketQa(t, chave, local) {
  if (t.removido) return ['  O TICKET FOI REMOVIDO na app: não se mexe no cartão (remover e repor é do Martinho).'];
  const L = ['  Quem: ' + quemDoTicket(t) + ' · ' + (quando(t.created_at) || '?')];
  L.push('  Gravidade: ' + (t.severity || 'nenhuma escolhida'));
  L.push('  Captura: ' + (t.imagem ? 'sim — ' + comandoDoAnexo(chave, 'captura', local) : 'não'));
  const ctx = contextoLegivel(t.context);
  L.push('  Contexto:' + (ctx.length ? '' : ' nenhum'));
  ctx.forEach((l) => L.push('    ' + l));
  if (t.resolution) {
    L.push('  ' + (t.resolved_at != null ? 'Resolução (o que a pílula mostra):' : 'Resolução anterior (foi reaberto — o que já se tentou):'));
    L.push(indenta(t.resolution, '    '));
  }
  return L;
}

/* O comando que descarrega um anexo (ou todos, sem id).
   Recebe: chave — 'KAN-N'; id (opcional) — o do anexo; local — true na base isolada.
   Devolve: o comando (texto). */
export function comandoDoAnexo(chave, id, local) {
  return 'node scripts/kanban.mjs anexo ' + chave + (id ? ' ' + id : '') + (local ? ' --local' : '');
}

/* Um cartão por extenso, como o ver e a fila o escrevem: o cabeçalho (com os
   comentários por responder), os bloqueios à cabeça, os campos, a origem (e
   por onde se trata, com o comando), a descrição, as subtarefas, as
   ligações, os anexos (com o comando que os busca), os comentários todos
   (os por responder marcados) e, no ver, o histórico.
   Recebe: det — o detalhe (detalheDasLinhas ou um cartão de filaDasLinhas);
   local — true se veio da base isolada; opcoes (opcional) — { fila: true
   para o cabeçalho da fila (### …, sem a coluna nem a base) e sem o histórico }.
   Devolve: o texto (várias linhas). */
export function textoDoCartao(det, local, opcoes = {}) {
  const k = det.cartao;
  const nomeDaColuna = (id) => { const c = det.colunas.find((x) => x.id === id); return c ? c.nome : id; };
  const porResp = porResponder(det.comentarios);
  const marcados = new Set(porResp.map((m) => m.id));
  const L = [];
  const cabeca = k.chave + ' · ' + (NOMES_DOS_TIPOS[k.tipo] || k.tipo) + ' · ' + (NOMES_DAS_PRIORIDADES[k.prioridade] || k.prioridade);
  const porExtenso = comentariosPorExtenso(porResp.length);
  L.push(opcoes.fila ? '### ' + cabeca + (porExtenso ? ' · ' + porExtenso : '')
    : cabeca + ' · «' + nomeDaColuna(k.coluna_id) + '» (' + ondeFica(alvoDe(local)) + ')' + (porExtenso ? ' · ' + porExtenso : ''));
  const bloqueios = bloqueiosDe(det);
  if (bloqueios.length) L.push('BLOQUEADO por ' + bloqueios.map((b) => b.chave + ' «' + b.titulo + '» (em «' + nomeDaColuna(b.coluna_id) + '»)').join(', ') + '.');
  if (k.removed_at != null) L.push('REMOVIDO a ' + quando(k.removed_at) + (k.removed_by ? ' por ' + k.removed_by : '') + ' (repor é do master, no back office).');
  L.push('Título: ' + k.titulo);
  L.push('Etiquetas: ' + (k.etiquetas.length ? k.etiquetas.join(', ') : 'nenhuma'));
  L.push('Responsável: ' + (k.responsavel ? k.responsavel.nome + ' (' + k.responsavel.id + ')' : 'ninguém'));
  L.push('Relator: ' + (k.relator.nome || '?') + ' (' + k.relator.id + ')');
  if (k.pai) L.push('Pai: ' + k.pai.chave + ' «' + k.pai.titulo + '» (' + (NOMES_DOS_TIPOS[k.pai.tipo] || k.pai.tipo) + ')');
  if (k.sub != null) {
    L.push('Subticket ' + k.sub + ' do ' + (k.pai ? k.pai.chave : '?') + ': trata-se pelo pai (comecar, resolver e reabrir ' + (k.pai ? k.pai.chave : 'o pai')
      + '), que o leva com ele; o pai segue os subtickets.');
  }
  if (k.prazo) L.push('Prazo: ' + k.prazo);
  if (det.origem) {
    const og = det.origem;
    L.push('Origem: ' + (NOME_DA_ORIGEM[og.tipo] || 'pedido') + ' ' + og.id + ' (último estado visto: ' + (og.estado || '?') + ')'
      + (og.resumo == null ? ' — não está nesta base' + (og.tipo === 'pedido' ? ' (um pedido da produção)' : og.tipo === 'seguranca' ? ' (vive na produção)' : '') : ':'));
    if (og.resumo != null) L.push(indenta(og.resumo, '  '));
    if (og.tipo === 'qa') {
      if (og.ticket) L.push(...linhasDoTicketQa(og.ticket, k.chave, local));
      if (!og.ticket || !og.ticket.removido) L.push('  Trata-se aqui, pela chave: o comecar, o resolver e o reabrir levam o ticket com o cartão.');
    } else {
      L.push('  Este cartão ' + porOndeSeTrata(og, local, 'comecar'));
    }
  }
  L.push('Criado: ' + quando(k.created_at) + ' · atualizado: ' + quando(k.updated_at) + (k.concluido_at != null ? ' · concluído: ' + quando(k.concluido_at) : ''));
  L.push('Descrição:' + (k.descricao ? '' : ' nenhuma'));
  if (k.descricao) L.push(indenta(k.descricao, '  '));
  const subtickets = det.subtarefas.filter((s) => s.sub != null), outras = det.subtarefas.filter((s) => s.sub == null);
  if (subtickets.length) {
    L.push('Subtickets (' + subtickets.length + '; o cartão segue-os):');
    subtickets.forEach((s) => L.push('  ' + linhaDoCartao(s) + ' · «' + nomeDaColuna(s.coluna_id) + '»'));
  }
  if (outras.length) {
    L.push('Subtarefas (' + k.subtarefas.feitas + ' de ' + k.subtarefas.total + ' feitas):');
    outras.forEach((s) => L.push('  ' + linhaDoCartao(s) + ' · «' + nomeDaColuna(s.coluna_id) + '»'));
  }
  if (det.ligacoes.length) {
    L.push('Ligações:');
    const frase = { bloqueia: 'bloqueia', bloqueado: 'é bloqueado por', relaciona: 'relaciona-se com' };
    det.ligacoes.forEach((g) => L.push('  ' + frase[g.tipo] + ' ' + g.cartao.chave + ' «' + g.cartao.titulo + '» (' + nomeDaColuna(g.cartao.coluna_id) + (g.cartao.removido ? ', removido' : '') + ')'));
  }
  if (det.anexos.length) {
    L.push('Anexos (' + det.anexos.length + '; ' + (det.anexos.length === 1 ? 'busca-se' : 'todos') + ' com ' + comandoDoAnexo(k.chave, null, local) + '):');
    det.anexos.forEach((a) => L.push('  ' + (a.nome || a.id) + ' (' + a.tipo + ', ' + Math.max(1, Math.round(a.tamanho / 1024)) + ' KB) — ' + (a.autor.nome || a.autor.id) + ', ' + quando(a.created_at)
      + deQueComentario(a, det.comentarios) + ' — ' + comandoDoAnexo(k.chave, a.id, local)));
  }
  L.push('Comentários (' + det.comentarios.length + (porResp.length ? ', ' + porResp.length + ' por responder' : '') + '):' + (det.comentarios.length ? '' : ' nenhum'));
  det.comentarios.forEach((m) => {
    L.push('  ' + (m.autor.nome || m.autor.id) + ' · ' + quando(m.created_at) + (m.updated_at !== m.created_at ? ' (editado a ' + quando(m.updated_at) + ')' : '')
      + (marcados.has(m.id) ? ' · POR RESPONDER' : ''));
    L.push(indenta(m.texto, '    '));
    const comEle = det.anexos.filter((a) => a.comentario_id === m.id);
    if (comEle.length) L.push('    Com ' + conta(comEle.length, 'anexo', 'anexos') + ': ' + comEle.map((a) => (a.nome || a.id) + ' (' + comandoDoAnexo(k.chave, a.id, local) + ')').join(', '));
  });
  if (!opcoes.fila) {
    L.push('Histórico:');
    det.historico.forEach((h) => L.push('  ' + quando(h.at) + ' · ' + (h.autor.nome || h.autor.id) + ' · ' + textoDoHistorico(h, nomeDaColuna)));
  }
  return L.join('\n');
}

/* De que comentário vem um anexo, para a linha dele no ver e na fila
   (KAN-165: o que se anexa a uma resposta na pílula fica ligado a ela): o
   autor e a hora do comentário, ou que o comentário foi removido; nada num
   anexo do próprio cartão.
   Recebe: a — o anexo ({comentario_id}); comentarios — os do cartão (detalheDoCartao).
   Devolve: o texto a juntar à linha ('' num anexo do cartão). */
export function deQueComentario(a, comentarios) {
  if (!a || !a.comentario_id) return '';
  const m = (comentarios || []).find((c) => c.id === a.comentario_id);
  return m ? ' — do comentário de ' + (m.autor.nome || m.autor.id) + ' de ' + quando(m.created_at) : ' — de um comentário removido';
}

/* As colunas da fila (A fazer e Auto Tests), com o nome e pela ordem que têm
   no quadro (o master pode renomeá-las e reordená-las); uma que a base não
   tenha fica com o id por nome, no fim.
   Recebe: colunas — as da base (colunaDaLinha).
   Devolve: a lista de {id, nome, ordem, …}. */
export function colunasDaFila(colunas) {
  return FILA.map((id) => colunas.find((k) => k.id === id) || { id, nome: id, ordem: Infinity })
    .sort((x, y) => (x.ordem - y.ordem) || FILA.indexOf(x.id) - FILA.indexOf(y.id));
}

/* O cartão da fila é um pai virtual (tem subtickets vivos, lib/kanban.js:PAI_VIRTUAL)?
   A pílula não o mostra como um ticket nem o conta (web/cloud/qa.js:qaSeccoes):
   é o contentor dos subtickets, que contam por ele.
   Recebe: det — o detalhe da fila (filaDasLinhas), com as subtarefas vivas.
   Devolve: true ou false. */
export function ePaiVirtualDaFila(det) {
  return (det.subtarefas || []).some((s) => s.sub != null);
}

/* Quantos cartões uma coluna da fila tem, contados como a pílula os conta
   (KAN-222: a pílula dizia 20 em A fazer e a fila 22, os dois pais virtuais):
   sem os pais virtuais, que se dizem à parte.
   Recebe: fila — { colunas, cartoes } (filaDasLinhas); id — o id da coluna.
   Devolve: { tickets: o número da pílula, pais: as chaves dos pais virtuais }. */
export function contagemDaColuna(fila, id) {
  const deles = fila.cartoes.filter((c) => c.cartao.coluna_id === id);
  const pais = deles.filter(ePaiVirtualDaFila).map((c) => c.cartao.chave);
  return { tickets: deles.length - pais.length, pais };
}

/* O texto da fila: o cabeçalho (onde, e quantos em cada coluna, contados como
   na pílula: os pais virtuais à parte, contagemDaColuna) e uma secção por
   coluna da fila, pela ordem do quadro, com os cartões por extenso (os pais
   também, que é por eles que se trata: comecar, resolver, reabrir); vazia,
   uma frase.
   Recebe: fila — { colunas, cartoes } (filaDasLinhas); local — true na base isolada.
   Devolve: o texto. */
export function textoDaFila(fila, local) {
  const onde = ondeFica(alvoDe(local));
  if (!fila.cartoes.length) return 'Não há cartões por resolver em A fazer nem em Auto Tests ' + onde + '.';
  const colunas = colunasDaFila(fila.colunas);
  const deles = (id) => fila.cartoes.filter((c) => c.cartao.coluna_id === id);
  const pais = fila.cartoes.filter(ePaiVirtualDaFila).map((c) => c.cartao.chave);
  const nPais = (n) => conta(n, 'pai de subtickets', 'pais de subtickets');
  const porResp = fila.cartoes.reduce((n, c) => n + c.comentariosPorResponder.length, 0);
  const bloqueados = fila.cartoes.filter((c) => c.bloqueadoPor.length).length;
  const deQa = fila.cartoes.filter((c) => c.origem && c.origem.tipo === 'qa').length;
  const dePedidos = fila.cartoes.filter((c) => c.origem && c.origem.tipo === 'pedido').length;
  const extra = [];
  if (porResp) extra.push(comentariosPorExtenso(porResp));
  if (bloqueados) extra.push(conta(bloqueados, 'bloqueado', 'bloqueados'));
  if (deQa) extra.push(conta(deQa, 'de um ticket de QA', 'de tickets de QA'));
  if (dePedidos) extra.push(conta(dePedidos, 'de um pedido (trata-se pela skill ticket)', 'de pedidos (tratam-se pela skill ticket)'));
  const total = conta(fila.cartoes.length - pais.length, 'cartão', 'cartões');
  const L = ['Fila do kanban ' + onde + ': ' + colunas.map((k) => k.nome + ' ' + contagemDaColuna(fila, k.id).tickets).join(', ')
    + (pais.length ? ' (' + total + ', contados como na pílula; mais ' + nPais(pais.length) + ', que a pílula não conta: ' + pais.join(', ') + ')' : ' (' + total + ')')
    + (extra.length ? '; ' + extra.join(', ') : '') + '.'];
  colunas.forEach((k) => {
    const lista = deles(k.id);
    const n = contagemDaColuna(fila, k.id);
    L.push('');
    L.push('## ' + k.nome + ' (' + n.tickets + (n.pais.length ? '; mais ' + nPais(n.pais.length) + ': ' + n.pais.join(', ') : '') + ')');
    if (!lista.length) L.push('  (vazia)');
    lista.forEach((c) => { L.push(''); L.push(textoDoCartao(c, local, { fila: true })); });
  });
  return L.join('\n');
}

/* ------------------------- o editar: o que muda, e se pode -------------- */

/* As mudanças de um editar: só os campos dados que ficam diferentes, cada um
   com o antes e o depois em texto (como ficam no histórico) e o valor a gravar.
   Recebe: cartao — o cartão como está (cartaoDaLinha, com descricao);
   campos — os dados (lerArgumentos); chaveDoPai — a chave do pai novo (ou null).
   Devolve: a lista de {campo, antes, depois, valor}. */
export function mudancasDoEditar(cartao, campos, chaveDoPai) {
  const out = [];
  const igual = (a, b) => (a == null ? '' : String(a)) === (b == null ? '' : String(b));
  // a descrição fica no histórico cortada aos 1000 caracteres, como nas rotas (vazia é null)
  const noHistorico = (f, v) => (v == null ? null : f === 'descricao' ? (String(v).length > 1000 ? String(v).slice(0, 999) + '…' : String(v)) || null : String(v));
  ['titulo', 'descricao', 'tipo', 'prioridade', 'prazo'].forEach((f) => {
    if (!Object.prototype.hasOwnProperty.call(campos, f)) return;
    const antes = f === 'descricao' ? cartao.descricao || '' : cartao[f];
    if (!igual(antes, campos[f])) out.push({ campo: f, antes: noHistorico(f, antes), depois: noHistorico(f, campos[f]), valor: campos[f] });
  });
  if (campos.etiquetas) {
    const antes = cartao.etiquetas.join(','), depois = campos.etiquetas.join(',');
    if (antes !== depois) out.push({ campo: 'etiquetas', antes: antes || null, depois: depois || null, valor: campos.etiquetas });
  }
  if (Object.prototype.hasOwnProperty.call(campos, 'pai')) {
    const antes = cartao.pai ? cartao.pai.chave : null;
    if (!igual(antes, chaveDoPai)) out.push({ campo: 'pai', antes, depois: chaveDoPai, valor: chaveDoPai });
  }
  return out;
}

/* As regras do pai, como na rota: um épico não tem pai; uma subtarefa tem
   pai, e não é um épico; nenhum cartão é pai de si mesmo nem de um
   antepassado; um épico não tem subtarefas por baixo (elas ficariam com um
   épico por pai); o pai existe e não foi removido.
   Recebe: eu — o cartão ({id, numero, tipo}, ou {id: null} no criar); tipo — o tipo
   com que fica; paiNumero — o número do pai com que fica (ou null); arvore —
   as linhas de sqlArvore; paiNovo (opcional, true) — false quando o pai é o
   que já lá estava (um pai removido entretanto não impede mudar o tipo).
   Devolve: a linha do pai (ou null); lança ErroKanban com a razão. */
export function conferePaiNaArvore(eu, tipo, paiNumero, arvore, paiNovo = true) {
  const porId = new Map(arvore.map((l) => [l.id, l]));
  if (tipo === 'epico' && eu.id && eu.tipo !== 'epico' && arvore.some((l) => l.pai_id === eu.id && l.removed_at == null && l.tipo === 'subtarefa')) {
    throw new ErroKanban(chaveDe(eu.numero) + ' tem subtarefas: não pode ser um épico (uma subtarefa não tem um épico por pai).');
  }
  if (paiNumero == null) {
    if (tipo === 'subtarefa') throw new ErroKanban('Uma subtarefa precisa de --pai (a tarefa de que faz parte).');
    return null;
  }
  if (tipo === 'epico') throw new ErroKanban('Um épico não tem pai.');
  const pai = arvore.find((l) => Number(l.numero) === paiNumero);
  if (!pai || (paiNovo && pai.removed_at != null)) throw new ErroKanban('O pai ' + chaveDe(paiNumero) + (pai ? ' foi removido.' : ' não existe.'));
  if (tipo === 'subtarefa' && pai.tipo === 'epico') throw new ErroKanban('O pai de uma subtarefa não pode ser um épico (' + chaveDe(paiNumero) + ' é).');
  for (let p = pai, passos = 0; p && passos <= arvore.length; p = porId.get(p.pai_id), passos++) {
    if (eu.id && p.id === eu.id) throw new ErroKanban(chaveDe(paiNumero) + ' não pode ser o pai de ' + chaveDe(eu.numero) + ': ' + (paiNumero === eu.numero ? 'é o próprio.' : 'está por baixo dele.'));
  }
  return pai;
}

/* ------------------------- o importar-jira ------------------------------ */

/* Os nodes da exportação do Jira ({issues: {nodes: […]}}, ou {issues: […]},
   como a pesquisa do Jira dá).
   Recebe: json — o objeto lido.
   Devolve: o array; lança ErroKanban se a forma não for nenhuma destas. */
function nodesDoJira(json) {
  const i = json && json.issues;
  const nodes = Array.isArray(i) ? i : i && Array.isArray(i.nodes) ? i.nodes : null;
  if (!nodes) throw new ErroKanban('O ficheiro não tem a forma da exportação do Jira ({issues: {nodes: [{key, fields}]}}).');
  return nodes;
}

/* O plano do importar-jira: confere a exportação toda antes de se escrever
   alguma coisa (chaves KAN-N, estados, tipos, prioridades, etiquetas, datas,
   pais) e separa as tarefas novas das que já existem. Um problema qualquer
   para o comando, com a lista de todos.
   Recebe: json — a exportação lida; existentes — as linhas de kanban_cartoes
   já na base ({numero, titulo, removed_at}); colunas — as da base.
   Devolve: { novos: [{numero, chave, tipo, titulo, descricao, coluna, fim,
   prioridade, etiquetas, prazo, criado, atualizado, pai, comentarios: [{texto,
   criado, atualizado}]}] (do mais recente para o mais antigo), saltados:
   [{chave, titulo, existente}] }; lança ErroKanban com os problemas. */
export function planoDoJira(json, existentes, colunas) {
  const nodes = nodesDoJira(json);
  const problemas = [];
  const desconhecidos = { estado: new Set(), tipo: new Set(), prioridade: new Set() };
  const porNumero = new Map((existentes || []).map((l) => [Number(l.numero), l]));
  const vistos = new Set();
  const todos = [];
  nodes.forEach((n, i) => {
    const key = n && typeof n.key === 'string' ? n.key.trim() : '';
    const onde = key || 'a tarefa ' + (i + 1);
    const m = /^KAN-([1-9]\d{0,8})$/.exec(key);
    if (!m) { problemas.push(onde + ': a chave não é KAN-N'); return; }
    const numero = Number(m[1]);
    if (vistos.has(numero)) { problemas.push(key + ' aparece duas vezes'); return; }
    vistos.add(numero);
    const f = n.fields || {};
    const nomeEstado = f.status && f.status.name, nomeTipo = f.issuetype && f.issuetype.name, nomePrio = f.priority && f.priority.name;
    const colunaId = ESTADOS_DO_JIRA[normal(nomeEstado)];
    if (!colunaId) desconhecidos.estado.add(String(nomeEstado));
    const coluna = colunaId && colunas.find((k) => k.id === colunaId);
    if (colunaId && !coluna) problemas.push(key + ': a coluna ' + colunaId + ' (do estado «' + nomeEstado + '») não existe nesta base');
    const tipo = TIPOS_DO_JIRA[normal(nomeTipo)];
    if (!tipo) desconhecidos.tipo.add(String(nomeTipo));
    const prioridade = nomePrio == null ? 3 : PRIORIDADES_DO_JIRA[normal(nomePrio)];
    if (!prioridade) desconhecidos.prioridade.add(String(nomePrio));
    let titulo = null;
    try { titulo = confereTitulo(f.summary, TETO_TITULO_JIRA); } catch (e) { problemas.push(key + ': ' + e.message); }
    if (f.description != null && typeof f.description !== 'string') problemas.push(key + ': a descrição não é texto (markdown)');
    const descricao = typeof f.description === 'string' ? limpo(f.description).trim() : '';
    if (descricao.length > TETO_TEXTO_JIRA) problemas.push(key + ': a descrição passa dos ' + TETO_TEXTO_JIRA + ' caracteres');
    let etiquetas = [];
    try { etiquetas = confereEtiquetas(Array.isArray(f.labels) ? f.labels : []); } catch (e) { problemas.push(key + ': ' + e.message); }
    const criado = msDoJira(f.created), atualizado = msDoJira(f.updated);
    if (criado == null) problemas.push(key + ': a data de criação «' + f.created + '» não se lê');
    if (atualizado == null) problemas.push(key + ': a data de atualização «' + f.updated + '» não se lê');
    let prazo = null;
    if (f.duedate != null && f.duedate !== '') {
      const d = String(f.duedate).slice(0, 10);
      if (dataValida(d)) prazo = d; else problemas.push(key + ': o prazo «' + f.duedate + '» não é uma data');
    }
    let pai = null;
    if (f.parent && f.parent.key != null) {
      const mp = /^KAN-([1-9]\d{0,8})$/.exec(String(f.parent.key).trim());
      if (!mp) problemas.push(key + ': o pai «' + f.parent.key + '» não é KAN-N');
      else if (Number(mp[1]) === numero) problemas.push(key + ': é pai de si mesmo');
      else pai = Number(mp[1]);
    }
    const comentarios = [];
    ((f.comment && Array.isArray(f.comment.comments)) ? f.comment.comments : []).forEach((c, j) => {
      const texto = typeof (c && c.body) === 'string' ? limpo(c.body).trim() : '';
      if (c && c.body != null && typeof c.body !== 'string') { problemas.push(key + ': o comentário ' + (j + 1) + ' não é texto (markdown)'); return; }
      if (!texto) return;
      if (texto.length > TETO_TEXTO_JIRA) problemas.push(key + ': o comentário ' + (j + 1) + ' passa dos ' + TETO_TEXTO_JIRA + ' caracteres');
      const cc = msDoJira(c.created), ca = msDoJira(c.updated == null ? c.created : c.updated);
      if (cc == null || ca == null) problemas.push(key + ': a data do comentário ' + (j + 1) + ' não se lê');
      comentarios.push({ texto, criado: cc, atualizado: ca });
    });
    todos.push({ numero, chave: key, tipo, titulo, descricao, coluna: colunaId, fim: !!(coluna && coluna.fim), prioridade, etiquetas, prazo, criado, atualizado, pai, comentarios });
  });
  if (desconhecidos.estado.size) problemas.unshift('Estados que não conheço: ' + [...desconhecidos.estado].map((e) => '«' + e + '»').join(', ') + ' (conheço: A fazer, Auto Tests, Human Tests, Concluído, Para depois)');
  if (desconhecidos.tipo.size) problemas.unshift('Tipos que não conheço: ' + [...desconhecidos.tipo].map((e) => '«' + e + '»').join(', ') + ' (conheço: Tarefa/Task, Épico/Epic, História/Story, Subtarefa/Subtask, Bug/Erro)');
  if (desconhecidos.prioridade.size) problemas.unshift('Prioridades que não conheço: ' + [...desconhecidos.prioridade].map((e) => '«' + e + '»').join(', ') + ' (conheço: Highest, High, Medium, Low, Lowest, e em português)');
  todos.forEach((t) => {
    if (t.pai != null && !vistos.has(t.pai) && !porNumero.has(t.pai)) problemas.push(t.chave + ': o pai ' + chaveDe(t.pai) + ' não está no ficheiro nem na base');
  });
  if (problemas.length) throw new ErroKanban('Não importei nada: a exportação tem problemas.\n' + problemas.map((p) => '  - ' + p).join('\n'));
  const novos = todos.filter((t) => !porNumero.has(t.numero))
    .sort((a, b) => (b.atualizado - a.atualizado) || (b.numero - a.numero));
  const saltados = todos.filter((t) => porNumero.has(t.numero)).sort((a, b) => a.numero - b.numero)
    .map((t) => { const e = porNumero.get(t.numero); return { chave: t.chave, titulo: t.titulo, existente: { titulo: e.titulo, removido: e.removed_at != null } }; });
  return { novos, saltados };
}

/* O SQL do importar-jira, numa transação: cada cartão novo (do mais recente
   para o mais antigo, cada um no fundo da sua coluna — a ordem fica a das
   datas de atualização, a mais recente em cima), as etiquetas, os
   comentários e a linha «criado» do histórico, tudo pelo uuid do cartão e só
   se o número ainda não existir; depois os pais (pela chave, já com todos
   inseridos), o contador no maior número e o rasto.
   Recebe: novos — os de planoDoJira; uuid — função que dá um id novo; agora — ms.
   Devolve: as instruções (array de texto). */
export function sqlImportar(novos, uuid, agora) {
  const out = [];
  const ids = new Map();
  novos.forEach((t) => {
    const id = uuid();
    ids.set(t.numero, id);
    out.push(instrucao('INSERT INTO kanban_cartoes (id, numero, tipo, titulo, descricao, coluna_id, posicao, prioridade, relator_id, relator_nome,'
      + ' prazo, created_at, updated_at, concluido_at)'
      + ' SELECT ?, ?, ?, ?, ?, ?, (SELECT COALESCE(MAX(posicao), -1024) + 1024 FROM kanban_cartoes WHERE coluna_id = ? AND removed_at IS NULL),'
      + ' ?, ?, ?, ?, ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM kanban_cartoes WHERE numero = ?)',
    [id, t.numero, t.tipo, t.titulo, t.descricao, t.coluna, t.coluna, t.prioridade, CLAUDE.id, CLAUDE.nome, t.prazo,
      t.criado, t.atualizado, t.fim ? t.atualizado : null, t.numero]));
    t.etiquetas.forEach((e) => out.push(instrucao('INSERT OR IGNORE INTO kanban_etiquetas (cartao_id, etiqueta) SELECT id, ? FROM kanban_cartoes WHERE id = ?', [e, id])));
    t.comentarios.forEach((c) => out.push(instrucao('INSERT INTO kanban_comentarios (id, cartao_id, autor_id, autor_nome, texto, created_at, updated_at)'
      + ' SELECT ?, id, ?, ?, ?, ?, ? FROM kanban_cartoes WHERE id = ?', [uuid(), AUTOR_JIRA.id, AUTOR_JIRA.nome, c.texto, c.criado, c.atualizado, id])));
    out.push(instrucao("INSERT INTO kanban_historico (cartao_id, at, autor_id, autor_nome, campo, antes, depois) SELECT id, ?, ?, ?, 'criado', NULL, coluna_id"
      + ' FROM kanban_cartoes WHERE id = ?', [t.criado, CLAUDE.id, CLAUDE.nome, id]));
  });
  novos.filter((t) => t.pai != null).forEach((t) => {
    out.push(instrucao('UPDATE kanban_cartoes SET pai_id = (SELECT p.id FROM kanban_cartoes p WHERE p.numero = ?) WHERE id = ? AND pai_id IS NULL', [t.pai, ids.get(t.numero)]));
  });
  out.push('UPDATE kanban_contador SET ultimo = MAX(ultimo, (SELECT COALESCE(MAX(numero), 0) FROM kanban_cartoes)) WHERE id = 1');
  if (novos.length) {
    const nums = novos.map((t) => t.numero).sort((a, b) => a - b);
    out.push(sqlAuditoria('kanban.importar', null, conta(novos.length, 'cartão', 'cartões') + ' do Jira (' + chaveDe(nums[0]) + ' a ' + chaveDe(nums[nums.length - 1]) + ')', agora));
  }
  return out;
}

/* ------------------------- o sincronizar -------------------------------- */

/* O SELECT dos pedidos de pessoas aceites, com o que a regra lê (estadoDoPedido
   e cartaoDoPedido) e quem o escreveu, que o ler tapa no texto e tira (KAN-594),
   pela ordem da aceitação. Só lê.
   Recebe: nada.
   Devolve: o SQL (texto). */
export function sqlPedidosAceites() {
  return 'SELECT t.id, t.category, t.kind, t.status, t.accepted_at, t.refused_at, t.draft_reply, t.subject, t.body, t.accepted_changes, ' + SQL_DO_AUTOR
    + " FROM tickets t LEFT JOIN users u ON u.id = t.user_id WHERE t.category = 'user' AND t.accepted_at IS NOT NULL ORDER BY t.accepted_at, t.id";
}

/* O SELECT dos cartões que vieram de pedidos (também os removidos: esses não
   se mexem, e não se criam outros).
   Recebe: nada.
   Devolve: o SQL (texto). */
export function sqlCartoesDosPedidos() {
  return "SELECT id, numero, titulo, origem_id, origem_estado, coluna_id, removed_at FROM kanban_cartoes WHERE origem_tipo = 'pedido' ORDER BY numero";
}

/* Os pedidos de onde vieram, sem repetidos: um id que esteja nas duas bases
   conta o da produção (o verdadeiro).
   Recebe: daProducao e doDev — as linhas de sqlPedidosAceites (arrays).
   Devolve: { pedidos: [{...linha, de: 'prod' | 'dev' | 'local'}], repetidos: [ids] }. */
export function juntaPedidos(daProducao, doDev, nomeDoDev = 'dev') {
  const vistos = new Set();
  const repetidos = [];
  const pedidos = [];
  (daProducao || []).forEach((t) => { vistos.add(t.id); pedidos.push(Object.assign({ de: 'prod' }, t)); });
  (doDev || []).forEach((t) => {
    if (vistos.has(t.id)) { repetidos.push(t.id); return; }
    vistos.add(t.id);
    pedidos.push(Object.assign({ de: nomeDoDev }, t));
  });
  return { pedidos, repetidos };
}

/* O que o sincronizar tem de fazer: os pedidos cujo cartão falta ou ficou
   num estado antigo; os outros contam-se (em dia, sem cartão por serem
   recusados, com o cartão removido).
   Recebe: pedidos — de juntaPedidos; cartoes — as linhas de sqlCartoesDosPedidos.
   Devolve: { aMexer: [{t, estado}], emDia, recusados, removidos } (os três últimos, contagens). */
export function planoDaSincronizacao(pedidos, cartoes) {
  const porOrigem = new Map(cartoes.map((c) => [c.origem_id, c]));
  const r = { aMexer: [], emDia: 0, recusados: 0, removidos: 0 };
  pedidos.forEach((t) => {
    const estado = estadoDoPedido(t);
    if (!estado) { r.recusados++; return; }
    const c = porOrigem.get(t.id);
    if (c && c.removed_at != null) { r.removidos++; return; }
    if (c && c.origem_estado === estado) { r.emDia++; return; }
    r.aMexer.push({ t, estado });
  });
  return r;
}

/* O SQL do sincronizar: os passos da regra (worker/src/lib/kanban.js:
   passosDaSincronizacao) de cada pedido a mexer, assinados pelo Claude, com o
   cartão novo (cartaoDoPedido) para o caso de ainda não o ter, e o rasto.
   Recebe: aMexer — de planoDaSincronizacao; agora — ms; uuid — função que dá um id novo.
   Devolve: as instruções (array de texto). */
export function sqlSincronizar(aMexer, agora, uuid) {
  const out = [];
  aMexer.forEach(({ t, estado }) => {
    passosDaSincronizacao({ tipo: 'pedido', id: t.id, estado, agora, autor: CLAUDE, novo: Object.assign({ uuid: uuid() }, cartaoDoPedido(t)) })
      .forEach((p) => out.push(instrucao(p.sql, p.params)));
  });
  if (out.length) out.push(sqlAuditoria('kanban.sincronizar', null, conta(aMexer.length, 'pedido', 'pedidos') + ' a acertar', agora));
  return out;
}

/* O SELECT dos tickets de segurança da produção que a regra pode querer
   (KAN-506): os decididos (aceites ou recusados) e os por fechar, que podem
   ser um aceite que reabriu sozinho. Só as colunas que a regra lê
   (estadoDaSeguranca e cartaoDaSeguranca): o assunto e o detalhe dão o
   limite, e nada do que traz quem lá bateu passa para o cartão. Só lê.
   Recebe: nada.
   Devolve: o SQL (texto). */
export function sqlSegurancaDaProducao() {
  return 'SELECT id, category, kind, status, subject, body, n, accepted_at, accepted_by_nome, accepted_changes, refused_at'
    + " FROM tickets WHERE category = 'seguranca' AND (accepted_at IS NOT NULL OR refused_at IS NOT NULL OR status <> 'concluido') ORDER BY created_at, id";
}

/* O SELECT dos cartões que vieram de tickets de segurança (também os removidos).
   Recebe: nada.
   Devolve: o SQL (texto). */
export function sqlCartoesDaSeguranca() {
  return "SELECT id, numero, titulo, origem_id, origem_estado, coluna_id, removed_at FROM kanban_cartoes WHERE origem_tipo = 'seguranca' ORDER BY numero";
}

/* O que o sincronizar tem de fazer aos tickets de segurança da produção: os
   que têm de criar ou mover o cartão; os outros contam-se (em dia, por
   decidir ou recusados sem cartão, com o cartão removido).
   Recebe: tickets — as linhas de sqlSegurancaDaProducao; cartoes — as de sqlCartoesDaSeguranca.
   Devolve: { aMexer: [{t, estado}], emDia, semCartao, removidos } (os três últimos, contagens). */
export function planoDaSeguranca(tickets, cartoes) {
  const porOrigem = new Map(cartoes.map((c) => [c.origem_id, c]));
  const r = { aMexer: [], emDia: 0, semCartao: 0, removidos: 0 };
  (tickets || []).forEach((t) => {
    const c = porOrigem.get(t.id);
    const estado = estadoDaSeguranca(t, !!c);
    if (!estado) { r.semCartao++; return; }
    if (c && c.removed_at != null) { r.removidos++; return; }
    if (c && c.origem_estado === estado) { r.emDia++; return; }
    r.aMexer.push({ t, estado });
  });
  return r;
}

// o comentário que o cartão leva quando o ticket foi recusado ou reabriu sozinho
const COMENTARIO_DA_SEGURANCA = {
  recusado: 'O ticket foi recusado na produção: não há nada a fazer. A justificação está no ticket (node scripts/ticket.mjs listar --prod).',
  reaberto: 'O limite voltou a ser atingido e o ticket reabriu na produção sem decisão: espera por uma resolução proposta nova.',
};

/* O SQL do sincronizar para os tickets de segurança: os passos da regra
   (worker/src/lib/kanban.js:passosDaSincronizacao, tipo 'seguranca') de cada
   um a mexer, assinados pelo Claude, com o cartão novo (cartaoDaSeguranca), o
   comentário de um recusado ou reaberto, e o rasto.
   Recebe: aMexer — de planoDaSeguranca; agora — ms; uuid — função que dá um id novo.
   Devolve: as instruções (array de texto). */
export function sqlSincronizarSeguranca(aMexer, agora, uuid) {
  const out = [];
  aMexer.forEach(({ t, estado }) => {
    const ev = { tipo: 'seguranca', id: t.id, estado, agora, autor: CLAUDE, novo: Object.assign({ uuid: uuid() }, cartaoDaSeguranca(t)) };
    if (COMENTARIO_DA_SEGURANCA[estado]) ev.comentario = { uuid: uuid(), texto: COMENTARIO_DA_SEGURANCA[estado] };
    passosDaSincronizacao(ev).forEach((p) => out.push(instrucao(p.sql, p.params)));
  });
  if (out.length) out.push(sqlAuditoria('kanban.sincronizar', null, conta(aMexer.length, 'ticket de segurança', 'tickets de segurança') + ' a acertar', agora));
  return out;
}

/* O que mudou, comparando os cartões dos pedidos antes e depois.
   Recebe: antes e depois — as linhas de sqlCartoesDosPedidos.
   Devolve: { criados: [linha], movidos: [{linha, de}] }. */
export function mudancasDosCartoes(antes, depois) {
  const eram = new Map(antes.map((c) => [c.origem_id, c]));
  const criados = [], movidos = [];
  depois.forEach((c) => {
    const e = eram.get(c.origem_id);
    if (!e) criados.push(c);
    else if (e.coluna_id !== c.coluna_id) movidos.push({ linha: c, de: e.coluna_id });
  });
  return { criados, movidos };
}

/* ------------------------- o wrangler ----------------------------------- */

/* Diz, em português e com o que fazer, porque é que o wrangler falhou: a
   tabela que falta, e o resto como o scripts/ticket.mjs (sessão, rede, 7403).
   Recebe: texto — o que o wrangler escreveu (stdout + stderr).
   Devolve: { tipo, mensagem, tabela? }, com tipo 'por-migrar' ou um dos do ticket.mjs. */
export function erroDoWrangler(texto) {
  const t = String(texto || '');
  const m = /no such table:?\s*([A-Za-z0-9_]+)/i.exec(t);
  if (m) return { tipo: 'por-migrar', tabela: m[1], mensagem: 'A tabela ' + m[1] + ' ainda não existe nesta base.' };
  return erroDoWranglerTicket(t.split(/\r?\n/).filter((l) => !/^\[kanban\]/.test(l)).join('\n'));
}

/* O que dizer quando falta uma tabela, conforme o sítio: o dev só a recebe
   com o deploy (daqui não se migra o dev); a base isolada migra-se à mão, com
   o execute (o migrations apply com o 8788 de pé mata-o).
   Recebe: a — o alvo; tabela — a que falta.
   Devolve: a mensagem (texto). */
export function mensagemPorMigrar(a, tabela) {
  const doKanban = /^kanban_/.test(String(tabela || ''));
  if (a && a.local) {
    return 'A tabela ' + tabela + ' ainda não existe na base isolada' + (doKanban
      ? ': aplica a 0028 com `npx wrangler d1 execute gestor-imobiliario --local --persist-to ' + persistDito() + ' --file migrations/0028_kanban.sql` (nunca o migrations apply com o 8788 de pé).'
      : ' (falta uma migração).');
  }
  if (a && a.nome === 'prod') return 'A tabela ' + tabela + ' não existe na produção (só se lê de lá).';
  return 'A tabela ' + tabela + ' ainda não existe no dev' + (doKanban ? ': a migração 0028 chega lá com o próximo deploy do ramo dev.' : ' (falta uma migração).');
}

/* Escreve no stderr a chamada que vai correr, com KANBAN_VERBOSO=1.
   Recebe: args — os argumentos do wrangler.
   Devolve: nada. */
function mostraChamada(args) {
  if (process.env.KANBAN_VERBOSO === '1') process.stderr.write('[kanban] wrangler ' + args.map((a) => (/\s/.test(a) ? JSON.stringify(a) : a)).join(' ') + '\n');
}

/* Corre o wrangler do repositório (node_modules), sem shell: os argumentos
   vão tal e qual. A sessão é OAuth com um token de uma hora: com ele
   expirado, o `wrangler whoami` renova-o e repete-se uma vez; a falha
   passageira 7403 repete-se (comRepeticao, do scripts/ticket.mjs).
   Recebe: args — os argumentos do wrangler (array de texto).
   Devolve: { status, stdout, stderr }; lança ErroKanban se o wrangler não estiver instalado. */
function correWrangler(args) {
  if (!existsSync(WRANGLER)) throw new ErroKanban('Não encontro o wrangler em ' + WRANGLER + ': corre `npm install` no app/.');
  mostraChamada(args);
  const umaVez = (a) => {
    const r = spawnSync(process.execPath, [WRANGLER].concat(a), {
      cwd: RAIZ, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, timeout: 300000, windowsHide: true,
      env: Object.assign({}, process.env, { WRANGLER_SEND_METRICS: 'false', NO_COLOR: '1', FORCE_COLOR: '0' }),
    });
    if (r.error) throw new ErroKanban('O wrangler não correu: ' + r.error.message);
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

/* Os argumentos do wrangler que apontam para o alvo: --local com a pasta
   isolada (e o wrangler.toml do repositório), ou --remote com o wrangler.toml
   temporário da base (os.tmpdir()/rendorium-kanban/wrangler-<alvo>.toml,
   pelo configDoAlvo do scripts/ticket.mjs). Só os três sítios conhecidos; a
   escrita já passou pela confereAlvo, que recusa a produção.
   Recebe: a — o alvo.
   Devolve: array de argumentos. */
function argsDoAlvo(a) {
  if (!umDe(a, Object.values(ALVOS).concat([PRODUCAO]))) throw new ErroKanban('Recuso a base ' + (a && a.base) + '.');
  if (a.local) return ['--local', '--persist-to', PERSIST];
  if (!configs[a.nome]) {
    if (!basesDaConta) {
      const r = correWrangler(['d1', 'list', '--json']);
      const lista = lerJsonDoWrangler(r.stdout);
      if (r.status !== 0 || !Array.isArray(lista)) throw new ErroKanban(erroDoWrangler(r.stdout + '\n' + r.stderr).mensagem);
      basesDaConta = lista;
    }
    const b = basesDaConta.find((d) => d && d.name === a.base);
    if (!b) throw new ErroKanban('A conta do wrangler não tem a base ' + a.base + ' (wrangler d1 list não a mostra): é a conta certa?');
    mkdirSync(PASTA_TEMP, { recursive: true });
    const f = path.join(PASTA_TEMP, 'wrangler-' + a.nome + '.toml');
    writeFileSync(f, configDoAlvo(a, b.uuid).replace(/^#.*\n/, '# Temporário, escrito por scripts/kanban.mjs ('
      + (a.nome === 'prod' ? 'só lê os pedidos aceites da produção' : 'lê e escreve o kanban do dev') + ').\n'));
    configs[a.nome] = f;
  }
  return ['--remote', '-c', configs[a.nome]];
}

/* Lança o erro do wrangler, se a chamada falhou (o código, o JSON com error,
   ou um JSON que não é a lista de resultados).
   Recebe: a — o alvo; r — { status, stdout, stderr }; j — o JSON lido do stdout.
   Devolve: nada; lança ErroKanban (com .tipo e .tabela). */
function falhaDoWrangler(a, r, j) {
  const erro = j && !Array.isArray(j) && j.error;
  const falhou = Array.isArray(j) && j.some((x) => x && x.success === false);
  if (r.status === 0 && !erro && Array.isArray(j) && !falhou) return;
  const e = erroDoWrangler([erro ? (erro.text || '') + ' ' + JSON.stringify(erro.notes || '') : '', r.stdout, r.stderr].join('\n'));
  const x = new ErroKanban(e.tipo === 'por-migrar' ? mensagemPorMigrar(a, e.tabela) : e.mensagem);
  x.tipo = e.tipo;
  x.tabela = e.tabela;
  throw x;
}

/* Lê no alvo: as instruções (só SELECT) numa chamada ao wrangler, por --command.
   Recebe: a — o alvo (o dev, a isolada ou a produção); instrucoes — o SQL (array).
   Devolve: as linhas de cada instrução (array de arrays); lança ErroKanban. */
function lerNoWrangler(a, instrucoes) {
  confereLeitura(a, instrucoes);
  const r = correWrangler(['d1', 'execute', a.base].concat(argsDoAlvo(a), ['--json', '--yes', '--command', paraWrangler(instrucoes)]));
  const j = lerJsonDoWrangler(r.stdout);
  falhaDoWrangler(a, r, j);
  return instrucoes.map((s, i) => (j[i] && Array.isArray(j[i].results) ? j[i].results : []));
}

/* Escreve no alvo: as instruções num ficheiro temporário, que o wrangler corre
   numa transação (--file: o batch local, o import remoto). Se falhar, o
   ficheiro fica, e o erro diz onde.
   Recebe: a — o alvo (o dev ou a isolada: a produção recusa-se aqui); instrucoes — o SQL (array).
   Devolve: nada; lança ErroKanban se falhar. */
function escreverNoWrangler(a, instrucoes) {
  confereAlvo(a);
  mkdirSync(PASTA_TEMP, { recursive: true });
  const marca = new Date().toISOString() + ' ' + randomUUID();
  const f = path.join(PASTA_TEMP, 'escrita-' + marca.replace(/[^0-9A-Za-z-]/g, '').slice(0, 40) + '.sql');
  writeFileSync(f, textoDoFicheiro(instrucoes, marca), 'utf8');
  if (process.env.KANBAN_VERBOSO === '1') process.stderr.write('[kanban] o SQL da escrita (' + instrucoes.length + ' instruções) está em ' + f + '\n');
  const r = correWrangler(['d1', 'execute', a.base].concat(argsDoAlvo(a), ['--json', '--yes', '--file', f]));
  try {
    falhaDoWrangler(a, r, lerJsonDoWrangler(r.stdout));
  } catch (e) {
    e.message += ' (Nada ficou escrito; o SQL está em ' + f + '.)';
    throw e;
  }
  rmSync(f, { force: true });
}

/* ------------------------- os comandos ---------------------------------- */

/* Corre um programa do sistema (o git ou o gh, para o publicadoDev), sem
   shell, na raiz do repositório.
   Recebe: programa — 'git' ou 'gh'; args — os argumentos.
   Devolve: { status, stdout, stderr }; lança ErroKanban se não estiver instalado. */
function correPrograma(programa, args) {
  if (process.env.KANBAN_VERBOSO === '1') process.stderr.write('[kanban] ' + programa + ' ' + args.join(' ') + '\n');
  const r = spawnSync(programa, args, { cwd: RAIZ, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 180000, windowsHide: true });
  if (r.error) {
    throw new ErroKanban(r.error.code === 'ENOENT' ? 'Não encontro o ' + programa + ' no PATH' + (programa === 'gh' ? ' (o GitHub CLI: https://cli.github.com).' : '.')
      : 'O ' + programa + ' não correu: ' + r.error.message);
  }
  return { status: r.status, stdout: r.stdout || '', stderr: r.stderr || '' };
}

/* Descarrega um objeto do R2 do alvo para um ficheiro, pelo wrangler (o dev
   ou a base isolada: a guarda corre antes).
   Recebe: a — o alvo; chave — a chave do objeto (kanban/<cartao>/<anexo>);
   ficheiro — onde o escrever.
   Devolve: { status, stdout, stderr } do wrangler. */
function descarregarDoR2(a, chave, ficheiro) {
  confereAlvo(a);
  return correWrangler(['r2', 'object', 'get', BUCKETS[a.nome] + '/' + chave].concat(argsDoAlvo(a), ['--file', ficheiro]));
}

/* Envia uma imagem ao R2 do alvo, pelo wrangler, com o tipo dela (o dev ou a
   base isolada: a guarda corre antes). Vão os bytes que se conferiram, por um
   ficheiro temporário: o original pode mudar entretanto.
   Recebe: a — o alvo; chave — kanban/<cartao>/<anexo>; bytes; tipo — o da imagem.
   Devolve: { status, stdout, stderr } do wrangler. */
function enviarAoR2(a, chave, bytes, tipo) {
  confereAlvo(a);
  mkdirSync(PASTA_TEMP, { recursive: true });
  const f = path.join(PASTA_TEMP, 'foto-' + randomUUID());
  writeFileSync(f, bytes);
  try {
    return correWrangler(['r2', 'object', 'put', BUCKETS[a.nome] + '/' + chave].concat(argsDoAlvo(a), ['--file', f, '--content-type', tipo]));
  } finally { rmSync(f, { force: true }); }
}

/* Apaga do R2 do alvo um objeto que este comando lá pôs e a base não chegou a
   conhecer (só se chama com as chaves que acabou de enviar).
   Recebe: a — o alvo; chave — kanban/<cartao>/<anexo>.
   Devolve: { status, stdout, stderr } do wrangler. */
function apagarDoR2(a, chave) {
  confereAlvo(a);
  return correWrangler(['r2', 'object', 'delete', BUCKETS[a.nome] + '/' + chave].concat(argsDoAlvo(a)));
}

/* A versão da app num commit ou num ramo (o web/versao.json de lá), para uma
   prova não valer para uma app mais nova do que a que se percorreu.
   Recebe: ref — o sha ou o ramo (origin/dev).
   Devolve: o número; lança ErroKanban se não se conseguir ler. */
function versaoNoGit(ref) {
  const r = correPrograma('git', ['show', ref + ':web/versao.json']);
  let v = 0;
  try { v = Number(JSON.parse(r.stdout).versao); } catch (e) { v = 0; }
  if (r.status !== 0 || !(v > 0)) throw new ErroKanban('Não consegui ler a versão da app em ' + ref + ' (git show ' + ref + ':web/versao.json).');
  return v;
}

/* As opções com o que se dá a testar tirado das provas (--provas), já
   conferidas (scripts/provas.mjs), ou com a razão de não as haver: o resolver
   e o partir ficam com o testar ou os testes, o comentar com o texto e o
   editar com a descrição. O editar é de um subticket: leva o teste com o
   título dele (o novo, se mudar). O que não se percorreu na app fica dito.
   Recebe: o — as opções lidas (lerArgumentos); d — as dependências.
   Devolve: as opções; lança ErroKanban se as provas não servirem. */
function comProvas(o, d) {
  if (!o.provas && !o.semProvas) return o;
  const r = Object.assign({}, o, { campos: Object.assign({}, o.campos) });
  let aviso = o.semProvas ? 'Não percorri estes passos na app: ' + o.semProvas + '.' : '';
  if (o.provas) {
    let prova;
    try { prova = JSON.parse(d.lerFicheiro(o.provas)); } catch (e) { throw new ErroKanban('Não consegui ler as provas em ' + o.provas + ' (o provas.json do testes/ui/passos.mjs).', 2); }
    const pai = chaveDe(numeroDoPai(o.numero));
    const faltas = faltasDaProva(prova, { chave: pai, versao: d.versaoEm(o.commit || (o.local ? 'HEAD' : 'origin/dev')) });
    if (faltas.length) throw new ErroKanban('As provas do ' + pai + ' não servem, e não mexi em nada:\n' + faltas.map((x) => '  - ' + x).join('\n'));
    aviso = porPercorrer(prova);
    const testes = testesDaProva(prova).map((t) => confereTeste((t.titulo || pai) + ' :: ' + t.passos));
    if (o.comando === 'partir' && testes.length < 2) throw new ErroKanban('O partir precisa de provas com dois ou mais testes (um subticket por coisa diferente a testar).', 2);
    if (o.comando === 'resolver' || o.comando === 'partir') {
      if (testes.length > 1) r.testes = testes; else r.testar = testes[0].passos;
    } else if (o.comando === 'editar') {
      const titulo = r.campos.titulo || umCartao(d, alvoDe(o.local), o.numero).titulo;
      const t = testes.length > 1 ? testes.find((x) => normal(x.titulo) === normal(titulo)) : testes[0];
      if (!t) throw new ErroKanban('As provas do ' + pai + ' não têm um teste com o título «' + titulo + '» (têm: ' + testes.map((x) => '«' + x.titulo + '»').join(', ') + ').', 2);
      aviso = porPercorrer({ testes: [prova.testes[testes.indexOf(t)]] });
      r.campos.descricao = confereDescricao('O que testar: ' + t.passos);
    } else {
      if (testes.length > 1) throw new ErroKanban('O comentar leva provas de um teste só: com vários, o resolver ou o partir criam os subtickets.', 2);
      r.texto = confereComentario((o.texto ? o.texto + '\n\n' : '') + 'O que testar: ' + testes[0].passos);
    }
  }
  if (aviso) {
    if (o.comando === 'resolver') r.nota = confereNota(o.nota + '\n\n' + aviso, '--nota');
    else if (o.comando === 'partir') r.aviso = aviso;
    else if (o.comando === 'comentar') r.texto = confereComentario(r.texto + '\n\n' + aviso);
    else if (r.campos.descricao) r.campos.descricao = confereDescricao(r.campos.descricao + '\n\n' + aviso);
  }
  return r;
}

/* As opções com o que ficou por testar tirado do --pontos-cegos, já
   conferido (scripts/pontos-cegos.mjs), antes de se chegar à base.
   Recebe: o — as opções lidas; d — as dependências.
   Devolve: as opções, com porTestar (a linha do cartão, ou ''); lança
   ErroKanban (código 2) se o ficheiro não se ler ou estiver por responder. */
function comPontosCegos(o, d) {
  if (!o.pontosCegos) return o;
  let dados;
  try { dados = lerRespostas(d.lerFicheiro(o.pontosCegos)); } catch (e) { throw new ErroKanban('Não consegui ler os pontos cegos em ' + o.pontosCegos + ' (faz o ficheiro com node scripts/pontos-cegos.mjs modelo <ficheiro.json>).', 2); }
  const chave = chaveDe(o.numero), faltas = faltasDosPontos(dados, chave);
  if (faltas.length) throw new ErroKanban('Os pontos cegos do ' + chave + ' estão por responder, e não mexi em nada:\n' + faltas.map((x) => '  - ' + x).join('\n'), 2);
  return Object.assign({}, o, { porTestar: porTestar(dados) });
}

/* As opções com as --foto lidas e conferidas, antes de se chegar à base: cada
   ficheiro existe, é mesmo uma imagem (lib/imagens.js:tipoDaImagem, pelos
   bytes) e cabe no teto. A mesma imagem dada duas vezes conta uma; o mesmo nome
   em duas imagens diferentes recusa-se, porque o nome é o que as distingue.
   Recebe: o — as opções (o.fotos: [{nome, ficheiro}]); d — as dependências.
   Devolve: as opções, com o.fotos [{nome, tipo, bytes}]; lança ErroKanban
   (código 2) com todas as que não servem. */
function comFotos(o, d) {
  if (!o.fotos.length) return o;
  const boas = [], faltas = [];
  o.fotos.forEach((f) => {
    const diz = '«' + f.nome + '» (' + f.ficheiro + ')';
    let bytes;
    try { bytes = d.lerBytes(f.ficheiro); } catch (e) { faltas.push(diz + ': não se consegue ler'); return; }
    if (!bytes.length) { faltas.push(diz + ': está vazio'); return; }
    if (bytes.length > MAX_ANEXO) { faltas.push(diz + ': passa dos ' + MAX_ANEXO / 1048576 + ' MB'); return; }
    const tipo = tipoDaImagem(bytes);
    if (!tipo) { faltas.push(diz + ': não é uma imagem PNG, JPEG nem WebP'); return; }
    if (boas.some((b) => Buffer.compare(Buffer.from(b.bytes), Buffer.from(bytes)) === 0)) return;
    if (boas.some((b) => b.nome === f.nome)) { faltas.push(diz + ': já há outra com esse nome, e é o nome que as distingue'); return; }
    boas.push({ nome: f.nome, tipo, bytes });
  });
  if (faltas.length) throw new ErroKanban('As imagens não servem, e não mexi em nada:\n' + faltas.map((x) => '  - ' + x + '.').join('\n'), 2);
  return Object.assign({}, o, { fotos: boas });
}

/* As --foto que faltam a um cartão, cada uma com o id e a chave do R2: as que
   ele já tem ficam de fora, e as novas têm de caber no teto do cartão.
   Recebe: d — as dependências; a — o alvo; cartao — (id, chave); fotos —
   [{nome, tipo, bytes}]; comentarioId — o do comentário que as traz, ou null.
   Devolve: { novas, repetidas }; lança ErroKanban se não couberem. */
function fotosPorEntrar(d, a, cartao, fotos, comentarioId) {
  if (!fotos.length) return { novas: [], repetidas: [] };
  const la = new Set(ler(d, a, [instrucao('SELECT id FROM kanban_anexos WHERE cartao_id = ?', [cartao.id])])[0].map((l) => l.id));
  const todas = fotos.map((f) => { const id = idDaFoto(cartao.id, comentarioId, f.bytes); return Object.assign({ id, chave: 'kanban/' + cartao.id + '/' + id }, f); });
  const novas = todas.filter((f) => !la.has(f.id));
  if (novas.length && la.size + novas.length > TETO_ANEXOS_CARTAO) {
    throw new ErroKanban('O ' + cartao.chave + ' tem ' + conta(la.size, 'anexo', 'anexos') + ' e leva até ' + TETO_ANEXOS_CARTAO + ': não cabem mais ' + novas.length + '. Não mexi no cartão.');
  }
  return { novas, repetidas: todas.filter((f) => la.has(f.id)) };
}

/* Escreve na base com as imagens que a acompanham, tudo ou nada: envia-as ao
   R2 uma a uma e só depois escreve, numa transação. Se um envio falhar, as
   que já tinham ido saem do R2 e a base não se toca. Se a escrita falhar,
   confirma-se primeiro na base que as linhas não ficaram (o wrangler pode
   perder a resposta de uma escrita que pegou) e só então saem do R2.
   Recebe: d — as dependências; a — o alvo; chave — a do cartão, para as
   frases; novas — as de fotosPorEntrar; sql — as instruções, já com as de sqlAnexarFotos.
   Devolve: nada; lança ErroKanban. */
function escreverComFotos(d, a, chave, novas, sql) {
  const foram = [];
  const desfaz = () => {
    const ficaram = foram.filter((f) => { try { return d.apagar(a, f.chave).status !== 0; } catch (e) { return true; } });
    return ficaram.length ? ' No R2 ' + (ficaram.length === 1 ? 'pode ter ficado ' : 'podem ter ficado ') + ficaram.map((f) => f.chave).join(', ') + ' (a base não o' + (ficaram.length === 1 ? '' : 's') + ' conhece).' : '';
  };
  for (const f of novas) {
    let r;
    // entra na lista antes de ir: um envio que falhou a meio também se apaga
    foram.push(f);
    try { r = d.enviar(a, f.chave, f.bytes, f.tipo); } catch (e) { r = { status: 1, stdout: '', stderr: e.message }; }
    if (r.status !== 0) {
      throw new ErroKanban('A imagem «' + f.nome + '» não chegou ao R2, e não mexi no ' + chave + ': ' + erroDoWrangler(r.stdout + '\n' + r.stderr).mensagem + desfaz());
    }
  }
  try { escrever(d, a, sql); } catch (e) {
    if (!foram.length) throw e;
    let la = null;
    try { la = ler(d, a, [sqlAnexosPorId(foram)])[0].length; } catch (e2) { /* sem resposta, não se apaga o que a base pode conhecer */ }
    e.message += la === 0 ? desfaz() : ' As imagens ficaram no R2: a base ' + (la ? 'já as conhece' : 'não respondeu') + '. Vê o ' + chave + ' com o ver antes de repetir.';
    throw e;
  }
}

/* Os anexos com os ids dados, para confirmar que ficaram.
   Recebe: fotos — [{id}], uma ou mais.
   Devolve: a instrução (texto). */
function sqlAnexosPorId(fotos) {
  return instrucao('SELECT id FROM kanban_anexos WHERE id IN (' + fotos.map(() => '?').join(', ') + ')', fotos.map((f) => f.id));
}

/* As imagens de um comando, ditas no fim.
   Recebe: f — { novas, repetidas } (fotosPorEntrar).
   Devolve: o texto («\nCom 2 imagens: …»), ou '' sem nenhuma. */
function comAsImagens(f) {
  const nomes = (l) => l.map((x) => '«' + x.nome + '»').join(', ');
  return (f.novas.length ? '\nCom ' + conta(f.novas.length, 'imagem', 'imagens') + ': ' + nomes(f.novas) + '.' : '')
    + (f.repetidas.length ? '\nJá lá ' + (f.repetidas.length === 1 ? 'estava' : 'estavam') + ', e não se ' + (f.repetidas.length === 1 ? 'repetiu' : 'repetiram') + ': ' + nomes(f.repetidas) + '.' : '');
}

/* As dependências de fora (o wrangler, o R2, o git e o gh, o relógio, os ids,
   o ficheiro), com as verdadeiras por omissão: os testes trocam-nas para
   correr sem rede.
   Recebe: deps — as que se querem trocar ({ ler, escrever, agora, uuid,
   lerFicheiro, publicadoDev (sha → { publicado, razao, sha }), descarregar
   ((alvo, chave, ficheiro) → { status, stdout, stderr }), lerBytes (ficheiro
   → os bytes), enviar ((alvo, chave, bytes, tipo) → { status, … }), apagar
   ((alvo, chave) → { status, … }), versaoEm (ref → a versão da app lá) }).
   Devolve: as dependências completas. */
function dependencias(deps = {}) {
  return {
    ler: deps.ler || lerNoWrangler,
    escrever: deps.escrever || escreverNoWrangler,
    agora: deps.agora || (() => Date.now()),
    uuid: deps.uuid || (() => randomUUID()),
    lerFicheiro: deps.lerFicheiro || ((f) => readFileSync(path.resolve(f), 'utf8')),
    publicadoDev: deps.publicadoDev || ((sha) => publicadoDev(sha, { git: (args) => correPrograma('git', args), gh: (args) => correPrograma('gh', args) })),
    descarregar: deps.descarregar || descarregarDoR2,
    lerBytes: deps.lerBytes || ((f) => readFileSync(path.resolve(f))),
    enviar: deps.enviar || enviarAoR2,
    apagar: deps.apagar || apagarDoR2,
    versaoEm: deps.versaoEm || versaoNoGit,
  };
}

/* Lê no alvo, depois de a guarda das leituras o conferir (também com um
   executor de testes).
   Recebe: d — as dependências; a — o alvo; instrucoes — o SQL (array, só SELECT).
   Devolve: as linhas de cada instrução (array de arrays), já sem o nome nem
   o email de quem escreveu um pedido (semAutor). */
function ler(d, a, instrucoes) {
  confereLeitura(a, instrucoes);
  return d.ler(a, instrucoes).map((linhas) => linhas.map(semAutor));
}

/* Escreve no alvo, depois de a guarda das escritas o conferir (a produção
   nunca passa). Sem instruções, não chama nada.
   Recebe: d — as dependências; a — o alvo; instrucoes — o SQL (array).
   Devolve: nada. */
function escrever(d, a, instrucoes) {
  confereAlvo(a);
  if (instrucoes.length) d.escrever(a, instrucoes);
}

/* Um cartão como está, para se mexer nele: existe e não foi removido.
   Recebe: d — as dependências; a — o alvo; numero — o N.
   Devolve: o cartão (cartaoDaLinha, com descricao); lança ErroKanban se não
   existir ou estiver removido. */
function umCartao(d, a, numero) {
  const l = ler(d, a, [sqlUmCartao(numero)])[0][0];
  if (!l) throw new ErroKanban('Não há nenhum cartão ' + chaveDe(numero) + ' ' + ondeFica(a) + ' (confirma com o listar; é --local?).');
  if (l.removed_at != null) throw new ErroKanban('O ' + chaveDe(numero) + ' foi removido a ' + quando(l.removed_at) + ': repor é do master, no back office.');
  return Object.assign(cartaoDaLinha(l), { descricao: l.descricao || '' });
}

/* O quadro inteiro, para quem o lê de fora (o scripts/promover.mjs: os
   cartões em Staging e as colunas dos que os commits citam): as colunas e os
   cartões não removidos, numa só leitura, só com SELECT.
   Recebe: local — true para a base isolada; deps (opcional) — as
   dependências a trocar ({ ler }), para os testes.
   Devolve: { alvo, colunas (colunaDaLinha), cartoes (cartaoDaLinha) }; lança
   ErroKanban (com .tipo 'por-migrar' sem as tabelas). */
export function lerQuadro(local, deps) {
  const d = dependencias(deps);
  const a = alvoDe(local);
  const [cols, cs] = ler(d, a, sqlListar(true));
  return { alvo: a, colunas: cols.map(colunaDaLinha), cartoes: cs.map(cartaoDaLinha) };
}

/* Muitos cartões para a mesma coluna numa só escrita (o promover.mjs
   fechar). São três chamadas ao wrangler, sejam quantos forem os cartões:
   lê o quadro, escreve tudo numa transação e lê o quadro outra vez para
   confirmar. Um a um, cada cartão eram 3 a 5 chamadas: 95 cartões levavam
   mais de 20 minutos (2026-12-17). O pedido do Martinho foi «muda o fechar
   para mover em lote».
   Por cartão: sqlMoverSeAinda (só se ainda estiver onde foi lido) e
   sqlPaiSegue, pela ordem dada. Por isso, com os subtickets à frente do pai,
   o pai segue o último deles na mesma escrita, e o mover dele a seguir já
   não faz nada. Um pai virtual só vai se a coluna for a que os subtickets
   dão depois do lote (colunaDoPai), como no mover. Um cartão que não está
   no quadro, ou removido, não vai, e diz-se porquê.
   Recebe: chaves — as chaves, pela ordem em que se movem (os subtickets
   antes do pai); coluna — o id ou o nome da coluna; local — true para a base
   isolada; deps (opcional) — as dependências a trocar, para os testes.
   Devolve: { coluna ({id, nome, fim}), movidos (as chaves que ficaram lá),
   falhados ([{chave, razao}]) }; lança ErroKanban se a leitura ou a escrita
   falhar (então nada ficou escrito: é uma transação). */
export function moverEmLote(chaves, coluna, local, deps) {
  const d = dependencias(deps);
  const a = alvoDe(local);
  const [cols, cs] = ler(d, a, sqlListar(true));
  const destino = colunaPorTexto(cols.map(colunaDaLinha), coluna);
  const cartoes = cs.map(cartaoDaLinha);
  const porChave = new Map(cartoes.map((k) => [k.chave, k]));
  const depois = new Map(cartoes.map((k) => [k.chave, k.coluna_id]));
  const falhados = [];
  const lidos = [];
  chaves.forEach((chave) => {
    const k = porChave.get(chave);
    if (!k) { falhados.push({ chave, razao: 'não está no quadro ' + ondeFica(a) + ' (removido, ou a chave está mal escrita)' }); return; }
    lidos.push(k);
    depois.set(chave, destino.id);
  });
  const subticketsDe = (k) => cartoes.filter((f) => f.sub != null && f.pai && f.pai.chave === k.chave);
  const vao = lidos.filter((k) => {
    const filhos = subticketsDe(k);
    if (!filhos.length || colunaDoPai(filhos.map((f) => depois.get(f.chave))) === destino.id) return true;
    falhados.push({ chave: k.chave, razao: PAI_VIRTUAL + ': tem ' + conta(filhos.length, 'subticket', 'subtickets') + ' (' + filhos.map((f) => f.chave).join(', ')
      + ') e é o resultado deles, que não o levam a «' + destino.nome + '»' });
    return false;
  });
  const agora = d.agora();
  escrever(d, a, vao.flatMap((k, i) => sqlMoverSeAinda(k, destino, agora + i).concat(sqlPaiSegue(k, agora + i))));
  const fim = new Map(ler(d, a, sqlListar(true))[1].map((l) => [chaveDe(l.numero), l.coluna_id]));
  const movidos = [];
  vao.forEach((k) => {
    if (fim.get(k.chave) === destino.id) movidos.push(k.chave);
    else falhados.push({ chave: k.chave, razao: 'não ficou em «' + destino.nome + '» (está em ' + (fim.get(k.chave) || 'parte nenhuma') + '; alguém o mexeu entretanto?)' });
  });
  return { coluna: destino, movidos, falhados };
}

/* listar: o quadro em texto ou em JSON. Sem as tabelas (o dev antes do
   deploy da 0028) não é um erro: diz-se e sai bem.
   Recebe: o — as opções lidas; d — as dependências.
   Devolve: o texto a escrever no stdout. */
function cmdListar(o, d) {
  const a = alvoDe(o.local);
  let linhas;
  try {
    linhas = ler(d, a, sqlListar(o.todos || !!o.coluna));
  } catch (e) {
    if (e.tipo !== 'por-migrar') throw e;
    return o.json ? JSON.stringify({ alvo: a.nome, colunas: [], cartoes: [], porMigrar: true, aviso: e.message }, null, 2) : 'Tabelas por migrar. ' + e.message;
  }
  const colunas = linhas[0].map(colunaDaLinha);
  const coluna = o.coluna ? colunaPorTexto(colunas, o.coluna).id : null;
  const cartoes = linhas[1].map(cartaoDaLinha)
    .filter((k) => (!coluna || k.coluna_id === coluna) && (!o.etiqueta || k.etiquetas.includes(o.etiqueta)));
  if (o.json) {
    const semId = cartoes.map((k) => { const c = Object.assign({}, k); delete c.removed_at; return c; });
    return JSON.stringify({ alvo: a.nome, colunas, cartoes: semId }, null, 2);
  }
  return textoDoQuadro(colunas, cartoes, { local: o.local, todos: o.todos, coluna, etiqueta: o.etiqueta });
}

/* ver: um cartão inteiro, em texto ou em JSON (a forma da rota do detalhe).
   Recebe: o — as opções lidas; d — as dependências.
   Devolve: o texto. */
function cmdVer(o, d) {
  const a = alvoDe(o.local);
  const det = detalheDasLinhas(ler(d, a, sqlVer(o.numero)));
  if (!det) throw new ErroKanban('Não há nenhum cartão ' + chaveDe(o.numero) + ' ' + ondeFica(a) + ' (confirma com o listar; é --local?).');
  if (o.json) { const j = Object.assign({}, det); delete j.colunas; return JSON.stringify(j, null, 2); }
  return textoDoCartao(det, o.local);
}

/* criar: confere a coluna e o pai, cria o cartão e diz a chave dele.
   Recebe: o — as opções lidas; d — as dependências.
   Devolve: o texto («KAN-78 criado em «A fazer» …»). */
function cmdCriar(o, d) {
  const a = alvoDe(o.local);
  const [cols, arvore] = ler(d, a, [sqlColunas(), sqlArvore()]);
  const coluna = colunaPorTexto(cols.map(colunaDaLinha), o.coluna);
  conferePaiNaArvore({ id: null }, o.campos.tipo, o.campos.pai, arvore);
  const uuid = d.uuid();
  escrever(d, a, sqlCriar(o.campos, coluna, d.agora(), uuid));
  const l = ler(d, a, [instrucao('SELECT numero, coluna_id FROM kanban_cartoes WHERE id = ?', [uuid])])[0][0];
  if (!l) throw new ErroKanban('O cartão não ficou criado ' + ondeFica(a) + ': repete, e vê o listar.');
  return chaveDe(l.numero) + ' criado em «' + coluna.nome + '» ' + ondeFica(a) + ': ' + o.campos.titulo;
}

/* editar: muda só os campos dados que ficam diferentes, com as regras do pai.
   Recebe: o — as opções lidas; d — as dependências.
   Devolve: o texto com o que mudou. */
function cmdEditar(o, d) {
  const a = alvoDe(o.local);
  const k = umCartao(d, a, o.numero);
  const c = o.campos;
  const tipo = c.tipo || k.tipo;
  const mudaPai = Object.prototype.hasOwnProperty.call(c, 'pai');
  const paiNumero = mudaPai ? c.pai : k.pai ? numeroDaChave(k.pai.chave) : null;
  let pai = null;
  if (mudaPai || c.tipo) pai = conferePaiNaArvore(k, tipo, paiNumero, ler(d, a, [sqlArvore()])[0], mudaPai);
  const mudancas = mudancasDoEditar(k, c, paiNumero == null ? null : chaveDe(paiNumero));
  if (!mudancas.length) return 'Nada mudou no ' + k.chave + ': já estava assim.';
  escrever(d, a, sqlEditar(k, mudancas, pai ? pai.id : null, d.agora()));
  return k.chave + ' editado ' + ondeFica(a) + ': ' + mudancas.map((m) => NOMES_DOS_CAMPOS[m.campo] || m.campo).join(', ') + '.';
}

/* Os subtickets vivos de um cartão pelo número dele: o numero e a coluna de cada um, pelo X.
   Recebe: numero — o N do pai.
   Devolve: a instrução (texto). */
export function sqlSubticketsVivos(numero) {
  return instrucao('SELECT numero, coluna_id FROM kanban_cartoes WHERE pai_id = ' + ID_DO_NUMERO + ' AND sub IS NOT NULL AND removed_at IS NULL ORDER BY sub', [numero]);
}

/* mover: o cartão para o topo da coluna (o id ou o nome dela). Num
   subticket, o pai segue-o na mesma escrita (sqlPaiSegue), e diz-se onde ficou.
   Um pai virtual (com subtickets vivos: lib/kanban.js:PAI_VIRTUAL) só vai para
   a coluna que os subtickets dizem (lib/kanban.js:colunaDoPai: é o que o
   promover.mjs fechar pede depois de os levar a Produção); para outra,
   recusa-se sem mexer, e diz-se que se movem os subtickets.
   Recebe: o — as opções lidas; d — as dependências.
   Devolve: o texto com de onde para onde. */
function cmdMover(o, d) {
  const a = alvoDe(o.local);
  const [cs, cols, filhos] = ler(d, a, [sqlUmCartao(o.numero), sqlColunas(), sqlSubticketsVivos(o.numero)]);
  if (!cs[0]) throw new ErroKanban('Não há nenhum cartão ' + chaveDe(o.numero) + ' ' + ondeFica(a) + ' (confirma com o listar; é --local?).');
  if (cs[0].removed_at != null) throw new ErroKanban('O ' + chaveDe(o.numero) + ' foi removido: repor é do master, no back office.');
  const k = cartaoDaLinha(cs[0]);
  const colunas = cols.map(colunaDaLinha);
  const coluna = colunaPorTexto(colunas, o.coluna);
  const vivos = filhos || [];
  if (vivos.length && coluna.id !== colunaDoPai(vivos.map((f) => f.coluna_id))) {
    throw new ErroKanban(PAI_VIRTUAL + ': o ' + k.chave + ' tem ' + conta(vivos.length, 'subticket', 'subtickets') + ' (' + vivos.map((f) => chaveDe(f.numero)).join(', ')
      + ') e é o resultado deles. Move os subtickets (node scripts/kanban.mjs mover ' + chaveDe(vivos[0].numero) + ' <coluna>' + (o.local ? ' --local' : '') + '); não mexi em nada.');
  }
  const daqui = colunas.find((x) => x.id === k.coluna_id);
  const agora = d.agora();
  const paiDe = () => { try { return umCartao(d, a, numeroDaChave(k.pai.chave)); } catch (e) { return null; } };
  const paiAntes = k.sub != null && k.pai ? paiDe() : null;
  escrever(d, a, sqlMover(k, coluna, agora).concat(sqlPaiSegue(k, agora)));
  const depois = umCartao(d, a, o.numero);
  if (depois.coluna_id !== coluna.id) throw new ErroKanban('O ' + k.chave + ' não ficou em «' + coluna.nome + '»: vê o listar.');
  const nomeDe = (id) => (colunas.find((x) => x.id === id) || { nome: id }).nome;
  let doPai = '';
  if (paiAntes) {
    const pai = paiDe() || paiAntes;
    doPai = pai.coluna_id !== paiAntes.coluna_id ? ' O pai ' + pai.chave + ' seguiu os subtickets: «' + nomeDe(paiAntes.coluna_id) + '» → «' + nomeDe(pai.coluna_id) + '».'
      : ' O pai ' + pai.chave + ' fica em «' + nomeDe(pai.coluna_id) + '».';
  }
  return (k.coluna_id === coluna.id
    ? k.chave + ' subiu ao topo de «' + coluna.nome + '» ' + ondeFica(a) + '.'
    : k.chave + ': «' + (daqui ? daqui.nome : k.coluna_id) + '» → «' + coluna.nome + '» (no topo) ' + ondeFica(a) + '.'
      + (k.origem && k.origem.tipo === 'qa' ? ' O ticket de QA ' + k.origem.id + ' foi com ele.' : '')) + doPai;
}

/* comentar: o comentário do Claude no cartão.
   Recebe: o — as opções lidas; d — as dependências.
   Devolve: o texto. */
function cmdComentar(o, d) {
  const a = alvoDe(o.local);
  const k = umCartao(d, a, o.numero);
  const uuid = d.uuid(), agora = d.agora();
  const fotos = fotosPorEntrar(d, a, k, o.fotos, uuid);
  escreverComFotos(d, a, k.chave, fotos.novas, sqlComentar(k, o.texto, agora, uuid).concat(sqlAnexarFotos(k, fotos.novas, agora, uuid)));
  const [ficou, imagens] = ler(d, a, [instrucao('SELECT id FROM kanban_comentarios WHERE id = ?', [uuid])].concat(fotos.novas.length ? [sqlAnexosPorId(fotos.novas)] : []));
  if (!ficou.length) throw new ErroKanban('O comentário não ficou no ' + k.chave + ': repete.');
  if (fotos.novas.length && imagens.length !== fotos.novas.length) throw new ErroKanban('O comentário ficou no ' + k.chave + ' sem as imagens todas: vê-o com o ver.');
  return 'Comentário escrito no ' + k.chave + ' ' + ondeFica(a) + ' (como ' + CLAUDE.nome + ').' + comAsImagens(fotos);
}

/* ligar: a ligação entre dois cartões, se ainda não existir.
   Recebe: o — as opções lidas; d — as dependências.
   Devolve: o texto. */
function cmdLigar(o, d) {
  const a = alvoDe(o.local);
  const um = umCartao(d, a, o.numero);
  const outro = umCartao(d, a, o.outro);
  const existentes = ler(d, a, [instrucao('SELECT de_id, para_id, tipo FROM kanban_ligacoes WHERE (de_id = ? AND para_id = ?) OR (de_id = ? AND para_id = ?)',
    [um.id, outro.id, outro.id, um.id])])[0];
  const de = o.ligacao === 'bloqueado' ? outro : um, para = o.ligacao === 'bloqueado' ? um : outro;
  const frase = { bloqueia: um.chave + ' bloqueia ' + outro.chave, bloqueado: um.chave + ' é bloqueado por ' + outro.chave, relaciona: um.chave + ' relaciona-se com ' + outro.chave }[o.ligacao];
  const ja = o.ligacao === 'relaciona'
    ? existentes.some((l) => l.tipo === 'relaciona')
    : existentes.some((l) => l.tipo === 'bloqueia' && l.de_id === de.id && l.para_id === para.id);
  if (ja) return 'Já estava ligado: ' + frase + '.';
  const uuid = d.uuid();
  escrever(d, a, sqlLigar(um, o.ligacao, outro, d.agora(), uuid));
  const ficou = ler(d, a, [instrucao('SELECT id FROM kanban_ligacoes WHERE id = ?', [uuid])])[0];
  if (!ficou.length) throw new ErroKanban('A ligação não ficou: repete.');
  return frase + ' ' + ondeFica(a) + '.';
}

/* importar-jira: confere a exportação toda, cria numa só escrita os cartões
   que faltam e diz o que fez e o que saltou.
   Recebe: o — as opções lidas; d — as dependências.
   Devolve: o texto. */
function cmdImportarJira(o, d) {
  const a = alvoDe(o.local);
  let json;
  try {
    json = JSON.parse(String(d.lerFicheiro(o.ficheiro)).replace(/^﻿/, ''));
  } catch (e) {
    throw new ErroKanban('Não consegui ler o JSON de ' + o.ficheiro + ': ' + e.message);
  }
  const [cols, existentes] = ler(d, a, [sqlColunas(), 'SELECT numero, titulo, removed_at FROM kanban_cartoes']);
  const colunas = cols.map(colunaDaLinha);
  const plano = planoDoJira(json, existentes, colunas);
  const L = [];
  if (plano.novos.length) {
    escrever(d, a, sqlImportar(plano.novos, d.uuid, d.agora()));
    const nums = plano.novos.map((t) => t.numero);
    const [ficaram, contador] = ler(d, a, [
      'SELECT numero FROM kanban_cartoes WHERE numero IN (' + nums.join(', ') + ')',
      'SELECT ultimo FROM kanban_contador WHERE id = 1',
    ]);
    if (ficaram.length !== nums.length) throw new ErroKanban('Só ficaram ' + ficaram.length + ' de ' + nums.length + ' cartões: vê o listar.');
    const porColuna = colunas.map((k) => [k, plano.novos.filter((t) => t.coluna === k.id).length]).filter(([, n]) => n);
    const comentarios = plano.novos.reduce((n, t) => n + t.comentarios.length, 0);
    L.push('Importei ' + conta(plano.novos.length, 'cartão', 'cartões') + ' do Jira ' + ondeFica(a) + ': ' + porColuna.map(([k, n]) => k.nome + ' ' + n).join(', ')
      + '; ' + conta(comentarios, 'comentário', 'comentários') + '. O contador ficou em ' + chaveDe((contador[0] && contador[0].ultimo) || 0) + '.');
  } else {
    const n = plano.saltados.length;
    L.push(n ? 'Nada a importar ' + ondeFica(a) + ': ' + (n === 1 ? 'a única tarefa do ficheiro já existia.' : 'as ' + n + ' tarefas já existiam.')
      : 'O ficheiro não tem tarefas: nada a importar.');
  }
  if (plano.novos.length && plano.saltados.length) L.push('Saltei ' + conta(plano.saltados.length, 'chave que já existia', 'chaves que já existiam') + ': ' + plano.saltados.map((s) => s.chave).join(', ') + '.');
  plano.saltados.filter((s) => s.existente.titulo !== s.titulo || s.existente.removido).forEach((s) => {
    L.push('Atenção: o ' + s.chave + ' que já existe ' + (s.existente.removido ? 'está removido' : 'tem outro título («' + s.existente.titulo + '»)') + '; o do Jira («' + s.titulo + '») não entrou.');
  });
  return L.join('\n');
}

/* sincronizar: os cartões dos pedidos aceites, pela regra. Sem --local lê os
   pedidos da produção (só SELECT) e do dev, e escreve no dev; com --local, só
   a base isolada. Só escreve o que está por acertar, e diz o que fez.
   Recebe: o — as opções lidas; d — as dependências.
   Devolve: o texto. */
function cmdSincronizar(o, d) {
  const a = alvoDe(o.local);
  const daProducao = o.local ? [] : ler(d, PRODUCAO, [sqlPedidosAceites()])[0];
  const [doAlvo, antes, cols] = ler(d, a, [sqlPedidosAceites(), sqlCartoesDosPedidos(), sqlColunas()]);
  const { pedidos, repetidos } = juntaPedidos(daProducao, doAlvo, a.nome);
  const plano = planoDaSincronizacao(pedidos, antes);
  const nomeDaColuna = (id) => { const c = cols.find((x) => x.id === id); return c ? c.nome : id; };
  const origem = o.local ? '' : ' (' + daProducao.length + ' da produção, ' + doAlvo.length + ' do dev)';
  const L = ['Sincronização dos pedidos aceites ' + ondeFica(a) + ': ' + conta(pedidos.length, 'pedido lido', 'pedidos lidos') + origem + '.'];
  if (repetidos.length) L.push('Nas duas bases (conta o da produção): ' + repetidos.join(', ') + '.');
  if (plano.aMexer.length) {
    escrever(d, a, sqlSincronizar(plano.aMexer, d.agora(), d.uuid));
    const depois = ler(d, a, [sqlCartoesDosPedidos()])[0];
    const m = mudancasDosCartoes(antes, depois);
    L.push(m.criados.length ? (m.criados.length === 1 ? 'Criei 1 cartão: ' : 'Criei ' + m.criados.length + ' cartões: ')
      + m.criados.map((c) => chaveDe(c.numero) + ' «' + c.titulo + '» (' + nomeDaColuna(c.coluna_id) + ')').join(', ') + '.' : 'Não criei nenhum cartão.');
    L.push(m.movidos.length ? (m.movidos.length === 1 ? 'Movi 1 cartão: ' : 'Movi ' + m.movidos.length + ' cartões: ')
      + m.movidos.map((x) => chaveDe(x.linha.numero) + ' ' + nomeDaColuna(x.de) + ' → ' + nomeDaColuna(x.linha.coluna_id)).join(', ') + '.' : 'Não movi nenhum cartão.');
    const parados = plano.aMexer.length - m.criados.length - m.movidos.length;
    if (parados > 0) L.push(conta(parados, 'cartão mudou', 'cartões mudaram') + ' só o estado visto (estava numa coluna que a regra não desfaz, como Produção ou Para depois).');
  } else {
    L.push('Nada a acertar: criei 0 cartões e movi 0.');
  }
  const resto = [];
  if (plano.emDia) resto.push(conta(plano.emDia, 'já em dia', 'já em dia'));
  if (plano.removidos) resto.push(conta(plano.removidos, 'com o cartão removido (fica como está)', 'com o cartão removido (ficam como estão)'));
  if (plano.recusados) resto.push(conta(plano.recusados, 'recusado (sem cartão)', 'recusados (sem cartão)'));
  if (resto.length) L.push('Os outros: ' + resto.join(', ') + '.');
  if (!o.local) L.push(...sincronizarSeguranca(d, a, nomeDaColuna));
  return L.join('\n');
}

/* A parte do sincronizar dos tickets de segurança da produção (KAN-506): lê
   os da produção (só SELECT) e os cartões do dev, e cria ou move os que
   estão por acertar. Sem tickets nem cartões, não diz nada.
   Recebe: d — as dependências; a — o alvo (o dev); nomeDaColuna — função id → nome.
   Devolve: as linhas do texto (array, talvez vazio). */
function sincronizarSeguranca(d, a, nomeDaColuna) {
  const tickets = ler(d, PRODUCAO, [sqlSegurancaDaProducao()])[0];
  const antes = ler(d, a, [sqlCartoesDaSeguranca()])[0];
  if (!tickets.length && !antes.length) return [];
  const plano = planoDaSeguranca(tickets, antes);
  const L = ['Tickets de segurança da produção: ' + conta(tickets.length, 'lido', 'lidos') + '.'];
  if (plano.aMexer.length) {
    escrever(d, a, sqlSincronizarSeguranca(plano.aMexer, d.agora(), d.uuid));
    const m = mudancasDosCartoes(antes, ler(d, a, [sqlCartoesDaSeguranca()])[0]);
    L.push(m.criados.length ? (m.criados.length === 1 ? 'Criei 1 cartão: ' : 'Criei ' + m.criados.length + ' cartões: ')
      + m.criados.map((c) => chaveDe(c.numero) + ' «' + c.titulo + '» (' + nomeDaColuna(c.coluna_id) + ')').join(', ') + '.' : 'Não criei nenhum cartão.');
    L.push(m.movidos.length ? (m.movidos.length === 1 ? 'Movi 1 cartão: ' : 'Movi ' + m.movidos.length + ' cartões: ')
      + m.movidos.map((x) => chaveDe(x.linha.numero) + ' ' + nomeDaColuna(x.de) + ' → ' + nomeDaColuna(x.linha.coluna_id)).join(', ') + '.' : 'Não movi nenhum cartão.');
  } else {
    L.push('Nada a acertar nos de segurança.');
  }
  const resto = [];
  if (plano.emDia) resto.push(conta(plano.emDia, 'já em dia', 'já em dia'));
  if (plano.removidos) resto.push(conta(plano.removidos, 'com o cartão removido (fica como está)', 'com o cartão removido (ficam como estão)'));
  if (plano.semCartao) resto.push(conta(plano.semCartao, 'sem cartão (por decidir ou recusado)', 'sem cartão (por decidir ou recusados)'));
  if (resto.length) L.push('Os outros de segurança: ' + resto.join(', ') + '.');
  return L;
}

/* ------------------------- a fila de trabalho -------------------------- */

/* A fila na forma do --json: as colunas da fila (com quantos cartões há nela,
   contados como na pílula, e paisVirtuais, as chaves dos pais virtuais que
   ela não conta, quando os há: contagemDaColuna) e os cartões por extenso, cada um com a coluna, os comentários (com
   porResponder em cada), comentariosPorResponder, bloqueadoPor, os anexos e a
   origem com o comando.
   Recebe: fila — de filaDasLinhas; a — o alvo; local — true na base isolada.
   Devolve: o objeto. */
export function filaParaJson(fila, a, local) {
  const colunas = colunasDaFila(fila.colunas)
    .map((k) => {
      // cartoes: como na pílula (sem os pais virtuais); paisVirtuais: os que ela não conta (KAN-222)
      const n = contagemDaColuna(fila, k.id);
      return Object.assign({ id: k.id, nome: k.nome, cartoes: n.tickets }, n.pais.length ? { paisVirtuais: n.pais } : {});
    });
  const cartoes = fila.cartoes.map((det) => {
    const k = Object.assign({}, det.cartao);
    delete k.removed_at;
    delete k.removed_by;
    const marcados = new Set(det.comentariosPorResponder.map((m) => m.id));
    return Object.assign(k, {
      coluna: (colunas.find((x) => x.id === k.coluna_id) || {}).nome || k.coluna_id,
      subtarefas_lista: det.subtarefas.map((s) => ({ chave: s.chave, tipo: s.tipo, titulo: s.titulo, coluna_id: s.coluna_id })),
      ligacoes: det.ligacoes,
      bloqueadoPor: det.bloqueadoPor,
      anexos: det.anexos.map((x) => Object.assign({}, x, { comando: comandoDoAnexo(k.chave, x.id, local) })),
      origem: det.origem ? Object.assign({}, det.origem, {
        script: det.origem.tipo === 'qa' ? 'scripts/kanban.mjs' : 'scripts/ticket.mjs', skill: 'ticket',
        comando: comandoDaOrigem(det.origem, local, 'comecar', k.chave),
        captura: det.origem.ticket && det.origem.ticket.imagem ? comandoDoAnexo(k.chave, 'captura', local) : null,
      }) : null,
      comentarios: det.comentarios.map((m) => Object.assign({}, m, { porResponder: marcados.has(m.id) })),
      comentariosPorResponder: det.comentariosPorResponder,
    });
  });
  return { alvo: a.nome, colunas, cartoes };
}

/* fila: o trabalho por fazer, em texto ou em JSON, numa só chamada ao
   wrangler. Sem as tabelas (o dev antes do deploy da 0028) não é um erro:
   diz-se e sai bem.
   Recebe: o — as opções lidas; d — as dependências.
   Devolve: o texto. */
function cmdFila(o, d) {
  const a = alvoDe(o.local);
  let linhas;
  try {
    linhas = ler(d, a, sqlFila());
  } catch (e) {
    if (e.tipo !== 'por-migrar') throw e;
    return o.json ? JSON.stringify({ alvo: a.nome, colunas: [], cartoes: [], porMigrar: true, aviso: e.message }, null, 2) : 'Tabelas por migrar. ' + e.message;
  }
  const fila = filaDasLinhas(linhas);
  return o.json ? JSON.stringify(filaParaJson(fila, a, o.local), null, 2) : textoDaFila(fila, o.local);
}

/* Os cartões dados, como estão, para os conferir antes de mexer: numa só
   leitura, cada um com a origem (e se ela está nesta base) e as colunas.
   Recebe: d — as dependências; a — o alvo; numeros — os N.
   Devolve: { porNumero: Map N → detalhe (detalheDoCartao, sem as listas), colunas }. */
function conferidos(d, a, numeros) {
  const [cs, cols, origens] = ler(d, a, sqlConferir(numeros));
  const colunas = cols.map(colunaDaLinha);
  const porNumero = new Map();
  cs.forEach((l) => porNumero.set(Number(l.numero), detalheDoCartao(l, { origem: origens.find((x) => Number(x.numero) === Number(l.numero)), colunas })));
  return { porNumero, colunas };
}

/* O que impede um comando do fluxo (comecar, resolver, reabrir, partir) de mexer num
   cartão: não existe, foi removido, é um subticket (trata-se o pai), vem de um pedido (trata-se pelo
   scripts/ticket.mjs, e diz-se o comando) ou de um ticket de QA que foi
   removido na app. O de um ticket de QA vivo segue (o comando leva o ticket
   com ele). A coluna confere-a cada comando.
   Recebe: det — o detalhe (ou undefined); numero — o N; a — o alvo; acao — o comando.
   Devolve: a razão (texto), ou null se se pode seguir. */
function impedimento(det, numero, a, acao) {
  const chave = chaveDe(numero);
  if (!det) return chave + ' não existe ' + ondeFica(a) + ' (confirma com a fila; é --local?)';
  const k = det.cartao;
  if (k.removed_at != null) return chave + ' foi removido a ' + quando(k.removed_at) + ' (repor é do master, no back office)';
  if (k.sub != null) {
    const pai = k.pai ? k.pai.chave : chaveDe(numeroDoPai(numero));
    return chave + ' é um subticket do ' + pai + ': trata-se o pai (node scripts/kanban.mjs ' + acao + ' ' + pai + (a.local ? ' --local' : '') + '), que o leva com ele';
  }
  const og = det.origem;
  if (!og) return null;
  if (og.tipo === 'qa') {
    return og.ticket && og.ticket.removido ? chave + ' vem do ticket de QA ' + og.id + ', que foi removido na app: não se mexe (remover e repor é do Martinho)' : null;
  }
  if (og.tipo === 'seguranca') {
    const daSeg = chave + ' vem do ticket de segurança da produção ' + og.id + ': ';
    return daSeg + (acao === 'reabrir' ? 'reabrir é do admin, no back office de produção; daqui só uma nota: ' + comandoDaOrigem(og, a.local, acao)
      : porOndeSeTrata(og, a.local, acao));
  }
  const vem = chave + ' vem do pedido ' + og.id + ': ';
  if (acao === 'reabrir') {
    return vem + 'reabrir um pedido é da equipa, no back office, ou, se estiver em resolução, ' + comandoDaOrigem(og, a.local, 'reabrir');
  }
  return vem + porOndeSeTrata(og, a.local, acao);
}

/* O UPDATE que leva o ticket de QA de um cartão para a coluna dada, na mesma
   escrita e antes do mover do cartão (worker/src/lib/kanban.js:
   ticketQaNaColuna, a regra das rotas e do qa.mjs): o status, o resolved_at
   e, com resolucao, a resolução. O gatilho kanban_qa_coluna (a 0029) faria o
   resto do status sozinho; escrever o ticket primeiro deixa a resolução e o
   resolved_at como o qa.mjs os deixava. Um cartão sem ticket de QA nesta
   base não leva nada.
   Recebe: det — o detalhe do cartão; coluna — o id; agora — ms; resolucao (opcional) — o texto.
   Devolve: as instruções (array de texto, vazio sem ticket de QA). */
export function sqlDoTicketQa(det, coluna, agora, resolucao) {
  const og = det && det.origem;
  if (!og || og.tipo !== 'qa' || !og.ticket) return [];
  const extra = resolucao == null ? undefined : { sql: ', resolution = ?', params: [String(resolucao)] };
  const p = ticketQaNaColuna(og.id, coluna, agora, extra);
  return [instrucao(p.sql, p.params)];
}

/* A resolução que fica no ticket de QA quando o cartão vai a Human Tests: a
   do qa.mjs (a nota e «Commit: <sha>» por baixo) e, havendo, o que testar.
   É o que a pílula mostra a quem testa.
   Recebe: nota; commit (opcional); testar (opcional).
   Devolve: o texto. */
export function resolucaoDoTicketQa(nota, commit, testar) {
  return notaDaResolucao(nota, commit) + (testar ? '\n\nO que testar: ' + testar : '');
}

/* Recusa um comando do fluxo sem mexer em nada, com as razões todas.
   Recebe: razoes — as razões (array de texto, não vazio); varios — true no comecar com mais de um cartão.
   Devolve: nada; lança sempre ErroKanban. */
function recusaSemMexer(razoes, varios) {
  if (razoes.length === 1 && !varios) throw new ErroKanban(razoes[0] + '. Não mexi no cartão.');
  throw new ErroKanban('Não mexi em nenhum cartão:\n' + razoes.map((r) => '  - ' + r + '.').join('\n'));
}

/* comecar: leva os cartões dados ao topo de Auto Tests, logo que se pega
   neles. Confere-os todos antes de escrever: um que não existe, foi removido,
   vem de um pedido (o comando certo) ou de um ticket de QA removido, ou está
   em Human Tests ou numa coluna de fim (reabre-se primeiro) faz recusar tudo.
   Um que já estava em Auto Tests fica e diz-se. Os outros vão numa só
   escrita (o ticket de QA de cada um antes do cartão: sqlDoTicketQa), e
   confirma-se que ficaram.
   Recebe: o — as opções lidas (o.numeros); d — as dependências.
   Devolve: o texto com o que ficou em cada um. */
function cmdComecar(o, d) {
  const a = alvoDe(o.local);
  const { porNumero, colunas } = conferidos(d, a, o.numeros);
  const destino = colunaPorTexto(colunas, AUTO_TESTS);
  const nome = (id) => (colunas.find((k) => k.id === id) || { nome: id }).nome;
  const razoes = [];
  o.numeros.forEach((n) => {
    const det = porNumero.get(n);
    const r = impedimento(det, n, a, 'comecar');
    if (r) { razoes.push(r); return; }
    const c = det.cartao.coluna_id;
    if (c === HUMAN_TESTS || colunas.some((k) => k.id === c && k.fim)) {
      razoes.push(det.cartao.chave + ' está em «' + nome(c) + '»: reabre-o primeiro (node scripts/kanban.mjs reabrir ' + det.cartao.chave + (o.local ? ' --local' : '') + ')');
    }
  });
  if (razoes.length) recusaSemMexer(razoes, o.numeros.length > 1);
  const aMexer = o.numeros.map((n) => porNumero.get(n)).filter((det) => det.cartao.coluna_id !== destino.id);
  const mexer = aMexer.map((det) => det.cartao);
  const agora = d.agora();
  // ao contrário, para o primeiro dado ficar no topo; o ticket de QA antes do seu cartão
  escrever(d, a, aMexer.slice().reverse().reduce((sql, det, i) => sql.concat(sqlDoTicketQa(det, destino.id, agora + i),
    sqlMover(det.cartao, destino, agora + i, CLAUDE, 'kanban.comecar')), []));
  if (mexer.length) {
    const ficaram = ler(d, a, [instrucao('SELECT numero, coluna_id FROM kanban_cartoes WHERE numero IN (' + mexer.map(() => '?').join(', ') + ')', mexer.map((k) => k.numero))])[0];
    const falhou = mexer.filter((k) => !ficaram.some((l) => Number(l.numero) === k.numero && l.coluna_id === destino.id));
    if (falhou.length) throw new ErroKanban('Não ficaram em «' + destino.nome + '»: ' + falhou.map((k) => k.chave).join(', ') + ' (vê a fila).');
  }
  return o.numeros.map((n) => {
    const det = porNumero.get(n), k = det.cartao;
    return k.coluna_id === destino.id ? k.chave + ' já estava em «' + destino.nome + '».'
      : k.chave + ': «' + nome(k.coluna_id) + '» → «' + destino.nome + '» (no topo) ' + ondeFica(a) + '.' + comOTicket(det);
  }).join('\n');
}

/* O fim da frase de um comando que levou o ticket de QA com o cartão.
   Recebe: det — o detalhe do cartão.
   Devolve: ' O ticket de QA <id> foi com ele.', ou '' sem ticket de QA nesta base. */
function comOTicket(det) {
  const og = det && det.origem;
  return og && og.tipo === 'qa' && og.ticket ? ' O ticket de QA ' + og.id + ' foi com ele.' : '';
}

/* resolver: leva um cartão que não vem de um pedido, de A fazer ou de Auto
   Tests, a Human Tests: confere o cartão, depois (com --commit, fora da base
   isolada) que o commit está publicado no dev (ticket.mjs:publicadoDev: no
   origin/dev e com o CI verde), e só então escreve, numa transação, o ticket
   de QA com a resolução (resolucaoDoTicketQa), as --foto (escreverComFotos:
   tudo ou nada), a nota (com o commit) e o que
   testar como comentários do Claude e o mover; confirma no fim.
   Os subtickets (KAN-162): com dois ou mais --teste, cria um subticket por
   teste em Human Tests (sqlCriarSubtickets), por baixo do pai, e o «O que
   testar» do pai (e a resolução do ticket de QA) diz quais são; os
   subtickets que ainda não tinham sido aceites (em A fazer, Auto Tests,
   Human Tests ou Para depois) saem, trocados pelos novos, e os aceites (Staging, Adiado,
   Produção) ficam. Sem --teste, os que voltaram a A fazer ou a Auto Tests
   (comentados) vão de novo a Human Tests com o pai; com os subtickets todos
   já decididos (aceites, adiados ou para depois), o pai vai para a coluna
   que eles mandam (lib/kanban.js:colunaDoPai), não a Human Tests, e diz-se.
   Recebe: o — as opções lidas; d — as dependências.
   Devolve: o texto com de onde para onde e o que ficou. */
function cmdResolver(o, d) {
  const a = alvoDe(o.local);
  const { porNumero, colunas } = conferidos(d, a, [o.numero]);
  const det = porNumero.get(o.numero);
  const r = impedimento(det, o.numero, a, 'resolver');
  if (r) recusaSemMexer([r], false);
  const k = det.cartao;
  const nome = (id) => (colunas.find((x) => x.id === id) || { nome: id }).nome;
  if (!FILA.includes(k.coluna_id)) {
    recusaSemMexer([k.chave + ' está em «' + nome(k.coluna_id) + '»: o resolver só leva a Human Tests um cartão de A fazer ou de Auto Tests'
      + (k.coluna_id === HUMAN_TESTS ? ' (este já lá está' + (o.testes.length ? '; para o partir em subtickets: node scripts/kanban.mjs partir ' + k.chave + ' --teste …' : '') + ')'
        : ' (se voltou ao trabalho, reabre-o primeiro: node scripts/kanban.mjs reabrir ' + k.chave + (o.local ? ' --local' : '') + ')')], false);
  }
  const destino = colunaPorTexto(colunas, HUMAN_TESTS);
  if (o.commit && !o.local) {
    const p = d.publicadoDev(o.commit);
    if (!p || !p.publicado) {
      throw new ErroKanban('O commit ' + o.commit + ' ainda não está publicado no dev, e não mexi no ' + k.chave + '. POR PUBLICAR: ' + ((p && p.razao) || 'sem razão'));
    }
  }
  const filhos = ler(d, a, [sqlSubtickets(k.id)])[0];
  const vivos = filhos.filter((f) => f.removed_at == null);
  const fotos = fotosPorEntrar(d, a, k, o.fotos, null);
  const agora = d.agora();
  let testar = o.testar, filhosSql = [], criados = [], trocados = [], repostos = [];
  if (o.testes.length) {
    const x0 = filhos.reduce((m, f) => Math.max(m, Number(f.sub) || 0), 0) + 1;
    if (x0 + o.testes.length - 1 > SUB_BASE - 1) throw new ErroKanban('O ' + k.chave + ' já não leva mais subtickets (até ' + (SUB_BASE - 1) + ').');
    trocados = vivos.filter((f) => FILA.includes(f.coluna_id) || f.coluna_id === HUMAN_TESTS || f.coluna_id === PARA_DEPOIS);
    criados = o.testes.map((t, i) => ({ chave: chaveDe(numeroDoSubticket(k.numero, x0 + i)), titulo: t.titulo }));
    filhosSql = trocados.flatMap((f) => sqlRemoverSubticket(f, agora))
      .concat(sqlCriarSubtickets(k, o.testes, x0, destino, agora, o.testes.map(() => d.uuid())));
    testar = testarDosSubtickets(criados);
  } else {
    repostos = vivos.filter((f) => FILA.includes(f.coluna_id));
    filhosSql = repostos.flatMap((f) => sqlMover({ id: f.id, chave: chaveDe(f.numero), coluna_id: f.coluna_id }, destino, agora, CLAUDE, 'kanban.resolver'));
  }
  // o pai virtual vai para onde os subtickets mandam depois disto (lib/kanban.js:colunaDoPai): Human
  // Tests quando algum vai a testar; com todos já decididos (KAN-171: aceites a partir de A fazer, e o
  // pai preso lá), a coluna do resultado, e diz-se
  const resultado = !o.testes.length && vivos.length
    ? colunaDoPai(vivos.map((f) => (FILA.includes(f.coluna_id) ? destino.id : f.coluna_id))) : destino.id;
  const paraOPai = colunas.find((x) => x.id === resultado) || destino;
  // o que não se conseguiu testar, num bloco só dele, para não entrar no último passo (lib/kanban.js:passosDoTexto)
  if (o.porTestar && testar) testar += '\n\n' + o.porTestar;
  const textoDaNota = o.nota + (o.porTestar && !testar ? '\n\n' + o.porTestar : '');
  const nota = notaDoResolver(textoDaNota, o.commit);
  const uuids = [d.uuid(), testar ? d.uuid() : null];
  escreverComFotos(d, a, k.chave, fotos.novas, sqlDoTicketQa(det, paraOPai.id, agora, resolucaoDoTicketQa(textoDaNota, o.commit, testar))
    .concat(filhosSql, sqlAnexarFotos(k, fotos.novas, agora + 1, null), sqlResolver(k, paraOPai, nota, testar, agora + 1, uuids)));
  const [ficou, coms, depois, imagens] = ler(d, a, [
    instrucao('SELECT coluna_id FROM kanban_cartoes WHERE numero = ?', [o.numero]),
    instrucao('SELECT id FROM kanban_comentarios WHERE id IN (?, ?)', [uuids[0], uuids[1] || uuids[0]]),
    sqlSubtickets(k.id),
  ].concat(fotos.novas.length ? [sqlAnexosPorId(fotos.novas)] : []));
  const novosVivos = depois.filter((f) => f.removed_at == null);
  const faltam = criados.filter((c) => !novosVivos.some((f) => chaveDe(f.numero) === c.chave && f.coluna_id === destino.id))
    .concat(repostos.filter((f) => !novosVivos.some((x) => x.id === f.id && x.coluna_id === destino.id)).map((f) => ({ chave: chaveDe(f.numero) })));
  if (!ficou[0] || ficou[0].coluna_id !== paraOPai.id || coms.length !== (testar ? 2 : 1) || faltam.length || (fotos.novas.length && imagens.length !== fotos.novas.length)) {
    throw new ErroKanban('O ' + k.chave + ' não ficou como devia (em «' + paraOPai.nome + '», com ' + (testar ? 'os dois comentários' : 'a nota')
      + (faltam.length ? ', e os subtickets ' + faltam.map((c) => c.chave).join(', ') : '') + (fotos.novas.length ? ', e as imagens' : '') + '): vê-o com o ver.');
  }
  if (paraOPai.id !== destino.id) {
    return k.chave + ': «' + nome(k.coluna_id) + '» → «' + paraOPai.nome + '» (no topo) ' + ondeFica(a) + ', com a nota'
      + (o.commit ? ' (commit ' + o.commit.slice(0, 7) + ')' : ' (sem commit)') + (testar ? ' e o que testar, como comentários do Claude.' : ', como comentário do Claude.')
      + (comOTicket(det) ? comOTicket(det).replace(/\.$/, ', com a resolução.') : '')
      + comAsImagens(fotos)
      + '\nNão foi a «' + destino.nome + '»: os subtickets já estão todos decididos ('
      + vivos.map((f) => chaveDe(f.numero) + ' em «' + nome(f.coluna_id) + '»').join(', ') + '), e o pai fica onde eles mandam.';
  }
  return k.chave + ': «' + nome(k.coluna_id) + '» → «' + destino.nome + '» (no topo) ' + ondeFica(a) + ', com a nota'
    + (o.commit ? ' (commit ' + o.commit.slice(0, 7) + ')' : ' (sem commit)') + (testar ? ' e o que testar, como comentários do Claude.' : ', como comentário do Claude.')
    + (comOTicket(det) ? comOTicket(det).replace(/\.$/, ', com a resolução.') : '')
    + comAsImagens(fotos)
    + (criados.length ? '\nSubtickets em «' + destino.nome + '»: ' + criados.map((c) => c.chave + ' «' + c.titulo + '»').join(', ') + '.' : '')
    + (trocados.length ? '\nSaíram (trocados pelos novos): ' + trocados.map((f) => chaveDe(f.numero)).join(', ') + '.' : '')
    + (repostos.length ? '\nDe volta a «' + destino.nome + '» com o pai: ' + repostos.map((f) => chaveDe(f.numero)).join(', ') + '.' : '');
}

/* reabrir: devolve um cartão que não vem de um pedido ao topo de A fazer,
   de qualquer coluna (o ticket de QA vai com ele e guarda a resolução); um
   que já está em A fazer fica, sem se escrever nada. Os subtickets dele que
   ainda estavam à espera em Human Tests voltam com ele a A fazer (o
   resolver trá-los de volta); os aceites ficam.
   Recebe: o — as opções lidas; d — as dependências.
   Devolve: o texto com de onde para onde. */
function cmdReabrir(o, d) {
  const a = alvoDe(o.local);
  const { porNumero, colunas } = conferidos(d, a, [o.numero]);
  const det = porNumero.get(o.numero);
  const r = impedimento(det, o.numero, a, 'reabrir');
  if (r) recusaSemMexer([r], false);
  const k = det.cartao;
  const destino = colunaPorTexto(colunas, A_FAZER);
  if (k.coluna_id === destino.id) return k.chave + ' já está em «' + destino.nome + '» ' + ondeFica(a) + ': não mexi.';
  const daqui = (colunas.find((x) => x.id === k.coluna_id) || { nome: k.coluna_id }).nome;
  const agora = d.agora();
  const voltam = ler(d, a, [sqlSubtickets(k.id)])[0].filter((f) => f.removed_at == null && f.coluna_id === HUMAN_TESTS);
  escrever(d, a, sqlDoTicketQa(det, destino.id, agora).concat(
    voltam.flatMap((f) => sqlMover({ id: f.id, chave: chaveDe(f.numero), coluna_id: f.coluna_id }, destino, agora, CLAUDE, 'kanban.reabrir')),
    sqlMover(k, destino, agora + 1, CLAUDE, 'kanban.reabrir')));
  const ficou = ler(d, a, [instrucao('SELECT coluna_id FROM kanban_cartoes WHERE numero = ?', [o.numero])])[0][0];
  if (!ficou || ficou.coluna_id !== destino.id) throw new ErroKanban('O ' + k.chave + ' não ficou em «' + destino.nome + '»: vê-o com o ver.');
  return k.chave + ' reaberto: «' + daqui + '» → «' + destino.nome + '» (no topo) ' + ondeFica(a) + '.'
    + (comOTicket(det) ? comOTicket(det).replace(/\.$/, ' (a resolução fica à vista, como «Resolução anterior»).') : '')
    + (voltam.length ? ' Voltaram com ele: ' + voltam.map((f) => chaveDe(f.numero)).join(', ') + '.' : '');
}

/* A resolução de um ticket de QA com o «O que testar» trocado pelo dos
   subtickets (o partir): o bloco que começa em «O que testar:» sai e entra o
   novo; sem ele, junta-se no fim.
   Recebe: resolucao — a que o ticket tem (ou nada); testar — o texto novo
   (testarDosSubtickets).
   Devolve: o texto. */
export function resolucaoPartida(resolucao, testar) {
  const r = String(resolucao == null ? '' : resolucao).replace(/(?:^|\n\n)O que testar:[\s\S]*$/, '').trim();
  return (r ? r + '\n\n' : '') + 'O que testar: ' + testar;
}

/* partir: parte o «O que testar» de um cartão que já está em Human Tests em
   subtickets, um por --teste (dois ou mais), para os cartões resolvidos
   antes dos subtickets (KAN-162: «Aplica aos tickets em aberto»). O cartão
   fica em Human Tests; os subtickets nascem por baixo dele, com o comentário
   do Claude no pai a dizer quais são e, num cartão de QA, a resolução do
   ticket com o «O que testar» trocado (resolucaoPartida). Recusa sem mexer
   num cartão fora de Human Tests ou que já tem subtickets vivos (para os
   redefinir, reabre-se e resolve-se de novo com --teste).
   Recebe: o — as opções lidas (o.testes); d — as dependências.
   Devolve: o texto com os subtickets criados. */
function cmdPartir(o, d) {
  const a = alvoDe(o.local);
  const { porNumero, colunas } = conferidos(d, a, [o.numero]);
  const det = porNumero.get(o.numero);
  const r = impedimento(det, o.numero, a, 'partir');
  if (r) recusaSemMexer([r], false);
  const k = det.cartao;
  const destino = colunaPorTexto(colunas, HUMAN_TESTS);
  if (k.coluna_id !== destino.id) {
    const daqui = (colunas.find((x) => x.id === k.coluna_id) || { nome: k.coluna_id }).nome;
    recusaSemMexer([k.chave + ' está em «' + daqui + '»: o partir é para um cartão em «' + destino.nome + '» (num de A fazer ou Auto Tests, o resolver com --teste já os cria)'], false);
  }
  const filhos = ler(d, a, [sqlSubtickets(k.id)])[0];
  const vivos = filhos.filter((f) => f.removed_at == null);
  if (vivos.length) {
    recusaSemMexer([k.chave + ' já tem subtickets (' + vivos.map((f) => chaveDe(f.numero)).join(', ') + '): para os redefinir, reabre-o e resolve-o de novo com --teste'], false);
  }
  const x0 = filhos.reduce((m, f) => Math.max(m, Number(f.sub) || 0), 0) + 1;
  if (x0 + o.testes.length - 1 > SUB_BASE - 1) throw new ErroKanban('O ' + k.chave + ' já não leva mais subtickets (até ' + (SUB_BASE - 1) + ').');
  const criados = o.testes.map((t, i) => ({ chave: chaveDe(numeroDoSubticket(k.numero, x0 + i)), titulo: t.titulo }));
  const testar = testarDosSubtickets(criados);
  const agora = d.agora();
  const uuid = d.uuid();
  const og = det.origem;
  const doTicket = og && og.tipo === 'qa' && og.ticket && !og.ticket.removido
    ? [instrucao('UPDATE qa_tickets SET resolution = ?, updated_at = ? WHERE id = ? AND removed_at IS NULL', [resolucaoPartida(og.ticket.resolution, testar), agora, og.id])] : [];
  escrever(d, a, doTicket.concat(
    sqlCriarSubtickets(k, o.testes, x0, destino, agora, o.testes.map(() => d.uuid())),
    sqlComentar(k, 'Parti o que testar em subtickets.' + (o.aviso ? '\n\n' + o.aviso : '') + '\n\nO que testar: ' + testar, agora + 1, uuid),
    // o pai sobe ao topo, por cima dos subtickets
    [instrucao('UPDATE kanban_cartoes SET posicao = (SELECT COALESCE(MIN(x.posicao), 1024) - 1024 FROM kanban_cartoes x WHERE x.coluna_id = ? AND x.removed_at IS NULL AND x.id <> ?) WHERE id = ?',
      [destino.id, k.id, k.id]),
    sqlAuditoria('kanban.partir', k.chave, criados.map((c) => c.chave).join(', '), agora + 1)]));
  const depois = ler(d, a, [sqlSubtickets(k.id)])[0].filter((f) => f.removed_at == null && f.coluna_id === destino.id);
  const faltam = criados.filter((c) => !depois.some((f) => chaveDe(f.numero) === c.chave));
  if (faltam.length) throw new ErroKanban('Os subtickets ' + faltam.map((c) => c.chave).join(', ') + ' não ficaram em «' + destino.nome + '»: vê o ' + k.chave + ' com o ver.');
  return k.chave + ' partido em ' + criados.length + ' subtickets em «' + destino.nome + '» ' + ondeFica(a) + ': ' + criados.map((c) => c.chave + ' «' + c.titulo + '»').join(', ') + '.'
    + (doTicket.length ? ' A resolução do ticket de QA ' + og.id + ' diz agora quais são.' : '');
}

/* anexo: descarrega os anexos de um cartão (todos, ou o dado) do R2 do alvo
   para os.tmpdir()/rendorium-kanban (ou --para), cada um com a extensão do
   tipo verdadeiro, lido dos bytes como as rotas o leem
   (worker/src/lib/imagens.js:tipoDoFicheiro: .png, .pdf, .docx, .txt…; .bin
   se não for nenhum), e diz os caminhos; num cartão de QA, também a captura
   do ticket (o id ID_DA_CAPTURA, a chave qa/<id> de rotas/qa.js). Confere as
   chaves todas antes de descarregar alguma: só as do espaço kanban/ das
   rotas e, na captura, a do qa/.
   Recebe: o — as opções lidas; d — as dependências.
   Devolve: o texto com os caminhos; lança ErroKanban se algum falhar (com os que ficaram). */
function cmdAnexo(o, d) {
  const a = alvoDe(o.local);
  const chave = chaveDe(o.numero);
  const [cs, doCartao, capturas] = ler(d, a, sqlAnexos(o.numero));
  if (!cs[0]) throw new ErroKanban('Não há nenhum cartão ' + chave + ' ' + ondeFica(a) + ' (confirma com a fila; é --local?).');
  // a captura do ticket de QA entra como mais um anexo, com o id «captura», no espaço qa/ das rotas
  const anexos = doCartao.concat((capturas || []).slice(0, 1).map((q) => ({ id: ID_DA_CAPTURA, chave: q.image_key, nome: 'captura do ticket de QA ' + q.id, captura: true })));
  if (!anexos.length) throw new ErroKanban('O ' + chave + ' não tem anexos ' + ondeFica(a) + '.');
  const escolhidos = o.anexo ? anexos.filter((x) => x.id === o.anexo) : anexos;
  if (!escolhidos.length) throw new ErroKanban('O ' + chave + ' não tem o anexo ' + o.anexo + '. Os dele: ' + anexos.map((x) => x.id + ' («' + x.nome + '»)').join(', ') + '.');
  const estranhos = escolhidos.filter((x) => !(x.captura ? /^qa\/[A-Za-z0-9_-]+$/ : /^kanban\/[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+$/).test(String(x.chave)));
  if (estranhos.length) throw new ErroKanban('A chave do R2 de ' + estranhos.map((x) => x.id + ' («' + x.chave + '»)').join(', ') + ' não é do espaço kanban/: não descarrego nada.');
  const pasta = path.resolve(o.para || PASTA_TEMP);
  mkdirSync(pasta, { recursive: true });
  const bons = [], maus = [];
  escolhidos.forEach((x) => {
    const temp = path.join(pasta, chave + '-' + x.id + '.descarregar');
    rmSync(temp, { force: true });
    const r = d.descarregar(a, x.chave, temp);
    // o wrangler deixa um ficheiro vazio quando falha
    const bytes = existsSync(temp) ? readFileSync(temp) : null;
    if (r.status !== 0 || !bytes || !bytes.length) {
      rmSync(temp, { force: true });
      const t = String(r.stdout || '') + '\n' + String(r.stderr || '');
      maus.push(x.id + ' («' + x.nome + '»): ' + (r.status === 0 ? 'veio vazio do R2'
        : /specified key does not exist|NoSuchKey|object not found/i.test(t) ? 'não está no R2 (a base diz que existe, mas o objeto não está lá)' : erroDoWrangler(t).mensagem));
      return;
    }
    const tipo = tipoDoFicheiro(bytes, x.nome), ext = tipo ? TIPOS_DOS_ANEXOS[tipo].ext[0] : null;
    const final = path.join(pasta, chave + '-' + x.id + '.' + (ext || 'bin'));
    rmSync(final, { force: true });
    renameSync(temp, final);
    bons.push('  ' + final + ' (' + (ext || 'tipo desconhecido: os bytes não são de nenhum dos tipos dos anexos') + ', ' + Math.max(1, Math.round(bytes.length / 1024)) + ' KB) — «' + x.nome + '»');
  });
  const texto = (bons.length ? conta(bons.length, 'anexo', 'anexos') + ' do ' + chave + ' ' + ondeFica(a) + ':\n' + bons.join('\n') : '');
  if (maus.length) throw new ErroKanban((texto ? texto + '\n' : '') + 'Não consegui descarregar ' + conta(maus.length, 'anexo', 'anexos') + ' do ' + chave + ':\n' + maus.map((m) => '  - ' + m).join('\n'));
  return texto;
}

/* Corre a linha de comandos e devolve o código de saída; os erros conhecidos
   saem numa linha clara no stderr, sem pilha. Tudo o que escreve passa pelo
   taparSaida (os contactos no texto livre, KAN-596).
   Recebe: argv — os argumentos depois do script; deps (opcional) — as
   dependências a trocar ({ ler, escrever, agora, uuid, lerFicheiro,
   publicadoDev, descarregar, lerBytes, enviar, apagar, versaoEm }), para os testes; saida (opcional) — { out,
   err }, onde escrever (o stdout e o stderr por omissão).
   Devolve: o código de saída (0 bem, 1 falhou, 2 argumentos). */
export function principal(argv, deps, saida) {
  const para = (onde) => (t) => onde(taparSaida(t));
  const out = para((saida && saida.out) || ((t) => process.stdout.write(t)));
  const err = para((saida && saida.err) || ((t) => process.stderr.write(t)));
  try {
    const d = dependencias(deps);
    const o = comFotos(comPontosCegos(comProvas(lerArgumentos(argv), d), d), d);
    const fazer = {
      listar: cmdListar, ver: cmdVer, criar: cmdCriar, editar: cmdEditar, mover: cmdMover, comentar: cmdComentar,
      ligar: cmdLigar, 'importar-jira': cmdImportarJira, sincronizar: cmdSincronizar,
      fila: cmdFila, anexo: cmdAnexo, comecar: cmdComecar, resolver: cmdResolver, reabrir: cmdReabrir, partir: cmdPartir,
    }[o.comando];
    out(fazer(o, d) + '\n');
    return 0;
  } catch (e) {
    if (e instanceof ErroKanban || e instanceof ErroTicket) {
      err('kanban: ' + e.message + '\n');
      return e.codigo || 1;
    }
    err('kanban: falha inesperada: ' + (e && e.stack || e) + '\n');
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
