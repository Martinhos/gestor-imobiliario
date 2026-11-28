// Os nomes das freguesias, pelo código da AT, a partir da lista do INE.
//
// O código de freguesia que a AT escreve na caderneta (6 caracteres: distrito
// ou ilha 2, concelho 2, freguesia 2) é o DICOFRE do INE, o «Código da divisão
// administrativa (distritos/municípios/freguesias)» do Sistema de
// Metainformação (SMI). A app escreve o distrito e o concelho pelas tabelas de
// web/app/freguesias.js e o nome da freguesia pelo web/freguesias-ine.json,
// que sai deste script a partir da exportação do SMI guardada em
// scripts/dados/freguesias-ine/ (o ficheiro tal como o INE o deu, com a
// identificação em fonte.json: a versão do SMI, a revisão, a data de
// referência, o dia em que se foi buscar, o URL e o sha256).
//
// Os comandos, a correr a partir de app/:
//
//   node scripts/freguesias-ine.mjs gerar
//     Lê a fonte guardada (e confere-lhe o sha256) e escreve o
//     web/freguesias-ine.json. Diz também se as tabelas de freguesias.js
//     (os distritos, as ilhas e os 308 concelhos, pela ordem do código) e a
//     tabela da AT das freguesias repostas em 2025 (irs-freguesias-2025.js)
//     batem com a lista.
//
//   node scripts/freguesias-ine.mjs conferir
//     O mesmo, em memória: compara com o web/freguesias-ine.json que está no
//     repositório e escreve «FREGUESIAS CONFEREM» quando tudo bate; senão diz
//     o que difere e sai com 1. É o que os testes correm
//     (testes/freguesias-ine.test.js).
//
//   node scripts/freguesias-ine.mjs verificar
//     Pergunta ao SMI se há uma versão a seguir à guardada, que documento
//     (revisão) a versão traz hoje e se a lista de hoje é a guardada; diz o
//     que mudou (códigos novos, que saem e que mudam de nome). Não escreve
//     nada. Não corre sozinho em lado nenhum: corre-se à mão quando o INE
//     anuncia uma revisão (uma lei que cria, agrega ou repõe freguesias).
//
//   node scripts/freguesias-ine.mjs atualizar [--versao <id>]
//     Descarrega a exportação total do SMI (da versão guardada ou da que se
//     der, à data de hoje) para uma pasta nova e vazia no tmp do sistema,
//     valida-a, e só se for diferente da guardada copia-a para
//     scripts/dados/freguesias-ine/, reescreve o fonte.json e corre o gerar.
//     Depois disso: rever o diff, correr o conferir e os testes, subir a
//     versão da app (web/avisos.js e node scripts/versao.js: o
//     freguesias-ine.json está na SHELL do service worker) e escrever a
//     decisão em docs/decisoes.md. Se as tabelas de freguesias.js deixarem de
//     bater (um concelho novo, uma ilha nova), o gerar diz quais e acertam-se
//     à mão: os concelhos e os distritos continuam a viver lá.
//
// O ficheiro que vem do INE é um dado de fora: lê-se só como texto, linha a
// linha, e cada linha tem de ter a forma esperada (nível, código, designação),
// senão nada se escreve.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.join(AQUI, '..');
/* A pasta da fonte guardada e o ficheiro que a app lê. */
export const PASTA_FONTE = path.join(RAIZ, 'scripts', 'dados', 'freguesias-ine');
export const SAIDA = path.join(RAIZ, 'web', 'freguesias-ine.json');
const SMI = 'https://smi.ine.pt';
/* O teto de uma descarga: a exportação total são uns 200 KB. */
const TETO_BYTES = 50 * 1024 * 1024;

/* ------------------------------ a fonte -------------------------------- */

/* O sha256 de uns bytes.
   Recebe: buf — os bytes (Buffer).
   Devolve: o sha256 em hexadecimal (texto). */
export function sha256(buf) { return crypto.createHash('sha256').update(buf).digest('hex'); }

/* O texto de uma exportação do SMI: vem em UTF-16 (LE, com BOM); aceita-se
   também UTF-8, para o caso de o INE mudar.
   Recebe: buf — os bytes do ficheiro (Buffer).
   Devolve: o texto, sem o BOM e com fins de linha \n. */
