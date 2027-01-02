// Testa o Code.gs no Node com imitações simples dos serviços do Google (Apps Script).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const vm = require('vm');
const path = require('path');

function criarAmbiente(opts = {}) {
  const props = Object.assign({ CLIENT_ID: 'cid.apps.googleusercontent.com', EMAILS_PERMITIDOS: 'denilson@exemplo.com' }, opts.props || {});
  const cacheMem = {}, fetches = [];
  class Range {
    constructor(sh, r, c, nr, nc) { Object.assign(this, { sh, r, c, nr, nc }); }
    getValues() { const out = []; for (let i = 0; i < this.nr; i++) { const row = []; for (let j = 0; j < this.nc; j++) { const v = (this.sh.data[this.r - 1 + i] || [])[this.c - 1 + j]; row.push(v === undefined ? '' : v); } out.push(row); } return out; }
    setValues(v) { v.forEach(row => row.forEach(x => { if (typeof x === 'string' && x.length > 50000) throw new Error('A entrada contém mais que o limite máximo de 50000 caracteres em uma única célula.'); }));
      v.forEach((row, i) => { const ri = this.r - 1 + i; this.sh.data[ri] = this.sh.data[ri] || []; row.forEach((x, j) => { this.sh.data[ri][this.c - 1 + j] = x; }); }); return this; }
    setFontWeight() { return this; } setBackground() { return this; } setNumberFormat() { return this; }
  }
  class Sheet {
    constructor(name) { this.name = name; this.data = []; }
    getLastRow() { let n = 0; this.data.forEach((r, i) => { if (r && r.some(x => x !== '' && x !== undefined)) n = i + 1; }); return n; }
    getMaxRows() { return 1000; }
    getRange(r, c, nr = 1, nc = 1) { return new Range(this, r, c, nr, nc); }
    setFrozenRows() {}
  }
  const sheets = {}, drv = {};
  const ss = { getId: () => 'ss1', getUrl: () => 'https://docs.google.com/ss1', getSheetByName: n => sheets[n] || null,
    insertSheet: n => (sheets[n] = new Sheet(n)), getSheets: () => Object.values(sheets), deleteSheet: s => delete sheets[s.name] };
  const ctx = {
    console,
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = v; } }) },
    CacheService: { getScriptCache: () => ({ get: k => cacheMem[k] || null, put: (k, v) => { cacheMem[k] = v; } }) },
    Utilities: { computeHmacSha256Signature: (s, k) => require('crypto').createHmac('sha256', k).update(s).digest(), base64DecodeWebSafe: s => Buffer.from(s, 'base64url'), base64EncodeWebSafe: b => Buffer.from(b).toString('base64url'), computeDigest: (_, s) => require('crypto').createHash('sha256').update(s).digest(),
      DigestAlgorithm: { SHA_256: 'sha256' }, getUuid: () => require('crypto').randomUUID(), base64Decode: b => Buffer.from(b, 'base64'), newBlob: (bytes, mime, nome) => ({ bytes, mime, nome, getDataAsString: () => Buffer.from(bytes).toString('utf8') }), formatDate: (d, tz, f) => f.includes('HH') ? d.toISOString() : d.toISOString().slice(0, 10) },
    UrlFetchApp: { fetchAll: function (reqs) { (ctx.__fetchAll = ctx.__fetchAll || []).push(reqs.map(r => r.url)); return reqs.map(r => this.fetch(r.url, r)); }, fetch: (url, o) => {
      if (/news\.google\.com/.test(url)) { (ctx.__rss = ctx.__rss || []).push(url); const x = opts.rss ? opts.rss(url) : '<rss><channel></channel></rss>'; return { getResponseCode: () => 200, getContentText: () => x }; }
      if (/awesomeapi|frankfurter|er-api/.test(url)) { (ctx.__cot = ctx.__cot || []).push(url); const r = opts.cot ? opts.cot(url) : { USDBRL: { bid: '5.4321', create_date: '2026-12-26 10:00:00' }, EURBRL: { bid: '6.10', create_date: '2026-12-26 10:00:00' }, GBPBRL: { bid: '7.2', create_date: '2026-12-26' } };
        return { getResponseCode: () => r.__codigo || 200, getContentText: () => JSON.stringify(r) }; }
      if (/tasks\.googleapis/.test(url)) { const corpo = JSON.parse(o.payload); (ctx.__tasks = ctx.__tasks || []).push({ url, corpo, o }); return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ id: 'tk1', webViewLink: 'https://tasks.google.com/x' }) }; }
      if (/generativelanguage/.test(url)) { const corpo = JSON.parse(o.payload); (ctx.__ia = ctx.__ia || []).push({ url, corpo, o }); const r = opts.ia ? opts.ia(corpo, url) : { candidates: [{ content: { parts: [{ text: '{"tipo":"extrato","itens":[]}' }] } }] };
        return { getResponseCode: () => r.__codigo || 200, getContentText: () => r.__texto != null ? r.__texto : JSON.stringify(r) }; }
      if (/api\.bcb\.gov\.br|gov\.br\/receitafederal/.test(url)) { (ctx.__web = ctx.__web || []).push(url); const r = opts.web ? opts.web(url) : { __codigo: 404, __texto: '' };   // Leva 10
        return { getResponseCode: () => r.__codigo || 200, getContentText: () => r.__texto != null ? r.__texto : JSON.stringify(r) }; }
      if (/milhas/.test(url)) { const corpo = JSON.parse(o.payload); (ctx.__milhas = ctx.__milhas || []).push({ url, corpo, o }); const r = opts.milhas ? opts.milhas(corpo) : { ok: true };
        return { getResponseCode: () => r.__codigo || 200, getContentText: () => r.__texto != null ? r.__texto : JSON.stringify(r) }; }
      fetches.push(url); const tok = decodeURIComponent(url.split('id_token=')[1]); const info = opts.tokens && opts.tokens[tok];
      return { getResponseCode: () => info ? 200 : 400, getContentText: () => JSON.stringify(info || {}) }; } },
    SpreadsheetApp: (() => {   // Leva 7: várias planilhas (a 1ª criada é a "ss1" de sempre)
      const planilhas = {}; let n = 0;
      const nova = () => { const sh = {}; const id = 'ss_u' + (++n); return (planilhas[id] = { getId: () => id, getUrl: () => 'https://docs.google.com/' + id, getSheetByName: x => sh[x] || null,
        insertSheet: x => (sh[x] = new Sheet(x)), getSheets: () => Object.values(sh), deleteSheet: s0 => delete sh[s0.name], __sheets: sh }); };
      planilhas.ss1 = ss; let primeira = true;
      drv.planilhas = planilhas;
      return { create: () => { if (primeira) { primeira = false; return ss; } return nova(); }, openById: id => planilhas[id] || ss };
    })(),
    DriveApp: (() => {
      const pastas = {}, arquivo = { pais: ['ROOT'] };
      const pasta = (id, nome) => pastas[id] || (pastas[id] = { id, nome, filhas: {}, getId: () => id, getName: () => nome,
        getFoldersByName: n => { const f = pastas[id].filhas[n]; return { hasNext: () => !!f, next: () => f }; },
        createFolder: n => (pastas[id].filhas[n] = pasta(id + '/' + n, n)),
        createFile: blob => { drv.arquivos = (drv.arquivos || []).concat([{ pasta: id, nome: blob.nome, mime: blob.mime, bytes: blob.bytes }]); const fid = 'arq' + drv.arquivos.length; return { getId: () => fid, getUrl: () => 'https://drive.google.com/file/d/' + fid, getName: () => blob.nome }; } });
      drv.pastas = pastas; drv.arquivo = arquivo;
      return {
        getFolderById: id => { if (opts.pastaExiste === false) throw new Error('not found'); drv.paiPedido = id; return pasta(id, 'Minhas Finanças'); },
        getFileById: () => ({ getParents: () => { let i = 0; const l = arquivo.pais.map(p => ({ getId: () => p })); return { hasNext: () => i < l.length, next: () => l[i++] }; },
          moveTo: f => { arquivo.pais = [f.getId()]; drv.movida = (drv.movida || 0) + 1; } })
      };
    })(),
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    ScriptApp: { getProjectTriggers: () => (ctx.__gatilhos || []).map(h => ({ getHandlerFunction: () => h })), deleteTrigger: () => {},
      newTrigger: h => ({ timeBased: () => ({ everyHours: n => ({ create: () => { ctx.__gatilhos = (ctx.__gatilhos || []).concat([h]); ctx.__horas = n; } }),
        everyDays: n => ({ atHour: hr => ({ inTimezone: () => ({ create: () => { ctx.__gatilhos = (ctx.__gatilhos || []).concat([h]); ctx.__diario = hr; } }) }) }) }) }),
      getOAuthToken: () => 'tok-oauth' },
    MailApp: { sendEmail: o => { (ctx.__emails = ctx.__emails || []).push(o); } },
    ContentService: { createTextOutput: s => ({ s, setMimeType() { return this; } }), MimeType: { JSON: 'json' } },
    Logger: { log(m) { if (process.env.DBG) console.log('LOG', m); } }
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../gas/Engine.gs'), 'utf8'), ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../gas/Code.gs'), 'utf8'), ctx);
  ctx.__props = props; ctx.__sheets = sheets; ctx.__drive = drv; ctx.__fetches = fetches; ctx.__planilhas = drv.planilhas;
  ctx.post = (body) => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(body) } }).s);
  return ctx;
}
function amb(extra) {
  const fut = String(Math.floor(Date.now() / 1000) + 3600);
  return criarAmbiente(Object.assign({ tokens: {
    'T-OK': { aud: 'cid.apps.googleusercontent.com', email: 'Denilson@exemplo.com', email_verified: 'true', exp: fut },
    'T-OUTRO-APP': { aud: 'outro', email: 'denilson@exemplo.com', email_verified: 'true', exp: fut },
    'T-ESTRANHO': { aud: 'cid.apps.googleusercontent.com', email: 'x@y.com', email_verified: 'true', exp: fut },
    'T-AMIGO': { aud: 'cid.apps.googleusercontent.com', email: 'Amigo@exemplo.com', email_verified: 'true', exp: fut },
    'T-AMIGA': { aud: 'cid.apps.googleusercontent.com', email: 'amiga@exemplo.com', email_verified: 'true', exp: fut } } }, extra || {}));
}
const ts = (s = 5) => new Date(Date.now() + s * 1000).toISOString();

