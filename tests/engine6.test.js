// Motor — Leva 4: importação de faturas, categorias e "o que me devem".
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../docs/engine.js');
const I = require('../docs/importar.js');

const cartao = { id: 'c1', nome: 'Visa', dia_fechamento: 27, dia_vencimento: 10 };
const leitura = { mes: '2026-12', itens: [
  { data: '2026-04-22', descricao: 'MP *ELITE', valor: 506, n: 7, de: 10, tipo: 'compra', final: '7709' },
  { data: '2026-11-20', descricao: 'CINEPOLIS', valor: 41, n: 1, de: 1, tipo: 'compra' },
  { data: '2026-11-20', descricao: 'CINEPOLIS', valor: 41, n: 1, de: 1, tipo: 'compra' },
  { data: '2026-10-19', descricao: 'SHOPEE *FENG', valor: -20.02, n: 1, de: 1, tipo: 'credito' },
  { data: '2026-10-22', descricao: 'Encargos · PULLMAN', valor: 10.9, n: 1, de: 1, tipo: 'encargo' },
  { data: '2026-11-28', descricao: 'OPENAI *CHATGPT', valor: 41.39, n: 1, de: 1, tipo: 'compra', moeda: 'USD', valor_moeda: 39.99, cotacao: 1.035 }
] };

test('importação: parcela 7/10 vira compra das parcelas 7 a 10, a partir da fatura de dez/2026', () => {
  const r = E.compraDaImportacao({ compras: [] }, 'c1', leitura, [{ categoria_id: 'cat-maquininha', pessoa_id: 'p1' }]);
  assert.equal(r.novas.length, 6);
  const k = r.novas[0];
  assert.equal(k.valor, 2024); assert.equal(k.parcelas, 4); assert.equal(k.parcela_ini, 7); assert.equal(k.parcela_total, 10);
  assert.equal(k.fatura_mes, '2026-12'); assert.equal(k.pessoa_valor, 2024); assert.equal(k.final, '7709');
  const db = { cartoes: [cartao], compras: r.novas.map(x => Object.assign({ cartao_id: 'c1' }, x)) };
  const dez = E.fatura(db, 'c1', '2026-12', '2026-12-01'), mar = E.fatura(db, 'c1', '2027-03', '2026-12-01');
  assert.equal(dez.total, E.r2(506 + 41 + 41 - 20.02 + 10.9 + 41.39));
  const p = dez.itens.find(i => i.descricao === 'MP *ELITE');
  assert.equal(p.n, 7); assert.equal(p.total, 10);
  assert.equal(mar.itens.find(i => i.descricao === 'MP *ELITE').n, 10);
  assert.equal(E.fatura(db, 'c1', '2027-04', '2026-12-01').itens.length, 0);
});

test('importação: importar de novo não duplica; na fatura seguinte a parcela 8/10 já está prevista', () => {
  const a = E.compraDaImportacao({ compras: [] }, 'c1', leitura);
  const db = { compras: a.novas };
  const b = E.compraDaImportacao(db, 'c1', leitura);
  assert.equal(b.novas.length, 0); assert.equal(b.repetidas.length, 6);   // as duas CINEPOLIS iguais contam separado
  const jan = { mes: '2027-01', itens: [Object.assign({}, leitura.itens[0], { n: 8 }), { data: '2026-12-15', descricao: 'NOVA', valor: 10, n: 1, de: 1, tipo: 'compra' }] };
  const c = E.compraDaImportacao(db, 'c1', jan);
  assert.equal(c.repetidas.length, 1); assert.equal(c.novas.length, 1); assert.equal(c.novas[0].descricao, 'NOVA');
});

test('importação: ignorar linha e parte de outra pessoa em %', () => {
  const r = E.compraDaImportacao({ compras: [] }, 'c1', leitura, [{ ignorar: true }, { pessoa_id: 'p2', pessoa_pct: 50 }]);
  assert.equal(r.novas.length, 5);
  assert.equal(r.novas[0].pessoa_valor, 20.5);
});

test('o que me devem: parte da pessoa vence com a fatura; emprestei e recebi entram no saldo', () => {
  const r = E.compraDaImportacao({ compras: [] }, 'c1', leitura, [{ pessoa_id: 'p1' }, { pessoa_id: 'p1', pessoa_pct: 50 }]);
  const db = { cartoes: [cartao], pessoas: [{ id: 'p1', nome: 'Mãe' }, { id: 'p2', nome: 'Ana' }], compras: r.novas,
    pessoa_lanc: [{ id: 'l1', pessoa_id: 'p1', data: '2026-12-11', tipo: 'recebi', valor: 300 }, { id: 'l2', pessoa_id: 'p1', data: '2026-12-05', tipo: 'emprestei', valor: 100 }] };
  const d = E.devedores(db, '2026-12-12'), m = d.find(x => x.pessoa.id === 'p1');
  assert.equal(m.vencido, E.r2(506 + 20.5 + 100));   // parcela 7 (venceu 10/12) + metade do cinema + empréstimo
  assert.equal(m.aVencer, 1518);                     // parcelas 8, 9 e 10
  assert.equal(m.recebido, 300);
  assert.equal(m.saldo, E.r2(626.5 - 300));
  assert.equal(m.total, E.r2(626.5 + 1518 - 300));
  assert.equal(d.find(x => x.pessoa.id === 'p2').total, 0);
  assert.equal(E.gastosPorCategoria(db, '2026-12')[''], E.r2(41 + 20.5 - 20.02 + 10.9 + 41.39));   // a parcela da mãe e metade do cinema não são gasto seu
});

