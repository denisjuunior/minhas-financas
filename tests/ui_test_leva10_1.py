# Teste no navegador (Playwright) — Leva 10.1: divisão em categorias com diferença automática, IR só da parte principal, editor em blocos, tarefa na fatura.
import subprocess, time, sys, os, shutil, tempfile
from playwright.sync_api import sync_playwright
AQUI = os.path.dirname(os.path.abspath(__file__))
DOCS = os.path.join(tempfile.mkdtemp(), 'docs'); shutil.copytree(os.path.join(AQUI, '..', 'docs'), DOCS)
open(os.path.join(DOCS, 'config.js'), 'w').write("window.MF_CONFIG = { API_URL: '', CLIENT_ID: '', NOME: 'Denilson' };")
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(tempfile.gettempdir(), 'mf_shots101'); os.makedirs(OUT, exist_ok=True)
PORTA = '8794'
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
        pg.evaluate("""(function(){ var S = MFStore, st = MFApp.st; MFEngine.CATEGORIAS_PADRAO.forEach(function (c) { S.salvar('categorias', c); });
          S.salvar('cartoes', { id: 'mp', nome: 'Cartão Mercado Pago', banco: 'Mercado Pago', final: '5929', dia_fechamento: 1, dia_vencimento: 10, cor: '#1F8A9E' });
          st.imp = { cartao_id: 'mp', leitura: { mes: '2026-12', bancoNome: 'Mercado Pago', vencimento: '2026-12-10', total: 199.25, soma: 199.25, confere: true, finais: ['5929'], pagoAnterior: 0, pagamentos: [], diferenca: 0,
            itens: [{ data: '2026-10-16', descricao: 'MP*MP', valor: 199.25, de: 2, n: 2, tipo: 'compra', final: '5929' }] }, esc: [{}], aberto: -1, filtro: 'todas' };
          st.tela = 'importar'; MFApp.render(); })()""")
        pg.click('.linha.imp:has-text("MP*MP")'); pg.wait_for_selector('#editorImp.ed2')
        ok(pg.locator('#editorImp .ed-sec').count() == 5, 'editor em 5 blocos (nome, categoria, de quem é, IR, observação)')
        pg.click('#secCatImp [data-a="rtLigar"]'); pg.wait_for_selector('#editorImp [data-rtval$=":1"]')
        pg.select_option('[data-rtcat$=":0"]', 'cat-saude'); pg.select_option('[data-rtcat$=":1"]', 'cat-tarifas')
        pg.click('[data-rtval$=":0"]'); pg.keyboard.type('17926'); pg.wait_for_timeout(100)
        ok(pg.locator('[data-rtval$=":1"]').input_value() == '19,99', 'segunda categoria recebe a diferença (%s)' % pg.locator('[data-rtval$=":1"]').input_value())
        ok('Confere' in pg.locator('.rtfalta').inner_text(), 'confere com 199,25')
        # 3 categorias: a terceira recebe a diferença das duas primeiras
        pg.click('#editorImp [data-a="rtAdd"]'); pg.wait_for_selector('[data-rtval$=":2"]')
        pg.fill('[data-rtval$=":1"]', ''); pg.click('[data-rtval$=":1"]'); pg.keyboard.type('1000'); pg.wait_for_timeout(100)
        ok(pg.locator('[data-rtval$=":2"]').input_value() == '9,99', 'com 3 categorias a terceira fica com a diferença (%s)' % pg.locator('[data-rtval$=":2"]').input_value())
        pg.click('#editorImp [data-a="rtTirar"][data-j="2"]'); pg.wait_for_timeout(100)
        pg.fill('[data-rtval$=":1"]', ''); pg.click('[data-rtval$=":0"]'); pg.keyboard.press('Backspace'); pg.keyboard.type('6'); pg.wait_for_timeout(100)
        ok(pg.locator('[data-rtval$=":1"]').input_value() == '19,99', 'voltou a 2 categorias: 179,26 + 19,99')
        # IR: só o principal (primeira categoria) por padrão
        pg.select_option('#editorImp [data-impir]', 'saude'); pg.wait_for_selector('#irParte-0')
        ok('Só Plano' in pg.locator('#irParte-0 .chip.on').inner_text() or 'Só Saúde' in pg.locator('#irParte-0 .chip.on').inner_text(), 'IR: começa só com a primeira categoria (%s)' % pg.locator('#irParte-0 .chip.on').inner_text())
        pg.fill('#editorImp [data-impirprest]', 'UNIMED')
        pg.locator('#editorImp').screenshot(path=f'{OUT}/01-editor.png')
        pg.click('#btnImportar'); pg.wait_for_timeout(400)
        k = pg.evaluate("(function(){ var k = MFStore.db.compras[0]; return [k.ir_cat, k.ir_tipo, MFEngine.fracaoIR(k).toFixed(4)]; })()")
        ok(k[0] == 'cat-saude' and k[1] == 'saude' and k[2] == '%.4f' % (179.26 / 199.25), 'compra guarda que só a parte de saúde vai para o IR (%s)' % k)
        # tarefa também na fatura (Dívidas › A pagar)
        pg.evaluate("MFStore.meta.modo='nuvem'; MFStore.configurado=function(){return true}; MFStore.tarefaGoogle=function(t){ window._t = t; return Promise.resolve({ id: 'tk1' }); }; MFApp.st.abaDiv='pagar'; MFApp.st.tela='dividas'; MFApp.render()")
        pg.wait_for_timeout(200)
        n = pg.locator('[data-a="tarefaFatura"]').count()
        ok(n >= 1, 'fatura tem botão Tarefa (%d)' % n)
        if n:
            pg.locator('[data-a="tarefaFatura"]').first.click(); pg.wait_for_timeout(300)
            ok('Pagar fatura Cartão Mercado Pago' in (pg.evaluate("window._t && window._t.titulo") or '') and pg.evaluate("MFStore.db.faturas.some(function(f){return f.tarefa_id==='tk1'})"), 'cria a tarefa e marca a fatura')
        b.close()
finally:
    srv.terminate()
erros = [e for e in erros if 'favicon' not in e and 'net::ERR' not in e]
ok(not erros, 'sem erros no console ' + ('' if not erros else str(erros[:5])))
print(f'\n{len(falhas)} falha(s)' if falhas else '\nTUDO OK'); sys.exit(1 if falhas else 0)