export function textoDaExportacao(buf) {
  let t;
  if (buf[0] === 0xff && buf[1] === 0xfe) t = buf.subarray(2).toString('utf16le');
  else if (buf[0] === 0xfe && buf[1] === 0xff) throw new Error('a exportação vem em UTF-16 BE, que este script não lê');
  else t = buf.toString('utf8').replace(/^\uFEFF/, '');
  return t.replace(/\r\n?/g, '\n');
}

/* Uma linha de CSV partida nos campos: vírgulas, e aspas à volta de um campo
   com vírgulas (duas aspas seguidas são uma aspa).
   Recebe: linha — o texto da linha.
   Devolve: array de campos (texto). Lança com aspas por fechar. */
export function camposCsv(linha) {
  const out = []; let cur = ''; let dentro = false;
  for (let i = 0; i < linha.length; i++) {
    const ch = linha[i];
    if (dentro) {
      if (ch === '"') { if (linha[i + 1] === '"') { cur += '"'; i++; } else dentro = false; }
      else cur += ch;
    } else if (ch === '"') dentro = true;
    else if (ch === ',') { out.push(cur); cur = ''; }
    else cur += ch;
  }
  if (dentro) throw new Error('aspas por fechar: ' + linha.slice(0, 80));
  out.push(cur);
  return out;
}

/* O formato do código de cada nível: distrito ou ilha (2 algarismos),
   município (4) e freguesia (4 algarismos e 2 caracteres, que em Barcelos e
   em Guimarães são letras). */
const FORMATO_NIVEL = { 1: /^\d{2}$/, 2: /^\d{4}$/, 3: /^\d{4}[0-9A-Z]{2}$/ };

/* Lê e valida uma exportação total do SMI (níveis 1 a 3, sem atributos nem
   notas): o cabeçalho (a versão, o tipo, a data de referência) e as linhas
   «nível,código,designação». Cada linha tem de ter a forma certa, o código o
   formato do nível, a designação texto simples, e o pai de cada código tem
   de vir na lista; nada fica a meio.
   Recebe: buf — os bytes do ficheiro (Buffer).
   Devolve: {versao, versaoNome, tipo, dataReferencia, dataExtracao,
   distritos: Map, concelhos: Map, freguesias: Map} (código → designação, pela
   ordem do ficheiro). Lança com o motivo quando o ficheiro não serve. */
