/* Minhas Finanças — motor de cálculo (puro, sem tela).
   O mesmo arquivo roda no app (docs/engine.js) e no Apps Script (gas/Engine.gs). Um teste garante que são iguais. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MFEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ---------------------------------------------------------------- básicos
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function num(v) {
    if (typeof v === 'string') v = v.replace(/\s/g, '');
    var n = Number(v); return isFinite(n) ? n : 0;
  }
  function bool(v) { return v === true || v === 'true' || v === 'TRUE' || v === 1 || v === '1'; }
  function vivo(r) { return !!r && !bool(r.excluido); }
  function r2(v) { var n = num(v); return Math.round((n + (n >= 0 ? 1e-9 : -1e-9)) * 100) / 100; }
  function json(t, padrao) { if (t && typeof t === 'object') return t; try { var o = JSON.parse(t); return o == null ? padrao : o; } catch (e) { return padrao; } }

  // ---------------------------------------------------------------- datas ('AAAA-MM-DD' e meses 'AAAA-MM')
  function hojeISO(d) { d = d || new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function mesDe(iso) { return String(iso || '').slice(0, 7); }
  function mesAdd(mes, n) {
    var a = +mes.slice(0, 4), m = +mes.slice(5, 7) - 1 + n;
    a += Math.floor(m / 12); m = ((m % 12) + 12) % 12;
    return a + '-' + pad(m + 1);
  }
  function mesesEntre(a, b) { return (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + (+b.slice(5, 7) - +a.slice(5, 7)); }
  var MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  var MESES_LONGOS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  function mesBR(mes, longo) { if (!mes) return ''; return (longo ? MESES_LONGOS : MESES)[+mes.slice(5, 7) - 1] + '/' + mes.slice(0, 4); }
  function dataBR(iso) { if (!iso) return ''; var p = String(iso).split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }
  function valida(iso) {
    var t = String(iso || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(t)) return false;
    var y = +t.slice(0, 4), m = +t.slice(5, 7), d = +t.slice(8, 10);
    return y >= 1990 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31;
  }

  // ---------------------------------------------------------------- dinheiro: 1.234,56
  function brl(v, semCentavos) {
    v = r2(v);
    var neg = v < 0; v = Math.abs(v);
    var s = semCentavos ? String(Math.round(v)) : v.toFixed(2);
    var p = s.split('.'), int = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (neg ? '-' : '') + int + (semCentavos ? '' : ',' + p[1]);
  }
  /** "1.234,56" → 1234.56 · aceita também "1234.56" e "1234,5". */
  function lerBRL(t) {
    t = String(t == null ? '' : t).trim().replace(/[R$\s]/g, '');
    if (!t) return 0;
    if (t.indexOf(',') >= 0) t = t.replace(/\./g, '').replace(',', '.');
    else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
    return r2(num(t));
  }
  /** Máscara de digitação: só dígitos, sempre com 2 casas (como app de banco). "123456" → "1.234,56". */
  function mascara(t) {
    var d = String(t == null ? '' : t).replace(/\D/g, '').replace(/^0+(?=\d)/, '');
    if (!d) return '';
    return brl(Number(d) / 100);
  }
  function pct(v, casas) { return String(r2(v).toFixed(casas == null ? 2 : casas)).replace(/\.?0+$/, '').replace('.', ','); }

  // ---------------------------------------------------------------- configuração
  function configObj(lista) { var o = {}; (lista || []).forEach(function (c) { if (vivo(c)) o[c.id] = c.valor; }); return o; }

  // ---------------------------------------------------------------- tabelas fiscais com vigência
  /** A tabela do tipo vigente no mês (vigência <= último dia do mês). */
  function tabelaVigente(tabelas, tipo, mes) {
    var lim = mes + '-31', melhor = null;
    (tabelas || []).forEach(function (t) {
      if (!vivo(t) || t.tipo !== tipo || !t.vigencia || t.vigencia > lim) return;
      if (!melhor || t.vigencia > melhor.vigencia) melhor = t;
    });
    return melhor ? { id: melhor.id, vigencia: melhor.vigencia, dados: json(melhor.dados, {}) } : null;
  }

  /** Contribuição progressiva por faixas: cada alíquota só sobre o pedaço dentro da faixa. faixas [{ate, aliq}] (última sem "ate"). */
  function progressiva(base, faixas) {
    var total = 0, ini = 0;
    (faixas || []).forEach(function (f) {
      var fim = f.ate == null || f.ate === '' ? Infinity : num(f.ate);
      if (base > ini) total += (Math.min(base, fim) - ini) * num(f.aliq) / 100;
      ini = fim;
    });
    return r2(total);
  }

  /** Previdência (INSS ou RPPS). dados: {modo:'progressiva'|'linear', aliquota, faixas, teto} */
  function previdencia(base, tab) {
    if (!tab) return { valor: 0, base: 0, explica: 'sem tabela' };
    var d = tab.dados || {}, teto = num(d.teto);
    var b = teto > 0 ? Math.min(base, teto) : base;
    var v = d.modo === 'progressiva' ? progressiva(b, d.faixas) : b * num(d.aliquota) / 100;
    v = d.arred === 'truncar' ? truncar(v) : r2(v);
    var explica = d.modo === 'progressiva' ? 'progressiva' : pct(d.aliquota) + '%';
    if (teto > 0 && base > teto) explica += ' até o teto';
    return { valor: v, base: r2(b), explica: explica, efetiva: base > 0 ? r2(v / base * 100) : 0 };
  }

  /** IRPF mensal: tabela progressiva + redutor (Lei 15.270/2025).
      rend = rendimentos tributáveis brutos do mês; ded = {prev, dependentes, pensao, outras} */
  function irpf(rend, ded, tabIR, tabRed) {
    ded = ded || {};
    var d = (tabIR && tabIR.dados) || {};
    var porDep = num(d.dependente), nDep = num(ded.dependentes);
    var legais = r2(num(ded.prev) + nDep * porDep + num(ded.pensao) + num(ded.outras));
    var simpl = num(d.simplificado);
    var usouSimpl = simpl > legais;
    var deducao = usouSimpl ? simpl : legais;
    var base = r2(Math.max(0, rend - deducao));
    var faixa = null;
    (d.faixas || []).forEach(function (f) { if (!faixa && (f.ate == null || f.ate === '' || base <= num(f.ate))) faixa = f; });
    var bruto = faixa ? r2(Math.max(0, base * num(faixa.aliq) / 100 - num(faixa.deduzir))) : 0;
    var red = redutor(rend, bruto, tabRed);
    return { valor: r2(bruto - red), base: base, deducao: r2(deducao), simplificado: usouSimpl, legais: legais,
      aliquota: faixa ? num(faixa.aliq) : 0, pelaTabela: bruto, redutor: red, efetiva: rend > 0 ? r2((bruto - red) / rend * 100) : 0 };
  }
  /** Redução do imposto: até "isento_ate" zera (limitada a reducao_max); até "ate" reduz a − b × rendimento. */
  function redutor(rend, imposto, tab) {
    if (!tab || imposto <= 0) return 0;
    var d = tab.dados || {}, r = 0;
    if (rend <= num(d.isento_ate)) r = num(d.reducao_max);
    else if (rend <= num(d.ate)) r = num(d.a) - num(d.b) * rend;
    return r2(Math.max(0, Math.min(imposto, r)));
  }

  // ---------------------------------------------------------------- salário
  function rubricaNoMes(r, mes) {
    if (!vivo(r)) return false;
    if (r.inicio && mesDe(r.inicio) > mes) return false;
    if (r.fim && mesDe(r.fim) < mes) return false;
    return true;
  }
  /** Fator acumulado dos aumentos que valem para a rubrica no mês: aumentos a partir do início da rubrica e até o mês. */
  function fatorAumentos(aumentos, desde, mes, aplica) {
    var f = 1, lista = [];
    (aumentos || []).filter(vivo).slice().sort(function (a, b) { return a.data < b.data ? -1 : 1; }).forEach(function (a) {
      if (!a.data || mesDe(a.data) > mes) return;
      if (aplica && !aplica(a)) return;
      if (desde && a.data < desde) return;   // aumento na mesma data do início da rubrica vale para ela
      f *= 1 + num(a.pct) / 100; lista.push(a);
    });
    return { fator: f, aumentos: lista };
  }

  /** Parcela do empréstimo no mês: { n, total } ou null. */
  function parcelaNoMes(e, mes) {
    if (!vivo(e) || !e.primeira) return null;
    var n = mesesEntre(mesDe(e.primeira), mes) + 1, tot = num(e.parcelas);
    if (n < 1 || n > tot) return null;
    if (e.quitado_em && mesDe(e.quitado_em) < mes) return null;
    return { n: n, total: tot };
  }

  // ---------------------------------------------------------------- cadastro funcional e carreira (Leva 3)
  /** Bases de cálculo: cada rubrica escolhe em quais entra. */
  var BASES = [
    { id: 'prev', nome: 'Previdência' }, { id: 'ir', nome: 'Imposto de renda' }, { id: 'adicional', nome: 'Adicionais em % e quinquênio' },
    { id: 'hora_extra', nome: 'Hora extra' }, { id: 'margem', nome: 'Margem consignável' }
  ];
  /** A rubrica entra na base? Usa a lista "bases"; rubricas antigas (sem lista) usam as chaves incide_prev/incide_ir/base_pct. */
  function incide(r, base) {
    var l = json(r && r.bases, null);
    if (Array.isArray(l)) return l.indexOf(base) >= 0;
    if (base === 'prev') return bool(r.incide_prev);
    if (base === 'ir') return bool(r.incide_ir);
    if (base === 'adicional') return bool(r.base_pct);
    if (base === 'hora_extra') return bool(r.base_pct);
    if (base === 'margem') return r.tipo === 'provento';
    return false;
  }
  var FUNCIONAL_PADRAO = { regime: 'rpps', ref_intervalo_anos: 2, quinquenio_pct: 5, quinquenio_anos: 5, carga_semanal: 40, divisor_horas: 200 };
  /** Onde o reajuste se aplica: tabela salarial (vencimento), todas as reajustáveis, uma rubrica ou o auxílio-alimentação. */
  function alvoAumento(a) { var x = String((a && a.alvo) || ''); return x || 'todas'; }
  function aplicaNaRubrica(r) {
    return function (a) { var al = alvoAumento(a); return al === 'rubrica:' + r.id || (al === 'todas' && bool(r.reajusta)) || (al === 'tabela' && r.forma === 'tabela'); };
  }
  function funcional(cfg) { var f = json(cfg && cfg.funcional, {}) || {}; var o = {}; Object.keys(FUNCIONAL_PADRAO).forEach(function (k) { o[k] = FUNCIONAL_PADRAO[k]; }); Object.keys(f).forEach(function (k) { if (f[k] !== '' && f[k] != null) o[k] = f[k]; }); return o; }
  function anosCompletos(desde, ate) {
    if (!valida(desde) || !ate) return 0;
    var a = +ate.slice(0, 4) - +desde.slice(0, 4);
    if (ate.slice(5) < desde.slice(5)) a--;
    return Math.max(0, a);
  }
  function addAnos(iso, n) { return (+iso.slice(0, 4) + n) + iso.slice(4); }
  /** Data "de referência" de um mês: o último dia dele (mudança no dia 15/07 já vale em julho). */
  function fimDoMes(mes) { return dataNoMes(mes, 31); }
  function quinqueniosNaData(f, data) { var anos = num(f.quinquenio_anos) || 5; return valida(f.admissao) ? Math.floor(anosCompletos(f.admissao, data) / anos) : 0; }
  function refNum(ref) { var m = String(ref || '').match(/(\d+)\s*$/); return m ? +m[1] : 0; }
  function refNome(n) { return 'R-' + pad(n); }
  /** Referência salarial no mês: a atual, mais 1 a cada "ref_intervalo_anos" a partir da próxima mudança. */
  function refNoMes(f, mes, maxRef) {
    var atual = refNum(f.referencia); if (!atual) return '';
    var d = fimDoMes(mes), prox = f.proxima_ref, n = atual;
    if (valida(prox) && d >= prox) n += 1 + Math.floor(anosCompletos(prox, d) / (num(f.ref_intervalo_anos) || 2));
    if (maxRef) n = Math.min(n, maxRef);
    return refNome(n);
  }
  function tabelaSalarial(tabelas, f, mes) {
    var lim = mes + '-31', melhor = null, nome = String(f.tabela || '').trim().toLowerCase();
    (tabelas || []).forEach(function (t) {
      if (!vivo(t) || t.tipo !== 'salarial' || !t.vigencia || t.vigencia > lim) return;
      var d = json(t.dados, {});
      if (nome && String(d.nome || '').trim().toLowerCase() !== nome) return;
      if (!melhor || t.vigencia > melhor.vigencia) melhor = { id: t.id, vigencia: t.vigencia, dados: d };
    });
    return melhor;
  }
  function maxRefTabela(tab) { var m = 0; Object.keys((tab && tab.dados.refs) || {}).forEach(function (k) { m = Math.max(m, refNum(k)); }); return m; }
  function truncar(v) { return Math.floor(num(v) * 100 + 1e-6) / 100; }

  /** Holerite calculado do mês. */
  function holerite(db, mes) {
    var cfg = configObj(db.config), f = funcional(cfg);
    var rubs = (db.rubricas || []).filter(function (r) { return rubricaNoMes(r, mes); });
    var porNome = function (a, b) { return String(a.nome).localeCompare(String(b.nome), 'pt-BR'); };
    var proventos = [], descontos = [];
    var tabSal = tabelaSalarial(db.tabelas_fiscais, f, mes), ref = refNoMes(f, mes, maxRefTabela(tabSal));
    var quinq = quinqueniosNaData(f, fimDoMes(mes));
    var add = function (r, valor, extra) { var p = { id: r.id, nome: r.nome, valor: r2(valor), rubrica: r }; Object.keys(extra || {}).forEach(function (k) { p[k] = extra[k]; }); proventos.push(p); return p; };
    var soma = function (base, exceto) { return r2(proventos.reduce(function (s, p) { return s + (p.rubrica !== exceto && incide(p.rubrica, base) ? p.valor : 0); }, 0)); };
    // 1) vencimento pela tabela salarial (referência do mês) e valores fixos — com os aumentos
    rubs.forEach(function (r) {
      if (r.tipo !== 'provento') return;
      if (r.forma === 'tabela') {
        var v = tabSal && tabSal.dados.refs ? num(tabSal.dados.refs[ref]) : 0;
        var fa = tabSal ? fatorAumentos(db.aumentos, tabSal.vigencia, mes, aplicaNaRubrica(r)) : { fator: 1, aumentos: [] };
        add(r, v * fa.fator, { ref: ref, tabela: tabSal, aumentos: fa.aumentos.length, semTabela: !v });
      } else if (!r.forma || r.forma === 'fixo') {
        var fx = fatorAumentos(db.aumentos, r.inicio, mes, aplicaNaRubrica(r));
        add(r, num(r.valor) * fx.fator, { aumentos: fx.aumentos.length });
      }
    });
    // 2) adicionais em % e quinquênio, sobre a base "adicional"
    var baseAd = soma('adicional');
    rubs.forEach(function (r) {
      if (r.tipo !== 'provento') return;
      if (r.forma === 'pct') add(r, baseAd * num(r.valor) / 100, { pct: num(r.valor) });
      if (r.forma === 'quinquenio') { var pq = quinq * (num(f.quinquenio_pct) || 5); add(r, baseAd * pq / 100, { pct: pq, quinquenios: quinq }); }
    });
    // 3) hora extra: horas × (base "hora_extra" ÷ divisor) × (1 + adicional%)
    var baseHE = soma('hora_extra'), divisor = num(f.divisor_horas) || 200, valorHora = r2(baseHE / divisor);
    rubs.forEach(function (r) {
      if (r.tipo !== 'provento' || r.forma !== 'hora_extra') return;
      var horas = num(r.quantidade), adic = r.valor === '' || r.valor == null ? 50 : num(r.valor);
      add(r, horas * (baseHE / divisor) * (1 + adic / 100), { horas: horas, pct: adic, valorHora: valorHora });
    });
    proventos.sort(porNome);
    var bruto = r2(proventos.reduce(function (s, p) { return s + p.valor; }, 0));
    var basePrev = soma('prev'), baseIR = soma('ir'), baseMargemProv = soma('margem');

    // previdência
    var regime = f.regime === 'inss' ? 'inss' : 'rpps';   // Leva 3.1: fica no cadastro funcional (padrão RPPS)
    var tabPrev = tabelaVigente(db.tabelas_fiscais, 'prev_' + regime, mes);
    var prev = previdencia(basePrev, tabPrev);

    // outros descontos (fixos ou % do bruto); pensão alimentícia deduz do IR
    var pensao = 0, outrosDesc = 0;
    rubs.forEach(function (r) {
      if (r.tipo !== 'desconto') return;
      var v = r.forma === 'pct' ? r2(bruto * num(r.valor) / 100) : r2(num(r.valor));
      if (bool(r.deduz_ir)) pensao += v;
      outrosDesc += v;
      descontos.push({ id: r.id, nome: r.nome, valor: v, rubrica: r, pct: r.forma === 'pct' ? num(r.valor) : null });
    });
    descontos.sort(porNome);

    // IRPF
    var tabIR = tabelaVigente(db.tabelas_fiscais, 'irpf', mes), tabRed = tabelaVigente(db.tabelas_fiscais, 'irpf_redutor', mes);
    var dependentes = f.dependentes !== undefined && f.dependentes !== '' ? num(f.dependentes) : num(cfg.dependentes);
    var ir = irpf(baseIR, { prev: prev.valor, dependentes: dependentes, pensao: pensao }, tabIR, tabRed);

    // consignados em folha
    var consig = [];
    (db.emprestimos || []).forEach(function (e) {
      if (!bool(e.em_folha)) return;
      var p = parcelaNoMes(e, mes);
      if (p) consig.push({ id: e.id, nome: e.credor || 'Consignado', valor: r2(num(e.parcela_valor)), n: p.n, total: p.total, emprestimo: e });
    });
    consig.sort(porNome);
    var totConsig = r2(consig.reduce(function (s, c) { return s + c.valor; }, 0));

    // margem consignável: % sobre (base "margem" − previdência − IR − pensão)
    var margemPct = f.margem_pct !== undefined && f.margem_pct !== '' ? num(f.margem_pct) : cfg.margem_pct === undefined || cfg.margem_pct === '' ? 35 : num(cfg.margem_pct);
    var baseMargem = r2(Math.max(0, baseMargemProv - prev.valor - ir.valor - pensao));
    var margem = r2(baseMargem * margemPct / 100);

    var totDesc = r2(prev.valor + ir.valor + outrosDesc + totConsig);
    return {
      mes: mes, proventos: proventos, descontos: descontos, consignados: consig, funcional: f, referencia: ref, quinquenios: quinq, tabelaSalarial: tabSal,
      bruto: bruto, bases: { prev: basePrev, ir: baseIR, adicional: baseAd, hora_extra: baseHE, margem: baseMargemProv }, valorHora: valorHora, divisor: divisor,
      prev: prev, regime: regime, tabPrev: tabPrev, ir: ir, tabIR: tabIR, tabRed: tabRed,
      outrosDescontos: r2(outrosDesc), totalConsignado: totConsig, totalDescontos: totDesc, liquido: r2(bruto - totDesc),
      margem: { pct: margemPct, base: baseMargem, total: margem, usada: totConsig, livre: r2(margem - totConsig), estourou: totConsig > margem + 0.005 },
      dependentes: dependentes,
      beneficios: num(f.aux_alimentacao) > 0 ? [{ nome: 'Auxílio-alimentação', valor: r2(num(f.aux_alimentacao) * fatorAumentos(db.aumentos, f.aux_alimentacao_desde || '', mes, function (a) { return alvoAumento(a) === 'aux_alimentacao'; }).fator) }] : [],
      vazio: !proventos.length
    };
  }

  /** Próximas mudanças de salário pela carreira (referência a cada 2 anos e quinquênio a cada 5), com o efeito no bruto e no líquido. */
  function carreira(db, mes, anos) {
    var f = funcional(configObj(db.config)), fim = mesAdd(mes, 12 * (anos || 10)), ev = [];
    if (valida(f.proxima_ref) && refNum(f.referencia)) {
      for (var k = 0; k < 40; k++) {
        var d = addAnos(f.proxima_ref, k * (num(f.ref_intervalo_anos) || 2)), m = mesDe(d);
        if (m > fim) break;
        var tab = tabelaSalarial(db.tabelas_fiscais, f, m), max = maxRefTabela(tab), nova = refNum(f.referencia) + k + 1;
        if (max && nova > max) break;
        if (m >= mes) ev.push({ data: d, mes: m, tipo: 'referencia', titulo: refNome(nova) });
      }
    }
    if (valida(f.admissao)) {
      var qa = num(f.quinquenio_anos) || 5;
      for (var q = 1; q < 12; q++) {
        var dq = addAnos(f.admissao, q * qa), mq = mesDe(dq);
        if (mq > fim) break;
        if (mq >= mes) ev.push({ data: dq, mes: mq, tipo: 'quinquenio', titulo: q + 'º quinquênio (' + pct(q * (num(f.quinquenio_pct) || 5)) + '%)' });
      }
    }
    ev.sort(function (a, b) { return a.data < b.data ? -1 : a.data > b.data ? 1 : 0; });
    // mesma data (ex.: referência e quinquênio juntos): um evento só
    ev = ev.reduce(function (acc, e) { var u = acc[acc.length - 1]; if (u && u.data === e.data) { u.titulo += ' + ' + e.titulo; u.tipo = 'ambos'; } else acc.push(e); return acc; }, []);
    ev.forEach(function (e) {
      var antes = holerite(db, mesAdd(e.mes, -1)), depois = holerite(db, e.mes);
      e.bruto = depois.bruto; e.liquido = depois.liquido; e.difBruto = r2(depois.bruto - antes.bruto); e.difLiquido = r2(depois.liquido - antes.liquido);
    });
    return ev;
  }

  // ---------------------------------------------------------------- empréstimos
  /** Taxa mensal (%) implícita pela tabela Price: valor recebido, nº de parcelas e valor da parcela. */
  function taxaImplicita(valor, n, parcela) {
    valor = num(valor); n = num(n); parcela = num(parcela);
    if (!(valor > 0 && n > 0 && parcela > 0) || parcela * n <= valor + 0.005) return 0;
    var lo = 0, hi = 1;
    for (var k = 0; k < 200; k++) {
      var i = (lo + hi) / 2, pv = parcela * (1 - Math.pow(1 + i, -n)) / i;
      if (pv > valor) lo = i; else hi = i;
    }
    return Math.round(((lo + hi) / 2) * 1e6) / 1e4;   // em %, 2 casas na prática
  }
  function parcelaPrice(valor, n, taxaPct) {
    var i = num(taxaPct) / 100; n = num(n); valor = num(valor);
    if (!(n > 0)) return 0;
    if (!(i > 0)) return r2(valor / n);
    return r2(valor * i / (1 - Math.pow(1 + i, -n)));
  }
  /** Situação do empréstimo no mês: parcelas pagas, restantes, saldo devedor (valor presente das restantes) e quitação. */
  function situacaoEmprestimo(e, mes) {
    var n = num(e.parcelas), pmt = num(e.parcela_valor);
    var taxa = num(e.taxa_am) > 0 ? num(e.taxa_am) : taxaImplicita(e.valor, n, pmt);
    var ini = e.primeira ? mesDe(e.primeira) : mes;
    var fim = mesAdd(ini, Math.max(0, n - 1));
    var quitado = !!e.quitado_em && mesDe(e.quitado_em) <= mes;
    // pagas até o mês (inclui a do próprio mês)
    var pagas = quitado ? n : Math.max(0, Math.min(n, mesesEntre(ini, mes) + 1));
    var rest = n - pagas, i = taxa / 100;
    var saldo = rest <= 0 ? 0 : (i > 0 ? r2(pmt * (1 - Math.pow(1 + i, -rest)) / i) : r2(pmt * rest));
    var p = parcelaNoMes(e, mes);
    return {
      taxa: taxa, taxaInformada: num(e.taxa_am) > 0, pagas: pagas, restantes: rest, saldo: saldo, aPagar: r2(pmt * rest),
      jurosFuturos: r2(pmt * rest - saldo), quitacao: quitado ? mesDe(e.quitado_em) : fim, quitado: quitado || rest <= 0,
      noMes: p, totalPago: r2(pmt * pagas), custoTotal: r2(pmt * n - num(e.valor))
    };
  }
  var TIPOS_EMP = { consignado: 'Consignado', maquininha: 'Maquininha', pessoal: 'Pessoal', rotativo: 'Rotativo', parc_fatura: 'Parcelamento de fatura', outro: 'Outro' };

  // ---------------------------------------------------------------- receitas avulsas (honorários)
  /** Carnê-leão estimado do mês sobre a minha parte dos honorários de pessoa física (tabela mensal + redutor). */
  function carneLeao(receitas, mes, tabelas) {
    var tot = 0, ded = 0;
    (receitas || []).forEach(function (r) {
      if (!vivo(r) || mesDe(r.data) !== mes || !bool(r.carne_leao)) return;
      tot += parteDe(r); ded += num(r.livro_caixa);
    });
    if (tot <= 0) return { base: 0, valor: 0 };
    var tabIR = tabelaVigente(tabelas, 'irpf', mes), tabRed = tabelaVigente(tabelas, 'irpf_redutor', mes);
    var r = irpf(r2(tot), { outras: ded }, tabIR, tabRed);
    return { base: r2(tot), valor: r.valor, detalhe: r };
  }
  function parteDe(r) { var p = r.parte_pct === '' || r.parte_pct == null ? 100 : num(r.parte_pct); return r2(num(r.valor) * p / 100); }

  // ---------------------------------------------------------------- visão do mês e projeção
  function visaoMes(db, mes) {
    var h = holerite(db, mes);
    var avulsas = (db.receitas || []).filter(function (r) { return vivo(r) && mesDe(r.data) === mes; })
      .sort(function (a, b) { return a.data < b.data ? -1 : a.data > b.data ? 1 : String(a.descricao).localeCompare(String(b.descricao)); });
    var totAvulsas = r2(avulsas.reduce(function (s, r) { return s + parteDe(r); }, 0));
    var cl = carneLeao(db.receitas, mes, db.tabelas_fiscais);
    var fora = [];
    (db.emprestimos || []).forEach(function (e) {
      if (bool(e.em_folha) || e.cartao_id) return;          // empréstimo no cartão entra pela fatura
      var p = parcelaNoMes(e, mes);
      if (p) fora.push({ id: e.id, nome: e.credor || TIPOS_EMP[e.tipo] || 'Empréstimo', tipo: e.tipo, valor: r2(num(e.parcela_valor)), n: p.n, total: p.total });
    });
    fora.sort(function (a, b) { return String(a.nome).localeCompare(String(b.nome), 'pt-BR'); });
    var totFora = r2(fora.reduce(function (s, x) { return s + x.valor; }, 0));
    var faturas = (db.cartoes || []).filter(vivo).map(function (c) { return fatura(db, c.id, mes); }).filter(function (f) { return f.total > 0; })
      .sort(function (a, b) { return a.vencimento < b.vencimento ? -1 : a.vencimento > b.vencimento ? 1 : 0; });
    var totFaturas = r2(faturas.reduce(function (s, f) { return s + f.total; }, 0));
    // Leva 3.1: no mês entra só o crédito do líquido (consignados ficam na vida profissional, já descontados)
    var recMov = r2((db.movimentos || []).filter(function (m) { return vivo(m) && m.tipo === 'receita' && String(m.data).slice(0, 7) === mes; }).reduce(function (s0, m) { return s0 + valorMovBRL(db, m); }, 0));
    var gc = gastosContasMes(db, mes);   // Leva 5: gastos nas contas (extrato e despesas à mão)
    var entra = r2(h.liquido + totAvulsas - cl.valor + recMov);
    var cartaoVivo = {}; /* Leva 8.3.1: recorrente do cartão entra na fatura */ (db.cartoes || []).forEach(function (c) { if (vivo(c)) cartaoVivo[c.id] = 1; });
    var prevRec = mes >= mesDe(hojeISO()) ? recorrentesPrevistas(db, mes).filter(function (r) { return !(r.cartao_id && cartaoVivo[r.cartao_id] && r.cobranca !== 'boleto'); }) : [], totRec = r2(prevRec.reduce(function (s0, r) { return s0 + valorRec(r, mes); }, 0));   // Leva 5.3: recorrentes que ainda vão cobrar
    var mesHoje = mesDe(hojeISO()), prevCP = mes >= mesHoje ? (db.contas_pagar || []).filter(function (c) { return vivo(c) && !bool(c.paga) && !c.recorrente_id && valida(c.vencimento) && (mesDe(c.vencimento) === mes || (mes === mesHoje && mesDe(c.vencimento) < mes)); }) : [];
    var totCP = r2(prevCP.reduce(function (s0, c) { return s0 + num(c.valor); }, 0));   // Leva 6.1: contas a pagar lançadas à mão (ainda não quitadas)
    var terminam = [];
    (db.emprestimos || []).forEach(function (e) {
      if (!vivo(e) || !e.primeira) return;
      var s = situacaoEmprestimo(e, mes);
      if (!e.quitado_em && s.quitacao === mes) terminam.push({ id: e.id, nome: e.credor || TIPOS_EMP[e.tipo], valor: r2(num(e.parcela_valor)) });
    });
    return {
      mes: mes, holerite: h, avulsas: avulsas, totalAvulsas: totAvulsas, carneLeao: cl,
      entra: entra, salario: h.liquido,
      receitasConta: recMov,
      comprometido: { emprestimos: fora, foraDaFolha: totFora, faturas: faturas, totalFaturas: totFaturas, contas: gc.total, itensContas: gc.itens, recorrentes: prevRec, totalRecorrentes: totRec, contasPagar: prevCP, totalContasPagar: totCP, total: r2(totFora + totFaturas + gc.total + totRec + totCP) },
      sobra: r2(entra - totFora - totFaturas - gc.total - totRec - totCP), terminam: terminam
    };
  }
  /** Próximos n meses (receitas avulsas só entram no mês em que foram lançadas). */
  function projecao(db, mes, n) {
    var out = [];
    for (var k = 0; k < (n || 12); k++) {
      var m = mesAdd(mes, k), v = visaoMes(db, m);
      out.push({ mes: m, entra: v.entra, comprometido: v.comprometido.total, sobra: v.sobra, liquido: v.holerite.liquido, terminam: v.terminam });
    }
    return out;
  }

  // ---------------------------------------------------------------- cartões e faturas (Leva 2)
  function diaOk(d, padrao) { d = Math.round(num(d)); return d >= 1 && d <= 31 ? d : padrao; }
  function dataNoMes(mes, dia) {
    var ult = new Date(Date.UTC(+mes.slice(0, 4), +mes.slice(5, 7), 0)).getUTCDate();
    return mes + '-' + pad(Math.min(dia, ult));
  }
  /** Fatura (mês do VENCIMENTO, 'AAAA-MM') em que cai uma compra feita na data.
      Compra no dia do fechamento ou depois já vai para a fatura seguinte. */
  function faturaDaData(cartao, data) {
    var f = diaOk(cartao && cartao.dia_fechamento, 1), v = diaOk(cartao && cartao.dia_vencimento, 10);
    var mes = mesDe(data), dia = +String(data).slice(8, 10);
    var fecha = dia >= Math.min(f, +dataNoMes(mes, f).slice(8)) ? mesAdd(mes, 1) : mes;   // mês em que essa fatura fecha
    return v > f ? fecha : mesAdd(fecha, 1);
  }
  /** Datas de fechamento e vencimento da fatura do mês (mês do vencimento). */
  function datasFatura(cartao, mes, db) {
    var f = diaOk(cartao && cartao.dia_fechamento, 1), v = diaOk(cartao && cartao.dia_vencimento, 10);
    var mesFecha = v > f ? mes : mesAdd(mes, -1), d = { fechamento: dataNoMes(mesFecha, f), vencimento: dataNoMes(mes, v) };
    // Leva 4.1: a data real da fatura (lida do PDF importado) vale mais que a calculada — ex.: mudou o dia de vencimento
    var pg = db && cartao ? pagamentoFatura(db, cartao.id, mes) : null;
    if (pg && valida(pg.vencimento)) {
      var gap = Math.round((new Date(d.vencimento + 'T12:00:00') - new Date(d.fechamento + 'T12:00:00')) / 864e5), fe = new Date(pg.vencimento + 'T12:00:00');
      fe.setDate(fe.getDate() - gap);
      d = { fechamento: valida(pg.fechamento) ? pg.fechamento : fe.getFullYear() + '-' + pad(fe.getMonth() + 1) + '-' + pad(fe.getDate()), vencimento: pg.vencimento, real: true };
    }
    return d;
  }
  /** Divide em parcelas; os centavos que sobram ficam na 1ª. */
  function parcelas(valor, n) {
    n = Math.max(1, Math.round(num(n) || 1)); var cent = Math.round(num(valor) * 100), base = Math.floor(cent / n), out = [];
    for (var i = 0; i < n; i++) out.push((base + (i === 0 ? cent - base * n : 0)) / 100);
    return out;
  }
  /** Todas as parcelas lançadas no cartão: compras (divididas) e empréstimos pagos na fatura (ex.: maquininha). */
  /** Leva 10.2: parcelas ajustadas à mão (centavos do banco, taxa de embarque na 1ª…) — se somarem o total; senão, divisão normal. */
  function valoresParcelas(k) {
    var n = Math.max(1, Math.round(num(k.parcelas)) || 1), pv = json(k.parcelas_valores, null);
    if (n > 1 && Array.isArray(pv) && pv.length === n && pv.every(function (x) { return num(x) > 0; }) && Math.abs(pv.reduce(function (t, x) { return t + num(x); }, 0) - Math.abs(num(k.valor))) < 0.015) {
      var sg = num(k.valor) < 0 ? -1 : 1; return pv.map(function (x) { return r2(num(x) * sg); });
    }
    return parcelas(k.valor, k.parcelas);
  }
  function itensCartao(db, cartaoId) {
    var c = (db.cartoes || []).find(function (x) { return x.id === cartaoId; }); if (!c) return [];
    var out = [];
    (db.compras || []).forEach(function (k) {
      if (!vivo(k) || k.cartao_id !== cartaoId || !valida(k.data)) return;
      // Leva 4: compra importada de fatura já vem com o mês da fatura e o número da parcela (ex.: 7/10 em dez/2026)
      var ps = valoresParcelas(k), forca = /^\d{4}-\d{2}$/.test(String(k.fatura_mes || '')), f0 = forca ? k.fatura_mes : faturaDaData(c, k.data);
      var ini = forca ? Math.max(1, Math.round(num(k.parcela_ini) || 1)) : 1, tot = forca ? Math.max(ps.length + ini - 1, Math.round(num(k.parcela_total) || 0)) : ps.length;
      ps.forEach(function (v, i) { out.push({ tipo: 'compra', id: k.id, descricao: k.descricao, data: k.data, valor: v, n: ini + i, total: tot, fatura: mesAdd(f0, i), compra: k }); });
    });
    (db.emprestimos || []).forEach(function (e) {
      if (!vivo(e) || e.cartao_id !== cartaoId || !valida(e.primeira)) return;
      var n = Math.max(1, Math.round(num(e.parcelas))), f0 = faturaDaData(c, e.primeira);
      for (var i = 0; i < n; i++) out.push({ tipo: 'emprestimo', id: e.id, descricao: e.credor || TIPOS_EMP[e.tipo] || 'Empréstimo', data: e.primeira, valor: r2(num(e.parcela_valor)), n: i + 1, total: n, fatura: mesAdd(f0, i), emprestimo: e });
    });
    return out;
  }
  function pagamentoFatura(db, cartaoId, mes) {
    return (db.faturas || []).find(function (f) { return vivo(f) && f.cartao_id === cartaoId && f.mes === mes; }) || null;
  }
  /** Fatura de um mês: itens (ordem cronológica), total, datas e situação (aberta | fechada | paga | vencida). */
  function fatura(db, cartaoId, mes, hoje) {
    var c = (db.cartoes || []).find(function (x) { return x.id === cartaoId; }) || {};
    var itens = itensCartao(db, cartaoId).filter(function (i) { return i.fatura === mes; })
      .sort(function (a, b) { return a.data < b.data ? -1 : a.data > b.data ? 1 : String(a.descricao).localeCompare(String(b.descricao)); });
    var d = datasFatura(c, mes, db), pg = pagamentoFatura(db, cartaoId, mes);
    hoje = hoje || hojeISO();
    var status = pg && bool(pg.paga) ? 'paga' : hoje >= d.vencimento ? 'vencida' : hoje >= d.fechamento ? 'fechada' : 'aberta';
    // Leva 8.3.1: recorrentes do cartão que ainda vão cair nesta fatura (como as parcelas futuras), só em fatura que ainda não fechou
    var previsto = 0;
    if (status === 'aberta' && c.id) {
      [mesAdd(mes, -1), mes].forEach(function (m) {
        if (m < mesDe(hoje)) return;
        (db.recorrentes || []).forEach(function (r) {
          if (r.cartao_id !== c.id || r.cobranca === 'boleto' || !recorrenteAtiva(r, m)) return;
          var dt = dataNoMes(m, diaRec(r)); if (faturaDaData(c, dt) !== mes || recorrenteLancada(db, r, m)) return;
          if (itens.some(function (i) { return i.compra && (i.compra.recorrente_id === r.id || bateLoja(r, i.descricao)); })) return;   // já veio nesta fatura
          var v = valorRec(r, m); previsto += v;
          itens.push({ tipo: 'recorrente', prevista: true, id: r.id, descricao: r.nome || r.loja || 'Recorrente', data: dt, valor: v, n: 1, total: 1, fatura: mes, recorrente: r });
        });
      });
      itens.sort(function (a, b) { return a.data < b.data ? -1 : a.data > b.data ? 1 : String(a.descricao).localeCompare(String(b.descricao)); });
    }
    var total = r2(itens.reduce(function (s, i) { return s + i.valor; }, 0));
    return { cartao: c, mes: mes, itens: itens, total: total, previsto: r2(previsto), fechamento: d.fechamento, vencimento: d.vencimento, status: status, pagamento: pg,
      compras: r2(itens.reduce(function (s, i) { return s + (i.tipo === 'compra' ? i.valor : 0); }, 0)) };
  }
  /** Limite: usado = parcelas em faturas ainda não vencidas e não pagas; "futuras" = o que vem depois da fatura aberta. */
  /** Leva 4: cartões que dividem o mesmo limite (ex.: Banco do Brasil — limite único para todos os cartões do banco). */
  function chaveBanco(b) {
    var u = String(b || '').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Z ]/g, ' ').replace(/\s+/g, ' ').trim();
    if (/^(BB|BANCO DO BRASIL|OUROCARD)\b/.test(u)) return 'BANCO DO BRASIL';
    return u.replace(/^BANCO /, '');
  }
  function bancoDivideLimite(banco) { return chaveBanco(banco) === 'BANCO DO BRASIL'; }
  function divideLimite(c) { return c.limite_compartilhado === '' || c.limite_compartilhado == null ? bancoDivideLimite(c.banco) : bool(c.limite_compartilhado); }
  function grupoLimite(db, c) {
    if (!c || bool(c.sem_limite) || c.funcao === 'debito' || !divideLimite(c)) return [c];
    var k = chaveBanco(c.banco);
    return (db.cartoes || []).filter(function (x) { return vivo(x) && x.funcao !== 'debito' && !bool(x.sem_limite) && divideLimite(x) && chaveBanco(x.banco) === k; });
  }
  function limiteCartao(db, cartaoId, hoje) {
    hoje = hoje || hojeISO();
    var c0 = (db.cartoes || []).find(function (x) { return x.id === cartaoId; }) || {}, g = grupoLimite(db, c0);
    if (g.length > 1) {   // limite único: total = o limite informado (o maior do grupo); usado = soma de todos os cartões
      var tot = 0, us = 0, fu = 0, proprio = usoCartao(db, cartaoId, hoje);
      g.forEach(function (x) { tot = Math.max(tot, num(x.limite_total)); var u = usoCartao(db, x.id, hoje); us += u.usado; fu += u.futuras; });
      return { compartilhado: true, grupo: g.map(function (x) { return x.id; }), chaveGrupo: chaveBanco(c0.banco), semLimite: false, total: tot, usado: r2(us), proprio: proprio.usado,
        disponivel: r2(tot - us), futuras: r2(fu), aberta: proprio.aberta, pct: tot > 0 ? Math.min(100, Math.round(us / tot * 100)) : 0 };
    }
    var u0 = usoCartao(db, cartaoId, hoje), semLimite = bool(c0.sem_limite), total = semLimite ? 0 : num(c0.limite_total);   // Leva 3.6: sem limite pré-definido
    return { semLimite: semLimite, total: total, usado: u0.usado, disponivel: r2(total - u0.usado), futuras: u0.futuras, aberta: u0.aberta, pct: total > 0 ? Math.min(100, Math.round(u0.usado / total * 100)) : 0 };
  }
  function usoCartao(db, cartaoId, hoje) {
    var c = (db.cartoes || []).find(function (x) { return x.id === cartaoId; }) || {};
    var aberta = faturaDaData(c, hoje), usado = 0, futuras = 0, porFatura = {};
    itensCartao(db, cartaoId).forEach(function (i) {
      if (datasFatura(c, i.fatura, db).vencimento <= hoje) return;          // vencida: já paga
      porFatura[i.fatura] = (porFatura[i.fatura] || 0) + i.valor;
    });
    Object.keys(porFatura).forEach(function (m) {
      var pg = pagamentoFatura(db, cartaoId, m);
      if (pg && bool(pg.paga)) return;
      usado += porFatura[m];
      if (m > aberta) futuras += porFatura[m];
    });
    return { usado: r2(usado), futuras: r2(futuras), aberta: aberta };
  }
  /** Gasto em compras por mês de fatura {"AAAA-MM": valor} — é o que vai para o campo "gastos" do Minhas Milhas. */
  function gastosPorMes(db, cartaoId) {
    var g = {};
    itensCartao(db, cartaoId).forEach(function (i) { if (i.tipo === 'compra') g[i.fatura] = r2((g[i.fatura] || 0) + i.valor); });
    return g;
  }
  /** Leva 8.3.2: cancelado (até hoje) ou inativo (guardado, sem uso) — não aparece para lançar compra */
  function cartaoForaDeUso(c, hoje) { return !!c && ((valida(c.cancelado_em) && c.cancelado_em <= (hoje || hojeISO())) || bool(c.inativo)); }
  function cartoesAtivos(db, mes) {
    return (db.cartoes || []).filter(function (c) { return vivo(c) && (!c.cancelado_em || !mes || mesDe(c.cancelado_em) >= mes || itensCartao(db, c.id).some(function (i) { return i.fatura >= mes; })); })   // cancelado com parcelas a vencer continua aparecendo
      .sort(function (a, b) { return String(a.nome).localeCompare(String(b.nome), 'pt-BR'); });
  }

  // ---------------------------------------------------------------- férias (Leva 3.2)
  /* Conferência de férias como a folha da Prefeitura faz:
     - dias trabalhados (30 − dias gozados) pagos proporcionalmente; os dias vendidos são trabalhados;
     - férias = remuneração × dias gozados / 30; 1/3 sobre 30 dias (gozados + vendidos);
     - abono pecuniário = remuneração × dias vendidos / 30, com o 1/3 dele (isento de IR);
     - previdência em duas partes (folha e férias), só sobre a base de previdência;
     - IR da folha e IR das férias (férias + 1/3) calculados separados, cada um com o desconto simplificado se for maior.
     remuneração = proventos que entram na base do IR (vencimento, quinquênio, gratificação). */
  function ferias(db, mes, o) {
    o = o || {};
    var goz = Math.max(0, Math.min(30, Math.round(num(o.gozados === undefined ? 30 : o.gozados))));
    var vend = Math.max(0, Math.min(30 - goz, Math.round(num(o.vendidos))));
    var terco30 = o.terco30 !== false, abonoTerco = o.abonoComTerco !== false;
    var h = holerite(db, mes), trab = 30 - goz;
    var trib = h.proventos.filter(function (p) { return incide(p.rubrica, 'ir') && p.rubrica.forma !== 'hora_extra'; });
    var indeniz = h.proventos.filter(function (p) { return !incide(p.rubrica, 'ir'); });
    var rem = r2(trib.reduce(function (s, p) { return s + p.valor; }, 0));
    var proporcionais = trib.map(function (p) { return { nome: p.nome + ' (' + trab + ' dias)', valor: r2(p.valor * trab / 30), id: p.id }; });
    var valFerias = r2(rem * goz / 30);
    var terco = r2(rem * (terco30 ? goz + vend : goz) / 30 / 3);
    var abono = r2(rem * vend / 30 * (abonoTerco ? 4 / 3 : 1));
    var tabPrev = h.tabPrev;
    var prevFolha = previdencia(r2(h.bases.prev * trab / 30), tabPrev), prevFerias = previdencia(r2(h.bases.prev * goz / 30), tabPrev);
    var dep = h.dependentes, pensao = h.descontos.reduce(function (s, d) { return s + (bool(d.rubrica.deduz_ir) ? d.valor : 0); }, 0);
    var rendFolha = r2(proporcionais.reduce(function (s, p) { return s + p.valor; }, 0));
    var irFolha = irpf(rendFolha, { prev: prevFolha.valor, dependentes: dep, pensao: pensao }, h.tabIR, h.tabRed);
    var irFerias = irpf(r2(valFerias + terco), { prev: prevFerias.valor, dependentes: dep }, h.tabIR, h.tabRed);
    var totIndeniz = r2(indeniz.reduce(function (s, p) { return s + p.valor; }, 0));
    var bruto = r2(rendFolha + totIndeniz + valFerias + terco + abono);
    var outros = h.outrosDescontos, consig = h.totalConsignado;
    var totDesc = r2(prevFolha.valor + prevFerias.valor + irFolha.valor + irFerias.valor + outros + consig);
    var liquido = r2(bruto - totDesc);
    var liquidoFerias = r2(valFerias + terco + abono - prevFerias.valor - irFerias.valor);
    return {
      mes: mes, gozados: goz, vendidos: vend, trabalhados: trab, remuneracao: rem,
      proventos: proporcionais.concat(indeniz.map(function (p) { return { nome: p.nome, valor: p.valor, id: p.id }; }))
        .concat([{ nome: 'Férias (' + goz + ' dias)', valor: valFerias, tipo: 'ferias' }, { nome: '1/3 de férias', valor: terco, tipo: 'terco' }])
        .concat(vend ? [{ nome: 'Abono pecuniário (' + vend + ' dias' + (abonoTerco ? ' + 1/3' : '') + ')', valor: abono, tipo: 'abono' }] : []),
      descontos: [{ nome: 'Previdência — folha', valor: prevFolha.valor, base: prevFolha.base }, { nome: 'Previdência — férias', valor: prevFerias.valor, base: prevFerias.base },
        { nome: 'IRRF — folha', valor: irFolha.valor, base: irFolha.base }, { nome: 'IRRF — férias', valor: irFerias.valor, base: irFerias.base, simplificado: irFerias.simplificado }]
        .concat(h.descontos.map(function (d) { return { nome: d.nome, valor: d.valor }; }))
        .concat(h.consignados.map(function (c) { return { nome: c.nome + ' (' + c.n + '/' + c.total + ')', valor: c.valor }; })),
      bruto: bruto, totalDescontos: totDesc, liquido: liquido, liquidoFerias: liquidoFerias,
      baseIR: r2(irFolha.base + irFerias.base), basePrev: r2(prevFolha.base + prevFerias.base),
      adiantado: r2(liquido - totIndeniz), saldoFimDoMes: totIndeniz, normal: h.liquido
    };
  }

  // ---------------------------------------------------------------- contas correntes e cheque especial (Leva 3.2)
  var IOF_PADRAO = { iof_dia: 0.0082, iof_adicional: 0.38 };
  /** Custo de usar o limite: juros (simples, pro rata dia) só depois dos dias sem juros + IOF (0,0082%/dia até 365 dias + 0,38%). */
  function custoChequeEspecial(conta, valor, dias) {
    valor = Math.max(0, num(valor)); dias = Math.max(0, Math.round(num(dias)));
    var livres = Math.max(0, Math.round(num(conta && conta.dias_sem_juros)));
    var cobrados = Math.max(0, dias - livres);
    var juros = r2(valor * num(conta && conta.juros_am) / 100 / 30 * cobrados);
    var iofDia = conta && conta.iof_dia !== '' && conta.iof_dia != null ? num(conta.iof_dia) : IOF_PADRAO.iof_dia;
    var iofAd = conta && conta.iof_adicional !== '' && conta.iof_adicional != null ? num(conta.iof_adicional) : IOF_PADRAO.iof_adicional;
    var iof = valor > 0 && dias > 0 ? r2(valor * iofDia / 100 * Math.min(dias, 365) + valor * iofAd / 100) : 0;
    var total = r2(juros + iof);
    return { valor: valor, dias: dias, diasSemJuros: Math.min(dias, livres), diasCobrados: cobrados, juros: juros, iof: iof, total: total, pct: valor > 0 ? r2(total / valor * 100) : 0 };
  }
  /** Próxima data de cobrança dos juros/IOF (dia do mês da conta). */
  function proximaCobranca(conta, hoje) {
    var d = Math.round(num(conta && conta.dia_cobranca)); if (!(d >= 1 && d <= 31)) return '';
    var m = mesDe(hoje), alvo = dataNoMes(m, d);
    return alvo > hoje ? alvo : dataNoMes(mesAdd(m, 1), d);
  }
  function diasAte(de, ate) { return Math.round((Date.UTC(+ate.slice(0, 4), +ate.slice(5, 7) - 1, +ate.slice(8, 10)) - Date.UTC(+de.slice(0, 4), +de.slice(5, 7) - 1, +de.slice(8, 10))) / 86400000); }
  /** Situação da conta: saldo informado, limite disponível e, se estiver negativa, quanto vai custar até a próxima cobrança. */
  function situacaoConta(db, conta, hoje) {
    hoje = hoje || hojeISO();
    var saldo = num(conta.saldo), lim = conta.moeda && conta.moeda !== 'BRL' ? 0 : num(conta.limite_especial), usado = saldo < 0 && (!conta.moeda || conta.moeda === 'BRL') ? -saldo : 0;
    var prox = proximaCobranca(conta, hoje), desde = valida(conta.negativo_desde) ? conta.negativo_desde : (valida(conta.saldo_em) ? conta.saldo_em : hoje);
    var custo = usado > 0 && prox ? custoChequeEspecial(conta, usado, Math.max(1, diasAte(desde, prox))) : null;
    var emprestimos = (db.emprestimos || []).filter(function (e) { return vivo(e) && e.conta_id === conta.id; });
    return { saldo: r2(saldo), limite: lim, usado: r2(usado), disponivel: r2(Math.max(0, saldo) + lim - usado), pctUso: lim > 0 ? Math.min(100, Math.round(usado / lim * 100)) : 0,
      proximaCobranca: prox, custo: custo, emprestimos: emprestimos, moedas: saldosConta(conta),
      cartoes: (db.cartoes || []).filter(function (k) { return vivo(k) && k.conta_id === conta.id; }) };
  }

  // ---------------------------------------------------------------- várias moedas (Leva 3.5)
  var MOEDAS = {
    BRL: { nome: 'Real', simbolo: 'R$' }, USD: { nome: 'Dólar americano', simbolo: 'US$' }, EUR: { nome: 'Euro', simbolo: '€' },
    GBP: { nome: 'Libra esterlina', simbolo: '£' }, CNY: { nome: 'Yuan chinês', simbolo: '¥' }, JPY: { nome: 'Iene', simbolo: '¥' },
    ARS: { nome: 'Peso argentino', simbolo: '$' }, CLP: { nome: 'Peso chileno', simbolo: '$' }, UYU: { nome: 'Peso uruguaio', simbolo: '$' },
    CAD: { nome: 'Dólar canadense', simbolo: 'C$' }, AUD: { nome: 'Dólar australiano', simbolo: 'A$' }, CHF: { nome: 'Franco suíço', simbolo: 'CHF' },
    MXN: { nome: 'Peso mexicano', simbolo: '$' }, PYG: { nome: 'Guarani', simbolo: '₲' }, COP: { nome: 'Peso colombiano', simbolo: '$' }, PEN: { nome: 'Sol peruano', simbolo: 'S/' }
  };
  var IOF_CARTAO_EXTERIOR = 3.5;   // % sobre compras no exterior com cartão (crédito, débito ou pré-pago)
  function moedaOk(m) { return /^[A-Z]{3}$/.test(String(m || '')); }
  function fmtMoeda(v, moeda) { moeda = moeda || 'BRL'; var s = (MOEDAS[moeda] || { simbolo: moeda }).simbolo; return s + ' ' + brl(v); }
  /** Cotações em reais guardadas na configuração: { USD: { valor, em, fonte } }. */
  function cotacoes(db) { return json(configObj(db.config).cotacoes, {}) || {}; }
  function cotacao(db, moeda) { if (!moeda || moeda === 'BRL') return 1; var c = cotacoes(db)[moeda]; return c ? num(c.valor) : 0; }
  function emReais(db, valor, moeda) { var c = cotacao(db, moeda); return c ? r2(num(valor) * c) : null; }
  /** Todos os saldos da conta: o principal (na moeda da conta) e os das outras moedas (conta multimoeda). */
  function saldosConta(conta) {
    var principal = { moeda: moedaOk(conta.moeda) ? conta.moeda : 'BRL', valor: r2(num(conta.saldo)), principal: true };
    var outros = (json(conta.saldos_moedas, []) || []).filter(function (x) { return x && moedaOk(x.moeda) && x.moeda !== principal.moeda; })
      .map(function (x) { return { moeda: x.moeda, valor: r2(num(x.valor)) }; }).sort(function (a, b) { return a.moeda < b.moeda ? -1 : 1; });
    return [principal].concat(outros);
  }
  /** Total das contas em reais (sem cotação, a moeda fica de fora e é avisada). */
  function totalContas(db) {
    var total = 0, semCotacao = {}, porMoeda = {};
    (db.contas || []).filter(vivo).forEach(function (c) {
      saldosConta(c).forEach(function (x) {
        porMoeda[x.moeda] = r2((porMoeda[x.moeda] || 0) + x.valor);
        var v = emReais(db, x.valor, x.moeda);
        if (v == null) semCotacao[x.moeda] = 1; else total += v;
      });
    });
    return { reais: r2(total), porMoeda: porMoeda, semCotacao: Object.keys(semCotacao).sort() };
  }
  /** Compra em moeda estrangeira: valor na moeda × cotação + IOF = valor em reais que vai para a fatura. */
  function valorCompraEmReais(valorMoeda, cot, iofPct) { return r2(num(valorMoeda) * num(cot) * (1 + num(iofPct) / 100)); }

  // ---------------------------------------------------------------- tabelas oficiais iniciais
  /* Fontes: Lei 15.191/2025 (tabela mensal desde 05/2025), Lei 15.270/2025 (redutor desde 01/2026),
     Portaria Interministerial MPS/MF 13/2026 (INSS 2026). RPPS: alíquota a conferir no holerite. */
  var TABELAS_INICIAIS = [
    { id: 'tf_irpf_2025_05', tipo: 'irpf', vigencia: '2025-05-01', obs: 'Lei 15.191/2025', dados: { faixas: [
      { ate: 2428.80, aliq: 0, deduzir: 0 }, { ate: 2826.65, aliq: 7.5, deduzir: 182.16 }, { ate: 3751.05, aliq: 15, deduzir: 394.16 },
      { ate: 4664.68, aliq: 22.5, deduzir: 675.49 }, { ate: null, aliq: 27.5, deduzir: 908.73 }], dependente: 189.59, simplificado: 607.20 } },
    { id: 'tf_red_2026_01', tipo: 'irpf_redutor', vigencia: '2026-01-01', obs: 'Lei 15.270/2025', dados: { isento_ate: 5000, reducao_max: 312.89, ate: 7350, a: 978.62, b: 0.133145 } },
    { id: 'tf_irpf_anual_2026', tipo: 'irpf_anual', vigencia: '2026-01-01', obs: 'Receita Federal · exercício 2027 (ano-calendário 2026) · Lei 15.270/2025', dados: { faixas: [
      { ate: 29145.60, aliq: 0, deduzir: 0 }, { ate: 33919.80, aliq: 7.5, deduzir: 2185.92 }, { ate: 45012.60, aliq: 15, deduzir: 4729.91 },
      { ate: 55976.16, aliq: 22.5, deduzir: 8105.85 }, { ate: null, aliq: 27.5, deduzir: 10904.66 }], dependente: 2275.08, instrucao: 3561.50, simplificado: 17640.00,
      redutor: { isento_ate: 60000, reducao_max: 2694.15, ate: 88200, a: 8429.73, b: 0.095575 } } },
    { id: 'tf_inss_2026_01', tipo: 'prev_inss', vigencia: '2026-01-01', obs: 'Portaria MPS/MF 13/2026', dados: { modo: 'progressiva', teto: 8475.55, faixas: [
      { ate: 1621.00, aliq: 7.5 }, { ate: 2902.84, aliq: 9 }, { ate: 4354.27, aliq: 12 }, { ate: 8475.55, aliq: 14 }] } },
    { id: 'tf_rpps_2020_01', tipo: 'prev_rpps', vigencia: '2020-01-01', obs: 'RioPretoPrev 14% (holerite corta os centavos)', dados: { modo: 'linear', aliquota: 14, teto: '', arred: 'truncar' } },
    { id: 'tf_sal_medio_2026', tipo: 'salarial', vigencia: '2026-01-01', obs: 'LC 815/2026 · Anexo II', dados: { nome: 'Nível Médio', refs: {
      'R-01': 3323.42, 'R-02': 3499.39, 'R-03': 3630.73, 'R-04': 3797.25, 'R-05': 3954.99, 'R-06': 4130.80, 'R-07': 4298.10, 'R-08': 4482.43,
      'R-09': 4680.45, 'R-10': 4866.49, 'R-11': 5055.97, 'R-12': 5250.57, 'R-13': 5455.39, 'R-14': 5620.97, 'R-15': 5863.35 } } }
  ];
  var NOMES_TABELAS = { salarial: 'Tabela salarial', irpf: 'IRPF · tabela mensal', irpf_redutor: 'IRPF · redutor', prev_rpps: 'Previdência · RPPS', prev_inss: 'Previdência · INSS' };

  /* ---------------- Leva 4: categorias, pessoas ("o que me devem") e importação de faturas ---------------- */
  var CATEGORIAS_PADRAO = [
    ['alimentacao', 'Alimentação', '#C8803A'], ['mercado', 'Mercado', '#5E8C3A'], ['restaurante', 'Restaurante e delivery', '#B5523B'], ['transporte', 'Transporte', '#3C6E9E'], ['transporte-tag', 'Pedágio, tag e estacionamento', '#3C6E9E', 'cat-transporte'], ['transporte-app', 'Aplicativos de transporte', '#3C6E9E', 'cat-transporte'],
    ['combustivel', 'Combustível', '#4F5D75'], ['saude', 'Saúde', '#2E8B7A'], ['academia', 'Academia e esporte', '#3F7F4F'], ['farmacia', 'Farmácia', '#3A9E8F'], ['casa', 'Casa', '#8A6D3B'], ['contas', 'Contas e serviços', '#6B6B9E'],
    ['assinaturas', 'Assinaturas', '#7A5C99'], ['educacao', 'Educação', '#2F7EA8'], ['lazer', 'Lazer', '#C2577E'], ['viagem', 'Viagem', '#1F8A9E'], ['clubes', 'Clubes de pontos e milhas', '#2A6F8F'], ['vestuario', 'Vestuário', '#A0522D'],
    ['presentes', 'Presentes', '#C76B98'], ['pets', 'Pets', '#8B7D3A'], ['trabalho', 'Trabalho/escritório', '#556B2F'], ['beleza', 'Beleza e cuidados', '#B0609A'],
    ['apostas', 'Apostas e loterias', '#6E5A2E'], ['maquininha', 'Empréstimo de maquininha', '#9E4F3A'], ['anuidades', 'Anuidades de cartão', '#8E4A6E'], ['tarifas', 'Tarifas e juros', '#9E3A3A'], ['cashback', 'Cashback e bônus', '#3A8E5C'], ['outros', 'Outros', '#7D7D7D']
  ].map(function (x, i) { return { id: 'cat-' + x[0], nome: x[1], cor: x[2], ordem: i + 1, pai_id: x[3] || '' }; });
  /* Palavras que já dão uma boa primeira sugestão (depois o app aprende com as correções). */
  var DICAS_CATEGORIA = [
    [/\b(MP ?\*? ?ELITE|MP ?\*? ?MADAME)\b/, 'maquininha'],
    [/LOTERI|APOSTA|\bBET|MEGA ?SENA|LOTOFACIL|QUINA\b/, 'apostas'],
    [/CLUBE ?LI|LIVELO|CLUBE AZUL|AZUL FIDELIDADE|CLUBE SMILES|SMILES|LATAM ?PASS|ALL PLUS|ACCOR\* ?ALL|ESFERA|TUDOAZUL/, 'clubes'],
    [/CASHBACK|SUA ROTINA|BONIFICA|BONUS|PREMIACAO/, 'cashback'],
    [/AUTO ?POSTO|POSTO |COMBUST|SHELL|IPIRANGA|PETROBRAS|\bBR MANIA/, 'combustivel'],
    [/PAO DE ACUCAR|SUPERMERC|MERCADO(?!LIVRE| ?PAGO)|ATACAD|ASSAI|CARREFOUR|DIA BRASIL|SAVEGNAGO|TAUSTE|MUFFATO|HORTIFRUTI|SACOLAO/, 'mercado'],
    [/IFOOD|IFD |RESTAUR|LANCHON|OUTBACK|GRILL|ESFIHA|PIZZ|BURGER|BAR\b|ESPETO|SORVET|GELAT|CHIQUINHO|PADARIA|PAES|CONFEIT|BACIO|CAFE|BEER|CHOPP|FRANGO/, 'restaurante'],
    [/DROGA|FARMA|DROGASIL|PAGUE MENOS|RAIA/, 'farmacia'],
    [/HOTEL|NOVOTEL|MERCURE|IBIS|PULLMAN|ACCOR|AIRBNB|BOOKING|LINHAS A|AZUL |GOL |LATAM|TRIPCOM|HERTZ|LOCALIZA|MOVIDA|DECOLAR/, 'viagem'],
    [/CONECTC|CONECTCAR|SEM PARAR|VELOE|TAGGY|PEDAGIO|ESTACION|ESTAPAR|INDIGO/, 'transporte-tag'],
    [/99APP|99 APP|UBER|CABIFY/, 'transporte-app'],
    [/SWIFT/, 'transporte'],
    [/SPOTIFY|NETFLIX|CHATGPT|OPENAI|MICROSOFT|GOOGLE|APPLE\.COM|AMAZON PRIME|DISNEY|YOUTUBE|MELIMAIS|DERMACLUB/, 'assinaturas'],
    [/CINE|CINEPOLIS|TEATRO|EVENTIM|TICKET|INGRESSO|MUSEU|SHOW/, 'lazer'],
    [/CLARO|VIVO|\bTIM\b|OI |NET PGT|CPFL|SABESP|ENERGIA|SEGURO|BRADESCO AUTO|SERASA/, 'contas'],
    [/LEROY|TINTAS|CASAS BAHIA|MAGALU|UTILAR|MADEIR|CONSTRU|ELETRO/, 'casa'],
    [/BLUEFIT|SMARTFIT|ACADEMIA|CROSSFIT|PILATES|NATACAO/, 'academia'],
    [/CLINICA|LABORAT|HOSPITAL|ODONTO|MEDIC[OA]|UNIMED|HAPVIDA|AMIL|PSICOLOG|FISIOTER|DIAGNOST|EXAME/, 'saude'],
    [/RENNER|RIACHUELO|C&A|ZARA|VANS|UNDER ?ARMO|LE LIS|NIKE|CENTAURO|LOJAO/, 'vestuario'],
    [/BELEZA|BOTICARIO|NATURA|SEPHORA|LOCCITANE|GRANADO|JULERIAQUE|ADCOS|PERFUM|GAULTI|SALAO/, 'beleza'],
    [/ENCARGO|IOF|JUROS|TARIFA|CUSTO TRANS/, 'tarifas']
  ];
  function chaveLoja(desc) {
    return String(desc || '').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/^(MP|EC|PG|PAG|DL|EBN|PPRO|NET PGT|IFD|MERCHANT)\s*\*\s*/, '').replace(/\*/g, ' ')
      .replace(/\d+/g, ' ').replace(/[^A-Z ]/g, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 2).join(' ');
  }
  function categorias(db) {
    var l = (db.categorias || []).filter(vivo);
    if (!l.length) l = CATEGORIAS_PADRAO.slice();
    // Leva 8.5: ordem alfabética (sem ligar para acento/maiúscula); "Outros" sempre por último
    var ord = function (a, b) { var oa = /^outr[oa]s?\b/.test(chaveNomeCat(a.nome)) ? 1 : 0, ob = /^outr[oa]s?\b/.test(chaveNomeCat(b.nome)) ? 1 : 0;
      return oa - ob || chaveNomeCat(a.nome).localeCompare(chaveNomeCat(b.nome), 'pt-BR') || String(a.id).localeCompare(String(b.id)); };
    var ids = {}; l.forEach(function (c) { ids[c.id] = c; });
    var raiz = l.filter(function (c) { return !c.pai_id || !ids[c.pai_id]; }).sort(ord), out = [];
    // Leva 4.4: subcategorias logo abaixo da categoria (ex.: Telecomunicação › Celular)
    raiz.forEach(function (c) { out.push(c); l.filter(function (f) { return f.pai_id === c.id; }).sort(ord).forEach(function (f) { out.push(Object.assign({}, f, { sub: true, nomeCompleto: c.nome + ' › ' + f.nome, cor: f.cor || c.cor })); }); });
    return out;
  }
  /* Leva 8.5: nomes iguais (sem acento, maiúscula ou espaço sobrando) não se repetem no mesmo nível */
  function chaveNomeCat(n) { return String(n || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }
  /** A categoria que já tem esse nome no mesmo nível (principal × principal, ou irmãs dentro da mesma mãe); também barra a sub com o nome da mãe. */
  function categoriaDuplicada(db, nome, paiId, id) {
    var k = chaveNomeCat(nome); if (!k) return null; paiId = paiId || '';
    var l = (db.categorias || []).filter(vivo); if (!l.length) l = CATEGORIAS_PADRAO.slice();
    if (paiId) { var mae = l.find(function (c) { return c.id === paiId; }); if (mae && chaveNomeCat(mae.nome) === k) return mae; }
    return l.find(function (c) { return c.id !== id && (c.pai_id || '') === paiId && chaveNomeCat(c.nome) === k; }) || null;
  }
  var TABELAS_COM_CATEGORIA = ['compras', 'despesas', 'movimentos', 'regras', 'boloes', 'rodizios', 'recorrentes', 'contas_pagar'];
  /** Quantos lançamentos/regras usam a categoria. */
  function usosCategoria(db, id) { var n = 0; TABELAS_COM_CATEGORIA.forEach(function (t) { (db[t] || []).forEach(function (r) { if (vivo(r) && r.categoria_id === id) n++; }); }); return n; }
  /** Grupos de categorias já cadastradas em duplicidade (mesmo nível). A primeira de cada grupo é a que fica (a mais usada). */
  function categoriasDuplicadas(db) {
    var g = {}; (db.categorias || []).filter(vivo).forEach(function (c) { var k = (c.pai_id || '') + '|' + chaveNomeCat(c.nome); (g[k] = g[k] || []).push(c); });
    return Object.keys(g).filter(function (k) { return g[k].length > 1; }).map(function (k) {
      return g[k].map(function (c) { return { cat: c, usos: usosCategoria(db, c.id) }; }).sort(function (a, b) { return b.usos - a.usos || String(a.cat.id).localeCompare(String(b.cat.id)); });
    }).sort(function (a, b) { return String(a[0].cat.nome).localeCompare(String(b[0].cat.nome), 'pt-BR'); });
  }
  /** O que gravar para juntar "sai" em "fica": lançamentos e regras trocam de categoria, subcategorias mudam de mãe, o teto passa se "fica" não tiver, e "sai" é excluída. */
  function juntarCategorias(db, ficaId, saiId) {
    var ops = [], fica = (db.categorias || []).find(function (c) { return c.id === ficaId; }), sai = (db.categorias || []).find(function (c) { return c.id === saiId; });
    if (!fica || !sai || ficaId === saiId) return ops;
    TABELAS_COM_CATEGORIA.forEach(function (t) { (db[t] || []).forEach(function (r) { if (vivo(r) && r.categoria_id === saiId) ops.push({ tabela: t, registro: { id: r.id, categoria_id: ficaId } }); }); });
    (db.categorias || []).forEach(function (c) { if (vivo(c) && c.pai_id === saiId) ops.push({ tabela: 'categorias', registro: { id: c.id, pai_id: ficaId } }); });
    if (!num(fica.teto) && num(sai.teto)) ops.push({ tabela: 'categorias', registro: { id: ficaId, teto: sai.teto } });
    var nota = function (n) { n = String(n || '').trim(); return (/^[A-ZÀ-Ý]/.test(n) ? 2 : 0) + (/[à-ÿ]/.test(n) ? 1 : 0) - (n !== String(n).replace(/\s+/g, ' ') ? 1 : 0); };
    if (nota(sai.nome) > nota(fica.nome)) ops.push({ tabela: 'categorias', registro: { id: ficaId, nome: String(sai.nome).trim() } });   // fica o nome mais bem escrito
    ops.push({ tabela: 'categorias', registro: { id: saiId, excluido: true } });
    return ops;
  }
  /** Categoria principal (a "mãe") de uma categoria ou subcategoria. */
  function raizCategoria(db, id) { var c = (db.categorias || []).find(function (x) { return x.id === id && vivo(x); }); return c && c.pai_id ? c.pai_id : id; }
  /** Sugestão de categoria (e de pessoa): primeiro o que você já corrigiu, depois as dicas. */
  function sugerir(db, desc, tipo) {
    if (tipo === 'saldo') return { categoria_id: '', pessoa_id: '', fonte: 'tipo' };   // dívida da fatura anterior: não é gasto novo (já foi classificado lá)
    if (tipo === 'anuidade' || /\bANUIDADE/i.test(String(desc || ''))) return { categoria_id: 'cat-anuidades', pessoa_id: '', fonte: 'tipo' };
    if (tipo === 'encargo') return { categoria_id: 'cat-tarifas', pessoa_id: '', fonte: 'tipo' };
    var k = chaveLoja(desc), r = (db.regras || []).filter(vivo).find(function (x) { return x.loja === k; });
    if (r) return { categoria_id: r.categoria_id || '', pessoa_id: r.pessoa_id || '', fantasia: r.fantasia || '', ir_tipo: r.ir_tipo || '', ir_prestador: r.ir_prestador || '', ir_doc: r.ir_doc || '', fonte: 'aprendido' };
    var u = String(desc || '').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    for (var i = 0; i < DICAS_CATEGORIA.length; i++) if (DICAS_CATEGORIA[i][0].test(u)) return { categoria_id: 'cat-' + DICAS_CATEGORIA[i][1], pessoa_id: '', fonte: 'dica' };
    return { categoria_id: '', pessoa_id: '', fonte: '' };
  }
  /** Chave de uma compra importada: igual em todas as faturas em que a parcela aparece (não importa duas vezes). */
  function chaveCompra(cartaoId, it, ordem) {
    return [cartaoId, it.data || '', String(it.descricao || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 24), num(it.de) || 1, Math.round(num(it.valor) * 100), ordem || 1].join('|');
  }
  /** Transforma a leitura da fatura em compras para gravar. escolhas[i] = { ignorar, categoria_id, pessoa_id, pessoa_pct }.
      Devolve { novas, repetidas }: "repetidas" são linhas que já estão no app (fatura importada de novo, ou parcela já prevista). */
  function compraDaImportacao(db, cartaoId, leitura, escolhas, idNovo) {
    var existentes = {}, conta = {}, novas = [], repetidas = [];
    (db.compras || []).forEach(function (k) { if (vivo(k) && k.chave) existentes[k.chave] = k; });
    (leitura.itens || []).forEach(function (it, i) {
      var e = (escolhas && escolhas[i]) || {};
      if (e.ignorar) return;
      var base = chaveCompra(cartaoId, it, 0); conta[base] = (conta[base] || 0) + 1;
      var ch = chaveCompra(cartaoId, it, conta[base]);
      if (existentes[ch]) {
        var k0 = existentes[ch], noApp = (itensCartao(db, k0.cartao_id).filter(function (x) { return x.id === k0.id && x.fatura === leitura.mes; })[0] || {}).valor;
        repetidas.push({ i: i, compra: k0, noApp: noApp == null ? null : noApp, confere: noApp != null && Math.abs(noApp - num(it.valor)) < 0.015 }); return;
      }
      var n = Math.max(1, num(it.n) || 1), de = Math.max(n, num(it.de) || 1), rest = it.tipo === 'compra' ? de - n + 1 : 1;
      var total = r2(num(it.valor) * rest), rat = rateioValido(e.rateio, Math.abs(num(it.valor)), rest), pct = e.pessoa_id ? (e.pessoa_pct == null || e.pessoa_pct === '' ? 100 : num(e.pessoa_pct)) : 0;
      // Leva 4.4: mais de uma pessoa — e.extras = [{ pessoa_id, valor }] (valor da linha, uma parcela)
      var sinal = total < 0 ? -1 : 1, div = [];
      if (e.pessoa_id) div.push({ pessoa_id: e.pessoa_id, valor: r2(total * pct / 100) });
      (e.extras || []).forEach(function (x) { if (x && x.pessoa_id && num(x.valor) > 0) div.push({ pessoa_id: x.pessoa_id, valor: r2(sinal * Math.min(Math.abs(num(x.valor)), Math.abs(num(it.valor))) * rest) }); });
      var somaDiv = r2(div.reduce(function (s0, x) { return s0 + x.valor; }, 0));
      novas.push({ id: idNovo ? idNovo() : 'imp-' + i, data: it.data, descricao: it.descricao, valor: total, parcelas: rest, cartao_id: cartaoId, origem: 'importacao',
        fatura_mes: leitura.mes, parcela_ini: rest > 1 || de > 1 ? n : 1, parcela_total: rest > 1 || de > 1 ? de : 1, tipo: it.tipo || 'compra',
        ir_tipo: e.ir_tipo || '', ir_cat: e.ir_tipo && rat && e.ir_cat !== 'tudo' ? (e.ir_cat && rat.some(function (p) { return p.categoria_id === e.ir_cat; }) ? e.ir_cat : ((e.rateio || [])[0] || {}).categoria_id || '') : '', ir_prestador: e.ir_tipo ? e.ir_prestador || '' : '', ir_doc: e.ir_tipo ? e.ir_doc || '' : '', ir_beneficiario: e.ir_tipo ? e.ir_beneficiario || '' : '',
        categoria_id: rat ? rat[0].categoria_id : (e.categoria_id || ''), rateio: rat ? JSON.stringify(rat) : '', pessoa_id: div.length ? div[0].pessoa_id : '', pessoa_valor: div.length ? somaDiv : '', divisao: div.length > 1 ? JSON.stringify(div) : '', fantasia: String(e.fantasia || '').trim(), chave: ch, final: it.final || '', obs: String(e.obs || '').trim(),
        moeda: it.moeda || '', valor_moeda: it.valor_moeda ? r2(it.valor_moeda * rest) : '', cotacao: it.cotacao || '' });
    });
    return { novas: novas, repetidas: repetidas };
  }
  /** Leva 4.1: uma compra dividida em categorias. partes = [{ categoria_id, valor }] com valores da linha (uma parcela);
      devolve as partes no total do registro (× parcelas), a maior primeiro, somando exatamente; null se não for divisão. */
  function rateioValido(partes, base, vezes) {
    var ps = (partes || []).filter(function (p) { return p && p.categoria_id && num(p.valor) > 0; });
    if (ps.length < 2) return null;
    vezes = vezes || 1;
    var out = ps.map(function (p) { return { categoria_id: p.categoria_id, valor: r2(num(p.valor) * vezes) }; });
    var soma = out.reduce(function (s0, p) { return s0 + p.valor; }, 0), alvo = r2(num(base) * vezes);
    if (alvo > 0 && Math.abs(soma - alvo) > 0.009) out[out.length - 1].valor = r2(out[out.length - 1].valor + alvo - soma);   // o que sobrar fica na última parte
    return out.sort(function (a, b) { return b.valor - a.valor; });
  }
  function rateioDe(k) { if (!k || !k.rateio) return null; try { var r = typeof k.rateio === 'string' ? JSON.parse(k.rateio) : k.rateio; return r && r.length > 1 ? r : null; } catch (e) { return null; } }
  /** Leva 12: conta dividida em itens (Celular, Internet, TV). itens = [{ nome, categoria_id, valor }].
      Ajusta os valores ao total realmente cobrado, na mesma proporção, somando exatamente. */
  function itensNoTotal(itens, total) {
    var l = [];
    try { l = typeof itens === 'string' ? JSON.parse(itens || '[]') : itens || []; } catch (e) { l = []; }
    l = l.filter(function (p) { return p && num(p.valor) > 0; });
    var soma = l.reduce(function (s0, p) { return s0 + num(p.valor); }, 0); if (l.length < 2) return [];
    var usado = 0;
    return l.map(function (p, i) { var v = i === l.length - 1 ? r2(total - usado) : r2(total * num(p.valor) / soma); usado = r2(usado + v); return { nome: String(p.nome || ''), categoria_id: p.categoria_id || '', valor: v }; });
  }
  /** categoria_id, rateio e observação de um lançamento feito a partir de itens */
  function divisaoDeItens(itens, total, catPadrao) {
    var l = itensNoTotal(itens, total), porCat = {}, ordem = [];
    l.forEach(function (p) { var c = p.categoria_id || catPadrao || ''; if (porCat[c] == null) { porCat[c] = 0; ordem.push(c); } porCat[c] = r2(porCat[c] + p.valor); });
    var partes = ordem.map(function (c) { return { categoria_id: c, valor: porCat[c] }; }).sort(function (a, b) { return b.valor - a.valor; });
    return { categoria_id: partes.length ? partes[0].categoria_id : catPadrao || '', rateio: partes.length > 1 ? JSON.stringify(partes) : '',
      obs: l.map(function (p) { return p.nome + ' ' + p.valor.toFixed(2).replace('.', ','); }).join(' · ') };
  }
  /** Leva 4.4: partes de cada pessoa numa compra (divisao JSON, ou a pessoa única). Valores no total do registro. */
  function partesPessoas(k) {
    if (k && k.divisao) { try { var d = typeof k.divisao === 'string' ? JSON.parse(k.divisao) : k.divisao; if (d && d.length) return d.filter(function (x) { return x && x.pessoa_id && num(x.valor); }); } catch (e) {} }
    return k && k.pessoa_id && num(k.pessoa_valor) ? [{ pessoa_id: k.pessoa_id, valor: num(k.pessoa_valor) }] : [];
  }
  /** Quanto cada pessoa te deve: a parte dela em cada parcela (vence junto com a fatura), mais o que você emprestou, menos o que ela pagou. */
  function devedores(db, hoje) {
    hoje = hoje || hojeISO();
    var ps = {};
    (db.pessoas || []).filter(vivo).forEach(function (p) { ps[p.id] = { pessoa: p, itens: [], lancamentos: [], vencido: 0, aVencer: 0, recebido: 0, emprestado: 0 }; });
    (db.cartoes || []).forEach(function (c) {
      itensCartao(db, c.id).forEach(function (i) {
        var k = i.compra; if (!k || !k.pessoa_id) return;
        partesPessoas(k).forEach(function (pp) {
          if (!ps[pp.pessoa_id]) return;
          var v = parcelas(num(pp.valor), k.parcelas)[i.n - (num(k.parcela_ini) || 1)] || 0;
          if (!v) return;
          var venc = datasFatura(c, i.fatura, db).vencimento, item = { compra: k, cartao: c, n: i.n, total: i.total, fatura: i.fatura, vencimento: venc, valor: v, vencido: venc <= hoje };
          ps[pp.pessoa_id].itens.push(item);
          if (item.vencido) ps[pp.pessoa_id].vencido += v; else ps[pp.pessoa_id].aVencer += v;
        });
      });
    });
    // Leva 4.3: saldo anterior ao início do controle (positivo = ela te devia; negativo = você devia a ela)
    var base = dataBase(db), vespera = base ? diaAnterior(base + '-01') : '';
    var lancs = [];
    (db.pessoa_lanc || []).filter(vivo).forEach(function (l) { lancs = lancs.concat(parcelasEmprestimo(l)); });   // Leva 5.2: empréstimo em parcelas
    Object.keys(ps).forEach(function (id) {
      var si = num(ps[id].pessoa.saldo_inicial);
      if (si) lancs.push({ id: 'saldo-inicial-' + id, pessoa_id: id, data: ps[id].pessoa.saldo_inicial_em || vespera || '2000-01-01', tipo: si > 0 ? 'emprestei' : 'recebi', valor: Math.abs(si), obs: 'Saldo anterior' + (ps[id].pessoa.saldo_inicial_obs ? ' · ' + ps[id].pessoa.saldo_inicial_obs : ''), inicial: true });
    });
    // Leva 5.2: bolão — a cota combinada é o que a pessoa deve; o PIX dela no bolão abate
    (db.boloes || []).filter(vivo).forEach(function (b) {
      var parts = participantesBolao(b), quem = {};
      parts.forEach(function (pp) { quem[pp.pessoa_id] = 1; if (pp.valor > 0) lancs.push({ id: 'bolao-' + b.id + '-' + pp.pessoa_id, pessoa_id: pp.pessoa_id, data: b.data || '2000-01-01', tipo: 'emprestei', valor: pp.valor, obs: 'Bolão · ' + (b.nome || ''), bolao: b.id }); });
      (db.movimentos || []).forEach(function (m) { if (vivo(m) && m.tipo === 'bolao' && m.bolao_id === b.id && m.pessoa_id && quem[m.pessoa_id] && num(m.valor) > 0) lancs.push({ id: 'bolao-mv-' + m.id, pessoa_id: m.pessoa_id, data: m.data, tipo: 'recebi', valor: valorMovBRL(db, m), obs: 'Bolão · ' + (b.nome || ''), bolao: b.id }); });
    });
    lancs.forEach(function (l) {
      var p = ps[l.pessoa_id]; if (!p) return;
      p.lancamentos.push(l);
      if (l.tipo === 'emprestei') { if (String(l.data) <= hoje) p.vencido += num(l.valor); else p.aVencer += num(l.valor); p.emprestado += num(l.valor); }
      else { p.recebido += num(l.valor); if (l.tipo === 'perdoei') p.perdoado = r2((p.perdoado || 0) + num(l.valor)); }   // Leva 6: "dei de presente" abate como pagamento
    });
    return Object.keys(ps).map(function (id) {
      var p = ps[id];
      p.itens.sort(function (a, b) { return a.vencimento < b.vencimento ? -1 : a.vencimento > b.vencimento ? 1 : String(a.compra.descricao).localeCompare(String(b.compra.descricao)); });
      p.lancamentos.sort(function (a, b) { return String(a.data) < String(b.data) ? -1 : 1; });
      p.vencido = r2(p.vencido); p.aVencer = r2(p.aVencer); p.recebido = r2(p.recebido); p.emprestado = r2(p.emprestado);
      p.saldo = r2(p.vencido - p.recebido); p.total = r2(p.vencido + p.aVencer - p.recebido);
      return p;
    }).sort(function (a, b) { return String(a.pessoa.nome).localeCompare(String(b.pessoa.nome), 'pt-BR'); });
  }
  /** Leva 4.1: pontos/milhas estimados de uma fatura = compras do mês (sem encargos, anuidade e saldo anterior; estornos descontam)
      ÷ cotação do dólar × pontos por dólar do cartão. Para conferir com o que o programa creditou. */
  function pontosFatura(db, cartaoId, mes, hoje) {
    var c = (db.cartoes || []).find(function (x) { return x.id === cartaoId; }) || {}, pts = num(c.pts_por_dolar);
    var f = fatura(db, cartaoId, mes, hoje), base = 0;
    f.itens.forEach(function (i) { var t = i.compra && i.compra.tipo; if (i.tipo === 'compra' && t !== 'encargo' && t !== 'anuidade' && t !== 'saldo') base += i.valor; });
    base = r2(Math.max(0, base));
    var usd = num(c.cotacao_pontos) || cotacao(db, 'USD'), pg = pagamentoFatura(db, cartaoId, mes);
    var est = pts > 0 && usd > 0 ? Math.floor(base / usd * pts) : null, cred = pg && pg.pontos_creditados !== '' && pg.pontos_creditados != null ? num(pg.pontos_creditados) : null;
    return { base: base, cotacao: usd || null, pts: pts, estimados: est, creditados: cred, diferenca: est != null && cred != null ? cred - est : null };
  }
  /** Leva 4.3: mês em que o controle começou (config "data_base", AAAA-MM). */
  function dataBase(db) { var c = configObj(db.config || []); return /^\d{4}-\d{2}$/.test(String(c.data_base || '')) ? String(c.data_base) : ''; }
  function diaAnterior(d) { var x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() - 1); return x.getFullYear() + '-' + pad(x.getMonth() + 1) + '-' + pad(x.getDate()); }
  /** Leva 4.1: cobrança do mês para uma pessoa — o que vence no mês (fatura que vence nele), o resíduo dos meses
      anteriores ainda não pago (positivo = ela deve; negativo = pagou a mais) e o que ela pagou no mês. */
  function cobrancaMes(db, pessoaId, mes, hoje) {
    var d = devedores(db, hoje).find(function (x) { return x.pessoa.id === pessoaId; });
    if (!d) return null;
    var ini = mes + '-01', anterior = 0, doMes = [], emprestimos = [], recebidos = [], futuro = 0, totalMes = 0, recebidoMes = 0;
    d.itens.forEach(function (i) {
      if (i.fatura < mes) anterior += i.valor;
      else if (i.fatura === mes) { doMes.push(i); totalMes += i.valor; }
      else futuro += i.valor;
    });
    d.lancamentos.forEach(function (l) {
      var m = String(l.data).slice(0, 7), v = num(l.valor);
      if (l.tipo === 'emprestei') { if (m < mes) anterior += v; else if (m === mes) { emprestimos.push(l); totalMes += v; } else futuro += v; }
      else { if (String(l.data) < ini) anterior -= v; else if (m === mes) { recebidos.push(l); recebidoMes += v; } }
    });
    var porCartao = {}, ordem = [];
    doMes.forEach(function (i) { var k = i.cartao.id; if (!porCartao[k]) { porCartao[k] = { cartao: i.cartao, vencimento: i.vencimento, itens: [], total: 0 }; ordem.push(k); } porCartao[k].itens.push(i); porCartao[k].total += i.valor; });
    var grupos = ordem.map(function (k) { var g = porCartao[k]; g.total = r2(g.total); g.itens.sort(function (a, b) { return String(a.compra.data) < String(b.compra.data) ? -1 : String(a.compra.data) > String(b.compra.data) ? 1 : String(a.compra.descricao).localeCompare(String(b.compra.descricao)); }); return g; })
      .sort(function (a, b) { return a.vencimento < b.vencimento ? -1 : a.vencimento > b.vencimento ? 1 : String(a.cartao.nome).localeCompare(String(b.cartao.nome), 'pt-BR'); });
    anterior = r2(anterior); totalMes = r2(totalMes); recebidoMes = r2(recebidoMes);
    var meses = {}; d.itens.forEach(function (i) { meses[i.fatura] = 1; }); d.lancamentos.forEach(function (l) { meses[String(l.data).slice(0, 7)] = 1; });
    var prox = {}; d.itens.forEach(function (i) { if (i.fatura > mes) prox[i.fatura] = r2((prox[i.fatura] || 0) + i.valor); });
    var proximos = Object.keys(prox).sort().slice(0, 6).map(function (m) { return { mes: m, valor: prox[m] }; });
    return { pessoa: d.pessoa, mes: mes, anterior: anterior, grupos: grupos, proximos: proximos, emprestimos: emprestimos, recebidos: recebidos, totalMes: totalMes, recebidoMes: recebidoMes,
      aPagar: r2(anterior + totalMes - recebidoMes), futuro: r2(futuro), meses: Object.keys(meses).sort() };
  }
  /** Gasto por categoria numa fatura/mês (sem as partes de outras pessoas). */
  function gastosPorCategoria(db, mes) {
    var g = {};
    (db.cartoes || []).forEach(function (c) {
      itensCartao(db, c.id).forEach(function (i) {
        if (i.fatura !== mes || !i.compra || i.compra.tipo === 'saldo') return;   // saldo não pago da fatura anterior não conta de novo
        var k = i.compra, meu = i.valor;
        if (k.pessoa_id && num(k.pessoa_valor)) { var p = parcelas(num(k.pessoa_valor), k.parcelas)[i.n - (num(k.parcela_ini) || 1)] || 0; meu = r2(meu - p); }
        var rt = rateioDe(k);
        if (rt) { var sm = rt.reduce(function (s0, p) { return s0 + num(p.valor); }, 0) || 1; rt.forEach(function (p) { g[p.categoria_id] = r2((g[p.categoria_id] || 0) + meu * num(p.valor) / sm); }); return; }
        var cat = k.categoria_id || ''; g[cat] = r2((g[cat] || 0) + meu);
      });
    });
    (db.despesas || []).filter(vivo).forEach(function (d) { if (String(d.data).slice(0, 7) === mes) { var cat = d.categoria_id || ''; g[cat] = r2((g[cat] || 0) + num(d.valor)); } });   // Leva 4.2: pagas fora do cartão
    (db.pessoa_lanc || []).filter(vivo).forEach(function (l) { if (l.tipo === 'perdoei' && String(l.data).slice(0, 7) === mes) { var cat = l.categoria_id || 'cat-presentes'; g[cat] = r2((g[cat] || 0) + num(l.valor)); } });   // Leva 6: o que você não cobrou vira gasto seu (presente/ajuda)
    (db.movimentos || []).filter(vivo).forEach(function (m) { if ((m.tipo === 'gasto' || m.tipo === 'bolao' || (m.tipo === 'estorno' && m.categoria_id)) && String(m.data).slice(0, 7) === mes) { var cat = m.tipo === 'bolao' ? catBolao(db, m.bolao_id) : m.categoria_id || ''; g[cat] = r2((g[cat] || 0) - valorMovBRL(db, m)); } });   // Leva 5: extrato
    return g;
  }

  /* ---------------- Leva 8: freio de gastos — teto por mês em cada categoria principal ---------------- */
  /** [{ cat, teto, gasto, resta, pct, nivel: ok | perto | estourou }] das categorias com teto, no mês (o mesmo mês das faturas). */
  function freioMes(db, mes, extra) {
    var g0 = gastosPorCategoria(db, mes), g = {};
    Object.keys(g0).forEach(function (k) { var r0 = k ? raizCategoria(db, k) : ''; g[r0] = r2((g[r0] || 0) + g0[k]); });
    if (extra) Object.keys(extra).forEach(function (k) { var r0 = k ? raizCategoria(db, k) : ''; g[r0] = r2((g[r0] || 0) + extra[k]); });
    return (db.categorias || []).filter(function (c) { return vivo(c) && !c.pai_id && num(c.teto) > 0; }).map(function (c) {
      var teto = num(c.teto), gasto = Math.max(0, g[c.id] || 0), pct = Math.round(gasto / teto * 100);
      return { cat: c, teto: teto, gasto: r2(gasto), resta: r2(teto - gasto), pct: pct, nivel: gasto > teto + 0.004 ? 'estourou' : pct >= 80 ? 'perto' : 'ok' };
    }).sort(function (a, b) { return b.pct - a.pct || String(a.cat.nome).localeCompare(String(b.cat.nome), 'pt-BR'); });
  }
  /** Como uma compra nova mexe no teto: a parcela de cada fatura entra na categoria (principal) daquele mês. */
  function freioDaCompra(db, catId, mesFatura, valor, nParcelas) {
    var raiz = catId ? raizCategoria(db, catId) : '', c = (db.categorias || []).find(function (x) { return x.id === raiz && vivo(x); });
    if (!c || !(num(c.teto) > 0) || !(num(valor) > 0)) return null;
    var ps = parcelas(num(valor), Math.max(1, num(nParcelas) || 1)), meses = [];
    for (var i = 0; i < ps.length && i < 12; i++) {
      var m = mesAdd(mesFatura, i), extra = {}; extra[raiz] = ps[i];
      var f = freioMes(db, m, extra).find(function (x) { return x.cat.id === raiz; });
      meses.push({ mes: m, parcela: ps[i], gasto: f.gasto, teto: f.teto, resta: f.resta, nivel: f.nivel });
    }
    return { cat: c, meses: meses, estoura: meses.filter(function (x) { return x.nivel === 'estourou'; }).length };
  }

  /* ---------------- Leva 8.1: plano para sair das dívidas ---------------- */
  /** Simula mês a mês. Cada dívida paga a parcela de sempre; o "extra" vai para a dívida-alvo (juros mais alto primeiro, ou
      menor saldo primeiro); quando uma acaba, a parcela dela passa a ajudar a próxima (bola de neve).
      Sem extra e sem bola de neve = como está hoje. opts: { extra, ordem: 'juros' | 'saldo', fora: {id: true} } */
  function dividasParaPlano(db, mes) {
    var l = [];
    (db.emprestimos || []).filter(vivo).forEach(function (e) {
      if (e.primeira && mesDe(e.primeira) > mes) return;
      var s0 = situacaoEmprestimo(e, mes); if (s0.quitado || s0.saldo <= 0.005) return;
      l.push({ id: e.id, origem: 'emprestimo', nome: e.credor || TIPOS_EMP[e.tipo] || 'Empréstimo', tipo: e.tipo || 'outro', saldo: s0.saldo, taxa: s0.taxa, taxaConhecida: s0.taxa > 0, parcela: num(e.parcela_valor), quitacao: s0.quitacao });
    });
    dividasCartao(db, mes).forEach(function (x) {
      var t = num(x.compra.taxa_am);
      l.push({ id: x.id, origem: 'cartao', nome: x.nome, tipo: 'maquininha', saldo: x.saldo, taxa: t, taxaConhecida: t > 0, parcela: x.parcela, quitacao: x.quitacao });
    });
    (db.contas || []).filter(vivo).forEach(function (c) {
      if (c.moeda && c.moeda !== 'BRL') return;
      var sd = num(c.saldo); if (sd >= -0.005) return;
      l.push({ id: 'conta:' + c.id, origem: 'conta', nome: 'Cheque especial · ' + (c.apelido || c.banco), tipo: 'cheque', saldo: r2(-sd), taxa: num(c.juros_am), taxaConhecida: num(c.juros_am) > 0, parcela: 0, quitacao: '' });
    });
    return l.filter(function (x) { return x.saldo > 0.005; });
  }
  function simularDividas(lista, mes, extra, ordem, fora, bolaDeNeve) {
    var ds = lista.map(function (x) { return { x: x, b: x.saldo, juros: 0, fim: '', i: num(x.taxa) / 100 }; });
    var livres = 0, m = mes, k;
    for (k = 1; k <= 360 && ds.some(function (d) { return !d.fim; }); k++) {
      m = mesAdd(mes, k);
      var liberado = 0;
      ds.forEach(function (d) {
        if (d.fim) return;
        var j = r2(d.b * d.i); d.juros = r2(d.juros + j); d.b = r2(d.b + j);
        var pg = Math.min(d.b, d.x.parcela); d.b = r2(d.b - pg);
        if (d.b <= 0.005) { d.b = 0; d.fim = m; if (bolaDeNeve) liberado += d.x.parcela - pg; }
      });
      var pote = extra + (bolaDeNeve ? livres : 0) + liberado;
      var alvos = ds.filter(function (d) { return !d.fim && !fora[d.x.id]; }).sort(function (a, b) {
        return ordem === 'saldo' ? a.b - b.b || b.i - a.i : b.i - a.i || a.b - b.b;
      });
      alvos.forEach(function (d) { if (pote <= 0.005) return; var v = Math.min(pote, d.b); d.b = r2(d.b - v); pote = r2(pote - v); if (d.b <= 0.005) { d.b = 0; d.fim = m; } });
      if (bolaDeNeve) ds.forEach(function (d) { if (d.fim === m) livres += d.x.parcela; });
    }
    return ds;
  }
  function planoDividas(db, mes, opts) {
    opts = opts || {};
    var lista = dividasParaPlano(db, mes), fora = opts.fora || {}, extra = Math.max(0, num(opts.extra)), ordem = opts.ordem === 'saldo' ? 'saldo' : 'juros';
    var antes = simularDividas(lista, mes, 0, ordem, fora, false), novo = extra > 0 ? simularDividas(lista, mes, extra, ordem, fora, true) : antes;   // sem extra = como está hoje
    var ult = function (ds) { var u = ''; for (var i = 0; i < ds.length; i++) { if (!ds[i].fim) return 'nunca'; if (ds[i].fim > u) u = ds[i].fim; } return u; };
    var soma = function (ds) { return r2(ds.reduce(function (t, d) { return t + d.juros; }, 0)); };
    var ordemAtaque = lista.filter(function (x) { return !fora[x.id]; }).map(function (x) { return x; }).sort(function (a, b) { return ordem === 'saldo' ? a.saldo - b.saldo || b.taxa - a.taxa : b.taxa - a.taxa || a.saldo - b.saldo; });
    var dividas = lista.map(function (x, i) {
      return Object.assign({}, x, { fora: !!fora[x.id], quitacaoAntes: antes[i].fim || 'nunca', quitacaoNova: novo[i].fim || 'nunca', jurosAntes: antes[i].juros, jurosNovo: novo[i].juros, posicao: ordemAtaque.indexOf(x) + 1 });
    }).sort(function (a, b) { return (a.posicao || 999) - (b.posicao || 999); });
    var jA = soma(antes), jN = soma(novo);
    return { dividas: dividas, extra: extra, ordem: ordem, saldo: r2(lista.reduce(function (t, x) { return t + x.saldo; }, 0)), parcelas: r2(lista.reduce(function (t, x) { return t + x.parcela; }, 0)),
      livreAntes: ult(antes), livreNovo: ult(novo), jurosAntes: jA, jurosNovo: jN, economia: ult(antes) === 'nunca' ? null : r2(jA - jN), semTaxa: lista.filter(function (x) { return !x.taxaConhecida; }).length };
  }

  /* ---------------- Leva 4.2: imposto de renda ---------------- */
  var TIPOS_IR = { saude: 'Saúde', educacao: 'Educação', livro_caixa: 'Livro-caixa (escritório)', previdencia: 'Previdência privada (PGBL)', pensao: 'Pensão alimentícia' };
  /** CPF ou CNPJ com dígitos verificadores certos: devolve formatado, ou '' se inválido. */
  function docOk(d) {
    var n = String(d || '').replace(/\D/g, '');
    function dv(base, pesos) { var s0 = 0; for (var i = 0; i < pesos.length; i++) s0 += Number(base[i]) * pesos[i]; var r = s0 % 11; return r < 2 ? 0 : 11 - r; }
    if (n.length === 11 && !/^(\d)\1+$/.test(n)) {
      var p1 = [10, 9, 8, 7, 6, 5, 4, 3, 2], p2 = [11, 10, 9, 8, 7, 6, 5, 4, 3, 2];
      if (dv(n, p1) === +n[9] && dv(n, p2) === +n[10]) return n.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
    }
    if (n.length === 14 && !/^(\d)\1+$/.test(n)) {
      var q1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2], q2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
      if (dv(n, q1) === +n[12] && dv(n, q2) === +n[13]) return n.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5');
    }
    return '';
  }
  /** Relatório do IR de um ano-calendário: o que você pagou no ano em cada tipo de dedução.
      Compra no cartão conta quando a fatura vence (é quando você paga); a parte de outra pessoa fica de fora.
      Despesa paga fora do cartão (PIX, boleto) conta na data. */
  /** Leva 10.1: compra dividida em categorias com "ir_cat": só a fração daquela categoria vai para o IR. */
  function fracaoIR(k) {
    if (!k || !k.ir_cat || !k.rateio) return 1;
    var rt = json(k.rateio, null); if (!rt || !rt.length) return 1;
    var tot = rt.reduce(function (s0, p) { return s0 + num(p.valor); }, 0), parte = rt.filter(function (p) { return p.categoria_id === k.ir_cat; }).reduce(function (s0, p) { return s0 + num(p.valor); }, 0);
    return tot > 0 && parte > 0 ? parte / tot : 1;
  }
  function relatorioIR(db, ano) {
    ano = String(ano);
    var por = {}, linhas = [];
    (db.cartoes || []).forEach(function (c) {
      var agg = {};
      itensCartao(db, c.id).forEach(function (i) {
        var k = i.compra; if (!k || !k.ir_tipo || !TIPOS_IR[k.ir_tipo]) return;
        var venc = datasFatura(c, i.fatura, db).vencimento; if (venc.slice(0, 4) !== ano) return;
        var v = i.valor;
        if (k.pessoa_id && num(k.pessoa_valor)) v = r2(v - (parcelas(num(k.pessoa_valor), k.parcelas)[i.n - (num(k.parcela_ini) || 1)] || 0));
        v = r2(v * fracaoIR(k));   // Leva 10.1: dividida em categorias → só a parte escolhida vai para o IR
        var a = agg[k.id] || (agg[k.id] = { origem: 'cartao', id: k.id, cartao: c.nome, data: k.data, descricao: k.descricao, obs: k.obs || '', tipo: k.ir_tipo, prestador: k.ir_prestador || '', doc: k.ir_doc || '',
          beneficiario: k.ir_beneficiario || '', anexos: k.ir_anexo || '', valor: 0, parcelas: [] });
        a.valor = r2(a.valor + v); if (i.total > 1) a.parcelas.push(i.n + '/' + i.total);
      });
      Object.keys(agg).forEach(function (id) { linhas.push(agg[id]); });
    });
    (db.movimentos || []).filter(vivo).forEach(function (m) {
      if (m.tipo !== 'gasto' || !m.ir_tipo || !TIPOS_IR[m.ir_tipo] || String(m.data).slice(0, 4) !== ano) return;
      linhas.push({ origem: 'mov', id: m.id, data: m.data, descricao: m.fantasia || m.detalhe || m.descricao, obs: m.obs || '', tipo: m.ir_tipo, prestador: m.ir_prestador || '', doc: m.ir_doc || '', beneficiario: m.ir_beneficiario || '', anexos: '', valor: r2(-valorMovBRL(db, m)), parcelas: [] });
    });
    (db.despesas || []).filter(vivo).forEach(function (d) {
      if (!d.ir_tipo || !TIPOS_IR[d.ir_tipo] || String(d.data).slice(0, 4) !== ano) return;
      linhas.push({ origem: 'avulsa', id: d.id, data: d.data, descricao: d.descricao, obs: d.obs || '', tipo: d.ir_tipo, prestador: d.ir_prestador || '', doc: d.ir_doc || '', beneficiario: d.ir_beneficiario || '', anexos: d.ir_anexo || '', valor: r2(num(d.valor)), parcelas: [] });
    });
    linhas.sort(function (a, b) { return a.data < b.data ? -1 : a.data > b.data ? 1 : String(a.descricao).localeCompare(String(b.descricao)); });
    linhas.forEach(function (l) {
      l.docValido = !!docOk(l.doc); l.pendente = (l.tipo === 'saude' || l.tipo === 'educacao') && !(l.prestador && l.docValido);
      var g = por[l.tipo] || (por[l.tipo] = { tipo: l.tipo, nome: TIPOS_IR[l.tipo], total: 0, linhas: [], pendentes: 0 });
      g.total = r2(g.total + l.valor); g.linhas.push(l); if (l.pendente) g.pendentes++;
    });
    var grupos = Object.keys(TIPOS_IR).filter(function (t) { return por[t]; }).map(function (t) { return por[t]; });
    return { ano: ano, grupos: grupos, total: r2(grupos.reduce(function (s0, g) { return s0 + g.total; }, 0)), pendentes: grupos.reduce(function (s0, g) { return s0 + g.pendentes; }, 0) };
  }

  /* ---------------- Leva 10: informe do imposto de renda (rendimentos, retido, deduções e estimativa do ajuste) ---------------- */
  function impostoTabela(base, faixas) {
    var f = null; (faixas || []).forEach(function (x) { if (!f && (x.ate == null || x.ate === '' || base <= num(x.ate))) f = x; });
    return f ? r2(Math.max(0, base * num(f.aliq) / 100 - num(f.deduzir))) : 0;
  }
  /** O ano inteiro: mês a mês do holerite (rendimento tributável, previdência oficial, IR retido), carnê-leão, despesas dedutíveis e uma estimativa do ajuste anual. */
  function informeIR(db, ano, hoje) {
    ano = String(ano); hoje = hoje || hojeISO();
    var cfg = configObj(db.config), meses = [], ateMes = ano === hoje.slice(0, 4) ? +hoje.slice(5, 7) : 12;
    var t = { tributavel: 0, prev: 0, irrf: 0, rendPF: 0, livro: 0, carneLeao: 0, outras: 0 }, deps = 0;
    for (var i = 1; i <= ateMes; i++) {
      var m = ano + '-' + pad(i), h = holerite(db, m), cl = carneLeao(db.receitas, m, db.tabelas_fiscais);
      var x = { mes: m, tributavel: h.vazio ? 0 : r2(num(h.bases && h.bases.ir)), prev: h.vazio ? 0 : r2(num(h.prev && h.prev.valor)), irrf: h.vazio ? 0 : r2(num(h.ir && h.ir.valor)), rendPF: cl.base || 0, carneLeao: cl.valor || 0 };
      if (!h.vazio) deps = Math.max(deps, num(h.dependentes));
      ['tributavel', 'prev', 'irrf', 'rendPF', 'carneLeao'].forEach(function (k) { t[k] = r2(t[k] + x[k]); });
      if (x.tributavel || x.rendPF || x.irrf) meses.push(x);
    }
    var outras = [];
    (db.receitas || []).filter(vivo).forEach(function (r) {
      if (String(r.data).slice(0, 4) !== ano) return;
      if (bool(r.carne_leao)) t.livro = r2(t.livro + num(r.livro_caixa)); else { outras.push(r); t.outras = r2(t.outras + parteDe(r)); }
    });
    if (!deps) deps = num(cfg.dependentes);
    var desp = relatorioIR(db, ano), g = {}; desp.grupos.forEach(function (x) { g[x.tipo] = x; });
    var tab = tabelaVigente(db.tabelas_fiscais, 'irpf_anual', ano + '-12'), est = null, prevPriv = previdenciaIR(db, ano);
    var rend = r2(t.tributavel + t.rendPF);
    if (tab && rend > 0) {
      var d = tab.dados, lim = num(d.instrucao) || 0;
      // educação: limite por pessoa (beneficiário); sem beneficiário informado conta como "Eu"
      var porPessoa = {}; (g.educacao ? g.educacao.linhas : []).forEach(function (l) { var b = String(l.beneficiario || 'Eu').trim().toLowerCase() || 'eu'; porPessoa[b] = (porPessoa[b] || 0) + num(l.valor); });
      var edu = r2(Object.keys(porPessoa).reduce(function (s0, k) { return s0 + (lim ? Math.min(lim, porPessoa[k]) : porPessoa[k]); }, 0));
      var pgbl = r2(Math.min((g.previdencia ? g.previdencia.total : 0) + prevPriv.pgblAportes, rend * 0.12));   // Leva 10.3: + aportes nos planos PGBL
      var livro = r2(Math.min((g.livro_caixa ? g.livro_caixa.total : 0) + t.livro, t.rendPF));
      var dedC = { prev: t.prev, dependentes: r2(deps * num(d.dependente)), saude: g.saude ? g.saude.total : 0, educacao: edu, pgbl: pgbl, pensao: g.pensao ? g.pensao.total : 0, livro: livro };
      var totC = r2(Object.keys(dedC).reduce(function (s0, k) { return s0 + dedC[k]; }, 0));
      var calc = function (base) { var bruto = impostoTabela(Math.max(0, base), d.faixas), red = redutor(rend, bruto, { dados: d.redutor || {} }); return { base: r2(Math.max(0, base)), bruto: bruto, redutor: red, devido: r2(bruto - red) }; };
      var completo = calc(rend - totC), descS = r2(Math.min(rend * 0.2, num(d.simplificado) || Infinity)), simples = calc(rend - descS);
      var melhor = completo.devido <= simples.devido ? 'completo' : 'simplificado', devido = Math.min(completo.devido, simples.devido), pago = r2(t.irrf + t.carneLeao);
      est = { rendimentos: rend, deducoes: dedC, totalDeducoes: totC, descontoSimplificado: descS, completo: completo, simplificado: simples, melhor: melhor, devido: r2(devido), pago: pago, saldo: r2(devido - pago), dependentes: deps, tabela: tab.vigencia, parcial: ateMes < 12 };
    }
    return { ano: ano, meses: meses, totais: t, outrasReceitas: outras, despesas: desp, estimativa: est, semTabelaAnual: !tab, previdencia: prevPriv };
  }

  /* Leva 10: lê a página "Tributação de AAAA" da Receita Federal (texto da página). Devolve null se algo não bater. */
  function numPT(t) { return Number(String(t).replace(/\./g, '').replace(',', '.')); }
  function faixasDoTexto(txt) {
    var re = /(at[ée]|acima\s+de|(?:[\d.]+,\d{2})\s+a)\s*(?:R\$\s*)?([\d.]+,\d{2})\s*(?:R\$\s*)?(?:(isento|zero|-|–|—)|(\d{1,2}(?:,\d{1,2})?)\s*%)\s*(?:(?:R\$\s*)?([\d.]+,\d{2})|-|–|—)?/gi, m, out = [];
    while ((m = re.exec(txt)) && out.length < 8) {
      var acima = /^acima/i.test(m[1]), aliq = m[4] ? numPT(m[4]) : 0;
      out.push({ ate: acima ? null : numPT(m[2]), aliq: aliq, deduzir: m[5] ? numPT(m[5]) : 0 });
      if (acima) break;
    }
    return out;
  }
  function faixasValidas(f) {
    if (!f || f.length < 4 || f[0].aliq !== 0 || f[f.length - 1].ate !== null) return false;
    for (var i = 1; i < f.length; i++) { if (!(f[i].aliq > f[i - 1].aliq) || (f[i].ate !== null && !(f[i].ate > f[i - 1].ate)) || !(f[i].deduzir > f[i - 1].deduzir)) return false; }
    return f[f.length - 1].aliq <= 35;
  }
  function trecho(txt, de, ate) { var a = txt.search(de); if (a < 0) return ''; var resto = txt.slice(a + 1), b = ate ? resto.search(ate) : -1; return txt.slice(a, b < 0 ? a + 4000 : a + 1 + b); }
  function redutorDoTexto(tr) {
    var n = (tr.match(/\d[\d.]*,\d+/g) || []).map(numPT); if (n.length < 5) return null;
    var bi = n.findIndex(function (x) { return x > 0 && x < 1; }); if (bi < 2) return null;
    var r = { isento_ate: n[0], reducao_max: n[1], a: n[bi - 1], b: n[bi], ate: Math.max.apply(null, n) };
    return r.ate > r.isento_ate && r.a > r.reducao_max && Math.abs(r.a - r.b * r.ate) < 2 && Math.abs((r.a - r.b * r.isento_ate) - r.reducao_max) < 2 ? r : null;
  }
  var MESES_PT = { janeiro: 1, fevereiro: 2, marco: 3, abril: 4, maio: 5, junho: 6, julho: 7, agosto: 8, setembro: 9, outubro: 10, novembro: 11, dezembro: 12 };
  function lerTabelaIRPF(texto, ano) {
    var t = String(texto || '').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&[a-z]+;/g, ' ').replace(/\s+/g, ' ');
    var sa = t.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    var tM = trecho(sa, /incidencia mensal/i, /reducao mensal|incidencia anual|anual/i), tR = trecho(sa, /reducao mensal/i, /incidencia anual|anual/i);
    var tA = trecho(sa, /incidencia anual/i, /reducao anual/i), tRA = trecho(sa, /reducao anual/i, null);
    var fm = faixasDoTexto(tM); if (!faixasValidas(fm)) return null;
    var dep = /dependente[^\d]{0,80}([\d.]+,\d{2})/i.exec(tM), simp = /simplificado[^\d]{0,80}([\d.]+,\d{2})/i.exec(tM);
    var vm = /a partir d[eo]\s+(?:mes\s+de\s+)?(\w+)\s+de\s+(\d{4})/i.exec(tM), vig = (ano || new Date().getFullYear()) + '-01-01';
    if (vm && MESES_PT[vm[1].toLowerCase()]) vig = vm[2] + '-' + pad(MESES_PT[vm[1].toLowerCase()]) + '-01';
    var out = { vigencia: vig, mensal: { faixas: fm, dependente: dep ? numPT(dep[1]) : null, simplificado: simp ? numPT(simp[1]) : null }, redutor: tR ? redutorDoTexto(tR) : null, anual: null };
    var fa = faixasDoTexto(tA);
    if (faixasValidas(fa)) {
      var da = /dependente[^\d]{0,80}([\d.]+,\d{2})/i.exec(tA + ' ' + tRA), ia = /instru[cç][aã]o[^\d]{0,80}([\d.]+,\d{2})/i.exec(sa), sia = /simplificado[^\d]{0,80}([\d.]+,\d{2})/i.exec(tA + ' ' + tRA);
      out.anual = { faixas: fa, dependente: da ? numPT(da[1]) : null, instrucao: ia ? numPT(ia[1]) : null, simplificado: sia ? numPT(sia[1]) : null, redutor: tRA ? redutorDoTexto(tRA) : null };
    }
    return out;
  }
  /** O que mudou entre a tabela oficial lida e as tabelas do app (vigentes no mês). */
  function compararIRPF(db, of, mes) {
    var dif = [], eq = function (a, b) { return Math.abs(num(a) - num(b)) < 0.005; };
    var cmpFaixas = function (nome, a, b) { if (!b) { dif.push(nome + ': não existe no app'); return; } if ((a || []).length !== (b || []).length || a.some(function (f, i) { return !eq(f.ate, b[i].ate) || !eq(f.aliq, b[i].aliq) || !eq(f.deduzir, b[i].deduzir); })) dif.push(nome + ': faixas diferentes'); };
    var vm = tabelaVigente(db.tabelas_fiscais, 'irpf', mes), vr = tabelaVigente(db.tabelas_fiscais, 'irpf_redutor', mes), va = tabelaVigente(db.tabelas_fiscais, 'irpf_anual', mes);
    cmpFaixas('Tabela mensal', of.mensal.faixas, vm && vm.dados.faixas);
    if (vm && of.mensal.dependente != null && !eq(of.mensal.dependente, vm.dados.dependente)) dif.push('Dependente mensal: ' + brl(vm.dados.dependente) + ' → ' + brl(of.mensal.dependente));
    if (vm && of.mensal.simplificado != null && !eq(of.mensal.simplificado, vm.dados.simplificado)) dif.push('Desconto simplificado mensal: ' + brl(vm.dados.simplificado) + ' → ' + brl(of.mensal.simplificado));
    if (of.redutor) { if (!vr) dif.push('Redução mensal: não existe no app'); else ['isento_ate', 'reducao_max', 'ate', 'a', 'b'].forEach(function (k) { if (!eq(of.redutor[k], vr.dados[k])) dif.push('Redução mensal (' + k + '): ' + vr.dados[k] + ' → ' + of.redutor[k]); }); }
    if (of.anual) { cmpFaixas('Tabela anual', of.anual.faixas, va && va.dados.faixas); if (va) ['dependente', 'instrucao', 'simplificado'].forEach(function (k) { if (of.anual[k] != null && !eq(of.anual[k], va.dados[k])) dif.push('Anual (' + k + '): ' + brl(va.dados[k]) + ' → ' + brl(of.anual[k])); }); }
    return dif;
  }
  /** Registros de tabelas_fiscais para gravar a tabela oficial (completa os campos que a página não trouxe com os do app). */
  function registrosIRPF(db, of, ano, fonte, agora) {
    var mes = String(of.vigencia).slice(0, 7), vm = tabelaVigente(db.tabelas_fiscais, 'irpf', mes), va = tabelaVigente(db.tabelas_fiscais, 'irpf_anual', ano + '-12'), out = [];
    var vigTag = String(of.vigencia).replace(/-/g, '').slice(0, 6);
    out.push({ id: 'tf_irpf_' + vigTag, tipo: 'irpf', vigencia: of.vigencia, obs: fonte, atualizado_em: agora, dados: JSON.stringify({ faixas: of.mensal.faixas, dependente: of.mensal.dependente != null ? of.mensal.dependente : vm && vm.dados.dependente, simplificado: of.mensal.simplificado != null ? of.mensal.simplificado : vm && vm.dados.simplificado }) });
    if (of.redutor) out.push({ id: 'tf_red_' + vigTag, tipo: 'irpf_redutor', vigencia: of.vigencia, obs: fonte, atualizado_em: agora, dados: JSON.stringify(of.redutor) });
    if (of.anual) {
      var ad = va ? va.dados : {};
      out.push({ id: 'tf_irpf_anual_' + ano, tipo: 'irpf_anual', vigencia: ano + '-01-01', obs: fonte, atualizado_em: agora, dados: JSON.stringify({ faixas: of.anual.faixas, dependente: of.anual.dependente != null ? of.anual.dependente : ad.dependente,
        instrucao: of.anual.instrucao != null ? of.anual.instrucao : ad.instrucao, simplificado: of.anual.simplificado != null ? of.anual.simplificado : ad.simplificado, redutor: of.anual.redutor || ad.redutor || null }) });
    }
    return out;
  }

  /* ---------------- Leva 4.3: tela do mês — lançamentos de uma categoria e dicas ---------------- */
  /** Lançamentos que formam o valor de uma categoria no mês (mesma conta de gastosPorCategoria: só a sua parte; divisões proporcionais). */
  function itensCategoria(db, mes, catId) {
    var out = [];
    (db.cartoes || []).forEach(function (c) {
      itensCartao(db, c.id).forEach(function (i) {
        if (i.fatura !== mes || !i.compra || i.compra.tipo === 'saldo') return;
        var k = i.compra, meu = i.valor;
        if (k.pessoa_id && num(k.pessoa_valor)) { var p = parcelas(num(k.pessoa_valor), k.parcelas)[i.n - (num(k.parcela_ini) || 1)] || 0; meu = r2(meu - p); }
        var rt = rateioDe(k), v = null;
        var bate = function (c) { return (c || '') === catId || (catId && raizCategoria(db, c) === catId); };   // a categoria mãe inclui as subcategorias
        if (rt) { var sm = rt.reduce(function (s0, p) { return s0 + num(p.valor); }, 0) || 1; rt.forEach(function (p) { if (bate(p.categoria_id)) v = r2((v || 0) + meu * num(p.valor) / sm); }); }
        else if (bate(k.categoria_id)) v = meu;
        if (v != null && Math.abs(v) > 0.004) out.push({ categoria_id: k.categoria_id || '', fantasia: k.fantasia || '', origem: 'cartao', id: k.id, data: k.data, descricao: k.descricao, obs: k.obs || '', cartao: c.nome, n: i.n, total: i.total, valor: v, inteiro: i.valor, dividida: !!rt, outraPessoa: meu !== i.valor });
      });
    });
    (db.despesas || []).filter(vivo).forEach(function (d) { if (String(d.data).slice(0, 7) === mes && ((d.categoria_id || '') === catId || (catId && raizCategoria(db, d.categoria_id) === catId))) out.push({ categoria_id: d.categoria_id || '', origem: 'avulsa', id: d.id, data: d.data, descricao: d.descricao, obs: d.obs || '', cartao: '', n: 1, total: 1, valor: r2(num(d.valor)), inteiro: r2(num(d.valor)) }); });
    (db.pessoa_lanc || []).filter(vivo).forEach(function (l) {
      if (l.tipo !== 'perdoei' || String(l.data).slice(0, 7) !== mes) return;
      var lc = l.categoria_id || 'cat-presentes'; if (!(lc === catId || (catId && raizCategoria(db, lc) === catId))) return;
      var pe = (db.pessoas || []).find(function (x) { return x.id === l.pessoa_id; });
      out.push({ categoria_id: lc, fantasia: '', origem: 'presente', id: l.pessoa_id, data: l.data, descricao: 'Presente para ' + (pe ? pe.nome : '?') + (l.obs ? ' · ' + l.obs : ''), obs: '', cartao: 'não cobrado', n: 1, total: 1, valor: r2(num(l.valor)), inteiro: r2(num(l.valor)) });
    });
    (db.movimentos || []).filter(vivo).forEach(function (m) {
      if (!(m.tipo === 'gasto' || m.tipo === 'bolao' || (m.tipo === 'estorno' && m.categoria_id)) || String(m.data).slice(0, 7) !== mes) return;
      var mc = m.tipo === 'bolao' ? catBolao(db, m.bolao_id) : m.categoria_id || '';
      if (!(mc === catId || (catId && raizCategoria(db, mc) === catId))) return;
      var ct = (db.contas || []).find(function (x) { return x.id === m.conta_id; });
      out.push({ categoria_id: mc, fantasia: m.fantasia || '', origem: 'mov', id: m.id, data: m.data, descricao: m.descricao + (m.detalhe ? ' · ' + m.detalhe : ''), obs: m.obs || '', cartao: ct ? (ct.apelido || ct.banco) : 'conta', n: 1, total: 1, valor: r2(-valorMovBRL(db, m)), inteiro: r2(-valorMovBRL(db, m)) });
    });
    return out.sort(function (a, b) { return b.valor - a.valor || (a.data < b.data ? -1 : 1); });
  }
  /** Dicas do mês (no máximo 4, as mais importantes primeiro). nivel: alerta | atencao | dica | bom. */
  function dicasMes(db, mes, hoje) {
    hoje = hoje || hojeISO();
    var v = visaoMes(db, mes), out = [], cats = categorias(db), nomeCat = function (id) { var c = cats.find(function (x) { return x.id === id; }); return c ? c.nome : 'Sem categoria'; };
    // 1. faturas vencidas sem marcar paga
    var vencidas = v.comprometido.faturas.filter(function (f) { return f.status === 'vencida'; });
    if (vencidas.length) out.push({ nivel: 'alerta', peso: 100, titulo: vencidas.length + (vencidas.length > 1 ? ' faturas venceram' : ' fatura venceu') + ' sem marcar como paga', texto: vencidas.map(function (f) { return f.cartao.nome; }).join(', ') + '. Se já pagou, marque para o app não contar de novo.', acao: 'cartoes' });
    // 2. o que outras pessoas devem neste mês
    var receber = 0; (db.pessoas || []).filter(vivo).forEach(function (p) { var cb = cobrancaMes(db, p.id, mes, hoje); if (cb && cb.aPagar > 0) receber += cb.aPagar; });
    receber = r2(receber);
    if (receber > 0) out.push({ nivel: v.sobra < 0 && v.sobra + receber >= 0 ? 'dica' : 'atencao', peso: 90, titulo: brl(receber) + ' a receber de outras pessoas', texto: v.sobra < 0 ? (v.sobra + receber >= 0 ? 'Recebendo tudo, o mês fecha no azul: sobra ' + brl(v.sobra + receber) + '.' : 'Mesmo recebendo, faltam ' + brl(-(v.sobra + receber)) + '.') : 'Mande a cobrança do mês para não esquecer.', acao: 'devem' });
    // 3. juros e rotativo
    var juros = 0; v.comprometido.faturas.forEach(function (f) { f.itens.forEach(function (i) { if (i.compra && i.compra.tipo === 'encargo') juros += i.valor; }); });
    juros = r2(juros);
    if (juros >= 1) out.push({ nivel: 'atencao', peso: 80, titulo: brl(juros) + ' de juros e IOF nas faturas', texto: 'Vem de parcelamento com juros ou pagamento parcial. Pagar o total da fatura evita esse custo.' });
    // 4. categoria que mais subiu (vs média dos 3 meses anteriores)
    var g = gastosPorCategoria(db, mes), med = {};
    [1, 2, 3].forEach(function (k) { var gg = gastosPorCategoria(db, mesAdd(mes, -k)); Object.keys(gg).forEach(function (c) { med[c] = (med[c] || 0) + gg[c] / 3; }); });
    var subiu = Object.keys(g).filter(function (c) { return c && c !== 'cat-maquininha' && g[c] > 150 && med[c] > 50 && g[c] > med[c] * 1.3; }).sort(function (a, b) { return (g[b] - med[b]) - (g[a] - med[a]); })[0];
    if (subiu) out.push({ nivel: 'atencao', peso: 70, titulo: nomeCat(subiu) + ' subiu ' + Math.round((g[subiu] / med[subiu] - 1) * 100) + '%', texto: brl(g[subiu]) + ' neste mês contra ' + brl(med[subiu]) + ' na média dos 3 meses anteriores.', categoria: subiu });
    // 5. maquininha pesando
    if (g['cat-maquininha'] > 0 && v.entra > 0 && g['cat-maquininha'] / v.entra > 0.2) out.push({ nivel: 'atencao', peso: 65, titulo: 'Maquininha: ' + Math.round(g['cat-maquininha'] / v.entra * 100) + '% do que entra', texto: brl(g['cat-maquininha']) + ' em parcelas de empréstimo de maquininha que são suas. Evite novos até elas terminarem.', categoria: 'cat-maquininha' });
    // 6. parcelas que terminam: quanto libera no mês seguinte
    var prox = mesAdd(mes, 1), libera = 0;
    (db.cartoes || []).forEach(function (c) { itensCartao(db, c.id).forEach(function (i) { if (i.fatura === mes && i.total > 1 && i.n === i.total) libera += i.valor; }); });
    libera = r2(libera + v.terminam.reduce(function (s0, t) { return s0 + t.valor; }, 0));
    if (libera > 0) out.push({ nivel: 'bom', peso: 50, titulo: 'Em ' + mesBR(prox) + ' sobram ' + brl(libera) + ' a mais', texto: 'Parcelas que terminam neste mês e não voltam no próximo.' });
    // 7. clubes e assinaturas
    var rec = r2((g['cat-assinaturas'] || 0) + (g['cat-clubes'] || 0));
    if (rec > 0) out.push({ nivel: 'dica', peso: 30, titulo: brl(rec) + ' em assinaturas e clubes', texto: 'Por ano, cerca de ' + brl(rec * 12) + '. Vale revisar o que você não usa.', categoria: g['cat-clubes'] > (g['cat-assinaturas'] || 0) ? 'cat-clubes' : 'cat-assinaturas' });
    // 8. tudo certo
    if (v.sobra > 0 && !vencidas.length && !out.some(function (d) { return d.nivel === 'alerta'; })) out.push({ nivel: 'bom', peso: 10, titulo: 'Mês no azul', texto: 'Sobram ' + brl(v.sobra) + '. Que tal guardar uma parte antes de gastar?' });
    return { dicas: out.sort(function (a, b) { return b.peso - a.peso; }).slice(0, 4), receber: receber };
  }
  /** Leva 4.3: empréstimos de maquininha que vieram na fatura (categoria "Empréstimo de maquininha"), só a sua parte.
      No mês de referência: parcela do mês, saldo que falta depois dela e quando termina. */
  function dividasCartao(db, mes) {
    var out = [];
    (db.cartoes || []).forEach(function (c) {
      var por = {};
      itensCartao(db, c.id).forEach(function (i) {
        var k = i.compra; if (!k) return;
        var rt = rateioDe(k), frac = 0;
        if (rt) { var sm = rt.reduce(function (s0, p) { return s0 + num(p.valor); }, 0) || 1; rt.forEach(function (p) { if (p.categoria_id === 'cat-maquininha') frac += num(p.valor) / sm; }); }
        else if (k.categoria_id === 'cat-maquininha') frac = 1;
        if (!frac) return;
        var meu = i.valor;
        if (k.pessoa_id && num(k.pessoa_valor)) meu = r2(meu - (parcelas(num(k.pessoa_valor), k.parcelas)[i.n - (num(k.parcela_ini) || 1)] || 0));
        meu = r2(meu * frac); if (meu <= 0.004) return;
        var x = por[k.id] || (por[k.id] = { id: k.id, compra: k, cartao: c, nome: k.descricao, tipo: 'maquininha', origem: 'cartao', total: i.total, parcelas: [] });
        x.parcelas.push({ fatura: i.fatura, n: i.n, valor: meu });
      });
      Object.keys(por).forEach(function (id) {
        var x = por[id], ps = x.parcelas.sort(function (a, b) { return a.fatura < b.fatura ? -1 : 1; }), ult = ps[ps.length - 1];
        if (ult.fatura < mes) return;   // já terminou antes do mês de referência
        var doMes = ps.filter(function (p) { return p.fatura === mes; })[0], depois = ps.filter(function (p) { return p.fatura > mes; });
        x.noMes = doMes ? doMes.valor : 0; x.n = doMes ? doMes.n : (depois[0] ? depois[0].n - 1 : ult.n);
        x.saldo = r2(depois.reduce(function (s0, p) { return s0 + p.valor; }, 0)); x.quitacao = ult.fatura; x.parcela = (doMes || depois[0] || ult).valor;
        out.push(x);
      });
    });
    return out;
  }

  /** Leva 4.4: busca em todos os cartões e despesas fora do cartão, pela data da compra.
      f = { de, ate, texto, cartao_id, categoria_id, pessoa: '' | 'minha' | 'outras' | <id> }. Uma linha por compra (com as parcelas). */
  function buscar(db, f) {
    f = f || {};
    var txt = String(f.texto || '').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim(), out = [];
    var bate = function (k) {
      if (f.de && String(k.data) < f.de) return false; if (f.ate && String(k.data) > f.ate) return false;
      if (f.categoria_id) { var rt = rateioDe(k), cs = rt ? rt.map(function (p) { return p.categoria_id; }) : [k.categoria_id]; if (!cs.some(function (c) { return c === f.categoria_id || raizCategoria(db, c) === f.categoria_id; })) return false; }
      if (f.pessoa === 'minha' && k.pessoa_id) return false;
      if (f.pessoa === 'outras' && !k.pessoa_id) return false;
      if (f.pessoa && f.pessoa !== 'minha' && f.pessoa !== 'outras' && !partesPessoas(k).some(function (p) { return p.pessoa_id === f.pessoa; })) return false;
      if (txt) { var alvo = [k.descricao, k.fantasia, k.obs].join(' ').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); if (alvo.indexOf(txt) < 0) return false; }
      return true;
    };
    (db.compras || []).filter(vivo).forEach(function (k) {
      if (f.cartao_id && f.cartao_id !== k.cartao_id) return; if (f.conta_id) return;
      if (!bate(k)) return;
      var c = (db.cartoes || []).find(function (x) { return x.id === k.cartao_id; }) || {};
      out.push({ origem: 'cartao', id: k.id, data: k.data, descricao: k.descricao, fantasia: k.fantasia || '', obs: k.obs || '', onde: c.nome || 'cartão', valor: r2(num(k.valor)), parcelas: num(k.parcelas) || 1, parcela_ini: num(k.parcela_ini) || 1, parcela_total: num(k.parcela_total) || num(k.parcelas) || 1, compra: k });
    });
    (db.despesas || []).filter(vivo).forEach(function (d) {
      if (f.cartao_id) return; if (f.conta_id && f.conta_id !== d.conta_id) return;
      if (!bate(d)) return;
      var ct = (db.contas || []).find(function (x) { return x.id === d.conta_id; });
      out.push({ origem: 'avulsa', id: d.id, data: d.data, descricao: d.descricao, fantasia: d.fantasia || '', obs: d.obs || '', onde: ct ? (ct.apelido || ct.banco) : 'fora do cartão', valor: r2(num(d.valor)), parcelas: 1, parcela_ini: 1, parcela_total: 1, compra: d });
    });
    (db.movimentos || []).filter(vivo).forEach(function (m) {
      if (f.cartao_id) return; if (f.conta_id && f.conta_id !== m.conta_id) return;
      if (f.pessoa === 'minha' && m.pessoa_id) return; if (f.pessoa === 'outras' && !m.pessoa_id) return;
      if (f.pessoa && f.pessoa !== 'minha' && f.pessoa !== 'outras' && m.pessoa_id !== f.pessoa) return;
      var m2 = Object.assign({}, m, { descricao: m.descricao + ' ' + (m.detalhe || ''), pessoa_id: '' });
      if (!bate(m2)) return;
      var ct = (db.contas || []).find(function (x) { return x.id === m.conta_id; });
      out.push({ origem: 'mov', id: m.id, data: m.data, descricao: m.descricao + (m.detalhe ? ' · ' + m.detalhe : ''), fantasia: m.fantasia || '', obs: m.obs || '', onde: ct ? (ct.apelido || ct.banco) : 'conta', valor: r2(-valorMovBRL(db, m)), parcelas: 1, parcela_ini: 1, parcela_total: 1, compra: m, tipoMov: m.tipo });
    });
    out.sort(function (a, b) { return a.data < b.data ? 1 : a.data > b.data ? -1 : String(a.descricao).localeCompare(String(b.descricao)); });
    return { itens: out, total: r2(out.reduce(function (s0, x) { return s0 + x.valor; }, 0)) };
  }

  /* ---------------- Leva 5: movimentos de conta (extratos) ---------------- */
  var TIPOS_MOV = { gasto: 'Gasto', fatura: 'Pagamento de fatura', transferencia: 'Entre minhas contas', pessoa: 'De/para uma pessoa (me deve)', emprestimo: 'Parcela de empréstimo', receita: 'Receita', salario: 'Salário (já contado)', estorno: 'Estorno / reembolso', bolao: 'Bolão / vaquinha', investimento: 'Aplicação / resgate', ignorar: 'Não contar' };
  /** Valor do movimento em reais (conta em outra moeda usa a cotação guardada). */
  function valorMovBRL(db, m) { var v = num(m.valor); return !m.moeda || m.moeda === 'BRL' ? v : r2(v * cotacao(db, m.moeda)); }
  function chaveMov(contaId, it, ordem) {
    return ['m', contaId, it.data, Math.round(num(it.valor) * 100), String(it.descricao || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20), String(it.detalhe || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20), ordem || 1].join('|');
  }
  function semAcento(s) { return String(s || '').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  /** Sugestão para um lançamento do extrato: o que é, categoria, pessoa, cartão (pagamento de fatura). */
  function sugerirMov(db, it, titular) {
    var detLimpo = String(it.detalhe || '').replace(/^\d{2}\/\d{2}(\s+\d{2}:\d{2})?\s+/, '');   // débito: "11/12 loja"
    var d = semAcento(it.descricao), det = semAcento(detLimpo), tudo = d + ' ' + det, entrada = num(it.valor) > 0;
    var contra = chaveLoja(detLimpo || it.descricao.replace(/^(PIX|TED|DOC)\s+(RECEBIDO|ENVIADO|RECEBIDA|AGENDADO|AUTOMATICO ENVIADO)\s*/i, ''));
    var r = (db.regras || []).filter(vivo).find(function (x) { return x.loja === contra && x.mov_tipo; });
    if (r) return { tipo: r.mov_tipo, categoria_id: r.categoria_id || '', pessoa_id: r.pessoa_id || '', fantasia: r.fantasia || '', fonte: 'aprendido', contra: contra };
    var out = { tipo: entrada ? 'receita' : 'gasto', categoria_id: '', pessoa_id: '', fantasia: '', fonte: 'dica', contra: contra };
    var tit = semAcento(titular || '').split(/\s+/).filter(function (w) { return w.length > 2; });
    if (tit.length >= 2 && tit.slice(0, 2).every(function (w) { return tudo.indexOf(w) >= 0; })) { out.tipo = 'transferencia'; return out; }
    if (/PAGAMENTO (CARTAO|DE FATURA|FATURA)|PAG(TO)? FAT/.test(d)) {
      out.tipo = 'fatura';
      var alvo = null;   // a fatura não paga com o mesmo valor
      (db.cartoes || []).filter(vivo).forEach(function (c) { [-1, 0, 1].forEach(function (k) { var m = mesAdd(mesDe(it.data), k), f = fatura(db, c.id, m); if (!alvo && f.total > 0 && Math.abs(f.total + num(it.valor)) < 0.015) alvo = { cartao_id: c.id, mes: m }; }); });
      if (alvo) { out.cartao_id = alvo.cartao_id; out.fatura_mes = alvo.mes; }
      return out;
    }
    if ((db.investimentos || []).some(vivo) && /APLICACAO|APLIC\b|RESGATE|CDB|TESOURO|TITULO|LCI|LCA|COFRINHO|DINHEIRO RESERVADO|CAIXINHA/.test(tudo)) {   // Leva 6
      out.tipo = 'investimento'; var invs = (db.investimentos || []).filter(function (x) { return vivo(x) && !bool(x.encerrado); });
      var porNome = invs.find(function (x) { return x.nome && tudo.indexOf(semAcento(x.nome)) >= 0; }); out.investimento_id = porNome ? porNome.id : invs.length === 1 ? invs[0].id : ''; return out;
    }
    if (/RENDE FACIL|COFRINHO|DINHEIRO RESERVADO|APLICACAO|RESGATE AUT/.test(tudo)) { out.tipo = 'transferencia'; return out; }
    if (/EMPRESTIMO|DEBITO POR DIVIDA/.test(tudo) && !entrada) { out.tipo = 'emprestimo'; return out; }
    if (/C\/SAL P\/CC|PORTABILIDADE SALARIO/.test(d)) { out.tipo = 'salario'; return out; }
    if (!entrada) {   // boleto, PIX ou débito que paga um cartão: acha pela fatura com o mesmo valor, ao centavo
      var alvoB = null;
      (db.cartoes || []).filter(vivo).forEach(function (c) { [-1, 0, 1].forEach(function (k) { var m = mesAdd(mesDe(it.data), k), f = fatura(db, c.id, m); if (!alvoB && f.total > 0 && Math.abs(f.total + num(it.valor)) < 0.015) alvoB = { cartao_id: c.id, mes: m }; }); });
      if (alvoB) { out.tipo = 'fatura'; out.cartao_id = alvoB.cartao_id; out.fatura_mes = alvoB.mes; return out; }
    }
    if (/JUROS|IOF|TARIFA|ENCARGO|ANUIDADE/.test(d)) { out.tipo = 'gasto'; out.categoria_id = 'cat-tarifas'; return out; }
    if (/TED RECEBIDA|SALARIO|VENCIMENTO/.test(d) && /PREFEITURA|MUNICIPIO|RIOPRETOPREV/.test(tudo)) { out.tipo = 'salario'; return out; }
    var pes = pessoaPorNome(db, detLimpo);
    if (pes) { out.tipo = 'pessoa'; out.pessoa_id = pes.id; return out; }
    if (/ESTORNO|DEVOLUC|REEMBOLSO|MELIUZ|CASHBACK/.test(tudo) && entrada) { out.tipo = 'estorno'; out.categoria_id = /MELIUZ|CASHBACK/.test(tudo) ? 'cat-cashback' : ''; return out; }
    if (/DEP DINHEIRO/.test(d)) { out.tipo = 'transferencia'; return out; }
    if (!entrada) { var s0 = sugerir(db, det || d); out.categoria_id = s0.categoria_id; out.fantasia = s0.fantasia || ''; }
    return out;
  }
  /* ---------------- Leva 6.1: contas a pagar (boletos, recorrentes por boleto, faturas, dívidas com amigos) ---------------- */
  function pagaContaRec(db, r, mes) { return (db.contas_pagar || []).find(function (c) { return vivo(c) && c.recorrente_id === r.id && c.mes === mes && bool(c.paga); }) || null; }
  /** Tudo o que vence: contas lançadas à mão, recorrentes cobradas por boleto e faturas de cartão em aberto. Ordenado pela data. */
  function contasAPagar(db, hoje, dias) {
    hoje = hoje || hojeISO(); dias = dias || 45;
    var lim = dataMaisMeses(hoje, 0), ate = new Date(hoje + 'T12:00:00'); ate.setDate(ate.getDate() + dias); var ateIso = hojeISO(ate), out = [];
    var base = dataBase(db), m0 = mesAdd(mesDe(hoje), -2); if (base && base > m0) m0 = base;
    (db.contas_pagar || []).forEach(function (c) {
      if (!vivo(c) || bool(c.paga) || c.recorrente_id) return;
      out.push({ origem: c.pessoa_id ? 'amigo' : 'conta', id: c.id, descricao: c.descricao || 'Conta', valor: r2(num(c.valor)), vencimento: c.vencimento, pessoa_id: c.pessoa_id || '', categoria_id: c.categoria_id || '', tarefa_id: c.tarefa_id || '', registro: c });
    });
    (db.recorrentes || []).filter(function (r) { return vivo(r) && r.cobranca === 'boleto'; }).forEach(function (r) {
      for (var m = m0; m <= mesDe(ateIso); m = mesAdd(m, 1)) {
        if (!recorrenteAtiva(r, m) || pagaContaRec(db, r, m)) continue;
        var reg = (db.contas_pagar || []).find(function (c) { return vivo(c) && c.recorrente_id === r.id && c.mes === m; });
        out.push({ origem: 'recorrente', id: reg ? reg.id : '', recorrente_id: r.id, mes: m, descricao: r.nome + ' · ' + mesBR(m), valor: reg && num(reg.valor) ? r2(num(reg.valor)) : valorRec(r, m), vencimento: dataNoMes(m, diaRec(r)), categoria_id: r.categoria_id || '', tarefa_id: reg ? reg.tarefa_id || '' : '', registro: reg || null });
      }
    });
    cartoesAtivos(db).forEach(function (c) {
      [mesAdd(mesDe(hoje), -1), mesDe(hoje), mesAdd(mesDe(hoje), 1)].forEach(function (m) {
        var f = fatura(db, c.id, m, hoje), pg = pagamentoFatura(db, c.id, m);
        if (!(f.total > 0) || (pg && bool(pg.paga))) return;
        var venc = datasFatura(c, m, db).vencimento; if (venc > ateIso) return;
        out.push({ origem: 'fatura', id: c.id + '|' + m, cartao_id: c.id, mes: m, descricao: 'Fatura ' + c.nome + ' · ' + mesBR(m), valor: f.total, vencimento: venc, categoria_id: '', tarefa_id: (f.pagamento && f.pagamento.tarefa_id) || '' });
      });
    });
    out.forEach(function (x) {
      var rid = x.recorrente_id || (x.registro && x.registro.recorrente_id), r = rid && (db.recorrentes || []).find(function (k) { return k.id === rid; });
      if (r && r.itens) x.itens = r.itens;
    });
    out = out.filter(function (x) { return x.vencimento && x.vencimento <= ateIso; });
    out.forEach(function (x) { var d = diasAte(hoje, x.vencimento); x.dias = d; x.situacao = d < 0 ? 'vencida' : d === 0 ? 'hoje' : d <= 7 ? 'semana' : 'depois'; });
    return out.sort(function (a, b) { return a.vencimento < b.vencimento ? -1 : a.vencimento > b.vencimento ? 1 : String(a.descricao).localeCompare(String(b.descricao)); });
  }
  /** Juros e taxas pagos por quitar contas no cartão (para você enxergar o custo). */
  function jurosContasCartao(db, ano) {
    return r2((db.contas_pagar || []).filter(function (c) { return vivo(c) && bool(c.paga) && c.forma === 'cartao' && String(c.pago_em).slice(0, 4) === ano; })
      .reduce(function (s0, c) { return s0 + Math.max(0, num(c.valor_pago) - num(c.valor)); }, 0));
  }
  /** Ao quitar: o que gravar (conta paga + despesa na conta ou compra no cartão com os juros à parte). */
  function quitacao(item, dados, ids) {
    var valor = r2(num(item.valor)), pago = r2(num(dados.valor_pago) || valor), juros = r2(Math.max(0, pago - valor)), data = dados.data || hojeISO(), forma = dados.forma || 'conta';
    var reg = Object.assign({}, item.registro || {}, { id: (item.registro && item.registro.id) || ids.conta, descricao: (item.registro && item.registro.descricao) || item.descricao, valor: valor, vencimento: item.vencimento,
      recorrente_id: item.recorrente_id || (item.registro && item.registro.recorrente_id) || '', mes: item.mes || (item.registro && item.registro.mes) || '', pessoa_id: item.pessoa_id || '', categoria_id: item.categoria_id || '',
      paga: true, pago_em: data, forma: forma, conta_id: forma === 'conta' ? dados.conta_id || '' : '', cartao_id: forma === 'cartao' ? dados.cartao_id || '' : '', valor_pago: pago, parcelas: forma === 'cartao' ? Math.max(1, Math.round(num(dados.parcelas)) || 1) : '' });
    var out = { conta: reg, despesa: null, compras: [], pessoaLanc: null };
    var desc = String(item.descricao || 'Conta').replace(/ · .*$/, ''), cat = item.categoria_id || '';
    if (item.pessoa_id) out.pessoaLanc = null;   // dívida com amigo: a conta paga já registra; não é gasto novo
    else if (forma === 'cartao') {
      var n = reg.parcelas;
      out.compras.push({ id: ids.compra, cartao_id: reg.cartao_id, data: data, descricao: desc.toLocaleUpperCase('pt-BR'), fantasia: desc, valor: valor, parcelas: n, parcela_ini: 1, parcela_total: n, tipo: 'compra', categoria_id: cat, conta_pagar_id: reg.id, obs: 'conta paga no cartão' });
      var dv = divisaoDeItens(item.itens, valor, cat);
      if (dv.obs) { var k0 = out.compras[0]; k0.categoria_id = dv.categoria_id; k0.rateio = dv.rateio; k0.obs += ' · ' + dv.obs; }
      if (juros > 0) out.compras.push({ id: ids.juros, cartao_id: reg.cartao_id, data: data, descricao: 'JUROS/TAXA · ' + desc.toLocaleUpperCase('pt-BR'), fantasia: 'Juros por pagar ' + desc + ' no cartão', valor: juros, parcelas: n, parcela_ini: 1, parcela_total: n, tipo: 'encargo', categoria_id: 'cat-tarifas', conta_pagar_id: reg.id });
    } else if (forma === 'conta' || forma === 'dinheiro') {
      out.despesa = { id: ids.despesa, data: data, descricao: desc, fantasia: desc, valor: pago, categoria_id: cat, conta_id: reg.conta_id, obs: 'conta a pagar quitada', conta_pagar_id: reg.id };
      // na conta/dinheiro, um lançamento por item, cada um na sua categoria
      var its = itensNoTotal(item.itens, pago);
      if (its.length) {
        var ds = its.map(function (p, i) { var nm = desc + ' · ' + p.nome; return Object.assign({}, out.despesa, { id: ids.despesa + (i ? '-' + i : ''), descricao: nm, fantasia: nm, valor: p.valor, categoria_id: p.categoria_id || cat }); });
        out.despesa = ds[0]; out.despesasExtra = ds.slice(1);
      }
    }
    return out;
  }
  /** Texto do lembrete por e-mail (o servidor manda todo dia que houver conta vencendo). */
  function textoLembrete(db, hoje, diasAntes) {
    var lista = contasAPagar(db, hoje, Math.max(0, diasAntes == null ? 3 : diasAntes)).filter(function (x) { return x.dias <= (diasAntes == null ? 3 : diasAntes); });
    if (!lista.length) return null;
    var tot = r2(lista.reduce(function (s0, x) { return s0 + x.valor; }, 0)), venc = lista.filter(function (x) { return x.dias < 0; });
    var linhas = lista.map(function (x) { return (x.dias < 0 ? '⚠ VENCIDA ' + dataBR(x.vencimento) : x.dias === 0 ? 'HOJE' : dataBR(x.vencimento) + ' (em ' + x.dias + ' dia' + (x.dias > 1 ? 's' : '') + ')') + ' — ' + x.descricao + ': R$ ' + brl(x.valor); });
    return { assunto: 'Minhas Finanças: ' + lista.length + ' conta' + (lista.length > 1 ? 's' : '') + ' a pagar' + (venc.length ? ' (' + venc.length + ' vencida' + (venc.length > 1 ? 's' : '') + ')' : '') + ' · R$ ' + brl(tot),
      corpo: 'Contas a pagar:\n\n' + linhas.join('\n') + '\n\nTotal: R$ ' + brl(tot) + '\n\nAbra o Minhas Finanças › Dívidas › A pagar para quitar.', itens: lista, total: tot };
  }
  /* ---------------- Leva 8.3: resumo semanal (e-mail toda segunda) ---------------- */
  function diaMais(d, n) { var x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }
  /** Últimos 7 dias (até ontem): o que entrou, o que saiu, as maiores saídas, o que vence nos próximos 10 dias e o freio do mês. */
  function resumoSemanal(db, hoje) {
    hoje = hoje || hojeISO();
    var de = diaMais(hoje, -7), ate = diaMais(hoje, -1), dentro = function (d) { d = String(d || '').slice(0, 10); return d >= de && d <= ate; };
    var sai = [], entra = [], nomeCartao = {}, nomeConta = {};
    (db.cartoes || []).forEach(function (c) { nomeCartao[c.id] = c.nome; }); (db.contas || []).forEach(function (c) { nomeConta[c.id] = c.apelido || c.banco; });
    (db.compras || []).filter(vivo).forEach(function (k) {
      if (!dentro(k.data) || k.tipo === 'saldo' || k.tipo === 'credito') return;
      var v = num(k.valor); if (k.pessoa_id && num(k.pessoa_valor)) v = r2(v - num(k.pessoa_valor));
      if (v > 0.004) sai.push({ data: k.data, desc: k.fantasia || k.descricao, valor: v, onde: (nomeCartao[k.cartao_id] || 'cartão') + (num(k.parcelas) > 1 ? ' · ' + num(k.parcelas) + 'x' : '') });
    });
    (db.despesas || []).filter(vivo).forEach(function (d) { if (dentro(d.data)) sai.push({ data: d.data, desc: d.fantasia || d.descricao, valor: num(d.valor), onde: nomeConta[d.conta_id] || 'conta' }); });
    (db.movimentos || []).filter(vivo).forEach(function (m) {
      if (!dentro(m.data)) return; var v = num(m.valor);
      if ((m.tipo === 'gasto' || m.tipo === 'bolao') && v < 0) sai.push({ data: m.data, desc: m.fantasia || m.descricao, valor: -v, onde: nomeConta[m.conta_id] || 'conta' });
      if ((m.tipo === 'receita' || m.tipo === 'salario') && v > 0) entra.push({ data: m.data, desc: m.fantasia || m.descricao, valor: v });
    });
    (db.receitas || []).filter(vivo).forEach(function (r) { if (dentro(r.data)) entra.push({ data: r.data, desc: r.descricao, valor: parteDe(r) }); });
    (db.pessoa_lanc || []).filter(vivo).forEach(function (l) { if (l.tipo === 'recebi' && dentro(l.data)) { var pe = (db.pessoas || []).find(function (x) { return x.id === l.pessoa_id; }); entra.push({ data: l.data, desc: 'Recebi de ' + (pe ? pe.nome : 'alguém'), valor: num(l.valor) }); } });
    var tSai = r2(sai.reduce(function (t, x) { return t + x.valor; }, 0)), tEntra = r2(entra.reduce(function (t, x) { return t + x.valor; }, 0));
    var maiores = sai.slice().sort(function (a, b) { return b.valor - a.valor; }).slice(0, 5);
    var vencer = contasAPagar(db, hoje, 10).filter(function (x) { return x.dias <= 10; });
    var freio = freioMes(db, mesDe(hoje));
    var semana = dataBR(de).slice(0, 5) + ' a ' + dataBR(ate).slice(0, 5);
    var linhas = ['Semana de ' + semana, '', 'Entrou: R$ ' + brl(tEntra) + ' · Saiu: R$ ' + brl(tSai) + ' (' + sai.length + ' lançamento' + (sai.length === 1 ? '' : 's') + ')', ''];
    if (maiores.length) { linhas.push('Maiores saídas:'); maiores.forEach(function (x) { linhas.push('  ' + dataBR(x.data).slice(0, 5) + ' ' + x.desc + ' (' + x.onde + '): R$ ' + brl(x.valor)); }); linhas.push(''); }
    if (vencer.length) { linhas.push('Vence nos próximos 10 dias:'); vencer.forEach(function (x) { linhas.push('  ' + (x.dias < 0 ? 'VENCIDA ' : '') + dataBR(x.vencimento).slice(0, 5) + ' ' + x.descricao + ': R$ ' + brl(x.valor)); }); linhas.push(''); }
    if (freio.length) { linhas.push('Freio de gastos (' + mesBR(mesDe(hoje)) + '):'); freio.forEach(function (f) { linhas.push('  ' + f.cat.nome + ': R$ ' + brl(f.gasto) + ' de R$ ' + brl(f.teto) + (f.nivel === 'estourou' ? ' — passou R$ ' + brl(-f.resta) : ' — resta R$ ' + brl(f.resta))); }); linhas.push(''); }
    var est = freio.filter(function (f) { return f.nivel === 'estourou'; });
    return { de: de, ate: ate, entra: tEntra, sai: tSai, nSai: sai.length, maiores: maiores, vencer: vencer, freio: freio, vazio: !sai.length && !entra.length && !vencer.length,
      assunto: 'Minhas Finanças: sua semana (' + semana + ') · saiu R$ ' + brl(tSai) + (est.length ? ' · ' + est.length + ' teto' + (est.length > 1 ? 's' : '') + ' estourado' + (est.length > 1 ? 's' : '') : ''),
      corpo: linhas.join('\n') + '\nAbra o Minhas Finanças para ver tudo.' };
  }

  /* ---------------- Leva 9: notificações do banco e SMS → caixa de entrada ---------------- */
  var BANCOS_APP = [[/\bnu(bank)?\b|com\.nu\./i, 'Nubank'], [/ita[uú]|itau/i, 'Itaú'], [/bradesco/i, 'Bradesco'], [/santander/i, 'Santander'], [/\binter\b|bancointer|br\.com\.intermedium/i, 'Inter'],
    [/\bc6\b|c6bank|c6 bank/i, 'C6'], [/banco do brasil|\bbb\b|ourocard|br\.com\.bb\./i, 'Banco do Brasil'], [/caixa|\bcef\b/i, 'Caixa'], [/picpay/i, 'PicPay'], [/mercado ?pago/i, 'Mercado Pago'],
    [/\bxp\b|xpi/i, 'XP'], [/btg/i, 'BTG'], [/sicoob/i, 'Sicoob'], [/sicredi/i, 'Sicredi'], [/\bneon\b/i, 'Neon'], [/\bnext\b/i, 'Next'], [/\bwill\b/i, 'Will'], [/original/i, 'Original'], [/\bpan\b/i, 'Pan'], [/porto/i, 'Porto'], [/wise/i, 'Wise'], [/\bamex\b|american express/i, 'Amex']];
  function bancoDoTexto(t) { t = String(t || ''); for (var i = 0; i < BANCOS_APP.length; i++) if (BANCOS_APP[i][0].test(t)) return BANCOS_APP[i][1]; return ''; }
  function valorBR(t) { t = String(t).replace(/\s/g, ''); if (/,\d{1,2}$/.test(t)) t = t.replace(/\./g, '').replace(',', '.'); else if (/\.\d{3}$/.test(t)) t = t.replace(/\./g, ''); return Math.round(parseFloat(t) * 100) / 100; }
  /** Lê uma notificação de banco ou SMS. Devolve null se não for um lançamento (código, propaganda, fatura fechada, compra negada…). */
  function lerNotificacao(texto, titulo, app, recebida) {
    var t = (String(titulo || '') + ' ' + String(texto || '')).replace(/\s+/g, ' ').trim(), sa = semAcento(t).toLowerCase();
    if (!t) return null;
    if (/(recusad|negad|nao aprovad|bloquead|cancelad[ao] por seguranca|codigo|token|senha|fatura (fechou|fechada|disponivel|vence)|vencimento da fatura|pagamento (da|de) fatura|limite disponivel|saldo disponivel|cashback de ate|ganhe|oferta|promoc|emprestimo pre.?aprovado|seguro)/.test(sa) && !/(estorno|reembolso)/.test(sa)) return null;
    var mv = /(R\$|US\$|USD|U\$|EUR|€|BRL)\s*(\d{1,3}(?:[.\s]\d{3})*(?:,\d{2})|\d+(?:[.,]\d{1,2})?)/i.exec(t);
    if (!mv) return null;
    var valor = valorBR(mv[2]); if (!(valor > 0)) return null;
    var moeda = /US|U\$/i.test(mv[1]) ? 'USD' : /EUR|€/i.test(mv[1]) ? 'EUR' : 'BRL';
    var tipo = /(estorno|estornad|reembolso|devolu)/.test(sa) ? 'estorno'
      : /(pix|transferencia|ted|doc)\b.*(recebid|recebeu)|(recebeu|recebido|recebida) (um )?(pix|transferencia|ted)|voce recebeu|credito em conta|deposito recebido/.test(sa) ? 'pix_recebido'
      : /(pix|transferencia|ted)\b.*(enviad|realizad|feit|efetuad)|voce (enviou|transferiu|fez um pix|pagou com pix)|pix (enviado|realizado|agendado)|pagamento (de boleto|realizado|efetuado)|boleto pago/.test(sa) ? 'pix_enviado'
      : /\bdebito\b|compra no debito|cartao de debito/.test(sa) && !/credito/.test(sa) ? 'debito'
      : /(compra|aprovad|transacao|gasto|pagamento com o cartao|uso do cartao)/.test(sa) ? 'compra' : '';
    if (!tipo) return null;
    var mf = /(?:final|terminad[oa] em|\*{2,4}|x{2,4})\s*(\d{4})\b/i.exec(t), final = mf ? mf[1] : '';
    var loja = '', limpa = function (x) { return String(x || '').replace(/\s+(no|com|para|pelo|pela|do|da|via|usando)\s+(seu\s+|o\s+)?(cartao|cartão|app|aplicativo).*$/i, '').replace(/\s+(as|às)\s+\d{1,2}[:h]\d{2}.*$/i, '').replace(/\s+em\s+\d{2}\/\d{2}.*$/i, '').replace(/[.,;:!]+$/, '').replace(/\s{2,}/g, ' ').trim().slice(0, 60); };
    // SMS do Bradesco: "... VALOR DE R$ 23,99 LOJA CIDADE~COMPOSTA." — a loja é o que vem depois do valor
    var br = /bradesco cartoes/.test(sa) && /valor de (?:R\$|US\$) ?[\d.,]+ (.+?)(?: [^ ]*~[^ ]*)?\.?$/i.exec(t);
    // o Bradesco cola a cidade (às vezes cortada) no fim: "DROGARIA EXEMPLO SAO JOSE DO", "HOTEL SAO PAULO"
    if (br) loja = limpa(br[1]).replace(/ +(S(?:AO|\.)? ?J(?:OSE)? ?(?:DO|D)?(?: R[A-Z]*(?: P[A-Z]*)?)?|SAO PAULO|SAO PAUL|RIO PRETO|MIRASSOL|CAMPINAS|BADY BASSITT)$/i, '').trim() || limpa(br[1]);
    else if (tipo === 'pix_enviado') { var mp = /\b(?:para|pra|pro)\s+(?:o |a )?((?:[^.,\n]|\.(?=\S)){2,60})/i.exec(t); if (mp) loja = limpa(mp[1]); }
    else if (tipo === 'pix_recebido') { var mr = /\bde\s+(?!R\$)([A-ZÀ-Ú][^.,\n]{1,60})/.exec(t.slice(mv.index + mv[0].length)) || /\b(?:de|por)\s+(?!R\$)([A-ZÀ-Ú][^.,\n]{1,60})/.exec(t); if (mr) loja = limpa(mr[1]); }
    if (!br && !loja && tipo !== 'pix_recebido') {
      var re = /\bem\s+(?!\d{1,2}\/\d{1,2})(?!seu\b)(?!sua\b)(?!R\$)((?:[^,.;!\n]|\.(?=\S)){2,60})/gi, m;
      while ((m = re.exec(t))) { var c0 = limpa(m[1]); if (c0 && !/^(\d|seu |sua |cartao|cartão|conta)/i.test(c0)) { loja = c0; break; } }
      if (!loja) { var depois = t.slice(mv.index + mv[0].length).replace(/^[\s,.:;-]+/, ''); var md = /^(?:em\s+)?([A-Z0-9*][A-Z0-9 *&.'\/-]{2,50})/.exec(depois); if (md) loja = limpa(md[1]); }
      if (!loja) { var ml = /(?:loja|estabelecimento|local)[:\s]+([^,.;\n]{2,60})/i.exec(t); if (ml) loja = limpa(ml[1]); }
    }
    var mpc = /\b(?:em|parcelad[oa] em)\s+(\d{1,2})\s*(?:x\b|vezes|parcelas)/i.exec(t) || /\b(\d{1,2})\s*x\s+(?:de\s+)?(?:R\$|sem juros)/i.exec(t), parcelas = mpc ? Math.max(1, Math.min(48, +mpc[1])) : 1;
    if (parcelas > 1 && loja) loja = loja.replace(/^(?:em\s+)?\d{1,2}\s*x\s+/i, '').trim();
    var rec = String(recebida || hojeISO()).slice(0, 10), data = rec, md2 = /\b(\d{2})\/(\d{2})(?:\/(\d{2,4}))?\b/.exec(t);
    if (md2) { var ano = md2[3] ? (md2[3].length === 2 ? '20' + md2[3] : md2[3]) : rec.slice(0, 4), d0 = ano + '-' + md2[2] + '-' + md2[1]; if (valida(d0) && d0 <= rec) data = d0; else if (valida(d0) && !md2[3] && d0 > rec) { var d1 = (Number(ano) - 1) + d0.slice(4); if (valida(d1)) data = d1; } }
    return { valor: valor, moeda: moeda, tipo: tipo, final: final, loja: loja, parcelas: parcelas, data: data, banco: bancoDoTexto(String(app || '') + ' ' + t) };
  }
  /** Leva 11: Pix que saiu de um banco e entrou em outro (mesmo valor, até 15 min): é transferência entre as suas contas, não gasto nem receita. */
  function paresTransferencia(lista) {
    var usados = {}, pares = [], t = function (c) { return Date.parse(c.recebida_em || '') || 0; };
    (lista || []).filter(function (c) { return c.tipo === 'pix_enviado' && (c.moeda || 'BRL') === 'BRL'; }).forEach(function (s0) {
      var e = (lista || []).filter(function (c) { return c.tipo === 'pix_recebido' && !usados[c.id] && (c.moeda || 'BRL') === 'BRL' && Math.abs(num(c.valor) - num(s0.valor)) < 0.005 && Math.abs(t(c) - t(s0)) <= 15 * 60000 &&
        (!c.banco || !s0.banco || chaveBanco(c.banco) !== chaveBanco(s0.banco) || (c.conta_id && s0.conta_id && c.conta_id !== s0.conta_id)); })
        .sort(function (a, b) { return Math.abs(t(a) - t(s0)) - Math.abs(t(b) - t(s0)); })[0];
      if (e) { usados[e.id] = usados[s0.id] = 1; pares.push({ saida: s0, entrada: e }); }
    });
    return pares;
  }
  /** O que mostrar quando a notificação não traz o nome da loja/pessoa: o começo do texto, sem o valor. */
  function resumoCaptura(c) {
    var t = String(c.texto || c.titulo || '').replace(/\s+/g, ' ').trim();
    return t.length > 90 ? t.slice(0, 88) + '…' : t;
  }
  /** Cartão ou conta mais provável: pelo final; senão, pelo banco do app (se só houver um). */
  /** Aprende com o que você já lançou: a última notificação lançada com o mesmo final (e banco) diz o cartão ou a conta.
      Trocou o cartão do lançamento depois? O aprendizado segue a troca. */
  function destinoAprendido(db, cap, cartoes) {
    var out = { cartao_id: '', conta_id: '' };
    if (!cap.final) return out;
    var cred = cap.tipo === 'compra' || cap.tipo === 'estorno';
    var usadas = (db.capturas || []).filter(function (c) { return vivo(c) && c.status === 'lancado' && c.lancamento_id && c.final === cap.final && (!c.banco || !cap.banco || chaveBanco(c.banco) === chaveBanco(cap.banco)) && (c.tipo === 'compra' || c.tipo === 'estorno') === cred; })
      .sort(function (a, b) { return String(b.atualizado_em).localeCompare(String(a.atualizado_em)); });
    for (var i = 0; i < usadas.length; i++) {
      var id = usadas[i].lancamento_id, achou = function (t) { return (db[t] || []).find(function (x) { return vivo(x) && x.id === id; }); };
      if (cred) { var k = achou('compras'); if (k && cartoes.some(function (c) { return c.id === k.cartao_id; })) { out.cartao_id = k.cartao_id; return out; } }
      else { var d = achou('despesas') || achou('receitas') || achou('movimentos'); if (d && d.conta_id) { out.conta_id = d.conta_id; return out; } }
    }
    return out;
  }
  function destinoCaptura(db, cap, hoje) {
    var cs = (db.cartoes || []).filter(function (c) { return vivo(c) && !cartaoForaDeUso(c, hoje); }), out = { cartao_id: '', conta_id: '' };
    var porFinal = cap.final ? cs.filter(function (c) { return String(c.final || '') === cap.final; }) : [];
    var doBanco = function (l, campo) { return cap.banco ? l.filter(function (x) { return chaveBanco(x[campo] || x.banco || '').indexOf(chaveBanco(cap.banco)) >= 0 || chaveBanco(cap.banco).indexOf(chaveBanco(x.banco || '')) >= 0 && x.banco; }) : []; };
    var ap = destinoAprendido(db, cap, cs);
    if (ap.cartao_id || ap.conta_id) return ap;
    if (cap.tipo === 'compra' || cap.tipo === 'estorno') {
      var cc = porFinal.filter(function (c) { return c.funcao !== 'debito'; });
      if (cc.length === 1) out.cartao_id = cc[0].id;
      else { var b = doBanco(cs.filter(function (c) { return c.funcao !== 'debito'; }), 'banco'); if (b.length === 1) out.cartao_id = b[0].id; }
    } else {
      var deb = porFinal.filter(function (c) { return c.conta_id; });
      if (deb.length === 1) out.conta_id = deb[0].conta_id;
      else { var ct = doBanco((db.contas || []).filter(vivo), 'banco'); if (ct.length === 1) out.conta_id = ct[0].id; }
    }
    return out;
  }
  /** A mesma compra chegando duas vezes (push + SMS, ou o app disparando 2×): mesmo valor e tipo, mesmo final (ou sem), em até 10 minutos. */
  function capturaRepetida(lista, nova) {
    var t = Date.parse(nova.recebida_em || '') || 0;
    return (lista || []).find(function (c) { return vivo(c) && num(c.valor) === num(nova.valor) && c.tipo === nova.tipo && (!c.final || !nova.final || c.final === nova.final) && Math.abs((Date.parse(c.recebida_em || '') || 0) - t) <= 10 * 60000; }) || null;
  }
  function mesmaNotificacao(a, b) {
    var tx = function (c) { return String(c.texto || '').replace(/\s+/g, ' ').trim(); };
    return tx(a) !== '' && tx(a) === tx(b) && a.tipo === b.tipo && num(a.valor) === num(b.valor) && String(a.banco || '') === String(b.banco || '') && Math.abs((Date.parse(a.recebida_em || '') || 0) - (Date.parse(b.recebida_em || '') || 0)) <= 10 * 60000;
  }
  function capturasPendentes(db) {
    var todas = (db.capturas || []).filter(vivo), pend = function (c) { return (c.status || 'pendente') === 'pendente'; };
    return todas.filter(function (c) {
      // cópia de uma já tratada, ou de outra pendente que veio antes: esconde
      return pend(c) && !todas.some(function (o) { return o.id !== c.id && mesmaNotificacao(o, c) && (!pend(o) || String(o.id) < String(c.id)); });
    }).sort(function (a, b) { return String(b.recebida_em).localeCompare(String(a.recebida_em)); });
  }
  /** Já tem lançamento parecido? (mesmo valor, até 2 dias de diferença, mesmo cartão/conta se souber) */
  function lancamentoParecido(db, cap) {
    var perto = function (d) { return valida(d) && Math.abs(diasAte(cap.data, d)) <= 2; }, v = num(cap.valor);
    if (cap.tipo === 'compra') return (db.compras || []).find(function (k) { return vivo(k) && perto(k.data) && (!cap.cartao_id || k.cartao_id === cap.cartao_id) && (Math.abs(num(k.valor) - v) < 0.01 || Math.abs(num(k.valor) / Math.max(1, num(k.parcelas)) - v) < 0.02); }) || null;
    if (cap.tipo === 'pix_recebido') return (db.receitas || []).concat(db.movimentos || []).find(function (k) { return vivo(k) && perto(k.data) && Math.abs(Math.abs(num(k.valor)) - v) < 0.01; }) || null;
    return (db.despesas || []).concat((db.movimentos || []).filter(function (m) { return num(m.valor) < 0; })).find(function (k) { return vivo(k) && perto(k.data) && Math.abs(Math.abs(num(k.valor)) - v) < 0.01; }) || null;
  }

  /* ---------------- Leva 8.4: IA conselheira — resumo em números para a IA responder com os seus dados ---------------- */
  /** Texto curto com os números do app (sem nomes de pessoas, sem número de cartão). Cada bloco é independente: se um falhar, segue. */
  function contextoConselho(db, hoje) {
    hoje = hoje || hojeISO();
    var mes = mesDe(hoje), L = ['Hoje: ' + dataBR(hoje) + '. Valores em R$.'], cats = {};
    (db.categorias && db.categorias.length ? db.categorias : CATEGORIAS_PADRAO).forEach(function (c) { cats[c.id] = c.nome; });
    var bloco = function (fn) { try { fn(); } catch (e) { /* segue sem o bloco */ } };
    bloco(function () {
      L.push('', 'PRÓXIMOS MESES (entra / comprometido / sobra):');
      projecao(db, mes, 4).forEach(function (p) { L.push('- ' + mesBR(p.mes) + ': ' + brl(p.entra) + ' / ' + brl(p.comprometido) + ' / ' + brl(p.sobra) + (p.terminam && p.terminam.length ? ' (terminam: ' + p.terminam.length + ' parcelas/dívidas)' : '')); });
    });
    bloco(function () {
      var v = visaoMes(db, mes), c = v.comprometido;
      L.push('', 'COMPROMETIDO EM ' + mesBR(mes).toUpperCase() + ': faturas ' + brl(c.totalFaturas) + ', empréstimos fora da folha ' + brl(c.foraDaFolha) + ', gastos nas contas ' + brl(c.contas) + ', recorrentes ' + brl(c.totalRecorrentes) + ', contas a pagar ' + brl(c.totalContasPagar || 0) + '.');
      (c.faturas || []).forEach(function (f) { L.push('- fatura ' + (f.cartao.nome || 'cartão') + ': ' + brl(f.total) + ' (vence ' + dataBR(f.vencimento) + ', ' + f.status + ')'); });
    });
    bloco(function () {
      var g = {}, n = 0;
      [mesAdd(mes, -3), mesAdd(mes, -2), mesAdd(mes, -1)].forEach(function (m) { var x = gastosPorCategoria(db, m); Object.keys(x).forEach(function (k) { var r = raizCategoria(db, k) || k; g[r] = (g[r] || 0) + num(x[k]); }); n++; });
      var top = Object.keys(g).filter(function (k) { return g[k] > 0.5; }).sort(function (a, b) { return g[b] - g[a]; }).slice(0, 10);
      if (top.length) { L.push('', 'GASTO MÉDIO POR MÊS (últimos 3 meses), por categoria:'); top.forEach(function (k) { L.push('- ' + (cats[k] || 'Sem categoria') + ': ' + brl(r2(g[k] / n))); }); }
      var a = gastosPorCategoria(db, mes), ga = {}; Object.keys(a).forEach(function (k) { var r = raizCategoria(db, k) || k; ga[r] = (ga[r] || 0) + num(a[k]); });
      var ta = Object.keys(ga).filter(function (k) { return ga[k] > 0.5; }).sort(function (x, y) { return ga[y] - ga[x]; }).slice(0, 10);
      if (ta.length) { L.push('', 'GASTO EM ' + mesBR(mes).toUpperCase() + ' ATÉ AGORA, por categoria:'); ta.forEach(function (k) { L.push('- ' + (cats[k] || 'Sem categoria') + ': ' + brl(r2(ga[k]))); }); }
    });
    bloco(function () {
      var fr = freioMes(db, mes);
      if (fr.length) { L.push('', 'TETOS DO MÊS (freio de gastos):'); fr.forEach(function (f) { L.push('- ' + f.cat.nome + ': gastou ' + brl(f.gasto) + ' de ' + brl(f.teto) + (f.resta < 0 ? ' (passou ' + brl(-f.resta) + ')' : ' (resta ' + brl(f.resta) + ')')); }); }
    });
    bloco(function () {
      var pl = planoDividas(db, mes, {});
      if (pl.dividas.length) {
        L.push('', 'DÍVIDAS: saldo total ' + brl(pl.saldo) + ', parcelas/mês ' + brl(pl.parcelas) + ', livre de dívidas em ' + (pl.livreAntes === 'nunca' ? 'nunca (no ritmo atual alguma dívida não acaba: os juros comem o pagamento)' : mesBR(String(pl.livreAntes).slice(0, 7)) + ', juros até lá ' + brl(pl.jurosAntes)) + '.');
        pl.dividas.forEach(function (d) { L.push('- ' + (d.nome || d.tipo || 'dívida') + ': saldo ' + brl(d.saldo) + ', parcela ' + brl(d.parcela) + (d.taxaConhecida ? ', juros ' + String(d.taxa).replace('.', ',') + '% a.m.' : ', juros desconhecidos')); });
      }
    });
    bloco(function () {
      var cp = contasAPagar(db, hoje, 15).filter(function (x) { return x.dias <= 15; });
      if (cp.length) { L.push('', 'VENCE NOS PRÓXIMOS 15 DIAS:'); cp.slice(0, 12).forEach(function (x) { L.push('- ' + (x.dias < 0 ? 'VENCIDA ' : '') + dataBR(x.vencimento) + ' ' + x.descricao + ': ' + brl(x.valor)); }); }
    });
    bloco(function () { var r = resumoRecorrentes(db, mes); if (r.ativas.length) L.push('', 'ASSINATURAS/RECORRENTES: ' + r.ativas.length + ', ' + brl(r.mensal) + ' por mês (' + brl(r.anual) + ' por ano): ' + r.ativas.slice(0, 12).map(function (x) { return (x.nome || x.loja) + ' ' + brl(valorRec(x, mes)); }).join('; ') + '.'); });
    bloco(function () { var c = carteira(db); if (c.total > 0) L.push('', 'INVESTIMENTOS: total ' + brl(c.total) + ' (seu: ' + brl(c.meu) + '), rendimento acumulado ' + brl(c.rendimento) + '.'); });
    bloco(function () {
      var cs = (db.contas || []).filter(vivo).map(function (c) { var t = 0; saldosConta(c).forEach(function (x) { if (x.moeda === 'BRL') t += num(x.valor); }); return { n: c.apelido || c.banco, s: r2(t) }; });
      if (cs.length) L.push('', 'SALDOS DAS CONTAS: ' + cs.map(function (c) { return c.n + ' ' + brl(c.s); }).join('; ') + '.');
    });
    var txt = L.join('\n');
    (db.pessoas || []).forEach(function (pe) {   // nomes de pessoas não saem do app
      String(pe.nome || '').split(/\s+/).concat([String(pe.nome || '')]).filter(function (n) { return n.length >= 3; }).sort(function (a, b) { return b.length - a.length; }).forEach(function (n) {
        txt = txt.replace(new RegExp(n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), 'alguém');
      });
    });
    return txt;
  }

  /* ---------------- Leva 10.2: e-mails em HTML (lembrete diário e resumo semanal) e conta a pagar parcelada ---------------- */
  var APP_URL_PADRAO = 'https://denisjuunior.github.io/minhas-financas/';
  function h_(t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  var MES_CURTO = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];
  var COR = { verde: '#1F5A45', verdeClaro: '#E8F1EC', verm: '#B3261E', vermClaro: '#FCEDEB', ambar: '#9A6A00', ambarClaro: '#FFF4D6', cinza: '#6B6B66', linha: '#ECE9E2', fundo: '#F3F1EC', azul: '#2F5D86', azulClaro: '#EAF1F8' };
  function emailBase(o) {
    // o: { preheader, titulo, destaque, sub, alerta:{texto,cor,fundo}, blocos:[html], botao:{texto,url}, rodape }
    return '<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head><body style="margin:0;padding:0;background:' + COR.fundo + ';font-family:Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#1d1d1b">' +
      '<span style="display:none;max-height:0;overflow:hidden;opacity:0">' + h_(o.preheader || '') + '</span>' +
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:' + COR.fundo + '"><tr><td align="center" style="padding:20px 10px">' +
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:18px;overflow:hidden;border:1px solid ' + COR.linha + '">' +
      '<tr><td style="background:' + COR.verde + ';padding:22px 24px 20px;color:#ffffff">' +
        '<div style="font-size:12px;letter-spacing:.12em;text-transform:uppercase;opacity:.8">Minhas Finanças · ' + h_(o.titulo) + '</div>' +
        '<div style="font-size:30px;font-weight:700;margin-top:6px;line-height:1.15">' + h_(o.destaque) + '</div>' +
        (o.sub ? '<div style="font-size:14px;margin-top:6px;opacity:.9">' + h_(o.sub) + '</div>' : '') + '</td></tr>' +
      (o.alerta ? '<tr><td style="padding:14px 24px 0"><div style="background:' + o.alerta.fundo + ';color:' + o.alerta.cor + ';border-radius:12px;padding:12px 14px;font-size:14px;font-weight:600">' + o.alerta.texto + '</div></td></tr>' : '') +
      (o.blocos || []).map(function (b) { return '<tr><td style="padding:16px 24px 0">' + b + '</td></tr>'; }).join('') +
      (o.botao ? '<tr><td align="center" style="padding:22px 24px 6px"><a href="' + h_(o.botao.url) + '" style="display:inline-block;background:' + COR.verde + ';color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:13px 26px;border-radius:12px">' + h_(o.botao.texto) + '</a></td></tr>' : '') +
      '<tr><td style="padding:14px 24px 22px;font-size:11.5px;color:' + COR.cinza + ';line-height:1.5;text-align:center">' + (o.rodape || '') + '</td></tr>' +
      '</table></td></tr></table></body></html>';
  }
  function tituloBloco(t, cor, total) { return '<div style="font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:' + cor + ';margin:0 0 8px">' + h_(t) + (total != null ? ' · R$ ' + brl(total) : '') + '</div>'; }
  function linhaConta(x) {
    var d = String(x.vencimento || ''), cor = x.dias < 0 ? COR.verm : x.dias === 0 ? COR.ambar : COR.verde, fundo = x.dias < 0 ? COR.vermClaro : x.dias === 0 ? COR.ambarClaro : COR.verdeClaro;
    var quando = x.dias < 0 ? 'venceu há ' + (-x.dias) + ' dia' + (x.dias < -1 ? 's' : '') : x.dias === 0 ? 'vence hoje' : x.dias === 1 ? 'vence amanhã' : 'em ' + x.dias + ' dias';
    var tag = { fatura: 'Fatura do cartão', recorrente: 'Recorrente', amigo: 'Devolver', conta: 'Conta' }[x.origem] || '';
    return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid ' + (x.dias < 0 ? '#F2C9C4' : COR.linha) + ';border-radius:12px;margin-bottom:8px"><tr>' +
      '<td width="58" style="padding:10px 0 10px 10px"><div style="width:48px;background:' + fundo + ';color:' + cor + ';border-radius:10px;text-align:center;padding:6px 0"><div style="font-size:18px;font-weight:700;line-height:1">' + d.slice(8, 10) + '</div><div style="font-size:10px;font-weight:700">' + (MES_CURTO[+d.slice(5, 7) - 1] || '') + '</div></div></td>' +
      '<td style="padding:10px 8px"><div style="font-size:14.5px;font-weight:600">' + h_(x.descricao) + '</div><div style="font-size:12px;color:' + (x.dias < 0 ? COR.verm : COR.cinza) + ';margin-top:2px">' + (tag ? '<span style="background:' + COR.azulClaro + ';color:' + COR.azul + ';border-radius:6px;padding:1px 6px;margin-right:6px">' + tag + '</span>' : '') + quando + '</div></td>' +
      '<td align="right" style="padding:10px 12px;font-size:15px;font-weight:700;white-space:nowrap">R$ ' + brl(x.valor) + '</td></tr></table>';
  }
  /** E-mail diário: contas vencidas, de hoje e dos próximos dias + o que chegou do celular e espera lançamento. */
  function emailLembrete(itens, pendentes, url) {
    itens = itens || []; pendentes = pendentes || [];
    var venc = itens.filter(function (x) { return x.dias < 0; }), hj = itens.filter(function (x) { return x.dias === 0; }), prox = itens.filter(function (x) { return x.dias > 0; });
    var soma = function (l) { return r2(l.reduce(function (t, x) { return t + num(x.valor); }, 0)); }, tot = soma(itens), blocos = [];
    if (venc.length) blocos.push(tituloBloco('Vencidas', COR.verm, soma(venc)) + venc.map(linhaConta).join(''));
    if (hj.length) blocos.push(tituloBloco('Vencem hoje', COR.ambar, soma(hj)) + hj.map(linhaConta).join(''));
    if (prox.length) blocos.push(tituloBloco('Próximos dias', COR.verde, soma(prox)) + prox.map(linhaConta).join(''));
    if (pendentes.length) blocos.push(tituloBloco('📥 Esperando você lançar', COR.azul) + '<div style="background:' + COR.azulClaro + ';border-radius:12px;padding:10px 12px">' + pendentes.slice(0, 10).map(function (c) {
      return '<div style="display:flex;justify-content:space-between;font-size:13.5px;padding:4px 0;border-bottom:1px solid #D9E5F1"><span>' + dataBR(c.data).slice(0, 5) + ' · ' + h_(c.loja || c.tipo) + '</span><b style="float:right">R$ ' + brl(c.valor) + '</b></div>'; }).join('') + '</div>');
    var assunto = itens.length ? (venc.length ? '⚠ ' + venc.length + ' vencida' + (venc.length > 1 ? 's' : '') + ' · ' : '') + itens.length + ' conta' + (itens.length > 1 ? 's' : '') + ' a pagar · R$ ' + brl(tot) : '📥 ' + pendentes.length + ' lançamento' + (pendentes.length > 1 ? 's' : '') + ' esperando você';
    return { assunto: 'Minhas Finanças: ' + assunto, html: emailBase({ preheader: assunto, titulo: 'contas a pagar', destaque: itens.length ? 'R$ ' + brl(tot) : pendentes.length + ' esperando', sub: itens.length ? itens.length + ' conta' + (itens.length > 1 ? 's' : '') + (venc.length ? ' · ' + venc.length + ' vencida' + (venc.length > 1 ? 's' : '') : '') + (hj.length ? ' · ' + hj.length + ' hoje' : '') : 'lançamentos que chegaram do celular',
      alerta: venc.length ? { texto: '⚠ Você tem ' + venc.length + ' conta' + (venc.length > 1 ? 's vencidas' : ' vencida') + ' somando R$ ' + brl(soma(venc)) + '. Pague ou marque como paga para parar os juros e o aviso.', cor: COR.verm, fundo: COR.vermClaro } : null,
      blocos: blocos, botao: { texto: 'Abrir o Minhas Finanças', url: url || APP_URL_PADRAO }, rodape: 'Você recebe este e-mail porque ligou o lembrete em Dívidas › A pagar.<br>Para desligar ou mudar os dias, toque em "Lembrete por e-mail" no app.' }) };
  }
  /** E-mail do resumo semanal (Leva 8.3) em HTML. */
  function emailResumoSemanal(r, url) {
    var tile = function (rot, v, cor) { return '<td width="50%" style="padding:0 4px"><div style="background:' + COR.fundo + ';border-radius:12px;padding:12px"><div style="font-size:12px;color:' + COR.cinza + '">' + rot + '</div><div style="font-size:20px;font-weight:700;color:' + cor + '">R$ ' + brl(v) + '</div></div></td>'; };
    var blocos = ['<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>' + tile('Entrou', r.entra, COR.verde) + tile('Saiu (' + r.nSai + ')', r.sai, COR.verm) + '</tr></table>'];
    if (r.maiores.length) blocos.push(tituloBloco('Maiores saídas', COR.cinza) + r.maiores.map(function (x) { return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-bottom:1px solid ' + COR.linha + '"><tr><td style="padding:8px 0;font-size:14px"><b>' + h_(x.desc) + '</b><div style="font-size:12px;color:' + COR.cinza + '">' + dataBR(x.data).slice(0, 5) + ' · ' + h_(x.onde) + '</div></td><td align="right" style="font-size:14.5px;font-weight:700;white-space:nowrap">R$ ' + brl(x.valor) + '</td></tr></table>'; }).join(''));
    if (r.vencer.length) blocos.push(tituloBloco('Vence nos próximos 10 dias', COR.ambar) + r.vencer.map(linhaConta).join(''));
    if (r.freio.length) blocos.push(tituloBloco('Freio de gastos do mês', COR.verde) + r.freio.map(function (f) {
      var pct = Math.min(100, Math.round(num(f.gasto) / Math.max(1, num(f.teto)) * 100)), cor = f.nivel === 'estourou' ? COR.verm : pct >= 80 ? COR.ambar : COR.verde;
      return '<div style="margin-bottom:10px"><div style="font-size:13.5px"><b>' + h_(f.cat.nome) + '</b><span style="float:right;color:' + cor + '">' + (f.resta < 0 ? 'passou R$ ' + brl(-f.resta) : 'resta R$ ' + brl(f.resta)) + '</span></div>' +
        '<div style="background:' + COR.linha + ';border-radius:6px;height:8px;margin-top:5px"><div style="background:' + cor + ';width:' + pct + '%;height:8px;border-radius:6px"></div></div><div style="font-size:11.5px;color:' + COR.cinza + ';margin-top:3px">R$ ' + brl(f.gasto) + ' de R$ ' + brl(f.teto) + '</div></div>'; }).join(''));
    return emailBase({ preheader: 'Saiu R$ ' + brl(r.sai) + ' na semana', titulo: 'sua semana', destaque: 'Saiu R$ ' + brl(r.sai), sub: 'Semana de ' + dataBR(r.de).slice(0, 5) + ' a ' + dataBR(r.ate).slice(0, 5), blocos: blocos, botao: { texto: 'Abrir o Minhas Finanças', url: url || APP_URL_PADRAO },
      rodape: 'Resumo de toda segunda. Para desligar: Mais › Resumo semanal por e-mail.' });
  }
  /** Conta a pagar parcelada: valor total (dividido) ou de cada parcela; vencimentos mês a mês no mesmo dia. */
  function parcelasConta(valor, n, modo, venc) {
    n = Math.max(1, Math.min(60, Math.round(num(n)) || 1));
    var vs = modo === 'parcela' ? Array.apply(null, Array(n)).map(function () { return r2(num(valor)); }) : parcelas(valor, n), dia = +String(venc).slice(8, 10) || 1, m0 = mesDe(venc);
    return vs.map(function (v, i) { return { n: i + 1, de: n, valor: v, vencimento: dataNoMes(mesAdd(m0, i), dia) }; });
  }

  /* ---------------- Leva 6: investimentos (Tesouro, CDB, títulos) — seu e de terceiros ---------------- */
  var TIPOS_INV = { tesouro_selic: 'Tesouro Selic', tesouro_ipca: 'Tesouro IPCA+', tesouro_pre: 'Tesouro Prefixado', cdb: 'CDB', lci_lca: 'LCI / LCA', lc: 'LC', poupanca: 'Poupança', caixinha: 'Caixinha / cofrinho', pgbl: 'Previdência PGBL', vgbl: 'Previdência VGBL', outro: 'Outro' };
  /** Leva 10.3: saldo de uma aplicação numa data (último saldo informado até a data + aplicações − resgates depois dele). */
  function saldoInvestEm(db, id, data) {
    var movs = (db.invest_movs || []).filter(function (m) { return vivo(m) && m.investimento_id === id && String(m.data) <= data; }).sort(function (a, b) { return a.data < b.data ? -1 : a.data > b.data ? 1 : (a.tipo === 'saldo' ? 1 : 0) - (b.tipo === 'saldo' ? 1 : 0); });
    var sd = 0; movs.forEach(function (m) { var v = num(m.valor); if (m.tipo === 'aporte') sd += v; else if (m.tipo === 'resgate') sd -= v; else if (m.tipo === 'saldo') sd = v; });
    return r2(sd);
  }
  /** Leva 10.3: previdência privada no ano — aportes seus (PGBL deduz até 12%), saldo em 31/12 (VGBL vai em Bens e Direitos). */
  function previdenciaIR(db, ano) {
    ano = String(ano);
    var planos = (db.investimentos || []).filter(function (x) { return vivo(x) && (x.tipo === 'pgbl' || x.tipo === 'vgbl'); }).map(function (x) {
      var ap = 0, rs = 0;
      (db.invest_movs || []).forEach(function (m) { if (!vivo(m) || m.investimento_id !== x.id || String(m.data).slice(0, 4) !== ano || (m.dono || 'eu') !== 'eu') return; if (m.tipo === 'aporte') ap += num(m.valor); else if (m.tipo === 'resgate') rs += num(m.valor); });
      return { id: x.id, nome: x.nome, tipo: x.tipo, instituicao: x.instituicao || '', cnpj: x.cnpj || '', regime: x.regime_ir || '', aportes: r2(ap), resgates: r2(rs), saldoFim: saldoInvestEm(db, x.id, ano + '-12-31'), saldoAntes: saldoInvestEm(db, x.id, (Number(ano) - 1) + '-12-31') };
    });
    var soma = function (t, k) { return r2(planos.filter(function (p) { return p.tipo === t; }).reduce(function (s0, p) { return s0 + p[k]; }, 0)); };
    return { planos: planos, pgblAportes: soma('pgbl', 'aportes'), vgblAportes: soma('vgbl', 'aportes'), vgblSaldo: soma('vgbl', 'saldoFim') };
  }
  var TAXA_REF_PADRAO = 13.75;   // Selic em dez/2026; o usuário ajusta no plano
  /** Leva 10: Selic automática (Banco Central) quando você não fixou uma taxa à mão. */
  function selicAtual(db) { var c = json(configObj(db.config).selic, null); return c && num(c.valor) > 0 ? { valor: num(c.valor), data: c.data || '', em: c.em || '' } : null; }
  function taxaRef(db) { var cf = configObj(db.config), t = num(cf.taxa_ref_aa), sel = selicAtual(db); if (cf.taxa_ref_modo !== 'auto' && t > 0 && (cf.taxa_ref_modo === 'manual' || !sel)) return t; return sel ? sel.valor : (t > 0 ? t : TAXA_REF_PADRAO); }
  function taxaInv(db, inv) { var t = num(inv && inv.taxa_aa); return t > 0 ? t : taxaRef(db); }
  function mensalDeAnual(aa) { return Math.pow(1 + aa / 100, 1 / 12) - 1; }
  /** Saldo, quanto foi aplicado, rendimento e quanto é de cada dono ('eu' ou a pessoa). A parte de cada um segue o quanto cada um aplicou (líquido). */
  function situacaoInvest(db, id) {
    var inv = (db.investimentos || []).find(function (x) { return x.id === id; }); if (!inv) return null;
    var movs = (db.invest_movs || []).filter(function (m) { return vivo(m) && m.investimento_id === id; }).sort(function (a, b) { return a.data < b.data ? -1 : a.data > b.data ? 1 : (a.tipo === 'saldo' ? 1 : 0) - (b.tipo === 'saldo' ? 1 : 0); });
    var saldo = 0, contrib = {}, ult = '', atualizado = '';
    movs.forEach(function (m) {
      var v = num(m.valor), d = m.dono || 'eu';
      if (m.tipo === 'aporte') { saldo += v; contrib[d] = (contrib[d] || 0) + v; }
      else if (m.tipo === 'resgate') { saldo -= v; contrib[d] = (contrib[d] || 0) - v; }
      else if (m.tipo === 'saldo') { saldo = v; atualizado = m.data; }
      ult = m.data;
    });
    var aplicado = 0; Object.keys(contrib).forEach(function (d) { contrib[d] = Math.max(0, r2(contrib[d])); aplicado += contrib[d]; });
    saldo = r2(saldo); aplicado = r2(aplicado);
    var porDono = {}; Object.keys(contrib).forEach(function (d) { if (contrib[d] > 0) porDono[d] = r2(aplicado > 0 ? saldo * contrib[d] / aplicado : 0); });
    if (!Object.keys(porDono).length && saldo) porDono[inv.dono || 'eu'] = saldo;
    return { investimento: inv, movimentos: movs, saldo: saldo, aplicado: aplicado, rendimento: r2(saldo - aplicado), porDono: porDono, atualizadoEm: atualizado || ult, taxa: taxaInv(db, inv) };
  }
  function carteira(db) {
    var lista = (db.investimentos || []).filter(function (x) { return vivo(x) && !bool(x.encerrado); }).map(function (x) { return situacaoInvest(db, x.id); });
    var total = 0, rend = 0, porDono = {};
    lista.forEach(function (s) { total += s.saldo; rend += s.rendimento; Object.keys(s.porDono).forEach(function (d) { porDono[d] = r2((porDono[d] || 0) + s.porDono[d]); }); });
    return { aplicacoes: lista.sort(function (a, b) { return b.saldo - a.saldo; }), total: r2(total), meu: r2(porDono.eu || 0), terceiros: r2(total - (porDono.eu || 0)), rendimento: r2(rend), porDono: porDono };
  }
  /** Previsão até a meta (ex.: dez/2027): o seu patrimônio rende pela taxa das suas aplicações e recebe a sobra de cada mês (só quando sobra).
      Também diz a partir de quando você deixa de fechar mês no vermelho. */
  function previsaoInvest(db, ate, hoje) {
    hoje = hoje || hojeISO();
    var cfg = configObj(db.config), ini = mesDe(hoje), fim = /^\d{4}-\d{2}$/.test(ate || '') ? ate : (cfg.meta_invest_mes || '2027-12');
    var pct = cfg.aporte_pct === '' || cfg.aporte_pct == null ? 100 : Math.max(0, Math.min(100, num(cfg.aporte_pct)));
    var c = carteira(db), meu = c.meu, terc = c.terceiros;
    var pesoTaxa = 0, somaTaxa = 0;
    c.aplicacoes.forEach(function (s) { var v = s.porDono.eu || 0; pesoTaxa += v; somaTaxa += v * s.taxa; });
    var taxaMeu = pesoTaxa > 0 ? somaTaxa / pesoTaxa : taxaRef(db), im = mensalDeAnual(taxaMeu), it = mensalDeAnual(taxaRef(db));
    var n = Math.max(1, mesesEntre(ini, fim) + 1), serie = [], aportes = 0, base = meu;
    for (var k = 0; k < n; k++) {
      var m = mesAdd(ini, k), v = visaoMes(db, m), aporte = v.sobra > 0 ? r2(v.sobra * pct / 100) : 0;
      meu = r2(meu * (1 + im) + aporte); terc = r2(terc * (1 + it)); aportes += aporte;
      serie.push({ mes: m, sobra: v.sobra, aporte: aporte, meu: meu, terceiros: terc });
    }
    var semDivida = null;
    for (var j = serie.length - 1; j >= 0; j--) { if (serie[j].sobra < 0) break; semDivida = serie[j].mes; }
    var meta = num(cfg.meta_invest_valor);
    return { ate: fim, taxaMeu: r2(taxaMeu), pctAporte: pct, serie: serie, inicial: r2(base), final: serie.length ? serie[serie.length - 1].meu : r2(base), aportes: r2(aportes),
      rendimento: r2((serie.length ? serie[serie.length - 1].meu : base) - base - aportes), semDivida: semDivida, meta: meta, pctMeta: meta > 0 ? Math.round((serie.length ? serie[serie.length - 1].meu : base) / meta * 100) : null };
  }
  /* ---------------- Leva 5.3: compras recorrentes (academia, celular, convênio, clubes…) até cancelar ---------------- */
  function diaRec(r) { return Math.min(31, Math.max(1, Math.round(num(r.dia)) || 1)); }
  /** Cobra naquele mês? Começa em mes_inicio e segue até a data do cancelamento (se cancelou antes do dia da cobrança, aquele mês já não vem). */
  function recorrenteAtiva(r, mes) {
    if (!r || !vivo(r) || !/^\d{4}-\d{2}$/.test(String(r.mes_inicio || ''))) return false;
    if (mes < r.mes_inicio) return false;
    if (valida(r.cancelada_em)) { var mc = mesDe(r.cancelada_em); if (mes > mc) return false; if (mes === mc && +r.cancelada_em.slice(8, 10) < diaRec(r)) return false; }
    return true;
  }
  /** Valor da recorrente no mês: o valor de cadastro ou o último reajuste até aquele mês (reajuste de junho não mexe em jan–mai). */
  function valorRec(r, mes) {
    var v = num(r.valor), rj = (json(r.reajustes, []) || []).filter(function (x) { return x && /^\d{4}-\d{2}$/.test(x.mes) && num(x.valor) > 0; }).sort(function (a, b) { return a.mes < b.mes ? -1 : 1; });
    rj.forEach(function (x) { if (x.mes <= mes) v = num(x.valor); });
    return r2(v);
  }
  function lojaRec(r) { return chaveLoja(r.loja || r.nome || ''); }
  function bateLoja(r, texto) { var l = lojaRec(r); if (!l) return false; return chaveLoja(texto).indexOf(l) >= 0 || semAcento(texto).indexOf(l) >= 0; }
  /** Já veio no mês? (lançada à mão, importada da fatura ou debitada no extrato) */
  function recorrenteLancada(db, r, mes) {
    if (r.cobranca === 'boleto') return (db.contas_pagar || []).find(function (c) { return vivo(c) && c.recorrente_id === r.id && c.mes === mes && bool(c.paga); }) || null;   // Leva 6.1: boleto só sai da previsão quando você quita
    var k = (db.compras || []).find(function (c) { return vivo(c) && mesDe(c.data) === mes && (c.recorrente_id === r.id || ((!r.cartao_id || c.cartao_id === r.cartao_id) && !r.conta_id && bateLoja(r, c.descricao))); });
    if (k) return k;
    return (db.movimentos || []).find(function (m) { return vivo(m) && mesDe(m.data) === mes && num(m.valor) < 0 && (!r.conta_id || m.conta_id === r.conta_id) && !r.cartao_id && bateLoja(r, (m.descricao || '') + ' ' + (m.detalhe || '')); }) || null;
  }
  /** Recorrentes que ainda vão cobrar no mês (entram na previsão do Comprometido). */
  function recorrentesPrevistas(db, mes) {
    return (db.recorrentes || []).filter(function (r) { return recorrenteAtiva(r, mes) && !recorrenteLancada(db, r, mes); });
  }
  function recorrenteDe(db, texto, ondeId) {
    return (db.recorrentes || []).filter(vivo).find(function (r) { return bateLoja(r, texto) && (!ondeId || r.cartao_id === ondeId || r.conta_id === ondeId || (!r.cartao_id && !r.conta_id)); }) || null;
  }
  function compraDaRecorrente(r, mes, id) {
    var dv = divisaoDeItens(r.itens, valorRec(r, mes), r.categoria_id || '');
    return Object.assign({ id: id, cartao_id: r.cartao_id || '', data: dataNoMes(mes, diaRec(r)), descricao: String(r.loja || r.nome || 'Recorrente').toLocaleUpperCase('pt-BR'), fantasia: r.nome || '', valor: valorRec(r, mes), parcelas: 1, tipo: 'compra',
      categoria_id: r.categoria_id || '', recorrente_id: r.id, ir_tipo: r.ir_tipo || '', ir_prestador: r.ir_tipo ? r.ir_prestador || '' : '', ir_doc: r.ir_tipo ? r.ir_doc || '' : '', ir_beneficiario: r.ir_tipo ? 'Eu' : '' }, dv.obs ? { categoria_id: dv.categoria_id, rateio: dv.rateio, obs: dv.obs } : {});
  }
  /** Leva 8.3.1: transforma uma compra (importada ou lançada) numa recorrente — todo mês, no mesmo cartão, mesmo dia e valor, até cancelar. */
  function recorrenteDaCompra(k, cartao) {
    var desc = String(k.descricao || '').trim(), nome = String(k.fantasia || '').trim() || desc.toLowerCase().replace(/(^|\s)\S/g, function (x) { return x.toUpperCase(); });
    var v = num(k.parcelas) > 1 ? parcelas(k.valor, k.parcelas)[0] : num(k.valor);
    return { nome: nome.slice(0, 80), loja: chaveLoja(desc) || chaveLoja(nome), valor: r2(v), dia: +String(k.data).slice(8, 10) || 1, mes_inicio: mesDe(k.data),
      cartao_id: k.cartao_id || '', conta_id: '', categoria_id: k.categoria_id || '', cobranca: 'cartao', ir_tipo: k.ir_tipo || '', ir_prestador: k.ir_prestador || '', ir_doc: k.ir_doc || '', reajustes: '' };
  }
  /** Resumo: quanto as recorrentes ativas custam por mês e por ano. */
  function resumoRecorrentes(db, mes) {
    var at = (db.recorrentes || []).filter(function (r) { return recorrenteAtiva(r, mes); }), mensal = r2(at.reduce(function (s0, r) { return s0 + valorRec(r, mes); }, 0)), porCat = {};
    at.forEach(function (r) { var c = r.categoria_id || ''; porCat[c] = r2((porCat[c] || 0) + valorRec(r, mes)); });
    return { ativas: at, mensal: mensal, anual: r2(mensal * 12), porCategoria: porCat };
  }
  /* ---------------- Leva 5.2: empréstimo pago em parcelas e rodízio (assinatura dividida) ---------------- */
  function dataMaisMeses(d, k) { return dataNoMes(mesAdd(mesDe(d), k), +String(d).slice(8, 10) || 1); }
  /** Empréstimo "emprestei 250 para ela pagar em 5x": vira 5 parcelas, uma por mês, a partir da 1ª. */
  function parcelasEmprestimo(l) {
    var n = Math.round(num(l.parcelas));
    if (l.tipo !== 'emprestei' || n < 2 || !(num(l.valor) > 0)) return [l];
    var vs = parcelas(num(l.valor), n), d0 = valida(l.primeira) ? l.primeira : dataMaisMeses(l.data, 1);
    return vs.map(function (v, k) {
      return Object.assign({}, l, { id: l.id + '#' + (k + 1), data: dataMaisMeses(d0, k), valor: v, parcela: k + 1, de: n, emprestimo_em: l.data, emprestimo_total: num(l.valor),
        obs: 'Parcela ' + (k + 1) + '/' + n + ' do empréstimo de ' + brl(num(l.valor)) + ' em ' + dataBR(l.data) + (l.obs ? ' · ' + l.obs : '') });
    });
  }
  /** De quem é a vez no rodízio naquele mês: 'eu' ou o id da pessoa. */
  function turnoRodizio(r, mes) {
    var ordem = (json(r && r.sequencia, []) || []).filter(Boolean), ini = String(r && r.mes_inicio || '');
    if (!ordem.length || !/^\d{4}-\d{2}$/.test(ini)) return null;
    var k = mesesEntre(ini, mes); if (k < 0) return null;
    return ordem[k % ordem.length];
  }
  function lojaRodizio(r) { return chaveLoja(r.loja || r.nome || ''); }
  /** O lançamento da fatura é de um rodízio? (pela loja: "SPOTIFY" bate com "PG *SPOTIFY BR") */
  function rodizioDaCompra(db, descricao, data) {
    var ch = chaveLoja(descricao), d = semAcento(descricao);
    var r = (db.rodizios || []).find(function (x) { var l = lojaRodizio(x); return vivo(x) && x.ativo !== false && x.ativo !== 'false' && l && (ch.indexOf(l) >= 0 || d.indexOf(l) >= 0); });
    return r ? { rodizio: r, quem: turnoRodizio(r, mesDe(data)) } : null;
  }
  /** Já tem o lançamento do rodízio no mês? (lançado à mão ou importado da fatura) */
  function rodizioLancado(db, r, mes) {
    var l = lojaRodizio(r);
    return (db.compras || []).find(function (k) {
      if (!vivo(k) || mesDe(k.data) !== mes) return false;
      if (k.rodizio_id === r.id) return true;
      return l && (!r.cartao_id || k.cartao_id === r.cartao_id) && Math.abs(num(k.valor) - num(r.valor)) < 0.015 && chaveLoja(k.descricao).indexOf(l) >= 0;
    }) || null;
  }
  function compraDoRodizio(r, mes, id) {
    var quem = turnoRodizio(r, mes), v = r2(num(r.valor)), dia = Math.min(28, Math.max(1, Math.round(num(r.dia)) || 1));
    return { id: id, cartao_id: r.cartao_id || '', data: mes + '-' + pad(dia), descricao: String(r.nome || 'Assinatura').toLocaleUpperCase('pt-BR'), fantasia: r.nome || '', valor: v, parcelas: 1, tipo: 'compra',
      categoria_id: r.categoria_id || 'cat-assinaturas', pessoa_id: quem && quem !== 'eu' ? quem : '', pessoa_valor: quem && quem !== 'eu' ? v : 0, rodizio_id: r.id, obs: quem && quem !== 'eu' ? 'Rodízio: vez de quem paga' : 'Rodízio: minha vez' };
  }
  /* ---------------- Leva 5.2: bolão / vaquinha ---------------- */
  function participantesBolao(b) { return (json(b && b.participantes, []) || []).filter(function (p) { return p && p.pessoa_id; }).map(function (p) { return { pessoa_id: p.pessoa_id, valor: r2(num(p.valor)) }; }); }
  function catBolao(db, bolaoId) { var b = (db.boloes || []).find(function (x) { return x.id === bolaoId; }); return (b && b.categoria_id) || 'cat-apostas'; }
  /** Quanto entrou da galera, quanto você pagou, sua cota e quem ainda não pagou. */
  function resumoBolao(db, id) {
    var b = (db.boloes || []).find(function (x) { return x.id === id; }); if (!b) return null;
    var movs = (db.movimentos || []).filter(function (m) { return vivo(m) && m.tipo === 'bolao' && m.bolao_id === id; }).sort(function (a, c) { return a.data < c.data ? -1 : a.data > c.data ? 1 : 0; });
    var arrecadado = 0, pago = 0, porPessoa = {};
    movs.forEach(function (m) { var v = valorMovBRL(db, m); if (v > 0) { arrecadado += v; if (m.pessoa_id) porPessoa[m.pessoa_id] = r2((porPessoa[m.pessoa_id] || 0) + v); } else pago += -v; });
    var parts = participantesBolao(b).map(function (p) { var pagou = porPessoa[p.pessoa_id] || 0; return { pessoa_id: p.pessoa_id, valor: p.valor, pagou: r2(pagou), falta: r2(Math.max(0, p.valor - pagou)) }; });
    var faltam = parts.filter(function (p) { return p.falta > 0.009; });
    return { bolao: b, movimentos: movs, arrecadado: r2(arrecadado), pago: r2(pago), cota: r2(pago - arrecadado), participantes: parts, faltam: faltam,
      aReceber: r2(faltam.reduce(function (s0, p) { return s0 + p.falta; }, 0)), combinado: r2(parts.reduce(function (s0, p) { return s0 + p.valor; }, 0)) };
  }
  function boloes(db) {
    return (db.boloes || []).filter(vivo).map(function (b) { return resumoBolao(db, b.id); })
      .sort(function (a, c) { var ea = bool(a.bolao.encerrado), ec = bool(c.bolao.encerrado); if (ea !== ec) return ea ? 1 : -1; return String(a.bolao.data) < String(c.bolao.data) ? 1 : -1; });
  }
  /** Pessoa cadastrada cujo nome bate com o texto do extrato ("Bruna carolina nobre" → Bruna Carolina Nobre). */
  function pessoaPorNome(db, texto) {
    var det = semAcento(String(texto || '').replace(/^(REM|DES):\s*/i, ''));
    return (db.pessoas || []).filter(vivo).find(function (p) { var n = semAcento(p.nome).split(/\s+/); return n[0].length > 2 && det.indexOf(n[0]) === 0 && (n.length < 2 || det.indexOf(n[n.length - 1].slice(0, 4)) >= 0); }) || null;
  }
  /** Transforma a leitura do extrato em movimentos para gravar (só os novos e a partir da trava). */
  function movimentosDaImportacao(db, contaId, leitura, escolhas, idNovo) {
    var existentes = {}, conta = {}, novos = [], repetidos = [], antes = 0;
    (db.movimentos || []).forEach(function (m) { if (vivo(m) && m.chave) existentes[m.chave] = m; });
    (leitura.itens || []).forEach(function (it, i) {
      var base = chaveMov(contaId, it, 0); conta[base] = (conta[base] || 0) + 1;
      var ch = chaveMov(contaId, it, conta[base]);
      if (it.antes) { antes++; return; }
      var e = (escolhas && escolhas[i]) || {};
      if (existentes[ch]) { repetidos.push({ i: i, mov: existentes[ch] }); return; }
      if (e.ignorar) return;
      var tipo = e.tipo || (num(it.valor) > 0 ? 'receita' : 'gasto');
      novos.push({ id: idNovo ? idNovo() : 'mov-' + i, conta_id: contaId, moeda: leitura.moeda && leitura.moeda !== 'BRL' ? leitura.moeda : '', data: it.data, descricao: it.descricao, detalhe: it.detalhe || '', valor: r2(num(it.valor)), tipo: tipo,
        categoria_id: tipo === 'gasto' || tipo === 'receita' || tipo === 'estorno' ? e.categoria_id || '' : '', pessoa_id: tipo === 'pessoa' || tipo === 'bolao' ? e.pessoa_id || '' : '', bolao_id: tipo === 'bolao' ? e.bolao_id || '' : '', investimento_id: tipo === 'investimento' ? e.investimento_id || '' : '', invest_dono: tipo === 'investimento' ? e.invest_dono || 'eu' : '', cartao_id: tipo === 'fatura' ? e.cartao_id || '' : '', fatura_mes: tipo === 'fatura' ? e.fatura_mes || '' : '',
        fantasia: String(e.fantasia || '').trim(), obs: String(e.obs || '').trim(), chave: ch,
        ir_tipo: tipo === 'gasto' ? e.ir_tipo || '' : '', ir_prestador: e.ir_tipo ? e.ir_prestador || '' : '', ir_doc: e.ir_tipo ? e.ir_doc || '' : '', ir_beneficiario: e.ir_tipo ? e.ir_beneficiario || '' : '' });
    });
    return { novos: novos, repetidos: repetidos, antes: antes };
  }
  /** Gastos nas contas no mês (movimentos "gasto" e despesas lançadas à mão): entram no comprometido do Mês. */
  function gastosContasMes(db, mes) {
    var t = 0, l = [];
    (db.movimentos || []).filter(vivo).forEach(function (m) { if ((m.tipo === 'gasto' || m.tipo === 'bolao' || (m.tipo === 'estorno' && m.categoria_id)) && String(m.data).slice(0, 7) === mes) { t += -valorMovBRL(db, m); l.push(m); } });   // bolão e reembolso abatem
    (db.despesas || []).filter(vivo).forEach(function (d) { if (String(d.data).slice(0, 7) === mes) { t += num(d.valor); l.push(d); } });
    return { total: r2(t), itens: l };
  }

  /* ---------------- Leva 11: barra de promoções dos seus bancos e cartões ---------------- */
  var MARCAS_BANCO = [['Banco do Brasil', /banco do brasil|\bbb\b|ourocard/i], ['Bradesco', /bradesco/i], ['Itaú', /ita[uú]/i], ['Santander', /santander/i], ['Caixa', /[Cc]aixa [Ee]con[ôo]mica|(?<!de |em |no |do )\bCaixa\b(?! d[eo]\b)/],
    ['Mercado Pago', /mercado ?pago/i], ['Nubank', /nubank|\bnu\b/i], ['Inter', /banco inter|\binter\b/i], ['C6 Bank', /\bc6\b/i], ['American Express', /american express|\bamex\b/i], ['Porto', /porto ?bank|porto seguro (?:bank|cart|seguros)|cart[aã]o (?:de cr[ée]dito )?porto\b|portoseg\b/i],
    ['Wise', /\bwise\b/i], ['XP', /\bxp\b/i], ['BTG', /\bbtg\b/i], ['PicPay', /picpay/i], ['Sicoob', /sicoob/i], ['Sicredi', /sicredi/i], ['Neon', /\bneon\b/i], ['PagBank', /pagbank|pagseguro/i], ['Next', /\bnext\b/i],
    ['Livelo', /livelo/i], ['Esfera', /esfera/i], ['Méliuz', /m[ée]liuz/i], ['Smiles', /smiles/i], ['LATAM Pass', /latam pass/i], ['Azul Fidelidade', /azul fidelidade|tudoazul/i], ['AAdvantage', /aadvantage/i]];
  /** Os bancos e cartões que você tem no app (nomes de marca, para buscar notícias e destacar as suas). */
  function bancosDoApp(db) {
    var txt = [];
    (db.cartoes || []).filter(vivo).forEach(function (c) { txt.push(c.nome || '', c.banco || '', c.emissor || ''); });
    (db.contas || []).filter(vivo).forEach(function (c) { txt.push(c.banco || '', c.apelido || ''); });
    var t = txt.join(' | '), out = [];
    var NO_APP = { Porto: /\bporto\b|portoseg/i, Caixa: /\bcaixa\b/i };   // no nome do cartão/conta basta a palavra; na notícia, não
    MARCAS_BANCO.forEach(function (m) { if ((NO_APP[m[0]] || m[1]).test(t) && out.indexOf(m[0]) < 0) out.push(m[0]); });
    return out;
  }
  var TIPOS_NOT = { cashback: 'Cashback', investimento: 'Investimento', pontos: 'Pontos e milhas', compras: 'Compras e descontos', cartao: 'Cartão', promocao: 'Promoção', noticia: 'Notícia' };
  /** Tipo da notícia e quais dos seus bancos ela cita. */
  function classificarNoticiaFin(titulo, resumo, bancos) {
    var t = semAcento((titulo || '') + ' ' + (resumo || '')).toLowerCase();
    var tipo = /cashback|dinheiro de volta|meliuz/.test(t) ? 'cashback'
      : /\bcdb\b|tesouro|\blci\b|\blca\b|\bcdi\b|selic|rendimento|rende |investimento|poupanca|renda fixa|caixinha|cofrinho/.test(t) ? 'investimento'
      : /pontos|milhas|livelo|esfera|smiles|latam pass|bonificad|transferencia/.test(t) ? 'pontos'
      : /desconto|oferta|cupom|black friday|liquidacao|frete gratis|parcelamento sem juros|\d+ ?% off/.test(t) ? 'compras'
      : /anuidade|limite|sala vip|beneficio|cartao/.test(t) ? 'cartao'
      : /promocao|bonus|premio|sorteio|ganhe|campanha/.test(t) ? 'promocao' : 'noticia';
    var meus = (bancos || []).filter(function (b) { var m = MARCAS_BANCO.find(function (x) { return x[0] === b; }); return m ? m[1].test(titulo + ' ' + resumo) : semAcento(titulo + ' ' + resumo).indexOf(semAcento(b)) >= 0; });
    return { tipo: tipo, bancos: meus };
  }
  /** Só promoção/oportunidade de banco, cartão, pontos ou investimento: fora futebol, IPTU, loteria e notícia geral. */
  function noticiaRelevante(x) {
    var t = semAcento((x.titulo || '') + ' ' + (x.resumo || '')).toLowerCase();
    if (x.tipo === 'noticia') return false;
    if (/\biptu\b|\bipva\b|futebol|\bfc\b|campeonato|brasileirao|libertadores|rodada|porto alegre|porto velho|loteria|mega.?sena|concurso publico|prefeitura|policia|vestibular/.test(t)) return false;
    return /cartao|cartoes|banco|bank|cashback|pontos|milhas|\bcdb\b|\blci\b|\blca\b|tesouro|\bcdi\b|anuidade|\bpix\b|credito|fatura|livelo|esfera|smiles|latam|tudoazul|mercado pago|nubank|bradesco|itau|santander|investi|meliuz/.test(t);
  }
  /** Para a barra: as mais novas (até 10 dias), as dos seus bancos e as de oportunidade primeiro. */
  function itensBarraNoticias(cfgNot, hoje, n) {
    var lista = ((cfgNot && cfgNot.itens) || []).filter(function (x) { return x.titulo && (!x.data || diasAte(x.data, hoje) <= 10); });
    return lista.map(function (x, i) { return { x: x, p: ((x.bancos || []).length ? 4 : 0) + (x.tipo !== 'noticia' ? 2 : 0) + (x.data && diasAte(x.data, hoje) <= 2 ? 1 : 0), i: i }; })
      .sort(function (a, b) { return b.p - a.p || String(b.x.data || '').localeCompare(String(a.x.data || '')) || a.i - b.i; }).slice(0, n || 12).map(function (o) { return o.x; });
  }
  function cmpVersao(a, b) {
    var x = String(a || '0').split('.'), y = String(b || '0').split('.');
    for (var i = 0; i < 3; i++) { var d = (+x[i] || 0) - (+y[i] || 0); if (d) return d < 0 ? -1 : 1; }
    return 0;
  }

  return {
    pad: pad, num: num, bool: bool, vivo: vivo, r2: r2, json: json,
    freioMes: freioMes, freioDaCompra: freioDaCompra, resumoSemanal: resumoSemanal, contextoConselho: contextoConselho, emailLembrete: emailLembrete, emailResumoSemanal: emailResumoSemanal, parcelasConta: parcelasConta, APP_URL_PADRAO: APP_URL_PADRAO, lerNotificacao: lerNotificacao, destinoCaptura: destinoCaptura, capturaRepetida: capturaRepetida, capturasPendentes: capturasPendentes, lancamentoParecido: lancamentoParecido, itensNoTotal: itensNoTotal, noticiaRelevante: noticiaRelevante, bancoDoTexto: bancoDoTexto, planoDividas: planoDividas, dividasParaPlano: dividasParaPlano,
    hojeISO: hojeISO, mesDe: mesDe, mesAdd: mesAdd, mesesEntre: mesesEntre, mesBR: mesBR, dataBR: dataBR, valida: valida,
    brl: brl, lerBRL: lerBRL, mascara: mascara, pct: pct, configObj: configObj,
    tabelaVigente: tabelaVigente, progressiva: progressiva, previdencia: previdencia, irpf: irpf, redutor: redutor,
    BASES: BASES, incide: incide, funcional: funcional, anosCompletos: anosCompletos, quinqueniosNaData: quinqueniosNaData, refNoMes: refNoMes, refNum: refNum,
    tabelaSalarial: tabelaSalarial, carreira: carreira, truncar: truncar, dataNoMes: dataNoMes,
    rubricaNoMes: rubricaNoMes, fatorAumentos: fatorAumentos, parcelaNoMes: parcelaNoMes, holerite: holerite,
    chaveBanco: chaveBanco, bancoDivideLimite: bancoDivideLimite, grupoLimite: grupoLimite, faturaDaData: faturaDaData, datasFatura: datasFatura, parcelas: parcelas, valoresParcelas: valoresParcelas, itensCartao: itensCartao, fatura: fatura, limiteCartao: limiteCartao,
    gastosPorMes: gastosPorMes, cartoesAtivos: cartoesAtivos, cartaoForaDeUso: cartaoForaDeUso, pagamentoFatura: pagamentoFatura,
    alvoAumento: alvoAumento, aplicaNaRubrica: aplicaNaRubrica, ferias: ferias,
    MOEDAS: MOEDAS, IOF_CARTAO_EXTERIOR: IOF_CARTAO_EXTERIOR, moedaOk: moedaOk, fmtMoeda: fmtMoeda, cotacoes: cotacoes, cotacao: cotacao, emReais: emReais,
    saldosConta: saldosConta, totalContas: totalContas, valorCompraEmReais: valorCompraEmReais,
    custoChequeEspecial: custoChequeEspecial, proximaCobranca: proximaCobranca, situacaoConta: situacaoConta, diasAte: diasAte, IOF_PADRAO: IOF_PADRAO,
    taxaImplicita: taxaImplicita, parcelaPrice: parcelaPrice, situacaoEmprestimo: situacaoEmprestimo, TIPOS_EMP: TIPOS_EMP,
    carneLeao: carneLeao, parteDe: parteDe, visaoMes: visaoMes, projecao: projecao,
    CATEGORIAS_PADRAO: CATEGORIAS_PADRAO, chaveLoja: chaveLoja, categorias: categorias, chaveNomeCat: chaveNomeCat, categoriaDuplicada: categoriaDuplicada, categoriasDuplicadas: categoriasDuplicadas, juntarCategorias: juntarCategorias, usosCategoria: usosCategoria, sugerir: sugerir, chaveCompra: chaveCompra, compraDaImportacao: compraDaImportacao,
    rateioValido: rateioValido, fracaoIR: fracaoIR, rateioDe: rateioDe, TIPOS_MOV: TIPOS_MOV, paresTransferencia: paresTransferencia, resumoCaptura: resumoCaptura, MARCAS_BANCO: MARCAS_BANCO, TIPOS_NOT: TIPOS_NOT, bancosDoApp: bancosDoApp, classificarNoticiaFin: classificarNoticiaFin, itensBarraNoticias: itensBarraNoticias, contasAPagar: contasAPagar, jurosContasCartao: jurosContasCartao, quitacao: quitacao, textoLembrete: textoLembrete, TIPOS_INV: TIPOS_INV, TAXA_REF_PADRAO: TAXA_REF_PADRAO, taxaRef: taxaRef, situacaoInvest: situacaoInvest, carteira: carteira, previsaoInvest: previsaoInvest, recorrenteAtiva: recorrenteAtiva, recorrenteDaCompra: recorrenteDaCompra, valorRec: valorRec, recorrenteLancada: recorrenteLancada, recorrentesPrevistas: recorrentesPrevistas, recorrenteDe: recorrenteDe, compraDaRecorrente: compraDaRecorrente, resumoRecorrentes: resumoRecorrentes, parcelasEmprestimo: parcelasEmprestimo, turnoRodizio: turnoRodizio, rodizioDaCompra: rodizioDaCompra, rodizioLancado: rodizioLancado, compraDoRodizio: compraDoRodizio, resumoBolao: resumoBolao, boloes: boloes, catBolao: catBolao, participantesBolao: participantesBolao, pessoaPorNome: pessoaPorNome, chaveMov: chaveMov, valorMovBRL: valorMovBRL, sugerirMov: sugerirMov, movimentosDaImportacao: movimentosDaImportacao, gastosContasMes: gastosContasMes, dataBase: dataBase, dividasCartao: dividasCartao, partesPessoas: partesPessoas, raizCategoria: raizCategoria, buscar: buscar, itensCategoria: itensCategoria, dicasMes: dicasMes, TIPOS_IR: TIPOS_IR, docOk: docOk, relatorioIR: relatorioIR, devedores: devedores, cobrancaMes: cobrancaMes, pontosFatura: pontosFatura, gastosPorCategoria: gastosPorCategoria,
    TABELAS_INICIAIS: TABELAS_INICIAIS, NOMES_TABELAS: NOMES_TABELAS, informeIR: informeIR, selicAtual: selicAtual, previdenciaIR: previdenciaIR, saldoInvestEm: saldoInvestEm, lerTabelaIRPF: lerTabelaIRPF, compararIRPF: compararIRPF, registrosIRPF: registrosIRPF, faixasValidas: faixasValidas, impostoTabela: impostoTabela, cmpVersao: cmpVersao
  };
});
