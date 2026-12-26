// Confere os extratos reais (pasta extratos/, fora do GitHub): node tests/conferir_extratos.js <pasta>
const pdfjs = require(process.env.PDFJS || 'pdfjs-dist/legacy/build/pdf.js');
const fs = require('fs'), path = require('path'), I = require('../docs/importar.js'), E = require('../docs/engine.js');
(async () => {
  const dir = process.argv[2] || 'extratos'; let ok = true;
  for (const f of fs.readdirSync(dir).filter(x => /\.pdf$/i.test(x))) {
    const doc = await pdfjs.getDocument({ data: new Uint8Array(fs.readFileSync(path.join(dir, f))), disableFontFace: true }).promise, ps = [];
    for (let p = 1; p <= doc.numPages; p++) { const pg = await doc.getPage(p), vp = pg.getViewport({ scale: 1 }), tc = await pg.getTextContent(); ps.push({ itens: tc.items.map(it => ({ x: it.transform[4], y: vp.height - it.transform[5], w: it.width, s: it.str })) }); }
    const r = I.lerExtrato(ps, process.env.DESDE || '2026-12-01');
    if (r.erro) { console.log('✗', f, r.erro); ok = false; continue; }
    ok = ok && r.confere;
    console.log((r.confere ? '✓ CONFERE ' : '✗ DIFERENÇA ' + r.diferenca + ' ') + f + ` · ${r.modelo} · ${E.dataBR(r.de)} a ${E.dataBR(r.ate)} · ${r.itens.length} linhas · ${r.itens.filter(i => !i.antes).length} a partir da trava`);
    if (process.env.V) r.itens.filter(i => !i.antes).forEach(i => { const s = E.sugerirMov({ regras: [], pessoas: [], cartoes: [] }, i, 'Denilson Vargas Lima'); console.log(`   ${i.data} ${String(i.valor).padStart(10)} ${s.tipo.padEnd(13)} ${s.categoria_id.padEnd(16)} ${i.descricao} | ${i.detalhe}`); });
  }
  process.exit(ok ? 0 : 1);
})();
