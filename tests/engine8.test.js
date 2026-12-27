// Leva 5.1: extratos de Banco do Brasil, Bradesco, Mercado Pago e Wise (layouts fictícios nas mesmas posições dos reais).
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../docs/engine.js');
const I = require('../docs/importar.js');
function pg(linhas) { const itens = []; linhas.forEach(([y, cols]) => cols.forEach(([x, s]) => itens.push({ x, y, w: s.length * 2.5, s }))); return { itens }; }

test('Banco do Brasil: histórico acima, detalhe abaixo, "(+)"/"(-)", ignora saldo do dia', () => {
  const r = I.lerExtrato([pg([
    [39, [[25, 'Extrato de Conta Corrente']]], [75, [[20, 'Período: 01 a 26/12/2026'], [220, 'Agência: 111-2'], [298, 'Conta: 9999-1']]],
    [102, [[30, 'Lançamentos']]], [131, [[30, '28/07/2026'], [265, 'Saldo Anterior'], [540, '10,00 (+)']]],
    [146, [[265, 'Pix - Recebido']]], [151, [[30, '17/12/2026'], [99, '14397'], [535, '46,00 (+)']]], [157, [[265, 'FULANO DE TAL']]],
    [170, [[265, 'Pagto via Auto-Atend.BB']]], [175, [[30, '17/12/2026'], [537, '50,00 (-)']]], [181, [[265, 'TJSP - CUSTAS']]],
    [219, [[30, '17/12/2026'], [265, 'Saldo do dia'], [540, '6,00 (+)']]], [235, [[30, '28/12/2026'], [265, 'S A L D O'], [540, '6,00 (+)']]],
    [257, [[30, 'Informações Adicionais']]], [271, [[30, 'Invest. Resgate Autom.'], [535, '1,15 (+)']]]
  ])], '2026-12-01');
  assert.equal(r.banco, 'bb'); assert.equal(r.saldoInicial, 10); assert.equal(r.saldoFinal, 6); assert.ok(r.confere);
  assert.equal(r.itens.length, 2); assert.equal(r.itens[0].descricao, 'PIX - RECEBIDO'); assert.equal(r.itens[0].detalhe, 'FULANO DE TAL');
  assert.equal(r.itens[1].valor, -50); assert.equal(r.de, '2026-12-01'); assert.equal(r.ate, '2026-12-26');
});

test('Bradesco: crédito/débito por coluna, data só no 1º do dia e saldo sem sinal (descobre o negativo)', () => {
  const r = I.lerExtrato([pg([
    [65, [[200, 'Bradesco Celular']]], [87, [[200, 'Data: 26/12/2026 - 23h53']]], [129, [[46, 'Extrato de: Agência: 23 | Conta: 1111-1']]],
    [193, [[110, 'PIX RECEBIDO']]], [197, [[46, '01/12/2026'], [303, '1000001'], [399, '2.800,00'], [523, '1.189,06']]], [202, [[110, 'REM: IMOBILIARIA EXEMPLO 01/12']]],
    [223, [[110, 'PIX RECEBIDO']]], [228, [[303, '1000002'], [399, '2.800,00'], [523, '1.610,94']]], [232, [[110, 'REM: IMOBILIARIA EXEMPLO 01/12']]],
    [364, [[110, 'IOF S/ UTILIZACAO LIMITE'], [303, '4385395'], [473, '37,78'], [523, '1.573,16']]],
    [395, [[110, 'PIX ENVIADO']]], [399, [[46, '03/12/2026'], [303, '1'], [465, '2.000,00'], [523, '426,84']]], [404, [[110, 'DES: DENILSON VARGAS LIMA 03/12']]],
    [430, [[46, 'Total'], [399, '5.600,00'], [460, '2.037,78'], [523, '426,84']]]
  ])], '2026-12-01');
  assert.equal(r.banco, 'bradesco'); assert.equal(r.itens.length, 4);
  assert.equal(r.saldoInicial, -3989.06); assert.equal(r.saldoFinal, -426.84); assert.ok(r.confere);
  assert.equal(r.itens[0].detalhe, 'IMOBILIARIA EXEMPLO'); assert.equal(r.itens[1].data, '2026-12-01');
  assert.equal(r.itens[2].valor, -37.78); assert.equal(r.itens[2].descricao, 'IOF S/ UTILIZACAO LIMITE');
  assert.equal(E.sugerirMov({}, r.itens[3], 'Denilson Vargas Lima').tipo, 'transferencia');
});

