// Leva 10.1: compra dividida em categorias → só a parte escolhida vai para o IR
const test = require('node:test'), assert = require('node:assert');
const E = require('../docs/engine.js');
test('fração do IR pela categoria escolhida', () => {
  const rateio = JSON.stringify([{ categoria_id: 'cat-saude', valor: 179.26 }, { categoria_id: 'cat-tarifas', valor: 19.99 }]);
  assert.equal(E.fracaoIR({ rateio, ir_cat: 'cat-saude' }).toFixed(4), (179.26 / 199.25).toFixed(4));
  assert.equal(E.fracaoIR({ rateio, ir_cat: '' }), 1, 'sem ir_cat = a linha toda');
  assert.equal(E.fracaoIR({ ir_cat: 'cat-saude' }), 1, 'sem divisão = a linha toda');
});
test('importação grava ir_cat (padrão: a primeira categoria) e o relatório soma só ela', () => {
  const db = { cartoes: [{ id: 'c', nome: 'MP', dia_fechamento: 1, dia_vencimento: 10 }], compras: [] };
  const leitura = { mes: '2026-12', itens: [{ data: '2026-10-16', descricao: 'MP*MP', valor: 199.25, de: 2, n: 2, tipo: 'compra' }] };
  const esc = [{ ir_tipo: 'saude', ir_prestador: 'UNIMED', rateio: [{ categoria_id: 'cat-saude', valor: 179.26 }, { categoria_id: 'cat-tarifas', valor: 19.99 }] }];
  let n = 0; const r = E.compraDaImportacao(db, 'c', leitura, esc, () => 'k' + (++n));
  assert.equal(r.novas[0].ir_cat, 'cat-saude');
  db.compras = r.novas;
  const ir = E.relatorioIR(db, '2026');
  assert.equal(ir.total, 179.26);
  const r2 = E.compraDaImportacao({ cartoes: db.cartoes, compras: [] }, 'c', leitura, [Object.assign({}, esc[0], { ir_cat: 'tudo' })], () => 'x');
  assert.equal(r2.novas[0].ir_cat, '', '"a linha toda" não guarda ir_cat');
});
