/* 曼米中文 · 矮人礦坑（牌桌遊戲，底層在 table.js）：3～10 人，好矮人一起挖路找黃金，壞矮人偷偷搞破壞
   規則照桌遊（Saboteur 基本版）：40 張路、27 張行動、28 張金塊；身分照人數發，會多一張不公開。每次做一件事：放路、用行動牌、或蓋掉一張，然後抽一張。
   路要從梯子一路連過來，旁邊都要接得上；工具壞了就不能放路。挖到黃金好矮人贏；牌都用完還沒挖到，壞矮人贏。玩三輪，金塊最多的人贏。
   圖：放 games/mine/{rock,tunnel}.jpg、{b0,b1,b2,f0,f1,f2,fall,map,gold,stone,start,good,bad,back}.png 再加進 ART；背景 bg.jpg 加進 stage.js 的 BG */
(function(){
  var MG = window.MG, esc = MG.esc; MG.TG = MG.TG || {};
  var ART = {}, TO = ["十字鎬", "燈", "推車"], TE = ["pickaxe", "lamp", "cart"], DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0], GX = 8, GY = [-2, 0, 2], GN = ["上面", "中間", "下面"], GNE = ["top", "middle", "bottom"];
  // 路：[上 右 下 左, 中間是不是死路, 幾張]
  var PT = [["1111", 0, 5], ["0111", 0, 5], ["1110", 0, 5], ["1010", 0, 4], ["0101", 0, 3], ["0110", 0, 5], ["0011", 0, 4], ["1111", 1, 1], ["0111", 1, 1], ["1110", 1, 1], ["1010", 1, 1], ["0101", 1, 1], ["0110", 1, 1], ["0011", 1, 1], ["0010", 1, 1], ["0100", 1, 1]];
  // 行動牌：20～22 弄壞、30～32 修一種、33～35 修兩種之一、40 落石、41 地圖
  var AC = { 20: 3, 21: 3, 22: 3, 30: 2, 31: 2, 32: 2, 33: 1, 34: 1, 35: 1, 40: 3, 41: 6 }, FX = { 30: [0], 31: [1], 32: [2], 33: [0, 1], 34: [0, 2], 35: [1, 2] };
  var ROLE = { 3: [1, 3], 4: [1, 4], 5: [2, 4], 6: [2, 5], 7: [3, 5], 8: [3, 6], 9: [3, 7], 10: [4, 7] };   // [壞, 好]
  function conf(c){ c = c || {}; return { rounds: Number(c.rounds) || 3, sec: c.sec == null ? 60 : Number(c.sec), min: c.min == null ? 45 : Number(c.min), bots: Number(c.bots) || 4, lv: c.lv || "mid", pace: Number(c.pace) || 1, tables: Number(c.tables) || 0 }; }
  function summary(c){ c = conf(c); return "矮人礦坑 Saboteur・玩 " + c.rounds + " 輪 rounds" + (c.sec ? "・每次 " + c.sec + " 秒 sec" : "") + (c.min ? "・最多 " + c.min + " 分鐘 min" : ""); }
  function prep(){ return {}; }
  function fill(n, v){ var a = []; while(a.length < n) a.push(typeof v === "function" ? v() : v); return a; }
  function isP(c){ return c < 20; } function edge(t, r, e){ return PT[t][0].charAt((e + 2 * r) % 4) === "1"; }

  // ---------- 礦坑：bd＝[x, y, 種類, 轉 180 度]，第一張是起點；gl＝三張終點 { t, r, o:翻開了沒 } ----------
  function mapOf(bd, gl){ var m = {}; bd.forEach(function(b){ m[b[0] + "," + b[1]] = b; }); (gl || []).forEach(function(g, i){ m[GX + "," + GY[i]] = g.o ? [GX, GY[i], g.t, g.r] : "?"; }); return m; }
  function reach(m){ var R = {}, q = [[0, 0]]; R["0,0"] = 1; while(q.length){ var c = q.shift(), b = m[c[0] + "," + c[1]]; if(PT[b[2]][1]) continue; for(var e = 0; e < 4; e++) if(edge(b[2], b[3], e)){ var x = c[0] + DX[e], y = c[1] + DY[e], k = x + "," + y, z = m[k]; if(!z || z === "?" || R[k] || !edge(z[2], z[3], (e + 2) % 4)) continue; R[k] = 1; q.push([x, y]); } } return R; }
  function fits(m, R, t, r, x, y){
    if(m[x + "," + y]) return false; var ok = false; for(var e = 0; e < 4; e++){ var k = (x + DX[e]) + "," + (y + DY[e]), z = m[k], a = edge(t, r, e); if(!z || z === "?") continue; if(edge(z[2], z[3], (e + 2) % 4) !== a) return false; if(a && R[k] && !PT[z[2]][1]) ok = true; } return ok;
  }
  function holes(m, R){ var o = {}, l = []; Object.keys(R).forEach(function(k){ var b = m[k]; if(PT[b[2]][1]) return; for(var e = 0; e < 4; e++) if(edge(b[2], b[3], e)){ var x = b[0] + DX[e], y = b[1] + DY[e], z = x + "," + y; if(!m[z] && !o[z]){ o[z] = 1; l.push([x, y]); } } }); return l; }
  function spots(bd, gl, t){ var m = mapOf(bd, gl), R = reach(m); return holes(m, R).map(function(h){ return { x: h[0], y: h[1], r: [0, 1].filter(function(r){ return fits(m, R, t, r, h[0], h[1]); }) }; }).filter(function(s){ return s.r.length; }); }

  // ---------- 規則 ----------
  function init(P, C, n){ var st = { n: n, lv: C.lv, rounds: C.rounds, rd: 0, au: fill(n, 0), gd: null, tn: 0, lg: [], ln: 0, fin: false }, g = []; [[1, 16], [2, 8], [3, 4]].forEach(function(q){ for(var i = 0; i < q[1]; i++) g.push(q[0]); }); st.gd = MG.shuffle(g); round(st, Math.floor(Math.random() * n)); return st; }
  function log(st, e){ e.n = ++st.ln; st.lg.push(e); if(st.lg.length > 14) st.lg.shift(); return e; }
  function round(st, first){
    var d = [], r = [], q = ROLE[st.n], i, h = st.n < 6 ? 6 : st.n < 8 ? 5 : 4; st.rd++; PT.forEach(function(p, t){ for(i = 0; i < p[2]; i++) d.push(t); }); Object.keys(AC).forEach(function(k){ for(i = 0; i < AC[k]; i++) d.push(Number(k)); }); d = MG.shuffle(d);
    for(i = 0; i < q[0]; i++) r.push(1); for(i = 0; i < q[1]; i++) r.push(0); r = MG.shuffle(r); st.ro = r.slice(0, st.n); st.h = fill(st.n, function(){ return d.splice(0, h); }); st.dk = d; st.br = fill(st.n, function(){ return [0, 0, 0]; }); st.bd = [[0, 0, 0, 0]];
    st.gl = MG.shuffle([0, 5, 6]).map(function(t){ return { t: t, r: 0, o: 0 }; }); st.kn = fill(st.n, function(){ return {}; }); st.sus = fill(st.n, 0); st.ph = "play"; st.cur = first; st.tn++; st.ok = []; st.won = -1; log(st, { k: "round", a: first });
  }
  function act(P, C, st, i, v){
    if(!v || st.fin) return false; if(st.ph === "show"){ if(st.ok.indexOf(i) >= 0) return false; st.ok.push(i); if(st.ok.length >= st.n) next(st); return true; } if(i !== st.cur) return false;
    var h = st.h[i], p = v.p, c = h[p], t = v.t, e, m, R; if(c == null) return false;
    if(v.k === "pass"){ e = { k: "pass", a: i }; }
    else if(isP(c)){ if(st.br[i].some(Boolean) || !(v.r === 0 || v.r === 1)) return false; m = mapOf(st.bd, st.gl); R = reach(m); if(v.x !== Math.floor(v.x) || v.y !== Math.floor(v.y) || !fits(m, R, c, v.r, v.x, v.y)) return false; var d0 = far(st, m, R); st.bd.push([v.x, v.y, c, v.r]); e = { k: "path", a: i, x: v.x, y: v.y, c: c }; }
    else if(c < 30){ if(!(t >= 0 && t < st.n) || t === i || st.br[t][c - 20]) return false; st.br[t][c - 20] = 1; e = { k: "break", a: i, t: t, w: c - 20 }; suspect(st, i, t, 1); }
    else if(c < 40){ if(!(t >= 0 && t < st.n) || FX[c].indexOf(v.w) < 0 || !st.br[t][v.w]) return false; st.br[t][v.w] = 0; e = { k: "fix", a: i, t: t, w: v.w }; if(t !== i) suspect(st, i, t, -.7); }
    else if(c === 40){ var z = -1; st.bd.forEach(function(b, q){ if(q && b[0] === v.x && b[1] === v.y) z = q; }); if(z < 0) return false; var bad = PT[st.bd[z][2]][1]; st.bd.splice(z, 1); e = { k: "rock", a: i, x: v.x, y: v.y }; st.sus[i] += bad ? -.6 : 1.1; }
    else { if(!(t >= 0 && t < 3) || st.gl[t].o) return false; st.kn[i][t] = st.gl[t].t; e = { k: "map", a: i, t: t }; }
    h.splice(p, 1); if(st.dk.length) h.push(st.dk.shift()); e = log(st, e);
    if(e.k === "path"){ m = mapOf(st.bd, st.gl); R = reach(m); var d1 = far(st, m, R); st.sus[i] += PT[c][1] ? 1.3 : d1 < d0 ? -.5 : d1 > d0 ? .5 : .15; for(var g = 0; g < 3; g++){ if(st.gl[g].o) continue; for(var s = 0; s < 4; s++){ var k = (GX + DX[s]) + "," + (GY[g] + DY[s]), b = m[k]; if(!b || b === "?" || !R[k] || PT[b[2]][1] || !edge(b[2], b[3], (s + 2) % 4)) continue; st.gl[g].o = 1; if(!edge(st.gl[g].t, 0, s)) st.gl[g].r = 1; log(st, { k: "goal", a: i, t: g, g: st.gl[g].t === 0 ? 1 : 0 }); m = mapOf(st.bd, st.gl); R = reach(m); if(st.gl[g].t === 0){ end(st, 0, i); return true; } break; } } }
    return step(st, i);
  }
  function step(st, i){ for(var q = 1; q <= st.n; q++){ var j = (i + q) % st.n; if(st.h[j].length){ st.cur = j; st.tn++; return true; } } end(st, 1, i); return true; }
  function end(st, bad, i){   // bad：壞矮人贏
    st.won = bad; st.got = fill(st.n, 0); st.last = i; if(bad){ var l = st.ro.filter(Boolean).length, v = l === 1 ? 4 : l < 4 ? 3 : 2; st.ro.forEach(function(r, j){ if(r) st.got[j] = v; }); }
    else { var c = st.gd.splice(0, Math.min(9, st.n)).sort(function(a, b){ return b - a; }), j = i, k = 0; if(st.gd.length < 10) st.gd = st.gd.concat(c); while(c.length && k++ < 60){ if(!st.ro[j]) st.got[j] += c.shift(); j = (j - 1 + st.n) % st.n; } }
    st.au = st.au.map(function(a, j){ return a + st.got[j]; }); st.gl.forEach(function(g){ g.o = 1; }); st.ph = "show"; st.tn++; st.ok = []; log(st, { k: "end", b: bad });
  }
  function next(st){ if(st.rd >= st.rounds){ st.fin = true; return; } round(st, (st.last + 1) % st.n); }
  function suspect(st, i, t, w){ var s = st.sus[t]; st.sus[i] += s > .8 ? -w * .7 : s < -.3 ? w : w * .35; }
  // 離終點還差幾張：從每個缺口往外找，只能走空的格子；路已經通到還沒翻的終點就是 0
  function far(st, m, R, g){
    g = g || [0, 1, 2].filter(function(q){ return !st.gl[q].o; }); var D = {}, q = [], b = 99, T = {}; g.forEach(function(z){ T[GX + "," + GY[z]] = 1; });
    Object.keys(R).forEach(function(k){ var c = m[k]; if(PT[c[2]][1]) return; for(var e = 0; e < 4; e++) if(edge(c[2], c[3], e) && T[(c[0] + DX[e]) + "," + (c[1] + DY[e])]) b = 0; }); if(!b) return 0;
    holes(m, R).forEach(function(h){ D[h] = 1; q.push(h); }); while(q.length){ var c = q.shift(), d = D[c]; if(d > 24) break; for(var e = 0; e < 4; e++){ var x = c[0] + DX[e], y = c[1] + DY[e], k = x + "," + y; if(T[k]) return d; if(m[k] || D[k] || x < -2 || x > GX + 2 || y < -5 || y > 5) continue; D[k] = d + 1; q.push([x, y]); } } return b;
  }
  function late(P, C, st, i){ if(st.ph === "show"){ act(P, C, st, i, {}); return; } var h = st.h[i], p = 0; h.forEach(function(c, q){ if(isP(c) && PT[c][1]) p = q; }); act(P, C, st, i, { k: "pass", p: p }); }
  function over(st){ if(!st.fin && !st.stop) return null; return MG.Table.rank(st.au).map(function(r, i){ return { s: r.s, j: "第 " + r.r + " 名・" + st.au[i] + " 個金塊 gold" }; }); }

  // ---------- 電腦：只看公開的牌、自己的手牌、自己看過的地圖 ----------
  function bot(P, C, st, i){
    if(st.ph === "show") return {}; var h = st.h[i], bad = st.ro[i], kn = st.kn[i], m = mapOf(st.bd, st.gl), R = reach(m), best = null, nz = { easy: 2.2, mid: .7, hard: .15 }[C.lv || st.lv] || .7, hid = [0, 1, 2].filter(function(g){ return !st.gl[g].o; }), gold = hid.filter(function(g){ return kn[g] === 0; }), aim = gold.length ? gold : hid.filter(function(g){ return kn[g] == null; }), d0; if(!aim.length) aim = hid; d0 = far(st, m, R, aim);
    function add(v, s){ s += Math.random() * nz; if(!best || s > best.s) best = { v: v, s: s }; } var broke = st.br[i].some(Boolean), turn = st.bd.length;
    h.forEach(function(c, p){
      add({ k: "pass", p: p }, isP(c) ? PT[c][1] ? bad ? -1 : 1 : bad ? .6 : -.4 : c === 41 ? gold.length || hid.length < 2 ? 1.1 : -1 : c === 40 ? .2 : -.6);
      if(isP(c)){ if(broke) return; spots(st.bd, st.gl, c).forEach(function(s){ s.r.forEach(function(r){ var bd = st.bd.concat([[s.x, s.y, c, r]]), m2 = mapOf(bd, st.gl), d1 = far(st, m2, reach(m2), aim), g = d0 - d1; if(!bad) add({ k: "path", p: p, x: s.x, y: s.y, r: r }, PT[c][1] ? -3 : g > 0 ? 3.4 + (d1 < 2 ? 2 : 0) + PT[c][0].replace(/0/g, "").length * .2 : g === 0 ? 1.3 : -1.5); else add({ k: "path", p: p, x: s.x, y: s.y, r: r }, d1 < 1 && gold.length ? -5 : PT[c][1] ? (turn > 6 ? 2.4 : 1) + (g < 0 ? 1 : 0) : g < 0 ? 1.9 : g === 0 ? 1.9 : turn < 5 ? 1.6 : -1); }); }); }
      else if(c < 30) st.br.forEach(function(b, j){ if(j === i || b[c - 20]) return; var s = st.sus[j]; add({ k: "break", p: p, t: j }, bad ? (s < .3 ? st.sus[i] > .8 ? 2.4 : 1.7 : 0) + (b.some(Boolean) ? -1 : .4) + (d0 < 4 ? 1 : 0) : s > 1.4 ? 2.6 + Math.min(1.2, s * .25) - (b.some(Boolean) ? 1 : 0) : -2); });
      else if(c < 40) FX[c].forEach(function(w){ st.br.forEach(function(b, j){ if(!b[w]) return; add({ k: "fix", p: p, t: j, w: w }, j === i ? 5 : bad ? -1 : st.sus[j] < .5 ? 3.1 : -2); }); });
      else if(c === 40) st.bd.forEach(function(b, q){ if(!q) return; var bd = st.bd.filter(function(_, z){ return z !== q; }), m2 = mapOf(bd, st.gl), g = far(st, m2, reach(m2), aim) - d0; add({ k: "rock", p: p, x: b[0], y: b[1] }, bad ? (g > 0 ? .6 + Math.min(2.5, g * .6) : -1) : PT[b[2]][1] ? g < 0 ? 3.2 : 1.9 : -3); });
      else hid.forEach(function(g){ if(kn[g] == null && !gold.length && hid.filter(function(q){ return kn[q] == null; }).length > 1) add({ k: "map", p: p, t: g }, bad ? 2.2 : 3.6); });
    }); return best && best.v;
  }

  // ---------- 畫面 ----------
  var DV = {};
  function pathSvg(t, k){   // k："s" 起點、"g" 黃金、"x" 石頭
    var id = t + (k || ""); if(DV[id]) return DV[id]; var E = PT[t][0], dead = PT[t][1], P = ["M20 0V30", "M40 30H20", "M20 60V30", "M0 30H20"], D = ["M20 0V17", "M40 30H29", "M20 60V43", "M0 30H11"], d = [0, 1, 2, 3].filter(function(e){ return E.charAt(e) === "1"; }).map(function(e){ return dead ? D[e] : P[e]; }).join("");
    var s = '<svg viewBox="0 0 40 60" preserveAspectRatio="none"><defs><pattern id="mr' + id + '" width="40" height="60" patternUnits="userSpaceOnUse">' + (ART.rock ? '<image href="mine/rock.jpg" width="40" height="60" preserveAspectRatio="xMidYMid slice"/>' : '<rect width="40" height="60" fill="#5F5246"/><path d="M3 6l9-3 5 6-6 5zM27 4l9 3-3 8-7-3zM2 45l8-4 5 7-7 6zM27 46l8-4 3 9-8 5z" fill="#75675A"/>') + '</pattern><pattern id="mt' + id + '" width="40" height="60" patternUnits="userSpaceOnUse">' + (ART.tunnel ? '<image href="mine/tunnel.jpg" width="40" height="60" preserveAspectRatio="xMidYMid slice"/>' : '<rect width="40" height="60" fill="#E2C48C"/>') + '</pattern></defs><rect width="40" height="60" fill="url(#mr' + id + ')"/>';
    s += '<path d="' + d + '" fill="none" stroke="#33261A" stroke-width="17" stroke-linejoin="round" stroke-linecap="' + (dead ? "round" : "butt") + '"/><path d="' + d + '" fill="none" stroke="url(#mt' + id + ')" stroke-width="12.5" stroke-linejoin="round" stroke-linecap="' + (dead ? "round" : "butt") + '"/>'; if(!dead) s += '<circle cx="20" cy="30" r="7.6" fill="url(#mt' + id + ')"/>';
    if(k === "s") s += ART.start ? '<image href="mine/start.png" x="7" y="14" width="26" height="32"/>' : '<path d="M14 14V46M26 14V46M14 20H26M14 28H26M14 36H26" stroke="#7A4A20" stroke-width="3.4" fill="none"/>'; if(k === "g") s += ART.gold ? '<image href="mine/gold.png" x="5" y="15" width="30" height="30"/>' : '<path d="M11 36l4-11 9-4 7 8-2 9-10 3z" fill="#F7C531" stroke="#7A5205" stroke-width="2"/>'; if(k === "x") s += ART.stone ? '<image href="mine/stone.png" x="8" y="18" width="24" height="24"/>' : '<path d="M12 36l3-9 8-3 6 7-2 7-9 2z" fill="#9A9AA2" stroke="#3B3B42" stroke-width="2"/>'; return DV[id] = s + '</svg>';
  }
  function pic(n, zh){ return ART[n] ? '<img src="mine/' + n + '.png" alt="" draggable="false">' : '<b>' + zh + '</b>'; }
  function face(c){   // 手牌的內容
    if(isP(c)) return '<span class="mp">' + pathSvg(c) + '</span>'; if(c < 30) return '<span class="ma bk">' + pic("b" + (c - 20), TO[c - 20]) + '<em>弄壞</em><small>Break</small></span>'; if(c < 40) return '<span class="ma fx' + (FX[c].length > 1 ? " two" : "") + '">' + FX[c].map(function(w){ return pic("f" + w, TO[w]); }).join("") + '<em>修理</em><small>Repair</small></span>'; return c === 40 ? '<span class="ma rk">' + pic("fall", "落石") + '<em>拿掉一張路</em><small>Rockfall</small></span>' : '<span class="ma mp2">' + pic("map", "地圖") + '<em>偷看終點</em><small>Map</small></span>';
  }
  function tell(c){ if(isP(c)) return PT[c][1] ? ["死路：中間斷掉，過不去", "A dead end. No one can pass"] : ["路：接在通到梯子的路旁邊", "A path. Join it to the tunnel"]; if(c < 30) return ["弄壞一個人的" + TO[c - 20] + "，他就不能放路", "Break a player's " + TE[c - 20] + ". They cannot build"]; if(c < 40) return ["修好" + FX[c].map(function(w){ return TO[w]; }).join("或") + "，自己或別人的都可以", "Repair a " + FX[c].map(function(w){ return TE[w]; }).join(" or a ") + ", yours or another player's"]; return c === 40 ? ["拿掉礦坑裡的一張路（梯子和終點不行）", "Remove one path card from the mine"] : ["偷看一張終點牌，只有你知道", "Look at one goal card in secret"]; }
  function name(t, i, my){ return '<b>' + (i === my ? '你' : esc(t.nm[i])) + '</b>'; }
  function brk(b){ return b.map(function(x, w){ return x ? '<em>' + (ART["b" + w] ? '<img src="mine/b' + w + '.png" alt="">' : '') + TO[w] + '壞了</em>' : ''; }).join(""); }
  function seats(t, my, ts, tg){ return '<div class="mi-st n' + t.n + '">' + t.nm.map(function(x, i){ var p = ts && ts.indexOf(i) >= 0, sh = t.ph === "show"; return '<' + (p ? 'button type="button" data-t="' + i + '"' : 'div') + ' data-seat="' + i + '" class="mi-p' + (t.cur === i && !sh ? " on" : "") + (i === my ? " me" : "") + (p ? " pick" : "") + (p && tg === i ? " sel" : "") + (sh ? t.ro[i] ? " bad" : " good" : "") + '"><b>' + (t.bt[i] ? MG.Stage.ic("bot") : t.aw[i] ? MG.Stage.ic("sleep") : "") + esc(x) + '</b><small>' + (sh ? (t.ro[i] ? '壞矮人 Saboteur' : '好矮人 Miner') : '牌 ' + t.hn[i]) + '・金塊 ' + t.au[i] + (sh && t.got[i] ? '（＋' + t.got[i] + '）' : '') + '</small>' + (sh ? '' : brk(t.br[i])) + '</' + (p ? 'button' : 'div') + '>'; }).join("") + '</div>'; }
  function line(t, e, my){ var A = name(t, e.a, my), T = e.t >= 0 ? name(t, e.t, my) : ""; switch(e.k){ case "round": return '第 ' + t.rd + ' 輪開始，' + A + ' 先 Round ' + t.rd; case "pass": return A + ' 蓋掉一張牌 discards'; case "path": return A + ' 放了一張' + (PT[e.c][1] ? '<span class="mis">死路</span> a dead end' : '路 a path'); case "break": return A + ' 弄壞 ' + T + ' 的' + TO[e.w] + ' breaks a ' + TE[e.w]; case "fix": return A + ' 修好 ' + (e.a === e.t ? '自己' : T) + ' 的' + TO[e.w] + ' repairs a ' + TE[e.w]; case "rock": return A + ' 用落石拿掉一張路 Rockfall!'; case "map": return A + ' 偷看了' + GN[e.t] + '的終點 looks at a goal'; case "goal": return A + ' 挖到' + GN[e.t] + '的終點：' + (e.g ? '<span class="hi">黃金！ Gold!</span>' : '石頭 only stone'); } return e.b ? '<span class="hi">牌用完了，壞矮人贏！ Saboteurs win</span>' : '<span class="hi">好矮人贏！ Miners win</span>'; }
  function logs(t, my, n){ return '<div class="gl">' + t.lg.slice(-n).map(function(e, i, a){ return '<div class="' + (i === a.length - 1 ? "nw" : "") + '">' + line(t, e, my) + '</div>'; }).join("") + '</div>'; }
  function board(t, z, o){   // o：{ sp:可以放的, pos:預覽, c:哪張, rock:可以拿掉, map:可以看, kn:看過的 }
    o = o || {}; var a = [0, -2, GX, 2], H = z * 1.5, s = ''; t.bd.concat((o.sp || []).map(function(q){ return [q.x, q.y]; })).forEach(function(b){ a[0] = Math.min(a[0], b[0]); a[1] = Math.min(a[1], b[1]); a[2] = Math.max(a[2], b[0]); a[3] = Math.max(a[3], b[1]); });
    function at(x, y){ return 'width:' + z + 'px;height:' + H + 'px;left:' + (x - a[0]) * z + 'px;top:' + (y - a[1]) * H + 'px;'; }
    t.bd.forEach(function(b, i){ var p = o.rock && i; s += '<' + (p ? 'button type="button" data-rk="' + b[0] + ',' + b[1] + '"' : 'div') + ' class="mc' + (p ? " tk" : "") + (o.rk === b[0] + "," + b[1] ? " sel" : "") + (i && i === t.bd.length - 1 && t.np ? " last" : "") + '" style="' + at(b[0], b[1]) + '"><span class="' + (b[3] ? "r2" : "") + '">' + pathSvg(b[2], i ? "" : "s") + '</span></' + (p ? 'button' : 'div') + '>'; });
    t.gl.forEach(function(g, i){ var p = o.map && !g.o, k = o.kn && o.kn[i]; s += '<' + (p ? 'button type="button" data-g="' + i + '"' : 'div') + ' class="mc gl0' + (p ? " tk" : "") + (o.g === i ? " sel" : "") + (g.o ? "" : " hid") + '" style="' + at(GX, GY[i]) + '">' + (g.o ? '<span class="' + (g.r ? "r2" : "") + '">' + pathSvg(g.t, g.t ? "x" : "g") + '</span>' : '<b class="q">' + (k == null ? '?' : k === 0 ? '金' : '石') + '</b>' + (k == null ? '' : '<small>你看過</small>')) + '</' + (p ? 'button' : 'div') + '>'; });
    (o.sp || []).forEach(function(q){ if(o.pos && o.pos.x === q.x && o.pos.y === q.y) return; s += '<button type="button" class="cs" data-s="' + q.x + ',' + q.y + '" aria-label="放這裡" style="' + at(q.x, q.y) + '"></button>'; }); if(o.pos) s += '<button type="button" class="mc new" data-rot="1" style="' + at(o.pos.x, o.pos.y) + '"><span class="' + (o.pos.r ? "r2" : "") + '">' + pathSvg(o.c) + '</span></button>';
    return { w: (a[2] - a[0] + 1) * z, h: (a[3] - a[1] + 1) * H, n: a[2] - a[0] + 1, m: a[3] - a[1] + 1, s: s };
  }
  function boardFit(t, w, h, o, lo){ var b = board(t, 10, o), z = Math.max(lo || 24, Math.min(76, Math.floor(Math.min(w / b.n, h / b.m / 1.5)))); b = board(t, z, o); return '<div class="mi-w" style="width:' + b.w + 'px;height:' + b.h + 'px">' + b.s + '</div>'; }
  function role(r){ return '<div class="mi-ro ' + (r ? "bad" : "good") + '">' + (ART.good ? '<img src="mine/' + (r ? "bad" : "good") + '.png" alt="">' : '') + '<span>你是 You are <b>' + (r ? '壞矮人 Saboteur' : '好矮人 Miner') + '</b><small>' + (r ? '不要讓大家挖到黃金，也不要被發現！ Stop them in secret' : '跟大家一起，把路挖到黃金 Dig to the gold together') + '</small></span></div>'; }

  function ui(x){
    var sel = -1, pos = null, tg = -1, w = -1, g = -1, rk = "", msg = "", k0 = "", ln = -1, sx = null;
    function clear(){ msg = ''; pos = null; tg = w = g = -1; rk = ""; }
    function render(){
      var t = x.t, my = x.me.p, h = x.me.h, hh = x.newHint && x.newHint(), on = x.my() && t.ph === "play" && t.cur === my; if(t.k !== k0){ k0 = t.k; sel = -1; clear(); } if(!on){ sel = -1; clear(); }
      if(hh && hh.p >= 0){ clear(); sel = hh.p; msg = "建議這樣，可以的話就按按鈕 Try this. Tap the button"; if(hh.k === "pass") msg = "沒有好用的牌，可以蓋掉這張 Nothing useful. Discard this one"; else { if(hh.k === "path") pos = { x: hh.x, y: hh.y, r: hh.r }; if(hh.t >= 0){ if(hh.k === "map") g = hh.t; else tg = hh.t; } if(hh.w >= 0) w = hh.w; if(hh.k === "rock") rk = hh.x + "," + hh.y; } }
      var c = sel >= 0 ? h[sel] : null, bk = t.br[my].some(Boolean), o = { kn: x.me.kn, g: g, rk: rk }, ts = null, tip, ok = false, go = '用 Use', extra = '';
      if(c != null){
        if(isP(c)){ if(!bk){ o.sp = spots(t.bd, t.gl, c); o.pos = pos; o.c = c; } ok = !!pos; go = '放好了 Done'; tip = bk ? '你的工具壞了，不能放路，先修理 Your tool is broken. Repair it first' : !o.sp.length ? '這張現在沒有地方可以放 This card fits nowhere now' : pos ? '再點一次可以轉方向 Tap it again to turn it' : (PT[c][1] ? '這是死路，過不去。 A dead end. ' : '') + '點黃色的格子放上去 Tap a yellow space'; }
        else if(c < 30){ ts = t.nm.map(function(_, i){ return i; }).filter(function(i){ return i !== my && !t.br[i][c - 20]; }); ok = tg >= 0; go = '弄壞 Break'; tip = tell(c)[0] + '。選一個人 Choose a player'; }
        else if(c < 40){ ts = t.nm.map(function(_, i){ return i; }).filter(function(i){ return FX[c].some(function(q){ return t.br[i][q]; }); }); if(tg >= 0){ var ws = FX[c].filter(function(q){ return t.br[tg][q]; }); if(ws.indexOf(w) < 0) w = ws.length === 1 ? ws[0] : -1; if(ws.length > 1) extra = '<div class="lv-ts">' + ws.map(function(q){ return '<button type="button" data-w="' + q + '" class="' + (w === q ? "on" : "") + '">' + TO[q] + '</button>'; }).join("") + '</div>'; } ok = tg >= 0 && w >= 0; go = '修好 Repair'; tip = ts.length ? tell(c)[0] + '。選一個人 Choose a player' : '現在沒有人的' + FX[c].map(function(q){ return TO[q]; }).join("或") + '壞掉 Nothing to repair now'; }
        else if(c === 40){ o.rock = true; ok = !!rk; go = '拿掉 Remove'; tip = t.bd.length > 1 ? '點一張要拿掉的路 Tap a path card to remove' : '礦坑裡還沒有路 There are no paths yet'; } else { o.map = true; ok = g >= 0; go = '偷看 Look'; tip = '點一張「？」的終點牌 Tap a goal card'; }
      }
      var W = Math.max(300, (window.innerWidth < 760 ? x.el.clientWidth : x.el.clientWidth - 390) || 340), sc = x.el.querySelector(".mi-b"); if(sc) sx = [sc.scrollLeft, sc.scrollTop];
      var acts = on ? '<div class="gbt">' + (c != null ? '<button type="button" class="mg-btn big primary" data-b="go"' + (ok ? '' : ' disabled') + '>' + go + '</button><button type="button" class="mg-btn" data-b="pass">蓋掉這張 Discard</button>' : '') + '<button type="button" class="mg-btn sm" data-b="hint">幫我想 Hint</button></div>' : '';
      x.el.innerHTML = '<div class="mi">' + seats(t, my, ts, tg) + '<div class="mi-m"><div class="mi-l"><div class="mi-b">' + boardFit(t, W - 8, window.innerWidth < 760 ? Math.max(200, Math.min(285, window.innerHeight - 470)) : Math.max(330, window.innerHeight - 270), o, window.innerWidth < 760 ? 34 : 40) + '</div></div><div class="mi-r">' + (t.ph === "show" ? '<div class="lv-end"><h3>' + (t.won ? '壞矮人贏了！ Saboteurs win!' : '挖到黃金，好矮人贏了！ Miners win!') + '</h3><p>' + (x.me.r ? '你是壞矮人' : '你是好矮人') + '，這一輪拿到 ' + t.got[my] + ' 個金塊 You get ' + t.got[my] + ' gold</p><button type="button" class="mg-btn big primary" data-b="ok"' + (x.my() ? '' : ' disabled') + '>' + (x.my() ? t.rd >= t.rds ? '看結果 Results' : '下一輪 Next round' : '等其他人… Waiting…') + '</button></div>' :
        role(x.me.r) + '<div class="mi-h">' + h.map(function(q, p){ return '<button type="button" class="mh' + (p === sel ? " on" : "") + (isP(q) && bk ? " off" : "") + '" data-c="' + p + '">' + face(q) + '</button>'; }).join("") + '</div>' + '<div class="gt-tip">' + (!on ? t.cur === my ? '…' : '等 ' + name(t, t.cur, my) + '… Waiting' : c == null ? '<b>換你了！</b>' + (bk ? '你的' + t.br[my].map(function(b, q){ return b ? TO[q] : ""; }).filter(Boolean).join("、") + '壞了，不能放路 Your tool is broken' : '選一張牌 Choose a card') : msg || tip) + '</div>' + (ts && ts.length ? '<div class="lv-ts">' + ts.map(function(i){ return '<button type="button" data-t="' + i + '" class="' + (tg === i ? "on" : "") + '">' + (i === my ? '自己 Me' : esc(t.nm[i])) + '</button>'; }).join("") + '</div>' : '') + extra + acts + logs(t, my, 2)) + '<div class="lv-ft"><span style="margin-right:10px">第 ' + t.rd + '／' + t.rds + ' 輪・牌堆 ' + t.dn + '</span><button type="button" class="mg-btn sm" data-b="help">規則 Rules</button></div></div></div></div>';
      sc = x.el.querySelector(".mi-b"); if(sc && sx){ sc.scrollLeft = sx[0]; sc.scrollTop = sx[1]; }
      var l = t.lg[t.lg.length - 1]; if(l && l.n !== ln){ if(ln >= 0) t.lg.forEach(function(e){ if(e.n <= ln) return; var f = { path: "tile", "break": "hurt", fix: "heal", rock: "thunder", map: "magic", pass: "card", end: "gong" }[e.k]; if(f) MG.Stage.fx(f); if(e.k === "break" && e.t === my) MG.Stage.banner("你的" + TO[e.w] + "壞了！", "Your " + TE[e.w] + " is broken", "bad"); if(e.k === "goal") MG.Stage.banner(e.g ? "黃金！" : "只是石頭…", e.g ? "Gold!" : "Only stone", e.g ? "mine" : ""); if(e.k === "map" && e.a === my) MG.Stage.banner(GN[e.t] + "是" + (x.me.kn[e.t] === 0 ? "黃金！" : "石頭"), "The " + GNE[e.t] + " goal is " + (x.me.kn[e.t] === 0 ? "gold" : "stone"), x.me.kn[e.t] === 0 ? "mine" : ""); }); ln = l.n; } if(on && x.__k !== t.k){ x.__k = t.k; MG.Stage.fx("turn"); }
    }
    function click(e){
      var b = e.target.closest("[data-b]"), t = x.t, a = b && b.dataset.b, h = x.me.h, c = h && h[sel], q; if(a === "help") return help(); if(b && b.disabled) return; if(a === "ok"){ x.act({}); render(); return; } if(!x.my() || t.ph !== "play") return; if(a === "hint") return x.hint();
      if(a === "pass"){ x.act({ k: "pass", p: sel }); render(); return; } if(a === "go"){ q = rk.split(",").map(Number); x.act(isP(c) ? { k: "path", p: sel, x: pos.x, y: pos.y, r: pos.r } : c < 30 ? { k: "break", p: sel, t: tg } : c < 40 ? { k: "fix", p: sel, t: tg, w: w } : c === 40 ? { k: "rock", p: sel, x: q[0], y: q[1] } : { k: "map", p: sel, t: g }); render(); return; }
      if((b = e.target.closest("[data-c]"))){ q = Number(b.dataset.c); sel = sel === q ? -1 : q; clear(); } else if((b = e.target.closest("[data-s]"))){ q = b.dataset.s.split(",").map(Number); var s = spots(t.bd, t.gl, c).filter(function(z){ return z.x === q[0] && z.y === q[1]; })[0]; if(!s) return; pos = { x: q[0], y: q[1], r: s.r[0] }; } else if(e.target.closest("[data-rot]")){ s = spots(t.bd, t.gl, c).filter(function(z){ return z.x === pos.x && z.y === pos.y; })[0]; if(s.r.length < 2){ MG.toast("這裡只有這個方向可以放 Only this way fits", 2000); return; } pos.r = 1 - pos.r; }
      else if((b = e.target.closest("[data-t]"))){ tg = Number(b.dataset.t); w = -1; } else if((b = e.target.closest("[data-w]"))) w = Number(b.dataset.w); else if((b = e.target.closest("[data-rk]"))) rk = b.dataset.rk; else if((b = e.target.closest("[data-g]"))) g = Number(b.dataset.g); else return; MG.beep("pop"); render();
    }
    return { render: render, click: click };
  }
  function help(){
    MG.dialog('<h3>矮人礦坑怎麼玩 How to play</h3><ul class="rm-hp"><li>每個人有一個祕密身分。好矮人要把路從梯子挖到黃金；壞矮人要偷偷讓大家挖不到。<br><small>Everyone has a secret role. Miners dig from the ladder to the gold. Saboteurs secretly stop them.</small></li><li>三張「？」的終點，只有一張是黃金。<br><small>Only one of the three goal cards is gold.</small></li><li>輪到你做一件事，再抽一張牌：<br>① 放一張路，要接到通往梯子的路，旁邊也都要接得上<br>② 用一張行動牌：弄壞工具、修理、落石、地圖<br>③ 沒有想用的牌，就蓋掉一張<br><small>On your turn do one thing, then draw: place a path, use an action card, or discard a card.</small></li><li>工具壞了就不能放路，要先修好。<br><small>With a broken tool you cannot place paths.</small></li><li>挖到黃金，好矮人分金塊，挖到的人先拿。所有的牌都用完還沒挖到，壞矮人拿金塊。<br><small>If you reach the gold, the miners share it. If the cards run out first, the saboteurs are paid.</small></li><li>玩完幾輪以後，金塊最多的人贏。每一輪身分都會重新發。<br><small>After all rounds, the most gold wins. Roles change every round.</small></li></ul><div class="mg-row end">' + (MG.Tut ? MG.Tut.btn("mine") : '') + '<button class="mg-btn" data-close>關閉 Close</button></div>');
  }

  MG.TG.mine = {
    id: "mine", title: "矮人礦坑 Saboteur", need: 0, info: { e: "", img: "../icons/e/bulb.png", t: "矮人礦坑", d: "一起挖路找黃金，可是有人偷偷搞破壞；猜猜誰是壞矮人" }, defaults: { rounds: 3, sec: 60, min: 45, bots: 4, lv: "mid", pace: 1, tables: 0, music: "adventure" }, words: function(){ return false; },
    setup: function(c, seg){
      c = conf(c); return '<div class="mg-opt"><label>玩幾輪</label>' + seg("mine.rounds", c.rounds, [[1, "1 輪（試玩）"], [2, "2 輪"], [3, "3 輪（原版）"]]) + MG.Table.optRows("mine", c, seg, { sec: [30, 60, 90, 0], min: [20, 30, 45, 0], bots: [2, 3, 4, 5, 6] }) +
        '<div class="note" style="margin-top:6px;">一桌 3～10 人，人多會自動分桌；不到 3 人時用電腦補。5 個人以上比較好玩。規則照桌遊原版：身分照人數發，會多一張不公開，所以有時候 3～4 個人裡沒有壞矮人。不用生詞，可以練「我覺得他是壞人」「因為…」。名次分數：100、70、50、40…。老師的畫面看不到身分和手牌，要一直開著。</div></div>';
    }, min: 3, max: 10, fill: 3, conf: conf, summary: summary, prep: prep, init: init, act: act, bot: bot, late: late, over: over, ui: ui, PT: PT, AC: AC, spots: spots, mapOf: mapOf, reach: reach, fits: fits, edge: edge,
    wait: function(st, C){ return st.ph === "show" ? { k: "s" + st.tn, seats: st.h.map(function(_, i){ return i; }).filter(function(i){ return st.ok.indexOf(i) < 0; }), sec: 25, soft: true, fast: true } : { k: "t" + st.tn, seats: [st.cur], sec: C.sec }; },
    pub: function(st){ var sh = st.ph === "show" || st.fin; return { rd: st.rd, rds: st.rounds, ph: st.ph, cur: st.cur, bd: st.bd, gl: st.gl.map(function(g){ return g.o ? { t: g.t, r: g.r, o: 1 } : { o: 0 }; }), br: st.br, hn: st.h.map(function(h){ return h.length; }), au: st.au, dn: st.dk.length, ro: sh ? st.ro : null, got: st.got || [], won: sh ? st.won : -1, np: (st.lg[st.lg.length - 1] || {}).k === "path" ? 1 : 0, lg: st.lg.slice(-6) }; },
    priv: function(st, i){ return { h: st.h[i], r: st.ro[i], kn: st.kn[i] }; },
    host: function(P, C, t){ return seats(t, -1) + '<div class="mi-b">' + boardFit(t, 1100, Math.max(360, (window.innerHeight || 800) - 330), {}, 30) + '</div>' + (t.ph === "show" ? '<div class="lv-end"><h3>' + (t.won ? '壞矮人贏了！' : '挖到黃金，好矮人贏了！') + '</h3></div>' : '') + logs(t, -1, 2); }
  };
})();
