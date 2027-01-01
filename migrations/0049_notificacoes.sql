-- O que o sino mostra e que ainda não ficava escrito em lado nenhum
-- (KAN-381): as notificações que saem para o telemóvel, e o que cada pessoa
-- muda na ficha de um imóvel partilhado ou apaga nele. Quem escreve e lê esta
-- tabela é worker/src/lib/notificacoes.js; as notificações escreve-as o
-- worker/src/lib/push.js.
--
-- Uma tabela nova e não a house_events: essa guarda um aviso por
-- destinatário, com o nome da casa e o de quem fez escritos no momento. Aqui
-- uma linha é de um sítio (uma conta ou uma casa), quem a lê decide-se na
-- leitura, pelo acesso que tem nesse momento, e nenhum nome fica escrito.
--
--   id         — a chave de quem junta: a mesma pessoa a mudar a mesma parte
--                da mesma casa na mesma hora é uma linha só, com a hora da
--                última vez. Uma notificação é uma linha por conta, tipo e
--                ligação.
--   onde       — 'u:<conta>' (só dessa conta) ou 'h:<casa>' (de quem chega à
--                casa, conforme o cargo).
--   tipo       — o tipo da notificação do telemóvel (lib/push.js:AVISOS), ou
--                'casa.editar' e 'casa.apagar'.
--   parte      — que parte da ficha mudou, ou que tipo de registo se apagou.
--                Nunca os valores.
--   n          — quantos registos se apagaram (1 no resto).
--   ligacao    — o caminho dentro da app que a notificação abre.
--   actor_id   — quem fez; NULL quando foi a equipa ou a app. O nome lê-se da
--                conta, e por isso sai com ela.
--   created_at — a hora (ms). Ao fim de 90 dias a linha apaga-se
--                (worker/src/index.js, o cron de cada dia).

CREATE TABLE IF NOT EXISTS notificacoes (
  id         TEXT PRIMARY KEY,
  onde       TEXT NOT NULL,
  tipo       TEXT NOT NULL,
  parte      TEXT NOT NULL DEFAULT '',
  n          INTEGER NOT NULL DEFAULT 1,
  ligacao    TEXT NOT NULL DEFAULT '',
  actor_id   TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_notificacoes_onde ON notificacoes (onde, created_at);
CREATE INDEX IF NOT EXISTS idx_notificacoes_at ON notificacoes (created_at);

-- Apagar a conta apaga as linhas dela, e apagar a casa as da casa, seja qual
-- for o caminho que as apaga.
CREATE TRIGGER IF NOT EXISTS notificacoes_conta_apagada
AFTER UPDATE OF deleted_at ON users
FOR EACH ROW WHEN NEW.deleted_at IS NOT NULL AND OLD.deleted_at IS NULL
BEGIN
  DELETE FROM notificacoes WHERE onde = 'u:' || NEW.id;
END;

CREATE TRIGGER IF NOT EXISTS notificacoes_casa_apagada
AFTER UPDATE OF deleted ON houses
FOR EACH ROW WHEN NEW.deleted = 1 AND OLD.deleted = 0
BEGIN
  DELETE FROM notificacoes WHERE onde = 'h:' || NEW.id;
END;

CREATE TRIGGER IF NOT EXISTS notificacoes_casa_removida
AFTER DELETE ON houses
FOR EACH ROW
BEGIN
  DELETE FROM notificacoes WHERE onde = 'h:' || OLD.id;
END;
