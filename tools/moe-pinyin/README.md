# 教育部辭典讀音表

平台判斷注音、拼音時的順序：

1. `slides/vendor/mm-tw-pinyin.js` 的手動修正表（老師指定；只放辭典也收的讀音，或辭典沒收的詞）
2. 教育部《國語辭典簡編本》
3. 簡編本沒有的詞，才用《重編國語辭典修訂本》
4. 都沒有才用 pinyin-pro 自己判斷

2、3 由 `slides/vendor/mm-moe-pinyin.js` 提供（自動產生，不要手改）。

## 重新產生

到教育部網站下載兩本辭典的 xlsx 匯出檔，然後：

```bash
python3 extract.py dict_concised_*.xlsx dict_revised_*.xlsx > moe.json
node gen.js moe.json
```

`gen.js` 只收 pinyin-pro 判斷跟辭典不同的字詞，並避開幾種會把一般句子切錯的情況：

- 重編本只補三字以上的詞（「傅說」「花都」這類兩字罕用詞會讓「師傅說」「花都開了」讀錯）
- 兩三字的詞裡，常用虛詞被改成罕用音的不收（「都會」dū huì、「標的」biāo dì、「中聽」zhòng tīng）
- 辭典本身收多個讀音、pinyin-pro 判斷的是其中一個時不改（「那裡」nǎ lǐ／nà lǐ）
- 「一」「不」維持變調
- 單字只在 pinyin-pro 的音不在簡編本裡時才改，簡繁兩用字（台、万、几、据…）不改

xlsx 和 moe.json 都不放進 repo（辭典原檔很大）。授權：CC BY-ND 3.0 TW，見 `docs/資料來源與授權.md`。