test('Engine.gs é a mesma cópia do docs/engine.js', () => {
  assert.equal(fs.readFileSync(path.join(__dirname, '../gas/Engine.gs'), 'utf8'), fs.readFileSync(path.join(__dirname, '../docs/engine.js'), 'utf8'));
});

test('setup cria as abas, cabeçalhos, tabelas fiscais e configuração; rodar de novo não duplica', () => {
  const g = amb();
  g.setup();
  assert.deepEqual(Object.keys(g.__sheets).sort(), ['Aumentos', 'Boloes', 'Capturas', 'Cartoes', 'Categorias', 'Compras', 'Config', 'Contas', 'Contas_a_Pagar', 'Despesas', 'Emprestimo_Pagtos', 'Emprestimos', 'Faturas', 'Importacoes', 'Investimentos', 'Investimentos_Movimentos', 'Movimentos', 'Pessoas', 'Pessoas_Lancamentos', 'Receitas_Avulsas', 'Recorrentes', 'Regras_Categoria', 'Rodizios', 'Rubricas', 'Tabelas_Fiscais']);
  assert.equal(g.__props.PLANILHA_ID, 'ss1');
  const r = g.post({ token: 'T-OK', acao: 'pull' });
  assert.equal(r.ok, true);
  assert.equal(r.dados.tabelas_fiscais.length, 6);
  const ir = r.dados.tabelas_fiscais.find(t => t.tipo === 'irpf');
  assert.equal(JSON.parse(ir.dados).simplificado, 607.2);
  assert.equal(r.dados.config.find(c => c.id === 'regime_prev').valor, 'rpps');
  assert.equal(r.dados.config.find(c => c.id === 'margem_pct').valor, '35');   // config.valor fica como texto
  g.setup();
  assert.equal(g.post({ token: 'T-OK', acao: 'pull' }).dados.tabelas_fiscais.length, 6);
});

test('setup recusa planilha com colunas fora de ordem e aceita coluna nova no fim', () => {
  const g = amb(); g.setup();
  g.__sheets.Aumentos.data[0][1] = 'pct';
  assert.throws(() => g.setup(), /Não mexa na ordem/);
  g.__sheets.Aumentos.data[0][1] = 'data';
  g.TABELAS.aumentos.push('coluna_nova');
  g.setup();
  assert.equal(g.__sheets.Aumentos.data[0].slice(-1)[0], 'coluna_nova');
});

test('login: sem token, token ruim, outro app, e-mail não permitido', () => {
  const g = amb(); g.setup();
  assert.equal(g.post({ acao: 'pull' }).erro, 'sem_login');
  assert.equal(g.post({ token: 'T-RUIM', acao: 'pull' }).erro, 'login_invalido');
  assert.equal(g.post({ token: 'T-OUTRO-APP', acao: 'pull' }).erro, 'login_invalido');
  const x = g.post({ token: 'T-ESTRANHO', acao: 'pull' });
  assert.equal(x.erro, 'sem_permissao');
  assert.match(x.mensagem, /x@y\.com/);
  assert.equal(g.post({ token: 'T-OK', acao: 'ping' }).email, 'denilson@exemplo.com');
});

test('login fica em cache', () => {
  const g = amb(); g.setup();
  g.post({ token: 'T-OK', acao: 'ping' }); g.post({ token: 'T-OK', acao: 'ping' });
  assert.equal(g.__fetches.length, 1);
});

test('toda resposta traz VERSAO_API (inclusive erro) e ação desconhecida avisa servidor desatualizado', () => {
  const g = amb(); g.setup();
  assert.equal(g.post({ token: 'T-OK', acao: 'ping' }).versao, g.VERSAO_API);
  const r = g.post({ token: 'T-OK', acao: 'acao_que_nao_existe' });
  assert.equal(r.erro, 'acao_invalida');
  assert.equal(r.versao, g.VERSAO_API);
  assert.match(r.mensagem, /desatualizado/);
  assert.equal(JSON.parse(g.doGet().s).versao, g.VERSAO_API);
});

test('push grava rubrica, empréstimo e receita; tipos certos na volta; pull "desde" traz só o novo', () => {
  const g = amb(); g.setup();
  const desde = new Date(Date.now() + 1000).toISOString(), t1 = ts();
  const r = g.post({ token: 'T-OK', acao: 'push', ops: [
    { tabela: 'rubricas', registro: { id: 'r1', nome: 'Vencimento', tipo: 'provento', forma: 'fixo', valor: 8123.45, base_pct: true, reajusta: true, incide_prev: true, incide_ir: true, inicio: '2026-01-01', atualizado_em: t1 } },
    { tabela: 'emprestimos', registro: { id: 'e1', tipo: 'consignado', credor: 'Banco', valor: 20000, parcelas: 48, parcela_valor: 600, primeira: '2026-01-05', em_folha: true, atualizado_em: t1 } },
    { tabela: 'receitas', registro: { id: 'h1', data: '2026-12-10', descricao: 'Honorários', valor: 1500, parte_pct: 50, carne_leao: true, atualizado_em: t1 } }
  ] });
  assert.equal(r.gravados, 3);
  const p = g.post({ token: 'T-OK', acao: 'pull', desde });
  assert.equal(p.dados.rubricas[0].valor, 8123.45);
  assert.equal(p.dados.rubricas[0].incide_ir, true);
  assert.equal(p.dados.rubricas[0].deduz_ir, false);
  assert.equal(p.dados.emprestimos[0].em_folha, true);
  assert.equal(p.dados.receitas[0].parte_pct, 50);
  assert.equal(p.dados.tabelas_fiscais.length, 0);
});

test('vale a alteração mais recente; a mais velha é ignorada', () => {
  const g = amb(); g.setup();
  const t1 = ts(5), t0 = ts(2), t2 = ts(9);
  g.post({ token: 'T-OK', acao: 'push', ops: [{ tabela: 'aumentos', registro: { id: 'a1', data: '2026-11-01', pct: 5, atualizado_em: t1 } }] });
  const velho = g.post({ token: 'T-OK', acao: 'push', ops: [{ tabela: 'aumentos', registro: { id: 'a1', data: '2026-11-01', pct: 9, atualizado_em: t0 } }] });
  assert.equal(velho.ignorados, 1);
  g.post({ token: 'T-OK', acao: 'push', ops: [{ tabela: 'aumentos', registro: { id: 'a1', data: '2026-11-01', pct: 6, atualizado_em: t2 } }] });
  const a = g.post({ token: 'T-OK', acao: 'pull' }).dados.aumentos;
  assert.equal(a.length, 1);
  assert.equal(a[0].pct, 6);
});

test('validação: data, número, tipo e tabela inválidos voltam com o motivo', () => {
  const g = amb(); g.setup();
  const push = (tabela, registro) => g.post({ token: 'T-OK', acao: 'push', ops: [{ tabela, registro: Object.assign({ id: 'x', atualizado_em: ts() }, registro) }] });
  assert.match(push('aumentos', { data: '01/11/2026', pct: 5 }).mensagem, /Data inválida em data/);
  assert.match(push('aumentos', { data: '2026-11-01', pct: 'cinco' }).mensagem, /Número inválido em pct/);
  assert.match(push('emprestimos', { tipo: 'agiota' }).mensagem, /Valor inválido em tipo/);
  assert.match(push('bancos', {}).mensagem, /Tabela inválida/);
  assert.match(push('tabelas_fiscais', { tipo: 'irpf', vigencia: '2027-01-01', dados: '{quebrado' }).mensagem, /dados inválidos/);
  assert.equal(push('aumentos', { excluido: true, data: 'lixo' }).ok, true);   // exclusão passa mesmo com campo velho ruim
});

