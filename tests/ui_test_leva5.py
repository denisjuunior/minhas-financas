# Teste no navegador (Playwright) — Leva 5: importar extrato da conta (PDF), trava do início do controle e efeitos.
import subprocess, time, sys, os, shutil, tempfile, json
from playwright.sync_api import sync_playwright
AQUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, AQUI); import extrato_ficticio
DOCS = os.path.join(tempfile.mkdtemp(), 'docs'); shutil.copytree(os.path.join(AQUI, '..', 'docs'), DOCS)
open(os.path.join(DOCS, 'config.js'), 'w').write("window.MF_CONFIG = { API_URL: '', CLIENT_ID: '', NOME: 'Denilson' };")
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(tempfile.gettempdir(), 'mf_shots5'); os.makedirs(OUT, exist_ok=True)
PDF = os.path.join(tempfile.mkdtemp(), 'extrato.pdf'); extrato_ficticio.gerar(PDF)
WISE = os.path.join(tempfile.mkdtemp(), 'wise.pdf'); extrato_ficticio.gerar_wise(WISE)
PDFJS = next((c for c in [os.environ.get('PDFJS_DIR', ''), os.path.join(AQUI, '..', 'node_modules', 'pdfjs-dist', 'build'), '/tmp/pj/node_modules/pdfjs-dist/build'] if c and os.path.exists(os.path.join(c, 'pdf.min.js'))), None)
if not PDFJS: print('Falta o pdfjs-dist'); sys.exit(1)
PORTA = '8777'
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
        ctx.route('**/cdnjs.cloudflare.com/ajax/libs/pdf.js/**', lambda r: r.fulfill(path=os.path.join(PDFJS, r.request.url.split('/')[-1]), content_type='application/javascript'))
        pg = ctx.new_page()
        pg.on('console', lambda m: erros.append(m.text) if m.type == 'error' else None); pg.on('pageerror', lambda e: erros.append(str(e)))
        pg.goto(f'http://localhost:{PORTA}/index.html'); pg.click('text=Experimentar só neste aparelho'); pg.wait_for_selector('#sobra')
        pg.evaluate("""(function(){ var S = MFStore;
          S.salvar('config', { id: 'data_base', valor: '2026-12' });
          S.salvar('pessoas', { id: 'pB', nome: 'Maria Exemplo Silva' });
          S.salvar('contas', { id: 'ccS', banco: 'Santander', numero: '12.345678-9', agencia: '0001', saldo: 0, saldo_em: '2026-11-01', tipo: 'corrente', moeda: 'BRL' });
          S.salvar('contas', { id: 'ccN', banco: 'Nubank', numero: '999', saldo: 10, tipo: 'corrente', moeda: 'BRL' });
          S.salvar('cartoes', { id: 'cV', nome: 'Visa', final: '1111', dia_fechamento: 20, dia_vencimento: 2, limite_total: 5000 });
          S.salvar('compras', { id: 'k1', cartao_id: 'cV', data: '2026-11-10', descricao: 'LOJA X', valor: 300, parcelas: 1 }); })()""")
        pg.click('.nav [data-t="cartoes"]'); pg.wait_for_selector('#btnImportarExtrato')
        pg.set_input_files('[data-pdfext]', PDF); pg.wait_for_selector('#resumoExt', timeout=20000)
        ok('Confere' in pg.locator('#confereExt').inner_text(), 'saldo inicial + movimentos = saldo final')
        ok('01/12/2026' in pg.locator('#trava').inner_text() and '2 anteriores' in pg.locator('#trava').inner_text(), 'trava: só a partir de 01/12, 2 de novembro ficam de fora')
        ok('Santander' in pg.locator('#extConta .chip.on').inner_text() and pg.locator('#escolhaConta').count() == 0, 'achou a conta pelo número')
        ok(pg.locator('#listaExt .linha').count() == 3, 'mostra só os 3 lançamentos de dezembro')
        t = pg.locator('#listaExt').inner_text()
        ok('Pagamento de fatura' in t and 'Visa' in t, 'pagamento do cartão ligado à fatura do Visa pelo valor')
        ok('De/para uma pessoa' in t and 'Maria' in t, 'PIX da Maria reconhecido pelo nome')
        pg.screenshot(path=f'{OUT}/01-extrato.png', full_page=True)
        pg.click('.linha.imp:has-text("Farmacia")'); pg.select_option('#editorExt [data-extcat]', 'cat-saude')
        pg.fill('#editorExt [data-extfant]', 'Drogaria São João'); pg.select_option('#editorExt [data-extir]', 'saude')
        ok('Drogaria São João' in pg.locator('#listaExt').inner_text() or pg.locator('#editorExt [data-extfant]').input_value() == 'Drogaria São João', 'nome fantasia digitado')
        pg.screenshot(path=f'{OUT}/02-editor.png', full_page=True)
        pg.click('#btnImportarExt'); pg.wait_for_timeout(400)
        db = pg.evaluate("JSON.parse(JSON.stringify({ m: MFStore.db.movimentos, pl: MFStore.db.pessoa_lanc, f: MFStore.db.faturas, c: MFStore.db.contas, r: MFStore.db.regras, im: MFStore.db.importacoes }))")
        ok(len(db['m']) == 3 and sorted(x['tipo'] for x in db['m']) == ['fatura', 'gasto', 'pessoa'], f"gravou 3 movimentos ({[x['tipo'] for x in db['m']]})")
        g = next(x for x in db['m'] if x['tipo'] == 'gasto')
        ok(g['valor'] == -50 and g['categoria_id'] == 'cat-saude' and g['fantasia'] == 'Drogaria São João' and g['ir_tipo'] == 'saude', 'gasto com categoria, fantasia e IR')
        ok(len(db['pl']) == 1 and db['pl'][0]['tipo'] == 'recebi' and db['pl'][0]['valor'] == 500 and db['pl'][0]['pessoa_id'] == 'pB', 'PIX da Maria virou "recebi" e abate o que ela deve')
        fv = next((x for x in db['f'] if x['cartao_id'] == 'cV' and x['mes'] == '2026-12'), None)
        ok(fv and fv['paga'] and fv['pago_em'] == '2026-12-02', 'fatura de dez do Visa marcada como paga')
        cs = next(x for x in db['c'] if x['id'] == 'ccS')
        ok(cs['saldo'] == 150 and cs['saldo_em'] == '2026-12-26', 'saldo da conta atualizado com o saldo final do extrato')
        ok(any(r.get('mov_tipo') == 'gasto' and r.get('categoria_id') == 'cat-saude' for r in db['r']), 'aprendeu a farmácia para o próximo extrato')
        ok(db['im'][0]['conta_id'] == 'ccS', 'registro da importação')
        # Mês de dez/2026: gasto na conta entra no comprometido; busca acha
        v = pg.evaluate("(function(){ var v = MFEngine.visaoMes(MFStore.db, '2026-12'); return [v.comprometido.contas, MFEngine.gastosPorCategoria(MFStore.db, '2026-12')['cat-saude']]; })()")
        ok(v == [50, 50], f'Mês: gastos nas contas no comprometido e na categoria ({v})')
        ok(pg.evaluate("MFEngine.buscar(MFStore.db, { texto: 'drogaria' }).itens.length") == 1, 'busca acha o lançamento do extrato')
        # de novo: nada novo
        pg.set_input_files('[data-pdfext]', PDF); pg.wait_for_selector('#resumoExt', timeout=20000)
        ok('Nada novo' in pg.locator('#btnImportarExt').inner_text() and pg.locator('#listaExt .repetida').count() == 3, 'segundo envio: tudo já no app')
        pg.click('[data-a="extVoltar"]')
        # Wise em libras: acha a conta pelo nome, grava o movimento em GBP e o saldo da moeda
        pg.evaluate("MFStore.salvar('contas', { id: 'ccW', banco: 'Wise', tipo: 'virtual', moeda: 'BRL', saldo: 0, saldos_moedas: JSON.stringify([{ moeda: 'USD', valor: 197.7 }]) }); MFStore.salvar('config', { id: 'cotacoes', valor: JSON.stringify({ GBP: { valor: 7 }, USD: { valor: 5 } }) })")
        pg.set_input_files('[data-pdfext]', WISE); pg.wait_for_selector('#resumoExt', timeout=20000)
        ok('Wise' in pg.locator('#extConta .chip.on').inner_text() and '£' in pg.locator('#resumoExt').inner_text(), 'Wise: conta achada pelo nome e valores em libra')
        ok('Confere' in pg.locator('#confereExt').inner_text() and pg.locator('#rendWise').count() == 1, 'Wise: confere e explica o rendimento fora dos lançamentos')
        pg.screenshot(path=f'{OUT}/03-wise.png', full_page=True)
        pg.click('#btnImportarExt'); pg.wait_for_timeout(300)
        w = pg.evaluate("JSON.parse(JSON.stringify(MFStore.db.contas.filter(function(c){return c.id==='ccW'})[0]))")
        sm = sorted((x['moeda'], x['valor']) for x in json.loads(w['saldos_moedas']))
        ok(sm == [('GBP', 59.13), ('USD', 197.7)], f'Wise: saldo em libra guardado junto do dólar ({sm})')
        ok(pg.evaluate("MFStore.db.movimentos.filter(function(m){return m.moeda==='GBP'}).length") == 2, 'Wise: movimentos gravados em GBP')
        # pelo Compartilhar do celular: detecta que é extrato
        pdfb = open(PDF, 'rb').read()
        pg.evaluate("(b) => caches.open('mf-compartilhado').then(c => c.put('./compartilhado.pdf', new Response(new Uint8Array(b), { headers: { 'Content-Type': 'application/pdf', 'X-Nome': 'extrato.pdf' } })))", list(pdfb))
        pg.goto(f'http://localhost:{PORTA}/index.html?compartilhado=1'); pg.wait_for_selector('#resumoExt', timeout=20000)
        ok(True, 'PDF compartilhado: reconhece extrato e abre a importação da conta')
        b.close()
finally:
    srv.terminate()
erros = [e for e in erros if 'favicon' not in e and 'net::ERR' not in e]
ok(not erros, 'sem erros no console ' + ('' if not erros else str(erros[:5])))
print(f'\n{len(falhas)} falha(s)' if falhas else '\nTUDO OK'); sys.exit(1 if falhas else 0)
