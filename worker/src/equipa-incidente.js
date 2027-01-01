/* O incidente no back office (KAN-526): ligar, mudar e desligar a faixa que
   quem abre a app lê no topo, quando a equipa já sabe de um problema. Vive na
   Operação, que só o master e o admin abrem, e só eles lhe mexem: é aqui, no
   servidor, que isso se confere. Cada mudança escreve primeiro no audit_log.

   A app lê o resultado em rotas/incidente.js. O CLIENTE_INCIDENTE, no fim, é
   o lado do browser: entra no /equipa/guiao.js (equipa-guiao.js:GUIAO) e usa
   as peças dele (pedir, enviar, formulario, avisar). Como os outros guiões: um
   String.raw sem crases nem cifrão com chaveta lá dentro. */

import { json, err, body, now } from './lib/http.js';
import { auditar } from './lib/auditoria.js';
import { comoLista } from './lib/papeis.js';
import { incidenteAtual } from './rotas/incidente.js';

// o tamanho da frase: cabe em quatro linhas num telemóvel
export const MAX_TEXTO = 140;
// o máximo que um incidente fica ligado: uma faixa esquecida deixa de se ler
export const MAX_MS = 7 * 86400000;

/* Onde a faixa pode aparecer: a app toda, ou um separador, com o nome que a
   app lhe dá (web/app/navegacao.js:TABS; testes/incidente.test.js compara as
   duas listas). */
export const ONDE = [
  ['toda', 'Toda a app'], ['dashboard', 'Visão geral'], ['properties', 'Imóveis'], ['groups', 'Grupos'], ['contracts', 'Contratos'],
  ['visits', 'Visitas'], ['tenants', 'Inquilinos'], ['owners', 'Proprietários'], ['colaboradores', 'Colaboradores'],
  ['transactions', 'Movimentos'], ['recurring', 'Planeados'], ['calendar', 'Calendário'], ['credits', 'Créditos'],
  ['projections', 'Projeções'], ['reports', 'Avaliação'], ['fisco', 'IRS'], ['settings', 'Definições'],
];

/* Se esta pessoa da equipa pode ligar, mudar e desligar o incidente.
   Recebe: eu — a sessão de equipa, com papeis (lista) ou papel.
   Devolve: true só para o master e o admin. */
export const podeNoIncidente = (eu) => comoLista(eu.papeis || eu.papel).some((p) => p === 'master' || p === 'admin');

/* O que vem do formulário, conferido.
   Recebe: b — { texto, onde, ate }; agora — em ms.
   Devolve: { texto, onde, ate } limpos, ou { erro } com a frase da recusa. */
export function conferirIncidente(b, agora) {
  const texto = String(b.texto == null ? '' : b.texto).replace(/\s+/g, ' ').trim();
  if (!texto) return { erro: 'Escreve o que se passa.' };
  if (texto.length > MAX_TEXTO) return { erro: 'O texto tem ' + texto.length + ' caracteres, e cabem ' + MAX_TEXTO + '.' };
  const onde = ONDE.find((o) => o[0] === b.onde);
  if (!onde) return { erro: 'Escolhe onde aparece.' };
  const ate = typeof b.ate === 'number' && Number.isFinite(b.ate) ? Math.floor(b.ate) : 0;
  if (!ate) return { erro: 'Escolhe até quando fica ligado.' };
  if (ate <= agora) return { erro: 'Essa hora já passou. Escolhe uma mais à frente.' };
  if (ate > agora + MAX_MS) return { erro: 'Um incidente fica ligado até sete dias. Escolhe uma data mais próxima.' };
  return { texto, onde: onde[0], ate };
}

const SEM_RASTO = 'A auditoria não está a escrever: sem rasto não se mexe na faixa.';
const JA_NAO_HA = 'Este incidente já não está ligado.';

/* A linha do audit_log: o que se leu na app, onde e até quando.
   Recebe: i — { texto, onde, ate }.
   Devolve: o texto. */
const porExtenso = (i) => '«' + i.texto + '» · ' + ONDE.find((o) => o[0] === i.onde)[1] + ' · até ' + new Date(i.ate).toISOString();

/* As rotas do incidente, em /api/equipa/incidente: o GET diz o que está ligado
   e onde pode aparecer; o POST leva { acao: 'ligar', 'mudar' ou 'desligar' }, e
   ao mudar o mudadoEm que quem pede tinha à vista.
   Recebe: c — o contexto da rota, com a sessão de equipa em eu.
   Devolve: promessa da Response. */
