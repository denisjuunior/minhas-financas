# Teste no navegador (Playwright) — Leva 3: cadastro funcional, holerite real, carreira, bases, tabela salarial, backup e favicon.
# Usa um cadastro de exemplo igual ao holerite de nov/2026 (tests/fixture_cadastro_teste.local.json, fora do GitHub).
import subprocess, time, sys, os, shutil, tempfile, json
from playwright.sync_api import sync_playwright

AQUI = os.path.dirname(os.path.abspath(__file__))
ORIG = os.path.join(AQUI, '..', 'docs')
DOCS = os.path.join(tempfile.mkdtemp(), 'docs')
shutil.copytree(ORIG, DOCS)
open(os.path.join(DOCS, 'config.js'), 'w').write("window.MF_CONFIG = { API_URL: '', CLIENT_ID: '', NOME: 'Denilson' };")
FIX = os.path.join(AQUI, 'fixture_cadastro_teste.local.json')
if not os.path.exists(FIX): print('Sem o arquivo de cadastro de teste — pulando.'); sys.exit(0)
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(tempfile.gettempdir(), 'mf_shots3')
os.makedirs(OUT, exist_ok=True)
PORTA = '8768'
srv = subprocess.Popen([sys.executable, '-m', 'http.server', PORTA, '-d', DOCS], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
erros, falhas = [], []
def ok(cond, msg):
    if not cond: falhas.append(msg); print('FALHOU:', msg)
    else: print('ok -', msg)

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
        pg.click('text=Experimentar só neste aparelho'); pg.wait_for_selector('#sobra')
        def salvar(): pg.click('#btnSalvar'); pg.wait_for_timeout(250)
        def aba(v): pg.click(f'[data-a="aba"][data-v="{v}"]')
        def ir_salario(): pg.click('.nav [data-t="mais"]'); pg.click('main [data-a="irVida"]'); aba('holerite')

        # favicon com cantos transparentes (sem "pontinhos brancos" na aba)
        fav = pg.evaluate("document.querySelector('link[rel=icon][sizes=\"32x32\"]').href")
        ok(fav.endswith('favicon-32.png'), 'favicon próprio de 32 px')
        ok(pg.evaluate("""new Promise(r => { const i = new Image(); i.onload = () => { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'); x.drawImage(i, 0, 0); r(x.getImageData(0, 0, 1, 1).data[3]); }; i.src = 'icons/favicon-32.png'; })""") == 0, 'canto do favicon transparente')

        # tabela salarial Nível Médio já vem cadastrada
        pg.click('.nav [data-t="mais"]'); pg.click('text=Tabelas fiscais')
        ok('Nível Médio' in pg.locator('[data-tipo="salarial"]').inner_text() and '4.298,10' not in pg.locator('[data-tipo="salarial"]').inner_text(), 'tabela salarial Nível Médio listada')
        pg.click('[data-tipo="salarial"] .linha')
        ok(pg.input_value('[data-ref="R-07"]') == '4.298,10', 'editor da tabela: R-07 = 4.298,10')
        pg.screenshot(path=f'{OUT}/01-tabela-salarial.png', full_page=True)
        pg.click('.folha [data-a="fechar"]')

        # importar o cadastro (arquivo)
        pg.click('.nav [data-t="mais"]')
        pg.set_input_files('#importar', FIX); pg.wait_for_timeout(600)
        ok(pg.locator('.toast').inner_text().endswith('registros importados'), 'cadastro importado pelo arquivo')

        # holerite de nov/2026 igual ao da Prefeitura
        ir_salario()
        while pg.locator('#mesAtual').inner_text() != 'novembro/2026':
            pg.click('[data-a="mes"][data-d="-1"]' if pg.evaluate("MFApp.st.mes > '2026-11'") else '[data-a="mes"][data-d="1"]')
        ok(pg.locator('#bruto').inner_text() == '9.886,69', 'bruto 9.886,69')
        ok(pg.locator('#liquido').inner_text() == '6.664,30', 'líquido 6.664,30 (igual ao holerite)')
        desc = pg.locator('#descontos').inner_text()
        ok('-661,90' in desc and '-1.472,73' in desc, 'RioPretoPrev 661,90 e IRRF 1.472,73')
        ok(desc.count('consignado') == 6, '6 consignados com parcela n/total')
        ok('RioPretoPrev' in desc, 'previdência é a RioPretoPrev')
        aba('cadastro')
        ficha = pg.locator('#ficha').inner_text()
        ok('Agente Administrativo' in ficha and 'R-07' in ficha and '2 quinquênios (10%)' in ficha, 'ficha: cargo, R-07, 2 quinquênios')
        aba('holerite')
        ok('2 × 5% = 10%' in pg.locator('#proventos').inner_text(), 'quinquênio automático 2 × 5%')
        aba('carreira')
        car = pg.locator('#carreira').inner_text()
        ok('15/07/2028' in car and 'R-08' in car and '15/07/2029' in car and '3º quinquênio' in car, 'carreira: R-08 em 15/07/2028, 3º quinquênio em 15/07/2029')
        pg.screenshot(path=f'{OUT}/02-salario-holerite.png', full_page=True)

        # bases: incluir a FG na base da hora extra muda o valor-hora
        aba('cadastro'); hora0 = pg.locator('#ficha .etq.azul').inner_text()
        aba('rubricas'); pg.click('#rubricasProventos .linha:has-text("FG 103.7")')
        ok(pg.locator('.folha [data-b="ir"]').get_attribute('aria-pressed') == 'true' and pg.locator('.folha [data-b="prev"]').get_attribute('aria-pressed') == 'false', 'FG: entra no IR, não na previdência')
        pg.click('.folha [data-a="base"][data-b="hora_extra"]')
        ok(pg.locator('.folha .enviar').count() == 1, 'botão de anexar portaria')
        pg.set_input_files('#upPortaria', {'name': 'portaria.pdf', 'mimeType': 'application/pdf', 'buffer': b'%PDF-1.4'})
        pg.wait_for_timeout(300)
        ok('nuvem' in pg.locator('.toast').inner_text(), 'sem nuvem: avisa que anexo precisa do Drive')
        pg.screenshot(path=f'{OUT}/03-rubrica-bases.png', full_page=True)
        salvar()
        aba('cadastro')
        ok(pg.locator('#ficha .etq.azul').inner_text() != hora0, 'valor-hora muda com a base escolhida')
        aba('rubricas')

        # hora extra no mês
        pg.click('text=+ Provento')
        pg.fill('#f_nome', 'Hora extra 50%')
        pg.click('.folha [data-a="set"][data-f="forma"][data-v="hora_extra"]')
        pg.fill('#f_quantidade', '10')
        pg.fill('#f_fim', '2026-11-30'); pg.dispatch_event('#f_fim', 'change')
        pg.fill('#f_inicio', '2026-11-01'); pg.dispatch_event('#f_inicio', 'change')
        salvar()
        he = pg.evaluate("(() => { const h = MFEngine.holerite(MFStore.db, '2026-11'); const p = h.proventos.find(x => x.nome === 'Hora extra 50%'); return [p.valor, h.valorHora]; })()")
        ok(he[0] > 0 and abs(he[0] - round(10 * he[1] * 1.5, 2)) < 0.11, f'hora extra calculada ({he})')

        # encerrar a função gratificada (no holerite de nov/2026)
        aba('holerite')
        pg.click('#proventos .linha:has-text("FG 103.7")')
        pg.click('text=Encerrar neste mês'); salvar()
        pg.click('[data-a="mes"][data-d="1"]')
        ok('FG 103.7' not in pg.locator('#proventos').inner_text(), 'FG encerrada não aparece no mês seguinte')

        # cadastro funcional: mudar referência e ver a carreira
        aba('cadastro'); pg.click('#ficha')
        ok(pg.input_value('#f_admissao') == '2014-07-15' and pg.input_value('#f_referencia') == 'R-07', 'ficha funcional preenchida')
        pg.screenshot(path=f'{OUT}/04-funcional.png', full_page=True)
        pg.select_option('#f_referencia', 'R-08'); salvar()
        ok('R-08' in pg.locator('#ficha').inner_text(), 'referência atualizada para R-08')

        ok('Auxílio-alimentação' in pg.locator('#beneficios').inner_text(), 'benefício fica no cadastro da vida profissional')
        # Mês não mistura: só o líquido
        pg.click('.nav [data-t="mes"]')
        ok('Salário líquido' in pg.locator('#listaEntra').inner_text() and 'Auxílio' not in pg.locator('#listaEntra').inner_text(), 'Mês só com o crédito do líquido')
        ok('Bradesco' not in pg.locator('#listaComprometido').inner_text(), 'consignados não aparecem no Mês')
        pg.screenshot(path=f'{OUT}/05-mes.png', full_page=True)

        # reajuste só da FG e só do auxílio-alimentação (aba Reajustes)
        pg.click('.nav [data-t="mais"]'); pg.click('main [data-a="irVida"]'); aba('reajustes')
        pg.click('text=+ Reajuste'); pg.fill('#f_pct_txt', '6')
        pg.click('.folha [data-f="alvo"][data-v="aux_alimentacao"]')
        # digitar a data devagar, como no celular: o campo não pode perder o foco no meio do ano
        pg.fill('#f_data', ''); pg.focus('#f_data')
        for parte in ['01', '01', '2', '0', '2', '7']: pg.keyboard.type(parte, delay=60)
        ok(pg.evaluate("document.activeElement && document.activeElement.id") == 'f_data', 'digitando a data, o campo continua com o foco')
        ok(pg.input_value('#f_data') == '2027-01-01', f"data digitada inteira ({pg.input_value('#f_data')})")
        pg.wait_for_timeout(100)
        ok('941,00 → 997,46' in pg.locator('#prev').inner_text(), 'prévia: auxílio-alimentação 941,00 → 997,46')
        salvar()
        ok('auxílio-alimentação' in pg.locator('#aumentos').inner_text(), 'reajuste listado com o alvo')

        # backup baixa um arquivo
        pg.click('.nav [data-t="mais"]')
        with pg.expect_download() as dl: pg.click('text=Baixar backup')
        caminho = dl.value.path(); dados = json.load(open(caminho))
        ok(len(dados['dados']['rubricas']) >= 5 and dados['dados']['config'], 'backup em JSON com os dados')
        pg.set_viewport_size({'width': 1280, 'height': 860})
        pg.click('.nav [data-t="vida"]'); aba('holerite')
        pg.screenshot(path=f'{OUT}/06-desktop-salario.png', full_page=True)
        b.close()
finally:
    srv.terminate()

erros = [e for e in erros if 'favicon' not in e and 'net::ERR' not in e]
ok(not erros, 'sem erros no console ' + ('' if not erros else str(erros[:5])))
print(f'\n{len(falhas)} falha(s)' if falhas else '\nTUDO OK')
sys.exit(1 if falhas else 0)
