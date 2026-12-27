# Teste no navegador (Playwright) — Leva 7.1: últimos lançamentos (cancelar) e desfazer importação (fatura e extrato, com saldo da conta).
import subprocess, time, sys, os, shutil, tempfile
from playwright.sync_api import sync_playwright
AQUI = os.path.dirname(os.path.abspath(__file__))
DOCS = os.path.join(tempfile.mkdtemp(), 'docs'); shutil.copytree(os.path.join(AQUI, '..', 'docs'), DOCS)
open(os.path.join(DOCS, 'config.js'), 'w').write("window.MF_CONFIG = { API_URL: '', CLIENT_ID: '', NOME: 'Denilson' };")
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(tempfile.gettempdir(), 'mf_shots71'); os.makedirs(OUT, exist_ok=True)
PORTA = '8783'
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
        pg.evaluate("""(function(){ var S = MFStore, h = MFEngine.hojeISO(), t = Date.now(), id = function (p, d) { return p + '_' + (t - d * 60000).toString(36) + 'abc'; };
          S.salvar('cartoes', { id: 'cV', nome: 'Visa Exemplo', dia_fechamento: 1, dia_vencimento: 20 });
          S.salvar('contas', { id: 'cc', banco: 'Banco Exemplo', saldo: 1500, saldo_em: h, tipo: 'corrente', moeda: 'BRL' });
          S.salvar('pessoas', { id: 'pj', nome: 'João Exemplo' });
          // importação de fatura (há 50 min) com 2 compras
          S.salvar('importacoes', { id: id('im', 50), cartao_id: 'cV', mes: h.slice(0, 7), banco: 'Banco Exemplo', linhas: 2, novas: 2 });
          var imF = S.db.importacoes[0].id;
          S.salvar('compras', { id: id('co', 50), data: h, descricao: 'MERCADO IMPORTADO', valor: 100, parcelas: 1, cartao_id: 'cV', importacao_id: imF });
          S.salvar('compras', { id: id('co', 49), data: h, descricao: 'FARMACIA IMPORTADA', valor: 40, parcelas: 1, cartao_id: 'cV', importacao_id: imF });
          // extrato (há 20 min): pagou a fatura e recebeu do João; saldo antes 1000
          S.salvar('faturas', { id: 'cV|' + MFEngine.mesAdd(h.slice(0, 7), -1), cartao_id: 'cV', mes: MFEngine.mesAdd(h.slice(0, 7), -1), paga: true, pago_valor: 300, pago_em: h });
          S.salvar('pessoa_lanc', { id: 'pl1', pessoa_id: 'pj', data: h, tipo: 'recebi', valor: 50, conta_id: 'cc', obs: 'pix · extrato' });
          S.salvar('importacoes', { id: id('im', 20), cartao_id: '', conta_id: 'cc', mes: h.slice(0, 7), banco: 'Banco Exemplo · extrato', linhas: 2, novas: 2,
            antes: JSON.stringify({ conta_id: 'cc', saldo: 1000, saldo_em: '2026-01-01', negativo_desde: '', saldos_moedas: '' }) });
          var imE = S.db.importacoes[1].id;
          S.salvar('movimentos', { id: id('mv', 20), conta_id: 'cc', data: h, descricao: 'PAGTO FATURA', valor: -300, tipo: 'fatura', cartao_id: 'cV', fatura_mes: MFEngine.mesAdd(h.slice(0, 7), -1), importacao_id: imE });
          S.salvar('movimentos', { id: id('mv', 19), conta_id: 'cc', data: h, descricao: 'PIX JOAO', valor: 50, tipo: 'pessoa', pessoa_id: 'pj', lanc_id: 'pl1', importacao_id: imE });
          // lançada à mão agora
          S.salvar('compras', { id: id('co', 1), data: h, descricao: 'Padaria à mão', valor: 12.5, parcelas: 1, cartao_id: 'cV' });
          S.salvar('receitas', { id: id('re', 5), data: h, descricao: 'Honorários Exemplo', valor: 800, parte_pct: 100 }); })()""")
        pg.click('.nav [data-t="mais"]'); pg.click('#maisUltimos'); pg.wait_for_selector('#listaUltimos')
        itens = pg.evaluate("Array.from(document.querySelectorAll('#listaUltimos .ult-item .n')).map(function(e){return e.innerText})")
        ok(itens[:2] == ['Padaria à mão', 'Honorários Exemplo'], 'do mais recente para o mais antigo (%s)' % itens)
        ok('João Exemplo' not in itens, 'o "recebi do João" do extrato não aparece duplicado (já está no movimento)')
        ok(pg.locator('#listaImportacoes .imp-item').count() == 2, 'mostra as 2 importações')
        pg.screenshot(path=f'{OUT}/01-ultimos.png', full_page=True)
        pg.click('#filtrosUltimos [data-v="importado"]'); pg.wait_for_timeout(100)
        ok(pg.locator('#listaUltimos .ult-item').count() == 4, 'filtro Importados (4)')
        pg.click('#filtrosUltimos [data-v="manual"]'); pg.wait_for_timeout(100)
        ok(pg.locator('#listaUltimos .ult-item').count() == 2, 'filtro Lançados à mão (2)')
        # cancelar a padaria (dois toques)
        pg.click('.ult-item:has-text("Padaria à mão") [data-a="cancelarLanc"]'); pg.wait_for_timeout(80)
        ok(pg.evaluate("MFStore.db.compras.filter(function(k){return k.descricao==='Padaria à mão'})[0].excluido") is not True, '1º toque só pede confirmação')
        pg.click('.ult-item:has-text("Padaria à mão") [data-a="cancelarLanc"]'); pg.wait_for_timeout(120)
        ok(pg.evaluate("MFStore.db.compras.filter(function(k){return k.descricao==='Padaria à mão'})[0].excluido") is True and pg.locator('.ult-item:has-text("Padaria à mão")').count() == 0, 'lançamento cancelado')
        pg.click('#filtrosUltimos [data-v=""]'); pg.wait_for_timeout(80)
        # desfazer a importação da fatura
        pg.click('#listaImportacoes .imp-item:has-text("Visa Exemplo") [data-a="desfazerImportacao"]'); pg.click('#listaImportacoes .imp-item:has-text("Visa Exemplo") [data-a="desfazerImportacao"]'); pg.wait_for_timeout(150)
        ok(pg.evaluate("MFStore.db.compras.filter(function(k){return /IMPORTAD/.test(k.descricao) && !k.excluido}).length") == 0, 'desfazer fatura: as 2 compras importadas saíram')
        ok('desfeita' in pg.locator('#listaImportacoes .imp-item:has-text("Visa Exemplo")').inner_text(), 'importação marcada como desfeita')
        # desfazer o extrato: movimentos, recebimento do João, fatura volta a "não paga" e o saldo volta
        pg.click('#listaImportacoes .imp-item:has-text("extrato") [data-a="desfazerImportacao"]'); pg.click('#listaImportacoes .imp-item:has-text("extrato") [data-a="desfazerImportacao"]'); pg.wait_for_timeout(150)
        r = pg.evaluate("""(function(){ var S = MFStore.db, h = MFEngine.hojeISO(), m = MFEngine.mesAdd(h.slice(0,7), -1);
          return { movs: S.movimentos.filter(function(x){return !x.excluido}).length, pl: S.pessoa_lanc.filter(function(x){return x.id==='pl1'})[0].excluido,
            paga: S.faturas.filter(function(f){return f.id==='cV|'+m})[0].paga, saldo: S.contas[0].saldo, saldo_em: S.contas[0].saldo_em }; })()""")
        ok(r['movs'] == 0 and r['pl'] is True and r['paga'] is False and r['saldo'] == 1000 and r['saldo_em'] == '2026-01-01', 'desfazer extrato: tudo volta, inclusive o saldo (%s)' % r)
        pg.screenshot(path=f'{OUT}/02-desfeitas.png', full_page=True)
        # também no Lançar
        pg.click('.nav .mais'); pg.wait_for_timeout(150)
        ok(pg.locator('.folha #opUltimos').count() == 1, 'Lançar tem o atalho Últimos lançamentos')
        b.close()
finally:
    srv.terminate()
erros = [e for e in erros if 'favicon' not in e and 'net::ERR' not in e]
ok(not erros, 'sem erros no console ' + ('' if not erros else str(erros[:5])))
print(f'\n{len(falhas)} falha(s)' if falhas else '\nTUDO OK'); sys.exit(1 if falhas else 0)
