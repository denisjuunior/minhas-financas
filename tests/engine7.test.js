// Motor — Leva 5: extratos de conta (Santander app e consolidado), trava do início do controle e efeitos no mês.
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../docs/engine.js');
const I = require('../docs/importar.js');

// monta páginas no formato do pdf.js: itens com x, y (de cima para baixo) e texto
function pg(linhas) { const itens = []; linhas.forEach(([y, cols]) => cols.forEach(([x, s]) => itens.push({ x, y, w: s.length * 2.5, s }))); return { itens }; }

const app = [pg([
  [40, [[40, 'EXTRATO DE CONTA']]], [60, [[40, 'Agência: 0434 | Conta: 01.039542.5']]], [70, [[40, 'Período: 27/11/2026 a 26/12/2026']]],
  [90, [[48, 'Saldo inicial'], [177, 'Entradas'], [306, 'Saídas'], [434, 'Saldo final']]],
  [100, [[48, '-R$ 100,00'], [177, 'R$ 700,00'], [306, 'R$ 450,00'], [434, 'R$ 150,00']]],
  [120, [[40, 'DETALHE DOS MOVIMENTOS']]],
  [140, [[44, 'Quarta, 02 de dezembro de 2026']]],
  [155, [[112, 'Pagamento cartao credito bce']]], [165, [[40, '02/12/2026'], [416, '-R$ 300,00'], [505, 'R$ 150,00']]], [175, [[112, '02/12 14:06 cartao visa']]],
  [190, [[112, 'Pix enviado']]], [200, [[40, '02/12/2026'], [416, '-R$ 50,00'], [505, 'R$ 450,00']]], [210, [[112, 'Farmacia sao joao']]],
  [230, [[44, 'Terça, 01 de dezembro de 2026']]],
  [245, [[112, 'Pix recebido']]], [255, [[40, '01/12/2026'], [420, 'R$ 500,00'], [505, 'R$ 500,00']]], [265, [[112, 'Bruna carolina nobre']]],
  [285, [[44, 'Segunda, 30 de novembro de 2026']]],
  [300, [[40, '30/11/2026'], [112, 'Dep dinheiro atm'], [420, 'R$ 200,00'], [505, 'R$ 0,00']]],
  [315, [[112, 'Pix enviado']]], [325, [[40, '30/11/2026'], [416, '-R$ 100,00'], [505, '-R$ 200,00']]], [335, [[112, 'Denilson vargas lima juni']]]
])];

test('extrato do app Santander: lê, confere saldos e aplica a trava de 01/12', () => {
  const r = I.lerExtrato(app, '2026-12-01');
  assert.equal(r.modelo, 'app'); assert.equal(r.saldoInicial, -100); assert.equal(r.saldoFinal, 150);
  assert.equal(r.itens.length, 5); assert.ok(r.confere);
  assert.deepEqual(r.itens.map(i => i.data), ['2026-11-30', '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-02']);
  assert.deepEqual(r.itens.map(i => i.antes), [true, true, false, false, false]);
  const pix = r.itens[2]; assert.equal(pix.descricao, 'PIX RECEBIDO'); assert.equal(pix.detalhe, 'Bruna carolina nobre'); assert.equal(pix.valor, 500);
  assert.equal(r.itens[0].descricao, 'PIX ENVIADO'); assert.equal(r.itens[1].descricao, 'DEP DINHEIRO ATM');
  assert.equal(I.lerExtrato(app, '').itens.filter(i => i.antes).length, 0);
});

const cons = [pg([
  [27, [[421, 'EXTRATO CONSOLIDADO INTELIGENTE']]], [36, [[502, 'novembro/2026']]],
  [80, [[34, 'Conta Corrente']]], [90, [[34, '0434'], [133, '01.039542-5']]],
  [532, [[34, 'Movimentação']]], [554, [[34, 'Data'], [65, 'Descrição'], [409, 'Movimento (R$)'], [508, 'Saldo (R$)']]],
  [565, [[65, 'SALDO EM 31/10'], [519, '598,11']]],
  [574, [[34, '03/11'], [65, 'PIX RECEBIDO'], [319, '-'], [433, '506,00']]], [584, [[65, 'ELITE COQUETELARIA LTDA']]],
  [603, [[65, 'PAGAMENTO CARTAO CREDITO BCE'], [309, '203050'], [428, '3.240,60-'], [513, '2.136,49-']]], [612, [[65, '03/11 20:30 CARTAO VISA']]],
  [658, [[34, '04/11'], [65, 'PIX ENVIADO'], [319, '-'], [433, '588,00-'], [513, '2.724,49-']]], [667, [[65, 'Denilson Vargas Lima Juni']]],
  [470, [[65, 'x']]]
]), pg([
  [66, [[34, 'Data'], [65, 'Descrição'], [409, 'Movimento (R$)'], [508, 'Saldo (R$)']]],
  [76, [[34, '30/11'], [65, 'PIX RECEBIDO'], [319, '-'], [428, '2.000,00'], [518, '724,49-']]], [85, [[65, 'DENILSON VARGAS LIMA JUNI']]],
  [96, [[65, 'SALDO EM 30/11'], [519, '724,49-']]],
  [120, [[34, 'Saldos por Período']]], [130, [[34, '03'], [88, '1.994,52-']]]
])];

