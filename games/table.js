/* 曼米中文 · 牌桌遊戲共用的底層（拉密、三國殺、麻將）：分桌、輪流、限時、電腦玩家、離開的人由電腦代打、一個人玩
   老師的裝置是裁判：收學生的動作、照規則改牌局，再把公開的部分寫給整桌、把手牌寫給本人。
   資料（{房間}/tg，只有老師的裝置會寫；內容都是 JSON 字串，省得資料庫把陣列變成物件）：
     w/{uid} "桌.位子"；t/{桌} 公開的牌局；s/{uid} 自己的手牌；h 裁判的完整紀錄（老師重新整理後接著玩）
   學生的動作寫在 scores/{uid}/a = { p:步驟代號, v:JSON 字串, at }：只有老師的裝置在聽。
   每個遊戲是一個模組 MG.TG[id]：
     min max fill  一桌最少／最多幾人、不到幾人用電腦補（跟設定有關就用 size(C)，even 表示要雙數）        conf(c) summary(c) prep(cfg)
     init(P,C,n) → st（牌局，純資料）                          wait(st,C) → { k:步驟代號, seats:[要動作的位子], sec }
     act(P,C,st,i,v) → 合規則就改 st 並回傳 true                late(P,C,st,i) 時間到的預設動作
     bot(P,C,st,i) → 電腦的動作                                pub(st) priv(st,i) 公開的／自己才看得到的
     over(st) → null 或每個位子的 [{ s:分數, j:一句話 }]        host(P,C,t) 老師投影的 HTML       ui(ctx) 學生畫面 */
