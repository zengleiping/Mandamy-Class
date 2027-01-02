/* 曼米中文 · 嗒寶（牌桌遊戲，底層在 table.js）：2～8 人同時搶，任兩張牌剛好有一個一樣的圖案，最快找到的人得手
   規則照桌遊的五種玩法：tower 收集塔、well 深井、potato 燙手山芋、gift 毒禮物、triplet 三張一樣
   原版 57 個圖案、55 張牌、一張 8 個；生詞版把圖案換成生詞（詞語、讀音、翻譯、圖片意思一樣就算同一個），詞少就用小一點的牌組
   圖案：老師生成的 icons/e/*.png，SY 裡寫「中文 檔名」，要剛好 57 個 */
(function(){
  var MG = window.MG, esc = MG.esc, cache = {}, cN = 0; MG.TG = MG.TG || {};
  var SY = "蘋果 apple|香蕉 banana|葡萄 grapes|西瓜 watermelon|草莓 strawberry|橘子 orange|鳳梨 pineapple|芒果 mango|桃子 peach|櫻桃 cherry|檸檬 lemon|奇異果 kiwi|梨子 pear|椰子 coconut|番茄 tomato|酪梨 avocado|小狗 dog|小貓 cat|兔子 rabbit|熊 bear|熊貓 panda|狐狸 fox|老虎 tiger|獅子 lion|牛 cow|豬 pig|青蛙 frog|猴子 monkey|雞 chicken|企鵝 penguin|大象 elephant|長頸鹿 giraffe|馬 horse|羊 sheep|烏龜 turtle|魚 fish|海豚 dolphin|蝴蝶 butterfly|蜜蜂 bee|鴨子 duck|老鼠 mouse|貓頭鷹 owl|蛇 snake|斑馬 zebra|鱷魚 crocodile|熱狗 hotdog|飯糰 riceball|三明治 sandwich|吐司 toast|漢堡 burger|拉麵 ramen|珍珠奶茶 bubbletea|鈴鐺 bell|鬧鐘 alarm|鑰匙 key|剪刀 scissors|雲 cloud".split("|").map(function(x){ var i = x.indexOf(" "); var f = x.slice(i + 1); return { z: x.slice(0, i), e: { hotdog: "hot dog", riceball: "rice ball", bubbletea: "bubble tea", alarm: "alarm clock" }[f] || f, img: "../icons/e/" + f + ".png" }; });
  var MD = { tower: ["收集塔", "The Tower", "中間的牌和自己的牌找一樣的，找到就把中間那張拿走。拿最多張的人贏。", "Match the middle card with your card to take it. Most cards wins."],
    well: ["深井", "The Well", "自己的牌和中間的牌找一樣的，找到就把自己的牌丟到中間。先丟完的人贏。", "Match your card with the middle card to throw yours away. First to run out wins."],
    potato: ["燙手山芋", "Hot Potato", "自己的牌和別人的牌找一樣的，找到就把手上的牌全部丟給他。五輪後拿到最少張的人贏。", "Match your card with someone's card, then give them all your cards. After 5 rounds, fewest cards wins."],
    gift: ["毒禮物", "Poisoned Gift", "中間的牌和別人的牌找一樣的，找到就把中間那張塞給他。拿最少張的人贏。", "Match the middle card with another player's card to give it to them. Fewest cards wins."],
    triplet: ["三張一樣", "Triplet", "桌上九張牌，找出有同一個圖案的三張牌，找到就拿走。拿最多張的人贏。", "Find 3 cards that share a picture and take them. Most cards wins."] };
  function conf(c){ c = c || {}; return { ver: c.ver === "vocab" ? "vocab" : "pic", mode: MD[c.mode] ? c.mode : "tower", len: c.len === "short" ? "short" : "full", min: c.min == null ? 10 : Number(c.min), bots: Number(c.bots) || 3, lv: c.lv || "mid", tables: Number(c.tables) || 0 }; }
  function summary(c){ c = conf(c); return "嗒寶 Dobble・" + (c.ver === "vocab" ? "生詞版 Vocabulary" : "原版 Pictures") + "・" + MD[c.mode][0] + " " + MD[c.mode][1] + (c.len === "short" ? "・短局 Short" : ""); }
  // 圖案先載好，不然牌翻開的時候還是空白的，網路快的人就佔便宜
  var pre = null; function preload(){ if(pre || !window.Image) return; pre = SY.map(function(x){ var i = new Image(); i.src = x.img; return i; }); }
  function prep(cfg){
    preload();
    var c = conf(cfg.dobble), ws = []; if(c.ver === "vocab"){ ws = MG.withPhon(MG.Stage.noEmoji(cfg.words), cfg.phon); if(!MG.Table.enough(ws, cfg.lang)){ c.ver = "pic"; ws = []; } }
    return { ver: c.ver, id: ++cN, lang: cfg.lang, words: ws };
  }
  // 牌組：q 是質數，q²+q+1 個圖案、一張 q+1 個，任兩張剛好一個一樣。st.sd 決定哪個圖案放哪個位置
  function norm(s){ return String(s || "").toLowerCase().replace(/\s+/g, ""); }
  function deck(P, sd){
    var key = P.id + "|" + sd; if(cache[key]) return cache[key]; var rng = MG.rng(sd), sy = [], q = 7, i, j, k, cs = [], a;
    if(P.ver === "vocab"){
      var seen = {}, use = []; MG.shuffle(P.words, rng).forEach(function(w){ var fs = ["w", "p", "t", "i"].map(function(k){ return { k: k, v: k === "t" ? MG.trOf(w, P.lang) : MG.sideText(w, k, P.lang) }; }).filter(function(x){ return x.v; }); if(fs.length < 3 || fs.some(function(x){ return seen[x.k + norm(x.v)]; })) return; fs.forEach(function(x){ seen[x.k + norm(x.v)] = 1; }); use.push({ w: w, fs: fs, z: w.w, e: MG.trOf(w, P.lang) }); });
      q = use.length >= 16 ? 5 : 3; sy = use.slice(0, q * q + q + 1);
    }
    a = MG.shuffle(SY, rng); while(sy.length < q * q + q + 1) sy.push(a.pop()); sy = MG.shuffle(sy, rng);
    a = []; for(i = 0; i <= q; i++) a.push(i); cs.push(a);
    for(i = 0; i < q; i++){ a = [0]; for(j = 0; j < q; j++) a.push(q + 1 + q * i + j); cs.push(a); }
    for(i = 0; i < q; i++) for(j = 0; j < q; j++){ a = [i + 1]; for(k = 0; k < q; k++) a.push(q + 1 + q * k + (i * k + j) % q); cs.push(a); }
    cs = MG.shuffle(cs, rng).map(function(c){ return MG.shuffle(c, rng); });
    return (cache[key] = { q: q, sy: sy, cs: cs });
  }
  function on(D, id){ return D.cs[id % D.cs.length]; }
  function has(D, id, s){ return id >= 0 && on(D, id).indexOf(s) >= 0; }
  function common(D, a, b){ return on(D, a).filter(function(s){ return has(D, b, s); }); }

  // ---------- 規則 ----------
  function rounds(C){ return C.len === "short" ? 3 : 5; }
  function init(P, C, n){
    var sd = MG.newSeed(), D = deck(P, sd), all = [], i, tot = C.mode === "well" ? Math.min(55, n * (C.len === "short" ? 6 : 99) + 1) : C.len === "short" && C.mode !== "potato" ? 25 + n : 55;
    for(i = 0; i < 55; i++) all.push(i); var st = { sd: sd, m: C.mode, n: n, tn: 1, lv: C.lv, pile: MG.shuffle(all), c: -1, top: [], h: [], cn: [], lg: null, rd: 1, end: false, vo: P.ver === "vocab" };
    st.pile = st.pile.slice(0, tot); if(C.mode === "triplet"){ st.tb = st.pile.splice(0, 9); for(i = 0; i < n; i++){ st.top.push(-1); st.cn.push(0); } refill(P, st); return st; }
    if(C.mode === "well"){ st.c = st.pile.shift(); var each = Math.floor(st.pile.length / n); for(i = 0; i < n; i++){ st.h.push(st.pile.splice(0, each)); st.top.push(st.h[i][0]); st.cn.push(each); } st.pile = []; return st; }
    if(C.mode === "potato"){ st.rds = rounds(C); for(i = 0; i < n; i++) st.cn.push(0); dealP(st); return st; }
    for(i = 0; i < n; i++){ st.top.push(st.pile.shift()); st.cn.push(C.mode === "tower" ? 1 : 1); } st.c = st.pile.shift(); return st;
  }
  function dealP(st){ var i; st.top = []; st.h = []; for(i = 0; i < st.n; i++){ st.top.push(st.pile.shift()); st.h.push(1); } }
  function trip(D, tb){ var by = {}, r = null; tb.some(function(id){ return on(D, id).some(function(s){ (by[s] = by[s] || []).push(id); if(by[s].length === 3){ r = { a: by[s], s: s }; return true; } return false; }); }); return r; }
  function refill(P, st){   // 補到九張；剛好沒有三張一樣的，就換掉三張
    var D = deck(P, st.sd), g = 0; while(st.tb.length < 9 && st.pile.length) st.tb.push(st.pile.shift());
    while(!trip(D, st.tb)){ if(!st.pile.length || g++ > 30){ st.end = true; return; } st.pile = st.pile.concat(st.tb.splice(0, 3)); st.tb = st.tb.concat(st.pile.splice(0, 3)); }
  }
  // 動作帶著牌的編號：慢了一步的話牌已經換了，就不算
  function act(P, C, st, i, v){
    var D = deck(P, st.sd), s = v && v.s, t, a; if(st.end || typeof s !== "number") return false; t = v.t;
    if(st.m === "tower" || st.m === "well"){
      if(v.c !== st.c || v.m !== st.top[i] || !has(D, v.c, s) || !has(D, v.m, s)) return false;
      if(st.m === "tower"){ st.top[i] = st.c; st.cn[i]++; if(st.pile.length) st.c = st.pile.shift(); else { st.c = -1; st.end = true; } }
      else { st.c = st.h[i].shift(); st.cn[i]--; st.top[i] = st.h[i].length ? st.h[i][0] : -1; if(!st.cn[i]) st.end = true; }
    } else if(st.m === "gift"){
      if(!(t >= 0 && t < st.n) || t === i || v.c !== st.c || v.m !== st.top[t] || !has(D, v.c, s) || !has(D, v.m, s)) return false;
      st.top[t] = st.c; st.cn[t]++; if(st.pile.length) st.c = st.pile.shift(); else { st.c = -1; st.end = true; }
    } else if(st.m === "potato"){
      if(!(t >= 0 && t < st.n) || t === i || st.top[i] < 0 || st.top[t] < 0 || v.c !== st.top[i] || v.m !== st.top[t] || !has(D, v.c, s) || !has(D, v.m, s)) return false;
      st.top[t] = st.top[i]; st.h[t] += st.h[i]; st.top[i] = -1; st.h[i] = 0; a = st.top.map(function(x, j){ return x >= 0 ? j : -1; }).filter(function(j){ return j >= 0; });
      if(a.length === 1){ st.cn[a[0]] += st.h[a[0]]; st.lo = { s: a[0], n: st.h[a[0]], rd: st.rd }; if(st.rd >= st.rds) st.end = true; else { st.rd++; dealP(st); } }
    } else {
      a = v.a; if(!Array.isArray(a) || a.length !== 3 || a[0] === a[1] || a[1] === a[2] || a[0] === a[2] || !a.every(function(id){ return st.tb.indexOf(id) >= 0 && has(D, id, s); })) return false;
      st.tb = st.tb.filter(function(id){ return a.indexOf(id) < 0; }); st.cn[i] += 3; refill(P, st);
    }
    st.lg = { n: st.tn, s: i, t: t == null ? -1 : t, y: s }; st.tn++; return true;
  }
  function bot(P, C, st, i){
    var D = deck(P, st.sd), t, r, o; if(st.m === "tower" || st.m === "well") return { c: st.c, m: st.top[i], s: common(D, st.c, st.top[i])[0] };
    if(st.m === "triplet"){ r = trip(D, st.tb); return r && { a: r.a, s: r.s }; }
    o = st.top.map(function(x, j){ return j; }).filter(function(j){ return j !== i && st.top[j] >= 0; }); if(!o.length) return null;
    t = o[Math.floor(Math.random() * o.length)]; if(st.m === "gift"){ o.sort(function(a, b){ return st.cn[a] - st.cn[b]; }); if(Math.random() < .5) t = o[0]; return { t: t, c: st.c, m: st.top[t], s: common(D, st.c, st.top[t])[0] }; }
    return { t: t, c: st.top[i], m: st.top[t], s: common(D, st.top[i], st.top[t])[0] };
  }
  // 電腦要「找」多久：人越多越慢一點，不然一桌電腦會搶光
  function think(C, st, i, bots){ var z = { easy: [9000, 9000], mid: [5500, 6500], hard: [3000, 3800] }[C.lv] || [5500, 6500]; return (z[0] + Math.random() * z[1]) * (1 + .22 * Math.max(0, bots - 1)) * (st.vo ? 1.35 : 1) * (st.m === "triplet" ? 1.7 : 1); }
  function over(st){
    if(!st.end && !st.stop) return null; var low = st.m === "gift" || st.m === "potato" || st.m === "well";
    return MG.Table.rank(st.cn, low).map(function(r, i){ return { s: r.s, j: "第 " + r.r + " 名・" + (st.m === "well" ? (st.cn[i] ? "剩 " + st.cn[i] + " 張" : "丟完了！") : (low ? "拿到 " : "收了 ") + st.cn[i] + " 張") }; });
  }

  // ---------- 畫面 ----------
  var LAY = {}; function lay(n){   // 中間一個、外圈一圈（4 個的沒有中間）
    if(LAY[n]) return LAY[n]; var m = n > 4 ? n - 1 : n, r = n > 6 ? 34 : n > 4 ? 33 : 27, o = [], i; if(n > 4) o.push([50, 50]); for(i = 0; i < m; i++) o.push([50 + r * Math.cos(i / m * 6.2832 - .9), 50 + r * Math.sin(i / m * 6.2832 - .9)]); return (LAY[n] = o);
  }
  var COL = ["#B5392E", "#1F5F8B", "#2C6E49", "#7A3E9D", "#A85A00", "#22222E"];
  function card(D, id, attr, sel){
    if(!(id >= 0)) return '<div class="db-c none"></div>'; var rng = MG.rng("db" + id), sy = on(D, id), L = lay(sy.length), rot = Math.floor(rng() * 360), base = sy.length > 6 ? 27 : sy.length > 4 ? 33 : 40;
    return '<div class="db-c" data-id="' + id + '"><div class="db-in" style="-webkit-transform:rotate(' + rot + 'deg);transform:rotate(' + rot + 'deg)">' + sy.map(function(s, k){
      var x = D.sy[s], z = base * (.86 + rng() * .24), a, h; if(x.w){ var f = x.fs[(id + k) % x.fs.length]; z = sy.length > 4 ? 30 : 35; a = -rot + (rng() * 30 - 15); h = f.k === "i" ? MG.picHtml(f.v) : '<span class="jf" style="color:' + COL[(s + id) % 6] + '">' + (f.k === "p" ? MG.syl(f.v) : esc(f.v)) + '</span>'; }
      else { a = Math.floor(rng() * 360); h = '<img src="' + x.img + '" alt="" draggable="false">'; }
      return '<button type="button" class="db-s' + (x.w ? " tx" : "") + (sel === s ? " on" : "") + '" ' + (attr || "") + ' data-s="' + s + '" style="left:' + (L[k][0] - z / 2).toFixed(1) + '%;top:' + (L[k][1] - z / 2).toFixed(1) + '%;width:' + z.toFixed(1) + '%;height:' + z.toFixed(1) + '%;-webkit-transform:rotate(' + a.toFixed(0) + 'deg);transform:rotate(' + a.toFixed(0) + 'deg)"' + (attr ? '' : ' tabindex="-1"') + '>' + h + '</button>'; }).join("") + '</div></div>';
  }
  function fit(el){ MG.$$(".db-s .jf", el).forEach(function(x){ var b = x.parentNode, w = b.clientWidth, z = w * .4; if(!w || x.__w === w) return; x.__w = w; for(x.style.fontSize = z + "px"; z > 6 && (x.scrollWidth > w + 1 || x.offsetWidth > w + 1 || x.offsetHeight > b.clientHeight + 1); ){ z *= .92; x.style.fontSize = z + "px"; } }); }
  function sit(t){ return function(i){ var out = t.m === "potato" && t.top[i] < 0; var big = t.n > 6; return { pt: big ? null : t.cn[i], sub: t.m === "potato" ? (out ? '安全 Safe' : '手上 ' + t.h[i] + ' 張') : big ? '<b class="cn">' + t.cn[i] + '</b> 張' : t.m === "well" ? '還有 left' : '贏的牌 won', out: out, on: false }; }; }   // 人多的時候位子小，只寫幾張
  function name(D, s){ var x = D.sy[s]; return '<b class="sy">' + esc(x.z) + '</b>' + (x.e ? ' ' + esc(x.e) : ''); }
  function said(D, t, my){
    var l = t.lg, n; if(!l) return '任兩張牌一定有一個一樣的' + (t.vo ? '詞' : '圖案') + '<small>Find the match!</small>'; n = l.s === my ? '你' : esc(t.nm[l.s]); var x = D.sy[l.y];
    return '<b>' + n + '</b> 找到<b class="sy">' + esc(x.z) + '</b>' + (l.t >= 0 ? '，給 <b>' + (l.t === my ? '你' : esc(t.nm[l.t])) + '</b>' : '') + '<small>' + (l.s === my ? 'You found ' : 'found ') + (x.w && x.e ? '“' + esc(x.e) + '”' : x.e ? 'the ' + esc(x.e) : esc(x.z)) + (l.t < 0 ? '' : l.t === my ? ', gives you the cards' : ', gives the cards to ' + esc(t.nm[l.t])) + '</small>';
  }
  function left(t){ return t.m === "potato" ? '第 ' + t.rd + '／' + t.rds + ' 輪 Round' : t.m === "well" ? '' : '牌堆還有 ' + (t.pile + (t.m === "triplet" || t.c < 0 ? 0 : 1)) + ' 張 left'; }

  // 贏的牌飛到贏家那裡
  function toss(e, r, to){ var q = to && to.getBoundingClientRect(), L = document.querySelector(".gm-fx"), c; if(!e || !r.width || !q || !q.width || !L || window.matchMedia && matchMedia("(prefers-reduced-motion:reduce)").matches) return; c = e.cloneNode(true); c.className = "db-c ts"; c.style.cssText = "left:" + r.left + "px;top:" + r.top + "px;width:" + r.width + "px;height:" + r.height + "px"; L.appendChild(c); c.offsetWidth; var k = Math.min(1, q.width / r.width) * .8; c.style.webkitTransform = c.style.transform = "translate(" + (q.left + q.width / 2 - r.left - r.width / 2) + "px," + (q.top + q.height / 2 - r.top - r.height / 2) + "px) scale(" + k + ") rotate(160deg)"; c.style.opacity = .25; setTimeout(function(){ if(c.parentNode) c.parentNode.removeChild(c); }, 460); }
  function ui(x){
    var D, slots = {}, lock = 0, lt = null, sel = null, ln = -1, lr = 0, sent = "";
    function slot(k, html, key){ var e = x.el.querySelector('[data-slot="' + k + '"]'); if(e && slots[k] !== key){ var had = slots[k] != null; slots[k] = key; e.innerHTML = html; fit(e); if(had && e.firstChild) e.firstChild.classList.add("nw"); } }
    function others(t){ var my = x.me.p, o = []; for(var k = 1; k < t.n; k++) o.push((my + k) % t.n); return o; }
    function render(nk){
      var t = x.t, my = x.me.p, m = MD[t.m], o = others(t), grid = t.m === "potato" || t.m === "gift"; D = deck(x.P, t.sd);
      if(!x.el.querySelector(".db")){ slots = {}; x.el.innerHTML = '<div class="db pt-w m-' + t.m + (t.vo ? " vo" : "") + '"><div class="db-st"></div><div class="db-msg"></div><div class="db-tb pt-t">' +
        (t.m === "triplet" ? '<div class="db-nine">' + [0, 1, 2, 3, 4, 5, 6, 7, 8].map(function(k){ return '<div data-slot="n' + k + '"></div>'; }).join("") + '</div>' :
        (t.m === "potato" ? '' : '<div class="db-mid"><span class="tg">中間的牌 Middle</span><div data-slot="c"></div></div>') + (grid ? '<div class="db-os n' + (o.length > 4 ? 6 : o.length > 1 ? 4 : 1) + '">' + o.map(function(j){ return '<div class="db-o" data-t="' + j + '"><span class="tg"></span><div data-slot="o' + j + '"></div></div>'; }).join("") + '</div>' : '') +
        '<div class="db-me"><span class="tg">你的牌 Your card</span><div data-slot="me"></div></div>') + '<div class="db-lock" hidden><b>不一樣喔！</b><span>Not a match. Wait a moment…</span></div></div><div class="db-mb"></div><div class="lv-ft"><button type="button" class="mg-btn sm" data-r="help">規則 Rules</button></div></div>'; }
      var win = t.lg && t.lg.n !== ln && ln >= 0 ? t.lg : null, from = win && x.el.querySelector(t.m === "tower" || t.m === "gift" ? '[data-slot="c"] .db-c' : win.s === my ? '[data-slot="me"] .db-c:not(.none)' : t.m === "potato" ? '[data-slot="o' + win.s + '"] .db-c:not(.none)' : "x-none"), fr = from && from.getBoundingClientRect(), keep = from && from.cloneNode(true);
      if(t.m === "triplet"){ if(sel && !sel.a.every(function(id){ return t.tb.indexOf(id) >= 0; })) sel = null; for(var k = 0; k < 9; k++){ var id = t.tb[k] == null ? -1 : t.tb[k], hot = sel && sel.a.indexOf(id) >= 0; slot("n" + k, card(D, id, 'data-w="n"', hot ? sel.s : -1), id + (hot ? "s" + sel.s : "")); } }
      else { if(t.m !== "potato") slot("c", card(D, t.c, 'data-w="c"'), t.c); slot("me", t.top[my] >= 0 ? card(D, t.top[my], 'data-w="m"') : '<div class="db-c none"><b>' + (t.m === "potato" ? '安全了！ Safe!' : '') + '</b></div>', t.top[my]);
        if(grid) o.forEach(function(j){ slot("o" + j, card(D, t.top[j], 'data-w="o" data-j="' + j + '"'), t.top[j]); var e = x.el.querySelector('.db-o[data-t="' + j + '"] .tg'); e.innerHTML = '<span class="sa sk' + j + '">' + MG.Stage.face({}, j) + '</span>' + esc(t.nm[j]) + ' <b>' + (t.m === "potato" ? (t.top[j] >= 0 ? t.h[j] : "安全") : t.cn[j]) + '</b>'; }); }
      x.el.querySelector(".db-st").innerHTML = grid ? '' : MG.Stage.plates(t, my, sit(t)); x.el.querySelector(".db-msg").innerHTML = '<span class="sd">' + said(D, t, my) + '</span>' + (left(t) ? '<span class="lf">' + left(t) + '</span>' : ''); x.el.querySelector(".db-mb").innerHTML = MG.Stage.bar(t, my, { pt: (t.m === "potato" ? t.h[my] : t.cn[my]) + '<small>張</small>' }, '<div class="gt-tip"><b>' + m[0] + '</b> ' + m[2] + '<small class="en">' + m[3] + '</small></div>');
      if(keep) toss(keep, fr, x.el.querySelector(t.m === "tower" ? win.s === my ? ".db-mb .sa" : '[data-seat="' + win.s + '"] .sa' : t.m === "well" ? '[data-slot="c"]' : '[data-t="' + win.t + '"] [data-slot], .db-mb .sa'));
      if(t.lg && t.lg.n !== ln){
        if(ln >= 0 || t.lg.n > 0){ var l = t.lg, mine = l.s === my; if(ln !== -1){ if(mine){ MG.beep("ok"); MG.Stage.fx("card"); MG.Stage.pop(x.el.querySelector(".db-me .db-c, .db-nine"), t.m === "tower" ? "＋1" : t.m === "triplet" ? "＋3" : "−1", "good"); } else if(l.t === my) MG.Stage.fx("hurt"); else MG.Stage.fx("deal"); if(sent && !mine && l.t !== my) sent = ""; } }
        if(t.lo && t.lo.rd !== lr){ lr = t.lo.rd; MG.Stage.banner(esc(t.nm[t.lo.s]) + " 拿到 " + t.lo.n + " 張", "takes " + t.lo.n + " cards", t.lo.s === my ? "bad" : ""); MG.Stage.fx("gong"); } ln = t.lg.n; sent = "";
      } else if(!t.lg) ln = 0;
    }
    // 牌要多大：看桌子剩下多少地方，全部放得下、越大越好
    function size(){
      var w = x.el.querySelector(".db"), b = w && w.querySelector(".db-tb"), t = x.t; if(!b || !t || t.res) return; var fs = x.el.parentNode.__s || 1, hk = [window.innerWidth, window.innerHeight, fs].join("|"); if((fs > 1 || w.__hk) && w.__hk !== hk && !x.tut){ w.style.setProperty("--d", "60px"); w.style.setProperty("--o", "50px"); } w.__hk = hk;   // 大螢幕放大、手機轉向的時候：先把牌縮小，才量得到真正剩下的高度
      var ho = window.innerHeight <= 480 && window.innerWidth >= 560, row = ho || window.innerWidth >= 760, L = w.clientHeight, W = w.clientWidth - (ho ? 220 : 0), n = t.n - 1, g = row ? 30 : 24, d, o = 0, c, k, v;
      if(ho) L -= (w.querySelector(".db-st").offsetHeight || 0) + 6; else [".db-st", ".db-msg", ".db-mb"].forEach(function(q){ L -= w.querySelector(q).offsetHeight; }); L = Math.max(150, L);
      if(t.m === "triplet"){ for(d = 0, c = 3; c <= 5; c++){ v = Math.floor(Math.min(W / c, L / Math.ceil(9 / c)) - 20); if(v > d){ d = v; w.style.setProperty("--c", c * (v + 20) + 1 + "px"); } } } else if(t.m === "tower" || t.m === "well") d = row ? Math.min(W / 2 - 50, L - g - 18) : Math.min(W * .84, (L - 2 * (g + 19)) / 2);
      else { for(c = 1; c <= 4; c++){ k = Math.ceil(n / c); v = row ? Math.min(W * .62 / c - 24, L / k - g - 20) : Math.min(W / c - 22, (L - g - 20 - k * (g + 24)) / (k + 1.15)); if(v > o){ o = v; d = row ? Math.min(W * .34 - 30, L - g - 18, v * 1.7) : Math.min(W * .8, v * 1.3, L - g - 20 - k * (v + g + 24)); w.style.setProperty("--c", row ? c * (Math.floor(v) + 24) + "px" : "100%"); } } }
      w.style.setProperty("--d", Math.max(60, Math.floor(d)) + "px"); w.style.setProperty("--o", Math.max(50, Math.floor(o)) + "px"); fit(x.el);
    }
    window.addEventListener("resize", size); x.fonts = function(){ MG.$$(".db-s .jf", x.el).forEach(function(e){ e.__w = 0; }); size(); };
    function wrong(){ lock = Date.now() + 2000; MG.beep("bad"); var e = x.el.querySelector(".db-lock"); e.hidden = false; clearTimeout(lt); lt = setTimeout(function(){ e.hidden = true; }, 2000); }
    function go(v, b){ var key = JSON.stringify(v); if(sent === key) return; sent = key; if(b) b.classList.add("on"); MG.beep("pop"); x.send(v); }
    function click(e){
      if(e.target.closest("[data-r]")) return help(x); var b = e.target.closest("[data-w]"), t = x.t; if(!b || !D || Date.now() < lock || t.w.indexOf(x.me.p) < 0) return; var s = Number(b.dataset.s), w = b.dataset.w, my = x.me.p, j = Number(b.dataset.j);
      if(t.m === "tower" || t.m === "well"){ if(has(D, t.c, s) && has(D, t.top[my], s)) go({ c: t.c, m: t.top[my], s: s }, b); else wrong(); return; }
      if(t.m === "triplet"){ var id = Number(b.parentNode.parentNode.dataset.id); if(!sel || sel.s !== s) sel = { s: s, a: [] }; var q = sel.a.indexOf(id); if(q >= 0) sel.a.splice(q, 1); else sel.a.push(id); MG.beep("pop"); if(sel.a.length === 3) go({ a: sel.a.slice(), s: s }); if(!sel.a.length) sel = null; render(); return; }
      if(w !== "o"){ MG.toast("點別人牌上的那一個 Tap it on another player's card", 2500); return; }
      if(t.m === "gift"){ if(has(D, t.c, s)) go({ t: j, c: t.c, m: t.top[j], s: s }, b); else wrong(); return; }
      if(t.top[my] < 0) return; if(has(D, t.top[my], s)) go({ t: j, c: t.top[my], m: t.top[j], s: s }, b); else wrong();
    }
    return { render: function(nk){ render(nk); size(); }, click: click, stop: function(){ clearTimeout(lt); window.removeEventListener("resize", size); } };
  }
  function help(x){ var m = MD[x.t.m]; MG.dialog('<h3>' + m[0] + ' ' + m[1] + '</h3><ul class="rm-hp"><li>任兩張牌一定有一個、也只有一個一樣的' + (x.t.vo ? '詞（字、讀音、翻譯、圖片都算同一個詞）' : '圖案，大小和方向可能不同') + '。<br><small>Any two cards share exactly one ' + (x.t.vo ? 'word. The word, its sound, meaning and picture all count as the same.' : 'picture. Size and direction may differ.') + '</small></li><li>' + m[2] + '<br><small>' + m[3] + '</small></li><li>大家同時玩，不用等。點錯要停 2 秒。<br><small>Everyone plays at the same time. A wrong tap stops you for 2 seconds.</small></li></ul><div class="mg-row end"><button class="mg-btn" data-close>關閉 Close</button></div>'); }

  MG.TG.dobble = { pics: function(){ return SY.map(function(x){ return x.img; }); },
    id: "dobble", title: "嗒寶 Dobble", need: 6, std: "pic", race: true, info: { e: "", img: "dobble/menu.jpg", t: "嗒寶", d: "兩張牌找一樣的圖案，最快的人贏；有原版和生詞版" }, defaults: { ver: "pic", mode: "tower", len: "full", min: 10, bots: 3, lv: "mid", tables: 0, music: "happy" }, words: function(c){ return conf(c).ver === "vocab"; },
    setup: function(c, seg){
      c = conf(c); return '<div class="mg-opt"><label>版本</label><div>' + seg("dobble.ver", c.ver, [["pic", "原版（圖案）"], ["vocab", "生詞版"]]) + '<div class="note" style="margin-top:4px;">' + (c.ver === "pic" ? '55 張牌，一張 8 個圖案，任兩張剛好有一個一樣。' : '圖案換成生詞：一張寫「蘋果」、另一張是讀音、翻譯或圖片，也算一樣。16 個詞以上一張牌 6 個，比較少就一張 4 個。') + '</div></div>' +
        '<label>玩法</label><div>' + seg("dobble.mode", c.mode, Object.keys(MD).map(function(k){ return [k, MD[k][0]]; })) + '<div class="note" style="margin-top:4px;">' + MD[c.mode][2] + '</div></div><label>長度</label>' + seg("dobble.len", c.len, [["full", "整副牌（標準）"], ["short", "短局"]]) + MG.Table.optRows("dobble", c, seg, { min: [5, 10, 15, 0], bots: [1, 2, 3, 5, 7] }) +
        '<div class="note" style="margin-top:6px;">一桌 2～8 人，人多會自動分桌；不到 3 人時用電腦補。大家同時搶，同一張牌以先點到的時間為準。點錯停 2 秒（平台加的，免得亂點）。名次分數：100、70、50、40、30、20、10。老師的畫面投影每一桌的牌，要一直開著。</div></div>';
    }, min: 2, max: 8, fill: 3, conf: conf, summary: summary, prep: prep, init: init, act: act, bot: bot, think: think, fit: fit, ui: ui, over: over, deck: deck, common: common, trip: trip, late: function(){},
    wait: function(st){ var s = []; for(var i = 0; i < st.n; i++) if(st.m !== "potato" || st.top[i] >= 0) s.push(i); return { k: "g" + st.tn, seats: s, sec: 0 }; },
    pub: function(st){ return { sd: st.sd, m: st.m, vo: st.vo, c: st.c, top: st.top, cn: st.cn, h: st.m === "potato" ? st.h : null, tb: st.tb || null, pile: st.pile.length, rd: st.rd, rds: st.rds || 0, lg: st.lg, lo: st.lo || null }; }, priv: function(){ return {}; },
    host: function(P, C, t){
      var D = deck(P, t.sd); return (t.res ? '' : '<div class="db-msg"><span class="sd">' + said(D, t, -1) + '</span>' + (left(t) ? '<span class="lf">' + left(t) + '</span>' : '') + '</div><div class="db-tb m-' + t.m + (t.vo ? " vo" : "") + '">' +
        (t.m === "triplet" ? MG.Stage.plates(t, -1, sit(t)) + '<div class="db-nine">' + t.tb.map(function(id){ return card(D, id); }).join("") + '</div>' : (t.m === "potato" ? '' : '<div class="db-mid"><span class="tg">中間的牌 Middle</span>' + card(D, t.c) + '</div>') + '<div class="db-os n' + (t.n > 4 ? 6 : 4) + '">' + t.top.map(function(id, j){ return '<div class="db-o" data-seat="' + j + '"><span class="tg"><span class="sa sk' + j + '">' + MG.Stage.face(t, j) + '</span><span class="nm">' + esc(t.nm[j]) + '</span> <b>' + (t.m === "potato" ? id >= 0 ? t.h[j] : '安全' : t.cn[j]) + '</b></span>' + card(D, id) + '</div>'; }).join("") + '</div>') + '</div>');
    }
  };
})();
