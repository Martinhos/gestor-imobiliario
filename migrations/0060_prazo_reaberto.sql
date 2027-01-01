-- Um pedido sobre os dados pessoais que a pessoa reabre ganha um prazo novo, de
-- um mês a contar desse dia (KAN-525, worker/src/lib/pedidos-de-dados.js).
--
--   reaberto_at — quando a pessoa o reabriu pela última vez (ms). O prazo_at e a
--                 prorrogação passam a contar daqui; o pedido_at fica, e diz
--                 quando foi o primeiro pedido. NULL num que nunca reabriu, ou
--                 que foi só a equipa a reabrir: nesse, o prazo antigo mantém-se.
--
-- Só acrescenta: o código de antes não conhece a coluna.
ALTER TABLE pedidos_de_dados ADD COLUMN reaberto_at INTEGER;
