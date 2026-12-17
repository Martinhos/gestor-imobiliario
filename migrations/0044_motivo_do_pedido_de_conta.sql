-- O motivo do pedido da equipa para ver a conta (KAN-527-7; a decisão do
-- Martinho de 2026-12-17: «O prompt para o motivo deve ser logo no pedido de
-- aceder, e não quando já foi aceite»). Quem pede no back office escreve o
-- motivo no «Pedir para ver a conta» (5 a 300 caracteres, obrigatório); a
-- pessoa lê-o no pedido e no email antes de autorizar, e o «Ver a conta», com
-- a autorização em vigor, já não o pede: usa este. Quem escreve e lê a coluna
-- é worker/src/lib/autorizacao-equipa.js.
--
-- Coluna nova em autorizacoes_equipa:
--   motivo — o que a equipa escreveu ao pedir (texto da equipa, não da
--            pessoa). NULL nas autorizações pedidas antes desta migração: o
--            «Ver a conta» dessas continua a pedir o motivo ao abrir a vista.
--            Sai com a autorização: com a conta (lib/acesso.js:purgarConta) e
--            um ano depois de acabar (podarAutorizacoes).

ALTER TABLE autorizacoes_equipa ADD COLUMN motivo TEXT;
