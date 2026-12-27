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
        ('Terça, 01 de dezembro de 2026', [('Pix recebido', '01/12/2026', 'R$ 500,00', 'R$ 500,00', 'Maria exemplo silva')]),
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

def gerar_wise(caminho):
    """Extrato fictício da Wise em libras, no layout real (mais novo primeiro)."""
    c = canvas.Canvas(caminho, pagesize=A4); H = A4[1]
    def t(x, y, s, tam=9): c.setFont('Helvetica', tam); c.drawString(x, H - y, s)
    t(42, 40, 'Wise Payments Ltd.'); t(42, 190, 'Extrato em GBP', 14)
    t(42, 204, '1 de dezembro de 2026 [GMT-03:00] - 27 de dezembro de 2026 [GMT-03:00]')
    t(44, 259, 'Titular da Conta'); t(303, 259, 'Número da conta'); t(44, 276, 'Fulano'); t(303, 276, '11223344')
    t(44, 378, 'GBP em 27 de dezembro de 2026 [GMT-03:00]'); t(504, 378, '59,13 GBP')
    t(44, 392, 'Devoluções desde o início'); t(517, 392, '2,73 GBP')
    t(42, 445, 'Descrição'); t(391, 445, 'Entrada'); t(467, 445, 'Saída'); t(537, 445, 'Valor')
    t(42, 469, 'Pagamento para Loja Londres'); t(468, 469, '-10,00'); t(534, 469, '56,40')
    t(42, 482, '5 de dezembro de 2026 | Transação: CARD-1', 8)
    t(42, 510, 'Tarifa de serviços dos Investimentos de GBP'); t(468, 510, '-0,02'); t(534, 510, '66,40')
    t(42, 523, '2 de dezembro de 2026 | Transação: ACCRUAL-1', 8)
    t(44, 600, 'Ativo'); t(81, 600, 'Empresa de investimento'); c.save()

def gerar_bolao(caminho):
    """Extrato fictício (layout do app Santander) com um bolão: 3 PIX de R$ 15 da galera e o jogo de R$ 60 na lotérica."""
    c = canvas.Canvas(caminho, pagesize=A4); H = A4[1]
    def t(x, y, s, tam=9): c.setFont('Helvetica', tam); c.drawString(x, H - y, s)
    t(40, 40, 'EXTRATO DE CONTA', 14); t(40, 60, 'Agência: 0001 | Conta: 12.345678.9'); t(40, 72, 'Período: 01/12/2026 a 20/12/2026')
    for x, s in [(48, 'Saldo inicial'), (177, 'Entradas'), (306, 'Saídas'), (434, 'Saldo final')]: t(x, 92, s)
    for x, s in [(48, 'R$ 100,00'), (177, 'R$ 45,00'), (306, 'R$ 60,00'), (434, 'R$ 85,00')]: t(x, 104, s)
    t(40, 124, 'DETALHE DOS MOVIMENTOS', 11)
    movs = [('Pix enviado', '18/12/2026', '-R$ 60,00', 'R$ 85,00', 'Loterica exemplo'),
            ('Pix recebido', '17/12/2026', 'R$ 15,00', 'R$ 145,00', 'Caio exemplo'),
            ('Pix recebido', '16/12/2026', 'R$ 15,00', 'R$ 130,00', 'Beto exemplo'),
            ('Pix recebido', '16/12/2026', 'R$ 15,00', 'R$ 115,00', 'Ana exemplo')]
    y = 144
    for desc, data, val, saldo, det in movs:
        t(44, y, 'Dia ' + data, 10); y += 16
        t(112, y, desc); y += 10; t(40, y, data); t(416, y, val); t(505, y, saldo); y += 10; t(112, y, det, 8); y += 16
    t(542, 820, '1/1'); c.save()