test('categorias: sugestão por dica, por tipo e aprendida com a correção', () => {
  assert.equal(E.sugerir({}, 'AUTO POSTO CHINAO').categoria_id, 'cat-combustivel');
  assert.equal(E.sugerir({}, 'MP*ELITE').categoria_id, 'cat-maquininha');
  assert.equal(E.sugerir({}, 'PAO DE ACUCAR 2383 BAD').categoria_id, 'cat-mercado');
  assert.equal(E.sugerir({}, 'Encargos · X', 'encargo').categoria_id, 'cat-tarifas');
  assert.equal(E.sugerir({}, 'L G LUCIANO').categoria_id, '');
  const db = { regras: [{ id: 'r', loja: E.chaveLoja('L G LUCIANO 22'), categoria_id: 'cat-beleza', pessoa_id: '' }] };
  assert.equal(E.sugerir(db, 'L G LUCIANO').categoria_id, 'cat-beleza');
  assert.equal(E.chaveLoja('MP*CHIQUINHOSORV'), 'CHIQUINHOSORV');
  assert.equal(E.categorias({}).length, 28); assert.equal(E.sugerir({}, 'SUA ROTINA VA', 'credito').categoria_id, 'cat-cashback'); assert.equal(E.sugerir({}, 'ANUIDADE DIFERENCIADA', 'anuidade').categoria_id, 'cat-anuidades'); assert.equal(E.sugerir({}, 'CASHBACK ANUIDADE GASTOS TIT', 'credito').categoria_id, 'cat-anuidades'); assert.equal(E.sugerir({}, '0 BLUEFIT ANDALO').categoria_id, 'cat-academia'); assert.equal(E.sugerir({}, 'CLINICA SAO LUCAS').categoria_id, 'cat-saude'); assert.equal(E.sugerir({}, 'LIVELO S.A.*CLUBE LI').categoria_id, 'cat-clubes'); assert.equal(E.sugerir({}, 'AZUL FIDELIDADE CLUBE').categoria_id, 'cat-clubes'); assert.equal(E.sugerir({}, 'CAIXA LOTERIAS S A').categoria_id, 'cat-apostas');
});

/* ---- leitor de PDF com páginas sintéticas (as faturas reais ficam só no computador) ---- */
const pg = (linhas) => ({ itens: linhas.flatMap(([y, ...its]) => its.map(([x, s]) => ({ x, y, w: s.length * 2.5, s }))) });

test('leitor: Bradesco — parcela colada no nome, estorno com "-", encargos do parcelado, vários cartões', () => {
  const r = I.ler([pg([
    [124, [50, 'Total de fatura'], [177, 'Vencimento']], [150, [63, 'R$ 708,00'], [181, '10/12/2026']], [200, [54, 'Banco Bradesco S/A']],
    [128, [45, '10/11'], [74, 'PAG BOLETO BANCARIO'], [320, '4.061,25 -']],
    [146, [45, 'FULANO'], [210, 'Cartão'], [232, '4066 XXXX XXXX 7709']],
    [155, [45, '22/04'], [67, 'MP *ELITE'], [111, '07/10'], [205, 'MIRASSOL'], [325, '506,00'], [364, 'Compras'], [401, 'R$ 20.000,00']],
    [178, [45, '22/10'], [67, 'PULLMAN'], [114, '02/05'], [329, '86,48']],
    [188, [48, 'Encargos sobre parcelado'], [176, '02/05'], [330, '10,90']],
    [212, [48, '02/05']],
    [265, [45, 'FULANO'], [210, 'Cartão'], [232, '4066 XXXX XXXX 9517']],
    [282, [45, '04/04'], [67, 'DL *Jean Paul Gaulti08/10'], [205, 'Rio de Janei'], [328, '116,90']],
    [324, [45, '19/10'], [67, 'SHOPEE *FENG'], [205, 'Sao Paulo'], [328, '12,28'], [347, '-']],
    [470, [45, 'Total da fatura em real'], [317, '708,00']]
  ])]);
  assert.equal(r.banco, 'bradesco'); assert.equal(r.vencimento, '2026-12-10'); assert.equal(r.total, 708);
  assert.equal(r.confere, true, JSON.stringify(r));
  assert.deepEqual(r.finais, ['7709', '9517']);
  assert.deepEqual(r.itens.map(i => [i.descricao, i.n, i.de, i.valor, i.tipo, i.final]), [
    ['MP *ELITE', 7, 10, 506, 'compra', '7709'], ['PULLMAN', 2, 5, 86.48, 'compra', '7709'], ['ENCARGOS · PULLMAN', 1, 1, 10.9, 'encargo', '7709'],
    ['DL *JEAN PAUL GAULTI', 8, 10, 116.9, 'compra', '9517'], ['SHOPEE *FENG', 1, 1, -12.28, 'credito', '9517']]);
  assert.equal(r.itens[0].data, '2026-04-22');
});

