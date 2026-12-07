"""Подготовка на изображенията за „Нахрани трите мечета“ (партида 2).

Употреба:  python3 -I prep.py <art-src/kg/feed-bears> <public/kg/art/feed-bears>

Входни файлове (оригиналите не се променят):
  bg-wide-src.webp, bg-tall-src.webp            — фон, без прозрачност
  plate-big-src.webp, plate-mid-src.webp, plate-small-src.webp — чиниите (с прозрачност)
  basket-src.webp                               — кошницата (с прозрачност)

Изход (WebP) и manifest.json с „slices“ — геометрията за разширяване без деформация:
  bg-wide, bg-tall               — без уголемяване, най-много 2560 px по дългата страна
  plate-*                        — височина 256 px; slices: [ширина, височина, ляв край, десен край]
  basket-back, basket-front      — цялата кошница (зад плодовете) и предната стена (пред тях), еднакъв размер;
  basket-{back,front}-tile-{l,r} — плочки с плетката (един период), безшевни, за повторение отляво и отдясно
                                   slices: [ширина, височина, ляв край, десен край, ширина на плочката]
"""
import json
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

LO, HI = 24, 235


def clean(a):
    """Алфа: ореол под 24/255 → прозрачно, над 235/255 → плътно; малки откъснати петънца се махат."""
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


def bbox(a, pad):
    ys, xs = np.nonzero(a[..., 3] > 0)
    x0, y0, x1, y1 = max(xs.min() - pad, 0), max(ys.min() - pad, 0), min(xs.max() + 1 + pad, a.shape[1]), min(ys.max() + 1 + pad, a.shape[0])
    return x0, y0, x1, y1


def load_rgba(path):
    a = np.array(Image.open(path).convert('RGBA'))
    if a[..., 3].min() == 255:
        sys.exit(f'{path}: няма прозрачен фон')
    return clean(a)


def resize(a, f):
    if f >= 1:
        return a
    im = Image.fromarray(a)
    return np.array(im.resize((round(im.width * f), round(im.height * f)), Image.LANCZOS))


def save(a, path, q=86):
    im = Image.fromarray(a)
    if im.mode == 'RGBA':
        im.save(path, 'WEBP', quality=q, method=6, alpha_quality=90)
    else:
        im.save(path, 'WEBP', quality=q, method=6)
    return im.size, os.path.getsize(path)


def background(src, out, name):
    im = Image.open(src).convert('RGB')
    f = min(1.0, 2560 / max(im.size))
    if f < 1:
        im = im.resize((round(im.width * f), round(im.height * f)), Image.LANCZOS)
    path = f'{out}/{name}.webp'
    im.save(path, 'WEBP', quality=84, method=6)
    return im.size, os.path.getsize(path)