export function lerExportacao(buf) {
  const linhas = textoDaExportacao(buf).split('\n');
  const cab = {};
  let i = 0;
  for (; i < linhas.length; i++) {
    const l = linhas[i];
    if (/^N[íi]vel,C[óo]digo,Designa[çc][ãa]o$/.test(l)) { i++; break; }
    const m = /^([^,]{1,40}),(.{0,300})$/.exec(l);
    if (m) cab[m[1]] = m[2];
    const ext = /Data de extra[çc][ãa]o: (\d{2})-(\d{2})-(\d{4})/.exec(l);
    if (ext) cab.extracao = ext[3] + '-' + ext[2] + '-' + ext[1];
    if (i > 30) throw new Error('não encontrei a linha «Nível,Código,Designação» no topo do ficheiro');
  }
  const ver = /^(V\d{5}) - (.+)$/.exec(cab['Versão'] || '');
  if (!ver) throw new Error('o cabeçalho não diz a versão do SMI («Versão,V000NN - …»)');
  if (!/^Total$/.test(cab['Tipo de exportação'] || '')) throw new Error('a exportação não é a total');
  const ref = /^(\d{2})-(\d{2})-(\d{4})$/.exec(cab['Data de referência'] || '');
  if (!ref) throw new Error('o cabeçalho não diz a data de referência');
  const niveis = { 1: new Map(), 2: new Map(), 3: new Map() };
  for (; i < linhas.length; i++) {
    const l = linhas[i];
    if (!l.trim()) continue;
    const f = camposCsv(l);
    if (f.length !== 3) throw new Error('linha ' + (i + 1) + ' sem três campos: ' + l.slice(0, 80));
    const [nivel, codigo, nome] = f;
    if (!FORMATO_NIVEL[nivel]) throw new Error('linha ' + (i + 1) + ': nível desconhecido «' + nivel.slice(0, 5) + '»');
    if (!FORMATO_NIVEL[nivel].test(codigo)) throw new Error('linha ' + (i + 1) + ': código «' + codigo.slice(0, 10) + '» fora do formato do nível ' + nivel);
    if (!nome.trim() || nome.length > 200 || /[\u0000-\u001f\u007f<>{}]/.test(nome) || nome !== nome.trim()) {
      throw new Error('linha ' + (i + 1) + ': designação estranha para ' + codigo);
    }
    const pai = nivel === '3' ? niveis[2].has(codigo.slice(0, 4)) : nivel === '2' ? niveis[1].has(codigo.slice(0, 2)) : true;
    if (!pai) throw new Error('linha ' + (i + 1) + ': ' + codigo + ' sem o nível de cima antes dele');
    if (niveis[nivel].has(codigo)) throw new Error('linha ' + (i + 1) + ': ' + codigo + ' repetido');
    niveis[nivel].set(codigo, nome);
  }
  if (niveis[1].size < 20 || niveis[2].size < 300 || niveis[3].size < 3000) {
    throw new Error('a lista está curta: ' + niveis[1].size + ' distritos e ilhas, ' + niveis[2].size + ' municípios, ' + niveis[3].size + ' freguesias');
  }
  return {
    versao: ver[1], versaoNome: ver[2], tipo: cab['Tipo de exportação'],
    dataReferencia: ref[3] + '-' + ref[2] + '-' + ref[1], dataExtracao: cab.extracao || '',
    distritos: niveis[1], concelhos: niveis[2], freguesias: niveis[3],
  };
}

/* A identificação da fonte guardada (scripts/dados/freguesias-ine/fonte.json).
   Devolve: o objeto do fonte.json. */
export function lerFonteJson() {
  return JSON.parse(fs.readFileSync(path.join(PASTA_FONTE, 'fonte.json'), 'utf8'));
}

/* A fonte guardada, lida e com o sha256 conferido com o do fonte.json.
   Devolve: {fonte, buf, lista} — o fonte.json, os bytes e o lerExportacao
   deles. Lança se o ficheiro não for o que o fonte.json diz. */
export function lerFonteGuardada() {
  const fonte = lerFonteJson();
  if (!/^[\w.-]+$/.test(fonte.ficheiro || '')) throw new Error('fonte.json: nome de ficheiro estranho');
  const buf = fs.readFileSync(path.join(PASTA_FONTE, fonte.ficheiro));
  const h = sha256(buf);
  if (h !== fonte.sha256) throw new Error('o sha256 de ' + fonte.ficheiro + ' é ' + h + ', e o fonte.json diz ' + fonte.sha256);
  const lista = lerExportacao(buf);
  if (lista.versao !== fonte.versao) throw new Error('o ficheiro é da ' + lista.versao + ', e o fonte.json diz ' + fonte.versao);
  return { fonte, buf, lista };
}

/* --------------------------- o que a app lê ---------------------------- */

/* O texto do web/freguesias-ine.json: a identificação da fonte e uma linha
   por freguesia, por ordem do código (diffs legíveis quando o INE muda).
   Recebe: fonte — o fonte.json; lista — o lerExportacao da fonte.
   Devolve: o texto do ficheiro (com \n no fim). */
export function jsonDaApp(fonte, lista) {
  const cab = {
    entidade: 'INE', versao: fonte.versao, revisao: fonte.revisao,
    dataReferencia: fonte.dataReferencia, sha256: fonte.sha256,
  };
  const cods = Array.from(lista.freguesias.keys()).sort();
  const linhas = cods.map((c) => JSON.stringify(c) + ':' + JSON.stringify(lista.freguesias.get(c)));
  return '{"fonte":' + JSON.stringify(cab) + ',\n"freguesias":{\n' + linhas.join(',\n') + '\n}}\n';
}

