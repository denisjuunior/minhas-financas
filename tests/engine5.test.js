// Motor — Leva 3.5: várias moedas (contas multimoeda, cotações, compra no exterior).
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../docs/engine.js');
const cfg = (c) => ({ config: [{ id: 'cotacoes', valor: JSON.stringify(c) }] });

test('formato com símbolo da moeda', () => {
  assert.equal(E.fmtMoeda(1234.5, 'USD'), 'US$ 1.234,50');
  assert.equal(E.fmtMoeda(10, 'EUR'), '€ 10,00');
  assert.equal(E.fmtMoeda(10), 'R$ 10,00');
});

test('saldos da conta multimoeda e total em reais (moeda sem cotação fica de fora e é avisada)', () => {
  const db = Object.assign(cfg({ USD: { valor: 5.5 } }), { contas: [
    { id: 'w', banco: 'Wise', tipo: 'virtual', moeda: 'BRL', saldo: 100, saldos_moedas: JSON.stringify([{ moeda: 'USD', valor: 200 }, { moeda: 'EUR', valor: 50 }, { moeda: 'BRL', valor: 999 }]) },
    { id: 'b', banco: 'Bradesco', saldo: -300 }] });
  assert.deepEqual(E.saldosConta(db.contas[0]).map(x => x.moeda + ' ' + x.valor), ['BRL 100', 'EUR 50', 'USD 200']);
  const t = E.totalContas(db);
  assert.equal(t.reais, E.r2(100 + 200 * 5.5 - 300));
  assert.deepEqual(t.semCotacao, ['EUR']);
  assert.equal(t.porMoeda.USD, 200);
});

test('conta em moeda estrangeira não tem cheque especial', () => {
  const s = E.situacaoConta({ emprestimos: [], cartoes: [{ id: 'k', conta_id: 'n' }] }, { id: 'n', moeda: 'USD', saldo: -10, limite_especial: 1000 }, '2026-12-26');
  assert.equal(s.limite, 0);
  assert.equal(s.custo, null);
  assert.deepEqual(s.cartoes.map(c => c.id), ['k']);
});

test('compra no exterior: valor na moeda × cotação + IOF (3,5% padrão)', () => {
  assert.equal(E.IOF_CARTAO_EXTERIOR, 3.5);
  assert.equal(E.valorCompraEmReais(50, 5.43, 3.5), E.r2(50 * 5.43 * 1.035));
  assert.equal(E.valorCompraEmReais(50, 5.43, 0), 271.5);
  assert.equal(E.cotacao(cfg({ USD: { valor: 5.43 } }), 'USD'), 5.43);
  assert.equal(E.cotacao(cfg({}), 'BRL'), 1);
  assert.equal(E.emReais(cfg({}), 10, 'JPY'), null);
});

test('Leva 3.6: cartão sem limite pré-definido não tem disponível nem barra', () => {
  const db = { cartoes: [{ id: 'a', nome: 'Amex', dia_fechamento: 20, dia_vencimento: 5, sem_limite: true, limite_total: 5000 }],
    compras: [{ id: 'k', cartao_id: 'a', data: '2026-12-10', valor: 800, parcelas: 1 }], faturas: [] };
  const l = E.limiteCartao(db, 'a', '2026-12-12');
  assert.equal(l.semLimite, true); assert.equal(l.total, 0); assert.equal(l.usado, 800); assert.equal(l.pct, 0);
});
