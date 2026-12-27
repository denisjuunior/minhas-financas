# Teste no navegador (Playwright) — Leva 8.5: categorias em árvore, alfabéticas e sem duplicidade.
import subprocess, time, sys, os, shutil, tempfile
from playwright.sync_api import sync_playwright
AQUI = os.path.dirname(os.path.abspath(__file__))
DOCS = os.path.join(tempfile.mkdtemp(), 'docs'); shutil.copytree(os.path.join(AQUI, '..', 'docs'), DOCS)
open(os.path.join(DOCS, 'config.js'), 'w').write("window.MF_CONFIG = { API_URL: '', CLIENT_ID: '', NOME: 'Denilson' };")
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(tempfile.gettempdir(), 'mf_shots85'); os.makedirs(OUT, exist_ok=True)
PORTA = '8788'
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
        for h in ['fonts.googleapis.com', 'fonts.gstatic.com', 'accounts.google.com']: ctx.route(f'**/{h}/**', lambda r: r.abort())
        pg = ctx.new_page()
        pg.on('console', lambda m: erros.append(m.text) if m.type == 'error' else None); pg.on('pageerror', lambda e: erros.append(str(e)))
        pg.goto(f'http://localhost:{PORTA}/index.html'); pg.click('text=Experimentar só neste aparelho'); pg.wait_for_selector('#sobra')
        pg.evaluate("""(function(){ var S = MFStore; MFEngine.CATEGORIAS_PADRAO.forEach(function (c) { S.salvar('categorias', c); });
          S.salvar('categorias', { id: 'cat-dup', nome: 'mercado' }); S.salvar('despesas', { id: 'd1', data: MFEngine.hojeISO(), descricao: 'X', valor: 10, categoria_id: 'cat-dup' }); })()""")
        pg.click('.nav [data-t="mais"]'); pg.click('text=Categorias de despesa'); pg.wait_for_selector('#listaCategorias')
        nomes = [t.strip() for t in pg.locator('#listaCategorias > .linha:not(.subcat) .n').all_inner_texts()]
        import unicodedata
        k = lambda x: unicodedata.normalize('NFD', x).encode('ascii', 'ignore').decode().lower()
        semOutros = [n for n in nomes if not k(n).startswith('outro')]
        ok(semOutros == sorted(semOutros, key=k), 'principais em ordem alfabética')
        ok(pg.locator('#listaCategorias .linha.subcat').count() > 0 and '└' in pg.locator('#listaCategorias').inner_text(), 'subcategorias em árvore')
        ok(pg.locator('#avisoDupCat').count() == 1 and 'Mercado' in pg.locator('#avisoDupCat').inner_text(), 'aviso de categoria repetida')
        pg.screenshot(path=f'{OUT}/01-arvore.png')
        pg.click('#avisoDupCat [data-a="juntarCats"]'); ok('Confirmar' in pg.locator('#avisoDupCat').inner_text(), 'pede confirmação')
        pg.click('#avisoDupCat [data-a="juntarCats"]'); pg.wait_for_timeout(200)
        ok(pg.locator('#avisoDupCat').count() == 0, 'juntou e o aviso sumiu')
        r = pg.evaluate("""(function(){ var vivas = MFStore.db.categorias.filter(function(c){ return !c.excluido && MFEngine.chaveNomeCat(c.nome) === 'mercado'; });
          var d1 = MFStore.db.despesas.find(function(x){return x.id==='d1'}).categoria_id; return [vivas.length, vivas[0].id, d1, vivas[0].nome]; })()""")
        ok(r[0] == 1 and r[1] == r[2] and r[3] == 'Mercado', 'sobrou uma só e o lançamento aponta para ela (%s)' % r)
        pg.click('text=+ Categoria'); pg.fill('[data-f="nome"]', 'MERCADO'); pg.click('#btnSalvar'); pg.wait_for_timeout(300)
        ok('Já existe' in pg.locator('body').inner_text(), 'barra nome repetido')
        pg.screenshot(path=f'{OUT}/02-duplicada.png')
        b.close()
finally:
    srv.terminate()
erros = [e for e in erros if 'favicon' not in e and 'net::ERR' not in e]
ok(not erros, 'sem erros no console ' + ('' if not erros else str(erros[:5])))
print(f'\n{len(falhas)} falha(s)' if falhas else '\nTUDO OK'); sys.exit(1 if falhas else 0)
