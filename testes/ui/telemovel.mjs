/* O percurso no telemóvel, num comando:
     node testes/ui/telemovel.mjs                         a app de dev
     … --samsung                                          o Samsung Internet
     … --emparelhar <endereço:porta> <código>             uma vez por telemóvel
     … --ligar <endereço:porta>                           quando não se acham sozinhos
     … --sem-fotos                                        só as medidas
   Acha o adb, o telemóvel e a página aberta, corre o percorrer.js --cdp para
   testes/ui/relatorio/telemovel/, e no fim desfaz a passagem que abriu e pára o
   servidor do adb, se foi ele que o arrancou. O que o percurso pode tocar, e o
   que deixa como estava, está no aparelho.js.
   Sai com 0 se está tudo bem, 1 se o percurso achou defeitos, 2 se não correu. */

import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { connect } from 'node:net';
import { homedir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const SAIDA = path.join(AQUI, 'relatorio', 'telemovel');
export const PACOTE = 'pt.gestorimobiliario.app.dev';
const dormir = (ms) => new Promise((ok) => { setTimeout(ok, ms); });

/* O que falta fazer no telemóvel ou no computador: diz-se a frase e mais nada. */
export class Falta extends Error {}

/* Procura o adb: na variável ADB, na pasta da pessoa, no Android SDK e no PATH.
   Recebe: env; casa — a pasta da pessoa; existe(caminho) — diz se um ficheiro existe.
   Devolve: o caminho. Lança uma Falta se não o houver. */
export function acharAdb(env = process.env, casa = homedir(), existe = existsSync) {
  const nome = process.platform === 'win32' ? 'adb.exe' : 'adb';
  const pastas = [path.join(casa, 'Android', 'platform-tools'),
    ...[env.ANDROID_HOME, env.ANDROID_SDK_ROOT, env.LOCALAPPDATA && path.join(env.LOCALAPPDATA, 'Android', 'Sdk')].filter(Boolean).map((p) => path.join(p, 'platform-tools')),
    ...String(env.PATH || env.Path || '').split(path.delimiter).filter(Boolean)];
  const achado = [env.ADB, ...pastas.map((p) => path.join(p, nome))].filter(Boolean).find((c) => existe(c));
  if (!achado) throw new Falta('Não encontrei o adb neste computador. Falta instalar o Android platform-tools, da Google, em ' + path.join(casa, 'Android', 'platform-tools') + '.');
  return achado;
}

/* Lê a lista do «adb devices».
   Recebe: texto. Devolve: [{serie, estado}]. */
export function lerAparelhos(texto) {
  return texto.split(/\r?\n/).map((l) => /^(\S+)\s+(device|unauthorized|offline|authorizing|connecting|recovery|sideload|no permissions)\b/.exec(l))
    .filter(Boolean).map((m) => ({ serie: m[1], estado: m[2] }));
}

/* Acha o telemóvel, e espera um pouco por ele: depois de emparelhado, o adb
   encontra-o sozinho na rede, mas não logo. O mesmo telemóvel pode vir duas
   vezes na lista (pelo endereço e pelo nome na rede), e conta por um.
   Recebe: adb(args) — devolve {status, texto}; espera — os milissegundos.
   Devolve: promessa da série a usar. Lança uma Falta se não houver um, e só um, pronto. */
export async function acharAparelho(adb, espera = 12000) {
  const fim = Date.now() + espera;
  let todos;
  for (;;) {
    todos = lerAparelhos(adb(['devices']).texto);
    if (todos.some((a) => a.estado === 'device') || Date.now() >= fim) break;
    await dormir(Math.min(1000, espera));
  }
  const prontos = new Map();
  for (const a of todos.filter((x) => x.estado === 'device')) {
    const quem = adb(['-s', a.serie, 'shell', 'getprop', 'ro.serialno']).texto.trim() || a.serie;
    if (!prontos.has(quem)) prontos.set(quem, a.serie);
  }
  if (prontos.size > 1) throw new Falta('Há mais de um telemóvel ligado ao computador. Deixa só um e repete.');
  if (prontos.size === 1) return [...prontos.values()][0];
  if (todos.some((a) => a.estado === 'unauthorized' || a.estado === 'authorizing')) throw new Falta('O telemóvel ainda não deu licença a este computador. Desbloqueia-o, toca em «Permitir» na pergunta sobre a depuração e repete.');
  if (todos.length) throw new Falta('O telemóvel aparece, mas não responde. Desliga e volta a ligar a Depuração sem fios e repete.');
  throw new Falta('Não encontrei nenhum telemóvel. Confirma que a Depuração sem fios está ligada e que o telemóvel está na mesma rede Wi-Fi do computador. ' +
    'Se já o emparelhaste e continua sem aparecer, repete com --ligar e o endereço que o ecrã da Depuração sem fios mostra.');
}

/* Acha a porta por onde a página aberta se deixa inspecionar. Só olha para a da
   app de dev (pelo número do processo dela) ou para a do Samsung Internet: as
   das outras apps não são para aqui.
   Recebe: adb(args), já com a série; samsung — true para o Samsung Internet.
   Devolve: o nome do socket. Lança uma Falta se não estiver aberto. */
export function acharPagina(adb, samsung) {
  const sockets = [...adb(['shell', 'cat', '/proc/net/unix']).texto.matchAll(/@(\S*_devtools_remote\S*)/g)].map((m) => m[1]);
  if (samsung) {
    const s = sockets.find((n) => /^Terrace_devtools_remote(_\d+)?$/.test(n));
    if (!s) throw new Falta('O Samsung Internet não se deixa inspecionar, ou está fechado. Abre nele o dev.rendorium.com e repete. Se der o mesmo, esse browser não serve para isto neste telemóvel.');
    return s;
  }
  const pids = adb(['shell', 'pidof', PACOTE]).texto.trim().split(/\s+/).filter((p) => /^\d+$/.test(p));
  if (!pids.length) throw new Falta('A Rendorium DEV não está aberta. Abre-a no telemóvel, com uma ligação do /test, e repete.');
  const s = sockets.find((n) => pids.some((p) => n === 'webview_devtools_remote_' + p));
  if (!s) throw new Falta('A Rendorium DEV está aberta mas não se deixa inspecionar. Instala a versão mais recente da app de dev e repete.');
  return s;
}

/* O caminho todo, do telemóvel ao relatório, e a arrumação no fim, mesmo que
   alguma coisa falhe a meio.
   Recebe: opcoes — {samsung, ligar, emparelhar: [endereço, código], semFotos};
   adb(args) — {status, texto}; servidorVivo() — promessa: se o servidor do adb
   já corria; percurso(cdp) — promessa do código de saída; dizer(frase); espera —
   quanto se espera pelo telemóvel.
   Devolve: promessa do código de saída. Lança uma Falta quando não pode correr. */
export async function correrNoTelemovel({ opcoes, adb, servidorVivo, percurso, dizer, espera }) {
  const jaCorria = await servidorVivo();
  let doTelemovel = null, porta = '';
  try {
    adb(['start-server']);
    if (opcoes.emparelhar) {
      const r = adb(['pair', ...opcoes.emparelhar]);
      if (!/successfully paired/i.test(r.texto)) throw new Falta('O telemóvel não aceitou o emparelhamento. O código muda de cada vez que o abres: usa o endereço e o código que estão agora no ecrã, sem o fechar.');
      dizer('Telemóvel emparelhado. Abre a Rendorium DEV com uma ligação do /test e corre: node testes/ui/telemovel.mjs');
      return 0;
    }
    if (opcoes.ligar) {
      const r = adb(['connect', opcoes.ligar]);
      if (!/connected to/i.test(r.texto)) throw new Falta('Não consegui ligar a esse endereço. Usa o que está no ecrã principal da Depuração sem fios (não o do código), com o telemóvel emparelhado e na mesma rede Wi-Fi.');
    }
    const serie = await acharAparelho(adb, espera);
    doTelemovel = (args) => adb(['-s', serie, ...args]);
    const socket = acharPagina(doTelemovel, opcoes.samsung);
    const f = doTelemovel(['forward', 'tcp:0', 'localabstract:' + socket]);
    porta = (/^\s*(\d+)\s*$/m.exec(f.texto) || [])[1] || '';
    if (!porta) throw new Falta('Não consegui abrir a passagem para o telemóvel. Desliga e volta a ligar a Depuração sem fios e repete.');
    dizer('A correr no telemóvel. Demora uns minutos: deixa o ecrã aceso e não lhe toques.');
    return await percurso('http://127.0.0.1:' + porta);
  } finally {
    if (porta) doTelemovel(['forward', '--remove', 'tcp:' + porta]);
    if (!jaCorria) adb(['kill-server']);
  }
}

/* Lê a linha de comandos.
   Recebe: args. Devolve: as opcoes do correrNoTelemovel. Lança uma Falta se
   faltar um valor ou houver uma palavra que não conhece. */
export function lerOpcoes(args) {
  const o = { samsung: false, semFotos: false, ligar: '', emparelhar: null };
  const ENDERECO = /^[\w.-]+:\d{2,5}$/;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--samsung') o.samsung = true;
    else if (args[i] === '--sem-fotos') o.semFotos = true;
    else if (args[i] === '--ligar' && ENDERECO.test(args[i + 1] || '')) o.ligar = args[++i];
    else if (args[i] === '--emparelhar' && ENDERECO.test(args[i + 1] || '') && /^\d{6}$/.test(args[i + 2] || '')) { o.emparelhar = [args[i + 1], args[i + 2]]; i += 2; }
    else throw new Falta('Não percebi «' + args[i] + '». Usa: --emparelhar 192.168.1.20:37123 123456, --ligar 192.168.1.20:41234, --samsung ou --sem-fotos.');
  }
  return o;
}

