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

var VERSAO_API = '1.31.0';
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
                      'conta_id', 'sem_limite', 'limite_compartilhado', 'cotacao_pontos', 'inativo'],   // Leva 4: limite_compartilhado (Banco do Brasil: limite único)   // Leva 3.6: sem_limite = sem limite pré-definido (ex.: Amex Platinum) · Leva 3.5: cartão ligado a uma conta (ex.: cartão Wise → conta Wise)   // Leva 3.3 (+ funcao na 3.4): situação do cartão, igual nos dois apps
  compras:           ['id', 'data', 'descricao', 'valor', 'parcelas', 'cartao_id', 'origem', 'obs', 'atualizado_em', 'excluido',
                      'moeda', 'valor_moeda', 'cotacao', 'iof_pct',   // Leva 3.5: compra em moeda estrangeira (valor = em reais)
                      'fatura_mes', 'parcela_ini', 'parcela_total', 'tipo', 'categoria_id', 'pessoa_id', 'pessoa_valor', 'chave', 'final', 'importacao_id',
                      'rateio',   // Leva 4.1: compra dividida em categorias (JSON)
                      'ir_tipo', 'ir_prestador', 'ir_doc', 'ir_beneficiario', 'ir_anexo',   // Leva 4.2: imposto de renda
                      'divisao', 'fantasia', 'rodizio_id', 'recorrente_id', 'conta_pagar_id', 'ir_cat', 'parcelas_valores'],   // Leva 4.4: dividida entre várias pessoas (JSON) e nome fantasia   // Leva 4: importação de faturas, categoria e parte de outra pessoa
  faturas:           ['id', 'cartao_id', 'mes', 'paga', 'pago_valor', 'pago_em', 'obs', 'atualizado_em', 'excluido',
                      'vencimento', 'fechamento', 'pontos_creditados', 'tarefa_id'],   // Leva 4.1 (+ pontos creditados pelo programa): datas reais (lidas do PDF), quando o dia do cartão mudou
  // Leva 3.2 — contas correntes com cheque especial
  contas:            ['id', 'banco', 'apelido', 'agencia', 'numero', 'cor', 'limite_especial', 'juros_am', 'dia_cobranca', 'dias_sem_juros', 'iof_dia', 'iof_adicional',
                      'saldo', 'saldo_em', 'negativo_desde', 'obs', 'atualizado_em', 'excluido',
                      'tipo', 'moeda', 'saldos_moedas'],   // Leva 3.5: conta digital multimoeda
  // Leva 4 — despesas e o que me devem
  categorias:        ['id', 'nome', 'cor', 'ordem', 'atualizado_em', 'excluido', 'pai_id', 'teto'],   // Leva 4.4: subcategoria · Leva 8: teto por mês (freio de gastos)
  regras:            ['id', 'loja', 'categoria_id', 'pessoa_id', 'atualizado_em', 'excluido', 'ir_tipo', 'ir_prestador', 'ir_doc', 'fantasia', 'mov_tipo'],   // aprendizado: loja → categoria (e pessoa)
  pessoas:           ['id', 'nome', 'relacao', 'telefone', 'obs', 'atualizado_em', 'excluido', 'saldo_inicial', 'saldo_inicial_em', 'saldo_inicial_obs'],   // Leva 4.3: saldo antes do início do controle
  pessoa_lanc:       ['id', 'pessoa_id', 'data', 'tipo', 'valor', 'conta_id', 'obs', 'atualizado_em', 'excluido', 'parcelas', 'primeira', 'categoria_id'],   // tipo: recebi | emprestei | perdoei (presente: não cobrou)
  // Leva 4.2 — despesas pagas fora do cartão (PIX, boleto, dinheiro)
  despesas:          ['id', 'data', 'descricao', 'valor', 'categoria_id', 'conta_id', 'obs', 'atualizado_em', 'excluido', 'ir_tipo', 'ir_prestador', 'ir_doc', 'ir_beneficiario', 'ir_anexo', 'fantasia', 'conta_pagar_id'],
  importacoes:       ['id', 'cartao_id', 'mes', 'banco', 'vencimento', 'total', 'soma', 'linhas', 'novas', 'repetidas', 'arquivo', 'atualizado_em', 'excluido', 'conta_id', 'antes', 'estornada_em'],   // Leva 7.1: antes = conta antes do extrato (para desfazer)
  // Leva 5 — lançamentos dos extratos das contas (valor com sinal: + entrou, - saiu)
  movimentos:        ['id', 'conta_id', 'data', 'descricao', 'detalhe', 'valor', 'tipo', 'categoria_id', 'pessoa_id', 'cartao_id', 'fatura_mes', 'fantasia', 'obs', 'chave', 'importacao_id', 'lanc_id', 'ir_tipo', 'ir_prestador', 'ir_doc', 'ir_beneficiario', 'atualizado_em', 'excluido', 'moeda', 'bolao_id', 'investimento_id', 'invest_dono'],
  // Leva 5.2 — bolão / vaquinha (participantes: JSON [{ pessoa_id, valor }])
  boloes:            ['id', 'nome', 'data', 'categoria_id', 'participantes', 'obs', 'encerrado', 'atualizado_em', 'excluido'],
  // Leva 5.2 — rodízio (assinatura dividida: cada mês um paga; sequencia: JSON ['eu', pessoa_id, …])
  rodizios:          ['id', 'nome', 'valor', 'dia', 'mes_inicio', 'sequencia', 'cartao_id', 'loja', 'categoria_id', 'ativo', 'obs', 'atualizado_em', 'excluido'],
  // Leva 5.3 — compras recorrentes (todo mês até cancelar): academia, celular, convênio, clubes…
  recorrentes:       ['id', 'nome', 'valor', 'dia', 'mes_inicio', 'cancelada_em', 'cartao_id', 'conta_id', 'loja', 'categoria_id', 'ir_tipo', 'ir_prestador', 'ir_doc', 'obs', 'atualizado_em', 'excluido', 'reajustes', 'cobranca', 'itens'],
  // Leva 6 — investimentos (Tesouro, CDB, títulos) e seus movimentos (aporte, resgate, saldo atualizado), com o dono do dinheiro
  investimentos:     ['id', 'nome', 'tipo', 'instituicao', 'conta_id', 'indexador', 'taxa_aa', 'vencimento', 'liquidez', 'encerrado', 'obs', 'atualizado_em', 'excluido', 'cnpj', 'regime_ir'],
  invest_movs:       ['id', 'investimento_id', 'data', 'tipo', 'valor', 'dono', 'obs', 'mov_id', 'atualizado_em', 'excluido'],
  // Leva 6.1 — contas a pagar (boletos, recorrentes por boleto, dívidas com amigos) e como foram quitadas
  contas_pagar:      ['id', 'descricao', 'valor', 'vencimento', 'categoria_id', 'pessoa_id', 'recorrente_id', 'mes', 'paga', 'pago_em', 'forma', 'conta_id', 'cartao_id', 'valor_pago', 'parcelas', 'tarefa_id', 'obs', 'atualizado_em', 'excluido', 'grupo_id', 'parcela_n', 'parcela_de'],
  // Leva 9: notificações do banco / SMS que chegam do celular e esperam você lançar
  capturas:          ['id', 'recebida_em', 'origem', 'app', 'titulo', 'texto', 'valor', 'moeda', 'tipo', 'final', 'loja', 'data', 'banco', 'cartao_id', 'conta_id', 'status', 'lancamento_id', 'atualizado_em', 'excluido']
};
var NOMES_ABAS = { capturas: 'Capturas', config: 'Config', tabelas_fiscais: 'Tabelas_Fiscais', rubricas: 'Rubricas', aumentos: 'Aumentos',
  receitas: 'Receitas_Avulsas', emprestimos: 'Emprestimos', emprestimo_pagtos: 'Emprestimo_Pagtos', cartoes: 'Cartoes', compras: 'Compras', faturas: 'Faturas', contas: 'Contas',
  categorias: 'Categorias', regras: 'Regras_Categoria', pessoas: 'Pessoas', pessoa_lanc: 'Pessoas_Lancamentos', importacoes: 'Importacoes', despesas: 'Despesas', movimentos: 'Movimentos', boloes: 'Boloes', rodizios: 'Rodizios', recorrentes: 'Recorrentes', investimentos: 'Investimentos', invest_movs: 'Investimentos_Movimentos', contas_pagar: 'Contas_a_Pagar' };
var CAMPOS_BOOL = { inativo: 1, bloqueado: 1, excluido: 1, base_pct: 1, reajusta: 1, incide_prev: 1, incide_ir: 1, deduz_ir: 1, carne_leao: 1, em_folha: 1, cobranded: 1, paga: 1, sem_limite: 1, encerrado: 1, ativo: 1 };
var CAMPOS_NUM = { valor: 1, pct: 1, parte_pct: 1, livro_caixa: 1, parcelas: 1, parcela_valor: 1, taxa_am: 1, cet_am: 1,
  pts_por_dolar: 1, anuidade: 1, anuidade_desc: 1, anuidade_mensal: 1, vip_acessos: 1, limite_total: 1, dia_fechamento: 1, dia_vencimento: 1, pago_valor: 1, quantidade: 1,
  limite_especial: 1, valor_moeda: 1, cotacao: 1, iof_pct: 1, juros_am: 1, dia_cobranca: 1, dias_sem_juros: 1, iof_dia: 1, iof_adicional: 1, saldo: 1,
  parcela_ini: 1, parcela_total: 1, pessoa_valor: 1, pontos_creditados: 1, cotacao_pontos: 1, saldo_inicial: 1, ordem: 1, total: 1, soma: 1, linhas: 1, novas: 1, repetidas: 1, dia: 1, taxa_aa: 1, valor_pago: 1 };
