-- O email das alterações aos Termos e à Política (KAN-364; o Martinho, a
-- 2026-12-25: «Quero enviar email quando alterar os termos de prod»). O cron
-- de hora a hora de produção escreve a quem ainda não aceitou a versão em
-- vigor, uma vez por versão: worker/src/lib/avisos-termos.js.
--
--   termos_avisados    — a versão dos Termos (AAAA-MM-DD) que já foi num email
--                        a esta conta, escrita depois de o correio o aceitar;
--                        NULL se nenhuma.
--   termos_avisados_em — quando se tentou mandar o último (ms de época),
--                        escrito antes de mandar: conta para o teto das 24
--                        horas, e quem falhou espera esse tempo.
-- As duas saem com a conta (lib/acesso.js:purgarConta).

ALTER TABLE users ADD COLUMN termos_avisados TEXT;
ALTER TABLE users ADD COLUMN termos_avisados_em INTEGER;
