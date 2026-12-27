// Leva 10.3: previdência privada (PGBL/VGBL) no IR
const test = require('node:test'), assert = require('node:assert');
const E = require('../docs/engine.js');
const tabs = E.TABELAS_INICIAIS.map(t => ({ id: t.id, tipo: t.tipo, vigencia: t.vigencia, dados: JSON.stringify(t.dados) }));
test('PGBL deduz até 12% na completa; VGBL não deduz e mostra o saldo de 31/12', () => {
  const db = { tabelas_fiscais: tabs, receitas: [{ id: 'r', data: '2026-06-01', valor: 120000, carne_leao: true }],
    investimentos: [{ id: 'p', nome: 'PGBL Bradesco', tipo: 'pgbl', cnpj: '11.222.333/0001-81' }, { id: 'v', nome: 'VGBL Itaú', tipo: 'vgbl' }],
    invest_movs: [{ id: 'm1', investimento_id: 'p', data: '2026-03-01', tipo: 'aporte', valor: 20000, dono: 'eu' }, { id: 'm2', investimento_id: 'p', data: '2026-04-01', tipo: 'aporte', valor: 5000, dono: 'vo' },
      { id: 'm3', investimento_id: 'v', data: '2025-05-01', tipo: 'aporte', valor: 10000, dono: 'eu' }, { id: 'm4', investimento_id: 'v', data: '2026-11-30', tipo: 'saldo', valor: 11200 }, { id: 'm5', investimento_id: 'v', data: '2027-01-10', tipo: 'aporte', valor: 999 }] };
  const pp = E.previdenciaIR(db, '2026');
  assert.equal(pp.pgblAportes, 20000, 'só o que é seu'); assert.equal(pp.vgblSaldo, 11200);
  assert.equal(pp.planos.find(x => x.id === 'v').saldoAntes, 10000);
  const e = E.informeIR(db, '2026', '2026-12-27').estimativa;
  assert.equal(e.deducoes.pgbl, 14400, '12% de 120 mil');
});
