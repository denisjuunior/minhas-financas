/* Minhas Finanças — telas. Leva 1: Mês, Dívidas, Mais/Tabelas. Leva 2: Cartões e integração com o Minhas Milhas. Leva 3: Vida profissional (cadastro, rubricas, reajustes, holerite, carreira). */
(function () {
  'use strict';
  var E = window.MFEngine, S = window.MFStore, CFG = window.MF_CONFIG || {};
  var raiz = document.getElementById('app');

  // ------------------------------------------------------------ ícones
  var I = {
    mes: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    salario: '<rect x="2.5" y="6" width="19" height="12" rx="3"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.5v5M18 9.5v5"/>',
    dividas: '<path d="M4 19V9l8-5 8 5v10"/><path d="M8 19v-6h8v6"/><path d="M3 19h18"/>',
    lancar: '<path d="M12 5v14M5 12h14"/>',
    config: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
    voltar: '<path d="M15 5l-7 7 7 7"/>', lupa: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>', seta: '<path d="M9 5l7 7-7 7"/>', ant: '<path d="M15 6l-6 6 6 6"/>',
    tabela: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M3 9h18M3 14h18M9 9v11"/>',
    aumento: '<path d="M4 17l6-6 4 4 6-7"/><path d="M15 8h5v5"/>',
    receita: '<path d="M12 19V5M6 11l6-6 6 6"/>', sair: '<path d="M10 4H5v16h5M16 8l4 4-4 4M20 12H9"/>',
    sync: '<path d="M20 11a8 8 0 00-14.6-4.5M4 4v3h3M4 13a8 8 0 0014.6 4.5M20 20v-3h-3"/>',
    cartao: '<rect x="2.5" y="5.5" width="19" height="13" rx="2.5"/><path d="M2.5 10h19M6 15h4"/>',
    compra: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8V6a3 3 0 016 0v2"/>',
    editar: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
    banco: '<path d="M3 10l9-6 9 6"/><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18"/>',
    ferias: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'
  };
  var CORES = ['#141414', '#5E5E5A', '#2F6B4F', '#2D5A84', '#7D2F4A', '#A87E1F', '#5E4A91', '#B5B3AC'];
  function ic(n, t, cor, sw) {
    return '<svg width="' + (t || 22) + '" height="' + (t || 22) + '" viewBox="0 0 24 24" fill="none" stroke="' + (cor || 'currentColor') + '" stroke-width="' + (sw || 1.6) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + I[n] + '</svg>';
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var brl = E.brl;
  function hoje() { return E.hojeISO(); }
  function cfg() { return E.configObj(S.db.config); }
  function vivos(t) { return (S.db[t] || []).filter(E.vivo); }
  function porId(t, id) { return (S.db[t] || []).find(function (x) { return x.id === id; }); }
  /** número digitado com vírgula decimal, sem arredondar (ex.: 0,133145). */
  function numBR(t) {
    t = String(t == null ? '' : t).trim().replace(/[R$%\s]/g, '');
    if (t === '') return '';
    if (t.indexOf(',') >= 0) t = t.replace(/\./g, '').replace(',', '.');
    else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
    var n = Number(t); return isFinite(n) ? n : '';
  }
  function fmtNum(v) { return v === '' || v == null ? '' : String(v).replace('.', ','); }

  // ------------------------------------------------------------ estado
  var st = { tela: 'mes', mes: E.mesDe(hoje()), folha: null, f: {}, toast: '', confirmar: '' };
  var tToast = null;
  function toast(msg) {
    st.toast = msg; mostrarToast(); clearTimeout(tToast);
    tToast = setTimeout(function () { st.toast = ''; mostrarToast(); }, 2600);
  }
  /* o aviso entra e sai sem redesenhar a tela: assim um campo em digitação (datas!) não perde o foco */
  function mostrarToast() {
    var el = document.getElementById('toast');
    if (!st.toast) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'toast'; el.className = 'toast'; el.setAttribute('role', 'status'); raiz.appendChild(el); }
    el.textContent = st.toast;
  }
  function ir(tela) { st.tela = tela; st.folha = null; try { history.pushState({ tela: tela }, ''); } catch (e) {} render(); window.scrollTo(0, 0); }
  function abrirFolha(nome, dados) { st.folha = nome; st.f = dados || {}; st.confirmar = ''; try { history.pushState({ tela: st.tela, folha: nome }, ''); } catch (e) {} render(); }
  function fecharFolha() { if (!st.folha) return; st.folha = null; try { history.back(); } catch (e) { render(); } }
  window.addEventListener('popstate', function (ev) {
    var s = ev.state || {};
    if (st.folha && !s.folha) { st.folha = null; render(); return; }
    if (s.tela && TELAS[s.tela]) { st.tela = s.tela; st.folha = null; render(); }
  });

  // ------------------------------------------------------------ peças comuns
  function precisaEntrar() { return S.meta.modo !== 'local' && (!S.configurado() || (!S.auth.token() && !S.db.tabelas_fiscais.length)); }
  function indicadorSync() {
    var s = S.status, cor = 'ponto', txt = 'Sincronizado';
    if (S.meta.modo === 'local') { cor += ' apagado'; txt = 'Só neste aparelho'; }
    else if (s === 'sincronizando') { cor += ' amarelo'; txt = 'Sincronizando…'; }
    else if (s === 'offline') { cor += ' apagado'; txt = 'Sem internet · salvo aqui'; }
    else if (s === 'login') { cor += ' amarelo'; txt = 'Entrar para sincronizar'; }
    else if (s === 'erro') { cor += ' vermelho'; txt = 'Erro ao sincronizar'; }
    if (S.fila.length && S.meta.modo !== 'local' && s !== 'sincronizando') txt += ' · ' + S.fila.length + ' na fila';
    return '<button class="sync" data-a="sync">' + '<span class="' + cor + '"></span>' + txt + '</button>';
  }
  /** Avisos que aparecem em todas as telas: servidor desatualizado e erro de sincronização (com o motivo). */
  function avisosTopo() {
    var h = '';
    if (S.servidorAtras) h += '<div class="aviso vermelho" id="avisoServidor"><span class="tag">!</span><span><b>Atualize o servidor.</b> Ele está na versão ' + esc(S.meta.versaoApi) + '; o app precisa da ' + esc(S.API_MIN) + ' ou mais nova.</span></div>';
    if (S.status === 'erro' && S.erro) h += '<button class="aviso vermelho" id="avisoErro" data-a="sync"><span class="tag">!</span><span><b>Não sincronizou:</b> ' + esc(S.erro) + ' <u>Tentar de novo</u></span></button>';
    return h;
  }
  function cabecalho(titulo, sub) {
    return '<div class="topo"><div>' + (sub ? '<div class="sub">' + sub + '</div>' : '') + '<h1>' + titulo + '</h1></div>' + indicadorSync() + '</div>' + avisosTopo();
  }
  function navMes() {
    var atual = E.mesDe(hoje());
    return '<div class="mesnav"><button data-a="mes" data-d="-1" aria-label="Mês anterior">' + ic('ant', 20) + '</button><b id="mesAtual">' + esc(E.mesBR(st.mes, true)) + '</b>' +
      (st.mes !== atual ? '<button class="hoje" data-a="mesHoje">hoje</button>' : '') + '<button data-a="mes" data-d="1" aria-label="Próximo mês">' + ic('seta', 20) + '</button></div>';
  }
  function linha(nome, sub, valor, attrs, cls) {
    var tag = attrs ? 'button' : 'div';
    return '<' + tag + ' class="linha" ' + (attrs || '') + '><span class="meio"><span class="n">' + nome + '</span>' + (sub ? '<span class="s">' + sub + '</span>' : '') + '</span><span class="v num ' + (cls || '') + '">' + valor + '</span></' + tag + '>';
  }
  function sw(campo, on, rotulo) {
    return '<div class="trava"><span>' + rotulo + '</span><button type="button" class="sw ' + (on ? 'on' : '') + '" data-a="tg" data-f="' + campo + '" aria-pressed="' + !!on + '" aria-label="' + esc(rotulo) + '"><i></i></button></div>';
  }
  function seg(campo, valor, opcoes) {
    return '<div class="seg">' + opcoes.map(function (o) { return '<button type="button" class="' + (valor === o[0] ? 'on' : '') + '" data-a="set" data-f="' + campo + '" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div>';
  }
  function campo(rot, html, dica) { return '<div class="campo"><label class="lbl">' + rot + '</label>' + html + (dica ? '<span class="dica">' + dica + '</span>' : '') + '</div>'; }
  function inDin(f, id) { return '<input class="din" id="' + (id || 'f_' + f) + '" data-f="' + f + '" data-din="1" inputmode="numeric" autocomplete="off" placeholder="0,00" value="' + esc(st.f[f] || '') + '">'; }
  function inTxt(f, ph, extra) { return '<input id="f_' + f + '" data-f="' + f + '" autocomplete="off" placeholder="' + esc(ph || '') + '" value="' + esc(st.f[f] == null ? '' : st.f[f]) + '" ' + (extra || '') + '>'; }
  function inData(f) { return '<input type="date" id="f_' + f + '" data-f="' + f + '" value="' + esc(st.f[f] || '') + '" min="1990-01-01" max="2100-12-31">'; }
  function cabFolha(t) { return '<div class="alca"></div><div class="cab"><h2>' + t + '</h2><button class="fechar" data-a="fechar">Fechar</button></div>'; }
  function botaoExcluir(tabela) {
    if (!st.f.id) return '';
    return st.confirmar === 'excluir'
      ? '<button class="btn perigo lin" data-a="excluir" data-t="' + tabela + '">Confirmar exclusão</button>'
      : '<button class="btn sec lin" data-a="pedirExcluir">Excluir</button>';
  }
  function hojeMes() { return st.mes + '-01'; }

  // ------------------------------------------------------------ entrada
  function telaEntrada() {
    var barras = '<div class="marca"><i style="width:100%"></i><i style="width:72%"></i><i style="width:42%;background:var(--pos)"></i></div>';
    var acoes = S.configurado()
      ? '<div id="gbtn"></div><p class="lbl" style="margin:0">Acesso só para o seu e-mail</p><button class="btn sec peq" data-a="local">Usar só neste aparelho (sem nuvem)</button>'
      : '<div class="aviso ambar">Servidor ainda não ligado: preencha o config.js (veja o LEIA-ME).</div><button class="btn lin" data-a="local">Experimentar só neste aparelho</button>';
    return '<div class="entrada"><div class="caixa">' + barras + '<h1>Minhas Finanças</h1><p style="margin:0;color:var(--suave)">O que entra, o que já está comprometido e o que sobra.</p>' + acoes + '</div></div>';
  }

  // ------------------------------------------------------------ MÊS
  function telaMes() {
    var v = E.visaoMes(S.db, st.mes), h = v.holerite, dm = E.dicasMes(S.db, st.mes, hoje()), rec = dm.receber;
    var html = '<main class="tela mes">' + cabecalho('Minhas Finanças', CFG.NOME ? 'Olá, ' + esc(CFG.NOME) : '') + barraNoticias() + navMes();   // Leva 11: barra de promoções
    html += avisoCaixa();   // Leva 9
    // 1. resumo: sobra, entra, comprometido, a receber + barra do quanto do que entra já está comprometido
    var pctC = v.entra > 0 ? Math.min(100, Math.round(v.comprometido.total / v.entra * 100)) : (v.comprometido.total > 0 ? 100 : 0);
    html += '<section class="total' + (v.sobra < 0 ? ' neg' : '') + '" id="cardSobra"><div><div class="k">Sobra de verdade</div><div class="v num" id="sobra">' + brl(v.sobra) + '</div>' +
      (rec > 0 ? '<div class="k2" id="sobraRecebendo">Recebendo o que te devem: <b class="num">' + brl(v.sobra + rec) + '</b></div>' : '') + '</div>' +
      '<div class="barraC"><span><i style="width:' + pctC + '%"></i></span><small>' + (v.entra > 0 ? pctC + '% do que entra já está comprometido' : 'Sem entrada lançada neste mês') + '</small></div>' +
      '<div class="mini' + (rec > 0 ? ' tres' : '') + '"><div><small>Entra</small><b class="num" id="entra">' + brl(v.entra) + '</b></div><div><small>Comprometido</small><b class="num" id="comprometido">' + brl(v.comprometido.total) + '</b></div>' +
      (rec > 0 ? '<div><small>A receber</small><b class="num" id="aReceber">' + brl(rec) + '</b></div>' : '') + '</div></section>';
    if (h.vazio) html += '<div class="vazio"><span>Cadastre a sua vida profissional para o app calcular o líquido.</span><button class="btn" data-a="irVida" data-v="cadastro">Vida profissional</button></div>';
    // 2. dicas (no máximo 4, em faixa que rola para o lado)
    if (dm.dicas.length) html += '<div class="dicas" id="dicasMes">' + dm.dicas.map(function (d, i) {
      return '<button class="dica n-' + d.nivel + '" data-a="dicaMes" data-i="' + i + '"><b>' + esc(d.titulo) + '</b><span>' + esc(d.texto) + '</span></button>';
    }).join('') + '</div>';
    st.dicasMes = dm.dicas;
    // 3. gastos por categoria (os 6 maiores; toque abre os lançamentos)
    // Leva 8: freio de gastos
    var fr = E.freioMes(S.db, st.mes);
    if (fr.length) {
      var corN = { ok: 'var(--pri)', perto: '#C77D0A', estourou: 'var(--neg)' };
      html += '<div class="secao"><span class="lbl">Freio de gastos</span><button class="btn sec peq" data-a="abrirTetos">Tetos</button></div><div class="lista cats" id="freioMes">' + fr.map(function (x) {
        var w = Math.min(100, x.pct);
        return '<button class="linha freio ' + x.nivel + '" data-a="verCategoria" data-c="' + esc(x.cat.id) + '"><span class="nome"><i class="pt" style="background:' + x.cat.cor + '"></i>' + esc(x.cat.nome) +
          '<small style="color:' + corN[x.nivel] + '">' + x.pct + '%</small></span>' +
          '<span class="trilho"><i style="width:' + w + '%;background:' + corN[x.nivel] + '"></i></span><span class="v num">' + brl(x.gasto) + '<small style="display:block;font-size:11px;font-weight:600;color:' + (x.nivel === 'ok' ? 'var(--suave)' : corN[x.nivel]) + '">' + (x.nivel === 'estourou' ? 'passou ' + brl(-x.resta) : 'resta ' + brl(x.resta)) + '</small></span></button>';
      }).join('') + '</div>';
    } else if (st.mes === E.mesDe(hoje())) html += '<button class="aviso" data-a="abrirTetos" id="sugTetos" style="text-align:left;cursor:pointer"><span>Coloque um <b>teto por mês</b> nas categorias que mais pesam: o app avisa quando estiver perto, e na hora de lançar a compra.</span></button>';
    var gc0 = E.gastosPorCategoria(S.db, st.mes), gc = {};
    Object.keys(gc0).forEach(function (k) { var r0 = k ? E.raizCategoria(S.db, k) : ''; gc[r0] = E.r2((gc[r0] || 0) + gc0[k]); });   // subcategorias somam na principal
    var cats = Object.keys(gc).filter(function (k) { return gc[k] > 0.004; }).sort(function (a, b) { return gc[b] - gc[a]; });
    if (cats.length) {
      var maxc = gc[cats[0]], totc = cats.reduce(function (s0, k) { return s0 + gc[k]; }, 0), vis = st.catTodas ? cats : cats.slice(0, 6);
      html += '<div class="secao"><span class="lbl">Para onde foi · ' + brl(totc) + '</span>' + (cats.length > 6 ? '<button class="btn sec peq" data-a="catTodas">' + (st.catTodas ? 'Ver menos' : 'Ver todas (' + cats.length + ')') + '</button>' : '') + '</div>';
      html += '<div class="lista cats" id="gastosCategoria">' + vis.map(function (k) {
        var c = catPorId(k) || { nome: 'Sem categoria', cor: '#B5B3AC' }, w = Math.max(2, Math.round(gc[k] / maxc * 100)), pc = Math.round(gc[k] / totc * 100);
        return '<button class="linha" data-a="verCategoria" data-c="' + esc(k) + '"><span class="nome"><i class="pt" style="background:' + c.cor + '"></i>' + esc(c.nome) + '<small>' + pc + '%</small></span><span class="trilho"><i style="width:' + w + '%;background:' + c.cor + '"></i></span><span class="v num">' + brl(gc[k]) + '</span></button>';
      }).join('') + '</div>';
      var cred = Object.keys(gc).filter(function (k) { return gc[k] < -0.004; });
      if (cred.length) html += '<div class="aviso verde" id="creditosMes"><span>Créditos no mês: ' + cred.map(function (k) { var c = catPorId(k) || { nome: 'sem categoria' }; return esc(c.nome) + ' <b>' + brl(-gc[k]) + '</b>'; }).join(' · ') + '</span></div>';
    }
    // 4. entra e comprometido lado a lado (no celular, um embaixo do outro), compactos
    html += '<div class="duas">';
    html += '<div><div class="secao"><span class="lbl">Entra</span><button class="btn sec peq" data-a="novaReceita">+ Receita</button></div><div class="lista" id="listaEntra">';
    if (!h.vazio) html += linha('Salário líquido', 'ver holerite', brl(h.liquido), 'data-a="irVida" data-v="holerite"');
    v.avulsas.forEach(function (r) {
      html += linha(esc(r.descricao || 'Receita'), E.dataBR(r.data).slice(0, 5) + (r.cliente ? ' · ' + esc(r.cliente) : '') + (E.num(r.parte_pct) && E.num(r.parte_pct) !== 100 ? ' · sua parte ' + E.pct(r.parte_pct) + '%' : ''), brl(E.parteDe(r)), 'data-a="editReceita" data-id="' + esc(r.id) + '"', 'pos');
    });
    if (v.receitasConta > 0) html += linha('Recebido nas contas', 'receitas do extrato', brl(v.receitasConta), 'data-a="abrirBusca"', 'pos');
    if (v.carneLeao.valor > 0) html += linha('Carnê-leão estimado', 'sobre ' + brl(v.carneLeao.base), '-' + brl(v.carneLeao.valor), '', 'neg');
    if (h.vazio && !v.avulsas.length) html += '<div class="vazio" style="padding:8px">Nada lançado neste mês.</div>';
    html += '</div></div>';
    html += '<div><div class="secao c-neg"><span class="lbl">Comprometido</span><button class="btn sec peq" data-a="ir" data-t="cartoes">Cartões</button></div><div class="lista" id="listaComprometido">';
    v.comprometido.faturas.forEach(function (f) {
      html += linha('Fatura ' + esc(f.cartao.nome || ''), 'vence ' + E.dataBR(f.vencimento).slice(0, 5) + ' · ' + STATUS_FAT[f.status], '-' + brl(f.total), 'data-a="verCartao" data-id="' + esc(f.cartao.id) + '" data-m="' + esc(f.mes) + '"', 'neg');
    });
    v.comprometido.emprestimos.forEach(function (c) { html += linha(esc(c.nome), esc(E.TIPOS_EMP[c.tipo] || 'Empréstimo').toLowerCase() + ' · ' + c.n + '/' + c.total, '-' + brl(c.valor), 'data-a="editEmprestimo" data-id="' + esc(c.id) + '"', 'neg'); });
    if (v.comprometido.totalContasPagar > 0) html += linha('Contas a pagar', v.comprometido.contasPagar.map(function (c) { return c.descricao; }).slice(0, 3).join(', ') + (v.comprometido.contasPagar.length > 3 ? ' e +' + (v.comprometido.contasPagar.length - 3) : ''), '-' + brl(v.comprometido.totalContasPagar), 'data-a="abaDivPagar"', 'neg');
    if (v.comprometido.totalRecorrentes > 0) html += linha('Recorrentes previstas', v.comprometido.recorrentes.map(function (r) { return r.nome; }).slice(0, 3).join(', ') + (v.comprometido.recorrentes.length > 3 ? ' e +' + (v.comprometido.recorrentes.length - 3) : ''), '-' + brl(v.comprometido.totalRecorrentes), 'data-a="verRecorrentes"', 'neg');
    if (v.comprometido.contas > 0) html += linha('Gastos nas contas', v.comprometido.itensContas.length + ' lançamento' + (v.comprometido.itensContas.length > 1 ? 's' : '') + ' fora do cartão', '-' + brl(v.comprometido.contas), 'data-a="abrirBusca"', 'neg');
    if (!v.comprometido.emprestimos.length && !v.comprometido.faturas.length && !(v.comprometido.contas > 0)) html += '<div class="vazio" style="padding:8px">Nenhuma parcela neste mês.</div>';
    html += '</div></div></div>';
    // 5. horizonte de 12 meses (Leva 5.2: gráfico de colunas em volta do zero)
    html += horizonte12(E.projecao(S.db, st.mes, 12));
    return html + '</main>';
  }
  function compacto(v) {
    var a = Math.abs(v), t = a >= 1e5 ? Math.round(a / 1e3) + ' mil' : a >= 1e3 ? (Math.round(a / 100) / 10).toString().replace('.', ',') + ' mil' : String(Math.round(a));
    return (v < 0 ? '−' : '') + t;
  }
  /** Próximos 12 meses: colunas acima (sobra) e abaixo (falta) do zero, marcos de empréstimos que acabam e o resumo do ano. */
  function horizonte12(p) {
    if (!p.length) return '';
    var maxP = Math.max.apply(null, p.map(function (x) { return Math.max(0, x.sobra); }).concat([0])), maxN = Math.max.apply(null, p.map(function (x) { return Math.max(0, -x.sobra); }).concat([0]));
    if (!maxP && !maxN) maxP = 1;
    var zero = maxP / (maxP + maxN) * 100;   // altura (%) da parte de cima
    var neg = p.filter(function (x) { return x.sobra < 0; }), pior = p.reduce(function (a, x) { return x.sobra < a.sobra ? x : a; }, p[0]), melhor = p.reduce(function (a, x) { return x.sobra > a.sobra ? x : a; }, p[0]);
    var acum = p.reduce(function (s0, x) { return s0 + x.sobra; }, 0), titulo, tom;
    if (!neg.length) { titulo = 'No azul nos próximos 12 meses'; tom = 'pos'; }
    else if (p[0].sobra < 0) {
      var volta = null; for (var k = 1; k < p.length; k++) if (p[k].sobra >= 0) { volta = p[k]; break; }
      titulo = volta ? 'Volta ao azul em ' + E.mesBR(volta.mes, true) : 'No vermelho pelos próximos 12 meses'; tom = volta ? 'ambar' : 'neg';
    } else { titulo = 'Atenção: vermelho em ' + E.mesBR(neg[0].mes, true); tom = 'ambar'; }
    var marcos = [];
    p.forEach(function (x) { x.terminam.forEach(function (t) { marcos.push({ mes: x.mes, nome: t.nome }); }); });
    var h = '<div class="secao c-azul"><span class="lbl">Próximos 12 meses</span></div><section class="horiz" id="projecao">';
    h += '<div class="hz-topo"><div><div class="hz-titulo t-' + tom + '">' + esc(titulo) + '</div><div class="hz-sub">' + (neg.length ? neg.length + ' de 12 meses no vermelho' : 'todos os meses com sobra') + '</div></div>' +
      '<div class="hz-kpis"><div><small>Pior mês</small><b class="num' + (pior.sobra < 0 ? ' neg' : '') + '">' + compacto(pior.sobra) + '</b><span>' + E.mesBR(pior.mes) + '</span></div>' +
      '<div><small>Melhor mês</small><b class="num">' + compacto(melhor.sobra) + '</b><span>' + E.mesBR(melhor.mes) + '</span></div>' +
      '<div><small>Soma 12 meses</small><b class="num' + (acum < 0 ? ' neg' : '') + '">' + compacto(acum) + '</b><span>sobra − falta</span></div></div></div>';
    h += '<div class="hz-graf" style="--zero:' + zero.toFixed(2) + '%">' + p.map(function (x, i) {
      var alt = x.sobra >= 0 ? (maxP ? x.sobra / maxP * zero : 0) : (maxN ? -x.sobra / maxN * (100 - zero) : 0), ano = x.mes.slice(5) === '01' || i === 0;
      var marco = marcos.filter(function (m) { return m.mes === x.mes; }), dest = x.mes === st.mes || x === pior || x === melhor || (i && p[i - 1].sobra < 0 && x.sobra >= 0);
      return '<button class="hz-col' + (x.mes === st.mes ? ' on' : '') + (dest ? ' dest' : '') + '" data-a="irMes" data-m="' + x.mes + '" style="--i:' + i + '" title="' + esc(E.mesBR(x.mes, true) + ': sobra ' + brl(x.sobra)) + '" aria-label="' + esc(E.mesBR(x.mes, true) + ', sobra ' + brl(x.sobra)) + '">' +
        '<span class="hz-area"><span class="hz-in"><i class="hz-bar ' + (x.sobra < 0 ? 'n' : 'p') + '" style="height:' + Math.max(alt, 0.8).toFixed(2) + '%"></i><em class="hz-v ' + (x.sobra < 0 ? 'n' : 'p') + '" style="' + (x.sobra < 0 ? 'top:calc(var(--zero) + ' + alt.toFixed(2) + '% + 3px)' : 'bottom:calc(100% - var(--zero) + ' + alt.toFixed(2) + '% + 3px)') + '">' + compacto(x.sobra) + '</em>' +
        '</span></span>' +
        '<span class="hz-mes">' + E.mesBR(x.mes).slice(0, 3) + (ano ? '<small>' + x.mes.slice(2, 4) + '</small>' : '') + (marco.length ? '<b class="hz-marco" title="' + esc(marco.map(function (m) { return m.nome + ' termina'; }).join(', ')) + '"></b>' : '') + '</span></button>';
    }).join('') + '</div>';
    h += '<div class="hz-leg"><span><i class="p"></i>sobra</span><span><i class="n"></i>falta</span>' + (marcos.length ? '<span><b class="hz-marco"></b>' + marcos.slice(0, 3).map(function (m) { return esc(m.nome) + ' termina em ' + E.mesBR(m.mes); }).join(' · ') + '</span>' : '') + '<span class="hz-dica">toque num mês para abrir</span></div>';
    return h + '</section>';
  }
  function folhaCategoriaMes() {
    var f = st.f, c = catPorId(f.cat) || { nome: 'Sem categoria', cor: '#B5B3AC' }, it = E.itensCategoria(S.db, st.mes, f.cat || '');
    var tot = it.reduce(function (s0, i) { return s0 + i.valor; }, 0);
    var h = cabFolha('<i class="pt" style="background:' + c.cor + '"></i>' + esc(c.nome));
    h += '<div class="calc" id="resumoCatMes"><b class="num" style="font-size:22px">' + brl(tot) + '</b> em ' + E.mesBR(st.mes, true) + ' · ' + it.length + ' lançamento' + (it.length === 1 ? '' : 's') + '</div>';
    var porSub = {}; it.forEach(function (i) { if (i.categoria_id && i.categoria_id !== f.cat) porSub[i.categoria_id] = (porSub[i.categoria_id] || 0) + i.valor; });
    if (Object.keys(porSub).length) h += '<div class="etiquetas" id="subsCatMes">' + Object.keys(porSub).sort(function (a, b) { return porSub[b] - porSub[a]; }).map(function (k) { var sc = catPorId(k) || { nome: '?' }; return '<span class="etq">' + esc(sc.nome) + ' · ' + brl(porSub[k]) + '</span>'; }).join('') + '</div>';
    h += '<div class="lista" id="itensCatMes">' + it.map(function (i) {
      var sub = [E.dataBR(i.data).slice(0, 5), i.cartao || 'fora do cartão', i.total > 1 ? i.n + '/' + i.total : '', i.dividida ? 'parte de ' + brl(i.inteiro) : (i.outraPessoa ? 'sua parte de ' + brl(i.inteiro) : '')].filter(Boolean).map(esc).join(' · ');
      return linha(esc(i.fantasia || i.descricao) + (i.obs ? ' <small style="color:var(--suave)">' + esc(i.obs) + '</small>' : ''), (i.fantasia ? esc(i.descricao) + ' · ' : '') + sub, brl(i.valor), (i.origem === 'cartao' ? 'data-a="editCompra"' : i.origem === 'presente' ? 'data-a="verPessoa"' : i.origem === 'mov' ? '' : 'data-a="editDespesa"') + ' data-id="' + esc(i.id) + '"', i.valor < 0 ? 'pos' : '');
    }).join('') + '</div>';
    h += '<small style="color:var(--suave);font-size:12px">Toque num lançamento para mudar a categoria.</small>';
    return h;
  }


  // ------------------------------------------------------------ SALÁRIO
  // ------------------------------------------------------------ VIDA PROFISSIONAL (Leva 3.1)
  /* Tudo da carreira fica aqui, separado do Mês: cadastro, rubricas, reajustes, holerite calculado e carreira.
     O Mês só recebe o líquido. */
  var ABAS_VIDA = [['cadastro', 'Cadastro'], ['rubricas', 'Rubricas'], ['reajustes', 'Reajustes'], ['holerite', 'Holerite'], ['ferias', 'Férias'], ['carreira', 'Carreira']];
  function nomeAlvo(a) {
    var al = E.alvoAumento(a);
    if (al === 'tabela') return 'tabela salarial (vencimento)';
    if (al === 'todas') return 'todas as rubricas reajustáveis';
    if (al === 'aux_alimentacao') return 'auxílio-alimentação';
    if (al.indexOf('rubrica:') === 0) { var r = porId('rubricas', al.slice(8)); return r ? r.nome : 'rubrica excluída'; }
    return al;
  }
  function descForma(r) {
    var f = r.forma || 'fixo';
    if (r.tipo === 'desconto') return f === 'pct' ? E.pct(r.valor) + '% do bruto' : brl(r.valor);
    if (f === 'tabela') return 'pela tabela salarial';
    if (f === 'quinquenio') return 'quinquênio automático';
    if (f === 'pct') return E.pct(r.valor) + '% sobre os adicionais';
    if (f === 'hora_extra') return E.pct(r.quantidade) + ' h + ' + E.pct(r.valor) + '%';
    return brl(r.valor);
  }
  function telaVida() {
    var aba = st.aba || 'cadastro', hj = E.mesDe(hoje());
    var html = '<main class="tela">' + cabecalho('Vida profissional');
    html += '<div class="chips abas" id="abasVida">' + ABAS_VIDA.map(function (x) { return '<button class="chip ' + (aba === x[0] ? 'on' : '') + '" data-a="aba" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>';
    html += ({ cadastro: abaCadastro, rubricas: abaRubricas, reajustes: abaReajustes, holerite: abaHolerite, ferias: abaFerias, carreira: abaCarreira }[aba] || abaCadastro)(hj);
    return html + '</main>';
  }
  function abaCadastro(hj) {
    var h = E.holerite(S.db, hj), fu = h.funcional, temFicha = fu.cargo || fu.admissao || fu.referencia;
    var html = '<button class="ficha" data-a="funcional" id="ficha"><span class="linha1"><span style="display:flex;flex-direction:column;gap:2px"><b>' + esc(fu.cargo || 'Cadastro funcional') + '</b><small>' +
      esc(temFicha ? [fu.matricula ? 'Matrícula ' + fu.matricula : '', fu.vinculo, fu.lotacao].filter(Boolean).join(' · ') : 'Toque para preencher admissão, referência, quinquênios, horas e benefícios') + '</small></span>' + ic('editar', 16) + '</span>' +
      (temFicha ? '<span class="etiquetas">' + (h.referencia ? '<span class="etq verde">' + esc(h.referencia) + (fu.tabela ? ' · ' + esc(fu.tabela) : '') + '</span>' : '') +
        (fu.admissao ? '<span class="etq lilas">' + h.quinquenios + ' quinquênio' + (h.quinquenios === 1 ? '' : 's') + ' (' + E.pct(h.quinquenios * E.num(fu.quinquenio_pct)) + '%)</span>' : '') +
        '<span class="etq azul">hora ' + brl(h.valorHora) + ' (÷' + h.divisor + ')</span></span>' : '') + '</button>';
    var reg = h.regime === 'inss' ? 'INSS' : 'RioPretoPrev (RPPS)';
    html += '<div class="lista" id="dadosFuncionais">' +
      linha('Admissão', fu.admissao ? E.dataBR(fu.admissao) + ' · ' + E.anosCompletos(fu.admissao, hoje()) + ' anos de serviço' : '—', '', 'data-a="funcional"') +
      linha('Referência', (h.referencia || '—') + (fu.proxima_ref ? ' · próxima em ' + E.dataBR(fu.proxima_ref) + ', a cada ' + fu.ref_intervalo_anos + ' anos' : ''), '', 'data-a="funcional"') +
      linha('Quinquênio', E.pct(fu.quinquenio_pct) + '% a cada ' + fu.quinquenio_anos + ' anos', '', 'data-a="funcional"') +
      linha('Jornada', fu.carga_semanal + ' h por semana · divisor da hora ' + fu.divisor_horas, '', 'data-a="funcional"') +
      linha('Previdência', reg, '', 'data-a="funcional"') +
      linha('IR e margem', h.dependentes + ' dependente' + (h.dependentes === 1 ? '' : 's') + ' · margem consignável ' + E.pct(h.margem.pct) + '%', '', 'data-a="funcional"') + '</div>';
    html += '<div class="secao c-areia"><span class="lbl">Benefícios</span></div><div class="lista" id="beneficios">' +
      (h.beneficios.length ? h.beneficios.map(function (b) { return linha(esc(b.nome), 'cartão benefício · fora do líquido', brl(b.valor), 'data-a="funcional"'); }).join('') : '<div class="vazio" style="padding:8px">Sem benefícios cadastrados.</div>') + '</div>';
    if (fu.obs) html += '<div class="cinza" style="font-size:13px;white-space:pre-wrap">' + esc(fu.obs) + '</div>';
    return html;
  }
  function abaRubricas() {
    var todas = vivos('rubricas'), hj = hoje(), nome = function (a, b) { return String(a.nome).localeCompare(String(b.nome), 'pt-BR'); };
    var ativa = function (r) { return !r.fim || r.fim >= hj; };
    var item = function (r) {
      var bs = r.tipo === 'provento' ? E.BASES.filter(function (b) { return E.incide(r, b.id); }).map(function (b) { return BASES_CURTO[b.id]; }) : [];
      var sub = [descForma(r)];
      if (r.tipo === 'provento') sub.push(bs.length ? 'entra em ' + bs.join(', ') : 'não entra em base');
      sub.push(r.fim ? (ativa(r) ? 'até ' + E.dataBR(r.fim) : 'encerrada em ' + E.dataBR(r.fim)) : 'desde ' + E.dataBR(r.inicio));
      if ((E.json(r.anexos, []) || []).length) sub.push('📎 ' + E.json(r.anexos, []).length);
      return linha(esc(r.nome), sub.join(' · '), '›', 'data-a="editRubrica" data-id="' + esc(r.id) + '"');
    };
    var bloco = function (tipo, titulo, cls, id) {
      var l = todas.filter(function (r) { return r.tipo === tipo && ativa(r); }).sort(nome);
      return '<div class="secao ' + cls + '"><span class="lbl">' + titulo + '</span><button class="btn sec peq" data-a="novaRubrica" data-v="' + tipo + '">+ ' + (tipo === 'provento' ? 'Provento' : 'Desconto') + '</button></div><div class="lista" id="' + id + '">' +
        (l.length ? l.map(item).join('') : '<div class="vazio" style="padding:8px">Nenhum.</div>') + '</div>';
    };
    var html = bloco('provento', 'Proventos', '', 'rubricasProventos') + bloco('desconto', 'Descontos', 'c-neg', 'rubricasDescontos');
    var enc = todas.filter(function (r) { return !ativa(r); }).sort(nome);
    if (enc.length) html += '<details><summary class="lbl">Encerradas (' + enc.length + ')</summary><div class="lista">' + enc.map(item).join('') + '</div></details>';
    html += '<div class="lbl" style="text-transform:none;letter-spacing:0">Consignados ficam em <a href="#" data-a="ir" data-t="dividas">Dívidas</a> e saem do holerite sozinhos.</div>';
    return html;
  }
  function abaReajustes() {
    var aum = vivos('aumentos').sort(function (a, b) { return a.data < b.data ? -1 : 1; });
    var html = '<div class="secao"><span class="lbl">Reajustes</span><button class="btn sec peq" data-a="novoAumento">+ Reajuste</button></div><div class="lista" id="aumentos">' +
      (aum.length ? aum.map(function (a) { return linha('+' + E.pct(a.pct) + '%', E.dataBR(a.data) + ' · ' + esc(nomeAlvo(a)) + (a.obs ? ' · ' + esc(a.obs) : ''), '', 'data-a="editAumento" data-id="' + esc(a.id) + '"'); }).join('') : '<div class="vazio" style="padding:8px">Nenhum reajuste lançado.</div>') + '</div>';
    html += '<div class="secao c-azul"><span class="lbl">Tabelas salariais</span><button class="btn sec peq" data-a="ir" data-t="tabelas">Abrir</button></div>';
    var ts = vivos('tabelas_fiscais').filter(function (t) { return t.tipo === 'salarial'; }).sort(function (a, b) { return a.vigencia < b.vigencia ? -1 : 1; });
    html += '<div class="lista">' + ts.map(function (t) { return linha(esc(E.json(t.dados, {}).nome || 'Tabela'), 'a partir de ' + E.dataBR(t.vigencia) + (t.obs ? ' · ' + esc(t.obs) : ''), '›', 'data-a="editTabela" data-id="' + esc(t.id) + '"'); }).join('') + '</div>';
    return html;
  }
  function abaHolerite() {
    var h = E.holerite(S.db, st.mes);
    var html = navMes();
    html += '<section class="total"><div><div class="k">Líquido</div><div class="v num" id="liquido">' + brl(h.liquido) + '</div></div>' +
      '<div class="mini"><div><small>Bruto</small><b class="num" id="bruto">' + brl(h.bruto) + '</b></div><div><small>Descontos</small><b class="num">' + brl(h.totalDescontos) + '</b></div></div></section>';
    html += '<div class="secao"><span class="lbl">Proventos</span></div><div class="lista" id="proventos">';
    if (!h.proventos.length) html += '<div class="vazio" style="padding:8px">Cadastre as rubricas na aba Rubricas.</div>';
    h.proventos.forEach(function (p) {
      var r = p.rubrica, sub = [];
      if (r.forma === 'tabela') sub.push(p.semTabela ? 'sem valor na tabela para ' + (p.ref || 'a referência') : esc(p.ref) + ' · tabela de ' + E.dataBR(p.tabela.vigencia));
      if (r.forma === 'quinquenio') sub.push(p.quinquenios + ' × ' + E.pct(E.num(h.funcional.quinquenio_pct)) + '% = ' + E.pct(p.pct) + '%');
      else if (r.forma === 'hora_extra') sub.push(E.pct(p.horas) + ' h × ' + brl(p.valorHora) + ' + ' + E.pct(p.pct) + '%');
      else if (p.pct != null) sub.push(E.pct(p.pct) + '% da base');
      if (p.aumentos) sub.push('com ' + p.aumentos + ' reajuste' + (p.aumentos > 1 ? 's' : ''));
      html += linha(esc(p.nome), sub.join(' · '), brl(p.valor), 'data-a="editRubrica" data-id="' + esc(p.id) + '"');
    });
    html += '</div>';
    html += '<div class="secao c-neg"><span class="lbl">Descontos</span></div><div class="lista" id="descontos">';
    var prevNome = h.regime === 'inss' ? 'INSS' : 'RioPretoPrev (RPPS)';
    html += linha(prevNome, h.tabPrev ? h.prev.explica + ' de ' + brl(h.prev.base) + (h.prev.explica === 'progressiva' ? ' · efetiva ' + E.pct(h.prev.efetiva) + '%' : '') : 'sem tabela cadastrada', '-' + brl(h.prev.valor), 'data-a="ir" data-t="tabelas"', 'neg');
    var ir = h.ir, irSub = h.tabIR ? 'base ' + brl(ir.base) + ' · ' + (ir.simplificado ? 'desconto simplificado' : 'deduções legais') + ' · ' + E.pct(ir.aliquota) + '%' + (ir.redutor > 0 ? ' · redutor ' + brl(ir.redutor) : '') : 'sem tabela cadastrada';
    html += linha('IRPF', irSub, '-' + brl(ir.valor), 'data-a="ir" data-t="tabelas" id="linhaIR"', 'neg');
    h.descontos.forEach(function (d) { html += linha(esc(d.nome), (d.pct != null ? E.pct(d.pct) + '% do bruto' : '') + (E.bool(d.rubrica.deduz_ir) ? (d.pct != null ? ' · ' : '') + 'deduz do IR' : ''), '-' + brl(d.valor), 'data-a="editRubrica" data-id="' + esc(d.id) + '"', 'neg'); });
    h.consignados.forEach(function (k) { html += linha(esc(k.nome), 'consignado · parcela ' + k.n + '/' + k.total, '-' + brl(k.valor), 'data-a="editEmprestimo" data-id="' + esc(k.id) + '"', 'neg'); });
    html += linha('<b>Líquido</b>', '', brl(h.liquido), '', '').replace('class="linha"', 'class="linha tot"');
    html += '</div>';
    var m = h.margem, uso = m.total > 0 ? Math.min(100, Math.round(m.usada / m.total * 100)) : 0;
    html += '<div class="cinza" id="margem"><div class="topo"><span class="lbl">Margem consignável · ' + E.pct(m.pct) + '%</span><b class="num">' + brl(m.usada) + ' de ' + brl(m.total) + '</b></div>' +
      '<div class="barra" style="margin-top:8px"><i class="' + (m.estourou ? 'estouro' : '') + '" style="width:' + uso + '%"></i></div><div class="lbl" style="text-transform:none;letter-spacing:0;font-weight:500;margin-top:6px">Livre: <b class="num">' + brl(m.livre) + '</b></div></div>';
    return html;
  }
  /* Simulador / conferência de férias: mesmas regras da folha da Prefeitura (ver engine.ferias). */
  function abaFerias() {
    var o = st.fer = st.fer || { gozados: 30, vendidos: 0, terco30: true, abonoComTerco: true, recebido: '' };
    var f = E.ferias(S.db, st.mes, o);
    var chips = function (campo, lista, sufixo) { return '<div class="chips">' + lista.map(function (n) { return '<button class="chip ' + (o[campo] === n ? 'on' : '') + '" data-a="fer" data-f="' + campo + '" data-v="' + n + '">' + n + sufixo + '</button>'; }).join('') + '</div>'; };
    var html = navMes();
    html += '<div class="cinza" style="display:flex;flex-direction:column;gap:12px" id="opcoesFerias">' +
      campo('Dias de férias (gozados)', chips('gozados', [30, 20, 15, 10], ' dias')) +
      campo('Dias vendidos (abono)', chips('vendidos', [0, 10], ' dias')) +
      '<div class="trava"><span>1/3 sobre os 30 dias (gozados + vendidos)</span><button class="sw ' + (o.terco30 ? 'on' : '') + '" data-a="fer" data-f="terco30" aria-pressed="' + o.terco30 + '" aria-label="1/3 sobre 30 dias"><i></i></button></div>' +
      '<div class="trava"><span>Abono com o 1/3 dele</span><button class="sw ' + (o.abonoComTerco ? 'on' : '') + '" data-a="fer" data-f="abonoComTerco" aria-pressed="' + o.abonoComTerco + '" aria-label="Abono com 1/3"><i></i></button></div></div>';
    html += '<section class="total"><div><div class="k">Líquido do mês com férias</div><div class="v num" id="liquidoFerias">' + brl(f.liquido) + '</div></div>' +
      '<div class="mini"><div><small>Adiantado na folha de férias</small><b class="num" id="adiantado">' + brl(f.adiantado) + '</b></div><div><small>Saldo no fim do mês</small><b class="num">' + brl(f.saldoFimDoMes) + '</b></div></div></section>';
    html += '<div class="lado">' + campo('Você recebeu (folha de férias)', '<input class="din" id="fer_recebido" data-ferrec="1" data-din="1" inputmode="numeric" placeholder="0,00" value="' + esc(o.recebido || '') + '">') +
      '<div class="campo"><label class="lbl">Conferência</label><div class="calc" id="difFerias" style="min-height:46px;display:flex;align-items:center">' + difFerias(f) + '</div></div></div>';
    html += '<div class="secao"><span class="lbl">Proventos</span></div><div class="lista" id="feriasProventos">' + f.proventos.map(function (p) { return linha(esc(p.nome), '', brl(p.valor)); }).join('') +
      linha('<b>Total de vencimentos</b>', '', brl(f.bruto)).replace('class="linha"', 'class="linha tot"') + '</div>';
    html += '<div class="secao c-neg"><span class="lbl">Descontos</span></div><div class="lista" id="feriasDescontos">' + f.descontos.map(function (d) {
      return linha(esc(d.nome), d.base != null ? 'base ' + brl(d.base) + (d.simplificado ? ' · desconto simplificado' : '') : '', d.valor > 0 ? '-' + brl(d.valor) : '0,00', '', d.valor > 0 ? 'neg' : '');
    }).join('') + linha('<b>Total de descontos</b>', '', '-' + brl(f.totalDescontos), '', 'neg').replace('class="linha"', 'class="linha tot"') + '</div>';
    html += '<div class="lbl" style="text-transform:none;letter-spacing:0">Base RPP ' + brl(f.basePrev) + ' · Base IR ' + brl(f.baseIR) + ' · mês normal: líquido ' + brl(f.normal) + '. Abono pecuniário é isento de IR.</div>';
    return html;
  }
  function difFerias(f) {
    var rec = E.lerBRL((st.fer || {}).recebido);
    if (!rec) return 'Digite o líquido do recibo de férias';
    var d = E.r2(rec - f.adiantado);
    return Math.abs(d) <= 0.10 ? '<b>Confere ✓</b>&nbsp;(diferença ' + brl(d) + ')' : '<b style="color:var(--neg)">Diferença de ' + brl(d) + '</b>';
  }
  function abaCarreira(hj) {
    var ev = E.carreira(S.db, hj, 12);
    var html = '<div class="secao c-lilas"><span class="lbl">Próximas mudanças no salário</span></div>';
    html += ev.length ? '<div class="lista marcos" id="carreira">' + ev.map(function (e) {
      return '<div class="linha"><span class="quando num">' + E.dataBR(e.data) + '</span><span class="ponto-ev" style="background:' + (e.tipo === 'referencia' ? 'var(--pri)' : e.tipo === 'ambos' ? 'var(--areia)' : 'var(--lilas)') + '"></span><span class="meio"><span class="n">' + esc(e.titulo) + '</span><span class="s">bruto ' + brl(e.bruto) + ' · líquido ' + brl(e.liquido) + '</span></span><span class="v num pos">+' + brl(e.difLiquido) + '</span></div>';
    }).join('') + '</div>' : '<div class="vazio">Preencha admissão e referência no Cadastro para ver a carreira.</div>';
    return html;
  }

  // ------------------------------------------------------------ DÍVIDAS
  function telaDividas() {
    var html = '<main class="tela">' + cabecalho('Dívidas'), aba = st.abaDiv || 'devo';
    var nPg = E.contasAPagar(S.db, hoje(), 7).length;
    html += '<div class="chips abas" id="abasDividas"><button class="chip ' + (aba === 'pagar' ? 'on' : '') + '" data-a="abaDividas" data-v="pagar">A pagar' + (nPg ? ' (' + nPg + ')' : '') + '</button><button class="chip ' + (aba === 'devo' ? 'on' : '') + '" data-a="abaDividas" data-v="devo">Eu devo</button><button class="chip ' + (aba === 'devem' ? 'on' : '') + '" data-a="abaDividas" data-v="devem">Me devem</button></div>';
    if (aba === 'devem') return html + abaMeDevem() + '</main>';
    if (aba === 'pagar') return html + secaoPagar() + '</main>';
    // Leva 4.3: mês de referência, empréstimos cadastrados + maquininhas que vieram na fatura, filtro por tipo
    var mes = st.divMes || E.mesDe(hoje());
    var lista = vivos('emprestimos').map(function (e) { var s0 = E.situacaoEmprestimo(e, mes); return { origem: 'emprestimo', id: e.id, e: e, tipo: e.tipo || 'outro', nome: e.credor || E.TIPOS_EMP[e.tipo] || 'Empréstimo', s: s0, saldo: s0.saldo, noMes: s0.noMes ? E.num(e.parcela_valor) : 0, quitacao: s0.quitacao, quitado: s0.quitado }; })
      .filter(function (x) { return !(x.e.primeira && E.mesDe(x.e.primeira) > mes); })
      .concat(E.dividasCartao(S.db, mes).map(function (x) { return Object.assign(x, { quitado: false }); }));
    var tipos = {}; lista.forEach(function (x) { if (!x.quitado) tipos[x.tipo] = (tipos[x.tipo] || 0) + 1; });
    var filtro = st.divTipo && tipos[st.divTipo] ? st.divTipo : '';
    var vis = lista.filter(function (x) { return !filtro || x.tipo === filtro; });
    var ativos = vis.filter(function (x) { return !x.quitado; }).sort(function (a, b) { return a.quitacao < b.quitacao ? -1 : a.quitacao > b.quitacao ? 1 : String(a.nome).localeCompare(String(b.nome), 'pt-BR'); });
    var quitados = vis.filter(function (x) { return x.quitado; });
    var saldo = ativos.reduce(function (s0, x) { return s0 + x.saldo; }, 0), mensal = ativos.reduce(function (s0, x) { return s0 + x.noMes; }, 0);
    var ultima = ativos.reduce(function (m, x) { return x.quitacao > m ? x.quitacao : m; }, '');
    html += '<div class="mesnav"><button data-a="divMes" data-d="-1" aria-label="Mês anterior">' + ic('ant', 18) + '</button><b id="divMesTit">' + esc(E.mesBR(mes, true)) + '</b>' + (mes !== E.mesDe(hoje()) ? '<button class="hoje" data-a="divMesHoje">hoje</button>' : '') + '<button data-a="divMes" data-d="1" aria-label="Próximo mês">' + ic('seta', 18) + '</button></div>';
    html += '<section class="total"><div><div class="k">Saldo devedor' + (filtro ? ' · ' + esc(E.TIPOS_EMP[filtro] || filtro) : '') + ' depois de ' + esc(E.mesBR(mes)) + '</div><div class="v num" id="saldoDevedor">' + brl(saldo) + '</div></div>' +
      '<div class="mini"><div><small>Parcelas de ' + esc(E.mesBR(mes)) + '</small><b class="num" id="parcelasMes">' + brl(mensal) + '</b></div><div><small>Livre de tudo em</small><b>' + (ultima ? E.mesBR(ultima) : '—') + '</b></div></div></section>';
    var nt = Object.keys(tipos);
    if (nt.length > 1) html += '<div class="chips" id="filtroDividas"><button class="chip ' + (!filtro ? 'on' : '') + '" data-a="divTipo" data-v="">Todos</button>' + nt.sort().map(function (t) { return '<button class="chip ' + (filtro === t ? 'on' : '') + '" data-a="divTipo" data-v="' + t + '">' + esc(E.TIPOS_EMP[t] || t) + ' (' + tipos[t] + ')</button>'; }).join('') + '</div>';
    html += '<button class="btn sec peq" data-a="novoEmprestimo" style="align-self:flex-start">+ Empréstimo</button>';
    if (!ativos.length) html += '<div class="vazio">Nenhuma dívida ativa' + (filtro ? ' deste tipo' : '') + ' em ' + esc(E.mesBR(mes)) + '.</div>';
    html += '<div class="lista" id="listaDividas">' + ativos.map(function (x) {
      if (x.origem === 'cartao') return linha(esc(x.nome), 'Maquininha · ' + esc(x.cartao.nome) + ' · ' + x.n + '/' + x.total + ' · ' + brl(x.parcela) + '/mês · até ' + E.mesBR(x.quitacao) + (x.compra.obs ? ' · ' + esc(x.compra.obs) : ''), brl(x.saldo), 'data-a="editCompra" data-id="' + esc(x.id) + '"');
      var e = x.e, s0 = x.s;
      var sub = esc(E.TIPOS_EMP[e.tipo] || 'Empréstimo') + ' · ' + s0.pagas + '/' + E.num(e.parcelas) + ' · ' + brl(e.parcela_valor) + '/mês · até ' + E.mesBR(s0.quitacao) +
        (s0.taxa ? ' · ' + E.pct(s0.taxa) + '% a.m.' + (s0.taxaInformada ? '' : ' (calc.)') : '') + (E.bool(e.em_folha) ? ' · em folha' : '') +
        (e.conta_id && porId('contas', e.conta_id) ? ' · ' + esc(porId('contas', e.conta_id).apelido || porId('contas', e.conta_id).banco) : '');
      return linha(esc(x.nome), sub, brl(x.saldo), 'data-a="editEmprestimo" data-id="' + esc(e.id) + '"');
    }).join('') + '</div>';
    if (mes === E.mesDe(hoje()) && !filtro) html += secaoPlano(mes);   // Leva 8.1: depois da lista
    if (quitados.length) html += '<details><summary class="lbl">Quitados (' + quitados.length + ')</summary><div class="lista">' + quitados.map(function (x) {
      return linha(esc(x.nome), 'quitado em ' + E.mesBR(x.quitacao), brl(x.e.valor), 'data-a="editEmprestimo" data-id="' + esc(x.e.id) + '"');
    }).join('') + '</div></details>';
    return html + '</main>';
  }


  // ------------------------------------------------------------ MAIS
  function telaMais() {
    var c = cfg();
    var html = '<main class="tela">' + cabecalho('Mais');
    html += '<div class="lista">' + linha('Vida profissional', 'cadastro, rubricas, reajustes, holerite e carreira', '›', 'data-a="irVida" data-v="cadastro"') + linha('Buscar lançamentos', 'em todos os cartões e contas, por período, loja, categoria ou pessoa', '›', 'data-a="abrirBusca"') + linha('Últimos lançamentos', 'o que entrou por último, à mão ou importado · cancelar e desfazer importação', '›', 'data-a="abrirUltimos" id="maisUltimos"') + linha('🏷️ Promoções dos seus bancos', 'cashback, pontos, descontos e renda fixa dos bancos e cartões do app', '›', 'data-a="ir" data-t="promocoes" id="maisPromocoes"') + linha('📥 Capturar notificações do celular', 'compras, Pix e SMS do banco caem numa caixa de entrada', '›', 'data-a="ir" data-t="captura" id="maisCaptura"') +
      linha('✨ Pergunte à IA conselheira', 'pergunta livre, respondida com os seus números', '›', 'data-a="abrirConselho" id="maisConselho"') +
      linha('Freio de gastos', 'teto por mês em cada categoria', '›', 'data-a="abrirTetos" id="maisTetos"') +
      linha('Resumo semanal por e-mail', 'toda segunda às 7h: o que entrou e saiu, maiores gastos, o que vence e o freio', String(cfg().resumo_semanal || 'sim') !== 'nao' ? '<span class="badge verde">ligado</span>' : '<span class="badge">desligado</span>', 'data-a="resumoLiga" id="maisResumo"') + linha('Importar extrato ou fatura', 'PDF, foto, CSV ou OFX do banco', '›', 'data-a="abrirImportar" id="maisImportar"') + linha('Repaginar cores', 'cartões e contas com a cor do banco ou da bandeira', '›', 'data-a="abrirCores"') + linha('Imposto de renda', 'despesas dedutíveis do ano, com prestador, CPF/CNPJ e recibos', '›', 'data-a="ir" data-t="ir"') + linha('Categorias de despesa', 'nomes, cores e lojas aprendidas', '›', 'data-a="ir" data-t="categorias"') + linha('Tabelas fiscais', 'IRPF, redutor, RPPS e INSS com vigência', '›', 'data-a="ir" data-t="tabelas"') + '</div>';
    var bs0 = E.dataBase(S.db);
    html += '<div class="cinza" style="display:flex;flex-direction:column;gap:10px" id="inicioControle"><span class="lbl">Início do controle</span><div class="lado">' +
      campo('Mês inicial', '<input type="month" data-cfgtxt="data_base" value="' + esc(bs0) + '" min="2020-01" max="2035-12">') + campo('Chave PIX (nas cobranças)', '<input data-cfgtxt="chave_pix" placeholder="CPF, e-mail, telefone…" value="' + esc(c.chave_pix || '') + '" autocomplete="off">') + '</div>' +
      '<small style="color:var(--suave);font-size:12px">O saldo que cada pessoa já devia antes desse mês fica no cadastro dela (Dívidas › Me devem).</small></div>';
    var ms = moedasEmUso(), cots = E.cotacoes(S.db);
    html += '<div class="cinza" style="display:flex;flex-direction:column;gap:10px" id="cotacoes"><span class="lbl">Cotações (R$ por moeda)</span>' +
      (ms.length ? '<div class="refs">' + ms.map(function (m) { var c = cots[m]; return '<label>' + m + (c && c.em ? ' · ' + E.dataBR(c.em).slice(0, 5) + (c.fonte === 'manual' ? ' (manual)' : '') : '') + '<input data-cot="' + m + '" value="' + esc(c ? fmtNum(c.valor) : '') + '" inputmode="decimal" placeholder="0,0000"></label>'; }).join('') + '</div>' : '<span style="font-size:13px;color:var(--suave)">Aparecem aqui quando houver saldo ou compra em moeda estrangeira.</span>') +
      (ms.length && S.meta.modo !== 'local' ? '<span style="font-size:12px;color:' + (S.meta.cotErro ? 'var(--neg)' : 'var(--suave)') + '" id="statusCotacoes">' + (S.meta.cotErro ? esc(S.meta.cotErro) : 'Atualiza sozinho a cada 6 horas' + (ms.some(function (m) { return cots[m] && cots[m].fonte && cots[m].fonte !== 'manual'; }) ? ' · fonte: ' + esc(ms.map(function (m) { return cots[m] && cots[m].fonte; }).filter(function (x, i, a) { return x && x !== 'manual' && a.indexOf(x) === i; }).join(', ')) : '')) + '</span>' : '') +
      '<div class="acoes">' + (ms.length && S.meta.modo !== 'local' ? '<button class="btn sec peq" data-a="atualizarCotacoes">Atualizar agora</button>' : '') + '</div></div>';
    html += secaoUsuarios();
    html += '<div class="cinza" style="display:flex;flex-direction:column;gap:10px"><span class="lbl">Backup</span><div class="acoes"><button class="btn sec peq" data-a="exportar">Baixar backup</button>' +
      '<label class="enviar" style="border-style:solid">Importar arquivo<input type="file" id="importar" accept="application/json,.json" data-importar="1"></label></div></div>';
    // sincronização
    var syncTxt = S.meta.modo === 'local' ? 'Dados só neste aparelho' : (S.meta.ultimaSync ? 'Última: ' + new Date(S.meta.ultimaSync).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : 'Ainda não sincronizou');
    html += '<div class="cinza" style="display:flex;flex-direction:column;gap:10px"><span class="lbl">Sincronização</span><div style="font-size:14px">' + esc(syncTxt) +
      (S.meta.versaoApi ? ' · servidor ' + esc(S.meta.versaoApi) : '') + ' · app precisa ' + esc(S.API_MIN) + '</div>' +
      (S.meta.conta && S.meta.conta.principal === false ? '<div style="font-size:12.5px;color:var(--suave)" id="contaUsuario">Conta de <b>' + esc(S.meta.conta.nome || S.meta.conta.email) + '</b> · só você vê os seus dados</div>' : '') + '<div class="acoes">';
    if (S.meta.modo === 'local') html += S.configurado() ? '<button class="btn peq" data-a="nuvem">Levar para a nuvem</button>' : '';
    else html += '<button class="btn sec peq" data-a="sync">' + ic('sync', 16) + ' Sincronizar agora</button>' + (S.auth.email() ? '<button class="btn sec peq" data-a="sair">' + ic('sair', 16) + ' Sair (' + esc(S.auth.email()) + ')</button>' : '');
    html += '</div></div>';
    return html + '</main>';
  }

  // ------------------------------------------------------------ Leva 7.1: últimos lançamentos (cancelar) e importações (desfazer)
  function criadoEm(r) {   // o id guarda o momento em que foi criado (Date.now em base 36); senão, a última alteração
    var m = /^[a-z]+_([0-9a-z]{8})/.exec(String(r.id || '')), t = m ? parseInt(m[1], 36) : 0;
    return t > 1577836800000 && t < 4102444800000 ? t : (Date.parse(r.atualizado_em || '') || 0);
  }
  function diaLocal(t) { var d = new Date(t), z = function (n) { return ('0' + n).slice(-2); }; return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()); }
  function ontemDe(hj) { return new Date(Date.UTC(+hj.slice(0, 4), +hj.slice(5, 7) - 1, +hj.slice(8, 10) - 1)).toISOString().slice(0, 10); }
  function quando(t) {
    if (!t) return '';
    var d = new Date(t), hj = hoje(), dia = diaLocal(t);
    var hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    return (dia === hj ? 'hoje' : dia === ontemDe(hj) ? 'ontem' : E.dataBR(dia).slice(0, 5)) + ' ' + hora;
  }
  function lancamentosRecentes() {
    var l = [], ligados = {};
    vivos('movimentos').forEach(function (m) { if (m.lanc_id) ligados[m.lanc_id] = 1; });
    vivos('compras').forEach(function (k) { var c = porId('cartoes', k.cartao_id), cred = k.tipo === 'credito';
      l.push({ tab: 'compras', r: k, tipo: 'cartao', rot: cred ? 'Estorno no cartão' : 'Cartão', desc: k.fantasia || k.descricao, valor: cred ? E.num(k.valor) : -E.num(k.valor), sub: (c ? c.nome : 'cartão') + (E.num(k.parcelas) > 1 ? ' · ' + E.num(k.parcelas) + 'x' : ''), edit: 'editCompra' }); });
    vivos('despesas').forEach(function (x) { var ct = porId('contas', x.conta_id); l.push({ tab: 'despesas', r: x, tipo: 'conta', rot: 'Despesa paga', desc: x.fantasia || x.descricao, valor: -E.num(x.valor), sub: ct ? (ct.apelido || ct.banco) : '', edit: 'editDespesa' }); });
    vivos('receitas').forEach(function (x) { l.push({ tab: 'receitas', r: x, tipo: 'receita', rot: 'Receita', desc: x.descricao, valor: E.num(x.valor), sub: x.cliente || '', edit: 'editReceita' }); });
    vivos('movimentos').forEach(function (m) { var ct = porId('contas', m.conta_id); l.push({ tab: 'movimentos', r: m, tipo: 'conta', rot: 'Extrato', desc: m.fantasia || m.descricao, valor: E.num(m.valor), sub: ct ? (ct.apelido || ct.banco) : '', edit: '' }); });
    vivos('pessoa_lanc').forEach(function (x) { if (ligados[x.id]) return; var pe = porId('pessoas', x.pessoa_id);
      l.push({ tab: 'pessoa_lanc', r: x, tipo: 'pessoa', rot: x.tipo === 'recebi' ? 'Recebi de' : x.tipo === 'perdoei' ? 'Presente para' : 'Emprestei a', desc: pe ? pe.nome : 'pessoa', valor: x.tipo === 'recebi' ? E.num(x.valor) : -E.num(x.valor), sub: x.obs || '', edit: '' }); });
    l.forEach(function (x) { x.t = criadoEm(x.r); x.imp = x.r.importacao_id || ''; });
    return l.sort(function (a, b) { return b.t - a.t; });
  }
  var FILTROS_ULT = [['', 'Todos'], ['cartao', 'Cartão'], ['conta', 'Contas'], ['receita', 'Receitas'], ['pessoa', 'Pessoas'], ['manual', 'Lançados à mão'], ['importado', 'Importados']];
  function telaUltimos() {
    var fil = st.ultFiltro || '', todos = lancamentosRecentes(), conf = st.confirmar;
    var l = todos.filter(function (x) { return !fil || x.tipo === fil || (fil === 'manual' && !x.imp) || (fil === 'importado' && x.imp); }).slice(0, st.ultMais ? 400 : 80);
    var html = '<main class="tela"><div class="titulo"><button class="icone" data-a="ir" data-t="mais" aria-label="Voltar">' + ic('voltar', 18) + '</button><h1>Últimos lançamentos</h1></div>';
    // importações recentes
    var imps = vivos('importacoes').map(function (im) { return { im: im, t: criadoEm(im) }; }).sort(function (a, b) { return b.t - a.t; }).slice(0, st.impMais ? 50 : 6);
    if (imps.length) {
      html += '<div class="secao"><span class="lbl">Importações</span></div><div class="lista" id="listaImportacoes">' + imps.map(function (o) {
        var im = o.im, est = !!im.estornada_em, onde = im.cartao_id ? (porId('cartoes', im.cartao_id) || {}).nome : (porId('contas', im.conta_id) || {}).apelido || (porId('contas', im.conta_id) || {}).banco;
        var vivas = est ? 0 : vivos('compras').filter(function (k) { return k.importacao_id === im.id; }).length + vivos('movimentos').filter(function (m) { return m.importacao_id === im.id; }).length;
        var c = conf === 'imp:' + im.id;
        return '<div class="linha imp-item' + (est ? ' estornada' : '') + '" style="' + (est ? 'opacity:.55' : '') + '"><span class="meio"><span class="n">' + esc(im.banco || 'Importação') + (im.mes ? ' · ' + esc(E.mesBR(im.mes)) : '') + '</span>' +
          '<span class="s">' + esc(onde || '') + ' · ' + quando(o.t) + ' · ' + (est ? 'desfeita em ' + E.dataBR(String(im.estornada_em).slice(0, 10)).slice(0, 5) : vivas + ' lançamento(s)') + '</span></span>' +
          (est ? '<span class="badge">desfeita</span>' : '<button class="btn sec peq' + (c ? ' perigo' : '') + '" data-a="desfazerImportacao" data-id="' + esc(im.id) + '" style="' + (c ? 'background:var(--neg);color:#fff;border-color:var(--neg)' : '') + '">' + (c ? 'Confirmar' : 'Desfazer') + '</button>') + '</div>';
      }).join('') + '</div>' + (!st.impMais && vivos('importacoes').length > 6 ? '<button class="btn sec peq" data-a="impMais">Ver todas as importações</button>' : '');
    }
    html += '<div class="secao"><span class="lbl">Lançamentos · do mais recente</span></div>';
    html += '<div class="chips" id="filtrosUltimos">' + FILTROS_ULT.map(function (o) { return '<button class="chip ' + (fil === o[0] ? 'on' : '') + '" data-a="ultFiltro" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div>';
    if (!l.length) html += '<div class="vazio">Nada por aqui.</div>';
    var diaAnt = '';
    html += '<div class="lista" id="listaUltimos">' + l.map(function (x) {
      var dia = x.t ? diaLocal(x.t) : '', cab = '';
      if (dia !== diaAnt) { diaAnt = dia; cab = '<div class="ult-dia" style="font-size:11.5px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--suave);padding:10px 2px 4px">Lançados ' + (dia === hoje() ? 'hoje' : dia === ontemDe(hoje()) ? 'ontem' : 'em ' + E.dataBR(dia)) + '</div>'; }
      var c = conf === 'ult:' + x.tab + ':' + x.r.id;
      return cab + '<div class="linha ult-item" data-tab="' + x.tab + '" data-id="' + esc(x.r.id) + '"><span class="meio"' + (x.edit ? ' data-a="' + x.edit + '" data-id="' + esc(x.r.id) + '" style="cursor:pointer"' : '') + '><span class="n">' + esc(x.desc || '—') + '</span>' +
        '<span class="s">' + esc(x.rot) + (x.sub ? ' · ' + esc(x.sub) : '') + ' · ' + E.dataBR(x.r.data || '') + (x.imp ? ' · importado' : '') + '</span></span>' +
        '<span class="v num ' + (x.valor < 0 ? '' : 'pos') + '" style="margin-right:8px">' + (x.valor < 0 ? '−' : '+') + brl(Math.abs(x.valor)) + '</span>' +
        '<button class="icone" style="width:34px;height:34px;flex:none;' + (c ? 'background:var(--neg);color:#fff' : '') + '" data-a="cancelarLanc" data-t="' + x.tab + '" data-id="' + esc(x.r.id) + '" aria-label="' + (c ? 'Toque de novo para cancelar' : 'Cancelar lançamento') + '">' + (c ? '✓' : '✕') + '</button></div>';
    }).join('') + '</div>';
    if (!st.ultMais && todos.length > 80) html += '<button class="btn sec peq" data-a="ultMais">Ver mais</button>';
    return html + '</main>';
  }
  /** Cancela um lançamento. Do extrato, leva junto o que ele criou (pessoa, investimento, fatura marcada como paga). */
  function cancelarLancamento(tab, id) {
    var r = porId(tab, id); if (!r) return;
    if (tab === 'movimentos') {
      if (r.lanc_id && porId('pessoa_lanc', r.lanc_id)) S.excluir('pessoa_lanc', r.lanc_id);
      vivos('invest_movs').filter(function (im) { return im.mov_id === r.id; }).forEach(function (im) { S.excluir('invest_movs', im.id); });
      if (r.tipo === 'fatura' && r.cartao_id && r.fatura_mes) {
        var pg = E.pagamentoFatura(S.db, r.cartao_id, r.fatura_mes);
        if (pg && E.bool(pg.paga) && (!pg.pago_em || pg.pago_em === r.data)) S.salvar('faturas', Object.assign({}, pg, { paga: false, pago_valor: '', pago_em: '' }));
      }
    }
    S.excluir(tab, id);
  }
  function desfazerImportacao(im) {
    var n = 0;
    vivos('compras').filter(function (k) { return k.importacao_id === im.id; }).forEach(function (k) { S.excluir('compras', k.id); n++; });
    vivos('movimentos').filter(function (m) { return m.importacao_id === im.id; }).forEach(function (m) { cancelarLancamento('movimentos', m.id); n++; });
    var voltouSaldo = false, a = E.json(im.antes, null);
    if (a && a.conta_id) { var ct = porId('contas', a.conta_id); if (ct) { S.salvar('contas', Object.assign({}, ct, { saldo: a.saldo, saldo_em: a.saldo_em, negativo_desde: a.negativo_desde, saldos_moedas: a.saldos_moedas || ct.saldos_moedas })); voltouSaldo = true; } }
    S.salvar('importacoes', Object.assign({}, im, { estornada_em: new Date().toISOString() }));
    return { n: n, saldo: voltouSaldo, extrato: !im.cartao_id };
  }

  // ------------------------------------------------------------ Leva 7: usuários (só o dono inclui e bloqueia)
  function secaoUsuarios() {
    if (!S.ehDono() || S.meta.modo === 'local') return '';
    if (st.usuarios === undefined && !st.carregandoUsuarios) {
      st.carregandoUsuarios = true;
      S.usuarios().then(function (l) { st.usuarios = l; }).catch(function (e) { st.usuarios = null; st.erroUsuarios = e.message; }).then(function () { st.carregandoUsuarios = false; render(); });
    }
    var l = st.usuarios || [];
    var h = '<div class="cinza" style="display:flex;flex-direction:column;gap:10px" id="secaoUsuarios"><span class="lbl">Usuários · ' + l.length + '</span>' +
      '<small style="color:var(--suave);font-size:12px;line-height:1.45">Cada pessoa tem a própria planilha e só vê as finanças dela. Só você inclui ou bloqueia.</small>';
    if (st.carregandoUsuarios) h += '<div style="font-size:13px;color:var(--suave)">Carregando…</div>';
    else if (st.usuarios === null) h += '<div style="font-size:13px;color:var(--neg)">' + esc(st.erroUsuarios || 'Não consegui carregar') + '</div>';
    if (l.length) h += '<div class="lista" id="listaUsuarios">' + l.map(function (u) {
      return linha(esc(u.nome || u.email), esc(u.email) + (u.ultimo_acesso ? ' · último acesso ' + E.dataBR(u.ultimo_acesso).slice(0, 5) : ' · ainda não entrou'), u.ativo ? '<span class="badge verde">ativo</span>' : '<span class="badge verm">bloqueado</span>', 'data-a="editUsuario" data-id="' + esc(u.email) + '"');
    }).join('') + '</div>';
    return h + '<div class="acoes"><button class="btn sec peq" data-a="novoUsuario" id="btnNovoUsuario">+ Usuário</button></div></div>';
  }
  function folhaUsuario() {
    var f = st.f, novo = !f.existente, h = cabFolha(novo ? 'Novo usuário' : (f.nome || f.email));
    h += campo('Nome', inTxt('nome', 'Ex.: João'));
    h += novo ? campo('E-mail da conta Google', inTxt('email', 'amigo@gmail.com', 'type="email" autocomplete="off" inputmode="email"'), 'É com esse e-mail que a pessoa entra no app.') : campo('E-mail', '<div style="padding:10px 0;font-size:15px">' + esc(f.email) + '</div>');
    if (novo) h += '<div class="cinza" style="font-size:12.5px;line-height:1.5;color:var(--suave)">Crio uma planilha e uma pasta só dela em <b>Minhas Finanças › Usuários</b>. Ela entra pelo mesmo endereço do app, com a conta Google dela, e começa do zero. A integração com o Minhas Milhas e as tarefas no Google ficam só na sua conta.</div>';
    h += '<button class="btn lin" data-a="salvarUsuario" id="btnSalvar"' + (st.salvandoUsuario ? ' disabled' : '') + '>' + (st.salvandoUsuario ? 'Criando…' : novo ? 'Incluir' : 'Salvar nome') + '</button>';
    if (!novo) h += '<button class="btn sec lin" data-a="usuarioAtivo" id="btnAtivo">' + (f.ativo ? 'Bloquear acesso' : 'Desbloquear acesso') + '</button>' +
      '<small style="color:var(--suave);font-size:12px">Bloquear tira o acesso na hora; os dados continuam guardados na pasta dela.</small>';
    return h;
  }

  // ------------------------------------------------------------ TABELAS FISCAIS
  function telaTabelas() {
    var html = '<main class="tela"><div class="titulo"><button class="icone" data-a="ir" data-t="mais" aria-label="Voltar">' + ic('voltar', 20) + '</button><h1>Tabelas fiscais</h1></div>' + avisosTopo();
    var sel = E.selicAtual(S.db), anuais = vivos('tabelas_fiscais').filter(function (t) { return t.tipo === 'irpf_anual'; }).sort(function (a, b) { return a.vigencia < b.vigencia ? 1 : -1; });   // Leva 10
    html += '<div class="acoes"><button class="btn peq" data-a="abrirIrpfTabela" id="btnVerificarIRPF2">Verificar tabela do IRPF na Receita</button>' + (S.meta.modo !== 'local' && S.configurado() ? '<button class="btn sec peq" data-a="selicAgora">Atualizar Selic</button>' : '') + '</div>';
    html += '<div class="lista" id="selicInfo">' + linha('Selic meta (Banco Central)', sel ? 'atualiza sozinha todo dia' + (sel.em ? ' · conferida ' + E.dataBR(String(sel.em).slice(0, 10)) : '') : 'chega quando a nuvem estiver ligada', sel ? E.pct(sel.valor) + '% a.a.' : '—') +
      linha('Moedas (dólar, euro…)', 'atualizam sozinhas a cada 6 horas', '<button class="link" data-a="ir" data-t="mais">ver</button>') + '</div>';
    if (anuais.length) html += '<div class="secao"><span class="lbl">IRPF · tabela anual (declaração)</span></div><div class="lista">' + anuais.map(function (t) { var d = E.json(t.dados, {}); return linha('Ano-calendário ' + String(t.vigencia).slice(0, 4), (d.faixas || []).length + ' faixas · dependente ' + brl(d.dependente) + ' · instrução ' + brl(d.instrucao) + ' · simplificado ' + brl(d.simplificado) + (t.obs ? ' · ' + esc(t.obs) : ''), ''); }).join('') + '</div>';
    Object.keys(E.NOMES_TABELAS).forEach(function (tipo) {
      var lista = vivos('tabelas_fiscais').filter(function (t) { return t.tipo === tipo; }).sort(function (a, b) { return a.vigencia < b.vigencia ? -1 : 1; });
      var vig = E.tabelaVigente(S.db.tabelas_fiscais, tipo, E.mesDe(hoje()));
      html += '<div class="secao"><span class="lbl">' + esc(E.NOMES_TABELAS[tipo]) + '</span><button class="btn sec peq" data-a="novaTabela" data-t="' + tipo + '">+ Nova vigência</button></div><div class="lista" data-tipo="' + tipo + '">' +
        lista.map(function (t) { return linha('A partir de ' + E.dataBR(t.vigencia), esc(resumoTabela(t)) + (t.obs ? ' · ' + esc(t.obs) : ''), vig && vig.id === t.id ? '<span class="badge verde">vigente</span>' : '', 'data-a="editTabela" data-id="' + esc(t.id) + '"'); }).join('') +
        (lista.length ? '' : '<div class="vazio" style="padding:8px">Sem tabela.</div>') + '</div>';
    });
    return html + '</main>';
  }
  function resumoTabela(t) {
    var d = E.json(t.dados, {});
    if (t.tipo === 'salarial') { var ks = Object.keys(d.refs || {}).sort(); return (d.nome || 'Tabela') + ' · ' + (ks.length ? ks[0] + ' ' + brl(d.refs[ks[0]]) + ' a ' + ks[ks.length - 1] + ' ' + brl(d.refs[ks[ks.length - 1]]) : 'sem valores'); }
    if (t.tipo === 'irpf') return (d.faixas || []).length + ' faixas · dependente ' + brl(d.dependente) + ' · simplificado ' + brl(d.simplificado);
    if (t.tipo === 'irpf_redutor') return 'zera até ' + brl(d.isento_ate) + ' · reduz até ' + brl(d.ate);
    if (d.modo === 'progressiva') return 'progressiva · ' + (d.faixas || []).length + ' faixas' + (E.num(d.teto) ? ' · teto ' + brl(d.teto) : '');
    return E.pct(d.aliquota) + '% sobre a base' + (E.num(d.teto) ? ' · teto ' + brl(d.teto) : '');
  }

  // ------------------------------------------------------------ CARTÕES (Leva 2)
  var STATUS_FAT = { aberta: 'aberta', fechada: 'fechada', paga: 'paga', vencida: 'venceu · não paga' };
  var BADGE_FAT = { aberta: '', fechada: 'ambar', paga: 'verde', vencida: '' };
  function cartoesCredito() { var hj = hoje(); return E.cartoesAtivos(S.db).filter(function (c) { return c.funcao !== 'debito' && !E.cartaoForaDeUso(c, hj); }); }   // Leva 8.3.2: cancelado/inativo não aparece para lançar   // Leva 3.4: débito não tem fatura
  function validadeTxt(ym) { return /^\d{4}-\d{2}$/.test(String(ym || '')) ? ym.slice(5, 7) + '/' + ym.slice(2, 4) : ''; }
  function validadeMes(t) {
    var m = /^\s*(\d{1,2})\s*\/?\s*(\d{2}|\d{4})\s*$/.exec(String(t || '')); if (!m) return '';
    var mes = Number(m[1]), ano = m[2].length === 2 ? 2000 + Number(m[2]) : Number(m[2]);
    return mes >= 1 && mes <= 12 && ano >= 2000 && ano <= 2099 ? ano + '-' + ('0' + mes).slice(-2) : '';
  }
  function situacaoCartao(c, hj) {   // Leva 3.3: etiquetas de bloqueio e validade
    var cancel = E.valida && E.valida(c.cancelado_em) ? c.cancelado_em <= hj : !!c.cancelado_em && c.cancelado_em <= hj, t = '';
    if (cancel) return ' <span class="badge verm etq-cancelado">cancelado</span>';   // Leva 8.3.2
    if (c.inativo === true || c.inativo === 'true') return ' <span class="badge etq-inativo">inativo</span>';
    if (c.bloqueado === true || c.bloqueado === 'true') t += ' <span class="badge ambar">bloqueado</span>';
    var vm = /^\d{4}-\d{2}$/.test(String(c.validade_mes || '')) ? c.validade_mes : '', ym = hj.slice(0, 7);
    if (vm) { var lim = new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)) + 1, 1)).toISOString().slice(0, 7); if (vm < ym) t += ' <span class="badge verm">venceu ' + validadeTxt(vm) + '</span>'; else if (vm <= lim) t += ' <span class="badge verm">vence ' + validadeTxt(vm) + '</span>'; }
    return t;
  }
  /* Leva 3.5: várias moedas */
  function moedasEmUso() {
    var m = {};
    vivos('contas').forEach(function (c) { E.saldosConta(c).forEach(function (x) { if (x.moeda !== 'BRL') m[x.moeda] = 1; }); });
    vivos('compras').forEach(function (k) { if (k.moeda && k.moeda !== 'BRL') m[k.moeda] = 1; });
    Object.keys(E.cotacoes(S.db)).forEach(function (k) { m[k] = 1; });
    return Object.keys(m).sort();
  }
  function selMoeda(attrs, atual, semBRL) {
    return '<select ' + attrs + '>' + Object.keys(E.MOEDAS).filter(function (k) { return !semBRL || k !== 'BRL'; }).map(function (k) { return '<option value="' + k + '"' + (k === atual ? ' selected' : '') + '>' + k + ' · ' + esc(E.MOEDAS[k].nome) + '</option>'; }).join('') + '</select>';
  }
  function atualizarCotacoes(silencioso) {
    var ms = moedasEmUso();
    if (!ms.length) { if (!silencioso) toast('Nenhuma moeda estrangeira em uso'); return Promise.resolve(); }
    S.meta.cotTentativa = Date.now();
    return S.cotacoes(ms).then(function (novas) {
      var atual = E.cotacoes(S.db); Object.keys(novas).forEach(function (k) { atual[k] = novas[k]; });
      S.meta.cotacoesEm = Date.now(); S.meta.cotErro = '';
      S.salvar('config', { id: 'cotacoes', valor: JSON.stringify(atual) });
      if (!silencioso) toast('Cotações atualizadas');
    }).catch(function (e) { S.meta.cotErro = e.message || 'Não atualizou as cotações'; if (!silencioso) toast(S.meta.cotErro); render(); });
  }
  /* Leva 3.6: sozinho — ao abrir o app e o Bancos, se a última atualização tem mais de 6 h (falhou? tenta de novo em 30 min).
     O servidor também atualiza a cada 6 h por conta própria (gatilho), mesmo com o app fechado. */
  function autoCotacoes() {
    if (S.meta.modo === 'local' || !S.configurado() || !S.auth.token() || !moedasEmUso().length) return;
    var ultima = 0; Object.values(E.cotacoes(S.db)).forEach(function (c) { if (c && c.fonte !== 'manual' && c.em) ultima = Math.max(ultima, new Date(c.em + 'T12:00:00').getTime()); });
    var ok = Math.max(S.meta.cotacoesEm || 0, ultima), tentou = S.meta.cotTentativa || 0;
    if (Date.now() - ok > 6 * 3600 * 1000 && Date.now() - tentou > 30 * 60 * 1000) atualizarCotacoes(true);
  }
  /* Leva 6.2: cor sugerida pelo nome e banco (a regra mais específica primeiro). */
  var REGRAS_COR = [
    [/platinum card|centurion|\bamex\b|american express/, '#8A9099'], [/horizon/, '#1D2B4F'], [/aadvantage/, '#0A66B3'], [/latam/, '#2A1887'],
    [/\bazul\b/, '#1673D1'], [/smiles/, '#E8590C'], [/ourocard.*infinite|infinite.*ourocard/, '#123F8C'], [/ourocard|banco do brasil|\bbb\b/, '#D4A600'],
    [/unique|santander/, '#D40000'], [/caixa/, '#005CA9'], [/mercado ?pago/, '#009EE3'], [/bradesco/, '#B5102C'], [/ita[uú]|personnalit/, '#EC7000'],
    [/nubank|\bnu\b/, '#820AD1'], [/\binter\b/, '#FF7A00'], [/\bc6\b/, '#2B2B2B'], [/\bxp\b/, '#1A1A1A'], [/btg/, '#0D2A5C'], [/porto/, '#0071CE'],
    [/sicredi/, '#3FA110'], [/sicoob/, '#00A091'], [/wise/, '#3A6E12'], [/picpay/, '#11C76F'], [/neon/, '#0BB4E8'], [/black|preto/, '#141414']
  ];
  function corSugerida(reg) {
    var t = (String(reg.nome || reg.apelido || '') + ' ' + String(reg.banco || '')).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    for (var i = 0; i < REGRAS_COR.length; i++) if (REGRAS_COR[i][0].test(t)) return REGRAS_COR[i][1];
    return '';
  }
  function propostaCores() {
    var l = [];
    vivos('cartoes').forEach(function (c) { var n = corSugerida(c); if (n && n.toLowerCase() !== String(c.cor || '').toLowerCase()) l.push({ tabela: 'cartoes', reg: c, nome: c.nome + (c.final ? ' ' + c.final : ''), nova: n }); });
    vivos('contas').forEach(function (c) { var n = corSugerida({ nome: c.apelido, banco: c.banco }); if (n && n.toLowerCase() !== String(c.cor || '').toLowerCase()) l.push({ tabela: 'contas', reg: c, nome: c.apelido || c.banco, nova: n }); });
    return l;
  }
  function folhaCores() {
    var l = propostaCores();
    if (!st.coresSel) { st.coresSel = {}; l.forEach(function (x) { st.coresSel[x.tabela + ':' + x.reg.id] = true; }); }
    var bola = function (cor) { return '<span style="width:30px;height:20px;border-radius:5px;flex:none;background:' + esc(cor || '#141414') + ';border:1px solid rgba(0,0,0,.08)"></span>'; };
    var h = cabFolha('Repaginar cores');
    if (!l.length) return h + '<div class="vazio">As cores já estão de acordo com os bancos e bandeiras.</div>';
    var grupo = function (tab, titulo) {
      var g = l.filter(function (x) { return x.tabela === tab; }); if (!g.length) return '';
      return '<span class="lbl">' + titulo + '</span><div class="lista" id="cores_' + tab + '">' + g.map(function (x) {
        var on = st.coresSel[x.tabela + ':' + x.reg.id];
        return '<button class="linha" data-a="coresMarcar" data-t="' + x.tabela + '" data-id="' + esc(x.reg.id) + '" style="opacity:' + (on ? 1 : .5) + '"><span style="display:flex;gap:8px;align-items:center;flex:none">' + bola(x.reg.cor) + '<span style="color:var(--suave)">→</span>' + bola(x.nova) + '</span><span class="meio"><span class="n">' + esc(x.nome) + '</span></span><span class="v">' + (on ? '✓' : '') + '</span></button>';
      }).join('') + '</div>';
    };
    var n = Object.keys(st.coresSel).filter(function (k) { return st.coresSel[k]; }).length;
    return h + '<span style="font-size:12.5px;color:var(--suave)">Cor do banco ou da bandeira de cada um. Toque para deixar de fora. As cores dos cartões vão também para o Minhas Milhas.</span>' +
      grupo('cartoes', 'Cartões') + grupo('contas', 'Contas') + '<button class="btn lin" data-a="coresAplicar" id="btnCoresAplicar"' + (n ? '' : ' disabled') + '>Aplicar ' + n + ' cor(es)</button>';
  }
  function corCartao(c) { return '<span class="cor-cartao" style="background:' + esc(c.cor || '#141414') + '"></span>'; }
  function avisoMilhas() {
    if (!S.ehPrincipal()) return '';   // Leva 7: usuários não têm a integração com o Milhas
    var m = S.meta.milhas;
    if (!m || m.ok || S.meta.modo === 'local') return m && m.ok ? '<div class="sync">' + 'Minhas Milhas: ' + m.enviados + ' cartão(ões) enviados ' + new Date(m.em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) + '</div>' : '';
    if (m.codigo === 'sem_milhas') return '<div class="sync">Integração com o Minhas Milhas ainda não configurada</div>';
    return '<button class="aviso vermelho" id="avisoMilhas" data-a="enviarMilhas"><span><b>Milhas não recebeu:</b> ' + esc(m.erro) + ' <u>Tentar de novo</u></span></button>';
  }
  function telaCartoes() {
    var hj = hoje(), cs = E.cartoesAtivos(S.db, E.mesDe(hj));
    setTimeout(autoCotacoes, 300);
    var aba = st.abaBancos || 'contas', nContas = vivos('contas').length;
    var html = '<main class="tela bancos">' + cabecalho('Bancos');
    html += '<div class="chips abas" id="abasBancos">' + [['contas', 'Contas' + (nContas ? ' (' + nContas + ')' : '')], ['cartoes', 'Cartões' + (cs.length ? ' (' + cs.length + ')' : '')], ['recorrentes', 'Recorrentes' + (vivos('recorrentes').length ? ' (' + vivos('recorrentes').length + ')' : '')], ['investimentos', 'Investimentos']].map(function (x) {
      return '<button class="chip ' + (aba === x[0] ? 'on' : '') + '" data-a="abaBancos" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '<button class="chip busca-chip" data-a="abrirBusca" aria-label="Buscar lançamentos">' + ic('lupa', 15) + ' Buscar</button></div>';
    if (aba === 'contas') return html + secaoContas(hj) + '</main>';
    if (aba === 'recorrentes') return html + secaoRecorrentes() + '</main>';
    if (aba === 'investimentos') return html + secaoInvestimentos() + '</main>';
    // Leva 4.4: cada cartão mostra a fatura que você precisa pagar (fechada e não paga) e, embaixo, a aberta
    var usado = 0, total = 0, aPagar = 0, abertas = 0, vistos = {}, prox = null, grupos = { pagar: [], aberta: [], zerado: [], bloq: [], deb: [], fora: [] };
    // Leva 8.3.2: cancelados e inativos sem nada a pagar vão para "Inativos e cancelados", no fim
    var foraL = vivos('cartoes').filter(function (c) { return E.cartaoForaDeUso(c, hj) && !E.itensCartao(S.db, c.id).some(function (i) { return i.fatura >= E.faturaDaData(c, hj); }); });
    var foraIds = {}; foraL.forEach(function (c) { foraIds[c.id] = 1; });
    foraL.sort(function (a, b) { return String(a.nome).localeCompare(String(b.nome), 'pt-BR'); }).forEach(function (c) {
      grupos.fora.push('<button class="cc fora" data-a="editCartao" data-id="' + esc(c.id) + '">' + corCartao(c) + '<span class="corpo"><span class="lin1"><span class="nome"><b>' + esc(c.nome) + '</b>' + situacaoCartao(c, hj) + '<small>' + esc([c.final ? '•••• ' + c.final : '', E.valida(c.cancelado_em) ? 'cancelado em ' + E.dataBR(c.cancelado_em) : 'guardado, sem uso'].filter(Boolean).join(' · ')) + '</small></span></span></span></button>');
    });
    cs = cs.filter(function (c) { return !foraIds[c.id]; });
    cs.forEach(function (c) {
      var bloq = c.bloqueado === true || c.bloqueado === 'true';
      var info = '<span class="nome"><b>' + esc(c.nome) + '</b>' + situacaoCartao(c, hj) + '<small>' + esc([c.final ? '•••• ' + c.final : '', { debito: 'débito', multiplo: 'múltiplo' }[c.funcao] || '', validadeTxt(c.validade_mes) ? 'val. ' + validadeTxt(c.validade_mes) : '', bloq ? 'aguardando desbloqueio' + (c.recebido_em ? ' desde ' + E.dataBR(c.recebido_em).slice(0, 5) : '') : ''].filter(Boolean).join(' · ')) + '</small></span>';
      if (c.funcao === 'debito') { grupos.deb.push('<button class="cc" data-a="editCartao" data-id="' + esc(c.id) + '">' + corCartao(c) + '<span class="corpo"><span class="lin1">' + info + '</span><span class="lin2">Débito: sai direto da conta, sem fatura</span></span></button>'); return; }
      var l = E.limiteCartao(S.db, c.id, hj), fa = E.fatura(S.db, c.id, l.aberta, hj), fp = E.fatura(S.db, c.id, E.mesAdd(l.aberta, -1), hj);
      var temPagar = fp.total > 0.004 && fp.status !== 'paga', f = temPagar ? fp : fa, dias = E.diasAte(hj, f.vencimento);
      if (!l.semLimite && !(l.compartilhado && vistos[l.chaveGrupo])) { usado += l.usado; total += l.total; if (l.compartilhado) vistos[l.chaveGrupo] = 1; }
      if (temPagar) { aPagar += fp.total; if (!prox || fp.vencimento < prox.f.vencimento) prox = { c: c, f: fp }; }
      abertas += fa.total;
      var chip = f.status === 'paga' ? '<span class="st verde">paga</span>' : f.status === 'vencida' ? '<span class="st vermelho">venceu · marque se pagou</span>' : f.status === 'fechada' ? '<span class="st ambar">' + (dias === 0 ? 'vence hoje' : dias === 1 ? 'vence amanhã' : 'vence em ' + dias + ' dias') + '</span>' : '<span class="st">fecha ' + E.dataBR(f.fechamento).slice(0, 5) + '</span>';
      var limHtml = l.semLimite ? '<span class="lin3"><span>Sem limite pré-definido</span></span>' : l.total ? '<span class="barra"><i class="' + (l.disponivel < 0 ? 'estouro' : '') + '" style="width:' + l.pct + '%"></i></span><span class="lin3"><span>' + (l.compartilhado ? 'Limite único · ' : '') + 'disponível <b class="num">' + brl(l.disponivel) + '</b> de ' + brl(l.total) + '</span>' + (l.futuras ? '<span>futuras ' + brl(l.futuras) + '</span>' : '') + '</span>' : '<span class="lin3"><span>Informe o limite para controlar o disponível</span></span>';
      var html1 = '<button class="cc' + (bloq ? ' bloq' : '') + '" data-a="verCartao" data-id="' + esc(c.id) + '" data-m="' + esc(f.mes) + '">' + corCartao(c) + '<span class="corpo">' +
        '<span class="lin1">' + info + '<span class="v num">' + brl(f.total) + '</span></span>' +
        '<span class="lin2"><span>Fatura ' + E.mesBR(f.mes) + ' · vence ' + E.dataBR(f.vencimento).slice(0, 5) + '</span>' + chip + '</span>' +
        (temPagar && fa.total > 0.004 ? '<span class="lin3"><span>Aberta (' + E.mesBR(fa.mes) + '): <b class="num">' + brl(fa.total) + '</b></span></span>' : '') + limHtml + '</span></button>';
      (bloq ? grupos.bloq : temPagar ? grupos.pagar : fa.total > 0.004 || l.usado > 0.004 ? grupos.aberta : grupos.zerado).push(html1);
    });
    if (cs.length) html += '<section class="total"><div><div class="k">A pagar (faturas fechadas)</div><div class="v num" id="totalAPagar">' + brl(aPagar) + '</div>' +
      (prox ? '<div class="k2">Próximo: <b>' + esc(prox.c.nome) + '</b> · ' + E.dataBR(prox.f.vencimento).slice(0, 5) + ' · ' + brl(prox.f.total) + '</div>' : '') + '</div>' +
      '<div class="mini tres"><div><small>Abertas</small><b class="num" id="totalAbertas">' + brl(abertas) + '</b></div><div><small>Limite usado</small><b class="num">' + brl(usado) + '</b></div><div><small>Disponível</small><b class="num">' + (total > 0 ? brl(total - usado) : '—') + '</b></div></div></section>';
    html += '<div class="acoes"><button class="btn sec peq" data-a="novoCartao">+ Cartão</button>' + (cs.length ? '<button class="btn sec peq" data-a="novaCompra">+ Compra</button>' : '') +
      (S.meta.modo !== 'local' && S.configurado() && S.ehPrincipal() ? '<button class="btn sec peq" data-a="trazerMilhas">Trazer do Minhas Milhas</button>' : '') +
      (cs.length ? '<button class="btn sec peq" data-a="abrirImportar">Importar fatura</button><button class="btn sec peq" data-a="abrirCores">Repaginar cores</button>' : '') + '</div>';
    html += avisoMilhas();
    if (!cs.length && !grupos.fora.length) html += '<div class="vazio">Nenhum cartão. Cadastre aqui ou traga os que já estão no Minhas Milhas.</div>';
    var sec = function (t, l0, cls) { return l0.length ? '<div class="secao' + (cls ? ' ' + cls : '') + '"><span class="lbl">' + t + ' · ' + l0.length + '</span></div><div class="grade-cc">' + l0.join('') + '</div>' : ''; };
    html += '<div id="listaCartoes" style="display:flex;flex-direction:column;gap:10px">' + sec('A pagar', grupos.pagar, 'c-neg') + sec('Com fatura aberta', grupos.aberta, 'c-azul') + sec('Sem valor', grupos.zerado) + sec('Débito', grupos.deb) + sec('Bloqueados', grupos.bloq) + sec('Inativos e cancelados', grupos.fora) + '</div>';
    return html + '</main>';
  }

  function secaoContas(hj) {
    var cs = vivos('contas').sort(function (a, b) { return String(a.apelido || a.banco).localeCompare(String(b.apelido || b.banco), 'pt-BR'); });
    var botao = '<div class="acoes"><button class="btn sec peq" data-a="novaConta">+ Conta</button>' + (vivos('contas').length ? '<label class="btn sec peq" id="btnImportarExtrato" style="cursor:pointer">' + (st.lendoExtrato ? (st.lendoIA ? 'A IA está lendo…' : 'Lendo o arquivo…') : 'Importar extrato') + '<input type="file" accept="' + ACEITA_ARQ + '" data-pdfext="1" hidden></label>' : '') + '</div>';
    if (!cs.length) return '<div class="vazio" style="padding:10px">Cadastre suas contas correntes e digitais (inclusive multimoeda, como a Wise).</div>' + botao;
    var tot = E.totalContas(S.db), multi = Object.keys(tot.porMoeda).some(function (m) { return m !== 'BRL'; });
    var limTot = 0, limDisp = 0; cs.forEach(function (c) { var s = E.situacaoConta(S.db, c, hj); if (s.limite) { limTot += s.limite; limDisp += s.disponivel; } });
    var html = '<div id="totalContas" style="display:flex;flex-direction:column;gap:8px"><section class="total"><div><div class="k">Total nas contas' + (multi ? ' (em reais)' : '') + '</div><div class="v num">' + (multi ? '≈ ' : '') + brl(tot.reais) + '</div></div>' +
      (multi ? '<div class="pormoeda" id="porMoeda">' + Object.keys(tot.porMoeda).sort(function (a, b) { return a === 'BRL' ? -1 : b === 'BRL' ? 1 : a < b ? -1 : 1; }).map(function (m) {
        var v = tot.porMoeda[m], r = m === 'BRL' ? null : E.emReais(S.db, v, m);
        return '<div><small>' + esc(E.MOEDAS[m] ? E.MOEDAS[m].nome || m : m) + '</small><b class="num">' + esc(E.fmtMoeda(v, m)) + '</b>' + (m !== 'BRL' ? '<span>' + (r != null ? '≈ ' + brl(r) : 'sem cotação') + '</span>' : '') + '</div>';
      }).join('') + '</div>' : '') +
      (limTot ? '<div class="mini"><div><small>Limite especial</small><b class="num">' + brl(limTot) + '</b></div><div><small>Disponível</small><b class="num">' + brl(limDisp) + '</b></div></div>' : '') + '</section>' +
      (tot.semCotacao.length ? '<button class="aviso" data-a="ir" data-t="mais" style="width:100%;text-align:left">Sem cotação: ' + tot.semCotacao.join(', ') + ' — informe em Mais › Cotações</button>' : '') + '</div>';
    var correntes = cs.filter(function (c) { return c.tipo !== 'virtual'; }), digitais = cs.filter(function (c) { return c.tipo === 'virtual'; });
    var item = function (c) {   // Leva 5.2: cartão da conta redesenhado (grade, saldo em destaque, limite em barra, cartões em chips)
      var s = E.situacaoConta(S.db, c, hj), mp = s.moedas[0].moeda, nome = c.apelido || c.banco || 'Conta', cor = c.cor || '#2D5A84';
      var ini = String(nome).replace(/[^A-Za-zÀ-ú ]/g, '').split(/\s+/).filter(function (w) { return w.length > 1 && !/^(do|da|de|dos|das)$/i.test(w); }).slice(0, 2).map(function (w) { return w[0].toUpperCase(); }).join('') || '•';
      var det = [c.apelido ? c.banco : '', c.agencia ? 'ag. ' + c.agencia : '', c.numero ? 'c/c ' + c.numero : ''].filter(Boolean).join(' · ');
      var h = '<button class="conta-card' + (s.saldo < 0 ? ' neg' : '') + '" data-a="editConta" data-id="' + esc(c.id) + '" style="--cor:' + esc(cor) + '">';
      h += '<span class="cc-topo"><span class="cc-av">' + esc(ini) + '</span><span class="cc-nome"><b>' + esc(nome) + '</b><small>' + esc(det || (c.tipo === 'virtual' ? 'conta digital' : 'conta corrente')) + '</small></span>' +
        '<span class="cc-saldo"><small>' + (c.saldo_em ? 'saldo em ' + E.dataBR(c.saldo_em).slice(0, 5) : 'saldo') + '</small><b class="num">' + E.fmtMoeda(s.saldo, mp) + '</b></span></span>';
      var extras = s.moedas.filter(function (x) { return x.moeda !== mp; });
      if (extras.length || mp !== 'BRL') h += '<span class="cc-moedas">' + s.moedas.map(function (x) { var r = x.moeda === 'BRL' ? null : E.emReais(S.db, x.valor, x.moeda); return '<span class="cc-moeda"><i>' + esc(x.moeda) + '</i><b class="num">' + esc(E.fmtMoeda(x.valor, x.moeda)) + '</b>' + (x.moeda !== 'BRL' ? '<small>' + (r != null ? '≈ ' + brl(r) : 'sem cotação') + '</small>' : '') + '</span>'; }).join('') + '</span>';
      if (s.limite) h += '<span class="cc-lim"><span class="cc-lim-l"><span>Limite especial <b class="num">' + brl(s.limite) + '</b>' + (E.num(c.juros_am) ? ' · ' + E.pct(c.juros_am) + '% a.m.' : '') + '</span><span>disponível <b class="num">' + brl(s.disponivel) + '</b></span></span>' +
        '<span class="cc-barra"><i class="' + (s.usado > s.limite ? 'estouro' : s.usado > 0 ? 'uso' : '') + '" style="width:' + Math.max(s.usado > 0 ? 3 : 0, s.pctUso) + '%"></i></span></span>';
      if (s.custo) h += '<span class="cc-alerta"><b>No vermelho</b> · ' + brl(s.custo.total) + ' de juros + IOF até ' + E.dataBR(s.proximaCobranca).slice(0, 5) + (s.custo.diasSemJuros ? ' · ' + s.custo.diasSemJuros + ' dias sem juros' : '') + '</span>';
      if (s.cartoes.length || s.emprestimos.length) h += '<span class="cc-rodape">' + s.cartoes.map(function (k) { return '<span class="cc-chip"><i style="background:' + esc(k.cor || '#141414') + '"></i>' + esc(k.nome) + (k.final ? ' <small>' + esc(k.final) + '</small>' : '') + '</span>'; }).join('') +
        (s.emprestimos.length ? '<span class="cc-chip areia">' + s.emprestimos.length + ' empréstimo' + (s.emprestimos.length > 1 ? 's' : '') + '</span>' : '') + '</span>';
      return h + '</button>';
    };
    html += '<div id="listaContas" style="display:flex;flex-direction:column;gap:10px">' +
      (correntes.length ? (digitais.length ? '<div class="secao c-azul"><span class="lbl">Contas correntes</span></div>' : '') + '<div class="grade-contas">' + correntes.map(item).join('') + '</div>' : '') +
      (digitais.length ? '<div class="secao"><span class="lbl">Digitais e multimoeda</span></div><div class="grade-contas">' + digitais.map(item).join('') + '</div>' : '') + '</div>';
    return html + botao;
  }
  function folhaConta() {
    var f = st.f, h = cabFolha(f.id ? 'Editar conta' : 'Nova conta');
    h += '<div class="lado">' + campo('Banco', inTxt('banco', 'Ex.: Bradesco')) + campo('Apelido', inTxt('apelido', 'Ex.: Conta salário')) + '</div>';
    h += campo('Tipo', seg('tipo', f.tipo === 'virtual' ? 'virtual' : 'corrente', [['corrente', 'Conta corrente'], ['virtual', 'Digital / multimoeda']]));
    var virt = f.tipo === 'virtual', moeda = f.moeda || 'BRL';
    h += '<div class="lado">' + campo('Agência', inTxt('agencia', '', 'inputmode="numeric"')) + campo('Conta', inTxt('numero', '')) + '</div>';
    if (virt) h += campo('Moeda principal', selMoeda('id="f_moeda" data-f="moeda"', moeda));
    h += campo('Saldo atual' + (moeda !== 'BRL' ? ' (' + moeda + ')' : ''), seg('negativo', f.negativo ? 'sim' : 'nao', [['nao', 'Positivo'], ['sim', 'Negativo (no vermelho)']]));
    h += '<div class="lado">' + campo('Valor do saldo', '<input class="din' + (f.negativo ? ' negativo' : '') + '" id="f_saldo_txt" data-f="saldo_txt" data-din="1" data-sinal="1" inputmode="decimal" autocomplete="off" placeholder="0,00" value="' + esc((f.negativo && f.saldo_txt ? '-' : '') + (f.saldo_txt || '')) + '">') + campo('Saldo em', inData('saldo_em')) + '</div>';
    if (virt) {
      h += '<span class="lbl">Saldos em outras moedas</span><div class="faixas" id="saldosMoedas">' + (f.saldos || []).map(function (x, i) {
        return '<div class="f dois" style="grid-template-columns:1.3fr 1fr 32px">' + selMoeda('data-sm="' + i + ':moeda" style="height:38px;border-radius:10px;border:1px solid var(--linha2);padding:0 6px;font-size:13px;min-width:0"', x.moeda, true) +
          '<input data-sm="' + i + ':valor" value="' + esc(x.valor_txt || '') + '" inputmode="decimal" placeholder="0,00"><button type="button" class="x" data-a="tirarSaldoMoeda" data-i="' + i + '" aria-label="Tirar moeda">×</button></div>';
      }).join('') + '</div><button type="button" class="btn sec peq" data-a="addSaldoMoeda" style="align-self:flex-start">+ Moeda</button>';
    }
    if (!virt && moeda === 'BRL') {
      h += '<div class="lado">' + campo('Limite especial', inDin('limite_txt')) + campo('Juros % a.m.', inTxt('juros_txt', 'Ex.: 7,9', 'inputmode="decimal"')) + '</div>';
      h += '<div class="lado">' + campo('Dia da cobrança', inTxt('dia_cobranca', 'Ex.: 5', 'inputmode="numeric"')) + campo('Dias sem juros', inTxt('dias_sem_juros', '0', 'inputmode="numeric"')) + '</div>';
      h += '<div class="lado">' + campo('IOF % ao dia', inTxt('iof_dia_txt', '0,0082', 'inputmode="decimal"')) + campo('IOF adicional %', inTxt('iof_ad_txt', '0,38', 'inputmode="decimal"')) + '</div>';
      if (f.negativo) h += campo('No vermelho desde (opcional)', inData('negativo_desde'));
    }
    h += campo('Cor', '<div class="cores">' + CORES.map(function (c) { return '<button type="button" class="cor ' + ((f.cor || CORES[3]) === c ? 'on' : '') + '" style="background:' + c + '" data-a="set" data-f="cor" data-v="' + c + '" aria-label="Cor ' + c + '"></button>'; }).join('') + '</div>');
    if (!virt && moeda === 'BRL') h += '<span class="lbl">Simular uso do limite</span><div class="lado">' + campo('Valor', inDin('sim_valor')) + campo('Por quantos dias', inTxt('sim_dias', '30', 'inputmode="numeric"')) + '</div>';
    h += '<div class="calc" id="prev">' + prevConta() + '</div>';
    h += '<button class="btn lin" data-a="salvarConta" id="btnSalvar">Salvar</button>' + botaoExcluir('contas');
    return h;
  }
  function regConta() {
    var f = st.f, sal = Math.abs(E.lerBRL(f.saldo_txt)), n = function (k) { var v = numBR(f[k]); return v === '' ? '' : v; };
    return { id: f.id, banco: String(f.banco || '').trim(), apelido: String(f.apelido || '').trim(), agencia: String(f.agencia || '').trim(), numero: String(f.numero || '').trim(),
      cor: f.cor || CORES[3], saldo: f.negativo ? -sal : sal, saldo_em: f.saldo_em || '', negativo_desde: f.negativo ? (f.negativo_desde || '') : '',
      tipo: f.tipo === 'virtual' ? 'virtual' : 'corrente', moeda: f.tipo === 'virtual' && E.moedaOk(f.moeda) ? f.moeda : 'BRL',
      saldos_moedas: f.tipo === 'virtual' ? JSON.stringify((f.saldos || []).filter(function (x) { return E.moedaOk(x.moeda) && String(x.valor_txt || '').trim() !== ''; }).map(function (x) { return { moeda: x.moeda, valor: E.num(numBR(x.valor_txt)) }; })) : '[]',
      limite_especial: E.lerBRL(f.limite_txt), juros_am: n('juros_txt'), dia_cobranca: n('dia_cobranca'), dias_sem_juros: n('dias_sem_juros'),
      iof_dia: n('iof_dia_txt') === '' ? E.IOF_PADRAO.iof_dia : n('iof_dia_txt'), iof_adicional: n('iof_ad_txt') === '' ? E.IOF_PADRAO.iof_adicional : n('iof_ad_txt'), obs: f.obs || '' };
  }
  function prevConta() {
    var c = regConta(), v = E.lerBRL(st.f.sim_valor), d = E.num(numBR(st.f.sim_dias) || 30), t = '';
    if (c.tipo === 'virtual') {
      var ss = E.saldosConta(c), tr = 0, falta = [];
      ss.forEach(function (x) { var r = E.emReais(S.db, x.valor, x.moeda); if (r == null) falta.push(x.moeda); else tr += r; });
      return 'Saldos: ' + ss.map(function (x) { return '<b class="num">' + esc(E.fmtMoeda(x.valor, x.moeda)) + '</b>'; }).join(' · ') + '<br>Total ≈ <b class="num">' + brl(tr) + '</b>' + (falta.length ? ' (sem cotação: ' + falta.join(', ') + ')' : '');
    }
    if (v > 0) { var k = E.custoChequeEspecial(c, v, d); t = 'Usar <b class="num">' + brl(v) + '</b> por ' + d + ' dias: juros <b class="num">' + brl(k.juros) + '</b>' + (k.diasSemJuros ? ' (' + k.diasSemJuros + ' dias sem juros)' : '') + ' + IOF <b class="num">' + brl(k.iof) + '</b> = <b class="num">' + brl(k.total) + '</b> (' + E.pct(k.pct) + '%)'; }
    else t = 'Informe um valor para simular quanto custa usar o limite.';
    var s = E.situacaoConta(S.db, c, hoje());
    if (s.custo) t += '<br>Saldo negativo hoje: <b class="num">' + brl(s.custo.total) + '</b> de juros + IOF até a cobrança de ' + E.dataBR(s.proximaCobranca) + '.';
    return t;
  }
  function telaCartao() {
    var c = porId('cartoes', st.param);
    if (!c || !E.vivo(c)) { st.tela = 'cartoes'; return telaCartoes(); }
    var hj = hoje(), l = E.limiteCartao(S.db, c.id, hj);
    if (!st.fatMes) st.fatMes = l.aberta;
    var f = E.fatura(S.db, c.id, st.fatMes, hj);
    var html = '<main class="tela"><div class="titulo"><button class="icone" data-a="ir" data-t="cartoes" aria-label="Voltar">' + ic('voltar', 18) + '</button>' + corCartao(c) + '<h1>' + esc(c.nome) + '</h1>' + situacaoCartao(c, hoje()) + '<button class="icone" data-a="editCartao" data-id="' + esc(c.id) + '" aria-label="Editar cartão">' + ic('editar', 18) + '</button></div>' + avisosTopo();
    html += '<div class="mesnav"><button data-a="fatMes" data-d="-1" aria-label="Fatura anterior">' + ic('ant', 18) + '</button><b id="fatMes">Fatura ' + esc(E.mesBR(f.mes, true)) + '</b>' + (f.mes !== l.aberta ? '<button class="hoje" data-a="fatAberta">aberta</button>' : '') + '<button data-a="fatMes" data-d="1" aria-label="Próxima fatura">' + ic('seta', 18) + '</button></div>';
    html += '<section class="total"><div><div class="k">Fecha ' + E.dataBR(f.fechamento) + ' · vence ' + E.dataBR(f.vencimento) + ' <span class="badge ' + BADGE_FAT[f.status] + '" id="statusFatura">' + STATUS_FAT[f.status] + '</span></div><div class="v num" id="totalFatura">' + brl(f.total) + '</div></div>' +
      (l.total ? '<div class="mini"><div><small>Disponível</small><b class="num">' + brl(l.disponivel) + '</b></div><div><small>Parcelas futuras prendem</small><b class="num">' + brl(l.futuras) + '</b></div></div>' : '') + '</section>';
    html += '<div class="acoes"><button class="btn sec peq" data-a="novaCompra" data-c="' + esc(c.id) + '">+ Compra</button>' +
      '<label class="btn sec peq" id="btnImportarPdf" style="cursor:pointer">' + (st.lendoPdf ? (st.lendoIA ? 'A IA está lendo…' : 'Lendo o arquivo…') : 'Importar fatura') + '<input type="file" accept="' + ACEITA_ARQ + '" data-pdf="' + esc(c.id) + '" hidden></label>' +
      (f.total > 0 && f.status !== 'aberta' ? '<button class="btn sec peq" data-a="pagarFatura" id="btnPagar">' + (f.status === 'paga' ? 'Desmarcar paga' : 'Marcar como paga') + '</button>' : '') + '</div>';
    var pt = E.pontosFatura(S.db, c.id, f.mes, hj);
    if (pt.pts > 0) html += '<div class="cinza pontos" id="pontosFatura"><div><span class="lbl">Pontos estimados</span><b class="num">' + (pt.estimados != null ? pt.estimados.toLocaleString('pt-BR') : '—') + '</b><small>' +
      (pt.cotacao ? brl(pt.base) + ' ÷ US$ ' + fmtNum(pt.cotacao) + ' × ' + fmtNum(pt.pts) + ' pts' : 'Falta a cotação do dólar (Mais › Cotações)') + '</small></div>' +
      '<label><span class="lbl">Creditados</span><input data-pontos="' + esc(f.mes) + '" inputmode="numeric" placeholder="conferir" value="' + (pt.creditados != null ? pt.creditados : '') + '"></label>' +
      (pt.diferenca != null ? '<span class="etq ' + (Math.abs(pt.diferenca) <= Math.max(5, pt.estimados * 0.01) ? 'verde">Confere' : 'areia">' + (pt.diferenca > 0 ? '+' : '') + pt.diferenca.toLocaleString('pt-BR')) + '</span>' : '') + '</div>';
    // Leva 4.4: filtros da fatura — de quem é e categoria
    var fq = st.fatQuem || '', fc = st.fatCat || '', pesF = {};
    f.itens.forEach(function (i) { E.partesPessoas(i.compra || {}).forEach(function (p) { pesF[p.pessoa_id] = 1; }); });
    var itensF = f.itens.filter(function (i) {
      var k = i.compra || {}, pp = E.partesPessoas(k);
      if (fq === 'minha' && pp.length && Math.abs(pp.reduce(function (s0, p) { return s0 + Math.abs(E.num(p.valor)); }, 0) - Math.abs(E.num(k.valor))) < 0.01) return false;
      if (fq === 'outras' && !pp.length) return false;
      if (fq && fq !== 'minha' && fq !== 'outras' && !pp.some(function (p) { return p.pessoa_id === fq; })) return false;
      if (fc) { var rt = E.rateioDe(k), cs = rt ? rt.map(function (p) { return p.categoria_id; }) : [k.categoria_id || '']; if (!cs.some(function (x) { return fc === '__sem' ? !x : (x === fc || E.raizCategoria(S.db, x) === fc); })) return false; }
      return true;
    });
    if (f.itens.length > 3) {
      html += '<div class="filtros" id="filtrosFatura"><div class="chips">' + [['', 'Todos'], ['minha', 'Só meus'], ['outras', 'De outras pessoas']].concat(Object.keys(pesF).map(function (id) { return [id, (porId('pessoas', id) || {}).nome || '?']; })).map(function (o) {
        return '<button class="chip ' + (fq === o[0] ? 'on' : '') + '" data-a="fatQuem" data-v="' + esc(o[0]) + '">' + esc(o[1]) + '</button>'; }).join('') + '</div>' +
        '<select data-fatcat="1" aria-label="Filtrar por categoria">' + opcoesCat(fc, 'Todas as categorias').replace('<option value="">Todas as categorias</option>', '<option value="">Todas as categorias</option><option value="__sem"' + (fc === '__sem' ? ' selected' : '') + '>Sem categoria</option>') + '</select></div>';
      if (fq || fc) html += '<div class="aviso" id="subtotalFatura"><span>' + itensF.length + ' de ' + f.itens.length + ' lançamentos · <b>' + brl(itensF.reduce(function (s0, i) { return s0 + i.valor; }, 0)) + '</b></span></div>';
    }
    html += '<div class="lista" id="itensFatura">' + (itensF.length ? itensF.map(function (i) {
      if (i.prevista) return linha('<span class="sub-ind">🔁</span>' + esc(i.descricao), E.dataBR(i.data) + ' · recorrente · <span class="etq areia">prevista</span>' + (i.recorrente.categoria_id ? '</span><span class="etiquetas">' + etqCat(i.recorrente.categoria_id) : ''), brl(i.valor), 'data-a="verRecorrente" data-id="' + esc(i.id) + '"').replace('class="linha', 'class="linha prevista');   // Leva 8.3.1
      var k = i.compra || {}, sub = E.dataBR(i.data) + (k.moeda ? ' · ' + E.fmtMoeda(k.valor_moeda, k.moeda) : '') + (i.total > 1 ? ' · ' + i.n + '/' + i.total : '') + (i.tipo === 'emprestimo' ? ' · empréstimo' : '') + (k.final && k.final !== c.final ? ' · final ' + esc(k.final) : '');
      var rk = E.rateioDe(k), tags = (rk ? rk.map(function (p) { return etqCat(p.categoria_id); }).join('') : etqCat(k.categoria_id)) + E.partesPessoas(k).map(function (p) { return etqPessoa(p.pessoa_id); }).join('') + (k.ir_tipo ? '<span class="etq verde">IR</span>' : '');
      if (k.obs) sub = '<i>' + esc(k.obs) + '</i> · ' + sub;
      if (k.fantasia) sub = esc(i.descricao) + ' · ' + sub;
      return linha(esc(k.fantasia || i.descricao || 'Compra'), sub + (tags ? '</span><span class="etiquetas">' + tags : ''), brl(i.valor), 'data-a="' + (i.tipo === 'compra' ? 'editCompra' : 'editEmprestimo') + '" data-id="' + esc(i.id) + '"', i.valor < 0 ? 'pos' : '');
    }).join('') : '<div class="vazio">' + (f.itens.length ? 'Nada com esse filtro.' : 'Nada nesta fatura.') + '</div>') + '</div>';
    return html + '</main>';
  }

  // ------------------------------------------------------------ LEVA 4: importar fatura, categorias, o que me devem
  var PDFJS_ = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
  function carregarPdfJs() {
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    return new Promise(function (ok, erro) {
      var s = document.createElement('script'); s.src = PDFJS_ + 'pdf.min.js';
      s.onload = function () { window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_ + 'pdf.worker.min.js'; ok(window.pdfjsLib); };
      s.onerror = function () { erro(new Error('Não consegui carregar o leitor de PDF (precisa de internet na primeira vez).')); };
      document.head.appendChild(s);
    });
  }
  /** Lê o PDF no próprio aparelho e devolve as páginas com o texto e as posições. */
  function paginasPdf(buf) {
    return carregarPdfJs().then(function (lib) { return lib.getDocument({ data: new Uint8Array(buf) }).promise; }).then(function (doc) {
      var ps = [];
      for (var p = 1; p <= doc.numPages; p++) ps.push(doc.getPage(p).then(function (pg) {
        var vp = pg.getViewport({ scale: 1 });
        return pg.getTextContent().then(function (tc) { return { itens: tc.items.map(function (it) { return { x: it.transform[4], y: vp.height - it.transform[5], w: it.width, s: it.str }; }) }; });
      }));
      return Promise.all(ps);
    });
  }
  function htmlLimBanco() {
    var f = st.f, divide = f.limite_compartilhado === true || f.limite_compartilhado === 'true' || ((f.limite_compartilhado === '' || f.limite_compartilhado == null) && E.bancoDivideLimite(f.banco));
    return campo('Limite do banco', seg('limite_compartilhado', divide ? 'sim' : 'nao', [['nao', 'Só deste cartão'], ['sim', 'Divide com os outros cartões do banco']]), E.bancoDivideLimite(f.banco) ? 'No Banco do Brasil o limite é único para todos os cartões' : '');
  }
  /* Leva 4.1: dividir uma compra em categorias (ex.: presentes + vestuário) */
  function listaRat(ctx) { return ctx === 'f' ? st.f.rateio : (st.imp.esc[+ctx] || {}).rateio; }
  function htmlRateio(ctx, base) {
    var l = listaRat(ctx);
    if (!l) return '<button type="button" class="btn sec peq" data-a="rtLigar" data-c="' + ctx + '" style="align-self:flex-start">Dividir em categorias</button>';
    var soma = l.reduce(function (s0, p) { return s0 + (E.lerBRL(p.valor_txt) || 0); }, 0), falta = E.r2(base - soma);
    var compacto = ctx !== 'f';   // na importação o título e o "não dividir" ficam no cabeçalho do bloco
    return '<div class="rateio' + (compacto ? ' compacto' : '') + '" id="rateio-' + ctx + '">' + (compacto ? '' : '<span class="lbl">Dividir em categorias</span>') + l.map(function (p, j) {
      var ult = j === l.length - 1;
      return '<div class="lado rt"><select data-rtcat="' + ctx + ':' + j + '">' + opcoesCat(p.categoria_id, 'Categoria…') + '</select>' +
        '<span class="rtv"><input class="din' + (ult ? ' rt-auto' : '') + '" data-rtval="' + ctx + ':' + j + '" data-din="1" inputmode="numeric" autocomplete="off" placeholder="' + (ult ? 'a diferença' : '0,00') + '" value="' + esc(p.valor_txt || '') + '"' + (ult ? ' title="Preenchido sozinho com a diferença"' : '') + '><button type="button" class="x" data-a="rtTirar" data-c="' + ctx + '" data-j="' + j + '" aria-label="Tirar">×</button></span></div>';
    }).join('') + '<div class="acoes"><button type="button" class="btn sec peq" data-a="rtAdd" data-c="' + ctx + '">+ Categoria</button>' + (compacto ? '' : '<button type="button" class="btn sec peq" data-a="rtDesligar" data-c="' + ctx + '">Não dividir</button>') + '</div>' +
      '<small class="rtfalta" id="rtfalta-' + ctx + '" style="color:' + (Math.abs(falta) < 0.01 ? 'var(--pos)' : 'var(--suave)') + '">' + (Math.abs(falta) < 0.01 ? '✓ Confere com ' + brl(base) : falta > 0 ? 'Falta dividir ' + brl(falta) : 'Passou ' + brl(-falta) + ' do total') + '</small>' + (l.length > 1 ? '<small style="font-size:11.5px;color:var(--suave)">A última categoria recebe a diferença sozinha.</small>' : '') + '</div>';
  }
  function baseRat(ctx) { return ctx === 'f' ? Math.abs(E.lerBRL(st.f.valor_txt) || 0) : Math.abs(st.imp.leitura.itens[+ctx].valor); }
  /* Leva 10.1: compra dividida + IR → escolher qual parte vai para o IR (padrão: a primeira, o "principal") */
  function irCatDe(ctx) { var o = ctx === 'f' ? st.f : st.imp.esc[+ctx]; return o.ir_cat || ((listaRat(ctx) || [])[0] || {}).categoria_id || ''; }
  function htmlIrParte(ctx) {
    var l = listaRat(ctx), o = ctx === 'f' ? st.f : st.imp.esc[+ctx];
    if (!l || l.length < 2 || !o.ir_tipo) return '<span id="irParte-' + ctx + '"></span>';
    var sel = o.ir_cat === 'tudo' ? 'tudo' : irCatDe(ctx), base = baseRat(ctx);
    var ops = l.filter(function (p) { return p.categoria_id; }).map(function (p) { var c = catPorId(p.categoria_id); return [p.categoria_id, 'Só ' + (c ? c.nome : '?') + (E.lerBRL(p.valor_txt) ? ' · ' + brl(E.lerBRL(p.valor_txt)) : '')]; }).concat([['tudo', 'A linha toda · ' + brl(base)]]);
    return '<div class="campo" id="irParte-' + ctx + '"><span class="lbl">Valor que vai para o IR</span><div class="chips">' + ops.map(function (x) { return '<button type="button" class="chip ' + (sel === x[0] ? 'on' : '') + '" data-a="irParte" data-c="' + ctx + '" data-v="' + esc(x[0]) + '">' + esc(x[1]) + '</button>'; }).join('') + '</div></div>';
  }
  function partesRat(l) { return (l || []).map(function (p) { return { categoria_id: p.categoria_id, valor: E.lerBRL(p.valor_txt) }; }); }
  /** Leva 4.2: anuidades que já estavam em "Tarifas e juros" passam para "Anuidades de cartão" (uma vez). */
  function migrarAnuidades() {
    var n = 0, m = 0;
    // saldo não pago da fatura anterior não tem categoria (não é gasto novo)
    vivos('compras').forEach(function (k) { if (k.categoria_id && (k.tipo === 'saldo' || /^saldo n[aã]o pago da fatura anterior/i.test(String(k.descricao || '')))) { S.salvar('compras', { id: k.id, categoria_id: '', tipo: 'saldo' }); m++; } });
    if (!S.meta.migAnuidade && catPorId('cat-anuidades')) {
      vivos('compras').forEach(function (k) { if (k.categoria_id === 'cat-tarifas' && (k.tipo === 'anuidade' || /\bANUIDADE/i.test(String(k.descricao || '')))) { S.salvar('compras', { id: k.id, categoria_id: 'cat-anuidades' }); n++; } });
      S.meta.migAnuidade = Date.now();
    }
    if (n || m) toast([n ? n + ' anuidade(s) em "Anuidades de cartão"' : '', m ? 'saldo anterior sem categoria' : ''].filter(Boolean).join(' · '));
  }
  function opcoesCat(sel, vazio) {
    return '<option value="">' + (vazio || 'Sem categoria') + '</option>' + catsL().map(function (c) { return '<option value="' + esc(c.id) + '"' + (c.id === sel ? ' selected' : '') + '>' + (c.sub ? '\u00a0\u00a0\u00a0› ' : '') + esc(c.nome) + '</option>'; }).join('');
  }
  function parteMinhaImp(i) {
    var it = st.imp.leitura.itens[i], e = st.imp.esc[i], v = Math.abs(it.valor), out = e.pessoa_id ? v * (E.num(e.pessoa_pct) || 0) / 100 : 0;
    (e.extras || []).forEach(function (x) { if (x.pessoa_id) out += E.lerBRL(x.valor_txt) || 0; });
    return E.r2(Math.max(0, v - out));
  }
  function catsL() { return E.categorias(S.db); }
  function catPorId(id) { return catsL().find(function (c) { return c.id === id; }); }
  function pessoasL() { return vivos('pessoas').sort(function (a, b) { return String(a.nome).localeCompare(String(b.nome), 'pt-BR'); }); }
  function etqCat(id) { var c = catPorId(id); return c ? '<span class="etq" style="background:' + c.cor + '1f;color:' + c.cor + '">' + esc(c.nome) + '</span>' : ''; }
  function etqPessoa(id) { var p = porId('pessoas', id); return p ? '<span class="etq lilas">' + esc(p.nome) + '</span>' : ''; }
  /** Em modo só-no-aparelho as categorias padrão ainda não estão gravadas: grava antes da primeira edição. */
  function garantirCategorias() { if (!vivos('categorias').length) E.CATEGORIAS_PADRAO.forEach(function (c) { S.salvar('categorias', c); }); }
  function aprender(desc, categoriaId) {
    var loja = E.chaveLoja(desc); if (!loja || !categoriaId) return;
    var r = vivos('regras').find(function (x) { return x.loja === loja; });
    if (r && r.categoria_id === categoriaId) return;
    S.salvar('regras', { id: r ? r.id : S.novoId('rg'), loja: loja, categoria_id: categoriaId, pessoa_id: r ? r.pessoa_id || '' : '' });
  }

  function importarPdf(cartaoId, arq, compartilhado) {
    if (!ehPdf(arq)) { lerComIA(arq, 'fatura', cartaoId, compartilhado); return; }
    st.lendoPdf = true; render();
    arq.arrayBuffer().then(paginasPdf).then(function (pgs) {
      var l = MFImportar.ler(pgs);
      if (l.erro) { st.lendoPdf = false; lerComIA(arq, 'fatura', cartaoId, compartilhado, l.erro); return; }
      abrirFatura(cartaoId, l, arq.name, compartilhado);
    }).catch(function (e) { st.lendoPdf = false; toast(e.message || 'Não consegui ler este PDF'); render(); });
  }
  function abrirFatura(cartaoId, l, nomeArq, compartilhado) {
    {
      var cs = cartoesCredito(), alvo = cs.find(function (c) { return c.final && l.finais.indexOf(String(c.final)) >= 0; });
      var cid = alvo ? alvo.id : cartaoId;
      var esc0 = l.itens.map(function (it) { var s = E.sugerir(S.db, it.descricao, it.tipo); return { fantasia: s.fantasia || '', categoria_id: s.categoria_id, pessoa_id: s.pessoa_id, pessoa_pct: 100, sug: s.categoria_id, ignorar: false, ir_tipo: s.ir_tipo || '', ir_prestador: s.ir_prestador || '', ir_doc: s.ir_doc || '', ir_beneficiario: s.ir_tipo ? 'Eu' : '' }; });
      l.itens.forEach(function (it, ix) {   // Leva 5.2: assinatura em rodízio → vai para quem é a vez; se já foi lançada à mão no mês, não duplica
        var rz = E.rodizioDaCompra(S.db, it.descricao, it.data); if (!rz || it.tipo !== 'compra') return;
        var e = esc0[ix]; e.categoria_id = rz.rodizio.categoria_id || e.categoria_id; e.sug = e.categoria_id; e.fantasia = e.fantasia || rz.rodizio.nome;
        if (rz.quem && rz.quem !== 'eu') { e.pessoa_id = rz.quem; e.pessoa_pct = 100; }
        var ja = E.rodizioLancado(S.db, rz.rodizio, E.mesDe(it.data));
        if (ja && ja.rodizio_id && !ja.chave) { e.ignorar = true; e.obs = 'já lançado pelo rodízio'; }
      });
      l.itens.forEach(function (it, ix) {   // Leva 5.3: recorrente (academia, celular…) → categoria, nome e IR dela; se já foi lançada à mão no mês, não duplica
        if (it.tipo !== 'compra') return;
        var rc = E.recorrenteDe(S.db, it.descricao, cid); if (!rc) return;
        var e = esc0[ix]; e.categoria_id = rc.categoria_id || e.categoria_id; e.sug = e.categoria_id; e.fantasia = e.fantasia || rc.nome;
        if (rc.ir_tipo) { e.ir_tipo = rc.ir_tipo; e.ir_prestador = rc.ir_prestador || ''; e.ir_doc = rc.ir_doc || ''; e.ir_beneficiario = 'Eu'; }
        var ja = (S.db.compras || []).find(function (k) { return !E.bool(k.excluido) && k.recorrente_id === rc.id && E.mesDe(k.data) === E.mesDe(it.data); });
        if (ja) { e.ignorar = true; e.obs = 'já lançada pela recorrente'; }
      });
      l.itens.forEach(function (it, ix) {   // Leva 6.1: já lançada à mão (conta paga no cartão, recorrente…) → não duplica
        var e = esc0[ix]; if (e.ignorar || it.tipo === 'credito') return;
        var man = (S.db.compras || []).find(function (k) { if (E.bool(k.excluido) || k.chave || k.cartao_id !== cid) return false; var vp = E.num(k.valor) / (Math.round(E.num(k.parcelas)) || 1); return Math.abs(vp - it.valor) < 0.02 && Math.abs(E.diasAte(k.data, it.data)) <= 6; });
        if (man) { e.ignorar = true; e.obs = 'já lançada à mão (' + (man.fantasia || man.descricao) + ')'; }
      });
      st.imp = { cartao_id: cid, leitura: l, esc: esc0, aberto: -1, filtro: 'todas', arquivo: nomeArq };
      var rp = repetidasImp();
      Object.keys(rp).forEach(function (ix) { var k0 = rp[ix].compra, e0 = esc0[+ix]; e0.categoria_id = k0.categoria_id || ''; e0.pessoa_id = k0.pessoa_id || ''; e0.fantasia = k0.fantasia || e0.fantasia; e0.obs = k0.obs || ''; e0.sug = e0.categoria_id; });
      st.imp.compartilhado = !!compartilhado && !alvo;   // não achou o cartão pelo final: pede para escolher
      st.param = cid; st.lendoPdf = false; ir('importar');
    }
  }
  /** Leva 4.5: PDF que veio pelo "Compartilhar" do celular (ex.: app do banco). Descobre o cartão pelo final; se não achar, você escolhe na tela de importação. */
  function receberCompartilhado() {
    var q = location.search;
    if (!/compartilhado=/.test(q) || !window.caches) return;
    try { history.replaceState({ tela: 'mes' }, '', location.pathname); } catch (e) {}
    if (/compartilhado=(vazio|erro)/.test(q)) { toast('Não recebi o PDF. Tente compartilhar de novo.'); return; }
    caches.open('mf-compartilhado').then(function (c) {
      return c.match('./compartilhado.pdf').then(function (r) {
        if (!r) { toast('Não encontrei o PDF compartilhado'); return; }
        var nome = decodeURIComponent(r.headers.get('X-Nome') || 'fatura.pdf'), tipoArq = r.headers.get('Content-Type') || 'application/pdf';
        return r.blob().then(function (b) {
          c.delete('./compartilhado.pdf');
          var arq = typeof File === 'function' ? new File([b], nome, { type: tipoArq }) : b;
          if (!arq.arrayBuffer) arq.arrayBuffer = function () { return new Response(b).arrayBuffer(); };
          if (!ehPdf(arq)) { lerComIA(arq, 'auto', '', true); return; }   // foto, CSV, OFX…: a IA lê
          toast('Lendo ' + nome + '…');
          return arq.arrayBuffer().then(paginasPdf).then(function (pgs) {   // Leva 5: extrato de conta ou fatura de cartão?
            var lx = MFImportar.lerExtrato(pgs, desdeControle());
            if (!lx.erro) { if (!vivos('contas').length) { toast('Cadastre a conta antes de importar o extrato'); st.abaBancos = 'contas'; ir('cartoes'); return; } abrirExtrato(lx, nome, '', true); return; }
            var lf = MFImportar.ler(pgs);
            if (lf.erro) { lerComIA(arq, 'auto', '', true, 'Formato sem leitor próprio'); return; }
            var cs = cartoesCredito();
            if (!cs.length) { toast('Cadastre o cartão antes de importar a fatura'); st.abaBancos = 'cartoes'; ir('cartoes'); return; }
            abrirFatura(cs[0].id, lf, nome, true);
          });
        });
      });
    }).catch(function () { toast('Não consegui abrir o PDF compartilhado'); });
  }
  /* ---------------- Leva 5.2: leitura pela IA ---------------- */
  var ACEITA_ARQ = 'application/pdf,.pdf,image/*,.csv,.ofx,.txt,text/csv,text/plain';
  function ehPdf(arq) { return /pdf/i.test(arq.type || '') || /\.pdf$/i.test(arq.name || ''); }
  function ehTexto(arq) { return /^text\//i.test(arq.type || '') || /\.(csv|ofx|qif|txt)$/i.test(arq.name || ''); }
  function arquivoParaIA(arq) {
    if (ehTexto(arq)) return (arq.text ? arq.text() : new Response(arq).text()).then(function (t) { return { texto: t }; });
    return new Promise(function (ok, erro) {
      var fr = new FileReader();
      fr.onload = function () { var r = String(fr.result || ''); ok({ mime: (arq.type || (ehPdf(arq) ? 'application/pdf' : '')).toLowerCase(), base64: r.slice(r.indexOf(',') + 1) }); };
      fr.onerror = function () { erro(new Error('Não consegui abrir o arquivo.')); };
      fr.readAsDataURL(arq);
    });
  }
  /** Arquivo que os leitores próprios não conhecem: a IA (Gemini, pelo servidor) lê e o app abre a mesma tela de conferência. */
  function lerComIA(arq, tipo, cartaoId, compartilhado, motivo) {
    st.lendoIA = true; st.lendoPdf = tipo === 'fatura'; st.lendoExtrato = tipo !== 'fatura'; render();
    toast('A IA está lendo ' + (arq.name || 'o arquivo') + '…');
    return arquivoParaIA(arq).then(function (d) {
      return S.lerComIA(Object.assign(d, { nome: arq.name || 'arquivo', tipo: tipo || 'auto' }));
    }).then(function (j) {
      var l = MFImportar.daIA(j, desdeControle());
      st.lendoIA = st.lendoPdf = st.lendoExtrato = false;
      if (l.erro) throw new Error(l.erro);
      if (l.vencimento) {
        var cs = cartoesCredito();
        if (!cs.length) { toast('Cadastre o cartão antes de importar a fatura'); st.abaBancos = 'cartoes'; ir('cartoes'); return; }
        abrirFatura(cartaoId || cs[0].id, l, arq.name, compartilhado || !cartaoId);
        return;
      }
      if (!vivos('contas').length) { toast('Cadastre a conta antes de importar o extrato'); st.abaBancos = 'contas'; ir('cartoes'); return; }
      abrirExtrato(l, arq.name, '', compartilhado);
    }).catch(function (e) {
      st.lendoIA = st.lendoPdf = st.lendoExtrato = false;
      toast((motivo ? motivo + ' · ' : '') + 'IA: ' + (e.message || 'não consegui ler'));
      render();
    });
  }
  function avisoIA(l) { return l && l.ia ? '<div class="aviso ambar" id="avisoIA"><span>Lido pela IA. Confira datas e valores antes de importar.</span></div>' : ''; }

  /* ---------------- Leva 6.1: contas a pagar ---------------- */
  var ROT_ORIGEM = { recorrente: 'Boleto recorrente', fatura: 'Fatura do cartão', amigo: 'Devo a', conta: 'Conta' };
  function itemPagar(x) {
    var d = x.vencimento, pe = x.pessoa_id ? porId('pessoas', x.pessoa_id) : null, rot = x.origem === 'amigo' ? 'Devo a ' + (pe ? pe.nome.split(' ')[0] : '?') : ROT_ORIGEM[x.origem];
    var quando = x.dias < 0 ? 'venceu há ' + (-x.dias) + ' dia' + (x.dias < -1 ? 's' : '') : x.dias === 0 ? 'vence hoje' : 'em ' + x.dias + ' dia' + (x.dias > 1 ? 's' : '');
    var chave = esc(JSON.stringify({ o: x.origem, id: x.id, r: x.recorrente_id || '', m: x.mes || '', c: x.cartao_id || '' }));
    return '<div class="pg-item s-' + x.situacao + '"><span class="pg-data"><b>' + d.slice(8, 10) + '</b><small>' + E.mesBR(E.mesDe(d)).slice(0, 3) + '</small></span>' +
      '<span class="pg-meio"><b>' + esc(x.descricao) + '</b><small><span class="etq ' + (x.origem === 'fatura' ? 'azul' : x.origem === 'amigo' ? 'lilas' : x.origem === 'recorrente' ? 'areia' : '') + '">' + esc(rot) + '</span> ' + esc(quando) + (x.tarefa_id ? ' · ✓ tarefa no Google' : '') + '</small></span>' +
      '<b class="num pg-v">' + brl(x.valor) + '</b><span class="pg-acoes">' + (x.origem === 'fatura' ? '<button class="btn peq" data-a="pagarFaturaDe" data-c="' + esc(x.cartao_id) + '">Pagar</button>' + (x.tarefa_id || !S.ehPrincipal() ? '' : '<button class="btn sec peq" data-a="tarefaFatura" data-c="' + esc(x.cartao_id) + '" data-m="' + esc(x.mes) + '" title="Criar tarefa no Google">Tarefa</button>') : '<button class="btn peq" data-a="quitarConta" data-k="' + chave + '">Quitar</button>' + (x.tarefa_id || !S.ehPrincipal() ? '' : '<button class="btn sec peq" data-a="tarefaConta" data-k="' + chave + '" title="Criar tarefa no Google">Tarefa</button>')) +
      (x.origem === 'conta' || x.origem === 'amigo' ? '<button class="icone" data-a="editContaPagar" data-id="' + esc(x.id) + '" aria-label="Editar">✎</button>' : '') + '</span></div>';
  }
  function criarTarefa(reg) {
    S.tarefaGoogle({ titulo: 'Pagar ' + reg.descricao + ' · R$ ' + brl(reg.valor), notas: 'Minhas Finanças' + (reg.obs ? ' — ' + reg.obs : ''), vencimento: reg.vencimento })
      .then(function (t) { S.salvar('contas_pagar', Object.assign({}, reg, { tarefa_id: t.id })); toast('Tarefa criada no Google'); })
      .catch(function (e) { toast(e.message || 'Não consegui criar a tarefa'); });
  }
  function itemDaChave(k) {
    var o = {}; try { o = JSON.parse(k); } catch (e) { o = {}; }
    return E.contasAPagar(S.db, hoje(), 400).find(function (x) { return x.origem === o.o && (o.o === 'recorrente' ? x.recorrente_id === o.r && x.mes === o.m : x.id === o.id); }) || null;
  }
  function secaoPagar() {
    var lista = E.contasAPagar(S.db, hoje(), 45), cf = cfg(), ano = hoje().slice(0, 4), juros = E.jurosContasCartao(S.db, ano);
    var soma = function (f) { return lista.filter(f).reduce(function (s0, x) { return s0 + x.valor; }, 0); };
    var venc = lista.filter(function (x) { return x.situacao === 'vencida'; });
    var h = '<section class="total" id="resumoPagar"><div><div class="k">A pagar nos próximos 45 dias</div><div class="v num">' + brl(soma(function () { return true; })) + '</div></div><div class="mini tres"><div><small>Vencidas</small><b class="num"' + (venc.length ? ' style="color:var(--neg)"' : '') + '>' + brl(soma(function (x) { return x.situacao === 'vencida'; })) + '</b></div><div><small>Até 7 dias</small><b class="num">' + brl(soma(function (x) { return x.situacao === 'hoje' || x.situacao === 'semana'; })) + '</b></div><div><small>Juros no cartão (' + ano + ')</small><b class="num"' + (juros ? ' style="color:var(--neg)"' : '') + '>' + brl(juros) + '</b></div></div></section>';
    if (juros > 0) h += '<div class="aviso ambar"><span>Este ano você pagou <b>' + brl(juros) + '</b> de juros/taxas por quitar contas no cartão. Sempre que der, pague pela conta.</span></div>';
    var lig = String(cf.lembrete_email || 'sim') !== 'nao';
    h += '<div class="acoes"><button class="btn sec peq" data-a="novaContaPagar">+ Conta a pagar</button><button class="chip ' + (lig ? 'on' : '') + '" data-a="lembreteLiga" id="chipLembrete">' + (lig ? '✉ Lembrete por e-mail ligado' : '✉ Lembrete desligado') + '</button>' + (lig ? '<select data-cfgsel="lembrete_dias" aria-label="Avisar com quantos dias">' + [0, 1, 2, 3, 5, 7].map(function (n) { return '<option value="' + n + '"' + (String(cf.lembrete_dias == null || cf.lembrete_dias === '' ? 3 : cf.lembrete_dias) === String(n) ? ' selected' : '') + '>' + (n ? n + ' dia' + (n > 1 ? 's' : '') + ' antes' : 'só no dia') + '</option>'; }).join('') + '</select><button class="btn sec peq" data-a="lembreteAgora">Testar e-mail</button>' : '') + '</div>';
    if (!lista.length) return h + '<div class="vazio">Nada a pagar nos próximos 45 dias. Boletos (Claro, convênio…) entram sozinhos se a recorrente for marcada como "Boleto"; dívidas com amigos você lança em "+ Conta a pagar".</div>';
    [['vencida', 'Vencidas'], ['hoje', 'Hoje'], ['semana', 'Próximos 7 dias'], ['depois', 'Depois']].forEach(function (g) {
      var it = lista.filter(function (x) { return x.situacao === g[0]; }); if (!it.length) return;
      h += '<div class="secao' + (g[0] === 'vencida' ? ' c-vermelho' : '') + '"><span class="lbl">' + g[1] + ' · ' + brl(it.reduce(function (s0, x) { return s0 + x.valor; }, 0)) + '</span></div><div class="pg-lista" id="pg-' + g[0] + '">' + it.map(itemPagar).join('') + '</div>';
    });
    return h;
  }
  function previaParcelasConta() {   // Leva 10.2
    var f = st.f, np = Math.max(1, Math.round(E.num(f.n_parcelas)) || 1), vp = E.lerBRL(f.valor_txt);
    if (!(vp > 0) || !E.valida(f.vencimento)) return 'Informe o valor e o 1º vencimento para ver as parcelas.';
    var pl = E.parcelasConta(vp, np, f.modo_parc || 'total', f.vencimento), totp = pl.reduce(function (t, x) { return t + x.valor; }, 0);
    return '<b>' + np + ' parcelas · total ' + brl(totp) + '</b><br>' + pl.slice(0, 6).map(function (x) { return x.n + 'ª ' + E.dataBR(x.vencimento) + ' · ' + brl(x.valor); }).join('<br>') + (pl.length > 6 ? '<br>… até ' + E.dataBR(pl[pl.length - 1].vencimento) : '');
  }
  function folhaContaPagar() {
    var f = st.f, h = cabFolha(f.id ? 'Conta a pagar' : 'Nova conta a pagar');
    h += campo('Descrição', inTxt('descricao', 'Ex.: Devolver ao João, IPVA, Boleto do curso'));
    var np = Math.max(1, Math.round(E.num(f.n_parcelas)) || 1), novo = !f.id;   // Leva 10.2: conta parcelada (só ao criar)
    h += '<div class="lado">' + campo(np > 1 && (f.modo_parc || 'total') === 'parcela' ? 'Valor de cada parcela' : np > 1 ? 'Valor total' : 'Valor', inDin('valor_txt')) + campo(np > 1 ? '1º vencimento' : 'Vencimento', inData('vencimento')) + '</div>';
    if (novo) {
      h += '<div class="lado">' + campo('Parcelas', '<select data-f="n_parcelas" data-rerender="1" id="f_nparc">' + [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 18, 24, 36, 48].map(function (n) { return '<option value="' + n + '"' + (np === n ? ' selected' : '') + '>' + (n === 1 ? 'À vista (1)' : n + '×') + '</option>'; }).join('') + '</select>') +
        (np > 1 ? campo('O valor digitado é', seg('modo_parc', f.modo_parc || 'total', [['total', 'O total'], ['parcela', 'De cada parcela']])) : '<span></span>') + '</div>';
      if (np > 1) h += '<div class="calc" id="previaParcelas">' + previaParcelasConta() + '</div>';
    }
    h += campo('Devo para (opcional)', '<select data-f="pessoa_id"><option value="">Ninguém (é uma conta)</option>' + pessoasL().map(function (p) { return '<option value="' + esc(p.id) + '"' + (f.pessoa_id === p.id ? ' selected' : '') + '>' + esc(p.nome) + '</option>'; }).join('') + '</select>', 'Dívida com amigo: ao quitar, não vira gasto novo');
    if (!f.pessoa_id) h += campo('Categoria', '<select data-f="categoria_id">' + opcoesCat(f.categoria_id || '') + '</select>');
    h += campo('Observação', inTxt('obs', ''));
    if (!f.tarefa_id && S.ehPrincipal()) h += '<label class="linha-check"><input type="checkbox" data-f="criar_tarefa"' + (f.criar_tarefa === 'on' || f.criar_tarefa === true ? ' checked' : '') + '> ' + (Math.max(1, Math.round(E.num(f.n_parcelas)) || 1) > 1 ? 'Criar uma tarefa no Google para cada vencimento' : 'Criar tarefa no Google (aparece no app Tarefas, Gmail e Agenda)') + '</label>';
    else h += '<small style="color:var(--suave)">✓ Já tem tarefa no Google</small>';
    h += '<button class="btn lin" data-a="salvarContaPagar" id="btnSalvar">Salvar</button>' + botaoExcluir('contas_pagar');
    return h;
  }
  function folhaQuitar() {
    var f = st.f, x = f.item, h = cabFolha('Quitar');
    if (!x) return h + '<div class="vazio">Conta não encontrada.</div>';
    h += '<div class="calc" id="quitarResumo"><b>' + esc(x.descricao) + '</b><br>' + brl(x.valor) + ' · vence ' + E.dataBR(x.vencimento) + '</div>';
    var amigo = x.origem === 'amigo', formas = amigo ? [['conta', 'Pela conta (PIX/transferência)'], ['dinheiro', 'Em dinheiro']] : [['conta', 'Pela conta (PIX, débito, boleto)'], ['cartao', 'No cartão de crédito'], ['dinheiro', 'Em dinheiro']];
    h += campo('Como pagou', seg('forma', f.forma || 'conta', formas));
    var fm = f.forma || 'conta';
    if (fm === 'conta' && vivos('contas').length) h += campo('Conta', '<div class="chips">' + vivos('contas').map(function (c) { return '<button type="button" class="chip ' + (f.conta_id === c.id ? 'on' : '') + '" data-a="set" data-f="conta_id" data-v="' + esc(c.id) + '">' + esc(c.apelido || c.banco) + '</button>'; }).join('') + '</div>');
    if (fm === 'cartao') {
      h += campo('Cartão', '<div class="chips">' + cartoesCredito().map(function (k) { return '<button type="button" class="chip ' + (f.cartao_id === k.id ? 'on' : '') + '" data-a="set" data-f="cartao_id" data-v="' + esc(k.id) + '">' + esc(k.nome) + '</button>'; }).join('') + '</div>');
      h += '<div class="lado">' + campo('Total cobrado no cartão', inDin('pago_txt'), 'Com juros e taxa do pagamento') + campo('Em quantas vezes', '<select data-f="parcelas">' + [1, 2, 3, 4, 5, 6, 8, 10, 12].map(function (n) { return '<option value="' + n + '"' + (String(f.parcelas || 1) === String(n) ? ' selected' : '') + '>' + n + 'x</option>'; }).join('') + '</select>') + '</div>';
      var pago = E.lerBRL(f.pago_txt), j = pago > x.valor ? E.r2(pago - x.valor) : 0;
      h += '<div class="aviso ' + (j ? 'vermelho' : 'ambar') + '" id="avisoJuros"><span>' + (j ? 'Você vai pagar <b>' + brl(j) + '</b> de juros/taxa (' + E.pct(j / x.valor * 100) + '%). Fica lançado à parte, em Tarifas e juros.' : 'Pagar conta no cartão costuma ter taxa. Informe o total cobrado para o app separar os juros.') + '</span></div>';
    }
    h += campo('Data do pagamento', inData('data'));
    h += '<button class="btn lin" data-a="confirmarQuitar" id="btnSalvar">Quitar</button>';
    return h;
  }
  /* ---------------- Leva 6: investimentos ---------------- */
  function nomeDonoInv(d) { if (!d || d === 'eu') return 'Você'; var p = porId('pessoas', d); return p ? p.nome : '?'; }
  function opcoesDono(sel) { return '<option value="eu"' + (!sel || sel === 'eu' ? ' selected' : '') + '>Meu</option>' + pessoasL().map(function (p) { return '<option value="' + esc(p.id) + '"' + (sel === p.id ? ' selected' : '') + '>De ' + esc(p.nome) + '</option>'; }).join(''); }
  function secaoInvestimentos() {
    var c = E.carteira(S.db), pv = E.previsaoInvest(S.db, null, hoje()), cf = cfg();
    var h = '<section class="total" id="resumoInv"><div><div class="k">Investido</div><div class="v num">' + brl(c.total) + '</div></div><div class="mini tres"><div><small>Seu</small><b class="num">' + brl(c.meu) + '</b></div><div><small>De outras pessoas</small><b class="num">' + brl(c.terceiros) + '</b></div><div><small>Rendimento</small><b class="num">' + brl(c.rendimento) + '</b></div></div></section>';
    var donos = Object.keys(c.porDono).filter(function (d) { return d !== 'eu'; });
    if (donos.length) h += '<div class="etiquetas" id="invDonos">' + donos.map(function (d) { return '<span class="etq lilas">' + esc(nomeDonoInv(d)) + ' · ' + brl(c.porDono[d]) + ' (guardado por você)</span>'; }).join('') + '</div>';
    // plano e previsão
    var meta = pv.meta, pctAtual = meta > 0 ? Math.min(100, Math.round(c.meu / meta * 100)) : 0, pctFim = meta > 0 ? Math.min(100, Math.round(pv.final / meta * 100)) : 0;
    h += '<section class="plano" id="planoInv"><div class="pl-topo"><div><span class="lbl">Plano até ' + esc(E.mesBR(pv.ate, true)) + '</span><div class="pl-titulo">' + (meta > 0 ? 'Meta: ' + brl(meta) : 'Defina uma meta') + '</div>' +
      '<div class="pl-sub">' + (pv.semDivida ? 'Sem mês no vermelho a partir de <b>' + esc(E.mesBR(pv.semDivida, true)) + '</b>' : 'Ainda há meses no vermelho até ' + esc(E.mesBR(pv.ate, true))) + ' · investe ' + pv.pctAporte + '% da sobra · ' + E.pct(pv.taxaMeu) + '% a.a.</div></div><button class="btn sec peq" data-a="editPlano">Ajustar plano</button></div>';
    if (meta > 0) h += '<div class="pl-barra" title="Hoje ' + pctAtual + '% · previsto ' + pctFim + '%"><i class="prev" style="width:' + pctFim + '%"></i><i class="hoje" style="width:' + pctAtual + '%"></i></div><div class="pl-leg"><span><i class="hoje"></i>hoje ' + brl(c.meu) + '</span><span><i class="prev"></i>previsto em ' + esc(E.mesBR(pv.ate)) + ': ' + brl(pv.final) + ' (' + pv.pctMeta + '%)</span></div>';
    var maxV = Math.max.apply(null, pv.serie.map(function (x) { return x.meu; }).concat([1])), minV = Math.min.apply(null, pv.serie.map(function (x) { return x.meu; })), baseV = minV > 0 ? minV * 0.8 : 0;
    h += '<div class="pl-graf" id="previsaoInv">' + pv.serie.map(function (x, i) {
      var alt = Math.max(2, maxV > baseV ? (x.meu - baseV) / (maxV - baseV) * 100 : 100), dest = i === pv.serie.length - 1 || i === 0;
      return '<div class="pl-col' + (dest ? ' dest' : '') + (x.sobra < 0 ? ' sem' : '') + '" title="' + esc(E.mesBR(x.mes, true) + ': ' + brl(x.meu) + (x.aporte ? ' · aporte ' + brl(x.aporte) : ' · sem aporte (mês no vermelho)')) + '"><span class="pl-area"><em>' + compacto(x.meu) + '</em><i style="height:' + alt.toFixed(1) + '%"></i></span><span class="pl-mes">' + E.mesBR(x.mes).slice(0, 3) + (x.mes.slice(5) === '01' || i === 0 ? '<small>' + x.mes.slice(2, 4) + '</small>' : '') + '</span></div>';
    }).join('') + '</div>';
    h += '<div class="pl-nums"><div><small>Aportes previstos</small><b class="num">' + brl(pv.aportes) + '</b></div><div><small>Rendimento previsto</small><b class="num">' + brl(pv.rendimento) + '</b></div><div><small>Seu patrimônio em ' + esc(E.mesBR(pv.ate)) + '</small><b class="num">' + brl(pv.final) + '</b></div></div>' +
      '<small class="pl-nota">Estimativa: a sobra de cada mês (sem os meses no vermelho) vai para os investimentos e rende à taxa das suas aplicações. O dinheiro de outras pessoas não entra na sua meta.</small></section>';
    h += '<div class="acoes"><button class="btn sec peq" data-a="novoInvest">+ Aplicação</button></div>';
    if (!c.aplicacoes.length) return h + '<div class="vazio">Cadastre suas aplicações (Tesouro Selic, CDB, LCI…). Atualize o saldo à mão ou pelo extrato, e marque de quem é cada aporte — o dinheiro do seu avô fica separado do seu.</div>';
    h += '<div class="grade-contas" id="listaInvest">' + c.aplicacoes.map(function (s) {
      var inv = s.investimento, ds = Object.keys(s.porDono), venc = E.valida(inv.vencimento) ? 'vence ' + E.dataBR(inv.vencimento) : (inv.liquidez === 'diaria' ? 'liquidez diária' : '');
      return '<button class="conta-card inv" data-a="verInvest" data-id="' + esc(inv.id) + '" style="--cor:' + (inv.tipo && inv.tipo.indexOf('tesouro') === 0 ? '#2D5A84' : inv.tipo === 'cdb' || inv.tipo === 'lci_lca' || inv.tipo === 'lc' ? '#1F5A45' : '#A87E1F') + '">' +
        '<span class="cc-topo"><span class="cc-av">' + esc((E.TIPOS_INV[inv.tipo] || 'Inv').replace('Tesouro ', 'T').slice(0, 3)) + '</span><span class="cc-nome"><b>' + esc(inv.nome) + '</b><small>' + esc([E.TIPOS_INV[inv.tipo] || '', inv.instituicao || '', inv.indexador || ''].filter(Boolean).join(' · ')) + '</small></span><span class="cc-saldo"><small>' + (s.atualizadoEm ? 'em ' + E.dataBR(s.atualizadoEm).slice(0, 5) : 'saldo') + '</small><b class="num">' + brl(s.saldo) + '</b></span></span>' +
        '<span class="cc-lim-l"><span>Aplicado <b class="num">' + brl(s.aplicado) + '</b></span><span>Rendeu <b class="num" style="color:' + (s.rendimento >= 0 ? 'var(--pos)' : 'var(--neg)') + '">' + (s.rendimento >= 0 ? '+' : '') + brl(s.rendimento) + '</b></span></span>' +
        (ds.length > 1 || (ds.length === 1 && ds[0] !== 'eu') ? '<span class="cc-rodape">' + ds.map(function (d) { return '<span class="cc-chip ' + (d === 'eu' ? '' : 'areia') + '">' + esc(nomeDonoInv(d)) + ' · ' + brl(s.porDono[d]) + '</span>'; }).join('') + '</span>' : '') +
        (venc ? '<span class="cc-lim-l"><span>' + esc(venc) + '</span></span>' : '') + '</button>';
    }).join('') + '</div>';
    return h;
  }
  function folhaInvest() {
    var f = st.f, h = cabFolha(f.id ? 'Aplicação' : 'Nova aplicação'), s = f.id ? E.situacaoInvest(S.db, f.id) : null;
    if (s) h += '<div class="mini tres" style="margin-bottom:4px" id="resumoAplic"><div><small>Saldo</small><b class="num">' + brl(s.saldo) + '</b></div><div><small>Aplicado</small><b class="num">' + brl(s.aplicado) + '</b></div><div><small>Rendeu</small><b class="num">' + brl(s.rendimento) + '</b></div></div>' +
      (Object.keys(s.porDono).length ? '<div class="etiquetas">' + Object.keys(s.porDono).map(function (d) { return '<span class="etq ' + (d === 'eu' ? 'verde' : 'lilas') + '">' + esc(nomeDonoInv(d)) + ' · ' + brl(s.porDono[d]) + '</span>'; }).join('') + '</div>' : '');
    h += campo('Nome', inTxt('nome', 'Ex.: CDB Bradesco 110% CDI'));
    h += campo('Tipo', '<div class="chips">' + Object.keys(E.TIPOS_INV).map(function (k) { return '<button type="button" class="chip ' + ((f.tipo || 'cdb') === k ? 'on' : '') + '" data-a="set" data-f="tipo" data-v="' + k + '">' + esc(E.TIPOS_INV[k]) + '</button>'; }).join('') + '</div>');
    var prevP = f.tipo === 'pgbl' || f.tipo === 'vgbl';   // Leva 10.3: previdência privada
    if (prevP) {
      h += '<div class="lado">' + campo('Seguradora / fundo', inTxt('instituicao', 'Ex.: Bradesco Vida e Previdência')) + campo('CNPJ (vai no IR)', inTxt('cnpj', 'Só números', 'inputmode="numeric"'), f.cnpj && !E.docOk(f.cnpj) ? '<span style="color:var(--neg)">CNPJ inválido</span>' : '') + '</div>';
      h += campo('Tabela de imposto no resgate', seg('regime_ir', f.regime_ir || 'regressivo', [['regressivo', 'Regressiva (cai com o tempo, até 10%)'], ['progressivo', 'Progressiva (como o salário)']]));
      h += '<div class="aviso azul" id="infoPrevIR"><span>' + (f.tipo === 'pgbl'
        ? '<b>PGBL:</b> o que você aplica no ano <b>deduz até 12%</b> da sua renda tributável na declaração completa (vale para quem contribui para o INSS ou regime próprio). Vai em <b>Pagamentos efetuados · código 36</b>, com o CNPJ. O imposto vem no resgate, sobre tudo.'
        : '<b>VGBL:</b> não deduz no IR. Declare o <b>saldo de 31/12</b> em <b>Bens e Direitos</b> (VGBL), com o CNPJ. No resgate, o imposto é só sobre o rendimento.') + ' O app já leva isso para Mais › Imposto de renda.</span></div>';
    } else h += '<div class="lado">' + campo('Banco / corretora', inTxt('instituicao', 'Ex.: Bradesco, Tesouro Direto')) + campo('Rentabilidade', inTxt('indexador', 'Ex.: 110% CDI, IPCA+6%')) + '</div>';
    h += '<div class="lado">' + campo('Taxa estimada (% ao ano)', '<input data-f="taxa_aa_txt" inputmode="decimal" placeholder="' + E.pct(E.taxaRef(S.db)) + ' (Selic)" value="' + esc(f.taxa_aa_txt || '') + '">', 'Usada só na previsão') + campo('Vencimento', inData('vencimento')) + '</div>';
    h += campo('Resgate', seg('liquidez', f.liquidez === 'vencimento' ? 'vencimento' : 'diaria', [['diaria', 'Liquidez diária'], ['vencimento', 'Só no vencimento']]));
    if (f.id) {
      h += '<div class="acoes"><button class="btn sec peq" data-a="invAcao" data-v="aporte">Aplicar</button><button class="btn sec peq" data-a="invAcao" data-v="resgate">Resgatar</button><button class="btn sec peq" data-a="invAcao" data-v="saldo">Atualizar saldo</button></div>';
      if (f.acao) h += '<div class="cinza" style="display:flex;flex-direction:column;gap:10px" id="formInv"><span class="lbl">' + ({ aporte: 'Aplicar', resgate: 'Resgatar', saldo: 'Saldo de hoje (como no extrato da aplicação)' }[f.acao]) + '</span><div class="lado">' + campo(f.acao === 'saldo' ? 'Saldo total' : 'Valor', inDin('inv_valor')) + campo('Data', inData('inv_data')) + '</div>' +
        (f.acao !== 'saldo' ? campo('De quem é o dinheiro', '<select data-f="inv_dono">' + opcoesDono(f.inv_dono || 'eu') + '</select>', 'Ex.: o dinheiro que o seu avô te dá para guardar') : '') +
        campo('Observação', inTxt('inv_obs', '')) + '<button class="btn peq" data-a="salvarInvMov">Lançar</button></div>';
      if (s && s.movimentos.length) h += '<details><summary class="lbl">Movimentos (' + s.movimentos.length + ')</summary><div class="lista" style="margin-top:8px">' + s.movimentos.slice().reverse().map(function (m) {
        return '<div class="linha"><span class="meio"><span class="n">' + ({ aporte: 'Aplicação', resgate: 'Resgate', saldo: 'Saldo atualizado' }[m.tipo]) + (m.tipo !== 'saldo' ? ' · ' + esc(nomeDonoInv(m.dono)) : '') + '</span><span class="s">' + E.dataBR(m.data) + (m.obs ? ' · ' + esc(m.obs) : '') + '</span></span><span class="v num ' + (m.tipo === 'resgate' ? 'neg' : '') + '">' + (m.tipo === 'resgate' ? '-' : '') + brl(m.valor) + '</span><button class="x" data-a="tirarInvMov" data-id="' + esc(m.id) + '" aria-label="Apagar">×</button></div>';
      }).join('') + '</div></details>';
    } else h += '<div class="lado">' + campo('Valor aplicado hoje (opcional)', inDin('inv_valor')) + campo('De quem é', '<select data-f="inv_dono">' + opcoesDono(f.inv_dono || 'eu') + '</select>') + '</div>';
    h += campo('Situação', seg('encerrado', E.bool(f.encerrado) || f.encerrado === 'sim' ? 'sim' : 'nao', [['nao', 'Ativa'], ['sim', 'Encerrada']]));
    h += '<button class="btn lin" data-a="salvarInvest" id="btnSalvar">Salvar</button>' + botaoExcluir('investimentos');
    return h;
  }
  function folhaPlano() {
    var f = st.f, h = cabFolha('Plano de investimento');
    h += campo('Meta de patrimônio (seu)', inDin('meta_txt'), 'Quanto quer ter investido');
    h += campo('Até', '<input type="month" data-f="meta_mes" value="' + esc(f.meta_mes || '2027-12') + '">');
    h += campo('Quanto da sobra de cada mês vai para os investimentos', '<select data-f="aporte_pct">' + [100, 90, 80, 70, 60, 50, 40, 30, 20, 10].map(function (n) { return '<option value="' + n + '"' + (String(f.aporte_pct || 100) === String(n) ? ' selected' : '') + '>' + n + '%</option>'; }).join('') + '</select>', 'Meses no vermelho não têm aporte');
    var sel = E.selicAtual(S.db), auto = f.taxa_ref_modo !== 'manual';   // Leva 10: Selic do Banco Central
    h += sw('_selic_auto', auto, 'Seguir a Selic automaticamente' + (sel ? ' (hoje ' + E.pct(sel.valor) + '% a.a.)' : '')).replace('data-a="tg"', 'data-a="selicAutoTg" id="swSelic"');
    if (!auto) h += campo('Taxa de referência (% ao ano)', '<input data-f="taxa_ref_txt" inputmode="decimal" value="' + esc(f.taxa_ref_txt || '') + '">', 'Vale para aplicações sem taxa própria');
    else h += '<small style="font-size:12px;color:var(--suave)">' + (sel ? 'Selic meta ' + E.pct(sel.valor) + '% a.a. · Banco Central' + (sel.em ? ' · conferida em ' + E.dataBR(String(sel.em).slice(0, 10)) : '') + '. Atualiza sozinha todo dia.' : 'A Selic chega do Banco Central quando a nuvem estiver ligada.') + '</small>';
    h += '<button class="btn lin" data-a="salvarPlano" id="btnSalvar">Salvar</button>';
    return h;
  }
  /* ---------------- Leva 5.3: compras recorrentes ---------------- */
  function ondeRec(r) { if (r.cobranca === 'boleto') return { nome: 'boleto', cor: '#A87E1F', boleto: true }; var k = r.cartao_id ? porId('cartoes', r.cartao_id) : null, c = r.conta_id ? porId('contas', r.conta_id) : null; return k ? { nome: k.nome, cor: k.cor || '#141414', cartao: true } : c ? { nome: c.apelido || c.banco, cor: c.cor || '#2D5A84', cartao: false } : { nome: 'sem cartão/conta', cor: '#B5B3AC' }; }
  function secaoRecorrentes() {
    var mes = E.mesDe(hoje()), rs = vivos('recorrentes'), res = E.resumoRecorrentes(S.db, mes);
    var at = rs.filter(function (r) { return !E.valida(r.cancelada_em) || r.cancelada_em >= hoje(); }), canc = rs.filter(function (r) { return E.valida(r.cancelada_em) && r.cancelada_em < hoje(); });
    var h = '<section class="total" id="resumoRec"><div><div class="k">Recorrentes por mês</div><div class="v num">' + brl(res.mensal) + '</div></div><div class="mini tres"><div><small>Por ano</small><b class="num">' + brl(res.anual) + '</b></div><div><small>Ativas</small><b class="num">' + res.ativas.length + '</b></div><div><small>Falta vir (' + E.mesBR(mes).slice(0, 3) + ')</small><b class="num">' + brl(E.recorrentesPrevistas(S.db, mes).reduce(function (s0, r) { return s0 + E.valorRec(r, mes); }, 0)) + '</b></div></div></section>';
    var cats = Object.keys(res.porCategoria).sort(function (a, b) { return res.porCategoria[b] - res.porCategoria[a]; });
    if (cats.length) h += '<div class="etiquetas" id="recPorCat">' + cats.map(function (c) { var ct = catPorId(c) || { nome: 'Sem categoria', cor: '#B5B3AC' }; return '<span class="etq"><i class="pt" style="background:' + ct.cor + '"></i> ' + esc(ct.nome) + ' · ' + brl(res.porCategoria[c]) + '</span>'; }).join('') + '</div>';
    h += '<div class="acoes"><button class="btn sec peq" data-a="novaRecorrente">+ Recorrente</button></div>';
    if (!rs.length) return h + '<div class="vazio">Academia, celular, convênio, clubes de assinatura… Cadastre uma vez: o app prevê no Comprometido de cada mês até você cancelar e reconhece a cobrança ao importar a fatura ou o extrato.</div>';
    var item = function (r) {
      var o = ondeRec(r), ja = E.recorrenteAtiva(r, mes) ? E.recorrenteLancada(S.db, r, mes) : null, ativaMes = E.recorrenteAtiva(r, mes), c = catPorId(r.categoria_id);
      var rjs = []; try { rjs = (JSON.parse(r.reajustes || '[]') || []).filter(function (x) { return x.mes > mes; }).sort(function (a, b) { return a.mes < b.mes ? -1 : 1; }); } catch (e0) { rjs = []; }
      var sub = ['dia ' + (r.dia || 1), o.nome, c ? c.nome : '', r.ir_tipo ? 'IR' : '', rjs.length ? 'vai para ' + brl(rjs[0].valor) + ' em ' + E.mesBR(rjs[0].mes) : '', E.valida(r.cancelada_em) ? 'cancelada em ' + E.dataBR(r.cancelada_em) : ''].filter(Boolean).join(' · ');
      var st0 = !ativaMes ? '' : ja ? '<span class="etq verde">' + E.mesBR(mes).slice(0, 3) + (r.cobranca === 'boleto' ? ' pago' : ' veio') + '</span>' : r.cobranca === 'boleto' ? '<button class="btn sec peq" data-a="abaDivPagar">A pagar</button>' : (r.cartao_id ? '<button class="btn peq" data-a="lancarRecorrente" data-id="' + esc(r.id) + '" data-m="' + mes + '">Lançar ' + E.mesBR(mes).slice(0, 3) + '</button>' : '<span class="etq ambar">' + E.mesBR(mes).slice(0, 3) + ' previsto</span>');
      return '<div class="rec-item' + (E.valida(r.cancelada_em) && r.cancelada_em < hoje() ? ' off' : '') + '" style="--cor:' + esc(o.cor) + '"><button class="rec-corpo" data-a="verRecorrente" data-id="' + esc(r.id) + '"><span class="rec-av">' + esc(String(r.nome || '?').slice(0, 1).toUpperCase()) + '</span><span class="cc-nome"><b>' + esc(r.nome) + '</b><small>' + esc(sub) + '</small></span><b class="num rec-v">' + brl(E.valorRec(r, mes)) + '</b></button>' + st0 + '</div>';
    };
    h += '<div class="grade-contas" id="listaRecorrentes">' + at.map(item).join('') + '</div>';
    if (canc.length) h += '<details><summary class="lbl">Canceladas (' + canc.length + ')</summary><div class="grade-contas" style="margin-top:8px">' + canc.map(item).join('') + '</div></details>';
    return h;
  }
  function somaItensRec(l) { return E.r2((l || []).reduce(function (s0, p) { return s0 + (E.lerBRL(p.valor_txt) || 0); }, 0)); }
  function folhaRecorrente() {
    var f = st.f, h = cabFolha(f.id ? 'Recorrente' : 'Nova recorrente');
    h += campo('Nome', inTxt('nome', 'Ex.: Academia, Celular, Convênio'));
    h += '<div class="lado">' + campo('Valor por mês', inDin('valor_txt')) + campo('Dia da cobrança', '<input id="f_dia" data-f="dia" inputmode="numeric" placeholder="Ex.: 10" value="' + esc(f.dia || '') + '">') + '</div>';
    var opcoes = cartoesCredito().map(function (k) { return ['k:' + k.id, k.nome]; }).concat(vivos('contas').map(function (c) { return ['c:' + c.id, (c.apelido || c.banco) + ' (débito na conta)']; })).concat([['b:', 'Boleto (vai para Contas a pagar)']]);
    if (opcoes.length) h += campo('Onde é cobrada', '<div class="chips" id="ondeRec">' + opcoes.map(function (o) { return '<button type="button" class="chip ' + (f.onde === o[0] ? 'on' : '') + '" data-a="set" data-f="onde" data-v="' + esc(o[0]) + '">' + esc(o[1]) + '</button>'; }).join('') + '</div>');
    h += '<div class="lado">' + campo('Nome na fatura ou extrato', inTxt('loja', 'Ex.: SMARTFIT'), 'O app reconhece ao importar') + campo('Começou em', '<input type="month" data-f="mes_inicio" value="' + esc(f.mes_inicio || '') + '">') + '</div>';
    h += campo('Categoria', '<select data-f="categoria_id">' + opcoesCat(f.categoria_id || '') + '</select>');
    var its = f.itens_l || [];   // Leva 12
    h += '<div class="sec-t"><b>Dividir em itens</b> <small style="color:var(--suave)">— opcional: ex. Celular, Internet, TV. O valor por mês vira a soma.</small></div>';
    h += its.map(function (p, i) {
      return '<div class="item-rec"><input data-ritem="' + i + '" data-rk="nome" placeholder="Item" value="' + esc(p.nome || '') + '" aria-label="Nome do item"><select data-ritem="' + i + '" data-rk="categoria_id" aria-label="Categoria do item">' + opcoesCat(p.categoria_id || '') + '</select>' +
        '<input class="num" inputmode="decimal" data-ritem="' + i + '" data-rk="valor_txt" placeholder="0,00" value="' + esc(p.valor_txt || '') + '" aria-label="Valor do item"><button type="button" class="x" data-a="tiraItemRec" data-i="' + i + '" aria-label="Tirar item">×</button></div>';
    }).join('');
    if (its.length) h += '<small id="somaItens" style="color:var(--suave)">Soma dos itens: ' + brl(somaItensRec(its)) + '</small>';
    h += '<button type="button" class="btn sec peq" data-a="addItemRec" style="align-self:flex-start">+ Item</button>';
    h += '<div class="lado">' + campo('Vai para o IR?', '<select data-f="ir_tipo">' + opcoesIR(f.ir_tipo || '') + '</select>', 'Ex.: convênio médico = Saúde') + (f.ir_tipo ? campo('CPF/CNPJ', inTxt('ir_doc', 'Só números')) : '<span></span>') + '</div>';
    if (f.ir_tipo) h += campo('Quem presta o serviço', inTxt('ir_prestador', 'Ex.: Unimed'));
    var rjs = f.rj || [];
    h += '<div class="sec-t"><b>Reajustes</b> <small style="color:var(--suave)">— o novo valor vale do mês escolhido em diante; os meses anteriores ficam como estão</small></div>' +
      (rjs.length ? '<div class="lista" id="reajustesRec">' + rjs.map(function (x, i) { return '<div class="linha"><span class="meio"><span class="n">A partir de ' + esc(E.mesBR(x.mes, true)) + '</span><span class="s">antes: ' + brl(E.valorRec({ valor: E.lerBRL(f.valor_txt), reajustes: JSON.stringify(rjs.slice(0, i)) }, x.mes)) + '</span></span><b class="num">' + brl(x.valor) + '</b><button type="button" class="x" data-a="tiraReajuste" data-i="' + i + '" aria-label="Tirar reajuste">×</button></div>'; }).join('') + '</div>' : '') +
      '<div class="lado"><input class="din" inputmode="numeric" data-f="rj_valor" placeholder="Novo valor" value="' + esc(f.rj_valor || '') + '" data-din="1"><input type="month" data-f="rj_mes" value="' + esc(f.rj_mes || '') + '" aria-label="A partir de"></div><button type="button" class="btn sec peq" data-a="addReajuste" style="align-self:flex-start">+ Reajuste</button>';
    h += campo('Cancelada em', '<div class="lado"><input type="date" data-f="cancelada_em" value="' + esc(f.cancelada_em || '') + '"><button type="button" class="btn sec peq" data-a="cancelarRecorrente">' + (f.cancelada_em ? 'Reativar' : 'Cancelei hoje') + '</button></div>', 'Até essa data ela continua prevista todo mês');
    h += campo('Observação', inTxt('obs', 'Ex.: plano família'));
    h += '<button class="btn lin" data-a="salvarRecorrente" id="btnSalvar">Salvar</button>' + botaoExcluir('recorrentes');
    return h;
  }
  /* ---------------- Leva 5.2: rodízio (assinatura dividida, cada mês um paga) ---------------- */
  function nomeQuem(q) { if (q === 'eu') return 'você'; var p = porId('pessoas', q); return p ? p.nome.split(' ')[0] : '?'; }
  function blocoRodizios() {
    var rs = vivos('rodizios'), mes = E.mesDe(hoje());
    var h = '<div class="sec-t" style="display:flex;justify-content:space-between;align-items:center;margin-top:6px"><b>Rodízios</b><button class="btn sec peq" data-a="novoRodizio">+ Rodízio</button></div>';
    if (!rs.length) return h + '<small style="color:var(--suave);font-size:12px">Assinatura dividida em que cada mês um paga (ex.: Spotify Família): o app sabe de quem é a vez e lança com um toque.</small>';
    return h + '<div class="lista" id="listaRodizios">' + rs.map(function (r) {
      var q = E.turnoRodizio(r, mes), prox = E.turnoRodizio(r, E.mesAdd(mes, 1)), ja = E.rodizioLancado(S.db, r, mes);
      var sub = [brl(r.valor) + '/mês', q ? E.mesBR(mes) + ': vez de ' + nomeQuem(q) : 'começa em ' + E.mesBR(r.mes_inicio), prox ? E.mesBR(E.mesAdd(mes, 1)) + ': ' + nomeQuem(prox) : ''].filter(Boolean).join(' · ');
      return '<div class="linha"><button class="meio" data-a="verRodizio" data-id="' + esc(r.id) + '" style="all:unset;cursor:pointer;flex:1;display:flex;flex-direction:column"><span class="n">' + esc(r.nome) + '</span><span class="s">' + esc(sub) + '</span></button>' +
        (q && ja && q !== 'eu' && !presenteRodizio(r, mes) ? '<button class="btn sec peq" data-a="rodPresente" data-id="' + esc(r.id) + '" data-m="' + mes + '" title="Não cobrar: vira presente">Não cobrar</button>' : '') + (q && ja && presenteRodizio(r, mes) ? '<span class="etq areia">presente</span>' : '') +
        (q ? (ja ? '<span class="etq verde">' + E.mesBR(mes) + ' lançado</span>' : '<button class="btn peq" data-a="lancarRodizio" data-id="' + esc(r.id) + '" data-m="' + mes + '">Lançar ' + E.mesBR(mes).slice(0, 3) + '</button>') : '') + '</div>';
    }).join('') + '</div>';
  }
  function obsPresenteRodizio(r, mes) { return r.nome + ' de ' + E.mesBR(mes, true) + ' — não cobrei'; }
  function presenteRodizio(r, mes) { var q = E.turnoRodizio(r, mes), o = obsPresenteRodizio(r, mes); return vivos('pessoa_lanc').some(function (l) { return l.tipo === 'perdoei' && l.pessoa_id === q && l.obs === o; }); }
  function folhaRodizio() {
    var f = st.f, h = cabFolha(f.id ? 'Rodízio' : 'Novo rodízio'), seq = f.seq || [];
    h += campo('Nome', inTxt('nome', 'Ex.: Spotify Família'));
    h += '<div class="lado">' + campo('Valor por mês', inDin('valor_txt')) + campo('Dia da cobrança', '<input id="f_dia" data-f="dia" inputmode="numeric" placeholder="Ex.: 5" value="' + esc(f.dia || '') + '">') + '</div>';
    var cs = cartoesCredito();
    if (cs.length) h += campo('Cobrado no cartão', '<div class="chips">' + cs.map(function (c) { return '<button type="button" class="chip ' + (f.cartao_id === c.id ? 'on' : '') + '" data-a="set" data-f="cartao_id" data-v="' + esc(c.id) + '">' + esc(c.nome) + '</button>'; }).join('') + '</div>');
    h += '<div class="lado">' + campo('Nome na fatura', inTxt('loja', 'Ex.: SPOTIFY'), 'Ao importar a fatura, o app reconhece e põe na conta de quem é a vez') + campo('Começa em', '<input type="month" data-f="mes_inicio" value="' + esc(f.mes_inicio || '') + '">', 'Mês do 1º da lista') + '</div>';
    h += campo('Categoria', '<select data-f="categoria_id">' + opcoesCat(f.categoria_id || 'cat-assinaturas') + '</select>');
    h += '<div class="sec-t"><b>Ordem de quem paga</b> <small style="color:var(--suave)">— um por mês, e recomeça</small></div><div class="lista" id="seqRodizio">' + (seq.length ? seq.map(function (q, i) {
      var mesQ = f.mes_inicio ? E.mesAdd(f.mes_inicio, i) : '';
      return '<div class="linha"><span class="meio"><span class="n">' + (i + 1) + '. ' + esc(q === 'eu' ? 'Eu' : (porId('pessoas', q) || { nome: '?' }).nome) + '</span><span class="s">' + (mesQ ? 'primeira vez: ' + E.mesBR(mesQ) : '') + '</span></span>' +
        '<button type="button" class="icone" data-a="rodSobe" data-i="' + i + '" aria-label="Subir"' + (i ? '' : ' disabled') + '>↑</button><button type="button" class="icone" data-a="rodTira" data-i="' + i + '" aria-label="Tirar">×</button></div>';
    }).join('') : '<div class="vazio" style="padding:8px">Ninguém ainda.</div>') + '</div>';
    var ja = {}; seq.forEach(function (q) { ja[q] = 1; });
    h += '<select data-rodadd="1"><option value="">+ Adicionar à ordem…</option>' + (ja.eu ? '' : '<option value="eu">Eu</option>') + pessoasL().filter(function (p) { return !ja[p.id]; }).map(function (p) { return '<option value="' + esc(p.id) + '">' + esc(p.nome) + '</option>'; }).join('') + '</select>';
    if (seq.length && f.mes_inicio) {
      var r0 = { sequencia: JSON.stringify(seq), mes_inicio: f.mes_inicio }, m0 = E.mesDe(hoje());
      h += '<div class="calc" id="proxRodizio">' + [0, 1, 2, 3, 4, 5].map(function (k) { var m = E.mesAdd(m0, k), q = E.turnoRodizio(r0, m); return q ? '<span>' + E.mesBR(m).slice(0, 3) + ' <b>' + esc(nomeQuem(q)) + '</b></span>' : ''; }).filter(Boolean).join(' · ') + '</div>';
    }
    h += campo('Situação', seg('ativo', f.ativo === false || f.ativo === 'false' || f.ativo === 'nao' ? 'nao' : 'sim', [['sim', 'Ativo'], ['nao', 'Parado']]));
    h += '<button class="btn lin" data-a="salvarRodizio" id="btnSalvar">Salvar</button>' + botaoExcluir('rodizios');
    return h;
  }
  /* ---------------- Leva 5.2: bolão / vaquinha ---------------- */
  function boloesAbertos() { return vivos('boloes').filter(function (b) { return !E.bool(b.encerrado); }); }
  function linhaBolao(r) {
    var b = r.bolao, sub = [E.dataBR(b.data).slice(0, 5), 'arrecadou ' + brl(r.arrecadado), 'pagou ' + brl(r.pago), r.faltam.length ? r.faltam.length + ' falta' + (r.faltam.length > 1 ? 'm' : '') + ' pagar' : '', E.bool(b.encerrado) ? 'encerrado' : ''].filter(Boolean).join(' · ');
    return linha(esc(b.nome || 'Bolão'), esc(sub), (r.cota < 0 ? '+' : '') + brl(Math.abs(r.cota)), 'data-a="verBolao" data-id="' + esc(b.id) + '"', r.cota < 0 ? 'pos' : '');
  }
  function blocoBoloes() {
    var bs = E.boloes(S.db);
    var h = '<div class="sec-t" style="display:flex;justify-content:space-between;align-items:center;margin-top:6px"><b>Bolões e vaquinhas</b><button class="btn sec peq" data-a="novoBolao">+ Bolão</button></div>';
    if (!bs.length) return h + '<small style="color:var(--suave);font-size:12px">Junte o dinheiro da galera e o pagamento do jogo num bolão: só a sua cota conta como gasto. Dá para marcar ao importar o extrato.</small>';
    return h + '<div class="lista" id="listaBoloes">' + bs.map(linhaBolao).join('') + '</div><small style="color:var(--suave);font-size:12px">À direita: a sua cota (o que saiu do seu bolso).</small>';
  }
  function folhaBolao() {
    var f = st.f, h = cabFolha(f.id ? 'Bolão' : 'Novo bolão'), r = f.id ? E.resumoBolao(S.db, f.id) : null;
    var pagouPor = {}; if (r) r.participantes.forEach(function (p) { pagouPor[p.pessoa_id] = p.pagou; });
    if (r) {
      (r.movimentos || []).forEach(function (m) { if (m.valor > 0 && m.pessoa_id && pagouPor[m.pessoa_id] == null) pagouPor[m.pessoa_id] = E.r2((pagouPor[m.pessoa_id] || 0) + E.valorMovBRL(S.db, m)); });
      h += '<div class="mini tres" id="resumoBolao" style="margin-bottom:4px"><div><small>Arrecadou</small><b class="num">' + brl(r.arrecadado) + '</b></div><div><small>Pagou o jogo</small><b class="num">' + brl(r.pago) + '</b></div><div><small>Sua cota</small><b class="num">' + brl(r.cota) + '</b></div></div>';
    }
    h += campo('Nome', inTxt('nome', 'Ex.: Mega da Virada'));
    h += '<div class="lado">' + campo('Data', inData('data')) + campo('Categoria da sua cota', '<select data-f="categoria_id">' + opcoesCat(f.categoria_id || 'cat-apostas') + '</select>') + '</div>';
    var ps = pessoasL(), parts = f.parts || [], ja = {};
    parts.forEach(function (p) { ja[p.pessoa_id] = 1; });
    h += '<div class="sec-t"><b>Quem participa</b> <small style="color:var(--suave)">— quem não pagou aparece em Me devem</small></div>';
    h += '<div class="lista" id="partsBolao">' + (parts.length ? parts.map(function (p, i) {
      var pe = porId('pessoas', p.pessoa_id) || { nome: '?' }, pg = pagouPor[p.pessoa_id] || 0, falta = Math.max(0, E.num(p.valor) - pg);
      return '<div class="linha" style="gap:8px"><span class="meio"><span class="n">' + esc(pe.nome) + '</span><span class="s">' + (pg ? 'pagou ' + brl(pg) : 'ainda não pagou') + (falta > 0.009 ? ' · falta ' + brl(falta) : ' · ok') + '</span></span>' +
        '<input class="num" style="width:96px" inputmode="decimal" data-bparv="' + i + '" value="' + esc(p.valor ? brl(p.valor) : '') + '" aria-label="Cota de ' + esc(pe.nome) + '"><button type="button" class="icone" data-a="bolaoTira" data-i="' + i + '" aria-label="Tirar">×</button></div>';
    }).join('') : '<div class="vazio" style="padding:8px">Ninguém ainda.</div>') + '</div>';
    h += '<div class="lado"><select data-bpes="1"><option value="">+ Adicionar pessoa…</option>' + ps.filter(function (p) { return !ja[p.id]; }).map(function (p) { return '<option value="' + esc(p.id) + '">' + esc(p.nome) + '</option>'; }).join('') + '</select>' +
      '<input class="num" inputmode="decimal" data-bcota="1" placeholder="Cota (ex.: 15,00)" value="' + esc(f.cota_txt || '') + '"></div>';
    h += '<div class="acoes"><button type="button" class="btn sec peq" data-a="bolaoCotaTodos">Mesma cota para todos</button>' + (r && r.movimentos.some(function (m) { return m.valor > 0 && m.pessoa_id && !ja[m.pessoa_id]; }) ? '<button type="button" class="btn sec peq" data-a="bolaoPagantes">Pôr quem já mandou PIX</button>' : '') + '</div>';
    if (r && r.movimentos.length) h += '<div class="sec-t"><b>Lançamentos do extrato</b></div><div class="lista" id="movsBolao">' + r.movimentos.map(function (m) {
      var pe = m.pessoa_id ? porId('pessoas', m.pessoa_id) : null;
      return linha(esc(pe ? pe.nome : (m.detalhe || m.descricao)), esc(E.dataBR(m.data).slice(0, 5) + ' · ' + m.descricao), (m.valor > 0 ? '+' : '') + brl(m.valor), '', m.valor > 0 ? 'pos' : '');
    }).join('') + '</div>';
    h += campo('Situação', seg('encerrado', (f.encerrado === 'sim' || (f.encerrado !== 'nao' && E.bool(f.encerrado))) ? 'sim' : 'nao', [['nao', 'Aberto'], ['sim', 'Encerrado']]));
    h += campo('Observação', inTxt('obs', 'Ex.: 3 jogos de 15 dezenas'));
    h += '<button class="btn lin" data-a="salvarBolao" id="btnSalvar">Salvar</button>' + botaoExcluir('boloes');
    return h;
  }
  /* ---------------- Leva 5: extrato da conta (PDF) ---------------- */
  function desdeControle() { var b = E.dataBase(S.db); return b ? b + '-01' : ''; }
  function titular() { return String(cfg().titular || 'Denilson Vargas Lima'); }
  function digitos(s) { return String(s || '').replace(/\D/g, ''); }
  function contaDoExtrato(l) {
    var n = digitos(l.conta), cs = vivos('contas');
    var porNum = cs.find(function (c) { var d = digitos(c.numero); return d && n && d.length >= 4 && (d === n || n.indexOf(d) >= 0 || d.indexOf(n) >= 0); });
    if (porNum) return porNum;
    var nome = String(l.bancoNome || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), apel = { 'banco do brasil': /banco do brasil|\bbb\b/, 'mercado pago': /mercado ?pago|\bmp\b/ }[nome] || new RegExp(nome.split(' ')[0]);
    var porNome = cs.filter(function (c) { return apel.test(String((c.banco || '') + ' ' + (c.apelido || '')).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')); });
    return porNome.length === 1 ? porNome[0] : null;
  }
  /** Conta com o saldo do extrato, na moeda dele (a Wise manda um extrato por moeda). */
  function contaComSaldo(ct, l) {
    var v = l.saldoAtual != null ? l.saldoAtual : l.saldoFinal, moeda = l.moeda || 'BRL', principal = ct.moeda || 'BRL';
    if (v == null) return null;
    if (moeda === principal) return Object.assign({}, ct, { saldo: v, saldo_em: l.ate, negativo_desde: v < 0 ? ct.negativo_desde || l.ate : '' });
    var lista = []; try { lista = JSON.parse(ct.saldos_moedas || '[]') || []; } catch (e) { lista = []; }
    var it = lista.find(function (x) { return x && x.moeda === moeda; });
    if (it) { if (E.r2(it.valor) === E.r2(v)) return null; it.valor = v; } else { if (!v) return null; lista.push({ moeda: moeda, valor: v }); }
    return Object.assign({}, ct, { saldos_moedas: JSON.stringify(lista) });
  }
  function fmtExt(v, l) { return v == null ? '—' : (l.moeda && l.moeda !== 'BRL' ? E.fmtMoeda(v, l.moeda) : brl(v)); }
  function escolhaMov(it, s) {
    return { tipo: s.tipo, categoria_id: s.categoria_id || '', pessoa_id: s.pessoa_id || '', cartao_id: s.cartao_id || '', fatura_mes: s.fatura_mes || '', bolao_id: '', investimento_id: s.investimento_id || '', invest_dono: 'eu', fantasia: s.fantasia || '', obs: '', ignorar: false, fonte: s.fonte, contra: s.contra, ir_tipo: '', ir_prestador: '', ir_doc: '', ir_beneficiario: '' };
  }
  function abrirExtrato(l, arqNome, contaId, compartilhado) {
    var alvo = contaDoExtrato(l), cid = alvo ? alvo.id : (contaId || (vivos('contas')[0] || {}).id || '');
    st.ext = { leitura: l, conta_id: cid, esc: l.itens.map(function (it) {
      var e = escolhaMov(it, E.sugerirMov(S.db, it, titular())), rc = it.valor < 0 ? E.recorrenteDe(S.db, it.descricao + ' ' + (it.detalhe || ''), cid) : null;   // Leva 5.3: débito de recorrente
      if (rc && !rc.cartao_id) { e.tipo = 'gasto'; e.categoria_id = rc.categoria_id || e.categoria_id; e.fantasia = e.fantasia || rc.nome; if (rc.ir_tipo) { e.ir_tipo = rc.ir_tipo; e.ir_prestador = rc.ir_prestador || ''; e.ir_doc = rc.ir_doc || ''; e.ir_beneficiario = 'Eu'; } }
      return e; }), aberto: -1, filtro: 'todas', arquivo: arqNome, semConta: !alvo, compartilhado: !!compartilhado };
    var rp = repetidosExt();
    Object.keys(rp).forEach(function (ix) { var m = rp[ix].mov, e = st.ext.esc[+ix]; ['tipo', 'categoria_id', 'pessoa_id', 'cartao_id', 'fatura_mes', 'bolao_id', 'fantasia', 'obs'].forEach(function (k) { e[k] = m[k] || ''; }); });
    ir('extrato');
  }
  function importarExtrato(arq, contaId) {
    if (!ehPdf(arq)) { lerComIA(arq, 'extrato'); return; }
    st.lendoExtrato = true; render();
    arq.arrayBuffer().then(paginasPdf).then(function (pgs) {
      var l = MFImportar.lerExtrato(pgs, desdeControle());
      if (l.erro && !l.imagem) { var f = MFImportar.ler(pgs); if (!f.erro) throw new Error('Este PDF é uma fatura de cartão: importe pela tela do cartão'); }
      if (l.erro) { st.lendoExtrato = false; lerComIA(arq, 'extrato', '', false, l.imagem ? 'PDF sem texto' : 'Banco sem leitor próprio'); return; }
      st.lendoExtrato = false; abrirExtrato(l, arq.name, contaId);
    }).catch(function (e) { st.lendoExtrato = false; toast(e.message || 'Não consegui ler este PDF'); render(); });
  }
  function repetidosExt() {
    var x = st.ext, r = E.movimentosDaImportacao(S.db, x.conta_id, x.leitura, x.esc.map(function () { return {}; })), m = {};
    r.repetidos.forEach(function (y) { m[y.i] = y; });
    return m;
  }
  var ETQ_MOV = { gasto: '', fatura: 'azul', transferencia: '', pessoa: 'lilas', emprestimo: 'areia', receita: 'verde', salario: 'verde', estorno: 'verde', bolao: 'areia', investimento: 'azul', ignorar: '' };
  function parecidasBolao(i) {
    var x = st.ext, l = x.leitura, it = l.itens[i], rep = repetidosExt();
    return l.itens.map(function (o, j) { return j; }).filter(function (j) {
      var o = l.itens[j], e = x.esc[j];
      return j !== i && !o.antes && !rep[j] && !e.ignorar && o.valor === it.valor && Math.abs(E.diasAte(o.data, it.data)) <= 7 && (e.tipo !== 'bolao' || e.bolao_id !== x.esc[i].bolao_id) && ['receita', 'pessoa', 'estorno', 'bolao'].indexOf(e.tipo) >= 0;
    });
  }
  function telaExtrato() {
    var x = st.ext;
    if (!x) { st.tela = 'cartoes'; return telaCartoes(); }
    var l = x.leitura, rep = repetidosExt(), ct = porId('contas', x.conta_id) || {};
    var html = '<main class="tela"><div class="titulo"><button class="icone" data-a="extVoltar" aria-label="Voltar">' + ic('voltar', 18) + '</button><h1>Importar extrato</h1></div>' + avisoIA(l);
    html += '<section class="total" id="resumoExt"><div><div class="k">' + esc(l.bancoNome) + ' · ' + (l.modelo === 'consolidado' ? 'extrato mensal' : 'extrato do app') + ' · ' + E.dataBR(l.de) + ' a ' + E.dataBR(l.ate) + '</div><div class="v num">' + fmtExt(l.saldoAtual != null ? l.saldoAtual : l.saldoFinal, l) + '</div></div>' +
      '<div class="mini tres"><div><small>Saldo inicial</small><b class="num">' + fmtExt(l.saldoInicial, l) + '</b></div><div><small>Entradas</small><b class="num">' + fmtExt(l.entradas, l) + '</b></div><div><small>Saídas</small><b class="num">' + fmtExt(l.saidas, l) + '</b></div></div></section>';
    if (l.rendimentos && l.saldoAtual != null) html += '<div class="aviso" id="rendWise"><span>O saldo de ' + fmtExt(l.saldoAtual, l) + ' inclui ' + fmtExt(l.rendimentos, l) + ' de rendimento do investimento, que não aparece nos lançamentos.</span></div>';
    html += l.confere ? '<div class="aviso verde" id="confereExt"><span>Confere: saldo inicial + movimentos = saldo final.</span></div>'
      : '<div class="aviso vermelho" id="confereExt"><span>Diferença de <b>' + fmtExt(l.diferenca, l) + '</b> entre os movimentos e o saldo final. Confira antes de importar.</span></div>';
    var antes = l.itens.filter(function (it) { return it.antes; }).length;
    if (l.desde) html += '<div class="aviso ambar" id="trava"><span>Só entram lançamentos a partir de <b>' + E.dataBR(l.desde) + '</b> (início do controle).' + (antes ? ' ' + antes + ' anterior' + (antes > 1 ? 'es ficam' : ' fica') + ' de fora.' : '') + '</span></div>';
    else html += '<div class="aviso" id="trava"><span>Sem início do controle definido: entram todos os lançamentos. Defina em Mais › Início do controle.</span></div>';
    if (x.semConta) html += '<div class="aviso ambar" id="escolhaConta"><span>Não achei a conta ' + esc(l.conta || '') + ' no app. Escolha abaixo de qual conta é este extrato' + (vivos('contas').length ? '' : ' (cadastre a conta antes)') + '.</span></div>';
    html += campo('Conta', '<div class="chips" id="extConta">' + vivos('contas').map(function (c) { return '<button type="button" class="chip ' + (c.id === x.conta_id ? 'on' : '') + '" data-a="extConta" data-v="' + esc(c.id) + '">' + esc(c.apelido || c.banco) + (c.numero ? ' ' + esc(c.numero) : '') + '</button>'; }).join('') + '</div>');
    var idx = l.itens.map(function (it, i) { return i; }).filter(function (i) { return !l.itens[i].antes; });
    var n = { todas: 0, semcat: 0, pessoa: 0, fatura: 0, fora: 0 };
    idx.forEach(function (i) { var e = x.esc[i]; n.todas++; if (e.ignorar || e.tipo === 'ignorar' || e.tipo === 'transferencia') n.fora++; else { if (e.tipo === 'gasto' && !e.categoria_id) n.semcat++; if (e.tipo === 'pessoa') n.pessoa++; if (e.tipo === 'fatura') n.fatura++; } });
    html += '<div class="chips" id="extFiltro">' + [['todas', 'Todos'], ['semcat', 'Gasto sem categoria'], ['pessoa', 'Pessoas'], ['fatura', 'Faturas'], ['fora', 'Fora da conta']].map(function (f) {
      return '<button class="chip ' + (x.filtro === f[0] ? 'on' : '') + '" data-a="extFiltro" data-v="' + f[0] + '">' + f[1] + ' (' + n[f[0]] + ')</button>'; }).join('') + '</div>';
    var vis = idx.filter(function (i) { var e = x.esc[i]; return x.filtro === 'todas' || (x.filtro === 'fora' ? (e.ignorar || e.tipo === 'ignorar' || e.tipo === 'transferencia') : !e.ignorar && (x.filtro === 'semcat' ? e.tipo === 'gasto' && !e.categoria_id : e.tipo === x.filtro)); });
    var ps = pessoasL(), cs = cartoesCredito();
    html += '<div class="lista" id="listaExt">' + vis.map(function (i) {
      var it = l.itens[i], e = x.esc[i], r0 = rep[i];
      var tags = (e.ignorar ? '<span class="etq">não importar</span>' : '<span class="etq ' + ETQ_MOV[e.tipo] + '">' + esc(E.TIPOS_MOV[e.tipo]) + '</span>' + (e.tipo === 'gasto' || e.tipo === 'receita' || e.tipo === 'estorno' ? etqCat(e.categoria_id) : '') + (e.tipo === 'pessoa' || (e.tipo === 'bolao' && e.pessoa_id) ? etqPessoa(e.pessoa_id) : '') + (e.tipo === 'bolao' && e.bolao_id ? '<span class="etq areia">' + esc((porId('boloes', e.bolao_id) || {}).nome || 'bolão') + '</span>' : '') +
        (e.tipo === 'fatura' && e.cartao_id ? '<span class="etq azul">' + esc((porId('cartoes', e.cartao_id) || {}).nome || '') + ' ' + esc(E.mesBR(e.fatura_mes)) + '</span>' : '') + (e.ir_tipo ? '<span class="etq verde">IR</span>' : '') + (e.fonte === 'aprendido' ? '<span class="etq">aprendido</span>' : '')) + (r0 ? '<span class="etq verde">✓ já no app</span>' : '');
      var sub = [E.dataBR(it.data).slice(0, 5), e.fantasia ? it.descricao : '', it.detalhe, e.obs ? '“' + e.obs + '”' : ''].filter(Boolean).join(' · ');
      var h = '<button class="linha imp' + (e.ignorar ? ' apagada' : '') + (r0 ? ' repetida' : '') + '" data-a="extAbre" data-i="' + i + '"><span class="meio"><span class="n">' + esc(e.fantasia || it.descricao) + '</span><span class="s">' + esc(sub) + '</span><span class="etiquetas">' + tags + '</span></span><span class="v num' + (it.valor > 0 ? ' pos' : '') + '">' + (it.valor > 0 ? '+' : '') + fmtExt(it.valor, l) + '</span></button>';
      if (x.aberto !== i) return h;
      if (r0) return h + '<div class="cinza editorImp" id="editorExt"><span>✓ Este lançamento já foi importado (' + esc(E.TIPOS_MOV[r0.mov.tipo] || '') + ').</span></div>';
      var t = e.tipo, ops = Object.keys(E.TIPOS_MOV).filter(function (k) { return k !== 'ignorar'; }).map(function (k) { return '<option value="' + k + '"' + (k === t ? ' selected' : '') + '>' + esc(E.TIPOS_MOV[k]) + '</option>'; }).join('');
      var mesmo = idx.filter(function (j) { return j !== i && x.esc[j].contra && x.esc[j].contra === e.contra && !rep[j]; }).length;
      h += '<div class="cinza editorImp" id="editorExt" style="display:flex;flex-direction:column;gap:10px">' +
        campo('O que é', '<select data-exttipo="' + i + '">' + ops + '</select>', { transferencia: 'Não conta como gasto nem receita.', salario: 'O salário já entra pelo holerite: não conta de novo.', emprestimo: 'A parcela já está no comprometido do mês.', pessoa: it.valor > 0 ? 'Abate do que a pessoa te deve.' : 'Entra como empréstimo seu para a pessoa.', fatura: 'Marca a fatura como paga. Não conta de novo.', bolao: it.valor > 0 ? 'Dinheiro da galera: não é receita, abate do bolão.' : 'Pagamento do jogo: só a sua cota fica como gasto.' }[t] || '') +
        (t === 'gasto' || t === 'receita' || t === 'estorno' ? campo('Categoria', '<select data-extcat="' + i + '">' + opcoesCat(e.categoria_id) + '</select>') : '') +
        (t === 'pessoa' ? campo('Pessoa', '<select data-extpes="' + i + '"><option value="">Escolha…</option>' + ps.map(function (p) { return '<option value="' + esc(p.id) + '"' + (p.id === e.pessoa_id ? ' selected' : '') + '>' + esc(p.nome) + '</option>'; }).join('') + '<option value="__nova">+ Nova pessoa…</option></select>') +
          (x.novaPessoa === i ? '<div class="lado"><input id="novaPessoaExt" data-extnova="1" placeholder="Nome da pessoa" autocomplete="off" value="' + esc(x.nomeNova || it.detalhe || '') + '"><button class="btn peq" data-a="extCriaPessoa" data-i="' + i + '">Criar</button></div>' : '') : '') +
        (t === 'fatura' ? '<div class="lado">' + campo('Cartão', '<select data-extcartao="' + i + '"><option value="">Escolha…</option>' + cs.map(function (c) { return '<option value="' + esc(c.id) + '"' + (c.id === e.cartao_id ? ' selected' : '') + '>' + esc(c.nome) + (c.final ? ' ' + esc(c.final) : '') + '</option>'; }).join('') + '</select>') +
          campo('Fatura de', '<input type="month" data-extfatmes="' + i + '" value="' + esc(e.fatura_mes || E.mesDe(it.data)) + '">') + '</div>' : '') +
        (t === 'bolao' ? campo('Bolão', '<select data-extbolao="' + i + '"><option value="">Escolha…</option>' + vivos('boloes').filter(function (b) { return !E.bool(b.encerrado) || b.id === e.bolao_id; }).map(function (b) { return '<option value="' + esc(b.id) + '"' + (b.id === e.bolao_id ? ' selected' : '') + '>' + esc(b.nome) + '</option>'; }).join('') + '<option value="__novo">+ Novo bolão…</option></select>') +
          (x.novoBolao === i ? '<div class="lado"><input id="novoBolaoExt" data-extnovob="1" placeholder="Ex.: Mega da Virada" autocomplete="off" value="' + esc(x.nomeBolao || '') + '"><button class="btn peq" data-a="extCriaBolao" data-i="' + i + '">Criar</button></div>' : '') +
          (it.valor > 0 ? campo('Quem mandou', '<select data-extpes="' + i + '"><option value="">Não sei / não cadastrada</option>' + ps.map(function (p) { return '<option value="' + esc(p.id) + '"' + (p.id === e.pessoa_id ? ' selected' : '') + '>' + esc(p.nome) + '</option>'; }).join('') + '<option value="__nova">+ Nova pessoa…</option></select>', 'Com a pessoa, o bolão sabe quem já pagou') +
            (x.novaPessoa === i ? '<div class="lado"><input id="novaPessoaExt" data-extnova="1" placeholder="Nome da pessoa" autocomplete="off" value="' + esc(x.nomeNova || it.detalhe || '') + '"><button class="btn peq" data-a="extCriaPessoa" data-i="' + i + '">Criar</button></div>' : '') : '') : '') +
        (t === 'investimento' ? '<div class="lado">' + campo('Aplicação', '<select data-extinv="' + i + '"><option value="">Escolha…</option>' + vivos('investimentos').filter(function (x) { return !E.bool(x.encerrado); }).map(function (x) { return '<option value="' + esc(x.id) + '"' + (x.id === e.investimento_id ? ' selected' : '') + '>' + esc(x.nome) + '</option>'; }).join('') + '</select>', it.valor < 0 ? 'Saída da conta = aplicação' : 'Entrada na conta = resgate') +
          campo('De quem é', '<select data-extinvdono="' + i + '">' + opcoesDono(e.invest_dono || 'eu') + '</select>') + '</div>' : '') +
        campo('Nome fantasia', '<input data-extfant="' + i + '" placeholder="' + esc(it.detalhe || it.descricao) + '" autocomplete="off" value="' + esc(e.fantasia || '') + '">') +
        (t === 'gasto' ? '<div class="lado">' + campo('Vai para o IR?', '<select data-extir="' + i + '">' + opcoesIR(e.ir_tipo) + '</select>') + (e.ir_tipo ? campo('CPF/CNPJ do prestador', '<input data-extirdoc="' + i + '" inputmode="numeric" placeholder="Só números" value="' + esc(e.ir_doc || '') + '">') : '<span></span>') + '</div>' +
          (e.ir_tipo ? campo('Quem prestou o serviço', '<input data-extirprest="' + i + '" placeholder="Nome ou razão social" value="' + esc(e.ir_prestador || it.detalhe || '') + '">') : '') : '') +
        campo('Observação', '<input data-extobs="' + i + '" placeholder="Para lembrar" autocomplete="off" value="' + esc(e.obs || '') + '">') +
        '<div class="acoes">' + (t === 'bolao' && e.bolao_id && it.valor > 0 && parecidasBolao(i).length ? '<button class="btn sec peq" data-a="extBolaoIgual" data-i="' + i + '">Pôr no bolão as outras ' + parecidasBolao(i).length + ' entradas de ' + brl(it.valor) + ' destes dias</button>' : '') + (mesmo ? '<button class="btn sec peq" data-a="extMesmo" data-i="' + i + '">Fazer igual nos outros ' + mesmo + ' de ' + esc(e.contra) + '</button>' : '') +
        '<button class="btn sec peq" data-a="extIgnorar" data-i="' + i + '">' + (e.ignorar ? 'Voltar a importar' : 'Não importar esta linha') + '</button></div></div>';
      return h;
    }).join('') + (vis.length ? '' : '<div class="vazio">Nada neste filtro.</div>') + '</div>';
    var novos = idx.filter(function (i) { return !x.esc[i].ignorar && !rep[i]; }).length;
    html += '<button class="btn lin" data-a="extSalvar" id="btnImportarExt"' + (x.conta_id ? '' : ' disabled') + '>' + (novos ? 'Importar ' + novos + ' lançamento' + (novos > 1 ? 's' : '') : 'Nada novo · atualizar saldo da conta') + (l.confere || !novos ? '' : ' mesmo assim') + '</button>';
    return html + '</main>';
  }
  function aprenderMov(e) {
    if (!e.contra) return;
    var r = vivos('regras').find(function (y) { return y.loja === e.contra; });
    var nv = { mov_tipo: e.tipo, categoria_id: e.categoria_id || '', pessoa_id: e.tipo === 'pessoa' ? e.pessoa_id || '' : '', fantasia: e.fantasia || (r ? r.fantasia || '' : '') };
    if (r && r.mov_tipo === nv.mov_tipo && (r.categoria_id || '') === nv.categoria_id && (r.pessoa_id || '') === nv.pessoa_id && (r.fantasia || '') === nv.fantasia) return;
    S.salvar('regras', Object.assign({ id: r ? r.id : S.novoId('rg'), loja: e.contra }, r ? { ir_tipo: r.ir_tipo || '', ir_prestador: r.ir_prestador || '', ir_doc: r.ir_doc || '' } : {}, nv));
  }
  function repetidasImp() {
    var im = st.imp, r = E.compraDaImportacao(S.db, im.cartao_id, im.leitura, im.esc.map(function () { return {}; })), m = {};
    r.repetidas.forEach(function (x) { m[x.i] = x; });
    return m;
  }
  function impAnterior(cartaoId, mes) {   // Leva 8.3.2: importação anterior (não desfeita) da mesma fatura
    return vivos('importacoes').filter(function (x) { return x.cartao_id && x.cartao_id === cartaoId && x.mes === mes && !E.valida(String(x.estornada_em || '').slice(0, 10)) && E.num(x.novas) > 0; })
      .sort(function (a, b) { return criadoEm(b) - criadoEm(a); })[0] || null;
  }
  function telaImportar() {
    var im = st.imp;
    if (!im) { st.tela = 'cartoes'; return telaCartoes(); }
    var l = im.leitura, rep = repetidasImp(), c = porId('cartoes', im.cartao_id) || {};
    var html = '<main class="tela"><div class="titulo"><button class="icone" data-a="impVoltar" aria-label="Voltar">' + ic('voltar', 18) + '</button><h1>Importar fatura</h1></div>' + avisoIA(l);
    html += '<section class="total" id="resumoImp"><div><div class="k">' + esc(l.bancoNome) + ' · vence ' + E.dataBR(l.vencimento) + ' · fatura ' + E.mesBR(l.mes) + '</div><div class="v num">' + brl(l.total) + '</div></div>' +
      '<div class="mini"><div><small>Soma das linhas</small><b class="num">' + brl(l.soma) + '</b></div><div><small>Cartões na fatura</small><b>' + (l.finais.length ? l.finais.join(', ') : '—') + '</b></div></div></section>';
    if (l.pagoAnterior > 0) html += '<div class="aviso" id="pagoAnterior"><span>Pagamento da fatura anterior: <b>' + brl(l.pagoAnterior) + '</b>' + (E.fatura(S.db, im.cartao_id, E.mesAdd(l.mes, -1), hoje()).total > 0 ? ' — a fatura de ' + E.mesBR(E.mesAdd(l.mes, -1)) + ' fica marcada como paga.' : ' (fica de fora: não é lançamento).') + '</span></div>';
    html += '<!--jaImp-->';
    html += l.confere ? '<div class="aviso verde" id="confere"><span>Confere com o total da fatura.</span></div>'
      : '<div class="aviso vermelho" id="confere"><span>Diferença de <b>' + brl(l.diferenca) + '</b> entre a soma das linhas e o total. Confira antes de importar.</span></div>';
    if (im.compartilhado) html += '<div class="aviso ambar" id="escolhaCartao"><span>Não reconheci o cartão pelo final' + (l.finais.length ? ' (' + esc(l.finais.join(', ')) + ')' : '') + '. Escolha abaixo de qual cartão é esta fatura.</span></div>';
    html += campo('Cartão', '<div class="chips" id="impCartao">' + cartoesCredito().map(function (k) { return '<button type="button" class="chip ' + (k.id === im.cartao_id ? 'on' : '') + '" data-a="impCartao" data-v="' + esc(k.id) + '">' + esc(k.nome) + (k.final ? ' ' + esc(k.final) : '') + '</button>'; }).join('') + '</div>');
    var n = { todas: 0, semcat: 0, pessoa: 0, ignoradas: 0 };
    l.itens.forEach(function (it, i) { var e = im.esc[i]; n.todas++; if (e.ignorar) n.ignoradas++; else { if (!e.categoria_id) n.semcat++; if (e.pessoa_id) n.pessoa++; } });
    html += '<div class="chips" id="impFiltro">' + [['todas', 'Todas'], ['semcat', 'Sem categoria'], ['pessoa', 'De outra pessoa'], ['ignoradas', 'Ignoradas']].map(function (x) {
      return '<button class="chip ' + (im.filtro === x[0] ? 'on' : '') + '" data-a="impFiltro" data-v="' + x[0] + '">' + x[1] + ' (' + n[x[0]] + ')</button>'; }).join('') + '</div>';
    var grupos = {}, ordem = [];
    l.itens.forEach(function (it, i) { var f = it.final || ''; if (!grupos[f]) { grupos[f] = []; ordem.push(f); } grupos[f].push(i); });
    var ps = pessoasL(), opPes = function (sel) { return '<option value="">Minha</option>' + ps.map(function (p) { return '<option value="' + esc(p.id) + '"' + (p.id === sel ? ' selected' : '') + '>' + esc(p.nome) + '</option>'; }).join('') + '<option value="__nova">+ Nova pessoa…</option>'; };
    html += '<div id="listaImp" style="display:flex;flex-direction:column;gap:12px">';
    ordem.forEach(function (f) {
      var idx = grupos[f].filter(function (i) { var e = im.esc[i]; return im.filtro === 'todas' || (im.filtro === 'ignoradas' ? e.ignorar : !e.ignorar && (im.filtro === 'semcat' ? !e.categoria_id : !!e.pessoa_id)); });
      if (!idx.length) return;
      var sub = grupos[f].reduce(function (s, i) { return s + (im.esc[i].ignorar ? 0 : l.itens[i].valor); }, 0);
      html += '<div class="secao"><span class="lbl">' + (f ? 'Cartão final ' + esc(f) : 'Lançamentos') + ' · ' + brl(sub) + '</span>' +
        '<select data-impfinal="' + esc(f) + '" aria-label="De quem é tudo deste cartão" style="height:32px;border-radius:9px;border:1px solid var(--linha2);font-size:12.5px;max-width:46%"><option value="">Tudo deste cartão é de…</option>' + opPes('').replace('<option value="">Minha</option>', '<option value="__meu">Meu</option>') + '</select></div>';
      html += '<div class="lista">' + idx.map(function (i) {
        var it = l.itens[i], e = im.esc[i];
        var subl = [e.obs ? '“' + e.obs + '”' : '', it.data ? E.dataBR(it.data).slice(0, 5) : '', it.de > 1 ? it.n + '/' + it.de : '', it.moeda ? E.fmtMoeda(it.valor_moeda, it.moeda) : '', { credito: 'crédito', encargo: 'encargo', anuidade: 'anuidade', saldo: 'saldo anterior · fora dos gastos' }[it.tipo] || ''].filter(Boolean).join(' · ');
        var rtOk = e.rateio && E.rateioValido(partesRat(e.rateio), Math.abs(it.valor), 1);
        var tags = (e.ignorar ? '<span class="etq">ignorada</span>' : (rtOk ? rtOk.map(function (p) { return etqCat(p.categoria_id); }).join('') : etqCat(e.categoria_id)) + etqPessoa(e.pessoa_id) + (e.extras || []).map(function (x) { return etqPessoa(x.pessoa_id); }).join('') + (e.pessoa_id && E.num(e.pessoa_pct) !== 100 ? '<span class="etq lilas">' + ((e.pessoa_modo || 'valor') === 'valor' ? brl(Math.abs(it.valor) * e.pessoa_pct / 100) : E.pct(e.pessoa_pct) + '%') + '</span>' : '')) + (e.ir_tipo && !e.ignorar ? '<span class="etq verde">IR · ' + esc(E.TIPOS_IR[e.ir_tipo].split(' ')[0]) + '</span>' : '') + (rep[i] ? (rep[i].confere ? '<span class="etq verde">✓ já no app · confere</span>' : '<span class="etq areia">já no app · valor diferente</span>') : '');
        var h = '<button class="linha imp' + (e.ignorar ? ' apagada' : '') + (rep[i] ? ' repetida' : '') + '" data-a="impAbre" data-i="' + i + '"><span class="meio"><span class="n">' + esc(e.fantasia || it.descricao) + (e.fantasia ? ' <small style="color:var(--cinza);font-weight:400">' + esc(it.descricao) + '</small>' : '') + '</span><span class="s">' + esc(subl) + '</span>' + (tags ? '<span class="etiquetas">' + tags + '</span>' : '') + '</span><span class="v num' + (it.valor < 0 ? ' pos' : '') + '">' + brl(it.valor) + '</span></button>';
        if (im.aberto === i) {
          var loja = E.chaveLoja(it.descricao), iguais = l.itens.filter(function (x, j) { return j !== i && E.chaveLoja(x.descricao) === loja; }).length;
          if (rep[i]) {
            var k0 = rep[i].compra;
            h += '<div class="cinza editorImp" id="editorImp" style="display:flex;flex-direction:column;gap:8px"><span>' + (rep[i].confere ? '✓ Já está no app e o valor confere' : 'Já está no app, mas o valor no app é <b>' + brl(rep[i].noApp || 0) + '</b>') + '.</span>' +
              '<span style="font-size:13px;color:var(--suave)">' + [catPorId(k0.categoria_id) ? catPorId(k0.categoria_id).nome : 'sem categoria', E.partesPessoas(k0).map(function (p) { return (porId('pessoas', p.pessoa_id) || {}).nome; }).filter(Boolean).join(' + ')].filter(Boolean).map(esc).join(' · ') + '</span>' +
              '<div class="acoes"><button class="btn sec peq" data-a="editCompra" data-id="' + esc(k0.id) + '">Abrir a compra</button></div></div>';
            return h;
          }
          // Leva 10.1: editor em blocos — nome · categoria · de quem é · imposto de renda · observação
          var sec = function (tit, corpo, extra, id) { return '<section class="ed-sec"' + (id ? ' id="' + id + '"' : '') + '><div class="ed-tit"><span>' + tit + '</span>' + (extra || '') + '</div>' + corpo + '</section>'; };
          var segCat = '<div class="seg mini"><button type="button" class="' + (e.rateio ? '' : 'on') + '" data-a="rtDesligar" data-c="' + i + '">Uma</button><button type="button" class="' + (e.rateio ? 'on' : '') + '" data-a="rtLigar" data-c="' + i + '">Dividir</button></div>';
          h += '<div class="editorImp ed2" id="editorImp">' +
            sec('Nome', '<input data-impfant="' + i + '" placeholder="' + esc(it.descricao) + '" autocomplete="off" value="' + esc(e.fantasia || '') + '"><small class="ed-dica">Como você reconhece a loja · vale para as próximas compras dela</small>') +
            sec('Categoria', e.rateio ? htmlRateio(String(i), Math.abs(it.valor)) : '<select data-impcat="' + i + '">' + opcoesCat(e.categoria_id) + '</select>', segCat, 'secCatImp') +
            sec('De quem é', '<select data-imppes="' + i + '">' + opPes(e.pessoa_id) + '</select>' +
            (im.novaPessoa === i ? '<div class="lado"><input id="novaPessoaImp" data-impnova="1" placeholder="Nome da pessoa" autocomplete="off" value="' + esc(im.nomeNova || '') + '"><button class="btn peq" data-a="impCriaPessoa" data-i="' + i + '">Criar</button></div>' : '') +
            (e.pessoa_id ? campo((e.extras && e.extras.length ? 'Parte de ' + esc((porId('pessoas', e.pessoa_id) || {}).nome || 'pessoa') : 'Parte da pessoa'), '<div class="lado parte"><div class="seg">' + [['valor', 'R$'], ['pct', '%']].map(function (o) { return '<button type="button" class="' + ((e.pessoa_modo || 'valor') === o[0] ? 'on' : '') + '" data-a="impModo" data-i="' + i + '" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div>' +
              ((e.pessoa_modo || 'valor') === 'valor'
                ? '<input class="din" data-impval="' + i + '" data-din="1" inputmode="numeric" autocomplete="off" placeholder="' + brl(Math.abs(it.valor)) + '" value="' + esc(e.pessoa_valor_txt || '') + '">'
                : '<input data-imppct="' + i + '" inputmode="decimal" value="' + esc(fmtNum(e.pessoa_pct)) + '">') + '</div>',
              (e.pessoa_modo || 'valor') === 'valor' ? 'Em branco = a linha toda (' + brl(Math.abs(it.valor)) + ')' + (it.de > 1 ? ' · valor de cada parcela' : '') : 'Use 100% se a compra toda for dela') : '') +
            (e.pessoa_id ? (e.extras || []).map(function (x, j) {
              return '<div class="lado rt"><select data-impextp="' + i + ':' + j + '"><option value="">Pessoa…</option>' + pessoasL().map(function (p) { return '<option value="' + esc(p.id) + '"' + (p.id === x.pessoa_id ? ' selected' : '') + '>' + esc(p.nome) + '</option>'; }).join('') + '</select>' +
                '<span class="rtv"><input class="din" data-impextv="' + i + ':' + j + '" data-din="1" inputmode="numeric" autocomplete="off" placeholder="0,00" value="' + esc(x.valor_txt || '') + '"><button type="button" class="x" data-a="impExtTirar" data-i="' + i + '" data-j="' + j + '" aria-label="Tirar">×</button></span></div>';
            }).join('') + '<button type="button" class="btn sec peq" data-a="impExtAdd" data-i="' + i + '" style="align-self:flex-start">+ Dividir com outra pessoa</button>' + (e.extras && e.extras.length ? '<small style="font-size:12px;color:var(--suave)">Sua parte: <b>' + brl(parteMinhaImp(i)) + '</b></small>' : '') : '') + '') +
            sec('Imposto de renda', '<select data-impir="' + i + '">' + opcoesIR(e.ir_tipo) + '</select>' +
              (e.ir_tipo ? '<div class="lado">' + campo('Quem prestou o serviço', '<input data-impirprest="' + i + '" placeholder="Nome ou razão social" value="' + esc(e.ir_prestador || '') + '">') + campo('CPF/CNPJ', '<input data-impirdoc="' + i + '" inputmode="numeric" placeholder="Só números" value="' + esc(e.ir_doc || '') + '">') + '</div>' + (e.rateio ? htmlIrParte(String(i)) : '') : ''), '', 'secIrImp') +
            sec('Observação', '<input data-impobs="' + i + '" placeholder="Para lembrar. Ex.: pneu do carro" autocomplete="off" value="' + esc(e.obs || '') + '">') +
            '<div class="ed-rod">' + (iguais ? '<button class="btn sec peq" data-a="impMesmaLoja" data-i="' + i + '">Fazer igual nas outras ' + iguais + ' de ' + esc(loja || it.descricao) + '</button>' : '<span></span>') +
            '<button class="btn sec peq perigo" data-a="impIgnorar" data-i="' + i + '">' + (e.ignorar ? 'Voltar a importar' : 'Não importar esta linha') + '</button></div></div>';
        }
        return h;
      }).join('') + '</div>';
    });
    html += '</div>';
    var novas = l.itens.filter(function (it, i) { return !im.esc[i].ignorar && !rep[i]; }).length;
    var ja = impAnterior(im.cartao_id, l.mes);   // Leva 8.3.2: essa fatura já foi importada? (aviso fica no topo)
    if (ja) html = html.replace('<!--jaImp-->', '<div class="aviso vermelho" id="avisoJaImportada"><span><b>Esta fatura já foi importada</b> em ' + E.dataBR(diaLocal(criadoEm(ja))) + ' (' + (E.num(ja.novas) || 0) + ' lançamentos). ' +
      (novas ? (novas > 1 ? 'Sobraram ' + novas + ' linhas que não batem' : 'Sobrou 1 linha que não bate') + ' com as de lá — confira se é mesmo novidade antes de importar.' : 'Tudo já está no app; nada vai ser duplicado.') + '</span></div>');
    var conf = ja && novas && st.confirmar === 'reimp';
    html += '<button class="btn lin" data-a="impSalvar" id="btnImportar">' + (novas ? (ja ? (conf ? 'Confirmar: importar ' + novas + ' de novo' : 'Já importada · importar ' + novas + ' mesmo assim') : 'Importar ' + novas + ' lançamento' + (novas > 1 ? 's' : '')) : 'Nada novo · atualizar datas da fatura') + (ja || l.confere || !novas ? '' : ' mesmo assim') + '</button>';
    return html + '</main>';
  }

  function telaCategorias() {   // Leva 8.5: árvore em ordem alfabética + aviso de duplicadas
    var html = '<main class="tela"><div class="titulo"><button class="icone" data-a="ir" data-t="mais" aria-label="Voltar">' + ic('voltar', 18) + '</button><h1>Categorias</h1></div>';
    var dup = E.categoriasDuplicadas(S.db);
    if (dup.length) html += '<div class="aviso ambar" id="avisoDupCat"><b>Categorias repetidas</b><p class="suave" style="margin:4px 0 8px">Juntar passa os lançamentos e as lojas aprendidas para a que fica (a mais usada) e apaga as outras.</p>' +
      dup.map(function (g, i) { var mae = g[0].cat.pai_id ? catPorId(g[0].cat.pai_id) : null;
        return '<div class="duprow"><div><div class="n">' + (mae ? esc(mae.nome) + ' › ' : '') + esc(g[0].cat.nome) + ' <span class="suave">' + g.length + '×</span></div><div class="s">' + g.map(function (x) { return esc(x.cat.nome) + ' (' + x.usos + ' uso' + (x.usos === 1 ? '' : 's') + ')'; }).join(' · ') + '</div></div>' +
          '<button class="btn sec peq" data-a="juntarCats" data-i="' + i + '">' + (st.confirmar === 'juntar' + i ? 'Confirmar' : 'Juntar') + '</button></div>'; }).join('') + '</div>';
    var cs = catsL(), raizes = cs.filter(function (c) { return !c.sub; });
    html += '<div class="lista arvore" id="listaCategorias">' + raizes.map(function (c) {
      var subs = cs.filter(function (x) { return x.sub && x.pai_id === c.id; });
      var nr = vivos('regras').filter(function (r) { return r.categoria_id === c.id; }).length;
      var h = linha('<span class="ponto" style="background:' + c.cor + '"></span>' + esc(c.nome), [subs.length ? subs.length + ' subcategoria' + (subs.length > 1 ? 's' : '') : '', nr ? nr + ' loja' + (nr > 1 ? 's' : '') + ' aprendida' + (nr > 1 ? 's' : '') : ''].filter(Boolean).join(' · '), '›', 'data-a="editCategoria" data-id="' + esc(c.id) + '"');
      subs.forEach(function (f, k) {
        var nrs = vivos('regras').filter(function (r) { return r.categoria_id === f.id; }).length;
        h += linha('<span class="galho">' + (k === subs.length - 1 ? '└' : '├') + '</span>' + esc(f.nome), nrs ? nrs + ' loja' + (nrs > 1 ? 's' : '') + ' aprendida' + (nrs > 1 ? 's' : '') : '', '›', 'data-a="editCategoria" data-id="' + esc(f.id) + '"').replace('class="linha', 'class="linha subcat');
      });
      return h;
    }).join('') + '</div><div class="acoes"><button class="btn sec peq" data-a="novaCategoria">+ Categoria</button></div>';
    return html + '</main>';
  }
  var CORES_CAT = ['#C8803A', '#5E8C3A', '#B5523B', '#3C6E9E', '#4F5D75', '#2E8B7A', '#8A6D3B', '#6B6B9E', '#7A5C99', '#C2577E', '#1F8A9E', '#9E3A3A', '#7D7D7D'];
  function folhaCategoria() {
    var f = st.f, h = cabFolha(f.id ? 'Editar categoria' : 'Nova categoria');
    h += campo('Nome', inTxt('nome', 'Ex.: Mercado'));
    var podePai = !catsL().some(function (x) { return x.pai_id && x.pai_id === f.id; });   // quem tem subcategorias não vira subcategoria
    if (podePai) h += campo('Dentro de (subcategoria)', '<select data-catpai="1"><option value="">É uma categoria principal</option>' + catsL().filter(function (c) { return !c.sub && c.id !== f.id; }).map(function (c) { return '<option value="' + esc(c.id) + '"' + (c.id === f.pai_id ? ' selected' : '') + '>' + esc(c.nome) + '</option>'; }).join('') + '</select>', 'Ex.: Telecomunicação › Celular');
    if (f.id && !f.pai_id) h += '<button type="button" class="btn sec peq" data-a="novaSubcategoria" data-id="' + esc(f.id) + '" style="align-self:flex-start">+ Subcategoria</button>';
    if (!f.pai_id) h += campo('Cor', '<div class="cores">' + CORES_CAT.map(function (c) { return '<button type="button" class="cor ' + ((f.cor || CORES_CAT[0]) === c ? 'on' : '') + '" style="background:' + c + '" data-a="set" data-f="cor" data-v="' + c + '" aria-label="Cor ' + c + '"></button>'; }).join('') + '</div>');
    h += '<button class="btn lin" data-a="salvarCategoria" id="btnSalvar">Salvar</button>' + botaoExcluir('categorias');
    return h;
  }

  /* Leva 8.2: envio da cobrança (PDF ou texto) — usado na pessoa e no "Cobrar todos" */
  function enviarPdfCobranca(cb) {
    toast('Gerando o PDF…');
    return pdfCobranca(cb).then(function (r) {
      st.ultimoPdf = r.nome;
      var arq = typeof File === 'function' ? new File([r.blob], r.nome, { type: 'application/pdf' }) : null;
      if (arq && navigator.canShare && navigator.canShare({ files: [arq] })) return navigator.share({ files: [arq], title: r.nome }).catch(function () {});
      var a = document.createElement('a'); a.href = URL.createObjectURL(r.blob); a.download = r.nome; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      toast('PDF baixado: ' + r.nome);
    }).catch(function (e) { toast(e.message || 'Não gerou o PDF'); });
  }
  function enviarTextoCobranca(cb) {
    var t = textoCobranca(cb);
    if (navigator.share) { navigator.share({ text: t }).catch(function () {}); return; }
    (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { toast('Resumo copiado — cole no WhatsApp'); }, function () { toast('Não consegui copiar'); });
  }
  /* ------------------------------------------------------------ Leva 9: notificações do banco / SMS → caixa de entrada */
  var TIPOS_CAP = { compra: 'Compra no cartão', estorno: 'Estorno', debito: 'Débito na conta', pix_enviado: 'Pix / pagamento', pix_recebido: 'Pix recebido' };
  function avisoCaixa() {
    var l = E.capturasPendentes(S.db); if (!l.length) return '';
    var tot = l.reduce(function (t, c) { return t + (c.tipo === 'pix_recebido' || c.tipo === 'estorno' ? 0 : E.num(c.valor)); }, 0);
    return '<button class="aviso azul caixa-aviso" data-a="abrirCaixa" id="avisoCaixa"><span><i class="alerta-pisca" aria-hidden="true">!</i> <b>' + l.length + ' lançamento' + (l.length > 1 ? 's' : '') + '</b> esperando você' + (tot > 0 ? ' · ' + brl(tot) : '') + '</span><span>›</span></button>';
  }
  /* o cartão/conta é recalculado na tela: o que você já lançou com o mesmo final vale também para as pendentes */
  function comDestino(c) { var d = E.destinoCaptura(S.db, c, hoje());
    var relida = E.lerNotificacao(c.texto, c.titulo, c.app, c.recebida_em);   // relê com o leitor atual (pega o que ele aprendeu depois)
    return Object.assign({}, c, { loja: (relida && relida.loja) || c.loja || '', parcelas: (relida && relida.parcelas) || 1, cartao_id: d.cartao_id || c.cartao_id || '', conta_id: d.conta_id || c.conta_id || '' }); }
  function ondeCap(c0) { var c = comDestino(c0), k = c.cartao_id && porId('cartoes', c.cartao_id), ct = c.conta_id && porId('contas', c.conta_id); return k ? k.nome : ct ? (ct.apelido || ct.banco) : (c.banco ? c.banco + (c.final ? ' •••• ' + c.final : '') + ' — escolha ao lançar' : 'escolha ao lançar'); }
  function horaCap(c) { var t = Date.parse(c.recebida_em || ''); if (!t) return ''; var d = new Date(t), z = function (n) { return ('0' + n).slice(-2); }, dia = diaLocal(t); return (dia === hoje() ? 'hoje' : dia === ontemDe(hoje()) ? 'ontem' : E.dataBR(dia).slice(0, 5)) + ' ' + z(d.getHours()) + ':' + z(d.getMinutes()); }
  function telaCaixa() {
    var l = E.capturasPendentes(S.db), sep = st.capSeparados || {};
    var html = '<main class="tela"><div class="titulo"><button class="icone" data-a="ir" data-t="mes" aria-label="Voltar">' + ic('voltar', 18) + '</button><h1>Caixa de entrada</h1></div>';
    // Leva 11: Pix que saiu de um banco e entrou em outro no mesmo valor → transferência entre as suas contas
    var pares = E.paresTransferencia(l).filter(function (p0) { return !sep[p0.saida.id]; }), noPar = {};
    pares.forEach(function (p0) { noPar[p0.saida.id] = noPar[p0.entrada.id] = 1; });
    if (pares.length) html += '<div class="lista-cap" id="paresTransf">' + pares.map(function (p0) {
      return '<div class="cap cap-transf"><div class="cap-top"><span class="cap-tipo">⇄ Transferência entre suas contas?</span><span class="cap-hora">' + esc(horaCap(p0.saida)) + '</span></div>' +
        '<div class="cap-meio"><b class="cap-loja">' + esc(ondeCap(p0.saida)) + ' → ' + esc(ondeCap(p0.entrada)) + '</b><b class="num cap-valor">' + brl(p0.saida.valor) + '</b></div>' +
        '<div class="cap-onde">Saiu de um banco e entrou no outro no mesmo valor. Não é gasto nem receita.</div>' +
        '<div class="cap-acoes"><button class="btn peq" data-a="capTransf" data-s="' + esc(p0.saida.id) + '" data-e="' + esc(p0.entrada.id) + '">É transferência</button><button class="btn sec peq" data-a="capSeparar" data-s="' + esc(p0.saida.id) + '">Não, são separados</button></div></div>';
    }).join('') + '</div>';
    l = l.filter(function (c) { return !noPar[c.id]; });
    if (!l.length) html += '<div class="vazio" id="caixaVazia">Nada esperando. O que chegar do celular (compras, Pix, SMS do banco) aparece aqui para você lançar com um toque.' + (E.num(cfg().captura_ok) ? '' : '<br><br><button class="btn sec peq" data-a="ir" data-t="captura">Configurar o celular</button>') + '</div>';
    html += '<div class="lista-cap" id="listaCaixa">' + l.map(function (c) {
      c = comDestino(c); var par = E.lancamentoParecido(S.db, c), sign = c.tipo === 'pix_recebido' || c.tipo === 'estorno' ? '+' : '';
      return '<div class="cap" data-id="' + esc(c.id) + '"><div class="cap-top"><span class="cap-tipo">' + esc(TIPOS_CAP[c.tipo] || c.tipo) + '</span><span class="cap-hora">' + esc(horaCap(c)) + '</span></div>' +
        '<div class="cap-meio"><b class="cap-loja">' + esc(c.loja || E.resumoCaptura(c) || '(sem descrição)') + (c.parcelas > 1 ? ' <span class="etq azul">em ' + c.parcelas + 'x</span>' : '') + '</b><b class="num cap-valor' + (sign ? ' pos' : '') + '">' + sign + (c.moeda && c.moeda !== 'BRL' ? esc(E.fmtMoeda(c.valor, c.moeda)) : brl(c.valor)) + '</b></div>' +
        '<div class="cap-onde">' + esc(ondeCap(c)) + (c.data && c.data !== diaLocal(Date.parse(c.recebida_em || '') || Date.now()) ? ' · ' + E.dataBR(c.data) : '') + '</div>' +
        (par ? '<div class="cap-par">Parece que já está lançado: <b>' + esc(par.fantasia || par.descricao || '') + '</b> ' + E.dataBR(par.data) + ' · ' + brl(Math.abs(E.num(par.valor))) + ' <button class="link" data-a="capJa" data-id="' + esc(c.id) + '" data-l="' + esc(par.id) + '">Já lancei</button></div>' : '') +
        (c.loja ? '<details class="cap-txt"><summary>notificação</summary>' + esc([c.titulo, c.texto].filter(Boolean).join(' — ')) + '</details>' : '<div class="cap-txt cap-txt-aberto">' + esc([c.titulo, c.texto].filter(Boolean).join(' — ') || 'A notificação chegou sem texto: confira no MacroDroid se o parâmetro texto está com {notification}.') + '</div>') +
        '<div class="cap-acoes">' + (c.tipo === 'pix_recebido' ? '<button class="btn peq" data-a="capMePagou" data-id="' + esc(c.id) + '">Me pagaram</button>' : '') + '<button class="btn peq" data-a="capLancar" data-id="' + esc(c.id) + '">' + (c.tipo === 'pix_recebido' ? 'Receita' : 'Lançar') + '</button><button class="btn sec peq" data-a="capIgnorar" data-id="' + esc(c.id) + '">Ignorar</button></div></div>';
    }).join('') + '</div>';
    if (l.length > 1) html += '<div class="acoes"><button class="btn sec peq" data-a="capIgnorarTodas" id="btnIgnorarTodas">' + (st.confirmar === 'capTodas' ? 'Confirmar: ignorar ' + l.length : 'Ignorar todas') + '</button></div>';
    var feitas = (S.db.capturas || []).filter(function (c) { return E.vivo(c) && c.status && c.status !== 'pendente'; }).sort(function (a, b) { return String(b.atualizado_em).localeCompare(String(a.atualizado_em)); }).slice(0, 8);
    if (feitas.length) html += '<div class="secao"><span class="lbl">Tratadas por último</span></div><div class="lista">' + feitas.map(function (c) {
      return linha(esc(c.loja || TIPOS_CAP[c.tipo] || ''), (c.status === 'lancado' ? (c.lancamento_id === 'transferencia' ? 'transferência entre contas' : 'lançada') : 'ignorada') + ' · ' + esc(horaCap(c)), '<button class="link" data-a="capVoltar" data-id="' + esc(c.id) + '">voltar</button> ' + brl(c.valor));
    }).join('') + '</div>';
    html += '<div class="acoes"><button class="btn sec peq" data-a="ir" data-t="captura">Configurar o celular</button></div>';
    return html + '</main>';
  }
  /* ------------------------------------------------------------ Leva 11: barra de promoções dos seus bancos e cartões */
  var TK_COR = { cashback: ['#2F9E6E', '#fff'], investimento: ['#2D5A84', '#fff'], pontos: ['#6C4BC4', '#fff'], compras: ['#E8A33D', '#1B1B1B'], cartao: ['#3F4A55', '#fff'], promocao: ['#C25B3A', '#fff'], noticia: ['#7D8790', '#fff'] };
  function noticiasCfg() { var r = porId('config', 'noticias_fin'); if (!r || !E.vivo(r)) return { itens: [] }; try { var j = JSON.parse(r.valor) || { itens: [] }; j.itens = (j.itens || []).filter(E.noticiaRelevante); return j; } catch (e) { return { itens: [] }; } }
  function atualizarNoticias(forcar, silencioso) {
    if (st.notBuscando) return Promise.resolve(null);
    st.notBuscando = true; st.notTentou = Date.now(); if (!silencioso) render();
    return S.noticiasFin(E.bancosDoApp(S.db), forcar).then(function (r) {
      var itens = (r.itens || []).slice(0, 40).map(function (x) { return { titulo: x.titulo, resumo: String(x.resumo || '').slice(0, 300), fonte: x.fonte, veiculo: x.veiculo || '', data: x.data || '', tipo: x.tipo || 'noticia', bancos: x.bancos || [] }; });
      S.salvar('config', { id: 'noticias_fin', valor: JSON.stringify({ itens: itens, fontes: r.fontes || [], coletado_em: r.coletado_em || new Date().toISOString(), bancos: r.bancos || [] }) });
      st.notBuscando = false; if (!silencioso) toast(itens.length ? itens.length + ' promoções e novidades' : 'Nada novo agora'); render(); return r;
    }).catch(function (e) { st.notBuscando = false; if (!silencioso) { toast(e.message || 'Não consegui buscar agora'); render(); } return null; });
  }
  /** Busca sozinha, em segundo plano, quando a lista tem mais de 3 horas (só com a nuvem ligada). */
  function noticiasEmDia() {
    if (S.meta.modo === 'local' || !S.configurado() || !navigator.onLine || st.notBuscando) return;
    if (st.notTentou && Date.now() - st.notTentou < 30 * 60000) return;
    var c = noticiasCfg(), t = c.coletado_em ? Date.parse(c.coletado_em) : 0;
    if (t && Date.now() - t < 3 * 3600000) return;
    st.notTentou = Date.now(); setTimeout(function () { atualizarNoticias(false, true); }, 1500);
  }
  function chipNot(x) { var c = TK_COR[x.tipo] || TK_COR.noticia; return '<span class="tk-tipo" style="background:' + c[0] + ';color:' + c[1] + '">' + esc((E.TIPOS_NOT[x.tipo] || 'Notícia').toLowerCase()) + '</span>'; }
  function barraNoticias() {
    noticiasEmDia();
    var c = noticiasCfg(), todos = c.itens || [], l = E.itensBarraNoticias(c, hoje(), 12);
    if (!l.length) return '';
    var item = function (x) { var i = todos.indexOf(x); return '<button class="tk-item" data-a="verNoticia" data-i="' + i + '">' + ((x.bancos || []).length ? '<span class="tk-meu">' + esc(x.bancos[0]) + '</span>' : '') + chipNot(x) + esc(x.titulo) + '</button>'; };
    var faixa = l.map(item).join('<span class="tk-sep">•</span>');
    return '<div class="ticker" role="region" aria-label="Promoções dos seus bancos e cartões" id="barraNoticias"><button class="tk-rot" data-a="ir" data-t="promocoes">🏷️ Promoções</button>' +
      '<div class="tk-janela"><div class="tk-faixa" style="animation-duration:' + Math.max(30, l.length * 10) + 's">' + faixa + '<span class="tk-sep">•</span><span aria-hidden="true" style="display:contents">' + faixa.replace(/data-a="verNoticia"/g, 'data-a="verNoticia" tabindex="-1"') + '</span><span class="tk-sep">•</span></div></div></div>';
  }
  function folhaNoticia() {
    var x = st.f.item || {}, h = cabFolha('Promoção');
    h += '<div class="etiquetas">' + chipNot(x) + (x.bancos || []).map(function (b) { return '<span class="etq verde">' + esc(b) + '</span>'; }).join('') + '</div>';
    h += '<h2 class="not-titulo">' + esc(x.titulo || '') + '</h2>';
    h += '<div class="not-meta">' + esc([x.veiculo, x.data ? E.dataBR(x.data) : ''].filter(Boolean).join(' · ')) + '</div>';
    h += x.resumo ? '<p class="not-resumo">' + esc(x.resumo) + '</p>' : '<p class="not-resumo suave">A prévia não veio no feed. Abra o site para ler a matéria completa.</p>';
    if (x.fonte) h += '<a class="btn lin" href="' + esc(x.fonte) + '" target="_blank" rel="noopener" id="abrirNoticia">Abrir no site ›</a>';
    h += '<small class="suave" style="font-size:11.5px;line-height:1.45">Confira as regras e o prazo no site do banco antes de aproveitar. Notícias do Google Notícias, buscadas pelos bancos e cartões que você tem no app.</small>';
    return h;
  }
  function telaPromocoes() {
    var c = noticiasCfg(), todos = c.itens || [], f = st.notFiltro || '', b = st.notBanco || '', nuvem = S.meta.modo !== 'local' && S.configurado();
    var html = '<main class="tela"><div class="titulo"><button class="icone" data-a="ir" data-t="mes" aria-label="Voltar">' + ic('voltar', 18) + '</button><h1>Promoções</h1></div>';
    html += '<p class="suave" style="font-size:13.5px;line-height:1.55;margin:0">Promoções, cashback, pontos e oportunidades de investimento dos bancos e cartões que você tem no app' + (c.bancos && c.bancos.length ? ' (' + esc(c.bancos.join(', ')) + ')' : '') + '. Toque para ver a prévia e abrir o site.</p>';
    if (!nuvem) html += '<div class="aviso ambar"><span>Precisa da nuvem ligada: quem busca as notícias é o servidor.</span></div>';
    html += '<div class="acoes"><button class="btn sec peq" data-a="atualizarNoticias" id="btnAtualizarNot">' + (st.notBuscando ? 'Buscando…' : 'Atualizar') + '</button>' + (c.coletado_em ? '<small class="suave" style="font-size:12px;align-self:center">atualizado ' + esc(E.dataBR(diaLocal(Date.parse(c.coletado_em)))) + ' ' + esc(String(new Date(c.coletado_em).toTimeString()).slice(0, 5)) + '</small>' : '') + '</div>';
    var tipos = {}; todos.forEach(function (x) { tipos[x.tipo] = (tipos[x.tipo] || 0) + 1; });
    html += '<div class="chips" id="filtroNot"><button class="chip ' + (!f ? 'on' : '') + '" data-a="notFiltro" data-v="">Tudo (' + todos.length + ')</button>' + Object.keys(E.TIPOS_NOT).filter(function (k) { return tipos[k]; }).map(function (k) { return '<button class="chip ' + (f === k ? 'on' : '') + '" data-a="notFiltro" data-v="' + k + '">' + esc(E.TIPOS_NOT[k]) + ' (' + tipos[k] + ')</button>'; }).join('') + '</div>';
    var meus = {}; todos.forEach(function (x) { (x.bancos || []).forEach(function (n) { meus[n] = 1; }); });
    if (Object.keys(meus).length) html += '<div class="chips"><button class="chip ' + (!b ? 'on' : '') + '" data-a="notBanco" data-v="">Todos os bancos</button>' + Object.keys(meus).map(function (n) { return '<button class="chip ' + (b === n ? 'on' : '') + '" data-a="notBanco" data-v="' + esc(n) + '">' + esc(n) + '</button>'; }).join('') + '</div>';
    var vis = todos.map(function (x, i) { return { x: x, i: i }; }).filter(function (o) { return (!f || o.x.tipo === f) && (!b || (o.x.bancos || []).indexOf(b) >= 0); });
    html += '<div class="not-lista" id="listaNoticias">' + (vis.length ? vis.map(function (o) {
      var x = o.x;
      return '<button class="not-card" data-a="verNoticia" data-i="' + o.i + '"><span class="etiquetas">' + chipNot(x) + (x.bancos || []).map(function (n) { return '<span class="etq verde">' + esc(n) + '</span>'; }).join('') + '</span><b>' + esc(x.titulo) + '</b>' +
        (x.resumo ? '<span class="not-prev">' + esc(x.resumo) + '</span>' : '') + '<small>' + esc([x.veiculo, x.data ? E.dataBR(x.data) : ''].filter(Boolean).join(' · ')) + '</small></button>';
    }).join('') : '<div class="vazio">' + (todos.length ? 'Nada neste filtro.' : 'Toque em Atualizar para buscar as promoções dos seus bancos e cartões.') + '</div>') + '</div>';
    return html + '</main>';
  }
  /* Leva 12: Pix recebido que é pagamento de dívida — abate em "Me devem", não vira receita */
  function folhaMePagou() {
    var f = st.f, c = porId('capturas', f.cap), h = cabFolha('Quem te pagou?');
    if (!c) return h + '<div class="vazio">Notificação não encontrada.</div>';
    var ds = E.devedores(S.db, hoje()).slice().sort(function (a, b) { return b.total - a.total; });
    h += '<div class="calc"><b>' + brl(c.valor) + '</b> — abate do que a pessoa te deve. Não conta como receita.</div>';
    if (!ds.length) return h + '<div class="vazio">Cadastre a pessoa primeiro, em Dívidas › Me devem.</div>';
    h += '<div class="chips" id="quemPagou">' + ds.map(function (d) { return '<button type="button" class="chip ' + (f.pessoa_id === d.pessoa.id ? 'on' : '') + '" data-a="set" data-f="pessoa_id" data-v="' + esc(d.pessoa.id) + '">' + esc(d.pessoa.nome) + (d.total > 0.009 ? ' · deve ' + brl(d.total) : '') + '</button>'; }).join('') + '</div>';
    var sel = ds.find(function (d) { return d.pessoa.id === f.pessoa_id; });
    if (sel && E.num(c.valor) - sel.total > 0.009) h += '<div class="aviso ambar"><span>É mais do que o app registra que ' + esc(sel.pessoa.nome) + ' deve (' + brl(Math.max(0, sel.total)) + '). Se a dívida não foi lançada, lance um "Emprestei" na ficha dessa pessoa.</span></div>';
    h += campo('Observação', inTxt('obs', 'Ex.: registro da escritura'));
    return h + '<button class="btn lin" data-a="confirmarMePagou" id="btnSalvar">Dar baixa</button>';
  }
  function telaCaptura() {
    var nuvem = S.meta.modo !== 'local' && S.configurado(), k = st.capChave;
    var html = '<main class="tela"><div class="titulo"><button class="icone" data-a="ir" data-t="mais" aria-label="Voltar">' + ic('voltar', 18) + '</button><h1>Notificações do celular</h1></div>';
    html += '<p class="suave" style="font-size:13.5px;line-height:1.55;margin:0 0 12px">O celular manda cada notificação do banco (compra aprovada, Pix, débito) e os SMS para o seu Minhas Finanças. Elas ficam na <b>Caixa de entrada</b> esperando você lançar com um toque, e o e-mail da manhã lembra do que ficou para trás. Propaganda, código e fatura fechada são descartados.</p>';
    if (!nuvem) html += '<div class="aviso ambar"><span>Precisa da nuvem ligada: as notificações chegam no servidor.</span></div>';
    else if (!k) html += '<button class="btn lin" data-a="capGerarChave" id="btnChaveCap">Mostrar o endereço e a minha chave</button>';
    else {
      var base = k.url || (CFG.API_URL || ''), sep = base.indexOf('?') >= 0 ? '&' : '?';
      var urlNot = base + sep + 'acao=captura&chave=' + k.chave, corpo = 'app={not_app_name}\ntitulo={not_title}\ntexto={notification}', corpoSms = 'de={sms_number}\ntexto={sms_message}';
      st.capCopiar = { url: urlNot, corpo: corpo, sms: corpoSms, chave: k.chave };
      html += '<div class="cap-cfg" id="cfgCaptura">' +
        campo('Endereço (URL) — já com a sua chave', '<div class="copia"><code id="capUrl">' + esc(urlNot) + '</code><button class="btn sec peq" data-a="capCopiar" data-v="url">Copiar</button></div>') +
        campo('Parâmetros — notificação', '<div class="copia"><code id="capCorpo">' + esc(corpo).replace(/\n/g, '<br>') + '</code></div>') +
        campo('Parâmetros — SMS', '<div class="copia"><code>' + esc(corpoSms).replace(/\n/g, '<br>') + '</code></div>') +
        '<span style="font-size:12px;color:var(--suave);line-height:1.45">A chave está dentro do endereço e é só sua: quem tiver consegue pôr itens na sua caixa de entrada (não consegue ler nada). Se vazar, gere outra.</span>' +
        '<button class="btn sec peq" data-a="capNovaChave" id="btnNovaChave" style="align-self:flex-start">' + (st.confirmar === 'capNova' ? 'Confirmar: a antiga para de funcionar' : 'Gerar nova chave') + '</button></div>';
    }
    html += '<div class="secao"><span class="lbl">Android — MacroDroid (grátis)</span></div><ol class="passos-cap">' +
      '<li>Instale o <b>MacroDroid</b> na Play Store e dê a permissão de <b>acesso às notificações</b>.</li>' +
      '<li>Nova macro › <b>Gatilho</b>: "Notificação" › <b>Notificação recebida</b> › escolha os apps dos seus bancos (Nubank, Itaú, Inter…).</li>' +
      '<li><b>Ação</b>: "Conectividade" › <b>Requisição HTTP</b> › método <b>POST</b> › cole o <b>Endereço</b> › em <b>Parâmetros de consulta</b> adicione os 3 da notificação (o valor de cada um você escolhe no botão <b>…</b>: nome do app, título e texto da notificação).</li>' +
      '<li>Para SMS: outra macro com o gatilho <b>SMS recebido</b> (conteúdo contém "R$"), o mesmo Endereço e os 2 parâmetros do SMS (número e mensagem).</li>' +
      '<li>Teste: faça uma compra pequena ou peça uma notificação de teste ao banco; ela aparece na Caixa de entrada em segundos (puxe para sincronizar).</li>' +
      '<li>Em Configurações do Android, tire o MacroDroid da <b>otimização de bateria</b> (senão ele dorme).</li></ol>' +
      '<div class="secao"><span class="lbl">iPhone — Atalhos (só SMS)</span></div><ol class="passos-cap">' +
      '<li>O iPhone não deixa ler notificações de outros apps; dá para pegar os <b>SMS</b> do banco.</li>' +
      '<li>Atalhos › Automação › <b>Mensagem</b> › "Contém" <b>R$</b> › Executar imediatamente.</li>' +
      '<li>Ação <b>Obter conteúdo do URL</b> › cole o Endereço › Método <b>POST</b> › Corpo <b>Formulário</b> com o campo <b>texto</b> = variável <b>Mensagem</b>.</li></ol>';
    // teste: colar uma notificação
    var tt = st.capTeste || '', lt = tt ? E.lerNotificacao(tt, '', '', hoje()) : null;
    html += '<div class="secao"><span class="lbl">Testar / colar uma notificação</span></div>' +
      '<textarea id="capTeste" data-capteste="1" rows="3" placeholder="Cole aqui o texto de uma notificação ou SMS do banco" style="width:100%;border:1px solid var(--linha2);border-radius:12px;padding:10px 12px;font:inherit">' + esc(tt) + '</textarea>' +
      '<div id="capLeitura" style="font-size:13px;margin:6px 0 10px;line-height:1.5">' + (!tt ? '' : lt ? '✓ Entendi: <b>' + esc(TIPOS_CAP[lt.tipo]) + '</b> · <b>' + brl(lt.valor) + '</b>' + (lt.loja ? ' · ' + esc(lt.loja) : '') + (lt.final ? ' · final ' + esc(lt.final) : '') + (lt.banco ? ' · ' + esc(lt.banco) : '') +
        ' <button class="btn sec peq" data-a="capColar" id="btnCapColar">Pôr na caixa de entrada</button>' : '✗ Não parece um lançamento (ou não achei o valor em R$).') + '</div>';
    return html + '</main>';
  }
  /* ao salvar a compra/despesa/receita que veio da caixa, marca como lançada */
  function capDepois(tabela, fn) {
    return function () {
      var cap = st.f && st.f._captura, antes = {}; (S.db[tabela] || []).forEach(function (x) { antes[x.id] = 1; });
      var r = fn.apply(this, arguments);
      if (cap && !st.folha) {
        var novo = (S.db[tabela] || []).filter(function (x) { return !antes[x.id]; })[0], c = porId('capturas', cap);
        if (c && novo) { S.salvar('capturas', { id: cap, status: 'lancado', lancamento_id: novo.id }); render(); }
      }
      return r;
    };
  }

  /* Leva 8.4: IA conselheira */
  var SUGESTOES_IA = ['Posso fazer uma compra de R$ 1.500 em 10x?', 'Onde estou gastando mais do que devia?', 'Como saio das dívidas mais rápido?', 'Quanto vai sobrar nos próximos meses?', 'Que assinatura eu poderia cortar?'];
  function mdIA(t) {   // texto da IA: escapa e aceita **negrito** e listas "- "
    return esc(t).split('\n').map(function (l) {
      l = l.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
      return /^\s*[-•*]\s+/.test(l) ? '<li>' + l.replace(/^\s*[-•*]\s+/, '') + '</li>' : l.trim() ? '<p>' + l + '</p>' : '';
    }).join('').replace(/(<li>[\s\S]*?<\/li>)(?!<li>)/g, '$1</ul>').replace(/(^|<\/p>|<\/ul>)<li>/g, '$1<ul><li>');
  }
  function folhaConselho() {
    var cv = st.conselho || (st.conselho = { itens: [], txt: '', carregando: false }), nuvem = S.meta.modo !== 'local' && S.configurado();
    var h = cabFolha('IA conselheira');
    if (!nuvem) h += '<div class="aviso ambar"><span>A IA conselheira precisa da nuvem ligada (ela lê os seus números no servidor).</span></div>';
    h += '<div id="conversaIA" class="conversa-ia">' + (cv.itens.length ? cv.itens.map(function (x) {
      return '<div class="ia-p">' + esc(x.p) + '</div>' + (x.r ? '<div class="ia-r">' + mdIA(x.r) + '</div>' : x.erro ? '<div class="ia-r erro">' + esc(x.erro) + '</div>' : '<div class="ia-r suave">Pensando com os seus números…</div>');
    }).join('') : '<p class="suave" style="font-size:13px;line-height:1.5;margin:0">Pergunte qualquer coisa sobre o seu dinheiro. A resposta usa o que está no app: faturas, dívidas, tetos, recorrentes, saldos e os próximos meses.</p>' +
      '<div class="chips" id="sugestoesIA" style="margin-top:10px">' + SUGESTOES_IA.map(function (q, i) { return '<button type="button" class="chip" data-a="conselhoSug" data-i="' + i + '">' + esc(q) + '</button>'; }).join('') + '</div>') + '</div>';
    h += '<textarea id="perguntaIA" data-conselho="1" rows="3" maxlength="600" placeholder="Ex.: dá para trocar de carro no meio do ano?" style="width:100%;border:1px solid var(--linha2);border-radius:12px;padding:10px 12px;font:inherit;resize:vertical">' + esc(cv.txt || '') + '</textarea>';
    h += '<button class="btn lin" data-a="conselhoPerguntar" id="btnPerguntarIA"' + (cv.carregando || !nuvem ? ' disabled' : '') + '>' + (cv.carregando ? 'Pensando…' : 'Perguntar') + '</button>';
    if (cv.itens.length) h += '<button type="button" class="btn sec lin" data-a="conselhoLimpar">Nova conversa</button>';
    h += '<span style="font-size:11.5px;color:var(--suave);line-height:1.45">Vai para a IA (Google Gemini) um resumo em números, sem nomes de pessoas nem números de cartão. Não é recomendação de investimento.</span>';
    return h;
  }
  function folhaResumo() {   // Leva 8.3
    var r = E.resumoSemanal(S.db, hoje());
    return cabFolha('Resumo semanal') + '<div class="calc" style="white-space:pre-wrap;font-size:13px;line-height:1.5" id="previaResumo">' + esc(r.corpo) + '</div>' +
      '<button class="btn lin" data-a="resumoAgora" id="btnResumoAgora">Enviar agora para o meu e-mail</button><button class="btn sec lin" data-a="resumoDesligar">Desligar o resumo</button>';
  }
  function folhaCobrarTodos() {
    var f = st.f, l = vivos('pessoas').map(function (p) { return E.cobrancaMes(S.db, p.id, f.cobMes, hoje()); }).filter(function (cb) { return cb && cb.aPagar > 0.004; })
      .sort(function (a, b) { return String(a.pessoa.nome).localeCompare(String(b.pessoa.nome), 'pt-BR'); });
    var tot = l.reduce(function (t, cb) { return t + cb.aPagar; }, 0);
    var h = cabFolha('Cobrar todos') + '<div class="mesnav"><button data-a="cobTodosMes" data-d="-1" aria-label="Mês anterior">' + ic('ant', 18) + '</button><b id="cobTodosMesTit">' + esc(E.mesBR(f.cobMes, true)) + '</b><button data-a="cobTodosMes" data-d="1" aria-label="Próximo mês">' + ic('seta', 18) + '</button></div>';
    if (!l.length) return h + '<div class="vazio">Ninguém tem valor a pagar em ' + esc(E.mesBR(f.cobMes)) + '.</div>';
    h += '<div class="calc"><b class="num" style="font-size:20px">' + brl(tot) + '</b> a receber de ' + l.length + ' pessoa' + (l.length > 1 ? 's' : '') + '</div>';
    h += '<div class="lista" id="listaCobrarTodos">' + l.map(function (cb) {
      var ok0 = f.enviados && f.enviados[cb.pessoa.id];
      return '<div class="linha" style="gap:8px"><span class="meio"><span class="n">' + (ok0 ? '✓ ' : '') + esc(cb.pessoa.nome) + '</span><span class="s">' + [cb.grupos.length ? 'cartão' + (cb.grupos.length > 1 ? 's (' + cb.grupos.length + ')' : '') : '', cb.emprestimos.length ? 'empréstimo' + (cb.emprestimos.length > 1 ? 's' : '') : '', cb.anterior > 0.004 ? brl(cb.anterior) + ' de antes' : '', cb.recebidoMes > 0.004 ? 'já pagou ' + brl(cb.recebidoMes) : ''].filter(Boolean).join(' · ') + '</span></span>' +
        '<span class="v num" style="margin-right:6px">' + brl(cb.aPagar) + '</span><button class="btn sec peq" data-a="cobPdfDe" data-id="' + esc(cb.pessoa.id) + '">PDF</button><button class="btn sec peq" data-a="cobTextoDe" data-id="' + esc(cb.pessoa.id) + '">Texto</button></div>';
    }).join('') + '</div>';
    return h;
  }

  /* ---- o que me devem ---- */
  function abaMeDevem() {
    var ds = E.devedores(S.db, hoje()), saldo = 0, aVencer = 0, total = 0;
    ds.forEach(function (d) { saldo += d.saldo; aVencer += d.aVencer; total += d.total; });
    var html = '<section class="total"><div><div class="k">Me devem hoje</div><div class="v num" id="totalMeDevem">' + brl(saldo) + '</div></div>' +
      '<div class="mini"><div><small>A vencer</small><b class="num">' + brl(aVencer) + '</b></div><div><small>Total em aberto</small><b class="num">' + brl(total) + '</b></div></div></section>';
    html += blocoBoloes() + blocoRodizios();
    var nCob = vivos('pessoas').filter(function (p) { var cb = E.cobrancaMes(S.db, p.id, E.mesDe(hoje()), hoje()); return cb && cb.aPagar > 0.004; }).length;   // Leva 8.2
    html += '<div class="sec-t" style="margin-top:6px"><b>Pessoas</b></div><div class="acoes"><button class="btn sec peq" data-a="novaPessoa">+ Pessoa</button>' + (nCob ? '<button class="btn sec peq" data-a="cobrarTodos" id="btnCobrarTodos">Cobrar todos (' + nCob + ')</button>' : '') + '</div>';
    if (!ds.length) html += '<div class="vazio">Ninguém ainda. Marque de quem é cada lançamento ao importar uma fatura, ou cadastre a pessoa aqui.</div>';
    html += '<div class="lista" id="listaPessoas">' + ds.map(function (d) {
      var cbm = E.cobrancaMes(S.db, d.pessoa.id, E.mesDe(hoje()), hoje());
      var sub = [d.pessoa.relacao, cbm && cbm.aPagar ? 'a pagar em ' + E.mesBR(cbm.mes) + ': ' + brl(cbm.aPagar) : '', d.aVencer ? 'a vencer ' + brl(d.aVencer) : ''].filter(Boolean).join(' · ');
      return linha(esc(d.pessoa.nome), esc(sub || 'nada em aberto'), brl(d.total), 'data-a="verPessoa" data-id="' + esc(d.pessoa.id) + '"');
    }).join('') + '</div>';
    return html;
  }

  /* ---- Leva 4.1: cobrança mensal (texto e PDF) ---- */
  var JSPDF_ = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
  function carregarJsPdf() {
    if (window.jspdf && window.jspdf.jsPDF) return Promise.resolve(window.jspdf.jsPDF);
    return new Promise(function (ok, erro) {
      var s = document.createElement('script'); s.src = JSPDF_;
      s.onload = function () { ok(window.jspdf.jsPDF); };
      s.onerror = function () { erro(new Error('Não consegui carregar o gerador de PDF (precisa de internet).')); };
      document.head.appendChild(s);
    });
  }
  function nomeDono() { return (window.MF_CONFIG && MF_CONFIG.NOME) || ''; }
  function parcelaTxt(i) { return i.total > 1 ? i.n + '/' + i.total : 'à vista'; }
  function htmlCobranca(cb) {
    var h = '<div class="mesnav"><button data-a="cobMes" data-d="-1" aria-label="Mês anterior">' + ic('ant', 18) + '</button><b id="cobMesTit">Cobrança de ' + esc(E.mesBR(cb.mes, true)) + '</b><button data-a="cobMes" data-d="1" aria-label="Próximo mês">' + ic('seta', 18) + '</button></div>';
    h += '<div class="cobranca" id="cobranca">';
    if (cb.anterior) h += '<div class="lin"><span>' + (cb.anterior > 0 ? 'Saldo de meses anteriores' : 'Crédito de meses anteriores') + '</span><b class="num">' + brl(Math.abs(cb.anterior)) + '</b></div>';
    cb.grupos.forEach(function (g) {
      h += '<div class="grp"><span class="lbl">' + esc(g.cartao.nome) + ' · vence ' + E.dataBR(g.vencimento) + '</span>' + g.itens.map(function (i) {
        var tp = String(i.compra.obs || i.compra.fantasia || '').trim();
        return '<div class="lin"><span>' + esc(tp || i.compra.descricao) + ' <small>' + (tp ? esc(i.compra.descricao) + ' · ' : '') + E.dataBR(i.compra.data).slice(0, 5) + ' · ' + parcelaTxt(i) + '</small></span><b class="num">' + brl(i.valor) + '</b></div>';
      }).join('') + '</div>';
    });
    cb.emprestimos.forEach(function (l) { h += '<div class="lin"><span>Emprestei <small>' + E.dataBR(l.data) + (l.obs ? ' · ' + esc(l.obs) : '') + '</small></span><b class="num">' + brl(l.valor) + '</b></div>'; });
    cb.recebidos.forEach(function (l) { h += '<div class="lin pos"><span>' + (l.tipo === 'perdoei' ? 'Presente (não cobrei)' : 'Pagamento recebido') + ' <small>' + E.dataBR(l.data) + (l.obs ? ' · ' + esc(l.obs) : '') + '</small></span><b class="num">-' + brl(l.valor) + '</b></div>'; });
    if (!cb.grupos.length && !cb.emprestimos.length && !cb.recebidos.length && !cb.anterior) h += '<div class="vazio" style="padding:8px">Nada neste mês.</div>';
    h += '<div class="lin tot"><span>' + (cb.aPagar < 0 ? 'Crédito a favor dela (abate nos próximos meses)' : 'Total a pagar') + '</span><b class="num" id="cobTotal">' + brl(Math.abs(cb.aPagar)) + '</b></div>' + (cb.futuro ? '<small style="font-size:12px;color:var(--suave)">Nos próximos meses: ' + brl(cb.futuro) + '</small>' : '') + '</div>';
    if (cb.aPagar > 0) h += '<button class="btn sec peq" data-a="naoCobrar" data-v="' + cb.aPagar + '" style="align-self:flex-start" id="btnNaoCobrar">Não cobrar ' + esc(E.mesBR(cb.mes)) + ' (vira presente)</button>';
    h += '<div class="acoes"><button class="btn peq" data-a="pdfCobranca" id="btnPdfCob">PDF para enviar</button><button class="btn sec peq" data-a="copiarResumo">Texto para WhatsApp</button></div>';
    return h;
  }
  function textoCobranca(cb) {
    var l = ['Olá, ' + cb.pessoa.nome + '! Cobrança de ' + E.mesBR(cb.mes, true) + ':', ''];
    if (cb.anterior) l.push((cb.anterior > 0 ? 'Saldo de meses anteriores: ' : 'Crédito de meses anteriores: ') + brl(Math.abs(cb.anterior)), '');
    cb.grupos.forEach(function (g) {
      l.push(g.cartao.nome + ' (vence ' + E.dataBR(g.vencimento) + ')');
      g.itens.forEach(function (i) { var tp = String(i.compra.obs || i.compra.fantasia || '').trim(); l.push('• ' + (tp ? tp + ' (' + i.compra.descricao + ')' : i.compra.descricao) + ' - ' + parcelaTxt(i) + ': ' + brl(i.valor)); });
      l.push('');
    });
    cb.emprestimos.forEach(function (x) { l.push('• Emprestei em ' + E.dataBR(x.data) + ': ' + brl(x.valor)); });
    cb.recebidos.forEach(function (x) { l.push(x.tipo === 'perdoei' ? '• Presente (não vou cobrar)' + (x.obs ? ' - ' + x.obs : '') + ': -' + brl(x.valor) : '• Você me pagou em ' + E.dataBR(x.data) + ': -' + brl(x.valor)); });
    l.push('', cb.aPagar < 0 ? '*Crédito a seu favor: ' + brl(-cb.aPagar) + '* (abate nos próximos meses)' : '*Total a pagar: ' + brl(cb.aPagar) + '*');
    if (cb.futuro) l.push('(nos próximos meses: ' + brl(cb.futuro) + ')');
    return l.join('\n');
  }
  function pdfCobranca(cb) {
    return carregarJsPdf().then(function (JsPDF) {
      var doc = new JsPDF({ unit: 'mm', format: 'a4' }), W = 210, M = 15, y = 0, pag = 1, VERDE = [31, 90, 69], VERDE2 = [232, 241, 236], CINZA = [110, 110, 105], LINHA = [226, 225, 220];
      var c = cfg(), pix = String(c.chave_pix || '').trim(), base = E.dataBase(S.db);
      var dir = function (t, x, yy) { doc.text(String(t), x, yy, { align: 'right' }); };
      var cor = function (a) { doc.setTextColor(a[0], a[1], a[2]); };
      var cabecalhoPag = function () {
        doc.setFillColor(VERDE[0], VERDE[1], VERDE[2]); doc.rect(0, 0, W, 30, 'F');
        doc.setTextColor(255); doc.setFont('helvetica', 'bold'); doc.setFontSize(16); doc.text('Demonstrativo de cobrança', M, 13);
        doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.text('Referência: ' + E.mesBR(cb.mes, true), M, 20);
        doc.text('Emitido em ' + E.dataBR(hoje()), W - M, 13, { align: 'right' }); if (nomeDono()) doc.text(nomeDono(), W - M, 20, { align: 'right' });
        cor([20, 20, 20]); y = 40;
      };
      var rodape = function () {
        doc.setDrawColor(LINHA[0], LINHA[1], LINHA[2]); doc.line(M, 283, W - M, 283);
        doc.setFontSize(8); cor(CINZA); doc.text('Valores em reais. Parcelas de compras no cartão vencem junto com a fatura do cartão.', M, 288); dir('Página ' + pag, W - M, 288); cor([20, 20, 20]);
      };
      var espaco = function (h) { if (y + h > 276) { rodape(); doc.addPage(); pag++; cabecalhoPag(); } };
      cabecalhoPag();
      // destinatário
      doc.setFontSize(9); cor(CINZA); doc.text('PARA', M, y); doc.setFontSize(13); cor([20, 20, 20]); doc.setFont('helvetica', 'bold'); doc.text(cb.pessoa.nome, M, y + 6); doc.setFont('helvetica', 'normal');
      if (cb.pessoa.telefone) { doc.setFontSize(9.5); cor(CINZA); doc.text(cb.pessoa.telefone, M, y + 11); cor([20, 20, 20]); }
      y += 18;
      // quadros do resumo
      var quadros = [[cb.anterior >= 0 ? 'Saldo anterior' : 'Crédito anterior', (cb.anterior < 0 ? '- ' : '') + 'R$ ' + brl(Math.abs(cb.anterior))], ['Lançamentos do mês', 'R$ ' + brl(cb.totalMes)], ['Pagamentos no mês', (cb.recebidoMes ? '- ' : '') + 'R$ ' + brl(cb.recebidoMes)], [cb.aPagar < 0 ? 'Crédito a seu favor' : 'Total a pagar', 'R$ ' + brl(Math.abs(cb.aPagar))]];
      var gq = 3, wq = (W - 2 * M - gq * 3) / 4;
      quadros.forEach(function (q, i) {
        var x = M + i * (wq + gq), ult = i === 3;
        if (ult) doc.setFillColor(VERDE[0], VERDE[1], VERDE[2]); else doc.setFillColor(VERDE2[0], VERDE2[1], VERDE2[2]);
        doc.roundedRect(x, y, wq, 20, 2, 2, 'F');
        doc.setFontSize(8); if (ult) doc.setTextColor(255); else cor(CINZA); doc.text(q[0].toUpperCase(), x + 4, y + 7);
        doc.setFontSize(ult ? 13 : 11.5); doc.setFont('helvetica', 'bold'); if (ult) doc.setTextColor(255); else cor([20, 20, 20]); doc.text(q[1], x + 4, y + 15); doc.setFont('helvetica', 'normal');
      });
      cor([20, 20, 20]); y += 29;
      // tabela de lançamentos
      var col = { data: M + 2, desc: M + 22, parc: 140, venc: 158, valor: W - M - 2 };
      var cab = function () {
        doc.setFillColor(246, 245, 242); doc.rect(M, y - 4.5, W - 2 * M, 7, 'F');
        doc.setFontSize(8); cor(CINZA); doc.text('DATA', col.data, y); doc.text('DESCRIÇÃO', col.desc, y); doc.text('PARCELA', col.parc, y); doc.text('VENCE', col.venc, y); dir('VALOR (R$)', col.valor, y); cor([20, 20, 20]); y += 7;
      };
      // Leva 5.2: descrição em cima (sua observação ou nome fantasia) e, embaixo, o nome do lançamento na fatura/extrato; quebra em vez de invadir a coluna
      var largDesc = col.parc - col.desc - 4;
      var zebra = 0, linhaTab = function (data, desc, parc, venc, valor, negrito, sub) {
        doc.setFontSize(9.5);
        var l1 = doc.splitTextToSize(String(desc || ''), largDesc).slice(0, 2);
        doc.setFontSize(8); var l2 = sub ? doc.splitTextToSize(String(sub), largDesc).slice(0, 1) : [];
        var alt = 6.4 + (l1.length - 1) * 4.2 + (l2.length ? 3.8 : 0);
        espaco(alt + 1);
        if (zebra++ % 2) { doc.setFillColor(251, 251, 249); doc.rect(M, y - 4.3, W - 2 * M, alt, 'F'); }
        doc.setFontSize(9.5); if (negrito) doc.setFont('helvetica', 'bold');
        doc.text(data, col.data, y); doc.text(l1, col.desc, y, { lineHeightFactor: 1.25 }); doc.text(parc, col.parc, y); doc.text(venc, col.venc, y); dir(valor, col.valor, y);
        doc.setFont('helvetica', 'normal');
        if (l2.length) { doc.setFontSize(8); cor(CINZA); doc.text(l2, col.desc, y + (l1.length - 1) * 4.2 + 3.8); cor([20, 20, 20]); }
        y += alt;
      };
      var descCompra = function (k) { var top = String(k.obs || k.fantasia || '').trim(); return top ? { desc: top, sub: k.obs && k.fantasia ? k.fantasia + ' · ' + k.descricao : k.descricao } : { desc: k.descricao, sub: '' }; };
      var secao = function (t, total) {
        espaco(18); doc.setFont('helvetica', 'bold'); doc.setFontSize(11); cor(VERDE); doc.text(t, M, y); if (total != null) dir('R$ ' + brl(total), W - M, y); cor([20, 20, 20]); doc.setFont('helvetica', 'normal');
        y += 2.5; doc.setDrawColor(VERDE[0], VERDE[1], VERDE[2]); doc.setLineWidth(0.4); doc.line(M, y, W - M, y); doc.setLineWidth(0.2); y += 6; zebra = 0;
      };
      if (cb.anterior) { secao('Saldo de meses anteriores', cb.anterior); doc.setFontSize(9.5); cor(CINZA); doc.text(cb.anterior > 0 ? 'Valor em aberto até ' + E.mesBR(E.mesAdd(cb.mes, -1), true) + (base && cb.mes === base ? ' (saldo anterior ao início do controle)' : '') + '.' : 'Crédito a seu favor que abate neste mês.', M, y); cor([20, 20, 20]); y += 9; }
      cb.grupos.forEach(function (g) {
        secao(g.cartao.nome, g.total); cab();
        g.itens.forEach(function (i) { var dc = descCompra(i.compra); linhaTab(E.dataBR(i.compra.data), dc.desc, i.total > 1 ? i.n + '/' + i.total : 'à vista', E.dataBR(g.vencimento).slice(0, 5), brl(i.valor), false, dc.sub); });
        y += 3;
      });
      if (cb.emprestimos.length) { secao('Empréstimos do mês', cb.emprestimos.reduce(function (s0, l) { return s0 + E.num(l.valor); }, 0)); cab(); cb.emprestimos.forEach(function (l) { linhaTab(E.dataBR(l.data), l.obs || 'Empréstimo', '', '', brl(l.valor)); }); y += 3; }
      if (cb.recebidos.length) { secao('Pagamentos recebidos', -cb.recebidoMes); cab(); cb.recebidos.forEach(function (l) { linhaTab(E.dataBR(l.data), (l.tipo === 'perdoei' ? 'Presente (não cobrado)' : 'Pagamento recebido') + (l.obs ? ' - ' + l.obs : ''), '', '', '- ' + brl(l.valor)); }); y += 3; }
      if (!cb.grupos.length && !cb.emprestimos.length && !cb.recebidos.length) { secao('Lançamentos do mês', 0); doc.setFontSize(10); doc.text('Nenhum lançamento neste mês.', M, y); y += 8; }
      // total
      espaco(22); doc.setFillColor(VERDE2[0], VERDE2[1], VERDE2[2]); doc.roundedRect(M, y, W - 2 * M, 14, 2, 2, 'F');
      doc.setFont('helvetica', 'bold'); doc.setFontSize(12.5); cor(VERDE); doc.text(cb.aPagar < 0 ? 'Crédito a seu favor' : 'Total a pagar', M + 5, y + 9); dir('R$ ' + brl(Math.abs(cb.aPagar)), W - M - 5, y + 9); doc.setFont('helvetica', 'normal'); cor([20, 20, 20]); y += 22;
      if (pix && cb.aPagar > 0) { espaco(10); doc.setFontSize(10.5); doc.text('Pagamento por PIX: ', M, y); doc.setFont('helvetica', 'bold'); doc.text(pix, M + doc.getTextWidth('Pagamento por PIX: '), y); doc.setFont('helvetica', 'normal'); y += 9; }
      // próximos meses
      if (cb.proximos.length) {
        secao('Próximas parcelas (ainda não vencidas)', cb.futuro); doc.setFontSize(9.5);
        var wc = (W - 2 * M) / 3; cb.proximos.forEach(function (p, i) { var x = M + (i % 3) * wc, yy = y + Math.floor(i / 3) * 6.5; cor(CINZA); doc.text(E.mesBR(p.mes, true), x, yy); cor([20, 20, 20]); dir('R$ ' + brl(p.valor), x + wc - 6, yy); });
        y += Math.ceil(cb.proximos.length / 3) * 6.5 + 2;
      }
      rodape();
      var nome = ('Cobranca ' + cb.pessoa.nome + ' ' + cb.mes).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9 _-]/g, '').trim() + '.pdf';
      return { blob: doc.output('blob'), nome: nome };
    });
  }

  /* ---- Leva 4.2: imposto de renda ---- */
  function opcoesIR(sel) { return '<option value="">Não vai para o IR</option>' + Object.keys(E.TIPOS_IR).map(function (k) { return '<option value="' + k + '"' + (k === sel ? ' selected' : '') + '>' + esc(E.TIPOS_IR[k]) + '</option>'; }).join(''); }
  function htmlIR(f) {
    var h = '<div class="cinza ir" id="blocoIR" style="display:flex;flex-direction:column;gap:10px"><span class="lbl">Imposto de renda</span>' + campo('Vai para o IR?', '<select data-irtipo="f" id="f_ir_tipo">' + opcoesIR(f.ir_tipo) + '</select>');
    if (f.ir_tipo) {
      var dv = f.ir_doc ? E.docOk(f.ir_doc) : '';
      h += '<div class="lado">' + campo(f.ir_tipo === 'livro_caixa' ? 'Fornecedor' : 'Quem prestou o serviço', inTxt('ir_prestador', 'Nome ou razão social')) +
        campo('CPF ou CNPJ', inTxt('ir_doc', 'Só números', 'inputmode="numeric"'), f.ir_doc && !dv ? '<span style="color:var(--neg)">CPF/CNPJ inválido</span>' : '') + '</div>';
      if (f.ir_tipo === 'saude' || f.ir_tipo === 'educacao') h += campo('Para quem foi', inTxt('ir_beneficiario', 'Eu, ou o nome do dependente'));
      if (f.rateio) h += htmlIrParte('f');   // Leva 10.1
      if (S.meta.modo !== 'local') h += campo('Recibo ou nota (opcional)', '<div class="anexos" id="anexosIR">' + (f.anexos || []).map(function (x, i) {
        return '<div class="anexo"><a href="' + esc(x.url) + '" target="_blank" rel="noopener">' + esc(x.nome) + '</a><button type="button" class="x" data-a="tirarAnexo" data-i="' + i + '" aria-label="Tirar anexo" style="border:none;background:none;color:var(--cinza)">×</button></div>';
      }).join('') + '<label class="enviar">' + (st.enviando ? 'Enviando…' : '+ Anexar recibo (PDF ou foto)') + '<input type="file" accept="application/pdf,image/*" data-up="recibos_ir"></label></div>');
    }
    return h + '</div>';
  }
  function camposIR(f) {
    if (!f.ir_tipo) return { ir_tipo: '', ir_prestador: '', ir_doc: '', ir_beneficiario: '', ir_anexo: '' };
    return { ir_tipo: f.ir_tipo, ir_prestador: String(f.ir_prestador || '').trim(), ir_doc: E.docOk(f.ir_doc) || String(f.ir_doc || '').trim(), ir_beneficiario: String(f.ir_beneficiario || '').trim(),
      ir_anexo: (f.anexos || []).length ? JSON.stringify(f.anexos) : '' };
  }
  function aprenderFantasia(desc, nome) {
    var loja = E.chaveLoja(desc); nome = String(nome || '').trim(); if (!loja || !nome) return;
    var r = vivos('regras').find(function (x) { return x.loja === loja; });
    if (r && r.fantasia === nome) return;
    S.salvar('regras', Object.assign({}, r || { id: S.novoId('rg'), loja: loja, categoria_id: '', pessoa_id: '' }, { fantasia: nome }));
  }
  function aprenderIR(desc, f) {
    var loja = E.chaveLoja(desc); if (!loja || !f.ir_tipo) return;
    var r = vivos('regras').find(function (x) { return x.loja === loja; });
    if (r && r.ir_tipo === f.ir_tipo && r.ir_prestador === (f.ir_prestador || '') && r.ir_doc === (f.ir_doc || '')) return;
    S.salvar('regras', Object.assign({}, r || { id: S.novoId('rg'), loja: loja, categoria_id: '', pessoa_id: '' }, { ir_tipo: f.ir_tipo, ir_prestador: f.ir_prestador || '', ir_doc: E.docOk(f.ir_doc) || f.ir_doc || '' }));
  }
  function folhaDespesa() {
    var f = st.f, h = cabFolha(f.id ? 'Editar despesa' : 'Despesa paga fora do cartão');
    h += '<input class="din grande" id="f_valor_txt" data-f="valor_txt" data-din="1" inputmode="numeric" autocomplete="off" placeholder="0,00" value="' + esc(f.valor_txt || '') + '" style="height:58px;font-size:30px;font-weight:500;border:none;border-bottom:1px solid var(--tinta);outline:none;padding:0;width:100%;background:none">';
    h += '<div class="lado">' + campo('Descrição', inTxt('descricao', 'Ex.: Consulta, Escola')) + campo('Data', inData('data')) + '</div>';
    h += campo('Categoria', '<select data-compracat="1" id="f_categoria">' + opcoesCat(f.categoria_id) + '</select>');
    if (vivos('contas').length) h += campo('Pago pela conta (opcional)', '<div class="chips">' + vivos('contas').map(function (k) { return '<button type="button" class="chip ' + (f.conta_id === k.id ? 'on' : '') + '" data-a="set" data-f="conta_id" data-v="' + esc(k.id) + '">' + esc(k.apelido || k.banco) + '</button>'; }).join('') + '</div>');
    h += campo('Observação', inTxt('obs', 'Para lembrar'));
    h += htmlIR(f);
    h += '<button class="btn lin" data-a="salvarDespesa" id="btnSalvar">Salvar</button>' + botaoExcluir('despesas');
    return h;
  }
  function telaIR() {
    var ano = st.irAno || String(new Date().getFullYear()), r = E.relatorioIR(S.db, ano);
    var html = '<main class="tela"><div class="titulo"><button class="icone" data-a="ir" data-t="mais" aria-label="Voltar">' + ic('voltar', 18) + '</button><h1>Imposto de renda</h1></div>';
    html += '<div class="mesnav"><button data-a="irAno" data-d="-1" aria-label="Ano anterior">' + ic('ant', 18) + '</button><b id="irAnoTit">Ano-calendário ' + esc(ano) + '</b><button data-a="irAno" data-d="1" aria-label="Próximo ano">' + ic('seta', 18) + '</button></div>';
    html += secaoInformeIR(ano);   // Leva 10
    html += '<div class="secao"><span class="lbl">Despesas dedutíveis</span></div>';
    html += '<section class="total"><div><div class="k">Despesas para o IR em ' + esc(ano) + '</div><div class="v num" id="totalIR">' + brl(r.total) + '</div></div>' +
      (r.grupos.length ? '<div class="pormoeda">' + r.grupos.map(function (g) { return '<div><small>' + esc(g.nome) + '</small><b class="num">' + brl(g.total) + '</b>' + (g.pendentes ? '<span style="color:var(--neg)">' + g.pendentes + ' sem CPF/CNPJ</span>' : '') + '</div>'; }).join('') + '</div>' : '') + '</section>';
    html += '<div class="acoes"><button class="btn sec peq" data-a="novaDespesa">+ Despesa paga fora do cartão</button>' + '<button class="btn peq" data-a="pdfIR" id="btnPdfIR">PDF do ano</button>' + '</div>';
    if (!r.grupos.length) html += '<div class="vazio">Nada marcado para o IR neste ano. Em cada compra (ou na importação da fatura) escolha "Vai para o IR".</div>';
    html += '<div id="listaIR" style="display:flex;flex-direction:column;gap:12px">' + r.grupos.map(function (g) {
      return '<div class="secao"><span class="lbl">' + esc(g.nome) + ' · ' + brl(g.total) + '</span></div><div class="lista">' + g.linhas.map(function (l) {
        var sub = [E.dataBR(l.data), l.cartao ? l.cartao + (l.parcelas.length ? ' · parcelas ' + l.parcelas.join(', ') : '') : 'fora do cartão', l.prestador, l.doc, l.beneficiario && l.beneficiario !== 'Eu' ? 'para ' + l.beneficiario : ''].filter(Boolean).map(esc).join(' · ');
        return linha(esc(l.descricao) + (l.obs ? ' <small style="color:var(--suave)">' + esc(l.obs) + '</small>' : ''), sub + (l.pendente ? '</span><span class="etiquetas"><span class="etq areia">falta ' + (!l.prestador ? 'o prestador' : 'CPF/CNPJ válido') + '</span>' : (l.anexos ? '</span><span class="etiquetas"><span class="etq verde">recibo anexado</span>' : '')), brl(l.valor), 'data-a="' + (l.origem === 'cartao' ? 'editCompra' : 'editDespesa') + '" data-id="' + esc(l.id) + '"');
      }).join('') + '</div>';
    }).join('') + '</div>';
    html += '<small style="color:var(--suave);font-size:12px">Organiza e soma o que você marcou. O que é dedutível quem confirma é você ou o seu contador.</small>';
    return html + '</main>';
  }
  /* Leva 10: informe do ano — rendimentos tributáveis, imposto retido, carnê-leão, deduções e estimativa do ajuste */
  var NOMES_DED = { prev: 'Previdência oficial', dependentes: 'Dependentes', saude: 'Saúde', educacao: 'Educação (com limite por pessoa)', pgbl: 'Previdência privada (até 12%)', pensao: 'Pensão alimentícia', livro: 'Livro-caixa' };
  function secaoInformeIR(ano) {
    var inf = E.informeIR(S.db, ano, hoje()), t = inf.totais, e = inf.estimativa, h = '';
    if (e) {
      var rest = e.saldo < -0.004, pagar = e.saldo > 0.004;
      h += '<section class="total' + (pagar ? ' neg' : '') + '" id="estimativaIR"><div><div class="k">Estimativa do ajuste · declaração ' + (Number(ano) + 1) + (e.parcial ? ' (até agora)' : '') + '</div>' +
        '<div class="v num">' + (rest ? 'Restituir ' + brl(-e.saldo) : pagar ? 'Pagar ' + brl(e.saldo) : 'Nada a pagar') + '</div>' +
        '<div class="k2">Melhor: declaração <b>' + (e.melhor === 'completo' ? 'completa' : 'simplificada') + '</b> · imposto do ano ' + brl(e.devido) + ' · já pago ' + brl(e.pago) + (e.pago > 0 ? ' (retido' + (inf.totais.carneLeao > 0 ? ' + carnê-leão, se recolhido' : '') + ')' : '') + '</div></div>' +
        '<div class="mini"><div><small>Completa</small><b class="num">' + brl(e.completo.devido) + '</b></div><div><small>Simplificada</small><b class="num">' + brl(e.simplificado.devido) + '</b></div></div></section>';
    } else if (inf.semTabelaAnual) h += '<div class="aviso ambar"><span>Falta a tabela anual do IRPF de ' + esc(ano) + ' para estimar o ajuste. Toque em "Verificar tabela do IRPF".</span></div>';
    h += '<div class="grade-ir" id="informeIR">' + [['Salário (tributável)', t.tributavel], ['Recebido de pessoa física', t.rendPF], ['Previdência oficial', t.prev], ['IR retido na fonte', t.irrf], ['Carnê-leão do ano', t.carneLeao], ['Dependentes', e ? e.dependentes : null]]
      .map(function (x) { return '<div><small>' + x[0] + '</small><b class="num">' + (x[0] === 'Dependentes' ? (x[1] == null ? '—' : x[1]) : brl(x[1])) + '</b></div>'; }).join('') + '</div>';
    if (e) h += '<details class="det-ir"><summary>Deduções da declaração completa · ' + brl(e.totalDeducoes) + '</summary><div class="lista">' + Object.keys(NOMES_DED).filter(function (k) { return e.deducoes[k] > 0; }).map(function (k) { return linha(NOMES_DED[k], '', brl(e.deducoes[k])); }).join('') +
      '</div><p class="suave" style="font-size:12px;margin:6px 0 0">Simplificada: desconto de ' + brl(e.descontoSimplificado) + ' (20%, com limite). Base completa ' + brl(e.completo.base) + ' · simplificada ' + brl(e.simplificado.base) + '.</p></details>';
    if (inf.meses.length) h += '<details class="det-ir"><summary>Mês a mês</summary><div class="tab-ir"><div class="cab"><span>Mês</span><span>Tributável</span><span>Prev.</span><span>IR retido</span></div>' + inf.meses.map(function (m) {
      return '<div><span>' + esc(E.mesBR(m.mes)) + '</span><span class="num">' + brl(m.tributavel + m.rendPF) + '</span><span class="num">' + brl(m.prev) + '</span><span class="num">' + brl(m.irrf + m.carneLeao) + '</span></div>'; }).join('') + '</div></details>';
    var pp = inf.previdencia;   // Leva 10.3
    if (pp && pp.planos.length) h += '<details class="det-ir" open id="prevIR"><summary>Previdência privada · PGBL ' + brl(pp.pgblAportes) + (pp.vgblSaldo ? ' · VGBL saldo ' + brl(pp.vgblSaldo) : '') + '</summary><div class="lista">' + pp.planos.map(function (x) {
      return linha(esc(x.nome) + ' <span class="etq ' + (x.tipo === 'pgbl' ? 'verde' : 'lilas') + '">' + x.tipo.toUpperCase() + '</span>', [x.instituicao, x.cnpj ? 'CNPJ ' + x.cnpj : 'sem CNPJ', x.tipo === 'pgbl' ? 'Pagamentos efetuados · cód. 36' : 'Bens e Direitos · saldo 31/12: ' + brl(x.saldoFim) + ' (ano anterior ' + brl(x.saldoAntes) + ')'].filter(Boolean).map(esc).join(' · '), x.tipo === 'pgbl' ? brl(x.aportes) : brl(x.saldoFim));
    }).join('') + '</div>' + (pp.pgblAportes > 0 ? '<p class="suave" style="font-size:12px;margin:6px 0 0">PGBL deduz até 12% da renda tributável (' + brl((e ? e.rendimentos : 0) * 0.12) + ')' + (e ? ': entra ' + brl(e.deducoes.pgbl) + ' na completa.' : '.') + (inf.totais.prev > 0 ? '' : ' Para deduzir, você precisa contribuir para o INSS ou regime próprio.') + '</p>' : '') + '</details>';
    if (inf.outrasReceitas.length) h += '<div class="aviso" id="outrasReceitasIR"><span>' + inf.outrasReceitas.length + ' receita(s) sem carnê-leão no ano (' + brl(t.outras) + '): confira se são tributáveis, isentas ou já tiveram imposto retido.</span></div>';
    h += '<div class="acoes"><button class="btn sec peq" data-a="abrirIrpfTabela" id="btnVerificarIRPF">Verificar tabela do IRPF</button></div>';
    h += '<small style="color:var(--suave);font-size:12px;display:block;margin-bottom:10px">Estimativa com o que está no app (holerite, receitas com carnê-leão e despesas marcadas). 13º salário e rendimentos de aplicações têm tributação exclusiva e não entram aqui. Quem confirma é você ou o seu contador.</small>';
    return h;
  }
  function folhaIrpfTabela() {
    var v = st.irpfV || {}, h = cabFolha('Tabela do IRPF'), nuvem = S.meta.modo !== 'local' && S.configurado();
    var vm = E.tabelaVigente(S.db.tabelas_fiscais, 'irpf', E.mesDe(hoje())), va = E.tabelaVigente(S.db.tabelas_fiscais, 'irpf_anual', E.mesDe(hoje()));
    h += '<p class="suave" style="font-size:13px;line-height:1.5;margin:0">No app: tabela mensal desde ' + (vm ? E.dataBR(vm.vigencia) : '—') + ' · anual ' + (va ? String(va.vigencia).slice(0, 4) : '—') + '. O servidor lê a página oficial da Receita Federal e compara. Toda semana ele confere sozinho e, se mudou, atualiza e avisa por e-mail.</p>';
    if (!nuvem) return h + '<div class="aviso ambar"><span>Precisa da nuvem ligada (quem lê a página da Receita é o servidor).</span></div>';
    if (v.carregando) return h + '<div class="vazio">Lendo a página da Receita Federal…</div>';
    if (v.erro) h += '<div class="aviso vermelho"><span>' + esc(v.erro) + '</span></div>';
    var r = v.r;
    if (r && !r.lido) h += '<div class="aviso ambar" id="irpfNaoLido"><span>Não consegui ler a página oficial agora (' + esc(r.motivo || '') + ').</span></div><button class="btn sec lin" data-a="irpfVerificar" data-ia="1">Pesquisar com a IA (você confere antes de aplicar)</button>';
    if (r && r.lido) {
      var of = r.oficial;
      h += r.emDia ? '<div class="aviso verde" id="irpfEmDia"><span>✓ Tabela em dia com a ' + esc(of.fonte) + ' (' + esc(of.ano) + ').</span></div>'
        : '<div class="aviso ambar" id="irpfDif"><span><b>Desatualizada.</b> ' + esc(of.fonte) + ' (' + esc(of.ano) + ', vigência ' + E.dataBR(of.vigencia) + '):<br>' + r.diferencas.map(esc).join('<br>') + '</span></div>' +
          '<div class="lista">' + of.mensal.faixas.map(function (f, i) { return linha((f.ate == null ? 'Acima de ' + brl(of.mensal.faixas[i - 1].ate) : 'Até ' + brl(f.ate)), f.aliq ? E.pct(f.aliq) + '% · deduzir ' + brl(f.deduzir) : 'isento', ''); }).join('') + '</div>' +
          '<button class="btn lin" data-a="irpfAplicar" id="btnAplicarIRPF">Atualizar a tabela no app</button>';
      if (of.url) h += '<small style="font-size:11.5px;color:var(--suave);word-break:break-all">Fonte: ' + esc(of.url) + '</small>';
    }
    if (!r || r.lido) h += '<button class="btn sec lin" data-a="irpfVerificar" id="btnIrpfDeNovo">' + (r ? 'Verificar de novo' : 'Verificar agora') + '</button>';
    return h;
  }
  function pdfIR(r) {
    return carregarJsPdf().then(function (JsPDF) {
      var doc = new JsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape' }), W = 297, M = 14, y = 16, pag = 1, VERDE = [31, 90, 69], CINZA = [110, 110, 105];
      var rodape = function () { doc.setFontSize(8); doc.setTextColor(150); doc.text('Minhas Finanças · emitido em ' + E.dataBR(hoje()) + ' · página ' + pag, W / 2, 203, { align: 'center' }); doc.setTextColor(20); };
      var espaco = function (h) { if (y + h > 193) { rodape(); doc.addPage(); pag++; y = 16; } };
      var dir = function (t, x, yy) { doc.text(t, x, yy, { align: 'right' }); };
      doc.setFont('helvetica', 'bold'); doc.setFontSize(17); doc.setTextColor.apply(doc, VERDE); doc.text('Despesas para o imposto de renda · ano-calendário ' + r.ano, M, y); y += 7;
      doc.setFont('helvetica', 'normal'); doc.setFontSize(10.5); doc.setTextColor(20); if (nomeDono()) { doc.text(nomeDono(), M, y); y += 6; }
      doc.setFontSize(10.5); r.grupos.forEach(function (g) { doc.text(g.nome + ': R$ ' + brl(g.total) + (g.pendentes ? '  (' + g.pendentes + ' sem CPF/CNPJ)' : ''), M, y); y += 5.5; });
      doc.setFont('helvetica', 'bold'); doc.text('Total: R$ ' + brl(r.total), M, y); doc.setFont('helvetica', 'normal'); y += 9;
      var inf = r.informe;   // Leva 10: rendimentos, imposto retido e estimativa
      if (inf) {
        var t = inf.totais, e = inf.estimativa;
        doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor.apply(doc, VERDE); doc.text('Rendimentos e imposto retido', M, y); y += 6; doc.setFont('helvetica', 'normal'); doc.setFontSize(10.5); doc.setTextColor(20);
        [['Rendimentos tributáveis (salário)', t.tributavel], ['Recebido de pessoa física (carnê-leão)', t.rendPF], ['Previdência oficial', t.prev], ['Imposto retido na fonte', t.irrf], ['Carnê-leão do ano', t.carneLeao]].forEach(function (x) { doc.text(x[0] + ':', M, y); dir('R$ ' + brl(x[1]), M + 150, y); y += 5.5; });
        if (e) {
          y += 2; doc.setFont('helvetica', 'bold'); doc.text('Estimativa do ajuste (declaração ' + (Number(r.ano) + 1) + (e.parcial ? ', até agora' : '') + '): ' + (e.saldo < -0.004 ? 'restituir R$ ' + brl(-e.saldo) : e.saldo > 0.004 ? 'pagar R$ ' + brl(e.saldo) : 'nada a pagar'), M, y); doc.setFont('helvetica', 'normal'); y += 5.5;
          doc.text('Completa: R$ ' + brl(e.completo.devido) + ' (deduções R$ ' + brl(e.totalDeducoes) + ')   ·   Simplificada: R$ ' + brl(e.simplificado.devido) + '   ·   Já pago: R$ ' + brl(e.pago), M, y); y += 5.5;
        }
        var ppd = inf.previdencia;   // Leva 10.3
        if (ppd && ppd.planos.length) { y += 2; doc.setFont('helvetica', 'bold'); doc.text('Previdência privada', M, y); doc.setFont('helvetica', 'normal'); y += 5.5;
          ppd.planos.forEach(function (x) { doc.text(x.tipo.toUpperCase() + ' · ' + x.nome + (x.cnpj ? ' · CNPJ ' + x.cnpj : '') + (x.tipo === 'pgbl' ? ' · aplicado no ano (cód. 36): R$ ' + brl(x.aportes) : ' · saldo 31/12 (Bens e Direitos): R$ ' + brl(x.saldoFim) + ' (ano anterior R$ ' + brl(x.saldoAntes) + ')'), M, y); y += 5.5; }); }
        doc.setFontSize(8.5); doc.setTextColor.apply(doc, CINZA); doc.text('Estimativa com os dados do app; 13º e aplicações financeiras (tributação exclusiva) não entram. Confira com o seu contador.', M, y); y += 8; doc.setTextColor(20); doc.setFontSize(10.5);
      }
      var col = [M, M + 22, M + 92, M + 152, M + 192, M + 228], cab = function () { doc.setFontSize(8); doc.setTextColor.apply(doc, CINZA); ['DATA', 'DESCRIÇÃO', 'PRESTADOR', 'CPF/CNPJ', 'PARA QUEM'].forEach(function (t, i) { doc.text(t, col[i], y); }); dir('VALOR', W - M, y); doc.setTextColor(20); y += 2; doc.setDrawColor(220); doc.line(M, y, W - M, y); y += 5; };
      r.grupos.forEach(function (g) {
        espaco(20); doc.setFont('helvetica', 'bold'); doc.setFontSize(11.5); doc.text(g.nome, M, y); dir('R$ ' + brl(g.total), W - M, y); doc.setFont('helvetica', 'normal'); y += 6; cab();
        g.linhas.forEach(function (l) {
          espaco(7); doc.setFontSize(9.5);
          var desc = l.descricao + (l.obs ? ' (' + l.obs + ')' : '') + (l.cartao ? ' · ' + l.cartao + (l.parcelas.length ? ' ' + l.parcelas.join(', ') : '') : '');
          doc.text(E.dataBR(l.data), col[0], y); doc.text(doc.splitTextToSize(desc, 68)[0], col[1], y); doc.text(doc.splitTextToSize(l.prestador || '-', 58)[0], col[2], y);
          doc.text(l.doc || '-', col[3], y); doc.text(doc.splitTextToSize(l.beneficiario || '-', 34)[0], col[4], y); dir(brl(l.valor), W - M, y); y += 5.6;
        });
        y += 4;
      });
      espaco(8); doc.setFontSize(8.5); doc.setTextColor.apply(doc, CINZA); doc.text('Compras no cartão contam no ano em que a fatura vence. A parte de outras pessoas não entra. Confira a dedutibilidade com o seu contador.', M, y);
      rodape();
      return { blob: doc.output('blob'), nome: 'Despesas IR ' + r.ano + '.pdf' };
    });
  }
  function compartilharPdf(r) {
    var arq = typeof File === 'function' ? new File([r.blob], r.nome, { type: 'application/pdf' }) : null;
    if (arq && navigator.canShare && navigator.canShare({ files: [arq] })) return navigator.share({ files: [arq], title: r.nome }).catch(function () {});
    var a = document.createElement('a'); a.href = URL.createObjectURL(r.blob); a.download = r.nome; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    toast('PDF baixado: ' + r.nome);
  }
  /* ---- Leva 4.4: buscar lançamentos em todos os cartões e contas ---- */
  function telaBusca() {
    var b = st.busca || (st.busca = { de: E.mesDe(hoje()) + '-01', ate: hoje(), texto: '', onde: '', categoria_id: '', pessoa: '' });
    var r = E.buscar(S.db, { de: b.de, ate: b.ate, texto: b.texto, cartao_id: b.onde.indexOf('c:') === 0 ? b.onde.slice(2) : '', conta_id: b.onde.indexOf('k:') === 0 ? b.onde.slice(2) : '', categoria_id: b.categoria_id, pessoa: b.pessoa });
    var html = '<main class="tela"><div class="titulo"><button class="icone" data-a="voltarBusca" aria-label="Voltar">' + ic('voltar', 18) + '</button><h1>Buscar lançamentos</h1></div>';
    var per = function (v, t) { return '<button class="chip ' + (b.per === v ? 'on' : '') + '" data-a="buscaPer" data-v="' + v + '">' + t + '</button>'; };
    html += '<div class="cinza busca" id="filtrosBusca">' +
      '<input data-busca="texto" placeholder="Loja, nome fantasia ou observação" value="' + esc(b.texto) + '" autocomplete="off" id="buscaTexto">' +
      '<div class="chips">' + per('mes', 'Este mês') + per('ant', 'Mês passado') + per('3m', '3 meses') + per('ano', 'Este ano') + '</div>' +
      '<div class="lado"><label class="mini-campo">De<input type="date" data-busca="de" value="' + esc(b.de) + '"></label><label class="mini-campo">Até<input type="date" data-busca="ate" value="' + esc(b.ate) + '"></label></div>' +
      '<div class="lado"><select data-busca="onde" aria-label="Onde"><option value="">Todos os cartões e contas</option>' + cartoesCredito().concat(vivos('cartoes').filter(function (c) { return c.funcao === 'debito'; })).map(function (c) { return '<option value="c:' + esc(c.id) + '"' + (b.onde === 'c:' + c.id ? ' selected' : '') + '>Cartão ' + esc(c.nome) + '</option>'; }).join('') +
        vivos('contas').map(function (k) { return '<option value="k:' + esc(k.id) + '"' + (b.onde === 'k:' + k.id ? ' selected' : '') + '>Conta ' + esc(k.apelido || k.banco) + '</option>'; }).join('') + '</select>' +
        '<select data-busca="categoria_id" aria-label="Categoria">' + opcoesCat(b.categoria_id, 'Todas as categorias') + '</select></div>' +
      '<select data-busca="pessoa" aria-label="De quem"><option value="">De qualquer pessoa</option><option value="minha"' + (b.pessoa === 'minha' ? ' selected' : '') + '>Só meus</option><option value="outras"' + (b.pessoa === 'outras' ? ' selected' : '') + '>De outras pessoas</option>' + pessoasL().map(function (p) { return '<option value="' + esc(p.id) + '"' + (b.pessoa === p.id ? ' selected' : '') + '>' + esc(p.nome) + '</option>'; }).join('') + '</select></div>';
    html += '<section class="total"><div><div class="k">' + r.itens.length + ' lançamento' + (r.itens.length === 1 ? '' : 's') + ' · ' + E.dataBR(b.de) + ' a ' + E.dataBR(b.ate) + '</div><div class="v num" id="totalBusca">' + brl(r.total) + '</div></div></section>';
    html += '<div class="lista" id="listaBusca">' + (r.itens.length ? r.itens.slice(0, 300).map(function (x) {
      var k = x.compra, sub = [E.dataBR(x.data), x.onde, x.parcela_total > 1 ? (x.parcelas < x.parcela_total ? 'parcelas ' + x.parcela_ini + ' a ' + (x.parcela_ini + x.parcelas - 1) + ' de ' + x.parcela_total : x.parcela_total + 'x') : '', x.fantasia ? x.descricao : '', x.obs].filter(Boolean).map(esc).join(' · ');
      var tags = etqCat(k.categoria_id) + E.partesPessoas(k).map(function (p) { return etqPessoa(p.pessoa_id); }).join('');
      return linha(esc(x.fantasia || x.descricao), sub + (tags ? '</span><span class="etiquetas">' + tags : ''), brl(x.valor), 'data-a="' + (x.origem === 'cartao' ? 'editCompra' : 'editDespesa') + '" data-id="' + esc(x.id) + '"', x.valor < 0 ? 'pos' : '');
    }).join('') : '<div class="vazio">Nada encontrado.</div>') + '</div>';
    if (r.itens.length > 300) html += '<small style="color:var(--suave)">Mostrando 300 de ' + r.itens.length + '. Refine a busca.</small>';
    html += '<small style="color:var(--suave);font-size:12px">Busca pela data da compra. Compras parceladas aparecem uma vez, com o valor de todas as parcelas que estão no app.</small>';
    return html + '</main>';
  }
  function folhaPessoa() {
    var f = st.f, h = cabFolha(f.id ? esc(f.nome || 'Pessoa') : 'Nova pessoa');
    h += '<div class="lado">' + campo('Nome', inTxt('nome', 'Ex.: Mãe')) + campo('Relação', inTxt('relacao', 'Ex.: família')) + '</div>';
    h += campo('Telefone (opcional)', inTxt('telefone', '(17) 99999-9999', 'inputmode="tel"'));
    var bs = E.dataBase(S.db);
    h += '<div class="cinza" style="display:flex;flex-direction:column;gap:10px" id="saldoInicial"><span class="lbl">Saldo anterior' + (bs ? ' (antes de ' + E.mesBR(bs) + ')' : '') + '</span>' +
      seg('si_lado', f.si_lado === 'eu' ? 'eu' : 'ela', [['ela', 'Ela me devia'], ['eu', 'Eu devia a ela']]) +
      '<div class="lado">' + campo('Valor', inDin('si_txt')) + campo('Referente a (opcional)', inTxt('saldo_inicial_obs', 'Ex.: compras de 2026')) + '</div>' +
      (bs ? '' : '<small style="color:var(--suave);font-size:12px">Defina o início do controle em Mais.</small>') + '</div>';
    if (f.id) {
      var d = E.devedores(S.db, hoje()).find(function (x) { return x.pessoa.id === f.id; });
      if (d) {
        h += '<div class="calc" id="saldoPessoa">Vencido <b class="num">' + brl(d.vencido) + '</b> · recebido <b class="num">' + brl(d.recebido) + '</b><br>Saldo hoje <b class="num">' + brl(d.saldo) + '</b> · a vencer <b class="num">' + brl(d.aVencer) + '</b> · total <b class="num">' + brl(d.total) + '</b></div>';
        h += '<div class="acoes"><button class="btn sec peq" data-a="lancPessoa" data-v="recebi">Recebi</button><button class="btn sec peq" data-a="lancPessoa" data-v="emprestei">Emprestei</button><button class="btn sec peq" data-a="lancPessoa" data-v="perdoei">Dar de presente</button></div>';
        if (f.lanc) h += '<div class="cinza" style="display:flex;flex-direction:column;gap:10px" id="formLanc"><span class="lbl">' + ({ recebi: 'Recebi', emprestei: 'Emprestei', perdoei: 'Dar de presente · tira da dívida e vira gasto seu' }[f.lanc]) + '</span><div class="lado">' + campo('Valor', inDin('lanc_valor')) + campo('Data', inData('lanc_data')) + '</div>' +
          (vivos('contas').length ? campo('Conta (opcional)', '<div class="chips">' + vivos('contas').map(function (k) { return '<button type="button" class="chip ' + (f.lanc_conta === k.id ? 'on' : '') + '" data-a="set" data-f="lanc_conta" data-v="' + esc(k.id) + '">' + esc(k.apelido || k.banco) + '</button>'; }).join('') + '</div>') : '') +
          (f.lanc === 'emprestei' ? '<div class="lado">' + campo('Ela te paga em', '<select data-f="lanc_parcelas">' + [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 18, 24].map(function (n) { return '<option value="' + n + '"' + (String(f.lanc_parcelas || 1) === String(n) ? ' selected' : '') + '>' + (n === 1 ? 'uma vez' : n + 'x') + '</option>'; }).join('') + '</select>') +
            (+f.lanc_parcelas > 1 ? campo('1ª parcela em', '<input type="date" data-f="lanc_primeira" value="' + esc(f.lanc_primeira || (E.valida(f.lanc_data) ? E.dataNoMes(E.mesAdd(E.mesDe(f.lanc_data), 1), +f.lanc_data.slice(8)) : '')) + '">') : '<span></span>') + '</div>' +
            (+f.lanc_parcelas > 1 && E.lerBRL(f.lanc_valor) > 0 ? '<small style="color:var(--suave);font-size:12px" id="previaParcelas">' + f.lanc_parcelas + ' parcelas de ' + brl(E.lerBRL(f.lanc_valor) / f.lanc_parcelas) + ': cada uma aparece na cobrança do seu mês.</small>' : '') : '') +
          (f.lanc === 'perdoei' ? campo('Categoria do gasto', '<select data-f="lanc_cat">' + opcoesCat(f.lanc_cat || 'cat-presentes') + '</select>', 'Ex.: Presentes, ou a categoria original (Assinaturas)') : '') +
          campo('Observação', inTxt('lanc_obs', f.lanc === 'perdoei' ? 'Ex.: Spotify de dezembro, não cobrei' : '')) + '<button class="btn peq" data-a="salvarLancPessoa">Lançar</button></div>';
        h += htmlCobranca(E.cobrancaMes(S.db, f.id, f.cobMes || E.mesDe(hoje()), hoje()));
        var meses = {}; d.itens.forEach(function (i) { (meses[i.fatura] = meses[i.fatura] || []).push(i); });
        h += '<details><summary class="lbl">Tudo em aberto, mês a mês</summary><div id="itensPessoa" style="display:flex;flex-direction:column;gap:8px;margin-top:8px">' + Object.keys(meses).sort().map(function (m) {
          var tot = meses[m].reduce(function (s, i) { return s + i.valor; }, 0);
          return '<span class="lbl">Fatura ' + E.mesBR(m) + ' · ' + brl(tot) + (meses[m][0].vencido ? ' · vencida' : '') + '</span><div class="lista">' + meses[m].map(function (i) {
            return linha(esc(i.compra.descricao), esc(i.cartao.nome + (i.total > 1 ? ' · ' + i.n + '/' + i.total : '') + ' · vence ' + E.dataBR(i.vencimento).slice(0, 5)), brl(i.valor), 'data-a="editCompra" data-id="' + esc(i.compra.id) + '"');
          }).join('') + '</div>';
        }).join('') + (d.lancamentos.length ? '<span class="lbl">Lançamentos</span><div class="lista">' + d.lancamentos.map(function (x) {
          if (x.inicial) return '<div class="linha"><span class="meio"><span class="n">Saldo anterior</span><span class="s">' + E.dataBR(x.data) + (x.obs && x.obs !== 'Saldo anterior' ? ' · ' + esc(x.obs.replace(/^Saldo anterior · /, '')) : '') + '</span></span><span class="v num ' + (x.tipo === 'recebi' ? 'pos' : '') + '">' + (x.tipo === 'recebi' ? '-' : '') + brl(x.valor) + '</span></div>';
          return '<div class="linha"><span class="meio"><span class="n">' + ({ recebi: 'Recebi', emprestei: 'Emprestei', perdoei: 'Presente (não cobrei)' }[x.tipo] || x.tipo) + '</span><span class="s">' + E.dataBR(x.data) + (x.obs ? ' · ' + esc(x.obs) : '') + '</span></span><span class="v num ' + (x.tipo === 'recebi' ? 'pos' : '') + '">' + brl(x.valor) + '</span>' + (x.bolao ? '' : '<button class="x" data-a="tirarLanc" data-id="' + esc(x.id) + '" aria-label="' + (x.de ? 'Apagar o empréstimo inteiro' : 'Apagar lançamento') + '">×</button>') + '</div>';
        }).join('') + '</div>' : '') + '</div></details>';
      }
    }
    h += '<button class="btn lin" data-a="salvarPessoa" id="btnSalvar">Salvar</button>' + botaoExcluir('pessoas');
    return h;
  }

  // ------------------------------------------------------------ FOLHAS (formulários)
  function folhaLancar() {
    var npend = E.capturasPendentes(S.db).length;   // Leva 9
    return cabFolha('Lançar') + (npend ? '<button class="aviso azul caixa-aviso" data-a="abrirCaixa" id="lancarCaixa"><span>📥 <b>' + npend + '</b> esperando na caixa de entrada</span><span>›</span></button>' : '') + '<div class="opcoes">' +
      '<button class="opcao destaque" data-a="novaCompra">' + ic('compra', 22, '#fff') + '<span style="display:flex;flex-direction:column;gap:2px"><b>Compra no cartão</b><span>Cai na fatura certa, parcelado ou não</span></span></button>' +
      '<button class="opcao" data-a="novaDespesa">' + ic('receita', 22, 'var(--pri)') + '<b>Despesa paga</b><span>PIX, boleto, dinheiro</span></button>' +
      '<button class="opcao" data-a="novaReceita">' + ic('receita', 22, 'var(--pri)') + '<b>Receita</b><span>Honorários, avulsos</span></button>' +
      '<button class="opcao" data-a="novoEmprestimo">' + ic('dividas', 22, 'var(--pri)') + '<b>Empréstimo</b><span>Consignado, maquininha…</span></button>' +
      '<button class="opcao" data-a="novaConta">' + ic('banco', 22, 'var(--pri)') + '<b>Conta bancária</b><span>Saldo, limite e juros</span></button>' +
      '<button class="opcao" data-a="abrirImportar" id="opImportar">' + ic('compra', 22, 'var(--pri)') + '<b>Importar extrato ou fatura</b><span>PDF, foto, CSV ou OFX</span></button>' +
      '<button class="opcao" data-a="abrirUltimos" id="opUltimos">' + ic('tabela', 22, 'var(--pri)') + '<b>Últimos lançamentos</b><span>Conferir, cancelar, desfazer importação</span></button></div>';
  }
  /** Leva 6.2: um lugar só para importar — fatura do cartão (acha o cartão pelo final) ou extrato da conta. */
  function folhaImportarArq() {
    var temCartao = cartoesCredito().length, temConta = vivos('contas').length;
    var opc = function (titulo, sub, attr, ok, falta) {
      return '<label class="opcao" style="cursor:' + (ok ? 'pointer' : 'not-allowed') + ';opacity:' + (ok ? 1 : .55) + '">' + ic('compra', 22, 'var(--pri)') + '<span style="display:flex;flex-direction:column;gap:2px"><b>' + titulo + '</b><span>' + (ok ? sub : falta) + '</span></span>' +
        (ok ? '<input type="file" accept="' + ACEITA_ARQ + '" ' + attr + ' hidden>' : '') + '</label>';
    };
    return cabFolha('Importar') + '<div class="opcoes" id="opcoesImportar">' +
      opc('Fatura do cartão', 'Acho o cartão pelo final; se não achar, você escolhe', 'data-pdfqual="1"', temCartao, 'Cadastre um cartão primeiro') +
      opc('Extrato da conta', 'Santander, Bradesco, BB, Caixa, Mercado Pago, Wise… (outros pela IA)', 'data-pdfext="1"', temConta, 'Cadastre uma conta primeiro') + '</div>' +
      '<span style="font-size:12px;color:var(--suave)">Também dá para mandar o PDF pelo “Compartilhar” do app do banco direto para o Minhas Finanças.</span>';
  }

  // compra no cartão
  function folhaCompra() {
    var f = st.f, cs = cartoesCredito(), h = cabFolha(f.id ? 'Editar compra' : 'Compra no cartão'), moeda = f.moeda || 'BRL';
    var ops = ['BRL'].concat(moedasEmUso()); if (ops.indexOf(moeda) < 0) ops.push(moeda);
    h += '<div class="chips" id="moedaCompra">' + ops.map(function (m) { return '<button type="button" class="chip ' + (moeda === m ? 'on' : '') + '" data-a="moedaCompra" data-v="' + m + '">' + esc(E.MOEDAS[m] ? E.MOEDAS[m].simbolo + ' ' + m : m) + '</button>'; }).join('') +
      selMoeda('id="outraMoeda" data-outramoeda="1" style="height:34px;border-radius:17px;border:1px solid var(--linha2);padding:0 8px;font-size:13px;width:auto"', '', true).replace('<select ', '<select aria-label="Outra moeda" ').replace('>', '><option value="" selected>Outra…</option>') + '</div>';
    if (moeda === 'BRL') h += '<input class="din grande" id="f_valor_txt" data-f="valor_txt" data-din="1" inputmode="numeric" autocomplete="off" placeholder="0,00" value="' + esc(f.valor_txt || '') + '" style="height:58px;font-size:30px;font-weight:500;border:none;border-bottom:1px solid var(--tinta);outline:none;padding:0;width:100%">';
    else {
      h += '<input class="din grande" id="f_valor_moeda_txt" data-f="valor_moeda_txt" data-din="1" inputmode="numeric" autocomplete="off" placeholder="' + esc(E.MOEDAS[moeda] ? E.MOEDAS[moeda].simbolo : moeda) + ' 0,00" value="' + esc(f.valor_moeda_txt || '') + '" style="height:58px;font-size:30px;font-weight:500;border:none;border-bottom:1px solid var(--tinta);outline:none;padding:0;width:100%">';
      h += '<div class="lado">' + campo('Cotação (R$ por ' + moeda + ')', inTxt('cotacao_txt', '0,0000', 'inputmode="decimal"')) + campo('IOF %', inTxt('iof_txt', '3,5', 'inputmode="decimal"')) + '</div>';
    }
    h += campo('Tipo', seg('tipo', f.tipo === 'credito' ? 'credito' : 'compra', [['compra', 'Compra'], ['credito', 'Estorno / devolução']]));
    h += campo('Descrição', inTxt('descricao', 'Ex.: Mercado, Farmácia'));
    h += campo('Nome fantasia', inTxt('fantasia', f.descricao || 'Como você reconhece a loja'), 'Fica para as próximas compras dessa loja.');
    h += campo('Observação', inTxt('obs', 'Para lembrar da compra. Ex.: pneu do carro'));
    // Leva 4.1: só os principais (o escolhido, o último usado e os mais usados nos últimos 4 meses); o resto em "Ver mais"
    var desde = E.mesAdd(E.mesDe(hoje()), -4) + '-01', uso = {};
    vivos('compras').forEach(function (k) { if (String(k.data) >= desde) uso[k.cartao_id] = (uso[k.cartao_id] || 0) + 1; });
    var bloq = function (c) { return c.bloqueado === true || c.bloqueado === 'true'; };
    var ordem = cs.slice().sort(function (a, b) { return (a.id === st.ultimoCartao ? -1 : 0) - (b.id === st.ultimoCartao ? -1 : 0) || (bloq(a) - bloq(b)) || (uso[b.id] || 0) - (uso[a.id] || 0) || String(a.nome).localeCompare(String(b.nome), 'pt-BR'); });
    // Leva 6.2: escolheu o cartão → os outros recolhem (fica só ele + "Trocar")
    var escolhido = f.cartao_id && porId('cartoes', f.cartao_id), recolhe = escolhido && !f._todosCartoes && ordem.length > 1;
    var mostra = recolhe ? [escolhido] : (f._todosCartoes || ordem.length <= 5 ? ordem : ordem.slice(0, 4));
    if (escolhido && mostra.indexOf(escolhido) < 0) mostra = mostra.concat([escolhido]);
    h += '<div class="chips" id="chipsCartao">' + mostra.map(function (c) { return '<button type="button" class="chip ' + (f.cartao_id === c.id ? 'on' : '') + '" data-a="escolherCartaoCompra" data-v="' + esc(c.id) + '"><span class="cor-chip" style="background:' + esc(c.cor || '#141414') + '"></span>' + esc(c.nome) + (c.final ? ' ' + esc(c.final) : '') + '</button>'; }).join('') +
      (recolhe ? '<button type="button" class="chip mais" data-a="verTodosCartoes" id="verMaisCartoes">Trocar cartão (' + (ordem.length - 1) + ')</button>'
        : ordem.length > 5 ? '<button type="button" class="chip mais" data-a="verTodosCartoes" id="verMaisCartoes">' + (f._todosCartoes ? 'Ver menos' : 'Ver mais (' + (ordem.length - 4) + ')') + '</button>' : '') + '</div>';
    h += '<div class="lado">' + campo('Data da compra', inData('data')) + campo('Parcelas', '<span class="passo"><button type="button" data-a="parc" data-d="-1" aria-label="Menos">−</button><b id="nParcelas">' + (f.parcelas || 1) + '</b><button type="button" data-a="parc" data-d="1" aria-label="Mais">+</button></span>') + '</div>';
    h += htmlAjusteParcelas();   // Leva 10.2
    h += '<div class="lado">' + campo('Categoria', '<select data-compracat="1" id="f_categoria">' + opcoesCat(f.categoria_id) + '</select>') +
      campo('De quem é', '<select data-comprapes="1" id="f_pessoa"><option value="">Minha</option>' + pessoasL().map(function (p) { return '<option value="' + esc(p.id) + '"' + (p.id === f.pessoa_id ? ' selected' : '') + '>' + esc(p.nome) + '</option>'; }).join('') + '</select>') + '</div>';
    if (f.pessoa_id) {
      h += campo((f.extras && f.extras.length ? 'Parte de ' + esc((porId('pessoas', f.pessoa_id) || {}).nome || 'pessoa') : 'Parte da pessoa') + ' (total da compra)', inDin('pessoa_txt'), f.extras && f.extras.length ? '' : 'Em branco = a compra toda');
      h += (f.extras || []).map(function (x, j) {
        return '<div class="lado rt"><select data-cpextp="' + j + '"><option value="">Pessoa…</option>' + pessoasL().map(function (p) { return '<option value="' + esc(p.id) + '"' + (p.id === x.pessoa_id ? ' selected' : '') + '>' + esc(p.nome) + '</option>'; }).join('') + '</select>' +
          '<span class="rtv"><input class="din" data-cpextv="' + j + '" data-din="1" inputmode="numeric" autocomplete="off" placeholder="0,00" value="' + esc(x.valor_txt || '') + '"><button type="button" class="x" data-a="cpExtTirar" data-j="' + j + '" aria-label="Tirar">×</button></span></div>';
      }).join('') + '<button type="button" class="btn sec peq" data-a="cpExtAdd" style="align-self:flex-start">+ Dividir com outra pessoa</button>';
    }
    h += htmlRateio('f', Math.abs(E.lerBRL(f.valor_txt) || 0));
    h += htmlIR(f);
    h += '<div class="calc" id="prev">' + prevCompra() + '</div>';
    if (f.id && f.cartao_id && (f.tipo || 'compra') === 'compra') {   // Leva 8.3.1: compra que se repete todo mês
      var rcK = f.recorrente_id ? porId('recorrentes', f.recorrente_id) : null;
      h += rcK && E.vivo(rcK) ? '<button type="button" class="btn sec lin" data-a="verRecorrente" data-id="' + esc(rcK.id) + '" id="btnVerRec">🔁 Recorrente todo dia ' + esc(rcK.dia) + ' · ver ou cancelar</button>'
        : '<button type="button" class="btn sec lin" data-a="marcarRecorrente" id="btnMarcarRec">🔁 É recorrente (vem todo mês)</button>';
    }
    h += '<button class="btn lin" data-a="salvarCompra" id="btnSalvar">Salvar</button>' + botaoExcluir('compras');
    return h;
  }
  function regCompra() {
    var f = st.f, moeda = f.moeda || 'BRL', r = { id: f.id, data: f.data || '', descricao: String(f.descricao || '').trim(), parcelas: Math.max(1, Math.round(E.num(f.parcelas) || 1)), cartao_id: f.cartao_id || '', origem: f.origem || 'manual', obs: f.obs || '' };
    if (moeda === 'BRL') { r.valor = E.lerBRL(f.valor_txt); r.moeda = ''; r.valor_moeda = ''; r.cotacao = ''; r.iof_pct = ''; if (f.tipo === 'credito') r.valor = -Math.abs(r.valor); }
    else { r.moeda = moeda; r.valor_moeda = E.lerBRL(f.valor_moeda_txt); r.cotacao = E.num(numBR(f.cotacao_txt)); r.iof_pct = f.iof_txt === '' || f.iof_txt == null ? E.IOF_CARTAO_EXTERIOR : E.num(numBR(f.iof_txt)); r.valor = E.valorCompraEmReais(r.valor_moeda, r.cotacao, r.iof_pct); }
    var rt = f.rateio ? E.rateioValido(partesRat(f.rateio), Math.abs(r.valor), 1) : null;
    Object.assign(r, camposIR(f));   // Leva 4.2
    r.rateio = rt ? JSON.stringify(rt) : ''; r.categoria_id = rt ? rt[0].categoria_id : (f.categoria_id || ''); r.pessoa_id = f.pessoa_id || '';   // Leva 4
    r.ir_cat = r.ir_tipo && rt && f.ir_cat !== 'tudo' ? (rt.some(function (p) { return p.categoria_id === f.ir_cat; }) ? f.ir_cat : ((f.rateio || [])[0] || {}).categoria_id || '') : '';   // Leva 10.1
    var sg = r.valor < 0 ? -1 : 1, div = [];
    if (r.pessoa_id) div.push({ pessoa_id: r.pessoa_id, valor: E.r2((E.lerBRL(f.pessoa_txt) || (f.extras && f.extras.length ? 0 : Math.abs(r.valor))) * sg) });   // estorno: a parte da pessoa também volta (abate da dívida dela)
    if (r.pessoa_id) (f.extras || []).forEach(function (x) { var v = E.lerBRL(x.valor_txt); if (x.pessoa_id && v > 0) div.push({ pessoa_id: x.pessoa_id, valor: E.r2(v * sg) }); });
    div = div.filter(function (x) { return x.valor; });
    r.pessoa_id = div.length ? div[0].pessoa_id : ''; r.pessoa_valor = div.length ? E.r2(div.reduce(function (s0, x) { return s0 + x.valor; }, 0)) : ''; r.divisao = div.length > 1 ? JSON.stringify(div) : '';
    r.fantasia = String(f.fantasia || '').trim();
    r.tipo = f.tipo === 'credito' ? 'credito' : (f.tipo || 'compra');
    r.parcelas_valores = f.pv && r.parcelas > 1 && f.pv.length === r.parcelas ? JSON.stringify(f.pv.map(function (x) { return E.r2(E.lerBRL(x) || 0); })) : '';   // Leva 10.2
    return r;
  }
  /* Leva 10.2: ajustar o valor de cada parcela (centavos do banco, taxa de embarque na 1ª…). A última recebe a diferença. */
  function totalCompraF() { var f = st.f; return (f.moeda || 'BRL') === 'BRL' ? Math.abs(E.lerBRL(f.valor_txt) || 0) : Math.abs(regCompra().valor || 0); }
  function pvPadrao(n) { return E.parcelas(totalCompraF(), n).map(function (v) { return brl(Math.abs(v)); }); }
  function htmlAjusteParcelas() {
    var f = st.f, n = Math.max(1, Math.round(E.num(f.parcelas)) || 1);
    if (n < 2) return '';
    if (!f.pv) return '<button type="button" class="link" data-a="pvLigar" id="btnAjustarParc" style="align-self:flex-end;font-size:13px">Ajustar o valor das parcelas</button>';
    var tot = totalCompraF(), soma = f.pv.reduce(function (t, x) { return t + (E.lerBRL(x) || 0); }, 0), dif = E.r2(tot - soma);
    return '<div class="parc-aj" id="ajusteParc"><div class="ed-tit"><span>Valor de cada parcela</span><button type="button" class="link" data-a="pvDesligar">Dividir igual</button></div><div class="parc-grade">' + f.pv.map(function (v, i) {
      var ult = i === f.pv.length - 1;
      return '<label><small>' + (i + 1) + 'ª</small><input class="din' + (ult ? ' rt-auto' : '') + '" data-pv="' + i + '" data-din="1" inputmode="numeric" autocomplete="off" value="' + esc(v) + '"' + (ult ? ' placeholder="diferença" title="Recebe a diferença sozinha"' : '') + '></label>';
    }).join('') + '</div><small class="pvsoma" id="pvSoma" style="color:' + (Math.abs(dif) < 0.01 ? 'var(--pos)' : 'var(--neg)') + '">' + (Math.abs(dif) < 0.01 ? '✓ Soma ' + brl(tot) : (dif > 0 ? 'Faltam ' : 'Passou ') + brl(Math.abs(dif))) + '</small><small style="font-size:11.5px;color:var(--suave)">Mude a 1ª (ex.: taxa de embarque) ou os centavos; a última se ajusta sozinha.</small></div>';
  }
  function prevCompra() {
    var k = regCompra(), c = porId('cartoes', k.cartao_id);
    var conv = k.moeda ? (k.cotacao > 0 ? '<b class="num">' + esc(E.fmtMoeda(k.valor_moeda, k.moeda)) + '</b> × ' + String(k.cotacao).replace('.', ',') + ' + IOF ' + E.pct(k.iof_pct) + '% = <b class="num">' + brl(k.valor) + '</b><br>' : 'Informe a cotação do ' + k.moeda + '.<br>') : '';
    if (!c) return conv + 'Escolha o cartão.';
    if (!k.data) return conv + 'Informe a data.';
    var mes = E.faturaDaData(c, k.data), d = E.datasFatura(c, mes), ps = E.valoresParcelas(k);
    var t = conv + 'Cai na fatura de <b>' + E.mesBR(mes) + '</b> (vence ' + E.dataBR(d.vencimento) + ')';
    if (k.parcelas > 1) { var dif1 = Math.abs(ps[0] - ps[ps.length - 1]) > 0.009 && ps.slice(1).every(function (x) { return Math.abs(x - ps[1]) < 0.009; });
      t += ' · <b class="num">' + (k.parcelas_valores && dif1 ? '1ª de ' + brl(ps[0]) + ' + ' + (k.parcelas - 1) + '× de ' + brl(ps[1]) : k.parcelas_valores ? k.parcelas + ' parcelas ajustadas' : k.parcelas + '× de ' + brl(ps[ps.length - 1])) + '</b> até ' + E.mesBR(E.mesAdd(mes, k.parcelas - 1)); }
    if (k.valor > 0 && E.num(c.limite_total)) { var l = E.limiteCartao(S.db, c.id, hoje()), livre = l.disponivel + (k.id ? E.num((porId('compras', k.id) || {}).valor) : 0) - k.valor; t += '<br>Disponível depois: <b class="num">' + brl(livre) + '</b>'; }
    t += avisoFreio(k.categoria_id, mes, k.id ? 0 : k.valor, k.parcelas, k.tipo);
    return t;
  }
  /* Leva 8.1: plano para sair das dívidas (o valor extra fica guardado neste aparelho) */
  function lerPlano() { try { return JSON.parse(localStorage.getItem('mf_plano') || '{}') || {}; } catch (e) { return {}; } }
  function gravarPlano(p) { try { localStorage.setItem('mf_plano', JSON.stringify(p)); } catch (e) {} }
  function secaoPlano(mes) {
    var cfg0 = lerPlano(), extra = E.num(cfg0.extra), ordem = cfg0.ordem === 'saldo' ? 'saldo' : 'juros', fora = cfg0.fora || {};
    var p = E.planoDividas(S.db, mes, { extra: extra, ordem: ordem, fora: fora });
    if (!p.dividas.length) return '';
    var mb = function (m) { return m === 'nunca' ? '<b style="color:var(--neg)">não acaba</b>' : E.mesBR(m); };
    var h = '<section class="cartao plano" id="planoDividas" style="display:flex;flex-direction:column;gap:10px"><div class="secao" style="margin:0"><span class="lbl">Plano para quitar</span></div>' +
      '<div class="lado"><label class="campo"><span class="k">Dá para adiantar por mês</span><input class="din" data-din="1" data-planoextra="1" inputmode="numeric" placeholder="0,00" value="' + (extra ? brl(extra) : '') + '" id="planoExtra"></label>' +
      '<div class="campo"><span class="k">Ordem</span>' + '<div class="seg" style="grid-template-columns:1fr 1fr">' + [['juros', 'Juros maior'], ['saldo', 'Menor saldo']].map(function (o) { return '<button class="' + (ordem === o[0] ? 'on' : '') + '" data-a="planoOrdem" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div></div></div>';
    h += '<div class="mini" id="planoResumo"><div><small>Livre de tudo</small><b>' + mb(p.livreNovo) + (extra && p.livreNovo !== p.livreAntes ? '<small style="display:block;font-weight:500;color:var(--suave)">hoje: ' + (p.livreAntes === 'nunca' ? 'não acaba' : E.mesBR(p.livreAntes)) + '</small>' : '') + '</b></div>' +
      (p.livreNovo === 'nunca' ? '<div><small>Juros</small><b style="color:var(--neg)">sem fim</b></div>' : '<div><small>Juros até o fim</small><b class="num">' + brl(p.jurosNovo) + '</b></div>') +
      (extra && p.economia > 0 ? '<div><small>Você economiza</small><b class="num" style="color:var(--pri)">' + brl(p.economia) + '</b></div>' : extra && p.economia === null && p.livreNovo !== 'nunca' ? '<div><small>Com o plano</small><b style="color:var(--pri)">a dívida acaba</b></div>' : '') + '</div>';
    h += '<div class="lista" id="planoLista">' + p.dividas.map(function (d) {
      var sub = (d.taxaConhecida ? E.pct(d.taxa) + '% a.m.' : 'sem taxa informada') + ' · saldo ' + brl(d.saldo) + (d.parcela ? ' · ' + brl(d.parcela) + '/mês' : '');
      var dir = d.fora ? '<span class="badge">fora do plano</span>' : '<span style="text-align:right;font-size:12.5px">' + mb(d.quitacaoNova) + (extra && d.quitacaoNova !== d.quitacaoAntes ? '<small style="display:block;color:var(--suave)">era ' + (d.quitacaoAntes === 'nunca' ? 'não acaba' : E.mesBR(d.quitacaoAntes)) + '</small>' : '') + '</span>';
      return '<button class="linha" data-a="planoFora" data-id="' + esc(d.id) + '" style="' + (d.fora ? 'opacity:.55' : '') + '"><span class="meio"><span class="n">' + (d.fora ? '' : d.posicao + 'º · ') + esc(d.nome) + '</span><span class="s">' + sub + '</span></span>' + dir + '</button>';
    }).join('') + '</div>';
    if (p.semTaxa) h += '<small style="color:var(--suave);font-size:12px">Sem taxa informada, a dívida vai para o fim da fila. Toque numa dívida para deixá-la fora do plano.</small>';
    return h + '</section>';
  }
  /** Leva 8: na hora de lançar, quanto do teto da categoria resta com esta compra (e nas próximas faturas, se parcelada). */
  function avisoFreio(catId, mes, valor, parcelasN, tipo) {
    if (!catId || !(valor > 0) || tipo === 'credito') return '';
    var fr = E.freioDaCompra(S.db, catId, mes, valor, parcelasN); if (!fr) return '';
    var m0 = fr.meses[0], cor = { ok: 'var(--pri)', perto: '#C77D0A', estourou: 'var(--neg)' }[m0.nivel];
    var t = '<div class="freio-aviso ' + m0.nivel + '" id="avisoFreio" style="margin-top:8px;padding:8px 10px;border-radius:10px;background:' + (m0.nivel === 'ok' ? 'rgba(31,90,70,.07)' : m0.nivel === 'perto' ? '#FFF4DB' : '#FDE8E6') + ';color:' + (m0.nivel === 'ok' ? 'inherit' : cor) + '">' +
      '<b>' + esc(fr.cat.nome) + '</b> em ' + E.mesBR(m0.mes) + ': ' + brl(m0.gasto) + ' de ' + brl(m0.teto) + ' com esta compra · ' + (m0.nivel === 'estourou' ? '<b>passa ' + brl(-m0.resta) + ' do teto</b>' : 'resta <b>' + brl(m0.resta) + '</b>');
    if (fr.meses.length > 1) { var est = fr.meses.slice(1).filter(function (x) { return x.nivel === 'estourou'; }); t += '<br>Parcelas de ' + brl(fr.meses[1].parcela) + ' até ' + E.mesBR(fr.meses[fr.meses.length - 1].mes) + (est.length ? ' · estoura o teto em <b>' + est.map(function (x) { return E.mesBR(x.mes); }).join(', ') + '</b>' : ''); }
    return t + '</div>';
  }
  function folhaTetos() {
    var cs = catsL().filter(function (c) { return !c.sub && !c.pai_id; }), mes = E.mesDe(hoje()), gc0 = E.gastosPorCategoria(S.db, mes), gc = {}, med = {};
    Object.keys(gc0).forEach(function (k) { var r0 = k ? E.raizCategoria(S.db, k) : ''; gc[r0] = (gc[r0] || 0) + gc0[k]; });
    for (var i = 1; i <= 3; i++) { var g1 = E.gastosPorCategoria(S.db, E.mesAdd(mes, -i)); Object.keys(g1).forEach(function (k) { var r0 = k ? E.raizCategoria(S.db, k) : ''; med[r0] = (med[r0] || 0) + g1[k] / 3; }); }
    if (!st.f.tetos) { st.f.tetos = {}; cs.forEach(function (c) { st.f.tetos[c.id] = E.num(c.teto) ? brl(E.num(c.teto)) : ''; }); }
    var ordem = cs.slice().sort(function (a, b) { return (med[b.id] || 0) - (med[a.id] || 0) || String(a.nome).localeCompare(String(b.nome), 'pt-BR'); });
    var h = cabFolha('Teto por mês');
    h += '<div class="lista" id="listaTetos">' + ordem.map(function (c) {
      return '<div class="linha" style="gap:10px"><span class="meio"><span class="n"><i class="pt" style="background:' + c.cor + '"></i>' + esc(c.nome) + '</span><span class="s">média 3 meses ' + brl(med[c.id] || 0) + ' · este mês ' + brl(gc[c.id] || 0) + '</span></span>' +
        '<input class="din" data-din="1" data-teto="' + esc(c.id) + '" inputmode="numeric" placeholder="sem teto" value="' + esc(st.f.tetos[c.id] || '') + '" style="width:120px;text-align:right"></div>';
    }).join('') + '</div>';
    return h + '<button class="btn lin" data-a="salvarTetos" id="btnSalvar">Salvar tetos</button>';
  }
  // cartão
  function folhaCartao() {
    var f = st.f, h = cabFolha(f.id ? 'Editar cartão' : 'Novo cartão');
    h += campo('Nome', inTxt('nome', 'Ex.: Nubank, C6 Carbon'));
    h += '<div class="lado">' + campo('Banco', inTxt('banco', '')) + campo('Final', inTxt('final', '1234', 'inputmode="numeric" maxlength="4"')) + '</div>';
    var fn = f.funcao || (f.id ? '' : 'credito');   // Leva 3.4: crédito, débito ou múltiplo
    h += campo('Função', seg('funcao', fn, [['credito', 'Crédito'], ['debito', 'Débito'], ['multiplo', 'Múltiplo']]));
    if (fn !== 'debito') {
      h += campo('Limite', seg('sem_limite', f.sem_limite ? 'sim' : 'nao', [['nao', 'Tem limite'], ['sim', 'Sem limite pré-definido']]));
      if (!f.sem_limite) {
        h += campo('Limite total', inDin('limite_txt'));
        h += '<div id="limBanco">' + htmlLimBanco() + '</div>';
      }
      h += '<div class="lado">' + campo('Pontos por dólar', inTxt('pts_txt', 'Ex.: 2,2', 'inputmode="decimal"')) + campo('Dólar dos pontos (opcional)', inTxt('cot_pts_txt', 'Ex.: 6,2669', 'inputmode="decimal"')) + '</div>';
      h += '<div class="lado">' + campo('Dia do fechamento', inTxt('dia_fechamento', 'Ex.: 3', 'inputmode="numeric"')) + campo('Dia do vencimento', inTxt('dia_vencimento', 'Ex.: 10', 'inputmode="numeric"')) + '</div>';
    }
    var contasL = vivos('contas');
    if (contasL.length) h += campo('Conta ligada (opcional)', '<div class="chips" id="contaCartao"><button type="button" class="chip ' + (!f.conta_id ? 'on' : '') + '" data-a="set" data-f="conta_id" data-v="">Nenhuma</button>' +
      contasL.map(function (k) { return '<button type="button" class="chip ' + (f.conta_id === k.id ? 'on' : '') + '" data-a="set" data-f="conta_id" data-v="' + esc(k.id) + '">' + esc(k.apelido || k.banco) + '</button>'; }).join('') + '</div>');
    h += campo('Cor', '<div class="cores">' + CORES.map(function (c) { return '<button type="button" class="cor ' + ((f.cor || CORES[0]) === c ? 'on' : '') + '" style="background:' + c + '" data-a="set" data-f="cor" data-v="' + c + '" aria-label="Cor ' + c + '"></button>'; }).join('') + '</div>');
    h += campo('Validade', inTxt('_validade', 'MM/AA', 'inputmode="numeric" maxlength="5" autocomplete="cc-exp"'));
    h += sw('bloqueado', !!f.bloqueado, 'Cartão bloqueado (novo, aguardando desbloqueio)');
    if (f.bloqueado) h += campo('Recebido em (opcional)', inData('recebido_em'));
    var sit = E.valida(f.cancelado_em) ? 'cancelado' : (f.inativo === true || f.inativo === 'true') ? 'inativo' : 'ativo';   // Leva 8.3.2
    h += campo('Situação', '<div class="seg" id="segSituacao">' + [['ativo', 'Ativo'], ['inativo', 'Inativo'], ['cancelado', 'Cancelado']].map(function (o) { return '<button type="button" class="' + (sit === o[0] ? 'on' : '') + '" data-a="cartaoSituacao" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div>',
      sit === 'inativo' ? 'Guardado, sem uso: não aparece para lançar compra e vai para o fim da lista.' : sit === 'cancelado' ? 'Parcelas que faltam continuam nas faturas.' : '');
    if (sit === 'cancelado') h += campo('Cancelado em', inData('cancelado_em'));
    h += '<span style="font-size:12px;color:var(--suave);line-height:1.45">Bloqueio, validade e situação ficam iguais no Minhas Milhas.</span>';
    h += '<button class="btn lin" data-a="salvarCartao" id="btnSalvar">Salvar</button>' + botaoExcluir('cartoes');
    return h;
  }

  // cadastro funcional
  function folhaFuncional() {
    var f = st.f, h = cabFolha('Cadastro funcional');
    var tabs = {}; vivos('tabelas_fiscais').forEach(function (t) { if (t.tipo === 'salarial') { var n = E.json(t.dados, {}).nome; if (n) tabs[n] = 1; } });
    var refs = []; for (var i = 1; i <= 15; i++) refs.push('R-' + E.pad(i));
    h += '<div class="lado">' + campo('Matrícula', inTxt('matricula', '')) + campo('Admissão', inData('admissao')) + '</div>';
    h += campo('Cargo', inTxt('cargo', 'Ex.: Agente Administrativo'));
    h += '<div class="lado">' + campo('Vínculo', inTxt('vinculo', 'Ex.: Estatutário')) + campo('Lotação', inTxt('lotacao', '')) + '</div>';
    h += '<div class="lado">' + campo('Tabela salarial', '<select id="f_tabela" data-f="tabela"><option value="">—</option>' + Object.keys(tabs).sort().map(function (n) { return '<option ' + (f.tabela === n ? 'selected' : '') + '>' + esc(n) + '</option>'; }).join('') + '</select>') +
      campo('Referência atual', '<select id="f_referencia" data-f="referencia"><option value="">—</option>' + refs.map(function (r) { return '<option ' + (f.referencia === r ? 'selected' : '') + '>' + r + '</option>'; }).join('') + '</select>') + '</div>';
    h += '<div class="lado">' + campo('Próxima referência em', inData('proxima_ref')) + campo('Sobe a cada (anos)', inTxt('ref_intervalo_anos', '2', 'inputmode="numeric"')) + '</div>';
    h += '<div class="lado">' + campo('Quinquênio (% cada)', inTxt('quinquenio_pct', '5', 'inputmode="decimal"')) + campo('A cada (anos)', inTxt('quinquenio_anos', '5', 'inputmode="numeric"')) + '</div>';
    h += '<div class="lado">' + campo('Carga semanal (h)', inTxt('carga_semanal', '40', 'inputmode="numeric"')) + campo('Divisor da hora (mês)', inTxt('divisor_horas', '200', 'inputmode="numeric"')) + '</div>';
    h += campo('Previdência', seg('regime', f.regime === 'inss' ? 'inss' : 'rpps', [['rpps', 'RioPretoPrev (RPPS)'], ['inss', 'INSS']]));
    h += '<div class="lado">' + campo('Dependentes (IR)', inTxt('dependentes', '0', 'inputmode="numeric"')) + campo('Margem consignável %', inTxt('margem_pct', '35', 'inputmode="decimal"')) + '</div>';
    h += '<div class="lado">' + campo('Auxílio-alimentação (cartão)', inDin('aux_txt')) + campo('Auxílio-saúde', inDin('saude_txt')) + '</div>';
    h += campo('Anotações', '<textarea id="f_obs" data-f="obs" rows="2">' + esc(f.obs || '') + '</textarea>');
    h += '<button class="btn lin" data-a="salvarFuncional" id="btnSalvar">Salvar</button>';
    return h;
  }

  // rubrica
  var FORMAS_PROV = [['fixo', 'Valor'], ['tabela', 'Tabela'], ['pct', '%'], ['quinquenio', 'Quinquênio'], ['hora_extra', 'Hora extra']];
  var BASES_CURTO = { prev: 'Prev.', ir: 'IR', adicional: 'Adic.', hora_extra: 'HE', margem: 'Margem' };
  function folhaRubrica() {
    var f = st.f, prov = f.tipo !== 'desconto', forma = f.forma || 'fixo';
    var h = cabFolha(f.id ? 'Editar rubrica' : (prov ? 'Novo provento' : 'Novo desconto'));
    h += seg('tipo', prov ? 'provento' : 'desconto', [['provento', 'Provento'], ['desconto', 'Desconto']]);
    h += campo('Nome', inTxt('nome', prov ? 'Ex.: Vencimento, Função gratificada' : 'Ex.: Sindicato, Plano de saúde'));
    if (prov) {
      h += '<div class="chips" id="formas">' + FORMAS_PROV.map(function (o) { return '<button type="button" class="chip ' + (forma === o[0] ? 'on' : '') + '" data-a="set" data-f="forma" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div>';
      if (forma === 'fixo') h += campo('Valor', inDin('valor_txt'));
      if (forma === 'pct') h += campo('Percentual sobre a base "Adicionais"', inTxt('valor_pct', 'Ex.: 10', 'inputmode="decimal"'));
      if (forma === 'tabela') h += '<div class="calc">Valor da tabela salarial pela sua referência no mês (cadastro funcional).</div>';
      if (forma === 'quinquenio') h += '<div class="calc">Automático: nº de quinquênios desde a admissão × % por quinquênio, sobre a base "Adicionais".</div>';
      if (forma === 'hora_extra') h += '<div class="lado">' + campo('Horas', inTxt('quantidade', 'Ex.: 10', 'inputmode="decimal"')) + campo('Adicional %', inTxt('valor_pct', '50', 'inputmode="decimal"')) + '</div>';
      if (forma === 'fixo' || forma === 'tabela') h += sw('reajusta', f.reajusta, 'Reajusta com os aumentos');
      h += campo('Entra na base de', '<div class="chips" id="bases">' + E.BASES.map(function (b) {
        var on = (f.bases || []).indexOf(b.id) >= 0;
        return '<button type="button" class="chip ' + (on ? 'on' : '') + '" data-a="base" data-b="' + b.id + '" aria-pressed="' + on + '">' + b.nome + '</button>';
      }).join('') + '</div>');
    } else {
      h += seg('forma', forma === 'pct' ? 'pct' : 'fixo', [['fixo', 'Valor'], ['pct', '% do bruto']]);
      h += forma === 'pct' ? campo('Percentual', inTxt('valor_pct', 'Ex.: 1', 'inputmode="decimal"')) : campo('Valor', inDin('valor_txt'));
      h += sw('deduz_ir', f.deduz_ir, 'Pensão alimentícia (deduz do IR)');
    }
    h += '<div class="lado">' + campo('Desde', inData('inicio')) + campo('Até (opcional)', inData('fim')) + '</div>';
    if (f.id && !f.fim) h += '<button type="button" class="btn sec peq" data-a="encerrarRubrica" style="align-self:flex-start">Encerrar neste mês</button>';
    h += campo('Portarias e documentos (opcional)', '<div class="anexos" id="anexos">' + (f.anexos || []).map(function (x, i) {
      return '<div class="anexo"><a href="' + esc(x.url) + '" target="_blank" rel="noopener">' + esc(x.nome) + '</a><button type="button" class="x" data-a="tirarAnexo" data-i="' + i + '" aria-label="Tirar anexo" style="border:none;background:none;color:var(--cinza)">×</button></div>';
    }).join('') + '<label class="enviar">' + (st.enviando ? 'Enviando…' : '+ Anexar portaria (PDF ou foto)') + '<input type="file" id="upPortaria" accept="application/pdf,image/*" data-up="portarias"></label></div>');
    h += '<div class="calc" id="prev">' + prevRubrica() + '</div>';
    h += '<button class="btn lin" data-a="salvarRubrica" id="btnSalvar">Salvar</button>' + botaoExcluir('rubricas');
    return h;
  }
  function regRubrica() {
    var f = st.f, prov = f.tipo !== 'desconto', forma = prov ? (f.forma || 'fixo') : (f.forma === 'pct' ? 'pct' : 'fixo');
    var bases = prov ? (f.bases || []).slice() : [];
    var valor = forma === 'fixo' ? E.lerBRL(f.valor_txt) : (forma === 'pct' || forma === 'hora_extra') ? E.num(numBR(f.valor_pct === '' || f.valor_pct == null ? (forma === 'hora_extra' ? '50' : '') : f.valor_pct)) : '';
    return { id: f.id, nome: String(f.nome || '').trim(), tipo: prov ? 'provento' : 'desconto', forma: forma, valor: valor,
      quantidade: forma === 'hora_extra' ? E.num(numBR(f.quantidade)) : '', bases: JSON.stringify(bases),
      base_pct: bases.indexOf('adicional') >= 0, incide_prev: bases.indexOf('prev') >= 0, incide_ir: bases.indexOf('ir') >= 0,
      reajusta: (forma === 'fixo' || forma === 'tabela') && prov ? !!f.reajusta : false, deduz_ir: !prov && !!f.deduz_ir,
      inicio: f.inicio || '', fim: f.fim || '', obs: f.obs || '', anexos: JSON.stringify(f.anexos || []) };
  }
  function prevRubrica() {
    var r = regRubrica(), db = simular('rubricas', r), mes = st.mes;
    var antes = E.holerite(S.db, mes), depois = E.holerite(db, mes), dif = E.r2(depois.liquido - antes.liquido);
    return 'Líquido de ' + E.mesBR(mes) + ': <b class="num">' + brl(depois.liquido) + '</b>' + (dif ? ' (' + (dif > 0 ? '+' : '') + brl(dif) + ')' : '');
  }

  // aumento
  function opcoesAlvo() {
    var l = [['tabela', 'Tabela salarial (vencimento)'], ['todas', 'Todas as reajustáveis'], ['aux_alimentacao', 'Auxílio-alimentação']];
    vivos('rubricas').filter(function (r) { return r.tipo === 'provento' && r.forma !== 'tabela' && r.forma !== 'quinquenio' && r.forma !== 'pct' && r.forma !== 'hora_extra'; })
      .sort(function (a, b) { return String(a.nome).localeCompare(String(b.nome), 'pt-BR'); }).forEach(function (r) { l.push(['rubrica:' + r.id, r.nome]); });
    return l;
  }
  function folhaAumento() {
    var f = st.f, h = cabFolha(f.id ? 'Editar reajuste' : 'Reajuste');
    h += '<div class="lado">' + campo('Percentual', inTxt('pct_txt', 'Ex.: 5,4', 'inputmode="decimal"')) + campo('A partir de', inData('data')) + '</div>';
    h += campo('Aplica em', '<div class="chips" id="alvos">' + opcoesAlvo().map(function (o) { return '<button type="button" class="chip ' + ((f.alvo || 'tabela') === o[0] ? 'on' : '') + '" data-a="set" data-f="alvo" data-v="' + esc(o[0]) + '">' + esc(o[1]) + '</button>'; }).join('') + '</div>');
    h += campo('Base legal / observação', inTxt('obs', 'Ex.: LC 815/2026'));
    h += '<div class="calc" id="prev">' + prevAumento() + '</div>';
    h += '<button class="btn lin" data-a="salvarAumento" id="btnSalvar">Salvar</button>' + botaoExcluir('aumentos');
    return h;
  }
  function regAumento() { var f = st.f; return { id: f.id, data: f.data || '', pct: E.num(numBR(f.pct_txt)), alvo: f.alvo || 'tabela', obs: f.obs || '' }; }
  function prevAumento() {
    var a = regAumento();
    if (!a.data || !a.pct) return 'Informe o % e a data: o app recalcula bruto, descontos e líquido.';
    var mes = E.mesDe(a.data), semEste = simular('aumentos', Object.assign({}, a, { excluido: true }));
    var antes = E.holerite(semEste, mes), depois = E.holerite(simular('aumentos', a), mes);
    if (a.alvo === 'aux_alimentacao') return 'Em ' + E.mesBR(mes) + ': auxílio-alimentação <b class="num">' + brl((antes.beneficios[0] || {}).valor || 0) + ' → ' + brl((depois.beneficios[0] || {}).valor || 0) + '</b>';
    return 'Em ' + E.mesBR(mes) + ': bruto <b class="num">' + brl(antes.bruto) + ' → ' + brl(depois.bruto) + '</b> · líquido <b class="num">' + brl(antes.liquido) + ' → ' + brl(depois.liquido) + '</b>';
  }

  // receita avulsa
  function folhaReceita() {
    var f = st.f, h = cabFolha(f.id ? 'Editar receita' : 'Receita avulsa');
    h += campo('Descrição', inTxt('descricao', 'Ex.: Honorários — inventário'));
    h += '<div class="lado">' + campo('Valor total', inDin('valor_txt')) + campo('Sua parte (%)', inTxt('parte_txt', '100', 'inputmode="decimal"')) + '</div>';
    h += '<div class="lado">' + campo('Recebido em', inData('data')) + campo('Cliente', inTxt('cliente', '')) + '</div>';
    h += sw('carne_leao', f.carne_leao, 'Carnê-leão (pago por pessoa física)');
    if (f.carne_leao) h += campo('Livro-caixa do mês (opcional)', inDin('livro_txt'));
    h += '<div class="calc" id="prev">' + prevReceita() + '</div>';
    h += '<button class="btn lin" data-a="salvarReceita" id="btnSalvar">Salvar</button>' + botaoExcluir('receitas');
    return h;
  }
  function regReceita() {
    var f = st.f, parte = numBR(f.parte_txt);
    return { id: f.id, data: f.data || '', descricao: String(f.descricao || '').trim(), cliente: String(f.cliente || '').trim(), valor: E.lerBRL(f.valor_txt),
      parte_pct: parte === '' ? 100 : parte, carne_leao: !!f.carne_leao, livro_caixa: f.carne_leao ? E.lerBRL(f.livro_txt) : 0, obs: f.obs || '' };
  }
  function prevReceita() {
    var r = regReceita();
    if (!r.valor || !r.data) return 'Informe valor e data.';
    var t = 'Sua parte: <b class="num">' + brl(E.parteDe(r)) + '</b>';
    if (r.carne_leao) { var cl = E.carneLeao(simular('receitas', r).receitas, E.mesDe(r.data), S.db.tabelas_fiscais); t += ' · carnê-leão de ' + E.mesBR(E.mesDe(r.data)) + ': <b class="num">' + brl(cl.valor) + '</b>'; }
    return t;
  }

  // empréstimo
  function folhaEmprestimo() {
    var f = st.f, h = cabFolha(f.id ? 'Editar empréstimo' : 'Novo empréstimo');
    h += '<div class="chips">' + Object.keys(E.TIPOS_EMP).map(function (k) { return '<button type="button" class="chip ' + (f.tipo === k ? 'on' : '') + '" data-a="set" data-f="tipo" data-v="' + k + '">' + E.TIPOS_EMP[k] + '</button>'; }).join('') + '</div>';
    var contas = vivos('contas');
    if (contas.length) h += campo('Banco / conta', '<div class="chips" id="contasEmp"><button type="button" class="chip ' + (!f.conta_id ? 'on' : '') + '" data-a="set" data-f="conta_id" data-v="">Outro</button>' +
      contas.map(function (c) { return '<button type="button" class="chip ' + (f.conta_id === c.id ? 'on' : '') + '" data-a="set" data-f="conta_id" data-v="' + esc(c.id) + '">' + esc(c.apelido || c.banco) + '</button>'; }).join('') + '</div>');
    h += campo('Credor', inTxt('credor', 'Ex.: Banco do Brasil, Stone'));
    h += '<div class="lado">' + campo('Valor recebido', inDin('valor_txt')) + campo('Nº de parcelas', inTxt('parcelas', 'Ex.: 48', 'inputmode="numeric"')) + '</div>';
    h += '<div class="lado">' + campo('Valor da parcela', inDin('parcela_txt')) + campo('1ª parcela', inData('primeira')) + '</div>';
    h += '<div class="lado">' + campo('Taxa % a.m. (opcional)', inTxt('taxa_txt', 'calcula sozinho', 'inputmode="decimal"')) + campo('CET % a.m. (opcional)', inTxt('cet_txt', '', 'inputmode="decimal"')) + '</div>';
    var cs = cartoesCredito();
    if (f.tipo !== 'consignado' && cs.length) h += campo('Pago na fatura do cartão', '<div class="chips"><button type="button" class="chip ' + (!f.cartao_id ? 'on' : '') + '" data-a="set" data-f="cartao_id" data-v="">Não</button>' +
      cs.map(function (c) { return '<button type="button" class="chip ' + (f.cartao_id === c.id ? 'on' : '') + '" data-a="set" data-f="cartao_id" data-v="' + esc(c.id) + '">' + esc(c.nome) + '</button>'; }).join('') + '</div>');
    if (!f.cartao_id) h += sw('em_folha', f.em_folha, 'Descontado em folha');
    h += campo('Quitado em (opcional)', inData('quitado_em'));
    h += '<div class="calc" id="prev">' + prevEmprestimo() + '</div>';
    h += '<button class="btn lin" data-a="salvarEmprestimo" id="btnSalvar">Salvar</button>' + botaoExcluir('emprestimos');
    return h;
  }
  function regEmprestimo() {
    var f = st.f, tx = numBR(f.taxa_txt), cet = numBR(f.cet_txt);
    return { id: f.id, tipo: f.tipo || 'outro', credor: String(f.credor || '').trim(), valor: E.lerBRL(f.valor_txt), parcelas: Math.round(E.num(numBR(f.parcelas))),
      parcela_valor: E.lerBRL(f.parcela_txt), taxa_am: tx === '' ? '' : tx, cet_am: cet === '' ? '' : cet, primeira: f.primeira || '', em_folha: !f.cartao_id && !!f.em_folha,
      quitado_em: f.quitado_em || '', cartao_id: f.cartao_id || '', conta_id: f.conta_id || '', obs: f.obs || '' };
  }
  function prevEmprestimo() {
    var e = regEmprestimo();
    if (!e.parcelas || !e.parcela_valor || !e.primeira) return 'Informe parcelas, valor da parcela e a 1ª parcela.';
    var s = E.situacaoEmprestimo(e, E.mesDe(hoje()));
    var t = 'Quitação: <b>' + E.mesBR(s.quitacao) + '</b> · saldo hoje <b class="num">' + brl(s.saldo) + '</b> · ' + s.pagas + '/' + e.parcelas + ' pagas';
    if (e.valor) t += '<br>Taxa ' + (s.taxaInformada ? 'informada' : 'calculada') + ': <b>' + E.pct(s.taxa) + '% a.m.</b> · custo total <b class="num">' + brl(s.custoTotal) + '</b>';
    if (e.cartao_id) { var cc = porId('cartoes', e.cartao_id); if (cc) t += '<br>Parcelas na fatura do ' + esc(cc.nome) + ' a partir de ' + E.mesBR(E.faturaDaData(cc, e.primeira)) + '.'; }
    if (e.em_folha) {
      var mes = E.mesDe(hoje()), semEste = simular('emprestimos', Object.assign({}, e, { excluido: true })), h = E.holerite(semEste, mes);
      if (E.parcelaNoMes(e, mes) && e.parcela_valor > h.margem.livre + 0.005) t += '<br><b>Passa da margem livre (' + brl(h.margem.livre) + ').</b>';
    }
    return t;
  }

  // tabela fiscal
  function folhaTabela() {
    var f = st.f, t = f.tipo, h = cabFolha(E.NOMES_TABELAS[t]);
    h += '<div class="lado">' + campo('Vale a partir de', inData('vigencia')) + campo('Base legal', inTxt('obs', 'Ex.: Lei 15.270/2025')) + '</div>';
    if (t === 'salarial') {
      h += campo('Nome da tabela', inTxt('nome', 'Ex.: Nível Médio'));
      h += '<div class="refs">' + Object.keys(f.refs || {}).sort().map(function (k) { return '<label>' + esc(k) + '<input data-ref="' + esc(k) + '" value="' + esc(f.refs[k]) + '" inputmode="decimal"></label>'; }).join('') + '</div>';
    } else if (t === 'irpf') {
      h += '<span class="lbl">Faixas da base mensal</span><div class="faixas"><div class="f lbl" style="font-size:10px"><span>Até (vazio = acima)</span><span>Alíquota %</span><span>Deduzir</span><span></span></div>' +
        (f.faixas || []).map(function (x, i) { return '<div class="f"><input data-fx="' + i + ':ate" value="' + esc(x.ate == null ? '' : brl(x.ate)) + '" inputmode="decimal"><input data-fx="' + i + ':aliq" value="' + esc(fmtNum(x.aliq)) + '" inputmode="decimal"><input data-fx="' + i + ':deduzir" value="' + esc(brl(x.deduzir || 0)) + '" inputmode="decimal"><button class="x" data-a="tirarFaixa" data-i="' + i + '" aria-label="Tirar faixa">×</button></div>'; }).join('') +
        '</div><button class="btn sec peq" data-a="addFaixa" style="align-self:flex-start">+ Faixa</button>';
      h += '<div class="lado">' + campo('Dedução por dependente', inDin('dependente')) + campo('Desconto simplificado', inDin('simplificado')) + '</div>';
    } else if (t === 'irpf_redutor') {
      h += '<div class="lado">' + campo('Zera o imposto até', inDin('isento_ate')) + campo('Redução máxima', inDin('reducao_max')) + '</div>';
      h += campo('Reduz até (rendimento)', inDin('ate'));
      h += '<div class="lado">' + campo('Redução = a −', inTxt('a', '978,62', 'inputmode="decimal"')) + campo('b × rendimento', inTxt('b', '0,133145', 'inputmode="decimal"')) + '</div>';
    } else {
      h += seg('modo', f.modo === 'progressiva' ? 'progressiva' : 'linear', [['linear', 'Alíquota única'], ['progressiva', 'Progressiva']]);
      if (f.modo === 'progressiva') {
        h += '<div class="faixas"><div class="f dois lbl" style="font-size:10px"><span>Até</span><span>Alíquota %</span><span></span></div>' +
          (f.faixas || []).map(function (x, i) { return '<div class="f dois"><input data-fx="' + i + ':ate" value="' + esc(x.ate == null ? '' : brl(x.ate)) + '" inputmode="decimal"><input data-fx="' + i + ':aliq" value="' + esc(fmtNum(x.aliq)) + '" inputmode="decimal"><button class="x" data-a="tirarFaixa" data-i="' + i + '" aria-label="Tirar faixa">×</button></div>'; }).join('') +
          '</div><button class="btn sec peq" data-a="addFaixa" style="align-self:flex-start">+ Faixa</button>';
      } else h += campo('Alíquota %', inTxt('aliquota', '14', 'inputmode="decimal"'));
      h += campo('Teto da base (opcional)', inDin('teto'));
      h += sw('truncar', f.truncar, 'Cortar os centavos (como no holerite)');
    }
    h += '<button class="btn lin" data-a="salvarTabela" id="btnSalvar">Salvar</button>' + botaoExcluir('tabelas_fiscais');
    return h;
  }
  function formTabela(t, nova) {
    var d = E.json(t.dados, {}), f = { tipo: t.tipo, vigencia: nova ? '' : t.vigencia, obs: nova ? '' : (t.obs || ''), id: nova ? '' : t.id };
    if (t.tipo === 'salarial') { f.nome = d.nome || ''; f.refs = {}; for (var i = 1; i <= 15; i++) { var k = 'R-' + E.pad(i); f.refs[k] = d.refs && d.refs[k] != null ? brl(d.refs[k]) : ''; } }
    else if (t.tipo === 'irpf') { f.faixas = (d.faixas || []).map(function (x) { return { ate: x.ate, aliq: x.aliq, deduzir: x.deduzir }; }); f.dependente = brl(d.dependente || 0); f.simplificado = brl(d.simplificado || 0); }
    else if (t.tipo === 'irpf_redutor') { ['isento_ate', 'reducao_max', 'ate'].forEach(function (k) { f[k] = brl(d[k] || 0); }); f.a = fmtNum(d.a); f.b = fmtNum(d.b); }
    else { f.truncar = d.arred === 'truncar'; f.modo = d.modo === 'progressiva' ? 'progressiva' : 'linear'; f.aliquota = fmtNum(d.aliquota); f.teto = E.num(d.teto) ? brl(d.teto) : ''; f.faixas = (d.faixas || []).map(function (x) { return { ate: x.ate, aliq: x.aliq }; }); }
    return f;
  }
  function dadosTabela() {
    var f = st.f, faixas = function (comDeduzir) {
      return (f.faixas || []).map(function (x) { var o = { ate: x.ate === '' || x.ate == null ? null : E.num(x.ate), aliq: E.num(x.aliq) }; if (comDeduzir) o.deduzir = E.num(x.deduzir); return o; })
        .sort(function (a, b) { return (a.ate == null ? Infinity : a.ate) - (b.ate == null ? Infinity : b.ate); });
    };
    if (f.tipo === 'salarial') { var refs = {}; Object.keys(f.refs || {}).forEach(function (k) { var v = E.lerBRL(f.refs[k]); if (v > 0) refs[k] = v; }); return { nome: String(f.nome || '').trim(), refs: refs }; }
    if (f.tipo === 'irpf') return { faixas: faixas(true), dependente: E.lerBRL(f.dependente), simplificado: E.lerBRL(f.simplificado) };
    if (f.tipo === 'irpf_redutor') return { isento_ate: E.lerBRL(f.isento_ate), reducao_max: E.lerBRL(f.reducao_max), ate: E.lerBRL(f.ate), a: E.num(numBR(f.a)), b: E.num(numBR(f.b)) };
    var o = { modo: f.modo === 'progressiva' ? 'progressiva' : 'linear', teto: f.teto ? E.lerBRL(f.teto) : '' };
    if (f.truncar) o.arred = 'truncar';
    if (o.modo === 'progressiva') o.faixas = faixas(false); else o.aliquota = E.num(numBR(f.aliquota));
    return o;
  }

  /** Cópia do banco com um registro trocado — para mostrar o efeito antes de salvar. */
  function simular(tabela, reg) {
    var db = {}; Object.keys(S.db).forEach(function (k) { db[k] = S.db[k]; });
    var id = reg.id || '__novo';
    db[tabela] = (S.db[tabela] || []).filter(function (x) { return x.id !== id; }).concat([Object.assign({}, reg, { id: id })]);
    return db;
  }
  function atualizarPrevia() {
    var el = document.getElementById('prev'); if (!el) return;
    var fn = { rubrica: prevRubrica, aumento: prevAumento, receita: prevReceita, emprestimo: prevEmprestimo, compra: prevCompra, conta: prevConta }[st.folha];
    if (fn) try { el.innerHTML = fn(); } catch (e) { console.error(e); }
  }

  // ------------------------------------------------------------ ações
  function salvarOuAvisar(tabela, reg, msgs, okMsg) {
    for (var i = 0; i < msgs.length; i++) if (msgs[i][0]) { toast(msgs[i][1]); return false; }
    S.salvar(tabela, reg);
    st.folha = null; try { history.back(); } catch (e) {}
    toast(okMsg); return true;
  }
  var A = {
    ir: function (d) { ir(d.t); },
    // Leva 4 — importar fatura
    extVoltar: function () { st.ext = null; st.abaBancos = 'contas'; ir('cartoes'); },
    extConta: function (d) { st.ext.conta_id = d.v; st.ext.semConta = false; render(); },
    extFiltro: function (d) { st.ext.filtro = d.v; st.ext.aberto = -1; render(); },
    extAbre: function (d) { var i = +d.i; st.ext.aberto = st.ext.aberto === i ? -1 : i; st.ext.novaPessoa = -1; render(); },
    extIgnorar: function (d) { var e = st.ext.esc[+d.i]; e.ignorar = !e.ignorar; render(); },
    extMesmo: function (d) {
      var x = st.ext, b = x.esc[+d.i], n = 0;
      x.esc.forEach(function (e, j) { if (j !== +d.i && e.contra === b.contra && !x.leitura.itens[j].antes) { ['tipo', 'categoria_id', 'pessoa_id', 'fantasia'].forEach(function (k) { e[k] = b[k]; }); n++; } });
      toast(n + ' lançamento(s) iguais ajustados'); render();
    },
    extCriaBolao: function (d) {
      var x = st.ext, nome = String(x.nomeBolao || '').trim();
      if (!nome) { toast('Dê um nome ao bolão'); return; }
      var id = S.novoId('bo'); S.salvar('boloes', { id: id, nome: nome, data: x.leitura.itens[+d.i].data, categoria_id: 'cat-apostas', participantes: '[]', encerrado: false });
      x.esc[+d.i].bolao_id = id; x.novoBolao = -1; x.nomeBolao = ''; toast('Bolão criado'); render();
    },
    extBolaoIgual: function (d) {
      var x = st.ext, b = x.esc[+d.i], js = parecidasBolao(+d.i);
      js.forEach(function (j) { var e = x.esc[j]; e.tipo = 'bolao'; e.bolao_id = b.bolao_id; e.categoria_id = ''; if (!e.pessoa_id) { var pn = E.pessoaPorNome(S.db, x.leitura.itens[j].detalhe); if (pn) e.pessoa_id = pn.id; } });
      toast(js.length + ' entrada(s) no bolão'); render();
    },
    extCriaPessoa: function (d) {
      var x = st.ext, nome = String(x.nomeNova || x.leitura.itens[+d.i].detalhe || '').trim();
      if (!nome) { toast('Informe o nome'); return; }
      var id = S.novoId('pe'); S.salvar('pessoas', { id: id, nome: nome });
      x.esc[+d.i].pessoa_id = id; x.novaPessoa = -1; x.nomeNova = ''; toast('Pessoa criada'); render();
    },
    extSalvar: function () {
      var x = st.ext, l = x.leitura, ct = porId('contas', x.conta_id);
      if (!ct) { toast('Escolha a conta'); return; }
      var faltam = x.esc.filter(function (e, i) { return !l.itens[i].antes && !e.ignorar && ((e.tipo === 'pessoa' && !e.pessoa_id) || (e.tipo === 'fatura' && !e.cartao_id) || (e.tipo === 'bolao' && !e.bolao_id) || (e.tipo === 'investimento' && !e.investimento_id)); }).length;
      if (faltam) { toast(faltam + ' linha(s) sem pessoa, cartão ou bolão: escolha ou mude o tipo'); return; }
      var impId = S.novoId('im'), r = E.movimentosDaImportacao(S.db, x.conta_id, l, x.esc, function () { return S.novoId('mv'); });
      garantirCategorias();
      r.novos.forEach(function (m) {
        m.importacao_id = impId;
        if (m.tipo === 'pessoa') { var lid = S.novoId('pl'); S.salvar('pessoa_lanc', { id: lid, pessoa_id: m.pessoa_id, data: m.data, tipo: m.valor > 0 ? 'recebi' : 'emprestei', valor: Math.abs(m.valor), conta_id: m.conta_id, obs: (m.obs || m.descricao) + ' · extrato' }); m.lanc_id = lid; }
        if (m.tipo === 'investimento' && m.investimento_id) S.salvar('invest_movs', { id: S.novoId('im'), investimento_id: m.investimento_id, data: m.data, tipo: m.valor < 0 ? 'aporte' : 'resgate', valor: Math.abs(m.valor), dono: m.invest_dono || 'eu', obs: 'extrato · ' + m.descricao, mov_id: m.id });
        if (m.tipo === 'fatura') { var pg = E.pagamentoFatura(S.db, m.cartao_id, m.fatura_mes); S.salvar('faturas', { id: (pg && pg.id) || (m.cartao_id + '|' + m.fatura_mes), cartao_id: m.cartao_id, mes: m.fatura_mes, paga: true, pago_valor: Math.abs(m.valor), pago_em: m.data }); }
        S.salvar('movimentos', m);
      });
      x.esc.forEach(function (e, i) { if (!l.itens[i].antes && !e.ignorar && e.tipo !== 'fatura' && e.tipo !== 'emprestimo' && e.tipo !== 'bolao' && e.tipo !== 'investimento' && (e.fonte !== 'aprendido' || e.tipo !== 'gasto' || e.categoria_id)) aprenderMov(e); });
      var outraMoeda = (l.moeda || 'BRL') !== (ct.moeda || 'BRL'), nct = (outraMoeda || !ct.saldo_em || l.ate >= ct.saldo_em) ? contaComSaldo(ct, l) : null;
      var antesConta = nct ? JSON.stringify({ conta_id: ct.id, saldo: ct.saldo, saldo_em: ct.saldo_em || '', negativo_desde: ct.negativo_desde || '', saldos_moedas: ct.saldos_moedas || '' }) : '';   // Leva 7.1: para desfazer
      if (nct) S.salvar('contas', nct);
      S.salvar('importacoes', { id: impId, antes: antesConta, cartao_id: '', conta_id: x.conta_id, mes: E.mesDe(l.ate), banco: l.bancoNome + ' · extrato', vencimento: '', total: l.saldoFinal == null ? '' : l.saldoFinal, soma: l.soma, linhas: l.itens.length, novas: r.novos.length, repetidas: r.repetidos.length, arquivo: String(x.arquivo || '').slice(0, 120) });
      st.ext = null; st.abaBancos = 'contas';
      toast(r.novos.length ? r.novos.length + ' lançamentos importados · saldo da conta atualizado' : 'Nada novo · saldo da conta atualizado'); ir('cartoes');
    },
    impVoltar: function () { var c = st.imp && st.imp.cartao_id; st.imp = null; st.param = c; ir(c ? 'cartao' : 'cartoes'); },
    impCartao: function (d) { st.imp.cartao_id = d.v; st.imp.compartilhado = false; render(); },
    impFiltro: function (d) { st.imp.filtro = d.v; st.imp.aberto = -1; render(); },
    impAbre: function (d) { var i = +d.i; st.imp.aberto = st.imp.aberto === i ? -1 : i; st.imp.novaPessoa = -1; render(); },
    impModo: function (d) { var e = st.imp.esc[+d.i]; e.pessoa_modo = d.v; if (d.v === 'valor') e.pessoa_valor_txt = E.num(e.pessoa_pct) < 100 ? brl(Math.abs(st.imp.leitura.itens[+d.i].valor) * e.pessoa_pct / 100) : ''; render(); },
    rtLigar: function (d) {
      var cat = d.c === 'f' ? st.f.categoria_id : st.imp.esc[+d.c].categoria_id, l = [{ categoria_id: cat || '', valor_txt: '' }, { categoria_id: '', valor_txt: '' }];
      if (d.c === 'f') st.f.rateio = l; else st.imp.esc[+d.c].rateio = l; render();
    },
    rtDesligar: function (d) { if (d.c === 'f') st.f.rateio = null; else st.imp.esc[+d.c].rateio = null; render(); },
    irParte: function (d) { var o = d.c === 'f' ? st.f : st.imp.esc[+d.c]; o.ir_cat = d.v; render(); },   // Leva 10.1
    rtAdd: function (d) {
      var l = listaRat(d.c), bs = baseRat(d.c); l.push({ categoria_id: '', valor_txt: '' });
      var outras = l.slice(0, -1).reduce(function (s0, p) { return s0 + (E.lerBRL(p.valor_txt) || 0); }, 0), dif = E.r2(bs - outras); l[l.length - 1].valor_txt = dif > 0 ? brl(dif) : ''; render();
    },
    rtTirar: function (d) { var l = listaRat(d.c); l.splice(+d.j, 1); if (l.length < 2) A.rtDesligar(d); else render(); },
    verTodosCartoes: function () { st.f._todosCartoes = !st.f._todosCartoes; render(); },
    escolherCartaoCompra: function (d) { A.set({ f: 'cartao_id', v: d.v }); st.f._todosCartoes = false; render(); },   // Leva 6.2: recolhe os outros
    // Leva 6.2: importar extrato ou fatura a partir de um lugar só (Lançar e Mais)
    abrirImportar: function () { abrirFolha('importarArq'); },
    // Leva 8.1: plano das dívidas
    planoOrdem: function (d) { var p = lerPlano(); p.ordem = d.v; gravarPlano(p); render(); },
    planoFora: function (d) { var p = lerPlano(); p.fora = p.fora || {}; if (p.fora[d.id]) delete p.fora[d.id]; else p.fora[d.id] = true; gravarPlano(p); render(); },
    // Leva 8: freio de gastos
    abrirTetos: function () { garantirCategorias(); abrirFolha('tetos', {}); },
    salvarTetos: function () {
      var n = 0; garantirCategorias();
      Object.keys(st.f.tetos || {}).forEach(function (id) { var c = catPorId(id); if (!c) return; var v = E.lerBRL(st.f.tetos[id]) || ''; if (String(E.num(c.teto) || '') !== String(v || '')) { S.salvar('categorias', Object.assign({}, c, { teto: v })); n++; } });
      st.folha = null; try { history.back(); } catch (e) {} toast(n ? 'Tetos salvos' : 'Nada mudou'); render();
    },
    // Leva 7.1
    abrirUltimos: function () { st.confirmar = null; st.folha = null; ir('ultimos'); },
    ultFiltro: function (d) { st.ultFiltro = d.v || ''; st.confirmar = null; render(); },
    ultMais: function () { st.ultMais = true; render(); },
    impMais: function () { st.impMais = true; render(); },
    cancelarLanc: function (d) {
      var k = 'ult:' + d.t + ':' + d.id;
      if (st.confirmar !== k) { st.confirmar = k; render(); return; }
      st.confirmar = null; cancelarLancamento(d.t, d.id); toast('Lançamento cancelado'); render();
    },
    desfazerImportacao: function (d) {
      var k = 'imp:' + d.id, im = porId('importacoes', d.id); if (!im) return;
      if (st.confirmar !== k) { st.confirmar = k; render(); return; }
      st.confirmar = null; var r = desfazerImportacao(im);
      toast('Importação desfeita · ' + r.n + ' lançamento(s) cancelado(s)' + (r.extrato ? (r.saldo ? ' · saldo da conta voltou' : ' · confira o saldo da conta') : '')); render();
    },
    // Leva 7: usuários
    novoUsuario: function () { abrirFolha('usuario', { nome: '', email: '' }); },
    editUsuario: function (d) { var u = (st.usuarios || []).find(function (x) { return x.email === d.id; }); if (u) abrirFolha('usuario', Object.assign({ existente: true }, u)); },
    salvarUsuario: function () {
      var f = st.f, nome = String(f.nome || '').trim(), email = String(f.email || '').trim().toLowerCase();
      if (!f.existente && (!nome || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))) { toast('Informe nome e e-mail'); return; }
      st.salvandoUsuario = true; render();
      S.usuarioSalvar(f.existente ? { email: f.email, nome: nome } : { email: email, nome: nome }).then(function (l) {
        st.usuarios = l; st.folha = null; try { history.back(); } catch (e) {} toast(f.existente ? 'Usuário salvo' : nome + ' incluído — já pode entrar com ' + email);
      }).catch(function (e) { toast(e.message || 'Não consegui salvar'); }).then(function () { st.salvandoUsuario = false; render(); });
    },
    usuarioAtivo: function () {
      var f = st.f;
      S.usuarioSalvar({ email: f.email, ativo: !f.ativo }).then(function (l) { st.usuarios = l; st.folha = null; try { history.back(); } catch (e) {} toast(f.ativo ? 'Acesso bloqueado' : 'Acesso liberado'); render(); })
        .catch(function (e) { toast(e.message || 'Não consegui salvar'); });
    },
    // Leva 6.2: repaginar as cores dos cartões e das contas pelo banco/bandeira
    abrirCores: function () { st.coresSel = null; abrirFolha('cores'); },
    coresMarcar: function (d) { var k = d.t + ':' + d.id; st.coresSel[k] = !st.coresSel[k]; render(); },
    coresAplicar: function () {
      var n = 0;
      propostaCores().forEach(function (x) { if (!st.coresSel[x.tabela + ':' + x.reg.id]) return; S.salvar(x.tabela, Object.assign({}, x.reg, { cor: x.nova })); n++; });
      st.folha = null; try { history.back(); } catch (e) {} toast(n ? n + ' cor(es) atualizada(s)' : 'Nada mudou'); render();
    },
    irAno: function (d) { st.irAno = String(Number(st.irAno || new Date().getFullYear()) + Number(d.d)); render(); },
    novaDespesa: function () { abrirFolha('despesa', { data: hoje(), anexos: [] }); },
    editDespesa: function (d) { var x = porId('despesas', d.id); if (x) abrirFolha('despesa', Object.assign({}, x, { valor_txt: brl(x.valor), anexos: E.json(x.ir_anexo, []) || [] })); },
    salvarDespesa: function () {
      var f = st.f, r = Object.assign({ id: f.id || S.novoId('de'), data: f.data || '', descricao: String(f.descricao || '').trim(), valor: E.lerBRL(f.valor_txt), categoria_id: f.categoria_id || '', conta_id: f.conta_id || '', obs: String(f.obs || '').trim() }, camposIR(f));
      if (r.ir_tipo && r.descricao) aprenderIR(r.descricao, r);
      salvarOuAvisar('despesas', r, [[!(r.valor > 0), 'Informe o valor'], [!E.valida(r.data), 'Informe a data'], [!r.descricao, 'Informe a descrição']], 'Despesa salva');
    },
    pdfIR: function () { toast('Gerando o PDF…'); pdfIR(Object.assign(E.relatorioIR(S.db, st.irAno || String(new Date().getFullYear())), { informe: E.informeIR(S.db, st.irAno || String(new Date().getFullYear()), hoje()) })).then(compartilharPdf).catch(function (e) { toast(e.message || 'Não gerou o PDF'); }); },
    verCategoria: function (d) { abrirFolha('catmes', { cat: d.c }); },
    catTodas: function () { st.catTodas = !st.catTodas; render(); },
    dicaMes: function (d) {
      var x = (st.dicasMes || [])[+d.i]; if (!x) return;
      if (x.categoria) A.verCategoria({ c: x.categoria });
      else if (x.acao === 'cartoes') { st.abaBancos = 'cartoes'; ir('cartoes'); }
      else if (x.acao === 'devem') { st.abaDiv = 'devem'; ir('dividas'); }
    },
    impExtAdd: function (d) {
      var e = st.imp.esc[+d.i], v = Math.abs(st.imp.leitura.itens[+d.i].valor); e.extras = (e.extras || []).concat([{ pessoa_id: '', valor_txt: '' }]);
      var partes = e.extras.length + 2, cada = E.r2(v / partes);   // divide igual entre você e as pessoas (depois ajuste)
      e.pessoa_modo = 'valor'; e.pessoa_valor_txt = brl(cada); e.pessoa_pct = cada / v * 100; e.extras.forEach(function (x) { x.valor_txt = brl(cada); });
      render();
    },
    impExtTirar: function (d) { st.imp.esc[+d.i].extras.splice(+d.j, 1); render(); },
    cpExtAdd: function () { st.f.extras = (st.f.extras || []).concat([{ pessoa_id: '', valor_txt: '' }]); render(); },
    cpExtTirar: function (d) { st.f.extras.splice(+d.j, 1); render(); },
    fatQuem: function (d) { st.fatQuem = d.v; render(); },
    abrirBusca: function () { st.voltaBusca = st.tela; ir('busca'); },
    voltarBusca: function () { ir(st.voltaBusca || 'mais'); },
    buscaPer: function (d) {
      var b = st.busca, h = hoje(), m = E.mesDe(h);
      b.per = d.v;
      if (d.v === 'mes') { b.de = m + '-01'; b.ate = h; }
      if (d.v === 'ant') { var a = E.mesAdd(m, -1); b.de = a + '-01'; b.ate = E.dataNoMes(a, 31); }
      if (d.v === '3m') { b.de = E.mesAdd(m, -2) + '-01'; b.ate = h; }
      if (d.v === 'ano') { b.de = h.slice(0, 4) + '-01-01'; b.ate = h; }
      render();
    },
    impIgnorar: function (d) { var e = st.imp.esc[+d.i]; e.ignorar = !e.ignorar; render(); },
    impMesmaLoja: function (d) {
      var im = st.imp, i = +d.i, e = im.esc[i], loja = E.chaveLoja(im.leitura.itens[i].descricao);
      im.leitura.itens.forEach(function (it, j) { if (j !== i && E.chaveLoja(it.descricao) === loja) { var x = im.esc[j]; x.categoria_id = e.categoria_id; x.pessoa_id = e.pessoa_id; x.pessoa_pct = e.pessoa_pct; x.pessoa_modo = e.pessoa_modo; x.pessoa_valor_txt = e.pessoa_modo === 'pct' ? '' : (E.num(e.pessoa_pct) < 100 ? brl(Math.abs(it.valor) * e.pessoa_pct / 100) : ''); x.ignorar = e.ignorar; } });
      toast('Feito nas outras de ' + loja); render();
    },
    impCriaPessoa: function (d) {
      var nome = String(st.imp.nomeNova || '').trim(); if (!nome) { toast('Informe o nome'); return; }
      var id = S.novoId('pe'); S.salvar('pessoas', { id: id, nome: nome });
      var e = st.imp.esc[+d.i]; e.pessoa_id = id; e.pessoa_pct = 100; st.imp.novaPessoa = -1; st.imp.nomeNova = ''; render();
    },
    impSalvar: function () {
      var im = st.imp, l = im.leitura, impId = S.novoId('im');
      if (impAnterior(im.cartao_id, l.mes) && l.itens.some(function (it, i) { return !im.esc[i].ignorar && !repetidasImp()[i]; }) && st.confirmar !== 'reimp') { st.confirmar = 'reimp'; render(); toast('Essa fatura já foi importada — toque de novo para confirmar'); return; }   // Leva 8.3.2
      st.confirmar = null;
      var escolhas = im.esc.map(function (e) { return Object.assign({}, e, { rateio: e.rateio ? partesRat(e.rateio) : null, extras: (e.extras || []).map(function (x) { return { pessoa_id: x.pessoa_id, valor: E.lerBRL(x.valor_txt) }; }) }); });
      var r = E.compraDaImportacao(S.db, im.cartao_id, l, escolhas, function () { return S.novoId('co'); });
      // Leva 4.1: guarda a data real de vencimento desta fatura e marca a anterior como paga (o pagamento aparece nesta)
      var pgAt = E.pagamentoFatura(S.db, im.cartao_id, l.mes);
      S.salvar('faturas', { id: (pgAt && pgAt.id) || (im.cartao_id + '|' + l.mes), cartao_id: im.cartao_id, mes: l.mes, vencimento: l.vencimento, paga: pgAt ? E.bool(pgAt.paga) : false });
      var mAnt = E.mesAdd(l.mes, -1), pgAnt = E.pagamentoFatura(S.db, im.cartao_id, mAnt);
      if (l.pagoAnterior > 0 && E.fatura(S.db, im.cartao_id, mAnt, hoje()).total > 0 && !(pgAnt && E.bool(pgAnt.paga)))
        S.salvar('faturas', { id: (pgAnt && pgAnt.id) || (im.cartao_id + '|' + mAnt), cartao_id: im.cartao_id, mes: mAnt, paga: true, pago_valor: l.pagoAnterior, pago_em: (l.pagamentos[l.pagamentos.length - 1] || {}).data || '' });
      if (!r.novas.length) { toast('Nada novo para importar — datas da fatura atualizadas'); var c0 = im.cartao_id; st.imp = null; st.param = c0; st.fatMes = l.mes; ir('cartao'); return; }
      garantirCategorias();
      r.novas.forEach(function (k) { k.importacao_id = impId; S.salvar('compras', k); });
      im.esc.forEach(function (e, i) { if (!e.ignorar && e.ir_tipo) aprenderIR(l.itens[i].descricao, e); });
      im.esc.forEach(function (e, i) { if (!e.ignorar && e.fantasia) aprenderFantasia(l.itens[i].descricao, e.fantasia); });
      im.esc.forEach(function (e, i) { if (!e.ignorar && e.categoria_id && e.categoria_id !== e.sug && /^(compra|credito)$/.test(l.itens[i].tipo)) aprender(l.itens[i].descricao, e.categoria_id); });
      S.salvar('importacoes', { id: impId, cartao_id: im.cartao_id, mes: l.mes, banco: l.bancoNome, vencimento: l.vencimento, total: l.total == null ? '' : l.total, soma: l.soma, linhas: l.itens.length, novas: r.novas.length, repetidas: r.repetidas.length, arquivo: String(im.arquivo || '').slice(0, 120) });
      var c = im.cartao_id; st.imp = null; st.param = c; st.fatMes = l.mes;
      toast(r.novas.length + ' lançamentos importados' + (r.repetidas.length ? ' (' + r.repetidas.length + ' já estavam no app)' : '')); ir('cartao');
    },
    // categorias
    editCategoria: function (d) { var c = catPorId(d.id); if (c) abrirFolha('categoria', Object.assign({}, c)); },
    novaSubcategoria: function (d) { var pai = catPorId(d.id); garantirCategorias(); st.folha = null; abrirFolha('categoria', { pai_id: d.id, cor: pai ? pai.cor : CORES_CAT[0], ordem: catsL().length + 1 }); },
    juntarCats: function (d) {   // Leva 8.5: dois toques
      var i = Number(d.i); if (st.confirmar !== 'juntar' + i) { st.confirmar = 'juntar' + i; render(); return; }
      st.confirmar = null; var g = E.categoriasDuplicadas(S.db)[i]; if (!g) { render(); return; }
      var n = 0; g.slice(1).forEach(function (x) { E.juntarCategorias(S.db, g[0].cat.id, x.cat.id).forEach(function (op) { S.salvar(op.tabela, op.registro); n++; }); });
      toast('Juntei em "' + g[0].cat.nome + '"'); render();
    },
    novaCategoria: function () { abrirFolha('categoria', { cor: CORES_CAT[0], ordem: catsL().length + 1 }); },
    salvarCategoria: function () {
      var f = st.f; garantirCategorias();
      var pai = f.pai_id ? catPorId(f.pai_id) : null;
      var dupl = E.categoriaDuplicada(S.db, f.nome, f.pai_id, f.id);   // Leva 8.5: não deixa repetir
      if (dupl) { toast(dupl.id === f.pai_id ? 'A subcategoria não pode ter o mesmo nome da categoria' : 'Já existe a categoria "' + dupl.nome + '"' + (f.pai_id ? ' aqui dentro' : '')); return; }
      salvarOuAvisar('categorias', { id: f.id || S.novoId('cat'), nome: String(f.nome || '').trim().replace(/\s+/g, ' '), cor: pai ? pai.cor : (f.cor || CORES_CAT[0]), ordem: E.num(f.ordem) || catsL().length + 1, pai_id: f.pai_id || '' }, [[!String(f.nome || '').trim(), 'Informe o nome']], 'Categoria salva');
    },
    // pessoas
    abaDividas: function (d) { st.abaDiv = d.v; render(); },
    divMes: function (d) { st.divMes = E.mesAdd(st.divMes || E.mesDe(hoje()), Number(d.d)); render(); },
    divMesHoje: function () { st.divMes = ''; render(); },
    divTipo: function (d) { st.divTipo = d.v; render(); },
    novaPessoa: function () { abrirFolha('pessoa', {}); },
    abaDivPagar: function () { st.abaDiv = 'pagar'; ir('dividas'); },
    pagarFaturaDe: function (d) { A.verCartao({ id: d.c }); },
    novaContaPagar: function () { abrirFolha('contapagar', { vencimento: hoje(), criar_tarefa: false }); },
    editContaPagar: function (d) { var c = porId('contas_pagar', d.id); if (c) abrirFolha('contapagar', Object.assign({}, c, { valor_txt: brl(E.num(c.valor)) })); },
    salvarContaPagar: function () {
      var f = st.f, v = E.lerBRL(f.valor_txt), id = f.id || S.novoId('cp'), np = Math.max(1, Math.round(E.num(f.n_parcelas)) || 1);
      if (!f.id && np > 1) {   // Leva 10.2: uma conta por parcela, no mesmo dia de cada mês; tarefa para cada uma
        var desc = String(f.descricao || '').trim();
        if (!desc) { toast('Informe a descrição'); return; } if (!(v > 0)) { toast('Informe o valor'); return; } if (!E.valida(f.vencimento)) { toast('Informe o vencimento'); return; }
        var grupo = S.novoId('gp'), regs = E.parcelasConta(v, np, f.modo_parc || 'total', f.vencimento).map(function (p) {
          return { id: S.novoId('cp'), descricao: desc + ' (' + p.n + '/' + p.de + ')', valor: p.valor, vencimento: p.vencimento, categoria_id: f.pessoa_id ? '' : f.categoria_id || '', pessoa_id: f.pessoa_id || '', recorrente_id: '', mes: '', paga: false, obs: String(f.obs || '').trim(), tarefa_id: '', grupo_id: grupo, parcela_n: p.n, parcela_de: p.de };
        });
        regs.forEach(function (r) { S.salvar('contas_pagar', r); });
        st.folha = null; try { history.back(); } catch (e) {} toast(np + ' parcelas salvas'); render();
        if (f.criar_tarefa === true || f.criar_tarefa === 'on') {
          S.tarefasGoogle(regs.map(function (r) { return { titulo: 'Pagar ' + r.descricao + ' · R$ ' + brl(r.valor), notas: 'Minhas Finanças' + (r.obs ? ' — ' + r.obs : ''), vencimento: r.vencimento }; }))
            .then(function (ts) { var ok = 0; ts.forEach(function (t, i) { if (t && t.id) { S.salvar('contas_pagar', { id: regs[i].id, tarefa_id: t.id }); ok++; } }); toast(ok + ' tarefa' + (ok > 1 ? 's' : '') + ' criada' + (ok > 1 ? 's' : '') + ' no Google'); render(); })
            .catch(function (e) { toast(e.message || 'Não consegui criar as tarefas'); });
        }
        return;
      }
      var reg = { id: id, descricao: String(f.descricao || '').trim(), valor: v > 0 ? v : 0, vencimento: f.vencimento, categoria_id: f.pessoa_id ? '' : f.categoria_id || '', pessoa_id: f.pessoa_id || '', recorrente_id: '', mes: '', paga: false, obs: String(f.obs || '').trim(), tarefa_id: f.tarefa_id || '' };
      var tarefa = !f.tarefa_id && (f.criar_tarefa === true || f.criar_tarefa === 'on');
      if (salvarOuAvisar('contas_pagar', reg, [[!reg.descricao, 'Informe a descrição'], [!(v > 0), 'Informe o valor'], [!E.valida(f.vencimento), 'Informe o vencimento']], 'Conta a pagar salva') && tarefa) criarTarefa(reg);
    },
    tarefaFatura: function (d) {   // Leva 10.1: tarefa também para fatura de cartão
      var c = porId('cartoes', d.c), f = c && E.fatura(S.db, c.id, d.m, hoje()); if (!f) return;
      S.tarefaGoogle({ titulo: 'Pagar fatura ' + c.nome + ' · ' + E.mesBR(d.m) + ' · R$ ' + brl(f.total), notas: 'Minhas Finanças', vencimento: f.vencimento })
        .then(function (t) { var pg = E.pagamentoFatura(S.db, c.id, d.m); S.salvar('faturas', { id: (pg && pg.id) || (c.id + '|' + d.m), cartao_id: c.id, mes: d.m, paga: pg ? E.bool(pg.paga) : false, tarefa_id: t.id }); toast('Tarefa criada no Google'); render(); })
        .catch(function (e) { toast(e.message || 'Não consegui criar a tarefa'); });
    },
    tarefaConta: function (d) { var x = itemDaChave(d.k); if (!x) return; var reg = x.registro || null; criarTarefa(reg || { id: S.novoId('cp'), descricao: x.descricao, valor: x.valor, vencimento: x.vencimento, recorrente_id: x.recorrente_id || '', mes: x.mes || '', categoria_id: x.categoria_id || '', paga: false }); },
    quitarConta: function (d) { var x = itemDaChave(d.k); if (!x) { toast('Conta não encontrada'); return; } abrirFolha('quitar', { item: x, forma: 'conta', data: hoje(), pago_txt: brl(x.valor), parcelas: 1, conta_id: (vivos('contas')[0] || {}).id || '' }); },
    confirmarQuitar: function () {
      var f = st.f, x = f.item; if (!x) return;
      if ((f.forma || 'conta') === 'cartao' && !f.cartao_id) { toast('Escolha o cartão'); return; }
      if (!E.valida(f.data)) { toast('Informe a data'); return; }
      var q = E.quitacao(x, { forma: f.forma || 'conta', conta_id: f.conta_id, cartao_id: f.cartao_id, valor_pago: f.forma === 'cartao' ? E.lerBRL(f.pago_txt) : x.valor, parcelas: f.parcelas, data: f.data }, { conta: S.novoId('cp'), compra: S.novoId('k'), juros: S.novoId('k'), despesa: S.novoId('de') });
      S.salvar('contas_pagar', q.conta); q.compras.forEach(function (k) { S.salvar('compras', k); }); if (q.despesa) S.salvar('despesas', q.despesa); (q.despesasExtra || []).forEach(function (d0) { S.salvar('despesas', d0); });
      st.folha = null; try { history.back(); } catch (e) {}
      toast(x.origem === 'amigo' ? 'Pago: saiu da sua lista' : 'Quitada' + (q.compras.length > 1 ? ' · juros lançados à parte' : ''));
    },
    lembreteLiga: function () { var lig = String(cfg().lembrete_email || 'sim') !== 'nao'; S.salvar('config', { id: 'lembrete_email', valor: lig ? 'nao' : 'sim' }); toast(lig ? 'Lembrete por e-mail desligado' : 'Lembrete por e-mail ligado (todo dia às 7h, quando houver conta)'); },
    abrirConselho: function () { abrirFolha('conselho', {}); },   // Leva 8.4
    // Leva 10: tabela do IRPF
    abrirIrpfTabela: function () { st.irpfV = {}; abrirFolha('irpfTabela', {}); A.irpfVerificar({}); },
    irpfVerificar: function (d) {
      if (S.meta.modo === 'local' || !S.configurado()) { render(); return; }
      st.irpfV = { carregando: true }; render();
      S.irpfVerificar(d && d.ia).then(function (r) { st.irpfV = { r: r }; }).catch(function (e) { st.irpfV = { erro: e.message || 'Não consegui verificar' }; }).then(function () { if (st.folha === 'irpfTabela') render(); });
    },
    irpfAplicar: function () {
      var of = st.irpfV && st.irpfV.r && st.irpfV.r.oficial; if (!of) return;
      toast('Atualizando…');
      S.irpfAplicar(of).then(function (r) { toast('Tabela atualizada (' + r.gravadas + ')'); return S.sync ? S.sync() : null; }).then(function () { A.irpfVerificar({}); }).catch(function (e) { toast(e.message || 'Não consegui atualizar'); });
    },
    selicAutoTg: function () { var f = st.f; f.taxa_ref_modo = f.taxa_ref_modo === 'manual' ? 'auto' : 'manual'; if (f.taxa_ref_modo === 'manual' && !f.taxa_ref_txt) f.taxa_ref_txt = E.pct(E.taxaRef(S.db)); render(); },
    selicAgora: function () { toast('Buscando a Selic…'); S.selic().then(function (r) { toast(r.selic ? 'Selic ' + E.pct(r.selic.valor) + '% a.a.' : 'Banco Central não respondeu'); return S.sync ? S.sync() : null; }).then(render).catch(function (e) { toast(e.message || 'Não consegui'); }); },
    // Leva 9: caixa de entrada
    abrirCaixa: function () { st.folha = null; ir('caixa'); },
    capLancar: function (d) {
      var c = porId('capturas', d.id); if (!c) return; c = comDestino(c);
      var sg = E.sugerir(S.db, c.loja || '', 'compra'), base = { data: E.valida(c.data) ? c.data : hoje(), _captura: c.id, categoria_id: sg.categoria_id || '', fantasia: sg.fantasia || '' };
      if (c.tipo === 'compra' || c.tipo === 'estorno') {
        var cs = cartoesCredito(); if (!cs.length) { toast('Cadastre um cartão primeiro'); return; }
        var f = Object.assign(base, { parcelas: c.tipo === 'compra' ? c.parcelas || 1 : 1, cartao_id: c.cartao_id || (st.ultimoCartao && porId('cartoes', st.ultimoCartao) ? st.ultimoCartao : cs[0].id), descricao: String(c.loja || '').toLocaleUpperCase('pt-BR'), origem: 'notificacao' });
        if (c.tipo === 'estorno') f.tipo = 'credito';
        if (c.moeda && c.moeda !== 'BRL') { f.moeda = c.moeda; f.valor_moeda_txt = brl(c.valor); var cot = E.cotacao(S.db, c.moeda); if (cot) f.cotacao_txt = fmtNum(cot); f.iof_txt = fmtNum(E.IOF_CARTAO_EXTERIOR); } else f.valor_txt = brl(c.valor);
        f._cat0 = f.categoria_id; abrirFolha('compra', f);
      } else if (c.tipo === 'pix_recebido') abrirFolha('receita', Object.assign(base, { descricao: (c.loja ? 'Pix de ' + c.loja : 'Pix recebido').toLocaleUpperCase('pt-BR'), valor_txt: brl(c.valor), parte_txt: '100' }));
      else abrirFolha('despesa', Object.assign(base, { descricao: ((c.tipo === 'pix_enviado' ? 'Pix para ' : '') + (c.loja || '')).trim().toLocaleUpperCase('pt-BR'), valor_txt: brl(c.valor), conta_id: c.conta_id || '', anexos: [] }));
    },
    verNoticia: function (d) { var x = (noticiasCfg().itens || [])[+d.i]; if (x) abrirFolha('noticia', { item: x }); },
    atualizarNoticias: function () { atualizarNoticias(true, false); },
    notFiltro: function (d) { st.notFiltro = d.v; render(); },
    notBanco: function (d) { st.notBanco = d.v; render(); },
    capMePagou: function (d) { abrirFolha('mepagou', { cap: d.id, pessoa_id: '', obs: '' }); },
    confirmarMePagou: function () {
      var f = st.f, c = porId('capturas', f.cap); if (!c) return;
      if (!f.pessoa_id) { toast('Escolha a pessoa'); return; }
      var lid = S.novoId('pl'), dest = comDestino(c);
      S.salvar('pessoa_lanc', { id: lid, pessoa_id: f.pessoa_id, data: E.valida(c.data) ? c.data : hoje(), tipo: 'recebi', valor: E.num(c.valor), conta_id: dest.conta_id || '', obs: String(f.obs || '').trim() || 'Pix recebido' });
      S.salvar('capturas', { id: c.id, status: 'lancado', lancamento_id: lid });
      st.folha = null; try { history.back(); } catch (e) {}
      toast('Baixa dada em Me devem'); render();
    },
    capTransf: function (d) { S.salvar('capturas', { id: d.s, status: 'lancado', lancamento_id: 'transferencia' }); S.salvar('capturas', { id: d.e, status: 'lancado', lancamento_id: 'transferencia' }); toast('Transferência entre suas contas: não conta como gasto'); render(); },
    capSeparar: function (d) { st.capSeparados = st.capSeparados || {}; st.capSeparados[d.s] = 1; render(); },
    capIgnorar: function (d) { S.salvar('capturas', { id: d.id, status: 'ignorado' }); toast('Ignorada'); render(); },
    capJa: function (d) { S.salvar('capturas', { id: d.id, status: 'lancado', lancamento_id: d.l || '' }); toast('Marcada como lançada'); render(); },
    capVoltar: function (d) { S.salvar('capturas', { id: d.id, status: 'pendente', lancamento_id: '' }); render(); },
    capIgnorarTodas: function () {
      if (st.confirmar !== 'capTodas') { st.confirmar = 'capTodas'; render(); return; }
      st.confirmar = null; E.capturasPendentes(S.db).forEach(function (c) { S.salvar('capturas', { id: c.id, status: 'ignorado' }); }); toast('Todas ignoradas'); render();
    },
    capGerarChave: function (d) {
      toast('Gerando…');
      S.capturaChave(d && d.nova).then(function (r) { st.capChave = r; S.salvar('config', { id: 'captura_ok', valor: '1' }); render(); }).catch(function (e) { toast(e.message || 'Não consegui'); });
    },
    capNovaChave: function () { if (st.confirmar !== 'capNova') { st.confirmar = 'capNova'; render(); return; } st.confirmar = null; A.capGerarChave({ nova: true }); },
    capCopiar: function (d) {
      var t = (st.capCopiar || {})[d.v] || '';
      var ok = function () { toast('Copiado'); };
      try { navigator.clipboard.writeText(t).then(ok, function () { toast('Toque e segure no texto para copiar'); }); } catch (e) { toast('Toque e segure no texto para copiar'); }
    },
    capColar: function () {
      var t = st.capTeste || '', l = E.lerNotificacao(t, '', '', hoje()); if (!l) return;
      var reg = Object.assign({ id: S.novoId('cp'), recebida_em: new Date().toISOString(), origem: 'colada', app: '', titulo: '', texto: t.slice(0, 1000), status: 'pendente', lancamento_id: '' }, l, E.destinoCaptura(S.db, l, hoje()));
      if (E.capturaRepetida(S.db.capturas, reg)) { toast('Essa já está na caixa de entrada'); return; }
      S.salvar('capturas', reg); st.capTeste = ''; toast('Na caixa de entrada'); render();
    },
    conselhoSug: function (d) { var cv = st.conselho || (st.conselho = { itens: [], txt: '' }); cv.txt = SUGESTOES_IA[+d.i] || ''; render(); var t = document.getElementById('perguntaIA'); if (t) { t.focus(); t.setSelectionRange(t.value.length, t.value.length); } },
    conselhoLimpar: function () { st.conselho = { itens: [], txt: '' }; render(); },
    conselhoPerguntar: function () {
      var cv = st.conselho || (st.conselho = { itens: [], txt: '' }), q = String(cv.txt || '').trim();
      if (!q) { toast('Escreva a sua pergunta'); return; }
      if (cv.carregando) return;
      var hist = cv.itens.filter(function (x) { return x.r; }).slice(-4).map(function (x) { return { p: x.p, r: x.r }; });
      var item = { p: q }; cv.itens.push(item); cv.txt = ''; cv.carregando = true; render();
      S.conselho(q, hist).then(function (r) { item.r = r.resposta; }).catch(function (e) { item.erro = e.message || 'Não consegui falar com a IA.'; })
        .then(function () { cv.carregando = false; if (st.folha === 'conselho') { render(); var c = document.getElementById('conversaIA'); if (c && c.lastElementChild) c.lastElementChild.scrollIntoView({ block: 'nearest' }); } });
    },
    resumoLiga: function () {   // Leva 8.3
      var lig = String(cfg().resumo_semanal || 'sim') !== 'nao';
      if (lig && S.meta.modo !== 'local' && S.configurado()) { abrirFolha('resumo'); return; }   // ligado: mostra a prévia, enviar agora ou desligar
      S.salvar('config', { id: 'resumo_semanal', valor: lig ? 'nao' : 'sim' }); st.folha = null; toast(lig ? 'Resumo semanal desligado' : 'Resumo semanal ligado'); render();
    },
    resumoDesligar: function () { S.salvar('config', { id: 'resumo_semanal', valor: 'nao' }); st.folha = null; try { history.back(); } catch (e) {} toast('Resumo semanal desligado'); render(); },
    resumoAgora: function () { toast('Enviando…'); S.resumoAgora().then(function (r) { toast(r.enviado ? 'Resumo enviado para ' + r.para : 'Não enviei (' + (r.motivo || '?') + ')'); }).catch(function (e) { toast(e.message || 'Não consegui enviar'); }); },
    lembreteAgora: function () { S.lembreteAgora().then(function (r) { toast(r.enviado ? 'E-mail enviado para ' + r.para : 'Nada a lembrar agora (' + (r.motivo || 'sem contas') + ')'); }).catch(function (e) { toast(e.message || 'Não consegui enviar'); }); },
    novoInvest: function () { abrirFolha('invest', { tipo: 'cdb', liquidez: 'diaria', inv_dono: 'eu' }); },
    verInvest: function (d) { var x = porId('investimentos', d.id); if (x) abrirFolha('invest', Object.assign({}, x, { taxa_aa_txt: E.num(x.taxa_aa) ? E.pct(x.taxa_aa) : '', inv_data: hoje(), inv_dono: 'eu' })); },
    invAcao: function (d) { st.f.acao = st.f.acao === d.v ? '' : d.v; st.f.inv_data = st.f.inv_data || hoje(); render(); },
    salvarInvMov: function () {
      var f = st.f, v = E.lerBRL(f.inv_valor);
      if (!(v > 0) && !(f.acao === 'saldo' && v === 0)) { toast('Informe o valor'); return; }
      if (!E.valida(f.inv_data)) { toast('Informe a data'); return; }
      S.salvar('invest_movs', { id: S.novoId('im'), investimento_id: f.id, data: f.inv_data, tipo: f.acao, valor: v, dono: f.acao === 'saldo' ? '' : (f.inv_dono || 'eu'), obs: String(f.inv_obs || '').trim() });
      f.acao = ''; f.inv_valor = ''; f.inv_obs = ''; toast('Lançado'); render();
    },
    tirarInvMov: function (d) { S.excluir('invest_movs', d.id); toast('Movimento apagado'); render(); },
    salvarInvest: function () {
      var f = st.f, novo = !f.id, id = f.id || S.novoId('in'), tx = E.lerBRL(f.taxa_aa_txt);
      var ok0 = salvarOuAvisar('investimentos', { id: id, nome: String(f.nome || '').trim(), tipo: f.tipo || 'cdb', instituicao: String(f.instituicao || '').trim(), indexador: String(f.indexador || '').trim(), taxa_aa: tx > 0 ? tx : '', vencimento: E.valida(f.vencimento) ? f.vencimento : '',
        liquidez: f.liquidez === 'vencimento' ? 'vencimento' : 'diaria', encerrado: f.encerrado === 'sim' || f.encerrado === true, conta_id: f.conta_id || '', obs: String(f.obs || '').trim(),
        cnpj: f.tipo === 'pgbl' || f.tipo === 'vgbl' ? (E.docOk(f.cnpj) || String(f.cnpj || '').trim()) : '', regime_ir: f.tipo === 'pgbl' || f.tipo === 'vgbl' ? (f.regime_ir || 'regressivo') : '' }, [[!String(f.nome || '').trim(), 'Informe o nome']], 'Aplicação salva');   // Leva 10.3
      var v = E.lerBRL(f.inv_valor);
      if (novo && v > 0 && vivos('investimentos').some(function (x) { return x.id === id; })) S.salvar('invest_movs', { id: S.novoId('im'), investimento_id: id, data: hoje(), tipo: 'aporte', valor: v, dono: f.inv_dono || 'eu', obs: 'valor inicial' });
      return ok0;
    },
    editPlano: function () { var c = cfg(); abrirFolha('plano', { taxa_ref_modo: c.taxa_ref_modo === 'manual' ? 'manual' : 'auto', meta_txt: E.num(c.meta_invest_valor) ? brl(E.num(c.meta_invest_valor)) : '', meta_mes: c.meta_invest_mes || '2027-12', aporte_pct: c.aporte_pct || 100, taxa_ref_txt: E.pct(E.taxaRef(S.db)) }); },
    salvarPlano: function () {
      var f = st.f, meta = E.lerBRL(f.meta_txt), tx = E.lerBRL(f.taxa_ref_txt), manual = f.taxa_ref_modo === 'manual';
      [['meta_invest_valor', meta > 0 ? meta : ''], ['meta_invest_mes', /^\d{4}-\d{2}$/.test(f.meta_mes || '') ? f.meta_mes : '2027-12'], ['aporte_pct', String(f.aporte_pct || 100)], ['taxa_ref_aa', manual && tx > 0 ? tx : ''], ['taxa_ref_modo', manual ? 'manual' : 'auto']].forEach(function (c) { S.salvar('config', { id: c[0], valor: c[1] }); });
      st.folha = null; try { history.back(); } catch (e) {} toast('Plano salvo');
    },
    verRecorrentes: function () { st.abaBancos = 'recorrentes'; ir('cartoes'); },
    novaRecorrente: function () { var k = cartoesCredito()[0]; abrirFolha('recorrente', { mes_inicio: E.mesDe(hoje()), onde: k ? 'k:' + k.id : '' }); },
    marcarRecorrente: function () {   // Leva 8.3.1: a compra vira recorrente e passa a aparecer nas próximas faturas
      var k = porId('compras', st.f.id); if (!k) return;
      var ja = E.recorrenteDe ? E.recorrenteDe(S.db, k.descricao, k.cartao_id) : null;
      var r = ja || Object.assign({ id: S.novoId('rec') }, E.recorrenteDaCompra(Object.assign({}, k, { categoria_id: st.f.categoria_id || k.categoria_id, fantasia: st.f.fantasia || k.fantasia }), porId('cartoes', k.cartao_id)));
      if (!ja) S.salvar('recorrentes', r);
      S.salvar('compras', { id: k.id, recorrente_id: r.id }); st.f.recorrente_id = r.id;
      toast(ja ? 'Ligada à recorrente "' + r.nome + '"' : '"' + r.nome + '" vai aparecer nas próximas faturas'); render();
    },
    verRecorrente: function (d) { var r = porId('recorrentes', d.id), rj = []; try { rj = JSON.parse((r && r.reajustes) || '[]') || []; } catch (e) { rj = []; } if (!r) return; var il = []; try { il = JSON.parse(r.itens || '[]') || []; } catch (e) { il = []; }
      abrirFolha('recorrente', Object.assign({}, r, { itens_l: il.map(function (p) { return { nome: p.nome, categoria_id: p.categoria_id, valor_txt: brl(p.valor) }; }), rj: rj, valor_txt: r.valor ? brl(r.valor) : '', onde: r.cobranca === 'boleto' ? 'b:' : r.cartao_id ? 'k:' + r.cartao_id : r.conta_id ? 'c:' + r.conta_id : '' })); },
    addItemRec: function () { var l = st.f.itens_l = st.f.itens_l || []; if (!l.length) l.push({ nome: '', categoria_id: st.f.categoria_id || '', valor_txt: '' }); l.push({ nome: '', categoria_id: st.f.categoria_id || '', valor_txt: '' }); render(); },
    tiraItemRec: function (d) { st.f.itens_l.splice(+d.i, 1); render(); },
    addReajuste: function () { var f = st.f, v = E.lerBRL(f.rj_valor); if (!(v > 0) || !/^\d{4}-\d{2}$/.test(f.rj_mes || '')) { toast('Informe o novo valor e o mês'); return; } f.rj = (f.rj || []).filter(function (x) { return x.mes !== f.rj_mes; }).concat([{ mes: f.rj_mes, valor: v }]).sort(function (a, b) { return a.mes < b.mes ? -1 : 1; }); f.rj_valor = ''; f.rj_mes = ''; render(); },
    tiraReajuste: function (d) { st.f.rj.splice(+d.i, 1); render(); },
    cancelarRecorrente: function () { st.f.cancelada_em = st.f.cancelada_em ? '' : hoje(); render(); },
    salvarRecorrente: function () {
      var f = st.f, v = E.lerBRL(f.valor_txt), onde = String(f.onde || '');
      var itens = (f.itens_l || []).filter(function (p) { return String(p.nome || '').trim() && E.lerBRL(p.valor_txt) > 0; }).map(function (p) { return { nome: String(p.nome).trim(), categoria_id: p.categoria_id || '', valor: E.lerBRL(p.valor_txt) }; });
      if ((f.itens_l || []).some(function (p) { return (String(p.nome || '').trim() === '') !== !(E.lerBRL(p.valor_txt) > 0); })) { toast('Cada item precisa de nome e valor'); return; }
      if (itens.length === 1) { toast('Para dividir, informe pelo menos 2 itens'); return; }
      if (itens.length) v = somaItensRec(f.itens_l);
      salvarOuAvisar('recorrentes', { id: f.id || S.novoId('rc'), nome: String(f.nome || '').trim(), valor: v > 0 ? v : 0, dia: Math.min(31, Math.max(1, Math.round(+f.dia || 1))), mes_inicio: f.mes_inicio || E.mesDe(hoje()), cancelada_em: E.valida(f.cancelada_em) ? f.cancelada_em : '',
        cartao_id: onde.indexOf('k:') === 0 ? onde.slice(2) : '', conta_id: onde.indexOf('c:') === 0 ? onde.slice(2) : '', cobranca: onde === 'b:' ? 'boleto' : onde.indexOf('k:') === 0 ? 'cartao' : onde.indexOf('c:') === 0 ? 'debito' : '', loja: String(f.loja || f.nome || '').trim().toUpperCase(), categoria_id: f.categoria_id || '',
        ir_tipo: f.ir_tipo || '', ir_prestador: f.ir_tipo ? String(f.ir_prestador || '').trim() : '', ir_doc: f.ir_tipo ? String(f.ir_doc || '').replace(/\D/g, '') : '', obs: String(f.obs || '').trim(), reajustes: JSON.stringify(f.rj || []), itens: itens.length ? JSON.stringify(itens) : '' },
        [[!String(f.nome || '').trim(), 'Informe o nome'], [!(v > 0), 'Informe o valor']], 'Recorrente salva');
    },
    lancarRecorrente: function (d) {
      var r = porId('recorrentes', d.id); if (!r || !r.cartao_id) return;
      if (E.recorrenteLancada(S.db, r, d.m)) { toast('Já veio neste mês'); return; }
      S.salvar('compras', E.compraDaRecorrente(r, d.m, S.novoId('k'))); toast(r.nome + ' lançada em ' + E.mesBR(d.m)); render();
    },
    novoRodizio: function () { abrirFolha('rodizio', { seq: ['eu'], mes_inicio: E.mesDe(hoje()), categoria_id: 'cat-assinaturas', ativo: 'sim' }); },
    verRodizio: function (d) { var r = porId('rodizios', d.id); if (!r) return; var sq = []; try { sq = JSON.parse(r.sequencia || '[]') || []; } catch (e) { sq = []; } abrirFolha('rodizio', Object.assign({}, r, { seq: sq, valor_txt: r.valor ? brl(r.valor) : '', ativo: r.ativo === false || r.ativo === 'false' ? 'nao' : 'sim' })); },
    rodPresente: function (d) {
      var r = porId('rodizios', d.id), q = r ? E.turnoRodizio(r, d.m) : null; if (!r || !q || q === 'eu') return;
      S.salvar('pessoa_lanc', { id: S.novoId('pl'), pessoa_id: q, data: hoje(), tipo: 'perdoei', valor: E.num(r.valor), conta_id: '', obs: obsPresenteRodizio(r, d.m), categoria_id: 'cat-presentes' });
      toast(r.nome + ': ' + nomeQuem(q) + ' não paga este mês (presente)'); render();
    },
    rodSobe: function (d) { var i = +d.i, q = st.f.seq; if (i > 0) { var t = q[i - 1]; q[i - 1] = q[i]; q[i] = t; } render(); },
    rodTira: function (d) { st.f.seq.splice(+d.i, 1); render(); },
    salvarRodizio: function () {
      var f = st.f, v = E.lerBRL(f.valor_txt);
      salvarOuAvisar('rodizios', { id: f.id || S.novoId('rz'), nome: String(f.nome || '').trim(), valor: v > 0 ? v : 0, dia: Math.min(31, Math.max(1, Math.round(+f.dia || 1))), mes_inicio: f.mes_inicio || E.mesDe(hoje()), sequencia: JSON.stringify(f.seq || []),
        cartao_id: f.cartao_id || '', loja: String(f.loja || f.nome || '').trim().toUpperCase(), categoria_id: f.categoria_id || 'cat-assinaturas', ativo: f.ativo !== 'nao', obs: String(f.obs || '').trim() },
        [[!String(f.nome || '').trim(), 'Informe o nome'], [!(v > 0), 'Informe o valor'], [(f.seq || []).length < 2, 'Coloque pelo menos duas pessoas na ordem']], 'Rodízio salvo');
    },
    lancarRodizio: function (d) {
      var r = porId('rodizios', d.id); if (!r) return;
      if (!r.cartao_id || !porId('cartoes', r.cartao_id)) { toast('Escolha o cartão em que é cobrado'); A.verRodizio(d); return; }
      if (E.rodizioLancado(S.db, r, d.m)) { toast('Já lançado neste mês'); return; }
      var k = E.compraDoRodizio(r, d.m, S.novoId('k')), q = E.turnoRodizio(r, d.m);
      S.salvar('compras', k); toast(r.nome + ' lançado · ' + (q === 'eu' ? 'sua vez' : 'vez de ' + nomeQuem(q) + ' (fica em Me devem)')); render();
    },
    novoBolao: function () { abrirFolha('bolao', { data: hoje(), categoria_id: 'cat-apostas', parts: [], encerrado: false }); },
    verBolao: function (d) { var b = porId('boloes', d.id); if (b) abrirFolha('bolao', Object.assign({}, b, { parts: E.participantesBolao(b) })); },
    bolaoTira: function (d) { st.f.parts.splice(+d.i, 1); render(); },
    bolaoCotaTodos: function () { var v = numBR(st.f.cota_txt || ''); if (v === '' || !(v > 0)) { toast('Informe a cota (ex.: 15,00)'); return; } st.f.parts.forEach(function (p) { p.valor = v; }); render(); },
    bolaoPagantes: function () {
      var r = E.resumoBolao(S.db, st.f.id), ja = {}, por = {}; st.f.parts.forEach(function (p) { ja[p.pessoa_id] = 1; });
      r.movimentos.forEach(function (m) { if (m.valor > 0 && m.pessoa_id && !ja[m.pessoa_id]) por[m.pessoa_id] = E.r2((por[m.pessoa_id] || 0) + E.valorMovBRL(S.db, m)); });
      Object.keys(por).forEach(function (pid) { st.f.parts.push({ pessoa_id: pid, valor: por[pid] }); }); render();
    },
    salvarBolao: function () {
      var f = st.f, parts = (f.parts || []).filter(function (p) { return p.pessoa_id; }).map(function (p) { return { pessoa_id: p.pessoa_id, valor: E.r2(E.num(p.valor)) }; });
      salvarOuAvisar('boloes', { id: f.id || S.novoId('bo'), nome: String(f.nome || '').trim(), data: f.data || hoje(), categoria_id: f.categoria_id || 'cat-apostas', participantes: JSON.stringify(parts), obs: String(f.obs || '').trim(), encerrado: f.encerrado === true || f.encerrado === 'true' || f.encerrado === 'sim' }, [[!String(f.nome || '').trim(), 'Informe o nome'], [!E.valida(f.data || hoje()), 'Data inválida']], 'Bolão salvo');
    },
    verPessoa: function (d) { var p = porId('pessoas', d.id); if (p) { var si = E.num(p.saldo_inicial); abrirFolha('pessoa', Object.assign({}, p, { si_lado: si < 0 ? 'eu' : 'ela', si_txt: si ? brl(Math.abs(si)) : '' })); } },
    salvarPessoa: function () {
      var f = st.f, nome = String(f.nome || '').trim();
      var si = E.lerBRL(f.si_txt) || 0;
      salvarOuAvisar('pessoas', { id: f.id || S.novoId('pe'), nome: nome, relacao: String(f.relacao || '').trim(), telefone: String(f.telefone || '').trim(), obs: f.obs || '',
        saldo_inicial: si ? (f.si_lado === 'eu' ? -si : si) : '', saldo_inicial_obs: String(f.saldo_inicial_obs || '').trim() }, [[!nome, 'Informe o nome']], 'Pessoa salva');
    },
    lancPessoa: function (d) { st.f.lanc = st.f.lanc === d.v ? '' : d.v; st.f.lanc_data = st.f.lanc_data || hoje(); render(); },
    salvarLancPessoa: function () {
      var f = st.f, v = E.lerBRL(f.lanc_valor);
      if (!(v > 0)) { toast('Informe o valor'); return; }
      if (!E.valida(f.lanc_data)) { toast('Informe a data'); return; }
      var np = f.lanc === 'emprestei' ? Math.max(1, Math.round(+f.lanc_parcelas || 1)) : 1, prim = np > 1 ? (E.valida(f.lanc_primeira) ? f.lanc_primeira : E.dataNoMes(E.mesAdd(E.mesDe(f.lanc_data), 1), +f.lanc_data.slice(8))) : '';
      S.salvar('pessoa_lanc', { id: S.novoId('pl'), pessoa_id: f.id, data: f.lanc_data, tipo: f.lanc, valor: v, conta_id: f.lanc_conta || '', obs: String(f.lanc_obs || '').trim(), parcelas: np > 1 ? np : '', primeira: prim, categoria_id: f.lanc === 'perdoei' ? (f.lanc_cat || 'cat-presentes') : '' });
      var foiPresente = f.lanc === 'perdoei'; f.lanc = ''; f.lanc_valor = ''; f.lanc_obs = ''; f.lanc_parcelas = ''; f.lanc_primeira = ''; f.lanc_cat = ''; toast(foiPresente ? 'Virou presente: saiu da dívida' : 'Lançado'); render();
    },
    naoCobrar: function (d) { var f = st.f; f.lanc = 'perdoei'; f.lanc_valor = brl(+d.v); f.lanc_data = hoje(); f.lanc_obs = 'Cobrança de ' + E.mesBR(f.cobMes || E.mesDe(hoje()), true) + ' — não cobrei'; f.lanc_cat = 'cat-presentes'; render(); var fl = document.getElementById('formLanc'); if (fl) fl.scrollIntoView({ block: 'center' }); },
    tirarLanc: function (d) { S.excluir('pessoa_lanc', String(d.id).split('#')[0]); toast('Lançamento apagado'); render(); },
    cobMes: function (d) { st.f.cobMes = E.mesAdd(st.f.cobMes || E.mesDe(hoje()), Number(d.d)); render(); },
    pdfCobranca: function () { var cb = E.cobrancaMes(S.db, st.f.id, st.f.cobMes || E.mesDe(hoje()), hoje()); if (cb) enviarPdfCobranca(cb); },
    copiarResumo: function () { var cb = E.cobrancaMes(S.db, st.f.id, st.f.cobMes || E.mesDe(hoje()), hoje()); if (cb) enviarTextoCobranca(cb); },
    // Leva 8.2: cobrar todo mundo do mês de uma vez (um toque por pessoa: PDF ou texto)
    cobrarTodos: function () { abrirFolha('cobrarTodos', { cobMes: E.mesDe(hoje()), enviados: {} }); },
    cobTodosMes: function (d) { st.f.cobMes = E.mesAdd(st.f.cobMes, Number(d.d)); st.f.enviados = {}; render(); },
    cobPdfDe: function (d) { var cb = E.cobrancaMes(S.db, d.id, st.f.cobMes, hoje()); if (!cb) return; st.f.enviados[d.id] = 1; enviarPdfCobranca(cb); render(); },
    cobTextoDe: function (d) { var cb = E.cobrancaMes(S.db, d.id, st.f.cobMes, hoje()); if (!cb) return; st.f.enviados[d.id] = 1; enviarTextoCobranca(cb); render(); },

    fechar: fecharFolha,
    lancar: function () { abrirFolha('lancar'); },
    local: function () { S.usarLocal(); render(); },
    nuvem: function () { S.sairDoLocal(); toast('Enviando para a nuvem…'); },
    sync: function () { if (S.meta.modo === 'local') return; if (!S.auth.token()) { S.auth.pedir(); return; } S.sync(); },
    sair: function () { S.auth.sair(); },
    mes: function (d) { st.mes = E.mesAdd(st.mes, Number(d.d)); render(); },
    mesHoje: function () { st.mes = E.mesDe(hoje()); render(); },
    irMes: function (d) { st.mes = d.m; render(); window.scrollTo(0, 0); },
    tg: function (d) { st.f[d.f] = !st.f[d.f]; if (d.f === 'bloqueado' && st.f.bloqueado && !st.f.recebido_em) st.f.recebido_em = hoje(); render(); },
    set: function (d) {
      st.f[d.f] = (d.f === 'negativo' || d.f === 'sem_limite' || d.f === 'limite_compartilhado') ? d.v === 'sim' : d.v;
      if (st.folha === 'emprestimo' && d.f === 'tipo' && !st.f.id) st.f.em_folha = d.v === 'consignado';
      if (st.folha === 'emprestimo' && d.f === 'tipo' && d.v === 'consignado') st.f.cartao_id = '';
      if (st.folha === 'emprestimo' && d.f === 'conta_id' && d.v && !String(st.f.credor || '').trim()) { var kc = porId('contas', d.v); if (kc) st.f.credor = kc.banco; }
      if (st.folha === 'rubrica' && d.f === 'tipo' && !st.f.id) Object.assign(st.f, d.v === 'desconto' ? { incide_prev: false, incide_ir: false, reajusta: false, base_pct: false } : { incide_prev: true, incide_ir: true, reajusta: true });
      render();
    },
    pedirExcluir: function () { st.confirmar = 'excluir'; render(); },
    excluir: function (d) { S.excluir(d.t, st.f.id); st.folha = null; try { history.back(); } catch (e) {} toast('Excluído'); },
    cfg: function (d) { S.salvar('config', { id: d.id, valor: d.v }); },
    dep: function (d) { var n = Math.max(0, E.num(cfg().dependentes) + Number(d.d)); S.salvar('config', { id: 'dependentes', valor: String(n) }); },

    // contas
    addSaldoMoeda: function () { var l = st.f.saldos = st.f.saldos || [], usadas = l.map(function (x) { return x.moeda; }); var m = ['USD', 'EUR', 'GBP', 'CNY'].filter(function (k) { return usadas.indexOf(k) < 0; })[0] || 'USD'; l.push({ moeda: m, valor_txt: '' }); render(); },
    tirarSaldoMoeda: function (d) { st.f.saldos.splice(Number(d.i), 1); render(); },
    atualizarCotacoes: function () { atualizarCotacoes(false); },
    novaConta: function () { st.abaBancos = 'contas'; abrirFolha('conta', { tipo: 'corrente', moeda: 'BRL', saldos: [], cor: CORES[3], saldo_em: hoje(), iof_dia_txt: '0,0082', iof_ad_txt: '0,38', dias_sem_juros: '0', sim_dias: '30' }); },
    editConta: function (d) {
      var c = porId('contas', d.id); if (!c) return;
      abrirFolha('conta', Object.assign({}, c, { tipo: c.tipo === 'virtual' ? 'virtual' : 'corrente', moeda: E.moedaOk(c.moeda) ? c.moeda : 'BRL',
        saldos: E.saldosConta(c).slice(1).map(function (x) { return { moeda: x.moeda, valor_txt: fmtNum(x.valor) }; }), negativo: E.num(c.saldo) < 0, saldo_txt: brl(Math.abs(E.num(c.saldo))), limite_txt: E.num(c.limite_especial) ? brl(c.limite_especial) : '',
        juros_txt: fmtNum(c.juros_am), iof_dia_txt: fmtNum(c.iof_dia), iof_ad_txt: fmtNum(c.iof_adicional), dia_cobranca: fmtNum(c.dia_cobranca), dias_sem_juros: fmtNum(c.dias_sem_juros), sim_dias: '30' }));
    },
    salvarConta: function () {
      var c = regConta(), dc = E.num(c.dia_cobranca);
      salvarOuAvisar('contas', c, [[!c.banco, 'Informe o banco'], [c.dia_cobranca !== '' && !(dc >= 1 && dc <= 31), 'Dia da cobrança de 1 a 31'], [c.saldo_em && !E.valida(c.saldo_em), 'Data do saldo inválida']], 'Conta salva');
    },
    fer: function (d) { var o = st.fer; if (d.v === undefined) o[d.f] = !o[d.f]; else o[d.f] = Number(d.v); if (o.gozados + o.vendidos > 30) o.vendidos = 30 - o.gozados; render(); },
    // cartões
    verCartao: function (d) { st.abaBancos = 'cartoes'; if (st.param !== d.id) { st.fatQuem = ''; st.fatCat = ''; } st.param = d.id; st.fatMes = d.m || ''; ir('cartao'); },
    fatMes: function (d) { st.fatMes = E.mesAdd(st.fatMes, Number(d.d)); render(); },
    fatAberta: function () { st.fatMes = ''; render(); },
    novoCartao: function () { st.abaBancos = 'cartoes'; abrirFolha('cartao', { cor: CORES[0] }); },
    editCartao: function (d) { st.abaBancos = 'cartoes'; var c = porId('cartoes', d.id); if (c) abrirFolha('cartao', Object.assign({}, c, { pts_txt: E.num(c.pts_por_dolar) ? fmtNum(c.pts_por_dolar) : '', cot_pts_txt: E.num(c.cotacao_pontos) ? fmtNum(c.cotacao_pontos) : '', _validade: validadeTxt(c.validade_mes), sem_limite: c.sem_limite === true || c.sem_limite === 'true', bloqueado: c.bloqueado === true || c.bloqueado === 'true', limite_txt: E.num(c.limite_total) ? brl(c.limite_total) : '', dia_fechamento: c.dia_fechamento === '' ? '' : String(c.dia_fechamento), dia_vencimento: c.dia_vencimento === '' ? '' : String(c.dia_vencimento) })); },
    cartaoSituacao: function (d) { var f = st.f; f.inativo = d.v === 'inativo'; if (d.v === 'cancelado') { if (!E.valida(f.cancelado_em)) f.cancelado_em = hoje(); } else f.cancelado_em = ''; render(); },   // Leva 8.3.2
    salvarCartao: function () {
      var f = st.f, df = Math.round(E.num(f.dia_fechamento)), dv = Math.round(E.num(f.dia_vencimento));
      var atual = f.id ? porId('cartoes', f.id) : null;
      var r = Object.assign({}, atual || {}, { id: f.id || S.novoId('ca'), nome: String(f.nome || '').trim(), banco: String(f.banco || '').trim(), final: String(f.final || '').replace(/\D/g, '').slice(0, 4),
        pts_por_dolar: numBR(f.pts_txt) === '' ? '' : numBR(f.pts_txt), cotacao_pontos: numBR(f.cot_pts_txt) === '' ? '' : numBR(f.cot_pts_txt), sem_limite: !!f.sem_limite && f.funcao !== 'debito', limite_compartilhado: typeof f.limite_compartilhado === 'boolean' ? f.limite_compartilhado : (f.limite_compartilhado === 'true' ? true : f.limite_compartilhado === 'false' ? false : ''), limite_total: f.sem_limite ? 0 : E.lerBRL(f.limite_txt), dia_fechamento: df, dia_vencimento: dv, cor: f.cor || CORES[0], cancelado_em: f.cancelado_em || '', membro_id: (atual && atual.membro_id) || '', conta_id: f.conta_id || '' });
      delete r.limite_txt; delete r._validade; delete r.pts_txt; delete r.cot_pts_txt;
      // Leva 3.3: bloqueio e validade (vão para o Minhas Milhas; status_em diz quem mudou por último)
      var vm = validadeMes(f._validade);
      if (String(f._validade || '').trim() && !vm) { toast('Validade inválida: use MM/AA (ex.: 08/31)'); return; }
      r.bloqueado = !!f.bloqueado; r.recebido_em = r.bloqueado ? (f.recebido_em || '') : ''; r.validade_mes = vm;
      r.funcao = /^(credito|debito|multiplo)$/.test(String(f.funcao || '')) ? f.funcao : (atual ? '' : 'credito');
      r.cancelado_em = E.valida(f.cancelado_em) ? f.cancelado_em : ''; r.inativo = (f.inativo === true || f.inativo === 'true') && !r.cancelado_em;   // Leva 8.3.2
      var so_debito = r.funcao === 'debito';
      if (so_debito) { r.limite_total = ''; r.dia_fechamento = ''; r.dia_vencimento = ''; }
      if (!atual ? (r.bloqueado || vm || r.funcao || r.cancelado_em || r.inativo) : (!!(atual.bloqueado === true || atual.bloqueado === 'true') !== r.bloqueado || String(atual.recebido_em || '') !== r.recebido_em || String(atual.validade_mes || '') !== vm || String(atual.funcao || '') !== r.funcao || String(atual.cancelado_em || '') !== r.cancelado_em || !!(atual.inativo === true || atual.inativo === 'true') !== r.inativo)) r.status_em = new Date().toISOString();
      else if (!atual) r.status_em = '';
      salvarOuAvisar('cartoes', r, [[!r.nome, 'Informe o nome'], [!so_debito && !(df >= 1 && df <= 31), 'Dia do fechamento de 1 a 31'], [!so_debito && !(dv >= 1 && dv <= 31), 'Dia do vencimento de 1 a 31']], 'Cartão salvo');
    },
    novaCompra: function (d) {
      var cs = cartoesCredito();
      if (!cs.length) { st.folha = null; toast('Cadastre um cartão primeiro'); ir('cartoes'); return; }
      var ultimo = st.ultimoCartao && porId('cartoes', st.ultimoCartao) ? st.ultimoCartao : cs[0].id;
      abrirFolha('compra', { data: hoje(), parcelas: 1, cartao_id: (d && d.c) || (st.tela === 'cartao' ? st.param : ultimo) });
    },
    editCompra: function (d) { var k = porId('compras', d.id); if (k) abrirFolha('compra', Object.assign({}, k, { pv: (function () { var pv = E.json(k.parcelas_valores, null); return Array.isArray(pv) && pv.length === (E.num(k.parcelas) || 1) ? pv.map(function (x) { return brl(Math.abs(x)); }) : null; })(), ir_cat: k.ir_cat || (k.rateio && k.ir_tipo ? 'tudo' : ''), valor_txt: brl(k.valor), parcelas: E.num(k.parcelas) || 1, moeda: E.moedaOk(k.moeda) ? k.moeda : 'BRL',
      valor_moeda_txt: E.num(k.valor_moeda) ? brl(k.valor_moeda) : '', cotacao_txt: fmtNum(k.cotacao), iof_txt: k.iof_pct === '' || k.iof_pct == null ? '' : fmtNum(k.iof_pct),
      extras: E.partesPessoas(k).slice(1).map(function (p) { return { pessoa_id: p.pessoa_id, valor_txt: brl(Math.abs(p.valor)) }; }), valor_txt_: '', pessoa_txt: (function () { var pp = E.partesPessoas(k); return pp.length && (pp.length > 1 || Math.abs(Math.abs(pp[0].valor) - Math.abs(E.num(k.valor))) > 0.005) ? brl(Math.abs(pp[0].valor)) : ''; })(), _cat0: k.categoria_id || '' })); if (k) { st.f.valor_txt = brl(Math.abs(E.num(k.valor))); st.f.anexos = E.json(k.ir_anexo, []) || []; var rk = E.rateioDe(k); st.f.rateio = rk ? rk.map(function (p) { return { categoria_id: p.categoria_id, valor_txt: brl(p.valor) }; }) : null; render(); } },
    moedaCompra: function (d) { st.f.moeda = d.v; if (d.v !== 'BRL') { var c = E.cotacao(S.db, d.v); if (c && !st.f.cotacao_txt) st.f.cotacao_txt = fmtNum(c); if (st.f.iof_txt == null || st.f.iof_txt === '') st.f.iof_txt = fmtNum(E.IOF_CARTAO_EXTERIOR); } render(); },
    pvLigar: function () { st.f.pv = pvPadrao(Math.max(2, E.num(st.f.parcelas) || 2)); render(); },   // Leva 10.2
    pvDesligar: function () { st.f.pv = null; render(); },
    parc: function (d) { st.f.parcelas = Math.min(48, Math.max(1, (E.num(st.f.parcelas) || 1) + Number(d.d))); if (st.f.pv || (st.f.parcelas === 2 && Number(d.d) > 0) || (st.f.parcelas === 1)) { if (st.f.pv) st.f.pv = st.f.parcelas > 1 ? pvPadrao(st.f.parcelas) : null; render(); return; } var b = document.getElementById('nParcelas'); if (b) b.textContent = st.f.parcelas; atualizarPrevia(); },
    salvarCompra: function () {
      var k = regCompra();
      if (k.parcelas_valores && Math.abs(E.json(k.parcelas_valores, []).reduce(function (t, x) { return t + x; }, 0) - Math.abs(k.valor)) > 0.009) { toast('As parcelas não somam o valor da compra'); return; }   // Leva 10.2
      if (k.categoria_id && k.categoria_id !== st.f._cat0) { garantirCategorias(); aprender(k.descricao, k.categoria_id); }
      if (k.ir_tipo) aprenderIR(k.descricao, k);
      if (k.fantasia) aprenderFantasia(k.descricao, k.fantasia);
      if (salvarOuAvisar('compras', k, [[k.moeda && !(k.cotacao > 0), 'Informe a cotação'], [!(Math.abs(k.valor) > 0), 'Informe o valor'], [!k.cartao_id, 'Escolha o cartão'], [!E.valida(k.data), 'Informe a data'], [!k.descricao, 'Informe a descrição']], 'Compra salva')) st.ultimoCartao = k.cartao_id;
    },
    pagarFatura: function () {
      var c = porId('cartoes', st.param), mes = st.fatMes, f = E.fatura(S.db, c.id, mes, hoje()), pg = E.pagamentoFatura(S.db, c.id, mes);
      var paga = !(pg && E.bool(pg.paga));
      S.salvar('faturas', { id: (pg && pg.id) || (c.id + '|' + mes), cartao_id: c.id, mes: mes, paga: paga, pago_valor: paga ? f.total : '', pago_em: paga ? hoje() : '' });
      toast(paga ? 'Fatura marcada como paga' : 'Fatura desmarcada');
    },
    enviarMilhas: function () { S.enviarMilhas().then(function () { var m = S.meta.milhas; toast(m && m.ok ? 'Enviado ao Minhas Milhas' : 'Não enviou — veja o motivo'); }); },
    trazerMilhas: function () {
      toast('Buscando no Minhas Milhas…');
      S.cartoesDoMilhas().then(function (lista) {
        var novos = 0;
        lista.forEach(function (c) { if (!porId('cartoes', c.id)) { var r = Object.assign({}, c); delete r.atualizado_em; r.limite_total = r.limite_total || ''; S.salvar('cartoes', r); novos++; } });
        toast(novos ? novos + ' cartão(ões) trazidos — informe limite e dias da fatura' : 'Nenhum cartão novo no Milhas');
        S.sync();   // Leva 3.3: bloqueio e validade alterados no Milhas já foram gravados no servidor: traz para cá
      }).catch(function (e) { toast(e.message || 'Não consegui falar com o Milhas'); });
    },

    novaRubrica: function (d) {
      var prov = d.v !== 'desconto', primeira = !vivos('rubricas').some(function (r) { return r.tipo === 'provento'; });
      var temTabela = !!E.funcional(cfg()).tabela;
      abrirFolha('rubrica', { tipo: prov ? 'provento' : 'desconto', forma: prov && primeira && temTabela ? 'tabela' : 'fixo', inicio: hojeMes(), nome: prov && primeira ? 'Vencimento' : '',
        bases: prov ? (primeira ? ['prev', 'ir', 'adicional', 'hora_extra', 'margem'] : ['prev', 'ir', 'margem']) : [], reajusta: prov, deduz_ir: false, anexos: [] });
    },
    editRubrica: function (d) {
      var r = porId('rubricas', d.id); if (!r) return;
      abrirFolha('rubrica', Object.assign({}, r, { reajusta: E.bool(r.reajusta), deduz_ir: E.bool(r.deduz_ir), anexos: E.json(r.anexos, []) || [],
        bases: E.BASES.filter(function (b) { return r.tipo === 'provento' && E.incide(r, b.id); }).map(function (b) { return b.id; }),
        valor_txt: r.forma === 'fixo' || !r.forma ? brl(r.valor) : '', valor_pct: r.forma === 'pct' || r.forma === 'hora_extra' ? fmtNum(r.valor) : '', quantidade: fmtNum(r.quantidade) }));
    },
    salvarRubrica: function () {
      var r = regRubrica(), precisaValor = r.forma === 'fixo' || r.forma === 'pct';
      salvarOuAvisar('rubricas', r, [[!r.nome, 'Informe o nome'], [precisaValor && !(r.valor > 0), 'Informe o valor'], [r.forma === 'hora_extra' && !(r.quantidade > 0), 'Informe as horas'],
        [!r.inicio, 'Informe desde quando'], [r.fim && r.fim < r.inicio, 'O fim está antes do início']], 'Rubrica salva');
    },
    base: function (d) { var l = st.f.bases = st.f.bases || [], i = l.indexOf(d.b); if (i >= 0) l.splice(i, 1); else l.push(d.b); render(); },
    encerrarRubrica: function () { var m = st.aba === 'holerite' ? st.mes : E.mesDe(hoje()); st.f.fim = E.dataNoMes(m, 31); render(); toast('Encerrada em ' + E.mesBR(m) + ' — salve para confirmar'); },
    tirarAnexo: function (d) { st.f.anexos.splice(Number(d.i), 1); render(); },
    // cadastro funcional
    funcional: function () {
      var c = cfg(), f = E.funcional(c);
      if (f.dependentes === undefined) f.dependentes = c.dependentes || '0';
      if (f.margem_pct === undefined) f.margem_pct = c.margem_pct === undefined ? 35 : c.margem_pct;
      abrirFolha('funcional', Object.assign({}, f, { dependentes: fmtNum(f.dependentes), margem_pct: fmtNum(f.margem_pct), aux_txt: E.num(f.aux_alimentacao) ? brl(f.aux_alimentacao) : '', saude_txt: E.num(f.aux_saude) ? brl(f.aux_saude) : '' }));
    },
    salvarFuncional: function () {
      var f = st.f, o = {};
      ['matricula', 'cargo', 'vinculo', 'lotacao', 'admissao', 'tabela', 'referencia', 'proxima_ref', 'obs'].forEach(function (k) { o[k] = String(f[k] || '').trim(); });
      ['ref_intervalo_anos', 'quinquenio_pct', 'quinquenio_anos', 'carga_semanal', 'divisor_horas', 'dependentes', 'margem_pct'].forEach(function (k) { var v = numBR(f[k]); o[k] = v === '' ? '' : v; });
      o.regime = f.regime === 'inss' ? 'inss' : 'rpps'; o.aux_alimentacao_desde = f.aux_alimentacao_desde || '';
      o.aux_alimentacao = E.lerBRL(f.aux_txt); o.aux_saude = E.lerBRL(f.saude_txt);
      if (o.admissao && !E.valida(o.admissao)) { toast('Data de admissão inválida'); return; }
      if (o.proxima_ref && !E.valida(o.proxima_ref)) { toast('Data da próxima referência inválida'); return; }
      salvarOuAvisar('config', { id: 'funcional', valor: JSON.stringify(o) }, [], 'Cadastro funcional salvo');
    },
    // backup
    exportar: function () {
      var dados = { app: 'Minhas Finanças', exportado_em: S.agora(), dados: {} };
      S.TABELAS.forEach(function (t) { dados.dados[t] = S.db[t].filter(E.vivo); });
      var blob = new Blob([JSON.stringify(dados, null, 1)], { type: 'application/json' }), a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'minhas-financas-' + hoje() + '.json'; document.body.appendChild(a); a.click(); a.remove();
      toast('Backup baixado');
    },
    novoAumento: function () { abrirFolha('aumento', { data: hojeMes(), alvo: 'tabela' }); },
    editAumento: function (d) { var a = porId('aumentos', d.id); if (a) abrirFolha('aumento', Object.assign({}, a, { pct_txt: fmtNum(a.pct) })); },
    salvarAumento: function () { var a = regAumento(); salvarOuAvisar('aumentos', a, [[!a.pct, 'Informe o %'], [!E.valida(a.data), 'Informe a data']], 'Reajuste de ' + E.pct(a.pct) + '% salvo'); },
    aba: function (d) { st.aba = d.v; render(); },
    abaBancos: function (d) { st.abaBancos = d.v; render(); },
    irVida: function (d) { st.aba = d.v || st.aba || 'cadastro'; ir('vida'); },

    novaReceita: function () { abrirFolha('receita', { data: st.mes === E.mesDe(hoje()) ? hoje() : hojeMes(), parte_txt: '100', carne_leao: false }); },
    editReceita: function (d) { var r = porId('receitas', d.id); if (r) abrirFolha('receita', Object.assign({}, r, { valor_txt: brl(r.valor), parte_txt: fmtNum(r.parte_pct === '' ? 100 : r.parte_pct), carne_leao: E.bool(r.carne_leao), livro_txt: E.num(r.livro_caixa) ? brl(r.livro_caixa) : '' })); },
    salvarReceita: function () { var r = regReceita(); salvarOuAvisar('receitas', r, [[!r.descricao, 'Informe a descrição'], [!(r.valor > 0), 'Informe o valor'], [!r.data, 'Informe a data'], [r.parte_pct <= 0 || r.parte_pct > 100, 'Sua parte deve ser de 1 a 100%']], 'Receita salva'); },

    novoEmprestimo: function () { abrirFolha('emprestimo', { tipo: 'consignado', em_folha: true, primeira: '' }); },
    editEmprestimo: function (d) {
      var e = porId('emprestimos', d.id); if (!e) return;
      abrirFolha('emprestimo', Object.assign({}, e, { valor_txt: E.num(e.valor) ? brl(e.valor) : '', parcela_txt: brl(e.parcela_valor), parcelas: String(E.num(e.parcelas) || ''), taxa_txt: fmtNum(e.taxa_am), cet_txt: fmtNum(e.cet_am), em_folha: E.bool(e.em_folha) }));
    },
    salvarEmprestimo: function () {
      var e = regEmprestimo();
      salvarOuAvisar('emprestimos', e, [[!e.credor, 'Informe o credor'], [!(e.parcelas > 0), 'Informe o nº de parcelas'], [!(e.parcela_valor > 0), 'Informe o valor da parcela'], [!e.primeira, 'Informe a data da 1ª parcela']], 'Empréstimo salvo');
    },

    novaTabela: function (d) {
      var vig = E.tabelaVigente(S.db.tabelas_fiscais, d.t, E.mesDe(hoje()));
      var base = vig ? { tipo: d.t, dados: vig.dados } : { tipo: d.t, dados: (E.TABELAS_INICIAIS.find(function (x) { return x.tipo === d.t; }) || {}).dados };
      abrirFolha('tabela', formTabela(base, true));
    },
    editTabela: function (d) { var t = porId('tabelas_fiscais', d.id); if (t) abrirFolha('tabela', formTabela(t, false)); },
    addFaixa: function () { (st.f.faixas = st.f.faixas || []).push({ ate: '', aliq: '', deduzir: 0 }); render(); },
    tirarFaixa: function (d) { st.f.faixas.splice(Number(d.i), 1); render(); },
    salvarTabela: function () {
      var f = st.f, dados = dadosTabela();
      var faixasRuins = (dados.faixas || []).some(function (x) { return !(x.aliq >= 0 && x.aliq <= 100); });
      salvarOuAvisar('tabelas_fiscais', { id: f.id || S.novoId('tf'), tipo: f.tipo, vigencia: f.vigencia, obs: f.obs || '', dados: JSON.stringify(dados) },
        [[!E.valida(f.vigencia), 'Informe a data de início'], [faixasRuins, 'Alíquota inválida em alguma faixa'], [!!dados.faixas && !dados.faixas.length, 'Inclua as faixas'],
          [f.tipo === 'salarial' && !dados.nome, 'Informe o nome da tabela'], [f.tipo === 'salarial' && !Object.keys(dados.refs || {}).length, 'Informe os valores das referências']],
        'Tabela salva');
    }
  };

  // ------------------------------------------------------------ eventos
  raiz.addEventListener('click', function (e) {
    var el = e.target.closest('[data-a]');
    if (el && raiz.contains(el)) { e.preventDefault(); var fn = A[el.dataset.a]; if (fn) fn(el.dataset); return; }
    if (e.target.classList.contains('fundo')) fecharFolha();
  });
  raiz.addEventListener('input', function (e) {
    var el = e.target;
    if (el.dataset.pv != null && st.f && st.f.pv) {   // Leva 10.2: a última parcela recebe a diferença
      var posp = el.value.length - el.selectionStart; el.value = E.mascara(el.value); try { var pp = Math.max(0, el.value.length - posp); el.setSelectionRange(pp, pp); } catch (x) {}
      var ip = +el.dataset.pv, pv = st.f.pv, ul2 = pv.length - 1; pv[ip] = el.value;
      var totp = totalCompraF();
      if (ip < ul2) { var outrasP = pv.slice(0, ul2).reduce(function (t, x) { return t + (E.lerBRL(x) || 0); }, 0), dp = E.r2(totp - outrasP); pv[ul2] = dp > 0 ? brl(dp) : ''; var iu = document.querySelector('[data-pv="' + ul2 + '"]'); if (iu) iu.value = pv[ul2]; }
      var sp = pv.reduce(function (t, x) { return t + (E.lerBRL(x) || 0); }, 0), dfp = E.r2(totp - sp), ps2 = document.getElementById('pvSoma');
      if (ps2) { ps2.textContent = Math.abs(dfp) < 0.01 ? '✓ Soma ' + brl(totp) : (dfp > 0 ? 'Faltam ' : 'Passou ') + brl(Math.abs(dfp)); ps2.style.color = Math.abs(dfp) < 0.01 ? 'var(--pos)' : 'var(--neg)'; }
      atualizarPrevia(); return;
    }
    if (el.dataset.capteste) { st.capTeste = el.value; clearTimeout(st._capT); st._capT = setTimeout(function () { render(); var t = document.getElementById('capTeste'); if (t) { t.focus(); t.setSelectionRange(t.value.length, t.value.length); } }, 500); return; }   // Leva 9
    if (el.dataset.conselho) { (st.conselho || (st.conselho = { itens: [], txt: '' })).txt = el.value; return; }   // Leva 8.4: guarda sem redesenhar
    if (el.dataset.sinal) {   // saldo da conta: "-" deixa negativo; tirar o "-" volta a positivo
      var neg = /[-−]/.test(el.value), mudou = !!st.f.negativo !== neg;
      st.f.negativo = neg; st.f.saldo_txt = E.mascara(el.value); el.value = (neg ? '-' : '') + st.f.saldo_txt;   // mantém o "-" mesmo antes dos números
      el.classList.toggle('negativo', neg);
      if (mudou) { var bs = raiz.querySelectorAll('[data-f="negativo"]'); for (var i = 0; i < bs.length; i++) bs[i].classList.toggle('on', (bs[i].dataset.v === 'sim') === neg); }
      atualizarPrevia(); return;
    }
    if (el.dataset.din) { var pos = el.value.length - el.selectionStart; el.value = E.mascara(el.value); try { var p = Math.max(0, el.value.length - pos); el.setSelectionRange(p, p); } catch (x) {} }
    if (el.dataset.planoextra) { var pp = lerPlano(); pp.extra = E.lerBRL(el.value); gravarPlano(pp); clearTimeout(st.tPlano); st.tPlano = setTimeout(function () { var foco = document.activeElement && document.activeElement.dataset.planoextra; render(); if (foco) { var e2 = document.getElementById('planoExtra'); if (e2) { e2.focus(); try { e2.setSelectionRange(e2.value.length, e2.value.length); } catch (x) {} } } }, 500); return; }   // Leva 8.1
    if (el.dataset.teto && st.f.tetos) { st.f.tetos[el.dataset.teto] = el.value; return; }   // Leva 8
    if (el.dataset.f === '_validade') { var dg = el.value.replace(/\D/g, '').slice(0, 4), v = dg.length > 2 ? dg.slice(0, 2) + '/' + dg.slice(2) : dg; if (el.value !== v) el.value = v; }   // MM/AA
    if (el.dataset.f) { st.f[el.dataset.f] = el.type === 'checkbox' ? el.checked : el.value; atualizarPrevia(); if (el.dataset.rerender) render(); else if (st.folha === 'contapagar') { var pvc = document.getElementById('previaParcelas'); if (pvc) pvc.innerHTML = previaParcelasConta(); } }   // Leva 10.2
    if (st.folha === 'quitar' && el.dataset.f === 'pago_txt') { var aj = document.getElementById('avisoJuros'), x0 = st.f.item, pg0 = E.lerBRL(el.value), j0 = x0 && pg0 > x0.valor ? E.r2(pg0 - x0.valor) : 0; if (aj) { aj.className = 'aviso ' + (j0 ? 'vermelho' : 'ambar'); aj.innerHTML = '<span>' + (j0 ? 'Você vai pagar <b>' + brl(j0) + '</b> de juros/taxa (' + E.pct(j0 / x0.valor * 100) + '%). Fica lançado à parte, em Tarifas e juros.' : 'Informe o total cobrado para o app separar os juros.') + '</span>'; } }
    if (st.folha === 'cartao' && el.dataset.f === 'banco') { var lb = document.getElementById('limBanco'); if (lb) lb.innerHTML = htmlLimBanco(); }
    if (el.dataset.ref) st.f.refs[el.dataset.ref] = el.value;
    if (el.dataset.sm) { var sm = el.dataset.sm.split(':'); st.f.saldos[+sm[0]][sm[1] === 'moeda' ? 'moeda' : 'valor_txt'] = el.value; atualizarPrevia(); }
    if (el.dataset.cot) {   // cotação à mão: junta as alterações e grava uma vez só
      var v0 = numBR(el.value);
      if (v0 > 0) {
        st.cotPend = st.cotPend || {}; st.cotPend[el.dataset.cot] = { valor: v0, em: hoje(), fonte: 'manual' };
        clearTimeout(st.cotTimer);
        st.cotTimer = setTimeout(function () { var cs0 = E.cotacoes(S.db); Object.keys(st.cotPend).forEach(function (k) { cs0[k] = st.cotPend[k]; }); st.cotPend = {}; S.salvar('config', { id: 'cotacoes', valor: JSON.stringify(cs0) }); }, 500);
      }
    }
    if (el.dataset.ferrec) { st.fer.recebido = el.value; var df = document.getElementById('difFerias'); if (df) df.innerHTML = difFerias(E.ferias(S.db, st.mes, st.fer)); }
    if (el.dataset.busca === 'texto') { st.busca.texto = el.value; clearTimeout(st.buscaT); st.buscaT = setTimeout(function () { render(); var bt = document.getElementById('buscaTexto'); if (bt) { bt.focus(); bt.setSelectionRange(bt.value.length, bt.value.length); } }, 250); }
    if (el.dataset.impnova) st.imp.nomeNova = el.value;
    if (el.dataset.extnova) st.ext.nomeNova = el.value;
    if (el.dataset.extnovob) st.ext.nomeBolao = el.value;
    if (el.dataset.bparv != null) { var bv = numBR(el.value); st.f.parts[+el.dataset.bparv].valor = bv === '' ? 0 : bv; }
    if (el.dataset.bcota) st.f.cota_txt = el.value;
    if (el.dataset.ritem != null) { st.f.itens_l[+el.dataset.ritem][el.dataset.rk] = el.value; var si = document.getElementById('somaItens'); if (si) si.textContent = 'Soma dos itens: ' + brl(somaItensRec(st.f.itens_l)); }
    if (el.dataset.extobs != null) st.ext.esc[+el.dataset.extobs].obs = el.value;
    if (el.dataset.extfant != null) st.ext.esc[+el.dataset.extfant].fantasia = el.value;
    if (el.dataset.extirdoc != null) st.ext.esc[+el.dataset.extirdoc].ir_doc = el.value;
    if (el.dataset.extirprest != null) st.ext.esc[+el.dataset.extirprest].ir_prestador = el.value;
    if (el.dataset.impobs != null) st.imp.esc[+el.dataset.impobs].obs = el.value;
    if (el.dataset.cpextv != null) st.f.extras[+el.dataset.cpextv].valor_txt = el.value;
    if (el.dataset.impfant != null) st.imp.esc[+el.dataset.impfant].fantasia = el.value;
    if (el.dataset.impextv) { var xe = el.dataset.impextv.split(':'); st.imp.esc[+xe[0]].extras[+xe[1]].valor_txt = el.value; }
    if (el.dataset.impirdoc != null) st.imp.esc[+el.dataset.impirdoc].ir_doc = el.value;
    if (el.dataset.impirprest != null) st.imp.esc[+el.dataset.impirprest].ir_prestador = el.value;
    if (el.dataset.rtval) {
      var rv = el.dataset.rtval.split(':'), lr = listaRat(rv[0]), jx = +rv[1], ul = lr.length - 1; lr[jx].valor_txt = el.value;
      var bs = baseRat(rv[0]);
      if (jx < ul) {   // Leva 10.1: a última categoria recebe a diferença (total − as de cima)
        var outras = lr.slice(0, ul).reduce(function (s0, p) { return s0 + (E.lerBRL(p.valor_txt) || 0); }, 0), dif = E.r2(bs - outras);
        lr[ul].valor_txt = dif > 0 ? brl(dif) : '';
        var inUlt = document.querySelector('[data-rtval="' + rv[0] + ':' + ul + '"]'); if (inUlt) inUlt.value = lr[ul].valor_txt;
      }
      var sm = lr.reduce(function (s0, p) { return s0 + (E.lerBRL(p.valor_txt) || 0); }, 0), fl = E.r2(bs - sm), tf = document.getElementById('rtfalta-' + rv[0]);
      if (tf) { tf.textContent = Math.abs(fl) < 0.01 ? '✓ Confere com ' + brl(bs) : fl > 0 ? 'Falta dividir ' + brl(fl) : 'Passou ' + brl(-fl) + ' do total'; tf.style.color = Math.abs(fl) < 0.01 ? 'var(--pos)' : 'var(--suave)'; }
      var irv = document.getElementById('irParte-' + rv[0]); if (irv) irv.outerHTML = htmlIrParte(rv[0]);
    }
    if (el.dataset.impval != null) {
      var ix = +el.dataset.impval, ev = st.imp.esc[ix], base = Math.abs(st.imp.leitura.itens[ix].valor), vv = E.lerBRL(el.value);
      ev.pessoa_valor_txt = el.value; ev.pessoa_pct = !vv || !base ? 100 : Math.min(100, vv / base * 100);
    }
    if (el.dataset.imppct != null) { var pv = numBR(el.value); st.imp.esc[+el.dataset.imppct].pessoa_pct = pv === '' ? 100 : Math.min(100, Math.max(0, pv)); }
    if (el.dataset.fx) { var k = el.dataset.fx.split(':'); var v = numBR(el.value); st.f.faixas[+k[0]][k[1]] = v === '' ? (k[1] === 'ate' ? '' : 0) : v; }
  });
  function lerArquivo(arq) { return new Promise(function (ok, erro) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = erro; r.readAsDataURL(arq); }); }
  raiz.addEventListener('change', function (e) {
    var el = e.target;
    if (el.dataset.outramoeda && el.value) { A.moedaCompra({ v: el.value }); return; }
    if (el.dataset.pdf && el.files && el.files[0]) { importarPdf(el.dataset.pdf, el.files[0]); el.value = ''; return; }
    if (el.dataset.pdfqual && el.files && el.files[0]) { var c0 = cartoesCredito()[0]; st.folha = null; importarPdf(c0 ? c0.id : '', el.files[0], true); el.value = ''; return; }   // Leva 6.2
    if (el.dataset.pdfext && el.files && el.files[0]) { st.folha = null; importarExtrato(el.files[0]); el.value = ''; return; }
    if (el.dataset.exttipo != null) { var et = st.ext.esc[+el.dataset.exttipo]; et.tipo = el.value; if (el.value !== 'gasto') et.ir_tipo = '';
      if (el.value === 'bolao') { var itb = st.ext.leitura.itens[+el.dataset.exttipo], ab = boloesAbertos(); if (!et.bolao_id && ab.length === 1) et.bolao_id = ab[0].id; if (!et.pessoa_id && itb.valor > 0) { var pn = E.pessoaPorNome(S.db, itb.detalhe); if (pn) et.pessoa_id = pn.id; } } render(); return; }
    if (el.dataset.f === 'lanc_parcelas') { st.f.lanc_parcelas = el.value; render(); return; }
    if (el.dataset.rodadd) { if (el.value) { st.f.seq = (st.f.seq || []).concat([el.value]); render(); } return; }
    if (el.dataset.bpes) { if (el.value) { var cv = numBR(st.f.cota_txt || ''); st.f.parts.push({ pessoa_id: el.value, valor: cv > 0 ? cv : 0 }); render(); } return; }
    if (el.dataset.extinv != null) { st.ext.esc[+el.dataset.extinv].investimento_id = el.value; render(); return; }
    if (el.dataset.extinvdono != null) { st.ext.esc[+el.dataset.extinvdono].invest_dono = el.value; return; }
    if (el.dataset.extbolao != null) {
      var eb = st.ext.esc[+el.dataset.extbolao];
      if (el.value === '__novo') { st.ext.novoBolao = +el.dataset.extbolao; st.ext.nomeBolao = ''; render(); var nb = document.getElementById('novoBolaoExt'); if (nb) nb.focus(); return; }
      eb.bolao_id = el.value; render(); return;
    }
    if (el.dataset.extcat != null) { st.ext.esc[+el.dataset.extcat].categoria_id = el.value; render(); return; }
    if (el.dataset.extcartao != null) { var ec = st.ext.esc[+el.dataset.extcartao]; ec.cartao_id = el.value; if (!ec.fatura_mes) ec.fatura_mes = E.mesDe(st.ext.leitura.itens[+el.dataset.extcartao].data); render(); return; }
    if (el.dataset.extfatmes != null) { st.ext.esc[+el.dataset.extfatmes].fatura_mes = el.value; return; }
    if (el.dataset.extir != null) { var eir = st.ext.esc[+el.dataset.extir]; eir.ir_tipo = el.value; if (el.value && !eir.ir_beneficiario) eir.ir_beneficiario = 'Eu'; if (el.value && !eir.ir_prestador) eir.ir_prestador = st.ext.leitura.itens[+el.dataset.extir].detalhe || ''; render(); return; }
    if (el.dataset.extpes != null) {
      var ep = st.ext.esc[+el.dataset.extpes];
      if (el.value === '__nova') { st.ext.novaPessoa = +el.dataset.extpes; st.ext.nomeNova = ''; render(); var np2 = document.getElementById('novaPessoaExt'); if (np2) np2.focus(); return; }
      ep.pessoa_id = el.value; render(); return;
    }
    if (el.dataset.rtcat) { var rc = el.dataset.rtcat.split(':'); listaRat(rc[0])[+rc[1]].categoria_id = el.value; if (rc[0] !== 'f') render(); return; }
    if (el.dataset.cpextp != null) { st.f.extras[+el.dataset.cpextp].pessoa_id = el.value; return; }
    if (el.dataset.impextp) { var xp = el.dataset.impextp.split(':'); st.imp.esc[+xp[0]].extras[+xp[1]].pessoa_id = el.value; render(); return; }
    if (el.dataset.impcat != null) { st.imp.esc[+el.dataset.impcat].categoria_id = el.value; render(); return; }
    if (el.dataset.imppes != null) {
      var ie = st.imp.esc[+el.dataset.imppes];
      if (el.value === '__nova') { st.imp.novaPessoa = +el.dataset.imppes; render(); var np = document.getElementById('novaPessoaImp'); if (np) np.focus(); return; }
      ie.pessoa_id = el.value; ie.pessoa_pct = 100; render(); return;
    }
    if (el.dataset.impfinal != null) {
      var fin = el.dataset.impfinal, v = el.value;
      if (v === '__nova') { toast('Crie a pessoa numa linha e depois escolha aqui'); el.value = ''; return; }
      if (!v) return;
      st.imp.leitura.itens.forEach(function (it, j) { if ((it.final || '') === fin) { st.imp.esc[j].pessoa_id = v === '__meu' ? '' : v; st.imp.esc[j].pessoa_pct = 100; } });
      toast(v === '__meu' ? 'Tudo deste cartão ficou como seu' : 'Tudo deste cartão ficou como de ' + (porId('pessoas', v) || {}).nome); render(); return;
    }
    if (el.dataset.cfgsel) { S.salvar('config', { id: el.dataset.cfgsel, valor: el.value }); toast('Guardado'); return; }
    if (el.dataset.cfgtxt) { var vc = String(el.value || '').trim(); if (el.dataset.cfgtxt === 'data_base' && vc && !/^\d{4}-\d{2}$/.test(vc)) { toast('Mês inválido'); return; } st.semRender = true; S.salvar('config', { id: el.dataset.cfgtxt, valor: vc }); st.semRender = false; toast('Guardado'); return; }   // sem redesenhar: não perde o toque no botão seguinte
    if (el.dataset.busca && el.dataset.busca !== 'texto') { st.busca[el.dataset.busca] = el.value; if (el.dataset.busca === 'de' || el.dataset.busca === 'ate') st.busca.per = ''; render(); return; }
    if (el.dataset.fatcat) { st.fatCat = el.value; render(); return; }
    if (el.dataset.catpai) { st.f.pai_id = el.value; render(); return; }
    if (el.dataset.compracat != null) { st.f.categoria_id = el.value; atualizarPrevia(); return; }   // Leva 8: o aviso do teto acompanha a categoria
    if (el.dataset.irtipo === 'f') { st.f.ir_tipo = el.value; if (el.value && !st.f.ir_beneficiario) st.f.ir_beneficiario = 'Eu'; render(); return; }
    if (el.dataset.impir != null) { var ei = st.imp.esc[+el.dataset.impir]; ei.ir_tipo = el.value; if (el.value && !ei.ir_beneficiario) ei.ir_beneficiario = 'Eu'; render(); return; }
    if (el.dataset.pontos) {
      var cid = st.param, mp = el.dataset.pontos, pgp = E.pagamentoFatura(S.db, cid, mp), vp = String(el.value).replace(/\D/g, '');
      S.salvar('faturas', { id: (pgp && pgp.id) || (cid + '|' + mp), cartao_id: cid, mes: mp, paga: pgp ? E.bool(pgp.paga) : false, pontos_creditados: vp === '' ? '' : Number(vp) });
      toast('Pontos creditados guardados'); render(); return;
    }
    if (el.dataset.comprapes != null) { st.f.pessoa_id = el.value; render(); return; }
    if (el.id === 'f_moeda') { st.f.moeda = el.value; render(); return; }
    if (el.dataset.up && el.files && el.files[0]) {
      var arq = el.files[0];
      if (arq.size > 10 * 1024 * 1024) { toast('Arquivo maior que 10 MB'); return; }
      st.enviando = true; render();
      lerArquivo(arq).then(function (url) { return S.upload(el.dataset.up, arq.name, arq.type, url.split(',')[1]); })
        .then(function (anexo) { st.f.anexos = (st.f.anexos || []).concat([anexo]); toast('Anexado — salve' + (st.folha === 'rubrica' ? ' a rubrica' : '')); })
        .catch(function (x) { toast(x.message || 'Não anexou'); })
        .then(function () { st.enviando = false; render(); });
      return;
    }
    if (el.dataset.importar && el.files && el.files[0]) {
      var leitor = new FileReader();
      leitor.onload = function () {
        try {
          var j = JSON.parse(leitor.result), d = j.dados || j, n = 0;
          S.TABELAS.forEach(function (t) { (d[t] || []).forEach(function (r) { if (r && r.id) { var x = Object.assign({}, r); delete x.atualizado_em; S.salvar(t, x); n++; } }); });
          toast(n ? n + ' registros importados' : 'Nada para importar neste arquivo');
        } catch (x) { toast('Arquivo inválido'); }
      };
      leitor.readAsText(el.files[0]);
      return;
    }
    if (el.dataset.cfg) { var v = numBR(el.value); if (v === '' || v < 0 || v > 100) { toast('Percentual inválido'); return; } S.salvar('config', { id: el.dataset.cfg, valor: String(v) }); toast('Ajuste salvo'); }
    if (el.type === 'date' && el.dataset.f) { st.f[el.dataset.f] = el.value; if (!el.value || E.valida(el.value)) atualizarPrevia(); }   // valida só ao salvar
  });

  // Leva 9: lançou o que veio da caixa de entrada → marca a notificação como lançada
  A.salvarCompra = capDepois('compras', A.salvarCompra); A.salvarDespesa = capDepois('despesas', A.salvarDespesa); A.salvarReceita = capDepois('receitas', A.salvarReceita);
  // ------------------------------------------------------------ desenho
  function nav() {
    var grupo = { tabelas: 'mais', cartao: 'cartoes', salario: 'vida' }, atual = grupo[st.tela] || st.tela;
    var b = function (t, n, rot, cls) { return '<button data-a="ir" data-t="' + t + '" class="' + (atual === t ? 'on' : '') + (cls ? ' ' + cls : '') + '">' + ic(n, 21) + '<span>' + rot + '</span></button>'; };
    return '<nav class="nav" aria-label="Navegação">' + b('mes', 'mes', 'Mês') + b('cartoes', 'banco', 'Bancos') +
      '<button class="mais" data-a="lancar" aria-label="Lançar">' + ic('lancar', 22, '#fff', 2) + (function () { var n = E.capturasPendentes(S.db).length; return n ? '<i class="bolinha" id="navCaixa">' + (n > 9 ? '9+' : n) + '</i>' : ''; })() + '</button>' + b('dividas', 'dividas', 'Dívidas') + b('vida', 'salario', 'Vida profissional', 'so-desk') + b('mais', 'config', 'Mais') + '</nav>';
  }
  var TELAS = { promocoes: telaPromocoes, caixa: telaCaixa, captura: telaCaptura, ultimos: telaUltimos, mes: telaMes, vida: telaVida, salario: telaVida, dividas: telaDividas, mais: telaMais, tabelas: telaTabelas, cartoes: telaCartoes, cartao: telaCartao, importar: telaImportar, extrato: telaExtrato, categorias: telaCategorias, ir: telaIR, busca: telaBusca };
  var FOLHAS = { noticia: folhaNoticia, irpfTabela: folhaIrpfTabela, conselho: folhaConselho, resumo: folhaResumo, cobrarTodos: folhaCobrarTodos, tetos: folhaTetos, usuario: folhaUsuario, importarArq: folhaImportarArq, cores: folhaCores, lancar: folhaLancar, rubrica: folhaRubrica, aumento: folhaAumento, receita: folhaReceita, emprestimo: folhaEmprestimo, tabela: folhaTabela, compra: folhaCompra, cartao: folhaCartao, funcional: folhaFuncional, conta: folhaConta, categoria: folhaCategoria, pessoa: folhaPessoa, despesa: folhaDespesa, catmes: folhaCategoriaMes, bolao: folhaBolao, mepagou: folhaMePagou, rodizio: folhaRodizio, recorrente: folhaRecorrente, invest: folhaInvest, plano: folhaPlano, contapagar: folhaContaPagar, quitar: folhaQuitar };
  function campoEmFoco() { var a = document.activeElement; return !!(a && raiz.contains(a) && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)); }
  function render() {
    var html;
    if (precisaEntrar()) html = telaEntrada();
    else html = (TELAS[st.tela] || telaMes)() + nav() + (st.folha && FOLHAS[st.folha] ? '<div class="fundo"></div><div class="folha" role="dialog" aria-modal="true" id="folha">' + FOLHAS[st.folha]() + '</div>' : '');
    if (st.toast) html += '<div class="toast" id="toast" role="status">' + esc(st.toast) + '</div>';
    var foco = document.activeElement && document.activeElement.id;
    raiz.innerHTML = html;
    var g = document.getElementById('gbtn'); if (g) S.auth.botao(g);
    if (foco) { var el = document.getElementById(foco); if (el && el.focus && /^(INPUT|TEXTAREA)$/.test(el.tagName)) el.focus(); }
  }

  window.MFApp = { st: st, render: render, A: A, TELAS: TELAS, FOLHAS: FOLHAS, H: { ic: ic, esc: esc, linha: linha, campo: campo, cabecalho: cabecalho, abrirFolha: abrirFolha, fecharFolha: fecharFolha, toast: toast, ir: ir, numBR: numBR } };

  // ------------------------------------------------------------ início
  S.on(function () { if (!campoEmFoco() && !st.semRender) render(); });
  S.iniciar().then(function () {
    try { history.replaceState({ tela: 'mes' }, ''); } catch (e) {}
    render();
    return S.auth.iniciar();
  }).then(function () {
    render();
    if (S.meta.modo !== 'local' && S.configurado()) { if (S.auth.token()) S.sync().then(function () { setTimeout(autoCotacoes, 500); setTimeout(migrarAnuidades, 800); }); else S.auth.pedir(); }
    else setTimeout(migrarAnuidades, 800);
    setTimeout(receberCompartilhado, 600);
  });
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(function () {});
})();