/* As tabelas da app que dizem o lugar pelo código, avaliadas a partir do
   próprio código (web/app/freguesias.js e irs-freguesias-2025.js).
   Devolve: {distritos, concelhosPorDistrito, uniao2025} — os objetos
   FREG_DISTRITOS e FREG_CONCELHOS_POR_DISTRITO e a IRS_FREGUESIAS_2025. */
export function tabelasDaApp() {
  const ctx = vm.createContext({});
  for (const f of ['irs-freguesias-2025.js', 'freguesias.js']) {
    vm.runInContext(fs.readFileSync(path.join(RAIZ, 'web', 'app', f), 'utf8'), ctx, { filename: f });
  }
  return vm.runInContext('({distritos:FREG_DISTRITOS,concelhosPorDistrito:FREG_CONCELHOS_POR_DISTRITO,uniao2025:IRS_FREGUESIAS_2025})', ctx);
}

/* Confere as tabelas da app com a lista do INE: os distritos do continente
   pelo nome, as ilhas (31 e 32 na Madeira, 41 a 49 nos Açores) pelo código,
   os 308 concelhos pelo código e pelo nome (a ordem de
   FREG_CONCELHOS_POR_DISTRITO é a do código), e os códigos da tabela da AT
   de 2025: as uniões extintas não estão na lista de hoje, e as freguesias
   repostas estão.
   Recebe: lista — o lerExportacao; app — o tabelasDaApp.
   Devolve: {erros, notas, contagem} — erros e notas são arrays de texto. */
export function conferirTabelas(lista, app) {
  const erros = []; const notas = [];
  for (const [c, n] of lista.distritos) {
    const meu = app.distritos[c];
    if (!meu) erros.push('o distrito ou ilha ' + c + ' (' + n + ') não está em FREG_DISTRITOS');
    else if (/^[01]/.test(c) && meu !== n) erros.push('o distrito ' + c + ' é «' + n + '» no INE e «' + meu + '» na app');
    else if (c >= '30') {
      const regiao = c < '40' ? 'Região Autónoma da Madeira' : 'Região Autónoma dos Açores';
      if (meu !== regiao) erros.push('a ilha ' + c + ' (' + n + ') é da ' + regiao + ', e a app diz «' + meu + '»');
    }
  }
  for (const c of Object.keys(app.distritos)) if (!lista.distritos.has(c)) erros.push('FREG_DISTRITOS tem ' + c + ', que o INE não tem');
  const meus = new Map();
  for (const d of Object.keys(app.concelhosPorDistrito)) {
    app.concelhosPorDistrito[d].forEach((n, i) => meus.set(d + String(i + 1).padStart(2, '0'), n));
  }
  for (const [c, n] of lista.concelhos) {
    const meu = meus.get(c);
    if (!meu) erros.push('o concelho ' + c + ' (' + n + ') não está em FREG_CONCELHOS_POR_DISTRITO');
    else if (meu !== n) erros.push('o concelho ' + c + ' é «' + n + '» no INE e «' + meu + '» na app');
  }
  for (const [c, n] of meus) if (!lista.concelhos.has(c)) erros.push('a app tem o concelho ' + c + ' (' + n + '), que o INE não tem');
  let unioes = 0; let repostas = 0;
  for (const [u, , reps] of app.uniao2025) {
    unioes++;
    if (lista.freguesias.has(u)) erros.push('a união ' + u + ' da tabela da AT de 2025 ainda está na lista do INE (' + lista.freguesias.get(u) + ')');
    for (const [r, nome] of reps) {
      repostas++;
      if (!lista.freguesias.has(r)) erros.push('a freguesia reposta ' + r + ' (' + nome + ') não está na lista do INE');
      else if (lista.freguesias.get(r).toLocaleLowerCase('pt') !== nome.toLocaleLowerCase('pt')) {
        notas.push(r + ': «' + nome + '» na tabela da AT, «' + lista.freguesias.get(r) + '» no INE');
      }
    }
  }
  return { erros, notas, contagem: { distritos: lista.distritos.size, concelhos: lista.concelhos.size, freguesias: lista.freguesias.size, unioes, repostas } };
}

/* -------------------------------- o SMI -------------------------------- */

