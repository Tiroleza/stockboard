#!/usr/bin/env python3
"""Gera os diagramas do documento StockBoard (Casos de Uso, MER, Arquitetura) em PNG."""
from PIL import Image, ImageDraw, ImageFont
import os

OUT = os.path.join(os.path.dirname(__file__), "img")
os.makedirs(OUT, exist_ok=True)

INK = (28, 32, 38); MUTED = (110, 118, 128); LINE = (90, 98, 108)
ACCENT = (37, 99, 84); ACCENT_FILL = (224, 240, 234)
BLUE = (40, 90, 150); BLUE_FILL = (223, 234, 246)
AMBER_FILL = (250, 240, 222); GREY_FILL = (244, 245, 247); WHITE = (255, 255, 255)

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

def text_size(draw, s, f):
    b = draw.textbbox((0, 0), s, font=f); return b[2] - b[0], b[3] - b[1]

def center_text(draw, box, lines, f, fill=INK, lh=1.35):
    x0, y0, x1, y1 = box
    sizes = [text_size(draw, ln, f) for ln in lines]
    total_h = sum(s[1] for s in sizes) * lh
    cy = (y0 + y1) / 2 - total_h / 2
    for ln, (w, h) in zip(lines, sizes):
        draw.text(((x0 + x1) / 2 - w / 2, cy), ln, font=f, fill=fill); cy += h * lh

def gen_usecase():
    W, H = 1700, 1180
    img = Image.new("RGB", (W, H), WHITE); d = ImageDraw.Draw(img)
    f_title = font(40, bold=True); f_uc = font(24); f_actor = font(24, bold=True)
    d.text((40, 30), "Diagrama de Casos de Uso — StockBoard", font=f_title, fill=INK)
    bx0, by0, bx1, by1 = 480, 120, 1240, 1140
    d.rounded_rectangle((bx0, by0, bx1, by1), radius=20, outline=ACCENT, width=4)
    d.text((bx0 + 24, by0 + 16), "StockBoard", font=f_actor, fill=ACCENT)
    use_cases = ["Autenticar-se (login/logout)", "Gerenciar conta (LGPD)", "Conectar marketplace",
        "Visualizar dashboard e KPIs", "Consultar pedidos", "Conciliar pagamentos",
        "Exportar relatórios", "Gerenciar organização e membros", "Configurar preferências/segurança"]
    n = len(use_cases); uc_x0, uc_x1 = bx0 + 70, bx1 - 70; top, bottom = by0 + 70, by1 - 50
    step = (bottom - top) / n; centers = []
    for i, uc in enumerate(use_cases):
        cy = top + step * i + step / 2
        ex0, ey0, ex1, ey1 = uc_x0, cy - 34, uc_x1, cy + 34
        d.ellipse((ex0, ey0, ex1, ey1), fill=ACCENT_FILL, outline=ACCENT, width=3)
        center_text(d, (ex0, ey0, ex1, ey1), [uc], f_uc, fill=INK); centers.append((ex0, ex1, cy))
    def actor(cx, cy, label_lines):
        r = 20
        d.ellipse((cx - r, cy - r, cx + r, cy + r), outline=INK, width=3)
        d.line((cx, cy + r, cx, cy + r + 46), fill=INK, width=3)
        d.line((cx - 34, cy + r + 18, cx + 34, cy + r + 18), fill=INK, width=3)
        d.line((cx, cy + r + 46, cx - 28, cy + r + 92), fill=INK, width=3)
        d.line((cx, cy + r + 46, cx + 28, cy + r + 92), fill=INK, width=3)
        ty = cy + r + 104
        for ln in label_lines:
            w, h = text_size(d, ln, f_actor); d.text((cx - w / 2, ty), ln, font=f_actor, fill=INK); ty += h * 1.3
    owner = (180, 360); assist = (180, 760); mkt = (1530, 560)
    actor(*owner, ["Sócio", "(Owner)"]); actor(*assist, ["Funcionário", "(Assistant)"]); actor(*mkt, ["Marketplace", "(ML / Shopee)"])
    def link(ax, ay, target, side="left"):
        ex0, ex1, cy = target; px = ex0 if side == "left" else ex1
        d.line((ax, ay, px, cy), fill=LINE, width=2)
    for c in centers: link(owner[0] + 40, owner[1] + 40, c, "left")
    for idx in [3, 4, 5, 6, 8]: link(assist[0] + 40, assist[1] + 40, centers[idx], "left")
    for idx in [2, 5]: link(mkt[0] - 40, mkt[1] + 40, centers[idx], "right")
    img.save(os.path.join(OUT, "usecase.png")); print("ok usecase.png")

