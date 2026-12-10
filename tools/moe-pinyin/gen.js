// 產生 slides/vendor/mm-moe-pinyin.js：教育部辭典讀音（簡編本優先、重編本補充）跟 pinyin-pro 預設判斷不同的字詞。
// 用法：python3 extract.py 簡編.xlsx 重編.xlsx > moe.json && node gen.js moe.json
const fs = require('fs'), path = require('path');
const V = path.join(__dirname, '../../slides/vendor/');
global.window = global; global.self = global;
new Function('module', 'exports', fs.readFileSync(V + 'pinyin-pro.js', 'utf8')).call(global, undefined, undefined);
const P = global.pinyinPro;
const { readings, alts, src } = JSON.parse(fs.readFileSync(process.argv[2] || 'moe.json', 'utf8'));
const pp = w => P.pinyin(w, { type: 'array', toneType: 'symbol' }).join(' ');
const out = {}; let nc = 0, nr = 0;
let skipped = 0, risky = 0;
const CHAR_SKIP = ['台', '万', '几', '据', '唇', '于', '后', '里', '干', '发', '系', '云', '只', '吁', '叶', '谷', '松', '冲', '准'];
const RISK = { '都': ['dōu'], '的': ['de'], '中': ['zhōng'], '了': ['le', 'liǎo'], '著': ['zhe', 'zháo', 'zhāo'], '和': ['hé', 'hàn'], '得': ['de', 'dé', 'děi'],
  '地': ['de', 'dì'], '會': ['huì'], '要': ['yào'], '看': ['kàn'], '那': ['nà'], '調': ['diào'], '上': ['shàng', 'shang'], '下': ['xià', 'xia'],
  '來': ['lái', 'lai'], '去': ['qù', 'qu'], '過': ['guò', 'guo'], '是': ['shì'], '在': ['zài'], '有': ['yǒu'], '就': ['jiù'], '也': ['yě'], '還': ['hái', 'huán'],
  '為': ['wèi', 'wéi'], '說': ['shuō'], '把': ['bǎ'], '給': ['gěi'], '個': ['gè', 'ge'], '這': ['zhè'], '什': ['shén'], '麼': ['me'], '們': ['men'], '很': ['hěn'] };
for (let [w, py] of Object.entries(readings)) {
  const def = pp(w);
  // 單字：只在 pinyin-pro 的預設音不是簡編本收的任何一個讀音時才改（例如 期 qī→qí、息 xī→xí、微 wēi→wéi）；
  // 改成簡編本裡跟原本拼法最接近的讀音。重編本才有的字不改；簡繁兩用的字（台 yí、万 mò、几 jī、据 jū）不改，免得「台灣」「几」被讀錯
  if (w.length === 1) {
    if (src[w] !== 'c' || CHAR_SKIP.includes(w)) continue;
    const list = alts[w] || [py]; if (list.includes(def)) continue;
    const base = x => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ü/g, 'v');
    py = list.find(x => base(x) === base(def)) || py;
    out[w] = py; nc++; continue;
  }
  // 辭典本身收了好幾個讀音（那裡 nǎ lǐ／nà lǐ、看起來 kān／kàn），pinyin-pro 判斷的是其中一個就不改
  if ((alts[w] || []).includes(def)) continue;
  {
    // 重編本才有的兩字詞多半是罕用詞（例如「傅說」fù yuè、「花都」huā dū），放進來會把一般句子切錯
    // （「師傅說」「花都開了」），所以重編本只補三個字以上的詞
    if (src[w] !== 'c' && w.length === 2) { skipped++; continue; }
    // 「一」「不」的變調（一起 yì qǐ、不是 bú shì）照 pinyin-pro 原本的規則，不用辭典的本調
    const d = def.split(' '), b = py.split(' ');
    [...w].forEach((ch, i) => { if (ch === '一' || ch === '不') b[i] = d[i]; });
    py = b.join(' ');
    if (def === py) continue;
    // 兩三個字的詞裡，常用虛詞被改成罕用音的（都會 dū huì、標的 biāo dì、中聽 zhòng tīng、調和 tiáo hé），
    // 很容易把「每年都會」「目標的」「生活中聽到」「單調和」切錯，這些詞不收
    if (w.length <= 3 && [...w].some((ch, i) => RISK[ch] && !RISK[ch].includes(b[i]))) { risky++; continue; }
  }
  out[w] = py; src[w] === 'c' ? nc++ : nr++;
}
const keys = Object.keys(out).sort();
const body = keys.map(k => k + ':' + out[k]).join('|');
fs.writeFileSync(V + 'mm-moe-pinyin.js',
  '/* 曼米中文：教育部辭典讀音表（自動產生，請勿手改；用 tools/moe-pinyin/ 重新產生）\n' +
  '   來源：中華民國教育部《國語辭典簡編本》（2014_20260929）優先，簡編本沒有的字詞用《重編國語辭典修訂本》（2015_20260929），CC BY-ND 3.0 TW。\n' +
  '   重編本只補三字以上的詞（兩字罕用詞容易把一般句子切錯）；「一」「不」維持變調。\n' +
  '   只收 pinyin-pro 預設判斷跟辭典不同的字詞（' + keys.length + ' 筆：簡編本 ' + nc + '、重編本 ' + nr + '）。由 mm-tw-pinyin.js 讀取後交給 pinyinPro.customPinyin()。 */\n' +
  'window.MM_MOE_PY="' + body + '";\n');
console.log('skipped revised 2-char', skipped, 'risky', risky, 'wrote', keys.length, 'concised', nc, 'revised', nr, 'bytes', Buffer.byteLength(body));
