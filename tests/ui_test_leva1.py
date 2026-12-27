# Teste de ponta a ponta no navegador (Playwright), modo "só neste aparelho" — Leva 1.
# Uso: python tests/ui_test_leva1.py [pasta_das_capturas]
import subprocess, time, sys, os, shutil, tempfile, datetime
from playwright.sync_api import sync_playwright

ORIG = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'docs')
DOCS = os.path.join(tempfile.mkdtemp(), 'docs')
shutil.copytree(ORIG, DOCS)
open(os.path.join(DOCS, 'config.js'), 'w').write("window.MF_CONFIG = { API_URL: '', CLIENT_ID: '', NOME: 'Denilson' };")
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(tempfile.gettempdir(), 'mf_shots')
os.makedirs(OUT, exist_ok=True)
PORTA = '8766'
srv = subprocess.Popen([sys.executable, '-m', 'http.server', PORTA, '-d', DOCS], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
erros, falhas = [], []
def ok(cond, msg):
    if not cond: falhas.append(msg); print('FALHOU:', msg)
    else: print('ok -', msg)

hoje = datetime.date.today()
mes = hoje.strftime('%Y-%m')
def mes_menos(n):
    a, m = hoje.year, hoje.month - n
    while m <= 0: m += 12; a -= 1
    return f'{a}-{m:02d}-05'

def chrome():
    for c in ['/usr/bin/google-chrome', '/usr/bin/chromium', None]:
        if c is None or os.path.exists(c): return c

try:
    with sync_playwright() as p:
        exe = chrome()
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
        ok(pg.locator('#sobra').inner_text() == '0,00', 'mês vazio: sobra 0,00')

        def salvar(): pg.click('#btnSalvar'); pg.wait_for_timeout(250)
        def ir_vida(aba):   # Leva 3.1: tudo do salário fica em Mais › Vida profissional, em abas
            pg.click('.nav [data-a="ir"][data-t="mais"]'); pg.click('main [data-a="irVida"]'); pg.click(f'[data-a="aba"][data-v="{aba}"]')
        def ir_salario(): ir_vida('holerite')
        def valor(sel, digitos):
            pg.click(sel); pg.keyboard.type(digitos)

        # 1) Vencimento 8.000,00 (nome sugerido, base dos %)
        pg.click('main [data-a="irVida"]'); pg.click('[data-a="aba"][data-v="rubricas"]'); pg.click('text=+ Provento')
        ok(pg.input_value('#f_nome') == 'Vencimento', 'primeiro provento já vem como "Vencimento"')
        valor('#f_valor_txt', '800000')
        ok(pg.input_value('#f_valor_txt') == '8.000,00', 'máscara de valor: 800000 → 8.000,00')
        salvar()
        # 2) Adicional por tempo 10%
        pg.click('text=+ Provento')
        pg.fill('#f_nome', 'Adicional por tempo')
        pg.click('.folha [data-a="set"][data-f="forma"][data-v="pct"]')
        pg.fill('#f_valor_pct', '10')
        salvar()
        # 3) Auxílio-alimentação 600, sem previdência, sem IR, não reajusta
        pg.click('text=+ Provento')
        pg.fill('#f_nome', 'Auxílio-alimentação')
        valor('#f_valor_txt', '60000')
        pg.click('.folha [data-a="tg"][data-f="reajusta"]')
        for base in ['prev', 'ir', 'margem']: pg.click(f'.folha [data-a="base"][data-b="{base}"]')   # Leva 3: bases por rubrica
        salvar()
        # 4) Sindicato 1% do bruto
        pg.click('text=+ Desconto')
        pg.fill('#f_nome', 'Sindicato')
        pg.click('.folha [data-a="set"][data-f="forma"][data-v="pct"]')
        pg.fill('#f_valor_pct', '1')
        salvar()

        calc = lambda js: pg.evaluate(js)
        pg.click('[data-a="aba"][data-v="holerite"]')
        h = calc(f"(() => {{ const h = MFEngine.holerite(MFStore.db, '{mes}'); return {{ bruto: h.bruto, prev: h.prev.valor, ir: h.ir.valor, liq: h.liquido }}; }})()")
        ok(h['bruto'] == 9400 and h['prev'] == 1232, f'motor: bruto 9.400 e RPPS 14% = 1.232 ({h})')
        ok(pg.locator('#bruto').inner_text() == '9.400,00', 'tela: bruto 9.400,00')
        ok(pg.locator('#liquido').inner_text() == calc(f"MFEngine.brl({h['liq']})"), 'tela: líquido igual ao motor')
        ok('RioPretoPrev (RPPS)' in pg.locator('#descontos').inner_text() and '-1.232,00' in pg.locator('#descontos').inner_text(), 'desconto RPPS na lista')
        ok('IRPF' in pg.locator('#descontos').inner_text(), 'IRPF calculado na lista')
        nomes = pg.locator('#proventos .n').all_inner_texts()
        ok(nomes == sorted(nomes, key=lambda x: x.lower().replace('á', 'a').replace('í', 'i')), f'proventos em ordem alfabética {nomes}')
        pg.screenshot(path=f'{OUT}/02-salario.png', full_page=True)

        # 5) Aumento de 5% a partir deste mês
        pg.click('[data-a="aba"][data-v="reajustes"]'); pg.click('text=+ Reajuste')
        pg.fill('#f_pct_txt', '5')
        pg.click('.folha [data-f="alvo"][data-v="todas"]')
        pg.fill('#f_data', f'{mes}-01'); pg.dispatch_event('#f_data', 'change')
        pg.wait_for_timeout(150)
        ok('9.400,00 → 9.840,00' in pg.locator('#prev').inner_text(), 'prévia do aumento: bruto 9.400,00 → 9.840,00')
        pg.screenshot(path=f'{OUT}/03-aumento.png')
        salvar()
        ok(pg.locator('#aumentos .n').inner_text() == '+5%' and 'todas as rubricas' in pg.locator('#aumentos').inner_text(), 'reajuste listado com onde se aplica')
        pg.click('[data-a="aba"][data-v="holerite"]')
        ok(pg.locator('#bruto').inner_text() == '9.840,00', 'depois do reajuste: bruto 9.840,00 (auxílio não reajusta)')

        # 6) Consignado em folha: 48x de 600, 1ª parcela há 11 meses → 12/48
        pg.click('.nav [data-a="ir"][data-t="dividas"]')
        pg.click('text=+ Empréstimo')
        pg.fill('#f_credor', 'Banco X')
        valor('#f_valor_txt', '2000000')
        pg.fill('#f_parcelas', '48')
        valor('#f_parcela_txt', '60000')
        pg.fill('#f_primeira', mes_menos(11)); pg.dispatch_event('#f_primeira', 'change')
        pg.wait_for_timeout(150)
        prev = pg.locator('#prev').inner_text()
        ok('Taxa calculada' in prev and '% a.m.' in prev, f'taxa implícita calculada sozinha ({prev})')
        ok('12/48 pagas' in prev, 'consignado: 12/48 pagas')
        pg.screenshot(path=f'{OUT}/04-emprestimo.png')
        salvar()
        # 7) Maquininha fora da folha: 3x de 800 a partir deste mês
        pg.click('text=+ Empréstimo')
        pg.click('.folha .chip[data-v="maquininha"]')
        ok(pg.locator('.folha [data-f="em_folha"]').get_attribute('aria-pressed') == 'false', 'maquininha não é em folha')
        pg.fill('#f_credor', 'Maquininha Stone')
        pg.fill('#f_parcelas', '3')
        valor('#f_parcela_txt', '80000')
        pg.fill('#f_primeira', f'{mes}-15'); pg.dispatch_event('#f_primeira', 'change')
        salvar()
        txt = pg.locator('#listaDividas').inner_text()
        ok('Banco X' in txt and 'Maquininha Stone' in txt, 'dívidas listadas')
        nomes = pg.locator('#listaDividas .n').all_inner_texts()
        ok(nomes[0] == 'Maquininha Stone', 'ordem cronológica de quitação (maquininha acaba antes)')
        pg.screenshot(path=f'{OUT}/05-dividas.png', full_page=True)

        # 8) Honorários: 6.000, sua parte 50%
        pg.click('.nav .mais')
        pg.click('.folha [data-a="novaReceita"]')
        pg.fill('#f_descricao', 'Honorários inventário')
        valor('#f_valor_txt', '600000')
        pg.fill('#f_parte_txt', '50')
        pg.wait_for_timeout(100)
        ok('3.000,00' in pg.locator('#prev').inner_text(), 'prévia: sua parte 3.000,00')
        salvar()

        # 9) Mês: entra, comprometido e sobra batem com o motor
        pg.click('.nav [data-a="ir"][data-t="mes"]')
        v = calc(f"(() => {{ const v = MFEngine.visaoMes(MFStore.db, '{mes}'); return {{ sobra: MFEngine.brl(v.sobra), entra: MFEngine.brl(v.entra), comp: MFEngine.brl(v.comprometido.total) }}; }})()")
        ok(pg.locator('#sobra').inner_text() == v['sobra'], f"sobra = motor ({v['sobra']})")
        ok(pg.locator('#entra').inner_text() == v['entra'], 'entra = motor')
        ok(pg.locator('#comprometido').inner_text() == v['comp'] == '800,00', 'comprometido = só a maquininha (consignado já sai do líquido)')
        lc = pg.locator('#listaComprometido').inner_text()
        ok('1/3' in lc and 'Banco X' not in lc, 'Mês não mistura consignado; parcela da maquininha 1/3')
        ok('Salário líquido' in pg.locator('#listaEntra').inner_text(), 'Mês mostra só o crédito do líquido')
        ok(pg.locator('#projecao .hz-col').count() == 12, 'projeção de 12 meses')
        ok('Maquininha Stone termina em' in pg.locator('#projecao').inner_text(), 'projeção mostra quando a maquininha acaba')
        pg.screenshot(path=f'{OUT}/06-mes.png', full_page=True)
        # navegação de mês
        pg.click('[data-a="mes"][data-d="1"]')
        ok('Honorários' not in pg.locator('#listaEntra').inner_text(), 'próximo mês: honorário não se repete')
        pg.click('[data-a="mesHoje"]')

        # 10) Ajustes: INSS e dependente
        ir_vida('cadastro'); pg.click('#ficha')
        pg.fill('#f_dependentes', '1'); pg.click('.folha [data-f="regime"][data-v="inss"]'); salvar()
        ok('1 dependente' in pg.locator('#dadosFuncionais').inner_text(), 'dependente no cadastro')
        pg.click('[data-a="aba"][data-v="holerite"]')
        ok('INSS' in pg.locator('#descontos').inner_text() and '-988,09' in pg.locator('#descontos').inner_text(), 'regime INSS: desconto no teto 988,09')
        pg.click('[data-a="aba"][data-v="cadastro"]'); pg.click('#ficha'); pg.click('.folha [data-f="regime"][data-v="rpps"]'); salvar()

        # 11) Tabelas fiscais: nova vigência do redutor
        pg.click('.nav [data-a="ir"][data-t="mais"]'); pg.click('text=Tabelas fiscais')
        pg.wait_for_selector('text=IRPF · redutor')
        pg.screenshot(path=f'{OUT}/07-tabelas.png', full_page=True)
        pg.click('[data-a="novaTabela"][data-t="irpf_redutor"]')
        pg.fill('#f_vigencia', '2030-01-01'); pg.dispatch_event('#f_vigencia', 'change')
        pg.fill('#f_obs', 'Teste')
        pg.screenshot(path=f'{OUT}/08-tabela-editar.png', full_page=True)
        salvar()
        ok(pg.locator('[data-tipo="irpf_redutor"] .linha').count() == 2, 'nova vigência do redutor cadastrada')
        ok(calc("MFEngine.tabelaVigente(MFStore.db.tabelas_fiscais, 'irpf_redutor', '2030-02').vigencia") == '2030-01-01', 'motor usa a vigência nova a partir de 2030')
        ok(calc("MFEngine.tabelaVigente(MFStore.db.tabelas_fiscais, 'irpf', '2026-12').dados.faixas.length") == 5, 'tabela IRPF intacta')

        # 12) Avisos: erro de sincronização com motivo e servidor desatualizado
        pg.evaluate("MFStore.status='erro'; MFStore.erro='Data inválida em data (aumentos).'; MFStore.servidorAtras=true; MFStore.meta.versaoApi='0.9.0'; MFApp.render()")
        ok('Data inválida em data' in pg.locator('#avisoErro').inner_text(), 'erro de sincronização aparece com o motivo')
        ok('Atualize o servidor' in pg.locator('#avisoServidor').inner_text(), 'aviso "Atualize o servidor"')
        pg.screenshot(path=f'{OUT}/09-avisos.png')
        pg.evaluate("MFStore.status='local'; MFStore.erro=''; MFStore.servidorAtras=false; MFStore.meta.versaoApi=''; MFApp.render()")

        # 13) Excluir rubrica (confirmação em dois toques)
        ir_salario()
        pg.click('#descontos .linha:has-text("Sindicato")')
        pg.click('text=Excluir'); pg.click('text=Confirmar exclusão'); pg.wait_for_timeout(200)
        ok('Sindicato' not in pg.locator('#descontos').inner_text(), 'rubrica excluída')

        # 14) Dados persistem ao recarregar
        pg.reload(); pg.wait_for_selector('#sobra')
        ok(pg.locator('#sobra').inner_text() != '0,00', 'dados continuam depois de recarregar (IndexedDB)')
        ok(pg.locator('#avisoServidor').count() == 0, 'sem aviso de servidor quando a versão está em dia')

        # 15) Computador
        pg.set_viewport_size({'width': 1280, 'height': 860})
        pg.click('.nav [data-a="ir"][data-t="vida"]'); pg.click('[data-a="aba"][data-v="holerite"]')
        pg.screenshot(path=f'{OUT}/10-desktop-salario.png', full_page=True)
        pg.click('#proventos .linha:has-text("Vencimento")')
        pg.screenshot(path=f'{OUT}/11-desktop-rubrica.png')
        b.close()
finally:
    srv.terminate()

erros = [e for e in erros if 'favicon' not in e and 'net::ERR' not in e]
ok(not erros, 'sem erros no console ' + ('' if not erros else str(erros[:5])))
print(f'\n{len(falhas)} falha(s)' if falhas else '\nTUDO OK')
sys.exit(1 if falhas else 0)
