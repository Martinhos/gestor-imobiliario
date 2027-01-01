/* O que o sino mostra e vem do servidor (KAN-381): as notificações que saem
   para o telemóvel, o que os outros mudam na ficha de um imóvel partilhado ou
   apagam nele, e o que já fica no rasto das ações (audit_log): as quotas, os
   grupos, os cargos, os pedidos respondidos e o que a equipa fez na conta.

   A tabela notificacoes (migração 0049) guarda só o que não ficava escrito em
   lado nenhum: as mudanças nas casas escreve-as este ficheiro, e as
   notificações do telemóvel o push.js:registarNotificacao. Uma linha é de uma
   conta ou de uma casa, sem nomes, sem valores e sem o assunto de um pedido.
   Quem a vê decide-se na leitura: só quem chega à casa agora, e só a parte que
   o cargo deixa ver. Quem perdeu o acesso deixa de a receber, também para
   trás.

   O rasto das ações não se copia: lê-se daqui, só com as ações das listas
   deste ficheiro, sem o detalhe nem o nome de quem é da equipa.

   Uma base ainda sem a migração não falha: registar não faz nada, e o estado
   sai com a lista vazia. */

import { now } from './http.js';
import { SAIU_DA_CASA } from './acesso.js';
import { CAMPOS_DA_CASA, fusaoIguais, podeVerKind, temPerm } from './permissoes.js';

// Quantos dias uma atualização fica no sino, lida ou por ler.
export const DIAS_NO_SINO = 90;
// Quantas linhas o estado leva, as mais recentes primeiro.
const MAX_NO_ESTADO = 200;
// Quantas linhas saem em cada passagem do cron.
const PODA_POR_PASSAGEM = 5000;
// O intervalo em que o mesmo gesto da mesma pessoa é uma linha só: uma hora.
const JUNTA_MS = 3600000;

/* As partes da ficha de um imóvel, pelos campos do JSON da casa. O que não
   está em nenhuma é 'dados' (o nome, a morada, os dados oficiais). */
const PARTES_DA_CASA = {
  creditos: ['loans'],
  fotos: ['photos'],
  valores: ['value', 'purchase', 'vpt', 'purchaseDate'],
  fixas: ['imi', 'condominio', 'seguro', 'seguroMes'],
  tarefas: ['tarefas'],
  notas: ['notes'],
  anuncio: ['listing'],
  quartos: ['rooms'],
};
// Os campos que não contam: as quotas têm os avisos delas, e os outros são da app.
const FORA_DA_FICHA = ['id', 'ownerIds', 'ownerShares', 'comproprietariosFora', 'quotasHist', 'swIgnoradas'];
// Os registos que se dizem quando alguém os apaga.
const KINDS_QUE_SE_DIZEM = ['tx', 'rec', 'contract', 'visit', 'tenant'];

// As ações do rasto que o sino mostra, pelo alvo da linha.
const ACOES_NA_CASA = ['quotas.aprovar', 'quotas.recusar'];
const ACOES_NO_GRUPO = ['grupo.renomear', 'grupo.imoveis', 'grupo.remover-imovel', 'grupo.sair'];
const ACOES_COMIGO = ['colab.entrar', 'colab.remover', 'colab.cargo', 'partilha.pedido.aceitar', 'partilha.pedido.recusar',
  'grupo.pedido.aceitar', 'grupo.pedido.recusar', 'grupo.remover', 'ligacao.aceitar'];
const ACOES_DA_EQUIPA = ['conta.ver', 'conta.email.feito', 'conta.password.feito', 'conta.sessoes.feito', 'conta.desligar-google.feito',
  'conta.reativar.feito', 'conta.servico.ligar.feito', 'conta.servico.desligar.feito'];
// As que trazem no detalhe só o id de uma casa, e as que trazem só o de um grupo.
const DETALHE_E_CASA = ['partilha.pedido.aceitar', 'partilha.pedido.recusar', 'grupo.remover-imovel'];
const DETALHE_E_GRUPO = ['grupo.pedido.aceitar'];

