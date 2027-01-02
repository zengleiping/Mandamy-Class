/* 曼米中文 · 麻將（簡化版；牌桌底層在 table.js）
   num 原版：萬、筒、條、東南西北中發白，共 136 張。吃、碰、胡、自摸；沒有花牌和槓。
   vocab 生詞版：每個生詞有 詞語／讀音／翻譯／圖片 牌。一組＝同一個生詞的 3 種牌，一對＝同一個生詞的 2 種牌；別人丟的牌都可以拿來湊一組。
   手牌 7／10／13／16 張＝要湊 2／3／4／5 組加一對。固定 4 人，不夠用電腦補。一局可以打好幾盤，最後比點數。
   type：num 是 0～33（萬筒條各 9 種＋字牌 7 種），vocab 是「第幾個詞 × 4＋種類」。牌用編號代表，內容由種子推算（deck）。 */
(function(){
  var MG = window.MG, esc = MG.esc, NUM = "一二三四五六七八九", HON = "東南西北中發白", HE = ["East", "South", "West", "North", "Red", "Green", "White"], SU = [["萬", "wan"], ["筒", "dots"], ["條", "bamboo"]], KN = { w: "詞", p: "音", t: "譯", i: "圖" }, KS = "wpti", cache = {}, cN = 0;
  function conf(c){ c = c || {}; return { ver: c.ver === "num" ? "num" : "vocab", hand: Number(c.hand) || 10, hands: Number(c.hands) || 2, sec: c.sec == null ? 30 : Number(c.sec), min: c.min == null ? 20 : Number(c.min), lv: c.lv || "mid", hint: c.hint === undefined ? true : !!c.hint && c.hint !== "0", bots: 3 }; }
  function summary(c){ c = conf(c); return "麻將 Mahjong・" + (c.ver === "num" ? "原版 Classic" : "生詞版 Vocabulary") + "・手牌 " + c.hand + " 張 tiles・打 " + c.hands + " 盤 hands"; }
  function prep(cfg){ var c = conf(cfg.mj); if(c.ver !== "num" && !MG.Table.enough(MG.Stage.noEmoji(cfg.words), cfg.lang)) c.ver = "num"; return { ver: c.ver, id: ++cN, lang: cfg.lang, words: c.ver === "num" ? [] : MG.withPhon(MG.Stage.noEmoji(cfg.words), cfg.phon) }; }
  function norm(s){ return String(s || "").toLowerCase().replace(/\s+/g, ""); }
  function deck(P, sd, hand){
    var key = P.id + "|" + sd + "|" + hand, d = [], i, k; if(cache[key]) return cache[key];
    if(P.ver === "num"){ for(i = 0; i < 136; i++) d.push({ y: Math.floor(i / 4) }); return (cache[key] = d); }
    var seen = {}, g = 0, max = { 7: 7, 10: 8, 13: 9, 16: 10 }[hand], one = [];
    MG.shuffle(P.words, MG.rng(sd)).forEach(function(w){
      if(g >= max) return; var fs = KS.split("").map(function(s, q){ return { q: q, k: s, v: s === "t" ? MG.trOf(w, P.lang) : MG.sideText(w, s, P.lang) }; }).filter(function(x){ return x.v; });
      if(fs.length < 3 || fs.some(function(x){ return seen[x.k + norm(x.v)]; })) return; fs.forEach(function(x){ seen[x.k + norm(x.v)] = 1; one.push({ y: g * 4 + x.q, g: g, k: x.k, v: x.v, w: w }); }); g++;
    });
    k = one.length ? Math.max(3, Math.ceil((hand * 4 + 36) / one.length)) : 0; for(i = 0; i < k; i++) d = d.concat(one); return (cache[key] = d);
  }
  // ---------- 牌型 ----------
  function same3(V, a, b, c){ var s = [a, b, c].sort(function(x, y){ return x - y; }); if(V) return Math.floor(s[0] / 4) === Math.floor(s[2] / 4) && s[0] !== s[1] && s[1] !== s[2] ? "v" : ""; if(s[0] === s[2]) return "p"; return s[2] < 27 && s[0] + 1 === s[1] && s[1] + 1 === s[2] && Math.floor(s[0] / 9) === Math.floor(s[2] / 9) ? "c" : ""; }
  function cnt(D, h){ var c = {}; h.forEach(function(i){ var y = D[i].y; c[y] = (c[y] || 0) + 1; }); return c; }
  // 剛好湊成 m 組＋一對（pair 還沒用掉）；回傳組合 [[type…]] 或 null
  function split(V, c, m, pair){
    var ys = Object.keys(c).map(Number).filter(function(y){ return c[y]; }).sort(function(a, b){ return a - b; }); if(!ys.length) return !m && !pair ? [] : null; var a = ys[0], r, i, j;
    function take(l){ var o = Object.assign({}, c); return l.every(function(y){ return o[y]-- > 0; }) ? o : null; } function tryIt(l, q, z){ var o = take(l); if(!o) return null; r = split(V, o, q, z); return r ? [l].concat(r) : null; } var x;
    if(V){ var g = ys.filter(function(y){ return Math.floor(y / 4) === Math.floor(a / 4); }); if(m) for(i = 1; i < g.length; i++) for(j = i + 1; j < g.length; j++) if((x = tryIt([a, g[i], g[j]], m - 1, pair))) return x; if(pair) for(i = 1; i < g.length; i++) if((x = tryIt([a, g[i]], m, false))) return x; return null; }
    if(m && c[a] >= 3 && (x = tryIt([a, a, a], m - 1, pair))) return x; if(pair && c[a] >= 2 && (x = tryIt([a, a], m, false))) return x; if(m && a < 27 && a % 9 < 7 && (x = tryIt([a, a + 1, a + 2], m - 1, pair))) return x; return null;
  }
  function wins(V, D, h, extra){ var c = cnt(D, h), n = h.length; if(extra != null){ c[extra] = (c[extra] || 0) + 1; n++; } if(n % 3 !== 2) return null; return split(V, c, (n - 2) / 3, true); }
  function types(D){ var s = {}; D.forEach(function(x){ s[x.y] = 1; }); return Object.keys(s).map(Number); }
  function waits(V, D, h){ return h.length % 3 === 1 ? types(D).filter(function(y){ return wins(V, D, h, y); }) : []; }
  // 手牌好不好（給電腦用）：每一門分開算最好的組合
  var vc = {};
  function val(V, c){
    var fam = {}, s = 0; Object.keys(c).forEach(function(y){ if(c[y]){ var f = V ? Math.floor(y / 4) : y < 27 ? Math.floor(y / 9) : "z" + y; (fam[f] = fam[f] || []).push([Number(y), c[y]]); } });
    Object.keys(fam).forEach(function(f){ var l = fam[f].sort(function(a, b){ return a[0] - b[0]; }), key = (V ? "v" : "n") + l.map(function(x){ return (V ? x[0] % 4 : x[0]) + "x" + x[1]; }).join(); if(vc[key] == null) vc[key] = best(V, l); s += vc[key]; }); return s;
  }
  function best(V, l){
    l = l.filter(function(x){ return x[1] > 0; }); if(!l.length) return 0; var a = l[0][0], m = 0; function t(ys, p){ var o = l.map(function(x){ return [x[0], x[1]]; }), ok = ys.every(function(y){ return o.some(function(x){ if(x[0] === y && x[1] > 0){ x[1]--; return true; } return false; }); }); if(ok) m = Math.max(m, p + best(V, o)); } t([a], 0);
    if(V){ l.forEach(function(x, i){ if(i) t([a, x[0]], 3); l.forEach(function(z, j){ if(i && j > i) t([a, x[0], z[0]], 10); }); }); } else { t([a, a, a], 10); t([a, a], 3); if(a < 27){ var r = a % 9; if(r < 7) t([a, a + 1, a + 2], 10); if(r < 8) t([a, a + 1], r === 0 || r === 7 ? 2 : 2.8); if(r < 7) t([a, a + 2], 1.8); } } return m;
  }
  // ---------- 流程 ----------
  function init(P, C, n){ var sd = MG.newSeed() % 1000000, st = { n: n, sd: sd, hd: C.hand, V: P.ver !== "num", no: 0, dl: Math.floor(Math.random() * n), pt: [], hs: C.hands, kn: 1, lg: [], ln: 0 }; for(var i = 0; i < n; i++) st.pt.push(0); st.n0 = st.dl; deal(P, st); return st; }
  function log(st, o){ o.n = ++st.ln; st.lg.push(o); if(st.lg.length > 6) st.lg.shift(); }
  function deal(P, st){
    var D = deck(P, st.sd, st.hd), i; st.no++; st.pile = MG.shuffle(D.map(function(_, k){ return k; })); st.h = []; st.md = []; st.rv = []; st.lt = null; st.cl = null; st.res = null; st.dr = -1; for(i = 0; i < st.n; i++){ st.h.push(st.pile.splice(0, st.hd)); st.md.push([]); } st.cur = st.dl; st.ph = "turn"; log(st, { t: "deal", a: st.dl }); pull(st);
  }
  function pull(st){ if(!st.pile.length){ finish(st, null); return; } var x = st.pile.pop(); st.h[st.cur].push(x); st.dr = x; st.ph = "turn"; st.kn++; }
  function tai(P, st, i, x, self){   // 台數（簡化）
    var D = deck(P, st.sd, st.hd), r = [], all = st.h[i].concat(x == null ? [] : [x]), ys = all.map(function(q){ return D[q].y; }); st.md[i].forEach(function(m){ m.t.forEach(function(q){ ys.push(D[q].y); }); });
    if(self) r.push(["自摸 Self-draw", 1]); if(!st.md[i].length) r.push(["門清 No claims", 1]); if(st.V) return r;
    var sp = (split(false, cnt(D, all), Math.floor(all.length / 3), true) || []).concat(st.md[i].map(function(m){ return m.t.map(function(q){ return D[q].y; }); })), tr = sp.filter(function(s){ return s.length === 3 && s[0] === s[1]; }), su = {}, ho = 0; ys.forEach(function(y){ if(y < 27) su[Math.floor(y / 9)] = 1; else ho = 1; });
    tr.forEach(function(s){ if(s[0] >= 31) r.push([HON[s[0] - 27] + " Dragon", 1]); }); if(tr.length === sp.length - 1) r.push(["碰碰胡 All triplets", 4]); su = Object.keys(su).length; if(su === 0) r.push(["字一色 All honors", 16]); else if(su === 1) r.push(ho ? ["混一色 Half flush", 4] : ["清一色 Full flush", 8]); return r;
  }
  function finish(st, w){   // w：{ s 贏家, x 胡的牌, f 放槍的人（自摸 -1）, r 台 }
    st.ph = "show"; st.cl = null; st.kn++; st.ok = st.h.map(function(){ return 0; }); st.res = w || { s: -1 }; if(w){ var p = 3 + w.r.reduce(function(a, x){ return a + x[1]; }, 0), i; w.p = p; for(i = 0; i < st.n; i++) if(i !== w.s && (w.f < 0 || w.f === i)){ st.pt[i] -= p; st.pt[w.s] += p; } if(w.s !== st.dl) st.dl = (st.dl + 1) % st.n; log(st, { t: "hu", a: w.s, b: w.f }); } else { st.dl = (st.dl + 1) % st.n; log(st, { t: "flow", a: 0 }); }
  }
  function opts(P, st, i, x, from){   // i 可以怎麼拿 from 丟的 x
    var D = deck(P, st.sd, st.hd), h = st.h[i], y = D[x].y, o = [], seen = {}, a, b, s, k; if(wins(st.V, D, h, y)) o.push({ k: "hu" });
    if(h.length > 2) for(a = 0; a < h.length; a++) for(b = a + 1; b < h.length; b++){ s = same3(st.V, D[h[a]].y, D[h[b]].y, y); if(!s || (s === "c" && (from + 1) % st.n !== i)) continue; k = [D[h[a]].y, D[h[b]].y].sort(function(p, q){ return p - q; }).join(); if(seen[k]) continue; seen[k] = 1; o.push({ k: s === "p" ? "pon" : s === "c" ? "chi" : "set", ts: [h[a], h[b]] }); }
    return o;
  }
  var PR = { hu: 3, pon: 2, set: 2, chi: 1 };
  function discard(P, st, i, x){
    var h = st.h[i], j, o; h.splice(h.indexOf(x), 1); st.dr = -1; st.rv.push({ s: i, i: x }); st.lt = { s: i, i: x }; log(st, { t: "d", a: i, i: x }); st.cl = { s: [], o: {}, a: {} }; for(j = 0; j < st.n; j++) if(j !== i){ o = opts(P, st, j, x, i); if(o.length){ st.cl.s.push(j); st.cl.o[j] = o; } }
    if(st.cl.s.length){ st.ph = "claim"; st.kn++; } else { st.cl = null; st.cur = (i + 1) % st.n; pull(st); }
  }
  function settle(P, st){   // 大家都決定了，或最優先的人已經決定
    var c = st.cl, f = st.lt.s, l = c.s.map(function(i){ var a = c.a[i], p = a ? (a.k === "no" ? 0 : PR[a.k]) : Math.max.apply(null, c.o[i].map(function(o){ return PR[o.k]; })); return { i: i, a: a, p: p * 10 - ((i - f + st.n) % st.n) + (p ? 0 : -100) }; }).sort(function(a, b){ return b.p - a.p; }), w = l[0]; if(!w.a) return;
    st.cl = null; if(w.a.k === "no"){ st.cur = (f + 1) % st.n; pull(st); return; } st.rv.pop(); var x = st.lt.i;
    if(w.a.k === "hu"){ var r = tai(P, st, w.i, x, false); st.h[w.i].push(x); finish(st, { s: w.i, x: x, f: f, r: r }); return; }
    st.h[w.i] = st.h[w.i].filter(function(q){ return w.a.ts.indexOf(q) < 0; }); st.md[w.i].push({ t: w.a.ts.concat(x), x: x }); log(st, { t: w.a.k, a: w.i, b: f, i: x }); st.cur = w.i; st.dr = -1; st.ph = "turn"; st.kn++;
  }
  function act(P, C, st, i, v){
    var D = deck(P, st.sd, st.hd); if(st.ph === "show"){ if(st.ok[i]) return false; st.ok[i] = 1; if(st.ok.every(Boolean)){ if(st.no >= st.hs || st.stop){ st.end = true; } else deal(P, st); } return true; }
    if(st.ph === "claim"){ var c = st.cl; if(c.s.indexOf(i) < 0 || c.a[i]) return false; if(v.k === "no") c.a[i] = { k: "no" }; else { var o = c.o[i].filter(function(q){ return q.k === v.k && (v.k === "hu" || (Array.isArray(v.ts) && v.ts.length === 2 && v.ts[0] !== v.ts[1] && v.ts.every(function(z){ return st.h[i].indexOf(z) >= 0; }) && [D[v.ts[0]].y, D[v.ts[1]].y].sort().join() === [D[q.ts[0]].y, D[q.ts[1]].y].sort().join())); })[0]; if(!o) return false; c.a[i] = { k: v.k, ts: v.ts }; } settle(P, st); return true; }
    if(i !== st.cur) return false; if(v.k === "hu"){ if(st.dr < 0 || !wins(st.V, D, st.h[i])) return false; var x = st.dr; st.h[i] = st.h[i].filter(function(q){ return q !== x; }); var r = tai(P, st, i, x, true); st.h[i].push(x); finish(st, { s: i, x: x, f: -1, r: r }); return true; }
    if(v.k !== "d" || st.h[i].indexOf(v.i) < 0) return false; discard(P, st, i, v.i); return true;
  }
  function wait(st, C){ if(st.ph === "show") return { k: "k" + st.kn, seats: st.ok.map(function(o, i){ return o ? -1 : i; }).filter(function(i){ return i >= 0; }), sec: 25, fast: 1 }; if(st.ph === "claim") return { k: "k" + st.kn, seats: st.cl.s.filter(function(i){ return !st.cl.a[i]; }), sec: C.sec ? (st.V ? 20 : 15) : 0, fast: 1 }; return { k: "k" + st.kn, seats: [st.cur], sec: C.sec, fast: 1 }; }
  function late(P, C, st, i){ if(st.ph === "turn") act(P, C, st, i, { k: "d", i: st.dr >= 0 ? st.dr : st.h[i][st.h[i].length - 1] }); else act(P, C, st, i, { k: "no" }); }
  function bot(P, C, st, i){
    var D = deck(P, st.sd, st.hd), h = st.h[i], V = st.V, c, b = null, dumb = { easy: 0.35, mid: 0.1, hard: 0 }[C.lv] || 0; if(st.ph === "show") return { k: "ok" };
    if(st.ph === "claim"){ var o = st.cl.o[i]; if(o[0].k === "hu") return { k: "hu" }; c = val(V, cnt(D, h)); o.forEach(function(q){ var r = val(V, cnt(D, h.filter(function(z){ return q.ts.indexOf(z) < 0; }))) + 10; if(r > c + 4 && (!b || r > b.r)) b = { r: r, q: q }; }); return b && Math.random() >= dumb * 1.5 ? b.q : { k: "no" }; }
    if(st.dr >= 0 && wins(V, D, h)) return { k: "hu" }; if(Math.random() < dumb) return { k: "d", i: h[Math.floor(Math.random() * h.length)] };
    var seen = {}, gone = {}; st.rv.forEach(function(r){ var y = D[r.i].y; gone[y] = (gone[y] || 0) + 1; }); h.forEach(function(x){ var y = D[x].y; if(seen[y]) return; seen[y] = 1; c = cnt(D, h); c[y]--; var r = val(V, c) + (gone[y] || 0) * 0.15 + (!V && y >= 27 ? 0.3 : !V ? Math.abs(y % 9 - 4) * 0.04 : 0) + Math.random() * 0.1, rest = h.filter(function(z){ return z !== x; }); if(r > 10 * (rest.length - 4) / 3) r += waits(V, D, rest).length * 0.6; if(!b || r > b.r) b = { r: r, x: x }; }); return { k: "d", i: b.x };
  }
  function over(st){ if(!st.end) return null; var S = [100, 60, 40, 20]; return st.pt.map(function(p){ var r = st.pt.filter(function(q){ return q > p; }).length; return { s: S[r], j: "第 " + (r + 1) + " 名・" + (p > 0 ? "+" : "") + p + " 點" }; }); }
  function pub(st){ return { sd: st.sd, hd: st.hd, V: st.V ? 1 : 0, no: st.no, hs: st.hs, dl: st.ph === "show" ? -1 : st.dl, pt: st.pt, hn: st.h.map(function(h){ return h.length; }), md: st.md, rv: st.rv, lt: st.ph === "claim" ? st.lt : null, cur: st.cur, ph: st.ph, pile: st.pile.length, lg: st.lg.slice(-3), re: st.res, ah: st.ph === "show" ? st.h : null, ok: st.ph === "show" ? st.ok : null }; }
  function priv(st, i){ return { h: st.h[i], dr: st.cur === i && st.ph === "turn" ? st.dr : -1, o: st.cl && st.cl.o[i] && !st.cl.a[i] ? st.cl.o[i] : null }; }

  // ---------- 畫面 ----------
  function face(y){ return y >= 27 ? { a: HON[y - 27], b: HE[y - 27], c: y === 31 ? "r" : y === 32 ? "g" : "k", one: 1 } : { a: NUM[y % 9], b: SU[Math.floor(y / 9)][0], c: "rbg"[Math.floor(y / 9)] }; }
  function tile(D, i, attr, cls){
    var t = D[i]; attr = attr || 'tabindex="-1"'; if(!t) return '<span class="mj-t bk ' + (cls || "") + '"></span>'; if(t.k) return '<button type="button" class="mj-t v ' + (cls || "") + '" ' + attr + '><em class="k-' + t.k + '">' + KN[t.k] + '</em><span class="tx">' + (t.k === "i" ? MG.picHtml(t.v) : '<span class="jf">' + (t.k === "p" ? t.v.split(/\s+/).map(function(x){ return '<s>' + esc(x) + '</s>'; }).join(" ") : esc(t.v)) + '</span>') + '</span></button>';
    var f = face(t.y); return '<button type="button" class="mj-t ' + f.c + (f.one ? " one" : "") + ' ' + (cls || "") + '" ' + attr + '><b>' + f.a + '</b><i>' + f.b + '</i>' + (f.one ? '' : '<u>' + (t.y % 9 + 1) + '</u>') + '</button>';
  }
  function fit(el){ MG.$$(".mj-t .jf", el).forEach(function(x){ var b = x.parentNode, w = b.clientWidth, z = Math.min(w * 0.42, 30); if(!w) return; for(x.style.fontSize = z + "px"; z > 6 && (x.scrollWidth > w + 1 || x.offsetWidth > w + 1 || x.offsetHeight > b.clientHeight + 1); ){ z *= 0.92; x.style.fontSize = z + "px"; } var q = Math.max(x.scrollWidth, x.offsetWidth); x.style.webkitTransform = x.style.transform = q > w + 1 ? "scaleX(" + (w / q).toFixed(3) + ")" : ""; }); }
  function sortH(D, h){ return h.slice().sort(function(a, b){ return D[a].y - D[b].y || a - b; }); }
  // 自己的手牌：生詞版照種類排，不照詞排（不然等於把答案排好了）
  function sortMe(D, h){ return D[0].k ? h.slice().sort(function(a, b){ return D[a].y % 4 - D[b].y % 4 || a % 97 - b % 97 || a - b; }) : sortH(D, h); }
  function groups(D, h, V){ var s = wins(V, D, h), l = h.slice(); return s ? s.map(function(g){ return g.map(function(y){ for(var i = 0; i < l.length; i++) if(D[l[i]].y === y) return l.splice(i, 1)[0]; }); }) : [sortH(D, h)]; }
  function melds(D, l){ return l.map(function(m){ return '<span class="mj-md">' + sortH(D, m.t).map(function(i){ return tile(D, i, "", i === m.x ? "cl" : ""); }).join("") + '</span>'; }).join(""); }
  function sg(v){ return (v > 0 ? "+" : "") + v; }
  function sit(D, t, i, me){ return { on: t.ph === "turn" && t.cur === i && !t.res, pt: sg(t.pt[i]) + (me ? '<small>點</small>' + (t.dl === i ? '<span class="dl"><i>莊</i></span>' : '') : ''), sub: me ? '' : '<span class="hn">' + MG.Stage.ic("mj-back") + '×' + t.hn[i] + '</span>' + (t.dl === i ? '<span class="dl"><i>莊</i></span>' : ''), tail: me ? '' : melds(D, t.md[i]) }; }
  function said(D, t){
    var l = t.lg[t.lg.length - 1]; if(!l) return ""; var A = '<b>' + esc(t.nm[l.a]) + '</b>', B = l.b >= 0 ? '<b>' + esc(t.nm[l.b]) + '</b>' : ""; switch(l.t){ case "deal": return '第 ' + t.no + ' 盤開始，' + A + ' 當莊家 Hand ' + t.no + ' begins'; case "d": return A + ' 丟了一張 discarded'; case "pon": return A + ' 碰了 ' + B + ' 的牌 Pong!'; case "chi": return A + ' 吃了 ' + B + ' 的牌 Chow!'; case "set": return A + ' 拿 ' + B + ' 的牌湊成一組 made a set'; } return "";
  }
  function no(t){ return '<div class="mj-no">第 ' + t.no + '／' + t.hs + ' 盤 Hand' + (t.ph === "show" ? '' : '・剩 <b>' + t.pile + '</b> 張 left') + '</div>'; }
  function river(D, t){ return '<div class="pt-t mj-rv">' + no(t) + '<div class="mj-rt">' + (t.rv.length ? t.rv.map(function(r, q){ return tile(D, r.i, "", q === t.rv.length - 1 ? "last" : ""); }).join("") : '<span class="em">丟掉的牌會放在這裡<small>Discarded tiles go here</small></span>') + '</div></div>'; }
  // 一盤結束：誰胡了、胡的牌、每個人這一盤的點數和總分
  function result(D, t, my){
    var r = t.re, w = r.s, h, l = t.nm.map(function(_, i){ return { i: i, a: sg(w < 0 ? 0 : i === w ? r.p * (r.f < 0 ? t.n - 1 : 1) : r.f < 0 || r.f === i ? -r.p : 0), b: sg(t.pt[i]), v: t.pt[i] }; }).sort(function(p, q){ return q.v - p.v; }), bd = MG.Stage.board(t, l, my, ['這盤 <small>Hand</small>', '總分 <small>Total</small>']);
    if(w < 0) return '<div class="mj-re"><h2>流局 <small>No winner</small></h2><p>牌都抽完了，沒有人胡。<small>The tiles ran out.</small></p>' + bd + '</div>'; h = groups(D, t.ah[w], !!t.V);
    return '<div class="mj-re"><div class="mj-wn"><span class="wn sk' + w + '"><span class="sa">' + MG.Stage.face(t, w) + '</span><img class="cr" src="ui/crown.png" alt=""></span><div><h2>' + (w === my ? '你胡了！ <small>You win!</small>' : esc(t.nm[w]) + ' 胡了！ <small>wins!</small>') + '</h2><p>' + (r.f < 0 ? '自摸：自己抽到最後一張 <small>Self-draw</small>' : '最後一張是 <b>' + esc(t.nm[r.f]) + '</b> 丟的 <small>Won on a discard</small>') + '</p></div></div><div class="mj-wh">' + melds(D, t.md[w]) + h.map(function(g){ return '<span class="mj-md">' + g.map(function(i){ return tile(D, i, "", i === r.x ? "last" : ""); }).join("") + '</span>'; }).join("") + '</div><p class="ta">底 Base 3' + r.r.map(function(x){ return '＋' + x[0] + ' ' + x[1]; }).join("") + ' ＝ <b>' + r.p + ' 點 points</b></p>' + bd + '</div>';
  }
  function ui(x){
    var sel = [], pick = false, wrong = 0, D, wk = "", wt = [], rz = 0, rn = 0;
    // 牌的大小：牌架看手牌最多幾張，一整局都一樣大；牌河放不下就小一點，這一盤裡不再變回來
    function size(){
      var w = x.el.querySelector(".mj"), t = x.t, h = x.el.querySelector(".mj-h"), v = x.el.querySelector(".mj-rv"), rt, s = Math.min(1, x.el.parentNode.__s || 1), V = !!t.V, ho = window.innerHeight <= 480 && window.innerWidth >= 560, big = !ho && window.innerWidth >= 760, N = t.hd + 1, W, m = 0, k, per, lo = V ? ho ? 42 : 50 : 33, hi = big ? V ? 88 : 60 : ho ? V ? 60 : 50 : V ? 66 : 50;
      if(h){ W = (h.clientWidth + 36) * s - 37; if(W > 100){ for(k = 1; k <= 4; k++){ per = Math.ceil(N / k); m = Math.floor((W - (k === 1 ? 12 : 0)) / per - 3.1); if(m >= (k === 1 && !ho ? Math.max(lo, 42) : lo)) break; } w.style.setProperty("--m", Math.max(24, Math.min(hi, m)) + "px"); } }
      if(!v) return; if(t.no !== rn){ rn = t.no; rz = 0; } rt = v.querySelector(".mj-rt"); var st = big ? V ? [70, 64, 58, 52, 46, 42] : [42, 38, 34, 31, 28, 25] : V ? [56, 52, 48, 44, 40, 37] : [36, 33, 30, 27, 25, 23]; rt.classList.remove("ov");
      for(;; rz++){ w.style.setProperty("--r", st[Math.min(rz, 5)] + "px"); if(rz >= 5 || rt.scrollHeight <= rt.clientHeight + 1) break; } if(rt.scrollHeight > rt.clientHeight + 1){ rt.classList.add("ov"); rt.scrollTop = rt.scrollHeight; }
    }
    function again(){ rz = 0; if(x.t && !x.t.res && x.el.querySelector(".mj")){ size(); fit(x.el); } } window.addEventListener("resize", again);
    function render(nk){
      var t = x.t, me = x.me, i = me.p, my = x.my(), html, bt = "", o; D = deck(x.P, t.sd, t.hd); if(nk){ sel = []; pick = false; wrong = 0; var l = t.lg[t.lg.length - 1]; if(l){ if(l.t === "hu"){ MG.Stage.fx("gong"); MG.Stage.banner(l.a === i ? "你胡了" : "胡", l.a === i ? "You win!" : (t.nm[l.a] || "").replace(/[<>&]/g, "") + " wins", l.a === i ? "mine" : "bad"); } else { MG.Stage.fx("tile"); if(l.t !== "d" && l.t !== "deal"){ setTimeout(function(){ MG.Stage.fx("tile"); }, 90); MG.Stage.pop(x.el.querySelector(".mj-rv"), l.t === "pon" ? "碰！" : l.t === "chi" ? "吃！" : "湊一組！"); } } } } sel = sel.filter(function(c){ return me.h.indexOf(c) >= 0; });
      if(t.ph === "show"){ x.el.innerHTML = '<div class="mj pt-w p-show">' + no(t) + result(D, t, i) + '<div class="pt-a">' + (my ? '<button type="button" class="mg-btn big primary" data-m="ok">' + (t.no >= t.hs ? "看結果 See results" : "下一盤 Next hand") + '</button>' : '<span class="wt">等其他人… Waiting for others…</span>') + '</div></div>'; size(); fit(x.el); return; }
      var turn = t.ph === "turn" && t.cur === i, V = !!t.V, hw = turn && my && me.dr >= 0 && wins(V, D, me.h), h = sortMe(D, me.h.filter(function(q){ return q !== me.dr; })), key = me.h.join(); if(me.h.length % 3 === 1){ if(wk !== key){ wk = key; wt = waits(V, D, me.h); } } else wt = [];
      var tip, tp = wt.length ? '<span class="tp">聽牌！差一張 One tile away!' + (V || !x.C.hint ? '' : ' <b>' + wt.map(function(y){ var f = face(y); return f.a + (f.one ? "" : f.b); }).join("、") + '</b>') + '</span>' : ''; o = t.ph === "claim" && my ? me.o : null;
      if(turn) tip = '<div class="gt-tip"><b>' + (hw ? "可以胡了！" : "換你了！") + '</b>' + (hw ? "按「胡」就贏 You can win!" : "選一張牌丟掉 Choose a tile to discard") + '</div>';
      else if(o) tip = '<div class="mj-cm">' + tile(D, t.lt.i, "", "last") + '<div class="gt-tip"><b>' + esc(t.nm[t.lt.s]) + '</b> ' + (pick ? '丟了這張，再選 2 張同一個生詞的牌 Choose 2 tiles of the same word' : '丟了這張，你要嗎？ Do you want this tile?') + '</div></div>';
      else tip = '<div class="gt-tip">' + said(D, t) + '<small class="en q1">' + (t.ph === "turn" ? '等 ' + esc(t.nm[t.cur]) + '… Waiting…' : '看看有沒有人要… Anyone want it?') + '</small></div>';
      if(turn){ if(hw) bt += '<button type="button" class="mg-btn big primary" data-m="hu">自摸，胡！ Win!</button>'; bt += '<button type="button" class="mg-btn' + (hw ? "" : " primary") + '" data-m="dis"' + (my && sel.length === 1 ? "" : " disabled") + '>丟掉 Discard</button>'; }
      else if(o){ if(o.some(function(z){ return z.k === "hu"; })) bt += '<button type="button" class="mg-btn big primary" data-m="hu">胡！ Win!</button>'; if(V){ if(o.some(function(z){ return z.k === "set"; })) bt += pick ? '<button type="button" class="mg-btn primary" data-m="set"' + (sel.length === 2 ? "" : " disabled") + '>湊好了 Done</button>' : '<button type="button" class="mg-btn primary" data-m="pick">湊一組 Make a set</button>'; } else o.forEach(function(z, y){ if(z.k !== "hu") bt += '<button type="button" class="mg-btn mj-ob" data-m="take" data-q="' + y + '"><b>' + (z.k === "pon" ? "碰 Pong" : "吃 Chow") + '</b>' + sortH(D, z.ts).map(function(q){ return '<span class="mj-mini">' + tile(D, q).replace(/button/g, "span") + '</span>'; }).join("") + '</button>'; }); bt += '<button type="button" class="mg-btn" data-m="no">不要 No</button>'; }
      x.el.innerHTML = '<div class="mj pt-w' + (V ? ' vo' : '') + ' h' + t.hd + '">' + MG.Stage.plates(t, i, function(j){ return sit(D, t, j); }) + river(D, t) + MG.Stage.bar(t, i, sit(D, t, i, true), tip + tp) + (t.md[i].length ? '<div class="mj-mm">' + melds(D, t.md[i]) + '</div>' : '') + '<div class="pt-a">' + bt + '</div><div class="pt-h mj-h n' + (V ? "v" : "n") + '">' + h.map(function(q){ return tile(D, q, 'data-i="' + q + '"', sel.indexOf(q) >= 0 ? "on" : ""); }).join("") + (me.dr >= 0 && me.h.indexOf(me.dr) >= 0 ? tile(D, me.dr, 'data-i="' + me.dr + '"', "dr" + (sel.indexOf(me.dr) >= 0 ? " on" : "")) : "") + '</div><div class="lv-ft"><button type="button" class="mg-btn sm" data-m="help">規則 Rules</button></div></div>';
      size(); fit(x.el);
    }
    function click(e){
      var b = e.target.closest("[data-m]"), t = x.t, my = x.my(), i; function go(v, s){ if(x.act(v)) MG.beep(s || "pop"); sel = []; pick = false; render(); }
      if(b){ if(b.disabled) return; var m = b.dataset.m; if(m === "help"){ help(x); return; } if(!my) return; if(m === "ok") go({ k: "ok" }); else if(m === "hu") go({ k: "hu" }, "big"); else if(m === "dis") go({ k: "d", i: sel[0] }); else if(m === "no") go({ k: "no" }); else if(m === "pick"){ pick = true; sel = []; render(); } else if(m === "take"){ var z = x.me.o[Number(b.dataset.q)]; go(z, "slam"); }
        else if(m === "set"){ if(same3(true, D[sel[0]].y, D[sel[1]].y, D[t.lt.i].y)){ var w = D[t.lt.i].w; go({ k: "set", ts: sel.slice() }, "slam"); if(!x.tut) try{ MG.speak(w.w, {}); }catch(_e){} } else { MG.beep("bad"); if(++wrong >= 2){ MG.toast("這次不對，下次再試！ Not a set. Try again next time!", 3000); go({ k: "no" }); } else { MG.toast("這 3 張不是同一個生詞的 3 種牌，再看看！ These 3 tiles do not make a set. Try again!", 3500); sel = []; render(); } } } return; }
      if((b = e.target.closest(".mj-h [data-i]"))){ if(!my) return; i = Number(b.dataset.i); if(pick){ var q = sel.indexOf(i); if(q >= 0) sel.splice(q, 1); else { sel.push(i); if(sel.length > 2) sel.shift(); } } else if(t.ph === "turn"){ sel = sel[0] === i ? [] : [i]; } else return; MG.beep("pop"); render(); }
    }
    return { render: render, click: click, stop: function(){ window.removeEventListener("resize", again); } };
  }
  function help(x){
    var V = x.P.ver !== "num", m = (x.C.hand - 1) / 3;
    MG.dialog('<h3>麻將怎麼玩 How to play</h3><ul class="rm-hp"><li>湊成 <b>' + m + ' 組＋1 對</b>就贏了（胡）。<br><small>Make ' + m + ' sets and 1 pair to win.</small></li>' + (V ? '<li>一組：同一個生詞的 3 種牌（詞語、讀音、翻譯、圖片）。一對：同一個生詞的 2 種牌。<br><small>A set = 3 different kinds of tiles for the same word. A pair = 2 different kinds for the same word.</small></li><li>別人丟的牌如果能湊成一組，可以拿。<br><small>You can take a discarded tile if it makes a set.</small></li>' : '<li>一組：3 張一樣的牌，或同一種花色連號 3 張（一二三萬）。一對：2 張一樣的牌。<br><small>A set = 3 of the same tile, or 3 in a row in one suit. A pair = 2 of the same tile.</small></li><li>碰：拿別人丟的牌湊成 3 張一樣的。吃：拿上一個人丟的牌湊成連號。<br><small>Pong: take any discard to make 3 of a kind. Chow: take the previous player\'s discard to make 3 in a row.</small></li>') +
      '<li>輪到你的時候會抽一張牌，然後丟掉一張。<br><small>On your turn, you draw a tile, then discard one.</small></li><li>自己抽到最後一張（自摸），其他三個人都要給點數；用別人丟的牌胡，只有那個人給。<br><small>If you draw the winning tile yourself, all three players pay. If you win on a discard, only that player pays.</small></li></ul><div class="mg-row end"><button class="mg-btn" data-close>關閉 Close</button></div>');
  }
  function host(P, C, t){ var D = deck(P, t.sd, t.hd); return '<div class="mj' + (t.V ? ' vo' : '') + '">' + (t.ph === "show" ? no(t) + result(D, t, -1) : MG.Stage.plates(t, -1, function(i){ return sit(D, t, i); }) + river(D, t) + '<div class="gt-tip">' + said(D, t) + '</div>') + '</div>'; }
  MG.TG.mj = {
    id: "mj", title: "麻將 Mahjong", need: 7, info: { e: "🀄", img: "mj/menu.jpg", t: "麻將", d: "湊滿幾組加一對就胡；有生詞版和萬筒條原版" }, defaults: { ver: "vocab", hand: 10, hands: 2, sec: 30, min: 20, lv: "mid", hint: true, music: "relax" }, words: function(c){ return conf(c).ver !== "num"; }, min: 4, max: 4, fill: 4, away: 3,
    setup: function(c, seg){ c = conf(c); return '<div class="mg-opt"><label>版本</label><div>' + seg("mj.ver", c.ver, [["vocab", "生詞版"], ["num", "原版（萬筒條）"]]) + '<div class="note" style="margin-top:4px;">' + (c.ver === "num" ? '萬、筒、條、東南西北中發白，可以吃、碰、胡、自摸。沒有花牌和槓。' : '每個生詞有詞語、讀音、翻譯、圖片牌，同一個生詞的 3 種牌湊成一組。出題範圍要有 7 個以上的詞，最好 10 個。') + '</div></div>' +
      '<label>手牌</label><div>' + seg("mj.hand", c.hand, [[7, "7 張（很快）"], [10, "10 張"], [13, "13 張"], [16, "16 張（台灣）"]]) + '<div class="note" style="margin-top:4px;">要湊 ' + (c.hand - 1) / 3 + ' 組加 1 對。</div></div><label>打幾盤</label>' + seg("mj.hands", c.hands, [[1, "1 盤"], [2, "2 盤"], [4, "4 盤"], [8, "8 盤"]]) + '<label>每次幾秒</label>' + seg("mj.sec", c.sec, [[20, "20 秒"], [30, "30 秒"], [45, "45 秒"], [60, "60 秒"], [0, "不限時"]]) + '<label>一局最多</label>' + seg("mj.min", c.min, [[10, "10 分鐘"], [20, "20 分鐘"], [30, "30 分鐘"], [0, "不限"]]) + '<label>電腦玩家</label><div>' + seg("mj.lv", c.lv, [["easy", "簡單"], ["mid", "普通"], ["hard", "厲害"]]) + '</div>' + (c.ver === "num" ? '<label>聽牌提示</label>' + seg("mj.hint", c.hint ? "1" : "0", [["1", "告訴學生在等哪張"], ["0", "只說差一張"]]) : '') +
      '<div class="note" style="margin-top:6px;">固定 4 個人一桌，人多會自動分桌，不夠的位子用電腦補。胡牌拿 3 點加上台數（自摸、門清' + (c.ver === "num" ? '、碰碰胡、清一色…' : '') + '各有加點）；自摸三個人都付，用別人丟的牌胡就由那個人付。全部打完比點數，名次分數：100、60、40、20。時間到會打完這一盤再結束。老師的畫面投影桌上的牌，看不到手牌，要一直開著。</div></div>'; },
    conf: conf, summary: summary, prep: prep, init: init, act: act, wait: wait, late: late, bot: bot, pub: pub, priv: priv, over: over, host: host, ui: ui, fit: fit, deck: deck, wins: wins, waits: waits
  };
})();
