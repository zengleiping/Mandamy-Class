/* 曼米中文 · 牌桌手感：手牌排成扇形（手指滑過去會一張一張浮起來）、拖牌出牌、別人出的牌從座位飛到桌上、補的牌從牌堆飛進手裡；
   還有 fit：不管手機多小，整張桌子都縮到一個畫面裡，不用上下捲。
   不改遊戲規則：拖牌放手以後，只是幫玩家按原本的牌、人、按鈕。學生畫面每次重畫後由這裡整理（MG.Table.student 呼叫 MG.Feel.on）。 */
(function(){
  var MG = window.MG, calm = false; try{ calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches; }catch(e){}
  // h 手牌那一排、c 一張牌、go 出牌按鈕、tb 桌面（放在這裡＝出牌）、pile 牌堆、land 桌上剛出的牌（mine：自己出的在別的地方）、near 手牌疊起來最少露出多少（0～1）、hr 排成兩排時第二排往下多少
  // send(紀錄, t) → [從哪裡, 到哪裡]：蓋著的牌在大家之間移動的時候飛一張牌背；both：兩邊同時飛（換手牌），自己的也要飛
  function st(i){ return '[data-seat="' + i + '"] .sa'; }
  var G = {
    love: { h: ".lv-h", c: "[data-c]", go: '[data-l="go"]', tb: ".pt-t", pile: ".lv-bk", land: ".lv-ev .pic", k: "play" },
    zam: { h: ".zm-h", c: "[data-c]", go: '[data-z="go"]', tb: ".pt-t", land: ".zm-tb .pc:last-child .kd", near: .31, k: "play" },
    fuji: { h: ".fj-h", c: "[data-c]", go: '[data-f="go"]', tb: ".fj-tb, .ses", land: '.ses [data-seat="@"] .kd', mine: ".fj-tb .fr .kd", k: "play", near: .36 },
    cuke: { h: ".fj-h", c: "[data-c]", go: '[data-f="go"]', tb: ".fj-tb, .ses", land: '.ses [data-seat="@"] .kd', mine: ".fj-tb .fr .kd", k: "play", near: .42 },
    boom: { h: ".bm-h", c: "[data-c]", go: '[data-b="play"]', tb: ".pt-t", pile: "[data-pile]", land: ".bm-tb .dc .kd", k: "play", near: .31, send: function(q){ return q.k === "draw" ? ["[data-pile]", st(q.a)] : null; } },
    roach: { h: ".rc-h", c: "[data-c]", go: '[data-a="go"]', tb: "", near: .34 },
    sgs: { h: ".sg-h:not(.show)", c: "[data-c]", go: '[data-a="play"],[data-a="resp"],[data-a="disc"],[data-go]', tb: ".sg-m", pile: ".sg-dk", near: .64, hr: 1.04, low: .42 },
    mj: { h: ".mj-h", c: "[data-i]", go: '[data-m="dis"]', tb: ".mj-rv", flat: 1, land: ".mj-rv .mj-t:last-child", k: "d", tk: "t" },
    tale: { h: ".ta-h", c: "[data-h]", go: '[data-b="go"]', tb: ".pt-t", flat: 1 },
    mine: { h: ".mi-h", c: "[data-c]", go: '[data-b="go"]', tb: ".mi-l.dp", cell: "[data-s],[data-g],[data-rk]", flat: 1, land: ".mi-c.last", k: "path", both: 1, send: function(q){ return q.k === "swap" ? [st(q.a), st(q.t)] : null; } },
    cc: { h: ".cc-t", c: ".cc-now", cell: "[data-s]", flat: 1, land: ".cc-tl.last", k: "put" },
    gem: { h: ".gb", c: "[data-g],[data-id]", go: '[data-b="buy"],[data-b="take"]', tb: ".gme", flat: 1, pick: 1 }
  };
  function tf(e, v){ e.style.webkitTransform = e.style.transform = v; }
  function tr(e, v){ e.style.webkitTransition = v.replace(/transform/g, "-webkit-transform"); e.style.transition = v; }
  function mid(r){ return [r.left + r.width / 2, r.top + r.height / 2]; }
  function rect(e){ var r = e && e.getBoundingClientRect(); return r && r.width ? r : null; }

  // 英文放到中文下面小一點的一行（提示），按鈕裡的英文變小
  var EN = /^([\s\S]*[\u3000-\u30ff\u3400-\u9fff\uff00-\uffef…])\s+((?:[+\u2212-]\d )?[A-Za-z][^\u3000-\u9fff\uff00-\uffef]*)$/;
  var HAN = "\u3400-\u9fff", N1 = new RegExp("([" + HAN + "]) (?=\\d)", "g"), N2 = new RegExp("(\\d) (?=[" + HAN + "])", "g"), N3 = new RegExp("[" + HAN + "] $"), N4 = new RegExp("^ [" + HAN + "]");
  // 「出 10 或更大的牌」：數字跟旁邊的中文不要分開在兩行
  function glue(b){
    var w = document.createTreeWalker(b, 4, null, false), n, v, s, q; while((n = w.nextNode())){ v = n.nodeValue; if(v.indexOf(" ") < 0) continue; s = v.replace(N1, "$1\u00a0").replace(N2, "$1\u00a0"); q = n.nextSibling; if(q && q.nodeType === 1 && N3.test(s) && /^\d/.test(q.textContent)) s = s.slice(0, -1) + "\u00a0"; q = n.previousSibling; if(q && q.nodeType === 1 && N4.test(s) && /\d$/.test(q.textContent)) s = "\u00a0" + s.slice(1); if(s !== v) n.nodeValue = s; }
  }
  function split(el){
    MG.$$(".mb .mtx, .lgs > div, .sg-dt p", el).forEach(glue);
    MG.$$(".pt-a", el).forEach(function(p){ var l = [].filter.call(p.children, function(c){ return c.offsetWidth; }); p.classList.toggle("b3", l.length === 3 && l.every(function(c){ return c.classList.contains("mg-btn"); })); });   // 剛好三個按鈕：直拿的時候排成一排
    MG.$$(".lv-tip, .zm-tip, .fj-tip, .rc-tip, .gt-tip, .gt-tip > small:not(.q1), .rm-msg, .mg-btn", el).forEach(function(b){
      if(b.querySelector(".fe-b, .fe-t")) return; var btn = b.classList.contains("mg-btn"), l = b.childNodes, n, m, s, i; for(i = l.length - 1; i >= 0; i--){ n = l[i]; if(n.nodeType !== 3) continue; m = EN.exec(n.nodeValue) || i && i === l.length - 1 && /^\s+[A-Z][^\u4e00-\u9fff]{2,}$/.test(n.nodeValue) && [0, "", n.nodeValue.replace(/^\s+/, "")]; if(!m) continue; s = document.createElement("span"); s.className = btn ? "fe-b" : "fe-t"; s.textContent = m[2].replace(/\s+$/, ""); n.nodeValue = m[1] + " "; b.insertBefore(s, n.nextSibling); }
    });
  }

  // 自己那一條提示的高度固定（CSS 的 min-height）：這次的字比較長，就把字縮小一點，下面的按鈕和牌才不會跳來跳去
  function tips(el){
    MG.$$(".mb", el).forEach(function(m){
      var t = m.querySelector(".mtx"), me = m.firstElementChild, y = t && t.style, cap, w, h, k, i, K = [.95, .9, .86]; if(!t || !t.offsetWidth) return; if(t.__k){ y.webkitTransform = y.transform = y.width = y.marginRight = y.marginBottom = y.webkitFlex = y.flex = y.webkitAlignSelf = y.alignSelf = ""; t.__k = 0; }
      cap = parseFloat(window.getComputedStyle(m).minHeight) || 0; if(!cap || m.offsetHeight <= cap + 1) return; y.webkitAlignSelf = y.alignSelf = "flex-start"; h = t.offsetHeight; if(h < m.offsetHeight - 16 || me.offsetHeight > h + 2){ y.webkitAlignSelf = y.alignSelf = ""; return; } w = t.offsetWidth; y.webkitTransformOrigin = y.transformOrigin = "0 0"; y.webkitFlex = y.flex = "none"; y.webkitAlignSelf = y.alignSelf = "flex-start"; t.__k = 1;
      for(i = 0; i < 3; i++){ k = K[i]; y.width = w / k + "px"; y.marginRight = w - w / k + "px"; y.marginBottom = "0"; h = t.offsetHeight; y.marginBottom = Math.ceil(h * k - h) + "px"; y.webkitTransform = y.transform = "scale(" + k + ")"; if(m.offsetHeight <= cap + 1) return; }
    });
  }

  // ---------- 一個畫面放得下 ----------  放不下就整張桌子等比例縮小（最小 .7），縮了就不再放大，免得忽大忽小；轉向或視窗改變才重新量。電腦的大螢幕反過來：整張桌子放大（最大 1.8），字和牌才不會縮在中間一小塊
  var MEM = {}; try{ MEM = JSON.parse(localStorage.getItem("mm_fit2") || "{}") || {}; }catch(e){}   // 記得上次（同樣的遊戲、人數、螢幕）縮到多小：下次一開始就用一樣的大小，不會玩到一半忽然變小
  function keep(k, v){ if(Object.keys(MEM).length > 60) MEM = {}; MEM[k] = v; try{ localStorage.setItem("mm_fit2", JSON.stringify(MEM)); }catch(e){} }
  function fitter(root, x, id){
    var s = 1, top = 1, av = 0, w0 = 0, ml = 0, vw = 0, vh = 0, kind = "", loose = 0, lim = 9, nm = "", y = root.style, doc = document.documentElement, MIN = x.tut ? .58 : .7;
    function pad(){ var c = window.getComputedStyle(root.parentNode); return (parseFloat(c.paddingTop) || 0) + (parseFloat(c.paddingBottom) || 0); }
    function room(){ return x.tut ? root.parentNode.clientHeight - pad() : Math.max(200, window.innerHeight - Math.max(0, root.getBoundingClientRect().top + window.pageYOffset)); }
    function grow(W, H){ return x.tut ? 1 : Math.max(1, Math.min(1.8, Math.floor(Math.min(W / 1240, H / 700) * 20) / 20)); }
    function put(v){
      s = root.__s = v; if(v === 1) y.maxWidth = y.width = y.marginLeft = y.marginRight = y.marginBottom = y.webkitTransform = y.transform = ""; else { var L = v > 1 ? Math.min(w0, Math.floor(av / v)) : w0 / v; y.maxWidth = "none"; y.width = L + "px"; y.marginLeft = (v > 1 ? Math.max(0, Math.floor((av - L * v) / 2)) : ml) + "px"; y.marginRight = (v > 1 ? 0 : w0 - L) + "px"; y.webkitTransformOrigin = y.transformOrigin = "0 0"; y.webkitTransform = y.transform = "scale(" + v + ")"; }
      y.minHeight = Math.floor(room() / v) + "px"; y.setProperty("--H", Math.floor(room() / v) + "px");
    }
    function base(W, H){ var m; put(1); w0 = root.offsetWidth; ml = parseFloat(window.getComputedStyle(root).marginLeft) || 0; top = grow(W, H); if(top > 1){ m = window.getComputedStyle(root.parentNode); av = root.parentNode.clientWidth - (parseFloat(m.paddingLeft) || 0) - (parseFloat(m.paddingRight) || 0); } }
    var par = root.parentNode; if(par && par !== document.body && window.getComputedStyle(par).display === "block") par.classList.add("fe-bx");   // 縮小以後少掉的高度（負的 margin）要算在外框裡，不然下面會多一塊空白可以捲
    function run(again){
      var W = x.tut ? root.parentNode.clientWidth : doc.clientWidth, H = x.tut ? root.parentNode.clientHeight : window.innerHeight, h, R, n = 0, hi, s0 = s, l0 = lim, m; if(!W || !H) return; if(!x.tut) MIN = W >= 900 ? .6 : .7;   // 電腦的視窗很矮的時候，寧可小一點也不要捲
      if(x.t && x.t.res){   // 結束畫面：大螢幕也放大（整頁放得下才放大），其他的照原來的大小，太長可以捲
        if(!x.tut) doc.classList.remove("fe-fit"); if(kind === "res" && W === vw && H === vh) return; kind = "res"; vw = W; vh = H; base(W, H); if(top > 1){ put(1); y.minHeight = ""; h = root.offsetHeight; top = Math.min(top, Math.floor((room() - 6) / h * 20) / 20); } put(Math.max(1, top)); y.minHeight = ""; if(s > 1) y.marginBottom = Math.ceil(root.offsetHeight * (s - 1)) + "px"; return;
      }
      n = /\bp-\w+/.exec((x.el.firstElementChild || {}).className || ""); n = n ? n[0] : ""; m = root.querySelector(".tg-net"); if(m && !m.hidden) n += "!"; if(n !== kind){ kind = n; vw = 0; } n = 0;   // 選武將、算分、「沒有網路」那一條出現的時候，跟平常打牌的畫面分開量
      if(W !== vw || H !== vh){ var rs = vw && (W !== vw || x.el.querySelector(".pn-s")); vw = W; vh = H; loose = 0; lim = 9; base(W, H); if(top > 1) put(top); nm = x.tut || /!$/.test(kind) ? "" : id + "|" + Math.round(W / 10) + "x" + Math.round(H / 20) + "|" + (x.t && x.t.nm ? x.t.nm.length : 0) + "|" + kind; m = nm && MEM[nm]; if(m && m[0] >= MIN && m[0] < top){ put(m[0]); lim = m[1]; } l0 = lim; s0 = s; again(); if((top > 1 || rs) && x.redo) return 2; }   // 轉向、視窗改大小，還有大螢幕：地圖和圓牌的大小跟著放大的倍數算，要先重畫一次才量得準
      R = room() + 1; h = root.offsetHeight;
      if(s < top && h * s <= R){   // 之前牌很多才縮小的：連續好幾次都放得下大一點的，就放回去
        y.minHeight = "0"; n = root.offsetHeight; y.minHeight = Math.floor(room() / s) + "px"; if(n * s * 1.13 <= R) loose++; else loose = 0; n = 0; hi = Math.min(top, Math.floor(s * 1.12 * 200) / 200); if(loose >= 14 && hi < lim){ loose = 0; put(hi); again(); h = root.offsetHeight; if(h * s > R) lim = hi; }
      } else loose = 0;
      if(h * s > R && s > MIN){
        lim = Math.min(lim, s); hi = s; while(h * s > R && s > MIN && n++ < 5){ hi = s; put(Math.max(MIN, Math.floor(Math.min(s - .01, (R - 1) / h) * 200) / 200)); again(); h = root.offsetHeight; }
        if(h * s <= R && hi - s > .04){ var lo = s, m = Math.floor((lo + hi) * 100) / 200; put(m); again(); h = root.offsetHeight; if(h * s > R){ put(lo); again(); h = root.offsetHeight; } }   // 縮太多就試著放回一點
      }
      if(s !== 1) y.marginBottom = Math.ceil(h * s - h) + "px"; root.classList.toggle("fe-nos", h * s <= R); if(!x.tut) doc.classList.toggle("fe-fit", h * s <= R && document.body.offsetHeight <= window.innerHeight + 3); if(nm && (s !== s0 || lim !== l0)) keep(nm, [s, lim]); return s !== s0;
    }
    return { run: run, again: function(){ vw = 0; }, typing: function(){ if(!vw || doc.clientWidth !== vw) return false; doc.classList.remove("fe-fit"); return true; }, off: function(){ put(1); y.minHeight = ""; if(!x.tut) doc.classList.remove("fe-fit"); if(par) par.classList.remove("fe-bx"); } };
  }

  function on(id, x){
    var g = G[id], el = x.el, old = {}, seen = null, hold = null, eat = 0, from = null, first = true, ob = null, root = el.parentNode, air = null, pk = null, tops = null, F; if(!window.MutationObserver) return function(){}; F = fitter(root, x, id);
    function S(){ return root.__s || 1; }
    function hand(){ return g ? el.querySelector(g.h) : null; }
    function cards(){ var h = hand(); return h ? MG.$$(g.c, h) : []; }
    function key(e, q){ var k = (e.getAttribute("data-c") && id === "sgs" ? e.getAttribute("data-c") : e.getAttribute("data-i") || (e.querySelector("img") ? e.querySelector("img").getAttribute("src") : "") + e.textContent) + "|"; q[k] = (q[k] || 0) + 1; return k + q[k]; }

    // ---------- 扇形 ----------
    function fan(){
      var h = hand(), l = cards(), n = l.length, now = {}, q = {}, W, w, H = 0, i, s = S(), t0 = Date.now(), mv = [], TP = 15, rows = 1, per, arc, A, ex, nr, hr, sag = 0, step, sq, box, pile, fresh = 0; if(!h || !n || g.flat){ old = {}; return; }
      h.classList.add("fe-h"); if(h.__cw){ h.style.removeProperty("--cw"); h.__cw = 0; } W = h.clientWidth; w = l[0].offsetWidth; H = l[0].offsetHeight; if(!w || !W) return; nr = g.low && window.innerWidth > window.innerHeight && window.innerHeight < 481 ? g.low : g.near || .6;
      function geo(p){ arc = rows > 1 || p < 2 ? 0 : Math.min(3, 15 / p); A = (p - 1) / 2 * arc * Math.PI / 180; ex = w / 2 * Math.cos(A) + 1.2 * H * Math.sin(A); return p > 1 ? Math.min(w + (p > 3 ? 2 : 9), (W / 2 - 3 - ex) / ((p - 1) / 2)) : 0; }
      for(per = n; ; rows++){ per = Math.ceil(n / rows); step = geo(per); if(per < 2 || rows > 3 || step >= w * nr) break; }
      if(per > 1 && step < w && step >= w * .86 && l[0].classList.contains("kd")){ var w1 = w, H1 = H, f = 1; while(f > .84 && step < w){ f -= .01; w = w1 * f; H = H1 * f; step = geo(per); } h.style.setProperty("--cw", w.toFixed(1) + "px"); h.__cw = 1; }   // 只差一點點就不會疊到：每張牌縮小一點點，字才不會被旁邊的牌蓋住
      hr = H * (g.hr || .6); sq = step && step < w * .86 && per > 1; h.classList.toggle("fe-sq", !!sq); if(sq){ h.style.setProperty("--hid", Math.min(w * .44, w - step).toFixed(1) + "px"); h.style.setProperty("--hit", Math.min(w * .56, w - step).toFixed(1) + "px"); }   // 疊起來的時候，牌名靠左才看得到；讀音和英文只排在露出來的那一部分
      for(i = 0; i < n; i++){
        var r = Math.floor(i / per), c = r === rows - 1 ? n - per * (rows - 1) : per, d = i % per - (c - 1) / 2, e = l[i], k = key(e, q), up = e.classList.contains("on"), a = d * arc, y = arc ? d * d * arc * step / 115 : 0, lx = W / 2 + d * step - w / 2, ty = TP + r * hr, o = old[k], to, u, dx, dy; sag = Math.max(sag, y);
        e.__to = "translate(0," + y.toFixed(1) + "px) rotate(" + a.toFixed(2) + "deg)"; e.__up = id === "love" ? "translate(0,-8px) scale(1.03)" : "translate(0,-13px) scale(1.07)"; e.__z = i + 1; e.classList.toggle("fe-l", i % per === c - 1); e.__k = k; e.__b = [lx, ty + y, lx + w, ty + y + H]; to = up ? e.__up : e.__to;
        e.style.position = "absolute"; e.style.left = lx + "px"; e.style.top = ty + "px"; e.style.margin = "0"; e.style.zIndex = up ? 40 : i + 1; now[k] = { l: lx, t: ty, to: to, dx: 0, dy: 0, t0: 0 };
        if(calm || first === 1){ tr(e, "none"); tf(e, to); continue; }
        if(o){ u = o.t0 ? Math.pow(1 - Math.min(1, (t0 - o.t0) / 270), 3) : 0; dx = o.l + o.dx * u - lx; dy = o.t + o.dy * u - ty; if(Math.abs(dx) + Math.abs(dy) > 1 || o.to !== to) mv.push([e, "translate(" + dx + "px," + dy + "px) " + o.to, to, 0]); else { tr(e, "none"); tf(e, to); continue; } }
        else {   // 新拿到的牌：從牌堆飛進來；一次拿很多張就一張接一張
          if(!box){ box = h.getBoundingClientRect(); pile = g.pile ? rect(el.querySelector(g.pile)) : null; } dx = pile ? (mid(pile)[0] - box.left) / s - lx - w / 2 : 0; dy = pile ? (mid(pile)[1] - box.top) / s - ty - H / 2 : -140; mv.push([e, "translate(" + dx + "px," + dy + "px) rotate(-12deg) scale(.6)", to, 1, fresh++ * 55]);
        }
        now[k].dx = dx; now[k].dy = dy; now[k].t0 = t0;
      }
      h.style.height = Math.ceil(TP + (rows - 1) * hr + H + sag + w / 2 * Math.sin(A) + 5) + "px"; old = now;
      if(!mv.length) return; mv.forEach(function(m){ tr(m[0], "none"); tf(m[0], m[1]); if(m[3]) m[0].style.opacity = 0; }); void h.offsetWidth;
      mv.forEach(function(m){ var z = m[4] ? " " + m[4] + "ms" : ""; tr(m[0], "transform .27s cubic-bezier(.2,.85,.3,1.08)" + z + ", opacity .14s linear" + z); tf(m[0], m[2]); if(m[3]) m[0].style.opacity = 1; }); if(fresh > 1) MG.Stage.fx("deal");
    }
    // 手指（滑鼠）碰到的那張先浮起來，看得到整張牌
    function at(X, Y){ var h = hand(), b, l, i, e, s = S(), r; if(!h || g.flat) return null; r = h.getBoundingClientRect(); X = (X - r.left) / s; Y = (Y - r.top) / s; l = cards().sort(function(p, q){ return (q.classList.contains("on") ? 99 : q.__z) - (p.classList.contains("on") ? 99 : p.__z); }); for(i = 0; i < l.length; i++){ e = l[i]; b = e.__b; if(b && X >= b[0] && X <= b[2] && Y >= b[1] - 14 && Y <= b[3] + 6) return e; } return null; }
    function full(e, v){ var h = hand(); if(!h || !h.classList.contains("fe-sq") || e.classList.contains("fe-pk") === v) return; e.classList.toggle("fe-pk", v); MG.Stage.fitK(e); }   // 浮起來的牌整張都看得到：讀音和英文照正常大小
    function peek(e){
      if(pk && pk.e === e) return; if(pk) full(pk.e, false); if(pk && pk.e.parentNode && !pk.e.classList.contains("on")){ tr(pk.e, "transform .16s ease-out"); tf(pk.e, pk.e.__to); pk.e.style.zIndex = pk.e.__z; } pk = null; if(!e || !e.__up) return; pk = { e: e, k: e.__k }; if(e.classList.contains("on")) return; full(e, true); tr(e, "transform .12s ease-out"); tf(e, e.__up); e.style.zIndex = 41;
    }

    // ---------- 別人（或自己）出的牌飛到桌上 ----------
    function plays(){
      var t = x.t, l = t && t.lg, last = l && l.length ? l[l.length - 1].n : 0, e, s0 = seen; if(!l || !g){ return; } if(seen === null){ seen = last; return; } if(last < seen) s0 = seen = 0;
      l.forEach(function(q){ if(q.n > s0 && g.land && (q[g.tk || "k"]) === g.k) e = q; }); seen = Math.max(last, seen); if(t.res) return; if(g.send) l.forEach(function(q){ var v = q.n > s0 && (g.both || !x.me || q.a !== x.me.p) && g.send(q, t); if(v){ sail(el.querySelector(v[0]), el.querySelector(v[1])); if(g.both) sail(el.querySelector(v[1]), el.querySelector(v[0])); } }); if(!e) return;
      var my = x.me && e.a === x.me.p, sel = (my && g.mine || g.land).replace("@", e.a), a = my && from && Date.now() - from.at < 4000 ? from : el.querySelector('[data-seat="' + e.a + '"] .sa') || el.querySelector('[data-seat="' + e.a + '"]'); from = null; soar(a, sel, my);
    }
    function soar(a, sel, my){
      var to = el.querySelector(sel), p = a && (a.getBoundingClientRect ? rect(a) : a), q = rect(to), s = S(), c, d; if(calm || !p || !q || q.bottom < 0 || q.top > window.innerHeight) return; c = mid(p); d = mid(q);
      air = { sel: sel, x: (c[0] - d[0]) / s, y: (c[1] - d[1]) / s, r: my ? 0 : -18, z: my ? 1 : .5, t: Date.now(), d: 430 }; glide();
    }
    function glide(){   // 飛到一半剛好重畫，就從同一個地方接著飛
      var a = air, to = a && el.querySelector(a.sel), u, f, ms; if(!a) return; u = (Date.now() - a.t) / a.d; if(u >= 1 || !to){ air = null; return; } if(to === a.e) return; a.e = to; f = Math.pow(1 - u, 3); ms = Math.round(a.d * (1 - u));
      tr(to, "none"); tf(to, "translate(" + a.x * f + "px," + a.y * f + "px) rotate(" + a.r * f + "deg) scale(" + (1 + (a.z - 1) * f) + ")"); to.style.zIndex = 30; if(window.getComputedStyle(to).position === "static") to.style.position = "relative"; void to.offsetWidth; tr(to, "transform " + ms + "ms cubic-bezier(.2,.8,.25,1)"); tf(to, "none");
      setTimeout(function(){ to.style.zIndex = to.style.webkitTransform = to.style.transform = to.style.webkitTransition = to.style.transition = ""; if(air === a) air = null; }, ms + 30);
    }
    function sail(a, b){   // 蓋著的牌從 a 飛到 b
      var p = rect(a), q = rect(b), lay = document.querySelector(".gm-fx"), c, d, w = 38; if(calm || !p || !q || !lay) return; d = document.createElement("div"); d.className = "kd bk"; d.style.cssText = "position:fixed;left:0;top:0;margin:0;--cw:" + w + "px;"; p = mid(p); q = mid(q); lay.appendChild(d);
      tr(d, "none"); tf(d, "translate(" + (p[0] - w / 2) + "px," + (p[1] - w * .7) + "px) rotate(-8deg)"); void d.offsetWidth; tr(d, "transform .42s cubic-bezier(.3,.7,.3,1), opacity .16s linear .34s"); tf(d, "translate(" + (q[0] - w / 2) + "px," + (q[1] - w * .7) + "px) rotate(10deg) scale(.7)"); d.style.opacity = 0; setTimeout(function(){ if(d.parentNode) d.parentNode.removeChild(d); }, 560);
    }

    // ---------- 拖牌 ----------
    function can(e){ return !!e && !e.disabled && !(e.classList && (e.classList.contains("off") && id !== "sgs")) && x.my && x.my(); }
    function find(k){ var l = g.pick ? MG.$$(g.c, el) : cards(), q = {}; for(var i = 0; i < l.length; i++) if(key(l[i], q) === k) return l[i]; return null; }
    function keyOf(e){ var q = {}, l = g.pick ? MG.$$(g.c, el) : cards(), k = ""; l.forEach(function(z){ var y = key(z, q); if(z === e) k = y; }); return k; }
    function start(e, X, Y, touch){ hold = { e: e, k: keyOf(e), x: X, y: Y, px: X, py: Y, touch: touch, ok: can(e), tk: x.t && x.t.k, g: null, vx: 0 }; if(!g.flat) peek(e); return true; }
    function lift(){
      var o = hold, e = find(o.k) || o.e, c = e.cloneNode(true), w = e.offsetWidth, h = e.offsetHeight, p = e.parentNode, box, t, v = window.getComputedStyle(e).getPropertyValue("--cw"); o.was = e.classList.contains("on"); peek(null); if(!o.was && id !== "cc") press(e); o.s = S();
      c.removeAttribute("data-c"); c.removeAttribute("data-i"); c.classList.remove("on"); c.className += " fe-g"; c.style.cssText = "position:absolute;left:0;top:0;margin:0;width:" + w + "px;height:" + h + "px;"; if(v) c.style.setProperty("--cw", v); if(e.style.getPropertyValue("--o")) c.style.setProperty("--o", e.style.getPropertyValue("--o")); o.w = w; o.h = h; o.g = c; box = c;
      while(p && p !== root.parentNode){ t = p.cloneNode(false); t.removeAttribute("id"); t.removeAttribute("style"); t.classList.remove("fe-h"); t.className += " fe-gx"; t.appendChild(box); box = t; p = p.parentNode; } box.className += " fe-gb"; o.bx = box; document.body.appendChild(box);   // 外面幾層照抄（空的），樣子才會跟手上的牌一樣
      root.classList.add("fe-dg"); MG.Stage.fx("card"); ghost(); try{ if(o.touch && navigator.vibrate) navigator.vibrate(8); }catch(_e){}
    }
    function ghost(){ var z = find(hold.k); if(z && z !== hold.hid){ z.classList.add("fe-lift"); hold.hid = z; } }
    function pos(o, X, Y, r, z){ return "translate(" + (X - o.w / 2) + "px," + (Y - o.h / 2) + "px) rotate(" + r.toFixed(1) + "deg) scale(" + (o.s * z).toFixed(3) + ")"; }
    function spot(X, Y){
      var o = document.elementFromPoint(X, Y), c, h = hand(); if(!o || !el.contains(o)) return null; if(g.cell && (c = o.closest(g.cell))) return { e: c, cell: 1 }; c = o.closest("[data-t],[data-seat]"); if(c && (c.hasAttribute("data-t") || c.classList.contains("tg"))) return { e: c, seat: c.getAttribute("data-t") || c.getAttribute("data-seat") };
      if(g.tb && (c = o.closest(g.tb))) return { e: c, tb: 1 }; if(g.go && !g.pick && !g.cell && h && g.tb && Y < h.getBoundingClientRect().top - 20) return { e: el.querySelector(g.tb), tb: 1 }; return null;
    }
    function mark(s){ MG.$$(".fe-over", el).forEach(function(z){ if(!s || z !== s.e) z.classList.remove("fe-over"); }); if(s && s.e) s.e.classList.add("fe-over"); }
    function aim(o){ return o.touch && !g.cell ? o.py - 20 : o.py; }
    function drag(X, Y){
      var o = hold, h, r, e; if(!o) return false; o.vx = o.vx * .7 + (X - o.px) * .3; o.px = X; o.py = Y;
      if(!o.g){
        if(Math.abs(X - o.x) + Math.abs(Y - o.y) < 9) return false;
        if(!g.flat && o.touch){ h = hand(); r = h && h.getBoundingClientRect(); if(r && Y > r.top - 4 && (!o.ok || o.y - Y < 26) && (o.pk || Math.abs(X - o.x) > Math.abs(Y - o.y))){ o.pk = 1; e = at(X, Math.max(r.top + 30, Math.min(r.bottom - 12, Y))); if(e && e.__k !== o.k){ o.e = e; o.k = e.__k; o.ok = can(e); peek(e); o.x = X; } return true; } }   // 手指左右滑：看牌
        if(!o.ok) return true; lift();
      }
      tf(o.g, pos(o, X, o.touch ? Y - o.h * o.s * .32 : Y, Math.max(-14, Math.min(14, o.vx * 1.6)), 1.1)); mark(spot(X, aim(o))); edge(o); return true;
    }
    function edge(o){   // 拖到地圖邊邊：地圖自己跟著捲
      var s = g.cell && el.querySelector(".pn-s"), r = s && s.getBoundingClientRect(), m = 32, X = o.px, Y = o.py, a = 0, b = 0; if(r && X > r.left - 8 && X < r.right + 8 && Y > r.top - 8 && Y < r.bottom + 8){ a = X < r.left + m ? -1 : X > r.right - m ? 1 : 0; b = Y < r.top + m ? -1 : Y > r.bottom - m ? 1 : 0; } o.ex = a; o.ey = b;
      if((a || b) && !o.et) o.et = setInterval(function(){ var z = el.querySelector(".pn-s"); if(hold !== o || !z || !(o.ex || o.ey)){ clearInterval(o.et); o.et = 0; return; } z.scrollLeft += o.ex * 7; z.scrollTop += o.ey * 7; mark(spot(o.px, aim(o))); }, 16);
    }
    function press(e){ if(!e) return; eat = 0; try{ e.click(); }catch(_e){} }
    function clear(home){   // home：牌飛回手上
      var o = hold, z, r; if(!o) return; hold = null; peek(null); if(o.et) clearInterval(o.et); mark(null); root.classList.remove("fe-dg"); if(!o.g) return; z = find(o.k); r = home && !calm && rect(z);
      function end(){ if(o.bx.parentNode) o.bx.parentNode.removeChild(o.bx); MG.$$(".fe-lift", el).forEach(function(q){ if(!hold) q.classList.remove("fe-lift"); }); }
      if(!r){ if(home && !calm){ tr(o.g, "opacity .15s"); o.g.style.opacity = 0; setTimeout(end, 160); } else end(); return; } o.g.classList.add("fe-gg"); void o.g.offsetWidth; o.g.style.setProperty("-webkit-transition", "-webkit-transform .19s cubic-bezier(.3,.8,.4,1)", "important"); o.g.style.setProperty("transition", "transform .19s cubic-bezier(.3,.8,.4,1)", "important"); tf(o.g, pos(o, mid(r)[0], mid(r)[1], 0, 1)); setTimeout(end, 200);
    }
    function cancel(){ var o = hold, z; if(!o) return; z = o.g && !o.was && id !== "cc" && x.t && x.t.k === o.tk && !g.pick ? find(o.k) : null; if(z && z.classList.contains("on") && !z.disabled) press(z); clear(true); eat = Date.now(); }   // 沒有放在桌上：飛回手上，也不算選了
    function drop(X, Y){
      var o = hold, s, r, q, go; if(!o) return false; if(!o.g){ if(o.pk){ q = find(o.k); clear(); if(q && can(q)) press(q); eat = Date.now(); return true; } hold = null; peek(null); return false; }
      o.px = X; o.py = Y; s = spot(X, aim(o)); if(!s || !x.my()){ cancel(); return true; } r = rect(o.g); from = r && { left: r.left, top: r.top, width: r.width, height: r.height, at: Date.now() };
      if(s.cell){ q = s.e.hasAttribute("data-s") ? '[data-s="' + s.e.getAttribute("data-s") + '"]' : s.e.hasAttribute("data-g") ? '[data-g="' + s.e.getAttribute("data-g") + '"]' : '[data-rk="' + s.e.getAttribute("data-rk") + '"]'; clear(); press(el.querySelector(q)); MG.Stage.fx("tile"); }
      else { if(s.seat != null){ q = el.querySelector('[data-t="' + s.seat + '"], .tg[data-seat="' + s.seat + '"]'); if(q && !/\b(sel|pick)\b/.test(id === "sgs" ? q.className : "")) press(q); } go = ready(); q = find(o.k); if(go && q && (q.classList.contains("on") || g.pick || id === "mj" || id === "tale")){ clear(); press(go); } else clear(true); }
      eat = Date.now(); return true;
    }
    function ready(){ var l = g.go ? MG.$$(g.go, el) : []; for(var i = 0; i < l.length; i++) if(!l[i].disabled) return l[i]; return null; }
    function card(t){ var e = t.closest && t.closest(g.c), h = hand(); return e && (g.pick || (h && h.contains(e))) && el.contains(e) ? e : null; }
    function md(e){ if(e.button || hold || Date.now() - tt < 700) return; var c = card(e.target) || at(e.clientX, e.clientY); if(c) start(c, e.clientX, e.clientY, false); }
    function mm(e){ if(hold && !hold.touch){ if(e.buttons === 0 && e.buttons !== undefined){ cancel(); return; } if(drag(e.clientX, e.clientY)) e.preventDefault(); } else if(!hold && g && !g.flat && Date.now() - tt > 900){ var h = hand(), r = h && h.getBoundingClientRect(); peek(r && e.clientY > r.top - 2 && e.clientY < r.bottom ? at(e.clientX, e.clientY) : null); } } function mu(e){ if(hold && !hold.touch) drop(e.clientX, e.clientY); }
    var tt = 0;   // 最近一次手指碰螢幕的時間：手機會再送一次假的滑鼠事件，不要理它
    function ts(e){
      tt = Date.now(); if(hold || e.touches.length !== 1){ if(hold) cancel(); return; } var p = e.touches[0], c = card(e.target) || at(p.clientX, p.clientY), tg = e.target, inn = c && e.target !== c && e.target.closest("[data-c],[data-g],[data-id],[data-h],[data-i],button,.sp"); if(!c) return; if(g.flat && !can(c)) return;
      start(c, p.clientX, p.clientY, true); if(e.cancelable && (!g.pick || root.classList.contains("fe-nos"))) e.preventDefault(); var own = e.defaultPrevented;   // 重畫以後原本的牌會被拿掉，手指的事件還是送到它身上，所以聽在它身上
      function mv(v){ var q = v.touches[0]; if(!hold) return; if(v.touches.length > 1){ off(); cancel(); return; } var d = drag(q.clientX, q.clientY); if((d || own) && v.cancelable) v.preventDefault(); } function off(){ tg.removeEventListener("touchmove", mv); tg.removeEventListener("touchend", up); tg.removeEventListener("touchcancel", no); }
      function up(v){ off(); tt = Date.now(); if(!hold) return; var q = v.changedTouches[0], o = hold; if(drop(q.clientX, q.clientY)){ if(v.cancelable) v.preventDefault(); return; } if(!own) return; if(v.cancelable) v.preventDefault(); var z = find(o.k); press(inn && inn !== c && el.contains(inn) ? inn : z && !z.disabled ? z : null); } function no(){ off(); tt = Date.now(); cancel(); }
      tg.addEventListener("touchmove", mv, { passive: false }); tg.addEventListener("touchend", up, { passive: false }); tg.addEventListener("touchcancel", no);
    }
    function ck(e){
      if(eat && Date.now() - eat < 350 && card(e.target)){ e.stopPropagation(); e.preventDefault(); eat = 0; return; } eat = 0; if(!g || !g.go) return; var b = e.target.closest(g.go), q = b && hand() && hand().querySelector(".on"), r = rect(q); if(r && !(from && Date.now() - from.at < 300)) from = { left: r.left, top: r.top, width: r.width, height: r.height, at: Date.now() };   // 按按鈕出牌：也是從手上那張飛出去
    }
    function hush(e){ if(card(e.target) || (hand() && hand().contains(e.target))) e.preventDefault(); } function gone(){ if(hold) cancel(); peek(null); } function hid(){ if(document.hidden) gone(); } function esc(e){ if(e.key === "Escape" && hold && hold.g) cancel(); }

    // ---------- 提示多了一行、按鈕跑出來：上下幾塊滑過去，不要用跳的 ----------
    function blocks(){ var w = el.firstElementChild, l = []; if(w) [].slice.call(w.children).forEach(function(c){ if(/^(cc-m|mi-m|ri-w|gm2)\b/.test(c.className)) [].slice.call(c.children).forEach(function(d){ l.push.apply(l, [].slice.call(d.children)); }); else l.push(c); }); return l; }
    function slide(){
      var now = {}, q = {}, s = S(), t0 = Date.now(), y0 = root.getBoundingClientRect().top, mv = [], w = el.firstElementChild, kd = (/\bp-\w+/.exec(w ? w.className : "") || [""])[0], was = tops && tops.kd === kd && tops.s && !calm && !first && !(hold && hold.g) ? tops.l : null;
      blocks().forEach(function(e){ var k = String(e.className || "").split(" ")[0] || e.tagName, o, d; q[k] = (q[k] || 0) + 1; k += q[k]; if(e.__sl){ tr(e, ""); tf(e, ""); e.__sl = 0; } o = was && was[k]; now[k] = e.offsetHeight ? { y: e.getBoundingClientRect().top - y0, d: 0, t: 0 } : null; if(!o || !now[k]) return; d = o.y + (o.t ? o.d * Math.pow(1 - Math.min(1, (t0 - o.t) / 230), 3) : 0) - now[k].y; if(Math.abs(d) < 2 || Math.abs(d) > 300) return; now[k].d = d; now[k].t = t0; mv.push([e, d / s]); });
      tops = { l: now, kd: kd, s: s }; if(!mv.length) return; mv.forEach(function(m){ m[0].__sl = t0; tr(m[0], "none"); tf(m[0], "translate(0," + m[1].toFixed(1) + "px)"); }); void el.offsetWidth; mv.forEach(function(m){ tr(m[0], "transform .23s cubic-bezier(.2,.8,.3,1)"); tf(m[0], "translate(0,0)"); }); setTimeout(function(){ mv.forEach(function(m){ if(m[0].__sl === t0){ tr(m[0], ""); tf(m[0], ""); m[0].__sl = 0; } }); }, 260);
    }
    function pass(){ split(el); MG.brk(el, ".mb .mtx, .gt-tip, .db .sd, .pt-t p, .pt-t h2, .pt-t h3, .pt-t h4, .lgs > div, .lv-ev .tx, .sg-msg, .sg-goal, .sg-dt p, .rcd p"); tips(el); if(g) fan(); MG.Stage.fitK(el); MG.Stage.fitN(el); return F.run(function(){ if(g){ var f = first; first = 1; fan(); first = f; MG.Stage.fitK(el); } }); }
    function tidy(){
      if(ob) ob.disconnect();
      try{ var ch = pass(); if(ch && x.redo && (ch === 2 || el.querySelector(".pn-s"))){ x.redo(); pass(); } if(g){ if(hold && hold.g){ if(!x.my() || (x.t && x.t.k !== hold.tk) || !find(hold.k)) clear(true); else ghost(); } else if(pk){ var k = pk.k, z = null; pk = null; cards().forEach(function(c){ if(c.__k === k) z = c; }); if(z && (hold || Date.now() - tt > 900)) peek(z); } glide(); plays(); told(); } slide(); first = false; if(x.tidied) x.tidied(); }catch(e){ if(window.console) console.warn("feel", e); } watch();
    }
    function told(){ if(x.tut || !can({}) || (!cards().length && !g.pick) || (root.querySelector && root.querySelector(".tg-goal")) || (x.t.br && x.t.br[x.me.p] && x.t.br[x.me.p].some(Boolean))) return; try{ if(localStorage.getItem("mm_drag")) return; localStorage.setItem("mm_drag", "1"); }catch(e){ return; } setTimeout(function(){ MG.toast(g.cell ? "可以直接把牌拖到地圖上 You can drag it onto the map" : "可以直接把牌拖到桌上 You can drag cards to the table", 4500); }, 1700); }
    function watch(){ if(ob) ob.observe(el, { childList: true, subtree: true }); }
    var zt = null; function size(){ var ae = document.activeElement; if(ae && /^(INPUT|TEXTAREA)$/.test(ae.tagName) && el.contains(ae) && F.typing()) return;   // 打字的時候鍵盤跑出來，畫面變矮：不要跟著縮小
      if(hold) cancel(); first = 1; tidy(); clearTimeout(zt); zt = setTimeout(function(){ first = 1; tidy(); }, 320); }   // iPhone 轉向的時候，第一次拿到的大小有時候還是舊的
    x.again = F.again;
    var FS = document.fonts && document.fonts.addEventListener ? document.fonts : null; function font(){ if(hold && hold.g) return; F.again(); first = 1; tidy(); if(x.fonts) x.fonts(); }   // 網路慢的時候字型晚一點才到：字的高度變了，重新量一次
    if(FS) FS.addEventListener("loadingdone", font);
    ob = new MutationObserver(tidy); watch(); window.addEventListener("resize", size); window.addEventListener("orientationchange", size);
    if(g){ el.addEventListener("mousedown", md); el.addEventListener("touchstart", ts, { passive: false }); el.addEventListener("click", ck, true); el.addEventListener("dragstart", hush); el.addEventListener("contextmenu", hush); window.addEventListener("mousemove", mm); window.addEventListener("mouseup", mu); window.addEventListener("blur", gone); window.addEventListener("keydown", esc); document.addEventListener("visibilitychange", hid); root.classList.add("fe"); root.classList.add(g.flat ? "fe-flat" : "fe-card"); }
    return function(){
      clear(); clearTimeout(zt); if(FS) FS.removeEventListener("loadingdone", font); if(ob) ob.disconnect(); ob = null; F.off(); window.removeEventListener("resize", size); window.removeEventListener("orientationchange", size);
      if(g){ el.removeEventListener("mousedown", md); el.removeEventListener("touchstart", ts); el.removeEventListener("click", ck, true); el.removeEventListener("dragstart", hush); el.removeEventListener("contextmenu", hush); window.removeEventListener("mousemove", mm); window.removeEventListener("mouseup", mu); window.removeEventListener("blur", gone); window.removeEventListener("keydown", esc); document.removeEventListener("visibilitychange", hid); }
    };
  }
  MG.Feel = { on: on, G: G, fitter: fitter };
})();
