-- A vista só de leitura da equipa (KAN-527): a equipa vê a conta de uma
-- pessoa como ela a vê, só para ler, enquanto a autorização dela (0040,
-- KAN-528) vale. O back office abre a vista (com o motivo e, quando há, o
-- pedido a que responde) e dá um bilhete de uso único; o bilhete, gasto no
-- host da app, abre uma sessão própria de 30 minutos (o cookie
-- __Host-gi_leitura), que só lê. Quem escreve e lê estas colunas é
-- worker/src/lib/autorizacao-equipa.js; as rotas são as de worker/src/leitura.js.
--
-- Colunas novas em vistas_equipa:
--   pedido_id    — o pedido da pessoa (tickets.id) a que a vista responde, ou NULL.
--   bilhete_hash — o SHA-256 (hex) do bilhete que abre a sessão; o bilhete em
--                  claro nunca se guarda.
--   bilhete_ate  — até quando o bilhete se pode gastar (ms); NULL depois de gasto.
--   bilhete_host — o host da app onde o bilhete se gasta (noutro, não serve).
--   sessao_hash  — o SHA-256 (hex) do token da sessão de leitura, depois de o
--                  bilhete se gastar; NULL até lá. A sessão vale enquanto a
--                  vista está aberta, a autorização em vigor e não passaram
--                  30 minutos do inicio_at.

ALTER TABLE vistas_equipa ADD COLUMN pedido_id TEXT;
ALTER TABLE vistas_equipa ADD COLUMN bilhete_hash TEXT;
ALTER TABLE vistas_equipa ADD COLUMN bilhete_ate INTEGER;
ALTER TABLE vistas_equipa ADD COLUMN bilhete_host TEXT;
ALTER TABLE vistas_equipa ADD COLUMN sessao_hash TEXT;

-- gastar o bilhete e achar a sessão de cada pedido, pelo hash
CREATE UNIQUE INDEX IF NOT EXISTS idx_vistas_equipa_bilhete ON vistas_equipa(bilhete_hash) WHERE bilhete_hash IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_vistas_equipa_sessao ON vistas_equipa(sessao_hash) WHERE sessao_hash IS NOT NULL;
-- as vistas abertas por quem da equipa (fechar quando sai da equipa ou perde o cargo)
CREATE INDEX IF NOT EXISTS idx_vistas_equipa_quem ON vistas_equipa(quem, fim_at);
