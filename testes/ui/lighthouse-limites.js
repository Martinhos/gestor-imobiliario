/* O que cada página pública tem de cumprir no Lighthouse (lighthouse.mjs,
   KAN-472). As notas vão de 0 a 100 e são mínimos; o resto são máximos. Vale a
   mediana das voltas.

   O número sai de uma medida no runner, que acaba com a proposta no registo: a
   pior nota menos cinco, e o pior tempo mais um quarto. A 2027-01-02 as notas
   deram 100, menos as boas práticas da 404 (96), o LCP de 1,5 a 1,8 s, o CLS
   zero, e o peso 128, 133, 156 e 112 KB, com 106 das duas letras.
     gh workflow run interface.yml --ref <ramo> -f medir=true
   Um limite novo entra a null, que é «ainda por medir»: avisa e não chumba. */
const NOTAS = { desempenho: 95, acessibilidade: 95, 'boas práticas': 95, pesquisa: 95 };

module.exports = {
  montra: { minimos: NOTAS, maximos: { 'LCP (ms)': 1950, CLS: 0.1, 'peso (KB)': 160 } },
  guias: { minimos: NOTAS, maximos: { 'LCP (ms)': 2150, CLS: 0.1, 'peso (KB)': 170 } },
  guia: { minimos: NOTAS, maximos: { 'LCP (ms)': 2350, CLS: 0.1, 'peso (KB)': 195 } },
  // sem a nota da pesquisa: uma página que não existe não é para ser achada
  404: { minimos: { desempenho: 95, acessibilidade: 95, 'boas práticas': 91 }, maximos: { 'LCP (ms)': 1950, CLS: 0.1, 'peso (KB)': 140 } },
};
