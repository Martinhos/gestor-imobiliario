// Os pontos cegos de uma verificação: a lista fixa do que costuma ficar por
// testar sem ninguém o dizer. Nasceu de se medirem as voltas dos Human Tests:
// os relatórios diziam o que se tinha testado e calavam o resto, e os defeitos
// estavam no resto. Aqui responde-se a cada ponto, por escrito:
//
//   testado        e a prova (o teste, o comando, a fotografia)
//   nao-se-aplica  e o porquê
//   nao-consigo    e o porquê, curto: é o que fica escrito no cartão
//
//   node scripts/pontos-cegos.mjs modelo <ficheiro.json> [--cartao <KAN-N>]
//   node scripts/pontos-cegos.mjs conferir <ficheiro.json> [--cartao <KAN-N>]
//
// O modelo escreve um ficheiro por preencher (nunca por cima de um que já
// exista). O conferir sai com 0 e «PONTOS CEGOS OK», ou com 1 e o que falta: é
// assim que serve de verificação num plano de trabalho. O scripts/kanban.mjs
// resolver --commit pede o mesmo ficheiro em --pontos-cegos, e leva para o
// cartão só o que não se conseguiu testar. A lista vive só aqui.

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// id — a chave no ficheiro; nome — como se diz no cartão; pergunta — o que se responde.
export const PONTOS = [
  { id: 'motor-do-browser', nome: 'outro motor de browser', pergunta: 'Correu no Firefox ou no Safari (WebKit), e não só no Chromium?' },
  { id: 'aparelho-a-serio', nome: 'um aparelho a sério', pergunta: 'Viu-se num telemóvel verdadeiro (o Samsung, a APK), e não só num ecrã emulado?' },
  { id: 'fuso', nome: 'outro fuso horário', pergunta: 'As datas e as horas batem fora de Lisboa, e com o servidor em UTC?' },
  { id: 'data-critica', nome: 'as datas críticas', pergunta: 'Funciona no dia 31, a 29 de fevereiro, na passagem do ano e na mudança da hora?' },
  { id: 'atualizacao', nome: 'a atualização a partir da versão anterior', pergunta: 'Quem já tem a app aberta ou guardada, com os dados da versão anterior, passa para esta sem perder nada?' },
  { id: 'sem-rede', nome: 'sem rede', pergunta: 'O que acontece sem rede, ou quando ela cai a meio?' },
  { id: 'outra-conta', nome: 'outra conta', pergunta: 'Experimentou-se com uma conta que não é a de quem fez, e com uma nova e vazia?' },
  { id: 'colaborador', nome: 'um colaborador em vez do dono', pergunta: 'Quem só colabora numa casa vê e faz o que deve, e nada mais?' },
  { id: 'servico-desligado', nome: 'um serviço desligado', pergunta: 'Com o serviço desligado no back office, o que mudou esconde-se e nada rebenta?' },
  { id: 'escuro-forcado', nome: 'o escuro forçado', pergunta: 'Lê-se bem no tema escuro e no escuro forçado do Samsung Internet?' },
  { id: 'conta-grande', nome: 'uma conta grande', pergunta: 'Aguenta uma conta com muitos imóveis, contratos e movimentos?' },
  { id: 'sitios-irmaos', nome: 'os sítios irmãos', pergunta: 'O mesmo texto, desenho ou regra está também na montra, no back office, nos guias ou na APK?' },
];
export const ESTADOS = ['testado', 'nao-se-aplica', 'nao-consigo'];
// o que não se conseguiu testar vai para uma linha do cartão: cada porquê tem de caber nela
export const MAX_PORQUE = 120;

const MODELO = 'node scripts/pontos-cegos.mjs modelo <ficheiro.json>';
/* Um texto sem espaços a mais. Recebe: v — o valor lido. Devolve: o texto, ou '' se não é texto. */
const aparado = (v) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '');
/* Quantas palavras tem um texto; a pontuação sozinha não conta. Recebe: t — o texto. Devolve: o número. */
const palavras = (t) => t.split(/\s+/).filter((p) => /[\p{L}\p{N}]/u.test(p)).length;
/* O texto sem maiúsculas nem pontuação, para comparar dois porquês. Recebe: t — o texto. Devolve: o texto reduzido. */
const essencia = (t) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/* O que falta a uma resposta aos pontos cegos para ser aceite.
   Recebe: dados — o JSON lido: { cartao? ('KAN-N'), pontos: { <id>: { estado,
   prova?, porque? } } }; cartao (opcional) — a chave do cartão a que tem de ser.
   Devolve: array de frases com o que falta; vazio se está completa. */