test('leitor: Caixa — valores com D/C, "11 DE 12", ano da compra pela parcela', () => {
  const r = I.ler([pg([
    [10, [448, 'Central de Atendimento Cartões Caixa']], [48, [477, 'VENCIMENTO']], [66, [487, '28/12/2026']], [94, [340, 'VALOR TOTAL DESTA FATURA']], [115, [402, 'R$ 367,87']],
    [174, [307, '24/11'], [331, 'OBRIGADO PELO PAGAMENTO'], [546, '2.664,83C']],
    [209, [307, '18/12'], [331, 'CASHBACK ANUIDADE GASTOS TIT'], [552, '34,50C']],
    [250, [305, 'FULANO (Cartão 0214)']],
    [278, [305, 'ANUIDADE DIFERENCIADA TIT 01/'], [391, '12'], [551, '69,00D']],
    [368, [315, '20/01'], [331, 'MP ELITE'], [374, '11 DE 12'], [428, 'OSASCO'], [550, '333,37D']],
    [524, [307, 'Total final (cartão 0214)'], [544, '402,37D']]
  ])]);
  assert.equal(r.banco, 'caixa'); assert.equal(r.total, 367.87); assert.equal(r.confere, true, JSON.stringify(r));
  const e = r.itens.find(i => /ELITE/.test(i.descricao));
  assert.deepEqual([e.n, e.de, e.data], [11, 12, '2026-01-20']);
  assert.equal(r.itens.find(i => i.tipo === 'anuidade').valor, 69);
  assert.equal(r.itens[0].final, '0214');   // crédito antes do primeiro cartão fica no titular
});

test('leitor: Santander — saldo não pago e juros do rotativo entram (fatura confere)', () => {
  const r = I.ler([pg([
    [100, [14, 'BANCO SANTANDER (BRASIL) S.A.']], [120, [300, 'Total a Pagar'], [380, 'Vencimento']], [140, [300, 'R$ 1.463,58'], [380, '02/12/2026']],
    [132, [19, '1'], [31, 'Pagamento Total'], [227, 'R$1.463,58']],
    [307, [9, 'MARIA - 5155 XXXX XXXX 7177']],
    [352, [33, '03/11 PAGAMENTO DE FATURA'], [201, '-1.764,14'], [326, 'Saldo Anterior'], [495, '2.864,14']],
    [365, [326, '(+) Juros de Crédito Rotativo'], [498, '183,58']],
    [374, [326, '(+) IOF'], [507, '2,70']],
    [410, [326, '(-) Total de pagamentos'], [496, '1.764,14']],
    [482, [17, '3'], [33, '06/04 MP *ELITE'], [168, '08/08'], [208, '177,30']]
  ])]);
  assert.equal(r.banco, 'santander'); assert.equal(r.confere, true, JSON.stringify(r));
  assert.deepEqual(r.itens.map(i => [i.tipo, i.valor]), [['saldo', 1100], ['encargo', 183.58], ['encargo', 2.7], ['compra', 177.3]]);
});

test('leitor: Mercado Pago — "Parcela 2 de 2", reembolso é crédito, compra em dólar', () => {
  const r = I.ler([pg([
    [60, [42, 'Mercado Pago']], [66, [432, 'Vencimento: 04/12/2026']], [633, [335, 'Total'], [488, 'R$ 237,64']],
    [237, [42, '04/11'], [94, 'Pagamento da fatura de novembro/2026'], [509, 'R$ 587,51']],
    [269, [42, '13/11'], [94, 'Reembolso MERCADOLIVRE*MERCADOLIVRE'], [517, 'R$ 3,00']],
    [319, [42, 'Cartão Visa [************5929]']],
    [400, [42, '16/10'], [94, 'MP*MP'], [397, 'Parcela 2 de 2'], [508, 'R$ 199,25']],
    [592, [42, '28/11'], [94, 'OPENAI *CHATGPT SUBSCR'], [515, 'R$ 41,39']],
    [624, [94, 'BRL 0 = USD 1 = R$ 0'], [506, 'BRL 39.99']]
  ])]);
  assert.equal(r.banco, 'mercadopago'); assert.equal(r.confere, true, JSON.stringify(r));
  assert.deepEqual(r.itens.map(i => [i.descricao, i.valor, i.n, i.de]), [['REEMBOLSO MERCADOLIVRE*MERCADOLIVRE', -3, 1, 1], ['MP*MP', 199.25, 2, 2], ['OPENAI *CHATGPT SUBSCR', 41.39, 1, 1]]);
  assert.equal(r.itens[2].moeda, 'USD'); assert.equal(r.itens[2].valor_moeda, 39.99);
});

