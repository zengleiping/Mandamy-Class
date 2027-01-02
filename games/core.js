/* 曼米中文 · 生詞遊戲：共用工具（出題範圍、拼音、翻譯、計分、Firebase）
   所有遊戲共用 window.MG；各遊戲（match.js、blast.js）只負責畫面和玩法。 */
(function(){
  var MG = window.MG = window.MG || {};
  MG.qs = new URLSearchParams(location.search);
  MG.esc = function(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){ return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  MG.$ = function(sel, root){ return (root || document).querySelector(sel); };
  MG.$$ = function(sel, root){ return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  MG.clamp = function(v, a, b){ return Math.max(a, Math.min(b, v)); };

  // ---------- 亂數（同一個種子＝同樣的題目順序：即時遊戲大家拿到一樣的題目） ----------
  MG.hash = function(s){ var h = 2166136261; s = String(s); for(var i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  MG.rng = function(seed){
    var a = (typeof seed === "number" ? seed : MG.hash(seed)) >>> 0 || 1;
    return function(){ a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  };
  MG.shuffle = function(arr, rnd){ var a = arr.slice(); rnd = rnd || Math.random; for(var i = a.length - 1; i > 0; i--){ var j = Math.floor(rnd() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
  MG.newSeed = function(){ return Math.floor(Math.random() * 2147483646) + 1; };

  // ---------- 拼音 ----------
  var MARKS = { "ā": "a1", "á": "a2", "ǎ": "a3", "à": "a4", "ē": "e1", "é": "e2", "ě": "e3", "è": "e4", "ī": "i1", "í": "i2", "ǐ": "i3", "ì": "i4", "ō": "o1", "ó": "o2", "ǒ": "o3", "ò": "o4", "ū": "u1", "ú": "u2", "ǔ": "u3", "ù": "u4", "ǖ": "ü1", "ǘ": "ü2", "ǚ": "ü3", "ǜ": "ü4", "ń": "n2", "ň": "n3", "ǹ": "n4", "ḿ": "m2" };
  var TONED = { a: "āáǎà", e: "ēéěè", i: "īíǐì", o: "ōóǒò", u: "ūúǔù", "ü": "ǖǘǚǜ" };
  // 一個音節：字母＋聲調數字 → 標調（ni3 → nǐ；ma 或 ma0／ma5 → 輕聲 ma）
  function markSyl(letters, tone){
    letters = letters.replace(/v|u:/g, "ü");
    tone = Number(tone) || 0; if(tone < 1 || tone > 4) return letters;
    var i = letters.search(/[ae]/); if(i < 0){ var j = letters.indexOf("ou"); i = j >= 0 ? j : -1; }
    if(i < 0){ for(var k = letters.length - 1; k >= 0; k--){ if("aeiouü".indexOf(letters[k]) >= 0){ i = k; break; } } }
    if(i < 0) return letters;
    var ch = letters[i]; return letters.slice(0, i) + TONED[ch][tone - 1] + letters.slice(i + 1);
  }
  // 「ni3 hao3」「xie4xie0」「ma1ma」→ nǐ hǎo、xièxie、māma（0、5 或不打＝輕聲）。已經是標調的拼音原樣留著
  MG.pyNum = function(s){
    return String(s || "").replace(/([a-zA-ZüÜ:]+)([0-5]?)/g, function(m, letters, tone){
      if(!tone && !/[0-5]/.test(m)) return letters.replace(/v/g, "ü").replace(/V/g, "Ü");
      var low = letters.toLowerCase(), cap = letters[0] !== low[0];
      var out = markSyl(low, tone); return cap ? out[0].toUpperCase() + out.slice(1) : out;
    });
  };
  // 標調拼音拆成音節：[{l:"ni",t:3},{l:"hao",t:3}]；音節之間要有空格才拆得準，黏在一起的用漢字字數再切
  MG.pySyllables = function(py, zh){
    var toks = String(py || "").toLowerCase().replace(/[^a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜüńňǹḿ\s'’-]/g, " ").split(/[\s'’-]+/).filter(Boolean);
    var out = [];
    toks.forEach(function(tk){
      var l = "", t = 0, parts = [];
      Array.from(tk).forEach(function(ch){
        if(MARKS[ch]){ if(t && l){ parts.push({ l: l, t: t }); l = ""; t = 0; } l += MARKS[ch][0]; t = Number(MARKS[ch][1]); }
        else l += ch;
      });
      if(l) parts.push({ l: l, t: t });
      // 「nǐhǎo」：遇到第二個聲調就切，但聲母要歸到後一個音節（ni3h ao3 → ni3 hao3）
      for(var i = 1; i < parts.length; i++){
        var prev = parts[i - 1], m = /([bpmfdtnlgkhjqxzcsrwy]+h?)$/.exec(prev.l);
        if(m && m[1].length < prev.l.length && !/[aeiouü]$/.test(prev.l.slice(0, -m[1].length)) === false){ parts[i].l = m[1] + parts[i].l; prev.l = prev.l.slice(0, -m[1].length); }
      }
      out = out.concat(parts);
    });
    return out;
  };
  // 學生打的拼音（數字標調）對不對：字母要一樣，每個音節後面的數字＝聲調（0、5 或不打＝輕聲）
  MG.pyCheck = function(input, expected){
    var syl = MG.pySyllables(expected); if(!syl.length) return false;
    var s = String(input || "").toLowerCase().replace(/u:|v/g, "ü").replace(/[\s'’-]+/g, "");
    // 學生直接打標調拼音也算
    s = Array.from(s).map(function(ch){ return MARKS[ch] ? MARKS[ch][0] + "\u0001" + MARKS[ch][1] : ch; }).join("");
    s = s.replace(/([a-zü]*)\u0001(\d)([a-zü]*)/g, function(m, a, d, b){ return a + b + d; });
    var pos = 0;
    for(var i = 0; i < syl.length; i++){
      var L = syl[i].l; if(s.substr(pos, L.length) !== L) return false; pos += L.length;
      var t = 0; if(/[0-5]/.test(s[pos] || "")){ t = Number(s[pos]); pos++; } if(t === 5) t = 0;
      if(t !== (syl[i].t || 0)) return false;
    }
    return pos === s.length;
  };
  // 拼音轉數字標調（給學生看正確答案怎麼打）：nǐ hǎo → ni3 hao3
  MG.pyToNum = function(py){ return MG.pySyllables(py).map(function(x){ return x.l + (x.t || ""); }).join(" "); };

  // ---------- 文字縮小到放得下（按鈕裡的字不換行，太長就把字縮小） ----------
  MG.fit = function(el, max, min){
    if(!el) return; max = max || parseFloat(el.dataset.fmax) || 28; min = min || parseFloat(el.dataset.fmin) || 11;
    el.style.whiteSpace = "nowrap"; el.style.wordBreak = ""; var size = max; el.style.fontSize = size + "px";
    var box = el.parentElement, cw = el.clientWidth || (box && box.clientWidth) || 0;
    if(!cw) return;
    var guard = 0;
    while(size > min && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 2) && guard++ < 40){ size = Math.max(min, size * 0.9); el.style.fontSize = size + "px"; }
    // 牌子很小的地方（data-two）：縮到太小或還是放不下，就改成兩行，字大一點
    if(el.dataset.two && / /.test(el.textContent.trim()) && (size < 15 || el.scrollWidth > el.clientWidth + 1)){
      el.style.whiteSpace = "normal"; el.style.wordBreak = "keep-all"; size = Math.min(max, 19); guard = 0; el.style.fontSize = size + "px";
      while(size > 9 && (el.scrollWidth > el.clientWidth + 1 || el.offsetHeight > size * 2.5) && guard++ < 30){ size *= 0.94; el.style.fontSize = size + "px"; }
    }
  };
  MG.fitAll = function(root){ MG.$$(".fit", root).forEach(function(el){ MG.fit(el); }); };

  MG.en = function(zh, en){ return zh + '<span class="en">' + en + '</span>'; };
  // 中文只在標點後面換行。引號旁邊（像「朋友」的圖）一行放得下就不拆開。
  // iPhone 的瀏覽器遇到 keep-all 連標點後面都不換行：自己放可以換行的點（wbr）；其他瀏覽器在引號旁邊會換行：放一個不准換行的字（U+2060）
  var BK = null, WJ = "\u2060", BP = "，。！？；：、…）】", BQ = "」』》", BO = "「『《", BH = /[\u3400-\u9fff]/, BX = /^(BR|P|DIV|H2|H3|H4|SMALL|LI|BUTTON|UL)$/, BY = /[，。！？；：、…」』》）】「『《（【]/;
  // 新的 Safari（26 版）又不一樣：keep-all 會在「 的後面、」和。的中間換行。改用一般的換行（標點的規則是對的），不可以斷的地方自己用 U+2060 黏起來（2）
  function noBrk(){ var d = document.createElement("div"), h, k; d.style.cssText = "position:absolute;left:0;top:0;visibility:hidden;width:42px;font-size:20px;line-height:20px;word-break:keep-all"; d.textContent = "字，字"; document.body.appendChild(d); h = d.offsetHeight; d.textContent = "「字字字"; k = d.offsetHeight; document.body.removeChild(d); if(k > 30) document.documentElement.classList.add("brn"); return k > 30 ? 2 : h > 0 && h < 30 ? 1 : 0; }
  function em(s){ for(var i = 0, n = 0, c; i < s.length; i++){ c = s.charCodeAt(i); n += c === 0x2060 || c === 0x200b ? 0 : c < 0x2000 ? .56 : 1; } return n; }
  function spot(a, b){   // 兩個字中間：s 本來就可以換行、w 標點後面、q 引號旁邊（看放不放得下）、空的是不可以
    if(a === "\n" || b === "\n" || a === " " || a === "　" || a === "\u200b" || b === "\u200b") return "s"; if(a === WJ || b === WJ || b === " " || (BP + BQ).indexOf(b) >= 0) return "";
    if(BP.indexOf(a) >= 0 || ("（【".indexOf(b) >= 0 && BO.indexOf(a) < 0)) return "w"; return (BQ.indexOf(a) >= 0 && BH.test(b)) || (BO.indexOf(b) >= 0 && BH.test(a)) ? "q" : "";
  }
  function spots(s, cpl){
    var o = [], i, k, l, c0 = 0, n = s.length; for(i = 1; i < n; i++) o[i] = spot(s.charAt(i - 1), s.charAt(i));
    for(i = 1; i <= n; i++) if(i === n || o[i] === "w" || o[i] === "s"){ l = em(s.slice(c0, i)) > cpl; for(k = c0 + 1; k < i; k++) if(o[k] === "q") o[k] = l ? "w" : "j"; c0 = i; }
    return o;
  }
  function wide(e){ var c = window.getComputedStyle(e); return { e: e, n: (e.clientWidth - (parseFloat(c.paddingLeft) || 0) - (parseFloat(c.paddingRight) || 0)) / ((parseFloat(c.fontSize) || 16) + Math.max(0, parseFloat(c.letterSpacing) || 0)) - .04 }; }
  function stick(x, l, s, o){   // 一段一行放得下的：裡面每個字都黏住；放不下的那一段就讓它自己換行
    var n = s.length, i, k, c0 = 0, Z = /[\u02c7-\u02d9\u3105-\u312f\ud800-\udfff]/; for(i = 1; i <= n; i++) if(i === n || o[i] === "w" || o[i] === "s"){ if(em(s.slice(c0, i)) > x.n) for(k = c0 + 1; k < i; k++) o[k] = "x"; c0 = i; }
    l.forEach(function(q){
      var t = q.n.nodeValue, f = "", a = 0, i, p, u, v; for(i = 1; i <= t.length; i++){ p = q.a + i; if(p >= n) break; if(o[p] !== "" && o[p] !== "j") continue; u = s.charAt(p - 1); v = s.charAt(p); if(u === WJ || v === WJ || u === "\u00a0" || v === "\u00a0" || (u < "\u0100" && v < "\u0100") || (Z.test(u) && Z.test(v))) continue; f += t.slice(a, i) + WJ; a = i; }
      if(a) q.n.nodeValue = f + t.slice(a);
    });
  }
  function brkOne(x){
    var w = document.createTreeWalker(x.e, 5, null, false), l = [], s = "", n, o, p = null;
    while((n = w.nextNode())){
      if(n.nodeType === 1){ if(BX.test(n.nodeName)) s += "\n"; continue; } if(!n.nodeValue) continue;
      if(p && p !== n.parentNode && BX.test(p.nodeName) && !p.contains(n)) s += "\n"; p = n.parentNode; l.push({ n: n, a: s.length }); s += n.nodeValue;
    }
    if(!(BK === 2 ? BH : BY).test(s)) return; o = spots(s, x.n); if(BK === 2) return stick(x, l, s, o);
    l.forEach(function(q){
      var t = q.n.nodeValue, c = [], i, a = 0, f, want = BK ? "w" : "j", nx = q.n.nextSibling; for(i = 1; i <= t.length; i++) if(o[q.a + i] === want && !(i === t.length && nx && nx.nodeName === "WBR")) c.push(i); if(!c.length) return;
      if(!BK){ f = ""; c.forEach(function(j){ f += t.slice(a, j) + WJ; a = j; }); q.n.nodeValue = f + t.slice(a); return; }
      if(/flex|grid/.test(window.getComputedStyle(q.n.parentNode).display)) return; f = document.createDocumentFragment();
      c.forEach(function(j){ f.appendChild(document.createTextNode(t.slice(a, j))); f.appendChild(document.createElement("wbr")); a = j; }); if(a < t.length) f.appendChild(document.createTextNode(t.slice(a))); q.n.parentNode.replaceChild(f, q.n);
    });
  }
  MG.brk = function(root, sel, grow){ if(!root) return; if(BK === null) BK = noBrk(); var l = (sel ? MG.$$(sel, root) : [root]).filter(function(e){ return e.offsetWidth; }); l.forEach(glue1); l.map(wide).map(function(x){ if(grow && BK === 2) x.n = 99; return x; }).forEach(brkOne); };   // 先全部量好再改，不要一邊改一邊量。grow＝會自己撐寬的按鈕：每一段都黏住，按鈕才會撐到放得下
  // 「超過 10 人」：數字跟旁邊的中文不要拆成兩行；「① 放一張」也一樣
  function glue1(e){ var w = document.createTreeWalker(e, 4, null, false), n, v; while((n = w.nextNode())){ v = n.nodeValue.replace(/([\u3400-\u9fff]) (?=\d)/g, "$1\u00a0").replace(/(\d) (?=[\u3400-\u9fff])/g, "$1\u00a0").replace(/(\d)～(?=\d)/g, "$1\u2060～\u2060").replace(/([①-⑳]) (?=\S)/g, "$1\u00a0"); if(v !== n.nodeValue) n.nodeValue = v; } }
  MG.glue = function(root, sel){ MG.$$(sel, root).forEach(glue1); };
  // 裁判的拍子：桌遊的裁判在老師的網頁上，老師切到別的分頁（放簡報、改作業）時瀏覽器會把計時器放慢，Chrome 五分鐘後一分鐘才跑一次，學生那邊就像卡住。
  // 網頁藏起來的時候改由背景執行緒數拍子，不會被放慢；瀏覽器不給用執行緒就照舊。回傳「停掉」的函式
  // 中間停了 8 秒以上（闔上電腦、iPad 切到別的 App）會把停了多久傳給 f
  var BU = {};
  MG.beat = function(f0, ms){
    var w = null, last = Date.now(), f = function(){ var n = Date.now(), g = n - last; last = n; f0(g > ms + 8000 ? g : 0); }, t = setInterval(f, ms);
    try{ w = new Worker(BU[ms] = BU[ms] || URL.createObjectURL(new Blob(["setInterval(function(){ postMessage(0); }, " + ms + ");"], { type: "text/javascript" }))); w.onmessage = function(){ if(document.hidden) f(); }; }catch(e){ w = null; }
    return function(){ clearInterval(t); if(w){ w.onmessage = null; w.terminate(); w = null; } };
  };
  // 等別人的時候手機不要自己鎖屏（一鎖就斷線），老師投影的電腦也不要睡著；超過 min 分鐘沒有人碰就放手，不浪費電。min＝0：不用了
  // iPhone 要在手指點的時候才准要求，切出去再回來也要重新要求，所以每次點畫面都看一下還在不在
  var wk = { min: 0, at: 0, lock: null, busy: false, set: false };
  function wkOff(){ var l = wk.lock; wk.lock = null; if(l) try{ l.release().catch(function(){}); }catch(e){} }
  function wkAsk(){
    wk.at = Date.now(); if(!wk.min || wk.lock || wk.busy || document.hidden || !navigator.wakeLock) return; wk.busy = true;
    try{ navigator.wakeLock.request("screen").then(function(l){ wk.busy = false; if(wk.lock) wkOff(); wk.lock = l; l.addEventListener("release", function(){ if(wk.lock === l) wk.lock = null; }); if(!wk.min) wkOff(); }, function(){ wk.busy = false; }); }catch(e){ wk.busy = false; }
  }
  MG.awake = function(min){
    wk.min = min || 0; if(!min){ wkOff(); return; }
    if(!wk.set){ wk.set = true; ["click", "touchend", "keydown", "visibilitychange"].forEach(function(e){ document.addEventListener(e, wkAsk, true); }); setInterval(function(){ if(wk.lock && Date.now() - wk.at > wk.min * 60000) wkOff(); }, 30000); }
    wkAsk();
  };
  // 短訊息：同一句連按很多次只延長時間；新的一句來了，看過的舊句先收掉，剛剛才出現的就排在它旁邊，不會疊在一起
  var TS = [];
  MG.toast = function(msg, ms){
    var at = Date.now(), o = TS.filter(function(q){ return q.m === msg && q.el.isConnected; })[0]; if(o){ clearTimeout(o.t); o.t = setTimeout(o.off, ms || 2600); return; }
    TS.slice().forEach(function(q){ if(at - q.at > 900 || TS.length > 2) q.rm(); });
    var t = document.createElement("div"); t.className = "mg-toast"; var en = /^([\s\S]*[\u3000-\u30ff\u3400-\u9fff\uff00-\uffef…])\s+([A-Z][^\u3000-\u9fff\uff00-\uffef]*[\s.!?'][^\u3000-\u9fff\uff00-\uffef]*)(（[^）]*）)?$/.exec(msg);   // 中文一行，英文小一點放下面
    t.textContent = en ? en[1] + (en[3] || "") : msg; if(en){ var sm = document.createElement("small"); sm.textContent = en[2]; t.appendChild(sm); } document.body.appendChild(t); MG.glue(document, ".mg-toast"); MG.brk(t);
    var p = TS[TS.length - 1]; if(p){ if(document.documentElement.classList.contains("gm")) t.style.top = p.el.offsetTop + p.el.offsetHeight + 8 + "px"; else t.style.bottom = window.innerHeight - p.el.offsetTop + 8 + "px"; }
    o = { m: msg, el: t, at: at, rm: function(){ clearTimeout(o.t); t.remove(); TS = TS.filter(function(q){ return q !== o; }); }, off: function(){ t.classList.remove("on"); o.t = setTimeout(o.rm, 300); o.m = null; } }; TS.push(o);
    setTimeout(function(){ t.classList.add("on"); }, 10); o.t = setTimeout(o.off, ms || 2600);
  };
  MG.fmtTime = function(ms){ ms = Math.max(0, ms || 0); var s = Math.floor(ms / 1000), m = Math.floor(s / 60); return m + ":" + String(s % 60).padStart(2, "0"); };
  MG.fmtSec = function(ms){ return (Math.max(0, ms || 0) / 1000).toFixed(1) + " 秒"; };

  // ---------- 遊戲清單（標題、至少要幾個生詞） ----------
  MG.GAME_INFO = {
    match: { title: "配對 Match", need: 3 },
    blast: { title: "Blast", need: 4 },
    quiz:  { title: "快問快答 Quiz", need: 4 },
    order: { title: "聽音排序 Listen & Order", need: 3 },
    cards: { title: "翻卡選題 Card Pick", need: 6 },
    whack: { title: "打貓咪 Whack-a-Cat", need: 4 },
    find:  { title: "找東西 Find It", need: 0 },
    joker: { title: "小丑牌對戰 Joker Battle", need: 5 },
    avalon: { title: "阿瓦隆 Avalon", need: 0 }
  };
  // 牌桌遊戲（拉密、三國殺、麻將…）：模組在 MG.TG，設定、說明、要不要生詞都寫在自己的檔案
  // 一個人玩的時候自己的名字是「你 You」：紀錄的句子裡，中文只寫「你」，英文寫 You／Your，動詞也要對。r ＝ [中文, 英文, …]
  MG.youLog = function(r){
    var N = /<b>你 You<\/b>('s)?/g, V = { is: "are", was: "were", has: "have", does: "do", "doesn't": "don't", loses: "lose" };
    r[0] = String(r[0] || "").replace(N, "<b>你</b>");
    r[1] = String(r[1] || "").replace(N, function(_, s, at){ var w = s ? "your" : "you"; return "<b>" + (at ? w : w.charAt(0).toUpperCase() + w.slice(1)) + "</b>"; }).replace(/(<b>[Yy]ou<\/b>) ([a-z']+)/, function(_, y, v){ return y + " " + (V[v] || v.replace(/^(ask|flip|take|make|skip|play|draw|use|get|need|want)s$/, "$1")); });
    return r;
  };
  MG.isTable = function(g){ return !!(MG.TG && MG.TG[g]); };
  MG.gameTitle = function(g){ if(MG.isTable(g)) return MG.TG[g].title; return (MG.GAME_INFO[g] || MG.GAME_INFO.blast).title; };
  // 一行說明這局怎麼玩（等待室、作業連結頁用）；c 是那個遊戲自己的設定（cfg.match／blast／quiz／order）
  MG.gameSummary = function(game, c, phon){
    c = c || {};
    if(game === "match") return "配對 Match・" + (c.mode === "timed" ? "限時 " + c.seconds + " 秒" : "比速度") + "・" + MG.ph((MG.MATCH_PAIRS || {})[c.pair] || "", phon);
    if(game === "whack") return "打貓咪 Whack-a-Cat・" + MG.ph((MG.WHACK_Q || {})[c.q || "w2p"] || "", phon) + (c.seconds ? "・" + c.seconds + " 秒" : "") + (c.lives ? "・" + c.lives + " 條命" : "");
    if(game === "find") return MG.Find ? MG.Find.summary(c) : "找東西 Find It";
    if(MG.isTable(game)) return MG.TG[game].summary(c);
    if(game === "avalon") return MG.Avalon ? MG.Avalon.summary(c) : "阿瓦隆 Avalon";
    if(game === "joker") return MG.Joker ? MG.Joker.summary(c) : "小丑牌對戰 Joker Battle";
    if(game === "cards") return MG.Cards ? MG.Cards.summary(c, phon) : "翻卡選題 Card Pick";
    if(game === "quiz") return "快問快答 Quiz・" + MG.ph((MG.QUIZ_Q || {})[c.q || "mix"] || "", phon) + "・" + (c.count || 10) + " 題・每題 " + (c.sec || 15) + " 秒";
    if(game === "order") return "聽音排序 Listen & Order・" + (c.flow === "memory" ? "考記憶・" : "") + (c.mode === "score" ? "累積分數，沒有淘汰" : "生存（" + (c.lives || 2) + " 條命" + (c.comeback !== false ? "，可以復活" : "") + "）") + "・" + (c.start || 2) + "～" + (c.maxLen === 0 || c.maxLen === "0" ? "全部" : c.maxLen || 6) + " 個詞";
    return "Blast・" + (c.input === "type" ? "打拼音" : MG.ph((MG.BLAST_Q || {})[c.q] || "", phon));
  };
  // 由共用時鐘排程的遊戲（快問快答、聽音排序）：全班同一秒進到同一題，不用老師一題一題按下一題
  // 只能開即時多人的遊戲（沒有作業連結、也沒有單人練習）
  MG.isLiveOnly = function(g){ return g === "cards" || g === "find" || g === "avalon"; };
  // 不用生詞的遊戲：找東西、小丑牌對戰的原版（一般撲克牌）
  MG.noWords = function(c){ if(MG.isTable(c.game)) return !MG.TG[c.game].words(c[c.game]); return c.game === "find" || c.game === "avalon" || (c.game === "joker" && (c.joker || {}).ver === "poker"); };
  MG.isSynced = function(g){ return g === "quiz" || g === "order"; };

  // ---------- 朗讀 ----------
  // 優先用曼米語音伺服器的自然語音（跟平台生詞發音同一個，預設「曉臻」）：先把每個詞下載好，用 WebAudio 播。
  // 這樣聲音自然、速度由我們控制，每個詞的長度固定，全班聽到的節奏一樣，也不受裝置內建語音好壞影響。
  // 伺服器連不上（或這個詞還沒載好）才改用裝置內建的中文語音（優先「雅婷」等台灣語音）。
  MG.TTS_VOICES = [["zh-TW-HsiaoChenNeural", "曉臻／曉珍（女）"], ["zh-TW-HsiaoYuNeural", "曉雨（女）"], ["zh-TW-YunJheNeural", "雲哲（男）"]];
  var T = MG.tts = { buf: {}, pend: {}, down: 0 };
  function tkey(text, o){ return (o.voice || MG.TTS_VOICES[0][0]) + "|" + (o.rate || 1) + "|" + text; }
  T.srv = function(){ var u = ""; try{ u = localStorage.getItem("mm_tts_server") || ""; }catch(e){} if(!u) u = window.MM_TTS_SERVER || ""; return String(u).replace(/\/+$/, ""); };
  // 免費主機閒置會休眠：先叫醒，真的要播的時候大多已經醒了
  T.maxRate = null;
  // 問伺服器念得到多快（/health 的 maxRate；舊版沒有這個欄位＝1.2）。順便叫醒休眠的主機。
  T.probe = function(){
    if(T.maxRate != null) return Promise.resolve(T.maxRate);
    if(T.probing) return T.probing;
    var s = T.srv(); if(!s){ T.maxRate = 1.2; return Promise.resolve(1.2); }
    T.probing = (async function(){
      var ctl = new AbortController(), to = setTimeout(function(){ ctl.abort(); }, 45000);
      try{ var r = await fetch(s + "/health", { mode: "cors", signal: ctl.signal }), j = await r.json(); T.maxRate = Number(j && j.maxRate) || 1.2; return T.maxRate; }
      catch(e){ T.probing = null; return 1.2; }   // 這次沒問到（例如主機還在醒）：先當 1.2，下次再問
      finally{ clearTimeout(to); }
    })();
    return T.probing;
  };
  T.wake = function(){ T.probe(); };
  T.ready = function(text, o){ return T.buf[tkey(text, o || {})] || null; };
  T.load = function(text, o){
    o = o || {}; var k = tkey(text, o);
    if(T.buf[k]) return Promise.resolve(T.buf[k]);
    if(T.pend[k]) return T.pend[k];
    var srv = T.srv(), ctx = MG.audioCtx && MG.audioCtx();
    if(!srv || !ctx || !text) return Promise.resolve(null);
    var p = (async function(){
      var ctl = new AbortController(), to = setTimeout(function(){ ctl.abort(); }, o.timeout || 15000);
      try{
        // 要的速度比伺服器念得到的快：伺服器念到它的上限，剩下的用播放速度補（會稍微變尖一點）
        var want = o.rate || 1, eff = want > 1.2 ? Math.min(want, await T.probe()) : want;
        var r = await fetch(srv + "/api/tts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: text, rate: eff, voice: o.voice || MG.TTS_VOICES[0][0] }), signal: ctl.signal });
        if(!r.ok) throw new Error("http " + r.status);
        var ab = await r.arrayBuffer();
        var buf = await new Promise(function(res, rej){ var q = ctx.decodeAudioData(ab, res, rej); if(q && q.then) q.then(res, rej); });
        if(want / eff > 1.001) buf.mmExtra = want / eff;
        return buf;
      } finally { clearTimeout(to); }
    })().then(function(b){ delete T.pend[k]; if(b) T.buf[k] = b; return b; }, function(){ delete T.pend[k]; return null; });
    T.pend[k] = p; return p;
  };
  // 一批詞先下載好（同時 3 個）；回傳成功幾個
  T.preload = async function(texts, o){
    var list = [], seen = {}; (texts || []).forEach(function(t){ if(t && !seen[t]){ seen[t] = 1; list.push(t); } });
    var i = 0, ok = 0; T.wake();
    // 每個詞最多試 3 次（免費主機剛醒來或偶爾失敗時，不要因為一次失敗就缺詞）
    async function worker(){ while(i < list.length){ var t = list[i++], b = null; for(var n = 0; n < 3 && !b; n++){ if(n) await new Promise(function(r){ setTimeout(r, 800 * n); }); b = await T.load(t, Object.assign({ timeout: 30000 }, o || {})); } if(b) ok++; } }
    await Promise.all([worker(), worker(), worker()]); return ok;
  };

  // 裝置內建語音（備用）：曉臻（曉珍）> 其他台灣語音 > 任何中文語音
  var voiceCache = null;
  function zhVoice(){
    if(!window.speechSynthesis) return null;
    var vs = speechSynthesis.getVoices() || [];
    if(voiceCache && vs.indexOf(voiceCache) >= 0) return voiceCache;
    var best = null, bs = -1;
    vs.forEach(function(v){
      var lang = String(v.lang || "").replace("_", "-"); if(!/^zh/i.test(lang) && !/曉臻|曉珍|HsiaoChen/i.test(v.name)) return;
      var n = 1; if(/曉臻|曉珍|HsiaoChen/i.test(v.name)) n += 100; if(/^zh-TW$/i.test(lang)) n += 40; if(/Taiwan|臺灣|台灣/i.test(v.name)) n += 30; if(/Mei-?Jia|美佳/i.test(v.name)) n += 20; if(/Natural|Online/i.test(v.name)) n += 5; if(/Zhiwei|志偉|Danny|Li-?mu|Yunjhe|YunJhe|雲哲|Kangkang|Yunyang|\bMale\b|男/i.test(v.name)) n -= 80;   // 已知的男聲往後排
      if(n > bs){ bs = n; best = v; }
    });
    voiceCache = best; return best;
  }
  if(window.speechSynthesis){ try{ speechSynthesis.onvoiceschanged = function(){ voiceCache = null; }; }catch(e){} }
  // iOS／Safari 要有人點過畫面才允許朗讀：第一次點畫面時先「無聲」念一下，之後定時自動播放才有聲音
  document.addEventListener("pointerdown", function unlock(){
    document.removeEventListener("pointerdown", unlock, true);
    try{ if(window.speechSynthesis){ var u = new SpeechSynthesisUtterance(" "); u.volume = 0; speechSynthesis.speak(u); } }catch(e){}
  }, true);
  MG.canSpeak = function(){ return !!window.speechSynthesis || !!T.srv(); };
  MG.hasZhVoice = function(){ return !!zhVoice() || !!T.srv(); };
  function playBuf(b, done){
    var ctx = MG.audioCtx && MG.audioCtx(); if(!ctx) return null;
    try{ var s = ctx.createBufferSource(); s.buffer = b; if(b.mmExtra) s.playbackRate.value = b.mmExtra; s.connect(ctx.destination); s.onended = done || null; s.start(); return s; }catch(e){ return null; }
  }
  // 念一個詞；o = { rate, voice, done }。done 在念完（或念不出來、逾時）時呼叫一次；回傳取消用的函式
  MG.speak = function(text, o){
    o = o || {}; var fin = false, timer = 0, src = null;
    var done = function(){ if(fin) return; fin = true; clearTimeout(timer); if(o.done) o.done(); };
    var b = o.device ? null : T.ready(text, o);
    if(b){
      src = playBuf(b, done);
      if(src){ timer = setTimeout(done, b.duration * 1000 / (b.mmExtra || 1) + 600); return function(){ fin = true; clearTimeout(timer); try{ src.stop(); }catch(e){} }; }
    } else {
      if(!o.device) T.load(text, o);   // 這次先用裝置語音；順便下載，下次就用自然語音
      if(T.srv() && !o.quiet && !document.querySelector(".tg-stu, .tut") && Date.now() - (MG.speak.lastNote || 0) > 60000){ MG.speak.lastNote = Date.now(); MG.toast("語音伺服器還沒準備好，先用裝置內建的語音（聲音可能不一樣） Using the voice on your device", 4500); }
    }
    if(!window.speechSynthesis || !text){ setTimeout(done, 0); return function(){}; }
    try{
      var u = new SpeechSynthesisUtterance(String(text)), v = zhVoice();
      u.lang = (v && v.lang) || "zh-TW"; if(v) u.voice = v; u.rate = MG.clamp(o.rate || 1, 0.5, 1.6); u.onend = done; u.onerror = done;
      speechSynthesis.speak(u);
      timer = setTimeout(done, 1500 + String(text).length * 500);   // 有些瀏覽器不會觸發 onend
    }catch(e){ setTimeout(done, 0); }
    return function(){ fin = true; clearTimeout(timer); };
  };
  // 依序念一串詞。o = { rate, voice, gap, starts, each(k), done }
  //   starts：每個詞「開始念」的時間（毫秒，從頭算）。有給就照這個節奏念（全班一樣）；沒給就一個念完、停 gap 毫秒再念下一個。
  MG.speakSeq = function(texts, o){
    o = o || {}; var stopped = false, tms = [], cancels = [], bufs = texts.map(function(t){ return T.ready(t, o); }), all = bufs.every(Boolean) && !!(MG.audioCtx && MG.audioCtx());
    try{ if(window.speechSynthesis) speechSynthesis.cancel(); }catch(e){}
    texts.forEach(function(t){ if(!T.ready(t, o)) T.load(t, o); });
    var gap = o.gap == null ? 300 : o.gap, starts = o.starts, acc = 0, ends = 0;
    if(!starts){ starts = []; texts.forEach(function(t, i){ starts.push(acc); acc += (all ? bufs[i].duration * 1000 / (bufs[i].mmExtra || 1) : String(t).length * 330 + 400) + gap; }); }
    texts.forEach(function(t, i){
      var d = all ? bufs[i].duration * 1000 / (bufs[i].mmExtra || 1) : String(t).length * 330 + 400; ends = Math.max(ends, starts[i] + d);
      tms.push(setTimeout(function(){
        if(stopped) return; if(o.each) o.each(i);
        if(all){ var s = playBuf(bufs[i]); if(s) cancels.push(function(){ try{ s.stop(); }catch(e){} }); }
        else cancels.push(MG.speak(t, { rate: o.rate, voice: o.voice, device: true, quiet: i > 0 }));   // 整串都用同一個聲音：沒全部載好就整串用裝置語音，不混著播
      }, starts[i]));
    });
    tms.push(setTimeout(function(){ if(!stopped && o.done) o.done(); }, ends + 150));
    return function(){ stopped = true; tms.forEach(clearTimeout); cancels.forEach(function(c){ try{ c(); }catch(e){} }); try{ if(window.speechSynthesis) speechSynthesis.cancel(); }catch(e){} };
  };

  // ---------- 小視窗 ----------
  MG.dialog = function(html, opts){
    opts = opts || {};
    var d = document.createElement("dialog"); d.className = "mg-dlg" + (opts.wide ? " wide" : ""); d.innerHTML = html; document.body.appendChild(d);
    d.addEventListener("close", function(){ setTimeout(function(){ d.remove(); }, 0); if(opts.onClose) opts.onClose(); });
    d.addEventListener("click", function(e){ if(e.target.closest("[data-close]")) d.close(); });
    d.showModal(); MG.glue(d, "p, li, .jk-how"); MG.brk(d, "p, li, .jk-how, .av-say b, .lv-all span, .zm-all span, .mi-all > div > span");   // 打開以後才量得到寬度
    var gm = document.documentElement.classList.contains("gm"); if(d.scrollTop || gm){ d.tabIndex = -1; d.focus(); d.scrollTop = 0; }   // 瀏覽器會自己跳到最下面的按鈕；長的說明要從開頭看
    if(gm && d.querySelector(".rm-hp, .jk-how")) d.addEventListener("click", function(e){ if(e.target !== d) return; var r = d.getBoundingClientRect(); if(e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close(); });   // 規則：點旁邊也可以關
    return d;
  };
  MG.ask = function(title, value, okLabel){
    return new Promise(function(res){
      var d = MG.dialog('<form method="dialog"><h3>' + MG.esc(title) + '</h3><input type="text" class="mg-in" value="' + MG.esc(value || "") + '" autocomplete="off"><div class="mg-row end"><button type="button" class="mg-btn" data-close>取消</button><button class="mg-btn primary" value="ok">' + MG.esc(okLabel || "確定") + '</button></div></form>');
      var inp = d.querySelector("input"); inp.focus(); inp.select(); var done = false;
      d.querySelector("form").onsubmit = function(){ done = true; res(inp.value.trim()); };
      d.addEventListener("close", function(){ if(!done) res(null); });
    });
  };
  MG.confirm = function(msg, okLabel){
    return new Promise(function(res){
      var ok = false, d = MG.dialog('<h3 style="font-size:17px;">' + MG.esc(msg) + '</h3><div class="mg-row end"><button class="mg-btn" data-close>取消</button><button class="mg-btn primary" data-ok>' + MG.esc(okLabel || "確定") + '</button></div>');
      d.querySelector("[data-ok]").onclick = function(){ ok = true; d.close(); };
      d.addEventListener("close", function(){ res(ok); });
    });
  };

  // ---------- 翻譯語言 ----------
  // 生詞庫本來就有英文、泰文；其他語言第一次用到時自動翻譯一次、存在老師帳號，老師可以修改
  MG.LANGS = [
    { k: "en", n: "English 英文" }, { k: "th", n: "ภาษาไทย 泰文" }, { k: "ja", n: "日本語 日文" },
    { k: "vi", n: "Tiếng Việt 越南文" }, { k: "tl", n: "Filipino 菲律賓文" }, { k: "id", n: "Bahasa Indonesia 印尼文" },
    { k: "ko", n: "한국어 韓文" }, { k: "ms", n: "Bahasa Melayu 馬來文" }, { k: "my", n: "မြန်မာ 緬甸文" },
    { k: "es", n: "Español 西班牙文" }, { k: "fr", n: "Français 法文" }, { k: "de", n: "Deutsch 德文" }
  ];
  MG.langName = function(k){ var l = MG.LANGS.filter(function(x){ return x.k === k; })[0]; return l ? l.n : k; };
  MG.langShort = function(k){ return MG.langName(k).split(" ").slice(-1)[0]; };
  MG.wkey = function(w){ return encodeURIComponent(String(w)).replace(/\./g, "%2E").slice(0, 700); };
  var trMem = {};
  MG.translate = async function(zh, code){
    var mk = code + "|" + zh; if(trMem[mk]) return trMem[mk];
    var out = null;
    try{
      var ctl = new AbortController(), to = setTimeout(function(){ ctl.abort(); }, 8000);
      var r = await fetch("https://translate.googleapis.com/translate_a/single?client=gtx&sl=zh-TW&tl=" + encodeURIComponent(code === "tl" ? "tl" : code) + "&dt=t&q=" + encodeURIComponent(zh), { signal: ctl.signal }); clearTimeout(to);
      var j = await r.json(); var t = j && j[0] && j[0].map(function(x){ return x && x[0] ? x[0] : ""; }).join("").trim();
      if(t) out = t;
    }catch(e){}
    if(!out){
      try{
        var ctl2 = new AbortController(), to2 = setTimeout(function(){ ctl2.abort(); }, 8000);
        var r2 = await fetch("https://api.mymemory.translated.net/get?q=" + encodeURIComponent(zh) + "&langpair=" + encodeURIComponent("zh-TW|" + code), { signal: ctl2.signal }); clearTimeout(to2);
        var j2 = await r2.json(); var t2 = j2 && j2.responseData && j2.responseData.translatedText, mt = j2 && j2.responseData && Number(j2.responseData.match);
        if(t2 && !/MYMEMORY WARNING|INVALID/i.test(t2) && (isNaN(mt) || mt >= 0.8)) out = t2.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
      }catch(e){}
    }
    if(out) trMem[mk] = out;
    return out;
  };
  // 一批詞語補上某個語言的翻譯（同時最多 4 個請求）；onEach(word, text) 每翻好一個就呼叫
  MG.translateMissing = async function(words, code, onEach){
    var todo = words.filter(function(w){ return !MG.trOf(w, code); }), i = 0;
    async function worker(){ while(i < todo.length){ var w = todo[i++]; var t = await MG.translate(w.w, code); if(t){ w.tr = w.tr || {}; w.tr[code] = t; } if(onEach) onEach(w, t); } }
    await Promise.all([worker(), worker(), worker(), worker()]);
    return todo.length;
  };

  // ---------- 詞語 ----------
  // 詞語格式：{ id, w: 生詞, p: 拼音, zy: 注音, tr: { en, th, ja, vi… }, e: Emoji }
  MG.fromBank = function(v, i){
    var tr = {}; if(v["英文翻譯"]) tr.en = String(v["英文翻譯"]).trim(); if(v["泰文翻譯"]) tr.th = String(v["泰文翻譯"]).trim();
    return { id: String(i), w: String(v["生詞"] || "").trim(), p: String(v["拼音"] || "").trim(), zy: String(v["注音"] || "").trim(), tr: tr, e: String(v["Emoji／圖示"] || "").trim(), pic: String(v["圖片"] || "").trim() };
  };
  // ---------- 注音 ----------
  var ZY_STAND = { yi:"ㄧ", ya:"ㄧㄚ", ye:"ㄧㄝ", yao:"ㄧㄠ", you:"ㄧㄡ", yan:"ㄧㄢ", yin:"ㄧㄣ", yang:"ㄧㄤ", ying:"ㄧㄥ", yong:"ㄩㄥ", wu:"ㄨ", wa:"ㄨㄚ", wo:"ㄨㄛ", wai:"ㄨㄞ", wei:"ㄨㄟ", wan:"ㄨㄢ", wen:"ㄨㄣ", wang:"ㄨㄤ", weng:"ㄨㄥ", yu:"ㄩ", yue:"ㄩㄝ", yuan:"ㄩㄢ", yun:"ㄩㄣ" };
  var ZY_FIN = { a:"ㄚ", o:"ㄛ", e:"ㄜ", "ê":"ㄝ", ai:"ㄞ", ei:"ㄟ", ao:"ㄠ", ou:"ㄡ", an:"ㄢ", en:"ㄣ", ang:"ㄤ", eng:"ㄥ", er:"ㄦ", ong:"ㄨㄥ", i:"ㄧ", ia:"ㄧㄚ", ie:"ㄧㄝ", iao:"ㄧㄠ", iu:"ㄧㄡ", ian:"ㄧㄢ", "in":"ㄧㄣ", iang:"ㄧㄤ", ing:"ㄧㄥ", iong:"ㄩㄥ", u:"ㄨ", ua:"ㄨㄚ", uo:"ㄨㄛ", uai:"ㄨㄞ", ui:"ㄨㄟ", uan:"ㄨㄢ", un:"ㄨㄣ", uang:"ㄨㄤ", "ü":"ㄩ", "üe":"ㄩㄝ", "üan":"ㄩㄢ", "ün":"ㄩㄣ" };
  var ZY_INI = { zh:"ㄓ", ch:"ㄔ", sh:"ㄕ", b:"ㄅ", p:"ㄆ", m:"ㄇ", f:"ㄈ", d:"ㄉ", t:"ㄊ", n:"ㄋ", l:"ㄌ", g:"ㄍ", k:"ㄎ", h:"ㄏ", j:"ㄐ", q:"ㄑ", x:"ㄒ", r:"ㄖ", z:"ㄗ", c:"ㄘ", s:"ㄙ" };
  function zySyl(base, tone){
    var body;
    if(ZY_STAND[base]) body = ZY_STAND[base];
    else {
      var ini = "", rest = base, two = base.slice(0, 2);
      if(ZY_INI[two]){ ini = two; rest = base.slice(2); } else if(ZY_INI[base[0]]){ ini = base[0]; rest = base.slice(1); }
      if((ini === "j" || ini === "q" || ini === "x") && rest[0] === "u") rest = "ü" + rest.slice(1);
      var f; if(ini && { zh:1, ch:1, sh:1, r:1, z:1, c:1, s:1 }[ini] && rest === "i") f = ""; else { f = ZY_FIN[rest]; if(f === undefined) f = rest; }
      body = (ini ? ZY_INI[ini] : "") + f;
    }
    return tone ? body + ["", "ˊ", "ˇ", "ˋ"][tone - 1] : "˙" + body;
  }
  // 生詞庫有「注音」就用；沒有就從拼音轉（拼音要一個音節一個空格才轉得準）
  // 拼音 → 注音：先把拼音切成一個一個音節（拼音黏在一起也沒問題，例如 shuǐguǒ、xièxie），再逐個轉。
  // 切不出來就回傳空字串（寧可不顯示，也不要顯示亂碼）。
  var STAND_OK = { a:1, o:1, e:1, "ê":1, ai:1, ei:1, ao:1, ou:1, an:1, en:1, ang:1, eng:1, er:1 };
  function validBase(b){
    if(!b) return false; if(ZY_STAND[b]) return true;
    var ini = ZY_INI[b.slice(0, 2)] ? b.slice(0, 2) : ZY_INI[b[0]] ? b[0] : "", rest = b.slice(ini.length);
    if(!ini) return !!STAND_OK[rest];
    if((ini === "j" || ini === "q" || ini === "x") && rest[0] === "u") rest = "ü" + rest.slice(1);
    return ZY_FIN[rest] !== undefined;
  }
  var TONE_OF = {}; Object.keys(MARKS).forEach(function(ch){ var v = MARKS[ch]; TONE_OF[ch] = [v.slice(0, -1), Number(v.slice(-1))]; });
  function splitToken(tok){
    var letters = [], tones = [];
    Array.from(tok).forEach(function(ch){
      if(TONE_OF[ch]){ letters.push(TONE_OF[ch][0]); tones.push(TONE_OF[ch][1]); }
      else if(/[a-zü]/.test(ch)){ letters.push(ch === "v" ? "ü" : ch); tones.push(0); }
    });
    var n = letters.length; if(!n) return null;
    // best[i]：前 i 個字母最少切成幾個音節；每個音節要是合法的，而且最多一個帶調號的字母
    var best = [0], from = [-1], INF = 1e9;
    for(var i = 1; i <= n; i++){
      best[i] = INF; from[i] = -1;
      for(var j = Math.max(0, i - 6); j < i; j++){
        if(best[j] >= INF) continue;
        var marked = 0; for(var k = j; k < i; k++) if(tones[k]) marked++;
        if(marked > 1 || !validBase(letters.slice(j, i).join(""))) continue;
        if(best[j] + 1 < best[i]){ best[i] = best[j] + 1; from[i] = j; }
      }
    }
    if(best[n] >= INF) return null;
    var out = [], pos = n;
    while(pos > 0){ var j0 = from[pos], t = 0; for(var q = j0; q < pos; q++) if(tones[q]) t = tones[q]; out.unshift({ l: letters.slice(j0, pos).join(""), t: t }); pos = j0; }
    return out;
  }
  MG.zyFromPy = function(py){
    var toks = String(py || "").toLowerCase().replace(/[0-5]/g, function(d){ return d; }).split(/[\s'’\-·,，、]+/).filter(Boolean), out = [];
    for(var i = 0; i < toks.length; i++){
      var tk = /[0-5]/.test(toks[i]) ? MG.pyNum(toks[i]) : toks[i], syl = splitToken(tk);
      if(!syl) return "";
      syl.forEach(function(x){ out.push(zySyl(x.l, x.t)); });
    }
    return out.join(" ");
  };
  // 用漢字本身查讀音（pinyin-pro＋台灣讀音修正表）轉注音；一個字一個音節，不會有切音節的問題
  function zyFromChars(zh){
    try{
      var pp = window.pinyinPro; if(!pp || !pp.pinyin || !zh || !/^[㐀-䶿一-鿿]+$/.test(zh)) return "";
      var arr = pp.pinyin(zh, { type: "array", toneType: "symbol" }), out = arr.map(function(x){ return MG.zyFromPy(x); });
      return out.length && out.every(Boolean) ? out.join(" ") : "";
    }catch(e){ return ""; }
  }
  // 生詞庫有「注音」就用；沒有就從拼音轉；拼音轉不出來、或音節數跟字數對不上，就用漢字查讀音
  MG.zyOf = function(w){
    if(!w) return ""; var z = String(w.zy || "").trim(); if(z) return z;
    var han = (String(w.w || "").match(/[㐀-䶿一-鿿]/g) || []).length, fromPy = w.p ? MG.zyFromPy(w.p) : "";
    if(fromPy && (!han || fromPy.split(" ").length === han || !/^[㐀-䶿一-鿿]+$/.test(w.w || ""))) return fromPy;
    return zyFromChars(w.w) || fromPy;
  };
  MG.phonName = function(phon){ return phon === "zy" ? "注音" : phon === "both" ? "注音＋拼音" : "拼音"; };
  MG.ph = function(text, phon){ if(phon === "both") return String(text).replace(/拼音/g, "注音＋拼音").replace(/pinyin/g, "zhuyin + pinyin").replace(/Pinyin/g, "Zhuyin + pinyin"); return phon === "zy" ? String(text).replace(/拼音/g, "注音").replace(/pinyin/g, "zhuyin").replace(/Pinyin/g, "Zhuyin") : text; };
  // 用注音玩：把每個詞的「讀音」換成注音（原本的拼音留在 py），遊戲裡出現拼音的地方就都變成注音
  MG.withPhon = function(words, phon){
    if(phon === "both") return (words || []).map(function(w){ if(w.py !== undefined) return w; var z = MG.zyOf(w), p = w.p || ""; return Object.assign({}, w, { py: w.p, p: z && p ? z + " · " + p : (z || p) }); });
    if(phon !== "zy") return words || [];
    return (words || []).map(function(w){ return Object.assign({}, w, { py: w.p, p: MG.zyOf(w) }); });
  };

  // 圖片：老師另外設定的（Emoji 或圖片網址）優先，沒有就用生詞庫的「Emoji／圖示」
  MG.picOf = function(w){ if(!w) return ""; if(w.img) return w.img === "-" ? "" : String(w.img).trim(); return String(w.pic || w.e || "").trim(); };   // 老師在遊戲裡改的 > 教材上傳的圖片 > Emoji   // "-"＝老師刻意不要圖片
  MG.isUrl = function(v){ return /^(https?:|blob:|data:image)/.test(String(v || "")); };
  MG.picHtml = function(v){ return MG.isUrl(v) ? '<img class="pic" src="' + MG.esc(v) + '" alt="" draggable="false">' : '<span class="pic emo">' + MG.esc(v) + '</span>'; };
  MG.trOf = function(w, lang){ var t = (w.tr || {})[lang] || ""; return String(t).split(/[;；]/)[0].trim(); };
  // 卡片／答案上要顯示的字：w 詞語、p 拼音、t 翻譯、pt 拼音＋翻譯
  // 小牌上的字縮到放得下。字很多（四個字的讀音，又要注音又要拼音）縮到太小的時候，先把左上角的小標籤讓出來，再不行就只寫注音，最後才整塊縮小
  // 量過的（同樣的字、同樣大小的牌）記起來，下次直接用，不然每重畫一次就要全部再試一遍，舊手機會頓
  var TF = {}, TN = 0;
  if(document.fonts && document.fonts.addEventListener) document.fonts.addEventListener("loadingdone", function(){ TF = {}; TN = 0; });   // 字型剛下載好，寬度會變
  // 一批字一起縮到放得下：l＝[{ x: 字, b: 外框, w: 外框的寬, z: 從多大開始 }]。每一輪先全部改大小、再全部量，瀏覽器只要排一次版；太寬的直接算要縮幾格，不用一格一格試
  MG.shrink = function(l, lo, f, more){ var g = Math.log(f); while(l.length){ l.forEach(function(r){ r.x.style.fontSize = r.z + "px"; }); l = l.filter(function(r){ var s; if(r.z <= lo) return false; s = Math.max(r.x.scrollWidth, r.x.offsetWidth); r.n = s > r.w + 1 ? Math.max(1, Math.ceil(Math.log((r.w + 1) / s) / g) - 1) : r.x.offsetHeight > r.b.clientHeight + more ? 1 : 0; return r.n; }); l.forEach(function(r){ for(; r.n > 0 && r.z > lo; r.n--) r.z *= f; }); } };
  MG.tileFit = function(el, sel){
    var rest = [];
    MG.$$(sel + " .jf", el).map(function(x){ x.parentNode.parentNode.classList.remove("full"); x.classList.remove("one"); return x; }).map(function(x){ var b = x.parentNode; return [x, b, b.parentNode, b.clientWidth, b.clientHeight]; }).forEach(function(q){
      if(!q[3]) return; var x = q[0], k = q[3] + "x" + q[4] + "|" + q[2].className + "|" + x.className + "|" + x.innerHTML, c = TF[k]; if(!c){ rest.push([q, k]); return; }
      if(c.f) q[2].classList.add("full"); if(c.o) x.classList.add("one"); x.style.fontSize = c.z; x.style.webkitTransform = x.style.transform = c.t;
    });
    if(!rest.length) return; rest = rest.map(function(r){ return { x: r[0][0], b: r[0][1], p: r[0][2], w: r[0][3], h: r[0][4], k: r[1] }; });
    function go(l){ l.forEach(function(r){ r.z = Math.min(r.w * 0.42, 30); }); MG.shrink(l, 6.2, 0.94, 1); }
    function more(l, f){ l.forEach(f); l.forEach(function(r){ r.h = r.b.clientHeight; }); go(l); }
    go(rest); more(rest.filter(function(r){ return r.z < 8 && r.x.offsetHeight > r.h * .8; }), function(r){ r.f = 1; r.p.classList.add("full"); }); more(rest.filter(function(r){ return r.x.offsetHeight > r.h + 1 && r.x.querySelector("br"); }), function(r){ r.o = 1; r.x.classList.add("one"); });
    rest.map(function(r){ var q = Math.max(r.x.scrollWidth, r.x.offsetWidth), k = r.x.offsetHeight; q = q > r.w + 1 ? r.w / q : 1; k = k > r.h + 1 ? r.h / k : 1; r.t = q < 1 || k < 1 ? "scale(" + Math.min(q, k).toFixed(3) + "," + k.toFixed(3) + ")" : ""; return r; }).forEach(function(r){ r.x.style.webkitTransform = r.x.style.transform = r.t; if(++TN > 500){ TF = {}; TN = 1; } TF[r.k] = { z: r.x.style.fontSize, f: r.f, o: r.o, t: r.t }; });
  };
  MG.syl = function(v){ return String(v).split(" · ").map(function(r){ return r.split(/\s+/).map(function(x){ return '<s>' + MG.esc(x) + '</s>'; }).join(" "); }).join("<br>"); };   // 讀音放在小牌上：一個音節不拆成兩行；注音、拼音各一行
  MG.sideText = function(w, kind, lang){
    if(kind === "w") return w.w;
    if(kind === "p") return w.p || "";
    if(kind === "t") return MG.trOf(w, lang) || w.p || "";
    if(kind === "pt") return (w.p || "") + " · " + (MG.trOf(w, lang) || "");
    if(kind === "i") return MG.picOf(w);
    return w.w;
  };
  // 出題範圍：每課取幾成的生詞，固定（照課本順序）或隨機（用種子，同一局大家一樣）
  MG.takeCount = function(n, pct){ if(!n || !pct) return 0; return Math.max(1, Math.min(n, Math.round(n * pct / 100))); };
  // cap：一局最多幾個生詞；超過時每一課照比例一起減少
  MG.poolCounts = function(lessons, cap){
    var ks = (lessons || []).map(function(L){ return MG.takeCount((L.words || []).filter(function(w){ return w && w.w; }).length, L.pct); });
    var sum = ks.reduce(function(a, b){ return a + b; }, 0);
    if(cap && sum > cap){
      // 照比例分配，零頭給小數部分最大的課；每一課至少 1 個（課比上限還多時才會有課分不到）
      var raw = ks.map(function(k){ return k * cap / sum; }), out = raw.map(function(r, i){ return ks[i] ? Math.max(1, Math.floor(r)) : 0; });
      var left = cap - out.reduce(function(a, b){ return a + b; }, 0);
      var order = raw.map(function(r, i){ return i; }).sort(function(a, b){ return (raw[b] - Math.floor(raw[b])) - (raw[a] - Math.floor(raw[a])); });
      for(var j = 0; left > 0 && j < order.length * 2; j++){ var i = order[j % order.length]; if(ks[i] > out[i]){ out[i]++; left--; } }
      while(left < 0){ var big = out.indexOf(Math.max.apply(null, out)); if(out[big] <= 1) break; out[big]--; left++; }
      ks = out;
    }
    return ks;
  };
  MG.buildPool = function(lessons, sample, seed, cap){
    var rnd = MG.rng(seed || 1), seen = {}, pool = [], ks = MG.poolCounts(lessons, cap);
    (lessons || []).forEach(function(L, li){
      var ws = (L.words || []).filter(function(w){ return w && w.w; }), k = ks[li];
      if(!k) return;
      var pick = sample === "random" ? MG.shuffle(ws, rnd).slice(0, k) : ws.slice(0, k);
      pick.forEach(function(w){ if(seen[w.w]) return; seen[w.w] = 1; pool.push(w); });
    });
    return pool;
  };
  // 套用老師修改過的翻譯、拼音（存在帳號裡的那一份優先）
  MG.applyTr = function(words, store){
    store = store || {};
    words.forEach(function(w){
      var k = MG.wkey(w.w);
      Object.keys(store).forEach(function(lang){ var v = store[lang] && store[lang][k]; if(!v) return; if(lang === "_py") w.p = v; else if(lang === "_img") w.img = v; else { w.tr = w.tr || {}; w.tr[lang] = v; } });
    });
    return words;
  };

  // ---------- 計分（所有遊戲一樣：答對 100 分＋速度加分最多 50 分，答錯扣 20 分） ----------
  MG.newScore = function(init){ var s = { s: 0, c: 0, w: 0, rt: 0, n: 0 }; if(init) Object.keys(s).forEach(function(k){ if(typeof init[k] === "number") s[k] = init[k]; }); return s; };
  MG.hit = function(sc, rtMs){ var bonus = Math.round(50 * MG.clamp((8000 - rtMs) / 6500, 0, 1)); sc.c++; sc.n++; sc.rt += Math.round(rtMs); sc.s += 100 + bonus; return 100 + bonus; };
  MG.miss = function(sc){ sc.w++; sc.n++; var before = sc.s; sc.s = Math.max(0, sc.s - 20); return sc.s - before; };
  MG.acc = function(sc){ return sc && sc.n ? sc.c / sc.n : 0; };
  MG.avgRt = function(sc){ return sc && sc.c ? sc.rt / sc.c : 0; };
  // 排名：分數高的在前；同分比正確率，再比平均反應時間（快的在前）
  MG.rankCmp = function(a, b){ return (b.s - a.s) || (MG.acc(b) - MG.acc(a)) || ((MG.avgRt(a) || 1e9) - (MG.avgRt(b) || 1e9)); };

  // ---------- 音效（WebAudio 合成，不用音檔） ----------
  var actx = null;
  MG.sound = { on: true };
  MG.beep = function(kind, step){   // step：同一種音越來越高（算分、金幣）
    if(!MG.sound.on) return;
    try{
      actx = MG.audioCtx ? MG.audioCtx() : (actx || new (window.AudioContext || window.webkitAudioContext)()); if(!actx) return;
      var now = actx.currentTime, seq = { ok: [[660, 0], [880, 0.08]], bad: [[220, 0], [180, 0.09]], pop: [[520, 0], [1040, 0.05]], go: [[523, 0], [659, 0.12], [784, 0.24]], tick: [[880, 0]], end: [[784, 0], [659, 0.15], [523, 0.3]],
        chip: [[440, 0]], mult: [[587, 0], [880, 0.05]], tock: [[330, 0]], slam: [[262, 0], [392, 0.02], [523, 0.07]], big: [[262, 0], [523, 0.03], [659, 0.1], [784, 0.17], [1047, 0.24]], win: [[523, 0], [659, 0.1], [784, 0.2], [1047, 0.3], [784, 0.42], [1047, 0.5], [1319, 0.6]], fail: [[392, 0], [349, 0.18], [311, 0.36], [262, 0.54]],
        coin: [[988, 0], [1319, 0.06]], cash: [[1047, 0], [1319, 0.05], [1568, 0.1], [2093, 0.16]], buy: [[659, 0], [988, 0.07], [1319, 0.14]], shuffle: [[300, 0], [420, 0.05], [360, 0.1], [520, 0.15]] }[kind] || [[600, 0]];
      seq.forEach(function(n){
        var o = actx.createOscillator(), g = actx.createGain(); o.type = kind === "bad" ? "square" : "triangle"; o.frequency.value = n[0] * (step ? Math.pow(2, Math.min(step, 14) / (kind === "coin" ? 24 : 12)) : 1);
        g.gain.setValueAtTime(0.0001, now + n[1]); g.gain.exponentialRampToValueAtTime(kind === "bad" ? 0.06 : 0.12, now + n[1] + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, now + n[1] + 0.16);
        o.connect(g); g.connect(actx.destination); o.start(now + n[1]); o.stop(now + n[1] + 0.2);
      });
    }catch(e){}
  };

  // ---------- Firebase（跟平台同一個資料庫；學生用匿名登入） ----------
  MG.fb = {
    ready: new Promise(function(res){
      if(window.__firebaseReady || window.__firebaseFailed) res(!window.__firebaseFailed);
      else window.addEventListener("firebase-bridge-ready", function(){ res(!window.__firebaseFailed); }, { once: true });
    }),
    r: function(p){ return window.ref(window.db, p); },
    get: async function(p){ var s = await window.get(MG.fb.r(p)); return s.exists() ? s.val() : null; },
    set: function(p, v){ return window.set(MG.fb.r(p), v === undefined ? null : v); },
    update: function(p, v){ return window.update(MG.fb.r(p), v); },
    remove: function(p){ return window.set(MG.fb.r(p), null); },
    on: function(p, cb, err){ return window.onValue(MG.fb.r(p), function(s){ cb(s.exists() ? s.val() : null); }, err || function(e){ console.warn("onValue", p, e); }); },
    uid: function(){ return (window.auth && window.auth.currentUser && window.auth.currentUser.uid) || ""; },
    newId: function(){ return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); },
    offset: 0,
    now: function(){ return Date.now() + (MG.fb.offset || 0); }
  };
  MG.fb.ready.then(function(ok){ if(ok) try{ MG.fb.on(".info/serverTimeOffset", function(v){ MG.fb.offset = Number(v) || 0; }, function(){}); }catch(e){} });

  // ---------- 上傳圖片（Firebase Storage；太大的先縮小） ----------
  MG.uploadImage = async function(file, path){
    if(!window.storageApi) throw new Error("檔案儲存還沒準備好，請稍後再試");
    if(!/^image\//.test(file.type)) throw new Error("請選圖片檔");
    var blob = file;
    if(file.size > 600000){
      try{
        var bmp = await createImageBitmap(file), sc = Math.min(1, 900 / Math.max(bmp.width, bmp.height));
        var cv = document.createElement("canvas"); cv.width = Math.round(bmp.width * sc); cv.height = Math.round(bmp.height * sc); cv.getContext("2d").drawImage(bmp, 0, 0, cv.width, cv.height);
        blob = await new Promise(function(r){ cv.toBlob(r, file.type === "image/png" ? "image/png" : "image/jpeg", 0.85); }) || file;
      }catch(e){ blob = file; }
    }
    if(blob.size > 5 * 1024 * 1024) throw new Error("圖片太大（超過 5 MB）");
    var A = window.storageApi, r = A.ref(A.storage, path);
    await A.uploadBytes(r, blob, { contentType: blob.type || file.type });
    return await A.getDownloadURL(r);
  };

  // ---------- QR code ----------
  MG.qrSvg = function(text, px){
    try{ var q = qrcode(0, "M"); q.addData(text); q.make(); var n = q.getModuleCount(), cell = Math.max(2, Math.floor((px || 220) / (n + 8))); return q.createSvgTag({ cellSize: cell, margin: cell * 4, scalable: true }); }
    catch(e){ return ""; }
  };
  MG.copy = async function(text){
    try{ await navigator.clipboard.writeText(text); return true; }
    catch(e){ var t = document.createElement("textarea"); t.value = text; document.body.appendChild(t); t.select(); var ok = false; try{ ok = document.execCommand("copy"); }catch(er){} t.remove(); return ok; }
  };
  MG.csv = function(rows, name){
    var txt = "\ufeff" + rows.map(function(r){ return r.map(function(c){ c = String(c == null ? "" : c); return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(","); }).join("\r\n");
    var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([txt], { type: "text/csv;charset=utf-8" })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 500);
  };
})();
