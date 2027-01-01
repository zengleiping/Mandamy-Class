/* 曼米中文 · 新手教學（二）：富士流、黃瓜五兄弟、德國蟑螂、召喚黑貓、爆炸貓、璀璨寶石、嗒寶、拉密、麻將
   寫法和 tut.js 一樣。有兩種版本的遊戲（拉密、麻將、德國蟑螂、嗒寶）照老師選的版本教。 */
(function(){
  var MG = window.MG, T = MG.Tut, S = T.S, A = T.A;
  // 生詞版的教學用這幾個詞示範，不會用到老師的教材
  T.WORDS = [["水果", "shuǐguǒ", "fruit"], ["老師", "lǎoshī", "teacher"], ["咖啡", "kāfēi", "coffee"], ["生日", "shēngrì", "birthday"], ["朋友", "péngyǒu", "friend"], ["游泳", "yóuyǒng", "to swim"], ["便宜", "piányí", "cheap"], ["圖書館", "túshūguǎn", "library"], ["天氣", "tiānqì", "weather"], ["電影", "diànyǐng", "movie"]].map(function(a){ return { w: a[0], p: a[1], tr: { en: a[2] }, e: "" }; });
  function maker(base){ var n = 0; return function(o, t, me){ o.t = Object.assign({ bt: {}, aw: {}, w: [] }, base, t); o.t.k = "y" + (++n); if(o.need) o.t.w = [0]; o.me = Object.assign({ p: 0 }, me); return o; }; }
  var RED = "按紅色的按鈕 Tap the red button";

  // ---------- 富士流 ----------
  S.fuji = function(){
    var s = maker({ nm: ["你", "小安", "大明", "小美"], n: 4, cur: 1, fr: [0, 0, 0, 0], hn: [6, 6, 6, 6], dk: 60, lg: [] }), L = [{ n: 1, k: "play", a: 1, c: 5, s: 5, b: [] }, { n: 2, k: "play", a: 2, c: 8, s: 8, b: [1] }];
    return [
      s({ say: ["目標：最先把手上的牌出完。出牌很簡單，一次一張。", "Goal: be the first to get rid of all your cards. You play one card at a time."], hi: ".fj-h" }, {}, { h: [3, 4, 9, 11, 14, 18] }),
      s({ say: ["大明剛剛出 8，比小安的 5 大，小安的牌就被「沖掉」，要再抽一張。換你出牌，出一張比 8 大的，把大明的牌沖掉！", "大明 played 8, which flushed 小安's 5. Now play a card higher than 8 to flush 大明!"], flow: [['.fj-h [data-c="2"]', '.fj-h [data-c="2"].on', "點「9」 Tap the 9"], ['[data-f="go"]', null, RED]], need: function(v){ return v.c === 9; }, oops: ["這次先出 9 看看", "Try the 9 this time"] }, { cur: 0, fr: [0, 0, 8, 0], hn: [6, 6, 5, 6], lg: L }, { h: [3, 4, 9, 11, 14, 18] }),
      s({ say: ["大明的 8 被沖掉了。現在你的 9 放在自己面前。如果轉一圈回來它還在，就「推過去」了：丟掉，而且不用補牌。", "大明's 8 is gone. Your 9 stays in front of you. If it is still there on your next turn, it goes through: you discard it and do NOT draw."], hi: '[data-seat="0"]' }, { cur: 1, fr: [9, 0, 0, 0], hn: [5, 6, 6, 6], lg: L.concat([{ n: 3, k: "play", a: 0, c: 9, s: 9, b: [2] }]) }, { h: [3, 4, 11, 14, 18] }),
      s({ say: ["一樣的數字會加起來。小安也出 9，你們兩個一起算 18，要比 18 大才沖得掉！", "Equal numbers add up. 小安 also played 9, so together you count as 18. Only a card above 18 can flush you!"], hi: '[data-seat="0"], [data-seat="1"]' }, { cur: 2, fr: [9, 9, 0, 0], hn: [5, 5, 6, 6], lg: [{ n: 4, k: "play", a: 1, c: 9, s: 18, b: [] }] }, { h: [3, 4, 11, 14, 18] }),
      s({ say: ["轉一圈回來了，你的 9 還在，推過去了，手牌少一張！小訣竅：早一點跟別人出一樣的數字，可以一起推過去。", "Your 9 survived and went through: one card fewer! Tip: play the same number as someone else and go through together."], hi: ".fj-h" }, { cur: 0, fr: [0, 0, 0, 0], hn: [5, 5, 6, 6], lg: [{ n: 5, k: "push", a: 0, c: 9, l: [0, 1] }] }, { h: [3, 4, 11, 14, 18] })
    ];
  };

  // ---------- 黃瓜五兄弟 ----------
  S.cuke = function(){
    var s = maker({ nm: ["你", "小安", "大明"], n: 3, ph: "play", cur: 1, tb: [], pt: [0, 0, 0], cu: [0, 0, 0], al: [1, 1, 1], tr: 1, rd: 1, lg: [], ed: null, last: null });
    return [
      s({ say: ["一局有七輪，每輪每人出一張。前面六輪贏了也沒關係，只有一條規則：最後一輪不要贏！", "There are seven rounds, one card each. Only the last round matters: do NOT win it!"], hi: ".fj-h" }, {}, { h: [1, 3, 6, 8, 12, 13, 15] }),
      s({ say: ["大明出了 7。你有兩個選擇：出 7 或更大的牌，或是出自己最小的牌。大牌要早一點用掉，出 13 吧！", "大明 played 7. Either play 7 or higher, or play your lowest card. Get rid of big cards early: play the 13!"], flow: [['.fj-h [data-c="5"]', '.fj-h [data-c="5"].on', "點「13」 Tap the 13"], ['[data-f="go"]', null, RED]], need: function(v){ return v.c === 13; }, oops: ["這次出 13，把大牌用掉", "Play the 13 to get rid of a big card"] }, { cur: 0, tb: [{ p: 1, c: 2 }, { p: 2, c: 7 }], lg: [{ n: 1, k: "play", a: 1, c: 2 }, { n: 2, k: "play", a: 2, c: 7 }] }, { h: [1, 3, 6, 8, 12, 13, 15] }),
      s({ say: ["你最大，贏了這一輪，下一輪由你先出。先出的人出什麼都可以。", "Yours was the highest, so you lead the next round with any card."], hi: ".fj-h" }, { cur: 0, tr: 2, lg: [{ n: 3, k: "win", a: 0, t: 1 }] }, { h: [1, 3, 6, 8, 12, 15] }),
      s({ say: ["最後一輪到了！別人出 9 和 12，你只剩一張 3，不是最大，安全了。出牌吧！", "The last round! Others played 9 and 12. Your last card is a 3, so you are safe. Play it!"], flow: [['.fj-h [data-c="0"]', '.fj-h [data-c="0"].on', "點「3」 Tap the 3"], ['[data-f="go"]', null, RED]], need: function(v){ return v.c === 3; }, oops: ["出 3", "Play the 3"] }, { cur: 0, tr: 7, tb: [{ p: 1, c: 9 }, { p: 2, c: 12 }], lg: [] }, { h: [3] }),
      s({ say: ["大明的 12 最大，所以大明拿到 4 根黃瓜。黃瓜超過五根就出局，留到最後的人贏。小訣竅：留一張小的牌到最後。", "大明's 12 was highest, so 大明 takes 4 cucumbers. More than five and you are out; the last one left wins. Tip: save a low card for the end."], hi: '[data-seat="2"]' }, { cur: 2, tr: 7, tb: [{ p: 1, c: 9 }, { p: 2, c: 12 }, { p: 0, c: 3 }], pt: [0, 0, 4], cu: [0, 0, 4], lg: [] }, { h: [] })
    ];
  };

  // ---------- 德國蟑螂 ----------
  S.roach = function(e, C, P){
    var Z = function(n){ return A(8, n || 0); }, ws = P.ver === "vocab" ? [0, 1, 2, 3, 4, 5, 6, 7] : [0, 1, 2, 3, 4, 5, 6, 7], s = maker({ nm: ["你", "小安", "大明"], n: 3, ki: ws, lim: 4, fu: [Z(), Z(), Z()], hn: [6, 6, 6], cur: 1, ph: "give", fr: -1, q: -1, op: [], lg: [], lo: -1 });
    var nm = function(k){ return P.words && P.words[k] ? P.words[k].w : ["蟑螂", "蝙蝠", "蒼蠅", "蟾蜍"][k]; }, a = nm(0), b = nm(1), F = function(k){ var z = Z(); z[k] = 1; return z; };
    return [
      s({ say: ["這個遊戲只有一個輸的人：同一種牌收到 4 張，就輸了。所以要把牌送給別人！", "Only one person loses this game: whoever collects 4 of the same kind. So give your cards away!"], hi: ".rc-h" }, {}, { h: [0, 0, 1, 2, 4, 6], c: -1 }),
      s({ say: ["輪到你：選一張牌，蓋著給別人，說那是什麼。可以說真的，也可以騙人。這次騙他看看：給「" + a + "」，但是說是「" + b + "」！", "Your turn: give someone a face-down card and say what it is. You may lie. Give the “" + a + "” but say “" + b + "”!"],
        flow: [['.rc-h [data-c="0"]', '.rc-h [data-c="0"].on', "選「" + a + "」 Choose " + a], ['[data-t="1"]', '[data-t="1"].sel', "給小安 Give it to 小安"], ['[data-q="1"]', '[data-q="1"].on', "說是「" + b + "」 Say " + b], ['[data-a="go"]', null, RED]], need: function(v){ return v.c === 0 && v.t === 1 && v.q === 1; }, oops: ["給小安「" + a + "」，說是「" + b + "」", "Give 小安 the " + a + " and say " + b] }, { cur: 0, hn: [6, 6, 6] }, { h: [0, 0, 1, 2, 4, 6], c: -1 }),
      s({ say: ["小安相信你，猜「真的」，猜錯了！那張牌就變成小安的，打開放在他面前。", "小安 believed you and guessed wrong, so the card goes face up in front of 小安."], hi: '[data-t="1"], [data-seat="1"]' }, { cur: 1, fu: [Z(), F(0), Z()], hn: [5, 6, 6], lg: [{ n: 1, k: "give", a: 0, t: 1, q: 1 }, { n: 2, k: "open", a: 1, f: 0, g: "t", c: 0, q: 1, w: 0, l: 1 }] }, { h: [0, 1, 2, 4, 6], c: -1 }),
      s({ say: ["換小安給你一張牌，說是「" + a + "」。你猜真的還是騙人？桌上已經有一張，這次猜「騙人」看看。", "Now 小安 gives you a card and says it is “" + a + "”. True or a lie? Try “Lie” this time."], flow: [['[data-a="f"]', null, "按「騙人」 Tap Lie"]], need: function(v){ return v.a === "f"; }, oops: ["這次按「騙人」", "Tap Lie this time"] }, { cur: 0, ph: "take", fr: 1, q: 0, op: [2], fu: [Z(), F(0), Z()], hn: [5, 5, 6], lg: [{ n: 3, k: "give", a: 1, t: 0, q: 0 }] }, { h: [0, 1, 2, 4, 6], c: -1 }),
      s({ say: ["猜對了！小安騙人，牌要自己收回去。猜錯的話，就是你收。不想猜，也可以先偷看，再傳給下一個人。", "Right! 小安 lied and takes it back. If you are wrong, you keep it. Or you can peek and pass it on."], hi: '[data-t="1"], [data-seat="1"]' }, { cur: 1, fu: [Z(), [1, 0, 1, 0, 0, 0, 0, 0], Z()], hn: [5, 5, 6], lg: [{ n: 3, k: "give", a: 1, t: 0, q: 0 }, { n: 4, k: "open", a: 0, f: 1, g: "f", c: 2, q: 0, w: 1, l: 1 }] }, { h: [0, 1, 2, 4, 6], c: -1 })
    ];
  };

  // ---------- 召喚黑貓 ----------
  S.zam = function(){
    var full = function(){ return A(8, 1); }, s = maker({ nm: ["你", "小安", "大明"], n: 3, rd: 1, gm: 1, gms: 1, ph: "play", cur: 1, q: [], tb: [], hf: [full(), full(), full()], sp: [0, 0, 0], tot: [0, 0, 0], pre: 0, cp: 0, wn: -1, last: false, lg: [] });
    var o = [0, [1, 2, 3, 4, 5, 6, 7, 8], [8, 3, 5, 6, 2, 1, 7, 4]].map(function(l){ return l ? l.map(function(c){ return { c: c, a: 0 }; }) : 0; }), B = function(l){ return [0, 1, 2, 3, 4, 5, 6, 7].map(function(i){ return { c: l && l[i] || 0, a: 0 }; }); };
    return [
      s({ say: ["每個人都有 1 到 8 八張牌。奇怪的是：你看得到別人的牌，但是看不到自己的！", "Everyone has cards 1 to 8. The twist: you can see everyone's cards except your own!"], hi: ".zm-h" }, {}, { h: B(), o: o }),
      s({ say: ["每一輪每個人出一張，數字最大的人收走全部的牌，就是分數。換你了：隨便選一張蓋著的牌！", "Each round everyone plays one card, and the highest number takes them all as points. Your turn: choose any card!"], flow: [['.zm-h [data-c]', '.zm-h [data-c].on', "點一張牌 Tap a card"], ['[data-z="go"]', null, RED]], need: function(v){ return v.k != null; }, oops: ["選一張牌，再按紅色的按鈕", "Choose a card, then tap the red button"] }, { cur: 0, tb: [{ p: 1, c: 3, a: 0 }, { p: 2, c: 5, a: 0 }], lg: [] }, { h: B(), o: o }),
      s({ say: ["打開來是 7，最大！三張牌都是你的，＋3 分。一樣大的話，後出的人贏。", "It was a 7, the highest! You take all three cards: +3 points. In a tie, the later card wins."], hi: '.zm-tb' }, { cur: 2, tb: [{ p: 1, c: 3, a: 0 }, { p: 2, c: 5, a: 0 }, { p: 0, c: 7, a: 0 }], hf: [[1, 1, 1, 1, 0, 1, 1, 1], full(), full()], lg: [] }, { h: B(), o: o }),
      s({ say: ["每張牌還有咒語，例如偷牌、翻牌。不用背：出牌以後，畫面會告訴你要做什麼。有人的牌出完就結束，分數最多的人贏。", "Each card also has a spell, like stealing or flipping. No need to memorise: the screen tells you what to do. When someone runs out of cards, most points wins."], hi: '[data-z="help"]' }, { cur: 1, rd: 2, sp: [1, 0, 0] }, { h: B([0, 2]), o: o })
    ];
  };

  // ---------- 爆炸貓 ----------
  S.boom = function(){
    var s = maker({ nm: ["你", "小安", "大明"], n: 3, ph: "turn", cur: 1, need: 1, al: [1, 1, 1], hn: [5, 8, 8], dk: 24, ek: 2, top: [], dc: {}, a: null, lg: [] }), H = ["df", "sk", "se", "c0", "c0"];
    return [
      s({ say: ["牌堆裡面藏著爆炸貓，抽到就出局！留到最後的人贏。", "Exploding Kittens hide in the deck. Draw one and you are out! The last player left wins."], hi: '[data-pile]' }, {}, { h: H, lg: {} }),
      s({ say: ["輪到你的時候，可以先出牌，也可以不出；最後一定要抽一張。先出「看未來」，偷看牌堆最上面三張！", "On your turn, play cards if you like, then you must draw one. First play See the Future to peek at the top three!"], flow: [['.bm-h [data-c="2"]', '.bm-h [data-c="2"].on', "點「看未來」 Tap See the Future"], ['[data-b="play"]', null, RED]], need: function(v){ return v.p && v.p.length === 1; }, oops: ["只出「看未來」", "Play only See the Future"] }, { cur: 0 }, { h: H, lg: {} }),
      s({ say: ["你看到第一張就是爆炸貓！這時候出「跳過」，就可以不用抽牌。", "The very next card is an Exploding Kitten! Play Skip and you do not have to draw."], flow: [['.bm-h [data-c="1"]', '.bm-h [data-c="1"].on', "點「跳過」 Tap Skip"], ['[data-b="play"]', null, RED]], need: function(v){ return v.p && v.p.length === 1; }, oops: ["出「跳過」", "Play Skip"] }, { cur: 0, top: ["se"], hn: [4, 8, 8] }, { h: ["df", "sk", "c0", "c0"], lg: {}, fu: ["ek", "at", "c1"] }),
      s({ say: ["躲過了！「拆彈」是最重要的牌：抽到爆炸貓的時候，會自動救你一次。", "Safe! Defuse is the most important card: it saves you once when you draw an Exploding Kitten."], hi: '.bm-h [data-c="0"]' }, { cur: 1, top: ["sk"], hn: [3, 8, 8] }, { h: ["df", "c0", "c0"], lg: {} }),
      s({ say: ["上面畫貓的牌單獨沒有用，兩張一樣的一起出，可以抽別人一張牌。如果沒有想出的牌，直接按牌堆抽牌就好。", "Cat cards do nothing alone, but a pair steals a card from someone. If you do not want to play anything, just tap the deck to draw."], hi: '.bm-h [data-c="1"], .bm-h [data-c="2"]' }, { cur: 1, top: ["sk"], hn: [3, 8, 8] }, { h: ["df", "c0", "c0"], lg: {} })
    ];
  };

  // ---------- 璀璨寶石 ----------
  S.gem = function(){
    var G = MG.TG.gem.CARDS, pick = function(l, $, skip){ for(var i = 0; i < G.length; i++) if(G[i].l === l && (!$ || G[i].$.join("") === $) && (skip || []).indexOf(i) < 0) return i; return 0; }, up = [0, 1, 2].map(function(l){ var a = []; [1, 2, 3, 4].forEach(function(k){ for(var i = 0; i < G.length; i++) if(G[i].l === l && G[i].c === k){ a.push(i); break; } }); return a; }), w = pick(0, "01111");
    up[0] = [w].concat(up[0].filter(function(i){ return i !== w; })).slice(0, 4); var O = function(){ return [0, 0, 0, 0, 0, 0]; }, B = function(){ return [0, 0, 0, 0, 0]; }, c = G[w], s = maker({ nm: ["你", "小安", "大明"], n: 3, ph: "turn", cur: 1, bk: [5, 5, 5, 5, 5, 5], dn: [36, 26, 16], up: up, nb: [0, 1, 2, 3], tk: [O(), O(), O()], bo: [B(), B(), B()], pt: [0, 0, 0], cn: [0, 0, 0], rl: [[], [], []], vi: [], gs: [], stk: 0, last: false, nw: -1, lg: [] });
    var one = B(); one[c.c] = 1;
    return [
      s({ say: ["目標：買卡片，先拿到 15 分。每次輪到你，只做一件事：拿寶石，或是買一張卡。", "Goal: buy cards and reach 15 points. On each turn do just ONE thing: take gems, or buy a card."], hi: '.gb > .gk, .gb > .gr' }, {}, { r: [] }),
      s({ say: ["先看這張卡：下面的圓圈是價錢，要藍、綠、紅、黑各一個。你還沒有寶石，所以先拿三個不同顏色的：藍、綠、紅。", "Look at this card: the circles are its price: one blue, green, red and black. You have no gems yet, so take three colours: blue, green, red."], flow: [['[data-g="1"]', '[data-g="1"].on', "點藍色 Tap blue"], ['[data-g="2"]', '[data-g="2"].on', "點綠色 Tap green"], ['[data-g="3"]', '[data-g="3"].on', "點紅色 Tap red"], ['[data-b="take"]', null, RED]], need: function(v){ return v.k === "take" && v.c.slice().sort().join("") === "123"; }, oops: ["拿藍、綠、紅各一個", "Take blue, green and red"] }, { cur: 0 }, { r: [] }),
      s({ say: ["過了一輪，你又拿到黑色的，夠了！點這張卡，把它買下來。", "One round later you also got a black gem. That is enough! Tap this card and buy it."], flow: [['[data-id="' + w + '"]', '[data-b="buy"]', "點這張卡 Tap this card"], ['[data-b="buy"]', null, "買下來 Buy it"]], need: function(v){ return v.k === "buy" && v.id === w; }, oops: ["買亮起來的那一張", "Buy the highlighted card"] }, { cur: 0, tk: [[0, 1, 1, 1, 1, 0], O(), O()], bk: [5, 4, 4, 4, 4, 5] }, { r: [] }),
      s({ say: ["買過的卡永遠是你的，而且每張可以抵一個同顏色的寶石，所以越買越便宜！寶石用掉就還回去。", "A bought card is yours forever, and it counts as one gem of its colour every time. So everything gets cheaper! Spent gems go back."], hi: '.gme' }, { cur: 1, bo: [one, B(), B()], cn: [1, 0, 0], up: [[up[1][0]].map(function(){ return G.map(function(_, i){ return i; }).filter(function(i){ return G[i].l === 0 && up[0].indexOf(i) < 0; })[0]; }).concat(up[0].slice(1)), up[1], up[2]] }, { r: [] }),
      s({ say: ["有分數的卡，數字寫在左上角。先買便宜的卡，再買上面貴的卡拿分數。最上面的貴族，只要你的卡片夠了就會自己來，＋3 分。", "Points are at the top left of a card. Buy cheap cards first, then the expensive ones. Nobles at the top visit you (+3) once you own enough cards."], hi: ".gns" }, { cur: 1, bo: [one, B(), B()], cn: [1, 0, 0] }, { r: [] })
    ];
  };

  // ---------- 嗒寶 ----------
  S.dobble = function(e, C, P){
    var DB = MG.TG.dobble, sd = 7, D = DB.deck(P, sd), m = C.mode, vo = P.ver === "vocab", th = vo ? "詞" : "圖案", te = vo ? "word" : "picture", my = 1, mid = 0, o1 = 2, o2 = 3, N = D.cs.length, sy;
    var base = { nm: ["你", "小安", "大明"], n: 3, sd: sd, m: m, vo: vo, c: m === "potato" || m === "triplet" ? -1 : mid, top: [my, o1, o2], cn: [1, 1, 1], h: [1, 1, 1], tb: [], pile: 40, rd: 1, rds: 5, lg: null, lo: null }, s = maker(base), goal = { tower: ["找到就把中間的牌拿走，拿最多張的人贏。", "Find it first and you take the middle card. Most cards wins."], well: ["找到就把自己的牌丟到中間，先丟完的人贏。", "Find it first and you throw your card away. First to run out wins."], potato: ["找到就把你的牌全部丟給他。拿到最少張的人贏。", "Find it and give them all your cards. Fewest cards wins."], gift: ["找到就把中間的牌塞給他。拿到最少張的人贏。", "Find it and give them the middle card. Fewest cards wins."], triplet: ["找到就拿走那三張，拿最多張的人贏。", "Find them and take the three cards. Most cards wins."] }[m];
    if(m === "triplet"){ var hit = null, tb; for(sy = 0; sy < D.sy.length && !hit; sy++){ var a = []; for(var i = 0; i < N; i++) if(D.cs[i].indexOf(sy) >= 0) a.push(i); if(a.length >= 3) hit = { s: sy, a: a.slice(0, 3) }; } tb = hit.a.slice(); for(i = 0; tb.length < 9; i++) if(tb.indexOf(i) < 0 && D.cs[i].indexOf(hit.s) < 0) tb.push(i); tb = [tb[3], tb[0], tb[4], tb[5], tb[1], tb[6], tb[7], tb[8], tb[2]];
      var z = function(id){ return '[data-id="' + id + '"] [data-s="' + hit.s + '"]'; };
      return [ s({ say: ["大家一起搶，不用等別人。桌上有九張牌，" + goal[0], "Everyone plays at the same time. " + goal[1]], hi: ".db-nine" }, { tb: tb }, {}), s({ say: ["有一個" + th + "出現在三張牌上。先點第一個，再點另外兩張上一樣的！", "One " + te + " is on three cards. Tap it on all three!"], flow: [[z(hit.a[0]), z(hit.a[0]) + ".on", "點第一個 Tap the first"], [z(hit.a[1]), z(hit.a[1]) + ".on", "點第二個 Tap the second"], [z(hit.a[2]), null, "點第三個 Tap the third"]], need: function(v){ return v.a && v.s === hit.s; }, oops: ["找亮起來的那一個", "Find the highlighted one"] }, { tb: tb }, {}), s({ say: ["找到了！三張都是你的。真的玩的時候不會亮起來，要自己找喔！", "You got all three! In the real game nothing lights up, so look carefully!"] }, { tb: tb, cn: [3, 0, 0] }, {}) ]; }
    var grid = m === "potato" || m === "gift", x = m === "gift" ? DB.common(D, mid, o1)[0] : m === "potato" ? DB.common(D, my, o1)[0] : DB.common(D, mid, my)[0], sel = grid ? '.db-o[data-t="1"] [data-s="' + x + '"]' : '.db-me [data-s="' + x + '"]', A1 = m === "gift" ? "中間的牌和小安的牌" : m === "potato" ? "你的牌和小安的牌" : "中間的牌和你的牌", A2 = m === "gift" ? "the middle card and 小安's card" : m === "potato" ? "your card and 小安's card" : "the middle card and your card";
    return [
      s({ say: ["大家一起搶，不用等別人！任兩張牌，一定有一個一樣的" + th + "，也只有一個。", "Everyone plays at the same time! Any two cards share exactly one " + te + "."], hi: m === "gift" ? '.db-mid .db-c, .db-o[data-t="1"] .db-c' : m === "potato" ? '.db-me .db-c, .db-o[data-t="1"] .db-c' : ".db-c" }, {}, {}),
      s({ say: ["看" + A1 + "：一樣的" + th + "在這裡！" + (vo ? "字、讀音、翻譯都算同一個詞。" : "大小和方向可能不一樣。") + "點它！", "Look at " + A2 + ". The matching " + te + " is here! " + (vo ? "The word, its sound and its meaning all match." : "Size and direction may differ.") + " Tap it!"], hi: '[data-s="' + x + '"]', flow: [[sel, null, "點一樣的" + th + " Tap the match", '[data-s="' + x + '"]']], need: function(v){ return v.s === x; }, oops: ["找亮起來的那一個", "Find the highlighted one"] }, {}, {}),
      s({ say: ["就是這樣！" + goal[0] + "點錯要停 2 秒，所以看清楚再點。真的玩的時候不會亮起來喔！", "That is it! " + goal[1] + " A wrong tap stops you for 2 seconds. In the real game nothing lights up!"], hi: ".db-st" }, {}, {})
    ];
  };

  // ---------- 拉密 ----------
  S.rummi = function(e, C, P){
    var vo = P.ver !== "num", D = MG.TG.rummi.deck(P, 5, 3), s = maker({ nm: ["你", "小安", "大明"], n: 3, sd: 5, bd: [], nw: [], lg: null, op: [0, 0, 0], hn: [7, 11, 11], pile: 60, need: vo ? 0 : 30, left: 0 });
    if(!vo){
      var T1 = function(c, n){ return c * 13 + n - 1; }, h = [T1(0, 11), T1(1, 11), T1(2, 11), T1(1, 4), T1(1, 5), T1(3, 2), T1(3, 8)], run = [T1(1, 6), T1(1, 7), T1(1, 8)], b0 = h.slice(0, 3);
      var tap = function(i){ return ['.rm-hd [data-i="' + i + '"]', '[data-i="' + i + '"].on, .rm-bd [data-i="' + i + '"]', "點亮起來的牌 Tap the lit tile"]; };
      return [
        s({ say: ["目標：最先把手上的牌出完。牌要「湊成一組」才能放到桌上。", "Goal: be the first to play all your tiles. Tiles go on the table in sets."], hi: ".rm-hd" }, {}, { h: h }),
        s({ say: ["第一種：數字一樣、顏色不一樣，3 張以上。你有三張 11！第一次出牌加起來要滿 30 分，11＋11＋11＝33，夠了。", "Set type 1: same number, different colours, 3 or more. You have three 11s! Your first play must total 30 points: 33 is enough."], flow: [tap(h[0]), tap(h[1]), tap(h[2]), ['[data-r="new"]', '.rm-bd [data-i="' + h[0] + '"]', "按「放成一組」 Tap Make a set"], ['[data-r="done"]', null, "按「出牌」 Tap Done"]], need: function(v){ return v.k === "p"; }, oops: ["先別抽牌，把三張 11 放成一組", "Do not draw yet: make a set with the three 11s"] }, { cur: 0 }, { h: h }),
        s({ say: ["第二種：同一個顏色、數字連在一起，也是 3 張以上。小安放了紅色的 6、7、8。你有紅色的 4、5，可以直接接上去！", "Set type 2: a run in one colour, 3 or more. 小安 played red 6, 7, 8. You have red 4 and 5, so add them!"], flow: [tap(h[3]), tap(h[4]), ['.rm-s:nth-child(2) [data-r="to"]', '.rm-bd [data-i="' + h[3] + '"]', "按「＋」放到這一組 Tap ＋"], ['[data-r="done"]', null, "按「出牌」 Tap Done"]], need: function(v){ return v.k === "p"; }, oops: ["先別抽牌，把 4 和 5 接上去", "Do not draw yet: add the 4 and 5"] }, { cur: 0, bd: [b0, run], op: [1, 1, 0], hn: [4, 8, 11] }, { h: h.slice(3) }),
        s({ say: ["不能出牌，就按「抽一張」。也可以用手指拖牌，或是把桌上的組拆開重新排，只要最後每一組都對就好。", "If you cannot play, tap Draw. You can also drag tiles, or rearrange the sets on the table, as long as every set is right at the end."], hi: '[data-r="draw"]', need: null }, { cur: 1, bd: [b0, [T1(1, 4), T1(1, 5)].concat(run)], op: [1, 1, 0], hn: [2, 8, 11] }, { h: h.slice(5) })
      ];
    }
    var by = {}; D.forEach(function(t, i){ if(t.j) return; by[t.g] = by[t.g] || {}; if(by[t.g][t.k] == null) by[t.g][t.k] = i; }); var q = function(g, k){ return by[g][k]; }, word = function(g){ return D[q(g, "w")].v; }, H = [q(0, "p"), q(1, "w"), q(0, "w"), q(2, "t"), q(1, "t"), q(3, "w"), q(0, "t")], tp = function(i){ return ['.rm-hd [data-i="' + i + '"]', '[data-i="' + i + '"].on, .rm-bd [data-i="' + i + '"]', "點亮起來的牌 Tap the lit tile"]; }, one = [q(0, "w"), q(0, "p"), q(0, "t")];
    return [
      s({ say: ["目標：最先把手上的牌出完。牌有三種：詞語、讀音、翻譯（有的還有圖片）。", "Goal: be the first to play all your tiles. Tiles show a word, its sound, or its meaning (sometimes a picture)."], hi: ".rm-hd" }, {}, { h: H }),
      s({ say: ["同一個生詞的牌，2 到 4 張就是一組。你有「" + word(0) + "」的詞語、讀音、翻譯，放到桌上吧！", "Two to four tiles of the SAME word make a set. You have the word, sound and meaning of “" + word(0) + "”. Play them!"], flow: [tp(one[0]), tp(one[1]), tp(one[2]), ['[data-r="new"]', '.rm-bd [data-i="' + one[0] + '"]', "按「放成一組」 Tap Make a set"], ['[data-r="done"]', null, "按「出牌」 Tap Done"]], need: function(v){ return v.k === "p" && v.b[0] && v.b[0].length === 3; }, oops: ["把「" + word(0) + "」的三張牌放成一組", "Make a set with the three “" + word(0) + "” tiles"] }, { cur: 0 }, { h: H }),
      s({ say: ["桌上有別人放的「" + word(3) + "」。你手上也有一張，可以直接加進去！", "Someone played “" + word(3) + "” tiles. You have one too, so add it to their set!"], flow: [tp(q(3, "w")), ['.rm-s:nth-child(2) [data-r="to"]', '.rm-bd [data-i="' + q(3, "w") + '"]', "按「＋」放到這一組 Tap ＋"], ['[data-r="done"]', null, "按「出牌」 Tap Done"]], need: function(v){ return v.k === "p"; }, oops: ["先別抽牌，把「" + word(3) + "」加到桌上那一組", "Do not draw yet: add the tile to that set"] }, { cur: 0, bd: [one, [q(3, "p"), q(3, "t")]], op: [1, 1, 0], hn: [4, 9, 11] }, { h: [q(1, "w"), q(2, "t"), q(1, "t"), q(3, "w")] }),
      s({ say: ["不能出牌，就按「抽一張」。也可以用手指拖牌。放錯的組會變紅色，再改就好。先出完的人贏！", "If you cannot play, tap Draw. You can also drag tiles. A wrong set turns red, so just fix it. First to run out wins!"], hi: '[data-r="draw"]' }, { cur: 1, bd: [one, [q(3, "w"), q(3, "p"), q(3, "t")]], op: [1, 1, 0], hn: [3, 9, 11] }, { h: [q(1, "w"), q(2, "t"), q(1, "t")] })
    ];
  };

  // ---------- 麻將（教學用 7 張牌：兩組加一對） ----------
  S.mj = function(e, C, P){
    var vo = P.ver !== "num", hd = C.hand, D = MG.TG.mj.deck(P, 5, hd), m = (hd - 1) / 3, NM = ["你", "小安", "大明", "小美"], s = maker({ nm: NM, n: 4, sd: 5, hd: hd, V: vo ? 1 : 0, no: 1, hs: 2, dl: 0, pt: [0, 0, 0, 0], hn: [7, 7, 7, 7], md: [[], [], [], []], rv: [], lt: null, cur: 1, ph: "turn", pile: 60, lg: [{ t: "deal", a: 0, b: -1 }], re: null, ah: null, ok: [] });
    var used = {}, id = function(y){ for(var i = 0; i < D.length; i++) if(D[i].y === y && !used[i]){ used[i] = 1; return i; } return 0; }, qs = function(g){ var o = []; D.forEach(function(t){ if(t.g === g && o.indexOf(t.y) < 0) o.push(t.y); }); return o.sort(function(a, b){ return a - b; }); }, a, b, c, x, out, lose;
    if(vo){ var g0 = qs(0), g1 = qs(1), g2 = qs(2), g3 = qs(3); a = g0.slice(0, 3).map(id); b = g1.slice(0, 2).map(id); x = id(g1[2]); c = [id(g2[0])]; lose = id(g3[0]); out = id(g2[1]); }
    else { a = [0, 1, 2].map(id); b = [id(13), id(14)]; x = id(15); c = [id(31)]; lose = id(27); out = id(31); }   // 一二三萬、五六筒（等七筒）、中
    var w = vo ? D[a[0]].w.w : "", w1 = vo ? D[b[0]].w.w : "", w2 = vo ? D[c[0]].w.w : "", hand = a.concat(b, c), set1 = vo ? '同一個生詞的 3 種牌（詞語、讀音、翻譯、圖片）就是一組，像「' + w + '」' : '3 張連號（一萬二萬三萬）或 3 張一樣的，就是一組';
    return [
      s({ say: ["目標：把手上的牌湊成「幾組，加一對」。" + set1 + "。", vo ? "Goal: turn your hand into sets plus one pair. Three different tiles for the same word make a set, like “" + w + "”." : "Goal: turn your hand into sets plus one pair. Three in a row, or three of the same tile, make a set."], hi: a.map(function(i){ return '.mj-h [data-i="' + i + '"]'; }).join(",") }, {}, { h: hand.concat(lose), dr: -1, o: null }),
      s({ say: ["輪到你會自動抽一張牌，再丟掉一張沒有用的。" + (vo ? "這張跟別的牌都不是同一個詞，" : "這張「東」湊不成組，") + "丟掉它。", "On your turn you draw a tile, then discard a useless one. " + (vo ? "This one does not match any other word, so discard it." : "The East tile does not fit anything, so discard it.")], flow: [['.mj-h [data-i="' + lose + '"]', '.mj-h [data-i="' + lose + '"].on', "點這張 Tap this tile"], ['[data-m="dis"]', null, "按「丟掉」 Tap Discard"]], need: function(v){ return v.k === "d" && v.i === lose; }, oops: ["丟掉亮起來的那一張", "Discard the highlighted tile"] }, { cur: 0, hn: [8, 7, 7, 7] }, { h: hand.concat(vo ? [out] : [out], [lose]), dr: lose, o: null }),
      s({ say: vo ? ["小美丟了一張「" + w1 + "」的牌，你正好有另外兩張，可以拿來湊一組！先按「湊一組」，再選那兩張。", "小美 discarded a “" + w1 + "” tile, and you have two more. Tap Make a set, then choose those two."] : ["上一個人丟了「七筒」，你有五筒和六筒，可以「吃」，湊成連號！", "The player before you discarded 7 dots. You have 5 and 6, so you can Chow to make a run!"],
        flow: vo ? [['[data-m="pick"]', '[data-m="set"]', "按「湊一組」 Tap Make a set"], ['.mj-h [data-i="' + b[0] + '"]', '.mj-h [data-i="' + b[0] + '"].on', "選這張 Choose this"], ['.mj-h [data-i="' + b[1] + '"]', '.mj-h [data-i="' + b[1] + '"].on', "選這張 Choose this"], ['[data-m="set"]', null, "按「湊好了」 Tap Done"]] : [['[data-m="take"]', null, "按「吃」 Tap Chow"]], need: function(v){ return v.k === "set" || v.k === "chi"; }, oops: ["這張有用，拿下來！", "You need this tile. Take it!"] },
        { cur: 3, ph: "claim", rv: [{ s: 0, i: lose }, { s: 3, i: x }], lt: { s: 3, i: x }, lg: [{ t: "d", a: 3, b: -1 }] }, { h: hand.concat(out), dr: -1, o: vo ? [{ k: "set" }] : [{ k: "chi", ts: b }] }),
      s({ say: ["現在兩組都好了，還有一對" + (vo ? "（同一個詞的兩張：「" + w2 + "」）" : "（兩張「中」）") + "。全部湊好的時候，會出現紅色的「胡」，按下去就贏了！", "Two sets done, plus a pair. When your hand is complete, a red Win button appears. Tap it!"], flow: [['[data-m="hu"]', null, "按「胡」 Tap Win"]], need: function(v){ return v.k === "hu"; }, oops: ["按紅色的「胡」！", "Tap the red Win button!"] }, { cur: 0, md: [[{ t: b.concat(x), x: x }], [], [], []], hn: [5, 7, 7, 7], rv: [{ s: 0, i: lose }], lg: [{ t: vo ? "set" : "chi", a: 0, b: 3 }] }, { h: hand.filter(function(i){ return b.indexOf(i) < 0; }).concat(out), dr: out, o: null }),
      s({ say: ["你會了！這次的牌比較多，要湊 " + m + " 組加一對。別人丟牌的時候，如果有你能用的，畫面會問你要不要。", "You got it! In this game you need " + m + " sets plus a pair. When someone discards a tile you can use, the screen will ask you."], hi: ".mj-rv" }, { cur: 1, rv: [{ s: 0, i: lose }] }, { h: hand.concat(out), dr: -1, o: null })
    ];
  };
})();
