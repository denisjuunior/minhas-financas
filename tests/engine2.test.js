// Motor — Leva 2: cartões, faturas, parcelas, limite e gastos para o Minhas Milhas.
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../docs/engine.js');

const cartao = { id: 'c1', nome: 'Nubank', dia_fechamento: 3, dia_vencimento: 10, limite_total: 10000 };
const db = (extra = {}) => Object.assign({ config: [], tabelas_fiscais: [], rubricas: [], aumentos: [], receitas: [], emprestimos: [], cartoes: [cartao], compras: [], faturas: [] }, extra);

test('compra cai na fatura certa pelo dia de fechamento', () => {
  assert.equal(E.faturaDaData(cartao, '2026-12-02'), '2026-12');   // antes do fechamento (03): vence 10/12
  assert.equal(E.faturaDaData(cartao, '2026-12-03'), '2027-01');   // no dia do fechamento: próxima
  assert.equal(E.faturaDaData(cartao, '2026-12-25'), '2027-01');
  const virada = { dia_fechamento: 28, dia_vencimento: 5 };        // vencimento no mês seguinte ao fechamento
  assert.equal(E.faturaDaData(virada, '2026-12-27'), '2027-01');
  assert.equal(E.faturaDaData(virada, '2026-12-28'), '2027-02');
  assert.deepEqual(E.datasFatura(virada, '2027-01'), { fechamento: '2026-12-28', vencimento: '2027-01-05' });
});

test('parcelado: centavos na 1ª parcela e parcelas nas faturas seguintes', () => {
  assert.deepEqual(E.parcelas(100, 3), [33.34, 33.33, 33.33]);
  assert.deepEqual(E.parcelas(50, 1), [50]);
  const d = db({ compras: [{ id: 'k1', data: '2026-12-05', descricao: 'TV', valor: 1200, parcelas: 3, cartao_id: 'c1' }] });
  const itens = E.itensCartao(d, 'c1');
  assert.deepEqual(itens.map(i => [i.fatura, i.n, i.valor]), [['2027-01', 1, 400], ['2027-02', 2, 400], ['2027-03', 3, 400]]);
});

test('fatura: itens em ordem cronológica, total e situação', () => {
  const d = db({ compras: [
    { id: 'a', data: '2026-11-20', descricao: 'Mercado', valor: 300, parcelas: 1, cartao_id: 'c1' },
    { id: 'b', data: '2026-11-10', descricao: 'Farmácia', valor: 100.5, parcelas: 1, cartao_id: 'c1' },
    { id: 'x', data: '2026-11-10', descricao: 'Outro cartão', valor: 999, parcelas: 1, cartao_id: 'c2' },
    { id: 'z', data: '2026-11-11', descricao: 'Excluída', valor: 50, parcelas: 1, cartao_id: 'c1', excluido: true }] });
  const f = E.fatura(d, 'c1', '2026-12', '2026-12-01');
  assert.deepEqual(f.itens.map(i => i.descricao), ['Farmácia', 'Mercado']);
  assert.equal(f.total, 400.5);
  assert.equal(f.status, 'aberta');
  assert.equal(E.fatura(d, 'c1', '2026-12', '2026-12-05').status, 'fechada');
  assert.equal(E.fatura(d, 'c1', '2026-12', '2026-12-10').status, 'vencida');
  d.faturas.push({ id: 'c1|2026-12', cartao_id: 'c1', mes: '2026-12', paga: true, pago_valor: 400.5, pago_em: '2026-12-06' });
  assert.equal(E.fatura(d, 'c1', '2026-12', '2026-12-07').status, 'paga');
});

test('limite: usado, disponível e quanto as parcelas futuras prendem', () => {
  const d = db({ compras: [
    { id: 'velha', data: '2026-10-01', descricao: 'Já venceu', valor: 500, parcelas: 1, cartao_id: 'c1' },
    { id: 'tv', data: '2026-12-05', descricao: 'TV', valor: 3000, parcelas: 10, cartao_id: 'c1' },
    { id: 'm', data: '2026-12-06', descricao: 'Mercado', valor: 400, parcelas: 1, cartao_id: 'c1' }] });
  const l = E.limiteCartao(d, 'c1', '2026-12-13');
  assert.equal(l.aberta, '2027-01');
  assert.equal(l.usado, 3400);
  assert.equal(l.disponivel, 6600);
  assert.equal(l.futuras, 2700);          // 9 parcelas de 300 depois da fatura aberta
  d.faturas.push({ id: 'p', cartao_id: 'c1', mes: '2027-01', paga: true });
  assert.equal(E.limiteCartao(d, 'c1', '2026-12-13').usado, 2700);   // pagar a fatura libera o limite
});

test('empréstimo da maquininha no cartão entra na fatura e não é contado duas vezes no mês', () => {
  const d = db({ emprestimos: [{ id: 'mq', tipo: 'maquininha', credor: 'Maquininha', parcelas: 3, parcela_valor: 800, primeira: '2026-12-01', cartao_id: 'c1' }] });
  assert.deepEqual(E.itensCartao(d, 'c1').map(i => i.fatura), ['2026-12', '2027-01', '2027-02']);
  const v = E.visaoMes(d, '2026-12');
  assert.equal(v.comprometido.emprestimos.length, 0);
  assert.equal(v.comprometido.totalFaturas, 800);
  assert.equal(v.comprometido.total, 800);
  assert.equal(v.sobra, -800);
});

test('visão do mês e projeção incluem as faturas que vencem em cada mês', () => {
  const d = db({ compras: [{ id: 'tv', data: '2026-12-05', descricao: 'TV', valor: 1200, parcelas: 3, cartao_id: 'c1' }] });
  const p = E.projecao(d, '2026-12', 5);
  assert.deepEqual(p.map(x => x.comprometido), [0, 400, 400, 400, 0]);
});

test('gastos por mês de fatura só com compras (vai para o Milhas)', () => {
  const d = db({
    compras: [{ id: 'a', data: '2026-12-05', descricao: 'A', valor: 1000, parcelas: 2, cartao_id: 'c1' }, { id: 'b', data: '2026-12-20', descricao: 'B', valor: 99.9, parcelas: 1, cartao_id: 'c1' }],
    emprestimos: [{ id: 'mq', parcelas: 2, parcela_valor: 500, primeira: '2026-12-05', cartao_id: 'c1' }] });
  assert.deepEqual(E.gastosPorMes(d, 'c1'), { '2027-01': 599.9, '2027-02': 500 });
});

test('cartões ativos em ordem alfabética, sem cancelados antes do mês', () => {
  const d = db({ cartoes: [{ id: 'z', nome: 'Zeta' }, { id: 'a', nome: 'Azul' }, { id: 'x', nome: 'Velho', cancelado_em: '2026-05-01' }] });
  assert.deepEqual(E.cartoesAtivos(d, '2026-12').map(c => c.nome), ['Azul', 'Zeta']);
});
