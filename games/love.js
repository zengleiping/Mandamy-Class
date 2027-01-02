/* 曼米中文 · 情書（牌桌遊戲，底層在 table.js）：2～6 人，手上一張、抽一張、打一張，靠推理把別人請出局，把情書送到公主手上
   規則照 2019 年版的桌遊（21 張、2～6 人）；經典版拿掉 1 張守衛、2 張大臣、2 張間諜（16 張、2～4 人），其他一樣。
   角色圖：放 games/love/{0～9}.jpg 再把數字加進 ART；背景 bg.jpg 加進 stage.js 的 BG */
(function(){
  var MG = window.MG, esc = MG.esc; MG.TG = MG.TG || {};
  var ART = { 0: 1, 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1, 7: 1, 8: 1, 9: 1 }, N = [2, 6, 2, 2, 2, 2, 2, 1, 1, 1], GOAL = { 2: 6, 3: 5, 4: 4, 5: 3, 6: 3 };
  // 牌面說明裡的 | 是牌上的換行（一行最多 10 個字，最多三行）；規則視窗會拿掉
  var K = [["間諜", "jiàndié", "Spy", "留到最後的人裡面，|只有你打過間諜，|就多拿 1 顆愛心。", "If only you played a Spy this round and you are still in, gain 1 heart."],
    ["守衛", "shǒuwèi", "Guard", "選一個人，猜他的牌|（不能猜守衛）。|猜對他就出局。", "Guess a player's card (not Guard). If right, they are out."],
    ["神父", "shénfù", "Priest", "選一個人，|偷看他的牌。", "Look at another player's card."],
    ["男爵", "nánjué", "Baron", "選一個人，|兩個人偷偷比牌，|數字小的出局。", "Compare cards with a player. The lower one is out."],
    ["侍女", "shìnǚ", "Handmaid", "下一次輪到你之前，|別人不能選你。", "No one can choose you until your next turn."],
    ["王子", "wángzǐ", "Prince", "選一個人或自己，|那個人丟掉手上的牌，|再抽一張。", "Choose anyone, even yourself: discard the hand and draw a new card."],
    ["大臣", "dàchén", "Chancellor", "抽兩張，留一張，|另外兩張放回|牌堆最下面。", "Draw 2 cards, keep 1, put 2 back under the deck."],
    ["國王", "guówáng", "King", "選一個人，|跟他交換手上的牌。", "Trade hands with another player."],
    ["女伯爵", "nǚ bójué", "Countess", "沒有效果。|手上有國王或王子時，|一定要打出女伯爵。", "No effect. You must play her if you also hold the King or a Prince."],
    ["公主", "gōngzhǔ", "Princess", "打出或丟掉公主，|你就出局。", "If you play or discard her, you are out."]];
  function conf(c){ c = c || {}; return { ver: c.ver === "old" ? "old" : "new", goal: Number(c.goal) || 0, sec: c.sec == null ? 60 : Number(c.sec), min: c.min == null ? 20 : Number(c.min), bots: Number(c.bots) || 3, lv: c.lv || "mid", pace: Number(c.pace) || 1.8, tables: Number(c.tables) || 0 }; }
  function summary(c){ c = conf(c); return "情書 Love Letter・" + (c.ver === "old" ? "經典版 Classic" : "2019 年版 2019 edition") + (c.goal ? "・先拿到 " + c.goal + " 顆愛心 hearts" : "") + (c.sec ? "・每次 " + c.sec + " 秒 sec" : "") + (c.min ? "・最多 " + c.min + " 分鐘 min" : ""); }
  function prep(cfg){ var ph = MG.withPhon(K.map(function(k){ return { w: k[0], p: k[1] }; }), cfg.phon); return { ph: ph.map(function(w){ return w.p || ""; }) }; }
  function counts(old){ var n = N.slice(); if(old){ n[0] = 0; n[1] = 5; n[6] = 0; } return n; }
  function fill(n, v){ var a = []; while(a.length < n) a.push(typeof v === "function" ? v() : v); return a; }

  // ---------- 規則 ----------
  function init(P, C, n){ var st = { n: n, old: C.ver === "old", lv: C.lv, goal: C.goal || GOAL[n], tk: fill(n, 0), rd: 0, tn: 0, lg: [], ln: 0, fin: false }; round(st, Math.floor(Math.random() * n)); return st; }
  function round(st, first){
    var d = [], i; counts(st.old).forEach(function(q, c){ for(var j = 0; j < q; j++) d.push(c); }); d = MG.shuffle(d); st.rd++;
    st.aside = d.shift(); st.up = st.n === 2 ? d.splice(0, 3) : []; st.h = fill(st.n, function(){ return [d.shift()]; }); st.dk = d; st.dp = fill(st.n, function(){ return []; }); st.al = fill(st.n, 1); st.pr = fill(st.n, 0); st.kn = fill(st.n, function(){ return {}; }); st.pv = fill(st.n, null); st.rv = null; st.ok = [];
    log(st, { k: "round", a: first }); turn(st, first);
  }
  function log(st, e){ e.n = ++st.ln; st.lg.push(e); if(st.lg.length > 12) st.lg.shift(); return e; }
  function alive(st){ return st.al.map(function(a, i){ return a ? i : -1; }).filter(function(i){ return i >= 0; }); }
  function turn(st, i){ st.cur = i; st.pr[i] = 0; st.h[i].push(st.dk.shift()); st.ph = "play"; st.tn++; }
  function forget(st, j){ st.kn.forEach(function(k){ delete k[j]; }); }
  function out(st, j){ st.al[j] = 0; st.h[j].forEach(function(c){ st.dp[j].push(c); }); st.h[j] = []; forget(st, j); }
  function targets(st, i, c){ var l = alive(st).filter(function(j){ return j !== i && !st.pr[j]; }); if(c === 5) l.push(i); return c === 1 || c === 2 || c === 3 || c === 5 || c === 7 ? l : []; }
  function legal(st, i, c){ var h = st.h[i]; return h.indexOf(c) >= 0 && (c === 8 || h.indexOf(8) < 0 || (h.indexOf(5) < 0 && h.indexOf(7) < 0)); }
  function act(P, C, st, i, v){
    if(!v || st.fin) return false; if(st.ph === "show"){ if(st.ok.indexOf(i) >= 0) return false; st.ok.push(i); if(st.ok.length >= st.n) next(st); return true; } if(i !== st.cur) return false;
    if(st.ph === "keep"){
      var h = st.h[i].slice(), p = h.indexOf(v.c); if(p < 0) return false; h.splice(p, 1); if(Array.isArray(v.o) && v.o.length === h.length && v.o.slice().sort().join() === h.slice().sort().join()) h = v.o.slice(); st.h[i] = [v.c]; st.dk = st.dk.concat(h); forget(st, i); return done(st);
    }
    var c = v.c, t = v.t, g = v.g, ts, e, x; if(!legal(st, i, c)) return false; ts = targets(st, i, c); if(!ts.length) t = -1; else if(ts.indexOf(t) < 0) return false;
    if(c === 1 && t >= 0 && !(g >= 0 && g <= 9 && g !== 1 && counts(st.old)[g])) return false;
    st.h[i].splice(st.h[i].indexOf(c), 1); st.dp[i].push(c); forget1(st, i, c); st.pv[i] = null; e = log(st, { k: "play", a: i, c: c, t: t }); x = st.h[i][0];
    if(c === 9) { out(st, i); e.o = i; }
    else if(c === 4) st.pr[i] = 1;
    else if(c === 6){ var q = st.dk.splice(0, 2); e.q = q.length; if(q.length){ st.h[i] = st.h[i].concat(q); st.ph = "keep"; st.tn++; return true; } }
    else if(t >= 0){
      var y = st.h[t][0]; if(c === 1){ e.g = g; if(y === g){ e.o = t; out(st, t); } }
      else if(c === 2){ st.kn[i][t] = y; st.pv[i] = { k: 2, t: t, c: y }; }
      else if(c === 3){ st.pv[i] = { k: 3, t: t, c: y, m: x }; st.pv[t] = { k: 3, t: i, c: x, m: y }; if(x === y){ e.tie = 1; st.kn[i][t] = y; st.kn[t][i] = x; } else { e.o = x < y ? i : t; out(st, e.o); } }
      else if(c === 5){ st.h[t] = []; st.dp[t].push(y); e.d = y; forget(st, t); if(y === 9){ e.o = t; out(st, t); } else st.h[t].push(st.dk.length ? st.dk.shift() : st.aside); }
      else if(c === 7){ st.h[i] = [y]; st.h[t] = [x]; forget(st, i); forget(st, t); st.kn[i][t] = x; st.kn[t][i] = y; st.pv[t] = { k: 7, t: i, c: y, m: x }; st.pv[i] = { k: 7, t: t, c: x, m: y }; }
    }
    return done(st);
  }
  function forget1(st, i, c){ st.kn.forEach(function(k){ if(k[i] === c) delete k[i]; }); }   // 別人知道的那張打掉了
  function done(st){
    var l = alive(st), i, best, w, sp; if(l.length > 1 && st.dk.length){ i = st.cur; do i = (i + 1) % st.n; while(!st.al[i]); turn(st, i); return true; }
    best = Math.max.apply(null, l.map(function(j){ return st.h[j][0]; })); w = l.filter(function(j){ return st.h[j][0] === best; }); sp = l.filter(function(j){ return st.dp[j].indexOf(0) >= 0; });
    w.forEach(function(j){ st.tk[j]++; }); if(sp.length === 1) st.tk[sp[0]]++; st.rv = st.h.map(function(h){ return h.length ? h[0] : -1; }); st.wn = w; st.sp = sp.length === 1 ? sp[0] : -1; st.one = l.length === 1; st.ph = "show"; st.tn++; st.ok = []; log(st, { k: "end" }); return true;
  }
  function next(st){ if(st.tk.some(function(t){ return t >= st.goal; })) st.fin = true; else round(st, st.wn[Math.floor(Math.random() * st.wn.length)]); }
  function late(P, C, st, i){
    if(st.ph === "show") return act(P, C, st, i, {}); if(st.ph === "keep") return act(P, C, st, i, { c: Math.max.apply(null, st.h[i]) }); var h = st.h[i].slice().sort(function(a, b){ return a - b; }), c = h.filter(function(q){ return legal(st, i, q); })[0], ts = targets(st, i, c), oth = ts.filter(function(j){ return j !== i; });
    act(P, C, st, i, { c: c, t: oth.length ? oth[Math.floor(Math.random() * oth.length)] : ts[0], g: 9 });
  }
  function over(st){ if(!st.fin && !st.stop) return null; return MG.Table.rank(st.tk).map(function(r, i){ return { s: r.s, j: "第 " + r.r + " 名・" + st.tk[i] + " 顆愛心 hearts" }; }); }

  // ---------- 電腦：只用自己看得到的（打出的牌、自己的手牌、偷看過的） ----------
  function unseen(st, i){ var n = counts(st.old); st.dp.forEach(function(d){ d.forEach(function(c){ n[c]--; }); }); st.up.concat(st.h[i]).forEach(function(c){ n[c]--; }); Object.keys(st.kn[i]).forEach(function(j){ n[st.kn[i][j]]--; }); return n; }
  function bot(P, C, st, i){
    if(st.ph === "show") return {}; var h = st.h[i], nz = { easy: 60, mid: 14, hard: 3 }[C.lv] || 14; if(st.ph === "keep"){ var s = h.slice().sort(function(a, b){ return b - a; }), z = s[0] === 9 && st.dk.length > 4 && s[1] >= 6 ? 1 : 0; return { c: s[z] }; }
    var u = unseen(st, i), tot = u.reduce(function(a, b){ return a + b; }, 0) || 1, best = null;
    h.forEach(function(c, p){
      if(!legal(st, i, c)) return; var o = h[1 - p], ts = targets(st, i, c);
      (ts.length ? ts : [-1]).forEach(function(t){
        var k = st.kn[i][t], v = 0, g; if(c === 9) v = -300; else if(c === 0) v = 16; else if(c === 4) v = 26 + o * 2; else if(c === 6) v = 24; else if(c === 8) v = 4; else if(t < 0) v = 6;
        else if(c === 1){ if(k != null && k !== 1){ g = k; v = 120; } else { var m = 0; for(var q = 0; q < 10; q++) if(q !== 1 && u[q] > 0 && (u[q] > m || (u[q] === m && Math.random() < .5))){ m = u[q]; g = q; } if(g == null) g = 9; v = 70 * m / tot; } }
        else if(c === 2) v = k == null ? 22 : 3;
        else if(c === 3){ if(k != null) v = k < o ? 110 : k > o ? -200 : 0; else { var lo = 0, hi = 0; u.forEach(function(a, q){ if(q < o) lo += a; else if(q > o) hi += a; }); v = 70 * (lo - hi) / tot; } }
        else if(c === 5) v = t === i ? (o === 9 ? -300 : 4 - o * 3) : k === 9 ? 130 : 14 + (k != null ? k : 0);
        else if(c === 7) v = k != null ? (k - o) * 5 : 18 - o * 5;
        v += st.tk[t] ? st.tk[t] : 0; v -= c * 1.2; v += Math.random() * nz; if(!best || v > best.v) best = { v: v, a: { c: c, t: t, g: g } };
      });
    });
    return best && best.a;
  }

  // ---------- 畫面 ----------
  function card(P, c, attr, cls){
    var k = K[c], b2 = / · /.test(P.ph[c]); return '<' + (attr ? 'button type="button" ' + attr : 'div') + ' class="lv-c v' + c + ' ' + (b2 ? "tri " : "") + (cls || "") + '"><span class="art">' + (ART[c] ? '<img src="love/' + c + '.jpg" alt="" draggable="false">' : '') + '</span><i>' + c + '</i><b>' + k[0] + '</b><s>' + (b2 ? esc(P.ph[c].replace(" · ", "　")) : esc(P.ph[c]) + '　' + k[2]) + '</s>' + (b2 ? '<s class="s2">' + k[2] + '</s>' : '') + '<p>' + k[3].replace(/\|/g, '<br>') + '<u>' + k[4] + '</u></p></' + (attr ? 'button' : 'div') + '>';
  }
  function mini(c, cls){ return '<span class="lv-m v' + c + ' ' + (cls || "") + '" title="' + K[c][0] + ' ' + K[c][2] + '"><i>' + c + '</i>' + K[c][0] + '</span>'; }
  function heart(n){ return '<span class="hh"><img src="joker/heart1.png" alt="愛心"> ' + n + '</span>'; }
  function thumb(c){ return '<span class="dm v' + c + '" title="' + K[c][0] + ' ' + K[c][2] + '">' + (ART[c] ? '<img src="love/' + c + '.jpg" alt="' + K[c][0] + '">' : '') + '<i>' + c + '</i></span>'; }   // 打出來的牌，疊在自己面前
  function sit(t, i, ts){
    var sel = ts && ts.indexOf(i) >= 0; return { on: t.cur === i && t.ph !== "show", out: !t.al[i], pick: sel, sel: sel && ts.on === i, sub: heart(t.tk[i] + "/" + t.goal) + (t.al[i] ? t.pr[i] ? '<em class="pr">保護中 <small>Safe</small></em>' : '' : '<em class="ou">出局 <small>Out</small></em>'), tail: t.dp[i].map(thumb).join("") };
  }
  function seats(t, my, ts){ return (my < 0 ? MG.Stage.seats : MG.Stage.plates)(t, my, function(i){ return sit(t, i, ts); }); }
  function who(t, i, my){ return '<b>' + (i === my ? '你' : esc(t.nm[i])) + '</b>'; }
  function line(t, e, my){
    if(e.k === "round") return '第 ' + t.rd + ' 輪開始，' + who(t, e.a, my) + ' 先 Round ' + t.rd; if(e.k !== "play") return ""; var A = who(t, e.a, my), T = e.t >= 0 ? who(t, e.t, my) : "", c = e.c, s = A + ' 打出 ' + mini(c);
    if(c === 9) return s + '，出局了！ is out'; if(c === 0 || c === 8) return s; if(c === 4) return s + '，下次輪到之前不能選 ' + A; if(c === 6) return s + (e.q ? '，抽牌挑一張' : '，沒有牌可以抽'); if(e.t < 0) return s + '，沒有人可以選 no effect';
    if(c === 1) return s + '：' + T + ' 是 ' + mini(e.g) + ' 嗎？' + (e.o != null ? '<b class="hit">猜對了！' + T + ' 出局</b> Right!' : '<b class="mis">不是</b> No');
    if(c === 2) return s + '，看了 ' + T + ' 的牌'; if(c === 3) return s + '，跟 ' + T + ' 比牌：' + (e.tie ? '一樣大 a tie' : '<b class="hit">' + who(t, e.o, my) + ' 出局</b> is out');
    if(c === 5) return s + '，' + T + ' 丟掉 ' + mini(e.d) + (e.o != null ? '<b class="hit">，出局了！</b>' : '，重抽一張'); return s + '，跟 ' + T + ' 換牌 traded hands';
  }
  function logs(t, my, n){ var l = t.lg.filter(function(e){ return e.k !== "end"; }).slice(-n); return '<div class="lv-lg">' + l.map(function(e, i){ return '<div class="' + (i === l.length - 1 ? "nw" : "") + '">' + line(t, e, my) + '</div>'; }).join("") + '</div>'; }
  function say(t, e, my){   // [發生什麼事, 結果, 顏色]
    var A = who(t, e.a, my), T = e.t >= 0 ? who(t, e.t, my) : "", c = e.c, N = K[c][0], L = e.t >= 0 && e.t === e.a ? '自己' : T; if(c === 0) return [A + ' 打出「' + N + '」', '這一輪最後才知道有沒有用 It may pay off at the end'];
    if(c === 9) return [A + ' 打出「' + N + '」', A + ' 出局了！ is out', 'bad']; if(c === 8) return [A + ' 打出「' + N + '」', '沒有效果 No effect']; if(c === 4) return [A + ' 打出「' + N + '」', '到下次輪到之前，別人不能選 ' + A + ' Safe for now']; if(c === 6) return [A + ' 打出「' + N + '」', e.q ? '多抽 ' + e.q + ' 張，留一張最好的 Draws ' + e.q + ' and keeps one' : '沒有牌可以抽了 No cards left'];
    if(e.t < 0) return [A + ' 打出「' + N + '」', '沒有人可以選，沒有效果 No one to choose'];
    if(c === 1) return [A + ' 猜 ' + T + ' 是 ' + mini(e.g), e.o != null ? '猜對了！' + T + ' 出局 Right! Out' : '猜錯了，沒事 Wrong. Nothing happens', e.o != null ? 'bad' : 'ok'];
    if(c === 2) return [A + ' 用「' + N + '」偷看 ' + T + ' 的牌', '只有 ' + A + ' 知道是什麼 It stays secret']; if(c === 3) return [A + ' 跟 ' + T + ' 比大小', e.tie ? '一樣大，沒事 A tie' : who(t, e.o, my) + ' 比較小，出局 The lower card is out', e.tie ? 'ok' : 'bad'];
    if(c === 5) return [A + ' 用「' + N + '」叫 ' + L + ' 丟掉手上的牌', '丟掉的是 ' + mini(e.d) + (e.o != null ? '，' + T + ' 出局！ Out' : '，再抽一張新的 Draws a new card'), e.o != null ? 'bad' : '']; return [A + ' 用「' + N + '」', '跟 ' + T + ' 交換手上的牌 They trade cards'];
  }
  function event(t, my){
    var l = t.lg.filter(function(e){ return e.k === "play"; }), e = l[l.length - 1], p = l[l.length - 2], r = t.lg.filter(function(e){ return e.k === "round"; }).pop(); if(!e || (r && r.n > e.n)) return '<div class="lv-ev st"><div class="tx"><b>第 ' + t.rd + ' 輪開始 Round ' + t.rd + '</b><span>' + (r ? who(t, r.a, my) + ' 先出牌 goes first' : '每人一張牌 One card each') + '</span></div></div>'; var s = say(t, e, my), me = my >= 0 && e.a !== my && (e.t === my || e.o === my);
    return '<div class="lv-ev' + (me ? " me" : "") + '"><span class="pic v' + e.c + '">' + (ART[e.c] ? '<img src="love/' + e.c + '.jpg" alt="">' : '') + '<i>' + e.c + '</i></span><div class="tx">' + (me ? '<em>跟你有關！ About you</em>' : '') + '<b>' + s[0] + '</b><span class="' + (s[2] || "") + '">' + s[1].replace(/ ([A-Z][^<>]*)$/, '<i class="e2">$1</i>') + '</span>' + (p && (!r || p.n > r.n) ? '<small>上一個：' + say(t, p, my)[0].replace(/<b>|<\/b>/g, "") + '</small>' : '') + '</div></div>';
  }
  function deckInfo(t){ return '<div class="lv-dk">' + MG.Stage.bk(t.dk, "pile lv-bk") + '<span class="ptn">牌堆 Deck</span>' + (t.up.length ? '<span class="up">拿掉的牌 Removed ' + t.up.map(function(c){ return mini(c); }).join("") + '</span>' : '') + '</div>'; }
  // 一輪結束：大家把手上的牌打開，排在中間比大小。別人按「下一輪」會重畫，動畫從剛剛的地方繼續，不重來
  var RK = "", RT = 0;
  function reveal(t, my){
    var l = t.rv ? t.rv.map(function(_, i){ return i; }).filter(function(i){ return t.rv[i] >= 0; }).sort(function(a, b){ return t.rv[b] - t.rv[a]; }) : [], k = t.rd + "|" + t.tk.join(), d; if(l.length < 2) return ""; if(k !== RK){ RK = k; RT = Date.now(); } d = Math.min(3, (Date.now() - RT) / 1000);
    return '<div class="lv-rv n' + l.length + '">' + l.map(function(i, q){ var c = t.rv[i], s = 'style="-webkit-animation-delay:' + (.15 + q * .18 - d).toFixed(2) + 's;animation-delay:' + (.15 + q * .18 - d).toFixed(2) + 's"'; return '<span class="' + (t.wn.indexOf(i) >= 0 ? "w" : "") + '"><span class="pic v' + c + '" ' + s + '>' + (ART[c] ? '<img src="love/' + c + '.jpg" alt="">' : '') + '<i>' + c + '</i><b>' + K[c][0] + '</b></span><small>' + (i === my ? '你' : esc(t.nm[i])) + '</small></span>'; }).join("") + '</div>';
  }
  // 最後一張牌讓人出局：說一下剛剛發生什麼事
  function lastOut(t, my){ var l = t.lg.filter(function(e){ return e.k === "play"; }), e = l[l.length - 1], s; if(!e || e.o == null && e.c !== 9) return ""; s = say(t, e, my); return '<p class="ls">' + s[0] + '，' + s[1].replace(/\s+(is out|Out|Right! Out|The lower card is out)$/, "") + '</p>'; }
  function endMsg(t, my){ return '<div class="lv-end"><div class="l"><div class="wn">' + t.wn.map(function(i){ return '<span class="sk' + i + '"><span class="sa">' + MG.Stage.face(t, i) + '</span><img src="joker/heart1.png" alt="＋1"></span>'; }).join("") + '</div><h3>' + t.wn.map(function(i){ return who(t, i, my); }).join("、") + ' 把情書送到了！</h3>' + (t.one ? lastOut(t, my) : '') + '<div>' + (t.one ? '其他人都出局了 The last one left' : '牌堆沒了，手上的牌最大 Highest card wins') + (t.sp >= 0 ? '<br>' + mini(0) + ' ' + who(t, t.sp, my) + ' 多拿 1 顆愛心 +1 heart' : '') + '</div></div>' + (t.one ? '' : reveal(t, my)) + '</div>'; }
  function guesses(t){ var o = []; counts(t.old).forEach(function(q, c){ if(q && c !== 1) o.push(c); }); return o; }

  function ui(x){
    var sel = -1, tg = -1, gs = -1, k0 = "", ln = -1;
    function hd(){ return x.me.h; }
    function ok(c){ return legal({ h: [hd()] }, 0, c); }
    function ts(){ var t = x.t, my = x.me.p, l; if(sel < 0) return []; l = targets({ al: t.al, pr: t.pr }, my, hd()[sel]); return l; }
    function note(){ var p = x.me.pv, t = x.t; if(!p || t.ph === "show") return ""; return '<div class="lv-pv"><span><img src="../icons/e/eye.png" alt="">' + (p.k === 2 ? who(t, p.t) + ' ' + mini(p.c) : p.k === 3 ? who(t, p.t) + ' ' + mini(p.c) + '　你 ' + mini(p.m) : '你拿到 ' + mini(p.m) + '　' + who(t, p.t) + ' ' + mini(p.c)) + '</span><small>只有你知道 Only you know</small></div>'; }
    function steps(c, need){
      var l = ['選一張牌 Card'], at = 1; if(need){ l.push('選一個人 Player'); if(tg >= 0) at = 2; if(c === 1){ l.push('猜他的牌 Guess'); if(at === 2 && gs >= 0) at = 3; } } l.push('按出牌 Play');
      return '<div class="lv-sp">' + l.map(function(s, i){ return '<span class="' + (i < at ? "ok" : i === at ? "on" : "") + '">' + (i + 1) + ' ' + s.replace(/ ([A-Z][a-z]+)$/, ' <u>$1</u>') + '</span>'; }).join("") + '</div>';
    }
    function render(){
      var hh = x.newHint && x.newHint(); if(hh && hh.c >= 0){ sel = hd().indexOf(hh.c); tg = hh.t >= 0 ? hh.t : -1; gs = hh.g >= 0 ? hh.g : -1; k0 = x.t.k; MG.toast("選好了，可以的話就按紅色的按鈕 Picked for you. Tap the red button", 2200); }
      var t = x.t, my = x.me.p, h = hd(), mine = x.my() && t.cur === my && t.ph !== "show", T, c, need, rdy; if(t.k !== k0){ k0 = t.k; sel = tg = gs = -1; if(mine && t.ph === "play" && h.length === 2 && !ok(h[0]) !== !ok(h[1])) sel = ok(h[0]) ? 0 : 1; }
      if(!mine) sel = -1; T = mine && t.ph === "play" ? ts() : []; c = sel >= 0 ? h[sel] : -1; need = T.length > 0; if(T.length === 1) tg = T[0]; T.on = tg; rdy = c >= 0 && (!need || tg >= 0) && (c !== 1 || !need || gs >= 0);
      var mid = t.ph === "show" ? '<div class="pt-t">' + endMsg(t, my) + '</div>' : mine && c === 1 && need && tg >= 0 ? '<div class="pt-t ask"><h4>' + who(t, tg, my) + ' 手上是什麼牌？ <small>Guess the card</small></h4><div class="lv-gs">' + guesses(t).map(function(g){ return '<button type="button" data-g="' + g + '" class="v' + g + (gs === g ? " on" : "") + '">' + (ART[g] ? '<img src="love/' + g + '.jpg" alt="">' : '') + '<i>' + g + '</i><b>' + K[g][0] + '</b></button>'; }).join("") + '</div></div>' :
        mine && T.length > 1 ? '<div class="pt-t ask"><h4>選一個人 <small>Choose a player</small></h4>' + MG.Stage.picks(t, T, tg, my) + '</div>' : '<div class="pt-t lv-mid">' + deckInfo(t) + event(t, my) + '</div>';
      x.el.innerHTML = '<div class="pt-w lv' + (t.ph === "show" ? ' p-show' : '') + '">' + seats(t, my, T.length ? T : null) + mid + MG.Stage.bar(t, my, Object.assign(sit(t, my, T.length ? T : null), { tail: "" }), note() + (t.ph === "show" ? '<div class="lv-tip">' + (x.my() ? '準備好了，就按紅色的按鈕 Tap the red button when you are ready' : '等其他人… Waiting for the others') + '</div>' : '<div class="lv-tip">' + (!t.al[my] ? '<b>你出局了</b>，等下一輪 You are out until the next round' : !mine ? (t.cur === my ? MG.Stage.wait : '等 ' + who(t, t.cur, my) + '… Waiting') : t.ph === "keep" ? '<b>留一張</b>，另外兩張放回牌堆下面 Keep one card' : sel < 0 ? '<b>換你了！</b>打出一張，留下一張 Play one card, keep the other' : steps(c, need)) + '</div>')).replace(/<\/div>$/, (t.dp[my].length ? '<div class="sf lv-my">' + t.dp[my].map(thumb).join("") + '</div>' : '') + '</div>') +
        '<div class="pt-a">' + (t.ph === "show" ? '<button type="button" class="mg-btn big primary" data-l="ok"' + (x.my() ? '' : ' disabled') + '>' + (x.my() ? (t.tk.some(function(v){ return v >= t.goal; }) ? '看結果 Results' : '下一輪 Next round') : '等其他人… Waiting…') + '</button>' :
          mine && sel >= 0 ? '<button type="button" class="mg-btn big primary" data-l="go"' + ((t.ph === "keep" ? sel >= 0 : rdy) ? '' : ' disabled') + '>' + (t.ph === "keep" ? '留這張 Keep' : c < 0 ? '出牌 Play' : !rdy ? (need && tg < 0 ? '先選一個人 Choose a player' : '先猜一張牌 Guess a card') : '出「' + K[c][0] + '」' + (need ? c === 1 ? '，猜「' + K[gs][0] + '」' : '，選 ' + (tg === my ? '自己' : esc(t.nm[tg])) : '') + ' <span class="fe-b">Play</span>') + '</button>' : '') + '</div>' +
        (t.ph === "show" ? '' : '<div class="pt-h lv-h n' + h.length + '">' + h.map(function(q, p){ return card(x.P, q, 'data-c="' + p + '"' + (mine && (t.ph === "keep" || ok(q)) ? '' : ' disabled'), (p === sel ? "on" : "") + (mine && t.ph === "play" && !ok(q) ? " no" : "")); }).join("") + '</div>') + '<div class="lv-ft">' + (mine ? '<button type="button" class="mg-btn sm" data-l="hint">幫我想 Hint</button>' : '') + '<button type="button" class="mg-btn sm" data-l="help">規則和所有的牌 Rules &amp; cards</button></div></div>';
      var l = t.lg.length ? t.lg[t.lg.length - 1] : null; if(l && l.n !== ln){ if(ln >= 0){
        t.lg.forEach(function(e){ if(e.n <= ln) return; if(e.k === "end"){ MG.Stage.fx(t.wn.indexOf(my) >= 0 ? "heal" : "gong"); return; } if(e.k !== "play") return; MG.Stage.fx("card"); if(e.o != null){ setTimeout(function(){ MG.Stage.fx(e.o === my ? "dead" : "slash"); }, 250); if(e.o === my){ if(t.ph !== "show") MG.Stage.banner("你出局了", "You are out", "bad"); } else { var q = x.el.querySelector('[data-seat="' + e.o + '"]'); if(q) q.classList.add("gm-hit"); } } else if(e.c === 4 || e.c === 2) MG.Stage.fx("magic"); });
      } ln = l.n; } if(mine && t.ph === "play" && x.__k !== t.k){ x.__k = t.k; MG.Stage.fx("turn"); var n = x.el.querySelectorAll(".lv-h .lv-c"); if(n[1]) n[1].classList.add("gm-deal"); }
    }
    function click(e){
      var b = e.target.closest("[data-l]"), t = x.t, v; if(b && b.dataset.l === "help") return help(x); if(b && b.dataset.l === "hint"){ x.hint(); return; } if(b && b.dataset.l === "ok"){ x.act({ k: "ok" }); render(); return; } if(!x.my() || t.ph === "show") return;
      if(b && !b.disabled){ v = { c: hd()[sel] }; if(t.ph === "play"){ v.t = tg; v.g = gs; } x.act(v); render(); return; }
      if((b = e.target.closest("[data-c]"))){ if(b.disabled) return; v = Number(b.dataset.c); sel = sel === v ? -1 : v; tg = gs = -1; }
      else if((b = e.target.closest("[data-t]"))) tg = Number(b.dataset.t); else if((b = e.target.closest("[data-g]"))) gs = Number(b.dataset.g); else return; MG.beep("pop"); render();
    }
    return { render: render, click: click };
  }
  function help(x){
    MG.dialog('<h3>情書怎麼玩 How to play</h3><ul class="rm-hp"><li>手上一張牌。輪到你就抽一張，再從兩張裡打出一張，照牌上寫的做。<br><small>You hold 1 card. On your turn draw 1, then play 1 of the 2 and do what it says.</small></li><li>其他人都出局，或牌堆沒了的時候手上數字最大，就拿 1 顆愛心。<br><small>Be the last one left, or hold the highest card when the deck runs out, to win a heart.</small></li><li>先拿到 ' + x.t.goal + ' 顆愛心的人贏。<br><small>First to ' + x.t.goal + ' hearts wins.</small></li></ul><div class="lv-all">' +
      counts(x.t.old).map(function(n, c){ return n ? '<div class="v' + c + '"><i>' + c + '</i><span><b>' + K[c][0] + ' ' + K[c][2] + '</b> ×' + n + '<br>' + K[c][3].replace(/\|/g, '') + '<br><small>' + K[c][4] + '</small></span></div>' : ''; }).join("") + '</div><div class="mg-row end">' + (x.solo ? MG.Tut.btn("love") : '') + '<button class="mg-btn" data-close>關閉 Close</button></div>', { wide: true });
  }

  MG.TG.love = {
    id: "love", title: "情書 Love Letter", need: 0, info: { e: "", img: "love/menu.jpg", t: "情書", d: "手上只有一張牌，猜別人是誰、把他請出局，把情書送給公主" }, defaults: { ver: "new", goal: 0, sec: 60, min: 20, bots: 3, lv: "mid", pace: 1.8, tables: 0, music: "relax" }, words: function(){ return false; },
    setup: function(c, seg){
      c = conf(c); return '<div class="mg-opt"><label>版本</label><div>' + seg("love.ver", c.ver, [["new", "2019 年版（2～6 人）"], ["old", "經典版（2～4 人）"]]) + '<div class="note" style="margin-top:4px;">' + (c.ver === "new" ? '21 張牌，十種角色，有間諜和大臣。' : '16 張牌，八種角色，比較簡單。') + '</div></div>' +
        '<label>幾顆愛心贏</label>' + seg("love.goal", c.goal, [[0, "標準（看人數）"], [1, "1 顆（很快）"], [2, "2 顆"], [3, "3 顆"]]) + MG.Table.optRows("love", c, seg, { sec: [30, 60, 90, 0], min: [10, 20, 30, 0], bots: c.ver === "new" ? [1, 2, 3, 4, 5] : [1, 2, 3] }) +
        '<div class="note" style="margin-top:6px;">標準：2 人 6 顆、3 人 5 顆、4 人 4 顆、5～6 人 3 顆。人多會自動分桌；不到 3 人時用電腦補。不用生詞，可以練「你是公主嗎？」「我選…」。名次分數：100、70、50、40、30、20。老師的畫面看不到手牌，要一直開著。</div></div>';
    }, min: 2, max: 6, fill: 3, size: function(C){ return { max: C.ver === "old" ? 4 : 6 }; }, conf: conf, summary: summary, prep: prep, init: init, act: act, bot: bot, late: late, over: over, ui: ui, counts: counts, targets: targets, legal: legal,
    wait: function(st, C){ return st.ph === "show" ? { k: "s" + st.tn, seats: st.al.map(function(_, i){ return i; }).filter(function(i){ return st.ok.indexOf(i) < 0; }), sec: 25, soft: true, fast: true } : { k: "t" + st.tn, seats: [st.cur], sec: C.sec }; },
    pub: function(st){ return { rd: st.rd, ph: st.ph, cur: st.cur, al: st.al, pr: st.pr, tk: st.tk, goal: st.goal, dp: st.dp, dk: st.dk.length, up: st.up, old: st.old, lg: st.lg.slice(-5), rv: st.rv, wn: st.wn || [], sp: st.sp, one: st.one }; }, priv: function(st, i){ return { h: st.h[i], pv: st.pv[i] }; },
    host: function(P, C, t){ return seats(t, -1) + (t.ph === "show" ? '<div class="pt-t">' + endMsg(t, -1) + '</div>' : '<div class="pt-t lv-mid">' + deckInfo(t) + event(t, -1) + '</div>'); }
  };
})();
