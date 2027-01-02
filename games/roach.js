/* 曼米中文 · 德國蟑螂（牌桌遊戲，底層在 table.js）：2～6 人，蓋一張牌給別人說「這是蟑螂」，對方猜真的還是騙人；同一種收到四張就輸
   規則照桌遊：64 張（8 種各 8 張）全部發完；兩個人玩先拿掉 10 張、不能傳下去、同一種 5 張才輸。輪到的人沒有牌也輸。
   生詞版把八種動物換成這一課的八個生詞，剛好練「這是＿＿」「真的嗎」。
   動物圖：放 games/roach/{0～7}.jpg 再把數字加進 ART；背景 bg.jpg 加進 stage.js 的 BG */
(function(){
  var MG = window.MG, esc = MG.esc; MG.TG = MG.TG || {};
  var ART = { 0: 1, 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1, 7: 1 }, AN = [["蟑螂", "zhāngláng", "cockroach"], ["蝙蝠", "biānfú", "bat"], ["蒼蠅", "cāngyíng", "fly"], ["蟾蜍", "chánchú", "toad"], ["老鼠", "lǎoshǔ", "rat"], ["蠍子", "xiēzi", "scorpion"], ["蜘蛛", "zhīzhū", "spider"], ["椿象", "chūnxiàng", "stink bug"]].map(function(a, i){ return { w: a[0], p: a[1], e2: a[2], i: i }; });
  function conf(c){ c = c || {}; return { ver: c.ver === "vocab" ? "vocab" : "std", sec: c.sec == null ? 45 : Number(c.sec), min: c.min == null ? 15 : Number(c.min), bots: Number(c.bots) || 3, lv: c.lv || "mid", tables: Number(c.tables) || 0 }; }
  function summary(c){ c = conf(c); return "德國蟑螂 Cockroach Poker・" + (c.ver === "vocab" ? "生詞版 Vocabulary" : "原版 Animals") + (c.sec ? "・每次 " + c.sec + " 秒 sec" : "") + (c.min ? "・最多 " + c.min + " 分鐘 min" : ""); }
  function prep(cfg){
    var c = conf(cfg.roach), ws = []; if(c.ver === "vocab"){ ws = MG.withPhon(MG.Stage.noEmoji(cfg.words), cfg.phon); var seen = {}; ws = ws.filter(function(w){ if(seen[w.w]) return false; return (seen[w.w] = 1); }); if(ws.length < 8){ MG.toast("生詞不到 8 個，先玩原版 Not enough words, so we will play the classic version", 5000); c.ver = "std"; } }
    return { ver: c.ver, lang: cfg.lang, words: c.ver === "vocab" ? ws : MG.withPhon(AN, cfg.phon) };
  }
  function kinds(P, t){ return t.ki.map(function(i){ var w = P.words[i] || P.words[0], im = w.i != null ? (ART[w.i] ? "roach/" + w.i + ".jpg" : "") : MG.sideText(w, "i", P.lang); return { w: w.w, p: w.p || "", e: w.e2 || MG.trOf(w, P.lang), im: im && im !== "-" && MG.isUrl(im) || w.i != null ? im : "" }; }); }

  // ---------- 規則 ----------
  function fill(n, v){ var a = []; while(a.length < n) a.push(typeof v === "function" ? v() : v); return a; }
  function init(P, C, n){
    var d = [], ki = [], i, j; for(i = 0; i < P.words.length; i++) ki.push(i); if(P.ver === "vocab") ki = MG.shuffle(ki); ki = ki.slice(0, 8); for(i = 0; i < 8; i++) for(j = 0; j < 8; j++) d.push(i); d = MG.shuffle(d); if(n === 2) d.splice(0, 10);
    var st = { n: n, ki: ki, lim: n === 2 ? 5 : 4, lv: C.lv, h: fill(n, function(){ return []; }), fu: fill(n, function(){ return fill(8, 0); }), cur: Math.floor(Math.random() * n), ph: "give", c: -1, fr: -1, q: -1, sn: [], tn: 1, lg: [], ln: 0, lo: -1, why: "" };
    d.forEach(function(c, i){ st.h[i % n].push(c); }); st.h.forEach(function(h){ h.sort(function(a, b){ return a - b; }); }); return st;
  }
  function log(st, e){ e.n = ++st.ln; st.lg.push(e); if(st.lg.length > 14) st.lg.shift(); }
  function open(st){ var o = []; for(var j = 0; j < st.n; j++) if(st.sn.indexOf(j) < 0 && j !== st.cur) o.push(j); return o; }   // 還沒看過這張牌的人
  function canPass(st){ return st.n > 2 && open(st).length > 0; }
  function act(P, C, st, i, v){
    if(!v || i !== st.cur || st.lo >= 0) return false; var p, t, w;
    if(st.ph === "take"){
      if(v.a === "p"){ if(!canPass(st)) return false; st.sn.push(i); st.ph = "look"; st.tn++; log(st, { k: "peek", a: i }); return true; } if(v.a !== "t" && v.a !== "f") return false;
      t = st.c === st.q; w = (v.a === "t") === t; p = w ? st.fr : i; st.fu[p][st.c]++; log(st, { k: "open", a: i, f: st.fr, g: v.a, c: st.c, q: st.q, w: w ? 1 : 0, l: p }); st.sn = []; st.fr = -1; st.q = -1; st.tn++; st.cur = p; st.ph = "give";
      if(st.fu[p][st.c] >= st.lim){ st.lo = p; st.why = "four"; } else if(!st.h[p].length){ st.lo = p; st.why = "empty"; } st.c = -1; return true;
    }
    if(!(v.q >= 0 && v.q < 8)) return false; if(st.ph === "give"){ p = st.h[i].indexOf(v.c); if(p < 0 || !(v.t >= 0 && v.t < st.n) || v.t === i) return false; st.h[i].splice(p, 1); st.c = v.c; st.sn = [i]; }
    else if(open(st).indexOf(v.t) < 0) return false;
    st.fr = i; st.q = v.q; st.cur = v.t; log(st, { k: st.ph, a: i, t: v.t, q: v.q }); st.ph = "take"; st.tn++; return true;
  }
  function late(P, C, st, i){ if(st.ph === "take") return act(P, C, st, i, { a: Math.random() < .5 ? "t" : "f" }); var o = st.ph === "give" ? st.h.map(function(_, j){ return j; }).filter(function(j){ return j !== i; }) : open(st), c = st.ph === "give" ? st.h[i][Math.floor(Math.random() * st.h[i].length)] : st.c; act(P, C, st, i, { c: c, t: o[Math.floor(Math.random() * o.length)], q: Math.random() < .5 ? c : Math.floor(Math.random() * 8) }); }
  function over(st){
    if(st.lo < 0 && !st.stop) return null; if(st.lo >= 0) return st.h.map(function(_, i){ return i === st.lo ? { s: 0, j: st.why === "four" ? "輸了・同一種收到 " + st.lim + " 張 Lost" : "輸了・手上沒有牌了 Lost" } : { s: 100, j: "贏了 Win・收到 " + st.fu[i].reduce(function(a, b){ return a + b; }, 0) + " 張" }; });
    var v = st.fu.map(function(f){ return Math.max.apply(null, f) * 100 + f.reduce(function(a, b){ return a + b; }, 0); }), w = Math.max.apply(null, v); return v.map(function(x, i){ return x === w && v.some(function(y){ return y < w; }) ? { s: 0, j: "時間到・收到最多 Most cards" } : { s: 100, j: "時間到・贏了 Win" }; });   // 時間到：同一種收最多的人輸
  }

  // ---------- 電腦 ----------
  function bot(P, C, st, i){
    var nz = { easy: .5, mid: .22, hard: .08 }[C.lv] || .22, o, c, t, q, best;
    if(st.ph === "take"){
      var left = 8 - st.h[i].filter(function(x){ return x === st.q; }).length - st.fu.reduce(function(a, f){ return a + f[st.q]; }, 0), hid = st.h.reduce(function(a, h, j){ return a + (j === i ? 0 : h.length); }, 0) + 1 + (st.n === 2 ? 10 : 0), pr = left <= 0 ? 0 : Math.min(.78, .36 + 1.6 * left / hid);
      if(st.fr >= 0 && st.fu[i][st.q] >= st.lim - 1) pr -= .06; pr += (Math.random() - .5) * nz * 2; if(left <= 0 && Math.random() > nz) pr = 0; if(canPass(st) && Math.abs(pr - .5) < .16 && Math.random() < .6) return { a: "p" }; return { a: pr > .5 ? "t" : "f" };
    }
    if(st.ph === "give"){ o = st.h.map(function(_, j){ return j; }).filter(function(j){ return j !== i; }); c = null; st.h[i].forEach(function(x){ o.forEach(function(j){ var v = st.fu[j][x] * st.fu[j][x] * 3 - st.fu[i][x] * 2.5 + st.h[i].filter(function(y){ return y === x; }).length * .4 + Math.random() * (3 + nz * 14); if(!best || v > best.v) best = { v: v, c: x, t: j }; }); }); c = best.c; t = best.t; }
    else { o = open(st); c = st.c; o.sort(function(a, b){ return st.fu[b][c] - st.fu[a][c]; }); t = Math.random() < .6 ? o[0] : o[Math.floor(Math.random() * o.length)]; }
    q = Math.random() < .47 ? c : Math.floor(Math.random() * 8); if(q !== c && Math.random() < .5){ var m = st.fu[t].indexOf(Math.max.apply(null, st.fu[t])); if(st.fu[t][m]) q = m; } return { c: c, t: t, q: q };
  }

  // ---------- 畫面 ----------
  var COL = ["#8A4B22", "#5A4A86", "#2F7D86", "#4E8A3A", "#6A6F78", "#B5392E", "#33353F", "#7A8420"];
  // 一種牌（有好幾張就寫 ×幾）。有圖就放圖，沒有圖就寫英文；牌名直的寫在左邊，疊起來也看得到
  function card(k, i, attr, cls, n){ var u = /^roach\/|^(https?:|blob:|data:image)/.test(k.im || ""); return MG.Stage.kd({ a: attr || null, o: COL[i], b: k.w, s: k.p, e: u ? k.e : "", pic: u ? k.im : "", cls: cls, more: (u ? '' : '<span class="kz"><u>' + esc(k.e) + '</u></span>') + (n > 1 ? '<i class="kx">×' + n + '</i>' : '') }); }
  function thumb(k, i, n, hot){ var u = /^roach\/|^(https?:|blob:|data:image)/.test(k.im || ""); return '<i class="rf' + (u ? " im" : "") + (hot ? " hot" : "") + '" style="--o:' + COL[i] + '" title="' + esc(k.w) + '">' + (u ? '<img src="' + esc(k.im) + '" alt="' + esc(k.w) + '">' : '<s>' + esc(k.w) + '</s>') + '<b>' + n + '</b></i>'; }
  function back(){ return MG.Stage.bk("？"); }
  function fit(el){ MG.Stage.fitK(el); }
  function open1(t, K, i){ return t.fu[i].map(function(n, k){ return n ? thumb(K[k], k, n, n >= t.lim - 1) : ''; }).join(""); }   // 收下來、打開放在面前的牌
  function sit(t, K, i, pick, tg){ var ok = pick && pick.indexOf(i) >= 0; return { on: t.cur === i, pick: ok, sel: ok && tg === i, hc: t.hn[i], tail: open1(t, K, i), cls: Math.max.apply(null, t.fu[i]) >= t.lim - 1 ? "hot" : "" }; }
  function seats(t, K, my, pick, tg){ return MG.Stage.seats(t, my, function(i){ return sit(t, K, i, pick, tg); }); }
  function who(t, i, my){ return '<b>' + (i === my ? '你' : esc(t.nm[i])) + '</b>'; }
  function last(t){ var o = null; t.lg.forEach(function(e){ if(e.k === "open") o = e; }); return o; }
  function opened(t, K, e, my){ return '<div class="pt-t rc-op ' + (e.w ? "ok" : "no") + '">' + card(K[e.c], e.c) + '<div class="tx"><p>' + who(t, e.f, my) + ' 說「這是' + esc(K[e.q].w) + '」</p><p>' + who(t, e.a, my) + ' 說「' + (e.g === "t" ? "真的" : "騙人") + '」<b class="r">' + (e.w ? '猜對了！' : '猜錯了！') + '</b></p><p>' + who(t, e.l, my) + ' 收下這張牌 takes the card</p></div></div>'; }
  function mid(t, K, my, c){
    var e = last(t), l = t.lg[t.lg.length - 1];
    if(t.ph === "give") return e && l === e ? opened(t, K, e, my) : '<div class="pt-t rc-say">' + back() + '<div class="tx"><p>' + who(t, t.cur, my) + ' 先開始 goes first</p></div></div>';
    if(t.ph === "look") return '<div class="pt-t rc-say">' + (c >= 0 ? card(K[c], c) : back()) + '<div class="tx"><p>' + who(t, t.cur, my) + ' 看了牌，要傳給下一個人</p><p><small>looked at the card and will pass it on</small></p></div></div>';
    return '<div class="pt-t rc-say">' + back() + '<div class="bub"><small>' + who(t, t.fr, my) + ' 對 ' + who(t, t.cur, my) + ' 說</small><p>「這是<b>' + esc(K[t.q].w) + '</b>。」</p><small>' + esc(K[t.q].p) + '　<span class="ib">This is: ' + esc(K[t.q].e) + '</span></small></div></div>';
  }

  function ui(x){
    var c = -1, tg = -1, q = -1, k0 = "", ln = -1, K = null;
    function render(){
      var t = x.t, my = x.me.p, turn = t.cur === my, mine = x.my() && turn && (t.ph !== "look" || x.me.c >= 0), give = mine && t.ph === "give", look = mine && t.ph === "look", h = x.me.h, by = [], pick = null, i, need; if(!K) K = kinds(x.P, t); if(t.k !== k0){ k0 = t.k; c = tg = q = -1; }
      for(i = 0; i < 8; i++) by.push(h.filter(function(y){ return y === i; }).length); if(look) c = x.me.c; if(give && c >= 0) pick = t.nm.map(function(_, j){ return j; }).filter(function(j){ return j !== my; }); if(look) pick = t.op; if(pick && pick.length === 1) tg = pick[0]; need = pick && tg >= 0;
      var say = need && '<div class="pt-t ask"><h4>跟 ' + who(t, tg, my) + ' 說：這是… <small>Say: this is…</small></h4><div class="rc-q">' + K.map(function(k, j){ return '<button type="button" data-q="' + j + '" style="--o:' + COL[j] + '" class="' + (q === j ? "on" : "") + '"><b>' + esc(k.w) + '</b><small>' + esc(k.e) + '</small></button>'; }).join("") + '</div></div>',
        whom = pick && !need && '<div class="pt-t ask"><h4>給誰？ <small>Give it to whom?</small></h4>' + MG.Stage.picks(t, pick, tg, my) + '</div>', mine0 = sit(t, K, my); mine0.tail = ""; mine0.cls = "";
      x.el.innerHTML = '<div class="pt-w rc">' + seats(t, K, my, pick, tg) + (say || whom || mid(t, K, my, x.me.c)) +
        MG.Stage.bar(t, my, mine0, '<div class="rc-tip">' + (!turn ? '等 ' + who(t, t.cur, my) + '… Waiting' : !mine ? MG.Stage.wait : t.ph === "take" ? '<b>你覺得呢？</b>是真的還是騙人？ What do you think?' : give && c < 0 ? '<b>換你了！</b>選一張手牌 Your turn: choose a card' : tg < 0 ? '<b>' + esc(K[c].w) + '</b>：選一個人 Choose a player' : q < 0 ? '牌是<b>' + esc(K[c].w) + '</b>，可以說真的，也可以騙人 Tell the truth, or lie!' : q === c ? '你說<b>真的</b> You tell the truth' : '牌是' + esc(K[c].w) + '，你<b>騙人</b>說是' + esc(K[q].w) + ' You lie') + '</div>' + (t.fu[my].some(function(n){ return n; }) ? '<div class="rc-me"><span>你收下的 Yours</span>' + open1(t, K, my) + '</div>' : '')) +
        '<div class="pt-a rc-bt">' + (mine && t.ph === "take" ? '<button type="button" class="mg-btn big green" data-a="t">真的 True</button><button type="button" class="mg-btn big primary" data-a="f">騙人 Lie</button>' + (t.op.length && t.n > 2 ? '<button type="button" class="mg-btn" data-a="p">看牌再傳 Look &amp; pass</button>' : '') : need ? '<button type="button" class="mg-btn big primary" data-a="go"' + (q >= 0 ? '' : ' disabled') + '>送出 Send</button>' : '') + '</div>' +
        '<div class="pt-h rc-h">' + by.map(function(n, j){ return n ? card(K[j], j, 'data-c="' + j + '"' + (give ? '' : ' disabled'), give && c === j ? "on" : "", n) : ''; }).join("") + '</div><div class="lv-ft"><button type="button" class="mg-btn sm" data-a="help">規則 Rules</button></div></div>'; fit(x.el);
      var l = t.lg[t.lg.length - 1]; if(l && l.n !== ln){ if(ln >= 0){ if(l.k === "open"){ MG.Stage.fx(l.l === my ? "hurt" : "slash"); var s = x.el.querySelector('[data-seat="' + l.l + '"]'); if(s) s.classList.add("gm-hit"); if(l.a === my || l.f === my) MG.Stage.banner(l.l === my ? "你收下這張牌" : "成功了！", l.l === my ? "You take the card" : "Nice!", l.l === my ? "bad" : "mine"); } else { MG.Stage.fx(l.k === "peek" ? "magic" : "card"); if(l.t === my) MG.Stage.fx("turn"); } } ln = l.n; }
    }
    function click(e){
      var b = e.target.closest("[data-a]"), t = x.t, a; if(b && b.dataset.a === "help") return help(x); if(!x.my() || (b && b.disabled)) return;
      if(b){ a = b.dataset.a; if(a === "go") x.act({ c: c, t: tg, q: q }); else x.act({ a: a }); render(); return; }
      if((b = e.target.closest("[data-c]"))){ if(t.ph !== "give") return; a = Number(b.dataset.c); c = c === a ? -1 : a; if(c < 0){ tg = q = -1; } } else if((b = e.target.closest("[data-t]"))) tg = Number(b.dataset.t); else if((b = e.target.closest("[data-q]"))) q = Number(b.dataset.q); else return; MG.beep("pop"); render();
    }
    return { render: render, click: click };
  }
  function help(x){
    var two = x.t.n === 2; MG.dialog('<h3>德國蟑螂怎麼玩 How to play</h3><ul class="rm-hp"><li>選一張手牌，蓋著給一個人，說「這是蟑螂」。可以說真的，也可以騙人。<br><small>Give someone a face-down card and say what it is. You may lie.</small></li><li>收到的人猜「真的」或「騙人」。猜對了，給牌的人收回去；猜錯了，自己收下。收下的牌要打開放在桌上。<br><small>The other player says True or Lie. If right, the giver takes the card back. If wrong, they keep it face up.</small></li>' + (two ? '' : '<li>不想猜的話，可以先偷看，再傳給還沒看過的人，重新說一次這是什麼。<br><small>Or look at the card and pass it to someone who has not seen it, with a new claim.</small></li>') +
      '<li>收下牌的人下一個開始。<br><small>Whoever takes the card starts the next turn.</small></li><li>同一種收到 ' + x.t.lim + ' 張，或輪到你的時候沒有手牌，你就輸了，其他人都贏。<br><small>Collect ' + x.t.lim + ' of the same kind, or have no cards on your turn, and you lose. Everyone else wins.</small></li></ul><div class="mg-row end"><button class="mg-btn" data-close>關閉 Close</button></div>');
  }

  MG.TG.roach = {
    id: "roach", title: "德國蟑螂 Cockroach Poker", need: 8, std: "std", info: { e: "", img: "roach/menu.jpg", t: "德國蟑螂", d: "蓋一張牌說「這是蟑螂」，猜對方是不是騙人；有原版和生詞版" }, defaults: { ver: "std", sec: 45, min: 15, bots: 3, lv: "mid", tables: 0, music: "happy" }, words: function(c){ return conf(c).ver === "vocab"; },
    setup: function(c, seg){
      c = conf(c); return '<div class="mg-opt"><label>版本</label><div>' + seg("roach.ver", c.ver, [["std", "原版（動物）"], ["vocab", "生詞版"]]) + '<div class="note" style="margin-top:4px;">' + (c.ver === "std" ? '八種討厭的動物，各 8 張。' : '從出題範圍隨機挑 8 個生詞代替動物，各 8 張。練「這是＿＿。」「真的嗎？」') + '</div></div>' + MG.Table.optRows("roach", c, seg, { sec: [30, 45, 60, 90, 0], min: [10, 15, 20, 30, 0], bots: [1, 2, 3, 4, 5] }) +
        '<div class="note" style="margin-top:6px;">一桌 2～6 人，人多會自動分桌；不到 3 人時用電腦補。只有一個人輸：同一種收到 4 張（兩個人玩是 5 張），或輪到時沒有手牌。時間到就看誰同一種收最多。贏的人 100 分。老師的畫面看不到手牌，要一直開著。</div></div>';
    }, min: 2, max: 6, fill: 3, conf: conf, summary: summary, prep: prep, init: init, act: act, bot: bot, late: late, over: over, ui: ui, fit: fit, open: open, canPass: canPass,
    wait: function(st, C){ return { k: "t" + st.tn, seats: [st.cur], sec: C.sec }; },
    pub: function(st){ return { ki: st.ki, lim: st.lim, fu: st.fu, hn: st.h.map(function(h){ return h.length; }), cur: st.cur, ph: st.ph, fr: st.fr, q: st.q, op: st.ph === "give" ? [] : open(st), lg: st.lg.slice(-4), lo: st.lo }; }, priv: function(st, i){ return { h: st.h[i], c: st.ph === "look" && st.cur === i ? st.c : -1 }; },
    host: function(P, C, t){ var K = kinds(P, t); return seats(t, K, -1) + (t.res ? '' : mid(t, K, -1, -1)); },
    endView: function(x){ var K = kinds(x.P, x.t), e = last(x.t); return '<div class="pt-w rc">' + (e ? opened(x.t, K, e, x.me.p) : '') + seats(Object.assign({}, x.t, { cur: -1 }), K, x.me.p) + '</div>'; }
  };
})();
