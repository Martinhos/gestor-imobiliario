-- Juntar pedidos de ajuda do mesmo problema (KAN-531). É só uma marca: juntar
-- não muda mais nada no pedido, e separar é tirá-la.
--
--   junto_a — o pedido principal a que este está junto. Um principal nunca
--             está junto a outro (lib/pedidos-juntos.js).
--   cartao  — o número do cartão do kanban que o resolve (KAN-N). O kanban
--             só existe no dev: na produção fica só o número.
--
-- Só acrescenta: o código de antes não lê estas colunas.
ALTER TABLE tickets ADD COLUMN junto_a TEXT;
ALTER TABLE tickets ADD COLUMN cartao INTEGER;
CREATE INDEX IF NOT EXISTS idx_tickets_junto_a ON tickets (junto_a) WHERE junto_a IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_tickets_cartao ON tickets (cartao) WHERE cartao IS NOT NULL;
