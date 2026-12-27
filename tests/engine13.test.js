// Leva 8.5: categorias em árvore, ordem alfabética, sem duplicidade
const test = require('node:test'), assert = require('node:assert');
const E = require('../docs/engine.js');
const db = () => ({ categorias: [
  { id: 'z', nome: 'Viagem', ordem: 1 }, { id: 'o', nome: 'Outros', ordem: 2 }, { id: 'a', nome: 'Água e luz', ordem: 9 }, { id: 'e', nome: 'educação', ordem: 3 },
  { id: 's2', nome: 'Hotel', pai_id: 'z' }, { id: 's1', nome: 'Aéreo', pai_id: 'z' },
  { id: 'm1', nome: 'Mercado' }, { id: 'm2', nome: ' mercado ', teto: 800 }, { id: 'sx', nome: 'Feira', pai_id: 'm2' }],
  compras: [{ id: 'k1', categoria_id: 'm2' }, { id: 'k2', categoria_id: 'm2' }, { id: 'k4', categoria_id: 'm2' }, { id: 'k3', categoria_id: 'm1' }], regras: [{ id: 'r', loja: 'X', categoria_id: 'm1' }] });
test('ordem alfabética em árvore, Outros por último', () => {
  const l = E.categorias(db());
  assert.deepEqual(l.map(c => c.id), ['a', 'e', 'm1', 'm2', 'sx', 'z', 's1', 's2', 'o']);
});
test('não deixa duplicar no mesmo nível (sem acento/maiúscula)', () => {
  const d = db();
  assert.equal(E.categoriaDuplicada(d, 'AGUA  e Luz', '', '').id, 'a');
  assert.equal(E.categoriaDuplicada(d, 'Água e luz', '', 'a'), null, 'editar a própria pode');
  assert.equal(E.categoriaDuplicada(d, 'hotel', 'z', '').id, 's2');
  assert.equal(E.categoriaDuplicada(d, 'Hotel', '', ''), null, 'principal "Hotel" não conflita com a sub de Viagem');
  assert.equal(E.categoriaDuplicada(d, 'viagem', 'z', '').id, 'z', 'sub com o nome da mãe');
});
test('acha duplicadas e junta na mais usada', () => {
  const d = db(), g = E.categoriasDuplicadas(d);
  assert.equal(g.length, 1); assert.equal(g[0][0].cat.id, 'm2'); assert.equal(g[0][1].cat.id, 'm1');
  const ops = E.juntarCategorias(d, 'm2', 'm1');
  assert.deepEqual(ops.map(o => o.tabela + ':' + o.registro.id), ['compras:k3', 'regras:r', 'categorias:m2', 'categorias:m1']);
  assert.equal(ops[3].registro.excluido, true);
  const ops2 = E.juntarCategorias(d, 'm1', 'm2');
  assert.ok(ops2.some(o => o.registro.id === 'sx' && o.registro.pai_id === 'm1'), 'sub muda de mãe');
  assert.ok(ops2.some(o => o.registro.id === 'm1' && o.registro.teto === 800), 'teto passa');
  assert.ok(ops.some(o => o.registro.id === 'm2' && o.registro.nome === 'Mercado'), 'fica o nome bem escrito');
});
test('categorias padrão não têm duplicadas', () => {
  const l = E.categorias({}); const ks = l.map(c => (c.pai_id || '') + '|' + E.chaveNomeCat(c.nome));
  assert.equal(new Set(ks).size, ks.length);
});
