-- A subscrição do calendário do telemóvel (KAN-227; a escolha do Martinho de
-- 2026-12-07): uma ligação secreta por conta, que o Google Calendar, o
-- calendário da Samsung ou o do iPhone seguem sozinhos, com as tarefas por
-- cumprir com dia (worker/src/rotas/calendario.js,
-- worker/src/lib/calendario-ics.js). Quem tiver a ligação vê essas tarefas:
-- por isso o segredo nunca se guarda, só o hash dele, e a pessoa troca-a nas
-- Definições quando quiser (a antiga deixa de servir).
--
-- calendario_ligacoes: uma linha por conta, no máximo.
--   user_id      — a conta.
--   segredo_hash — o SHA-256 (hex) do segredo da ligação (64 caracteres hex
--                  aleatórios). O endereço é /api/calendario/<segredo>/tarefas.ics;
--                  quem o pede é procurado por este hash.
--   criada_em    — quando a ligação foi criada ou trocada (ms).
--   lida_em      — a última vez que um calendário a leu (ms), ou NULL: é o
--                  que diz nas Definições se o calendário já a está a seguir.

CREATE TABLE IF NOT EXISTS calendario_ligacoes (
  user_id      TEXT PRIMARY KEY REFERENCES users(id),
  segredo_hash TEXT NOT NULL UNIQUE,
  criada_em    INTEGER NOT NULL,
  lida_em      INTEGER
);
