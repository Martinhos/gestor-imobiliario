-- A faixa de incidente (KAN-526): o que a equipa liga no back office e quem
-- abre a app lê no topo. Há um de cada vez, por isso a tabela tem uma linha
-- só; a história (quem ligou, mudou e desligou) está no audit_log.
--
--   id          — muda de cada vez que se liga: quem fechou um incidente volta
--                 a ver o seguinte, mesmo com o mesmo texto.
--   onde        — 'toda' (a app toda) ou o id de um separador da app.
--   ate         — quando a faixa se desliga sozinha. Uma linha passada do
--                 prazo não se mostra e dá lugar à seguinte.
--   mudado_em   — a última vez que se ligou ou mudou: quem tem no ecrã uma
--                 versão mais antiga não muda por cima da de outra pessoa.
--
-- Só acrescenta: o código de antes não conhece esta tabela.
CREATE TABLE IF NOT EXISTS incidente (
  um          INTEGER PRIMARY KEY CHECK (um = 1),
  id          TEXT NOT NULL,
  texto       TEXT NOT NULL,
  onde        TEXT NOT NULL,
  ate         INTEGER NOT NULL,
  ligado_nome TEXT NOT NULL,
  ligado_em   INTEGER NOT NULL,
  mudado_nome TEXT NOT NULL,
  mudado_em   INTEGER NOT NULL
);
