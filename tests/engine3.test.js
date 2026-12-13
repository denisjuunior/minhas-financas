// Motor — Leva 3: holerite real (nov/2026) ao centavo, carreira, bases de cálculo e hora extra.
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../docs/engine.js');

const TAB = E.TABELAS_INICIAIS.map(t => Object.assign({}, t, { dados: JSON.stringify(t.dados) }));
const FUNC = { admissao: '2014-07-15', referencia: 'R-07', proxima_ref: '2028-07-15', tabela: 'Nível Médio', ref_intervalo_anos: 2, quinquenio_pct: 5, quinquenio_anos: 5, divisor_horas: 200, aux_alimentacao: 941 };
const consig = (id, credor, n, tot, valor) => ({ id, tipo: 'consignado', credor, parcelas: tot, parcela_valor: valor, primeira: E.mesAdd('2026-11', -(n - 1)) + '-05', em_folha: true });
function db(extra = {}) {
  return Object.assign({
    config: [{ id: 'regime_prev', valor: 'rpps' }, { id: 'dependentes', valor: '0' }, { id: 'margem_pct', valor: '35' }, { id: 'funcional', valor: JSON.stringify(FUNC) }],
    tabelas_fiscais: TAB, aumentos: [], receitas: [], cartoes: [], compras: [], faturas: [],
    rubricas: [
      { id: 'v', nome: 'Vencimento', tipo: 'provento', forma: 'tabela', reajusta: true, bases: JSON.stringify(['prev', 'ir', 'adicional', 'hora_extra', 'margem']), inicio: '2026-01-01' },
      { id: 'q', nome: 'Gratificação quinquênio', tipo: 'provento', forma: 'quinquenio', bases: JSON.stringify(['prev', 'ir', 'hora_extra', 'margem']), inicio: '2026-01-01' },
      { id: 's', nome: 'Auxílio-saúde', tipo: 'provento', forma: 'fixo', valor: 564.94, reajusta: false, bases: '[]', inicio: '2026-01-01' },
      { id: 'fg', nome: 'Coordenador executivo (FG 103.7)', tipo: 'provento', forma: 'fixo', valor: 4593.84, reajusta: false, bases: JSON.stringify(['ir', 'margem']), inicio: '2026-01-01' }],
    emprestimos: [consig('c1', 'CEF', 12, 43, 200.12), consig('b1', 'Bradesco 1280', 27, 41, 305.43), consig('b2', 'Bradesco 1281', 27, 63, 425.92),
      consig('b3', 'Bradesco 1282', 27, 64, 52.95), consig('b4', 'Bradesco 1360', 27, 64, 56.97), consig('b5', 'Bradesco 1361', 27, 36, 46.37)]
  }, extra);
}

test('holerite de nov/2026 bate ao centavo com o da Prefeitura', () => {
  const h = E.holerite(db(), '2026-11');
  const v = n => h.proventos.find(p => p.nome.startsWith(n)).valor;
  assert.equal(h.referencia, 'R-07');
  assert.equal(h.quinquenios, 2);
  assert.equal(v('Vencimento'), 4298.10);
  assert.equal(v('Gratificação quinquênio'), 429.81);
  assert.equal(v('Auxílio-saúde'), 564.94);
  assert.equal(v('Coordenador'), 4593.84);
  assert.equal(h.bruto, 9886.69);              // Total de Vencimentos
  assert.equal(h.bases.prev, 4727.91);         // Base RPP
  assert.equal(h.prev.valor, 661.90);          // RioPretoPrev (corta centavos)
  assert.equal(h.ir.base, 8659.85);            // Base IR
  assert.equal(h.ir.valor, 1472.73);           // I.R.R.F.
  assert.deepEqual(h.consignados.map(c => c.n + '/' + c.total).sort(), ['12/43', '27/36', '27/41', '27/63', '27/64', '27/64']);
  assert.equal(h.totalDescontos, 3222.39);     // Total de Descontos
  assert.equal(h.liquido, 6664.30);            // Valor Líquido
  assert.deepEqual(h.beneficios, [{ nome: 'Auxílio-alimentação', valor: 941 }]);
});

test('carreira: R-08 em 15/07/2028 e 3º quinquênio em 15/07/2029, com o efeito no salário', () => {
  const ev = E.carreira(db(), '2026-12', 4);
  assert.deepEqual(ev.map(e => [e.data, e.titulo]), [['2028-07-15', 'R-08'], ['2029-07-15', '3º quinquênio (15%)'], ['2030-07-15', 'R-09']]);
  assert.equal(ev[0].difBruto, E.r2((4482.43 - 4298.10) * 1.10));     // vencimento + 10% de quinquênio sobre a diferença
  assert.equal(E.holerite(db(), '2028-07').referencia, 'R-08');
  assert.equal(E.holerite(db(), '2028-06').referencia, 'R-07');
  assert.equal(E.holerite(db(), '2029-07').quinquenios, 3);
  assert.equal(E.holerite(db(), '2040-07').referencia, 'R-14');
  assert.equal(E.holerite(db(), '2060-01').referencia, 'R-15');          // para no topo da tabela
  const juntos = E.carreira(db(), '2034-01', 1);
  assert.deepEqual(juntos.map(e => e.titulo), ['R-11 + 4º quinquênio (20%)']);   // mesma data vira um evento só
});