test('leitor: banco desconhecido devolve erro claro', () => {
  assert.match(I.ler([pg([[10, [10, 'Banco Qualquer']]])]).erro, /Não reconheci o banco/);
});

test('limite único: cartões do Banco do Brasil dividem o limite; outros bancos não', () => {
  const db = { cartoes: [
      { id: 'a', nome: 'Elo Nanquim', banco: 'Banco do Brasil', limite_total: 7777, dia_fechamento: 23, dia_vencimento: 3 },
      { id: 'b', nome: 'Visa mãe', banco: 'BB', limite_total: 7777, dia_fechamento: 1, dia_vencimento: 10 },
      { id: 'c', nome: 'Itaú', banco: 'Itaú', limite_total: 11000, dia_fechamento: 1, dia_vencimento: 8 },
      { id: 'd', nome: 'BB separado', banco: 'Banco do Brasil', limite_total: 500, limite_compartilhado: false, dia_fechamento: 1, dia_vencimento: 10 }],
    compras: [{ id: 'k1', cartao_id: 'a', data: '2026-12-01', valor: 300, parcelas: 1 }, { id: 'k2', cartao_id: 'b', data: '2026-12-02', valor: 200, parcelas: 1 }, { id: 'k3', cartao_id: 'c', data: '2026-12-02', valor: 100, parcelas: 1 }] };
  const la = E.limiteCartao(db, 'a', '2026-12-05'), lb = E.limiteCartao(db, 'b', '2026-12-05');
  assert.equal(la.compartilhado, true); assert.equal(la.total, 7777); assert.equal(la.usado, 500); assert.equal(la.proprio, 300); assert.equal(la.disponivel, 7277);
  assert.equal(lb.disponivel, 7277);
  assert.equal(E.limiteCartao(db, 'c', '2026-12-05').usado, 100);
  assert.equal(E.limiteCartao(db, 'd', '2026-12-05').compartilhado, undefined);
  assert.equal(E.chaveBanco('Ourocard'), 'BANCO DO BRASIL');
});

test('cartão cancelado com parcela a vencer continua na lista até a última fatura', () => {
  const db = { cartoes: [{ id: 'i', nome: 'Itaú LATAM', cancelado_em: '2026-11-10', dia_fechamento: 1, dia_vencimento: 8 }],
    compras: [{ id: 'e', cartao_id: 'i', data: '2026-10-03', valor: 252.2, parcelas: 2, fatura_mes: '2026-12', parcela_ini: 2, parcela_total: 3 }] };
  assert.equal(E.cartoesAtivos(db, '2027-01').length, 1);
  assert.equal(E.cartoesAtivos(db, '2027-02').length, 0);
});

test('cobrança do mês: itens do mês por cartão (com parcela), resíduo do mês anterior e pagamentos', () => {
  const c2 = { id: 'c2', nome: 'Caixa', dia_fechamento: 18, dia_vencimento: 28 };
  const db = { cartoes: [cartao, c2], pessoas: [{ id: 'p1', nome: 'Mãe' }],
    compras: [
      { id: 'a', cartao_id: 'c1', data: '2026-04-22', descricao: 'MP *ELITE', valor: 2024, parcelas: 4, fatura_mes: '2026-12', parcela_ini: 7, parcela_total: 10, pessoa_id: 'p1', pessoa_valor: 2024 },
      { id: 'b', cartao_id: 'c2', data: '2026-12-05', descricao: 'FARMACIA', valor: 90, parcelas: 1, pessoa_id: 'p1', pessoa_valor: 90 },
      { id: 'c', cartao_id: 'c1', data: '2026-12-02', descricao: 'MERCADO', valor: 100, parcelas: 1, pessoa_id: 'p1', pessoa_valor: 50 }],
    pessoa_lanc: [{ id: 'l1', pessoa_id: 'p1', data: '2026-12-20', tipo: 'recebi', valor: 400 }, { id: 'l2', pessoa_id: 'p1', data: '2027-01-12', tipo: 'recebi', valor: 100 }] };
  const dez = E.cobrancaMes(db, 'p1', '2026-12', '2027-01-15');
  assert.equal(dez.anterior, 0);
  assert.equal(dez.totalMes, 596);   // ELITE 7/10 (506) + farmácia (90)
  assert.deepEqual(dez.grupos.map(g => [g.cartao.nome, g.total, g.itens.map(i => i.compra.descricao + ' ' + i.n + '/' + i.total)]), [['Visa', 506, ['MP *ELITE 7/10']], ['Caixa', 90, ['FARMACIA 1/1']]]);
  assert.equal(dez.recebidoMes, 400); assert.equal(dez.aPagar, 196);
  const jan = E.cobrancaMes(db, 'p1', '2027-01', '2027-01-15');
  assert.equal(jan.anterior, 196);                   // resíduo de dezembro
  assert.equal(jan.totalMes, 556);                   // ELITE 8/10 + metade do mercado (fatura de jan)
  assert.equal(jan.recebidoMes, 100); assert.equal(jan.aPagar, 652);
  assert.equal(jan.futuro, 1012);                    // parcelas 9 e 10
  assert.deepEqual(jan.meses, ['2026-12', '2027-01', '2027-02', '2027-03']);
});

