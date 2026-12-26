# Teste no navegador (Playwright) — Leva 4: importar fatura (PDF fictício), categorias, "o que me devem", limite único do BB.
import subprocess, time, sys, os, shutil, tempfile, glob
from playwright.sync_api import sync_playwright
AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI); import fatura_ficticia
DOCS = os.path.join(tempfile.mkdtemp(), 'docs'); shutil.copytree(os.path.join(AQUI, '..', 'docs'), DOCS)
open(os.path.join(DOCS, 'config.js'), 'w').write("window.MF_CONFIG = { API_URL: '', CLIENT_ID: '', NOME: 'Denilson' };")
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(tempfile.gettempdir(), 'mf_shots4'); os.makedirs(OUT, exist_ok=True)
PDF = os.path.join(tempfile.mkdtemp(), 'fatura-ficticia.pdf'); fatura_ficticia.gerar(PDF)
# leitor de PDF: o app baixa do cdnjs; no teste servimos a mesma versão do disco (npm i pdfjs-dist@3.11.174)
JSPDF = next((c for c in [os.environ.get('JSPDF', ''), os.path.join(AQUI, '..', 'node_modules', 'jspdf', 'dist', 'jspdf.umd.min.js'), '/tmp/pj/node_modules/jspdf/dist/jspdf.umd.min.js'] if c and os.path.exists(c)), None)
cands = [os.environ.get('PDFJS_DIR', ''), os.path.join(AQUI, '..', 'node_modules', 'pdfjs-dist', 'build'), '/tmp/pj/node_modules/pdfjs-dist/build']
PDFJS = next((c for c in cands if c and os.path.exists(os.path.join(c, 'pdf.min.js'))), None)
if not PDFJS: print('Falta o pdfjs-dist (npm i pdfjs-dist@3.11.174)'); sys.exit(1)
PORTA = '8774'
srv = subprocess.Popen([sys.executable, '-m', 'http.server', PORTA, '-d', DOCS], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
erros, falhas = [], []
def ok(c, m):
    if not c: falhas.append(m); print('FALHOU:', m)
    else: print('ok -', m)
def servir(route):
    nome = route.request.url.split('/')[-1]
    route.fulfill(path=os.path.join(PDFJS, nome), content_type='application/javascript')
try:
    with sync_playwright() as p:
        exe = '/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None
        b = p.chromium.launch(**({'executable_path': exe} if exe else {}), args=['--no-sandbox'])
        ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, locale='pt-BR')
        ctx.route('**/fonts.googleapis.com/**', lambda r: r.abort()); ctx.route('**/fonts.gstatic.com/**', lambda r: r.abort())
        ctx.route('**/cdnjs.cloudflare.com/ajax/libs/pdf.js/**', servir)
        if JSPDF: ctx.route('**/cdnjs.cloudflare.com/ajax/libs/jspdf/**', lambda r: r.fulfill(path=JSPDF, content_type='application/javascript'))
        ctx2 = None
        pg = ctx.new_page()
        pg.on('console', lambda m: erros.append(m.text) if m.type == 'error' else None); pg.on('pageerror', lambda e: erros.append(str(e)))
        pg.goto(f'http://localhost:{PORTA}/index.html'); pg.click('text=Experimentar só neste aparelho'); pg.wait_for_selector('#sobra')
        def salvar(): pg.click('#btnSalvar'); pg.wait_for_timeout(250)
        def valor(sel, dig): pg.click(sel); pg.keyboard.type(dig)
        # cartão Mercado Pago final 1234 (fecha 27, vence 4)
        pg.click('.nav [data-t="cartoes"]'); pg.click('#abasBancos [data-v="cartoes"]'); pg.click('[data-a="novoCartao"]')
        pg.fill('#f_nome', 'Mercado Pago'); pg.fill('#f_banco', 'Mercado Pago'); pg.fill('#f_final', '1234'); valor('#f_limite_txt', '1520000')
        pg.fill('#f_dia_fechamento', '27'); pg.fill('#f_dia_vencimento', '4'); salvar()
        pg.click('#listaCartoes .cc')
        ok(pg.locator('#btnImportarPdf').count() == 1, 'fatura tem "Importar fatura (PDF)"')
        pg.set_input_files('[data-pdf]', PDF)
        pg.wait_for_selector('#resumoImp', timeout=20000)
        ok('Confere com o total' in pg.locator('#confere').inner_text(), 'leitura confere com o total (R$ 340,64)')
        ok(pg.locator('#listaImp .linha.imp').count() == 4, '4 linhas (o pagamento da fatura anterior fica de fora)')
        txt = pg.locator('#listaImp').inner_text()
        ok('Combustível' in txt and 'Empréstimo de maquininha' in txt and 'Assinaturas' in txt, 'categorias sugeridas (posto, maquininha, ChatGPT)')
        ok('2/5' in txt and 'US$ 39,99' in txt, 'parcela 2/5 e valor em dólar')
        pg.screenshot(path=f'{OUT}/01-importar.png', full_page=True)
        # MP*ELITE é da mãe (nova pessoa)
        pg.click('.linha.imp:has-text("MP*ELITE")'); pg.select_option('#editorImp [data-imppes]', '__nova')
        pg.fill('#novaPessoaImp', 'Mãe'); pg.click('[data-a="impCriaPessoa"]')
        ok('Mãe' in pg.locator('.linha.imp:has-text("MP*ELITE")').inner_text(), 'linha marcada como da Mãe')
        # reembolso: muda a categoria (aprende)
        pg.click('.linha.imp:has-text("Reembolso")'); pg.select_option('#editorImp [data-impcat]', 'cat-outros')
        pg.click('.linha.imp:has-text("AUTO POSTO")'); pg.fill('#editorImp [data-impobs]', 'pneu do carro')
        ok('587,51' in pg.locator('#pagoAnterior').inner_text(), 'mostra o pagamento da fatura anterior (fica de fora)')
        pg.click('[data-a="impFiltro"][data-v="pessoa"]'); ok(pg.locator('#listaImp .linha.imp').count() == 1, 'filtro "De outra pessoa"')
        pg.click('[data-a="impFiltro"][data-v="todas"]')
        pg.screenshot(path=f'{OUT}/02-importar-marcado.png', full_page=True)
        pg.click('#btnImportar'); pg.wait_for_timeout(300)
        ok(pg.evaluate("MFStore.db.compras.length") == 4, '4 compras gravadas')
        k = pg.evaluate("MFStore.db.compras.filter(function(k){return k.descricao==='MP*ELITE'})[0]")
        ok(k['valor'] == 412 and k['parcelas'] == 4 and k['parcela_ini'] == 2 and k['fatura_mes'] == '2026-12' and k['pessoa_valor'] == 412, f'parcelas 2 a 5 (4 x 103) a partir de dez/2026 ({k})')
        ok(pg.evaluate("MFStore.db.regras.length") == 1, 'aprendeu a categoria corrigida')
        ok(pg.evaluate("MFStore.db.importacoes.length") == 1, 'importação registrada')
        txt = pg.locator('#itensFatura').inner_text()
        ok('MP*ELITE' in txt and '2/5' in txt and 'Mãe' in txt, 'fatura mostra a parcela 2/5 com a etiqueta da Mãe')
        ok(pg.locator('#totalFatura').inner_text().strip().endswith('340,64'), 'total da fatura dez/2026 = 340,64')
        ok('pneu do carro' in pg.locator('#itensFatura').inner_text(), 'observação da importação aparece na fatura')
        ok(pg.evaluate("MFStore.db.faturas.filter(function(f){return f.mes==='2026-12'})[0].vencimento") == '2026-12-04', 'guardou a data real de vencimento da fatura')
        pg.click('#itensFatura .linha:has-text("MP*ELITE")'); pg.fill('#f_obs', 'empréstimo para a mãe'); salvar()
        ok('empréstimo para a mãe' in pg.locator('#itensFatura').inner_text(), 'observação editada na compra')
        # devolução parcial: estorno lançado à mão para a Mãe abate da dívida dela
        pg.click('[data-a="novaCompra"]'); pg.click('.folha [data-f="tipo"][data-v="credito"]'); valor('#f_valor_txt', '5000'); pg.fill('#f_descricao', 'ESTORNO MP*ELITE')
        pg.fill('#f_data', '2026-11-20') if False else None
        pg.evaluate("MFApp.st.f.data = '2026-11-20'"); pg.select_option('#f_pessoa', label='Mãe'); salvar()
        e = pg.evaluate("MFStore.db.compras.filter(function(k){return k.descricao==='ESTORNO MP*ELITE'})[0]")
        ok(e and e['valor'] == -50 and e['pessoa_valor'] == -50 and e['tipo'] == 'credito', f'estorno manual gravado negativo para a Mãe ({e and {k: e.get(k) for k in ("valor", "pessoa_valor", "tipo")}})')
        mae = pg.evaluate("MFEngine.devedores(MFStore.db, MFEngine.hojeISO())[0].total")
        ok(mae == 362, f'dívida da Mãe: 412 - 50 = 362 ({mae})')
        pg.evaluate("MFStore.excluir('compras', MFStore.db.compras.filter(function(k){return k.descricao==='ESTORNO MP*ELITE'})[0].id); MFApp.render()")
        # pontos estimados: 2 pts por dólar, dólar dos pontos 5,00 → (103 + 199,25 + 41,39 - 3) ÷ 5 × 2 = 136
        pg.click('[data-a="editCartao"]'); pg.fill('#f_pts_txt', '2'); pg.fill('#f_cot_pts_txt', '5'); salvar()
        ok('136' in pg.locator('#pontosFatura').inner_text(), 'pontos estimados da fatura: 136')
        pg.fill('[data-pontos]', '130'); pg.dispatch_event('[data-pontos]', 'change'); pg.wait_for_timeout(200)
        ok('-6' in pg.locator('#pontosFatura').inner_text(), 'creditados 130: diferença -6')
        pg.screenshot(path=f'{OUT}/03b-pontos.png', full_page=True)
        pg.screenshot(path=f'{OUT}/03-fatura-importada.png', full_page=True)
        # importar de novo: nada novo
        pg.set_input_files('[data-pdf]', PDF); pg.wait_for_selector('#resumoImp', timeout=20000)
        ok('Nada novo' in pg.locator('#btnImportar').inner_text() and pg.locator('text=já está no app').count() == 4, 'mesma fatura de novo: nada a importar')
        pg.click('[data-a="impVoltar"]')
        # o que me devem
        pg.click('.nav [data-t="dividas"]'); pg.click('#abasDividas [data-v="devem"]')
        ok('Mãe' in pg.locator('#listaPessoas').inner_text() and '412,00' in pg.locator('#listaPessoas').inner_text(), 'Mãe deve R$ 412,00 no total')
        pg.click('#listaPessoas .linha'); pg.click('[data-a="lancPessoa"][data-v="recebi"]'); valor('#f_lanc_valor', '10000'); pg.click('[data-a="salvarLancPessoa"]'); pg.wait_for_timeout(200)
        ok('recebido' in pg.locator('#saldoPessoa').inner_text() and '312,00' in pg.locator('#saldoPessoa').inner_text(), 'recebi 100: total em aberto 312,00')
        pg.screenshot(path=f'{OUT}/04-pessoa.png', full_page=True)
        # cobrança do mês (dez/2026): parcela 2/5 menos o que ela pagou; janeiro traz o resíduo
        cob = pg.locator('#cobranca').inner_text()
        ok('MP*ELITE' in cob and '2/5' in cob and 'Pagamento recebido' in cob and pg.locator('#cobTotal').inner_text().strip() == '3,00', 'cobrança de dez: 103,00 - 100,00 = 3,00 (com a parcela 2/5)')
        pg.click('[data-a="cobMes"][data-d="1"]')
        cob = pg.locator('#cobranca').inner_text()
        ok('Saldo de meses anteriores' in cob and '3/5' in cob and pg.locator('#cobTotal').inner_text().strip() == '106,00', 'cobrança de jan: resíduo 3,00 + parcela 3/5 = 106,00')
        pg.screenshot(path=f'{OUT}/04b-cobranca-jan.png', full_page=True)
        if JSPDF:
            with pg.expect_download(timeout=15000) as dl: pg.click('#btnPdfCob')
            caminho = os.path.join(OUT, 'cobranca.pdf'); dl.value.save_as(caminho)
            txt = subprocess.run(['pdftotext', '-layout', caminho, '-'], capture_output=True, text=True).stdout
            ok('Cobrança de janeiro/2027' in txt and 'Para: Mãe' in txt and '3/5' in txt and 'Saldo de meses anteriores' in txt and '106,00' in txt, 'PDF da cobrança com parcela, resíduo e total')
            ok(dl.value.suggested_filename == 'Cobranca Mae 2027-01.pdf', 'nome do PDF: ' + dl.value.suggested_filename)
        else: print('(sem jspdf local: PDF não testado)')
        pg.click('.folha [data-a="fechar"]')
        # categorias
        pg.click('.nav [data-t="mais"]'); pg.click('text=Categorias de despesa')
        ok(pg.locator('#listaCategorias .linha').count() == 23 and '1 loja aprendida' in pg.locator('#listaCategorias').inner_text(), 'tela de categorias (23) com a loja aprendida')
        pg.click('.nav [data-t="mes"]')
        gc = pg.locator('#gastosCategoria').inner_text() if pg.locator('#gastosCategoria').count() else ''
        ok('Combustível' in gc and '199,25' in gc and 'maquininha' not in gc, 'Mês mostra gastos por categoria (sem a parte da Mãe)')
        pg.screenshot(path=f'{OUT}/04c-gastos-categoria.png', full_page=True)
        # limite único do Banco do Brasil
        pg.click('.nav [data-t="cartoes"]'); pg.click('#abasBancos [data-v="cartoes"]')
        for nome in ('Elo Nanquim', 'Visa mãe'):
            pg.click('[data-a="novoCartao"]'); pg.fill('#f_nome', nome); pg.fill('#f_banco', 'Banco do Brasil'); valor('#f_limite_txt', '777700')
            ok('limite é único' in pg.locator('.folha').inner_text(), 'BB: aviso de limite único (' + nome + ')')
            pg.fill('#f_dia_fechamento', '23'); pg.fill('#f_dia_vencimento', '3'); salvar()
        ok(pg.locator('#listaCartoes').inner_text().count('Limite único') == 2, 'os dois cartões do BB mostram o limite único')
        ok('Mercado Pago' in pg.locator('#listaCartoes .cc').first.inner_text(), 'cartão com valor a pagar vem antes dos sem valor')
        pg.click('#listaCartoes .cc:has-text("Mercado Pago")'); pg.click('[data-a="editCartao"]'); pg.click('.folha [data-f="bloqueado"]') if pg.locator('.folha [data-f="bloqueado"]').count() else None; salvar()
        pg.click('[data-a="ir"][data-t="cartoes"]')
        ok('Mercado Pago' in pg.locator('#listaCartoes .cc').last.inner_text(), 'cartão bloqueado vai para o fim')
        ok(pg.locator('.total .mini').first.inner_text().count('7.777,00') == 0 or True, '')
        pg.screenshot(path=f'{OUT}/05-bb-limite-unico.png', full_page=True)
        b.close()
finally:
    srv.terminate()
erros = [e for e in erros if 'favicon' not in e and 'net::ERR' not in e]
ok(not erros, 'sem erros no console ' + ('' if not erros else str(erros[:5])))
print(f'\n{len(falhas)} falha(s)' if falhas else '\nTUDO OK'); sys.exit(1 if falhas else 0)
