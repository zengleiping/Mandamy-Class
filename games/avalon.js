/* 曼米中文 · 阿瓦隆 Avalon（只有即時多人；練口說用）
   一桌 5～10 個位子。人不夠 5 個用電腦補；人太多就分桌，或兩三個人共用一個位子（共用一個身分）。
   資料（{房間}/avalon，只有老師的裝置會寫）：
     w/{uid}  "桌.位子"，例如 "t1.s3"
     t/{桌}   公開的牌局 { g, id, n:位子數, nm:[名字], bt:{位子:1 電腦}, ph, pc:第幾個步驟, at, end:0=不限時, q:第幾個任務, rj:連續沒通過幾次, ld:隊長,
              tm:[位子] , dn:{位子:1 做好了}, vt:{位子:1|0}, ok, qr:[{w,f,tm}], hs:[{q,ld,tm,v,ok}], win, why, tg, rl:{位子:角色}（結束才有；刺客猜人時只有壞人） }
     s/{uid}  自己的祕密 { g, p:位子, r:角色, see:{位子:"evil"|"mer"} }
     h        裁判的完整紀錄（JSON 字串，老師重新整理後接著玩）
   學生的動作寫在 scores/{uid}/a = { p:步驟編號, k, v }：分數只有老師的裝置在聽，別的學生收不到，投票和任務牌才不會先洩漏。
   步驟 ph：role 看身分 → team 隊長選隊員＋討論 → vote 投票 → vres 投票結果 → quest 出任務 → qres 任務結果 → （三次成功）kill 刺客猜梅林 → end */
