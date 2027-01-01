/* 曼米中文 · 牌桌手感：手牌排成扇形、拖牌出牌、別人出的牌從座位飛到桌上、補的牌從牌堆飛進手裡。
   不改遊戲規則：拖牌放手以後，只是幫玩家按原本的牌、人、按鈕。學生畫面每次重畫後由這裡整理（MG.Table.student 呼叫 MG.Feel.on）。 */
(function(){
  var MG = window.MG, calm = false; try{ calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches; }catch(e){}
  // h 手牌那一排、c 一張牌、go 出牌按鈕、tb 桌面（放在這裡＝出牌）、pile 牌堆、land 桌上剛出的牌、who 誰出的、near 手牌疊起來最少露出多少
  var G = {
    love: { h: ".lv-h", c: "[data-c]", go: '[data-l="go"]', tb: ".lv-mid", pile: ".lv-bk", land: ".lv-ev .pic", k: "play" },
    zam: { h: ".zm-h:not(.pt)", c: "[data-c]", go: '[data-z="go"]', tb: ".zm-tb", land: ".zm-tb .zm-c:last-child", near: .44, k: "play" },
    fuji: { h: ".fj-h", c: "[data-c]", go: '[data-f="go"]', tb: ".fj-st, .fj-lg", land: '[data-seat="@"] .fj-c', k: "play" },
    cuke: { near: .56, h: ".fj-h", c: "[data-c]", go: '[data-f="go"]', tb: ".fj-st, .fj-lg", land: '[data-seat="@"] .fj-c', k: "play" },
    boom: { h: ".bm-h", c: "[data-c]", go: '[data-b="play"]', tb: ".bm-tb", pile: "[data-pile]", land: ".bm-tb .dc .bm-c:last-child", k: "play", many: 1 },
    roach: { h: ".rc-h", c: "[data-c]", go: '[data-a="go"]', tb: "", near: .9 },
    sgs: { h: ".sg-h:not(.show)", c: "[data-c]", go: '[data-a="play"],[data-a="resp"],[data-a="disc"],[data-go]', tb: ".sg-m", many: 1, near: .55 },
    mj: { h: ".mj-h", c: "[data-i]", go: '[data-m="dis"]', tb: ".mj-rv", flat: 1, land: ".mj-rv .mj-t:last-child", k: "d", tk: "t" },
    tale: { h: ".ta-h", c: "[data-h]", go: '[data-b="go"]', tb: ".ta-c", flat: 1 },
    mine: { h: ".mi-h", c: "[data-c]", go: '[data-b="go"]', tb: "", cell: "[data-s],[data-g],[data-rk]", flat: 1, land: ".mc.last", k: "path" },
    cc: { h: ".cc-t", c: ".cc-now", cell: "[data-s]", flat: 1, land: ".ct.last", k: "put" },
    gem: { h: ".gb", c: "[data-g],[data-id]", go: '[data-b="buy"],[data-b="take"]', tb: ".gp.me", flat: 1, pick: 1 }
  };
  function tf(e, v){ e.style.webkitTransform = e.style.transform = v; }
  function tr(e, v){ e.style.webkitTransition = v.replace(/transform/g, "-webkit-transform"); e.style.transition = v; }
  function mid(r){ return [r.left + r.width / 2, r.top + r.height / 2]; }
  function rect(e){ var r = e && e.getBoundingClientRect(); return r && r.width ? r : null; }

  // 英文放到中文下面小一點的一行（提示），按鈕裡的英文變小
  var EN = /^([\s\S]*[\u3000-\u30ff\u3400-\u9fff\uff00-\uffef…])\s+([A-Za-z][^\u3000-\u9fff\uff00-\uffef]*)$/;
  function split(el){
    MG.$$(".lv-tip, .zm-tip, .fj-tip, .rc-tip, .gt-tip, .rm-msg, .mg-btn", el).forEach(function(b){
      var btn = b.classList.contains("mg-btn"), l = b.childNodes, n, m, s, i; for(i = l.length - 1; i >= 0; i--){ n = l[i]; if(n.nodeType !== 3 || !(m = EN.exec(n.nodeValue))) continue; s = document.createElement("span"); s.className = btn ? "fe-b" : "fe-t"; s.textContent = m[2].replace(/\s+$/, ""); n.nodeValue = m[1] + " "; b.insertBefore(s, n.nextSibling); }
    });
  }

  function on(id, x){
    var g = G[id], el = x.el, old = {}, seen = null, hold = null, eat = 0, from = null, first = true, ob = null, root = el.parentNode; if(!g || !window.MutationObserver){ return function(){}; }
    function hand(){ return el.querySelector(g.h); }
    function cards(){ var h = hand(); return h ? MG.$$(g.c, h) : []; }
    function key(e, q){ var k = (e.getAttribute("data-c") && id === "sgs" ? e.getAttribute("data-c") : e.getAttribute("data-i") || (e.querySelector("img") ? e.querySelector("img").getAttribute("src") : "") + e.textContent) + "|"; q[k] = (q[k] || 0) + 1; return k + q[k]; }

    // ---------- 扇形 ----------
    function fan(){
      var h = hand(), l = cards(), n = l.length, now = {}, q = {}, W, w, H = 0, i; if(!h || !n || g.flat){ old = {}; return; }
      h.classList.add("fe-h"); W = h.clientWidth; w = l[0].offsetWidth; l.forEach(function(e){ H = Math.max(H, e.offsetHeight); }); if(id === "love") l.forEach(function(e){ e.style.height = H + "px"; }); if(!w || !W) return; var TP = 16;
      var nr = g.near || .6, gap = n > 3 && id !== "roach" ? -w * .05 : 10, rows = 1, per; while(rows < 4 && ((per = Math.ceil(n / rows)) > 1) && (W - w - 16) / (per - 1) < w * nr) rows++; per = Math.ceil(n / rows);
      var step = Math.min(w + gap, per > 1 ? (W - w - 16) / (per - 1) : 0), hr = Math.round(window.innerHeight >= 700 ? H + 5 : H * (rows > 1 ? .8 : 1)), arc = rows > 1 ? 0 : Math.min(4, 22 / Math.max(3, per)), sag = 0;
      for(i = 0; i < n; i++){
        var r = Math.floor(i / per), c = r === rows - 1 ? n - per * (rows - 1) : per, j = i % per, d = j - (c - 1) / 2, e = l[i], k = key(e, q), up = e.classList.contains("on"), a = up ? 0 : d * arc, y = arc ? d * d * arc * step / 115 : 0, lx = W / 2 + d * step - w / 2; sag = Math.max(sag, up ? 0 : y);
        e.style.position = "absolute"; e.style.left = lx + "px"; e.style.top = TP + r * hr + "px"; e.style.margin = "0"; e.style.zIndex = up ? 40 : i + 1; var to = "translate(0," + (up ? -14 : y).toFixed(1) + "px) rotate(" + a.toFixed(2) + "deg)" + (up ? " scale(1.07)" : ""), px = lx + "," + r; now[k] = { l: lx, t: TP + r * hr, to: to };
        if(calm || first){ tr(e, "none"); tf(e, to); continue; }
        var o = old[k]; if(o && (o.to !== to || Math.abs(o.l - lx) > 1 || o.t !== now[k].t)){ tr(e, "none"); tf(e, "translate(" + (o.l - lx) + "px," + (o.t - now[k].t) + "px) " + o.to); move(e, to); }
        else if(!o && seen && Object.keys(old).length && h.contains(e)){ var p = g.pile ? rect(el.querySelector(g.pile)) : null, me = e.getBoundingClientRect(), dx = p ? mid(p)[0] - me.left - w / 2 : 0, dy = p ? mid(p)[1] - me.top - H / 2 : -130; tr(e, "none"); e.style.opacity = 0; tf(e, "translate(" + dx + "px," + dy + "px) rotate(-12deg) scale(.7)"); move(e, to, 1); }
        else { tr(e, "none"); tf(e, to); }
      }
      h.style.height = Math.ceil(TP + (rows - 1) * hr + H + sag + 8) + "px"; old = now;
    }
    function move(e, to, op){ void e.offsetWidth; requestAnimationFrame(function(){ tr(e, "transform .26s cubic-bezier(.2,.85,.3,1.12), opacity .15s"); tf(e, to); if(op) e.style.opacity = 1; }); }

    // ---------- 別人（或自己）出的牌飛到桌上 ----------
    function plays(){
      var t = x.t, l = t && t.lg, last = l && l.length ? l[l.length - 1].n : 0, e; if(!l){ return; } if(seen === null){ seen = last; return; } if(last < seen) seen = 0;
      l.forEach(function(q){ if(q.n > seen && g.land && (q[g.tk || "k"]) === g.k) e = q; }); seen = Math.max(last, seen); if(!e || t.res) return;
      var my = x.me && e.a === x.me.p, to = el.querySelector(g.land.replace("@", e.a)), a = my && from && Date.now() - from.at < 4000 ? from : el.querySelector('[data-seat="' + e.a + '"]'); from = null; if(to && a) soar(a, to, my);
    }
    function soar(a, to, my){
      var p = a.getBoundingClientRect ? rect(a) : a, q = rect(to); if(calm || !p || !q || q.bottom < 0 || q.top > innerHeight) return; var c = mid(p), d = mid(q);
      tr(to, "none"); var base = ""; tf(to, "translate(" + (c[0] - d[0]) + "px," + (c[1] - d[1]) + "px) rotate(" + (my ? 0 : -18) + "deg) scale(" + (my ? 1 : .55) + ")"); to.style.zIndex = 30; if(window.getComputedStyle(to).position === "static") to.style.position = "relative";
      void to.offsetWidth; requestAnimationFrame(function(){ tr(to, "transform .42s cubic-bezier(.2,.8,.25,1)"); tf(to, base || "none"); setTimeout(function(){ to.style.zIndex = ""; to.style.webkitTransform = to.style.transform = ""; }, 460); });
    }

    // ---------- 拖牌 ----------
    function can(e){ return !!e && !e.disabled && !(e.classList && (e.classList.contains("off") && id !== "sgs")) && x.my && x.my(); }
    function find(k){ var l = g.pick ? MG.$$(g.c, el) : cards(), q = {}; for(var i = 0; i < l.length; i++) if(key(l[i], q) === k) return l[i]; return null; }
    function start(e, X, Y, touch){ if(!can(e)) return false; var q = {}, l = g.pick ? MG.$$(g.c, el) : cards(), k = ""; l.forEach(function(z){ var y = key(z, q); if(z === e) k = y; }); hold = { e: e, k: k, x: X, y: Y, touch: touch, r: e.getBoundingClientRect(), g: null, vx: 0 }; return true; }
    function lift(){
      var o = hold, e = o.e, c = e.cloneNode(true), w = e.offsetWidth, h = e.offsetHeight; if(!e.classList.contains("on") && id !== "cc") press(e); eat = 0; c.removeAttribute("data-c"); c.removeAttribute("data-i"); c.classList.remove("on"); c.className += " fe-g"; c.style.cssText = "position:fixed;left:0;top:0;margin:0;width:" + w + "px;height:" + h + "px;z-index:9999;pointer-events:none;"; if(e.style.getPropertyValue("--o")) c.style.setProperty("--o", e.style.getPropertyValue("--o")); o.w = w; o.h = h; o.g = c; var bx = document.createElement("div"); bx.className = (e.parentNode.className || "").replace("fe-h", "") + " fe-gb"; bx.appendChild(c); o.bx = bx;   // 放在同一個遊戲的框裡，樣子才會跟手上的牌一樣
      root.appendChild(bx); root.classList.add("fe-dg"); MG.Stage.fx("card"); ghost(); try{ if(navigator.vibrate) navigator.vibrate(8); }catch(_e){}
    }
    function ghost(){ var z = find(hold.k); if(z && z !== hold.hid){ z.classList.add("fe-lift"); hold.hid = z; } }
    function spot(X, Y){ var o = document.elementFromPoint(X, Y), c, h = hand(); if(!o || !el.contains(o)) return null; if(g.cell && (c = o.closest(g.cell))) return { e: c, cell: 1 }; c = o.closest("[data-t],[data-seat]"); if(c && (c.hasAttribute("data-t") || c.classList.contains("tg"))) return { e: c, seat: c.getAttribute("data-t") || c.getAttribute("data-seat") }; if(g.tb && (c = o.closest(g.tb))) return { e: c, tb: 1 }; if(g.go && !g.pick && !g.cell && h && g.tb && Y < h.getBoundingClientRect().top - 20) return { e: el.querySelector(g.tb), tb: 1 }; return null; }
    function mark(s){ MG.$$(".fe-over", el).forEach(function(z){ if(!s || z !== s.e) z.classList.remove("fe-over"); }); if(s && s.e) s.e.classList.add("fe-over"); }
    function drag(X, Y){
      var o = hold; if(!o) return false; if(!o.g){ if(Math.abs(X - o.x) + Math.abs(Y - o.y) < 9) return false; lift(); } o.vx = o.vx * .7 + (X - (o.px == null ? X : o.px)) * .3; o.px = X; o.py = Y;
      tf(o.g, "translate(" + (X - o.w / 2) + "px," + (Y - o.h * (o.touch ? .8 : .5)) + "px) rotate(" + Math.max(-14, Math.min(14, o.vx * 1.6)).toFixed(1) + "deg) scale(1.1)"); mark(spot(X, o.touch && !g.cell ? Y - 20 : Y)); return true;
    }
    function press(e){ if(!e) return; eat = 0; try{ e.click(); }catch(_e){} }
    function clear(){ if(hold && hold.bx && hold.bx.parentNode) hold.bx.parentNode.removeChild(hold.bx); MG.$$(".fe-lift", el).forEach(function(z){ z.classList.remove("fe-lift"); }); mark(null); root.classList.remove("fe-dg"); hold = null; }
    function drop(X, Y){
      var o = hold, s, r, q, go; if(!o) return false; if(!o.g){ hold = null; return false; } s = spot(X, o.touch && !g.cell ? Y - 20 : Y); r = rect(o.g); clear(); from = r && { left: r.left, top: r.top, width: r.width, height: r.height, at: Date.now() };
      if(!s){ from = null; eat = Date.now(); return true; }
      if(s.cell){ q = s.e.hasAttribute("data-s") ? '[data-s="' + s.e.getAttribute("data-s") + '"]' : s.e.hasAttribute("data-g") ? '[data-g="' + s.e.getAttribute("data-g") + '"]' : '[data-rk="' + s.e.getAttribute("data-rk") + '"]'; press(el.querySelector(q)); MG.Stage.fx("tile"); }
      else { if(s.seat != null){ q = el.querySelector('[data-t="' + s.seat + '"], .tg[data-seat="' + s.seat + '"]'); if(q && !/\b(sel|pick)\b/.test(id === "sgs" ? q.className : "")) press(q); } go = ready(); if(go && (s.tb || s.seat != null)) press(go); }
      eat = Date.now(); return true;
    }
    function ready(){ var l = g.go ? MG.$$(g.go, el) : []; for(var i = 0; i < l.length; i++) if(!l[i].disabled) return l[i]; return null; }
    function card(t){ var e = t.closest && t.closest(g.c), h = hand(); return e && (g.pick || (h && h.contains(e))) && el.contains(e) ? e : null; }
    function md(e){ if(e.button || Date.now() - (hold && hold.tt || 0) < 500) return; var c = card(e.target); if(c) start(c, e.clientX, e.clientY, false); }
    function mm(e){ if(hold && !hold.touch && drag(e.clientX, e.clientY)) e.preventDefault(); } function mu(e){ if(hold && !hold.touch) drop(e.clientX, e.clientY); }
    function ts(e){
      if(hold || e.touches.length !== 1){ if(hold) clear(); return; } var c = card(e.target), p = e.touches[0]; if(!c || !start(c, p.clientX, p.clientY, true)) return; var tg = e.target;   // 重畫以後原本的牌會被拿掉，手指的事件還是送到它身上，所以聽在它身上
      function mv(v){ var q = v.touches[0]; if(!hold) return; if(drag(q.clientX, q.clientY) && v.cancelable) v.preventDefault(); } function off(){ tg.removeEventListener("touchmove", mv); tg.removeEventListener("touchend", up); tg.removeEventListener("touchcancel", no); } function up(v){ off(); var q = v.changedTouches[0]; if(drop(q.clientX, q.clientY) && v.cancelable) v.preventDefault(); } function no(){ off(); clear(); }
      tg.addEventListener("touchmove", mv, { passive: false }); tg.addEventListener("touchend", up); tg.addEventListener("touchcancel", no);
    }
    function ck(e){ if(eat && Date.now() - eat < 350 && card(e.target)){ e.stopPropagation(); e.preventDefault(); } eat = 0; }

    function tidy(){
      if(ob) ob.disconnect(); try{ split(el); fan(); if(hold && hold.g) ghost(); plays(); first = false; told(); }catch(e){ if(window.console) console.warn("feel", e); } watch();
    }
    function told(){ if(x.tut || !can({}) || (!cards().length && !g.pick)) return; try{ if(localStorage.getItem("mm_drag")) return; localStorage.setItem("mm_drag", "1"); }catch(e){ return; } setTimeout(function(){ MG.toast(g.cell ? "可以直接把牌拖到地圖上 You can drag it onto the map" : "可以直接把牌拖到桌上 You can drag cards to the table", 4500); }, 1700); }
    function watch(){ if(ob) ob.observe(el, { childList: true, subtree: true }); }
    function size(){ first = true; tidy(); }
    ob = new MutationObserver(tidy); watch(); el.addEventListener("mousedown", md); el.addEventListener("touchstart", ts, { passive: true }); el.addEventListener("click", ck, true); window.addEventListener("mousemove", mm); window.addEventListener("mouseup", mu); window.addEventListener("resize", size); root.classList.add("fe"); root.classList.add(g.flat ? "fe-flat" : "fe-card");
    return function(){ clear(); if(ob) ob.disconnect(); ob = null; el.removeEventListener("mousedown", md); el.removeEventListener("touchstart", ts); el.removeEventListener("click", ck, true); window.removeEventListener("mousemove", mm); window.removeEventListener("mouseup", mu); window.removeEventListener("resize", size); };
  }
  MG.Feel = { on: on, G: G };
})();
