/* Os objetivos da equipa e os roadmaps: as regras que se partilham.
   ---------------------------------------------------------------
   Cada pessoa da equipa define objetivos no back office (o do dev e o da
   produção mostram os mesmos, da base da equipa) e pede ao Claude o roadmap
   de cada um (migrations-equipa/0001_objetivos.sql). Escrevem nos
   mesmos objetivos três sítios: as rotas do worker (worker/src/rotas/
   objetivos.js), o script com que o Claude escreve os roadmaps pedidos
   (scripts/objetivos.mjs) e, mais tarde, uma ferramenta do MCP. Para os três
   dizerem o mesmo, as regras vivem aqui, uma vez: os tetos, o dia escrito
   AAAA-MM-DD, o intervalo de um passo, as dependências (só entre irmãos e sem
   ciclos), a profundidade, o estado de um passo e o progresso, as etiquetas
   de um objetivo (KAN-556, as regras das do kanban), e o confereRoadmap, que
   valida e aplana o JSON que o Claude escreve.

   O guião do back office (worker/src/equipa-objetivos.js) não importa
   módulos: copia o estadoDoPasso, o diaValido e a etiquetaNormal, e o
   testes/objetivos-cliente.test.js obriga as cópias a darem o mesmo que estes.

   Uma recusa é um Error com .recusa = {status, frase, campo}, a forma das
   rotas do back office (rotas/kanban.js:recusa): o servidor devolve-a como
   está, e o formulário põe a frase junto ao campo. */

// Os tetos do que se escreve, em caracteres.
export const MAX_TITULO = 200;
export const MAX_DESCRICAO = 4000;
export const MAX_NOTA = 8000;
// A nota de um pedido ao Claude («o que o Claude deve saber»).
export const MAX_PEDIDO = 2000;
// Os níveis de um roadmap: passo → subpasso → … (o passo do objetivo é o nível 1).
export const MAX_NIVEIS = 4;
// Os passos vivos de um objetivo, em todos os níveis (os removidos, que o Anular pode repor, não contam).
export const MAX_PASSOS = 300;
// Os irmãos de que um passo depende.
export const MAX_DEPENDE = 20;
// Os passos de um nível que o Claude escreve de uma vez (o roadmap ou o detalhe de um passo).
export const MAX_POR_NIVEL = 20;
// Os objetivos vivos de cada pessoa.
export const MAX_OBJETIVOS = 100;
// O passo das posições entre irmãos (a menor primeiro), como no kanban.
export const PASSO_POSICAO = 1024;
// Uma etiqueta de um objetivo, em caracteres, e quantas leva um objetivo (as do kanban, rotas/kanban.js).
export const MAX_ETIQUETA = 40;
export const MAX_ETIQUETAS = 20;
// Os caracteres que uma etiqueta não leva: os de controlo, as marcas de largura zero e as que mudam o sentido do texto.
// eslint-disable-next-line no-control-regex
export const RE_CONTROLO = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/;
// Uma ref de um passo no JSON do roadmap.
const RE_REF = /^[a-z0-9][a-z0-9-]{0,39}$/;
const DIA = 86400000;

/* Uma recusa com a forma das rotas do back office.
   Recebe: frase — o que se diz a quem escreveu; campo (opcional) — o campo do
   formulário onde a frase fica; status (opcional) — 400 por omissão.
   Devolve: o Error, com .recusa = {status, frase, campo}. */
export function recusa(frase, campo, status) {
  const e = new Error(frase);
  e.recusa = { status: status || 400, frase, campo: campo || null };
  return e;
}

/* Um dia que exista, escrito AAAA-MM-DD.
   Recebe: v — qualquer valor.
   Devolve: true só para uma string AAAA-MM-DD de um dia do calendário. */
export function diaValido(v) {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(v + 'T00:00:00Z');
  return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

/* O dia de hoje em Lisboa (a equipa e as datas dos roadmaps são de cá).
   Recebe: agora (opcional) — o instante em milissegundos; Date.now() por omissão.
   Devolve: 'AAAA-MM-DD'. */
export function hojeEmLisboa(agora) {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Lisbon', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date(agora == null ? Date.now() : agora));
  const v = (t) => (partes.find((p) => p.type === t) || {}).value;
  return v('year') + '-' + v('month') + '-' + v('day');
}

/* Um dia mais n dias.
   Recebe: dia — 'AAAA-MM-DD' válido; n — dias (inteiro, pode ser negativo).
   Devolve: 'AAAA-MM-DD'. */
export function somarDias(dia, n) {
  return new Date(Date.parse(dia + 'T00:00:00Z') + n * DIA).toISOString().slice(0, 10);
}

/* Os dias de a até b.
   Recebe: a, b — 'AAAA-MM-DD' válidos.
   Devolve: inteiro — b menos a, em dias (negativo quando b vem antes). */
export function diasEntre(a, b) {
  return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / DIA);
}

