// Leva 10: informe do IR, leitura da página da Receita e Selic
const test = require('node:test'), assert = require('node:assert');
const E = require('../docs/engine.js');
const PAGINA = `<html><head><script>var x = "R$ 1,00";</script></head><body><h1>Tributação de 2026</h1>
<h2>Tabela de Incidência Mensal</h2><p>A partir do mês de janeiro de 2026:</p>
<table><tr><th>Base de cálculo</th><th>Alíquota</th><th>Dedução</th></tr>
<tr><td>Até R$ 2.428,80</td><td>-</td><td>-</td></tr><tr><td>De R$ 2.428,81 até R$ 2.826,65</td><td>7,5%</td><td>R$ 182,16</td></tr>
<tr><td>De R$ 2.826,66 até R$ 3.751,05</td><td>15,0%</td><td>R$ 394,16</td></tr><tr><td>De R$ 3.751,06 até R$ 4.664,68</td><td>22,5%</td><td>R$ 675,49</td></tr>
<tr><td>Acima de R$ 4.664,68</td><td>27,5%</td><td>R$ 908,73</td></tr></table>
<p>Dedução mensal por dependente: R$ 189,59</p><p>Limite mensal de desconto simplificado: R$ 607,20</p>
<h2>Tabela de Redução Mensal</h2><table><tr><td>Até R$ 5.000,00</td><td>Redução de até R$ 312,89 (de modo que o imposto devido seja zero)</td></tr>
<tr><td>De R$ 5.000,01 até R$ 7.350,00</td><td>R$ 978,62 - (0,133145 x rendimentos tributáveis sujeitos à incidência mensal)</td></tr></table>
<h2>Tabela de Incidência Anual</h2><p>A partir do exercício 2027 (ano-calendário 2026)</p><table>
<tr><td>Até 29.145,60</td><td>isento</td><td>-</td></tr><tr><td>29.145,61 a 33.919,80</td><td>7,5%</td><td>2.185,92</td></tr>
<tr><td>33.919,81 a 45.012,60</td><td>15,0%</td><td>4.729,91</td></tr><tr><td>45.012,61 a 55.976,16</td><td>22,5%</td><td>8.105,85</td></tr>
<tr><td>Acima de 55.976,16</td><td>27,5%</td><td>10.904,66</td></tr></table>
<p>Dedução anual por dependente: R$ 2.275,08</p><p>Limite anual de despesas com instrução: R$ 3.561,50</p><p>Limite anual de desconto simplificado: R$ 17.640,00</p>
<h2>Tabela de Redução Anual</h2><table><tr><td>Até R$ 60.000,00</td><td>Redução de até R$ 2.694,15</td></tr>
<tr><td>De R$ 60.000,01 até R$ 88.200,00</td><td>R$ 8.429,73 - (0,095575 x rendimentos tributáveis sujeitos ao ajuste anual)</td></tr></table></body></html>`;
test('lê a página da Receita (mensal, redução, anual)', () => {
  const o = E.lerTabelaIRPF(PAGINA, 2026);
  assert.equal(o.vigencia, '2026-01-01');
  assert.deepEqual(o.mensal.faixas.map(f => [f.ate, f.aliq, f.deduzir]), [[2428.8, 0, 0], [2826.65, 7.5, 182.16], [3751.05, 15, 394.16], [4664.68, 22.5, 675.49], [null, 27.5, 908.73]]);
  assert.equal(o.mensal.dependente, 189.59); assert.equal(o.mensal.simplificado, 607.2);
  assert.deepEqual(o.redutor, { isento_ate: 5000, reducao_max: 312.89, a: 978.62, b: 0.133145, ate: 7350 });
  assert.equal(o.anual.faixas[4].deduzir, 10904.66); assert.equal(o.anual.dependente, 2275.08); assert.equal(o.anual.instrucao, 3561.5); assert.equal(o.anual.simplificado, 17640);
  assert.deepEqual(o.anual.redutor, { isento_ate: 60000, reducao_max: 2694.15, a: 8429.73, b: 0.095575, ate: 88200 });
  assert.equal(E.lerTabelaIRPF('<p>Página fora do ar</p>'), null);
});
test('compara com o app: igual às iniciais; diferente quando muda', () => {
  const db = { tabelas_fiscais: E.TABELAS_INICIAIS.map(t => ({ id: t.id, tipo: t.tipo, vigencia: t.vigencia, dados: JSON.stringify(t.dados) })) };
  const o = E.lerTabelaIRPF(PAGINA, 2026);
  assert.deepEqual(E.compararIRPF(db, o, '2026-12'), []);
  const o2 = E.lerTabelaIRPF(PAGINA.replace('189,59', '200,00').replace('2.428,80', '2.500,00').replace('2.428,81', '2.500,01').replace('A partir do mês de janeiro de 2026', 'A partir do mês de janeiro de 2027'), 2027);
  const d = E.compararIRPF(db, o2, '2027-01');
  assert.ok(d.some(x => /Tabela mensal/.test(x)) && d.some(x => /Dependente mensal/.test(x)));
  const regs = E.registrosIRPF(db, o2, '2027', 'Receita Federal', 'agora');
  assert.deepEqual(regs.map(r => r.id), ['tf_irpf_202701', 'tf_red_202701', 'tf_irpf_anual_2027']);
  db.tabelas_fiscais.push(...regs);
  assert.deepEqual(E.compararIRPF(db, o2, '2027-01'), []);
});
test('informe do ano: rendimentos, retido, carnê-leão, deduções e estimativa do ajuste', () => {
  const tabs = E.TABELAS_INICIAIS.map(t => ({ id: t.id, tipo: t.tipo, vigencia: t.vigencia, dados: JSON.stringify(t.dados) }));
  const db = { tabelas_fiscais: tabs, config: [{ id: 'dependentes', valor: '0' }],
    receitas: [{ id: 'r1', data: '2026-03-10', descricao: 'Honorários', valor: 10000, parte_pct: 50, carne_leao: true, livro_caixa: 0 }, { id: 'r2', data: '2026-05-01', descricao: 'Venda', valor: 300 }],
    despesas: [{ id: 'd1', data: '2026-04-01', descricao: 'Consulta', valor: 800, ir_tipo: 'saude', ir_prestador: 'Dr X', ir_doc: '11.222.333/0001-81' },
      { id: 'd2', data: '2026-02-01', descricao: 'Escola', valor: 5000, ir_tipo: 'educacao', ir_beneficiario: 'Filho' }] };
  const r = E.informeIR(db, '2026', '2026-12-27');
  assert.equal(r.totais.rendPF, 5000); assert.equal(r.totais.outras, 300);
  assert.ok(r.totais.carneLeao >= 0);
  const e = r.estimativa;
  assert.equal(e.rendimentos, 5000); assert.equal(e.deducoes.educacao, 3561.5, 'educação limitada por pessoa'); assert.equal(e.deducoes.saude, 800);
  assert.equal(e.devido, 0, 'até 60 mil no ano: isento pela redução');
  assert.ok(['completo', 'simplificado'].includes(e.melhor));
});
test('imposto anual pela tabela e redução (90 mil de salário, sem deduções = simplificado)', () => {
  const tabs = E.TABELAS_INICIAIS.map(t => ({ id: t.id, tipo: t.tipo, vigencia: t.vigencia, dados: JSON.stringify(t.dados) }));
  const db = { tabelas_fiscais: tabs, receitas: [{ id: 'r', data: '2026-06-01', valor: 90000, carne_leao: true }] };
  const e = E.informeIR(db, '2026', '2026-12-27').estimativa;
  // simplificado: 90.000 − 17.640 = 72.360 → 27,5% − 10.904,66 = 8.994,34; redução: zero (acima de 88.200)
  assert.equal(e.simplificado.base, 72360); assert.equal(e.simplificado.devido, 8994.34); assert.equal(e.melhor, 'simplificado');
});
test('Selic automática vale quando a taxa não foi fixada à mão', () => {
  const sel = { id: 'selic', valor: JSON.stringify({ valor: 15, data: '2027-01-27' }) };
  assert.equal(E.taxaRef({ config: [sel] }), 15);
  assert.equal(E.taxaRef({ config: [sel, { id: 'taxa_ref_aa', valor: 13.75 }] }), 15, 'valor antigo sem modo segue a Selic');
  assert.equal(E.taxaRef({ config: [sel, { id: 'taxa_ref_aa', valor: 12 }, { id: 'taxa_ref_modo', valor: 'manual' }] }), 12);
});
