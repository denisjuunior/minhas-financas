/* Minhas Finanças — dados no aparelho (IndexedDB), fila de envio offline, sincronização e login Google. */
(function () {
  'use strict';
  var CFG = window.MF_CONFIG || {};
  var API_MIN = '1.31.0';   // versão mínima do servidor que este app precisa
  var TABELAS = ['config', 'tabelas_fiscais', 'rubricas', 'aumentos', 'receitas', 'emprestimos', 'emprestimo_pagtos', 'cartoes', 'compras', 'faturas', 'contas', 'categorias', 'regras', 'pessoas', 'pessoa_lanc', 'importacoes', 'despesas', 'movimentos', 'boloes', 'rodizios', 'recorrentes', 'investimentos', 'invest_movs', 'contas_pagar', 'capturas'];
  var MARGEM_PULL_MS = 10 * 60 * 1000;

  function configurado() { return /^https:\/\//.test(CFG.API_URL || '') && /\.apps\.googleusercontent\.com$/.test(CFG.CLIENT_ID || ''); }

  // ---------------------------------------------------------- armazenamento local
  var idb = null;
  function abrirIDB() {
    return new Promise(function (ok) {
      try {
        var req = indexedDB.open('minhas-financas', 1);
        req.onupgradeneeded = function () { req.result.createObjectStore('kv'); };
        req.onsuccess = function () { idb = req.result; ok(); };
        req.onerror = function () { idb = null; ok(); };
      } catch (e) { idb = null; ok(); }
    });
  }
  function ler(chave) {
    return new Promise(function (ok) {
      if (!idb) { try { ok(JSON.parse(localStorage.getItem('mf_' + chave) || 'null')); } catch (e) { ok(null); } return; }
      var r = idb.transaction('kv', 'readonly').objectStore('kv').get(chave);
      r.onsuccess = function () { ok(r.result || null); };
      r.onerror = function () { ok(null); };
    });
  }
  function gravar(chave, valor) {
    return new Promise(function (ok) {
      if (!idb) { try { localStorage.setItem('mf_' + chave, JSON.stringify(valor)); } catch (e) {} ok(); return; }
      var tx = idb.transaction('kv', 'readwrite');
      tx.objectStore('kv').put(valor, chave);
      tx.oncomplete = ok; tx.onerror = ok;
    });
  }

  // ---------------------------------------------------------- estado
  var Store = {
    db: {}, fila: [],
    meta: { ultimoPull: '', modo: '', email: '', ultimaSync: '', versaoApi: '' },
    status: 'ok',          // ok | sincronizando | offline | erro | login | local
    erro: '', servidorAtras: false, API_MIN: API_MIN,
    ouvintes: [], configurado: configurado, TABELAS: TABELAS
  };
  TABELAS.forEach(function (t) { Store.db[t] = []; });

  Store.on = function (fn) { Store.ouvintes.push(fn); };
  function avisar() { Store.ouvintes.forEach(function (fn) { try { fn(); } catch (e) { console.error(e); } }); }
  function persistir() { return Promise.all([gravar('db', Store.db), gravar('fila', Store.fila), gravar('meta', Store.meta)]); }

  Store.iniciar = function () {
    return abrirIDB().then(function () { return Promise.all([ler('db'), ler('fila'), ler('meta')]); }).then(function (r) {
      if (r[0]) TABELAS.forEach(function (t) { Store.db[t] = r[0][t] || []; });
      Store.fila = r[1] || [];
      if (r[2]) Store.meta = Object.assign(Store.meta, r[2]);
      if (Store.meta.modo === 'local') Store.status = 'local';
      Store.servidorAtras = !!Store.meta.versaoApi && MFEngine.cmpVersao(Store.meta.versaoApi, API_MIN) < 0;
    });
  };

  Store.novoId = function (prefixo) { return (prefixo || 'r') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); };
  Store.agora = function () { return new Date().toISOString(); };

  /** Grava um registro (novo ou alterado) no aparelho e põe na fila de envio. */
  Store.salvar = function (tabela, registro) {
    var r = Object.assign({}, registro);
    if (!r.id) r.id = Store.novoId(tabela.slice(0, 2));
    r.atualizado_em = Store.agora();
    var lista = Store.db[tabela], i = lista.findIndex(function (x) { return x.id === r.id; });
    if (i >= 0) lista[i] = Object.assign({}, lista[i], r); else lista.push(r);
    var final = i >= 0 ? lista[i] : r;
    if (Store.meta.modo !== 'local') {
      Store.fila = Store.fila.filter(function (op) { return !(op.tabela === tabela && op.registro.id === r.id); });
      Store.fila.push({ tabela: tabela, registro: final });
    }
    persistir(); avisar(); agendarSync();
    return final;
  };
  Store.excluir = function (tabela, id) {
    var r = Store.db[tabela].find(function (x) { return x.id === id; });
    if (r) Store.salvar(tabela, Object.assign({}, r, { excluido: true }));
  };

  // ---------------------------------------------------------- modo local (sem servidor)
  Store.usarLocal = function () {
    Store.meta.modo = 'local'; Store.status = 'local';
    if (!Store.db.tabelas_fiscais.length) semearLocal();
    persistir(); avisar();
  };
  function semearLocal() {
    var a = Store.agora();
    Store.db.tabelas_fiscais = MFEngine.TABELAS_INICIAIS.map(function (t) { return { id: t.id, tipo: t.tipo, vigencia: t.vigencia, dados: JSON.stringify(t.dados), obs: t.obs, atualizado_em: a }; });
    Store.db.config = [['regime_prev', 'rpps'], ['dependentes', '0'], ['margem_pct', '35']].map(function (c) { return { id: c[0], valor: c[1], atualizado_em: a }; });
  }
  Store.sairDoLocal = function () {
    Store.meta.modo = ''; Store.fila = [];
    TABELAS.forEach(function (t) { Store.db[t].forEach(function (r) { Store.fila.push({ tabela: t, registro: r }); }); });
    Store.status = 'ok';
    persistir(); avisar(); Store.sync();
  };

  // ---------------------------------------------------------- login Google
  var Auth = Store.auth = {
    pronto: false,
    token: function () {
      var t = localStorage.getItem('mf_token'), exp = Number(localStorage.getItem('mf_exp') || 0);
      var s = localStorage.getItem('mf_sessao');   // sessão longa do servidor: não pede o Google de novo
      if (s && Number(localStorage.getItem('mf_sessao_exp') || 0) > Date.now() + 60000) return s;
      return t && exp > Date.now() + 60000 ? t : null;
    },
    email: function () { return localStorage.getItem('mf_email') || ''; },
    iniciar: function () {
      if (!configurado()) return Promise.resolve();
      return new Promise(function (ok) {
        if (window.google && google.accounts) { configurarGIS(); ok(); return; }
        var s = document.createElement('script');
        s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
        s.onload = function () { configurarGIS(); ok(); };
        s.onerror = function () { ok(); };
        document.head.appendChild(s);
      });
    },
    pedir: function () { if (Auth.pronto) try { google.accounts.id.prompt(); } catch (e) {} },
    botao: function (el) { if (Auth.pronto && el) google.accounts.id.renderButton(el, { theme: 'filled_blue', size: 'large', shape: 'pill', text: 'signin_with', locale: 'pt-BR' }); },
    sair: function () {
      ['mf_token', 'mf_exp', 'mf_email', 'mf_sessao', 'mf_sessao_exp'].forEach(function (k) { localStorage.removeItem(k); });
      if (!Store.fila.length) { limparLocal(); Store.meta.contaDe = ''; persistir(); }   // Leva 7: saiu → não deixa os dados à vista neste aparelho
      try { google.accounts.id.disableAutoSelect(); } catch (e) {}
      Store.status = 'login'; avisar();
    }
  };
  function configurarGIS() {
    google.accounts.id.initialize({
      client_id: CFG.CLIENT_ID, auto_select: true, cancel_on_tap_outside: false, use_fedcm_for_prompt: true,
      callback: function (resp) {
        try {
          var payload = JSON.parse(atob(resp.credential.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
          localStorage.removeItem('mf_sessao');   // pode ser outra conta
          localStorage.setItem('mf_token', resp.credential);
          localStorage.setItem('mf_exp', String(payload.exp * 1000));
          localStorage.setItem('mf_email', String(payload.email || '').toLowerCase());
          Store.meta.email = String(payload.email || '').toLowerCase();
          Store.status = 'ok'; avisar(); Store.sync();
        } catch (e) { console.error(e); }
      }
    });
    Auth.pronto = true;
  }

  // ---------------------------------------------------------- sincronização
  function lerVersao(j) {
    if (j && j.versao) {
      Store.meta.versaoApi = j.versao;
      Store.servidorAtras = MFEngine.cmpVersao(j.versao, API_MIN) < 0;
    }
  }
  function api(acao, dados) {
    var corpo = Object.assign({ acao: acao, token: Auth.token() }, dados || {});
    return fetch(CFG.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(corpo), redirect: 'follow' })
      .catch(function () {
        // o Apps Script devolve página de erro sem CORS quando quebra ou a implantação está errada: o navegador só diz "Failed to fetch"
        var e = new Error(navigator.onLine ? 'O servidor não respondeu. Confira em Apps Script › Execuções se houve erro, ou se a implantação está como "Qualquer pessoa".' : 'Sem internet.');
        e.codigo = navigator.onLine ? 'rede' : 'offline'; throw e;
      })
      .then(function (r) {
        return r.text().then(function (t) {
          try { return JSON.parse(t); } catch (x) { var e = new Error('Resposta inesperada do servidor (HTTP ' + r.status + '). Publique uma nova versão da implantação.'); e.codigo = 'resposta'; throw e; }
        });
      })
      .then(function (j) { lerVersao(j);
        if (j && j.sessao && Auth.token() && j.conta && j.conta.email === Auth.email()) { localStorage.setItem('mf_sessao', j.sessao.token); localStorage.setItem('mf_sessao_exp', String(j.sessao.exp)); }
        if (j && j.conta) Store.meta.conta = j.conta; if (!j.ok) { var e = new Error(j.mensagem || j.erro); e.codigo = j.erro; throw e; } return j; });
  }

  var timer = null, rodando = false, deNovo = false;
  function agendarSync() { clearTimeout(timer); timer = setTimeout(Store.sync, 800); }

  Store.sync = function () {
    if (Store.meta.modo === 'local' || !configurado()) return Promise.resolve();
    if (!navigator.onLine) { Store.status = 'offline'; avisar(); return Promise.resolve(); }
    if (!Auth.token()) { Store.status = 'login'; avisar(); Auth.pedir(); return Promise.resolve(); }
    if (rodando) { deNovo = true; return Promise.resolve(); }
    trocouConta();
    rodando = true; Store.status = 'sincronizando'; avisar();

    var enviando = Store.fila.slice(0, 300);
    var tocaCartao = enviando.some(function (op) { return /^(cartoes|compras|faturas)$/.test(op.tabela) || (op.tabela === 'emprestimos' && op.registro.cartao_id); });
    var p = enviando.length ? api('push', { ops: enviando }).then(function () {
      if (tocaCartao) Store.meta.milhasPendente = true;
      var enviados = {};
      enviando.forEach(function (op) { enviados[op.tabela + '|' + op.registro.id + '|' + op.registro.atualizado_em] = 1; });
      Store.fila = Store.fila.filter(function (op) { return !enviados[op.tabela + '|' + op.registro.id + '|' + op.registro.atualizado_em]; });
    }) : Promise.resolve();

    return p.then(function () {
      var desde = Store.meta.ultimoPull ? new Date(new Date(Store.meta.ultimoPull).getTime() - MARGEM_PULL_MS).toISOString() : '';
      return api('pull', { desde: desde });
    }).then(function (j) {
      mesclar(j.dados || {});
      Store.meta.ultimoPull = j.agora;
      Store.meta.ultimaSync = Store.agora();
      Store.status = Store.fila.length ? 'sincronizando' : 'ok';
      Store.erro = '';
      // Leva 3.3: além de quando um cartão muda aqui, confere o Milhas de hora em hora (bloqueio e validade alterados lá)
      var ultM = Store.meta.milhas && Store.meta.milhas.em ? new Date(Store.meta.milhas.em).getTime() : 0;
      if (!Store.fila.length && (Store.meta.milhasPendente || (Date.now() - ultM > 3600e3 && !(Store.meta.milhas && Store.meta.milhas.codigo === 'sem_milhas')))) setTimeout(Store.enviarMilhas, 50);
      return persistir();
    }).catch(function (e) {
      if (e.codigo === 'sem_login' || e.codigo === 'login_invalido') { localStorage.removeItem('mf_token'); localStorage.removeItem('mf_sessao'); Store.status = 'login'; Store.erro = e.message; Auth.pedir(); }
      else if (e.codigo === 'offline') { Store.status = 'offline'; }
      else {
        Store.status = 'erro';
        Store.erro = (e.codigo === 'acao_invalida' || e.codigo === 'tabela_invalida' ? 'Servidor desatualizado: ' : '') + (e.message || 'Falha ao sincronizar');
      }
      persistir();
    }).then(function () {
      rodando = false; avisar();
      if (deNovo || (Store.fila.length && Store.status === 'sincronizando')) { deNovo = false; agendarSync(); }
    });
  };

  /* Leva 7: cada pessoa tem a sua planilha. Se outra conta entrar neste aparelho, o que está guardado aqui
     (da conta anterior) é apagado antes de sincronizar — nada de uma pessoa vai parar na planilha da outra. */
  function limparLocal() {
    TABELAS.forEach(function (t) { Store.db[t] = []; });
    Store.fila = []; Store.meta.ultimoPull = ''; Store.meta.ultimaSync = ''; Store.meta.milhas = null; Store.meta.milhasPendente = false; Store.meta.conta = null;
  }
  function trocouConta() {
    var em = Auth.email(); if (!em) return;
    if (Store.meta.contaDe && Store.meta.contaDe !== em) limparLocal();
    if (Store.meta.contaDe !== em) { Store.meta.contaDe = em; persistir(); }
  }
  Store.limparLocal = limparLocal;
  /** Leva 7: usuários (só o dono). */
  Store.usuarios = function () {
    if (Store.meta.modo === 'local' || !configurado() || !Auth.token()) return Promise.reject(new Error('Precisa da nuvem ligada.'));
    return api('usuarios').then(function (j) { return j.usuarios || []; });
  };
  Store.usuarioSalvar = function (dados) {
    if (Store.meta.modo === 'local' || !configurado() || !Auth.token()) return Promise.reject(new Error('Precisa da nuvem ligada.'));
    if (!navigator.onLine) return Promise.reject(new Error('Sem internet agora.'));
    return api('usuario_salvar', dados).then(function (j) { return j.usuarios || []; });
  };
  /** Leva 7: conta principal (a sua) ou de um usuário incluído; o dono é quem inclui usuários. */
  Store.ehPrincipal = function () { return !Store.meta.conta || Store.meta.conta.principal !== false; };
  Store.ehDono = function () { return !!(Store.meta.conta && Store.meta.conta.dono); };

  /* Leva 2: o servidor do Finanças manda cartões e gastos para o Minhas Milhas. Falha aqui não trava a sincronização:
     fica registrada em meta.milhas e aparece na tela de Cartões. */
  Store.enviarMilhas = function () {
    if (Store.meta.modo === 'local' || !configurado() || !Auth.token() || !navigator.onLine) return Promise.resolve();
    if (!Store.ehPrincipal()) { Store.meta.milhasPendente = false; return Promise.resolve(); }   // Leva 7: integração com o Milhas é só da conta principal
    Store.meta.milhasPendente = false;
    return api('milhas_sync').then(function (j) {
      Store.meta.milhas = { em: Store.agora(), ok: true, enviados: j.enviados || 0 };
      if (j.atualizados) setTimeout(Store.sync, 50);   // Leva 3.3: o Milhas tinha bloqueio/validade mais novos: traz para cá
    }).catch(function (e) {
      Store.meta.milhas = { em: Store.agora(), ok: false, codigo: e.codigo || '', erro: e.message || 'Falha ao enviar ao Milhas' };
      if (e.codigo !== 'sem_milhas') Store.meta.milhasPendente = true;
    }).then(function () { persistir(); avisar(); });
  };
  /** Leva 3: anexo (portaria etc.) para a pasta do Drive. Devolve { id, url, nome }. */
  Store.upload = function (pasta, nome, mime, base64) {
    if (Store.meta.modo === 'local' || !configurado()) return Promise.reject(new Error('Anexos precisam da nuvem ligada (Drive).'));
    if (!navigator.onLine) return Promise.reject(new Error('Sem internet agora.'));
    if (!Auth.token()) { Auth.pedir(); return Promise.reject(new Error('Entre com o Google para anexar.')); }
    return api('upload', { pasta: pasta, nome: nome, mime: mime, base64: base64 }).then(function (j) { return j.anexo; });
  };
  /** Leva 3.5: cotações em reais pelo servidor. */
  Store.cotacoes = function (moedas) {
    if (Store.meta.modo === 'local' || !configurado()) return Promise.reject(new Error('Sem nuvem: informe as cotações à mão em Mais.'));
    if (!navigator.onLine) return Promise.reject(new Error('Sem internet agora.'));
    if (!Auth.token()) return Promise.reject(new Error('Entre com o Google para atualizar.'));
    return api('cotacoes', { moedas: moedas }).then(function (j) { return j.cotacoes || {}; });
  };
  /** Leva 11: promoções e oportunidades dos seus bancos e cartões (o servidor lê o Google Notícias). */
  Store.noticiasFin = function (bancos, forcar) {
    if (Store.meta.modo === 'local' || !configurado()) return Promise.reject(new Error('As promoções precisam da nuvem ligada.'));
    if (!navigator.onLine) return Promise.reject(new Error('Sem internet agora.'));
    if (!Auth.token()) return Promise.reject(new Error('Entre com o Google para atualizar.'));
    return api('noticias_fin', { bancos: bancos, forcar: !!forcar });
  };
  /** Leva 5.2: o servidor manda o arquivo para a IA (Gemini) e devolve o JSON lido. */
  Store.lerComIA = function (dados) {
    if (Store.meta.modo === 'local' || !configurado()) return Promise.reject(new Error('A leitura por IA precisa da nuvem ligada.'));
    if (!navigator.onLine) return Promise.reject(new Error('Sem internet agora.'));
    if (!Auth.token()) { Auth.pedir(); return Promise.reject(new Error('Entre com o Google para usar a IA.')); }
    return api('ia_ler', dados).then(function (j) { return j.leitura; });
  };
  /** Leva 6.1: tarefa no Google Tasks e lembrete por e-mail (pelo servidor). */
  Store.tarefasGoogle = function (itens) {   // Leva 10.2
    if (Store.meta.modo === 'local' || !configurado()) return Promise.reject(new Error('A tarefa no Google precisa da nuvem ligada.'));
    if (!Auth.token()) { Auth.pedir(); return Promise.reject(new Error('Entre com o Google.')); }
    return api('tarefas_google', { itens: itens }).then(function (j) { return j.tarefas; });
  };
  Store.tarefaGoogle = function (dados) {
    if (Store.meta.modo === 'local' || !configurado()) return Promise.reject(new Error('A tarefa no Google precisa da nuvem ligada.'));
    if (!navigator.onLine) return Promise.reject(new Error('Sem internet agora.'));
    if (!Auth.token()) { Auth.pedir(); return Promise.reject(new Error('Entre com o Google.')); }
    return api('tarefa_google', dados).then(function (j) { return j.tarefa; });
  };
  // Leva 10: tabela do IRPF (Receita Federal) e Selic (Banco Central) — o servidor busca; o app só pede
  var soNuvem = function () { if (Store.meta.modo === 'local' || !configurado()) return Promise.reject(new Error('Precisa da nuvem ligada.')); if (!Auth.token()) { Auth.pedir(); return Promise.reject(new Error('Entre com o Google.')); } return null; };
  Store.irpfVerificar = function (ia) { return soNuvem() || api('irpf_verificar', { ia: !!ia }); };
  Store.irpfAplicar = function (oficial) { return soNuvem() || api('irpf_aplicar', { oficial: oficial }); };
  Store.selic = function () { return soNuvem() || api('selic'); };
  Store.capturaChave = function (nova) {   // Leva 9: a chave é gerada no servidor e só aparece no app
    if (Store.meta.modo === 'local' || !configurado()) return Promise.reject(new Error('Precisa da nuvem ligada.'));
    if (!Auth.token()) { Auth.pedir(); return Promise.reject(new Error('Entre com o Google.')); }
    return api('captura_chave', { nova: !!nova });
  };
  Store.conselho = function (pergunta, historico) {   // Leva 8.4
    if (Store.meta.modo === 'local' || !configurado()) return Promise.reject(new Error('A IA conselheira precisa da nuvem ligada.'));
    if (!Auth.token()) { Auth.pedir(); return Promise.reject(new Error('Entre com o Google.')); }
    return api('ia_conselho', { pergunta: pergunta, historico: historico || [] });
  };
  Store.resumoAgora = function () {   // Leva 8.3
    if (Store.meta.modo === 'local' || !configurado() || !Auth.token()) return Promise.reject(new Error('Precisa da nuvem ligada.'));
    return api('resumo_agora');
  };
  Store.lembreteAgora = function () {
    if (Store.meta.modo === 'local' || !configurado()) return Promise.reject(new Error('O lembrete por e-mail precisa da nuvem ligada.'));
    if (!Auth.token()) { Auth.pedir(); return Promise.reject(new Error('Entre com o Google.')); }
    return api('lembrete_agora');
  };
  Store.cartoesDoMilhas = function () {
    if (Store.meta.modo === 'local' || !configurado()) return Promise.reject(new Error('Precisa da nuvem ligada.'));
    if (!Auth.token()) { Auth.pedir(); return Promise.reject(new Error('Entre com o Google.')); }
    return api('milhas_cartoes').then(function (j) { return j.cartoes || []; });
  };

  function mesclar(dados) {
    var naFila = {};
    Store.fila.forEach(function (op) { naFila[op.tabela + '|' + op.registro.id] = op.registro.atualizado_em; });
    TABELAS.forEach(function (t) {
      (dados[t] || []).forEach(function (r) {
        var local = naFila[t + '|' + r.id];
        if (local && local > r.atualizado_em) return;
        var lista = Store.db[t], i = lista.findIndex(function (x) { return x.id === r.id; });
        if (i >= 0) { if (!lista[i].atualizado_em || r.atualizado_em >= lista[i].atualizado_em) lista[i] = r; }
        else lista.push(r);
      });
    });
  }

  window.addEventListener('online', function () { Store.sync(); });
  window.addEventListener('offline', function () { if (Store.meta.modo !== 'local') { Store.status = 'offline'; avisar(); } });
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') Store.sync(); });

  window.MFStore = Store;
})();