/* Um texto do corpo, aparado, com teto e, se for preciso, obrigatório.
   Recebe: v — o valor; campo — o nome do campo (para a recusa); max — o teto;
   obrigatorio — true quando não pode ficar vazio; nome — o nome por extenso
   na frase («O título»).
   Devolve: a string aparada (NFC). Lança a recusa noutro caso. */
export function confereTexto(v, campo, max, obrigatorio, nome) {
  if (v == null) v = '';
  if (typeof v !== 'string') throw recusa(nome + ' é um texto.', campo);
  const t = v.normalize('NFC').trim();
  if (obrigatorio && !t) throw recusa(nome + ' é obrigatório.', campo);
  if (t.length > max) throw recusa(nome + ' tem até ' + max + ' caracteres.', campo);
  return t;
}

/* Um título: um texto obrigatório numa linha só (as quebras e os espaços
   seguidos passam a um espaço, como os títulos do kanban), até MAX_TITULO.
   Recebe: v — o valor do corpo; campo — o nome do campo, para a recusa.
   Devolve: o título. Lança a recusa no campo. */
export function confereTitulo(v, campo) {
  const t = confereTexto(typeof v === 'string' ? v.replace(/\s+/g, ' ') : v, campo, MAX_TITULO, true, 'O título');
  return t;
}

/* Uma etiqueta normalizada, como as do kanban (rotas/kanban.js:etiquetaNormal):
   minúsculas, sem espaços à volta, os espaços e as vírgulas de dentro a hífen.
   Recebe: v — o texto.
   Devolve: a etiqueta ('' quando não sobra nada). */
export function etiquetaNormal(v) {
  return String(v).normalize('NFC').trim().toLowerCase().replace(/[\s,]+/g, '-');
}

/* As etiquetas de um objetivo, com as regras das do kanban: normalizadas,
   sem repetidas, sem caracteres de controlo, até MAX_ETIQUETA caracteres cada
   e MAX_ETIQUETAS por objetivo, por ordem.
   Recebe: v — a lista do corpo (null e undefined são nenhuma).
   Devolve: a lista. Lança a recusa no campo etiquetas noutro caso. */
export function etiquetasValidas(v) {
  if (v == null) return [];
  if (!Array.isArray(v)) throw recusa('As etiquetas vão numa lista.', 'etiquetas');
  const out = [];
  for (const x of v) {
    if (typeof x !== 'string') throw recusa('Cada etiqueta é um texto.', 'etiquetas');
    const e = etiquetaNormal(x);
    if (!e) continue;
    // os de controlo e os que mudam o sentido ou escondem o texto (as marcas bidi e as de largura zero)
    if (RE_CONTROLO.test(e)) throw recusa('Uma etiqueta não leva caracteres de controlo.', 'etiquetas');
    if (e.length > MAX_ETIQUETA) throw recusa('Uma etiqueta tem até ' + MAX_ETIQUETA + ' caracteres.', 'etiquetas');
    if (out.indexOf(e) < 0) out.push(e);
    if (out.length > MAX_ETIQUETAS) throw recusa('Um objetivo leva até ' + MAX_ETIQUETAS + ' etiquetas.', 'etiquetas');
  }
  return out.sort();
}

/* As etiquetas guardadas num objetivo (a coluna etiquetas, uma lista JSON),
   lidas sem confiar nelas: o que não for uma lista de textos fica de fora.
   Recebe: texto — o valor da coluna (pode faltar, numa base antes da 0002).
   Devolve: a lista dos textos. */
export function lerEtiquetas(texto) {
  if (typeof texto !== 'string' || !texto) return [];
  try {
    const l = JSON.parse(texto);
    return Array.isArray(l) ? l.filter((x) => typeof x === 'string' && x) : [];
  } catch (e) {
    return [];
  }
}

/* ------------------------------- a pesquisa ------------------------------- */

