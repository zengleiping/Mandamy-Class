/* 曼米中文 · 卡卡頌（牌桌遊戲，底層在 table.js）：2～5 人，輪流拼一塊地圖，把自己的人放上去占地方，占的地方完成就得分
   規則照桌遊基本版：72 塊（含起始板塊），每人 7 個人；路每塊 1 分、城市每塊 2 分（盾牌多 2 分）、修道院 9 分；沒完成的最後每塊 1 分。
   「農夫」是規則書的補充規則，可以開：草地旁邊每座完成的城市 3 分。沒有做河流和修道院長兩個小擴充。
   板塊用向量拼：真正的圖是「材質」，放 games/cc/{grass,roof}.jpg、{abbey,house,shield}.png、m0～m4.png（五種顏色的人）再加進 ART；背景 bg.jpg 加進 stage.js 的 BG */
(function(){
  var MG = window.MG, esc = MG.esc; MG.TG = MG.TG || {};
  var ART = {}, MAN = 7, KZ = { c: "城市", r: "路", m: "修道院", f: "草地" }, KE = { c: "City", r: "Road", m: "Abbey", f: "Field" };
  // 每種板塊：[幾塊, 城市, 路, 修道院, 草地, 盾牌]。邊：0 上 1 右 2 下 3 左；草地用半邊：0 1 上（左、右）2 3 右 4 5 下（右、左）6 7 左（下、上）
  // 草地：[半邊, 旁邊是第幾座城市, x, y]
  var A = [0, 1, 2, 3, 4, 5, 6, 7], T = [
    [2, [], [[2]], 1, [[A, [], 20, 22]]], [4, [], [], 1, [[A, [], 18, 18]]], [1, [[0, 1, 2, 3]], [], 0, [], 1], [4, [[0]], [[1, 3]], 0, [[[2, 7], [0], 15, 34], [[3, 4, 5, 6], [], 50, 82]]], [5, [[0]], [], 0, [[[2, 3, 4, 5, 6, 7], [0], 50, 65]]],
    [2, [[1, 3]], [], 0, [[[0, 1], [0], 50, 9], [[4, 5], [0], 50, 91]], 1], [1, [[1, 3]], [], 0, [[[0, 1], [0], 50, 9], [[4, 5], [0], 50, 91]]], [3, [[1], [3]], [], 0, [[[0, 1, 4, 5], [0, 1], 50, 50]]], [2, [[0], [1]], [], 0, [[[4, 5, 6, 7], [0, 1], 32, 68]]],
    [3, [[0]], [[1, 2]], 0, [[[2, 5, 6, 7], [0], 22, 60], [[3, 4], [], 85, 85]]], [3, [[0]], [[2, 3]], 0, [[[2, 3, 4, 7], [0], 78, 60], [[5, 6], [], 15, 85]]], [3, [[0]], [[1], [2], [3]], 0, [[[2, 7], [0], 18, 36], [[3, 4], [], 83, 83], [[5, 6], [], 17, 83]]],
    [2, [[0, 1]], [], 0, [[[4, 5, 6, 7], [0], 25, 75]], 1], [3, [[0, 1]], [], 0, [[[4, 5, 6, 7], [0], 25, 75]]], [2, [[0, 1]], [[2, 3]], 0, [[[4, 7], [0], 50, 50], [[5, 6], [], 14, 86]], 1], [3, [[0, 1]], [[2, 3]], 0, [[[4, 7], [0], 50, 50], [[5, 6], [], 14, 86]]],
    [1, [[0, 1, 3]], [], 0, [[[4, 5], [0], 50, 90]], 1], [3, [[0, 1, 3]], [], 0, [[[4, 5], [0], 50, 90]]], [2, [[0, 1, 3]], [[2]], 0, [[[4], [0], 74, 92], [[5], [0], 26, 92]], 1], [1, [[0, 1, 3]], [[2]], 0, [[[4], [0], 74, 92], [[5], [0], 26, 92]]],
    [8, [], [[0, 2]], 0, [[[1, 2, 3, 4], [], 80, 50], [[0, 5, 6, 7], [], 20, 50]]], [9, [], [[2, 3]], 0, [[[5, 6], [], 15, 85], [[0, 1, 2, 3, 4, 7], [], 70, 30]]], [4, [], [[1], [2], [3]], 0, [[[0, 1, 2, 7], [], 50, 20], [[3, 4], [], 83, 83], [[5, 6], [], 17, 83]]], [1, [], [[0], [1], [2], [3]], 0, [[[1, 2], [], 83, 17], [[3, 4], [], 83, 83], [[5, 6], [], 17, 83], [[0, 7], [], 17, 17]]]];
  var CS = { "0": ["M0 0H100C80 30 20 30 0 0Z", 50, 11], "1": ["M100 0V100C70 80 70 20 100 0Z", 89, 50], "3": ["M0 0V100C30 80 30 20 0 0Z", 11, 50], "0,1": ["M0 0H100V100C88 55 45 12 0 0Z", 72, 27], "1,3": ["M0 0C25 28 75 28 100 0V100C75 72 25 72 0 100Z", 50, 50], "0,1,3": ["M0 0H100V100C75 72 25 72 0 100Z", 50, 36], "0,1,2,3": ["M0 0H100V100H0Z", 50, 50] };
  var RS = { "0,2": ["M50 0V100", 50, 50], "1,3": ["M0 50C30 60 70 60 100 50", 50, 57], "2,3": ["M50 100Q50 50 0 50", 37, 63], "1,2": ["M100 50Q50 50 50 100", 63, 63], "0": ["M50 0V50", 50, 18], "1": ["M100 50H50", 82, 50], "2": ["M50 100V50", 50, 82], "3": ["M0 50H50", 18, 50] }, OP = [5, 4, 7, 6, 1, 0, 3, 2], DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
  var TL = T.map(function(q){   // 整理成一塊有哪些地方（F）、每一邊是什麼（E）、每個半邊是哪塊草地（H）
    var F = [], E = ["f", "f", "f", "f"], EF = [-1, -1, -1, -1], H = [-1, -1, -1, -1, -1, -1, -1, -1]; q[1].forEach(function(e){ var s = CS[e.join()]; e.forEach(function(x){ E[x] = "c"; EF[x] = F.length; }); F.push({ k: "c", e: e, s: q[5] ? 1 : 0, x: s[1], y: s[2] }); });
    q[2].forEach(function(e){ var s = RS[e.join()]; e.forEach(function(x){ E[x] = "r"; EF[x] = F.length; }); F.push({ k: "r", e: e, x: s[1], y: q[1].length && e.length === 1 && q[1][0].length === 3 ? 90 : s[2] }); }); if(q[3]) F.push({ k: "m", e: [], x: 50, y: 46 });
    q[4].forEach(function(f){ f[0].forEach(function(h){ H[h] = F.length; }); F.push({ k: "f", e: [], h: f[0], c: f[1], x: f[2], y: f[3] }); }); return { n: q[0], F: F, E: E, EF: EF, H: H };
  });
  function conf(c){ c = c || {}; return { farm: Number(c.farm) || 0, sec: c.sec == null ? 60 : Number(c.sec), min: c.min == null ? 45 : Number(c.min), bots: Number(c.bots) || 2, lv: c.lv || "mid", tables: Number(c.tables) || 0 }; }
  function summary(c){ c = conf(c); return "卡卡頌 Carcassonne" + (c.farm ? "・有農夫 with farmers" : "") + (c.sec ? "・每次 " + c.sec + " 秒 sec" : "") + (c.min ? "・最多 " + c.min + " 分鐘 min" : ""); }
  function prep(){ return {}; }
  function fill(n, v){ var a = []; while(a.length < n) a.push(typeof v === "function" ? v() : v); return a; }

  // ---------- 地圖：bd 是一塊一塊的 [x, y, 種類, 轉幾次, 人在哪個地方（-1 沒有）, 誰的人] ----------
  function side(t, r, e){ return TL[t].E[(e - r + 4) % 4]; }
  function mapOf(bd){ var m = {}; bd.forEach(function(b, i){ m[b[0] + "," + b[1]] = i; }); return m; }
  function fits(bd, m, t, x, y, r){ if(m[x + "," + y] != null) return false; var any = false; for(var e = 0; e < 4; e++){ var j = m[(x + DX[e]) + "," + (y + DY[e])]; if(j == null) continue; any = true; if(side(bd[j][2], bd[j][3], (e + 2) % 4) !== side(t, r, e)) return false; } return any; }
  function spots(bd, t){ var m = mapOf(bd), seen = {}, o = []; bd.forEach(function(b){ for(var e = 0; e < 4; e++){ var x = b[0] + DX[e], y = b[1] + DY[e], k = x + "," + y, rs = []; if(m[k] != null || seen[k]) continue; seen[k] = 1; for(var r = 0; r < 4; r++) if(fits(bd, m, t, x, y, r)) rs.push(r); if(rs.length) o.push({ x: x, y: y, r: rs }); } }); return o; }
  // 把連在一起的地方合起來：回傳 of(第幾塊, 第幾個地方) → { k, n:幾塊, s:盾牌, o:缺口, ms:[誰的人], at:[人在哪一塊], c:旁邊的城市 }
  function world(bd){
    var m = mapOf(bd), P = [], I = {}, i, f; function find(a){ while(P[a] !== a) a = P[a] = P[P[a]]; return a; } function join(a, b){ a = find(a); b = find(b); if(a !== b) P[b] = a; }
    for(i = 0; i < bd.length * 8; i++) P.push(i);
    bd.forEach(function(b, i){ var q = TL[b[2]], r = b[3]; [1, 2].forEach(function(e){ var j = m[(b[0] + DX[e]) + "," + (b[1] + DY[e])]; if(j == null) return; var z = bd[j], w = TL[z[2]], e1 = (e - r + 4) % 4, e2 = (e + 2 - z[3] + 4) % 4; if(q.E[e1] !== "f") join(i * 8 + q.EF[e1], j * 8 + w.EF[e2]); [2 * e, 2 * e + 1].forEach(function(h){ var a = q.H[(h - 2 * r + 8) % 8], d = w.H[(OP[h] - 2 * z[3] + 16) % 8]; if(a >= 0 && d >= 0) join(i * 8 + a, j * 8 + d); }); }); });
    bd.forEach(function(b, i){ TL[b[2]].F.forEach(function(q, f){ var a = find(i * 8 + f), g = I[a] || (I[a] = { id: a, k: q.k, n: 0, s: 0, o: 0, ms: [], at: [], t: {}, c: {} }); if(!g.t[i]){ g.t[i] = 1; g.n++; } if(q.s) g.s++; q.e.forEach(function(e){ e = (e + b[3]) % 4; if(m[(b[0] + DX[e]) + "," + (b[1] + DY[e])] == null) g.o++; }); if(b[4] === f){ g.ms.push(b[5]); g.at.push(i); }
      if(q.k === "m"){ var c = 0; for(var x = -1; x < 2; x++) for(var y = -1; y < 2; y++) if((x || y) && m[(b[0] + x) + "," + (b[1] + y)] != null) c++; g.nb = c; g.o = 8 - c; } if(q.k === "f") q.c.forEach(function(z){ g.c[i * 8 + z] = 1; }); }); });
    Object.keys(I).forEach(function(a){ var g = I[a], c = {}; if(g.k !== "f") return; Object.keys(g.c).forEach(function(z){ c[find(Number(z))] = 1; }); g.cs = Object.keys(c).map(function(z){ return I[z]; }); });
    return { of: function(i, f){ return I[find(i * 8 + f)]; }, all: Object.keys(I).map(function(a){ return I[a]; }) };
  }
  function pts(g, end){ return g.k === "c" ? (g.n + g.s) * (g.o ? 1 : 2) : g.k === "r" ? g.n : g.k === "m" ? 1 + g.nb : end ? 3 * g.cs.filter(function(c){ return !c.o; }).length : 0; }
  function owners(g){ var c = {}, b = 0; g.ms.forEach(function(p){ c[p] = (c[p] || 0) + 1; b = Math.max(b, c[p]); }); return Object.keys(c).filter(function(p){ return c[p] === b; }).map(Number); }
  function places(bd, i, farm){ var W = world(bd); return TL[bd[i][2]].F.map(function(q, f){ return f; }).filter(function(f){ var g = W.of(i, f); return !g.ms.length && (farm || g.k !== "f"); }); }   // 這一塊可以放人的地方

  // ---------- 規則 ----------
  function init(P, C, n){
    var d = []; TL.forEach(function(q, t){ for(var i = 0; i < q.n - (t === 3 ? 1 : 0); i++) d.push(t); }); var st = { n: n, lv: C.lv, farm: C.farm, bd: [[0, 0, 3, 0, -1, -1]], dk: MG.shuffle(d), tl: -1, men: fill(n, MAN), pt: fill(n, 0), by: fill(n, function(){ return { c: 0, r: 0, m: 0, f: 0 }; }), cur: Math.floor(Math.random() * n), tn: 0, fin: false, lg: [], ln: 0 }; log(st, { k: "first", a: st.cur }); draw(st); return st;
  }
  function log(st, e){ e.n = ++st.ln; st.lg.push(e); if(st.lg.length > 14) st.lg.shift(); return e; }
  function draw(st){ st.tn++; while(st.dk.length){ st.tl = st.dk.shift(); if(spots(st.bd, st.tl).length) return; log(st, { k: "skip" }); } st.tl = -1; finish(st); }
  function give(st, g, end){ var p = pts(g, end), w = owners(g); if(p) w.forEach(function(i){ st.pt[i] += p; st.by[i][g.k] += p; }); g.at.forEach(function(i){ st.men[st.bd[i][5]]++; if(!end) st.bd[i][4] = st.bd[i][5] = -1; }); if(p) log(st, { k: "score", w: w, p: p, f: g.k, z: g.n, end: end ? 1 : 0 }); }
  function act(P, C, st, i, v){
    if(!v || st.fin || i !== st.cur || st.tl < 0) return false; var m = mapOf(st.bd), x = v.x, y = v.y, r = v.r, f = v.m; if(!(r >= 0 && r < 4) || r !== Math.floor(r) || x !== Math.floor(x) || y !== Math.floor(y) || !fits(st.bd, m, st.tl, x, y, r)) return false;
    var nb = st.bd.concat([[x, y, st.tl, r, -1, -1]]), k = nb.length - 1; if(f >= 0){ if(!st.men[i] || places(nb, k, st.farm).indexOf(f) < 0) return false; nb[k][4] = f; nb[k][5] = i; st.men[i]--; }
    st.bd = nb; log(st, { k: "put", a: i, f: f >= 0 ? TL[st.tl].F[f].k : "" }); world(nb).all.forEach(function(g){ if(g.k !== "f" && !g.o && g.ms.length) give(st, g); }); st.cur = (i + 1) % st.n; draw(st); return true;
  }
  function finish(st){ if(st.fin) return; st.fin = true; world(st.bd).all.forEach(function(g){ if(g.ms.length) give(st, g, 1); }); }
  function late(P, C, st, i){ var v = bot(P, { lv: "easy" }, st, i); if(!v || !act(P, C, st, i, v)){ var s = spots(st.bd, st.tl)[0]; act(P, C, st, i, { x: s.x, y: s.y, r: s.r[0], m: -1 }); } }
  function over(st){ if(st.stop && !st.fin) finish(st); if(!st.fin) return null; return MG.Table.rank(st.pt).map(function(r, i){ var b = st.by[i]; return { s: r.s, j: "第 " + r.r + " 名・" + st.pt[i] + " 分 points（" + ["c", "r", "m"].concat(st.farm ? ["f"] : []).map(function(k){ return KZ[k] + " " + b[k]; }).join("、") + "）" }; }); }

  // ---------- 電腦 ----------
  function value(g, i, left, n){   // 這個地方對 i 的好處
    if(!g.ms.length) return 0; var w = owners(g), v, p, L = Math.min(1, left / 18); if(g.k === "c"){ p = g.o ? ({ 1: .75, 2: .55, 3: .35, 4: .22 }[g.o] || .12) * L : 1; v = (g.n + g.s) * (1 + p); } else if(g.k === "r") v = g.n + (g.o ? .4 * L : 0); else if(g.k === "m") v = 1 + g.nb + g.o * .62 * L; else v = g.cs.reduce(function(a, c){ return a + (c.o ? .9 * L : 3); }, 0) * .9;
    var me = w.indexOf(i) >= 0; return me ? v * (w.length > 1 ? .55 : 1) : -v * (n > 2 ? .45 : .9);
  }
  function bot(P, C, st, i){
    var best = null, left = st.dk.length, nz = { easy: 5, mid: 1.2, hard: .2 }[C.lv || st.lv] || 1.2, men = st.men[i], late1 = left < st.n * 2.5;
    spots(st.bd, st.tl).forEach(function(s){ s.r.forEach(function(r){
      var bd = st.bd.concat([[s.x, s.y, st.tl, r, -1, -1]]), k = bd.length - 1, W = world(bd), base = 0, ops = [-1]; W.all.forEach(function(g){ base += value(g, i, left, st.n); if(!g.o && g.k !== "f" && g.ms.indexOf(i) >= 0) base += .8; });
      if(men) TL[st.tl].F.forEach(function(q, f){ var g = W.of(k, f); if(!g.ms.length && (st.farm || g.k !== "f")) ops.push(f); });
      ops.forEach(function(f){ var v = base + Math.random() * nz; if(f >= 0){ var g = Object.assign({}, W.of(k, f), { ms: [i] }); v += value(g, i, left, st.n); if(g.o || g.k === "f") v -= late1 ? .1 : (g.k === "f" ? 3.4 : 1.5) + (MAN - men) * .45 + (men === 1 ? 1.2 : 0); } if(!best || v > best.v) best = { v: v, x: s.x, y: s.y, r: r, m: f }; });
    }); }); return best ? { x: best.x, y: best.y, r: best.r, m: best.m } : null;
  }

  // ---------- 畫面 ----------
  function man(p, cls){ return '<span class="cm p' + p + ' ' + (cls || "") + '">' + (ART.m ? '<img src="cc/m' + p + '.png" alt="">' : '<svg viewBox="0 0 40 40"><path d="M20 3a7 7 0 0 1 6 11c7 2 12 5 12 9 0 3-5 3-8 3 2 4 5 7 5 10 0 2-2 2-4 2h-6c-3 0-3-4-5-7-2 3-2 7-5 7H9c-2 0-4 0-4-2 0-3 3-6 5-10-3 0-8 0-8-3 0-4 5-7 12-9A7 7 0 0 1 20 3z"/></svg>') + '</span>'; }
  var gid = 0;
  function svg(t){   // 還沒轉的一塊；材質圖來了以後會自動換上
    var q = T[t], id = "cc" + (++gid), jn = q[2].length > 2, s = '<svg viewBox="0 0 100 100"><defs>' + (ART.roof ? '<pattern id="' + id + 'r" width="100" height="100" patternUnits="userSpaceOnUse"><image href="cc/roof.jpg" width="100" height="100" preserveAspectRatio="xMidYMid slice"/></pattern>' : '') + (ART.grass ? '<pattern id="' + id + 'g" width="100" height="100" patternUnits="userSpaceOnUse"><image href="cc/grass.jpg" width="100" height="100" preserveAspectRatio="xMidYMid slice"/></pattern>' : '') + '</defs><rect width="100" height="100" fill="' + (ART.grass ? 'url(#' + id + 'g)' : '#8DB255') + '"/>';
    q[2].forEach(function(e){ var d = RS[e.join()][0]; s += '<path d="' + d + '" fill="none" stroke="#6E5B3E" stroke-width="13"/><path d="' + d + '" fill="none" stroke="#EFE3C4" stroke-width="9"/>'; });
    q[1].forEach(function(e){ s += '<path d="' + CS[e.join()][0] + '" fill="' + (ART.roof ? 'url(#' + id + 'r)' : '#C98B4E') + '" stroke="#5B3A1E" stroke-width="4.5" stroke-linejoin="round"/>' + (ART.roof ? '' : '<path d="' + CS[e.join()][0] + '" fill="none" stroke="#E9C58F" stroke-width="1.5"/>'); });
    if(jn) s += ART.house ? '<image href="cc/house.png" x="36" y="36" width="28" height="28"/>' : '<rect x="41" y="41" width="18" height="18" rx="4" fill="#8C5A34" stroke="#4A2E18" stroke-width="2"/>';
    if(q[3]) s += ART.abbey ? '<image href="cc/abbey.png" x="22" y="16" width="56" height="56"/>' : '<rect x="31" y="27" width="38" height="38" rx="5" fill="#C4473A" stroke="#5B221B" stroke-width="3"/><text x="50" y="54" text-anchor="middle" font-size="19" font-weight="700" fill="#fff">修</text>';
    if(q[5]){ var c = CS[q[1][0].join()], sx = q[1][0].length === 2 && q[1][0][0] === 1 ? 14 : 84, sy = q[1][0].length === 2 && q[1][0][0] === 1 ? 50 : 15; s += ART.shield ? '<image href="cc/shield.png" x="' + (sx - 10) + '" y="' + (sy - 11) + '" width="20" height="22"/>' : '<path d="M' + (sx - 8) + ' ' + (sy - 9) + 'h16v9c0 6-5 9-8 10-3-1-8-4-8-10z" fill="#2F6FC4" stroke="#fff" stroke-width="2"/>'; } return s + '</svg>';
  }
  var SV = {}; function pic(t, r){ return '<span class="ct-i" style="-webkit-transform:rotate(' + r * 90 + 'deg);transform:rotate(' + r * 90 + 'deg)">' + (SV[t] || (SV[t] = svg(t))) + '</span>'; }
  function turnXY(q, r){ var x = q.x, y = q.y, z; while(r-- > 0){ z = x; x = 100 - y; y = z; } return [x, y]; }
  function tile(b, z, x0, y0, cls, attr){ var q = b[4] >= 0 ? turnXY(TL[b[2]].F[b[4]], b[3]) : null; return '<div class="ct ' + (cls || "") + '" ' + (attr || "") + ' style="width:' + z + 'px;height:' + z + 'px;left:' + (b[0] - x0) * z + 'px;top:' + (b[1] - y0) * z + 'px">' + pic(b[2], b[3]) + (q ? '<span class="at' + (TL[b[2]].F[b[4]].k === "f" ? " lie" : "") + '" style="left:' + q[0] + '%;top:' + q[1] + '%">' + man(b[5]) + '</span>' : '') + '</div>'; }
  function box(bd, sp){ var a = [1e9, 1e9, -1e9, -1e9]; bd.concat((sp || []).map(function(s){ return [s.x, s.y]; })).forEach(function(b){ a[0] = Math.min(a[0], b[0]); a[1] = Math.min(a[1], b[1]); a[2] = Math.max(a[2], b[0]); a[3] = Math.max(a[3], b[1]); }); return a; }
  function name(t, i, my){ return '<b class="n' + i + '">' + (i === my ? '你' : esc(t.nm[i])) + '</b>'; }
  function seats(t, my){ return '<div class="cc-st">' + t.nm.map(function(x, i){ return '<div data-seat="' + i + '" class="cc-p n' + i + (t.cur === i && !t.res ? " on" : "") + (i === my ? " me" : "") + '">' + man(i) + '<span><b>' + (t.bt[i] ? MG.Stage.ic("bot") : t.aw[i] ? MG.Stage.ic("sleep") : "") + esc(x) + '</b><small>剩 ' + t.men[i] + ' 人</small></span><u>' + t.pt[i] + '</u></div>'; }).join("") + '</div>'; }
  function line(t, e, my){ if(e.k === "first") return name(t, e.a, my) + ' 先開始 goes first'; if(e.k === "skip") return '有一塊放不下，拿掉了 One tile did not fit'; if(e.k === "put") return name(t, e.a, my) + ' 放了一塊' + (e.f ? '，派一個人去' + KZ[e.f] + ' sends a follower to the ' + KE[e.f].toLowerCase() : ' places a tile'); return '<span class="hi">' + e.w.map(function(i){ return name(t, i, my); }).join("、") + ' 的' + KZ[e.f] + (e.end ? '（最後計分）' : e.f === "m" ? '完成了' : '完成了，' + e.z + ' 塊') + '，＋' + e.p + ' 分</span>'; }
  function logs(t, my, n){ return '<div class="gl">' + t.lg.slice(-n).map(function(e, i, a){ return '<div class="' + (i === a.length - 1 ? "nw" : "") + '">' + line(t, e, my) + '</div>'; }).join("") + '</div>'; }
  function whole(t, w, h, cls){ var a = box(t.bd), nx = a[2] - a[0] + 1, ny = a[3] - a[1] + 1, z = Math.max(22, Math.min(92, Math.floor(Math.min(w / nx, h / ny)))); return '<div class="cc-w ' + (cls || "") + '" style="width:' + nx * z + 'px;height:' + ny * z + 'px">' + t.bd.map(function(b, i){ return tile(b, z, a[0], a[1], i === t.bd.length - 1 && t.bd.length > 1 ? "last" : ""); }).join("") + '</div>'; }

  function ui(x){
    var pos = null, m = -2, z = 0, fit = true, k0 = "", ln = -1, org = null, sc = null, msg = 0;
    function opts(){ var t = x.t; if(!pos) return []; return places(t.bd.concat([[pos.x, pos.y, t.tl, pos.r, -1, -1]]), t.bd.length, t.farm); }
    function frame(){ x.el.innerHTML = '<div class="cc"><div id="cc-s"></div><div class="cc-m"><div class="cc-l"><div class="cc-sc"><div class="cc-in"></div></div><div class="cc-zm"><button type="button" data-z="1" aria-label="放大">＋</button><button type="button" data-z="-1" aria-label="縮小">－</button><button type="button" data-z="0">全部 All</button></div></div><div class="cc-r"></div></div></div>'; sc = x.el.querySelector(".cc-sc"); }
    function render(){
      var t = x.t, my = x.me.p, on = x.my() && t.cur === my && t.tl >= 0, i, h = x.newHint && x.newHint(); if(t.k !== k0){ k0 = t.k; pos = null; m = -2; msg = 0; } if(!on) pos = null; if(!sc || !x.el.contains(sc)) frame();
      var sp = on ? spots(t.bd, t.tl) : []; if(h && h.r >= 0){ pos = { x: h.x, y: h.y, r: h.r }; m = h.m; msg = 1; }
      var a = box(t.bd, on ? sp : null), W = sc.clientWidth || 340, H = sc.clientHeight || 340, nx = a[2] - a[0] + 1, ny = a[3] - a[1] + 1; if(fit || !z) z = Math.max(W < 500 ? 40 : 44, Math.min(W < 500 ? 78 : 104, Math.floor(Math.min((W - 8) / nx, (H - 8) / ny))));
      x.el.querySelector("#cc-s").innerHTML = seats(t, my); var iw = nx * z, ih = ny * z, inn = sc.firstChild, cx = org ? (sc.scrollLeft - org.l + W / 2) / org.z + org.x : 0, cy = org ? (sc.scrollTop - org.t + H / 2) / org.z + org.y : 0, ml = Math.max(4, (W - iw) / 2), mt = Math.max(4, (H - ih) / 2);
      inn.style.cssText = "width:" + iw + "px;height:" + ih + "px;margin:" + mt + "px " + ml + "px;";
      inn.innerHTML = t.bd.map(function(b, i){ return tile(b, z, a[0], a[1], i === t.bd.length - 1 && i ? "last" : ""); }).join("") + sp.map(function(s){ return pos && pos.x === s.x && pos.y === s.y ? '' : '<button type="button" class="cs" data-s="' + s.x + ',' + s.y + '" aria-label="放這裡" style="width:' + (z - 6) + 'px;height:' + (z - 6) + 'px;left:' + ((s.x - a[0]) * z + 3) + 'px;top:' + ((s.y - a[1]) * z + 3) + 'px"></button>'; }).join("") + (pos ? tile([pos.x, pos.y, t.tl, pos.r, m >= 0 ? m : -1, my], z, a[0], a[1], "new", 'data-rot="1"') : '');
      if(org && !fit){ sc.scrollLeft = (cx - a[0]) * z + ml - W / 2; sc.scrollTop = (cy - a[1]) * z + mt - H / 2; } else if(!org || fit){ var f = t.bd[t.bd.length - 1], fx = pos || { x: f[0], y: f[1] }; if(iw > W) sc.scrollLeft = (fx.x - a[0] + .5) * z - W / 2; if(ih > H) sc.scrollTop = (fx.y - a[1] + .5) * z - H / 2; } org = { x: a[0], y: a[1], z: z, l: ml, t: mt };
      var op = on ? opts() : [], q = t.tl >= 0 ? TL[t.tl] : null, me = '', r = x.el.querySelector(".cc-r"), tip, st = !on ? 0 : !pos ? 1 : m === -2 ? 2 : 3;
      tip = !on ? '等 ' + name(t, t.cur, my) + '… Waiting' : !pos ? '<b>換你了！</b>點地圖上的黃色格子，把這一塊放上去 Tap a yellow square to place this tile' : msg ? '建議這樣，可以的話就按「放好了」 Try this, then tap Done' : t.men[my] && op.length ? '要派人去占地方嗎？ Send a follower?' : t.men[my] ? '這裡都有人占了，不能派人 These places are taken' : '你的人都派出去了 All your followers are out';
      if(on && pos){ me = '<div class="cc-o">' + (t.men[my] ? op.map(function(f, n){ return '<button type="button" data-m="' + f + '" class="' + (m === f ? "on" : "") + '"><i>' + (n + 1) + '</i>' + KZ[q.F[f].k] + '<small>' + KE[q.F[f].k] + '</small></button>'; }).join("") : '') + '<button type="button" data-m="-1" class="' + (m < 0 ? "on" : "") + '">不派人<small>No one</small></button></div>'; }
      r.innerHTML = '<div class="lv-sp">' + (on ? ['放板塊 Tile', '派人 Follower', '放好了 Done'].map(function(s, i){ return '<span class="' + (i + 1 < st ? "ok" : i + 1 === st ? "on" : "") + '">' + (i + 1) + ' ' + s + '</span>'; }).join("") : '') + '</div><div class="cc-t">' + (q ? '<div class="cc-now">' + pic(t.tl, pos ? pos.r : 0) + (on && pos && t.men[my] ? op.map(function(f, n){ var p = turnXY(q.F[f], pos.r); return '<button type="button" class="sp' + (m === f ? " on" : "") + '" data-m="' + f + '" style="left:' + p[0] + '%;top:' + p[1] + '%">' + (m === f ? man(my) : n + 1) + '</button>'; }).join("") : '') + '</div>' : '') + '<div class="cc-tx"><p>' + tip + '</p><small>還有 ' + t.dn + ' 塊 ' + t.dn + ' tiles left</small></div></div>' + me +
        (on ? '<div class="gbt">' + (pos ? '<button type="button" class="mg-btn" data-b="rot"' + (sp.filter(function(s){ return s.x === pos.x && s.y === pos.y; })[0].r.length > 1 ? '' : ' disabled') + '>轉一下 Rotate</button><button type="button" class="mg-btn big primary" data-b="ok">放好了 Done</button>' : '') + '<button type="button" class="mg-btn sm" data-b="hint">幫我想 Hint</button></div>' : '') + logs(t, my, 3) + '<div class="lv-ft"><button type="button" class="mg-btn sm" data-b="help">規則 Rules</button></div>';
      var l = t.lg[t.lg.length - 1]; if(l && l.n !== ln){ if(ln >= 0) t.lg.forEach(function(e){ if(e.n <= ln) return; if(e.k === "put") MG.Stage.fx("tile"); if(e.k === "score" && !e.end){ setTimeout(function(){ MG.Stage.fx(e.w.indexOf(my) >= 0 ? "heal" : "magic"); }, 250); if(e.w.indexOf(my) >= 0) MG.Stage.banner(KZ[e.f] + "完成！＋" + e.p, KE[e.f] + " completed", "mine"); } }); ln = l.n; } if(on && x.__k !== t.k){ x.__k = t.k; MG.Stage.fx("turn"); }
    }
    function click(e){
      var t = x.t, b = e.target.closest("[data-z]"), s; if(b){ var d = Number(b.dataset.z); if(d){ fit = false; z = Math.max(28, Math.min(150, Math.round(z * (d > 0 ? 1.3 : .77)))); } else { fit = true; } render(); return; }
      b = e.target.closest("[data-b]"); if(b && b.dataset.b === "help") return help(t); if(!x.my() || (b && b.disabled)) return; msg = 0; if(b && b.dataset.b === "hint") return x.hint();
      if(b && b.dataset.b === "ok"){ x.act({ x: pos.x, y: pos.y, r: pos.r, m: m >= 0 ? m : -1 }); render(); return; }
      if((b && b.dataset.b === "rot") || e.target.closest("[data-rot]")){ s = spots(t.bd, t.tl).filter(function(q){ return q.x === pos.x && q.y === pos.y; })[0]; if(s.r.length < 2){ MG.toast("這裡只有這個方向可以放 Only this way fits", 2000); return; } pos.r = s.r[(s.r.indexOf(pos.r) + 1) % s.r.length]; m = -2; }
      else if((b = e.target.closest("[data-m]"))) m = Number(b.dataset.m); else if((b = e.target.closest("[data-s]"))){ var c = b.dataset.s.split(",").map(Number); s = spots(t.bd, t.tl).filter(function(q){ return q.x === c[0] && q.y === c[1]; })[0]; if(!s) return; pos = { x: s.x, y: s.y, r: s.r[0] }; m = -2; } else return; MG.beep("pop"); render();
    }
    return { render: render, click: click };
  }
  function help(t){
    MG.dialog('<h3>卡卡頌怎麼玩 How to play</h3><ul class="rm-hp"><li>輪到你就拿到一塊地圖，接在別的板塊旁邊。路要接路、城市要接城市、草地要接草地。<br><small>Place your tile next to another. Roads meet roads, cities meet cities, fields meet fields.</small></li><li>放好以後，可以派一個人去占這一塊上面的地方。那個地方連著別人的人，就不能再放。<br><small>Then you may send one follower to a place on that tile, if no one is on the connected place yet.</small></li><li>地方完成就得分，人也會回來：<br>路：兩頭都到底，每塊 1 分<br>城市：圍起來沒有缺口，每塊 2 分，盾牌再加 2 分<br>修道院：旁邊八格都放滿，9 分<br><small>When a place is finished you score and your follower comes back. Road: 1 per tile. City: 2 per tile, 2 per shield. Abbey: 9 when all 8 squares around it are filled.</small></li><li>兩個人的地方連在一起，人比較多的人得分；一樣多就都得分。<br><small>If places join, whoever has more followers scores. If tied, both score.</small></li><li>板塊放完就結束。沒完成的路和城市每塊 1 分，修道院也照旁邊有幾塊算。<br><small>The game ends when the tiles run out. Unfinished places score 1 per tile.</small></li>' + (t.farm ? '<li>草地：派農夫去就不會回來了。最後，草地旁邊每座完成的城市 3 分。<br><small>Farmers stay until the end. Each finished city next to the field is worth 3 points.</small></li>' : '') + '</ul><div class="mg-row end">' + (MG.Tut ? MG.Tut.btn("cc") : '') + '<button class="mg-btn" data-close>關閉 Close</button></div>');
  }

  MG.TG.cc = {
    id: "cc", title: "卡卡頌 Carcassonne", need: 0, info: { e: "", img: "../icons/e/globe.png", t: "卡卡頌", d: "一塊一塊拼出地圖，派人去占路、城市和修道院，完成就得分" }, defaults: { farm: 0, sec: 60, min: 45, bots: 2, lv: "mid", tables: 0, music: "relax" }, words: function(){ return false; },
    setup: function(c, seg){
      c = conf(c); return '<div class="mg-opt"><label>農夫（補充規則）</label><div>' + seg("cc.farm", c.farm, [[0, "不要（第一次玩）"], [1, "要"]]) + '<div class="note" style="margin-top:4px;">' + (c.farm ? '可以派人去草地，最後旁邊每座完成的城市 3 分。' : '只有路、城市、修道院。規則書也建議第一次先這樣玩。') + '</div></div>' + MG.Table.optRows("cc", c, seg, { sec: [45, 60, 90, 0], min: [20, 30, 45, 60, 0], bots: [1, 2, 3, 4] }) +
        '<div class="note" style="margin-top:6px;">一桌 2～5 人，人多會自動分桌；不到 3 人時用電腦補。規則照桌遊基本版：72 塊地圖，每人 7 個人。不用生詞，可以練「放在…旁邊」「接起來」「還差一塊」。整盒拼完大約 40 分鐘，時間到就照規則算最後的分數。名次分數：100、70、50、40、30。老師的畫面要一直開著。</div></div>';
    }, min: 2, max: 5, fill: 3, conf: conf, summary: summary, prep: prep, init: init, act: act, bot: bot, late: late, over: over, ui: ui, TL: TL, world: world, spots: spots, fits: fits, side: side, pts: pts, mapOf: mapOf,
    wait: function(st, C){ return { k: "t" + st.tn, seats: st.fin ? [] : [st.cur], sec: C.sec }; },
    pub: function(st){ return { cur: st.cur, bd: st.bd, tl: st.tl, dn: st.dk.length, men: st.men, pt: st.pt, farm: st.farm, lg: st.lg.slice(-6) }; }, priv: function(){ return {}; },
    host: function(P, C, t){ return seats(t, -1) + '<div class="cc-h">' + (t.tl >= 0 && !t.res ? '<div class="cc-hn"><div class="cc-now">' + pic(t.tl, 0) + '</div><small>這一塊 This tile<br>還有 ' + t.dn + ' 塊</small></div>' : '') + whole(t, 980, Math.max(380, (window.innerHeight || 800) - 330)) + '</div>' + logs(t, -1, 2); },
    endView: function(x){ return '<h3 style="margin-top:14px;">你們拼出來的地圖 Your map</h3><div style="overflow:auto;">' + whole(x.t, Math.min(900, x.el.clientWidth - 10 || 340), 620, "ct-c") + '</div>'; }
  };
})();