(function(){
  var MG = window.MG, esc = MG.esc; MG.TG = MG.TG || {};
  function plan(us, M, tables){   // 分桌：盡量每桌 max 人，人數平均
    var k = Math.max(1, Math.ceil(us.length / M.max), Math.min(tables || 0, Math.floor(us.length / 2))), ts = [], i; for(i = 0; i < k; i++) ts.push([]); us.forEach(function(u, j){ ts[j % k].push([u]); }); return ts;
  }
  function parse(s, d){ try{ var v = JSON.parse(s); return v == null ? d : v; }catch(e){ return d; } }

  function host(M, box, api){
    var fb = api.fb || MG.fb, now = fb.now, cfg = api.cfg(), C = M.conf(cfg[M.id]), P = M.prep(cfg), st0 = api.state(), g = st0.round || 1, base = api.base + "/tg", Z = Object.assign({ min: M.min, max: M.max, fill: M.fill }, M.size ? M.size(C) : null);
    var T = {}, W = {}, sent = {}, stopped = false, tmr = null, last = "", t0 = 0, snaps = {}, off = api.solo ? function(){} : MG.Stage.on(M.id);
    function here(){ var ps = api.players(); return Object.keys(ps).filter(function(u){ return ps[u] && !ps[u].kicked && ps[u].name; }).sort(function(a, b){ return (ps[a].at || 0) - (ps[b].at || 0) || (a < b ? -1 : 1); }); }
    function nameOf(us){ var ps = api.players(); return us.map(function(u){ return (ps[u] || {}).name || "?"; }).join("＋"); }
    function pub(id){ var t = T[id]; return Object.assign({ g: g, id: id, tb: Object.keys(T).length, n: t.n, nm: t.nm, bt: t.bt, aw: t.aw, k: t.k, w: t.w, at: t.at, end: t.end, res: t.res || null }, M.pub(t.st)); }
    function save(ids, more){
      var up = more || {}; function put(k, v){ v = JSON.stringify(v); if(sent[k] !== v){ sent[k] = v; up[k] = v; } }
      ids.forEach(function(id){ put("t/" + id, pub(id)); T[id].seats.forEach(function(us, i){ us.forEach(function(u){ put("s/" + u, Object.assign({ g: g, p: i, t: id }, M.priv(T[id].st, i), T[id].hint && T[id].hint[i] && T[id].hint[i].k === T[id].k ? { hint: T[id].hint[i] } : null)); }); }); });
      up.h = JSON.stringify({ g: g, T: T, W: W, t0: t0 }); fb.update(base, up).catch(function(){}); draw();
    }
    function start(){
      var us = MG.shuffle(here()), up = {}, ps; if(!us.length) return; T = {}; W = {}; sent = {}; t0 = Math.max(now(), st0.startAt || 0);
      ps = plan(us, Z, C.tables); ps.forEach(function(ss, k){ open("t" + (k + 1), ss); }); up.w = W; up.t = null; up.s = null; fb.update(base, up).catch(function(){}); save(Object.keys(T));
    }
    function open(id, ss){
      var bt = {}, nm, b = 0, want = Math.max(Z.min, Math.min(Z.max, api.solo ? 1 + (C.bots || Z.fill - 1) : Z.fill)); ss = ss.slice();
      while(ss.length < want) ss.push([]); if(Z.even && ss.length % 2) ss.push([]); ss = MG.shuffle(ss);
      nm = ss.map(function(us, i){ if(us.length) return nameOf(us); bt[i] = 1; return "電腦" + (++b); });
      ss.forEach(function(us, i){ us.forEach(function(u){ W[u] = id + ".s" + i; }); });
      T[id] = { n: ss.length, seats: ss, nm: nm, bt: bt, aw: {}, to: {}, seen: {}, bots: {}, k: "", w: [], at: 0, end: 0, st: M.init(P, C, ss.length, bt) };
    }
    function step(id, force){
      var t = T[id], ch = false, guard = 0, sc = api.scores(), n = now(); if(t.res || n < t0) return false;
      if(C.min && n > t0 + C.min * 60000 && !t.st.stop){ t.st.stop = true; ch = true; }
      while(guard++ < 40){
        var o = M.over(t.st); if(o){ t.res = o; t.k = "end"; t.w = []; t.end = 0; t.at = n; if(api.onScores) setTimeout(function(){ if(!stopped) api.onScores(); }, 0); return true; }
        var w = M.wait(t.st, C), moved = false; if(w.k !== t.k){ t.k = w.k; t.at = n; t.end = w.sec ? n + w.sec * 1000 : 0; t.bots = {}; ch = true; } if(w.seats.join() !== t.w.join()){ t.w = w.seats; ch = true; }
        var line = []; t.seats.forEach(function(us, i){ us.forEach(function(u){ line.push([i, u, ((sc[u] || {}).a || {}).at || 0]); }); }); if(M.race) line.sort(function(a, b){ return a[2] - b[2]; });   // 搶快的遊戲：照按下去的時間，不是照位子
        line.forEach(function(e){
          var i = e[0], u = e[1], v = sc[u], a = v && v.r === g && v.a; if(moved || !a || !a.at || t.seen[u] === a.at) return;   // 一次只處理一個，其他人的下一圈再看
          if(a.p !== t.k && a.p !== "back" && !M.race) return; t.seen[u] = a.at; t.to[i] = 0; if(t.aw[i]){ delete t.aw[i]; ch = true; } if(a.p === "back" || t.w.indexOf(i) < 0) return;
          var v2 = parse(a.v, {}) || {}; if(v2.hint){ (t.hint = t.hint || {})[i] = { k: t.k, n: a.at, v: M.bot(P, Object.assign({}, C, { lv: "hard" }), t.st, i) }; ch = true; return; }   // 「幫我想」：只算給他看，不幫他出
          if(M.act(P, C, t.st, i, v2)) moved = true;
        });
        if(!moved) t.w.some(function(i){
          if(!t.bt[i] && !t.aw[i]) return false; if(!t.bots[i]) t.bots[i] = n + (M.think && !t.aw[i] ? M.think(C, t.st, i, Object.keys(t.bt).length) : t.aw[i] ? 2500 : (w.fast ? 700 : 1400) + Math.random() * (w.fast ? 900 : 1800)) * (C.pace || 1) * (t.st.al && !t.st.al.some(function(a, j){ return a && !t.bt[j]; }) ? 0.35 : 1); /* 真人都倒下了，剩下的電腦打快一點 */ if(n < t.bots[i]) return false;
          var a = M.bot(P, C, t.st, i); t.bots[i] = 0; if(!a || !M.act(P, C, t.st, i, a)) M.late(P, C, t.st, i); moved = true; return true;
        });
        if(!moved && (force || (t.end && n > t.end + 900))){ force = false; t.w.slice().forEach(function(i){ if(!t.bt[i] && !t.aw[i] && !w.soft){ t.to[i] = (t.to[i] || 0) + 1; if(t.to[i] >= (M.away || 2) && !api.solo) t.aw[i] = 1; } M.late(P, C, t.st, i); }); moved = true; }
        if(!moved) break; ch = true;
      }
      return ch;
    }
    function tick(){ if(stopped) return; var ch = Object.keys(T).filter(function(id){ return step(id); }); if(ch.length) save(ch); else draw(); }
    function late(){   // 晚到的人：先坐電腦的位子，沒有的話跟別人共用一個位子
      var up = {}, ids = [];
      here().forEach(function(u){
        if(W[u]) return; var best = null; Object.keys(T).forEach(function(id){ if(T[id].res) return; T[id].seats.forEach(function(us, i){ var v = us.length * 100 + T[id].seats.reduce(function(a, x){ return a + x.length; }, 0); if(!best || v < best.v) best = { id: id, i: i, v: v }; }); }); if(!best) return;
        var t = T[best.id]; t.seats[best.i].push(u); delete t.bt[best.i]; delete t.aw[best.i]; t.nm[best.i] = nameOf(t.seats[best.i]); W[u] = best.id + ".s" + best.i; up["w/" + u] = W[u]; if(ids.indexOf(best.id) < 0) ids.push(best.id);
      });
      if(ids.length) save(ids, up);
    }
    function draw(){
      if(api.solo) return; var ids = Object.keys(T), all = ids.length && ids.every(function(id){ return T[id].res; });
      var html = '<div class="tg-host' + (ids.length > 1 ? " many" : "") + '">' + (all ? '<div class="av-all"><b>全部結束了！</b><button type="button" class="mg-btn big primary" data-av="fin">結束這一局</button></div>' : '') + (ids.length ? '<div class="av-tbs">' + ids.map(function(id, k){
        var t = pub(id); return '<section class="av-tb"><div class="av-th"><h3>' + (ids.length > 1 ? '第 ' + (k + 1) + ' 桌 Table ' + (k + 1) : '') + '</h3><span class="cd" data-cd="' + id + '"></span>' + (t.res || M.race ? '' : '<button type="button" class="mg-btn sm" data-av="more" data-t="' + id + '">＋30 秒</button><button type="button" class="mg-btn sm" data-av="skip" data-t="' + id + '" title="這個人這一步用預設的動作，換下一個人">跳過這個人</button>') + '</div>' + (t.res ? result(t) : '') + M.host(P, C, t) + '</section>'; }).join("") + '</div>' : '<p class="note" style="text-align:center;">等學生加入…</p>') + '</div>';
      if(html !== last){ last = html; box.innerHTML = html; if(M.fit) M.fit(box); if(M.stage) Array.prototype.forEach.call(box.querySelectorAll(".av-tb"), function(e, k){ var q = snaps[ids[k]]; if(q) e.__gm = q; M.stage(e, pub(ids[k]), -1); snaps[ids[k]] = e.__gm; }); }
      ids.forEach(function(id){ var e = box.querySelector('[data-cd="' + id + '"]'); if(e) e.textContent = left(T[id], now()); });
    }
    box.onclick = function(e){
      var b = e.target.closest("[data-av]"); if(!b) return; var id = b.dataset.t, t = T[id];
      if(b.dataset.av === "fin"){ api.endRound(); return; } if(!t) return;
      if(b.dataset.av === "more"){ if(t.end){ t.end = Math.max(t.end, now()) + 30000; save([id]); } else MG.toast("這一步沒有限時"); return; }
      if(step(id, true)) save([id]);
    };
    fb.get(base + "/h").then(function(h){
      if(stopped) return; var o = parse(h || "null", null); if(o && o.g === g){ T = o.T; W = o.W; t0 = o.t0; late(); } else start(); tmr = setInterval(tick, api.solo ? 120 : 220); draw();
    });
    return {
      update: function(){ if(stopped) return; if(!Object.keys(T).length){ if(tmr) start(); return; } late(); },
      boards: function(compute, players, scoring){
        var fake = {}; here().forEach(function(u){ var a = (W[u] || "").split("."), t = T[a[0]], r = t && t.res && t.res[Number(a[1].slice(1))]; fake[u] = { r: g, s: r ? r.s : 0, c: 0, w: 0, n: 0, j: r ? r.j : "" }; });
        var B = compute(players, fake, st0, scoring); B.ind.forEach(function(x){ if((fake[x.uid] || {}).j) x.j = fake[x.uid].j; }); return B;
      },
      result: function(){ var a = (W.me || "t1.s0").split("."), t = T[a[0]]; return t && t.res ? t.res[Number(a[1].slice(1))] : { s: 0, j: "" }; },
      stop: function(){ stopped = true; off(); clearInterval(tmr); box.onclick = null; }
    };
  }
  function left(t, n){ return t.end ? String(Math.max(0, Math.ceil((t.end - n) / 1000))) : ""; }
  function result(t, my){
    var l = t.nm.map(function(x, i){ return { i: i, n: x, s: t.res[i].s, j: t.res[i].j }; }).sort(function(a, b){ return b.s - a.s; }), top = l[0].s;
    return '<div class="tg-res">' + l.map(function(x){ return '<div class="' + (x.i === my ? "me" : "") + '"><i>' + (x.s === top ? '<img class="ic" src="joker/trophy.png" alt="🏆">' : "") + '</i><b>' + (t.bt[x.i] ? MG.Stage.ic("bot") : "") + esc(x.n) + '</b><span>' + esc(x.j) + '</span><u>' + x.s + '</u></div>'; }).join("") + '</div>';
  }
  // 一桌的人：誰在動作、剩幾張（sub(i) 給每個遊戲自己填）
  function seatsHtml(t, my, sub, cls){
    return '<div class="tg-st">' + t.nm.map(function(x, i){ return '<div class="tg-p' + (t.w.indexOf(i) >= 0 ? " on" : "") + (i === my ? " me" : "") + (cls ? " " + (cls(i) || "") : "") + '" data-seat="' + i + '"><b>' + (t.bt[i] ? MG.Stage.ic("bot") : t.aw[i] ? MG.Stage.ic("sleep") : "") + esc(x) + '</b><small>' + sub(i) + '</small></div>'; }).join("") + '</div>';
  }

  function student(M, root, api){
    var fb = api.fb || MG.fb, C = M.conf(api.cfg[M.id]), P = M.prep(api.cfg), g = api.round, base = api.base + "/tg", tid = "", offT = null, unsub = [], stopped = false, tmr = null, rt = null, ui = null, k0 = "", lastTick = 0, off = MG.Stage.on(M.id);
    function goalOff(){ var q = root.querySelector(".tg-goal"); if(q){ MG.Guide.mark(M.id); q.parentNode.removeChild(q); } }   // 自己出過一次牌，就不用再看目標
    function goalC(){ return Object.assign({}, api.cfg[M.id], P && P.ver ? { ver: P.ver } : {}); }   // 生詞不夠會自動改玩原版，說明也要跟著改
    root.innerHTML = '<div class="tg-stu ' + M.id + '"><div class="tg-top">' + (api.onQuit ? '<button type="button" class="mg-btn sm" data-tg="quit">離開 Quit</button>' : '') + '<button type="button" class="mg-btn sm" data-tg="how">規則 Rules</button><span id="tg-n"></span><span class="cd" id="tg-cd" style="visibility:hidden"></span></div><div class="tg-aw" hidden><button type="button" class="mg-btn big primary" data-tg="back">我回來了 I\'m back</button><span>電腦正在幫你玩 The computer is playing for you</span></div>' + MG.Guide.strip(M.id, goalC()) + '<div class="tg-c"><div class="mg-loading">準備中… Getting ready…</div></div></div>'; window.scrollTo(0, 0);
    var x = { P: P, C: C, el: root.querySelector(".tg-c"), t: null, me: null, sent: false, solo: !!api.onQuit, now: fb.now, my: function(){ return x.t && x.t.w.indexOf(x.me.p) >= 0 && !x.sent; },
      act: function(v){ if(!x.my()) return false; x.sent = true; goalOff(); send(x.t.k, v); return true; },
      send: function(v){ if(x.t) send(x.t.k, v); }, hint: function(){ if(x.my()) send(x.t.k, { hint: 1 }); }, newHint: function(){ var h = x.me.hint; if(!h || h.n === x.__h || h.k !== x.t.k || !x.my()) return null; x.__h = h.n; return h.v || {}; } };   // 搶快的遊戲用：不用等下一步，可以一直送
    var feel = MG.Feel ? MG.Feel.on(M.id, x) : function(){};
    function send(p, v){ api.writeScore({ s: 0, c: 0, w: 0, rt: 0, n: 0, a: { p: p, v: JSON.stringify(v), at: fb.now() + Math.random() } }); }
    function later(){ clearTimeout(rt); rt = setTimeout(render, 15); }
    function render(){
      var t = x.t; if(stopped || !t || !x.me || t.g !== g || x.me.g !== g) return; if(!ui) ui = M.ui(x); var nk = t.k !== k0;
      if(nk){ k0 = t.k; x.sent = false; if(x.my() && !t.res){ if(M.id === "rummi"){ MG.Stage.banner("換你了", "Your turn", "mine"); MG.Stage.fx("turn"); } else if(!M.race) MG.beep("pop"); } if(t.res) MG.beep(t.res[x.me.p].s === Math.max.apply(null, t.res.map(function(r){ return r.s; })) ? "win" : "end"); }
      root.querySelector("#tg-n").innerHTML = typeof t.tb === "number" && t.tb > 1 ? '<b>第 ' + t.id.slice(1) + ' 桌 Table ' + t.id.slice(1) + '</b>' : ''; root.querySelector(".tg-aw").hidden = !t.aw[x.me.p] || !!t.res;
      if(t.res) x.el.innerHTML = '<div class="tg-end"><h2>這一局結束了<span class="en">Game over</span></h2>' + result(t, x.me.p) + (api.next ? '<button type="button" class="mg-btn big primary" data-tg="next">看結果 See results</button>' : '<p class="note">請等老師結束這一局 Please wait for the teacher</p>') + (M.endView ? M.endView(x) : '') + '</div>';
      else ui.render(nk); if(t.res && M.fit) M.fit(x.el); clock();
    }
    function clock(){
      var e = root.querySelector("#tg-cd"), t = x.t; if(!e || !t) return; var v = t.res ? "" : left(t, fb.now()), mine = x.my && x.me && t.w.indexOf(x.me.p) >= 0; e.textContent = v; e.style.visibility = v ? "" : "hidden"; e.classList.toggle("hot", !!v && Number(v) <= 10);
      if(mine && !x.sent && v && Number(v) <= 5 && Number(v) > 0 && lastTick !== v){ lastTick = v; MG.beep("tick"); } if(ui && ui.tick && v !== "") ui.tick(Number(v));
    }
    root.onclick = function(e){
      var b = e.target.closest("[data-tg]"); if(stopped) return; if(b){ var a = b.dataset.tg; if(a === "quit") api.onQuit(); else if(a === "how"){ var hb = x.el.querySelector("[data-rule],[data-l=help],[data-b=help],[data-f=help],[data-a=help],[data-z=help],[data-r=help],[data-m=help]"); if(hb) hb.click(); else MG.Guide.show(M.id, goalC()); } else if(a === "next") api.next(); else if(a === "back") send("back", {}); return; } if(ui && x.t && !x.t.res && ui.click) ui.click(e);
    };
    unsub.push(fb.on(base + "/w/" + api.uid, function(v){
      if(stopped || !v) return; var id = String(v).split(".")[0]; if(id === tid) return; tid = id; if(offT) try{ offT(); }catch(e){} offT = fb.on(base + "/t/" + id, function(s){ if(stopped || !s) return; x.t = parse(s, null); later(); });
    }));
    unsub.push(fb.on(base + "/s/" + api.uid, function(s){ if(stopped || !s) return; x.me = parse(s, null); later(); })); tmr = setInterval(clock, 250);
    return { players: function(){}, stop: function(){ if(stopped) return; stopped = true; off(); feel(); clearInterval(tmr); clearTimeout(rt); if(ui && ui.stop) ui.stop(); if(offT) try{ offT(); }catch(e){} unsub.forEach(function(u){ try{ u(); }catch(e){} }); root.onclick = null; }, finish: function(){ this.stop(); } };
  }

  // 一個人玩：裁判和學生畫面都在同一台裝置，資料只放在記憶體
  function create(M, root, o){   // 有新手教學的遊戲，第一次先問要不要看
    if(!MG.Tut || !MG.Tut.has(M.id) || MG.Tut.seen(M.id)) return create1(M, root, o); var g = null, dead = false; MG.Tut.ask(M.id, M.conf(o[M.id]), function(){ if(!dead) g = create1(M, root, o); }); function stop(){ dead = true; if(g) g.stop(); } return { stop: stop, finish: stop };
  }
  function create1(M, root, o){
    var fb = MG.Joker.memFb(), cfg = { words: o.words || [], lang: o.lang, phon: o.phon, seed: o.seed }, t0 = Date.now(), stopped = false, H, S, st = { round: 1, startAt: t0 }, players = { me: { name: "你 You", at: t0 } }, scores = {}, C; cfg[M.id] = o[M.id] || {}; C = cfg[M.id];
    function stop(){ if(stopped) return; stopped = true; if(H) H.stop(); if(S) S.stop(); if(C.music) MG.music.stop(); }
    H = host(M, document.createElement("div"), { fb: fb, solo: true, cfg: function(){ return cfg; }, state: function(){ return st; }, players: function(){ return players; }, scores: function(){ return scores; }, base: "x", endRound: function(){} });
    S = student(M, root, { fb: fb, cfg: cfg, round: 1, base: "x", uid: "me", players: function(){ return players; }, writeScore: function(v){ scores.me = Object.assign({}, v, { r: 1 }); }, onQuit: function(){ if(o.onQuit) o.onQuit(); }, next: function(){ var r = H.result(); stop(); o.onEnd({ s: r.s, c: 0, w: 0, n: 0, rt: 0, time: Date.now() - t0, done: true, tx: r.j }); } });
    if(C.music) MG.music.play(C.music); return { stop: stop, finish: stop };
  }
  function resultHtml(r){ return '<h2>' + esc(r.tx || "結束了 Game over") + '</h2><div class="note">分數 Score</div><div class="big">' + r.s + '</div>'; }
  // 生詞牌至少要 3 種（詞語、讀音、翻譯、圖片）才湊得成一組；這種詞不到 5 個就改玩原版
  function enough(ws, lang){ var n = ws.filter(function(w){ return ["w", "p", "t", "i"].filter(function(k){ return k === "t" ? MG.trOf(w, lang) : MG.sideText(w, k, lang); }).length >= 3; }).length; if(n < 5) MG.toast("有翻譯或圖片的生詞不到 5 個，先玩原版 Not enough words, so we will play the classic version", 5000); return n >= 5; }
  // 名次分數（同分同名次）；low：越少越好
  var RS = [100, 70, 50, 40, 30, 20, 10, 0];
  function rank(v, low){ return v.map(function(a){ var r = v.filter(function(b){ return low ? b < a : b > a; }).length; return { r: r + 1, s: RS[Math.min(r, 7)] }; }); }
  // 設定頁共用的幾列：每次幾秒、最多幾分鐘、電腦程度、一個人玩時幾個電腦
  function optRows(id, c, seg, o){
    return (o.sec ? '<label>每次幾秒</label>' + seg(id + ".sec", c.sec, o.sec.map(function(v){ return [v, v ? v + " 秒" : "不限時"]; })) : '') + (o.min ? '<label>一局最多</label>' + seg(id + ".min", c.min, o.min.map(function(v){ return [v, v ? v + " 分鐘" : "不限"]; })) : '') +
      '<label>電腦玩家</label><div>' + seg(id + ".lv", c.lv, [["easy", "簡單"], ["mid", "普通"], ["hard", "厲害"]]) + '</div><label>一個人玩時</label>' + seg(id + ".bots", c.bots, o.bots.map(function(v){ return [v, v + " 個電腦"]; })) + (c.pace ? paceRow(id, c, seg) : '');
  }
  function paceRow(id, c, seg){ return '<label>電腦出牌的速度</label>' + seg(id + ".pace", c.pace, [[1.8, "慢（看得清楚）"], [1, "普通"], [.6, "快"]]); }
  // ---------- 大地圖：拖曳（手指、滑鼠）、上下左右箭頭、放大縮小（按鈕或兩隻手指）。矮人礦坑、卡卡頌、大富翁共用 ----------
  // redraw：縮放以後重畫。每次重畫：z = pan.zoom(剛好, 最小, 最大)；pan.at = { x, y:左上角是哪一格, zx, zy:一格多大, w, h }；pan.html(內容, 高)；放進畫面後 pan.on(外框, [x, y] 要看到的格子, 換人的記號)
  function pan(redraw){
    var P = { k: 1, all: false, at: null }, c = null, f0 = null, mg = [0, 0], sc = null;
    P.zoom = function(z, lo, hi){ return P.all ? lo : Math.max(lo, Math.min(hi, Math.round(z * P.k))); };
    P.html = function(s, h){ function b(x, y, n, t){ return '<button type="button" class="pn-a ' + n + '" data-pan="' + x + ',' + y + '" aria-label="' + t + '"><i></i></button>'; } return '<div class="pn"><div class="pn-s"' + (h ? ' style="height:' + h + 'px"' : '') + '>' + s + '</div>' + b(-1, 0, "l", "往左") + b(1, 0, "r", "往右") + b(0, -1, "u", "往上") + b(0, 1, "d", "往下") + '<div class="pn-z"><button type="button" data-zm="1" aria-label="放大">＋</button><button type="button" data-zm="-1" aria-label="縮小">－</button><button type="button" data-zm="0">' + (P.all ? '放大 Zoom' : '全部 All') + '</button></div></div>'; };
    function keep(){ if(sc && P.at) c = [(sc.scrollLeft - mg[0] + sc.clientWidth / 2) / P.at.zx + P.at.x, (sc.scrollTop - mg[1] + sc.clientHeight / 2) / P.at.zy + P.at.y]; }
    function arrows(){ if(!sc) return; var w = sc.parentNode, l = sc.scrollLeft, t = sc.scrollTop, X = sc.scrollWidth - sc.clientWidth, Y = sc.scrollHeight - sc.clientHeight; w.classList.toggle("al", l > 3); w.classList.toggle("ar", l < X - 3); w.classList.toggle("au", t > 3); w.classList.toggle("ad", t < Y - 3); w.classList.toggle("mv", X > 3 || Y > 3); }
    function go(x, y){ var n = 0, l = sc.scrollLeft, t = sc.scrollTop, me = sc, T = setInterval(function(){ n++; if(n > 10 || me !== sc) return clearInterval(T); me.scrollLeft = l + x * n / 10; me.scrollTop = t + y * n / 10; }, 16); }
    P.on = function(box, f, key){
      var w = box.querySelector(".pn"), a = P.at, W, H, inn, d = null, two = 0, was = false; sc = w.firstChild; inn = sc.firstChild; W = sc.clientWidth; H = sc.clientHeight; mg = [Math.max(0, (W - a.w) / 2), Math.max(0, (H - a.h) / 2)]; inn.style.margin = mg[1] + "px " + mg[0] + "px";
      if(!c || P.all) c = [f[0] + .5, f[1] + .5]; else if(key !== f0){ var hx = W / a.zx / 2 - 1, hy = H / a.zy / 2 - 1; if(Math.abs(f[0] + .5 - c[0]) > hx) c[0] = f[0] + .5; if(Math.abs(f[1] + .5 - c[1]) > hy) c[1] = f[1] + .5; } f0 = key;
      sc.scrollLeft = (c[0] - a.x) * a.zx + mg[0] - W / 2; sc.scrollTop = (c[1] - a.y) * a.zy + mg[1] - H / 2; arrows();
      sc.addEventListener("scroll", function(){ if(this !== sc) return; keep(); arrows(); });
      // 滑鼠拖曳（手指用瀏覽器自己的捲動）；拖過就不算點
      sc.addEventListener("mousedown", function(e){ if(e.button) return; was = false; d = [e.clientX, e.clientY, sc.scrollLeft, sc.scrollTop]; var me = sc; function mv(v){ var x = v.clientX - d[0], y = v.clientY - d[1]; if(!was && Math.abs(x) + Math.abs(y) < 7) return; was = true; me.classList.add("dg"); me.scrollLeft = d[2] - x; me.scrollTop = d[3] - y; v.preventDefault(); } function up(){ window.removeEventListener("mousemove", mv); window.removeEventListener("mouseup", up); me.classList.remove("dg"); setTimeout(function(){ was = false; }, 0); } window.addEventListener("mousemove", mv); window.addEventListener("mouseup", up); });
      function dist(e){ var p = e.touches; return Math.sqrt(Math.pow(p[0].clientX - p[1].clientX, 2) + Math.pow(p[0].clientY - p[1].clientY, 2)); } var r0 = 1;
      w.addEventListener("touchstart", function(e){ if(e.touches.length === 2) two = dist(e); });
      w.addEventListener("touchmove", function(e){ if(e.touches.length !== 2 || !two) return; e.preventDefault(); r0 = dist(e) / two; inn.style.webkitTransform = inn.style.transform = "scale(" + r0 + ")"; }, { passive: false });
      w.addEventListener("touchend", function(){ if(!two) return; two = 0; if(Math.abs(r0 - 1) > .06){ var q = r0; r0 = 1; zoomBy(q); } else inn.style.webkitTransform = inn.style.transform = ""; });
      w.addEventListener("click", function(e){ if(was){ e.stopPropagation(); e.preventDefault(); return; } var b = e.target.closest("[data-pan],[data-zm]"); if(!b) return; e.stopPropagation(); if(b.dataset.pan){ var v = b.dataset.pan.split(","); go(v[0] * W * .6, v[1] * H * .6); return; } var z = Number(b.dataset.zm); if(z) zoomBy(z > 0 ? 1.3 : .77); else { P.all = !P.all; P.k = P.all ? P.k : 1; redraw(); } }, true);
    };
    function zoomBy(q){ if(P.all){ P.all = false; P.k = P.at.zx / (P.z1 || P.at.zx); } var z = P.at.zx; P.k = Math.max(.3, Math.min(3, P.k * q)); redraw(); if(P.at.zx === z && q < 1) P.k = P.k / q; }
    var zm = P.zoom; P.zoom = function(z, lo, hi){ P.z1 = z; return zm(z, lo, hi); };
    return P;
  }

  MG.Table = { pan: pan, paceRow: paceRow, rank: rank, optRows: optRows, enough: enough, plan: plan, host: host, student: student, create: create, resultHtml: resultHtml, seatsHtml: seatsHtml };
  // 即時多人用的裁判／學生畫面
  MG.refMod = function(game){ if(game === "joker") return MG.Joker; if(game === "avalon") return MG.Avalon; var M = MG.TG[game]; return M ? { host: function(b, a){ return host(M, b, a); }, student: function(r, a){ return student(M, r, a); } } : null; };
})();
