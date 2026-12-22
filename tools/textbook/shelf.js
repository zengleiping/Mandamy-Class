/* 備課工具 › 教科書和教師手冊
 * PDF 不上傳：檔案留在老師的裝置（IndexedDB）和雲端硬碟；平台只存每一頁讀出來的文字。
 *   teacherPlatform/{老師}/textbooks/index/{書}   { title, kind, n, done, url, at }
 *   teacherPlatform/{老師}/textbooks/text/{書}    { p1: "第 1 頁的文字", … }
 * 有文字的頁直接讀；掃描的頁用 tesseract.js 在瀏覽器裡辨識，不會送到外面的服務。
 * 由 app.html 的 openShelf() 載入，要用的函式由它傳進來（api） */
(function(){
  var S, MM_V, DEFAULT_BOOK, fbGet, fbSet, fbUpdate, esc, uid, toast, askText, askChoice, mnuHtml, arrOf, safeUrl, ymd, lkey, parseKey, lessonKeys, lessonShort, isUnit, bookTitle, findBookByTitle, syncLessonIndex, trReading, trLoadPinyin;
  function use(a){ S = a.S; MM_V = a.V; DEFAULT_BOOK = a.DEFAULT_BOOK; fbGet = a.fbGet; fbSet = a.fbSet; fbUpdate = a.fbUpdate; esc = a.esc; uid = a.uid; toast = a.toast; askText = a.askText; askChoice = a.askChoice; mnuHtml = a.mnuHtml; arrOf = a.arrOf; safeUrl = a.safeUrl; ymd = a.ymd; lkey = a.lkey; parseKey = a.parseKey; lessonKeys = a.lessonKeys; lessonShort = a.lessonShort; isUnit = a.isUnit; bookTitle = a.bookTitle; findBookByTitle = a.findBookByTitle; syncLessonIndex = a.syncLessonIndex; trReading = a.trReading; trLoadPinyin = a.trLoadPinyin; }
  var DIR = "tools/textbook/", KINDS = [["book", "教科書"], ["guide", "教師手冊"], ["other", "其他"]];
  var B = { ov: null, idx: null, text: {}, view: null, job: null, q: "", hits: null, pdf: {}, dict: null };
  function base(){ return "teacherPlatform/" + S.teacher.id + "/textbooks"; }
  function $(s){ return B.ov && B.ov.querySelector(s); }
  function script(src){ return new Promise(function(ok, no){ var s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = function(){ s.remove(); no(new Error("load " + src)); }; document.head.appendChild(s); }); }
  function abs(p){ return new URL(p, location.href).href; }

  // ---------- 這台裝置上的 PDF ----------
  var dbp = null;
  function db(){ return dbp || (dbp = new Promise(function(ok, no){ var r = indexedDB.open("mm_textbooks", 1); r.onupgradeneeded = function(){ r.result.createObjectStore("pdf"); }; r.onsuccess = function(){ ok(r.result); }; r.onerror = function(){ no(r.error); }; }).catch(function(e){ dbp = null; throw e; })); }
  function store(mode, fn){ return db().then(function(d){ return new Promise(function(ok, no){ var t = d.transaction("pdf", mode), r = fn(t.objectStore("pdf")); t.oncomplete = function(){ ok(r && r.result); }; t.onerror = t.onabort = function(){ no(t.error); }; }); }); }
  function key(id){ return S.teacher.id + "/" + id; }
  function putFile(id, f){ B.pdf[id] = null; B.mem = B.mem || {}; B.mem[id] = f; return store("readwrite", function(s){ return s.put(f, key(id)); }).catch(function(e){ console.warn("shelf local", e); return null; }); }
  function getFile(id){ if(B.mem && B.mem[id]) return Promise.resolve(B.mem[id]); return store("readonly", function(s){ return s.get(key(id)); }).catch(function(){ return null; }); }

  // ---------- 讀 PDF ----------
  async function pdfLib(){ if(!window.pdfjsLib) await script("slides/vendor/pdf.min.js"); pdfjsLib.GlobalWorkerOptions.workerSrc = "slides/vendor/pdf.worker.min.js"; return pdfjsLib; }
  async function openFile(f){ var L = await pdfLib(); return L.getDocument({ data: new Uint8Array(await f.arrayBuffer()), cMapUrl: abs(DIR + "vendor/cmaps/"), cMapPacked: true, standardFontDataUrl: abs(DIR + "vendor/fonts/"), isEvalSupported: false }).promise; }
  async function docOf(id){ if(B.pdf[id]) return B.pdf[id]; var f = await getFile(id); if(!f) return null; Object.keys(B.pdf).forEach(function(k){ if(k !== id && B.pdf[k] && !(B.job && B.job.id === k)){ try{ B.pdf[k].destroy(); }catch(e){} B.pdf[k] = null; } }); return (B.pdf[id] = await openFile(f)); }
  // 字和字之間多出來的空白拿掉；一行一行保留
  function tidy(t){
    return String(t || "").replace(/[\u0000-\u0008\u000b-\u001f]/g, "").split("\n").map(function(l){
      var p; do { p = l; l = l.replace(/([\u3100-\u312f\u3400-\u9fff\u3000-\u303f\uff00-\uffef])[ \t]+(?=[\u3400-\u9fff\u3000-\u303f\uff00-\uffef])/g, "$1"); } while(p !== l);
      return l.replace(/([\u3400-\u9fff])[ ]*([,?!:;])[ ]*/g, function(m, a, b){ return a + { ",": "，", "?": "？", "!": "！", ":": "：", ";": "；" }[b]; }).replace(/，+([。？！])/g, "$1").replace(/[ \t]+/g, " ").trim();
    }).join("\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, 20000);
  }
  async function layerText(page){
    var c = await page.getTextContent(), out = "", y = null, x = null;
    c.items.forEach(function(i){ if(i.str == null) return; var ny = i.transform[5], h = Math.abs(i.transform[3]) || 10; if(y != null && Math.abs(ny - y) > h * .6 && out.slice(-1) !== "\n") out += "\n"; else if(x != null && i.transform[4] - x > h * .8 && !/\s$/.test(out)) out += " "; out += i.str; if(i.hasEOL && out.slice(-1) !== "\n") out += "\n"; y = ny; x = i.transform[4] + (i.width || 0); });
    return out;
  }
  // 沒有文字層、或文字層是亂碼（私用字、問號方塊）：當成掃描頁
  function badLayer(t){ var s = t.replace(/\s/g, ""); if(s.length < 8) return true; var bad = (s.match(/[\ue000-\uf8ff\ufffd]/g) || []).length; return bad / s.length > .15; }
  async function paint(page, cv, width){ var v1 = page.getViewport({ scale: 1 }), v = page.getViewport({ scale: width / v1.width }); cv.width = Math.round(v.width); cv.height = Math.round(v.height); var x = cv.getContext("2d", { alpha: false }); x.fillStyle = "#fff"; x.fillRect(0, 0, cv.width, cv.height); var t = page.render({ canvasContext: x, viewport: v }); await t.promise; }
  var ocr = null;
  function ocrWorker(){ return ocr || (ocr = (async function(){ if(!window.Tesseract) await script(DIR + "vendor/tesseract.min.js"); return Tesseract.createWorker("chi_tra", 1, { workerPath: abs(DIR + "vendor/worker.min.js"), corePath: abs(DIR + "vendor/tesseract-core-simd-lstm.wasm.js"), langPath: abs(DIR + "vendor").replace(/\/$/, ""), workerBlobURL: false }); })().catch(function(e){ ocr = null; throw e; })); }
  async function ocrPage(page){ var cv = document.createElement("canvas"); await paint(page, cv, 1700); var w = await ocrWorker(), r = await w.recognize(cv); cv.width = cv.height = 0; return (r.data.text || "").replace(/\n\s*\n/g, "\n"); }

  // ---------- 一本一本讀，讀到哪存到哪；關掉視窗也會繼續 ----------
  var queue = [];
  function enqueue(id){ if((B.job && B.job.id === id) || queue.indexOf(id) >= 0) return; queue.push(id); if(!B.job) next(); else draw(); }
  async function next(){
    var id = queue.shift(), who = S.teacher && S.teacher.id; if(!id){ B.job = null; if(ocr){ var w = ocr; ocr = null; w.then(function(x){ x.terminate(); }).catch(function(){}); } draw(); return; }
    var job = B.job = { id: id, i: 0, n: 0, scan: 0, stop: false }; draw();
    try{
      var doc = await docOf(id); if(!doc) throw new Error("no file");
      var m = B.idx[id], have = await textOf(id), buf = {}, cnt = 0, b0 = base(); job.n = doc.numPages; if(m.n !== doc.numPages){ m.n = doc.numPages; await fbUpdate(b0 + "/index/" + id, { n: m.n }); }
      var flush = async function(){ if(!cnt) return; var up = buf; buf = {}; cnt = 0; await fbUpdate(b0 + "/text/" + id, up); Object.assign(have, up); m.done = Object.keys(have).length; await fbUpdate(b0 + "/index/" + id, { done: m.done }); };
      for(var pass = 0; pass < 2; pass++) for(var i = 1; i <= doc.numPages; i++){   // 第一輪讀有文字的頁（很快），第二輪辨識掃描頁
        if(have["p" + i] != null || buf["p" + i] != null) continue; if(job.stop || !S.teacher || S.teacher.id !== who) break;
        var pg = await doc.getPage(i), t = pass ? await ocrPage(pg) : await layerText(pg); if(!pass && badLayer(t)){ job.scan++; pg.cleanup(); continue; }
        buf["p" + i] = tidy(t) || " "; cnt++; pg.cleanup(); job.i = Object.keys(have).length + cnt; if(cnt >= (pass ? 5 : 40)) await flush(); tick();
      }
      await flush(); if(!job.stop && B.ov) toast("「" + m.title + "」的文字讀好了");
    }catch(e){ console.warn("shelf", e); toast(String(e && e.message) === "no file" ? "這台裝置沒有這本的 PDF，請重新選檔案" : e && e.name === "PasswordException" ? "這份 PDF 有密碼，讀不到" : "讀到一半停住了，已經讀好的都有存。可以按「繼續讀」"); }
    B.job = null; next();
  }
  function tick(){ var e = B.job && $('[data-prog="' + B.job.id + '"]'); if(e) e.innerHTML = progHtml(B.idx[B.job.id], B.job.id); }
  window.addEventListener("beforeunload", function(e){ if(B.job && !B.job.stop){ e.preventDefault(); e.returnValue = ""; } });

  // ---------- 資料 ----------
  async function loadIdx(){ if(B.idx && B.who === S.teacher.id) return; B.idx = (await fbGet(base() + "/index")) || {}; B.who = S.teacher.id; B.text = {}; }
  async function textOf(id){ return B.text[id] || (B.text[id] = (await fbGet(base() + "/text/" + id)) || {}); }
  function ids(){ return Object.keys(B.idx || {}).sort(function(a, b){ return (B.idx[a].title || "").localeCompare(B.idx[b].title || "", "zh-Hant", { numeric: true }); }); }
  function driveId(u){ var m = /^https:\/\/(?:drive|docs)\.google\.com\/(?:.*\/d\/|.*[?&]id=)([\w-]{10,})/.exec(u || ""); return m ? m[1] : ""; }
  function canEdit(){ return S.teacher && S.teacher.role !== "ta"; }

  // ---------- 畫面 ----------
  function progHtml(m, id){
    var j = B.job && B.job.id === id ? B.job : null, done = j ? Math.max(j.i, m.done || 0) : m.done || 0, n = m.n || 0;
    if(j) return '<div class="sh-bar"><i style="width:' + (n ? Math.round(done / n * 100) : 3) + '%"></i></div>正在讀文字 ' + done + '／' + (n || "…") + ' 頁' + (j.scan ? '（有 ' + j.scan + ' 頁是掃描的，會慢一點）' : '');
    if(queue.indexOf(id) >= 0) return '排隊等著讀';
    return n && done >= n ? n + ' 頁，文字都讀好了' : '文字讀了 ' + done + '／' + (n || "?") + ' 頁';
  }
  function shelfHtml(){
    var all = ids();
    var h = '<div class="sh-top"><input type="search" id="sh-q" placeholder="在所有的書裡找字詞" value="' + esc(B.q) + '" aria-label="在所有的書裡找字詞">' + (canEdit() ? '<button class="btn primary" data-sh="add">＋ 加 PDF</button>' : '') + '<input type="file" id="sh-f" accept="application/pdf,.pdf" multiple hidden></div>';
    if(B.q) return h + '<div id="sh-hits">' + hitsHtml() + '</div>';
    if(!all.length) return h + '<div class="panel sh-empty"><h3>還沒有書</h3><p>按「加 PDF」選教科書或教師手冊，可以一次選好幾本。平台會把每一頁的文字讀出來，之後就能搜尋、抓生詞。</p><p class="note">掃描的 PDF 也可以，只是每頁要多花幾秒。PDF 檔留在您的裝置，不會上傳。</p></div>';
    KINDS.forEach(function(k){
      var bs = all.filter(function(id){ return (B.idx[id].kind || "book") === k[0]; }); if(!bs.length) return;
      h += '<h3 class="sh-h">' + k[1] + '</h3><div class="sh-grid">' + bs.map(function(id){ var m = B.idx[id], busy = (B.job && B.job.id === id) || queue.indexOf(id) >= 0, part = !(m.n && (m.done || 0) >= m.n);
        return '<div class="sh-card"><button type="button" class="sh-open" data-sh="open" data-id="' + id + '"><b>' + esc(m.title || "未命名") + '</b><span class="note" data-prog="' + id + '">' + progHtml(m, id) + '</span></button>' + (canEdit() ? '<div class="sh-act">' + (busy ? '<button class="btn sm" data-sh="stop" data-id="' + id + '">先停下來</button>' : part ? '<button class="btn sm" data-sh="go" data-id="' + id + '">繼續讀</button>' : '') + mnuHtml("⋯", "這本書", [['data-sh="name" data-id="' + id + '"', "改名字"], ['data-sh="kind" data-id="' + id + '"', "換分類"], ['data-sh="url" data-id="' + id + '"', "雲端硬碟連結"], "-", ['data-sh="del" data-id="' + id + '"', "刪除", "", 1]]) + '</div>' : '') + '</div>'; }).join("") + '</div>';
    });
    return h;
  }
  function mark(t, q){ if(!q) return esc(t); var lo = t.toLowerCase(), k = q.toLowerCase(), i = 0, j, o = ""; while((j = lo.indexOf(k, i)) >= 0){ o += esc(t.slice(i, j)) + '<mark>' + esc(t.slice(j, j + k.length)) + '</mark>'; i = j + k.length; } return o + esc(t.slice(i)); }
  function hitsHtml(){
    if(!B.hits) return '<p class="note">正在找…</p>'; if(!B.hits.length) return '<div class="panel"><p class="note" style="margin:0;">找不到「' + esc(B.q) + '」。</p></div>';
    return '<p class="note">找到 ' + B.hits.length + ' 頁' + (B.hits.length > 80 ? '，先列前 80 頁' : '') + '</p><div class="panel sh-hl">' + B.hits.slice(0, 80).map(function(x){ return '<button type="button" data-sh="hit" data-id="' + x.id + '" data-p="' + x.p + '"><b>' + esc(B.idx[x.id].title) + '　第 ' + x.p + ' 頁</b><span>' + mark(x.s, B.q) + '</span></button>'; }).join("") + '</div>';
  }
  async function search(only){
    var q = B.q.trim().toLowerCase(), out = []; if(!q) return []; var bs = only ? [only] : ids();
    for(var i = 0; i < bs.length; i++){ var t = await textOf(bs[i]); for(var p = 1; p <= (B.idx[bs[i]].n || 0); p++){ var s = String(t["p" + p] || "").replace(/\n+/g, " "), at = s.toLowerCase().indexOf(q); if(at >= 0) out.push({ id: bs[i], p: p, s: (at > 24 ? "…" : "") + s.slice(Math.max(0, at - 24), at + q.length + 46) + "…" }); } }
    return out;
  }
  function draw(){
    if(!B.ov) return; var m = $(".sh-main"), v = B.view; if(v) return;   // 正在看某一頁：背景讀取不要打斷
    var a = document.activeElement, foc = a && a.id === "sh-q" ? a.selectionStart : null, top = m.scrollTop; m.className = "sh-main"; m.innerHTML = '<div class="sh-in">' + shelfHtml() + '</div>'; m.scrollTop = top; $("#sh-t").textContent = "教科書和教師手冊"; $("#sh-b").style.display = "none";
    var q = $("#sh-q"), comp = false, tm; if(foc != null){ q.focus(); try{ q.setSelectionRange(foc, foc); }catch(e){} }
    var go = function(){ clearTimeout(tm); tm = setTimeout(async function(){ if(!$("#sh-q") || $("#sh-q").value === B.q) return; B.q = $("#sh-q").value; B.hits = null; draw(); var k = B.q, h = await search(); if(k === B.q && !B.view){ B.hits = h; draw(); } }, 300); };
    q.oncompositionstart = function(){ comp = true; clearTimeout(tm); }; q.oncompositionend = function(){ comp = false; go(); }; q.oninput = function(){ if(!comp) go(); };
    $("#sh-f").onchange = function(){ var fs = Array.prototype.slice.call(this.files), re = B.re; B.re = null; this.value = ""; if(fs.length) (re ? relink(re, fs[0]) : addFiles(fs)); };
  }
  async function addFiles(fs){
    for(var i = 0; i < fs.length; i++){
      var f = fs[i]; if(!/\.pdf$/i.test(f.name) && f.type !== "application/pdf"){ toast("「" + f.name + "」不是 PDF"); continue; }
      var id = uid("tb_"), nm = f.name.replace(/\.pdf$/i, "").trim(), m = { title: nm.slice(0, 120), kind: /教師|手冊|教冊|teacher|guide/i.test(nm) ? "guide" : "book", n: 0, done: 0, at: Date.now() };
      try{ await fbSet(base() + "/index/" + id, m); }catch(e){ toast("沒有存成功，請檢查網路"); return; }
      B.idx[id] = m; await putFile(id, f); enqueue(id);
    }
  }
  async function relink(id, f){ await putFile(id, f); if(B.view && B.view.id === id){ showPage(); } else enqueue(id); }

  // ---------- 看某一頁：左邊頁面、右邊文字 ----------
  async function openBook(id, p){ B.view = { id: id, p: p || Number(lsGet("p_" + id)) || 1, q: B.q }; var t; try{ t = await textOf(id); }catch(e){ toast("讀取失敗，請檢查網路"); B.view = null; return; } if(!B.view || !t) return; bookHtml(); showPage(); }
  function lsGet(k){ try{ return localStorage.getItem("mm_shelf_" + k); }catch(e){ return null; } } function lsSet(k, v){ try{ localStorage.setItem("mm_shelf_" + k, v); }catch(e){} }
  function bookHtml(){
    var v = B.view, m = B.idx[v.id], main = $(".sh-main"); main.className = "sh-main book"; $("#sh-t").textContent = m.title; $("#sh-b").style.display = "";
    main.innerHTML = '<div class="sh-tools"><button class="btn sm" data-sh="prev" aria-label="上一頁">‹</button><label>第 <input type="number" id="sh-p" min="1" max="' + (m.n || 1) + '"> ／' + (m.n || "?") + ' 頁</label><button class="btn sm" data-sh="next" aria-label="下一頁">›</button><input type="search" id="sh-bq" placeholder="在這本裡找" value="' + esc(v.q || "") + '"><button class="btn sm" data-sh="nexthit" style="display:none;">下一個</button><span class="note" id="sh-n"></span><span style="flex:1;"></span>' + (canEdit() ? '<button class="btn sm primary" data-sh="vocab">抓生詞</button>' : '') + '<button class="btn sm" data-sh="copy">複製文字</button>' + (canEdit() ? '<button class="btn sm ghost" data-sh="edit">改文字</button><button class="btn sm ghost" data-sh="reocr" title="文字是亂碼或漏字時，把這一頁當圖片重新辨識">重新辨識</button>' : '') + '</div><div class="sh-page" id="sh-pg"></div><div class="sh-text" id="sh-tx"></div>';
    $("#sh-p").onchange = function(){ goPage(Number(this.value)); };
    $("#sh-bq").onchange = $("#sh-bq").onsearch = function(){ findIn(this.value.trim()); }; if(v.q) findIn(v.q, true);
  }
  async function findIn(q, stay){
    var v = B.view, keep = B.q; if(!v || (!stay && v.q === q && v.hits)) return; v.q = q; if(!q){ v.hits = null; $("#sh-n").textContent = ""; $('[data-sh="nexthit"]').style.display = "none"; showText(); return; }
    B.q = q; var pr = search(v.id); var h = await pr; B.q = keep; if(B.view !== v || v.q !== q) return; v.hits = h.map(function(x){ return x.p; });
    $("#sh-n").textContent = v.hits.length ? "有 " + v.hits.length + " 頁" : "這本裡沒有"; $('[data-sh="nexthit"]').style.display = v.hits.length > 1 ? "" : "none"; if(!stay && v.hits.length && v.hits.indexOf(v.p) < 0) goPage(v.hits.filter(function(p){ return p > v.p; })[0] || v.hits[0]); else showText();
  }
  function goPage(p){ var v = B.view, n = B.idx[v.id].n || 1; p = Math.max(1, Math.min(n, Math.round(p) || 1)); if(v.edit && !confirm("文字還沒存，要放棄修改嗎？")){ $("#sh-p").value = v.p; return; } v.edit = false; v.p = p; lsSet("p_" + v.id, p); showPage(); }
  function showText(){
    var v = B.view, box = $("#sh-tx"); if(!v || !box) return; var t = (B.text[v.id] || {})["p" + v.p];
    if(v.edit){ box.innerHTML = '<textarea id="sh-ed" aria-label="這一頁的文字"></textarea><div class="tools"><button class="btn sm primary" data-sh="save">儲存</button><button class="btn sm ghost" data-sh="noedit">取消</button></div>'; $("#sh-ed").value = (t || "").trim(); return; }
    box.innerHTML = t == null ? '<p class="note">這一頁的文字還沒讀。' + (B.job && B.job.id === v.id ? '正在讀，等一下再翻回來看。' : '') + '</p>' : t.trim() ? '<div class="sh-tt">' + mark(t, v.q) + '</div>' : '<p class="note">這一頁沒有文字。</p>'; var mk = box.querySelector("mark"); if(mk) mk.scrollIntoView({ block: "nearest" });
  }
  async function showPage(){
    var v = B.view, m = B.idx[v.id], box = $("#sh-pg"), my = v.tok = (v.tok || 0) + 1; $("#sh-p").value = v.p; showText(); box.scrollTop = 0;
    var doc = null; try{ doc = await docOf(v.id); }catch(e){ console.warn(e); } if(B.view !== v || v.tok !== my) return;
    if(!doc){
      var d = driveId(m.url), pick = '<button class="btn sm" data-sh="pick">選這本的 PDF</button>';
      box.innerHTML = d ? '<iframe src="https://drive.google.com/file/d/' + d + '/preview" title="' + esc(m.title) + '" allow="autoplay"></iframe><div class="sh-np note">雲端硬碟的畫面不會跟著翻頁。想要跟著翻，' + pick + '</div>' : '<div class="sh-np"><p>這台裝置還沒有這本的 PDF，所以看不到頁面。右邊的文字照樣可以看和搜尋。</p>' + pick + (safeUrl(m.url) ? ' <a class="btn sm" target="_blank" rel="noopener noreferrer" href="' + esc(safeUrl(m.url)) + '">打開連結</a>' : '') + '</div>'; return;
    }
    if(!box.querySelector("canvas")) box.innerHTML = '<canvas></canvas>'; if(!m.n){ m.n = doc.numPages; }
    var off = document.createElement("canvas"), pg = await doc.getPage(Math.min(v.p, doc.numPages)); await paint(pg, off, Math.min(1800, Math.max(700, box.clientWidth * Math.min(2, window.devicePixelRatio || 1)))); if(B.view !== v || v.tok !== my) return;
    var cv = box.querySelector("canvas"); cv.width = off.width; cv.height = off.height; cv.getContext("2d").drawImage(off, 0, 0); cv.setAttribute("aria-label", "第 " + v.p + " 頁");
  }
  async function saveText(id, p, t){ var o = {}; o["p" + p] = tidy(t) || " "; await fbUpdate(base() + "/text/" + id, o); Object.assign(await textOf(id), o); var n = Object.keys(B.text[id]).length; if(n !== B.idx[id].done){ B.idx[id].done = n; fbUpdate(base() + "/index/" + id, { done: n }); } }

  // ---------- 抓生詞：用詞表對照這幾頁的文字，挑教材裡還沒有的 ----------
  async function dict(){
    if(B.dict) return B.dict; var g = function(f){ return fetch("tools/tbcl/data/" + f + "?v=" + MM_V).then(function(r){ if(!r.ok) throw new Error(f); return r; }); };
    var r = await Promise.all([g("tbcl.tsv").then(function(x){ return x.text(); }), g("vocabinfo.json").then(function(x){ return x.json(); }), g("freq.tsv").then(function(x){ return x.text(); })]), d = { lv: {}, info: r[1], w: {}, max: 1 };
    r[0].split("\n").forEach(function(l){ if(!l || l[0] === "#") return; var c = l.split("\t"); d.lv[c[0]] = c[1]; d.w[c[0]] = 1; }); r[2].split("\n").forEach(function(l){ if(!l || l[0] === "#") return; var w = l.split("\t")[0]; if(w.length > 1) d.w[w] = d.w[w] || 2; });
    (S.bank || []).forEach(function(L){ arrOf(L && L.vocab).forEach(function(v){ var w = v && String(v["生詞"] || "").trim(); if(w && /^[\u3400-\u9fff]+$/.test(w)) d.w[w] = 1; }); }); Object.keys(d.w).forEach(function(w){ if(w.length <= 8 && w.length > d.max) d.max = w.length; }); return (B.dict = d);
  }
  function pickWords(t, d){
    var out = [], seen = {}; (t.replace(/([\u3400-\u9fff])\n(?=[\u3400-\u9fff])/g, "$1\n").match(/[\u3400-\u9fff]+/g) || []).forEach(function(run){
      for(var i = 0; i < run.length;){ var w = null; for(var k = Math.min(d.max, run.length - i); k > 1; k--){ if(d.w[run.substr(i, k)]){ w = run.substr(i, k); break; } } w = w || run[i]; i += w.length; if(!seen[w] && d.w[w]){ seen[w] = 1; out.push(w); } }
    }); return out;
  }
  // 課本自己的生詞表：一行開頭是「（編號）詞語」，後面接拼音、注音或英文
  function listedWords(t){ var o = {}; t.split("\n").forEach(function(l){ var m = /^\s*(?:[(（]?\d{1,3}[)）.、]?\s*)?([\u3400-\u9fff]{1,8})\s*[|｜「]?\s*(?=[A-Za-zÀ-ɏɑ\u3100-\u312f(（])/.exec(l); if(m && /[A-Za-zÀ-ɏɑ\u3100-\u312f]{2}/.test(l.slice(m[0].length))) o[m[1]] = 1; }); return o; }
  function cnNum(s){ if(/^\d+$/.test(s)) return Number(s); var D = "零一二三四五六七八九", m = /^([一二三四五六七八九])?十([一二三四五六七八九])?$/.exec(s); if(m) return (m[1] ? D.indexOf(m[1]) : 1) * 10 + (m[2] ? D.indexOf(m[2]) : 0); return D.indexOf(s); }
  function guessLesson(id, p, keys){
    var t = B.text[id] || {}, no = 0; for(var i = p; i > 0 && i > p - 30 && !no; i--){ var m = /第\s*([一二三四五六七八九十]{1,3}|\d{1,2})\s*課/.exec(String(t["p" + i] || "")); if(m) no = cnNum(m[1]); }
    var bk = null; try{ bk = findBookByTitle(B.idx[id].title); }catch(e){} var last = lsGet("les_" + id), same = no > 0 ? keys.filter(function(k){ return parseKey(k).no === no; }) : [], lb = bk || (last && (parseKey(last) || {}).book), hit = lb ? same.filter(function(k){ return parseKey(k).book === lb; })[0] : same.length === 1 ? same[0] : ""; return hit || (keys.indexOf(last) >= 0 ? last : "");
  }
  async function vocabDlg(){
    var v = B.view, n = B.idx[v.id].n || 1, keys = lessonKeys(null).filter(function(k){ return !isUnit(k) && parseKey(k); }), d = document.createElement("dialog"), les = guessLesson(v.id, v.p, keys), a = v.p, z = v.p, list = [], off = {}, dic; d.className = "sh-dlg"; document.body.appendChild(d);
    var bks = []; keys.forEach(function(k){ var b = parseKey(k).book; if(bks.indexOf(b) < 0) bks.push(b); });
    d.innerHTML = '<h3>抓生詞</h3><div class="sh-row"><label>第 <input type="number" data-k="a" min="1" max="' + n + '" value="' + a + '"> 到 <input type="number" data-k="z" min="1" max="' + n + '" value="' + z + '"> 頁</label><label class="gr">加到 <select data-k="les"><option value="">選課次</option>' + bks.map(function(b){ return '<optgroup label="' + esc(bookTitle(b)) + '">' + keys.filter(function(k){ return parseKey(k).book === b; }).map(function(k){ var x = lessonShort(k); return '<option value="' + esc(k) + '"' + (k === les ? ' selected' : '') + '>' + esc((x.no + " " + x.name).trim()) + '</option>'; }).join("") + '</optgroup>'; }).join("") + '</select></label></div><div class="sh-wl"><p class="note">整理中…</p></div><div class="sh-row end"><span class="note" data-cnt></span><span style="flex:1;"></span><button class="btn sm ghost" data-x="none">全部不選</button><button class="btn sm ghost" data-x="no">取消</button><button class="btn sm primary" data-x="ok">加進教材</button></div>'; d.showModal();
    var box = d.querySelector(".sh-wl"), count = function(){ var c = box.querySelectorAll("input:checked").length; d.querySelector("[data-cnt]").textContent = "選了 " + c + " 個" + (les ? "" : "，還沒選課次"); d.querySelector('[data-x="ok"]').disabled = !c || !les; };
    var close = function(){ try{ d.close(); }catch(e){} d.remove(); }; d.oncancel = function(e){ e.preventDefault(); close(); };
    async function scan(){
      try{ dic = await dict(); await trLoadPinyin(); }catch(e){ box.innerHTML = '<p class="note">詞表沒有載入成功，請檢查網路再試。</p>'; return; }
      var t = "", tx = B.text[v.id] || {}; for(var i = a; i <= z; i++) t += "\n" + (tx["p" + i] || ""); var has = {}; (S.bank || []).forEach(function(L){ arrOf(L && L.vocab).forEach(function(x){ var w = x && String(x["生詞"] || "").trim(); if(w && !has[w]) has[w] = lkey(L.book || DEFAULT_BOOK, L.lesson); }); });
      list = []; var ls = listedWords(t), ws = Object.keys(ls).concat(pickWords(t, dic).filter(function(w){ return !ls[w]; })).filter(function(w){ return !/^第?[零一二三四五六七八九十百兩]+[課頁冊]?$/.test(w); }); for(var j = 0; j < ws.length; j++){ var w = ws[j], inf = dic.info[w] || [], r = await trReading(w); list.push({ w: w, py: r.py, zy: r.zy, pos: inf[1] || "", en: String(inf[2] || "").split(/;\s*/).filter(function(x){ return !/\[.*\]/.test(x); }).slice(0, 2).join("; "), lv: dic.lv[w] || "", has: has[w] || "", ls: !!ls[w] }); }
      paintList();
    }
    function row(x, i){ return '<label class="sh-w' + (x.has ? ' has' : '') + '"><input type="checkbox" data-i="' + i + '"' + ((off[x.w] == null ? x.ls && !x.has : !off[x.w]) ? ' checked' : '') + '><b>' + esc(x.w) + '</b><span>' + esc(x.py) + '</span><span class="en">' + esc(x.has ? "已經在" + ((lessonShort(x.has).no) || "教材") + "裡" : x.en || "（沒有英文，之後再補）") + '</span>' + (x.lv ? '<i>' + x.lv + ' 級</i>' : '') + '</label>'; }
    function paintList(){
      var lst = [], nw = [], one = [], old = []; list.forEach(function(x, i){ (x.has ? old : x.ls ? lst : x.w.length === 1 ? one : nw).push(row(x, i)); });
      box.innerHTML = (lst.length ? '<h4>課本生詞表裡的</h4>' + lst.join("") : '') + (nw.length ? '<h4>' + (lst.length ? '其他出現的詞' : '這幾頁出現的詞') + '（要的再勾）</h4>' + nw.join("") : '') + (lst.length || nw.length ? '' : '<p class="note">這幾頁沒有教材裡還沒有的詞。</p>') + (one.length ? '<details><summary>單字 ' + one.length + ' 個</summary>' + one.join("") + '</details>' : '') + (old.length ? '<details><summary>教材裡已經有的 ' + old.length + ' 個</summary>' + old.join("") + '</details>' : ''); count();
    }
    d.onchange = function(e){ var k = e.target.dataset.k; if(k === "les"){ les = e.target.value; count(); return; } if(k){ var x = Math.max(1, Math.min(n, Number(e.target.value) || 1)); if(k === "a"){ a = x; if(z < a) z = a; } else { z = x; if(a > z) a = z; } if(z - a > 29) z = a + 29; d.querySelector('[data-k="a"]').value = a; d.querySelector('[data-k="z"]').value = z; scan(); return; } if(e.target.dataset.i){ off[list[e.target.dataset.i].w] = !e.target.checked; count(); } };
    d.onclick = async function(e){
      var b = e.target.closest("[data-x]"); if(!b) return; if(b.dataset.x === "no") return close(); if(b.dataset.x === "none"){ box.querySelectorAll("input:checked").forEach(function(c){ c.checked = false; off[list[c.dataset.i].w] = true; }); return count(); }
      var rows = Array.prototype.map.call(box.querySelectorAll("input:checked"), function(c){ return list[c.dataset.i]; }); b.disabled = true; b.textContent = "儲存中…";
      try{ var got = await addWords(les, rows); lsSet("les_" + v.id, les); close(); toast("「" + lessonShort(les).no + "」加了 " + got + " 個生詞" + (got < rows.length ? "，另外 " + (rows.length - got) + " 個這一課本來就有" : "")); }catch(er){ console.warn(er); b.disabled = false; b.textContent = "加進教材"; toast("沒有存成功，請檢查網路"); }
    }; scan();
  }
  async function addWords(k, rows){
    var pk = parseKey(k), t = S.teacher.id, bank = await fbGet("teacherVocabBanks/" + t), cd = arrOf(bank && bank.courseData), today = ymd(new Date()), n = 0;
    var L = cd.filter(function(x){ return x && (x.book || DEFAULT_BOOK) === pk.book && Number(x.lesson) === pk.no; })[0]; if(!L){ L = { lesson: pk.no, title: ((S.plat.lessons || {})[k] || {}).title || "", vocab: [], grammar: [], texts: [] }; if(pk.book !== DEFAULT_BOOK) L.book = pk.book; cd.push(L); }
    L.vocab = arrOf(L.vocab); var have = {}; L.vocab.forEach(function(x){ if(x) have[String(x["生詞"] || "").trim()] = 1; });
    rows.forEach(function(r){ if(have[r.w]) return; have[r.w] = 1; n++; var o = { "生詞": r.w, "新增日期": today }; [["拼音", r.py], ["注音", r.zy], ["詞性", r.pos], ["英文翻譯", r.en]].forEach(function(p){ if(p[1]) o[p[0]] = p[1]; }); L.vocab.push(o); });
    if(n){ await fbUpdate("teacherVocabBanks/" + t, { courseData: cd, updatedAt: Date.now(), updatedBy: S.teacher.name || t }); try{ await syncLessonIndex(); }catch(e){} } return n;
  }

  // ---------- 按鈕 ----------
  async function act(a, b){
    var id = b.dataset.id, m = id && B.idx[id], v = B.view;
    if(a === "close") return close(); if(a === "back"){ if(v.edit && !confirm("文字還沒存，要放棄修改嗎？")) return; B.view = null; return draw(); }
    if(a === "add"){ B.re = null; $("#sh-f").click(); }
    else if(a === "open") openBook(id); else if(a === "hit") openBook(id, Number(b.dataset.p));
    else if(a === "stop"){ if(B.job && B.job.id === id) B.job.stop = true; queue = queue.filter(function(x){ return x !== id; }); b.disabled = true; if(!B.job || B.job.id !== id) draw(); }
    else if(a === "go"){ if(await getFile(id)) enqueue(id); else { B.re = id; toast("這台裝置沒有這本的 PDF，請再選一次檔案"); $("#sh-f").click(); } }
    else if(a === "name"){ var nm = await askText("這本書叫什麼名字？", m.title, "儲存"); if(nm){ await fbUpdate(base() + "/index/" + id, { title: nm.slice(0, 120) }); m.title = nm.slice(0, 120); draw(); } }
    else if(a === "kind"){ var k = await askChoice("「" + m.title + "」放在哪一類？", [{ label: "分類", items: KINDS.map(function(x){ return { v: x[0], t: x[1] }; }) }], "儲存", m.kind || "book"); if(k){ await fbUpdate(base() + "/index/" + id, { kind: k }); m.kind = k; draw(); } }
    else if(a === "url"){ var u = await askText("貼上這本在 Google 雲端硬碟的連結（換裝置時可以看頁面）", m.url || "", "儲存", "text", true); if(u == null) return; if(u && !safeUrl(u)){ toast("這不是網址"); return; } await fbUpdate(base() + "/index/" + id, { url: u || null }); m.url = u; toast(u ? "連結存好了" : "連結拿掉了"); }
    else if(a === "del"){ if(!confirm("刪除「" + m.title + "」？\n平台上讀好的文字和這台裝置上的副本會刪掉；您自己電腦和雲端硬碟裡的 PDF 不會動。已經加進教材的生詞也不會動。")) return; if(B.job && B.job.id === id) B.job.stop = true; queue = queue.filter(function(x){ return x !== id; }); while(B.job && B.job.id === id) await new Promise(function(r){ setTimeout(r, 200); }); var up = {}; up["index/" + id] = null; up["text/" + id] = null; await fbUpdate(base(), up); delete B.idx[id]; delete B.text[id]; if(B.mem) delete B.mem[id]; store("readwrite", function(s){ return s.delete(key(id)); }).catch(function(){}); draw(); }
    else if(a === "prev") goPage(v.p - 1); else if(a === "next") goPage(v.p + 1); else if(a === "nexthit") goPage(v.hits.filter(function(p){ return p > v.p; })[0] || v.hits[0]);
    else if(a === "vocab") vocabDlg();
    else if(a === "copy"){ var t = String((B.text[v.id] || {})["p" + v.p] || "").trim(); if(!t){ toast("這一頁沒有文字"); return; } try{ await navigator.clipboard.writeText(t); toast("已複製這一頁的文字"); }catch(e){ toast("瀏覽器不讓網頁複製，請自己選取文字"); } }
    else if(a === "edit"){ v.edit = true; showText(); $("#sh-ed").focus(); } else if(a === "noedit"){ v.edit = false; showText(); }
    else if(a === "save"){ var tx = $("#sh-ed").value; await saveText(v.id, v.p, tx); v.edit = false; showText(); toast("存好了"); }
    else if(a === "reocr"){ var doc = await docOf(v.id); if(!doc){ toast("這台裝置沒有這本的 PDF，請先選檔案"); return; } var p0 = v.p; b.disabled = true; b.textContent = "辨識中…"; try{ var nt = await ocrPage(await doc.getPage(p0)); if(!tidy(nt)) toast("這一頁沒有認出文字，原本的留著"); else { await saveText(v.id, p0, nt); if(B.view === v) showText(); toast("重新辨識好了"); } } finally { b.disabled = false; b.textContent = "重新辨識"; } }
    else if(a === "pick"){ var f = document.createElement("input"); f.type = "file"; f.accept = "application/pdf,.pdf"; f.onchange = function(){ if(f.files[0]) relink(v.id, f.files[0]); }; f.click(); }
  }
  function close(){ if(!B.ov) return; if(B.view && B.view.edit && !confirm("文字還沒存，要放棄修改嗎？")) return; document.removeEventListener("keydown", keys); B.ov.remove(); B.ov = null; B.view = null; B.q = ""; document.body.classList.remove("syn-open"); if(B.job) toast("書還在讀，這個分頁不要關就會繼續"); }
  function keys(e){ if(!B.view || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName) || document.querySelector("dialog[open]")) return; if(e.key === "ArrowLeft") goPage(B.view.p - 1); else if(e.key === "ArrowRight") goPage(B.view.p + 1); }
  window.mmShelfOpen = async function(api){ use(api);
    if(B.ov) return; if(!document.getElementById("shelf-css")){ var l = document.createElement("link"); l.id = "shelf-css"; l.rel = "stylesheet"; l.href = DIR + "shelf.css?v=" + MM_V; document.head.appendChild(l); }
    var ov = B.ov = document.createElement("div"); ov.className = "syn-ov shelf"; ov.innerHTML = '<div class="syn-bar"><button class="btn sm" id="sh-b" data-sh="back" style="display:none;">‹ 書架</button><b id="sh-t">教科書和教師手冊</b><span style="flex:1;"></span><button class="btn sm" data-sh="close">關閉 ✕</button></div><div class="sh-main"><div class="sh-in"><p class="note">載入中…</p></div></div>'; document.body.appendChild(ov); document.body.classList.add("syn-open"); document.addEventListener("keydown", keys);
    ov.onclick = function(e){ var b = e.target.closest("[data-sh]"); if(!b) return; Promise.resolve(act(b.dataset.sh, b)).catch(function(er){ console.warn(er); toast("沒有成功，請檢查網路再試一次"); }); };
    try{ await loadIdx(); }catch(e){ if($(".sh-in")) $(".sh-in").innerHTML = '<p class="note">讀取失敗，請檢查網路後再打開。</p>'; return; } draw();
  };
})();
