// Leva 5.2: bolão / vaquinha, reembolso no comprometido e leitura pela IA (dados fictícios).
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../docs/engine.js');
const I = require('../docs/importar.js');

const base = () => ({
  pessoas: [{ id: 'pa', nome: 'Ana Exemplo' }, { id: 'pb', nome: 'Beto Exemplo' }, { id: 'pc', nome: 'Caio Exemplo' }],
  boloes: [{ id: 'b1', nome: 'Mega da Virada', data: '2026-12-16', categoria_id: 'cat-apostas', participantes: JSON.stringify([{ pessoa_id: 'pa', valor: 15 }, { pessoa_id: 'pb', valor: 15 }, { pessoa_id: 'pc', valor: 15 }]) }],
  movimentos: [
    { id: 'm1', tipo: 'bolao', bolao_id: 'b1', data: '2026-12-16', valor: 15, pessoa_id: 'pa', descricao: 'PIX RECEBIDO' },
    { id: 'm2', tipo: 'bolao', bolao_id: 'b1', data: '2026-12-17', valor: 15, pessoa_id: 'pb', descricao: 'PIX RECEBIDO' },
    { id: 'm3', tipo: 'bolao', bolao_id: 'b1', data: '2026-12-18', valor: -60, descricao: 'PIX ENVIADO', detalhe: 'Loterica exemplo' }
  ]
});

test('bolão: arrecadou, pagou, sua cota e quem falta pagar', () => {
  const r = E.resumoBolao(base(), 'b1');
  assert.equal(r.arrecadado, 30); assert.equal(r.pago, 60); assert.equal(r.cota, 30);
  assert.deepEqual(r.faltam.map(p => p.pessoa_id), ['pc']); assert.equal(r.aReceber, 15); assert.equal(r.combinado, 45);
});

test('bolão no mês: só a cota conta (comprometido e categoria)', () => {
  const db = base();
  assert.equal(E.gastosContasMes(db, '2026-12').total, 30);
  assert.equal(E.gastosPorCategoria(db, '2026-12')['cat-apostas'], 30);
  assert.equal(E.itensCategoria(db, '2026-12', 'cat-apostas').length, 3);
});

test('bolão em Me devem: Caio deve 15; Ana e Beto quitaram', () => {
  const ds = E.devedores(base(), '2026-12-27'), por = Object.fromEntries(ds.map(d => [d.pessoa.id, d.total]));
  assert.equal(por.pa, 0); assert.equal(por.pb, 0); assert.equal(por.pc, 15);
  const cb = E.cobrancaMes(base(), 'pc', '2026-12', '2026-12-27');
  assert.equal(cb.aPagar, 15); assert.match(cb.emprestimos[0].obs, /Bolão · Mega da Virada/);
});

test('reembolso com categoria abate também do comprometido', () => {
  const db = { movimentos: [{ id: 'g', tipo: 'gasto', data: '2026-12-05', valor: -100, categoria_id: 'cat-apostas' }, { id: 'e', tipo: 'estorno', data: '2026-12-06', valor: 40, categoria_id: 'cat-apostas' }, { id: 'e2', tipo: 'estorno', data: '2026-12-06', valor: 5 }] };
  assert.equal(E.gastosContasMes(db, '2026-12').total, 60);
  assert.equal(E.gastosPorCategoria(db, '2026-12')['cat-apostas'], 60);
});

test('importação marca o movimento no bolão com quem mandou', () => {
  const l = { itens: [{ data: '2026-12-16', descricao: 'PIX RECEBIDO', detalhe: 'Ana exemplo', valor: 15 }] };
  const m = E.movimentosDaImportacao({ movimentos: [] }, 'cc', l, [{ tipo: 'bolao', bolao_id: 'b1', pessoa_id: 'pa', categoria_id: 'cat-x' }]);
  assert.equal(m.novos[0].bolao_id, 'b1'); assert.equal(m.novos[0].pessoa_id, 'pa'); assert.equal(m.novos[0].categoria_id, '');
  assert.equal(E.pessoaPorNome(base(), 'REM: ANA EXEMPLO 16/12').id, 'pa');
});

