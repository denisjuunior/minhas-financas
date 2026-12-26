/**
 * Minhas Finanças — API (Google Apps Script + Google Sheets)
 * Leva 1: login Google, sincronização (pull/push), planilha e tabelas fiscais iniciais.
 *
 * Propriedades do script (Configurações do projeto › Propriedades do script):
 *   CLIENT_ID          ID do cliente OAuth (Google Cloud) usado pelo app
 *   EMAILS_PERMITIDOS  seu e-mail Google (só ele entra)
 *   PLANILHA_ID        preenchido sozinho pelo setup()
 *   PASTA_DRIVE        opcional: ID da pasta pai no Drive (padrão: a pasta "Minhas Finanças" do Denilson)
 *   MILHAS_URL         endereço /exec do Minhas Milhas (Leva 2: cartões e gastos vão para lá)
 *   MILHAS_TOKEN       senha da integração; gere com gerarTokenMilhas() e copie para FIN_TOKEN no Milhas
 *   (levas futuras: GEMINI_KEY, ANTHROPIC_KEY — nunca no código)
 */

var VERSAO_API = '1.7.0';
var PASTA_PAI_PADRAO = '1CTGcH6iUfOkiI-dJ5kz1sSyXjuVABr4v';   // pasta pai no Drive: planilha e todas as subpastas ficam dentro dela

// colunas novas entram SEMPRE no fim da lista (a planilha existente continua válida)
var TABELAS = {
  config:            ['id', 'valor', 'atualizado_em', 'excluido'],
  tabelas_fiscais:   ['id', 'tipo', 'vigencia', 'dados', 'obs', 'atualizado_em', 'excluido'],
  rubricas:          ['id', 'nome', 'tipo', 'forma', 'valor', 'base_pct', 'reajusta', 'incide_prev', 'incide_ir', 'deduz_ir', 'inicio', 'fim', 'obs', 'atualizado_em', 'excluido',
                      'bases', 'quantidade', 'anexos'],   // Leva 3
  aumentos:          ['id', 'data', 'pct', 'obs', 'atualizado_em', 'excluido', 'alvo'],   // alvo: tabela | todas | rubrica:<id> | aux_alimentacao
  receitas:          ['id', 'data', 'descricao', 'cliente', 'valor', 'parte_pct', 'livro_caixa', 'carne_leao', 'obs', 'atualizado_em', 'excluido'],
  emprestimos:       ['id', 'tipo', 'credor', 'valor', 'parcelas', 'parcela_valor', 'taxa_am', 'cet_am', 'primeira', 'em_folha', 'cartao_id', 'quitado_em', 'obs', 'atualizado_em', 'excluido',
                      'conta_id'],   // Leva 3.2: credor ligado à conta corrente
  emprestimo_pagtos: ['id', 'emprestimo_id', 'data', 'valor', 'tipo', 'obs', 'atualizado_em', 'excluido'],
  // Leva 2 — cartões com as MESMAS colunas do Minhas Milhas (para integrar) + limite e dias da fatura no fim
  cartoes:           ['id', 'nome', 'banco', 'final', 'membro_id', 'adicionais', 'programa_id', 'pts_por_dolar', 'cobranded', 'cobrand_programa_id', 'anuidade', 'cor', 'obs', 'atualizado_em', 'excluido', 'foto', 'vip_programa', 'vip_acessos', 'vip_renova', 'vip_extras', 'vip_salas', 'link', 'anuidade_tipo', 'anuidade_desc', 'anuidade_cond', 'anuidade_ate', 'anuidade_inicio', 'cancelado_em', 'anuidade_mensal', 'anuidade_faixas', 'gastos',
                      'limite_total', 'dia_fechamento', 'dia_vencimento',
                      'bloqueado', 'recebido_em', 'validade_mes', 'status_em', 'funcao',
                      'conta_id'],   // Leva 3.5: cartão ligado a uma conta (ex.: cartão Wise → conta Wise)   // Leva 3.3 (+ funcao na 3.4): situação do cartão, igual nos dois apps
  compras:           ['id', 'data', 'descricao', 'valor', 'parcelas', 'cartao_id', 'origem', 'obs', 'atualizado_em', 'excluido',
                      'moeda', 'valor_moeda', 'cotacao', 'iof_pct'],   // Leva 3.5: compra em moeda estrangeira (valor = em reais)
  faturas:           ['id', 'cartao_id', 'mes', 'paga', 'pago_valor', 'pago_em', 'obs', 'atualizado_em', 'excluido'],
  // Leva 3.2 — contas correntes com cheque especial
  contas:            ['id', 'banco', 'apelido', 'agencia', 'numero', 'cor', 'limite_especial', 'juros_am', 'dia_cobranca', 'dias_sem_juros', 'iof_dia', 'iof_adicional',
                      'saldo', 'saldo_em', 'negativo_desde', 'obs', 'atualizado_em', 'excluido',
                      'tipo', 'moeda', 'saldos_moedas']   // Leva 3.5: conta digital multimoeda
};
var NOMES_ABAS = { config: 'Config', tabelas_fiscais: 'Tabelas_Fiscais', rubricas: 'Rubricas', aumentos: 'Aumentos',
  receitas: 'Receitas_Avulsas', emprestimos: 'Emprestimos', emprestimo_pagtos: 'Emprestimo_Pagtos', cartoes: 'Cartoes', compras: 'Compras', faturas: 'Faturas', contas: 'Contas' };
