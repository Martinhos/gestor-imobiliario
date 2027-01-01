// Tickets de QA do ambiente de desenvolvimento: quem testa a app escreve-os
// no próprio ecrã (web/cloud/qa.js) e o Claude lê-os com scripts/qa.mjs.
// Em produção (sem env.ENV_NAME) nenhuma destas rotas existe.
//
// Vivem na tabela qa_tickets (migrations/0023_qa_tickets.sql), à parte dos
// pedidos de ajuda: não são suporte, não vão ao Discord. Todas as contas do
// dev veem e mexem em todos os tickets (a decisão do Martinho, 2026-10-28) —
// o user_id é só quem o escreveu. A captura de ecrã vive no R2 em qa/<id>.
// Cada ticket tem o seu cartão no kanban da equipa (rotas/kanban.js) e está
// sempre na coluna dele: status é o id da coluna (a-fazer, auto-tests,
// human-tests, concluido, para-depois…). Mover o ticket aqui move o cartão;
// mover o cartão no kanban move o ticket (o gatilho da migração 0029).
//
// A pílula é uma vista do kanban (pedido do Martinho, 2026-11-12, KAN-115) e
// chama-se «Tickets» desde 2026-11-24 (KAN-155: «Não é só para QA, é para
// todos os tickets»): o GET lista todos os cartões que não estão em Produção,
// de todos os tipos, com o ticket junto nos de QA, e as ações valem para
// todos. Um item com ticket usa o id do ticket; um cartão sem ticket usa a
// chave (KAN-N), que estas rotas também aceitam (cartaoDaPilula). Os cartões
// dos pedidos das pessoas vêm só com a chave e o título, e as rotas não lhes
// chegam: o texto da pessoa nunca sai daqui (DE_PEDIDO). Remover e repor
// andam aos pares: o ticket e o cartão saem e voltam juntos
// (lib/kanban.js:cartaoSaiComOTicket).
//
// Os anexos (KAN-165: «Devo poder anexar imagens ou documentos aos tickets
// no pill. Responder a tickets com imagens ou ficheiros.») são os anexos do
// cartão no kanban (kanban_anexos), com a mesma porta do kanban
// (rotas/kanban.js:ficheiroDoPedido: os tipos lidos dos bytes, até 10 MB) e
// a mesma resposta (rotas/kanban.js:respostaDoAnexo: caixa de areia,
// nosniff, os documentos em attachment); o de uma resposta leva o id do
// comentário (comentario_id, migrations/0034_anexos_dos_comentarios.sql).
import { json, err, body, badId, now, CSP_ANEXO } from '../lib/http.js';
import { rateLimit } from '../lib/limites.js';
import { registarErro } from '../lib/relatos.js';
import { lerAte, tipoDaImagem, TIPOS_DOS_ANEXOS } from '../lib/imagens.js';

// as duas vivem em lib/imagens.js (o kanban também as usa); ficam exportadas daqui para quem já as lia cá
export { lerAte, tipoDaImagem };
import {
  cartaoDoTicketQa, ticketQaNaColuna, eIdDeColuna, passosDoComentarioQa, colunaDoComentarioQa, passosDoComentario, colunaDepoisDoComentario, passosDoComentarioNoPai,
  cartaoSaiComOTicket, cartaoVoltaComOTicket, passosDoCartaoNaColuna, chaveDe, numeroDaChave, passosDoPaiSegue, QA_NOVO, QA_RESOLVIDO, KAN_PRODUCAO,
  KAN_PARA_DEPOIS, IDAS_DE_QUEM_TESTA, passosDeQuemTesta, sqlVeioDe, sqlEPaiVirtual, PAI_VIRTUAL, TETO_ANEXOS_CARTAO,
} from '../lib/kanban.js';
// o teto vive em lib/kanban.js (o scripts/kanban.mjs também o cumpre); sai daqui para quem já o lia cá
export { TETO_ANEXOS_CARTAO };

// A chave de um cartão nas rotas da pílula: KAN-N, ou KAN-N-X num subticket (KAN-162), sempre com o
// prefixo (um id de ticket nunca tem esta forma).
const CHAVE_DO_CARTAO = /^KAN-[1-9]\d{0,8}(?:-[1-9]\d{0,2})?$/i;

/* O cartão k é de um pedido de uma pessoa (o texto que ela escreveu na
   Ajuda): o que a sincronização criou, com a origem 'pedido'. Só a origem
   decide, como no scripts/kanban.mjs: a etiqueta suporte é uma área como as
   outras, e um cartão do Claude ou da equipa com ela abre inteiro na pílula
   (KAN-238). A condição em SQL, sobre o cartão com o nome k. */
const DE_PEDIDO = "(COALESCE(k.origem_tipo, '') = 'pedido')";

// As gravidades que um ticket pode ter; qualquer outra coisa fica sem nenhuma.
const GRAVIDADES = ['bloqueia', 'incomoda', 'detalhe'];
// A descrição, depois de aparada, tem de 1 a MAX_TEXTO caracteres.
const MAX_TEXTO = 4000;
// O contexto guarda-se em JSON até 16 KB (em bytes de UTF-8).
const MAX_CONTEXTO = 16 * 1024;
// A captura de ecrã até 3 MB — o cliente já a encolhe antes de subir.
const MAX_IMAGEM = 3 * 1024 * 1024;
// Quantos cartões de cada coluna um GET devolve, no máximo. O teto é por
// coluna, e não da lista toda (KAN-539): com um só, uma coluna cheia tirava o
// lugar às outras (as auditorias de 2026-12-10 puseram 246 em A fazer, e os
// 200 lugares iam todos para ela). Os que passam dele contam-se no deFora da
// coluna, para a pílula dizer que há mais.
const TETO_COLUNA = 300;
// Quanto tempo um ticket removido espera pelo Anular antes de se apagar de vez.
const GUARDA_REMOVIDO = 24 * 3600 * 1000;
// Quantos removidos se apagam de cada passagem (o resto fica para a seguinte).
const LOTE_LIMPEZA = 50;
// Tickets novos por pessoa e por hora.
const TETO_HORA = 30;
// Comentários por pessoa e por hora (uma conversa sobre um ticket pede mais do que os tickets novos).
const TETO_COMENTARIOS_HORA = 60;
// Os comentários que a leitura de um ticket traz, no máximo (os mais antigos primeiro).
const TETO_COMENTARIOS = 500;
// Anexos novos por pessoa e por hora (cada ficheiro conta um).
const TETO_ANEXOS_HORA = 60;
// Quantos ficheiros um ticket novo ou uma resposta levam de uma vez (o cliente
// não deixa escolher mais; o comentário só de anexos diz quantos).
export const TETO_ANEXOS_ENVIO = 10;
// O id de um comentário no cabeçalho X-Comentario (o uuid que o POST dos comentários devolve).
const ID_DO_COMENTARIO = /^[A-Za-z0-9-]{1,64}$/;

// Os tipos de imagem aceites, cada um com a assinatura dos primeiros bytes.
const TIPOS_IMAGEM = ['image/png', 'image/jpeg', 'image/webp'];

/* A resposta ao ticket que não existe, que foi removido ou cujo id nem tem
   forma de id — os três respondem igual.
   Recebe: nada.
   Devolve: a Response 404 «Ticket não encontrado.». */
function naoExiste() {
  return err(404, 'Ticket não encontrado.');
}

/* A recusa a um pai virtual (lib/kanban.js:PAI_VIRTUAL, a decisão do
   Martinho, 2026-11-28): o «Para depois», o «Voltar», o «Mover», o
   «Reabrir» e o «Aceitar» de um cartão com subtickets vivos — a coluna dele
   é o resultado dos filhos, e decide-se em cada um.
   Recebe: numero — o do pai (o N).
   Devolve: a Response 409 com a frase. */
function recusaDoPaiVirtual(numero) {
  return err(409, PAI_VIRTUAL + ': o ' + chaveDe(numero) + ' é o resultado deles e segue-os.');
}

/* O cartão vivo de um ticket de QA quando é um pai virtual (tem subtickets
   vivos). Como o resto do kanban, nunca deita abaixo a rota do ticket: sem
   as tabelas do kanban (ou com uma falha), é como se não fosse.
   Recebe: env; id — o id do ticket.
   Devolve: promessa de {numero}, ou de null. */
async function paiVirtualDoTicket(env, id) {
  try {
    return await env.DB.prepare("SELECT k.numero FROM kanban_cartoes k WHERE k.origem_tipo = 'qa' AND k.origem_id = ? AND k.removed_at IS NULL AND " +
      sqlEPaiVirtual('k') + ' LIMIT 1').bind(id).first();
  } catch (e) {
    return null;
  }
}

/* Rotas dos tickets de QA (/api/qa…), só fora de produção. Sem
   env.ENV_NAME respondem 404 antes de lerem o corpo, como se não existissem.
   POST /api/qa cria; GET /api/qa lista; DELETE /api/qa/:id remove (brando,
   para o Anular); POST …/repor desfaz a remoção; POST …/reabrir volta a pôr
   o ticket em A fazer; POST …/mover {coluna} passa-o a outra coluna do
   kanban; POST …/para-depois e …/voltar são as idas de quem testa entre
   Human Tests e Para depois (moverQuemTesta, KAN-171); PUT e GET …/imagem gravam e servem a captura; POST …/comentarios
   {texto, anexos?} comenta (e devolve o ticket a A fazer), GET
   …/comentarios lê os comentários do ticket, com os anexos, e DELETE
   …/comentarios/:comentario remove um comentário de quem o escreveu
   (removerComentario, KAN-221); POST …/pedir-mais {titulo, descricao?} cria
   o cartão novo de um «Aceitar e pedir mais», ligado ao aceite (pedirMais,
   KAN-493); PUT …/anexos
   anexa um ficheiro ao cartão do ticket (ou ao comentário do cabeçalho
   X-Comentario) e GET …/anexos/:anexo serve-o (rotasDosAnexos).
   O :id é o de um ticket ou a chave de um cartão (KAN-N): a de um
   cartão com o ticket vivo vale o mesmo que o id dele; a de um cartão sem
   ticket vai às rotasDoCartao; a de um cartão de um pedido é 404.
   Num pai virtual (um cartão com subtickets vivos, com ou sem ticket), o
   reabrir, o mover e as idas de quem testa respondem 409 com a frase de
   lib/kanban.js:PAI_VIRTUAL (recusaDoPaiVirtual): decide-se em cada subticket.
   O back office do dev chega aqui pelo rotasQaDaEquipa, com a sessão de
   equipa no lugar da conta.
   Recebe: c — o contexto do pedido montado pelo handleApi (env, request,
   ctx, path, method, seg e o utilizador em c.me), ou o do rotasQaDaEquipa
   (com c.autor já feito e sem c.me).
   Devolve: a Response da rota que casar com o pedido, ou nada (undefined)
   para o encaminhador tentar a seguinte. */
