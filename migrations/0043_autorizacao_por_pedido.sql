-- A autorização da equipa para ver a conta passa a ser por pedido (KAN-528,
-- KAN-527; a decisão do Martinho de 2026-12-17: «Por pedido, até 7 dias»).
-- A equipa pede num pedido de ajuda da pessoa (tickets, category 'user'); a
-- pessoa autoriza ou recusa no próprio pedido. Vale enquanto o pedido estiver
-- aberto, até 7 dias depois de a pessoa autorizar; concluir o pedido acaba
-- com ela, e reabri-lo não a traz de volta. A autorização geral da Ajuda (24
-- horas ou 7 dias, sem pedido) deixa de existir. Quem escreve e lê estas
-- colunas é worker/src/lib/autorizacao-equipa.js.
--
-- Colunas novas em autorizacoes_equipa (as de antes mudam de sentido assim:
-- created_at é quando a equipa pediu; expira_at é created_at mais 7 dias
-- enquanto espera pela pessoa, e aceite_at mais 7 dias depois de ela
-- autorizar; removida_at é quando acabou antes do prazo):
--   pedido_id   — o pedido (tickets.id) em que a equipa pediu. NULL só nas
--                 autorizações gerais de antes desta migração.
--   pedida_por  — o id de equipa de quem pediu (o da sessão da equipa).
--   pedida_nome — o nome dessa pessoa nesse momento (fica, mesmo que mude).
--   aceite_at   — quando a pessoa autorizou (ms); NULL enquanto espera.
--   fim_motivo  — porque acabou antes do prazo: 'recusada' (a pessoa
--                 recusou), 'removida' (a pessoa removeu), 'pedido' (o pedido
--                 foi concluído), 'geral' (uma autorização geral de antes).

ALTER TABLE autorizacoes_equipa ADD COLUMN pedido_id TEXT;
ALTER TABLE autorizacoes_equipa ADD COLUMN pedida_por TEXT;
ALTER TABLE autorizacoes_equipa ADD COLUMN pedida_nome TEXT;
ALTER TABLE autorizacoes_equipa ADD COLUMN aceite_at INTEGER;
ALTER TABLE autorizacoes_equipa ADD COLUMN fim_motivo TEXT;

-- a autorização de um pedido (a última primeiro), e o gatilho abaixo
CREATE INDEX IF NOT EXISTS idx_autorizacoes_equipa_pedido ON autorizacoes_equipa(pedido_id, created_at);

-- As autorizações gerais que ainda valem acabam agora. As vistas abertas
-- delas fecham na varredura seguinte com esta hora (o fim é o removida_at),
-- com a saída na auditoria; a lista de quem viu continua a mostrá-las.
UPDATE autorizacoes_equipa
   SET removida_at = CAST(strftime('%s', 'now') AS INTEGER) * 1000, fim_motivo = 'geral'
 WHERE pedido_id IS NULL AND removida_at IS NULL
   AND expira_at > CAST(strftime('%s', 'now') AS INTEGER) * 1000;

-- Concluir o pedido, por qualquer caminho (o back office, o Discord, o
-- scripts/ticket.mjs), acaba com a autorização dele — à espera ou em vigor —
-- com a hora do fecho (o updated_at que cada caminho escreve). Fica escrito:
-- reabrir o pedido não a traz de volta.
CREATE TRIGGER IF NOT EXISTS autorizacao_fim_do_pedido
AFTER UPDATE OF status ON tickets
FOR EACH ROW WHEN NEW.status = 'concluido' AND OLD.status IS NOT 'concluido'
BEGIN
  UPDATE autorizacoes_equipa
     SET removida_at = MAX(created_at, COALESCE(NEW.updated_at, OLD.updated_at, created_at)), fim_motivo = 'pedido'
   WHERE pedido_id = NEW.id AND removida_at IS NULL
     AND expira_at > COALESCE(NEW.updated_at, OLD.updated_at, 0);
END;
