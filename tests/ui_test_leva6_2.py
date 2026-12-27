# Teste no navegador (Playwright) — Leva 6.2: cartões recolhem ao escolher na compra, importar extrato/fatura num lugar só, repaginar cores.
import subprocess, time, sys, os, shutil, tempfile
from playwright.sync_api import sync_playwright
AQUI = os.path.dirname(os.path.abspath(__file__))
DOCS = os.path.join(tempfile.mkdtemp(), 'docs'); shutil.copytree(os.path.join(AQUI, '..', 'docs'), DOCS)
open(os.path.join(DOCS, 'config.js'), 'w').write("window.MF_CONFIG = { API_URL: '', CLIENT_ID: '', NOME: 'Denilson' };")
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(tempfile.gettempdir(), 'mf_shots62'); os.makedirs(OUT, exist_ok=True)
PORTA = '8782'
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
        # 1) compra: escolher o cartão recolhe os outros
        pg.click('.nav [data-t="cartoes"]'); pg.click('#abasBancos [data-v="cartoes"]'); pg.click('[data-a="novaCompra"]'); pg.wait_for_selector('#chipsCartao')
        pg.evaluate("MFApp && 0"); n0 = pg.locator('#chipsCartao .chip:not(.mais)').count()
        if not pg.locator('#chipsCartao .chip.on').count():
            pg.click('#chipsCartao .chip:not(.mais) >> nth=0')
        pg.click('#verMaisCartoes'); pg.wait_for_timeout(100)
        ok(pg.locator('#chipsCartao .chip:not(.mais)').count() == 7, 'Trocar cartão mostra todos (%d)' % pg.locator('#chipsCartao .chip:not(.mais)').count())
        pg.click('#chipsCartao .chip:has-text("Santander Unique")'); pg.wait_for_timeout(100)
        ok(pg.locator('#chipsCartao .chip:not(.mais)').count() == 1 and 'Santander Unique' in pg.locator('#chipsCartao .chip.on').inner_text(), 'escolheu o cartão: os outros recolhem')
        ok('Trocar cartão (6)' in pg.locator('#verMaisCartoes').inner_text(), 'botão Trocar cartão (6)')
        pg.screenshot(path=f'{OUT}/01-compra-recolhida.png', full_page=True)
        pg.keyboard.press('Escape'); pg.evaluate("history.back()"); pg.wait_for_timeout(200)
        # 2) importar: no Lançar e no Mais
        pg.click('.nav [data-t="mais"]'); pg.click('#maisImportar'); pg.wait_for_selector('#opcoesImportar')
        txt = pg.locator('#opcoesImportar').inner_text()
        ok('Fatura do cartão' in txt and 'Extrato da conta' in txt and pg.locator('#opcoesImportar input[data-pdfqual]').count() == 1 and pg.locator('#opcoesImportar input[data-pdfext]').count() == 1, 'Mais › Importar extrato ou fatura: os dois caminhos')
        pg.screenshot(path=f'{OUT}/02-importar.png', full_page=True)
        pg.evaluate("history.back()"); pg.wait_for_timeout(200)
        # 3) repaginar cores
        pg.click('.nav [data-t="mais"]'); pg.click('.linha:has-text("Repaginar cores")'); pg.wait_for_selector('#btnCoresAplicar')
        ok(pg.locator('#cores_cartoes .linha').count() == 7, 'propõe cor para os 7 cartões')
        pg.click('#cores_cartoes .linha:has-text("Mercado Pago")'); pg.wait_for_timeout(100)
        ok('Aplicar 6' in pg.locator('#btnCoresAplicar').inner_text(), 'tocar deixa de fora')
        pg.screenshot(path=f'{OUT}/03-cores.png', full_page=True)
        pg.click('#btnCoresAplicar'); pg.wait_for_timeout(200)
        cores = pg.evaluate("(function(){ var o={}; MFStore.db.cartoes.forEach(function(c){ o[c.nome]=c.cor; }); return o; })()")
        ok(cores['The Platinum Card American Express'] == '#8A9099' and cores['Bradesco Horizon Visa Infinite'] == '#1D2B4F' and cores['Bradesco Visa Infinite'] == '#B5102C' and cores['CAIXA Elo Nanquim'] == '#005CA9' and cores['Santander Unique'] == '#D40000' and cores['Mercado Pago Exemplo'] == '#141414', 'cores aplicadas pela bandeira/banco (%s)' % cores)
        pg.click('.nav [data-t="cartoes"]'); pg.click('#abasBancos [data-v="cartoes"]'); pg.wait_for_timeout(200)
        pg.screenshot(path=f'{OUT}/04-cartoes-cores.png', full_page=True)
        b.close()
finally:
    srv.terminate()
erros = [e for e in erros if 'favicon' not in e and 'net::ERR' not in e]
ok(not erros, 'sem erros no console ' + ('' if not erros else str(erros[:5])))
print(f'\n{len(falhas)} falha(s)' if falhas else '\nTUDO OK'); sys.exit(1 if falhas else 0)