test('JSON grande é enxugado para caber na célula (limite de 50.000 caracteres)', () => {
  const g = amb(); g.setup();
  const faixas = Array.from({ length: 4000 }, (_, i) => ({ ate: i * 10, aliq: 1, deduzir: 0, obs: 'x'.repeat(40) }));
  const r = g.post({ token: 'T-OK', acao: 'push', ops: [{ tabela: 'tabelas_fiscais', registro: { id: 'big', tipo: 'irpf', vigencia: '2030-01-01', dados: JSON.stringify({ faixas }), atualizado_em: ts() } }] });
  assert.equal(r.ok, true);
  const t = g.post({ token: 'T-OK', acao: 'pull' }).dados.tabelas_fiscais.find(x => x.id === 'big');
  assert.ok(t.dados.length <= 48000);
  assert.ok(JSON.parse(t.dados).faixas.length > 100);
});

test('sem planilha: erro claro pedindo setup', () => {
  const g = amb();
  const r = g.post({ token: 'T-OK', acao: 'pull' });
  assert.equal(r.erro, 'sem_planilha');
  assert.match(r.mensagem, /setup/);
});

test('setup põe a planilha na pasta pai do Drive (uma vez só) e subpastas nascem dentro dela', () => {
  const g = amb(); g.setup();
  assert.equal(g.__drive.paiPedido, '1CTGcH6iUfOkiI-dJ5kz1sSyXjuVABr4v');
  assert.deepEqual(g.__drive.arquivo.pais, ['1CTGcH6iUfOkiI-dJ5kz1sSyXjuVABr4v']);
  g.setup();
  assert.equal(g.__drive.movida, 1);
  const sub = g.subpasta_('Extratos');
  assert.equal(sub.getId(), '1CTGcH6iUfOkiI-dJ5kz1sSyXjuVABr4v/Extratos');
  assert.equal(g.subpasta_('Extratos'), sub);   // não duplica
});

test('PASTA_DRIVE troca a pasta pai; pasta inexistente não derruba o setup', () => {
  const g = amb({ props: { PASTA_DRIVE: 'OUTRA' } }); g.setup();
  assert.equal(g.__drive.paiPedido, 'OUTRA');
  const h = amb({ pastaExiste: false });
  assert.doesNotThrow(() => h.setup());
  assert.throws(() => h.subpasta_('X'), /Não consegui abrir a pasta/);
});

// ---------------------------------------------------------------- Leva 2
const MILHAS = { MILHAS_URL: 'https://script.google.com/macros/s/milhas/exec', MILHAS_TOKEN: 'tok-secreto-123456789012345' };

test('Leva 2: cartões com as mesmas colunas do Milhas + limite e dias no fim; compras e faturas', () => {
  const g = amb(); g.setup();
  assert.deepEqual(JSON.parse(JSON.stringify(g.TABELAS.cartoes.slice(31, 34))), ['limite_total', 'dia_fechamento', 'dia_vencimento']);
  assert.equal(g.TABELAS.cartoes.indexOf('gastos'), 30);
  const t = ts();
  const r = g.post({ token: 'T-OK', acao: 'push', ops: [
    { tabela: 'cartoes', registro: { id: 'cc1', nome: 'Nubank', final: '1234', limite_total: 10000, dia_fechamento: 3, dia_vencimento: 10, atualizado_em: t } },
    { tabela: 'compras', registro: { id: 'k1', data: '2026-12-05', descricao: 'TV', valor: 1200, parcelas: 3, cartao_id: 'cc1', origem: 'manual', atualizado_em: t } },
    { tabela: 'faturas', registro: { id: 'cc1|2027-01', cartao_id: 'cc1', mes: '2027-01', paga: true, pago_valor: 400, pago_em: '2027-01-08', atualizado_em: t } }] });
  assert.equal(r.gravados, 3);
  const d = g.post({ token: 'T-OK', acao: 'pull' }).dados;
  assert.equal(d.cartoes[0].dia_fechamento, 3);
  assert.equal(d.faturas[0].paga, true);
  assert.equal(d.compras[0].parcelas, 3);
});

test('Leva 2: validação de fatura e compra', () => {
  const g = amb(); g.setup();
  const push = (tabela, registro) => g.post({ token: 'T-OK', acao: 'push', ops: [{ tabela, registro: Object.assign({ id: 'x', atualizado_em: ts() }, registro) }] });
  assert.match(push('faturas', { cartao_id: 'c', mes: '01/2027' }).mensagem, /Mês da fatura/);
  assert.match(push('compras', { data: '2026-12-01', valor: 0 }).mensagem, /Compra sem valor/);
});

test('Milhas: sem MILHAS_URL/MILHAS_TOKEN avisa como configurar', () => {
  const g = amb(); g.setup();
  const r = g.post({ token: 'T-OK', acao: 'milhas_sync' });
  assert.equal(r.erro, 'sem_milhas');
  assert.match(r.mensagem, /gerarTokenMilhas/);
});

test('Milhas: envia só o cadastro básico + gastos por mês de fatura, com a senha da integração', () => {
  const g = amb({ props: MILHAS, milhas: () => ({ ok: true, gravados: 1 }) }); g.setup();
  const t = ts();
  g.post({ token: 'T-OK', acao: 'push', ops: [
    { tabela: 'cartoes', registro: { id: 'cc1', nome: 'Nubank', banco: 'Nu', final: '1234', cor: '#333', limite_total: 9000, dia_fechamento: 3, dia_vencimento: 10, anuidade: 999, atualizado_em: t } },
    { tabela: 'cartoes', registro: { id: 'cc2', nome: 'Apagado', excluido: true, atualizado_em: t } },
    { tabela: 'compras', registro: { id: 'k1', data: '2026-12-05', descricao: 'TV', valor: 1200, parcelas: 3, cartao_id: 'cc1', atualizado_em: t } }] });
  const r = g.post({ token: 'T-OK', acao: 'milhas_sync' });
  assert.equal(r.ok, true);
  assert.equal(r.enviados, 1);
  const c = g.__milhas[0].corpo;
  assert.equal(c.acao, 'fin_sync');
  assert.equal(c.fin_token, MILHAS.MILHAS_TOKEN);
  assert.deepEqual(JSON.parse(JSON.stringify(Object.keys(c.cartoes[0]).sort())), ['banco', 'bloqueado', 'cancelado_em', 'cor', 'final', 'funcao', 'gastos', 'id', 'inativo', 'nome', 'recebido_em', 'status_em', 'validade_mes']);
  assert.deepEqual(JSON.parse(JSON.stringify(c.cartoes[0].gastos)), { '2027-01': 400, '2027-02': 400, '2027-03': 400 });
  assert.equal(c.cartoes[0].anuidade, undefined);    // anuidade é do Milhas
});

test('Milhas: erros do Milhas voltam com o motivo (desatualizado, sem resposta, senha errada)', () => {
  let resp = { ok: false, erro: 'acao_invalida' };
  const g = amb({ props: MILHAS, milhas: () => resp }); g.setup();
  g.post({ token: 'T-OK', acao: 'push', ops: [{ tabela: 'cartoes', registro: { id: 'cc1', nome: 'X', atualizado_em: ts() } }] });
  assert.match(g.post({ token: 'T-OK', acao: 'milhas_sync' }).mensagem, /1\.20\.0/);
  resp = { __texto: '<html>erro</html>', __codigo: 500 };
  assert.match(g.post({ token: 'T-OK', acao: 'milhas_sync' }).mensagem, /não respondeu \(HTTP 500\)/);
  resp = { ok: false, erro: 'fin_token', mensagem: 'Senha da integração inválida.' };
  assert.match(g.post({ token: 'T-OK', acao: 'milhas_sync' }).mensagem, /Senha da integração/);
});

test('Milhas: traz os cartões que já existem lá', () => {
  const g = amb({ props: MILHAS, milhas: (c) => c.acao === 'fin_cartoes' ? { ok: true, cartoes: [{ id: 'ca_1', nome: 'C6 Carbon', final: '9999' }] } : { ok: true } }); g.setup();
  const r = g.post({ token: 'T-OK', acao: 'milhas_cartoes' });
  assert.equal(r.cartoes[0].nome, 'C6 Carbon');
});

test('gerarTokenMilhas cria senha longa e guarda em MILHAS_TOKEN', () => {
  const g = amb(); const t = g.gerarTokenMilhas();
  assert.ok(t.length >= 60);
  assert.equal(g.__props.MILHAS_TOKEN, t);
});

// ---------------------------------------------------------------- Leva 3
test('Leva 3: setup traz a tabela salarial Nível Médio (LC 815/2026) e o RPPS cortando centavos', () => {
  const g = amb(); g.setup();
  const t = g.post({ token: 'T-OK', acao: 'pull' }).dados.tabelas_fiscais;
  const sal = JSON.parse(t.find(x => x.tipo === 'salarial').dados);
  assert.equal(sal.nome, 'Nível Médio');
  assert.equal(sal.refs['R-07'], 4298.1);
  assert.equal(JSON.parse(t.find(x => x.tipo === 'prev_rpps').dados).arred, 'truncar');
});