var CAMPOS_BOOL = { bloqueado: 1, excluido: 1, base_pct: 1, reajusta: 1, incide_prev: 1, incide_ir: 1, deduz_ir: 1, carne_leao: 1, em_folha: 1, cobranded: 1, paga: 1 };
var CAMPOS_NUM = { valor: 1, pct: 1, parte_pct: 1, livro_caixa: 1, parcelas: 1, parcela_valor: 1, taxa_am: 1, cet_am: 1,
  pts_por_dolar: 1, anuidade: 1, anuidade_desc: 1, anuidade_mensal: 1, vip_acessos: 1, limite_total: 1, dia_fechamento: 1, dia_vencimento: 1, pago_valor: 1, quantidade: 1,
  limite_especial: 1, valor_moeda: 1, cotacao: 1, iof_pct: 1, juros_am: 1, dia_cobranca: 1, dias_sem_juros: 1, iof_dia: 1, iof_adicional: 1, saldo: 1 };
var CAMPOS_DATA = { recebido_em: 1, vigencia: 1, inicio: 1, fim: 1, data: 1, primeira: 1, quitado_em: 1, anuidade_ate: 1, anuidade_inicio: 1, cancelado_em: 1, pago_em: 1, saldo_em: 1, negativo_desde: 1 };
var TIPOS_VALIDOS = {
  tabelas_fiscais: { tipo: { irpf: 1, irpf_redutor: 1, prev_rpps: 1, prev_inss: 1, salarial: 1 } },
  rubricas: { tipo: { provento: 1, desconto: 1 }, forma: { fixo: 1, pct: 1, tabela: 1, quinquenio: 1, hora_extra: 1 } },
  emprestimos: { tipo: { consignado: 1, maquininha: 1, pessoal: 1, rotativo: 1, parc_fatura: 1, outro: 1 } },
  cartoes: { funcao: { credito: 1, debito: 1, multiplo: 1 } }
};
var LIMITE_CELULA_ = 48000;   // o Sheets aceita no máximo 50.000 caracteres por célula

// ---------------------------------------------------------------- entrada HTTP

function doGet() {
  return json_({ ok: true, app: 'Minhas Finanças', versao: VERSAO_API });
}

function doPost(e) {
  try {
    var req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var email = verificarLogin_(req.token);
    var r;
    if (req.acao === 'ping') r = { email: email };
    else if (req.acao === 'pull') r = pull_(req.desde || '');
    else if (req.acao === 'push') r = push_(req.ops || []);
    else if (req.acao === 'milhas_cartoes') r = milhasCartoes_();
    else if (req.acao === 'upload') r = upload_(req);
    else if (req.acao === 'cotacoes') r = cotacoes_(req.moedas || []);
    else if (req.acao === 'milhas_sync') r = milhasSync_();
    else throw erro_('acao_invalida', 'Ação desconhecida: ' + req.acao + '. O servidor pode estar desatualizado.');
    r.ok = true;
    r.agora = agoraISO_();
    r.versao = VERSAO_API;   // o app compara com o API_MIN dele e avisa "Atualize o servidor"
    return json_(r);
  } catch (err) {
    return json_({ ok: false, erro: err.codigo || 'erro', mensagem: err.mensagem || String(err && err.message || err), versao: VERSAO_API });
  }
}

