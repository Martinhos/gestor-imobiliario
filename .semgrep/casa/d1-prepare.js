// Os casos da regra casa-d1-prepare-com-texto (semgrep --test).

const SQL_COLUNAS = 'SELECT c.id, c.nome FROM kanban_colunas c';
const ANEXO_QUE_SAI = 'owner_id = ?1 AND house_id IS NULL';

export async function mau(env, b, nome, ordem) {
  // ruleid: casa-d1-prepare-com-texto
  await env.DB.prepare(`SELECT * FROM users WHERE email = '${b.email}'`).first();
  // ruleid: casa-d1-prepare-com-texto
  await env.DB.prepare('SELECT * FROM users WHERE nome = \'' + nome + '\'').first();
  // ruleid: casa-d1-prepare-com-texto
  await env.DB.prepare(SQL_COLUNAS + ' ORDER BY ' + ordem).all();
  // ruleid: casa-d1-prepare-com-texto
  await env.DB.prepare('UPDATE kanban_contador SET ultimo = ' + b.proximo + ' WHERE id = 1').run();
  // ruleid: casa-d1-prepare-com-texto
  await env.DB.prepare('DELETE FROM t WHERE id IN '.concat(b.lista)).run();
}

export async function bem(env, ids, uid) {
  // ok: casa-d1-prepare-com-texto
  await env.DB.prepare('SELECT * FROM users WHERE email = ?').bind(uid).first();
  // ok: casa-d1-prepare-com-texto
  await env.DB.prepare('SELECT id, nome FROM kanban_cartoes' +
    ' WHERE removed_at IS NULL' +
    ' ORDER BY posicao').all();
  // ok: casa-d1-prepare-com-texto
  await env.DB.prepare(SQL_COLUNAS + ' WHERE c.id = ?').bind(uid).first();
  // ok: casa-d1-prepare-com-texto
  await env.DB.prepare(`DELETE FROM files WHERE ${ANEXO_QUE_SAI}`).bind(uid).run();
  // ok: casa-d1-prepare-com-texto
  await env.DB.prepare('SELECT id FROM kanban_cartoes WHERE NOT ' + sqlEPaiVirtual('kanban_cartoes')).all();
  // ok: casa-d1-prepare-com-texto
  await env.DB.prepare(`SELECT * FROM t WHERE id IN (${ids.map(() => '?').join(', ')})`).bind(...ids).all();
}

/* as exceções revistas, pelo nome */
export async function listas(env, b, tabelas, parte) {
  const onde = [], vals = [], sets = [], args = [];
  if (b.estado) { onde.push('status = ?'); vals.push(b.estado); }
  if (b.data !== undefined) { sets.push('data = ?'); args.push(b.data); }
  // ok: casa-d1-prepare-com-texto
  await env.DB.prepare('SELECT * FROM tickets WHERE ' + onde.join(' AND ') + ' LIMIT 10').bind(...vals).all();
  // ok: casa-d1-prepare-com-texto
  await env.DB.prepare(`UPDATE houses SET ${sets.join(', ')}, updated_at = ? WHERE id = ?`).bind(...args).run();
  // ok: casa-d1-prepare-com-texto
  await env.DB.prepare('UPDATE cartoes SET ' + sets.concat('updated_at = ?').join(', ') + ' WHERE id = ?').bind(...args).run();
  for (const t of tabelas) {
    // ok: casa-d1-prepare-com-texto
    await env.DB.prepare('SELECT COUNT(*) AS n FROM "' + t + '"').first();
  }
  // ok: casa-d1-prepare-com-texto
  await env.DB.prepare('SELECT id FROM files WHERE owner_id = ?1 AND ' + chegaACasaSQL('files.house_id', '?1')).bind(b.uid).all();
  // ok: casa-d1-prepare-com-texto
  await env.DB.prepare('SELECT COUNT(*) AS n FROM rasto_ids i WHERE 1' + semContasDeTeste(env)).first();
  const pedidas = parte.length ? `id IN (${parte.map(() => '?').join(',')})` : '0';
  // ok: casa-d1-prepare-com-texto
  await env.DB.prepare(`SELECT id FROM houses WHERE deleted = 0 AND (${pedidas})`).bind(...parte).all();
  // ruleid: casa-d1-prepare-com-texto
  await env.DB.prepare('SELECT * FROM tickets WHERE ' + b.filtros.join(' AND ')).all();
  // ruleid: casa-d1-prepare-com-texto
  await env.DB.prepare('SELECT * FROM t WHERE nome = "' + b.nome).all();
}
