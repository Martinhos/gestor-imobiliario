-- O registo das ações (audit_log) passa a viver 2 anos (KAN-542, decisão do
-- Martinho de 2027-01-01). A app lia de lá duas coisas sem prazo; antes de as
-- linhas saírem, o que elas decidem fica aqui, no mesmo lote que as apaga
-- (worker/src/lib/auditoria.js:podarRegisto). Até à primeira poda está tudo
-- vazio, e o código de antes desta migração não dá por ela.
--
-- house_gestos: a última vez que uma pessoa propôs ou aprovou as quotas de um
-- imóvel, e a última em que saiu dele (ms de época, 0 sem nenhuma). Decide se
-- o dono vê o perfil dela (rotas/estado.js:perfisQueVejo). Sai com o imóvel e
-- com a conta (lib/acesso.js).
--
-- users.email_da_equipa: 1 quando foi a equipa a mudar o email de uma conta que
-- continuava por confirmar quando a linha saiu. Quem recebe um email nesse
-- endereço não pode apagar a conta pelo «Não fui eu»
-- (rotas/auth.js:sqlMudadoPelaEquipa).

CREATE TABLE IF NOT EXISTS house_gestos (
  house_id  TEXT NOT NULL,
  user_id   TEXT NOT NULL,
  quotas_em INTEGER NOT NULL DEFAULT 0,
  saiu_em   INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (house_id, user_id)
);

ALTER TABLE users ADD COLUMN email_da_equipa INTEGER NOT NULL DEFAULT 0;
