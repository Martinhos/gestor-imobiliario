/* Os objetivos da equipa e os roadmaps no servidor: as rotas /api/equipa/objetivos.
   --------------------------------------------------------------------------------
   Cada pessoa da equipa define objetivos no back office e pede ao Claude o
   roadmap de cada um (migrations-equipa/0001_objetivos.sql): passos abrangentes, em
   árvore (até lib/objetivos.js:MAX_NIVEIS níveis), ligados pelo que depende
   de quê, com datas quando o objetivo tem data-alvo. O Claude escreve os
   roadmaps pedidos com scripts/objetivos.mjs; aqui escreve-se o resto (o
   objetivo, os passos à mão, o feito, o pedido ao Claude).

   Existe nos dois back offices, com e sem env.ENV_NAME, e os dois leem e
   escrevem na mesma base: a da equipa (env.EQUIPA_DB, gestor-imobiliario-
   equipa), sempre por baseDosObjetivos. Os objetivos são de cada pessoa, e não
   de cada ambiente (a decisão do Martinho, 2026-12-18, KAN-555): o que alguém
   escreve no back office da produção aparece no do dev, e ao contrário. Entra
   quem tem um papel da equipa (lib/papeis.js:PAPEIS); «cada um vê os seus»:
   um objetivo é do dono (dono_id, o id de equipa de
   lib/equipa-membros.js:idDeEquipa) e só o dono e o master o veem e mexem. A qualquer outra pessoa, todas as rotas de um objetivo que
   não é dela respondem 404 «Esse objetivo não existe.», como se não
   existisse, e a lista não o mostra.

   As regras (tetos, datas, intervalos, dependências, níveis, o estado de um
   passo e o progresso) vêm de lib/objetivos.js, as mesmas do script; uma
   recusa de lá traz {status, frase, campo} e sai como {error, campo}.

   Toda a escrita vai primeiro ao audit_log (objetivos.<ação>, com o id do
   objetivo como alvo), e sem rasto não se escreve. O rasto fica na base do
   ambiente onde se fez (env.DB, lib/auditoria.js:auditar): a base da equipa
   não tem audit_log. Por isso o nome de quem escreveu um passo vai no próprio
   passo (autor_nome), e não numa consulta ao rasto. O detalhe leva só ids e
   os nomes dos campos mudados, nunca o título, a descrição nem a nota: os
   objetivos são privados de quem os escreve.

   As leituras gastam um número fixo de consultas, seja qual for o número de
   passos (docs/armadilhas.md «A D1 tem um teto de consultas por invocação»):
   um objetivo são três (o objetivo, os passos vivos, as ligações entre
   vivos); a lista são duas (os objetivos, os passos vivos de todos eles).
   As listas de ids vão num parâmetro só, por json_each.

   Remover é brando (removed_at), para o Anular: um passo removido leva os
   descendentes vivos com o mesmo instante, e o repor devolve os desse
   instante. As ligações ficam na tabela e só saem entre passos vivos. */

import { json, err, body, badId, now } from '../lib/http.js';
import { auditar } from '../lib/auditoria.js';
import { PAPEIS, comoLista } from '../lib/papeis.js';
import {
  recusa, hojeEmLisboa, confereTexto, confereTitulo, confereData, confereIntervalo, confereDependencias, nivelDoFilho,
  estadoDoPasso, progresso, etiquetasValidas, lerEtiquetas, termosDaPesquisa, casaPesquisa, MAX_DESCRICAO, MAX_NOTA, MAX_PEDIDO,
  MAX_NIVEIS, MAX_PASSOS, MAX_OBJETIVOS, MAX_PESQUISA, PASSO_POSICAO,
} from '../lib/objetivos.js';

// O começo de todos os caminhos daqui.
const BASE = '/api/equipa/objetivos';
// O autor dos passos que o Claude escreve (scripts/objetivos.mjs).
const CLAUDE = { id: 'claude', nome: 'Claude' };
// O que se responde a quem pede um objetivo que não existe, foi removido ou não é seu.
const NAO_HA_OBJETIVO = 'Esse objetivo não existe.';
// O mesmo para um passo.
const NAO_HA_PASSO = 'Esse passo não existe.';

// As colunas de um passo, como saem; o nome do autor resolve-se na mesma consulta
// (o dono, o Claude ou quem pede, pelo nome de agora; outro master, pelo nome
// com que o escreveu, guardado no passo).
const SQL_PASSOS = 'SELECT p.id, p.pai_id, p.titulo, p.nota, p.inicio, p.fim, p.feito_at, p.posicao, p.autor_id,' +
  ' CASE WHEN p.autor_id = o.dono_id THEN o.dono_nome WHEN p.autor_id = ? THEN ? WHEN p.autor_id = ? THEN ?' +
  ' ELSE p.autor_nome END AS autor_nome,' +
  ' p.detalhe_pedido_at, p.detalhe_pedido_nota, p.created_at, p.updated_at' +
  ' FROM objetivos_passos p JOIN objetivos o ON o.id = p.objetivo_id' +
  ' WHERE p.objetivo_id = ? AND p.removed_at IS NULL' +
  ' ORDER BY p.pai_id IS NOT NULL, p.pai_id, p.posicao, p.created_at, p.id';

// As ligações de um objetivo, só entre passos vivos.
const SQL_LIGACOES = 'SELECT l.passo_id, l.depende_de FROM objetivos_ligacoes l' +
  ' JOIN objetivos_passos a ON a.id = l.passo_id AND a.removed_at IS NULL' +
  ' JOIN objetivos_passos b ON b.id = l.depende_de AND b.removed_at IS NULL' +
  ' WHERE l.objetivo_id = ? ORDER BY l.passo_id, l.depende_de';

/* As rotas dos objetivos (/api/equipa/objetivos…), chamadas de
   equipa-api.js:rotasEquipaApi antes do portão das categorias: os objetivos
   são de toda a equipa, seja qual for o cargo. Com e sem env.ENV_NAME; sem um
   papel da equipa, 403. As recusas da validação saem como {error, campo}.
   Recebe: c — o contexto do pedido ({ env, request, path, method, url, eu, ctx }),
   com a sessão de equipa em eu já verificada.
   Devolve: promessa da Response, ou de null quando o caminho não é daqui (ou
   é, mas nenhuma rota casa: quem chama responde 404). */
