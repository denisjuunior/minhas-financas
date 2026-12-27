# Teste no navegador (Playwright) — Leva 8.2: cobrar todos do mês (PDF ou texto, um toque por pessoa).
import subprocess, time, sys, os, shutil, tempfile
from playwright.sync_api import sync_playwright
AQUI = os.path.dirname(os.path.abspath(__file__))
DOCS = os.path.join(tempfile.mkdtemp(), 'docs'); shutil.copytree(os.path.join(AQUI, '..', 'docs'), DOCS)
open(os.path.join(DOCS, 'config.js'), 'w').write("window.MF_CONFIG = { API_URL: '', CLIENT_ID: '', NOME: 'Denilson' };")
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(tempfile.gettempdir(), 'mf_shots82'); os.makedirs(OUT, exist_ok=True)
PORTA = '8786'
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
        pg.evaluate("""(function(){ var S = MFStore, h = MFEngine.hojeISO();
          S.salvar('pessoas', { id: 'jo', nome: 'João Exemplo' }); ['Bradesco Visa Infinite','The Platinum Card American Express','Bradesco Horizon Visa Infinite','CAIXA Elo Nanquim','Santander Unique','Latam Pass Itau Platinum','Mercado Pago Exemplo'].forEach(function (n, i) { S.salvar('cartoes', { id: 'c' + i, nome: n, banco: n.split(' ')[0], final: String(1000 + i), dia_fechamento: 1, dia_vencimento: 20, cor: '#141414' }); });
          S.salvar('contas', { id: 'cc', banco: 'Banco Exemplo', saldo: 0, tipo: 'corrente', moeda: 'BRL' }); })()""")
        pg.evaluate("""(function(){ var S = MFStore, h = MFEngine.hojeISO();
          S.salvar('pessoas', { id: 'pA', nome: 'Acácio Exemplo' }); S.salvar('pessoas', { id: 'pB', nome: 'Bruna Exemplo' }); S.salvar('pessoas', { id: 'pC', nome: 'Carlos Quitado' });
          S.salvar('pessoa_lanc', { id: 'l1', pessoa_id: 'pA', data: h, tipo: 'emprestei', valor: 120 });
          S.salvar('pessoa_lanc', { id: 'l2', pessoa_id: 'pB', data: h, tipo: 'emprestei', valor: 80 });
          window._share = []; navigator.share = function (d) { window._share.push(d); return Promise.resolve(); }; })()""")
        pg.click('.nav [data-t="dividas"]'); pg.click('#abasDividas [data-v="devem"]'); pg.wait_for_selector('#btnCobrarTodos')
        ok('Cobrar todos (2)' in pg.locator('#btnCobrarTodos').inner_text(), 'botão Cobrar todos (2)')
        pg.click('#btnCobrarTodos'); pg.wait_for_selector('#listaCobrarTodos')
        t = pg.locator('#listaCobrarTodos').inner_text()
        ok('Acácio Exemplo' in t and 'Bruna Exemplo' in t and 'Carlos' not in t and '120,00' in t, 'lista só quem tem a pagar (%s)' % t.replace('\n', ' | '))
        pg.click('#listaCobrarTodos .linha:has-text("Bruna") [data-a="cobTextoDe"]'); pg.wait_for_timeout(200)
        sh = pg.evaluate("window._share")
        ok(len(sh) == 1 and 'Bruna' in sh[0].get('text', '') and '80,00' in sh[0].get('text', ''), 'Texto da Bruna vai para o compartilhar')
        ok('✓ Bruna' in pg.locator('#listaCobrarTodos').inner_text(), 'marca quem já recebeu')
        pg.screenshot(path=f'{OUT}/01-cobrar-todos.png', full_page=True)
        b.close()
finally:
    srv.terminate()
erros = [e for e in erros if 'favicon' not in e and 'net::ERR' not in e]
ok(not erros, 'sem erros no console ' + ('' if not erros else str(erros[:5])))
print(f'\n{len(falhas)} falha(s)' if falhas else '\nTUDO OK'); sys.exit(1 if falhas else 0)