test('IA: extrato vira leitura com trava, confere e ordem por data', () => {
  const r = I.daIA({ tipo: 'extrato', banco: 'Banco X', conta: '123', saldoInicial: 100, saldoFinal: 70, itens: [
    { data: '2026-12-05', descricao: 'Pix enviado', detalhe: 'Loja', valor: -50 }, { data: '28/11/2026', descricao: 'Pix recebido', valor: '20,00' }, { data: 'x', valor: 3 }] }, '2026-12-01');
  assert.equal(r.ia, true); assert.equal(r.itens.length, 2); assert.equal(r.itens[0].data, '2026-11-28'); assert.ok(r.itens[0].antes);
  assert.ok(r.confere); assert.equal(r.itens[1].descricao, 'PIX ENVIADO'); assert.equal(r.de, '2026-11-28');
});

test('IA: fatura com parcelas, crédito negativo e pagamento anterior fora dos itens', () => {
  const r = I.daIA({ tipo: 'fatura', banco: 'Cartão Y', vencimento: '2027-01-10', total: 280, final: '4321', itens: [
    { data: '2026-12-02', descricao: 'Loja A', valor: 100, parcela: 3, parcelas: 10 }, { data: '2026-12-03', descricao: 'Estorno B', valor: 20, tipo: 'credito' }, { data: '2026-12-04', descricao: 'Mercado', valor: 200 }],
    pagamentos: [{ data: '2026-12-10', valor: 500 }] });
  assert.equal(r.vencimento, '2027-01-10'); assert.equal(r.mes, '2027-01'); assert.ok(r.confere);
  assert.equal(r.itens[0].n, 3); assert.equal(r.itens[0].de, 10); assert.equal(r.itens[1].valor, -20); assert.equal(r.itens[0].final, '4321');
  assert.equal(r.pagoAnterior, 500); assert.deepEqual(r.finais, ['4321']);
  assert.ok(I.daIA({ tipo: 'fatura', itens: [] }).erro);
  assert.match(I.daIA({ tipo: 'desconhecido', motivo: 'é um cardápio' }).erro, /cardápio/);
});

test('empréstimo de 250 para pagar em 5x: 50 por mês a partir da 1ª parcela, na cobrança de cada mês', () => {
  const db = { pessoas: [{ id: 'pj', nome: 'Juliana Exemplo' }], pessoa_lanc: [{ id: 'l1', pessoa_id: 'pj', tipo: 'emprestei', valor: 250, data: '2026-12-27', parcelas: 5, primeira: '2027-01-27' }] };
  const d = E.devedores(db, '2027-02-10').find(x => x.pessoa.id === 'pj');
  assert.equal(d.total, 250); assert.equal(d.vencido, 50); assert.equal(d.aVencer, 200); assert.equal(d.saldo, 50);
  const jan = E.cobrancaMes(db, 'pj', '2027-01', '2027-01-30');
  assert.equal(jan.totalMes, 50); assert.match(jan.emprestimos[0].obs, /Parcela 1\/5 do empréstimo de 250,00/);
  assert.equal(E.cobrancaMes(db, 'pj', '2027-05', '2027-05-30').totalMes, 50);
  assert.equal(E.cobrancaMes(db, 'pj', '2027-06', '2027-06-30').totalMes, 0);
  const sem = E.parcelasEmprestimo({ id: 'x', tipo: 'emprestei', valor: 100, data: '2026-12-10', parcelas: 3 });
  assert.deepEqual(sem.map(l => l.data), ['2027-01-10', '2027-02-10', '2027-03-10']); assert.equal(sem.reduce((s, l) => s + l.valor, 0), 100);
});