export async function rotasObjetivos(c) {
  const { env, request, method, path } = c;
  const eu = c.eu;
  if (path !== BASE && !path.startsWith(BASE + '/')) return null;
  if (!temPapel(eu)) return err(403, 'Os objetivos são da equipa: o teu cargo não os abre.');
  // sem a base da equipa não se cai para a do ambiente: os objetivos voltavam a ficar divididos
  if (!baseDosObjetivos(env)) return err(503, 'Os objetivos estão sem a base da equipa: falta a ligação EQUIPA_DB no wrangler.toml.');
  const seg = path.slice(BASE.length).split('/').filter(Boolean).map(descodificar);
  try {
    return await encaminhar(env, request, method, eu, seg);
  } catch (e) {
    if (!e || !e.recusa) throw e;
    const r = e.recusa;
    return json(r.campo ? { error: r.frase, campo: r.campo } : { error: r.frase }, r.status);
  }
}

/* Escolhe a rota pelo caminho (já sem /api/equipa/objetivos) e pelo método.
   Recebe: env; request; method; eu — a sessão de equipa; seg — os pedaços do
   caminho, descodificados.
   Devolve: promessa da Response, ou de null quando nenhuma rota casa. */
async function encaminhar(env, request, method, eu, seg) {
  const [id, a, pid, d] = seg;
  if (seg.length > 4) return null;
  if (!id) {
    if (method === 'GET') return listar(env, eu, new URL(request.url).searchParams.get('q'));
    if (method === 'POST') return criarObjetivo(env, request, eu);
    return null;
  }
  if (seg.length === 1) {
    if (method === 'GET') return lerUm(env, eu, id);
    if (method === 'PATCH') return editarObjetivo(env, request, eu, id);
    if (method === 'DELETE') return removerObjetivo(env, eu, id);
    return null;
  }
  if (seg.length === 2) {
    if (a === 'repor') return method === 'POST' ? reporObjetivo(env, eu, id) : null;
    if (a === 'pedido') {
      if (method === 'POST') return pedirRoadmap(env, request, eu, id);
      if (method === 'DELETE') return cancelarRoadmap(env, eu, id);
      return null;
    }
    if (a === 'passos') return method === 'POST' ? criarPasso(env, request, eu, id) : null;
    return null;
  }
  if (a !== 'passos') return null;
  if (seg.length === 3) {
    if (method === 'PATCH') return editarPasso(env, request, eu, id, pid);
    if (method === 'DELETE') return removerPasso(env, eu, id, pid);
    return null;
  }
  if (d === 'repor') return method === 'POST' ? reporPasso(env, eu, id, pid) : null;
  if (d === 'pedido') {
    if (method === 'POST') return pedirDetalhe(env, request, eu, id, pid);
    if (method === 'DELETE') return cancelarDetalhe(env, eu, id, pid);
  }
  return null;
}

/* --------------------------------- peças --------------------------------- */

/* A base onde vivem os objetivos: a da equipa (a ligação EQUIPA_DB, a mesma
   nos dois ambientes), e nunca a do ambiente (env.DB, onde ficam o rasto e as
   tabelas antigas da 0039, sem uso). Todas as consultas daqui passam por ela.
   Recebe: env — o ambiente do worker.
   Devolve: a ligação D1, ou null quando o worker não a tem. */
export function baseDosObjetivos(env) {
  return (env && env.EQUIPA_DB) || null;
}

/* Um pedaço do caminho descodificado; um % mal formado fica como veio (e
   depois não casa com nada).
   Recebe: s — o pedaço.
   Devolve: o texto. */
function descodificar(s) {
  try { return decodeURIComponent(s); } catch (e) { return s; }
}

/* Se a sessão tem um dos papéis da equipa.
   Recebe: eu — a sessão de equipa (papeis ou papel).
   Devolve: booleano. */
function temPapel(eu) {
  return comoLista(eu && (eu.papeis || eu.papel)).some((p) => PAPEIS.indexOf(p) > -1);
}

/* Se a sessão é do master (vê e mexe nos objetivos de todos).
   Recebe: eu — a sessão de equipa.
   Devolve: booleano. */
function eMaster(eu) {
  return comoLista(eu && (eu.papeis || eu.papel)).indexOf('master') > -1;
}

/* Quem age, como fica no objetivo e nos passos.
   Recebe: eu — a sessão de equipa.
   Devolve: {id: o id de equipa (o do Discord, ou membro:<id>), nome}. */
function quem(eu) {
  return { id: String((eu && eu.discordId) || '?'), nome: String((eu && eu.nome) || '') };
}

/* A resposta quando a auditoria não escreveu: sem rasto, os objetivos não se mexem.
   Recebe: nada.
   Devolve: a Response 500. */
function semRasto() {
  return err(500, 'A auditoria não está a escrever — sem rasto não se mexe nos objetivos.');
}

/* Escreve a linha do rasto de uma escrita: o id do objetivo como alvo e, no
   detalhe, só ids e nomes de campos (nunca o título nem a nota).
   Recebe: env; eu; acao — o que vem depois de 'objetivos.'; objetivoId; detalhe (opcional).
   Devolve: promessa de true quando ficou escrita. */
function rasto(env, eu, acao, objetivoId, detalhe) {
  return auditar(env, eu, 'objetivos.' + acao, objetivoId, detalhe || null);
}

/* O corpo do pedido como objeto, ou a recusa.
   Recebe: request — o pedido; vazioServe — true quando um corpo vazio vale {}
   (os pedidos ao Claude, em que a nota é opcional).
   Devolve: promessa do objeto. Lança a recusa 400 quando não é um objeto JSON. */
async function corpoObjeto(request, vazioServe) {
  const b = await body(request);
  if (b == null && vazioServe) return {};
  if (!b || typeof b !== 'object' || Array.isArray(b)) throw recusa('O pedido tem de levar um objeto JSON.');
  return b;
}

/* Se o corpo traz o campo (mesmo com null).
   Recebe: b — o corpo; campo — o nome.
   Devolve: booleano. */
function tem(b, campo) {
  return Object.prototype.hasOwnProperty.call(b, campo);
}

/* Uma data-alvo que se escreve agora: um dia que exista e que não tenha passado.
   Recebe: v — o valor do corpo; hoje — 'AAAA-MM-DD' (Lisboa).
   Devolve: null ou o dia. Lança a recusa no campo data_alvo. */
