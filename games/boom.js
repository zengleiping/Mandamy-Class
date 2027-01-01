/* 曼米中文 · 爆炸貓（牌桌遊戲，底層在 table.js）：2～5 人，輪流抽牌，抽到爆炸貓又沒有拆彈就出局，留到最後的人贏
   規則照桌遊（Exploding Kittens 原版）：56 張＝爆炸貓 4、拆彈 6、攻擊／跳過／幫忙／洗牌各 4、看未來 5、不行 5、五種貓各 4。
   每人 1 張拆彈＋7 張；爆炸貓放「人數－1」張，剩下的拆彈放回牌堆（2～3 人只放 2 張）。輪到你：想出幾張就出幾張，最後抽一張結束。
   兩張一樣：從一個人那裡隨便抽一張；三張一樣：指定要一種牌；五張不一樣：從棄牌堆拿一張。
   「不行」可以擋所有的動作（爆炸貓和拆彈不行），也可以擋別人的「不行」：每次有人出牌，大家都有幾秒可以決定。所有人都會看到按鈕，所以看不出誰有「不行」。
   圖：放 games/boom/{ek,df,at,sk,fv,sh,se,no,c0～c4,back}.jpg 再加進 ART；背景 bg.jpg 加進 stage.js 的 BG */
(function(){
  var MG = window.MG, esc = MG.esc; MG.TG = MG.TG || {};
  var ART = {}, ORD = ["df", "no", "at", "sk", "fv", "sh", "se", "c0", "c1", "c2", "c3", "c4"], K = {   // [張數, 中文, 拼音, 英文, 說明, English, 顏色]
    ek: [4, "爆炸貓", "bàozhàmāo", "Exploding Kitten", "沒有拆彈就出局。", "You are out unless you have a Defuse.", "#23202E"],
    df: [6, "拆彈", "chāidàn", "Defuse", "抽到爆炸貓的時候救你一命，再把爆炸貓放回牌堆。", "Saves you from an Exploding Kitten. Put the kitten back anywhere.", "#3F8246"],
    at: [4, "攻擊", "gōngjí", "Attack", "不用抽牌，下一個人要連續玩兩次。", "End your turn without drawing. The next player takes 2 turns.", "#B4472F"],
    sk: [4, "跳過", "tiàoguò", "Skip", "這一次不用抽牌。", "End this turn without drawing.", "#2F6CA8"],
    fv: [4, "幫忙", "bāngmáng", "Favor", "請一個人給你一張牌，給什麼由他決定。", "A player gives you a card of their choice.", "#6B543F"],
    sh: [4, "洗牌", "xǐpái", "Shuffle", "把牌堆重新洗一次。", "Shuffle the draw pile.", "#7A5A2B"],
    se: [5, "看未來", "kàn wèilái", "See the Future", "偷看牌堆最上面的三張。", "Look at the top 3 cards.", "#A8387C"],
    no: [5, "不行", "bùxíng", "Nope", "別人出牌的時候擋掉他，也可以擋別人的「不行」。", "Stop another player's action, even another Nope.", "#8E2140"],
    c0: [4, "珍奶貓", "zhēnnǎi māo", "Bubble Tea Cat", "", "", "#8A6B4A"], c1: [4, "包子貓", "bāozi māo", "Bun Cat", "", "", "#C2741C"], c2: [4, "西瓜貓", "xīguā māo", "Watermelon Cat", "", "", "#2F8F5B"], c3: [4, "拉麵貓", "lāmiàn māo", "Ramen Cat", "", "", "#C2512D"], c4: [4, "飯糰貓", "fàntuán māo", "Rice Ball Cat", "", "", "#4E6E8E"] };
  var CAT = ["單獨一張沒有用。兩張一樣的可以抽別人一張牌。", "No power alone. A pair steals a card."];
  function conf(c){ c = c || {}; return { nope: Number(c.nope) || 5, sec: c.sec == null ? 45 : Number(c.sec), min: c.min == null ? 20 : Number(c.min), bots: Number(c.bots) || 3, lv: c.lv || "mid", tables: Number(c.tables) || 0 }; }
  function summary(c){ c = conf(c); return "爆炸貓 Exploding Kittens" + (c.sec ? "・每次 " + c.sec + " 秒 sec" : "") + (c.min ? "・最多 " + c.min + " 分鐘 min" : ""); }
  function prep(cfg){ var k = Object.keys(K), w = MG.withPhon(k.map(function(x){ return { w: K[x][1], p: K[x][2] }; }), cfg.phon), ph = {}; k.forEach(function(x, i){ ph[x] = w[i].p || ""; }); return { ph: ph }; }
  function fill(n, v){ var a = []; while(a.length < n) a.push(v); return a; }
  function pick(a){ return a[Math.floor(Math.random() * a.length)]; }

  // ---------- 規則 ----------  dk[0]＝牌堆最上面
  function init(P, C, n){
    var st = { n: n, h: [], al: fill(n, 1), out: [], dk: [], dc: [], cur: Math.floor(Math.random() * n), need: 1, atk: 0, tn: 0, ph: "turn", a: null, ok: [], fu: null, lg: [], ln: 0, lv: C.lv }, d = [], i;
    Object.keys(K).forEach(function(k){ if(k !== "ek" && k !== "df") for(var j = 0; j < K[k][0]; j++) d.push(k); }); d = MG.shuffle(d); for(i = 0; i < n; i++) st.h.push(sort(["df"].concat(d.splice(0, 7))));
    for(i = 0; i < (n < 4 ? 2 : 6 - n); i++) d.push("df"); for(i = 0; i < n - 1; i++) d.push("ek"); st.dk = MG.shuffle(d); log(st, { k: "first", a: st.cur }); return st;
  }
  function sort(h){ return h.sort(function(a, b){ return ORD.indexOf(a) - ORD.indexOf(b); }); }
  function log(st, e){ e.n = ++st.ln; st.lg.push(e); if(st.lg.length > 18) st.lg.shift(); return e; }
  function step(st, ph){ st.ph = ph; st.tn++; }
  function nextOf(st, i){ do i = (i + 1) % st.n; while(!st.al[i]); return i; }
  function alive(st){ return st.al.map(function(a, i){ return a ? i : -1; }).filter(function(i){ return i >= 0; }); }
  function rest(st, i){ return alive(st).filter(function(j){ return j !== i && st.h[j].length; }); }   // 可以拿牌的人
  // 選的牌可以當什麼用：one 單張、two 兩張一樣、three 三張一樣、five 五張不一樣
  function combo(l){ if(l.length === 1) return ["at", "sk", "fv", "sh", "se"].indexOf(l[0]) >= 0 ? "one" : ""; if(l.length === 5) return l.every(function(c, i){ return l.indexOf(c) === i; }) ? "five" : ""; return (l.length === 2 || l.length === 3) && l.every(function(c){ return c === l[0]; }) ? (l.length === 2 ? "two" : "three") : ""; }
  function aims(m, l){ return m === "two" || m === "three" || (m === "one" && l[0] === "fv"); }
  function end1(st){ st.fu = null; if(--st.need > 0) return step(st, "turn"); pass(st, 1, 0); }   // 這一次結束；還有就再一次
  function pass(st, need, atk){ st.fu = null; st.cur = nextOf(st, st.cur); st.need = need; st.atk = atk; step(st, "turn"); }
  function has(h, l){ h = h.slice(); return l.every(function(c){ var k = h.indexOf(c); if(k < 0) return false; h.splice(k, 1); return true; }); }
  function drop(st, i, l){ l.forEach(function(c){ st.h[i].splice(st.h[i].indexOf(c), 1); st.dc.push(c); }); }
  function act(P, C, st, i, v){
    if(!v || !st.al[i]) return false; var c, t = v.t;
    if(st.ph === "nope"){
      if(waits(st).indexOf(i) < 0) return false; if(v.no){ if(st.h[i].indexOf("no") < 0) return false; drop(st, i, ["no"]); st.a.x++; st.a.by = i; st.ok = []; log(st, { k: "nope", a: i, y: st.a.x % 2 ? 0 : 1 }); step(st, "nope"); if(!waits(st).length) solve(st); return true; }
      st.ok.push(i); if(!waits(st).length) solve(st); return true;
    }
    if(st.ph === "give"){ if(i !== st.a.t || st.h[i].indexOf(v.c) < 0) return false; st.h[i].splice(st.h[i].indexOf(v.c), 1); st.h[st.cur].push(v.c); sort(st.h[st.cur]); log(st, { k: "got", a: st.cur, t: i, m: 1, s: v.c }); step(st, "turn"); return true; }
    if(i !== st.cur) return false;
    if(st.ph === "bomb"){ var z = Math.floor(Number(v.pos)); if(!(z >= 0 && z <= st.dk.length)) return false; st.dk.splice(z, 0, "ek"); log(st, { k: "back", a: i }); end1(st); return true; }
    if(st.ph === "take"){ if(st.dc.indexOf(v.c) < 0) return false; st.dc.splice(st.dc.lastIndexOf(v.c), 1); st.h[i].push(v.c); sort(st.h[i]); log(st, { k: "take", a: i, c: v.c }); step(st, "turn"); return true; }
    if(st.ph !== "turn") return false;
    if(v.draw){
      c = st.dk.shift(); st.fu = null; if(c !== "ek"){ st.h[i].push(c); sort(st.h[i]); log(st, { k: "draw", a: i, s: c }); end1(st); return true; }
      if(st.h[i].indexOf("df") >= 0){ drop(st, i, ["df"]); log(st, { k: "safe", a: i }); step(st, "bomb"); return true; }
      st.al[i] = 0; st.out.push(i); st.h[i] = []; log(st, { k: "boom", a: i }); if(alive(st).length > 1) pass(st, 1, 0); return true;
    }
    var l = v.p, m; if(!Array.isArray(l) || !has(st.h[i], l) || !(m = combo(l))) return false; if(aims(m, l) && rest(st, i).indexOf(t) < 0) return false; if(m === "three" && (!K[v.c] || v.c === "ek")) return false;
    drop(st, i, l); st.a = { m: m, l: l, t: aims(m, l) ? t : -1, c: m === "three" ? v.c : "", x: 0, by: i }; st.ok = []; log(st, { k: "play", a: i, m: m, l: l, t: st.a.t, c: st.a.c }); step(st, "nope"); if(!waits(st).length) solve(st); return true;
  }
  function waits(st){ return alive(st).filter(function(i){ return i !== st.a.by && st.ok.indexOf(i) < 0; }); }
  function solve(st){   // 沒有人要擋了：照牌做
    var a = st.a, i = st.cur, c = a.l[0], h = st.h, r; if(a.x % 2){ log(st, { k: "stop", a: i }); return step(st, "turn"); }
    if(a.m === "one"){
      if(c === "sk"){ log(st, { k: "skip", a: i }); return end1(st); } if(c === "at"){ r = (st.atk ? st.need : 0) + 2; log(st, { k: "atk", a: i, t: nextOf(st, i), m: r }); return pass(st, r, 1); }
      if(c === "sh"){ st.dk = MG.shuffle(st.dk); st.fu = null; log(st, { k: "shuf", a: i }); return step(st, "turn"); } if(c === "se"){ st.fu = st.dk.slice(0, 3); log(st, { k: "see", a: i }); return step(st, "turn"); }
      if(!h[a.t].length){ log(st, { k: "none", a: i }); return step(st, "turn"); } return step(st, "give");
    }
    if(a.m === "five") return step(st, "take"); if(!h[a.t].length){ log(st, { k: "none", a: i }); return step(st, "turn"); }
    if(a.m === "two") r = h[a.t].splice(Math.floor(Math.random() * h[a.t].length), 1)[0]; else { r = h[a.t].indexOf(a.c); if(r < 0){ log(st, { k: "miss", a: i, t: a.t, c: a.c }); return step(st, "turn"); } h[a.t].splice(r, 1); r = a.c; }
    h[i].push(r); sort(h[i]); log(st, { k: "got", a: i, t: a.t, m: a.m === "two" ? 2 : 3, s: r }); step(st, "turn");
  }
  function late(P, C, st, i){ act(P, C, st, i, st.ph === "nope" ? { ok: 1 } : st.ph === "give" ? { c: pick(st.h[i]) } : st.ph === "bomb" ? { pos: Math.floor(Math.random() * (st.dk.length + 1)) } : st.ph === "take" ? { c: pick(st.dc) } : { draw: 1 }); }
  function over(st){ if(alive(st).length > 1 && !st.stop) return null; var v = st.al.map(function(a, i){ return a ? 99 : st.out.indexOf(i); }); return MG.Table.rank(v).map(function(r, i){ return { s: r.s, j: st.al[i] ? "留到最後，贏了 Win" : "第 " + r.r + " 名" }; }); }

  // ---------- 電腦：只看自己的手牌、牌堆剩幾張、自己偷看過的牌 ----------
  var VAL = { df: 9, no: 5, at: 6, sk: 5.5, se: 4, fv: 3, sh: 3.5 };
  function bot(P, C, st, i){
    var h = st.h[i], lv = C.lv, t, l;
    if(st.ph === "nope"){
      if(h.indexOf("no") < 0) return { ok: 1 }; var a = st.a, on = a.x % 2 === 0, bad = i !== st.cur && ((a.t === i) || (a.l[0] === "at" && a.m === "one" && nextOf(st, st.cur) === i)), p = i === st.cur ? (on ? 0 : .7) : bad ? (on ? .75 : 0) : on && a.m !== "one" ? .08 : 0; return Math.random() < p * (lv === "easy" ? .6 : 1) ? { no: 1 } : { ok: 1 };
    }
    if(st.ph === "give") return { c: h.slice().sort(function(a, b){ return (VAL[a] || (h.filter(function(x){ return x === a; }).length > 1 ? 2 : 1)) - (VAL[b] || (h.filter(function(x){ return x === b; }).length > 1 ? 2 : 1)); })[0] };
    if(st.ph === "bomb") return { pos: st.need > 1 ? st.dk.length - Math.floor(Math.random() * 2) * (st.dk.length > 3 ? 1 : 0) : lv !== "easy" && Math.random() < .5 ? 0 : Math.floor(Math.random() * (st.dk.length + 1)) };
    if(st.ph === "take") return { c: ["df", "at", "sk", "no", "se", "sh", "fv"].filter(function(c){ return st.dc.indexOf(c) >= 0; })[0] || pick(st.dc) };
    var bombs = alive(st).length - 1, know = !!st.fu, risk = know ? (st.fu[0] === "ek" ? 1 : 0) : bombs / st.dk.length, safe = h.indexOf("df") >= 0; function own(c){ return h.indexOf(c) >= 0; } l = rest(st, i);
    t = l.slice().sort(function(a, b){ return st.h[b].length - st.h[a].length + Math.random() * 2 - 1; })[0];
    if(risk === 1 || risk > (lv === "easy" ? .5 : safe ? .34 : .16)){ if(!know && own("se")) return { p: ["se"] }; if(own("at") && st.need > 1) return { p: ["at"] }; if(own("sk")) return { p: ["sk"] }; if(own("at")) return { p: ["at"] }; if(know && own("sh")) return { p: ["sh"] }; if(!safe && own("fv") && l.length) return { p: ["fv"], t: t }; }
    if(!know && lv === "hard" && own("se") && risk > .1) return { p: ["se"] };
    if(l.length && Math.random() < (lv === "easy" ? .3 : .55)){
      var pr = h.filter(function(c, k){ return h.indexOf(c) === k && c !== "df" && c !== "no" && (/^c/.test(c) || h.filter(function(x){ return x === c; }).length > 2); }), three = pr.filter(function(c){ return h.filter(function(x){ return x === c; }).length > 2; })[0], two = pr.filter(function(c){ return h.filter(function(x){ return x === c; }).length > 1; })[0];
      if(three) return { p: [three, three, three], t: t, c: "df" }; if(two) return { p: [two, two], t: t }; if(own("fv")) return { p: ["fv"], t: t };
    }
    return { draw: 1 };
  }

  // ---------- 畫面 ----------
  function art(k){ return ART[k] ? '<img src="boom/' + k + '.jpg" alt="" draggable="false">' : ''; }
  function card(P, c, attr, cls){ var k = K[c]; return '<' + (attr ? 'button type="button" ' + attr : 'div') + ' class="bm-c ' + (cls || "") + '" style="--o:' + k[6] + '"><span class="art">' + (art(c) || '<em>' + k[1].charAt(0) + '</em>') + '</span><b>' + k[1] + '</b><s>' + P.ph[c].split(/\s+/).map(function(x){ return '<i>' + esc(x) + '</i>'; }).join("") + '</s><small>' + k[3] + '</small></' + (attr ? 'button' : 'div') + '>'; }
  function back(n){ return '<span class="bk">' + art("back") + '<em>' + n + '</em></span>'; }
  function name(t, i, my){ return '<b>' + (i === my ? '你' : esc(t.nm[i])) + '</b>'; }
  function sp(c){ return '<b class="sp">' + K[c][1] + '</b>'; }
  function seats(t, my, pk){
    var cs = t.nm.map(function(_, i){ return i; }); if(my >= 0) cs = cs.map(function(i){ return (my + i) % t.n; });
    return '<div class="fj-st bm-st n' + t.n + '">' + cs.map(function(i){
      var ok = pk && pk.indexOf(i) >= 0, on = t.cur === i && t.al[i]; return '<' + (ok ? 'button type="button" data-t="' + i + '"' : 'div') + ' data-seat="' + i + '" class="fj-p' + (on ? " on" : "") + (i === my ? " me" : "") + (ok ? " pick" : "") + (t.al[i] ? "" : " out") + '"><b class="nm">' + (t.bt[i] ? MG.Stage.ic("bot") : t.aw[i] ? MG.Stage.ic("sleep") : "") + esc(t.nm[i]) + '</b><small>' + (t.al[i] ? '手牌 Hand <b>' + t.hn[i] + '</b>' : '爆炸了 Out') + '</small>' + (on && t.need > 1 ? '<i class="nd">還要玩 ' + t.need + ' 次 turns</i>' : '') + '</' + (ok ? 'button' : 'div') + '>'; }).join("") + '</div>';
  }
  function line(t, e, my){
    var A = name(t, e.a, my), T = e.t >= 0 ? name(t, e.t, my) : "";
    switch(e.k){
      case "first": return A + ' 先開始 goes first'; case "draw": return A + ' 抽了一張牌' + (e.s ? '：' + sp(e.s) : '') + ' drew a card'; case "safe": return A + ' 抽到' + sp("ek") + '，用' + sp("df") + '救了自己！ Defused!'; case "back": return A + ' 把爆炸貓放回牌堆了 put the kitten back'; case "boom": return A + ' 抽到' + sp("ek") + '，爆炸了！ exploded!';
      case "nope": return A + ' 說：<b class="sp">不行！</b>' + (e.y ? '（擋掉「不行」 Yup!）' : ' Nope!'); case "stop": return '被擋掉了，沒有效果 It was stopped'; case "skip": return A + ' 不用抽牌 skips'; case "atk": return T + ' 要連續玩 ' + e.m + ' 次 takes ' + e.m + ' turns'; case "shuf": return '牌堆洗好了 The pile is shuffled'; case "see": return A + ' 偷看了最上面三張 peeked at 3 cards';
      case "got": return A + ' 從 ' + T + ' 那裡拿到' + (e.s ? sp(e.s) : e.m === 3 && e.c ? sp(e.c) : '一張牌') + ' got a card'; case "miss": return T + ' 沒有' + sp(e.c) + ' does not have it'; case "take": return A + ' 從棄牌堆拿了' + sp(e.c) + ' took it back'; case "none": return '他沒有牌可以拿 No cards to take';
    }
    return A + (e.m === "one" ? ' 出' + sp(e.l[0]) + (T ? '，請 ' + T + ' 給一張' : '') : e.m === "five" ? ' 出五張不一樣的牌 five different cards' : ' 出' + (e.m === "two" ? '兩' : '三') + '張' + sp(e.l[0]) + (e.m === "two" ? '，要抽 ' + T + ' 的牌 steals from' : '，跟 ' + T + ' 要' + sp(e.c) + ' asks for'));
  }
  function table(P, t, my, tap){
    var l = t.lg.slice(-3), d = t.top; return '<div class="bm-tb"><div class="ps"><' + (tap ? 'button type="button" data-b="draw"' : 'div') + ' class="bm-c back' + (tap ? " tap" : "") + '" data-pile>' + back(t.dk) + '</' + (tap ? 'button' : 'div') + '><div class="dc">' + (d.length ? d.map(function(c){ return card(P, c, ''); }).join("") : '<div class="bm-c no"></div>') + '</div></div><small class="ct">牌堆 ' + t.dk + ' 張，裡面有 <b>' + t.ek + '</b> 張爆炸貓 ' + t.ek + ' kitten' + (t.ek > 1 ? 's' : '') + ' in the pile</small><div class="lg">' + l.map(function(e, i){ return '<div class="' + (i === l.length - 1 ? "nw" : "") + '">' + line(t, e, my) + '</div>'; }).join("") + '</div></div>';
  }

  function ui(x){
    var sel = [], ask = "", k0 = "", ln = -1, pos = 0;
    function render(){
      var t = x.t, my = x.me.p, h = x.me.h, P = x.P, act = x.my(), mine = act && t.ph === "turn" && t.cur === my, m, pk = null, tip, mid = '', bt = '', pick = false; if(t.k !== k0){ k0 = t.k; sel = []; ask = ""; pos = Math.floor(t.dk / 2); } if(!mine) sel = [];
      t.lg.forEach(function(e){ var s = (x.me.lg || {})[e.n]; if(s) e.s = s; });   // 自己抽到的牌只有自己看得到
      var l = sel.map(function(k){ return h[k]; }); m = l.length ? combo(l) : ""; if(m !== "three") ask = ""; if(mine && m && aims(m, l) && (m !== "three" || ask)) pk = t.al.map(function(a, i){ return a && i !== my && t.hn[i] ? i : -1; }).filter(function(i){ return i >= 0; });
      if(!t.al[my]) tip = '你爆炸了，看別人玩吧 You are out. Watch the others';
      else if(t.ph === "nope"){
        var me = t.a.by === my, no = h.indexOf("no") >= 0; tip = me ? '等一下，看有沒有人說「不行」… Will anyone say Nope?' : '<b>有人要說「不行」嗎？</b> Does anyone say Nope?';
        if(!me) bt = '<button type="button" class="mg-btn big primary" data-b="no"' + (act && no ? '' : ' disabled') + '>不行！ Nope!</button><button type="button" class="mg-btn big" data-b="ok"' + (act ? '' : ' disabled') + '>好 OK</button>';
      }
      else if(t.ph === "give"){ pick = act; tip = act ? '<b>' + name(t, t.cur, my) + ' 請你幫忙：</b>選一張牌給他 Choose a card to give' : '等 ' + name(t, t.a.t, my) + ' 給一張牌… Waiting for a card'; }
      else if(t.ph === "bomb"){
        tip = act ? '' : t.cur === my ? '…' : name(t, t.cur, my) + ' 正在把爆炸貓放回去… hiding the kitten'; if(act) mid = '<div class="bm-hide"><b>你抽到爆炸貓，用拆彈救了自己！</b><p>把爆炸貓放回牌堆，別人看不到你放在哪裡。<br><small>Hide the kitten in the pile. Nobody can see where.</small></p><div class="sl"><button type="button" class="mg-btn sm" data-pos="0">最上面 Top</button><input type="range" min="0" max="' + t.dk + '" value="' + pos + '" aria-label="放在第幾張"><button type="button" class="mg-btn sm" data-pos="' + t.dk + '">最下面 Bottom</button></div><p class="wh"></p><button type="button" class="mg-btn big primary" data-b="hide">放回去 Put it back</button></div>';
      }
      else if(t.ph === "take"){ tip = act ? '<b>從棄牌堆選一張牌</b> Choose a card from the discard pile' : t.cur === my ? '…' : '等 ' + name(t, t.cur, my) + ' 選牌… Waiting'; if(act) mid = '<div class="bm-ask">' + ORD.filter(function(c){ return t.dc[c]; }).map(function(c){ return '<button type="button" data-n="' + c + '" style="--o:' + K[c][6] + '">' + K[c][1] + ' <small>×' + t.dc[c] + '</small></button>'; }).join("") + '</div>'; }
      else if(!mine) tip = t.cur === my ? '…' : '等 ' + name(t, t.cur, my) + '… Waiting';
      else {
        tip = !l.length ? '<b>換你了！</b>想出牌就先選牌；不想出，就抽一張 Play cards, or draw to end your turn' : pk ? '<b>點上面的一個人</b> Tap a player' + (m === "two" ? '，抽他一張牌 to steal a card' : m === "three" ? '，跟他要' + K[ask][1] : '，請他給你一張牌 to ask for a card') : m === "three" ? '<b>三張一樣：</b>你要什麼牌？ Name a card' : m === "five" ? '<b>五張不一樣：</b>可以從棄牌堆拿一張 Take a card from the discard pile' : m ? '<b>' + K[l[0]][1] + '</b>：' + K[l[0]][4] + ' ' + K[l[0]][5] : l.length === 1 ? '<b>' + K[l[0]][1] + '</b>：' + (K[l[0]][4] || CAT[0]) + ' ' + (K[l[0]][5] || CAT[1]) : '這樣不能出。要兩張、三張一樣，或是五張不一樣 Choose 2 or 3 of a kind, or 5 different';
        if(m === "three" && !ask) mid = '<div class="bm-ask">' + ORD.map(function(c){ return '<button type="button" data-n="' + c + '" style="--o:' + K[c][6] + '">' + K[c][1] + '</button>'; }).join("") + '</div>';
        bt = (l.length && !aims(m, l) ? '<button type="button" class="mg-btn big primary" data-b="play"' + (m ? '' : ' disabled') + '>出牌 Play</button>' : '') + '<button type="button" class="mg-btn big' + (l.length ? '' : ' primary') + '" data-b="draw">抽一張，結束 Draw</button>';
      }
      if(x.me.fu && t.ph === "turn") mid = '<div class="bm-fu"><b>牌堆最上面 Top of the pile</b><div>' + x.me.fu.map(function(c, k){ return card(P, c, '', c === "ek" ? "ek" : "").replace('<span class="art">', '<i class="od">' + (k + 1) + '</i><span class="art">'); }).join("") + '</div></div>' + mid;
      x.el.innerHTML = '<div class="fj bm">' + seats(t, my, pk) + table(P, t, my, mine && !l.length) + (tip ? '<div class="fj-tip">' + tip + '</div>' : '') + mid + (bt ? '<div class="zm-bt">' + bt + '</div>' : '') + '<div class="bm-h">' + h.map(function(c, k){ return card(P, c, 'data-c="' + k + '"' + (mine || pick ? '' : ' disabled'), sel.indexOf(k) >= 0 ? "on" : ""); }).join("") + '</div><div class="lv-ft"><button type="button" class="mg-btn sm" data-b="help">規則和牌 Rules &amp; cards</button></div></div>'; fit(x.el); where();
      var last = t.lg[t.lg.length - 1]; if(last && last.n !== ln){ if(ln >= 0) t.lg.forEach(function(e){ if(e.n <= ln) return; sound(e, t, my); }); ln = last.n; } if(mine && x.__k !== t.cur + "." + t.need + "." + t.dk){ x.__k = t.cur + "." + t.need + "." + t.dk; MG.Stage.fx("turn"); }
    }
    function where(){ var r = x.el.querySelector(".bm-hide input"); if(!r) return; function p(){ pos = Number(r.value); x.el.querySelector(".bm-hide .wh").innerHTML = pos === 0 ? '最上面，下一個人馬上抽到！ On top: the next draw gets it' : pos === x.t.dk ? '最下面 At the bottom' : '從上面數第 <b>' + (pos + 1) + '</b> 張 Card ' + (pos + 1) + ' from the top'; } r.oninput = r.onchange = p; p(); }
    function sound(e, t, my){
      var f = { play: "card", draw: "deal", nope: "gong", safe: "heal", boom: "thunder", shuf: "deal", see: "magic", got: "deal", atk: "slash", skip: "card", take: "deal" }[e.k]; if(f) setTimeout(function(){ MG.Stage.fx(f); }, e.k === "play" ? 0 : 160); var B = MG.Stage.banner;
      if(e.k === "boom") B(e.a === my ? "你爆炸了" : esc(t.nm[e.a]) + " 爆炸了", e.a === my ? "You exploded" : "exploded", "bad"); else if(e.k === "nope") B("不行！", e.y ? "Yup!" : "Nope!", e.a === my ? "mine" : "bad"); else if(e.k === "atk" && e.t === my) B("你被攻擊了", "Take " + e.m + " turns", "bad"); else if(e.k === "got" && e.t === my && e.m > 1) B("你的牌被拿走了", "A card was taken", "bad"); else if(e.k === "safe" && e.a === my) B("好險！拆彈成功", "Defused!", "mine"); else if(e.k === "draw" && e.a === my && e.s){ var k = x.me.h.indexOf(e.s), to = x.el.querySelector('.bm-h [data-c="' + k + '"]'); if(to) MG.Stage.deal(x.el.querySelector("[data-pile]"), to, 0); }
    }
    function click(e){
      var b = e.target.closest("[data-b]"), t = x.t, h = x.me.h, l; if(b && b.dataset.b === "help") return help(x); if((b = e.target.closest("[data-pos]"))){ var r = x.el.querySelector(".bm-hide input"); r.value = b.dataset.pos; r.onchange(); return; } if(!x.my()) return; l = sel.map(function(k){ return h[k]; });
      if((b = e.target.closest("[data-b]"))){ if(b.disabled) return; var a = b.dataset.b; x.act(a === "draw" ? { draw: 1 } : a === "play" ? { p: l } : a === "hide" ? { pos: pos } : a === "no" ? { no: 1 } : { ok: 1 }); }
      else if((b = e.target.closest("[data-n]"))){ if(t.ph === "take") x.act({ c: b.dataset.n }); else ask = b.dataset.n; } else if((b = e.target.closest("[data-t]"))) x.act({ p: l, t: Number(b.dataset.t), c: ask });
      else if((b = e.target.closest(".bm-h [data-c]")) && !b.disabled){ var k = Number(b.dataset.c), j = sel.indexOf(k); if(t.ph === "give") x.act({ c: h[k] }); else if(j >= 0) sel.splice(j, 1); else if(sel.length < 5) sel.push(k); } else return; MG.beep("pop"); render();
    }
    return { render: render, click: click };
  }
  function fit(el){ MG.$$(".bm-c > b", el).forEach(function(b){ var w = b.parentNode.clientWidth - 4, z = parseFloat(getComputedStyle(b).fontSize); while(z > 9 && b.scrollWidth > Math.max(w, b.clientWidth) + 1){ z -= 1; b.style.fontSize = z + "px"; } }); }
  function help(){
    MG.dialog('<h3>爆炸貓怎麼玩 How to play</h3><ul class="rm-hp"><li>輪到你的時候，可以出牌，幾張都可以，也可以不出。最後一定要抽一張牌。<br><small>On your turn play as many cards as you like, or none. Then draw a card to end your turn.</small></li><li>抽到爆炸貓，又沒有拆彈，就出局。留到最後的人贏！<br><small>Draw an Exploding Kitten without a Defuse and you are out. The last player left wins.</small></li><li>兩張一樣：抽別人一張牌。三張一樣：跟一個人要一種牌。五張不一樣：從棄牌堆拿一張。<br><small>Pair: steal a random card. Three of a kind: name a card to take. Five different: take one from the discard pile.</small></li><li>別人出牌的時候，你可以用「不行」擋掉他。<br><small>Play a Nope to stop another player.</small></li></ul><div class="zm-all">' + ["ek"].concat(ORD.slice(0, 7)).map(function(c){ var k = K[c]; return '<div><i style="background:' + k[6] + '">' + k[0] + '</i><span><b>' + k[1] + ' ' + k[3] + '</b><br>' + k[4] + '<br><small>' + k[5] + '</small></span></div>'; }).join("") + '</div><p class="note">圓圈裡是張數。五種貓各 4 張：珍奶貓、包子貓、西瓜貓、拉麵貓、飯糰貓，單獨一張沒有用。 The circle shows how many. There are 4 of each cat.</p><div class="mg-row end"><button class="mg-btn" data-close>關閉 Close</button></div>', { wide: true });
  }
  function seen(e, i){ if(!e.s) return e; if((e.k === "draw" && e.a === i) || (e.k === "got" && (e.a === i || e.t === i))) return e; var o = Object.assign({}, e); if(e.k === "got" && e.m === 3) o.c = e.s; delete o.s; return o; }   // 抽到什麼、拿到什麼，只有當事人看得到

  MG.TG.boom = {
    id: "boom", title: "爆炸貓 Exploding Kittens", need: 0, info: { e: "", img: "../icons/e/fire.png", t: "爆炸貓", d: "輪流抽牌，抽到爆炸貓就出局；用攻擊、跳過、「不行」保護自己" }, defaults: { nope: 5, sec: 45, min: 20, bots: 3, lv: "mid", tables: 0, music: "adventure" }, words: function(){ return false; },
    setup: function(c, seg){
      c = conf(c); return '<div class="mg-opt"><label>「不行」等幾秒</label><div>' + seg("boom.nope", c.nope, [[3, "3 秒"], [5, "5 秒"], [8, "8 秒"]]) + '<div class="note" style="margin-top:4px;">每次有人出牌，大家有幾秒可以說「不行」；都按「好」就馬上繼續。</div></div>' + MG.Table.optRows("boom", c, seg, { sec: [30, 45, 60, 90, 0], min: [10, 20, 30, 0], bots: [1, 2, 3, 4] }) +
        '<div class="note" style="margin-top:6px;">一桌 2～5 人，人多會自動分桌；不到 3 人時用電腦補。規則照桌遊原版 56 張牌，不用生詞，可以練「不行！」「請你幫忙」「你有沒有…？」。留到最後的人 100 分，其他人看誰撐得久：70、50、40、30。老師的畫面看不到手牌，要一直開著。</div></div>';
    }, min: 2, max: 5, fill: 3, conf: conf, summary: summary, prep: prep, init: init, act: act, bot: bot, late: late, over: over, ui: ui, fit: fit, combo: combo, K: K,
    wait: function(st, C){ return st.ph === "nope" ? { k: "n" + st.tn, seats: waits(st), sec: C.nope, soft: true, fast: true } : { k: "t" + st.tn, seats: [st.ph === "give" ? st.a.t : st.cur], sec: C.sec }; },
    pub: function(st){
      var o = {}, a = st.a; if(st.ph === "take") st.dc.forEach(function(c){ o[c] = (o[c] || 0) + 1; });
      return { ph: st.ph, cur: st.cur, need: st.need, al: st.al, hn: st.h.map(function(h){ return h.length; }), dk: st.dk.length, ek: alive(st).length - 1 - (st.ph === "bomb" ? 1 : 0), top: st.dc.slice(-Math.min(3, a && st.ph === "nope" && !a.x ? a.l.length : 1)), dc: o, a: a ? { t: a.t, by: a.by, x: a.x } : null, lg: st.lg.slice(-8).map(function(e){ return seen(e, -1); }) };
    },
    priv: function(st, i){ var o = { h: st.h[i], lg: {} }; if(st.fu && st.cur === i) o.fu = st.fu; st.lg.slice(-8).forEach(function(e){ if(e.s && seen(e, i) === e) o.lg[e.n] = e.s; }); return o; },
    host: function(P, C, t){ return seats(t, -1) + table(P, t, -1); }
  };
})();
