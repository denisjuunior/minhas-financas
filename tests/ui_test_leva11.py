# Teste no navegador (Playwright) — Leva 11: barra de promoções dos seus bancos, prévia, tela de promoções; caixa: texto da notificação e transferência entre contas.
import subprocess, time, sys, os, shutil, tempfile
from playwright.sync_api import sync_playwright
AQUI = os.path.dirname(os.path.abspath(__file__))
DOCS = os.path.join(tempfile.mkdtemp(), 'docs'); shutil.copytree(os.path.join(AQUI, '..', 'docs'), DOCS)
open(os.path.join(DOCS, 'config.js'), 'w').write("window.MF_CONFIG = { API_URL: '', CLIENT_ID: '', NOME: 'Denilson' };")
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(tempfile.gettempdir(), 'mf_shots11'); os.makedirs(OUT, exist_ok=True)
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
        ok(pg.locator('#barraNoticias').count() == 0, 'sem notícias: a barra não aparece')
        pg.evaluate("""(function(){ var S = MFStore, h = MFEngine.hojeISO();
          S.salvar('cartoes', { id: 'cB', nome: 'Bradesco Visa Exemplo', dia_fechamento: 1, dia_vencimento: 10 }); S.salvar('contas', { id: 'cS', banco: 'Santander', saldo: 0, tipo: 'corrente', moeda: 'BRL' });
          S.noticiasFin = function (bancos, forcar) { window.__bancos = bancos; return Promise.resolve({ coletado_em: new Date().toISOString(), bancos: bancos, fontes: [{ nome: 'x', ok: true, itens: 3 }], itens: [
            { titulo: 'Bradesco dá 10% de cashback no Pix', resumo: 'Promoção vale até sexta para clientes do cartão.', fonte: 'https://exemplo.com/a', veiculo: 'Jornal Exemplo', data: h, tipo: 'cashback', bancos: ['Bradesco'] },
            { titulo: 'CDB paga 120% do CDI', resumo: 'Banco médio oferece taxa promocional.', fonte: 'https://exemplo.com/b', veiculo: 'Site Exemplo', data: h, tipo: 'investimento', bancos: [] },
            { titulo: 'Santander com pontos em dobro', resumo: '', fonte: 'https://exemplo.com/c', veiculo: 'Blog', data: h, tipo: 'pontos', bancos: ['Santander'] }] }); };
        })()""")
        pg.click('.nav [data-t="mais"]'); pg.click('#maisPromocoes'); pg.wait_for_selector('#btnAtualizarNot')
        pg.click('#btnAtualizarNot'); pg.wait_for_timeout(400)
        ok(sorted(pg.evaluate("window.__bancos")) == ['Bradesco', 'Santander'], 'busca pelos bancos e cartões que estão no app')
        ok(pg.locator('#listaNoticias .not-card').count() == 3, 'tela de promoções lista as 3')
        pg.click('#filtroNot [data-v="cashback"]'); ok(pg.locator('#listaNoticias .not-card').count() == 1, 'filtro por tipo (cashback)')
        pg.click('#filtroNot [data-v=""]')
        pg.screenshot(path=f'{OUT}/01-promocoes.png', full_page=True)
        # barra no Mês
        pg.click('[data-a="ir"][data-t="mes"]'); pg.wait_for_selector('#barraNoticias')
        t = pg.locator('#barraNoticias').inner_text()
        ok('Bradesco dá 10% de cashback no Pix' in t and 'PROMOÇÕES' in t.upper(), 'barra de promoções no Mês')
        ok(pg.evaluate("document.querySelector('#barraNoticias .tk-item').textContent").find('Bradesco') >= 0, 'os seus bancos vêm primeiro na barra')
        pg.screenshot(path=f'{OUT}/02-barra.png')
        pg.locator('#barraNoticias .tk-item').first.click(force=True); pg.wait_for_selector('#abrirNoticia')
        ok('Promoção vale até sexta' in pg.locator('.folha').inner_text() and pg.locator('#abrirNoticia').get_attribute('href') == 'https://exemplo.com/a', 'toque abre a prévia com o link para o site')
        ok(pg.locator('#abrirNoticia').get_attribute('target') == '_blank', 'o site abre em outra aba')
        pg.screenshot(path=f'{OUT}/03-previa.png')
        pg.click('.folha [data-a="fechar"]')
        # caixa: transferência entre contas + texto da notificação
        pg.evaluate("""(function(){ var S = MFStore, a = new Date(), b = new Date(a.getTime() + 30000);
          S.salvar('capturas', { id: 'k1', recebida_em: a.toISOString(), origem: 'notificacao', app: 'Bradesco', titulo: 'Pix enviado', texto: 'Você fez um Pix de R$ 0,01', valor: 0.01, moeda: 'BRL', tipo: 'pix_enviado', banco: 'Bradesco', status: 'pendente' });
          S.salvar('capturas', { id: 'k2', recebida_em: b.toISOString(), origem: 'notificacao', app: 'Santander', titulo: 'Pix recebido', texto: 'Você recebeu R$ 0,01', valor: 0.01, moeda: 'BRL', tipo: 'pix_recebido', banco: 'Santander', status: 'pendente' });
          S.salvar('capturas', { id: 'k3', recebida_em: b.toISOString(), origem: 'notificacao', app: 'Bradesco', titulo: 'Compra aprovada', texto: 'Compra de R$ 12,00 aprovada', valor: 12, moeda: 'BRL', tipo: 'compra', banco: 'Bradesco', status: 'pendente' }); })()""")
        pg.wait_for_selector('#avisoCaixa'); pg.click('#avisoCaixa')
        pg.wait_for_selector('#paresTransf')
        ok('Bradesco' in pg.locator('#paresTransf').inner_text() and 'Santander' in pg.locator('#paresTransf').inner_text(), 'junta o Pix enviado e o recebido como transferência entre contas')
        ok('Compra de R$ 12,00 aprovada' in pg.locator('#listaCaixa').inner_text(), 'sem nome da loja: mostra o texto da notificação')
        pg.screenshot(path=f'{OUT}/04-caixa.png', full_page=True)
        pg.click('[data-a="capTransf"]'); pg.wait_for_timeout(200)
        st_ = pg.evaluate("MFStore.db.capturas.filter(function(c){return c.lancamento_id==='transferencia'}).length")
        ok(st_ == 2 and pg.locator('#paresTransf').count() == 0, 'marcou as duas como transferência (não vira gasto)')
        b.close()
finally:
    srv.terminate()
erros = [e for e in erros if 'favicon' not in e and 'net::ERR' not in e]
ok(not erros, 'sem erros no console ' + ('' if not erros else str(erros[:5])))
print(f'\n{len(falhas)} falha(s)' if falhas else '\nTUDO OK'); sys.exit(1 if falhas else 0)
