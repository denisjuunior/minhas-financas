# Teste no navegador (Playwright) — Leva 8.3.1: lançamento importado vira recorrente e aparece nas próximas faturas.
import subprocess, time, sys, os, shutil, tempfile
from playwright.sync_api import sync_playwright
AQUI = os.path.dirname(os.path.abspath(__file__))
DOCS = os.path.join(tempfile.mkdtemp(), 'docs'); shutil.copytree(os.path.join(AQUI, '..', 'docs'), DOCS)
open(os.path.join(DOCS, 'config.js'), 'w').write("window.MF_CONFIG = { API_URL: '', CLIENT_ID: '', NOME: 'Denilson' };")
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(tempfile.gettempdir(), 'mf_shots831'); os.makedirs(OUT, exist_ok=True)
PORTA = '8789'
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
        pg.evaluate("""(function(){ var S = MFStore, m0 = MFEngine.mesDe(MFEngine.hojeISO());
          S.salvar('cartoes', { id: 'c1', nome: 'Visa Exemplo', banco: 'Banco', final: '1234', dia_fechamento: 1, dia_vencimento: 10, cor: '#3C6E9E' });
          S.salvar('compras', { id: 'k1', cartao_id: 'c1', data: m0 + '-05', descricao: 'NETFLIX.COM', valor: 55.9, parcelas: 1, tipo: 'compra', origem: 'importada' }); })()""")
        pg.click('.nav [data-t="cartoes"]'); pg.click('#abasBancos [data-v="cartoes"]'); pg.click('text=Visa Exemplo'); pg.wait_for_selector('#itensFatura')
        pg.click('#itensFatura [data-a="editCompra"]'); pg.wait_for_selector('#btnMarcarRec')
        pg.click('#btnMarcarRec'); pg.wait_for_selector('#btnVerRec')
        ok(pg.evaluate("MFStore.db.recorrentes.length") == 1 and pg.evaluate("MFStore.db.compras[0].recorrente_id") == pg.evaluate("MFStore.db.recorrentes[0].id"), 'virou recorrente e ficou ligada à compra')
        ok('dia 5' in pg.locator('#btnVerRec').inner_text(), 'mostra "Recorrente todo dia 5"')
        pg.click('[data-a="fechar"]'); pg.wait_for_timeout(200)
        pg.click('[data-a="fatMes"][data-d="1"]'); pg.wait_for_timeout(200)
        t = pg.locator('#itensFatura').inner_text()
        ok('Netflix' in t and 'prevista' in t and '55,90' in t, 'aparece prevista na fatura seguinte (%s)' % t.replace('\n', ' | '))
        pg.screenshot(path=f'{OUT}/01-prevista.png')
        b.close()
finally:
    srv.terminate()
erros = [e for e in erros if 'favicon' not in e and 'net::ERR' not in e]
ok(not erros, 'sem erros no console ' + ('' if not erros else str(erros[:5])))
print(f'\n{len(falhas)} falha(s)' if falhas else '\nTUDO OK'); sys.exit(1 if falhas else 0)
