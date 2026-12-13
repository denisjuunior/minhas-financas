// Motor de cálculo — Leva 1 (salário, INSS/RPPS, IRPF com redutor, aumentos, consignado, visão do mês).
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../docs/engine.js');

const TAB = E.TABELAS_INICIAIS.map(t => Object.assign({}, t, { dados: JSON.stringify(t.dados) }));
const tab = (tipo, mes = '2026-12') => E.tabelaVigente(TAB, tipo, mes);

test('dinheiro no formato 1.234,56 e máscara de digitação', () => {
  assert.equal(E.brl(1234.56), '1.234,56');
  assert.equal(E.brl(0), '0,00');
  assert.equal(E.brl(-1500), '-1.500,00');
  assert.equal(E.brl(1234567.891), '1.234.567,89');
  assert.equal(E.lerBRL('1.234,56'), 1234.56);
  assert.equal(E.lerBRL('R$ 7.000'), 7000);
  assert.equal(E.lerBRL('1234.5'), 1234.5);
  assert.equal(E.mascara('123456'), '1.234,56');
  assert.equal(E.mascara('5'), '0,05');
  assert.equal(E.mascara('abc'), '');
});

test('meses: soma, diferença e nome', () => {
  assert.equal(E.mesAdd('2026-11', 3), '2027-02');
  assert.equal(E.mesAdd('2026-01', -1), '2025-12');
  assert.equal(E.mesesEntre('2026-03', '2027-01'), 10);
  assert.equal(E.mesBR('2026-12'), 'dez/2026');
});

test('tabela vigente respeita a data de início', () => {
  assert.equal(tab('irpf_redutor', '2025-12'), null);           // redutor só a partir de 01/2026
  assert.equal(tab('irpf_redutor', '2026-01').vigencia, '2026-01-01');
  const nova = TAB.concat([{ id: 'x', tipo: 'irpf_redutor', vigencia: '2027-01-01', dados: '{"isento_ate":6000}' }]);
  assert.equal(E.tabelaVigente(nova, 'irpf_redutor', '2026-12').vigencia, '2026-01-01');
  assert.equal(E.tabelaVigente(nova, 'irpf_redutor', '2027-01').dados.isento_ate, 6000);
});

test('INSS 2026 progressivo: desconto máximo R$ 988,09 no teto', () => {
  assert.equal(E.previdencia(8475.55, tab('prev_inss')).valor, 988.09);
  assert.equal(E.previdencia(20000, tab('prev_inss')).valor, 988.09);   // teto
  assert.equal(E.previdencia(1621, tab('prev_inss')).valor, 121.58);
});

test('RPPS linear 14% (editável)', () => {
  assert.equal(E.previdencia(7000, tab('prev_rpps')).valor, 980);
});

test('IRPF 2026 — exemplos da Receita: R$ 6.000 com desconto simplificado = 394,54', () => {
  const r = E.irpf(6000, { prev: 0 }, tab('irpf'), tab('irpf_redutor'));
  assert.equal(r.simplificado, true);
  assert.equal(r.base, 5392.80);
  assert.equal(r.pelaTabela, 574.29);
  assert.equal(r.redutor, 179.75);
  assert.equal(r.valor, 394.54);
});

test('IRPF 2026 — R$ 5.900 com INSS de 635,60 (dedução legal maior que o simplificado) = 345,92', () => {
  const r = E.irpf(5900, { prev: 635.60 }, tab('irpf'), tab('irpf_redutor'));
  assert.equal(r.simplificado, false);
  assert.equal(r.base, 5264.40);
  assert.equal(r.pelaTabela, 538.98);
  assert.equal(r.redutor, 193.06);
  assert.equal(r.valor, 345.92);
});

test('IRPF 2026 — até R$ 5.000 zera; acima de R$ 7.350 não há redução', () => {
  assert.equal(E.irpf(5000, {}, tab('irpf'), tab('irpf_redutor')).valor, 0);
  assert.equal(E.irpf(4500, {}, tab('irpf'), tab('irpf_redutor')).valor, 0);
  const alto = E.irpf(10000, { prev: 1400 }, tab('irpf'), tab('irpf_redutor'));
  assert.equal(alto.redutor, 0);
  assert.equal(alto.valor, E.r2(8600 * 0.275 - 908.73));
});

test('IRPF — dependentes entram nas deduções legais', () => {
  const sem = E.irpf(9000, { prev: 1260 }, tab('irpf'), tab('irpf_redutor'));
  const com = E.irpf(9000, { prev: 1260, dependentes: 2 }, tab('irpf'), tab('irpf_redutor'));
  assert.equal(E.r2(sem.valor - com.valor), E.r2(2 * 189.59 * 0.275));
});

