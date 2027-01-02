# 牌桌遊戲的字型

`games/fonts/` 的字型只在牌桌遊戲用（`html.gm`），兩套都是 SIL 開放字型授權（`OFL-round.txt`、`OFL-serif.txt`）。

- `round.woff2`：昭源環方，常用的 1,666 個字，一定會下載。
- `round-1.woff2`～`round-18.woff2`：比較少見的字，每包 150 個左右、80 KB 上下，瀏覽器用到哪一包才下載哪一包（`board.css` 的 `unicode-range`）。照教材裡的課排：同一課的生詞盡量在同一包，平均一課只要再下載 80 KB（原來是一整包 1.3 MB）。
- `serif.woff2`：思源宋體 Black，標題和牌名用。

重新切（例如教材加了很多新課）：先把 18 包裡的字放回一個字型檔（或從原始字型只留需要的字），再

```bash
pip install fonttools brotli
```

```bash
python3 tools/fonts/slice.py 少見字的字型.woff2
```

會寫出 `games/fonts/round-N.woff2` 和 `/tmp/slices.css`，把 `board.css` 裡那一段 `@font-face` 換成新的。