// O texto da pesquisa da lista, em caracteres (o resto não se lê).
export const MAX_PESQUISA = 200;

/* Um texto sem acentos nem maiúsculas, para a pesquisa: o deacc da app
   (web/app/formato.js), com as letras compostas desfeitas.
   Recebe: v — o texto (ou qualquer valor).
   Devolve: o texto em minúsculas, sem as marcas dos acentos. */
export function semAcentos(v) {
  return String(v == null ? '' : v).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

/* Os termos de uma pesquisa, como a da app (vistas.js:lfHit): as frases entre
   aspas inteiras, e as palavras soltas, cada um sem acentos nem maiúsculas.
   Recebe: q — o que se escreveu (só os primeiros MAX_PESQUISA caracteres contam).
   Devolve: a lista dos termos ([] sem pesquisa). */
export function termosDaPesquisa(q) {
  const termos = [];
  String(q == null ? '' : q).slice(0, MAX_PESQUISA)
    .replace(/"([^"]*)"/g, (m, frase) => { if (frase.trim()) termos.push(semAcentos(frase.trim())); return ' '; })
    .split(/\s+/).forEach((w) => { if (w) termos.push(semAcentos(w)); });
  return termos;
}

/* Um objetivo casa com a pesquisa? Todos os termos têm de estar no que se
   escreveu nele: o título, a descrição, as etiquetas, e os títulos e as notas
   dos passos e dos subpassos (cada termo pode estar num sítio diferente).
   Recebe: textos — os textos do objetivo (os vazios não contam); termos — os
   de termosDaPesquisa.
   Devolve: true quando casa (sem termos, sempre). */
export function casaPesquisa(textos, termos) {
  if (!termos || !termos.length) return true;
  const palheiro = (textos || []).filter((t) => t != null && t !== '').map(semAcentos).join('\n');
  return termos.every((t) => palheiro.includes(t));
}

/* Uma data do corpo: AAAA-MM-DD, ou nada.
   Recebe: v — o valor (null, undefined e '' são sem data); campo — o nome do campo.
   Devolve: null ou o dia. Lança a recusa quando não é um dia que exista. */
export function confereData(v, campo) {
  if (v == null || v === '') return null;
  if (!diaValido(v)) throw recusa('Essa data não é um dia que exista (escreve-se AAAA-MM-DD).', campo);
  return v;
}

/* O intervalo de um passo: as duas datas ou nenhuma, e o fim nunca antes do início.
   Recebe: inicio, fim — null ou 'AAAA-MM-DD' (já conferidos); exigir — true
   quando o passo tem de ter datas (o objetivo tem data-alvo).
   Devolve: {inicio, fim}. Lança a recusa no campo que falha. */
export function confereIntervalo(inicio, fim, exigir) {
  if (!inicio && !fim) {
    if (exigir) throw recusa('Este objetivo tem data-alvo: o passo precisa do início e do fim.', 'inicio');
    return { inicio: null, fim: null };
  }
  if (!inicio) throw recusa('Falta o início.', 'inicio');
  if (!fim) throw recusa('Falta o fim.', 'fim');
  if (fim < inicio) throw recusa('O fim não pode vir antes do início.', 'fim');
  return { inicio, fim };
}

/* Se as dependências fazem um ciclo (A depende de B que depende de A).
   Recebe: ligacoes — [[passo, dependeDe], …] (ids ou refs, strings).
   Devolve: true quando há um ciclo. */
export function temCiclo(ligacoes) {
  const de = new Map();
  for (const [a, b] of ligacoes) {
    if (!de.has(a)) de.set(a, []);
    de.get(a).push(b);
  }
  const estado = new Map(); // 1 = a visitar, 2 = feito
  const visitar = (n) => {
    const e = estado.get(n);
    if (e === 1) return true;
    if (e === 2) return false;
    estado.set(n, 1);
    for (const m of de.get(n) || []) if (visitar(m)) return true;
    estado.set(n, 2);
    return false;
  };
  for (const n of de.keys()) if (visitar(n)) return true;
  return false;
}

/* As dependências de um passo: uma lista de irmãos, sem repetidos, sem o
   próprio passo e sem fazer um ciclo com as ligações que já existem.
   Recebe: passoId — o id do passo (o novo também tem id antes de se gravar);
   depende — o valor do corpo (lista de ids, ou nada); irmaos — os ids dos
   outros passos vivos com o mesmo objetivo e o mesmo pai; ligacoes — as
   ligações que já existem entre esses irmãos, [[passo, dependeDe], …].
   Devolve: a lista de ids, sem repetidos. Lança a recusa no campo 'depende'. */