function dataAlvoNova(v, hoje) {
  const d = confereData(v, 'data_alvo');
  if (d && d < hoje) throw recusa('A data-alvo já passou: escolhe hoje ou um dia mais à frente.', 'data_alvo');
  return d;
}

/* -------------------------------- leituras -------------------------------- */

/* A linha de um objetivo que a sessão pode ver: o dono ou o master. Um id sem
   forma, um que não existe, um removido (salvo comRemovido) e um de outra
   pessoa dão todos null, para a resposta ser a mesma.
   Recebe: env; eu; id; comRemovido — true para aceitar um removido (o repor).
   Devolve: promessa da linha de objetivos, ou null. */
async function objetivoVisivel(env, eu, id, comRemovido) {
  if (badId(id)) return null;
  const o = await baseDosObjetivos(env).prepare('SELECT * FROM objetivos WHERE id = ?').bind(id).first();
  if (!o) return null;
  if (o.removed_at != null && !comRemovido) return null;
  if (o.dono_id !== quem(eu).id && !eMaster(eu)) return null;
  return o;
}

/* Os passos vivos de um objetivo (todos os níveis) e as ligações entre eles:
   duas consultas, seja qual for o número de passos.
   Recebe: env; eu — quem lê (para o nome dos passos que escreveu); id — o do objetivo.
   Devolve: promessa de {passos: [linhas], ligacoes: [{passo_id, depende_de}]}. */
async function arvoreDe(env, eu, id) {
  const q = quem(eu);
  const [p, l] = await Promise.all([
    baseDosObjetivos(env).prepare(SQL_PASSOS).bind(CLAUDE.id, CLAUDE.nome, q.id, q.nome, id).all(),
    baseDosObjetivos(env).prepare(SQL_LIGACOES).bind(id).all(),
  ]);
  return { passos: p.results || [], ligacoes: l.results || [] };
}

/* Um passo como sai na API (a forma Passo do contrato).
   Recebe: p — a linha de SQL_PASSOS.
   Devolve: {id, pai_id, titulo, nota, inicio, fim, feito_at, posicao, autor, detalhe_pedido, created_at, updated_at}. */
function passoParaFora(p) {
  return {
    id: p.id, pai_id: p.pai_id || null, titulo: p.titulo, nota: p.nota || '', inicio: p.inicio || null, fim: p.fim || null,
    feito_at: p.feito_at == null ? null : p.feito_at, posicao: p.posicao,
    autor: { id: p.autor_id, nome: p.autor_nome || '' },
    detalhe_pedido: p.detalhe_pedido_at == null ? null : { at: p.detalhe_pedido_at, nota: p.detalhe_pedido_nota || '' },
    created_at: p.created_at, updated_at: p.updated_at,
  };
}

/* O resumo de um objetivo (a forma Resumo do contrato), com as contas feitas
   pelas regras da lib sobre os passos vivos.
   Recebe: o — a linha de objetivos; passos — os passos vivos dele ({pai_id,
   feito_at, inicio, fim}); hoje — 'AAAA-MM-DD'.
   Devolve: {id, titulo, descricao, data_alvo, etiquetas, dono, pedido, progresso, atrasados, passos, created_at, updated_at}. */
function resumoDe(o, passos, hoje) {
  return {
    id: o.id, titulo: o.titulo, descricao: o.descricao || '', data_alvo: o.data_alvo || null,
    etiquetas: lerEtiquetas(o.etiquetas),
    dono: { id: o.dono_id, nome: o.dono_nome || '' },
    pedido: o.pedido_at == null ? null : { at: o.pedido_at, nota: o.pedido_nota || '' },
    progresso: progresso(passos.filter((p) => !p.pai_id)),
    atrasados: passos.filter((p) => estadoDoPasso(p, hoje) === 'atrasado').length,
    passos: passos.length,
    created_at: o.created_at, updated_at: o.updated_at,
  };
}

/* O objetivo inteiro (a forma Objetivo do contrato): três consultas, seja qual
   for o número de passos.
   Recebe: env; eu; id — o do objetivo (já se sabe que a sessão o vê).
   Devolve: promessa do Objetivo, ou null quando entretanto desapareceu. */
async function objetivoInteiro(env, eu, id) {
  const [o, arvore] = await Promise.all([
    baseDosObjetivos(env).prepare('SELECT * FROM objetivos WHERE id = ? AND removed_at IS NULL').bind(id).first(),
    arvoreDe(env, eu, id),
  ]);
  if (!o) return null;
  const hoje = hojeEmLisboa();
  return Object.assign(resumoDe(o, arvore.passos, hoje), {
    passos: arvore.passos.map(passoParaFora), ligacoes: arvore.ligacoes, hoje,
  });
}

/* A resposta com o objetivo inteiro, e o que mais se juntar.
   Recebe: env; eu; id; extra (opcional) — campos a juntar à resposta; status (opcional) — 200 por omissão.
   Devolve: promessa da Response {objetivo, ...extra}, ou 404 quando desapareceu. */
async function devolver(env, eu, id, extra, status) {
  const objetivo = await objetivoInteiro(env, eu, id);
  if (!objetivo) return err(404, NAO_HA_OBJETIVO);
  return json(Object.assign({ objetivo }, extra || {}), status || 200);
}

/* GET /api/equipa/objetivos: os objetivos que a sessão vê (os seus; ao
   master, os de todos), os do eu primeiro, depois pela data-alvo (sem data no
   fim) e pela criação. Duas consultas: os objetivos e os passos vivos de
   todos eles (as contas fazem-se pelas regras da lib). As etiquetas usadas
   (as sugestões do formulário e o filtro da lista) são as dos objetivos que
   a sessão vê, pela mesma regra, sem outra leitura.

   Com a pesquisa (?q=, a da lista do back office), a resposta leva também
   os ids dos objetivos que casam com ela (lib/objetivos.js:casaPesquisa):
   pelo título, pela descrição, pelas etiquetas e pelos títulos e notas dos
   passos e subpassos, sem acentos nem maiúsculas. Procura-se aqui, e não no
   browser, porque as notas (até MAX_NOTA caracteres, em até MAX_PASSOS
   passos por objetivo) pesavam na lista, que se lê de fresco a cada volta;
   a leitura dos passos leva o título e a nota só quando há pesquisa, e as
   consultas continuam a ser duas. Só se procura no que a lista mostraria.
   Recebe: env; eu; texto (opcional) — o que se procura (null ou '' sem pesquisa).
   Devolve: promessa da Response {objetivos: [Resumo], etiquetas: [texto], eu: {id, master}},
   e, com pesquisa, pesquisa: {q, ids: [id]}. */
