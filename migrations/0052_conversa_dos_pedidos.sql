-- A pessoa continua um pedido de ajuda (KAN-534): responde-lhe enquanto está
-- aberto, e diz que não ficou resolvido até 30 dias depois de concluído
-- (worker/src/rotas/tickets.js:DIAS_PARA_REABRIR).
--
-- As mensagens dela ficam no fio de sempre (ticket_msgs), com o tipo
-- 'pessoa', ao lado de 'resposta' (a equipa, a pessoa vê) e 'nota' (só a
-- equipa vê): não é preciso coluna nova para elas.
--
--   concluded_at — quando o pedido foi concluído pela última vez (ms de
--                  época). O updated_at não serve: muda também depois de
--                  concluído. NULL nos concluídos antes desta migração, que
--                  contam os 30 dias pelo updated_at.
ALTER TABLE tickets ADD COLUMN concluded_at INTEGER;

-- Concluir, por qualquer caminho (o back office, o Discord, o
-- scripts/ticket.mjs), escreve a hora, a do updated_at que cada caminho grava.
-- Só nos pedidos das pessoas: na D1 o changes de um UPDATE conta também as
-- linhas que os gatilhos mudam, e quem fecha um erro ou um ticket de
-- segurança espera contar exatamente uma.
CREATE TRIGGER IF NOT EXISTS pedido_concluido_em
AFTER UPDATE OF status ON tickets
FOR EACH ROW WHEN NEW.status = 'concluido' AND OLD.status IS NOT 'concluido' AND NEW.category = 'user'
BEGIN
  UPDATE tickets SET concluded_at = COALESCE(NEW.updated_at, OLD.updated_at) WHERE id = NEW.id;
END;
