# Teste no navegador (Playwright) — Leva 7: vários usuários. Servidor simulado (uma "planilha" por e-mail):
# o dono inclui um amigo; o amigo entra no mesmo aparelho e não vê nem envia nada do dono; partes do Milhas somem para ele.
import subprocess, time, sys, os, shutil, tempfile, json
from playwright.sync_api import sync_playwright
AQUI = os.path.dirname(os.path.abspath(__file__))
DOCS = os.path.join(tempfile.mkdtemp(), 'docs'); shutil.copytree(os.path.join(AQUI, '..', 'docs'), DOCS)
API = 'https://api.exemplo.test/exec'
open(os.path.join(DOCS, 'config.js'), 'w').write("window.MF_CONFIG = { API_URL: '%s', CLIENT_ID: 'teste.apps.googleusercontent.com', NOME: 'Denilson' };" % API)
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(tempfile.gettempdir(), 'mf_shots7'); os.makedirs(OUT, exist_ok=True)
PORTA = '8790'
srv = subprocess.Popen([sys.executable, '-m', 'http.server', PORTA, '-d', DOCS], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
erros, falhas = [], []
def ok(c, m):
    if not c: falhas.append(m); print('FALHOU:', m)
    else: print('ok -', m)
# ---- servidor simulado
DONO, AMIGO = 'dono@exemplo.com', 'amigo@exemplo.com'
planilhas = {DONO: {'cartoes': [{'id': 'c_dono', 'nome': 'Cartão do Dono', 'dia_fechamento': 1, 'dia_vencimento': 10, 'atualizado_em': '2026-12-01T00:00:00Z'}]}}
usuarios = {}
recebidos = []
def tok_email(tok): return tok.split('|')[1] if tok and '|' in tok else ''
def responder(route):
    req = json.loads(route.request.post_data or '{}'); em = tok_email(req.get('token')); ac = req.get('acao')
    dono = em == DONO
    if em != DONO and not (em in usuarios and usuarios[em]['ativo']):
        return route.fulfill(status=200, content_type='application/json', body=json.dumps({'ok': False, 'erro': 'sem_permissao', 'mensagem': 'sem acesso', 'versao': '1.18.0'}))
    conta = {'email': em, 'dono': dono, 'principal': dono, 'nome': '' if dono else usuarios[em]['nome']}
    r = {'ok': True, 'versao': '1.18.0', 'agora': '2026-12-27T12:00:00Z', 'conta': conta}
    pl = planilhas.setdefault(em, {})
    if ac == 'pull': r['dados'] = {t: list(v) for t, v in pl.items()}
    elif ac == 'push':
        for op in req.get('ops', []):
            recebidos.append((em, op['tabela'], op['registro']['id']))
            l = pl.setdefault(op['tabela'], []); l[:] = [x for x in l if x['id'] != op['registro']['id']] + [op['registro']]
    elif ac == 'usuarios':
        if not dono: r = {'ok': False, 'erro': 'sem_permissao', 'mensagem': 'só o dono', 'versao': '1.18.0'}
        else: r['usuarios'] = [dict(email=e, **u) for e, u in sorted(usuarios.items())]
    elif ac == 'usuario_salvar':
        if not dono: r = {'ok': False, 'erro': 'sem_permissao', 'mensagem': 'só o dono', 'versao': '1.18.0'}
        else:
            e = req['email']; u = usuarios.setdefault(e, {'nome': req.get('nome', ''), 'ativo': True, 'ultimo_acesso': ''})
            if 'ativo' in req: u['ativo'] = req['ativo']
            r['usuarios'] = [dict(email=k, **v) for k, v in sorted(usuarios.items())]
    elif ac in ('milhas_sync', 'milhas_cartoes'):
        r = {'ok': False, 'erro': 'sem_milhas', 'mensagem': 'x', 'versao': '1.18.0'} if not dono else dict(r, enviados=0, cartoes=[])
    elif ac == 'cotacoes': r['cotacoes'] = {}
    return route.fulfill(status=200, content_type='application/json', body=json.dumps(r))
def entrar(pg, email):
    pg.evaluate("(function(e){ localStorage.setItem('mf_token', 'tk|' + e); localStorage.setItem('mf_exp', String(Date.now() + 36e5)); localStorage.setItem('mf_email', e); })('%s')" % email)
try:
    with sync_playwright() as p:
        exe = '/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None
        b = p.chromium.launch(**({'executable_path': exe} if exe else {}), args=['--no-sandbox'])
        ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, locale='pt-BR')
        for h in ['fonts.googleapis.com', 'fonts.gstatic.com', 'accounts.google.com']: ctx.route(f'**/{h}/**', lambda r: r.abort())
        ctx.route(API + '*', responder)
        pg = ctx.new_page()
        pg.on('console', lambda m: erros.append(m.text) if m.type == 'error' else None); pg.on('pageerror', lambda e: erros.append(str(e)))
        pg.goto(f'http://localhost:{PORTA}/index.html'); entrar(pg, DONO); pg.reload(); pg.wait_for_timeout(1500)
        ok(pg.evaluate("MFStore.db.cartoes.map(function(c){return c.id}).join()") == 'c_dono', 'dono vê os dados dele')
        ok(pg.evaluate("MFStore.ehDono()") is True, 'servidor diz que é o dono')
        # incluir o amigo
        pg.click('.nav [data-t="mais"]'); pg.wait_for_selector('#btnNovoUsuario')
        pg.click('#btnNovoUsuario'); pg.fill('#f_nome', 'Amigo Exemplo'); pg.fill('#f_email', AMIGO)
        pg.screenshot(path=f'{OUT}/01-novo-usuario.png', full_page=True)
        pg.click('#btnSalvar'); pg.wait_for_timeout(500)
        ok(AMIGO in usuarios and 'Amigo Exemplo' in pg.locator('#listaUsuarios').inner_text(), 'amigo incluído e aparece na lista')
        pg.screenshot(path=f'{OUT}/02-usuarios.png', full_page=True)
        # o dono deixa uma alteração local e sai; o amigo entra no mesmo aparelho
        pg.evaluate("MFStore.salvar('cartoes', { id: 'c_dono2', nome: 'Outro do Dono', dia_fechamento: 2, dia_vencimento: 12 })"); pg.wait_for_timeout(1500)
        recebidos.clear()
        entrar(pg, AMIGO); pg.reload(); pg.wait_for_timeout(1800)
        ok(pg.evaluate("MFStore.db.cartoes.length") == 0, 'amigo não vê os cartões do dono (aparelho limpo ao trocar de conta)')
        ok(not any(e == AMIGO and t == 'cartoes' and i.startswith('c_dono') for e, t, i in recebidos), 'nada do dono foi enviado para a planilha do amigo')
        ok(pg.evaluate("MFStore.ehPrincipal()") is False and pg.evaluate("MFStore.ehDono()") is False, 'amigo não é conta principal nem dono')
        pg.click('.nav [data-t="mais"]'); pg.wait_for_timeout(300)
        ok(pg.locator('#secaoUsuarios').count() == 0, 'amigo não vê a seção Usuários')
        ok('Amigo Exemplo' in pg.locator('#contaUsuario').inner_text(), 'Mais mostra "Conta de Amigo Exemplo"')
        pg.screenshot(path=f'{OUT}/03-mais-amigo.png', full_page=True)
        pg.click('.nav [data-t="cartoes"]'); pg.click('#abasBancos [data-v="cartoes"]'); pg.wait_for_timeout(200)
        ok(pg.locator('[data-a="trazerMilhas"]').count() == 0, 'amigo não vê "Trazer do Minhas Milhas"')
        pg.evaluate("MFStore.salvar('cartoes', { id: 'c_amigo', nome: 'Cartão do Amigo', dia_fechamento: 5, dia_vencimento: 15 })"); pg.wait_for_timeout(1500)
        ok([x['id'] for x in planilhas[AMIGO].get('cartoes', [])] == ['c_amigo'] and 'c_amigo' not in [x['id'] for x in planilhas[DONO]['cartoes']], 'cartão do amigo vai só para a planilha dele')
        # dono volta: vê só os dele (e o que tinha ficado pendente já tinha ido antes)
        entrar(pg, DONO); pg.reload(); pg.wait_for_timeout(1800)
        ids = pg.evaluate("MFStore.db.cartoes.map(function(c){return c.id}).sort().join()")
        ok(ids == 'c_dono,c_dono2', 'dono de volta vê só os dele (%s)' % ids)
        # bloquear
        pg.click('.nav [data-t="mais"]'); pg.wait_for_selector('#listaUsuarios')
        pg.click('#listaUsuarios .linha'); pg.click('#btnAtivo'); pg.wait_for_timeout(400)
        ok(usuarios[AMIGO]['ativo'] is False and 'bloqueado' in pg.locator('#listaUsuarios').inner_text(), 'dono bloqueia o amigo')
        b.close()
finally:
    srv.terminate()
erros = [e for e in erros if 'favicon' not in e and 'net::ERR' not in e and 'Failed to load resource' not in e]
ok(not erros, 'sem erros no console ' + ('' if not erros else str(erros[:5])))
print(f'\n{len(falhas)} falha(s)' if falhas else '\nTUDO OK'); sys.exit(1 if falhas else 0)
