import math
import random
import requests
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

FONTS_DIR = Path("fonts")

FONT_URLS = {
    "Pacifico-Regular.ttf": "https://raw.githubusercontent.com/google/fonts/main/ofl/pacifico/Pacifico-Regular.ttf",
    "Caveat-Bold.ttf": "https://raw.githubusercontent.com/google/fonts/main/ofl/caveat/static/Caveat-Bold.ttf",
    "Caveat-Regular.ttf": "https://raw.githubusercontent.com/google/fonts/main/ofl/caveat/static/Caveat-Regular.ttf",
}


def ensure_fonts():
    FONTS_DIR.mkdir(exist_ok=True)
    for fname, url in FONT_URLS.items():
        fpath = FONTS_DIR / fname
        if not fpath.exists():
            resp = requests.get(url, timeout=30)
            resp.raise_for_status()
            fpath.write_bytes(resp.content)


def load_font(name, size):
    try:
        return ImageFont.truetype(str(FONTS_DIR / name), size)
    except Exception:
        return ImageFont.load_default()


def paste_rotated_text(canvas: Image.Image, text: str, font,
                        center: tuple, angle: float,
                        fill=(255, 255, 255), stroke_w=0, stroke_fill=(0, 0, 0)):
    """Render text on a transparent layer, rotate it, and composite onto canvas."""
    tmp = ImageDraw.Draw(Image.new("RGBA", (1, 1)))
    bbox = tmp.textbbox((0, 0), text, font=font, stroke_width=stroke_w)
    tw = bbox[2] - bbox[0] + 4
    th = bbox[3] - bbox[1] + 4

    pad = max(stroke_w * 2, 4) + 12
    layer = Image.new("RGBA", (tw + pad * 2, th + pad * 2), (0, 0, 0, 0))
    ld = ImageDraw.Draw(layer)
    ld.text(
        (pad - bbox[0], pad - bbox[1]),
        text, font=font, fill=fill,
        stroke_width=stroke_w, stroke_fill=stroke_fill
    )

    rotated = layer.rotate(angle, expand=True, resample=Image.BICUBIC)

    cx, cy = int(center[0]), int(center[1])
    x = cx - rotated.width // 2
    y = cy - rotated.height // 2

    W, H = canvas.size
    sx1 = max(0, -x)
    sy1 = max(0, -y)
    sx2 = rotated.width - max(0, (x + rotated.width) - W)
    sy2 = rotated.height - max(0, (y + rotated.height) - H)
    dx = max(0, x)
    dy = max(0, y)

    if sx2 > sx1 and sy2 > sy1:
        cropped = rotated.crop((sx1, sy1, sx2, sy2))
        canvas.alpha_composite(cropped, dest=(dx, dy))


def draw_dashed_rect(draw, box, dash=20, gap=10, color=(255, 255, 255), width=3):
    x1, y1, x2, y2 = box
    for (sx, sy), (ex, ey), orient in [
        ((x1, y1), (x2, y1), "h"), ((x1, y2), (x2, y2), "h"),
        ((x1, y1), (x1, y2), "v"), ((x2, y1), (x2, y2), "v"),
    ]:
        if orient == "h":
            x = sx
            while x < ex:
                draw.line([(x, sy), (min(x + dash, ex), sy)], fill=color, width=width)
                x += dash + gap
        else:
            y = sy
            while y < ey:
                draw.line([(sx, y), (sx, min(y + dash, ey))], fill=color, width=width)
                y += dash + gap


def draw_flower_5petal(draw, cx, cy, size, petal_color):
    """5-petal rose-like flower."""
    r = int(size * 0.55)
    for i in range(5):
        a = math.radians(72 * i - 90)
        px = int(cx + math.cos(a) * size)
        py = int(cy + math.sin(a) * size)
        draw.ellipse([px - r, py - r, px + r, py + r], fill=petal_color)
    rc = int(size * 0.42)
    draw.ellipse([cx - rc, cy - rc, cx + rc, cy + rc], fill=(255, 220, 80))