var CAMPOS_DATA = { cancelada_em: 1, recebido_em: 1, vigencia: 1, inicio: 1, fim: 1, data: 1, primeira: 1, quitado_em: 1, anuidade_ate: 1, anuidade_inicio: 1, cancelado_em: 1, pago_em: 1, saldo_em: 1, negativo_desde: 1, vencimento: 1, fechamento: 1, saldo_inicial_em: 1 };
var TIPOS_VALIDOS = {
  tabelas_fiscais: { tipo: { irpf: 1, irpf_redutor: 1, irpf_anual: 1, prev_rpps: 1, prev_inss: 1, salarial: 1 } },
  rubricas: { tipo: { provento: 1, desconto: 1 }, forma: { fixo: 1, pct: 1, tabela: 1, quinquenio: 1, hora_extra: 1 } },
  emprestimos: { tipo: { consignado: 1, maquininha: 1, pessoal: 1, rotativo: 1, parc_fatura: 1, outro: 1 } },
  cartoes: { funcao: { credito: 1, debito: 1, multiplo: 1 } },
  compras: { tipo: { compra: 1, credito: 1, encargo: 1, anuidade: 1, saldo: 1 }, ir_tipo: { saude: 1, educacao: 1, livro_caixa: 1, previdencia: 1, pensao: 1 } },
  pessoa_lanc: { tipo: { recebi: 1, emprestei: 1, perdoei: 1 } },
  investimentos: { tipo: { tesouro_selic: 1, tesouro_ipca: 1, tesouro_pre: 1, cdb: 1, lci_lca: 1, lc: 1, poupanca: 1, caixinha: 1, pgbl: 1, vgbl: 1, outro: 1 }, liquidez: { diaria: 1, vencimento: 1 }, regime_ir: { progressivo: 1, regressivo: 1 } },
  invest_movs: { tipo: { aporte: 1, resgate: 1, saldo: 1 } },
  contas_pagar: { forma: { conta: 1, cartao: 1, dinheiro: 1 } },
  capturas: { status: { pendente: 1, lancado: 1, ignorado: 1 }, tipo: { compra: 1, debito: 1, pix_enviado: 1, pix_recebido: 1, estorno: 1 } },
  recorrentes: { cobranca: { cartao: 1, debito: 1, boleto: 1 }, ir_tipo: { saude: 1, educacao: 1, livro_caixa: 1, previdencia: 1, pensao: 1 } },
  despesas: { ir_tipo: { saude: 1, educacao: 1, livro_caixa: 1, previdencia: 1, pensao: 1 } },
  movimentos: { tipo: { gasto: 1, fatura: 1, transferencia: 1, pessoa: 1, emprestimo: 1, receita: 1, salario: 1, estorno: 1, bolao: 1, investimento: 1, ignorar: 1 }, ir_tipo: { saude: 1, educacao: 1, livro_caixa: 1, previdencia: 1, pensao: 1 } }
};
var LIMITE_CELULA_ = 48000;   // o Sheets aceita no máximo 50.000 caracteres por célula

// ---------------------------------------------------------------- entrada HTTP

function doGet() {
  return json_({ ok: true, app: 'Minhas Finanças', versao: VERSAO_API });
}

function doPost(e) {
  try {
    var req = lerPedido_(e);
    if (req.acao === 'captura') return json_(capturaRecebida_(req));   // Leva 9: vem do celular (MacroDroid/Atalhos), com a chave de captura, sem login Google
    var email = verificarLogin_(req.token);
    var sessao = novaSessao_(email);
    CTX_ = contexto_(email);   // Leva 7: cada usuário tem a sua planilha e a sua pasta
    if (!CTX_.principal && req.acao === 'pull') marcarAcesso_(email);
    var r;
    if (req.acao === 'ping') r = { email: email };
    else if (req.acao === 'usuarios') r = { usuarios: listarUsuarios_() };
    else if (req.acao === 'resumo_agora') r = resumosSemanais();   // Leva 8.3
    else if (req.acao === 'usuario_salvar') r = salvarUsuario_(req);
    else if (req.acao === 'pull') r = pull_(req.desde || '');
    else if (req.acao === 'push') r = push_(req.ops || []);
    else if (req.acao === 'milhas_cartoes') r = milhasCartoes_();
    else if (req.acao === 'upload') r = upload_(req);
    else if (req.acao === 'cotacoes') r = cotacoes_(req.moedas || []);
    else if (req.acao === 'milhas_sync') r = milhasSync_();
    else if (req.acao === 'ia_ler') r = iaLer_(req);
    else if (req.acao === 'noticias_fin') r = noticiasFin_(req);
    else if (req.acao === 'ia_conselho') r = iaConselho_(req);   // Leva 8.4
    else if (req.acao === 'captura_chave') r = capturaChave_(req);   // Leva 9
    else if (req.acao === 'irpf_verificar') r = irpfVerificar_(req);   // Leva 10
    else if (req.acao === 'irpf_aplicar') r = irpfAplicar_(req);
    else if (req.acao === 'selic') r = selicDaConta_();
    else if (req.acao === 'tarefa_google') r = tarefaGoogle_(req);
    else if (req.acao === 'tarefas_google') r = tarefasGoogle_(req);   // Leva 10.2
    else if (req.acao === 'lembrete_agora') r = lembretesDiarios();
    else throw erro_('acao_invalida', 'Ação desconhecida: ' + req.acao + '. O servidor pode estar desatualizado.');
    r.ok = true;
    r.sessao = sessao;   // o app passa a usar isto no lugar do token do Google (que vence em 1h)
    r.conta = { email: CTX_.email, nome: CTX_.nome, dono: CTX_.dono, principal: CTX_.principal };
    r.agora = agoraISO_();
    r.versao = VERSAO_API;   // o app compara com o API_MIN dele e avisa "Atualize o servidor"
    return json_(r);
  } catch (err) {
    var msg = String(err && (err.mensagem || err.message) || err);
    if (!err.codigo && /permiss|permission|autoriza|authoriz/i.test(msg) && /send_mail|tasks|MailApp|script\./i.test(msg))   // Leva 10.1: servidor publicado sem as permissões do appsscript.json
      return json_({ ok: false, erro: 'sem_autorizacao', mensagem: 'O servidor ainda não tem permissão para ' + (/tasks/i.test(msg) ? 'o Google Tarefas' : 'enviar e-mail') + '. No Apps Script: atualize o appsscript.json, rode "setup", aceite as permissões e publique uma nova versão.', versao: VERSAO_API });
    return json_({ ok: false, erro: err.codigo || 'erro', mensagem: err.mensagem || msg, versao: VERSAO_API });
  }
}

/** Leva 9: aceita JSON no corpo (o normal) ou formulário/parâmetros (alguns apps de automação mandam assim). */
function lerPedido_(e) {
  var txt = (e && e.postData && e.postData.contents) || '';
  var p = (e && e.parameter) || {}, o = {};
  try { var j = JSON.parse(txt || '{}'); if (j && typeof j === 'object' && (j.acao || j.token || !Object.keys(p).length)) return j; } catch (x) {}
  Object.keys(p).forEach(function (k) { o[k] = p[k]; });   // parâmetros na URL ou formulário (o MacroDroid codifica sozinho: aspas no texto não quebram)
  if (!o.acao && o.chave) o.acao = 'captura';
  if (!o.texto && txt && o.acao === 'captura') o.texto = txt;
  return o;
}

// ---------------------------------------------------------------- Leva 9: captura de notificações do banco e SMS
/* O celular manda cada notificação para este endereço com uma chave longa, gerada aqui e mostrada só no app
   (nunca no chat). CAPTURA_CHAVES = {"chave": "email"} nas Propriedades. Gerar de novo invalida a antiga. */
