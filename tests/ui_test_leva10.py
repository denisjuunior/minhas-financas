# Teste no navegador (Playwright) — Leva 10: informe do IR, verificar tabela do IRPF e Selic automática.
import subprocess, time, sys, os, shutil, tempfile
from playwright.sync_api import sync_playwright
AQUI = os.path.dirname(os.path.abspath(__file__))
JSPDF = next((c for c in [os.environ.get('JSPDF', ''), '/tmp/pj/node_modules/jspdf/dist/jspdf.umd.min.js'] if c and os.path.exists(c)), None)
DOCS = os.path.join(tempfile.mkdtemp(), 'docs'); shutil.copytree(os.path.join(AQUI, '..', 'docs'), DOCS)
open(os.path.join(DOCS, 'config.js'), 'w').write("window.MF_CONFIG = { API_URL: '', CLIENT_ID: '', NOME: 'Denilson' };")
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(tempfile.gettempdir(), 'mf_shots10'); os.makedirs(OUT, exist_ok=True)
PORTA = '8793'
srv = subprocess.Popen([sys.executable, '-m', 'http.server', PORTA, '-d', DOCS], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
erros, falhas = [], []
def ok(c, m):
    if not c: falhas.append(m); print('FALHOU:', m)
    else: print('ok -', m)
try:
    with sync_playwright() as p:
        exe = '/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None
        b = p.chromium.launch(**({'executable_path': exe} if exe else {}), args=['--no-sandbox'])
        ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, locale='pt-BR', accept_downloads=True)
        for h in ['fonts.googleapis.com', 'fonts.gstatic.com', 'accounts.google.com']: ctx.route(f'**/{h}/**', lambda r: r.abort())
        if JSPDF: ctx.route('**/cdnjs.cloudflare.com/ajax/libs/jspdf/**', lambda r: r.fulfill(path=JSPDF, content_type='application/javascript'))
        pg = ctx.new_page()
        pg.on('console', lambda m: erros.append(m.text) if m.type == 'error' else None); pg.on('pageerror', lambda e: erros.append(str(e)))
        pg.goto(f'http://localhost:{PORTA}/index.html'); pg.click('text=Experimentar só neste aparelho'); pg.wait_for_selector('#sobra')
        ano = pg.evaluate("MFEngine.hojeISO().slice(0,4)")
        pg.evaluate(f"""(function(){{ var S = MFStore;
          S.salvar('receitas', {{ id: 'r1', data: '{ano}-03-10', descricao: 'Honorários', valor: 90000, parte_pct: 100, carne_leao: true, livro_caixa: 0 }});
          S.salvar('despesas', {{ id: 'd1', data: '{ano}-04-01', descricao: 'Consulta', valor: 800, ir_tipo: 'saude', ir_prestador: 'Dr X', ir_doc: '11.222.333/0001-81' }}); }})()""")
        pg.click('.nav [data-t="mais"]'); pg.click('text=Imposto de renda'); pg.wait_for_selector('#informeIR')
        t = pg.locator('#informeIR').inner_text()
        ok('90.000,00' in t and 'Recebido de pessoa física' in t, 'informe mostra rendimentos de pessoa física')
        e = pg.locator('#estimativaIR').inner_text()
        ok(('Pagar' in e or 'Restituir' in e) and 'Completa' in e and 'Simplificada' in e, 'estimativa do ajuste com completa x simplificada (%s)' % e.replace('\n', ' | '))
        pg.screenshot(path=f'{OUT}/01-informe.png', full_page=True)
        if JSPDF:
            with pg.expect_download(timeout=15000) as dl: pg.click('#btnPdfIR')
            cam = os.path.join(OUT, 'ir.pdf'); dl.value.save_as(cam)
            tx = subprocess.run(['pdftotext', '-layout', cam, '-'], capture_output=True, text=True).stdout
            ok('Rendimentos e imposto retido' in tx and '90.000,00' in tx and 'Estimativa do ajuste' in tx, 'PDF traz rendimentos, retido e estimativa')
        # verificar tabela: sem nuvem avisa; com nuvem mostra diferença e aplica
        pg.click('#btnVerificarIRPF'); pg.wait_for_timeout(200)
        ok('nuvem' in pg.locator('.folha').inner_text(), 'sem nuvem: avisa')
        pg.evaluate("""(function(){ var S = MFStore; S.meta.modo = 'nuvem'; S.configurado = function(){ return true; }; window._apl = null;
          var of = { ano: '2027', vigencia: '2027-01-01', fonte: 'Receita Federal', url: 'https://www.gov.br/receitafederal/pt-br/assuntos/meu-imposto-de-renda/tabelas/2027',
            mensal: { faixas: [{ ate: 2500, aliq: 0, deduzir: 0 }, { ate: 2900, aliq: 7.5, deduzir: 187.5 }, { ate: 3800, aliq: 15, deduzir: 405 }, { ate: 4700, aliq: 22.5, deduzir: 690 }, { ate: null, aliq: 27.5, deduzir: 925 }], dependente: 195, simplificado: 625 } };
          S.irpfVerificar = function () { return Promise.resolve(window._apl ? { lido: true, emDia: true, oficial: of, diferencas: [] } : { lido: true, emDia: false, oficial: of, diferencas: ['Tabela mensal: faixas diferentes', 'Dependente mensal: 189,59 → 195,00'] }); };
          S.irpfAplicar = function (o) { window._apl = o; return Promise.resolve({ gravadas: 1 }); }; S.sync = function () { return Promise.resolve(); };
          MFApp.A.abrirIrpfTabela({}); })()""")
        pg.wait_for_selector('#irpfDif')
        ok('Dependente mensal' in pg.locator('#irpfDif').inner_text(), 'mostra o que mudou')
        pg.screenshot(path=f'{OUT}/02-tabela-dif.png')
        pg.click('#btnAplicarIRPF'); pg.wait_for_selector('#irpfEmDia')
        ok(pg.evaluate("window._apl && window._apl.vigencia") == '2027-01-01', 'aplicar manda a tabela oficial para o servidor e depois fica em dia')
        # Selic automática no plano
        pg.evaluate("""MFStore.salvar('config', { id: 'selic', valor: JSON.stringify({ valor: 15, data: '2027-01-27', em: new Date().toISOString() }) }); MFApp.st.folha=null; MFApp.render()""")
        ok(pg.evaluate("MFEngine.taxaRef(MFStore.db)") == 15, 'taxa de referência segue a Selic')
        pg.evaluate("MFApp.A.editPlano()"); pg.wait_for_selector('#swSelic')
        ok('15' in pg.locator('.folha').inner_text() and pg.locator('#swSelic.on').count() == 1, 'plano mostra a Selic automática ligada')
        pg.click('#swSelic'); pg.fill('[data-f="taxa_ref_txt"]', '12'); pg.click('#btnSalvar'); pg.wait_for_timeout(200)
        ok(pg.evaluate("MFEngine.taxaRef(MFStore.db)") == 12, 'desligar a Selic automática usa a taxa digitada')
        b.close()
finally:
    srv.terminate()
erros = [e for e in erros if 'favicon' not in e and 'net::ERR' not in e]
ok(not erros, 'sem erros no console ' + ('' if not erros else str(erros[:5])))
print(f'\n{len(falhas)} falha(s)' if falhas else '\nTUDO OK'); sys.exit(1 if falhas else 0)