test('rodízio do Spotify Família: cada mês um paga 40,90, em ordem, e recomeça', () => {
  const r = { id: 'rz', nome: 'Spotify Família', valor: 40.9, dia: 5, mes_inicio: '2026-12', sequencia: JSON.stringify(['eu', 'pa', 'pb', 'pc', 'pd', 'pe']), cartao_id: 'c1', loja: 'SPOTIFY', categoria_id: 'cat-assinaturas' };
  assert.equal(E.turnoRodizio(r, '2026-12'), 'eu'); assert.equal(E.turnoRodizio(r, '2027-01'), 'pa'); assert.equal(E.turnoRodizio(r, '2027-06'), 'eu'); assert.equal(E.turnoRodizio(r, '2026-11'), null);
  const k = E.compraDoRodizio(r, '2027-01', 'k1');
  assert.equal(k.pessoa_id, 'pa'); assert.equal(k.pessoa_valor, 40.9); assert.equal(k.data, '2027-01-05'); assert.equal(k.categoria_id, 'cat-assinaturas');
  assert.equal(E.compraDoRodizio(r, '2026-12', 'k0').pessoa_id, '');
  const db = { rodizios: [r], compras: [Object.assign({ cartao_id: 'c1' }, k)], cartoes: [{ id: 'c1', nome: 'Visa', dia_fechamento: 20, dia_vencimento: 10 }], pessoas: [{ id: 'pa', nome: 'Ana' }] };
  assert.ok(E.rodizioLancado(db, r, '2027-01')); assert.ok(!E.rodizioLancado(db, r, '2027-02'));
  const rz = E.rodizioDaCompra(db, 'PG *SPOTIFY BR', '2027-02-05'); assert.equal(rz.rodizio.id, 'rz'); assert.equal(rz.quem, 'pb');
  assert.equal(E.devedores(db, '2027-03-01').find(d => d.pessoa.id === 'pa').total, 40.9);
});

test('recorrentes: academia todo mês até cancelar, prevista no Comprometido e reconhecida na fatura', () => {
  const hoje = E.mesDe(E.hojeISO()), prox = E.mesAdd(hoje, 1), dep = E.mesAdd(hoje, 3);
  const r = { id: 'rc1', nome: 'Academia', valor: 129.9, dia: 10, mes_inicio: hoje, cartao_id: 'c1', loja: 'SMARTFIT', categoria_id: 'cat-academia' };
  const conv = { id: 'rc2', nome: 'Convênio', valor: 500, dia: 5, mes_inicio: hoje, conta_id: 'cc', loja: 'UNIMED', categoria_id: 'cat-saude', ir_tipo: 'saude' };
  const db = { recorrentes: [r, conv], compras: [], movimentos: [], cartoes: [{ id: 'c1', nome: 'Visa', dia_fechamento: 1, dia_vencimento: 10 }] };
  assert.ok(E.recorrenteAtiva(r, dep)); assert.ok(!E.recorrenteAtiva(r, E.mesAdd(hoje, -1)));
  assert.equal(E.visaoMes(db, prox).comprometido.totalRecorrentes, 500);   // Leva 8.3.1: a do cartão entra na fatura (prevista)
  assert.equal(E.fatura(db, 'c1', E.mesAdd(prox, 1)).previsto, 129.9);
  assert.equal(E.resumoRecorrentes(db, hoje).anual, E.r2(629.9 * 12));
  // fatura importada com a cobrança: não conta de novo no mês
  db.compras.push({ id: 'k', cartao_id: 'c1', data: prox + '-10', descricao: 'SMARTFIT BR', valor: 129.9, parcelas: 1 });
  assert.equal(E.visaoMes(db, prox).comprometido.totalRecorrentes, 500); assert.equal(E.fatura(db, 'c1', E.mesAdd(prox, 1)).previsto, 0);
  // débito do convênio no extrato
  db.movimentos.push({ id: 'm', conta_id: 'cc', tipo: 'gasto', data: prox + '-05', descricao: 'DEBITO AUTOMATICO', detalhe: 'UNIMED RIO PRETO', valor: -500 });
  assert.equal(E.recorrentesPrevistas(db, prox).length, 0);
  assert.equal(E.recorrenteDe(db, 'PG *SMARTFIT 123', 'c1').id, 'rc1');
  const k = E.compraDaRecorrente(conv, dep, 'x'); assert.equal(k.ir_tipo, 'saude'); assert.equal(k.data, dep + '-05');
  // cancelada no dia 3 do mês seguinte (antes do dia 10): aquele mês já não vem
  r.cancelada_em = prox + '-03';
  assert.ok(!E.recorrenteAtiva(r, prox)); assert.ok(E.recorrenteAtiva(r, hoje));
  r.cancelada_em = prox + '-15'; assert.ok(E.recorrenteAtiva(r, prox)); assert.ok(!E.recorrenteAtiva(r, E.mesAdd(prox, 1)));
});

