# 教科書和教師手冊（備課工具）

- `shelf.js`、`shelf.css`：書架、看頁面、搜尋、抓生詞。由 `app.html` 的 `openShelf()` 需要時才載入。
- PDF 不上傳，也不要放進這個 repo（有版權）。檔案存在老師裝置的 IndexedDB；平台只存每頁文字（`teacherPlatform/{老師}/textbooks`）。
- `vendor/`：tesseract.js 5.1.1（worker、simd-lstm core）、`chi_tra` 辨識資料（4.0.0_best_int）、pdfjs-dist 3.11.174 的 `cmaps` 和標準字型（跟 `slides/vendor/pdf.min.js` 同版）。都是 Apache 2.0；字型授權見 `vendor/fonts/LICENSE_*`，cmaps 見 `vendor/cmaps/LICENSE`。
- 生詞的拼音、注音用平台的讀音表（見 `tools/moe-pinyin/README.md`），不用 PDF 辨識出來的。
