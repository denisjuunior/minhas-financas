# Teste no navegador (Playwright) — Leva 2: cartões, compras, faturas, limite, maquininha no cartão e visual.
# Uso: python tests/ui_test_leva2.py [pasta_das_capturas]
import subprocess, time, sys, os, shutil, tempfile, datetime
from playwright.sync_api import sync_playwright

ORIG = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'docs')
DOCS = os.path.join(tempfile.mkdtemp(), 'docs')
shutil.copytree(ORIG, DOCS)
open(os.path.join(DOCS, 'config.js'), 'w').write("window.MF_CONFIG = { API_URL: '', CLIENT_ID: '', NOME: 'Denilson' };")
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(tempfile.gettempdir(), 'mf_shots2')
os.makedirs(OUT, exist_ok=True)
PORTA = '8767'
srv = subprocess.Popen([sys.executable, '-m', 'http.server', PORTA, '-d', DOCS], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
erros, falhas = [], []
def ok(cond, msg):
    if not cond: falhas.append(msg); print('FALHOU:', msg)
    else: print('ok -', msg)
hoje = datetime.date.today().isoformat()

try:
    with sync_playwright() as p:
        exe = '/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None
        b = p.chromium.launch(**({'executable_path': exe} if exe else {}), args=['--no-sandbox'])
        ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, locale='pt-BR')
        ctx.route('**/fonts.googleapis.com/**', lambda r: r.abort())
        ctx.route('**/fonts.gstatic.com/**', lambda r: r.abort())
        pg = ctx.new_page()
        pg.on('console', lambda m: erros.append(m.text) if m.type == 'error' else None)
        pg.on('pageerror', lambda e: erros.append(str(e)))
        pg.goto(f'http://localhost:{PORTA}/index.html')
        pg.wait_for_selector('text=Experimentar só neste aparelho')
        pg.screenshot(path=f'{OUT}/01-entrada.png')
        pg.click('text=Experimentar só neste aparelho')
        pg.wait_for_selector('#sobra')
        def salvar(): pg.click('#btnSalvar'); pg.wait_for_timeout(250)
        def valor(sel, dig): pg.click(sel); pg.keyboard.type(dig)
        calc = pg.evaluate

        ok(pg.locator('.nav [data-t="cartoes"]').is_visible(), 'Cartões na barra de baixo')
        ok(not pg.locator('.nav [data-t="vida"]').is_visible(), 'Vida profissional fica em Mais no celular')

        # compra sem cartão leva para o cadastro
        pg.click('.nav .mais'); pg.click('.folha [data-a="novaCompra"]')
        ok(pg.locator('text=Cadastre um cartão primeiro').count() == 1, 'compra sem cartão pede cadastro')

        # 1) cartão: fecha dia 3, vence dia 10, limite 10.000
        if pg.locator('#abasBancos').count(): pg.click('#abasBancos [data-v="cartoes"]')
        pg.click('text=+ Cartão')
        pg.fill('#f_nome', 'Nubank'); pg.fill('#f_banco', 'Nu'); pg.fill('#f_final', '1234')
        valor('#f_limite_txt', '1000000')
        pg.fill('#f_dia_fechamento', '3'); pg.fill('#f_dia_vencimento', '10')
        pg.click('.folha .cor >> nth=2')
        pg.screenshot(path=f'{OUT}/02-cartao-novo.png')
        salvar()
        pg.click('#abasBancos [data-v="cartoes"]'); ok('Nubank' in pg.locator('#listaCartoes').inner_text(), 'cartão cadastrado')

        # 2) compra parcelada 3x de 400 hoje
        pg.click('.nav .mais'); pg.click('.folha [data-a="novaCompra"]')
        valor('#f_valor_txt', '120000')
        ok(pg.input_value('#f_valor_txt') == '1.200,00', 'máscara no valor da compra')
        pg.fill('#f_descricao', 'TV')
        pg.click('[data-a="parc"][data-d="1"]'); pg.click('[data-a="parc"][data-d="1"]')
        esperado = calc(f"(() => {{ const c = MFStore.db.cartoes[0]; return MFEngine.mesBR(MFEngine.faturaDaData(c, '{hoje}')); }})()")
        prev = pg.locator('#prev').inner_text()
        ok(f'Cai na fatura de {esperado}' in prev and '3× de 400,00' in prev, f'prévia: fatura {esperado}, 3× de 400,00 ({prev})')
        ok('Disponível depois: 8.800,00' in prev, 'prévia mostra o disponível depois da compra')
        pg.screenshot(path=f'{OUT}/03-compra.png')
        salvar()
        # 3) compra à vista
        pg.click('.nav .mais'); pg.click('.folha [data-a="novaCompra"]')
        ok(pg.locator('#chipsCartao .chip.on').inner_text().startswith('Nubank'), 'lembra o último cartão usado')
        valor('#f_valor_txt', '15050'); pg.fill('#f_descricao', 'Farmácia')
        salvar()

        # 4) maquininha paga na fatura do cartão: 2x de 500
        pg.click('.nav [data-t="dividas"]'); pg.click('text=+ Empréstimo')
        pg.click('.folha .chip[data-v="maquininha"]')
        pg.click('.folha [data-f="cartao_id"][data-v]:not([data-v=""])')
        ok(pg.locator('.folha [data-f="em_folha"]').count() == 0, 'empréstimo no cartão não tem "em folha"')
        pg.fill('#f_credor', 'Maquininha'); pg.fill('#f_parcelas', '2'); valor('#f_parcela_txt', '50000')
        pg.fill('#f_primeira', hoje); pg.dispatch_event('#f_primeira', 'change'); pg.wait_for_timeout(100)
        ok('Parcelas na fatura do Nubank' in pg.locator('#prev').inner_text(), 'prévia: parcelas na fatura do cartão')
        salvar()

        # 5) cartão: fatura aberta, limite e futuras
        pg.click('.nav [data-t="cartoes"]')
        l = calc("(() => { const c = MFStore.db.cartoes[0]; return MFEngine.limiteCartao(MFStore.db, c.id, MFEngine.hojeISO()); })()")
        ok(abs(l['usado'] - 2350.5) < 0.01, f"limite usado = 1.200 + 150,50 + 1.000 ({l['usado']})")
        txt = pg.locator('#listaCartoes').inner_text()
        ok(calc(f"MFEngine.brl({l['disponivel']})") in txt, 'disponível na lista de cartões')
        pg.screenshot(path=f'{OUT}/04-cartoes.png', full_page=True)
        pg.click('#listaCartoes .cc')
        itens = pg.locator('#itensFatura .n').all_inner_texts()
        ok('TV' in itens and 'Farmácia' in itens and 'Maquininha' in itens, f'fatura aberta com compra, parcela e empréstimo {itens}')
        ok('1/3' in pg.locator('#itensFatura').inner_text(), 'parcela 1/3 na fatura')
        tot = calc(f"(() => {{ const c = MFStore.db.cartoes[0]; return MFEngine.brl(MFEngine.fatura(MFStore.db, c.id, MFEngine.faturaDaData(c, '{hoje}'), '{hoje}').total); }})()")
        ok(pg.locator('#totalFatura').inner_text() == tot == '1.050,50', f'total da fatura 400 + 150,50 + 500 = {tot}')
        pg.screenshot(path=f'{OUT}/05-fatura.png', full_page=True)
        pg.click('[data-a="fatMes"][data-d="1"]')
        ok('2/3' in pg.locator('#itensFatura').inner_text() and 'Farmácia' not in pg.locator('#itensFatura').inner_text(), 'próxima fatura: parcela 2/3, sem a compra à vista')
        pg.click('[data-a="fatMes"][data-d="1"]'); pg.click('[data-a="fatMes"][data-d="1"]')
        ok(pg.locator('#totalFatura').inner_text() == '0,00', 'quarta fatura vazia')
        pg.click('[data-a="fatAberta"]')

        # 6) marcar paga (simula fatura fechada) libera o limite
        pg.evaluate("(() => { const c = MFStore.db.cartoes[0]; MFStore.salvar('cartoes', Object.assign({}, c, { dia_fechamento: 1, dia_vencimento: 28 })); })()")
        pg.wait_for_timeout(200)
        st = calc(f"(() => {{ const c = MFStore.db.cartoes[0]; return MFEngine.fatura(MFStore.db, c.id, MFApp.st.fatMes || MFEngine.faturaDaData(c, '{hoje}'), '{hoje}').status; }})()")
        if pg.locator('#btnPagar').count():
            antes = calc("MFEngine.limiteCartao(MFStore.db, MFStore.db.cartoes[0].id, MFEngine.hojeISO()).usado")
            pg.click('#btnPagar'); pg.wait_for_timeout(200)
            ok(pg.locator('#statusFatura').inner_text() == 'paga', 'fatura marcada como paga')
            depois = calc("MFEngine.limiteCartao(MFStore.db, MFStore.db.cartoes[0].id, MFEngine.hojeISO()).usado")
            ok(depois < antes, 'pagar a fatura libera limite')
        else:
            ok(st == 'aberta', f'fatura aberta não tem botão de pagar ({st})')

        # 7) Mês mostra a fatura no comprometido
        pg.click('.nav [data-t="mes"]')
        ok('Fatura Nubank' in pg.locator('#listaComprometido').inner_text() or calc("MFEngine.visaoMes(MFStore.db, MFApp.st.mes).comprometido.faturas.length") == 0, 'fatura do mês aparece no comprometido')
        sobra = calc("MFEngine.brl(MFEngine.visaoMes(MFStore.db, MFApp.st.mes).sobra)")
        ok(pg.locator('#sobra').inner_text() == sobra, 'sobra do mês = motor (com faturas)')
        pg.screenshot(path=f'{OUT}/06-mes.png', full_page=True)

        # 8) editar compra e excluir
        pg.click('.nav [data-t="cartoes"]'); pg.click('#abasBancos [data-v="cartoes"]'); pg.click('#listaCartoes .cc'); pg.click('[data-a="fatAberta"]') if pg.locator('[data-a="fatAberta"]').count() else None
        pg.evaluate("MFApp.st.fatMes=''; MFApp.render()")
        n0 = pg.locator('#itensFatura .linha').count()
        pg.click('#itensFatura .linha:has-text("Farmácia")')
        pg.click('text=Excluir'); pg.click('text=Confirmar exclusão'); pg.wait_for_timeout(200)
        ok(pg.locator('#itensFatura .linha').count() == n0 - 1, 'compra excluída da fatura')

        # 9) modo local não mostra "Trazer do Minhas Milhas"
        pg.click('.nav [data-t="cartoes"]')
        ok(pg.locator('text=Trazer do Minhas Milhas').count() == 0, 'sem nuvem, sem botão do Milhas')
        # aviso de erro do Milhas aparece com o motivo (simulado)
        pg.evaluate("window.__cfg=MFStore.configurado; MFStore.configurado=()=>true; MFStore.meta.modo=''; MFStore.status='ok'; MFStore.meta.milhas={em:new Date().toISOString(), ok:false, codigo:'milhas', erro:'Minhas Milhas: Senha da integração inválida.'}; MFApp.render()")
        ok('Senha da integração inválida' in pg.locator('#avisoMilhas').inner_text(), 'erro do Milhas aparece com o motivo')
        pg.screenshot(path=f'{OUT}/08-aviso-milhas.png')
        pg.evaluate("MFStore.configurado=window.__cfg; MFStore.meta.modo='local'; MFStore.status='local'; MFStore.meta.milhas=null; MFApp.render()")

        # 10) Salário continua acessível pelo Mais
        pg.click('.nav [data-t="mais"]'); pg.click('main [data-a="irVida"]')
        ok(pg.locator('h1:has-text("Vida profissional")').count() == 1, 'Vida profissional pelo Mais')

        # 11) computador
        pg.set_viewport_size({'width': 1280, 'height': 860})
        pg.click('.nav [data-t="cartoes"]'); pg.click('#abasBancos [data-v="cartoes"]'); pg.click('#listaCartoes .cc')
        pg.screenshot(path=f'{OUT}/07-desktop-fatura.png', full_page=True)
        ok(pg.locator('.nav [data-t="vida"]').is_visible(), 'no computador, Vida profissional no menu lateral')
        b.close()
finally:
    srv.terminate()

erros = [e for e in erros if 'favicon' not in e and 'net::ERR' not in e]
ok(not erros, 'sem erros no console ' + ('' if not erros else str(erros[:5])))
print(f'\n{len(falhas)} falha(s)' if falhas else '\nTUDO OK')
sys.exit(1 if falhas else 0)