async function listar(env, eu, texto) {
  const q = quem(eu), master = eMaster(eu);
  const pesquisa = String(texto || '').trim().slice(0, MAX_PESQUISA), termos = termosDaPesquisa(pesquisa);
  const filtro = 'removed_at IS NULL AND (dono_id = ? OR ? = 1)';
  const [os, ps] = await Promise.all([
    baseDosObjetivos(env).prepare('SELECT * FROM objetivos WHERE ' + filtro +
      ' ORDER BY dono_id = ? DESC, data_alvo IS NULL, data_alvo, created_at, id').bind(q.id, master ? 1 : 0, q.id).all(),
    baseDosObjetivos(env).prepare('SELECT objetivo_id, pai_id, inicio, fim, feito_at' + (termos.length ? ', titulo, nota' : '') +
      ' FROM objetivos_passos WHERE removed_at IS NULL AND objetivo_id IN (SELECT id FROM objetivos WHERE ' + filtro + ')')
      .bind(q.id, master ? 1 : 0).all(),
  ]);
  const porObjetivo = new Map();
  for (const p of ps.results || []) {
    if (!porObjetivo.has(p.objetivo_id)) porObjetivo.set(p.objetivo_id, []);
    porObjetivo.get(p.objetivo_id).push(p);
  }
  const hoje = hojeEmLisboa();
  const objetivos = (os.results || []).map((o) => resumoDe(o, porObjetivo.get(o.id) || [], hoje));
  const usadas = new Set();
  for (const o of objetivos) for (const e of o.etiquetas) usadas.add(e);
  const fora = { objetivos, etiquetas: [...usadas].sort(), eu: { id: q.id, master } };
  if (termos.length) {
    fora.pesquisa = {
      q: pesquisa,
      ids: objetivos.filter((o) => casaPesquisa([o.titulo, o.descricao, o.etiquetas.join(' ')]
        .concat(...(porObjetivo.get(o.id) || []).map((p) => [p.titulo, p.nota])), termos)).map((o) => o.id),
    };
  }
  return json(fora);
}

/* GET /api/equipa/objetivos/:id.
   Recebe: env; eu; id.
   Devolve: promessa da Response {objetivo}, ou 404. */
async function lerUm(env, eu, id) {
  const o = await objetivoVisivel(env, eu, id);
  if (!o) return err(404, NAO_HA_OBJETIVO);
  return devolver(env, eu, o.id);
}

/* ------------------------------- os objetivos ------------------------------- */

/* POST /api/equipa/objetivos: um objetivo novo, da sessão (o nome do dono é o
   da sessão). A data-alvo não pode ter passado; cada pessoa tem até
   MAX_OBJETIVOS vivos; as etiquetas seguem a lib (etiquetasValidas).
   Recebe: env; request — o corpo {titulo*, descricao, data_alvo, etiquetas}; eu.
   Devolve: promessa da Response 201 {objetivo}, ou a recusa. */