function chavesCaptura_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('CAPTURA_CHAVES') || '{}') || {}; } catch (e) { return {}; } }
function capturaChave_(req) {
  var ch = chavesCaptura_(), atual = '';
  Object.keys(ch).forEach(function (k) { if (ch[k] === CTX_.email) atual = k; });
  if (!atual || req.nova) {
    if (atual) delete ch[atual];
    atual = 'mf' + Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '').slice(0, 12);
    ch[atual] = CTX_.email;
    PropertiesService.getScriptProperties().setProperty('CAPTURA_CHAVES', JSON.stringify(ch));
  }
  var url = ''; try { url = ScriptApp.getService().getUrl() || ''; } catch (e) { url = ''; }
  return { chave: atual, url: url };
}
function capturaRecebida_(req) {
  try {
    var chave = String(req.chave || ''), email = chave.length >= 32 ? chavesCaptura_()[chave] : '';
    if (!email) return { ok: false, erro: 'chave_invalida', mensagem: 'Chave de captura inválida. Gere uma nova no app (Mais › Capturar notificações).' };
    var cache = CacheService.getScriptCache(), kc = 'cap_' + chave.slice(-10) + '_' + Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyyMMdd'), n = Number(cache.get(kc) || 0);
    if (n >= 300) return { ok: false, erro: 'limite', mensagem: 'Muitas notificações hoje.' };
    cache.put(kc, String(n + 1), 21600);
    CTX_ = contexto_(email);
    var texto = String(req.texto || req.mensagem || req.notificacao || req.sms || '').slice(0, 1000), titulo = String(req.titulo || '').slice(0, 200), app = String(req.app || req.de || '').slice(0, 120);
    var agora = new Date().toISOString(), hoje = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd');
    var l = MFEngine.lerNotificacao(texto, titulo, app, hoje);
    if (!l) return { ok: true, ignorada: true, versao: VERSAO_API };   // não é lançamento (código, propaganda…): nem guarda
    LockService.getScriptLock().waitLock(20000);   // duas cópias ao mesmo tempo não passam juntas pela checagem de repetida
    var db = pull_('').dados, nova = { recebida_em: agora, valor: l.valor, tipo: l.tipo, final: l.final };
    var rep = MFEngine.capturaRepetida(db.capturas || [], nova);
    if (rep) { LockService.getScriptLock().releaseLock(); return { ok: true, repetida: true, id: rep.id, versao: VERSAO_API }; }
    var dest = MFEngine.destinoCaptura(db, l, hoje);
    var reg = { id: 'cp_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), recebida_em: agora, origem: String(req.origem || (req.de ? 'sms' : 'app')).slice(0, 20), app: app, titulo: titulo, texto: texto,
      valor: l.valor, moeda: l.moeda, tipo: l.tipo, final: l.final, loja: l.loja, data: l.data, banco: l.banco, cartao_id: dest.cartao_id, conta_id: dest.conta_id, status: 'pendente', lancamento_id: '', atualizado_em: agora };
    push_([{ tabela: 'capturas', registro: reg }]);
    return { ok: true, id: reg.id, valor: l.valor, tipo: l.tipo, loja: l.loja, versao: VERSAO_API };
  } catch (err) {
    return { ok: false, erro: err.codigo || 'erro', mensagem: err.mensagem || String(err && err.message || err) };
  }
}

function json_(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }
function erro_(codigo, mensagem) { var e = new Error(mensagem); e.codigo = codigo; e.mensagem = mensagem; return e; }
function agoraISO_() { return new Date().toISOString(); }

// ---------------------------------------------------------------- login (só o seu e-mail)

var SESSAO_DIAS_ = 90;
/* Sessão do app: e-mail + validade assinados com um segredo que só o servidor tem (criado sozinho).
   Renova a cada uso. Para derrubar todos os aparelhos, apague a propriedade SESSAO_SEGREDO. */
function segredoSessao_() {
  var p = PropertiesService.getScriptProperties(), s = p.getProperty('SESSAO_SEGREDO');
  if (!s) { s = Utilities.getUuid() + Utilities.getUuid(); p.setProperty('SESSAO_SEGREDO', s); }
  return s;
}
function assinar_(corpo) { return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(corpo, segredoSessao_())); }
function novaSessao_(email) {
  var exp = Date.now() + SESSAO_DIAS_ * 864e5, corpo = 'mfs.' + Utilities.base64EncodeWebSafe(email) + '.' + exp;
  return { token: corpo + '.' + assinar_(corpo), exp: exp };
}
function lerSessao_(token) {
  var p = String(token).split('.');
  if (p.length !== 4 || assinar_(p.slice(0, 3).join('.')) !== p[3] || Number(p[2]) < Date.now()) throw erro_('login_invalido', 'Sessão vencida. Entre de novo.');
  var email = Utilities.newBlob(Utilities.base64DecodeWebSafe(p[1])).getDataAsString();
  if (!temAcesso_(email)) throw erro_('sem_permissao', 'O e-mail ' + email + ' não tem acesso.');
  return email;
}

function verificarLogin_(token) {
  if (!token) throw erro_('sem_login', 'Entre com a sua conta Google.');
  if (String(token).indexOf('mfs.') === 0) return lerSessao_(token);
  var props = PropertiesService.getScriptProperties();
  var cache = CacheService.getScriptCache();
  var chave = 'tk_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, token)).substring(0, 43);
  var emCache = cache.get(chave);
  if (emCache) { if (!temAcesso_(emCache)) throw erro_('sem_permissao', 'O e-mail ' + emCache + ' não tem acesso.'); return emCache; }

  var resp = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(token), { muteHttpExceptions: true });
  if (resp.getResponseCode() !== 200) throw erro_('login_invalido', 'Login expirado. Entre de novo.');
  var info = JSON.parse(resp.getContentText());
  if (!props.getProperty('CLIENT_ID')) throw erro_('sem_config', 'Falta a propriedade CLIENT_ID no Apps Script.');
  if (info.aud !== props.getProperty('CLIENT_ID')) throw erro_('login_invalido', 'Login de outro aplicativo.');
  if (String(info.email_verified) !== 'true') throw erro_('login_invalido', 'E-mail não verificado.');
  var email = String(info.email || '').toLowerCase();
  if (!temAcesso_(email)) throw erro_('sem_permissao', 'O e-mail ' + email + ' não tem acesso. Peça ao dono do Minhas Finanças para incluir você.');

  var restante = Number(info.exp) - Math.floor(Date.now() / 1000) - 60;
  cache.put(chave, email, Math.max(60, Math.min(21600, restante)));
  return email;
}

function permitidos_() {
  return String(PropertiesService.getScriptProperties().getProperty('EMAILS_PERMITIDOS') || '')
    .toLowerCase().split(/[\s,;]+/).filter(function (s) { return s; });
}

// ---------------------------------------------------------------- Leva 7: vários usuários, cada um com a sua planilha
/* Conta principal = e-mails de EMAILS_PERMITIDOS (a sua planilha de sempre, PLANILHA_ID). O dono é o 1º deles (ou DONO_EMAIL):
   só ele inclui, bloqueia ou desbloqueia usuários. Cada usuário incluído ganha uma planilha e uma pasta próprias em
   <pasta do app>/Usuários/<nome>; o app abre só a dele. A lista fica na propriedade USUARIOS (JSON por e-mail). */
var CTX_ = null;
function donoEmail_() { return String(PropertiesService.getScriptProperties().getProperty('DONO_EMAIL') || permitidos_()[0] || '').toLowerCase(); }
function usuarios_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('USUARIOS') || '{}') || {}; } catch (e) { return {}; } }
function gravarUsuarios_(u) { PropertiesService.getScriptProperties().setProperty('USUARIOS', JSON.stringify(u)); }
function temAcesso_(email) { if (permitidos_().indexOf(email) >= 0) return true; var u = usuarios_()[email]; return !!(u && u.ativo !== false && u.planilha_id); }
function contexto_(email) {
  if (permitidos_().indexOf(email) >= 0) return { email: email, nome: '', principal: true, dono: email === donoEmail_(), planilhaId: '', pastaId: '' };
  var u = usuarios_()[email];
  if (!u || u.ativo === false || !u.planilha_id) throw erro_('sem_permissao', 'O e-mail ' + email + ' não tem acesso.');
  return { email: email, nome: u.nome || '', principal: false, dono: false, planilhaId: u.planilha_id, pastaId: u.pasta_id || '' };
}
function marcarAcesso_(email) {   // no máximo uma vez por dia (para o dono ver quem está usando)
  var u = usuarios_(), hoje = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd');
  if (u[email] && String(u[email].ultimo_acesso || '').slice(0, 10) !== hoje) { u[email].ultimo_acesso = hoje; gravarUsuarios_(u); }
}
function soDono_() { if (!CTX_ || !CTX_.dono) throw erro_('sem_permissao', 'Só o dono do Minhas Finanças pode incluir ou bloquear usuários.'); }
function soPrincipal_(oque) { if (CTX_ && !CTX_.principal) throw erro_('so_principal', oque + ' é só da conta principal.'); }
function listarUsuarios_() {
  soDono_();
  var u = usuarios_();
  return Object.keys(u).sort(function (a, b) { return String(u[a].nome || a).localeCompare(String(u[b].nome || b), 'pt-BR'); }).map(function (e) {
    return { email: e, nome: u[e].nome || '', ativo: u[e].ativo !== false, criado_em: u[e].criado_em || '', ultimo_acesso: u[e].ultimo_acesso || '' };
  });
}
function salvarUsuario_(req) {
  soDono_();
  var email = String(req.email || '').trim().toLowerCase(), nome = String(req.nome || '').trim().slice(0, 60);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw erro_('usuario_invalido', 'Informe um e-mail válido (o mesmo da conta Google da pessoa).');
  if (permitidos_().indexOf(email) >= 0) throw erro_('usuario_invalido', 'Esse e-mail já é da conta principal.');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var u = usuarios_(), atual = u[email];
    if (!atual) {
      if (!nome) throw erro_('usuario_invalido', 'Informe o nome.');
      var pasta = subpastaDoApp_('Usuários').createFolder(nome + ' (' + email + ')');
      var ss = SpreadsheetApp.create('Minhas Finanças — ' + nome);
      DriveApp.getFileById(ss.getId()).moveTo(pasta);
      prepararPlanilha_(ss);
      var antes = CTX_; CTX_ = { email: email, nome: nome, principal: false, dono: false, planilhaId: ss.getId(), pastaId: pasta.getId() };
      try { semear_(); } finally { CTX_ = antes; }
      u[email] = { nome: nome, planilha_id: ss.getId(), pasta_id: pasta.getId(), criado_em: agoraISO_(), ativo: true };
    } else {
      if (nome) atual.nome = nome;
      if (req.ativo !== undefined) atual.ativo = req.ativo === true || req.ativo === 'true';
    }
    gravarUsuarios_(u);
  } finally { lock.releaseLock(); }
  return { usuarios: listarUsuarios_() };
}
/** Roda o que for preciso em cada planilha: a principal e a de cada usuário ativo (lembretes, cotações, setup). */
function paraCadaConta_(fn) {
  var feitos = [], antes = CTX_;
  var contas = [{ email: permitidos_()[0] || '', nome: '', principal: true, dono: true, planilhaId: '', pastaId: '' }];
  var u = usuarios_(); Object.keys(u).forEach(function (e) { if (u[e].ativo !== false && u[e].planilha_id) contas.push({ email: e, nome: u[e].nome || '', principal: false, dono: false, planilhaId: u[e].planilha_id, pastaId: u[e].pasta_id || '' }); });
  contas.forEach(function (c) { CTX_ = c; try { feitos.push({ email: c.email, r: fn(c) }); } catch (e) { feitos.push({ email: c.email, erro: String(e.mensagem || e.message || e) }); Logger.log('Conta ' + c.email + ': ' + (e.mensagem || e.message || e)); } });
  CTX_ = antes;
  return feitos;
}

