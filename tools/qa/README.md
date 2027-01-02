# 桌遊與即時活動的自動試玩

不需要真的 Firebase：資料庫是假的（`lib.js` 的 `newDb`），不會碰到正式的學生資料。

| 檔案 | 用途 |
|---|---|
| `solo.js` | 一個人對電腦，亂按到結束。`OUT=資料夾 WARP=12 SEC=45 W=390 H=740 node solo.js love mine:map=big` |
| `live.js` | 老師一頁＋多個學生頁一起玩，會拍等候室、牌桌、結束、排行。`OUT=資料夾 N=4 BOTS=0 W=1366 H=650 SW=390 SH=740 WARP=8 SEC=45 TAG=a node live.js gem` |
| `sheet.py` | 把幾張截圖拼成一張：`python3 sheet.py 輸出.png 高 名字:寬 名字:寬` |

常用選項：`LONG=1`（很長的外文名字）、`SIZES=1920x950,390x664 AT=6`（同一時間拍其他尺寸）、`RELOAD=秒`（中途重新整理學生頁）。

報表會列出：有沒有玩完、畫面多出幾 px、左右能不能捲動、寫到不該寫的資料（越權）、程式錯誤、奇怪的文字（undefined、空的括號、老師畫面出現「你」）。