test('data real da fatura: mudou o dia de vencimento (2 → 14), a fatura de dez continua vencendo em 02/12', () => {
  const c = { id: 'aa', nome: 'AAdvantage', dia_fechamento: 8, dia_vencimento: 14 };
  const db = { cartoes: [c], faturas: [{ id: 'aa|2026-12', cartao_id: 'aa', mes: '2026-12', vencimento: '2026-12-02', paga: false }],
    compras: [{ id: 'k', cartao_id: 'aa', data: '2026-11-20', descricao: 'X', valor: 36, parcelas: 1, fatura_mes: '2026-12' }] };
  const dez = E.fatura(db, 'aa', '2026-12', '2026-12-26');
  assert.equal(dez.vencimento, '2026-12-02'); assert.equal(dez.fechamento, '2026-11-26');
  assert.equal(E.fatura(db, 'aa', '2027-01', '2026-12-26').vencimento, '2027-01-14');
  assert.equal(dez.status, 'vencida');
});

test('leitor: guarda o pagamento da fatura anterior (para marcar como paga)', () => {
  const pg = (linhas) => ({ itens: linhas.flatMap(([y, ...its]) => its.map(([x, s]) => ({ x, y, w: s.length * 2.5, s }))) });
  const r = I.ler([pg([[60, [42, 'Mercado Pago']], [66, [432, 'Vencimento: 04/12/2026']], [633, [335, 'Total'], [488, 'R$ 10,00']],
    [237, [42, '04/11'], [94, 'Pagamento da fatura de novembro/2026'], [509, 'R$ 587,51']], [319, [42, 'Cartão Visa [************5929]']], [400, [42, '16/10'], [94, 'LOJA'], [508, 'R$ 10,00']]])]);
  assert.equal(r.pagoAnterior, 587.51); assert.equal(r.pagamentos[0].data, '2026-11-04');
});

test('pontos estimados da fatura: compras ÷ dólar × pontos por dólar; encargos e anuidade fora; compara com o creditado', () => {
  const c = { id: 'u', nome: 'Unique', dia_fechamento: 24, dia_vencimento: 1, pts_por_dolar: 2.2 };
  const db = { cartoes: [c], config: [{ id: 'cotacoes', valor: JSON.stringify({ USD: { valor: 5.5 } }) }],
    faturas: [{ id: 'u|2026-12', cartao_id: 'u', mes: '2026-12', pontos_creditados: 1000 }],
    compras: [
      { id: 'a', cartao_id: 'u', data: '2026-11-11', descricao: 'LOJA', valor: 2750, parcelas: 1, fatura_mes: '2026-12', tipo: 'compra' },
      { id: 'b', cartao_id: 'u', data: '2026-11-12', descricao: 'ESTORNO', valor: -110, parcelas: 1, fatura_mes: '2026-12', tipo: 'credito' },
      { id: 'c', cartao_id: 'u', data: '2026-11-24', descricao: 'ANUIDADE', valor: 55, parcelas: 1, fatura_mes: '2026-12', tipo: 'anuidade' },
      { id: 'd', cartao_id: 'u', data: '2026-11-24', descricao: 'IOF', valor: 2.7, parcelas: 1, fatura_mes: '2026-12', tipo: 'encargo' }] };
  const p = E.pontosFatura(db, 'u', '2026-12', '2026-12-26');
  assert.equal(p.base, 2640); assert.equal(p.estimados, 1056); assert.equal(p.creditados, 1000); assert.equal(p.diferenca, -56);
  c.cotacao_pontos = 6.2669;   // cotação do banco para os pontos
  assert.equal(E.pontosFatura(db, 'u', '2026-12', '2026-12-26').estimados, Math.floor(2640 / 6.2669 * 2.2));
  assert.equal(E.pontosFatura({ cartoes: [{ id: 'x' }], compras: [] }, 'x', '2026-12').estimados, null);
});

test('devolução parcial de compra feita para outra pessoa: o estorno marcado para ela abate da dívida', () => {
  const db = { cartoes: [cartao], pessoas: [{ id: 'p', nome: 'Ana' }],
    compras: [
      { id: 'k', cartao_id: 'c1', data: '2026-11-10', descricao: 'LOJA X', valor: 1000, parcelas: 10, tipo: 'compra', pessoa_id: 'p', pessoa_valor: 1000 },
      { id: 'e', cartao_id: 'c1', data: '2026-11-20', descricao: 'ESTORNO LOJA X', valor: -500, parcelas: 1, tipo: 'credito', pessoa_id: 'p', pessoa_valor: -500 }] };
  const d = E.devedores(db, '2026-12-31').find(x => x.pessoa.id === 'p');
  assert.equal(d.total, 500);                 // 1.000 da compra - 500 devolvidos
  const dez = E.cobrancaMes(db, 'p', '2026-12', '2026-12-31');
  assert.equal(dez.totalMes, -400);           // parcela 1/10 (100) - estorno (500): crédito de 400 para ela
  assert.equal(E.cobrancaMes(db, 'p', '2027-01', '2026-12-31').aPagar, -300);   // vai abatendo nas parcelas seguintes
  assert.equal(E.cobrancaMes(db, 'p', '2027-04', '2026-12-31').aPagar, 0);
  assert.equal(E.cobrancaMes(db, 'p', '2027-05', '2026-12-31').aPagar, 100);    // depois de usar o crédito, volta a pagar
});

