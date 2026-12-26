# Extrato fictício no layout do app Santander (para os testes). Nada aqui é dado real.
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import A4
def gerar(caminho):
    c = canvas.Canvas(caminho, pagesize=A4); H = A4[1]
    def t(x, y, s, tam=9): c.setFont('Helvetica', tam); c.drawString(x, H - y, s)
    t(40, 40, 'EXTRATO DE CONTA', 14); t(40, 60, 'Agência: 0001 | Conta: 12.345678.9'); t(40, 72, 'Período: 27/11/2026 a 26/12/2026')
    for x, s in [(48, 'Saldo inicial'), (177, 'Entradas'), (306, 'Saídas'), (434, 'Saldo final')]: t(x, 92, s)
    for x, s in [(48, '-R$ 100,00'), (177, 'R$ 700,00'), (306, 'R$ 450,00'), (434, 'R$ 150,00')]: t(x, 104, s)
    t(40, 124, 'DETALHE DOS MOVIMENTOS', 11)
    y = 144
    blocos = [
        ('Quarta, 02 de dezembro de 2026', [('Pagamento cartao credito bce', '02/12/2026', '-R$ 300,00', 'R$ 150,00', '02/12 14:06 cartao visa'),
                                            ('Pix enviado', '02/12/2026', '-R$ 50,00', 'R$ 450,00', 'Farmacia sao joao')]),
        ('Terça, 01 de dezembro de 2026', [('Pix recebido', '01/12/2026', 'R$ 500,00', 'R$ 500,00', 'Bruna carolina nobre')]),
        ('Segunda, 30 de novembro de 2026', [('Dep dinheiro atm', '30/11/2026', 'R$ 200,00', 'R$ 0,00', ''),
                                             ('Pix enviado', '30/11/2026', '-R$ 100,00', '-R$ 200,00', 'Fulano de tal')])]
    for dia, movs in blocos:
        t(44, y, dia, 10); y += 16
        for desc, data, val, saldo, det in movs:
            t(112, y, desc); y += 10
            t(40, y, data); t(416, y, val); t(505, y, saldo); y += 10
            if det: t(112, y, det, 8); y += 10
            y += 6
    t(542, 820, '1/1'); c.save()
if __name__ == '__main__': gerar('/tmp/extrato_ficticio.pdf')
