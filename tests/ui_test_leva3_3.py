# Teste no navegador (Playwright) — Leva 3.3: cartão bloqueado (aguardando desbloqueio) e validade, iguais no Minhas Milhas.
import subprocess, time, sys, os, shutil, tempfile, datetime
from playwright.sync_api import sync_playwright

AQUI = os.path.dirname(os.path.abspath(__file__))
DOCS = os.path.join(tempfile.mkdtemp(), 'docs'); shutil.copytree(os.path.join(AQUI, '..', 'docs'), DOCS)
open(os.path.join(DOCS, 'config.js'), 'w').write("window.MF_CONFIG = { API_URL: '', CLIENT_ID: '', NOME: 'Denilson' };")
FIX = os.path.join(AQUI, 'fixture_cadastro_teste.local.json')
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(tempfile.gettempdir(), 'mf_shots33'); os.makedirs(OUT, exist_ok=True)
PORTA = '8770'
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

        pg.click('.nav [data-t="cartoes"]'); pg.click('#abasBancos [data-v="cartoes"]'); pg.click('[data-a="novoCartao"]')
        pg.fill('#f_nome', 'XP Visa Infinite'); pg.fill('#f_banco', 'XP'); pg.fill('#f_final', '4321')
        valor('#f_limite_txt', '1000000'); pg.fill('#f_dia_fechamento', '3'); pg.fill('#f_dia_vencimento', '10')
        pg.click('#f__validade'); pg.keyboard.type('0831')
        ok(pg.input_value('#f__validade') == '08/31', 'validade põe a barra sozinha (%s)' % pg.input_value('#f__validade'))
        pg.click('.folha [data-a="tg"][data-f="bloqueado"]')
        ok(pg.input_value('#f_recebido_em') == hoje, 'ligar "bloqueado" mostra "Recebido em" com hoje')
        pg.screenshot(path=f'{OUT}/01-cartao-bloqueado.png', full_page=True)
        salvar()
        c = pg.evaluate("MFStore.db.cartoes.filter(function(c){return c.nome==='XP Visa Infinite'})[0]")
        ok(c and c['bloqueado'] is True and c['validade_mes'] == '2031-08' and c['recebido_em'] == hoje and c['status_em'], 'guardado: bloqueado, validade e marca de quando mudou (%s)' % (c and {k: c.get(k) for k in ('bloqueado', 'validade_mes', 'recebido_em', 'status_em')}))
        txt = pg.locator('#listaCartoes').inner_text()
        ok('bloqueado' in txt and 'val. 08/31' in txt and 'aguardando desbloqueio' in txt, 'lista mostra bloqueado e validade')
        pg.screenshot(path=f'{OUT}/02-bancos-bloqueado.png', full_page=True)
        # desbloquear e validade inválida
        pg.click('#listaCartoes .cc'); pg.wait_for_timeout(150)
        ok('bloqueado' in pg.locator('.titulo').inner_text(), 'tela do cartão mostra a etiqueta "bloqueado"')
        pg.click('[data-a="editCartao"]')
        ok(pg.input_value('#f__validade') == '08/31', 'ao editar, a validade volta como MM/AA')
        pg.click('.folha [data-a="tg"][data-f="bloqueado"]')
        pg.fill('#f__validade', '13/31'); pg.click('#btnSalvar'); pg.wait_for_timeout(200)
        ok(pg.locator('.folha').count() == 1 and pg.evaluate("MFStore.db.cartoes.filter(function(c){return c.nome==='XP Visa Infinite'})[0].bloqueado") is True, 'validade inválida não salva')
        pg.fill('#f__validade', ''); pg.click('#f__validade'); pg.keyboard.type('0932'); salvar()
        c = pg.evaluate("MFStore.db.cartoes.filter(function(c){return c.nome==='XP Visa Infinite'})[0]")
        ok(c['bloqueado'] is False and c['validade_mes'] == '2032-09' and c['recebido_em'] == '', 'desbloqueado e validade nova')
        # Leva 3.4: função — débito não pede limite nem dias e não aparece nas compras
        pg.click('.nav [data-t="cartoes"]'); pg.click('#abasBancos [data-v="cartoes"]'); pg.click('[data-a="novoCartao"]'); pg.fill('#f_nome', 'Débito Itaú')
        ok(pg.locator('.folha [data-a="set"][data-f="funcao"].on').inner_text() == 'Crédito', 'cartão novo começa como Crédito')
        pg.click('.folha [data-a="set"][data-f="funcao"][data-v="debito"]'); pg.wait_for_timeout(100)
        ok(pg.locator('#f_limite_txt').count() == 0 and pg.locator('#f_dia_fechamento').count() == 0, 'débito: sem limite e sem dias da fatura')
        salvar()
        d = pg.evaluate("MFStore.db.cartoes.filter(function(c){return c.nome==='Débito Itaú'})[0]")
        ok(d and d['funcao'] == 'debito' and d['status_em'], 'cartão de débito salvo (%s)' % (d and d.get('funcao')))
        ok('sem fatura' in pg.locator('#listaCartoes').inner_text(), 'lista: débito sem fatura')
        pg.click('[data-a="novaCompra"]'); pg.wait_for_timeout(150)
        ok('Débito Itaú' not in pg.locator('#chipsCartao').inner_text() and 'XP Visa Infinite' in pg.locator('#chipsCartao').inner_text(), 'compra no cartão não oferece o de débito')
        pg.screenshot(path=f'{OUT}/03-debito.png', full_page=True)
        b.close()
finally:
    srv.terminate()
erros = [e for e in erros if 'favicon' not in e and 'net::ERR' not in e]
ok(not erros, 'sem erros no console ' + ('' if not erros else str(erros[:5])))
print(f'\n{len(falhas)} falha(s)' if falhas else '\nTUDO OK'); sys.exit(1 if falhas else 0)
