// Leva 9: leitura de notificações do banco e SMS
const test = require('node:test'), assert = require('node:assert');
const E = require('../docs/engine.js');
const L = (t, ti, app) => E.lerNotificacao(t, ti || '', app || '', '2026-12-27T15:00:00Z');
test('compras no crédito de vários bancos', () => {
  let r = L('Compra de R$ 39,90 APROVADA em IFOOD *IFOOD para o cartão com final 1234.', 'Nubank', 'com.nu.production');
  assert.deepEqual([r.tipo, r.valor, r.final, r.loja, r.banco], ['compra', 39.9, '1234', 'IFOOD *IFOOD', 'Nubank']);
  r = L('ITAU: Compra aprovada no seu cartao final 5678 de R$ 1.120,50, em 26/12 as 14h32, em SUPERMERCADO BOA PRACA.');
  assert.deepEqual([r.tipo, r.valor, r.final, r.loja, r.data, r.banco], ['compra', 1120.5, '5678', 'SUPERMERCADO BOA PRACA', '2026-12-26', 'Itaú']);
  r = L('BRADESCO CARTOES: COMPRA APROVADA NO CARTAO FINAL 4321 EM 27/12/2026 14:05. VALOR DE R$ 89,00 POSTO SHELL.');
  assert.deepEqual([r.tipo, r.valor, r.final, r.loja], ['compra', 89, '4321', 'POSTO SHELL']);
  r = L('Compra aprovada! Você comprou R$ 15,00 em PADARIA PAO QUENTE com seu cartão final 2222.', 'Inter');
  assert.deepEqual([r.tipo, r.valor, r.loja, r.final], ['compra', 15, 'PADARIA PAO QUENTE', '2222']);
  r = L('Compra internacional aprovada: US$ 20,00 em NETFLIX.COM, cartão final 9999');
  assert.deepEqual([r.moeda, r.valor, r.loja], ['USD', 20, 'NETFLIX.COM']);
});
test('pix, débito e estorno', () => {
  let r = L('Pix enviado: Você enviou R$ 200,00 para JOAO DA SILVA.');
  assert.deepEqual([r.tipo, r.valor, r.loja], ['pix_enviado', 200, 'JOAO DA SILVA']);
  r = L('Você recebeu um Pix de R$ 1.250,00 de MARIA SOUZA', 'Pix recebido');
  assert.deepEqual([r.tipo, r.valor, r.loja], ['pix_recebido', 1250, 'MARIA SOUZA']);
  r = L('Compra no débito aprovada: R$ 32,10 em UBER *TRIP', 'C6 Bank');
  assert.deepEqual([r.tipo, r.valor, r.loja, r.banco], ['debito', 32.1, 'UBER *TRIP', 'C6']);
  r = L('Estorno de R$ 50,00 da compra em LOJA X no cartão final 1234');
  assert.deepEqual([r.tipo, r.valor, r.final], ['estorno', 50, '1234']);
});
test('ignora o que não é lançamento', () => {
  ['Seu código de verificação é 123456', 'Sua fatura fechou: R$ 2.300,00 com vencimento em 10/01', 'Compra de R$ 99,00 recusada no cartão final 1111',
    'Ganhe R$ 50 de cashback na sua próxima compra!', 'Bom dia! Confira as novidades do app', 'Pagamento de fatura de R$ 1.000,00 recebido'].forEach(t => assert.equal(L(t), null, t));
});
test('destino: cartão pelo final ou pelo banco; conta para pix', () => {
  const db = { cartoes: [{ id: 'nu', nome: 'Nubank', banco: 'Nubank', final: '1234' }, { id: 'it', nome: 'Itaú Visa', banco: 'Itaú', final: '5678' }, { id: 'it2', nome: 'Itaú Master', banco: 'Itaú', final: '8888', cancelado_em: '2026-01-01' }],
    contas: [{ id: 'cnu', banco: 'Nubank' }, { id: 'cc6', banco: 'C6 Bank' }] };
  assert.equal(E.destinoCaptura(db, { tipo: 'compra', final: '5678', banco: '' }).cartao_id, 'it');
  assert.equal(E.destinoCaptura(db, { tipo: 'compra', final: '', banco: 'Itaú' }).cartao_id, 'it', 'o cancelado não conta');
  assert.equal(E.destinoCaptura(db, { tipo: 'pix_enviado', final: '', banco: 'Nubank' }).conta_id, 'cnu');
  assert.equal(E.destinoCaptura(db, { tipo: 'debito', final: '', banco: 'C6' }).conta_id, 'cc6');
});
test('repetida (push + SMS) e lançamento parecido', () => {
  const a = { id: 'a', valor: 39.9, tipo: 'compra', final: '1234', recebida_em: '2026-12-27T15:00:00Z' };
  assert.ok(E.capturaRepetida([a], { valor: 39.9, tipo: 'compra', final: '', recebida_em: '2026-12-27T15:04:00Z' }));
  assert.equal(E.capturaRepetida([a], { valor: 39.9, tipo: 'compra', final: '1234', recebida_em: '2026-12-27T16:00:00Z' }), null);
  const db = { compras: [{ id: 'k', cartao_id: 'nu', data: '2026-12-26', valor: 39.9, parcelas: 1 }] };
  assert.equal(E.lancamentoParecido(db, { tipo: 'compra', valor: 39.9, data: '2026-12-27', cartao_id: 'nu' }).id, 'k');
  assert.equal(E.lancamentoParecido(db, { tipo: 'compra', valor: 39.9, data: '2026-12-27', cartao_id: 'outro' }), null);
});