test('compra dividida em categorias: presentes + vestuário; nos gastos cada parte vai para a sua categoria', () => {
  const l = { mes: '2026-12', itens: [{ data: '2026-11-21', descricao: 'LOJA', valor: 202.91, n: 1, de: 2, tipo: 'compra' }] };
  const r = E.compraDaImportacao({ compras: [] }, 'c1', l, [{ rateio: [{ categoria_id: 'cat-presentes', valor: 120 }, { categoria_id: 'cat-vestuario', valor: 80 }] }]);
  const k = r.novas[0], rt = JSON.parse(k.rateio);
  assert.equal(k.categoria_id, 'cat-presentes');
  assert.deepEqual(rt, [{ categoria_id: 'cat-presentes', valor: 240 }, { categoria_id: 'cat-vestuario', valor: 165.82 }]);   // 2 parcelas; a sobra (2,91 × 2) vai para a última
  const g = E.gastosPorCategoria({ cartoes: [cartao], compras: [Object.assign({ cartao_id: 'c1' }, k)] }, '2026-12');
  assert.equal(g['cat-presentes'], E.r2(202.91 * 240 / 405.82)); assert.equal(E.r2(g['cat-presentes'] + g['cat-vestuario']), 202.91);
  assert.equal(E.rateioValido([{ categoria_id: 'a', valor: 10 }], 10), null);
});

test('saldo não pago da fatura anterior: sem categoria e fora dos gastos; juros do rotativo em tarifas', () => {
  assert.equal(E.sugerir({}, 'SALDO NÃO PAGO DA FATURA ANTERIOR', 'saldo').categoria_id, '');
  assert.equal(E.sugerir({}, 'JUROS DO ROTATIVO', 'encargo').categoria_id, 'cat-tarifas');
  const db = { cartoes: [cartao], compras: [
    { id: 's', cartao_id: 'c1', data: '2026-12-10', descricao: 'SALDO', valor: 1100, parcelas: 1, fatura_mes: '2026-12', tipo: 'saldo', categoria_id: 'cat-tarifas' },
    { id: 'j', cartao_id: 'c1', data: '2026-12-10', descricao: 'JUROS', valor: 183.58, parcelas: 1, fatura_mes: '2026-12', tipo: 'encargo', categoria_id: 'cat-tarifas' }] };
  assert.deepEqual(E.gastosPorCategoria(db, '2026-12'), { 'cat-tarifas': 183.58 });
  assert.equal(E.fatura(db, 'c1', '2026-12').total, 1283.58);   // na fatura continua (é o que você paga)
});

test('IR: relatório do ano — cartão conta no vencimento da fatura, sem a parte de outra pessoa; pendências de CPF/CNPJ', () => {
  const db = { cartoes: [cartao], pessoas: [{ id: 'p', nome: 'Mãe' }],
    compras: [
      { id: 'a', cartao_id: 'c1', data: '2026-11-20', descricao: 'CLINICA', valor: 600, parcelas: 3, tipo: 'compra', ir_tipo: 'saude', ir_prestador: 'Clínica X', ir_doc: '11.222.333/0001-81', ir_beneficiario: 'Eu' },
      { id: 'b', cartao_id: 'c1', data: '2026-06-02', descricao: 'DENTISTA', valor: 400, parcelas: 1, tipo: 'compra', ir_tipo: 'saude', ir_prestador: 'Dr. Y', pessoa_id: 'p', pessoa_valor: 100 },
      { id: 'c', cartao_id: 'c1', data: '2026-06-02', descricao: 'FARMACIA', valor: 80, parcelas: 1, tipo: 'compra' }],
    despesas: [{ id: 'd', data: '2026-03-15', descricao: 'ESCOLA', valor: 900, ir_tipo: 'educacao', ir_prestador: 'Escola Z', ir_doc: '111.444.777-35' },
               { id: 'e', data: '2026-04-15', descricao: 'CONTADOR', valor: 250, ir_tipo: 'livro_caixa' }] };
  const r = E.relatorioIR(db, 2026);
  assert.deepEqual(r.grupos.map(g => [g.tipo, g.total, g.pendentes]), [['saude', 500, 1], ['educacao', 900, 0], ['livro_caixa', 250, 0]]);
  // CLINICA: compra de nov em 3x — só a 1ª parcela (fatura de dez/2026) é paga em 2026
  assert.equal(r.grupos[0].linhas.find(l => l.descricao === 'CLINICA').valor, 200);
  assert.equal(r.grupos[0].linhas.find(l => l.descricao === 'DENTISTA').valor, 300);   // 400 - 100 da mãe
  assert.equal(r.pendentes, 1);                                                        // dentista sem CPF/CNPJ
  assert.equal(E.relatorioIR(db, 2027).grupos[0].total, 400);                          // parcelas 2 e 3
  assert.equal(E.docOk('111.444.777-36'), '');
  assert.equal(E.gastosPorCategoria(db, '2026-03')[''], 900);                          // despesa avulsa entra nos gastos do mês
});