def draw_daisy(draw, cx, cy, size, petal_color):
    """8-petal daisy flower."""
    r = int(size * 0.38)
    for i in range(8):
        a = math.radians(45 * i)
        px = int(cx + math.cos(a) * size)
        py = int(cy + math.sin(a) * size)
        draw.ellipse([px - r, py - r, px + r, py + r], fill=petal_color)
    rc = int(size * 0.38)
    draw.ellipse([cx - rc, cy - rc, cx + rc, cy + rc], fill=(255, 240, 100))


def draw_oval_bubble(draw, text, font, pos, bubble_color, text_color=(255, 255, 255), pad=14):
    """Draw text inside a hand-drawn oval outline."""
    bbox = draw.textbbox(pos, text, font=font)
    ox, oy = bbox[0] - pad, bbox[1] - pad
    ox2, oy2 = bbox[2] + pad, bbox[3] + pad
    draw.ellipse([ox, oy, ox2, oy2], outline=bubble_color, width=4)
    draw.text(pos, text, font=font, fill=text_color)


def draw_arrow(draw, start, end, color=(255, 255, 255), width=4):
    """Arrow with a slight bend and arrowhead."""
    sx, sy = start
    ex, ey = end
    mx = int((sx + ex) / 2) - 22
    my = int((sy + ey) / 2)
    points = [(sx, sy), (mx, my), (ex, ey)]
    for i in range(len(points) - 1):
        draw.line([points[i], points[i + 1]], fill=color, width=width)
    angle = math.atan2(ey - my, ex - mx)
    al = 20
    for da in [0.45, -0.45]:
        ax = int(ex - al * math.cos(angle + da))
        ay = int(ey - al * math.sin(angle + da))
        draw.line([(ex, ey), (ax, ay)], fill=color, width=width)


def scatter_flowers(draw, W, H, palette, seed=42):
    """Scatter decorative flowers around the edges."""
    rng = random.Random(seed)
    positions = []
    # Left column
    for y in range(340, 760, 105):
        positions.append((rng.randint(52, 108), y))
    # Right column
    for y in range(320, 740, 115):
        positions.append((rng.randint(W - 108, W - 52), y))
    # Bottom corners
    positions += [
        (rng.randint(140, 260), H - rng.randint(190, 280)),
        (rng.randint(W - 260, W - 140), H - rng.randint(190, 280)),
    ]

    for i, (bx, by) in enumerate(positions):
        x = bx + rng.randint(-10, 10)
        y = by + rng.randint(-10, 10)
        sz = rng.randint(13, 23)
        col = palette[i % len(palette)]
        if i % 3 == 0:
            draw_daisy(draw, x, y, sz, col)
        else:
            draw_flower_5petal(draw, x, y, sz, col)


# ──────────────────────────────────────────────────────────────────────────────
# MAIN GENERATOR
# ──────────────────────────────────────────────────────────────────────────────

VARIANT_CONFIG = {
    1: {
        "name": "Warm Aesthetic",
        "accent": (220, 165, 40),
        "flowers": [(255, 182, 193), (255, 255, 255), (255, 220, 150), (190, 210, 150), (200, 180, 230)],
        "side_text": "So amazing!",
    },
    2: {
        "name": "Minimal Modern",
        "accent": (160, 100, 210),
        "flowers": [(230, 190, 255), (255, 255, 255), (200, 220, 255), (255, 200, 230), (180, 230, 210)],
        "side_text": "Must have!",
    },
    3: {
        "name": "Bold & Energetic",
        "accent": (60, 190, 170),
        "flowers": [(150, 230, 200), (255, 230, 130), (255, 190, 140), (200, 230, 255), (255, 182, 193)],
        "side_text": "Game changer!",
    },
}


