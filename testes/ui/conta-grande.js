/* Uma conta grande, para medir a app com ela (desempenho.mjs, KAN-479): cinco
   anos de 50 imóveis, 200 contratos e dez mil movimentos.
   Não é um modelo de dados do Lab: o «Usar» recebe no máximo 5000 entidades
   (worker/src/rotas/modelos.js:TETO_ENTIDADES) e um corpo de 2 MB, e os
   cenários de lá vão para o aparelho de toda a gente.

   Corre na página, com os norm* da app, e não usa nada de fora de si: o
   Playwright passa-a como função. Os valores saem do número de cada registo, e
   não do acaso, para duas corridas medirem o mesmo.
   Recebe: {imoveis, contratosPorImovel, movimentos, anos}.
   Devolve: as contagens do que pôs no db: {imoveis, contratos, movimentos}. */
function semearContaGrande({ imoveis, contratosPorImovel, movimentos, anos }) {
  const meses = anos * 12, hoje = today();
  const noMes = (atras, dia) => { const d = new Date(Date.UTC(Number(hoje.slice(0, 4)), Number(hoje.slice(5, 7)) - 1 - atras, dia)); return d.toISOString().slice(0, 10); };
  const eu = CW.user.id;
  const terras = ['Lisboa', 'Porto', 'Braga', 'Coimbra', 'Faro', 'Aveiro'];
  const gastos = [['Condomínio', 'Quota mensal', 'Quota do condomínio', 45], ['Manutenção', 'Reparações', 'Reparação da caldeira', 120],
    ['Impostos', 'IMI', 'Prestação do IMI', 180], ['Seguros', 'Multirriscos', 'Seguro multirriscos', 95], ['Serviços', 'Água', 'Conta da água', 28]];
  db.properties = []; db.tenants = []; db.contracts = []; db.transactions = [];
  for (let i = 0; i < imoveis; i++) {
    const p = normProp({ name: 'T' + (1 + i % 4) + ' ' + terras[i % 6] + ' ' + (i + 1), address: 'Rua ' + (i + 1) + ', ' + terras[i % 6], ownerIds: [eu],
      comproprietariosFora: [], tipoPredio: 'U', tipologia: 'T' + (1 + i % 4), value: 150000 + i * 1000, purchase: 120000 + i * 900, purchaseDate: noMes(meses + 12, 10), vpt: 60000 });
    db.properties.push(p);
    const duracao = meses / contratosPorImovel;
    for (let k = 0; k < contratosPorImovel; k++) {
      const t = normPerson({ name: 'Inquilino ' + (i * contratosPorImovel + k + 1), phone: '910 000 000' });
      const ultimo = k === contratosPorImovel - 1;
      db.tenants.push(t);
      db.contracts.push(normContract({ propertyId: p.id, tenantIds: [t.id], rent: 500 + i * 10, payDay: 5, active: ultimo,
        start: noMes(meses - k * duracao - 1, 1), end: ultimo ? noMes(-12, 1) : noMes(meses - (k + 1) * duracao, 0) }));
    }
  }
  // uma renda por imóvel e por mês, e o resto são gastos
  for (let n = 0; n < movimentos; n++) {
    const i = n % imoveis, p = db.properties[i], volta = Math.floor(n / imoveis), atras = volta % meses;
    if (volta < meses) {
      const k = Math.min(contratosPorImovel - 1, Math.floor((meses - 1 - atras) / (meses / contratosPorImovel)));
      const c = db.contracts[i * contratosPorImovel + k];
      db.transactions.push(normTx({ kind: 'income', label: 'Renda ' + p.name, amount: c.rent, date: noMes(atras, 5), periodo: noMes(atras, 5).slice(0, 7),
        propertyId: p.id, contractId: c.id, category: 'Rendas', sub: 'Renda mensal', recibo: true }));
    } else {
      const [category, sub, label, valor] = gastos[volta % gastos.length];
      db.transactions.push(normTx({ kind: 'expense', label, amount: valor + n % 50, date: noMes(atras, 1 + n % 14), propertyId: p.id, category, sub, paidBy: eu }));
    }
  }
  syncAllContractRecs(); syncAllLoanRecs(); syncAllPropRecs();
  return { imoveis: db.properties.length, contratos: db.contracts.length, movimentos: db.transactions.length };
}

const TAMANHO = { imoveis: 50, contratosPorImovel: 4, movimentos: 10000, anos: 5 };

module.exports = { semearContaGrande, TAMANHO };
