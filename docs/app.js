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
    voltar: '<path d="M15 5l-7 7 7 7"/>', seta: '<path d="M9 5l7 7-7 7"/>', ant: '<path d="M15 6l-6 6 6 6"/>',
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
    var v = E.visaoMes(S.db, st.mes), h = v.holerite;
    var html = '<main class="tela">' + cabecalho('Minhas Finanças', CFG.NOME ? 'Olá, ' + esc(CFG.NOME) : '') + navMes();
    html += '<section class="total' + (v.sobra < 0 ? ' neg' : '') + '" id="cardSobra"><div><div class="k">Sobra de verdade</div><div class="v num" id="sobra">' + brl(v.sobra) + '</div></div>' +
      '<div class="mini"><div><small>Entra</small><b class="num" id="entra">' + brl(v.entra) + '</b></div><div><small>Comprometido</small><b class="num" id="comprometido">' + brl(v.comprometido.total) + '</b></div></div></section>';
    if (h.vazio) html += '<div class="vazio"><span>Cadastre a sua vida profissional para o app calcular o líquido.</span><button class="btn" data-a="irVida" data-v="cadastro">Vida profissional</button></div>';

    // entra
    html += '<div class="secao"><span class="lbl">Entra</span><button class="btn sec peq" data-a="novaReceita">+ Receita</button></div><div class="lista" id="listaEntra">';
    if (!h.vazio) html += linha('Salário líquido', 'crédito do mês · ver holerite', brl(h.liquido), 'data-a="irVida" data-v="holerite"');
    v.avulsas.forEach(function (r) {
      var parte = E.parteDe(r);
      html += linha(esc(r.descricao || 'Receita'), E.dataBR(r.data) + (r.cliente ? ' · ' + esc(r.cliente) : '') + (E.num(r.parte_pct) && E.num(r.parte_pct) !== 100 ? ' · sua parte ' + E.pct(r.parte_pct) + '% de ' + brl(r.valor) : ''), brl(parte), 'data-a="editReceita" data-id="' + esc(r.id) + '"', 'pos');
    });
    if (v.carneLeao.valor > 0) html += linha('Carnê-leão estimado', 'sobre ' + brl(v.carneLeao.base) + ' de honorários', '-' + brl(v.carneLeao.valor), '', 'neg');
    if (h.vazio && !v.avulsas.length) html += '<div class="vazio" style="padding:8px">Nada lançado neste mês.</div>';
    html += '</div>';

    // comprometido
    html += '<div class="secao c-neg"><span class="lbl">Comprometido</span><button class="btn sec peq" data-a="ir" data-t="cartoes">Cartões</button></div><div class="lista" id="listaComprometido">';
    v.comprometido.faturas.forEach(function (f) {
      html += linha('Fatura ' + esc(f.cartao.nome || ''), 'vence ' + E.dataBR(f.vencimento) + ' · ' + STATUS_FAT[f.status] + ' · ' + f.itens.length + ' ' + (f.itens.length === 1 ? 'item' : 'itens'), '-' + brl(f.total), 'data-a="verCartao" data-id="' + esc(f.cartao.id) + '" data-m="' + f.mes + '"', 'neg');
    });
    v.comprometido.emprestimos.forEach(function (c) { html += linha(esc(c.nome), esc(E.TIPOS_EMP[c.tipo] || 'Empréstimo').toLowerCase() + ' · ' + c.n + '/' + c.total, '-' + brl(c.valor), 'data-a="editEmprestimo" data-id="' + esc(c.id) + '"', 'neg'); });
    if (!v.comprometido.emprestimos.length && !v.comprometido.faturas.length) html += '<div class="vazio" style="padding:8px">Nenhuma parcela neste mês.</div>';
    html += '</div>';
    if (v.terminam.length) html += '<div class="aviso verde"><span class="tag" style="background:var(--verde)">fim</span><span>Última parcela neste mês: ' + v.terminam.map(function (t) { return esc(t.nome) + ' (' + brl(t.valor) + ')'; }).join(', ') + '.</span></div>';

    // projeção
    var p = E.projecao(S.db, st.mes, 12), max = Math.max.apply(null, p.map(function (x) { return Math.abs(x.sobra); }).concat([1]));
    html += '<div class="secao c-azul"><span class="lbl">Próximos 12 meses · sobra</span></div><div class="lista proj" id="projecao">' + p.map(function (x) {
      var w = Math.max(2, Math.round(Math.abs(x.sobra) / max * 100));
      return '<button class="linha' + (x.mes === st.mes ? ' on' : '') + '" data-a="irMes" data-m="' + x.mes + '"><span class="mes">' + E.mesBR(x.mes) + '</span><span class="trilho"><i class="' + (x.sobra < 0 ? 'neg' : '') + '" style="width:' + w + '%"></i>' +
        (x.terminam.length ? '<em>acaba: ' + esc(x.terminam.map(function (t) { return t.nome; }).join(', ')) + '</em>' : '') + '</span><span class="v num' + (x.sobra < 0 ? ' neg' : '') + '">' + brl(x.sobra, true) + '</span></button>';
    }).join('') + '</div>';
    return html + '</main>';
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
    var mes = E.mesDe(hoje());
    var todos = vivos('emprestimos').map(function (e) { return { e: e, s: E.situacaoEmprestimo(e, mes) }; });
    var ativos = todos.filter(function (x) { return !x.s.quitado; }).sort(function (a, b) { return a.s.quitacao < b.s.quitacao ? -1 : a.s.quitacao > b.s.quitacao ? 1 : String(a.e.credor).localeCompare(String(b.e.credor)); });
    var quitados = todos.filter(function (x) { return x.s.quitado; }).sort(function (a, b) { return a.s.quitacao < b.s.quitacao ? -1 : 1; });
    var saldo = ativos.reduce(function (s, x) { return s + x.s.saldo; }, 0);
    var mensal = ativos.reduce(function (s, x) { return s + (x.s.noMes ? E.num(x.e.parcela_valor) : 0); }, 0);
    var ultima = ativos.length ? ativos[ativos.length - 1].s.quitacao : '';
    var html = '<main class="tela">' + cabecalho('Dívidas');
    html += '<section class="total"><div><div class="k">Saldo devedor hoje</div><div class="v num" id="saldoDevedor">' + brl(saldo) + '</div></div>' +
      '<div class="mini"><div><small>Parcelas deste mês</small><b class="num">' + brl(mensal) + '</b></div><div><small>Livre de tudo em</small><b>' + (ultima ? E.mesBR(ultima) : '—') + '</b></div></div></section>';
    html += '<button class="btn sec peq" data-a="novoEmprestimo" style="align-self:flex-start">+ Empréstimo</button>';
    if (!ativos.length) html += '<div class="vazio">Nenhum empréstimo ativo.</div>';
    html += '<div class="lista" id="listaDividas">' + ativos.map(function (x) {
      var e = x.e, s = x.s;
      var sub = esc(E.TIPOS_EMP[e.tipo] || 'Empréstimo') + ' · ' + s.pagas + '/' + E.num(e.parcelas) + ' · ' + brl(e.parcela_valor) + '/mês · até ' + E.mesBR(s.quitacao) +
        (s.taxa ? ' · ' + E.pct(s.taxa) + '% a.m.' + (s.taxaInformada ? '' : ' (calc.)') : '') + (E.bool(e.em_folha) ? ' · em folha' : '') +
        (e.conta_id && porId('contas', e.conta_id) ? ' · ' + esc(porId('contas', e.conta_id).apelido || porId('contas', e.conta_id).banco) : '');
      return linha(esc(e.credor || E.TIPOS_EMP[e.tipo]), sub, brl(s.saldo), 'data-a="editEmprestimo" data-id="' + esc(e.id) + '"');
    }).join('') + '</div>';
    if (quitados.length) html += '<details><summary class="lbl">Quitados (' + quitados.length + ')</summary><div class="lista">' + quitados.map(function (x) {
      return linha(esc(x.e.credor || E.TIPOS_EMP[x.e.tipo]), 'quitado em ' + E.mesBR(x.s.quitacao), brl(x.e.valor), 'data-a="editEmprestimo" data-id="' + esc(x.e.id) + '"');
    }).join('') + '</div></details>';
    return html + '</main>';
  }

  // ------------------------------------------------------------ MAIS
  function telaMais() {
    var c = cfg();
    var html = '<main class="tela">' + cabecalho('Mais');
    html += '<div class="lista">' + linha('Vida profissional', 'cadastro, rubricas, reajustes, holerite e carreira', '›', 'data-a="irVida" data-v="cadastro"') + linha('Tabelas fiscais', 'IRPF, redutor, RPPS e INSS com vigência', '›', 'data-a="ir" data-t="tabelas"') + '</div>';
    var ms = moedasEmUso(), cots = E.cotacoes(S.db);
    html += '<div class="cinza" style="display:flex;flex-direction:column;gap:10px" id="cotacoes"><span class="lbl">Cotações (R$ por moeda)</span>' +
      (ms.length ? '<div class="refs">' + ms.map(function (m) { var c = cots[m]; return '<label>' + m + (c && c.em ? ' · ' + E.dataBR(c.em).slice(0, 5) + (c.fonte === 'manual' ? ' (manual)' : '') : '') + '<input data-cot="' + m + '" value="' + esc(c ? fmtNum(c.valor) : '') + '" inputmode="decimal" placeholder="0,0000"></label>'; }).join('') + '</div>' : '<span style="font-size:13px;color:var(--suave)">Aparecem aqui quando houver saldo ou compra em moeda estrangeira.</span>') +
      (ms.length && S.meta.modo !== 'local' ? '<span style="font-size:12px;color:' + (S.meta.cotErro ? 'var(--neg)' : 'var(--suave)') + '" id="statusCotacoes">' + (S.meta.cotErro ? esc(S.meta.cotErro) : 'Atualiza sozinho a cada 6 horas' + (ms.some(function (m) { return cots[m] && cots[m].fonte && cots[m].fonte !== 'manual'; }) ? ' · fonte: ' + esc(ms.map(function (m) { return cots[m] && cots[m].fonte; }).filter(function (x, i, a) { return x && x !== 'manual' && a.indexOf(x) === i; }).join(', ')) : '')) + '</span>' : '') +
      '<div class="acoes">' + (ms.length && S.meta.modo !== 'local' ? '<button class="btn sec peq" data-a="atualizarCotacoes">Atualizar agora</button>' : '') + '</div></div>';
    html += '<div class="cinza" style="display:flex;flex-direction:column;gap:10px"><span class="lbl">Backup</span><div class="acoes"><button class="btn sec peq" data-a="exportar">Baixar backup</button>' +
      '<label class="enviar" style="border-style:solid">Importar arquivo<input type="file" id="importar" accept="application/json,.json" data-importar="1"></label></div></div>';
    // sincronização
    var syncTxt = S.meta.modo === 'local' ? 'Dados só neste aparelho' : (S.meta.ultimaSync ? 'Última: ' + new Date(S.meta.ultimaSync).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : 'Ainda não sincronizou');
    html += '<div class="cinza" style="display:flex;flex-direction:column;gap:10px"><span class="lbl">Sincronização</span><div style="font-size:14px">' + esc(syncTxt) +
      (S.meta.versaoApi ? ' · servidor ' + esc(S.meta.versaoApi) : '') + ' · app precisa ' + esc(S.API_MIN) + '</div><div class="acoes">';
    if (S.meta.modo === 'local') html += S.configurado() ? '<button class="btn peq" data-a="nuvem">Levar para a nuvem</button>' : '';
    else html += '<button class="btn sec peq" data-a="sync">' + ic('sync', 16) + ' Sincronizar agora</button>' + (S.auth.email() ? '<button class="btn sec peq" data-a="sair">' + ic('sair', 16) + ' Sair (' + esc(S.auth.email()) + ')</button>' : '');
    html += '</div></div>';
    return html + '</main>';
  }

  // ------------------------------------------------------------ TABELAS FISCAIS
  function telaTabelas() {
    var html = '<main class="tela"><div class="titulo"><button class="icone" data-a="ir" data-t="mais" aria-label="Voltar">' + ic('voltar', 20) + '</button><h1>Tabelas fiscais</h1></div>' + avisosTopo();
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
  var STATUS_FAT = { aberta: 'aberta', fechada: 'fechada', paga: 'paga', vencida: 'vencida' };
  var BADGE_FAT = { aberta: '', fechada: 'ambar', paga: 'verde', vencida: '' };
  function cartoesCredito() { return E.cartoesAtivos(S.db).filter(function (c) { return c.funcao !== 'debito'; }); }   // Leva 3.4: débito não tem fatura
  function validadeTxt(ym) { return /^\d{4}-\d{2}$/.test(String(ym || '')) ? ym.slice(5, 7) + '/' + ym.slice(2, 4) : ''; }
  function validadeMes(t) {
    var m = /^\s*(\d{1,2})\s*\/?\s*(\d{2}|\d{4})\s*$/.exec(String(t || '')); if (!m) return '';
    var mes = Number(m[1]), ano = m[2].length === 2 ? 2000 + Number(m[2]) : Number(m[2]);
    return mes >= 1 && mes <= 12 && ano >= 2000 && ano <= 2099 ? ano + '-' + ('0' + mes).slice(-2) : '';
  }
  function situacaoCartao(c, hj) {   // Leva 3.3: etiquetas de bloqueio e validade
    var cancel = E.valida && E.valida(c.cancelado_em) ? c.cancelado_em <= hj : !!c.cancelado_em && c.cancelado_em <= hj, t = '';
    if (cancel) return '';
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
  function corCartao(c) { return '<span class="cor-cartao" style="background:' + esc(c.cor || '#141414') + '"></span>'; }
  function avisoMilhas() {
    var m = S.meta.milhas;
    if (!m || m.ok || S.meta.modo === 'local') return m && m.ok ? '<div class="sync">' + 'Minhas Milhas: ' + m.enviados + ' cartão(ões) enviados ' + new Date(m.em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) + '</div>' : '';
    if (m.codigo === 'sem_milhas') return '<div class="sync">Integração com o Minhas Milhas ainda não configurada</div>';
    return '<button class="aviso vermelho" id="avisoMilhas" data-a="enviarMilhas"><span><b>Milhas não recebeu:</b> ' + esc(m.erro) + ' <u>Tentar de novo</u></span></button>';
  }
  function telaCartoes() {
    var hj = hoje(), cs = E.cartoesAtivos(S.db, E.mesDe(hj));
    setTimeout(autoCotacoes, 300);
    var aba = st.abaBancos || 'contas', nContas = vivos('contas').length;
    var html = '<main class="tela">' + cabecalho('Bancos');
    html += '<div class="chips abas" id="abasBancos">' + [['contas', 'Contas' + (nContas ? ' (' + nContas + ')' : '')], ['cartoes', 'Cartões' + (cs.length ? ' (' + cs.length + ')' : '')]].map(function (x) {
      return '<button class="chip ' + (aba === x[0] ? 'on' : '') + '" data-a="abaBancos" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>';
    if (aba === 'contas') return html + secaoContas(hj) + '</main>';
    var usado = 0, total = 0, abertas = 0;
    var blocos = cs.map(function (c) {
      var info = '<span class="meio"><b>' + esc(c.nome) + situacaoCartao(c, hj) + '</b><small>' + esc([c.banco, { debito: 'débito', multiplo: 'múltiplo' }[c.funcao] || '', c.final ? 'final ' + c.final : '', validadeTxt(c.validade_mes) ? 'val. ' + validadeTxt(c.validade_mes) : '', (c.bloqueado === true || c.bloqueado === 'true') ? 'aguardando desbloqueio' + (c.recebido_em ? ' desde ' + E.dataBR(c.recebido_em).slice(0, 5) : '') : ''].filter(Boolean).join(' · ')) + '</small></span>';
      if (c.funcao === 'debito') return '<button class="cc" data-a="editCartao" data-id="' + esc(c.id) + '"><span class="cab">' + corCartao(c) + info + '</span><span class="lim"><span>Cartão de débito: sai direto da conta, sem fatura</span></span></button>';   // Leva 3.4
      var l = E.limiteCartao(S.db, c.id, hj), f = E.fatura(S.db, c.id, l.aberta, hj);
      if (!l.semLimite) { usado += l.usado; total += l.total; } abertas += f.total;
      return '<button class="cc" data-a="verCartao" data-id="' + esc(c.id) + '"><span class="cab">' + corCartao(c) + info + '</span>' +
        '<span class="fat"><span class="lbl">Fatura ' + E.mesBR(f.mes) + ' · vence ' + E.dataBR(f.vencimento).slice(0, 5) + '</span><span class="v num">' + brl(f.total) + '</span></span>' +
        (l.semLimite ? '<span class="lim"><span>Sem limite pré-definido</span><span>parcelas futuras ' + brl(l.futuras) + '</span></span>' : l.total ? '<span class="barra"><i class="' + (l.disponivel < 0 ? 'estouro' : '') + '" style="width:' + l.pct + '%"></i></span><span class="lim"><span>Disponível <b class="num" style="color:var(--tinta);font-weight:500">' + brl(l.disponivel) + '</b> de ' + brl(l.total) + '</span><span>parcelas futuras ' + brl(l.futuras) + '</span></span>'
          : '<span class="lim"><span>Informe o limite para controlar o disponível</span></span>') + '</button>';
    });
    var cred = [], deb = [];
    cs.forEach(function (c, i) { (c.funcao === 'debito' ? deb : cred).push(blocos[i]); });
    if (cs.length) html += '<section class="total"><div><div class="k">Faturas abertas</div><div class="v num" id="totalAbertas">' + brl(abertas) + '</div></div>' +
      '<div class="mini"><div><small>Limite usado</small><b class="num">' + brl(usado) + '</b></div><div><small>Disponível</small><b class="num">' + brl(total - usado) + '</b></div></div></section>';
    html += avisoMilhas();
    if (!cs.length) html += '<div class="vazio">Nenhum cartão. Cadastre aqui ou traga os que já estão no Minhas Milhas.</div>';
    html += '<div id="listaCartoes" style="display:flex;flex-direction:column;gap:10px">' +
      (cred.length ? (deb.length ? '<div class="secao c-azul"><span class="lbl">Crédito</span></div>' : '') + cred.join('') : '') +
      (deb.length ? '<div class="secao"><span class="lbl">Débito</span></div>' + deb.join('') : '') + '</div>';
    html += '<div class="acoes"><button class="btn sec peq" data-a="novoCartao">+ Cartão</button>' + (cs.length ? '<button class="btn sec peq" data-a="novaCompra">+ Compra</button>' : '') +
      (S.meta.modo !== 'local' && S.configurado() ? '<button class="btn sec peq" data-a="trazerMilhas">Trazer do Minhas Milhas</button>' : '') + '</div>';
    return html + '</main>';
  }
  function secaoContas(hj) {
    var cs = vivos('contas').sort(function (a, b) { return String(a.apelido || a.banco).localeCompare(String(b.apelido || b.banco), 'pt-BR'); });
    var botao = '<div class="acoes"><button class="btn sec peq" data-a="novaConta">+ Conta</button></div>';
    if (!cs.length) return '<div class="vazio" style="padding:10px">Cadastre suas contas correntes e digitais (inclusive multimoeda, como a Wise).</div>' + botao;
    var tot = E.totalContas(S.db), multi = Object.keys(tot.porMoeda).some(function (m) { return m !== 'BRL'; });
    var limTot = 0, limDisp = 0; cs.forEach(function (c) { var s = E.situacaoConta(S.db, c, hj); if (s.limite) { limTot += s.limite; limDisp += s.disponivel; } });
    var html = '<div id="totalContas" style="display:flex;flex-direction:column;gap:8px"><section class="total"><div><div class="k">Total nas contas</div><div class="v num">' + (multi ? '≈ ' : '') + brl(tot.reais) + '</div></div>' +
      (limTot ? '<div class="mini"><div><small>Limite especial</small><b class="num">' + brl(limTot) + '</b></div><div><small>Disponível</small><b class="num">' + brl(limDisp) + '</b></div></div>' : '') + '</section>' +
      (tot.semCotacao.length ? '<button class="aviso" data-a="ir" data-t="mais" style="width:100%;text-align:left">Sem cotação: ' + tot.semCotacao.join(', ') + ' — informe em Mais › Cotações</button>' : '') + '</div>';
    var correntes = cs.filter(function (c) { return c.tipo !== 'virtual'; }), digitais = cs.filter(function (c) { return c.tipo === 'virtual'; });
    var item = function (c) {
      var s = E.situacaoConta(S.db, c, hj), mp = s.moedas[0].moeda, outras = s.moedas.slice(1);
      return '<button class="cc" data-a="editConta" data-id="' + esc(c.id) + '"><span class="cab">' + corCartao(c) + '<span class="meio"><b>' + esc(c.apelido || c.banco) + '</b><small>' +
        esc([c.apelido ? c.banco : '', c.tipo === 'virtual' ? 'conta digital' + (outras.length ? ' multimoeda' : '') : '', c.agencia ? 'ag. ' + c.agencia : '', c.numero ? 'c/c ' + c.numero : ''].filter(Boolean).join(' · ')) + '</small></span><span class="num" style="font-weight:500;' + (s.saldo < 0 ? 'color:var(--neg)' : '') + '">' + E.fmtMoeda(s.saldo, mp) + '</span></span>' +
        (outras.length || mp !== 'BRL' ? '<span class="moedas">' + s.moedas.filter(function (x) { return x.moeda !== 'BRL'; }).map(function (x) { var r = E.emReais(S.db, x.valor, x.moeda); return '<span class="etq azul">' + esc(E.fmtMoeda(x.valor, x.moeda)) + (r != null ? ' ≈ ' + brl(r) : ' · sem cotação') + '</span>'; }).join('') + '</span>' : '') +
        (s.cartoes.length ? '<span class="lim"><span>Cartão ligado: ' + s.cartoes.map(function (k) { return esc(k.nome) + (k.final ? ' ' + esc(k.final) : ''); }).join(', ') + '</span></span>' : '') +
        (s.limite ? '<span class="barra"><i class="' + (s.usado > s.limite ? 'estouro' : '') + '" style="width:' + s.pctUso + '%"></i></span><span class="lim"><span>Limite especial ' + brl(s.limite) + ' · disponível <b class="num" style="color:var(--tinta);font-weight:500">' + brl(s.disponivel) + '</b></span><span>' + (E.num(c.juros_am) ? E.pct(c.juros_am) + '% a.m.' : '') + '</span></span>' : '') +
        (s.custo ? '<span class="aviso vermelho" style="padding:8px 10px"><span>No vermelho: <b>' + brl(s.custo.total) + '</b> de juros + IOF até ' + E.dataBR(s.proximaCobranca) + (s.custo.diasSemJuros ? ' (' + s.custo.diasSemJuros + ' dias sem juros)' : '') + '</span></span>' : '') +
        (s.emprestimos.length ? '<span class="lim"><span>' + s.emprestimos.length + ' empréstimo(s) neste banco</span></span>' : '') + '</button>';
    };
    html += '<div style="display:flex;flex-direction:column;gap:10px" id="listaContas">' +
      (correntes.length ? (digitais.length ? '<div class="secao c-azul"><span class="lbl">Contas correntes</span></div>' : '') + correntes.map(item).join('') : '') +
      (digitais.length ? '<div class="secao"><span class="lbl">Digitais e multimoeda</span></div>' + digitais.map(item).join('') : '') + '</div>';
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
      (f.total > 0 && f.status !== 'aberta' ? '<button class="btn sec peq" data-a="pagarFatura" id="btnPagar">' + (f.status === 'paga' ? 'Desmarcar paga' : 'Marcar como paga') + '</button>' : '') + '</div>';
    html += '<div class="lista" id="itensFatura">' + (f.itens.length ? f.itens.map(function (i) {
      var sub = E.dataBR(i.data) + (i.compra && i.compra.moeda ? ' · ' + E.fmtMoeda(i.compra.valor_moeda, i.compra.moeda) : '') + (i.total > 1 ? ' · ' + i.n + '/' + i.total : '') + (i.tipo === 'emprestimo' ? ' · empréstimo' : '');
      return linha(esc(i.descricao || 'Compra'), sub, brl(i.valor), 'data-a="' + (i.tipo === 'compra' ? 'editCompra' : 'editEmprestimo') + '" data-id="' + esc(i.id) + '"');
    }).join('') : '<div class="vazio">Nada nesta fatura.</div>') + '</div>';
    return html + '</main>';
  }

  // ------------------------------------------------------------ FOLHAS (formulários)
  function folhaLancar() {
    return cabFolha('Lançar') + '<div class="opcoes">' +
      '<button class="opcao destaque" data-a="novaCompra">' + ic('compra', 22, '#fff') + '<span style="display:flex;flex-direction:column;gap:2px"><b>Compra no cartão</b><span>Cai na fatura certa, parcelado ou não</span></span></button>' +
      '<button class="opcao" data-a="novaReceita">' + ic('receita', 22, 'var(--pri)') + '<b>Receita</b><span>Honorários, avulsos</span></button>' +
      '<button class="opcao" data-a="novoEmprestimo">' + ic('dividas', 22, 'var(--pri)') + '<b>Empréstimo</b><span>Consignado, maquininha…</span></button>' +
      '<button class="opcao" data-a="novaConta">' + ic('banco', 22, 'var(--pri)') + '<b>Conta bancária</b><span>Saldo, limite e juros</span></button></div>';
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
    h += campo('Descrição', inTxt('descricao', 'Ex.: Mercado, Farmácia'));
    h += '<div class="chips" id="chipsCartao">' + cs.map(function (c) { return '<button type="button" class="chip ' + (f.cartao_id === c.id ? 'on' : '') + '" data-a="set" data-f="cartao_id" data-v="' + esc(c.id) + '">' + esc(c.nome) + (c.final ? ' ' + esc(c.final) : '') + '</button>'; }).join('') + '</div>';
    h += '<div class="lado">' + campo('Data da compra', inData('data')) + campo('Parcelas', '<span class="passo"><button type="button" data-a="parc" data-d="-1" aria-label="Menos">−</button><b id="nParcelas">' + (f.parcelas || 1) + '</b><button type="button" data-a="parc" data-d="1" aria-label="Mais">+</button></span>') + '</div>';
    h += '<div class="calc" id="prev">' + prevCompra() + '</div>';
    h += '<button class="btn lin" data-a="salvarCompra" id="btnSalvar">Salvar</button>' + botaoExcluir('compras');
    return h;
  }
  function regCompra() {
    var f = st.f, moeda = f.moeda || 'BRL', r = { id: f.id, data: f.data || '', descricao: String(f.descricao || '').trim(), parcelas: Math.max(1, Math.round(E.num(f.parcelas) || 1)), cartao_id: f.cartao_id || '', origem: f.origem || 'manual', obs: f.obs || '' };
    if (moeda === 'BRL') { r.valor = E.lerBRL(f.valor_txt); r.moeda = ''; r.valor_moeda = ''; r.cotacao = ''; r.iof_pct = ''; }
    else { r.moeda = moeda; r.valor_moeda = E.lerBRL(f.valor_moeda_txt); r.cotacao = E.num(numBR(f.cotacao_txt)); r.iof_pct = f.iof_txt === '' || f.iof_txt == null ? E.IOF_CARTAO_EXTERIOR : E.num(numBR(f.iof_txt)); r.valor = E.valorCompraEmReais(r.valor_moeda, r.cotacao, r.iof_pct); }
    return r;
  }
  function prevCompra() {
    var k = regCompra(), c = porId('cartoes', k.cartao_id);
    var conv = k.moeda ? (k.cotacao > 0 ? '<b class="num">' + esc(E.fmtMoeda(k.valor_moeda, k.moeda)) + '</b> × ' + String(k.cotacao).replace('.', ',') + ' + IOF ' + E.pct(k.iof_pct) + '% = <b class="num">' + brl(k.valor) + '</b><br>' : 'Informe a cotação do ' + k.moeda + '.<br>') : '';
    if (!c) return conv + 'Escolha o cartão.';
    if (!k.data) return conv + 'Informe a data.';
    var mes = E.faturaDaData(c, k.data), d = E.datasFatura(c, mes), ps = E.parcelas(k.valor, k.parcelas);
    var t = conv + 'Cai na fatura de <b>' + E.mesBR(mes) + '</b> (vence ' + E.dataBR(d.vencimento) + ')';
    if (k.parcelas > 1) t += ' · <b class="num">' + k.parcelas + '× de ' + brl(ps[ps.length - 1]) + '</b> até ' + E.mesBR(E.mesAdd(mes, k.parcelas - 1));
    if (k.valor > 0 && E.num(c.limite_total)) { var l = E.limiteCartao(S.db, c.id, hoje()), livre = l.disponivel + (k.id ? E.num((porId('compras', k.id) || {}).valor) : 0) - k.valor; t += '<br>Disponível depois: <b class="num">' + brl(livre) + '</b>'; }
    return t;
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
      if (!f.sem_limite) h += campo('Limite total', inDin('limite_txt'));
      h += '<div class="lado">' + campo('Dia do fechamento', inTxt('dia_fechamento', 'Ex.: 3', 'inputmode="numeric"')) + campo('Dia do vencimento', inTxt('dia_vencimento', 'Ex.: 10', 'inputmode="numeric"')) + '</div>';
    }
    var contasL = vivos('contas');
    if (contasL.length) h += campo('Conta ligada (opcional)', '<div class="chips" id="contaCartao"><button type="button" class="chip ' + (!f.conta_id ? 'on' : '') + '" data-a="set" data-f="conta_id" data-v="">Nenhuma</button>' +
      contasL.map(function (k) { return '<button type="button" class="chip ' + (f.conta_id === k.id ? 'on' : '') + '" data-a="set" data-f="conta_id" data-v="' + esc(k.id) + '">' + esc(k.apelido || k.banco) + '</button>'; }).join('') + '</div>');
    h += campo('Cor', '<div class="cores">' + CORES.map(function (c) { return '<button type="button" class="cor ' + ((f.cor || CORES[0]) === c ? 'on' : '') + '" style="background:' + c + '" data-a="set" data-f="cor" data-v="' + c + '" aria-label="Cor ' + c + '"></button>'; }).join('') + '</div>');
    h += campo('Validade', inTxt('_validade', 'MM/AA', 'inputmode="numeric" maxlength="5" autocomplete="cc-exp"'));
    h += sw('bloqueado', !!f.bloqueado, 'Cartão bloqueado (novo, aguardando desbloqueio)');
    if (f.bloqueado) h += campo('Recebido em (opcional)', inData('recebido_em'));
    h += campo('Cancelado em (opcional)', inData('cancelado_em'));
    h += '<span style="font-size:12px;color:var(--suave);line-height:1.45">Bloqueio e validade ficam iguais no Minhas Milhas.</span>';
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
      st.f[d.f] = (d.f === 'negativo' || d.f === 'sem_limite') ? d.v === 'sim' : d.v;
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
    verCartao: function (d) { st.abaBancos = 'cartoes'; st.param = d.id; st.fatMes = d.m || ''; ir('cartao'); },
    fatMes: function (d) { st.fatMes = E.mesAdd(st.fatMes, Number(d.d)); render(); },
    fatAberta: function () { st.fatMes = ''; render(); },
    novoCartao: function () { st.abaBancos = 'cartoes'; abrirFolha('cartao', { cor: CORES[0] }); },
    editCartao: function (d) { st.abaBancos = 'cartoes'; var c = porId('cartoes', d.id); if (c) abrirFolha('cartao', Object.assign({}, c, { _validade: validadeTxt(c.validade_mes), sem_limite: c.sem_limite === true || c.sem_limite === 'true', bloqueado: c.bloqueado === true || c.bloqueado === 'true', limite_txt: E.num(c.limite_total) ? brl(c.limite_total) : '', dia_fechamento: c.dia_fechamento === '' ? '' : String(c.dia_fechamento), dia_vencimento: c.dia_vencimento === '' ? '' : String(c.dia_vencimento) })); },
    salvarCartao: function () {
      var f = st.f, df = Math.round(E.num(f.dia_fechamento)), dv = Math.round(E.num(f.dia_vencimento));
      var atual = f.id ? porId('cartoes', f.id) : null;
      var r = Object.assign({}, atual || {}, { id: f.id || S.novoId('ca'), nome: String(f.nome || '').trim(), banco: String(f.banco || '').trim(), final: String(f.final || '').replace(/\D/g, '').slice(0, 4),
        sem_limite: !!f.sem_limite && f.funcao !== 'debito', limite_total: f.sem_limite ? 0 : E.lerBRL(f.limite_txt), dia_fechamento: df, dia_vencimento: dv, cor: f.cor || CORES[0], cancelado_em: f.cancelado_em || '', membro_id: (atual && atual.membro_id) || '', conta_id: f.conta_id || '' });
      delete r.limite_txt; delete r._validade;
      // Leva 3.3: bloqueio e validade (vão para o Minhas Milhas; status_em diz quem mudou por último)
      var vm = validadeMes(f._validade);
      if (String(f._validade || '').trim() && !vm) { toast('Validade inválida: use MM/AA (ex.: 08/31)'); return; }
      r.bloqueado = !!f.bloqueado; r.recebido_em = r.bloqueado ? (f.recebido_em || '') : ''; r.validade_mes = vm;
      r.funcao = /^(credito|debito|multiplo)$/.test(String(f.funcao || '')) ? f.funcao : (atual ? '' : 'credito');
      var so_debito = r.funcao === 'debito';
      if (so_debito) { r.limite_total = ''; r.dia_fechamento = ''; r.dia_vencimento = ''; }
      if (!atual ? (r.bloqueado || vm || r.funcao) : (!!(atual.bloqueado === true || atual.bloqueado === 'true') !== r.bloqueado || String(atual.recebido_em || '') !== r.recebido_em || String(atual.validade_mes || '') !== vm || String(atual.funcao || '') !== r.funcao)) r.status_em = new Date().toISOString();
      else if (!atual) r.status_em = '';
      salvarOuAvisar('cartoes', r, [[!r.nome, 'Informe o nome'], [!so_debito && !(df >= 1 && df <= 31), 'Dia do fechamento de 1 a 31'], [!so_debito && !(dv >= 1 && dv <= 31), 'Dia do vencimento de 1 a 31']], 'Cartão salvo');
    },
    novaCompra: function (d) {
      var cs = cartoesCredito();
      if (!cs.length) { st.folha = null; toast('Cadastre um cartão primeiro'); ir('cartoes'); return; }
      var ultimo = st.ultimoCartao && porId('cartoes', st.ultimoCartao) ? st.ultimoCartao : cs[0].id;
      abrirFolha('compra', { data: hoje(), parcelas: 1, cartao_id: (d && d.c) || (st.tela === 'cartao' ? st.param : ultimo) });
    },
    editCompra: function (d) { var k = porId('compras', d.id); if (k) abrirFolha('compra', Object.assign({}, k, { valor_txt: brl(k.valor), parcelas: E.num(k.parcelas) || 1, moeda: E.moedaOk(k.moeda) ? k.moeda : 'BRL',
      valor_moeda_txt: E.num(k.valor_moeda) ? brl(k.valor_moeda) : '', cotacao_txt: fmtNum(k.cotacao), iof_txt: k.iof_pct === '' || k.iof_pct == null ? '' : fmtNum(k.iof_pct) })); },
    moedaCompra: function (d) { st.f.moeda = d.v; if (d.v !== 'BRL') { var c = E.cotacao(S.db, d.v); if (c && !st.f.cotacao_txt) st.f.cotacao_txt = fmtNum(c); if (st.f.iof_txt == null || st.f.iof_txt === '') st.f.iof_txt = fmtNum(E.IOF_CARTAO_EXTERIOR); } render(); },
    parc: function (d) { st.f.parcelas = Math.min(48, Math.max(1, (E.num(st.f.parcelas) || 1) + Number(d.d))); var b = document.getElementById('nParcelas'); if (b) b.textContent = st.f.parcelas; atualizarPrevia(); },
    salvarCompra: function () {
      var k = regCompra();
      if (salvarOuAvisar('compras', k, [[k.moeda && !(k.cotacao > 0), 'Informe a cotação'], [!(k.valor > 0), 'Informe o valor'], [!k.cartao_id, 'Escolha o cartão'], [!E.valida(k.data), 'Informe a data'], [!k.descricao, 'Informe a descrição']], 'Compra salva')) st.ultimoCartao = k.cartao_id;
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
    if (el.dataset.sinal) {   // saldo da conta: "-" deixa negativo; tirar o "-" volta a positivo
      var neg = /[-−]/.test(el.value), mudou = !!st.f.negativo !== neg;
      st.f.negativo = neg; st.f.saldo_txt = E.mascara(el.value); el.value = (neg ? '-' : '') + st.f.saldo_txt;   // mantém o "-" mesmo antes dos números
      el.classList.toggle('negativo', neg);
      if (mudou) { var bs = raiz.querySelectorAll('[data-f="negativo"]'); for (var i = 0; i < bs.length; i++) bs[i].classList.toggle('on', (bs[i].dataset.v === 'sim') === neg); }
      atualizarPrevia(); return;
    }
    if (el.dataset.din) { var pos = el.value.length - el.selectionStart; el.value = E.mascara(el.value); try { var p = Math.max(0, el.value.length - pos); el.setSelectionRange(p, p); } catch (x) {} }
    if (el.dataset.f === '_validade') { var dg = el.value.replace(/\D/g, '').slice(0, 4), v = dg.length > 2 ? dg.slice(0, 2) + '/' + dg.slice(2) : dg; if (el.value !== v) el.value = v; }   // MM/AA
    if (el.dataset.f) { st.f[el.dataset.f] = el.value; atualizarPrevia(); }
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
    if (el.dataset.fx) { var k = el.dataset.fx.split(':'); var v = numBR(el.value); st.f.faixas[+k[0]][k[1]] = v === '' ? (k[1] === 'ate' ? '' : 0) : v; }
  });
  function lerArquivo(arq) { return new Promise(function (ok, erro) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = erro; r.readAsDataURL(arq); }); }
  raiz.addEventListener('change', function (e) {
    var el = e.target;
    if (el.dataset.outramoeda && el.value) { A.moedaCompra({ v: el.value }); return; }
    if (el.id === 'f_moeda') { st.f.moeda = el.value; render(); return; }
    if (el.dataset.up && el.files && el.files[0]) {
      var arq = el.files[0];
      if (arq.size > 10 * 1024 * 1024) { toast('Arquivo maior que 10 MB'); return; }
      st.enviando = true; render();
      lerArquivo(arq).then(function (url) { return S.upload(el.dataset.up, arq.name, arq.type, url.split(',')[1]); })
        .then(function (anexo) { st.f.anexos = (st.f.anexos || []).concat([anexo]); toast('Anexado — salve a rubrica'); })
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

  // ------------------------------------------------------------ desenho
  function nav() {
    var grupo = { tabelas: 'mais', cartao: 'cartoes', salario: 'vida' }, atual = grupo[st.tela] || st.tela;
    var b = function (t, n, rot, cls) { return '<button data-a="ir" data-t="' + t + '" class="' + (atual === t ? 'on' : '') + (cls ? ' ' + cls : '') + '">' + ic(n, 21) + '<span>' + rot + '</span></button>'; };
    return '<nav class="nav" aria-label="Navegação">' + b('mes', 'mes', 'Mês') + b('cartoes', 'banco', 'Bancos') +
      '<button class="mais" data-a="lancar" aria-label="Lançar">' + ic('lancar', 22, '#fff', 2) + '</button>' + b('dividas', 'dividas', 'Dívidas') + b('vida', 'salario', 'Vida profissional', 'so-desk') + b('mais', 'config', 'Mais') + '</nav>';
  }
  var TELAS = { mes: telaMes, vida: telaVida, salario: telaVida, dividas: telaDividas, mais: telaMais, tabelas: telaTabelas, cartoes: telaCartoes, cartao: telaCartao };
  var FOLHAS = { lancar: folhaLancar, rubrica: folhaRubrica, aumento: folhaAumento, receita: folhaReceita, emprestimo: folhaEmprestimo, tabela: folhaTabela, compra: folhaCompra, cartao: folhaCartao, funcional: folhaFuncional, conta: folhaConta };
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
  S.on(function () { if (!campoEmFoco()) render(); });
  S.iniciar().then(function () {
    try { history.replaceState({ tela: 'mes' }, ''); } catch (e) {}
    render();
    return S.auth.iniciar();
  }).then(function () {
    render();
    if (S.meta.modo !== 'local' && S.configurado()) { if (S.auth.token()) S.sync().then(function () { setTimeout(autoCotacoes, 500); }); else S.auth.pedir(); }
  });
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(function () {});
})();
