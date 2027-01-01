/* 曼米中文 · 召喚黑貓（牌桌遊戲，底層在 table.js）：2～5 人，看不到自己的手牌，別人看得到；每輪各出一張，最大的收走全部的牌當分數
   規則照桌遊（Zing-a-Zam）：每人 1～8 各一張，開始前翻一張給自己看；黑貓牌 12 張（沒有 4 和 5，其他各兩張），抽到的牌面朝自己。
   一樣大時後出的贏；有人出 8，1 就贏。有人手牌出完就結束，分數堆一張一分，同分比 8 的張數，再比 7…
   翻給自己看的牌，別人就看不到了；分數堆是蓋著的，不能數（畫面也不顯示幾張）。
   圖：放 games/zam/{1～8}.jpg（咒語）、a0～a4.jpg（五個魔法師）、cat.jpg（黑貓）、back.jpg（牌背），再加進 ART；背景 bg.jpg 加進 stage.js 的 BG */
(function(){
  var MG = window.MG, esc = MG.esc; MG.TG = MG.TG || {};
  var ART = {}, S = [null,
    ["預言", "yùyán", "Prophecy", "有人出 8 的話，1 就贏這一輪。", "If anyone plays an 8, the 1 wins the round."],
    ["偷牌", "tōupái", "Steal", "從一個人的分數堆拿走一張。", "Take a card from someone's score pile."],
    ["翻牌", "fānpái", "Flip", "把自己的一張手牌翻過來看。", "Turn one of your cards so you can see it."],
    ["召喚黑貓", "zhàohuàn hēimāo", "Call the cat", "抽一張黑貓牌，自己看得到。", "Draw a cat card. You can see it."],
    ["魔鏡", "mójìng", "Mirror", "學這一輪別人出過的一個咒語（1 不能學）。", "Copy a spell already played this round (not the 1)."],
    ["操控", "cāokòng", "Puppet", "幫下一個人選他要出哪一張牌。", "Choose the card the next player must play."],
    ["冰凍", "bīngdòng", "Freeze", "下一個人這一輪不能出牌。", "The next player cannot play this round."],
    ["送禮", "sònglǐ", "Gift", "從自己的分數堆送一張給別人。", "Give a card from your score pile to someone."]];
  function conf(c){ c = c || {}; return { gms: Number(c.gms) === 3 ? 3 : 1, sec: c.sec == null ? 45 : Number(c.sec), min: c.min == null ? 20 : Number(c.min), bots: Number(c.bots) || 3, lv: c.lv || "mid", tables: Number(c.tables) || 0 }; }
  function summary(c){ c = conf(c); return "召喚黑貓 Zing-a-Zam・" + (c.gms === 3 ? "玩三局 3 games" : "玩一局 1 game") + (c.sec ? "・每次 " + c.sec + " 秒 sec" : "") + (c.min ? "・最多 " + c.min + " 分鐘 min" : ""); }
  function prep(cfg){ return { ph: [""].concat(MG.withPhon(S.slice(1).map(function(k){ return { w: k[0], p: k[1] }; }), cfg.phon).map(function(w){ return w.p || ""; })) }; }
  function fill(n, v){ var a = []; while(a.length < n) a.push(typeof v === "function" ? v() : v); return a; }
  function pick(a){ return a[Math.floor(Math.random() * a.length)]; }

  // ---------- 規則 ----------  手牌 { c:數字, a:誰的（-1＝黑貓）, f:1 牌面朝自己 }；分數堆最後一張是最上面
  function init(P, C, n){ var st = { n: n, lv: C.lv, gms: C.gms, gm: 0, tot: fill(n, 0), tn: 0, lg: [], ln: 0, fin: false }; deal(st, Math.floor(Math.random() * n)); return st; }
  function deal(st, first){
    var i, lo = Math.min.apply(null, st.tot), cat = [], ex = st.gm > 0 && st.tot.some(function(t){ return t !== lo; }); [1, 2, 3, 6, 7, 8].forEach(function(c){ cat.push(c, c); }); st.gm++; st.cat = MG.shuffle(cat); st.sp = fill(st.n, function(){ return []; }); st.h = []; st.seen = fill(st.n, function(){ return []; });
    for(i = 0; i < st.n; i++){ st.h.push(MG.shuffle([1, 2, 3, 4, 5, 6, 7, 8]).map(function(c, k){ return { c: c, a: i, f: k === 0 || (k === 1 && ex && st.tot[i] === lo) ? 1 : 0 }; })); st.h[i] = MG.shuffle(st.h[i]); }
    st.rd = 0; round(st, first);
  }
  function log(st, e){ e.n = ++st.ln; e.r = st.rd; st.lg.push(e); if(st.lg.length > 16) st.lg.shift(); return e; }
  function round(st, first){ st.rd++; st.tb = []; st.q = []; for(var i = 0; i < st.n; i++) st.q.push((first + i) % st.n); st.force = -1; st.wn = -1; st.ok = []; log(st, { k: "round", a: first }); next(st); }
  function step(st, ph){ st.ph = ph; st.tn++; }
  function next(st){ if(!st.q.length) return finish(st); st.cur = st.q[0]; step(st, "play"); if(st.force >= 0){ var k = st.force; st.force = -1; put(st, st.cur, k, 1); } }
  function winner(tb){ var e8 = tb.some(function(x){ return x.c === 8; }), w = null; tb.forEach(function(x){ var v = x.c === 1 && e8 ? 9 : x.c; if(!w || v >= w.v) w = { v: v, p: x.p }; }); return w ? w.p : -1; }
  function put(st, i, k, fd){ var x = st.h[i].splice(k, 1)[0]; st.q.shift(); st.tb.push({ p: i, c: x.c, a: x.a }); if(x.a >= 0) st.seen[i].push(x.c); log(st, { k: "play", a: i, c: x.c, fd: fd || 0 }); if(x.c === 5) mirror(st, i); else cast(st, i, x.c); }
  function copies(st){ var o = []; st.tb.slice(0, -1).forEach(function(x){ if(x.c !== 1 && x.c !== 5 && o.indexOf(x.c) < 0) o.push(x.c); }); return o; }
  function mirror(st, i){ var o = copies(st); if(!o.length){ log(st, { k: "none", a: i, c: 5 }); return next(st); } if(o.length === 1){ log(st, { k: "copy", a: i, c: o[0] }); return cast(st, i, o[0]); } step(st, "copy"); }
  function piles(st, i){ return st.sp.map(function(_, j){ return j; }).filter(function(j){ return j !== i && st.sp[j].length; }); }
  function others(st, i){ return st.sp.map(function(_, j){ return j; }).filter(function(j){ return j !== i; }); }
  function hidden(st, i){ return st.h[i].map(function(x, k){ return x.f ? -1 : k; }).filter(function(k){ return k >= 0; }); }
  function cast(st, i, c){
    var l, none = function(){ log(st, { k: "none", a: i, c: c }); next(st); };
    if(c === 1) return next(st);
    if(c === 2){ l = piles(st, i); return !l.length ? none() : l.length === 1 ? steal(st, i, l[0]) : step(st, "steal"); }
    if(c === 3){ l = hidden(st, i); return !l.length ? none() : l.length === 1 ? flip(st, i, l[0]) : step(st, "flip"); }
    if(c === 4){ if(!st.cat.length) return none(); st.h[i].push({ c: st.cat.shift(), a: -1, f: 1 }); log(st, { k: "cat", a: i }); return next(st); }
    if(c === 6){ if(!st.q.length) return none(); if(st.h[st.q[0]].length === 1){ st.force = 0; log(st, { k: "point", a: i, t: st.q[0] }); return next(st); } return step(st, "point"); }
    if(c === 7){ if(!st.q.length) return none(); log(st, { k: "ice", a: i, t: st.q.shift() }); return next(st); }
    if(!st.sp[i].length) return none(); l = others(st, i); return l.length === 1 ? give(st, i, l[0]) : step(st, "give");
  }
  function steal(st, i, t){ st.sp[i].push(st.sp[t].pop()); log(st, { k: "steal", a: i, t: t }); next(st); }
  function give(st, i, t){ st.sp[t].push(st.sp[i].pop()); log(st, { k: "give", a: i, t: t }); next(st); }
  function flip(st, i, k){ st.h[i][k].f = 1; log(st, { k: "flip", a: i }); next(st); }
  function finish(st){ var w = winner(st.tb); st.wn = w; st.tb.forEach(function(x){ st.sp[w].push(x.c); }); log(st, { k: "win", a: w, m: st.tb.length }); st.last = st.h.some(function(h){ return !h.length; }); if(st.last) st.tot = st.tot.map(function(t, i){ return t + st.sp[i].length; }); st.ok = []; step(st, "show"); }
  function go(st){
    if(!st.last) return round(st, st.wn); if(st.gm >= st.gms){ st.fin = true; return; }
    if(st.ph === "show"){ st.ok = []; return step(st, "mid"); } var hi = Math.max.apply(null, st.tot), l = []; st.tot.forEach(function(t, i){ if(t === hi) l.push(i); }); deal(st, pick(l));   // 分數最高的先開始
  }
  function act(P, C, st, i, v){
    if(!v || st.fin) return false; if(st.ph === "show" || st.ph === "mid"){ if(st.ok.indexOf(i) >= 0) return false; st.ok.push(i); if(st.ok.length >= st.n) go(st); return true; } if(i !== st.cur) return false;
    var k = v.k, t = v.t; if(st.ph === "play"){ if(!st.h[i][k]) return false; put(st, i, k); return true; }
    if(st.ph === "copy"){ if(copies(st).indexOf(v.c) < 0) return false; log(st, { k: "copy", a: i, c: v.c }); cast(st, i, v.c); return true; }
    if(st.ph === "steal"){ if(piles(st, i).indexOf(t) < 0) return false; steal(st, i, t); return true; }
    if(st.ph === "give"){ if(others(st, i).indexOf(t) < 0) return false; give(st, i, t); return true; }
    if(st.ph === "flip"){ if(hidden(st, i).indexOf(k) < 0) return false; flip(st, i, k); return true; }
    if(st.ph === "point"){ if(!st.h[st.q[0]][k]) return false; st.force = k; log(st, { k: "point", a: i, t: st.q[0] }); next(st); return true; } return false;
  }
  function late(P, C, st, i){
    var p = st.ph; act(P, C, st, i, p === "play" ? { k: Math.floor(Math.random() * st.h[i].length) } : p === "copy" ? { c: pick(copies(st)) } : p === "steal" ? { t: pick(piles(st, i)) } : p === "give" ? { t: pick(others(st, i)) } : p === "flip" ? { k: pick(hidden(st, i)) } : p === "point" ? { k: Math.floor(Math.random() * st.h[st.q[0]].length) } : {});
  }
  function sums(st){ return st.last ? st.tot : st.tot.map(function(t, i){ return t + st.sp[i].length; }); }
  function over(st){
    if(!st.fin && !st.stop) return null; var tot = sums(st), key = tot.map(function(t, i){ var k = [t]; if(st.gm === 1) for(var c = 8; c > 0; c--) k.push(st.sp[i].filter(function(x){ return x === c; }).length); return k; });
    var v = key.map(function(a){ return key.filter(function(b){ for(var j = 0; j < a.length; j++) if(a[j] !== b[j]) return a[j] > b[j]; return false; }).length; }); return MG.Table.rank(v).map(function(r, i){ return { s: r.s, j: "第 " + r.r + " 名・" + tot[i] + " 張 cards" }; });
  }

  // ---------- 電腦：只用自己看得到的（翻過來的、出過的、別人的手牌） ----------
  function bot(P, C, st, i){
    var nz = { easy: 5, mid: 1.6, hard: .5 }[C.lv] || 1.6, h = st.h[i], best = null, r = st.q.length - 1, un;
    if(st.ph === "show" || st.ph === "mid") return {}; function rnd(){ return (Math.random() - .5) * nz; }
    function val(c){ var tb = st.tb.concat({ p: i, c: c }), top = winner(tb) === i, e8 = st.tb.some(function(x){ return x.c === 8; }), rr = Math.max(0, r - (c === 7 ? 1 : 0)), p = top ? (c === 1 ? (e8 ? Math.pow(.85, rr) : 0) : c === 8 ? Math.pow(.82, rr) : Math.pow(c / 8.5, rr)) : c === 1 ? .1 * rr : 0, v = p * (st.tb.length + 1 + rr); if(c === 2 && piles(st, i).length) v += 1; if(c === 8 && st.sp[i].length) v -= 1; if(c === 4) v += .7; if(c === 3 || c === 6) v += .4; return v; }
    if(st.ph === "play"){
      un = [1, 2, 3, 4, 5, 6, 7, 8].filter(function(c){ return st.seen[i].indexOf(c) < 0 && !h.some(function(x){ return x.f && x.a === i && x.c === c; }); }); var av = un.reduce(function(a, c){ return a + val(c); }, 0) / (un.length || 1);
      h.forEach(function(x, k){ var v = (x.f ? val(x.c) : av) + rnd(); if(!best || v > best.v) best = { v: v, k: k }; }); return { k: best.k };
    }
    if(st.ph === "copy"){ var o = copies(st), pr = { 2: 5, 7: st.q.length ? 4 : 0, 4: 3.5, 3: 3, 6: st.q.length ? 2.5 : 0, 8: st.sp[i].length ? -2 : 1 }; o.sort(function(a, b){ return pr[b] - pr[a]; }); return { c: C.lv === "easy" ? pick(o) : o[0] }; }
    if(st.ph === "flip") return { k: pick(hidden(st, i)) };
    if(st.ph === "steal" || st.ph === "give"){ var l = st.ph === "steal" ? piles(st, i) : others(st, i), sg = st.ph === "steal" ? 1 : -1; l.forEach(function(t){ var v = sg * st.sp[t].length + rnd() * 2; if(!best || v > best.v) best = { v: v, t: t }; }); return { t: best.t }; }
    var nx = st.q[0]; st.h[nx].forEach(function(x, k){ var c = x.f ? 4.5 : x.c, v = (winner(st.tb.concat({ p: nx, c: c })) === nx ? 0 : 3) - c * .2 + rnd(); if(!best || v > best.v) best = { v: v, k: k }; }); return { k: best.k };
  }

  // ---------- 畫面 ----------
  function art(k){ return ART[k] ? '<img src="zam/' + k + '.jpg" alt="" draggable="false">' : ''; }
  function tag(e, attr, cls, html){ return '<' + e + (e === "button" ? ' type="button"' : '') + (attr ? ' ' + attr : '') + ' class="' + cls + '">' + html + '</' + e + '>'; }
  function card(P, c, a, attr, cls, who){   // a＝誰的牌（決定顏色），-1＝黑貓牌；c＝0 牌背
    var k = S[c], h = c ? (ART[c] ? '<i>' + c + '</i>' : '') + '<span class="art">' + (art(c) || '<em>' + c + '</em>') + '</span><b>' + k[0] + '</b><s>' + esc(P.ph[c]) + '</s><small>' + k[2] + '</small>' : '<span class="bk">' + art("back") + '<em>？</em></span>';
    return tag(attr ? "button" : "div", attr, 'zm-c zo' + (a < 0 ? 'c' : a) + ' ' + (c ? '' : 'back ') + (cls || ""), h + (a < 0 && c ? '<u class="ct">黑貓 Cat</u>' : '') + (who || ''));
  }
  function mini(c, a){ return '<i class="zm-m zo' + (a < 0 ? 'c' : a) + (c ? '' : ' x') + '">' + (c || '') + '</i>'; }
  function name(t, i, my){ return '<b>' + (i === my ? '你' : esc(t.nm[i])) + '</b>'; }
  function seats(t, my, hs, pk){
    return '<div class="zm-st n' + t.n + '">' + t.nm.map(function(x, i){
      var ok = pk && pk.indexOf(i) >= 0, h = i === my ? null : hs ? hs[i] : null, on = t.ph !== "show" && t.ph !== "mid" && t.cur === i;
      return tag(ok ? "button" : "div", (ok ? 'data-t="' + i + '" ' : '') + 'data-seat="' + i + '"', 'zm-p zo' + i + (on ? " on" : "") + (i === my ? " me" : "") + (ok ? " pick" : "") + (t.ph === "show" && t.wn === i ? " win" : ""), '<b>' + (t.bt[i] ? MG.Stage.ic("bot") : t.aw[i] ? MG.Stage.ic("sleep") : "") + esc(x) + '</b>' + (ART["a" + i] ? '<span class="av">' + art("a" + i) + '</span>' : '') +
        '<span class="hs">' + (i === my ? '' : t.hf[i].map(function(f, k){ var y = h && h[k]; return mini(y ? y.c : 0, y ? y.a : i); }).join("")) + '</span><small class="' + (t.sp[i] ? "has" : "") + '">' + (t.gms > 1 && t.gm > 1 ? '前面 ' + t.pre[i] + ' 分・' : '') + (t.sp[i] ? '<span class="pl"></span>有分數牌 Has points' : '還沒有分數 No points') + '</small>');
    }).join("") + '</div>';
  }
  function line(t, e, my){
    var A = name(t, e.a, my), T = e.t != null ? name(t, e.t, my) : "", c = e.c, k = c ? '<b class="sp">' + c + ' ' + S[c][0] + '</b>' : "";
    if(e.k === "round") return '第 ' + e.r + ' 輪，' + A + ' 先出 Round ' + e.r; if(e.k === "play") return A + ' 出 ' + k + (e.fd ? '（被指定的 chosen）' : ''); if(e.k === "none") return A + ' 的' + k + '沒有效果 No effect'; if(e.k === "copy") return A + ' 學 ' + k + ' copies it';
    if(e.k === "steal") return A + ' 從 ' + T + ' 那裡偷了一張 stole a card'; if(e.k === "give") return A + ' 送 ' + T + ' 一張 gave a card'; if(e.k === "flip") return A + ' 翻開自己的一張牌 turned a card'; if(e.k === "cat") return A + ' 召喚了一隻黑貓 got a cat card';
    if(e.k === "point") return A + ' 幫 ' + T + ' 選了一張牌 chose a card for'; if(e.k === "ice") return T + ' 被 ' + A + ' 冰凍了，不能出牌 is frozen'; return A + ' 贏了這一輪，收走 ' + e.m + ' 張牌 wins the round';
  }
  function table(P, t, my, cp){
    var l = t.lg.filter(function(e){ return e.r === t.rd; }).slice(-3);
    return '<div class="zm-tb">' + (t.tb.length ? '<div class="cs">' + t.tb.map(function(x, k){ var ok = cp && cp.indexOf(x.c) >= 0; return card(P, x.c, x.a, ok ? 'data-cp="' + x.c + '"' : '', (ok ? "pick " : "") + (t.ph === "show" ? (x.p === t.wn ? "win" : "lose") : ""), '<span class="wh">' + (x.p === my ? '你 You' : esc(t.nm[x.p])) + '</span>'); }).join("") + '</div>' : '') + '<div class="lg">' + l.map(function(e, i){ return '<div class="' + (i === l.length - 1 ? "nw" : "") + '">' + line(t, e, my) + '</div>'; }).join("") + '</div></div>';
  }
  function scores(t, my){ return '<div class="zm-mid"><h3>第 ' + t.gm + ' 局結束了 End of game ' + t.gm + '</h3>' + t.nm.map(function(x, i){ return { i: i, s: t.tot[i], x: t.tot[i] - t.pre[i] }; }).sort(function(a, b){ return b.s - a.s; }).map(function(r){ return '<p>' + name(t, r.i, my) + '　這一局 ' + r.x + ' 張，一共 <b>' + r.s + '</b> 張</p>'; }).join("") + '<small>總分最少的人，下一局可以多看一張牌 The lowest score sees one more card next game</small></div>'; }

  function ui(x){
    var sel = -1, k0 = "", ln = -1;
    function render(){
      var t = x.t, my = x.me.p, h = x.me.h, all = t.ph === "show" || t.ph === "mid", mine = x.my() && !all && t.cur === my, ph = mine ? t.ph : "", pk = ph === "steal" ? t.sp.map(function(s, i){ return s && i !== my ? i : -1; }).filter(function(i){ return i >= 0; }) : ph === "give" ? t.sp.map(function(_, i){ return i; }).filter(function(i){ return i !== my; }) : null, nx = t.q[0], tip, c;
      if(t.k !== k0){ k0 = t.k; sel = -1; } if(ph !== "play") sel = -1; c = sel >= 0 ? h[sel] : null;
      tip = t.ph === "show" ? '' : all ? '' : !mine ? (t.cur === my ? '…' : '等 ' + name(t, t.cur, my) + '… Waiting') : ph === "play" ? (sel < 0 ? '<b>換你了！</b>選一張牌，蓋著的也可以 Your turn: choose any card' : c.c ? '<b>' + c.c + ' ' + S[c.c][0] + '</b>：' + S[c.c][3] + ' ' + S[c.c][4] : '你看不到這張牌是什麼 You cannot see this card') : ph === "steal" ? '<b>偷牌：</b>點一個人 Tap a player to steal from' : ph === "give" ? '<b>送禮：</b>點一個人，送他一張分數 Tap a player to give a card' : ph === "flip" ? '<b>翻牌：</b>點一張蓋著的手牌，翻過來看 Tap a hidden card to turn it' : ph === "copy" ? '<b>魔鏡：</b>點桌上的一張牌，學它的咒語 Tap a card on the table to copy' : '<b>操控：</b>幫 ' + name(t, nx, my) + ' 選一張牌 Choose a card for them';
      x.el.innerHTML = '<div class="zm">' + seats(t, my, x.me.o, pk) + (t.ph === "mid" ? scores(t, my) : table(x.P, t, my, ph === "copy" ? t.cp : null)) +
        (all ? '<div class="zm-bt"><button type="button" class="mg-btn big primary" data-z="ok"' + (x.my() ? '' : ' disabled') + '>' + (!x.my() ? '等其他人… Waiting…' : t.ph === "mid" ? '下一局 Next game' : t.last ? '看結果 Results' : '下一輪 Next round') + '</button></div>' : '<div class="zm-tip">' + tip + '</div>') +
        (ph === "point" ? '<div class="zm-h pt">' + t.hf[nx].map(function(f, k){ var y = x.me.o[nx][k]; return card(x.P, y ? y.c : 0, y ? y.a : nx, 'data-k="' + k + '"', "pick"); }).join("") + '</div>' : '') +
        '<div class="zm-h">' + h.map(function(y, k){ var ok = ph === "play" || (ph === "flip" && !y.c); return card(x.P, y.c, y.c ? y.a : my, 'data-c="' + k + '"' + (ok ? '' : ' disabled'), (sel === k ? "on" : "") + (ph === "flip" && ok ? " pick" : "")); }).join("") + '</div>' +
        (ph === "play" ? '<div class="zm-bt"><button type="button" class="mg-btn big primary" data-z="go"' + (sel >= 0 ? '' : ' disabled') + '>出牌 Play</button></div>' : '') + '<div class="lv-ft"><button type="button" class="mg-btn sm" data-z="help">規則和咒語 Rules &amp; spells</button></div></div>'; fit(x.el);
      var l = t.lg[t.lg.length - 1]; if(l && l.n !== ln){ if(ln >= 0) t.lg.forEach(function(e){ if(e.n <= ln) return; var f = { play: "card", steal: "slash", give: "deal", flip: "card", cat: "magic", copy: "magic", ice: "magic", point: "magic", win: e.a === my ? "heal" : "gong" }[e.k]; if(f) setTimeout(function(){ MG.Stage.fx(f); }, e.k === "play" ? 0 : 260); if(e.k === "ice" && e.t === my) MG.Stage.banner("你被冰凍了", "You are frozen", "bad"); if(e.k === "point" && e.t === my) MG.Stage.banner("別人幫你選了牌", "Your card was chosen", "bad"); if(e.k === "win" && e.a === my) MG.Stage.banner("你贏了這一輪", "You win the round", "mine"); if(e.k === "steal" && e.t === my) MG.Stage.banner("你被偷了一張", "A card was stolen", "bad"); }); ln = l.n; }
      if(mine && x.__k !== t.k){ x.__k = t.k; if(ph === "play") MG.Stage.fx("turn"); }
    }
    function click(e){
      var b = e.target.closest("[data-z]"), ph = x.t.ph; if(b && b.dataset.z === "help") return help(x); if(!x.my() || (b && b.disabled)) return; if(b){ x.act(b.dataset.z === "ok" ? { ok: 1 } : { k: sel }); render(); return; }
      if((b = e.target.closest("[data-t]"))) x.act({ t: Number(b.dataset.t) }); else if((b = e.target.closest("[data-cp]"))) x.act({ c: Number(b.dataset.cp) }); else if((b = e.target.closest("[data-k]"))) x.act({ k: Number(b.dataset.k) });
      else if((b = e.target.closest("[data-c]")) && !b.disabled){ var k = Number(b.dataset.c); if(ph === "flip") x.act({ k: k }); else sel = sel === k ? -1 : k; } else return; MG.beep("pop"); render();
    }
    return { render: render, click: click };
  }
  function fit(el){ MG.$$(".zm-c > b, .zm-c > s, .zm-c .wh", el).forEach(function(b){ var w = b.parentNode.clientWidth - 4, z = parseFloat(getComputedStyle(b).fontSize); while(z > 9 && b.scrollWidth > Math.max(w, b.clientWidth) + 1){ z -= 1; b.style.fontSize = z + "px"; } }); }
  function help(x){
    MG.dialog('<h3>召喚黑貓怎麼玩 How to play</h3><ul class="rm-hp"><li>每個人有 1 到 8 八張牌。你看不到自己的牌，別人看得到。<br><small>Everyone has cards 1 to 8. You cannot see your own cards, but the others can.</small></li><li>每一輪每個人出一張，照牌上的咒語做。<br><small>Each round everyone plays one card and does its spell.</small></li><li>數字最大的人收走全部的牌；一樣大，後出的贏。有人出 8 的話，1 贏。<br><small>The highest number takes all the cards. If tied, the later card wins. A 1 beats an 8.</small></li><li>有人的牌出完就結束，分數牌最多的人贏。分數牌蓋著，不能數，要自己記。<br><small>The game ends when someone runs out of cards. Most cards wins. You may not count the piles.</small></li></ul><div class="zm-all">' +
      S.slice(1).map(function(k, i){ return '<div><i>' + (i + 1) + '</i><span><b>' + k[0] + ' ' + k[2] + '</b><br>' + k[3] + '<br><small>' + k[4] + '</small></span></div>'; }).join("") + '</div><p class="note">黑貓牌有 1、2、3、6、7、8，各兩張。 Cat cards: two each of 1, 2, 3, 6, 7 and 8.</p><div class="mg-row end"><button class="mg-btn" data-close>關閉 Close</button></div>', { wide: true });
  }

  MG.TG.zam = {
    id: "zam", title: "召喚黑貓 Zing-a-Zam", need: 0, info: { e: "", img: "../icons/e/cat.png", t: "召喚黑貓", d: "看不到自己的牌，別人看得到；出牌比大小、放咒語，收最多牌的人贏" }, defaults: { gms: 1, sec: 45, min: 20, bots: 3, lv: "mid", tables: 0, music: "adventure" }, words: function(){ return false; },
    setup: function(c, seg){
      c = conf(c); return '<div class="mg-opt"><label>玩幾局</label><div>' + seg("zam.gms", c.gms, [[1, "一局"], [3, "三局，分數加起來"]]) + '<div class="note" style="margin-top:4px;">' + (c.gms === 1 ? '有人手牌出完就結束，大約 8 輪。' : '總分最少的人，下一局可以多看一張自己的牌。') + '</div></div>' + MG.Table.optRows("zam", c, seg, { sec: [30, 45, 60, 90, 0], min: [10, 20, 30, 0], bots: [1, 2, 3, 4] }) +
        '<div class="note" style="margin-top:6px;">一桌 2～5 人，人多會自動分桌；不到 3 人時用電腦補。規則照桌遊原版，不用生詞，可以練「你要出幾號？」「我要偷你的牌」。名次分數：100、70、50、40、30。老師的畫面看不到手牌，要一直開著。</div></div>';
    }, min: 2, max: 5, fill: 3, conf: conf, summary: summary, prep: prep, init: init, act: act, bot: bot, late: late, over: over, ui: ui, fit: fit, winner: winner, copies: copies,
    wait: function(st, C){ return st.ph === "show" || st.ph === "mid" ? { k: "s" + st.tn, seats: st.h.map(function(_, i){ return i; }).filter(function(i){ return st.ok.indexOf(i) < 0; }), sec: st.ph === "mid" ? 20 : 10, soft: true, fast: true } : { k: "t" + st.tn, seats: [st.cur], sec: C.sec }; },
    pub: function(st){ var end = st.last && (st.ph === "mid" || st.fin); return { rd: st.rd, gm: st.gm, gms: st.gms, ph: st.ph, cur: st.cur, q: st.q, tb: st.tb, hf: st.h.map(function(h){ return h.map(function(x){ return x.f; }); }), sp: st.sp.map(function(s){ return s.length ? 1 : 0; }), tot: end ? st.tot : [], pre: st.last ? st.tot.map(function(t, i){ return t - st.sp[i].length; }) : st.tot, cp: st.ph === "copy" ? copies(st) : [], wn: st.wn, last: !!st.last && st.gm >= st.gms, lg: st.lg.slice(-9) }; },
    priv: function(st, i){ return { h: st.h[i].map(function(x){ return x.f ? { c: x.c, a: x.a } : { c: 0 }; }), o: st.h.map(function(h, j){ return j === i ? [] : h.map(function(x){ return x.f ? 0 : { c: x.c, a: x.a }; }); }) }; },
    host: function(P, C, t){ return seats(t, -1) + (t.ph === "mid" ? scores(t, -1) : table(P, t, -1)); }
  };
})();
