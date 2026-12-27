// Leva 8.3.1: compra importada vira recorrente e aparece nas próximas faturas
const test = require('node:test'), assert = require('node:assert');
const E = require('../docs/engine.js');
const m0 = E.mesDe(E.hojeISO()), m1 = E.mesAdd(m0, 1), m2 = E.mesAdd(m0, 2), m3 = E.mesAdd(m0, 3);
const base = () => ({ cartoes: [{ id: 'c1', nome: 'Visa', dia_fechamento: 1, dia_vencimento: 10 }],
  compras: [{ id: 'k1', cartao_id: 'c1', data: m0 + '-05', descricao: 'NETFLIX.COM', valor: 55.9, parcelas: 1, tipo: 'compra', categoria_id: 'cat-assinaturas' }], recorrentes: [] });
test('recorrenteDaCompra monta a recorrente', () => {
  const r = E.recorrenteDaCompra(base().compras[0]);
  assert.equal(r.nome, 'Netflix.com'); assert.equal(r.valor, 55.9); assert.equal(r.dia, 5); assert.equal(r.mes_inicio, m0); assert.equal(r.cartao_id, 'c1'); assert.equal(r.cobranca, 'cartao');
});
test('aparece prevista nas faturas seguintes, sem duplicar a que já veio', () => {
  const db = base(); db.recorrentes.push(Object.assign({ id: 'r1' }, E.recorrenteDaCompra(db.compras[0]))); db.compras[0].recorrente_id = 'r1';
  const f1 = E.fatura(db, 'c1', m1); assert.equal(f1.itens.length, 1); assert.equal(f1.previsto, 0);
  const f2 = E.fatura(db, 'c1', m2); assert.equal(f2.itens.length, 1); assert.ok(f2.itens[0].prevista); assert.equal(f2.total, 55.9); assert.equal(f2.itens[0].data, m1 + '-05');
  assert.equal(E.fatura(db, 'c1', m3).previsto, 55.9);
  // quando a fatura do mês seguinte for importada, a prevista some
  db.compras.push({ id: 'k2', cartao_id: 'c1', data: m1 + '-05', descricao: 'NETFLIX.COM', valor: 55.9, parcelas: 1, tipo: 'compra' });
  const f2b = E.fatura(db, 'c1', m2); assert.equal(f2b.itens.length, 1); assert.ok(!f2b.itens[0].prevista);
  // no Mês não conta duas vezes (fatura + recorrentes previstas)
  const v = E.visaoMes(db, m3); assert.equal(v.comprometido.totalRecorrentes, 0); assert.ok(v.comprometido.faturas.some(f => f.previsto === 55.9));
  // cancelada: some
  db.recorrentes[0].cancelada_em = m1 + '-20'; assert.equal(E.fatura(db, 'c1', m3).previsto, 0);
});
