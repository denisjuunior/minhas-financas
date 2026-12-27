# Teste no navegador (Playwright) — Leva 6: investimentos (seu e do avô), plano/previsão, extrato → aplicação, "dar de presente" e reajuste de recorrente.
import subprocess, time, sys, os, shutil, tempfile, json
from playwright.sync_api import sync_playwright
AQUI = os.path.dirname(os.path.abspath(__file__))
DOCS = os.path.join(tempfile.mkdtemp(), 'docs'); shutil.copytree(os.path.join(AQUI, '..', 'docs'), DOCS)
open(os.path.join(DOCS, 'config.js'), 'w').write("window.MF_CONFIG = { API_URL: '', CLIENT_ID: '', NOME: 'Denilson' };")
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(tempfile.gettempdir(), 'mf_shots6'); os.makedirs(OUT, exist_ok=True)
PORTA = '8780'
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
        pg.evaluate("(function(){ MFStore.salvar('pessoas', { id: 'av', nome: 'Avô Exemplo' }); MFStore.salvar('pessoas', { id: 'ir', nome: 'Irmã Exemplo' }); })()")
        pg.click('.nav [data-t="cartoes"]'); pg.click('#abasBancos [data-v="investimentos"]'); pg.wait_for_selector('#resumoInv')
        # CDB com dinheiro meu
        pg.click('[data-a="novoInvest"]'); pg.fill('#f_nome', 'CDB Exemplo 110% CDI'); pg.fill('#f_instituicao', 'Banco Exemplo'); pg.fill('[data-f="taxa_aa_txt"]', '14')
        pg.fill('#f_inv_valor', '6.000,00'); pg.click('#btnSalvar'); pg.wait_for_timeout(200)
        # aporte do avô e saldo atualizado
        pg.click('#listaInvest .conta-card'); pg.click('[data-a="invAcao"][data-v="aporte"]'); pg.fill('#f_inv_valor', '4.000,00'); pg.select_option('[data-f="inv_dono"]', 'av'); pg.click('[data-a="salvarInvMov"]')
        pg.click('[data-a="invAcao"][data-v="saldo"]'); pg.fill('#f_inv_valor', '10.100,00'); pg.click('[data-a="salvarInvMov"]'); pg.wait_for_timeout(200)
        txt = pg.locator('#resumoAplic').inner_text()
        ok('10.100,00' in txt and '100,00' in txt, 'aplicação: saldo 10.100, rendeu 100')
        ok('6.060,00' in pg.locator('.folha').inner_text() and '4.040,00' in pg.locator('.folha').inner_text(), 'parte de cada um: você 6.060, avô 4.040')
        pg.click('.folha [data-a="fechar"]'); pg.wait_for_timeout(200)
        r = pg.locator('#resumoInv').inner_text()
        ok('10.100,00' in r and '6.060,00' in r and '4.040,00' in r, 'resumo: investido, seu e de outras pessoas')
        ok('Avô Exemplo' in pg.locator('#invDonos').inner_text(), 'mostra o dinheiro do avô guardado por você')
        # plano
        pg.click('[data-a="editPlano"]'); pg.fill('#f_meta_txt', '50.000,00'); pg.click('#btnSalvar'); pg.wait_for_timeout(300)
        ok('Meta: 50.000,00' in pg.locator('#planoInv').inner_text() and pg.locator('#previsaoInv .pl-col').count() >= 2, 'plano com meta e previsão mês a mês até dez/2027')
        pg.screenshot(path=f'{OUT}/01-investimentos.png', full_page=True)
        # dar de presente (não cobrar)
        pg.evaluate("MFStore.salvar('pessoa_lanc', { id: 'l1', pessoa_id: 'ir', tipo: 'emprestei', valor: 40.9, data: MFEngine.hojeISO(), obs: 'Spotify' })")
        pg.click('.nav [data-t="dividas"]'); pg.click('#abasDividas [data-v="devem"]'); pg.click('#listaPessoas .linha:has-text("Irmã")')
        pg.click('#btnNaoCobrar'); pg.wait_for_selector('#formLanc')
        ok(pg.locator('#f_lanc_valor').input_value() == '40,90', 'não cobrar: já vem com o valor do mês')
        pg.click('[data-a="salvarLancPessoa"]'); pg.wait_for_timeout(200)
        d = pg.evaluate("MFEngine.devedores(MFStore.db, MFEngine.hojeISO()).filter(function(x){return x.pessoa.id==='ir'})[0]")
        ok(d['total'] == 0 and d['perdoado'] == 40.9, 'virou presente: saiu da dívida dela')
        ok(pg.evaluate("MFEngine.gastosPorCategoria(MFStore.db, MFEngine.mesDe(MFEngine.hojeISO()))['cat-presentes']") == 40.9, 'e entrou como seu gasto em Presentes')
        pg.click('.folha [data-a="fechar"]')
        # recorrente com reajuste
        pg.click('.nav [data-t="cartoes"]'); pg.click('#abasBancos [data-v="recorrentes"]')
        pg.click('[data-a="novaRecorrente"]'); pg.fill('#f_nome', 'Convênio'); pg.fill('#f_valor_txt', '500,00'); pg.fill('#f_dia', '5')
        prox = pg.evaluate("MFEngine.mesAdd(MFEngine.mesDe(MFEngine.hojeISO()), 6)")
        pg.fill('[data-f="rj_valor"]', '560,00'); pg.fill('[data-f="rj_mes"]', prox); pg.click('[data-a="addReajuste"]')
        ok('560,00' in pg.locator('#reajustesRec').inner_text(), 'reajuste listado')
        pg.click('#btnSalvar'); pg.wait_for_timeout(200)
        v = pg.evaluate(f"(function(){{ var r = MFStore.db.recorrentes[0], m = MFEngine.mesDe(MFEngine.hojeISO()); return [MFEngine.valorRec(r, m), MFEngine.valorRec(r, MFEngine.mesAdd('{prox}', -1)), MFEngine.valorRec(r, '{prox}')]; }})()")
        ok(v == [500, 500, 560], f'reajuste: antes 500, a partir do mês escolhido 560 ({v})')
        b.close()
finally:
    srv.terminate()
erros = [e for e in erros if 'favicon' not in e and 'net::ERR' not in e]
ok(not erros, 'sem erros no console ' + ('' if not erros else str(erros[:5])))
print(f'\n{len(falhas)} falha(s)' if falhas else '\nTUDO OK'); sys.exit(1 if falhas else 0)