/* Uma lista de textos fixos deste ficheiro, para dentro de um IN (…) do SQL.
   Recebe: l — a lista (só constantes daqui, nunca o que vem de um pedido).
   Devolve: o texto. */
const sqlLista = (l) => l.map((x) => "'" + x + "'").join(',');

/* O valor não diz nada? Uma app mais nova acrescenta campos vazios à ficha ao
   gravá-la, e isso não é uma mudança de ninguém.
   Recebe: v — o valor de um campo.
   Devolve: true quando é vazio, zero, falso, ou um objeto só com vazios. */
function vazio(v) {
  if (v == null || v === '' || v === 0 || v === false) return true;
  return typeof v === 'object' && Object.values(v).every(vazio);
}

/* O que se compara de um campo: numa lista, cada elemento sem os campos
   vazios; nos créditos, sem o capital em dívida, que a app acerta sozinha a
   cada prestação confirmada (essa já é um movimento), e sem o capital do
   início quando a outra versão do crédito ainda não o tinha: a app de quem
   abre a casa calcula-o e grava-o sozinha (credito.js:fixarCapitalInicio).
   Recebe: k — o campo; v — o valor; outro — o valor na outra versão da casa.
   Devolve: o valor a comparar. */
function semOQueAAppAcerta(k, v, outro) {
  if (!Array.isArray(v)) return v;
  return v.map((l) => {
    if (!l || typeof l !== 'object' || Array.isArray(l)) return l;
    const x = Object.fromEntries(Object.entries(l).filter(([, c]) => !vazio(c)));
    if (k !== 'loans') return x;
    delete x.outstanding;
    const par = Array.isArray(outro) && outro.find((o) => o && o.id === l.id);
    if (par && par.capitalInicio == null) delete x.capitalInicio;
    return x;
  });
}

/* Que partes da ficha de um imóvel mudaram entre duas versões dela.
   Recebe: antes, depois — os objetos da casa (o JSON já lido).
   Devolve: lista das partes ('creditos', 'dados'…), sem repetidas. */
export function partesMudadas(antes, depois) {
  const a = antes && typeof antes === 'object' ? antes : {}, d = depois && typeof depois === 'object' ? depois : {};
  const out = new Set();
  new Set([...Object.keys(a), ...Object.keys(d)]).forEach((k) => {
    if (FORA_DA_FICHA.includes(k)) return;
    const x = semOQueAAppAcerta(k, a[k], d[k]), y = semOQueAAppAcerta(k, d[k], a[k]);
    if ((vazio(x) && vazio(y)) || fusaoIguais(x, y)) return;
    out.add(Object.keys(PARTES_DA_CASA).find((p) => PARTES_DA_CASA[p].includes(k)) || 'dados');
  });
  return [...out];
}

/* Regista no sino o que uma pessoa mudou ou apagou nas casas de um pedido:
   uma instrução só, seja qual for o número de casas. Só fica escrito nas
   casas a que mais alguém chega; numa casa de uma pessoa só não se escreve
   nada. A mesma parte da mesma casa na mesma hora é a mesma linha, com a hora
   nova. Nunca lança: a gravação da casa já está feita.
   Recebe: env; quem — o id de quem fez; mudancas — lista de { houseId, tipo:
   'casa.editar' ou 'casa.apagar', parte }; t (opcional) — a hora em ms.
   Devolve: promessa de true quando correu, false sem nada a registar ou
   quando falhou. */