test('Leva 3: rubricas com bases, quantidade e anexos; formas novas aceitas', () => {
  const g = amb(); g.setup();
  const r = g.post({ token: 'T-OK', acao: 'push', ops: [
    { tabela: 'rubricas', registro: { id: 'q', nome: 'Quinquênio', tipo: 'provento', forma: 'quinquenio', bases: ['prev', 'ir'], inicio: '2026-01-01', atualizado_em: ts() } },
    { tabela: 'rubricas', registro: { id: 'he', nome: 'Hora extra', tipo: 'provento', forma: 'hora_extra', valor: 50, quantidade: 10, bases: [], anexos: [{ id: 'a1', nome: 'portaria.pdf', url: 'u' }], inicio: '2026-11-01', fim: '2026-11-30', atualizado_em: ts() } }] });
  assert.equal(r.gravados, 2);
  const d = g.post({ token: 'T-OK', acao: 'pull' }).dados.rubricas;
  assert.deepEqual(JSON.parse(d.find(x => x.id === 'q').bases), ['prev', 'ir']);
  assert.equal(d.find(x => x.id === 'he').quantidade, 10);
  assert.equal(JSON.parse(d.find(x => x.id === 'he').anexos)[0].nome, 'portaria.pdf');
  assert.match(g.post({ token: 'T-OK', acao: 'push', ops: [{ tabela: 'rubricas', registro: { id: 'x', forma: 'magica', atualizado_em: ts() } }] }).mensagem, /forma/);
});

test('Leva 3: upload de portaria vai para a subpasta Portarias da pasta pai; tipo e tamanho conferidos', () => {
  const g = amb(); g.setup();
  const r = g.post({ token: 'T-OK', acao: 'upload', pasta: 'portarias', nome: 'Portaria 123.pdf', mime: 'application/pdf', base64: Buffer.from('%PDF-1.4 teste').toString('base64') });
  assert.equal(r.ok, true);
  assert.equal(r.anexo.nome, 'Portaria 123.pdf');
  assert.equal(g.__drive.arquivos[0].pasta, '1CTGcH6iUfOkiI-dJ5kz1sSyXjuVABr4v/Portarias');
  assert.match(g.post({ token: 'T-OK', acao: 'upload', mime: 'application/zip', base64: 'AAAA' }).mensagem, /PDF ou imagem/);
  assert.match(g.post({ token: 'T-OK', acao: 'upload', mime: 'image/png', base64: 'A'.repeat(15 * 1024 * 1024) }).mensagem, /10 MB/);
  assert.equal(g.post({ acao: 'upload', mime: 'image/png', base64: 'AAAA' }).erro, 'sem_login');
});

test('Leva 3.2: contas correntes e empréstimo ligado à conta', () => {
  const g = amb(); g.setup();
  const r = g.post({ token: 'T-OK', acao: 'push', ops: [
    { tabela: 'contas', registro: { id: 'k1', banco: 'Bradesco', limite_especial: 2000, juros_am: 7.9, dia_cobranca: 5, dias_sem_juros: 10, iof_dia: 0.0082, iof_adicional: 0.38, saldo: -150.5, saldo_em: '2026-12-13', atualizado_em: ts() } },
    { tabela: 'emprestimos', registro: { id: 'e1', tipo: 'consignado', credor: 'Bradesco', conta_id: 'k1', parcelas: 41, parcela_valor: 305.43, primeira: '2024-09-01', em_folha: true, atualizado_em: ts() } }] });
  assert.equal(r.gravados, 2);
  const d = g.post({ token: 'T-OK', acao: 'pull' }).dados;
  assert.equal(d.contas[0].saldo, -150.5);
  assert.equal(d.contas[0].iof_dia, 0.0082);
  assert.equal(d.emprestimos[0].conta_id, 'k1');
  assert.match(g.post({ token: 'T-OK', acao: 'push', ops: [{ tabela: 'contas', registro: { id: 'k2', saldo_em: '13/12/2026', atualizado_em: ts() } }] }).mensagem, /saldo_em/);
});

test('Leva 3.3: bloqueio e validade do cartão vão para o Milhas e voltam de lá (vale quem mudou por último)', () => {
  const antigo = new Date(Date.now() - 3600e3).toISOString(), recente = new Date(Date.now() - 1000).toISOString();
  let resposta = null;
  const g = amb({ props: MILHAS, milhas: (c) => resposta(c) }); g.setup();
  assert.deepEqual(JSON.parse(JSON.stringify(g.TABELAS.cartoes.slice(34, 39))), ['bloqueado', 'recebido_em', 'validade_mes', 'status_em', 'funcao']);
  const t = new Date(Date.now() - 60000).toISOString();
  g.post({ token: 'T-OK', acao: 'push', ops: [
    { tabela: 'cartoes', registro: { id: 'cc1', nome: 'Nubank', bloqueado: true, recebido_em: '2026-12-20', validade_mes: '2031-08', status_em: antigo, limite_total: 5000, dia_fechamento: 3, dia_vencimento: 10, atualizado_em: t } },
    { tabela: 'cartoes', registro: { id: 'cc2', nome: 'XP', bloqueado: false, validade_mes: '2030-01', status_em: recente, atualizado_em: t } }] });
  // o Milhas responde com a situação dele: cc1 desbloqueado lá depois (mais novo); cc2 mais velho lá (fica o daqui)
  resposta = (c) => ({ ok: true, gravados: 1, situacao: [
    { id: 'cc1', bloqueado: false, recebido_em: '', validade_mes: '2031-09', status_em: recente },
    { id: 'cc2', bloqueado: true, recebido_em: '2026-01-01', validade_mes: '2029-01', status_em: antigo },
    { id: 'nao_existe', bloqueado: true, status_em: recente }] });
  const r = g.post({ token: 'T-OK', acao: 'milhas_sync' });
  assert.equal(r.ok, true); assert.equal(r.atualizados, 1);
  const enviado = g.__milhas[0].corpo.cartoes.find(c => c.id === 'cc1');
  assert.equal(enviado.bloqueado, true); assert.equal(enviado.validade_mes, '2031-08'); assert.equal(enviado.status_em, antigo);
  const cs = g.post({ token: 'T-OK', acao: 'pull' }).dados.cartoes, k = (id) => cs.find(c => c.id === id);
  assert.equal(k('cc1').bloqueado, false); assert.equal(k('cc1').validade_mes, '2031-09'); assert.equal(k('cc1').status_em, recente); assert.equal(k('cc1').limite_total, 5000);
  assert.equal(k('cc2').bloqueado, false); assert.equal(k('cc2').validade_mes, '2030-01');
  // "Trazer do Minhas Milhas" também aplica a situação mais nova
  const novissimo = new Date().toISOString();
  resposta = (c) => ({ ok: true, cartoes: [{ id: 'cc2', nome: 'XP', bloqueado: true, recebido_em: '2026-12-26', validade_mes: '2033-03', status_em: novissimo }] });
  assert.equal(g.post({ token: 'T-OK', acao: 'milhas_cartoes' }).atualizados, 1);
  const x = g.post({ token: 'T-OK', acao: 'pull' }).dados.cartoes.find(c => c.id === 'cc2');
  assert.equal(x.bloqueado, true); assert.equal(x.recebido_em, '2026-12-26'); assert.equal(x.validade_mes, '2033-03');
});

test('Leva 3.4: função do cartão (crédito, débito, múltiplo) — validada e trazida do Milhas quando mais nova', () => {
  const antigo = new Date(Date.now() - 3600e3).toISOString(), recente = new Date(Date.now() - 1000).toISOString();
  const g = amb({ props: MILHAS, milhas: () => ({ ok: true, gravados: 0, situacao: [{ id: 'cc1', funcao: 'multiplo', bloqueado: false, status_em: recente }] }) }); g.setup();
  const push = (r) => g.post({ token: 'T-OK', acao: 'push', ops: [{ tabela: 'cartoes', registro: Object.assign({ atualizado_em: new Date(Date.now() - 60000).toISOString() }, r) }] });
  assert.match(push({ id: 'x', nome: 'X', funcao: 'pix' }).mensagem, /Valor inválido em funcao/);
  push({ id: 'cc1', nome: 'Itaú', funcao: 'credito', status_em: antigo });
  push({ id: 'cc2', nome: 'Conta', funcao: 'debito' });
  assert.equal(g.post({ token: 'T-OK', acao: 'milhas_sync' }).atualizados, 1);
  assert.equal(g.__milhas[0].corpo.cartoes.find(c => c.id === 'cc2').funcao, 'debito');
  assert.equal(g.post({ token: 'T-OK', acao: 'pull' }).dados.cartoes.find(c => c.id === 'cc1').funcao, 'multiplo');
});

// ---------------------------------------------------------------- Leva 3.5: várias moedas
test('Leva 3.5: conta multimoeda, cartão ligado à conta e compra em dólar', () => {
  const g = amb(); g.setup();
  const r = g.post({ token: 'T-OK', acao: 'push', ops: [
    { tabela: 'contas', registro: { id: 'w', banco: 'Wise', tipo: 'virtual', moeda: 'BRL', saldo: 12.5, saldos_moedas: [{ moeda: 'USD', valor: 120.35 }, { moeda: 'EUR', valor: 40 }], atualizado_em: ts() } },
    { tabela: 'cartoes', registro: { id: 'cw', nome: 'Wise', funcao: 'debito', conta_id: 'w', atualizado_em: ts() } },
    { tabela: 'compras', registro: { id: 'k', data: '2026-12-20', descricao: 'Jantar NY', valor: 281.04, moeda: 'USD', valor_moeda: 50, cotacao: 5.43, iof_pct: 3.5, parcelas: 1, cartao_id: 'cw', atualizado_em: ts() } }] });
  assert.equal(r.gravados, 3);
  const d = g.post({ token: 'T-OK', acao: 'pull' }).dados;
  assert.deepEqual(JSON.parse(d.contas[0].saldos_moedas), [{ moeda: 'USD', valor: 120.35 }, { moeda: 'EUR', valor: 40 }]);
  assert.equal(d.cartoes[0].conta_id, 'w');
  assert.equal(d.compras[0].valor_moeda, 50);
  assert.equal(d.compras[0].moeda, 'USD');
  assert.match(g.post({ token: 'T-OK', acao: 'push', ops: [{ tabela: 'contas', registro: { id: 'x', moeda: 'dolar', atualizado_em: ts() } }] }).mensagem, /Moeda inválida/);
});

