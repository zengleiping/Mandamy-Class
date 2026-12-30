/* 曼米中文 · 生詞遊戲：小丑牌對戰 Joker Battle（即時多人；也可以一個人跟電腦打）
   兩種版本：vocab 生詞版（同一個生詞的 詞語／讀音／翻譯／圖片 湊成牌型）、poker 原版（一般撲克牌型）
   兩種對戰：solo 一對一（每回合換對手，落單的跟電腦打）、team 小組對小組（一組共用一副手牌，輪流出牌）
   資料（{房間}/joker，只有老師的裝置會寫，學生只聽自己要的那幾個）：
     m  { g:第幾局, r:第幾回合, R, ph:"pick"|"play"|"res", at, end, pr:{方:[對手, 種子]}, st:{方:[命,贏,平,輸,總分,名次分,出局,出對,出錯]},
          jk:{方:"小丑,小丑"}, res:{方:[我的分, 對手的分, 1贏/0平/-1輸, 練習]}, nm:{方:名字}, tm:{uid:組}, od:{組:[uid…]} }
     t/{組}  小組共用的出牌紀錄 { g, r, mv:["p1.4"…], by:[uid…], at }
     l/{方}  對手看的即時分數 [分數, 剩幾次出牌, 回合, 局]
     h  老師重新整理後接著玩要用的紀錄（JSON 字串）
   學生：一對一把出牌寫在 scores/{uid}/j = { r, pk:選哪張小丑, mv:[…] }；小組寫 players/{uid}/act
   一方的牌、手牌、分數全部由「種子＋出牌紀錄」推算，所以學生、對手、老師算出來都一樣，重新整理也接得回來。 */