/* Um pedido ao SMI com os cookies da sessão (o SMI guarda a versão escolhida
   na sessão, e a exportação só sai com ela).
   Recebe: jar — Map nome → valor dos cookies; url — o endereço; opcoes — as
   do fetch.
   Devolve: Promise da Response. */
async function pedir(jar, url, opcoes = {}) {
  const headers = Object.assign({ 'User-Agent': 'Mozilla/5.0 (freguesias-ine.mjs)' }, opcoes.headers || {});
  if (jar.size) headers.Cookie = Array.from(jar, ([k, v]) => k + '=' + v).join('; ');
  const res = await fetch(url, Object.assign({}, opcoes, { headers, redirect: 'follow' }));
  const sc = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
  for (const c of sc) { const m = /^([^=;\s]+)=([^;]*)/.exec(c); if (m) jar.set(m[1], m[2]); }
  if (!res.ok) throw new Error(url + ' respondeu ' + res.status);
  return res;
}

/* O texto de uma página HTML sem as etiquetas, com as entidades numéricas
   desfeitas.
   Recebe: html — o HTML.
   Devolve: o texto. */
function semEtiquetas(html) {
  return html.replace(/<[^>]*>/g, ' ').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n))
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
}

/* O separador «Versão» de uma versão do SMI: a versão seguinte (vazia
   enquanto esta é a atual) e o documento (a revisão) que traz.
   Recebe: jar — os cookies; id — o número da versão (17 na V00017).
   Devolve: Promise de {seguinte, documento} (texto). */
export async function lerSeparadorVersao(jar, id) {
  const html = await (await pedir(jar, SMI + '/Versao/Detalhes_TabVersao/' + id + '?clear=True')).text();
  const celula = (rotulo) => {
    const m = new RegExp(rotulo + '\\s*</td>\\s*<td>([\\s\\S]*?)</td>').exec(html);
    return m ? semEtiquetas(m[1]) : '';
  };
  const seguinte = celula('Vers(?:ão|&#227;o) seguinte');
  const link = /Vers(?:ão|&#227;o) seguinte\s*<\/td>\s*<td>[\s\S]*?\/Versao\/Detalhes\/(\d+)/.exec(html);
  return { seguinte, seguinteId: link ? +link[1] : null, documento: celula('Documento') };
}

/* Descarrega a exportação total de uma versão do SMI (níveis 1 a 3, sem
   atributos nem notas, à data de hoje), pelo mesmo caminho que o botão
   «Exportar › csv» da página: abre a versão (para a sessão), lê o
   formulário de exportação e envia-o.
   Recebe: id — o número da versão; pasta — a pasta nova e vazia onde fica.
   Devolve: Promise de {ficheiro, bytes, sha256, url, pedido}. */
export async function descarregar(id, pasta) {
  const jar = new Map();
  await pedir(jar, SMI + '/Versao/Detalhes/' + id);
  await pedir(jar, SMI + '/Categoria/Parent/' + id);
  const form = await (await pedir(jar, SMI + '/Categoria/Index_Exportacao?clear=True&VersaoID=' + id)).text();
  const valor = (nome) => { const m = new RegExp('name="' + nome.replace('.', '\\.') + '"[^>]*value="([^"]*)"').exec(form) || new RegExp('value="([^"]*)"[^>]*name="' + nome.replace('.', '\\.') + '"').exec(form); return m ? m[1] : ''; };
  const opcoes = (nome) => { const m = new RegExp('name="' + nome.replace('.', '\\.') + '"[^>]*>([\\s\\S]*?)</select>').exec(form); return m ? Array.from(m[1].matchAll(/value="(\d+)"/g), (x) => x[1]) : []; };
  const nivOrig = opcoes('NivelOrigem.NID'); const nivDest = opcoes('NivelDestino.NID');
  const catOrig = opcoes('CategoriaOrigem.NID'); const catDest = opcoes('CategoriaDestino.NID');
  if (!nivOrig.length || !catOrig.length || !catDest.length) throw new Error('o formulário de exportação do SMI mudou: não encontrei os níveis e as categorias');
  const hoje = new Date(); const d = (n) => String(n).padStart(2, '0');
  const pedido = {
    VersaoID: String(id), IsFloating: valor('IsFloating') || 'True', DataFimFloating: '', tipo: '2', TipoExportacao: 'Total',
    DataRef_Export: d(hoje.getDate()) + '-' + d(hoje.getMonth() + 1) + '-' + hoje.getFullYear(),
    'NivelOrigem.NID': nivOrig[0], 'NivelOrigem.Required': 'False',
    'CategoriaOrigem.NID': catOrig[0], 'CategoriaOrigem.Required': 'False',
    'NivelDestino.NID': nivDest[nivDest.length - 1], 'NivelDestino.Required': 'False',
    'CategoriaDestino.NID': catDest[0], 'CategoriaDestino.Required': 'False',
    IncluirAtributos: 'false', IncluirNotas: 'false',
  };
  const corpo = new URLSearchParams(pedido).toString();
  const cabec = { 'Content-Type': 'application/x-www-form-urlencoded', Referer: SMI + '/Categoria/Parent/' + id };
  const pode = await (await pedir(jar, SMI + '/Categoria/VerificarSePodeExportarCategorias', { method: 'POST', body: corpo, headers: Object.assign({ 'X-Requested-With': 'XMLHttpRequest' }, cabec) })).json();
  if (!pode || !pode.Sucess) throw new Error('o SMI recusou a exportação: ' + JSON.stringify(pode).slice(0, 200));
  const url = SMI + '/Categoria/Exportacao?tipo=2';
  const res = await pedir(jar, url, { method: 'POST', body: corpo, headers: cabec });
  const tam = +(res.headers.get('content-length') || 0);
  if (tam > TETO_BYTES) throw new Error('a exportação tem ' + tam + ' bytes, acima do teto de 50 MB: não se descarrega');
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > TETO_BYTES) throw new Error('a exportação passou o teto de 50 MB');
  const ficheiro = path.join(pasta, 'exportacao.csv');
  fs.writeFileSync(ficheiro, buf);
  return { ficheiro, bytes: buf.length, sha256: sha256(buf), url, pedido };
}