test('Leva 3.5: cotações pelo servidor (AwesomeAPI) com cache', () => {
  const g = amb(); g.setup();
  const r = g.post({ token: 'T-OK', acao: 'cotacoes', moedas: ['USD', 'EUR', 'BRL', 'xx'] });
  assert.equal(r.ok, true);
  assert.equal(r.cotacoes.USD.valor, 5.4321);
  assert.equal(r.cotacoes.EUR.em, '2026-12-26');
  assert.match(g.__cot[0], /USD-BRL,EUR-BRL$/);
  g.post({ token: 'T-OK', acao: 'cotacoes', moedas: ['EUR', 'USD'] });
  assert.equal(g.__cot.length, 1);    // veio do cache
  const h = amb({ cot: () => ({ __codigo: 429 }) }); h.setup();
  const erro = h.post({ token: 'T-OK', acao: 'cotacoes', moedas: ['USD'] }).mensagem;
  assert.match(erro, /Informe à mão/);
  assert.match(erro, /AwesomeAPI \(HTTP 429\).*Frankfurter.*ExchangeRate/);   // tentou as 3 fontes
});

test('Leva 3.6: se a AwesomeAPI falhar, busca no Frankfurter (BCE) e completa no ExchangeRate-API', () => {
  const g = amb({ cot: (url) => /awesomeapi/.test(url) ? { __codigo: 429 } : /frankfurter/.test(url) ? { date: '2026-12-24', rates: { USD: 0.2, EUR: 0.16 } } : { time_last_update_unix: 1798300000, rates: { GBP: 0.125 } } });
  g.setup();
  const r = g.post({ token: 'T-OK', acao: 'cotacoes', moedas: ['USD', 'EUR', 'GBP'] });
  assert.equal(r.cotacoes.USD.valor, 5);
  assert.equal(r.cotacoes.USD.fonte, 'Frankfurter (BCE)');
  assert.equal(r.cotacoes.EUR.valor, 6.25);
  assert.equal(r.cotacoes.GBP.valor, 8);
  assert.equal(r.cotacoes.GBP.fonte, 'ExchangeRate-API');
});

test('Leva 3.6: setup liga o gatilho de 6 em 6 horas (sem duplicar) e ele grava as cotações das moedas em uso', () => {
  const g = amb(); g.setup(); g.setup();
  assert.deepEqual(g.__gatilhos.slice().sort(), ['atualizarCotacoesAgora', 'lembretesDiarios'], 'cada gatilho uma vez só');
  assert.equal(g.__horas, 6);
  g.post({ token: 'T-OK', acao: 'push', ops: [{ tabela: 'contas', registro: { id: 'w', banco: 'Wise', tipo: 'virtual', moeda: 'BRL', saldo: 0, saldos_moedas: JSON.stringify([{ moeda: 'USD', valor: 1 }, { moeda: 'GBP', valor: 1 }, { moeda: 'EUR', valor: 1 }]), atualizado_em: ts() } }] });
  assert.equal(g.atualizarCotacoesAgora().atualizadas, 3);
  const c = JSON.parse(g.post({ token: 'T-OK', acao: 'pull' }).dados.config.find(x => x.id === 'cotacoes').valor);
  assert.equal(c.USD.valor, 5.4321);
  assert.equal(c.GBP.valor, 7.2);
  assert.equal(c.EUR.fonte, 'AwesomeAPI');
});

test('Leva 4: setup semeia as categorias padrão uma vez; compra importada (crédito negativo, mês da fatura, pessoa) é aceita', () => {
  const g = amb(); g.setup(); g.setup();
  const cats = g.post({ token: 'T-OK', acao: 'pull' }).dados.categorias;
  assert.equal(cats.length, 28);
  assert.ok(cats.find(c => c.id === 'cat-maquininha' && c.nome === 'Empréstimo de maquininha'));
  const r = g.post({ token: 'T-OK', acao: 'push', ops: [
    { tabela: 'pessoas', registro: { id: 'p1', nome: 'Mãe', atualizado_em: ts() } },
    { tabela: 'compras', registro: { id: 'k1', data: '2026-04-22', descricao: 'MP *ELITE', valor: 2024, parcelas: 4, cartao_id: 'c', fatura_mes: '2026-12', parcela_ini: 7, parcela_total: 10, tipo: 'compra', categoria_id: 'cat-maquininha', pessoa_id: 'p1', pessoa_valor: 2024, chave: 'x', atualizado_em: ts() } },
    { tabela: 'compras', registro: { id: 'k2', data: '2026-11-04', descricao: 'REVERSAO', valor: -550.27, parcelas: 1, cartao_id: 'c', tipo: 'credito', atualizado_em: ts() } },
    { tabela: 'pessoa_lanc', registro: { id: 'l1', pessoa_id: 'p1', data: '2026-12-20', tipo: 'recebi', valor: 300, atualizado_em: ts() } }] });
  assert.equal(r.ok, true, r.mensagem);
  const d = g.post({ token: 'T-OK', acao: 'pull' }).dados;
  assert.equal(d.compras.find(k => k.id === 'k2').valor, -550.27);
  assert.equal(d.compras.find(k => k.id === 'k1').parcela_ini, 7);
  assert.equal(String(d.compras.find(k => k.id === 'k1').fatura_mes), '2026-12');
  const ruim = g.post({ token: 'T-OK', acao: 'push', ops: [{ tabela: 'compras', registro: { id: 'k3', data: '2026-11-04', descricao: 'x', valor: -5, parcelas: 1, cartao_id: 'c', tipo: 'compra', atualizado_em: ts() } }] });
  assert.equal(ruim.ok, false);
});

test('Leva 4: appsscript.json pede a permissão de gatilhos (cotações automáticas) e as demais', () => {
  const m = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '../gas/appsscript.json'), 'utf8'));
  ['spreadsheets', 'drive', 'script.external_request', 'script.scriptapp'].forEach(s => assert.ok(m.oauthScopes.includes('https://www.googleapis.com/auth/' + s), s));
});

test('Leva 4.2: despesa paga fora do cartão e compra com imposto de renda; tipo de IR inválido é recusado', () => {
  const g = amb(); g.setup();
  const r = g.post({ token: 'T-OK', acao: 'push', ops: [
    { tabela: 'despesas', registro: { id: 'd1', data: '2026-05-10', descricao: 'Consulta', valor: 450, ir_tipo: 'saude', ir_prestador: 'Dra. Ana', ir_doc: '111.444.777-35', ir_beneficiario: 'Eu', ir_anexo: { id: 'f', url: 'u', nome: 'recibo.pdf' }, atualizado_em: ts() } },
    { tabela: 'compras', registro: { id: 'k1', data: '2026-05-10', descricao: 'CLINICA', valor: 300, parcelas: 1, cartao_id: 'c', tipo: 'compra', ir_tipo: 'saude', atualizado_em: ts() } }] });
  assert.equal(r.ok, true, r.mensagem);
  const d = g.post({ token: 'T-OK', acao: 'pull' }).dados;
  assert.equal(JSON.parse(d.despesas[0].ir_anexo).nome, 'recibo.pdf');
  assert.equal(d.compras[0].ir_tipo, 'saude');
  assert.equal(g.post({ token: 'T-OK', acao: 'push', ops: [{ tabela: 'despesas', registro: { id: 'd2', data: '2026-05-10', descricao: 'x', valor: 1, ir_tipo: 'academia', atualizado_em: ts() } }] }).ok, false);
});

test('Leva 5.2: leitura pela IA — chave só nas Propriedades, modelo configurável, JSON com cercas', () => {
  const g = amb({ ia: () => ({ candidates: [{ content: { parts: [{ text: '```json\n{"tipo":"fatura","vencimento":"2027-01-10","itens":[]}\n```' }] } }] }) }); g.setup();
  assert.match(g.post({ token: 'T-OK', acao: 'ia_ler', mime: 'application/pdf', base64: 'AAAA' }).mensagem, /GEMINI_KEY/);
  g.__props.GEMINI_KEY = 'k-teste';
  const r = g.post({ token: 'T-OK', acao: 'ia_ler', mime: 'application/pdf', base64: 'AAAA', nome: 'x.pdf', tipo: 'fatura' });
  assert.equal(r.ok, true); assert.equal(r.leitura.tipo, 'fatura'); assert.equal(r.leitura.vencimento, '2027-01-10');
  const chamada = g.__ia[0];
  assert.match(chamada.url, /models\/gemini-flash-latest:generateContent/);
  assert.equal(chamada.o.headers['x-goog-api-key'], 'k-teste'); assert.ok(!/k-teste/.test(chamada.url), 'a chave não vai na URL');
  assert.equal(chamada.corpo.contents[0].parts[0].inline_data.mime_type, 'application/pdf');
  assert.match(chamada.corpo.contents[0].parts[1].text, /FATURA DE CARTÃO/);
  g.__props.GEMINI_MODEL = 'outro-modelo';
  g.post({ token: 'T-OK', acao: 'ia_ler', texto: 'data;valor', nome: 'a.csv' });
  assert.match(g.__ia[1].url, /outro-modelo/); assert.match(g.__ia[1].corpo.contents[0].parts[0].text, /data;valor/);
  assert.match(g.post({ token: 'T-OK', acao: 'ia_ler', mime: 'application/zip', base64: 'AAAA' }).mensagem, /PDF, foto/);
  const h = amb({ ia: () => ({ __codigo: 404, error: { message: 'model not found' } }) }); h.setup(); h.__props.GEMINI_KEY = 'k';
  assert.match(h.post({ token: 'T-OK', acao: 'ia_ler', mime: 'image/png', base64: 'AAAA' }).mensagem, /404.*GEMINI_MODEL/);
});

