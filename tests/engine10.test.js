// Leva 8: freio de gastos
const test = require('node:test'), assert = require('node:assert');
const E = require('../docs/engine.js');
test('freioMes: soma subcategorias na principal e marca perto/estourou', () => {
  const db = { categorias: [{ id: 'cat-merc', nome: 'Mercado', teto: 800 }, { id: 'sub-pad', nome: 'Padaria', pai_id: 'cat-merc' }, { id: 'cat-lazer', nome: 'Lazer', teto: 200 }, { id: 'cat-x', nome: 'Sem teto' }],
    cartoes: [], compras: [], faturas: [], despesas: [
      { id: 'd1', data: '2027-01-05', valor: 600, categoria_id: 'cat-merc' }, { id: 'd2', data: '2027-01-06', valor: 50, categoria_id: 'sub-pad' },
      { id: 'd3', data: '2027-01-07', valor: 250, categoria_id: 'cat-lazer' }, { id: 'd4', data: '2027-01-07', valor: 999, categoria_id: 'cat-x' }] };
  const f = E.freioMes(db, '2027-01');
  assert.deepEqual(f.map(x => [x.cat.id, x.gasto, x.resta, x.nivel]), [['cat-lazer', 250, -50, 'estourou'], ['cat-merc', 650, 150, 'perto']]);
  const c = E.freioDaCompra(db, 'sub-pad', '2027-01', 300, 3);
  assert.equal(c.cat.id, 'cat-merc'); assert.equal(c.meses.length, 3);
  assert.deepEqual(c.meses.map(m => [m.mes, m.gasto, m.nivel]), [['2027-01', 750, 'perto'], ['2027-02', 100, 'ok'], ['2027-03', 100, 'ok']]);
  assert.equal(E.freioDaCompra(db, 'cat-merc', '2027-01', 200, 1).estoura, 1);
  assert.equal(E.freioDaCompra(db, 'cat-x', '2027-01', 200, 1), null);
});