test('extrato consolidado Santander: débito com "-" no fim, data só no 1º do dia, detalhe embaixo', () => {
  cons[0].itens = cons[0].itens.filter(i => i.s !== 'x');
  const r = I.lerExtrato(cons, '2026-12-01');
  assert.equal(r.modelo, 'consolidado'); assert.equal(r.agencia, '0434'); assert.equal(r.conta, '01.039542-5');
  assert.equal(r.saldoInicial, 598.11); assert.equal(r.saldoFinal, -724.49); assert.equal(r.de, '2026-10-31'); assert.equal(r.ate, '2026-11-30');
  assert.equal(r.itens.length, 4); assert.ok(r.confere, 'dif ' + r.diferenca);
  assert.equal(r.itens[1].data, '2026-11-03'); assert.equal(r.itens[1].valor, -3240.6); assert.equal(r.itens[1].detalhe, '03/11 20:30 CARTAO VISA');
  assert.ok(r.itens.every(i => i.antes), 'novembro fica todo de fora com a trava de 01/12');
});

test('PDF que não é extrato: avisa', () => {
  assert.ok(I.lerExtrato([pg([[10, [[10, 'FATURA DO CARTAO']]]])]).erro);
});

const db0 = () => ({
  config: [{ id: 'data_base', valor: '2026-12' }],
  cartoes: [{ id: 'c1', nome: 'Visa', dia_fechamento: 20, dia_vencimento: 2 }],
  compras: [{ id: 'k1', cartao_id: 'c1', data: '2026-11-10', descricao: 'LOJA', valor: 300, parcelas: 1 }],
  pessoas: [{ id: 'p1', nome: 'Bruna Carolina Nobre' }], contas: [{ id: 'cc', banco: 'Santander', numero: '01.039542-5', saldo: 0 }],
  regras: [], movimentos: [], pessoa_lanc: [], categorias: []
});

test('sugestões do extrato: fatura pelo valor, pessoa pelo nome, transferência para mim, tarifas', () => {
  const db = db0(), r = I.lerExtrato(app, '2026-12-01');
  const s = r.itens.map(it => E.sugerirMov(db, it, 'Denilson Vargas Lima'));
  assert.equal(s[0].tipo, 'transferencia');
  assert.equal(s[2].tipo, 'pessoa'); assert.equal(s[2].pessoa_id, 'p1');
  assert.equal(s[4].tipo, 'fatura'); assert.equal(s[4].cartao_id, 'c1'); assert.equal(s[4].fatura_mes, '2026-12');
  assert.equal(s[3].tipo, 'gasto');
  assert.equal(E.sugerirMov(db, { descricao: 'IOF IMPOSTO OPERACOES FINANCEIRAS', detalhe: '', valor: -2.79 }).categoria_id, 'cat-tarifas');
  assert.equal(E.sugerirMov(db, { descricao: 'TED RECEBIDA', detalhe: 'PREFEITURA MUNICIPAL DE S', valor: 100 }).tipo, 'salario');
  db.regras.push({ id: 'r1', loja: E.chaveLoja('Farmacia sao joao'), mov_tipo: 'gasto', categoria_id: 'cat-saude', fantasia: 'Drogaria' });
  const a = E.sugerirMov(db, r.itens[3]); assert.equal(a.fonte, 'aprendido'); assert.equal(a.categoria_id, 'cat-saude'); assert.equal(a.fantasia, 'Drogaria');
});

test('importação do extrato: só a partir da trava, sem repetir, e conta no mês', () => {
  const db = db0(), r = I.lerExtrato(app, '2026-12-01');
  const esc = r.itens.map(it => E.sugerirMov(db, it, 'Denilson Vargas Lima'));
  esc[3].categoria_id = 'cat-saude'; esc[3].ir_tipo = 'saude';
  const m = E.movimentosDaImportacao(db, 'cc', r, esc);
  assert.equal(m.antes, 2); assert.equal(m.novos.length, 3);
  assert.deepEqual(m.novos.map(x => x.tipo), ['pessoa', 'gasto', 'fatura']);
  assert.equal(m.novos[1].valor, -50); assert.equal(m.novos[1].ir_tipo, 'saude');
  db.movimentos = m.novos.map((x, i) => Object.assign({}, x, { id: 'm' + i }));
  const m2 = E.movimentosDaImportacao(db, 'cc', r, esc);
  assert.equal(m2.novos.length, 0); assert.equal(m2.repetidos.length, 3);
  // no mês: só o gasto entra (pessoa e fatura não contam de novo)
  assert.equal(E.gastosContasMes(db, '2026-12').total, 50);
  assert.equal(E.gastosPorCategoria(db, '2026-12')['cat-saude'], 50);
  assert.equal(E.itensCategoria(db, '2026-12', 'cat-saude').length, 1);
  assert.equal(E.buscar(db, { texto: 'farmacia' }).itens.length, 1);
  const ir = E.relatorioIR(db, '2026'); assert.ok(JSON.stringify(ir).includes('FARMACIA') || JSON.stringify(ir).includes('Farmacia'), 'gasto com IR aparece no relatório');
});

test('dois lançamentos iguais no mesmo dia viram dois movimentos', () => {
  const r = { itens: [{ data: '2026-12-05', descricao: 'PIX ENVIADO', detalhe: 'X', valor: -10 }, { data: '2026-12-05', descricao: 'PIX ENVIADO', detalhe: 'X', valor: -10 }] };
  const m = E.movimentosDaImportacao({ movimentos: [] }, 'cc', r, []);
  assert.equal(m.novos.length, 2); assert.notEqual(m.novos[0].chave, m.novos[1].chave);
});