// ---------------------------------------------------------------- planilha

function planilha_() {
  if (CTX_ && CTX_.planilhaId) return SpreadsheetApp.openById(CTX_.planilhaId);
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
  if (tabela === 'compras' && !(Number(r.valor) > 0 || (r.tipo === 'credito' && Number(r.valor) < 0))) throw erro_('registro_invalido', 'Compra sem valor.');   // Leva 4: estorno/crédito é negativo
  if (tabela === 'compras' && r.fatura_mes && !/^\d{4}-\d{2}$/.test(String(r.fatura_mes))) throw erro_('registro_invalido', 'Mês da fatura inválido na compra.');
  if (tabela === 'pessoa_lanc' && !(Number(r.valor) > 0)) throw erro_('registro_invalido', 'Lançamento sem valor.');
  if (tabela === 'invest_movs' && !(Number(r.valor) >= 0)) throw erro_('registro_invalido', 'Valor do investimento inválido.');
  if (tabela === 'movimentos' && !(Math.abs(Number(r.valor)) > 0)) throw erro_('registro_invalido', 'Movimento sem valor.');
  if (tabela === 'despesas' && !(Number(r.valor) > 0)) throw erro_('registro_invalido', 'Despesa sem valor.');
  if ((tabela === 'compras' || tabela === 'despesas') && r.ir_anexo && typeof r.ir_anexo === 'object') r.ir_anexo = JSON.stringify(r.ir_anexo);
  if (tabela === 'cartoes' && r.gastos && typeof r.gastos === 'object') r.gastos = JSON.stringify(r.gastos);
  if ((tabela === 'contas' || tabela === 'compras') && r.moeda && !/^[A-Z]{3}$/.test(String(r.moeda))) throw erro_('registro_invalido', 'Moeda inválida: ' + r.moeda + '.');
  if (tabela === 'compras' && r.rateio && typeof r.rateio === 'object') r.rateio = JSON.stringify(r.rateio);
  if (tabela === 'compras' && r.divisao && typeof r.divisao === 'object') r.divisao = JSON.stringify(r.divisao);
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
var CAMPOS_MILHAS_ = ['id', 'nome', 'banco', 'final', 'cor', 'cancelado_em', 'bloqueado', 'recebido_em', 'validade_mes', 'status_em', 'funcao', 'inativo'];
/* Leva 3.3: a situação do cartão (bloqueado, recebido em, validade) vai e volta entre os dois apps.
   Cada lado marca status_em quando muda; vale a mais nova. Aqui aplicamos o que veio do Milhas e for mais novo. */
var SITUACAO_ = ['bloqueado', 'recebido_em', 'validade_mes', 'funcao', 'cancelado_em', 'inativo'];   // Leva 8.3.2: cancelado e inativo também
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
    if (m.cancelado_em !== undefined) r.cancelado_em = /^\d{4}-\d{2}-\d{2}$/.test(String(m.cancelado_em || '')) ? String(m.cancelado_em) : '';   // Leva 8.3.2
    if (m.inativo !== undefined) r.inativo = m.inativo === true || m.inativo === 'true' || m.inativo === 'TRUE';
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
function milhasCartoes_() { soPrincipal_('A integração com o Minhas Milhas'); var l = chamarMilhas_({ acao: 'fin_cartoes' }).cartoes || []; return { cartoes: l, atualizados: aplicarSituacaoMilhas_(l) }; }
/** Envia cadastro básico + gasto por mês de fatura de cada cartão. */
function milhasSync_() {
  if (CTX_ && !CTX_.principal) throw erro_('sem_milhas', 'A integração com o Minhas Milhas é só da conta principal.');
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
  if (CTX_ && CTX_.pastaId) { try { return DriveApp.getFolderById(CTX_.pastaId); } catch (e) { throw erro_('sem_pasta', 'Não consegui abrir a sua pasta no Drive.'); } }
  return pastaDoApp_();
}
/** Pasta do app (a sua, do dono) — a de usuários fica dentro dela. */
function pastaDoApp_() {
  var id = PropertiesService.getScriptProperties().getProperty('PASTA_DRIVE') || PASTA_PAI_PADRAO;
  try { return DriveApp.getFolderById(id); }
  catch (e) { throw erro_('sem_pasta', 'Não consegui abrir a pasta do Drive (' + id + '). Confira se ela existe e é sua.'); }
}
function subpastaDoApp_(nome) { var pai = pastaDoApp_(), it = pai.getFoldersByName(nome); return it.hasNext() ? it.next() : pai.createFolder(nome); }
/** Subpasta dentro da pasta pai (cria na primeira vez). Toda pasta nova do app passa por aqui. */
function subpasta_(nome) {
  var pai = pastaPai_(), it = pai.getFoldersByName(nome);
  return it.hasNext() ? it.next() : pai.createFolder(nome);
}
/** Leva 3.5/3.6: cotações em reais. Tenta 3 fontes gratuitas, nesta ordem: AwesomeAPI → Frankfurter (BCE) → ExchangeRate-API.
    Cache de 1 hora. Devolve { cotacoes: { USD: { valor, em, fonte } }, falhas: [...] }. */
var FONTES_COTACAO_ = [
  { nome: 'AwesomeAPI', url: function (l) { return 'https://economia.awesomeapi.com.br/json/last/' + l.map(function (m) { return m + '-BRL'; }).join(','); },
    ler: function (j, l) { var o = {}; l.forEach(function (m) { var x = j[m + 'BRL']; if (x && Number(x.bid) > 0) o[m] = { valor: Number(x.bid), em: String(x.create_date || '').slice(0, 10) }; }); return o; } },
  { nome: 'Frankfurter (BCE)', url: function (l) { return 'https://api.frankfurter.app/latest?from=BRL&to=' + l.join(','); },
    ler: function (j, l) { var o = {}; l.forEach(function (m) { var r = j.rates && Number(j.rates[m]); if (r > 0) o[m] = { valor: 1 / r, em: String(j.date || '') }; }); return o; } },
  { nome: 'ExchangeRate-API', url: function () { return 'https://open.er-api.com/v6/latest/BRL'; },
    ler: function (j, l) { var o = {}, em = j.time_last_update_unix ? Utilities.formatDate(new Date(j.time_last_update_unix * 1000), 'America/Sao_Paulo', 'yyyy-MM-dd') : ''; l.forEach(function (m) { var r = j.rates && Number(j.rates[m]); if (r > 0) o[m] = { valor: 1 / r, em: em }; }); return o; } }
];
function buscarCotacoes_(lista) {
  var out = {}, falhas = [], faltam = lista.slice();
  for (var i = 0; i < FONTES_COTACAO_.length && faltam.length; i++) {
    var f = FONTES_COTACAO_[i];
    try {
      var resp = UrlFetchApp.fetch(f.url(faltam), { muteHttpExceptions: true });
      if (resp.getResponseCode() !== 200) { falhas.push(f.nome + ' (HTTP ' + resp.getResponseCode() + ')'); continue; }
      var achou = f.ler(JSON.parse(resp.getContentText()), faltam);
      Object.keys(achou).forEach(function (m) { out[m] = { valor: Math.round(achou[m].valor * 10000) / 10000, em: achou[m].em || Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd'), fonte: f.nome }; });
      faltam = faltam.filter(function (m) { return !out[m]; });
    } catch (e) { falhas.push(f.nome + ' (' + (e && e.message || e) + ')'); }
  }
  return { cotacoes: out, faltam: faltam, falhas: falhas };
}
function cotacoes_(moedas) {
  var lista = (moedas || []).map(function (m) { return String(m).toUpperCase(); }).filter(function (m) { return /^[A-Z]{3}$/.test(m) && m !== 'BRL'; }).slice(0, 20);
  if (!lista.length) return { cotacoes: {} };
  var cache = CacheService.getScriptCache(), chave = 'cot_' + lista.slice().sort().join('_'), guardado = cache.get(chave);
  if (guardado) return { cotacoes: JSON.parse(guardado) };
  var r = buscarCotacoes_(lista);
  if (!Object.keys(r.cotacoes).length) throw erro_('cotacao', 'Não consegui buscar as cotações agora (' + r.falhas.join('; ') + '). Informe à mão em Mais › Cotações.');
  cache.put(chave, JSON.stringify(r.cotacoes), 3600);
  return { cotacoes: r.cotacoes, faltam: r.faltam };
}
/** Moedas em uso na planilha: saldos das contas, compras e as cotações já guardadas. */
function moedasEmUso_(d) {
  var m = {};
  d.contas.forEach(function (c) {
    if (c.excluido) return;
    if (c.moeda && c.moeda !== 'BRL') m[c.moeda] = 1;
    try { (JSON.parse(c.saldos_moedas || '[]') || []).forEach(function (x) { if (x && x.moeda && x.moeda !== 'BRL') m[x.moeda] = 1; }); } catch (e) {}
  });
  d.compras.forEach(function (k) { if (!k.excluido && k.moeda && k.moeda !== 'BRL') m[k.moeda] = 1; });
  d.config.forEach(function (c) { if (c.id === 'cotacoes') { try { Object.keys(JSON.parse(c.valor || '{}')).forEach(function (k) { m[k] = 1; }); } catch (e) {} } });
  return Object.keys(m).filter(function (x) { return /^[A-Z]{3}$/.test(x); }).sort();
}
/** Roda sozinho a cada 6 horas (gatilho criado pelo setup): atualiza as cotações na planilha; o app recebe na próxima sincronização. */
function atualizarCotacoesAgora(ev) {
  if (CTX_ && !ev) return cotacoesDaConta_();
  try { verificacoesAuto_(); } catch (e) { Logger.log('Verificações automáticas: ' + (e.message || e)); }   // Leva 10: Selic e IRPF
  var r = paraCadaConta_(function () { return cotacoesDaConta_(); });
  return r[0] ? (r[0].r || { atualizadas: 0 }) : { atualizadas: 0 };
}
function cotacoesDaConta_() {
  var d = pull_('').dados, lista = moedasEmUso_(d);
  if (!lista.length) return { atualizadas: 0 };
  var r = buscarCotacoes_(lista);
  if (!Object.keys(r.cotacoes).length) { Logger.log('Cotações: nenhuma fonte respondeu — ' + r.falhas.join('; ')); return { atualizadas: 0, falhas: r.falhas }; }
  var atual = {}; d.config.forEach(function (c) { if (c.id === 'cotacoes') { try { atual = JSON.parse(c.valor || '{}') || {}; } catch (e) {} } });
  Object.keys(r.cotacoes).forEach(function (m) { atual[m] = r.cotacoes[m]; });
  push_([{ tabela: 'config', registro: { id: 'cotacoes', valor: JSON.stringify(atual), atualizado_em: agoraISO_() } }]);
  Logger.log('Cotações atualizadas: ' + Object.keys(r.cotacoes).map(function (m) { return m + ' ' + r.cotacoes[m].valor + ' (' + r.cotacoes[m].fonte + ')'; }).join(', '));
  return { atualizadas: Object.keys(r.cotacoes).length };
}
// ---------------------------------------------------------------- Leva 10: Selic do Banco Central e tabela do IRPF da Receita
/** Selic meta (série 432 do SGS/BCB). Uma busca por dia vale para todas as contas. */
function buscarSelic_() {
  var cache = CacheService.getScriptCache(), c = cache.get('selic_bcb');
  if (c) { try { return JSON.parse(c); } catch (e) {} }
  var resp = UrlFetchApp.fetch('https://api.bcb.gov.br/dados/serie/bcdata.sgs.432/dados/ultimos/1?formato=json', { muteHttpExceptions: true });
  if (resp.getResponseCode() !== 200) return null;
  var j = []; try { j = JSON.parse(resp.getContentText() || '[]'); } catch (e) { return null; }
  var v = Number(String((j[0] || {}).valor || '').replace(',', '.')), d = String((j[0] || {}).data || '');
  if (!(v > 0 && v < 100)) return null;
  var o = { valor: v, data: /^\d{2}\/\d{2}\/\d{4}$/.test(d) ? d.slice(6) + '-' + d.slice(3, 5) + '-' + d.slice(0, 2) : '', em: agoraISO_(), fonte: 'Banco Central (SGS 432)' };
  cache.put('selic_bcb', JSON.stringify(o), 6 * 3600);
  return o;
}
function selicDaConta_() {
  var s = buscarSelic_(); if (!s) return { selic: null };
  var d = pull_('').dados, atual = null; d.config.forEach(function (c) { if (c.id === 'selic') { try { atual = JSON.parse(c.valor || 'null'); } catch (e) {} } });
  if (!atual || Number(atual.valor) !== s.valor || atual.data !== s.data || String(atual.em || '').slice(0, 10) !== s.em.slice(0, 10)) push_([{ tabela: 'config', registro: { id: 'selic', valor: JSON.stringify(s), atualizado_em: agoraISO_() } }]);
  return { selic: s };
}
var URL_TABELAS_RFB_ = 'https://www.gov.br/receitafederal/pt-br/assuntos/meu-imposto-de-renda/tabelas/';
/** Lê a tabela oficial do ano (tenta o ano seguinte em dezembro). IA (com busca do Google) só se a página não puder ser lida e se pedirem pelo app. */
function irpfOficial_(usarIA) {
  var hoje = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd'), ano = Number(hoje.slice(0, 4)), anos = hoje.slice(5, 7) === '12' ? [ano + 1, ano] : [ano], falhas = [];
  for (var i = 0; i < anos.length; i++) {
    var url = URL_TABELAS_RFB_ + anos[i];
    try {
      var resp = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true, headers: { 'User-Agent': 'Mozilla/5.0 (MinhasFinancas)' } });
      if (resp.getResponseCode() !== 200) { falhas.push(anos[i] + ': HTTP ' + resp.getResponseCode()); continue; }
      var of = MFEngine.lerTabelaIRPF(resp.getContentText(), anos[i]);
      if (of) { of.ano = String(anos[i]); of.fonte = 'Receita Federal'; of.url = url; return of; }
      falhas.push(anos[i] + ': página sem tabela legível');
    } catch (e) { falhas.push(anos[i] + ': ' + (e.message || e)); }
  }
  if (!usarIA) return { erro: falhas.join('; ') };
  var chave = PropertiesService.getScriptProperties().getProperty('GEMINI_KEY');
  if (!chave) return { erro: falhas.join('; ') + ' (e sem GEMINI_KEY para pesquisar)' };
  var pedido = 'Pesquise a tabela OFICIAL vigente hoje (' + hoje + ') do IRPF no Brasil (Receita Federal) e devolva SÓ JSON: {"vigencia":"AAAA-MM-01","ano":"AAAA","mensal":{"faixas":[{"ate":numero|null,"aliq":numero,"deduzir":numero}],"dependente":numero,"simplificado":numero},' +
    '"redutor":{"isento_ate":numero,"reducao_max":numero,"ate":numero,"a":numero,"b":numero}|null,"anual":{"faixas":[...],"dependente":numero,"instrucao":numero,"simplificado":numero,"redutor":{...}|null}|null,"fonte_url":"url oficial"}. A última faixa tem "ate": null. Não invente: se não achar algo, use null.';
  var resp2 = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(PropertiesService.getScriptProperties().getProperty('GEMINI_MODEL') || IA_MODELO_PADRAO_) + ':generateContent', {
    method: 'post', contentType: 'application/json', headers: { 'x-goog-api-key': chave }, muteHttpExceptions: true,
    payload: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: pedido }] }], tools: [{ google_search: {} }], generationConfig: { temperature: 0 } }) });
  if (resp2.getResponseCode() !== 200) return { erro: falhas.join('; ') + ' · IA: HTTP ' + resp2.getResponseCode() };
  var corpo = {}; try { corpo = JSON.parse(resp2.getContentText() || '{}'); } catch (e) {}
  var j = null; try { j = jsonIA_(((((corpo.candidates || [])[0] || {}).content || {}).parts || []).map(function (p) { return p.text || ''; }).join('')); } catch (e) { j = null; }
  if (!j || !j.mensal || !MFEngine.faixasValidas(j.mensal.faixas)) return { erro: falhas.join('; ') + ' · a IA não trouxe uma tabela válida' };
  if (j.anual && !MFEngine.faixasValidas(j.anual.faixas)) j.anual = null;
  j.ano = String(j.ano || ano); j.vigencia = /^\d{4}-\d{2}-01$/.test(String(j.vigencia || '')) ? j.vigencia : j.ano + '-01-01'; j.fonte = 'IA com busca do Google (confira)'; j.url = j.fonte_url || '';
  return j;
}
function irpfVerificar_(req) {
  var of = irpfOficial_(!!req.ia);
  if (of.erro) return { lido: false, motivo: of.erro };
  var db = pull_('').dados, mes = String(of.vigencia).slice(0, 7) > Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM') ? String(of.vigencia).slice(0, 7) : Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM');
  var dif = MFEngine.compararIRPF(db, of, mes);
  return { lido: true, oficial: of, diferencas: dif, emDia: !dif.length };
}
function irpfAplicar_(req) {
  var of = req.oficial;
  if (!of || !of.mensal || !MFEngine.faixasValidas(of.mensal.faixas) || !/^\d{4}-\d{2}-01$/.test(String(of.vigencia || '')) || (of.anual && !MFEngine.faixasValidas(of.anual.faixas))) throw erro_('tabela_invalida', 'Tabela inválida.');
  var db = pull_('').dados, regs = MFEngine.registrosIRPF(db, of, String(of.ano || of.vigencia.slice(0, 4)), (of.fonte || 'Receita Federal') + ' · atualizada em ' + Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy'), agoraISO_());
  push_(regs.map(function (r) { return { tabela: 'tabelas_fiscais', registro: r }; }));
  return { gravadas: regs.length };
}
/** Rotina (no gatilho das cotações): Selic 1×/dia; tabela do IRPF 1×/semana — atualiza sozinha só quando leu a página oficial e algo mudou, e avisa por e-mail. */
function verificacoesAuto_() {
  var p = PropertiesService.getScriptProperties(), hoje = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd');
  if (p.getProperty('VERIF_SELIC') !== hoje) { paraCadaConta_(function () { return selicDaConta_(); }); p.setProperty('VERIF_SELIC', hoje); }
  var ult = p.getProperty('VERIF_IRPF') || '';
  if (ult && (new Date(hoje) - new Date(ult)) / 864e5 < 7) return;
  p.setProperty('VERIF_IRPF', hoje);
  var of = irpfOficial_(false); if (of.erro) { Logger.log('IRPF: ' + of.erro); return; }
  paraCadaConta_(function () {
    var dif = MFEngine.compararIRPF(pull_('').dados, of, String(of.vigencia).slice(0, 7));
    if (!dif.length) return { emDia: true };
    irpfAplicar_({ oficial: of });
    var para = CTX_ && !CTX_.principal ? CTX_.email : permitidos_()[0];
    if (para) MailApp.sendEmail({ to: para, name: 'Minhas Finanças', subject: 'Minhas Finanças: tabela do IRPF atualizada (' + of.ano + ')',
      body: 'A Receita Federal publicou valores novos e o app já foi atualizado:\n\n- ' + dif.join('\n- ') + '\n\nFonte: ' + of.url + '\nConfira em Mais › Tabelas fiscais.' });
    return { atualizada: dif.length };
  });
}
/** Garante um (só um) gatilho de 6 em 6 horas para as cotações. */
function gatilhoCotacoes_() {
  var tem = ScriptApp.getProjectTriggers().filter(function (t) { return t.getHandlerFunction() === 'atualizarCotacoesAgora'; });
  tem.slice(1).forEach(function (t) { ScriptApp.deleteTrigger(t); });
  if (!tem.length) ScriptApp.newTrigger('atualizarCotacoesAgora').timeBased().everyHours(6).create();
}

/** Leva 3: anexo (portaria, holerite…) numa subpasta da pasta pai. Devolve { id, url, nome }. */
var TIPOS_ANEXO_ = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
var PASTAS_ANEXO_ = { portarias: 'Portarias', holerites: 'Holerites', recibos_ir: 'Recibos IR', outros: 'Outros' };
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
  CTX_ = null;
  prepararPlanilha_(ss);
  semear_();
  // Leva 7: as planilhas dos usuários também ganham as colunas novas
  var u = usuarios_();
  Object.keys(u).forEach(function (e) {
    if (!u[e].planilha_id) return;
    try { CTX_ = { email: e, principal: false, dono: false, planilhaId: u[e].planilha_id, pastaId: u[e].pasta_id || '' }; prepararPlanilha_(SpreadsheetApp.openById(u[e].planilha_id)); semear_(); Logger.log('Planilha de ' + (u[e].nome || e) + ' atualizada.'); }
    catch (err) { Logger.log('Atenção: planilha de ' + e + ': ' + (err.mensagem || err.message || err)); }
  });
  CTX_ = null;
  try { gatilhoLembretes_(); Logger.log('Lembrete de contas a pagar: e-mail todo dia às 7h (quando houver conta).'); } catch (e) { throw new Error('Falta a permissão de gatilhos/e-mail. Rode o setup de novo e autorize. Detalhe: ' + (e.message || e)); }
  try { gatilhoResumo_(); Logger.log('Resumo semanal: e-mail toda segunda às 7h.'); } catch (e) { Logger.log('Atenção: resumo semanal sem gatilho: ' + (e.message || e)); }
  try { gatilhoCotacoes_(); Logger.log('Cotações: atualização automática a cada 6 horas ligada.'); } catch (e) { throw new Error('Falta a permissão de gatilhos (cotações automáticas). Confira se o appsscript.json foi enviado (clasp push) e rode o setup de novo: o Google vai pedir para autorizar — aceite. Detalhe: ' + (e.message || e)); }
  try { Logger.log('Planilha na pasta do Drive: ' + planilhaNaPasta_(ss.getId())); } catch (e) { Logger.log('Atenção: ' + (e.mensagem || e)); }
  Logger.log('Planilha pronta: ' + ss.getUrl());
  if (!props.getProperty('CLIENT_ID')) Logger.log('Falta a propriedade CLIENT_ID (veja o LEIA-ME).');
  if (!permitidos_().length) Logger.log('Falta a propriedade EMAILS_PERMITIDOS (seu e-mail).');
  return ss.getUrl();
}

