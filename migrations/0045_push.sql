-- As notificações no telemóvel pelo Firebase Cloud Messaging (KAN-527-6; a
-- decisão do Martinho de 2026-12-17: «Push pelo firebase. No futuro, quero
-- mais notificações por aí»). Cada linha é um aparelho com a APK onde uma
-- conta tem sessão: o identificador que o FCM lhe deu (o FID, Firebase
-- Installation ID) e a sessão que o registou. Quem escreve e lê esta tabela é
-- worker/src/lib/push.js (e as rotas de worker/src/rotas/push.js).
--
--   fid         — o identificador do aparelho no FCM. Chave: um aparelho é de
--                 uma conta só; quando outra conta entra nele e o regista, a
--                 linha muda de dono (nunca recebe as notificações das duas).
--   user_id     — a conta.
--   plataforma  — 'android' (a única, por agora).
--   ambiente    — o flavor da APK: 'producao' ou 'dev'.
--   sessao_hash — o SHA-256 do token da sessão que o registou (nunca o
--                 token): sair dessa sessão larga o aparelho.
--   sess_epoch  — o users.sess_epoch dessa sessão: terminar as sessões nos
--                 outros aparelhos, ou mudar a palavra-passe, larga-o.
--   sessao_ate  — quando essa sessão acaba (ms): depois disso não recebe nada
--                 e a linha apaga-se.
--   visto_at    — a última vez que a APK o registou (ms).
--   falha_at    — a última vez que um envio falhou sem o FCM dizer que o
--                 aparelho já não existe (ms); NULL depois de um envio certo.
-- Quando o FCM diz que o aparelho já não existe (UNREGISTERED, 404), a linha
-- sai. Sai também com a conta (lib/acesso.js:purgarConta).

CREATE TABLE IF NOT EXISTS push_aparelhos (
  fid TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  plataforma TEXT NOT NULL,
  ambiente TEXT NOT NULL,
  sessao_hash TEXT NOT NULL,
  sess_epoch INTEGER NOT NULL DEFAULT 0,
  sessao_ate INTEGER NOT NULL,
  visto_at INTEGER NOT NULL,
  falha_at INTEGER
);

-- os aparelhos de uma conta (o notificar), os de uma sessão (sair) e os que já
-- acabaram (a limpeza a cada registo)
CREATE INDEX IF NOT EXISTS idx_push_aparelhos_user ON push_aparelhos(user_id);
CREATE INDEX IF NOT EXISTS idx_push_aparelhos_sessao ON push_aparelhos(sessao_hash);
CREATE INDEX IF NOT EXISTS idx_push_aparelhos_ate ON push_aparelhos(sessao_ate);