export async function rotasIncidenteDaEquipa(c) {
  const { env, request, method, eu } = c;
  if (!podeNoIncidente(eu)) return err(403, 'A faixa de incidente é só do master e do admin.');
  const agora = now();
  const atual = await incidenteAtual(env, agora);
  if (method === 'GET') {
    return json({
      incidente: atual && {
        id: atual.id, texto: atual.texto, onde: atual.onde, ate: atual.ate,
        ligadoNome: atual.ligado_nome, ligadoEm: atual.ligado_em, mudadoNome: atual.mudado_nome, mudadoEm: atual.mudado_em,
      },
      ondes: ONDE.map(([valor, rotulo]) => ({ valor, rotulo })), maxTexto: MAX_TEXTO, maxMs: MAX_MS,
    });
  }
  if (method !== 'POST') return err(405, 'Método não suportado.');
  const b = (await body(request)) || {};
  const quem = String(eu.nome || '');

  if (b.acao === 'desligar') {
    if (!atual || atual.id !== b.id) return err(404, JA_NAO_HA);
    if (!(await auditar(env, eu, 'incidente.desligar', atual.id, porExtenso(atual)))) return err(500, SEM_RASTO);
    await env.DB.prepare('DELETE FROM incidente WHERE um = 1 AND id = ?').bind(atual.id).run();
    return json({ ok: true });
  }
  if (b.acao !== 'ligar' && b.acao !== 'mudar') return err(400, 'Ação desconhecida.');

  const novo = conferirIncidente(b, agora);
  if (novo.erro) return err(400, novo.erro);

  if (b.acao === 'ligar') {
    const jaHa = 'Já há um incidente ligado. Muda esse, ou desliga-o primeiro.';
    if (atual) return err(409, jaHa);
    const id = crypto.randomUUID();
    if (!(await auditar(env, eu, 'incidente.ligar', id, porExtenso(novo)))) return err(500, SEM_RASTO);
    // a linha de um incidente passado do prazo dá lugar a este; a de um que outra pessoa ligou entretanto, não
    const r = await env.DB.prepare(
      `INSERT INTO incidente (um, id, texto, onde, ate, ligado_nome, ligado_em, mudado_nome, mudado_em) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (um) DO UPDATE SET id = excluded.id, texto = excluded.texto, onde = excluded.onde, ate = excluded.ate,
         ligado_nome = excluded.ligado_nome, ligado_em = excluded.ligado_em, mudado_nome = excluded.mudado_nome, mudado_em = excluded.mudado_em
       WHERE incidente.ate <= ?`
    ).bind(id, novo.texto, novo.onde, novo.ate, quem, agora, quem, agora, agora).run();
    if (!r.meta.changes) return err(409, jaHa);
    return json({ ok: true, id });
  }

  const outraPessoa = 'Este incidente mudou entretanto. Fecha esta janela, atualiza a Operação e vê como está.';
  if (!atual || atual.id !== b.id) return err(404, JA_NAO_HA);
  if (atual.mudado_em !== b.mudadoEm) return err(409, outraPessoa);
  if (!(await auditar(env, eu, 'incidente.mudar', atual.id, porExtenso(novo)))) return err(500, SEM_RASTO);
  // o mudado_em anda sempre para a frente: duas mudanças no mesmo milissegundo não passam uma pela outra
  const r = await env.DB.prepare(
    'UPDATE incidente SET texto = ?, onde = ?, ate = ?, mudado_nome = ?, mudado_em = ? WHERE um = 1 AND id = ? AND mudado_em = ?'
  ).bind(novo.texto, novo.onde, novo.ate, quem, Math.max(agora, atual.mudado_em + 1), atual.id, atual.mudado_em).run();
  if (!r.meta.changes) return err(409, outraPessoa);
  return json({ ok: true, id: atual.id });
}

