# Teste no navegador (Playwright) — Leva 8.1: plano para sair das dívidas.
import subprocess, time, sys, os, shutil, tempfile
from playwright.sync_api import sync_playwright
AQUI = os.path.dirname(os.path.abspath(__file__))
DOCS = os.path.join(tempfile.mkdtemp(), 'docs'); shutil.copytree(os.path.join(AQUI, '..', 'docs'), DOCS)
open(os.path.join(DOCS, 'config.js'), 'w').write("window.MF_CONFIG = { API_URL: '', CLIENT_ID: '', NOME: 'Denilson' };")
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(tempfile.gettempdir(), 'mf_shots81'); os.makedirs(OUT, exist_ok=True)
PORTA = '8785'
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
        pg.evaluate("""(function(){ var S = MFStore, m = MFEngine.mesDe(MFEngine.hojeISO());
          S.salvar('contas', { id: 'cc', banco: 'Santander', saldo: -1000, juros_am: 8, moeda: 'BRL', saldo_em: MFEngine.hojeISO() });
          S.salvar('emprestimos', { id: 'e1', tipo: 'consignado', credor: 'Consignado Prefeitura', valor: 10000, parcelas: 48, parcela_valor: 300, taxa_am: 1.8, primeira: MFEngine.mesAdd(m, -11) + '-05' });
          S.salvar('emprestimos', { id: 'e2', tipo: 'pessoal', credor: 'Pessoal Banco', valor: 5000, parcelas: 24, parcela_valor: 290, taxa_am: 4.5, primeira: MFEngine.mesAdd(m, -6) + '-05' }); })()""")
        pg.click('.nav [data-t="dividas"]'); pg.wait_for_timeout(200)
        if pg.locator('#abasDividas [data-v="devo"]').count(): pg.click('#abasDividas [data-v="devo"]')
        pg.wait_for_selector('#planoDividas')
        itens = pg.evaluate("Array.from(document.querySelectorAll('#planoLista .linha .n')).map(function(e){return e.innerText})")
        ok(itens[0].startswith('1º · Cheque especial') and itens[1].startswith('2º · Pessoal') and itens[2].startswith('3º · Consignado'), 'ordem: juros mais alto primeiro (%s)' % itens)
        ok('não acaba' in pg.locator('#planoResumo').inner_text(), 'sem adiantar, o cheque especial não acaba')
        pg.click('#planoExtra'); pg.keyboard.type('50000'); pg.wait_for_timeout(900)
        r = pg.locator('#planoResumo').inner_text()
        ok(('Você economiza' in r or 'a dívida acaba' in r) and 'hoje: não acaba' in r and '1.077' not in r, 'adiantando 500/mês: livre de tudo e economia de juros (%s)' % r.replace('\n', ' | '))
        ok(pg.input_value('#planoExtra') == '500,00', 'o campo continua com o valor (%s)' % pg.input_value('#planoExtra'))
        pg.screenshot(path=f'{OUT}/01-plano.png', full_page=True)
        pg.click('#planoLista .linha:has-text("Consignado")'); pg.wait_for_timeout(150)
        ok('fora do plano' in pg.locator('#planoLista').inner_text(), 'tocar deixa a dívida fora do plano')
        pg.click('#planoLista [data-a="planoOrdem"][data-v="saldo"]') if pg.locator('#planoLista [data-a="planoOrdem"]').count() else pg.click('#planoDividas [data-a="planoOrdem"][data-v="saldo"]'); pg.wait_for_timeout(150)
        ok(pg.evaluate("JSON.parse(localStorage.getItem('mf_plano')).ordem") == 'saldo', 'ordem "menor saldo" guardada')
        b.close()
finally:
    srv.terminate()
erros = [e for e in erros if 'favicon' not in e and 'net::ERR' not in e]
ok(not erros, 'sem erros no console ' + ('' if not erros else str(erros[:5])))
print(f'\n{len(falhas)} falha(s)' if falhas else '\nTUDO OK'); sys.exit(1 if falhas else 0)
