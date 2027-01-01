-- Os pedidos sobre os dados pessoais (KAN-525) e a cópia dos dados que se
-- envia num deles (KAN-523).
--
--   pedidos_de_dados — o que um pedido de ajuda com kind 'dados' tem a mais: o
--     direito que a pessoa escolheu ('copia', 'corrigir', 'apagar' ou 'opor'),
--     o dia em que pediu e a data-limite da resposta. prorrogado_at é quando a
--     equipa avisou a pessoa de que precisa de mais dois meses.
--   copias_de_dados — a cópia enviada, uma por pedido. O ficheiro vive no R2, em
--     copias-da-conta/<conta>/<pedido>, e só a rota da própria pessoa o lê
--     (rotas/tickets.js). Os dois saem ao fim do 7.º dia e com a conta.
--
-- Só acrescenta: o código de antes não conhece estas tabelas.
CREATE TABLE IF NOT EXISTS pedidos_de_dados (
  ticket_id     TEXT PRIMARY KEY,
  user_id       TEXT NOT NULL,
  direito       TEXT NOT NULL,
  pedido_at     INTEGER NOT NULL,
  prazo_at      INTEGER NOT NULL,
  prorrogado_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_pedidos_de_dados_conta ON pedidos_de_dados (user_id);
CREATE TABLE IF NOT EXISTS copias_de_dados (
  id         TEXT PRIMARY KEY,
  ticket_id  TEXT NOT NULL UNIQUE,
  user_id    TEXT NOT NULL,
  chave      TEXT NOT NULL,
  tamanho    INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  expira_at  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_copias_de_dados_conta ON copias_de_dados (user_id);
CREATE INDEX IF NOT EXISTS idx_copias_de_dados_fim ON copias_de_dados (expira_at);