function json_(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }
function erro_(codigo, mensagem) { var e = new Error(mensagem); e.codigo = codigo; e.mensagem = mensagem; return e; }
function agoraISO_() { return new Date().toISOString(); }

// ---------------------------------------------------------------- login (só o seu e-mail)

function verificarLogin_(token) {
  if (!token) throw erro_('sem_login', 'Entre com a sua conta Google.');
  var props = PropertiesService.getScriptProperties();
  var cache = CacheService.getScriptCache();
  var chave = 'tk_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, token)).substring(0, 43);
  var emCache = cache.get(chave);
  if (emCache) return emCache;

  var resp = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(token), { muteHttpExceptions: true });
  if (resp.getResponseCode() !== 200) throw erro_('login_invalido', 'Login expirado. Entre de novo.');
  var info = JSON.parse(resp.getContentText());
  if (!props.getProperty('CLIENT_ID')) throw erro_('sem_config', 'Falta a propriedade CLIENT_ID no Apps Script.');
  if (info.aud !== props.getProperty('CLIENT_ID')) throw erro_('login_invalido', 'Login de outro aplicativo.');
  if (String(info.email_verified) !== 'true') throw erro_('login_invalido', 'E-mail não verificado.');
  var email = String(info.email || '').toLowerCase();
  if (permitidos_().indexOf(email) < 0) throw erro_('sem_permissao', 'O e-mail ' + email + ' não tem acesso.');

  var restante = Number(info.exp) - Math.floor(Date.now() / 1000) - 60;
  cache.put(chave, email, Math.max(60, Math.min(21600, restante)));
  return email;
}

function permitidos_() {
  return String(PropertiesService.getScriptProperties().getProperty('EMAILS_PERMITIDOS') || '')
    .toLowerCase().split(/[\s,;]+/).filter(function (s) { return s; });
}

// ---------------------------------------------------------------- planilha

function planilha_() {
  var id = PropertiesService.getScriptProperties().getProperty('PLANILHA_ID');
  if (!id) throw erro_('sem_planilha', 'Rode a função setup() no editor do Apps Script.');
  return SpreadsheetApp.openById(id);
}

function aba_(ss, tabela) {
  var sh = ss.getSheetByName(NOMES_ABAS[tabela]);
  if (!sh) throw erro_('sem_aba', 'Aba ' + NOMES_ABAS[tabela] + ' não encontrada. Rode setup() de novo.');
  return sh;
}

function lerAba_(sh, tabela) {
  var cols = TABELAS[tabela];
  var ult = sh.getLastRow();
  var linhas = ult > 1 ? sh.getRange(2, 1, ult - 1, cols.length).getValues() : [];
  var indice = {};
  linhas.forEach(function (l, i) { if (l[0] !== '' && l[0] !== null) indice[String(l[0])] = i + 2; });
  return { cols: cols, linhas: linhas, indice: indice };
}

function ehNum_(t, c) { return !!CAMPOS_NUM[c] && !(t === 'config' && c === 'valor'); }

function linhaParaObj_(cols, linha, t) {
  var o = {};
  cols.forEach(function (c, i) {
    var v = linha[i];
    if (v instanceof Date) v = Utilities.formatDate(v, 'UTC', c === 'atualizado_em' ? "yyyy-MM-dd'T'HH:mm:ss.SSS'Z'" : 'yyyy-MM-dd');
    if (CAMPOS_BOOL[c]) v = (v === true || v === 'TRUE' || v === 'true' || v === 1);
    else if (ehNum_(t, c)) v = (v === '' || v === null) ? '' : Number(v);
    else v = (v === null || v === undefined) ? '' : String(v);
    o[c] = v;
  });
  return o;
}

