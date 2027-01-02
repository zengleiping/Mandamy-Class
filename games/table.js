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
    function pub(id){ var t = T[id], o = Object.assign({ g: g, id: id, tb: Object.keys(T).length, n: t.n, nm: t.nm.slice(), bt: t.bt, aw: t.aw, k: t.k, w: t.w, at: t.at, end: t.end, syn: t.syn || [], res: t.res || null }, M.pub(t.st)); if(M.names) M.names(o); return o; }
    function save(ids, more){
      var up = more || {}; function put(k, v){ v = JSON.stringify(v); if(sent[k] !== v){ sent[k] = v; up[k] = v; } }
      // 大家看得到的（t）和只有自己看得到的（s）是分開送的，網路慢會一先一後：兩邊都寫上「第幾次更新」，學生那邊對得上才畫
      ids.forEach(function(id){
        var t = T[id], sy = t.syn || (t.syn = []);
        t.seats.forEach(function(us, i){
          if(!us.length) return; var o = Object.assign({ g: g, p: i, t: id }, M.priv(t.st, i)), j = JSON.stringify(o), k = "p/" + id + "/" + i; if(sent[k] !== j){ sent[k] = j; sy[i] = (sy[i] || 0) + 1; }
          o.syn = sy[i]; if(t.hint && t.hint[i] && t.hint[i].k === t.k) o.hint = t.hint[i]; us.forEach(function(u){ put("s/" + u, o); });
        });
        put("t/" + id, pub(id));
      });
      up.h = JSON.stringify({ g: g, T: T, W: W, t0: t0 }); fb.update(base, up).catch(function(){}); draw();
    }
    function start(){
      var us = MG.shuffle(here()), up = {}, ps; if(!us.length) return; T = {}; W = {}; sent = {}; t0 = Math.max(now(), st0.startAt || 0);
      ps = plan(us, Z, C.tables); ps.forEach(function(ss, k){ open("t" + (k + 1), ss); }); up.w = W; up.t = null; up.s = null; fb.update(base, up).catch(function(){}); save(Object.keys(T));
    }
    function open(id, ss){
      var bt = {}, nm, b = 0, want = Math.max(Z.min, Math.min(Z.max, api.solo ? 1 + (C.bots || Z.fill - 1) : Z.fill)); ss = ss.slice();
      while(ss.length < want) ss.push([]); if(Z.even && ss.length % 2) ss.push([]); ss = MG.shuffle(ss);
      nm = ss.map(function(us, i){ if(us.length) return nameOf(us); bt[i] = 1; return M.id === "sgs" ? "電腦" + (++b) : MG.Stage.petName(M.id, i); });
      ss.forEach(function(us, i){ us.forEach(function(u){ W[u] = id + ".s" + i; }); });
      T[id] = { n: ss.length, seats: ss, nm: nm, bt: bt, aw: {}, to: {}, seen: {}, bots: {}, k: "", w: [], at: 0, end: 0, st: M.init(P, C, ss.length, bt) };
    }
    function gone(t){ var a = M.alive ? M.alive(t.st) : t.st.al; return a && !a.some(function(v, j){ return v && !t.bt[j]; }); }   // 真人都出局了
    function step(id, force){
      var t = T[id], ch = false, guard = 0, sc = api.scores(), n = now(); if(t.res || n < t0) return false; var fast = api.solo && api.fast && api.fast() && gone(t);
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
          if(!t.bt[i] && !t.aw[i]) return false; if(!t.bots[i]) t.bots[i] = n + (M.think && !t.aw[i] ? M.think(C, t.st, i, Object.keys(t.bt).length) : t.aw[i] ? 2500 : (w.fast ? 700 : 1400) + Math.random() * (w.fast ? 900 : 1800)) * (C.pace || 1) * (fast ? 0.04 : gone(t) ? 0.35 : 1); /* 真人都倒下了，剩下的電腦打快一點 */ if(n < t.bots[i]) return false;
          var a = M.bot(P, C, t.st, i); t.bots[i] = 0; if(!a || !M.act(P, C, t.st, i, a)) M.late(P, C, t.st, i); moved = true; return true;
        });
        if(!moved && (force || (t.end && n > t.end + 900))){ force = false; t.w.slice().forEach(function(i){ if(!t.bt[i] && !t.aw[i] && !w.soft){ t.to[i] = (t.to[i] || 0) + 1; if(t.to[i] >= (M.away || 2) && !api.solo) t.aw[i] = 1; } M.late(P, C, t.st, i); }); moved = true; }
        if(!moved) break; ch = true;
      }
      return ch;
    }
    var lt = 0;
    function shift(d){ Object.keys(T).forEach(function(id){ var t = T[id], i; if(t.at) t.at += d; if(t.end) t.end += d; for(i in t.bots) if(t.bots[i]) t.bots[i] += d; }); t0 += d; save(Object.keys(T)); }   // 一個人玩：暫停多久，時間就往後移多久
    // 老師的畫面停過（闔上電腦、點到別的頁、重新整理）：輪到的學生不要馬上被算逾時，至少再給 15 秒（同一步只給一次）
    function wake(){ Object.keys(T).forEach(function(id){ var t = T[id]; if(!t.res && t.end && t.end < now() + 15000 && t.wk !== t.k && t.w.some(function(i){ return !t.bt[i] && !t.aw[i]; }) && M.wait(t.st, C).sec >= 15){ t.wk = t.k; t.end = now() + 15000; } }); save(Object.keys(T)); }
    function tick(gap){
      if(stopped) return; if(gap && !api.solo) wake(); if(api.solo){ var nw = Date.now(), gap = lt && nw - lt; if(document.hidden || document.querySelector("dialog[open], .tut")) return; lt = nw; if(gap > 1500 && Object.keys(T).length) shift(gap - 120); }
      var ch = Object.keys(T).filter(function(id){ return step(id); }); if(ch.length) save(ch); else draw(); }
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
      function mk(){ return '<div class="tg-host' + (ids.length > 1 ? " many" : "") + '">' + (all ? '<div class="av-all"><b>全部結束了！</b><button type="button" class="mg-btn big primary" data-av="fin">結束這一局</button></div>' : '') + (ids.length ? '<div class="av-tbs">' + ids.map(function(id, k){
        var t = pub(id); return '<section class="av-tb"><div class="av-th"><h3>' + (ids.length > 1 ? '第 ' + (k + 1) + ' 桌<span class="tb-e"> Table ' + (k + 1) + '</span>' : '') + '</h3><span class="cd" data-cd="' + id + '"></span>' + (t.res || M.race ? '' : '<button type="button" class="mg-btn sm" data-av="more" data-t="' + id + '">＋30 秒</button><button type="button" class="mg-btn sm" data-av="skip" data-t="' + id + '" title="這個人這一步用預設的動作，換下一個人">跳過這個人</button>') + '</div>' + (t.res ? result(M, t) : '') + (t.res && ids.length > 1 ? '' : M.host(P, C, t)) + '</section>'; }).join("") + '</div>' : '<p class="note" style="text-align:center;">等學生加入…</p>') + '</div>'; }
      if(mk() !== last || hostOld()){ last = hostFit(box, ids.length, M.id + g + (ids.length === 1 && /^(show|mid|end)$/.test(pub(ids[0]).ph) ? "s" : "") + (all ? "e" : ""), mk, all); MG.Stage.fitN(box); if(M.fit) M.fit(box); if(M.stage) Array.prototype.forEach.call(box.querySelectorAll(".av-tb"), function(e, k){ var q = snaps[ids[k]]; if(q) e.__gm = q; M.stage(e, pub(ids[k]), -1); snaps[ids[k]] = e.__gm; }); }
      ids.forEach(function(id){ var e = box.querySelector('[data-cd="' + id + '"]'); if(e) e.textContent = left(T[id], now()); });
    }
    box.onclick = function(e){
      var b = e.target.closest("[data-av]"); if(!b) return; var id = b.dataset.t, t = T[id];
      if(b.dataset.av === "fin"){ api.endRound(); return; } if(!t) return;
      if(b.dataset.av === "more"){ if(t.end){ t.end = Math.max(t.end, now()) + 30000; save([id]); } else MG.toast("這一步沒有限時"); return; }
      if(step(id, true)) save([id]);
    };
    fb.get(base + "/h").then(function(h){
      if(stopped) return; var o = parse(h || "null", null); if(o && o.g === g){ T = o.T; W = o.W; t0 = o.t0; late(); if(api.solo){ fb.update(base, { w: W }); shift(Math.max(0, now() - (api.savedAt || now()))); } else wake(); } else start(); tmr = MG.beat(tick, api.solo ? 120 : 220); draw();
    });
    return {
      update: function(){ if(stopped) return; if(!Object.keys(T).length){ if(tmr) start(); return; } late(); },
      boards: function(compute, players, scoring){
        var fake = {}; here().forEach(function(u){ var a = (W[u] || "").split("."), t = T[a[0]], r = t && t.res && t.res[Number(a[1].slice(1))]; fake[u] = { r: g, s: r ? r.s : 0, c: 0, w: 0, n: 0, j: r ? r.j : "" }; });
        var B = compute(players, fake, st0, scoring); B.ind.forEach(function(x){ if((fake[x.uid] || {}).j) x.j = fake[x.uid].j; }); return B;
      },
      faces: function(){ var o = {}; here().forEach(function(u){ var a = (W[u] || "").split("."), t = T[a[0]], i = a[1] ? Number(a[1].slice(1)) : -1; if(t && t.nm && t.nm[i] != null) o[u] = '<span class="sa sk' + i + '">' + one(t, i) + '</span>'; }); return o; function one(t, i){ var h = ""; try{ h = M.face ? M.face(t, i) : ""; }catch(e){} return h || MG.Stage.face({}, i); } },   // 還在選武將就結束：沒有武將的圖，用小動物
      result: function(){ var a = (W.me || "t1.s0").split("."), t = T[a[0]]; return t && t.res ? t.res[Number(a[1].slice(1))] : { s: 0, j: "" }; },
      stop: function(){ stopped = true; off(); if(tmr) tmr(); box.onclick = null; }
    };
  }
  function left(t, n){ return t.end ? String(Math.max(0, Math.ceil((t.end - n) / 1000))) : ""; }
  function result(M, t, my){
    var l = t.nm.map(function(x, i){ return { i: i, n: x, s: t.res[i].s, j: t.res[i].j }; }).sort(function(a, b){ return b.s - a.s; }), top = l[0].s;
    var W = l.filter(function(x){ return x.s === top; }), F = '', k; if(W.length < l.length || W.length === 1) for(k = 0; k < 16; k++) F += '<i class="cf c' + k % 5 + '" style="left:' + (4 + k * 6.1).toFixed(1) + '%;-webkit-animation-delay:' + (k * 7 % 16) * 70 + 'ms;animation-delay:' + (k * 7 % 16) * 70 + 'ms"></i>';
    function who(x){ return '<span class="sa sk' + x.i + '">' + (M.face ? M.face(t, x.i) : MG.Stage.face(t, x.i)) + '</span>'; }
    return '<div class="tg-win' + (W.length > 3 ? " many" : "") + '">' + W.map(function(x){ return '<div><img class="cr" src="ui/crown.png" alt="">' + who(x) + '<b>' + esc(x.n) + '</b></div>'; }).join("") + F + '</div><div class="tg-res">' + l.map(function(x){ return '<div class="' + (x.i === my ? "me" : "") + (x.s === top ? " top" : "") + '">' + who(x) + '<b>' + esc(x.n) + '</b><span>' + esc(x.j).split("・").map(function(v, i){ var d = v.length > 9 && v.indexOf("、") > 0 ? ' class="d"' : ""; return (i ? '<i' + d + '>・</i>' : "") + '<s' + d + '>' + v + '</s>'; }).join("") + '</span><u>' + x.s + '</u></div>'; }).join("") + '</div>';
  }
  function student(M, root, api){
    var fb = api.fb || MG.fb, C = M.conf(api.cfg[M.id]), P = M.prep(api.cfg), g = api.round, base = api.base + "/tg", tid = "", offT = null, unsub = [], stopped = false, tmr = null, rt = null, ui = null, k0 = "", lastTick = 0, off = MG.Stage.on(M.id);
    function goalOff(){ var q = root.querySelector(".tg-goal"); if(q){ MG.Guide.mark(M.id); q.parentNode.removeChild(q); } }   // 自己出過一次牌，就不用再看目標
    function goalC(){ return Object.assign({}, api.cfg[M.id], P && P.ver ? { ver: P.ver } : {}); }   // 生詞不夠會自動改玩原版，說明也要跟著改
    root.innerHTML = '<div class="tg-stu ' + M.id + '"><div class="tg-top">' + (api.onQuit ? '<button type="button" class="mg-btn sm" data-tg="quit">離開 Quit</button>' : '') + '<button type="button" class="mg-btn sm" data-tg="how">規則 Rules</button><button type="button" class="mg-btn sm" data-tg="hint" style="display:none">幫我想 Hint</button><button type="button" class="mg-btn sm" data-tg="fast" style="display:none">快轉 Skip</button><span id="tg-n"></span><span class="cd" id="tg-cd" style="visibility:hidden"></span></div><div class="tg-net" hidden></div><div class="tg-aw" hidden><button type="button" class="mg-btn big primary" data-tg="back">我回來了 I\'m back</button><span>電腦正在幫你玩 The computer is playing for you</span></div>' + MG.Guide.strip(M.id, goalC()) + '<div class="tg-c"><div class="mg-loading">準備中… Getting ready…</div></div></div>'; MG.brk(root, ".gd-l p"); window.scrollTo(0, 0);
    var x = { P: P, C: C, el: root.querySelector(".tg-c"), t: null, me: null, sent: false, solo: !!api.onQuit, now: fb.now, my: function(){ return x.t && x.t.w.indexOf(x.me.p) >= 0 && !x.sent; },
      act: function(v){ if(!x.my()) return false; x.sent = true; goalOff(); send(x.t.k, v); again(x.t.k); return true; },
      send: function(v){ if(x.t) send(x.t.k, v); }, redo: function(){ if(ui && x.t && !x.t.res) ui.render(false); }, tidied: function(){ if(x.t && !stopped) hintBtn(); }, hint: function(){ if(x.my()) send(x.t.k, { hint: 1 }); }, newHint: function(){ var h = x.me.hint; if(!h || h.n === x.__h || h.k !== x.t.k || !x.my()) return null; x.__h = h.n; return h.v || {}; } };   // 搶快的遊戲用：不用等下一步，可以一直送
    var feel = MG.Feel ? MG.Feel.on(M.id, x) : function(){}, st = null, dn = 0, pt = null, pm = null, sy = 0, since = Date.now();
    // 送出去以後一直沒有下文（網路斷了、裁判沒收到）：讓他可以再按一次，不會卡死
    function again(k){ clearTimeout(st); st = setTimeout(function(){ if(stopped || !x.sent || !x.t || x.t.k !== k || x.t.res || !ui) return; if(MG.hostOff || (x.solo && document.querySelector("dialog[open]"))) return again(k); if(x.t.w.indexOf(x.me.p) < 0) return; x.sent = false; ui.render(false); MG.toast("沒有收到，請再按一次 Not received. Please try again", 3500); }, x.solo ? 3000 : 8000); }
    // 手指按著的時候先不要重畫，不然畫面換掉了，按下去的那一下會不見
    function dnOn(){ dn = Date.now(); } function dnOff(){ if(dn) dn = Date.now() - 420; } root.addEventListener("touchstart", dnOn, { passive: true }); root.addEventListener("touchend", dnOff); root.addEventListener("touchcancel", dnOff); root.addEventListener("mousedown", dnOn); window.addEventListener("mouseup", dnOff);
    function send(p, v){ api.writeScore({ s: 0, c: 0, w: 0, rt: 0, n: 0, a: { p: p, v: JSON.stringify(v), at: fb.now() + Math.random() } }); }
    function later(){ clearTimeout(rt); rt = setTimeout(render, 15); }
    function render(){
      if(stopped) return; if(dn && Date.now() - dn < 500){ clearTimeout(rt); rt = setTimeout(render, 45); return; }
      var a = pt || x.t, b = pm || x.me; if(a && b && a.g === g && b.g === g && a.syn && a.syn[b.p] && a.syn[b.p] !== b.syn && Date.now() - (sy || (sy = Date.now())) < 1500){ clearTimeout(rt); rt = setTimeout(render, 60); return; } sy = 0;
      if(pt){ x.t = pt; pt = null; } if(pm){ x.me = pm; pm = null; } var t = x.t; if(!t || !x.me || t.g !== g || x.me.g !== g) return; if(!ui) ui = M.ui(x); var nk = t.k !== k0;
      if(nk){ k0 = t.k; x.sent = false; if(x.my() && !t.res){ if(M.id === "rummi"){ MG.Stage.banner("換你了", "Your turn", "mine"); MG.Stage.fx("turn"); } else if(!M.race) MG.beep("pop"); } if(t.res) MG.beep(t.res[x.me.p].s === Math.max.apply(null, t.res.map(function(r){ return r.s; })) ? "win" : "end"); }
      root.querySelector("#tg-n").innerHTML = typeof t.tb === "number" && t.tb > 1 ? '<b>第 ' + t.id.slice(1) + ' 桌 Table ' + t.id.slice(1) + '</b>' : ''; root.querySelector(".tg-aw").hidden = !t.aw[x.me.p] || !!t.res;
      if(t.res) MG.Table.last = { id: M.id, g: g, html: result(M, t, x.me.p) };   // 老師按結束以後的那一頁，還看得到剛剛這桌的名次
      if(t.res) x.el.innerHTML = '<div class="tg-end"><h2>這一局結束了<span class="en">Game over</span></h2>' + result(M, t, x.me.p) + (api.next ? '<button type="button" class="mg-btn big primary" data-tg="next">看結果 See results</button>' : '<p class="note">請等老師結束這一局 Please wait for the teacher</p>') + (M.endView ? M.endView(x) : '') + '</div>';
      // 一圈＝這一步的時間
      else { ui.render(nk); if(t.end && C.sec && MG.Stage.ring) MG.Stage.ring(x.el, Math.max(1, (t.end - t.at) / 1000), t.end - fb.now()); }
      if(t.res && M.fit) M.fit(x.el);
      hintBtn(); clock();
    }
    function hintBtn(){ var q = root.querySelector('[data-tg="hint"]'), z = !x.t.res && x.my() && x.el.querySelector("[data-l=hint],[data-b=hint],[data-a=hint],[data-hint]"); q.style.display = z && !z.disabled ? "" : "none"; z = root.querySelector('[data-tg="fast"]'); z.style.display = api.fast && !x.t.res && x.t.al && !x.t.al.some(function(a, i){ return a && !x.t.bt[i]; }) ? "" : "none"; }   // 一個人玩的時候自己出局了：可以快轉看結果
    function net(t){   // 連線有問題的時候說清楚，不要讓學生以為是自己按錯
      var m = "", q = root.querySelector(".tg-net"); if(!x.solo && !(t && t.res)){ if(navigator.onLine === false) m = "沒有網路，連上以後會自己接著玩 <small>You are offline. The game will continue when you reconnect.</small>"; else if(MG.hostOff || (t ? t.end && fb.now() > t.end + 7000 : Date.now() - since > 12000)) m = "等老師的畫面連線… <small>Waiting for the teacher's screen…</small>"; }
      if(q && q.__m !== m){ q.__m = m; q.innerHTML = m; q.hidden = !m; if(x.t && x.me && !x.t.res) later(); }   // 這一條會占位子，出現、消失都要重新量一次畫面
    }
    function clock(){
      var e = root.querySelector("#tg-cd"), t = x.t; net(t); if(!e || !t) return; var v = t.res ? "" : left(t, fb.now()), mine = x.my && x.me && t.w.indexOf(x.me.p) >= 0; e.textContent = v; e.style.visibility = v ? "" : "hidden"; e.classList.toggle("hot", !!v && Number(v) <= (t.end - t.at > 15000 ? 10 : 3));
      if(mine && !x.sent && v && Number(v) <= 5 && Number(v) > 0 && lastTick !== v){ lastTick = v; MG.beep("tick"); } if(ui && ui.tick && v !== "") ui.tick(Number(v));
    }
    function quit(){   // 不小心按到「離開」不會整局不見
      if(!x.t || x.t.res) return api.onQuit(); var d = MG.dialog('<h3>要離開這一局嗎？ <small>Quit this game?</small></h3><div class="mg-row end"><button type="button" class="mg-btn" data-close>繼續玩 Keep playing</button><button type="button" class="mg-btn primary" data-ok>離開 Quit</button></div>'); d.querySelector("[data-ok]").onclick = function(){ d.close(); if(!stopped) api.onQuit(); };
    }
    root.onclick = function(e){
      dn = 0; if(pt || pm) later(); var b = e.target.closest("[data-tg]"); if(stopped) return; if(b){ var a = b.dataset.tg; if(a === "quit") quit(); else if(a === "fast"){ api.fast(); b.disabled = true; } else if(a === "hint"){ var z = x.el.querySelector("[data-l=hint],[data-b=hint],[data-a=hint],[data-hint]"); if(z) z.click(); } else if(a === "how" && M.how && x.t) M.how(x); else if(a === "how"){ var hb = x.el.querySelector("[data-rule],[data-l=help],[data-b=help],[data-f=help],[data-a=help],[data-z=help],[data-r=help],[data-m=help]"); if(hb) hb.click(); else MG.Guide.show(M.id, goalC()); } else if(a === "next") api.next(); else if(a === "back") send("back", {}); return; } if(ui && x.t && !x.t.res && ui.click) ui.click(e);
    };
    unsub.push(fb.on(base + "/w/" + api.uid, function(v){
      if(stopped || !v) return; var id = String(v).split(".")[0]; if(id === tid) return; tid = id; if(offT) try{ offT(); }catch(e){} offT = fb.on(base + "/t/" + id, function(s){ if(stopped || !s) return; pt = parse(s, null); later(); });
    }));
    unsub.push(fb.on(base + "/s/" + api.uid, function(s){ if(stopped || !s) return; pm = parse(s, null); later(); })); tmr = setInterval(clock, 250);
    return { players: function(){}, stop: function(){ if(stopped) return; stopped = true; off(); feel(); clearInterval(tmr); clearTimeout(rt); clearTimeout(st); root.removeEventListener("touchstart", dnOn); root.removeEventListener("touchend", dnOff); root.removeEventListener("touchcancel", dnOff); root.removeEventListener("mousedown", dnOn); window.removeEventListener("mouseup", dnOff); if(ui && ui.stop) ui.stop(); if(offT) try{ offT(); }catch(e){} unsub.forEach(function(u){ try{ u(); }catch(e){} }); root.onclick = null; }, finish: function(){ this.stop(); } };
  }

  // 一個人玩：裁判和學生畫面都在同一台裝置，資料只放在記憶體
  function create(M, root, o){   // 有新手教學的遊戲，第一次先問要不要看
    if(MG.Tut) MG.Tut.phon = o.phon || "py"; if(o.resume || !MG.Tut || !MG.Tut.has(M.id) || MG.Tut.seen(M.id)) return create1(M, root, o); var g = null, dead = false; MG.Tut.ask(M.id, M.conf(o[M.id]), function(){ if(!dead) g = create1(M, root, o); }); function stop(){ dead = true; if(g) g.stop(); } return { stop: stop, finish: stop };
  }
  // 玩到一半網頁重新整理（手機很容易不小心往下拉）：先存在這個分頁裡，下次打開可以接著玩
  var SK = "mm_solo"; function saved(id, who){ var v; try{ v = JSON.parse(sessionStorage.getItem(SK) || "null"); }catch(e){} return v && v.h && v.cfg && v.id === id && v.who === (who || "") && Date.now() - v.at < 10800000 ? v : null; } function forget(){ try{ sessionStorage.removeItem(SK); }catch(e){} }
  function askResume(id, who, yes){
    var v = saved(id, who), ok = false; if(!v) return; var d = MG.dialog('<h3>剛剛的遊戲還沒玩完 <small>Your game is not finished</small></h3><p>要接著玩嗎？ Do you want to continue?</p><div class="mg-row end"><button type="button" class="mg-btn" data-close>不用了 No</button><button type="button" class="mg-btn primary" data-ok>接著玩 Continue</button></div>');
    d.addEventListener("close", function(){ if(!ok) forget(); }); d.querySelector("[data-ok]").onclick = function(){ ok = true; d.close(); yes(v); };
  }
  function create1(M, root, o){
    var fb = MG.Joker.memFb(), rs = o.resume, cfg = rs ? rs.cfg : { words: o.words || [], lang: o.lang, phon: o.phon, seed: o.seed }, t0 = Date.now(), stopped = false, H, S, hs = "", dirty = false, st = { round: 1, startAt: t0 }, players = { me: { name: "你 You", at: t0 } }, scores = {}, C, fast = false; if(!rs) cfg[M.id] = o[M.id] || {}; C = cfg[M.id]; if(rs) fb.set("x/tg/h", rs.h); var up0 = fb.update; fb.update = function(p, v){ if(p === "x/tg" && v.h){ hs = v.h; dirty = true; } return up0(p, v); };
    function flush(){ if(!dirty || stopped) return; dirty = false; try{ var q = JSON.parse(hs).T; if(Object.keys(q).every(function(k){ return q[k].res; })) return forget(); sessionStorage.setItem(SK, JSON.stringify({ id: M.id, who: o.who || "", cfg: cfg, h: hs, at: Date.now() })); }catch(e){} } var fl = setInterval(flush, 1500); window.addEventListener("pagehide", flush); document.addEventListener("visibilitychange", flush);
    function stop(){ if(stopped) return; stopped = true; clearInterval(fl); window.removeEventListener("pagehide", flush); document.removeEventListener("visibilitychange", flush); forget(); if(H) H.stop(); if(S) S.stop(); if(C.music) MG.music.stop(); }
    H = host(M, document.createElement("div"), { fb: fb, solo: true, savedAt: rs ? rs.at : 0, fast: function(){ return fast; }, cfg: function(){ return cfg; }, state: function(){ return st; }, players: function(){ return players; }, scores: function(){ return scores; }, base: "x", endRound: function(){} });
    S = student(M, root, { fb: fb, cfg: cfg, round: 1, base: "x", uid: "me", fast: function(){ fast = true; }, players: function(){ return players; }, writeScore: function(v){ scores.me = Object.assign({}, v, { r: 1 }); }, onQuit: function(){ if(o.onQuit) o.onQuit(); }, next: function(){ var r = H.result(); stop(); o.onEnd({ s: r.s, c: 0, w: 0, n: 0, rt: 0, time: Date.now() - t0, done: true, tx: r.j }); } });
    if(C.music) MG.music.play(C.music); return { stop: stop, finish: stop };
  }
  function resultHtml(r){ return '<h2>' + MG.bi(r.tx || "結束了 Game over") + '</h2><div class="note">分數 Score</div><div class="big">' + r.s + '</div>'; }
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
    var P = { k: 1, all: false, at: null, pb: 0 }, c = null, f0 = null, mg = [0, 0], sc = null;
    P.zoom = function(z, lo, hi){ return P.all ? lo : Math.max(lo, Math.min(hi, Math.round(z * P.k))); };
    P.html = function(s, h){ function b(x, y, n, t){ return '<button type="button" class="pn-a ' + n + '" data-pan="' + x + ',' + y + '" aria-label="' + t + '"><i></i></button>'; } return '<div class="pn"><div class="pn-s"' + (h ? ' style="height:' + h + 'px"' : '') + '>' + s + '</div>' + b(-1, 0, "l", "往左") + b(1, 0, "r", "往右") + b(0, -1, "u", "往上") + b(0, 1, "d", "往下") + '<div class="pn-z">' + (P.fit ? '<button type="button" data-zm="' + (P.all ? 0 : 1) + '">放大 Zoom</button>' : '<button type="button" data-zm="1" aria-label="放大">＋</button><button type="button" data-zm="-1" aria-label="縮小">－</button><button type="button" data-zm="0">全部 All</button>') + '</div></div>'; };
    function keep(){ if(sc && P.at) c = [(sc.scrollLeft - mg[0] + sc.clientWidth / 2) / P.at.zx + P.at.x, (sc.scrollTop - mg[1] + sc.clientHeight / 2) / P.at.zy + P.at.y]; }
    P.to = function(f){ if(!sc || !P.at) return; var a = P.at, x = (f[0] + .5 - a.x) * a.zx + mg[0], y = (f[1] + .5 - a.y) * a.zy + mg[1], W = sc.clientWidth, H = sc.clientHeight, m = a.zx * 1.2; if(x < sc.scrollLeft + m) sc.scrollLeft = x - W / 2; else if(x > sc.scrollLeft + W - m) sc.scrollLeft = x - W / 2; if(y < sc.scrollTop + m) sc.scrollTop = y - H / 2; else if(y > sc.scrollTop + H - m) sc.scrollTop = y - H / 2; };   // 走路的時候地圖跟著走
    function arrows(){ if(!sc) return; var w = sc.parentNode, l = sc.scrollLeft, t = sc.scrollTop, X = sc.scrollWidth - sc.clientWidth, Y = sc.scrollHeight - sc.clientHeight; if(X < 9) X = l = 0; if(Y < 9) Y = t = 0; w.classList.toggle("al", l > 3); w.classList.toggle("ar", l < X - 3); w.classList.toggle("au", t > 3); w.classList.toggle("ad", t < Y - 3); w.classList.toggle("mv", X > 3 || Y > 3); }
    function corner(w){   // 放大的按鈕、箭頭擋到可以放的格子：放大的按鈕換一個角落，箭頭沿著邊邊移開
      var z = w.querySelector(".pn-z"), l = MG.$$(".sq-c", w), k = ["", "z2", "z3", "z4"], i; if(!l.length) return; l = l.map(function(e){ return e.getBoundingClientRect(); });
      function hit(e){ var r = e.getBoundingClientRect(); return r.width && l.some(function(a){ return a.right > r.left + 3 && a.left < r.right - 3 && a.bottom > r.top + 3 && a.top < r.bottom - 3; }); }
      if(z){ for(i = 0; i < 4; i++){ if(k[i - 1]) w.classList.remove(k[i - 1]); if(k[i]) w.classList.add(k[i]); if(!hit(z)) break; } if(i === 4) w.classList.remove("z4"); l.push(z.getBoundingClientRect()); }
      MG.$$(".pn-a", w).forEach(function(e){ var s = /\b[lr]\b/.test(e.className) ? "top" : "left"; e.style[s] = ""; ["28%", "72%", "14%", "86%"].some(function(v){ if(!hit(e)) return true; e.style[s] = v; return false; }); if(hit(e)) e.style[s] = ""; });
    }
    function go(x, y){ var n = 0, l = sc.scrollLeft, t = sc.scrollTop, me = sc, T = setInterval(function(){ n++; if(n > 10 || me !== sc) return clearInterval(T); me.scrollLeft = l + x * n / 10; me.scrollTop = t + y * n / 10; }, 16); }
    P.on = function(box, f, key){
      var w = box.querySelector(".pn"), a = P.at, W, H, inn, d = null, two = 0, was = false; sc = w.firstChild; inn = sc.firstChild; W = sc.clientWidth; H = sc.clientHeight; mg = [Math.max(0, (W - a.w) / 2), Math.max(0, (H - P.pb - a.h) / 2)]; inn.style.margin = mg[1] + "px " + mg[0] + "px " + (a.h + P.pb > H ? P.pb : 0) + "px";
      if(!c || P.all) c = [f[0] + .5, f[1] + .5]; else if(key !== f0){ var hx = W / a.zx / 2 - 1, hy = H / a.zy / 2 - 1; if(Math.abs(f[0] + .5 - c[0]) > hx) c[0] = f[0] + .5; if(Math.abs(f[1] + .5 - c[1]) > hy) c[1] = f[1] + .5; } f0 = key;
      sc.scrollLeft = (c[0] - a.x) * a.zx + mg[0] - W / 2; sc.scrollTop = (c[1] - a.y) * a.zy + mg[1] - H / 2; arrows(); corner(w);
      sc.addEventListener("scroll", function(){ if(this !== sc) return; keep(); arrows(); });
      // 滑鼠拖曳（手指用瀏覽器自己的捲動）；拖過就不算點
      sc.addEventListener("mousedown", function(e){ if(e.button) return; was = false; d = [e.clientX, e.clientY, sc.scrollLeft, sc.scrollTop]; var me = sc; var q = me.getBoundingClientRect().width / (me.offsetWidth || 1) || 1; function mv(v){ var x = (v.clientX - d[0]) / q, y = (v.clientY - d[1]) / q; if(!was && Math.abs(x) + Math.abs(y) < 7) return; was = true; me.classList.add("dg"); me.scrollLeft = d[2] - x; me.scrollTop = d[3] - y; v.preventDefault(); } function up(){ window.removeEventListener("mousemove", mv); window.removeEventListener("mouseup", up); me.classList.remove("dg"); setTimeout(function(){ was = false; }, 0); } window.addEventListener("mousemove", mv); window.addEventListener("mouseup", up); });
      function dist(e){ var p = e.touches; return Math.sqrt(Math.pow(p[0].clientX - p[1].clientX, 2) + Math.pow(p[0].clientY - p[1].clientY, 2)); } var r0 = 1;
      w.addEventListener("touchstart", function(e){ if(e.touches.length === 2) two = dist(e); });
      w.addEventListener("touchmove", function(e){ if(e.touches.length !== 2 || !two) return; e.preventDefault(); r0 = dist(e) / two; inn.style.webkitTransform = inn.style.transform = "scale(" + r0 + ")"; }, { passive: false });
      w.addEventListener("touchend", function(){ if(!two) return; two = 0; if(Math.abs(r0 - 1) > .06){ var q = r0; r0 = 1; zoomBy(q); } else inn.style.webkitTransform = inn.style.transform = ""; });
      w.addEventListener("click", function(e){ if(was){ e.stopPropagation(); e.preventDefault(); return; } var b = e.target.closest("[data-pan],[data-zm]"); if(!b) return; e.stopPropagation(); if(b.dataset.pan){ var v = b.dataset.pan.split(","); go(v[0] * W * .6, v[1] * H * .6); return; } var z = Number(b.dataset.zm); if(z) zoomBy(z > 0 ? 1.3 : .77); else { P.all = !P.all; P.k = P.all ? P.k : 1; redraw(); } }, true);
    };
    function zoomBy(q){ if(P.all){ P.all = false; P.k = P.at.zx / (P.z1 || P.at.zx); } var z = P.at.zx; P.k = Math.max(.3, Math.min(3, P.k * q)); redraw(); if(P.at.zx === z && q < 1) P.k = P.k / q; }
    var zm = P.zoom; P.zoom = function(z, lo, hi){ var v; P.z1 = z; v = zm(z, lo, hi); P.fit = v <= lo; if(P.fit && z <= lo) P.all = false; return v; };
    return P;
  }

  // ---------- 老師的大螢幕：自動放大、縮小、分欄，讓全部的桌子剛好放進一個畫面 ----------
  // 放得下就放大（後排才看得到），放不下就縮小；同一局裡只會愈來愈小，不會忽大忽小。手機和很小的視窗照原本的排法，可以捲。
  var HF = { c: 0 }, HW = [0, 1080, 1080, 1600, 2120], BRK = ".lgs > div, .gt-tip, .pt-t h3, .pt-t p, .lv-ev .tx, .av-msg h2, .av-msg p, .rcd p, .db .sd";
  function hostSize(){ return [document.documentElement.clientWidth || window.innerWidth || 0, window.innerHeight || 800]; }
  function hostKey(){ var s = hostSize(); return s[0] < 760 || s[1] < 480 ? "s" + s[0] : s.join(); }   // 手機捲動的時候網址列會收起來，高度一直變：只看寬度，不要一直重畫
  function hostOld(){ return !!HF.s && hostKey() !== HF.s; }   // 視窗大小變了（例如按了全螢幕、平板轉方向）
  // 地圖類的遊戲：min 是一桌的時候最少要多高，many 是好幾桌的時候；多出來的空間都給地圖。off＝小視窗時，地圖以外的東西佔多高
  function hostMap(min, off, many){ if(!HF.c) return Math.max(min, hostSize()[1] - off); var m = HF.n > 1 ? many : min; return HF.min ? m : m + HF.x; }
  function hostWide(){ return HF.c ? HF.w : Math.min(1012, hostSize()[0] - 68); }   // 一桌裡面有多寬
  function hostFit(box, n, key, build, done){
    var s = hostSize(), W = s[0], H = s[1], w = box.closest ? box.closest(".mg-wrap") : null, k = s.join() + "|" + n + "|" + key, lo = n > 1 ? .66 : .72, best = null, m, h, z, i, over;
    function put(c, z, x, min){
      var wd = c > 1 ? HW[c] : Math.max(1000, Math.min(HW[1], Math.floor(W / Math.min(1, z)))), g; HF = { c: c, z: z, x: x, min: min, n: n, r: Math.ceil(n / c), s: s.join(), w: Math.floor((wd - 32 - (c - 1) * 14) / c) - 36 };
      w.style.maxWidth = "none"; w.style.width = wd + "px"; w.style.paddingBottom = "16px"; w.style.zoom = min ? 1 : z; box.innerHTML = HF.h = build(); g = box.querySelector(".av-tbs"); if(g) g.style.gridTemplateColumns = "repeat(" + c + ",minmax(0,1fr))"; MG.brk(box, BRK); g = done && n === 1 && min && box.querySelector(".tg-res"); return g ? Math.ceil(g.getBoundingClientRect().bottom - w.getBoundingClientRect().top) + 22 : w.offsetHeight;
    }
    if(!w || !n || W < 760 || H < 480){ if(HF.c && w) w.style.cssText = ""; HF = { c: 0, s: hostKey() }; box.innerHTML = h = build(); MG.brk(box, BRK); return h; }
    m = w.__hf || (w.__hf = {});   // 每一種畫面（遊戲中、一輪結束）記住自己的大小
    if(!m[k]){
      (n === 1 ? [1] : n === 2 ? [2, 1] : n < 7 ? [2, 3, 1] : [2, 3, 4]).forEach(function(c){
        var q = W / (c > 1 ? HW[c] + 4 : Math.max(1004, Math.min(HW[1] + 4, W))); if(c > 2 && q < .62) return;   // 螢幕太窄，排不下這麼多欄
        h = put(c, 1, 0, true); z = Math.min(2.2, q, H / h); if(!best || z > best.z + .02) best = { c: c, z: z, h: h, q: q };
      });
      z = Math.max(Math.min(lo, best.q), best.z); z = Math.floor(z * 1000) / 1000; put(best.c, z, Math.max(0, Math.floor((H / z - best.h) / Math.ceil(n / best.c)) - 3), false);
    }else put(m[k].c, m[k].z, m[k].x, false);
    // 牌愈出愈多：先把地圖縮小一點，還是放不下才把整頁縮小
    for(i = 0; !done && i < 4 && (over = w.offsetHeight * HF.z - H) > 3; i++){ if(HF.x > 0) put(HF.c, HF.z, Math.max(0, HF.x - Math.ceil(over / HF.z / HF.r) - 2), false); else if(HF.z > lo + .005) put(HF.c, Math.max(lo, Math.floor(H / w.offsetHeight * 1000) / 1000), 0, false); else break; }
    m[k] = HF; return HF.h;
  }
  // 畫面有多大：h 是看得到的高，hs 是縮小以後還可以排多高，land 是手機橫拿，tall 是平板直拿
  function view(x){ var p = x.el.parentNode, s = p.__s || 1, h = x.tut ? p.parentNode.clientHeight - 14 : window.innerHeight; return { w: window.innerWidth, h: s > 1 ? h / s : h, s: s, hs: h / s, land: window.innerHeight <= 480 && window.innerWidth >= 560, tall: window.innerWidth >= 760 && window.innerHeight > window.innerWidth }; }

  MG.Table = { hostFit: hostFit, hostOld: hostOld, hostMap: hostMap, hostWide: hostWide, askResume: askResume, view: view, pan: pan, paceRow: paceRow, rank: rank, optRows: optRows, enough: enough, plan: plan, host: host, student: student, create: create, resultHtml: resultHtml };
  // 即時多人用的裁判／學生畫面
  MG.refMod = function(game){ if(game === "joker") return MG.Joker; if(game === "avalon") return MG.Avalon; var M = MG.TG[game]; return M ? { host: function(b, a){ return host(M, b, a); }, student: function(r, a){ return student(M, r, a); } } : null; };
})();
