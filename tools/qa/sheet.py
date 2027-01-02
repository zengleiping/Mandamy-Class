# 把很多張圖排成一張：python3 sheet.py 輸出.png 高 名字:寬 名字:寬 …（名字不用 .png）
import sys
from PIL import Image
out, H, rows, cur, x, W = sys.argv[1], int(sys.argv[2]), [], [], 0, 1840
for a in sys.argv[3:]:
    n, _, w = a.rpartition(':') if ':' in a else (a, '', '900')
    try: im = Image.open(n + '.png').convert('RGB')
    except Exception: print('缺', n); continue
    w = int(w); s = min(w / im.width, H / im.height); im = im.resize((max(1, int(im.width * s)), max(1, int(im.height * s))))
    if x + im.width > W and cur: rows.append(cur); cur, x = [], 0
    cur.append((im, x)); x += im.width + 6
if cur: rows.append(cur)
if rows:
    hs = [max(i.height for i, _ in r) for r in rows]; A = Image.new('RGB', (max(x + i.width for r in rows for i, x in r), sum(hs) + 6 * (len(hs) - 1)), (128, 128, 128)); y = 0
    for r, h in zip(rows, hs):
        for i, x in r: A.paste(i, (x, y))
        y += h + 6
    A.save(out)
