/* O que uma conta grande pode custar (desempenho.mjs, KAN-479). Um nome vale
   para a família dele: «ficha» é o limite de «ficha: imóvel» e das outras.

   As consultas contam-se ao certo, dão o mesmo em qualquer máquina, e um pedido
   que passe o limite chumba logo. Os tempos variam: chumba o que passar o
   limite em mais de metade das voltas (duas em três).

   O número sai de uma medida no runner, nunca de um computador, e é o pior de
   cinco voltas, a dobrar (estes são de 2027-01-02, e o registo acaba com a
   proposta):
     gh workflow run interface.yml --ref <ramo> -f medir=true
   Um limite novo entra a null, que é «ainda por medir»: avisa e não chumba. */
module.exports = {
  // consultas à D1 por pedido: mediram-se 20 a 35 e 7 a 8, e a D1 recusa acima de 1000
  consultas: { 'GET /api/state': 45, 'POST /api/sync': 12 },
  // milissegundos, com o processador quatro vezes mais lento
  tempos: {
    'abrir a app': 6600,
    separador: 2400,
    'separador: fisco': 5000,
    'separador: transactions': 25200, // desenha as linhas todas: desce com o KAN-604
    ficha: 200,
    'ficha: despesa': 1500, // a que conta no Anexo F calcula o resumo do ano: sai com o KAN-615
    pesquisa: 5600,
    'gravar uma mudança': 1700,
    servidor: 450,
  },
};