/* As diferenças entre duas listas de freguesias.
   Recebe: antes, depois — Maps código → nome.
   Devolve: {novas, saem, mudam} — arrays de texto, uma linha por código. */
export function diferencas(antes, depois) {
  const novas = []; const saem = []; const mudam = [];
  for (const [c, n] of depois) {
    if (!antes.has(c)) novas.push(c + ' ' + n);
    else if (antes.get(c) !== n) mudam.push(c + ' «' + antes.get(c) + '» → «' + n + '»');
  }
  for (const [c, n] of antes) if (!depois.has(c)) saem.push(c + ' ' + n);
  return { novas, saem, mudam };
}

/* ------------------------------- comandos ------------------------------ */

/* Escreve o resultado do conferirTabelas.
   Recebe: r — o conferirTabelas.
   Devolve: nada. */
function dizerTabelas(r) {
  const k = r.contagem;
  console.log('INE: ' + k.distritos + ' distritos e ilhas, ' + k.concelhos + ' municípios, ' + k.freguesias + ' freguesias; ' +
    'tabela da AT de 2025: ' + k.unioes + ' uniões extintas e ' + k.repostas + ' freguesias repostas.');
  r.notas.forEach((n) => console.log('  nota: ' + n));
  r.erros.forEach((e) => console.log('  DIFERE: ' + e));
}

/* gerar: escreve o web/freguesias-ine.json a partir da fonte guardada.
   Devolve: o código de saída (0 ou 1). */
function cmdGerar() {
  const { fonte, lista } = lerFonteGuardada();
  const txt = jsonDaApp(fonte, lista);
  fs.writeFileSync(SAIDA, txt);
  console.log('Escrito ' + path.relative(RAIZ, SAIDA) + ' (' + Buffer.byteLength(txt) + ' bytes, ' + lista.freguesias.size + ' freguesias, ' + fonte.versao + ', ' + fonte.revisao + ').');
  const r = conferirTabelas(lista, tabelasDaApp());
  dizerTabelas(r);
  return r.erros.length ? 1 : 0;
}

/* conferir: gera em memória e compara com o que está no repositório.
   Devolve: o código de saída (0 quando confere). */