export async function registarMudancas(env, quem, mudancas, t = now()) {
  const linhas = new Map();
  (mudancas || []).forEach((m) => {
    if (m.tipo === 'casa.apagar' && !KINDS_QUE_SE_DIZEM.includes(m.parte)) return;
    const id = [m.houseId, m.tipo, m.parte, quem, Math.floor(t / JUNTA_MS)].join('|');
    const l = linhas.get(id);
    if (!l) linhas.set(id, { id, casa: m.houseId, tipo: m.tipo, parte: m.parte, n: 1 });
    else if (m.tipo === 'casa.apagar') l.n++;
  });
  if (!linhas.size) return false;
  try {
    await env.DB.prepare(
      `INSERT INTO notificacoes (id, onde, tipo, parte, n, actor_id, created_at)
       SELECT j.value ->> 'id', 'h:' || h.id, j.value ->> 'tipo', j.value ->> 'parte', j.value ->> 'n', ?2, ?3
         FROM json_each(?1) j JOIN houses h ON h.id = j.value ->> 'casa'
        WHERE h.deleted = 0 AND (h.owner_id <> ?2
          OR EXISTS (SELECT 1 FROM shares s JOIN connections c ON c.id = s.connection_id
                      WHERE s.house_id = h.id AND c.status = 'accepted')
          OR EXISTS (SELECT 1 FROM shared_group_houses gh JOIN shared_groups g ON g.id = gh.group_id AND g.deleted = 0
                       JOIN shared_group_members m ON m.group_id = gh.group_id
                      WHERE gh.house_id = h.id AND m.user_id <> ?2 AND ${SAIU_DA_CASA})
          OR EXISTS (SELECT 1 FROM collaborator_houses ch JOIN collaborators k ON k.id = ch.collaborator_id
                      WHERE ch.house_id = h.id AND k.user_id <> ?2))
       ON CONFLICT (id) DO UPDATE SET created_at = excluded.created_at,
         n = CASE WHEN excluded.tipo = 'casa.apagar' THEN notificacoes.n + excluded.n ELSE 1 END`
    ).bind(JSON.stringify([...linhas.values()]), quem, t).run();
    return true;
  } catch (e) {
    console.error('sino: o registo das mudanças falhou (' + String((e && e.name) || 'Error').slice(0, 40) + ')');
    return false;
  }
}

/* Um cargo pode ver esta linha de uma casa? As partes da ficha seguem a mesma
   lista da projeção (permissoes.js:CAMPOS_DA_CASA), e os registos apagados a
   permissão do tipo deles.
   Recebe: l — a linha ({tipo, parte}); perms — o Set de permissões do cargo.
   Devolve: true ou false. */
function cargoVe(l, perms) {
  if (l.tipo === 'casa.apagar') return podeVerKind(perms, l.parte);
  if (l.tipo !== 'casa.editar') return false;
  const campos = PARTES_DA_CASA[l.parte] || [];
  return Object.keys(CAMPOS_DA_CASA).every((p) => temPerm(perms, p) || !CAMPOS_DA_CASA[p].some((k) => campos.includes(k)));
}

/* As atualizações do sino desta conta, para o GET /api/state: numa consulta
   só, as dos últimos 90 dias feitas por outros, pela equipa ou pela app, até
   200. Uma casa conta se a pessoa a recebe agora no estado; um grupo, desde
   que entrou nele.
   Recebe: env; meId; o — { casas: os ids das casas de que sou participante;
   colab: Map casa → { perms } das casas onde tenho um cargo; kindsOff: Set
   dos tipos de registo desligados; semColab: os Colaboradores estão
   desligados; t (opcional): a hora em ms }.
   Devolve: promessa da lista de { id, tipo, at, quem, houseId?, groupId?,
   parte?, n?, ligacao? }, da mais recente para trás; quem é null quando foi a
   equipa ou a app. Vazia numa base sem a migração. */
