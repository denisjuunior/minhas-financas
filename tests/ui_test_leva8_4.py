# Teste no navegador (Playwright) — Leva 8.4: IA conselheira (pergunta livre).
import subprocess, time, sys, os, shutil, tempfile
from playwright.sync_api import sync_playwright
AQUI = os.path.dirname(os.path.abspath(__file__))
DOCS = os.path.join(tempfile.mkdtemp(), 'docs'); shutil.copytree(os.path.join(AQUI, '..', 'docs'), DOCS)
open(os.path.join(DOCS, 'config.js'), 'w').write("window.MF_CONFIG = { API_URL: '', CLIENT_ID: '', NOME: 'Denilson' };")
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(tempfile.gettempdir(), 'mf_shots84'); os.makedirs(OUT, exist_ok=True)
PORTA = '8791'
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
        pg.click('.nav [data-t="mais"]'); pg.click('#maisConselho'); pg.wait_for_selector('#perguntaIA')
        ok(pg.locator('#btnPerguntarIA').is_disabled() and 'nuvem' in pg.locator('.folha').inner_text(), 'sem nuvem: avisa e não deixa perguntar')
        pg.evaluate("""(function(){ var S = MFStore; S.meta.modo = 'nuvem'; S.configurado = function(){ return true; }; window._perg = [];
          S.conselho = function (p, h) { window._perg.push({ p: p, h: h }); return new Promise(function (ok) { setTimeout(function () { ok({ resposta: 'Cabe, mas com folga curta:\\n- sobra **R$ 420** em fevereiro\\n- corte o **delivery**' }); }, 300); }); };
          MFApp.render(); })()""")
        pg.click('#sugestoesIA [data-i="0"]'); pg.wait_for_timeout(100)
        ok('1.500' in pg.locator('#perguntaIA').input_value(), 'sugestão preenche a pergunta')
        pg.click('#btnPerguntarIA'); pg.wait_for_timeout(80)
        ok('Pensando' in pg.locator('#conversaIA').inner_text(), 'mostra "pensando" enquanto espera')
        pg.wait_for_selector('.ia-r ul'); t = pg.locator('#conversaIA').inner_text()
        ok('R$ 420' in t and pg.locator('.ia-r b').count() == 2 and pg.locator('.ia-r li').count() == 2, 'resposta com negrito e lista')
        pg.fill('#perguntaIA', 'E se eu esperar até março?'); pg.click('#btnPerguntarIA'); pg.wait_for_timeout(500)
        h = pg.evaluate("window._perg[1].h")
        ok(len(h) == 1 and 'R$ 420' in h[0]['r'], 'a segunda pergunta leva o histórico')
        pg.screenshot(path=f'{OUT}/01-conselheira.png')
        b.close()
finally:
    srv.terminate()
erros = [e for e in erros if 'favicon' not in e and 'net::ERR' not in e]
ok(not erros, 'sem erros no console ' + ('' if not erros else str(erros[:5])))
print(f'\n{len(falhas)} falha(s)' if falhas else '\nTUDO OK'); sys.exit(1 if falhas else 0)
