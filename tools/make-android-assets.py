"""把品牌图标/启动图写进 Capacitor 的 Android 工程。"""
from PIL import Image, ImageDraw
import os

ROOT = os.path.join(os.path.dirname(__file__), '..')
RES = os.path.join(ROOT, 'android', 'app', 'src', 'main', 'res')
SRC = os.path.join(ROOT, 'public', 'icons', 'icon-512.png')

TERRA = (176, 106, 85, 255)
CREAM = (255, 246, 236, 255)

DENSITIES = {'mdpi': 1.0, 'hdpi': 1.5, 'xhdpi': 2.0, 'xxhdpi': 3.0, 'xxxhdpi': 4.0}


def icon(size, rounded=True):
    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if rounded:
        d.rounded_rectangle([0, 0, size - 1, size - 1], radius=int(size * 0.22), fill=TERRA)
    else:
        d.ellipse([0, 0, size - 1, size - 1], fill=TERRA)
    glyph = Image.open(SRC).convert('RGBA').resize((int(size * 0.78), int(size * 0.78)), Image.LANCZOS)
    img.alpha_composite(glyph, ((size - glyph.width) // 2, (size - glyph.height) // 2))
    return img


def foreground(size):
    """自适应图标前景：透明底 + 居中衣架（占 66% 安全区）。"""
    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    base = Image.open(SRC).convert('RGBA')
    # 只取图标中间衣架部分：先缩到 60%，再整体居中
    inner = int(size * 0.60)
    glyph = base.resize((inner, inner), Image.LANCZOS)
    img.alpha_composite(glyph, ((size - inner) // 2, (size - inner) // 2))
    return img


def main():
    for name, scale in DENSITIES.items():
        folder = os.path.join(RES, f'mipmap-{name}')
        os.makedirs(folder, exist_ok=True)
        size = int(48 * scale)
        icon(size).save(os.path.join(folder, 'ic_launcher.png'))
        icon(size, rounded=False).save(os.path.join(folder, 'ic_launcher_round.png'))
        foreground(int(108 * scale)).save(os.path.join(folder, 'ic_launcher_foreground.png'))

    # 启动图：保持原尺寸，换成品牌底 + 居中图标
    for dirpath, _dirs, files in os.walk(RES):
        for f in files:
            if f == 'splash.png':
                p = os.path.join(dirpath, f)
                with Image.open(p) as old:
                    w, h = old.size
                canvas = Image.new('RGB', (w, h), (252, 248, 243))
                mark = icon(int(min(w, h) * 0.34))
                canvas.paste(mark, ((w - mark.width) // 2, (h - mark.height) // 2), mark)
                canvas.save(p)

    print('android icons + splashes updated')


if __name__ == '__main__':
    main()
