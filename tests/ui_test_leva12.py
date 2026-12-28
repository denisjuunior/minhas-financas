# Playwright — Leva 12: recorrente dividida em itens e quitada no cartão.
import os, sys, re
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'ui_test_leva11.py')).read().split('try:\n')[0].replace("PORTA = '8790'", "PORTA = '8791'"))
try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--no-sandbox'])
        ctx = b.new_context(viewport={'width': 390, 'height': 844}, locale='pt-BR')
        for h in ['fonts.googleapis.com', 'fonts.gstatic.com', 'accounts.google.com']: ctx.route(f'**/{h}/**', lambda r: r.abort())
        pg = ctx.new_page(); pg.on('pageerror', lambda e: erros.append(str(e)))
        pg.goto(f'http://localhost:{PORTA}/index.html'); pg.click('text=Experimentar só neste aparelho'); pg.wait_for_selector('#sobra')
        pg.evaluate("(function(){ MFStore.salvar('cartoes', { id: 'cX', nome: 'Cartão Exemplo', dia_fechamento: 1, dia_vencimento: 10 }); })()")
        pg.click('.nav [data-t="cartoes"]'); pg.click('#abasBancos [data-v="recorrentes"]'); pg.click('[data-a="novaRecorrente"]')
        pg.fill('[data-f="nome"]', 'Operadora'); pg.click('#ondeRec [data-v="b:"]'); pg.click('[data-a="addItemRec"]'); pg.click('[data-a="addItemRec"]')
        for i, (n, v) in enumerate([('Celular', '90,00'), ('Internet', '120,00'), ('TV', '80,00')]):
            pg.fill(f'[data-ritem="{i}"][data-rk="nome"]', n); pg.fill(f'[data-ritem="{i}"][data-rk="valor_txt"]', v)
        ok('290,00' in pg.locator('#somaItens').inner_text(), 'soma dos itens aparece')
        pg.screenshot(path=f'{OUT}/l12-itens.png', full_page=True)
        pg.click('#btnSalvar'); pg.wait_for_timeout(300)
        r = pg.evaluate("(function(){ var r = MFStore.db.recorrentes[0]; return [r.valor, JSON.parse(r.itens).length, r.cobranca]; })()")
        ok(r == [290, 3, 'boleto'], 'recorrente salva com 3 itens (%s)' % r)
        ok(pg.evaluate("(function(){ var l = MFEngine.contasAPagar(MFStore.db, MFEngine.hojeISO(), 45); return l.length > 0 && !!l[0].itens; })()"), 'a conta a pagar leva os itens')
        pg.evaluate("(function(){ var S = MFStore, h = MFEngine.hojeISO(); S.salvar('pessoas', { id: 'pe1', nome: 'Pessoa Exemplo' }); S.salvar('pessoa_lanc', { id: 'l1', pessoa_id: 'pe1', data: h, tipo: 'emprestei', valor: 1240 }); S.salvar('capturas', { id: 'px', recebida_em: new Date().toISOString(), texto: 'PIX recebido', valor: 1240, tipo: 'pix_recebido', banco: 'Santander', status: 'pendente' }); })()")
        pg.click('.nav [data-t="mes"]'); pg.wait_for_selector('#avisoCaixa .alerta-pisca')
        pg.click('#avisoCaixa'); pg.click('[data-a="capMePagou"]'); pg.click('#quemPagou [data-v="pe1"]'); pg.click('#btnSalvar'); pg.wait_for_timeout(300)
        r = pg.evaluate("(function(){ var d = MFEngine.devedores(MFStore.db, MFEngine.hojeISO()).find(function(x){return x.pessoa.id==='pe1'}); return [d.total, (MFStore.db.receitas||[]).length, MFStore.db.capturas.find(function(x){return x.id==='px'}).status]; })()")
        ok(r == [0, 0, 'lancado'], 'Pix recebido dá baixa na dívida, sem virar receita (%s)' % r)
        b.close()
finally:
    srv.terminate()
ok(not erros, 'sem erros ' + str(erros[:3]))
print(f'\n{len(falhas)} falha(s)' if falhas else '\nTUDO OK'); sys.exit(1 if falhas else 0)