test('Leva 5.2: bolões e movimento tipo bolão passam na validação', () => {
  const g = amb(); g.setup();
  const r = g.post({ token: 'T-OK', acao: 'push', ops: [{ tabela: 'boloes', registro: { id: 'b1', nome: 'Mega da Virada', data: '2026-12-18', participantes: '[]', encerrado: false, atualizado_em: ts() } },
    { tabela: 'movimentos', registro: { id: 'm1', conta_id: 'c', data: '2026-12-18', descricao: 'PIX', valor: 15, tipo: 'bolao', bolao_id: 'b1', atualizado_em: ts() } }] });
  assert.equal(r.ok, true, r.mensagem);
});

test('Leva 6.1: lembrete diário por e-mail das contas a pagar e tarefa no Google Tasks', () => {
  const g = amb(); g.__props.EMAILS_PERMITIDOS = 'denilson@exemplo.com'; g.setup();
  assert.ok(g.__gatilhos.includes('lembretesDiarios')); assert.equal(g.__diario, 7);
  const hoje = new Date().toISOString().slice(0, 10);
  assert.equal(g.post({ token: 'T-OK', acao: 'push', ops: [{ tabela: 'contas_pagar', registro: { id: 'cp1', descricao: 'Devo ao João', valor: 200, vencimento: hoje, paga: false, atualizado_em: ts() } }] }).ok, true);
  const r = g.post({ token: 'T-OK', acao: 'lembrete_agora' });
  assert.equal(r.enviado, true, JSON.stringify(r)); assert.equal(g.__emails[0].to, 'denilson@exemplo.com'); assert.match(g.__emails[0].subject, /1 conta a pagar/); assert.match(g.__emails[0].body, /Devo ao João: R\$ 200,00/);
  g.post({ token: 'T-OK', acao: 'push', ops: [{ tabela: 'config', registro: { id: 'lembrete_email', valor: 'nao', atualizado_em: ts(10) } }] });
  assert.equal(g.post({ token: 'T-OK', acao: 'lembrete_agora' }).enviado, false);
  const t = g.post({ token: 'T-OK', acao: 'tarefa_google', titulo: 'Pagar João', notas: 'R$ 200', vencimento: '2027-01-10' });
  assert.equal(t.tarefa.id, 'tk1'); assert.equal(g.__tasks[0].o.headers.Authorization, 'Bearer tok-oauth'); assert.equal(g.__tasks[0].corpo.due, '2027-01-10T12:00:00.000Z');
  assert.match(g.post({ token: 'T-OK', acao: 'push', ops: [{ tabela: 'contas_pagar', registro: { id: 'x', forma: 'boleto', atualizado_em: ts() } }] }).mensagem, /forma/i);
});

test('Leva 7: cada usuário tem a sua planilha; só o dono inclui e bloqueia; ninguém vê os dados do outro', () => {
  const g = amb(); g.setup();
  // o amigo ainda não tem acesso
  assert.equal(g.post({ token: 'T-AMIGO', acao: 'pull' }).erro, 'sem_permissao');
  // o dono inclui o amigo pelo app
  const r = g.post({ token: 'T-OK', acao: 'usuario_salvar', email: ' Amigo@Exemplo.com ', nome: 'Amigo Exemplo' });
  assert.equal(r.ok, true); assert.equal(r.usuarios.length, 1); assert.equal(r.usuarios[0].email, 'amigo@exemplo.com'); assert.equal(r.conta.dono, true);
  const u = JSON.parse(g.__props.USUARIOS)['amigo@exemplo.com'];
  assert.ok(u.planilha_id && u.planilha_id !== 'ss1' && g.__planilhas[u.planilha_id], 'planilha própria');
  assert.ok(g.__drive.pastas['1CTGcH6iUfOkiI-dJ5kz1sSyXjuVABr4v'].filhas['Usuários'].filhas['Amigo Exemplo (amigo@exemplo.com)'], 'pasta própria dentro de Usuários');
  // o amigo entra: planilha dele já tem as tabelas fiscais e categorias, e nada do dono
  g.post({ token: 'T-OK', acao: 'push', ops: [{ tabela: 'cartoes', registro: { id: 'c_dono', nome: 'Cartão do dono', dia_fechamento: 1, dia_vencimento: 10, atualizado_em: ts() } }] });
  const pa = g.post({ token: 'T-AMIGO', acao: 'pull' });
  assert.equal(pa.ok, true); assert.equal(pa.conta.dono, false); assert.equal(pa.conta.principal, false); assert.equal(pa.conta.nome, 'Amigo Exemplo');
  assert.equal(pa.dados.tabelas_fiscais.length, 6); assert.ok(pa.dados.categorias.length > 0);
  assert.equal(pa.dados.cartoes.length, 0, 'não vê o cartão do dono');
  // o que o amigo grava fica só na planilha dele
  g.post({ token: 'T-AMIGO', acao: 'push', ops: [{ tabela: 'cartoes', registro: { id: 'c_amigo', nome: 'Cartão do amigo', dia_fechamento: 2, dia_vencimento: 12, atualizado_em: ts() } }] });
  assert.deepEqual(g.post({ token: 'T-OK', acao: 'pull' }).dados.cartoes.map(c => c.id), ['c_dono']);
  assert.deepEqual(g.post({ token: 'T-AMIGO', acao: 'pull' }).dados.cartoes.map(c => c.id), ['c_amigo']);
  // o amigo não pode dar acesso a ninguém nem ver a lista
  assert.equal(g.post({ token: 'T-AMIGO', acao: 'usuario_salvar', email: 'amiga@exemplo.com', nome: 'Amiga' }).erro, 'sem_permissao');
  assert.equal(g.post({ token: 'T-AMIGO', acao: 'usuarios' }).erro, 'sem_permissao');
  assert.equal(g.post({ token: 'T-AMIGA', acao: 'pull' }).erro, 'sem_permissao');
  // Milhas e Google Tasks são só da conta principal
  assert.equal(g.post({ token: 'T-AMIGO', acao: 'milhas_sync' }).erro, 'sem_milhas');
  assert.equal(g.post({ token: 'T-AMIGO', acao: 'milhas_cartoes' }).erro, 'so_principal');
  assert.equal(g.post({ token: 'T-AMIGO', acao: 'tarefa_google', titulo: 'x' }).erro, 'so_principal');
  // anexo do amigo vai para a pasta dele
  g.post({ token: 'T-AMIGO', acao: 'upload', pasta: 'outros', nome: 'a.pdf', mime: 'application/pdf', base64: Buffer.from('x').toString('base64') });
  assert.match(g.__drive.arquivos.slice(-1)[0].pasta, /Usuários\/Amigo Exemplo/);
  // bloquear: perde o acesso na hora (mesmo com o login guardado no cache); desbloquear devolve
  assert.equal(g.post({ token: 'T-OK', acao: 'usuario_salvar', email: 'amigo@exemplo.com', ativo: false }).usuarios[0].ativo, false);
  assert.equal(g.post({ token: 'T-AMIGO', acao: 'pull' }).erro, 'sem_permissao');
  g.post({ token: 'T-OK', acao: 'usuario_salvar', email: 'amigo@exemplo.com', ativo: true });
  assert.deepEqual(g.post({ token: 'T-AMIGO', acao: 'pull' }).dados.cartoes.map(c => c.id), ['c_amigo'], 'dados continuam lá');
  // e-mail da conta principal não vira usuário; e-mail inválido é recusado
  assert.equal(g.post({ token: 'T-OK', acao: 'usuario_salvar', email: 'denilson@exemplo.com', nome: 'Eu' }).erro, 'usuario_invalido');
  assert.equal(g.post({ token: 'T-OK', acao: 'usuario_salvar', email: 'sem-arroba', nome: 'X' }).erro, 'usuario_invalido');
});

