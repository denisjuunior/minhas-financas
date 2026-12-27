# Teste no navegador (Playwright) — Leva 9: notificações do celular → caixa de entrada.
import subprocess, time, sys, os, shutil, tempfile
from playwright.sync_api import sync_playwright
AQUI = os.path.dirname(os.path.abspath(__file__))
DOCS = os.path.join(tempfile.mkdtemp(), 'docs'); shutil.copytree(os.path.join(AQUI, '..', 'docs'), DOCS)
open(os.path.join(DOCS, 'config.js'), 'w').write("window.MF_CONFIG = { API_URL: '', CLIENT_ID: '', NOME: 'Denilson' };")
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(tempfile.gettempdir(), 'mf_shots9'); os.makedirs(OUT, exist_ok=True)
PORTA = '8792'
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
        pg.evaluate("""(function(){ var S = MFStore, agora = new Date().toISOString(), h = MFEngine.hojeISO();
          S.salvar('cartoes', { id: 'nu', nome: 'Nubank', banco: 'Nubank', final: '1234', dia_fechamento: 1, dia_vencimento: 10, cor: '#7A5C99' });
          S.salvar('contas', { id: 'cnu', banco: 'Nubank', saldo: 1000, tipo: 'corrente', moeda: 'BRL' });
          S.salvar('capturas', { id: 'cp1', recebida_em: agora, origem: 'app', app: 'Nubank', titulo: 'Compra aprovada', texto: 'Compra de R$ 39,90 APROVADA em IFOOD *IFOOD para o cartão com final 1234.', valor: 39.9, moeda: 'BRL', tipo: 'compra', final: '1234', loja: 'IFOOD *IFOOD', data: h, banco: 'Nubank', cartao_id: 'nu', conta_id: '', status: 'pendente' });
          S.salvar('capturas', { id: 'cp2', recebida_em: agora, origem: 'sms', app: '', titulo: '', texto: 'Você enviou um Pix de R$ 80,00 para PADARIA DO ZE.', valor: 80, moeda: 'BRL', tipo: 'pix_enviado', final: '', loja: 'PADARIA DO ZE', data: h, banco: 'Nubank', cartao_id: '', conta_id: 'cnu', status: 'pendente' });
          S.salvar('capturas', { id: 'cp3', recebida_em: agora, origem: 'app', texto: 'Compra de R$ 15,00 aprovada em BANCA', valor: 15, moeda: 'BRL', tipo: 'compra', final: '', loja: 'BANCA', data: h, banco: '', cartao_id: '', conta_id: '', status: 'pendente' });
          MFApp.render(); })()""")
        pg.wait_for_selector('#avisoCaixa')
        ok('3 lançamentos' in pg.locator('#avisoCaixa').inner_text() and pg.locator('#navCaixa').inner_text() == '3', 'Mês avisa 3 esperando e o + mostra a bolinha')
        pg.click('#avisoCaixa'); pg.wait_for_selector('#listaCaixa .cap')
        ok(pg.locator('#listaCaixa .cap').count() == 3, 'caixa lista as 3')
        pg.screenshot(path=f'{OUT}/01-caixa.png', full_page=True)
        # lança a compra: abre a compra preenchida e, ao salvar, sai da caixa
        pg.click('.cap[data-id="cp1"] [data-a="capLancar"]'); pg.wait_for_selector('#btnSalvar')
        ok(pg.locator('#f_valor_txt').input_value() == '39,90', 'compra vem com o valor (%s)' % pg.locator('#f_valor_txt').input_value())
        pg.click('#btnSalvar'); pg.wait_for_timeout(300)
        r = pg.evaluate("(function(){ var c = MFStore.db.capturas.find(function(x){return x.id==='cp1'}); var k = MFStore.db.compras[0]; return [c.status, c.lancamento_id === (k && k.id), k && k.cartao_id, k && k.valor]; })()")
        ok(r == ['lancado', True, 'nu', 39.9], 'compra salva no Nubank e a notificação ficou lançada (%s)' % r)
        # pix enviado vira despesa na conta
        pg.evaluate("MFApp.st.tela='caixa'; MFApp.render()"); pg.wait_for_timeout(150)
        pg.click('.cap[data-id="cp2"] [data-a="capLancar"]'); pg.wait_for_selector('#btnSalvar')
        pg.click('#btnSalvar'); pg.wait_for_timeout(300)
        r = pg.evaluate("(function(){ var d = MFStore.db.despesas[0]; return [d && d.conta_id, d && d.valor, d && d.descricao, MFStore.db.capturas.find(function(x){return x.id==='cp2'}).status]; })()")
        ok(r == ['cnu', 80, 'Pix para PADARIA DO ZE', 'lancado'], 'Pix vira despesa da conta (%s)' % r)
        # ignorar
        pg.evaluate("MFApp.st.tela='caixa'; MFApp.render()"); pg.wait_for_timeout(150)
        pg.click('.cap[data-id="cp3"] [data-a="capIgnorar"]'); pg.wait_for_timeout(150)
        ok(pg.locator('#caixaVazia').count() == 1 and pg.locator('#navCaixa').count() == 0, 'caixa vazia e a bolinha some')
        pg.click('[data-a="capVoltar"][data-id="cp3"]'); pg.wait_for_timeout(150)
        ok(pg.locator('#listaCaixa .cap').count() == 1, '"voltar" devolve para a caixa')
        # parece já lançado
        pg.evaluate("""MFStore.salvar('capturas', { id: 'cp4', recebida_em: new Date().toISOString(), texto: 'x', valor: 39.9, tipo: 'compra', loja: 'IFOOD', data: MFEngine.hojeISO(), cartao_id: 'nu', status: 'pendente' }); MFApp.render()""")
        ok('Parece que já está lançado' in pg.locator('.cap[data-id="cp4"]').inner_text(), 'avisa lançamento parecido')
        pg.click('.cap[data-id="cp4"] [data-a="capJa"]'); pg.wait_for_timeout(150)
        ok(pg.evaluate("MFStore.db.capturas.find(function(x){return x.id==='cp4'}).status") == 'lancado', '"Já lancei" tira da caixa')
        # tela de configuração: testar e colar
        pg.evaluate("MFApp.st.tela='captura'; MFApp.render()"); pg.wait_for_selector('#capTeste')
        pg.fill('#capTeste', 'ITAU: Compra aprovada no seu cartao final 5678 de R$ 120,50, em SUPERMERCADO BOA.'); pg.wait_for_timeout(700)
        ok('120,50' in pg.locator('#capLeitura').inner_text() and 'SUPERMERCADO BOA' in pg.locator('#capLeitura').inner_text(), 'testar mostra o que entendeu')
        pg.screenshot(path=f'{OUT}/02-config.png', full_page=True)
        pg.click('#btnCapColar'); pg.wait_for_timeout(200)
        ok(pg.evaluate("MFEngine.capturasPendentes(MFStore.db).some(function(c){return c.valor===120.5})"), 'colar põe na caixa de entrada')
        # com nuvem: mostra URL e chave (gerada no servidor)
        pg.evaluate("""MFStore.meta.modo='nuvem'; MFStore.configurado=function(){return true}; MFStore.capturaChave=function(n){ return Promise.resolve({ chave: 'mfCHAVEDETESTE' + (n ? 'NOVA' : ''), url: 'https://script.google.com/macros/s/X/exec' }); }; MFApp.render()""")
        pg.click('#btnChaveCap'); pg.wait_for_selector('#cfgCaptura')
        ok('chave=mfCHAVEDETESTE' in pg.locator('#capUrl').inner_text() and '{notification}' in pg.locator('#capCorpo').inner_text(), 'mostra o endereço com a chave e os parâmetros')
        pg.click('#btnNovaChave'); pg.click('#btnNovaChave'); pg.wait_for_timeout(200)
        ok('NOVA' in pg.locator('#capUrl').inner_text(), 'gerar nova chave (dois toques)')
        b.close()
finally:
    srv.terminate()
erros = [e for e in erros if 'favicon' not in e and 'net::ERR' not in e]
ok(not erros, 'sem erros no console ' + ('' if not erros else str(erros[:5])))
print(f'\n{len(falhas)} falha(s)' if falhas else '\nTUDO OK'); sys.exit(1 if falhas else 0)
