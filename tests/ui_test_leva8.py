# Teste no navegador (Playwright) — Leva 8: freio de gastos (teto por categoria, aviso na compra).
import subprocess, time, sys, os, shutil, tempfile
from playwright.sync_api import sync_playwright
AQUI = os.path.dirname(os.path.abspath(__file__))
DOCS = os.path.join(tempfile.mkdtemp(), 'docs'); shutil.copytree(os.path.join(AQUI, '..', 'docs'), DOCS)
open(os.path.join(DOCS, 'config.js'), 'w').write("window.MF_CONFIG = { API_URL: '', CLIENT_ID: '', NOME: 'Denilson' };")
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(tempfile.gettempdir(), 'mf_shots8'); os.makedirs(OUT, exist_ok=True)
PORTA = '8784'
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
        pg.evaluate("""(function(){ var S = MFStore, h = MFEngine.hojeISO(); S.salvar('despesas', { id: 'de_1', data: h, descricao: 'Mercado do mês', valor: 700, categoria_id: 'cat-mercado' }); })()""")
        pg.click('.nav [data-t="mes"]'); pg.wait_for_timeout(200)
        ok(pg.locator('#sugTetos').count() == 1, 'sem tetos: o Mês sugere colocar')
        pg.click('#sugTetos'); pg.wait_for_selector('#listaTetos')
        pg.fill('[data-teto="cat-mercado"]', '80000'); pg.fill('[data-teto="cat-lazer"]', '20000')
        pg.screenshot(path=f'{OUT}/01-tetos.png', full_page=True)
        pg.click('#btnSalvar'); pg.wait_for_timeout(200)
        ok(pg.evaluate("MFStore.db.categorias.filter(function(c){return c.id==='cat-mercado'})[0].teto") == 800, 'teto do Mercado salvo (800)')
        fr = pg.locator('#freioMes').inner_text()
        ok('Mercado' in fr and 'resta 100,00' in fr and 'Lazer' in fr, 'Mês mostra o freio (%s)' % fr.replace('\n', ' | '))
        ok(pg.locator('#freioMes .freio.perto').count() == 1, 'Mercado em amarelo (87%)')
        pg.screenshot(path=f'{OUT}/02-mes-freio.png', full_page=True)
        # compra: aviso na hora
        pg.click('.nav [data-t="cartoes"]'); pg.click('#abasBancos [data-v="cartoes"]'); pg.click('[data-a="novaCompra"]'); pg.wait_for_selector('#chipsCartao')
        if not pg.locator('#chipsCartao .chip.on').count(): pg.click('#chipsCartao .chip:not(.mais) >> nth=0')
        pg.click('#f_valor_txt'); pg.keyboard.type('15000'); pg.select_option('#f_categoria', 'cat-mercado'); pg.wait_for_timeout(200)
        av = pg.locator('#avisoFreio').inner_text() if pg.locator('#avisoFreio').count() else ''
        ok('Mercado em' in av and 'resta 650,00' in av, 'compra de 150 mostra o teto do mês da fatura (%s)' % av)
        pg.evaluate("""(function(){ var c = MFStore.db.cartoes.filter(function(x){return !x.excluido})[0]; var m = MFEngine.faturaDaData(c, MFEngine.hojeISO());
          MFStore.salvar('despesas', { id: 'de_2', data: m + '-10', descricao: 'Mercado grande', valor: 700, categoria_id: 'cat-mercado' }); })()""")
        pg.click('#f_valor_txt'); pg.keyboard.press('End'); pg.keyboard.type('0'); pg.wait_for_timeout(200)
        av = pg.locator('#avisoFreio').inner_text() if pg.locator('#avisoFreio').count() else ''
        ok('passa' in av and 'do teto' in av, 'passando do teto, avisa em vermelho (%s)' % av)
        pg.screenshot(path=f'{OUT}/03-compra-aviso.png', full_page=True)
        b.close()
finally:
    srv.terminate()
erros = [e for e in erros if 'favicon' not in e and 'net::ERR' not in e]
ok(not erros, 'sem erros no console ' + ('' if not erros else str(erros[:5])))
print(f'\n{len(falhas)} falha(s)' if falhas else '\nTUDO OK'); sys.exit(1 if falhas else 0)
