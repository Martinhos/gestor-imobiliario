// As provas do que se dá a testar: nenhum «O que testar» chega ao kanban sem
// os passos terem sido percorridos na app. A regra nasceu a 2026-12-26: o
// Martinho mandou para trás dois cartões cujos passos tinham sido escritos a
// partir do código («o teste não corresponde nada à realidade») e que não
// batiam com o que a app mostrava.
//
// O testes/ui/passos.mjs percorre os passos num browser e escreve um ficheiro
// de provas (JSON): o texto de cada passo, o que estava à vista no ecrã, as
// verificações que se fizeram e uma fotografia. O scripts/kanban.mjs lê-o com
// --provas, tira de lá os passos que publica (não há duas cópias do texto) e
// recusa-o se alguma frase entre « » não estava no ecrã. Este ficheiro é a
// parte sem browser: as regras, para o script e para os testes.

import { readFileSync } from 'node:fs';
import { passosDoTexto } from '../worker/src/lib/kanban.js';

/* As frases que um passo cita entre « », as de fora: uma citação dentro de
   outra («fica com o nome «Transferência»») faz parte da de fora.
   Recebe: texto — o texto do passo.
   Devolve: array de texto, pela ordem, sem as vazias. */
export function citacoes(texto) {
  const out = [];
  let fundo = 0, de = 0;
  const t = String(texto == null ? '' : texto);
  for (let i = 0; i < t.length; i++) {
    if (t[i] === '«') { if (!fundo++) de = i + 1; } else if (t[i] === '»' && fundo && !--fundo) out.push(t.slice(de, i).trim());
  }
  return out.filter(Boolean);
}

/* Um texto para comparar: em minúsculas e sem espaços, porque o ecrã parte
   as frases por linhas e põe títulos em maiúsculas pelo CSS. As aspas e a
   pontuação ficam; as reticências do fim de uma citação não («começa por…»).
   Recebe: texto.
   Devolve: o texto comparável. */
export function comparavel(texto) {
  return String(texto == null ? '' : texto).normalize('NFC').toLowerCase().replace(/[\s\u00a0\u202f\u00ad\u200b]+/g, '').replace(/…+$/, '');
}

/* O que falta a um passo percorrido para contar como provado.
   Recebe: p — o passo da prova: { texto, vi (o que estava à vista), ausentes
   (as frases que o passo diz que não aparecem), confirmado ([{ o, ok }], as
   verificações feitas à mão), erro, semApp (a razão, se não se percorre na
   app) }.
   Devolve: array de frases com o que falta; vazio se está provado. */
export function faltasDoPasso(p) {
  if (!p || !String(p.texto || '').trim()) return ['o passo não tem texto'];
  if (p.semApp) return String(p.semApp).trim().length >= 12 ? [] : ['a razão de não se percorrer na app é curta de mais'];
  const faltas = [], vi = comparavel(p.vi), ausentes = (p.ausentes || []).map(comparavel);
  if (p.erro) faltas.push('rebentou: ' + p.erro);
  if (!vi) faltas.push('não há nada do que se viu');
  citacoes(p.texto).forEach((c) => {
    const k = comparavel(c);
    if (ausentes.includes(k)) { if (vi.includes(k)) faltas.push('«' + c + '» devia não aparecer, e estava no ecrã'); } else if (!vi.includes(k)) faltas.push('«' + c + '» não estava no ecrã');
  });
  (p.confirmado || []).forEach((c) => { if (!c.ok) faltas.push('não se confirmou: ' + c.o); });
  // um «confirma que…» sem frase citada só se prova com uma verificação escrita
  if (/\bconfirma\b/i.test(p.texto) && !citacoes(p.texto).length && !(p.confirmado || []).length) faltas.push('pede para confirmar e não tem nenhuma verificação');
  return faltas;
}

/* O que falta a um ficheiro de provas para os testes dele se publicarem.
   Recebe: prova — { chave, versao, testes: [{ titulo, passos: […] }] }; o —
   { chave (a do cartão), versao (a do commit que se publica, ou 0) }.
   Devolve: array de frases; vazio se serve. */
export function faltasDaProva(prova, o) {
  const f = [], pede = o || {};
  if (!prova || !Array.isArray(prova.testes) || !prova.testes.length) return ['o ficheiro não tem testes percorridos'];
  if (pede.chave && prova.chave !== pede.chave) f.push('as provas são do ' + prova.chave + ', e o cartão é o ' + pede.chave);
  if (pede.versao && !(Number(prova.versao) >= pede.versao)) f.push('os passos foram percorridos na v' + prova.versao + ', e o commit é da v' + pede.versao + ': percorre-os outra vez');
  prova.testes.forEach((t, i) => {
    const nome = 'teste ' + (i + 1) + (t.titulo ? ' (' + t.titulo + ')' : ''), passos = t.passos || [];
    if (prova.testes.length > 1 && !String(t.titulo || '').trim()) f.push(nome + ': falta o título');
    if (!passos.length) f.push(nome + ': sem passos');
    passos.forEach((p, n) => faltasDoPasso(p).forEach((x) => f.push(nome + ', passo ' + (n + 1) + ': ' + x)));
    if (passos.length && passos.every((p) => p.semApp)) f.push(nome + ': nenhum passo se percorreu na app (para isso há o --sem-provas)');
    const lidos = passos.length > 1 ? passosDoTexto(textoDosPassos(t)) : null;
    if (passos.length > 1 && !(lidos && lidos.length === 1 && lidos[0].passos.length === passos.length)) f.push(nome + ': os passos numerados não se leem como uma lista');
  });
  return f;
}

/* Os passos de um teste no molde do kanban, numerados.
   Recebe: t — o teste da prova.
   Devolve: «1. … 2. …». */
export function textoDosPassos(t) {
  return (t.passos || []).map((p, i) => (i + 1) + '. ' + String(p.texto).replace(/\s+/g, ' ').trim()).join(' ');
}

/* Os testes de uma prova, como o --teste do kanban.mjs os dá.
   Recebe: prova.
   Devolve: [{ titulo, passos }]. */
export function testesDaProva(prova) {
  return prova.testes.map((t) => ({ titulo: String(t.titulo || '').trim(), passos: textoDosPassos(t) }));
}

/* Os passos que ninguém percorreu na app (um email, uma notificação do
   Android), com a razão, para a nota os dizer a quem testa.
   Recebe: prova.
   Devolve: a frase, ou '' se se percorreram todos. */
export function porPercorrer(prova) {
  const l = prova.testes.flatMap((t) => (t.passos || []).map((p, i) => (p.semApp ? (t.titulo ? '«' + t.titulo + '», ' : '') + 'passo ' + (i + 1) + ' (' + String(p.semApp).trim() + ')' : ''))).filter(Boolean);
  return l.length ? 'Não percorri na app: ' + l.join('; ') + '.' : '';
}

/* Lê um ficheiro de provas.
   Recebe: ficheiro — o caminho.
   Devolve: a prova; lança Error com a razão se não existir ou não for JSON. */
export function lerProvas(ficheiro) {
  let t;
  try { t = readFileSync(ficheiro, 'utf8'); } catch (e) { throw new Error('não consegui ler as provas em ' + ficheiro); }
  try { return JSON.parse(t); } catch (e) { throw new Error('as provas em ' + ficheiro + ' não são JSON'); }
}