export function confereDependencias(passoId, depende, irmaos, ligacoes) {
  if (depende == null) return [];
  if (!Array.isArray(depende)) throw recusa('As dependências vão numa lista.', 'depende');
  const vivos = new Set(irmaos);
  const out = [];
  for (const d of depende) {
    if (typeof d !== 'string') throw recusa('Cada dependência é o id de um passo.', 'depende');
    if (d === passoId) throw recusa('Um passo não pode depender de si próprio.', 'depende');
    if (!vivos.has(d)) throw recusa('Um passo só depende de outro do mesmo nível.', 'depende');
    if (out.indexOf(d) < 0) out.push(d);
  }
  if (out.length > MAX_DEPENDE) throw recusa('Um passo depende de até ' + MAX_DEPENDE + ' outros.', 'depende');
  const outras = ligacoes.filter(([a]) => a !== passoId);
  if (temCiclo(outras.concat(out.map((d) => [passoId, d])))) {
    throw recusa('Assim fica um ciclo: um destes passos já depende deste.', 'depende');
  }
  return out;
}

/* O nível de um passo na árvore (o passo do objetivo é o 1).
   Recebe: paiId — o id do pai (ou null); paiDe — função que dá o pai_id de
   um id (ou null quando é do objetivo).
   Devolve: o nível que um filho de paiId teria (1 quando paiId é null). */
export function nivelDoFilho(paiId, paiDe) {
  let n = 1;
  let p = paiId;
  const vistos = new Set();
  while (p) {
    if (vistos.has(p)) break;
    vistos.add(p);
    n++;
    p = paiDe(p);
  }
  return n;
}

/* O estado de um passo, para o ícone, o traço e a cor.
   Recebe: p — {feito_at, inicio, fim}; hoje — 'AAAA-MM-DD'.
   Devolve: 'feito' (marcado), 'atrasado' (o fim já passou e não está feito),
   'a-decorrer' (já começou e o fim não passou) ou 'por-fazer'. */
export function estadoDoPasso(p, hoje) {
  if (p.feito_at) return 'feito';
  if (p.fim && p.fim < hoje) return 'atrasado';
  if (p.inicio && p.inicio <= hoje) return 'a-decorrer';
  return 'por-fazer';
}

/* O progresso de uma lista de passos (de um nível, ou de todos).
   Recebe: passos — [{feito_at}, …].
   Devolve: {feitos, total}. */
export function progresso(passos) {
  let feitos = 0;
  for (const p of passos) if (p.feito_at) feitos++;
  return { feitos, total: passos.length };
}

/* O JSON que o Claude escreve (o roadmap de um objetivo, ou os subpassos de
   um passo), validado e aplanado pela ordem em que se grava (os pais antes
   dos filhos). A forma:
     { "passos": [ { "ref": "pesquisa", "titulo": "…", "nota": "…",
                     "inicio": "2026-12-15", "fim": "2027-01-10",
                     "depende": ["outra-ref"], "passos": [ …os subpassos… ] }, … ] }
   As regras: de 1 a MAX_POR_NIVEL passos por nível; refs únicas em todo o
   JSON; depende só aponta para irmãos e sem ciclos; a profundidade cabe nos
   MAX_NIVEIS a contar do nível de partida. As datas: com intervalo (o
   objetivo tem data-alvo, ou o passo pai tem datas), cada passo tem as duas,
   dentro do intervalo, e começa no dia do fim de cada dependência ou
   depois; sem intervalo, nenhum passo leva datas.
   Recebe: entrada — o objeto lido do ficheiro; opcoes — {nivel: o nível dos
   passos de cima (1 no roadmap; o nível do pai + 1 no detalhe), intervalo:
   null ou {inicio, fim} (de hoje à data-alvo, ou as datas do pai), jaHa: o
   número de passos que o objetivo já tem}.
   Devolve: [{ref, paiRef, nivel, titulo, nota, inicio, fim, depende, posicao}]
   pela ordem de gravar. Lança a recusa (com o campo = a ref) na primeira
   coisa que falha. */