export async function rotasQa(c) {
  const { env, request, method, seg, me } = c;
  if (seg[1] !== 'qa') return;
  if (!env.ENV_NAME) return err(404, 'Rota desconhecida.');

  if (seg.length === 2) {
    if (method === 'POST') return criarTicket(env, request, c.autor || (await autorDaConta(env, me)));
    if (method === 'GET') return listarTickets(env);
    return err(404, 'Rota desconhecida.');
  }

  let id = seg[2];
  // só o GET de um anexo e o DELETE de um comentário têm cinco pedaços
  // (/api/qa/:id/anexos/:anexo, /api/qa/:id/comentarios/:comentario)
  if (badId(id) || seg.length > 5 || (seg.length === 5 && seg[3] !== 'anexos' && !(seg[3] === 'comentarios' && method === 'DELETE'))) return naoExiste();
  if (CHAVE_DO_CARTAO.test(id)) {
    const k = await cartaoDaPilula(env, id);
    if (!k) return naoExiste();
    if (!k.ticket_vivo) return rotasDoCartao(c, k);
    id = k.origem_id;
  }

  if (seg[3] === 'pedir-mais' && seg.length === 4 && method === 'POST') {
    const vivo = await env.DB.prepare('SELECT id FROM qa_tickets WHERE id = ? AND removed_at IS NULL').bind(id).first();
    if (!vivo) return naoExiste();
    const k = await cartaoDoTicket(env, id);
    if (!k) return err(409, 'Este ticket não tem cartão no kanban, e o novo liga-se a ele.');
    return pedirMaisNaPilula(c, k.id);
  }

  if (seg[3] === 'anexos') {
    const vivo = await env.DB.prepare('SELECT id FROM qa_tickets WHERE id = ? AND removed_at IS NULL').bind(id).first();
    if (!vivo) return naoExiste();
    const k = await cartaoDoTicket(env, id);
    if (!k) return err(409, 'Este ticket não tem cartão no kanban, e os anexos vivem lá.');
    return rotasDosAnexos(c, k.id);
  }

  if (seg.length === 3 && method === 'DELETE') {
    return removerTicket(env, id, autorDoComentario(c.autor || (await autorDaConta(env, me)), me));
  }
  if (seg[3] === 'repor' && method === 'POST') {
    return reporTicket(env, id, autorDoComentario(c.autor || (await autorDaConta(env, me)), me));
  }
  if (method === 'POST' && seg.length === 4 && (seg[3] === 'reabrir' || seg[3] === 'mover' || eIdaDeQuemTesta(seg[3]))) {
    // o cartão de um ticket que é um pai virtual não se decide nem se move à mão (lib/kanban.js:PAI_VIRTUAL)
    const pai = await paiVirtualDoTicket(env, id);
    if (pai) return recusaDoPaiVirtual(pai.numero);
  }
  if (seg[3] === 'reabrir' && method === 'POST') return moverTicket(env, id, QA_NOVO);
  if (seg[3] === 'mover' && method === 'POST') {
    const b = await body(request);
    return moverTicket(env, id, b && b.coluna);
  }
  if (seg.length === 4 && eIdaDeQuemTesta(seg[3]) && method === 'POST') {
    const vivo = await env.DB.prepare('SELECT id FROM qa_tickets WHERE id = ? AND removed_at IS NULL').bind(id).first();
    if (!vivo) return naoExiste();
    const k = await env.DB.prepare("SELECT id, numero, sub FROM kanban_cartoes WHERE origem_tipo = 'qa' AND origem_id = ? AND removed_at IS NULL ORDER BY numero LIMIT 1").bind(id).first();
    if (!k) return err(409, 'Este ticket não tem cartão no kanban: move-o pelo «Mover».');
    return moverQuemTesta(env, k, seg[3], autorDoComentario(c.autor || (await autorDaConta(env, me)), me), papelDoRasto(c));
  }
  if (seg[3] === 'imagem' && method === 'PUT') return gravarImagem(env, request, id);
  if (seg[3] === 'imagem' && method === 'GET') return servirImagem(env, id);
  if (seg[3] === 'comentarios' && seg.length === 5) {
    const vivo = await env.DB.prepare('SELECT id FROM qa_tickets WHERE id = ? AND removed_at IS NULL').bind(id).first();
    if (!vivo) return naoExiste();
    const k = await cartaoDoTicket(env, id);
    if (!k) return comentarioQueNaoExiste();
    return removerComentario(env, k.id, seg[4], autorDoComentario(c.autor || (await autorDaConta(env, me)), me), papelDoRasto(c));
  }
  if (seg[3] === 'comentarios' && (method === 'POST' || method === 'GET')) {
    const quem = autorDoComentario(c.autor || (await autorDaConta(env, me)), me);
    return method === 'POST' ? comentarTicket(env, request, id, quem) : lerComentarios(env, id, quem);
  }
  return err(404, 'Rota desconhecida.');
}

/* As mesmas rotas para o back office do dev (/api/equipa/qa…, a pílula
   que o worker/src/equipa-qa.js lá põe), com a sessão de equipa no lugar
   da conta: o autor é a pessoa da equipa, pelo Discord — user_id
   'equipa:<id do Discord>' (sem chave estrangeira, como os outros),
   discord_id e discord_nome da sessão. Em produção, 404 como as da app. Os
   cartões dos pedidos vêm só com a chave e o título também aqui, a quem vê
   os pedidos: o texto vê-se nos Pedidos e no kanban, não na pílula.
   Recebe: c — o contexto do pedido do back office ({env, request, method,
   path, eu}, com eu a sessão de equipa de getEquipa).
   Devolve: a Response, ou nada (undefined) quando o caminho não é do QA. */
export async function rotasQaDaEquipa(c) {
  const path = c.path, eu = c.eu;
  if (path !== '/api/equipa/qa' && !path.startsWith('/api/equipa/qa/')) return;
  const seg = ['api', 'qa'].concat(path.slice('/api/equipa/qa'.length).split('/').filter(Boolean).map((s) => {
    try { return decodeURIComponent(s); } catch (e) { return s; }
  }));
  const autor = { id: autorDaEquipa(eu), discordId: String(eu.discordId), discordNome: eu.nome ? String(eu.nome) : null };
  return rotasQa(Object.assign({}, c, { seg, me: null, autor }));
}

/* O user_id de um ticket escrito no back office: 'equipa:' e o id do
   Discord da sessão. É também o CW.user.id que a camada da pílula do back
   office dá ao qa.js, para o «(eu)» das linhas bater certo.
   Recebe: eu — a sessão de equipa ({discordId, …}).
   Devolve: o texto. */
export function autorDaEquipa(eu) {
  return 'equipa:' + String(eu.discordId);
}

/* O autor de um ticket escrito numa conta da app: o id da conta e, numa
   conta de teste, a conta do Discord que pediu o /test (teste.js:discordDoAutor).
   Recebe: env — o ambiente do worker; me — o utilizador com sessão.
   Devolve: promessa de {id, discordId, discordNome}. */
async function autorDaConta(env, me) {
  const { discordDoAutor } = await import('../teste.js');
  const d = await discordDoAutor(env, me);
  return { id: me.id, discordId: d.id, discordNome: d.nome };
}

/* POST /api/qa: grava um ticket novo de quem tem a sessão. A descrição é
   aparada e tem de ter de 1 a 4000 caracteres; uma gravidade fora das três
   fica nula; o contexto, se for um objeto, guarda-se em JSON cortado aos
   16 KB (contextoParaGuardar). Trava aos 30 por hora por pessoa e leva de
   passagem os removidos há mais de 24 h. O ticket ganha o seu cartão no
   kanban da equipa (kanbanDoTicket); remover, repor e reabrir levam-no atrás.
   Recebe: env — o ambiente do worker (D1 em env.DB, R2 em env.FILES);
   request — o pedido, com o corpo {body, severity?, context}; autor — quem
   o escreve ({id, discordId, discordNome}: autorDaConta, ou o do back office
   em rotasQaDaEquipa).
   Devolve: promessa da Response — 201 {ok, id}, 400 sem descrição ou com
   descrição longa de mais, 429 com o travão. */
