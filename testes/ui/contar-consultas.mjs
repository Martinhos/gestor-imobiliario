// As consultas que um pedido faz à D1, contadas por fora (servidor-medido.mjs).

/* Embrulha o ambiente do worker para contar as consultas à base.
   Recebe: env — o ambiente; conta — {n}, que vai subindo.
   Devolve: um ambiente igual, com a DB a contar. */
export function contarConsultas(env, conta) {
  const nativas = new WeakMap();   // o batch só aceita as instruções da própria D1
  const instrucao = (st) => {
    const contada = { bind: (...a) => instrucao(st.bind(...a)) };
    for (const m of ['first', 'all', 'run', 'raw']) contada[m] = (...a) => { conta.n++; return st[m](...a); };
    nativas.set(contada, st);
    return contada;
  };
  const DB = {
    prepare: (sql) => instrucao(env.DB.prepare(sql)),
    batch: (lista) => { conta.n++; return env.DB.batch(lista.map((s) => nativas.get(s) || s)); },
  };
  return new Proxy(env, { get: (alvo, nome) => (nome === 'DB' ? DB : Reflect.get(alvo, nome)) });
}