test('IRPF antes de 2026 (sem tabela de redutor) não reduz', () => {
  const r = E.irpf(6000, {}, tab('irpf', '2025-10'), tab('irpf_redutor', '2025-10'));
  assert.equal(r.valor, 574.29);
});

// ---------------------------------------------------------------- holerite
function base(extra = {}) {
  return Object.assign({
    config: [{ id: 'regime_prev', valor: 'rpps' }, { id: 'dependentes', valor: '0' }, { id: 'margem_pct', valor: '35' }],
    tabelas_fiscais: TAB,
    rubricas: [
      { id: 'r1', nome: 'Vencimento', tipo: 'provento', forma: 'fixo', valor: 8000, base_pct: true, reajusta: true, incide_prev: true, incide_ir: true, inicio: '2026-01-01' },
      { id: 'r2', nome: 'Adicional por tempo', tipo: 'provento', forma: 'pct', valor: 10, incide_prev: true, incide_ir: true, inicio: '2026-01-01' },
      { id: 'r3', nome: 'Auxílio-alimentação', tipo: 'provento', forma: 'fixo', valor: 600, reajusta: false, incide_prev: false, incide_ir: false, inicio: '2026-01-01' },
      { id: 'r4', nome: 'Sindicato', tipo: 'desconto', forma: 'pct', valor: 1, inicio: '2026-01-01' }
    ],
    aumentos: [], emprestimos: [], receitas: []
  }, extra);
}

test('holerite: bruto, RPPS 14%, IRPF, outros descontos e líquido', () => {
  const h = E.holerite(base(), '2026-12');
  assert.equal(h.bruto, 9400);                 // 8.000 + 800 (10%) + 600
  assert.equal(h.prev.base, 8800);
  assert.equal(h.prev.valor, 1232);            // 14%
  assert.equal(h.ir.base, 8800 - 1232);
  assert.equal(h.ir.valor, E.r2(7568 * 0.275 - 908.73));
  assert.equal(h.outrosDescontos, 94);         // 1% do bruto
  assert.equal(h.liquido, E.r2(9400 - 1232 - h.ir.valor - 94));
  assert.deepEqual(h.proventos.map(p => p.nome), ['Adicional por tempo', 'Auxílio-alimentação', 'Vencimento']); // ordem alfabética
});

test('regime INSS usa a tabela progressiva', () => {
  const db = base(); db.config.push({ id: 'funcional', valor: JSON.stringify({ regime: 'inss' }) });
  assert.equal(E.holerite(db, '2026-12').prev.valor, 988.09);
});

test('aumento por %: recalcula proventos reajustáveis a partir do mês do aumento', () => {
  const db = base({ aumentos: [{ id: 'a1', data: '2026-11-01', pct: 5 }] });
  assert.equal(E.holerite(db, '2026-10').bruto, 9400);
  const h = E.holerite(db, '2026-11');
  assert.equal(h.proventos.find(p => p.nome === 'Vencimento').valor, 8400);
  assert.equal(h.proventos.find(p => p.nome === 'Adicional por tempo').valor, 840);    // % acompanha o vencimento
  assert.equal(h.proventos.find(p => p.nome === 'Auxílio-alimentação').valor, 600);    // não reajusta
  assert.equal(h.bruto, 9840);
  // aumentos acumulam
  db.aumentos.push({ id: 'a2', data: '2027-05-01', pct: 3 });
  assert.equal(E.holerite(db, '2027-05').proventos.find(p => p.nome === 'Vencimento').valor, E.r2(8000 * 1.05 * 1.03));
});

test('aumento na mesma data do início da rubrica vale para ela', () => {
  const db = base({ aumentos: [{ id: 'a1', data: '2026-01-01', pct: 10 }] });
  assert.equal(E.holerite(db, '2026-01').proventos.find(p => p.nome === 'Vencimento').valor, 8800);
});

test('aumento anterior ao início da rubrica não se aplica a ela', () => {
  const db = base({ aumentos: [{ id: 'a1', data: '2025-05-01', pct: 5 }] });
  assert.equal(E.holerite(db, '2026-12').bruto, 9400);
});