def plate(src, out, name, H=256):
    a = load_rgba(src)
    x0, y0, x1, y1 = bbox(a, 4)
    a = a[y0:y1, x0:x1]
    a = resize(a, H / a.shape[0])
    al = a[..., 3] > 128
    h, w = al.shape
    top = np.array([np.argmax(al[:, x]) if al[:, x].any() else h for x in range(w)])
    flat = np.nonzero(top <= top.min() + max(2, round(h * 0.012)))[0]
    # краищата: до мястото, където горният ръб става прав (+ малък запас)
    cap_l = int(min(flat.min() + 6, w // 2 - 1))
    cap_r = int(min(w - flat.max() - 1 + 6, w // 2 - 1))
    size, b = save(a, f'{out}/{name}.webp')
    return size, b, [w, h, cap_l, cap_r]


def superellipse_front(w, h, cx, a, cy, b, n=4):
    """Маска на предната стена: всичко под долната дъга на отвора (суперелипса); извън отвора — краищата."""
    xs = np.arange(w)
    dx = np.abs(xs - cx) / a
    edge = np.where(dx < 1, cy + b * np.clip(1 - dx ** n, 0, 1) ** (1 / n), -1)
    ys = np.arange(h)[:, None]
    soft = np.clip((ys - edge[None, :]) / 3 + 0.5, 0, 1)  # 3 px мек преход
    return soft


def seamless_tile(layer, x0, P, B, side):
    """Плочка с ширина P от слоя. side='l': краят ѝ преминава плавно в началото (x0); side='r': началото — в края."""
    t = layer[:, x0:x0 + P].astype(np.float32).copy()
    ramp = np.linspace(0, 1, B, dtype=np.float32)[None, :]

    def mix(p, q, wq):
        """Плавен преход p → q; цветът се претегля по прозрачността, за да няма тъмен ореол по ръба."""
        ap, aq = p[..., 3] / 255, q[..., 3] / 255
        wp_, wq_ = (1 - wq) * ap, wq * aq
        rgb = (p[..., :3] * wp_[..., None] + q[..., :3] * wq_[..., None]) / np.maximum(wp_ + wq_, 1e-6)[..., None]
        # очертанието — обединението на двете (без полупрозрачни „призраци“ по ръба); всяко се появява/изчезва бързо в краищата на прехода
        al = np.maximum(ap * np.minimum(1, (1 - wq) * 3), aq * np.minimum(1, wq * 3))
        return np.concatenate([rgb, (al * 255)[..., None]], axis=-1)

    if side == 'l':  # краят → в layer[x0-B:x0], за да продължи в началото на следващата плочка
        t[:, P - B:] = mix(t[:, P - B:], layer[:, x0 - B:x0].astype(np.float32), ramp)
    else:  # началото ← от layer[x0+P:x0+P+B], за да продължи от края на предишната
        t[:, :B] = mix(layer[:, x0 + P:x0 + P + B].astype(np.float32), t[:, :B], ramp)
    return np.clip(t + 0.5, 0, 255).astype(np.uint8)


def basket(src, out, H=400, P=331, CAP=300, B=48):
    a = load_rgba(src)
    x0, y0, x1, y1 = bbox(a, 4)
    a = a[y0:y1, x0:x1]
    h, w = a.shape[:2]
    # отворът (вътрешният ръб на плетената плитка), измерен по оригинала 2000×689: x 170–1830, предният ръб ≈ y 293
    front = superellipse_front(w, h, cx=999 - x0, a=830, cy=238 - y0, b=55)
    al = a[..., 3].astype(np.float32)
    # гърбът е цялата кошница (предната стена се рисува отгоре), за да няма процеп по линията на разделяне
    back_a, front_a = a.copy(), a.copy()
    front_a[..., 3] = np.round(al * front).astype(np.uint8)
    # краищата не се разтягат; плочките — точно един период на плетката, взети до краищата (без кърпичката)
    cap_l, cap_r = CAP, CAP
    tiles = {}
    for nm, layer in (('back', back_a), ('front', front_a)):
        tiles[f'{nm}-tile-l'] = seamless_tile(layer, cap_l, P, B, 'l')
        tiles[f'{nm}-tile-r'] = seamless_tile(layer, w - cap_r - P, P, B, 'r')
    f = min(1.0, H / h)
    rep = {}
    for nm, arr in (('back', back_a), ('front', front_a), *tiles.items()):
        rep[f'basket-{nm}'] = save(resize(arr, f), f'{out}/basket-{nm}.webp')
    W2, H2 = rep['basket-back'][0]
    tw = rep['basket-back-tile-l'][0][0]
    return rep, [W2, H2, round(cap_l * f), round(cap_r * f), tw]


def main():
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    src, out = sys.argv[1], sys.argv[2]
    os.makedirs(out, exist_ok=True)
    files, slices, report = {}, {}, {}
    for n in ('bg-wide', 'bg-tall'):
        report[n] = background(f'{src}/{n}-src.webp', out, n)
    for n in ('plate-big', 'plate-mid', 'plate-small'):
        size, b, sl = plate(f'{src}/{n}-src.webp', out, n)
        report[n] = (size, b)
        slices[n] = sl
    rep, sl = basket(f'{src}/basket-src.webp', out)
    report.update(rep)
    slices['basket'] = sl
    for k in report:
        files[k] = f'{k}.webp'
    json.dump({'files': dict(sorted(files.items())), 'slices': slices}, open(f'{out}/manifest.json', 'w'), indent=2, ensure_ascii=False)
    open(f'{out}/manifest.json', 'a').write('\n')
    for k, ((w, h), b) in report.items():
        print(f'{k}: {w}×{h}, {b // 1024} KB')
    print('slices:', json.dumps(slices))


if __name__ == '__main__':
    main()
