// Motor — Leva 3.2: férias (holerite real de fev/2026, 20 dias + 10 vendidos) e cheque especial (juros, dias sem juros, IOF).
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../docs/engine.js');

const TAB = E.TABELAS_INICIAIS.map(t => Object.assign({}, t, { dados: JSON.stringify(t.dados) }));
const FUNC = { admissao: '2014-07-15', referencia: 'R-06', regime: 'rpps', quinquenio_pct: 5, quinquenio_anos: 5 };
const consig = (id, credor, n, tot, valor) => ({ id, tipo: 'consignado', credor, parcelas: tot, parcela_valor: valor, primeira: E.mesAdd('2026-02', -(n - 1)) + '-05', em_folha: true });
// valores de fev/2026 (antes do reajuste da LC 815): vencimento 3.562,68 · FG 4.358,48 · auxílio-saúde 536,00
const db = {
  config: [{ id: 'funcional', valor: JSON.stringify(FUNC) }], tabelas_fiscais: TAB, aumentos: [], receitas: [], cartoes: [], compras: [], faturas: [],
  rubricas: [
    { id: 'v', nome: 'Vencimento', tipo: 'provento', forma: 'fixo', valor: 3562.68, bases: JSON.stringify(['prev', 'ir', 'adicional', 'margem']), inicio: '2025-01-01' },
    { id: 'q', nome: 'Gratificação quinquênio', tipo: 'provento', forma: 'quinquenio', bases: JSON.stringify(['prev', 'ir', 'margem']), inicio: '2025-01-01' },
    { id: 'fg', nome: 'FG 103.7', tipo: 'provento', forma: 'fixo', valor: 4358.48, bases: JSON.stringify(['ir', 'margem']), inicio: '2025-01-01' },
    { id: 's', nome: 'Auxílio-saúde', tipo: 'provento', forma: 'fixo', valor: 536, bases: '[]', inicio: '2025-01-01' }],
  emprestimos: [consig('c1', 'CEF', 3, 43, 200.12), consig('b1', 'Bradesco 1280', 18, 41, 305.43), consig('b2', 'Bradesco 1281', 18, 63, 425.92),
    consig('b3', 'Bradesco 1282', 18, 64, 52.95), consig('b6', 'Bradesco 1359', 18, 36, 35.58), consig('b4', 'Bradesco 1360', 18, 64, 56.97), consig('b5', 'Bradesco 1361', 18, 36, 46.37)]
};
const perto = (a, b, tol = 0.02) => assert.ok(Math.abs(a - b) <= tol + 1e-9, `${a} ≠ ${b} (±${tol})`);

test('férias de fev/2026 (20 gozados + 10 vendidos) conferem com o holerite da Prefeitura', () => {
  const f = E.ferias(db, '2026-02', { gozados: 20, vendidos: 10 });
  const p = n => f.proventos.find(x => x.nome.startsWith(n)).valor;
  const d = n => f.descontos.find(x => x.nome.startsWith(n)).valor;
  assert.equal(f.trabalhados, 10);
  assert.equal(p('Vencimento'), 1187.56);
  assert.equal(p('Gratificação quinquênio'), 118.76);
  assert.equal(p('FG 103.7'), 1452.83);
  assert.equal(p('Auxílio-saúde'), 536);
  perto(p('Férias'), 5518.30);
  perto(p('1/3 de férias'), 2759.15);
  perto(p('Abono pecuniário'), 3678.87);
  assert.equal(d('Previdência — folha'), 182.88);
  assert.equal(d('Previdência — férias'), 365.76);
  assert.equal(d('IRRF — folha'), 0);
  perto(d('IRRF — férias'), 1200.59);
  perto(f.basePrev, 3918.96);
  perto(f.baseIR, 9822.20, 0.05);
  perto(f.bruto, 15251.47, 0.05);
  perto(f.liquido, 11842.90 + 536.00, 0.05);       // adiantado na folha de férias + saldo do fim do mês
  perto(f.adiantado, 11842.90, 0.05);
  assert.equal(f.saldoFimDoMes, 536);
});

test('férias de 30 dias sem vender: sem abono, 1/3 sobre 30 e nada de salário no mês', () => {
  const f = E.ferias(db, '2026-02', { gozados: 30, vendidos: 0 });
  assert.equal(f.trabalhados, 0);
  assert.ok(!f.proventos.some(x => x.nome.startsWith('Abono')));
  perto(f.proventos.find(x => x.nome.startsWith('1/3')).valor, E.r2((3562.68 + 356.27 + 4358.48) / 3));
});

test('cheque especial: dias sem juros, juros pro rata e IOF (0,0082% ao dia + 0,38%)', () => {
  const conta = { juros_am: 8, dias_sem_juros: 10 };
  const c = E.custoChequeEspecial(conta, 1000, 30);
  assert.equal(c.diasCobrados, 20);
  assert.equal(c.juros, E.r2(1000 * 0.08 / 30 * 20));        // 53,33
  assert.equal(c.iof, E.r2(1000 * 0.000082 * 30 + 1000 * 0.0038));   // 2,46 + 3,80
  assert.equal(c.total, E.r2(c.juros + c.iof));
  assert.equal(E.custoChequeEspecial(conta, 1000, 5).juros, 0);      // dentro dos dias sem juros
  assert.equal(E.custoChequeEspecial({ juros_am: 8 }, 1000, 400).iof, E.r2(1000 * 0.000082 * 365 + 3.8));   // IOF diário para em 365 dias
});

test('conta: limite disponível, próxima cobrança e custo estimado se estiver no vermelho; empréstimos ligados', () => {
  const conta = { id: 'k', banco: 'Bradesco', saldo: -500, saldo_em: '2026-12-01', limite_especial: 2000, juros_am: 7.5, dias_sem_juros: 0, dia_cobranca: 5 };
  const d = { emprestimos: [{ id: 'e', conta_id: 'k', credor: 'Bradesco' }, { id: 'x', conta_id: 'outra' }] };
  const s = E.situacaoConta(d, conta, '2026-12-13');
  assert.equal(s.disponivel, 1500);
  assert.equal(s.proximaCobranca, '2027-01-05');
  assert.equal(s.custo.dias, 35);
  assert.ok(s.custo.total > 0);
  assert.deepEqual(s.emprestimos.map(e => e.id), ['e']);
  assert.equal(E.situacaoConta(d, Object.assign({}, conta, { saldo: 300 }), '2026-12-13').disponivel, 2300);
});
