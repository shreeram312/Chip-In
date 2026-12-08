"""Draws the Chip In logo and writes every icon the app needs.

The mark: a bill with a torn bottom edge and the rupee sign cut out of it.

Run from apps/mobile after changing the mark or the colours (needs Pillow):
    python3 scripts/make_logo.py assets/images
"""
import sys
from PIL import Image, ImageDraw

OUT = sys.argv[1]
MANGO = (255, 182, 39, 255)
INK = (16, 33, 31, 255)
WHITE = (255, 255, 255, 255)
CLEAR = (0, 0, 0, 0)
SS = 4  # supersampling, for smooth edges
N = 1024 * SS  # the mark is designed on a 1024 grid


def u(value: float) -> float:
    return value * SS


def bill() -> Image.Image:
    """The mark at full size, as a greyscale mask."""
    mask = Image.new("L", (N, N), 0)
    d = ImageDraw.Draw(mask)

    # The bill: rounded at the top, torn into teeth along the bottom.
    left, right, top, bottom = 300, 724, 214, 800
    d.rounded_rectangle(
        (u(left), u(top), u(right), u(bottom)), radius=u(56), fill=255, corners=(True, True, False, False)
    )
    teeth = 5
    width = (right - left) / teeth
    for i in range(teeth):
        d.polygon(
            [
                (u(left + i * width), u(bottom + 1)),
                (u(left + (i + 0.5) * width), u(bottom - 58)),
                (u(left + (i + 1) * width), u(bottom + 1)),
            ],
            fill=0,
        )

    # The rupee sign, cut out of the bill: two bars, a bowl, and the leg.
    for y in (318, 404):
        d.rounded_rectangle((u(392), u(y), u(632), u(y + 44)), radius=u(22), fill=0)
    d.arc((u(366), u(318), u(570), u(522)), -90, 90, fill=0, width=u(44))
    d.rectangle((u(392), u(478), u(470), u(522)), fill=0)
    d.line((u(414), u(500), u(590), u(692)), fill=0, width=u(48))
    for x, y in ((414, 500), (590, 692)):
        d.ellipse((u(x - 24), u(y - 24), u(x + 24), u(y + 24)), fill=0)
    return mask


MARK = bill()


def mark_mask(size: int, scale: float = 1.0) -> Image.Image:
    """The mark on a square of the given size, scaled around its centre."""
    inner = round(size * scale)
    canvas = Image.new("L", (size, size), 0)
    canvas.paste(MARK.resize((inner, inner), Image.LANCZOS), ((size - inner) // 2, (size - inner) // 2))
    return canvas


def tile_mask(size: int, radius_ratio: float) -> Image.Image:
    big = size * SS
    mask = Image.new("L", (big, big), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, big - 1, big - 1), radius=big * radius_ratio, fill=255)
    return mask.resize((size, size), Image.LANCZOS)


def solid(size: int, color) -> Image.Image:
    return Image.new("RGBA", (size, size), color)


def paint(base: Image.Image, color, mask: Image.Image) -> Image.Image:
    base.paste(solid(base.width, color), (0, 0), mask)
    return base


# App icon: full-bleed square; iOS and Android round the corners themselves.
paint(solid(1024, MANGO), INK, mark_mask(1024, 1.04)).convert("RGB").save(f"{OUT}/icon.png")

# Android adaptive icon: the mark alone, kept inside the safe zone launchers crop to.
paint(solid(1024, CLEAR), INK, mark_mask(1024, 0.72)).save(f"{OUT}/android-icon-foreground.png")
paint(solid(1024, CLEAR), WHITE, mark_mask(1024, 0.72)).save(f"{OUT}/android-icon-monochrome.png")

# The logo as a rounded tile: splash screen, launch screen and in-app brand mark.
logo = paint(solid(512, CLEAR), MANGO, tile_mask(512, 0.28))
paint(logo, INK, mark_mask(512, 1.04)).save(f"{OUT}/logo.png")

# Browser tab icon.
favicon = paint(solid(196, CLEAR), MANGO, tile_mask(196, 0.26))
paint(favicon, INK, mark_mask(196, 1.04)).save(f"{OUT}/favicon.png")
print("written")
