-- A base da equipa (gestor-imobiliario-equipa, a ligação EQUIPA_DB): uma só,
-- ligada aos dois back offices, com o que é de cada pessoa da equipa e não de
-- um ambiente. A decisão do Martinho (2026-12-18, KAN-555): «os objetivos no
-- back office devem ser por membro, e não por ambiente» — os objetivos que
-- alguém escreve em equipa.rendorium.com aparecem em equipa-dev.rendorium.com,
-- e ao contrário.
--
-- AS MIGRAÇÕES DESTA PASTA SÓ ACRESCENTAM. O deploy do dev aplica-as à mesma
-- base que a produção usa, antes de o código chegar à produção: uma migração
-- daqui corre debaixo do código de produção que ainda não a conhece. Por isso
-- só tabelas novas, colunas novas com valor de omissão e índices — nunca DROP,
-- RENAME nem mudança de tipo (testes/objetivos-partilhados.test.js prende-o).
--
-- Os objetivos e os roadmaps (vinham da migrations/0039_objetivos.sql, na base
-- de cada ambiente, onde as tabelas antigas ficam como cópia, sem uso): cada
-- pessoa da equipa define objetivos no back office e pede ao Claude o roadmap
-- de cada um; o Claude escreve-os com scripts/objetivos.mjs, e as regras
-- vivem em worker/src/lib/objetivos.js.
--
-- «Cada um vê os seus»: um objetivo é de quem o criou (dono_id, o id de equipa
-- de lib/equipa-membros.js:idDeEquipa — o do Discord, ou membro:<id>) e só o
-- dono e o master o veem e mexem. Nada aqui tem chave estrangeira para fora:
-- as pessoas são da equipa, e o rasto de quem fez o quê fica no audit_log da
-- base do ambiente onde se fez (esta base não o tem).
--
-- Remover é brando (removed_at), para o Anular. As datas são dias
-- (AAAA-MM-DD, o dia de Lisboa); os instantes, milissegundos.

-- pedido_at / pedido_nota: o pedido do roadmap ao Claude (pedido_at NULL =
-- nenhum pedido aberto). Só se pede num objetivo sem passos; o script limpa-o
-- quando escreve o roadmap.
CREATE TABLE IF NOT EXISTS objetivos (
  id           TEXT PRIMARY KEY,
  dono_id      TEXT NOT NULL,
  dono_nome    TEXT NOT NULL DEFAULT '',
  titulo       TEXT NOT NULL,
  descricao    TEXT NOT NULL DEFAULT '',
  data_alvo    TEXT,
  pedido_at    INTEGER,
  pedido_nota  TEXT NOT NULL DEFAULT '',
  created_at   INTEGER NOT NULL,
  updated_at   INTEGER NOT NULL,
  removed_at   INTEGER
);
CREATE INDEX IF NOT EXISTS idx_objetivos_dono ON objetivos (dono_id, removed_at);
CREATE INDEX IF NOT EXISTS idx_objetivos_pedido ON objetivos (pedido_at) WHERE pedido_at IS NOT NULL;

-- Os passos do roadmap, em árvore: pai_id NULL é um passo do objetivo; com pai,
-- é um subpasso desse passo (até lib/objetivos.js:MAX_NIVEIS níveis).
-- inicio / fim: AAAA-MM-DD ou NULL. feito_at: quando se marcou como feito.
-- posicao: a ordem entre irmãos (a menor primeiro). autor_id: o id de equipa
-- de quem o escreveu, ou 'claude'. autor_nome: o nome dele no momento em que o
-- escreveu — na base de cada ambiente vinha do audit_log, que esta base não
-- tem. detalhe_pedido_at / detalhe_pedido_nota: o pedido ao Claude dos
-- subpassos deste passo (o script limpa-o ao escrever). removed_at: o passo
-- removido leva os seus subpassos com o mesmo instante, e o Anular repõe os que
-- têm esse instante.
CREATE TABLE IF NOT EXISTS objetivos_passos (
  id                   TEXT PRIMARY KEY,
  objetivo_id          TEXT NOT NULL,
  pai_id               TEXT,
  titulo               TEXT NOT NULL,
  nota                 TEXT NOT NULL DEFAULT '',
  inicio               TEXT,
  fim                  TEXT,
  feito_at             INTEGER,
  posicao              REAL NOT NULL DEFAULT 0,
  autor_id             TEXT NOT NULL,
  autor_nome           TEXT NOT NULL DEFAULT '',
  detalhe_pedido_at    INTEGER,
  detalhe_pedido_nota  TEXT NOT NULL DEFAULT '',
  created_at           INTEGER NOT NULL,
  updated_at           INTEGER NOT NULL,
  removed_at           INTEGER
);
CREATE INDEX IF NOT EXISTS idx_objetivos_passos_objetivo ON objetivos_passos (objetivo_id, removed_at, pai_id, posicao);
CREATE INDEX IF NOT EXISTS idx_objetivos_passos_pedido ON objetivos_passos (detalhe_pedido_at) WHERE detalhe_pedido_at IS NOT NULL;

-- O que depende de quê: passo_id só começa depois de depende_de. Só entre
-- irmãos (o mesmo objetivo e o mesmo pai) e sem ciclos — o servidor e o
-- script conferem-no pela lib/objetivos.js antes de gravar.
CREATE TABLE IF NOT EXISTS objetivos_ligacoes (
  passo_id    TEXT NOT NULL,
  depende_de  TEXT NOT NULL,
  objetivo_id TEXT NOT NULL,
  created_at  INTEGER NOT NULL,
  PRIMARY KEY (passo_id, depende_de)
);
CREATE INDEX IF NOT EXISTS idx_objetivos_ligacoes_objetivo ON objetivos_ligacoes (objetivo_id);
