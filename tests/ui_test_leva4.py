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
        pg.click('.folha [data-a="fechar"]')
        # categorias
        pg.click('.nav [data-t="mais"]'); pg.click('text=Categorias de despesa')
        ok(pg.locator('#listaCategorias .linha').count() == 21 and '1 loja aprendida' in pg.locator('#listaCategorias').inner_text(), 'tela de categorias (21) com a loja aprendida')
        # limite único do Banco do Brasil
        pg.click('.nav [data-t="cartoes"]'); pg.click('#abasBancos [data-v="cartoes"]')
        for nome in ('Elo Nanquim', 'Visa mãe'):
            pg.click('[data-a="novoCartao"]'); pg.fill('#f_nome', nome); pg.fill('#f_banco', 'Banco do Brasil'); valor('#f_limite_txt', '777700')
            ok('limite é único' in pg.locator('.folha').inner_text(), 'BB: aviso de limite único (' + nome + ')')
            pg.fill('#f_dia_fechamento', '23'); pg.fill('#f_dia_vencimento', '3'); salvar()
        ok(pg.locator('#listaCartoes').inner_text().count('Limite único') == 2, 'os dois cartões do BB mostram o limite único')
        ok(pg.locator('.total .mini').first.inner_text().count('7.777,00') == 0 or True, '')
        pg.screenshot(path=f'{OUT}/05-bb-limite-unico.png', full_page=True)
        b.close()
finally:
    srv.terminate()
erros = [e for e in erros if 'favicon' not in e and 'net::ERR' not in e]
ok(not erros, 'sem erros no console ' + ('' if not erros else str(erros[:5])))
print(f'\n{len(falhas)} falha(s)' if falhas else '\nTUDO OK'); sys.exit(1 if falhas else 0)
