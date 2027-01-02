/* 曼米中文 · 生詞遊戲：小丑牌 Joker（即時多人；也可以一個人闖關）
   兩種版本：vocab 生詞版（同一個生詞的 詞語／讀音／翻譯／圖片 湊成牌型）、poker 原版（一般撲克牌型）
   每一關：先逛商店（用金幣買小丑、賣小丑、換一批），再出牌；總分到目標就過關，馬上結算金幣，沒到就少一條命。
   兩種對戰：solo 一對一（每一關換對手，拿一樣的牌）、team 小組對小組（一組共用一副手牌和金幣，輪流出牌）。先看有沒有過關，再看剩幾次出牌，再看分數。
   資料（{房間}/joker，只有老師的裝置會寫，學生只聽自己要的那幾個）：
     m  { g:第幾局, r:第幾關, R, ph:"pick" 商店|"play"|"res", at, end:0=不限時, tg:目標, pr:{方:[對手或 "none", 種子]}, st:{方:[命,過關,平,贏對手,總分,名次分,出局,出對,出錯]},
          jk:{方:"小丑,小丑"}, co:{方:金幣}, res:{方:{s:分,o:對手的分或 -1,w:1|0|-1,ok:過關,op:對手過關,l:剩幾次,x:練習,c:[過關,剩的次數,贏對手] 金幣}}, nm:{方:名字}, tm:{uid:組}, od:{組:[uid…]} }
     t/{組}  小組共用的紀錄 { g, r, k:"s" 商店|"p" 出牌, mv:["p1.4"…], by:[uid…], at }
     l/{方}  對手看的即時戰況 [分數, 剩幾次出牌, 關, 局, 剛出的牌型, 分數, 牌（原版）]
     h  老師重新整理後接著玩要用的紀錄（JSON 字串）
   學生：一對一寫在 scores/{uid}/j = { r, sh:[商店動作], mv:[出牌動作] }；小組寫 players/{uid}/act
     商店動作：b0 買第 0 張、s1 賣掉第 1 張、r 換一批、x 買好了；出牌動作：p1.4 出牌、d2.3 換牌
   一方的商店、手牌、分數全部由「種子＋動作紀錄」推算，所以學生、對手、老師算出來都一樣，重新整理也接得回來。 */
