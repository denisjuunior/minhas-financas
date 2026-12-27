# Teste no navegador (Playwright) — Leva 6.1: contas a pagar (boleto recorrente, amigo, fatura), quitar no cartão com juros, tarefa e lembrete.
import subprocess, time, sys, os, shutil, tempfile
from playwright.sync_api import sync_playwright
AQUI = os.path.dirname(os.path.abspath(__file__))
DOCS = os.path.join(tempfile.mkdtemp(), 'docs'); shutil.copytree(os.path.join(AQUI, '..', 'docs'), DOCS)
open(os.path.join(DOCS, 'config.js'), 'w').write("window.MF_CONFIG = { API_URL: '', CLIENT_ID: '', NOME: 'Denilson' };")
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(tempfile.gettempdir(), 'mf_shots61'); os.makedirs(OUT, exist_ok=True)
PORTA = '8781'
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
          S.salvar('pessoas', { id: 'jo', nome: 'João Exemplo' }); S.salvar('cartoes', { id: 'cV', nome: 'Visa Exemplo', dia_fechamento: 1, dia_vencimento: 20 });
          S.salvar('contas', { id: 'cc', banco: 'Banco Exemplo', saldo: 0, tipo: 'corrente', moeda: 'BRL' }); })()""")
        # recorrente da Claro por boleto
        pg.click('.nav [data-t="cartoes"]'); pg.click('#abasBancos [data-v="recorrentes"]')
        pg.click('[data-a="novaRecorrente"]'); pg.fill('#f_nome', 'Claro'); pg.fill('#f_valor_txt', '120,00')
        dia = pg.evaluate("String(Math.min(28, +MFEngine.hojeISO().slice(8, 10) + 2))"); pg.fill('#f_dia', dia)
        pg.click('#ondeRec [data-v="b:"]'); pg.click('#btnSalvar'); pg.wait_for_timeout(200)
        ok(pg.evaluate("MFStore.db.recorrentes[0].cobranca") == 'boleto', 'recorrente da Claro marcada como boleto')
        # dívida com amigo + tarefa no Google (simulada)
        pg.evaluate("(function(){ MFStore.tarefaGoogle = function (d) { window.__tarefa = d; return Promise.resolve({ id: 'tk1' }); }; })()")
        pg.click('.nav [data-t="dividas"]'); pg.click('#abasDividas [data-v="pagar"]'); pg.wait_for_selector('#resumoPagar')
        pg.click('[data-a="novaContaPagar"]'); pg.fill('#f_descricao', 'Devolver ao João'); pg.fill('#f_valor_txt', '200,00')
        pg.select_option('.folha [data-f="pessoa_id"]', 'jo'); pg.check('.folha [data-f="criar_tarefa"]'); pg.click('#btnSalvar'); pg.wait_for_timeout(400)
        ok(pg.evaluate("window.__tarefa && window.__tarefa.titulo") == 'Pagar Devolver ao João · R$ 200,00', 'criou tarefa no Google com título e valor')
        ok(pg.evaluate("MFStore.db.contas_pagar.filter(function(c){return c.tarefa_id==='tk1'}).length") == 1, 'guardou a tarefa na conta')
        txt = pg.locator('main').inner_text()
        ok('Devolver ao João' in txt and 'Claro' in txt and 'Devo a João' in txt and 'Boleto recorrente' in txt, 'lista: amigo e boleto da Claro por data')
        pg.screenshot(path=f'{OUT}/01-a-pagar.png', full_page=True)
        # quitar a Claro no cartão com juros
        pg.click('.pg-item:has-text("Claro") [data-a="quitarConta"]'); pg.click('.folha [data-f="forma"][data-v="cartao"]')
        pg.click('.folha [data-f="cartao_id"][data-v="cV"]'); pg.fill('#f_pago_txt', '126,00'); pg.wait_for_timeout(150)
        ok('6,00' in pg.locator('#avisoJuros').inner_text(), 'mostra os juros de 6,00 antes de quitar')
        pg.screenshot(path=f'{OUT}/02-quitar.png', full_page=True)
        pg.click('#btnSalvar'); pg.wait_for_timeout(300)
        k = pg.evaluate("JSON.parse(JSON.stringify(MFStore.db.compras.filter(function(k){return k.conta_pagar_id})))")
        ok(len(k) == 2 and sorted(x['valor'] for x in k) == [6, 120], 'lançou a conta no cartão e os juros à parte')
        ok('Claro' not in pg.locator('#pg-semana').inner_text() if pg.locator('#pg-semana').count() else True, 'Claro saiu da lista de a pagar')
        ok('6,00' in pg.locator('#resumoPagar').inner_text(), 'resumo mostra os juros pagos no cartão no ano')
        # lembrete (simulado)
        pg.evaluate("(function(){ MFStore.lembreteAgora = function () { return Promise.resolve({ enviado: true, para: 'eu@exemplo.com' }); }; })()")
        pg.click('[data-a="lembreteAgora"]'); pg.wait_for_timeout(200)
        ok('eu@exemplo.com' in pg.locator('body').inner_text(), 'testar e-mail de lembrete')
        pg.click('#chipLembrete'); pg.wait_for_timeout(150)
        ok(pg.evaluate("MFEngine.configObj ? true : true") and pg.evaluate("MFStore.db.config.filter(function(c){return c.id==='lembrete_email'})[0].valor") == 'nao', 'desligar lembrete')
        b.close()
finally:
    srv.terminate()
erros = [e for e in erros if 'favicon' not in e and 'net::ERR' not in e]
ok(not erros, 'sem erros no console ' + ('' if not erros else str(erros[:5])))
print(f'\n{len(falhas)} falha(s)' if falhas else '\nTUDO OK'); sys.exit(1 if falhas else 0)
