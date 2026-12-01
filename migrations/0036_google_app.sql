-- A entrada com o Google na app Android, pelo browser (KAN-189; a escolha do
-- Martinho de 2026-12-01, entre «nativo», «pelo browser» e «só o aviso»). A
-- Google não deixa entrar dentro de uma WebView, e o popup do botão dela, na
-- APK, acabava num browser sem caminho de volta: ecrã branco. Agora a app
-- abre a página web/entrar/google.html num separador do browser (Custom Tab),
-- com um desafio do tipo PKCE (RFC 7636), e vai buscar a sessão quando volta
-- à frente. As rotas são worker/src/rotas/auth.js (POST /api/auth/google/app
-- e /api/auth/google/app/trocar, com rotas/auth.js:entrarPelaGoogle).
--
-- google_app_entradas: uma linha por entrada à espera da app, válida 10
-- minutos, de uso único (a troca apaga-a com um DELETE … RETURNING).
--   desafio     — base64url(SHA-256(verificador)), 43 caracteres. O
--                 verificador só existe na app; o desafio é o que vai no
--                 endereço do browser. Um desafio repetido derruba a linha
--                 (409): dois a gravar com o mesmo desafio não é a app.
--   codigo_hash — o SHA-256 (hex) do código que a página do browser recebe e
--                 entrega à app pelo endereço de regresso
--                 (<esquema>://google?codigo=…). A troca pede o verificador e
--                 o código: quem criou o desafio e mandou a ligação a outra
--                 pessoa tem o verificador, mas o código vai para o telemóvel
--                 de quem entrou.
--   google_sub, email, name — o que a entrada precisa do ID token já
--                 verificado. O token não se grava.

CREATE TABLE IF NOT EXISTS google_app_entradas (
  desafio     TEXT PRIMARY KEY,
  codigo_hash TEXT NOT NULL,
  google_sub  TEXT NOT NULL,
  email       TEXT NOT NULL DEFAULT '',
  name        TEXT NOT NULL DEFAULT '',
  created_at  INTEGER NOT NULL,
  expires_at  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_google_app_entradas_expira ON google_app_entradas (expires_at);