test('Leva 7: setup atualiza as planilhas dos usuários e o lembrete diário vai para cada um', () => {
  const g = amb(); g.setup();
  g.post({ token: 'T-OK', acao: 'usuario_salvar', email: 'amigo@exemplo.com', nome: 'Amigo' });
  const id = JSON.parse(g.__props.USUARIOS)['amigo@exemplo.com'].planilha_id;
  g.TABELAS.cartoes.push('coluna_nova_teste'); g.setup();
  assert.equal(g.__planilhas[id].__sheets.Cartoes.data[0].slice(-1)[0], 'coluna_nova_teste');
  g.TABELAS.cartoes.pop();
  const hoje = g.MFEngine.hojeISO ? g.MFEngine.hojeISO() : new Date().toISOString().slice(0, 10);
  g.post({ token: 'T-AMIGO', acao: 'push', ops: [{ tabela: 'contas_pagar', registro: { id: 'cp1', descricao: 'Aluguel do amigo', valor: 900, vencimento: hoje, atualizado_em: ts() } }] });
  g.__emails = [];
  g.lembretesDiarios();
  const para = (g.__emails || []).map(e => e.to);
  assert.ok(para.indexOf('amigo@exemplo.com') >= 0, 'amigo recebe o lembrete dele (' + para + ')');
  const dele = g.__emails.find(e => e.to === 'amigo@exemplo.com');
  assert.match(dele.body, /Aluguel do amigo/);
  assert.ok(!(g.__emails.find(e => e.to === 'denilson@exemplo.com') || { body: '' }).body.includes('Aluguel do amigo'), 'o do dono não traz a conta do amigo');
});

test('Leva 7.1: importação guarda a conta de antes e a data em que foi desfeita', () => {
  const g = amb(); g.setup();
  assert.deepEqual(JSON.parse(JSON.stringify(g.TABELAS.importacoes.slice(-2))), ['antes', 'estornada_em']);
  const antes = JSON.stringify({ conta_id: 'cc', saldo: 1000, saldo_em: '2026-01-01' });
  g.post({ token: 'T-OK', acao: 'push', ops: [{ tabela: 'importacoes', registro: { id: 'im1', conta_id: 'cc', banco: 'X', antes, estornada_em: '2026-12-27T14:00:00.000Z', atualizado_em: ts() } }] });
  const im = g.post({ token: 'T-OK', acao: 'pull' }).dados.importacoes[0];
  assert.equal(im.antes, antes); assert.equal(im.estornada_em, '2026-12-27T14:00:00.000Z');
});

test('Leva 8.3: resumo semanal vai para cada conta (sua e dos usuários); desligado não vai', () => {
  const g = amb(); g.setup();
  g.post({ token: 'T-OK', acao: 'usuario_salvar', email: 'amigo@exemplo.com', nome: 'Amigo' });
  const ontem = new Date(Date.now() - 86400000 - 3 * 3600000).toISOString().slice(0, 10);
  g.post({ token: 'T-OK', acao: 'push', ops: [{ tabela: 'despesas', registro: { id: 'd1', data: ontem, descricao: 'Mercado do dono', valor: 90, atualizado_em: ts() } }] });
  g.post({ token: 'T-AMIGO', acao: 'push', ops: [{ tabela: 'despesas', registro: { id: 'd2', data: ontem, descricao: 'Mercado do amigo', valor: 40, atualizado_em: ts() } }] });
  g.__emails = []; g.resumosSemanais({ triggerUid: 'x' });
  const de = (q) => (g.__emails || []).find(e => e.to === q);
  assert.ok(de('denilson@exemplo.com') && /Mercado do dono/.test(de('denilson@exemplo.com').body) && !/Mercado do amigo/.test(de('denilson@exemplo.com').body));
  assert.ok(de('amigo@exemplo.com') && /Mercado do amigo/.test(de('amigo@exemplo.com').body));
  g.post({ token: 'T-AMIGO', acao: 'push', ops: [{ tabela: 'config', registro: { id: 'resumo_semanal', valor: 'nao', atualizado_em: ts() } }] });
  g.__emails = []; g.resumosSemanais({ triggerUid: 'x' });
  assert.ok(!de('amigo@exemplo.com'), 'amigo desligou');
  g.__emails = []; const r = g.post({ token: 'T-AMIGO', acao: 'resumo_agora' });
  assert.equal(r.enviado, true); assert.equal(r.para, 'amigo@exemplo.com', 'pelo app, "enviar agora" vai mesmo desligado');
  assert.ok(g.__triggers ? g.__triggers.some(t => t.fn === 'resumosSemanais') : true);
});

test('Leva 8.3.2: cancelado e inativo vindos do Milhas (mais novos) são aplicados', () => {
  const g = amb(); g.setup();
  const antigo = new Date(Date.now() - 3600e3).toISOString(), recente = new Date(Date.now() - 1000).toISOString();
  g.post({ token: 'T-OK', acao: 'push', ops: [
    { tabela: 'cartoes', registro: { id: 'k1', nome: 'XP', dia_fechamento: 1, dia_vencimento: 10, status_em: antigo, atualizado_em: new Date(Date.now() - 60000).toISOString() } },
    { tabela: 'cartoes', registro: { id: 'k2', nome: 'Inter', dia_fechamento: 1, dia_vencimento: 10, inativo: true, status_em: recente, atualizado_em: new Date(Date.now() - 60000).toISOString() } }] });
  g.aplicarSituacaoMilhas_([{ id: 'k1', cancelado_em: '2026-12-01', inativo: false, status_em: recente }, { id: 'k2', inativo: false, cancelado_em: '', status_em: antigo }]);
  const cs = g.post({ token: 'T-OK', acao: 'pull' }).dados.cartoes, k = (id) => cs.find(c => c.id === id);
  assert.equal(k('k1').cancelado_em, '2026-12-01'); assert.equal(k('k2').inativo, true, 'mais velho do Milhas não muda');
});

test('Leva 8.4: IA conselheira — chave só nas Propriedades, manda o resumo em números (sem nomes de pessoas) e o histórico', () => {
  const g0 = amb(); g0.setup();
  assert.equal(g0.post({ token: 'T-OK', acao: 'ia_conselho', pergunta: 'Posso comprar?' }).erro, 'sem_ia');
  const g = amb({ props: { GEMINI_KEY: 'k-teste' }, ia: () => ({ candidates: [{ content: { parts: [{ text: 'Cabe sim: sobra **R$ 500**.' }] } }] }) }); g.setup();
  g.post({ token: 'T-OK', acao: 'push', ops: [
    { tabela: 'pessoas', registro: { id: 'p1', nome: 'Fulana Secreta', atualizado_em: ts() } },
    { tabela: 'cartoes', registro: { id: 'c1', nome: 'Visa', final: '9876', dia_fechamento: 1, dia_vencimento: 10, atualizado_em: ts() } }] });
  assert.equal(g.post({ token: 'T-OK', acao: 'ia_conselho', pergunta: '  ' }).erro, 'pergunta_vazia');
  const r = g.post({ token: 'T-OK', acao: 'ia_conselho', pergunta: 'Posso comprar uma TV de 3 mil?', historico: [{ p: 'oi', r: 'olá' }] });
  assert.equal(r.resposta, 'Cabe sim: sobra **R$ 500**.');
  const env = g.__ia[g.__ia.length - 1];
  assert.equal(env.o.headers['x-goog-api-key'], 'k-teste'); assert.ok(!/k-teste/.test(env.url), 'chave não vai na URL');
  const ultimo = env.corpo.contents[env.corpo.contents.length - 1].parts[0].text;
  assert.match(ultimo, /PRÓXIMOS MESES/); assert.match(ultimo, /TV de 3 mil/);
  assert.ok(!/Fulana/.test(JSON.stringify(env.corpo)) && !/9876/.test(JSON.stringify(env.corpo)), 'sem nomes de pessoas nem final do cartão');
  assert.equal(env.corpo.contents.length, 3, 'histórico (pergunta + resposta) vai antes');
  assert.match(env.corpo.system_instruction.parts[0].text, /Não invente valores/);
});

test('Leva 9: notificação do celular entra na caixa de entrada da conta certa (com a chave), sem login; repetida e propaganda não entram', () => {
  const g = amb(); g.setup();
  g.post({ token: 'T-OK', acao: 'usuario_salvar', email: 'amigo@exemplo.com', nome: 'Amigo' });
  g.post({ token: 'T-OK', acao: 'push', ops: [{ tabela: 'cartoes', registro: { id: 'nu', nome: 'Nubank', banco: 'Nubank', final: '1234', dia_fechamento: 1, dia_vencimento: 10, atualizado_em: new Date(Date.now() - 60000).toISOString() } }] });
  const k1 = g.post({ token: 'T-OK', acao: 'captura_chave' }), k2 = g.post({ token: 'T-AMIGO', acao: 'captura_chave' });
  assert.ok(k1.chave.length >= 32 && k1.chave !== k2.chave);
  assert.equal(g.post({ token: 'T-OK', acao: 'captura_chave' }).chave, k1.chave, 'pedir de novo devolve a mesma');
  assert.equal(g.post({ acao: 'captura', chave: 'errada', texto: 'x' }).erro, 'chave_invalida');
  const r = g.post({ acao: 'captura', chave: k1.chave, app: 'Nubank', titulo: 'Compra aprovada', texto: 'Compra de R$ 39,90 APROVADA em IFOOD *IFOOD para o cartão com final 1234.' });
  assert.equal(r.ok, true); assert.equal(r.valor, 39.9);
  assert.equal(g.post({ acao: 'captura', chave: k1.chave, de: '29000', texto: 'NUBANK: Compra de R$ 39,90 aprovada em IFOOD.' }).repetida, true, 'SMS da mesma compra não duplica');
  assert.equal(g.post({ acao: 'captura', chave: k1.chave, texto: 'Seu código é 445566' }).ignorada, true);
  g.post({ acao: 'captura', chave: k2.chave, texto: 'Você enviou um Pix de R$ 80,00 para PADARIA DO ZE.' });
  const meu = g.post({ token: 'T-OK', acao: 'pull' }).dados.capturas, dele = g.post({ token: 'T-AMIGO', acao: 'pull' }).dados.capturas;
  assert.equal(meu.length, 1); assert.equal(meu[0].cartao_id, 'nu'); assert.equal(meu[0].status, 'pendente'); assert.equal(meu[0].loja, 'IFOOD *IFOOD');
  assert.equal(dele.length, 1); assert.equal(dele[0].tipo, 'pix_enviado');
  // gerar nova invalida a antiga
  const k3 = g.post({ token: 'T-OK', acao: 'captura_chave', nova: true });
  assert.notEqual(k3.chave, k1.chave); assert.equal(g.post({ acao: 'captura', chave: k1.chave, texto: 'Compra de R$ 5,00 aprovada em X' }).erro, 'chave_invalida');
  // formulário (sem JSON) também vale
  const rf = JSON.parse(g.doPost({ postData: { contents: '' }, parameter: { acao: 'captura', chave: k3.chave, texto: 'Compra aprovada de R$ 12,00 em "BANCA"' } }).s);
  assert.equal(rf.ok, true); assert.equal(rf.valor, 12);
});