test('recorrente com reajuste em junho: jan–mai no valor antigo, de junho em diante no novo', () => {
  const r = { id: 'c', nome: 'Convênio', valor: 500, mes_inicio: '2027-01', dia: 5, reajustes: JSON.stringify([{ mes: '2027-06', valor: 560 }]) };
  assert.equal(E.valorRec(r, '2027-01'), 500); assert.equal(E.valorRec(r, '2027-05'), 500);
  assert.equal(E.valorRec(r, '2027-06'), 560); assert.equal(E.valorRec(r, '2027-12'), 560);
  assert.equal(E.compraDaRecorrente(r, '2027-07', 'k').valor, 560);
});

test('dar de presente: sai da dívida da pessoa e vira gasto seu na categoria', () => {
  const db = { pessoas: [{ id: 'pi', nome: 'Irmã Exemplo' }], pessoa_lanc: [{ id: 'e', pessoa_id: 'pi', tipo: 'emprestei', valor: 40.9, data: '2027-01-05' }, { id: 'p', pessoa_id: 'pi', tipo: 'perdoei', valor: 40.9, data: '2027-01-06', categoria_id: 'cat-presentes', obs: 'Spotify' }] };
  const d = E.devedores(db, '2027-01-31')[0];
  assert.equal(d.total, 0); assert.equal(d.perdoado, 40.9);
  assert.equal(E.gastosPorCategoria(db, '2027-01')['cat-presentes'], 40.9);
  assert.equal(E.itensCategoria(db, '2027-01', 'cat-presentes')[0].origem, 'presente');
  assert.equal(E.cobrancaMes(db, 'pi', '2027-01', '2027-01-31').aPagar, 0);
});

test('investimentos: saldo, rendimento e a parte do avô separada da sua', () => {
  const db = { pessoas: [{ id: 'av', nome: 'Avô Exemplo' }], investimentos: [{ id: 'i1', nome: 'CDB 110%', tipo: 'cdb', taxa_aa: 12 }], invest_movs: [
    { id: 'a', investimento_id: 'i1', data: '2026-12-01', tipo: 'aporte', valor: 6000, dono: 'eu' },
    { id: 'b', investimento_id: 'i1', data: '2026-12-02', tipo: 'aporte', valor: 4000, dono: 'av' },
    { id: 'c', investimento_id: 'i1', data: '2026-12-26', tipo: 'saldo', valor: 10100 }] };
  const s = E.situacaoInvest(db, 'i1');
  assert.equal(s.saldo, 10100); assert.equal(s.aplicado, 10000); assert.equal(s.rendimento, 100);
  assert.equal(s.porDono.eu, 6060); assert.equal(s.porDono.av, 4040);
  db.invest_movs.push({ id: 'd', investimento_id: 'i1', data: '2026-12-27', tipo: 'resgate', valor: 1000, dono: 'av' });
  const c = E.carteira(db); assert.equal(c.total, 9100); assert.equal(c.meu, E.r2(9100 * 6000 / 9000)); assert.equal(c.terceiros, E.r2(9100 - c.meu));
});

