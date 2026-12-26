# Teste no navegador (Playwright) — Leva 4.2: imposto de renda (compra e despesa fora do cartão, relatório e PDF) e cashback.
import subprocess, time, sys, os, shutil, tempfile
from playwright.sync_api import sync_playwright
AQUI = os.path.dirname(os.path.abspath(__file__))
DOCS = os.path.join(tempfile.mkdtemp(), 'docs'); shutil.copytree(os.path.join(AQUI, '..', 'docs'), DOCS)
open(os.path.join(DOCS, 'config.js'), 'w').write("window.MF_CONFIG = { API_URL: '', CLIENT_ID: '', NOME: 'Denilson' };")
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(tempfile.gettempdir(), 'mf_shots42'); os.makedirs(OUT, exist_ok=True)
JSPDF = next((c for c in [os.environ.get('JSPDF', ''), os.path.join(AQUI, '..', 'node_modules', 'jspdf', 'dist', 'jspdf.umd.min.js'), '/tmp/pj/node_modules/jspdf/dist/jspdf.umd.min.js'] if c and os.path.exists(c)), None)
PORTA = '8775'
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
        if JSPDF: ctx.route('**/cdnjs.cloudflare.com/ajax/libs/jspdf/**', lambda r: r.fulfill(path=JSPDF, content_type='application/javascript'))
        pg = ctx.new_page()
        pg.on('console', lambda m: erros.append(m.text) if m.type == 'error' else None); pg.on('pageerror', lambda e: erros.append(str(e)))
        pg.goto(f'http://localhost:{PORTA}/index.html'); pg.click('text=Experimentar só neste aparelho'); pg.wait_for_selector('#sobra')
        def salvar(): pg.click('#btnSalvar'); pg.wait_for_timeout(250)
        def valor(sel, dig): pg.click(sel); pg.keyboard.type(dig)
        pg.click('.nav [data-t="cartoes"]'); pg.click('#abasBancos [data-v="cartoes"]'); pg.click('[data-a="novoCartao"]')
        pg.fill('#f_nome', 'Visa'); pg.fill('#f_dia_fechamento', '27'); pg.fill('#f_dia_vencimento', '10'); salvar()
        # compra de saúde no cartão, 3x, com CPF/CNPJ inválido e depois válido
        pg.click('.nav .mais'); pg.click('.folha [data-a="novaCompra"]')
        valor('#f_valor_txt', '60000'); pg.fill('#f_descricao', 'CLINICA SORRISO'); pg.evaluate("MFApp.st.f.data = '2026-11-20'")
        for _ in range(2): pg.click('[data-a="parc"][data-d="1"]')
        pg.select_option('#f_ir_tipo', 'saude')
        ok(pg.locator('#f_ir_prestador').count() == 1 and pg.input_value('#f_ir_beneficiario') == 'Eu', 'IR: pede prestador, CPF/CNPJ e para quem (Eu)')
        pg.fill('#f_ir_prestador', 'Clínica Sorriso Ltda'); pg.fill('#f_ir_doc', '11222333000180'); pg.select_option('#f_ir_tipo', 'saude')
        ok('inválido' in pg.locator('#blocoIR').inner_text(), 'avisa CPF/CNPJ inválido')
        pg.fill('#f_ir_doc', '11222333000181'); salvar()
        k = pg.evaluate("MFStore.db.compras[0]")
        ok(k['ir_tipo'] == 'saude' and k['ir_doc'] == '11.222.333/0001-81' and k['ir_prestador'] == 'Clínica Sorriso Ltda', f'compra gravada com IR e CNPJ formatado ({k.get("ir_doc")})')
        ok(pg.evaluate("MFStore.db.regras.filter(function(r){return r.ir_tipo==='saude'}).length") == 1, 'aprendeu o IR da loja')
        # despesa paga fora do cartão (escola, PIX)
        pg.click('.nav .mais'); pg.click('.folha [data-a="novaDespesa"]')
        valor('#f_valor_txt', '90000'); pg.fill('#f_descricao', 'Escola Pequeno Príncipe'); pg.evaluate("MFApp.st.f.data = '2026-03-15'")
        pg.select_option('#f_ir_tipo', 'educacao'); pg.fill('#f_ir_prestador', 'Escola PP'); salvar()
        ok(pg.evaluate("MFStore.db.despesas.length") == 1, 'despesa fora do cartão gravada')
        # relatório
        pg.click('.nav [data-t="mais"]'); pg.click('text=Imposto de renda')
        ok(pg.locator('#irAnoTit').inner_text().endswith('2026'), 'relatório abre no ano atual')
        tot = pg.locator('#totalIR').inner_text().strip()
        ok(tot.endswith('1.100,00'), f'2026: 200 (1ª parcela, fatura de dez) + 900 da escola = 1.100,00 ({tot})')
        txt = pg.locator('#listaIR').inner_text()
        ok('parcelas 1/3' in txt and '11.222.333/0001-81' in txt and 'falta CPF/CNPJ válido' in txt, 'lista com parcela, CNPJ e pendência da escola')
        pg.screenshot(path=f'{OUT}/01-ir.png', full_page=True)
        pg.click('[data-a="irAno"][data-d="1"]'); ok(pg.locator('#totalIR').inner_text().strip().endswith('400,00'), '2027: parcelas 2 e 3 = 400,00')
        pg.click('[data-a="irAno"][data-d="-1"]')
        if JSPDF:
            with pg.expect_download(timeout=15000) as dl: pg.click('#btnPdfIR')
            cam = os.path.join(OUT, 'ir.pdf'); dl.value.save_as(cam)
            t = subprocess.run(['pdftotext', '-layout', cam, '-'], capture_output=True, text=True).stdout
            ok('ano-calendário 2026' in t and 'Clínica Sorriso Ltda' in t and '1.100,00' in t and 'Escola PP' in t, 'PDF do IR com prestadores e total')
        # cashback na categoria própria (crédito) aparece como crédito no mês
        pg.click('.nav .mais'); pg.click('.folha [data-a="novaCompra"]'); pg.click('.folha [data-f="tipo"][data-v="credito"]')
        valor('#f_valor_txt', '3450'); pg.fill('#f_descricao', 'CASHBACK CAMPANHA'); pg.select_option('#f_categoria', 'cat-cashback'); salvar()
        pg.click('.nav [data-t="mes"]'); pg.click('[data-a="mesAtual"]') if pg.locator('[data-a="mesAtual"]').count() else None
        mes = pg.evaluate("MFApp.st.mes"); fat = pg.evaluate("MFEngine.faturaDaData(MFStore.db.cartoes[0], MFEngine.hojeISO())")
        while pg.evaluate("MFApp.st.mes") < fat: pg.click('.mesnav button:last-child'); pg.wait_for_timeout(100)
        ok('Cashback e bônus' in pg.locator('#creditosMes').inner_text() and '34,50' in pg.locator('#creditosMes').inner_text(), 'Mês mostra o cashback como crédito')
        # saldo anterior importado antes com categoria: perde a categoria ao abrir o app
        pg.evaluate("MFStore.salvar('compras', { id: 'sx', data: '2026-12-02', descricao: 'Saldo não pago da fatura anterior', valor: 1100, parcelas: 1, cartao_id: MFStore.db.cartoes[0].id, tipo: 'saldo', categoria_id: 'cat-tarifas' })")
        pg.reload(); pg.wait_for_timeout(1500)
        ok(pg.evaluate("MFStore.db.compras.filter(function(k){return k.id==='sx'})[0].categoria_id") == '', 'saldo anterior fica sem categoria')
        b.close()
finally:
    srv.terminate()
erros = [e for e in erros if 'favicon' not in e and 'net::ERR' not in e]
ok(not erros, 'sem erros no console ' + ('' if not erros else str(erros[:5])))
print(f'\n{len(falhas)} falha(s)' if falhas else '\nTUDO OK'); sys.exit(1 if falhas else 0)
