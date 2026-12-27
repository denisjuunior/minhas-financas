# Teste no navegador (Playwright) — Leva 8.3: resumo semanal por e-mail (liga/desliga em Mais).
import subprocess, time, sys, os, shutil, tempfile
from playwright.sync_api import sync_playwright
AQUI = os.path.dirname(os.path.abspath(__file__))
DOCS = os.path.join(tempfile.mkdtemp(), 'docs'); shutil.copytree(os.path.join(AQUI, '..', 'docs'), DOCS)
open(os.path.join(DOCS, 'config.js'), 'w').write("window.MF_CONFIG = { API_URL: '', CLIENT_ID: '', NOME: 'Denilson' };")
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(tempfile.gettempdir(), 'mf_shots83'); os.makedirs(OUT, exist_ok=True)
PORTA = '8787'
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
        pg.evaluate("""(function(){ var S = MFStore, h = MFEngine.hojeISO(); var d = new Date(); d.setDate(d.getDate() - 2); var o = d.toISOString().slice(0,10);
          S.salvar('contas', { id: 'cc', banco: 'Banco Exemplo', saldo: 0, tipo: 'corrente', moeda: 'BRL' });
          S.salvar('despesas', { id: 'd1', data: o, descricao: 'Padaria Exemplo', valor: 32.5, conta_id: 'cc' }); })()""")
        pg.click('.nav [data-t="mais"]'); pg.wait_for_selector('#maisResumo')
        ok('ligado' in pg.locator('#maisResumo').inner_text(), 'resumo semanal começa ligado')
        pg.click('#maisResumo'); pg.wait_for_timeout(200)
        ok('desligado' in pg.locator('#maisResumo').inner_text(), 'um toque desliga')
        pg.click('#maisResumo'); pg.wait_for_timeout(200)
        ok('ligado' in pg.locator('#maisResumo').inner_text() and 'desligado' not in pg.locator('#maisResumo').inner_text(), 'outro toque liga de novo')
        r = pg.evaluate("MFEngine.resumoSemanal(MFStore.db, MFEngine.hojeISO())")
        ok(r['sai'] == 32.5 and 'Padaria Exemplo' in r['corpo'], 'prévia do resumo traz a semana')
        pg.locator('#maisResumo').scroll_into_view_if_needed(); pg.screenshot(path=f'{OUT}/01-mais-resumo.png')
        b.close()
finally:
    srv.terminate()
erros = [e for e in erros if 'favicon' not in e and 'net::ERR' not in e]
ok(not erros, 'sem erros no console ' + ('' if not erros else str(erros[:5])))
print(f'\n{len(falhas)} falha(s)' if falhas else '\nTUDO OK'); sys.exit(1 if falhas else 0)
