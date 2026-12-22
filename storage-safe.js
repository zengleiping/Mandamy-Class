/* 有些瀏覽器（隱私模式、App 內建瀏覽器、封鎖 Cookie）不給網頁用 localStorage，一碰就出錯，整頁會停住變空白。
   放在每一頁的最前面：不能用的話換成只存在記憶體裡的替身，頁面照樣能開，只是關掉後不記得設定。 */
(function(){
  ["localStorage", "sessionStorage"].forEach(function(k){
    try{ var s = window[k]; s.setItem("__mm_t", "1"); s.removeItem("__mm_t"); return; }catch(e){ try{ if(window[k] && window[k].length) return; }catch(e2){} }   // 空間滿了但讀得到：維持原樣
    var m = {}, api = { getItem: function(n){ n = String(n); return Object.prototype.hasOwnProperty.call(m, n) ? m[n] : null; }, setItem: function(n, v){ m[String(n)] = String(v); }, removeItem: function(n){ delete m[String(n)]; }, clear: function(){ m = {}; }, key: function(i){ return Object.keys(m)[i] || null; } };
    Object.defineProperty(api, "length", { get: function(){ return Object.keys(m).length; } });
    try{ Object.defineProperty(window, k, { value: api, configurable: true }); }catch(e3){}
  });
})();