(function(){
  var MG = window.MG, HANDS = 3, DISC = 2, SIZE = 8, PICK = 20, RES = 9, TURN = 15;
  var esc = MG.esc;

  // ---------- 牌型：[名稱, 英文, 籌碼, 倍率] ----------
  var TYPES = {
    single: ["單張", "Single", 5, 1], pair: ["對子", "Pair", 10, 2], two: ["兩對", "Two pairs", 20, 3], trips: ["三條", "Three of a kind", 30, 3],
    straight: ["順子", "Straight", 30, 4], flush: ["同花", "Flush", 35, 4], full: ["葫蘆", "Full house", 40, 5], four: ["四條", "Four of a kind", 60, 7], sf: ["同花順", "Straight flush", 100, 8]
  };
  var ORDER_V = ["four", "full", "trips", "two", "pair", "single"], ORDER_P = ["sf", "four", "full", "flush", "straight", "trips", "two", "pair", "single"];
  var KINDS = { w: ["詞", "Word"], p: ["音", "Sound"], t: ["譯", "Meaning"], i: ["圖", "Picture"] };
  var SUITS = [["♠", "黑桃", "b"], ["♥", "紅心", "r"], ["♣", "梅花", "b"], ["♦", "方塊", "r"]];
  function rankTx(n){ return n === 14 ? "A" : n === 13 ? "K" : n === 12 ? "Q" : n === 11 ? "J" : String(n); }

  // ---------- 小丑：v 哪個版本才有（空白＝都有）；f 改 x.c 籌碼、x.m 倍率 ----------
  function has(t, a){ return a.indexOf(t) >= 0; }
  function count(k, f){ return k.cards.filter(f).length; }
  var JK = {
    smile:  { n: "微笑小丑", d: "倍率 +4", e: "Mult +4", p: "😄", c: "#E8825A", f: function(x){ x.m += 4; } },
    coin:   { n: "金幣小丑", d: "籌碼 +40", e: "Chips +40", p: "💰", c: "#D9A32B", f: function(x){ x.c += 40; } },
    twin:   { n: "雙胞胎", d: "出對子或兩對：倍率 +6", e: "Pair or two pairs: Mult +6", p: "👯", c: "#C8607A", f: function(x, k){ if(has(k.type, ["pair", "two"])) x.m += 6; } },
    trio:   { n: "三兄弟", d: "出三條、葫蘆、四條：倍率 ×2", e: "3 of a kind or better: Mult ×2", p: "🎳", c: "#7A62B0", f: function(x, k){ if(has(k.type, ["trips", "full", "four"])) x.m *= 2; } },
    first:  { n: "開場小丑", d: "第一次出牌：籌碼 +60", e: "First hand: Chips +60", p: "🎬", c: "#4C8577", f: function(x, k){ if(k.no === 0) x.c += 60; } },
    last:   { n: "壓軸小丑", d: "最後一次出牌：倍率 ×2", e: "Last hand: Mult ×2", p: "🏁", c: "#574C74", f: function(x, k){ if(k.left === 1) x.m *= 2; } },
    saver:  { n: "省著用", d: "每剩一次換牌：籌碼 +30", e: "Each discard left: Chips +30", p: "🐷", c: "#D98098", f: function(x, k){ x.c += 30 * k.disc; } },
    party:  { n: "朋友很多", d: "每有一張小丑：倍率 +2", e: "Each joker you have: Mult +2", p: "🎉", c: "#5B9BD5", f: function(x, k){ x.m += 2 * k.nj; } },
    big:    { n: "大手筆", d: "一次出 4 張以上：籌碼 +70", e: "Play 4+ cards: Chips +70", p: "🎁", c: "#B4532A", f: function(x, k){ if(k.n >= 4) x.c += 70; } },
    hand:   { n: "再來一次", d: "每回合多出一次牌", e: "+1 hand each round", p: "✋", c: "#3E8E6B", hands: 1 },
    swap:   { n: "換換換", d: "每回合多換兩次牌", e: "+2 discards each round", p: "🔄", c: "#3F7FA8", disc: 2 },
    eye:    { n: "大眼睛", d: "手牌多一張", e: "+1 card in hand", p: "👀", c: "#8A6A3B", size: 1 },
    paint:  { n: "畫家", d: "出的每張圖片牌：倍率 +5", e: "Each picture card: Mult +5", p: "🎨", c: "#C8607A", v: "vocab", k: "i", f: function(x, k){ x.m += 5 * count(k, function(c){ return c.k === "i"; }); } },
    radio:  { n: "播音員", d: "出的每張讀音牌：籌碼 +30", e: "Each sound card: Chips +30", p: "🎙️", c: "#4C8577", v: "vocab", f: function(x, k){ x.c += 30 * count(k, function(c){ return c.k === "p"; }); } },
    trans:  { n: "翻譯官", d: "出的每張翻譯牌：倍率 +3", e: "Each meaning card: Mult +3", p: "🌏", c: "#5B9BD5", v: "vocab", f: function(x, k){ x.m += 3 * count(k, function(c){ return c.k === "t"; }); } },
    brush:  { n: "書法家", d: "出的每張詞語牌：籌碼 +30", e: "Each word card: Chips +30", p: "🖌️", c: "#574C44", v: "vocab", f: function(x, k){ x.c += 30 * count(k, function(c){ return c.k === "w"; }); } },
    streak: { n: "連續答對", d: "上一次也出對了：倍率 ×2", e: "Last hand was correct too: Mult ×2", p: "🔥", c: "#C4452D", v: "vocab", f: function(x, k){ if(k.prev) x.m *= 2; } },
    heart:  { n: "愛心小丑", d: "計分的每張 ♥：倍率 +3", e: "Each scoring ♥: Mult +3", p: "♥️", c: "#C8453F", v: "poker", f: function(x, k){ x.m += 3 * count(k, function(c){ return c.s === 1; }); } },
    spade:  { n: "黑桃小丑", d: "計分的每張 ♠：籌碼 +25", e: "Each scoring ♠: Chips +25", p: "♠️", c: "#3B3B4F", v: "poker", f: function(x, k){ x.c += 25 * count(k, function(c){ return c.s === 0; }); } },
    flushy: { n: "同一國", d: "同花、同花順：倍率 ×2", e: "Flush: Mult ×2", p: "🌊", c: "#3F7FA8", v: "poker", f: function(x, k){ if(has(k.type, ["flush", "sf"])) x.m *= 2; } },
    ladder: { n: "爬樓梯", d: "順子、同花順：倍率 ×2", e: "Straight: Mult ×2", p: "🧗", c: "#B47A2A", v: "poker", f: function(x, k){ if(has(k.type, ["straight", "sf"])) x.m *= 2; } },
    royal:  { n: "皇家小丑", d: "計分的每張 J、Q、K：籌碼 +30", e: "Each scoring J, Q, K: Chips +30", p: "👑", c: "#7A62B0", v: "poker", f: function(x, k){ x.c += 30 * count(k, function(c){ return c.n >= 11 && c.n <= 13; }); } }
  };

  // ---------- 發牌 ----------
  function prep(cfg){ return { ver: (cfg.joker || {}).ver === "poker" ? "poker" : "vocab", lang: cfg.lang, words: MG.withPhon(cfg.words || [], cfg.phon) }; }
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
  function scoreHand(ver, cs, S){
    var h = evalHand(ver, cs); if(!h) return null;
    var T = TYPES[h.type], x = { c: T[2], m: T[3] };
    h.cards.forEach(function(c){ x.c += chipOf(ver, c); });
    var k = { type: h.type, cards: h.cards, n: cs.length, no: S.no, left: S.h, disc: S.d, nj: S.jk.length, prev: S.prev };
    S.jk.forEach(function(id){ if(JK[id] && JK[id].f) JK[id].f(x, k); });
    return { type: h.type, c: x.c, m: x.m, pts: Math.round(x.c * x.m) };
  }

  // ---------- 由種子＋出牌紀錄推算現在的狀態 ----------
  function begin(P, seed, jk){
    var S = { P: P, seed: seed, deck: deckOf(P, seed), jk: (jk || "").split(",").filter(function(x){ return JK[x]; }), h: HANDS, d: DISC, size: SIZE, tot: 0, no: 0, prev: false, log: [], used: [], ok: 0, bad: 0, n: 0, re: 0 };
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
  function apply(S, mv){
    var k = String(mv || "").charAt(0), ids = String(mv || "").slice(1).split(".").map(Number), uniq = {};
    if((k !== "p" && k !== "d") || !ids.length || ids.length > 5) return false;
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
  function replay(P, seed, jk, mv){ var S = begin(P, seed, jk); (mv || []).forEach(function(m){ apply(S, m); }); return S; }

  // ---------- 選小丑：每個人看到的三張不一樣，已經有的不會再出現 ----------
  function hashS(s){ return MG.hash(String(s)) % 100000; }
  function offer(P, g, r, side, owned){
    var have = (owned || "").split(","), pics = P.ver === "poker" || P.words.filter(function(w){ return MG.picOf(w); }).length >= 3;
    var ids = Object.keys(JK).filter(function(id){ var j = JK[id]; return have.indexOf(id) < 0 && (!j.v || j.v === P.ver) && (id !== "paint" || pics); });
    return MG.shuffle(ids, MG.rng(hashS(side) + g * 131 + r * 977)).slice(0, 3);
  }
  // ---------- 電腦對手：挑目前湊得出來的牌型，故意不一定出最好的，學生才贏得過 ----------
  function subsets(a){ var out = [], n = a.length; for(var m = 1; m < (1 << n); m++){ var s = []; for(var i = 0; i < n; i++) if(m & (1 << i)) s.push(a[i]); if(s.length <= 5) out.push(s); } return out; }
  function botMoves(P, seed, jk){
    var S = begin(P, seed, jk), rnd = MG.rng(seed + 5), mv = [], guard = 0;
    while(S.h > 0 && guard++ < 12){
      var best = {};
      subsets(S.hand).forEach(function(ids){ var r = scoreHand(P.ver, ids.map(function(i){ return S.deck[i]; }), S); if(r && (!best[r.type] || best[r.type].pts < r.pts)) best[r.type] = { ids: ids, pts: r.pts }; });
      var l = Object.keys(best).map(function(k){ return best[k]; }).sort(function(a, b){ return b.pts - a.pts; }), q = rnd(), c = l[Math.min(l.length - 1, q < 0.2 ? 0 : q < 0.6 ? 1 : 2)];
      if(!c) break; var m = "p" + c.ids.join("."); apply(S, m); mv.push(m);
    }
    return mv;
  }

  // ---------- 圖：老師提供的圖放在 games/joker/（小丑用代號，例如 smile.jpg；人頭牌 j.jpg、q.jpg、k.jpg），放好後把代號加進 ART；沒有圖的用表情符號 ----------
  var ART = {}; (Object.keys(JK).join(" ") + " j q k").split(" ").forEach(function(id){ ART[id] = 1; });
  function preload(P){ ["win.jpg", "lose.jpg", "tie.jpg", "wait.jpg", "robot.jpg", "bye.jpg", "think.jpg", "table.jpg", "back.jpg", "heart1.png", "heart0.png"].forEach(function(f){ new Image().src = "joker/" + f; }); Object.keys(JK).forEach(function(id){ if(!JK[id].v || JK[id].v === P.ver) new Image().src = "joker/" + id + ".jpg"; }); if(P.ver === "poker") ["j", "q", "k"].forEach(function(id){ new Image().src = "joker/" + id + ".jpg"; }); }
  function art(id){ return ART[id] ? '<img src="joker/' + id + '.jpg" alt="" draggable="false">' : ''; }
  function scene(n){ return '<img src="joker/' + n + '.jpg" alt="" draggable="false">'; }   // win lose tie wait robot bye champ think
  function ic(n){ return '<img class="jk-ic" src="joker/' + n + '.png" alt="" draggable="false">'; }   // heart1 heart0 chip star trophy crown cards glass
  var BOTIC = '<img class="jk-bot" src="joker/robot.jpg" alt="" draggable="false">';
  function jkArt(id){ return art(id) || '<i>' + JK[id].p + '</i>'; }
  function jkCard(id, attr, cls){ var j = JK[id]; return '<button type="button" class="jk-j ' + (cls || "") + '" ' + (attr || "") + ' style="--c:' + j.c + '"><span class="ar">' + jkArt(id) + '</span><b>' + j.n + '</b><span class="ds">' + j.d + '<small>' + j.e + '</small></span></button>'; }
  function jkMini(ids){ return ids.map(function(id){ var j = JK[id]; return '<button type="button" class="jk-mn" data-jk="' + id + '" style="--c:' + j.c + '" aria-label="' + j.n + '"><span class="ar">' + jkArt(id) + '</span></button>'; }).join(""); }
  // 讀音：一個音節不要拆成兩行；四個字以內的詞語排成一行
  function face(c){ return c.k === "p" ? c.v.split(/\s+/).map(function(x){ return '<s>' + esc(x) + '</s>'; }).join(" ") : c.k === "w" && c.v.length < 5 ? '<s>' + esc(c.v) + '</s>' : esc(c.v); }
  function cardIn(P, c){
    if(P.ver === "poker"){
      var s = SUITS[c.s], r = rankTx(c.n), pic = { J: "j", Q: "q", K: "k" }[r];
      return '<span class="cn ' + s[2] + '">' + r + '<i>' + s[0] + '</i></span>' + (pic && ART[pic] ? '<span class="ct pic">' + art(pic) + '</span>' : '<span class="ct big ' + s[2] + '">' + s[0] + '</span>');
    }
    return '<span class="kt k-' + c.k + '">' + KINDS[c.k][0] + '</span><span class="ct k-' + c.k + '"><span class="tx">' + (c.k === "i" ? MG.picHtml(c.v) : '<span class="jf">' + face(c) + '</span>') + '</span></span>';
  }
  function cardHtml(P, c, attr, cls){ return '<button type="button" class="jk-c ' + (P.ver === "poker" ? "pk" : "vc") + ' ' + (cls || "") + '" ' + (attr || "") + '><span class="in">' + cardIn(P, c) + '</span></button>'; }
  function hearts(hp, max){ return max ? '<span class="jk-hp">' + new Array(Math.max(0, hp) + 1).join(ic("heart1")) + new Array(Math.max(0, max - hp) + 1).join(ic("heart0")) + '</span>' : ''; }
  function typesHtml(ver){
    var vo = { four: "一個生詞的 4 張牌 4 cards of one word", full: "3 張＋2 張 3 of one word + 2 of another", trips: "一個生詞的 3 張牌 3 cards of one word", two: "兩個生詞各 2 張 2 cards each of two words", pair: "一個生詞的 2 張牌 2 cards of one word", single: "只出一張 Just one card" };
    var po = { sf: "5 張同花色又連號 5 in a row, same suit", four: "4 張一樣的數字 4 of the same number", full: "3 張＋2 張 3 of a kind + a pair", flush: "5 張同花色 5 of the same suit", straight: "5 張連號 5 in a row", trips: "3 張一樣的數字 3 of the same number", two: "兩個對子 Two pairs", pair: "2 張一樣的數字 2 of the same number", single: "都沒有湊到 Nothing matches" };
    return '<table class="jk-ty">' + (ver === "poker" ? ORDER_P : ORDER_V).map(function(k){ var t = TYPES[k]; return '<tr><td><b>' + t[0] + '</b> ' + t[1] + '<small>' + (ver === "poker" ? po : vo)[k] + '</small></td><td class="cm"><i>' + t[2] + '</i>×<u>' + t[3] + '</u></td></tr>'; }).join("") + '</table>';
  }

  function conf(c){ c = c || {}; return { ver: c.ver === "poker" ? "poker" : "vocab", vs: c.vs === "team" ? "team" : "solo", rounds: Number(c.rounds) || 5, sec: Number(c.sec) || 75, lives: c.lives == null ? 3 : Number(c.lives) }; }
  function summary(c){ var bot = c && c.bot; c = conf(c); return "小丑牌對戰 Joker Battle・" + (c.ver === "poker" ? "原版 Poker" : "生詞版 Vocabulary") + "・" + (bot ? "跟電腦對戰 vs computer" : c.vs === "team" ? "小組對小組 Team vs team" : "一對一 1 vs 1") + "・" + c.rounds + " 回合 rounds・每回合 " + c.sec + " 秒 sec"; }

  // =====================================================================
  // 老師：裁判＋投影畫面
  // =====================================================================
  function host(box, api){
    var fb = api.fb || MG.fb, cfg = api.cfg(), C = conf(cfg.joker), P = prep(cfg), st0 = api.state(), g = st0.round || 1, base = api.base + "/joker", team = C.vs === "team";
    var M = null, H = { met: {}, bot: {}, idl: {}, con: {} }, TT = {}, L = {}, BOT = {}, cache = {}, stopped = false, tmr = null, due = 0, lDirty = {}, lLast = 0, lastHtml = "", ended = false;
    var now = fb.now;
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
      sides().forEach(function(s){ var nm = team ? st0.gn[s] : ps[s].name; if(!M.st[s]){ M.st[s] = [C.lives, 0, 0, 0, 0, 0, 0, 0, 0]; M.jk[s] = ""; ch = true; } if(M.nm[s] !== nm){ M.nm[s] = nm; ch = true; } });
      return ch;
    }
    function save(){ fb.update(base, { m: M, h: JSON.stringify(H) }).catch(function(){}); }
    function botKey(s){ return "bot_" + s; }
    function out(s){ return C.lives > 0 && M.st[s][6] === 1; }
    function pairUp(){
      var r = M.r, rnd = MG.rng((Number(cfg.seed) || 1) + g * 7919 + r * 37), all = sides(), bots = [], live = [];
      all.forEach(function(s){ (out(s) || (H.idl[s] || 0) >= 1 ? bots : live).push(s); });   // 出局的、離開的：跟電腦打，不佔真人的對手
      live = MG.shuffle(live, rnd).sort(function(a, b){ return M.st[b][5] - M.st[a][5]; });
      M.pr = {}; var k = 0, sd = function(){ return (Number(cfg.seed) || 1) % 1000003 + g * 7919 + r * 1009 + (++k) * 104729; };
      if(live.length % 2){ var o = live.slice().sort(function(a, b){ return (H.bot[a] || 0) - (H.bot[b] || 0) || live.indexOf(b) - live.indexOf(a); })[0]; live.splice(live.indexOf(o), 1); bots.push(o); H.bot[o] = (H.bot[o] || 0) + 1; }
      while(live.length){
        var a = live.shift(), met = H.met[a] = H.met[a] || {}, b = live.slice().sort(function(x, y){ return (met[x] || 0) - (met[y] || 0) || live.indexOf(x) - live.indexOf(y); })[0], s = sd();
        live.splice(live.indexOf(b), 1); met[b] = (met[b] || 0) + 1; (H.met[b] = H.met[b] || {})[a] = (H.met[b][a] || 0) + 1;
        M.pr[a] = [b, s]; M.pr[b] = [a, s];
      }
      bots.forEach(function(x){ M.pr[x] = ["bot", sd()]; });
    }
    function newRound(r){
      M.r = r; M.res = null; TT = {}; L = {}; BOT = {}; cache = {}; due = 0; ensure(); pairUp();
      M.ph = "pick"; M.at = Math.max(now(), st0.startAt || 0); M.end = M.at + PICK * 1000; save(); draw1();
    }
    function sc(u){ var v = api.scores()[u]; return v && v.r === g && v.j && v.j.r === M.r ? v.j : null; }
    function actOf(u){ var p = api.players()[u], a = p && p.act; return a && a.g === g && a.r === M.r ? a : null; }
    function picked(s){   // 選了第幾張（還沒選是 -1）；小組用投票，票數一樣就選先出現的
      if(!team){ var j = sc(s); return j && j.pk != null ? Number(j.pk) : -1; }
      var ms = members(s), v = [0, 0, 0], n = 0; ms.forEach(function(u){ var a = actOf(u); if(a && a.k === "pk" && v[a.v] != null){ v[a.v]++; n++; } });
      return n ? v.indexOf(Math.max.apply(null, v)) : -1;
    }
    function allVoted(s){ return !team ? picked(s) >= 0 : members(s).every(function(u){ var a = actOf(u); return a && a.k === "pk"; }); }
    function moves(s){ if(team){ var t = TT[s]; return t && t.r === M.r ? t.mv : []; } var j = sc(s); return j && j.mv ? (Array.isArray(j.mv) ? j.mv : Object.keys(j.mv).map(function(k){ return j.mv[k]; })) : []; }
    function state(s){ var mv = moves(s), c = cache[s]; if(c && c.r === M.r && c.n === mv.length) return c.S; var S = replay(P, M.pr[s][1], M.jk[s], mv); cache[s] = { r: M.r, n: mv.length, S: S }; return S; }
    function botJk(s){ var n = (M.jk[s] || "").split(",").filter(Boolean).length, o = ""; for(var i = 0; i < n; i++){ var f = offer(P, g, i + 1, botKey(s), o); if(f[0]) o += (o ? "," : "") + f[0]; } return o; }
    function bot(s, all){   // 電腦的分數：隨時間一次一次加上去
      var b = BOT[s]; if(!b){ var jk = M.jk[botKey(s)] || "", mv = botMoves(P, M.pr[s][1], jk), S = begin(P, M.pr[s][1], jk), tot = [0], h = S.h; mv.forEach(function(m){ apply(S, m); tot.push(S.tot); }); b = BOT[s] = { tot: tot, h: h }; }
      var n = b.tot.length - 1, k = M.ph === "play" && !all ? Math.max(0, Math.min(n, Math.floor((now() - M.at) / (C.sec * 1000 * 0.75) * n))) : n;
      return [b.tot[k], b.h - k];
    }
    function endPick(){
      ensure();
      Object.keys(M.pr).forEach(function(s){
        if(!M.st[s]) return;
        var of = offer(P, g, M.r, s, M.jk[s]), i = picked(s), id = of[i] || of[0];
        if(i >= 0) H.idl[s] = 0;
        if(id) M.jk[s] = (M.jk[s] ? M.jk[s] + "," : "") + id;
        if(M.pr[s][0] === "bot") M.jk[botKey(s)] = botJk(s);
      });
      M.ph = "play"; M.at = now() + 600; M.end = M.at + C.sec * 1000; due = 0;
      save(); draw1();
    }
    function endPlay(){
      var res = {}, fin = {};
      Object.keys(M.pr).forEach(function(s){ if(M.st[s]) fin[s] = state(s); });
      Object.keys(fin).forEach(function(s){
        var S = fin[s], op = M.pr[s][0], o = op === "bot" ? null : fin[op], os = o ? o.tot : bot(s, true)[0], w = S.tot > os ? 1 : S.tot < os ? -1 : 0, x = M.st[s], prac = out(s) ? 1 : 0;
        res[s] = [S.tot, os, w, prac];
        if(!prac){ x[4] += S.tot; if(w > 0){ x[1]++; x[5] += 100; } else if(w < 0){ x[3]++; if(C.lives > 0){ x[0]--; if(x[0] <= 0){ x[0] = 0; res[s][4] = 1; } } } else { x[2]++; x[5] += 50; } }
        x[7] += S.ok; x[8] += S.bad;
        if(team && TT[s]) S.log.forEach(function(l, i){ var u = (TT[s].by || [])[i]; if(!u || l.k !== "p") return; var c = H.con[u] = H.con[u] || [0, 0, 0]; c[0] += l.r ? l.r.pts : 0; c[l.r ? 1 : 2]++; });
        if(!moves(s).length) H.idl[s] = (H.idl[s] || 0) + 1; else H.idl[s] = 0;
      });
      Object.keys(res).forEach(function(s){ if(res[s][4]) M.st[s][6] = 1; });
      M.res = res; M.ph = "res"; M.at = now(); M.end = M.at + (api.solo ? 1800 : RES) * 1000; due = 0; save(); draw1(); if(api.onScores) api.onScores();
    }
    function alive(){ return Object.keys(M.st).filter(function(s){ return !out(s) && (H.idl[s] || 0) < 2; }); }
    function next(){
      var tot = Object.keys(M.st).length;
      if(M.r >= C.rounds || (C.lives > 0 && alive().length <= (tot > 1 ? 1 : 0))){ if(!ended){ ended = true; api.endRound(); } return; }
      newRound(M.r + 1);
    }
    function pushLive(force){
      if(M.ph !== "play") return; var t = now();
      Object.keys(M.pr).forEach(function(s){
        if(!M.st[s]) return;
        var put = function(k, v, h){ var o = L[k]; if(!o || o[0] !== v || o[1] !== h){ L[k] = [v, h, M.r, g]; lDirty[k] = L[k]; } };
        var S = state(s); put(s, S.tot, S.h); if(M.pr[s][0] === "bot"){ var b = bot(s); put(botKey(s), b[0], b[1]); }
      });
      if(Object.keys(lDirty).length && (force || t - lLast > 1200)){ lLast = t; fb.update(base + "/l", lDirty).catch(function(){}); lDirty = {}; }
    }
    // 小組對戰：收組員的「出牌／換牌」，照順序只收第一個有效的
    function teamActs(){
      if(!team || M.ph !== "play" || now() > M.end + 1500) return;
      sides().forEach(function(s){
        if(!M.pr[s]) return;
        var t = TT[s] = TT[s] && TT[s].r === M.r ? TT[s] : { g: g, r: M.r, mv: [], by: [], at: M.at }, n = t.mv.length, od = M.od[s] || [];
        var who = od.length ? od[(M.r + n) % od.length] : "", late = now() - t.at > (TURN - 1) * 1000;
        members(s).forEach(function(u){
          if(t.mv.length !== n) return; var a = actOf(u); if(!a || a.k !== "mv" || a.n !== n || (u !== who && !late)) return;
          var S = replay(P, M.pr[s][1], M.jk[s], t.mv); if(!apply(S, a.v)) return;
          t.mv.push(a.v); t.by.push(u); t.at = now(); fb.set(base + "/t/" + s, t).catch(function(){});
        });
      });
    }
    function tick(){
      if(stopped || !M || ended) return; var t = now();
      if(M.ph === "pick" || M.ph === "play"){
        var act = Object.keys(M.pr).filter(function(s){ return M.st[s] && (H.idl[s] || 0) < 1; });
        if(M.ph === "play"){ teamActs(); pushLive(); }
        var all = t > M.at && act.length && act.every(function(s){ return M.ph === "pick" ? allVoted(s) : state(s).h < 1; });
        if(all && !due) due = t + (M.ph === "pick" ? 1000 : 2600); if(!all) due = 0;
        if(M.ph === "pick" && (t > M.end + 1200 || (due && t > due))) endPick();
        else if(M.ph === "play" && (t > M.end + 1700 || (due && t > due))) endPlay();
      } else if(t > M.end) next();
      draw1();
    }
    // ---------- 投影畫面 ----------
    function side(s, op, os){
      if(s === "bot"){ var v = M.ph === "res" ? [M.res[os] ? M.res[os][1] : 0, 0] : M.ph === "play" ? bot(os) : [0, 0]; return '<div class="sd bot"><span class="nm">' + BOTIC + '電腦</span><span class="sr">' + (M.ph === "pick" ? "" : v[0]) + '</span></div>'; }
      var x = M.st[s], r = M.ph === "res" && M.res[s], S = M.ph === "play" ? state(s) : null, n = (M.jk[s] || "").split(",").filter(Boolean);
      var ot = !S ? 0 : op === "bot" ? bot(s)[0] : M.pr[op] && M.st[op] ? state(op).tot : 0, lead = S && S.tot > ot;
      return '<div class="sd' + (r ? (r[2] > 0 ? " win" : r[2] < 0 ? " lose" : "") : "") + '"><span class="nm">' + (r && r[2] > 0 ? ic("trophy") : S && lead ? ic("crown") : "") + esc(M.nm[s]) + (out(s) ? ' <em>練習 Practice</em>' : '') + '</span>' + hearts(x[0], C.lives) +
        '<span class="sr">' + (M.ph === "pick" ? (allVoted(s) ? "✓" : "…") : r ? r[0] : S.tot) + '</span><span class="jk-ms">' + n.map(function(id){ return '<i title="' + JK[id].n + "：" + JK[id].d + '" style="--c:' + JK[id].c + '">' + (art(id) || JK[id].p) + '</i>'; }).join("") + '</span>' + (S ? '<small>' + ic("cards") + '剩 ' + S.h + ' 次出牌</small>' : '') + '</div>';
    }
    function draw1(){
      if(stopped || !M) return;
      var t = now(), done = {}, cdE = Math.max(0, Math.ceil((M.end - t) / 1000));
      var ph = { pick: ["選小丑", "Pick a joker"], play: ["出牌對戰", "Battle"], res: ["這回合的結果", "Results"] }[M.ph];
      var rows = Object.keys(M.pr).filter(function(s){ return M.st[s] && M.nm[s]; }).map(function(s){ if(done[s]) return ""; var op = M.pr[s][0]; done[s] = 1; if(op !== "bot") done[op] = 1; return '<div class="jk-m">' + side(s, op) + '<b class="vs">VS</b>' + (op === "bot" || M.st[op] ? side(op, s, s) : '') + '</div>'; }).join("");
      var html = '<div class="jk-hh"><b>第 ' + M.r + ' / ' + C.rounds + ' 回合</b><span class="ph">' + ph[0] + ' <small>' + ph[1] + '</small></span>' + ic("glass") + '<span class="cd' + (cdE <= 10 && M.ph === "play" ? " hot" : "") + '">' + cdE + '</span><button type="button" class="mg-btn sm" data-h="more">＋15 秒</button><button type="button" class="mg-btn sm" data-h="skip">' + (M.ph === "pick" ? "直接開打" : M.ph === "play" ? "結束這回合" : "下一回合") + '</button></div>' +
        (rows ? '<div class="jk-mg">' + rows + '</div>' : '<div class="jk-vsimg"><img src="joker/vs.jpg" alt=""></div><p class="note" style="text-align:center;">等學生加入…</p>') + '<details class="jk-dt"' + (box.querySelector(".jk-dt[open]") ? " open" : "") + '><summary>牌型和分數 Hands</summary>' + typesHtml(P.ver) + '</details>';
      if(html !== lastHtml){ lastHtml = html; box.innerHTML = '<div class="jk-host">' + html + '</div>'; }
    }
    box.onclick = function(e){
      var b = e.target.closest("[data-h]"); if(!b || !M) return;
      if(b.dataset.h === "more"){ M.end = Math.max(M.end, now()) + 15000; due = 0; save(); draw1(); return; }
      if(M.ph === "pick") endPick(); else if(M.ph === "play") endPlay(); else next();
    };
    fb.get(base).then(function(sv){
      if(stopped) return;
      if(sv && sv.m && sv.m.g === g){
        M = sv.m; ["pr", "st", "jk", "nm", "tm", "od"].forEach(function(k){ M[k] = M[k] || {}; }); try{ H = Object.assign(H, JSON.parse(sv.h || "{}")); }catch(e){}
        Object.keys(sv.t || {}).forEach(function(k){ var t = sv.t[k]; if(t && t.g === g && t.r === M.r) TT[k] = { g: g, r: M.r, mv: t.mv || [], by: t.by || [], at: t.at || M.at }; });
      } else { M = { g: g, r: 0, R: C.rounds, ph: "pick", at: 0, end: 0, pr: {}, st: {}, jk: {}, res: null, nm: {}, tm: {}, od: {} }; newRound(1); }
      tmr = setInterval(tick, 250); draw1();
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
    function rec(x){ return x[1] + " 勝 " + (x[2] ? x[2] + " 平 " : "") + x[3] + " 敗・總分 " + x[4]; }
    return {
      update: function(){
        if(!M || stopped) return; var ch = ensure();
        if(M.ph === "pick") sides().forEach(function(s){ if(!M.pr[s]){ M.pr[s] = ["bot", (Number(cfg.seed) || 1) % 1000003 + hashS(s) + M.r * 1009]; ch = true; } });   // 選小丑時才到的人：這回合先跟電腦打
        if(ch) save(); teamActs(); draw1();
      },
      boards: boards, next: function(){ if(M && M.ph === "res" && !stopped) next(); }, row: function(s){ return M && M.st[s]; }, stop: function(){ stopped = true; clearInterval(tmr); box.onclick = null; }
    };
  }

  // =====================================================================
  // 學生
  // =====================================================================
  function student(root, api){
    var fb = api.fb || MG.fb, C = conf(api.cfg.joker), P = prep(api.cfg), g = api.round, base = api.base + "/joker", uid = api.uid, team = C.vs === "team", now = fb.now;
    var M = null, T = null, L = null, J = (api.init && api.init.j) || { r: 0 }, sel = [], unsub = [], subT = "", subL = "", stopped = false, tmr = null, lastKey = "", seenN = -1, lock = 0, sort = "n", hist = null, sgKey = "", dealt = null;
    if(J.mv && !Array.isArray(J.mv)) J.mv = Object.keys(J.mv).map(function(k){ return J.mv[k]; });
    root.innerHTML = '<div class="jk-stu"><div class="mg-loading">準備中… Getting ready…</div></div>';
    preload(P);
    var el = root.querySelector(".jk-stu"); window.scrollTo(0, 0);
    function me(){ return M ? (team ? (M.tm || {})[uid] : uid) : ""; }
    function save(){ var x = (M.st || {})[uid] || []; api.writeScore({ s: x[5] || 0, c: x[7] || 0, w: x[8] || 0, rt: 0, n: (x[7] || 0) + (x[8] || 0), j: J }); }
    function act(o){ fb.update(api.base + "/players/" + uid, { act: Object.assign({ g: g, r: M.r, at: now() }, o) }).catch(function(){ lock = 0; }); }
    function moves(){ if(team) return T && T.r === M.r && T.g === g ? T.mv || [] : []; return J.r === M.r ? J.mv || [] : []; }
    function myS(){ var s = me(); return replay(P, M.pr[s][1], M.jk[s], moves()); }
    function oppKey(){ var s = me(), o = M.pr[s][0]; return o === "bot" ? "bot_" + s : o; }
    function oppName(){ var o = M.pr[me()][0]; return o === "bot" ? BOTIC + "電腦 Computer" : esc((M.nm || {})[o] || "?"); }
    function listen(){
      var s = me(); if(!s) return;
      if(team && subT !== s){ subT = s; unsub.push(fb.on(base + "/t/" + s, function(v){ if(stopped) return; T = v; lock = 0; if(M) render(); })); }
      if(!M.pr[s]) return; var k = oppKey();
      if(subL !== k){ subL = k; L = null; if(listen.off) try{ listen.off(); }catch(e){} listen.off = fb.on(base + "/l/" + k, function(v){ if(stopped || subL !== k) return; L = v; opp(); }); }
    }
    function opp(){ var e = el.querySelector("#jk-op"), v = L && L[2] === M.r && L[3] === g ? L : null; if(e) e.textContent = v ? v[0] : 0; var h = el.querySelector("#jk-oh"); if(h) h.textContent = v && v[1] != null ? "還有 " + v[1] + " 次 " + v[1] + " left" : ""; }
    function head(){
      var s = me(), x = M.st[s] || [], o = M.pr[s][0], ox = M.st[o] || [];
      return '<div class="jk-top"><span class="rd">回合 Round<b>' + M.r + '/' + M.R + '</b></span>' + (api.onQuit ? '<button type="button" class="mg-btn sm" data-a="quit">離開 Quit</button>' : '') + '<span class="tm">' + ic("glass") + '<span class="cd" id="jk-cd"></span></span></div>' +
        '<div class="jk-vs"><div class="me"><span class="nm">' + esc(M.nm[s] || "") + '</span>' + hearts(x[0], C.lives) + '<b id="jk-my">0</b></div><i>VS</i><div class="op"><span class="nm">' + oppName() + '</span>' + (o === "bot" ? '' : hearts(ox[0], C.lives)) + '<b id="jk-op">0</b><small id="jk-oh"></small></div></div>' + (x[6] ? '<div class="jk-pr"><img src="joker/bye.jpg" alt="">你的命用完了，這回合是練習，不算輸贏。 Out of lives — this round is just for practice.</div>' : '');
    }
    function owned(){ return (M.jk[me()] || "").split(",").filter(function(x){ return JK[x]; }); }
    function mates(){ var ps = api.players(), s = me(); return (M.od[s] || []).filter(function(u){ return ps[u] && !ps[u].kicked; }).map(function(u){ return { uid: u, name: ps[u].name, act: ps[u].act && ps[u].act.g === g && ps[u].act.r === M.r ? ps[u].act : null }; }); }
    function turn(n){ var od = M.od[me()] || []; return od.length ? od[(M.r + n) % od.length] : uid; }
    function anyone(){ var at = T && T.r === M.r && T.g === g ? T.at : M.at; return now() - at > TURN * 1000; }
    function myTurn(){ return !team || turn(moves().length) === uid || anyone(); }

    function render(){
      if(stopped || !M) return;
      var s = me();
      if(!s || !M.pr || !M.pr[s] || !M.st[s]){ el.innerHTML = '<div class="jk-wait"><div class="ar">' + scene("wait") + '</div><h2>下一回合就換你加入！<span class="en">You will join in the next round!</span></h2></div>'; lastKey = ""; return; }
      listen();
      if(M.ph === "pick") rPick(s); else if(M.ph === "play") rPlay(s); else rRes(s);
      opp(); clock();
    }
    function rPick(s){
      var of = offer(P, g, M.r, s, M.jk[s]), ms = team ? mates() : [], mine = team ? (function(){ var a = ms.filter(function(x){ return x.uid === uid; })[0]; a = a && a.act; return a && a.k === "pk" ? a.v : -1; })() : (J.r === M.r && J.pk != null ? J.pk : -1), ow = owned();
      sel = []; seenN = -1; hist = null;
      el.innerHTML = head() + '<h2 class="jk-h">選一張小丑<span class="en">Pick a joker</span></h2><p class="jk-n">' + (team ? '小組投票，票最多的加入 Vote as a team' : '小丑會一直幫你加分 It helps you for the whole game') + '</p><div class="jk-of">' + of.map(function(id, i){ return '<div>' + jkCard(id, 'data-pk="' + i + '"', mine === i ? "on" : "") + (team ? '<div class="vt">' + ms.filter(function(x){ return x.act && x.act.k === "pk" && x.act.v === i; }).map(function(x){ return '<span>' + esc(x.name) + '</span>'; }).join("") + '</div>' : '') + '</div>'; }).join("") + '</div>' +
        (ow.length ? '<div class="jk-ow"><span class="note">你有的小丑 Your jokers</span>' + jkMini(ow) + '</div>' : '') +
        (M.r === 1 ? '<div class="jk-how">' + (P.ver === "poker" ? '選 1～5 張牌湊牌型。<b>' + ic("chip") + '籌碼 × ' + ic("star") + '倍率</b>＝分數，分數比對手高就贏。<br>Choose 1–5 cards to make a poker hand. Chips × Mult = points. Beat your opponent!' : '每個生詞有 <b>詞語、讀音、翻譯、圖片</b> 幾張牌。把<b>同一個生詞</b>的牌選在一起出牌，選錯就是 0 分！<br>Each word has several cards. Play cards of the same word together. A wrong match scores 0!') + '</div>' : '');
    }
    // 牌面的字：先用大字，放不下（單字太寬或太多行）就縮小
    function fit(){
      var l = el.querySelectorAll(".jf"), i, x, bx, z, w; for(i = 0; i < l.length; i++){
        x = l[i]; bx = x.parentNode; w = bx.clientWidth; if(!w) continue; z = Math.min(w * 0.46, 52);
        for(x.style.fontSize = z + "px"; z > 7 && (x.scrollWidth > w + 1 || x.offsetWidth > w + 1 || x.offsetHeight > bx.clientHeight); ){ z *= 0.92; x.style.fontSize = z + "px"; }
      }
    }
    function names(cs){ var seen = {}; return cs.filter(function(c){ if(seen[c.g]) return false; seen[c.g] = 1; return true; }).map(function(c){ var t = MG.trOf(c.w, P.lang); return '<span><b>' + esc(c.w.w) + '</b> ' + esc(c.w.p || "") + (t ? ' ' + esc(t) : '') + '</span>'; }).join(""); }
    function tableHtml(S){
      var l = S.log[S.log.length - 1], by = team && T && T.by && l ? (api.players()[T.by[S.log.length - 1]] || {}).name : "";
      if(!l) return '<div class="em">' + (P.ver === "poker" ? '選牌，再按「出牌」 Choose cards, then tap Play' : '找出同一個生詞的牌 Find cards of the same word') + '</div>';
      var mini = '<div class="mc">' + l.cs.map(function(c){ return cardHtml(P, c, 'tabindex="-1"', l.k === "p" && !l.r ? "bad" : ""); }).join("") + '</div>', w = by ? '<small class="by">' + esc(by) + '：</small>' : '';
      if(l.k === "d") return '<div class="rs">' + w + '換了 ' + l.cs.length + ' 張 Swapped ' + l.cs.length + '</div>' + mini;
      if(!l.r) return '<div class="rs bad">' + w + '✗ 不是同一個生詞，0 分 Not a match — 0 points</div>' + mini + '<div class="an">' + names(l.cs) + '</div>';
      var t = TYPES[l.r.type]; return '<div class="rs ok">' + w + t[0] + ' ' + t[1] + '<span class="fm"><i>' + l.r.c + '</i>×<u>' + l.r.m + '</u>＝<b>' + l.r.pts + '</b></span></div>' + mini + (P.ver === "poker" ? '' : '<div class="an">' + names(l.cs) + '</div>');
    }
    function rPlay(s){
      var S = myS(), n = S.n; if(seenN >= 0 && n > seenN){ var l = S.log[S.log.length - 1]; MG.beep(l.k === "d" ? "pop" : l.r ? "ok" : "bad"); sel = []; sgKey = ""; }
      var had = dealt && dealt.k === M.r ? dealt.h : {}; dealt = { k: M.r, h: {} }; S.hand.forEach(function(i){ dealt.h[i] = 1; });   // 剛抽到的牌：從牌背翻過來
      seenN = n; hist = S; sel = sel.filter(function(i){ return S.hand.indexOf(i) >= 0; });
      var hand = S.hand.slice(); if(P.ver === "poker") hand.sort(function(a, b){ a = S.deck[a]; b = S.deck[b]; return sort === "n" ? b.n - a.n || a.s - b.s : a.s - b.s || b.n - a.n; });
      var over = S.h < 1, ow = owned();
      var html = head() + '<div class="jk-row"><div class="jk-ow">' + jkMini(ow) + '</div><button type="button" class="mg-btn sm" data-a="types">牌型 Hands</button>' + (P.ver === "poker" ? '<button type="button" class="mg-btn sm" data-a="sort">' + (sort === "n" ? "照花色 By suit" : "照數字 By number") + '</button>' : '') + '</div>' +
        '<div class="jk-tb">' + tableHtml(S) + '</div>' + (team ? '<div class="jk-tn" id="jk-tn"></div>' : '') +
        (over ? '<div class="jk-over"><div class="ar">' + scene("think") + '</div><b>出完了！ All hands played!</b><span>等對手出完… Waiting for your opponent…</span></div>' : '<div class="jk-hd n' + hand.length + '">' + hand.map(function(i){ return cardHtml(P, S.deck[i], 'data-c="' + i + '"', (sel.indexOf(i) >= 0 ? "on" : "") + (had[i] ? "" : " deal")); }).join("") + '</div>' +
        '<div class="jk-bt"><div class="pv" id="jk-pv"></div><button type="button" class="mg-btn big" data-a="d">換牌 Swap <b>' + S.d + '</b></button><button type="button" class="mg-btn big primary" data-a="p">出牌 Play <b>' + S.h + '</b></button></div>');
      el.innerHTML = html; el.querySelector("#jk-my").textContent = S.tot; fit(); paint();
    }
    function paint(){   // 只更新選取、按鈕、隊友的建議，不重畫牌
      var S = hist; if(!S || M.ph !== "play") return;
      var closed = now() > M.end, can = myTurn() && !closed && now() >= M.at && now() > lock, b;
      el.querySelectorAll("[data-c]").forEach(function(x){ x.classList.toggle("on", sel.indexOf(Number(x.dataset.c)) >= 0); x.disabled = closed; });
      if((b = el.querySelector('[data-a="p"]'))) b.disabled = !can || !sel.length;
      if((b = el.querySelector('[data-a="d"]'))) b.disabled = !can || !sel.length || S.d < 1;
      var pv = el.querySelector("#jk-pv");
      if(pv){ var h = ""; if(sel.length){ if(P.ver === "poker"){ var r = scoreHand(P.ver, sel.map(function(i){ return S.deck[i]; }), S); if(r) h = TYPES[r.type][0] + " " + TYPES[r.type][1] + ' <i>' + r.c + '</i>×<u>' + r.m + '</u>'; } else h = "選了 " + sel.length + " 張 " + sel.length + " selected"; } else h = "最多選 5 張 Up to 5 cards"; if(pv.innerHTML !== h) pv.innerHTML = h; }
      if(team){
        var n = S.n, tn = el.querySelector("#jk-tn"), w = turn(n), ms = mates(), wn = (ms.filter(function(x){ return x.uid === w; })[0] || {}).name || "", h2 = w === uid ? '<b>換你出牌！ Your turn!</b>' : anyone() ? '<b>大家都可以出牌 Anyone can play now</b>' : '輪到 <b>' + esc(wn) + '</b>　<small>點牌給建議 Tap cards to suggest</small>';
        if(tn && S.h > 0 && tn.innerHTML !== h2){ tn.innerHTML = h2; tn.classList.toggle("me", w === uid); }
        el.querySelectorAll("[data-c]").forEach(function(x){
          var by = ms.filter(function(m){ return m.uid !== uid && m.act && m.act.k === "sg" && m.act.n === n && String(m.act.v).split(".").indexOf(x.dataset.c) >= 0; }), o = x.querySelector(".sg"), tx = by.length > 2 ? by.length + " 人" : by.map(function(m){ return String(m.name).slice(0, 4); }).join("、");
          if(!tx){ if(o) o.remove(); return; } if(!o){ o = document.createElement("span"); o.className = "sg"; x.appendChild(o); } if(o.textContent !== tx) o.textContent = tx;
        });
      }
    }
    function rRes(s){
      var r = (M.res || {})[s], x = M.st[s] || []; hist = null; seenN = -1; if(!r){ el.innerHTML = head(); return; }
      var w = r[2], key = "res" + M.r; if(lastKey !== key){ lastKey = key; MG.beep(w > 0 ? "go" : w < 0 ? "bad" : "pop"); }
      var last = M.r >= M.R;
      el.innerHTML = head() + '<div class="jk-rs ' + (w > 0 ? "win" : w < 0 ? "lose" : "") + '"><div class="ar">' + scene(w > 0 ? "win" : w < 0 ? "lose" : "tie") + '</div><h2>' + (w > 0 ? '你贏了！ You win!' : w < 0 ? (r[1] ? r[0] / r[1] : 1) >= 0.8 ? '差一點！ So close!' : '這回合輸了 You lost this round' : '平手！ It\'s a tie!') + '</h2><div class="nb"><b>' + r[0] + '</b><i>：</i><b>' + r[1] + '</b></div>' +
        (r[3] ? '<p>練習回合，不算輸贏 Practice round</p>' : w < 0 && C.lives ? '<p>少一條命 You lose a life　' + hearts(x[0], C.lives) + '</p>' : w > 0 ? '<p>+100 分 points</p>' : w === 0 ? '<p>+50 分 points</p>' : '') + (api.next ? '<p><button type="button" class="mg-btn big primary" data-a="next">' + (last || (C.lives && x[0] < 1) ? '看結果 See results' : '下一回合 Next round') + '</button></p>' : '<p class="note">' + (last ? '最後排行馬上出來 Final ranking is coming…' : '準備下一回合… Next round is coming…') + '</p>') + '</div>';
      el.querySelector("#jk-my").textContent = r[0]; L = [r[1], null, M.r, g];
    }
    function clock(){
      if(!M) return; var e = el.querySelector("#jk-cd"); if(!e) return; var t = Math.max(0, Math.ceil((M.end - now()) / 1000));
      e.parentNode.style.visibility = api.next && M.ph === "res" ? "hidden" : ""; e.textContent = t; e.classList.toggle("hot", M.ph === "play" && t <= 10);
      if(M.ph === "play" && hist) paint();
    }
    function send(k){
      if(!sel.length || !hist || now() > M.end) return; var v = k + sel.slice().sort(function(a, b){ return a - b; }).join(".");
      if(team){ if(!myTurn()) return; lock = now() + 3000; act({ k: "mv", n: hist.n, v: v }); paint(); return; }
      var S = myS(); if(!apply(S, v)) return;
      if(J.r !== M.r) J = { r: M.r }; J = { r: M.r, pk: J.pk == null ? null : J.pk, mv: moves().concat(v) }; save(); render();
    }
    var sug = null;
    function suggest(){ clearTimeout(sug); sug = setTimeout(function(){ if(!hist || stopped || now() < lock) return; var v = sel.join("."), k = hist.n + "|" + v; if(k === sgKey) return; sgKey = k; act({ k: "sg", n: hist.n, v: v }); }, 500); }
    root.onclick = function(e){
      var b; if(!M || stopped) return;
      if((b = e.target.closest("[data-c]"))){ var i = Number(b.dataset.c), at = sel.indexOf(i); if(b.disabled) return; if(at >= 0) sel.splice(at, 1); else if(sel.length >= 5){ MG.toast("最多選 5 張 Up to 5 cards"); return; } else sel.push(i); if(sel.length) MG.beep("pop"); paint(); if(team && turn(hist.n) !== uid) suggest(); return; }
      if((b = e.target.closest("[data-pk]"))){ var p = Number(b.dataset.pk); if(M.ph !== "pick") return; MG.beep("pop"); if(team){ act({ k: "pk", v: p }); el.querySelectorAll("[data-pk]").forEach(function(x){ x.classList.toggle("on", x === b); }); } else { J = { r: M.r, pk: p }; save(); render(); } return; }
      if((b = e.target.closest("[data-jk]"))){ var j = JK[b.dataset.jk]; MG.toast(j.n + "：" + j.d + "　" + j.e, 3500); return; }
      if((b = e.target.closest("[data-a]"))){ var a = b.dataset.a; if(a === "types"){ MG.dialog('<h3>牌型 Hands</h3><p class="note">' + ic("chip") + '籌碼 Chips × ' + ic("star") + '倍率 Mult＝分數 Points</p>' + typesHtml(P.ver) + '<div class="mg-row end"><button class="mg-btn" data-close>關閉 Close</button></div>'); return; } if(a === "quit"){ api.onQuit(); return; } if(a === "next"){ api.next(); return; } if(a === "sort"){ sort = sort === "n" ? "s" : "n"; render(); return; } if(!b.disabled) send(a); }
    };
    unsub.push(fb.on(base + "/m", function(v){
      if(stopped || !v || v.g !== g) return;
      ["pr", "st", "jk", "nm", "tm", "od"].forEach(function(k){ v[k] = v[k] || {}; });
      var k0 = M ? M.r + M.ph : "", k1 = v.r + v.ph; M = v; if(k0 !== k1){ sel = []; lock = 0; if(k0 && M.ph === "play") MG.beep("go"); }
      render();
    }));
    tmr = setInterval(clock, 250);
    return {
      players: function(){ if(!M || stopped) return; if(M.ph === "pick" && team) render(); else if(M.ph === "play" && team) paint(); },
      stop: function(){ stopped = true; clearInterval(tmr); clearTimeout(sug); if(listen.off) try{ listen.off(); }catch(e){} unsub.forEach(function(u){ try{ u(); }catch(e){} }); root.onclick = null; }, finish: function(){ this.stop(); }
    };
  }

  // =====================================================================
  // 一個人玩：裁判和學生畫面都在同一台裝置上跑，資料只放在記憶體（不連資料庫），每回合都跟電腦對戰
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
    var fb = memFb(), cfg = { joker: Object.assign({}, o.joker, { vs: "solo" }), words: o.words || [], lang: o.lang, phon: o.phon, seed: o.seed }, t0 = Date.now(), stopped = false, H = null, St = null;
    var st = { round: 1, startAt: t0, pg: {}, gn: {} }, players = { me: { name: "你 You", at: t0 } }, scores = {};
    function stop(){ if(stopped) return; stopped = true; if(H) H.stop(); if(St) St.stop(); if(cfg.joker.music) MG.music.stop(); }
    H = host(document.createElement("div"), { fb: fb, solo: true, cfg: function(){ return cfg; }, state: function(){ return st; }, players: function(){ return players; }, scores: function(){ return scores; }, base: "x", endRound: function(){
      var x = H.row("me") || []; stop(); MG.beep("end");
      o.onEnd({ s: x[4] || 0, c: x[7] || 0, w: x[8] || 0, n: (x[7] || 0) + (x[8] || 0), rt: 0, time: Date.now() - t0, done: true, rec: [x[1] || 0, x[2] || 0, x[3] || 0] });
    } });
    St = student(root, { fb: fb, cfg: cfg, round: 1, base: "x", uid: "me", players: function(){ return players; }, writeScore: function(v){ scores.me = Object.assign({}, v, { r: 1 }); }, next: function(){ H.next(); }, onQuit: function(){ if(o.onQuit) o.onQuit(); } });
    if(cfg.joker.music) MG.music.play(cfg.joker.music);
    return { stop: stop, finish: stop };
  }
  // 一個人玩的結果
  function resultHtml(r){
    var a = r.rec || [0, 0, 0], win = a[0] > a[2];
    return '<img class="jk-end" src="joker/' + (win ? "champ" : a[0] === a[2] ? "tie" : "bye") + '.jpg" alt=""><h2>' + (win ? "你贏了電腦！ You beat the computer!" : a[0] === a[2] ? "平手！ It's a tie!" : "再挑戰一次！ Try again!") + '</h2><div class="note">總分 Total score</div><div class="big">' + r.s + '</div><div class="grid" style="grid-template-columns:repeat(3,1fr);"><div><small>贏 Won</small><b>' + a[0] + '</b></div><div><small>平手 Tied</small><b>' + a[1] + '</b></div><div><small>輸 Lost</small><b>' + a[2] + '</b></div></div>';
  }

  MG.Joker = { create: create, resultHtml: resultHtml, ic: ic, host: host, student: student, summary: summary, conf: conf, JK: JK, TYPES: TYPES, evalHand: evalHand, replay: replay, botMoves: botMoves, prep: prep, offer: offer, deckOf: deckOf, scoreHand: scoreHand, begin: begin, apply: apply };
})();