export async function lerNotificacoes(env, meId, o) {
  const desde = (o.t == null ? now() : o.t) - DIAS_NO_SINO * 86400000;
  const comigo = ACOES_DA_EQUIPA.concat(o.semColab ? [] : ACOES_COMIGO);
  let linhas = [];
  try {
    linhas = (await env.DB.prepare(
      `SELECT * FROM (
         SELECT id, onde, tipo, parte, n, ligacao, actor_id AS quem, created_at AS at FROM notificacoes
          WHERE onde IN (SELECT 'u:' || ?1 UNION ALL SELECT 'h:' || value FROM json_each(?3))
            AND created_at >= ?2 AND actor_id IS NOT ?1
         UNION ALL
         SELECT NULL, 'h:' || alvo, acao, '', 1, '', quem, at FROM audit_log
          WHERE alvo IN (SELECT value FROM json_each(?4)) AND at >= ?2 AND acao IN (${sqlLista(ACOES_NA_CASA)}) AND quem <> ?1
         UNION ALL
         SELECT NULL, 'g:' || a.alvo, a.acao, CASE WHEN a.acao IN (${sqlLista(DETALHE_E_CASA)}) THEN a.detalhe ELSE '' END, 1, '', a.quem, a.at
           FROM shared_group_members m JOIN shared_groups g ON g.id = m.group_id AND g.deleted = 0
           JOIN audit_log a ON a.alvo = m.group_id AND a.at >= ?2
          WHERE m.user_id = ?1 AND ?5 = 0 AND a.at > m.joined_at AND a.acao IN (${sqlLista(ACOES_NO_GRUPO)}) AND a.quem <> ?1
         UNION ALL
         SELECT NULL, 'g:' || m.group_id, 'grupo.entrar', '', 1, '', o.user_id, o.joined_at
           FROM shared_group_members m JOIN shared_groups g ON g.id = m.group_id AND g.deleted = 0 AND g.owner_id <> ?1
           JOIN shared_group_members o ON o.group_id = m.group_id AND o.user_id <> ?1
          WHERE m.user_id = ?1 AND ?5 = 0 AND o.joined_at > m.joined_at AND o.joined_at >= ?2
         UNION ALL
         SELECT NULL, 'u:' || alvo, acao, CASE WHEN acao IN (${sqlLista(DETALHE_E_CASA.concat(DETALHE_E_GRUPO))}) THEN detalhe ELSE '' END, 1, '', quem, at
           FROM audit_log WHERE alvo = ?1 AND at >= ?2 AND acao IN (${sqlLista(comigo)}) AND quem <> ?1
       ) ORDER BY at DESC, tipo, quem LIMIT ${MAX_NO_ESTADO}`
    ).bind(meId, desde, JSON.stringify(o.casas.concat([...o.colab.keys()])), JSON.stringify(o.casas), o.semColab ? 1 : 0).all()).results || [];
  } catch (e) {
    return [];
  }
  return linhas.filter((l) => {
    const casa = l.onde.startsWith('h:') ? l.onde.slice(2) : '';
    if (l.tipo === 'casa.apagar' && o.kindsOff.has(l.parte)) return false;
    return !casa || !o.colab.has(casa) || cargoVe(l, o.colab.get(casa).perms);
  }).map((l) => {
    const daEquipa = ACOES_DA_EQUIPA.includes(l.tipo), out = { tipo: l.tipo, at: l.at, quem: daEquipa ? null : l.quem || null };
    // uma linha do rasto não leva o número dela, que contava as ações de toda a gente
    out.id = l.id || [l.tipo, l.onde, out.quem || '', l.at].join('|');
    if (l.onde.startsWith('h:')) out.houseId = l.onde.slice(2);
    if (l.onde.startsWith('g:')) out.groupId = l.onde.slice(2);
    if (l.parte && DETALHE_E_CASA.includes(l.tipo)) out.houseId = l.parte;
    else if (l.parte && DETALHE_E_GRUPO.includes(l.tipo)) out.groupId = l.parte;
    else if (l.parte) out.parte = l.parte;
    if (l.n > 1) out.n = l.n;
    if (l.ligacao) out.ligacao = l.ligacao;
    return out;
  });
}

/* Apaga as linhas com mais de 90 dias, até um teto por passagem (o cron de
   cada dia, index.js). Nunca lança.
   Recebe: env; t (opcional) — a hora em ms.
   Devolve: promessa de { ok, apagadas }. */
export async function podarNotificacoes(env, t = now()) {
  try {
    const r = await env.DB.prepare(
      `DELETE FROM notificacoes WHERE id IN
         (SELECT id FROM notificacoes WHERE created_at < ?1 ORDER BY created_at LIMIT ${PODA_POR_PASSAGEM})`
    ).bind(t - DIAS_NO_SINO * 86400000).run();
    return { ok: true, apagadas: Number(r && r.meta && r.meta.changes) || 0 };
  } catch (e) {
    return { ok: false, apagadas: 0 };
  }
}