test('previsão até dez/2027: aporta a sobra (não os meses no vermelho) e rende', () => {
  const db = { config: [{ id: 'meta_invest_valor', valor: 50000 }, { id: 'taxa_ref_aa', valor: 12 }], investimentos: [{ id: 'i1', nome: 'Tesouro Selic', tipo: 'tesouro_selic' }], invest_movs: [{ id: 'a', investimento_id: 'i1', data: '2026-12-01', tipo: 'aporte', valor: 1000, dono: 'eu' }] };
  const p = E.previsaoInvest(db, '2027-12', '2026-12-27');
  assert.equal(p.serie.length, 13); assert.equal(p.serie[0].mes, '2026-12'); assert.equal(p.ate, '2027-12');
  assert.equal(p.aportes, 0, 'sem receita cadastrada não há sobra para aportar');
  assert.ok(p.final > 1000 && p.final < 1140, 'rende ~12% a.a. em 13 meses: ' + p.final);
  assert.equal(p.taxaMeu, 12); assert.ok(p.pctMeta >= 2);
  assert.equal(E.sugerirMov(db, { descricao: 'APLICACAO CDB', detalhe: '', valor: -500 }).tipo, 'investimento');
});

test('contas a pagar: boleto recorrente (Claro), dívida com amigo e fatura, por data; quitar no cartão separa os juros', () => {
  const hoje = '2027-01-08';
  const db = { config: [{ id: 'data_base', valor: '2027-01' }], pessoas: [{ id: 'jo', nome: 'João Exemplo' }],
    recorrentes: [{ id: 'cl', nome: 'Claro', valor: 120, dia: 10, mes_inicio: '2027-01', cobranca: 'boleto', categoria_id: 'cat-contas' }],
    contas_pagar: [{ id: 'cp1', descricao: 'Devolver ao João', valor: 200, vencimento: '2027-01-05', pessoa_id: 'jo', paga: false }],
    cartoes: [{ id: 'c1', nome: 'Visa', dia_fechamento: 1, dia_vencimento: 15 }], compras: [{ id: 'k', cartao_id: 'c1', data: '2026-12-10', descricao: 'LOJA', valor: 300, parcelas: 1 }] };
  const l = E.contasAPagar(db, hoje, 30);
  assert.deepEqual(l.map(x => x.origem), ['amigo', 'recorrente', 'fatura']);
  assert.equal(l[0].situacao, 'vencida'); assert.equal(l[1].vencimento, '2027-01-10'); assert.equal(l[1].situacao, 'semana'); assert.equal(l[2].valor, 300);
  // previsão do Mês: o boleto da Claro entra até ser quitado (sem duplicar)
  const q = E.quitacao(l[1], { forma: 'cartao', cartao_id: 'c1', valor_pago: 126, parcelas: 1, data: '2027-01-09' }, { conta: 'cpX', compra: 'kX', juros: 'kJ', despesa: 'd' });
  assert.equal(q.conta.paga, true); assert.equal(q.conta.recorrente_id, 'cl'); assert.equal(q.conta.mes, '2027-01');
  assert.equal(q.compras.length, 2); assert.equal(q.compras[0].valor, 120); assert.equal(q.compras[1].valor, 6); assert.equal(q.compras[1].categoria_id, 'cat-tarifas');
  db.contas_pagar.push(q.conta);
  assert.ok(!E.contasAPagar(db, hoje, 30).some(x => x.origem === 'recorrente' && x.mes === '2027-01'), 'Claro de janeiro sai da lista depois de quitada');
  assert.ok(E.recorrenteLancada(db, db.recorrentes[0], '2027-01'), 'e sai da previsão do mês');
  assert.equal(E.jurosContasCartao(db, '2027'), 6);
  // dívida com amigo: quitar não vira gasto
  const qa = E.quitacao(l[0], { forma: 'conta', conta_id: 'cc', data: hoje }, { conta: 'a', compra: 'b', juros: 'c', despesa: 'd' });
  assert.equal(qa.despesa, null); assert.equal(qa.compras.length, 0);
  // pela conta: despesa com o valor
  const qc = E.quitacao({ origem: 'conta', id: 'z', descricao: 'IPVA', valor: 900, vencimento: hoje, categoria_id: 'cat-transporte' }, { forma: 'conta', conta_id: 'cc', data: hoje }, { conta: 'z', compra: 'b', juros: 'c', despesa: 'dz' });
  assert.equal(qc.despesa.valor, 900); assert.equal(qc.despesa.conta_id, 'cc');
  const t = E.textoLembrete(db, hoje, 3); assert.ok(t && /VENCIDA/.test(t.corpo) && /Devolver ao João/.test(t.corpo));
});