function objParaLinha_(cols, o, t) {
  return cols.map(function (c) {
    var v = o[c];
    if (v === undefined || v === null) return '';
    if (CAMPOS_BOOL[c]) return v === true || v === 'true' || v === 'TRUE' || v === 1;
    if (ehNum_(t, c)) return (v === '' ? '' : Number(v));
    if (typeof v === 'object') v = JSON.stringify(v);
    return caber_(String(v));
  });
}

/* Texto/JSON grande demais para uma célula é enxugado antes de gravar (senão a sincronização inteira trava). */
function caber_(txt) {
  if (txt.length <= LIMITE_CELULA_) return txt;
  var o; try { o = JSON.parse(txt); } catch (e) { return txt.slice(0, LIMITE_CELULA_); }
  var encurtar = function (x, max) {
    if (typeof x === 'string') return x.length > max ? x.slice(0, max) + '…' : x;
    if (Array.isArray(x)) return x.map(function (y) { return encurtar(y, max); });
    if (x && typeof x === 'object') { var r = {}; Object.keys(x).forEach(function (k) { r[k] = encurtar(x[k], max); }); return r; }
    return x;
  };
  var maiorLista = function (x) {
    var melhor = null;
    (function busca(y) {
      if (Array.isArray(y)) { if (!melhor || y.length > melhor.length) melhor = y; y.forEach(busca); }
      else if (y && typeof y === 'object') Object.keys(y).forEach(function (k) { busca(y[k]); });
    })(x);
    return melhor;
  };
  [600, 300, 160].forEach(function (max) { if (JSON.stringify(o).length > LIMITE_CELULA_) o = encurtar(o, max); });
  var guarda = 0, s = JSON.stringify(o);
  while (s.length > LIMITE_CELULA_ && guarda++ < 200) {   // tira do fim da maior lista, na proporção do excesso
    var l = maiorLista(o); if (!l || !l.length) break;
    l.splice(Math.max(0, l.length - Math.max(1, Math.ceil(l.length * (s.length - LIMITE_CELULA_) / s.length) + 1)));
    s = JSON.stringify(o);
  }
  return s.length > LIMITE_CELULA_ ? s.slice(0, LIMITE_CELULA_) : s;
}

// ---------------------------------------------------------------- sincronização

function pull_(desde) {
  var ss = planilha_();
  var dados = {};
  Object.keys(TABELAS).forEach(function (t) {
    var a = lerAba_(aba_(ss, t), t);
    dados[t] = a.linhas
      .filter(function (l) { return l[0] !== '' && l[0] !== null; })
      .map(function (l) { return linhaParaObj_(a.cols, l, t); })
      .filter(function (o) { return !desde || String(o.atualizado_em) > desde; });
  });
  return { dados: dados };
}

function validar_(tabela, r) {
  if (!TABELAS[tabela]) throw erro_('tabela_invalida', 'Tabela inválida: ' + tabela + '. O servidor pode estar desatualizado.');
  if (!r || !r.id || String(r.id).length > 64) throw erro_('registro_invalido', 'Registro sem id (' + tabela + ').');
  if (!r.atualizado_em) throw erro_('registro_invalido', 'Registro sem data de atualização (' + tabela + ').');
  if (r.excluido === true) return;
  for (var c in CAMPOS_DATA) if (r[c] && !/^\d{4}-\d{2}-\d{2}$/.test(String(r[c]))) throw erro_('registro_invalido', 'Data inválida em ' + c + ' (' + tabela + ').');
  for (var n in CAMPOS_NUM) if (!(tabela === 'config' && n === 'valor') && r[n] !== undefined && r[n] !== '' && !isFinite(Number(r[n]))) throw erro_('registro_invalido', 'Número inválido em ' + n + ' (' + tabela + ').');
  var tv = TIPOS_VALIDOS[tabela];
  if (tv) for (var k in tv) if (r[k] !== undefined && r[k] !== '' && !tv[k][r[k]]) throw erro_('registro_invalido', 'Valor inválido em ' + k + ': ' + r[k] + '.');
  if (tabela === 'faturas' && !/^\d{4}-\d{2}$/.test(String(r.mes || ''))) throw erro_('registro_invalido', 'Mês da fatura inválido.');
  if (tabela === 'compras' && !(Number(r.valor) > 0)) throw erro_('registro_invalido', 'Compra sem valor.');
  if (tabela === 'cartoes' && r.gastos && typeof r.gastos === 'object') r.gastos = JSON.stringify(r.gastos);
  if ((tabela === 'contas' || tabela === 'compras') && r.moeda && !/^[A-Z]{3}$/.test(String(r.moeda))) throw erro_('registro_invalido', 'Moeda inválida: ' + r.moeda + '.');
  if (tabela === 'contas' && r.saldos_moedas && typeof r.saldos_moedas === 'object') r.saldos_moedas = JSON.stringify(r.saldos_moedas);
  if (tabela === 'rubricas' && r.bases && typeof r.bases === 'object') r.bases = JSON.stringify(r.bases);
  if (tabela === 'rubricas' && r.anexos && typeof r.anexos === 'object') r.anexos = JSON.stringify(r.anexos);
  if (tabela === 'tabelas_fiscais' && r.dados) { try { JSON.parse(typeof r.dados === 'string' ? r.dados : JSON.stringify(r.dados)); } catch (e) { throw erro_('registro_invalido', 'Tabela fiscal com dados inválidos.'); } }
}

