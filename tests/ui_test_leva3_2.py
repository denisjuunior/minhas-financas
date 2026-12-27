# Teste no navegador (Playwright) — Leva 3.2: contas bancárias (cheque especial, IOF), empréstimo ligado à conta, simulador de férias e Lançar sem reajuste.
import subprocess, time, sys, os, shutil, tempfile, datetime
from playwright.sync_api import sync_playwright

AQUI = os.path.dirname(os.path.abspath(__file__))
DOCS = os.path.join(tempfile.mkdtemp(), 'docs'); shutil.copytree(os.path.join(AQUI, '..', 'docs'), DOCS)
open(os.path.join(DOCS, 'config.js'), 'w').write("window.MF_CONFIG = { API_URL: '', CLIENT_ID: '', NOME: 'Denilson' };")
FIX = os.path.join(AQUI, 'fixture_cadastro_teste.local.json')
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(tempfile.gettempdir(), 'mf_shots32'); os.makedirs(OUT, exist_ok=True)
PORTA = '8769'
srv = subprocess.Popen([sys.executable, '-m', 'http.server', PORTA, '-d', DOCS], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
erros, falhas = [], []
def ok(c, m):
    if not c: falhas.append(m); print('FALHOU:', m)
    else: print('ok -', m)
hoje = datetime.date.today().isoformat()
try:
    with sync_playwright() as p:
        exe = '/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None
        b = p.chromium.launch(**({'executable_path': exe} if exe else {}), args=['--no-sandbox'])
        ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, locale='pt-BR')
        ctx.route('**/fonts.googleapis.com/**', lambda r: r.abort()); ctx.route('**/fonts.gstatic.com/**', lambda r: r.abort())
        pg = ctx.new_page()
        pg.on('console', lambda m: erros.append(m.text) if m.type == 'error' else None); pg.on('pageerror', lambda e: erros.append(str(e)))
        pg.goto(f'http://localhost:{PORTA}/index.html'); pg.click('text=Experimentar só neste aparelho'); pg.wait_for_selector('#sobra')
        def salvar(): pg.click('#btnSalvar'); pg.wait_for_timeout(250)
        def valor(sel, dig): pg.click(sel); pg.keyboard.type(dig)

        # Lançar: sem reajuste
        pg.click('.nav .mais')
        ok(pg.locator('.folha [data-a="novoAumento"]').count() == 0, 'Lançar não tem mais reajuste')
        ok(pg.locator('.folha [data-a="novaConta"]').count() == 1, 'Lançar tem conta bancária')
        # conta Bradesco no vermelho
        pg.click('.folha [data-a="novaConta"]')
        pg.fill('#f_banco', 'Bradesco'); pg.fill('#f_apelido', 'Conta salário'); pg.fill('#f_agencia', '1234')
        valor('#f_saldo_txt', '-50000')     # digitar o "-" deixa o saldo negativo
        ok(pg.input_value('#f_saldo_txt') == '-500,00', f"saldo digitado com sinal ({pg.input_value('#f_saldo_txt')})")
        ok(pg.locator('.folha [data-f="negativo"][data-v="sim"]').get_attribute('class').find('on') >= 0, 'opção "Negativo" marca sozinha')
        valor('#f_limite_txt', '300000'); pg.fill('#f_juros_txt', '8'); pg.fill('#f_dia_cobranca', '5'); pg.fill('#f_dias_sem_juros', '10')
        valor('#f_sim_valor', '100000'); pg.fill('#f_sim_dias', '30'); pg.wait_for_timeout(100)
        prev = pg.locator('#prev').inner_text()
        ok('juros 53,33' in prev and '(10 dias sem juros)' in prev and 'IOF 6,26' in prev and '= 59,59' in prev, f'simulação: 1.000 por 30 dias = juros 53,33 + IOF 6,26 ({prev})')
        pg.screenshot(path=f'{OUT}/01-conta.png', full_page=True)
        salvar()
        ok(pg.evaluate("MFStore.db.contas[0].saldo") == -500, 'saldo gravado como -500')
        # reabrir: continua negativo; trocar pela opção também funciona
        pg.click('.nav [data-t="cartoes"]'); pg.click('#listaContas .conta-card')
        ok(pg.input_value('#f_saldo_txt') == '-500,00', 'reaberta: saldo continua negativo')
        pg.click('.folha [data-f="negativo"][data-v="nao"]'); salvar()
        ok(pg.evaluate("MFStore.db.contas[0].saldo") == 500, 'opção "Positivo" volta o sinal')
        pg.click('#listaContas .conta-card'); pg.click('.folha [data-f="negativo"][data-v="sim"]'); salvar()
        ok(pg.evaluate("MFStore.db.contas[0].saldo") == -500, 'opção "Negativo" deixa negativo')
        pg.click('.nav [data-t="cartoes"]')
        txt = pg.locator('#listaContas').inner_text()
        ok('Conta salário' in txt and '-500,00' in txt and 'disponível 2.500,00' in txt, 'conta listada com saldo negativo e limite disponível')
        ok('No vermelho' in txt, 'custo estimado do cheque especial até a cobrança')
        ok(pg.locator('h1').first.inner_text() == 'Bancos' and pg.locator('.nav [data-t="cartoes"]').inner_text().strip() == 'Bancos', 'tela e menu "Bancos"')
        pg.screenshot(path=f'{OUT}/02-bancos.png', full_page=True)

        # empréstimo ligado à conta (credor vem do banco)
        pg.click('.nav [data-t="dividas"]'); pg.click('text=+ Empréstimo')
        pg.click('#contasEmp .chip:has-text("Conta salário")')
        ok(pg.input_value('#f_credor') == 'Bradesco', 'credor preenchido pelo banco da conta')
        pg.fill('#f_parcelas', '41'); valor('#f_parcela_txt', '30543'); pg.fill('#f_primeira', '2024-09-01'); pg.dispatch_event('#f_primeira', 'change')
        salvar()
        ok('Conta salário' in pg.locator('#listaDividas').inner_text(), 'dívida mostra a conta')
        pg.click('.nav [data-t="cartoes"]')
        ok('1 empréstimo' in pg.locator('#listaContas').inner_text(), 'conta mostra os empréstimos do banco')

        # férias
        if os.path.exists(FIX):
            pg.click('.nav [data-t="mais"]'); pg.set_input_files('#importar', FIX); pg.wait_for_timeout(600)
            pg.click('main [data-a="irVida"]'); pg.click('[data-a="aba"][data-v="ferias"]')
            pg.click('[data-a="fer"][data-f="gozados"][data-v="20"]'); pg.click('[data-a="fer"][data-f="vendidos"][data-v="10"]')
            prov = pg.locator('#feriasProventos').inner_text()
            ok('Férias (20 dias)' in prov and 'Abono pecuniário (10 dias + 1/3)' in prov and '(10 dias)' in prov, 'férias 20 + abono 10 + 10 dias trabalhados')
            desc = pg.locator('#feriasDescontos').inner_text()
            ok('Previdência — férias' in desc and 'IRRF — férias' in desc, 'previdência e IR das férias separados')
            m = pg.evaluate("(() => { const f = MFEngine.ferias(MFStore.db, MFApp.st.mes, MFApp.st.fer); return [MFEngine.brl(f.liquido), MFEngine.brl(f.adiantado), f.adiantado]; })()")
            ok(pg.locator('#liquidoFerias').inner_text() == m[0], 'líquido do mês com férias = motor')
            pg.click('#fer_recebido'); pg.keyboard.type(str(int(round(m[2] * 100))))
            ok('Confere' in pg.locator('#difFerias').inner_text(), 'conferência: valor do recibo confere')
            pg.fill('#fer_recebido', ''); pg.click('#fer_recebido'); pg.keyboard.type('100000')
            ok('Diferença' in pg.locator('#difFerias').inner_text(), 'conferência: aponta diferença')
            pg.screenshot(path=f'{OUT}/03-ferias.png', full_page=True)
        b.close()
finally:
    srv.terminate()
erros = [e for e in erros if 'favicon' not in e and 'net::ERR' not in e]
ok(not erros, 'sem erros no console ' + ('' if not erros else str(erros[:5])))
print(f'\n{len(falhas)} falha(s)' if falhas else '\nTUDO OK'); sys.exit(1 if falhas else 0)
