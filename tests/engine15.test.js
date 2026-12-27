// Leva 8.4: resumo em números para a IA conselheira
const test = require('node:test'), assert = require('node:assert');
const E = require('../docs/engine.js');
test('contextoConselho traz meses, dívidas, tetos e gastos; não quebra com banco vazio', () => {
  assert.match(E.contextoConselho({}), /PRÓXIMOS MESES/);
  const h = E.hojeISO(), m = E.mesDe(h);
  const db = { cartoes: [{ id: 'c', nome: 'Visa', final: '9876', dia_fechamento: 1, dia_vencimento: 10 }], categorias: [{ id: 'cat-mercado', nome: 'Mercado', teto: 100 }],
    compras: [{ id: 'k', cartao_id: 'c', data: E.mesAdd(m, -1) + '-05', descricao: 'MERCADO', valor: 300, parcelas: 1, categoria_id: 'cat-mercado' }],
    despesas: [{ id: 'd', data: h, descricao: 'Feira', valor: 150, categoria_id: 'cat-mercado' }],
    contas: [{ id: 'cc', banco: 'Itaú', saldo: -200, juros_am: 8 }], pessoas: [{ id: 'p', nome: 'Fulana Souza' }],
    contas_pagar: [{ id: 'x', descricao: 'Devolver à Fulana', valor: 50, vencimento: h }] };
  const t = E.contextoConselho(db, h);
  assert.match(t, /DÍVIDAS: saldo total 200,00/); assert.match(t, /Mercado: gastou 450,00 de 100,00 \(passou 350,00\)/);
  assert.match(t, /GASTO EM .* ATÉ AGORA/); assert.ok(!/9876|Fulana|Souza/.test(t)); assert.match(t, /Devolver à alguém/);
  assert.ok(!/juros até lá 2\d{6,}/.test(t), 'sem juros astronômicos quando a dívida não acaba');
});
