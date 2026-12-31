/* 曼米中文 · 璀璨寶石（牌桌遊戲，底層在 table.js）：2～4 人，拿寶石買卡片，卡片讓後面的卡變便宜；先到 15 分就打完這一輪
   規則照桌遊（Splendor）：每次只做一件事：拿三個不同顏色的寶石／拿兩個一樣的（那一堆至少要有 4 個）／保留一張卡並拿一個黃金／買一張卡。
   手上最多 10 個寶石，最多保留 3 張；黃金可以當任何顏色。買過的卡每張永遠抵一個同色寶石。卡片夠了，貴族會自己來（3 分，一次只來一個）。
   有人到 15 分，就打到大家次數一樣再結束；分數最高的贏，同分比誰買的卡少。
   圖：放 games/gem/{w,u,g,r,k}{1,2,3}.jpg（卡片）、t-{w,u,g,r,k,o}.png（寶石）、n0～n9.jpg（貴族）再加進 ART；背景 bg.jpg 加進 stage.js 的 BG */
(function(){
  var MG = window.MG, esc = MG.esc; MG.TG = MG.TG || {};
  var ART = {}, CL = "wugrko", ZH = ["白", "藍", "綠", "紅", "黑", "金"], EN = ["white", "blue", "green", "red", "black", "gold"];
  // 每張卡：顏色、分數、要付的 白藍綠紅黑
  var DATA = ["k011110 k012110 k022010 k000131 k000210 k020200 k000300 k104000 u010111 u010121 u010220 u001310 u010002 u000202 u000003 u100040 w001111 w001211 w002201 w031001 w000021 w002002 w003000 w100400 g011011 g011012 g001022 g013100 g021000 g002020 g000030 g100004 r011101 r021101 r020102 r010013 r002100 r020020 r030000 r140000",
    "k132200 k130302 k201420 k200530 k250000 k300006 u102230 u102303 u253000 u220014 u205000 u306000 w100322 w123030 w200142 w200053 w200050 w360000 g130230 g123002 g242001 g205300 g200500 g300600 r120023 r103023 r214200 r230005 r200005 r300060",
    "k333530 k400070 k400363 k500073 u330335 u470000 u463003 u573000 w303353 w400007 w430036 w530007 g353033 g407000 g436300 g507300 r335303 r400700 r403630 r500730"];
  var CARDS = [], NB = ["00440", "30033", "44000", "40004", "04400", "03330", "33300", "00044", "33003", "00333"].map(function(s){ return s.split("").map(Number); });
  DATA.forEach(function(d, l){ d.split(" ").forEach(function(s){ CARDS.push({ l: l, c: CL.indexOf(s.charAt(0)), p: Number(s.charAt(1)), $: s.slice(2).split("").map(Number) }); }); });
  function conf(c){ c = c || {}; return { sec: c.sec == null ? 60 : Number(c.sec), min: c.min == null ? 30 : Number(c.min), bots: Number(c.bots) || 2, lv: c.lv || "mid", tables: Number(c.tables) || 0 }; }
  function summary(c){ c = conf(c); return "璀璨寶石 Splendor" + (c.sec ? "・每次 " + c.sec + " 秒 sec" : "") + (c.min ? "・最多 " + c.min + " 分鐘 min" : ""); }
  function prep(){ return {}; }
  function fill(n, v){ var a = []; while(a.length < n) a.push(typeof v === "function" ? v() : v); return a; }
  function sum(a){ return a.reduce(function(x, y){ return x + y; }, 0); }

  // ---------- 規則 ----------
  function init(P, C, n){
    var st = { n: n, lv: C.lv, bk: fill(5, n === 2 ? 4 : n === 3 ? 5 : 7).concat(5), dk: [[], [], []], up: [], nb: [], tk: fill(n, function(){ return fill(6, 0); }), bo: fill(n, function(){ return fill(5, 0); }), pt: fill(n, 0), cn: fill(n, 0), rs: fill(n, function(){ return []; }), vi: fill(n, function(){ return []; }), first: Math.floor(Math.random() * n), tn: 0, rd: 1, ph: "turn", last: false, fin: false, lg: [], ln: 0, nw: -1 };
    CARDS.forEach(function(c, i){ st.dk[c.l].push(i); }); st.dk = st.dk.map(function(d){ return MG.shuffle(d); }); st.up = st.dk.map(function(d){ return d.splice(0, 4); }); st.nb = MG.shuffle(NB.map(function(_, i){ return i; })).slice(0, n + 1); st.cur = st.first; log(st, { k: "first", a: st.cur }); return st;
  }
  function log(st, e){ e.n = ++st.ln; st.lg.push(e); if(st.lg.length > 14) st.lg.shift(); return e; }
  function step(st, ph){ st.ph = ph; st.tn++; }
  // 還要付多少：回傳 [白,藍,綠,紅,黑,金]，買不起是 null
  function price(id, tk, bo){ var g = 0, p = CARDS[id].$.map(function(c, k){ var d = Math.max(0, c - bo[k]), t = Math.min(d, tk[k]); g += d - t; return t; }); return g > tk[5] ? null : p.concat(g); }
  function short(id, tk, bo){ return CARDS[id].$.map(function(c, k){ return Math.max(0, c - bo[k] - tk[k]); }); }
  function okTake(bk, l){
    if(!Array.isArray(l) || !l.length || l.some(function(c){ return !(c >= 0 && c < 5 && bk[c] > 0); })) return false; var have = bk.slice(0, 5).filter(Boolean).length;
    if(l.length === 2 && l[0] === l[1]) return bk[l[0]] >= 4; return l.every(function(c, i){ return l.indexOf(c) === i; }) && l.length === Math.min(3, have);   // 桌上不到三種顏色時，有幾種拿幾種
  }
  function canKeep(st, i){ return st.rs[i].length < 3; }
  function stuck(st, i){ return !st.bk.slice(0, 5).some(Boolean) && (!canKeep(st, i) || !(st.up.concat(st.dk).some(function(x){ return x.some(function(c){ return c >= 0; }); }))) && !mine(st, i).some(function(id){ return price(id, st.tk[i], st.bo[i]); }); }
  function mine(st, i){ return [].concat.apply([], st.up).filter(function(c){ return c >= 0; }).concat(st.rs[i].map(function(r){ return r.c; })); }
  function lift(st, id){ for(var l = 0; l < 3; l++){ var k = st.up[l].indexOf(id); if(k >= 0){ st.up[l][k] = st.dk[l].length ? st.dk[l].shift() : -1; st.nw = st.up[l][k]; return true; } } return false; }
  function act(P, C, st, i, v){
    if(!v || i !== st.cur || st.fin) return false; var tk = st.tk[i], id = v.id, k;
    if(st.ph === "back"){ var l = v.c; if(!Array.isArray(l) || l.length !== 6 || l.some(function(x, c){ return !(x >= 0 && x <= tk[c] && x === Math.floor(x)); }) || sum(tk) - sum(l) !== 10) return false; l.forEach(function(x, c){ tk[c] -= x; st.bk[c] += x; }); log(st, { k: "back", a: i, c: l }); return after(st, i); }
    if(st.ph === "noble"){ if(guests(st, i).indexOf(id) < 0) return false; visit(st, i, id); return done(st); }
    st.nw = -1;
    if(v.k === "take"){ if(!okTake(st.bk, v.c)) return false; v.c.forEach(function(c){ st.bk[c]--; tk[c]++; }); log(st, { k: "take", a: i, c: v.c.slice().sort() }); return after(st, i); }
    if(v.k === "buy"){
      var r = st.rs[i].map(function(x){ return x.c; }).indexOf(id), on = st.up.some(function(u){ return u.indexOf(id) >= 0; }); if(!(id >= 0) || (r < 0 && !on)) return false; var p = price(id, tk, st.bo[i]); if(!p) return false;
      p.forEach(function(x, c){ tk[c] -= x; st.bk[c] += x; }); if(r >= 0) st.rs[i].splice(r, 1); else lift(st, id); st.bo[i][CARDS[id].c]++; st.pt[i] += CARDS[id].p; st.cn[i]++; log(st, { k: "buy", a: i, id: id, r: r >= 0 ? 1 : 0 }); return after(st, i);
    }
    if(v.k === "keep"){
      if(!canKeep(st, i)) return false; if(v.lv >= 0){ if(!st.dk[v.lv] || !st.dk[v.lv].length) return false; st.rs[i].push({ c: st.dk[v.lv].shift(), h: 1 }); } else { if(!(id >= 0) || !lift(st, id)) return false; st.rs[i].push({ c: id, h: 0 }); }
      k = st.bk[5] > 0 ? 1 : 0; st.bk[5] -= k; tk[5] += k; log(st, { k: "keep", a: i, id: v.lv >= 0 ? -1 : id, lv: v.lv >= 0 ? v.lv : CARDS[id].l, g: k }); return after(st, i);
    }
    if(v.k === "pass"){ if(!stuck(st, i)) return false; log(st, { k: "pass", a: i }); return done(st); } return false;
  }
  function guests(st, i){ return st.nb.filter(function(q){ return NB[q].every(function(x, c){ return st.bo[i][c] >= x; }); }); }
  function visit(st, i, q){ st.nb.splice(st.nb.indexOf(q), 1); st.vi[i].push(q); st.pt[i] += 3; log(st, { k: "noble", a: i, q: q }); }
  function after(st, i){ if(sum(st.tk[i]) > 10){ step(st, "back"); return true; } var g = guests(st, i); if(g.length > 1){ step(st, "noble"); return true; } if(g.length) visit(st, i, g[0]); return done(st); }
  function done(st){ var i = st.cur; if(st.pt[i] >= 15 && !st.last){ st.last = true; log(st, { k: "last", a: i }); } st.cur = (i + 1) % st.n; if(st.cur === st.first){ if(st.last){ st.fin = true; return true; } st.rd++; } step(st, "turn"); return true; }
  function late(P, C, st, i){
    if(st.ph === "back"){ act(P, C, st, i, { c: giveBack(st, i, null) }); return; } if(st.ph === "noble"){ act(P, C, st, i, { id: guests(st, i)[0] }); return; }
    var l = MG.shuffle([0, 1, 2, 3, 4].filter(function(c){ return st.bk[c] > 0; })).slice(0, 3); if(l.length && act(P, C, st, i, { k: "take", c: l })) return;
    for(var q = 0; q < 3; q++) if(act(P, C, st, i, { k: "keep", lv: q })) return; var b = mine(st, i).filter(function(id){ return price(id, st.tk[i], st.bo[i]); })[0]; if(b >= 0 && act(P, C, st, i, { k: "buy", id: b })) return;
    if(!act(P, C, st, i, { k: "pass" })){ b = [].concat.apply([], st.up).filter(function(c){ return c >= 0; })[0]; act(P, C, st, i, { k: "keep", id: b }); }
  }
  function over(st){ if(!st.fin && !st.stop) return null; return MG.Table.rank(st.pt.map(function(p, i){ return p * 100 - st.cn[i]; })).map(function(r, i){ return { s: r.s, j: "第 " + r.r + " 名・" + st.pt[i] + " 分 points・" + st.cn[i] + " 張卡 cards" }; }); }

  // ---------- 電腦：只看桌上公開的東西和自己保留的卡 ----------
  function giveBack(st, i, want){ var tk = st.tk[i].slice(), out = fill(6, 0), w = want || fill(5, 0); while(sum(tk) > 10){ var b = -1, bv = -99; for(var c = 0; c < 5; c++) if(tk[c]){ var v = tk[c] - w[c] + Math.random() * .1; if(v > bv){ bv = v; b = c; } } if(b < 0) b = 5; tk[b]--; out[b]++; } return out; }
  function goals(st, i, lv){
    var tk = st.tk[i], bo = st.bo[i], vis = mine(st, i), nz = { easy: 1.2, mid: .35, hard: .1 }[lv] || .35, dem = [0, 0, 0, 0, 0], late = Math.max.apply(null, st.pt) >= 10; vis.forEach(function(id){ CARDS[id].$.forEach(function(x, c){ dem[c] += Math.max(0, x - bo[c]) ? 1 : 0; }); });
    return vis.map(function(id){
      var c = CARDS[id], d = short(id, tk, bo), D = Math.max(0, sum(d) - tk[5]), t = D ? Math.max(Math.ceil(D / 2.4), Math.max.apply(null, d) - tk[5]) : 0, v = c.p * (late ? 2 : 1.25) + (late ? .15 : .55 + dem[c.c] * .09); st.nb.forEach(function(q){ var m = 0; NB[q].forEach(function(x, k){ m += Math.max(0, x - bo[k]); }); if(NB[q][c.c] > bo[c.c]) v += lv === "easy" ? 0 : 2.2 / (m + .5); }); if(st.pt[i] + c.p >= 15) v += 8;
      return { id: id, t: Math.max(0, t), d: d, v: v / (t + 1.25) + Math.random() * nz * .5, buy: !D };
    }).sort(function(a, b){ return b.v - a.v; });
  }
  function bot(P, C, st, i){
    var g = goals(st, i, C.lv), b = g[0], w = fill(5, 0), k; if(st.ph === "noble") return { id: guests(st, i)[0] };
    g.slice(0, 4).forEach(function(x, n){ CARDS[x.id].$.forEach(function(q, c){ w[c] = Math.max(w[c], Math.max(0, q - st.bo[i][c]) * (n ? .6 : 1)); }); }); if(st.ph === "back") return { c: giveBack(st, i, w) };
    if(b && b.buy) return { k: "buy", id: b.id }; var full = sum(st.tk[i]), any = g.filter(function(x){ return x.buy; })[0]; if(any && (full >= 9 || any.v > b.v * .8)) return { k: "buy", id: any.id };
    var have = [0, 1, 2, 3, 4].filter(function(c){ return st.bk[c] > 0; }), sc = fill(5, 0); g.slice(0, 5).forEach(function(x, n){ x.d.forEach(function(q, c){ sc[c] += q ? (n ? 1 / (n + 1) : 3) + (n ? 0 : q * .3) : 0; }); }); if(b){ k = [0, 1, 2, 3, 4].filter(function(c){ return b.d[c]; }); if(k.length === 1 && b.d[k[0]] >= 2 && st.bk[k[0]] >= 4 && full <= 8) return { k: "take", c: [k[0], k[0]] }; }
    if(b && canKeep(st, i) && CARDS[b.id].p >= 2 && (full >= 9 || b.t <= 1 && C.lv === "hard") && st.bk[5] && st.up.some(function(u){ return u.indexOf(b.id) >= 0; })) return { k: "keep", id: b.id };
    if(have.length) return { k: "take", c: have.sort(function(a, c){ return sc[c] - sc[a] + (Math.random() - .5) * .2; }).slice(0, 3) }; if(any) return { k: "buy", id: any.id }; return null;
  }

  // ---------- 畫面 ----------
  function tok(c, n, attr, cls){ return '<' + (attr ? 'button type="button" ' + attr : 'span') + ' class="gt g' + c + ' ' + (ART.t ? "im " : "") + (cls || "") + '">' + (ART.t ? '<img src="gem/t-' + CL.charAt(c) + '.png" alt="" draggable="false">' : '') + '<b>' + ZH[c] + '</b>' + (n == null ? '' : '<i>' + n + '</i>') + '</' + (attr ? 'button' : 'span') + '>'; }
  function cost(a){ return a.map(function(x, c){ return x ? '<i class="g' + c + '">' + x + '</i>' : ''; }).join(""); }
  function card(id, attr, cls){
    if(id < 0) return '<div class="gc no"></div>'; var c = CARDS[id], im = CL.charAt(c.c) + (c.l + 1); return '<' + (attr ? 'button type="button" ' + attr : 'div') + ' class="gc g' + c.c + ' ' + (ART[im] ? "im " : "") + (cls || "") + '">' + (ART[im] ? '<img src="gem/' + im + '.jpg" alt="" draggable="false">' : '') + '<span class="tp"><b>' + (c.p || "") + '</b><u>' + ZH[c.c] + '</u></span><span class="co">' + cost(c.$) + '</span></' + (attr ? 'button' : 'div') + '>';
  }
  function deck(l, n, attr, cls){ return '<' + (attr ? 'button type="button" ' + attr : 'div') + ' class="gc dk l' + l + ' ' + (n ? '' : 'no ') + (cls || "") + '">' + (n ? '<b>' + ["I", "II", "III"][l] + '</b><small>' + n + '</small>' : '') + '</' + (attr ? 'button' : 'div') + '>'; }
  function noble(q, attr){ return '<' + (attr ? 'button type="button" ' + attr : 'div') + ' class="gn' + (ART["n" + q] ? ' im' : '') + (attr ? ' pick' : '') + '">' + (ART["n" + q] ? '<img src="gem/n' + q + '.jpg" alt="">' : '') + '<b>3</b><span class="co">' + cost(NB[q]) + '</span></' + (attr ? 'button' : 'div') + '>'; }
  function name(t, i, my){ return '<b>' + (i === my ? '你' : esc(t.nm[i])) + '</b>'; }
  function wealth(t, i, big){ return '<div class="gw' + (big ? " big" : "") + '">' + [0, 1, 2, 3, 4, 5].map(function(c){ var b = c < 5 ? t.bo[i][c] : 0, k = t.tk[i][c]; return '<span class="g' + c + (b || k ? "" : " z") + '">' + (big ? '<small>' + ZH[c] + '</small>' : '') + '<u' + (b ? '' : ' class="z"') + '>' + (c < 5 ? b : '') + '</u><i' + (k ? '' : ' class="z"') + '>' + k + '</i></span>'; }).join("") + '</div>'; }
  function seat(t, i, my){ return '<div data-seat="' + i + '" class="gp' + (t.cur === i && !t.res ? " on" : "") + (i === my ? " me" : "") + '"><div class="h"><b class="nm">' + (t.bt[i] ? MG.Stage.ic("bot") : t.aw[i] ? MG.Stage.ic("sleep") : "") + esc(t.nm[i]) + '</b><b class="pt">' + t.pt[i] + '</b></div>' + wealth(t, i, i === my) + (t.rl[i].length || t.vi[i] ? '<small>' + (t.rl[i].length ? '保留 ' + t.rl[i].length + ' 張' : '') + (t.vi[i] ? ' 貴族 ' + t.vi[i] : '') + '</small>' : '') + '</div>'; }
  function line(t, e, my){
    var A = name(t, e.a, my); if(e.k === "first") return A + ' 先開始 goes first'; if(e.k === "take") return A + ' 拿了 ' + e.c.map(function(c){ return '<i class="gd g' + c + '">' + ZH[c] + '</i>'; }).join("") + ' takes gems'; if(e.k === "back") return A + ' 還了 ' + sum(e.c) + ' 個寶石 returns gems'; if(e.k === "pass") return A + ' 沒有事可以做 passes';
    if(e.k === "buy"){ var c = CARDS[e.id]; return A + ' 買了' + (e.r ? '保留的' : '') + '一張 <i class="gd g' + c.c + '">' + ZH[c.c] + '</i> 卡' + (c.p ? '，' + c.p + ' 分' : '') + ' buys a card'; }
    if(e.k === "keep") return A + ' 保留了一張第 ' + ["一", "二", "三"][e.lv] + ' 級的卡' + (e.g ? '，拿到黃金' : '') + ' reserves a card'; if(e.k === "noble") return '貴族來找 ' + A + '，＋3 分 A noble visits'; return A + ' 到 15 分了！這是最後一輪 Last round!';
  }
  function logs(t, my, n){ return '<div class="gl">' + t.lg.slice(-n).map(function(e, i, a){ return '<div class="' + (i === a.length - 1 ? "nw" : "") + (e.k === "last" || e.k === "noble" ? " hi" : "") + '">' + line(t, e, my) + '</div>'; }).join("") + '</div>'; }
  function board(t, o){   // o：可以按的時候 { sel, deck, take, tk, bo }
    o = o || {}; var on = o.on; return '<div class="gb"><div class="gns">' + t.nb.map(function(q){ return noble(q, o.nobles && o.nobles.indexOf(q) >= 0 ? 'data-q="' + q + '"' : ''); }).join("") + '</div>' + [2, 1, 0].map(function(l){ return '<div class="gr">' + deck(l, t.dn[l], on && t.dn[l] ? 'data-d="' + l + '"' : '', o.deck === l ? "on" : "") + t.up[l].map(function(id){ return card(id, on && id >= 0 ? 'data-id="' + id + '"' : '', (o.sel === id && id >= 0 ? "on " : "") + (on && id >= 0 && price(id, o.tk, o.bo) ? "ok " : "") + (id === t.nw && id >= 0 ? "nw" : "")); }).join("") + '</div>'; }).join("") +
      '<div class="gk">' + t.bk.map(function(n, c){ var s = (o.take || []).filter(function(x){ return x === c; }).length; return tok(c, n - s, on && c < 5 ? 'data-g="' + c + '"' + (n ? '' : ' disabled') : '', (s ? "on s" + s : "") + (n - s ? "" : " em")); }).join("") + '</div></div>';
  }

  function ui(x){
    var sel = -1, dk = -1, take = [], out = null, k0 = "", ln = -1;
    function render(){
      var t = x.t, my = x.me.p, on = x.my() && t.cur === my, tk = t.tk[my], bo = t.bo[my], tip = '', bt = '', mid = '', rs = x.me.r; if(t.k !== k0){ k0 = t.k; sel = dk = -1; take = []; out = null; } var turn = on && t.ph === "turn"; if(!turn){ sel = dk = -1; take = []; }
      if(!on) tip = t.cur === my ? '…' : '等 ' + name(t, t.cur, my) + '… Waiting';
      else if(t.ph === "back"){ if(!out) out = [0, 0, 0, 0, 0, 0]; var more = sum(tk) - sum(out) - 10; tip = '<b>寶石最多 10 個。</b>' + (more ? '還要還 ' + more + ' 個，點你的寶石 Return ' + more + ' more' : '可以還了 Ready'); mid = '<div class="gk rt">' + tk.map(function(n, c){ return n ? tok(c, n - out[c], 'data-o="' + c + '"', out[c] ? "on s" + out[c] : "") : ''; }).join("") + '</div>'; bt = '<button type="button" class="mg-btn" data-b="clr">重選 Clear</button><button type="button" class="mg-btn big primary" data-b="back"' + (more ? ' disabled' : '') + '>還寶石 Return</button>'; }
      else if(t.ph === "noble") tip = '<b>有兩位貴族要來找你！</b>點一位 Choose a noble';
      else if(sel >= 0){
        var c = CARDS[sel], p = price(sel, tk, bo), d = short(sel, tk, bo), had = rs.indexOf(sel) >= 0; tip = p ? '<b>買得起！</b>' + (sum(p) ? '要付 ' + p.map(function(n, k){ return n ? '<i class="gd g' + k + '">' + ZH[k] + n + '</i>' : ''; }).join("") + ' You can buy it' : '不用付錢 It is free') : '還差 ' + d.map(function(n, k){ return n ? '<i class="gd g' + k + '">' + ZH[k] + n + '</i>' : ''; }).join("") + (tk[5] ? '（黃金可以抵 ' + tk[5] + ' 個）' : '') + ' You still need these';
        bt = '<button type="button" class="mg-btn big primary" data-b="buy"' + (p ? '' : ' disabled') + '>買 Buy</button>' + (had ? '' : '<button type="button" class="mg-btn big" data-b="keep"' + (rs.length < 3 ? '' : ' disabled') + '>保留' + (t.bk[5] ? '＋黃金' : '') + ' Reserve</button>');
      }
      else if(dk >= 0){ tip = '從這一疊拿最上面的一張，只有你看得到 Reserve the top card. Only you can see it'; bt = '<button type="button" class="mg-btn big primary" data-b="keep"' + (rs.length < 3 ? '' : ' disabled') + '>保留' + (t.bk[5] ? '＋黃金' : '') + ' Reserve</button>'; }
      else if(take.length){ var ok = okTake(t.bk, take); tip = take.length === 2 && take[0] === take[1] ? (ok ? '拿兩個一樣的 Two of the same' : '這一堆不到 4 個，不能拿兩個一樣的 You need 4 in the pile to take 2') : ok ? '拿 ' + take.length + ' 個不同的 Different colours' : '拿三個不同的，或兩個一樣的 Take 3 different or 2 the same'; bt = '<button type="button" class="mg-btn" data-b="clr">重選 Clear</button><button type="button" class="mg-btn big primary" data-b="take"' + (ok ? '' : ' disabled') + '>拿寶石 Take</button>'; }
      else { tip = '<b>換你了！</b>點寶石拿寶石，或是點一張卡 Take gems, or tap a card'; if(t.stk) bt = '<button type="button" class="mg-btn big primary" data-b="pass">跳過 Pass</button>'; }
      x.el.innerHTML = '<div class="gem">' + (t.last ? '<div class="glast">最後一輪！ Last round!</div>' : '') + '<div class="gps n' + (t.n - 1) + '">' + t.nm.map(function(_, k){ return (my + k) % t.n; }).slice(1).map(function(i){ return seat(t, i, my); }).join("") + '</div><div class="gm2"><div class="gL">' + board(t, { on: turn, sel: sel, deck: dk, take: take, tk: tk, bo: bo, nobles: on && t.ph === "noble" ? t.gs : null }) + '</div><div class="gR"><div class="gt-tip">' + tip + '</div>' + mid + '<div class="gbt">' + bt + '</div>' + seat(t, my, my) + (rs.length ? '<div class="grs"><small>你保留的卡 Reserved</small><div>' + rs.map(function(id){ return card(id, turn ? 'data-id="' + id + '"' : '', (sel === id ? "on " : "") + (turn && price(id, tk, bo) ? "ok" : "")); }).join("") + '</div></div>' : '') + logs(t, my, 3) + '<div class="lv-ft"><button type="button" class="mg-btn sm" data-b="help">規則 Rules</button></div></div></div></div>';
      var l = t.lg[t.lg.length - 1]; if(l && l.n !== ln){ if(ln >= 0) t.lg.forEach(function(e){ if(e.n <= ln) return; var f = { take: "tile", back: "tile", buy: e.a === my ? "heal" : "card", keep: "card", noble: "magic", last: "gong" }[e.k]; if(f) setTimeout(function(){ MG.Stage.fx(f); }, e.k === "noble" || e.k === "last" ? 400 : 0); if(e.k === "noble") MG.Stage.banner("貴族來了！＋3 分", e.a === my ? "A noble visits you" : "A noble visits " + esc(t.nm[e.a]), e.a === my ? "mine" : ""); if(e.k === "last") MG.Stage.banner("最後一輪！", "Last round!", "bad"); }); ln = l.n; } if(turn && x.__k !== t.k){ x.__k = t.k; MG.Stage.fx("turn"); }
    }
    function click(e){
      var b = e.target.closest("[data-b]"), t = x.t; if(b && b.dataset.b === "help") return help(); if(!x.my() || (b && b.disabled)) return; var a = b && b.dataset.b;
      if(b){ if(a === "clr"){ take = []; out = null; } else x.act(a === "take" ? { k: "take", c: take } : a === "buy" ? { k: "buy", id: sel } : a === "keep" ? (dk >= 0 ? { k: "keep", lv: dk } : { k: "keep", id: sel }) : a === "back" ? { c: out } : { k: "pass" }); }
      else if((b = e.target.closest("[data-q]"))) x.act({ id: Number(b.dataset.q) });
      else if((b = e.target.closest("[data-o]"))){ var o = Number(b.dataset.o), tk = t.tk[x.me.p]; if(sum(tk) - sum(out) > 10 && out[o] < tk[o]) out[o]++; else out[o] = 0; }
      else if((b = e.target.closest("[data-g]")) && !b.disabled){ var g = Number(b.dataset.g), n = take.filter(function(c){ return c === g; }).length; sel = dk = -1; if(n === 2 || (n && take.length > 1)) take = take.filter(function(c){ return c !== g; }); else if(n && t.bk[g] < 4){ take = []; MG.toast("這一堆不到 4 個，不能拿兩個一樣的 You need 4 in the pile to take 2"); } else if(take.length < 3 && !(take.length === 2 && take[0] === take[1])) take.push(g); else take = [g]; }
      else if((b = e.target.closest("[data-id]"))){ var id = Number(b.dataset.id); sel = sel === id ? -1 : id; dk = -1; take = []; } else if((b = e.target.closest("[data-d]"))){ var d = Number(b.dataset.d); dk = dk === d ? -1 : d; sel = -1; take = []; } else return; MG.beep("pop"); render();
    }
    return { render: render, click: click };
  }
  function help(){
    MG.dialog('<h3>璀璨寶石怎麼玩 How to play</h3><ul class="rm-hp"><li>輪到你的時候，只能做一件事：<br>① 拿三個不同顏色的寶石　② 拿兩個一樣的（那一堆至少要有 4 個）<br>③ 保留一張卡，拿一個黃金　④ 買一張卡<br><small>Do ONE thing: take 3 different gems, take 2 the same (if the pile has 4 or more), reserve a card and take a gold, or buy a card.</small></li><li>卡片左上角是分數，右上角是顏色，下面是要付的寶石。<br><small>Points are at the top left, the colour at the top right, the cost below.</small></li><li>買過的卡每次都可以抵一個同顏色的寶石，所以越買越便宜。黃金可以當任何顏色。<br><small>Every card you own gives a discount of one gem of its colour, forever. Gold is any colour.</small></li><li>寶石最多 10 個，最多保留 3 張卡。<br><small>Hold at most 10 gems and 3 reserved cards.</small></li><li>你的卡片夠了，上面的貴族會自己來，＋3 分。貴族只看卡片，不看寶石。<br><small>When you own the cards a noble wants, the noble visits you: +3 points. Only cards count.</small></li><li>有人到 15 分，就玩完這一輪，分數最高的人贏。同分的話，卡片少的贏。<br><small>At 15 points, finish the round. Most points wins. If tied, fewer cards wins.</small></li></ul><p class="note">方格是卡片（不會用掉），圓圈是寶石（會用掉）。 Squares are cards, circles are gems.</p><div class="mg-row end"><button class="mg-btn" data-close>關閉 Close</button></div>');
  }

  MG.TG.gem = {
    id: "gem", title: "璀璨寶石 Splendor", need: 0, info: { e: "", img: "../icons/e/sparkle.png", t: "璀璨寶石", d: "拿寶石買卡片，卡片越多買東西越便宜；先到 15 分的人贏" }, defaults: { sec: 60, min: 30, bots: 2, lv: "mid", tables: 0, music: "relax" }, words: function(){ return false; },
    setup: function(c, seg){
      c = conf(c); return '<div class="mg-opt">' + MG.Table.optRows("gem", c, seg, { sec: [30, 45, 60, 90, 0], min: [15, 20, 30, 45, 0], bots: [1, 2, 3] }) +
        '<div class="note" style="margin-top:6px;">一桌 2～4 人，人多會自動分桌；不到 3 人時用電腦補。規則照桌遊原版：90 張卡、10 位貴族，不用生詞，可以練顏色、數量和「還差兩個」。一局大約 25 輪，時間到就比分數。名次分數：100、70、50、40。老師的畫面要一直開著。</div></div>';
    }, min: 2, max: 4, fill: 3, conf: conf, summary: summary, prep: prep, init: init, act: act, bot: bot, late: late, over: over, ui: ui, price: price, okTake: okTake, CARDS: CARDS, NB: NB, guests: guests,
    wait: function(st, C){ return { k: "t" + st.tn, seats: [st.cur], sec: C.sec }; },
    pub: function(st){ return { ph: st.ph, cur: st.cur, bk: st.bk, dn: st.dk.map(function(d){ return d.length; }), up: st.up, nb: st.nb, tk: st.tk, bo: st.bo, pt: st.pt, cn: st.cn, rl: st.rs.map(function(r){ return r.map(function(x){ return CARDS[x.c].l; }); }), vi: st.vi.map(function(v){ return v.length; }), gs: st.ph === "noble" ? guests(st, st.cur) : [], stk: st.ph === "turn" && stuck(st, st.cur) ? 1 : 0, last: st.last, nw: st.nw, lg: st.lg.slice(-6) }; },
    priv: function(st, i){ return { r: st.rs[i].map(function(x){ return x.c; }) }; },
    host: function(P, C, t){ return '<div class="gem"><div class="gm2 ho"><div class="gL">' + board(t) + '</div><div class="gR"><div class="gps all">' + t.nm.map(function(_, i){ return seat(t, i, -1); }).join("") + '</div>' + logs(t, -1, 4) + '</div></div></div>'; }
  };
})();