def gen_mer():
    W, H = 1760, 1180
    img = Image.new("RGB", (W, H), WHITE); d = ImageDraw.Draw(img)
    f_title = font(40, bold=True); f_ent = font(24, bold=True); f_attr = font(19); f_card = font(20, bold=True)
    d.text((40, 30), "Modelo Entidade-Relacionamento (MER) — StockBoard", font=f_title, fill=INK)
    def entity(x, y, name, attrs, fill=BLUE_FILL, head=BLUE):
        name_w = text_size(d, name, f_ent)[0]
        attr_w = max((text_size(d, a, f_attr)[0] for a in attrs), default=0)
        w = max(250, name_w + 34, attr_w + 30); head_h = 44; row_h = 26
        h = head_h + row_h * len(attrs) + 12
        d.rounded_rectangle((x, y, x + w, y + h), radius=10, fill=WHITE, outline=head, width=3)
        d.rounded_rectangle((x, y, x + w, y + head_h), radius=10, fill=fill, outline=head, width=3)
        d.rectangle((x, y + head_h - 12, x + w, y + head_h), fill=fill)
        d.line((x, y + head_h, x + w, y + head_h), fill=head, width=3)
        tw, th = text_size(d, name, f_ent); d.text((x + w / 2 - tw / 2, y + 10), name, font=f_ent, fill=head)
        ay = y + head_h + 8
        for a in attrs: d.text((x + 14, ay), a, font=f_attr, fill=INK); ay += row_h
        return (x, y, x + w, y + h)
    tenant = entity(740, 110, "Tenant", ["PK id", "name", "created_at"], ACCENT_FILL, ACCENT)
    user = entity(360, 110, "User", ["PK id", "FK tenant_id", "email", "role", "password_hash"], ACCENT_FILL, ACCENT)
    conn = entity(1120, 110, "MarketplaceConnection", ["PK id", "FK tenant_id", "marketplace", "access_token", "last_sync_at"])
    order = entity(740, 470, "Order", ["PK id", "FK tenant_id", "marketplace", "status", "total_amount_cents"])
    item = entity(360, 470, "OrderItem", ["PK id", "FK order_id", "title", "quantity", "unit_price_cents"])
    payment = entity(1120, 470, "Payment", ["PK id", "FK tenant_id", "FK order_id", "amount_cents", "status"])
    fee = entity(740, 830, "Fee", ["PK id", "FK order_id", "type", "amount_cents"])
    audit = entity(1120, 830, "AuditLog", ["PK id", "FK tenant_id", "FK user_id", "action", "ip"])
    ecr = entity(360, 830, "EmailChangeRequest", ["PK id", "FK user_id", "new_email", "expires_at"])
    def mid_top(b): return ((b[0]+b[2])//2, b[1])
    def mid_bot(b): return ((b[0]+b[2])//2, b[3])
    def mid_l(b): return (b[0], (b[1]+b[3])//2)
    def mid_r(b): return (b[2], (b[1]+b[3])//2)
    def rel(p1, p2, c1, c2):
        d.line((p1[0], p1[1], p2[0], p2[1]), fill=LINE, width=2)
        d.text((p1[0]+6, p1[1]-6), c1, font=f_card, fill=ACCENT)
        d.text((p2[0]+6, p2[1]-6), c2, font=f_card, fill=ACCENT)
    rel(mid_l(tenant), mid_r(user), "1", "N")
    rel(mid_r(tenant), mid_l(conn), "1", "N")
    rel(mid_bot(tenant), mid_top(order), "1", "N")
    rel(mid_l(order), mid_r(item), "1", "N")
    rel(mid_r(order), mid_l(payment), "1", "N")
    rel(mid_bot(order), mid_top(fee), "1", "N")
    rel((order[2]-40, order[3]), mid_top(audit), "1", "N")
    ux, uy = user[0], (user[1]+user[3])//2; ex, ey = ecr[0], (ecr[1]+ecr[3])//2; margin_x = 315
    d.line([(ux, uy), (margin_x, uy), (margin_x, ey), (ex, ey)], fill=LINE, width=2)
    d.text((ux-24, uy-26), "1", font=f_card, fill=ACCENT); d.text((ex-24, ey-26), "1", font=f_card, fill=ACCENT)
    img.save(os.path.join(OUT, "mer.png")); print("ok mer.png")

def gen_arch():
    W, H = 1700, 1240
    img = Image.new("RGB", (W, H), WHITE); d = ImageDraw.Draw(img)
    f_title = font(40, bold=True); f_h = font(26, bold=True); f_b = font(21)
    d.text((40, 30), "Modelo Arquitetural — StockBoard (Clean Architecture)", font=f_title, fill=INK)
    def layer(box, title, items, fill, head):
        x0, y0, x1, y1 = box
        d.rounded_rectangle(box, radius=16, fill=fill, outline=head, width=3)
        d.text((x0+22, y0+16), title, font=f_h, fill=head)
        ty = y0+58
        for it in items: d.text((x0+30, ty), "• "+it, font=f_b, fill=INK); ty += 32
    layer((110, 110, 770, 330), "Frontend — Vite + React (SPA)",
          ["Páginas (Dashboard, Pedidos, Conexões, Settings)", "TanStack Query · Zustand · React Router", "shadcn/ui · Tailwind · Recharts"], BLUE_FILL, BLUE)
    d.line((440, 330, 440, 400), fill=LINE, width=4); d.polygon([(430, 396), (450, 396), (440, 414)], fill=LINE)
    d.text((460, 350), "HTTPS / REST  (/api/v1)", font=f_b, fill=MUTED)
    d.rounded_rectangle((110, 420, 1150, 1160), radius=18, outline=ACCENT, width=4)
    d.text((134, 432), "API — NestJS + Fastify", font=f_h, fill=ACCENT)
    layer((150, 490, 1110, 620), "Camada de Apresentação",
          ["Controllers REST · Guards (JWT, Roles) · Filtros de erro · Interceptor de auditoria"], GREY_FILL, MUTED)
    layer((150, 650, 1110, 820), "Camada de Domínio (Núcleo de Negócio)",
          ["Motor Financeiro: MarginService · ReconciliationService · KpiService", "Casos de uso · Tipos normalizados · Regras de negócio"], ACCENT_FILL, ACCENT)
    layer((150, 850, 1110, 1120), "Camada de Infraestrutura",
          ["Prisma (PostgreSQL) · Redis (cache/filas) · BullMQ (sync assíncrono)", "Adapters de Marketplace (padrão Plugin):", "   MercadoLivreAdapter · ShopeeAdapter · BaseAdapter · CircuitBreaker"], AMBER_FILL, (150, 110, 30))
    layer((1210, 490, 1620, 700), "APIs de Marketplace",
          ["Mercado Livre / Mercado Pago", "Shopee Open Platform", "(Amazon / Magalu — roadmap)"], GREY_FILL, MUTED)
    layer((1210, 740, 1620, 920), "Dados & Cache", ["PostgreSQL (Supabase + RLS)", "Upstash Redis"], BLUE_FILL, BLUE)
    d.line((1110, 980, 1210, 820), fill=LINE, width=3); d.polygon([(1198, 826), (1210, 808), (1212, 832)], fill=LINE)
    img.save(os.path.join(OUT, "arquitetura.png")); print("ok arquitetura.png")

gen_usecase(); gen_mer(); gen_arch()
print("Diagramas gerados em", OUT)
