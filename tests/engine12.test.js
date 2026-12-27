// Leva 8.3: resumo semanal
const test = require('node:test'), assert = require('node:assert');
const E = require('../docs/engine.js');
test('resumoSemanal: últimos 7 dias (até ontem), maiores saídas, freio', () => {
  const db = { cartoes: [{ id: 'c1', nome: 'Visa', dia_fechamento: 1, dia_vencimento: 10 }], contas: [{ id: 'cc', banco: 'Banco' }], faturas: [], pessoas: [{ id: 'p', nome: 'Ana' }],
    categorias: [{ id: 'cat-merc', nome: 'Mercado', teto: 500 }],
    compras: [{ id: 'k1', data: '2027-01-08', descricao: 'MERCADO X', fantasia: 'Mercado X', valor: 300, parcelas: 1, cartao_id: 'c1' },
      { id: 'k2', data: '2027-01-09', descricao: 'LOJA', valor: 1000, parcelas: 10, cartao_id: 'c1', pessoa_id: 'p', pessoa_valor: 400 },
      { id: 'k3', data: '2027-01-11', descricao: 'HOJE NAO', valor: 50, parcelas: 1, cartao_id: 'c1' },
      { id: 'k4', data: '2027-01-03', descricao: 'ANTES', valor: 70, parcelas: 1, cartao_id: 'c1' }],
    despesas: [{ id: 'd1', data: '2027-01-10', descricao: 'Padaria', valor: 25, categoria_id: 'cat-merc', conta_id: 'cc' }],
    movimentos: [{ id: 'm1', data: '2027-01-05', descricao: 'SALARIO', valor: 5000, tipo: 'salario', conta_id: 'cc' }],
    receitas: [], pessoa_lanc: [{ id: 'l', pessoa_id: 'p', data: '2027-01-06', tipo: 'recebi', valor: 100 }] };
  const r = E.resumoSemanal(db, '2027-01-11');
  assert.equal(r.de, '2027-01-04'); assert.equal(r.ate, '2027-01-10');
  assert.equal(r.sai, 925); assert.equal(r.entra, 5100); assert.equal(r.nSai, 3);
  assert.deepEqual(r.maiores.map(x => x.valor), [600, 300, 25]);
  assert.match(r.corpo, /Loja|LOJA/); assert.match(r.corpo, /10x/); assert.match(r.corpo, /Mercado: R\$/);
  assert.match(r.assunto, /04\/01 a 10\/01/);
});