/* 舊手機（舊版 Android 的 Chrome／WebView、舊 iPhone）缺少的功能在這裡補上，後面的程式才不會停住變空白。整個檔案要用最舊的寫法（ES5）。 */
(function(){
  var W = window, D = document;
  function def(o, k, f){ if(o && !o[k]) try{ Object.defineProperty(o, k, { value: f, configurable: true, writable: true }); }catch(e){ try{ o[k] = f; }catch(e2){} } }
  def(W, "globalThis", W);
  def(Array.prototype, "flat", function(d){ d = d === undefined ? 1 : d; return this.reduce(function(a, x){ return a.concat(Array.isArray(x) && d > 1 ? x.flat(d - 1) : x); }, []); });
  def(Array.prototype, "flatMap", function(f, t){ return Array.prototype.concat.apply([], this.map(f, t)); });
  def(Array.prototype, "at", function(i){ i = Math.trunc(i) || 0; return this[i < 0 ? this.length + i : i]; });
  def(Object, "fromEntries", function(it){ var o = {}; Array.from(it).forEach(function(p){ o[p[0]] = p[1]; }); return o; });
  def(String.prototype, "replaceAll", function(a, b){ return a instanceof RegExp ? this.replace(a, b) : this.split(a).join(typeof b === "function" ? b(a) : b); });
  def(W, "queueMicrotask", function(f){ Promise.resolve().then(f); });
  def(Promise, "allSettled", function(l){ return Promise.all(Array.from(l).map(function(p){ return Promise.resolve(p).then(function(v){ return { status: "fulfilled", value: v }; }, function(e){ return { status: "rejected", reason: e }; }); })); });
  def(Promise.prototype, "finally", function(f){ return this.then(function(v){ return Promise.resolve(f()).then(function(){ return v; }); }, function(e){ return Promise.resolve(f()).then(function(){ throw e; }); }); });
  if(!W.CSS) W.CSS = {};
  def(W.CSS, "escape", function(s){ return String(s).replace(/[^a-zA-Z0-9_\u0080-\uffff-]/g, "\\$&").replace(/^(-?)(\d)/, "$1\\3$2 "); });
  if(W.Element){
    def(Element.prototype, "closest", function(s){ var e = this; while(e && e.nodeType === 1){ if(e.matches(s)) return e; e = e.parentNode; } return null; });
    def(Element.prototype, "replaceChildren", function(){ while(this.firstChild) this.removeChild(this.firstChild); this.append.apply(this, arguments); });
    def(Element.prototype, "setPointerCapture", function(){}); def(Element.prototype, "releasePointerCapture", function(){}); def(Element.prototype, "hasPointerCapture", function(){ return false; });
    if(!("isConnected" in Node.prototype)) Object.defineProperty(Node.prototype, "isConnected", { get: function(){ return D.documentElement.contains(this); } });
  }
  // iOS 13 以前的 matchMedia 只有 addListener
  if(W.MediaQueryList && !MediaQueryList.prototype.addEventListener){ MediaQueryList.prototype.addEventListener = function(t, f){ this.addListener(f); }; MediaQueryList.prototype.removeEventListener = function(t, f){ this.removeListener(f); }; }
  // App 內建瀏覽器常常沒有剪貼簿功能：補一個舊方法，按「複製」才不會沒反應
  if(!navigator.clipboard) try{ Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: function(t){ return new Promise(function(ok, no){ var a = D.createElement("textarea"); a.value = t; a.style.cssText = "position:fixed;left:0;top:0;opacity:0;"; D.body.appendChild(a); a.focus(); a.select(); var r = false; try{ r = D.execCommand("copy"); }catch(e){} D.body.removeChild(a); if(r) ok(); else no(new Error("copy")); }); } } }); }catch(e){}
  if(W.Blob){
    var rd = function(b, how){ return new Promise(function(ok, no){ var r = new FileReader(); r.onload = function(){ ok(r.result); }; r.onerror = function(){ no(r.error); }; r[how](b); }); };
    def(Blob.prototype, "text", function(){ return rd(this, "readAsText"); }); def(Blob.prototype, "arrayBuffer", function(){ return rd(this, "readAsArrayBuffer"); });
  }
  if(W.CanvasRenderingContext2D) def(CanvasRenderingContext2D.prototype, "roundRect", function(x, y, w, h, r){ r = Math.min(Array.isArray(r) ? r[0] : (r || 0), w / 2, h / 2); this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r); this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath(); });
  if(!W.AbortController) W.AbortController = function(){ this.signal = undefined; this.abort = function(){}; };
  if(!W.BroadcastChannel) W.BroadcastChannel = function(){ this.postMessage = this.close = this.addEventListener = function(){}; };
  if(!W.ResizeObserver) W.ResizeObserver = function(cb){
    var self = this, els = [], tm = null;
    function chk(){ var ch = []; els.forEach(function(o){ var w = o.e.clientWidth, h = o.e.clientHeight; if(w !== o.w || h !== o.h){ o.w = w; o.h = h; ch.push({ target: o.e, contentRect: { width: w, height: h, left: 0, top: 0 } }); } }); if(ch.length) try{ cb(ch, self); }catch(e){} }
    this.observe = function(e){ els.push({ e: e, w: -1, h: -1 }); if(!tm) tm = setInterval(chk, 400); setTimeout(chk, 0); };
    this.unobserve = function(e){ els = els.filter(function(o){ return o.e !== e; }); }; this.disconnect = function(){ els = []; clearInterval(tm); tm = null; };
  };
  if(!W.IntersectionObserver) W.IntersectionObserver = function(cb){ var self = this; this.observe = function(e){ setTimeout(function(){ cb([{ target: e, isIntersecting: true, intersectionRatio: 1 }], self); }, 0); }; this.unobserve = this.disconnect = function(){}; };
  // 舊 iPhone（iOS 15.3 以前）沒有 <dialog>：沒補的話，所有視窗會攤在頁面上、按鈕也打不開
  if(!W.HTMLDialogElement){
    var dc = D.createElement("style"); dc.textContent = "dialog{display:none;} dialog[open]{display:block;position:fixed;left:0;right:0;top:0;bottom:0;margin:auto;width:-moz-fit-content;width:-webkit-fit-content;width:fit-content;height:-webkit-fit-content;height:fit-content;max-width:94vw;max-height:92vh;overflow:auto;z-index:100000;box-shadow:0 0 0 100vmax rgba(40,30,20,.35);background:#fff;color:#2B2320;}"; D.head.appendChild(dc);
    var P = HTMLElement.prototype, isD = function(e){ return e.localName === "dialog"; };
    P.show = P.showModal = function(){ if(isD(this)) this.setAttribute("open", ""); };
    P.close = function(v){ if(!isD(this) || !this.hasAttribute("open")) return; this.removeAttribute("open"); if(v !== undefined) this.returnValue = v; var ev = D.createEvent("Event"); ev.initEvent("close", false, false); this.dispatchEvent(ev); };
    if(!("open" in P)) Object.defineProperty(P, "open", { configurable: true, get: function(){ return this.hasAttribute("open"); }, set: function(v){ if(v) this.setAttribute("open", ""); else this.removeAttribute("open"); } });
    D.addEventListener("submit", function(e){ var f = e.target; if(f && f.getAttribute("method") === "dialog"){ var d = f.closest("dialog"); setTimeout(function(){ if(d) d.close(); }, 0); e.preventDefault(); } });
    D.addEventListener("keydown", function(e){ if(e.key === "Escape"){ var o = D.querySelectorAll("dialog[open]"); if(o.length) o[o.length - 1].close(); } });
  }
  // aspect-ratio（Chrome 88／iOS 15 以前沒有）：不補的話卡片、影片、格子高度會變成 0，看起來空空的
  var sup = false; try{ sup = !!(W.CSS.supports && CSS.supports("aspect-ratio", "1 / 1")); }catch(e){}
  if(!sup){
    var rules = null, busy = 0;
    var ratio = function(v){ var m = /([\d.]+)\s*(?:\/\s*([\d.]+))?/.exec(v); return m ? Number(m[1]) / Number(m[2] || 1) : 0; };
    var readRules = function(){ rules = []; [].forEach.call(D.querySelectorAll("style"), function(s){ var re = /([^{}]+)\{([^{}]*aspect-ratio\s*:\s*([^;}]+)[^{}]*)\}/g, m, t = s.textContent.replace(/\/\*[\s\S]*?\*\//g, ""); while((m = re.exec(t))){ var r = ratio(m[3]); if(r) rules.push([m[1].trim(), r]); } }); };
    var fixAR = function(){
      busy = 0; readRules();
      var put = function(e, r){ if(!r) return; var cs = getComputedStyle(e); if(cs.position === "fixed" || cs.display === "none") return; if(!e.__ar){ if(e.style.height && e.style.height !== "auto") return; e.__ar = 1; } var w = e.offsetWidth; if(!w) return; var h = Math.round(w / r); if(e.__arh !== h){ e.__arh = h; e.style.height = h + "px"; } };
      rules.forEach(function(q){ try{ [].forEach.call(D.querySelectorAll(q[0]), function(e){ put(e, q[1]); }); }catch(e){} });
      [].forEach.call(D.querySelectorAll('[style*="aspect-ratio"]'), function(e){ var m = /aspect-ratio\s*:\s*([^;]+)/.exec(e.getAttribute("style")); if(m){ e.setAttribute("data-ar", m[1]); } });
      [].forEach.call(D.querySelectorAll("[data-ar]"), function(e){ put(e, ratio(e.getAttribute("data-ar"))); });
    };
    var soon = function(){ if(!busy) busy = setTimeout(fixAR, 60); };
    if(W.MutationObserver) new MutationObserver(soon).observe(D.documentElement, { childList: true, subtree: true }); W.addEventListener("resize", soon); W.addEventListener("load", soon);
  }
})();

/* 學生的畫面不能是黑的或空白的：
   ① 這一頁超過幾秒還沒有任何看得到的東西，就顯示說明和「重新載入」，不留空白；有東西了就自己消失。
   ② 內嵌頁（簡報、生詞、遊戲）畫好以後會告訴外面的平台頁；平台頁一直等不到就自動重新載入那一塊。 */
(function(){
  var q = location.search, D = document;
  var stu = /[?&]role=student(&|$)/.test(q) || /[?&](class|solo|attempt)=/.test(q) || (/[?&]code=/.test(q) && /games\//.test(location.pathname));
  var embed = window.parent !== window;
  if(!stu && !embed) return;
  function seen(){   // 畫面範圍裡有沒有看得到的字、圖、畫布
    var b = D.body; if(!b || getComputedStyle(b).visibility === "hidden") return false;
    var vw = window.innerWidth, vh = window.innerHeight; if(vw < 40 || vh < 40 || D.hidden) return true;   // 還沒顯示出來的分頁不判斷
    function ok(e){ if(e.closest("#mm-guard")) return false; var r = e.getBoundingClientRect(); if(r.width < 4 || r.height < 4 || r.bottom <= 0 || r.right <= 0 || r.top >= vh || r.left >= vw) return false; var c = getComputedStyle(e); return c.visibility !== "hidden" && Number(c.opacity) > 0.05; }
    var w = D.createTreeWalker(b, NodeFilter.SHOW_TEXT, null, false), n, k = 0;
    while((n = w.nextNode()) && k < 6000){ k++; var p = n.parentNode; if(!p || /^(SCRIPT|STYLE|TEMPLATE|NOSCRIPT)$/.test(p.nodeName) || !/\S/.test(n.nodeValue)) continue; if(ok(p)) return true; }
    var m = D.querySelectorAll("img,canvas,svg,video,iframe,input,button"); for(var i = 0; i < m.length && i < 800; i++) if(ok(m[i])) return true;
    return false;
  }
  window.__mmSeen = seen;
  var bad = 0, told = false, box = null, errs = 0;
  window.addEventListener("error", function(e){ if(e && e.message) errs++; });
  function show(){
    if(box || !D.body) return;
    box = D.createElement("div"); box.id = "mm-guard"; box.style.cssText = "position:fixed;left:0;top:0;right:0;bottom:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:24px;background:#FAF7F2;color:#2B2320;text-align:center;font:18px/1.7 sans-serif;visibility:visible;";
    box.innerHTML = '<div>畫面還在載入…<br><span style="font-size:15px;color:#6B5F55;">Loading…</span><br><button type="button" style="margin-top:14px;font-size:18px;padding:12px 28px;border:0;border-radius:12px;background:#E8825A;color:#fff;">重新載入 Reload</button></div>';
    box.querySelector("button").onclick = function(){ location.reload(); }; D.body.appendChild(box);
  }
  function hide(){ if(box){ box.parentNode.removeChild(box); box = null; } }
  setInterval(function(){
    var s = false; try{ s = seen(); }catch(e){ s = true; }
    if(s){ bad = 0; hide(); if(embed && !told){ told = true; try{ parent.postMessage({ mm: "painted" }, "*"); }catch(e){} } }
    else if(stu && ++bad >= 4) show();
  }, 700);
})();
