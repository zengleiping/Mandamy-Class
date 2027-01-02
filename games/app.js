/* 曼米中文 · 生詞遊戲：頁面流程
   老師（從平台的課堂活動打開）：設定 → 自己投影試玩／作業連結／即時多人遊戲
   學生：?t=老師&set=作業連結 → 自己練習；?code=房間代碼（或 ?join）→ 加入即時遊戲 */
(function(){
  var MG = window.MG, app = document.getElementById("app");
  var G = MG.G = { ctx: null, cfg: null, trStore: {}, pool: [] };
  var EMBED = MG.qs.get("embed") === "1";

  // ---------- 預設設定 ----------
  function defaults(game){
    var D = {
      game: game || "match", lessons: {}, custom: [], sample: "fixed", cap: 30, lang: "en", phon: "zy",
      match: { mode: "speed", seconds: 60, pair: "p", batch: 6, theme: "plain", themeFree: true, music: "happy" },
      blast: { q: "w2p", input: "tap", lives: 3, speed: 3, seconds: 0, theme: "space", themeFree: true, music: "space", liveOut: "revive" },
      quiz: { q: "mix", count: 10, sec: 15, voice: "zh-TW-HsiaoChenNeural", music: "happy" },
      order: { mode: "survive", flow: "free", pace: "fast", voice: "zh-TW-HsiaoChenNeural", lives: 2, comeback: true, start: 2, maxLen: 6, plays: 2, perWord: 3.5, show: "both", music: "relax" },
      whack: { char: "cat", q: "w2p", lives: 3, speed: 3, seconds: 90, music: "happy" },
      find: { show: "zhzy", ctrl: "teacher", cursor: "lens", tts: true, pts: 10, bonus: 20 },
      cards: { n: 12, back: "num", label: "show", ans: "mc", q: "mix", sec: 20, pts: 10, music: "" },
      avalon: { roles: "base", tables: 0, talk: 120, say: 3, music: "" },
      joker: { ver: "vocab", vs: "solo", rounds: 5, sec: 90, diff: "mid", lives: 3, music: "happy" },
      live: { scoring: "avg", seconds: 90, stuMusic: true }
    }; Object.keys(MG.TG).forEach(function(k){ D[k] = Object.assign({}, MG.TG[k].defaults); }); return D;
  }
  function merge(a, b){ Object.keys(b || {}).forEach(function(k){ if(b[k] && typeof b[k] === "object" && !Array.isArray(b[k]) && a[k] && typeof a[k] === "object") merge(a[k], b[k]); else if(b[k] !== undefined) a[k] = b[k]; }); return a; }
  function prefKey(){ return "mm_game_cfg_" + (G.ctx.t || "") + "_" + (G.ctx.cls ? G.ctx.cls.c : ""); }
  function saveCfg(){
    try{ localStorage.setItem(prefKey(), JSON.stringify(G.cfg)); }catch(e){}
    clearTimeout(saveCfg.t); saveCfg.t = setTimeout(function(){ if(G.ctx.t) MG.fb.set("teacherPlatform/" + G.ctx.t + "/gamePrefs/" + (G.ctx.cls ? G.ctx.cls.c : "_"), G.cfg).catch(function(){}); }, 1200);
  }

  // ---------- 出題範圍 ----------
  function visWords(l){ return (l.words || []).filter(function(w){ return !w.s || G.cfg.supp; }); }   // 補充生詞（w.s）：老師勾「加入補充生詞」才會出題
  function lessonsSel(){ var L = G.cfg.lessons || {}; return G.ctx.lessons.map(function(l){ return Object.assign({}, l, { words: visWords(l), pct: Number(L[l.key]) || 0 }); }).filter(function(l){ return l.pct > 0 && l.words.length; }); }
  function poolFor(seed){ return MG.applyTr(MG.buildPool(lessonsSel().map(cloneLesson), G.cfg.sample, seed || 1, G.cfg.cap), G.trStore); }
  function cloneLesson(l){ return Object.assign({}, l, { words: l.words.map(function(w){ return Object.assign({}, w, { tr: Object.assign({}, w.tr) }); }) }); }
  function presetFrom(key, only){   // only：哪些前面的課可以納入（老師自己按「套用」時不限制）
    var keys = G.ctx.lessons.map(function(l){ return l.key; }), i = keys.indexOf(key); if(i < 0) return;
    if(only){ keys = keys.slice(0, i).filter(function(k){ return only(k); }).concat(key); i = keys.length - 1; }
    var steps = [100, 80, 60, 40, 20], L = {};
    for(var j = 0; j < steps.length && i - j >= 0; j++) L[keys[i - j]] = steps[j];
    G.cfg.lessons = L;
  }

  // ---------- 自己輸入的生詞：當作一課「自己輸入的生詞」放進出題範圍，跟其他課次一樣勾選、設定抽幾成 ----------
  function syncCustom(){
    G.ctx.lessons = G.ctx.lessons.filter(function(l){ return l.key !== "_custom"; });
    var cu = (G.cfg.custom || []).filter(function(x){ return x && x.w; });
    if(cu.length) G.ctx.lessons.push({ key: "_custom", title: "自己輸入的生詞", short: "自訂", words: cu.map(function(x, i){ return { id: "c" + i, w: x.w, p: x.p || "", zy: "", tr: Object.assign({}, x.tr || {}), e: x.e || "", pic: "" }; }) });
  }
  function autoPy(w){ try{ return window.pinyinPro ? window.pinyinPro.pinyin(w) : ""; }catch(e){ return ""; } }
  // 貼上的文字拆成詞語：一行一個，詞語後面可以接空格／逗號再寫翻譯（例如「冬天 winter」）
  function parseCustomLines(txt){
    return String(txt || "").split(/\n/).map(function(ln){ return ln.trim(); }).filter(Boolean).map(function(ln){
      var parts = ln.split(/[\s,，、;；\t]+/).filter(Boolean), hi = -1;
      for(var i = 0; i < parts.length; i++){ if(/[㐀-鿿]/.test(parts[i])){ hi = i; break; } }
      if(hi < 0) return null;
      var w = parts[hi], rest = parts.filter(function(x, i){ return i !== hi; }).join(" ");
      return { w: w, p: "", tr: {}, e: "", _t: rest };
    }).filter(Boolean);
  }
  function customEditor(){
    var lang = G.cfg.lang, rows = (G.cfg.custom || []).map(function(x){ return { w: x.w, p: x.p || "", tr: Object.assign({}, x.tr || {}), e: x.e || "" }; });
    var d = MG.dialog('<h3>自己輸入生詞</h3><p class="note">不一定要用教材的生詞：想考哪些詞，就自己打。存好以後，它會變成出題範圍裡的一課「自己輸入的生詞」，跟其他課一樣勾選、設定抽幾成；配對和 Blast 都可以用。</p>' +
      '<label class="note">快速貼上（一行一個詞語，詞語後面可以接空格或逗號再寫翻譯）</label><textarea id="cu-paste" class="mg-in" rows="4" placeholder="例如：&#10;冬天 winter&#10;圍巾，scarf&#10;火鍋"></textarea>' +
      '<div class="mg-row" style="margin:6px 0;"><button type="button" class="mg-btn sm" id="cu-add">加入下面的表格</button><button type="button" class="mg-btn sm" id="cu-row">＋ 加一列</button><span class="note">拼音會自動補（可以修改，數字標調也可以，例如 ni3 hao3）</span></div>' +
      '<div class="tr-wrap"><table class="tr-table"><thead><tr><th>詞語</th><th>拼音</th><th>' + MG.esc(MG.langShort(lang)) + '</th><th>圖片（Emoji）</th><th></th></tr></thead><tbody id="cu-body"></tbody></table></div>' +
      '<div class="mg-row end"><span class="note" id="cu-st" style="margin-right:auto;"></span><button class="mg-btn" id="cu-tr">自動翻譯缺的</button><button class="mg-btn" data-close>取消</button><button class="mg-btn primary" id="cu-save">儲存</button></div>', { wide: true });
    var body = d.querySelector("#cu-body");
    function draw(){
      body.innerHTML = rows.map(function(r, i){
        return '<tr><td><input data-i="' + i + '" data-f="w" value="' + MG.esc(r.w) + '"></td><td><input data-i="' + i + '" data-f="p" value="' + MG.esc(r.p) + '"></td><td><input data-i="' + i + '" data-f="t" value="' + MG.esc(MG.trOf(r, lang)) + '"></td><td><input data-i="' + i + '" data-f="e" value="' + MG.esc(r.e) + '" placeholder="例如 ❄️"></td><td><button type="button" class="mg-btn sm ghost" data-del="' + i + '">刪除</button></td></tr>';
      }).join("") || '<tr><td colspan="5" class="note">還沒有生詞：在上面貼上，或按「＋ 加一列」。</td></tr>';
      d.querySelector("#cu-st").textContent = rows.length ? "共 " + rows.length + " 個（至少要 4 個才能玩 Blast、3 個才能玩配對）" : "";
    }
    function pull(){ body.querySelectorAll("input").forEach(function(inp){ var i = Number(inp.dataset.i), r = rows[i]; if(!r) return; var f = inp.dataset.f, v = inp.value.trim(); if(f === "w") r.w = v; else if(f === "p") r.p = v; else if(f === "e") r.e = v; else if(f === "t"){ r.tr = r.tr || {}; if(v) r.tr[lang] = v; else delete r.tr[lang]; } }); }
    draw();
    d.addEventListener("change", function(e){
      var t = e.target; if(!t.dataset || !t.dataset.f) return; pull();
      var i = Number(t.dataset.i), r = rows[i];
      if(t.dataset.f === "w" && r.w && !r.p){ r.p = autoPy(r.w); draw(); }
      if(t.dataset.f === "p"){ r.p = MG.pyNum(r.p); draw(); }
    });
    d.addEventListener("click", function(e){
      var t = e.target;
      if(t.dataset && t.dataset.del !== undefined){ pull(); rows.splice(Number(t.dataset.del), 1); draw(); return; }
      if(t.id === "cu-row"){ pull(); rows.push({ w: "", p: "", tr: {}, e: "" }); draw(); var ins = body.querySelectorAll('input[data-f="w"]'); if(ins.length) ins[ins.length - 1].focus(); return; }
      if(t.id === "cu-add"){
        pull(); var have = {}, add = parseCustomLines(d.querySelector("#cu-paste").value), n = 0; rows.forEach(function(r){ have[r.w] = 1; });
        add.forEach(function(a){ if(have[a.w]) return; have[a.w] = 1; a.p = autoPy(a.w); if(a._t) a.tr[lang] = a._t; delete a._t; rows.push(a); n++; });
        d.querySelector("#cu-paste").value = ""; draw(); MG.toast(n ? "已加入 " + n + " 個詞語" : "沒有可以加入的詞語（要有中文字，或是已經在表格裡了）"); return;
      }
      if(t.id === "cu-tr"){
        pull(); var st = d.querySelector("#cu-st"), todo = rows.filter(function(r){ return r.w && !MG.trOf(r, lang); }), left = todo.length;
        if(!left){ MG.toast("每個詞語都有翻譯了"); return; }
        st.textContent = "自動翻譯中…（" + left + " 個）";
        MG.translateMissing(todo, lang, function(w, tx){ left--; st.textContent = left > 0 ? "自動翻譯中…（還有 " + left + " 個）" : "自動翻譯完成，看一下有沒有要改的，再按儲存"; var i = rows.indexOf(w), inp = body.querySelector('input[data-i="' + i + '"][data-f="t"]'); if(inp && tx) inp.value = tx; }).catch(function(){ st.textContent = "翻譯失敗，請手動輸入"; });
        return;
      }
      if(t.id === "cu-save"){
        pull(); var clean = rows.filter(function(r){ return r.w; }).map(function(r){ if(!r.p) r.p = autoPy(r.w); return { w: r.w, p: MG.pyNum(r.p), tr: r.tr || {}, e: r.e || "" }; });
        var had = (G.cfg.custom || []).length > 0;
        G.cfg.custom = clean;
        if(clean.length && !had) G.cfg.lessons["_custom"] = 100;
        if(!clean.length) delete G.cfg.lessons["_custom"];
        syncCustom(); saveCfg(); d.close(); MG.toast(clean.length ? "已儲存 " + clean.length + " 個生詞" : "已清空自己輸入的生詞"); viewSetup();
      }
    });
  }

  // ---------- 老師：設定頁 ----------
  var SETUP_GAMES = [
    { id: "quiz", img: "../icons/act-quiz.png", t: "快問快答", d: "一題一題四選一，越快分數越高" },
    { id: "blast", img: "../icons/act-blast.png", t: "Blast", d: "答案從畫面掉下來，點對的那個" },
    { id: "whack", img: "../icons/act-whack.png", t: "打貓咪", d: "地洞冒出舉著答案的貓或地鼠，打對的那隻" },
    { id: "match", img: "../icons/act-match.png", t: "配對", d: "詞語和讀音、翻譯或圖片配成一對" },
    { id: "order", img: "../icons/act-listenorder.png", t: "聽音排序", d: "聽一串詞語，拖成聽到的順序，每輪多一個詞" },
    { id: "cards", img: "../icons/act-cards.png", t: "翻卡選題", d: "輪流選一張蓋著的卡，翻開生詞答題，幫小組得分" },
    { id: "find", img: "../icons/act-find.png", t: "找東西", d: "操控的人看不到目標，照同學說的上下左右前後走" },
    { id: "joker", img: "joker/menu.png", t: "小丑牌對戰", d: "湊牌型過關、賺金幣買小丑；可以一個人玩，或跟同學、別組比" },
    { id: "avalon", img: "avalon/menu.jpg", t: "阿瓦隆", d: "每人一個祕密身分，討論、投票，找出誰是壞人；練口說" }
  ].concat(Object.keys(MG.TG).map(function(k){ return Object.assign({ id: k }, MG.TG[k].info); }));
  /* 桌遊類（牌桌遊戲、阿瓦隆、小丑牌）的設定頁：像把遊戲盒打開放在桌上。左邊盒子封面和開始按鈕，右邊規則板 */
  function isBoard(g){ return MG.isTable(g) || g === "avalon" || g === "joker"; }
  var offStage = null;
  function boardLook(id){
    if(offStage){ offStage(); offStage = null; }
    if(id && MG.Stage){ offStage = MG.Stage.on(id); }
  }
  // 等待室（老師、學生）也用同一張桌子；root＝那個畫面最外層
  MG.boardLobby = function(g, root, ws){ if(!root) return; if(!isBoard(g)){ MG.brk(root, ".gd-l p, .lv-code p.note"); return; } root.classList.add("bs-lobby"); boardLook(g); if(ws && MG.Stage) MG.Stage.ink(ws); MG.glue(root, ".note, .gd-l p"); MG.brk(root, ".note, .gd-l p"); };
  // 結果頁：留在同一張牌桌上（按下去的時候先把主題留著，再換成結果）
  function resLook(g){ MG.boardLobby(g, app.querySelector(".gm-res") || app.firstElementChild); return isBoard(g) ? 60 : 700; }
  MG.boardCover = function(g){ var i = isBoard(g) && SETUP_GAMES.filter(function(x){ return x.id === g; })[0]; return i && i.img ? '<img class="bs-lc" src="' + i.img + '" alt="">' : ""; };
  // 換到別的畫面（等待室、遊戲、作業成績…）就把桌面收起來
  if(window.MutationObserver) new MutationObserver(function(){ if(offStage && !app.querySelector(".bs, .bs-lobby")) boardLook(null); }).observe(app, { childList: true });
  function boardSetup(c, info){
    var w = MG.$(".mg-setup"), M = MG.TG[c.game], el = function(cls, html){ var d = document.createElement("div"); d.className = cls; d.innerHTML = html || ""; return d; };
    w.classList.add("bs"); boardLook(c.game); try{ if(!MG.noWords(c)) MG.Stage.ink(poolFor(1)); }catch(e){}
    var head = w.querySelector(".mg-head"), n = M && M.min ? (M.min === M.max ? M.min : M.min + "～" + M.max) : c.game === "sgs" ? "4～8" : c.game === "avalon" ? "5～10" : "";
    head.innerHTML = '<img class="bs-cv" src="' + (info.img || "") + '" alt=""><div class="bs-ti"><h2>' + MG.esc(info.t) + '</h2><p>' + info.d + '</p>' + (n ? '<span class="bs-n"><img src="ui/team.png" alt="">一桌 ' + n + ' 人</span>' : '') + '</div>';
    // 一排一排的選項改成一格一格的規則卡
    MG.$$(".mg-opt", w).forEach(function(o){
      var g = el("bs-g"), it = null, ks = Array.prototype.slice.call(o.childNodes);
      ks.forEach(function(k){
        if(k.nodeType !== 1) return;
        if(k.tagName === "LABEL" && !k.querySelector("input")){ it = el("bs-i"); g.appendChild(it); if(k.innerHTML){ var h = el("bs-l"); h.innerHTML = k.innerHTML; it.appendChild(h); } return; }
        if(!it){ it = el("bs-i"); g.appendChild(it); } it.appendChild(k);
      });
      MG.$$(".bs-i", g).forEach(function(i){ var s = i.querySelectorAll(".mg-seg button"), len = 0; for(var j = 0; j < s.length; j++) len += s[j].textContent.length + 3; if(i.querySelector(".note, input, select") || len > 34 || !s.length) i.classList.add("w"); });
      if(o.classList.contains("mg-lang")) g.classList.add("mg-lang");
      o.parentNode.replaceChild(g, o);
    });
    var pn = w.querySelector(".mg-panel:not(.mg-fold)"), first = pn && pn.querySelector(".bs-i");
    if(first && /\.(ver|mode|roles)$/.test((first.querySelector("[data-seg]") || { dataset: {} }).dataset.seg || "")) first.classList.add("big");
    // 一格落單就拉滿，右邊不留洞
    MG.$$(".bs-g", w).forEach(function(g){ var run = 0, last = null; Array.prototype.forEach.call(g.children, function(i){ if(i.classList.contains("w")){ if(run % 2) last.classList.add("w"); run = 0; } else { run++; last = i; } }); if(run % 2) last.classList.add("w"); });
    var h3 = pn && pn.querySelector("h3"); if(h3) h3.textContent = "這一局的規則";
    if(EMBED && window.parent !== window){   // 手機上平台的標題收起來了，自己留一個回去的按鈕
      var bk = el("bs-bk", '<button type="button" class="mg-btn sm">‹ 回課堂活動</button>'); bk.firstChild.onclick = function(){ window.parent.postMessage({ mmGame: "back" }, "*"); }; w.insertBefore(bk, w.firstChild);
    }
    var pk = w.querySelector(".mg-pick"), sh = document.createElement("details"); sh.className = "mg-panel mg-fold bs-sh"; sh.dataset.ui = "shelf"; if((G.ui || {}).shelf) sh.open = true;
    sh.innerHTML = '<summary><h3>換別的遊戲</h3></summary>'; sh.appendChild(pk);
    var main = el("bs-m"), side = el("bs-s"), st = w.querySelector(".mg-start"), lr = w.querySelector("#lv-resume");
    side.appendChild(head); side.appendChild(st); if(MG.Tut && MG.Tut.has(c.game)){ var tb = el("bs-tut", MG.Tut.btn(c.game, "big")); st.insertBefore(tb, st.children[2] || null); } if(MG.Tut){ MG.Tut.cfg = function(g){ return G.cfg && G.cfg[g]; }; MG.Tut.phon = c.phon || "zy"; }
    MG.$$(".mg-panel", w).forEach(function(p){ if(p !== sh) main.appendChild(p); }); main.appendChild(sh);
    if(pn) main.insertBefore(pn, main.firstChild);
    w.appendChild(lr); w.appendChild(side); w.appendChild(main); 
    MG.glue(w, ".note, .bs-ti p, .bs-i .mg-seg button"); MG.brk(w, ".note, .bs-ti p"); MG.brk(w, ".bs-i .mg-seg button", true);
    // 選項排成兩行，最後一個自己一行拉得很長：改成平均排
    function segs(){ MG.$$(".bs-i .mg-seg", w).forEach(function(g){ var b = g.children, n = b.length, r = {}, k; g.classList.remove("h2"); g.classList.remove("h3"); g.classList.remove("h4"); for(var i = 0; i < n; i++) r[b[i].offsetTop] = (r[b[i].offsetTop] || 0) + 1; k = Object.keys(r).map(Number).sort(function(x, y){ return x - y; }); if(n > 3 && k.length === 2 && r[k[1]] === 1) g.classList.add(n === 4 ? "h2" : n < 7 ? "h3" : "h4"); }); } segs(); if(document.fonts && document.fonts.ready) document.fonts.ready.then(segs);
  }
  function viewSetup(){ if(MG.audioLoud) MG.audioLoud(false); full(isBoard(G.cfg.game));   // 桌遊類：手機上從設定畫面開始就占滿整個畫面
    if(!isBoard(G.cfg.game)) boardLook(null);
    var c = G.cfg, ctx = G.ctx, m = c.match, b = c.blast, qz = c.quiz, od = c.order;
    var pctOpts = function(v){ var s = ""; for(var p = 0; p <= 100; p += 10) s += '<option value="' + p + '"' + (p === v ? " selected" : "") + '>' + (p ? p + "%" : "不用") + '</option>'; return s; };
    var selL = lessonsSel(), cnts = MG.poolCounts(selL, c.cap), cntOf = {}; selL.forEach(function(l, i){ cntOf[l.key] = cnts[i]; });
    var rows = ctx.lessons.map(function(l){
      var pct = Number(c.lessons[l.key]) || 0, n = visWords(l).length, ns = (l.words || []).filter(function(w){ return w.s; }).length;
      return '<label class="sc-row' + (pct ? " on" : "") + '"><input type="checkbox" data-lk="' + MG.esc(l.key) + '"' + (pct ? " checked" : "") + '><span class="t" title="' + MG.esc(l.title) + '">' + MG.esc(l.title) + '</span><span class="n note">' + n + ' 個' + (ns && !c.supp ? '（不含補充 ' + ns + '）' : '') + '</span><select data-lp="' + MG.esc(l.key) + '">' + pctOpts(pct) + '</select><span class="note">抽 ' + (cntOf[l.key] || 0) + ' 個</span></label>';
    }).join("");
    var sum = MG.buildPool(selL, "fixed", 1, c.cap).length;
    var recent = ctx.recent && ctx.lessons.some(function(l){ return l.key === ctx.recent; }) ? ctx.recent : (ctx.lessons[ctx.lessons.length - 1] || {}).key;
    var recOpts = ctx.lessons.map(function(l){ return '<option value="' + MG.esc(l.key) + '"' + (l.key === recent ? " selected" : "") + '>' + MG.esc(l.title) + '</option>'; }).join("");
    var langOpts = MG.LANGS.map(function(l){ return '<option value="' + l.k + '"' + (l.k === c.lang ? " selected" : "") + '>' + MG.esc(l.n) + '</option>'; }).join("");
    var seg = function(name, val, list){ return '<div class="mg-seg" data-seg="' + name + '">' + list.map(function(x){ return '<button type="button" data-v="' + x[0] + '"' + (String(val) === String(x[0]) ? ' class="on"' : '') + '>' + MG.esc(x[1]) + '</button>'; }).join("") + '</div>'; };
    var quizOpts = '<div class="mg-opt"><label>題型</label>' + seg("quiz.q", qz.q, [["mix", "綜合（每題不一樣）"], ["w2p", "看詞語選拼音"], ["w2t", "看詞語選翻譯"], ["p2w", "看拼音選詞語"], ["t2w", "看翻譯選詞語"], ["a2w", "聽聲音選詞語"], ["a2t", "聽聲音選翻譯"], ["w2i", "看詞語選圖片"], ["i2w", "看圖片選詞語"]]) +
      '<label>題數</label>' + seg("quiz.count", qz.count, [[5, "5 題"], [10, "10 題"], [15, "15 題"], [20, "20 題"]]) +
      '<label>每題幾秒</label>' + seg("quiz.sec", qz.sec, [[10, "10 秒"], [15, "15 秒"], [20, "20 秒"], [30, "30 秒"]]) +
      (qz.q === "mix" || qz.q === "a2w" || qz.q === "a2t" ? '<label>發音</label>' + seg("quiz.voice", qz.voice || MG.TTS_VOICES[0][0], MG.TTS_VOICES) : '') +
      '<div class="note" style="margin-top:6px;">即時多人：全班同一秒進到同一題，時間到公布答案再出下一題，老師不用一題一題按。答對 100 分＋速度加分（最多 50 分），答錯扣 20 分，沒作答不扣分。「聽聲音」題用曼米語音伺服器的自然語音念詞語（連不上時改用裝置內建語音）。作業連結／自己練習：答完就公布答案，再進下一題。</div></div>';
    var odInfo = "";
    if(c.game === "order"){
      var odPool = poolFor(1).filter(function(w){ return w && w.w; }), odR = MG.Order.rounds(odPool, Object.assign({ seed: 1 }, od)), odN = odR.length ? odR[odR.length - 1].L : 0, odMin = Math.round(MG.Order.totalMs(Object.assign({ seed: 1 }, od), odPool) / 60000);
      odInfo = '<div class="note" style="margin-top:4px;">' + (odN ? '目前出題範圍有 ' + odPool.length + ' 個詞：會從 ' + odR[0].L + ' 個詞排到 ' + odN + ' 個詞，共 ' + odR.length + ' 輪，整局大約 ' + odMin + ' 分鐘。' + (Number(od.maxLen) && Number(od.maxLen) > odPool.length ? '（想排到 ' + od.maxLen + ' 個詞的話，要多勾幾課，或把「一局最多」調高。）' : '') : '生詞太少，至少要 ' + (od.start || 2) + ' 個詞。') + '</div>';
    }
    var orderOpts = '<div class="mg-opt"><label>玩法</label><div>' + seg("order.mode", od.mode, [["survive", "生存：答錯扣命，最後比誰撐得久"], ["score", "累積：沒有淘汰，比總分"]]) + '<div class="note" style="margin-top:4px;">' + (od.mode === "score" ? '每個人打滿所有輪，答得越快、排得越長分數越高。' : '答錯扣一條命；命用完就被淘汰，但還是可以「旁觀練習」：照樣聽、照樣排、照樣批改，只是不計分，所以不會沒事做。') + '</div></div>' +
      (od.mode === "score" ? '' : '<label>生命</label>' + seg("order.lives", od.lives, [[1, "1 條"], [2, "2 條"], [3, "3 條"]]) +
        '<label>復活</label><label style="display:flex;gap:6px;align-items:center;font-weight:400;"><input type="checkbox" data-chk="order.comeback"' + (od.comeback !== false ? " checked" : "") + '> 被淘汰的學生連續答對 2 輪就復活（回到遊戲，有 1 條命）</label>') +
      '<label>第一輪幾個詞</label>' + seg("order.start", od.start, [[2, "2"], [3, "3"], [4, "4"], [5, "5"], [6, "6"], [8, "8"], [10, "10"], [12, "12"]]) +
      '<label>最多幾個詞</label><div>' + seg("order.maxLen", od.maxLen, [[4, "4"], [5, "5"], [6, "6"], [8, "8"], [10, "10"], [12, "12"], [15, "15"], [20, "20"], [30, "30"], [0, "用完所有詞"]]) + odInfo + '</div>' +
      '<label>怎麼聽</label><div>' + seg("order.flow", od.flow || "free", [["free", "自由：邊聽邊排，可以重聽"], ["memory", "考記憶：全班先聽完才能作答"]]) + '<div class="note" style="margin-top:4px;">' + (od.flow === "memory" ? '每一輪全班一起聽一次音檔（不能重聽），整段念完才開始作答，考驗記憶力。聽的時候卡片會先出現但不能動。' : '每一輪一開始就會念，邊聽邊把卡片排進格子，也可以按「聽」重聽。') + '</div></div>' +
      (od.flow === "memory" ? '' : '<label>每輪可以聽幾次</label>' + seg("order.plays", od.plays, [[1, "1 次"], [2, "2 次"], [3, "3 次"]])) +
      '<label>語速</label>' + seg("order.pace", od.pace || "fast", [["slow", "慢"], ["normal", "一般"], ["fast", "快（預設）"], ["faster", "更快"], ["fastest", "極快"]]) +
      '<label>發音</label>' + seg("order.voice", od.voice || MG.TTS_VOICES[0][0], MG.TTS_VOICES) +
      '<label>作答時間</label>' + seg("order.perWord", od.perWord, [["2.5", "緊湊"], ["3.5", "一般"], ["5", "寬鬆"]]) +
      '<label>卡片上顯示</label>' + seg("order.show", od.show || "both", [["both", "詞語＋讀音"], ["zh", "只有詞語"], ["phon", "只有讀音"]]) +
      '<div class="note" style="margin-top:6px;">每一輪比上一輪多一個詞（詞表是同一份，但念的順序每輪重新打亂）。把卡片拖進格子排成聽到的順序（手機上點一下卡片也會放進下一個空格）。即時多人：全班同一秒進到同一輪。全對得 100 分＋長度加分＋速度加分；排錯的輪，每個放對位置的詞也有一點分數。語音用曼米語音伺服器的自然語音（預設曉臻，跟平台生詞發音同一個）；連不上時才改用裝置內建的中文語音。</div></div>';
    var cd = c.cards;
    var cdPool = c.game === "cards" ? poolFor(1).filter(function(w){ return w && w.w; }).length : 0, cdMax = MG.Cards ? MG.Cards.maxCards(cd, cdPool) : 0;
    var cardsOpts = '<div class="mg-opt"><label>卡背</label><div>' + seg("cards.back", cd.back, [["num", "數字"], ["fruit", "水果（學水果的中文）"], ["animal", "動物（學動物的中文）"]]) + '<div class="note" style="margin-top:4px;">' + (cd.back === "num" ? '卡牌蓋著只顯示號碼，學生說出想要的號碼。' : '卡背是' + (cd.back === "fruit" ? "水果" : "動物") + '圖案，學生可以順便練習說「我要蘋果」這樣的中文。最多 ' + MG.Cards[cd.back === "fruit" ? "FRUITS" : "ANIMALS"].length + ' 張。') + '</div></div>' +
      (cd.back === "num" ? '' : '<label>卡背上的字</label>' + seg("cards.label", cd.label || "show", [["show", "顯示中文名字和讀音"], ["hide", "只有圖案（學生自己說，卡上有小號碼）"]])) +
      '<label>幾張卡</label>' + seg("cards.n", cd.n, [[6, "6"], [8, "8"], [12, "12"], [16, "16"], [20, "20"], [24, "24"], [30, "30"], [40, "40"]]) + '<div class="note" style="margin-top:4px;">' + (cdMax < Number(cd.n) ? '⚠ 目前出題範圍只能發 ' + cdMax + ' 張（每張卡一個不同的生詞），請多勾幾課。' : '目前出題範圍有 ' + cdPool + ' 個詞，可以發 ' + Math.min(Number(cd.n), cdMax) + ' 張。') + '</div>' +
      '<label>翻開後怎麼回答</label>' + seg("cards.ans", cd.ans, [["mc", "選擇題（學生用自己的裝置選，自動算分）"], ["oral", "口說（唸出來、說意思或造句，老師按對錯）"]]) +
      (cd.ans === "oral" ? '' : '<label>題型</label>' + seg("cards.q", cd.q || "mix", [["mix", "綜合"], ["w2p", "看詞語選讀音"], ["p2w", "看讀音選詞語"], ["w2t", "看詞語選翻譯"]]) + '<label>每題幾秒</label>' + seg("cards.sec", cd.sec, [[10, "10 秒"], [15, "15 秒"], [20, "20 秒"], [30, "30 秒"], [0, "不限"]])) +
      '<label>答對得幾分</label>' + seg("cards.pts", cd.pts, [[5, "5"], [10, "10"], [20, "20"]]) +
      '<div class="note" style="margin-top:6px;">只有即時多人：學生用手機或電腦加入。輪到的人（有分組就小組輪流，每組再輪流派人）自己選一張卡，卡翻開是生詞，答對幫自己和小組得分，翻過的卡不能再選。老師的畫面是投影用的牌桌，也可以直接點卡代替沒有裝置的學生。沒有學生的裝置時，在等待室用「分組比賽」就可以分小組比分。</div></div>';
    var fd = c.find || {};
    var findOpts = '<div class="mg-opt"><label>方向詞怎麼顯示</label>' + seg("find.show", fd.show || "zhzy", MG.Find ? MG.Find.SHOWS : []) +
      '<label>誰來操控（看不到目標的人）</label>' + seg("find.ctrl", fd.ctrl || "teacher", [["teacher", "老師操控，學生指揮（全班）"], ["student", "學生操控，老師指揮（一對一）"]]) + (fd.ctrl === "student" ? '<div class="note" style="margin-top:4px;">老師的畫面看得到目標，學生的畫面是操控畫面（方向鍵、F／B 或畫面上的按鈕）。用第一位加入的學生當操控者；不能和「分組比賽」同時使用。</div>' : '') +
      '<label>游標</label>' + seg("find.cursor", fd.cursor || "lens", [["lens", "放大鏡"], ["hand", "手指"], ["robot", "小機器人"]]) +
      '<label>聽到方向詞的聲音</label>' + seg("find.tts", fd.tts === false ? "off" : "on", [["on", "有（學生按下去時念出來）"], ["off", "沒有"]]) +
      '<label>學生說對一個方向得幾分</label>' + seg("find.pts", fd.pts || 10, [[5, "5"], [10, "10"], [20, "20"]]) +
      '<label>找到了，大家再加幾分</label>' + seg("find.bonus", fd.bonus == null ? 20 : fd.bonus, [[0, "0"], [10, "10"], [20, "20"], [50, "50"]]) +
      '<div class="note" style="margin-top:6px;">只有即時多人。老師的畫面是投影用的操控畫面：看不到要找的東西，只能照同學的指示按鍵盤方向鍵（← ↑ ↓ →，F 前面，B 後面）或畫面上的十字鍵移動。學生的裝置看得到目標；輪到的學生（籤筒抽籤）說出「上面、下面、左邊、右邊、前面、後面」，也可以按按鈕。櫃子有 3 層（前面、中間、後面）、每層 3×3 格。預設全班合作，記錄這一局用了幾步、多少時間；在等待室打開「分組比賽」就是各組輪流玩同一個櫃子，比誰步數最少、誰時間最短。游標走到目標那一格就找到了。要老師請一位學生操作，就請他坐在老師的電腦前，同學指揮。東西是第一冊第一～五課的 24 個生詞。</div></div>';
    var wk = c.whack || {};
    var whackOpts = '<div class="mg-opt"><label>角色</label>' + seg("whack.char", wk.char || "cat", [["cat", "貓咪（像素貓，六種花色）"], ["mole", "地鼠"]]) + '<label>題目</label>' + seg("whack.q", wk.q || "w2p", [["w2p", "看詞語打拼音"], ["w2t", "看詞語打翻譯"], ["p2w", "看拼音打詞語"], ["t2w", "看翻譯打詞語"], ["a2w", "聽聲音打詞語"], ["a2t", "聽聲音打翻譯"], ["a2i", "聽聲音，地鼠是圖片"], ["i2w", "題目是圖片，地鼠是文字"], ["w2i", "題目是文字，地鼠是圖片"]]) +
      ((wk.q || "w2p").charAt(0) === "a" ? '<label>發音</label>' + seg("whack.voice", wk.voice || MG.TTS_VOICES[0][0], MG.TTS_VOICES) + '<div class="note" style="margin-top:4px;">聽聲音：用曼米語音伺服器的自然語音（預設曉臻），每一隻地鼠冒出來前先念一次，題目上有「再聽一次」。語音會在等待室先下載好。</div>' : '') +
      (/^(a2i|i2w|w2i)$/.test(wk.q || "") ? '<div class="note" style="margin-top:4px;">圖片以生詞庫的圖片／Emoji 圖示為主；沒有圖片的詞不會出現。要換圖片或補圖片：按「翻譯語言」那一格的「檢查／修改翻譯、拼音、圖片」，每個詞都可以改 Emoji 或上傳圖片（也可以直接在教材的生詞卡上傳）。</div>' : '') +
      '<label>生命</label><span><input type="number" class="mg-num" min="0" max="10" data-num="whack.lives" value="' + (wk.lives == null ? 3 : wk.lives) + '"> 條 <span class="note">（0＝不限，要搭配時間）</span></span>' +
      '<label>速度</label>' + seg("whack.speed", wk.speed || 3, [[1, "1 很慢"], [2, "2"], [3, "3"], [4, "4"], [5, "5 很快"]]) +
      '<label>時間</label>' + seg("whack.seconds", wk.seconds == null ? 90 : wk.seconds, [[0, "不限（命用完就結束）"], [60, "60 秒"], [90, "90 秒"], [120, "2 分鐘"], [180, "3 分鐘"]]) +
      '<div class="note" style="margin-top:6px;">上面出一個題目，地洞裡同時冒出 4 隻地鼠，每隻舉著一個答案，點對的那隻。打錯、或讓對的那隻縮回去都會少一條命。可以老師投影試玩、出作業連結讓學生自己玩，也可以開即時多人：個人比分數，開「分組」就是小組比賽（沒設時間時即時多人用 90 秒）。</div></div>';
    var jk = c.joker || {};
    var jokerOpts = '<div class="mg-opt"><label>版本</label><div>' + seg("joker.ver", jk.ver || "vocab", [["vocab", "生詞版"], ["poker", "原版（撲克牌）"]]) + '<div class="note" style="margin-top:4px;">' + (jk.ver === "poker" ? '一般撲克牌：湊對子、順子、同花、葫蘆…，不會用到生詞。' : '每個生詞有詞語、讀音、翻譯、圖片四張牌，把同一個生詞的牌湊成對子、三條、葫蘆、四條；湊錯就是 0 分。沒有圖片的詞就少一張牌。') + '</div></div>' +
      '<label>怎麼對戰</label><div>' + seg("joker.vs", jk.vs || "solo", [["solo", "兩人一組（一對一）"], ["team", "小組對小組"]]) + '<div class="note" style="margin-top:4px;">' + (jk.vs === "team" ? '一組共用一副手牌和金幣，組員輪流買小丑、出牌，其他人可以點牌給建議。在等待室分組，沒分好的話開始時會自動分。' : '每一關自動配對、換對手，兩個人拿到一樣的牌；人數是單數時，落單的那位這一關自己闖。') + '</div></div>' +
      '<label>難度</label><div>' + seg("joker.diff", jk.diff || "mid", [["easy", "簡單"], ["mid", "普通"], ["hard", "困難"]]) + '<div class="note" style="margin-top:4px;">難度決定每一關的目標分數，越後面的關目標越高。</div></div><label>幾關</label>' + seg("joker.rounds", jk.rounds || 5, [[3, "3"], [5, "5"], [7, "7"]]) + '<label>每一關幾秒</label>' + seg("joker.sec", jk.sec == null ? 90 : jk.sec, [[0, "不限時"], [45, "45 秒"], [60, "60 秒"], [75, "75 秒"], [90, "90 秒"], [120, "2 分鐘"]]) +
      '<label>生命</label><div>' + seg("joker.lives", jk.lives == null ? 3 : jk.lives, [[2, "2 條"], [3, "3 條"], [5, "5 條"], [0, "不淘汰"]]) + '<div class="note" style="margin-top:4px;">沒過關少一條命。即時多人時，命用完還是可以繼續練習，但不算名次；一個人玩時，命用完就結束。</div></div>' +
      '<div class="note" style="margin-top:6px;">每一關有目標分數，出牌 4 次以內加到目標就過關，分數＝籌碼 × 倍率。開始前先逛商店，用金幣買小丑（最多 5 張），小丑會一直幫忙加分。過關拿 4 金幣，剩下的出牌次數每次多 1 金幣；沒過關拿 2 金幣，少一條命。跟對手比：先看有沒有過關，再看剩幾次出牌，再看分數，贏的多 2 金幣。排名：過一關 100 分，剩的出牌每次 10 分，贏對手 30 分，同分比總分。老師的畫面投影全班的狀況，可以加時間或直接到下一步；老師的畫面要一直開著。</div></div>';
    var av = c.avalon || {};
    var avalonOpts = '<div class="mg-opt"><label>角色</label><div>' + seg("avalon.roles", av.roles || "base", [["base", "基本：梅林、刺客"], ["pm", "加派西維爾、莫甘娜"], ["all", "全部角色"]]) + '<div class="note" style="margin-top:4px;">第一次玩建議用「基本」。' + (av.roles === "all" ? '7 人以上的桌會多莫德雷德，10 人的桌再多奧伯倫。' : '') + '</div></div>' +
      '<label>分桌</label><div>' + seg("avalon.tables", av.tables || 0, [[0, "自動"], [1, "全班一桌"], [2, "2 桌"], [3, "3 桌"], [4, "4 桌"], ["grp", "照等待室的分組"]]) + '<div class="note" style="margin-top:4px;">一桌 5～10 個身分。自動：10 人以內一桌，更多就分成 6～8 人左右一桌。全班一桌而且超過 10 人時，兩三個人共用一個身分。不到 5 人會用電腦玩家補滿。' + (av.tables === "grp" ? '要在等待室打開「分組比賽」並分好組。' : '') + '</div></div>' +
      '<label>討論時間</label>' + seg("avalon.talk", av.talk == null ? 120 : av.talk, [[60, "1 分鐘"], [120, "2 分鐘"], [180, "3 分鐘"], [300, "5 分鐘"], [0, "不限時"]]) +
      '<label>討論句型</label>' + seg("avalon.say", av.say == null ? 3 : av.say, [[1, "簡單"], [2, "進階"], [3, "都要"], [0, "不顯示"]]) + '<label>句型讀音</label>' + seg("phon", c.phon || "zy", [["zy", "注音"], ["py", "拼音"], ["both", "注音＋拼音"]]) +
      '<div class="note" style="margin-top:6px;">每個人有一個祕密身分，按住自己的螢幕才看得到。隊長選人出任務，大家討論後投票；通過的話，隊員偷偷選「成功」或「失敗」。好人完成三次任務，而且梅林沒被刺客猜中就贏；三次任務失敗，或連續五次投票沒通過，就是壞人贏。老師的畫面可以投影，不會顯示誰是壞人；可以加時間或直接到下一步，畫面要一直開著。線上課分桌時，請搭配視訊的分組討論室。</div></div>';
    var gameOpts = MG.isTable(c.game) ? MG.TG[c.game].setup(c[c.game], seg, c) : c.game === "avalon" ? avalonOpts : c.game === "joker" ? jokerOpts : c.game === "find" ? findOpts : c.game === "whack" ? whackOpts : c.game === "cards" ? cardsOpts : c.game === "quiz" ? quizOpts : c.game === "order" ? orderOpts : c.game === "match" ?
      '<div class="mg-opt"><label>模式</label>' + seg("match.mode", m.mode, [["speed", "比速度：全部配完"], ["timed", "限時：時間內配越多越好"]]) +
      '' + (m.mode === "timed" ? '<label>時間</label><span><input type="number" class="mg-num" min="15" max="600" step="5" data-num="match.seconds" value="' + m.seconds + '"> 秒</span>' : '') +
      '<label>配對方式</label>' + seg("match.pair", m.pair, [["p", "詞語 ↔ 拼音"], ["t", "詞語 ↔ 翻譯"], ["pt", "詞語 ↔ 拼音＋翻譯"], ["i", "詞語 ↔ 圖片"]]) +
      '<label>一次幾組</label>' + seg("match.batch", m.batch, [[4, "4"], [5, "5"], [6, "6"], [8, "8"]]) + '</div>' :
      '<div class="mg-opt"><label>題目</label>' + seg("blast.q", b.q, [["w2p", "看詞語選拼音"], ["w2t", "看詞語選翻譯"], ["p2w", "看拼音選詞語"], ["t2w", "看翻譯選詞語"], ["w2i", "看詞語選圖片"], ["i2w", "看圖片選詞語"]]) +
      '<label>作答方式</label>' + seg("blast.input", c.phon === "zy" || c.phon === "both" ? "tap" : b.input, [["tap", "點選"]].concat(c.phon === "zy" || c.phon === "both" ? [] : [["type", "打拼音（數字標調）"]])) +
      '<label>生命</label><span><input type="number" class="mg-num" min="0" max="10" data-num="blast.lives" value="' + b.lives + '"> 條 <span class="note">（0＝不限，要搭配時間）</span></span>' +
      '<label>速度</label>' + seg("blast.speed", b.speed, [[1, "1 很慢"], [2, "2"], [3, "3"], [4, "4"], [5, "5 很快"]]) +
      '<label>時間</label>' + seg("blast.seconds", b.seconds, [[0, "不限（命用完就結束）"], [60, "60 秒"], [90, "90 秒"], [120, "2 分鐘"], [180, "3 分鐘"]]) +
      '<label>即時多人命用完</label><div>' + seg("blast.liveOut", b.liveOut || "revive", [["revive", "復活挑戰"], ["end", "直接結束"]]) + '<div class="note" style="margin-top:4px;">復活挑戰：命用完時，連續答對自己答錯的詞（3 題起，每復活一次多 1 題）就帶 1 條命回到遊戲，挑戰本身不加分。時間選「不限」時，即時遊戲會用 90 秒。學生自己練習時命用完就結束。</div></div>' +
      '</div>';

    gameOpts = MG.ph(gameOpts, c.phon).replace(/(data-v="py"[^>]*>)注音</g, "$1拼音<").replace(/(data-v="both"[^>]*>)注音＋注音</g, "$1注音＋拼音<");
    var gm = c[c.game], thList = c.game === "match" ? MG.MATCH_THEMES : MG.THEME_ORDER, hasTheme = c.game === "match" || c.game === "blast";
    var lookOpts = (!hasTheme ? '' : '<div class="mg-opt" style="margin-top:12px;"><label>主題（背景）</label><div><div class="th-list">' + thList.map(function(id){ return '<button type="button" class="th-card' + (gm.theme === id ? " on" : "") + '" data-theme="' + id + '">' + MG.themeSwatch(id) + '<b>' + MG.esc(MG.THEMES[id].name) + '</b></button>'; }).join("") + '</div>' +
      '<label style="display:flex;gap:6px;align-items:center;margin-top:8px;font-weight:400;"><input type="checkbox" data-chk="' + c.game + '.themeFree"' + (gm.themeFree !== false ? " checked" : "") + '> 學生自己練習時可以換主題</label><div class="note" style="margin-top:4px;">選主題時，背景音樂會換成搭配的曲子（下面還可以改）。</div></div></div>') +
      '<div class="mg-opt" style="margin-top:12px;"><label>背景音樂</label><div class="mg-row">' + seg(c.game + ".music", gm.music || "", [["", "關"]].concat(MG.MUSIC_ORDER.map(function(k){ return [k, MG.MUSIC[k].name]; }))) + (gm.music ? '<button type="button" class="mg-btn sm" data-preview="' + gm.music + '">試聽</button>' : '') + '</div>' +
      '<label></label><label style="display:flex;gap:6px;align-items:center;font-weight:400;"><input type="checkbox" data-chk="live.stuMusic"' + (c.live.stuMusic !== false ? " checked" : "") + '> 即時多人時，學生的裝置也播放音樂和音效（學生可以自己關掉）</label></div>';
    // 版面：換遊戲（一排）→ 出題範圍 → 這個遊戲的設定 → 外觀和音樂（收合）；「開始」固定在畫面下面
    var ui = G.ui = G.ui || {}, open = function(k, def){ return (ui[k] == null ? def : ui[k]) ? " open" : ""; };
    var oldList = MG.$(".sc-list"), keepTop = oldList ? oldList.scrollTop : 0;
    var info = SETUP_GAMES.filter(function(g){ return g.id === c.game; })[0] || SETUP_GAMES[0];
    var used = selL.map(function(l){ return MG.esc((l.short || l.title)) + (l.pct < 100 ? " " + l.pct + "%" : ""); });
    var rule = ""; gameOpts = gameOpts.replace(/<div class="note" style="margin-top:6px;">([^<]*)<\/div>/, function(m, t){ rule = t; return ""; });
    var hasSupp = ctx.lessons.some(function(l){ return (l.words || []).some(function(w){ return w.s; }); }), solo = !MG.isLiveOnly(c.game), phSeg = seg("phon", c.phon || "zy", [["zy", "注音"], ["py", "拼音"], ["both", "注音＋拼音"]]);
    app.innerHTML = '<div class="mg-wrap mg-setup"><div id="lv-resume"></div>' +
      '<div class="mg-pick" role="group" aria-label="換遊戲">' + SETUP_GAMES.map(function(g){ return '<button class="mg-pk' + (g.id === c.game ? " on" : "") + '" data-game="' + g.id + '">' + (g.img ? '<img src="' + g.img + '" alt="">' : '<span>' + g.e + '</span>') + g.t + '</button>'; }).join("") + '</div>' +
      '<div class="mg-head"><h2>' + MG.esc(info.t) + '</h2><span class="note">' + info.d + '</span></div>' +
      (MG.noWords(c) ? '' : '<details class="mg-panel mg-fold" data-ui="scope"' + open("scope", !sum) + '><summary><h3>出題範圍</h3><span class="mg-sumtx">' + (sum ? used.join("、") + '　<b>共 ' + sum + ' 個生詞</b>' : '<b>還沒選，請勾選課次</b>') + '</span><span class="mg-chg">' + (sum ? '改課次' : '選課次') + '</span></summary>' +
      (rows ? '<div class="sc-list"><div class="sc-row head"><span></span><span>課次</span><span class="n">生詞</span><span>抽幾成</span><span></span></div>' + rows + '</div>' : '<p class="note">教材裡還沒有生詞。這個遊戲要用生詞玩，可以按下面的「自己輸入生詞」，貼上想練習的詞語就能開始。</p>') +
      (hasSupp ? '<label class="mg-row" style="margin-top:10px;cursor:pointer;"><input type="checkbox" data-supp="1"' + (c.supp ? ' checked' : '') + '><b>加入補充生詞</b></label>' : '') +
      '<div class="mg-row" style="margin-top:10px;"><button class="mg-btn sm" id="sc-custom" title="不用教材的生詞，自己輸入想考的詞語"><img class="bt-ic" src="../icons/act-pencil.png" alt="">自己輸入生詞</button><button class="mg-btn sm ghost" id="sc-clear">全部不勾</button></div>' +
      '<div class="mg-row" style="margin-top:10px;"><span class="note">複習用：從</span><select class="mg-sel" id="sc-rec" style="max-width:260px;">' + recOpts + '</select><span class="note">往前五課，越舊抽越少（100%、80%…20%）</span><button class="mg-btn sm" id="sc-preset">套用</button></div>' +
      '<div class="mg-opt" style="margin-top:12px;"><label>一局最多</label><div>' + seg("cap", c.cap, [[10, "10 個"], [20, "20 個"], [30, "30 個"], [50, "50 個"], [0, "不限"]]) + '</div><label>怎麼抽</label><div>' + seg("sample", c.sample, [["fixed", "照課本順序"], ["random", "隨機（每次不一樣）"]]) + '</div></div></details>') +
      '<div class="mg-panel"><h3>設定</h3>' + gameOpts +
      (MG.noWords(c) ? (/^(love|zam|boom|roach)$/.test(c.game) ? '<div class="mg-opt"><label>牌上的讀音</label><div>' + phSeg + '</div></div>' : '') : '<div class="mg-opt mg-lang"><label>讀音</label><div>' + phSeg + '</div><label>翻譯語言</label><div class="mg-row"><select class="mg-sel" id="lang">' + langOpts + '</select><button class="mg-btn sm" id="tr-edit">檢查／修改翻譯、拼音、圖片</button><span class="note" id="tr-miss"></span></div></div>') + '</div>' +
      (rule ? '<details class="mg-panel mg-fold" data-ui="rule"' + open("rule", false) + '><summary><h3>怎麼玩、怎麼計分</h3></summary><p class="note" style="margin:0;">' + rule + '</p></details>' : '') +
      '<details class="mg-panel mg-fold" data-ui="look"' + open("look", false) + '><summary><h3>' + (hasTheme ? "背景和音樂" : "音樂") + '</h3><span class="mg-sumtx">' + (hasTheme ? MG.esc((MG.THEMES[gm.theme] || {}).name || "") + '、' : '') + (gm.music ? '音樂：' + MG.esc((MG.MUSIC[gm.music] || {}).name || "") : '沒有音樂') + '</span></summary>' + lookOpts + '</details>' +
      '<div class="mg-start"><button class="mg-btn big primary" id="go-live" title="學生用手機或電腦輸入房間代碼（或掃 QR code）加入">即時多人遊戲</button>' +
      (solo ? '<button class="mg-btn big" id="go-solo" title="' + (MG.isTable(c.game) ? '不用開房間，跟電腦玩' : c.game === "joker" ? '不用開房間，自己闖關；也可以投影給全班一起玩' : '投影給全班看，不用學生的裝置') + '">' + (MG.isTable(c.game) ? '一個人玩（對電腦）' : c.game === "joker" ? '一個人玩' : '老師投影玩') + '</button><button class="mg-btn big" id="go-link" title="學生自己練習，成績會記在這裡">作業連結</button>' : '<span class="note">這個遊戲要學生用自己的裝置加入</span>') +
      '<span class="grow"></span>' + (ctx.cls ? '<button class="mg-btn sm ghost" id="go-groups">分組名單</button>' : '') + (solo ? '<button class="mg-btn sm ghost" id="go-results">作業成績</button>' : '') + '</div></div>';
    if(isBoard(c.game)) boardSetup(c, info);
    var nl = MG.$(".sc-list"); if(nl) nl.scrollTop = keepTop;
    MG.$$("details[data-ui]").forEach(function(d){ d.addEventListener("toggle", function(){ ui[d.dataset.ui] = d.open; }); });
    bindSetup();
    updateMissing();
    var cur = MG.Live && MG.Live.current && MG.Live.current();
    if(cur){
      MG.$("#lv-resume").innerHTML = '<div class="mg-panel" style="background:var(--seal-soft);border-color:var(--seal);"><div class="mg-row"><b>房間 ' + cur.code + ' 還開著，' + cur.n + ' 位學生在等你</b><span class="note">改好遊戲或設定後按「套用到房間」，學生不用重新加入。</span><span class="grow" style="flex:1"></span><button class="mg-btn sm" id="lv-back">回到房間（不改）</button><button class="mg-btn sm primary" id="lv-apply">套用到房間</button></div></div>';
      var gl = MG.$("#go-live"); gl.textContent = "套用到房間 " + cur.code; gl.id = "go-apply";
      MG.$("#lv-back").onclick = function(e){ e.stopPropagation(); MG.Live.backToRoom(); };
      MG.$("#lv-apply").onclick = function(e){ e.stopPropagation(); if(checkPool()) MG.Live.applyToRoom(); };
    } else if(MG.Live && MG.Live.banner) MG.Live.banner(MG.$("#lv-resume"));
  }
  function setPath(path, v){ var p = path.split("."), o = G.cfg; while(p.length > 1) o = o[p.shift()]; o[p[0]] = v; }
  function bindSetup(){
    app.onclick = function(e){
      var t;
      if((t = e.target.closest("[data-game]"))){ G.cfg.game = t.dataset.game; saveCfg(); window.scrollTo(0, 0); viewSetup(); return; }
      if((t = e.target.closest("[data-seg] button"))){ var seg = t.closest("[data-seg]").dataset.seg, v = t.dataset.v; setPath(seg, /^\d*\.?\d+$/.test(v) ? Number(v) : v); if(seg === "phon" && (v === "zy" || v === "both")) G.cfg.blast.input = "tap"; saveCfg(); viewSetup(); return; }
      if((t = e.target.closest("[data-theme]"))){ var gc = G.cfg[G.cfg.game], th = MG.THEMES[t.dataset.theme]; gc.theme = t.dataset.theme; if(gc.music && th && th.music) gc.music = th.music; saveCfg(); viewSetup(); return; }
      if(e.target.id === "sc-preset"){ presetFrom(MG.$("#sc-rec").value); saveCfg(); viewSetup(); return; }
      if(e.target.id === "sc-custom"){ customEditor(); return; }
      if(e.target.id === "sc-clear"){ G.cfg.lessons = {}; saveCfg(); viewSetup(); return; }
      if(e.target.id === "tr-edit"){ trEditor(); return; }
      if((t = e.target.closest("[data-preview]"))){ MG.music.preview(t.dataset.preview); return; }
      if(e.target.id === "go-solo"){ if(checkPool()) teacherSolo(); return; }
      if(e.target.id === "go-link"){ if(checkPool()) makeLink(); return; }
      if(e.target.id === "go-results"){ viewResults(); return; }
      if(e.target.id === "go-apply"){ if(checkPool()) MG.Live.applyToRoom(); return; }
      if(e.target.id === "go-live"){ if(checkPool()){ window.scrollTo(0, 0); if(MG.Live) MG.Live.teacherStart(); else MG.toast("即時多人遊戲還沒準備好"); } return; }
      if(e.target.id === "go-groups"){ if(MG.Groups) MG.Groups.openEditor(); return; }
    };
    app.onchange = function(e){
      var t = e.target;
      if(t.dataset.supp){ G.cfg.supp = !!t.checked; saveCfg(); viewSetup(); return; }
      if(t.dataset.lk){ var k = t.dataset.lk; if(t.checked) G.cfg.lessons[k] = G.cfg.lessons[k] || 100; else delete G.cfg.lessons[k]; saveCfg(); viewSetup(); return; }
      if(t.dataset.lp){ var p = Number(t.value); if(p) G.cfg.lessons[t.dataset.lp] = p; else delete G.cfg.lessons[t.dataset.lp]; saveCfg(); viewSetup(); return; }
      if(t.dataset.num){ var v = Math.round(Number(t.value)); if(isNaN(v)) return; v = MG.clamp(v, Number(t.min), Number(t.max)); t.value = v; setPath(t.dataset.num, v); saveCfg(); return; }
      if(t.dataset.chk){ setPath(t.dataset.chk, t.checked); saveCfg(); return; }
      if(t.id === "lang"){ G.cfg.lang = t.value; saveCfg(); updateMissing(); return; }
    };
  }
  // 這個設定的題目需要翻譯／圖片嗎（綜合題型沒有翻譯的詞會自動跳過，所以不強迫）
  function needTr(c){ if(c.game === "joker" || MG.isTable(c.game)) return !MG.noWords(c); var g = c.game, q = (c[g] || {}).q; return g === "match" ? c.match.pair !== "p" : g === "blast" ? (q === "w2t" || q === "t2w") && c.blast.input !== "type" : g === "quiz" ? (q === "w2t" || q === "t2w" || q === "a2t") : g === "cards" ? (c.cards.ans !== "oral" && q === "w2t") : g === "whack" ? (q === "w2t" || q === "t2w" || q === "a2t") : false; }
  function needPic(c){ var g = c.game, q = (c[g] || {}).q; return g === "match" ? c.match.pair === "i" : g === "blast" ? (q === "w2i" || q === "i2w") && c.blast.input !== "type" : g === "quiz" ? (q === "w2i" || q === "i2w") : g === "whack" ? (q === "a2i" || q === "i2w" || q === "w2i") : false; }
  function checkPool(){
    if(MG.noWords(G.cfg)) return true;
    var pool = poolFor(1);
    if(!pool.length){ MG.toast("請先在「出題範圍」勾選課次"); return false; }
    var need = G.cfg.game === "order" ? Math.max(MG.GAME_INFO.order.need, Number(G.cfg.order.start) || 2) : MG.isTable(G.cfg.game) ? MG.TG[G.cfg.game].need || 0 : MG.GAME_INFO[G.cfg.game].need;
    if(pool.length < need){ MG.toast("生詞太少了，至少要 " + need + " 個，請多勾幾課或提高比例"); return false; }
    var lang = G.cfg.lang, usesTr = needTr(G.cfg), usesPic = needPic(G.cfg);
    if(usesPic){
      var withPic = pool.filter(function(w){ return MG.picOf(w); }).length;
      if(withPic < need){ MG.toast("有圖片的詞語只有 " + withPic + " 個，至少要 " + need + " 個；請在表格裡補上 Emoji 或圖片"); trEditor(); return false; }
      if(withPic < pool.length) MG.toast("有 " + (pool.length - withPic) + " 個詞語沒有圖片，這一局先不出現");
      return true;
    }
    var miss = pool.filter(function(w){ return !MG.trOf(w, lang); }).length;
    if(usesTr && miss){ MG.toast("有 " + miss + " 個詞語還沒有" + MG.langShort(lang) + "翻譯，先幫你自動翻譯"); trEditor(); return false; }
    return true;
  }
  function updateMissing(){
    var pool = poolFor(1), lang = G.cfg.lang, miss = pool.filter(function(w){ return !MG.trOf(w, lang); }).length, el = MG.$("#tr-miss");
    if(el) el.textContent = pool.length ? (miss ? "有 " + miss + " 個詞語還沒有翻譯，按「檢查／修改翻譯」會自動翻譯" : "這些詞語都有" + MG.langShort(lang) + "翻譯了") : "";
  }

  // ---------- 翻譯／拼音修改表（自動翻譯缺的，存在老師帳號；同一個詞以後都用這個翻譯） ----------
  async function trEditor(){
    var lang = G.cfg.lang, pool = MG.buildPool(lessonsSel().map(cloneLesson), "fixed", 1, 0);
    MG.applyTr(pool, G.trStore);
    var d = MG.dialog('<h3>翻譯（' + MG.esc(MG.langName(lang)) + '）、拼音和圖片</h3><p class="note">空白的翻譯會自動翻譯。可以直接修改，改好按「儲存」，以後所有遊戲都用這個版本（翻譯、拼音、Emoji 不會改到教材）。拼音可以打數字標調，例如 ni3 hao3。圖片可以貼 Emoji、圖片網址，或按「上傳」用自己的圖；上傳的圖片會存進教材，生詞卡也會用這張。</p>' +
      '<div class="tr-wrap"><table class="tr-table"><thead><tr><th>詞語</th><th>拼音</th><th>' + MG.esc(MG.langShort(lang)) + '</th><th>圖片</th></tr></thead><tbody>' +
      pool.map(function(w, i){ var pic = MG.picOf(w); return '<tr><td class="zh">' + MG.esc(w.w) + '</td><td><input data-i="' + i + '" data-f="p" value="' + MG.esc(w.p) + '"></td><td><input data-i="' + i + '" data-f="t" value="' + MG.esc(MG.trOf(w, lang)) + '"' + (MG.trOf(w, lang) ? "" : ' class="miss" placeholder="翻譯中…"') + '></td>' +
        '<td><div class="tr-pic"><span class="pv">' + (pic ? MG.picHtml(pic) : '') + '</span><input data-i="' + i + '" data-f="i" value="' + MG.esc(pic) + '" placeholder="Emoji 或網址"><button type="button" class="mg-btn sm" data-up="' + i + '">上傳</button></div></td></tr>'; }).join("") +
      '</tbody></table></div><div class="mg-row end"><span class="note" id="tr-st" style="margin-right:auto;"></span><button class="mg-btn" data-close>取消</button><button class="mg-btn primary" id="tr-save">儲存</button></div>', { wide: true });
    var auto = {};
    d.addEventListener("change", function(e){ var t = e.target; if(t.dataset.f === "p") t.value = MG.pyNum(t.value); });
    d.addEventListener("input", function(e){ var t = e.target; if(t.dataset.f === "i"){ var v = t.value.trim(); t.parentNode.querySelector(".pv").innerHTML = v ? MG.picHtml(v) : ""; } });
    d.addEventListener("click", function(e){
      var b = e.target.closest("[data-up]"); if(!b) return;
      var fi = document.createElement("input"); fi.type = "file"; fi.accept = "image/*";
      fi.onchange = async function(){
        var f = fi.files && fi.files[0]; if(!f) return;
        b.disabled = true; b.textContent = "上傳中";
        try{
          var url = await MG.uploadImage(f, "teacherMedia/" + G.ctx.t + "/game-img-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6));
          var inp = d.querySelector('input[data-i="' + b.dataset.up + '"][data-f="i"]'); inp.value = url; inp.dispatchEvent(new Event("input", { bubbles: true }));
          // 上傳的圖片存進教材（生詞卡也會用這張）：交給平台存
          var pw = pool[Number(b.dataset.up)], ow = pw && findWord(pw.w);
          if(pw){ var keys = G.ctx.lessons.filter(function(l){ return l.words.some(function(x){ return x.w === pw.w; }); }).map(function(l){ return l.key; });
            G.ctx.lessons.forEach(function(l){ l.words.forEach(function(x){ if(x.w === pw.w) x.pic = url; }); });
            try{ window.parent.postMessage({ mmGame: "img", w: pw.w, url: url, keys: keys }, "*"); }catch(er){} }
        }catch(er){ MG.toast("上傳失敗：" + (er && er.message || "")); }
        b.disabled = false; b.textContent = "上傳";
      };
      fi.click();
    });
    var st = MG.$("#tr-st", d), left = pool.filter(function(w){ return !MG.trOf(w, lang); }).length;
    if(left){
      st.textContent = "自動翻譯中…（" + left + " 個）";
      await MG.translateMissing(pool, lang, function(w, t){
        var i = pool.indexOf(w), inp = d.querySelector('input[data-i="' + i + '"][data-f="t"]');
        if(inp && !inp.value){ inp.value = t || ""; inp.placeholder = t ? "" : "翻不出來，請手動輸入"; if(t){ inp.classList.remove("miss"); auto[i] = t; } }
        left--; st.textContent = left > 0 ? "自動翻譯中…（還有 " + left + " 個）" : "自動翻譯完成，看一下有沒有要改的，再按儲存";
      });
    }
    MG.$("#tr-save", d).onclick = async function(){
      var up = {}, t = G.ctx.t;
      pool.forEach(function(w, i){
        var k = MG.wkey(w.w), pv = d.querySelector('input[data-i="' + i + '"][data-f="p"]').value.trim(), tv = d.querySelector('input[data-i="' + i + '"][data-f="t"]').value.trim();
        var orig = findWord(w.w);
        if(pv && orig && pv !== orig.p){ up["_py/" + k] = pv; } else if(orig && pv === orig.p && (G.trStore._py || {})[k]){ up["_py/" + k] = null; }
        var base = orig ? (orig.tr || {})[lang] || "" : "";
        if(tv && tv !== base) up[lang + "/" + k] = tv; else if(tv === base && (G.trStore[lang] || {})[k]) up[lang + "/" + k] = null;
        var iv = d.querySelector('input[data-i="' + i + '"][data-f="i"]').value.trim(), ib = orig ? orig.pic || orig.e || "" : "";
        if(iv !== ib) up["_img/" + k] = iv || "-"; else if((G.trStore._img || {})[k]) up["_img/" + k] = null;
      });
      Object.keys(up).forEach(function(p){ var a = p.split("/"); G.trStore[a[0]] = G.trStore[a[0]] || {}; if(up[p] == null) delete G.trStore[a[0]][a[1]]; else G.trStore[a[0]][a[1]] = up[p]; });
      if(Object.keys(up).length && t){ try{ await MG.fb.update("teacherPlatform/" + t + "/gameTr", up); }catch(e){ MG.toast("存檔失敗，請檢查網路"); return; } }
      d.close(); MG.toast("已儲存"); updateMissing();
    };
  }
  function findWord(w){ for(var i = 0; i < G.ctx.lessons.length; i++){ var x = G.ctx.lessons[i].words.filter(function(y){ return y.w === w; })[0]; if(x) return x; } return null; }

  // ---------- 開始一局（老師試玩、學生練習、即時遊戲都用這個） ----------
  MG.playGame = function(root, game, words, o){
    var opts = Object.assign({ words: words, lang: o.lang }, o);
    if(game === "match") return MG.Match.create(root, Object.assign(opts, o.match || {}, o.theme ? { theme: o.theme } : {}));
    if(game === "quiz") return MG.Quiz.create(root, Object.assign(opts, o.quiz || {}));
    if(game === "order") return MG.Order.create(root, Object.assign(opts, o.order || {}));
    if(MG.isTable(game)) return MG.Table.create(MG.TG[game], root, opts);
    if(game === "joker") return MG.Joker.create(root, opts);
    if(game === "whack") return MG.Whack.create(root, Object.assign(opts, o.whack || {}));
    return MG.Blast.create(root, Object.assign(opts, o.blast || {}, { theme: o.theme || (o.blast || {}).theme }));
  };
  // 「時間到！ Time's up!」：中文一行、英文放下面
  MG.bi = function(s){ var m = new RegExp("^(.*[\\u3400-\\u9fff\\uff01\\u3002\\uff1f])\\s+([#A-Za-z0-9][^\\u3400-\\u9fff]*)$").exec(String(s)); return m ? MG.esc(m[1]) + '<span class="en">' + MG.esc(m[2]) + '</span>' : MG.esc(s); };
  MG.resultHtml = function(game, r, title){
    if(MG.isTable(game)) return MG.Table.resultHtml(r);
    if(game === "joker" && r.rec) return MG.Joker.resultHtml(r);
    var acc = Math.round(MG.acc(r) * 100), avg = MG.avgRt(r);
    var stats = '<div><small>答對 Correct</small><b>' + r.c + '</b></div><div><small>答錯 Wrong</small><b>' + r.w + '</b></div><div><small>正確率 Accuracy</small><b>' + acc + '%</b></div>' +
      (game === "match" ? '<div><small>' + (r.done ? "完成時間 Finish time" : "時間 Time") + '</small><b>' + MG.fmtSec(r.time) + '</b></div>' : game === "order" ? '<div><small>最長排對 Longest</small><b>' + (r.best || 0) + ' 個詞</b></div>' : '<div><small>平均反應 Avg. speed</small><b>' + (avg ? (avg / 1000).toFixed(1) + " 秒" : "無") + '</b></div>');
    var miss = (r.missed || []).length ? '<div class="gm-miss"><div class="note">再複習一下 Review these words：</div>' + r.missed.map(function(w){ return '<span>' + MG.esc(w.w) + '<i>' + MG.esc(w.p || "") + '</i></span>'; }).join("") + '</div>' : '';
    return '<h2>' + MG.bi(title || (r.done ? "全部配完了！ All matched!" : "時間到！ Time's up!")) + '</h2><div class="note">分數 Score</div><div class="big">' + r.s + '</div><div class="grid">' + stats + '</div>' + miss;
  };
  function gameOpts(cfg){ var o = { lang: cfg.lang, phon: cfg.phon, match: cfg.match, blast: cfg.blast, whack: cfg.whack, quiz: cfg.quiz, order: cfg.order, joker: cfg.joker }; if(MG.isTable(cfg.game)) o[cfg.game] = cfg[cfg.game]; return o; }

  function full(on){ if(EMBED && window.parent !== window) window.parent.postMessage({ mmGame: "full", on: !!on }, "*"); }
  function teacherSolo(){ MG.Guide.first(G.cfg.game, G.cfg[G.cfg.game], teacherSolo1); }
  function teacherSolo1(rs){ rs = rs && rs.h ? rs : null;
    full(true); if(MG.audioLoud) MG.audioLoud(true);
    window.scrollTo(0, 0);
    var seed = MG.newSeed(), words = poolFor(seed), cfg = G.cfg;
    var run = function(){
      var g = MG.playGame(app, cfg.game, words, Object.assign(gameOpts(cfg), { seed: seed, title: MG.gameTitle(cfg.game), resume: rs,
        onQuit: function(){ g.stop(); viewSetup(); },
        onEnd: function(r){ var ms = resLook(cfg.game); setTimeout(function(){ app.innerHTML = '<div class="gm-res">' + MG.resultHtml(cfg.game, r, cfg.game === "match" ? null : "遊戲結束") + '<div class="mg-row" style="justify-content:center;margin-top:14px;"><button class="mg-btn big primary" id="again">再玩一次</button><button class="mg-btn big" id="back">回設定</button></div></div>'; resLook(cfg.game); MG.$("#again").onclick = function(){ seed = MG.newSeed(); if(cfg.sample === "random") words = poolFor(seed); run(); }; MG.$("#back").onclick = viewSetup; }, ms); } })); rs = null;
    };
    if(rs) run(); else countdown(3, run);
  }
  function countdown(n, cb, label){
    var d = document.createElement("div"); d.className = "gm-count"; document.body.appendChild(d);
    (function step(k){ if(k <= 0){ d.remove(); MG.beep("go"); cb(); return; } d.innerHTML = '<b>' + k + '</b><span>' + MG.esc(label || "準備好了嗎？ Ready?") + '</span>'; MG.beep("tick"); setTimeout(function(){ step(k - 1); }, 900); })(n);
  }
  MG.countdown = countdown;

  // ---------- 作業／自主練習連結 ----------
  function baseUrl(){ return location.href.split("?")[0].split("#")[0].replace(/index\.html$/, ""); }
  async function makeLink(){
    var c = G.cfg, t = G.ctx.t; if(!t){ MG.toast("要登入老師帳號才能產生連結"); return; }
    var lessons = (MG.noWords(c) ? [] : lessonsSel()).map(function(l){ return { title: l.title, pct: l.pct, words: MG.applyTr(cloneLesson(l).words, G.trStore).map(slim) }; });
    var title = await MG.ask("連結名稱（學生會看到）", MG.gameTitle(c.game).split(" ")[0] + (MG.noWords(c) ? "" : "：" + lessonsSel().map(function(l){ return l.short || l.title; }).join("、")), "產生連結");
    if(!title) return;
    var id = MG.fb.newId(), set = { title: title.slice(0, 120), game: c.game, sample: c.sample, cap: c.cap || 0, lang: c.lang, phon: c.phon || "py", match: c.match, blast: c.blast, whack: c.whack, quiz: c.quiz, order: c.order, joker: Object.assign({}, c.joker, { vs: "solo", bot: 1 }), lessons: lessons, cls: G.ctx.cls ? G.ctx.cls.name : "", clsId: G.ctx.cls ? G.ctx.cls.c : "", createdAt: Date.now() }; if(MG.isTable(c.game)) set[c.game] = c[c.game];
    try{ await MG.fb.set("teacherPlatform/" + t + "/gameSets/" + id, set); }catch(e){ MG.toast("產生失敗，請檢查網路"); return; }
    showLink(id, set);
  }
  function slim(w){ var o = { w: w.w, p: w.p }; if(w.zy) o.zy = w.zy; if(MG.picOf(w)) o.e = MG.picOf(w); var tr = {}; Object.keys(w.tr || {}).forEach(function(k){ if(w.tr[k]) tr[k] = w.tr[k]; }); if(Object.keys(tr).length) o.tr = tr; return o; }
  function linkUrl(id){ return baseUrl() + "?t=" + encodeURIComponent(G.ctx.t) + "&set=" + encodeURIComponent(id); }
  function showLink(id, set){
    var url = linkUrl(id);
    var d = MG.dialog('<h3>' + MG.esc(set.title) + '</h3><div class="link-box"><div class="qr">' + MG.qrSvg(url, 200) + '</div><div class="url">' + MG.esc(url) + '</div></div><p class="note">學生打開連結、填名字就能練習，可以一直重玩；每次的成績都會記在「查看作業連結的成績」。也可以把連結貼到作業或聯絡簿。</p><div class="mg-row end"><button class="mg-btn" data-close>關閉</button><button class="mg-btn primary" id="cp">複製連結</button></div>');
    MG.$("#cp", d).onclick = async function(){ if(await MG.copy(url)) MG.toast("已複製連結"); };
  }
  async function viewResults(){
    var t = G.ctx.t, sets = await MG.fb.get("teacherPlatform/" + t + "/gameSets").catch(function(){ return null; }) || {};
    var res = await MG.fb.get("teacherPlatform/" + t + "/gameResults").catch(function(){ return null; }) || {};
    var ids = Object.keys(sets).sort(function(a, b){ return (sets[b].createdAt || 0) - (sets[a].createdAt || 0); });
    var mine = G.ctx.cls ? ids.filter(function(id){ return !sets[id].clsId || sets[id].clsId === G.ctx.cls.c; }) : ids;
    var html = '<h3>作業連結的成績</h3>' + (mine.length ? mine.map(function(id){
      var s = sets[id], rs = res[id] || {}, by = {};
      Object.keys(rs).forEach(function(k){ var r = rs[k]; if(!r || !r.name) return; var b = by[r.name] = by[r.name] || { name: r.name, n: 0, best: null, last: 0 }; b.n++; b.last = Math.max(b.last, r.at || 0); if(!b.best || MG.rankCmp(r, b.best) < 0) b.best = r; });
      var list = Object.keys(by).map(function(k){ return by[k]; }).sort(function(a, b){ return MG.rankCmp(a.best, b.best); });
      return '<details class="mg-panel" style="padding:10px 14px;"><summary><b>' + MG.esc(s.title) + '</b> <span class="note">' + MG.esc(s.cls || "") + '　' + new Date(s.createdAt || 0).toLocaleDateString() + '　' + list.length + ' 人玩過</span></summary>' +
        '<div class="mg-row" style="margin:8px 0;"><button class="mg-btn sm" data-showlink="' + id + '">連結與 QR code</button><button class="mg-btn sm" data-csv="' + id + '">匯出 CSV</button><button class="mg-btn sm danger" data-delset="' + id + '">刪除這個連結</button></div>' +
        (list.length ? '<div style="overflow:auto;"><table class="res-table"><tr><th>名字</th><th>最高分</th><th>答對</th><th>答錯</th><th>正確率</th><th>' + (s.game === "match" ? "時間" : "平均反應") + '</th><th>玩了幾次</th><th>最後一次</th></tr>' + list.map(function(b){ var r = b.best; return '<tr><td>' + MG.esc(b.name) + '</td><td><b>' + r.s + '</b></td><td>' + r.c + '</td><td>' + r.w + '</td><td>' + Math.round(MG.acc(r) * 100) + '%</td><td>' + (s.game === "match" ? MG.fmtSec(r.time) : (MG.avgRt(r) ? (MG.avgRt(r) / 1000).toFixed(1) + " 秒" : "無")) + '</td><td>' + b.n + '</td><td>' + new Date(b.last).toLocaleString() + '</td></tr>'; }).join("") + '</table></div>' : '<p class="note">還沒有人玩。</p>') + '</details>';
    }).join("") : '<p class="note">還沒有產生過作業連結。</p>') + '<div class="mg-row end"><button class="mg-btn" data-close>關閉</button></div>';
    var d = MG.dialog(html, { wide: true });
    d.addEventListener("click", async function(e){
      var b = e.target.closest("[data-showlink],[data-csv],[data-delset]"); if(!b) return;
      if(b.dataset.showlink){ showLink(b.dataset.showlink, sets[b.dataset.showlink]); }
      else if(b.dataset.csv){ var id = b.dataset.csv, rs = res[id] || {}; MG.csv([["名字", "分數", "答對", "答錯", "正確率", "時間(秒)", "平均反應(秒)", "時間點"]].concat(Object.keys(rs).map(function(k){ var r = rs[k]; return [r.name, r.s, r.c, r.w, Math.round(MG.acc(r) * 100) + "%", ((r.time || 0) / 1000).toFixed(1), MG.avgRt(r) ? (MG.avgRt(r) / 1000).toFixed(2) : "", new Date(r.at || 0).toLocaleString()]; })), (sets[id].title || "成績") + ".csv"); }
      else if(b.dataset.delset){ if(!(await MG.confirm("刪除這個連結和它的成績？學生就打不開了。", "刪除"))) return; var id2 = b.dataset.delset; await MG.fb.remove("teacherPlatform/" + t + "/gameSets/" + id2).catch(function(){}); await MG.fb.remove("teacherPlatform/" + t + "/gameResults/" + id2).catch(function(){}); d.close(); viewResults(); }
    });
  }

  // ---------- 學生：作業／自主練習連結 ----------
  async function viewSoloLink(t, id){
    var set = await MG.fb.get("teacherPlatform/" + t + "/gameSets/" + id).catch(function(){ return null; });
    if(!set){ app.innerHTML = '<div class="solo-card"><h2>找不到這個練習</h2><p class="note">連結可能已經被老師刪除，請跟老師確認。</p></div>'; return; }
    var name = ""; try{ name = localStorage.getItem("mm_game_name") || ""; }catch(e){}
    var gcfg = set[set.game] || {}, lang = set.lang || "en", theme = gcfg.theme || (set.game === "match" ? "plain" : "space"), thList = set.game === "match" ? MG.MATCH_THEMES : MG.THEME_ORDER;
    var usesTr = needTr(set), hasTheme = set.game === "match" || set.game === "blast";
    function form(){
      app.innerHTML = '<div class="solo-card"><div class="brand-line"><img src="../icons/logo.svg" alt="">曼米中文</div><h2>' + MG.esc(set.title) + '</h2><div class="note">' + MG.esc(MG.gameSummary(set.game, set[set.game], set.phon)) + '</div>' +
        '<label>你的名字 Your name</label><input class="mg-in" id="nm" maxlength="20" value="' + MG.esc(name) + '" placeholder="老師才知道是誰玩的 So your teacher knows it\'s you">' +
        (usesTr ? '<label>翻譯語言 Language</label><select class="mg-sel" id="lg" style="width:100%;">' + MG.LANGS.map(function(l){ return '<option value="' + l.k + '"' + (l.k === lang ? " selected" : "") + '>' + MG.esc(l.n) + '</option>'; }).join("") + '</select>' : '') +
        (hasTheme && gcfg.themeFree !== false ? '<label>主題 Theme</label><div class="th-list">' + thList.map(function(k){ return '<button type="button" class="th-card' + (k === theme ? " on" : "") + '" data-theme="' + k + '">' + MG.themeSwatch(k) + '<b>' + MG.esc(MG.THEMES[k].name) + '</b></button>'; }).join("") + '</div>' : '') +
        '<button class="mg-btn big primary" id="start">開始 Start</button><p class="note" id="st" style="text-align:center;margin-top:8px;"></p></div>';
      app.onclick = function(e){ var b = e.target.closest("[data-theme]"); if(b){ theme = b.dataset.theme; MG.$$(".th-card").forEach(function(x){ x.classList.toggle("on", x === b); }); } };
      MG.$("#start").onclick = start;
    }
    async function start(){
      name = MG.$("#nm").value.trim(); if(!name){ MG.toast("請先填名字 Please enter your name"); MG.$("#nm").focus(); return; }
      try{ localStorage.setItem("mm_game_name", name); }catch(e){}
      if(MG.$("#lg")) lang = MG.$("#lg").value;
      var seed = MG.newSeed(), words = MG.buildPool(set.lessons || [], set.sample, seed, set.cap || 0).map(function(w){ return Object.assign({}, w, { tr: Object.assign({}, w.tr) }); });
      if(usesTr){
        var miss = words.filter(function(w){ return !MG.trOf(w, lang); }).length;
        if(miss){ MG.$("#st").textContent = "準備" + MG.langShort(lang) + "翻譯中…"; MG.$("#start").disabled = true; await MG.translateMissing(words, lang); MG.$("#start").disabled = false; MG.$("#st").textContent = ""; }
      }
      MG.Guide.first(set.game, set[set.game], function(){ countdown(3, function(){ play(words, seed); }); });
    }
    function play(words, seed, rs){
        // 學生換了主題：音樂也換成搭配的（老師有開音樂才會播）
        var musOv = theme !== gcfg.theme && gcfg.music && MG.THEMES[theme] ? { music: MG.THEMES[theme].music } : {};
        var to = {}; if(MG.isTable(set.game)) to[set.game] = set[set.game];
        var g = MG.playGame(app, set.game, words, Object.assign(to, { lang: lang, phon: set.phon, match: Object.assign({}, set.match, musOv), blast: Object.assign({}, set.blast, musOv), whack: Object.assign({}, set.whack, musOv), quiz: set.quiz, order: set.order, joker: set.joker, theme: theme, seed: seed, title: set.title, who: id, resume: rs || null,
          onQuit: function(){ g.stop(); form(); },
          onEnd: function(r){
            MG.fb.set("teacherPlatform/" + t + "/gameResults/" + id + "/" + MG.fb.newId(), { name: name.slice(0, 20), s: r.s, c: r.c, w: r.w, rt: r.rt, n: r.n, time: Math.round(r.time), done: !!r.done, lang: lang, at: Date.now() }).catch(function(){});
            var ms = resLook(set.game); setTimeout(function(){ app.innerHTML = '<div class="gm-res">' + MG.resultHtml(set.game, r, set.game === "match" ? null : "遊戲結束 Game over") + '<p class="note">成績已經記下來了，可以再玩一次挑戰更高分。<br>Your score is saved. Play again to beat it!</p><div class="mg-row" style="justify-content:center;margin-top:14px;"><button class="mg-btn big primary" id="again">再玩一次 Play again</button><button class="mg-btn big" id="back">換設定 Settings</button></div></div>'; resLook(set.game); MG.$("#again").onclick = function(){ form(); start(); }; MG.$("#back").onclick = form; }, ms);
          } }));
    }
    form(); if(MG.isTable(set.game)) MG.Table.askResume(set.game, id, function(v){ play(v.cfg.words || [], v.cfg.seed, v); });
  }

  // ---------- 啟動 ----------
  async function startTeacher(ctx){
    // 平台活動清單裡「聽音排序」的 id 是 listenorder（"order" 已經是原本的「點餐練習」），遊戲內部叫 order
    if(ctx.game === "listenorder") ctx.game = "order";
    G.ctx = ctx; G.cfg = defaults(ctx.game);
    var saved = null; try{ saved = JSON.parse(localStorage.getItem(prefKey()) || "null"); }catch(e){}
    if(!saved && ctx.t){ saved = await MG.fb.get("teacherPlatform/" + ctx.t + "/gamePrefs/" + (ctx.cls ? ctx.cls.c : "_")).catch(function(){ return null; }); }
    if(saved) merge(G.cfg, saved);
    if(ctx.game) G.cfg.game = ctx.game;
    syncCustom();   // 自己輸入的生詞（存在設定裡）變成一課
    // 課次：清掉這個班已經沒有的；什麼都沒選就用「最近一課往前」的預設
    var keys = ctx.lessons.map(function(l){ return l.key; });
    Object.keys(G.cfg.lessons || {}).forEach(function(k){ if(keys.indexOf(k) < 0) delete G.cfg.lessons[k]; });
    if(ctx.sel && ctx.sel.length && ctx.selExplicit){ G.cfg.lessons = {}; ctx.sel.forEach(function(k){ if(keys.indexOf(k) >= 0) G.cfg.lessons[k] = 100; }); }
    if(!Object.keys(G.cfg.lessons).length && keys.length) {
      // 預設只往前納入這個班上過的課；沒有指定班級時不知道上過哪些，只在同一本教材裡往前
      var bookOf = function(k){ k = String(k); return k.indexOf("~") < 0 ? "" : k.split("~")[0]; }, base = ctx.recent && keys.indexOf(ctx.recent) >= 0 ? ctx.recent : keys[keys.length - 1];
      presetFrom(base, function(k){ return ctx.taught ? ctx.taught.indexOf(k) >= 0 : bookOf(k) === bookOf(base); });
    }
    // 一個生詞都沒有：有原版的遊戲直接開原版
    if(!keys.length){ if(G.cfg.joker) G.cfg.joker.ver = "poker"; ["rummi", "mj"].forEach(function(g){ if(G.cfg[g]) G.cfg[g].ver = "num"; }); if(G.cfg.sgs) G.cfg.sgs.ver = "std"; Object.keys(MG.TG).forEach(function(g){ if(MG.TG[g].std && G.cfg[g]) G.cfg[g].ver = MG.TG[g].std; }); }
    if(ctx.t){ G.trStore = await MG.fb.get("teacherPlatform/" + ctx.t + "/gameTr").catch(function(){ return null; }) || {}; }
    viewSetup(); if(MG.isTable(G.cfg.game)) MG.Table.askResume(G.cfg.game, "", teacherSolo1);
  }
  MG.viewSetup = function(){ viewSetup(); };
  MG.poolFor = poolFor;
  MG.gameOpts = gameOpts;

  window.addEventListener("message", function(e){
    var d = e.data; if(d && d.mmGame === "nav"){ document.documentElement.classList.toggle("gm-nav", !!d.on); return; } if(!d || d.mmGame !== "init") return;
    if(e.source !== window.parent) return;
    var ctx = d.ctx || {};
    ctx.lessons = (ctx.lessons || []).map(function(l){ return { key: l.key, title: l.title, short: l.short, words: (l.words || []).map(function(v, i){ return v.w !== undefined ? Object.assign({ id: String(i), tr: {} }, v) : MG.fromBank(v, i); }).filter(function(w){ return w.w; }) }; }).filter(function(l){ return l.words.length; });
    MG.fb.ready.then(function(){ return startTeacher(ctx); }).then(function(){ if(d.room && MG.Live) MG.Live.reopen(d.room); });
  });

  MG.fb.ready.then(function(ok){
    var t = MG.qs.get("t"), set = MG.qs.get("set"), code = MG.qs.get("code");
    if(!ok){ app.innerHTML = '<div class="solo-card"><h2>連不上網路</h2><p class="note">請檢查網路後重新整理。</p></div>'; return; }
    if(t && set){ viewSoloLink(t, set); return; }
    if(code || MG.qs.has("join")){ if(MG.Live) MG.Live.studentJoin(code || ""); return; }
    if(EMBED && window.parent !== window){ window.parent.postMessage({ mmGame: "ready" }, "*"); app.innerHTML = '<div class="mg-loading">準備中…</div>'; return; }
    app.innerHTML = '<div class="solo-card"><div class="brand-line"><img src="../icons/logo.svg" alt="">曼米中文</div><h2>生詞遊戲</h2><p class="note">老師請從曼米平台的「課堂活動」打開；學生請輸入老師給的房間代碼。</p><label>房間代碼</label><input class="mg-in" id="cd" inputmode="numeric" maxlength="6" placeholder="6 位數字"><button class="mg-btn big primary" id="go">加入</button></div>';
    MG.$("#go").onclick = function(){ var v = MG.$("#cd").value.trim(); if(MG.Live) MG.Live.studentJoin(v); };
  });
})();
