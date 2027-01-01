/* Os coeficientes de desvalorização da moeda das vendas de 2026 (KAN-203).
   ---------------------------------------
   O valor de aquisição de uma casa vendida mais de 24 meses depois de
   comprada (ou herdada) corrige-se por um coeficiente aprovado todos os anos
   por portaria (Código do IRS, art. 50.º n.º 1). Para as vendas de 2026 é a
   Portaria n.º 457/2026/1, de 15 de outubro, artigo único: «Os coeficientes
   de desvalorização da moeda a aplicar aos bens e direitos alienados durante
   o ano de 2026 […] são os constantes do quadro anexo.» O quadro está aqui
   à letra, linha a linha, lido no Diário da República a 2026-12-07 (o PDF
   oficial, files.diariodarepublica.pt/1s/2026/10/20000/0000400006.pdf, e a
   página do diploma), e o testes/simulador-mais-valias.test.js confere uns
   quantos contra a portaria. Escreve-se uma vez por ano: a portaria das
   vendas de 2027 traz um quadro novo, que entra num módulo novo (ou aqui,
   com o ano), nunca por cima deste sem mudar o ANO_DAS_VENDAS.
   Fica em lib/ para a conta do simulador (lib/simulador-mais-valias.js) e,
   um dia, para o servidor MCP a poder chamar. */
// @ts-check

// a portaria de onde vem o quadro, e o ano das vendas a que se aplica
export const PORTARIA_COEFICIENTES = {
  numero: '457/2026/1',
  data: '2026-10-15',
  url: 'https://diariodarepublica.pt/dr/detalhe/portaria/457-2026-1180341125',
};
export const ANO_DAS_VENDAS = 2026;

/* O quadro anexo da portaria: cada linha é um ano de aquisição, ou um
   intervalo de anos («1904 a 1910»), com o coeficiente; a primeira linha é
   «Até 1903» (de: null). Pela ordem da portaria. */
export const COEFICIENTES = [
  { de: null, ate: 1903, coef: 5708.67 },
  { de: 1904, ate: 1910, coef: 5314.10 },
  { de: 1911, ate: 1914, coef: 5096.83 },
  { de: 1915, ate: 1915, coef: 4534.62 },
  { de: 1916, ate: 1916, coef: 3711.61 },
  { de: 1917, ate: 1917, coef: 2962.96 },
  { de: 1918, ate: 1918, coef: 2113.99 },
  { de: 1919, ate: 1919, coef: 1620.14 },
  { de: 1920, ate: 1920, coef: 1070.51 },
  { de: 1921, ate: 1921, coef: 698.48 },
  { de: 1922, ate: 1922, coef: 517.28 },
  { de: 1923, ate: 1923, coef: 316.55 },
  { de: 1924, ate: 1924, coef: 266.49 },
  { de: 1925, ate: 1936, coef: 229.67 },
  { de: 1937, ate: 1939, coef: 223.05 },
  { de: 1940, ate: 1940, coef: 187.70 },
  { de: 1941, ate: 1941, coef: 166.71 },
  { de: 1942, ate: 1942, coef: 143.93 },
  { de: 1943, ate: 1943, coef: 122.57 },
  { de: 1944, ate: 1950, coef: 104.02 },
  { de: 1951, ate: 1957, coef: 95.45 },
  { de: 1958, ate: 1963, coef: 89.75 },
  { de: 1964, ate: 1964, coef: 85.77 },
  { de: 1965, ate: 1965, coef: 82.61 },
  { de: 1966, ate: 1966, coef: 78.96 },
  { de: 1967, ate: 1969, coef: 73.83 },
  { de: 1970, ate: 1970, coef: 68.36 },
  { de: 1971, ate: 1971, coef: 65.07 },
  { de: 1972, ate: 1972, coef: 60.83 },
  { de: 1973, ate: 1973, coef: 55.30 },
  { de: 1974, ate: 1974, coef: 42.41 },
  { de: 1975, ate: 1975, coef: 36.24 },
  { de: 1976, ate: 1976, coef: 30.36 },
  { de: 1977, ate: 1977, coef: 23.26 },
  { de: 1978, ate: 1978, coef: 18.22 },
  { de: 1979, ate: 1979, coef: 14.38 },
  { de: 1980, ate: 1980, coef: 12.96 },
  { de: 1981, ate: 1981, coef: 10.60 },
  { de: 1982, ate: 1982, coef: 8.80 },
  { de: 1983, ate: 1983, coef: 7.04 },
  { de: 1984, ate: 1984, coef: 5.47 },
  { de: 1985, ate: 1985, coef: 4.58 },
  { de: 1986, ate: 1986, coef: 4.13 },
  { de: 1987, ate: 1987, coef: 3.79 },
  { de: 1988, ate: 1988, coef: 3.40 },
  { de: 1989, ate: 1989, coef: 3.07 },
  { de: 1990, ate: 1990, coef: 2.75 },
  { de: 1991, ate: 1991, coef: 2.43 },
  { de: 1992, ate: 1992, coef: 2.23 },
  { de: 1993, ate: 1993, coef: 2.05 },
  { de: 1994, ate: 1994, coef: 1.96 },
  { de: 1995, ate: 1995, coef: 1.88 },
  { de: 1996, ate: 1996, coef: 1.84 },
  { de: 1997, ate: 1997, coef: 1.81 },
  { de: 1998, ate: 1998, coef: 1.76 },
  { de: 1999, ate: 1999, coef: 1.74 },
  { de: 2000, ate: 2000, coef: 1.71 },
  { de: 2001, ate: 2001, coef: 1.58 },
  { de: 2002, ate: 2002, coef: 1.52 },
  { de: 2003, ate: 2003, coef: 1.48 },
  { de: 2004, ate: 2004, coef: 1.46 },
  { de: 2005, ate: 2005, coef: 1.43 },
  { de: 2006, ate: 2006, coef: 1.37 },
  { de: 2007, ate: 2007, coef: 1.35 },
  { de: 2008, ate: 2008, coef: 1.31 },
  { de: 2009, ate: 2009, coef: 1.33 },
  { de: 2010, ate: 2010, coef: 1.31 },
  { de: 2011, ate: 2011, coef: 1.27 },
  { de: 2012, ate: 2015, coef: 1.23 },
  { de: 2016, ate: 2016, coef: 1.22 },
  { de: 2017, ate: 2017, coef: 1.21 },
  { de: 2018, ate: 2020, coef: 1.20 },
  { de: 2021, ate: 2021, coef: 1.19 },
  { de: 2022, ate: 2022, coef: 1.08 },
  { de: 2023, ate: 2023, coef: 1.04 },
  { de: 2024, ate: 2024, coef: 1.02 },
  { de: 2025, ate: 2025, coef: 1.00 },
];

/** @param {number} ano @returns {number|null} */
/* O coeficiente da portaria para um ano de aquisição.
   Recebe: ano — o ano da aquisição (número inteiro).
   Devolve: o coeficiente; null quando o quadro não tem o ano (2026 ou
   depois: uma casa comprada no ano da venda nunca passa dos 24 meses). */
export function coeficienteDoAno(ano) {
  const l = COEFICIENTES.find((x) => (x.de == null || ano >= x.de) && ano <= x.ate);
  return l ? l.coef : null;
}
