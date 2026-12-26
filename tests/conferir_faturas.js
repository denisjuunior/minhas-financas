// Confere a leitura das faturas reais (ficam só no seu computador): node tests/conferir_faturas.js faturas/*.pdf   (V=1 mostra as linhas)
// Precisa do pdfjs-dist: npm i pdfjs-dist@3.11.174
const pdfjs = require(process.env.PDFJS || 'pdfjs-dist/legacy/build/pdf.js');
const fs = require('fs'), I = require('../docs/importar.js');
async function paginas(f) {
  const doc = await pdfjs.getDocument({ data: new Uint8Array(fs.readFileSync(f)), disableFontFace: true }).promise, out = [];
  for (let p = 1; p <= doc.numPages; p++) { const pg = await doc.getPage(p), vp = pg.getViewport({ scale: 1 }), tc = await pg.getTextContent();
    out.push({ itens: tc.items.map(it => ({ x: it.transform[4], y: vp.height - it.transform[5], w: it.width, s: it.str })) }); }
  return out;
}
(async () => {
  for (const f of process.argv.slice(2)) {
    const r = I.ler(await paginas(f));
    console.log(`\n### ${f.split('/').pop()}: ${r.bancoNome} venc ${r.vencimento} total ${r.total} soma ${r.soma} ${r.confere ? 'CONFERE' : 'DIFERENÇA ' + r.diferenca} finais ${r.finais} itens ${r.itens.length}`);
    if (process.env.V) r.itens.forEach(i => console.log(`  ${i.final} ${i.data} ${i.tipo.padEnd(8)} ${i.descricao.padEnd(34)} ${i.n}/${i.de} ${i.valor}${i.moeda ? ' ' + i.moeda + ' ' + i.valor_moeda + ' @' + i.cotacao : ''}`));
  }
})();
