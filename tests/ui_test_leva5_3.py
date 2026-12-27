# Teste no navegador (Playwright) — Leva 5.3: compras recorrentes (academia, convênio…) até cancelar.
import subprocess, time, sys, os, shutil, tempfile
from playwright.sync_api import sync_playwright
AQUI = os.path.dirname(os.path.abspath(__file__))
DOCS = os.path.join(tempfile.mkdtemp(), 'docs'); shutil.copytree(os.path.join(AQUI, '..', 'docs'), DOCS)
open(os.path.join(DOCS, 'config.js'), 'w').write("window.MF_CONFIG = { API_URL: '', CLIENT_ID: '', NOME: 'Denilson' };")
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(tempfile.gettempdir(), 'mf_shots53'); os.makedirs(OUT, exist_ok=True)
PORTA = '8779'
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
        pg.evaluate("(function(){ MFStore.salvar('cartoes', { id: 'cV', nome: 'Visa Exemplo', dia_fechamento: 20, dia_vencimento: 10 }); MFStore.salvar('contas', { id: 'cc', banco: 'Banco Exemplo', saldo: 0, tipo: 'corrente', moeda: 'BRL' }); })()")
        pg.click('.nav [data-t="cartoes"]'); pg.click('#abasBancos [data-v="recorrentes"]'); pg.wait_for_selector('#resumoRec')
        # academia no cartão
        pg.click('[data-a="novaRecorrente"]'); pg.fill('#f_nome', 'Academia'); pg.fill('#f_valor_txt', '129,90'); pg.fill('#f_dia', '10'); pg.fill('#f_loja', 'SMARTFIT')
        pg.select_option('.folha [data-f="categoria_id"]', 'cat-academia'); pg.click('#btnSalvar'); pg.wait_for_timeout(200)
        # convênio debitado na conta, vai para o IR
        pg.click('[data-a="novaRecorrente"]'); pg.fill('#f_nome', 'Convênio médico'); pg.fill('#f_valor_txt', '500,00'); pg.fill('#f_dia', '5')
        pg.click('#ondeRec [data-v="c:cc"]'); pg.fill('#f_loja', 'UNIMED'); pg.select_option('.folha [data-f="categoria_id"]', 'cat-saude')
        pg.select_option('.folha [data-f="ir_tipo"]', 'saude'); pg.click('#btnSalvar'); pg.wait_for_timeout(200)
        ok(pg.locator('#listaRecorrentes .rec-item').count() == 2, 'duas recorrentes na aba Recorrentes')
        ok('629,90' in pg.locator('#resumoRec').inner_text() and '7.558,80' in pg.locator('#resumoRec').inner_text(), 'resumo: 629,90 por mês e 7.558,80 por ano')
        rc = pg.evaluate("JSON.parse(JSON.stringify(MFStore.db.recorrentes))")
        conv = next(r for r in rc if r['nome'] == 'Convênio médico')
        ok(conv['conta_id'] == 'cc' and conv['ir_tipo'] == 'saude' and conv['cartao_id'] == '', 'convênio: débito na conta e marcado para o IR')
        pg.screenshot(path=f'{OUT}/01-recorrentes.png', full_page=True)
        # previstas no Mês (próximo mês)
        prox = pg.evaluate("MFEngine.mesAdd(MFEngine.mesDe(MFEngine.hojeISO()), 1)")
        vm = pg.evaluate(f"(function(v){{ return [v.comprometido.totalRecorrentes, v.comprometido.faturas.reduce(function(s,f){{return s+(f.previsto||0)}},0)]; }})(MFEngine.visaoMes(MFStore.db, MFEngine.mesAdd('{prox}', 1)))")
        ok(pg.evaluate(f"MFEngine.visaoMes(MFStore.db, '{prox}').comprometido.totalRecorrentes") == 500 and vm[1] > 0, 'próximo mês: convênio previsto à parte; a do cartão entra prevista na fatura (Leva 8.3.1) %s' % vm)
        # lançar a academia neste mês com um toque
        pg.click('#listaRecorrentes [data-a="lancarRecorrente"]'); pg.wait_for_timeout(200)
        k = pg.evaluate("JSON.parse(JSON.stringify(MFStore.db.compras.filter(function(k){return k.recorrente_id})))")
        ok(len(k) == 1 and k[0]['valor'] == 129.9 and k[0]['categoria_id'] == 'cat-academia' and k[0]['cartao_id'] == 'cV', 'academia lançada no cartão com a categoria')
        ok(' veio' in pg.locator('#listaRecorrentes').inner_text(), 'mostra que este mês já veio')
        # cancelar
        pg.click('#listaRecorrentes .rec-item:has-text("Academia") .rec-corpo'); pg.click('[data-a="cancelarRecorrente"]'); pg.click('#btnSalvar'); pg.wait_for_timeout(200)
        ok(pg.evaluate(f"MFEngine.visaoMes(MFStore.db, '{prox}').comprometido.totalRecorrentes") == 500, 'cancelada hoje: some da previsão do próximo mês')
        pg.click('.nav [data-t="mes"]'); pg.click('[data-a="irMes"][data-m="' + prox + '"]'); pg.wait_for_timeout(300)
        ok('Recorrentes previstas' in pg.locator('main').inner_text(), 'Mês mostra "Recorrentes previstas"')
        b.close()
finally:
    srv.terminate()
erros = [e for e in erros if 'favicon' not in e and 'net::ERR' not in e]
ok(not erros, 'sem erros no console ' + ('' if not erros else str(erros[:5])))
print(f'\n{len(falhas)} falha(s)' if falhas else '\nTUDO OK'); sys.exit(1 if falhas else 0)