/** ops: [{ tabela, registro }]. Grava se for mais novo que o da planilha (vale a alteração mais recente). */
function push_(ops) {
  if (!ops.length) return { gravados: 0, ignorados: 0 };
  ops.forEach(function (op) { validar_(op.tabela, op.registro); });
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var ss = planilha_();
    var porTabela = {};
    ops.forEach(function (op) { (porTabela[op.tabela] = porTabela[op.tabela] || []).push(op.registro); });
    var gravados = 0, ignorados = 0;
    Object.keys(porTabela).forEach(function (t) {
      var sh = aba_(ss, t), a = lerAba_(sh, t);
      var novas = [], novasIdx = {}, colAtual = a.cols.indexOf('atualizado_em');
      porTabela[t].forEach(function (r) {
        var linhaNova = objParaLinha_(a.cols, r, t), id = String(r.id), nLinha = a.indice[id];
        if (nLinha) {
          var atual = a.linhas[nLinha - 2];
          var atualTs = atual[colAtual] instanceof Date ? atual[colAtual].toISOString() : String(atual[colAtual]);
          if (String(r.atualizado_em) >= atualTs) { sh.getRange(nLinha, 1, 1, a.cols.length).setValues([linhaNova]); a.linhas[nLinha - 2] = linhaNova; gravados++; }
          else ignorados++;
        } else if (novasIdx[id] !== undefined) {
          if (String(r.atualizado_em) >= String(novas[novasIdx[id]][colAtual])) novas[novasIdx[id]] = linhaNova;
          gravados++;
        } else { novasIdx[id] = novas.length; novas.push(linhaNova); gravados++; }
      });
      if (novas.length) sh.getRange(sh.getLastRow() + 1, 1, novas.length, a.cols.length).setValues(novas);
    });
    return { gravados: gravados, ignorados: ignorados };
  } finally { lock.releaseLock(); }
}

// ---------------------------------------------------------------- integração com o Minhas Milhas (Leva 2)
/* O Finanças é a fonte do cadastro básico do cartão (nome, banco, final, cor, cancelado) e do gasto mensal.
   O Milhas continua dono dos campos dele (programa, pontos, anuidade, sala VIP). A conversa é servidor → servidor,
   com uma senha própria (MILHAS_TOKEN aqui = FIN_TOKEN lá). Nada disso passa pelo celular. */
var CAMPOS_MILHAS_ = ['id', 'nome', 'banco', 'final', 'cor', 'cancelado_em', 'bloqueado', 'recebido_em', 'validade_mes', 'status_em', 'funcao'];
/* Leva 3.3: a situação do cartão (bloqueado, recebido em, validade) vai e volta entre os dois apps.
   Cada lado marca status_em quando muda; vale a mais nova. Aqui aplicamos o que veio do Milhas e for mais novo. */