/** Abas e cabeçalhos de uma planilha (a principal ou a de um usuário). Colunas novas só entram no fim. */
function prepararPlanilha_(ss) {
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
  // Leva 4: categorias padrão (só na primeira vez; depois você edita à vontade)
  var temCat = {}; atual.categorias.forEach(function (c) { temCat[c.id] = 1; });   // só as que faltam (as que você excluiu não voltam)
  MFEngine.CATEGORIAS_PADRAO.forEach(function (c) { if (!temCat[c.id]) ops.push({ tabela: 'categorias', registro: { id: c.id, nome: c.nome, cor: c.cor, ordem: c.ordem, pai_id: c.pai_id || '', atualizado_em: agora } }); });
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

// ---------------------------------------------------------------- Leva 5.2: leitura de arquivos pela IA (Gemini)
// A chave fica só em Propriedades do Script: GEMINI_KEY (e, se quiser, GEMINI_MODEL).
var IA_MIMES_ = { 'application/pdf': 1, 'image/jpeg': 1, 'image/png': 1, 'image/webp': 1, 'image/heic': 1, 'image/heif': 1 };
var IA_MODELO_PADRAO_ = 'gemini-flash-latest';
function promptIA_(tipo) {
  return [
    'Você lê documentos financeiros brasileiros (extrato de conta corrente ou digital, ou fatura de cartão de crédito) e devolve SÓ um JSON, sem texto fora dele.',
    tipo === 'extrato' ? 'O usuário espera um EXTRATO DE CONTA.' : tipo === 'fatura' ? 'O usuário espera uma FATURA DE CARTÃO.' : 'Descubra se é extrato de conta ou fatura de cartão.',
    'Formato:',
    '{"tipo":"extrato"|"fatura"|"desconhecido","motivo":"se desconhecido, por quê","banco":"nome do banco","moeda":"BRL",',
    ' "agencia":"","conta":"","de":"AAAA-MM-DD","ate":"AAAA-MM-DD","saldoInicial":numero|null,"saldoFinal":numero|null,',
    ' "vencimento":"AAAA-MM-DD","total":numero|null,"final":"4 últimos dígitos do cartão",',
    ' "itens":[{"data":"AAAA-MM-DD","descricao":"","detalhe":"nome de quem pagou/recebeu ou outra informação","valor":numero,"saldo":numero|null,"parcela":1,"parcelas":1,"tipo":"compra|credito|encargo|anuidade","final":""}],',
    ' "pagamentos":[{"data":"AAAA-MM-DD","valor":numero}]}',
    'Regras:',
    '- Números com ponto decimal (1234.56), sem "R$".',
    '- Extrato: valor positivo = entrou na conta; negativo = saiu. Não inclua linhas de saldo (saldo anterior, saldo do dia, saldo final) como itens: use saldoInicial e saldoFinal.',
    '- Fatura: compras e encargos positivos; estornos e créditos negativos (tipo credito). O pagamento da fatura anterior NÃO entra em itens: vai em "pagamentos". Compra parcelada: valor da parcela desta fatura, com parcela e parcelas (ex.: 3 de 10).',
    '- Datas sem ano: deduza o ano pelo período ou vencimento do documento.',
    '- Não invente lançamentos; se não conseguir ler um valor, deixe a linha de fora.'
  ].join('\n');
}
function iaLer_(req) {
  var props = PropertiesService.getScriptProperties(), chave = props.getProperty('GEMINI_KEY');
  if (!chave) throw erro_('sem_ia', 'A leitura por IA precisa da chave GEMINI_KEY em Propriedades do Script (Configurações do projeto › Propriedades do script).');
  var modelo = props.getProperty('GEMINI_MODEL') || IA_MODELO_PADRAO_, partes = [], nome = String(req.nome || 'arquivo').slice(0, 120);
  if (req.texto) partes.push({ text: 'Conteúdo do arquivo "' + nome + '":\n' + String(req.texto).slice(0, 300000) });
  else {
    if (!IA_MIMES_[req.mime]) throw erro_('ia_formato', 'A IA lê PDF, foto (JPG, PNG, WEBP, HEIC) ou texto (CSV, OFX, TXT).');
    var b64 = String(req.base64 || '').replace(/^data:[^,]*,/, '');
    if (!b64) throw erro_('ia_formato', 'Arquivo vazio.');
    if (b64.length > 14 * 1024 * 1024) throw erro_('anexo_grande', 'Arquivo maior que 10 MB.');
    partes.push({ inline_data: { mime_type: req.mime, data: b64 } });
  }
  partes.push({ text: promptIA_(req.tipo) });
  var resp = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(modelo) + ':generateContent', {
    method: 'post', contentType: 'application/json', headers: { 'x-goog-api-key': chave }, muteHttpExceptions: true,
    payload: JSON.stringify({ contents: [{ role: 'user', parts: partes }], generationConfig: { responseMimeType: 'application/json' } })
  });
  var cod = resp.getResponseCode(), corpo = {};
  try { corpo = JSON.parse(resp.getContentText() || '{}'); } catch (e) { corpo = {}; }
  if (cod !== 200) throw erro_('ia_falhou', 'A IA não respondeu (' + cod + ')' + (corpo.error && corpo.error.message ? ': ' + String(corpo.error.message).slice(0, 200) : '') + (cod === 404 ? ' — confira o GEMINI_MODEL.' : ''));
  var txt = ((((corpo.candidates || [])[0] || {}).content || {}).parts || []).map(function (p) { return p.text || ''; }).join('');
  return { leitura: jsonIA_(txt), modelo: modelo };
}
// ---------------------------------------------------------------- Leva 8.4: IA conselheira (pergunta livre, resposta com os seus números)
function promptConselho_() {
  return ['Você é a conselheira financeira pessoal dentro do app Minhas Finanças. Responda em português do Brasil, direto e prático.',
    'Use SÓ os números do RESUMO abaixo (são os dados reais do usuário). Não invente valores; se faltar informação, diga o que falta e onde lançar no app.',
    'Faça contas quando ajudar (mostre a conta curta). Dê no máximo 3 sugestões concretas, em ordem de impacto. Seja honesta: se a compra não cabe, diga.',
    'Formato: texto curto (até ~180 palavras), pode usar listas com "- " e **negrito**. Sem tabelas, sem títulos.',
    'Não recomende produtos de investimento específicos nem ações de empresas; fale de princípios (reserva de emergência, pagar juros caros primeiro etc.).'].join('\n');
}
function iaConselho_(req) {
  var props = PropertiesService.getScriptProperties(), chave = props.getProperty('GEMINI_KEY');
  if (!chave) throw erro_('sem_ia', 'A IA conselheira precisa da chave GEMINI_KEY em Propriedades do Script (Configurações do projeto › Propriedades do script).');
  var pergunta = String(req.pergunta || '').trim().slice(0, 600);
  if (!pergunta) throw erro_('pergunta_vazia', 'Escreva a sua pergunta.');
  var hoje = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd');
  var contexto = MFEngine.contextoConselho(pull_('').dados, hoje);
  var conversa = [];
  (Array.isArray(req.historico) ? req.historico : []).slice(-4).forEach(function (h) {
    if (h && h.p && h.r) { conversa.push({ role: 'user', parts: [{ text: String(h.p).slice(0, 600) }] }); conversa.push({ role: 'model', parts: [{ text: String(h.r).slice(0, 2000) }] }); }
  });
  conversa.push({ role: 'user', parts: [{ text: 'RESUMO DAS MINHAS FINANÇAS:\n' + contexto + '\n\nPERGUNTA: ' + pergunta }] });
  var modelo = props.getProperty('GEMINI_MODEL') || IA_MODELO_PADRAO_;
  var resp = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(modelo) + ':generateContent', {
    method: 'post', contentType: 'application/json', headers: { 'x-goog-api-key': chave }, muteHttpExceptions: true,
    payload: JSON.stringify({ system_instruction: { parts: [{ text: promptConselho_() }] }, contents: conversa, generationConfig: { temperature: 0.4, maxOutputTokens: 1200 } })
  });
  var cod = resp.getResponseCode(), corpo = {};
  try { corpo = JSON.parse(resp.getContentText() || '{}'); } catch (e) { corpo = {}; }
  if (cod !== 200) throw erro_('ia_falhou', 'A IA não respondeu (' + cod + ')' + (corpo.error && corpo.error.message ? ': ' + String(corpo.error.message).slice(0, 200) : '') + (cod === 404 ? ' — confira o GEMINI_MODEL.' : ''));
  var txt = ((((corpo.candidates || [])[0] || {}).content || {}).parts || []).map(function (p) { return p.text || ''; }).join('').trim();
  if (!txt) throw erro_('ia_falhou', 'A IA não trouxe resposta. Tente de novo.');
  return { resposta: txt.slice(0, 4000), modelo: modelo };
}
function jsonIA_(txt) {
  var t = String(txt || '').replace(/^\s*```(?:json)?/i, '').replace(/```\s*$/, '').trim();
  try { return JSON.parse(t); } catch (e) {}
  var a = t.indexOf('{'), b = t.lastIndexOf('}');
  if (a >= 0 && b > a) { try { return JSON.parse(t.slice(a, b + 1)); } catch (e2) {} }
  throw erro_('ia_falhou', 'A IA respondeu num formato que não consegui ler. Tente de novo.');
}