test('Mercado Pago: descrição quebrada acima e abaixo da data, saldos do cabeçalho', () => {
  const r = I.lerExtrato([pg([
    [38, [[329, 'EXTRATO DE CONTA']]], [57, [[313, 'Agência:'], [344, '1'], [349, 'Conta:'], [373, '123456']]], [67, [[291, 'Periodo:'], [321, 'De 01-12-2026 al 25-12-2026']]],
    [113, [[44, 'Saldo inicial:'], [88, 'R$ 1.000,00'], [331, 'Saldo final:'], [370, 'R$ 372,98']]], [165, [[175, 'DETALHE DOS MOVIMENTOS']]],
    [220, [[41, '01-12-2026'], [89, 'Rendimentos'], [197, '1000000000001'], [306, 'R$ 0,72'], [367, 'R$ 1.000,72']]],
    [246, [[89, 'Débito por dívida']]], [252, [[41, '01-12-2026'], [197, '1000000002'], [296, 'R$ -627,74'], [370, 'R$ 372,98']]], [258, [[89, 'Empréstimos Mercado Pago']]],
    [436, [[89, 'Pix recebido FULANO']]], [443, [[41, '07-12-2026'], [197, '1938'], [290, 'R$ 2.000,00'], [364, 'R$ 2.372,98']]], [448, [[89, 'EXEMPLO']]],
    [471, [[89, 'Dinheiro reservado Cofrinho']]], [478, [[41, '07-12-2026'], [197, '1939'], [288, 'R$ -2.000,00'], [375, 'R$ 372,98']]], [483, [[89, 'da virada']]],
    [700, [[10, 'Mercado Pago Instituição de Pagamento Ltda.']]]
  ])], '2026-12-01');
  assert.equal(r.banco, 'mercadopago'); assert.ok(r.confere); assert.equal(r.itens.length, 4);
  assert.equal(r.itens[1].descricao, 'DÉBITO POR DÍVIDA EMPRÉSTIMOS MERCADO PAGO');
  assert.equal(r.itens[2].descricao, 'PIX RECEBIDO'); assert.equal(r.itens[2].detalhe, 'FULANO EXEMPLO');
  assert.equal(E.sugerirMov({}, r.itens[1]).tipo, 'emprestimo');
  assert.equal(E.sugerirMov({}, r.itens[3]).tipo, 'transferencia');
});

const wise = (moeda, linhas, saldo, dev) => [pg([
  [40, [[42, 'Wise Payments Ltd.']]], [190, [[42, 'Extrato em ' + moeda]]], [204, [[42, '1 de dezembro de 2026 [GMT-03:00] - 27 de dezembro de 2026 [GMT-03:00]']]],
  [259, [[44, 'Titular da Conta'], [303, 'Número da conta']]], [276, [[44, 'Denilson'], [303, '11223344']]],
  [378, [[44, moeda + ' em 27 de dezembro de 2026 [GMT-03:00]'], [504, saldo + ' ' + moeda]]]
].concat(dev ? [[392, [[44, 'Devoluções desde o início'], [517, dev + ' ' + moeda]]]] : [])
 .concat([[445, [[42, 'Descrição'], [391, 'Entrada'], [467, 'Saída'], [537, 'Valor']]]]).concat(linhas).concat([[700, [[44, 'Ativo'], [81, 'Empresa']]]]))];

