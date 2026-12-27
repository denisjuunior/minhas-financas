# Teste no navegador (Playwright) — Leva 5.2: bolão no extrato, folha do bolão, Me devem e leitura pela IA (simulada).
import subprocess, time, sys, os, shutil, tempfile, json
from playwright.sync_api import sync_playwright
AQUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, AQUI); import extrato_ficticio
DOCS = os.path.join(tempfile.mkdtemp(), 'docs'); shutil.copytree(os.path.join(AQUI, '..', 'docs'), DOCS)
open(os.path.join(DOCS, 'config.js'), 'w').write("window.MF_CONFIG = { API_URL: '', CLIENT_ID: '', NOME: 'Denilson' };")
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(tempfile.gettempdir(), 'mf_shots52'); os.makedirs(OUT, exist_ok=True)
TMP = tempfile.mkdtemp(); PDF = os.path.join(TMP, 'bolao.pdf'); extrato_ficticio.gerar_bolao(PDF)
CSV = os.path.join(TMP, 'extrato banco novo.csv'); open(CSV, 'w').write('data;descricao;valor\n05/12/2026;Padaria;-12,50\n')
PDFJS = next((c for c in [os.environ.get('PDFJS_DIR', ''), os.path.join(AQUI, '..', 'node_modules', 'pdfjs-dist', 'build'), '/tmp/pj/node_modules/pdfjs-dist/build'] if c and os.path.exists(os.path.join(c, 'pdf.min.js'))), None)
if not PDFJS: print('Falta o pdfjs-dist'); sys.exit(1)
JSPDF = next((c for c in [os.environ.get('JSPDF', ''), os.path.join(AQUI, '..', 'node_modules', 'jspdf', 'dist', 'jspdf.umd.min.js'), '/tmp/pj/node_modules/jspdf/dist/jspdf.umd.min.js'] if c and os.path.exists(c)), None)
PORTA = '8778'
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
        ctx.route('**/fonts.googleapis.com/**', lambda r: r.abort()); ctx.route('**/fonts.gstatic.com/**', lambda r: r.abort()); ctx.route('**/accounts.google.com/**', lambda r: r.abort())
        ctx.route('**/cdnjs.cloudflare.com/ajax/libs/pdf.js/**', lambda r: r.fulfill(path=os.path.join(PDFJS, r.request.url.split('/')[-1]), content_type='application/javascript'))
        if JSPDF: ctx.route('**/cdnjs.cloudflare.com/ajax/libs/jspdf/**', lambda r: r.fulfill(path=JSPDF, content_type='application/javascript'))
        pg = ctx.new_page()
        pg.on('console', lambda m: erros.append(m.text) if m.type == 'error' else None); pg.on('pageerror', lambda e: erros.append(str(e)))
        pg.goto(f'http://localhost:{PORTA}/index.html'); pg.click('text=Experimentar só neste aparelho'); pg.wait_for_selector('#sobra')
        pg.evaluate("""(function(){ var S = MFStore;
          S.salvar('config', { id: 'data_base', valor: '2026-12' });
          ['Ana Exemplo','Beto Exemplo','Caio Exemplo','Davi Exemplo'].forEach(function(n, i){ S.salvar('pessoas', { id: 'p' + i, nome: n }); });
          S.salvar('contas', { id: 'ccS', banco: 'Santander', numero: '12.345678-9', saldo: 0, tipo: 'corrente', moeda: 'BRL' }); })()""")
        pg.click('.nav [data-t="cartoes"]'); pg.wait_for_selector('#btnImportarExtrato')
        pg.set_input_files('[data-pdfext]', PDF); pg.wait_for_selector('#resumoExt', timeout=20000)
        ok(pg.locator('#listaExt .linha').count() == 4, '4 lançamentos do extrato do bolão')
        # a primeira entrada (Ana) vira bolão novo
        pg.click('.linha.imp:has-text("Ana exemplo")'); pg.select_option('#editorExt [data-exttipo]', 'bolao')
        pg.select_option('#editorExt [data-extbolao]', '__novo'); pg.fill('#novoBolaoExt', 'Mega da Virada'); pg.click('[data-a="extCriaBolao"]')
        ok(pg.locator('#editorExt [data-extpes]').input_value() == 'p0', 'quem mandou: Ana, achada pelo nome')
        pg.click('[data-a="extBolaoIgual"]')
        t = pg.locator('#listaExt').inner_text()
        ok(pg.locator('#listaExt .etiquetas .etq:has-text("Mega da Virada")').count() == 3, 'as outras entradas de R$ 15 destes dias foram para o bolão')
        pg.click('.linha.imp:has-text("Loterica")'); pg.select_option('#editorExt [data-exttipo]', 'bolao')
        ok(pg.locator('#editorExt [data-extbolao]').input_value() != '', 'pagamento da lotérica: único bolão aberto já vem escolhido')
        pg.screenshot(path=f'{OUT}/01-extrato-bolao.png', full_page=True)
        pg.click('#btnImportarExt'); pg.wait_for_timeout(400)
        movs = pg.evaluate("JSON.parse(JSON.stringify(MFStore.db.movimentos))")
        ok(len(movs) == 4 and all(m['tipo'] == 'bolao' and m['bolao_id'] for m in movs), 'os 4 movimentos gravados no bolão')
        ok(sorted(m['pessoa_id'] for m in movs if m['valor'] > 0) == ['p0', 'p1', 'p2'], 'cada PIX ligado à pessoa')
        ok(pg.evaluate("MFStore.db.regras.filter(function(r){return r.mov_tipo==='bolao'}).length") == 0, 'bolão não vira regra aprendida')
        v = pg.evaluate("[MFEngine.visaoMes(MFStore.db, '2026-12').comprometido.contas, MFEngine.gastosPorCategoria(MFStore.db, '2026-12')['cat-apostas']]")
        ok(v == [15, 15], f'no Mês só a sua cota de R$ 15 conta ({v})')
        # folha do bolão: participantes com cota de 15, inclui o Davi que não pagou
        pg.click('.nav [data-t="dividas"]'); pg.click('#abasDividas [data-v="devem"]'); pg.wait_for_selector('#listaBoloes')
        ok('Mega da Virada' in pg.locator('#listaBoloes').inner_text(), 'bolão aparece em Dívidas › Me devem')
        pg.click('#listaBoloes .linha'); pg.wait_for_selector('#resumoBolao')
        ok('45,00' in pg.locator('#resumoBolao').inner_text() and '15,00' in pg.locator('#resumoBolao').inner_text(), 'resumo: arrecadou 45, sua cota 15')
        pg.fill('[data-bcota]', '15,00'); pg.click('[data-a="bolaoPagantes"]')
        pg.select_option('[data-bpes]', 'p3')
        ok(pg.locator('#partsBolao .linha').count() == 4, '4 participantes (3 que pagaram + Davi)')
        ok('ainda não pagou' in pg.locator('#partsBolao').inner_text(), 'Davi aparece como "ainda não pagou"')
        pg.screenshot(path=f'{OUT}/02-folha-bolao.png', full_page=True)
        pg.click('#btnSalvar'); pg.wait_for_timeout(300)
        tot = pg.evaluate("MFEngine.devedores(MFStore.db, '2026-12-27').filter(function(d){return d.total}).map(function(d){return [d.pessoa.nome, d.total]})")
        ok(tot == [['Davi Exemplo', 15]], f'Me devem: só o Davi, R$ 15 do bolão ({tot})')
        pg.screenshot(path=f'{OUT}/03-me-devem.png', full_page=True)
        # IA (simulada): CSV de banco sem leitor próprio
        pg.evaluate("""(function(){ MFStore.lerComIA = function (d) { window.__iaPedido = d; return Promise.resolve({ tipo: 'extrato', banco: 'Banco Novo', conta: '12.345678-9', saldoInicial: 50, saldoFinal: 37.5, itens: [{ data: '2026-12-05', descricao: 'Padaria', valor: -12.5 }] }); }; })()""")
        pg.click('.nav [data-t="cartoes"]'); pg.click('#abasBancos [data-v="contas"]'); pg.wait_for_selector('#btnImportarExtrato')
        pg.set_input_files('[data-pdfext]', CSV); pg.wait_for_selector('#resumoExt', timeout=10000)
        ped = pg.evaluate("window.__iaPedido")
        ok(ped and 'Padaria' in ped.get('texto', '') and ped['tipo'] == 'extrato', 'CSV vai como texto para a IA, pedindo extrato')
        ok(pg.locator('#avisoIA').count() == 1 and 'Confere' in pg.locator('#confereExt').inner_text(), 'tela mostra "Lido pela IA" e confere o saldo')
        ok(pg.locator('#listaExt .linha').count() == 1, 'lançamento lido pela IA para conferir')
        pg.screenshot(path=f'{OUT}/04-ia.png', full_page=True)
        pg.click('[data-a="extVoltar"]')
        # IA sem nuvem: mensagem clara
        pg.evaluate("(function(){ MFStore.lerComIA = function(){ return Promise.reject(new Error('A leitura por IA precisa da nuvem ligada.')); }; })()")
        pg.set_input_files('[data-pdfext]', CSV); pg.wait_for_timeout(600)
        ok('nuvem' in pg.locator('body').inner_text(), 'sem nuvem: avisa que a IA precisa da nuvem')
        # PDF de cobrança: sua descrição em cima, o nome do lançamento embaixo, sem invadir a coluna Parcela
        if JSPDF:
            pg.evaluate("""(function(){ var S = MFStore;
              S.salvar('cartoes', { id: 'cL', nome: 'Cartão Exemplo', dia_fechamento: 1, dia_vencimento: 8 });
              S.salvar('compras', { id: 'kL', cartao_id: 'cL', data: '2026-10-03', descricao: 'EVENTIM *E', obs: 'Show de um cantor muito famoso com um nome bem comprido: o maior encontro', valor: 126.10, parcelas: 2, parcela_ini: 1, parcela_total: 2, fatura_mes: '2026-11', pessoa_id: 'p3', pessoa_valor: 126.10 });
              S.salvar('compras', { id: 'kM', cartao_id: 'cL', data: '2026-11-20', descricao: 'MERCURE SALVADOR PIT', valor: 60, parcelas: 1, pessoa_id: 'p3', pessoa_valor: 60 }); })()""")
            pg.click('.nav [data-t="dividas"]'); pg.click('#abasDividas [data-v="devem"]'); pg.click('#listaPessoas .linha:has-text("Davi")')
            with pg.expect_download(timeout=15000) as dl: pg.click('#btnPdfCob')
            cam = os.path.join(OUT, 'cobranca.pdf'); dl.value.save_as(cam)
            txt = subprocess.run(['pdftotext', '-layout', cam, '-'], capture_output=True, text=True).stdout
            linhas = txt.splitlines()
            iobs = next((i for i, l in enumerate(linhas) if 'Show de um cantor' in l), -1)
            ok(iobs >= 0 and any('EVENTIM' in l for l in linhas[iobs:iobs + 4]), 'PDF: observação em cima e o nome da fatura embaixo')
            ok(not any('EVENTIM' in l and '2/2' in l for l in linhas) and any('MERCURE SALVADOR PIT' in l for l in linhas), 'PDF: descrição longa quebra sem invadir a parcela; sem observação fica só o nome')
            subprocess.run(['pdftoppm', '-r', '70', '-png', '-f', '1', '-l', '1', cam, os.path.join(OUT, 'cobranca')])
            pg.click('.folha [data-a="fechar"]')
        # empréstimo de 250 para pagar em 5x
        pg.click('.nav [data-t="dividas"]'); pg.click('#abasDividas [data-v="devem"]'); pg.click('#listaPessoas .linha:has-text("Ana")')
        pg.click('[data-a="lancPessoa"][data-v="emprestei"]'); pg.fill('#f_lanc_valor', '250,00'); pg.select_option('[data-f="lanc_parcelas"]', '5')
        ok('5 parcelas de 50,00' in pg.locator('#formLanc').inner_text(), 'empréstimo em 5x: mostra 5 parcelas de 50,00')
        pg.click('[data-a="salvarLancPessoa"]'); pg.wait_for_timeout(200)
        l = pg.evaluate("JSON.parse(JSON.stringify(MFStore.db.pessoa_lanc.filter(function(x){return x.pessoa_id==='p0'})))")
        ok(len(l) == 1 and str(l[0]['parcelas']) == '5' and l[0]['primeira'], f'gravou um empréstimo com 5 parcelas ({l})')
        tot = pg.evaluate("MFEngine.devedores(MFStore.db, MFEngine.hojeISO()).filter(function(d){return d.pessoa.id==='p0'})[0].aVencer")
        ok(tot == 250, f'as 5 parcelas ficam a vencer ({tot})')
        pg.set_viewport_size({'width': 1400, 'height': 900}); pg.wait_for_timeout(300)
        larg = pg.evaluate("document.getElementById('folha').getBoundingClientRect().width")
        ok(larg > 900, f'no computador a janela da pessoa fica larga, em duas colunas ({larg:.0f}px)')
        pg.screenshot(path=f'{OUT}/05-pessoa-desktop.png')
        pg.set_viewport_size({'width': 390, 'height': 844}); pg.click('.folha [data-a="fechar"]')
        # rodízio: Spotify Família, cada mês um paga
        pg.evaluate("MFStore.salvar('cartoes', { id: 'cS', nome: 'Visa Exemplo', dia_fechamento: 20, dia_vencimento: 10 })")
        pg.click('[data-a="novoRodizio"]'); pg.fill('#f_nome', 'Spotify Família'); pg.fill('#f_valor_txt', '40,90'); pg.fill('#f_dia', '5')
        pg.click('.folha [data-f="cartao_id"][data-v="cS"]'); pg.fill('#f_loja', 'SPOTIFY')
        pg.select_option('[data-rodadd]', 'p0'); pg.select_option('[data-rodadd]', 'p1')
        ok(pg.locator('#seqRodizio .linha').count() == 3 and 'você' in pg.locator('#proxRodizio').inner_text(), 'ordem: eu, Ana, Beto, com os próximos meses')
        pg.click('#btnSalvar'); pg.wait_for_timeout(200)
        ok('Spotify' in pg.locator('#listaRodizios').inner_text() and 'vez de você' in pg.locator('#listaRodizios').inner_text(), 'rodízio na lista: este mês é a sua vez')
        pg.click('#listaRodizios [data-a="lancarRodizio"]'); pg.wait_for_timeout(200)
        k = pg.evaluate("JSON.parse(JSON.stringify(MFStore.db.compras.filter(function(k){return k.rodizio_id})))")
        ok(len(k) == 1 and k[0]['valor'] == 40.9 and k[0]['pessoa_id'] == '' and k[0]['cartao_id'] == 'cS', 'lançou com um toque no cartão (minha vez, sem pessoa)')
        ok('lançado' in pg.locator('#listaRodizios').inner_text(), 'mostra que este mês já foi lançado')
        pg.screenshot(path=f'{OUT}/06-rodizio.png', full_page=True)
        mf = json.load(open(os.path.join(AQUI, '..', 'docs', 'manifest.webmanifest')))
        ok('image/*' in mf['share_target']['params']['files'][0]['accept'], 'Compartilhar aceita foto, CSV e OFX além de PDF')
        b.close()
finally:
    srv.terminate()
erros = [e for e in erros if 'favicon' not in e and 'net::ERR' not in e]
ok(not erros, 'sem erros no console ' + ('' if not erros else str(erros[:5])))
print(f'\n{len(falhas)} falha(s)' if falhas else '\nTUDO OK'); sys.exit(1 if falhas else 0)
