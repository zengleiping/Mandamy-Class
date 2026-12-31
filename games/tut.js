/* 曼米中文 · 新手教學：用真的遊戲畫面，一步一步帶著玩（三國殺、情書）
   一步是 { say:[中文, English], t:公開的牌局, me:自己的牌, hi:"要圈起來的東西", flow:[[要按的東西, 按好之後會出現的東西, 提示]…], need:function(動作){ 對不對 }, oops }
   有 need 的步驟要自己動手做對才會往下走；沒有的按「下一步」。牌局都是寫死的，跟真的房間、分數完全沒有關係。 */
(function(){
  var MG = window.MG, T = MG.Tut = {}, S = {}, cur = null;
  function A(n, v){ var a = []; while(a.length < n) a.push(typeof v === "function" ? v() : v); return a; }

  // ---------- 情書 ----------
  S.love = function(){
    var NM = ["你", "小安", "大明"], b = { nm: NM, n: 3, bt: {}, aw: {}, w: [], rd: 1, ph: "play", cur: 0, al: [1, 1, 1], pr: [0, 0, 0], tk: [0, 0, 0], goal: 5, dp: [[], [], []], dk: 14, up: [], old: false, lg: [], rv: null, wn: [], sp: -1, one: false }, n = 0;
    function s(o, t, me){ o.t = Object.assign({}, b, t); o.t.k = "x" + (++n); if(o.need) o.t.w = [0]; o.me = Object.assign({ p: 0, pv: null }, me); return o; }
    var l1 = { n: 2, k: "play", a: 0, c: 1, t: 1, g: 5, o: 1 }, l2 = { n: 3, k: "play", a: 2, c: 2, t: 0 }, l3 = { n: 4, k: "play", a: 0, c: 3, t: 2, o: 2 };
    return [
      s({ say: ["每個人手上只有一張牌，別人看不到。牌上的數字越大越厲害。", "Everyone holds just one card, and keeps it secret. Bigger numbers are stronger."], hi: ".lv-h .lv-c" }, { cur: 2 }, { h: [3] }),
      s({ say: ["輪到你的時候，先抽一張，再從兩張裡面打一張。打出「守衛」可以猜別人的牌，猜對他就出局。偷偷告訴你：小安手上是「王子」！", "On your turn you draw a card, then play one of the two. The Guard lets you guess a card. Psst: 小安 has the Prince!"],
        flow: [['.lv-h .v1', '.lv-h .v1.on', "點「守衛」 Tap the Guard"], ['[data-t="1"]', '.sel[data-t="1"]', "選小安 Choose 小安"], ['[data-g="5"]', '[data-g="5"].on', "猜「王子」 Guess the Prince"], ['[data-l="go"]', null, "按紅色的按鈕 Tap the red button"]],
        need: function(v){ return v.c === 1 && v.t === 1 && v.g === 5; }, oops: ["用「守衛」，選小安，猜「王子」", "Use the Guard, choose 小安, guess the Prince"] }, { cur: 0 }, { h: [3, 1] }),
      s({ say: ["猜對了！小安出局。中間這一格會告訴你剛剛發生什麼事。", "Right! 小安 is out. This box always tells you what just happened."], hi: ".lv-ev" }, { cur: 2, al: [1, 0, 1], dp: [[1], [5], []], lg: [l1], dk: 13 }, { h: [3] }),
      s({ say: ["換大明。他打出「神父」，偷看了你的牌。打出來的牌都會留在名字下面，可以拿來猜他手上還有什麼。", "大明 played the Priest and looked at your card. Played cards stay under each name, so you can guess what is left."], hi: '[data-seat="2"]' }, { cur: 2, al: [1, 0, 1], dp: [[1], [5], [2]], lg: [l1, l2], dk: 12 }, { h: [3] }),
      s({ say: ["你抽到公主，數字最大！但是公主打出去就輸了，所以要留著。打另外一張「男爵」：兩個人比大小，小的出局。", "You drew the Princess, the highest card! If you play her you lose, so keep her. Play the Baron: compare cards, and the lower one is out."],
        flow: [['.lv-h .v3', '.lv-h .v3.on', "點「男爵」 Tap the Baron"], ['[data-l="go"]', null, "按紅色的按鈕 Tap the red button"]], need: function(v){ return v.c === 3; }, oops: ["公主打出去就出局了！打「男爵」", "Never play the Princess! Play the Baron"] }, { cur: 0, al: [1, 0, 1], dp: [[1], [5], [2]], lg: [l1, l2], dk: 11 }, { h: [3, 9] }),
      s({ say: ["你是 9，大明只有 4，大明出局。只剩你一個，你拿到 1 顆愛心！先拿到規定的愛心，就贏了。如果牌堆先抽完，就比誰手上的數字大。", "You had 9, 大明 had 4. You are the last one left, so you win a heart! Collect enough hearts to win. If the deck runs out first, the highest card wins."], hi: ".lv-end" }, { cur: 0, ph: "show", al: [1, 0, 0], tk: [1, 0, 0], dp: [[1, 3], [5], [2, 4]], lg: [l1, l2, l3], rv: [9, -1, -1], wn: [0], one: true }, { h: [9], pv: { k: 3, t: 2, c: 4, m: 9 } }),
      s({ say: ["牌不用背，每張牌下面都有寫。真的不知道要出什麼，就按「幫我想」。", "No need to memorise the cards: each one explains itself. If you are stuck, tap Hint."], hi: ".lv-ft" }, { cur: 0, w: [0] }, { h: [2, 4] })
    ];
  };

  // ---------- 三國殺（畫面用原版的） ----------
  S.sgs = function(easy){
    var X = MG.SgsStd, DK = X.DK, used = {}; function c(k, r){ for(var i = 0; i < DK.length; i++) if(DK[i].k === k && !used[i] && (r == null || DK[i].s % 2 === r)){ used[i] = 1; return i; } return 0; }
    var sha = c("sha", 0), sha2 = c("sha", 0), shan = c("shan"), tao = c("tao"), dao = c("qinglong"), wu = c("wu"), e1 = c("sha", 0), e2 = c("sha", 0), n = 0, NM = ["你", "大明", "小安", "小美"];
    var b = { std: 1, nm: NM, n: 4, bt: {}, aw: {}, w: [], ph: "play", cur: 0, pile: 70, tb: [], lg: [], win: "", hr: ["machao", "caocao", "sunquan", "zhenji"], hp: [4, 2, 4, 3], mx: [4, 4, 4, 3], al: [1, 1, 1, 1], hn: [4, 4, 4, 4], eq: [{}, {}, {}, {}], jd: [[], [], [], []], rl: ["", "Z", "", ""], hid: 0, play: 0 }, k0 = [sha, shan, tao, dao];
    function s(o, t, me){ o.t = Object.assign({}, b, t); o.t.k = "x" + (++n); o.t.w = [o.need ? 0 : o.t.cur || 1]; o.me = Object.assign({ p: 0, h: k0, r: "F", q: null }, me); o.t.hn = o.t.hn.slice(); o.t.hn[0] = o.me.h.length; return o; }
    function play(o){ return { m: "換你出牌！|Your turn! Play your cards", no: "結束出牌|End turn", play: 1, o: o }; } function log(l){ return l.map(function(m, i){ return { m: m, n: i + 1 }; }); }
    var S1 = { l: "殺|Slash", as: "sha", cs: [sha], n: [1, 1], tg: [1, 3], tn: [1, 1] }, W1 = { l: "裝備|Equip", as: "qinglong", cs: [dao], n: [1, 1], eq: "w" }, T1 = { l: "桃|Peach", as: "tao", cs: [tao], n: [1, 1] };
    return [
      s({ say: ["一開始每個人會拿到一個祕密身分。你是「反賊」，目標是打倒「主公」大明。只有主公是公開的，其他人是誰要自己猜。", "Everyone gets a secret role. You are a Rebel: defeat the Lord, 大明. Only the Lord is known. You have to guess the others."], hi: '.sg-me .gl, .sg-tb [data-seat="1"]' }),
      s({ say: ["<b>主公、忠臣</b>是一隊，要打倒所有反賊和內奸。<b>反賊</b>是一隊，打倒主公就贏。<b>內奸</b>自己一個人，要留到最後再打倒主公。看誰打主公、誰幫主公，就能猜出身分。", "The Lord and Loyalists are one team. The Rebels are the other. The Spy is alone and must be the last one standing with the Lord. Watch who attacks the Lord!"], hi: ".sg-tb" }),
      s({ say: ["綠色的是血，沒有血就倒下。上面是別人，下面是你和你的牌。", "Green gems are health. At zero you are out. The others are at the top. You and your cards are at the bottom."], hi: ".sg-p .hp" }),
      s({ say: ["輪到你會先抽 2 張牌，然後可以出牌。「殺」就是攻擊。打主公看看！", "On your turn you draw 2 cards, then play. Slash is an attack. Attack the Lord!"],
        flow: [['.sg-h [data-c="' + sha + '"]', '.sg-h .on[data-c="' + sha + '"]', "點「殺」 Tap Slash"], ['[data-seat="1"]', '.pick[data-seat="1"]', "點大明 Tap 大明"], ['[data-go]', null, "按「出牌」 Tap Play"]], need: function(v){ return v.o === 0 && v.t && v.t[0] === 1; }, oops: ["點「殺」，再點大明", "Tap Slash, then 大明"] }, { play: 1 }, { q: play([S1]) }),
      s({ say: ["大明沒有「閃」，扣 1 血！一個回合只能出一張「殺」。沒有要做的事，就按「結束出牌」換下一個人。", "大明 had no Dodge and lost 1 HP! You can Slash once per turn. When you are done, tap End turn."], flow: [['.sg-bt [data-o="-1"]', null, "按「結束出牌」 Tap End turn"]], need: function(v){ return v.o === -1; }, oops: ["這次先按「結束出牌」", "Tap End turn this time"] },
        { play: 1, hp: [4, 1, 4, 3], tb: [sha], lg: log(["#0 對 #1 用「殺」|#0 used Slash on #1", "💥 #1 扣 1 血|#1 lost 1 HP"]) }, { h: [shan, tao, dao], q: play([]) }),
      s({ say: ["換小安。他對你出「殺」！看到紅色的橫條，就是要你決定。用「閃」躲開。", "小安 attacks you! A red bar means you must decide. Use Dodge."], flow: [['.sg-h [data-c="' + shan + '"]', '.sg-h .on[data-c="' + shan + '"]', "點「閃」 Tap Dodge"], ['[data-go]', null, "按「閃」的按鈕 Tap the button"]], need: function(v){ return v.o === 0; }, oops: ["不出就會扣 1 血。這次用「閃」", "You would lose 1 HP. Use Dodge this time"] },
        { cur: 2, hp: [4, 1, 4, 3], tb: [e1], lg: log(["#2 對 #0 用「殺」|#2 used Slash on #0"]) }, { h: [shan, tao, dao], q: { m: "#2 對你用「殺」，要出「閃」嗎？|#2 used Slash on you. Play a Dodge?", no: "不出|No", o: [{ l: "閃|Dodge", as: "shan", cs: [shan], n: [1, 1] }] } }),
      s({ say: ["躲開了！可是小美也來打你，這次沒有「閃」，扣 1 血。<b>小安和小美都打你，他們可能是忠臣。</b>", "Dodged! But 小美 hit you too, and you had no Dodge left. They both attack you, so they may be Loyalists."], hi: ".sg-me .hp, .sg-m" }, { cur: 3, hp: [3, 1, 4, 3], tb: [e2], lg: log(["#0 出了「閃」|#0 played Dodge", "#3 對 #0 用「殺」|#3 used Slash on #0", "💥 #0 扣 1 血|#0 lost 1 HP"]) }, { h: [tao, dao] }),
      s({ say: ["又輪到你了。受傷的時候可以用「桃」，回 1 血。", "Your turn again. When you are hurt, use a Peach to heal 1 HP."], flow: [['.sg-h [data-c="' + tao + '"]', '.sg-h .on[data-c="' + tao + '"]', "點「桃」 Tap Peach"], ['[data-go]', null, "按「出牌」 Tap Play"]], need: function(v){ return v.o === 0; }, oops: ["先點「桃」", "Tap the Peach first"] }, { play: 1, hp: [3, 1, 4, 3], lg: log(["#0 抽了 2 張牌|#0 drew 2"]) }, { h: [tao, dao, sha2, wu], q: play([T1]) }),
      easy ? null : s({ say: ["「殺」不是誰都打得到。隔壁的人距離是 1，隔一個人是 2。武器上的數字是可以打多遠。裝備「青龍偃月刀」就可以打到距離 3。", "You can only hit players within range. Your neighbour is at distance 1, the next one is 2. A weapon shows how far you can reach. Equip the Green Dragon Blade: range 3."],
        flow: [['.sg-h [data-c="' + dao + '"]', '.sg-h .on[data-c="' + dao + '"]', "點「青龍偃月刀」 Tap the blade"], ['[data-go]', null, "按「出牌」 Tap Play"]], need: function(v){ return v.o === 0; }, oops: ["先裝備武器", "Equip the weapon first"] }, { play: 1, hp: [4, 1, 4, 3], lg: log(["🍑 #0 用「桃」，回 1 血|#0 used Peach: +1 HP"]) }, { h: [dao, sha2, wu], q: play([W1]) }),
      s({ say: ["除了「殺、閃、桃」，還有很多特別的牌。點一下牌就有說明；灰色的牌現在不能用，點它會告訴你為什麼。最後，主公只剩 1 血，再打他一次！", "There are many special cards too. Tap a card to read it. Grey cards cannot be used now: tap one to see why. The Lord has 1 HP left. Attack again!"],
        flow: [['.sg-h [data-c="' + sha2 + '"]', '.sg-h .on[data-c="' + sha2 + '"]', "點「殺」 Tap Slash"], ['[data-seat="1"]', '.pick[data-seat="1"]', "點大明 Tap 大明"], ['[data-go]', null, "按「出牌」 Tap Play"]], need: function(v){ return v.t && v.t[0] === 1; }, oops: ["點「殺」，再點大明", "Tap Slash, then 大明"] }, { play: 1, hp: [4, 1, 4, 3], eq: [easy ? {} : { w: dao }, {}, {}, {}] }, { h: [sha2, wu], q: play([{ l: "殺|Slash", as: "sha", cs: [sha2], n: [1, 1], tg: easy ? [1, 3] : [1, 2, 3], tn: [1, 1] }]) }),
      s({ say: ["主公倒下了，反賊贏！你已經會玩了。玩的時候不知道怎麼辦，就按「幫我想」，它會幫你選好牌，要不要用還是你決定。", "The Lord is down. The Rebels win! Now you can play. If you are stuck, tap Hint. It picks a move for you, and you decide whether to use it."], hi: '.sg-tb [data-seat="1"], [data-hint]' }, { hp: [4, 0, 4, 3], al: [1, 0, 1, 1], rl: ["", "Z", "", ""], tb: [sha2], lg: log(["#0 對 #1 用「殺」|#0 used Slash on #1", "☠️ #1（主公）倒下了|#1 (Lord) is out"]) }, { h: [wu] })
    ].filter(Boolean);
  };

  // ---------- 播放 ----------
  T.has = function(id){ return !!S[id]; };
  function key(id){ return "mm_tut_" + id; }
  T.seen = function(id){ try{ return !!localStorage.getItem(key(id)); }catch(e){ return true; } };
  function mark(id){ try{ localStorage.setItem(key(id), "1"); }catch(e){} }
  T.close = function(){ if(cur) cur(); };
  T.open = function(id, cfg, done){
    T.close(); var M = MG.TG[id], easy = id === "sgs" && cfg && cfg.ver === "easy", L = S[id](easy), i = -1, off = MG.Stage.on(id), d = document.createElement("div"), x, ui, el, lock = false; mark(id);
    d.className = "tut"; d.innerHTML = '<div class="tut-b"><div class="tut-n"><span></span><button type="button" class="mg-btn sm" data-x="skip">跳過教學 Skip</button></div><p class="z"></p><p class="e"></p><div class="tut-f"><b class="go"></b><button type="button" class="mg-btn big primary" data-x="next">下一步 Next</button></div></div><div class="tut-s"><div class="tg-stu ' + id + '"><div class="tg-c"></div></div></div>'; document.body.appendChild(d); el = d.querySelector(".tg-c");
    function end(){ if(cur !== end) return; cur = null; off(); d.remove(); if(done) done(); } cur = end;
    x = { P: M.prep({ words: [] }) || {}, C: M.conf(id === "sgs" ? { ver: "std" } : {}), el: el, tut: 1, solo: 1, my: function(){ return !!L[i].need && !x.sent; }, send: function(){}, act: function(v){ var s = L[i]; if(!s.need) return false; if(s.need(v)){ x.sent = true; MG.beep("ok"); lock = true; setTimeout(function(){ lock = false; if(cur === end) go(i + 1); }, 250); } else { MG.beep("bad"); MG.toast(s.oops.join(" "), 3500); setTimeout(function(){ if(cur === end){ x.t = Object.assign({}, x.t, { k: x.t.k + "r" }); draw(true); } }, 0); } return true; } };
    ui = id === "sgs" ? MG.SgsStd.ui(x) : M.ui(x);
    function go(n){ if(n >= L.length) return end(); i = n; x.t = L[i].t; x.me = L[i].me; x.sent = false; draw(true); }
    function draw(nk){ ui.render(nk); paint(); }
    function paint(){
      var s = L[i], q = null, h = s.hi; if(s.flow && !x.sent){ s.flow.some(function(f){ if(f[1] && el.querySelector(f[1])) return false; q = f; return true; }); h = q && q[0]; }
      MG.$$(".tut-hi", el).forEach(function(z){ z.classList.remove("tut-hi"); }); var l = h ? MG.$$(h, el) : []; l.forEach(function(z){ z.classList.add("tut-hi"); });
      d.querySelector(".tut-n span").textContent = (i + 1) + "／" + L.length; d.querySelector(".z").innerHTML = s.say[0]; d.querySelector(".e").innerHTML = s.say[1]; d.querySelector(".go").textContent = q ? "→ " + q[2] : ""; var b = d.querySelector('[data-x="next"]'); b.style.display = s.need ? "none" : ""; b.textContent = i === L.length - 1 ? "開始玩 Let's play" : "下一步 Next";
      if(l[0]){ var sc = d.querySelector(".tut-s"), r = l[0].getBoundingClientRect(), z = sc.getBoundingClientRect(); if(r.bottom > z.bottom - 8 || r.top < z.top) sc.scrollTop += r.top - z.top - Math.max(10, (z.height - r.height) / 2); }
    }
    d.onclick = function(e){ var b = e.target.closest("[data-x]"); e.stopPropagation(); if(lock) return; if(b){ if(b.dataset.x === "skip") end(); else { MG.beep("pop"); go(i + 1); } return; } if(L[i].need && el.contains(e.target)){ if(e.target.closest("[data-inf],[data-hint],[data-rule],[data-l=help],[data-l=hint]")) return; ui.click(e); if(cur === end && !x.sent) paint(); } };
    go(0); return end;
  };
  // 第一次一個人玩：先問要不要看教學
  T.ask = function(id, cfg, go){
    if(!S[id] || T.seen(id)) return go(); var ch = 0, d = MG.dialog('<h3>第一次玩' + MG.esc(MG.TG[id].info.t) + '嗎？ First time?</h3><p>先跟著做一次，大約兩分鐘就會了。<br><small>Follow along once. It takes about two minutes.</small></p><div class="mg-row end"><button type="button" class="mg-btn" data-close>直接玩 Just play</button><button type="button" class="mg-btn primary" data-tt>先學怎麼玩 Learn first</button></div>', { onClose: function(){ mark(id); if(ch) T.open(id, cfg, go); else go(); } });
    d.querySelector("[data-tt]").onclick = function(){ ch = 1; d.close(); };
  };
  T.btn = function(id, cls){ return S[id] ? '<button type="button" class="mg-btn ' + (cls || "") + '" data-tut="' + id + '">學怎麼玩 How to play</button>' : ''; };
  document.addEventListener("click", function(e){ var b = e.target.closest && e.target.closest("[data-tut]"); if(b){ var g = b.closest("dialog"); if(g) g.close(); T.open(b.dataset.tut, T.cfg ? T.cfg(b.dataset.tut) : null); } });
})();
