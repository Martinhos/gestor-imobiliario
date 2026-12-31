-- O email das novidades (KAN-581; o Martinho, a 2026-12-31: «Quando lanço
-- novas versões para prod, devem ser enviados emails para os users com as
-- novidades», e «Mandar a todos»). O cron de hora a hora de produção escreve
-- a quem já aceitou a Política que o diz, uma vez por versão, e quem não os
-- quer desliga-os: worker/src/lib/avisos-novidades.js.
--
--   novidades_email       — 1 (por omissão) recebe-os, 0 desligou-os, nas
--                           Definições ou pela ligação do email.
--   novidades_escolha_em  — quando a pessoa escolheu recebê-los ou não (ms de
--                           época); NULL enquanto vale a omissão. É a lista de
--                           quem se opôs, que a Lei 41/2004 (13.º-B) pede.
--   novidades_avisadas    — a versão da app (o v do web/avisos.js) até à qual
--                           as novidades já foram num email a esta conta;
--                           NULL é uma conta nova, que começa na versão em que
--                           nasceu, sem email.
--   novidades_avisadas_em — quando se tentou mandar o último (ms de época),
--                           escrito antes de mandar: conta para o teto das 24
--                           horas, e ninguém recebe dois nesse tempo.
--   novidades_chave       — a chave da ligação «Deixar de receber» dos emails
--                           desta conta (64 hex). Só serve para os desligar.
-- As de texto e as de hora saem com a conta (lib/acesso.js:purgarConta).

ALTER TABLE users ADD COLUMN novidades_email INTEGER NOT NULL DEFAULT 1;
ALTER TABLE users ADD COLUMN novidades_escolha_em INTEGER;
ALTER TABLE users ADD COLUMN novidades_avisadas INTEGER;
ALTER TABLE users ADD COLUMN novidades_avisadas_em INTEGER;
ALTER TABLE users ADD COLUMN novidades_chave TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_novidades_chave ON users (novidades_chave) WHERE novidades_chave IS NOT NULL;

-- As contas que já existem estão na 142, a versão que está em produção a
-- 2026-12-31: o primeiro email de cada uma traz o que mudou desde aí.
UPDATE users SET novidades_avisadas = 142 WHERE deleted_at IS NULL;
