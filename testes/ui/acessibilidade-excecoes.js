/* O que o axe-core acusa e ainda não se corrigiu (acessibilidade.js:conferir).
   Cada entrada é {regra, alvo, porque, cartao}: a regra do axe, o elemento como
   o registo o escreve (o texto exato, ou uma expressão regular quando são
   várias formas da mesma peça), porque fica por agora, e o cartão onde se
   corrige. Corrigido, a entrada sai: o registo avisa das que já não apanham
   nada. Uma lista que cresce é um guarda que se desliga aos poucos. */

// Os cartões, um por grupo.
const CIRCULAR = 'KAN-606';
const CONTRASTE = 'KAN-607';
const MARCOS = 'KAN-608';
const TECLADO = 'KAN-609';
// O que não se corrige, e porquê.
const DECIDIDO = 'não se corrige: docs/decisoes.md, «Sem zoom na app»';
const SO_NO_DEV = 'não se corrige: só existe fora de produção';

module.exports = [
  { regra: 'meta-viewport', alvo: 'html#raiz > head > meta', porque: 'a app não deixa ampliar, por decisão; a montra, os guias e os documentos deixam', cartao: DECIDIDO },
  { regra: 'region', alvo: 'span#qaDica', porque: 'a explicação da pílula do QA está fora dos marcos da página', cartao: SO_NO_DEV },

  { regra: 'svg-img-alt', alvo: 'div.chartbox.pie > svg', porque: 'diz que é uma imagem e não tem nome', cartao: CIRCULAR },
  { regra: 'nested-interactive', alvo: 'div.chartbox.pie > svg', porque: 'as fatias recebem o foco dentro de uma imagem, e o leitor de ecrã salta-as', cartao: CIRCULAR },

  { regra: 'color-contrast', alvo: 'span.txt', porque: 'os títulos das secções do menu do computador, em escuro: 4,25 em vez de 4,5', cartao: CONTRASTE },
  { regra: 'color-contrast', alvo: 'nav#tabbar > a > span', porque: 'os nomes da barra de baixo, em claro: 3,96 a 4,47 em vez de 4,5', cartao: CONTRASTE },
  { regra: 'color-contrast', alvo: 'div.ent-ou', porque: 'o «ou» da entrada, em claro: 4,47 em vez de 4,5', cartao: CONTRASTE },

  { regra: 'region', alvo: /^(div\.ent-segm\.segm|div#cwaPainel|h1\.ent-tit|p\.ent-rodape\.small|span\.disp\.ent-nome)$/, porque: 'a entrada não tem main', cartao: MARCOS },
  { regra: 'region', alvo: 'div.mov-sel.sel-fundo', porque: 'a barra da seleção está fora dos marcos da página', cartao: MARCOS },
  { regra: 'page-has-heading-one', alvo: 'html#raiz', porque: 'em seleção, no telemóvel, o título da página desaparece', cartao: MARCOS },
  { regra: 'landmark-unique', alvo: 'section.pp-boas', porque: 'duas zonas com o nome «Boas-vindas» ao mesmo tempo', cartao: MARCOS },

  { regra: 'scrollable-region-focusable', alvo: 'div#modalBody', porque: 'uma ficha sem nada que receba o foco não se rola com o teclado', cartao: TECLADO },
  { regra: 'scrollable-region-focusable', alvo: 'div.tablewrap', porque: 'uma tabela larga não se rola com o teclado', cartao: TECLADO },
  { regra: 'nested-interactive', alvo: 'div.linha.mov-linha.txrow', porque: 'a linha de um movimento é um botão com outros lá dentro, no computador', cartao: TECLADO },
  { regra: 'target-size', alvo: 'span.fora.selbox', porque: 'a caixa de escolher um movimento tem 22 de altura em vez de 24, no computador', cartao: TECLADO },
  { regra: 'aria-input-field-name', alvo: /^div#pop_/, porque: 'a lista de opções aberta não tem nome', cartao: TECLADO },
];
