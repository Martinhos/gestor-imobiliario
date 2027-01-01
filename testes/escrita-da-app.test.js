// A escrita da app inteira: as regras do docs/design.md («Escrita») que se
// provam a ler os textos, uma por uma, em todos os ficheiros que alguém lê.
// Cada regra traz uma frase que tem de acusar e outra que tem de deixar
// passar: uma expressão regular que não apanhasse nada dava sempre verde.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { textosDe } from './lib/textos.js';

const RAIZ = new URL('../', import.meta.url);

/* Os ficheiros .js de uma pasta e das que estão dentro dela.
   Recebe: pasta — o caminho a partir da raiz do repositório, sem barra no fim.
   Devolve: os caminhos, também a partir da raiz. */
const ficheiros = (pasta) => readdirSync(new URL(pasta + '/', RAIZ), { withFileTypes: true })
  .flatMap((e) => (e.isDirectory() ? ficheiros(pasta + '/' + e.name) : e.name.endsWith('.js') ? [pasta + '/' + e.name] : []));

/* O que as pessoas leem na app: os ecrãs e a nuvem, sem o Lab, que é da equipa. */
const daApp = (f) => /^web\/(app|cloud)\//.test(f) && !/cloud\/(qa|modelos)\.js|modelos-cenarios/.test(f);
/* E o resto: os documentos legais, as Novidades, os emails, os guias e a
   montra. Fica de fora o que só a equipa vê, as instruções a um modelo e o que
   se gera. */
