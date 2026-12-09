// Escreve web/versao.json a partir de web/avisos.js.
//
//   node scripts/versao.js          gera o ficheiro
//   node scripts/versao.js --check  confirma que está em dia (para o CI)
//
// O ficheiro é o que a app vai buscar para saber se está atrasada. Tem de
// sair de avisos.js e não ser escrito à mão: uma versão que não bate certo
// com as novidades faria a app recarregar-se em ciclo.

const fs = require('fs');
const path = require('path');

const raiz = path.join(__dirname, '..');
const fonte = path.join(raiz, 'web', 'avisos.js');
const destino = path.join(raiz, 'web', 'versao.json');
const gradle = path.join(raiz, 'android', 'app', 'build.gradle');

/* A versão da APK que o deploy desta árvore publica: o versionName do
   android/app/build.gradle (o «28.0»; o dev acrescenta-lhe «-dev» ao
   compilar). O cartão da app nas Definições, dentro da APK, compara-a com a
   instalada (cloud/partilha.js:cartaoDaAppNoTelemovel, KAN-193).
   Recebe: texto (opcional) — o conteúdo do build.gradle (lido do disco por omissão).
   Devolve: o texto da versão, ou null numa árvore sem a app Android (o
   repositório de faz-de-conta dos testes do promove); com o ficheiro e sem a
   versão rebenta, que um versao.json sem a APK deixava o cartão calado sem
   ninguém dar por isso. */
function apkDoGradle(texto) {
  if (texto === undefined && !fs.existsSync(gradle)) return null;
  const t = texto === undefined ? fs.readFileSync(gradle, 'utf8') : String(texto);
  const m = t.match(/^\s*versionName\s+"(\d+\.\d+)"\s*$/m);
  if (!m) throw new Error('Sem versionName "N.N" em android/app/build.gradle');
  return m[1];
}

/* O conteúdo do versao.json, sempre com \n — é o que se escreve.
   Recebe: dados — o módulo web/avisos.js ({VERSAO, VERSAO_MINIMA, AVISOS});
   apk (opcional) — a versão da APK (a do build.gradle por omissão; null
   deixa o campo de fora).
   Devolve: o texto JSON, com o fim de linha. */
function conteudoDe(dados, apk) {
  const versaoApk = apk === undefined ? apkDoGradle() : apk;
  return JSON.stringify(Object.assign({
    versao: dados.VERSAO,
    minima: dados.VERSAO_MINIMA,
    data: dados.AVISOS[0].data,
  }, versaoApk === null ? {} : { apk: versaoApk }), null, 2) + '\n';
}

/* O ficheiro está em dia? Compara o texto sem olhar aos fins de linha: num
   Windows com core.autocrlf=true o checkout trazia CRLF, e comparar bytes dava
   falso alarme no portátil e verde no CI — um guarda que ensina a ignorá-lo. O
   .gitattributes já pede LF; isto cobre as cópias de trabalho de antes dele.
   Recebe: atual — o texto que está no disco; esperado — o de conteudoDe.
   Devolve: true se só diferirem nos fins de linha. */
function emDia(atual, esperado) {
  return atual.replace(/\r\n/g, '\n') === esperado.replace(/\r\n/g, '\n');
}

if (require.main === module) {
  const dados = require(fonte);
  const conteudo = conteudoDe(dados);

  if (process.argv.includes('--check')) {
    const atual = fs.existsSync(destino) ? fs.readFileSync(destino, 'utf8') : '';
    if (!emDia(atual, conteudo)) {
      console.error('web/versao.json está desatualizado. Corre: node scripts/versao.js');
      console.error('esperado:\n' + conteudo);
      process.exit(1);
    }
    console.log('versao.json em dia (versão ' + dados.VERSAO + ')');
    process.exit(0);
  }

  fs.writeFileSync(destino, conteudo);
  console.log('web/versao.json escrito — versão ' + dados.VERSAO +
    ', mínima ' + dados.VERSAO_MINIMA + ', APK ' + (apkDoGradle() || 'nenhuma'));
}

module.exports = { conteudoDe, emDia, apkDoGradle };
