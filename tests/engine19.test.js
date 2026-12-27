// Leva 10.2: e-mails em HTML, conta parcelada e parcelas ajustadas
const test = require('node:test'), assert = require('node:assert');
const E = require('../docs/engine.js');
test('conta parcelada: total dividido (centavos na 1ª) ou valor de cada parcela; fim de mês respeitado', () => {
  assert.deepEqual(E.parcelasConta(1000, 3, 'total', '2027-01-31').map(x => [x.valor, x.vencimento]), [[333.34, '2027-01-31'], [333.33, '2027-02-28'], [333.33, '2027-03-31']]);
  assert.deepEqual(E.parcelasConta(250, 2, 'parcela', '2027-05-10').map(x => [x.n, x.de, x.valor]), [[1, 2, 250], [2, 2, 250]]);
});
test('compra com parcelas ajustadas (taxa de embarque na 1ª) vai assim para as faturas', () => {
  const k = { id: 'k', cartao_id: 'c', data: '2027-01-05', valor: 2101.65, parcelas: 8, parcelas_valores: JSON.stringify([400.05, 243.08, 243.08, 243.08, 243.09, 243.09, 243.09, 243.09]) };
  assert.equal(E.valoresParcelas(k)[0], 400.05);
  const db = { cartoes: [{ id: 'c', nome: 'Porto', dia_fechamento: 1, dia_vencimento: 10 }], compras: [k] };
  const f1 = E.fatura(db, 'c', '2027-02'); assert.equal(f1.total, 400.05);
  assert.equal(E.fatura(db, 'c', '2027-03').total, 243.08);
  assert.equal(E.valoresParcelas(Object.assign({}, k, { parcelas_valores: JSON.stringify([1, 2]) }))[0], 262.75, 'ajuste que não bate: divisão normal');
});
test('e-mail do lembrete em HTML: vencidas em destaque, caixa de entrada e botão para o app', () => {
  const e = E.emailLembrete([{ dias: -3, vencimento: '2026-12-01', descricao: 'Fatura <X>', valor: 100, origem: 'fatura' }, { dias: 0, vencimento: '2026-12-27', descricao: 'IPVA (1/3)', valor: 300, origem: 'conta' }], [{ data: '2026-12-26', loja: 'IFOOD', valor: 39.9 }], 'https://app');
  assert.match(e.assunto, /1 vencida · 2 contas a pagar · R\$ 400,00/);
  assert.match(e.html, /Vencidas · R\$ 100,00/); assert.match(e.html, /Vencem hoje/); assert.match(e.html, /Esperando você lançar/);
  assert.match(e.html, /href="https:\/\/app"/); assert.ok(e.html.includes('Fatura &lt;X&gt;'), 'escapa o texto');
  const r = E.resumoSemanal({}, '2026-12-28'); assert.match(E.emailResumoSemanal(r, 'https://app'), /Saiu R\$ 0,00/);
});
