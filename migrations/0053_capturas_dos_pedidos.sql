-- As capturas de ecrã dos pedidos de ajuda (KAN-533): até 3 imagens no pedido
-- e em cada mensagem da pessoa. Os bytes vivem no R2, em pedidos/<conta>/<id>;
-- aqui fica de quem é cada uma e onde está presa.
--
-- A captura sobe antes do pedido ou da mensagem que a leva: nasce solta
-- (ticket_id NULL) e prende-se no mesmo lote que grava o texto. Uma que fique
-- solta mais de um dia sai na poda da noite (lib/anexos-pedidos.js:podarCapturas).
-- Com msg_id NULL e ticket_id posto, é do próprio pedido.
--
-- Só acrescenta: o código de antes não conhece esta tabela.
CREATE TABLE IF NOT EXISTS pedido_capturas (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL,
  ticket_id  TEXT,
  msg_id     TEXT,
  chave      TEXT NOT NULL,
  tipo       TEXT NOT NULL,
  tamanho    INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pedido_capturas_pedido ON pedido_capturas (ticket_id);
CREATE INDEX IF NOT EXISTS idx_pedido_capturas_conta ON pedido_capturas (user_id, created_at);
