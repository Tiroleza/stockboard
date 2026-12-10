#!/usr/bin/env python3
"""Gera gráficos de resultados da pesquisa de campo do StockBoard (n=20)."""
from PIL import Image, ImageDraw, ImageFont
import os

OUT = os.path.join(os.path.dirname(__file__), "img")
os.makedirs(OUT, exist_ok=True)
INK = (28, 32, 38); MUTED = (110, 118, 128); ACCENT = (37, 99, 84); ACCENT2 = (60, 140, 110)
TRACK = (232, 236, 240); WHITE = (255, 255, 255)

def font(size, bold=False):
    paths = [
        "/System/Library/Fonts/Supplemental/Arial Bold.ttf" if bold else "/System/Library/Fonts/Supplemental/Arial.ttf",
        "/Library/Fonts/Arial.ttf", "/System/Library/Fonts/Helvetica.ttc",
    ]
    for p in paths:
        if os.path.exists(p):
            try: return ImageFont.truetype(p, size)
            except Exception: pass
    return ImageFont.load_default()

def tw(d, s, f):
    b = d.textbbox((0, 0), s, font=f); return b[2] - b[0], b[3] - b[1]

def hbar_chart(filename, title, data, color=ACCENT):
    W = 1500; top = 110; row_h = 78
    H = top + row_h * len(data) + 50
    img = Image.new("RGB", (W, H), WHITE)
    d = ImageDraw.Draw(img)
    f_title = font(34, bold=True); f_lab = font(24); f_val = font(24, bold=True)
    d.text((40, 34), title, font=f_title, fill=INK)
    label_w = 560; bx0 = label_w + 60; bx1 = W - 110; maxw = bx1 - bx0
    for i, (lab, pct) in enumerate(data):
        cy = top + i * row_h + row_h // 2
        lw, lh = tw(d, lab, f_lab)
        d.text((40, cy - lh // 2), lab, font=f_lab, fill=INK)
        d.rounded_rectangle((bx0, cy - 20, bx1, cy + 20), radius=10, fill=TRACK)
        bw = int(maxw * pct / 100)
        if bw > 0:
            d.rounded_rectangle((bx0, cy - 20, bx0 + max(bw, 20), cy + 20), radius=10, fill=color)
        d.text((bx0 + max(bw, 20) + 14, cy - 16), f"{pct}%", font=f_val, fill=ACCENT)
    img.save(os.path.join(OUT, filename)); print("ok", filename)

hbar_chart("pesquisa_dores.png",
    "Maior dificuldade na gestão financeira multicanal (n=20)",
    [("Saber o lucro real por canal", 45),
     ("Conciliar repasses dos marketplaces", 25),
     ("Consolidar dados de vários painéis", 20),
     ("Acompanhar taxas e comissões", 10)])

hbar_chart("pesquisa_adesao.png",
    "Conhece o lucro líquido real por venda? / Usaria um painel único?",
    [("Sabe o lucro real sempre", 15),
     ("Sabe o lucro real às vezes", 50),
     ("Raramente sabe o lucro real", 35),
     ("Usaria um painel unificado (sim)", 70)],
    color=ACCENT2)
print("Gráficos da pesquisa gerados em", OUT)
