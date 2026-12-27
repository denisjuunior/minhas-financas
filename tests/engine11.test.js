// Leva 8.1: plano para sair das dívidas
const test = require('node:test'), assert = require('node:assert');
const E = require('../docs/engine.js');
test('planoDividas: extra na de juros mais alto, bola de neve e economia de juros', () => {
  const db = { cartoes: [], compras: [], faturas: [], contas: [{ id: 'cc', banco: 'Santander', saldo: -1000, juros_am: 8, moeda: 'BRL' }],
    emprestimos: [
      { id: 'e1', tipo: 'consignado', credor: 'Consignado', valor: 10000, parcelas: 48, parcela_valor: 300, taxa_am: 1.8, primeira: '2026-01-05' },
      { id: 'e2', tipo: 'pessoal', credor: 'Pessoal', valor: 5000, parcelas: 24, parcela_valor: 290, taxa_am: 4.5, primeira: '2026-06-05' }] };
  const sem = E.planoDividas(db, '2026-12', { extra: 0 });
  assert.equal(sem.dividas.length, 3);
  assert.equal(sem.dividas.find(d => d.tipo === 'cheque').quitacaoAntes, 'nunca', 'cheque especial sem pagar nunca acaba');
  assert.equal(sem.livreAntes, 'nunca');
  const p = E.planoDividas(db, '2026-12', { extra: 500 });
  assert.deepEqual(p.dividas.map(d => d.tipo), ['cheque', 'pessoal', 'consignado'], 'ataca primeiro o juro mais alto');
  const ch = p.dividas.find(d => d.tipo === 'cheque'), pe = p.dividas.find(d => d.tipo === 'pessoal'), co = p.dividas.find(d => d.tipo === 'consignado');
  assert.ok(ch.quitacaoNova <= '2027-03', 'cheque quitado em poucos meses: ' + ch.quitacaoNova);
  assert.ok(pe.quitacaoNova < pe.quitacaoAntes && co.quitacaoNova < co.quitacaoAntes, 'pessoal e consignado acabam antes');
  assert.ok(p.livreNovo !== 'nunca' && p.economia === null, 'hoje não acaba: economia não se mede');
  const db2 = JSON.parse(JSON.stringify(db)); db2.contas = [];
  const p2 = E.planoDividas(db2, '2026-12', { extra: 500 }); assert.ok(p2.economia > 0 && p2.economia < 5000, 'economia: ' + p2.economia);
  const s = E.planoDividas(db, '2026-12', { extra: 500, ordem: 'saldo' });
  assert.equal(s.dividas[0].tipo, 'cheque');
  const f = E.planoDividas(db, '2026-12', { extra: 500, fora: { e1: true } });
  assert.equal(f.dividas.find(d => d.id === 'e1').quitacaoNova, f.dividas.find(d => d.id === 'e1').quitacaoAntes, 'fora do plano: segue igual');
});
