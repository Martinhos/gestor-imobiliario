-- A foto de perfil (KAN-565; as decisões do Martinho de 2026-12-25: «Quem tem
-- partilha aceite comigo. Ligações pendentes não mostram», e a da conta
-- Google entra «Automática»). A imagem vive no R2, na chave
-- perfil/<user_id>/<foto_versao>; aqui fica só qual é a que vale. Quem a
-- escreve e quem decide a quem se mostra é worker/src/lib/foto.js; as rotas
-- são worker/src/rotas/foto.js, e a entrada com o Google
-- worker/src/rotas/auth.js:entrarPelaGoogle.
--
--   foto_versao — 32 letras hexadecimais ao acaso, novas em cada foto (vão no
--                 endereço dela); NULL sem foto.
--   foto_origem — 'google' (veio da conta Google), 'propria' (a pessoa
--                 escolheu-a) ou 'removida' (a pessoa removeu-a: a da Google
--                 não volta sozinha); NULL numa conta que nunca teve foto.
-- As duas saem com a conta (lib/acesso.js:purgarConta).

ALTER TABLE users ADD COLUMN foto_versao TEXT;
ALTER TABLE users ADD COLUMN foto_origem TEXT;

-- O endereço da foto do token já verificado, para a entrada da app Android pelo
-- browser (0036): quem entra é a app, na troca, e sem isto a foto perdia-se
-- pelo caminho. Só um endereço que lib/foto.js:enderecoDaGoogle aceite; NULL
-- sem ele. Sai com a linha: na troca ou, passados os 10 minutos em que vale, na
-- entrada seguinte pela app.
ALTER TABLE google_app_entradas ADD COLUMN picture TEXT;
