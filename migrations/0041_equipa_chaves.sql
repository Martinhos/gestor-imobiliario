-- A entrada da equipa com chave de acesso (KAN-514; as decisões do Martinho de
-- 2026-12-15): as contas da equipa nascem por convite do master, entra-se com
-- uma chave de acesso (passkey) presa ao host da equipa, e os cargos ficam aqui,
-- geridos pelo master no back office. Quem escreve e lê estas tabelas é
-- worker/src/lib/equipa-membros.js; as rotas são as de worker/src/equipa-chaves.js.
-- O desenho de segurança está no comentário do topo do equipa-chaves.js.
--
-- As pessoas da equipa não são contas da app: nada aqui tem chave estrangeira
-- para users (como os objetivos, 0039), e as tabelas sobrevivem à limpeza do dev.
-- Os instantes são milissegundos.

-- equipa_membros: uma linha por pessoa da equipa.
--   id          — o id do membro (32 hexadecimais aleatórios). É também o
--                 user.id do WebAuthn (os bytes deles), que não diz nada da pessoa.
--   nome        — o nome que o master escreveu no convite.
--   papeis      — os cargos, separados por vírgulas, do mais alto para o mais
--                 baixo ('master,dev'); só os de lib/papeis.js:PAPEIS.
--   discord_id  — a ponte com o Discord (o arranque: o master que entrou pelo
--                 /entrar e criou a sua chave), ou NULL. Até ao KAN-516.
--   criado_por  — o id de equipa de quem convidou (o discordId da sessão).
--   removed_at / removido_por — o membro removido (as chaves e os convites
--                 apagam-se; a linha fica para o rasto e para os ids não voltarem).
CREATE TABLE IF NOT EXISTS equipa_membros (
  id            TEXT PRIMARY KEY,
  nome          TEXT NOT NULL,
  papeis        TEXT NOT NULL DEFAULT '',
  discord_id    TEXT,
  criado_por    TEXT NOT NULL DEFAULT '',
  created_at    INTEGER NOT NULL,
  removed_at    INTEGER,
  removido_por  TEXT
);
-- um membro ativo por pessoa do Discord
CREATE UNIQUE INDEX IF NOT EXISTS idx_equipa_membros_discord ON equipa_membros (discord_id)
  WHERE discord_id IS NOT NULL AND removed_at IS NULL;

-- equipa_chaves: as chaves de acesso de cada membro.
--   id           — o id da credencial (base64url), o que o browser devolve.
--   membro_id    — de quem é.
--   chave_publica — a chave pública COSE, em base64url.
--   contador     — o último contador de assinaturas visto (a deteção de clones).
--   transportes  — os transportes que o browser disse ('internal,hybrid'), ou ''.
--   aparelho     — o nome do aparelho, tirado do browser no registo (só para se
--                  reconhecer na lista), ou ''.
--   origem       — como nasceu: 'convite:<id de equipa de quem convidou>', 'recuperacao',
--                  'arranque' ou 'propria' (adicionada com a sessão do dono). Mostra-se ao
--                  dono e ao master: uma chave que o dono não pediu vê-se de onde veio.
--   created_at / usada_at — quando foi criada e a última entrada com ela.
CREATE TABLE IF NOT EXISTS equipa_chaves (
  id             TEXT PRIMARY KEY,
  membro_id      TEXT NOT NULL,
  chave_publica  TEXT NOT NULL,
  contador       INTEGER NOT NULL DEFAULT 0,
  transportes    TEXT NOT NULL DEFAULT '',
  aparelho       TEXT NOT NULL DEFAULT '',
  origem         TEXT NOT NULL DEFAULT '',
  created_at     INTEGER NOT NULL,
  usada_at       INTEGER
);
CREATE INDEX IF NOT EXISTS idx_equipa_chaves_membro ON equipa_chaves (membro_id);

-- equipa_convites: os convites do master e as recuperações do master, de uso único.
--   hash        — o SHA-256 (hexadecimal) do token da ligação; o token não se guarda.
--   membro_id   — o membro a que o convite ou a recuperação dá uma chave.
--   tipo        — 'convite' (24 horas) ou 'recuperacao' (30 minutos).
--   criado_por  — quem convidou (o discordId da sessão), ou 'recuperacao'.
--   expires_at / used_at — até quando vale e quando se gastou.
CREATE TABLE IF NOT EXISTS equipa_convites (
  hash        TEXT PRIMARY KEY,
  membro_id   TEXT NOT NULL,
  tipo        TEXT NOT NULL,
  criado_por  TEXT NOT NULL DEFAULT '',
  created_at  INTEGER NOT NULL,
  expires_at  INTEGER NOT NULL,
  used_at     INTEGER
);
CREATE INDEX IF NOT EXISTS idx_equipa_convites_membro ON equipa_convites (membro_id, used_at);

-- equipa_desafios: os desafios do WebAuthn, de uso único e com 5 minutos. Na D1 e
-- não no KV: gastar é um UPDATE … WHERE usado_at IS NULL, atómico, e o KV leva
-- tempo a concordar entre regiões (o mesmo porquê do team_links do /entrar).
--   desafio   — os 32 bytes aleatórios, em base64url (o que vai no clientDataJSON).
--   fim       — 'entrada', 'registo' (convite), 'recuperacao' ou 'chave' (a tua
--               chave de acesso, com sessão): um desafio não serve noutro fim.
--   membro_id — o membro a que o registo dá a chave ('' na entrada; no arranque,
--               'discord:<id>').
--   convite   — o hash do convite ou da recuperação a que o desafio está preso, ou ''.
CREATE TABLE IF NOT EXISTS equipa_desafios (
  desafio    TEXT PRIMARY KEY,
  fim        TEXT NOT NULL,
  membro_id  TEXT NOT NULL DEFAULT '',
  convite    TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  expira_at  INTEGER NOT NULL,
  usado_at   INTEGER
);
CREATE INDEX IF NOT EXISTS idx_equipa_desafios_expira ON equipa_desafios (expira_at);
