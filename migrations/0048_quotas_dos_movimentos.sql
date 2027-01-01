-- O que acontece aos movimentos antigos divididos por quotas quando as quotas
-- de uma casa mudam (KAN-580). Uma proposta de divisão passa a dizer:
--
-- movimentos — 'antigas' (os de antes do dia em que as novas começam ficam
--              com as quotas que acabam), 'entrada' (ficam com as de antes de
--              alguém entrar na casa) ou 'novas' (passam às novas). NULL: a
--              proposta não traz a escolha, e contam pelas de hoje, como até
--              aqui.
--
-- Ao aplicar, a escolha fica no quotasHist do JSON da casa: cada período leva
-- saldos ({ownerIds, ownerShares}), as quotas com que os Saldos contam os
-- movimentos dele (worker/src/lib/acesso.js:quotasComHistorico,
-- web/app/saldos.js:quotasDosSaldos). As casas não se migram: um período sem
-- a marca conta como antes. O IRS não a lê.

ALTER TABLE share_proposals ADD COLUMN movimentos TEXT;