test('consignado: parcela n/total no holerite, some depois da última', () => {
  const emp = { id: 'e1', tipo: 'consignado', credor: 'Banco X', valor: 20000, parcelas: 48, parcela_valor: 600, primeira: '2026-01-05', em_folha: true };
  const db = base({ emprestimos: [emp] });
  const h = E.holerite(db, '2026-12');
  assert.equal(h.consignados.length, 1);
  assert.equal(h.consignados[0].n, 12);
  assert.equal(h.consignados[0].total, 48);
  assert.equal(h.totalConsignado, 600);
  assert.equal(E.holerite(db, '2029-12').consignados.length, 1);
  assert.equal(E.holerite(db, '2030-01').consignados.length, 0);
});

test('margem consignável: 35% de (bruto − previdência − IR), avisa quando estoura', () => {
  const db = base({ emprestimos: [{ id: 'e1', credor: 'B', parcelas: 10, parcela_valor: 3000, primeira: '2026-12-01', em_folha: true }] });
  const h = E.holerite(db, '2026-12');
  assert.equal(h.margem.base, E.r2(9400 - 1232 - h.ir.valor));
  assert.equal(h.margem.total, E.r2(h.margem.base * 0.35));
  assert.equal(h.margem.estourou, true);
});

test('empréstimo: taxa implícita, saldo devedor, quitação e custo total', () => {
  const pmt = E.parcelaPrice(10000, 24, 2);
  assert.equal(pmt, 528.71);
  assert.equal(E.taxaImplicita(10000, 24, pmt), 2);
  const e = { id: 'e', valor: 10000, parcelas: 24, parcela_valor: pmt, primeira: '2026-01-10' };
  const s = E.situacaoEmprestimo(e, '2026-12');
  assert.equal(s.pagas, 12);
  assert.equal(s.restantes, 12);
  assert.equal(s.quitacao, '2027-12');
  assert.equal(s.saldo, E.r2(pmt * (1 - Math.pow(1.02, -12)) / 0.02));
  assert.equal(s.custoTotal, E.r2(pmt * 24 - 10000));
  assert.equal(E.situacaoEmprestimo(Object.assign({ quitado_em: '2026-06-15' }, e), '2026-12').saldo, 0);
});

test('honorários: minha parte e carnê-leão estimado', () => {
  const receitas = [
    { id: 'h1', data: '2026-12-10', descricao: 'Honorários A', valor: 6000, parte_pct: 50, carne_leao: true },
    { id: 'h2', data: '2026-12-20', descricao: 'Honorários B', valor: 4000, parte_pct: 100, carne_leao: true },
    { id: 'h3', data: '2026-11-20', descricao: 'Outro mês', valor: 9000, carne_leao: true }
  ];
  const cl = E.carneLeao(receitas, '2026-12', TAB);
  assert.equal(cl.base, 7000);
  assert.equal(cl.valor, E.irpf(7000, {}, tab('irpf'), tab('irpf_redutor')).valor);
  assert.ok(cl.valor > 0);
});

test('visão do mês: entra, comprometido fora da folha e sobra; projeção mostra quando a dívida acaba', () => {
  const db = base({
    receitas: [{ id: 'h1', data: '2026-12-10', descricao: 'Honorários', valor: 1000, carne_leao: false }],
    emprestimos: [
      { id: 'c', tipo: 'consignado', credor: 'Consig', parcelas: 12, parcela_valor: 500, primeira: '2026-01-05', em_folha: true },
      { id: 'm', tipo: 'maquininha', credor: 'Maquininha', parcelas: 3, parcela_valor: 800, primeira: '2026-11-15', em_folha: false }
    ]
  });
  const v = E.visaoMes(db, '2026-12');
  assert.equal(v.entra, E.r2(v.holerite.liquido + 1000));            // no mês entra só o líquido (consignado já descontado)
  assert.equal(v.comprometido.foraDaFolha, 800);
  assert.equal(v.comprometido.total, 800);
  assert.equal(v.sobra, E.r2(v.holerite.liquido + 1000 - 800));
  assert.deepEqual(v.terminam.map(t => t.nome), ['Consig']);
  const p = E.projecao(db, '2026-12', 12);
  assert.equal(p.length, 12);
  assert.equal(p[0].mes, '2026-12');
  assert.ok(p[1].sobra > p[0].sobra - 1000);          // janeiro: sem honorários, mas sem consignado
  assert.equal(p[2].sobra, E.r2(p[2].entra));           // fevereiro: maquininha já acabou (nov, dez, jan)
});

test('versões: servidor atrás do app é detectado', () => {
  assert.equal(E.cmpVersao('1.0.0', '1.1.0'), -1);
  assert.equal(E.cmpVersao('1.2.0', '1.1.9'), 1);
  assert.equal(E.cmpVersao('1.1.0', '1.1.0'), 0);
});