export function faltasDosPontos(dados, cartao) {
  const pontos = dados && typeof dados === 'object' && !Array.isArray(dados) ? dados.pontos : null;
  if (!pontos || typeof pontos !== 'object' || Array.isArray(pontos)) return ['o ficheiro não tem os «pontos» (faz um com: ' + MODELO + ')'];
  const faltas = [], porques = [];
  if (cartao && aparado(dados.cartao) && aparado(dados.cartao).toUpperCase() !== cartao) faltas.push('as respostas são do ' + aparado(dados.cartao) + ', não do ' + cartao);
  for (const { id } of PONTOS) {
    const r = pontos[id];
    if (!r || typeof r !== 'object' || !aparado(r.estado)) { faltas.push(id + ': sem resposta'); continue; }
    if (!ESTADOS.includes(r.estado)) { faltas.push(id + ': o estado «' + r.estado + '» não existe (é ' + ESTADOS.join(', ') + ')'); continue; }
    if (r.estado === 'testado') {
      const prova = aparado(r.prova);
      if (!prova) faltas.push(id + ': diz que se testou, e falta a prova');
      // um caminho ou um comando chega; por palavras, têm de dizer o que se viu
      else if (palavras(prova) < 3 && !/[\\/]|\.[a-z]{2,4}\b/i.test(prova)) faltas.push(id + ': a prova «' + prova + '» não diz nada (o teste, o comando ou o que se viu)');
      continue;
    }
    const porque = aparado(r.porque);
    if (!porque) faltas.push(id + ': falta o porquê');
    else if (palavras(porque) < 3) faltas.push(id + ': o porquê «' + porque + '» é curto de mais (três palavras ou mais)');
    else if (r.estado === 'nao-consigo' && porque.length > MAX_PORQUE) faltas.push(id + ': o porquê passa dos ' + MAX_PORQUE + ' caracteres, e vai para uma linha do cartão');
    porques.push(essencia(porque));
  }
  if (porques.length > 2 && porques[0] && porques.every((p) => p === porques[0])) faltas.push('o porquê é o mesmo em todos: diz o de cada um');
  Object.keys(pontos).filter((id) => !PONTOS.some((p) => p.id === id)).forEach((id) => faltas.push(id + ': não é um dos pontos'));
  return faltas;
}

/* A linha do cartão: só o que não se conseguiu testar, e porquê.
   Recebe: dados — as respostas, já conferidas (faltasDosPontos).
   Devolve: «Ficou por testar: …», numa linha só, ou '' quando não há nada. */
export function porTestar(dados) {
  const l = PONTOS.filter((p) => dados.pontos[p.id].estado === 'nao-consigo')
    .map((p) => p.nome + ' (' + aparado(dados.pontos[p.id].porque).replace(/[.;]+$/, '') + ')');
  return l.length ? 'Ficou por testar: ' + l.join('; ') + '.' : '';
}

/* As respostas de um ficheiro. O PowerShell escreve com um BOM à frente, e o
   JSON.parse recusa-o: sai.
   Recebe: texto — o conteúdo do ficheiro.
   Devolve: o objeto; lança SyntaxError se não for JSON. */
export function lerRespostas(texto) {
  return JSON.parse(String(texto).replace(/^\uFEFF/, ''));
}

/* O ficheiro por preencher: cada ponto com a pergunta e os três campos vazios.
   Recebe: cartao (opcional) — a chave do cartão.
   Devolve: o texto JSON, com a mudança de linha do fim. */
export function modelo(cartao) {
  const pontos = {};
  PONTOS.forEach((p) => { pontos[p.id] = { pergunta: p.pergunta, estado: '', prova: '', porque: '' }; });
  return JSON.stringify(Object.assign(cartao ? { cartao } : {}, {
    como: 'estado: ' + ESTADOS.join(', ') + '. testado leva a prova; os outros dois levam o porquê.', pontos,
  }), null, 2) + '\n';
}

/* A linha de comandos.
   Recebe: argv — os argumentos depois do script; saida (opcional) — {out, err}.
   Devolve: o código de saída: 0, 1 (respostas recusadas) ou 2 (mal chamado). */
export function principal(argv, saida) {
  const out = (saida && saida.out) || ((t) => process.stdout.write(t)), err = (saida && saida.err) || ((t) => process.stderr.write(t));
  const mal = (porque) => {
    err('pontos-cegos: ' + porque + '\nUso:\n  ' + MODELO + ' [--cartao <KAN-N>]\n  node scripts/pontos-cegos.mjs conferir <ficheiro.json> [--cartao <KAN-N>]\n');
    return 2;
  };
  const l = argv.slice(), i = l.indexOf('--cartao');
  let cartao = '';
  if (i > -1) {
    cartao = String(l.splice(i, 2)[1] || '').toUpperCase();
    if (!/^KAN-[1-9]\d*(-[1-9]\d*)?$/.test(cartao)) return mal('o --cartao precisa da chave, como KAN-12.');
  }
  const [comando, ficheiro] = l;
  if ((comando !== 'modelo' && comando !== 'conferir') || !ficheiro || l.length > 2) return mal('falta o comando ou o ficheiro.');
  if (comando === 'modelo') {
    if (existsSync(ficheiro)) return mal('o ' + ficheiro + ' já existe, e não escrevi por cima.');
    writeFileSync(ficheiro, modelo(cartao));
    out('Por preencher: ' + ficheiro + ' (' + PONTOS.length + ' pontos).\n');
    return 0;
  }
  let dados;
  try { dados = lerRespostas(readFileSync(ficheiro, 'utf8')); } catch (e) { return mal('não consegui ler o ' + ficheiro + ' (' + (e.code === 'ENOENT' ? 'não existe' : 'não é JSON') + ').'); }
  const faltas = faltasDosPontos(dados, cartao);
  if (faltas.length) {
    err('PONTOS CEGOS POR RESPONDER (' + ficheiro + '):\n' + faltas.map((f) => '  - ' + f).join('\n') + '\n');
    return 1;
  }
  const quantos = (estado) => PONTOS.filter((p) => dados.pontos[p.id].estado === estado).length;
  out('PONTOS CEGOS OK: ' + quantos('testado') + ' testados, ' + quantos('nao-se-aplica') + ' que não se aplicam, ' + quantos('nao-consigo') + ' por testar.\n' +
    (porTestar(dados) ? porTestar(dados) + '\n' : ''));
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = principal(process.argv.slice(2));
