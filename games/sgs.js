/* 曼米中文 · 三國殺：設定，和「簡化版」的規則畫面（牌桌底層在 table.js）。照桌遊標準版規則的「原版」在 sgs-std.js
   簡化：沒有距離、沒有無懈可擊，武將各一個技能，花色只分紅黑。規則文字和圖都是自己寫的。
   role 身分局：主公＋忠臣 對 反賊，內奸最後單獨打贏主公。team 兩隊對戰：座位交錯分兩隊。
   quiz：回合開始先答一題生詞，答對多抽一張牌。過了時間上限進入「決戰」：每個人回合開始扣 1 血，很快就會結束。
   牌用編號代表（DECK）。流程：st.q 是還沒處理的效果，st.ask 是正在等誰回應，run() 一直處理到需要有人決定為止。 */
(function(){
  var MG = window.MG, esc = MG.esc, ART = {};   // 圖放 games/sgs/{代號}.jpg，再把代號加進下面這一行；沒有圖的用表情符號
  "simayi xuchu guojia zhenji machao ganning lvmeng daqiao luxun sunshang gu wuxie jie dian cixiong hanbing qinglong zhangba guanshi fangtian qilin ma1 ma0 liubei guanyu zhangfei zhaoyun zhuge huangyue caocao xiahou zhangliao sunquan zhouyu huanggai diaochan huatuo lubu sha shan tao wu chai shun juedou nan jian yuan le nu qinggang bagua renwang".split(" ").forEach(function(k){ ART[k] = "sgs/" + k + ".jpg"; }); ART.jianw = ART.qinggang; ART.dun = ART.renwang;
  var K = {   // t：要選對象
    sha: { n: "殺", en: "Slash", e: "⚔️", t: 1, d: "選一個人。他沒有出「閃」就扣 1 血。一回合只能出 1 張。", de: "Choose a player. They lose 1 HP unless they play a Dodge. One per turn." },
    shan: { n: "閃", en: "Dodge", e: "💨", d: "別人對你出「殺」的時候用。", de: "Use it when someone plays a Slash on you." },
    tao: { n: "桃", en: "Peach", e: "🍑", d: "回 1 血。有人快死的時候也可以救他。", de: "Heal 1 HP. You can also save a dying player." },
    wu: { n: "無中生有", en: "Draw Two", e: "🎁", d: "抽 2 張牌。", de: "Draw 2 cards." },
    chai: { n: "過河拆橋", en: "Break", e: "🔨", t: 1, d: "丟掉一個人的 1 張牌。", de: "Discard 1 card from a player." },
    shun: { n: "順手牽羊", en: "Steal", e: "🐑", t: 1, d: "拿走一個人的 1 張牌。", de: "Take 1 card from a player." },
    juedou: { n: "決鬥", en: "Duel", e: "🤺", t: 1, d: "你們兩個輪流出「殺」，先出不了的人扣 1 血。對方先出。", de: "Take turns playing Slash. The first who cannot loses 1 HP." },
    nan: { n: "南蠻入侵", en: "Invasion", e: "🐘", d: "其他每個人都要出「殺」，不然扣 1 血。", de: "Everyone else must play a Slash or lose 1 HP." },
    jian: { n: "萬箭齊發", en: "Arrows", e: "🏹", d: "其他每個人都要出「閃」，不然扣 1 血。", de: "Everyone else must play a Dodge or lose 1 HP." },
    yuan: { n: "桃園結義", en: "Garden Oath", e: "🌸", d: "每個人都回 1 血。", de: "Everyone heals 1 HP." },
    le: { n: "樂不思蜀", en: "Lazy Day", e: "🛋️", t: 1, d: "放在一個人前面。他下回合有一半的機會不能出牌。", de: "On their next turn, there is a 50% chance they cannot play cards." },
    nu: { n: "諸葛連弩", en: "Crossbow", e: "🎯", q: "w", d: "武器：「殺」可以一直出，沒有張數限制。", de: "Weapon: play as many Slashes as you like." },
    jianw: { n: "青釭劍", en: "Sharp Sword", e: "🗡️", q: "w", d: "武器：你的「殺」不怕對方的防具。", de: "Weapon: your Slashes ignore armor." },
    bagua: { n: "八卦陣", en: "Magic Armor", e: "☯️", q: "a", d: "防具：要出「閃」的時候，有一半的機會自動閃開。", de: "Armor: 50% chance to dodge automatically." },
    dun: { n: "仁王盾", en: "Iron Shield", e: "🛡️", q: "a", d: "防具：黑色的「殺」對你沒有用。", de: "Armor: black Slashes do not hurt you." }
  };
  var DECK = []; [["sha", 28, 10], ["shan", 15, 11], ["tao", 8, 8], ["wu", 4, 4], ["chai", 5, 1], ["shun", 5, 2], ["juedou", 3, 1], ["nan", 2, 0], ["jian", 2, 2], ["yuan", 1, 1], ["le", 2, 1], ["nu", 2, 1], ["jianw", 1, 0], ["bagua", 2, 0], ["dun", 1, 0]].forEach(function(x){ for(var i = 0; i < x[1]; i++) DECK.push({ k: x[0], r: i < x[2] }); });
  var H = {
    liubei: { n: "劉備", en: "Liu Bei", e: "🤝", hp: 4, s: "仁德", d: "每回合一次：給一個人 2 張手牌，自己回 1 血。", de: "Once a turn: give 2 cards to a player and heal 1 HP.", act: 1 },
    guanyu: { n: "關羽", en: "Guan Yu", e: "🧔", hp: 4, s: "武聖", d: "紅色的牌都可以當「殺」。", de: "You can use any red card as a Slash." },
    zhangfei: { n: "張飛", en: "Zhang Fei", e: "😤", hp: 4, s: "咆哮", d: "「殺」可以一直出，沒有張數限制。", de: "Play as many Slashes as you like." },
    zhaoyun: { n: "趙雲", en: "Zhao Yun", e: "🐎", hp: 4, s: "龍膽", d: "「殺」可以當「閃」，「閃」可以當「殺」。", de: "Slash and Dodge can be used as each other." },
    zhuge: { n: "諸葛亮", en: "Zhuge Liang", e: "🪭", hp: 3, s: "空城", d: "抽牌多抽 1 張。沒有手牌的時候，不能對你出「殺」和「決鬥」。", de: "Draw 1 extra card. With no cards in hand, you cannot be Slashed or dueled." },
    huangyue: { n: "黃月英", en: "Huang Yueying", e: "🔧", hp: 3, s: "集智", d: "你用錦囊牌（不是殺、閃、桃、裝備）的時候，抽 1 張牌。", de: "When you play a trick card, draw 1 card." },
    caocao: { n: "曹操", en: "Cao Cao", e: "👑", hp: 4, s: "奸雄", d: "每次扣血以後，抽 1 張牌。", de: "Each time you lose HP, draw 1 card." },
    xiahou: { n: "夏侯惇", en: "Xiahou Dun", e: "👁️", hp: 4, s: "剛烈", d: "有人讓你扣血的時候，有一半的機會他也扣 1 血。", de: "When someone hurts you, 50% chance they lose 1 HP too." },
    zhangliao: { n: "張遼", en: "Zhang Liao", e: "🌪️", hp: 4, s: "突襲", d: "抽牌的時候少抽 1 張，改成從手牌最多的對手拿 1 張。", de: "Draw 1 fewer card, but take 1 from the player with the most cards." },
    sunquan: { n: "孫權", en: "Sun Quan", e: "🐯", hp: 4, s: "制衡", d: "每回合一次：丟掉幾張手牌，就抽幾張新的牌。", de: "Once a turn: discard any cards and draw the same number.", act: 1 },
    zhouyu: { n: "周瑜", en: "Zhou Yu", e: "🔥", hp: 3, s: "英姿", d: "抽牌多抽 1 張，手牌也可以多留 1 張。", de: "Draw 1 extra card and keep 1 extra card." },
    huanggai: { n: "黃蓋", en: "Huang Gai", e: "💪", hp: 4, s: "苦肉", d: "每回合一次：扣 1 血，抽 3 張牌。", de: "Once a turn: lose 1 HP and draw 3 cards.", act: 1 },
    diaochan: { n: "貂蟬", en: "Diaochan", e: "🌙", hp: 3, s: "閉月", d: "回合結束的時候，抽 1 張牌。", de: "Draw 1 card at the end of your turn." },
    huatuo: { n: "華佗", en: "Hua Tuo", e: "💊", hp: 4, s: "急救", d: "紅色的牌都可以當「桃」。", de: "You can use any red card as a Peach." },
    lubu: { n: "呂布", en: "Lü Bu", e: "👹", hp: 4, s: "無雙", d: "對方要出 2 張「閃」才能躲開你的「殺」。", de: "Players need 2 Dodges to avoid your Slash." }
  }, HL = Object.keys(H);
  var R = { Z: { n: "主公", en: "Lord", c: "#B5392E", g: "打敗所有反賊和內奸", ge: "Defeat all rebels and the spy" }, C: { n: "忠臣", en: "Loyalist", c: "#B07D1A", g: "保護主公，打敗反賊和內奸", ge: "Protect the lord" }, F: { n: "反賊", en: "Rebel", c: "#3E7A5C", g: "打敗主公", ge: "Defeat the lord" }, N: { n: "內奸", en: "Spy", c: "#4B6A9B", g: "先讓別人都倒下，最後打敗主公", ge: "Be the last one standing with the lord, then defeat the lord" }, A: { n: "紅隊", en: "Red team", c: "#C04A3E", g: "打敗藍隊", ge: "Defeat the blue team" }, B: { n: "藍隊", en: "Blue team", c: "#3F72AF", g: "打敗紅隊", ge: "Defeat the red team" } };
  function roles(C, n){ return C.mode === "team" ? "AB".repeat(n / 2).split("") : { 2: "ZF", 3: "ZFF", 4: "ZFFN", 5: "ZCFFN", 6: "ZCFFFN" }[n].split(""); }
  function conf(c){
    c = c || {}; var std = c.ver !== "easy", z = Number(c.size) || 5, tm = !std && c.mode === "team"; if(!std) z = Math.min(6, z); if(tm && z === 5) z = 6;
    return { ver: std ? "std" : "easy", mode: tm ? "team" : "role", size: z, quiz: !std && (c.quiz === undefined ? true : !!c.quiz && c.quiz !== "0"), sec: c.sec == null ? 60 : Number(c.sec), min: std ? 0 : c.min == null ? 15 : Number(c.min), lv: c.lv || "mid", pace: Number(c.pace) || 1.8, bots: z - 1 };
  }
  function summary(c){ c = conf(c); return "三國殺 Three Kingdoms・" + (c.ver === "std" ? "原版 Classic rules" : "簡化版 Easy・" + (c.mode === "team" ? "兩隊對戰 Two teams" : "身分局 Secret roles")) + "・一桌最多 " + c.size + " 人 players" + (c.quiz ? "・答題抽牌 Quiz for cards" : "") + (c.min ? "・" + c.min + " 分鐘後決戰 min" : ""); }
  function prep(cfg){ var c = conf(cfg.sgs), ws = c.quiz ? MG.withPhon(MG.Stage.noEmoji(cfg.words), cfg.phon) : []; return { lang: cfg.lang, ws: ws }; }
  function words(c){ return conf(c).quiz; }

  // ---------- 規則 ----------
  function up(st){ return st.al.map(function(a, i){ return a ? i : -1; }).filter(function(i){ return i >= 0; }); }
  function log(st, o){ o.n = ++st.ln; st.lg.push(o); if(st.lg.length > 14) st.lg.shift(); }
  function draw(st, i, n){ for(var k = 0; k < n; k++){ if(!st.pile.length){ st.pile = MG.shuffle(st.dis); st.dis = []; } if(!st.pile.length) return; st.h[i].push(st.pile.pop()); } }
  function drop(st, i, c){ var q = st.h[i].indexOf(c); if(q < 0) return false; st.h[i].splice(q, 1); st.dis.push(c); return true; }
  function init(P, C, n){
    var rs = roles(C, n), z, hs = MG.shuffle(HL), st; if(C.mode === "team") z = Math.floor(Math.random() * n); else { rs = MG.shuffle(rs); z = rs.indexOf("Z"); }
    st = { n: n, md: C.mode, rl: rs, hr: rs.map(function(){ return ""; }), op: rs.map(function(_, i){ return hs.slice(i * 2, i * 2 + 2).concat(n < 6 ? [hs[n * 2 + i]] : []).filter(Boolean); }), hp: [], mx: [], al: rs.map(function(){ return 1; }), h: rs.map(function(){ return []; }), eq: rs.map(function(){ return {}; }), le: rs.map(function(){ return -1; }), ki: rs.map(function(){ return 0; }), sus: rs.map(function(){ return 0; }), pile: MG.shuffle(DECK.map(function(_, i){ return i; })), dis: [], cur: z, tn: 0, ph: "pick", kn: 1, ln: 0, lg: [], q: [], ask: null, sn: 0, ac: 0, sk: 0, win: "", qz: null, qa: rs.map(function(){ return ""; }) };
    return st;
  }
  function begin(st, C){ for(var i = 0; i < st.n; i++){ st.mx[i] = H[st.hr[i]].hp + (st.rl[i] === "Z" && st.n >= 3 ? ({ 3: 3, 6: 3 }[st.n] || (st.n === 4 ? 2 : 1)) : 0); st.hp[i] = st.mx[i]; draw(st, i, 4); } st.ph = ""; turn(st, C, st.P); }
  function question(st, P){
    var ws = P.ws, l = [], seen = {}, kinds = MG.shuffle([["w", "t"], ["t", "w"], ["p", "w"], ["i", "w"], ["w", "i"], ["w", "p"]]), q, w, k; if(ws.length < 4) return null;
    function side(w, s){ return s === "t" ? MG.trOf(w, P.lang) : MG.sideText(w, s, P.lang); }
    for(q = 0; q < kinds.length; q++){ k = kinds[q]; l = []; seen = {}; MG.shuffle(ws).forEach(function(w){ var a = side(w, k[0]), b = side(w, k[1]); if(!a || !b || l.length >= 4 || seen["a" + a] || seen["b" + b]) return; seen["a" + a] = seen["b" + b] = 1; l.push({ a: a, b: b }); }); if(l.length === 4){ w = l[0]; l = MG.shuffle(l); return { t: w.a, s: k[0], z: k[1], o: l.map(function(x){ return x.b; }), a: l.indexOf(w) }; } }
    return null;
  }
  function turn(st, C, P){   // 換 st.cur 的回合
    st.tn++; st.sn = 0; st.ac = 0; st.sk = 0; st.ph = "start"; log(st, { t: "turn", a: st.cur }); if(st.stop){ log(st, { t: "final", a: st.cur }); st.q.push({ t: "dmg", to: st.cur, src: -1 }); }
    st.q.push({ t: "judge" });
  }
  function win(st){
    var u = up(st), z = st.rl.indexOf("Z"); if(st.win) return true;
    if(st.md === "team"){ if(!u.some(function(i){ return st.rl[i] === "A"; })) st.win = "B"; else if(!u.some(function(i){ return st.rl[i] === "B"; })) st.win = "A"; }
    else if(!st.al[z]) st.win = u.length === 1 && st.rl[u[0]] === "N" ? "N" : "F"; else if(!u.some(function(i){ return st.rl[i] === "F" || st.rl[i] === "N"; })) st.win = "Z";
    return !!st.win;
  }
  function can(st, i, c, need){ var x = DECK[c], h = st.hr[i]; if(!x) return false; return x.k === need || (need === "sha" && ((h === "guanyu" && x.r) || (h === "zhaoyun" && x.k === "shan"))) || (need === "shan" && h === "zhaoyun" && x.k === "sha") || (need === "tao" && h === "huatuo" && x.r); }
  function has(st, i, need){ return st.h[i].filter(function(c){ return can(st, i, c, need); }); }
  function ask(st, o){ st.ask = o; st.kn++; }
  function run(st, C, P){
    var g = 0; while(!st.ask && !st.win && st.q.length && g++ < 300){
      var e = st.q.shift(), to = e.to, x; if(to != null && !st.al[to] && e.t !== "duel") continue; if(!st.al[st.cur] && ["judge", "draw", "end", "fin"].indexOf(e.t) >= 0) continue;
      if(e.t === "hit"){   // 要 e.need 張 e.k 才躲得掉
        if(e.k === "shan" && e.sha != null){ var ig = st.eq[e.src].w != null && DECK[st.eq[e.src].w].k === "jianw", am = st.eq[to].a != null ? DECK[st.eq[to].a].k : ""; if(am === "dun" && !ig && !DECK[e.sha].r){ log(st, { t: "block", a: to }); continue; } }
        else ig = false;
        if(e.k === "shan" && st.eq[to].a != null && DECK[st.eq[to].a].k === "bagua" && !ig && !e.bg){ e.bg = 1; if(Math.random() < 0.5){ log(st, { t: "bagua", a: to }); if(--e.need > 0) st.q.unshift(e); continue; } }
        if(has(st, to, e.k).length < e.need){ st.q.unshift({ t: "dmg", to: to, src: e.src }); continue; }
        ask(st, { t: e.k, s: [to], src: e.src, e: e });
      } else if(e.t === "duel"){
        if(!st.al[to] || !st.al[e.src]) continue; if(!has(st, to, "sha").length){ st.q.unshift({ t: "dmg", to: to, src: e.src }); continue; } ask(st, { t: "sha", s: [to], src: e.src, e: e });
      } else if(e.t === "dmg"){
        st.hp[to]--; log(st, { t: "dmg", a: to, b: e.src }); if(st.hp[to] <= 0) st.q.unshift({ t: "dying", to: to, src: e.src }, { t: "after", to: to, src: e.src }); else st.q.unshift({ t: "after", to: to, src: e.src });
      } else if(e.t === "after"){
        if(st.hr[to] === "caocao"){ draw(st, to, 1); log(st, { t: "skill", a: to }); } if(st.hr[to] === "xiahou" && e.src >= 0 && e.src !== to && st.al[e.src] && !e.x && Math.random() < 0.5){ log(st, { t: "skill", a: to }); st.q.unshift({ t: "dmg", to: e.src, src: to }); }
      } else if(e.t === "dying"){
        if(st.hp[to] > 0) continue; x = up(st).filter(function(i){ return has(st, i, "tao").length && !(e.no || []).some(function(z){ return z === i; }); }); if(x.length) ask(st, { t: "tao", s: x, src: to, e: e }); else die(st, to, e.src);
      } else if(e.t === "judge"){
        if(st.le[st.cur] >= 0){ st.dis.push(st.le[st.cur]); st.le[st.cur] = -1; x = Math.random() < 0.5; log(st, { t: x ? "lazy" : "awake", a: st.cur }); st.skip = x; } else st.skip = false;
        st.qz = C.quiz ? question(st, P) : null; if(st.qz) ask(st, { t: "quiz", s: [st.cur], src: st.cur, e: {} }); else st.q.push({ t: "draw", n: 2 });
      } else if(e.t === "draw"){
        x = st.hr[st.cur]; var n = e.n + (x === "zhouyu" || x === "zhuge" ? 1 : 0); if(x === "zhangliao"){ var m = up(st).filter(function(i){ return i !== st.cur && st.h[i].length && !(st.md === "team" && st.rl[i] === st.rl[st.cur]); }).sort(function(a, b){ return st.h[b].length - st.h[a].length; })[0]; if(m != null){ n--; st.h[st.cur].push(st.h[m].splice(Math.floor(Math.random() * st.h[m].length), 1)[0]); log(st, { t: "raid", a: st.cur, b: m }); } }
        draw(st, st.cur, n); log(st, { t: "draw", a: st.cur, c: n }); if(st.skip) st.q.push({ t: "end" }); else { st.ph = "play"; st.kn++; return; }
      } else if(e.t === "end"){
        x = st.cur; if(st.h[x].length > cap(st, x)){ ask(st, { t: "disc", s: [x], src: x, n: st.h[x].length - cap(st, x), e: {} }); continue; } st.q.push({ t: "fin" });
      } else if(e.t === "fin"){ if(st.hr[st.cur] === "diaochan" && st.al[st.cur]){ draw(st, st.cur, 1); log(st, { t: "skill", a: st.cur }); } nextTurn(st, C, P); }
    }
    if(!st.win && !st.ask && !st.q.length && st.ph !== "pick"){ if(!st.al[st.cur]) { nextTurn(st, C, P); run(st, C, P); } else if(st.ph === "play") st.kn++; }
  }
  function cap(st, i){ return Math.max(0, st.hp[i]) + (st.hr[i] === "zhouyu" ? 1 : 0); }
  function nextTurn(st, C, P){ st.ask = null; do st.cur = (st.cur + 1) % st.n; while(!st.al[st.cur]); turn(st, C, P); }
  function die(st, i, src){
    st.al[i] = 0; st.hp[i] = 0; log(st, { t: "die", a: i, b: src, c: st.rl[i] }); st.dis = st.dis.concat(st.h[i]); st.h[i] = []; ["w", "a"].forEach(function(k){ if(st.eq[i][k] != null) st.dis.push(st.eq[i][k]); }); st.eq[i] = {}; if(st.le[i] >= 0){ st.dis.push(st.le[i]); st.le[i] = -1; }
    if(src >= 0 && src !== i) st.ki[src]++; if(win(st)) return;
    if(src >= 0 && st.al[src]){ if(st.rl[i] === "F"){ draw(st, src, 3); log(st, { t: "prize", a: src }); } else if(st.rl[i] === "C" && st.rl[src] === "Z"){ st.dis = st.dis.concat(st.h[src]); st.h[src] = []; log(st, { t: "sorry", a: src }); } }
  }
  function legal(st, i, k, j){   // j 能不能當 k 的對象
    if(j === i || !st.al[j]) return false; if((k === "sha" || k === "juedou") && st.hr[j] === "zhuge" && !st.h[j].length) return false; if(k === "chai" || k === "shun") return !!(st.h[j].length || st.eq[j].w != null || st.eq[j].a != null); if(k === "le") return st.le[j] < 0; return true;
  }
  function usable(st, i, c, as){   // 自己的回合能不能出這張（as：當成哪一種牌）
    var x = DECK[c]; if(!x || (as !== x.k && !can(st, i, c, as)) || !K[as] || as === "shan") return false; if(as === "sha" && st.sn > 0 && st.hr[i] !== "zhangfei" && !(st.eq[i].w != null && DECK[st.eq[i].w].k === "nu")) return false; if(as === "tao") return st.hp[i] < st.mx[i];
    if(K[as].t){ for(var j = 0; j < st.n; j++) if(legal(st, i, as, j)) return true; return false; } return true;
  }
  function blame(st, i, j, w){ var z = st.rl.indexOf("Z"); if(z < 0 || i === z) return; if(j === z) st.sus[i] += w; else if(st.sus[j] > 0) st.sus[i] -= w; else if(st.sus[j] < 0) st.sus[i] += w; }
  function act(P, C, st, i, v){
    var a = st.ask, c = v.c, x = DECK[c], j, k, q; if(st.win) return false;
    if(st.ph === "pick"){ if(st.hr[i] || st.op[i].indexOf(v.h) < 0) return false; st.hr[i] = v.h; if(st.hr.every(Boolean)){ begin(st, C); run(st, C, P); } return true; }
    if(a){
      if(a.s.indexOf(i) < 0) return false;
      if(a.t === "quiz"){ k = v.a === st.qz.a; log(st, { t: k ? "right" : "wrong", a: i }); st.qa[i] = (k ? "答對了 Right: " : "答案 Answer: ") + (st.qz.s === "i" || st.qz.z === "i" ? "" : st.qz.t + " ＝ ") + (st.qz.z === "i" ? "" : st.qz.o[st.qz.a]); st.ask = null; st.q.push({ t: "draw", n: k ? 3 : 2 }); run(st, C, P); return true; }
      if(a.t === "disc"){ q = Array.isArray(v.cs) ? v.cs.filter(function(z, y){ return v.cs.indexOf(z) === y && st.h[i].indexOf(z) >= 0; }) : []; if(q.length !== a.n) return false; q.forEach(function(z){ drop(st, i, z); }); log(st, { t: "disc", a: i, c: q.length }); st.ask = null; st.q.push({ t: "fin" }); run(st, C, P); return true; }
      if(v.k === "no"){ a.s = a.s.filter(function(z){ return z !== i; }); if(a.t === "tao"){ a.e.no = (a.e.no || []).concat(i); if(a.s.length) return true; st.ask = null; st.q.unshift(a.e); } else { st.ask = null; st.q.unshift({ t: "dmg", to: i, src: a.src }); } run(st, C, P); return true; }
      if(st.h[i].indexOf(c) < 0 || !can(st, i, c, a.t)) return false; drop(st, i, c); log(st, { t: "resp", a: i, b: a.src, c: c, k: a.t }); st.ask = null;
      if(a.t === "tao"){ st.hp[a.src]++; if(st.rl[a.src] === "Z" && i !== a.src) st.sus[i] -= 2; st.q.unshift(a.e); } else if(a.e.t === "duel") st.q.unshift({ t: "duel", to: a.src, src: i }); else { if(--a.e.need > 0) st.q.unshift(a.e); }
      run(st, C, P); return true;
    }
    if(i !== st.cur || st.ph !== "play") return false; st.ac++;
    if(v.k === "e"){ st.ph = "end"; st.q.push({ t: "end" }); st.kn++; run(st, C, P); return true; }
    if(v.k === "s"){
      k = st.hr[i]; q = (v.cs || []).filter(function(z, y){ return v.cs.indexOf(z) === y && st.h[i].indexOf(z) >= 0; }); if(st.sk) return false;
      if(k === "liubei"){ j = v.to; if(q.length !== 2 || j === i || !st.al[j]) return false; q.forEach(function(z){ st.h[i].splice(st.h[i].indexOf(z), 1); st.h[j].push(z); }); st.hp[i] = Math.min(st.mx[i], st.hp[i] + 1); log(st, { t: "skill", a: i, b: j }); }
      else if(k === "sunquan"){ if(!q.length) return false; q.forEach(function(z){ drop(st, i, z); }); draw(st, i, q.length); log(st, { t: "skill", a: i }); }
      else if(k === "huanggai"){ log(st, { t: "skill", a: i }); st.hp[i]--; draw(st, i, 3); if(st.hp[i] <= 0) st.q.push({ t: "dying", to: i, src: -1 }); } else return false;
      st.sk = 1; run(st, C, P); if(!st.ask) st.kn++; return true;
    }
    if(v.k !== "c" || st.h[i].indexOf(c) < 0) return false; k = v.as && v.as !== x.k ? v.as : x.k; if(!usable(st, i, c, k)) return false; j = Number(v.to); if(K[k].t && !legal(st, i, k, j)) return false;
    st.h[i].splice(st.h[i].indexOf(c), 1); if(K[k].q){ if(st.eq[i][K[k].q] != null) st.dis.push(st.eq[i][K[k].q]); st.eq[i][K[k].q] = c; } else if(k === "le") st.le[j] = c; else st.dis.push(c);
    log(st, { t: "use", a: i, b: K[k].t ? j : -1, c: c, k: k }); if(k === "sha" || k === "juedou" || k === "chai" || k === "shun" || k === "le") blame(st, i, j, k === "sha" || k === "juedou" ? 2 : 1);
    if(st.hr[i] === "huangyue" && ["sha", "tao"].indexOf(k) < 0 && !K[k].q) draw(st, i, 1);
    var ot = []; for(q = 1; q < st.n; q++) if(st.al[(i + q) % st.n]) ot.push((i + q) % st.n);
    if(k === "sha"){ st.sn++; st.q.push({ t: "hit", k: "shan", to: j, src: i, need: st.hr[i] === "lubu" ? 2 : 1, sha: c }); }
    else if(k === "tao") st.hp[i]++; else if(k === "wu") draw(st, i, 2); else if(k === "juedou") st.q.push({ t: "duel", to: j, src: i });
    else if(k === "nan" || k === "jian") ot.forEach(function(z){ st.q.push({ t: "hit", k: k === "nan" ? "sha" : "shan", to: z, src: i, need: 1 }); });
    else if(k === "yuan") ot.concat(i).forEach(function(z){ st.hp[z] = Math.min(st.mx[z], st.hp[z] + 1); });
    else if(k === "chai" || k === "shun"){ var g = (v.g === "w" || v.g === "a") && st.eq[j][v.g] != null ? v.g : st.h[j].length ? "h" : st.eq[j].w != null ? "w" : "a", y; if(g === "h") y = st.h[j].splice(Math.floor(Math.random() * st.h[j].length), 1)[0]; else { y = st.eq[j][g]; delete st.eq[j][g]; } if(k === "chai"){ st.dis.push(y); log(st, { t: "lose", a: j, c: y }); } else st.h[i].push(y); }
    run(st, C, P); if(!st.ask && !st.win && st.cur === i && st.ph === "play") st.kn++; return true;
  }
  function wait(st, C){ var a = st.ask, s = C.sec; if(st.ph === "pick") return { k: "k0", seats: st.hr.map(function(h, i){ return h ? -1 : i; }).filter(function(i){ return i >= 0; }), sec: 40, fast: 1 }; if(a) return { k: "k" + st.kn, seats: a.s, sec: a.t === "quiz" ? 25 : a.t === "disc" ? 25 : 18, fast: 1 }; return { k: "k" + st.kn, seats: [st.cur], sec: s ? (st.ac ? Math.max(25, Math.round(s * 0.6)) : s) : 0 }; }
  function late(P, C, st, i){
    var a = st.ask; if(st.ph === "pick"){ act(P, C, st, i, { h: st.op[i][0] }); return; } if(!a){ act(P, C, st, i, { k: "e" }); return; }
    if(a.t === "quiz") act(P, C, st, i, { a: -1 }); else if(a.t === "disc") act(P, C, st, i, { cs: worst(st, i, a.n) }); else act(P, C, st, i, { k: "no" });
  }
  function worst(st, i, n){ var V = { tao: 9, shan: 6, sha: 5, wu: 8, nu: 4 }; return st.h[i].slice().sort(function(a, b){ return (V[DECK[a].k] || 3) - (V[DECK[b].k] || 3); }).slice(0, n); }
  // ---------- 電腦：foe > 0 想打，< 0 自己人 ----------
  function foe(st, i, j){
    var r = st.rl[i], z = st.rl.indexOf("Z"), u = up(st).length, s = st.sus[j]; if(st.md === "team") return st.rl[j] === r ? -5 : 3; if(r === "F") return j === z ? 4 : s < 0 ? 2 : s > 0 ? -3 : 0.4;
    if(r === "N") return u === 2 ? 4 : j === z ? -1 : 1.5; if(r === "C" && j === z) return -9; return s > 0 ? 2 + s * 0.2 : s < 0 ? -2 : u <= 3 || st.tn > 8 ? 0.5 : 0;
  }
  function bot(P, C, st, i){
    var a = st.ask, h = st.h[i], best = null, m; if(st.ph === "pick") return { h: st.op[i][Math.floor(Math.random() * st.op[i].length)] };
    if(a){ if(a.t === "quiz") return { a: Math.random() < ({ easy: 0.4, mid: 0.65, hard: 0.9 }[C.lv] || 0.65) ? st.qz.a : -1 }; if(a.t === "disc") return { cs: worst(st, i, a.n) }; m = has(st, i, a.t).sort(function(x, y){ return (DECK[x].k === a.t ? 0 : 1) - (DECK[y].k === a.t ? 0 : 1); }); if(!m.length) return { k: "no" }; if(a.t === "tao" && a.src !== i && foe(st, i, a.src) >= -0.9) return { k: "no" }; if(a.t !== "tao" && C.lv === "easy" && Math.random() < 0.3 && st.hp[i] > 1) return { k: "no" }; if(a.t === "sha" && a.e.t === "duel" && foe(st, i, a.src) < -4) return { k: "no" }; return { k: "c", c: m[0] }; }
    var ts = up(st).filter(function(j){ return j !== i; }).map(function(j){ return { j: j, f: foe(st, i, j) + (st.hp[j] <= 1 ? 0.6 : 0) + Math.random() * 0.3 }; }), sum = ts.reduce(function(x, t){ return x + t.f; }, 0);
    function add(v, p){ if(!best || p > best.p) best = { v: v, p: p }; } function tgt(k){ return ts.filter(function(t){ return t.f > 0.55 && legal(st, i, k, t.j); }).sort(function(x, y){ return y.f - x.f; })[0]; }
    if(C.lv === "easy" && st.ac > 1 && Math.random() < 0.35) return { k: "e" };
    if(!st.sk){ if(st.hr[i] === "huanggai" && st.hp[i] > 2) add({ k: "s" }, 6); if(st.hr[i] === "sunquan" && st.ac > 0){ m = h.filter(function(c){ return DECK[c].k !== "tao" && DECK[c].k !== "shan"; }); if(m.length) add({ k: "s", cs: m }, 0.5); } if(st.hr[i] === "liubei" && st.hp[i] < st.mx[i] && h.length >= 4){ var fr = ts.filter(function(t){ return t.f < 0; })[0]; if(fr) add({ k: "s", cs: worst(st, i, 2), to: fr.j }, 2); } }
    h.forEach(function(c){ var k0 = DECK[c].k; [k0, "sha"].forEach(function(k, z){ if((z && k0 === "sha") || (z && (k0 === "tao" || K[k0].q)) || !usable(st, i, c, k)) return; var t = K[k].t ? tgt(k) : null; if(K[k].t && !t) return; var p = { tao: 9, wu: 8, shun: 7, chai: 6.5, le: 6, juedou: has(st, i, "sha").length > 1 ? 4 : 1, sha: z ? 4 : 5, nu: st.eq[i].w == null ? 7.5 : 0, jianw: st.eq[i].w == null ? 7.4 : 0, bagua: st.eq[i].a == null ? 7.6 : 0, dun: st.eq[i].a == null ? 7.5 : 0, nan: sum > 0 ? 3 : 0, jian: sum > 0 ? 3 : 0, yuan: sum < 0 || st.hp[i] < 2 ? 2 : 0 }[k]; if(p > 0) add({ k: "c", c: c, as: k, to: t ? t.j : -1 }, p + Math.random() * 0.2); }); });
    return best ? best.v : { k: "e" };
  }
  function over(st){ if(!st.win) return null; return st.rl.map(function(r, i){ var w = r === st.win || (st.win === "Z" && r === "C"); return { s: w ? 100 : Math.min(60, 30 + st.ki[i] * 10), j: R[r].n + "・" + (H[st.hr[i]] || {}).n + (w ? "・贏" : "") + (st.ki[i] ? "・打敗 " + st.ki[i] + " 人" : "") }; }); }
  function pub(st){ return { md: st.md, hr: st.hr, hp: st.hp, mx: st.mx, al: st.al, hn: st.h.map(function(h){ return h.length; }), eq: st.eq, le: st.le, rl: st.rl.map(function(r, i){ return r === "Z" || st.md === "team" || !st.al[i] || st.win ? r : ""; }), cur: st.cur, ph: st.ph, pile: st.pile.length, lg: st.lg, ask: st.ask ? { t: st.ask.t, s: st.ask.s, src: st.ask.src, n: st.ask.n || (st.ask.e && st.ask.e.need) || 1 } : null, stop: st.stop ? 1 : 0, win: st.win, sn: st.sn, sk: st.sk, tn: st.tn }; }
  function priv(st, i){ var q = st.ask && st.ask.t === "quiz" && st.cur === i ? st.qz : null; return { h: st.h[i], r: st.rl[i], op: st.ph === "pick" ? st.op[i] : null, qz: q ? { t: q.t, s: q.s, z: q.z, o: q.o } : null, qa: st.qa[i] }; }

  // ---------- 畫面 ----------
  function pic(id, e, cls){ return ART[id] ? '<img class="' + (cls || "") + '" src="' + ART[id] + '" alt="" draggable="false">' : '<span class="em ' + (cls || "") + '"></span>'; }
  function card(c, attr, cls){ var x = DECK[c], k = K[x.k]; return '<button type="button" class="sg-c ' + (x.r ? "r" : "b") + (k.q ? " q" : "") + ' ' + (cls || "") + '" ' + (attr || 'tabindex="-1"') + '><i>' + (x.r ? "♥︎" : "♠︎") + '</i>' + pic(x.k, k.e) + '<b class="n' + k.n.length + '">' + k.n + '</b><small>' + k.en + '</small></button>'; }
  function badge(r){ return MG.Stage.role(r, R, r ? R[r].en.split(" ")[0] : ""); }
  function seat(t, i, my, cls){
    var h = H[t.hr[i]], hp = t.hp[i] || 0, mx = t.mx[i] || 0, hs = ""; for(var k = 0; k < mx; k++) hs += '<i class="' + (k < hp ? "on" : "") + '"></i>'; var wait = t.w.indexOf(i) >= 0;
    return '<button type="button" class="sg-p' + (t.al[i] ? "" : " dead") + (wait ? " on" : "") + (i === t.cur && t.ph !== "pick" ? " cur" : "") + (i === my ? " me" : "") + ' ' + (cls || "") + '" data-seat="' + i + '"><span class="pt">' + (h ? pic(t.hr[i], h.e) : MG.Stage.ic("unknown")) + '</span><span class="nm">' + (t.bt[i] ? MG.Stage.ic("bot") : t.aw[i] ? MG.Stage.ic("sleep") : "") + esc(t.nm[i]) + '</span><span class="hn">' + (h ? h.n + ' ' + h.en : "選武將中 Choosing") + '</span>' + badge(i === my && t.myr ? t.myr : t.rl[i]) + '<span class="hp">' + hs + '</span><span class="ct">' + MG.Stage.ic("cards") + (t.hn[i] || 0) + ["w", "a"].map(function(q){ return t.eq[i] && t.eq[i][q] != null ? ' <em>' + pic(DECK[t.eq[i][q]].k, K[DECK[t.eq[i][q]].k].e) + K[DECK[t.eq[i][q]].k].n + '</em>' : ''; }).join("") + (t.le[i] >= 0 ? ' <em class="lz">' + pic("le", "") + '樂</em>' : '') + '</span>' + (t.al[i] ? '' : '<span class="x">倒下 Out</span>') + '</button>';
  }
  function line(t, l){
    var A = '<b>' + esc(t.nm[l.a]) + '</b>', B = l.b >= 0 ? '<b>' + esc(t.nm[l.b]) + '</b>' : "", k = l.k ? K[l.k] : l.c != null && DECK[l.c] ? K[DECK[l.c].k] : null, h = H[t.hr[l.a]] || {};
    switch(l.t){
      case "turn": return A + ' 的回合 turn'; case "final": return '決戰！' + A + ' 扣 1 血 Final battle: −1 HP'; case "use": return A + (B ? ' 對 ' + B : '') + ' 用了「' + k.n + '」 used ' + k.en; case "resp": return A + ' 出了「' + k.n + '」 played ' + k.en; case "dmg": return '💥 ' + A + ' 扣 1 血 lost 1 HP'; case "die": return '☠️ ' + A + '（' + R[l.c].n + ' ' + R[l.c].en + '）倒下了 is out'; case "skill": return '✨ ' + A + ' 用了技能「' + h.s + '」 used a skill'; case "bagua": return '☯️ ' + A + ' 的八卦陣自動閃開了 dodged automatically'; case "block": return '🛡️ ' + A + ' 的仁王盾擋住了 blocked it'; case "lazy": return '🛋️ ' + A + ' 這回合不能出牌 cannot play this turn'; case "awake": return A + ' 沒有偷懶，照常出牌 can play as usual'; case "raid": return '🌪️ ' + A + ' 拿走 ' + B + ' 1 張牌 took a card'; case "right": return '✅ ' + A + ' 答對了，多抽 1 張 Correct! +1 card'; case "wrong": return '❌ ' + A + ' 沒有答對 did not get it'; case "draw": return A + ' 抽了 ' + l.c + ' 張牌 drew ' + l.c; case "disc": return A + ' 丟掉 ' + l.c + ' 張牌 discarded ' + l.c; case "lose": return A + ' 被丟掉「' + k.n + '」 lost ' + k.en; case "prize": return '🎁 ' + A + ' 打敗反賊，抽 3 張牌 drew 3'; case "sorry": return A + ' 打倒了自己的忠臣，手牌全部丟掉 lost all cards';
    } return "";
  }
  function mid(t, big){
    var l = t.lg, c = null, n = big ? 6 : 4; for(var i = l.length - 1; i >= 0 && l[i].t !== "turn"; i--) if(l[i].t === "use" || l[i].t === "resp"){ c = l[i]; break; }
    return '<div class="sg-m">' + (t.stop ? '<div class="sg-f">決戰！每個人回合開始扣 1 血 Final battle: lose 1 HP at the start of your turn</div>' : '') + '<div class="sg-mc">' + (c ? card(c.c, "", "big") : '<div class="sg-dk"><small>' + t.pile + '</small></div>') + '</div><ul>' + l.slice(-n).map(function(x, q, a){ return '<li class="' + (q === a.length - 1 ? "new " : "") + x.t + '">' + MG.Stage.mark(line(t, x)) + '</li>'; }).join("") + '</ul></div>';
  }
  function waitText(t, my){
    var a = t.ask, me = t.w.indexOf(my) >= 0, S = a && a.src >= 0 ? '<b>' + esc(t.nm[a.src]) + '</b>' : ""; if(t.ph === "pick") return me ? '選一個武將 Choose your hero' : '等其他人選武將… Waiting for others…';
    if(!me){ if(!t.al[my] && my >= 0) return '你倒下了，看看誰會贏！ You are out. Watch who wins!'; return '等 ' + t.w.map(function(i){ return esc(t.nm[i]); }).join("、") + '… Waiting…'; }
    if(!a) return '換你出牌！ Your turn!<small class="hw">點亮的牌 → 選一個人 → 按「出牌」。沒有事做就按「結束回合」<br>Tap a bright card, choose a player, then Play</small>'; if(a.t === "quiz") return '答對多抽 1 張牌 Answer correctly for 1 extra card'; if(a.t === "disc") return '手牌太多了，丟掉 ' + a.n + ' 張 Discard ' + a.n + ' card(s)'; if(a.t === "tao") return a.src === my ? '你快死了！要用「桃」嗎？ You are dying! Use a Peach?' : S + ' 快死了，要用「桃」救他嗎？ is dying. Save them with a Peach?';
    return S + (a.t === "shan" ? ' 攻擊你！要出 ' + a.n + ' 張「閃」 attacks you! Play ' + a.n + ' Dodge' : ' 攻擊你！要出「殺」 attacks you! Play a Slash');
  }
  function ui(x){
    var sel = [], to = -1, as = "", g = "", last = 0, pv = "";
    function st(){ var t = x.t; return { n: t.n, hr: t.hr, h: t.hn.map(function(n, i){ return i === x.me.p ? x.me.h : { length: n }; }), eq: t.eq, hp: t.hp, mx: t.mx, al: t.al, le: t.le, sn: t.sn }; }
    function skill(){ return pv === "skill"; }
    function forms(c){ var s = st(), i = x.me.p, k = DECK[c].k, r = []; if(usable(s, i, c, k)) r.push(k); ["sha", "tao"].forEach(function(z){ if(z !== k && can(s, i, c, z) && usable(s, i, c, z)) r.push(z); }); return r; }
    function sounds(t){ t.lg.forEach(function(l){ if(l.n <= last) return; if(last){ if(l.t === "right" && l.a === x.me.p) MG.beep("ok"); } }); if(t.lg.length) last = t.lg[t.lg.length - 1].n; }
    function render(nk){
      var hh = !nk && x.newHint && x.newHint(), t = x.t, me = x.me, i = me.p, my = x.my(), a = t.ask, h = H[t.hr[i]], html, mode = !my ? "" : t.ph === "pick" ? "pick" : a ? a.t : "play"; t.myr = me.r; if(nk){ sel = []; to = -1; as = ""; g = ""; pv = ""; } sel = sel.filter(function(c){ return me.h.indexOf(c) >= 0; }); sounds(t);
      if(hh && t.ph !== "pick"){ sel = hh.cs || (hh.c != null ? [hh.c] : []); to = hh.to >= 0 ? hh.to : -1; as = hh.as || ""; g = hh.g || ""; pv = hh.k === "s" ? "skill" : ""; MG.toast(hh.k === "e" || hh.k === "no" ? (hh.k === "e" ? "沒有特別好的牌，可以結束回合 Nothing good to play. You can end your turn" : "建議不要出 Better not to play") : hh.a != null ? "這一題要自己想喔！ Try this one yourself" : "選好了，可以的話就按紅色的按鈕 Picked for you. Tap the red button", 2200); }
      if(t.ph === "pick"){
        x.el.innerHTML = '<div class="sg-goal" style="border-color:' + R[me.r].c + '">你是 You are ' + badge(me.r) + '<br>' + R[me.r].g + ' <small>' + R[me.r].ge + '</small>' + (t.md === "role" ? '<br><small>' + (me.r === "Z" ? "大家都知道你是主公。 Everyone knows you are the lord." : "不要讓別人知道！ Keep it secret!") + '</small>' : '') + '</div><div class="sg-msg' + (my ? " me" : "") + '">' + waitText(t, i) + '</div>' + (my && me.op ? '<div class="sg-pk">' + me.op.map(function(k){ var z = H[k]; return '<button type="button" class="sg-hero" data-hero="' + k + '"><span class="pt">' + pic(k, z.e) + '</span><span class="in"><b>' + z.n + '</b><small>' + z.en + '</small><span class="hp">' + new Array(z.hp + 1).join(MG.Stage.ic("hp")) + '</span><em>' + z.s + '</em><p>' + z.d + '</p><p class="en">' + z.de + '</p></span></button>'; }).join("") + '</div>' : '<div class="tg-st">' + t.nm.map(function(n, q){ return '<div class="tg-p' + (t.hr[q] ? "" : " on") + '"><b>' + esc(n) + '</b><small>' + (t.hr[q] ? H[t.hr[q]].n + ' ' + H[t.hr[q]].en : '選武將中…') + '</small></div>'; }).join("") + '</div>'); return;
      }
      var c = sel[0], fm = mode === "play" && c != null && !skill() ? forms(c) : [], k = "", needT = false, ok = false, tip = ""; if(fm.length){ if(fm.indexOf(as) < 0) as = fm[0]; k = as; needT = !!K[k].t; } if(skill()) needT = t.hr[i] === "liubei";
      function tg(j){ if(!my || mode !== "play") return ""; if(skill()) return needT && j !== i && t.al[j] ? (to === j ? "tg pick" : "tg") : ""; return k && needT && legal(st(), i, k, j) ? (to === j ? "tg pick" : "tg") : ""; }
      var ord = []; for(var q = 1; q < t.n; q++) ord.push((i + q) % t.n);
      html = '<div class="sg-tb n' + (t.n - 1) + '">' + ord.map(function(j){ return seat(t, j, i, tg(j)); }).join("") + '</div>' + mid(t) + '<div class="sg-msg' + (t.w.indexOf(i) >= 0 ? " me" : "") + '">' + waitText(t, i) + (me.qa && t.cur === i && t.ph === "play" && !t.ask ? '<small class="qa">' + esc(me.qa) + '</small>' : '') + '</div>';
      if(mode === "quiz" && me.qz) html += '<div class="sg-qz"><div class="qt">' + side(me.qz.t, me.qz.s) + '</div><div class="qo">' + me.qz.o.map(function(o, z){ return '<button type="button" class="mg-btn" data-ans="' + z + '">' + side(o, me.qz.z) + '</button>'; }).join("") + '</div></div>';
      if(c != null && mode !== "disc") tip = '<b>' + K[k || DECK[c].k].n + ' ' + K[k || DECK[c].k].en + '</b>　' + K[k || DECK[c].k].d + '<span class="en">' + K[k || DECK[c].k].de + '</span>'; if(skill()) tip = '<b>' + h.s + '</b>　' + h.d + '<span class="en">' + h.de + '</span>';
      var bt = "";
      if(mode === "play"){
        if(skill()){ ok = t.hr[i] === "liubei" ? sel.length === 2 && to >= 0 : t.hr[i] === "sunquan" ? sel.length > 0 : true; bt = btn("useskill", "用技能 Use skill", ok, 1) + btn("cancel", "取消 Cancel", true); }
        else { ok = !!k && (!needT || to >= 0); if(fm.length > 1) bt += fm.map(function(z){ return '<button type="button" class="mg-btn' + (z === k ? " primary" : "") + '" data-as="' + z + '">當「' + K[z].n + '」 ' + K[z].en + '</button>'; }).join(""); if(ok && (k === "chai" || k === "shun") && (t.eq[to].w != null || t.eq[to].a != null)) bt += '<span class="sg-g">' + [["h", "手牌 Hand"], ["w", t.eq[to].w != null ? K[DECK[t.eq[to].w].k].n : ""], ["a", t.eq[to].a != null ? K[DECK[t.eq[to].a].k].n : ""]].filter(function(z){ return z[1] && (z[0] !== "h" || t.hn[to]); }).map(function(z, y){ if(!y && !g) g = z[0]; return '<button type="button" class="mg-btn sm' + (g === z[0] ? " primary" : "") + '" data-g="' + z[0] + '">' + z[1] + '</button>'; }).join("") + '</span>';
          bt += btn("play", needT && to < 0 ? "選一個人 Choose a player" : "出牌 Play", ok, 1) + (h.act && !t.sk ? btn("skill", h.s + " Skill", true) : "") + btn("end", "結束回合 End turn", true); }
      } else if(mode === "disc") bt = btn("disc", "丟掉 Discard " + sel.length + "/" + a.n, sel.length === a.n, 1); else if(mode && mode !== "quiz") bt = btn("resp", (a.t === "tao" ? "用桃 Use" : "出牌 Play"), c != null && can(st(), i, c, a.t), 1) + btn("no", a.t === "tao" ? "不用 No" : "不出，扣 1 血 Lose 1 HP", true);
      if(bt) bt += '<button type="button" class="mg-btn sm" data-hint="1">幫我想 Hint</button>'; html += (tip ? '<div class="sg-tip">' + tip + '</div>' : '') + (bt ? '<div class="sg-bt">' + bt + '</div>' : '') + '<div class="sg-me">' + seat(t, i, i, "mine") + '<div class="sg-sk"><b>' + h.s + '</b>' + h.d + '<span class="en">' + h.de + '</span><span class="gl" style="color:' + R[me.r].c + '">' + MG.Stage.ic("target") + R[me.r].g + ' <small>' + R[me.r].ge + '</small></span>' + MG.SgsStd.tools() + '</div></div>' + (t.al[i] ? '<div class="sg-h">' + me.h.map(function(z){ var dis = !my || mode === "quiz" ? "" : mode === "play" && !skill() ? (forms(z).length ? "" : "off") : a && a.t !== "disc" && a.t !== "quiz" ? (can(st(), i, z, a.t) ? "" : "off") : ""; return card(z, 'data-c="' + z + '"', (sel.indexOf(z) >= 0 ? "on " : "") + dis); }).join("") + '</div>' : ''); x.el.innerHTML = html; MG.Stage.sgs(x.el, t, i);
    }
    function side(v, s){ return s === "i" ? MG.picHtml(v) : esc(v); } function btn(a, l, ok, p){ return '<button type="button" class="mg-btn' + (p ? " primary" : "") + '" data-a="' + a + '"' + (ok ? "" : " disabled") + '>' + l + '</button>'; }
    function click(e){
      var b, t = x.t, my = x.my(), a = t.ask, mode = !my ? "" : a ? a.t : t.ph; if(e.target.closest("[data-hint]")){ x.hint(); return; } if(e.target.closest("[data-rule]")){ MG.SgsStd.rules(x, K, false); return; } function go(v){ x.act(v); sel = []; to = -1; as = ""; pv = ""; render(); }
      if((b = e.target.closest("[data-hero]"))){ if(my) go({ h: b.dataset.hero }); return; } if((b = e.target.closest("[data-ans]"))){ if(my) go({ a: Number(b.dataset.ans) }); return; }
      if((b = e.target.closest("[data-c]"))){ var c = Number(b.dataset.c), q = sel.indexOf(c); MG.beep("pop"); if(mode === "disc" || skill()){ if(q >= 0) sel.splice(q, 1); else if(mode === "disc" && sel.length >= a.n) sel = sel.slice(1).concat(c); else sel.push(c); } else { sel = q >= 0 ? [] : [c]; to = -1; as = ""; g = ""; } render(); return; }
      if((b = e.target.closest("[data-as]"))){ as = b.dataset.as; to = -1; render(); return; } if((b = e.target.closest("[data-g]"))){ g = b.dataset.g; render(); return; }
      if((b = e.target.closest("[data-a]"))){
        if(!my || b.disabled) return; switch(b.dataset.a){ case "play": go({ k: "c", c: sel[0], as: as, to: to, g: g }); break; case "end": go({ k: "e" }); break; case "skill": if(t.hr[x.me.p] === "huanggai" && t.hp[x.me.p] <= 1) MG.toast("小心！你只剩 1 血 Careful! Only 1 HP left", 3000); pv = "skill"; sel = []; to = -1; render(); break; case "cancel": pv = ""; sel = []; to = -1; render(); break; case "useskill": go({ k: "s", cs: sel, to: to }); break; case "disc": go({ cs: sel }); break; case "resp": go({ k: "c", c: sel[0] }); break; case "no": go({ k: "no" }); break; } return;
      }
      if((b = e.target.closest("[data-seat]"))){ var j = Number(b.dataset.seat); if(b.classList.contains("tg")){ to = to === j ? -1 : j; g = ""; MG.beep("pop"); render(); } else if(H[t.hr[j]]) MG.toast(H[t.hr[j]].n + "・" + H[t.hr[j]].s + "：" + H[t.hr[j]].d + " " + H[t.hr[j]].de, 4500); }
    }
    return { render: render, click: click };
  }
  function host(P, C, t){ return t.ph === "pick" ? MG.Table.seatsHtml(t, -1, function(i){ return t.hr[i] ? H[t.hr[i]].n : "選武將中 Choosing"; }) : '<div class="sg-tb host n' + t.n + '">' + t.nm.map(function(_, i){ return seat(t, i, -1); }).join("") + '</div>' + mid(t, true) + (t.res ? '' : '<div class="sg-msg">' + waitText(t, -1) + '</div>'); }
  MG.TG.sgs = {
    id: "sgs", title: "三國殺 Three Kingdoms", need: 0, info: { e: "⚔️", img: "sgs/menu.jpg", t: "三國殺", d: "選武將出牌對戰，猜誰是主公的敵人；有桌遊原版和簡化版" }, defaults: { ver: "std", mode: "role", size: 5, quiz: true, sec: 60, min: 15, lv: "mid", pace: 1.8, music: "adventure" }, words: words, away: 3,
    size: function(C){ return { min: C.mode === "team" ? 2 : 3, max: C.size, fill: 4, even: C.mode === "team" }; },
    setup: function(c, seg){ c = conf(c);
      var ver = '<div class="mg-opt"><label>版本</label><div>' + seg("sgs.ver", c.ver, [["std", "原版（桌遊標準版）"], ["easy", "簡化版（課堂用）"]]) + '<div class="note" style="margin-top:4px;">' + (c.ver === "std" ? '照桌遊標準版的規則：108 張牌、25 位武將，有距離、無懈可擊、判定。規則比較多，適合玩過或有時間慢慢玩的班。' : '沒有距離和無懈可擊，每位武將一個技能，可以加生詞題。第一次玩適合從這個開始。') + '</div></div>';
      if(c.ver === "std") return ver + '<label>一桌最多</label>' + seg("sgs.size", c.size, [[4, "4 人"], [5, "5 人"], [6, "6 人"], [7, "7 人"], [8, "8 人"]]) + '<label>出牌幾秒</label>' + seg("sgs.sec", c.sec, [[40, "40 秒"], [60, "60 秒"], [90, "90 秒"], [0, "不限時"]]) + '<label>電腦玩家</label><div>' + seg("sgs.lv", c.lv, [["easy", "簡單"], ["mid", "普通"], ["hard", "厲害"]]) + '</div>' + MG.Table.paceRow("sgs", c, seg) + '<div>' +
        '<div class="note" style="margin-top:6px;">人多會自動分桌，不到 4 人用電腦補。主公先從 5 位武將選 1 位，其他人從 3 位選 1 位。身分照人數分配：4 人是主公、忠臣、反賊、內奸各 1；5 人反賊 2；6 人反賊 3；7 人忠臣 2、反賊 3；8 人忠臣 2、反賊 4。5 人以上主公多 1 血。只有好處的技能（英姿、集智、連營、梟姬、閉月、天妒、克己）會自動發動。沒有時間上限，一局可能要 30 分鐘以上，老師可以隨時按「結束遊戲」。贏的人 100 分，輸的人 30 分，每打敗一個人加 10 分。老師的畫面可以投影，看不到手牌和身分，要一直開著。</div></div></div>';
      return ver + '<label>玩法</label><div>' + seg("sgs.mode", c.mode, [["role", "身分局（猜身分）"], ["team", "兩隊對戰（比較簡單）"]]) + '<div class="note" style="margin-top:4px;">' + (c.mode === "team" ? '紅隊對藍隊，誰和誰同隊大家都看得到，第一次玩適合從這個開始。' : '主公和忠臣一起對抗反賊和內奸；只有主公的身分是公開的。') + '</div></div>' +
        '<label>一桌最多</label>' + seg("sgs.size", c.size, c.mode === "team" ? [[4, "4 人（2 對 2）"], [6, "6 人（3 對 3）"]] : [[4, "4 人"], [5, "5 人"], [6, "6 人"]]) + '<label>生詞題</label><div>' + seg("sgs.quiz", c.quiz ? "1" : "0", [["1", "回合開始先答一題，答對多抽一張"], ["0", "不要題目"]]) + '</div>' +
        '<label>每回合幾秒</label>' + seg("sgs.sec", c.sec, [[40, "40 秒"], [60, "60 秒"], [90, "90 秒"], [0, "不限時"]]) + '<label>幾分鐘後決戰</label>' + seg("sgs.min", c.min, [[8, "8 分鐘"], [10, "10 分鐘"], [15, "15 分鐘"], [20, "20 分鐘"], [0, "不要"]]) + '<label>電腦玩家</label><div>' + seg("sgs.lv", c.lv, [["easy", "簡單"], ["mid", "普通"], ["hard", "厲害"]]) + '</div>' + MG.Table.paceRow("sgs", c, seg) + '<div>' +
        '<div class="note" style="margin-top:6px;">人多會自動分桌，不到 4 人用電腦補。每個人選一個武將，輪流抽牌、出牌，血扣完就倒下。這是簡化版：沒有距離、沒有「無懈可擊」，每個武將只有一個技能，牌的意思點一下就會顯示（中文＋English）。「決戰」是時間到以後每個人回合開始扣 1 血，讓遊戲快點結束。贏的人 100 分，輸的人 30 分，每打敗一個人加 10 分。老師的畫面可以投影，看不到手牌和身分，要一直開著。</div></div></div>'; },
    conf: conf, summary: summary, prep: prep, H: H, K: K, DECK: DECK, R: R, ART: ART, stage: function(el, t, i){ MG.Stage.sgs(el, t, i); }
  };
  // 原版（sgs-std.js）和簡化版接在同一個遊戲：看設定或牌局決定用哪一套
  var X = { init: init, act: act, wait: wait, late: late, bot: bot, pub: pub, priv: priv, over: over, host: host, ui: ui }, M = MG.TG.sgs;
  function S(std){ return std ? MG.SgsStd : X; }
  M.init = function(P, C, n){ return S(C.ver === "std").init(P, C, n); }; M.host = function(P, C, t){ return S(t.std).host(P, C, t); }; M.ui = function(x){ return S(x.C.ver === "std").ui(x); };
  ["act", "late", "bot"].forEach(function(k){ M[k] = function(P, C, st, i, v){ return S(st.std)[k](P, C, st, i, v); }; }); ["wait", "pub", "priv", "over"].forEach(function(k){ M[k] = function(st, a){ return S(st.std)[k](st, a); }; });
})();