test('tela do mês: lançamentos de uma categoria e dicas (vencida, a receber, juros, libera)', () => {
  const db = { cartoes: [cartao], pessoas: [{ id: 'p', nome: 'Mãe' }], rubricas: [], receitas: [{ id: 'r', data: '2026-12-05', descricao: 'Honorários', valor: 1000 }],
    compras: [
      { id: 'a', cartao_id: 'c1', data: '2026-11-11', descricao: 'POSTO', valor: 300, parcelas: 1, tipo: 'compra', categoria_id: 'cat-combustivel' },
      { id: 'b', cartao_id: 'c1', data: '2026-11-12', descricao: 'LOJA', valor: 200, parcelas: 1, tipo: 'compra', rateio: JSON.stringify([{ categoria_id: 'cat-combustivel', valor: 50 }, { categoria_id: 'cat-casa', valor: 150 }]) },
      { id: 'c', cartao_id: 'c1', data: '2026-08-12', descricao: 'TV', valor: 400, parcelas: 4, tipo: 'compra', categoria_id: 'cat-casa' },
      { id: 'd', cartao_id: 'c1', data: '2026-11-12', descricao: 'MP*ELITE', valor: 900, parcelas: 1, tipo: 'compra', categoria_id: 'cat-maquininha', pessoa_id: 'p', pessoa_valor: 600 },
      { id: 'e', cartao_id: 'c1', data: '2026-11-12', descricao: 'ENCARGOS', valor: 12.5, parcelas: 1, tipo: 'encargo', categoria_id: 'cat-tarifas' }] };
  const it = E.itensCategoria(db, '2026-12', 'cat-combustivel');
  assert.deepEqual(it.map(i => [i.descricao, i.valor, i.dividida]), [['POSTO', 300, false], ['LOJA', 50, true]]);
  assert.equal(E.itensCategoria(db, '2026-12', 'cat-maquininha')[0].valor, 300);   // só a sua parte
  const d = E.dicasMes(db, '2026-12', '2026-12-20');
  const t = d.dicas.map(x => x.titulo).join(' | ');
  assert.match(t, /fatura venceu sem marcar como paga/);
  assert.match(t, /600,00 a receber de outras pessoas/);
  assert.match(t, /12,50 de juros/);
  assert.ok(d.dicas.length <= 4);
  assert.equal(d.receber, 600);
  const d2 = E.dicasMes(db, '2026-11', '2026-11-01');
  assert.match(d2.dicas.map(x => x.titulo).join(' | '), /Em dez\/2026 sobram|no azul|Maquininha|sem marcar/);
});

test('data base e saldo anterior da pessoa: entra como resíduo na cobrança do primeiro mês', () => {
  const db = { config: [{ id: 'data_base', valor: '2026-12' }], cartoes: [cartao], pessoas: [{ id: 'p', nome: 'Gracia', saldo_inicial: 250 }, { id: 'q', nome: 'Paulo', saldo_inicial: -40 }],
    compras: [{ id: 'a', cartao_id: 'c1', data: '2026-11-11', descricao: 'LOJA', valor: 160, parcelas: 1, tipo: 'compra', pessoa_id: 'p', pessoa_valor: 160 }] };
  assert.equal(E.dataBase(db), '2026-12');
  const cb = E.cobrancaMes(db, 'p', '2026-12', '2026-12-20');
  assert.equal(cb.anterior, 250); assert.equal(cb.totalMes, 160); assert.equal(cb.aPagar, 410);
  const d = E.devedores(db, '2026-12-20');
  assert.equal(d.find(x => x.pessoa.id === 'p').lancamentos[0].obs, 'Saldo anterior');
  assert.equal(d.find(x => x.pessoa.id === 'p').lancamentos[0].data, '2026-11-30');
  assert.equal(E.cobrancaMes(db, 'q', '2026-12', '2026-12-20').aPagar, -40);   // você devia 40 a ele
});

test('dívidas: maquininha que veio na fatura entra em "Eu devo" (só a sua parte), no mês de referência', () => {
  const db = { cartoes: [cartao], pessoas: [{ id: 'p', nome: 'Mãe' }], compras: [
    { id: 'a', cartao_id: 'c1', data: '2026-04-22', descricao: 'MP *ELITE', valor: 2024, parcelas: 4, fatura_mes: '2026-12', parcela_ini: 7, parcela_total: 10, tipo: 'compra', categoria_id: 'cat-maquininha' },
    { id: 'b', cartao_id: 'c1', data: '2026-11-10', descricao: 'MP*MADAME', valor: 600, parcelas: 6, tipo: 'compra', categoria_id: 'cat-maquininha', pessoa_id: 'p', pessoa_valor: 300 },
    { id: 'c', cartao_id: 'c1', data: '2026-11-10', descricao: 'LOJA', valor: 100, parcelas: 1, tipo: 'compra', categoria_id: 'cat-casa' }] };
  const d = E.dividasCartao(db, '2026-12');
  assert.deepEqual(d.map(x => [x.nome, x.noMes, x.n, x.total, x.saldo, x.quitacao]), [['MP *ELITE', 506, 7, 10, 1518, '2027-03'], ['MP*MADAME', 50, 1, 6, 250, '2027-05']]);
  assert.equal(E.dividasCartao(db, '2027-04').length, 1);   // a ELITE terminou em mar/2027
});