// ---------------------------------------------------------------- Leva 6.1: lembrete diário por e-mail e tarefa no Google Tasks
/** Roda todo dia de manhã (gatilho criado no setup): manda e-mail se houver conta vencida, vencendo hoje ou nos próximos dias. */
/** Gatilho diário: a sua conta e a de cada usuário (cada um recebe o seu e-mail). Pelo app, só a de quem pediu. */
function lembretesDiarios() {
  if (CTX_) return lembreteDaConta_();
  var r = paraCadaConta_(function () { return lembreteDaConta_(); });
  return r[0] ? (r[0].r || { enviado: false, motivo: r[0].erro }) : { enviado: false };
}
/** Endereço do app nos botões dos e-mails (Propriedade APP_URL; senão o do GitHub Pages). */
function appUrl_() { return PropertiesService.getScriptProperties().getProperty('APP_URL') || MFEngine.APP_URL_PADRAO; }
function lembreteDaConta_() {
  var db = pull_('').dados, cfg = {};
  (db.config || []).forEach(function (c) { cfg[c.id] = c.valor; });
  if (String(cfg.lembrete_email || 'sim') === 'nao') return { enviado: false, motivo: 'desligado' };
  var dias = cfg.lembrete_dias === '' || cfg.lembrete_dias == null ? 3 : Number(cfg.lembrete_dias);
  var hoje = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd');
  var t = MFEngine.textoLembrete(db, hoje, dias), para = CTX_ && !CTX_.principal ? CTX_.email : permitidos_()[0];
  var pend = MFEngine.capturasPendentes(db).filter(function (c) { return String(c.recebida_em || '').slice(0, 10) < hoje; });   // Leva 9: o que chegou do celular e você ainda não lançou
  if (pend.length) {
    var lp = 'Esperando você lançar (chegou do celular): ' + pend.length + '\n' + pend.slice(0, 10).map(function (c) { return '- ' + MFEngine.dataBR(c.data) + ' ' + (c.loja || c.tipo) + ': R$ ' + MFEngine.brl(c.valor); }).join('\n') + '\nAbra o Minhas Finanças › Caixa de entrada.';
    if (t) t.corpo += '\n\n' + lp; else t = { assunto: 'Minhas Finanças: ' + pend.length + ' lançamento' + (pend.length > 1 ? 's' : '') + ' esperando você', corpo: lp, itens: [], total: 0 };
  }
  if (!t) return { enviado: false, motivo: 'nada a pagar' };
  if (!para) throw erro_('sem_email', 'Falta a propriedade EMAILS_PERMITIDOS (seu e-mail).');
  var em = MFEngine.emailLembrete(t.itens, pend, appUrl_());   // Leva 10.2: e-mail em HTML (o texto simples vai junto)
  MailApp.sendEmail({ to: para, subject: em.assunto, body: t.corpo, htmlBody: em.html, name: 'Minhas Finanças' });
  return { enviado: true, para: para, itens: t.itens.length, total: t.total };
}
/** Leva 8.3: resumo da semana, toda segunda às 7h (gatilho), para a sua conta e a de cada usuário. Pelo app: "Enviar agora". */
function resumosSemanais(ev) {   // ev = evento do gatilho; sem ev = pedido pelo app (só a conta de quem pediu)
  if (CTX_ && !ev) return resumoDaConta_(true);
  var r = paraCadaConta_(function () { return resumoDaConta_(false); });
  return r[0] ? (r[0].r || { enviado: false, motivo: r[0].erro }) : { enviado: false };
}
function resumoDaConta_(pedido) {
  var db = pull_('').dados, cfg = {};
  (db.config || []).forEach(function (c) { cfg[c.id] = c.valor; });
  if (!pedido && String(cfg.resumo_semanal || 'sim') === 'nao') return { enviado: false, motivo: 'desligado' };
  var hoje = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd');
  var t = MFEngine.resumoSemanal(db, hoje), para = CTX_ && !CTX_.principal ? CTX_.email : permitidos_()[0];
  if (t.vazio && !pedido) return { enviado: false, motivo: 'semana sem lançamentos' };
  if (!para) throw erro_('sem_email', 'Falta a propriedade EMAILS_PERMITIDOS (seu e-mail).');
  MailApp.sendEmail({ to: para, subject: t.assunto, body: t.corpo, htmlBody: MFEngine.emailResumoSemanal(t, appUrl_()), name: 'Minhas Finanças' });   // Leva 10.2
  return { enviado: true, para: para };
}
function gatilhoResumo_() {
  var tem = ScriptApp.getProjectTriggers().filter(function (t) { return t.getHandlerFunction() === 'resumosSemanais'; });
  tem.slice(1).forEach(function (t) { ScriptApp.deleteTrigger(t); });
  if (!tem.length) ScriptApp.newTrigger('resumosSemanais').timeBased().onWeekDay(ScriptApp.WeekDay.MONDAY).atHour(7).inTimezone('America/Sao_Paulo').create();
}
function gatilhoLembretes_() {
  var tem = ScriptApp.getProjectTriggers().filter(function (t) { return t.getHandlerFunction() === 'lembretesDiarios'; });
  tem.slice(1).forEach(function (t) { ScriptApp.deleteTrigger(t); });
  if (!tem.length) ScriptApp.newTrigger('lembretesDiarios').timeBased().everyDays(1).atHour(7).inTimezone('America/Sao_Paulo').create();
}
/** Cria uma tarefa na sua lista padrão do Google Tasks (aparece no Gmail, Agenda e app Tarefas). */
/** Leva 10.2: várias tarefas numa chamada (conta parcelada: uma por vencimento). */
function tarefasGoogle_(req) {
  soPrincipal_('A tarefa no Google');
  var l = (Array.isArray(req.itens) ? req.itens : []).slice(0, 60), out = [];
  l.forEach(function (it) { try { out.push(tarefaGoogle_(it).tarefa); } catch (e) { out.push({ erro: String(e.mensagem || e.message || e) }); } });
  if (l.length && out.every(function (x) { return x.erro; })) throw erro_('tarefa_falhou', out[0].erro);
  return { tarefas: out };
}
function tarefaGoogle_(req) {
  soPrincipal_('A tarefa no Google');   // a tarefa iria para o Google Tasks do dono do servidor
  var titulo = String(req.titulo || '').trim().slice(0, 200);
  if (!titulo) throw erro_('tarefa_invalida', 'Informe o título da tarefa.');
  var corpo = { title: titulo, notes: String(req.notas || '').slice(0, 2000) };
  if (/^\d{4}-\d{2}-\d{2}$/.test(req.vencimento || '')) corpo.due = req.vencimento + 'T12:00:00.000Z';
  var resp = UrlFetchApp.fetch('https://tasks.googleapis.com/tasks/v1/lists/%40default/tasks', {
    method: 'post', contentType: 'application/json', headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, payload: JSON.stringify(corpo), muteHttpExceptions: true });
  var cod = resp.getResponseCode(), j = {}; try { j = JSON.parse(resp.getContentText() || '{}'); } catch (e) { j = {}; }
  if (cod !== 200) throw erro_('tarefa_falhou', 'O Google Tasks não aceitou (' + cod + ')' + (cod === 403 ? ': no editor do Apps Script, em Serviços (+), adicione "Google Tasks API" e publique uma nova versão.' : '.') + (j.error && j.error.message ? ' Google: ' + String(j.error.message).slice(0, 160) : ''));
  return { tarefa: { id: j.id, link: j.webViewLink || '' } };
}

