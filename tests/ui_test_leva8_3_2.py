# Teste no navegador (Playwright) — Leva 8.3.2: etiqueta de cartão inativo/cancelado e aviso de fatura já importada.
import subprocess, time, sys, os, shutil, tempfile
from playwright.sync_api import sync_playwright
AQUI = os.path.dirname(os.path.abspath(__file__))
DOCS = os.path.join(tempfile.mkdtemp(), 'docs'); shutil.copytree(os.path.join(AQUI, '..', 'docs'), DOCS)
open(os.path.join(DOCS, 'config.js'), 'w').write("window.MF_CONFIG = { API_URL: '', CLIENT_ID: '', NOME: 'Denilson' };")
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(tempfile.gettempdir(), 'mf_shots832'); os.makedirs(OUT, exist_ok=True)
PORTA = '8790'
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
        pg.evaluate("""(function(){ var S = MFStore;
          S.salvar('cartoes', { id: 'c1', nome: 'Visa Ativo', banco: 'Banco', final: '1111', dia_fechamento: 1, dia_vencimento: 10, cor: '#3C6E9E' });
          S.salvar('cartoes', { id: 'c2', nome: 'Elo Guardado', banco: 'Banco', final: '2222', dia_fechamento: 1, dia_vencimento: 10, cor: '#4F5D75' });
          S.salvar('cartoes', { id: 'c3', nome: 'Master Velho', banco: 'Banco', final: '3333', dia_fechamento: 1, dia_vencimento: 10, cor: '#B5523B' }); })()""")
        pg.click('.nav [data-t="cartoes"]'); pg.click('#abasBancos [data-v="cartoes"]'); pg.wait_for_selector('#listaCartoes')
        # inativo pelo formulário
        pg.click('#listaCartoes .cc:has-text("Elo Guardado")')
        if pg.locator('#segSituacao').count() == 0: pg.click('[data-a="editCartao"]')
        pg.wait_for_selector('#segSituacao'); ok(pg.locator('#segSituacao .on').inner_text() == 'Ativo', 'situação começa Ativo')
        pg.click('[data-a="cartaoSituacao"][data-v="inativo"]'); pg.click('#btnSalvar'); pg.wait_for_timeout(300)
        k = pg.evaluate("MFStore.db.cartoes.find(function(c){return c.id==='c2'})")
        ok(k['inativo'] is True and k['status_em'], 'inativo guardado e marcado para o Milhas')
        pg.evaluate("MFApp.st.tela='cartoes'; MFApp.st.abaBancos='cartoes'; MFApp.st.folha=null; MFApp.render()"); pg.wait_for_timeout(200)
        pg.click('#listaCartoes .cc:has-text("Master Velho")')
        if pg.locator('#segSituacao').count() == 0: pg.click('[data-a="editCartao"]')
        pg.wait_for_selector('#segSituacao'); pg.click('[data-a="cartaoSituacao"][data-v="cancelado"]'); pg.wait_for_timeout(100)
        ok(pg.locator('[data-f="cancelado_em"]').count() == 1, 'Cancelado mostra a data')
        pg.click('#btnSalvar'); pg.wait_for_timeout(300)
        pg.evaluate("MFApp.st.tela='cartoes'; MFApp.st.abaBancos='cartoes'; MFApp.st.folha=null; MFApp.render()"); pg.wait_for_timeout(200)
        t = pg.locator('#listaCartoes').inner_text()
        ok('INATIVOS E CANCELADOS · 2' in t.upper(), 'seção "Inativos e cancelados" no fim (%s)' % t.replace('\n', ' | '))
        ok(pg.locator('#listaCartoes .etq-inativo').count() == 1 and pg.locator('#listaCartoes .etq-cancelado').count() == 1, 'etiquetas inativo e cancelado')
        pg.screenshot(path=f'{OUT}/01-cartoes.png', full_page=True)
        # para lançar compra só aparece o ativo
        pg.click('[data-a="novaCompra"]'); pg.wait_for_timeout(300)
        ft = pg.locator('.folha').inner_text()
        ok('Elo Guardado' not in ft and 'Master Velho' not in ft, 'inativo e cancelado não aparecem para lançar compra')
        pg.evaluate("MFApp.st.folha=null; MFApp.render()")
        # fatura já importada
        pg.evaluate("""(function(){ var S = MFStore, st = MFApp.st, m = MFEngine.faturaDaData(S.db.cartoes[0], MFEngine.hojeISO());
          S.salvar('importacoes', { id: S.novoId('im'), cartao_id: 'c1', mes: m, banco: 'Banco', novas: 3, linhas: 3 });
          st.imp = { cartao_id: 'c1', leitura: { mes: m, bancoNome: 'Banco', vencimento: m + '-10', total: 40, soma: 40, confere: true, finais: ['1111'], pagoAnterior: 0, pagamentos: [], diferenca: 0,
            itens: [{ data: MFEngine.hojeISO(), descricao: 'LOJA NOVA', valor: 40, tipo: 'compra', final: '1111' }] }, esc: [{}], aberto: -1, filtro: 'todas' };
          st.tela = 'importar'; MFApp.render(); })()""")
        pg.wait_for_selector('#avisoJaImportada')
        ok('já foi importada' in pg.locator('#avisoJaImportada').inner_text(), 'avisa que a fatura já foi importada')
        ok('mesmo assim' in pg.locator('#btnImportar').inner_text(), 'botão pede "mesmo assim"')
        pg.click('#btnImportar'); pg.wait_for_timeout(200)
        ok(pg.evaluate("MFStore.db.compras.length") == 0 and 'Confirmar' in pg.locator('#btnImportar').inner_text(), 'primeiro toque só pede confirmação')
        pg.screenshot(path=f'{OUT}/02-ja-importada.png')
        pg.click('#btnImportar'); pg.wait_for_timeout(300)
        ok(pg.evaluate("MFStore.db.compras.length") == 1, 'segundo toque importa')
        b.close()
finally:
    srv.terminate()
erros = [e for e in erros if 'favicon' not in e and 'net::ERR' not in e]
ok(not erros, 'sem erros no console ' + ('' if not erros else str(erros[:5])))
print(f'\n{len(falhas)} falha(s)' if falhas else '\nTUDO OK'); sys.exit(1 if falhas else 0)
