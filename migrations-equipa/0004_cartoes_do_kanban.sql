-- Em que ponto está cada cartão do kanban, para o back office de produção
-- (KAN-504). O kanban só existe no dev; o dev escreve aqui o número e a coluna
-- de cada cartão, e a produção lê-os no detalhe de um pedido. Nada do que está
-- escrito num cartão vem para aqui. As regras vivem em
-- worker/src/lib/cartoes-da-equipa.js.
--
-- pedido_id: o pedido de onde o cartão nasceu (o id dele na produção ou no dev),
-- ou NULL. Uma linha sai quando o cartão é removido, e 180 dias depois de
-- chegar a Produção.
--
-- Só acrescenta (o cabeçalho da 0001).
CREATE TABLE IF NOT EXISTS cartoes_do_kanban (
  numero INTEGER PRIMARY KEY,
  coluna TEXT NOT NULL,
  pedido_id TEXT,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_cartoes_do_kanban_pedido ON cartoes_do_kanban (pedido_id) WHERE pedido_id IS NOT NULL;
