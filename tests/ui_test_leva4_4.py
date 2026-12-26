# Teste no navegador (Playwright) — Leva 4.4: várias pessoas, nome fantasia, subcategorias, filtros da fatura, busca e cartões.
import subprocess, time, sys, os, shutil, tempfile
from playwright.sync_api import sync_playwright
AQUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, AQUI); import fatura_ficticia
DOCS = os.path.join(tempfile.mkdtemp(), 'docs'); shutil.copytree(os.path.join(AQUI, '..', 'docs'), DOCS)
open(os.path.join(DOCS, 'config.js'), 'w').write("window.MF_CONFIG = { API_URL: '', CLIENT_ID: '', NOME: 'Denilson' };")
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(tempfile.gettempdir(), 'mf_shots44'); os.makedirs(OUT, exist_ok=True)
PDF = os.path.join(tempfile.mkdtemp(), 'f.pdf'); fatura_ficticia.gerar(PDF)
PDFJS = next((c for c in [os.environ.get('PDFJS_DIR', ''), os.path.join(AQUI, '..', 'node_modules', 'pdfjs-dist', 'build'), '/tmp/pj/node_modules/pdfjs-dist/build'] if c and os.path.exists(os.path.join(c, 'pdf.min.js'))), None)
if not PDFJS: print('Falta o pdfjs-dist'); sys.exit(1)
PORTA = '8776'
srv = subprocess.Popen([sys.executable, '-m', 'http.server', PORTA, '-d', DOCS], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
erros, falhas = [], []
def ok(c, m):
    if not c: falhas.append(m); print('FALHOU:', m)
    else: print('ok -', m)
try:
    with sync_playwright() as p:
        exe = '/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None
        b = p.chromium.launch(**({'executable_path': exe} if exe else {}), args=['--no-sandbox'])
        ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, locale='pt-BR')
        ctx.route('**/fonts.googleapis.com/**', lambda r: r.abort()); ctx.route('**/fonts.gstatic.com/**', lambda r: r.abort())
        ctx.route('**/cdnjs.cloudflare.com/ajax/libs/pdf.js/**', lambda r: r.fulfill(path=os.path.join(PDFJS, r.request.url.split('/')[-1]), content_type='application/javascript'))
        pg = ctx.new_page()
        pg.on('console', lambda m: erros.append(m.text) if m.type == 'error' else None); pg.on('pageerror', lambda e: erros.append(str(e)))
        pg.goto(f'http://localhost:{PORTA}/index.html'); pg.click('text=Experimentar só neste aparelho'); pg.wait_for_selector('#sobra')
        def salvar(): pg.click('#btnSalvar'); pg.wait_for_timeout(250)
        pg.evaluate("['Ana','Bia'].forEach(function(n){ MFStore.salvar('pessoas', { nome: n }); })")
        pg.click('.nav [data-t="cartoes"]'); pg.click('#abasBancos [data-v="cartoes"]'); pg.click('[data-a="novoCartao"]')
        pg.fill('#f_nome', 'Mercado Pago'); pg.fill('#f_final', '1234'); pg.fill('#f_dia_fechamento', '27'); pg.fill('#f_dia_vencimento', '4'); salvar()
        pg.click('#listaCartoes .cc'); pg.set_input_files('[data-pdf]', PDF); pg.wait_for_selector('#resumoImp', timeout=20000)
        # posto: nome fantasia + dividido com Ana e Bia (3 partes iguais)
        pg.click('.linha.imp:has-text("AUTO POSTO")'); pg.fill('#editorImp [data-impfant]', 'Posto Chinão')
        pg.select_option('#editorImp [data-imppes]', label='Ana'); pg.click('#editorImp [data-a="impExtAdd"]')
        pg.select_option('#editorImp [data-impextp]', label='Bia')
        ok('66,41' in pg.locator('#editorImp').inner_text(), 'divide igual: sua parte 66,41 de 199,25')
        pg.click('#btnImportar'); pg.wait_for_timeout(300)
        k = pg.evaluate("MFStore.db.compras.filter(function(k){return /POSTO/.test(k.descricao)})[0]")
        import json
        div = json.loads(k['divisao'] or '[]')
        ok(k['fantasia'] == 'Posto Chinão' and len(div) == 2 and abs(k['pessoa_valor'] - 132.84) < 0.01, f'gravou nome fantasia e divisão com 2 pessoas ({k["pessoa_valor"]}, {div})')
        ok('Posto Chinão' in pg.locator('#itensFatura').inner_text(), 'fatura mostra o nome fantasia')
        ok(pg.evaluate("MFStore.db.regras.filter(function(r){return r.fantasia==='Posto Chinão'}).length") == 1, 'aprendeu o nome fantasia')
        # filtros da fatura
        pg.click('#filtrosFatura [data-a="fatQuem"][data-v="outras"]')
        ok(pg.locator('#itensFatura .linha').count() == 1 and 'Posto' in pg.locator('#itensFatura').inner_text(), 'filtro "De outras pessoas"')
        pg.click('#filtrosFatura [data-a="fatQuem"][data-v=""]'); pg.select_option('[data-fatcat]', 'cat-assinaturas')
        ok(pg.locator('#itensFatura .linha').count() == 1 and 'OPENAI' in pg.locator('#itensFatura').inner_text(), 'filtro por categoria')
        pg.select_option('[data-fatcat]', ''); pg.screenshot(path=f'{OUT}/01-fatura.png', full_page=True)
        # Me devem: Ana e Bia devem 66,42 cada (com centavo na primeira parte)
        totais = pg.evaluate("MFEngine.devedores(MFStore.db, MFEngine.hojeISO()).map(function(d){return [d.pessoa.nome, d.total]})")
        ok(sorted(totais) == [['Ana', 66.42], ['Bia', 66.42]], f'Ana e Bia devem a parte delas ({totais})')
        # subcategoria: Telecomunicação › Celular
        pg.click('.nav [data-t="mais"]'); pg.click('text=Categorias de despesa'); pg.click('[data-a="novaCategoria"]'); pg.fill('#f_nome', 'Telecomunicação'); salvar()
        pg.click('#listaCategorias .linha:has-text("Telecomunicação")'); pg.click('[data-a="novaSubcategoria"]'); pg.fill('#f_nome', 'Celular'); salvar()
        cs = pg.locator('#listaCategorias').inner_text()
        ok('Celular' in cs and cs.index('Telecomunicação') < cs.index('Celular'), 'subcategoria logo abaixo da categoria')
        ok('Pedágio, tag e estacionamento' in cs, 'subcategorias padrão de Transporte')
        # busca
        pg.click('.nav [data-t="cartoes"]'); pg.click('[data-a="abrirBusca"]'); pg.click('[data-a="buscaPer"][data-v="3m"]')
        pg.fill('#buscaTexto', 'chinão'); pg.wait_for_timeout(500)
        ok(pg.locator('#listaBusca .linha').count() == 1 and pg.locator('#totalBusca').inner_text().strip() == '199,25', 'busca pelo nome fantasia nos últimos 3 meses')
        pg.fill('#buscaTexto', ''); pg.wait_for_timeout(500); pg.select_option('[data-busca="pessoa"]', 'outras')
        ok(pg.locator('#listaBusca .linha').count() == 1, 'busca: lançamentos de outras pessoas')
        pg.screenshot(path=f'{OUT}/02-busca.png', full_page=True)
        # cartões: grupos e fatura a pagar
        pg.click('[data-a="voltarBusca"]')
        ok('a pagar' in pg.locator('#listaCartoes').inner_text().lower() and 'venceu' in pg.locator('#listaCartoes').inner_text(), 'cartões agrupados: a pagar, com status da fatura')
        pg.screenshot(path=f'{OUT}/03-cartoes.png', full_page=True)
        # PDF compartilhado do app do banco: o service worker guarda no cache e abre com ?compartilhado=1
        pdfb = open(PDF, 'rb').read()
        pg.evaluate("(b) => caches.open('mf-compartilhado').then(c => c.put('./compartilhado.pdf', new Response(new Uint8Array(b), { headers: { 'Content-Type': 'application/pdf', 'X-Nome': 'fatura%20dez.pdf' } })))", list(pdfb))
        pg.goto(f'http://localhost:{PORTA}/index.html?compartilhado=1'); pg.wait_for_selector('#resumoImp', timeout=20000)
        ok('Mercado Pago' in pg.locator('#impCartao .chip.on').inner_text() and pg.locator('#escolhaCartao').count() == 0, 'PDF compartilhado abre a importação no cartão certo (pelo final)')
        ok(pg.evaluate("location.search") == '', 'endereço limpo depois de receber')
        sw = open(os.path.join(AQUI, '..', 'docs', 'sw.js')).read(); mf = open(os.path.join(AQUI, '..', 'docs', 'manifest.webmanifest')).read()
        ok('compartilhar' in sw and "'mf-compartilhado'" in sw and '"share_target"' in mf, 'manifesto e service worker aceitam PDF compartilhado')
        b.close()
finally:
    srv.terminate()
erros = [e for e in erros if 'favicon' not in e and 'net::ERR' not in e]
ok(not erros, 'sem erros no console ' + ('' if not erros else str(erros[:5])))
print(f'\n{len(falhas)} falha(s)' if falhas else '\nTUDO OK'); sys.exit(1 if falhas else 0)