var SITUACAO_ = ['bloqueado', 'recebido_em', 'validade_mes', 'funcao'];
function aplicarSituacaoMilhas_(lista) {
  var d = pull_('').dados, porId = {}, agora = agoraISO_(), ops = [];
  d.cartoes.forEach(function (c) { porId[c.id] = c; });
  (lista || []).forEach(function (m) {
    var c = m && porId[m.id]; if (!c || c.excluido) return;
    var veio = String(m.status_em || ''), aqui = String(c.status_em || '');
    if (!/^\d{4}-\d{2}-\d{2}T/.test(veio) || veio <= aqui) return;
    var b = m.bloqueado === true || m.bloqueado === 'true' || m.bloqueado === 'TRUE';
    var r = JSON.parse(JSON.stringify(c));
    r.bloqueado = b;
    r.recebido_em = b && /^\d{4}-\d{2}-\d{2}$/.test(String(m.recebido_em || '')) ? String(m.recebido_em) : '';
    r.validade_mes = /^\d{4}-(0[1-9]|1[0-2])$/.test(String(m.validade_mes || '')) ? String(m.validade_mes) : '';
    r.funcao = /^(credito|debito|multiplo)$/.test(String(m.funcao || '')) ? String(m.funcao) : '';   // Leva 3.4
    r.status_em = veio; r.atualizado_em = agora;
    ops.push({ tabela: 'cartoes', registro: r });
  });
  return ops.length ? push_(ops).gravados : 0;
}

function configMilhas_() {
  var p = PropertiesService.getScriptProperties(), url = p.getProperty('MILHAS_URL'), token = p.getProperty('MILHAS_TOKEN');
  if (!url || !token) throw erro_('sem_milhas', 'Integração com o Milhas não configurada: crie MILHAS_URL e MILHAS_TOKEN (rode gerarTokenMilhas).');
  return { url: url, token: token };
}
function chamarMilhas_(corpo) {
  var cfg = configMilhas_(), url = cfg.url;
  corpo.fin_token = cfg.token;
  var resp = UrlFetchApp.fetch(url, { method: 'post', contentType: 'text/plain;charset=utf-8', payload: JSON.stringify(corpo), muteHttpExceptions: true, followRedirects: true });
  var j; try { j = JSON.parse(resp.getContentText()); } catch (e) { throw erro_('milhas', 'O Minhas Milhas não respondeu (HTTP ' + resp.getResponseCode() + '). Confira MILHAS_URL.'); }
  if (!j.ok) throw erro_('milhas', 'Minhas Milhas: ' + (j.erro === 'acao_invalida' ? 'servidor desatualizado — publique a versão 1.20.0 do Milhas.' : (j.mensagem || j.erro)));
  return j;
}
/** Cartões que já existem no Milhas (para trazer com o mesmo id, sem duplicar). */
function milhasCartoes_() { var l = chamarMilhas_({ acao: 'fin_cartoes' }).cartoes || []; return { cartoes: l, atualizados: aplicarSituacaoMilhas_(l) }; }
/** Envia cadastro básico + gasto por mês de fatura de cada cartão. */
function milhasSync_() {
  configMilhas_();
  var d = pull_('').dados;
  var cartoes = d.cartoes.filter(function (c) { return !c.excluido; }).map(function (c) {
    var o = {}; CAMPOS_MILHAS_.forEach(function (k) { o[k] = c[k]; });
    o.gastos = MFEngine.gastosPorMes(d, c.id);
    return o;
  });
  if (!cartoes.length) return { enviados: 0, atualizados: 0 };
  var r = chamarMilhas_({ acao: 'fin_sync', cartoes: cartoes });
  return { enviados: cartoes.length, gravados: r.gravados || 0, atualizados: aplicarSituacaoMilhas_(r.situacao) };
}
/** Rode uma vez no editor: cria a senha da integração e mostra no log para você copiar em FIN_TOKEN do Milhas. */
function gerarTokenMilhas() {
  var t = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  PropertiesService.getScriptProperties().setProperty('MILHAS_TOKEN', t);
  Logger.log('MILHAS_TOKEN criado. No Apps Script do Minhas Milhas, crie a propriedade FIN_TOKEN com este valor:\n' + t);
  return t;
}

// ---------------------------------------------------------------- Drive: pasta pai e subpastas