export const CLIENTE_INCIDENTE = String.raw`
/* --------------------------- o incidente (KAN-526) --------------------------- */

// a última resposta do servidor: o incidente ligado (ou null) e as escolhas do formulário
var incDados = null;

/* Um instante como o campo de data e hora o quer, na hora de quem vê.
   Recebe: t — em ms.
   Devolve: AAAA-MM-DDTHH:MM. */
function incLocal(t) {
  var d = new Date(t);
  return d.getFullYear() + '-' + dois(d.getMonth() + 1) + '-' + dois(d.getDate()) + 'T' + dois(d.getHours()) + ':' + dois(d.getMinutes());
}
/* Lê o incidente e pinta o cartão dele no topo da Operação. Sem nenhum ligado
   não há cartão: liga-se no «Incidente» do cabeçalho.
   Devolve: promessa dos dados (null quando a leitura falha, e o sítio di-lo). */
function verIncidente() {
  return pedir('/api/equipa/incidente').then(function (d) {
    incDados = d;
    var sitio = el('opIncidente');
    if (sitio) sitio.innerHTML = incCartao(d);
    return d;
  }).catch(function (e) {
    var sitio = el('opIncidente');
    if (sitio) sitio.innerHTML = '<p class="erro-txt" role="alert">Não foi possível ler o incidente. ' + esc(e && e.message ? e.message : '') + '</p>';
    return null;
  });
}
/* O cartão do incidente ligado: o texto, onde aparece, até quando, quem o
   ligou e quem o mudou, com Mudar e Desligar.
   Recebe: d — a resposta do servidor ({ incidente, ondes }).
   Devolve: o HTML, ou '' sem nenhum ligado. */
function incCartao(d) {
  var i = d && d.incidente;
  if (!i) return '';
  var sitio = (d.ondes || []).filter(function (o) { return o.valor === i.onde; })[0];
  return '<section class="card card-pad" aria-labelledby="titIncidente"><div class="card-cab-txt">' +
    '<div class="card-tit-linha"><h2 id="titIncidente" class="card-tit">Incidente</h2>' + badge('wa', 'Ligado') + '</div>' +
    '<p class="forte quebra">' + esc(i.texto) + '</p>' +
    '<p class="sub n">' + esc(sitio ? sitio.rotulo : i.onde) + ' · até ' + esc(data(i.ate)) + '</p>' +
    '<p class="sub n">Ligado por ' + esc(i.ligadoNome || 'alguém da equipa') + ' a ' + esc(data(i.ligadoEm)) +
    (i.mudadoEm > i.ligadoEm ? ' · mudado por ' + esc(i.mudadoNome || 'alguém da equipa') + ' a ' + esc(data(i.mudadoEm)) : '') + '</p></div>' +
    '<div class="chips"><button type="button" class="btn sm"' + comAcao('abrirIncidente') + '>Mudar</button>' +
    '<button type="button" class="btn sm texto-perigo"' + comAcao('desligarIncidente') + '>Desligar</button></div></section>';
}
/* A janela de ligar um incidente ou, com um ligado, de o mudar. Lê primeiro o
   que está ligado: outra pessoa pode ter-lhe mexido.
   Devolve: promessa — abre a janela. */
function abrirIncidente() {
  return verIncidente().then(function (d) {
    if (!d) return;
    var i = d.incidente, agora = Date.now();
    formulario(i ? 'Mudar o incidente' : 'Ligar um incidente', [
      { nome: 'texto', rotulo: 'O que se passa', tipo: 'area', max: d.maxTexto, valor: i ? i.texto : '', exemplo: 'Ex: A entrada com a Google está a falhar.' },
      { nome: 'onde', rotulo: 'Onde aparece', tipo: 'escolha', opcoes: d.ondes, ajuda: '«Toda a app» inclui o ecrã de entrada.' },
      { nome: 'ate', rotulo: 'Até quando', tipo: 'datetime-local', ajuda: 'Desliga-se sozinho a esta hora. No máximo, sete dias.' },
    ], function (v) {
      return enviar('/api/equipa/incidente', { acao: i ? 'mudar' : 'ligar', id: i ? i.id : undefined, mudadoEm: i ? i.mudadoEm : undefined,
        texto: v.texto, onde: v.onde, ate: new Date(v.ate).getTime() }).then(function () {
        avisar(i ? 'Incidente mudado.' : 'Incidente ligado. Quem abrir a app lê-o dentro de um minuto.');
        verIncidente();
      });
    }, { texto: 'Aparece numa faixa no topo da app, com «Já se sabe e está a ser tratado.» a seguir. No pedido de ajuda, aparece por cima do formulário.', botao: i ? 'Guardar' : 'Ligar' });
    var ate = el('campo-ate'), sitios = el('campo-onde');
    if (ate) { ate.min = incLocal(agora); ate.max = incLocal(agora + d.maxMs); ate.value = incLocal(i ? i.ate : agora + 4 * 3600000); }
    if (i && sitios && sitios.querySelectorAll) Array.prototype.forEach.call(sitios.querySelectorAll('input'), function (r) { r.checked = r.value === i.onde; });
  });
}
/* A janela de desligar o incidente ligado.
   Devolve: nada — abre a janela; ao confirmar, desliga-o no servidor. */
function desligarIncidente() {
  var i = incDados && incDados.incidente;
  if (!i) return;
  formulario('Desligar o incidente?', [], function () {
    return enviar('/api/equipa/incidente', { acao: 'desligar', id: i.id }).then(function () {
      avisar('Incidente desligado.');
      verIncidente();
    });
  }, { texto: 'A faixa sai da app. Quem a tem aberta deixa de a ver daí a poucos minutos.', botao: 'Desligar' });
}
ACOES.abrirIncidente = function () { abrirIncidente(); };
ACOES.desligarIncidente = function () { desligarIncidente(); };
`;