def generate_post(
    product_image: Image.Image,
    product_name: str,
    tagline: str,
    category: str = "Product",
    price: str = "",
    cta: str = "Link in bio",
    variant: int = 1,
) -> Image.Image:
    ensure_fonts()

    img = product_image.copy().convert("RGBA")
    img = img.resize((1080, 1080), Image.LANCZOS)
    W = H = 1080

    cfg = VARIANT_CONFIG.get(variant, VARIANT_CONFIG[1])
    accent = cfg["accent"]
    flowers = cfg["flowers"]
    side_text = cfg["side_text"]

    f_title  = load_font("Pacifico-Regular.ttf", 92)
    f_title2 = load_font("Pacifico-Regular.ttf", 66)
    f_bold   = load_font("Caveat-Bold.ttf", 56)
    f_reg    = load_font("Caveat-Regular.ttf", 46)
    f_sm     = load_font("Caveat-Regular.ttf", 36)

    # Split tagline into two lines
    words = tagline.split()
    mid = max(1, len(words) // 2)
    line1 = " ".join(words[:mid])
    line2 = " ".join(words[mid:]) if mid < len(words) else ""

    draw = ImageDraw.Draw(img)

    # ── Always scatter flowers around edges ──────────────────────────────────
    scatter_flowers(draw, W, H, flowers, seed=variant * 13)

    # ────────────────────────────────────────────────────────────────────────
    if variant == 1:
        # ── Variant 1 : Warm Aesthetic (closest to reference) ───────────────

        # Dashed white outline around centre product zone
        draw_dashed_rect(draw, [95, 175, W - 95, H - 135],
                         dash=22, gap=12, color=(255, 255, 255), width=4)

        # "it's" oval bubble — top-left
        draw_oval_bubble(draw, "it's", f_bold, (80, 112),
                         bubble_color=accent, text_color=(255, 255, 255))

        # Big tilted title — top-right
        paste_rotated_text(img, line1, f_title, (W // 2 + 115, 155), -8,
                           fill=(255, 255, 255), stroke_w=3, stroke_fill=(0, 0, 0))
        if line2:
            paste_rotated_text(img, line2, f_title, (W // 2 + 85, 272), -8,
                               fill=(255, 255, 255), stroke_w=3, stroke_fill=(0, 0, 0))

        # Product name + curvy arrow — bottom-left
        draw.text((128, H - 218), product_name, font=f_bold, fill=(255, 255, 255),
                  stroke_width=3, stroke_fill=(0, 0, 0))
        draw_arrow(draw, (220, H - 240), (300, H - 318),
                   color=(255, 255, 255), width=5)

        # Rotated side text — right edge
        paste_rotated_text(img, side_text, f_reg, (W - 44, H // 2 + 55), -90,
                           fill=(255, 255, 255), stroke_w=1, stroke_fill=(0, 0, 0))

        # Price (optional)
        if price:
            paste_rotated_text(img, f"${price}", f_bold, (W // 2 + 60, H - 92), 0,
                               fill=accent, stroke_w=2, stroke_fill=(0, 0, 0))

        # CTA
        cta_full = f">> {cta} <<"
        cta_bbox = draw.textbbox((0, 0), cta_full, font=f_sm)
        cw = cta_bbox[2] - cta_bbox[0]
        draw.text((W // 2 - cw // 2, H - 52), cta_full, font=f_sm,
                  fill=(255, 255, 255))

    # ────────────────────────────────────────────────────────────────────────
    elif variant == 2:
        # ── Variant 2 : Minimal / Modern ────────────────────────────────────

        # Double border frame
        draw.rectangle([38, 38, W - 38, H - 38], outline=(255, 255, 255), width=5)
        draw.rectangle([52, 52, W - 52, H - 52], outline=accent, width=2)

        # Category pill badge — top centre
        cat = f"#{category.lower().replace(' ', '')}"
        cat_bbox = draw.textbbox((0, 0), cat, font=f_sm)
        cw = cat_bbox[2] - cat_bbox[0]
        pill_layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
        pd = ImageDraw.Draw(pill_layer)
        pill_x = W // 2 - cw // 2 - 18
        pill_y = 62
        pd.rounded_rectangle(
            [pill_x, pill_y, pill_x + cw + 36, pill_y + 44],
            radius=22, fill=(*accent, 210)
        )
        img.alpha_composite(pill_layer)
        draw = ImageDraw.Draw(img)
        draw.text((pill_x + 18, pill_y + 5), cat, font=f_sm, fill=(255, 255, 255))

        # Centred title — upper area
        paste_rotated_text(img, tagline, f_title2, (W // 2, 158), 0,
                           fill=(255, 255, 255), stroke_w=3, stroke_fill=(0, 0, 0))

        # Product name — lower area
        paste_rotated_text(img, product_name, f_title2, (W // 2, H - 178), 0,
                           fill=(255, 255, 255), stroke_w=3, stroke_fill=(0, 0, 0))

        # Price
        if price:
            pr_bbox = draw.textbbox((0, 0), f"${price}", font=f_bold)
            pw = pr_bbox[2] - pr_bbox[0]
            draw.text((W // 2 - pw // 2, H - 115), f"${price}",
                      font=f_bold, fill=accent,
                      stroke_width=2, stroke_fill=(0, 0, 0))

        # CTA
        cta_full = f">> {cta} <<"
        cta_bbox = draw.textbbox((0, 0), cta_full, font=f_sm)
        cw2 = cta_bbox[2] - cta_bbox[0]
        draw.text((W // 2 - cw2 // 2, H - 62), cta_full, font=f_sm,
                  fill=(255, 255, 255))

        # Corner flower accents
        for cx2, cy2 in [(70, 70), (W - 70, 70), (70, H - 70), (W - 70, H - 70)]:
            draw_flower_5petal(draw, cx2, cy2, 22, flowers[0])

    # ────────────────────────────────────────────────────────────────────────
    elif variant == 3:
        # ── Variant 3 : Bold & Energetic ────────────────────────────────────

        # Accent-coloured dashed frame
        draw_dashed_rect(draw, [75, 128, W - 75, H - 108],
                         dash=32, gap=8, color=accent, width=5)

        # "NEW!" badge — top-right, tilted
        paste_rotated_text(img, "NEW!", f_bold, (W - 132, 78), 12,
                           fill=accent, stroke_w=3, stroke_fill=(0, 0, 0))

        # Bold title — top area
        paste_rotated_text(img, line1, f_title, (W // 2, 145), -5,
                           fill=(255, 255, 255), stroke_w=3, stroke_fill=(0, 0, 0))
        if line2:
            paste_rotated_text(img, line2, f_title, (W // 2, 262), -5,
                               fill=(255, 255, 255), stroke_w=3, stroke_fill=(0, 0, 0))

        # Product name — bottom
        paste_rotated_text(img, product_name, f_title2, (W // 2 - 50, H - 195), -3,
                           fill=(255, 255, 255), stroke_w=3, stroke_fill=(0, 0, 0))

        # Big accent arrow
        draw_arrow(draw, (460, H - 225), (580, H - 315), color=accent, width=7)

        # "Get yours now!" sub-line
        paste_rotated_text(img, "Get yours now!", f_reg, (W // 2, H - 118), -2,
                           fill=(255, 255, 255))

        # Price
        if price:
            paste_rotated_text(img, f"Only ${price}!", f_bold, (W - 195, H - 192), 5,
                               fill=accent, stroke_w=2, stroke_fill=(0, 0, 0))

        # CTA
        cta_full = f">> {cta} <<"
        cta_bbox = draw.textbbox((0, 0), cta_full, font=f_sm)
        cw = cta_bbox[2] - cta_bbox[0]
        draw.text((W // 2 - cw // 2, H - 62), cta_full, font=f_sm,
                  fill=(255, 255, 255))

    return img.convert("RGB")