test('Leva 10: Selic do Banco Central e tabela do IRPF da Receita (verificar, aplicar, rotina semanal com e-mail)', () => {
  const PAG = require('fs').readFileSync(__dirname + '/engine17.test.js', 'utf8').split('const PAGINA = `')[1].split('`;')[0];
  let pagina = PAG;
  const g = amb({ props: { GEMINI_KEY: 'k' }, web: (url) => /bcb/.test(url) ? { __texto: '[{"data":"27/01/2027","valor":"13.75"}]' } : /tabelas\/\d{4}$/.test(url) ? { __texto: pagina } : { __codigo: 404, __texto: '' } });
  g.setup();
  const s1 = g.post({ token: 'T-OK', acao: 'selic' });
  assert.equal(s1.selic.valor, 13.75); assert.equal(s1.selic.data, '2027-01-27');
  const cfg = g.post({ token: 'T-OK', acao: 'pull' }).dados.config.find(c => c.id === 'selic');
  assert.equal(JSON.parse(cfg.valor).valor, 13.75);
  const v1 = g.post({ token: 'T-OK', acao: 'irpf_verificar' });
  assert.equal(v1.lido, true); assert.equal(v1.emDia, true, JSON.stringify(v1.diferencas));
  // a Receita muda o valor por dependente: aparece a diferença; aplicar grava; depois fica em dia
  pagina = PAG.replace('189,59', '199,99');
  const v2 = g.post({ token: 'T-OK', acao: 'irpf_verificar' });
  assert.equal(v2.emDia, false); assert.ok(v2.diferencas.some(d => /Dependente/.test(d)));
  assert.equal(g.post({ token: 'T-OK', acao: 'irpf_aplicar', oficial: { mensal: { faixas: [] }, vigencia: '2026-01-01' } }).erro, 'tabela_invalida');
  assert.ok(g.post({ token: 'T-OK', acao: 'irpf_aplicar', oficial: v2.oficial }).gravadas >= 2);
  assert.equal(g.post({ token: 'T-OK', acao: 'irpf_verificar' }).emDia, true);
  // rotina automática (gatilho): muda de novo → atualiza sozinha e manda e-mail; Selic gravada para a conta
  pagina = PAG.replace('189,59', '210,00');
  g.__emails = []; g.PropertiesService.getScriptProperties().setProperty('VERIF_IRPF', '');
  g.atualizarCotacoesAgora({ triggerUid: 'x' });
  assert.ok((g.__emails || []).some(e => /tabela do IRPF atualizada/.test(e.subject)));
  assert.equal(g.post({ token: 'T-OK', acao: 'irpf_verificar' }).emDia, true);
  // página fora do ar e sem IA: diz o motivo
  pagina = '<p>manutenção</p>';
  const v3 = g.post({ token: 'T-OK', acao: 'irpf_verificar' });
  assert.equal(v3.lido, false); assert.match(v3.motivo, /sem tabela legível/);
});

test('Leva 10.2: lembrete vai em HTML e várias tarefas numa chamada', () => {
  const g = amb(); g.setup();
  g.post({ token: 'T-OK', acao: 'push', ops: [{ tabela: 'contas_pagar', registro: { id: 'cp1', descricao: 'IPVA (1/3)', valor: 300, vencimento: new Date().toISOString().slice(0, 10), paga: false, atualizado_em: new Date(Date.now() - 60000).toISOString() } }] });
  g.__emails = []; const r = g.post({ token: 'T-OK', acao: 'lembrete_agora' });
  assert.equal(r.enviado, true); assert.match(g.__emails[0].htmlBody, /Minhas Finanças/); assert.match(g.__emails[0].htmlBody, /IPVA \(1\/3\)/); assert.ok(g.__emails[0].body);
  const t = g.post({ token: 'T-OK', acao: 'tarefas_google', itens: [{ titulo: 'Pagar 1/2', vencimento: '2027-01-10' }, { titulo: 'Pagar 2/2', vencimento: '2027-02-10' }] });
  assert.equal(t.tarefas.length, 2); assert.equal(g.__tasks.length, 2); assert.equal(g.__tasks[1].corpo.due, '2027-02-10T12:00:00.000Z');
});

test('Leva 11: promoções dos seus bancos pelo Google Notícias (RSS), com tipo e banco; guarda 1 h', () => {
  const hoje = new Date(), d = hoje.toUTCString(), velha = new Date(Date.now() - 30 * 864e5).toUTCString();
  const rss = '<rss><channel>' +
    '<item><title>Bradesco dá 10% de cashback no Pix - Jornal Exemplo</title><link>https://news.google.com/a1</link><pubDate>' + d + '</pubDate><description>&lt;a href="x"&gt;Bradesco dá 10% de cashback no Pix&lt;/a&gt; promoção até sexta Jornal Exemplo</description><source url="https://ex.com">Jornal Exemplo</source></item>' +
    '<item><title>CDB paga 120% do CDI em banco médio</title><link>https://news.google.com/a2</link><pubDate>' + d + '</pubDate><description>Taxa promocional</description></item>' +
    '<item><title>Notícia velha de cartão</title><link>https://news.google.com/a3</link><pubDate>' + velha + '</pubDate></item>' +
    '<item><title>Bradesco dá 10% de cashback no Pix</title><link>https://news.google.com/a4</link><pubDate>' + d + '</pubDate></item></channel></rss>';
  const g = amb({ rss: () => rss }); g.setup();
  const r = g.post({ token: 'T-OK', acao: 'noticias_fin', bancos: ['Bradesco', 'Santander'] });
  assert.equal(r.ok, true, r.mensagem);
  assert.ok(g.__rss.some(u => /Bradesco/.test(decodeURIComponent(u)) && /Santander/.test(decodeURIComponent(u))), 'busca com os seus bancos');
  assert.ok(g.__rss.some(u => /cashback/i.test(decodeURIComponent(u))) && g.__rss.some(u => /CDB/.test(decodeURIComponent(u))), 'e as buscas gerais (cashback, renda fixa)');
  assert.equal(r.itens.length, 2, 'sem repetida e sem velha: ' + JSON.stringify(r.itens.map(x => x.titulo)));
  const b = r.itens[0]; assert.equal(b.titulo, 'Bradesco dá 10% de cashback no Pix'); assert.equal(b.tipo, 'cashback'); assert.deepEqual(b.bancos, ['Bradesco']); assert.equal(b.veiculo, 'Jornal Exemplo');
  assert.ok(!/Bradesco dá 10% de cashback no Pix promoção/.test(b.resumo) && /promoção até sexta/.test(b.resumo), 'resumo sem repetir o título: ' + b.resumo);
  assert.equal(r.itens[1].tipo, 'investimento');
  const n = g.__rss.length; g.post({ token: 'T-OK', acao: 'noticias_fin', bancos: ['Bradesco', 'Santander'] });
  assert.equal(g.__rss.length, n, 'segunda vez vem do cache'); g.post({ token: 'T-OK', acao: 'noticias_fin', bancos: ['Bradesco', 'Santander'], forcar: true }); assert.ok(g.__rss.length > n, 'Atualizar força');
});

test('Leva 11.1: sessão longa assinada pelo servidor entra sem o token do Google', () => {
  const g = amb();
  const s = g.novaSessao_('denilson@exemplo.com');
  assert.ok(s.exp > Date.now() + 80 * 864e5);
  assert.equal(g.verificarLogin_(s.token), 'denilson@exemplo.com');
  assert.throws(() => g.verificarLogin_(s.token.slice(0, -2) + 'xx'), /Sessão/);
  g.__props.EMAILS_PERMITIDOS = 'outro@exemplo.com';
  assert.throws(() => g.verificarLogin_(s.token), /não tem acesso/);
});