async function criarTicket(env, request, autor) {
  if (!(await rateLimit(env, 'qa:' + autor.id, TETO_HORA, 3600))) {
    return err(429, 'Já enviaste muitos tickets seguidos. Espera um pouco.');
  }
  const b = await body(request);
  const texto = b && typeof b.body === 'string' ? b.body.trim() : '';
  if (!texto) return err(400, 'Escreve o que viste.');
  if (texto.length > MAX_TEXTO) {
    return err(400, 'A descrição passa dos ' + MAX_TEXTO + ' caracteres. Encurta-a.');
  }
  const gravidade = GRAVIDADES.includes(b.severity) ? b.severity : null;
  const contexto = contextoParaGuardar(b.context);
  await limparRemovidos(env);
  const id = crypto.randomUUID(), t = now();
  await env.DB.prepare(
    `INSERT INTO qa_tickets (id, user_id, discord_id, discord_nome, body, severity, context, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(id, autor.id, autor.discordId || null, autor.discordNome || null, texto, gravidade, contexto, QA_NOVO, t, t).run();
  // o cartão dele no kanban da equipa, em A fazer
  await kanbanDoTicket(env, {
    tipo: 'qa', id, estado: QA_NOVO, agora: t,
    novo: { uuid: crypto.randomUUID(), ...cartaoDoTicketQa({ id, body: texto, severity: gravidade }) },
  });
  return json({ ok: true, id }, 201);
}

/* Leva um acontecimento de um ticket de QA ao kanban da equipa: o cartão
   nasce com o ticket e vai para a coluna que o ticket tomou (a regra em
   lib/kanban.js, corrida por rotas/kanban.js:sincronizarKanban). Só fora de
   produção, e nunca muda a resposta do ticket: uma falha fica no
   console.error e o ticket segue como se o kanban não existisse.
   Recebe: env — o ambiente do worker; ev — o acontecimento ({tipo: 'qa', id,
   estado, agora, novo?}).
   Devolve: promessa de nada (nunca lança). */
async function kanbanDoTicket(env, ev) {
  if (!env.ENV_NAME) return;
  try {
    const { sincronizarKanban } = await import('./kanban.js');
    await sincronizarKanban(env, ev);
  } catch (e) {
    registarErro('kanban: o cartão do ticket de QA não acompanhou', e);
  }
}

/* Corre passos do kanban (lib/kanban.js) num lote, depois de o ticket já
   ter mudado: como em kanbanDoTicket, uma falha do kanban fica no
   console.error e o ticket segue (a mesma regra de ticketQaNaColuna, que
   corre antes dos passos do cartão).
   Recebe: env — o ambiente do worker; passos — a lista de {sql, params};
   falha — a frase para o registo.
   Devolve: promessa de true quando o lote correu, false quando falhou. */
async function passosNoKanban(env, passos, falha) {
  try {
    await env.DB.batch(passos.map((p) => env.DB.prepare(p.sql).bind(...p.params)));
    return true;
  } catch (e) {
    registarErro('kanban: ' + falha, e);
    return false;
  }
}

/* O contexto de um ticket pronto a gravar: o objeto em JSON até 16 KB.
   Quando não cabe, corta primeiro o rasto pelos passos mais antigos (o rasto
   cresce pelo fim: web/cloud/nucleo.js empurra o novo e larga o primeiro) e,
   se mesmo sem rasto não couber, larga as chaves de topo maiores até caber.
   Um contexto cortado leva cortado: true, para quem o lê saber que falta
   algo — nunca se inventa o que lá não vinha.
   Recebe: v — o context do corpo do pedido (devia ser um objeto simples).
   Devolve: o JSON (texto) a gravar, ou null quando não veio um objeto (ou
   quando nem se deixa medir: um objeto aninhado sem fim rebenta o
   JSON.stringify, e isso não pode deitar abaixo o ticket). */
export function contextoParaGuardar(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  try {
    return cortarContexto({ ...v });
  } catch (e) {
    return null;
  }
}

/* O corte de contextoParaGuardar, sobre uma cópia rasa do objeto (a de quem
   chamou não muda).
   Recebe: o — a cópia do contexto, que este corte altera.
   Devolve: o JSON (texto) com até 16 KB. */
function cortarContexto(o) {
  let s = JSON.stringify(o);
  if (bytes(s) <= MAX_CONTEXTO) return s;
  o.cortado = true;
  if (Array.isArray(o.rasto)) {
    // os passos que cabem, do mais recente para trás, no espaço que sobra
    const livre = MAX_CONTEXTO - bytes(JSON.stringify({ ...o, rasto: [] }));
    const fica = [];
    let usado = 0;
    for (let i = o.rasto.length - 1; i >= 0; i--) {
      const n = bytes(JSON.stringify(o.rasto[i] === undefined ? null : o.rasto[i])) + 1;
      if (usado + n > livre) break;
      usado += n;
      fica.push(o.rasto[i]);
    }
    o.rasto = fica.reverse();
    s = JSON.stringify(o);
    if (bytes(s) <= MAX_CONTEXTO) return s;
    delete o.rasto;
  }
  // sem rasto e ainda grande: saem as chaves maiores, uma a uma. O tamanho
  // vai-se descontando (a chave, o valor, as aspas, os dois pontos e a
  // vírgula) e só se volta a medir o todo quando a conta diz que já cabe —
  // um objeto com milhares de chaves não pode custar milhares de medições.
  let total = bytes(JSON.stringify(o));
  const chaves = Object.keys(o).filter((k) => k !== 'cortado')
    .map((k) => ({ k, n: bytes(JSON.stringify(o[k]) || '') + bytes(JSON.stringify(k)) + 2 }))
    .sort((a, z) => z.n - a.n);
  for (const { k, n } of chaves) {
    delete o[k];
    total -= n;
    if (total > MAX_CONTEXTO) continue;
    s = JSON.stringify(o);
    if (bytes(s) <= MAX_CONTEXTO) return s;
    total = bytes(s);
  }
  return JSON.stringify({ cortado: true });
}

/* Quantos bytes um texto ocupa em UTF-8 — é assim que se mede o teto.
   Recebe: s — o texto.
   Devolve: o número de bytes. */
function bytes(s) {
  return new TextEncoder().encode(s).length;
}

/* GET /api/qa: a pílula «Tickets» é uma vista do kanban (KAN-115, KAN-155)
   — as colunas, pela ordem do quadro, e todos os cartões que não estão
   removidos nem em Produção (KAN_PRODUCAO), de todos os tipos e venham de
   onde vierem (de um ticket de QA, criados à mão, os da skill ticket), até
   TETO_COLUNA de cada coluna (os primeiros pela ordem de dentro dela; os
   outros contam-se no deFora da coluna). Os das colunas que não são de fim
   primeiro, pela ordem das colunas;
   em cada coluna, os por resolver pela prioridade do cartão (Mais alta a
   Mais baixa) com os mais recentes à frente, e os resolvidos (Human Tests e
   as de fim) com os resolvidos há menos tempo à frente; no fim os das
   colunas de fim (Staging, Adiado). Ao cartão de um ticket de QA vivo
   junta-se o ticket (o contexto, a captura, o autor, a resolução). Um
   cartão de um pedido de uma pessoa (DE_PEDIDO) vem só com a chave e o
   título, para toda a gente: a descrição é o texto que a pessoa escreveu na
   Ajuda e a pílula abre-se com as contas de teste do /test do Discord — nem
   se lê da base (o CASE do SELECT), e as rotas também não lhe chegam
   (cartaoDaPilula). Leva de passagem os removidos há mais de 24 h, e põe o
   nome do Discord nos tickets que ficaram só com o id (nomesEmFalta). Um
   ticket sem cartão (os de antes do kanban) não está no kanban, e por isso
   não está aqui: continua no scripts/qa.mjs listar.
   Recebe: env — o ambiente do worker (D1 em env.DB, R2 em env.FILES).
   Devolve: promessa da Response {colunas: [{id, nome, fim, deFora}], tickets: [Item]}
   (o Item em itemParaFora; deFora — quantos cartões da coluna ficaram fora
   da lista pelo teto, 0 quase sempre). */
async function listarTickets(env) {
  await limparRemovidos(env);
  // a ordem de dentro de uma coluna: nas por resolver, a prioridade e o mais
  // recente; em Human Tests e nas de fim, o resolvido há menos tempo
  const dentroDaColuna = `CASE WHEN k.coluna_id = 'human-tests' OR c.fim = 1 THEN 0 ELSE k.prioridade END,
                 CASE WHEN k.coluna_id = 'human-tests' OR c.fim = 1 THEN COALESCE(q.resolved_at, k.concluido_at, k.updated_at)
                      ELSE COALESCE(q.created_at, k.created_at) END DESC,
                 k.numero DESC`;
  const rows = (
    await env.DB.prepare(
      `SELECT * FROM (
       SELECT k.id AS k_id, k.numero, k.sub, k.pai_id, p.numero AS pai_numero, p.titulo AS pai_titulo, k.tipo, k.titulo, ${DE_PEDIDO} AS de_pedido,
              CASE WHEN ${DE_PEDIDO} THEN '' ELSE k.descricao END AS descricao,
              k.coluna_id, k.prioridade, k.origem_tipo, k.relator_id, k.relator_nome,
              k.created_at AS k_criado, k.updated_at AS k_mudado, k.concluido_at, COALESCE(c.fim, 0) AS fim,
              q.id, q.severity, q.context, q.image_key, q.resolution, q.resolved_at, q.created_at, q.updated_at,
              q.user_id, q.discord_id, q.discord_nome, u.name, u.email,
              (SELECT COUNT(*) FROM kanban_anexos a WHERE a.cartao_id = k.id) AS n_anexos,
              CASE WHEN k.coluna_id = '${KAN_PARA_DEPOIS}' THEN ${sqlVeioDe('k')} END AS veio_de,
              ${sqlEPaiVirtual('k')} AS pai_virtual,
              COALESCE(c.ordem, 999) AS col_ordem,
              ROW_NUMBER() OVER (PARTITION BY k.coluna_id ORDER BY ${dentroDaColuna}) AS lugar,
              COUNT(*) OVER (PARTITION BY k.coluna_id) AS na_coluna
         FROM kanban_cartoes k
         LEFT JOIN kanban_colunas c ON c.id = k.coluna_id
         LEFT JOIN kanban_cartoes p ON k.sub IS NOT NULL AND p.id = k.pai_id
         LEFT JOIN qa_tickets q ON k.origem_tipo = 'qa' AND q.id = k.origem_id AND q.removed_at IS NULL
         LEFT JOIN users u ON u.id = q.user_id
        WHERE k.removed_at IS NULL AND k.coluna_id <> ?
       )
        WHERE lugar <= ?
        ORDER BY fim, col_ordem, coluna_id, lugar`
    ).bind(KAN_PRODUCAO, TETO_COLUNA).all()
  ).results;
  await nomesEmFalta(env, rows);
  const deFora = new Map();
  for (const r of rows) deFora.set(r.coluna_id, Math.max(0, (Number(r.na_coluna) || 0) - TETO_COLUNA));
  const [colunas, filhos] = await Promise.all([colunasDoKanban(env), filhosDosCartoes(env)]);
  return json({
    colunas: colunas.map((c) => ({ ...c, deFora: deFora.get(c.id) || 0 })),
    tickets: comSubtickets(rows, filhos),
  });
}

/* Os filhos vivos (pai_id) dos cartões que a pílula mostra — os pais vivos
   que não estão em Produção —, também os que já estão em Produção, para a
   pílula contar e listar as subtarefas como o quadro (KAN-182: o «4/6» do
   cartão e o «Neste épico» do painel): o pai, a chave, o X (null numa
   subtarefa comum), o tipo, o título, a coluna e se ela é de fim, pela chave.
   Uma consulta só, sem uma lista de ids (o teto de parâmetros do D1).
   Recebe: env — o ambiente do worker (D1 em env.DB).
   Devolve: promessa das linhas [{pai_id, numero, sub, tipo, titulo, coluna_id, fim}]. */
async function filhosDosCartoes(env) {
  return (
    await env.DB.prepare(
      `SELECT f.pai_id, f.numero, f.sub, f.tipo, f.titulo, f.coluna_id, COALESCE(c.fim, 0) AS fim
         FROM kanban_cartoes f
         JOIN kanban_cartoes p ON p.id = f.pai_id AND p.removed_at IS NULL AND p.coluna_id <> ?
         LEFT JOIN kanban_colunas c ON c.id = f.coluna_id
        WHERE f.removed_at IS NULL
        ORDER BY f.numero`
    ).bind(KAN_PRODUCAO).all()
  ).results || [];
}

/* Os itens da pílula, com os subtickets (KAN-162) de cada pai que os tem:
   a lista dos filhos vivos que vieram na mesma leitura (os que não estão em
   Produção), cada um com a chave, o título e a coluna, pelo X. E, com os
   filhos de filhosDosCartoes (KAN-182), num cartão que os tem: o progresso
   como o do cartão do quadro ({total: os filhos vivos todos, feitas: os que
   estão numa coluna de fim}, rotas/kanban.js:sqlDosCartoes) e as
   subtarefas que não são subtickets (num épico, os cartões dele), também
   as de Produção, pela chave.
   Recebe: rows — as linhas de listarTickets; todos (opcional) — as linhas de filhosDosCartoes.
   Devolve: os itens (itemParaFora), os pais com subtickets: [{cartao, titulo, status}], e os
   que têm filhos com progresso: {total, feitas} e subtarefas: [{cartao, titulo, tipo, status}]. */
function comSubtickets(rows, todos) {
  const filhos = new Map(), deCada = new Map();
  rows.filter((r) => r.sub != null && r.pai_id).sort((a, b) => a.sub - b.sub).forEach((r) => {
    if (!filhos.has(r.pai_id)) filhos.set(r.pai_id, []);
    filhos.get(r.pai_id).push({ cartao: chaveDe(r.numero), titulo: r.titulo || '', status: r.coluna_id });
  });
  (todos || []).forEach((f) => {
    if (!deCada.has(f.pai_id)) deCada.set(f.pai_id, []);
    deCada.get(f.pai_id).push(f);
  });
  return rows.map((r) => {
    const item = itemParaFora(r);
    if (filhos.has(r.k_id)) item.subtickets = filhos.get(r.k_id);
    const fs = deCada.get(r.k_id);
    if (fs && fs.length) {
      item.progresso = { total: fs.length, feitas: fs.filter((f) => !!f.fim).length };
      const subtarefas = fs.filter((f) => f.sub == null)
        .map((f) => ({ cartao: chaveDe(f.numero), titulo: f.titulo || '', tipo: f.tipo || 'tarefa', status: f.coluna_id }));
      if (subtarefas.length) item.subtarefas = subtarefas;
    }
    return item;
  });
}

/* Um cartão da pílula, pela chave (KAN-N): vivo e que não seja de um pedido
   de uma pessoa (DE_PEDIDO: esses a pílula só mostra, e as rotas não lhes
   chegam, nem a quem vê os pedidos). Diz se o ticket de QA dele está vivo
   (então as rotas são as do ticket).
   Recebe: env; chave — 'KAN-N' (ou 'KAN-N-X', um subticket).
   Devolve: promessa de {id, numero, sub, coluna_id, origem_tipo, origem_id,
   ticket_vivo (0/1), pai_virtual (0/1: tem subtickets vivos)}, ou de null. */
async function cartaoDaPilula(env, chave) {
  if (!CHAVE_DO_CARTAO.test(String(chave))) return null;
  return env.DB.prepare(
    `SELECT k.id, k.numero, k.sub, k.coluna_id, k.origem_tipo, k.origem_id,
            (k.origem_tipo = 'qa' AND EXISTS (SELECT 1 FROM qa_tickets q WHERE q.id = k.origem_id AND q.removed_at IS NULL)) AS ticket_vivo,
            ${sqlEPaiVirtual('k')} AS pai_virtual
       FROM kanban_cartoes k
      WHERE k.numero = ? AND k.removed_at IS NULL AND NOT ${DE_PEDIDO}`
  ).bind(numeroDaChave(chave)).first();
}

/* Os passos de «o pai segue os subtickets» (lib/kanban.js:passosDoPaiSegue)
   para um cartão da pílula que mudou de coluna; num que não é um subticket, nenhum.
   Recebe: k — o cartão (cartaoDaPilula); quem — {id, nome}; agora — ms.
   Devolve: a lista de {sql, params}. */
function paiSegue(k, quem, agora) {
  return k && k.sub != null ? passosDoPaiSegue(k.id, { chave: chaveDe(k.numero), nome: quem && quem.nome }, agora) : [];
}

/* As rotas de um cartão sem ticket de QA (a chave KAN-N no lugar do id): as
   mesmas ações da pílula, escritas no cartão. Mover e reabrir levam-no a
   outra coluna (moverCartao); comentar é o comentário do kanban
   (comentarCartao) e remover um comentário meu é o mesmo de um ticket
   (removerComentario); os anexos são os do cartão (rotasDosAnexos); remover e
   repor são do master, no kanban (403); não há captura (404).
   Recebe: c — o contexto do pedido (como em rotasQa); k — o cartão (cartaoDaPilula).
   Devolve: promessa da Response. */
async function rotasDoCartao(c, k) {
  const { env, request, method, seg, me } = c;
  const quem = async () => autorDoComentario(c.autor || (await autorDaConta(env, me)), me);
  if ((seg.length === 3 && method === 'DELETE') || (seg[3] === 'repor' && method === 'POST')) {
    return err(403, 'Este cartão não veio de um ticket de QA: remove-se no kanban, e só o master o faz.');
  }
  if (k.pai_virtual && method === 'POST' && seg.length === 4 && (seg[3] === 'reabrir' || seg[3] === 'mover' || eIdaDeQuemTesta(seg[3]))) {
    return recusaDoPaiVirtual(k.numero);
  }
  if (seg[3] === 'reabrir' && method === 'POST') return moverCartao(env, k, QA_NOVO, await quem());
  if (seg[3] === 'mover' && method === 'POST') {
    const b = await body(request);
    return moverCartao(env, k, b && b.coluna, await quem());
  }
  if (seg.length === 4 && eIdaDeQuemTesta(seg[3]) && method === 'POST') return moverQuemTesta(env, k, seg[3], await quem(), papelDoRasto(c));
  if (seg[3] === 'pedir-mais' && seg.length === 4 && method === 'POST') return pedirMaisNaPilula(c, k.id);
  if (seg[3] === 'imagem' && (method === 'GET' || method === 'PUT')) return err(404, 'Este cartão não tem captura.');
  if (seg[3] === 'anexos') return rotasDosAnexos(c, k.id);
  if (seg[3] === 'comentarios' && seg.length === 5) return removerComentario(env, k.id, seg[4], await quem(), papelDoRasto(c));
  if (seg[3] === 'comentarios' && method === 'POST') return comentarCartao(env, request, k, await quem());
  if (seg[3] === 'comentarios' && method === 'GET') return lerComentariosDoCartao(env, k, await quem());
  return err(404, 'Rota desconhecida.');
}

/* POST /api/qa/:id/pedir-mais {titulo, descricao?}, com ou sem ticket de
   QA: o cartão novo de um «Aceitar e pedir mais» (rotas/kanban.js:pedirMais),
   assinado por quem o escreve. Conta para o mesmo travão dos tickets novos.
   Recebe: c — o contexto do pedido (como em rotasQa); cartaoId — o id do
   cartão aceite.
   Devolve: promessa da Response 201 {ok, cartao, ligado}, 400, 404 ou 429. */
async function pedirMaisNaPilula(c, cartaoId) {
  const { env, request, me } = c;
  const autor = c.autor || (await autorDaConta(env, me));
  if (!(await rateLimit(env, 'qa:' + autor.id, TETO_HORA, 3600))) {
    return err(429, 'Já pediste muitas coisas seguidas. Espera um pouco.');
  }
  const { pedirMais } = await import('./kanban.js');
  return pedirMais(env, await body(request), cartaoId, autorDoComentario(autor, me), papelDoRasto(c));
}

/* POST /api/qa/KAN-N/mover {coluna} e …/reabrir num cartão sem ticket: o
   cartão vai para o topo dessa coluna, com a linha «coluna» no histórico
   assinada por quem mexeu (lib/kanban.js:passosDoCartaoNaColuna). Um
   subticket (KAN-N-X) leva o pai atrás, no mesmo lote (paiSegue: Enviar
   para produção no último leva-o a Staging; Adiar, a Adiado).
   Recebe: env; k — o cartão; coluna — o id da coluna (do corpo, por
   validar); quem — {id, nome}.
   Devolve: promessa da Response {ok}, ou 400 com uma coluna que o kanban não tem. */
async function moverCartao(env, k, coluna, quem) {
  const col = eIdDeColuna(coluna) ? await env.DB.prepare('SELECT id FROM kanban_colunas WHERE id = ?').bind(coluna).first() : null;
  if (!col) return err(400, 'Essa coluna não existe no kanban.');
  const agora = now();
  const passos = passosDoCartaoNaColuna(k.id, col.id, quem, agora).concat(col.id !== k.coluna_id ? paiSegue(k, quem, agora) : []);
  await env.DB.batch(passos.map((p) => env.DB.prepare(p.sql).bind(...p.params)));
  return json({ ok: true });
}

/* O último pedaço do caminho é uma ida de quem testa (lib/kanban.js:IDAS_DE_QUEM_TESTA)?
   Recebe: s — o pedaço ('para-depois', 'voltar', …).
   Devolve: true ou false. */
function eIdaDeQuemTesta(s) {
  return typeof s === 'string' && Object.prototype.hasOwnProperty.call(IDAS_DE_QUEM_TESTA, s);
}

/* O papel de quem mexe, para o rasto (audit_log.papel): os da sessão de
   equipa no back office (c.eu), 'utilizador' numa conta da app — como as
   outras rotas das contas (rotas/casas.js) escrevem.
   Recebe: c — o contexto do pedido.
   Devolve: o texto. */
function papelDoRasto(c) {
  const eu = c && c.eu;
  const p = eu ? ((eu.papeis && eu.papeis.length ? eu.papeis : [eu.papel]).filter(Boolean).join('+')) : '';
  return p || 'utilizador';
}

/* POST /api/qa/:id/para-depois e …/voltar (KAN-171), com ou sem ticket de
   QA: «Para depois» tira da frente um cartão em Human Tests que quem testa
   não consegue testar agora; «Voltar a Human Tests» devolve-o, só se foi de
   lá que veio (a última mudança de coluna no histórico: lib/kanban.js:sqlVeioDe).
   O servidor confere: o cartão tem de estar na coluna de partida, a coluna
   de chegada tem de existir (Para depois não é fixa: o master pode
   removê-la), e o destino é sempre o da ida — nunca Staging, Adiado nem
   Produção. A linha vai ao histórico e ao rasto (passosDeQuemTesta), o
   ticket de QA segue o cartão (o gatilho da 0029), e um subticket leva o pai
   (paiSegue: o pai é o resultado dos filhos — com algum ainda em Human
   Tests fica lá; com os que sobram em Para depois vai para lá, e volta com
   o «Voltar» de um deles). Um pai virtual recusa-se antes de chegar aqui
   (recusaDoPaiVirtual).
   Recebe: env; k — o cartão ({id, numero, sub}); acao — 'para-depois' ou
   'voltar'; quem — {id, nome}; papel — o do rasto.
   Devolve: promessa da Response {ok, coluna}, 404, ou 409 com a frase do que falta. */
async function moverQuemTesta(env, k, acao, quem, papel) {
  const ida = IDAS_DE_QUEM_TESTA[acao];
  const agora = await env.DB.prepare(
    'SELECT k.coluna_id, ' + sqlVeioDe('k') + ' AS veio_de, (SELECT nome FROM kanban_colunas WHERE id = ?) AS destino,' +
    ' (SELECT nome FROM kanban_colunas WHERE id = ?) AS partida FROM kanban_cartoes k WHERE k.id = ? AND k.removed_at IS NULL'
  ).bind(ida.para, ida.de, k.id).first();
  if (!agora) return naoExiste();
  // as frases dizem as colunas pelo nome que têm no quadro (KAN-178: o master renomeia-as)
  const de = agora.partida || ida.de, para = agora.destino || ida.para;
  if (agora.coluna_id !== ida.de) {
    return err(409, acao === 'voltar' ? 'Este ticket já não está em ' + de + '.' : 'Só um ticket em ' + de + ' passa a ' + para + '.');
  }
  if (acao === 'voltar' && agora.veio_de !== QA_RESOLVIDO) return err(409, 'Este ticket não veio de ' + para + ': move-o pelo «Mover».');
  if (!agora.destino) return err(409, 'O quadro já não tem a coluna para onde isto ia: o master removeu-a.');
  const t = now();
  const passos = passosDeQuemTesta(acao, { id: k.id, chave: chaveDe(k.numero) }, quem, papel, t).concat(paiSegue(k, quem, t));
  await env.DB.batch(passos.map((p) => env.DB.prepare(p.sql).bind(...p.params)));
  const depois = await env.DB.prepare('SELECT coluna_id FROM kanban_cartoes WHERE id = ?').bind(k.id).first();
  if (!depois || depois.coluna_id !== ida.para) return err(409, 'O ticket mudou entretanto. Atualiza a lista e tenta de novo.');
  return json({ ok: true, coluna: ida.para });
}

/* POST /api/qa/KAN-N/comentarios {texto} num cartão sem ticket: o comentário
   do kanban (lib/kanban.js:passosDoComentario) — fica no cartão e, em Human
   Tests, devolve-o a A fazer (recusar é comentar o que está mal); noutra
   coluna fica onde está. O texto e o travão são os do comentário de um
   ticket (comentarTicket, textoDoComentario). Num subticket, o pai segue-o
   (paiSegue): o comentário que devolve o subticket a A fazer devolve-o também.
   Num pai virtual (k.pai_virtual) devolve os filhos (lib/kanban.js:passosDoComentarioNoPai):
   os subtickets em Human Tests voltam a A fazer e o pai segue-os.
   Recebe: env; request — com o corpo {texto, anexos?}; k — o cartão; quem — {id, nome}.
   Devolve: promessa da Response 201 {ok, coluna (a do cartão depois), comentario}, 400 ou 429. */
async function comentarCartao(env, request, k, quem) {
  if (!(await rateLimit(env, 'qa-comentario:' + quem.id, TETO_COMENTARIOS_HORA, 3600))) {
    return err(429, 'Já comentaste muitas vezes seguidas. Espera um pouco.');
  }
  const lido = textoDoComentario(await body(request));
  if (lido.recusa) return lido.recusa;
  const texto = lido.texto;
  const uuid = crypto.randomUUID(), agora = now();
  if (k.pai_virtual) return comentarNoPai(env, { id: k.id, chave: chaveDe(k.numero) }, quem, texto, uuid, agora);
  const cartao = { id: k.id, coluna_id: k.coluna_id, origem_tipo: k.origem_tipo };
  const passos = passosDoComentario({ cartao, autor: quem, texto, uuid, agora }).concat(paiSegue(k, quem, agora));
  await env.DB.batch(passos.map((p) => env.DB.prepare(p.sql).bind(...p.params)));
  return json({
    ok: true, coluna: colunaDepoisDoComentario(cartao, quem.id),
    comentario: comentarioParaFora({ id: uuid, autor_id: quem.id, autor_nome: quem.nome, texto, created_at: agora, updated_at: agora }, quem.id),
  }, 201);
}

/* O comentário num pai virtual, pela pílula (com ou sem ticket de QA): os
   passos de lib/kanban.js:passosDoComentarioNoPai (fica no pai; os
   subtickets que esperam em Human Tests voltam a A fazer e o pai segue-os,
   e o ticket de QA dele vai com o cartão), e a resposta com a coluna onde o
   pai ficou.
   Recebe: env; k — {id, chave} do pai; quem — {id, nome}; texto; uuid; agora — ms.
   Devolve: promessa da Response 201 {ok, coluna, comentario}. */
async function comentarNoPai(env, k, quem, texto, uuid, agora) {
  const passos = passosDoComentarioNoPai({ cartao: k, autor: quem, texto, uuid, agora });
  await env.DB.batch(passos.map((p) => env.DB.prepare(p.sql).bind(...p.params)));
  const depois = await env.DB.prepare('SELECT coluna_id FROM kanban_cartoes WHERE id = ?').bind(k.id).first();
  return json({
    ok: true, coluna: depois ? depois.coluna_id : null,
    comentario: comentarioParaFora({ id: uuid, autor_id: quem.id, autor_nome: quem.nome, texto, created_at: agora, updated_at: agora }, quem.id),
  }, 201);
}

/* GET /api/qa/KAN-N/comentarios num cartão sem ticket: os comentários do
   cartão, sem os removidos, do mais antigo para o mais recente, até 500.
   Recebe: env; k — o cartão; quem — {id, nome} de quem pede (para o meu).
   Devolve: promessa da Response {comentarios: [...]}. */
async function lerComentariosDoCartao(env, k, quem) {
  return json(await conversaDoCartao(env, k.id, quem));
}

/* A conversa de um cartão na pílula: os comentários, sem os removidos, do
   mais antigo para o mais recente, até 500, cada um com os anexos que
   vieram com ele, e os anexos do próprio cartão (os do «Novo ticket», os do
   kanban). O anexo de um comentário que já não se vê (removido no kanban)
   não aparece.
   Recebe: env; cartaoId — o id do cartão; quem — {id, nome} de quem pede (para o meu).
   Devolve: promessa de {comentarios: [{…, anexos: [Anexo]}], anexos: [Anexo]} (o Anexo em anexoDaPilula). */
async function conversaDoCartao(env, cartaoId, quem) {
  const [cs, as] = await Promise.all([
    env.DB.prepare(
      `SELECT id, autor_id, autor_nome, texto, created_at, updated_at FROM kanban_comentarios
        WHERE cartao_id = ? AND removed_at IS NULL ORDER BY created_at, rowid LIMIT ?`
    ).bind(cartaoId, TETO_COMENTARIOS).all(),
    env.DB.prepare(
      `SELECT id, nome, tipo, tamanho, autor_id, autor_nome, created_at, comentario_id FROM kanban_anexos
        WHERE cartao_id = ? ORDER BY created_at, rowid`
    ).bind(cartaoId).all(),
  ]);
  const comentarios = (cs.results || []).map((c) => Object.assign(comentarioParaFora(c, quem.id), { anexos: [] }));
  const porId = new Map(comentarios.map((c) => [c.id, c]));
  const doCartao = [];
  for (const a of as.results || []) {
    if (!a.comentario_id) doCartao.push(anexoDaPilula(a));
    else if (porId.has(a.comentario_id)) porId.get(a.comentario_id).anexos.push(anexoDaPilula(a));
  }
  return { comentarios, anexos: doCartao };
}

/* Um anexo na forma que a pílula lê: sem o endereço do kanban (que é do
   back office); o cliente pede-o por /api/qa/:id/anexos/:anexo.
   Recebe: a — a linha de kanban_anexos (ou o que o guardarAnexo devolve).
   Devolve: {id, nome, tipo, tamanho, imagem (bool: abre-se no sítio, com
   miniatura), comentario_id (ou null), autor: {id, nome}, created_at}. */
export function anexoDaPilula(a) {
  const autor = a.autor && typeof a.autor === 'object' ? a.autor : { id: a.autor_id, nome: a.autor_nome };
  return {
    id: a.id, nome: a.nome || '', tipo: a.tipo, tamanho: Number(a.tamanho) || 0,
    imagem: !!(TIPOS_DOS_ANEXOS[a.tipo] && TIPOS_DOS_ANEXOS[a.tipo].imagem),
    comentario_id: a.comentario_id || null, autor: { id: String(autor.id || ''), nome: autor.nome || '' }, created_at: a.created_at,
  };
}

/* O cartão vivo de um ticket de QA (há um só por ticket: o índice único da
   0028), para os anexos e a conversa, que vivem lá.
   Recebe: env; id — o id do ticket.
   Devolve: promessa de {id}, ou de null sem cartão vivo. */
function cartaoDoTicket(env, id) {
  return env.DB.prepare("SELECT id FROM kanban_cartoes WHERE origem_tipo = 'qa' AND origem_id = ? AND removed_at IS NULL ORDER BY numero LIMIT 1").bind(id).first();
}

/* As rotas dos anexos de um item da pílula, já no cartão dele:
   PUT …/anexos anexa (anexarNaPilula) e GET …/anexos/:anexo serve
   (servirAnexoDaPilula). O resto, 404.
   Recebe: c — o contexto do pedido (como em rotasQa); cartaoId — o id do cartão.
   Devolve: promessa da Response. */
async function rotasDosAnexos(c, cartaoId) {
  const { env, request, method, seg, me } = c;
  if (seg.length === 4 && method === 'PUT') {
    return anexarNaPilula(env, request, cartaoId, autorDoComentario(c.autor || (await autorDaConta(env, me)), me));
  }
  if (seg.length === 5 && (method === 'GET' || method === 'HEAD')) return servirAnexoDaPilula(env, cartaoId, seg[4]);
  return err(404, 'Rota desconhecida.');
}

/* PUT /api/qa/:id/anexos: um ficheiro no cartão do item (KAN-165), com os
   bytes no corpo e o nome em X-Nome. Trava aos 60 por hora por pessoa e aos
   50 anexos por cartão; a porta é a do kanban (rotas/kanban.js:ficheiroDoPedido:
   só os tipos da lista fechada, lidos dos bytes e nunca do Content-Type nem
   do nome, até 10 MB), e grava-o o mesmo guardarAnexo (o R2 e depois a
   base, com a linha «anexo» no histórico). Com o cabeçalho X-Comentario, o
   anexo é desse comentário: tem de ser um comentário vivo deste cartão, e
   de quem anexa (só se anexa às próprias respostas).
   Recebe: env; request; cartaoId — o id do cartão; quem — {id, nome} (autorDoComentario).
   Devolve: promessa da Response 201 {anexo} (anexoDaPilula), ou 429, 409
   (cartão cheio), 404 (comentário), 403 (comentário de outra pessoa), 413,
   415 ou 400. */
async function anexarNaPilula(env, request, cartaoId, quem) {
  if (!(await rateLimit(env, 'qa-anexo:' + quem.id, TETO_ANEXOS_HORA, 3600))) {
    return err(429, 'Já anexaste muitos ficheiros seguidos. Espera um pouco.');
  }
  let comentarioId = null;
  const dito = String(request.headers.get('X-Comentario') || '').trim();
  if (dito) {
    const c = ID_DO_COMENTARIO.test(dito) ? await env.DB.prepare(
      'SELECT id, autor_id FROM kanban_comentarios WHERE id = ? AND cartao_id = ? AND removed_at IS NULL'
    ).bind(dito, cartaoId).first() : null;
    if (!c) return err(404, 'Esse comentário já não existe neste ticket.');
    if (String(c.autor_id) !== String(quem.id)) return err(403, 'Só se anexam ficheiros aos próprios comentários.');
    comentarioId = c.id;
  }
  const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM kanban_anexos WHERE cartao_id = ?').bind(cartaoId).first();
  if (n && Number(n.n) >= TETO_ANEXOS_CARTAO) return err(409, 'Este ticket já tem ' + TETO_ANEXOS_CARTAO + ' anexos. Remove algum no kanban antes de anexar mais.');
  const { ficheiroDoPedido, guardarAnexo } = await import('./kanban.js');
  const lido = await ficheiroDoPedido(request);
  if (lido.recusa) return lido.recusa;
  return json({ anexo: anexoDaPilula(await guardarAnexo(env, cartaoId, lido, quem, comentarioId)) }, 201);
}

/* GET /api/qa/:id/anexos/:anexo: os bytes de um anexo do cartão do item,
   pela resposta do kanban (rotas/kanban.js:respostaDoAnexo: o tipo lido dos
   bytes, sem cache, a caixa de areia dos anexos, nosniff, e só as imagens
   no sítio; os documentos em attachment, com o nome). Um anexo de outro
   cartão, ou de um comentário removido (removerComentario), é como se não
   existisse.
   Recebe: env; cartaoId — o id do cartão; anexoId — o id do anexo.
   Devolve: promessa da Response com o ficheiro, ou 404. */
async function servirAnexoDaPilula(env, cartaoId, anexoId) {
  const a = badId(anexoId) ? null : await env.DB.prepare(
    `SELECT a.chave, a.nome FROM kanban_anexos a WHERE a.id = ? AND a.cartao_id = ?
        AND (a.comentario_id IS NULL OR EXISTS (SELECT 1 FROM kanban_comentarios c WHERE c.id = a.comentario_id AND c.removed_at IS NULL))`
  ).bind(anexoId, cartaoId).first();
  if (!a) return err(404, 'Anexo não encontrado.');
  const { respostaDoAnexo } = await import('./kanban.js');
  return respostaDoAnexo(env, a);
}

/* O texto de um comentário da pílula, do corpo do pedido: aparado, com as
   mudanças de linha normalizadas e sem nulos, de 1 a 4000 caracteres. Uma
   resposta só com anexos (anexos: quantos, de 1 a 10, que o cliente sobe a
   seguir com o id do comentário) leva a frase que o diz — «Anexei um
   ficheiro.», «Anexei 3 ficheiros.» —, para o kanban, a fila e o Discord
   lerem uma frase e não um vazio.
   Recebe: b — o corpo ({texto, anexos?}, ou nada).
   Devolve: {texto}, ou {recusa: a Response 400}. */
export function textoDoComentario(b) {
  let texto = b && typeof b.texto === 'string' ? b.texto.replace(/\r\n?/g, '\n').replace(/\u0000/g, '').trim() : '';
  const n = b && Number.isInteger(b.anexos) && b.anexos > 0 && b.anexos <= TETO_ANEXOS_ENVIO ? b.anexos : 0;
  if (!texto && n) texto = n === 1 ? 'Anexei um ficheiro.' : 'Anexei ' + n + ' ficheiros.';
  if (!texto) return { recusa: err(400, 'Escreve o comentário.') };
  if (texto.length > MAX_TEXTO) return { recusa: err(400, 'O comentário passa dos ' + MAX_TEXTO + ' caracteres. Encurta-o.') };
  return { texto };
}

/* As colunas do kanban pela ordem do quadro, como a pílula as mostra.
   Recebe: env — o ambiente do worker (D1 em env.DB).
   Devolve: promessa da lista [{id, nome, fim (bool)}]. */
async function colunasDoKanban(env) {
  const r = (await env.DB.prepare('SELECT id, nome, fim FROM kanban_colunas ORDER BY ordem, nome').all()).results || [];
  return r.map((c) => ({ id: c.id, nome: c.nome, fim: !!c.fim }));
}

// quantos devs sem nome se perguntam ao bot num pedido só
const TETO_NOMES = 5;

/* Os tickets de contas de teste que ficaram só com o id do Discord (a
   ligação não trouxe o nome e o bot não respondeu quando foram criados):
   pergunta o nome (teste.js:nomeDoDevNoDiscord, até TETO_NOMES devs por
   pedido) e grava-o na linha, para o scripts/qa.mjs, que lê a base, também
   o ver. Uma falha deixa o id, como estava.
   Recebe: env — o ambiente do worker; rows — as linhas do SELECT (mudam-se
   no sítio: discord_nome).
   Devolve: promessa de nada. */
async function nomesEmFalta(env, rows) {
  const ids = [...new Set(rows.filter((r) => r.discord_id && !r.discord_nome).map((r) => String(r.discord_id)))].slice(0, TETO_NOMES);
  if (!ids.length) return;
  try {
    const { nomeDoDevNoDiscord } = await import('../teste.js');
    for (const id of ids) {
      const nome = await nomeDoDevNoDiscord(env, id);
      if (!nome) continue;
      await env.DB.prepare('UPDATE qa_tickets SET discord_nome = ? WHERE discord_id = ? AND discord_nome IS NULL').bind(nome, id).run();
      for (const r of rows) if (String(r.discord_id) === id && !r.discord_nome) r.discord_nome = nome;
    }
  } catch (e) {}
}

/* Um cartão da pílula (com o ticket de QA junto, quando o tem) na forma que
   a app e a camada do back office leem.
   Recebe: r — a linha do SELECT de listarTickets.
   Devolve: o item {id (o do ticket, ou a chave do cartão sem ticket),
   cartao ('KAN-N'), ticket (bool: tem ticket de QA), tipo (o do cartão:
   epico, historia, tarefa, subtarefa, erro), pedido (bool: é de um pedido
   de uma pessoa), titulo, body (a descrição do cartão; '' num pedido),
   prioridade (1 a 5), status (o id da coluna do cartão), severity (a do
   ticket, ou null), context (objeto ou null), imagem (bool), anexos (quantos
   o cartão tem, KAN-165; 0 num pedido), resolution,
   resolved_at, created_at, updated_at, autor} e, num subticket (KAN-N-X,
   KAN-162), sub (o X) e pai ({cartao, titulo}); em Para depois, veioDe (a
   coluna de onde veio da última vez: de Human Tests, quem testa devolve-o
   lá, KAN-171); num pai virtual (com subtickets vivos, lib/kanban.js:PAI_VIRTUAL),
   virtual: true — a pílula mostra-o como o contentor dos filhos, não como uma linha.
   O resolved_at de um cartão sem ticket é o concluido_at, ou, em Human
   Tests, a última alteração; o updated_at é o maior do cartão e do ticket.
   O autor é o do ticket — com discord: {id, nome} quando veio de uma conta
   de teste (a conta do Discord que pediu o /test), null nas outras —, ou,
   sem ticket, o relator do cartão; num pedido, ninguém (o nome vazio). */
function itemParaFora(r) {
  const temTicket = !!r.id;
  const pedido = !temTicket && !!r.de_pedido;
  let contexto = null;
  try { contexto = temTicket && r.context ? JSON.parse(r.context) : null; } catch (e) { contexto = null; }
  const chave = chaveDe(r.numero);
  const resolvido = r.coluna_id === 'human-tests' || !!r.fim;
  return {
    id: temTicket ? r.id : chave,
    cartao: chave,
    ticket: temTicket,
    tipo: r.tipo || 'tarefa',
    pedido,
    titulo: r.titulo || '',
    body: pedido ? '' : r.descricao || '',
    prioridade: Number(r.prioridade) || 3,
    status: r.coluna_id,
    severity: (temTicket && r.severity) || null,
    context: contexto,
    imagem: temTicket && !!r.image_key,
    anexos: pedido ? 0 : Number(r.n_anexos) || 0,
    resolution: (temTicket && r.resolution) || null,
    resolved_at: temTicket ? r.resolved_at || null : resolvido ? r.concluido_at || r.k_mudado || null : null,
    created_at: temTicket ? r.created_at : r.k_criado,
    updated_at: Math.max(Number(r.k_mudado) || 0, Number(r.updated_at) || 0),
    autor: temTicket
      ? {
        id: r.user_id, nome: r.name || '', email: r.email || '',
        discord: r.discord_id ? { id: r.discord_id, nome: r.discord_nome || '' } : null,
      }
      : pedido ? { id: '', nome: '', email: '', discord: null }
        : { id: r.relator_id || '', nome: r.relator_nome || r.relator_id || '', email: '', discord: null },
    ...(r.sub != null && r.pai_numero != null ? { sub: r.sub, pai: { cartao: chaveDe(r.pai_numero), titulo: r.pai_titulo || '' } } : {}),
    ...(r.veio_de ? { veioDe: r.veio_de } : {}),
    ...(r.pai_virtual ? { virtual: true } : {}),
  };
}

/* Apaga de vez os tickets removidos há mais de 24 h, com a captura de cada
   um no R2 — primeiro o R2, depois a linha: se o R2 falhar, a linha fica e a
   próxima passagem tenta de novo. Corre de passagem no POST e no GET; uma
   falha aqui nunca deita abaixo o pedido que a trouxe.
   Recebe: env — o ambiente do worker (D1 em env.DB, R2 em env.FILES).
   Devolve: promessa de quantos tickets saíram (0 também quando falha). */
async function limparRemovidos(env) {
  try {
    const limite = now() - GUARDA_REMOVIDO;
    const velhos = (
      await env.DB.prepare(
        `SELECT id, image_key FROM qa_tickets
          WHERE removed_at IS NOT NULL AND removed_at < ? LIMIT ?`
      ).bind(limite, LOTE_LIMPEZA).all()
    ).results;
    if (!velhos.length) return 0;
    const chaves = velhos.map((r) => r.image_key).filter(Boolean);
    if (chaves.length) await env.FILES.delete(chaves);
    const ids = velhos.map((r) => r.id);
    // os ? são um por id; os valores vão todos pelo bind
    const r = await env.DB.prepare(
      `DELETE FROM qa_tickets WHERE removed_at < ? AND id IN (${ids.map(() => '?').join(', ')})`
    ).bind(limite, ...ids).run();
    return (r && r.meta && r.meta.changes) || 0;
  } catch (e) {
    return 0;
  }
}

/* DELETE /api/qa/:id: remoção branda — fica com removed_at, sai da lista e
   espera 24 h pelo Anular (reporTicket) antes de se apagar de vez. O cartão
   dele no kanban sai com ele, com o mesmo removed_at e a linha «removido»
   assinada por quem removeu (lib/kanban.js:cartaoSaiComOTicket): o ticket e
   o cartão são a mesma coisa nos dois sítios. O ticket muda primeiro; uma
   falha do kanban não o desfaz (passosNoKanban).
   Recebe: env — o ambiente do worker (D1 em env.DB); id — o id do ticket;
   quem — {id, nome} de quem remove (autorDoComentario).
   Devolve: promessa da Response {ok}, ou 404 se não existe ou já foi removido. */
async function removerTicket(env, id, quem) {
  const vivo = await env.DB.prepare('SELECT id FROM qa_tickets WHERE id = ? AND removed_at IS NULL').bind(id).first();
  if (!vivo) return naoExiste();
  const t = now();
  await env.DB.prepare('UPDATE qa_tickets SET removed_at = ?, updated_at = ? WHERE id = ? AND removed_at IS NULL').bind(t, t, id).run();
  await passosNoKanban(env, cartaoSaiComOTicket(id, quem, t), 'o cartão do ticket de QA ' + id + ' não saiu com ele');
  return json({ ok: true });
}

/* POST /api/qa/:id/repor: o Anular de uma remoção — o ticket volta à lista
   como estava, e o cartão que saiu com ele volta ao kanban
   (lib/kanban.js:cartaoVoltaComOTicket, o do mesmo removed_at). Um removido
   há mais de 24 h já não volta (é como se tivesse sido apagado, mesmo que a
   limpeza ainda não tenha passado); um que nunca foi removido responde ok
   sem mudar nada.
   Recebe: env — o ambiente do worker (D1 em env.DB); id — o id do ticket;
   quem — {id, nome} de quem repõe.
   Devolve: promessa da Response {ok}, ou 404 se não existe. */
async function reporTicket(env, id, quem) {
  const t = now();
  const antes = await env.DB.prepare('SELECT removed_at FROM qa_tickets WHERE id = ?').bind(id).first();
  if (!antes) return naoExiste();
  if (antes.removed_at == null) return json({ ok: true });
  if (antes.removed_at < t - GUARDA_REMOVIDO) return naoExiste();
  await env.DB.prepare('UPDATE qa_tickets SET removed_at = NULL, updated_at = ? WHERE id = ? AND removed_at = ?').bind(t, id, antes.removed_at).run();
  await passosNoKanban(env, cartaoVoltaComOTicket(id, antes.removed_at, quem, t), 'o cartão do ticket de QA ' + id + ' não voltou com ele');
  return json({ ok: true });
}

/* POST /api/qa/:id/mover {coluna} e POST /api/qa/:id/reabrir (a A fazer):
   o ticket passa a outra coluna do kanban, e o cartão vai com ele (criado
   nessa coluna, se o ticket ainda não tinha). A resolution fica — quem pegar
   outra vez no ticket vê o que já se tentou (a app mostra-a como «Resolução
   anterior»); o resolved_at acompanha a coluna (lib/kanban.js:ticketQaNaColuna).
   Recebe: env — o ambiente do worker (D1 em env.DB); id — o id do ticket;
   coluna — o id da coluna (do corpo, por validar).
   Devolve: promessa da Response {ok}, 400 com uma coluna que o kanban não
   tem, ou 404 se o ticket não existe ou foi removido. */
async function moverTicket(env, id, coluna) {
  const col = eIdDeColuna(coluna) ? await env.DB.prepare('SELECT id FROM kanban_colunas WHERE id = ?').bind(coluna).first() : null;
  if (!col) return err(400, 'Essa coluna não existe no kanban.');
  const t = now();
  const p = ticketQaNaColuna(id, col.id, t);
  const r = await env.DB.prepare(p.sql).bind(...p.params).run();
  if (!r.meta.changes) return naoExiste();
  const q = await env.DB.prepare('SELECT body, severity FROM qa_tickets WHERE id = ?').bind(id).first();
  await kanbanDoTicket(env, {
    tipo: 'qa', id, estado: col.id, agora: t,
    novo: { uuid: crypto.randomUUID(), ...cartaoDoTicketQa({ id, body: q.body, severity: q.severity }) },
  });
  return json({ ok: true });
}

/* Quem assina um comentário no cartão de um ticket: a pessoa do Discord
   quando a há — a da sessão de equipa no back office, ou a que pediu o /test
   numa conta de teste —, com o id do Discord, como o kanban assina os
   comentários de quem lá escreve (rotas/kanban.js:quem): a mesma pessoa é a
   mesma autora na pílula e no kanban, e lá muda e remove os seus. Sem
   Discord (uma conta normal do dev), a conta, com o nome (ou o email).
   Recebe: autor — o de autorDaConta ou o do rotasQaDaEquipa ({id,
   discordId, discordNome}); me — o utilizador da sessão (null no back office).
   Devolve: {id, nome}. */
export function autorDoComentario(autor, me) {
  if (autor && autor.discordId) {
    const id = String(autor.discordId);
    return { id, nome: autor.discordNome ? String(autor.discordNome) : 'Discord ' + id };
  }
  return { id: String((autor && autor.id) || (me && me.id) || '?'), nome: String((me && (me.name || me.email)) || '') };
}

/* Um comentário do cartão na forma que a pílula lê.
   Recebe: c — a linha de kanban_comentarios; eu — o id de quem pede (autorDoComentario).
   Devolve: {id, autor: {id, nome}, texto, created_at, updated_at, meu}. */
function comentarioParaFora(c, eu) {
  return {
    id: c.id, autor: { id: c.autor_id, nome: c.autor_nome || '' }, texto: c.texto,
    created_at: c.created_at, updated_at: c.updated_at, meu: c.autor_id === eu,
  };
}

/* POST /api/qa/:id/comentarios {texto}: um comentário de quem testa no
   ticket. Fica no cartão do ticket no kanban (os comentários do ticket são
   os do cartão; o cartão nasce se o ticket ainda não o tinha) e o ticket, com
   o cartão, passa a A fazer (fica, se já está em A fazer ou em Auto Tests),
   numa transação só (lib/kanban.js:passosDoComentarioQa,
   lib/kanban.js:colunaDoComentarioQa): é o sinal de que há o que responder,
   e quem programa responde ao resolver (scripts/qa.mjs resolver, cuja nota
   entra como comentário). O texto é aparado, com as mudanças de linha, e tem
   de 1 a 4000 caracteres. Trava aos 60 por hora por pessoa. Com o cartão
   removido do kanban o comentário não teria onde ficar: 409, e o ticket fica
   onde está. No ticket de um pai virtual (o cartão com subtickets vivos), o
   comentário devolve os filhos (comentarNoPai): os subtickets em Human Tests
   voltam a A fazer, e o pai e o ticket seguem-nos.
   Recebe: env — o ambiente do worker (D1 em env.DB); request — o pedido, com
   o corpo {texto, anexos?} (textoDoComentario: só com anexos, a frase que o
   diz); id — o id do ticket; quem — {id, nome} (autorDoComentario).
   Devolve: promessa da Response — 201 {ok, coluna (a do ticket depois), comentario}, 404 sem o
   ticket, 429 com o travão, 400 sem texto ou com texto longo de mais, 409
   com o cartão removido. */
async function comentarTicket(env, request, id, quem) {
  const q = await env.DB.prepare(
    `SELECT q.id, q.body, q.severity, q.status,
            (SELECT COUNT(*) FROM kanban_cartoes k WHERE k.origem_tipo = 'qa' AND k.origem_id = q.id) AS cartoes,
            (SELECT COUNT(*) FROM kanban_cartoes k WHERE k.origem_tipo = 'qa' AND k.origem_id = q.id AND k.removed_at IS NULL) AS vivos,
            (SELECT k.id FROM kanban_cartoes k WHERE k.origem_tipo = 'qa' AND k.origem_id = q.id AND k.removed_at IS NULL AND ${sqlEPaiVirtual('k')} LIMIT 1) AS pai_virtual_id,
            (SELECT 'KAN-' || k.numero FROM kanban_cartoes k WHERE k.origem_tipo = 'qa' AND k.origem_id = q.id AND k.removed_at IS NULL AND ${sqlEPaiVirtual('k')} LIMIT 1) AS pai_virtual_chave
       FROM qa_tickets q WHERE q.id = ? AND q.removed_at IS NULL`
  ).bind(id).first();
  if (!q) return naoExiste();
  if (!(await rateLimit(env, 'qa-comentario:' + quem.id, TETO_COMENTARIOS_HORA, 3600))) {
    return err(429, 'Já comentaste muitas vezes seguidas. Espera um pouco.');
  }
  const lido = textoDoComentario(await body(request));
  if (lido.recusa) return lido.recusa;
  const texto = lido.texto;
  if (q.cartoes > 0 && !q.vivos) return err(409, 'O cartão deste ticket foi removido do kanban. Repõe-o lá para poderes comentar.');
  const uuid = crypto.randomUUID(), agora = now();
  // o ticket de um pai virtual: o comentário devolve os filhos, e o pai (com o ticket) segue-os
  if (q.pai_virtual_id) return comentarNoPai(env, { id: q.pai_virtual_id, chave: q.pai_virtual_chave }, quem, texto, uuid, agora);
  const passos = passosDoComentarioQa({
    ticket: { id: q.id, body: q.body, severity: q.severity, status: q.status }, autor: quem, texto, uuid, cartaoUuid: crypto.randomUUID(), agora,
  });
  await env.DB.batch(passos.map((p) => env.DB.prepare(p.sql).bind(...p.params)));
  return json({
    ok: true, coluna: colunaDoComentarioQa(q.status),
    comentario: comentarioParaFora({ id: uuid, autor_id: quem.id, autor_nome: quem.nome, texto, created_at: agora, updated_at: agora }, quem.id),
  }, 201);
}

/* GET /api/qa/:id/comentarios: a conversa do ticket — os comentários do
   cartão dele no kanban, sem os removidos, do mais antigo para o mais
   recente, até 500, com os anexos de cada um, e os anexos do cartão
   (conversaDoCartao). Vêm à parte da lista (o GET /api/qa não os traz): só
   a janela de um ticket os pede. Sem cartão, as listas vazias.
   Recebe: env — o ambiente do worker (D1 em env.DB); id — o id do ticket;
   quem — {id, nome} de quem pede (para o meu).
   Devolve: promessa da Response {comentarios: [...], anexos: [...]}, ou 404 sem o ticket. */
async function lerComentarios(env, id, quem) {
  const q = await env.DB.prepare('SELECT id FROM qa_tickets WHERE id = ? AND removed_at IS NULL').bind(id).first();
  if (!q) return naoExiste();
  const k = await cartaoDoTicket(env, id);
  return json(k ? await conversaDoCartao(env, k.id, quem) : { comentarios: [], anexos: [] });
}

/* A resposta ao comentário que não está no ticket: não existe, foi
   removido, é de outro ticket ou o id nem tem forma — os quatro respondem igual.
   Recebe: nada.
   Devolve: a Response 404. */
function comentarioQueNaoExiste() {
  return err(404, 'Esse comentário já não existe neste ticket.');
}

/* DELETE /api/qa/:id/comentarios/:comentario (KAN-221: «Devo poder apagar
   um comentário meu num ticket»), num ticket ou num cartão sem ticket, na
   pílula e no back office: remove, brando (removed_at), um comentário vivo
   deste cartão, e só quem o escreveu (o mesmo autorDoComentario que o
   assinou: o Discord quando o há, senão a conta), como o kanban
   (rotas/kanban.js:removerComentario). Os anexos que vieram com ele saem
   da conversa com ele (conversaDoCartao) e deixam de se servir
   (servirAnexoDaPilula). A coluna do cartão e do ticket não muda. A linha
   do rasto (audit_log, 'kanban.comentario.remover', a mesma do kanban, com
   «(pílula)» no detalhe) e a remoção vão no mesmo lote, presas ao
   comentário ainda vivo: dois pedidos ao mesmo tempo escrevem uma linha só.
   Recebe: env; cartaoId — o id do cartão; comentarioId — o id do
   comentário (do caminho, por validar); quem — {id, nome}
   (autorDoComentario); papel — o do rasto (papelDoRasto).
   Devolve: promessa da Response {ok}, 404 (o comentário não está neste
   cartão, ou já foi removido) ou 403 (de outra pessoa). */
async function removerComentario(env, cartaoId, comentarioId, quem, papel) {
  const c = ID_DO_COMENTARIO.test(String(comentarioId || '')) ? await env.DB.prepare(
    `SELECT c.id, c.autor_id, c.texto, k.numero FROM kanban_comentarios c JOIN kanban_cartoes k ON k.id = c.cartao_id
      WHERE c.id = ? AND c.cartao_id = ? AND c.removed_at IS NULL`
  ).bind(comentarioId, cartaoId).first() : null;
  if (!c) return comentarioQueNaoExiste();
  if (String(c.autor_id) !== String(quem.id)) return err(403, 'Só quem escreveu o comentário o pode remover.');
  const agora = now(), texto = String(c.texto || '');
  const detalhe = (texto.length > 120 ? texto.slice(0, 119) + '…' : texto) + ' (pílula)';
  const r = await env.DB.batch([
    env.DB.prepare(
      "INSERT INTO audit_log (at, quem, nome, papel, acao, alvo, detalhe) SELECT ?, ?, ?, ?, 'kanban.comentario.remover', ?, ? FROM kanban_comentarios WHERE id = ? AND removed_at IS NULL"
    ).bind(agora, String(quem.id), String(quem.nome || ''), String(papel || 'utilizador'), chaveDe(c.numero), detalhe, c.id),
    env.DB.prepare('UPDATE kanban_comentarios SET removed_at = ? WHERE id = ? AND removed_at IS NULL').bind(agora, c.id),
  ]);
  if (!(r && r[1] && r[1].meta && r[1].meta.changes)) return comentarioQueNaoExiste();
  return json({ ok: true });
}

/* PUT /api/qa/:id/imagem: a captura de ecrã de um ticket, com o corpo em
   bytes. Só PNG, JPEG ou WebP — pelo Content-Type e pelos próprios bytes
   (tipoDaImagem), para nunca se servir outra coisa com cara de imagem — e
   até 3 MB. Grava no R2 em qa/<id> (uma segunda substitui a primeira) e só
   depois marca o image_key na linha.
   Recebe: env — o ambiente do worker (D1 em env.DB, R2 em env.FILES);
   request — o pedido, com os bytes no corpo; id — o id do ticket.
   Devolve: promessa da Response {ok}, ou 404 (ticket), 415 (tipo), 413
   (tamanho) ou 400 (vazia). */
async function gravarImagem(env, request, id) {
  const linha = await env.DB.prepare('SELECT id FROM qa_tickets WHERE id = ? AND removed_at IS NULL').bind(id).first();
  if (!linha) return naoExiste();
  const dito = String(request.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase();
  if (!TIPOS_IMAGEM.includes(dito)) return err(415, 'A captura tem de ser uma imagem PNG, JPEG ou WebP.');
  const tamanhoDito = Number(request.headers.get('Content-Length') || 0);
  if (tamanhoDito > MAX_IMAGEM) return err(413, 'A captura é grande de mais (máx. 3 MB).');
  const corpo = await lerAte(request, MAX_IMAGEM);
  if (!corpo) return err(413, 'A captura é grande de mais (máx. 3 MB).');
  if (!corpo.byteLength) return err(400, 'A captura chegou vazia.');
  const tipo = tipoDaImagem(corpo);
  if (!tipo) return err(415, 'A captura tem de ser uma imagem PNG, JPEG ou WebP.');
  const chave = 'qa/' + id;
  await env.FILES.put(chave, corpo, { httpMetadata: { contentType: tipo } });
  await env.DB.prepare('UPDATE qa_tickets SET image_key = ?, updated_at = ? WHERE id = ?')
    .bind(chave, now(), id).run();
  return json({ ok: true });
}

/* GET /api/qa/:id/imagem: os bytes da captura, com o tipo lido dos próprios
   bytes, sem cache (private, no-store) e na caixa de areia dos anexos
   (CSP_ANEXO, nosniff).
   Recebe: env — o ambiente do worker (D1 em env.DB, R2 em env.FILES); id —
   o id do ticket.
   Devolve: promessa da Response com a imagem, ou 404 sem ticket ou sem imagem. */
async function servirImagem(env, id) {
  const linha = await env.DB.prepare(
    'SELECT image_key FROM qa_tickets WHERE id = ? AND removed_at IS NULL'
  ).bind(id).first();
  if (!linha || !linha.image_key) return err(404, 'Este ticket não tem captura.');
  const obj = await env.FILES.get(linha.image_key);
  if (!obj) return err(404, 'Este ticket não tem captura.');
  const corpo = new Uint8Array(await new Response(obj.body).arrayBuffer());
  return new Response(corpo, {
    headers: {
      'Content-Type': tipoDaImagem(corpo) || 'application/octet-stream',
      'Content-Length': String(corpo.byteLength),
      'Cache-Control': 'private, no-store',
      // o index.js deixa passar este valor exato pelo harden (PODE_APERTAR)
      'Content-Security-Policy': CSP_ANEXO,
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