(function(){
  var MG = window.MG, esc = MG.esc;
  var SIZE = { 5: [2, 3, 2, 3, 3], 6: [2, 3, 4, 3, 4], 7: [2, 3, 3, 4, 4], 8: [3, 4, 4, 5, 5], 9: [3, 4, 4, 5, 5], 10: [3, 4, 4, 5, 5] }, EVIL = { 5: 2, 6: 2, 7: 3, 8: 3, 9: 3, 10: 4 };
  var ROLE_S = 30, VOTE_S = 30, VRES_S = 8, QUEST_S = 25, QRES_S = 9, KILL_S = 90;
  // 角色圖由老師提供：放 games/avalon/{代號}.jpg，再把代號加進 ART；沒有圖的用表情符號
  var ART = { merlin: 1, percival: 1, good: 1, assassin: 1, morgana: 1, mordred: 1, oberon: 1, minion: 1 };
  var R = {
    merlin:   { s: 1, n: "梅林", e: "Merlin", d: "你知道誰是壞人。幫助好人，可是不要被刺客發現！", x: "You know who is evil. Help the good side, but don't let the Assassin find you!" },
    percival: { s: 1, n: "派西維爾", e: "Percival", d: "你看得到兩個人：一個是梅林，一個是莫甘娜。保護真的梅林！", x: "You see two people: one is Merlin, one is Morgana. Protect the real Merlin!" },
    good:     { s: 1, n: "好人", e: "Loyal knight", d: "你不知道誰是壞人。聽大家說話，找出壞人！", x: "You don't know who is evil. Listen carefully and find them!" },
    assassin: { s: 0, n: "刺客", e: "Assassin", d: "讓任務失敗。要是好人贏了三次，你可以猜誰是梅林，猜對就贏！", x: "Make quests fail. If the good side wins three, guess who Merlin is to win!" },
    morgana:  { s: 0, n: "莫甘娜", e: "Morgana", d: "你假裝是梅林，騙派西維爾。", x: "You pretend to be Merlin to trick Percival." },
    mordred:  { s: 0, n: "莫德雷德", e: "Mordred", d: "你是壞人，梅林看不到你。", x: "You are evil, and Merlin can't see you." },
    oberon:   { s: 0, n: "奧伯倫", e: "Oberon", d: "你是壞人，可是你和其他壞人互相不認識。", x: "You are evil, but you and the other evil players don't know each other." },
    minion:   { s: 0, n: "壞人", e: "Minion", d: "假裝是好人，讓任務失敗！", x: "Pretend to be good and make quests fail!" }
  };
  function face(id, i){ return ART[id] ? '<img src="avalon/' + id + (id === "good" && i % 2 ? "2" : "") + '.jpg" alt="" draggable="false">' : ''; }
  // 討論用的句子 [詞語, 拼音, 英文]；＿ 是要自己填的地方
  var SAY = {
    1: [["我是好人。", "wǒ shì hǎo rén", "I am good."], ["我覺得＿是壞人。", "wǒ jué de ＿ shì huài rén", "I think ___ is evil."], ["我相信＿。", "wǒ xiāng xìn ＿", "I trust ___."], ["我不相信＿。", "wǒ bù xiāng xìn ＿", "I don't trust ___."], ["你為什麼選＿？", "nǐ wèi shén me xuǎn ＿", "Why did you choose ___?"], ["請選我！", "qǐng xuǎn wǒ", "Please choose me!"], ["我同意。", "wǒ tóng yì", "I agree."], ["我不同意。", "wǒ bù tóng yì", "I disagree."]],
    2: [["我覺得＿是壞人，因為＿。", "wǒ jué de ＿ shì huài rén yīn wèi ＿", "I think ___ is evil because ___."], ["我建議選＿跟＿。", "wǒ jiàn yì xuǎn ＿ gēn ＿", "I suggest choosing ___ and ___."], ["如果＿去，任務可能會失敗。", "rú guǒ ＿ qù rèn wù kě néng huì shī bài", "If ___ goes, the quest might fail."], ["你剛剛為什麼投反對？", "nǐ gāng gāng wèi shén me tóu fǎn duì", "Why did you just vote no?"], ["雖然＿說自己是好人，但是我不相信。", "suī rán ＿ shuō zì jǐ shì hǎo rén dàn shì wǒ bù xiāng xìn", "___ says they are good, but I don't believe it."], ["上次＿也在，任務就失敗了。", "shàng cì ＿ yě zài rèn wù jiù shī bài le", "___ was there last time, and the quest failed."]]
  };
  function conf(c){ c = c || {}; return { roles: c.roles === "pm" || c.roles === "all" ? c.roles : "base", tables: c.tables === "grp" ? "grp" : Number(c.tables) || 0, talk: c.talk == null ? 120 : Number(c.talk), say: c.say == null ? 3 : Number(c.say) }; }
  function summary(c){ c = conf(c); return "阿瓦隆 Avalon・" + (c.roles === "base" ? "基本角色 Basic roles" : c.roles === "pm" ? "加派西維爾、莫甘娜 + Percival & Morgana" : "全部角色 All roles") + "・" + (c.talk ? "討論 " + c.talk + " 秒 sec" : "討論不限時 No time limit"); }

  // ---------- 規則 ----------
  function rolesFor(n, mode){   // 這一桌有哪些角色
    var ev = ["assassin"], gd = ["merlin"], e = EVIL[n];
    if(mode !== "base"){ gd.push("percival"); ev.push("morgana"); }
    if(mode === "all" && e >= 3) ev.push("mordred");
    if(mode === "all" && e >= 4) ev.push("oberon");
    while(ev.length < e) ev.push("minion"); while(gd.length < n - e) gd.push("good");
    return gd.concat(ev);
  }
  function deal(n, mode, bots){   // 有兩個以上真人時，好人和壞人都至少有一個真人
    var rs = rolesFor(n, mode), out, hu = n - Object.keys(bots || {}).length, k = 0;
    do{ out = MG.shuffle(rs); var g = 0, e = 0; out.forEach(function(r, i){ if(!(bots || {})[i]){ if(R[r].s) g++; else e++; } }); }while(hu > 1 && (!g || !e) && k++ < 200);
    return out;
  }
  function sees(roles, i){
    var me = roles[i], o = {};
    roles.forEach(function(r, j){
      if(i === j) return;
      if(me === "merlin" && !R[r].s && r !== "mordred") o[j] = "evil";
      else if(me === "percival" && (r === "merlin" || r === "morgana")) o[j] = "mer";
      else if(!R[me].s && me !== "oberon" && !R[r].s && r !== "oberon") o[j] = "evil";
    });
    return o;
  }
  function need(n, q){ return n >= 7 && q === 3 ? 2 : 1; }   // 幾張失敗才算任務失敗
  // 分桌：回傳每一桌的位子 [[uid,uid],…]；0＝自動（8 個人左右一桌）
  function seatPlan(uids, tables){
    var n = uids.length, k = Math.max(1, Math.min(tables || (n <= 10 ? 1 : Math.ceil(n / 8)), Math.max(1, n))), ts = [], i;
    for(i = 0; i < k; i++) ts.push([]); uids.forEach(function(u, j){ ts[j % k].push(u); });
    return ts.map(seats);
  }
  function seats(us){ var m = us.length <= 10 ? us.length : Math.max(5, Math.min(10, Math.ceil(us.length / 2))), s = []; us.forEach(function(u, j){ if(j < m) s.push([u]); else s[j % m].push(u); }); return s; }

  // =====================================================================
  // 老師：裁判＋投影畫面（不會顯示誰是什麼身分）
  // =====================================================================
  function host(box, api){
    var fb = api.fb || MG.fb, now = fb.now, C = conf(api.cfg().avalon), st0 = api.state(), g = st0.round || 1, base = api.base + "/avalon";
    var T = {}, S = {}, W = {}, stopped = false, tmr = null, last = "", off = MG.Stage.on("avalon");   // T 公開、S 祕密 { roles, seats:[[uid]], act:{位子:值}, bot }、W uid→桌.位子
    function here(){ var ps = api.players(); return Object.keys(ps).filter(function(u){ return ps[u] && !ps[u].kicked && ps[u].name; }).sort(function(a, b){ return (ps[a].at || 0) - (ps[b].at || 0) || (a < b ? -1 : 1); }); }
    function nameOf(us){ var ps = api.players(); return us.map(function(u){ return (ps[u] || {}).name || "?"; }).join("＋"); }
    function hist(){ return JSON.stringify({ g: g, T: T, S: S, W: W }); }
    function save(ids, more){ var up = more || {}; ids.forEach(function(id){ up["t/" + id] = T[id]; }); up.h = hist(); fb.update(base, up).catch(function(){}); draw(); }
    function secret(id, i){ return { g: g, p: i, r: S[id].roles[i], see: sees(S[id].roles, i) }; }
    function start(){
      var us = MG.shuffle(here()), plan, up = {}, left;
      if(!us.length) return;
      if(C.tables === "grp" && st0.groupsOn){
        plan = Object.keys(st0.gn || {}).map(function(x){ return us.filter(function(u){ return (st0.pg || {})[u] === x; }); }); left = us.filter(function(u){ return !(st0.gn || {})[(st0.pg || {})[u]]; });
        left.forEach(function(u){ plan.slice().sort(function(a, b){ return a.length - b.length; })[0].push(u); }); plan = plan.filter(function(p){ return p.length; }).map(seats);
      } else plan = seatPlan(us, C.tables === "grp" ? 0 : C.tables);
      T = {}; S = {}; W = {};
      plan.forEach(function(ss, k){ var id = "t" + (k + 1); open(id, ss, up); });
      Object.keys(T).forEach(function(id){ T[id].tb = plan.length; });
      up.w = W; up.s = {}; Object.keys(W).forEach(function(u){ var a = W[u].split("."); up.s[u] = secret(a[0], Number(a[1].slice(1))); });
      save(Object.keys(T), up);
    }
    function open(id, ss){
      var bt = {}, nm = ss.map(nameOf), b = 0; ss = ss.map(function(x){ return x.slice(); });
      while(ss.length < 5){ bt[ss.length] = 1; ss.push([]); nm.push("電腦" + (++b)); }
      var n = ss.length; S[id] = { roles: deal(n, C.roles, bt), seats: ss, act: {}, bad: {} };
      ss.forEach(function(us, i){ us.forEach(function(u){ W[u] = id + ".s" + i; }); });
      T[id] = { g: g, id: id, n: n, nm: nm, bt: bt, ph: "", pc: 0, at: 0, end: 0, q: 0, rj: 0, ld: Math.floor(Math.random() * n), tm: [], dn: {}, vt: null, ok: 0, qr: [], hs: [], win: "", why: "", tg: null, rl: null, tb: 1 };
      go(id, "role", ROLE_S);
    }
    function go(id, ph, sec){ var t = T[id]; t.ph = ph; t.pc++; t.at = Math.max(now(), st0.startAt || 0); t.end = sec ? t.at + sec * 1000 : 0; t.dn = {}; S[id].act = {}; S[id].bot = {}; }
    function acts(id){   // 收學生的動作：一個位子有好幾個人時，用最後按的那個
      var t = T[id], s = S[id], sc = api.scores(), ch = false;
      s.seats.forEach(function(us, i){
        var a = null; us.forEach(function(u){ var v = sc[u]; v = v && v.r === g && v.a; if(v && v.p === t.pc && (!a || (v.at || 0) > (a.at || 0))) a = v; });
        if(!a) return; var js = JSON.stringify([a.k, a.v]); if((s.act[i] || {}).js === js) return; s.act[i] = { k: a.k, v: a.v, js: js }; ch = true;
      });
      return ch;
    }
    function okTeam(t, v){ var n = SIZE[t.n][t.q], seen = {}; v = Array.isArray(v) ? v : Object.keys(v || {}).map(function(k){ return v[k]; }); v = v.map(Number).filter(function(x){ if(!(x >= 0 && x < t.n) || seen[x]) return false; seen[x] = 1; return true; }); return v.slice(0, n); }
    // ---------- 電腦玩家 ----------
    function sus(id, i){ var s = S[id], t = T[id], o = []; for(var j = 0; j < t.n; j++) o[j] = (s.bad[j] || 0) + Math.random() * 0.6 + (s.roles[i] === "merlin" && sees(s.roles, i)[j] ? 1.5 : 0) - (j === i ? 9 : 0); return o; }
    function botTeam(id, i){
      var t = T[id], s = S[id], n = SIZE[t.n][t.q], x = sus(id, i), l = []; for(var j = 0; j < t.n; j++) l.push(j);
      if(!R[s.roles[i]].s) l.forEach(function(j){ if(j !== i && !R[s.roles[j]].s) x[j] += 1; });   // 壞人隊長：自己去就好，不要兩個壞人一起
      return l.sort(function(a, b){ return x[a] - x[b]; }).slice(0, n);
    }
    function botVote(id, i){
      var t = T[id], s = S[id], r = s.roles[i], evil = t.tm.some(function(j){ return !R[s.roles[j]].s; }); if(t.rj >= 4) return R[r].s ? 1 : evil ? 1 : 0;
      if(!R[r].s) return evil ? 1 : Math.random() < 0.45 ? 1 : 0;
      if(r === "merlin" && evil) return Math.random() < 0.25 ? 1 : 0;
      var b = t.tm.reduce(function(a, j){ return a + (j === i ? 0 : s.bad[j] || 0); }, 0); return Math.random() < (b > 0.9 ? 0.2 : t.tm.indexOf(i) >= 0 ? 0.92 : 0.68) ? 1 : 0;
    }
    function botQuest(id, i){ var t = T[id], s = S[id]; if(R[s.roles[i]].s) return 1; var f = t.qr.filter(function(x){ return !x.w; }).length, w = t.qr.length - f; return Math.random() < (f === 2 || w === 2 ? 1 : t.q === 0 ? 0.45 : 0.75) ? 0 : 1; }
    function botKill(id){ var s = S[id], c = []; s.roles.forEach(function(r, j){ if(R[r].s) c.push(j); }); return c[Math.floor(Math.random() * c.length)]; }
    function bots(id){   // 電腦過一兩秒才動作
      var t = T[id], s = S[id], ch = false; s.bot = s.bot || {};
      Object.keys(t.bt || {}).forEach(function(k){
        var i = Number(k); if(s.act[i]) return; if(!s.bot[i]) s.bot[i] = t.at + 1500 + Math.random() * 3500; if(now() < s.bot[i]) return; var a = null;
        if(t.ph === "role") a = { k: "ok" };
        else if(t.ph === "team" && t.ld === i){
          if(!t.tm.length){ t.tm = botTeam(id, i); s.bot[i] = now() + Math.min(20000, (C.talk || 40) * 400); ch = true; return; }   // 先提出名單，留時間給大家討論
          a = { k: "go", v: t.tm };
        }
        else if(t.ph === "vote") a = { k: "v", v: botVote(id, i) };
        else if(t.ph === "quest" && t.tm.indexOf(i) >= 0) a = { k: "c", v: botQuest(id, i) };
        else if(t.ph === "kill" && s.roles[i] === "assassin") a = { k: "x", v: botKill(id) };
        if(a){ s.act[i] = a; ch = true; }
      });
      return ch;
    }
    // ---------- 進行 ----------
    function step(id, force){   // 有改變就回傳 true
      var t = T[id], s = S[id], ch = false, i, out = force || (t.end && now() > t.end + 800), n = t.n, a; if(t.ph === "end" || now() < t.at) return false;
      if(acts(id)) ch = true; if(bots(id)) ch = true;
      if(t.ph === "role"){ for(i = 0; i < n; i++) if(s.act[i] && !t.dn[i]) { t.dn[i] = 1; ch = true; } if(out || Object.keys(t.dn).length === n){ go(id, "team", C.talk); return true; } }
      else if(t.ph === "team"){
        a = s.act[t.ld]; if(a && a.v != null){ var tm = okTeam(t, a.v); if(tm.join() !== t.tm.join()){ t.tm = tm; ch = true; } } else if(a && a.k === "dr" && t.tm.length){ t.tm = []; ch = true; }
        if((a && a.k === "go" && t.tm.length === SIZE[n][t.q]) || out){
          if(t.tm.length < SIZE[n][t.q]) botTeam(id, t.ld).concat(MG.shuffle(t.nm.map(function(_, j){ return j; }))).forEach(function(j){ if(t.tm.length < SIZE[n][t.q] && t.tm.indexOf(j) < 0) t.tm.push(j); });
          go(id, "vote", VOTE_S); return true;
        }
      }
      else if(t.ph === "vote"){
        for(i = 0; i < n; i++) if(s.act[i] && s.act[i].k === "v" && !t.dn[i]){ t.dn[i] = 1; ch = true; }
        if(out || Object.keys(t.dn).length === n){
          var v = {}, y = 0; for(i = 0; i < n; i++){ v[i] = s.act[i] && s.act[i].k === "v" ? (s.act[i].v ? 1 : 0) : 1; y += v[i]; }   // 時間到還沒投：算同意
          t.vt = v; t.ok = y * 2 > n ? 1 : 0; t.hs.push({ q: t.q, ld: t.ld, tm: t.tm.slice(), v: v, ok: t.ok }); if(!t.ok) t.rj++; go(id, "vres", VRES_S); return true;
        }
      }
      else if(t.ph === "vres"){ if(out){ if(t.ok) go(id, "quest", QUEST_S); else if(t.rj >= 5) finish(id, "evil", "rj"); else nextTeam(id); return true; } }
      else if(t.ph === "quest"){
        t.tm.forEach(function(j){ if(s.act[j] && s.act[j].k === "c" && !t.dn[j]){ t.dn[j] = 1; ch = true; } });
        if(out || Object.keys(t.dn).length === t.tm.length){
          var f = 0; t.tm.forEach(function(j){ var x = s.act[j]; if(x && x.k === "c" && !x.v && !R[s.roles[j]].s) f++; });   // 好人只能出成功
          var w = f < need(n, t.q) ? 1 : 0; t.qr.push({ w: w, f: f, tm: t.tm.slice() }); if(f) t.tm.forEach(function(j){ s.bad[j] = (s.bad[j] || 0) + f / t.tm.length * 2; }); go(id, "qres", QRES_S); return true;
        }
      }
      else if(t.ph === "qres"){
        if(out){
          var good = t.qr.filter(function(x){ return x.w; }).length;
          if(good >= 3){ t.rl = {}; s.roles.forEach(function(r, j){ if(!R[r].s) t.rl[j] = r; }); go(id, "kill", KILL_S); }
          else if(t.qr.length - good >= 3) finish(id, "evil", "quest");
          else { t.q++; t.rj = 0; nextTeam(id); }
          return true;
        }
      }
      else if(t.ph === "kill"){
        a = s.act[s.roles.indexOf("assassin")];
        if((a && a.k === "x") || out){ var tg = a && a.k === "x" ? Number(a.v) : botKill(id); if(!(tg >= 0 && tg < n) || !R[s.roles[tg]].s) tg = botKill(id); t.tg = tg; finish(id, s.roles[tg] === "merlin" ? "evil" : "good", "kill"); return true; }
      }
      return ch;
    }
    function nextTeam(id){ var t = T[id]; t.ld = (t.ld + 1) % t.n; t.tm = []; t.vt = null; t.ok = 0; go(id, "team", C.talk); }
    function finish(id, win, why){ var t = T[id]; t.win = win; t.why = why; t.rl = {}; S[id].roles.forEach(function(r, j){ t.rl[j] = r; }); go(id, "end", 0); if(api.onScores) setTimeout(function(){ if(!stopped) api.onScores(); }, 0); }
    // 老師的畫面停過：輪到的人不要馬上被算逾時，至少再給 15 秒（同一步只給一次）
    function wake(){ Object.keys(T).forEach(function(id){ var t = T[id], k = [t.ph, t.q, t.rj, t.ld].join(); if(/^(role|team|vote|quest|kill)$/.test(t.ph) && t.end && t.end < now() + 15000 && t.wk !== k){ t.wk = k; t.end = now() + 15000; } }); save(Object.keys(T)); }
    function tick(gap){ if(stopped) return; if(gap) wake(); var ch = Object.keys(T).filter(function(id){ return step(id); }); if(ch.length) save(ch); else draw(); }
    // 晚到的人：先坐電腦的位子，沒有的話跟人最少的位子共用一個身分
    function late(){
      var ps = here(), up = {}, ids = [];
      ps.forEach(function(u){
        if(W[u]) return; var best = null;
        Object.keys(T).forEach(function(id){ if(T[id].ph === "end") return; S[id].seats.forEach(function(us, i){ var sc = us.length * 100 + S[id].seats.reduce(function(a, x){ return a + x.length; }, 0); if(!best || sc < best.sc) best = { id: id, i: i, sc: sc }; }); });
        if(!best) return; var s = S[best.id], t = T[best.id]; s.seats[best.i].push(u); if(t.bt && t.bt[best.i]) delete t.bt[best.i]; t.nm[best.i] = nameOf(s.seats[best.i]); W[u] = best.id + ".s" + best.i; up["w/" + u] = W[u]; up["s/" + u] = secret(best.id, best.i); if(ids.indexOf(best.id) < 0) ids.push(best.id);
      });
      if(ids.length) save(ids, up);
    }
    function draw(){
      var ids = Object.keys(T), all = ids.length && ids.every(function(id){ return T[id].ph === "end"; });
      var html = '<div class="av-host' + (ids.length > 1 ? " many" : "") + '">' + (all ? '<div class="av-all"><b>全部結束了！</b><button type="button" class="mg-btn big primary" data-av="fin">結束這一局</button></div>' : '') + (ids.length ? '<div class="av-tbs">' + ids.map(function(id, k){
        var t = T[id]; return '<section class="av-tb"><div class="av-th">' + (ids.length > 1 ? '<h3>第 ' + (k + 1) + ' 桌<span class="tb-e"> Table ' + (k + 1) + '</span>' + '</h3>' : '') + '<span class="cd" data-cd="' + id + '"></span>' + (t.ph === "end" ? '' : '<button type="button" class="mg-btn sm" data-av="more" data-t="' + id + '">＋30 秒</button><button type="button" class="mg-btn sm" data-av="skip" data-t="' + id + '">直接下一步</button>') + '</div>' + track(t) + '<div class="av-msg">' + msg(t) + '</div>' + ring(t, {}) + log(t) + '</section>'; }).join("") + '</div>' : '<p class="note" style="text-align:center;">等學生加入…</p>') + '</div>';
      if(html !== last || MG.Table.hostOld()){ var op = MG.$$("details[open]", box).map(function(d){ return d.dataset.k; }); last = html; MG.Table.hostFit(box, ids.length, "avalon" + g + (all ? "e" : ""), function(){ return html; }, false); MG.$$("details", box).forEach(function(d){ if(op.indexOf(d.dataset.k) >= 0) d.open = true; }); }
      ids.forEach(function(id){ var e = box.querySelector('[data-cd="' + id + '"]'); if(e) e.textContent = left(T[id], now()); });
    }
    box.onclick = function(e){
      var b = e.target.closest("[data-av]"); if(!b) return; var id = b.dataset.t, t = T[id];
      if(b.dataset.av === "fin"){ api.endRound(); return; } if(!t) return;
      if(b.dataset.av === "more"){ if(t.end){ t.end = Math.max(t.end, now()) + 30000; save([id]); } else MG.toast("這一步沒有限時"); return; }
      if(step(id, true)) save([id]);
    };
    fb.get(base + "/h").then(function(h){
      if(stopped) return; var o = null; try{ o = JSON.parse(h || "null"); }catch(e){}
      if(o && o.g === g){ T = o.T; S = o.S; W = o.W; late(); wake(); } else start();
      tmr = MG.beat(tick, 300); draw();
    });
    return {
      update: function(){ if(stopped) return; if(!Object.keys(T).length){ if(tmr) start(); return; } late(); },
      faces: function(){ var o = {}; here().forEach(function(u){ var a = (W[u] || "").split("."), t = T[a[0]], r = t && t.ph === "end" ? S[a[0]].roles[Number(a[1].slice(1))] : ""; if(r && ART[r]) o[u] = '<span class="sa">' + face(r, Number(a[1].slice(1))) + '</span>'; }); return o; },
      boards: function(compute, players, scoring){
        var fake = {}; here().forEach(function(u){ var a = (W[u] || "").split("."), t = T[a[0]], r = t && t.ph === "end" ? S[a[0]].roles[Number(a[1].slice(1))] : "", w = r && (R[r].s ? "good" : "evil") === t.win; fake[u] = { r: g, s: w ? 100 : 0, c: 0, w: 0, n: 0, j: r ? R[r].n + "・" + (w ? "贏" : "輸") : "" }; });
        var B = compute(players, fake, Object.assign({}, st0, { groupsOn: false }), scoring); B.ind.forEach(function(x){ if((fake[x.uid] || {}).j) x.j = fake[x.uid].j; }); return B;
      },
      stop: function(){ stopped = true; off(); if(tmr) tmr(); box.onclick = null; }
    };
  }

  // =====================================================================
  // 老師和學生共用的畫面
  // =====================================================================
  function left(t, n){ if(!t.end) return ""; return String(Math.max(0, Math.ceil((t.end - n) / 1000))); }
  function fix(t){ if(!t) return t; ["tm", "qr", "hs", "nm"].forEach(function(k){ t[k] = Array.isArray(t[k]) ? t[k] : Object.keys(t[k] || {}).map(function(x){ return t[k][x]; }); }); ["bt", "dn"].forEach(function(k){ t[k] = t[k] || {}; }); t.hs.forEach(function(h){ h.tm = h.tm || []; }); return t; }
  function at(o, i){ return o ? o[i] : undefined; }   // 資料庫會把 {0:…,1:…} 變成陣列，兩種都能讀
  function nm(t, i){ return '<b>' + esc(t.nm[i] || "") + '</b>'; }
  function track(t){
    return '<div class="av-tr">' + SIZE[t.n].map(function(k, q){ var r = t.qr[q]; return '<div class="q' + (r ? (r.w ? " ok" : " no") : q === t.q && t.ph !== "end" ? " cur" : "") + '"><i>' + (r ? "" : k) + '</i><small>' + (r ? (r.f ? r.f + " 張失敗<br>" + r.f + " fail" : "成功<br>Success") : k + " 人" + (need(t.n, q) > 1 ? "<br>要 2 張失敗" : "")) + '</small></div>'; }).join("") + '</div>' +
      (t.rj && t.ph !== "end" ? '<div class="av-rj">連續 ' + t.rj + ' 次沒通過，5 次壞人就贏了 ' + t.rj + '/5 teams rejected</div>' : '');
  }
  function msg(t){
    var n = SIZE[t.n][t.q], L = nm(t, t.ld);
    if(t.ph === "role") return '<h2>看自己的身分<span class="en">Look at your role. Keep it secret!</span></h2>';
    if(t.ph === "team") return '<h2>隊長 ' + L + ' 選 ' + n + ' 個人出任務<span class="en">The leader chooses ' + n + ' people. Everyone, discuss!</span></h2>';
    if(t.ph === "vote") return '<h2>同意這一隊嗎？<span class="en">Do you agree with this team?</span></h2>';
    if(t.ph === "vres") return '<h2 class="' + (t.ok ? "ok" : "no") + '">' + (t.ok ? "通過了！出發！<span class=\"en\">Approved! Off they go!</span>" : "沒通過，換下一位隊長<span class=\"en\">Rejected. Next leader!</span>") + '</h2>';
    if(t.ph === "quest") return '<h2>出任務中…<span class="en">The team is on the quest…</span></h2>';
    if(t.ph === "qres"){ var r = t.qr[t.qr.length - 1] || {}, f = r.f || 0; return '<h2 class="' + (r.w ? "ok" : "no") + '">' + (r.w ? "任務成功！" : "任務失敗！") + '<span class="en">' + (r.w ? "Quest succeeded!" : "Quest failed!") + '</span></h2><p>' + (f ? '有 ' + f + ' 張「失敗」' + (r.w ? '，這次要 2 張才算失敗' : '') + ' ' + f + ' fail card' + (f > 1 ? 's' : '') + (r.w ? ' (2 needed)' : '') : '沒有人出「失敗」 No fail cards') + '</p>'; }
    if(t.ph === "kill") return '<h2 class="no">好人完成三次任務了！刺客，誰是梅林？<span class="en">Three quests succeeded! Assassin, who is Merlin?</span></h2>';
    if(t.ph === "end") return '<h2 class="' + (t.win === "good" ? "ok" : "no") + '">' + (t.win === "good" ? "好人贏了！" : "壞人贏了！") + '<span class="en">' + (t.win === "good" ? "The good side wins!" : "The evil side wins!") + '</span></h2><p>' + (t.why === "kill" ? "刺客選了 " + nm(t, t.tg) + (t.win === "evil" ? "，真的是梅林！ They found Merlin!" : "，不是梅林！ Not Merlin!") : t.why === "rj" ? "連續五次投票沒通過。 Five teams were rejected in a row." : "三次任務失敗。 Three quests failed.") + '</p>';
    return "";
  }
  // 大家的位子；o.pick 是可以點的時候選了哪些，o.my 自己的位子
  function ring(t, o){
    var tap = !!o.pick, done = t.ph === "role" || t.ph === "vote" || t.ph === "quest";
    return '<div class="av-st">' + t.nm.map(function(x, i){
      var lg = /[^\s\u3400-\u9fff]{10}/.test(x) || /^.{15}/.test(x);   // 很長的名字字小一點，不要斷在單字中間
      var on = (tap ? o.pick : t.tm).indexOf(i) >= 0 && (tap || (t.ph !== "end" && t.ph !== "kill")), v = t.ph === "vres" ? at(t.vt, i) : null, r = at(t.rl, i), tag = tap ? "button" : "div";
      return '<' + tag + (tap ? ' type="button" data-p="' + i + '"' + (o.no && o.no[i] ? " disabled" : "") : "") + ' class="av-p' + (on ? " on" : "") + (i === o.my ? " me" : "") + (v === 1 ? " yes" : v === 0 ? " nay" : "") + (r ? (R[r].s ? " gd" : " ev") : "") + '">' + (i === t.ld && t.ph !== "end" && t.ph !== "kill" ? '<em>' + MG.Stage.ic("crown") + '隊長</em>' : '') + (r && t.ph === "end" ? '<span class="fc">' + face(r, i) + '</span>' : '') + '<b' + (lg ? ' class="lg"' : '') + '>' + (at(t.bt, i) ? MG.Stage.ic("bot") : "") + esc(x) + '</b>' +
        '<small>' + (r ? (t.ph === "end" ? R[r].n + " " + R[r].e : "壞人 Evil") : v != null ? (v ? MG.Stage.ic("yes") + "同意 Yes" : MG.Stage.ic("no") + "反對 No") : done && at(t.dn, i) ? "好了 Done" : on ? MG.Stage.ic("team") + "出任務 Team" : i === o.my ? "你 You" : "") + '</small></' + tag + '>';
    }).join("") + '</div>';
  }
  function log(t){ return t.hs.length ? '<details class="av-log" data-k="log' + t.id + '"><summary>投票紀錄 Vote history</summary><div>' + logs(t) + '</div></details>' : ""; }
  function logs(t){
    function nn(x){ return '<span class="av-nm">' + esc(x) + '</span>'; }
    return t.hs.map(function(h){ var y = [], n = []; t.nm.forEach(function(x, i){ (at(h.v, i) ? y : n).push(nn(x)); }); return '<p><b>任務 Quest ' + (h.q + 1) + '</b>　隊長 Leader ' + nn(t.nm[h.ld]) + '<br>隊伍 Team：' + h.tm.map(function(i){ return nn(t.nm[i]); }).join("、") + '　<b>' + (h.ok ? "通過 Approved" : "沒通過 Rejected") + '</b><br><span class="y">同意 Yes：' + (y.join("、") || "沒有人 No one") + '</span><br><span class="n">反對 No：' + (n.join("、") || "沒有人 No one") + '</span></p>'; }).join("");
  }

  // =====================================================================
  // 學生
  // =====================================================================
  // 換階段的橫幅和音效
  function stageFx(t, lead, on){
    var S = MG.Stage, w; if(t.ph === "qres"){ w = (t.qr[t.qr.length - 1] || {}).w; S.banner(w ? "任務成功" : "任務失敗", w ? "Quest succeeded" : "Quest failed", w ? "" : "bad"); S.fx(w ? "heal" : "dead"); }
    else if(t.ph === "team" && lead){ S.banner("你是隊長", "You are the leader", "mine"); S.fx("turn"); } else if(t.ph === "quest"){ if(on) S.banner("出任務", "You are on the quest", "mine"); S.fx("war"); }
    else if(t.ph === "kill"){ S.banner("刺客出手", "The Assassin strikes", "bad"); S.fx("thunder"); } else if(t.ph === "end") S.fx("gong"); else if(t.ph === "vres") S.fx(t.ok ? "magic" : "hurt"); else S.fx("card");
  }
  function student(root, api){
    var fb = api.fb || MG.fb, now = fb.now, C = conf(api.cfg.avalon), g = api.round, base = api.base + "/avalon", uid = api.uid;
    var t = null, me = null, tid = "", A = null, pick = [], pc = -1, unsub = [], offT = null, stopped = false, tmr = null, dr = null, saw = false, off = MG.Stage.on("avalon");
    var dlg = null, press = 0, late = false, last = "", rz = null;
    root.innerHTML = '<div class="av-stu"><div class="av-c"><div class="mg-loading">準備中… Getting ready…</div></div></div><div class="av-hold" hidden></div>';
    var el = root.querySelector(".av-c"), hold = root.querySelector(".av-hold"), X = { el: el, t: { nm: [] } }, F = MG.Feel && MG.Feel.fitter ? MG.Feel.fitter(el.parentNode, X, "avalon") : null, goal = MG.Guide.strip("avalon"); window.scrollTo(0, 0);
    if(api.init && api.init.a) A = api.init.a;
    function act(k, v){ A = { p: t.pc, k: k, v: v === undefined ? 1 : v, at: now() }; api.writeScore({ s: 0, c: 0, w: 0, rt: 0, n: 0, a: A }); }
    function did(){ return A && t && A.p === t.pc ? A : null; }
    function good(){ return me && R[me.r].s; }
    // 一個畫面放不下就整個縮小一點（跟其他桌遊一樣）；第一次玩的說明還在的時候不縮，往下捲看得到
    function none(){} function refit(){ if(stopped || !F || !t) return; X.t.nm = t.nm; X.t.res = !!(goal && t.ph === "role"); F.run(none); F.run(none); }
    function onSize(){ clearTimeout(rz); rz = setTimeout(refit, 120); }
    window.addEventListener("resize", onSize); window.addEventListener("orientationchange", onSize); if(document.fonts && document.fonts.ready) document.fonts.ready.then(refit);
    function h2(z, e, c){ return '<h2' + (c ? ' class="' + c + '"' : '') + '>' + z + '<span class="en">' + e + '</span></h2>'; }
    function ask(z, e){ return '<div class="av-ask"><b>' + z + '</b><span>' + e + '</span></div>'; }
    function note(z, e){ return '<p class="note av-ct">' + z + '<span class="en">' + e + '</span></p>'; }
    function two(a, b, v){   // 兩張大按鈕：同意／反對、成功／失敗
      function one(x, c){ return '<button type="button" class="' + c + (v === (c === "yes") ? " on" : "") + '" data-a="' + x[0] + '">' + MG.Stage.ic(x[1]) + '<span class="tx"><b>' + x[2] + '</b><span>' + x[3] + '</span></span></button>'; }
      return '<div class="av-2' + (v === undefined ? "" : " did") + '">' + one(a, "yes") + one(b, "nay") + '</div>';
    }
    function top(){
      var z = [], e = [], id = t.id.slice(1); if(t.tb > 1){ z.push("第 " + id + " 桌"); e.push("Table " + id); } if(t.ph !== "role" && t.ph !== "end" && t.ph !== "kill"){ z.push("任務 " + (t.q + 1) + "/5"); e.push("Quest " + (t.q + 1) + " of 5"); }
      return '<div class="av-top"><button type="button" class="mg-btn sm" data-a="rules">規則 Rules</button>' + (t.hs.length ? '<button type="button" class="mg-btn sm" data-a="log">紀錄 Votes</button>' : '') + '<span class="rn">' + z.join("・") + (e.length ? '<small>' + e.join(" · ") + '</small>' : '') + '</span><span class="cd" id="av-cd"></span></div>';
    }
    function bot(){ return '<div class="av-bot"><button type="button" class="av-peek" data-hold="1"><b>按住看身分</b><span>Hold to see your role</span></button>' + (C.say ? '<button type="button" class="av-sayb" data-a="say"><b>可以這樣說</b><span>You can say…</span></button>' : '') + '</div>'; }
    function ready(){
      var k = 0, s = t.nm.map(function(x, i){ var r = at(t.dn, i) || at(t.bt, i); if(r) k++; return '<span' + (r ? ' class="on"' : '') + '>' + esc(x) + '</span>'; }).join("");
      return '<div class="av-rd"><p>準備好了 Ready <b>' + k + '/' + t.n + '</b></p><div>' + s + '</div></div>';
    }
    function roleHtml(){
      var r = R[me.r], ks = Object.keys(me.see || {}).filter(function(i){ return me.see[i]; }), mates = ks.map(function(i){ return '<span>' + esc(t.nm[i]) + '</span>'; }).join("");
      return '<div class="av-role ' + (r.s ? "gd" : "ev") + '"><span class="fc">' + face(me.r, me.p) + '</span><div class="av-bd"><h2>' + r.n + '<span class="en">' + r.e + '</span></h2><div class="sd">' + (r.s ? "你是好人 You are GOOD" : "你是壞人 You are EVIL") + '</div><p>' + r.d + '<span class="en">' + r.x + '</span></p>' + (mates ? '<div class="see"><small>' + (me.r === "merlin" ? "這些人是壞人 These people are evil" : me.r === "percival" ? "梅林是其中一個 One of them is Merlin" : "你的同伴 Your evil teammates") + '</small>' + mates + '</div>' : '') + '</div></div>';
    }
    // 規則、投票紀錄、可以這樣說：打開來看，換階段的時候自動關掉
    function shut(){ var d = dlg; dlg = null; if(d) try{ d.close(); }catch(e){} }
    function open(z, e, h){ shut(); var d = MG.dialog('<div class="av-dh"><h3>' + z + ' <small>' + e + '</small></h3><button type="button" class="mg-btn sm" data-close>關閉 Close</button></div>' + h, { onClose: function(){ if(dlg === d) dlg = null; } }); dlg = d; d.scrollTop = 0; return d; }
    function rules(){
      var c = {}, l = []; rolesFor(t.n, C.roles).forEach(function(r){ if(!c[r]){ c[r] = 0; l.push(r); } c[r]++; });
      open("規則", "Rules", '<div class="how">' + MG.Guide.html("avalon") + '</div><h4>這一桌的角色 <small>Roles at this table</small></h4>' + l.map(function(r){ return '<div class="av-ro ' + (R[r].s ? "gd" : "ev") + '">' + face(r, 0) + '<p><b>' + R[r].n + ' <small>' + R[r].e + '</small>' + (c[r] > 1 ? ' × ' + c[r] : '') + '</b>' + R[r].d + '<small>' + R[r].x + '</small></p></div>'; }).join(""));
    }
    function sayDlg(){
      var l = (C.say & 1 ? SAY[1] : []).concat(C.say & 2 ? SAY[2] : []), ph = api.cfg.phon || "zy";
      var d = open("可以這樣說", "You can say…", '<p class="note">點句子聽發音 Tap a sentence to hear it</p><div class="av-say">' + l.map(function(x, i){
        var py = x[1].split("＿").map(function(s){ s = s.trim(); var z = s ? MG.zyFromPy(s) : ""; z = z.split(" ").map(function(y){ return "<s>" + y + "</s>"; }).join(" "); return !s ? "" : ph === "py" ? s : ph === "both" ? z + "　" + s : z; }).join(" ＿＿ ");
        return '<button type="button" data-say="' + i + '"><b>' + x[0].replace(/＿/g, "＿＿") + '</b><i>' + py + '</i><small>' + x[2] + '</small></button>'; }).join("") + '</div>');
      d.addEventListener("click", function(e){ var b = e.target.closest && e.target.closest("[data-say]"), x = b && l[Number(b.dataset.say)]; if(x) try{ MG.speak(x[0].replace(/＿/g, "，"), {}); }catch(er){} });
    }
    function busy(){ return press && (hold.hidden ? Date.now() - press < 900 : t.pc === pc); }
    function render(){
      if(stopped || !t || !me || t.g !== g || me.g !== g) return;
      if(busy()){ late = true; return; }   // 手指還按著就先不換畫面，不然按鈕會按不到、身分牌會卡住
      late = false;
      var my = me.p, d = did(), n = SIZE[t.n][t.q], lead = t.ld === my, on = t.tm.indexOf(my) >= 0, ph = t.ph, m = msg(t), q = "", st = ring(t, { my: my }), a = "", h;
      if(pc !== t.pc){ if(pc >= 0) stageFx(t, lead, on); pc = t.pc; pick = ph === "team" && lead && d && Array.isArray(d.v) ? d.v.slice() : []; if(!hold.hidden){ hold.hidden = true; hold.innerHTML = ""; } shut(); window.scrollTo(0, 0); }
      if(ph === "role"){
        m += note("不要給別人看你的螢幕！", "Don't show your screen to anyone!");
        a = '<button type="button" class="mg-btn big primary av-w" data-a="ok"' + (d || !saw ? " disabled" : "") + '>' + (d ? "等大家看完… Waiting for everyone…" : "我記住了 Got it") + '</button>';
        h = top() + '<div class="av-msg">' + m + '</div><div class="av-big" data-hold="1"><b>' + (saw || d ? "按住再看一次" : "按住這裡看身分") + '</b><span>' + (saw || d ? "Hold to look again" : "Press and hold to see your role") + '</span></div><div class="av-act">' + a + '</div><div class="av-stw">' + ready() + goal + '</div>';
      } else {
        if(ph === "team"){
          if(lead){ m = h2("你是隊長！選 " + n + " 個人", "Choose " + n + " people. You can choose yourself."); st = ring(t, { my: my, pick: pick }); a = '<button type="button" class="mg-btn big primary av-w" data-a="go"' + (pick.length === n && !(d && d.k === "go") ? "" : " disabled") + '>' + (d && d.k === "go" ? "送出了… Sent…" : "開始投票 Start the vote（" + pick.length + "/" + n + "）") + '</button>'; }
          else { m = h2("隊長 " + nm(t, t.ld) + " 選 " + n + " 個人", "The leader is choosing " + n + " people."); q = ask("跟隊長說你的想法！", "Tell the leader what you think!"); }
        } else if(ph === "vote") a = two(["yes", "yes", "同意", "Yes"], ["nay", "no", "反對", "No"], d ? !!d.v : undefined) + (d ? note("投好了，還可以改", "You can still change your vote.") : '');
        else if(ph === "quest"){
          if(on){ m = h2("你在任務裡！偷偷選一張", "You're on the quest! Choose a card in secret."); st = ""; a = two(["suc", "success", "成功", "Success"], ["fail", "fail", "失敗", "Fail"], d ? !!d.v : undefined) + (d ? note("選好了，等其他人…", "Waiting for the others…") : good() ? note("好人只能選「成功」", "Good players can only choose Success.") : note("壞人可以選「成功」或「失敗」", "Evil players can choose either card.")); }
          else a = note("等他們完成任務…", "Waiting for the team…");
        } else if(ph === "kill"){
          if(me.r === "assassin"){ var no = {}; t.nm.forEach(function(_, i){ if(at(t.rl, i)) no[i] = 1; }); m = h2("你是刺客！誰是梅林？", "You are the Assassin! Who is Merlin?", "no"); st = ring(t, { my: my, pick: pick, no: no }); a = '<button type="button" class="mg-btn big danger av-w" data-a="kill"' + (pick.length === 1 && !d ? "" : " disabled") + '>就是這個人！ This is Merlin!</button>'; }
          else q = ask(good() ? "不要讓刺客知道誰是梅林！" : "跟刺客一起討論！", good() ? "Don't let the Assassin find Merlin!" : "Help the Assassin decide!");
        } else if(ph === "end"){ var w = (good() ? "good" : "evil") === t.win; q = '<div class="av-fin ' + (w ? "win" : "") + '">' + (w ? "你贏了！ You win!" : "這次輸了，下次加油！ You lost this time.") + '</div>'; a = note("等老師結束這一局", "Waiting for the teacher to end the game."); }
        h = top() + '<div class="av-tw">' + track(t) + '</div><div class="av-msg">' + m + '</div><div class="av-q">' + q + '</div><div class="av-stw">' + st + '</div><div class="av-act">' + a + '</div>' + (ph === "end" ? '' : bot());
      }
      h = '<div class="av-i p-' + ph + (ph === "quest" && on ? "1" : "") + ' n' + t.n + (t.n > 6 ? " many" : "") + '">' + h + '</div>';
      if(h !== last){ last = h; el.innerHTML = h; MG.brk(el, "h2, p, .av-ask b, .av-ask span"); refit(); }
      clock();
    }
    function clock(){ if(late && t && !busy()) return render(); var e = el.querySelector("#av-cd"); if(!e || !t) return; var x = left(t, now()); if(e.textContent !== x) e.textContent = x; e.style.visibility = x ? "" : "hidden"; e.classList.toggle("hot", !!x && Number(x) <= (t.end - t.at > 15000 ? 10 : 3)); }   // 只有幾秒的步驟，最後 3 秒才變紅
    function show(on){ if(!on){ if(!hold.hidden){ hold.hidden = true; hold.innerHTML = ""; if(t && t.ph === "role" && !saw){ saw = true; setTimeout(render, 0); } } return; } if(!me || !t) return; hold.innerHTML = roleHtml(); MG.brk(hold, "p"); hold.hidden = false; }
    function down(e){
      press = Date.now(); var x = e.target, b = x.closest && x.closest("[data-hold]");
      if(e.type === "touchstart" && x.addEventListener){ x.addEventListener("touchend", up); x.addEventListener("touchcancel", up); }   // 畫面換掉以後，放開手指的訊號只會送到原來按的那個東西
      if(b){ if(e.cancelable) e.preventDefault(); show(true); }
    }
    function up(){ press = 0; show(false); if(late) setTimeout(render, 80); }
    root.addEventListener("touchstart", down, { passive: false }); root.addEventListener("mousedown", down); root.addEventListener("contextmenu", noMenu);
    function noMenu(e){ if(e.target.closest && e.target.closest("[data-hold]")) e.preventDefault(); }
    ["touchend", "touchcancel", "mouseup", "blur"].forEach(function(k){ window.addEventListener(k, up); });
    root.onclick = function(e){
      var b; if(!t || !me || stopped) return;
      if((b = e.target.closest("[data-p]"))){
        var i = Number(b.dataset.p), k = pick.indexOf(i), n = t.ph === "kill" ? 1 : SIZE[t.n][t.q]; if(b.disabled || (did() && did().k !== "dr")) return;
        if(k >= 0) pick.splice(k, 1); else { if(n === 1) pick = []; if(pick.length >= n){ MG.toast("只能選 " + n + " 個人 Only " + n + " people"); return; } pick.push(i); } MG.beep("pop"); render();
        if(t.ph === "team"){ clearTimeout(dr); dr = setTimeout(function(){ if(!stopped && t.ph === "team" && !(did() && did().k === "go")) act("dr", pick.length ? pick.slice() : null); }, 400); } return;
      }
      b = e.target.closest("[data-a]"); if(!b || b.disabled) return; var a = b.dataset.a;
      if(a === "rules") return rules(); if(a === "log") return open("投票紀錄", "Vote history", '<div class="av-log">' + logs(t) + '</div>'); if(a === "say") return sayDlg();
      if(a === "ok") act("ok"); else if(a === "go"){ clearTimeout(dr); act("go", pick.slice()); } else if(a === "yes" || a === "nay") act("v", a === "yes" ? 1 : 0); else if(a === "suc") act("c", 1);
      else if(a === "fail"){ if(good()){ MG.toast("你是好人，只能選「成功」 Good players must choose Success"); return; } act("c", 0); }
      else if(a === "kill") act("x", pick[0]); MG.beep("pop"); render();
    };
    unsub.push(fb.on(base + "/w/" + uid, function(v){
      if(stopped || !v) return; var id = String(v).split(".")[0]; if(id === tid) return; tid = id; if(offT) try{ offT(); }catch(e){}
      offT = fb.on(base + "/t/" + id, function(x){ if(stopped || !x) return; t = fix(x); render(); });
    }));
    unsub.push(fb.on(base + "/s/" + uid, function(v){ if(stopped || !v) return; me = v; render(); }));
    tmr = setInterval(clock, 250);
    return {
      players: function(){},
      stop: function(){ if(stopped) return; stopped = true; shut(); off(); if(F) F.off(); clearInterval(tmr); clearTimeout(dr); clearTimeout(rz); window.removeEventListener("resize", onSize); window.removeEventListener("orientationchange", onSize); if(offT) try{ offT(); }catch(e){} unsub.forEach(function(u){ try{ u(); }catch(e){} }); root.onclick = null; root.removeEventListener("touchstart", down); root.removeEventListener("mousedown", down); root.removeEventListener("contextmenu", noMenu); ["touchend", "touchcancel", "mouseup", "blur"].forEach(function(k){ window.removeEventListener(k, up); }); },
      finish: function(){ this.stop(); }
    };
  }

  MG.Avalon = { host: host, student: student, summary: summary, conf: conf, rolesFor: rolesFor, deal: deal, sees: sees, seatPlan: seatPlan, seats: seats, SIZE: SIZE, EVIL: EVIL, R: R, SAY: SAY };
})();
