-- Continuar a usar a app é aceitar a versão nova dos Termos e da Política
-- (KAN-582; o Martinho, a 2026-12-31: «Quero que a continuação da utilização
-- da app seja considerado aceitar a política e termos»). A versão que traz
-- esta regra ainda se aceita com um toque (terms_version); as seguintes
-- avisam-se 30 dias antes, e o que se guarda é a prova do aviso e do uso:
-- worker/src/lib/termos.js.
--
--   termos_vistos    — a versão (AAAA-MM-DD) do último aviso que a pessoa viu
--                      na app; o do email já está em termos_avisados.
--   termos_vistos_em — quando o viu (ms de época).
--   termos_usados    — a versão que passou a valer por continuar a usar a app,
--                      escrita no primeiro toque depois do dia marcado. Nunca
--                      se escreve em terms_version, que é só do que se aceitou
--                      com um toque.
--   termos_usados_em — quando foi esse toque (ms de época).
-- Saem com a conta (lib/acesso.js:purgarConta).

ALTER TABLE users ADD COLUMN termos_vistos TEXT;
ALTER TABLE users ADD COLUMN termos_vistos_em INTEGER;
ALTER TABLE users ADD COLUMN termos_usados TEXT;
ALTER TABLE users ADD COLUMN termos_usados_em INTEGER;