test('Leva 11: bancos do app, tipo da notícia e a barra (os seus bancos primeiro)', () => {
  const db = { cartoes: [{ id: 'a', nome: 'Bradesco Visa Infinite' }, { id: 'b', nome: 'The Platinum Card American Express' }, { id: 'c', nome: 'Ourocard Elo' }], contas: [{ id: 'x', banco: 'Mercado Pago' }, { id: 'y', banco: 'Wise' }] };
  assert.deepEqual(E.bancosDoApp(db).sort(), ['American Express', 'Banco do Brasil', 'Bradesco', 'Mercado Pago', 'Wise']);
  assert.equal(E.classificarNoticiaFin('Méliuz dá 10% de volta', '', []).tipo, 'cashback');
  assert.equal(E.classificarNoticiaFin('CDB paga 120% do CDI', '', []).tipo, 'investimento');
  assert.equal(E.classificarNoticiaFin('Livelo com 100% de bônus', '', []).tipo, 'pontos');
  assert.equal(E.classificarNoticiaFin('Cartão sem anuidade', '', []).tipo, 'cartao');
  assert.deepEqual(E.classificarNoticiaFin('Promoção do Bradesco e do Itaú', '', ['Bradesco', 'Santander']).bancos, ['Bradesco']);
  const cfg = { itens: [{ titulo: 'Geral', tipo: 'noticia', data: '2027-01-10', bancos: [] }, { titulo: 'Velha', tipo: 'cashback', data: '2026-12-01', bancos: ['Bradesco'] }, { titulo: 'Do seu banco', tipo: 'cashback', data: '2027-01-09', bancos: ['Bradesco'] }] };
  assert.deepEqual(E.itensBarraNoticias(cfg, '2027-01-10').map(x => x.titulo), ['Do seu banco', 'Geral']);
});

test('Leva 11: Pix que saiu do Bradesco e entrou no Santander é transferência entre contas', () => {
  const t0 = '2026-12-27T18:28:00Z', t1 = '2026-12-27T18:28:40Z';
  const l = [{ id: 's', tipo: 'pix_enviado', valor: 0.01, banco: 'Bradesco', recebida_em: t0 }, { id: 'e', tipo: 'pix_recebido', valor: 0.01, banco: 'Santander', recebida_em: t1 },
    { id: 'z', tipo: 'pix_recebido', valor: 50, banco: 'Santander', recebida_em: t1 }];
  const p = E.paresTransferencia(l); assert.equal(p.length, 1); assert.equal(p[0].saida.id, 's'); assert.equal(p[0].entrada.id, 'e');
  assert.equal(E.paresTransferencia([l[0], Object.assign({}, l[1], { recebida_em: '2026-12-27T19:30:00Z' })]).length, 0, 'mais de 15 min: não junta');
  assert.equal(E.resumoCaptura({ texto: 'Você recebeu um Pix de R$ 0,01' }), 'Você recebeu um Pix de R$ 0,01');
});

