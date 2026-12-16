// Gera os PNG do ícone do back office (KAN-512) a partir do desenho.js e
// escreve-os em base64 no png.js desta pasta, que o worker serve
// (equipa-instalavel.js). O headless do Playwright passa o SVG a PNG.
//
//   node worker/src/equipa-icones/gerar.mjs
//
// Nesta máquina o Playwright não traz o seu browser: usa o headless 1234 se
// existir (o mesmo das provas), senão o do Playwright. Ferramenta do
// repositório, não do worker: nada a importa.

import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ICONES, svgDoIcone } from './desenho.js';

const PASTA = path.dirname(fileURLToPath(import.meta.url));
const HEADLESS = path.join(process.env.LOCALAPPDATA || '', 'ms-playwright', 'chromium_headless_shell-1234',
  'chrome-headless-shell-win64', 'chrome-headless-shell.exe');

/* Passa um SVG a PNG, no tamanho pedido, sem margens.
   Recebe: pagina — uma página do Playwright; svg — o documento SVG (texto);
   tamanho — o lado, em pixels.
   Devolve: a promessa do Buffer com o PNG. */
async function emPng(pagina, svg, tamanho) {
  await pagina.setViewportSize({ width: tamanho, height: tamanho });
  await pagina.setContent('<!doctype html><style>html,body{margin:0}svg{display:block;width:100vw;height:100vh}</style>' + svg);
  return pagina.screenshot({ clip: { x: 0, y: 0, width: tamanho, height: tamanho } });
}

const browser = await chromium.launch(fs.existsSync(HEADLESS) ? { executablePath: HEADLESS } : {});
const pagina = await browser.newPage({ deviceScaleFactor: 1 });
const saida = { producao: {}, dev: {} };
for (const amb of ['producao', 'dev']) {
  for (const i of ICONES) {
    const png = await emPng(pagina, svgDoIcone({ dev: amb === 'dev', mascaravel: i.mascaravel }), i.tamanho);
    saida[amb][i.nome] = png.toString('base64');
    console.log(amb, i.nome, png.length + ' bytes');
  }
}
await browser.close();

const linhas = (amb) => ICONES.map((i) => `    '${i.nome}': '${saida[amb][i.nome]}',`).join('\n');
fs.writeFileSync(path.join(PASTA, 'png.js'), `/* Os PNG do ícone do back office instalado, em base64: gerados pelo gerar.mjs
   desta pasta a partir do desenho.js (não se editam à mão). Os bytes vivem
   num módulo e não em web/: os assets respondem antes do worker em produção
   e em qualquer host, e o host da app não serve nada do back office; aqui só
   o host da equipa os entrega (equipa-instalavel.js:recursoInstalavel). */
export const PNG = {
  producao: {
${linhas('producao')}
  },
  dev: {
${linhas('dev')}
  },
};
`);
console.log('png.js escrito');
