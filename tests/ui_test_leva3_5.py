# Teste no navegador (Playwright) — Leva 3.5: conta multimoeda, cotações, cartão ligado à conta e compra em dólar.
import subprocess, time, sys, os, shutil, tempfile, datetime
from playwright.sync_api import sync_playwright
AQUI = os.path.dirname(os.path.abspath(__file__))
DOCS = os.path.join(tempfile.mkdtemp(), 'docs'); shutil.copytree(os.path.join(AQUI, '..', 'docs'), DOCS)
open(os.path.join(DOCS, 'config.js'), 'w').write("window.MF_CONFIG = { API_URL: '', CLIENT_ID: '', NOME: 'Denilson' };")
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(tempfile.gettempdir(), 'mf_shots35'); os.makedirs(OUT, exist_ok=True)
PORTA = '8771'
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
        ctx.route('**/fonts.googleapis.com/**', lambda r: r.abort()); ctx.route('**/fonts.gstatic.com/**', lambda r: r.abort())
        pg = ctx.new_page()
        pg.on('console', lambda m: erros.append(m.text) if m.type == 'error' else None); pg.on('pageerror', lambda e: erros.append(str(e)))
        pg.goto(f'http://localhost:{PORTA}/index.html'); pg.click('text=Experimentar só neste aparelho'); pg.wait_for_selector('#sobra')
        def salvar(): pg.click('#btnSalvar'); pg.wait_for_timeout(250)
        def valor(sel, dig): pg.click(sel); pg.keyboard.type(dig)

        # conta Wise multimoeda: R$ 12,50 + US$ 120,35 + € 40,00
        pg.click('.nav [data-t="cartoes"]'); pg.click('text=+ Conta')
        pg.fill('#f_banco', 'Wise'); pg.click('.folha [data-f="tipo"][data-v="virtual"]')
        ok(pg.locator('#f_limite_txt').count() == 0, 'conta digital não pede cheque especial')
        valor('#f_saldo_txt', '1250')
        pg.click('text=+ Moeda'); pg.fill('[data-sm="0:valor"]', '120,35')
        pg.click('text=+ Moeda'); pg.select_option('[data-sm="1:moeda"]', 'EUR'); pg.fill('[data-sm="1:valor"]', '40')
        ok('US$ 120,35' in pg.locator('#prev').inner_text() and '€ 40,00' in pg.locator('#prev').inner_text(), 'prévia mostra os saldos por moeda')
        pg.screenshot(path=f'{OUT}/01-conta-wise.png', full_page=True)
        salvar()
        ok(pg.evaluate("JSON.parse(MFStore.db.contas[0].saldos_moedas).length") == 2, 'saldos em moeda gravados')
        txt = pg.locator('#listaContas').inner_text()
        ok('US$ 120,35' in txt and 'sem cotação' in txt, 'lista mostra saldo em dólar (ainda sem cotação)')
        ok('Sem cotação' in pg.locator('#totalContas').inner_text(), 'total avisa moedas sem cotação')

        # cotações à mão em Mais
        pg.click('.nav [data-t="mais"]')
        pg.fill('[data-cot="USD"]', '5,50'); pg.fill('[data-cot="EUR"]', '6,00'); pg.wait_for_timeout(900)
        ok(pg.evaluate("MFEngine.cotacao(MFStore.db, 'USD')") == 5.5, 'cotação do dólar gravada')
        pg.click('.nav [data-t="cartoes"]')
        ok('≈ 661,93' in pg.locator('#listaContas').inner_text(), 'US$ 120,35 ≈ R$ 661,93')
        ok('≈ 914,43' in pg.locator('#totalContas').inner_text(), 'total ≈ 12,50 + 661,93 + 240,00 = 914,43')
        pm = pg.locator('#porMoeda').inner_text()
        ok('R$ 12,50' in pm and 'US$ 120,35' in pm and '€ 40,00' in pm and '≈ 661,93' in pm, 'total separado por moeda')
        pg.screenshot(path=f'{OUT}/03b-total-por-moeda.png', full_page=True)
        pg.screenshot(path=f'{OUT}/02-bancos-moedas.png', full_page=True)

        # cartão múltiplo ligado à conta Wise
        if pg.locator('#abasBancos').count(): pg.click('#abasBancos [data-v="cartoes"]')
        pg.click('text=+ Cartão'); pg.fill('#f_nome', 'Wise'); pg.click('.folha [data-f="funcao"][data-v="multiplo"]')
        valor('#f_limite_txt', '100000'); pg.fill('#f_dia_fechamento', '3'); pg.fill('#f_dia_vencimento', '10')
        pg.click('#contaCartao .chip:has-text("Wise")'); salvar()
        pg.click('#abasBancos [data-v="contas"]')
        ok('Cartão ligado: Wise' in pg.locator('#listaContas').inner_text(), 'conta mostra o cartão ligado')

        # compra em dólar: US$ 50 × 5,50 + IOF 3,5% = R$ 284,63
        pg.click('.nav .mais'); pg.click('.folha [data-a="novaCompra"]')
        pg.click('#moedaCompra [data-v="USD"]')
        ok(pg.input_value('#f_cotacao_txt') == '5,5' and pg.input_value('#f_iof_txt') == '3,5', 'cotação e IOF preenchidos sozinhos')
        valor('#f_valor_moeda_txt', '5000'); pg.fill('#f_descricao', 'Jantar NY'); pg.wait_for_timeout(100)
        ok('= R$' not in pg.locator('#prev').inner_text() and '= 284,63' in pg.locator('#prev').inner_text(), f"conversão na prévia ({pg.locator('#prev').inner_text()})")
        pg.screenshot(path=f'{OUT}/03-compra-dolar.png', full_page=True)
        salvar()
        k = pg.evaluate("MFStore.db.compras[0]")
        ok(k['moeda'] == 'USD' and k['valor_moeda'] == 50 and k['valor'] == 284.63, f'compra gravada em reais e em dólar ({k})')
        # compra em outra moeda pelo seletor
        pg.click('.nav .mais'); pg.click('.folha [data-a="novaCompra"]')
        pg.select_option('#outraMoeda', 'CNY')
        ok(pg.locator('#moedaCompra .chip.on').inner_text().endswith('CNY'), 'outra moeda pelo seletor (yuan)')
        pg.click('.folha [data-a="fechar"]')
        # fatura mostra o valor em dólar
        pg.click('.nav [data-t="cartoes"]'); pg.click('#abasBancos [data-v="cartoes"]'); pg.click('#listaCartoes .cc')
        ok('US$ 50,00' in pg.locator('#itensFatura').inner_text(), 'fatura mostra a compra em dólar')
        # Leva 3.6: Bancos separado em abas
        pg.click('.nav [data-t="cartoes"]'); pg.click('#abasBancos [data-v="contas"]')
        ok(pg.locator('#listaContas').count() == 1 and pg.locator('#listaCartoes').count() == 0, 'aba Contas mostra só contas')
        ok('Wise' in pg.locator('#listaContas').inner_text(), 'conta na aba Contas')
        pg.screenshot(path=f'{OUT}/09-aba-contas.png', full_page=True)
        pg.click('#abasBancos [data-v="cartoes"]')
        ok(pg.locator('#listaCartoes').count() == 1 and pg.locator('#listaContas').count() == 0, 'aba Cartões mostra só cartões')
        pg.screenshot(path=f'{OUT}/10-aba-cartoes.png', full_page=True)
        # cartão sem limite pré-definido (Amex Platinum)
        pg.click('[data-a="novoCartao"]'); pg.fill('#f_nome', 'Amex Platinum')
        pg.click('.folha [data-f="sem_limite"][data-v="sim"]')
        ok(pg.locator('#f_limite_txt').count() == 0, 'sem limite: esconde o campo de limite')
        pg.fill('#f_dia_fechamento', '20'); pg.fill('#f_dia_vencimento', '5'); salvar()
        a = pg.evaluate("MFStore.db.cartoes.filter(function(c){return c.nome==='Amex Platinum'})[0]")
        ok(a and a['sem_limite'] is True and not a['limite_total'], f'gravado sem limite ({a and a.get("sem_limite")})')
        ok('Sem limite pré-definido' in pg.locator('#listaCartoes').inner_text(), 'lista mostra "Sem limite pré-definido"')
        pg.screenshot(path=f'{OUT}/11-amex-sem-limite.png', full_page=True)
        b.close()
finally:
    srv.terminate()
erros = [e for e in erros if 'favicon' not in e and 'net::ERR' not in e]
ok(not erros, 'sem erros no console ' + ('' if not erros else str(erros[:5])))
print(f'\n{len(falhas)} falha(s)' if falhas else '\nTUDO OK'); sys.exit(1 if falhas else 0)