export function confereRoadmap(entrada, opcoes) {
  const nivel0 = (opcoes && opcoes.nivel) || 1;
  const intervalo0 = (opcoes && opcoes.intervalo) || null;
  const jaHa = (opcoes && opcoes.jaHa) || 0;
  if (!entrada || typeof entrada !== 'object' || !Array.isArray(entrada.passos)) {
    throw recusa('O roadmap é um objeto com a lista «passos».', 'passos');
  }
  const refs = new Set();
  const out = [];
  const nivelar = (lista, nivel, paiRef, intervalo) => {
    if (!Array.isArray(lista) || !lista.length) throw recusa('Cada nível tem pelo menos um passo.', paiRef || 'passos');
    if (lista.length > MAX_POR_NIVEL) throw recusa('Cada nível tem até ' + MAX_POR_NIVEL + ' passos.', paiRef || 'passos');
    if (nivel > MAX_NIVEIS) throw recusa('Um roadmap tem até ' + MAX_NIVEIS + ' níveis.', paiRef || 'passos');
    const deste = [];
    lista.forEach((x, i) => {
      if (!x || typeof x !== 'object') throw recusa('Cada passo é um objeto.', paiRef || 'passos');
      const ref = x.ref;
      if (typeof ref !== 'string' || !RE_REF.test(ref)) throw recusa('A ref «' + String(ref) + '» não serve (minúsculas, algarismos e hífenes, até 40).', 'ref');
      if (refs.has(ref)) throw recusa('A ref «' + ref + '» repete-se.', ref);
      refs.add(ref);
      const titulo = confereTitulo(x.titulo, ref);
      const nota = confereTexto(x.nota, ref, MAX_NOTA, false, 'A nota');
      const inicio = confereData(x.inicio, ref);
      const fim = confereData(x.fim, ref);
      if (intervalo) {
        if (!inicio || !fim) throw recusa('O passo «' + ref + '» precisa do início e do fim.', ref);
        if (fim < inicio) throw recusa('No passo «' + ref + '» o fim vem antes do início.', ref);
        if (inicio < intervalo.inicio || fim > intervalo.fim) {
          throw recusa('O passo «' + ref + '» sai de ' + intervalo.inicio + ' a ' + intervalo.fim + '.', ref);
        }
      } else if (inicio || fim) {
        throw recusa('Sem data-alvo nem datas no passo de cima, o passo «' + ref + '» fica sem datas.', ref);
      }
      const depende = x.depende == null ? [] : x.depende;
      if (!Array.isArray(depende) || depende.some((d) => typeof d !== 'string')) throw recusa('O «depende» do passo «' + ref + '» é uma lista de refs.', ref);
      if (depende.length > MAX_DEPENDE) throw recusa('O passo «' + ref + '» depende de até ' + MAX_DEPENDE + ' outros.', ref);
      const item = { ref, paiRef, nivel, titulo, nota, inicio, fim, depende: [...new Set(depende)], posicao: (i + 1) * PASSO_POSICAO, filhos: x.passos };
      deste.push(item);
    });
    const destesRefs = new Set(deste.map((d) => d.ref));
    const porRef = new Map(deste.map((d) => [d.ref, d]));
    for (const d of deste) {
      for (const r of d.depende) {
        if (r === d.ref) throw recusa('O passo «' + d.ref + '» não pode depender de si próprio.', d.ref);
        if (!destesRefs.has(r)) throw recusa('O passo «' + d.ref + '» só depende de passos do mesmo nível («' + r + '» não é).', d.ref);
        const antes = porRef.get(r);
        if (intervalo && d.inicio < antes.fim) throw recusa('O passo «' + d.ref + '» começa antes de «' + r + '» acabar.', d.ref);
      }
    }
    if (temCiclo(deste.flatMap((d) => d.depende.map((r) => [d.ref, r])))) throw recusa('As dependências deste nível fazem um ciclo.', paiRef || 'passos');
    for (const d of deste) {
      const filhos = d.filhos;
      delete d.filhos;
      out.push(d);
      if (filhos != null) nivelar(filhos, nivel + 1, d.ref, d.inicio ? { inicio: d.inicio, fim: d.fim } : null);
    }
  };
  nivelar(entrada.passos, nivel0, null, intervalo0);
  if (jaHa + out.length > MAX_PASSOS) throw recusa('Um objetivo tem até ' + MAX_PASSOS + ' passos.', 'passos');
  return out;
}
