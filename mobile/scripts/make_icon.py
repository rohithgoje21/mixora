"""Draws the Mixora app icon: two overlapping speech bubbles, one with a
Latin "A" and one with Telugu "అ", on a blue-to-violet gradient.

Usage: python make_icon.py <fonts_dir> <out_dir>
Draws at 4x and scales down for smooth edges.
"""
import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFont

FONTS = Path(sys.argv[1])
OUT = Path(sys.argv[2])
OUT.mkdir(parents=True, exist_ok=True)

S = 4  # supersampling
N = 1024 * S

BLUE = (47, 111, 237)      # app tint #2f6fed
VIOLET = (109, 63, 224)    # #6d3fe0
DEEP = (36, 52, 140)       # glyph colour on white
BACK_BUBBLE = (199, 214, 255)


def gradient(size):
    """Diagonal gradient, top-left blue to bottom-right violet."""
    g = Image.new('RGB', (size, size))
    px = g.load()
    for y in range(size):
        for x in range(size):
            t = (x + y) / (2 * (size - 1))
            px[x, y] = tuple(round(BLUE[i] + (VIOLET[i] - BLUE[i]) * t) for i in range(3))
    return g


def bubble_mask(box, radius, tail):
    """Rounded-rectangle bubble plus a triangular tail (3 points)."""
    m = Image.new('L', (N, N), 0)
    d = ImageDraw.Draw(m)
    d.rounded_rectangle(box, radius=radius, fill=255)
    d.polygon(tail, fill=255)
    return m


def glyph(draw, center, text, font, fill):
    l, t, r, b = draw.textbbox((0, 0), text, font=font)
    x = center[0] - (l + r) / 2
    y = center[1] - (t + b) / 2
    draw.text((x, y), text, font=font, fill=fill)


def foreground(scale=1.0, mono=False):
    """Bubbles on transparency. `scale` shrinks the drawing around the
    centre (adaptive icons need it inside the middle 66%)."""
    def p(v):  # map 1024-space coords to the supersampled, scaled canvas
        return round((512 + (v - 512) * scale) * S)

    # Back bubble (upper left) with "అ"; front bubble (lower right) with "A".
    back = bubble_mask(
        (p(190), p(196), p(600), p(516)), p(96) - p(0),
        [(p(236), p(486)), (p(340), p(510)), (p(196), p(606))],
    )
    front = bubble_mask(
        (p(424), p(458), p(834), p(778)), p(96) - p(0),
        [(p(788), p(748)), (p(684), p(772)), (p(828), p(868))],
    )
    # A gap around the front bubble so the two read as separate shapes.
    gap = front.resize((N, N))
    gap_draw = Image.new('L', (N, N), 0)
    gd = ImageDraw.Draw(gap_draw)
    gd.rounded_rectangle((p(424) - 28 * S, p(458) - 28 * S, p(834) + 28 * S, p(778) + 28 * S),
                         radius=p(96) - p(0) + 28 * S, fill=255)
    back = ImageChops.subtract(back, gap_draw)

    img = Image.new('RGBA', (N, N), (0, 0, 0, 0))
    back_colour = (255, 255, 255, 255) if mono else BACK_BUBBLE + (255,)
    front_colour = (255, 255, 255, 255)
    img.paste(Image.new('RGBA', (N, N), back_colour), (0, 0), back)
    img.paste(Image.new('RGBA', (N, N), front_colour), (0, 0), front)

    telugu = ImageFont.truetype(str(FONTS / 'NotoSansTelugu-Bold.ttf'), round(215 * scale * S))
    latin = ImageFont.truetype(str(FONTS / 'NotoSans-Bold.ttf'), round(240 * scale * S))
    letters = Image.new('L', (N, N), 0)
    ld = ImageDraw.Draw(letters)
    glyph(ld, (p(360), p(326)), 'అ', telugu, 255)
    glyph(ld, (p(629), p(618)), 'A', latin, 255)
    # Keep each letter inside its own bubble.
    back_letter = ImageChops.multiply(letters, back)
    front_letter = ImageChops.multiply(letters, front)
    if mono:
        # Themed icons are one colour: cut the letters out.
        alpha = ImageChops.subtract(ImageChops.lighter(back, front),
                                    ImageChops.lighter(back_letter, front_letter))
        img = Image.new('RGBA', (N, N), (255, 255, 255, 0))
        img.putalpha(alpha)
    else:
        img.paste(Image.new('RGBA', (N, N), (82, 60, 200, 255)), (0, 0), back_letter)
        img.paste(Image.new('RGBA', (N, N), DEEP + (255,)), (0, 0), front_letter)
    return img


def down(img):
    return img.resize((1024, 1024), Image.LANCZOS)


bg = gradient(1024)

# Full icon (used by Expo and older Android): gradient square + bubbles.
fg_full = down(foreground(scale=1.0))
icon = bg.convert('RGBA')
icon.alpha_composite(fg_full)
icon.convert('RGB').save(OUT / 'icon.png')

# Adaptive icon layers: content must sit in the middle ~66%.
down(foreground(scale=0.78)).save(OUT / 'android-icon-foreground.png')
bg.save(OUT / 'android-icon-background.png')
down(foreground(scale=0.78, mono=True)).save(OUT / 'android-icon-monochrome.png')

# Splash: the bubbles on the gradient as a rounded tile, on white.
splash = Image.new('RGBA', (1024, 1024), (0, 0, 0, 0))
tile_mask = Image.new('L', (1024, 1024), 0)
ImageDraw.Draw(tile_mask).rounded_rectangle((112, 112, 912, 912), radius=200, fill=255)
splash.paste(icon.resize((1024, 1024)), (0, 0), tile_mask)
splash.save(OUT / 'splash-icon.png')

# Preview sheet: full icon, adaptive circle crop, themed mono, small size.
prev = Image.new('RGB', (1024 * 4 + 300, 1124), (240, 240, 240))
prev.paste(icon.convert('RGB'), (50, 50))
adaptive = bg.convert('RGBA')
adaptive.alpha_composite(down(foreground(scale=0.78)))
circle = Image.new('L', (1024, 1024), 0)
ImageDraw.Draw(circle).ellipse((0, 0, 1023, 1023), fill=255)
prev.paste(adaptive.convert('RGB'), (1124, 50), circle)
mono_bg = Image.new('RGBA', (1024, 1024), (40, 50, 60, 255))
mono_bg.alpha_composite(down(foreground(scale=0.78, mono=True)))
prev.paste(mono_bg.convert('RGB'), (2198, 50), circle)
small = adaptive.resize((144, 144), Image.LANCZOS)
sc = circle.resize((144, 144), Image.LANCZOS)
prev.paste(small.convert('RGB'), (3272, 50), sc)
small48 = adaptive.resize((48, 48), Image.LANCZOS)
prev.paste(small48.convert('RGB'), (3272, 250), circle.resize((48, 48)))
prev.save(OUT / 'preview.png')
print('written to', OUT)
