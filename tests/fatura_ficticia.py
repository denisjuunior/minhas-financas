# Gera uma fatura FICTÍCIA no formato do Mercado Pago (para o teste da tela de importação). Nenhum dado real.
import sys
from reportlab.pdfgen import canvas
def gerar(caminho):
    W, H = 595, 842
    c = canvas.Canvas(caminho, pagesize=(W, H))
    def t(x, y, s, tam=9): c.setFont('Helvetica', tam); c.drawString(x, H - y, s)
    t(42, 60, 'Mercado Pago'); t(432, 66, 'Vencimento: 04/12/2026')
    t(42, 237, '04/11'); t(94, 237, 'Pagamento da fatura de novembro/2026'); t(509, 237, 'R$ 587,51')
    t(42, 269, '13/11'); t(94, 269, 'Reembolso MERCADOLIVRE*MERCADOLIVRE'); t(517, 269, 'R$ 3,00')
    t(42, 319, 'Cartão Visa [************1234]')
    t(42, 400, '16/10'); t(94, 400, 'MP*ELITE'); t(397, 400, 'Parcela 2 de 5'); t(508, 400, 'R$ 103,00')
    t(42, 432, '30/10'); t(94, 432, 'AUTO POSTO CHINAO'); t(511, 432, 'R$ 199,25')
    t(42, 592, '28/11'); t(94, 592, 'OPENAI *CHATGPT SUBSCR'); t(515, 592, 'R$ 41,39')
    t(94, 624, 'BRL 0 = USD 1 = R$ 0'); t(506, 624, 'BRL 39.99')
    t(335, 700, 'Total'); t(488, 700, 'R$ 340,64')
    c.showPage(); c.save()
if __name__ == '__main__': gerar(sys.argv[1])