test('Leva 11.1: SMS do Bradesco, cópia da notificação e filtro de notícias', () => {
  const sms = E.lerNotificacao('BRADESCO CARTOES: COMPRA APROVADA NO CARTAO FINAL 1234 EM 27/12/2026 20:11. VALOR DE R$ 23,99 42GooglePlayBR SAO~PAULO.', 'Bradesco Cartões', 'Mensagens', '2026-12-27');
  assert.equal(sms.loja, '42GooglePlayBR'); assert.equal(sms.valor, 23.99); assert.equal(sms.final, '1234'); assert.equal(sms.tipo, 'compra');
  const c = (id, extra) => Object.assign({ id, tipo: 'pix_recebido', valor: 0.01, banco: 'Santander', texto: 'PIX recebido', recebida_em: '2026-12-27T18:28:00Z' }, extra);
  assert.deepEqual(E.capturasPendentes({ capturas: [c('a1'), c('a2')] }).map(x => x.id), ['a1'], 'duas cópias: uma só');
  assert.equal(E.capturasPendentes({ capturas: [c('a1', { status: 'lancado' }), c('a2')] }).length, 0, 'cópia de uma já tratada não volta');
  assert.equal(E.capturasPendentes({ capturas: [c('a1'), c('a2', { recebida_em: '2026-12-27T20:00:00Z' })] }).length, 2, 'horas depois é outra');
  const rel = (titulo, bancos) => { const k = E.classificarNoticiaFin(titulo, '', bancos || []); return E.noticiaRelevante({ titulo, tipo: k.tipo }); };
  assert.equal(rel('Mais de 77 mil contribuintes pagaram IPTU de Porto Alegre com desconto', ['Porto']), false);
  assert.equal(rel('FC Porto x Nacional: Dragões procuram manter invencibilidade na Liga', ['Porto']), false);
  assert.equal(rel('Bradesco anuncia novo diretor', ['Bradesco']), false);
  assert.equal(rel('Porto Bank dá cashback no cartão', ['Porto']), true);
  assert.deepEqual(E.classificarNoticiaFin('Desconto em Porto Alegre', '', ['Porto']).bancos, []);
  assert.deepEqual(E.bancosDoApp({ cartoes: [{ nome: 'Porto Visa' }], contas: [] }), ['Porto']);
});

test('Leva 11.2: aprende o cartão pelo final da notificação já lançada', () => {
  const db = { cartoes: [{ id: 'a', nome: 'Bradesco Um', banco: 'Bradesco' }, { id: 'b', nome: 'Bradesco Dois', banco: 'Bradesco' }], contas: [], compras: [{ id: 'k1', cartao_id: 'b' }],
    capturas: [{ id: 'c1', status: 'lancado', lancamento_id: 'k1', final: '1234', banco: 'Bradesco', tipo: 'compra', atualizado_em: '2026-12-28T10:00:00Z' }] };
  const nova = { final: '1234', banco: 'Bradesco', tipo: 'compra' };
  assert.equal(E.destinoCaptura(db, nova, '2026-12-28').cartao_id, 'b');
  assert.equal(E.destinoCaptura(db, Object.assign({}, nova, { final: '9999' }), '2026-12-28').cartao_id, '', 'outro final: não chuta');
  db.compras[0].cartao_id = 'a';
  assert.equal(E.destinoCaptura(db, nova, '2026-12-28').cartao_id, 'a', 'corrigiu o lançamento, aprende o certo');
});

test('Leva 11.3: Pix enviado "pra" alguém traz o nome', () => {
  const r = E.lerNotificacao('Você enviou um Pix de R$ 5,00 pra FULANA DE TAL', 'Pix enviado', 'Bradesco', '2026-12-28');
  assert.deepEqual([r.tipo, r.valor, r.loja], ['pix_enviado', 5, 'FULANA DE TAL']);
});