function pastaPai_() {
  var id = PropertiesService.getScriptProperties().getProperty('PASTA_DRIVE') || PASTA_PAI_PADRAO;
  try { return DriveApp.getFolderById(id); }
  catch (e) { throw erro_('sem_pasta', 'Não consegui abrir a pasta do Drive (' + id + '). Confira se ela existe e é sua.'); }
}
/** Subpasta dentro da pasta pai (cria na primeira vez). Toda pasta nova do app passa por aqui. */
function subpasta_(nome) {
  var pai = pastaPai_(), it = pai.getFoldersByName(nome);
  return it.hasNext() ? it.next() : pai.createFolder(nome);
}
/** Leva 3.5: cotações em reais (AwesomeAPI, cotação de compra). Cache de 1 hora. Devolve { cotacoes: { USD: { valor, em, fonte } } }. */
function cotacoes_(moedas) {
  var lista = (moedas || []).map(function (m) { return String(m).toUpperCase(); }).filter(function (m) { return /^[A-Z]{3}$/.test(m) && m !== 'BRL'; }).slice(0, 20);
  if (!lista.length) return { cotacoes: {} };
  var cache = CacheService.getScriptCache(), chave = 'cot_' + lista.slice().sort().join('_'), guardado = cache.get(chave);
  if (guardado) return { cotacoes: JSON.parse(guardado) };
  var resp = UrlFetchApp.fetch('https://economia.awesomeapi.com.br/json/last/' + lista.map(function (m) { return m + '-BRL'; }).join(','), { muteHttpExceptions: true });
  if (resp.getResponseCode() !== 200) throw erro_('cotacao', 'Não consegui buscar as cotações agora (HTTP ' + resp.getResponseCode() + '). Informe à mão em Mais › Cotações.');
  var j = JSON.parse(resp.getContentText()), out = {};
  lista.forEach(function (m) {
    var x = j[m + 'BRL'];
    if (x && Number(x.bid) > 0) out[m] = { valor: Math.round(Number(x.bid) * 10000) / 10000, em: String(x.create_date || '').slice(0, 10), fonte: 'AwesomeAPI' };
  });
  cache.put(chave, JSON.stringify(out), 3600);
  return { cotacoes: out };
}