/* Diz se o servidor do adb já corre neste computador. Devolve: promessa de true ou false. */
const servidorVivo = () => new Promise((ok) => {
  const s = connect({ port: Number(process.env.ANDROID_ADB_SERVER_PORT) || 5037, host: '127.0.0.1' });
  s.once('connect', () => { s.destroy(); ok(true); });
  s.once('error', () => ok(false));
});

/* Corre o percurso para a pasta do telemóvel.
   Recebe: cdp; semFotos. Devolve: promessa do código de saída. */
const percurso = (cdp, semFotos) => new Promise((ok) => {
  const p = spawn(process.execPath, [path.join(AQUI, 'percorrer.js'), '--cdp', cdp, '--saida', SAIDA, ...(semFotos ? ['--sem-fotos'] : [])], { stdio: 'inherit' });
  p.once('exit', (c) => ok(c ?? 2));
});

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  // o Ctrl+C chega também ao percurso, que repõe a app e sai; aqui só se espera por ele para arrumar
  process.on('SIGINT', () => {});
  try {
    const opcoes = lerOpcoes(process.argv.slice(2));
    const caminho = acharAdb();
    const adb = (args) => {
      // quem arranca o servidor deixa-o a correr, e com a saída presa esperava-se por ele para sempre
      const r = spawnSync(caminho, args, { encoding: 'utf8', timeout: 30000, windowsHide: true, stdio: args[0] === 'start-server' ? 'ignore' : ['ignore', 'pipe', 'pipe'] });
      return { status: r.status, texto: (r.stdout || '') + (r.stderr || '') };
    };
    process.exitCode = await correrNoTelemovel({ opcoes, adb, servidorVivo, percurso: (cdp) => percurso(cdp, opcoes.semFotos), dizer: (f) => console.log(f) });
  } catch (e) {
    console.error(e instanceof Falta ? e.message : e);
    process.exitCode = 2;
  }
}