test('Leva 4.4: compra dividida entre várias pessoas; parcela seguinte mantém a divisão; repetida confere o valor', () => {
  const l = { mes: '2026-12', itens: [{ data: '2026-11-20', descricao: 'RESTAURANTE', valor: 300, n: 1, de: 3, tipo: 'compra' }] };
  const r = E.compraDaImportacao({ compras: [] }, 'c1', l, [{ pessoa_id: 'p', pessoa_pct: 100 / 3, extras: [{ pessoa_id: 'q', valor: 100 }], fantasia: 'Coco Bambu' }]);
  const k = r.novas[0];
  assert.equal(k.pessoa_valor, 600); assert.deepEqual(JSON.parse(k.divisao), [{ pessoa_id: 'p', valor: 300 }, { pessoa_id: 'q', valor: 300 }]);
  assert.equal(k.fantasia, 'Coco Bambu');
  const db = { cartoes: [cartao], pessoas: [{ id: 'p', nome: 'Ana' }, { id: 'q', nome: 'Bia' }], compras: [Object.assign({ cartao_id: 'c1' }, k)] };
  const d = E.devedores(db, '2027-03-31');
  assert.deepEqual(d.map(x => [x.pessoa.nome, x.total]), [['Ana', 300], ['Bia', 300]]);
  assert.equal(E.gastosPorCategoria(db, '2026-12')[''], 100);   // a minha parte de cada parcela
  // fatura de jan: a parcela 2/3 já está prevista, com a mesma divisão; confere o valor
  const jan = { mes: '2027-01', itens: [Object.assign({}, l.itens[0], { n: 2 })] };
  const rj = E.compraDaImportacao(db, 'c1', jan);
  assert.equal(rj.novas.length, 0); assert.equal(rj.repetidas[0].confere, true); assert.equal(rj.repetidas[0].noApp, 300);
  const jan2 = { mes: '2027-01', itens: [Object.assign({}, l.itens[0], { n: 2, valor: 300 })] };
  jan2.itens[0].valor = 300; assert.equal(E.compraDaImportacao(db, 'c1', jan2).repetidas[0].confere, true);
});

test('Leva 4.4: subcategorias (Transporte › Pedágio/tag), ConectCar sugerida, busca por período/texto/pessoa', () => {
  const cs = E.categorias({});
  const i = cs.findIndex(c => c.id === 'cat-transporte');
  const tag = cs.find(c => c.id === 'cat-transporte-tag'), j = cs.indexOf(tag);   // Leva 8.5: subs em ordem alfabética, logo abaixo da mãe
  assert.ok(j > i && cs.slice(i + 1, j + 1).every(c => c.sub && c.pai_id === 'cat-transporte')); assert.equal(tag.nomeCompleto, 'Transporte › Pedágio, tag e estacionamento');
  assert.equal(E.sugerir({}, 'CONECTC*DENILSONJU').categoria_id, 'cat-transporte-tag');
  assert.equal(E.sugerir({}, '99APP *99APP').categoria_id, 'cat-transporte-app');
  const db = { categorias: E.CATEGORIAS_PADRAO, cartoes: [cartao], pessoas: [{ id: 'p', nome: 'Ana' }],
    compras: [{ id: 'a', cartao_id: 'c1', data: '2026-12-05', descricao: 'CONECTC*X', valor: 50, parcelas: 1, categoria_id: 'cat-transporte-tag', fantasia: 'ConectCar' },
              { id: 'b', cartao_id: 'c1', data: '2026-11-05', descricao: 'LOJA', valor: 80, parcelas: 1, categoria_id: 'cat-casa', pessoa_id: 'p', pessoa_valor: 80 }],
    despesas: [{ id: 'd', data: '2026-12-10', descricao: 'Pedágio PIX', valor: 12, categoria_id: 'cat-transporte-tag' }] };
  assert.equal(E.buscar(db, { de: '2026-12-01', ate: '2026-12-31' }).total, 62);
  assert.equal(E.buscar(db, { categoria_id: 'cat-transporte' }).itens.length, 2);   // a mãe inclui as subcategorias
  assert.equal(E.buscar(db, { texto: 'conectcar' }).itens[0].id, 'a');               // acha pelo nome fantasia
  assert.equal(E.buscar(db, { pessoa: 'outras' }).itens[0].id, 'b');
  assert.equal(E.itensCategoria(db, '2027-01', 'cat-transporte').length, 1);
});
