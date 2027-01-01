-- As sessões que a pessoa fechou (KAN-590). A sessão vive no KV, que pode
-- demorar um minuto a saber, noutra região, que ela se apagou; e desde que se
-- renova com o uso, um pedido que já ia a caminho voltava a escrevê-la depois
-- do sair. Esta tabela responde certo logo: uma sessão que está aqui já não
-- vale, esteja ou não no KV.
--
--   hash — o SHA-256 do token da sessão (nunca o token).
--   ate  — até quando se guarda (ms): passado o tempo que a sessão ainda podia
--          durar no KV, a linha já não faz falta.
-- Quem escreve e lê: worker/src/auth.js (destroySession, sessaoDe). O cron
-- diário tira as que passaram do prazo (auth.js:podarSessoesFechadas).

CREATE TABLE IF NOT EXISTS sessoes_fechadas (
  hash TEXT PRIMARY KEY,
  ate INTEGER NOT NULL
);