const lidos = (f) => daApp(f) || f === 'web/legal.js' || f === 'web/avisos.js'
  || (/^worker\/src\//.test(f) && !/\/(equipa|docs-|discord|mcp|salvaguarda|assistentes|notify)|rotas\/(kanban|modelos|objetivos|qa)\.js|lib\/(kanban|objetivos|equipa|bot|coeficientes|simulador|fine)/.test(f));

const REGRAS = [
  { kan: 'KAN-287', nome: 'as aspas são as angulares', onde: lidos,
    mau: /[“”]/,
    acusa: 'Apagar “T2 Lisboa”?', passa: 'Apagar «T2 Lisboa»?' },
  { kan: 'KAN-285', nome: 'o «Como se faz» tem um nome só', onde: daApp,
    mau: /tutoria(l|is)/i,
    acusa: 'Rever o tutorial', passa: 'Como se faz · 5 passos' },
  { kan: 'KAN-309', nome: 'os géneros concordam', onde: lidos,
    mau: /\bEste é a renda\b|\ba Modelo 2\b|^Silenciada\b/,
    acusa: 'Este é a renda de um contrato.', passa: 'Esta é a renda de um contrato.' },
  { kan: 'KAN-326', nome: 'um contrato a correr está «em vigor»', onde: lidos,
    mau: /\bcontratos? (de arrendamento )?ativos?\b|\bReativar contrato\b/i,
    acusa: '2 contratos ativos', passa: '2 contratos em vigor' },
  { kan: 'KAN-327', nome: 'a entidade são «as Finanças»', onde: daApp,
    mau: /(?<![\w(])AT(?![\w)-])/,
    acusa: 'Comunicar o contrato à AT', passa: 'Comunicar o contrato às Finanças; Autoridade Tributária e Aduaneira (AT)' },
  { kan: 'KAN-412', nome: 'nenhuma sigla sozinha', onde: daApp,
    mau: /\((estim\.|RSAA)\)|\bCC (caduc|expir|válid)|^VPT \(|\b(DHD|EGF|UGF)\b(?!\))|(?<!\()\b(IHRU|NRAU|RAU|RSAA)\b(?!\))/,
    acusa: 'CC caduca a 3/4/2027', passa: 'Cartão de Cidadão caduca a 3/4/2027; Instituto da Habitação e da Reabilitação Urbana (IHRU)' },
  { kan: 'KAN-416', nome: 'a página chama-se IRS', onde: daApp,
    mau: /\b(página|separador|ecrã) (da )?Declaração\b|\b[nd]a Declaração\b|\ba Declaração\b|\bà Declaração\b|\bDeclaração está\b/,
    acusa: 'confirma o dia na Declaração', passa: 'confirma o dia na página do IRS; a declaração de substituição' },
  { kan: 'KAN-393', nome: 'a app não presume quem lê', onde: lidos,
    mau: /\b(passas|ficas|continuas|continuarás|seres|serás|és) (a |o |um |como )?(único )?(comproprietário|dono|proprietário|senhorio|convidado|colaborador)\b|\b(foste|eras|és|sejas|sou) (o único )?(dono|proprietário|comproprietário|senhorio)\b|\bti próprio\b|\bsozinho com\b|(?<![\p{L}])és (tu o|(o )?(único )?(dono|proprietário|comproprietário|senhorio|inquilino)|casado|divorciado|viúvo|solteiro)(?![\p{L}])/iu,
    acusa: 'Se aceitares, passas a comproprietário', passa: 'Se aceitares, ficas com o imóvel em compropriedade' },
  { kan: 'KAN-324', nome: 'adiciona-se e remove-se', onde: lidos,
    mau: /(?<![\p{L}])(pôr|p[õo]e(?:m)?|pus|puseste|puseram|puser(?:es|em|mos)?|pôs|tir(?:ar|a|am|ou|aste|ares|es|e|ado|ada|ados|adas|á-l[oa]s?))(?![\p{L}])/iu,
    acusa: 'para o tirar das listas', passa: 'para o remover das listas; por ano; por um lado' },
  { kan: 'KAN-323', nome: 'um registo novo é «adicionado»', onde: daApp,
    mau: /\b(Inquilino|Imóvel|Contrato|Movimento|Planeado|Categoria|Subcategoria|Etiqueta|Grupo|Filtro|Ficha|Secção|Tarefa|Visita|Crédito|Hipoteca|Pessoa|Prestaç\w+)( comum| nov[oa])? (criad|inserid)[oa]s?\b|\b[Cc]riar inquilino|\bCriar secção|\b[Cc]ria primeiro um|\bCriar (contratos|fichas)|\bficam? criad[oa]s?\b/,
    acusa: 'Categoria criada.', passa: 'Categoria adicionada.' },
  { kan: 'KAN-304', nome: 'a app fala de si no impessoal', onde: (f) => daApp(f) || f === 'worker/src/api.js' || f.startsWith('worker/src/rotas/'),
    mau: /(?<![\p{L}])(consegui|recebi|encontrei|percebi|guardei|encontrámos|encontramos|mostramos|conseguimos|recebemos|guardamos|enviámos|enviamos|pedimos|precisamos|avisamos|sabemos|tratamos|usamos|vamos|regist[aá]mos|temos|deixamos|cri[aá]mos|mand[aá]mos|dizemos|junt[aá]mos|preenchemos|apag[aá]mos|fazemos|calculamos|contamos|pusemos|simulamos|propomos|vemos|vimos|lemos|abrimos|escolhemos|sugerimos|verificamos|procuramos|perguntamos|respondemos|estamos|queremos|podemos|somos)(?![\p{L}])/iu,
    acusa: 'Não consegui guardar neste aparelho', passa: 'Não foi possível guardar neste aparelho; não conseguires' },
  { kan: 'KAN-294', nome: 'os caminhos vão completos e com «→»', onde: lidos,
    mau: /(?<!→ |→ <b>)(?<![\p{L}])(Pessoas|Imóveis|Contratos|Movimentos|Planeados|Créditos|Ajuda|Definições|Casas|Dinheiro|Análise|Fisco|Editar|Conta|Segurança)(<\/b>)? › |(?<!→ )(?<![\p{L}])(Pessoas → |Ajuda → |Inquilinos → |Proprietários → |Colaboradores → )/u,
    acusa: 'Partilha-o em Pessoas → Proprietários', passa: 'Casas → Pessoas → Proprietários' },
  { kan: 'KAN-308', nome: 'a percentagem escreve-se sem espaço', onde: daApp,
    mau: /\d[  ]%/,
    acusa: 'Em Portugal é 4 %', passa: 'Em Portugal é 4%' },
];

/* Os textos que uma regra acusa e que estão certos: o ficheiro, um bocado do
   texto, e porquê. Uma exceção que já não apanha nada falha, para a lista não
   guardar o que deixou de existir. */
const EXCECOES = [
  // os sinais que o conversor dos ficheiros do Splitwise lê
  { kan: 'KAN-287', f: /app\/splitwise\.js$/, texto: '“' },
  { kan: 'KAN-287', f: /app\/splitwise\.js$/, texto: '”' },
  // as tabelas oficiais do Anexo F não mudam; a nota do quadro explica as siglas
  { kan: 'KAN-412', f: /app\/(fisco-quadros|irs-202[56])\.js$/, texto: 'Cessação dos efeitos do DHD' },
  { kan: 'KAN-412', f: /app\/irs-202[56]\.js$/, texto: 'Cessação do DHD' },
  { kan: 'KAN-412', f: /app\/irs-202[56]\.js$/, texto: 'Extinção do DHD' },
  { kan: 'KAN-412', f: /app\/irs-202[56]\.js$/, texto: 'Resolução do DHD' },
  { kan: 'KAN-412', f: /app\/irs-202[56]\.js$/, texto: 'gestão florestal (EGF ou UGF)' },
  // a sigla já vem com o nome por extenso, no mesmo texto ou no mesmo documento
  { kan: 'KAN-412', f: /app\/irs-2026\.js$/, texto: 'Regime Simplificado de Arrendamento Acessível (RSAA)' },
  { kan: 'KAN-412', f: /app\/irs-2026\.js$/, texto: 'nem o RSAA. Até a portaria' },
  { kan: 'KAN-412', f: /app\/contrato-pdf\.js$/, texto: 'quando essa seja a forma exigida pelo NRAU' },
  // classes do CSS e códigos internos, que ninguém lê
  { kan: 'KAN-285', f: /cloud\/ajuda\.js$/, texto: 'aj-tutoriais' },
  { kan: 'KAN-285', f: /cloud\/apresentacao-analise\.js$/, texto: 'apr-a-tutoria' },
  { kan: 'KAN-285', f: /cloud\/apresentacao\.js$/, texto: 'tutorial' },
  // comentários e nomes de funções dentro do CSS e do guião das páginas públicas
  { kan: 'KAN-324', f: /src\/guia-vista\.js$/, texto: 'tira-se-lhe o desenho da caixa' },
  { kan: 'KAN-324', f: /src\/landing\.js$/, texto: 'tira o translateY a todas' },
  { kan: 'KAN-324', f: /src\/landing\.js$/, texto: 'function poe(tipo, ecra' },
  // quem fala é a pessoa: um botão ou o rótulo de um campo dela
  { kan: 'KAN-304', f: /app\/copias\.js$|cloud\/apresentacao\.js$/, texto: 'Percebi' },
  { kan: 'KAN-304', f: /app\/movimento\.js$/, texto: 'De quem recebi' },
  // quem trata os dados fala em «nós»: a pergunta sobre o uso da app e o título da Política
  { kan: 'KAN-304', f: /cloud\/rasto\.js$/, texto: 'guardamos' },
  { kan: 'KAN-304', f: /cloud\/rasto\.js$/, texto: 'Apagámos o que estava registado' },
  { kan: 'KAN-304', f: /cloud\/(ajuda|partilha)\.js$/, texto: 'Que dados tratamos' },
  // os documentos legais só mudam com uma versão nova deles
  { kan: 'KAN-393', f: /web\/legal\.js$/, texto: 'és tu o' },
  // os menus do Portal das Finanças, como o Portal os separa
  { kan: 'KAN-294', f: /guias\/(atualizar-a-renda|comunicar-o-contrato)\.js$/, texto: 'Arrendamento › Contratos' },
  { kan: 'KAN-294', f: /guias\/imi-e-aimi\.js$/, texto: 'Imposto Municipal sobre Imóveis ›' },
];

/* Os textos de um ficheiro. Das Novidades, só os da versão mais recente: as
   outras são história, e ficam como foram publicadas. */
const textos = new Map();
for (const f of [...ficheiros('web'), ...ficheiros('worker/src')]) {
  if (!lidos(f)) continue;
  const src = readFileSync(new URL(f, RAIZ), 'utf8').replace(/\r\n/g, '\n');
  const versoes = f === 'web/avisos.js' ? [...src.matchAll(/^    v: \d+,/gm)] : [];
  textos.set(f, textosDe(versoes.length > 1 ? src.slice(0, src.lastIndexOf('  {', versoes[1].index)) : src));
}

describe('A escrita da app', () => {
  const usadas = new Set();
  for (const r of REGRAS) {
    test(r.kan + ': ' + r.nome, () => {
      assert.match(r.acusa, r.mau, 'a regra tem de acusar a frase errada');
      assert.doesNotMatch(r.passa, r.mau, 'a regra tem de deixar passar a frase certa');
      const maus = [];
      for (const [f, ts] of textos) {
        if (!r.onde(f)) continue;
        for (const { linha, texto } of ts) {
          if (!r.mau.test(texto)) continue;
          const e = EXCECOES.findIndex((x) => x.kan === r.kan && x.f.test(f) && texto.includes(x.texto));
          if (e >= 0) usadas.add(e);
          else maus.push(f + ':' + linha + ' «' + texto.trim().slice(0, 90) + '»');
        }
      }
      assert.deepEqual(maus, []);
    });
  }

  test('cada exceção ainda apanha um texto', () => {
    assert.deepEqual(EXCECOES.filter((_, i) => !usadas.has(i)).map((e) => e.kan + ' ' + e.texto), []);
  });
});