/** Leva 3: anexo (portaria, holerite…) numa subpasta da pasta pai. Devolve { id, url, nome }. */
var TIPOS_ANEXO_ = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
var PASTAS_ANEXO_ = { portarias: 'Portarias', holerites: 'Holerites', outros: 'Outros' };
function upload_(req) {
  var ext = TIPOS_ANEXO_[req.mime];
  if (!ext) throw erro_('anexo_invalido', 'Envie PDF ou imagem (JPG, PNG).');
  var b64 = String(req.base64 || '').replace(/^data:[^,]*,/, '');
  if (!b64) throw erro_('anexo_invalido', 'Arquivo vazio.');
  if (b64.length > 14 * 1024 * 1024) throw erro_('anexo_grande', 'Arquivo maior que 10 MB.');
  var nome = String(req.nome || ('anexo.' + ext)).replace(/[\\/:*?"<>|]/g, '_').slice(0, 120);
  var pasta = subpasta_(PASTAS_ANEXO_[req.pasta] || PASTAS_ANEXO_.outros);
  var arq = pasta.createFile(Utilities.newBlob(Utilities.base64Decode(b64), req.mime, nome));
  return { anexo: { id: arq.getId(), url: arq.getUrl(), nome: arq.getName() } };
}

/** Garante que a planilha está dentro da pasta pai (move se estiver em outro lugar). */
function planilhaNaPasta_(ssId) {
  var pai = pastaPai_(), arq = DriveApp.getFileById(ssId), pais = arq.getParents(), ja = false;
  while (pais.hasNext()) if (pais.next().getId() === pai.getId()) ja = true;
  if (!ja) arq.moveTo(pai);
  return pai.getName();
}

// ---------------------------------------------------------------- instalação

/** Cria (ou atualiza) a planilha. Pode rodar quantas vezes quiser: colunas novas só entram no fim. */
function setup() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('PLANILHA_ID');
  var ss = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.create('Minhas Finanças — Banco de dados');
  if (!id) props.setProperty('PLANILHA_ID', ss.getId());

  Object.keys(TABELAS).forEach(function (t) {
    var sh = ss.getSheetByName(NOMES_ABAS[t]) || ss.insertSheet(NOMES_ABAS[t]);
    var cols = TABELAS[t];
    var atual = sh.getLastRow() >= 1 ? sh.getRange(1, 1, 1, cols.length).getValues()[0] : [];
    atual.forEach(function (v, i) { if (v && v !== cols[i]) throw erro_('cabecalho', 'A coluna ' + (i + 1) + ' da aba ' + NOMES_ABAS[t] + ' é "' + v + '", esperado "' + cols[i] + '". Não mexa na ordem das colunas.'); });
    sh.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold').setBackground('#D3F9E8');
    sh.setFrozenRows(1);
    sh.getRange(1, 1, sh.getMaxRows(), cols.length).setNumberFormat('@');
    cols.forEach(function (c, i) { if (ehNum_(t, c)) sh.getRange(2, i + 1, sh.getMaxRows() - 1, 1).setNumberFormat('0.######'); });
  });
  var padrao = ss.getSheetByName('Página1') || ss.getSheetByName('Sheet1');
  if (padrao && ss.getSheets().length > 1) ss.deleteSheet(padrao);

  semear_();
  try { Logger.log('Planilha na pasta do Drive: ' + planilhaNaPasta_(ss.getId())); } catch (e) { Logger.log('Atenção: ' + (e.mensagem || e)); }
  Logger.log('Planilha pronta: ' + ss.getUrl());
  if (!props.getProperty('CLIENT_ID')) Logger.log('Falta a propriedade CLIENT_ID (veja o LEIA-ME).');
  if (!permitidos_().length) Logger.log('Falta a propriedade EMAILS_PERMITIDOS (seu e-mail).');
  return ss.getUrl();
}

/** Dados iniciais: tabelas oficiais (do motor) e configuração padrão. Não sobrescreve o que já existe. */
function semear_() {
  var atual = pull_('').dados, agora = agoraISO_(), ops = [];
  var temTab = {}; atual.tabelas_fiscais.forEach(function (t) { temTab[t.id] = 1; });
  MFEngine.TABELAS_INICIAIS.forEach(function (t) {
    if (!temTab[t.id]) ops.push({ tabela: 'tabelas_fiscais', registro: { id: t.id, tipo: t.tipo, vigencia: t.vigencia, dados: JSON.stringify(t.dados), obs: t.obs, atualizado_em: agora } });
  });
  var temCfg = {}; atual.config.forEach(function (c) { temCfg[c.id] = 1; });
  [['regime_prev', 'rpps'], ['dependentes', '0'], ['margem_pct', '35']].forEach(function (c) {
    if (!temCfg[c[0]]) ops.push({ tabela: 'config', registro: { id: c[0], valor: c[1], atualizado_em: agora } });
  });
  if (ops.length) push_(ops);
}

/** Teste rápido no editor: confere planilha e propriedades. */
function diagnostico() {
  var props = PropertiesService.getScriptProperties();
  Logger.log('Versão do servidor: ' + VERSAO_API);
  Logger.log('PLANILHA_ID: ' + (props.getProperty('PLANILHA_ID') || '(falta — rode setup)'));
  Logger.log('CLIENT_ID: ' + (props.getProperty('CLIENT_ID') ? 'ok' : '(falta)'));
  Logger.log('EMAILS_PERMITIDOS: ' + (permitidos_().join(', ') || '(falta)'));
  Logger.log('Integração Milhas: ' + (props.getProperty('MILHAS_URL') && props.getProperty('MILHAS_TOKEN') ? 'configurada' : '(falta MILHAS_URL/MILHAS_TOKEN)'));
  try { Logger.log('Pasta do Drive: ' + pastaPai_().getName()); } catch (e) { Logger.log('Pasta do Drive: ' + e.mensagem); }
  var p = pull_('');
  Object.keys(p.dados).forEach(function (t) { Logger.log(t + ': ' + p.dados[t].length + ' registros'); });
}
