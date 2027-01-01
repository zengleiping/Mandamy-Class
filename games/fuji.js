/* 曼米中文 · 富士流（牌桌遊戲，底層在 table.js）：3～8 人，最先出完手牌的人贏
   規則照桌遊（Fuji Flush）：90 張牌，每人 6 張（7～8 人 5 張）。輪到你就出一張放在面前；比它小的牌都被沖掉，那些人要重抽一張。
   一樣的數字會加起來一起比。再輪到你時牌還在，就推過去了：丟掉不用補，跟你同數字的人也一起丟掉。手上和面前都沒有牌就贏，可以好幾個人一起贏。
   圖：PET 是老師的動物貼圖（數字越大動物越大）；之後老師做好 games/fuji/{數字}.jpg 就把數字加進 ART */
(function(){
  var MG = window.MG, esc = MG.esc; MG.TG = MG.TG || {};
  var ART = {}, NUM = [0, 0, 16, 12, 9, 8, 6, 6, 5, 4, 4, 4, 3, 3, 3, 2, 1, 1, 1, 1, 1];
  function conf(c){ c = c || {}; return { sec: c.sec == null ? 30 : Number(c.sec), min: c.min == null ? 20 : Number(c.min), bots: Number(c.bots) || 3, lv: c.lv || "mid", tables: Number(c.tables) || 0 }; }
  function summary(c){ c = conf(c); return "富士流 Fuji Flush" + (c.sec ? "・每次 " + c.sec + " 秒 sec" : "") + (c.min ? "・最多 " + c.min + " 分鐘 min" : ""); }
  function prep(){ return {}; }
  function fill(n, v){ var a = []; while(a.length < n) a.push(typeof v === "function" ? v() : v); return a; }

  // ---------- 規則 ----------  fr[i]＝面前的牌（0＝沒有）
  function init(P, C, n){ var d = [], i, st; NUM.forEach(function(q, c){ for(var j = 0; j < q; j++) d.push(c); }); d = MG.shuffle(d); st = { n: n, lv: C.lv, h: [], fr: fill(n, 0), dk: d, dc: [], cur: Math.floor(Math.random() * n), tn: 1, lg: [], ln: 0, win: [] }; for(i = 0; i < n; i++) st.h.push(sort(d.splice(0, n > 6 ? 5 : 6))); log(st, { k: "first", a: st.cur }); return st; }
  function sort(h){ return h.sort(function(a, b){ return a - b; }); }
  function log(st, e){ e.n = ++st.ln; st.lg.push(e); if(st.lg.length > 14) st.lg.shift(); return e; }
  function sum(fr, v){ return fr.reduce(function(a, x){ return a + (x === v ? v : 0); }, 0); }   // 同數字的牌加起來
  function beats(fr, i, v){ var f = fr.slice(), t; f[i] = v; t = sum(f, v); return f.map(function(x, j){ return x && x !== v && sum(f, x) < t ? j : -1; }).filter(function(j){ return j >= 0; }); }
  function draw(st, i){ if(!st.dk.length){ st.dk = MG.shuffle(st.dc); st.dc = []; } if(st.dk.length){ st.h[i].push(st.dk.shift()); sort(st.h[i]); } }
  function act(P, C, st, i, v){
    var k = v ? st.h[i].indexOf(v.c) : -1, b, t; if(k < 0 || i !== st.cur || st.win.length) return false; b = beats(st.fr, i, v.c); st.h[i].splice(k, 1); st.fr[i] = v.c; t = sum(st.fr, v.c);
    log(st, { k: "play", a: i, c: v.c, s: t, b: b }); for(k = 1; k < st.n; k++){ var j = (i + k) % st.n; if(b.indexOf(j) >= 0){ st.dc.push(st.fr[j]); st.fr[j] = 0; } } for(k = 1; k < st.n; k++) if(b.indexOf((i + k) % st.n) >= 0) draw(st, (i + k) % st.n);
    st.cur = (i + 1) % st.n; st.tn++; var c = st.fr[st.cur], l = []; if(c){ for(k = 0; k < st.n; k++){ j = (st.cur + k) % st.n; if(st.fr[j] === c){ l.push(j); st.dc.push(c); st.fr[j] = 0; } } log(st, { k: "push", a: st.cur, c: c, l: l }); }
    st.win = l.filter(function(q){ return !st.h[q].length; }); return true;
  }
  function late(P, C, st, i){ act(P, C, st, i, { c: st.h[i][Math.floor(Math.random() * st.h[i].length)] }); }
  function over(st){ if(!st.win.length && !st.stop) return null; var l = st.h.map(function(h, i){ return h.length + (st.fr[i] ? 1 : 0); }); return MG.Table.rank(l, true).map(function(r, i){ return { s: r.s, j: l[i] ? "第 " + r.r + " 名・剩 " + l[i] + " 張 left" : "牌出完了，贏了 Win" }; }); }

  // ---------- 電腦：只看自己的手牌和桌上的牌 ----------
  function bot(P, C, st, i){
    var nz = { easy: 6, mid: 2, hard: .5 }[C.lv] || 2, best = null; st.h[i].forEach(function(c, k){
      if(k && st.h[i][k - 1] === c) return; var f = st.fr.slice(), t, p = 1, v = 0, j, q; f[i] = c; t = sum(f, c); beats(st.fr, i, c).forEach(function(b){ f[b] = 0; v += 1.2 + (st.h[b].length < 3 ? 2 : 0) + (b === (i + 1) % st.n ? 1.5 : 0); });
      for(j = 1; j < st.n; j++){ q = (i + j) % st.n; if(f[q] === c){ break; } var hi = 0; for(var x = 2; x <= 20; x++) if(x !== c && x + sum(f.map(function(y, z){ return z === q ? 0 : y; }), x) > t) hi += NUM[x]; p *= 1 - Math.min(.92, hi / 90 * 1.9); }   // 輪到同數字的人時就一起推過去
      v += p * 10 - c * .08 + (Math.random() - .5) * nz; if(!best || v > best.v) best = { v: v, c: c }; }); return { c: best.c };
  }

  // ---------- 畫面 ----------
  function lv(c){ return c < 5 ? 1 : c < 9 ? 2 : c < 13 ? 3 : c < 17 ? 4 : 5; }
  var PET = [0, 0, "bee", "butterfly", "mouse", "hamster", "frog", "fish", "duck", "owl", "rabbit", "cat", "fox", "penguin", "sheep", "monkey", "panda", "horse", "tiger", "giraffe", "elephant"];
  function card(c, attr, cls, more){ return MG.Stage.kd({ a: attr || null, n: c, pic: ART[c] ? "fuji/" + c + ".jpg" : "", stk: PET[c], cls: "fl" + lv(c) + " " + (cls || ""), more: more }); }
  function name(t, i, my){ return '<b>' + (i === my ? '你' : esc(t.nm[i])) + '</b>'; }
  function names(t, l, my){ return l.map(function(i){ return name(t, i, my); }).join("、"); }
  function front(t, i, hit){ var c = t.fr[i], s = c ? sum(t.fr, c) : 0; return c ? card(c, '', (hit && hit.indexOf(i) >= 0 ? "hit" : ""), s > c ? '<u>＝' + s + '</u>' : '') : '<div class="slot"></div>'; }   // 放在自己面前的牌；好幾個人一樣就加起來
  function sit(t, i, hit){ return { on: t.cur === i && !t.res, hc: t.hn[i], tail: front(t, i, hit), cls: hit && hit.indexOf(i) >= 0 ? "fl" : "" }; }
  function seats(t, my, hit){ return MG.Stage.seats(t, my, function(i){ return sit(t, i, hit); }); }
  function line(t, e, my){
    if(e.k === "first") return name(t, e.a, my) + ' 先開始 goes first'; if(e.k === "push") return names(t, e.l, my) + ' 的 <b class="nb">' + e.c + '</b> 推過去了，少一張牌！ Pushed through';
    return name(t, e.a, my) + ' 出 <b class="nb">' + e.c + '</b>' + (e.s > e.c ? '，加起來 <b class="nb">' + e.s + '</b>' : '') + (e.b.length ? '，沖掉 ' + names(t, e.b, my) + ' 的牌 flushed' : '');
  }
  function logs(t, my, n){ var l = t.lg.slice(-n); return '<div class="lgs">' + l.map(function(e, i){ return '<div class="' + (e.k === "push" ? "pu " : "") + (i === l.length - 1 ? "nw" : "") + '">' + line(t, e, my) + '</div>'; }).join("") + '</div>'; }
  function table(t, my, hit){ return '<div class="pt-t fj-tb">' + (my >= 0 ? '<div class="fr" data-front>' + front(t, my, hit) + '<span class="ptn">你面前的牌 Your card</span></div>' : '') + '<div>' + logs(t, my, 2) + '<div class="ptn">牌堆 Deck <b>' + t.dk + '</b></div></div></div>'; }

  function ui(x){
    var sel = -1, k0 = "", ln = -1;
    function render(){
      var t = x.t, my = x.me.p, h = x.me.h, mine = x.my() && t.cur === my, hit = null, f, s; if(t.k !== k0){ k0 = t.k; sel = -1; } if(!mine) sel = -1; if(sel >= 0){ hit = beats(t.fr, my, h[sel]); f = t.fr.slice(); f[my] = h[sel]; s = sum(f, h[sel]); }
      x.el.innerHTML = '<div class="pt-w fj">' + seats(t, my, hit) + table(t, my, hit) + MG.Stage.bar(t, my, { on: t.cur === my }, '<div class="fj-tip">' + (!mine ? (t.cur === my ? MG.Stage.wait : '等 ' + name(t, t.cur, my) + '… Waiting') : sel < 0 ? '<b>換你了！</b>選一張牌出 Your turn: choose a card' : (s > h[sel] ? '跟一樣的數字加起來是 <b>' + s + '</b>。' : '') + (hit.length ? '可以沖掉 ' + names(t, hit, my) + ' 的牌 This flushes their cards' : '沒有沖掉別人的牌 This flushes nobody')) + '</div>') +
        '<div class="pt-a">' + (mine ? '<button type="button" class="mg-btn big primary" data-f="go"' + (sel >= 0 ? '' : ' disabled') + '>出牌 Play</button>' : '') + '</div><div class="pt-h fj-h">' + h.map(function(c, k){ return card(c, 'data-c="' + k + '"' + (mine ? '' : ' disabled'), sel === k ? "on" : ""); }).join("") + '</div><div class="lv-ft"><button type="button" class="mg-btn sm" data-f="help">規則 Rules</button></div></div>';
      var l = t.lg[t.lg.length - 1]; if(l && l.n !== ln){ if(ln >= 0) t.lg.forEach(function(e){ if(e.n <= ln) return; var me; if(e.k === "play"){ MG.Stage.fx("card"); me = e.b.indexOf(my) >= 0; if(e.b.length) setTimeout(function(){ MG.Stage.fx(me ? "hurt" : "slash"); }, 200); if(me) MG.Stage.banner("你的牌被沖掉了", "Your card is flushed", "bad"); } else if(e.k === "push"){ me = e.l.indexOf(my) >= 0; setTimeout(function(){ MG.Stage.fx(me ? "heal" : "deal"); }, 300); if(me) MG.Stage.banner("推過去了！少一張牌", "Pushed through!", "mine"); } }); ln = l.n; } if(mine && x.__k !== t.k){ x.__k = t.k; MG.Stage.fx("turn"); }
    }
    function click(e){
      var b = e.target.closest("[data-f]"); if(b && b.dataset.f === "help") return help(x); if(!x.my() || (b && b.disabled)) return; if(b){ x.act({ c: x.me.h[sel] }); render(); return; }
      if(!(b = e.target.closest("[data-c]"))) return; var k = Number(b.dataset.c); sel = sel === k ? -1 : k; MG.beep("pop"); render();
    }
    return { render: render, click: click };
  }
  function help(x){
    MG.dialog('<h3>富士流怎麼玩 How to play</h3><ul class="rm-hp"><li>輪到你就出一張牌，放在自己面前。比它小的牌都被沖掉，那些人要重抽一張。<br><small>On your turn play one card. It flushes every lower card, and those players draw a new one.</small></li><li>一樣的數字會加起來。兩個人都出 7，就一起算 14。<br><small>Equal numbers add up. Two 7s count as 14 together.</small></li><li>再輪到你的時候，牌還在面前，就推過去了：丟掉，不用補牌。跟你同數字的人也一起丟掉。<br><small>If your card is still there on your next turn, you push it through: discard it and do not draw. Everyone with the same number does too.</small></li><li>最先把牌都推完的人贏，可以好幾個人一起贏。<br><small>Push all your cards through to win. Players can win together.</small></li></ul><p class="note">一共 90 張：小的多，大的少。2 有 16 張，16 到 20 各只有 1 張。 90 cards: many low, few high.</p><div class="mg-row end"><button class="mg-btn" data-close>關閉 Close</button></div>');
  }

  MG.TG.fuji = {
    id: "fuji", title: "富士流 Fuji Flush", need: 0, info: { e: "", img: "joker/cards.png", t: "富士流", d: "出大牌沖掉別人的小牌，一樣的數字可以合作；最先出完牌的人贏" }, defaults: { sec: 30, min: 20, bots: 3, lv: "mid", tables: 0, music: "ocean" }, words: function(){ return false; },
    setup: function(c, seg){
      c = conf(c); return '<div class="mg-opt">' + MG.Table.optRows("fuji", c, seg, { sec: [15, 30, 45, 60, 0], min: [10, 20, 30, 0], bots: [2, 3, 4, 5, 6, 7] }) +
        '<div class="note" style="margin-top:6px;">一桌 3～8 人，人多會自動分桌；不到 4 人時用電腦補。規則照桌遊原版，90 張數字牌，不用生詞，可以練數字和「我們加起來是十四」。最先出完牌的人 100 分，其他人看剩幾張：70、50、40、30…。時間到就比誰剩最少。老師的畫面看不到手牌，要一直開著。</div></div>';
    }, min: 3, max: 8, fill: 4, conf: conf, summary: summary, prep: prep, init: init, act: act, bot: bot, late: late, over: over, ui: ui, beats: beats, sum: sum, NUM: NUM,
    wait: function(st, C){ return { k: "t" + st.tn, seats: [st.cur], sec: C.sec }; },
    pub: function(st){ return { cur: st.cur, fr: st.fr, hn: st.h.map(function(h){ return h.length; }), dk: st.dk.length, lg: st.lg.slice(-6) }; }, priv: function(st, i){ return { h: st.h[i] }; },
    host: function(P, C, t){ return seats(t, -1) + table(t, -1); }, endView: function(x){ return '<div class="fj">' + logs(x.t, x.me.p, 3) + '</div>'; }
  };
})();
