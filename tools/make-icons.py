"""生成 PWA 图标：陶土色底 + 米色衣架。"""
from PIL import Image, ImageDraw
import os

CREAM = (255, 246, 236, 255)
TERRA = (176, 106, 85, 255)
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'icons')


def hanger(draw, size, scale=1.0):
    cx = size / 2
    w = size * 0.62 * scale
    top = size * (0.24 if scale >= 1 else 0.24)
    # 挂钩
    hr = size * 0.065 * scale
    draw.arc(
        [cx - hr, top, cx + hr, top + hr * 2],
        start=200,
        end=340,
        fill=CREAM,
        width=max(3, int(size * 0.035 * scale)),
    )
    # 竖杆
    bar = max(3, int(size * 0.035 * scale))
    y0 = top + hr * 1.15
    y1 = top + hr * 2 + size * 0.055 * scale
    draw.line([cx, y0, cx, y1], fill=CREAM, width=bar)
    # 三角形
    left = cx - w / 2
    right = cx + w / 2
    bottom = y1 + size * 0.20 * scale
    draw.line([left, bottom, cx, y1], fill=CREAM, width=bar, joint='curve')
    draw.line([cx, y1, right, bottom], fill=CREAM, width=bar, joint='curve')
    draw.line([left, bottom, right, bottom], fill=CREAM, width=bar, joint='curve')


def make(size, *, rounded=True, pad=0.0, transparent_bg=False, path='icon.png'):
    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if transparent_bg:
        if rounded:
            d.rounded_rectangle([0, 0, size - 1, size - 1], radius=int(size * 0.22), fill=TERRA)
        else:
            d.rectangle([0, 0, size - 1, size - 1], fill=TERRA)
    else:
        d.rectangle([0, 0, size - 1, size - 1], fill=TERRA)

    inner = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    idg = ImageDraw.Draw(inner)
    hanger(idg, size, scale=1.0 - pad * 2)
    img.alpha_composite(inner)
    img.save(path)


def main():
    os.makedirs(OUT, exist_ok=True)
    make(192, path=os.path.join(OUT, 'icon-192.png'))
    make(512, path=os.path.join(OUT, 'icon-512.png'))
    make(512, pad=0.10, path=os.path.join(OUT, 'icon-maskable-512.png'))
    make(180, rounded=False, path=os.path.join(OUT, 'apple-touch-icon.png'))
    make(64, path=os.path.join(OUT, 'favicon-64.png'))
    print('icons written to', OUT)


if __name__ == '__main__':
    main()