async function criarObjetivo(env, request, eu) {
  const b = await corpoObjeto(request);
  const titulo = confereTitulo(b.titulo, 'titulo');
  const descricao = confereTexto(b.descricao, 'descricao', MAX_DESCRICAO, false, 'A descrição');
  const dataAlvo = dataAlvoNova(b.data_alvo, hojeEmLisboa());
  const etiquetas = etiquetasValidas(b.etiquetas);
  const dono = quem(eu);
  const n = await baseDosObjetivos(env).prepare('SELECT COUNT(*) AS n FROM objetivos WHERE dono_id = ? AND removed_at IS NULL').bind(dono.id).first();
  if (n && n.n >= MAX_OBJETIVOS) throw recusa('Já tens ' + MAX_OBJETIVOS + ' objetivos: remove um antes de adicionar outro.', null, 409);
  const id = crypto.randomUUID(), agora = now();
  const campos = ['titulo'].concat(descricao ? ['descricao'] : [], dataAlvo ? ['data_alvo'] : [], etiquetas.length ? ['etiquetas'] : []);
  if (!(await rasto(env, eu, 'criar', id, 'campos=' + campos.join(',')))) return semRasto();
  await baseDosObjetivos(env).prepare('INSERT INTO objetivos (id, dono_id, dono_nome, titulo, descricao, data_alvo, etiquetas, created_at, updated_at)' +
    ' VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(id, dono.id, dono.nome, titulo, descricao, dataAlvo, JSON.stringify(etiquetas), agora, agora).run();
  return devolver(env, eu, id, null, 201);
}

/* PATCH /api/equipa/objetivos/:id: muda o título, a descrição, a data-alvo
   (null tira-a) e as etiquetas (a lista inteira, que substitui a de antes;
   [] ou null tira-as todas). Uma data-alvo nova não pode ter passado (a que
   fica igual não se confere). Sem mudanças, não escreve.
   Recebe: env; request — o corpo; eu; id.
   Devolve: promessa da Response {objetivo}, 404 ou a recusa. */
async function editarObjetivo(env, request, eu, id) {
  const o = await objetivoVisivel(env, eu, id);
  if (!o) return err(404, NAO_HA_OBJETIVO);
  const b = await corpoObjeto(request);
  const sets = [], valores = [], campos = [];
  const muda = (campo, valor) => { sets.push(campo + ' = ?'); valores.push(valor); campos.push(campo); };
  if (tem(b, 'titulo')) {
    const t = confereTitulo(b.titulo, 'titulo');
    if (t !== o.titulo) muda('titulo', t);
  }
  if (tem(b, 'descricao')) {
    const t = confereTexto(b.descricao, 'descricao', MAX_DESCRICAO, false, 'A descrição');
    if (t !== (o.descricao || '')) muda('descricao', t);
  }
  if (tem(b, 'data_alvo')) {
    const d = confereData(b.data_alvo, 'data_alvo');
    if (d !== (o.data_alvo || null)) muda('data_alvo', dataAlvoNova(d, hojeEmLisboa()));
  }
  if (tem(b, 'etiquetas')) {
    const e = JSON.stringify(etiquetasValidas(b.etiquetas));
    if (e !== JSON.stringify(lerEtiquetas(o.etiquetas))) muda('etiquetas', e);
  }
  if (!sets.length) return devolver(env, eu, o.id);
  if (!(await rasto(env, eu, 'editar', o.id, 'campos=' + campos.join(',')))) return semRasto();
  await baseDosObjetivos(env).prepare('UPDATE objetivos SET ' + sets.join(', ') + ', updated_at = ? WHERE id = ?')
    .bind(...valores, now(), o.id).run();
  return devolver(env, eu, o.id);
}

/* DELETE /api/equipa/objetivos/:id: remoção branda (removed_at), para o
   Anular; os passos ficam como estão e voltam com ele.
   Recebe: env; eu; id.
   Devolve: promessa da Response {ok, removido}, ou 404. */
async function removerObjetivo(env, eu, id) {
  const o = await objetivoVisivel(env, eu, id);
  if (!o) return err(404, NAO_HA_OBJETIVO);
  if (!(await rasto(env, eu, 'remover', o.id))) return semRasto();
  const agora = now();
  await baseDosObjetivos(env).prepare('UPDATE objetivos SET removed_at = ?, updated_at = ? WHERE id = ? AND removed_at IS NULL').bind(agora, agora, o.id).run();
  return json({ ok: true, removido: o.id });
}

/* POST /api/equipa/objetivos/:id/repor: o Anular de uma remoção (o dono ou o
   master). Um que não está removido responde como está, sem escrever; o teto
   MAX_OBJETIVOS do dono vale também aqui.
   Recebe: env; eu; id.
   Devolve: promessa da Response {objetivo}, 404 ou a recusa 409. */
async function reporObjetivo(env, eu, id) {
  const o = await objetivoVisivel(env, eu, id, true);
  if (!o) return err(404, NAO_HA_OBJETIVO);
  if (o.removed_at == null) return devolver(env, eu, o.id);
  const n = await baseDosObjetivos(env).prepare('SELECT COUNT(*) AS n FROM objetivos WHERE dono_id = ? AND removed_at IS NULL').bind(o.dono_id).first();
  if (n && n.n >= MAX_OBJETIVOS) throw recusa('Já há ' + MAX_OBJETIVOS + ' objetivos vivos deste dono: remove um antes de repor este.', null, 409);
  if (!(await rasto(env, eu, 'repor', o.id))) return semRasto();
  await baseDosObjetivos(env).prepare('UPDATE objetivos SET removed_at = NULL, updated_at = ? WHERE id = ?').bind(now(), o.id).run();
  return devolver(env, eu, o.id);
}

/* POST /api/equipa/objetivos/:id/pedido: pede ao Claude o roadmap. Só num
   objetivo sem passos vivos, sem outro pedido aberto e com a data-alvo (se a
   tiver) ainda por chegar: o roadmap vai de hoje à data-alvo.
   Recebe: env; request — o corpo {nota} (opcional); eu; id.
   Devolve: promessa da Response {objetivo}, 404 ou a recusa. */
async function pedirRoadmap(env, request, eu, id) {
  const o = await objetivoVisivel(env, eu, id);
  if (!o) return err(404, NAO_HA_OBJETIVO);
  const b = await corpoObjeto(request, true);
  const nota = confereTexto(b.nota, 'nota', MAX_PEDIDO, false, 'A nota');
  const vivos = await baseDosObjetivos(env).prepare('SELECT COUNT(*) AS n FROM objetivos_passos WHERE objetivo_id = ? AND removed_at IS NULL').bind(o.id).first();
  if (vivos && vivos.n > 0) throw recusa('Este objetivo já tem passos: pede o detalhe de um passo.', null, 409);
  if (o.pedido_at != null) throw recusa('Já pediste o roadmap deste objetivo: o pedido está à espera do Claude.', null, 409);
  if (o.data_alvo && o.data_alvo < hojeEmLisboa()) throw recusa('A data-alvo já passou: muda-a antes de pedires o roadmap.', 'data_alvo', 409);
  if (!(await rasto(env, eu, 'pedido', o.id, nota ? 'campos=nota' : null))) return semRasto();
  const agora = now();
  await baseDosObjetivos(env).prepare('UPDATE objetivos SET pedido_at = ?, pedido_nota = ?, updated_at = ? WHERE id = ?').bind(agora, nota, agora, o.id).run();
  return devolver(env, eu, o.id);
}

/* DELETE /api/equipa/objetivos/:id/pedido: cancela o pedido do roadmap. Sem
   pedido aberto, responde como está, sem escrever.
   Recebe: env; eu; id.
   Devolve: promessa da Response {objetivo}, ou 404. */
async function cancelarRoadmap(env, eu, id) {
  const o = await objetivoVisivel(env, eu, id);
  if (!o) return err(404, NAO_HA_OBJETIVO);
  if (o.pedido_at == null) return devolver(env, eu, o.id);
  if (!(await rasto(env, eu, 'pedido.cancelar', o.id))) return semRasto();
  await baseDosObjetivos(env).prepare("UPDATE objetivos SET pedido_at = NULL, pedido_nota = '', updated_at = ? WHERE id = ?").bind(now(), o.id).run();
  return devolver(env, eu, o.id);
}

/* -------------------------------- os passos -------------------------------- */

/* O pai de cada passo vivo, para o nivelDoFilho.
   Recebe: passos — as linhas vivas ({id, pai_id}).
   Devolve: função id → pai_id (ou null). */
function paiDeEm(passos) {
  const m = new Map(passos.map((p) => [p.id, p.pai_id || null]));
  return (id) => (m.has(id) ? m.get(id) : null);
}

/* Os irmãos vivos de um passo (o mesmo pai) e as ligações entre eles, como o
   confereDependencias as lê.
   Recebe: passos — os vivos do objetivo; ligacoes — as ligações entre vivos;
   paiId — o pai (ou null); semId — o id a deixar de fora (o próprio passo).
   Devolve: {irmaos: [ids], ligs: [[passo, dependeDe]]}. */
function irmaosDe(passos, ligacoes, paiId, semId) {
  const irmaos = passos.filter((p) => (p.pai_id || null) === (paiId || null) && p.id !== semId).map((p) => p.id);
  const doNivel = new Set(irmaos.concat(semId ? [semId] : []));
  const ligs = ligacoes.filter((l) => doNivel.has(l.passo_id) && doNivel.has(l.depende_de)).map((l) => [l.passo_id, l.depende_de]);
  return { irmaos, ligs };
}

/* O objetivo da sessão e a sua árvore viva, para uma escrita num passo.
   Recebe: env; eu; id — o do objetivo.
   Devolve: promessa de {o, passos, ligacoes}, ou null quando a sessão não vê o objetivo. */
async function objetivoEArvore(env, eu, id) {
  const o = await objetivoVisivel(env, eu, id);
  if (!o) return null;
  const arvore = await arvoreDe(env, eu, o.id);
  return { o, passos: arvore.passos, ligacoes: arvore.ligacoes };
}

/* As instruções que trocam as dependências de um passo pelas dadas (só as do
   passo; as que apontam para ele ficam).
   Recebe: env; objetivoId; passoId; depende — a lista de ids; agora — ms; apagar — true para limpar as antigas antes.
   Devolve: a lista das instruções preparadas. */
function instrucoesDasLigacoes(env, objetivoId, passoId, depende, agora, apagar) {
  const passos = [];
  if (apagar) passos.push(baseDosObjetivos(env).prepare('DELETE FROM objetivos_ligacoes WHERE passo_id = ?').bind(passoId));
  if (depende.length) {
    passos.push(baseDosObjetivos(env).prepare('INSERT OR IGNORE INTO objetivos_ligacoes (passo_id, depende_de, objetivo_id, created_at)' +
      ' SELECT ?, value, ?, ? FROM json_each(?)').bind(passoId, objetivoId, agora, JSON.stringify(depende)));
  }
  return passos;
}

/* POST /api/equipa/objetivos/:id/passos: um passo novo, no fim dos irmãos. O
   pai é um passo vivo do mesmo objetivo; o nível cabe em MAX_NIVEIS; as datas
   pelo confereIntervalo (obrigatórias quando o objetivo tem data-alvo); as
   dependências são irmãos vivos, sem ciclos; até MAX_PASSOS vivos. Um pedido
   de roadmap aberto fica aberto (só se cancela à mão ou pelo script).
   Recebe: env; request — o corpo {pai_id, titulo*, nota, inicio, fim, depende}; eu; id.
   Devolve: promessa da Response 201 {objetivo, passo}, 404 ou a recusa. */
async function criarPasso(env, request, eu, id) {
  const x = await objetivoEArvore(env, eu, id);
  if (!x) return err(404, NAO_HA_OBJETIVO);
  const { o, passos, ligacoes } = x;
  const b = await corpoObjeto(request);
  const paiId = b.pai_id == null || b.pai_id === '' ? null : b.pai_id;
  if (paiId != null && !passos.some((p) => p.id === paiId)) throw recusa('Esse passo de cima não existe neste objetivo.', 'pai_id');
  if (nivelDoFilho(paiId, paiDeEm(passos)) > MAX_NIVEIS) throw recusa('Um roadmap tem até ' + MAX_NIVEIS + ' níveis: este passo já não leva subpassos.', 'pai_id');
  const titulo = confereTitulo(b.titulo, 'titulo');
  const nota = confereTexto(b.nota, 'nota', MAX_NOTA, false, 'A nota');
  const datas = confereIntervalo(confereData(b.inicio, 'inicio'), confereData(b.fim, 'fim'), !!o.data_alvo);
  const pid = crypto.randomUUID();
  const { irmaos, ligs } = irmaosDe(passos, ligacoes, paiId, null);
  const depende = confereDependencias(pid, b.depende, irmaos, ligs);
  if (passos.length >= MAX_PASSOS) throw recusa('Um objetivo tem até ' + MAX_PASSOS + ' passos: remove um antes de adicionar outro.', null, 409);
  const agora = now(), autor = quem(eu);
  const campos = ['titulo'].concat(nota ? ['nota'] : [], datas.inicio ? ['inicio', 'fim'] : [], depende.length ? ['depende'] : []);
  // o primeiro passo à mão fecha o pedido do roadmap, e o primeiro subpasso o pedido do detalhe do pai: quem pediu
  // começou sem o Claude, e o script recusaria escrever por cima (um pedido assim ficava aberto para sempre)
  const fechaRoadmap = o.pedido_at != null && passos.length === 0;
  const pai = paiId == null ? null : passos.find((p) => p.id === paiId);
  const fechaDetalhe = !!pai && pai.detalhe_pedido_at != null && !passos.some((p) => p.pai_id === paiId);
  const detalhe = 'passo=' + pid + (paiId ? ' pai=' + paiId : '') + ' campos=' + campos.join(',') +
    (fechaRoadmap ? ' pedido=fechado' : '') + (fechaDetalhe ? ' detalhe=fechado' : '');
  if (!(await rasto(env, eu, 'passo.criar', o.id, detalhe))) return semRasto();
  const fechos = [];
  if (fechaRoadmap) fechos.push(baseDosObjetivos(env).prepare("UPDATE objetivos SET pedido_at = NULL, pedido_nota = '' WHERE id = ?").bind(o.id));
  if (fechaDetalhe) fechos.push(baseDosObjetivos(env).prepare("UPDATE objetivos_passos SET detalhe_pedido_at = NULL, detalhe_pedido_nota = '', updated_at = ? WHERE id = ?").bind(agora, paiId));
  await baseDosObjetivos(env).batch([
    ...fechos,
    // a posição: a maior dos irmãos (os removidos também, para o Anular não os pôr em cima de outro) mais o passo
    baseDosObjetivos(env).prepare('INSERT INTO objetivos_passos (id, objetivo_id, pai_id, titulo, nota, inicio, fim, posicao, autor_id, autor_nome, created_at, updated_at)' +
      ' VALUES (?, ?, ?, ?, ?, ?, ?, (SELECT COALESCE(MAX(posicao), 0) + ? FROM objetivos_passos WHERE objetivo_id = ? AND pai_id IS ?), ?, ?, ?, ?)')
      .bind(pid, o.id, paiId, titulo, nota, datas.inicio, datas.fim, PASSO_POSICAO, o.id, paiId, autor.id, autor.nome, agora, agora),
    ...instrucoesDasLigacoes(env, o.id, pid, depende, agora, false),
    baseDosObjetivos(env).prepare('UPDATE objetivos SET updated_at = ? WHERE id = ?').bind(agora, o.id),
  ]);
  return devolver(env, eu, o.id, { passo: pid }, 201);
}

/* PATCH /api/equipa/objetivos/:id/passos/:pid: muda o título, a nota, as
   datas, as dependências (substituem as do passo) e o feito (true grava o
   feito_at se ainda não o tinha; false limpa-o). As datas só se conferem
   quando o corpo as traz: o par que resulta passa pelo confereIntervalo.
   Sem mudanças, não escreve.
   Recebe: env; request — o corpo; eu; id; pid — o do passo.
   Devolve: promessa da Response {objetivo}, 404 ou a recusa. */
async function editarPasso(env, request, eu, id, pid) {
  const x = await objetivoEArvore(env, eu, id);
  if (!x) return err(404, NAO_HA_OBJETIVO);
  const { o, passos, ligacoes } = x;
  const p = badId(pid) ? null : passos.find((y) => y.id === pid);
  if (!p) return err(404, NAO_HA_PASSO);
  const b = await corpoObjeto(request);
  const sets = [], valores = [], campos = [];
  const muda = (campo, sql, valor) => { sets.push(sql); if (valor !== undefined) valores.push(valor); campos.push(campo); };
  if (tem(b, 'titulo')) {
    const t = confereTitulo(b.titulo, 'titulo');
    if (t !== p.titulo) muda('titulo', 'titulo = ?', t);
  }
  if (tem(b, 'nota')) {
    const t = confereTexto(b.nota, 'nota', MAX_NOTA, false, 'A nota');
    if (t !== (p.nota || '')) muda('nota', 'nota = ?', t);
  }
  if (tem(b, 'inicio') || tem(b, 'fim')) {
    const inicio = tem(b, 'inicio') ? confereData(b.inicio, 'inicio') : p.inicio || null;
    const fim = tem(b, 'fim') ? confereData(b.fim, 'fim') : p.fim || null;
    const datas = confereIntervalo(inicio, fim, !!o.data_alvo);
    if (datas.inicio !== (p.inicio || null)) muda('inicio', 'inicio = ?', datas.inicio);
    if (datas.fim !== (p.fim || null)) muda('fim', 'fim = ?', datas.fim);
  }
  if (tem(b, 'feito')) {
    if (typeof b.feito !== 'boolean') throw recusa('O feito é verdadeiro ou falso.', 'feito');
    if (b.feito && p.feito_at == null) muda('feito', 'feito_at = ?', now());
    if (!b.feito && p.feito_at != null) muda('feito', 'feito_at = NULL');
  }
  let depende = null;
  if (tem(b, 'depende')) {
    const { irmaos, ligs } = irmaosDe(passos, ligacoes, p.pai_id, p.id);
    const novas = confereDependencias(p.id, b.depende, irmaos, ligs);
    const antes = ligacoes.filter((l) => l.passo_id === p.id).map((l) => l.depende_de).sort();
    if (novas.slice().sort().join('|') !== antes.join('|')) { depende = novas; campos.push('depende'); }
  }
  if (!campos.length) return devolver(env, eu, o.id);
  if (!(await rasto(env, eu, 'passo.editar', o.id, 'passo=' + p.id + ' campos=' + campos.join(',')))) return semRasto();
  const agora = now();
  await baseDosObjetivos(env).batch([
    baseDosObjetivos(env).prepare('UPDATE objetivos_passos SET ' + sets.concat(['updated_at = ?']).join(', ') + ' WHERE id = ?').bind(...valores, agora, p.id),
    ...(depende ? instrucoesDasLigacoes(env, o.id, p.id, depende, agora, true) : []),
    baseDosObjetivos(env).prepare('UPDATE objetivos SET updated_at = ? WHERE id = ?').bind(agora, o.id),
  ]);
  return devolver(env, eu, o.id);
}

/* Os descendentes de um passo numa lista de passos (os filhos, os netos, …).
   Recebe: passos — [{id, pai_id}]; pid — o do passo; aceita (opcional) — o
   filtro de quem se segue (os que não passam cortam o ramo).
   Devolve: a lista dos ids, sem o próprio. */
function descendentes(passos, pid, aceita) {
  const filhos = new Map();
  for (const p of passos) {
    if (!p.pai_id || (aceita && !aceita(p))) continue;
    if (!filhos.has(p.pai_id)) filhos.set(p.pai_id, []);
    filhos.get(p.pai_id).push(p.id);
  }
  const out = [], vistos = new Set([pid]), fila = [pid];
  while (fila.length) {
    for (const f of filhos.get(fila.shift()) || []) {
      if (vistos.has(f)) continue;
      vistos.add(f);
      out.push(f);
      fila.push(f);
    }
  }
  return out;
}

/* DELETE /api/equipa/objetivos/:id/passos/:pid: remove o passo e os
   descendentes vivos (calculados da árvore já lida), num UPDATE só, todos com
   o mesmo removed_at. As ligações ficam na tabela e deixam de sair.
   Recebe: env; eu; id; pid.
   Devolve: promessa da Response {objetivo, removidos, removido_at}, ou 404. */
async function removerPasso(env, eu, id, pid) {
  const x = await objetivoEArvore(env, eu, id);
  if (!x) return err(404, NAO_HA_OBJETIVO);
  const { o, passos } = x;
  const p = badId(pid) ? null : passos.find((y) => y.id === pid);
  if (!p) return err(404, NAO_HA_PASSO);
  const ids = [p.id].concat(descendentes(passos, p.id));
  if (!(await rasto(env, eu, 'passo.remover', o.id, 'passo=' + p.id + ' removidos=' + ids.length))) return semRasto();
  // O instante é o que junta os de uma remoção (o repor devolve os do mesmo
  // removed_at): por isso é sempre depois da última remoção deste objetivo, e
  // duas no mesmo milissegundo continuam duas.
  const ultima = await baseDosObjetivos(env).prepare('SELECT MAX(removed_at) AS m FROM objetivos_passos WHERE objetivo_id = ?').bind(o.id).first();
  const agora = Math.max(now(), ((ultima && ultima.m) || 0) + 1);
  const r = await baseDosObjetivos(env).batch([
    baseDosObjetivos(env).prepare('UPDATE objetivos_passos SET removed_at = ?, updated_at = ? WHERE objetivo_id = ? AND removed_at IS NULL' +
      ' AND id IN (SELECT value FROM json_each(?))').bind(agora, agora, o.id, JSON.stringify(ids)),
    baseDosObjetivos(env).prepare('UPDATE objetivos SET updated_at = ? WHERE id = ?').bind(agora, o.id),
  ]);
  const removidos = r && r[0] && r[0].meta && typeof r[0].meta.changes === 'number' ? r[0].meta.changes : ids.length;
  return devolver(env, eu, o.id, { removidos, removido_at: agora });
}

/* POST /api/equipa/objetivos/:id/passos/:pid/repor: o Anular de uma remoção —
   o passo e os que, debaixo dele, saíram no mesmo instante. 409 quando o pai
   está removido ou quando os que voltam passam o teto MAX_PASSOS. Um passo
   vivo responde como está, sem escrever.
   Recebe: env; eu; id; pid.
   Devolve: promessa da Response {objetivo}, 404 ou a recusa 409. */
async function reporPasso(env, eu, id, pid) {
  const o = await objetivoVisivel(env, eu, id);
  if (!o) return err(404, NAO_HA_OBJETIVO);
  if (badId(pid)) return err(404, NAO_HA_PASSO);
  const todos = (await baseDosObjetivos(env).prepare('SELECT id, pai_id, removed_at FROM objetivos_passos WHERE objetivo_id = ?').bind(o.id).all()).results || [];
  const p = todos.find((y) => y.id === pid);
  if (!p) return err(404, NAO_HA_PASSO);
  if (p.removed_at == null) return devolver(env, eu, o.id);
  const pai = p.pai_id ? todos.find((y) => y.id === p.pai_id) : null;
  if (p.pai_id && (!pai || pai.removed_at != null)) throw recusa('O passo de cima também foi removido: repõe-o primeiro.', null, 409);
  const ids = [p.id].concat(descendentes(todos, p.id, (y) => y.removed_at === p.removed_at));
  const vivos = todos.filter((y) => y.removed_at == null).length;
  if (vivos + ids.length > MAX_PASSOS) throw recusa('Um objetivo tem até ' + MAX_PASSOS + ' passos: remove outros antes de repor este.', null, 409);
  if (!(await rasto(env, eu, 'passo.repor', o.id, 'passo=' + p.id + ' repostos=' + ids.length))) return semRasto();
  const agora = now();
  await baseDosObjetivos(env).batch([
    baseDosObjetivos(env).prepare('UPDATE objetivos_passos SET removed_at = NULL, updated_at = ? WHERE objetivo_id = ? AND removed_at = ?' +
      ' AND id IN (SELECT value FROM json_each(?))').bind(agora, o.id, p.removed_at, JSON.stringify(ids)),
    baseDosObjetivos(env).prepare('UPDATE objetivos SET updated_at = ? WHERE id = ?').bind(agora, o.id),
  ]);
  return devolver(env, eu, o.id);
}

/* POST /api/equipa/objetivos/:id/passos/:pid/pedido: pede ao Claude os
   subpassos de um passo. 409 quando o passo já tem subpassos vivos, quando já
   há um pedido aberto ou quando está no último nível (MAX_NIVEIS).
   Recebe: env; request — o corpo {nota} (opcional); eu; id; pid.
   Devolve: promessa da Response {objetivo}, 404 ou a recusa. */
async function pedirDetalhe(env, request, eu, id, pid) {
  const x = await objetivoEArvore(env, eu, id);
  if (!x) return err(404, NAO_HA_OBJETIVO);
  const { o, passos } = x;
  const p = badId(pid) ? null : passos.find((y) => y.id === pid);
  if (!p) return err(404, NAO_HA_PASSO);
  const b = await corpoObjeto(request, true);
  const nota = confereTexto(b.nota, 'nota', MAX_PEDIDO, false, 'A nota');
  if (passos.some((y) => y.pai_id === p.id)) throw recusa('Este passo já tem subpassos: adiciona-os à mão ou remove-os antes de pedires outros.', null, 409);
  if (p.detalhe_pedido_at != null) throw recusa('Já pediste o detalhe deste passo: o pedido está à espera do Claude.', null, 409);
  if (nivelDoFilho(p.id, paiDeEm(passos)) > MAX_NIVEIS) throw recusa('Este passo está no último nível (' + MAX_NIVEIS + '): não leva subpassos.', null, 409);
  if (!(await rasto(env, eu, 'passo.pedido', o.id, 'passo=' + p.id + (nota ? ' campos=nota' : '')))) return semRasto();
  const agora = now();
  await baseDosObjetivos(env).batch([
    baseDosObjetivos(env).prepare('UPDATE objetivos_passos SET detalhe_pedido_at = ?, detalhe_pedido_nota = ?, updated_at = ? WHERE id = ?').bind(agora, nota, agora, p.id),
    baseDosObjetivos(env).prepare('UPDATE objetivos SET updated_at = ? WHERE id = ?').bind(agora, o.id),
  ]);
  return devolver(env, eu, o.id);
}

/* DELETE /api/equipa/objetivos/:id/passos/:pid/pedido: cancela o pedido dos
   subpassos. Sem pedido aberto, responde como está, sem escrever.
   Recebe: env; eu; id; pid.
   Devolve: promessa da Response {objetivo}, ou 404. */
async function cancelarDetalhe(env, eu, id, pid) {
  const x = await objetivoEArvore(env, eu, id);
  if (!x) return err(404, NAO_HA_OBJETIVO);
  const { o, passos } = x;
  const p = badId(pid) ? null : passos.find((y) => y.id === pid);
  if (!p) return err(404, NAO_HA_PASSO);
  if (p.detalhe_pedido_at == null) return devolver(env, eu, o.id);
  if (!(await rasto(env, eu, 'passo.pedido.cancelar', o.id, 'passo=' + p.id))) return semRasto();
  const agora = now();
  await baseDosObjetivos(env).batch([
    baseDosObjetivos(env).prepare("UPDATE objetivos_passos SET detalhe_pedido_at = NULL, detalhe_pedido_nota = '', updated_at = ? WHERE id = ?").bind(agora, p.id),
    baseDosObjetivos(env).prepare('UPDATE objetivos SET updated_at = ? WHERE id = ?').bind(agora, o.id),
  ]);
  return devolver(env, eu, o.id);
}
