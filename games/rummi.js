/* 曼米中文 · 拉密 Rummi（牌桌底層在 table.js）
   num 原版：1～13、四種顏色各兩套＋兩張小丑。同數字不同顏色 3～4 張，或同顏色連號 3 張以上；第一次出牌要滿 30 分（可以關掉）。
   vocab 生詞版：每個生詞有 詞語／讀音／翻譯／圖片 牌，各兩張。同一個生詞、不同種類的牌 2～4 張一組。
   兩種都可以拆開桌上的牌重新組合，最後桌上每一組都要合規則。不出牌就抽一張。先出完的人贏。
   牌用編號代表，內容由牌局的種子推算（deck）。 */
(function(){
  var MG = window.MG, esc = MG.esc, KN = { w: "詞", p: "音", t: "譯", i: "圖" }, SH = ["●", "◆", "▲", "■"], cache = {}, cN = 0;
  function conf(c){ c = c || {}; return { ver: c.ver === "num" ? "num" : "vocab", hand: Number(c.hand) || 11, open: c.open == null ? 30 : Number(c.open), sec: c.sec == null ? 90 : Number(c.sec), min: c.min == null ? 15 : Number(c.min), bots: Number(c.bots) || 2, lv: c.lv || "mid", tables: Number(c.tables) || 0 }; }
  function summary(c){ c = conf(c); return "拉密 Rummi・" + (c.ver === "num" ? "原版 Numbers" : "生詞版 Vocabulary") + "・手牌 " + c.hand + " 張 tiles・" + (c.sec ? "每次 " + c.sec + " 秒 sec" : "不限時 No time limit") + (c.min ? "・最多 " + c.min + " 分鐘 min" : ""); }
  function prep(cfg){ var c = conf(cfg.rummi); if(c.ver !== "num" && !MG.Table.enough(MG.Stage.noEmoji(cfg.words), cfg.lang)) c.ver = "num"; return { ver: c.ver, lang: cfg.lang, id: ++cN, words: c.ver === "num" ? [] : MG.withPhon(MG.Stage.noEmoji(cfg.words), cfg.phon) }; }
  function norm(s){ return String(s || "").toLowerCase().replace(/\s+/g, ""); }
  function deck(P, sd, n){
    var key = P.id + "|" + sd + "|" + n, d = [], i, c, k; if(cache[key]) return cache[key];
    if(P.ver === "num"){ for(k = 0; k < 2; k++) for(c = 0; c < 4; c++) for(i = 1; i <= 13; i++) d.push({ c: c, n: i }); }
    else {
      var seen = {}, used = 0, max = [0, 7, 7, 8, 9][n] || 9, sets = [];
      MG.shuffle(P.words, MG.rng(sd)).forEach(function(w){   // 讀音、翻譯或圖片一樣的詞不要一起出現
        if(used >= max) return; var fs = ["w", "p", "t", "i"].map(function(k){ return { k: k, v: k === "t" ? MG.trOf(w, P.lang) : MG.sideText(w, k, P.lang) }; }).filter(function(x){ return x.v; });
        if(fs.length < 3 || fs.some(function(x){ return seen[x.k + norm(x.v)]; })) return; fs.forEach(function(x){ seen[x.k + norm(x.v)] = 1; sets.push({ g: used, k: x.k, v: x.v, w: w }); }); used++;
      });
      k = sets.length ? Math.max(2, Math.ceil((n * 14 + 16) / sets.length)) : 0; for(i = 0; i < k; i++) d = d.concat(sets);
    }
    if(d.length){ d.push({ j: 1 }); d.push({ j: 1 }); } return (cache[key] = d);
  }
  // 一組牌合不合規則：{ ok, pts, ord:排好的順序 }
  function check(D, ids){
    var j = [], t = [], m = ids.length, bad = { ok: false, pts: 0, ord: ids }; ids.forEach(function(i){ (D[i].j ? j : t).push(i); }); if(!t.length || m < (D[t[0]].k ? 2 : 3)) return bad;
    if(D[t[0]].k){ var ks = {}; if(m > 4 || t.some(function(i){ if(D[i].g !== D[t[0]].g || ks[D[i].k]) return true; ks[D[i].k] = 1; return false; })) return bad; t.sort(function(a, b){ return "wpti".indexOf(D[a].k) - "wpti".indexOf(D[b].k); }); return { ok: true, pts: m, ord: t.concat(j) }; }
    var cs = {}, same = t.every(function(i){ return D[i].n === D[t[0]].n; });
    if(same && m <= 4){ if(!t.some(function(i){ if(cs[D[i].c]) return true; cs[D[i].c] = 1; return false; })) return { ok: true, pts: D[t[0]].n * m, ord: t.sort(function(a, b){ return D[a].c - D[b].c; }).concat(j) }; }
    if(t.some(function(i){ return D[i].c !== D[t[0]].c; }) || m > 13) return bad; t.sort(function(a, b){ return D[a].n - D[b].n; });
    var ord = [t[0]], js = j.slice(), a = D[t[0]].n, b = a, q; for(q = 1; q < t.length; q++){ var gap = D[t[q]].n - b - 1; if(gap < 0 || gap > js.length) return bad; while(gap--) ord.push(js.shift()); ord.push(t[q]); b = D[t[q]].n; }
    while(js.length){ if(b < 13){ b++; ord.push(js.shift()); } else if(a > 1){ a--; ord.unshift(js.shift()); } else return bad; }
    return { ok: true, pts: (a + b) * (b - a + 1) / 2, ord: ord };
  }
  function init(P, C, n){
    var sd = MG.newSeed() % 1000000, D = deck(P, sd, n), pile = MG.shuffle(D.map(function(_, i){ return i; })), h = [], i, hn = Math.min(C.hand, Math.floor((D.length - 8) / n)); for(i = 0; i < n; i++) h.push(pile.splice(0, Math.max(3, hn)));
    return { n: n, sd: sd, pile: pile, h: h, bd: [], op: h.map(function(){ return 0; }), cur: Math.floor(Math.random() * n), tn: 1, pass: 0, nw: [], lg: null, win: -1 };
  }
  function next(st){ st.cur = (st.cur + 1) % st.n; st.tn++; }
  function act(P, C, st, i, v){
    var D = deck(P, st.sd, st.n), h = st.h[i]; if(i !== st.cur || st.win >= 0) return false;
    if(v.k === "d"){ if(st.pile.length){ h.push(st.pile.shift()); st.pass = 0; st.lg = { s: i, a: "d" }; } else { st.pass++; st.lg = { s: i, a: "x" }; } st.nw = []; next(st); return true; }
    if(v.k !== "p" || !Array.isArray(v.b)) return false;
    var old = {}, seen = {}, add = [], ok = true, pts = 0, nOld = 0, bd = []; st.bd.forEach(function(s){ s.forEach(function(x){ old[x] = 1; nOld++; }); });
    v.b.forEach(function(s){ if(!Array.isArray(s)){ ok = false; return; } if(!s.length) return; if(s.some(function(x){ return !D[x] || seen[x]; })){ ok = false; return; } s.forEach(function(x){ seen[x] = 1; if(old[x]) nOld--; else if(h.indexOf(x) >= 0) add.push(x); else ok = false; }); var r = ok && check(D, s); if(!r || !r.ok){ ok = false; return; } if(s.every(function(x){ return !old[x]; })) pts += r.pts; else if(!st.op[i] && need(P, C) && !st.bd.some(function(o){ return o.slice().sort().join() === s.slice().sort().join(); })) ok = false; bd.push(r.ord); });
    if(!ok || nOld !== 0 || !add.length || (!st.op[i] && pts < need(P, C))) return false;
    st.bd = bd; st.op[i] = 1; st.h[i] = h.filter(function(x){ return add.indexOf(x) < 0; }); st.nw = add; st.pass = 0; st.lg = { s: i, a: "p", n: add.length }; if(!st.h[i].length) st.win = i; else next(st); return true;
  }
  function need(P, C){ return P.ver === "num" ? C.open : 0; }
  function worth(D, h){ return h.reduce(function(a, i){ return a + (D[i].j ? (D[0].k ? 5 : 30) : D[i].n || 1); }, 0); }
  function over(P, st){
    if(st.win < 0 && !st.stop && st.pass < st.n) return null; var D = deck(P, st.sd, st.n), v = st.h.map(function(h){ return worth(D, h); }), S = [100, 60, 40, 20];
    return st.h.map(function(h, i){ var r = v.filter(function(x){ return x < v[i]; }).length; return { s: S[r], j: h.length ? "第 " + (r + 1) + " 名・剩 " + h.length + " 張" + (D[0].k ? "" : "（" + v[i] + " 分）") : "第 1 名・出完了！" }; });
  }
  // ---------- 電腦：先湊手牌，再接桌上的牌，最後從桌上借一張 ----------
  function melds(D, h){
    var out = [], by = {}, i, j, k; h.forEach(function(x){ var t = D[x]; if(t.j) return; var q = t.k ? "g" + t.g : "n" + t.n; by[q] = by[q] || {}; by[q][t.k || t.c] = x; });
    Object.keys(by).forEach(function(q){ var a = Object.keys(by[q]).map(function(z){ return by[q][z]; }); if(a.length >= (D[0].k ? 2 : 3)) out.push(a); if(D[0].k && a.length === 3) for(i = 0; i < 3; i++) out.push(a.filter(function(_, z){ return z !== i; })); if(a.length === 4) for(i = 0; i < 4; i++) out.push(a.filter(function(_, z){ return z !== i; })); });
    if(!D[0].k) for(k = 0; k < 4; k++){ var at = {}; h.forEach(function(x){ if(!D[x].j && D[x].c === k) at[D[x].n] = x; }); for(i = 1; i <= 11; i++){ var run = []; for(j = i; j <= 13 && at[j] != null; j++){ run.push(at[j]); if(run.length >= 3) out.push(run.slice()); } } }
    return out;
  }
  function bot(P, C, st, i){
    var D = deck(P, st.sd, st.n), h = st.h[i].slice(), bd = st.bd.map(function(s){ return s.slice(); }), miss = { easy: 0.45, mid: 0.15, hard: 0 }[C.lv] || 0, used = 0, pts = 0, nd = st.op[i] ? 0 : need(P, C), jk = h.filter(function(x){ return D[x].j; });
    function take(s){ s.forEach(function(x){ var q = h.indexOf(x); if(q >= 0){ h.splice(q, 1); used++; } }); }
    while(true){ var l = melds(D, h).map(function(s){ return { s: s, p: check(D, s).pts + s.length * 3 }; }).sort(function(a, b){ return b.p - a.p; }); if(!l.length || (!nd && Math.random() < miss)) break; bd.push(l[0].s); pts += check(D, l[0].s).pts; take(l[0].s); }
    if(jk.length && (pts < nd || h.length <= 6)){ var jj = h.filter(function(x){ return D[x].j; })[0], best = null; if(jj != null) h.forEach(function(a, p){ h.slice(p + 1).forEach(function(b){ if(a === jj || b === jj) return; var r = check(D, [a, b, jj]); if(r.ok && (!best || r.pts > best.p)) best = { s: [a, b, jj], p: r.pts }; }); }); if(best){ bd.push(best.s); pts += best.p; take(best.s); } }
    if(pts < nd) return { k: "d" };
    if(!nd || pts){
      h.slice().forEach(function(x){ if(D[x].j && h.length > 1) return; if(Math.random() < miss) return; for(var q = nd ? bd.length : 0; q < bd.length; q++) if(check(D, bd[q].concat(x)).ok){ bd[q].push(x); take([x]); return; } });
      if(!nd && Math.random() >= miss * 2) for(var g = 0; g < 4; g++){ var hit = null; h.some(function(a, p){ return h.slice(p + 1).some(function(b){ return bd.some(function(s, q){ if(s.length < (D[0].k ? 3 : 4)) return false; return s.some(function(x){ if(D[x].j) return false; var rest = s.filter(function(y){ return y !== x; }); if(check(D, [a, b, x]).ok && check(D, rest).ok){ hit = { q: q, rest: rest, s: [a, b, x] }; return true; } return false; }); }); }); }); if(!hit) break; bd[hit.q] = hit.rest; bd.push(hit.s); take(hit.s); }
    }
    return used ? { k: "p", b: bd } : { k: "d" };
  }

  // ---------- 畫面 ----------
  function tile(D, i, attr, cls){
    var t = D[i]; if(t.j) return '<button type="button" class="rm-t jk ' + (D[0].k ? "v " : "") + (cls || "") + '" ' + attr + '><img src="joker/smile.jpg" alt="小丑" draggable="false"></button>';
    if(!t.k) return '<button type="button" class="rm-t c' + t.c + ' ' + (cls || "") + '" ' + attr + '><b>' + t.n + '</b><i>' + SH[t.c] + '</i></button>';
    return '<button type="button" class="rm-t v ' + (cls || "") + '" ' + attr + '><em class="k-' + t.k + '">' + KN[t.k] + '</em><span class="tx">' + (t.k === "i" ? MG.picHtml(t.v) : '<span class="jf">' + (t.k === "p" ? t.v.split(/\s+/).map(function(x){ return '<s>' + esc(x) + '</s>'; }).join(" ") : esc(t.v)) + '</span>') + '</span></button>';
  }
  function fit(el){ MG.$$(".rm-t .jf", el).forEach(function(x){ var b = x.parentNode, w = b.clientWidth, z = Math.min(w * 0.42, 30); if(!w) return; for(x.style.fontSize = z + "px"; z > 7 && (x.scrollWidth > w + 1 || x.offsetWidth > w + 1 || x.offsetHeight > b.clientHeight + 1); ){ z *= 0.92; x.style.fontSize = z + "px"; } }); }
  function board(D, t){ return t.bd.length ? '<div class="rm-bd">' + t.bd.map(function(s){ return '<div class="rm-s">' + s.map(function(i){ return tile(D, i, 'tabindex="-1"', t.nw.indexOf(i) >= 0 ? "nw" : ""); }).join("") + '</div>'; }).join("") + '</div>' : '<div class="rm-em">桌上還沒有牌 No tiles on the table yet</div>'; }
  function sub(t){ return function(i){ return t.hn[i] + " 張" + (t.op[i] || !t.need ? "" : "・還沒開始出牌"); }; }
  function said(t){ var l = t.lg; if(!l) return ""; var n = '<b>' + esc(t.nm[l.s]) + '</b> '; return l.a === "p" ? n + '出了 ' + l.n + ' 張牌 played ' + l.n : l.a === "d" ? n + '抽了一張牌 drew a tile' : n + '沒有牌可以抽 passed'; }

  function ui(x){
    var b = null, sel = [], kb = "", ek = "", sort = 0, wrong = 0, drag = null, badSet = -1, D;
    function hand(){ var on = {}; b.forEach(function(s){ s.forEach(function(i){ on[i] = 1; }); }); return x.me.h.filter(function(i){ return !on[i]; }); }
    function mineNew(){ var h = {}; x.me.h.forEach(function(i){ h[i] = 1; }); return h; }
    function sorted(h){ var v = !!D[0].k; return h.slice().sort(function(a, c){ a = D[a]; c = D[c]; if(a.j || c.j) return (a.j ? 1 : 0) - (c.j ? 1 : 0); if(v) return sort % 2 ? 0 : "wpti".indexOf(a.k) - "wpti".indexOf(c.k); return sort % 2 ? a.n - c.n || a.c - c.c : a.c - c.c || a.n - c.n; }); }
    function changed(){ return hand().length < x.me.h.length; }
    function render(){
      var t = x.t; D = deck(x.P, t.sd, t.n); var key = t.k + JSON.stringify(t.bd), my = x.my(), nd = t.need && !t.op[x.me.p]; if(key !== kb || !b){ if(b) MG.Stage.fx("tile"); kb = key; b = t.bd.map(function(s){ return s.slice(); }); sel = []; wrong = 0; badSet = -1; }
      var h = sorted(hand()), mn = mineNew(), turn = t.w.indexOf(x.me.p) >= 0, chg = changed(), pts = 0;
      if(nd) b.forEach(function(s){ if(s.every(function(i){ return mn[i]; })) pts += check(D, s).pts; });
      var ob = x.el.querySelector(".rm-tb"), top = ob ? ob.scrollTop : 0, end = !turn && t.nw.length; x.el.innerHTML = MG.Table.seatsHtml(t, x.me.p, sub(t)) + '<div class="rm-msg' + (turn ? " me" : "") + '">' + (turn ? '<b>換你了！ Your turn!</b>' + (nd ? '　第一次出牌要滿 ' + t.need + ' 分' + (pts ? '，現在 <b>' + pts + '</b> 分' : '') + '<span class="en">First play must total ' + t.need + '+</span>' : '') : said(t) || (t.w.length ? '等 ' + esc(t.nm[t.w[0]]) + '…' : '準備開始… Get ready…')) + '<span class="pl">牌堆 Pile ' + t.pile + '</span></div>' +
        '<div class="rm-tb" data-drop="new">' + (b.length ? '<div class="rm-bd">' + b.map(function(s, q){ if(!s.length) return ""; var r = check(D, s), nw = s.some(function(i){ return mn[i]; }), cls = !my ? "" : !D[0].k ? (r.ok ? (nw ? " ok" : "") : " no") : q === badSet ? " no" : s.length < 2 ? " few" : ""; return '<div class="rm-s' + cls + '" data-drop="' + q + '">' + (r.ok && !D[0].k ? r.ord : s).map(function(i){ return tile(D, i, 'data-i="' + i + '"', (sel.indexOf(i) >= 0 ? "on" : "") + (mn[i] || (!turn && t.nw.indexOf(i) >= 0) ? " nw" : "")); }).join("") + (my && sel.length && !s.some(function(i){ return sel.indexOf(i) >= 0; }) ? '<button type="button" class="rm-add" data-r="to" data-q="' + q + '" aria-label="放到這一組">＋</button>' : '') + '</div>'; }).join("") + '</div>' : '<div class="rm-em">' + (my ? '選 ' + (D[0].k ? 2 : 3) + ' 張以上的牌，按「放成一組」<br>Choose ' + (D[0].k ? 2 : 3) + ' or more tiles, then tap “Make a set”' : '桌上還沒有牌 No tiles on the table yet') + '</div>') + '</div>' +
        (turn ? '<div class="rm-bt"><button type="button" class="mg-btn" data-r="new"' + (my && sel.length ? "" : " disabled") + '>放成一組 Make a set</button>' + (sel.some(function(i){ return mn[i] && h.indexOf(i) < 0; }) ? '<button type="button" class="mg-btn" data-r="back">收回 Take back</button>' : '') + '<button type="button" class="mg-btn" data-r="undo"' + (my && JSON.stringify(b) !== JSON.stringify(t.bd) ? "" : " disabled") + '>全部復原 Undo</button>' + (chg ? '<button type="button" class="mg-btn primary" data-r="done"' + (my ? "" : " disabled") + '>出牌 Done</button>' : '<button type="button" class="mg-btn primary" data-r="draw"' + (my ? "" : " disabled") + '>' + (t.pile ? '抽一張 Draw' : '跳過 Pass') + '</button>') + '</div>' : '') +
        '<div class="rm-hh"><b>你的牌 Tiles ' + h.length + '</b><button type="button" class="mg-btn sm" data-r="sort">' + "排序 Sort" + '</button><button type="button" class="mg-btn sm" data-r="help">規則 Rules</button></div><div class="rm-hd" data-drop="hand">' + h.map(function(i){ return tile(D, i, 'data-i="' + i + '"', (sel.indexOf(i) >= 0 ? "on" : "") + (x.me.dr === i ? " dr" : "")); }).join("") + '</div>'; fit(x.el);
      ob = x.el.querySelector(".rm-tb"); ob.scrollTop = top; if(end && key !== ek){ ek = key; var l = ob.querySelectorAll(".nw"); if(l.length){ var y = l[l.length - 1].getBoundingClientRect().bottom - ob.getBoundingClientRect().bottom; if(y > 0) ob.scrollTop += y + 8; } }
    }
    function move(q){ if(q === "new" && !sel.length) return; b = b.map(function(s){ return s.filter(function(i){ return sel.indexOf(i) < 0; }); }); if(q === "new") b.push(sel.slice()); else if(q !== "hand") b[q] = b[q].concat(sel); b = b.filter(function(s){ return s.length; }); sel = []; badSet = -1; MG.beep("chip"); render(); }
    function done(auto){
      var t = x.t, mn = mineNew(), bad = -1, pts = 0, nd = t.need && !t.op[x.me.p]; b.forEach(function(s, q){ var r = check(D, s); if(!r.ok && bad < 0) bad = q; if(s.every(function(i){ return mn[i]; })) pts += r.pts; });
      if(bad < 0 && nd && b.some(function(s){ return s.some(function(i){ return mn[i]; }) && !s.every(function(i){ return mn[i]; }); })){ if(!auto) MG.toast("第一次出牌只能用自己的牌 Your first play must use only your own tiles", 3500); return false; }
      if(bad < 0 && nd && pts < t.need){ if(!auto) MG.toast("要滿 " + t.need + " 分，現在 " + pts + " 分 You need " + t.need + " points", 3500); return false; }
      if(bad >= 0){
        if(auto) return false; MG.beep("bad"); badSet = bad; if(D[0].k && ++wrong >= 3){ MG.toast("錯三次了，這次抽一張牌 3 mistakes: draw a tile", 3500); b = t.bd.map(function(s){ return s.slice(); }); x.act({ k: "d" }); render(); return true; }
        render(); MG.toast(D[0].k ? "紅色這一組不對，再看看！ The red set is wrong. Try again!（" + wrong + "/3）" : "紅色的組不合規則 The red set is not valid", 3500); return false;
      }
      var ws = []; if(D[0].k) b.forEach(function(s){ if(s.some(function(i){ return mn[i]; })) s.some(function(i){ if(D[i].w){ ws.push(D[i].w.w); return true; } return false; }); });
      x.act({ k: "p", b: b }); MG.beep("slam"); if(ws.length && !auto) try{ MG.speak(ws.join("，"), {}); }catch(e){} render(); return true;
    }
    function click(e){
      var r = e.target.closest("[data-r]"), i; if(!b) return;
      if(r){ if(r.disabled) return; var a = r.dataset.r; if(a === "sort"){ sort++; render(); } else if(a === "help") help(x); else if(!x.my()) return; else if(a === "new") move("new"); else if(a === "to") move(Number(r.dataset.q)); else if(a === "back"){ var mn = mineNew(); sel = sel.filter(function(z){ return mn[z]; }); move("hand"); } else if(a === "undo"){ b = x.t.bd.map(function(s){ return s.slice(); }); sel = []; badSet = -1; render(); } else if(a === "draw"){ MG.beep("shuffle"); x.act({ k: "d" }); render(); } else if(a === "done") done(false); return; }
      if((r = e.target.closest("[data-i]"))){ if(!x.my()) return; i = Number(r.dataset.i); var q = sel.indexOf(i); if(q < 0 && x.t.need && !x.t.op[x.me.p] && x.me.h.indexOf(i) < 0){ MG.toast("第一次出牌只能用自己的牌 Your first play must use only your own tiles", 3000); return; } if(q >= 0) sel.splice(q, 1); else sel.push(i); MG.beep("pop"); render(); }
    }
    // 滑鼠可以直接拖牌（手機用點的，才不會跟捲動打架）
    function md(e){ var r = e.button === 0 && e.target.closest && e.target.closest("[data-i]"); if(!r || !x.t || !x.me || !x.my() || touch > Date.now() - 900) return; drag = { i: Number(r.dataset.i), x: e.clientX, y: e.clientY, g: null, el: r }; }
    function mm(e){ if(!drag) return; if(!drag.g){ if(Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) < 9) return; if(x.t.need && !x.t.op[x.me.p] && x.me.h.indexOf(drag.i) < 0){ drag = null; return; } if(sel.indexOf(drag.i) < 0) sel.push(drag.i); drag.g = drag.el.cloneNode(true); drag.g.className += " ghost"; drag.g.style.width = drag.el.offsetWidth + "px"; document.body.appendChild(drag.g); } drag.g.style.left = e.clientX - drag.el.offsetWidth / 2 + "px"; drag.g.style.top = e.clientY - drag.el.offsetHeight / 2 + "px"; e.preventDefault(); }
    function mu(e){ var d = drag; drag = null; if(!d || !d.g) return; d.g.parentNode.removeChild(d.g); eat = Date.now(); var o = document.elementFromPoint(e.clientX, e.clientY), z = o && o.closest && o.closest("[data-drop]"); if(!z || !x.my()){ sel = []; render(); return; } var q = z.dataset.drop; if(q === "hand"){ var mn = mineNew(); sel = sel.filter(function(i){ return mn[i]; }); } if(q !== "new" && q !== "hand") q = Number(q); if(typeof q === "number" && b[q].indexOf(d.i) >= 0){ sel = []; render(); return; } move(q); }
    var touch = 0, eat = 0; function ts(){ touch = Date.now(); } function cap(e){ if(Date.now() - eat < 60){ e.stopPropagation(); e.preventDefault(); } }
    x.el.addEventListener("touchstart", ts, { passive: true }); x.el.addEventListener("mousedown", md); window.addEventListener("mousemove", mm); window.addEventListener("mouseup", mu); x.el.addEventListener("click", cap, true);
    return { render: render, click: click, tick: function(v){ if(v <= 1 && b && x.my() && changed()) done(true); }, stop: function(){ window.removeEventListener("mousemove", mm); window.removeEventListener("mouseup", mu); } };
  }
  function help(x){
    var v = x.P.ver !== "num";
    MG.dialog('<h3>拉密怎麼玩 How to play</h3><ul class="rm-hp">' + (v ? '<li>把<b>同一個生詞</b>的牌放在一起：詞語、讀音、翻譯、圖片，2～4 張一組。<br><small>Put tiles of the same word together: word, sound, meaning, picture. 2 to 4 tiles make a set.</small></li>' : '<li>一組要 3 張以上：<b>同數字、不同顏色</b>，或<b>同顏色、連號</b>。<br><small>A set has 3+ tiles: same number in different colors, or a run in one color.</small></li>' + (x.t.need ? '<li>第一次出牌只能用自己的牌，加起來要 ' + x.t.need + ' 分以上。<br><small>Your first play must use only your own tiles and total ' + x.t.need + '+.</small></li>' : '')) +
      '<li>你可以拆開桌上的牌，重新組合。最後每一組都要對。<br><small>You can take sets on the table apart and rearrange them. Every set must be valid at the end.</small></li><li>小丑可以代替任何牌。<br><small>A joker can be any tile.</small></li><li>不能出牌就抽一張。先出完的人贏！<br><small>Can\'t play? Draw a tile. The first to use all tiles wins!</small></li></ul><div class="mg-row end"><button class="mg-btn" data-close>關閉 Close</button></div>');
  }
  MG.TG.rummi = {
    id: "rummi", title: "拉密 Rummi", need: 6, info: { e: "🀱", img: "rummi/menu.jpg", t: "拉密", d: "湊牌組、重新組合桌上的牌，先出完的贏；有生詞版和原版" }, defaults: { ver: "vocab", hand: 11, open: 30, sec: 90, min: 15, bots: 2, lv: "mid", tables: 0, music: "relax" }, words: function(c){ return conf(c).ver !== "num"; },
    setup: function(c, seg){
      c = conf(c); return '<div class="mg-opt"><label>版本</label><div>' + seg("rummi.ver", c.ver, [["vocab", "生詞版"], ["num", "原版（數字）"]]) + '<div class="note" style="margin-top:4px;">' + (c.ver === "num" ? '1～13、四種顏色。同數字不同顏色，或同顏色連號，3 張以上一組。' : '每個生詞有詞語、讀音、翻譯、圖片牌，同一個生詞 2～4 張一組。出題範圍最好有 8 個以上的詞。') + '</div></div>' +
        '<label>手牌</label>' + seg("rummi.hand", c.hand, [[8, "8 張（快）"], [11, "11 張"], [14, "14 張（標準）"]]) + (c.ver === "num" ? '<label>第一次出牌</label>' + seg("rummi.open", c.open, [[30, "要滿 30 分（標準）"], [15, "15 分"], [0, "不限"]]) : '') +
        '<label>每次幾秒</label>' + seg("rummi.sec", c.sec, [[45, "45 秒"], [60, "60 秒"], [90, "90 秒"], [120, "2 分鐘"], [0, "不限時"]]) + '<label>一局最多</label>' + seg("rummi.min", c.min, [[10, "10 分鐘"], [15, "15 分鐘"], [20, "20 分鐘"], [30, "30 分鐘"], [0, "不限"]]) +
        '<label>電腦玩家</label><div>' + seg("rummi.lv", c.lv, [["easy", "簡單"], ["mid", "普通"], ["hard", "厲害"]]) + '</div><label>一個人玩時</label>' + seg("rummi.bots", c.bots, [[1, "1 個電腦"], [2, "2 個電腦"], [3, "3 個電腦"]]) +
        '<div class="note" style="margin-top:6px;">一桌 2～4 人，人多會自動分桌；不到 3 人時用電腦補。輪到的人可以出牌，也可以拆開桌上的牌重新組合，最後每一組都要對；不出牌就抽一張。先出完的人贏，時間到就比誰剩的牌最少。名次分數：100、60、40、20。離開的學生兩次沒動作，電腦會先幫他玩，回來按一下就接手。老師的畫面投影每一桌的牌，看不到手牌，要一直開著。</div></div>';
    }, min: 2, max: 4, fill: 3, conf: conf, summary: summary, prep: prep, init: init, act: act, bot: bot, fit: fit, ui: ui, deck: deck, check: check,
    wait: function(st, C){ return { k: "t" + st.tn, seats: [st.cur], sec: C.sec }; }, late: function(P, C, st, i){ act(P, C, st, i, { k: "d" }); },
    pub: function(st){ return { sd: st.sd, bd: st.bd, nw: st.nw, lg: st.lg, op: st.op, hn: st.h.map(function(h){ return h.length; }), pile: st.pile.length, need: st.need || 0, left: st.win >= 0 || st.stop || st.pass >= st.n ? st.h : null }; },
    priv: function(st, i){ return { h: st.h[i], dr: st.lg && st.lg.s === i && st.lg.a === "d" ? st.h[i][st.h[i].length - 1] : -1 }; },
    host: function(P, C, t){ return MG.Table.seatsHtml(t, -1, sub(t)) + (t.res ? '' : '<div class="rm-msg">' + said(t) + '<span class="pl">牌堆 Pile ' + t.pile + '</span></div>') + '<div class="rm-tb">' + board(deck(P, t.sd, t.n), t) + '</div>'; },
    endView: function(x){ return '<div class="rm-tb">' + board(deck(x.P, x.t.sd, x.t.n), x.t) + '</div>'; }
  };
  var M = MG.TG.rummi; M.over = function(st){ return over(M.P, st); };
  // over 需要牌的內容：prep／init 時記住
  M.prep = function(cfg){ M.P = prep(cfg); return M.P; }; M.init = function(P, C, n){ var st = init(P, C, n); st.need = need(P, C); return st; };
})();