function cmdConferir() {
  const erros = [];
  let lista; let fonte;
  try { ({ fonte, lista } = lerFonteGuardada()); } catch (e) { console.log('A FONTE NÃO SERVE: ' + e.message); return 1; }
  const esperado = jsonDaApp(fonte, lista);
  const atual = fs.existsSync(SAIDA) ? fs.readFileSync(SAIDA, 'utf8').replace(/\r\n/g, '\n') : null;
  if (atual === null) erros.push(path.relative(RAIZ, SAIDA) + ' não existe: corre o gerar');
  else if (atual !== esperado) {
    let antes = new Map();
    try { antes = new Map(Object.entries(JSON.parse(atual).freguesias || {})); } catch (e) { erros.push(path.relative(RAIZ, SAIDA) + ' não é JSON: ' + e.message); }
    const d = diferencas(antes, lista.freguesias);
    erros.push(path.relative(RAIZ, SAIDA) + ' não é o que a fonte dá (corre o gerar): ' + d.novas.length + ' em falta, ' + d.saem.length + ' a mais, ' + d.mudam.length + ' com outro nome' +
      (d.novas.length + d.saem.length + d.mudam.length ? '' : '; só a identificação da fonte ou a forma do ficheiro'));
    d.novas.concat(d.saem, d.mudam).slice(0, 20).forEach((l) => erros.push('  ' + l));
  }
  const r = conferirTabelas(lista, tabelasDaApp());
  dizerTabelas(r);
  erros.push(...r.erros);
  if (erros.length) { erros.forEach((e) => console.log('DIFERE: ' + e)); return 1; }
  console.log('FREGUESIAS CONFEREM (' + fonte.versao + ', ' + fonte.revisao + ', referência ' + fonte.dataReferencia + ', sha256 ' + fonte.sha256.slice(0, 12) + '…)');
  return 0;
}

/* Uma pasta nova e vazia para uma descarga, no tmp do sistema.
   Devolve: o caminho. */
function pastaNova() { return fs.mkdtempSync(path.join(os.tmpdir(), 'freguesias-ine-')); }

/* verificar: diz se o SMI tem uma versão seguinte, o documento de hoje e se a
   lista de hoje é a guardada.
   Devolve: Promise do código de saída (0 sem novidades, 2 com novidades). */
async function cmdVerificar() {
  const { fonte, lista } = lerFonteGuardada();
  const sep = await lerSeparadorVersao(new Map(), fonte.versaoId);
  console.log('Guardada: ' + fonte.versao + ', ' + fonte.revisao + ', referência ' + fonte.dataReferencia + ' (descarregada a ' + fonte.descarregadoEm + ').');
  console.log('SMI, versão ' + fonte.versao + ': documento «' + sep.documento + '»; versão seguinte: ' + (sep.seguinte || 'nenhuma') + '.');
  let novidades = !!sep.seguinte || (sep.documento && !sep.documento.includes(fonte.revisao));
  const pasta = pastaNova();
  const d = await descarregar(fonte.versaoId, pasta);
  const hoje = lerExportacao(fs.readFileSync(d.ficheiro));
  const dif = diferencas(lista.freguesias, hoje.freguesias);
  const difC = diferencas(lista.concelhos, hoje.concelhos);
  const n = dif.novas.length + dif.saem.length + dif.mudam.length + difC.novas.length + difC.saem.length + difC.mudam.length;
  console.log('A lista de hoje (' + hoje.dataReferencia + ', ' + hoje.freguesias.size + ' freguesias, em ' + d.ficheiro + '): ' +
    (n ? dif.novas.length + ' freguesias novas, ' + dif.saem.length + ' que saem, ' + dif.mudam.length + ' com outro nome; ' + (difC.novas.length + difC.saem.length + difC.mudam.length) + ' mudanças nos municípios.' : 'igual à guardada.'));
  dif.novas.concat(dif.saem, dif.mudam, difC.novas, difC.saem, difC.mudam).slice(0, 40).forEach((l) => console.log('  ' + l));
  if (n) novidades = true;
  console.log(novidades ? 'HÁ NOVIDADES: node scripts/freguesias-ine.mjs atualizar' + (sep.seguinteId ? ' --versao ' + sep.seguinteId : '') : 'SEM NOVIDADES');
  return novidades ? 2 : 0;
}

