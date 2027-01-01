-- Os erros de produção que o dev vê no back office dele (KAN-507). O dev não
-- lê a base da produção nem a produção a do dev: a produção escreve aqui uma
-- linha por cada erro da app ou do servidor (categorias client e server), já
-- sem dados de ninguém, e lê daqui o que o dev pediu para lhe fazer. As regras
-- vivem em worker/src/lib/erros-de-producao.js.
--
-- O id é o do pedido na produção, um por assinatura: a assinatura traz o
-- começo da mensagem tal como chegou, e por isso não vem para aqui. Também
-- não vêm a pilha, o contexto, nem quem apanhou o erro: só quantas pessoas.
--
-- Uma linha sai 90 dias depois de o erro ficar concluído (o cron da hora certa
-- da produção).
--
-- Só acrescenta (o cabeçalho da 0001): uma tabela nova, que o código de
-- produção que ainda não a conhece não lê nem escreve.
--
-- estado: o do pedido na produção (criado | resolucao | concluido).
-- pedido_*: o que alguém pediu no dev e a produção ainda não aplicou.
CREATE TABLE IF NOT EXISTS erros_de_producao (
  id TEXT PRIMARY KEY,
  categoria TEXT NOT NULL,
  mensagem TEXT NOT NULL,
  ficheiro TEXT,
  linha INTEGER,
  versao TEXT,
  n INTEGER NOT NULL DEFAULT 1,
  pessoas INTEGER NOT NULL DEFAULT 0,
  estado TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  pedido_estado TEXT,
  pedido_at INTEGER,
  pedido_por TEXT,
  pedido_por_nome TEXT
);
CREATE INDEX IF NOT EXISTS idx_erros_de_producao_estado ON erros_de_producao (estado, updated_at);