test('Wise: extrato por moeda, mais novo primeiro, rendimento fora dos lançamentos', () => {
  const r = I.lerExtrato(wise('GBP', [
    [469, [[42, 'Pagamento para Loja'], [468, '-10,00'], [534, '56,40']]], [482, [[42, '5 de dezembro de 2026 | Transação: CARD-1']]],
    [510, [[42, 'Tarifa de serviços dos Investimentos de GBP'], [468, '-0,02'], [534, '66,40']]], [523, [[42, '2 de dezembro de 2026 | Transação: ACCRUAL-1']]]
  ], '59,13', '2,73'), '2026-12-01');
  assert.equal(r.banco, 'wise'); assert.equal(r.moeda, 'GBP'); assert.equal(r.conta, '11223344');
  assert.deepEqual(r.itens.map(i => i.data), ['2026-12-02', '2026-12-05']);
  assert.equal(r.saldoInicial, 66.42); assert.equal(r.saldoFinal, 56.4); assert.equal(r.saldoAtual, 59.13); assert.ok(r.confere);
  const vazio = I.lerExtrato(wise('EUR', [], '1,99'), '2026-12-01');
  assert.equal(vazio.itens.length, 0); assert.equal(vazio.saldoAtual, 1.99); assert.ok(vazio.confere);
});

test('gasto numa conta em libra entra no mês convertido pela cotação', () => {
  const db = { config: [{ id: 'cotacoes', valor: JSON.stringify({ GBP: { valor: 7 } }) }], movimentos: [{ id: 'm1', tipo: 'gasto', data: '2026-12-05', valor: -10, moeda: 'GBP', categoria_id: 'cat-tarifas' }] };
  assert.equal(E.gastosContasMes(db, '2026-12').total, 70);
  assert.equal(E.gastosPorCategoria(db, '2026-12')['cat-tarifas'], 70);
});

test('PDF só com imagem (Caixa): avisa que não há texto', () => {
  const r = I.lerExtrato([{ itens: [] }]);
  assert.ok(r.erro && r.imagem);
});

test('boleto que paga a fatura do cartão é reconhecido pelo valor', () => {
  const db = { cartoes: [{ id: 'c1', nome: 'Bradesco', dia_fechamento: 20, dia_vencimento: 10 }], compras: [{ id: 'k', cartao_id: 'c1', data: '2026-11-15', descricao: 'X', valor: 1500, parcelas: 1 }] };
  const s = E.sugerirMov(db, { data: '2026-12-10', descricao: 'PAGTO ELETRON COBRANCA', detalhe: 'BANCO BRADESCO S.A.', valor: -1500 });
  assert.equal(s.tipo, 'fatura'); assert.equal(s.cartao_id, 'c1');
});

test('PIX para a Porto paga a fatura do cartão Porto (mesmo valor)', () => {
  const db = { cartoes: [{ id: 'cp', nome: 'Porto', dia_fechamento: 1, dia_vencimento: 9 }], compras: [{ id: 'k', cartao_id: 'cp', data: '2026-11-20', descricao: 'SEGURO EXEMPLO PA/02', valor: 100, parcelas: 1 }] };
  const s = E.sugerirMov(db, { data: '2026-12-09', descricao: 'PIX ENVIADO', detalhe: 'Portoseg s a credito fina', valor: -100 });
  assert.equal(s.tipo, 'fatura'); assert.equal(s.cartao_id, 'cp');
});

test('fatura Porto Seguro: data "27/10/2" cortada, final pelo NR., total da fatura', () => {
  const r = I.ler([pg([
    [76, [[268, 'Nome: PORTOSEG S/A - CREDITO, FINANCIAMENTO E INVESTIMENTO']]], [109, [[402, 'CARTÃO Nº'], [482, 'VENCIMENTO']]], [119, [[406, '1234 56** **** 9999'], [496, '09/12/2026']]],
    [226, [[288, 'FULANA - NR.9999: R$ 100,00']]],
    [240, [[32, 'Saldo'], [258, '100,00'], [290, '09/11/2'], [324, 'PAGAMENTO PIX'], [526, '-150,00']]],
    [251, [[290, '27/10/2'], [324, 'SEGURO EXEMPLO'], [404, 'PA/02'], [529, '100,00']]]
  ]), pg([[52, [[32, 'Total desta fatura:'], [152, 'R$ 100,00']]]])]);
  assert.equal(r.banco, 'porto'); assert.equal(r.vencimento, '2026-12-09'); assert.ok(r.confere);
  assert.equal(r.itens.length, 1); assert.equal(r.itens[0].final, '9999'); assert.equal(r.itens[0].data, '2026-10-27');
  assert.equal(r.pagoAnterior, 150);
});
