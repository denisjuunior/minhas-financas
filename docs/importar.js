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
    if (!b) return { erro: 'Não reconheci o banco desta fatura. Hoje leio Bradesco, Caixa, Santander, Banco do Brasil, Itaú e Mercado Pago.' };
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
      var p0 = its[0], md = /^(\d{2}\/\d{2})(?:\s+(.*))?$/.exec(p0.s);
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
  /** Lê um extrato de conta em PDF. desde (AAAA-MM-DD): só devolve como "novos" os lançamentos a partir dessa data (trava do início do controle). */
  function lerExtrato(paginas, desde) {
    var ls = linhas(paginas), tudo = ls.map(function (l) { return l.texto; }).join('\n'), r = null;
    if (/EXTRATO CONSOLIDADO INTELIGENTE/i.test(tudo)) r = extratoSantanderConsolidado(ls);
    else if (/EXTRATO DE CONTA/i.test(tudo) && /DETALHE DOS MOVIMENTOS/i.test(tudo)) r = extratoSantanderApp(ls);
    if (!r) return { erro: 'Não reconheci este extrato. Hoje leio o Santander (extrato do app e consolidado).' };
    var soma = r2(r.itens.reduce(function (s0, it) { return s0 + it.valor; }, 0));
    r.soma = soma; r.entradas = r2(r.itens.reduce(function (s0, it) { return s0 + (it.valor > 0 ? it.valor : 0); }, 0)); r.saidas = r2(r.itens.reduce(function (s0, it) { return s0 + (it.valor < 0 ? -it.valor : 0); }, 0));
    r.confere = r.saldoInicial != null && r.saldoFinal != null && Math.abs(r.saldoInicial + soma - r.saldoFinal) < 0.015;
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

  return { ler: ler, lerExtrato: lerExtrato, linhas: linhas, chave: chave, loja: loja, parcelaDe: parcelaDe, BANCOS: BANCOS.map(function (b) { return b.nome; }) };
}));
