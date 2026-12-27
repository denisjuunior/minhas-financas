# Teste no navegador (Playwright) — Leva 10.2: conta a pagar parcelada com tarefa por vencimento e compra com parcelas ajustadas.
import subprocess, time, sys, os, shutil, tempfile
from playwright.sync_api import sync_playwright
AQUI = os.path.dirname(os.path.abspath(__file__))
DOCS = os.path.join(tempfile.mkdtemp(), 'docs'); shutil.copytree(os.path.join(AQUI, '..', 'docs'), DOCS)
open(os.path.join(DOCS, 'config.js'), 'w').write("window.MF_CONFIG = { API_URL: '', CLIENT_ID: '', NOME: 'Denilson' };")
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(tempfile.gettempdir(), 'mf_shots102'); os.makedirs(OUT, exist_ok=True)
PORTA = '8795'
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
        pg.evaluate("""(function(){ var S = MFStore; S.salvar('cartoes', { id: 'po', nome: 'Porto Bank', banco: 'Porto', final: '5214', dia_fechamento: 1, dia_vencimento: 10, cor: '#2F5D86' });
          S.meta.modo = 'nuvem'; S.configurado = function(){ return true; }; S.sync = function(){ return Promise.resolve(); };
          window._tar = null; S.tarefasGoogle = function (l) { window._tar = l; return Promise.resolve(l.map(function (x, i) { return { id: 'tk' + i }; })); }; MFApp.render(); })()""")
        # conta a pagar parcelada
        pg.evaluate("MFApp.st.tela='dividas'; MFApp.st.abaDiv='pagar'; MFApp.render()"); pg.click('[data-a="novaContaPagar"]'); pg.wait_for_selector('#f_nparc')
        pg.fill('[data-f="descricao"]', 'IPVA 2027'); pg.click('[data-f="valor_txt"]'); pg.keyboard.type('150000'); pg.fill('[data-f="vencimento"]', '2027-01-31')
        pg.select_option('#f_nparc', '3'); pg.wait_for_selector('#previaParcelas')
        t = pg.locator('#previaParcelas').inner_text()
        ok('3 parcelas · total 1.500,00' in t and '28/02/2027' in t, 'prévia das parcelas (%s)' % t.replace('\n', ' | '))
        if not pg.locator('[data-f="criar_tarefa"]').is_checked(): pg.check('[data-f="criar_tarefa"]')
        ok('cada vencimento' in pg.locator('.folha').inner_text(), 'tarefa para cada vencimento')
        pg.screenshot(path=f'{OUT}/01-conta-parcelada.png')
        pg.click('#btnSalvar'); pg.wait_for_timeout(400)
        r = pg.evaluate("(function(){ var l = MFStore.db.contas_pagar.filter(function(c){return c.grupo_id}).sort(function(a,b){return a.parcela_n-b.parcela_n}); return l.map(function(c){ return [c.descricao, c.valor, c.vencimento, c.tarefa_id]; }); })()")
        ok(len(r) == 3 and r[0][0] == 'IPVA 2027 (1/3)' and r[1][2] == '2027-02-28' and r[2][3] == 'tk2', '3 contas com tarefa cada (%s)' % r)
        ok(len(pg.evaluate("window._tar")) == 3 and pg.evaluate("window._tar[1].vencimento") == '2027-02-28', 'pediu 3 tarefas numa chamada só')
        # compra com parcelas ajustadas
        pg.evaluate("MFApp.A.novaCompra({c:'po'})"); pg.wait_for_selector('#f_valor_txt')
        pg.click('#f_valor_txt'); pg.keyboard.type('210165'); pg.fill('[data-f="descricao"]', 'Passagem Latam')
        for _ in range(7): pg.click('[data-a="parc"][data-d="1"]')
        pg.wait_for_selector('#btnAjustarParc'); pg.click('#btnAjustarParc'); pg.wait_for_selector('[data-pv="7"]')
        ok(pg.locator('[data-pv="0"]').input_value() == '262,75' and pg.locator('[data-pv="7"]').input_value() == '262,70', 'parcelas começam divididas igual')
        pg.fill('[data-pv="0"]', ''); pg.click('[data-pv="0"]'); pg.keyboard.type('40005'); pg.wait_for_timeout(100)
        v7 = pg.locator('[data-pv="7"]').input_value()
        ok(v7 == '125,40', 'a última recebe a diferença (%s)' % v7)
        ok('Soma 2.101,65' in pg.locator('#pvSoma').inner_text(), 'soma confere')
        pg.screenshot(path=f'{OUT}/02-ajuste-parcelas.png')
        pg.click('#btnSalvar'); pg.wait_for_timeout(300)
        k = pg.evaluate("(function(){ var k = MFStore.db.compras.find(function(x){return x.descricao==='Passagem Latam'}); return [JSON.parse(k.parcelas_valores)[0], MFEngine.valoresParcelas(k).length]; })()")
        ok(k == [400.05, 8], 'compra guarda as parcelas ajustadas (%s)' % k)
        b.close()
finally:
    srv.terminate()
erros = [e for e in erros if 'favicon' not in e and 'net::ERR' not in e]
ok(not erros, 'sem erros no console ' + ('' if not erros else str(erros[:5])))
print(f'\n{len(falhas)} falha(s)' if falhas else '\nTUDO OK'); sys.exit(1 if falhas else 0)
