-- A pessoa autoriza a equipa a ver a sua conta, por 24 horas ou por 7 dias
-- (KAN-528; a decisão do Martinho de 2026-12-16: «24 h ou 7 dias, com nome»).
-- Sem uma autorização em vigor, a equipa não vê os dados da conta; a vista só
-- de leitura que a usa é a do KAN-527. Quem escreve e lê estas tabelas é
-- worker/src/lib/autorizacao-equipa.js; as rotas da pessoa são as de
-- worker/src/rotas/autorizacao.js.
--
-- autorizacoes_equipa: uma linha por gesto da pessoa. Só uma está em vigor
-- de cada vez: autorizar de novo fecha a anterior (removida_at) e abre outra,
-- com o prazo a contar desse momento. Nunca há uma por omissão nem um
-- prolongamento automático.
--   id          — o id da autorização (UUID).
--   user_id     — a conta que autoriza.
--   created_at  — quando a pessoa autorizou (ms).
--   expira_at   — até quando vale (ms): created_at mais 24 horas ou 7 dias.
--   removida_at — quando a pessoa a removeu, ou autorizou de novo (ms), ou
--                 NULL. Uma autorização vale enquanto removida_at é NULL e
--                 expira_at está no futuro.
--
-- vistas_equipa: uma linha cada vez que alguém da equipa entra na conta
-- (aberta pelo KAN-527). A pessoa vê o nome e a hora de cada uma; o motivo é
-- interno da equipa e não lhe é mostrado.
--   id             — o id da vista (UUID).
--   user_id        — a conta vista.
--   autorizacao_id — a autorização em vigor quando a vista abriu.
--   quem           — o id de quem da equipa entrou (o da sessão da equipa).
--   nome           — o nome dessa pessoa nesse momento (fica, mesmo que mude).
--   papel          — o papel com que entrou (suporte, master).
--   motivo         — porque entrou, escrito pela equipa (só para a equipa).
--   inicio_at      — quando entrou (ms).
--   fim_at         — quando saiu, ou quando a autorização foi removida ou substituída (ms); NULL enquanto aberta, e também se a autorização chegou ao fim do prazo com ela aberta (aí o fim é o expira_at).
--
-- As duas saem com a conta (lib/acesso.js:purgarConta) e, passado um ano do
-- fim de uma autorização, saem ela e as vistas dela
-- (lib/autorizacao-equipa.js:podarAutorizacoes).

CREATE TABLE IF NOT EXISTS autorizacoes_equipa (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id),
  created_at  INTEGER NOT NULL,
  expira_at   INTEGER NOT NULL,
  removida_at INTEGER
);

-- a autorização em vigor de uma conta, e a poda pelo fim
CREATE INDEX IF NOT EXISTS idx_autorizacoes_equipa_conta ON autorizacoes_equipa(user_id, expira_at);

CREATE TABLE IF NOT EXISTS vistas_equipa (
  id             TEXT PRIMARY KEY,
  user_id        TEXT NOT NULL REFERENCES users(id),
  autorizacao_id TEXT NOT NULL REFERENCES autorizacoes_equipa(id),
  quem           TEXT NOT NULL,
  nome           TEXT NOT NULL,
  papel          TEXT NOT NULL,
  motivo         TEXT NOT NULL DEFAULT '',
  inicio_at      INTEGER NOT NULL,
  fim_at         INTEGER
);

-- a lista das vistas de uma conta, da mais recente para trás
CREATE INDEX IF NOT EXISTS idx_vistas_equipa_conta ON vistas_equipa(user_id, inicio_at);
-- as vistas de uma autorização (fechar ao remover, e a poda)
CREATE INDEX IF NOT EXISTS idx_vistas_equipa_autorizacao ON vistas_equipa(autorizacao_id);
