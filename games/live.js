/* 曼米中文 · 生詞遊戲：即時多人（像 Kahoot）
   房間資料：liveGames/{代碼}（資料庫規則還沒更新時，自動改用 rooms/mmg_{代碼}）
     meta   { owner, t, exp, at }                      只有開房間的老師能改
     cfg    { game, lang, match, blast, words, seed, title, scoring, groupsOn }
     state  { phase:"lobby"|"play"|"end", round, startAt, endAt, pg:{uid:組別}, gn:{組別:組名} }
     grp    等待室的分組（給學生看自己在哪一組）
     players/{uid} { name, base, at, kicked }           學生只寫自己的
     scores/{uid}  { s, c, w, rt, n, time, done, lives, r }  學生只寫自己的；最多每 1.5 秒寫一次
     board  老師每 2.5 秒整理一次的排行榜（學生只聽這一個，省流量）
     final  最後的排行榜 */
(function(){
  var MG = window.MG, app = document.getElementById("app");
  var BASES = ["liveGames/", "rooms/mmg_"];
  var EXP_MS = 6 * 3600 * 1000, CAP_MS = 10 * 60 * 1000;

  function throttle(fn, ms){
    var last = 0, timer = null, pending;
    var f = function(v){ pending = v; var n = Date.now(); if(n - last >= ms && !timer){ last = n; fn(pending); pending = undefined; } else if(!timer){ timer = setTimeout(function(){ timer = null; last = Date.now(); if(pending !== undefined){ fn(pending); pending = undefined; } }, Math.max(0, ms - (n - last))); } };
    f.flush = function(v){ clearTimeout(timer); timer = null; last = Date.now(); fn(v !== undefined ? v : pending); pending = undefined; };
    return f;
  }
  function joinUrl(code){ return location.href.split("?")[0].split("#")[0].replace(/index\.html$/, "") + "?code=" + code; }
  async function findBase(code){
    for(var i = 0; i < BASES.length; i++){ try{ var m = await MG.fb.get(BASES[i] + code + "/meta"); if(m) return BASES[i] + code; }catch(e){} }
    return null;
  }
  function list(o){ return Object.keys(o || {}).map(function(k){ return Object.assign({ uid: k }, o[k]); }); }

  // ---------- 排行榜計算 ----------
  function computeBoards(players, scores, state, scoring){
    var round = state.round || 1, pg = state.pg || {}, gn = state.gn || {};
    var ind = list(players).filter(function(p){ return !p.kicked; }).map(function(p){
      var s = scores[p.uid] && scores[p.uid].r === round ? scores[p.uid] : {};
      return { uid: p.uid, name: p.name, g: pg[p.uid] || "", s: s.s || 0, c: s.c || 0, w: s.w || 0, rt: s.rt || 0, n: s.n || 0, time: s.time || 0, done: !!s.done, lives: s.lives, gh: !!s.gh, best: s.best || 0, at: p.at || 0 };
    }).sort(MG.rankCmp);
    var grp = [];
    if(state.groupsOn){
      Object.keys(gn).forEach(function(gid){
        var mem = ind.filter(function(x){ return x.g === gid; });
        // 有效成員：開始時已經在房間、而且有作答（中途斷線的也算）
        var valid = mem.filter(function(x){ return x.n > 0 && (!state.startAt || x.at <= state.startAt + 1500); });
        var tot = valid.reduce(function(a, x){ return a + x.s; }, 0), k = valid.length;
        grp.push({ id: gid, name: gn[gid], s: k ? (scoring === "sum" ? tot : Math.round(tot / k)) : 0, c: k ? valid.reduce(function(a, x){ return a + MG.acc(x); }, 0) / k : 0, art: k ? valid.reduce(function(a, x){ return a + (MG.avgRt(x) || 0); }, 0) / k : 0, valid: k, size: mem.length });
      });
      grp.sort(function(a, b){ return (b.s - a.s) || (b.c - a.c) || ((a.art || 1e9) - (b.art || 1e9)); });
    }
    return { ind: ind, grp: grp };
  }
  // 老師的「最後排行」：前三名站上頒獎台（好幾個人一起贏，就站成一排），其他人排成幾欄；整頁自動放大、縮小，投影一個畫面看完
  function podium(rows, o){
    var n = rows.length, none = !rows.some(function(r){ return r.s > 0; }), k = 0, a, T, F = "", i, rest;
    var rk = rows.map(function(r, i){ return o.tie ? rows.filter(function(x){ return (x.s || 0) > (r.s || 0); }).length + 1 : i + 1; });
    function upto(m){ var j = 0; while(j < n && rk[j] <= m && rows[j].s > 0) j++; return j; }
    if(!none && n > 1){ a = upto(1); if(a > 1) k = a <= 10 ? a : 0; else { k = upto(3); if(k > 3) k = upto(2); if(k > 4) k = 1; } if(o.list && n <= 5) k = n; }
    T = rows.slice(0, k).map(function(r, i){ r = Object.assign({}, r); r.rk = rk[i]; return r; }); if(a === 1 && k > 2) T.splice(k > 4 ? 2 : 1, 0, T.shift());
    for(i = 0; k && i < 18; i++) F += '<i class="cf c' + i % 5 + '" style="left:' + (3 + i * 5.4).toFixed(1) + '%;-webkit-animation-delay:' + (900 + (i * 7 % 18) * 70) + 'ms;animation-delay:' + (900 + (i * 7 % 18) * 70) + 'ms"></i>';
    rest = rows.slice(k).map(function(r, i){ r = Object.assign({}, r); r.rank = r.s > 0 || none ? rk[k + i] : "–"; return r; });
    return (k ? '<div class="pd' + (a > 1 ? ' all' + (k > 5 ? ' many' : '') : '') + '">' + T.map(function(r){ return '<div class="pd-c r' + r.rk + '">' + (r.rk === 1 ? '<img class="pd-cr" src="ui/crown.png" alt="">' : '') + '<span class="pd-f">' + (o.face(r) || '') + '</span><b class="pd-n">' + MG.esc(r.name) + '</b><span class="pd-d">' + o.sub(r).split("・").filter(function(v){ return v && !/^第 \d+ 名$/.test(v); }).map(function(v){ return '<span>' + MG.esc(v) + '</span>'; }).join("") + '</span><span class="pd-b"><i>' + r.rk + '</i><u>' + r.s + ' 分</u></span></div>'; }).join("") + F + '</div>' : '') +
      (o.list ? (rest.length ? boardHtml(rest, { ranked: true, sub: o.sub }) : '') + o.list : rest.length ? '<div class="pd-l">' + boardHtml(rest, { bars: o.bars, ranked: !none, max: rows[0].s, sub: o.sub2 }) + '</div>' : '');
  }
  function endFit(){
    var w = app.querySelector(".lvfin"), l = w && w.querySelector(".pd-l"), bd = w && w.querySelector(".lv-boards"), W = document.documentElement.clientWidth, H = window.innerHeight, up = H > W, g = w && !up && w.querySelector(".lv-boards.two"), k, c, z, b = null, wd, h;
    if(!w){ window.removeEventListener("resize", endFit); return; }
    w.style.cssText = ""; bd.style.cssText = up ? "grid-template-columns:minmax(0,1fr)" : ""; if(l) l.style.cssText = ""; if(W < 760 || H < 480){ names(); return; } k = l ? l.children.length : 0;
    // 名字太長：先縮小一點，還是放不下就排成兩行
    function names(){ MG.$$(".pd-n", w).map(function(e){ e.style.fontSize = ""; e.className = "pd-n"; return e; }).map(function(e){ return [e, e.scrollWidth, e.clientWidth, parseFloat(window.getComputedStyle(e).fontSize)]; }).forEach(function(q){ var r = q[2] / q[1]; if(q[2] < 9 || r >= 1) return; if(r < .74) q[0].className += " w2"; q[0].style.fontSize = (q[3] * (r < .74 ? .82 : r * .98)).toFixed(1) + "px"; }); }
    function put(c, z){ wd = Math.max(up ? 750 : 1000, c * (g ? 280 : 310) + 60) + (g ? 380 : 0); w.style.maxWidth = "none"; w.style.width = wd + "px"; w.style.zoom = z; if(l) l.style.gridTemplateRows = "repeat(" + Math.ceil(k / c) + ",auto)"; }
    for(c = 1; c < 5; c++){ if(c > 1 && Math.ceil(k / c) >= Math.ceil(k / (c - 1))) continue; put(c, 1); if(c === 1) names(); z = Math.min(1.9, W / (wd + 24), H / (w.offsetHeight + 20)); if(!b || z > b.z + .03) b = { c: c, z: z, h: w.offsetHeight }; }
    z = Math.max(.6, Math.floor(b.z * 100) / 100); put(b.c, z); for(c = 0; c < 8 && z > .6 && document.documentElement.scrollHeight > H + 1; c++) put(b.c, z = Math.round((z - .01) * 100) / 100);
    h = H / z - b.h - 20; if(h > 40) bd.style.marginTop = Math.round(Math.min(h * .36, 260)) + "px";   // 人少的時候放在畫面中間一點，不要全部擠在上面
  }
  function boardHtml(rows, opts){
    opts = opts || {};
    if(!rows.length) return '<p class="note">' + (opts.empty || "還沒有人") + '</p>';
    var max = Math.max.apply(null, rows.map(function(r){ return r.s || 0; }).concat([1])), none = !opts.ranked && !rows.some(function(r){ return r.s; }); if(opts.max) max = Math.max(1, opts.max);   // 大家都還是 0 分：先不排名次
    return rows.slice(0, opts.limit || 100).map(function(r, i){
      var rk = none ? "–" : opts.tie ? rows.filter(function(x){ return (x.s || 0) > (r.s || 0); }).length + 1 : r.rank || i + 1;   // 桌遊同分就是同名次
      return '<div class="lb-row r' + (rk === "–" ? 0 : rk) + (opts.me && r.uid === opts.me ? " me" : "") + '"><span class="rk">' + rk + '</span><span class="nm">' + MG.esc(r.name) + (opts.sub ? '<small>' + MG.esc(opts.sub(r)) + '</small>' : '') + '</span><span class="sc">' + (r.s || 0) + '</span>' + (opts.bars ? '<span class="lb-bar"><i style="width:' + Math.round((r.s || 0) / max * 100) + '%"></i></span>' : '') + '</div>';
    }).join("");
  }

  // =====================================================================
  // 老師
  // =====================================================================
  var TL = null;
  async function teacherStart(){
    var G = MG.G, c = G.cfg, t = G.ctx.t, uid = MG.fb.uid();
    if(!t){ MG.toast("要登入老師帳號才能開房間"); return; }
    var seed = MG.newSeed();
    app.innerHTML = '<div class="mg-loading">開房間中…</div>';
    await sweep(t);
    var code = "", base = "";
    for(var tries = 0; tries < 8 && !base; tries++){
      code = String(Math.floor(100000 + Math.random() * 900000));
      for(var i = 0; i < BASES.length; i++){
        var b = BASES[i] + code;
        try{
          var ex = await MG.fb.get(b + "/meta"); if(ex) break;
          await MG.fb.set(b + "/meta", { owner: uid, t: t, at: Date.now(), exp: Date.now() + EXP_MS });
          base = b; break;
        }catch(e){ /* 這個位置沒有權限，試下一個 */ }
      }
    }
    if(!base){ MG.toast("開房間失敗，請檢查網路"); MG.viewSetup(); return; }
    var saved = MG.Groups ? await MG.Groups.load() : null;
    var cfg = buildCfg(seed);
    try{
      await MG.fb.update(base, { cfg: cfg, state: { phase: "lobby", round: 1 } });
      MG.fb.set("teacherPlatform/" + t + "/liveGameList/" + code, { base: base, at: Date.now() }).catch(function(){});
    }catch(e){ MG.toast("開房間失敗：" + (e && e.message || "")); MG.viewSetup(); return; }
    TL = { code: code, base: base, cfg: cfg, state: { phase: "lobby", round: 1 }, players: {}, scores: {}, groups: saved || MG.Groups.blank(0), groupsOn: !!(saved && saved.groups.length), unsub: [], t: t }; MG.awake(90);
    try{ window.parent.postMessage({ mmGame: "room", code: code, url: joinUrl(code) }, "*"); }catch(e){}
    TL.unsub.push(MG.fb.on(base + "/players", function(v){ TL.players = v || {}; onPlayers(); }));
    TL.unsub.push(MG.fb.on(base + "/scores", function(v){ TL.scores = v || {}; onScores(); }));
    lobby();
  }
  // 房間設定：用老師目前在設定頁的選擇（遊戲、出題範圍、翻譯、主題、音樂…）
  function buildCfg(seed){
    var G = MG.G, c = G.cfg;
    var words = MG.poolFor(seed).map(function(w){ var o = { w: w.w, p: w.p }; if(w.zy) o.zy = w.zy; if(MG.picOf(w)) o.e = MG.picOf(w); var tr = MG.trOf(w, c.lang); if(tr){ o.tr = {}; o.tr[c.lang] = tr; } return o; });
    // 即時 Blast：命用完預設「復活挑戰」，沒有設時間就用 90 秒（不然遊戲不會結束）
    var blast = Object.assign({}, c.blast);
    if(blast.liveOut !== "end" && Number(blast.lives) > 0){ blast.revive = true; if(!blast.seconds) blast.seconds = 90; }
    var whack = Object.assign({}, c.whack); if(!whack.seconds) whack.seconds = 90;   // 打地鼠即時多人：沒設時間就 90 秒（比賽要有結束時間）
    var out = { game: c.game, lang: c.lang, phon: c.phon || "py", match: c.match, blast: blast, whack: whack, quiz: c.quiz, order: c.order, cards: c.cards, find: c.find, joker: c.joker, avalon: c.avalon, words: MG.noWords(c) ? [] : words, seed: seed, title: MG.gameTitle(c.game), scoring: (TL && TL.cfg && TL.cfg.scoring) || (c.game === "cards" || c.game === "find" || c.game === "joker" || c.game === "avalon" || MG.isTable(c.game) ? "sum" : (c.live || {}).scoring) || "avg", studentMusic: (c.live || {}).stuMusic !== false, cls: G.ctx.cls ? G.ctx.cls.name : "" };
    if(MG.isTable(c.game)) out[c.game] = c[c.game];
    return out;
  }
  // 換遊戲／改設定：學生留在等待室，老師回設定頁改好再「套用到房間」
  function changeMode(){ if(!TL) return; TL.editing = true; MG.viewSetup(); }
  function current(){ return TL && TL.editing ? { code: TL.code, n: names().length, phase: TL.state.phase } : null; }
  function backToRoom(){ if(!TL) return; TL.editing = false; if(TL.state.phase === "end" && TL.lastFinal) finalView(TL.lastFinal); else lobby(); }
  async function applyToRoom(){
    if(!TL) return;
    var seed = MG.newSeed(), cfg = buildCfg(seed), r = (TL.state.round || 1) + (TL.state.phase === "lobby" ? 0 : 1);
    var st = { phase: "lobby", round: r };
    try{ await MG.fb.update(TL.base, { cfg: cfg, state: st, scores: null, final: null, board: null }); }catch(e){ MG.toast("套用失敗，請檢查網路"); return; }
    TL.cfg = cfg; TL.state = st; TL.scores = {}; TL.editing = false; TL.lastFinal = null;
    MG.toast("已套用到房間 " + TL.code); lobby();
  }
  async function sweep(t){
    var lst = await MG.fb.get("teacherPlatform/" + t + "/liveGameList").catch(function(){ return null; }) || {};
    var now = Date.now();
    await Promise.all(Object.keys(lst).map(async function(code){
      var e = lst[code] || {};
      if(now - (e.at || 0) > EXP_MS){ try{ if(e.base) await MG.fb.remove(e.base); }catch(er){} await MG.fb.remove("teacherPlatform/" + t + "/liveGameList/" + code).catch(function(){}); }
    }));
  }
  function names(){ return list(TL.players).filter(function(p){ return !p.kicked; }).sort(function(a, b){ return (a.at || 0) - (b.at || 0); }).map(function(p){ return p.name; }); }
  function uidOf(name){ var p = list(TL.players).filter(function(x){ return x.name === name && !x.kicked; })[0]; return p ? p.uid : null; }
  // 新加入的學生：班上分好的組有這個名字就自動放進去
  function autoPlace(){
    var d = TL.groups, changed = false;
    names().forEach(function(nm){
      if(MG.Groups.groupOf(d, nm)) return;
      var g = MG.Groups.groupOf(d, MG.Groups.baseName(nm));
      if(g && g.members.indexOf(MG.Groups.baseName(nm)) >= 0 && !uidOf(MG.Groups.baseName(nm))){ g.members[g.members.indexOf(MG.Groups.baseName(nm))] = nm; changed = true; }
    });
    return changed;
  }
  var pushGrp = throttle(function(){ if(!TL) return; var d = TL.groups, live = names(); MG.fb.set(TL.base + "/grp", TL.groupsOn ? { on: true, groups: d.groups.map(function(g){ return { id: g.id, name: g.name, members: g.members.filter(function(m){ return live.indexOf(m) >= 0; }) }; }) } : { on: false }).catch(function(){}); }, 1200);
  function onPlayers(){
    if(!TL) return;
    if(TL.cards) TL.cards.update();
    if(TL.find) TL.find.update();
    if(TL.joker) TL.joker.update();
    autoPlace();
    if(TL.state.phase === "lobby"){ if(TL.ed) TL.ed.setNames(names()); updateLobbyCount(); pushGrp(); }
    else onScores();
  }
  function kick(name){
    var uid = uidOf(name); if(!uid) return;
    MG.confirm("把「" + name + "」移出房間？", "移出").then(function(ok){ if(ok) MG.fb.update(TL.base + "/players/" + uid, { kicked: true }).catch(function(){}); });
  }
  // 老師的畫面（遊戲的裁判）還在不在：一離線伺服器就寫 state/off，學生馬上知道是在等老師，不會以為自己沒按到一直按
  var HW = null;
  function hostWatch(on){
    if(HW){ HW(); HW = null; } if(!on || !TL || !window.onDisconnect) return;
    var p = TL.base + "/state/off", od = null, no = function(){}, clr = function(){ MG.fb.set(p, null).catch(no); };
    var u1 = MG.fb.on(".info/connected", function(c){ if(!c) return; try{ od = window.onDisconnect(MG.fb.r(p)); od.set(true).catch(no); }catch(e){} clr(); }), u2 = MG.fb.on(p, function(v){ if(v) clr(); }), sn = 0, u3 = MG.fb.on(TL.base + "/state/phase", function(v){ if(v) sn = 1; else if(sn) hostWatch(false); });   // 房間在別台電腦關掉了：不要再寫
    HW = function(){ try{ u1(); u2(); u3(); if(od) od.cancel().catch(no); }catch(e){} };
  }
  function segs(s){ return s.split("・").map(function(x, i, l){ return '<span style="display:inline-block">' + MG.esc(x) + (i < l.length - 1 ? '・' : '') + '</span>'; }).join(""); }   // 一段一段的說明：只在「・」後面換行
  function holds(g){ return g === "avalon" || g === "joker" || g === "cards" || g === "find" || MG.isTable(g); }   // 裁判在老師的畫面上的遊戲
  // 告訴平台現在是等候、正在玩、還是結束了：老師點到別的頁時，平台會留一顆「回到遊戲」。hold＝裁判在這個畫面上，離開就會暫停
  function tell(p){ var g = TL && TL.cfg.game; try{ window.parent.postMessage({ mmGame: "phase", p: p, hold: !!g && holds(g) }, "*"); }catch(e){} hostWatch(p === "play" && !!g && holds(g)); }
  function lobby(){
    tell("lobby");
    if(teamJoker(TL.cfg) && !TL.groupsOn){ TL.groupsOn = true; if(TL.groups.groups.length < 2) TL.groups = MG.Groups.blank(Math.max(2, Math.min(8, Math.round(names().length / 3)))); }
    var url = joinUrl(TL.code), c = TL.cfg;
    var sum = c.game === "quiz" || c.game === "order" || c.game === "cards" || c.game === "find" || c.game === "joker" || c.game === "avalon" || MG.isTable(c.game) || c.game === "whack" ? MG.gameSummary(c.game, c[c.game], c.phon) : c.game === "match" ? "配對・" + (c.match.mode === "timed" ? "限時 " + c.match.seconds + " 秒" : "比速度（全部配完）") + "・" + MG.ph(MG.MATCH_PAIRS[c.match.pair], c.phon) : "Blast・" + (c.blast.input === "type" ? "打拼音" : MG.ph(MG.BLAST_Q[c.blast.q], c.phon)) + "・" + MG.THEMES[c.blast.theme].name + (c.blast.seconds ? "・" + c.blast.seconds + " 秒" : "") + (c.blast.lives ? "・" + c.blast.lives + " 條命" : "") + (c.blast.revive ? "・命用完可以復活挑戰" : "");
    app.innerHTML = '<div class="mg-wrap lvlb"><div class="mg-head"><h2>即時遊戲・等待室</h2><span class="note">' + segs(sum + (MG.noWords(c) ? '' : '・' + c.words.length + ' 個生詞')) + '</span><span class="grow"></span><button class="mg-btn" id="lv-mode">換遊戲／改設定</button><button class="mg-btn" id="lv-close">關閉房間</button></div>' +
      '<div class="lv-lobby"><div class="mg-panel lv-code">' + MG.boardCover(c.game) + '<div class="note">房間代碼</div><div class="code">' + TL.code + '</div><div class="qr">' + MG.qrSvg(url, 220) + '</div><div class="url">' + MG.esc(url) + '</div><div class="mg-row" style="justify-content:center;margin-top:8px;"><button class="mg-btn sm" id="lv-copy">複製連結</button></div><p class="note">學生掃 QR code，或打開連結輸入代碼，填名字就能加入。</p></div>' +
      '<div class="lv-rt"><div class="mg-panel"><h3>已加入 <span id="lv-n">0</span> 人 <span class="grow" style="flex:1"></span><label class="note" style="display:flex;gap:6px;align-items:center;font-weight:700;"><input type="checkbox" id="lv-gon"' + (TL.groupsOn ? " checked" : "") + '> 分組比賽</label></h3>' +
      '<div id="lv-gopts" style="' + (TL.groupsOn ? "" : "display:none;") + '"><div class="mg-row" style="margin-bottom:8px;"><span class="note">組別分數：</span><div class="mg-seg" id="lv-scoring"><button type="button" data-v="avg"' + (c.scoring !== "sum" ? ' class="on"' : '') + '>平均（預設）</button><button type="button" data-v="sum"' + (c.scoring === "sum" ? ' class="on"' : '') + '>總分</button></div><span class="grow" style="flex:1"></span>' + (MG.G.ctx.cls ? '<button class="mg-btn sm" id="lv-gload">載入班級分組</button><button class="mg-btn sm" id="lv-gsave">存成班級分組</button>' : '') + '</div></div>' +
      '<div id="lv-ed"></div></div>' +
      (MG.Guide.of(c.game, c[c.game]) ? '<div class="mg-panel how lv-how' + (TL.groupsOn ? ' off' : '') + '">' + MG.boardCover(c.game) + '<div>' + MG.Guide.html(c.game, c[c.game]) + '</div></div>' : '') +
      '<div class="mg-row lv-go"><span class="note" id="lv-hint"></span><button class="mg-btn big primary" id="lv-start">開始遊戲</button></div></div></div></div>';
    MG.boardLobby(c.game, app.firstChild, MG.noWords(c) ? null : c.words);
    var box = MG.$("#lv-ed");
    function mkEd(){
      if(TL.groupsOn){ TL.ed = MG.Groups.editor(box, { names: names(), data: TL.groups, liveOnly: true, onKick: kick, onChange: function(d){ TL.groups = d; pushGrp(); } }); }
      else { TL.ed = { setNames: function(){ box.innerHTML = '<div class="lv-pl" style="justify-content:flex-start;">' + names().map(function(n){ return '<span>' + MG.esc(n) + ' <button class="mg-btn sm ghost" data-kick="' + MG.esc(n) + '" style="padding:0 4px;">×</button></span>'; }).join("") + '</div>' + (names().length ? '' : '<p class="note">等學生加入…</p>'); } }; TL.ed.setNames(); box.onclick = function(e){ var k = e.target.closest("[data-kick]"); if(k) kick(k.dataset.kick); }; }
    }
    mkEd(); updateLobbyCount(); pushGrp(); window.addEventListener("resize", lobbyFit); if(document.fonts && document.fonts.ready) document.fonts.ready.then(lobbyFit);
    MG.$("#lv-copy").onclick = async function(){ if(await MG.copy(url)) MG.toast("已複製連結"); };
    MG.$("#lv-gon").onchange = function(){ TL.groupsOn = this.checked; MG.$("#lv-gopts").style.display = TL.groupsOn ? "" : "none"; if(MG.$(".lv-how")) MG.$(".lv-how").classList.toggle("off", TL.groupsOn); setTimeout(lobbyFit, 30); if(TL.groupsOn && !TL.groups.groups.length) TL.groups = MG.Groups.blank(Math.max(2, Math.min(4, Math.ceil(names().length / 4)))); box.onclick = null; mkEd(); pushGrp(); };
    MG.$("#lv-scoring").onclick = function(e){ var b = e.target.closest("button"); if(!b) return; TL.cfg.scoring = b.dataset.v; MG.$$("button", this).forEach(function(x){ x.classList.toggle("on", x === b); }); MG.fb.update(TL.base + "/cfg", { scoring: TL.cfg.scoring }).catch(function(){}); };
    if(MG.$("#lv-gload")) MG.$("#lv-gload").onclick = async function(){ var d = await MG.Groups.load(); if(!d){ MG.toast("這個班還沒有存過分組"); return; } TL.groups = d; autoPlace(); TL.ed.set(TL.groups); pushGrp(); MG.toast("已載入班級分組"); };
    if(MG.$("#lv-gsave")) MG.$("#lv-gsave").onclick = async function(){ var d = JSON.parse(JSON.stringify(TL.groups)); d.groups.forEach(function(g){ g.members = g.members.map(MG.Groups.baseName); }); if(await MG.Groups.save(d)) MG.toast("已存成這個班的分組"); else MG.toast("存檔失敗"); };
    MG.$("#lv-close").onclick = closeRoom;
    MG.$("#lv-mode").onclick = changeMode;
    MG.$("#lv-start").onclick = startRound;
  }
  function updateLobbyCount(){ var n = MG.$("#lv-n"); if(n) n.textContent = names().length; var h = MG.$("#lv-hint"); if(h) h.textContent = names().length ? "" : "還沒有學生加入"; lobbyFit(); }
  // 人多的時候：名牌和說明小一點，還是放不下才把說明收起來；「開始遊戲」一直在畫面裡
  function lobbyFit(){
    var w = app.querySelector(".lvlb"), d = document.documentElement, k; if(!w){ window.removeEventListener("resize", lobbyFit); return; }
    w.className = w.className.replace(/ t[123]\b/g, ""); if(!(d.clientWidth >= 900 && window.innerHeight >= 620 || d.clientWidth >= 600 && window.innerHeight >= 900)) return;
    for(k = 1; k < 4 && d.scrollHeight > window.innerHeight + 1; k++) w.className = w.className.replace(/ t[123]\b/g, "") + " t" + k;
  }
  // 快問快答、聽音排序：一局總共多久（全班照同一個開始時間排程，所以老師這邊也能算出什麼時候結束）
  function seedFor(c, round){ return (Number(c.seed) || 1) + round * 7919; }
  function syncedTotal(c, round){
    var ws = MG.withPhon(c.words || [], c.phon);
    if(c.game === "quiz") return MG.Quiz.totalMs(c.quiz, MG.Quiz.build(ws, Object.assign({}, c.quiz, { lang: c.lang, seed: seedFor(c, round) })).length);
    return MG.Order.totalMs(Object.assign({}, c.order, { seed: seedFor(c, round) }), c.words || []);
  }
  function orderSub(r){ return "對 " + r.c + "・錯 " + r.w + (r.best ? "・最長 " + r.best + " 個詞" : "") + (r.gh ? "・旁觀練習中" : r.lives != null ? "・" + new Array(Math.max(0, r.lives) + 1).join("♥") : "") + (r.done ? "・結束" : ""); }
  // 小丑牌的「小組對小組」一定要分組：還沒分組就幫忙分，漏掉的人放進人最少的組
  function teamJoker(c){ return c.game === "joker" && (c.joker || {}).vs === "team"; }
  function fillGroups(){
    var ns = names(), d = TL.groups; TL.groupsOn = true;
    if(d.groups.length < 2 && ns.length > 1){ d = TL.groups = MG.Groups.blank(Math.max(2, Math.min(8, Math.round(ns.length / 3)))); }
    if(!d.groups.length) d = TL.groups = MG.Groups.blank(1);
    ns.forEach(function(nm){ if(!MG.Groups.groupOf(d, nm)) d.groups.slice().sort(function(a, b){ return a.members.filter(isHere).length - b.members.filter(isHere).length; })[0].members.push(nm); });
    function isHere(x){ return ns.indexOf(x) >= 0; }
    pushGrp();
  }
  function boardsNow(){ return TL.joker ? TL.joker.boards(computeBoards, TL.players, TL.cfg.scoring) : computeBoards(TL.players, TL.scores, TL.state, TL.cfg.scoring); }
  async function startRound(){
    if(!names().length && !(await MG.confirm("還沒有學生加入，還是要開始嗎？", "開始"))) return;
    var c = TL.cfg, now = MG.fb.now(), startAt = now + 4500, endAt;
    if(MG.isSynced(c.game)) endAt = startAt + syncedTotal(c, TL.state.round || 1);
    else if(c.game === "cards" || c.game === "find" || c.game === "joker" || c.game === "avalon" || MG.isTable(c.game)) endAt = startAt + 3 * 3600 * 1000;
    else if(c.game === "match") endAt = c.match.mode === "timed" ? startAt + c.match.seconds * 1000 : startAt + CAP_MS;
    else if(c.game === "whack") endAt = startAt + (Number(c.whack.seconds) || 90) * 1000;
    else endAt = c.blast.seconds ? startAt + c.blast.seconds * 1000 : startAt + CAP_MS;
    if(teamJoker(c)) fillGroups();
    var pg = {}, gn = {};
    if(TL.groupsOn){ TL.groups.groups.forEach(function(g){ gn[g.id] = g.name; g.members.forEach(function(m){ var u = uidOf(m); if(u) pg[u] = g.id; }); }); }
    var st = { phase: "play", round: TL.state.round || 1, startAt: startAt, endAt: endAt, timed: MG.isSynced(c.game) ? true : c.game === "cards" || c.game === "find" || c.game === "joker" || c.game === "avalon" || MG.isTable(c.game) ? false : c.game === "match" ? c.match.mode === "timed" : c.game === "whack" ? true : !!c.blast.seconds, groupsOn: TL.groupsOn && Object.keys(gn).length > 0, pg: pg, gn: gn };
    TL.state = st;
    try{ await MG.fb.update(TL.base, { state: st, final: null, board: null }); }catch(e){ MG.toast("開始失敗，請檢查網路"); return; }
    playView();
  }
  var pushBoard = throttle(function(b){ if(!TL) return; MG.fb.set(TL.base + "/board", b).catch(function(){}); }, 2500);
  function onScores(){
    if(!TL || TL.state.phase !== "play") return;
    var B = boardsNow();
    renderBoards(B);
    var rk = {}; B.ind.forEach(function(x, i){ rk[x.uid] = i + 1; });
    var compact = { ind: B.ind.slice(0, 5).map(function(x){ return [x.name, x.s]; }), grp: B.grp.map(function(g){ return [g.name, g.s]; }), rk: rk, n: B.ind.length, at: Date.now() };
    var js = JSON.stringify([compact.ind, compact.grp, compact.rk]);
    if(js !== TL.lastBoard){ TL.lastBoard = js; pushBoard(compact); }
    // 全部的人都做完（比速度配完、Blast 命用完）就自動結束
    if(B.ind.length && !TL.state.timed && B.ind.every(function(x){ return x.done; })) endRound();
  }
  function renderBoards(B){
    var bi = MG.$("#lv-bi"), bg = MG.$("#lv-bg"), c = TL.cfg; if(!bi) return;
    var total = c.words.length;
    bi.innerHTML = boardHtml(B.ind, { bars: true, empty: "還沒有人", sub: function(r){ var gname = TL.state.gn && TL.state.gn[r.g]; return (gname ? gname + "・" : "") + (r.j ? (c.game === "joker" ? r.j.split("・").filter(function(v, i){ return i !== 1; }).join("・") : r.j) : c.game === "order" ? orderSub(r) : c.game === "match" && c.match.mode !== "timed" ? Math.min(r.c, total) + "/" + total + (r.done ? " 完成 " + MG.fmtSec(r.time) : "") : MG.noWords(c) ? "出牌 " + r.n + " 次" : "對 " + r.c + "・錯 " + r.w + (r.done ? "・結束" : "")); } });
    if(bg) bg.innerHTML = boardHtml(B.grp, { bars: true, sub: function(g){ return g.j ? g.valid + " 人・" + g.j : g.valid + " 人計分"; } });
    var dn = MG.$("#lv-done"); if(dn) dn.textContent = TL.joker ? "" : B.ind.filter(function(x){ return x.done; }).length + " / " + B.ind.length + " 人完成";
  }
  function playView(){
    var st = TL.state; tell("play");
    app.innerHTML = '<div class="mg-wrap"><div class="mg-head"><h2>' + MG.esc(TL.cfg.title) + '</h2><span class="note">房間 ' + TL.code + '・第 ' + st.round + ' 局</span><span class="grow"></span><span class="lv-timer" id="lv-tm">0:00</span><span class="note" id="lv-done"></span>' + MG.musicBtn((TL.cfg[TL.cfg.game] || {}).music) + '<button class="mg-btn danger" id="lv-end">結束遊戲</button></div>' +
      '<div id="lv-stage" class="lv-stage"></div>' +
      '<div class="lv-boards"' + (TL.cfg.game === "avalon" || MG.isTable(TL.cfg.game) ? ' style="display:none"' : st.groupsOn ? '' : ' style="grid-template-columns:1fr"') + '><div class="lb"><h3>個人排行</h3><div id="lv-bi"></div></div>' + (st.groupsOn ? '<div class="lb"><h3>組別排行 <span class="note">（' + (TL.cfg.scoring === "sum" ? "總分" : "平均") + '）</span></h3><div id="lv-bg"></div></div>' : '') + '</div></div>';
    MG.bindMusicBtn(app, (TL.cfg[TL.cfg.game] || {}).music);
    startSpectate(); startCards(); startFind(); startJoker();
    MG.$("#lv-end").onclick = async function(){ if(await MG.confirm("現在結束這一局？", "結束")) endRound(); };
    if(TL.tmr) TL.tmr();
    TL.tmr = MG.beat(function(){
      if(!TL) return; var n = MG.fb.now(), el = MG.$("#lv-tm"); if(!el){ TL.tmr(); return; }
      if(n < st.startAt){ el.textContent = "準備 " + Math.ceil((st.startAt - n) / 1000); return; }
      var mus = (TL.cfg[TL.cfg.game] || {}).music;
      if(mus && !TL.musicOn){ TL.musicOn = true; MG.music.play(mus); }
      if(st.timed) MG.music.fast(st.endAt - n < 10000);
      el.textContent = st.timed ? MG.fmtTime(st.endAt - n + 999) : MG.fmtTime(n - st.startAt);
      if(n >= st.endAt + 1500) endRound();
    }, 250);
    onScores();
  }
  // 快問快答、聽音排序：老師的畫面也跟著同一個時鐘走（題目、倒數、公布答案），可以直接投影給全班看；老師不作答、不計分
  function startSpectate(){
    if(TL.spec){ TL.spec.stop(); TL.spec = null; }
    var c = TL.cfg, st = TL.state, box = MG.$("#lv-stage"); if(!box || !MG.isSynced(c.game)) return;
    TL.spec = MG.playGame(box, c.game, c.words || [], { lang: c.lang, phon: c.phon, quiz: c.quiz, order: c.order, seed: seedFor(c, st.round), title: MG.gameTitle(c.game), sync: true, spectate: true, now: MG.fb.now, startAt: st.startAt });
  }
  // 翻卡選題：老師的畫面是投影用的牌桌，也負責判定、換下一位
  function startCards(){
    if(TL.cards){ TL.cards.stop(); TL.cards = null; }
    var box = MG.$("#lv-stage"); if(!box || TL.cfg.game !== "cards" || !MG.Cards) return;
    TL.cards = MG.Cards.host(box, { cfg: function(){ return TL.cfg; }, state: function(){ return TL.state; }, players: function(){ return TL.players; }, base: TL.base, endRound: endRound });
  }
  // 找東西：老師的畫面是操控畫面（看不到目標），也負責判斷學生的指示、抽籤換人
  function startFind(){
    if(TL.find){ TL.find.stop(); TL.find = null; }
    var box = MG.$("#lv-stage"); if(!box || TL.cfg.game !== "find" || !MG.Find) return;
    TL.find = MG.Find.host(box, { cfg: function(){ return TL.cfg; }, state: function(){ return TL.state; }, players: function(){ return TL.players; }, base: TL.base, endRound: endRound });
  }
  // 小丑牌對戰：老師的裝置是裁判（配對、計分、換回合），畫面投影全班的對戰狀況
  function startJoker(){
    if(TL.joker){ TL.joker.stop(); TL.joker = null; }
    var box = MG.$("#lv-stage"); var mod = MG.refMod(TL.cfg.game); if(!box || !mod) return;   // 阿瓦隆、牌桌遊戲也是同一套接法
    TL.joker = mod.host(box, { cfg: function(){ return TL.cfg; }, state: function(){ return TL.state; }, players: function(){ return TL.players; }, scores: function(){ return TL.scores; }, base: TL.base, endRound: endRound, onScores: onScores });
  }
  async function endRound(){
    if(!TL || TL.state.phase !== "play") return;
    var jkB = TL.joker ? boardsNow() : null;
    TL.faces = null; try{ if(TL.joker && TL.joker.faces) TL.faces = TL.joker.faces(); }catch(e){}
    if(TL.joker){ TL.joker.stop(); TL.joker = null; }
    if(TL.spec){ TL.spec.stop(); TL.spec = null; }
    if(TL.cards){ TL.cards.stop(); TL.cards = null; }
    if(TL.find){ TL.find.stop(); TL.find = null; }
    if(TL.tmr) TL.tmr(); MG.music.stop(); TL.musicOn = false;
    TL.state = Object.assign({}, TL.state, { phase: "end" }); MG.toast("整理分數中… Getting the results…");
    // 等最後一筆分數寫進來
    await new Promise(function(r){ setTimeout(r, 1600); });
    var B = jkB || computeBoards(TL.players, TL.scores, TL.state, TL.cfg.scoring);
    var fin = { ind: B.ind.map(function(x){ var o = { uid: x.uid, name: x.name, g: x.g, s: x.s, c: x.c, w: x.w, rt: x.rt, n: x.n, time: x.time, done: x.done }; if(x.j) o.j = x.j; return o; }), grp: B.grp, at: Date.now() };
    try{ await MG.fb.update(TL.base, { final: fin, "state/phase": "end" }); }catch(e){}
    MG.fb.set("teacherPlatform/" + TL.t + "/liveResults/" + TL.code + "_" + TL.state.round, { title: TL.cfg.title, game: TL.cfg.game, cls: TL.cfg.cls, at: Date.now(), ind: fin.ind.map(function(x){ var o = Object.assign({}, x); delete o.uid; return o; }), grp: fin.grp, scoring: TL.cfg.scoring }).catch(function(){});
    MG.beep("end"); finalView(fin); if(app.querySelector(".pd-c")) setTimeout(function(){ if(app.querySelector(".lvfin .pd-c")) MG.beep("win"); }, 950);   // 第一名站上去的時候
  }
  function finalView(fin){
    TL.lastFinal = fin; tell("end");
    var st = TL.state, gn = st.gn || {}, c = TL.cfg;
    var tie = c.game === "avalon" || MG.isTable(c.game), brd = tie || c.game === "joker", team = teamJoker(c) && fin.grp.length > 1 && fin.grp[0].s > 0;   // 小組對小組：站上頒獎台的是「組」
    function none(){ return ""; }
    function lead(r){ var j = (r.j || "").split("・"); return j.slice(0, 2).join("　") + "・" + j.slice(2).join("・"); }   // 小丑牌：「過 3 關　贏對手 2 次」一行，總分一行
    function brief(r){ var j = (r.j || "").split("・"); return [gn[r.g]].concat(tie ? j : c.game === "joker" && r.j ? [j[0], j[2]] : MG.noWords(c) ? "出牌 " + r.n + " 次" : ["對 " + r.c, "錯 " + r.w]).filter(Boolean).join("・"); }
    app.innerHTML = '<div class="mg-wrap lvfin"><div class="mg-head"><h2>最後排行</h2><span class="note">房間 ' + TL.code + '・第 ' + st.round + ' 局</span><span class="grow"></span><button class="mg-btn" id="lv-csv">匯出 CSV</button><button class="mg-btn primary" id="lv-again">再玩一局</button><button class="mg-btn" id="lv-mode">換遊戲／改設定</button><button class="mg-btn" id="lv-close">關閉房間</button></div>' +
      (team ? '<div class="lv-boards one"><div class="lb">' + podium(fin.grp, { face: none, sub: function(g){ return g.valid + " 人・" + lead(g); }, list: '<h3 class="pd-h">個人</h3><div class="pd-l">' + boardHtml(fin.ind, { sub: brief }) + '</div>' }) + '</div></div>' :
      '<div class="lv-boards' + (st.groupsOn ? ' two' : ' one') + '"><div class="lb">' + (st.groupsOn ? '<h3>個人</h3>' : '') + (fin.ind.length ? podium(fin.ind, { bars: !brd, tie: tie, face: function(r){ return (TL.faces || {})[r.uid] || ""; }, sub2: brief, sub: function(r){ return [gn[r.g], c.game === "joker" && r.j ? lead(r) : r.j].concat(tie || c.game === "joker" && r.j ? "" : MG.noWords(c) ? "出牌 " + r.n + " 次" : "對 " + r.c + "　錯 " + r.w + "・正確率 " + Math.round(MG.acc(r) * 100) + "%", c.game === "match" && c.match.mode !== "timed" && r.done ? MG.fmtSec(r.time) : "").filter(Boolean).join("・"); } }) : '<p class="note">還沒有人</p>') + '</div>' +
      (st.groupsOn ? '<div class="lb"><h3>組別 <span class="note">（' + (c.game === "joker" ? "贏一場 100 分、平手 50 分，同分比總分" : (c.scoring === "sum" ? "總分" : "平均") + "，同分比正確率、再比反應時間") + '）</span></h3>' + boardHtml(fin.grp, { bars: true, sub: function(g){ return g.j ? g.valid + " 人・" + g.j : g.valid + " 人計分・正確率 " + Math.round(g.c * 100) + "%"; } }) + '</div>' : '') + '</div>') + '</div>';
    MG.boardLobby(c.game, app.querySelector(".mg-wrap"));   // 桌遊：最後排行也留在牌桌的樣子
    endFit(); window.addEventListener("resize", endFit); if(document.fonts && document.fonts.ready) document.fonts.ready.then(endFit);
    MG.$("#lv-csv").onclick = function(){
      var rows = [["名次", "名字", "組別", "分數", "答對", "答錯", "正確率", "平均反應(秒)", "時間(秒)", "完成"]];
      fin.ind.forEach(function(r, i){ rows.push([(tie ? fin.ind.filter(function(x){ return x.s > r.s; }).length : i) + 1, r.name, gn[r.g] || "", r.s, r.c, r.w, Math.round(MG.acc(r) * 100) + "%", MG.avgRt(r) ? (MG.avgRt(r) / 1000).toFixed(2) : "", ((r.time || 0) / 1000).toFixed(1), r.done ? "是" : ""]); });
      if(st.groupsOn){ rows.push([]); rows.push(["組別名次", "組名", "計分人數", "組別分數（" + (c.scoring === "sum" ? "總分" : "平均") + "）", "平均正確率", "平均反應(秒)"]); fin.grp.forEach(function(g, i){ rows.push([i + 1, g.name, g.valid, g.s, Math.round(g.c * 100) + "%", g.art ? (g.art / 1000).toFixed(2) : ""]); }); }
      MG.csv(rows, "生詞遊戲_" + TL.code + "_第" + st.round + "局.csv");
    };
    MG.$("#lv-again").onclick = async function(){
      var r = (st.round || 1) + 1; TL.state = { phase: "lobby", round: r };
      var seed = MG.newSeed();
      try{ await MG.fb.update(TL.base, { state: TL.state, scores: null, final: null, board: null, "cfg/seed": seed }); }catch(e){}
      TL.cfg.seed = seed; TL.scores = {}; lobby();
    };
    MG.$("#lv-close").onclick = closeRoom;
    MG.$("#lv-mode").onclick = changeMode;
  }
  async function closeRoom(){
    if(!(await MG.confirm("關閉房間？學生的畫面會顯示遊戲結束。", "關閉"))) return;
    hostWatch(false);
    TL.unsub.forEach(function(u){ try{ u(); }catch(e){} }); if(TL.tmr) TL.tmr(); MG.music.stop(); if(TL.spec){ TL.spec.stop(); TL.spec = null; } if(TL.cards){ TL.cards.stop(); TL.cards = null; } if(TL.find){ TL.find.stop(); TL.find = null; } if(TL.joker){ TL.joker.stop(); TL.joker = null; }
    await MG.fb.remove(TL.base).catch(function(){});
    MG.fb.remove("teacherPlatform/" + TL.t + "/liveGameList/" + TL.code).catch(function(){});
    try{ window.parent.postMessage({ mmGame: "room", code: null }, "*"); }catch(e){}
    tell("end"); TL = null; MG.awake(0); MG.viewSetup();
  }

  // 老師不小心重新整理：設定頁上方會出現「回到房間」
  async function banner(el){
    var G = MG.G, t = G.ctx && G.ctx.t; if(!el || !t || TL) return;
    var lst = await MG.fb.get("teacherPlatform/" + t + "/liveGameList").catch(function(){ return null; }) || {}, now = Date.now(), out = [];
    await Promise.all(Object.keys(lst).map(async function(code){
      var e = lst[code] || {}; if(!e.base || now - (e.at || 0) > EXP_MS) return;
      var st = await MG.fb.get(e.base + "/state").catch(function(){ return null; }); if(!st) return;
      var ps = await MG.fb.get(e.base + "/players").catch(function(){ return null; }) || {};
      out.push({ code: code, base: e.base, st: st, n: Object.keys(ps).length, at: e.at });
    }));
    out.sort(function(a, b){ return b.at - a.at; });
    el.innerHTML = out.map(function(r){ return '<div class="mg-panel" style="background:var(--seal-soft);border-color:var(--seal);"><div class="mg-row"><b>還開著的遊戲房間 ' + r.code + '</b><span class="note">' + r.n + ' 人・' + ({ lobby: "等待室", play: "遊戲中", end: "已結束" }[r.st.phase] || "") + '・第 ' + (r.st.round || 1) + ' 局</span><span class="grow" style="flex:1"></span><button class="mg-btn sm primary" data-resume="' + r.code + '">回到房間</button><button class="mg-btn sm" data-shut="' + r.code + '">關閉房間</button></div></div>'; }).join("");
    el.onclick = async function(e){
      var b = e.target.closest("[data-resume],[data-shut]"); if(!b) return; e.stopPropagation();
      var r = out.filter(function(x){ return x.code === (b.dataset.resume || b.dataset.shut); })[0]; if(!r) return;
      if(b.dataset.shut){ if(!(await MG.confirm("關閉房間 " + r.code + "？", "關閉"))) return; await MG.fb.remove(r.base).catch(function(){}); await MG.fb.remove("teacherPlatform/" + t + "/liveGameList/" + r.code).catch(function(){}); banner(el); return; }
      resume(r.code, r.base);
    };
  }
  // 平台的「回到遊戲」：直接回到那個房間
  async function reopen(code){ var e = await MG.fb.get("teacherPlatform/" + MG.G.ctx.t + "/liveGameList/" + code).catch(function(){ return null; }); if(e && e.base && !TL) await resume(code, e.base); }
  async function resume(code, base){
    var G = MG.G, cfg = await MG.fb.get(base + "/cfg").catch(function(){ return null; }), st = await MG.fb.get(base + "/state").catch(function(){ return null; });
    if(!cfg || !st){ MG.toast("房間已經不在了"); return; }
    cfg.words = cfg.words || [];   // 不用生詞的遊戲：空的清單資料庫不會存
    var grp = await MG.fb.get(base + "/grp").catch(function(){ return null; });
    var groups = grp && grp.groups ? MG.Groups.norm({ groups: grp.groups }) : (await MG.Groups.load()) || MG.Groups.blank(0);
    TL = { code: code, base: base, cfg: cfg, state: st, players: {}, scores: {}, groups: groups, groupsOn: grp ? !!grp.on : !!st.groupsOn, unsub: [], t: G.ctx.t }; MG.awake(90);
    try{ window.parent.postMessage({ mmGame: "room", code: code, url: joinUrl(code) }, "*"); }catch(e){}
    var first = true;
    TL.unsub.push(MG.fb.on(base + "/players", function(v){ TL.players = v || {}; onPlayers(); }));
    TL.unsub.push(MG.fb.on(base + "/scores", function(v){ TL.scores = v || {}; onScores(); }));
    if(st.phase === "lobby") lobby();
    else if(st.phase === "play") playView();
    else { var fin = await MG.fb.get(base + "/final").catch(function(){ return null; }); if(fin) finalView(fin); else lobby(); }
  }

  // =====================================================================
  // 學生
  // =====================================================================
  var SL = null;
  function joinForm(code, msg){
    var name = ""; try{ name = localStorage.getItem("mm_game_name") || ""; }catch(e){}
    if(MG.qs.get("name")) name = MG.qs.get("name");
    app.innerHTML = '<div class="solo-card"><div class="brand-line"><img src="../icons/logo.svg" alt="">曼米中文</div><h2>加入遊戲<span class="en">Join the game</span></h2>' +
      '<label>房間代碼 Room code</label><input class="mg-in" id="cd" inputmode="numeric" maxlength="6" value="' + MG.esc(code || "") + '" placeholder="6 位數字 6 digits">' +
      '<label>你的名字 Your name</label><input class="mg-in" id="nm" maxlength="20" value="' + MG.esc(name) + '" placeholder="例如：小明">' +
      '<button class="mg-btn big primary" id="go">加入 Join</button><p class="note" id="st" style="text-align:center;margin-top:8px;color:#B23B32;">' + MG.esc(msg || "") + '</p></div>';
    var go = async function(){
      var cd = MG.$("#cd").value.replace(/\D/g, ""), nm = MG.$("#nm").value.trim().slice(0, 20);
      if(cd.length !== 6){ MG.$("#st").textContent = "請輸入 6 位數的房間代碼 Please enter the 6-digit room code"; return; }
      if(!nm){ MG.$("#st").textContent = "請填名字 Please enter your name"; MG.$("#nm").focus(); return; }
      MG.$("#go").disabled = true; MG.$("#st").textContent = "";
      var base = await findBase(cd);
      if(!base){ MG.$("#go").disabled = false; MG.$("#st").textContent = "找不到這個房間，請確認代碼 Room not found. Please check the code."; return; }
      try{ localStorage.setItem("mm_game_name", nm); }catch(e){}
      join(cd, base, nm);
    };
    MG.$("#go").onclick = go;
    MG.$("#nm").addEventListener("keydown", function(e){ if(e.key === "Enter") go(); });
    if(code && name && MG.qs.get("auto") === "1") go();
  }
  async function studentJoin(code){
    code = String(code || "").replace(/\D/g, "");
    if(code.length === 6){
      // 重新整理／斷線回來：這台裝置已經加入過，就直接回到原本的身分和分數
      var base = await findBase(code), uid = MG.fb.uid();
      if(base && uid){
        var me = await MG.fb.get(base + "/players/" + uid).catch(function(){ return null; });
        if(me && !me.kicked){ enter(code, base, me.name); return; }
        if(me && me.kicked){ app.innerHTML = '<div class="solo-card"><h2>你已經被移出房間<span class="en">You were removed from the room</span></h2><p class="note">如果是誤會，請跟老師說。 If this is a mistake, please tell your teacher.</p></div>'; return; }
      }
      if(!base){ joinForm(code, "找不到這個房間，可能已經關閉了 Room not found. It may be closed."); return; }
    }
    joinForm(code);
  }
  async function join(code, base, name){
    var uid = MG.fb.uid(), players = await MG.fb.get(base + "/players").catch(function(){ return null; }) || {};
    var taken = {}; Object.keys(players).forEach(function(k){ if(k !== uid && players[k] && !players[k].kicked) taken[players[k].name] = 1; });
    var final = name, n = 2; while(taken[final]){ final = name + " " + n; n++; }
    try{ await MG.fb.set(base + "/players/" + uid, { name: final, base: name, at: MG.fb.now() }); }
    catch(e){ joinForm(code, "加入失敗，請再試一次 Could not join. Please try again."); return; }
    if(final !== name) MG.toast("班上已經有「" + name + "」了，你的名字是「" + final + "」 Your name is " + final);
    enter(code, base, final);
  }
  function enter(code, base, name){
    var uid = MG.fb.uid();
    SL = { code: code, base: base, name: name, uid: uid, cfg: null, state: null, board: null, grp: null, players: {}, game: null, playedRound: 0, unsub: [], seen: false }; MG.awake(10);
    SL.unsub.push(MG.fb.on(base + "/cfg", function(v){ if(v) v.words = v.words || []; SL.cfg = v; route(); }));
    SL.unsub.push(MG.fb.on(base + "/state", function(v){ if(v) SL.seen = true; SL.state = v; offBar(); route(); }));
    SL.unsub.push(MG.fb.on(base + "/players", function(v){ SL.players = v || {}; var me = SL.players[uid]; if(SL.seen && (!me || me.kicked)){ kicked(!!(me && me.kicked)); return; } if(me && me.name !== SL.name) SL.name = me.name; if(SL.state && SL.state.phase === "lobby") waitView(); else if(SL.game && SL.game.players) SL.game.players(); }));
    SL.unsub.push(MG.fb.on(base + "/board", function(v){ SL.board = v; strip(); }));
    SL.unsub.push(MG.fb.on(base + "/grp", function(v){ SL.grp = v; if(SL.state && SL.state.phase === "lobby") waitView(); }));
    SL.unsub.push(MG.fb.on(base + "/final", function(v){ SL.final = v; if(v && SL.state && SL.state.phase === "end") endView(); }));
  }
  // 沒有網路、老師的畫面不在：牌桌遊戲玩的時候自己有提示（table.js 的 net），其他時候在上面放一條
  function offBar(){
    var c = SL && SL.cfg, st = SL && SL.state, play = !!(st && st.phase === "play"), b = document.getElementById("lv-off"), m = ""; MG.hostOff = play && !!st.off;
    if(c && st && !(play && MG.isTable(c.game))) m = navigator.onLine === false ? "沒有網路，連上以後會自己繼續 <small>You are offline. It will continue when you reconnect.</small>" : MG.hostOff ? "等老師的畫面連線… <small>Waiting for the teacher's screen…</small>" : "";
    if(!m){ if(b) b.remove(); return; } if(!b){ b = document.createElement("div"); b.id = "lv-off"; document.body.appendChild(b); } if(b.__m !== m){ b.__m = m; b.innerHTML = m; }
  }
  ["online", "offline"].forEach(function(k){ window.addEventListener(k, offBar); });
  function stopAll(){ MG.hostOff = false; var b = document.getElementById("lv-off"); if(b) b.remove(); if(!SL) return; SL.unsub.forEach(function(u){ try{ u(); }catch(e){} }); if(SL.game) SL.game.stop(); clearInterval(SL.cdT); }
  function kicked(isKick){ stopAll(); shut(); SL = null; MG.awake(0); app.innerHTML = '<div class="solo-card"><h2>' + (isKick ? "你已經被移出房間 You were removed from the room" : "遊戲結束了 The game is over") + '</h2><p class="note">' + (isKick ? "如果是誤會，請跟老師說。 If this is a mistake, please tell your teacher." : "老師已經關閉房間，謝謝你參加！ The teacher closed the room. Thanks for playing!") + '</p></div>'; }
  function shut(){ MG.$$("dialog[open]").forEach(function(d){ try{ d.close(); }catch(e){} }); }   // 遊戲結束了：把還開著的小視窗（規則、地契…）收起來，不要蓋住結果
  function route(){
    if(!SL) return;
    var st = SL.state;
    if(!st){ if(SL.seen){ kicked(false); } return; }
    if(!SL.cfg) return;
    if(st.phase === "lobby"){ if(SL.game){ SL.game.stop(); SL.game = null; shut(); } waitView(); }
    else if(st.phase === "play"){ if(SL.playedRound !== st.round) playStudent(); }
    else if(st.phase === "end"){ if(SL.game){ SL.game.finish(); shut(); } endView(); }
  }
  function myGroupName(){
    var g = SL.grp; if(!g || !g.on) return "";
    for(var i = 0; i < (g.groups || []).length; i++){ if((g.groups[i].members || []).indexOf(SL.name) >= 0) return g.groups[i].name; }
    return "還沒分組";
  }
  function waitView(){
    if(!SL || !SL.cfg) return;
    var ps = list(SL.players).filter(function(p){ return !p.kicked; }), gname = myGroupName(), c = SL.cfg;
    // 快問快答（聽聲音的題）、聽音排序：在等待室就先把語音下載好，開始時才不用等
    var pk = c.game + "|" + c.seed + "|" + (SL.state && SL.state.round);
    if(c.game === "whack" && (c.whack.q || "").charAt(0) === "a" && SL.preKey !== pk){ SL.preKey = pk; try{ MG.Whack.prefetch(c.whack, c.words || []).catch(function(){}); }catch(e){} }
    if(MG.isSynced(c.game) && SL.preKey !== pk){
      SL.preKey = pk;
      var po = Object.assign({}, c[c.game], { seed: seedFor(c, (SL.state && SL.state.round) || 1), lang: c.lang, phon: c.phon });
      try{ (c.game === "quiz" ? MG.Quiz : MG.Order).prefetch(po, c.words || []).catch(function(){}); }catch(e){}
    }
    var tt = MG.gameTitle(c.game), sum = c.game === "quiz" || c.game === "order" || c.game === "cards" || c.game === "find" || c.game === "joker" || c.game === "avalon" || MG.isTable(c.game) || c.game === "whack" ? MG.gameSummary(c.game, c[c.game], c.phon) : c.game === "match" ? (c.match.mode === "timed" ? "限時 " + c.match.seconds + " 秒，配越多越好" : "比速度，全部配完") + "・" + MG.ph(MG.MATCH_PAIRS[c.match.pair], c.phon) : (c.blast.input === "type" ? "看詞語，打拼音（數字標調）" : MG.ph(MG.BLAST_Q[c.blast.q], c.phon)) + (c.blast.lives ? "・" + c.blast.lives + " 條命" : "");
    if(sum.indexOf(tt + "・") === 0) sum = sum.slice(tt.length + 1);
    // 左邊（橫拿手機）是名字和封面，右邊是說明；同學一個一個加入的時候只換名單，其他的不重畫，不會一直閃
    var fix = '<div class="lvw-l"><div class="brand-line" style="justify-content:center;"><img src="../icons/logo.svg" alt="">曼米中文・房間 ' + SL.code + '</div><div class="note">你好！ Hi!</div><div class="me">' + MG.esc(SL.name) + '</div>' + (gname ? '<div class="note" style="font-size:16px;">你在 Your team：<b>' + MG.esc(gname) + '</b></div>' : '') +
      (c.game === "joker" ? '<div class="jk-vsimg"><img src="joker/vs.jpg" alt=""></div>' : MG.boardCover(c.game)) + '</div><div class="lvw-r"><div class="mg-panel lvw-i"><b>' + MG.esc(tt) + '</b><div class="note">' + segs(sum) + '</div><p>等老師開始… <span>Waiting for the teacher to start…</span></p></div>' + (MG.Guide.of(c.game, c[c.game]) ? '<div class="mg-panel how lv-gd">' + MG.Guide.html(c.game, c[c.game]) + (MG.Tut && MG.Tut.has(c.game) ? '<div class="gd-b">' + MG.Tut.btn(c.game, "primary") + '</div>' : '') + '</div>' : '') + '<div class="lvw-j"></div></div>', w = app.firstElementChild;
    if(!w || w.__w !== fix){
      app.innerHTML = '<div class="lv-wait lvw">' + fix + '</div>'; w = app.firstElementChild; w.__w = fix;
      MG.boardLobby(c.game, w, MG.noWords(c) ? null : c.words); if(MG.Tut){ MG.Tut.cfg = function(g){ return c[g]; }; MG.Tut.phon = c.phon || "py"; }
      // 還沒點過畫面（例如上課中自動加入）：先點一下把聲音打開，遊戲開始時才有音樂和音效
      if(!MG.audioReady()){
        MG.audioCtx();   // 先試著開聲音：有些瀏覽器不用點就可以，就不必顯示按鈕
        if(SL.snd) sndBtn(w); else setTimeout(function(){ if(SL && w.parentNode && !MG.audioReady()){ SL.snd = 1; sndBtn(w); } }, 500);
      }
    }
    MG.$(".lvw-j", w).innerHTML = '<div class="note">已經有 ' + ps.length + ' 人加入 · ' + ps.length + ' joined</div><div class="lv-pl">' + ps.map(function(p){ return '<span' + (p.uid === SL.uid ? ' class="me"' : '') + '>' + MG.esc(p.name) + '</span>'; }).join("") + '</div>';
  }
  function sndBtn(w){
    var l = MG.$(".lvw-l", w), b; if(!l || MG.$(".lv-snd", l)) return; b = document.createElement("button"); b.type = "button"; b.className = "mg-btn big primary lv-snd"; b.innerHTML = "點一下這裡打開聲音<small>Tap here to turn on sound</small>";
    b.onclick = function(){ MG.beep("ok"); l.classList.remove("snd"); b.remove(); }; l.appendChild(b); l.classList.add("snd");
  }
  var writeScore = throttle(function(v){ if(SL) MG.fb.set(SL.base + "/scores/" + SL.uid, v).catch(function(){}); }, 1500);
  async function playStudent(){
    var st = SL.state, c = SL.cfg; SL.playedRound = st.round;
    if(SL.game){ SL.game.stop(); SL.game = null; }
    var prev = await MG.fb.get(SL.base + "/scores/" + SL.uid).catch(function(){ return null; });
    var init = prev && prev.r === st.round ? prev : null;
    if(init && init.done){ waitEnd(init); return; }
    var round = st.round;
    if(MG.Tut) MG.Tut.close();
    var go = function(){
      if(!SL || !SL.state || SL.state.round !== round || SL.state.phase !== "play") return;
      var now = MG.fb.now(), timed = st.timed;
      // 比速度：從開始（或晚到的人從加入）算時間
      var startAt = init && init.st ? init.st : Math.max(st.startAt, timed ? st.startAt : now);
      var seed = (Number(c.seed) || 1) + round * 7919;
      var noMus = c.studentMusic ? {} : { music: "" };
      if(c.game === "find"){
        SL.game = MG.Find.student(app, { cfg: c, round: round, base: SL.base, uid: SL.uid, init: init, group: function(){ return (SL.state.pg || {})[SL.uid] || ""; }, groupsOn: function(){ return !!SL.state.groupsOn; }, writeScore: function(v){ writeScore.flush(Object.assign({}, v, { r: round, st: startAt, t: MG.fb.now() })); } });
        strip(true); return;
      }
      if(MG.refMod(c.game)){
        SL.game = MG.refMod(c.game).student(app, { cfg: c, round: round, base: SL.base, uid: SL.uid, init: init, players: function(){ return SL.players; }, writeScore: function(v){ writeScore.flush(Object.assign({}, v, { r: round, st: startAt, t: MG.fb.now() })); } });
        return;
      }
      if(c.game === "cards"){
        SL.game = MG.Cards.student(app, { cfg: c, round: round, base: SL.base, uid: SL.uid, init: init, writeScore: function(v){ writeScore.flush(Object.assign({}, v, { r: round, st: startAt, t: MG.fb.now() })); } });
        strip(true); return;
      }
      SL.game = MG.playGame(app, c.game, c.words || [], { lang: c.lang, phon: c.phon, match: Object.assign({}, c.match, noMus), blast: Object.assign({}, c.blast, noMus), whack: Object.assign({}, c.whack, noMus), quiz: Object.assign({}, c.quiz, noMus), order: Object.assign({}, c.order, noMus), sync: MG.isSynced(c.game), theme: (c[c.game] || {}).theme, seed: seed, title: MG.gameTitle(c.game),
        now: MG.fb.now, startAt: startAt, endAt: st.endAt, init: init,
        onScore: function(sc){ writeScore(Object.assign({}, sc, { r: round, st: startAt, t: MG.fb.now() })); },
        onEnd: function(r){ var v = { s: r.s, c: r.c, w: r.w, rt: r.rt, n: r.n, time: Math.round(r.time), done: true, lives: r.lives === undefined ? null : r.lives, best: r.best || 0, gh: r.ghost ? 1 : 0, r: round, st: startAt, t: MG.fb.now() }; writeScore.flush(v); SL.game = null; waitEnd(r); } });
      strip(true);
    };
    var wait = st.startAt - MG.fb.now();
    if(wait > 300){
      var d = document.createElement("div"); d.className = "gm-count"; document.body.appendChild(d);
      clearInterval(SL.cdT);
      if(st.startAt - MG.fb.now() > 2500) MG.Guide.told[c.game] = 1;
      var tickF = function(){ var w = st.startAt - MG.fb.now(); if(w <= 0 || !SL || SL.state.round !== round){ clearInterval(SL && SL.cdT); d.remove(); if(w <= 0){ MG.beep("go"); go(); } return; } d.innerHTML = '<b>' + Math.ceil(w / 1000) + '</b><span>準備好了嗎？ Ready?</span>' + (MG.Guide.of(c.game, c[c.game]) ? '<div class="how">' + MG.Guide.html(c.game, c[c.game]) + '</div>' : ''); MG.brk(d, ".gd-l p"); };
      tickF(); SL.cdT = setInterval(tickF, 200);
    } else go();
  }
  function waitEnd(r){
    if(!SL) return;
    app.innerHTML = '<div class="gm-res">' + MG.resultHtml(SL.cfg.game, Object.assign({ missed: [] }, r), "做完了！ Done!") + '<p class="note">等其他同學和老師結束這一局… Waiting for the others to finish…</p><div id="lv-mini"></div></div>';
    strip();
  }
  // 排行榜：遊戲畫面上方一條橫列（前 5 名、自己的名次、組別）
  function strip(create){
    if(!SL) return;
    var b = SL.board, el = MG.$(".lv-strip");
    if(create && !el && MG.$(".gm-hud")){ el = document.createElement("div"); el.className = "lv-strip"; MG.$(".gm-hud").insertAdjacentElement("afterend", el); }
    var mini = MG.$("#lv-mini");
    if(!b){ if(el) el.innerHTML = '<span class="ls-t">排行 Ranking</span><span class="note">遊戲開始後會出現 Shows when the game starts</span>'; return; }
    var my = b.rk && b.rk[SL.uid];
    var chip = function(name, s, rk, me){ return '<span class="ls-c r' + rk + (me ? " me" : "") + '"><b>' + rk + '</b><span class="nm">' + MG.esc(name) + '</span><i>' + s + '</i></span>'; };
    if(el) el.innerHTML = '<span class="ls-t">排行 Ranking</span>' + (b.ind || []).map(function(x, i){ return chip(x[0], x[1], i + 1, x[0] === SL.name); }).join("") +
      (my ? '<span class="ls-me">你：第 <b>' + my + '</b> 名／' + (b.n || 0) + ' 人 · You: #' + my + '</span>' : '') +
      ((b.grp || []).length ? '<span class="ls-g"><span class="ls-t">組別 Teams</span>' + b.grp.map(function(g, i){ return chip(g[0], g[1], i + 1, false); }).join("") + '</span>' : '');
    if(mini){
      var rows = (b.ind || []).map(function(x, i){ return { name: x[0], s: x[1], rank: i + 1, uid: x[0] === SL.name ? SL.uid : "" }; });
      mini.innerHTML = '<div class="lb" style="text-align:left;margin-top:10px;"><h3>目前排行<span class="en">Ranking</span></h3>' + boardHtml(rows, { me: SL.uid, limit: 5 }) + (my ? '<div class="note" style="margin-top:4px;">你是第 <b>' + my + '</b> 名（共 ' + (b.n || 0) + ' 人） You are #' + my + '</div>' : '') +
        ((b.grp || []).length ? '<div class="note" style="margin:6px 0 2px;font-weight:700;">組別 Teams</div>' + boardHtml(b.grp.map(function(g, i){ return { name: g[0], s: g[1], rank: i + 1 }; }), {}) : '') + '</div>';
    }
  }
  function endView(){
    if(!SL) return;
    var f = SL.final; if(!f){ app.innerHTML = '<div class="lv-wait"><h2>時間到！<span class="en">Time\'s up!</span></h2><p class="note">老師正在整理排行榜… The teacher is getting the results…</p></div>'; return; }
    var ind = f.ind || [], me = ind.filter(function(x){ return x.uid === SL.uid; })[0], rank = me ? ind.indexOf(me) + 1 : 0, gn = (SL.state && SL.state.gn) || {};
    // 小組對小組：先說自己這組第幾名
    var la = MG.Table && MG.Table.last; la = la && SL.cfg && la.id === SL.cfg.game && SL.state && la.g === SL.state.round ? '<div class="tg-end lv-last">' + la.html + '</div>' : "";
    if(SL.cfg && (SL.cfg.game === "avalon" || MG.isTable(SL.cfg.game))){ app.innerHTML = '<div class="mg-wrap' + (la ? '' : ' lv-ov') + '"><div class="gm-res" style="margin-top:10px;"><h2>' + (me && (MG.isTable(SL.cfg.game) ? me.s >= 100 : me.s) ? "你贏了！<span class=en>You win!</span>" : "這局結束了！<span class=en>Game over</span>") + '</h2>' + (me && me.j ? '<div class="big" style="font-size:27px;line-height:1.35;">' + MG.esc(me.j.split("・")[0]) + '</div><div class="gm-jd">' + me.j.split("・").slice(1).map(function(v){ return "<span>" + MG.esc(v) + "</span>"; }).join("") + '</div>' : '') + '<p class="note">老師可能會再開一局，請留在這個畫面。<br>Please stay on this page. There may be another round.</p></div>' + la + '</div>'; MG.boardLobby(SL.cfg.game, app.firstElementChild); return; }
    var tg = me && SL.cfg && teamJoker(SL.cfg) ? (f.grp || []).map(function(x){ return x.id; }).indexOf(me.g) + 1 : 0;
    app.innerHTML = '<div class="mg-wrap"><div class="gm-res" style="margin-top:10px;">' + (SL.cfg && SL.cfg.game === "joker" ? '<img class="jk-end" src="joker/' + ((tg || rank) === 1 ? "champ" : "bye") + '.jpg" alt="">' : '') + '<h2>' + (tg === 1 ? "你們這組贏了！<span class=en>Your team wins!</span>" : tg ? "你們這組第 " + tg + " 名<span class=en>Your team is #" + tg + "</span>" : rank && me && !(me.s > 0) ? "遊戲結束<span class=en>Game over</span>" : rank === 1 ? "第一名！太厲害了！<span class=en>1st place!</span>" : rank && rank <= 3 ? "第 " + rank + " 名，好棒！<span class=en>#" + rank + ", great job!</span>" : "遊戲結束<span class=en>Game over</span>") + '</h2>' + (me ? '<div class="note">你的分數 Your score</div><div class="big">' + me.s + '</div><div class="note">第 ' + rank + ' 名（共 ' + ind.length + ' 人）' + (MG.noWords(SL.cfg) ? '' : '・對 ' + me.c + '・錯 ' + me.w) + '<br>#' + rank + ' of ' + ind.length + (MG.noWords(SL.cfg) ? '' : ' · ' + me.c + ' correct · ' + me.w + ' wrong') + '</div>' : '') + '</div>' +
      '<div class="lv-boards"' + ((f.grp || []).length ? '' : ' style="grid-template-columns:1fr"') + '><div class="lb"><h3>個人排行<span class="en">Players</span></h3>' + boardHtml(ind, { me: SL.uid, bars: SL.cfg && SL.cfg.game !== "joker", sub: function(r){ return gn[r.g] || ""; } }) + '</div>' + ((f.grp || []).length ? '<div class="lb"><h3>組別排行<span class="en">Teams</span></h3>' + boardHtml(f.grp, { bars: SL.cfg && SL.cfg.game !== "joker" }) + '</div>' : '') + '</div><p class="note" style="text-align:center;">老師可能會再開一局，請留在這個畫面。<br>Please stay on this page. There may be another round.</p></div>'; if(SL.cfg) MG.boardLobby(SL.cfg.game, app.firstElementChild);
  }

  MG.Live = { teacherStart: teacherStart, studentJoin: studentJoin, computeBoards: computeBoards, banner: banner, current: current, applyToRoom: applyToRoom, backToRoom: backToRoom, reopen: reopen };
})();
