/* 曼米中文 · 三國殺「原版」：桌遊標準版規則（108 張牌、25 位武將、距離、無懈可擊、判定）。簡化版在 sgs.js。
   規則照標準版，不要自己改；說明文字是自己寫的。只會加好處的「可以」（英姿、集智、連營、梟姬、閉月、天妒、克己）自動發動，少按幾次。
   寫法：整局是一個 generator（game），需要有人決定時 yield 一個「問題」；st 只存種子和所有人的決定（dc），
   老師重新整理時從頭重跑一次就回到原來的樣子。所以裡面的亂數一定要用 G.rnd，不可以用 Math.random（電腦玩家除外）。
   問題：{ s:[要回答的位子], m:"中文|English"（#0 是 0 號位子的名字）, o:[選項] 或 oi:{位子:[選項]}, no:"不要的文字"（空的＝一定要選）, show:[亮出來的牌], ai }
   選項：{ l:"名稱|English", cs:[可以選的牌], n:[最少,最多], tg:[可以選的人], tn:[最少,最多], as:當成哪種牌, sk:哪個技能, f:再檢查一次 }
   回答：{ o:第幾個選項（-1＝不要）, c:[牌], t:[位子] } */
(function(){
  var MG = window.MG, esc = MG.esc, SU = ["♠︎", "♥︎", "♣︎", "♦︎"], NO = ["", "A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
  // z：b 基本、t 錦囊、d 延時錦囊、w 武器、a 防具、p ＋1 馬、m －1 馬；r：攻擊範圍
  var K = {
    sha: { n: "殺", en: "Slash", e: "⚔️", z: "b", d: "對攻擊範圍內的一個人使用。他沒有出「閃」就扣 1 血。一回合只能用 1 張。", de: "Use on a player within your attack range. They lose 1 HP unless they play a Dodge. Once per turn." },
    shan: { n: "閃", en: "Dodge", e: "💨", z: "b", d: "抵消別人對你用的「殺」。", de: "Cancels a Slash used on you." },
    tao: { n: "桃", en: "Peach", e: "🍑", z: "b", d: "自己回 1 血；有人快死的時候，也可以用來救他。", de: "Heal 1 HP, or save a player who is dying." },
    wu: { n: "無中生有", en: "Draw Two", e: "🎁", z: "t", d: "抽 2 張牌。", de: "Draw 2 cards." },
    chai: { n: "過河拆橋", en: "Dismantle", e: "🔨", z: "t", d: "丟掉一個人的 1 張牌（手牌、裝備或判定區的牌）。", de: "Discard 1 card from a player (hand, equipment or judgment area)." },
    shun: { n: "順手牽羊", en: "Steal", e: "🐑", z: "t", d: "拿走距離 1 的人的 1 張牌（手牌、裝備或判定區的牌）。", de: "Take 1 card from a player at distance 1." },
    jie: { n: "借刀殺人", en: "Borrowed Sword", e: "🤺", z: "t", d: "叫一個有武器的人對你指定的人用「殺」；他不用的話，武器給你。", de: "A player with a weapon must Slash someone you choose, or give you the weapon." },
    juedou: { n: "決鬥", en: "Duel", e: "🥊", z: "t", d: "從對方開始，兩個人輪流出「殺」。先不出的人扣 1 血。", de: "Starting with them, take turns playing Slash. The first who does not loses 1 HP." },
    nan: { n: "南蠻入侵", en: "Invasion", e: "🐘", z: "t", d: "其他每個人要出「殺」，不然扣 1 血。", de: "Everyone else must play a Slash or lose 1 HP." },
    jian: { n: "萬箭齊發", en: "Rain of Arrows", e: "🏹", z: "t", d: "其他每個人要出「閃」，不然扣 1 血。", de: "Everyone else must play a Dodge or lose 1 HP." },
    yuan: { n: "桃園結義", en: "Peach Garden", e: "🌸", z: "t", d: "每個受傷的人都回 1 血。", de: "Every wounded player heals 1 HP." },
    gu: { n: "五穀豐登", en: "Harvest", e: "🌾", z: "t", d: "翻開和活著的人一樣多的牌，從你開始，每人選 1 張拿走。", de: "Reveal one card per living player. Starting with you, each player takes one." },
    wuxie: { n: "無懈可擊", en: "Nullify", e: "🚫", z: "t", d: "抵消一張錦囊牌對一個人的效果，也可以抵消別人的「無懈可擊」。", de: "Cancels a trick card for one player. It can also cancel another Nullify." },
    le: { n: "樂不思蜀", en: "Indulgence", e: "🛋️", z: "d", d: "放在一個人面前。他的判定階段翻一張牌，不是♥︎就跳過出牌階段。", de: "Place in front of a player. On their turn they flip a card. If it is not ♥︎, they skip the action phase." },
    dian: { n: "閃電", en: "Lightning", e: "⚡", z: "d", d: "放在自己面前。判定翻到♠︎2～9就扣 3 血；沒有的話，移到下一個人面前。", de: "Place in front of yourself. If the flipped card is ♠︎2–9, lose 3 HP. If not, it moves to the next player." },
    nu: { n: "諸葛連弩", en: "Crossbow", e: "🎯", z: "w", r: 1, d: "攻擊範圍 1。「殺」沒有次數限制。", de: "Range 1. No limit on Slashes." },
    cixiong: { n: "雌雄雙股劍", en: "Twin Swords", e: "⚔️", z: "w", r: 2, d: "攻擊範圍 2。對異性用「殺」的時候，可以讓他選：丟 1 張手牌，或讓你抽 1 張牌。", de: "Range 2. When you Slash the opposite sex, they discard 1 card or you draw 1." },
    qinggang: { n: "青釭劍", en: "Qinggang Sword", e: "🗡️", z: "w", r: 2, d: "攻擊範圍 2。你的「殺」無視對方的防具。", de: "Range 2. Your Slashes ignore armor." },
    hanbing: { n: "寒冰劍", en: "Frost Blade", e: "❄️", z: "w", r: 2, d: "攻擊範圍 2。「殺」要讓對方扣血的時候，可以改成丟掉他 2 張牌。", de: "Range 2. Instead of dealing damage with a Slash, you may discard 2 of their cards." },
    qinglong: { n: "青龍偃月刀", en: "Dragon Blade", e: "🐉", z: "w", r: 3, d: "攻擊範圍 3。「殺」被「閃」抵消的時候，可以對同一個人再用一張「殺」。", de: "Range 3. When your Slash is dodged, you may Slash the same player again." },
    zhangba: { n: "丈八蛇矛", en: "Serpent Spear", e: "🐍", z: "w", r: 3, d: "攻擊範圍 3。可以把 2 張手牌當一張「殺」。", de: "Range 3. You may use 2 hand cards as a Slash." },
    guanshi: { n: "貫石斧", en: "Rock Axe", e: "🪓", z: "w", r: 3, d: "攻擊範圍 3。「殺」被「閃」抵消的時候，可以丟 2 張牌，讓對方還是扣血。", de: "Range 3. When your Slash is dodged, you may discard 2 cards to hit anyway." },
    fangtian: { n: "方天畫戟", en: "Sky Halberd", e: "🔱", z: "w", r: 4, d: "攻擊範圍 4。「殺」是最後一張手牌的時候，最多可以打 3 個人。", de: "Range 4. If the Slash is your last hand card, you may choose up to 3 targets." },
    qilin: { n: "麒麟弓", en: "Kirin Bow", e: "🏹", z: "w", r: 5, d: "攻擊範圍 5。「殺」讓對方扣血的時候，可以丟掉他的一匹馬。", de: "Range 5. When your Slash deals damage, you may discard one of their horses." },
    bagua: { n: "八卦陣", en: "Eight Trigrams", e: "☯️", z: "a", d: "要出「閃」的時候可以判定，翻到紅色就算出了「閃」。", de: "When you need a Dodge, you may flip a card. Red counts as a Dodge." },
    renwang: { n: "仁王盾", en: "Nioh Shield", e: "🛡️", z: "a", d: "黑色的「殺」對你沒有用。", de: "Black Slashes have no effect on you." },
    ma1: { n: "＋1 馬", en: "+1 Horse", e: "🐴", z: "p", d: "別人和你的距離＋1。", de: "Other players' distance to you is +1." },
    ma0: { n: "－1 馬", en: "−1 Horse", e: "🐎", z: "m", d: "你和別人的距離－1。", de: "Your distance to other players is −1." }
  };
  // 標準版 104 張＋EX 4 張（寒冰劍 ♠︎2、仁王盾 ♣︎2、閃電 ♥︎Q、無懈可擊 ♦︎Q）：花色 → [牌, 點數…]
  var DK = []; [[0, "juedou 1", "dian 1", "cixiong 2", "bagua 2", "hanbing 2", "chai 3 4 12", "shun 3 4 11", "qinglong 5", "ma1 5", "le 6", "qinggang 6", "sha 7 8 8 9 9 10 10", "nan 7 13", "wuxie 11", "zhangba 12", "ma0 13"],
    [2, "juedou 1", "nu 1", "sha 2 3 4 5 6 7 8 8 9 9 10 10 11 11", "bagua 2", "renwang 2", "chai 3 4", "ma1 5", "le 6", "nan 7", "jie 12 13", "wuxie 12 13"],
    [1, "yuan 1", "jian 1", "shan 2 2 13", "tao 3 4 6 7 8 9 12", "gu 3 4", "qilin 5", "ma0 5", "le 6", "wu 7 8 9 11", "sha 10 10 11", "chai 12", "dian 12", "ma1 13"],
    [3, "juedou 1", "nu 1", "shan 2 2 3 4 5 6 7 8 9 10 11 11", "shun 3 4", "guanshi 5", "sha 6 7 8 9 10 13", "tao 12", "fangtian 12", "wuxie 12", "ma0 13"]
  ].forEach(function(x){ x.slice(1).forEach(function(l){ l = l.split(" "); l.slice(1).forEach(function(n){ DK.push({ k: l[0], s: x[0], n: Number(n) }); }); }); });
  // k 勢力、x 性別、s 技能 [名字, 中文, 英文, 主公技]
  var H = {
    caocao: { n: "曹操", en: "Cao Cao", e: "👑", k: "魏", x: "m", hp: 4, s: [["奸雄", "扣血以後，可以拿走讓你扣血的那張牌。", "After you lose HP to a card, you may take that card."], ["護駕", "主公技：要出「閃」的時候，可以請其他魏國武將幫你出。", "Lord skill: when you need a Dodge, other Wei heroes may play it for you.", 1]] },
    simayi: { n: "司馬懿", en: "Sima Yi", e: "🦅", k: "魏", x: "m", hp: 3, s: [["反饋", "扣血以後，可以拿讓你扣血的人的 1 張牌。", "After you are damaged, you may take 1 card from the attacker."], ["鬼才", "任何人判定的時候，可以用 1 張手牌換掉判定牌。", "When anyone flips a judgment card, you may replace it with a hand card."]] },
    xiahou: { n: "夏侯惇", en: "Xiahou Dun", e: "👁️", k: "魏", x: "m", hp: 4, s: [["剛烈", "扣血以後可以判定，不是♥︎的話，讓你扣血的人要選：丟 2 張手牌，或扣 1 血。", "After you are damaged, you may flip a card. If it is not ♥︎, the attacker discards 2 hand cards or loses 1 HP."]] },
    zhangliao: { n: "張遼", en: "Zhang Liao", e: "🌪️", k: "魏", x: "m", hp: 4, s: [["突襲", "抽牌階段可以不抽牌，改成拿最多 2 個人的各 1 張手牌。", "Instead of drawing, you may take 1 hand card from each of up to 2 players."]] },
    xuchu: { n: "許褚", en: "Xu Chu", e: "🐗", k: "魏", x: "m", hp: 4, s: [["裸衣", "抽牌階段可以少抽 1 張，這回合你的「殺」和「決鬥」多扣 1 血。", "You may draw 1 fewer card. This turn your Slash and Duel deal +1 damage."]] },
    guojia: { n: "郭嘉", en: "Guo Jia", e: "📜", k: "魏", x: "m", hp: 3, s: [["天妒", "你的判定牌可以拿到手上。", "You take your own judgment cards."], ["遺計", "每扣 1 血，可以看牌堆最上面 2 張牌，再分給任何人（也可以給自己）。", "For each HP you lose, look at 2 cards and give them to any players, including yourself."]] },
    zhenji: { n: "甄姬", en: "Lady Zhen", e: "🌊", k: "魏", x: "f", hp: 3, s: [["傾國", "黑色的手牌可以當「閃」。", "You may use black hand cards as Dodge."], ["洛神", "回合開始可以判定，黑色就拿走，可以一直翻到紅色為止。", "At the start of your turn, you may flip cards. Keep black ones and flip again until red."]] },
    liubei: { n: "劉備", en: "Liu Bei", e: "🤝", k: "蜀", x: "m", hp: 4, s: [["仁德", "可以把任意張手牌給別人；同一個出牌階段給到第 2 張時，回 1 血。", "Give any number of hand cards to others. When you have given 2 this phase, heal 1 HP."], ["激將", "主公技：要用「殺」的時候，可以請其他蜀國武將幫你出。", "Lord skill: when you need a Slash, other Shu heroes may play it for you.", 1]] },
    guanyu: { n: "關羽", en: "Guan Yu", e: "🧔", k: "蜀", x: "m", hp: 4, s: [["武聖", "紅色的牌可以當「殺」。", "You may use red cards as Slash."]] },
    zhangfei: { n: "張飛", en: "Zhang Fei", e: "😤", k: "蜀", x: "m", hp: 4, s: [["咆哮", "「殺」沒有次數限制。", "No limit on Slashes."]] },
    zhuge: { n: "諸葛亮", en: "Zhuge Liang", e: "🪭", k: "蜀", x: "m", hp: 3, s: [["觀星", "回合開始可以看牌堆最上面的牌（和活著的人一樣多，最多 5 張），重新決定放在最上面或最下面、什麼順序。", "At the start of your turn, look at the top cards (one per living player, up to 5) and put them on the top or bottom in any order."], ["空城", "沒有手牌的時候，不能對你用「殺」和「決鬥」。", "With no hand cards, you cannot be targeted by Slash or Duel."]] },
    zhaoyun: { n: "趙雲", en: "Zhao Yun", e: "🐲", k: "蜀", x: "m", hp: 4, s: [["龍膽", "「殺」可以當「閃」，「閃」可以當「殺」。", "You may use Slash as Dodge and Dodge as Slash."]] },
    machao: { n: "馬超", en: "Ma Chao", e: "🏇", k: "蜀", x: "m", hp: 4, s: [["馬術", "你和別人的距離－1。", "Your distance to others is −1."], ["鐵騎", "用「殺」的時候可以判定，紅色的話對方不能用「閃」。", "When you Slash, you may flip a card. If red, they cannot Dodge."]] },
    huangyue: { n: "黃月英", en: "Huang Yueying", e: "🔧", k: "蜀", x: "f", hp: 3, s: [["集智", "用錦囊牌（延時的不算）的時候，抽 1 張牌。", "When you use a trick card (not a delayed one), draw 1 card."], ["奇才", "用錦囊牌沒有距離限制。", "Your trick cards have no distance limit."]] },
    sunquan: { n: "孫權", en: "Sun Quan", e: "🐯", k: "吳", x: "m", hp: 4, s: [["制衡", "每回合一次：丟掉任意張牌，抽一樣多的牌。", "Once a turn: discard any number of cards and draw the same number."], ["救援", "主公技：其他吳國武將用「桃」救你的時候，多回 1 血。", "Lord skill: when another Wu hero saves you with a Peach, heal 1 extra HP.", 1]] },
    ganning: { n: "甘寧", en: "Gan Ning", e: "🔔", k: "吳", x: "m", hp: 4, s: [["奇襲", "黑色的牌可以當「過河拆橋」。", "You may use black cards as Dismantle."]] },
    lvmeng: { n: "呂蒙", en: "Lü Meng", e: "📚", k: "吳", x: "m", hp: 4, s: [["克己", "出牌階段沒有用過「殺」，就不用丟牌。", "If you did not use a Slash in your action phase, you skip discarding."]] },
    huanggai: { n: "黃蓋", en: "Huang Gai", e: "💪", k: "吳", x: "m", hp: 4, s: [["苦肉", "出牌階段可以扣 1 血，抽 2 張牌（次數不限）。", "In your action phase, you may lose 1 HP to draw 2 cards, any number of times."]] },
    zhouyu: { n: "周瑜", en: "Zhou Yu", e: "🔥", k: "吳", x: "m", hp: 3, s: [["英姿", "抽牌多抽 1 張。", "Draw 1 extra card."], ["反間", "每回合一次：讓一個人猜一種花色，再拿你 1 張手牌；花色猜錯，他扣 1 血。", "Once a turn: a player names a suit, then takes 1 of your hand cards. If the suit is wrong, they lose 1 HP."]] },
    daqiao: { n: "大喬", en: "Da Qiao", e: "🌺", k: "吳", x: "f", hp: 3, s: [["國色", "♦︎的牌可以當「樂不思蜀」。", "You may use ♦︎ cards as Indulgence."], ["流離", "別人對你用「殺」的時候，可以丟 1 張牌，把「殺」轉給你攻擊範圍內的另一個人。", "When you are Slashed, you may discard 1 card to pass it to another player in your range."]] },
    luxun: { n: "陸遜", en: "Lu Xun", e: "🌙", k: "吳", x: "m", hp: 3, s: [["謙遜", "不能對你用「順手牽羊」和「樂不思蜀」。", "You cannot be targeted by Steal or Indulgence."], ["連營", "失去最後一張手牌的時候，抽 1 張牌。", "When you lose your last hand card, draw 1 card."]] },
    sunshang: { n: "孫尚香", en: "Sun Shangxiang", e: "🏹", k: "吳", x: "f", hp: 3, s: [["結姻", "每回合一次：丟 2 張手牌，選一個受傷的男性武將，你和他各回 1 血。", "Once a turn: discard 2 hand cards and choose a wounded male hero. You both heal 1 HP."], ["梟姬", "每失去 1 張裝備，抽 2 張牌。", "Each time you lose an equipment card, draw 2 cards."]] },
    huatuo: { n: "華佗", en: "Hua Tuo", e: "💊", k: "群", x: "m", hp: 3, s: [["急救", "不是你的回合的時候，紅色的牌可以當「桃」。", "Outside your turn, you may use red cards as Peach."], ["青囊", "每回合一次：丟 1 張手牌，讓一個受傷的人回 1 血。", "Once a turn: discard 1 hand card to heal a wounded player 1 HP."]] },
    lubu: { n: "呂布", en: "Lü Bu", e: "👹", k: "群", x: "m", hp: 4, s: [["無雙", "你的「殺」要 2 張「閃」才能抵消；和你決鬥的人每次要出 2 張「殺」。", "Your Slash needs 2 Dodges. In a Duel with you, others must play 2 Slashes each time."]] },
    diaochan: { n: "貂蟬", en: "Diaochan", e: "🎭", k: "群", x: "f", hp: 3, s: [["離間", "每回合一次：丟 1 張牌，選 2 個男性武將，讓先選的人對後選的人「決鬥」（不能用無懈可擊）。", "Once a turn: discard 1 card and choose 2 male heroes. The first duels the second. It cannot be nullified."], ["閉月", "回合結束的時候，抽 1 張牌。", "At the end of your turn, draw 1 card."]] }
  }, HL = Object.keys(H), KE = { "魏": "Wei", "蜀": "Shu", "吳": "Wu", "群": "Other" }, KC = { "魏": "#3F6FA8", "蜀": "#B5392E", "吳": "#3E7A5C", "群": "#77706A" };
  var ROLE = { 2: "ZF", 3: "ZFN", 4: "ZCFN", 5: "ZCFFN", 6: "ZCFFFN", 7: "ZCCFFFN", 8: "ZCCFFFFN" }, WIN = {};
  function red(c){ return DK[c].s % 2 === 1; }

  // ================= 規則 =================
  function build(st){
    var n = st.n, rnd = MG.rng(st.sd), p = [], pile = MG.shuffle(DK.map(function(_, i){ return i; }), rnd), dis = [], G = { p: p, cur: 0, ph: "pick", tb: [], lg: [], ln: 0, sus: [], win: "", ask: null, kn: 0, limbo: [], tn: 0, pile: pile, dis: dis }, E = { G: G }, i;
    var rs = MG.shuffle(ROLE[n].split(""), rnd); for(i = 0; i < n; i++){ p.push({ r: rs[i], hr: "", hp: 0, mx: 0, al: 1, h: [], eq: {}, jd: [], ki: 0 }); G.sus.push(0); } G.cur = rs.indexOf("Z");
    function log(m, cs){ G.lg.push({ m: m, c: cs || null, n: ++G.ln }); if(G.lg.length > 12) G.lg.shift(); } function table(cs){ G.tb = cs.slice(-5); }
    function is(j, h){ return p[j].hr === h && p[j].al; } function order(from, self){ var r = []; for(var q = self ? 0 : 1; q < n; q++) if(p[(from + q) % n].al) r.push((from + q) % n); return r; }
    function alive(){ return order(0, 1); } function eqs(j){ return ["w", "a", "p", "m"].map(function(z){ return p[j].eq[z]; }).filter(function(c){ return c != null; }); } function own(j){ return p[j].h.concat(eqs(j)); } function any(j){ return own(j).length + p[j].jd.length > 0; }
    function wp(j){ return p[j].eq.w == null ? "" : DK[p[j].eq.w].k; }
    function dist(a, b, no){   // no：假裝這些牌已經用掉了
      var l = alive(), d = Math.abs(l.indexOf(a) - l.indexOf(b)); d = Math.min(d, l.length - d); if(p[a].eq.m != null && (no || []).indexOf(p[a].eq.m) < 0) d--; if(is(a, "machao")) d--; if(p[b].eq.p != null) d++; return Math.max(1, d); }
    function range(a, no){ return p[a].eq.w != null && (no || []).indexOf(p[a].eq.w) < 0 ? K[wp(a)].r : 1; } function inR(a, b, no){ return a !== b && p[b].al && dist(a, b, no) <= range(a, no); }
    function shaOk(j){ return p[j].al && !(is(j, "zhuge") && !p[j].h.length); }
    // ---------- 牌的移動 ----------
    function take(){ if(!pile.length){ if(!dis.length) return null; MG.shuffle(dis.splice(0), rnd).forEach(function(c){ pile.push(c); }); } return pile.pop(); }
    function draw(j, k){ var r = [], c; while(k-- > 0 && (c = take()) != null){ p[j].h.push(c); r.push(c); } return r; }
    function drop(cs){ cs.forEach(function(c){ dis.push(c); }); }
    function lose(j, cs, to){   // 從 j 的手牌、裝備、判定區拿走 cs；to：undefined 丟掉、數字給人、"x" 先放著
      var q = p[j], h0 = q.h.length, e = 0; cs.forEach(function(c){ var y = q.h.indexOf(c); if(y >= 0){ q.h.splice(y, 1); return; } ["w", "a", "p", "m"].forEach(function(z){ if(q.eq[z] === c){ delete q.eq[z]; e++; } }); q.jd = q.jd.filter(function(d){ return d.c !== c; }); });
      if(to === undefined) drop(cs); else if(to !== "x") cs.forEach(function(c){ p[to].h.push(c); }); if(!q.al) return;
      if(e && q.hr === "sunshang"){ draw(j, 2 * e); log("✨ #" + j + " 用「梟姬」抽 " + 2 * e + " 張|#" + j + " drew " + 2 * e + " (skill)"); } if(h0 && !q.h.length && q.hr === "luxun"){ draw(j, 1); log("✨ #" + j + " 用「連營」抽 1 張|#" + j + " drew 1 (skill)"); }
    }
    function heal(j, k){ p[j].hp = Math.min(p[j].mx, p[j].hp + k); }
    function blame(a, b, w){ var z = rs.indexOf("Z"); if(a < 0 || a === z || a === b) return; if(b === z) G.sus[a] += w; else if(G.sus[b] > 0) G.sus[a] -= w; else if(G.sus[b] < 0) G.sus[a] += w; }
    // ---------- 問問題 ----------
    function* ask(a){ if(a.ai1){ var f = a.ai1; a.ai = function(){ return f; }; } var r = yield a; return r; }   // 回傳 [位子, 回答, 選項]
    function* yes(j, m, ai, l, show){ var r = yield* ask({ s: [j], m: m, o: [{ l: l || "好|Yes" }], no: "不要|No", show: show, ai: function(){ return ai === false ? { o: -1 } : { o: 0 }; } }); return r[1].o === 0; }
    function* pick(j, t, m, noJudge, noHand){   // j 從 t 身上選一張牌；手牌看不到，隨機拿
      var o = [], q = p[t]; if(q.h.length && !noHand) o.push({ l: "手牌|Hand", v: -1 }); eqs(t).forEach(function(c){ o.push({ l: K[DK[c].k].n + "|" + K[DK[c].k].en, v: c }); }); if(!noJudge) q.jd.forEach(function(d){ o.push({ l: K[d.k].n + "（判定區）|" + K[d.k].en, v: d.c }); }); if(!o.length) return null; var r = 0;
      if(o.length > 1) r = (yield* ask({ s: [j], m: m, o: o, no: "", ai: function(){ var fr = E.foe(j, t) < 0, b = 0; o.forEach(function(x, y){ if(fr ? x.l.indexOf("判定區") > 0 : x.v >= 0 && x.l.indexOf("判定區") < 0 && Math.random() < 0.6) b = y; }); return { o: b }; } }))[1].o; r = o[r].v; return r === -1 ? q.h[Math.floor(rnd() * q.h.length)] : r;
    }
    // ---------- 可以當什麼牌 ----------
    function asSha(j){ return own(j).filter(function(c){ var inH = p[j].h.indexOf(c) >= 0; return (inH && DK[c].k === "sha") || (is(j, "guanyu") && red(c)) || (inH && is(j, "zhaoyun") && DK[c].k === "shan"); }); }
    function asShan(j){ return p[j].h.filter(function(c){ return DK[c].k === "shan" || (is(j, "zhaoyun") && DK[c].k === "sha") || (is(j, "zhenji") && !red(c)); }); }
    function asTao(j){ return own(j).filter(function(c){ return (p[j].h.indexOf(c) >= 0 && DK[c].k === "tao") || (is(j, "huatuo") && G.cur !== j && red(c)); }); }
    function shaOpts(j, noJi){ var o = [], c = asSha(j), l; if(c.length) o.push({ l: "殺|Slash", as: "sha", cs: c, n: [1, 1] }); if(wp(j) === "zhangba" && p[j].h.length >= 2) o.push({ l: "丈八蛇矛：2 張當殺|Spear: 2 cards as Slash", as: "sha", sk: "zhangba", cs: p[j].h.slice(), n: [2, 2] }); l = is(j, "liubei") && p[j].r === "Z" && !noJi && order(j).some(function(q){ return H[p[q].hr].k === "蜀"; }); if(l) o.push({ l: "激將：請人幫忙|Ask Shu heroes", sk: "激將", ji: 1 }); return o; }
    function played(j){ if(j === G.cur && G.ph === "play") G.us = 1; }
    function* help(j, k, m){ var l = order(j).filter(function(q){ return H[p[q].hr].k === (k === "sha" ? "蜀" : "魏"); }), x; for(var q = 0; q < l.length; q++){ if(!p[l[q]].al) continue; x = k === "sha" ? yield* needSha(l[q], m, true, j) : yield* needShan(l[q], m, false, true, j); if(x) return x; } return null; }
    function* needSha(j, m, noJi, hp, ai){   // 出一張殺；回傳牌（已經離開手牌，還沒進棄牌堆）或 null
      var jd = noJi; while(true){ var o = shaOpts(j, jd); if(!o.length) return null; var r = yield* ask({ s: [j], m: m, o: o, no: "不出|No", ai: function(){ if(ai === false || (hp != null && E.foe(j, hp) >= 0)) return { o: -1 }; return E.low(j, o); } }); if(r[1].o < 0) return null; if(r[2].ji){ jd = true; log("✨ #" + j + " 用「激將」|#" + j + " asks Shu heroes for a Slash"); var x = yield* help(j, "sha", "要幫 #" + j + " 出「殺」嗎？|Play a Slash for #" + j + "?"); if(x) return x; continue; }
        lose(j, r[1].c, "x"); played(j); table(r[1].c); log("#" + j + " 出了「殺」|#" + j + " played Slash", r[1].c); return r[1].c; }
    }
    function* needShan(j, m, ig, noHu, hp){   // 出一張閃；回傳 true／false
      var bg = false, hu = noHu; while(p[j].al){ var o = [], c = asShan(j); if(c.length) o.push({ l: "閃|Dodge", as: "shan", cs: c, n: [1, 1] }); if(!ig && !bg && p[j].eq.a != null && DK[p[j].eq.a].k === "bagua") o.push({ l: "八卦陣：判定|Trigrams: flip a card", sk: "bagua", bg: 1 }); if(!hu && is(j, "caocao") && p[j].r === "Z" && order(j).some(function(q){ return H[p[q].hr].k === "魏"; })) o.push({ l: "護駕：請人幫忙|Ask Wei heroes", sk: "護駕", hu: 1 }); if(!o.length) return false;
        var r = yield* ask({ s: [j], m: m, o: o, no: "不出|No", ai: function(){ if(hp != null && E.foe(j, hp) >= 0) return { o: -1 }; var b = -1; o.forEach(function(x, y){ if(x.bg) b = y; }); return b >= 0 ? { o: b } : E.low(j, o); } }); if(r[1].o < 0) return false;
        if(r[2].bg){ bg = true; var x = yield* judge(j, "八卦陣|Eight Trigrams", function(c){ return red(c); }); if(!x.own) drop([x.c]); if(red(x.c)){ log("☯️ #" + j + " 的八卦陣閃開了|#" + j + " dodged with Trigrams"); return true; } continue; }
        if(r[2].hu){ hu = true; log("✨ #" + j + " 用「護駕」|#" + j + " asks Wei heroes for a Dodge"); if(yield* help(j, "shan", "要幫 #" + j + " 出「閃」嗎？|Play a Dodge for #" + j + "?")) return true; continue; }
        lose(j, r[1].c); table(r[1].c); log("#" + j + " 出了「閃」|#" + j + " played Dodge", r[1].c); return true; } return false;
    }
    function* judge(j, why, good){   // 判定；good(c)：對 j 來說好不好（給電腦想）
      var c = take(), own1 = false; if(c == null) return { c: 0, own: true }; var jz = { cs: [c] }; G.limbo.push(jz); table([c]); log("🎴 #" + j + " 判定「" + why.split("|")[0] + "」：" + SU[DK[c].s] + NO[DK[c].n] + "|#" + j + " flips " + SU[DK[c].s] + NO[DK[c].n] + " (" + why.split("|")[1] + ")", [c]);
      var l = order(G.cur, 1); for(var q = 0; q < l.length; q++) if(is(l[q], "simayi") && p[l[q]].h.length){ var s = l[q], r = yield* ask({ s: [s], m: "#" + j + " 的判定（" + why.split("|")[0] + "）是 " + SU[DK[c].s] + NO[DK[c].n] + "，要用「鬼才」換掉嗎？|Replace this judgment card with a hand card?", show: [c], o: [{ l: "鬼才：換掉|Replace", sk: "鬼才", cs: p[s].h.slice(), n: [1, 1] }], no: "不換|No", ai: function(){ var fr = s === j || E.foe(s, j) < 0, g = good(c), x; if(fr === g) return { o: -1 }; x = p[s].h.filter(function(z){ return good(z) === fr && DK[z].k !== "tao"; })[0]; return x == null || (E.foe(s, j) >= 0 && E.foe(s, j) < 0.6) ? { o: -1 } : { o: 0, c: [x] }; } }); if(r[1].o === 0){ lose(s, r[1].c, "x"); drop([c]); c = r[1].c[0]; jz.cs = [c]; table([c]); log("✨ #" + s + " 用「鬼才」換成 " + SU[DK[c].s] + NO[DK[c].n] + "|#" + s + " replaced it with " + SU[DK[c].s] + NO[DK[c].n], [c]); } }
      G.limbo.splice(G.limbo.indexOf(jz), 1); if(is(j, "guojia")){ p[j].h.push(c); own1 = true; log("✨ #" + j + " 用「天妒」拿走判定牌|#" + j + " takes the judgment card"); } return { c: c, own: own1 };
    }
    // ---------- 扣血、瀕死 ----------
    function* hurt(src, to, k, z){
      if(!p[to].al) return; p[to].hp -= k; log("💥 #" + to + " 扣 " + k + " 血|#" + to + " lost " + k + " HP"); if(p[to].hp <= 0) yield* dying(to, src); if(!p[to].al) return; var h = p[to].hr, r, q, l;
      if(h === "caocao" && z && z.cs.length && (yield* yes(to, "要用「奸雄」拿走這張牌嗎？|Take the card that hurt you?", true, "奸雄：拿走|Take it", z.cs))){ z.cs.splice(0).forEach(function(c){ p[to].h.push(c); }); log("✨ #" + to + " 用「奸雄」拿走牌|#" + to + " took the card"); }
      if(h === "simayi" && src >= 0 && src !== to && p[src].al && own(src).length && (yield* yes(to, "要用「反饋」拿 #" + src + " 的 1 張牌嗎？|Take 1 card from #" + src + "?", E.foe(to, src) > -1, "反饋：拿牌|Take a card"))){ r = yield* pick(to, src, "拿哪一張？|Which card?", true); lose(src, [r], to); log("✨ #" + to + " 用「反饋」拿了 #" + src + " 的 1 張牌|#" + to + " took a card from #" + src); }
      if(h === "xiahou" && src >= 0 && src !== to && p[src].al && (yield* yes(to, "要用「剛烈」嗎？（判定不是♥︎就反擊 #" + src + "）|Strike back at #" + src + "?", E.foe(to, src) > -1, "剛烈|Strike back"))){ r = yield* judge(to, "剛烈|Strike back", function(c){ return DK[c].s !== 1; }); if(!r.own) drop([r.c]); if(DK[r.c].s !== 1 && p[src].al){ q = { o: -1 }; if(p[src].h.length >= 2) q = (yield* ask({ s: [src], m: "#" + to + " 的「剛烈」：丟 2 張手牌，或扣 1 血|Discard 2 hand cards, or lose 1 HP", o: [{ l: "丟 2 張手牌|Discard 2", cs: p[src].h.slice(), n: [2, 2], dis: 1 }], no: "扣 1 血|Lose 1 HP", ai: function(){ return p[src].hp > 2 && p[src].h.length < 4 ? { o: -1 } : { o: 0, c: E.worst(src, p[src].h, 2) }; } }))[1]; if(q.o === 0){ lose(src, q.c); log("#" + src + " 丟了 2 張手牌|#" + src + " discarded 2", q.c); } else yield* hurt(to, src, 1, null); } }
      if(h === "guojia" && p[to].al) for(q = 0; q < k; q++){ l = draw(to, 2); log("✨ #" + to + " 用「遺計」|#" + to + " drew 2 to share"); while(l.length && order(to).length){ r = yield* ask({ s: [to], m: "遺計：可以把這些牌分給別人|You may give these cards to others", show: l.slice(), o: [{ l: "給他|Give", sk: "遺計", cs: l.slice(), n: [1, l.length], tg: order(to), tn: [1, 1] }], no: "剩下的自己留|Keep the rest", ai: function(){ return { o: -1 }; } }); if(r[1].o < 0) break; lose(to, r[1].c, r[1].t[0]); l = l.filter(function(c){ return r[1].c.indexOf(c) < 0; }); log("#" + to + " 給 #" + r[1].t[0] + " " + r[1].c.length + " 張牌|#" + to + " gave #" + r[1].t[0] + " " + r[1].c.length + " card(s)"); } }
    }
    function* dying(to, src){
      var l = order(G.cur, 1), q, j, r, k; for(q = 0; q < l.length && p[to].hp <= 0; q++){ j = l[q]; while(p[to].hp <= 0 && p[j].al && asTao(j).length){ r = yield* ask({ s: [j], m: (j === to ? "你快死了！要用「桃」嗎？|You are dying! Use a Peach?" : "#" + to + " 快死了，要用「桃」救他嗎？|#" + to + " is dying. Save them with a Peach?"), o: [{ l: "桃|Peach", as: "tao", cs: asTao(j), n: [1, 1] }], no: "不用|No", ai: function(){ return j === to || E.foe(j, to) < -0.9 ? { o: 0, c: [asTao(j)[0]] } : { o: -1 }; } }); if(r[1].o < 0) break; lose(j, r[1].c); k = to !== j && p[to].hr === "sunquan" && p[to].r === "Z" && H[p[j].hr].k === "吳" ? 2 : 1; heal(to, k); table(r[1].c); if(j !== to) blame(j, to, -2); log("🍑 #" + j + " 用「桃」" + (j === to ? "" : "救 #" + to) + "，回 " + k + " 血|#" + j + " used Peach: +" + k + " HP", r[1].c); } }
      if(p[to].hp <= 0) die(to, src);
    }
    function die(to, src){
      var q = p[to], a, z = rs.indexOf("Z"); q.al = 0; q.hp = 0; log("☠️ #" + to + "（" + E.R[q.r].n + "）倒下了|#" + to + " (" + E.R[q.r].en + ") is out"); drop(own(to).concat(q.jd.map(function(d){ return d.c; }))); q.h = []; q.eq = {}; q.jd = []; if(src >= 0 && src !== to) p[src].ki++;
      a = alive(); if(!p[z].al) G.win = a.length === 1 && p[a[0]].r === "N" ? "N" : "F"; else if(!a.some(function(j){ return p[j].r === "F" || p[j].r === "N"; })) G.win = "Z"; if(G.win) throw WIN;
      if(src >= 0 && p[src].al){ if(q.r === "F"){ draw(src, 3); log("🎁 #" + src + " 打敗反賊，抽 3 張|#" + src + " beat a rebel: +3 cards"); } else if(q.r === "C" && p[src].r === "Z"){ a = own(src); if(a.length) lose(src, a); log("#" + src + " 殺了忠臣，所有的牌都丟掉|#" + src + " killed a loyalist and loses all cards"); } }
    }
    // ---------- 無懈可擊 ----------
    function* nullify(k, src, to){   // 回傳 true＝被抵消了
      var off = false, l, r, w = "「" + K[k].n + "」", u; while(true){
        l = alive().filter(function(j){ return p[j].h.some(function(c){ return DK[c].k === "wuxie"; }); }); u = false;
        while(l.length){ var oi = {}; l.forEach(function(j){ oi[j] = [{ l: "無懈可擊|Nullify", as: "wuxie", cs: p[j].h.filter(function(c){ return DK[c].k === "wuxie"; }), n: [1, 1] }]; }); r = yield* ask({ s: l.slice(), keep: u, hid: 1, oi: oi, m: (off ? "有人抵消了" + w + "，要再用「無懈可擊」抵消回來嗎？|The " + K[k].en + " was nullified. Nullify that?" : (src >= 0 && src !== to ? "#" + src + " 對 #" + to + " 用" : "#" + to + " 的") + w + "，要用「無懈可擊」抵消嗎？|Use Nullify against " + K[k].en + " on #" + to + "?"), no: "不用|No", ai: function(j){ var good = { wu: 1, yuan: 1, gu: 1 }[k], f = j === to ? -5 : E.foe(j, to), want = good ? f > 1 : f < -0.9; if((k === "chai" || k === "shun") && src === j) want = false; if(off) want = src === j || (good ? f < -0.9 : f > 1.5); return want && Math.random() < 0.75 ? { o: 0, c: [oi[j][0].cs[0]] } : { o: -1 }; } }); if(r[1].o === 0){ lose(r[0], r[1].c); table(r[1].c); log("🚫 #" + r[0] + " 用了「無懈可擊」|#" + r[0] + " used Nullify", r[1].c); if(is(r[0], "huangyue")) draw(r[0], 1); off = !off; u = "y"; break; } l = l.filter(function(j){ return j !== r[0]; }); u = true; }
        if(u !== "y") return off;
      }
    }
    // ---------- 殺 ----------
    function* useSha(i, tg, cs){
      var z = { cs: cs.slice() }, q, t, r, x, col = cs.every(red) ? "r" : cs.every(function(c){ return !red(c); }) ? "b" : "", nod = {}; played(i); table(cs); tg = order(i).filter(function(j){ return tg.indexOf(j) >= 0; }); G.limbo.push(z); log("⚔️ #" + i + " 對 #" + tg.join("、#") + " 用「殺」|#" + i + " used Slash on #" + tg.join(", #"), cs); tg.forEach(function(j){ blame(i, j, 2); });
      for(q = 0; q < tg.length; q++){ t = tg[q]; if(is(t, "daqiao") && own(t).length){ x = order(t).filter(function(j){ return j !== i && tg.indexOf(j) < 0 && shaOk(j) && inR(t, j); }); if(x.length){ r = yield* ask({ s: [t], m: "要用「流離」把「殺」轉給別人嗎？|Discard 1 card to pass the Slash to another player?", o: [{ l: "流離：轉給他|Pass it", sk: "流離", cs: own(t), n: [1, 1], tg: x, tn: [1, 1], f: function(c, g){ return inR(t, g[0], c); } }], no: "不用|No", ai: function(){ var b = x.slice().sort(function(a, b){ return E.foe(t, b) - E.foe(t, a); })[0]; return E.foe(t, b) > -1 ? { o: 0, c: E.worst(t, p[t].h.length ? p[t].h : own(t), 1), t: [b] } : { o: -1 }; } }); if(r[1].o === 0){ lose(t, r[1].c); tg[q] = r[1].t[0]; log("✨ #" + t + " 用「流離」把「殺」轉給 #" + tg[q] + "|#" + t + " passed the Slash to #" + tg[q]); } } } }
      for(q = 0; q < tg.length; q++){ t = tg[q]; if(!p[t].al || !p[i].al) continue;
        if(is(i, "machao") && (yield* yes(i, "要對 #" + t + " 用「鐵騎」嗎？|Flip a card? If red, #" + t + " cannot dodge.", E.foe(i, t) > -1, "鐵騎|Iron Cavalry"))){ r = yield* judge(i, "鐵騎|Iron Cavalry", red); if(!r.own) drop([r.c]); if(red(r.c)){ nod[t] = 1; log("✨ #" + t + " 不能用「閃」|#" + t + " cannot dodge"); } }
        if(wp(i) === "cixiong" && H[p[i].hr].x !== H[p[t].hr].x && (yield* yes(i, "要用「雌雄雙股劍」嗎？|Use Twin Swords?", true, "用|Use"))){ r = { o: -1 }; if(p[t].h.length) r = (yield* ask({ s: [t], m: "雌雄雙股劍：丟 1 張手牌，或讓 #" + i + " 抽 1 張|Discard 1 hand card, or #" + i + " draws 1", o: [{ l: "丟 1 張手牌|Discard 1", cs: p[t].h.slice(), n: [1, 1], dis: 1 }], no: "讓他抽 1 張|Let them draw", ai: function(){ return p[t].h.length > 2 ? { o: 0, c: E.worst(t, p[t].h, 1) } : { o: -1 }; } }))[1]; if(r.o === 0){ lose(t, r.c); log("#" + t + " 丟了 1 張手牌|#" + t + " discarded 1", r.c); } else { draw(i, 1); log("#" + i + " 抽 1 張|#" + i + " drew 1"); } } }
      for(q = 0; q < tg.length; q++){ t = tg[q]; if(!p[t].al) continue; var ig = wp(i) === "qinggang", hit = !!nod[t], nd = is(i, "lubu") ? 2 : 1;
        if(!ig && col === "b" && p[t].eq.a != null && DK[p[t].eq.a].k === "renwang"){ log("🛡️ #" + t + " 的仁王盾擋住了|#" + t + "'s shield blocked it"); continue; }
        if(!hit) for(x = 0; x < nd && !hit; x++) if(!(yield* needShan(t, "#" + i + " 對你用「殺」" + (nd > 1 ? "，要出 2 張「閃」（第 " + (x + 1) + " 張）" : "，要出「閃」嗎？") + "|#" + i + " used Slash on you. Play a Dodge?" + (nd > 1 ? " (" + (x + 1) + " of 2)" : ""), ig))) hit = true;
        if(!p[t].al) continue;
        if(!hit && p[i].al && wp(i) === "qinglong" && shaOk(t)){ x = yield* needSha(i, "青龍偃月刀：要對 #" + t + " 再用一張「殺」嗎？|Slash #" + t + " again?", false, null, E.foe(i, t) > 0); if(x){ yield* useSha(i, [t], x); continue; } }
        if(!hit && p[i].al && wp(i) === "guanshi"){ x = own(i).filter(function(c){ return c !== p[i].eq.w; }); if(x.length >= 2){ r = yield* ask({ s: [i], m: "貫石斧：要丟 2 張牌，讓「殺」還是打中嗎？|Discard 2 cards to hit anyway?", o: [{ l: "丟 2 張|Discard 2", sk: "guanshi", cs: x, n: [2, 2] }], no: "不用|No", ai: function(){ return (E.foe(i, t) > 1 && (p[t].hp <= 1 || x.length > 4)) ? { o: 0, c: E.worst(i, x, 2) } : { o: -1 }; } }); if(r[1].o === 0){ lose(i, r[1].c); log("🪓 #" + i + " 丟 2 張牌，「殺」打中了|#" + i + " discarded 2 to hit", r[1].c); hit = true; } } }
        if(!hit) continue;
        if(p[i].al && wp(i) === "hanbing" && own(t).length && (yield* yes(i, "寒冰劍：要改成丟掉 #" + t + " 的 2 張牌嗎？|Discard 2 of #" + t + "'s cards instead of dealing damage?", E.foe(i, t) < 0 || (p[t].hp > 2 && own(t).length > 2), "丟 2 張牌|Discard 2"))){ for(x = 0; x < 2 && own(t).length; x++){ r = yield* pick(i, t, "丟哪一張？|Which card?", true); lose(t, [r]); log("❄️ #" + t + " 被丟掉「" + K[DK[r].k].n + "」|#" + t + " lost " + K[DK[r].k].en, [r]); } continue; }
        if(p[i].al && wp(i) === "qilin" && (p[t].eq.p != null || p[t].eq.m != null)){ x = ["p", "m"].filter(function(e){ return p[t].eq[e] != null; }); r = yield* ask({ s: [i], m: "麒麟弓：要丟掉 #" + t + " 的馬嗎？|Discard one of #" + t + "'s horses?", o: x.map(function(e){ return { l: K[DK[p[t].eq[e]].k].n + "|" + K[DK[p[t].eq[e]].k].en }; }), no: "不用|No", ai: function(){ return { o: E.foe(i, t) < 0 ? -1 : 0 }; } }); if(r[1].o >= 0){ lose(t, [p[t].eq[x[r[1].o]]]); log("🏹 #" + t + " 的馬被丟掉了|#" + t + " lost a horse"); } }
        yield* hurt(i, t, G.luo === i ? 2 : 1, z);
      }
      G.limbo.splice(G.limbo.indexOf(z), 1); drop(z.cs);
    }
    function* duel(i, t, z){   // i 對 t 用決鬥：t 先出
      var a = t, b = i, x, k; while(p[a].al && p[b].al){ k = is(b, "lubu") ? 2 : 1; for(x = 0; x < k; x++){ var c = yield* needSha(a, "和 #" + b + " 決鬥：要出「殺」嗎？" + (k > 1 ? "（要 2 張，第 " + (x + 1) + " 張）" : "") + "|Duel with #" + b + ": play a Slash?" + (k > 1 ? " (" + (x + 1) + " of 2)" : ""), false, null, E.foe(a, b) < -3 && p[a].hp > 1 ? false : undefined); if(!c){ yield* hurt(b, a, G.luo === b ? 2 : 1, z); return; } drop(c); } x = a; a = b; b = x; }
    }
    // ---------- 錦囊 ----------
    function* trick(i, k, cs, tg, conv){
      var z = { cs: cs.slice() }, t = tg[0], l, q, r, x; table(cs); G.limbo.push(z); log((K[k].e) + " #" + i + (tg.length && k !== "jie" ? " 對 #" + t : "") + " 用「" + K[k].n + "」" + (k === "jie" ? "，叫 #" + t + " 殺 #" + tg[1] : "") + "|#" + i + " used " + K[k].en + (tg.length ? " on #" + t : "") + (k === "jie" ? " (Slash #" + tg[1] + ")" : ""), cs); if(is(i, "huangyue") && !conv) draw(i, 1);
      if(k === "juedou" || k === "shun" || k === "jie") blame(i, t, 1); if(k === "chai" && !p[t].jd.length) blame(i, t, 1);
      if(k === "wu"){ if(!(yield* nullify(k, i, i))) draw(i, 2); }
      else if(k === "chai" || k === "shun"){ if(!(yield* nullify(k, i, t)) && any(t)){ x = yield* pick(i, t, (k === "chai" ? "丟掉哪一張？|Discard which card?" : "拿哪一張？|Take which card?")); lose(t, [x], k === "chai" ? undefined : i); if(k === "chai") log("#" + t + " 被丟掉「" + K[DK[x].k].n + "」|#" + t + " lost " + K[DK[x].k].en, [x]); else log("#" + i + " 拿走 #" + t + " 的 1 張牌|#" + i + " took a card from #" + t); } }
      else if(k === "jie"){ if(!(yield* nullify(k, i, t)) && p[t].eq.w != null){ x = null; if(p[tg[1]].al && inR(t, tg[1]) && shaOk(tg[1])) x = yield* needSha(t, "借刀殺人：要對 #" + tg[1] + " 用「殺」嗎？不用的話，武器給 #" + i + "|Slash #" + tg[1] + ", or give your weapon to #" + i, false, null, E.foe(t, tg[1]) > -0.5); if(x) yield* useSha(t, [tg[1]], x); else if(p[t].eq.w != null){ x = p[t].eq.w; lose(t, [x], i); log("#" + t + " 把「" + K[DK[x].k].n + "」給了 #" + i + "|#" + t + " gave " + K[DK[x].k].en + " to #" + i, [x]); } } }
      else if(k === "juedou"){ if(!(yield* nullify(k, i, t))) yield* duel(i, t, z); }
      else if(k === "nan" || k === "jian"){ l = order(i); for(q = 0; q < l.length; q++){ t = l[q]; if(!p[t].al || (yield* nullify(k, i, t)) || !p[t].al) continue; if(k === "nan"){ x = yield* needSha(t, "南蠻入侵：要出「殺」嗎？|Invasion: play a Slash?"); if(x) drop(x); } else x = yield* needShan(t, "萬箭齊發：要出「閃」嗎？|Arrows: play a Dodge?"); if(!x) yield* hurt(i, t, 1, z); } }
      else if(k === "yuan"){ l = order(i, 1); for(q = 0; q < l.length; q++) if(p[l[q]].hp < p[l[q]].mx && !(yield* nullify(k, i, l[q]))){ heal(l[q], 1); log("🌸 #" + l[q] + " 回 1 血|#" + l[q] + " healed 1 HP"); } }
      else if(k === "gu"){ l = order(i, 1); G.gu = []; for(q = 0; q < l.length; q++) if((x = take()) != null) G.gu.push(x); table(G.gu); for(q = 0; q < l.length && G.gu.length; q++){ if(yield* nullify(k, i, l[q])) continue; x = G.gu[0]; if(G.gu.length > 1) x = (yield* ask({ s: [l[q]], m: "五穀豐登：選 1 張牌|Harvest: choose 1 card", show: G.gu.slice(), o: [{ l: "拿這張|Take it", cs: G.gu.slice(), n: [1, 1] }], no: "", ai: function(){ return { o: 0, c: [E.worst(l[q], G.gu, G.gu.length).pop()] }; } }))[1].c[0]; G.gu.splice(G.gu.indexOf(x), 1); p[l[q]].h.push(x); log("🌾 #" + l[q] + " 拿了「" + K[DK[x].k].n + "」|#" + l[q] + " took " + K[DK[x].k].en, [x]); G.tb = G.gu.slice(-5); } drop(G.gu); G.gu = null; }
      G.limbo.splice(G.limbo.indexOf(z), 1); drop(z.cs);
    }
    // ---------- 出牌階段 ----------
    function has(j, k){ return p[j].jd.some(function(d){ return d.k === k; }); }
    function playOpts(i){
      var q = p[i], o = [], ot = order(i), free = is(i, "zhangfei"), can = !G.sn || free || wp(i) === "nu", by = {}, qc = is(i, "huangyue"), ok = { chai: any, shun: function(j){ return any(j) && !is(j, "luxun") && (qc || dist(i, j) === 1); }, juedou: shaOk, le: function(j){ return !is(j, "luxun") && !has(j, "le"); }, jie: function(j){ return p[j].eq.w != null && order(j).some(function(b){ return shaOk(b) && inR(j, b); }); } };
      if(can) shaOpts(i).forEach(function(x){ x.tg = ot.filter(function(j){ return shaOk(j) && inR(i, j); }); x.tn = [1, wp(i) === "fangtian" && q.h.length === 1 && !x.ji ? 3 : 1]; x.use = "sha"; x.f = function(c, g){ return (g.length < 2 || c[0] === q.h[0]) && g.every(function(j){ return inR(i, j, c); }) && (!G.sn || free || c.indexOf(q.eq.w) < 0); }; if(x.tg.length) o.push(x); });
      q.h.forEach(function(c){ (by[DK[c].k] = by[DK[c].k] || []).push(c); });
      Object.keys(by).forEach(function(k){ var z = K[k].z, x = { l: K[k].n + "|" + K[k].en, as: k, cs: by[k], n: [1, 1], use: k }; if(k === "sha" || k === "shan" || k === "wuxie" || (k === "tao" && q.hp >= q.mx) || (k === "dian" && has(i, "dian"))) return; if(k === "yuan" && !alive().some(function(j){ return p[j].hp < p[j].mx; })) return; if(ok[k]){ x.tg = ot.filter(ok[k]); x.tn = [1, 1]; if(!x.tg.length) return; } if("wapm".indexOf(z) >= 0) x.eq = z; o.push(x); });
      function sk(name, l, x){ x.sk = name; x.l = name + "：" + l; o.push(x); } var all = own(i), tx, wd;
      if(is(i, "ganning")){ tx = ot.filter(any); wd = all.filter(function(c){ return !red(c); }); if(tx.length && wd.length) sk("奇襲", "當過河拆橋|as Dismantle", { cs: wd, n: [1, 1], tg: tx, tn: [1, 1], as: "chai", use: "chai", conv: 1 }); }
      if(is(i, "daqiao")){ tx = ot.filter(ok.le); wd = all.filter(function(c){ return DK[c].s === 3; }); if(tx.length && wd.length) sk("國色", "當樂不思蜀|as Indulgence", { cs: wd, n: [1, 1], tg: tx, tn: [1, 1], as: "le", use: "le", conv: 1 }); }
      if(is(i, "liubei") && q.h.length) sk("仁德", "給牌|Give cards", { cs: q.h.slice(), n: [1, q.h.length], tg: ot, tn: [1, 1] });
      if(is(i, "sunquan") && !G.sk && all.length) sk("制衡", "換牌|Swap cards", { cs: all, n: [1, all.length] }); if(is(i, "huanggai")) sk("苦肉", "扣 1 血抽 2 張|Lose 1 HP, draw 2", {});
      if(is(i, "zhouyu") && !G.sk && q.h.length) sk("反間", "選一個人|Choose a player", { tg: ot, tn: [1, 1] });
      if(is(i, "sunshang") && !G.sk && q.h.length >= 2){ tx = ot.filter(function(j){ return H[p[j].hr].x === "m" && p[j].hp < p[j].mx; }); if(tx.length) sk("結姻", "丟 2 張手牌|Discard 2", { cs: q.h.slice(), n: [2, 2], tg: tx, tn: [1, 1] }); }
      if(is(i, "huatuo") && !G.sk && q.h.length){ tx = alive().filter(function(j){ return p[j].hp < p[j].mx; }); if(tx.length) sk("青囊", "丟 1 張手牌|Discard 1 to heal", { cs: q.h.slice(), n: [1, 1], tg: tx, tn: [1, 1] }); }
      if(is(i, "diaochan") && !G.sk && all.length){ tx = ot.filter(function(j){ return H[p[j].hr].x === "m"; }); if(tx.length >= 2) sk("離間", "選 2 個男生決鬥|2 men duel", { cs: all, n: [1, 1], tg: tx, tn: [2, 2], f: function(c, g){ return shaOk(g[1]); } }); }
      return o;
    }
    function* play(i){
      while(p[i].al){ var o = playOpts(i), r = yield* ask({ s: [i], play: 1, m: "換你出牌！|Your turn! Play your cards", o: o, no: "結束出牌|End turn", ai: function(){ return E.think(i, o); } }), v = r[1], x = r[2], c = v.c || [], t = v.t || []; if(v.o < 0) return;
        if(x.use === "sha"){ if(x.ji){ log("✨ #" + i + " 用「激將」|#" + i + " asks Shu heroes for a Slash"); c = yield* help(i, "sha", "要幫 #" + i + " 對 #" + t[0] + " 出「殺」嗎？|Play a Slash on #" + t[0] + " for #" + i + "?"); if(!c){ G.noji = 1; continue; } } else lose(i, c, "x"); G.sn++; yield* useSha(i, t, c); }
        else if(x.use === "tao"){ lose(i, c); heal(i, 1); table(c); log("🍑 #" + i + " 用「桃」，回 1 血|#" + i + " used Peach: +1 HP", c); }
        else if(x.eq){ var old = p[i].eq[x.eq]; lose(i, c, "x"); if(old != null) lose(i, [old]); p[i].eq[x.eq] = c[0]; table(c); log("#" + i + " 裝備「" + K[x.as].n + "」|#" + i + " equipped " + K[x.as].en, c); }
        else if(x.use === "le" || x.use === "dian"){ lose(i, c, "x"); var w = x.use === "le" ? t[0] : i; p[w].jd.push({ c: c[0], k: x.use }); table(c); if(w !== i) blame(i, w, 1); log(K[x.use].e + " #" + i + (w !== i ? " 對 #" + w : "") + " 用「" + K[x.use].n + "」|#" + i + " used " + K[x.use].en + (w !== i ? " on #" + w : ""), c); }
        else if(x.use === "jie"){ var bs = order(t[0]).filter(function(b){ return shaOk(b) && inR(t[0], b); }), b = bs[0]; if(bs.length > 1) b = (yield* ask({ s: [i], m: "叫 #" + t[0] + " 殺誰？|Who should #" + t[0] + " Slash?", o: [{ l: "選他|Choose", tg: bs, tn: [1, 1] }], no: "", ai: function(){ return { o: 0, t: [bs.slice().sort(function(a, d){ return E.foe(i, d) - E.foe(i, a); })[0]] }; } }))[1].t[0]; lose(i, c, "x"); yield* trick(i, "jie", c, [t[0], b]); }
        else if(x.use){ lose(i, c, "x"); yield* trick(i, x.use, c, t, x.conv); }
        else if(x.sk === "仁德"){ var g0 = G.gv; G.gv += c.length; lose(i, c, t[0]); log("✨ #" + i + " 用「仁德」給 #" + t[0] + " " + c.length + " 張牌|#" + i + " gave #" + t[0] + " " + c.length + " card(s)"); if(g0 < 2 && G.gv >= 2 && p[i].hp < p[i].mx){ heal(i, 1); log("#" + i + " 回 1 血|#" + i + " healed 1 HP"); } }
        else if(x.sk === "制衡"){ G.sk = 1; log("✨ #" + i + " 用「制衡」換 " + c.length + " 張牌|#" + i + " swapped " + c.length + " card(s)", c); lose(i, c); draw(i, c.length); }
        else if(x.sk === "苦肉"){ p[i].hp--; log("✨ #" + i + " 用「苦肉」：扣 1 血，抽 2 張|#" + i + " lost 1 HP to draw 2"); if(p[i].hp <= 0) yield* dying(i, -1); if(p[i].al) draw(i, 2); }
        else if(x.sk === "反間"){ G.sk = 1; t = t[0]; blame(i, t, 1); var s = (yield* ask({ s: [t], m: "#" + i + " 的「反間」：猜一種花色|#" + i + " used a skill: guess a suit", o: ["♠︎", "♥︎", "♣︎", "♦︎"].map(function(z){ return { l: z + "|" }; }), no: "", ai: function(){ return { o: Math.floor(Math.random() * 4) }; } }))[1].o; c = p[i].h[Math.floor(rnd() * p[i].h.length)]; lose(i, [c], t); table([c]); log("✨ #" + t + " 猜 " + SU[s] + "，拿到 " + SU[DK[c].s] + NO[DK[c].n] + "「" + K[DK[c].k].n + "」|#" + t + " guessed " + SU[s] + " and got " + SU[DK[c].s] + NO[DK[c].n], [c]); if(DK[c].s !== s) yield* hurt(i, t, 1, null); }
        else if(x.sk === "結姻" || x.sk === "青囊"){ G.sk = 1; lose(i, c); heal(t[0], 1); if(x.sk === "結姻") heal(i, 1); blame(i, t[0], -1); log("✨ #" + i + " 用「" + x.sk + "」，" + (x.sk === "結姻" ? "和 #" + t[0] + " 各" : "#" + t[0] + " ") + "回 1 血|#" + i + " used a skill: #" + t[0] + (x.sk === "結姻" ? " and #" + i : "") + " +1 HP", c); }
        else if(x.sk === "離間"){ G.sk = 1; lose(i, c); blame(i, t[0], 1); blame(i, t[1], 1); log("✨ #" + i + " 用「離間」：#" + t[0] + " 對 #" + t[1] + " 決鬥|#" + i + " makes #" + t[0] + " duel #" + t[1], c); yield* duel(t[0], t[1], { cs: [] }); }
      }
    }
    // ---------- 一個回合 ----------
    function* turn(i){
      var q = p[i], r, c, l, k, skip = false, x; G.tn++; G.sn = 0; G.sk = 0; G.us = 0; G.gv = 0; G.luo = -1; G.noji = 0; G.ph = "start"; G.tb = []; log("▶ #" + i + " 的回合|#" + i + "'s turn");
      if(is(i, "zhuge")){ l = []; for(k = Math.min(5, alive().length); k > 0; k--) if((c = take()) != null) l.push(c); var gz = { cs: l }; G.limbo.push(gz); r = yield* ask({ s: [i], m: "觀星：照順序點要放在牌堆最上面的牌，沒點的放到最下面|Tap the cards to keep on top, in order. The rest go to the bottom", show: l, o: [{ l: "放好了|Done", sk: "觀星", cs: l, n: [0, l.length], ord: 1 }], no: "", ai: function(){ return { o: 0, c: E.worst(i, l, l.length).reverse().filter(function(c, y){ return y < 3 || DK[c].k === "tao"; }) }; } }); c = r[1].c || []; G.limbo.splice(G.limbo.indexOf(gz), 1); l.filter(function(z){ return c.indexOf(z) < 0; }).forEach(function(z){ pile.unshift(z); }); c.slice().reverse().forEach(function(z){ pile.push(z); }); log("✨ #" + i + " 用「觀星」|#" + i + " looked at the top cards"); }
      if(is(i, "zhenji")) while(yield* yes(i, "要用「洛神」判定嗎？|Flip a card? Keep it if black.", true, "洛神|Flip")){ r = yield* judge(i, "洛神|Goddess", function(c){ return !red(c); }); if(red(r.c)){ drop([r.c]); break; } q.h.push(r.c); }
      G.ph = "judge"; for(l = q.jd.slice().reverse(), k = 0; k < l.length && q.al; k++){ x = l[k]; q.jd = q.jd.filter(function(d){ return d.c !== x.c; }); var dz = { cs: [x.c] }; G.limbo.push(dz); var off = yield* nullify(x.k, -1, i);
        if(!off){ r = yield* judge(i, K[x.k].n + "|" + K[x.k].en, x.k === "le" ? function(c){ return DK[c].s === 1; } : function(c){ return !(DK[c].s === 0 && DK[c].n >= 2 && DK[c].n <= 9); }); if(!r.own) drop([r.c]); if(x.k === "le"){ if(DK[r.c].s !== 1){ skip = true; log("🛋️ #" + i + " 這回合跳過出牌階段|#" + i + " skips the action phase"); } } else if(DK[r.c].s === 0 && DK[r.c].n >= 2 && DK[r.c].n <= 9){ log("⚡ 閃電打中 #" + i + "！|Lightning hits #" + i + "!"); yield* hurt(-1, i, 3, dz); G.limbo.splice(G.limbo.indexOf(dz), 1); drop(dz.cs); continue; } }
        G.limbo.splice(G.limbo.indexOf(dz), 1); if(x.k === "le") drop([x.c]); else { var to = order(i).filter(function(j){ return !has(j, "dian"); })[0]; if(to == null) to = i; p[to].jd.push(x); } }
      if(!q.al) return; G.ph = "draw"; k = 2;
      if(is(i, "zhouyu")) k = 3; if(is(i, "xuchu") && (yield* yes(i, "要用「裸衣」嗎？（少抽 1 張，這回合「殺」和「決鬥」多扣 1 血）|Draw 1 fewer card for +1 damage this turn?", asSha(i).length > 0 && order(i).some(function(j){ return inR(i, j) && E.foe(i, j) > 0; }), "裸衣|Use"))){ k = 1; G.luo = i; log("✨ #" + i + " 用「裸衣」|#" + i + " will deal +1 damage"); }
      if(is(i, "zhangliao")){ l = order(i).filter(function(j){ return p[j].h.length; }); if(l.length){ r = yield* ask({ s: [i], m: "要用「突襲」嗎？（不抽牌，拿最多 2 個人的各 1 張手牌）|Instead of drawing, take 1 hand card from up to 2 players?", o: [{ l: "突襲|Raid", sk: "突襲", tg: l, tn: [1, 2] }], no: "不用，抽 2 張|No, draw 2", ai: function(){ var b = l.filter(function(j){ return E.foe(i, j) > 0; }).sort(function(a, b){ return E.foe(i, b) - E.foe(i, a); }).slice(0, 2); return b.length === 2 ? { o: 0, t: b } : { o: -1 }; } }); if(r[1].o === 0){ k = 0; r[1].t.forEach(function(j){ lose(j, [p[j].h[Math.floor(rnd() * p[j].h.length)]], i); blame(i, j, 1); }); log("✨ #" + i + " 用「突襲」拿了 #" + r[1].t.join("、#") + " 的牌|#" + i + " took cards from #" + r[1].t.join(", #")); } } }
      if(k){ draw(i, k); log("#" + i + " 抽了 " + k + " 張牌|#" + i + " drew " + k); }
      if(!skip){ G.ph = "play"; yield* play(i); } if(!q.al) return; G.ph = "disc"; k = q.h.length - q.hp;
      if(k > 0 && !(is(i, "lvmeng") && !G.us)){ r = yield* ask({ s: [i], m: "手牌不能比血多，丟掉 " + k + " 張|Discard " + k + " card(s): hand limit = your HP", o: [{ l: "丟掉|Discard", cs: q.h.slice(), n: [k, k], dis: 1 }], no: "", ai: function(){ return { o: 0, c: E.worst(i, q.h, k) }; } }); lose(i, r[1].c); table(r[1].c); log("#" + i + " 丟掉 " + k + " 張牌|#" + i + " discarded " + k, r[1].c); }
      G.ph = "end"; if(is(i, "diaochan")){ draw(i, 1); log("✨ #" + i + " 用「閉月」抽 1 張|#" + i + " drew 1 (skill)"); }
    }
    function* game(){
      var hs = MG.shuffle(HL, rnd), z = G.cur, l = [], oi = {}, r; function ho(cs){ return cs.map(function(h){ return { l: H[h].n + "|" + H[h].en, hero: h }; }); } function aiP(){ return { o: Math.floor(Math.random() * 3) }; }
      r = yield* ask({ s: [z], m: "你是主公，先選武將|You are the lord. Choose your hero first", o: ho(hs.slice(0, 5)), no: "", ai: aiP }); p[z].hr = r[2].hero; hs = MG.shuffle(hs.filter(function(h){ return h !== p[z].hr; }), rnd); log("👑 主公 #" + z + " 選了" + H[p[z].hr].n + "|Lord #" + z + " chose " + H[p[z].hr].en);
      for(var j = 0; j < n; j++) if(j !== z){ l.push(j); oi[j] = ho(hs.splice(0, 3)); } var hrs = {}, first = true; while(l.length){ r = yield* ask({ s: l.slice(), keep: !first, oi: oi, m: "選一個武將|Choose your hero", no: "", ai: aiP }); first = false; hrs[r[0]] = r[2].hero; l = l.filter(function(q){ return q !== r[0]; }); G.pk = Object.keys(hrs); }
      for(j = 0; j < n; j++){ if(j !== z) p[j].hr = hrs[j]; p[j].mx = p[j].hp = H[p[j].hr].hp + (j === z && n >= 5 ? 1 : 0); } order(z, 1).forEach(function(q){ draw(q, 4); }); G.lg = []; j = z; while(true){ G.cur = j; yield* turn(j); do j = (j + 1) % n; while(!p[j].al); }
    }
    // ================= 電腦：foe > 0 想打，< 0 自己人 =================
    E.R = MG.TG.sgs.R; var VAL = { tao: 9, shan: 6, wuxie: 6.5, sha: 5, wu: 8, shun: 6, nu: 4.5, chai: 5.5, gu: 5 }; function val(j, c){ return (VAL[DK[c].k] || 4) + (is(j, "zhenji") && !red(c) ? 1.5 : 0) + (is(j, "huatuo") && red(c) ? 2 : 0); }
    E.worst = function(j, l, k){ return l.slice().sort(function(a, b){ return val(j, a) - val(j, b) || a - b; }).slice(0, k); };
    E.low = function(j, o){ var b = null; o.forEach(function(x, y){ if(!b && x.cs && x.cs.length >= x.n[0] && !x.ji && !x.hu) b = { o: y, c: E.worst(j, x.cs, x.n[0]) }; }); if(!b) b = { o: o[0].ji || o[0].hu || o[0].bg ? 0 : -1 }; return b; };
    E.foe = function(i, j){ var r = p[i].r, z = rs.indexOf("Z"), u = alive().length, s = G.sus[j]; if(i === j) return -9; if(r === "F") return j === z ? 4 : s < 0 ? 2 : s > 0 ? -3 : 0.4; if(r === "N") return u === 2 ? 4 : j === z ? -1 : 1.5; if(r === "C" && j === z) return -9; return s > 0 ? 2 + s * 0.2 : s < 0 ? -2 : u <= 3 || G.tn > 12 ? 0.6 : 0.1; };
    E.think = function(i, o){
      var best = null, dumb = { easy: 0.3, mid: 0.08, hard: 0 }[E.lv] || 0, ts = order(i), sum = ts.reduce(function(a, j){ return a + E.foe(i, j); }, 0); if(Math.random() < dumb) return { o: -1 };
      o.forEach(function(x, y){
        var k = x.as || x.sk, s = 0, c, t = x.tg ? x.tg.slice().sort(function(a, b){ return E.foe(i, b) + (p[b].hp < 2 ? 0.7 : 0) - E.foe(i, a) - (p[a].hp < 2 ? 0.7 : 0); }) : [], f = t.length ? E.foe(i, t[0]) : 0; if(x.ji){ if(G.noji) return; s = f > 0.5 ? 3 : 0; } c = x.cs ? E.worst(i, x.cs, x.n[0]) : [];
        if(x.as && c.length && x.conv && val(i, c[0]) >= 6) return; if(x.eq){ var old = p[i].eq[x.eq]; s = old == null ? 7.5 : 0; if(x.as === "nu" && old != null && asSha(i).length > 1) s = 7; }
        else if(k === "tao") s = 9; else if(k === "wu") s = 8.5; else if(k === "shun") s = f > 0.5 ? 7 : 0; else if(k === "chai"){ s = f > 0.5 ? 6.5 : 0; var fr = x.tg.filter(function(j){ return E.foe(i, j) < -0.9 && has(j, "le"); })[0]; if(fr != null){ s = 6.6; t = [fr]; } } else if(k === "le") s = f > 0.5 ? 6 : 0; else if(k === "jie") s = f > 0.5 ? 4.5 : 0; else if(k === "juedou") s = f > 0.5 && asSha(i).length ? 4 : 0; else if(k === "sha" && !x.ji) s = f > 0.5 && (x.sk !== "zhangba" || p[i].h.length > 3) ? 5 : 0; else if(k === "nan" || k === "jian") s = sum > 0 ? 3.5 : 0; else if(k === "gu") s = 3; else if(k === "yuan") s = sum < 0 || p[i].hp < 2 ? 2.5 : 0; else if(k === "dian") s = Math.random() < 0.2 ? 1 : 0;
        else if(k === "制衡"){ c = x.cs.filter(function(z){ return p[i].h.indexOf(z) >= 0 && val(i, z) < 6; }); s = c.length ? 1 : 0; } else if(k === "苦肉") s = p[i].hp > 2 && p[i].h.length < 5 ? 6.2 : 0; else if(k === "反間") s = f > 0.5 ? 3.2 : 0; else if(k === "結姻"){ t = t.reverse(); s = p[i].hp < p[i].mx && E.foe(i, t[0]) < 0.5 ? 7 : 0; } else if(k === "青囊"){ t = x.tg.indexOf(i) >= 0 ? [i] : t.reverse(); s = E.foe(i, t[0]) < 0 ? 7 : 0; } else if(k === "離間"){ s = t.length > 1 && E.foe(i, t[1]) > 0.5 ? 6 : 0; } else if(k === "仁德"){ t = t.reverse(); s = E.foe(i, t[0]) < -0.9 && p[i].h.length > p[i].hp && p[i].h.length >= 2 ? 4.2 : 0; c = E.worst(i, x.cs, 2); }
        var v = { o: y, c: c, t: t.slice(0, x.tn ? x.tn[0] : 0) }; if(s > 0 && (!best || s + Math.random() * 0.2 > best.s) && check(x, v)) best = { s: s, v: v };
      }); return best ? best.v : { o: -1 };
    };
    // ================= 驅動 =================
    function check(x, v){ var c = v.c || [], t = v.t || [], n = x.n || [0, 0], tn = x.tn || [0, 0]; if(!Array.isArray(c) || !Array.isArray(t) || c.length < n[0] || c.length > n[1] || t.length < tn[0] || t.length > tn[1]) return false; if(c.some(function(z, y){ return x.cs.indexOf(z) < 0 || c.indexOf(z) !== y; }) || t.some(function(z, y){ return x.tg.indexOf(z) < 0 || t.indexOf(z) !== y; })) return false; return !x.f || !!x.f(c, t); }
    E.opts = function(j){ return G.ask.o || G.ask.oi[j] || []; };
    E.ok = function(j, v){ var a = G.ask, x; if(!a || a.s.indexOf(j) < 0 || !v) return null; if(v.o === -1) return a.no ? { o: -1 } : null; x = E.opts(j)[v.o]; if(!x || !check(x, v)) return null; var r = { o: v.o }; if(v.c && v.c.length) r.c = v.c; if(v.t && v.t.length) r.t = v.t; return r; };
    E.def = function(j){ var a = G.ask; if(a.no) return { o: -1 }; var x = E.opts(j)[0], v = { o: 0 }; if(x.n && x.n[0]) v.c = E.worst(j, x.cs, x.n[0]); if(x.tn && x.tn[0]) v.t = x.tg.slice(0, x.tn[0]); return v; };
    var it = game(); E.step = function(v){ var r; try{ r = it.next(v); }catch(e){ if(e !== WIN) throw e; G.ask = null; return; } if(!r.value.keep) G.kn++; G.ask = r.value; };
    E.feed = function(j, v){ var x = E.opts(j)[v.o]; if(x) x = Object.assign({}, x); E.step([j, Object.assign({}, v), x]); };
    E.step(); (st.dc || []).forEach(function(d){ E.feed(d[0], d[1]); }); return E;
  }
  function eng(st){ if(!st._e) Object.defineProperty(st, "_e", { value: build(st), enumerable: false, writable: true }); return st._e; }

  // ================= 給 table.js 用 =================
  function init(P, C, n){ var st = { std: 1, n: n, sd: Math.floor(Math.random() * 1e9), dc: [] }; eng(st); return st; }
  function act(P, C, st, i, v){ var E = eng(st), r = E.ok(i, v); if(!r) return false; st.dc.push([i, r]); E.feed(i, r); return true; }
  function late(P, C, st, i){ var E = eng(st); if(E.G.ask && E.G.ask.s.indexOf(i) >= 0) act(P, C, st, i, E.def(i)); }
  function bot(P, C, st, i){ var E = eng(st), a = E.G.ask, v; E.lv = C.lv; v = a.ai ? a.ai(i) : null; return v && E.ok(i, v) ? v : E.def(i); }
  function wait(st, C){ var a = eng(st).G.ask, s = C.sec; return { k: "k" + eng(st).G.kn, seats: a ? a.s : [], sec: !a ? 0 : eng(st).G.ph === "pick" ? 45 : !s ? 0 : a.play ? s : a.hid ? 12 : Math.max(20, Math.round(s / 3)), fast: a && !a.play }; }
  function over(st){ var G = eng(st).G, R = eng(st).R; if(!G.win) return null; return G.p.map(function(q){ var w = q.r === G.win || (G.win === "Z" && q.r === "C"); return { s: w ? 100 : Math.min(60, 30 + q.ki * 10), j: R[q.r].n + "・" + (H[q.hr] || {}).n + (w ? "・贏" : "") + (q.ki ? "・打敗 " + q.ki + " 人" : "") }; }); }
  function pub(st){
    var G = eng(st).G, a = G.ask; return { std: 1, ph: G.ph, cur: G.cur, pile: G.pile.length, tb: G.tb, lg: G.lg.slice(-6), win: G.win, hr: G.p.map(function(q){ return q.hr; }), hp: G.p.map(function(q){ return q.hp; }), mx: G.p.map(function(q){ return q.mx; }), al: G.p.map(function(q){ return q.al; }), hn: G.p.map(function(q){ return q.h.length; }), eq: G.p.map(function(q){ return q.eq; }), jd: G.p.map(function(q){ return q.jd; }), rl: G.p.map(function(q){ return q.r === "Z" || !q.al || G.win ? q.r : ""; }), hid: a && a.hid ? 1 : 0, play: a && a.play ? 1 : 0 };
  }
  function priv(st, i){
    var E = eng(st), G = E.G, a = G.ask, q = null; if(a && a.s.indexOf(i) >= 0) q = { m: a.m, no: a.no || "", show: a.show || null, play: a.play || 0, o: E.opts(i).map(function(x){ var r = { l: x.l }; ["cs", "n", "tg", "tn", "as", "sk", "hero", "ord", "dis"].forEach(function(k){ if(x[k]) r[k] = x[k]; }); return r; }) }; return { h: G.p[i].h, r: G.p[i].r, q: q };
  }

  // ================= 畫面 =================
  // 原版和簡化版（sgs.js）共用：座位、桌子、自己那一排、選武將
  var V = {
    // 電腦玩家直接用武將的名字（紀錄寫「孫權」，座位上也寫「孫權」）；t.en 是英文句子裡用的名字
    names: function(t, HH){ if(t.en) return; t.en = t.nm.slice(); t.nm.forEach(function(_, i){ var h = t.bt[i] && HH[t.hr[i]]; if(h){ t.nm[i] = h.n; t.en[i] = h.en; } }); },
    pic: function(id){ var A = MG.TG.sgs.ART; return A[id] ? '<img src="' + A[id] + '" alt="" draggable="false">' : ''; },
    // 一位武將：上面是圖、身分、血，下面是玩家的名字、手牌幾張、裝備。o = { h:武將, role, cls, on:要決定, ds:距離, gear:[[哪張牌, 樣子, 攻擊範圍]], mine }
    seat: function(t, i, o){
      var h = o.h, hs = "", k; for(k = 0; k < (t.mx && t.mx[i] || 0); k++) hs += '<i' + (k < t.hp[i] ? ' class="on"' : '') + '></i>';
      return '<button type="button" class="sg-p' + (t.al && !t.al[i] ? " dead" : "") + (o.on ? " on" : "") + (i === t.cur && t.ph !== "pick" ? " cur" : "") + (o.mine ? " mine" : "") + (o.ds ? " wds" : "") + (o.cls ? " " + o.cls : "") + '" data-seat="' + i + '"><span class="pt">' + (h ? V.pic(t.hr[i]) : MG.Stage.ic("unknown")) + '</span>' + (h ? '<span class="hv' + (h.n.length > 2 ? " n3" : "") + '">' + (h.k ? '<s style="background:' + KC[h.k] + '">' + h.k + '</s>' : '') + (t.bt[i] ? '' : '<b class="n' + h.n.length + '">' + h.n + '</b>') + '</span>' : '') + (o.role || '') + '<span class="hp">' + hs + '</span><span class="nm">' + (t.aw[i] ? MG.Stage.ic("sleep") : "") + esc(t.nm[i]) + '</span><span class="sg-ct">' + (o.mine ? '' : o.tx ? '<small>' + o.tx + '</small>' : '<span>' + MG.Stage.ic("cards") + (t.hn[i] || 0) + '</span>') + (o.gear || []).map(function(g){ return '<em' + (g[1] ? ' class="' + g[1] + '"' : '') + '>' + V.pic(g[0]) + (g[2] ? '<u>' + g[2] + '</u>' : '') + '</em>'; }).join("") + (o.mine && o.gear && t.ph !== "pick" ? new Array(Math.max(0, 4 - o.gear.length) + 1).join('<em class="no"></em>') : '') + '</span>' + (o.ds || '') + (t.al && !t.al[i] ? '<span class="x">倒下 Out</span>' : '') + '</button>';
    },
    // 桌子：旁邊是牌堆，中間是剛剛出的牌，下面寫發生了什麼事（最新的一句大一點）。l = [[中文, 英文, 扣血]]
    mid: function(t, cs, l, top){
      return '<div class="pt-t sg-m' + (top ? " fin" : "") + '">' + (top || '') + '<div class="sg-dk"><small>' + t.pile + '</small></div><div class="sg-mt' + (cs.length > 4 ? " many" : "") + '">' + cs.join("") + '</div><div class="lgs">' + l.map(function(x, q){ var nw = q === l.length - 1; return '<div class="' + (nw ? "nw" : "") + (x[2] ? " dmg" : "") + '">' + MG.Stage.mark(x[0]) + (nw ? '<small>' + x[1] + '</small>' : '') + '</div>'; }).join("") + '</div></div>';
    },
    tip: function(zh, en, cls){ return '<div class="gt-tip' + (cls ? " " + cls : "") + '">' + zh + (en ? '<span class="en">' + en + '</span>' : '') + '</div>'; },
    // 自己：左邊是武將，右邊是現在要做什麼、目標、技能
    mine: function(seat, tip, i, r, sk, ask){ return '<div class="mb sg-mb' + (ask ? " ask" : "") + '">' + seat + '<div class="mtx">' + tip + '<div class="sg-in"><button type="button" class="gl" data-goal="1">' + MG.Stage.ic("target") + '<b>' + r.g + '</b><small>' + r.ge + '</small></button><button type="button" class="sk" data-inf="' + i + '"><small>技能 Skill</small><b>' + sk + '</b></button></div></div></div>'; },
    // 選武將：上面一排圖，點一位就在下面看他的技能，再按紅色的按鈕決定。l = [{ a:按鈕的屬性, id, h:武將, s:[[技能名字, 中文, 英文]] }]，on：正在看第幾位
    pick: function(t, r, R, secret, msg, me, l, on, more){
      var m = { Z: "lord", C: "loyal", F: "rebel", N: "spy" }[r], z = l[on] || l[0], h = z && z.h; function kg(h){ return h.k ? '<s style="background:' + KC[h.k] + '">' + h.k + '</s>' : ''; }
      return '<div class="sgk p-pick"><div class="sg-goal' + (m ? "" : " tm") + '" style="border-color:' + R[r].c + '">' + (m ? MG.Stage.ic(m) : '') + '<div><h3>你是' + R[r].n + ' <small>You are ' + (m ? "the " : "on the ") + R[r].en + '</small></h3><p>' + R[r].g + ' <small>' + R[r].ge + '</small></p>' + (secret ? '<p class="nt">' + secret + '</p>' : '') + '</div></div>' + (more || '') + '<div class="sg-msg' + (me ? " me" : "") + '">' + msg + '</div>' +
        (z ? '<div class="sg-pk n' + l.length + '">' + l.map(function(q, y){ return '<button type="button" class="sg-hero' + (q === z ? " on" : "") + '" data-pk="' + y + '"><span class="pt">' + V.pic(q.id) + '</span>' + (q.h.k ? '<span class="hv">' + kg(q.h) + '</span>' : '') + '<b>' + q.h.n + '</b></button>'; }).join("") + '</div><div class="sg-dt"><h4>' + h.n + '<small>' + h.en + '</small><span class="hp">' + new Array(h.hp + 1).join('<i class="on"></i>') + '</span></h4>' + z.s.map(function(q){ return '<p><b>' + q[0] + '</b>' + q[1] + '<span class="en">' + q[2] + '</span></p>'; }).join("") + '</div><div class="pt-a"><button type="button" class="mg-btn primary" ' + z.a + '>選' + h.n + ' Choose</button></div>' : '') + '</div>';
    },
    info: function(h, sk, gear){ MG.dialog('<h3>' + h.n + ' <small>' + h.en + '</small></h3><p class="note">' + (h.k ? h.k + '國 ' + KE[h.k] + '・' : '') + h.hp + ' 血 HP</p>' + sk.concat(gear).map(function(q){ return '<p><b>' + q[0] + '</b>　' + q[1] + '<br><small>' + q[2] + '</small></p>'; }).join("") + '<div class="mg-row end"><button class="mg-btn" data-close>關閉 Close</button></div>'); }
  };
  function two(s, t){ var x = String(s).split("|"); function nm(y, l){ return esc(y || "").replace(/(^|[^&])#(\d)/g, function(_, a, d){ return a + '<b>' + esc(l[d]) + '</b>'; }); } return MG.youLog([nm(x[0], t.nm), nm(x[1], t.en || t.nm)]); }
  function card(c, attr, cls){ var x = DK[c], k = K[x.k]; return '<button type="button" class="sg-c ' + (red(c) ? "r" : "b") + ("wapm".indexOf(k.z) >= 0 ? " q" : "") + ' ' + (cls || "") + '" ' + (attr || 'tabindex="-1"') + '><i>' + SU[x.s] + NO[x.n] + '</i>' + (k.r ? '<u class="rn">' + k.r + '</u>' : '') + V.pic(x.k) + '<b class="n' + k.n.length + '">' + k.n + '</b><small' + (k.en.length > 10 ? ' class="l' + (/gg|Borr/.test(k.en) ? 4 : k.en.length > 12 ? 3 : 2) + '"' : '') + '>' + k.en + '</small></button>'; }
  function badge(r){ var R = MG.TG.sgs.R; return MG.Stage.role(r, R, r ? R[r].en : ""); }
  function gear(t, i){ var l = []; ["w", "a", "p", "m"].forEach(function(z){ var c = t.eq[i] && t.eq[i][z]; if(c != null) l.push([DK[c].k, "", z === "w" ? K[DK[c].k].r : z === "p" ? "＋" : z === "m" ? "－" : ""]); }); (t.jd[i] || []).forEach(function(d){ l.push([d.k, "lz", ""]); }); return l; }
  function seat(t, i, o){ o = o || {}; o.h = H[t.hr[i]]; o.role = badge(o.r || t.rl[i]); o.on = !t.hid && t.w.indexOf(i) >= 0; o.gear = gear(t, i); if(t.ph === "pick") o.tx = o.h ? "選好了 Ready" : "選武將中 Choosing"; return V.seat(t, i, o); }
  function mid(t, big){ return V.mid(t, t.tb.map(function(c){ return card(c); }), t.lg.slice(big ? -5 : -3).map(function(x){ var y = two(x.m, t); return [y[0], y[1], /^💥|^☠️/.test(x.m)]; })); }
  function waiting(t, my){ function w(l){ return l.length > 3 ? "大家" : l.map(esc).join("、"); } if(t.ph === "pick") return ["等大家選武將…", "Waiting for others…"]; if(my >= 0 && !t.al[my]) return ["你倒下了，看看誰會贏！", "You are out. Watch who wins!"]; if(my >= 0 && t.w.indexOf(my) >= 0) return ["好，等一下…", "OK, one moment…"]; if(t.hid) return ["有沒有人要用「無懈可擊」？", "Anyone want to Nullify?"]; return ['等 ' + w(t.w.map(function(i){ return t.nm[i]; })) + '…', "Waiting…"]; }
  function info(t, i){ var h = H[t.hr[i]]; if(h) V.info(h, h.s, ["w", "a", "p", "m"].map(function(z){ return t.eq[i] && t.eq[i][z]; }).concat((t.jd[i] || []).map(function(d){ return d.c; })).filter(function(c){ return c != null; }).map(function(c){ var k = K[DK[c].k]; return [k.n, k.d, k.de]; })); }
  var GO = { Z: ["忠臣會幫你，但你不知道是誰。看誰沒有打你。", "Your Loyalists will help. Watch who does not attack you."], C: ["有人打主公，就去打他。不要打到主公！", "Attack whoever attacks the Lord."], F: ["直接打主公。也打主公的人是你的隊友。", "Attack the Lord. Anyone else who does is on your team."], N: ["先幫比較弱的那一邊，讓大家都倒下，最後才打主公。", "Help the weaker side first. Defeat the Lord last."], A: ["打藍隊的人。", "Attack the blue team."], B: ["打紅隊的人。", "Attack the red team."] };
  function rules(x, KK, std){
    var R = MG.TG.sgs.R, r = x.me.r; MG.dialog('<h3>三國殺怎麼玩 How to play</h3><p>你是 ' + badge(r) + '：' + R[r].g + '。' + (GO[r] || [""])[0] + '<br><small>' + R[r].ge + '. ' + (GO[r] || ["", ""])[1] + '</small></p><ul class="rm-hp"><li>輪到你：先抽 2 張牌，再出牌，最後按「結束」。<br><small>On your turn: draw 2 cards, play cards, then end your turn.</small></li><li>「殺」是攻擊，一回合只能出 1 張。被打的人要出「閃」，不然扣 1 血。<br><small>Slash is an attack, once per turn. The target plays a Dodge or loses 1 HP.</small></li><li>「桃」回 1 血，也可以救快要倒下的人。<br><small>A Peach heals 1 HP. It can also save a player who is dying.</small></li>' + (std ? '<li>距離：隔壁的人是 1，隔一個人是 2。沒有武器只能打到距離 1；武器上的數字是可以打多遠。<br><small>Distance: your neighbour is 1, the next player is 2. Without a weapon you reach 1. The number on a weapon is its range.</small></li>' : '') + '<li>回合結束的時候，手上的牌不能比血多。<br><small>At the end of your turn you cannot hold more cards than your HP.</small></li><li>灰色的牌現在不能用，點它會告訴你為什麼。點別人可以看他的技能。<br><small>Grey cards cannot be used now. Tap one to see why. Tap a player to read their skill.</small></li></ul><details><summary><b>所有的牌 All cards</b></summary>' + Object.keys(KK).map(function(k){ return '<p><b>' + KK[k].n + '</b> ' + KK[k].en + '<br>' + KK[k].d + '<br><small>' + KK[k].de + '</small></p>'; }).join("") + '</details><div class="mg-row end">' + (x.solo ? MG.Tut.btn("sgs") : '') + '<button class="mg-btn" data-close>關閉 Close</button></div>', { wide: true });
  }
  function far(t, a, b){ var l = [], n = t.n, d, i; for(i = 0; i < n; i++) if(t.al[i]) l.push(i); d = Math.abs(l.indexOf(a) - l.indexOf(b)); d = Math.min(d, l.length - d); if(t.eq[a].m != null) d--; if(t.hr[a] === "machao") d--; if(t.eq[b].p != null) d++; return Math.max(1, d); }
  function why(t, me, c, q){   // 這張牌為什麼現在不能用
    var k = DK[c].k, i = me.p, rg = t.eq[i].w != null ? K[DK[t.eq[i].w].k].r : 1, nr = true; for(var j = 0; j < t.n; j++) if(j !== i && t.al[j] && far(t, i, j) <= rg) nr = false;
    if(!q) return ["現在不是輪到你", "It is not your turn"]; if(!q.play) return ["現在不能用這張牌", "You cannot use this card now"]; if(k === "shan") return ["別人對你用「殺」的時候才可以出", "Only when someone uses Slash on you"]; if(k === "wuxie") return ["有人用錦囊牌的時候才可以出", "Only when someone uses a trick card"]; if(k === "tao") return ["你沒有受傷，不用回血", "You are not hurt"]; if(k === "sha") return nr ? ["沒有人在攻擊範圍裡，要先裝備武器", "No one is in range. Equip a weapon first"] : ["這回合已經出過「殺」了", "You already used Slash this turn"]; if(k === "shun") return ["距離 1 的人沒有牌可以拿", "No one at distance 1 has a card"]; return ["現在沒有適合的對象", "There is no one to use it on"];
  }
  function ui(x){
    var oi = -1, sel = [], tg = [], pk = 0;
    function Q(){ return x.my() ? x.me.q : null; } function O(){ var q = Q(); return q && q.o[oi]; } function reset(){ sel = []; tg = []; var q = Q(); oi = q && q.o.length === 1 && !q.play && !q.o[0].hero ? 0 : -1; }
    function rng(v){ return v || [0, 0]; } function full(o){ return o && sel.length >= rng(o.n)[0] && sel.length <= rng(o.n)[1] && tg.length >= rng(o.tn)[0] && tg.length <= rng(o.tn)[1]; } function needs(o){ return rng(o.n)[1] || rng(o.tn)[1]; }
    function lbl(l, plain){ var y = two(l, x.t); return y[0] + (y[1] ? (plain ? " " : ' <span class="en2">') + y[1] + (plain ? "" : "</span>") : ""); }
    function steps(o){ var b = rng(o.tn), l = ['選牌 Card'], at = 1; if(b[0]){ l.push('選人 Player'); if(tg.length >= b[0]) at = 2; } l.push('按出牌 Play'); return '<div class="lv-sp">' + l.map(function(s, y){ return '<span class="' + (y < at ? "ok" : y === at ? "on" : "") + '">' + (y + 1) + ' ' + s + '</span>'; }).join("") + '</div>'; }
    function pick(t, me, i, q, R){
      var z = t.hr.map(function(h, j){ return h && j !== i ? '<div class="sg-lo">' + seat(t, j, {}) + '<p>主公選了<b>' + H[h].n + '</b><small>The lord chose ' + H[h].en + '</small></p></div>' : ''; }).join("");
      var m = q ? two(q.m, t) : waiting(t, i); return V.pick(t, me.r, R, me.r === "Z" ? "大家都知道你是主公 <small>Everyone knows you are the lord</small>" : "不要讓別人知道！<small>Keep it secret!</small>", m[0] + ' <small>' + m[1] + '</small>', !!q, q ? q.o.map(function(y, n){ return { a: 'data-o="' + n + '"', id: y.hero, h: H[y.hero], s: H[y.hero].s }; }) : [], pk, z);
    }
    function render(nk){
      var t = x.t, me = x.me, i = me.p, q, o, R = MG.TG.sgs.R; if(nk) reset(); q = Q(); o = O(); var hh = !nk && q && x.newHint && x.newHint(); if(hh){ if(hh.o < 0){ reset(); MG.toast(q.play ? "沒有特別好的牌，可以按「結束出牌」 Nothing good to play. You can end your turn" : "建議：按「" + String(q.no).split("|")[0] + "」 Suggested: " + (String(q.no).split("|")[1] || ""), 3800); } else { oi = hh.o; sel = hh.c || []; tg = hh.t || []; o = O(); MG.toast(needs(o) ? "選好了，可以的話就按紅色的按鈕 Picked for you. Tap the red button" : "建議：按「" + String(o.l).split("|")[0] + "」 Suggested: " + (String(o.l).split("|")[1] || ""), 3800); } }
      if(t.ph === "pick"){ x.el.innerHTML = pick(t, me, i, q, R); return; }
      function tc(j){ if(!o || !o.tg || o.tg.indexOf(j) < 0) return ""; var y = tg.indexOf(j); return y < 0 ? "tg" : "tg pick" + (rng(o.tn)[1] > 1 ? " o" + (y + 1) : ""); }
      function cc(c){ if(!q) return ""; var can = o && (sel.length || needs(o)) ? (o.cs || []).indexOf(c) >= 0 || (q.play && q.o.some(function(z){ return z.cs && z.cs.indexOf(c) >= 0; })) : q.o.some(function(z){ return z.cs && z.cs.indexOf(c) >= 0; }); return (sel.indexOf(c) >= 0 ? "on" + (o && o.ord ? " o" + (sel.indexOf(c) + 1) : "") : can ? "" : "off"); }
      var ord = [], j, S, T, tip, bt = "", as = "", hs = H[t.hr[i]], w; for(j = 1; j < t.n; j++) ord.push((i + j) % t.n);
      S = '<div class="sg-tb n' + (t.n - 1) + '">' + ord.map(function(k){ var ds = ""; if(q && q.play && t.al[k]){ var d = far(t, i, k), rg = t.eq[i].w != null ? K[DK[t.eq[i].w].k].r : 1; ds = '<span class="ds' + (d > rg ? " no" : "") + '">' + (d > rg ? '太遠 ' : '距離 ') + d + '</span>'; } return seat(t, k, { cls: tc(k), ds: ds }); }).join("") + '</div>';
      T = q && q.show ? '<div class="pt-t sg-m"><div class="sg-h show n' + q.show.length + (q.show.length > 4 ? " many" : "") + '">' + q.show.map(function(c){ return card(c, 'data-c="' + c + '"', q.o.some(function(z){ return z.cs && z.cs.indexOf(c) >= 0 && me.h.indexOf(c) < 0; }) ? cc(c) : ""); }).join("") + '</div></div>' : mid(t);
      // 提示：出牌的時候，選了牌就改成說明這張牌；別人問的問題一直留著
      var kd = o && o.as && K[o.as], sk = o && o.sk && hs.s.filter(function(s){ return s[0] === o.sk; })[0], wk = o && o.sk && K[o.sk], ds = sk ? [sk[0], sk[1], sk[2]] : wk ? [wk.n, wk.d, wk.de] : kd && q.play ? [kd.n, kd.d, kd.de] : null; if(!o || !(sel.length || needs(o) || o.sk)) ds = null; if(q && q.show){ w = sel.length ? K[DK[sel[sel.length - 1]].k] : null; ds = w ? [w.n, w.d, w.de] : null; }
      if(!q){ w = waiting(t, i); tip = V.tip(w[0], w[1]); } else if(q.play && !sel.length && !ds) tip = V.tip('<b>換你出牌！</b>點一張亮的牌，或按「結束出牌」', 'Your turn! Tap a bright card, or end your turn'); else { w = two(q.m, t); tip = (q.play ? '' : V.tip(w[0], w[1], "me")) + (ds ? V.tip('<b>' + ds[0] + '</b>　' + ds[1], ds[2], q.play ? "" : "sub") : "") + (q.play && sel.length && o ? steps(o) : ""); }
      if(q){
        if(q.play && sel.length === 1){ var al = q.o.map(function(z, y){ return y; }).filter(function(y){ return q.o[y].cs && q.o[y].cs.indexOf(sel[0]) >= 0; }); if(al.length > 1) as = '<div class="sg-as">' + al.map(function(y){ return '<button type="button" class="mg-btn sm' + (y === oi ? " primary" : "") + '" data-as="' + y + '">' + lbl(q.o[y].l) + '</button>'; }).join("") + '</div>'; }
        if(o && needs(o)){ var a = rng(o.n), b = rng(o.tn), left = tg.length < b[0] ? "選" + (b[0] > 1 ? " " + b[0] + " 個" : "一個") + "人 Choose " + (b[0] > 1 ? b[0] + " players" : "a player") : sel.length < a[0] ? "選 " + a[0] + " 張牌 Choose " + a[0] + " card" + (a[0] > 1 ? "s" : "") : ""; bt += '<button type="button" class="mg-btn primary" data-go="1"' + (full(o) ? "" : " disabled") + '>' + (left || (q.play && !o.sk ? "出牌 Play" : lbl(o.l, 1))) + '</button>'; }
        q.o.forEach(function(z, y){ if(y === oi && needs(z)) return; if(!needs(z)) bt += '<button type="button" class="mg-btn primary" data-o="' + y + '">' + (q.play && z.sk ? z.sk + " Skill" : lbl(z.l, 1)) + '</button>'; else if(z.sk && (q.play || q.o.length > 1) && !as) bt += '<button type="button" class="mg-btn" data-as="' + y + '">' + (q.play ? z.sk + " Skill" : lbl(z.l, 1)) + '</button>'; }); if(q.no) bt += '<button type="button" class="mg-btn" data-o="-1">' + lbl(q.no, 1) + '</button>'; bt += '<button type="button" class="mg-btn sm" data-hint="1">幫我想 Hint</button>';
      }
      var eqc = q ? ["w", "a", "p", "m"].map(function(z){ return t.eq[i][z]; }).filter(function(c){ return c != null && q.o.some(function(z){ return z.cs && z.cs.indexOf(c) >= 0; }); }) : [];
      x.el.innerHTML = '<div class="sgk pt-w' + (q ? " my" : "") + '">' + S + T + V.mine(seat(t, i, { mine: 1, r: me.r, cls: tc(i) }), tip, i, R[me.r], hs.s.map(function(s){ return s[0]; }).join("、"), q && !q.play) + '<div class="pt-a sg-bt">' + as + bt + '</div><div class="pt-h sg-h">' + (t.al[i] ? me.h.map(function(c){ return card(c, 'data-c="' + c + '"', cc(c)); }).join("") + eqc.map(function(c){ return card(c, 'data-c="' + c + '"', "eqd " + cc(c)); }).join("") : '') + '</div></div>'; MG.Stage.sgs(x.el, t, i);
    }
    function send(v){ x.act(v); sel = []; tg = []; oi = -1; render(); }
    function click(e){
      var b, q = Q(), o = O(), c, y; if(e.target.closest("[data-hint]")){ x.hint(); return; } if(e.target.closest("[data-rule],[data-goal]")){ rules(x, K, true); return; } if((b = e.target.closest("[data-inf]"))){ info(x.t, Number(b.dataset.inf)); return; }
      if((b = e.target.closest("[data-pk]"))){ pk = Number(b.dataset.pk); MG.beep("pop"); render(); return; } if((b = e.target.closest("[data-o]"))){ if(q) send({ o: Number(b.dataset.o) }); return; } if((b = e.target.closest("[data-go]"))){ if(q && full(o)) send({ o: oi, c: sel, t: tg }); return; }
      if((b = e.target.closest("[data-as]"))){ if(!q) return; y = Number(b.dataset.as); if(oi === y && !sel.length) reset(); else { oi = y; o = q.o[y]; sel = sel.filter(function(z){ return (o.cs || []).indexOf(z) >= 0; }).slice(0, rng(o.n)[1]); tg = []; } MG.beep("pop"); render(); return; }
      if((b = e.target.closest("[data-c]"))){
        c = Number(b.dataset.c); if(!q){ var k = K[DK[c].k]; MG.toast(k.n + "：" + k.d + " " + k.de, 4500); return; } MG.beep("pop"); y = sel.indexOf(c); if(y >= 0){ sel.splice(y, 1); if(!sel.length && q.play){ oi = -1; tg = []; } render(); return; }
        if(o && (o.cs || []).indexOf(c) >= 0 && (!q.play || o.sk || rng(o.n)[1] > 1)){ sel.push(c); if(sel.length > rng(o.n)[1]) sel.shift(); render(); return; }
        var l = q.o.map(function(z, w){ return w; }).filter(function(w){ return q.o[w].cs && q.o[w].cs.indexOf(c) >= 0; }); if(!l.length){ var kk = K[DK[c].k], wy = why(x.t, x.me, c, q); MG.toast(kk.n + "：" + wy[0] + "。" + kk.d + " " + wy[1] + ". " + kk.de, 6000); return; } l.sort(function(a, d){ return (q.o[a].as === DK[c].k && !q.o[a].sk ? 0 : 1) - (q.o[d].as === DK[c].k && !q.o[d].sk ? 0 : 1); }); oi = l[0]; sel = [c]; tg = []; render(); return;
      }
      if((b = e.target.closest("[data-seat]"))){ y = Number(b.dataset.seat); if(b.classList.contains("tg") && o){ c = tg.indexOf(y); if(c >= 0) tg.splice(c, 1); else { tg.push(y); if(tg.length > rng(o.tn)[1]) tg.shift(); } MG.beep("pop"); render(); } else info(x.t, y); }
    }
    return { render: render, click: click };
  }
  function host(P, C, t){ var w = waiting(t, -1); return '<div class="sgk ho"><div class="sg-tb host n' + t.n + '">' + t.nm.map(function(_, i){ return seat(t, i, {}); }).join("") + '</div>' + (t.ph === "pick" ? '' : mid(t, true)) + (t.res ? '' : V.tip(w[0], w[1])) + '</div>'; }
  MG.SgsStd = { V: V, rules: rules, far: far, init: init, act: act, late: late, bot: bot, wait: wait, over: over, pub: pub, priv: priv, ui: ui, host: host, eng: eng, build: build, DK: DK, K: K, H: H };
})();