/* atualizar: descarrega a versão (a guardada, ou a de --versao) para uma
   pasta nova, e se for diferente guarda-a e regenera.
   Recebe: args — os argumentos depois do comando.
   Devolve: Promise do código de saída. */
async function cmdAtualizar(args) {
  const atual = lerFonteGuardada();
  const iv = args.indexOf('--versao');
  const id = iv >= 0 ? +args[iv + 1] : atual.fonte.versaoId;
  if (!Number.isInteger(id) || id <= 0) throw new Error('--versao quer o número da versão do SMI (17 na V00017)');
  const pasta = pastaNova();
  console.log('A descarregar a versão ' + id + ' do SMI para ' + pasta + ' …');
  const d = await descarregar(id, pasta);
  const buf = fs.readFileSync(d.ficheiro);
  const nova = lerExportacao(buf);
  const dif = diferencas(atual.lista.freguesias, nova.freguesias);
  const difC = diferencas(atual.lista.concelhos, nova.concelhos);
  const n = dif.novas.length + dif.saem.length + dif.mudam.length + difC.novas.length + difC.saem.length + difC.mudam.length;
  if (!n && nova.versao === atual.fonte.versao && !args.includes('--forcar')) {
    console.log('A lista de hoje é igual à guardada (' + nova.freguesias.size + ' freguesias): nada a fazer. (--forcar guarda-a na mesma, com a data de hoje.)');
    return 0;
  }
  const sep = await lerSeparadorVersao(new Map(), id);
  const rev = /Revis(?:ão|ao) \d{4}/.exec(sep.documento || '');
  const nome = 'smi-' + nova.versao + '.csv';
  const anterior = path.join(PASTA_FONTE, atual.fonte.ficheiro);
  fs.copyFileSync(d.ficheiro, path.join(PASTA_FONTE, nome));
  if (atual.fonte.ficheiro !== nome && fs.existsSync(anterior)) fs.unlinkSync(anterior);   /* a anterior fica no histórico do git */
  const fonte = Object.assign({}, atual.fonte, {
    versao: nova.versao, versaoId: id, versaoNome: nova.versaoNome,
    revisao: rev ? rev[0] : atual.fonte.revisao, documento: sep.documento || atual.fonte.documento,
    dataReferencia: nova.dataReferencia, descarregadoEm: new Date().toISOString().slice(0, 10),
    pagina: SMI + '/Versao/Detalhes/' + id, url: d.url, metodo: 'POST', pedido: d.pedido,
    ficheiro: nome, bytes: d.bytes, sha256: d.sha256,
  });
  fs.writeFileSync(path.join(PASTA_FONTE, 'fonte.json'), JSON.stringify(fonte, null, 2) + '\n');
  console.log('Guardada ' + nome + ' (' + d.bytes + ' bytes, sha256 ' + d.sha256 + ').');
  dif.novas.concat(dif.saem, dif.mudam, difC.novas, difC.saem, difC.mudam).slice(0, 60).forEach((l) => console.log('  ' + l));
  const c = cmdGerar();
  console.log('Agora: rever o diff, node scripts/freguesias-ine.mjs conferir, npm test, subir a versão da app (web/avisos.js, node scripts/versao.js) e escrever a decisão em docs/decisoes.md.');
  return c;
}

/* Corre o comando da linha de comandos.
   Recebe: argv — os argumentos (sem o node e o script).
   Devolve: Promise do código de saída. */
async function principal(argv) {
  const [cmd, ...resto] = argv;
  if (cmd === 'gerar') return cmdGerar();
  if (cmd === 'conferir') return cmdConferir();
  if (cmd === 'verificar') return cmdVerificar();
  if (cmd === 'atualizar') return cmdAtualizar(resto);
  console.log('Uso: node scripts/freguesias-ine.mjs gerar | conferir | verificar | atualizar [--versao <id>] [--forcar]');
  return cmd ? 1 : 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  principal(process.argv.slice(2)).then((c) => { process.exitCode = c; }, (e) => { console.error('Falhou: ' + e.message); process.exitCode = 1; });
}
