"""Подготовка на рисуваните атракции на картата („Вълшебната въртележка“ и следващите).

Употреба:  python3 -I prep.py <оригинал.png> <public/kg/art/park> <име> [<оригинал-за-картата.png>]
           python3 -I prep.py --box <оригинал.png> …   (центриране по очертанието, не по основата)
           python3 -I prep.py --bg <фон.png> <public/kg/art/park> <име>   (фон без прозрачност)
           python3 -I prep.py --defringe <оригинал.png> …   (ореол от светещ фон: виж по-долу)

- Почиства алфа канала (ореол под 24/255 → прозрачно, над 235/255 → плътно; малки откъснати петънца).
- --defringe: полупрозрачните пиксели по ръба (след почистването) взимат цвета на най-близкия плътен пиксел —
  махат светлия/цветен ореол, останал от фона на генератора. Формата (алфа каналът) не се променя.
- Изрязва изображението и го поставя на платно, симетрично около основата (стъпва долу в средата).
- <име>.webp      — голямата версия (най-дългата страна до 1400 px; не се уголемява).
- <име>-map.webp  — версията за картата и началния екран (най-дългата страна 512 px, леко изострена).
                    Ако е подаден отделен оригинал за картата (опростена композиция) — от него.
- Обновява manifest.json и отпечатва отчет (размери, съотношение, тегло).
Оригиналите не се променят; пазят се в art-src/kg/park/ и не влизат в публикуваната игра.
"""
import json
import os
import sys

import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

LO, HI = 24, 235
FULL, MAP = 1400, 512


def clean(a):
    al = a[..., 3].astype(np.int32)
    al[al < LO] = 0
    al[al >= HI] = 255
    lab, n = ndimage.label(al > 0)
    if n:
        sizes = ndimage.sum(np.ones_like(al), lab, range(1, n + 1))
        big = max(sizes)
        keep = np.zeros(n + 1, bool)
        for k, sz in enumerate(sizes, 1):
            keep[k] = sz >= max(1500, big * 0.004)
        al[~keep[lab]] = 0
    out = a.copy()
    out[..., 3] = al.astype(np.uint8)
    out[al == 0, :3] = 0
    return out


def defringe(a):
    al = a[..., 3]
    semi = (al > 0) & (al < 255)
    if not semi.any():
        return a
    _, (iy, ix) = ndimage.distance_transform_edt(al < 255, return_indices=True)
    out = a.copy()
    out[semi, :3] = a[iy[semi], ix[semi], :3]
    return out


def anchored(a, pad=8, by_box=False):
    """Платно, симетрично около основата: x — центърът на долните 4 % от изображението, y — долният ръб.
    by_box: x — средата на очертанието (за несиметрични композиции, напр. табелка отстрани)."""
    al = a[..., 3]
    ys, xs = np.nonzero(al)
    x0, y0, x1, y1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
    band = al[max(y0, y1 - int((y1 - y0) * 0.04)):y1, x0:x1].astype(float)
    cx = (x0 + x1) / 2 if by_box else x0 + (band.sum(0) * np.arange(x1 - x0)).sum() / max(band.sum(), 1)
    half = int(np.ceil(max(cx - x0, x1 - cx))) + pad
    H = (y1 - y0) + pad
    out = np.zeros((H, 2 * half, 4), np.uint8)
    sx0 = int(round(cx)) - half
    for y in range(H):
        sy = y1 - H + y
        if sy < 0:
            continue
        for_x0, for_x1 = max(sx0, 0), min(sx0 + 2 * half, a.shape[1])
        out[y, for_x0 - sx0:for_x1 - sx0] = a[sy, for_x0:for_x1]
    return out


BY_BOX = False
DEFRINGE = False


def load(path):
    im = Image.open(path).convert('RGBA')
    a = np.array(im)
    if a[..., 3].min() == 255:
        sys.exit(f'{path}: няма прозрачен фон — нужен е PNG с прозрачност')
    c = clean(a)
    return anchored(defringe(c) if DEFRINGE else c, by_box=BY_BOX)


def save(arr, path, longest, sharpen=False):
    im = Image.fromarray(arr)
    f = min(1.0, longest / max(im.size))
    if f < 1:
        im = im.resize((round(im.width * f), round(im.height * f)), Image.LANCZOS)
    if sharpen:
        rgb, al = im.convert('RGB').filter(ImageFilter.UnsharpMask(radius=1.2, percent=60, threshold=2)), im.getchannel('A')
        im = Image.merge('RGBA', (*rgb.split(), al))
    im.save(path, 'WEBP', quality=86, method=6, alpha_quality=90)
    return im.size, os.path.getsize(path)


BG = 2560


def background(src, out, name):
    """Фон: без прозрачност, без изрязване; не се уголемява (най-дългата страна до 2560 px)."""
    im = Image.open(src).convert('RGB')
    f = min(1.0, BG / max(im.size))
    if f < 1:
        im = im.resize((round(im.width * f), round(im.height * f)), Image.LANCZOS)
    path = f'{out}/{name}.webp'
    im.save(path, 'WEBP', quality=84, method=6)
    return im.size, os.path.getsize(path)


def add_to_manifest(out, names):
    mpath = f'{out}/manifest.json'
    manifest = json.load(open(mpath)) if os.path.exists(mpath) else {'files': {}}
    for n in names:
        manifest['files'][n] = f'{n}.webp'
    json.dump(manifest, open(mpath, 'w'), indent=2, ensure_ascii=False)
    open(mpath, 'a').write('\n')


def main():
    if len(sys.argv) == 5 and sys.argv[1] == '--bg':
        _, _, src, out, name = sys.argv
        (w, h), b = background(src, out, name)
        add_to_manifest(out, [name])
        print(f'{name}: {w}×{h}, съотношение {w / h:.3f}, {b // 1024} KB')
        return
    global BY_BOX, DEFRINGE
    if '--defringe' in sys.argv:
        sys.argv.remove('--defringe')
        DEFRINGE = True
    if '--box' in sys.argv:
        sys.argv.remove('--box')
        BY_BOX = True
    if len(sys.argv) < 4:
        sys.exit(__doc__)
    src, out, name = sys.argv[1], sys.argv[2], sys.argv[3]
    map_src = sys.argv[4] if len(sys.argv) > 4 else None
    os.makedirs(out, exist_ok=True)
    full = load(src)
    report = {}
    report[name] = save(full, f'{out}/{name}.webp', FULL)
    report[f'{name}-map'] = save(load(map_src) if map_src else full, f'{out}/{name}-map.webp', MAP, sharpen=True)
    add_to_manifest(out, [name, f'{name}-map'])
    for k, ((w, h), b) in report.items():
        print(f'{k}: {w}×{h}, съотношение {w / h:.3f}, {b // 1024} KB')


if __name__ == '__main__':
    main()
