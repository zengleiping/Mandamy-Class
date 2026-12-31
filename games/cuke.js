/* 曼米中文 · 黃瓜五兄弟（牌桌遊戲，底層在 table.js）：2～6 人，不要贏最後一輪；黃瓜超過 5 根就出局
   規則照桌遊（Five Cucumbers／Fünf Gurken）：1～15 各四張，每人 7 張，打七輪。先出的人隨便出；後面的人要出「跟最大的一樣大或更大」，不然就要出自己最小的牌。
   最大的贏這一輪、下一輪先出；一樣大時後出的贏。贏第七輪的人照自己那張牌拿黃瓜（1：0、2～5：1、6～9：2、10～11：3、12～14：4、15：5），這一輪有人出 1 就兩倍。
   圖：放 games/cuke/{1～15}.jpg、c.png（一根黃瓜）再加進 ART；背景 bg.jpg 加進 stage.js 的 BG */
(function(){
  var MG = window.MG, esc = MG.esc; MG.TG = MG.TG || {};
  var ART = {}, PT = [0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 4, 4, 4, 5];
  function conf(c){ c = c || {}; return { sec: c.sec == null ? 30 : Number(c.sec), min: c.min == null ? 20 : Number(c.min), bots: Number(c.bots) || 3, lv: c.lv || "mid", tables: Number(c.tables) || 0 }; }
  function summary(c){ c = conf(c); return "黃瓜五兄弟 Five Cucumbers" + (c.sec ? "・每次 " + c.sec + " 秒 sec" : "") + (c.min ? "・最多 " + c.min + " 分鐘 min" : ""); }
  function prep(){ return {}; }
  function fill(n, v){ var a = []; while(a.length < n) a.push(v); return a; }

  // ---------- 規則 ----------
  function init(P, C, n){ var st = { n: n, h: [], cu: fill(n, 0), al: fill(n, 1), out: [], rd: 0, tr: 0, tb: [], pt: null, cur: 0, tn: 0, ph: "play", lg: [], ln: 0, ok: [], end: null }; deal(st, Math.floor(Math.random() * n)); return st; }
  function log(st, e){ e.n = ++st.ln; st.lg.push(e); if(st.lg.length > 14) st.lg.shift(); return e; }
  function step(st, ph){ st.ph = ph; st.tn++; }
  function nextOf(st, i){ do i = (i + 1) % st.n; while(!st.al[i]); return i; }
  function live(st){ return st.al.reduce(function(a, x){ return a + (x ? 1 : 0); }, 0); }
  function deal(st, first){
    var d = [], i, c; for(c = 1; c <= 15; c++) d.push(c, c, c, c); d = MG.shuffle(d); st.h = []; for(i = 0; i < st.n; i++) st.h.push(st.al[i] ? d.splice(0, 7).sort(function(a, b){ return a - b; }) : []);
    st.rd++; st.tr = 1; st.tb = []; st.pt = null; st.gone = []; st.cur = first; st.end = null; log(st, { k: "round", a: first, r: st.rd }); step(st, "play");
  }
  function top(tb){ var w = null; tb.forEach(function(x){ if(!w || x.c >= w.c) w = x; }); return w; }   // 一樣大，後出的贏
  function legal(h, tb){ if(!tb.length) return h.slice(); var m = top(tb).c, lo = Math.min.apply(null, h); return h.filter(function(c){ return c >= m || c === lo; }); }
  function cost(tb){ return PT[top(tb).c] * (tb.some(function(x){ return x.c === 1; }) ? 2 : 1); }
  function act(P, C, st, i, v){
    if(!v) return false; if(st.ph === "show"){ if(!st.al[i] && !(st.end && st.end.a === i) || st.ok.indexOf(i) >= 0) return false; st.ok.push(i); if(!waitOk(st).length) go(st); return true; }
    if(i !== st.cur || legal(st.h[i], st.tb).indexOf(v.c) < 0) return false; st.h[i].splice(st.h[i].indexOf(v.c), 1); st.gone.push(v.c); if(!st.tb.length) st.pt = null; st.tb.push({ p: i, c: v.c }); log(st, { k: "play", a: i, c: v.c });
    if(st.tb.length < live(st)){ st.cur = nextOf(st, i); step(st, "play"); return true; }
    var w = top(st.tb).p, g; if(st.tr < 7){ log(st, { k: "win", a: w, t: st.tr }); st.pt = st.tb; st.tb = []; st.tr++; st.cur = w; step(st, "play"); return true; }
    g = cost(st.tb); st.cu[w] += g; st.end = { a: w, g: g, x: PT[top(st.tb).c] !== g ? 1 : 0, o: st.cu[w] > 5 ? 1 : 0 }; log(st, { k: "cuke", a: w, g: g, o: st.end.o }); if(st.end.o){ st.al[w] = 0; st.out.push(w); } st.ok = []; step(st, "show"); return true;
  }
  function waitOk(st){ return st.al.map(function(a, i){ return (a || (st.end && st.end.a === i)) && st.ok.indexOf(i) < 0 ? i : -1; }).filter(function(i){ return i >= 0; }); }
  function go(st){ if(live(st) < 2){ st.fin = true; return; } deal(st, st.al[st.end.a] ? st.end.a : nextOf(st, st.end.a)); }   // 拿黃瓜的人先出；出局就換他左邊的人
  function late(P, C, st, i){ if(st.ph === "show"){ act(P, C, st, i, {}); return; } var l = legal(st.h[i], st.tb); act(P, C, st, i, { c: l[Math.floor(Math.random() * l.length)] }); }
  function over(st){
    if(!st.fin && !st.stop) return null; var v = st.cu.map(function(c, i){ return st.al[i] ? 100 - c : st.out.indexOf(i); }); return MG.Table.rank(v).map(function(r, i){ return { s: r.s, j: (r.r === 1 && st.fin ? "留到最後，贏了 Win" : "第 " + r.r + " 名") + "・黃瓜 " + st.cu[i] + " 根" }; });
  }

  // ---------- 電腦：只看自己的手牌、出過的牌和大家有幾根黃瓜，在心裡試玩幾次再決定 ----------
  function guess(h, tb){ var l = legal(h, tb); if(l.length === 1) return l[0]; if(!tb.length) return Math.random() < .6 ? l[Math.floor(l.length / 2)] : l[Math.floor(Math.random() * l.length)]; var up = l.filter(function(c){ return c >= top(tb).c && c !== h[0]; }); return up.length && Math.random() < .65 ? up[Math.floor(Math.random() * Math.min(2, up.length))] : l[0]; }
  function bot(P, C, st, i){
    if(st.ph === "show") return {}; var l = legal(st.h[i], st.tb).filter(function(c, k, a){ return a.indexOf(c) === k; }), N = { easy: 2, mid: 14, hard: 60 }[C.lv] || 14, un = [], c, k, best = null; if(l.length === 1) return { c: l[0] };
    for(c = 1; c <= 15; c++){ k = 4 - st.gone.concat(st.h[i]).filter(function(x){ return x === c; }).length; while(k-- > 0) un.push(c); }
    l.forEach(function(c){
      var s = 0; for(var r = 0; r < N; r++){
        var d = MG.shuffle(un), h = st.h.map(function(x, j){ return j === i ? x.slice() : d.splice(0, x.length).sort(function(a, b){ return a - b; }); }), tb = st.tb.slice(), cur = i, first = true, left = live(st), w, g;
        for(;;){ var p = first ? c : guess(h[cur], tb); first = false; h[cur].splice(h[cur].indexOf(p), 1); tb.push({ p: cur, c: p }); if(tb.length < left){ cur = nextOf(st, cur); continue; } w = top(tb).p; if(!h[w].length){ g = cost(tb); break; } tb = []; cur = w; }
        s += w === i ? g + (st.cu[i] + g > 5 ? 8 : 0) : -(g * .2 + (st.cu[w] + g > 5 ? 1.5 : 0)); }
      s = s / N + Math.random() * .05; if(!best || s < best.s) best = { s: s, c: c }; }); return { c: best.c };
  }

  // ---------- 畫面 ----------
  function lv(c){ return c === 1 ? 1 : c < 6 ? 2 : c < 10 ? 3 : c < 12 ? 4 : c < 15 ? 5 : 6; }
  function card(c, attr, cls){ return '<' + (attr ? 'button type="button" ' + attr : 'div') + ' class="fj-c ck l' + lv(c) + ' ' + (cls || "") + '">' + (ART[c] ? '<img src="cuke/' + c + '.jpg" alt="" draggable="false">' : '') + '<b>' + c + '</b><u>' + (c === 1 ? '兩倍 ×2' : '黃瓜 ' + PT[c]) + '</u></' + (attr ? 'button' : 'div') + '>'; }
  function name(t, i, my){ return '<b>' + (i === my ? '你' : esc(t.nm[i])) + '</b>'; }
  function cukes(k){ if(!ART.c) return '黃瓜 <b>' + k + '</b>'; var s = ''; for(var j = 0; j < Math.min(k, 10); j++) s += '<img src="cuke/c.png" alt="">'; return s || '0'; }
  function seats(t, my){
    var cs = t.nm.map(function(_, i){ return i; }), tb = t.tb.length ? t.tb : t.pt || [], w = tb.length ? top(tb) : null, old = !t.tb.length; if(my >= 0) cs = cs.map(function(i){ return (my + i) % t.n; });
    return '<div class="fj-st n' + t.n + '">' + cs.map(function(i){
      var x = tb.filter(function(y){ return y.p === i; })[0], on = t.ph === "play" && t.cur === i; return '<div data-seat="' + i + '" class="fj-p' + (on ? " on" : "") + (i === my ? " me" : "") + (t.al[i] ? "" : " out") + '"><b class="nm">' + (t.bt[i] ? MG.Stage.ic("bot") : t.aw[i] ? MG.Stage.ic("sleep") : "") + esc(t.nm[i]) + '</b>' + (x ? card(x.c, '', (x === w ? "win" : "") + (old ? " old" : "")) : '<div class="fj-c no">' + (t.al[i] ? '' : '<span>出局<br>Out</span>') + '</div>') + '<small class="cu' + (t.cu[i] > 3 ? " hot" : "") + '">' + cukes(t.cu[i]) + '</small></div>'; }).join("") + '</div>';
  }
  function line(t, e, my){
    var A = name(t, e.a, my); if(e.k === "round") return '第 ' + e.r + ' 局，' + A + ' 先出 Deal ' + e.r; if(e.k === "play") return A + ' 出 <b class="nb">' + e.c + '</b>'; if(e.k === "win") return A + ' 贏了第 ' + e.t + ' 輪 wins round ' + e.t;
    return A + (e.g ? ' 拿了 <b class="nb">' + e.g + '</b> 根黃瓜' + (e.o ? '，出局了 is out' : ' takes ' + e.g) : ' 運氣很好，沒有黃瓜 takes none');
  }
  function info(t, my, n){
    var l = t.lg.slice(-n); return '<div class="fj-lg"><div class="ck-tr">' + [1, 2, 3, 4, 5, 6, 7].map(function(k){ return '<i class="' + (k < t.tr ? "dn" : k === t.tr ? "nw" : "") + (k === 7 ? " la" : "") + '">' + k + '</i>'; }).join("") + '</div><div class="ls">' + l.map(function(e, i){ return '<div class="' + (e.k === "cuke" ? "pu " : "") + (i === l.length - 1 ? "nw" : "") + '">' + line(t, e, my) + '</div>'; }).join("") + '</div></div>';
  }

  function ui(x){
    var sel = -1, k0 = "", ln = -1;
    function render(){
      var t = x.t, my = x.me.p, h = x.me.h, show = t.ph === "show", mine = x.my() && t.cur === my && !show, ok, m = t.tb.length ? top(t.tb).c : 0, tip; if(t.k !== k0){ k0 = t.k; sel = -1; } if(!mine) sel = -1; ok = legal(h, t.tb); if(mine && sel < 0 && h.length === 1) sel = 0;
      tip = show ? '' : !t.al[my] ? '你出局了，看別人玩吧 You are out. Watch the others' : !mine ? (t.cur === my ? '…' : '等 ' + name(t, t.cur, my) + '… Waiting') : sel >= 0 ? (t.tr === 7 ? '<b>最後一輪！</b>' : '') + (!m ? '你先出，什麼牌都可以 You lead' : h[sel] >= m ? '現在你最大 You are the highest now' : '出最小的牌 Your lowest card') : !m ? '<b>換你先出！</b>什麼牌都可以 You lead: any card' : '<b>換你了！</b>出 ' + m + ' 或更大的牌，不然就出最小的 Play ' + m + ' or higher, or your lowest card';
      x.el.innerHTML = '<div class="fj cku">' + seats(t, my) + info(t, my, 3) + (show ? '<div class="ck-end' + (t.ed.a === my ? " me" : "") + '">' + name(t, t.ed.a, my) + ' 贏了最後一輪，' + (t.ed.g ? '拿 <b>' + t.ed.g + '</b> 根黃瓜' + (t.ed.x ? '（有人出 1，兩倍！）' : '') + (t.ed.o ? '，出局了！' : '') + '<br><small>wins the last round and takes ' + t.ed.g + (t.ed.o ? ' — out!' : '') + '</small>' : '但是 1 沒有黃瓜！<br><small>but a 1 has no cucumbers</small>') + '</div><div class="zm-bt"><button type="button" class="mg-btn big primary" data-f="ok"' + (x.my() ? '' : ' disabled') + '>' + (x.my() ? (t.last ? '看結果 Results' : '下一局 Next deal') : '等其他人… Waiting…') + '</button></div>' : '<div class="fj-tip">' + tip + '</div>') +
        '<div class="fj-h">' + h.map(function(c, k){ var y = mine && ok.indexOf(c) >= 0; return card(c, 'data-c="' + k + '"' + (y ? '' : ' disabled'), (sel === k ? "on" : "") + (mine && !y ? " dim" : "")); }).join("") + '</div>' + (mine ? '<div class="zm-bt"><button type="button" class="mg-btn big primary" data-f="go"' + (sel >= 0 ? '' : ' disabled') + '>出牌 Play</button></div>' : '') + '<div class="lv-ft"><button type="button" class="mg-btn sm" data-f="help">規則 Rules</button></div></div>';
      var l = t.lg[t.lg.length - 1]; if(l && l.n !== ln){ if(ln >= 0) t.lg.forEach(function(e){ if(e.n <= ln) return; if(e.k === "play") MG.Stage.fx("card"); else if(e.k === "round") setTimeout(function(){ MG.Stage.fx("deal"); }, 200); else if(e.k === "cuke"){ setTimeout(function(){ MG.Stage.fx(e.a === my ? "hurt" : "gong"); }, 250); if(e.a === my && e.g) MG.Stage.banner(e.o ? "你出局了" : "你拿了 " + e.g + " 根黃瓜", e.o ? "You are out" : "You take " + e.g, "bad"); } else if(e.a === my) setTimeout(function(){ MG.Stage.fx("deal"); }, 250); }); ln = l.n; } if(mine && x.__k !== t.k){ x.__k = t.k; MG.Stage.fx("turn"); }
    }
    function click(e){
      var b = e.target.closest("[data-f]"); if(b && b.dataset.f === "help") return help(); if(!x.my() || (b && b.disabled)) return; if(b){ x.act(b.dataset.f === "ok" ? { ok: 1 } : { c: x.me.h[sel] }); render(); return; }
      if(!(b = e.target.closest("[data-c]")) || b.disabled) return; var k = Number(b.dataset.c); sel = sel === k && x.me.h.length > 1 ? -1 : k; MG.beep("pop"); render();
    }
    return { render: render, click: click };
  }
  function help(){
    MG.dialog('<h3>黃瓜五兄弟怎麼玩 How to play</h3><ul class="rm-hp"><li>每個人 7 張牌，一共出 7 輪。前面 6 輪都沒關係，<b>最後一輪不要贏！</b><br><small>Everyone has 7 cards. Only the last round matters: do NOT win it.</small></li><li>先出的人什麼牌都可以。後面的人要出一樣大或更大的牌；不想或不能，就要出自己最小的牌。<br><small>The leader plays any card. Then play the same number or higher, or else your lowest card.</small></li><li>最大的人贏這一輪，下一輪先出。一樣大的話，後出的贏。<br><small>The highest card wins and leads next. If tied, the later card wins.</small></li><li>贏最後一輪的人要拿黃瓜，牌上有寫幾根。最後一輪有人出 1，就拿兩倍！<br><small>The last winner takes the cucumbers on their card. If anyone plays a 1 in the last round, double it!</small></li><li>黃瓜超過 5 根就出局，5 根還沒關係。留到最後的人贏。<br><small>More than 5 cucumbers and you are out. The last player left wins.</small></li></ul><p class="note">黃瓜：1 沒有、2～5 是 1 根、6～9 是 2 根、10～11 是 3 根、12～14 是 4 根、15 是 5 根。每個數字有 4 張。</p><div class="mg-row end"><button class="mg-btn" data-close>關閉 Close</button></div>');
  }

  MG.TG.cuke = {
    id: "cuke", title: "黃瓜五兄弟 Five Cucumbers", need: 0, info: { e: "", img: "joker/cards.png", t: "黃瓜五兄弟", d: "前面六輪都沒關係，最後一輪不要贏；黃瓜超過五根就出局" }, defaults: { sec: 30, min: 20, bots: 3, lv: "mid", tables: 0, music: "happy" }, words: function(){ return false; },
    setup: function(c, seg){
      c = conf(c); return '<div class="mg-opt">' + MG.Table.optRows("cuke", c, seg, { sec: [15, 30, 45, 60, 0], min: [10, 20, 30, 0], bots: [1, 2, 3, 4, 5] }) +
        '<div class="note" style="margin-top:6px;">一桌 2～6 人，人多會自動分桌；不到 3 人時用電腦補。規則照桌遊原版，不用生詞，可以練數字、「比較大」和「最小」。留到最後的人 100 分，其他人看誰撐得久：70、50、40、30…。時間到就比誰的黃瓜最少。老師的畫面看不到手牌，要一直開著。</div></div>';
    }, min: 2, max: 6, fill: 3, conf: conf, summary: summary, prep: prep, init: init, act: act, bot: bot, late: late, over: over, ui: ui, legal: legal, cost: cost, top: top,
    wait: function(st, C){ return st.ph === "show" ? { k: "s" + st.tn, seats: waitOk(st), sec: 12, soft: true, fast: true } : { k: "t" + st.tn, seats: [st.cur], sec: C.sec }; },
    pub: function(st){ return { ph: st.ph, cur: st.cur, tb: st.tb, pt: st.pt, cu: st.cu, al: st.al, tr: st.tr, rd: st.rd, ed: st.end, last: live(st) < 2, lg: st.lg.slice(-7) }; }, priv: function(st, i){ return { h: st.h[i] }; },
    host: function(P, C, t){ return seats(t, -1) + info(t, -1, 4); }
  };
})();