// ---------------------------------------------------------------- Leva 11: promoções e oportunidades dos seus bancos e cartões (RSS do Google Notícias, sem IA)
function entidades_(s) {
  var m = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', hellip: '…', ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’', ccedil: 'ç', atilde: 'ã', otilde: 'õ', aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', acirc: 'â', ecirc: 'ê', ocirc: 'ô', agrave: 'à' };
  return String(s || '').replace(/&#x([0-9a-f]+);/gi, function (a, h) { return String.fromCharCode(parseInt(h, 16)); }).replace(/&#(\d+);/g, function (a, d) { return String.fromCharCode(Number(d)); })
    .replace(/&([a-z]+);/gi, function (a, n) { return m.hasOwnProperty(n) ? m[n] : a; });
}
function semTags_(html) { var s = entidades_(String(html || '')).replace(/<(script|style|figure|iframe)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' '); return entidades_(s).replace(/\s+/g, ' ').trim(); }
function tagFeed_(b, nomes) {
  for (var i = 0; i < nomes.length; i++) {
    var m = new RegExp('<' + nomes[i].replace(':', '\\:') + '(\\s[^>]*)?>([\\s\\S]*?)</' + nomes[i].replace(':', '\\:') + '>', 'i').exec(b);
    if (m) return m[2].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').trim();
  }
  return '';
}
function lerFeed_(xml) {
  var blocos = String(xml || '').match(/<item[\s>][\s\S]*?<\/item>/gi) || String(xml || '').match(/<entry[\s>][\s\S]*?<\/entry>/gi) || [];
  return blocos.map(function (b) {
    var titulo = semTags_(tagFeed_(b, ['title'])), link = tagFeed_(b, ['link']);
    if (!link || /</.test(link)) { var lm = /<link[^>]*href="([^"]+)"/i.exec(b); link = lm ? lm[1] : ''; }
    var src = semTags_(tagFeed_(b, ['source']));
    if (src && titulo.slice(-src.length - 3) === ' - ' + src) titulo = titulo.slice(0, -src.length - 3).trim();
    var dt = new Date(tagFeed_(b, ['pubDate', 'published', 'updated', 'dc:date']));
    var resumo = semTags_(tagFeed_(b, ['description', 'summary', 'content:encoded']));
    if (resumo.indexOf(titulo.slice(0, 40)) === 0) resumo = resumo.slice(titulo.length).replace(/^\s*[-–]?\s*/, '');   // o Google Notícias repete o título no resumo
    if (src && resumo.slice(-src.length) === src) resumo = resumo.slice(0, -src.length).trim();
    return { titulo: titulo, link: entidades_(link).trim(), data: isNaN(dt.getTime()) ? '' : Utilities.formatDate(dt, 'America/Sao_Paulo', 'yyyy-MM-dd'), ts: isNaN(dt.getTime()) ? 0 : dt.getTime(), resumo: resumo.slice(0, 420), veiculo: src };
  }).filter(function (n) { return n.titulo && /^https?:\/\//.test(n.link); });
}
function gnews_(q, dias) { return 'https://news.google.com/rss/search?q=' + encodeURIComponent(q + ' when:' + (dias || 10) + 'd').replace(/%20/g, '+') + '&hl=pt-BR&gl=BR&ceid=BR:pt-419'; }
/** As buscas: promoções dos bancos/cartões que você tem + cashback, investimentos de renda fixa e cartões em geral. */
var BUSCA_BANCO_ = { Porto: 'Porto Bank', Caixa: 'Caixa Econômica', Inter: 'Banco Inter', Next: 'banco Next', Neon: 'banco Neon' };
function feedsFin_(bancos) {
  var out = [], nomes = (bancos || []).map(function (b) { return String(b).replace(/["()]/g, '').trim(); }).filter(function (b) { return b.length > 1; }).slice(0, 24);
  for (var i = 0; i < nomes.length; i += 6) {
    var g = nomes.slice(i, i + 6);
    out.push(['Seus bancos: ' + g.join(', '), gnews_('(' + g.map(function (n) { return '"' + (BUSCA_BANCO_[n] || n) + '"'; }).join(' OR ') + ') (promoção OR cashback OR desconto OR pontos OR anuidade OR benefício OR oferta OR bônus)', 10)]);
  }
  out.push(['Cashback', gnews_('(cashback OR "dinheiro de volta") (cartão OR banco OR conta OR Pix)', 7)]);
  out.push(['Renda fixa', gnews_('(CDB OR "Tesouro Direto" OR LCI OR LCA) (taxa OR "do CDI" OR rende OR oportunidade OR promocional)', 7)]);
  out.push(['Cartões', gnews_('"cartão de crédito" (promoção OR "sem anuidade" OR "pontos em dobro" OR "sala VIP" OR benefício)', 7)]);
  return out;
}
function noticiasFin_(req) {
  var bancos = (req.bancos || []).slice(0, 24).map(function (x) { return String(x).slice(0, 40); });
  var cache = CacheService.getScriptCache(), chave = 'not_fin2_' + Utilities.base64EncodeWebSafe(bancos.join('|')).slice(0, 180);
  if (!req.forcar) { var c = cache.get(chave); if (c) return JSON.parse(c); }
  var feeds = feedsFin_(bancos), resps;
  try { resps = UrlFetchApp.fetchAll(feeds.map(function (f) { return { url: f[1], muteHttpExceptions: true, followRedirects: true, headers: { 'User-Agent': 'Mozilla/5.0 (MinhasFinancas; leitor RSS)' } }; })); }
  catch (e) { resps = feeds.map(function () { return null; }); }
  var lim = Utilities.formatDate(new Date(Date.now() - 14 * 864e5), 'America/Sao_Paulo', 'yyyy-MM-dd'), vistos = {}, itens = [], fontes = [];
  feeds.forEach(function (f, i) {
    var r = resps[i], l = [];
    try { if (r && r.getResponseCode() === 200) l = lerFeed_(r.getContentText()); } catch (e) { l = []; }
    fontes.push({ nome: f[0], ok: l.length > 0, itens: l.length });
    l.forEach(function (n) {
      if (n.data && n.data < lim) return;
      var k = n.titulo.toLowerCase().replace(/[^a-z0-9à-ú]+/g, ' ').slice(0, 70);
      if (vistos[k]) return; vistos[k] = 1;
      var cl = MFEngine.classificarNoticiaFin(n.titulo, n.resumo, bancos);
      if (!MFEngine.noticiaRelevante({ titulo: n.titulo, resumo: n.resumo, tipo: cl.tipo })) return;
      itens.push({ titulo: n.titulo.slice(0, 200), resumo: n.resumo, fonte: n.link, veiculo: n.veiculo || '', data: n.data, ts: n.ts, tipo: cl.tipo, bancos: cl.bancos, busca: f[0] });
    });
  });
  itens.sort(function (a, b) { return ((b.bancos.length ? 1 : 0) - (a.bancos.length ? 1 : 0)) || (b.ts || 0) - (a.ts || 0); });
  var out = { itens: itens.slice(0, 80), fontes: fontes, coletado_em: new Date().toISOString(), bancos: bancos };
  try { cache.put(chave, JSON.stringify(out), 3600); } catch (e) { /* grande demais: só não guarda */ }
  return out;
}
