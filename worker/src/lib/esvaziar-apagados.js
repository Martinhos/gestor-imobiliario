// O conteúdo do que se apagou na app sai da base ao fim de 30 dias (KAN-595).
// Apagar uma casa, um registo, um cargo ou um grupo só põe deleted = 1, para o
// «Anular» o trazer de volta e os outros aparelhos saberem que saiu. Passados
// os 30 dias, o que a pessoa escreveu deixa de ter razão para lá estar.
//
// Esvazia-se a linha e não se apaga: fica o id com deleted = 1, e um aparelho
// que volte à rede meses depois continua a saber que aquilo se apagou. O
// updated_at também fica: é por ele que se contam os 30 dias, aqui e na
// varredura dos anexos (files.js:varrerAnexos). A revisão da casa (rev) não
// muda, porque isto não é uma mudança que alguém tenha de fundir: o gravarCasa
// que traga a casa de volta grava a ficha inteira.

import { registarErro } from './relatos.js';

// quanto tempo o conteúdo espera depois de apagado (o mesmo dos anexos de uma casa apagada)
export const DIAS_DO_APAGADO = 30;
// quantas linhas de cada tabela saem em cada volta, e quantas voltas há por dia: o resto fica para o dia seguinte
export const POR_VOLTA = 1000;
export const VOLTAS = 3;

/* A escrita de cada tabela. As condições vão todas na própria instrução: o que
   se repôs entretanto tem deleted = 0 e não entra, e o que já está vazio não se
   volta a escrever. Cada ? é o instante limite. */
export const ESVAZIAR = [
  `UPDATE houses SET data = '{}' WHERE rowid IN
    (SELECT rowid FROM houses WHERE deleted = 1 AND updated_at < ? AND data <> '{}' LIMIT ${POR_VOLTA})`,
  `UPDATE records SET data = '{}' WHERE rowid IN
    (SELECT rowid FROM records WHERE deleted = 1 AND updated_at < ? AND data <> '{}' LIMIT ${POR_VOLTA})`,
  `UPDATE user_records SET data = '{}' WHERE rowid IN
    (SELECT rowid FROM user_records WHERE deleted = 1 AND updated_at < ? AND data <> '{}' LIMIT ${POR_VOLTA})`,
  `UPDATE roles SET name = '', perms = '[]' WHERE rowid IN
    (SELECT rowid FROM roles WHERE deleted = 1 AND updated_at < ? AND (name <> '' OR perms <> '[]') LIMIT ${POR_VOLTA})`,
  `UPDATE shared_groups SET name = '' WHERE rowid IN
    (SELECT rowid FROM shared_groups WHERE deleted = 1 AND updated_at < ? AND name <> '' LIMIT ${POR_VOLTA})`,
];

/* Esvazia o que se apagou há mais de 30 dias (o cron de cada dia, index.js).
   Cada volta é um lote, que conta como uma consulta à D1; só há segunda volta
   das tabelas que encheram a primeira. Nunca lança.
   Recebe: env — o ambiente do worker (a base em env.DB); agora — o instante, em ms.
   Devolve: promessa de { ok, esvaziados — quantas linhas ficaram vazias, falta —
   se ainda sobram para amanhã }. */
export async function esvaziarApagados(env, agora) {
  const limite = agora - DIAS_DO_APAGADO * 86400000;
  let esvaziados = 0, vez = ESVAZIAR;
  try {
    for (let volta = 0; volta < VOLTAS && vez.length; volta++) {
      const feito = await env.DB.batch(vez.map((sql) => env.DB.prepare(sql).bind(limite)));
      const mudadas = feito.map((r) => Number(r.meta.changes) || 0);
      esvaziados += mudadas.reduce((a, b) => a + b, 0);
      vez = vez.filter((sql, i) => mudadas[i] >= POR_VOLTA);
    }
    return { ok: true, esvaziados, falta: vez.length > 0 };
  } catch (e) {
    registarErro('apagados: não se esvaziaram', e);
    return { ok: false, esvaziados, falta: true };
  }
}
