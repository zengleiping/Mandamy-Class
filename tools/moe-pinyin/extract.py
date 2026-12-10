"""從教育部《國語辭典簡編本》《重編國語辭典修訂本》xlsx 抽出「字詞 → 漢語拼音」。
簡編本優先；簡編本沒有的字詞才用重編本。同一字詞有多個讀音時取「多音排序」最前面的。
用法：python3 extract.py dict_concised_*.xlsx dict_revised_*.xlsx > moe-readings.json
"""
import sys, json, re, unicodedata, openpyxl

HAN = re.compile(r'^[㐀-䶿一-鿿豈-﫿]+$')

def norm_py(p):
    p = unicodedata.normalize('NFC', str(p or '')).replace('　', ' ').strip().lower()
    p = re.sub(r'[（(].*?[）)]', '', p)
    p = p.replace('-', ' ').replace("'", ' ')
    return ' '.join(p.split())

def load(path):
    wb = openpyxl.load_workbook(path, read_only=True)
    ws = wb.worksheets[0]
    rows = ws.iter_rows(values_only=True)
    head = [str(h or '') for h in next(rows)]
    iw, io, ip = head.index('字詞名'), head.index('多音排序'), head.index('漢語拼音')
    out, allc = {}, {}
    for r in rows:
        w = str(r[iw] or '').strip()
        if not HAN.match(w): continue
        py = norm_py(r[ip])
        syl = py.split(' ')
        if not py or len(syl) != len(w): continue
        try: order = int(r[io] or 0)
        except Exception: order = 0
        allc.setdefault(w, [])
        if py not in allc[w]: allc[w].append(py)
        if w not in out or order < out[w][0]: out[w] = (order, py)
    return {k: v[1] for k, v in out.items()}, allc

(con, cc), (rev, rc) = load(sys.argv[1]), load(sys.argv[2])
merged = dict(rev); merged.update(con)
src = {k: ('c' if k in con else 'r') for k in merged}
# 每個字詞的所有讀音（簡編本有收就只看簡編本）
chars = dict(rc); chars.update(cc)
chars = {k: v for k, v in chars.items() if len(k) == 1 or len(v) > 1}
revc = {k: v for k, v in rc.items() if len(k) == 1}
print(json.dumps({'readings': merged, 'src': src, 'alts': chars, 'revChars': revc}, ensure_ascii=False))
print(f'concised {len(con)} revised {len(rev)} merged {len(merged)}', file=sys.stderr)