(function(){
  var MG = window.MG, HANDS = 4, DISC = 3, SIZE = 8, SHOP = 40, RES = 12, TURN = 15, SLOTS = 5, START = 6, REROLL = 2, PAY = 4, LOSE = 2, BEAT = 2;
  var esc = MG.esc;

  // ---------- 牌型：[名稱, 英文, 籌碼, 倍率] ----------
  var TYPES = {
    single: ["單張", "Single", 5, 1], pair: ["對子", "Pair", 10, 2], two: ["兩對", "Two pairs", 20, 3], trips: ["三條", "Three of a kind", 30, 3],
    straight: ["順子", "Straight", 30, 4], flush: ["同花", "Flush", 35, 4], full: ["葫蘆", "Full house", 40, 5], four: ["四條", "Four of a kind", 60, 7], sf: ["同花順", "Straight flush", 100, 8]
  };
  var ORDER_V = ["four", "full", "trips", "two", "pair", "single"], ORDER_P = ["sf", "four", "full", "flush", "straight", "trips", "two", "pair", "single"];
  var KINDS = { w: ["詞", "Word"], p: ["音", "Sound"], t: ["譯", "Meaning"], i: ["圖", "Picture"] };
  var SUITS = [["♠︎", "黑桃", "b"], ["♥︎", "紅心", "r"], ["♣︎", "梅花", "b"], ["♦︎", "方塊", "r"]];
  function rankTx(n){ return n === 14 ? "A" : n === 13 ? "K" : n === 12 ? "Q" : n === 11 ? "J" : String(n); }

  // ---------- 小丑：$ 價錢；v 哪個版本才有（空白＝都有）；f 改 x.c 籌碼、x.m 倍率 ----------
  function has(t, a){ return a.indexOf(t) >= 0; }
  function count(k, f){ return k.cards.filter(f).length; }
  var JK = {
    smile:  { $: 4, n: "微笑小丑", d: "倍率 +4", e: "Mult +4", p: "😄", c: "#E8825A", f: function(x){ x.m += 4; } },
    coin:   { $: 4, n: "金幣小丑", d: "籌碼 +40", e: "Chips +40", p: "💰", c: "#D9A32B", f: function(x){ x.c += 40; } },
    twin:   { $: 5, n: "雙胞胎", d: "對子、兩對：倍率 +6", e: "Pair or two pairs: Mult +6", p: "👯", c: "#C8607A", f: function(x, k){ if(has(k.type, ["pair", "two"])) x.m += 6; } },
    trio:   { $: 6, n: "三兄弟", d: "三條、葫蘆、四條：倍率 ×2", e: "3 of a kind or better: Mult ×2", p: "🎳", c: "#7A62B0", f: function(x, k){ if(has(k.type, ["trips", "full", "four"])) x.m *= 2; } },
    first:  { $: 4, n: "開場小丑", d: "第一次出牌：籌碼 +60", e: "First hand: Chips +60", p: "🎬", c: "#4C8577", f: function(x, k){ if(k.no === 0) x.c += 60; } },
    last:   { $: 6, n: "壓軸小丑", d: "最後一次|出牌：倍率 ×2", e: "Last hand: Mult ×2", p: "🏁", c: "#574C74", f: function(x, k){ if(k.left === 1) x.m *= 2; } },
    saver:  { $: 5, n: "省著用", d: "每剩一次|換牌：籌碼 +30", e: "Each discard left: Chips +30", p: "🐷", c: "#D98098", f: function(x, k){ x.c += 30 * k.disc; } },
    party:  { $: 5, n: "朋友很多", d: "每張小丑：倍率 +2", e: "Each joker you have: Mult +2", p: "🎉", c: "#5B9BD5", f: function(x, k){ x.m += 2 * k.nj; } },
    big:    { $: 5, n: "大手筆", d: "出 4 張|以上：籌碼 +70", e: "Play 4+ cards: Chips +70", p: "🎁", c: "#B4532A", f: function(x, k){ if(k.n >= 4) x.c += 70; } },
    hand:   { $: 7, n: "再來一次", d: "每關多出|一次牌", e: "+1 hand each round", p: "✋", c: "#3E8E6B", hands: 1 },
    swap:   { $: 4, n: "換換換", d: "每關多換|兩次牌", e: "+2 discards each round", p: "🔄", c: "#3F7FA8", disc: 2 },
    eye:    { $: 6, n: "大眼睛", d: "手牌多一張", e: "+1 card in hand", p: "👀", c: "#8A6A3B", size: 1 },
    paint:  { $: 5, n: "畫家", d: "每張圖片牌：倍率 +5", e: "Each picture card: Mult +5", p: "🎨", c: "#C8607A", v: "vocab", k: "i", f: function(x, k){ x.m += 5 * count(k, function(c){ return c.k === "i"; }); } },
    radio:  { $: 5, n: "播音員", d: "每張讀音牌：籌碼 +30", e: "Each sound card: Chips +30", p: "🎙️", c: "#4C8577", v: "vocab", f: function(x, k){ x.c += 30 * count(k, function(c){ return c.k === "p"; }); } },
    trans:  { $: 5, n: "翻譯官", d: "每張翻譯牌：倍率 +3", e: "Each meaning card: Mult +3", p: "🌏", c: "#5B9BD5", v: "vocab", f: function(x, k){ x.m += 3 * count(k, function(c){ return c.k === "t"; }); } },
    brush:  { $: 5, n: "書法家", d: "每張詞語牌：籌碼 +30", e: "Each word card: Chips +30", p: "🖌️", c: "#574C44", v: "vocab", f: function(x, k){ x.c += 30 * count(k, function(c){ return c.k === "w"; }); } },
    streak: { $: 7, n: "連續答對", d: "上次也出對：倍率 ×2", e: "Last hand was correct too: Mult ×2", p: "🔥", c: "#C4452D", v: "vocab", f: function(x, k){ if(k.prev) x.m *= 2; } },
    heart:  { $: 5, n: "愛心小丑", d: "計分的|每張 ♥︎：倍率 +3", e: "Each scoring ♥︎: Mult +3", p: "♥️", c: "#C8453F", v: "poker", f: function(x, k){ x.m += 3 * count(k, function(c){ return c.s === 1; }); } },
    spade:  { $: 5, n: "黑桃小丑", d: "計分的|每張 ♠︎：籌碼 +25", e: "Each scoring ♠︎: Chips +25", p: "♠️", c: "#3B3B4F", v: "poker", f: function(x, k){ x.c += 25 * count(k, function(c){ return c.s === 0; }); } },
    flushy: { $: 6, n: "同一國", d: "同花、同花順：倍率 ×2", e: "Flush: Mult ×2", p: "🌊", c: "#3F7FA8", v: "poker", f: function(x, k){ if(has(k.type, ["flush", "sf"])) x.m *= 2; } },
    ladder: { $: 6, n: "爬樓梯", d: "順子、同花順：倍率 ×2", e: "Straight: Mult ×2", p: "🧗", c: "#B47A2A", v: "poker", f: function(x, k){ if(has(k.type, ["straight", "sf"])) x.m *= 2; } },
    royal:  { $: 5, n: "皇家小丑", d: "計分的|每張 J、Q、K：籌碼 +30", e: "Each scoring J, Q, K: Chips +30", p: "👑", c: "#7A62B0", v: "poker", f: function(x, k){ x.c += 30 * count(k, function(c){ return c.n >= 11 && c.n <= 13; }); } }
  };

  // ---------- 發牌 ----------
  function prep(cfg){ return { ver: (cfg.joker || {}).ver === "poker" ? "poker" : "vocab", lang: cfg.lang, words: MG.withPhon(MG.Stage.noEmoji(cfg.words), cfg.phon) }; }
  function norm(s){ return String(s || "").toLowerCase().replace(/\s+/g, ""); }
  function deckOf(P, seed){
    var d = [], i, s;
    if(P.ver === "poker"){ for(s = 0; s < 4; s++) for(i = 2; i <= 14; i++) d.push({ s: s, n: i }); return d; }
    // 生詞版：一回合用 7 個生詞；讀音、翻譯或圖片跟別的詞一樣的不要一起出現（不然分不出是哪一個詞）
    var seen = {}, used = 0;
    MG.shuffle(P.words, MG.rng(seed)).forEach(function(w){
      if(used >= 7) return;
      var fs = ["w", "p", "t", "i"].map(function(k){ return { k: k, v: k === "t" ? MG.trOf(w, P.lang) : MG.sideText(w, k, P.lang) }; }).filter(function(x){ return x.v; });
      if(fs.length < 2 || fs.some(function(x){ return seen[x.k + norm(x.v)]; })) return;
      fs.forEach(function(x){ seen[x.k + norm(x.v)] = 1; d.push({ g: used, k: x.k, v: x.v, w: w }); });
      used++;
    });
    return d;
  }

  // ---------- 判斷牌型：{ type, cards:計分的牌 }；生詞版湊錯就是 null ----------
  function evalHand(ver, cs){
    var by = {}, keys, cnt;
    if(!cs.length || cs.length > 5) return null;
    if(ver !== "poker"){
      cs.forEach(function(c){ by[c.g] = (by[c.g] || 0) + 1; });
      cnt = Object.keys(by).map(function(k){ return by[k]; }).sort(function(a, b){ return b - a; }).join("");
      var t = { "1": "single", "2": "pair", "22": "two", "3": "trips", "32": "full", "4": "four" }[cnt];
      return t ? { type: t, cards: cs } : null;
    }
    cs.forEach(function(c){ (by[c.n] = by[c.n] || []).push(c); });
    keys = Object.keys(by).map(Number).sort(function(a, b){ return by[b].length - by[a].length || b - a; });
    cnt = keys.map(function(k){ return by[k].length; });
    var fl = cs.length === 5 && cs.every(function(c){ return c.s === cs[0].s; }), ns = keys.slice().sort(function(a, b){ return a - b; });
    var st = ns.length === 5 && (ns[4] - ns[0] === 4 || ns.join() === "2,3,4,5,14");
    if(fl && st) return { type: "sf", cards: cs };
    if(cnt[0] === 4) return { type: "four", cards: by[keys[0]] };
    if(cnt[0] === 3 && cnt[1] === 2) return { type: "full", cards: cs };
    if(fl) return { type: "flush", cards: cs };
    if(st) return { type: "straight", cards: cs };
    if(cnt[0] === 3) return { type: "trips", cards: by[keys[0]] };
    if(cnt[0] === 2 && cnt[1] === 2) return { type: "two", cards: by[keys[0]].concat(by[keys[1]]) };
    if(cnt[0] === 2) return { type: "pair", cards: by[keys[0]] };
    return { type: "single", cards: by[keys[0]] };
  }
  function chipOf(ver, c){ return ver === "poker" ? (c.n === 14 ? 11 : Math.min(10, c.n)) : 10; }
  // steps：一步一步怎麼加上去的（畫面照著算給學生看）；as：先假設是這個牌型（生詞版出牌前的預估）
  function scoreHand(ver, cs, S, as){
    var h = as ? { type: as, cards: cs } : evalHand(ver, cs); if(!h) return null;
    var T = TYPES[h.type], x = { c: T[2], m: T[3] }, steps = [];
    h.cards.forEach(function(c){ x.c += chipOf(ver, c); steps.push({ i: cs.indexOf(c), c: x.c, m: x.m }); });
    var k = { type: h.type, cards: h.cards, n: cs.length, no: S.no, left: S.h, disc: S.d, nj: S.jk.length, prev: S.prev };
    S.jk.forEach(function(id){ if(!JK[id] || !JK[id].f) return; var c = x.c, m = x.m; JK[id].f(x, k); if(x.c !== c || x.m !== m) steps.push({ j: id, c: x.c, m: x.m, up: x.m !== m }); });
    return { type: h.type, c: x.c, m: x.m, pts: Math.round(x.c * x.m), steps: steps };
  }

  // ---------- 由種子＋出牌紀錄推算現在的狀態 ----------
  function begin(P, seed, jk, goal){
    var S = { goal: goal || 0, P: P, seed: seed, deck: deckOf(P, seed), jk: (jk || "").split(",").filter(function(x){ return JK[x]; }), h: HANDS, d: DISC, size: SIZE, tot: 0, no: 0, prev: false, log: [], used: [], ok: 0, bad: 0, n: 0, re: 0 };
    S.jk.forEach(function(id){ var j = JK[id]; S.h += j.hands || 0; S.d += j.disc || 0; S.size += j.size || 0; });
    S.pile = MG.shuffle(S.deck.map(function(c, i){ return i; }), MG.rng(seed + 17)); S.hand = [];
    draw(S); return S;
  }
  function draw(S){
    while(S.hand.length < S.size){
      if(!S.pile.length){ if(!S.used.length) break; S.pile = MG.shuffle(S.used, MG.rng(S.seed + 31 + (++S.re))); S.used = []; }
      S.hand.push(S.pile.shift());
    }
  }
  function done(S){ return S.h < 1 || (S.goal > 0 && S.tot >= S.goal); }   // 出完了，或已經過關
  function apply(S, mv){
    var k = String(mv || "").charAt(0), ids = String(mv || "").slice(1).split(".").map(Number), uniq = {};
    if(done(S) || (k !== "p" && k !== "d") || !ids.length || ids.length > 5) return false;
    if(!ids.every(function(i){ if(uniq[i] || S.hand.indexOf(i) < 0) return false; uniq[i] = 1; return true; })) return false;
    if(k === "p" ? S.h < 1 : (S.d < 1 || S.h < 1)) return false;
    var cs = ids.map(function(i){ return S.deck[i]; });
    if(k === "p"){
      var r = scoreHand(S.P.ver, cs, S);
      S.log.push({ k: "p", cs: cs, r: r }); S.tot += r ? r.pts : 0; if(r) S.ok++; else S.bad++;
      S.prev = !!r; S.h--; S.no++;
    } else { S.d--; S.log.push({ k: "d", cs: cs }); }
    S.n++; S.hand = S.hand.filter(function(i){ return !uniq[i]; }); S.used = S.used.concat(ids);
    draw(S); return true;
  }
  function replay(P, seed, jk, mv, goal){ var S = begin(P, seed, jk, goal); (mv || []).forEach(function(m){ apply(S, m); }); return S; }

  // ---------- 每一關的目標分數 ----------
  // 生詞版沒有圖片的詞只有三張牌，分數比較低；GROW 是每一關的倍數。數字是用模擬玩家各玩 200 局試出來的
  var GOAL = { poker: 320, v3: 560, v4: 660 }, GROW = [1, 1.55, 2.3, 3.3, 4.6, 5.6, 6.6], DIFF = { easy: 0.65, mid: 1, hard: 1.7 };
  function goalOf(P, r, diff){
    var n = P.words.length, pic = n ? P.words.filter(function(w){ return MG.picOf(w); }).length / n : 0, a = P.ver === "poker" ? GOAL.poker : GOAL.v3 + (GOAL.v4 - GOAL.v3) * pic;
    var v = a * GROW[Math.min(r, GROW.length) - 1] * (DIFF[diff] || 1), u = v < 300 ? 10 : v < 1000 ? 50 : 100; return Math.round(v / u) * u;
  }
  // ---------- 商店：每個人看到的不一樣，已經有的不會再出現；第一張一定是比較便宜的 ----------
  function hashS(s){ return MG.hash(String(s)) % 100000; }
  function offer(P, g, r, side, owned, re){
    var have = (owned || "").split(","), pics = P.ver === "poker" || P.words.filter(function(w){ return MG.picOf(w); }).length >= 3;
    var ids = MG.shuffle(Object.keys(JK).filter(function(id){ var j = JK[id]; return have.indexOf(id) < 0 && (!j.v || j.v === P.ver) && (id !== "paint" || pics); }), MG.rng(hashS(side) + g * 131 + r * 977 + (re || 0) * 613));
    var c = ids.filter(function(id){ return JK[id].$ <= 5; })[0]; if(c) ids = [c].concat(ids.filter(function(id){ return id !== c; }));
    return ids.slice(0, 3);
  }
  function sellOf(id){ return Math.ceil(JK[id].$ / 2); }
  function shop(P, g, r, side, jk, co, mv){
    var Q = { P: P, g: g, r: r, side: side, own: (jk || "").split(",").filter(function(x){ return JK[x]; }), co: Number(co) || 0, re: 0, n: 0, done: false, last: "" };
    Q.items = offer(P, g, r, side, Q.own.join(), 0); (mv || []).forEach(function(m){ shopApply(Q, m); }); return Q;
  }
  function shopApply(Q, m){
    m = String(m || ""); var k = m.charAt(0), i = m.length > 1 ? Number(m.slice(1)) : -1, id; if(Q.done) return false;
    if(k === "b"){ id = Q.items[i]; if(!id || Q.own.length >= SLOTS || Q.co < JK[id].$) return false; Q.co -= JK[id].$; Q.own.push(id); Q.items[i] = ""; }
    else if(k === "s"){ id = Q.own[i]; if(!id) return false; Q.co += sellOf(id); Q.own.splice(i, 1); }
    else if(k === "r"){ if(Q.co < REROLL) return false; Q.co -= REROLL; Q.re++; Q.items = offer(Q.P, Q.g, Q.r, Q.side, Q.own.join(), Q.re); }
    else if(k === "x") Q.done = true; else return false;
    Q.n++; Q.last = k; return true;
  }
  function coin(n){ return '<span class="jk-co"><i>$</i>' + n + '</span>'; }

  // ---------- 圖：老師提供的圖放在 games/joker/（小丑用代號，例如 smile.jpg；人頭牌 j.jpg、q.jpg、k.jpg），放好後把代號加進 ART；沒有圖的用表情符號 ----------
  var ART = {}; (Object.keys(JK).join(" ") + " j q k").split(" ").forEach(function(id){ ART[id] = 1; });
  function pics(){ return ["glass.png", "heart1.png", "heart0.png", "back.jpg"].map(function(f){ return "joker/" + f; }).concat(Object.keys(JK).concat(["j", "q", "k", "win", "lose", "tie", "wait", "bye", "think", "table", "champ"]).map(function(id){ return "joker/" + id + ".jpg"; })); }   // 等候室就先載好（stage.js 的 warm）
  function art(id){ return ART[id] ? '<img src="joker/' + id + '.jpg" alt="" draggable="false">' : ''; }
  function scene(n){ return '<img src="joker/' + n + '.jpg" alt="" draggable="false">'; }   // win lose tie wait bye champ think
  function ic(n){ return '<img class="jk-ic" src="joker/' + n + '.png" alt="" draggable="false">'; }   // heart1 heart0 chip star trophy crown cards glass
  function jkArt(id){ return art(id) || '<i>' + JK[id].p + '</i>'; }
  function nb(s){ return s.replace(/ ([×+])/g, "\u00a0$1").replace(/\|/g, "\u200b"); }   // 「倍率 ×2」不拆成兩行；| 是放不下的時候可以換行的地方（零寬空格）
  Object.keys(JK).forEach(function(k){ JK[k].dd = nb(JK[k].d); JK[k].d = JK[k].d.replace(/\|/g, ""); });
  function jkCard(id, attr, cls){ var j = JK[id]; return '<button type="button" class="jk-j ' + (cls || "") + '" ' + (attr || "") + ' style="--c:' + j.c + '"><span class="ar">' + jkArt(id) + '</span><b>' + j.n + '</b><span class="ds">' + j.dd + '<small>' + nb(j.e) + '</small></span></button>'; }
  function jkMini(ids){ return ids.map(function(id){ var j = JK[id]; return '<button type="button" class="jk-mn" data-jk="' + id + '" style="--c:' + j.c + '" aria-label="' + j.n + '"><span class="ar">' + jkArt(id) + '</span></button>'; }).join(""); }
  // 讀音：一個音節不要拆成兩行；四個字以內的詞語排成一行
  function face(c){ return c.k === "p" ? MG.syl(c.v) : c.k === "w" && c.v.length < 5 ? '<s>' + esc(c.v) + '</s>' : esc(c.v); }
  function cardIn(P, c){
    if(P.ver === "poker"){
      var s = SUITS[c.s], r = rankTx(c.n), pic = { J: "j", Q: "q", K: "k" }[r];
      return '<span class="cn ' + s[2] + '">' + r + '<i>' + s[0] + '</i></span>' + (pic && ART[pic] ? '<span class="ct pic">' + art(pic) + '</span>' : '<span class="ct big ' + s[2] + '">' + s[0] + '</span>');
    }
    return '<span class="kt k-' + c.k + '">' + KINDS[c.k][0] + '<small>' + KINDS[c.k][1] + '</small></span><span class="ct k-' + c.k + '"><span class="tx">' + (c.k === "i" ? MG.picHtml(c.v) : '<span class="jf">' + face(c) + '</span>') + '</span></span>';
  }
  function cardHtml(P, c, attr, cls){ return '<button type="button" class="jk-c ' + (P.ver === "poker" ? "pk" : "vc") + ' ' + (cls || "") + '" ' + (attr || "") + '><span class="in">' + cardIn(P, c) + '</span></button>'; }
  function hearts(hp, max){ return max ? '<span class="jk-hp">' + new Array(Math.max(0, hp) + 1).join(ic("heart1")) + new Array(Math.max(0, max - hp) + 1).join(ic("heart0")) + '</span>' : ''; }
  function typesHtml(ver){
    var vo = { four: "一個生詞的 4 張牌 4 cards of one word", full: "3 張＋2 張 3 of one word + 2 of another", trips: "一個生詞的 3 張牌 3 cards of one word", two: "兩個生詞各 2 張 2 cards each of two words", pair: "一個生詞的 2 張牌 2 cards of one word", single: "只出一張 Just one card" };
    var po = { sf: "5 張同花色又連號 5 in a row, same suit", four: "4 張一樣的數字 4 of the same number", full: "3 張＋2 張 3 of a kind + a pair", flush: "5 張同花色 5 of the same suit", straight: "5 張連號 5 in a row", trips: "3 張一樣的數字 3 of the same number", two: "兩個對子 Two pairs", pair: "2 張一樣的數字 2 of the same number", single: "都沒有湊到 Nothing matches" };
    return '<table class="jk-ty">' + (ver === "poker" ? ORDER_P : ORDER_V).map(function(k){ var t = TYPES[k]; return '<tr><td><b>' + t[0] + '</b> ' + t[1] + '<small>' + (ver === "poker" ? po : vo)[k] + '</small></td><td class="cm"><i>' + t[2] + '</i>×<u>' + t[3] + '</u></td></tr>'; }).join("") + '</table>';
  }

  function conf(c){ c = c || {}; return { ver: c.ver === "poker" ? "poker" : "vocab", vs: c.vs === "team" ? "team" : "solo", rounds: Number(c.rounds) || 5, sec: c.sec == null ? 90 : Number(c.sec), diff: DIFF[c.diff] ? c.diff : "mid", lives: c.lives == null ? 3 : Number(c.lives) }; }
  function summary(c){ var bot = c && c.bot; c = conf(c); return "小丑牌對戰 Joker Battle・" + (c.ver === "poker" ? "原版 Poker" : "生詞版 Vocabulary") + "・" + (bot ? "一個人闖關 Solo" : c.vs === "team" ? "小組對小組 Team vs team" : "一對一 1 vs 1") + "・" + c.rounds + " 關 rounds・" + { easy: "簡單 Easy", mid: "普通 Normal", hard: "困難 Hard" }[c.diff] + (c.sec ? "・每關 " + c.sec + " 秒 sec" : "・不限時 No time limit"); }

  // =====================================================================
  // 老師：裁判＋投影畫面
  // =====================================================================
  function host(box, api){
    var fb = api.fb || MG.fb, cfg = api.cfg(), C = conf(cfg.joker), P = prep(cfg), st0 = api.state(), g = st0.round || 1, base = api.base + "/joker", team = C.vs === "team";
    var M = null, H = { met: {}, bot: {}, idl: {}, con: {} }, TT = {}, L = {}, cache = {}, stopped = false, tmr = null, due = 0, lDirty = {}, lLast = 0, lastHtml = "", ended = false, off = api.solo ? function(){} : MG.Stage.on("joker");
    var now = fb.now; box.classList.add("jk-bx");
    function present(){ var ps = api.players(); return Object.keys(ps).filter(function(u){ return ps[u] && !ps[u].kicked && ps[u].name; }).sort(function(a, b){ return (ps[a].at || 0) - (ps[b].at || 0) || (a < b ? -1 : 1); }); }
    function members(gid){ return present().filter(function(u){ return M.tm[u] === gid; }); }
    function sides(){ return team ? Object.keys(st0.gn || {}).filter(function(x){ return members(x).length; }) : present(); }
    function ensure(){   // 新來的人（或組）：補上紀錄；小組對戰時晚到的人放進人最少的組
      var ch = false, ps = api.players();
      if(team){
        var gs = Object.keys(st0.gn || {});
        present().forEach(function(u){ if(M.tm[u]) return; var gid = (st0.pg || {})[u]; if(!gid) gid = gs.slice().sort(function(a, b){ return members(a).length - members(b).length; })[0]; if(gid){ M.tm[u] = gid; ch = true; } });
        gs.forEach(function(x){ var o = members(x); if(o.join() !== (M.od[x] || []).join()){ M.od[x] = o; ch = true; } });
      }
      sides().forEach(function(s){ var nm = team ? st0.gn[s] : ps[s].name; if(!M.st[s]){ M.st[s] = [C.lives, 0, 0, 0, 0, 0, 0, 0, 0]; M.jk[s] = ""; M.co[s] = START + (M.r - 1) * PAY; ch = true; } if(M.nm[s] !== nm){ M.nm[s] = nm; ch = true; } });
      return ch;
    }
    function save(){ fb.update(base, { m: M, h: JSON.stringify(H) }).catch(function(){}); }
    function out(s){ return C.lives > 0 && M.st[s][6] === 1; }
    function pairUp(){
      var r = M.r, rnd = MG.rng((Number(cfg.seed) || 1) + g * 7919 + r * 37), all = sides(), bots = [], live = [];
      all.forEach(function(s){ (out(s) || (H.idl[s] || 0) >= 1 ? bots : live).push(s); });   // 出局的、離開的：自己玩，不佔別人的對手
      live = MG.shuffle(live, rnd).sort(function(a, b){ return M.st[b][5] - M.st[a][5]; });
      M.pr = {}; var k = 0, sd = function(){ return (Number(cfg.seed) || 1) % 1000003 + g * 7919 + r * 1009 + (++k) * 104729; };
      if(live.length % 2){ var o = live.slice().sort(function(a, b){ return (H.bot[a] || 0) - (H.bot[b] || 0) || live.indexOf(b) - live.indexOf(a); })[0]; live.splice(live.indexOf(o), 1); bots.push(o); H.bot[o] = (H.bot[o] || 0) + 1; }
      while(live.length){
        var a = live.shift(), met = H.met[a] = H.met[a] || {}, b = live.slice().sort(function(x, y){ return (met[x] || 0) - (met[y] || 0) || live.indexOf(x) - live.indexOf(y); })[0], s = sd();
        live.splice(live.indexOf(b), 1); met[b] = (met[b] || 0) + 1; (H.met[b] = H.met[b] || {})[a] = (H.met[b][a] || 0) + 1;
        M.pr[a] = [b, s]; M.pr[b] = [a, s];
      }
      bots.forEach(function(x){ M.pr[x] = ["none", sd()]; });
    }
    function newRound(r){
      M.r = r; M.res = null; M.fin = 0; TT = {}; L = {}; cache = {}; due = 0; ensure(); pairUp(); M.tg = goalOf(P, r, C.diff);
      M.ph = "pick"; M.at = Math.max(now(), st0.startAt || 0); M.end = api.solo ? 0 : M.at + SHOP * 1000; save(); draw1();
    }
    function sc(u){ var v = api.scores()[u]; return v && v.r === g && v.j && v.j.r === M.r ? v.j : null; }
    function actOf(u){ var p = api.players()[u], a = p && p.act; return a && a.g === g && a.r === M.r ? a : null; }
    function log(s, k){   // 這一方的動作紀錄：k = "s" 商店、"p" 出牌
      if(team){ var t = TT[s]; return t && t.r === M.r && t.k === k ? t.mv : []; }
      var j = sc(s), a = j && j[k === "s" ? "sh" : "mv"]; return a ? (Array.isArray(a) ? a : Object.keys(a).map(function(x){ return a[x]; })) : [];
    }
    function shopS(s){ return shop(P, g, M.r, s, M.jk[s], M.co[s], log(s, "s")); }
    function state(s){ var mv = log(s, "p"), c = cache[s]; if(c && c.r === M.r && c.n === mv.length) return c.S; var S = replay(P, M.pr[s][1], M.jk[s], mv, M.tg); cache[s] = { r: M.r, n: mv.length, S: S }; return S; }
    function endPick(){
      ensure();
      Object.keys(M.pr).forEach(function(s){ if(!M.st[s]) return; var Q = shopS(s); if(Q.n) H.idl[s] = 0; M.jk[s] = Q.own.join(); M.co[s] = Q.co; });
      M.ph = "play"; M.at = now() + 600; M.end = C.sec ? M.at + C.sec * 1000 : 0; TT = {}; cache = {}; due = 0;
      save(); draw1();
    }
    function endPlay(){
      var res = {}, fin = {};
      Object.keys(M.pr).forEach(function(s){ if(M.st[s]) fin[s] = state(s); });
      Object.keys(fin).forEach(function(s){
        var S = fin[s], o = fin[M.pr[s][0]], x = M.st[s], prac = out(s) ? 1 : 0, ok = S.tot >= M.tg ? 1 : 0, op = o && o.tot >= M.tg ? 1 : 0;
        var d = o ? ok - op || (ok ? S.h - o.h : 0) || S.tot - o.tot : 0, w = d > 0 ? 1 : d < 0 ? -1 : 0, pay = [ok ? PAY : LOSE, ok ? S.h : 0, w > 0 ? BEAT : 0], e = res[s] = { s: S.tot, o: o ? o.tot : -1, w: w, ok: ok, op: op, l: S.h, x: prac, c: pay };
        M.co[s] = (M.co[s] || 0) + pay[0] + pay[1] + pay[2];
        if(!prac){ x[4] += S.tot; if(ok){ x[1]++; x[5] += 100 + 10 * S.h; } else if(C.lives > 0){ x[0] = Math.max(0, x[0] - 1); if(!x[0]) e.d = 1; } if(w > 0){ x[3]++; x[5] += 30; } }
        x[7] += S.ok; x[8] += S.bad;
        if(team && TT[s]) S.log.forEach(function(l, i){ var u = (TT[s].by || [])[i]; if(!u || l.k !== "p") return; var c = H.con[u] = H.con[u] || [0, 0, 0]; c[0] += l.r ? l.r.pts : 0; c[l.r ? 1 : 2]++; });
        if(!log(s, "p").length) H.idl[s] = (H.idl[s] || 0) + 1; else H.idl[s] = 0;
      });
      Object.keys(res).forEach(function(s){ if(res[s].d) M.st[s][6] = 1; });
      M.fin = over() ? 1 : 0; M.res = res; M.ph = "res"; M.at = now(); M.end = api.solo ? 0 : M.at + RES * 1000; due = 0; save(); draw1(); if(api.onScores) api.onScores();
    }
    function alive(){ return Object.keys(M.st).filter(function(s){ return !out(s) && (H.idl[s] || 0) < 2; }); }
    function over(){ return M.r >= C.rounds || (C.lives > 0 && alive().length <= (Object.keys(M.st).length > 1 ? 1 : 0)); }   // 這一關以後就結束了嗎
    function next(){
      if(over()){ if(!ended){ ended = true; api.endRound(); } return; }
      newRound(M.r + 1);
    }
    function pushLive(force){
      if(M.ph !== "play") return; var t = now();
      Object.keys(M.pr).forEach(function(s){
        if(!M.st[s]) return;
        var S = state(s), o = L[s], l = S.log.filter(function(x){ return x.k === "p"; }).pop(); if(o && o[0] === S.tot && o[1] === S.h) return;
        L[s] = lDirty[s] = [S.tot, S.h, M.r, g, l ? (l.r ? l.r.type : "x") : "", l && l.r ? l.r.pts : 0, l && P.ver === "poker" ? l.cs.map(function(c){ return SUITS[c.s][0] + rankTx(c.n); }).join(" ") : ""];
      });
      if(Object.keys(lDirty).length && (force || t - lLast > 1200)){ lLast = t; fb.update(base + "/l", lDirty).catch(function(){}); lDirty = {}; }
    }
    // 小組對戰：收組員的動作（買小丑、出牌、換牌），照順序只收第一個有效的
    function teamActs(){
      if(!team || M.ph === "res" || now() < M.at || (M.end && now() > M.end + 1500)) return; var buy = M.ph === "pick", kd = buy ? "s" : "p";
      sides().forEach(function(s){
        if(!M.pr[s]) return;
        var t = TT[s] = TT[s] && TT[s].r === M.r && TT[s].k === kd ? TT[s] : { g: g, r: M.r, k: kd, mv: [], by: [], at: M.at }, n = t.mv.length, od = M.od[s] || [];
        var who = od.length ? od[(M.r + (buy ? 0 : n)) % od.length] : "", late = now() - t.at > (TURN - 1) * 1000;
        members(s).forEach(function(u){
          if(t.mv.length !== n) return; var a = actOf(u); if(!a || a.k !== "mv" || a.f !== kd || a.n !== n || (u !== who && !late)) return;
          if(buy ? !shopApply(shopS(s), a.v) : !apply(replay(P, M.pr[s][1], M.jk[s], t.mv, M.tg), a.v)) return;
          t.mv.push(a.v); t.by.push(u); t.at = now(); fb.set(base + "/t/" + s, t).catch(function(){});
        });
      });
    }
    // 老師的畫面停過：還在買、還在出牌的人不要馬上被算逾時，至少再給 15 秒（同一關只給一次）
    function wake(){ var k = M.r + M.ph; if(M.ph !== "res" && M.end && M.end < now() + 15000 && M.wk !== k){ M.wk = k; M.end = now() + 15000; due = 0; save(); } }
    function tick(gap){
      if(stopped || !M || ended) return; if(gap && !api.solo) wake(); var t = now();
      if(M.ph === "pick" || M.ph === "play"){
        var act = Object.keys(M.pr).filter(function(s){ return M.st[s] && (H.idl[s] || 0) < 1; });
        teamActs(); if(M.ph === "play") pushLive();
        var all = t > M.at && act.length && act.every(function(s){ return M.ph === "pick" ? shopS(s).done : done(state(s)); });
        if(all && !due) due = t + (M.ph === "pick" ? (api.solo ? 0 : 1000) : 4200); if(!all) due = 0;
        if(M.ph === "pick" && ((M.end && t > M.end + 1200) || (due && t > due))) endPick();
        else if(M.ph === "play" && ((M.end && t > M.end + 1700) || (due && t > due))) endPlay();
      } else if(M.end && t > M.end) next();
      draw1();
    }
    // ---------- 投影畫面 ----------
    function side(s, op){
      var x = M.st[s], r = M.ph === "res" && M.res[s], S = M.ph === "play" ? state(s) : null, Q = M.ph === "pick" ? shopS(s) : null, n = Q ? Q.own : (M.jk[s] || "").split(",").filter(Boolean), v = r ? r.s : S ? S.tot : 0, ok = v >= M.tg;
      return '<div class="sd' + (Q ? "" : ok ? " win" : r ? " lose" : "") + '"><span class="nm' + (String(M.nm[s]).replace(/[\u2e80-\uffef]/g, "xx").length > 10 ? " ln" : "") + '">' + (r && r.w > 0 ? ic("trophy") : "") + esc(M.nm[s]) + (out(s) ? r && !r.x ? ' <em>命用完了 Out</em>' : ' <em>練習 Practice</em>' : '') + '</span>' + hearts(x[0], C.lives) + ' ' + coin(Q ? Q.co : M.co[s] || 0) +
        '<span class="sr">' + (Q ? (Q.done ? "✓" : "…") : v) + '</span>' + (Q ? '' : '<span class="jk-bar"><i style="width:' + Math.min(100, v / M.tg * 100) + '%"></i></span>') + '<span class="jk-ms">' + n.map(function(id){ return '<i title="' + JK[id].n + "：" + JK[id].d + '" style="--c:' + JK[id].c + '">' + (art(id) || JK[id].p) + '</i>'; }).join("") + '</span>' + (S ? '<small>' + (ok ? '過關！ Goal reached!' : ic("cards") + '剩 ' + S.h + ' 次出牌') + '</small>' : r ? '<small>' + (r.ok ? "過關" : "沒過關") + '　金幣 +' + (r.c[0] + r.c[1] + r.c[2]) + '</small>' : '') + '</div>';
    }
    function draw1(){
      if(stopped || !M) return;
      var t = now(), done = {}, cdE = M.end ? Math.max(0, Math.ceil((M.end - t) / 1000)) : "∞";
      var ph = { pick: ["商店", "Shop"], play: ["出牌", "Play"], res: ["這一關的結果", "Results"] }[M.ph];
      var rows = Object.keys(M.pr).filter(function(s){ return M.st[s] && M.nm[s]; }).map(function(s){ if(done[s]) return ""; var op = M.pr[s][0]; done[s] = 1; if(op !== "none") done[op] = 1; return '<div class="jk-m">' + side(s, op) + (op !== "none" && M.st[op] ? '<b class="vs">VS</b>' + side(op, s) : '') + '</div>'; }).join("");
      var html = '<div class="jk-hh"><b>第 ' + M.r + ' / ' + C.rounds + ' 關</b><span class="tgt">目標 Goal <b>' + M.tg + '</b></span><span class="ph">' + ph[0] + ' <small>' + ph[1] + '</small></span>' + ic("glass") + '<span class="cd' + (cdE <= 10 && M.ph === "play" ? " hot" : "") + '">' + cdE + '</span><button type="button" class="mg-btn sm" data-h="more">＋15 秒</button><button type="button" class="mg-btn sm" data-h="skip">' + (M.ph === "pick" ? "直接開始出牌" : M.ph === "play" ? "結束這一關" : M.fin ? "看最後排行" : "下一關") + '</button></div>' +
        (rows ? '<div class="jk-mg">' + rows + '</div>' : '<div class="jk-vsimg"><img src="joker/vs.jpg" alt=""></div><p class="note" style="text-align:center;">等學生加入…</p>') + '<details class="jk-dt"' + (box.querySelector(".jk-dt[open]") ? " open" : "") + '><summary>牌型和分數 Hands</summary>' + typesHtml(P.ver) + '</details>';
      if(html !== lastHtml || fitK !== fitSize()){ lastHtml = html; box.innerHTML = '<div class="jk-host">' + html + '</div>'; fit(); }
    }
    // 對戰和排行自動分欄、放大縮小，剛好放進一個畫面（人太多、字會太小的時候，排行才放到下面）；手機和很小的視窗照原本的排法
    var fitK = "", fitV = {};
    function fitSize(){ var w = document.documentElement.clientWidth || window.innerWidth, h = window.innerHeight; return w < 760 || h < 480 ? "s" + w : w + "x" + h; }
    function fit(){
      var w = box.closest(".mg-wrap"), g = box.querySelector(".jk-mg"), bi = w && w.querySelector("#lv-bi"), bg = w && w.querySelector("#lv-bg"), s, n, k, c, a, best, h, z; fitK = fitSize(); if(!w) return;
      s = fitK.split("x").map(Number); n = g ? g.children.length : 0;
      if(!n || fitK.charAt(0) === "s"){ w.style.cssText = ""; cols(bi); cols(bg); return; }
      function cols(e, per){ if(e) e.style.gridTemplateColumns = per ? "repeat(" + Math.max(1, Math.min(e.children.length, Math.floor(e.clientWidth / per))) + ",minmax(0,1fr))" : ""; }
      function put(c, z){ var wd = Math.max(1060, c * 344 + 24); w.style.maxWidth = "none"; w.style.width = wd + "px"; w.style.zoom = z; g.style.gridTemplateColumns = "repeat(" + c + ",minmax(0,1fr))"; cols(bi, 250); cols(bg, 420); return wd; }
      k = fitK + "|" + n + "|" + (bi ? bi.children.length : 0) + "|" + (bg ? bg.children.length : 0);
      if(!fitV[k]){
        for(c = 1; c <= Math.min(n, 6); c++){
          z = s[0] / (put(c, 1) + 4); h = g.getBoundingClientRect().bottom - w.getBoundingClientRect().top + 66; h = Math.min(1.9, z, s[1] / h); z = Math.min(1.9, z, s[1] / (w.offsetHeight + 8));
          if(!a || h > a.z + .02) a = { c: c, z: h }; if(!best || z > best.z + .02) best = { c: c, z: z };
        }
        if(best.z < .7 * a.z && best.z < .95) best = a;
        fitV[k] = { c: best.c, z: Math.max(.6, Math.floor(best.z * 1000) / 1000) };
      }
      put(fitV[k].c, fitV[k].z);
    }
    box.onclick = function(e){
      var b = e.target.closest("[data-h]"); if(!b || !M) return;
      if(b.dataset.h === "more"){ if(!M.end){ MG.toast("這一步沒有限時"); return; } M.end = Math.max(M.end, now()) + 15000; due = 0; save(); draw1(); return; }
      if(M.ph === "pick") endPick(); else if(M.ph === "play") endPlay(); else next();
    };
    fb.get(base).then(function(sv){
      if(stopped) return;
      if(sv && sv.m && sv.m.g === g){
        M = sv.m; ["pr", "st", "jk", "co", "nm", "tm", "od"].forEach(function(k){ M[k] = M[k] || {}; }); try{ H = Object.assign(H, JSON.parse(sv.h || "{}")); }catch(e){}
        Object.keys(sv.t || {}).forEach(function(k){ var t = sv.t[k]; if(t && t.g === g && t.r === M.r) TT[k] = { g: g, r: M.r, k: t.k, mv: t.mv || [], by: t.by || [], at: t.at || M.at }; }); wake();
      } else { M = { g: g, r: 0, R: C.rounds, ph: "pick", at: 0, end: 0, pr: {}, st: {}, jk: {}, co: {}, tg: 0, res: null, nm: {}, tm: {}, od: {} }; newRound(1); }
      tmr = MG.beat(tick, 250); draw1();
    });
    // 排行榜：一對一看輸贏分；小組看小組的輸贏分，個人看自己出的牌得了幾分
    function boards(compute, players, scoring){
      var fake = {}; if(!M) return compute(players, {}, st0, scoring);
      present().forEach(function(u){
        var v; if(team){ var c = H.con[u] || [0, 0, 0]; v = { s: c[0], c: c[1], w: c[2] }; } else { var x = M.st[u]; if(!x) return; v = { s: x[5], c: x[7], w: x[8], tot: x[4], j: rec(x) }; }
        v.n = v.c + v.w; v.r = g; fake[u] = v;
      });
      var B = compute(players, fake, team ? Object.assign({}, st0, { pg: M.tm }) : st0, scoring);
      B.ind.forEach(function(x){ var f = fake[x.uid] || {}; x.tot = f.tot || 0; if(f.j) x.j = f.j; });
      if(!team) B.ind.sort(function(a, b){ return b.s - a.s || b.tot - a.tot; });
      if(team){
        B.grp = Object.keys(M.st).map(function(s){ var x = M.st[s]; return { id: s, name: M.nm[s] || "", s: x[5], c: x[7] + x[8] ? x[7] / (x[7] + x[8]) : 0, art: 0, valid: members(s).length, size: members(s).length, tot: x[4], j: rec(x) }; }).sort(function(a, b){ return b.s - a.s || b.tot - a.tot; });
      }
      return B;
    }
    function rec(x){ return "過 " + x[1] + " 關・贏對手 " + x[3] + " 次・總分 " + x[4]; }
    return {
      update: function(){
        if(!M || stopped) return; var ch = ensure();
        if(M.ph === "pick") sides().forEach(function(s){ if(!M.pr[s]){ M.pr[s] = ["none", (Number(cfg.seed) || 1) % 1000003 + hashS(s) + M.r * 1009]; ch = true; } });   // 逛商店時才到的人：這一關先自己玩
        if(ch) save(); teamActs(); draw1();
      },
      boards: boards, next: function(){ if(M && M.ph === "res" && !stopped) next(); }, row: function(s){ return M && M.st[s]; }, stop: function(){ if(!stopped) off(); stopped = true; if(tmr) tmr(); box.onclick = null; }
    };
  }

  // =====================================================================
  // 學生
  // =====================================================================
  function student(root, api){
    var fb = api.fb || MG.fb, C = conf(api.cfg.joker), P = prep(api.cfg), g = api.round, base = api.base + "/joker", uid = api.uid, team = C.vs === "team", now = fb.now;
    var M = null, T = null, L = null, J = (api.init && api.init.j) || { r: 0 }, sel = [], unsub = [], subT = "", subL = "", stopped = false, tmr = null, lastKey = "", seenN = -1, lock = 0, sort = "n", hist = null, sgKey = "", dealt = null, anim = [], off = MG.Stage.on("joker");
    ["mv", "sh"].forEach(function(a){ if(J[a] && !Array.isArray(J[a])) J[a] = Object.keys(J[a]).map(function(k){ return J[a][k]; }); });
    root.innerHTML = '<div class="jk-stu"><div class="jk-in"><div class="mg-loading">準備中… Getting ready…</div></div></div>';
    var el = root.querySelector(".jk-in"), F = MG.Feel && MG.Feel.fitter ? MG.Feel.fitter(el.parentNode, { el: el, t: { nm: [] } }, "joker") : null, rz = null; window.scrollTo(0, 0);
    function put(kind, h){ el.innerHTML = '<div class="jk-p p-' + kind + '">' + h + '</div>'; MG.brk(el, ".gd-l p, .jk-j .ds"); refit(); }
    var eh = 0; function refit(){ if(stopped) return; fit(); if(F){ F.run(fit); if(F.run(fit)) fit(); } eh = el.offsetHeight; }   // 先照原本大小排，放不下再整個縮小一點
    var FS = document.fonts && document.fonts.addEventListener ? document.fonts : null; function onFont(){ KF = {}; refit(); }   // 字型晚一點才到：重新量一次
    function grew(){ if(!stopped && el.offsetHeight !== eh) refit(); }   // 後來才加上去的字（隊友的建議、對手剛出的牌）讓畫面變高了：重新量一次，按鈕才不會被擠出去
    function onSize(){ clearTimeout(rz); rz = setTimeout(refit, 120); }
    window.addEventListener("resize", onSize); window.addEventListener("orientationchange", onSize); if(FS) FS.addEventListener("loadingdone", onFont); if(document.fonts && document.fonts.ready) document.fonts.ready.then(onFont);
    function me(){ return M ? (team ? (M.tm || {})[uid] : uid) : ""; }
    function save(){ var x = (M.st || {})[uid] || []; api.writeScore({ s: x[5] || 0, c: x[7] || 0, w: x[8] || 0, rt: 0, n: (x[7] || 0) + (x[8] || 0), j: J }); }
    function act(o){ fb.update(api.base + "/players/" + uid, { act: Object.assign({ g: g, r: M.r, at: now() }, o) }).catch(function(){ lock = 0; }); }
    function log(k){ if(team) return T && T.r === M.r && T.g === g && T.k === k ? T.mv || [] : []; return J.r === M.r ? J[k === "s" ? "sh" : "mv"] || [] : []; }
    function myS(){ var s = me(); return replay(P, M.pr[s][1], M.jk[s], log("p"), M.tg); }
    function myQ(){ var s = me(); return shop(P, g, M.r, s, M.jk[s], M.co[s], log("s")); }
    function foe(){ var o = M.pr[me()][0]; return o !== "none" && M.st[o] ? o : ""; }
    function listen(){
      var s = me(); if(!s) return;
      if(team && subT !== s){ subT = s; unsub.push(fb.on(base + "/t/" + s, function(v){ if(stopped) return; T = v; lock = 0; if(M) render(); })); }
      if(!M.pr[s]) return; var k = foe();
      if(subL !== k){ subL = k; L = null; if(listen.off) try{ listen.off(); }catch(e){} listen.off = null; if(k) listen.off = fb.on(base + "/l/" + k, function(v){ if(stopped || subL !== k) return; L = v; opp(); }); }
    }
    function opp(){
      var e = el.querySelector("#jk-op"), v = L && L[2] === M.r && L[3] === g ? L : null, x; if(!e) return; e.textContent = v ? v[0] : 0;
      x = el.querySelector("#jk-oh"); if(x) x.textContent = v ? (v[0] >= M.tg ? "過關了！ Goal reached!" : "剩 " + v[1] + " 次出牌 " + v[1] + " left") : "";
      x = el.querySelector("#jk-ol"); if(x) x.innerHTML = v && v[4] ? "剛出 Played：" + (v[4] === "x" ? "0" : "<b>" + TYPES[v[4]][0] + "</b> " + (v[6] ? "<s>" + esc(v[6]) + "</s> " : "") + "+" + v[5]) : "";
    }
    function top(co){
      return '<div class="jk-top">' + (api.onQuit ? '<button type="button" class="mg-btn sm" data-a="quit">離開 Quit</button>' : '') + '<button type="button" class="mg-btn sm" data-a="rules">規則 Rules</button><span class="rn">第 <b>' + M.r + '/' + M.R + '</b> 關<small>Round</small></span><span class="tm"><span id="jk-coin">' + coin(co) + '</span><span id="jk-tm">' + ic("glass") + '<span class="cd" id="jk-cd"></span></span></span></div>';
    }
    function head(tot){
      var s = me(), x = M.st[s] || [], o = foe(), r = M.ph === "res" && (M.res || {})[s];
      return '<div class="jk-gl"><div class="g1"><span>' + (api.onQuit ? '' : '<em>' + esc(M.nm[s] || "") + '</em>') + hearts(x[0], C.lives) + '</span><span class="tg">目標 Goal <b>' + M.tg + '</b></span></div><div class="g2"><b id="jk-my">' + tot + '</b><div class="jk-bar"><i id="jk-br" style="width:' + pct(tot) + '%"></i></div></div><div class="nd" id="jk-nd"></div></div>' +
        (o ? '<div class="jk-foe"><span class="nm">VS ' + esc((M.nm || {})[o] || "?") + '</span><b id="jk-op">0</b><small id="jk-oh"></small><span id="jk-ol"></span></div>' : '') + (x[6] && !(r && !r.x) ? '<div class="jk-pr"><img src="joker/bye.jpg" alt=""><span>你的命用完了，這一關是練習，不算名次。<small>You have no lives left. This round is for practice.</small></span></div>' : '');
    }
    function pct(v){ return Math.min(100, v / M.tg * 100); }
    function need(S, tot){ var d = M.tg - tot; return d <= 0 ? '<b>過關了！ Goal reached!</b>' : S.h < 1 ? '差 ' + d + ' 分 ' + d + ' points short' : '還差 <b>' + d + '</b> 分，剩 ' + S.h + ' 次出牌，每次大約要 <b>' + Math.ceil(d / S.h) + '</b> 分<span class="en">Need ' + d + ' more: about ' + Math.ceil(d / S.h) + ' per hand</span>'; }
    function empty(n){ return n < SLOTS ? new Array(SLOTS - n + 1).join('<i class="jk-sl"></i>') : ""; }   // 還沒買小丑的空位
    function rules(){
      MG.dialog('<h3>規則 Rules</h3><div class="jk-how">' + (P.ver === "poker" ? '選 1～5 張牌湊牌型。' : '每個生詞都有幾張牌：<b>詞語、讀音、翻譯、圖片</b>。<br>把<b>同一個生詞</b>的牌選在一起出牌，選錯就是 0 分！') + '<br><b>' + ic("chip") + '籌碼 × ' + ic("star") + '倍率 ＝ 分數</b><br>分數加起來到目標就過關。<br>過關拿 ' + coin(PAY) + '，沒用完的出牌次數，每次再拿 ' + coin(1) + '。<small>' + (P.ver === "poker" ? 'Choose 1–5 cards to make a poker hand.' : 'Play cards of the same word together. A wrong match scores 0!') + ' Chips × Mult = points. Reach the goal to earn coins. Each hand left over = 1 more coin.</small></div>' + typesHtml(P.ver) + '<div class="mg-row end"><button class="mg-btn" data-close>關閉 Close</button></div>');
    }
    function quit(){ var d = MG.dialog('<h3>要離開這一局嗎？ <small>Quit this game?</small></h3><div class="mg-row end"><button type="button" class="mg-btn" data-close>繼續玩 Keep playing</button><button type="button" class="mg-btn primary" data-ok>離開 Quit</button></div>'); d.querySelector("[data-ok]").onclick = function(){ d.close(); if(!stopped) api.onQuit(); }; }
    function owned(){ return (M.jk[me()] || "").split(",").filter(function(x){ return JK[x]; }); }
    function mates(){ var ps = api.players(), s = me(); return (M.od[s] || []).filter(function(u){ return ps[u] && !ps[u].kicked; }).map(function(u){ return { uid: u, name: ps[u].name, act: ps[u].act && ps[u].act.g === g && ps[u].act.r === M.r ? ps[u].act : null }; }); }
    function turn(n){ var od = M.od[me()] || []; return od.length ? od[(M.r + n) % od.length] : uid; }
    function anyone(){ var at = T && T.r === M.r && T.g === g && T.k === (M.ph === "pick" ? "s" : "p") ? T.at : M.at; return now() - at > TURN * 1000; }
    function myTurn(){ return !team || turn(M.ph === "pick" ? 0 : log("p").length) === uid || anyone(); }

    function render(){
      if(stopped || !M) return;
      var s = me();
      stopAnim();
      if(!s || !M.pr || !M.pr[s] || !M.st[s]){ put("wait", '<div class="jk-wait"><div class="ar">' + scene("wait") + '</div><h2>下一回合就換你加入！<span class="en">You will join in the next round!</span></h2></div>'); lastKey = ""; return; }
      listen();
      if(M.ph === "pick") rPick(s); else if(M.ph === "play") rPlay(s); else rRes(s);
      opp(); clock();
    }
    // ---------- 商店 ----------
    function rPick(s){
      var Q = myQ(), h1 = HANDS, ow = Q.own, ms = team ? mates() : [], n = Q.n, can = !Q.done; Q.own.forEach(function(id){ h1 += JK[id].hands || 0; });
      if(seenN >= 0 && n > seenN) MG.beep({ b: "buy", s: "coin", r: "shuffle", x: "go" }[Q.last]); seenN = n; sel = []; hist = null; dealt = null;
      put("shop", top(Q.co) + '<div class="jk-gl sh"><div class="g1"><span>' + (api.onQuit ? '' : '<em>' + esc(M.nm[s] || "") + '</em>') + hearts((M.st[s] || [])[0], C.lives) + '</span><span class="tg">這一關的目標 Goal <b>' + M.tg + '</b></span></div><div class="nd">可以出牌 ' + h1 + ' 次，每次大約要 <b>' + Math.ceil(M.tg / h1) + '</b> 分<span class="en">' + h1 + ' hands: about ' + Math.ceil(M.tg / h1) + ' points each</span></div></div>' + MG.Guide.strip("joker", { ver: P.ver }) +
        '<div class="jk-tt"><h2 class="jk-h">小丑商店<span class="en">Joker shop</span></h2>' + (team ? '<div class="jk-tn" id="jk-tn"></div>' : '<p class="jk-n">小丑買了就一直幫你加分<small>Jokers help you for the whole game</small></p>') + '</div>' +
        '<div class="jk-of">' + Q.items.map(function(id, i){
          if(!id) return '<div class="gone">' + jkCard("smile", "disabled") + '<span class="pr">買 Buy</span><div class="jk-sold"><b>買到了！</b><small>Bought</small></div></div>'; var p = JK[id].$, no = !can || Q.co < p || ow.length >= SLOTS;
          return '<div class="' + (no ? "no" : "") + '" data-it="' + i + '">' + jkCard(id, 'data-buy="' + i + '"', "") + '<span class="pr" data-buy="' + i + '">' + coin(p) + (Q.co < p ? '<s>不夠<small>Not enough</small></s>' : '買 Buy') + '</span></div>'; }).join("") + '</div>' +
        '<div class="jk-ow sh' + (ow.length ? '' : ' no') + '"><span class="note">你的小丑 <small>Your jokers</small> <b>' + ow.length + '/' + SLOTS + '</b></span>' + ow.map(function(id, i){ return '<span class="jk-o">' + jkMini([id]) + '<button type="button" class="sl" data-sell="' + i + '"' + (can ? "" : " disabled") + '>賣 ' + coin(sellOf(id)) + '</button></span>'; }).join("") + empty(ow.length) + '</div>' +
        '<div class="jk-row2"><button type="button" class="mg-btn" data-sh="r"' + (!can || Q.co < REROLL ? " disabled" : "") + '>換一批 New ' + coin(REROLL) + '</button><button type="button" class="mg-btn big primary" data-sh="x"' + (can ? "" : " disabled") + '>' + (can ? "開始出牌 Start" : "等其他人… Waiting…") + '</button></div>');
      paintShop();
    }
    function paintShop(){   // 小組：輪到誰買、隊友想買哪一張
      if(!team || M.ph !== "pick") return; var w = turn(0), n = log("s").length, ms = mates(), wn = (ms.filter(function(x){ return x.uid === w; })[0] || {}).name || "", tn = el.querySelector("#jk-tn"), ok = myTurn() && now() > lock;
      if(tn) say(tn, w === uid ? '<b>這一關你來買！ You are the buyer!</b>' : anyone() ? '<b>大家都可以買 Anyone can buy now</b>' : '輪到 <b class="who">' + esc(wn) + '</b> 買<small>點小丑給建議 Tap to suggest</small>', w === uid);
      el.querySelectorAll("[data-it]").forEach(function(x){
        var by = ms.filter(function(m){ return m.act && m.act.k === "sg" && m.act.f === "s" && m.act.n === n && String(m.act.v) === x.dataset.it; }), o = x.querySelector(".vt"); if(!o){ o = document.createElement("div"); o.className = "vt"; x.appendChild(o); }
        var h = by.map(function(m){ return '<span>' + esc(m.name) + '</span>'; }).join(""); if(o.innerHTML !== h) o.innerHTML = h;
      });
      el.querySelectorAll("[data-sh],[data-sell]").forEach(function(x){ x.style.opacity = ok ? "" : ".5"; }); grew();
    }
    function say(tn, h, me){ if(tn.__h === h) return; var y = tn.offsetHeight; tn.__h = h; tn.innerHTML = h; tn.classList.toggle("me", me); if(tn.offsetHeight !== y) refit(); }
    function buy(m){
      var Q = myQ(); if(M.ph !== "pick" || now() < M.at || (M.end && now() > M.end)) return;
      if(team && !myTurn()){ if(m.charAt(0) === "b") act({ k: "sg", f: "s", n: Q.n, v: m.slice(1) }); else MG.toast("這一關不是你買 It's not your turn to buy"); return; }
      if(m.charAt(0) === "b" && Q.own.length >= SLOTS){ MG.toast("最多 " + SLOTS + " 張小丑，先賣掉一張 Sell one first"); return; }
      if(m.charAt(0) === "b" && Q.items[m.slice(1)] && Q.co < JK[Q.items[m.slice(1)]].$){ MG.beep("bad"); MG.toast("金幣不夠 Not enough coins"); return; }
      if(!shopApply(Q, m)) return;
      if(team){ if(now() < lock) return; lock = now() + 3000; act({ k: "mv", f: "s", n: Q.n - 1, v: m }); return; }
      J = { r: M.r, sh: log("s").concat(m) }; save(); render();
    }
    // 牌面的字：先用大字，放不下（單字太寬或太多行）就縮小
    // 量過的（同樣的字、同樣大小的牌）記起來，下次直接用，不然每按一下就要全部再試一遍，舊手機會頓
    var KF = {};
    function fit(){
      var rest = []; MG.$$(".jf", el).map(function(x){ var b = x.parentNode; return { x: x, b: b, w: b.clientWidth, h: b.clientHeight }; }).forEach(function(r){ if(!r.w) return; r.k = r.w + "x" + r.h + "|" + r.b.parentNode.className + "|" + r.x.className + "|" + r.x.innerHTML; if(KF[r.k]) r.x.style.fontSize = KF[r.k]; else { r.z = Math.min(r.w * 0.46, 52); rest.push(r); } });
      if(!rest.length) return; MG.shrink(rest, 7, 0.92, 0); rest.forEach(function(r){ KF[r.k] = r.x.style.fontSize; });
    }
    function names(cs){ var seen = {}; return cs.filter(function(c){ if(seen[c.g]) return false; seen[c.g] = 1; return true; }).map(function(c){ var t = MG.trOf(c.w, P.lang); return '<span><b>' + esc(c.w.w) + '</b> ' + esc(c.w.p || "") + (t ? ' ' + esc(t) : '') + '</span>'; }).join(""); }
    function tableHtml(S){
      var l = S.log[S.log.length - 1], by = team && T && T.by && l ? (api.players()[T.by[S.log.length - 1]] || {}).name : "";
      if(!l) return '<div class="em">' + (P.ver === "poker" ? '選牌，再按「出牌」<small>Choose cards, then tap Play</small>' : '找出同一個生詞的牌<small>Find cards of the same word</small>') + '</div>';
      var mini = '<div class="mc">' + l.cs.map(function(c){ return cardHtml(P, c, 'tabindex="-1"', l.k === "p" && !l.r ? "bad" : ""); }).join("") + '</div>', w = by ? '<small class="by">' + esc(by) + '：</small>' : '';
      if(l.k === "d") return '<div class="rs">' + w + '換了 ' + l.cs.length + ' 張 Swapped ' + l.cs.length + '</div>' + mini;
      if(!l.r) return '<div class="rs bad">' + w + '不是同一個生詞，0 分 Not a match. 0 points</div>' + mini + '<div class="an">' + names(l.cs) + '</div>';
      var t = TYPES[l.r.type]; return '<div class="rs ok" id="jk-ok">' + w + t[0] + ' ' + t[1] + '<span class="fm"><i>' + l.r.c + '</i>×<u>' + l.r.m + '</u>＝<b>' + l.r.pts + '</b></span></div>' + mini + (P.ver === "poker" ? '' : '<div class="an">' + names(l.cs) + '</div>');
    }
    function rPlay(s){
      var S = myS(), n = S.n, fresh = null, tot = S.tot; if(seenN >= 0 && n > seenN){ var l = S.log[S.log.length - 1]; if(l.k === "d") MG.beep("shuffle"); else if(!l.r) MG.beep("bad"); else { fresh = l; tot -= l.r.pts; } sel = []; sgKey = ""; }
      var had = dealt && dealt.k === M.r ? dealt.h : {}; dealt = { k: M.r, h: {} }; S.hand.forEach(function(i){ dealt.h[i] = 1; });   // 剛抽到的牌：從牌背翻過來
      seenN = n; hist = S; sel = sel.filter(function(i){ return S.hand.indexOf(i) >= 0; });
      var hand = S.hand.slice(); if(P.ver === "poker") hand.sort(function(a, b){ a = S.deck[a]; b = S.deck[b]; return sort === "n" ? b.n - a.n || a.s - b.s : a.s - b.s || b.n - a.n; });
      var over = done(S), won = S.tot >= M.tg, ow = owned();
      var html = top((M.co || {})[s] || 0) + '<div class="jk-w"><div class="jk-l">' + head(tot) + '<div class="jk-row"><div class="jk-ow">' + jkMini(ow) + empty(ow.length) + '</div><button type="button" class="mg-btn sm" data-a="types">牌型 Hands</button></div>' +
        '<div class="jk-tb">' + tableHtml(S) + '</div></div><div class="jk-r">' + (team ? '<div class="jk-tn" id="jk-tn"></div>' : '') +
        (over ? '<div class="jk-over"><div class="ar">' + scene(won ? "win" : "think") + '</div><b>' + (won ? "過關了！ Goal reached!" : "出完了！ All hands played!") + '</b>' + (api.next ? '' : '<span>等其他人… Waiting for the others…</span>') + '</div>' : '<div class="jk-hd n' + hand.length + '">' + hand.map(function(i){ return cardHtml(P, S.deck[i], 'data-c="' + i + '"', (sel.indexOf(i) >= 0 ? "on" : "") + (had[i] ? "" : " deal")); }).join("") + '</div>' +
        '<div class="jk-bt' + (P.ver === "poker" ? " b3" : "") + '"><div class="pv" id="jk-pv"></div><button type="button" class="mg-btn big" data-a="d">換牌 Swap <b>' + S.d + '</b></button>' + (P.ver === "poker" ? '<button type="button" class="mg-btn so" data-a="sort">' + (sort === "n" ? "照花色<small>By suit</small>" : "照數字<small>By number</small>") + '</button>' : '') + '<button type="button" class="mg-btn big primary" data-a="p">出牌 Play <b>' + S.h + '</b></button></div>') + '</div></div>';
      put("play", html); el.querySelector("#jk-nd").innerHTML = need(fresh ? { h: S.h } : S, S.tot); paint(); refit(); if(fresh) count(S, fresh, tot, won);
    }
    // ---------- 算分動畫：牌一張一張加籌碼、小丑一張一張加上去，最後總分往上跳 ----------
    function stopAnim(){ anim.forEach(clearTimeout); anim = []; }
    function count(S, l, from, won){
      var box = el.querySelector("#jk-ok"), my = el.querySelector("#jk-my"), br = el.querySelector("#jk-br"), nd = el.querySelector("#jk-nd"), ov = el.querySelector(".jk-over"); if(!box) return;
      var ci = box.querySelector(".fm i"), mu = box.querySelector(".fm u"), pt = box.querySelector(".fm b"), T0 = TYPES[l.r.type], cs = el.querySelectorAll(".jk-tb .mc .jk-c"), at = 260, gap = l.r.steps.length > 6 ? 150 : 190;
      function hit(e){ if(!e) return; e.classList.remove("hit"); void e.offsetWidth; e.classList.add("hit"); }
      function later(ms, f){ anim.push(setTimeout(function(){ if(!stopped) f(); }, ms)); }
      ci.textContent = T0[2]; mu.textContent = T0[3]; pt.textContent = "?"; nd.style.visibility = "hidden"; if(ov) ov.style.visibility = "hidden";
      l.r.steps.forEach(function(x, i){ later(at, function(){ ci.textContent = x.c; mu.textContent = x.m; if(x.j){ hit(el.querySelector('.jk-ow [data-jk="' + x.j + '"]')); hit(x.up ? mu : ci); MG.beep(x.up ? "mult" : "chip", i); } else { hit(cs[x.i]); hit(ci); MG.beep("chip", i); } }); at += gap; });
      later(at + 120, function(){ pt.textContent = l.r.pts; hit(pt); MG.beep(l.r.pts >= M.tg * 0.5 ? "big" : "slam"); });
      for(var k = 1; k <= 12; k++) (function(k){ later(at + 260 + k * 40, function(){ var v = Math.round(from + (S.tot - from) * k / 12); my.textContent = v; br.style.width = pct(v) + "%"; if(k % 3 === 0) MG.beep("tock", k); }); })(k);
      later(at + 860, function(){ nd.style.visibility = ""; if(ov) ov.style.visibility = ""; if(won){ MG.beep("win"); br.parentNode.classList.add("full"); } });
    }
    function est(r){ return TYPES[r.type][0] + ' <i>' + r.c + '</i>×<u>' + r.m + '</u>＝<b>' + r.pts + '</b>'; }
    function paint(){   // 只更新選取、按鈕、隊友的建議，不重畫牌
      var S = hist; if(!S || M.ph !== "play") return;
      var closed = M.end > 0 && now() > M.end, can = myTurn() && !closed && now() >= M.at && now() > lock, b;
      el.querySelectorAll("[data-c]").forEach(function(x){ x.classList.toggle("on", sel.indexOf(Number(x.dataset.c)) >= 0); x.disabled = closed; });
      if((b = el.querySelector('[data-a="p"]'))) b.disabled = !can || !sel.length;
      if((b = el.querySelector('[data-a="d"]'))) b.disabled = !can || !sel.length || S.d < 1;
      var pv = el.querySelector("#jk-pv");
      if(pv){ var h = ""; if(sel.length){ if(P.ver === "poker"){ var r = scoreHand(P.ver, sel.map(function(i){ return S.deck[i]; }), S); if(r) h = '<span>' + est(r) + '</span>'; } else h = '<small>如果是同一個生詞 If they match</small>' + ({ 1: ["single"], 2: ["pair"], 3: ["trips"], 4: ["four", "two"], 5: ["full"] }[sel.length]).map(function(t){ return '<span>' + est(scoreHand(P.ver, sel.map(function(i){ return S.deck[i]; }), S, t)) + '</span>'; }).join(""); } else h = '<small>最多選 5 張 Choose up to 5 cards</small>'; if(pv.innerHTML !== h) pv.innerHTML = h; }
      if(team){
        var n = S.n, tn = el.querySelector("#jk-tn"), w = turn(n), ms = mates(), wn = (ms.filter(function(x){ return x.uid === w; })[0] || {}).name || "", h2 = w === uid ? '<b>換你出牌！ Your turn!</b>' : anyone() ? '<b>大家都可以出牌 Anyone can play now</b>' : '輪到 <b class="who">' + esc(wn) + '</b><small>點牌給建議 Tap cards to suggest</small>';
        if(tn && S.h > 0) say(tn, h2, w === uid);
        el.querySelectorAll("[data-c]").forEach(function(x){
          var by = ms.filter(function(m){ return m.uid !== uid && m.act && m.act.k === "sg" && m.act.f !== "s" && m.act.n === n && String(m.act.v).split(".").indexOf(x.dataset.c) >= 0; }), o = x.querySelector(".sg"), tx = by.length > 2 ? by.length + " 人" : by.map(function(m){ return String(m.name).slice(0, 4); }).join("、");
          if(!tx){ if(o) o.remove(); return; } if(!o){ o = document.createElement("span"); o.className = "sg"; x.appendChild(o); } if(o.textContent !== tx) o.textContent = tx;
        });
      }
    }
    function rRes(s){
      var r = (M.res || {})[s], x = M.st[s] || []; hist = null; seenN = -1; sel = []; if(!r){ put("res", top((M.co || {})[s] || 0)); return; }
      var c = r.c || [], sum = (c[0] || 0) + (c[1] || 0) + (c[2] || 0), key = "res" + M.r, fresh = lastKey !== key, co = (M.co || {})[s] || 0, last = !!M.fin || M.r >= M.R || (api.next && C.lives > 0 && x[0] < 1), o = foe(); lastKey = key;
      var rows = [[r.ok ? "過關 Goal reached" : "再加油 Keep trying", c[0]], ["剩 " + r.l + " 次出牌 " + r.l + (r.l === 1 ? " hand left" : " hands left"), c[1]], ["贏了對手 Beat your opponent", c[2]]].filter(function(y){ return y[1]; });
      put("res", top(co) + head(r.s) + '<div class="jk-rs ' + (r.ok ? "win" : "lose") + '"><div class="jk-ra"><div class="ar">' + scene(r.ok ? "win" : "lose") + '</div><h2>' + (r.ok ? '過關了！ Goal reached!' : r.s >= M.tg * 0.8 ? '差一點！ So close!' : '沒過關 Not this time') + '</h2><div class="nb"><b>' + r.s + '</b><i>／</i><b class="gg">' + M.tg + '</b></div>' +
        (r.x ? '<p>練習，不算名次 Practice round</p>' : !r.ok && C.lives ? '<p>' + (r.d ? '命用完了 You have no lives left　' : '少一條命 You lose a life　') + hearts(x[0], C.lives) + (r.d && !last ? '<small>後面的關還可以玩，當作練習，不算名次。<br>You can still play the next rounds for practice.</small>' : '') + '</p>' : '') + (o && r.o >= 0 ? '<p>' + (r.w > 0 ? "贏了 " : r.w < 0 ? "輸給 " : "平手 ") + esc(M.nm[o] || "") + '（' + r.o + '） ' + (r.w > 0 ? "You beat them!" : r.w < 0 ? "They did better" : "It's a tie") + (r.ok && r.op && r.w && M.res[o] && M.res[o].l !== r.l ? '<small>兩邊都過關，剩的出牌次數多的人贏：你 ' + r.l + ' 次，對手 ' + M.res[o].l + ' 次<br>Both reached the goal. More hands left wins: ' + r.l + ' vs ' + M.res[o].l + '</small>' : '') + '</p>' : '') +
        '</div><div class="jk-rb"><div class="jk-pay">' + rows.map(function(y, i){ return '<div data-pay="' + i + '"><span>' + y[0] + '</span>' + coin("+" + y[1]) + '</div>'; }).join("") + '<div class="sum"><span>你的金幣 Your coins</span><b id="jk-sum">' + coin(co) + '</b></div></div>' +
        (api.next ? '<p><button type="button" class="mg-btn big primary" data-a="next">' + (last ? '看結果 See results' : '去商店 Go to the shop') + '</button></p>' : '<p class="note">' + (last ? '最後排行馬上出來 Final ranking is coming…' : '準備下一關… Next round is coming…') + '</p>') + '</div></div>');
      L = r.o >= 0 ? [r.o, 0, M.r, g] : null; var nd = el.querySelector("#jk-nd"); if(nd){ nd.parentNode.removeChild(nd); refit(); }
      if(!fresh) return; if(!r.ok) MG.beep("fail");
      // 金幣一枚一枚掉下來
      var a = el.querySelectorAll("[data-pay]"), at = r.ok ? 350 : 900, cur = co - sum, sb = el.querySelector("#jk-sum"), tc = el.querySelector("#jk-coin"); [].forEach.call(a, function(e){ e.style.visibility = "hidden"; }); sb.innerHTML = tc.innerHTML = coin(cur);
      rows.forEach(function(y, i){
        anim.push(setTimeout(function(){ if(!stopped && a[i]){ a[i].style.visibility = ""; a[i].classList.add("hit"); } }, at)); at += 140;
        for(var k = 0; k < y[1]; k++){ anim.push(setTimeout(function(){ if(stopped) return; cur++; sb.innerHTML = tc.innerHTML = coin(cur); MG.beep("coin", cur - co + sum); }, at)); at += 130; } at += 160;
      });
      anim.push(setTimeout(function(){ if(!stopped){ sb.classList.add("hit"); MG.beep("cash"); } }, at));
    }
    function clock(){
      if(!M) return; var e = el.querySelector("#jk-cd"); if(!e) return; var t = Math.max(0, Math.ceil((M.end - now()) / 1000));
      e.parentNode.style.display = M.end ? "" : "none"; e.textContent = t; e.classList.toggle("hot", M.ph === "play" && t <= 10);
      if(M.ph === "play" && hist) paint(); if(M.ph === "pick") paintShop(); grew();
    }
    function send(k){
      if(!sel.length || !hist || (M.end && now() > M.end)) return; var v = k + sel.slice().sort(function(a, b){ return a - b; }).join(".");
      if(team){ if(!myTurn()) return; lock = now() + 3000; act({ k: "mv", f: "p", n: hist.n, v: v }); paint(); return; }
      var S = myS(); if(!apply(S, v)) return;
      if(J.r !== M.r) J = { r: M.r }; J = { r: M.r, sh: J.sh || null, mv: log("p").concat(v) }; save(); render();
    }
    var sug = null;
    function suggest(){ clearTimeout(sug); sug = setTimeout(function(){ if(!hist || stopped || now() < lock) return; var v = sel.join("."), k = hist.n + "|" + v; if(k === sgKey) return; sgKey = k; act({ k: "sg", f: "p", n: hist.n, v: v }); }, 500); }
    root.onclick = function(e){
      var b; if(!M || stopped) return;
      if((b = e.target.closest("[data-c]"))){ var i = Number(b.dataset.c), at = sel.indexOf(i); if(b.disabled) return; if(at >= 0) sel.splice(at, 1); else if(sel.length >= 5){ MG.toast("最多選 5 張 Up to 5 cards"); return; } else sel.push(i); if(sel.length) MG.beep("pop"); paint(); if(team && turn(hist.n) !== uid) suggest(); return; }
      if((b = e.target.closest("[data-buy]"))){ buy("b" + b.dataset.buy); return; }
      if((b = e.target.closest("[data-sell]"))){ if(!b.disabled) buy("s" + b.dataset.sell); return; }
      if((b = e.target.closest("[data-sh]"))){ if(!b.disabled) buy(b.dataset.sh); return; }
      if((b = e.target.closest("[data-jk]"))){ var j = JK[b.dataset.jk]; MG.toast(j.n + "：" + j.d + "　" + j.e, 3500); return; }
      if((b = e.target.closest("[data-a]"))){ var a = b.dataset.a; if(a === "types"){ MG.dialog('<h3>牌型 Hands</h3><p class="note">' + ic("chip") + '籌碼 Chips × ' + ic("star") + '倍率 Mult＝分數 Points</p>' + typesHtml(P.ver) + '<div class="mg-row end"><button class="mg-btn" data-close>關閉 Close</button></div>'); return; } if(a === "rules"){ rules(); return; } if(a === "quit"){ quit(); return; } if(a === "next"){ api.next(); return; } if(a === "sort"){ sort = sort === "n" ? "s" : "n"; render(); return; } if(!b.disabled) send(a); }
    };
    unsub.push(fb.on(base + "/m", function(v){
      if(stopped || !v || v.g !== g) return;
      ["pr", "st", "jk", "co", "nm", "tm", "od"].forEach(function(k){ v[k] = v[k] || {}; });
      var k0 = M ? M.r + M.ph : "", k1 = v.r + v.ph; M = v; if(k0 !== k1){ sel = []; lock = 0; seenN = -1; if(k0 && M.ph === "play") MG.beep("go"); }
      render();
    }));
    tmr = setInterval(clock, 250);
    return {
      players: function(){ if(!M || stopped) return; if(M.ph === "pick" && team) paintShop(); else if(M.ph === "play" && team) paint(); },
      stop: function(){ if(!stopped){ off(); if(FS) FS.removeEventListener("loadingdone", onFont); window.removeEventListener("resize", onSize); window.removeEventListener("orientationchange", onSize); clearTimeout(rz); if(F) F.off(); } stopped = true; stopAnim(); clearInterval(tmr); clearTimeout(sug); if(listen.off) try{ listen.off(); }catch(e){} unsub.forEach(function(u){ try{ u(); }catch(e){} }); root.onclick = null; }, finish: function(){ this.stop(); }
    };
  }

  // =====================================================================
  // 一個人闖關：裁判和學生畫面都在同一台裝置上跑，資料只放在記憶體（不連資料庫）
  // =====================================================================
  function memFb(){
    var D = {}, subs = [];
    function clean(v){ if(v === undefined || v === null) return null; if(typeof v !== "object") return v; var o = Array.isArray(v) ? [] : {}, n = 0; Object.keys(v).forEach(function(k){ var c = clean(v[k]); if(c !== null){ o[k] = c; n++; } }); return n ? o : null; }
    function get(p){ var o = D; p.split("/").forEach(function(k){ o = o == null ? null : o[k]; }); return o == null ? null : JSON.parse(JSON.stringify(o)); }
    function put(p, v){
      var ks = p.split("/"), last = ks.pop(), o = D; v = clean(v); ks.forEach(function(k){ o = o[k] = o[k] && typeof o[k] === "object" ? o[k] : {}; }); if(v === null) delete o[last]; else o[last] = v;
      subs.forEach(function(s){ if((s.p + "/").indexOf(p + "/") === 0 || (p + "/").indexOf(s.p + "/") === 0) fire(s); });
    }
    function fire(s){ setTimeout(function(){ if(subs.indexOf(s) >= 0) s.f(get(s.p)); }, 0); }
    return {
      now: function(){ return Date.now(); }, get: function(p){ return Promise.resolve(get(p)); }, set: function(p, v){ put(p, v); return Promise.resolve(); },
      update: function(p, o){ Object.keys(o).forEach(function(k){ put(p + "/" + k, o[k]); }); return Promise.resolve(); },
      on: function(p, f){ var s = { p: p, f: f }; subs.push(s); fire(s); return function(){ subs = subs.filter(function(x){ return x !== s; }); }; }
    };
  }
  function create(root, o){
    var fb = memFb(), C = conf(o.joker), cfg = { joker: Object.assign({}, o.joker, { vs: "solo" }), words: o.words || [], lang: o.lang, phon: o.phon, seed: o.seed }, t0 = Date.now(), stopped = false, H = null, St = null;
    var st = { round: 1, startAt: t0, pg: {}, gn: {} }, players = { me: { name: "你 You", at: t0 } }, scores = {};
    function stop(){ if(stopped) return; stopped = true; if(H) H.stop(); if(St) St.stop(); if(cfg.joker.music) MG.music.stop(); }
    H = host(document.createElement("div"), { fb: fb, solo: true, cfg: function(){ return cfg; }, state: function(){ return st; }, players: function(){ return players; }, scores: function(){ return scores; }, base: "x", endRound: function(){
      var x = H.row("me") || []; stop(); MG.beep("end");
      o.onEnd({ s: x[4] || 0, c: x[7] || 0, w: x[8] || 0, n: (x[7] || 0) + (x[8] || 0), rt: 0, time: Date.now() - t0, done: true, rec: [x[1] || 0, C.rounds] });
    } });
    St = student(root, { fb: fb, cfg: cfg, round: 1, base: "x", uid: "me", players: function(){ return players; }, writeScore: function(v){ scores.me = Object.assign({}, v, { r: 1 }); }, next: function(){ H.next(); }, onQuit: function(){ if(o.onQuit) o.onQuit(); } });
    if(cfg.joker.music) MG.music.play(cfg.joker.music);
    return { stop: stop, finish: stop };
  }
  // 一個人玩的結果
  function resultHtml(r){
    var a = r.rec || [0, 0], all = a[0] >= a[1];
    return '<img class="jk-end" src="joker/' + (all ? "champ" : a[0] * 2 >= a[1] ? "win" : "bye") + '.jpg" alt=""><h2>' + MG.bi(all ? "全部過關！ You cleared every round!" : "過了 " + a[0] + " 關！ You cleared " + a[0] + (a[0] === 1 ? " round!" : " rounds!")) + '</h2><div class="note">總分 Total score</div><div class="big">' + r.s + '</div><p>過關 Rounds cleared <b>' + a[0] + ' / ' + a[1] + '</b></p>';
  }

  MG.Joker = { pics: pics, memFb: memFb, create: create, resultHtml: resultHtml, ic: ic, host: host, student: student, summary: summary, conf: conf, JK: JK, TYPES: TYPES, evalHand: evalHand, replay: replay, done: done, goalOf: goalOf, GOAL: GOAL, shop: shop, shopApply: shopApply, prep: prep, offer: offer, deckOf: deckOf, scoreHand: scoreHand, begin: begin, apply: apply };
})();