test('aumento % depois da vigência da tabela reajusta o vencimento (e o quinquênio junto)', () => {
  const d = db({ aumentos: [{ id: 'a', data: '2027-01-01', pct: 5 }] });
  const h = E.holerite(d, '2027-01');
  assert.equal(h.proventos.find(p => p.nome === 'Vencimento').valor, E.r2(4298.10 * 1.05));
  assert.equal(h.proventos.find(p => p.nome.startsWith('Coordenador')).valor, 4593.84);   // FG sem "reajusta"
});

test('nova tabela salarial com vigência substitui a anterior a partir da data', () => {
  const nova = { id: 't27', tipo: 'salarial', vigencia: '2027-01-01', dados: JSON.stringify({ nome: 'Nível Médio', refs: { 'R-07': 4500 } }) };
  const d = db({ tabelas_fiscais: TAB.concat([nova]) });
  assert.equal(E.holerite(d, '2026-12').proventos.find(p => p.nome === 'Vencimento').valor, 4298.10);
  assert.equal(E.holerite(d, '2027-01').proventos.find(p => p.nome === 'Vencimento').valor, 4500);
});

test('hora extra: horas × (base escolhida ÷ divisor) × (1 + adicional)', () => {
  const d = db();
  d.rubricas.push({ id: 'he', nome: 'Hora extra 50%', tipo: 'provento', forma: 'hora_extra', valor: 50, quantidade: 10, bases: JSON.stringify(['ir']), inicio: '2026-11-01', fim: '2026-11-30' });
  const h = E.holerite(d, '2026-11');
  assert.equal(h.bases.hora_extra, 4727.91);
  assert.equal(h.valorHora, 23.64);
  assert.equal(h.proventos.find(p => p.id === 'he').valor, E.r2(10 * 4727.91 / 200 * 1.5));
  assert.equal(E.holerite(d, '2026-12').proventos.find(p => p.id === 'he'), undefined);
  // escolher a FG também na base da hora extra muda o valor-hora
  d.rubricas.find(r => r.id === 'fg').bases = JSON.stringify(['ir', 'margem', 'hora_extra']);
  assert.equal(E.holerite(d, '2026-11').bases.hora_extra, E.r2(4727.91 + 4593.84));
});

test('função gratificada encerrada some do holerite a partir do mês seguinte', () => {
  const d = db();
  d.rubricas.find(r => r.id === 'fg').fim = '2026-12-31';
  assert.ok(E.holerite(d, '2026-12').proventos.some(p => p.id === 'fg'));
  assert.ok(!E.holerite(d, '2027-01').proventos.some(p => p.id === 'fg'));
});

test('rubricas antigas (sem lista de bases) continuam funcionando', () => {
  const r = { tipo: 'provento', incide_prev: true, incide_ir: false, base_pct: true };
  assert.equal(E.incide(r, 'prev'), true);
  assert.equal(E.incide(r, 'ir'), false);
  assert.equal(E.incide(r, 'adicional'), true);
  assert.equal(E.incide(Object.assign({ bases: '["ir"]' }, r), 'prev'), false);
});

test('reajuste com alvo: tabela inteira, uma rubrica (gratificação) ou o auxílio-alimentação', () => {
  const d = db({ aumentos: [
    { id: 'a1', data: '2027-01-01', pct: 5, alvo: 'tabela' },
    { id: 'a2', data: '2027-03-01', pct: 10, alvo: 'rubrica:fg' },
    { id: 'a3', data: '2027-01-01', pct: 6, alvo: 'aux_alimentacao' }] });
  const h = E.holerite(d, '2027-03');
  assert.equal(h.proventos.find(p => p.id === 'v').valor, E.r2(4298.10 * 1.05));
  assert.equal(h.proventos.find(p => p.id === 'fg').valor, E.r2(4593.84 * 1.10));     // FG reajusta só pelo reajuste dela
  assert.equal(h.proventos.find(p => p.id === 's').valor, 564.94);                     // auxílio-saúde não muda
  assert.equal(h.beneficios[0].valor, E.r2(941 * 1.06));
  assert.equal(E.holerite(d, '2027-02').proventos.find(p => p.id === 'fg').valor, 4593.84);
});

test('regime vem do cadastro funcional; sem regime, é RPPS (mesmo se a config antiga dizia INSS)', () => {
  const d = db(); d.config.push({ id: 'regime_prev', valor: 'inss' });
  assert.equal(E.holerite(d, '2026-11').regime, 'rpps');
  assert.equal(E.holerite(d, '2026-11').prev.valor, 661.90);
});
