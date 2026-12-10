#!/usr/bin/env python3
"""Gera um gráfico de pizza por pergunta da pesquisa (estilo Google Forms)."""
from PIL import Image, ImageDraw, ImageFont
import os

OUT = os.path.join(os.path.dirname(__file__), "img")
os.makedirs(OUT, exist_ok=True)
INK = (32, 36, 42); MUTED = (110, 118, 128); WHITE = (255, 255, 255)
PALETTE = [(66,133,244),(219,68,55),(244,180,0),(15,157,88),(171,71,188),
           (0,172,193),(255,112,67),(120,144,156),(158,157,36)]

def font(size, bold=False):
    paths = ["/System/Library/Fonts/Supplemental/Arial Bold.ttf" if bold else "/System/Library/Fonts/Supplemental/Arial.ttf",
             "/Library/Fonts/Arial.ttf", "/System/Library/Fonts/Helvetica.ttc"]
    for p in paths:
        if os.path.exists(p):
            try: return ImageFont.truetype(p, size)
            except Exception: pass
    return ImageFont.load_default()

def tsize(d, s, f):
    b = d.textbbox((0,0), s, font=f); return b[2]-b[0], b[3]-b[1]

def wrap(d, text, f, maxw):
    words = text.split(); lines=[]; cur=""
    for w in words:
        t = (cur+" "+w).strip()
        if tsize(d, t, f)[0] <= maxw: cur = t
        else:
            if cur: lines.append(cur)
            cur = w
    if cur: lines.append(cur)
    return lines

def pie(filename, question, data):
    W = 1500
    tmp = Image.new("RGB",(10,10)); td = ImageDraw.Draw(tmp)
    f_title = font(32, bold=True); f_leg = font(26); f_pct = font(26, bold=True)
    title_lines = wrap(td, question, f_title, W-80)
    title_h = len(title_lines)*44
    pie_d = 380
    rows = len(data); legend_h = rows*52
    body_h = max(pie_d, legend_h)
    H = 40 + title_h + 36 + body_h + 50
    img = Image.new("RGB",(W,H), WHITE); d = ImageDraw.Draw(img)
    y = 40
    for ln in title_lines:
        d.text((40,y), ln, font=f_title, fill=INK); y += 44
    y += 36
    # pizza
    total = sum(v for _,v in data) or 1
    px0, py0 = 70, y + (body_h-pie_d)//2
    box = (px0, py0, px0+pie_d, py0+pie_d)
    start = -90.0
    for i,(lab,val) in enumerate(data):
        ext = val/total*360.0
        col = PALETTE[i % len(PALETTE)]
        if ext > 0:
            d.pieslice(box, start, start+ext, fill=col, outline=WHITE, width=4)
        start += ext
    # legenda
    lx = px0 + pie_d + 80
    ly = y + (body_h-legend_h)//2
    for i,(lab,val) in enumerate(data):
        col = PALETTE[i % len(PALETTE)]
        cy = ly + i*52
        d.rounded_rectangle((lx, cy+4, lx+30, cy+34), radius=5, fill=col)
        d.text((lx+46, cy+2), lab, font=f_leg, fill=INK)
        d.text((lx+46, cy+2), "", font=f_leg, fill=INK)
        pct = f"{round(val)}%"
        pw,_ = tsize(d, pct, f_pct)
        d.text((W-50-pw, cy+2), pct, font=f_pct, fill=col)
    img.save(os.path.join(OUT, filename)); print("ok", filename)

QUESTIONS = [
 ("1. Em quais marketplaces você vende? (seleção múltipla)", [("Mercado Livre",85),("Shopee",70),("Amazon",30),("Magazine Luiza",25),("Outros",20)]),
 ("2. Há quanto tempo você vende online?", [("Menos de 1 ano",20),("De 1 a 3 anos",45),("Mais de 3 anos",35)]),
 ("3. Qual a média de pedidos por mês?", [("Até 100",30),("De 100 a 500",40),("De 500 a 1.000",20),("Mais de 1.000",10)]),
 ("4. Como você acompanha suas finanças por canal hoje?", [("Planilhas manuais",60),("Painel de cada marketplace",30),("Não acompanho de forma consolidada",10)]),
 ("5. Você sabe seu lucro líquido real por venda?", [("Sempre",15),("Às vezes",50),("Raramente ou nunca",35)]),
 ("6. Quanto tempo por semana gasta consolidando dados financeiros?", [("Menos de 1 hora",10),("De 1 a 3 horas",35),("De 3 a 6 horas",35),("Mais de 6 horas",20)]),
 ("7. Já teve divergência entre o valor vendido e o repassado?", [("Sim, frequentemente",40),("Sim, raramente",45),("Nunca ou não percebi",15)]),
 ("8. Qual a sua maior dificuldade na gestão financeira multicanal?", [("Saber o lucro real por canal",45),("Conciliar repasses dos marketplaces",25),("Consolidar dados de vários painéis",20),("Acompanhar taxas e comissões",10)]),
 ("9. O quanto a falta de clareza financeira atrapalha as decisões? (1 a 5)", [("Nota 2",5),("Nota 3",15),("Nota 4",40),("Nota 5",40)]),
 ("10. Usaria um painel único que mostra o lucro líquido por canal?", [("Sim, com certeza",70),("Talvez",25),("Não",5)]),
 ("11. Quanto você pagaria por mês por uma solução assim?", [("Até R$ 50",35),("De R$ 50 a R$ 150",45),("De R$ 150 a R$ 300",15),("Mais de R$ 300",5)]),
 ("12. Qual recurso seria mais valioso para você?", [("Lucro líquido por canal",40),("Conciliação automática de repasses",30),("Alertas de divergência",15),("Relatórios e exportação",15)]),
]
for i,(q,data) in enumerate(QUESTIONS, 1):
    pie(f"pergunta_{i:02d}.png", q, data)
print("Gráficos de pizza gerados em", OUT)
