"""Подготовка на последния художествен комплект на „Големи и малки ботуши“ (BOOTS-FINAL-ART.md).

Употреба (от корена на проекта; качените файлове първо се копират в отделна папка и се обработват с `python3 -I`):

    python3 -I art-src/kg/giant-boots/prep-boots.py bg-wide  <оригинал.png>
    python3 -I art-src/kg/giant-boots/prep-boots.py bg-tall  <оригинал.png>
    python3 -I art-src/kg/giant-boots/prep-boots.py mat      <оригинал.png>    → mat-giant и mat-dwarf (един файл)
    python3 -I art-src/kg/giant-boots/prep-boots.py shelf    <оригинал.png>    → shelf-one

    По избор: --out <папка>   (по подразбиране public/kg/art/giant-boots)
              --keep <папка>  (къде се пази копие на оригинала; по подразбиране art-src/kg/giant-boots)

Какво прави:
- Фон: проверява посоката и съотношението (16:9 / 9:16, допуск 2 %); без прозрачност; намалява до 2560 px
  по дългата страна (не уголемява) → bg-wide.webp / bg-tall.webp.
- Постелка и пейка: изисква прозрачен фон; почиства алфа канала и ореола (същите стъпки като prep.py --defringe);
  ако е доставена точно в размера на платното, платното се запазва (рисунката трябва да го запълва:
  поне 90 % от ширината и 80 % от височината); иначе изрязва по очертанието и проверява съотношението
  (допуск 8 %) и поставя рисунката на точното платно
  (1600×440 / 2400×180) с 8 px въздух → mat.webp / shelf-one.webp.
  Играта разтяга тези изображения по кутията (object-fit: fill), затова платното е точно.
- Обновява manifest.json само за своите имена; другите записи не се пипат.
- Пази копие на оригинала (<име>-src.png); самият оригинал не се променя.
- При несъответствие спира с обяснение и не записва нищо.
"""
import importlib.util
import json
import os
import shutil
import sys

import numpy as np
from PIL import Image

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location('park_prep', os.path.join(HERE, '..', 'park', 'prep.py'))
park = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(park)

BG_MAX = 2560
PAD = 8
KINDS = {
    #         файл          имена в манифеста            платно        съотношение
    'bg-wide': ('bg-wide', ['bg-wide'], None, 16 / 9),
    'bg-tall': ('bg-tall', ['bg-tall'], None, 9 / 16),
    'mat': ('mat', ['mat-giant', 'mat-dwarf'], (1600, 440), 1600 / 440),
    'shelf': ('shelf-one', ['shelf-one'], (2400, 180), 2400 / 180),
}


def fail(msg):
    sys.exit(f'СПРЯНО: {msg}\nНищо не е записано.')


def background(src, want):
    im = Image.open(src)
    if im.mode in ('RGBA', 'LA') and np.array(im.getchannel('A')).min() < 255:
        fail(f'{src}: фонът има прозрачни места — нужен е плътен фон')
    im = im.convert('RGB')
    r = im.width / im.height
    if abs(r / want - 1) > 0.02:
        fail(f'{src}: съотношение {r:.3f}, очаква се {want:.3f} ({"16:9" if want > 1 else "9:16"})')
    note = '' if max(im.size) >= BG_MAX else f' (оригиналът е само {im.width}×{im.height}; не се уголемява)'
    f = min(1.0, BG_MAX / max(im.size))
    if f < 1:
        im = im.resize((round(im.width * f), round(im.height * f)), Image.LANCZOS)
    return im, note


def cutout(src, canvas, want):
    im = Image.open(src).convert('RGBA')
    a = np.array(im)
    if a[..., 3].min() == 255:
        fail(f'{src}: няма прозрачен фон — нужен е PNG с прозрачност')
    a = park.defringe(park.clean(a))
    ys, xs = np.nonzero(a[..., 3])
    if not len(xs):
        fail(f'{src}: след почистването не остава изображение')
    if im.size == tuple(canvas):
        # Доставено точно в размера на платното: платното се запазва (без изрязване и разтягане).
        # Играта разтяга цялото платно по кутията, затова рисунката трябва да го запълва.
        w, h = xs.max() + 1 - xs.min(), ys.max() + 1 - ys.min()
        fw, fh = w / canvas[0], h / canvas[1]
        if fw < 0.9 or fh < 0.8:
            fail(f'{src}: рисунката заема само {w}×{h} от платното {canvas[0]}×{canvas[1]} '
                 f'({fw:.0%} от ширината, {fh:.0%} от височината; нужни са поне 90 % и 80 %). '
                 'Играта разтяга цялото платно, затова празните полета биха останали празни и в играта.')
        return Image.fromarray(a), f' (платното е запазено; рисунката {w}×{h}, {fw:.0%} × {fh:.0%} от платното)'
    a = a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    h, w = a.shape[:2]
    r = w / h
    if abs(r / want - 1) > 0.08:
        fail(f'{src}: рисунката е {w}×{h} (съотношение {r:.2f}:1), очаква се {want:.2f}:1 — '
             'така би се разкривила; нужна е рисунка в пропорциите от BOOTS-FINAL-ART.md')
    W, H = canvas
    body = Image.fromarray(a).resize((W - 2 * PAD, H - 2 * PAD), Image.LANCZOS)
    out = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    out.paste(body, (PAD, PAD))
    return out, f' (рисунка {w}×{h}, {r:.2f}:1)'


def main():
    args = sys.argv[1:]
    opt = {'--out': 'public/kg/art/giant-boots', '--keep': 'art-src/kg/giant-boots'}
    for k in list(opt):
        if k in args:
            i = args.index(k)
            opt[k] = args[i + 1]
            del args[i:i + 2]
    if len(args) != 2 or args[0] not in KINDS:
        sys.exit(__doc__)
    kind, src = args
    file, names, canvas, want = KINDS[kind]
    out, keep = opt['--out'], opt['--keep']
    if not os.path.isdir(out):
        fail(f'няма папка {out}')
    im, note = background(src, want) if canvas is None else cutout(src, canvas, want)
    path = os.path.join(out, f'{file}.webp')
    if canvas is None:
        im.save(path, 'WEBP', quality=84, method=6)
    else:
        im.save(path, 'WEBP', quality=88, method=6, alpha_quality=92)
    mpath = os.path.join(out, 'manifest.json')
    manifest = json.load(open(mpath)) if os.path.exists(mpath) else {'files': {}}
    for n in names:
        manifest['files'][n] = f'{file}.webp'
    with open(mpath, 'w') as fh:
        json.dump(manifest, fh, indent=2, ensure_ascii=False)
        fh.write('\n')
    os.makedirs(keep, exist_ok=True)
    shutil.copyfile(src, os.path.join(keep, f'{file}-src.png'))
    print(f'{" и ".join(names)} → {file}.webp: {im.width}×{im.height}, {os.path.getsize(path) // 1024} KB{note}')


if __name__ == '__main__':
    main()
