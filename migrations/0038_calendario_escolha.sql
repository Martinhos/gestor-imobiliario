-- O que a ligação do calendário do telemóvel leva (KAN-240): as tarefas, as
-- visitas marcadas e os planeados, à escolha de quem a tem, nas Definições ›
-- Calendário do telemóvel (worker/src/rotas/calendario.js,
-- worker/src/lib/calendario-ics.js). Mudar a escolha não troca a ligação.
--
-- calendario_ligacoes.leva — o que vai, separado por vírgulas, pela ordem
--   tarefas,visitas,planeados ('' quando a pessoa desligou tudo: o calendário
--   fica vazio). As ligações que já existiam ficam só com as tarefas, como
--   eram: um calendário que já as segue não começa a receber mais nada sem a
--   pessoa o escolher. Uma ligação nova nasce assim também; trocar a ligação
--   guarda a escolha.

ALTER TABLE calendario_ligacoes ADD COLUMN leva TEXT NOT NULL DEFAULT 'tarefas';
