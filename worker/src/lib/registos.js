// O que se limpa de um texto antes de ele ir para um registo, e a escrita de uma
// falha nos registos do servidor. Não importa nada, para qualquer módulo o poder usar.

// Os tokens de convite e da ligação de partilha nunca podem ficar num relato
// (as tabelas leem-se no back office e o Discord recebe o embed): um caminho
// /api/convite/<64 hex>, /api/ligar/<64 hex>, /api/calendario/<64 hex>/… (a
// ligação do calendário do telemóvel, rotas/calendario.js) ou um
// ?convite=<64 hex> perde o token e fica «…». O caminho de uma foto de perfil
// (/api/foto/<conta>/<versão>) perde a conta de quem se via.
// Recebe: s — o texto (um caminho, uma mensagem, um detalhe; nada vale '').
// Devolve: o mesmo texto com cada token substituído por «…».
export function mascararTokens(s) {
  return String(s == null ? '' : s)
    .replace(/\/(convite|ligar|calendario)\/[a-f0-9]{64}/gi, '/$1/…')
    .replace(/\/foto\/[^/\s]+\/[a-f0-9]{32}/gi, '/foto/…')
    .replace(/([?&])(convite|ligar)=[a-f0-9]{64}/gi, '$1$2=…');
}

/* O que sai de um texto antes de ir para os registos do servidor (KAN-484),
   pela ordem em que se aplica. Os registos ficam 7 dias na Cloudflare, leem-se
   no painel por quem tem a conta, e não levam dados de pessoas: o texto de um
   erro pode trazer um endereço de email (o Resend cita-o), um pedaço do que
   se estava a ler (o JSON.parse cita-o) ou o id de quem pediu. */
const FORA_DOS_REGISTOS = [
  // o JSON.parse cita o texto que não leu: entre aspas vai o que a pessoa escreveu
  [/"[\s\S]*"(?=[\s\S]*\bJSON\b)/g, '"…"'],
  [/\beyJ[\w-]+(?:\.[\w-]+)*/g, '(token)'],
  [/\b(Bearer|Basic)\s+\S+/gi, '$1 …'],
  // o valor de um parâmetro de um endereço, qualquer que seja
  [/([?&][\w.-]{1,40})=[^\s&#"')]+/g, '$1=…'],
  [/[^\s@<>"'(),;:]+@[^\s@<>"'(),;:]+/g, '(email)'],
  [/\b\d{1,3}(?:\.\d{1,3}){3}\b/g, '(ip)'],
  [/(?<![\w:])(?:[a-f0-9]{1,4}:){3,7}[a-f0-9]{1,4}(?![\w:])|(?<![\w:])(?:[a-f0-9]{1,4}:){1,6}(?::[a-f0-9]{1,4}){1,6}(?![\w:])/gi, '(ip)'],
  [/\b[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\b/gi, '(id)'],
  // um número de 9 ou mais algarismos, junto ou em grupos: NIF, telemóvel, cartão, IBAN
  [/\d(?:[ .-]?\d){8,}/g, '(número)'],
  // tokens e chaves: 16 ou mais hexadecimais, ou 21 ou mais caracteres de base64 com algarismos pelo meio
  [/\b[a-f0-9]{16,}\b/gi, '(token)'],
  [/(?<![\w-])(?=[\w-]*\d)(?=[\w-]*[a-z])[\w-]{21,}(?![\w-])/gi, '(token)'],
  // o id de uma conta: 8 caracteres do alfabeto de auth.js:newUserId
  [/\b(?=[A-Z]*\d)[A-HJ-NP-Z2-9]{8}\b/g, '(conta)'],
];
const TETO_DO_REGISTO = 300;

/* Um texto sem tokens, emails, ids, números longos nem o que o JSON.parse cita.
   Recebe: s — o texto. Devolve: o texto limpo, do tamanho que ficar. */
export function limparTexto(s) {
  let r = mascararTokens(s);
  for (const [re, por] of FORA_DOS_REGISTOS) r = r.replace(re, por);
  return r;
}

/* A única função que limpa o que um console.* escreve (KAN-484). De um erro
   fica o nome, quando diz alguma coisa, e a mensagem: nunca a pilha nem os
   campos que alguém lhe pendurou. De outro objeto não fica nada, porque não
   se sabe o que traz.
   Recebe: x — um erro, ou um texto.
   Devolve: o texto limpo, com 300 caracteres no máximo. */
export function limparRegisto(x) {
  let s;
  if (x && typeof x === 'object') {
    const nome = typeof x.name === 'string' && x.name !== 'Error' ? x.name : '';
    const mensagem = typeof x.message === 'string' ? x.message : '';
    s = [nome, mensagem].filter(Boolean).join(': ') || '(sem mensagem)';
  } else s = String(x == null ? '(sem mensagem)' : x);
  return limparTexto(s).slice(0, TETO_DO_REGISTO);
}

/* Escreve uma falha nos registos do servidor, já limpa (KAN-484). É por aqui
   que o worker regista um erro: um console.* com o erro inteiro levava a
   pilha e o que ela trouxesse (testes/registos-servidor.test.js vê-os todos).
   Recebe: onde — o que falhou, em texto fixo; erro — o erro, ou a razão em texto.
   Devolve: nada. */
export function registarErro(onde, erro) {
  console.error(limparRegisto(onde) + ': ' + limparRegisto(erro));
}
