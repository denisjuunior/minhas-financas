/* Minhas Finanças — Leva 4: leitura de faturas de cartão em PDF.
   Recebe o texto do PDF com as posições (vindo do pdf.js, no celular ou no teste) e devolve os lançamentos.
   Um leitor por banco: Bradesco, Caixa, Santander, Banco do Brasil, Itaú e Mercado Pago.
   Nada sai do aparelho: o PDF é lido no próprio navegador. */
(function (raiz, fab) {
  if (typeof module === 'object' && module.exports) module.exports = fab();
  else raiz.MFImportar = fab();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var RE_DIN = /^(-\s*)?(R\$\s*)?(-\s*)?(\d{1,3}(?:\.\d{3})*,\d{2})\s*([DC])?\s*(-)?$/;
  function din(s) {
    var m = RE_DIN.exec(String(s).trim()); if (!m) return null;
    var v = Number(m[4].replace(/\./g, '').replace(',', '.'));
    return { v: v, neg: !!(m[1] || m[3] || m[6] || m[5] === 'C'), cd: m[5] || '' };
  }
  function r2(n) { return Math.round(n * 100) / 100; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }

  /** Junta os pedaços de texto em linhas (mesma altura) e os pedaços colados em palavras. */
  function linhas(paginas) {
    var out = [];
    paginas.forEach(function (pg, ip) {
      var rows = [];
      pg.itens.forEach(function (it) {
        if (!String(it.s).trim()) return;
        var r = null;
        for (var i = 0; i < rows.length; i++) if (Math.abs(rows[i].y - it.y) < 2.5) { r = rows[i]; break; }
        if (!r) rows.push(r = { y: it.y, its: [] });
        r.its.push({ x: it.x, w: it.w || 0, s: String(it.s) });
      });
      rows.sort(function (a, b) { return a.y - b.y; });
      rows.forEach(function (r) {
        r.its.sort(function (a, b) { return a.x - b.x; });
        var j = [];
        r.its.forEach(function (it) {
          var u = j[j.length - 1];
          if (u && it.x - (u.x + u.w) < 1.2 && u.w > 0) { u.s += it.s; u.w = it.x + it.w - u.x; }
          else j.push({ x: it.x, w: it.w, s: it.s.replace(/\s+$/, '') });
        });
        j.forEach(function (it) { it.s = it.s.replace(/\s+/g, ' ').trim(); });
        out.push({ pagina: ip + 1, y: r.y, its: j.filter(function (it) { return it.s; }), texto: j.map(function (it) { return it.s; }).join(' ').replace(/\s+/g, ' ').trim() });
      });
    });
    return out;
  }

  /* ---------- cabeçalho: vencimento e total ---------- */
  function dataISO(s) { var m = /(\d{2})\/(\d{2})\/(\d{4})/.exec(s); return m ? m[3] + '-' + m[2] + '-' + m[1] : ''; }
  function depoisDe(ls, re, pega, max) {
    for (var i = 0; i < ls.length; i++) {
      if (!re.test(ls[i].texto)) continue;
      for (var k = 0; k <= (max || 3) && i + k < ls.length; k++) { var v = pega(k ? ls[i + k].texto : ls[i].texto.replace(re, ' ')); if (v) return v; }
    }
    return '';
  }
  function valorTexto(t) { var m = /R?\$?\s*(\d{1,3}(?:\.\d{3})*,\d{2})/.exec(t); return m ? Number(m[1].replace(/\./g, '').replace(',', '.')) : null; }

  /* ---------- leitores ---------- */
  var BANCOS = [
    { id: 'porto', nome: 'Porto Seguro', acha: /PORTOSEG|PORTO SEGURO/i, col: [285, 600], dataX: [285, 300], descX: [320, 480], moedaX: [515, 600],
      cartao: /NR\.(\d{4})/, total: /Total desta fatura:/i },
    { id: 'bradesco', nome: 'Bradesco', acha: /Bradesco/i, col: [0, 355], dataX: [40, 50], descX: [60, 200], cidadeX: [200, 300], moedaX: [300, 355],
      cartao: /Cart[aã]o\s+\d{4}\s+[X ]+\s*(\d{4,5})\s*$/, fim: /^Total da fatura em real/i, total: /Total da fatura em real/i,
      encargo: /^(Encargos sobre parcelado|IOF di[aá]rio sobre parcelado|IOF adicional sobre parcelado)/i, continua: true },
    { id: 'caixa', nome: 'Caixa', acha: /Cart[oõ]es Caixa|CAIXA ECON/i, col: [300, 600], dataX: [300, 320], descX: [325, 425], cidadeX: [425, 520], moedaX: [520, 600],
      cartao: /\(Cart[aã]o (\d{4})\)\s*$/, total: /VALOR TOTAL DESTA FATURA/i, anuidade: /^ANUIDADE/ },
    { id: 'santander', nome: 'Santander', acha: /Santander/i, col: [30, 300], dataX: [30, 40], descX: [30, 160], moedaX: [190, 235], parcX: [160, 190],
      cartao: /-\s*\d{4}\s+X{4}\s+X{4}\s+(\d{4})\s*$/, cartaoLinha: true, total: /Pagamento Total/i,
      resumo: /\(\+\)\s*(IOF|Juros[^\d]*?|Multa[^\d]*?|Encargos[^\d]*?|Tarifa[^\d]*?)\s+(\d{1,3}(?:\.\d{3})*,\d{2})/i,
      saldoAnt: /Saldo Anterior\s+(\d{1,3}(?:\.\d{3})*,\d{2})/, pagos: /\(-\)\s*Total de pagamentos\s+(\d{1,3}(?:\.\d{3})*,\d{2})/ },
    { id: 'bb', nome: 'Banco do Brasil', acha: /OUROCARD|bb\.com\.br/i, col: [0, 600], dataX: [40, 55], descX: [75, 440], cidadeX: [440, 480], moedaX: [490, 600],
      cartao: /\(Cart[aã]o (\d{4})\)\s*$/, fim: /^Total da Fatura/i, total: /^Total da Fatura/i },
    { id: 'itau', nome: 'Itaú', acha: /ITAU UNIBANCO|Itaú/i, col: [120, 345], dataX: [125, 140], descX: [150, 300], moedaX: [300, 345],
      cartao: /final\s+(\d{4})/i, fim: /^Compras parceladas - pr[oó]ximas faturas/i, total: /Total desta fatura/i },
    { id: 'mercadopago', nome: 'Mercado Pago', acha: /Mercado Pago/i, col: [0, 600], dataX: [38, 50], descX: [90, 480], moedaX: [490, 600],
      cartao: /Cart[aã]o \w+ \[\**(\d{4})\]/, total: /^Total\s+R\$/ }
  ];
  var IGNORA = /^(PAG(AMENTO)?\.?\s*(DE\s+)?(BOLETO|FATURA|PIX|EFETUADO)|PGTO\.?|OBRIGADO PELO PAGAMENTO|TOTAL DA FATURA ANTERIOR|SALDO FATURA ANTERIOR|Pagamento da fatura|PAGAMENTO DE FATURA|PAGAMENTO PIX|Total\b)/i;

  function parcelaDe(desc) {
    var p = [/\s*Parcela\s+(\d{1,2})\s+de\s+(\d{1,2})\b.*$/i, /\s*PARC\s+(\d{1,2})\/(\d{1,2})\b.*$/i, /\s+(\d{2})\s+DE\s+(\d{2})\b.*$/i, /\s*(\d{2})\/\s?(\d{2})$/];
    for (var i = 0; i < p.length; i++) {
      var m = p[i].exec(desc);
      if (m) { var n = Number(m[1]), d = Number(m[2]); if (n >= 1 && d >= 1 && n <= d && d <= 48) return { desc: desc.slice(0, m.index).trim(), n: n, de: d }; }
    }
    return { desc: desc.trim(), n: 1, de: 1 };
  }
  function dentro(x, f) { return f && x >= f[0] && x < f[1]; }

  /** Ano da compra: a data mais recente que não passa do fechamento (vencimento − 5 dias). */
  function anoDe(ddmm, venc, n) {
    var d = Number(ddmm.slice(0, 2)), m = Number(ddmm.slice(3, 5)), lim = new Date(venc + 'T12:00:00');
    lim.setDate(lim.getDate() + 2); lim.setMonth(lim.getMonth() - Math.max(0, (n || 1) - 1));   // parcela 12/12 → compra de quase um ano antes
    var ano = lim.getFullYear(), t = new Date(ano + '-' + pad(m) + '-' + pad(d) + 'T12:00:00');
    if (t > lim) ano--;
    return ano + '-' + pad(m) + '-' + pad(d);
  }

  function ler(paginas) {
    var ls = linhas(paginas), tudo = ls.map(function (l) { return l.texto; }).join('\n');
    var b = null;
    for (var i = 0; i < BANCOS.length; i++) if (BANCOS[i].acha.test(tudo)) { b = BANCOS[i]; break; }
    if (!b) return { erro: 'Não reconheci o banco desta fatura. Hoje leio Bradesco, Caixa, Santander, Banco do Brasil, Itaú, Mercado Pago e Porto Seguro.' };
    var venc = dataISO(depoisDe(ls, /Vencimento|VENCIMENTO|Vence em/, function (t) { return /\d{2}\/\d{2}\/\d{4}/.test(t) ? t : ''; }, 3));
    var total = null;
    for (i = 0; i < ls.length && total == null; i++) if (b.total.test(ls[i].texto)) {
      for (var k = 0; k <= 2 && total == null && i + k < ls.length; k++) total = valorTexto(k ? ls[i + k].texto : ls[i].texto.replace(b.total, ''));
    }
    var itens = [], pagamentos = [], final = '', finais = [], ult = null, uc = null, parou = false, saldoAnt = 0, pagos = 0;
    function novo(o) { o.final = o.final || final; itens.push(o); ult = o; if (o.tipo === 'compra') uc = o; return o; }
    ls.forEach(function (l) {
      if (parou) return;
      var its = l.its.filter(function (it) { return dentro(it.x, b.col); }), tx = its.map(function (it) { return it.s; }).join(' ');
      if (b.resumo) {
        var mi = b.resumo.exec(l.texto); if (mi && din(mi[2]).v) novo({ ddmm: '', descricao: mi[1].trim().replace(/^Juros de Cr[eé]dito Rotativo$/i, 'Juros do rotativo'), valor: din(mi[2]).v, tipo: 'encargo', n: 1, de: 1 });
        var ms = b.saldoAnt.exec(l.texto); if (ms) saldoAnt = din(ms[1]).v;
        var mp = b.pagos.exec(l.texto); if (mp) pagos = din(mp[1]).v;
      }
      if (!its.length && !(b.cartaoLinha && b.cartao.test(l.texto))) return;
      var mc = b.cartao.exec(b.cartaoLinha ? l.texto : tx); if (mc) { final = mc[1].slice(-4); if (finais.indexOf(final) < 0) finais.push(final); ult = uc = null; return; }
      if (b.fim && b.fim.test(tx)) { parou = true; return; }
      var p0 = its[0], md = /^(\d{2}\/\d{2})(?:\/\d{1,4})?(?:\s+(.*))?$/.exec(p0.s);
      if (md && dentro(p0.x, b.dataX)) {
        var desc = [], moe = null, credito = false, moeda = '', vm = null;
        if (md[2]) desc.push(md[2]);
        for (var j = 1; j < its.length; j++) {
          var it = its[j], d = din(it.s);
          if (it.s === '-' && moe) { credito = true; continue; }
          if (/^[A-Z]{3}$/.test(it.s) && /^(USD|EUR|GBP|ARS|CLP|UYU|CAD|AUD|CHF|JPY|CNY|MXN)$/.test(it.s)) { moeda = it.s; continue; }
          if (moeda && vm == null) { var mm = /^(\d{1,3}(?:\.\d{3})*,\d{2})/.exec(it.s); if (mm) { vm = din(mm[1]).v; continue; } }
          if (d && dentro(it.x, b.moedaX)) { moe = d; continue; }
          if (d) continue;   // dólar/cotação no meio da linha
          if (dentro(it.x, b.cidadeX) && !dentro(it.x, b.descX)) continue;
          if (/^\d,\d{4}$/.test(it.s)) continue;
          desc.push(it.s);
        }
        if (!moe) return;
        var txt = desc.join(' ').replace(/\s+/g, ' ').trim();
        if (IGNORA.test(txt)) {   // pagamento da fatura anterior: não é lançamento, mas serve para marcar a anterior como paga
          if (/PAG|PGTO|OBRIGADO/i.test(txt) && !/ANTERIOR/i.test(txt) && moe.v) pagamentos.push({ ddmm: md[1], valor: moe.v });
          ult = null; return;
        }
        txt = txt.replace(/^\d\s+(?=[A-Z])/, '');
        var pc = parcelaDe(txt), v = moe.v;
        credito = credito || moe.neg || /^(Reembolso|Estorno|REVERSAO|REVERSÃO|Devolu|CASHBACK|AJUSTE CRED)/i.test(pc.desc);
        if (!v) return;
        novo({ ddmm: md[1], descricao: pc.desc, valor: credito ? -v : v, n: pc.n, de: pc.de, tipo: credito ? 'credito' : 'compra', moeda: moeda, valor_moeda: vm });
        return;
      }
      if (b.encargo && b.encargo.test(tx)) {
        var ve = null; its.forEach(function (it) { var d = din(it.s); if (d && dentro(it.x, b.moedaX)) ve = d.v; });
        if (ve) novo({ ddmm: uc ? uc.ddmm : '', descricao: tx.replace(/\s+\d{2}\/\d{2}.*$/, '').replace(/\s+[\d.,]+$/, '').replace(/ sobre parcelado/i, '') + (uc ? ' · ' + uc.descricao : ''), valor: ve, tipo: 'encargo', n: 1, de: 1, ref: uc, final: uc ? uc.final : '' });
        return;
      }
      if (b.anuidade && b.anuidade.test(tx)) {
        var va = null; its.forEach(function (it) { var d = din(it.s); if (d && dentro(it.x, b.moedaX)) va = d; });
        if (va && va.v) { var pa = /(\d{2})\/\s*(\d{2})/.exec(tx); novo({ ddmm: '', descricao: tx.replace(/\s*\d{2}\/.*$/, '').trim(), valor: va.neg ? -va.v : va.v, tipo: 'anuidade', n: pa ? Number(pa[1]) : 1, de: pa ? Number(pa[2]) : 1 }); }
        return;
      }
      if (b.continua && ult && ult.tipo === 'compra' && its.length && dentro(its[0].x, [60, 75]) && !din(its[0].s) && !/^\d{2}\/\d{2}$/.test(its[0].s)) {
        var pc2 = parcelaDe(ult.descricao + ' ' + its[0].s);
        ult.descricao = pc2.desc; if (pc2.de > 1) { ult.n = pc2.n; ult.de = pc2.de; }
      }
      // Mercado Pago: linha "BRL 0 = USD 1 = R$ 0  BRL 39.99" logo abaixo da compra em dólar
      if (b.id === 'mercadopago' && ult && /USD/.test(l.texto)) { var mu = /(\d+\.\d{2})\s*$/.exec(l.texto); if (mu) { ult.moeda = 'USD'; ult.valor_moeda = Number(mu[1]); } }
    });
    // fatura anterior paga só em parte: o que ficou entra nesta (Santander mostra no resumo)
    if (r2(saldoAnt - pagos) > 0.009) itens.unshift({ ddmm: '', descricao: 'Saldo não pago da fatura anterior', valor: r2(saldoAnt - pagos), tipo: 'saldo', n: 1, de: 1, final: finais[0] || '' });
    // datas, cotação e soma
    itens.forEach(function (it) {
      if (!it.final) it.final = finais[0] || '';
      it.descricao = String(it.descricao || '').replace(/\s+/g, ' ').trim().toLocaleUpperCase('pt-BR');   // tudo em caixa alta, igual em todos os bancos
      it.data = it.ddmm ? anoDe(it.ddmm, venc, it.n) : venc;
      if (it.moeda && it.valor_moeda) it.cotacao = r2(Math.abs(it.valor) / it.valor_moeda * 10000) / 10000;
      delete it.ddmm;
    });
    itens.forEach(function (it) { if (it.ref) { it.data = it.ref.data; it.ref = true; } });
    pagamentos.forEach(function (p) { p.data = anoDe(p.ddmm, venc, 1); delete p.ddmm; });
    var soma = r2(itens.reduce(function (s, it) { return s + it.valor; }, 0));
    return { banco: b.id, bancoNome: b.nome, vencimento: venc, mes: venc.slice(0, 7), total: total, soma: soma,
      confere: total != null && Math.abs(soma - total) < 0.015, diferenca: total == null ? null : r2(total - soma), finais: finais, itens: itens,
      pagamentos: pagamentos, pagoAnterior: r2(pagamentos.reduce(function (s, p) { return s + p.valor; }, 0)) };
  }


  /* ---------------- Leva 5: extratos de conta corrente ---------------- */
  var RE_RS = /-?R\$\s?\d{1,3}(?:\.\d{3})*,\d{2}/g;
  function rs(s) { var neg = /^-/.test(s), v = Number(String(s).replace(/[^\d,]/g, '').replace(',', '.')); return neg ? -v : v; }
  function dmy(s) { var m = /(\d{2})\/(\d{2})\/(\d{4})/.exec(s); return m ? m[3] + '-' + m[2] + '-' + m[1] : ''; }
  /** Santander, extrato do app: título acima da linha da data, detalhe abaixo; valores "R$ 1,00" / "-R$ 1,00". */
  function extratoSantanderApp(ls) {
    var tudo = ls.map(function (l) { return l.texto; }).join('\n');
    var per = /Per.{0,3}odo:\s*(\d{2}\/\d{2}\/\d{4})\s*a\s*(\d{2}\/\d{2}\/\d{4})/.exec(tudo), conta = /Conta:\s*([\d.\-]+)/.exec(tudo), ag = /Ag.{0,4}ncia:\s*(\d+)/.exec(tudo);
    var saldoIni = null, saldoFim = null;
    ls.forEach(function (l, i) { if (/Saldo inicial/i.test(l.texto) && ls[i + 1]) { var v = ls[i + 1].texto.match(RE_RS); if (v && v.length >= 4) { saldoIni = rs(v[0]); saldoFim = rs(v[3]); } } });
    var itens = [];
    ls.forEach(function (l, i) {
      var p0 = l.its[0]; if (!p0 || !/^\d{2}\/\d{2}\/\d{4}$/.test(p0.s) || p0.x > 60) return;
      var vals = l.its.filter(function (it) { return /R\$/.test(it.s) && RE_RS.test(it.s.replace(/\s+/g, ' ')); }); RE_RS.lastIndex = 0;
      var mv = l.its.filter(function (it) { return it.x > 380 && it.x < 470 && /R\$/.test(it.s); })[0], sd = l.its.filter(function (it) { return it.x >= 470 && /R\$/.test(it.s); })[0];
      if (!mv) return;
      var inline = l.its.filter(function (it) { return it.x > 100 && it.x < 380; }).map(function (it) { return it.s; }).join(' ');
      var titulo = '', detalhe = [];
      for (var j = i - 1; j >= 0 && ls[j].pagina === l.pagina && l.y - ls[j].y <= 14; j--) { if (ls[j].its[0] && ls[j].its[0].x > 100) titulo = ls[j].texto; }
      for (var k = i + 1, ult = l.y; k < ls.length && ls[k].pagina === l.pagina && ls[k].y - ult <= 12 && ls[k].its[0] && ls[k].its[0].x > 100 && !ls.slice(k + 1, k + 2).some(function (n) { return n.pagina === l.pagina && n.its[0] && /^\d{2}\/\d{2}\/\d{4}$/.test(n.its[0].s) && n.y - ls[k].y <= 12; }); k++) { detalhe.push(ls[k].texto); ult = ls[k].y; }
      itens.push({ data: dmy(p0.s), descricao: (titulo || inline || 'Movimento').trim(), detalhe: detalhe.join(' · ').trim(), valor: rs(mv.s.replace(/\s+/g, ' ')), saldo: sd ? rs(sd.s.replace(/\s+/g, ' ')) : null });
    });
    itens.reverse();   // o app lista do mais novo para o mais antigo
    return { banco: 'santander', bancoNome: 'Santander', modelo: 'app', agencia: ag ? ag[1] : '', conta: conta ? conta[1] : '', de: per ? dmy(per[1]) : '', ate: per ? dmy(per[2]) : '', saldoInicial: saldoIni, saldoFinal: saldoFim, itens: itens };
  }
  /** Santander, extrato consolidado (mensal): data só na primeira linha do dia; valor com "-" no fim; detalhe na linha de baixo. */
  function extratoSantanderConsolidado(ls) {
    var tudo = ls.map(function (l) { return l.texto; }).join('\n');
    var mesAno = /(janeiro|fevereiro|mar.o|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\/(\d{4})/i.exec(tudo);
    var MESES = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
    var ano = mesAno ? Number(mesAno[2]) : new Date().getFullYear(), mesN = mesAno ? MESES.indexOf(mesAno[1].toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')) + 1 : 0;
    var conta = /Conta Corrente\s*\n?\s*(\d{4})\s+([\d.\-]+)/.exec(tudo);
    var din2 = function (s) { var m = /^(\d{1,3}(?:\.\d{3})*,\d{2})(-)?$/.exec(String(s).trim()); return m ? (m[2] ? -1 : 1) * Number(m[1].replace(/\./g, '').replace(',', '.')) : null; };
    var dataDe = function (ddmm) { var d = Number(ddmm.slice(0, 2)), m = Number(ddmm.slice(3, 5)), a = ano - (mesN && m > mesN ? 1 : 0); return a + '-' + ('0' + m).slice(-2) + '-' + ('0' + d).slice(-2); };
    var dentro = false, acabou = false, dia = '', itens = [], ult = null, saldoIni = null, saldoFim = null, de = '', ate = '';
    ls.forEach(function (l) {
      if (acabou) return;
      var t = l.texto;
      if (/^Movimenta..o$/i.test(t.trim()) && !dentro) { dentro = true; return; }
      if (!dentro) return;
      var ms = /SALDO EM (\d{2}\/\d{2})\s+([\d.,]+-?)/.exec(t);
      if (ms) { if (saldoIni == null) { saldoIni = din2(ms[2]); de = dataDe(ms[1]); } else { saldoFim = din2(ms[2]); ate = dataDe(ms[1]); acabou = true; } return; }
      var its = l.its, p0 = its[0]; if (!p0) return;
      var temData = /^\d{2}\/\d{2}$/.test(p0.s) && p0.x < 50;
      var desc = its.filter(function (it) { return it.x >= 60 && it.x < 290; }).map(function (it) { return it.s; }).join(' ').trim();
      var mov = its.filter(function (it) { return it.x >= 400 && it.x < 480 && din2(it.s) != null; })[0], sd = its.filter(function (it) { return it.x >= 490 && din2(it.s) != null; })[0];
      if (temData) dia = p0.s;
      if (mov && desc) { ult = { data: dataDe(dia), descricao: desc, detalhe: '', valor: din2(mov.s), saldo: sd ? din2(sd.s) : null }; itens.push(ult); return; }
      if (!mov && desc && ult && !temData && /^Data\b/.test(t) === false) ult.detalhe = (ult.detalhe ? ult.detalhe + ' · ' : '') + desc;
    });
    return { banco: 'santander', bancoNome: 'Santander', modelo: 'consolidado', agencia: conta ? conta[1] : '', conta: conta ? conta[2] : '', de: de, ate: ate, saldoInicial: saldoIni, saldoFinal: saldoFim, itens: itens };
  }
  /** Linhas de descrição soltas (sem valor) presas ao lançamento mais próximo da mesma página: acima = título, abaixo = detalhe. */
  function ancorar(ls, ehAncora, ehTexto, dist) {
    var anc = [];
    ls.forEach(function (l, i) { if (ehAncora(l)) anc.push({ i: i, l: l, acima: [], abaixo: [] }); });
    ls.forEach(function (l, i) {
      if (ehAncora(l) || !l.its.length || !l.its.every(ehTexto)) return;
      var melhor = null, md = 1e9;
      anc.forEach(function (a) { if (a.l.pagina !== l.pagina) return; var d = Math.abs(a.l.y - l.y); if (d < md || (d === md && l.y > a.l.y)) { md = d; melhor = a; } });
      if (melhor && md <= dist) (l.y < melhor.l.y ? melhor.acima : melhor.abaixo).push(l.texto.trim());
    });
    return anc;
  }
  var MESES_PT = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  function semAc(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function dataExtenso(s) { var m = /(\d{1,2}) de ([a-zç]+) de (\d{4})/i.exec(semAc(s)); if (!m) return ''; var k = MESES_PT.indexOf(m[2].toLowerCase()); return k < 0 ? '' : m[3] + '-' + ('0' + (k + 1)).slice(-2) + '-' + ('0' + m[1]).slice(-2); }
  function numBR(s) { var t = String(s || '').replace(/\s/g, ''), m = /^(-)?(?:R\$)?(-)?(\d{1,3}(?:\.\d{3})*,\d{2})(-)?$/.exec(t); return m ? ((m[1] || m[2] || m[4]) ? -1 : 1) * Number(m[3].replace(/\./g, '').replace(',', '.')) : null; }
  /** Saldo mostrado sem sinal (Bradesco): descobre o sinal encadeando os movimentos. */
  function encadear(itens, absoluto) {
    var c = itens.filter(function (it) { return it.saldo != null; });
    if (!itens.length || itens[0].saldo == null) return null;
    var sinais = absoluto ? [1, -1] : [1];
    for (var k = 0; k < sinais.length; k++) {
      var cur = sinais[k] * itens[0].saldo, ok = true, out = [r2(cur)];
      for (var i = 1; i < itens.length; i++) {
        cur = r2(cur + itens[i].valor);
        if (itens[i].saldo != null && Math.abs((absoluto ? Math.abs(cur) : cur) - itens[i].saldo) > 0.015) { ok = false; break; }
        out.push(cur);
      }
      if (ok) return { ini: r2(sinais[k] * itens[0].saldo - itens[0].valor), fim: r2(cur), saldos: out };
    }
    return c.length ? false : null;
  }
  function limparContra(s) { return String(s || '').replace(/^(REM|DES):\s*/i, '').replace(/\s+\d{2}\/\d{2}$/, '').trim(); }
  /** Banco do Brasil: histórico acima da data, detalhe abaixo; valor "46,00 (+)". */
  function extratoBB(ls) {
    var tudo = ls.map(function (l) { return l.texto; }).join('\n');
    var per = /Per.odo:\s*(\d{2})\s*a\s*(\d{2})\/(\d{2})\/(\d{4})/.exec(tudo), conta = /Conta:\s*([\d.\-X]+)/i.exec(tudo), ag = /Ag.ncia:\s*([\d\-]+)/.exec(tudo);
    var fimSec = ls.findIndex(function (l) { return /Informa..es Adicionais|Lan.amentos Futuros/i.test(l.texto); }); if (fimSec < 0) fimSec = ls.length;
    var sec = ls.slice(0, fimSec);
    var valBB = function (l) { var v = l.its.filter(function (it) { return it.x > 450 && /\d,\d{2}\s*\([+-]\)/.test(it.s); })[0]; if (!v) return null; var m = /([\d.]+,\d{2})\s*\(([+-])\)/.exec(v.s); return (m[2] === '-' ? -1 : 1) * Number(m[1].replace(/\./g, '').replace(',', '.')); };
    var ehAnc = function (l) { return l.its[0] && /^\d{2}\/\d{2}\/\d{4}$/.test(l.its[0].s) && l.its[0].x < 60 && valBB(l) != null; };
    var anc = ancorar(sec, ehAnc, function (it) { return it.x > 200 && it.x < 450; }, 9), itens = [], ini = null, fim = null;
    anc.forEach(function (a) {
      var l = a.l, v = valBB(l), hist = l.its.filter(function (it) { return it.x > 200 && it.x < 450; }).map(function (it) { return it.s; }).join(' ').trim();
      var h = semAc(hist).replace(/\s/g, '').toUpperCase();
      if (/^SALDOANTERIOR/.test(h)) { ini = v; return; }
      if (h === 'SALDO') { fim = v; return; }
      if (/^SALDODODIA/.test(h)) return;
      itens.push({ data: dmy(l.its[0].s), descricao: (a.acima.join(' ') || hist || 'Movimento'), detalhe: a.abaixo.join(' · '), valor: v, saldo: null });
    });
    var mes = per ? per[4] + '-' + per[3] + '-' : '';
    return { banco: 'bb', bancoNome: 'Banco do Brasil', modelo: 'conta corrente', agencia: ag ? ag[1] : '', conta: conta ? conta[1] : '', de: per ? mes + per[1] : '', ate: per ? mes + per[2] : '', saldoInicial: ini, saldoFinal: fim, itens: itens };
  }
  /** Bradesco (app/celular): data só no 1º do dia, colunas crédito/débito, saldo sem sinal. */
  function extratoBradesco(ls) {
    var tudo = ls.map(function (l) { return l.texto; }).join('\n');
    var conta = /Conta:\s*([\d.\-]+)/.exec(tudo), ag = /Ag.ncia:\s*(\d+)/.exec(tudo), emi = /Data:\s*(\d{2}\/\d{2}\/\d{4})/.exec(tudo);
    var num0 = function (it) { return /^\d{1,3}(?:\.\d{3})*,\d{2}$/.test(it.s.trim()); };
    var mov = function (l) { return l.its.filter(function (it) { return it.x >= 370 && it.x < 515 && num0(it); })[0]; };
    var ehAnc = function (l) { return !!mov(l) && !/^Total/i.test(l.texto); };
    var anc = ancorar(ls, ehAnc, function (it) { return it.x >= 90 && it.x < 300; }, 8), itens = [], dia = '', totSaldo = null;
    ls.forEach(function (l) { if (/^Total/i.test(l.texto)) { var s = l.its.filter(function (it) { return it.x >= 515 && num0(it); })[0]; if (s) totSaldo = numBR(s.s); } });
    anc.forEach(function (a) {
      var l = a.l, d = l.its[0] && /^\d{2}\/\d{2}\/\d{4}$/.test(l.its[0].s) && l.its[0].x < 90 ? l.its[0].s : '';
      if (d) dia = d;
      var m = mov(l), sd = l.its.filter(function (it) { return it.x >= 515 && num0(it); })[0];
      var inline = l.its.filter(function (it) { return it.x >= 90 && it.x < 300; }).map(function (it) { return it.s; }).join(' ').trim();
      var v = numBR(m.s) * (m.x >= 445 ? -1 : 1);
      itens.push({ data: dmy(dia), descricao: a.acima.join(' ') || inline || 'Movimento', detalhe: limparContra(a.acima.length ? [inline].concat(a.abaixo).filter(Boolean).join(' · ') : a.abaixo.join(' · ')), valor: v, saldo: sd ? numBR(sd.s) : null });
    });
    var ch = encadear(itens, true);
    var r = { banco: 'bradesco', bancoNome: 'Bradesco', modelo: 'celular', agencia: ag ? ag[1] : '', conta: conta ? conta[1] : '', de: itens.length ? itens[0].data : '', ate: emi ? dmy(emi[1]) : (itens.length ? itens[itens.length - 1].data : ''), saldoInicial: ch ? ch.ini : null, saldoFinal: ch ? ch.fim : null, itens: itens };
    if (ch) itens.forEach(function (it, i) { it.saldo = ch.saldos[i]; });
    if (ch && totSaldo != null && Math.abs(Math.abs(ch.fim) - totSaldo) > 0.015) r.saldoFinal = null;
    return r;
  }
  /** Mercado Pago: data dd-mm-aaaa; a descrição pode quebrar acima e abaixo da linha da data. */
  function extratoMercadoPago(ls) {
    var tudo = ls.map(function (l) { return l.texto; }).join('\n');
    var per = /De\s*(\d{2})-(\d{2})-(\d{4})\s*al\s*(\d{2})-(\d{2})-(\d{4})/.exec(tudo), conta = /Conta:\s*(\d+)/.exec(tudo), ag = /Ag.ncia:\s*(\d+)/.exec(tudo);
    var ini = /Saldo inicial:\s*(-?R\$\s?-?[\d.]+,\d{2})/.exec(tudo), fim = /Saldo final:\s*(-?R\$\s?-?[\d.]+,\d{2})/.exec(tudo);
    var dmy2 = function (s) { var m = /(\d{2})-(\d{2})-(\d{4})/.exec(s); return m ? m[3] + '-' + m[2] + '-' + m[1] : ''; };
    var ehAnc = function (l) { return l.its[0] && /^\d{2}-\d{2}-\d{4}$/.test(l.its[0].s.trim()) && l.its[0].x < 70 && l.its.some(function (it) { return /R\$/.test(it.s); }); };
    var anc = ancorar(ls, ehAnc, function (it) { return it.x >= 75 && it.x < 195; }, 9), itens = [];
    anc.forEach(function (a) {
      var l = a.l, rs0 = l.its.filter(function (it) { return /R\$/.test(it.s); }).sort(function (p, q) { return p.x - q.x; });
      var inline = l.its.filter(function (it) { return it.x >= 75 && it.x < 195; }).map(function (it) { return it.s; }).join(' ');
      var desc = [a.acima.join(' '), inline, a.abaixo.join(' ')].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim(), det = '';
      var mp = /^(Pix (?:recebido|enviado)|Transfer.ncia (?:recebida|enviada))\s+(.+)$/i.exec(desc); if (mp) { desc = mp[1]; det = mp[2]; }
      itens.push({ data: dmy2(l.its[0].s), descricao: desc || 'Movimento', detalhe: det, valor: numBR(rs0[0].s), saldo: rs0[1] ? numBR(rs0[1].s) : null });
    });
    return { banco: 'mercadopago', bancoNome: 'Mercado Pago', modelo: 'conta', agencia: ag ? ag[1] : '', conta: conta ? conta[1] : '', de: per ? per[3] + '-' + per[2] + '-' + per[1] : '', ate: per ? per[6] + '-' + per[5] + '-' + per[4] : '', saldoInicial: ini ? numBR(ini[1]) : null, saldoFinal: fim ? numBR(fim[1]) : null, itens: itens };
  }
  /** Wise: um extrato por moeda; a coluna "Valor" é o saldo em dinheiro; o rendimento do investimento fica fora. */
  function extratoWise(ls) {
    var tudo = ls.map(function (l) { return l.texto; }).join('\n'), moeda = (/Extrato em ([A-Z]{3})/.exec(tudo) || [])[1];
    var per = /Extrato em [A-Z]{3}\s*\n\s*(.+?) - (.+)/.exec(tudo), atual = new RegExp(moeda + ' em .+?(-?[\\d.]+,\\d{2}) ' + moeda).exec(tudo), dev = /Devolu..es desde o in.cio\s*(-?[\d.]+,\d{2})/.exec(tudo);
    var numero = '', iban = '';
    ls.forEach(function (l, i) { var n = ls[i + 1]; if (!n) return; l.its.forEach(function (h) { var abaixo = n.its.filter(function (it) { return Math.abs(it.x - h.x) < 3; })[0]; if (!abaixo) return; if (/^N.mero da conta$/.test(h.s.trim())) numero = abaixo.s.trim(); if (/^IBAN$/.test(h.s.trim())) iban = abaixo.s.trim(); }); });
    var cab = ls.findIndex(function (l) { return /^Descri..o/.test(l.texto) && /Entrada/.test(l.texto); }), itens = [];
    if (cab >= 0) for (var i = cab + 1; i < ls.length; i++) {
      var l = ls[i]; if (/^Ativo\b|^A Wise|^Precisa de ajuda|^ref:/.test(l.texto.trim())) break;
      var vals = l.its.filter(function (it) { return it.x >= 370 && numBR(it.s) != null; });
      if (!vals.length) continue;
      var ent = vals.filter(function (it) { return it.x < 445; })[0], sai = vals.filter(function (it) { return it.x >= 445 && it.x < 515; })[0], sd = vals.filter(function (it) { return it.x >= 515; })[0];
      var prox = ls[i + 1] && dataExtenso(ls[i + 1].texto) ? ls[i + 1] : null, desc = l.its.filter(function (it) { return it.x < 370; }).map(function (it) { return it.s; }).join(' ').trim();
      itens.push({ data: prox ? dataExtenso(prox.texto) : '', descricao: desc, detalhe: prox ? (prox.texto.split('|')[1] || '').replace(/Transa..o:\s*/, '').trim() : '', valor: ent ? Math.abs(numBR(ent.s)) : -Math.abs(numBR(sai.s)), saldo: sd ? numBR(sd.s) : null });
      if (prox) i++;
    }
    var ch1 = encadear(itens, false), rev = itens.slice().reverse(), ch2 = itens.length > 1 ? encadear(rev, false) : null;
    if (!ch1 && ch2) { itens = rev; ch1 = ch2; } else if (itens.length > 1 && itens[0].data > itens[itens.length - 1].data) { itens = rev; ch1 = encadear(itens, false); }
    var saldoAtual = atual ? numBR(atual[1]) : null, devol = dev ? numBR(dev[1]) : 0;
    var r = { banco: 'wise', bancoNome: 'Wise', modelo: 'extrato em ' + moeda, moeda: moeda, agencia: '', conta: numero || iban.replace(/\s/g, ''), iban: iban, de: per ? dataExtenso(per[1]) : '', ate: per ? dataExtenso(per[2]) : '', itens: itens, saldoAtual: saldoAtual, rendimentos: devol };
    if (itens.length && ch1) { r.saldoInicial = ch1.ini; r.saldoFinal = ch1.fim; r.confereExtra = saldoAtual == null || Math.abs(ch1.fim + devol - saldoAtual) < 0.015; }
    else { r.saldoInicial = saldoAtual; r.saldoFinal = saldoAtual; r.confereExtra = !itens.length; }
    return r;
  }
  /* ---------------- Leva 5.2: leitura pela IA (qualquer banco ou formato) ---------------- */
  function dataIA(s) { s = String(s || '').trim(); var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s); if (m) return m[0]; m = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(s); return m ? m[3] + '-' + m[2] + '-' + m[1] : ''; }
  function numIA(v) { if (v === null || v === undefined || v === '') return null; if (typeof v === 'number') return isFinite(v) ? r2(v) : null; var n = numBR(v); if (n != null) return n; var x = Number(String(v).replace(/[^\d.\-]/g, '')); return isFinite(x) && /\d/.test(String(v)) ? r2(x) : null; }
  /** Transforma a resposta da IA (JSON) numa leitura igual à dos leitores próprios: extrato ou fatura. */
  function daIA(j, desde) {
    if (!j || typeof j !== 'object') return { erro: 'A IA não devolveu dados.' };
    var itens0 = Array.isArray(j.itens) ? j.itens : [];
    if (j.tipo === 'extrato') {
      var its = itens0.map(function (it) { return { data: dataIA(it.data), descricao: String(it.descricao || 'Movimento').slice(0, 120), detalhe: String(it.detalhe || '').slice(0, 120), valor: numIA(it.valor), saldo: numIA(it.saldo) }; })
        .filter(function (it) { return it.data && it.valor != null && it.valor !== 0; });
      its = its.map(function (it, i) { it._i = i; return it; }).sort(function (a, b) { return a.data < b.data ? -1 : a.data > b.data ? 1 : a._i - b._i; });
      its.forEach(function (it) { delete it._i; });
      var r = { banco: 'ia', bancoNome: String(j.banco || 'Banco').slice(0, 40), modelo: 'lido pela IA', moeda: /^[A-Z]{3}$/.test(j.moeda || '') ? j.moeda : 'BRL', agencia: String(j.agencia || ''), conta: String(j.conta || ''),
        de: dataIA(j.de) || (its[0] || {}).data || '', ate: dataIA(j.ate) || (its[its.length - 1] || {}).data || '', saldoInicial: numIA(j.saldoInicial), saldoFinal: numIA(j.saldoFinal), itens: its, ia: true };
      return finalizarExtrato(r, desde);
    }
    if (j.tipo === 'fatura') {
      var venc = dataIA(j.vencimento);
      if (!venc) return { erro: 'A IA não achou o vencimento desta fatura.' };
      var TIP = { compra: 1, credito: 1, encargo: 1, anuidade: 1 };
      var fi = itens0.map(function (it) {
        var v = numIA(it.valor), n = Math.max(1, Math.round(num0(it.parcela)) || 1), de = Math.max(n, Math.round(num0(it.parcelas)) || 1), tipo = TIP[it.tipo] ? it.tipo : (v < 0 ? 'credito' : 'compra');
        if (tipo === 'credito' && v > 0) v = -v;
        return { data: dataIA(it.data) || venc, descricao: String(it.descricao || 'Lançamento').replace(/\s+/g, ' ').trim().toLocaleUpperCase('pt-BR').slice(0, 120), valor: v, n: n, de: de, tipo: tipo, final: String(it.final || j.final || '').replace(/\D/g, '').slice(-4) };
      }).filter(function (it) { return it.valor != null && it.valor !== 0; });
      var total = numIA(j.total), soma = r2(fi.reduce(function (s0, it) { return s0 + it.valor; }, 0)), finais = [];
      fi.forEach(function (it) { if (it.final && finais.indexOf(it.final) < 0) finais.push(it.final); });
      var pags = (Array.isArray(j.pagamentos) ? j.pagamentos : []).map(function (p) { return { data: dataIA(p.data) || venc, valor: Math.abs(numIA(p.valor) || 0) }; }).filter(function (p) { return p.valor > 0; });
      return { banco: 'ia', bancoNome: String(j.banco || 'Cartão').slice(0, 40), vencimento: venc, mes: venc.slice(0, 7), total: total, soma: soma, confere: total != null && Math.abs(soma - total) < 0.015, diferenca: total == null ? null : r2(total - soma),
        finais: finais, itens: fi, pagamentos: pags, pagoAnterior: r2(pags.reduce(function (s0, p) { return s0 + p.valor; }, 0)), ia: true };
    }
    return { erro: 'A IA não reconheceu este arquivo como extrato nem como fatura' + (j.motivo ? ': ' + String(j.motivo).slice(0, 160) : '.') };
  }
  function num0(v) { var n = Number(v); return isFinite(n) ? n : 0; }
  /** Lê um extrato de conta em PDF. desde (AAAA-MM-DD): só devolve como "novos" os lançamentos a partir dessa data (trava do início do controle). */
  function lerExtrato(paginas, desde) {
    var ls = linhas(paginas), tudo = ls.map(function (l) { return l.texto; }).join('\n'), r = null;
    if (!tudo.replace(/\s/g, '').length) return { erro: 'Este PDF é só uma imagem, sem texto para ler (a Caixa gera assim). Atualize o saldo da conta à mão.', imagem: true };
    if (/EXTRATO CONSOLIDADO INTELIGENTE/i.test(tudo)) r = extratoSantanderConsolidado(ls);
    else if (/Mercado Pago/i.test(tudo) && /Periodo:\s*De/i.test(tudo)) r = extratoMercadoPago(ls);
    else if (/Wise/.test(tudo) && /Extrato em [A-Z]{3}/.test(tudo)) r = extratoWise(ls);
    else if (/Extrato de Conta Corrente/i.test(tudo) && /Saldo Anterior/i.test(tudo)) r = extratoBB(ls);
    else if (/Bradesco/i.test(tudo) && /Extrato de:/i.test(tudo)) r = extratoBradesco(ls);
    else if (/EXTRATO DE CONTA/i.test(tudo) && /DETALHE DOS MOVIMENTOS/i.test(tudo)) r = extratoSantanderApp(ls);
    if (!r) return { erro: 'Não reconheci este extrato. Hoje leio Santander, Bradesco, Banco do Brasil, Mercado Pago e Wise.' };
    return finalizarExtrato(r, desde);
  }
  /** Soma, entradas, saídas, confere e a trava do início do controle. */
  function finalizarExtrato(r, desde) {
    r.moeda = r.moeda || 'BRL';
    var soma = r2(r.itens.reduce(function (s0, it) { return s0 + it.valor; }, 0));
    r.soma = soma; r.entradas = r2(r.itens.reduce(function (s0, it) { return s0 + (it.valor > 0 ? it.valor : 0); }, 0)); r.saidas = r2(r.itens.reduce(function (s0, it) { return s0 + (it.valor < 0 ? -it.valor : 0); }, 0));
    r.confere = r.saldoInicial != null && r.saldoFinal != null && Math.abs(r.saldoInicial + soma - r.saldoFinal) < 0.015;
    if (r.confereExtra === false) r.confere = false;
    r.diferenca = r.saldoInicial != null && r.saldoFinal != null ? r2(r.saldoFinal - r.saldoInicial - soma) : null;
    r.desde = desde || '';
    r.itens.forEach(function (it) { it.descricao = it.descricao.replace(/\s+/g, ' ').toLocaleUpperCase('pt-BR'); it.detalhe = String(it.detalhe || '').replace(/\s+/g, ' ').trim(); it.antes = !!(desde && it.data < desde); });
    return r;
  }

  /** Chave para não importar duas vezes a mesma linha. */
  function chave(cartaoId, mes, it) {
    return [cartaoId, mes, it.data || '', String(it.descricao || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 24), it.n + '/' + it.de, Math.round(it.valor * 100)].join('|');
  }
  /** Nome "limpo" da loja para aprender a categoria: tira MP*, números, parcela e cidade. */
  function loja(desc) {
    return String(desc || '').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/^(MP|EC|PG|PAG|DL|EBN|PPRO|NET PGT|IFD|MERCHANT)\s*\*\s*/, '').replace(/\*/g, ' ')
      .replace(/\d+/g, ' ').replace(/[^A-Z ]/g, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 2).join(' ');
  }

  return { ler: ler, lerExtrato: lerExtrato, daIA: daIA, linhas: linhas, chave: chave, loja: loja, parcelaDe: parcelaDe, BANCOS: BANCOS.map(function (b) { return b.nome; }) };
}));