test('Leva 12: conta dividida em itens, paga no cartão com juros ou na conta', () => {
  const itens = JSON.stringify([{ nome: 'Celular', categoria_id: 'cat-a', valor: 90 }, { nome: 'Internet', categoria_id: 'cat-b', valor: 120 }, { nome: 'TV', categoria_id: 'cat-a', valor: 80 }]);
  const item = { origem: 'recorrente', recorrente_id: 'r1', mes: '2027-01', descricao: 'Operadora · jan/27', valor: 290, vencimento: '2027-01-10', categoria_id: 'cat-a', itens };
  const ids = { conta: 'p', compra: 'k', juros: 'j', despesa: 'd' };
  const q = E.quitacao(item, { forma: 'cartao', cartao_id: 'c', valor_pago: 310, data: '2027-01-08' }, ids);
  assert.equal(q.compras.length, 2); assert.equal(q.compras[0].valor, 290); assert.equal(q.compras[1].valor, 20);
  assert.deepEqual(JSON.parse(q.compras[0].rateio), [{ categoria_id: 'cat-a', valor: 170 }, { categoria_id: 'cat-b', valor: 120 }]);
  assert.match(q.compras[0].obs, /Internet 120,00/);
  const c = E.quitacao(item, { forma: 'conta', conta_id: 'x', data: '2027-01-08' }, ids);
  const l = [c.despesa].concat(c.despesasExtra);
  assert.deepEqual(l.map(d => [d.valor, d.categoria_id]), [[90, 'cat-a'], [120, 'cat-b'], [80, 'cat-a']]);
  assert.equal(new Set(l.map(d => d.id)).size, 3);
  assert.equal(E.itensNoTotal(itens, 300).reduce((s, p) => s + p.valor, 0), 300);
  assert.equal(JSON.parse(E.compraDaRecorrente({ id: 'r1', nome: 'Operadora', valor: 290, dia: 10, itens }, '2027-01', 'z').rateio).length, 2);
});

test('Leva 12.1: compra parcelada na notificação já vem com as parcelas', () => {
  const b = E.lerNotificacao('BRADESCO CARTOES: COMPRA APROVADA NO CARTAO FINAL 1234 EM 31/12/2026 09:54. VALOR DE R$ 804,93 EM 6 X HOTEL EXEMPLO SAO PAULO.', 'Bradesco Cartões', 'Mensagens', '2026-12-31');
  assert.deepEqual([b.valor, b.parcelas, b.loja, b.final], [804.93, 6, 'HOTEL EXEMPLO', '1234']);
  assert.equal(E.lerNotificacao('Compra de R$ 300,00 em 3x sem juros em LOJA EXEMPLO aprovada', 'Compra aprovada', 'Itaú', '2026-12-31').parcelas, 3);
  assert.equal(E.lerNotificacao('Compra no cartão final 5678, de R$ 35,10, em 28/12/26, às 13:05, em RESTAURANTE EXEMPLO, aprovada.', 'Compra aprovada!', 'Santander', '2026-12-28').parcelas, 1);
});

test('Leva 12.1: tira a cidade do fim da loja no SMS do Bradesco', () => {
  const l = t => E.lerNotificacao('BRADESCO CARTOES: COMPRA APROVADA NO CARTAO FINAL 1234 EM 28/12/2026 13:11. VALOR DE R$ 23,79 ' + t + '.', 'Bradesco Cartões', 'Mensagens', '2026-12-28').loja;
  assert.equal(l('DROGARIA EXEMPLO SAO JOSE DO'), 'DROGARIA EXEMPLO');
  assert.equal(l('LOJA EXEMPLO SAO PAULO'), 'LOJA EXEMPLO');
  assert.equal(l('42GooglePlayBR SAO~PAULO'), '42GooglePlayBR');
});
