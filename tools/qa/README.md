# 桌遊與即時活動的自動試玩

不需要真的 Firebase：資料庫是假的（`lib.js` 的 `newDb`），不會碰到正式的學生資料。

| 檔案 | 用途 |
|---|---|
| `solo.js` | 一個人對電腦，亂按到結束。`OUT=資料夾 WARP=12 SEC=45 W=390 H=740 node solo.js love mine:map=big` |
| `live.js` | 老師一頁＋多個學生頁一起玩，會拍等候室、牌桌、結束、排行。`OUT=資料夾 N=4 BOTS=0 W=1366 H=650 SW=390 SH=740 WARP=8 SEC=45 TAG=a node live.js gem` |
| `tut.js` | 教學一步一步走完：要點的地方看不看得到、有沒有被蓋住。`W=390 H=664 OUT=資料夾 node tut.js mine rummi:ver=vocab` |
| `drag.js` | 拖牌：牌有沒有跟著手（或滑鼠）、放下去算不算數。`W=1920 H=950 node drag.js love mine`（`TOUCH=1` 用手指） |
| `lines.js` | 換行：標點跑到行首、上引號留在行尾、詞被從中間斷開。看設定頁、規則、教學、玩的時候。`W=390 H=664 node lines.js love` |
| `rules.js` | 規則視窗：是不是從最上面開始、關閉按鈕看不看得到、有沒有東西凸出去。`W=390 H=664 node rules.js joker mine` |
| `edge.js` | 自動玩的時候，牌（轉斜的手牌會先轉正再量）和按鈕上的字有沒有被切掉、貼到邊、壓到木框。`W=390 H=664 SEC=20 node edge.js love gem` |
| `ink.js` | 量真正的筆畫有沒有被切掉（上下左右），`edge.js` 只看文字框。`W=844 H=340 node ink.js mj:ver=vocab,phon=both`；`HOST=1 W=1366 H=650` 看老師的投影畫面 |
| `away.js` | 教室裡的意外：一個學生斷網再連上、一個關掉網頁再進來、老師重新整理。`OUT=資料夾 node away.js love mine` |
| `slow.js` | 網路很慢的學生：名字欄、等候室幾秒出來，遊戲開始後才抓的檔案、看得到但還沒載好的圖。`KBPS=150 RTT=120 WAIT=8 OUT=資料夾 node slow.js love avalon:roles=all` |
| `hide.js` | 老師切到別的分頁（瀏覽器把計時器放慢）時，學生還順不順。`N=4 node hide.js love joker`；`OLD=1` 是以前的情況 |
| `class.js` | 一整堂課：同一個房間連續換遊戲、兩個同名學生、遲到的學生、提早結束、再玩一局、不鎖屏、有沒有留下上一局的東西。`PLAY=3 node class.js love mine quiz joker` |
| `over.js` | 兩段字有沒有疊在一起（名牌、狀態列、按鈕）。人數最多、最窄的手機最容易出事：`W=360 H=640 node over.js rummi:ver=num,bots=3`；`HOST=1 N=6 LONG=1 W=1366 H=650` 看老師畫面＋長名字；`CSS='…'` 故意放回一個錯，確認真的抓得到 |
| `fast.js` | 順不順：把電腦放慢 4 倍、用真的觸控點，量「按下去到畫面變」要多久（0.2 秒以內算順）和停頓的次數。`SEC=20 SLOW=4 node fast.js mj:ver=vocab rummi` |
| `rooms.js` | 多人遊戲的每一個畫面（設定頁、等待室、倒數、玩、結束；老師和學生）：明明放得下卻斷在中間的字、標點跑到行首、左右超出。`ENG=wk26 W=390 H=664 node rooms.js love joker`；不寫遊戲就全部 |
| `setbrk.js` | 只看設定頁的選項按鈕，一次量好幾種寬度。`ENG=wk26 W=360,390,430 node setbrk.js` |
| `btn.js` | 按鈕裡的字有沒有超出按鈕的框（含花邊）。`node btn.js 734x343,667x331 rummi:ver=vocab mj` |
| `early.js` | 老師隨時按「結束」，都要出現最後排行，而且沒有錯誤。`AT=100,2500 node early.js sgs avalon` |
| `final.js` | 最後排行（頒獎台）：直接放進一份結果來看。`N=6,20 SZ=1366x650,390x664 LONG=1 GR=1 node final.js love quiz joker:vs=team` |
| `lobby.js`、`lobby-groups.js` | 老師的等待室、打開「分組比賽」的樣子，要不要捲。`W=768 H=1024 N=20 node lobby.js love` |
| `host.js` | 老師投影畫面，照時間拍（阿瓦隆、小丑牌也可以）。`W=1920 H=950 N=12 AT=3000,9000 node host.js joker:ver=vocab` |
| `short.js`、`goal.js` | 矮的電腦視窗要不要捲；「目標」說明浮在桌上時會不會擠到牌。`node short.js 1366x544 love`、`node goal.js 390x664,1366x650 love` |
| `activities.js` | 桌遊以外的活動：學生橫拿、直拿手機時要不要捲。`SZ=734x343,390x664 node activities.js quiz whack` |
| `phone-student.js`、`phone-teacher.js` | 走真的路：學生從班級連結進平台、老師用手機從課堂活動點進去。`ENG=wk26 node phone-student.js love` |
| `pc-nav.js`、`pc-loop.js`、`pc-class.js` | 老師用電腦走真的路：占滿整個視窗、小把手、整個流程回到平台、上課中開遊戲。`W=1366 H=650 node pc-nav.js love` |
| `sheet.py` | 把幾張截圖拼成一張：`python3 sheet.py 輸出.png 高 名字:寬 名字:寬` |

常用選項：`ENG=wk26 WK26=…/pw_run.sh`（用 Safari 核心）、`AT=秒`（`solo.js` 在那個時候拍一張）、遊戲後面可以加設定（`love:goal=1,phon=both`）、`LONG=1`（很長的外文名字）、`SIZES=1920x950,390x664 AT=6`（同一時間拍其他尺寸）、`RELOAD=秒`（老師中途重新整理）、`JIT=250`（網路忽快忽慢：每一筆資料慢 0～250 毫秒才到）。

報表會列出：有沒有玩完、畫面多出幾 px、左右能不能捲動、寫到不該寫的資料（越權）、程式錯誤、奇怪的文字（undefined、空的括號、老師畫面出現「你」）。
