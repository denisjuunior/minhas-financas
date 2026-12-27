# Teste no navegador (Playwright) — Leva 10.3: previdência privada (PGBL/VGBL) nos investimentos e no IR.
import subprocess, time, sys, os, shutil, tempfile
from playwright.sync_api import sync_playwright
AQUI = os.path.dirname(os.path.abspath(__file__))
DOCS = os.path.join(tempfile.mkdtemp(), 'docs'); shutil.copytree(os.path.join(AQUI, '..', 'docs'), DOCS)
open(os.path.join(DOCS, 'config.js'), 'w').write("window.MF_CONFIG = { API_URL: '', CLIENT_ID: '', NOME: 'Denilson' };")
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(tempfile.gettempdir(), 'mf_shots103'); os.makedirs(OUT, exist_ok=True)
PORTA = '8796'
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
        ano = pg.evaluate("MFEngine.hojeISO().slice(0,4)")
        pg.evaluate(f"MFStore.salvar('receitas', {{ id: 'r', data: '{ano}-02-01', valor: 120000, carne_leao: true }})")
        pg.click('.nav [data-t="cartoes"]'); pg.click('#abasBancos [data-v="investimentos"]'); pg.wait_for_timeout(200)
        pg.click('[data-a="novoInvest"]'); pg.wait_for_selector('[data-f="tipo"][data-v="pgbl"]')
        pg.click('[data-f="tipo"][data-v="pgbl"]'); pg.wait_for_selector('#infoPrevIR')
        ok('deduz até 12%' in pg.locator('#infoPrevIR').inner_text() and 'código 36' in pg.locator('#infoPrevIR').inner_text(), 'PGBL explica a dedução de 12% e onde declarar')
        pg.fill('[data-f="nome"]', 'PGBL Bradesco'); pg.fill('[data-f="cnpj"]', '11222333000181'); pg.click('[data-f="inv_valor"]'); pg.keyboard.type('2000000')
        pg.screenshot(path=f'{OUT}/01-pgbl.png', full_page=True)
        pg.click('#btnSalvar'); pg.wait_for_timeout(300)
        inv = pg.evaluate("MFStore.db.investimentos.find(function(x){return x.nome==='PGBL Bradesco'})")
        ok(inv['tipo'] == 'pgbl' and inv['cnpj'] == '11.222.333/0001-81' and inv['regime_ir'] == 'regressivo', 'guarda tipo, CNPJ formatado e tabela regressiva (%s)' % {k: inv.get(k) for k in ('tipo', 'cnpj', 'regime_ir')})
        pg.click('.nav [data-t="mais"]'); pg.click('text=Imposto de renda'); pg.wait_for_selector('#prevIR')
        t = pg.locator('#prevIR').inner_text()
        ok('PGBL 20.000,00' in t and 'cód. 36' in t and 'entra 14.400,00' in t, 'IR mostra o PGBL e a dedução limitada a 12%% (%s)' % t.replace('\n', ' | '))
        pg.locator('#prevIR').screenshot(path=f'{OUT}/02-ir-previdencia.png')
        b.close()
finally:
    srv.terminate()
erros = [e for e in erros if 'favicon' not in e and 'net::ERR' not in e]
ok(not erros, 'sem erros no console ' + ('' if not erros else str(erros[:5])))
print(f'\n{len(falhas)} falha(s)' if falhas else '\nTUDO OK'); sys.exit(1 if falhas else 0)
