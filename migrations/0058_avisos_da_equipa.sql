-- Os avisos nativos da equipa (KAN-513): o Web Push e o email, ao lado do
-- Discord. Quem escreve e lê estas tabelas é worker/src/lib/avisos-equipa.js;
-- as rotas são as de worker/src/rotas/avisos-equipa.js. São da equipa, e não
-- das contas da app, como as da 0041. Os instantes são milissegundos.
--
-- equipa_aparelhos: um browser (ou a app da equipa instalada) onde um membro
-- ligou os avisos.
--   endereco    — o endereço que o serviço de push deu a esse browser. É um só
--                 por aparelho: quando outra pessoa entra nele, a linha muda de dono.
--   p256dh, auth — as chaves do browser, com que o aviso vai cifrado (RFC 8291).
--   aparelho    — o nome para a lista («Chrome no Android»).
--   sessao_hash — o SHA-256 da sessão da equipa que o registou: o «Sair» larga-o.
--   chave_id    — a chave de acesso dessa sessão, ou NULL pelo Discord: sai com ela.
--   visto_at    — a última vez que o back office abriu nesse aparelho.
--   falha_at    — desde quando os envios falham, ou NULL. Com 404 ou 410 a linha sai.
CREATE TABLE IF NOT EXISTS equipa_aparelhos (
  id          TEXT PRIMARY KEY,
  membro_id   TEXT NOT NULL,
  endereco    TEXT NOT NULL UNIQUE,
  p256dh      TEXT NOT NULL,
  auth        TEXT NOT NULL,
  aparelho    TEXT NOT NULL DEFAULT '',
  sessao_hash TEXT NOT NULL,
  chave_id    TEXT,
  created_at  INTEGER NOT NULL,
  visto_at    INTEGER NOT NULL,
  falha_at    INTEGER
);
CREATE INDEX IF NOT EXISTS idx_equipa_aparelhos_membro ON equipa_aparelhos (membro_id);
CREATE INDEX IF NOT EXISTS idx_equipa_aparelhos_sessao ON equipa_aparelhos (sessao_hash);

-- equipa_avisos: o que cada membro escolheu, uma linha por membro.
--   email        — o endereço confirmado, ou NULL: sem ele não sai nenhum email.
--   email_novo, codigo_hash, codigo_ate, codigo_erros — o endereço por
--                  confirmar, o SHA-256 do código que se lhe mandou, até quando
--                  vale e quantas vezes se errou.
--   sem_push, sem_email — os tipos desligados em cada caminho, separados por
--                  vírgulas (lib/avisos-equipa.js:TIPOS). Vazio: todos ligados.
CREATE TABLE IF NOT EXISTS equipa_avisos (
  membro_id    TEXT PRIMARY KEY,
  email        TEXT,
  email_novo   TEXT,
  codigo_hash  TEXT,
  codigo_ate   INTEGER,
  codigo_erros INTEGER NOT NULL DEFAULT 0,
  sem_push     TEXT NOT NULL DEFAULT '',
  sem_email    TEXT NOT NULL DEFAULT '',
  updated_at   INTEGER NOT NULL
);

-- equipa_avisos_email: o teto do email, um por membro, por tipo e por hora.
--   hora      — a última hora (desde 1970) em que saiu um email deste tipo.
--   pendentes — os avisos que ainda não foram em nenhum email.
--   alvo      — o id do último pedido ou erro, para a ligação.
CREATE TABLE IF NOT EXISTS equipa_avisos_email (
  membro_id TEXT NOT NULL,
  tipo      TEXT NOT NULL,
  hora      INTEGER NOT NULL,
  pendentes INTEGER NOT NULL DEFAULT 0,
  alvo      TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (membro_id, tipo)
);

-- A data-limite de que a equipa já foi avisada: avisa-se uma vez por data, e um
-- pedido prorrogado volta a avisar na data nova.
ALTER TABLE pedidos_de_dados ADD COLUMN prazo_avisado INTEGER;
