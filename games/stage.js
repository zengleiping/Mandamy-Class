/* 曼米中文 · 遊戲舞台：開始玩的時候把整個畫面換成牌桌場景（stage.css），加上飛牌、受傷、回合橫幅和音效。
   背景圖：放 games/{遊戲}/bg.jpg 再把代號加進 BG；音效：放 games/sfx/{名稱}.mp3 再把名稱加進 SFX，沒有檔案就用合成的聲音。 */
(function(){
  var MG = window.MG, root = document.documentElement, layer = null, stack = [], BG = { sgs: 1, mj: 1, rummi: 1, avalon: 1, love: 1, roach: 1, boom: 1, zam: 1, fuji: 1, cuke: 1, gem: 1, tale: 1, cc: 1, mine: 1, rich: 1, dobble: 1 }, SFX = { card: 1, deal: 1, slash: 1, hurt: 1, heal: 1, drum: 1, gong: 1, magic: 1, thunder: 1, tile: 1, dead: 1, war: 1 };
  // 這個遊戲的牌面、按鈕的花紋、頭像、字型，在設定頁和等候室就先在背景載好，發牌的時候才不會先看到空白的牌（網路慢的手機差好幾秒，比速度的遊戲也不公平）
  // 寫法：「資料夾/#」＝後面的名字都在這個資料夾（.jpg）；「@名字」＝icons/e 的小圖。遊戲自己也可以給 pics()
  var HERO = "ui/hero-frame.png ui/card-frame.png ui/hp.png ui/hp0.png ui/dead.png ui/target.png ui/lord.png ui/loyal.png ui/rebel.png ui/spy.png ui/unknown.png ui/cards.png", KEEP = [], warmed = {}, PIC = { love: "love/# 0 1 2 3 4 5 6 7 8 9 joker/heart1.png joker/heart0.png @eye ui/bk-wine.jpg", roach: "roach/# 0 1 2 3 4 5 6 7 ui/bk-olive.jpg", boom: "boom/# c0 c1 c2 c3 c4 at fv ek sk se sh no df ui/bk-red.jpg", gem: "gem/# c00 c01 c02 c10 c11 c12 c20 c21 c22 c30 c31 c32 c40 c41 c42 gem/t-w.png gem/t-u.png gem/t-g.png gem/t-r.png gem/t-k.png gem/t-o.png ui/bk-navy.jpg ui/bk-amber.jpg ui/bk-green.jpg love/# 0 1 2 3 4 5 6 7 8 9", zam: "zam/cat.png ui/bk-plum.jpg find/c-hand.png @eye @fox @refresh @monkey @penguin @box", fuji: "ui/bk-teal.jpg @bee @butterfly @mouse @hamster @frog @fish @duck @owl @rabbit @cat @fox @penguin @sheep @monkey @panda @horse @tiger @giraffe @elephant", cuke: "ui/bk-green.jpg", cc: "cc/tiles.jpg", mine: "mine/tiles.jpg ui/bk-amber.jpg ui/bk-brown.jpg sgs/guanshi.jpg @cross @gear @eye @sparkle", rich: "@play @box @wallet @wheel @lock @bulb @coffee @cloud @warn", avalon: "ui/av-back.png ui/av-n.png ui/av-green.png ui/av-gold.png ui/yes.png ui/no.png ui/success.png ui/fail.png ui/q-blank.png ui/q-ok.png ui/q-no.png avalon/# good good2 merlin assassin percival morgana minion mordred oberon", mj: "ui/mj-tile.png ui/mj-back.png ui/rack.png ui/dealer.png ui/plate.png", rummi: "ui/rm-tile.png ui/rack.png",
    sgs: HERO + " sgs/# back sha shan tao jie wuxie juedou nan wu shun chai wuxie gu le yuan zhuge qinggang cixiong hanbing guanshi qinglong zhangba fangtian qilin bagua renwang ma0 ma1 dian jian caocao liubei sunquan guanyu zhangfei zhaoyun machao huangyue simayi xiahou zhangliao xuchu guojia zhenji ganning lvmeng huanggai zhouyu daqiao luxun sunshang huatuo lubu diaochan nu" };
  function warm(id){
    var l = [], d = "", i = 0, f = id === "joker" ? MG.Joker && MG.Joker.pics : (MG.TG[id] || {}).pics; if(warmed[id]) return; warmed[id] = 1; ink(); if(!window.Image || (navigator.connection && navigator.connection.saveData)) return;
    ("ui/btn-wood.png ui/btn-red.png ui/btn-stone.png ui/bot.png " + (POOL[id] || POOL[""]).split(" ").slice(0, 8).map(function(k){ return "@" + k; }).join(" ") + " " + (PIC[id] || "")).split(" ").forEach(function(k){ if(!k) return; if(k.slice(-1) === "#") d = k.slice(0, -1); else l.push(k.charAt(0) === "@" ? "../icons/e/" + k.slice(1) + ".png" : k.indexOf("/") < 0 ? d + k + ".jpg" : k); });
    if(f) l = l.concat(f()); l = l.filter(function(k, j){ return l.indexOf(k) === j; });
    function nx(){ if(i >= l.length) return; var m = new Image(); m.onload = m.onerror = nx; KEEP.push(m); m.src = l[i++]; } setTimeout(function(){ nx(); nx(); nx(); nx(); }, 500);
  }
  // 字型：標題的宋體、這一課的生詞（比較少見的字在另外的字型檔裡）
  function ink(ws){
    var F = document.fonts, t = (ws || []).map(function(w){ return w && w.w || ""; }).join(""); if(!F || !F.load) return;
    try{ if(!ws && /Serif/.test(window.getComputedStyle(root).getPropertyValue("--tt"))) F.load('900 20px "MM Serif"', "玩").catch(function(){}); if(t) F.load('700 20px "MM Round"', t).catch(function(){}); }catch(e){}
  }
  function on(id){
    stack.push(id); paint(); warm(id); Object.keys(SFX).forEach(load); return function(){ var i = stack.lastIndexOf(id); if(i >= 0) stack.splice(i, 1); paint(); };
  }
  function paint(){
    ["avalon", "joker"].concat(Object.keys(MG.TG || {})).forEach(function(g){ root.classList.toggle("gm-" + g, stack[stack.length - 1] === g); }); root.classList.toggle("gm", stack.length > 0);
    var id = stack[stack.length - 1]; root.style.setProperty("--gm-bg", id === "joker" ? "url(joker/table.jpg)" : id && BG[id] ? "url(" + id + "/bg.jpg)" : "none");
    var dark = stack.length ? "#17100C" : "", m = document.querySelector('meta[name="theme-color"]'); if(m){ if(!m.__o) m.__o = m.getAttribute("content"); m.setAttribute("content", dark || m.__o); }   // 手機最上面的狀態列跟牌桌同一個顏色
    if(window.parent !== window) try{ window.parent.postMessage({ mmGame: "look", bg: dark }, "*"); }catch(e){}
    if(stack.length && !layer){ layer = document.createElement("div"); layer.className = "gm-fx"; layer.setAttribute("aria-hidden", "true"); document.body.appendChild(layer); }
    if(!stack.length && layer){ layer.parentNode.removeChild(layer); layer = null; }
  }
  var calm = false; try{ calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches; }catch(e){}
  function put(cls, html, ms, css){ if(!layer) return null; var d = document.createElement("div"); d.className = cls; d.innerHTML = html || ""; if(css) for(var k in css) d.style[k] = css[k]; layer.appendChild(d); setTimeout(function(){ if(d.parentNode) d.parentNode.removeChild(d); }, ms); return d; }
  // 老師的大螢幕畫面用 zoom 放大：Safari 和舊版 Chrome 量到的是放大前的位置，要乘回來
  function box(e){ var r = e.getBoundingClientRect(), w = e.closest && e.closest(".mg-wrap"), z = w ? parseFloat(window.getComputedStyle(w).zoom) || 1 : 1; if(z === 1 || Math.abs(w.getBoundingClientRect().width - w.offsetWidth) > 2) return r; return { left: r.left * z, top: r.top * z, right: r.right * z, bottom: r.bottom * z, width: r.width * z, height: r.height * z }; }
  function vis(e){ if(!e) return null; var r = box(e); return r.width && r.bottom > 0 && r.top < window.innerHeight ? r : null; }
  // 從 a 飛到 b（b 先藏起來，飛到了才出現）
  function em(e, q){ return Math.round(parseFloat(window.getComputedStyle(e).fontSize) * q.width / (e.offsetWidth || q.width) * 100) / 100; }   // 整張桌子縮小的時候，飛的牌也要一樣大
  function fly(a, b, delay){
    var p = a && (a.getBoundingClientRect ? vis(a) : a), q = vis(b); if(!p || !q || calm || !layer) return; var c = b.cloneNode(true); c.removeAttribute("data-c"); c.className += " gm-fly"; c.style.cssText = "left:" + q.left + "px;top:" + q.top + "px;width:" + q.width + "px;height:" + q.height + "px;margin:0;font-size:" + em(b, q) + "px;";
    var dx = p.left + p.width / 2 - q.left - q.width / 2, dy = p.top + p.height / 2 - q.top - q.height / 2; c.style.transform = c.style.webkitTransform = "translate(" + dx + "px," + dy + "px) scale(.5) rotate(-14deg)"; c.style.opacity = .3; b.style.visibility = "hidden"; layer.appendChild(c);
    setTimeout(function(){ c.style.transform = c.style.webkitTransform = "none"; c.style.opacity = 1; }, 20 + (delay || 0)); setTimeout(function(){ if(c.parentNode) c.parentNode.removeChild(c); b.style.visibility = ""; }, 380 + (delay || 0));
  }
  function anim(e, cls, ms){ if(!e || calm) return; e.classList.add(cls); setTimeout(function(){ e.classList.remove(cls); }, ms || 600); }
  function pop(e, txt, cls, up){ var r = vis(e), h = String(txt).length * 13 + 6, w = window.innerWidth; if(r) put("st-pop " + (cls || ""), txt, 1100, { left: Math.max(h, Math.min(w - h, r.left + r.width / 2)) + "px", top: up ? r.top - 4 + "px" : r.top + Math.min(r.height, 150) / 2 + "px" }); }
  function hit(e, n){ anim(e, "gm-hit", 550); var r = vis(e); if(r && !calm) put("gm-slash", "", 420, { left: r.left + "px", top: r.top + "px", width: r.width + "px", height: Math.min(r.height, 170) + "px" }); pop(e, "−" + n, "bad"); }
  function heal(e, n){ anim(e, "gm-heal", 800); pop(e, "＋" + n, "good"); }
  // 發牌：蓋著從牌堆飛到位子上，翻開、落下；many＝一次發很多張（快一點），gone＝發給別人（不翻開）
  function deal(from, to, delay, many, gone, done){
    var p = vis(from), q = vis(to); if(!p || !q || calm || !layer){ if(!gone) fx("tile"); if(done) done(); return; } var w = gone ? 34 : q.width, h = gone ? 45 : q.height, c = gone ? document.createElement("div") : to.cloneNode(true), x = gone ? q.left + q.width / 2 - w / 2 : q.left, y = gone ? q.top + q.height / 2 - h / 2 : q.top, ms = many ? 260 : 460;
    c.removeAttribute("data-i"); c.className += " gm-dl dn" + (gone ? " rm-t" : ""); c.style.cssText = "left:" + x + "px;top:" + y + "px;width:" + w + "px;height:" + h + "px;margin:0;"; if(!gone){ c.style.setProperty("--o", to.style.getPropertyValue("--o")); c.style.fontSize = em(to, q) + "px"; var jf = c.querySelector(".jf"); if(jf) jf.style.fontSize = parseFloat(jf.style.fontSize) * q.width / (to.offsetWidth || q.width) + "px"; } function tf(v, t){ c.style.webkitTransition = "-webkit-transform " + t + "ms cubic-bezier(.25,.75,.35,1)"; c.style.transition = "transform " + t + "ms cubic-bezier(.25,.75,.35,1), opacity .15s"; c.style.webkitTransform = c.style.transform = v; }
    var dx = p.left + p.width / 2 - x - w / 2, dy = p.top + p.height / 2 - y - h / 2, up = "translate(0,-" + (many ? 10 : 34) + "px) rotate(0deg) scale(" + (many ? 1.05 : 1.35) + ")"; if(!gone) to.style.visibility = "hidden"; c.style.opacity = 0; c.style.webkitTransform = c.style.transform = "translate(" + dx + "px," + dy + "px) rotate(-10deg) scale(.8)"; layer.appendChild(c);
    function at(t, f){ setTimeout(function(){ if(c.parentNode) f(); }, delay + t); }
    at(20, function(){ c.style.opacity = 1; if(!many || delay % 190 < 95) fx("deal"); tf(gone ? "translate(0,0) rotate(6deg) scale(.7)" : up, ms); });
    if(gone){ at(ms + 40, function(){ c.style.opacity = 0; }); at(ms + 220, end); return; }
    at(ms + 30, function(){ tf(up + " scaleX(.04)", 90); }); at(ms + 125, function(){ c.classList.remove("dn"); tf(up, 100); }); at(ms + (many ? 230 : 420), function(){ tf("none", 130); }); at(ms + (many ? 360 : 550), function(){ if(!many) fx("tile"); end(); });
    function end(){ if(c.parentNode) c.parentNode.removeChild(c); if(!gone) to.style.visibility = ""; if(done) done(); }
  }
  function banner(zh, en, cls){
    var e = put("gm-ban " + (cls || ""), '<div><b>' + zh + '</b><i>' + (en || "") + '</i></div>', 1500), b = e && e.querySelector && e.querySelector("b"), z, q, w = window.innerWidth - 20; if(!b) return;
    // 名字很長的時候字縮小，不要斷成兩行
    z = parseFloat(window.getComputedStyle(b).fontSize) || 38; b.style.whiteSpace = "nowrap"; b.style.display = "inline-block"; q = b.offsetWidth; b.style.display = ""; if(q > w){ b.style.fontSize = Math.max(22, Math.floor(z * w / q)) + "px"; if(z * w / q < 22) b.style.whiteSpace = ""; }
  }
  // 手牌排成一排：放不下就疊起來，疊太多（看不到字）才換行
  function fan(box){
    if(!box) return; var l = box.children, n = l.length; if(n < 2) return; box.classList.remove("fan"); var i, w = l[0].offsetWidth, W = box.clientWidth - 12, s; for(i = 0; i < n; i++) l[i].style.marginLeft = l[i].style.marginRight = "";
    if(!w || n * (w + 6) <= W) return; s = (W - w) / (n - 1); if(s < w * .58) return; box.classList.add("fan"); for(i = 0; i < n; i++){ l[i].style.marginRight = "0"; l[i].style.marginLeft = i ? (s - w) + "px" : "0"; }
  }
  // ---------- 音效 ----------
  var buf = {}, noise = null;
  function ctx(){ return MG.audioCtx ? MG.audioCtx() : null; }
  function env(c, t, v, d){ var g = c.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + d); g.connect(c.destination); return g; }
  function hiss(c, t, d, v, f0, f1, type, q){ if(!noise){ noise = c.createBuffer(1, c.sampleRate, c.sampleRate); var a = noise.getChannelData(0); for(var i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; } var s = c.createBufferSource(), f = c.createBiquadFilter(); s.buffer = noise; f.type = type || "bandpass"; f.Q.value = q || 1.2; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + d); s.connect(f); f.connect(env(c, t, v, d)); s.start(t, Math.random() * .4); s.stop(t + d + .02); }
  function tone(c, t, f0, f1, d, v, type){ var o = c.createOscillator(); o.type = type || "sine"; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); o.connect(env(c, t, v, d)); o.start(t); o.stop(t + d + .02); }
  var SY = {
    card: function(c, t){ hiss(c, t, .09, .22, 2600, 900); }, deal: function(c, t){ hiss(c, t, .07, .14, 3200, 1500); hiss(c, t + .08, .07, .14, 3200, 1500); },
    slash: function(c, t){ hiss(c, t, .2, .4, 900, 6500, "bandpass", 2.5); tone(c, t + .03, 2400, 1500, .35, .05, "triangle"); }, hurt: function(c, t){ tone(c, t, 150, 45, .28, .5); hiss(c, t, .12, .3, 700, 200, "lowpass"); },
    // 輪到你：兩個很輕的鈴聲
    turn: function(c, t){ [[784, 0], [1175, .16]].forEach(function(a){ var o = c.createOscillator(), g = c.createGain(), s = t + a[1]; o.type = "sine"; o.frequency.setValueAtTime(a[0], s); g.gain.setValueAtTime(.0001, s); g.gain.linearRampToValueAtTime(.075, s + .025); g.gain.exponentialRampToValueAtTime(.0001, s + .6); o.connect(g); g.connect(c.destination); o.start(s); o.stop(s + .65); }); },
    heal: function(c, t){ [523, 659, 784, 1047].forEach(function(f, i){ tone(c, t + i * .07, f, f, .4, .09, "triangle"); }); }, drum: function(c, t){ tone(c, t, 130, 50, .35, .5); tone(c, t + .18, 150, 55, .4, .5); },
    gong: function(c, t){ [196, 293, 417, 540].forEach(function(f, i){ tone(c, t, f, f * .985, 1.6 - i * .25, .11 / (i + 1), "sine"); }); }, magic: function(c, t){ [880, 1175, 1568].forEach(function(f, i){ tone(c, t + i * .05, f, f * 1.02, .5, .05, "sine"); }); hiss(c, t, .4, .06, 2000, 7000); },
    thunder: function(c, t){ hiss(c, t, .12, .5, 5000, 900, "highpass"); hiss(c, t + .08, 1.1, .5, 400, 60, "lowpass"); }, tile: function(c, t){ tone(c, t, 1900, 1300, .045, .22, "triangle"); hiss(c, t, .035, .25, 3500, 1800); }, war: function(c, t){ SY.drum(c, t); SY.gong(c, t + .3); }, dead: function(c, t){ tone(c, t, 220, 50, 1, .3, "sawtooth"); tone(c, t, 110, 35, 1.1, .4); }
  };
  // 進遊戲時先把音效載好，第一聲才不會是合成的
  function load(k){
    if(!SFX[k] || buf[k]) return; try{
      var c = ctx(); if(!c || !window.fetch) return; buf[k] = 1;
      fetch("sfx/" + k + ".mp3").then(function(r){ if(!r.ok) throw 0; return r.arrayBuffer(); }).then(function(b){ c.decodeAudioData(b, function(d){ buf[k] = d; }, function(){}); }).catch(function(){ buf[k] = 0; });
    }catch(e){}
  }
  function fx(k){
    if(!MG.sound.on) return; try{
      var c = ctx(); if(!c) return MG.beep("pop");
      if(SFX[k]){ if(buf[k] && buf[k] !== 1){ var s = c.createBufferSource(); s.buffer = buf[k]; s.connect(c.destination); s.start(); return; } load(k); }
      if(SY[k]) SY[k](c, c.currentTime + .005); else MG.beep(k);
    }catch(e){}
  }
  // ---------- 三國殺：比較前後兩個畫面，決定要演什麼（原版、簡化版、老師投影共用） ----------
  function sgs(el, t, my){
    var S = el.__gm, seat = function(j){ return el.querySelector('[data-seat="' + j + '"]'); }, n = { k: t.k, hp: (t.hp || []).slice(), al: (t.al || []).slice(), cur: t.cur, ph: t.ph, lg: t.lg.length ? t.lg[t.lg.length - 1].n : 0, tb: Array.isArray(t.tb) ? t.tb.slice() : [], h: null }, cards = el.querySelectorAll(".sg-mt .sg-c, .sg-mc .sg-c"), l0 = S ? S.lg : 0, news, i, s;
    var hand = el.querySelector(".sg-h:not(.show)"); if(!MG.Feel) fan(hand); if(my >= 0 && hand) n.h = Array.prototype.map.call(hand.querySelectorAll("[data-c]"), function(x){ return x.getAttribute("data-c"); }); el.__gm = n; if(!S || t.ph === "pick") return;
    if(S.ph === "pick" && t.ph !== "pick"){ fx("war"); banner("開戰", "Battle begins"); }
    news = t.lg.filter(function(l){ return l.n > l0; }); s = news.map(function(l){ return l.m || (l.t + (l.k || "")); }).join("\n");
    if(t.cur !== S.cur && t.cur === my && my >= 0 && S.ph !== "pick"){ banner("換你了", "Your turn", "mine"); fx("turn"); }
    if(news.length && cards.length && (n.tb.length ? n.tb.join() !== S.tb.join() : /use|resp/.test(s))){ var m = /#(\d)/.exec(news[news.length - 1].m || ""), who = m ? Number(m[1]) : news[news.length - 1].a; if(news[0].m) news.forEach(function(l){ var y = /^(?:⚔️|🃏)?\D*#(\d)/.exec(l.m); if(y && /用|出/.test(l.m)) who = Number(y[1]); }); for(i = 0; i < cards.length; i++) if(n.tb.length ? S.tb.indexOf(n.tb[i]) < 0 : true) fly(seat(who), cards[i], i * 40); }
    n.hp.forEach(function(v, j){ var d = v - S.hp[j]; if(d < 0) hit(seat(j), -d); else if(d > 0) heal(seat(j), d); });
    var down = n.al.some(function(a, j){ return !a && S.al[j]; }), hurt = n.hp.some(function(v, j){ return v < S.hp[j]; }), up = n.hp.some(function(v, j){ return v > S.hp[j]; });
    if(/閃電|Lightning/.test(s) && hurt) fx("thunder"); else if(down) fx("dead"); else if(hurt){ fx("slash"); setTimeout(function(){ fx("hurt"); }, 120); } else if(up) fx("heal"); else if(/「殺」|「決鬥」|sha|juedou/.test(s)) fx("slash"); else if(/✨|無懈|八卦|skill/.test(s)) fx("magic"); else if(news.length) fx("card");
    if(down) n.al.forEach(function(a, j){ if(!a && S.al[j]) banner((t.nm[j] || "").replace(/[<>&]/g, "") + " 倒下", "Defeated", "bad"); });
    if(hand && n.h && S.h){ var nw = 0; Array.prototype.forEach.call(hand.querySelectorAll("[data-c]"), function(x){ if(S.h.indexOf(x.getAttribute("data-c")) < 0){ x.style.animationDelay = x.style.webkitAnimationDelay = nw++ * 70 + "ms"; x.classList.add("gm-deal"); } }); if(nw) fx("deal"); }
  }
  // ---------- 座位（每個遊戲共用）：頭像用老師畫的動物或水果，電腦玩家的名字就是頭像的名字 ----------
  // seats(t, 我的位子, 每個位子要顯示什麼)：別人一排，從下一個輪到的人開始；bar(…)：我自己的頭像加上「現在要做什麼」
  // 每個位子：{ on:輪到他, out:出局, pick:可以點, sel:點了, hc:手牌張數, sub:名字下面的東西, tail:放在面前的牌, cls }
  var ZH = { fox: "狐狸", panda: "熊貓", rabbit: "兔子", tiger: "老虎", penguin: "企鵝", owl: "貓頭鷹", bear: "小熊", lion: "獅子", dog: "小狗", dolphin: "海豚", sheep: "綿羊", cat: "小貓", frog: "青蛙", turtle: "烏龜", baozi: "包子", bubbletea: "珍奶", riceball: "飯糰", pineapple: "鳳梨", ramen: "拉麵", toast: "吐司", mango: "芒果", strawberry: "草莓", watermelon: "西瓜", avocado: "酪梨" },
    POOL = { "": "fox panda rabbit tiger penguin owl bear lion dolphin sheep dog turtle", rich: "cat dog tiger rabbit panda fox penguin frog", fuji: "baozi bubbletea riceball pineapple ramen toast mango strawberry", boom: "fox panda bear penguin owl lion dolphin sheep", zam: "panda rabbit tiger owl bear lion dolphin sheep" };
  function pet(id, i){ var l = (POOL[id] || POOL[""]).split(" "); return l[i % l.length]; }
  function petName(id, i){ return ZH[pet(id, i)]; }
  function face(t, i){ return '<img class="fa" src="../icons/e/' + pet(stack[stack.length - 1], i) + '.png" alt="" draggable="false">' + (t.aw && t.aw[i] ? ic("sleep") : t.bt && t.bt[i] ? ic("bot") : ""); }
  function seat(t, i, o, mine){
    var tg = o.pick ? "button" : "div", st = (o.on ? " on" : "") + (o.out ? " out" : "") + (o.pick ? " pick" : "") + (o.sel ? " sel" : "") + (t.aw && t.aw[i] ? " aw" : "") + (o.cls ? " " + o.cls : "");
    return '<' + tg + (o.pick ? ' type="button" data-t="' + i + '"' : '') + ' data-seat="' + i + '" class="se sk' + i + (mine ? " mine" : "") + st + '"><span class="sa">' + face(t, i) + (o.hc != null ? '<i class="hct">' + o.hc + '</i>' : '') + (o.tag || '') + '</span>' + (o.pt != null ? '<u class="pp">' + o.pt + '</u>' : '') + '<b class="sn">' + MG.esc(t.nm[i]) + '</b>' + (o.sub ? '<span class="sx">' + o.sub + '</span>' : '') + (o.tail ? '<span class="sf">' + o.tail + '</span>' : '') + '</' + tg + '>';
  }
  function seats(t, my, f){ var n = t.nm.length, l = [], i; for(i = 0; i < n; i++) if(my < 0) l.push(i); else if(i) l.push((my + i) % n); return '<div class="ses n' + l.length + (my < 0 ? " all" : "") + '">' + l.map(function(j){ return seat(t, j, f(j) || {}); }).join("") + '</div>'; }
  function plates(t, my, f){ return seats(t, my, f).replace('class="ses', 'class="ses pqs'); }   // 名牌：桌子很大的遊戲用，頭像在左邊、名字在右邊，比較省位子
  function bar(t, my, o, tip){ o = o || {}; o.hc = null; return '<div class="mb">' + seat(t, my, o, true) + '<div class="mtx">' + tip + '</div></div>'; }
  // 一張紙牌：{ a:按鈕的屬性（沒有就不是按鈕）, o:顏色, pic:滿版的圖, stk:貼圖（icons/e 裡的名字）, n:數字, b:牌名（直的，寫在左邊，疊起來也看得到）, s:讀音, e:英文, cls, more }；bk：牌背
  function kd(o){
    var tg = o.a != null ? "button" : "div", z = Math.min(5, (o.b || "").length), n = o.n != null, ss = String(o.s || "").split(" · "), t3 = o.b && ss.length > 1 && o.e;
    return '<' + tg + (o.a != null ? ' type="button" ' + o.a : '') + ' class="kd ' + (o.b ? "" : "nu ") + (t3 ? "tri " : "") + (o.cls || "") + '"' + (o.o ? ' style="--o:' + o.o + '"' : '') + '><span class="ka">' + (o.pic ? '<img src="' + o.pic + '" alt="" draggable="false">' : o.stk ? '<img class="stk" src="' + (/[\/]/.test(o.stk) ? o.stk : '../icons/e/' + o.stk + '.png') + '" alt="" draggable="false">' : '') + '</span>' +
      (o.b ? '<span class="kl">' + (n ? '<i>' + o.n + '</i>' : '') + '<b class="n' + z + '">' + MG.esc(o.b) + '</b></span>' : n ? '<i>' + o.n + '</i><i class="r">' + o.n + '</i>' : '') + (o.b && (o.s || o.e) ? '<span class="kdt"><s>' + ss.map(MG.esc).join('</s><s>') + '</s><small>' + MG.esc(o.e || "") + '</small></span>' : '') + (o.more || '') + '</' + tg + '>';
  }
  function bk(txt, cls, a){ var tg = a != null ? "button" : "div"; return '<' + tg + (a != null ? ' type="button" ' + a : '') + ' class="kd bk ' + (cls || "") + '">' + (txt == null ? '' : '<em>' + txt + '</em>') + '</' + tg + '>'; }
  // 牌下面的讀音和英文太長就縮小一點（先全部量完再改，不會卡）
  function fitK(el){ var l = MG.$$(".kdt s, .kdt small, .lv-c > s, .kz u, .rc-q b, .rc-q small", el); l.forEach(function(e){ if(e.__fk){ var y = e.style; e.__fk = 0; y.fontSize = y.top = y.webkitTransform = y.transform = ""; } });
    l.map(function(e){ return [e, e.scrollWidth, e.clientWidth, e.offsetTop, e.offsetHeight]; }).filter(function(q){ return q[1] > q[2] + 1 && q[2]; }).map(function(q){ var c = window.getComputedStyle(q[0]); q.push(parseFloat(c.fontSize), c.position === "absolute"); return q; }).forEach(function(q){ if(q[5]){ var z = q[5], f = Math.max(Math.min(z, 9.2), Math.floor(z * q[2] / q[1] * 10) / 10), k = Math.min(1, q[2] * z / q[1] / f), y = q[0].style; q[0].__fk = 1; y.fontSize = f + "px"; if(q[6]) y.top = (q[3] + q[4] * (1 - f / z) / 2).toFixed(1) + "px"; if(k < .995){ y.webkitTransformOrigin = y.transformOrigin = "0 50%"; y.webkitTransform = y.transform = "scaleX(" + Math.max(.64, k).toFixed(3) + ")"; } } }); }   // 字再小就看不清楚了，所以最小 9，剩下的用壓扁的
  // 名牌上的名字太長（外國名字）：先把字縮小（最小剩七成），還是放不下才用「…」
  function fitN(el){ var l = MG.$$(".ses .sn, .mb .se .sn, .sg-p .nm", el); l.forEach(function(e){ if(e.__fn){ e.__fn = 0; e.style.fontSize = e.style.lineHeight = e.style.padding = ""; } });
    l.map(function(e){ return [e, e.scrollWidth, e.clientWidth]; }).filter(function(q){ return q[2] > 9 && q[1] > q[2] + 1; }).map(function(q){ var c = window.getComputedStyle(q[0]), a = parseFloat(c.paddingLeft) || 0, b = parseFloat(c.paddingRight) || 0, z = parseFloat(c.fontSize), m = c.textAlign === "center" && a < 4 ? 4 : 0; return [q[0], z, Math.max(.7, (q[2] - a - b - m * 2) / (q[1] - a)), c.lineHeight, m]; }).forEach(function(q){ q[0].__fn = 1; q[0].style.lineHeight = q[3]; if(q[4]) q[0].style.padding = "0 " + q[4] + "px"; q[0].style.fontSize = (Math.floor(q[1] * q[2] * 10) / 10) + "px"; }); }
  // 在桌子中間選人：l＝可以選的位子，on＝已經選的，my＝自己的位子
  function picks(t, l, on, my){ var n = t.nm.length, from = my < 0 ? 0 : my; function o(j){ return j === my ? n : (j - from + n) % n; } return '<div class="pks n' + l.length + '">' + l.slice().sort(function(p, q){ return o(p) - o(q); }).map(function(j){ return '<button type="button" data-t="' + j + '" class="sk' + j + (on === j ? " on" : "") + '"><span class="sa">' + face(t, j) + '</span><b>' + (j === my ? l.length > 4 ? '自己' : '自己 Me' : MG.esc(t.nm[j])) + '</b></button>'; }).join("") + '</div>'; }
  // 一張成績單：l = [{ i:位子, a:前面那個數字, b:後面那個數字（大） }]，已經照名次排好；h 是每一欄的名字
  function board(t, l, my, h){ return '<table class="bd"><tr><th></th><th></th>' + h.map(function(x){ return '<th>' + x + '</th>'; }).join("") + '</tr>' + l.map(function(r, k){ return '<tr class="' + (r.i === my ? "me" : "") + (r.b === l[0].b ? " top" : "") + '"><td class="sk' + r.i + '"><span class="sa">' + face(t, r.i) + '</span></td><td class="nm">' + (r.i === my ? '你 You' : MG.esc(t.nm[r.i])) + '</td>' + (h.length > 1 ? '<td>' + r.a + '</td>' : '') + '<td class="b">' + r.b + '</td></tr>'; }).join("") + '</table>'; }
  // 輪到的人，頭像外面一圈跟著秒數變短（sec：一共幾秒，left：還剩幾毫秒）
  function ring(el, sec, left){ var st = "steps(" + Math.max(24, Math.min(240, Math.round(sec * 6))) + ")"; MG.$$(".se.on > .sa", el).forEach(function(a){ var d = document.createElement("span"); d.className = "rg" + (left < 10000 ? " hot" : ""); d.innerHTML = '<svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="20.5" style="-webkit-animation-duration:' + sec + 's;animation-duration:' + sec + 's;-webkit-animation-timing-function:' + st + ';animation-timing-function:' + st + ';-webkit-animation-delay:-' + (sec - left / 1000).toFixed(2) + 's;animation-delay:-' + (sec - left / 1000).toFixed(2) + 's"/></svg>'; a.appendChild(d); }); }
  // 老師做的小圖示：games/ui/{代號}.png
  function ic(n){ return '<img class="ic ic-' + n + '" src="ui/' + n + '.png" alt="" draggable="false">'; }
  // 遊戲紀錄開頭的記號換成老師的圖；沒有對應的圖就拿掉（畫面上不放表情符號）
  var MARK = { "⚔": "sha", "💨": "shan", "🍑": "tao", "🎁": "wu", "🔨": "chai", "🐑": "shun", "🥊": "juedou", "🐘": "nan", "🌸": "yuan", "🌾": "gu", "🚫": "wuxie", "🛋": "le", "⚡": "dian", "☯": "bagua", "🛡": "renwang", "🪓": "guanshi", "❄": "hanbing", "🏹": "qilin", "💥": "#hp0", "☠": "#dead", "👑": "#lord", "🎴": "#cards" };
  function mark(h){
    var m = /^((?:[\uD83C-\uD83E][\uDC00-\uDFFF]|[\u25B6\u2600-\u265F\u2667-\u27BF])\uFE0F?)\s*/.exec(h), k; if(!m) return h; k = MARK[m[1].replace("\uFE0F", "")] || ""; h = h.slice(m[0].length);
    if(k.charAt(0) === "#") return ic(k.slice(1)) + h; k = k && MG.TG && MG.TG.sgs && MG.TG.sgs.ART ? MG.TG.sgs.ART[k] : ""; return (k ? '<img class="ic ic-art" src="' + k + '" alt="" draggable="false">' : "") + h;
  }
  // 遊戲裡的「圖」牌只用真的圖片，不用表情符號
  function noEmoji(ws){ return (ws || []).map(function(w){ var p = MG.picOf(w); return !p || MG.isUrl(p) ? w : Object.assign({}, w, { img: "-" }); }); }
  // 身分徽章：主公、忠臣、反賊、內奸有圖；兩隊對戰用顏色
  function role(r, R, en){ var k = { Z: "lord", C: "loyal", F: "rebel", N: "spy" }[r]; return r ? '<span class="sg-r' + (k ? " ro" : "") + '" style="background:' + R[r].c + '">' + (k ? ic(k) : "") + R[r].n + '<u> ' + en + '</u></span>' : '<span class="sg-r un" title="？">' + ic("unknown") + '</span>'; }
  MG.Stage = { wait: '<span class="wt">送出了，等一下…<span class="fe-t">Sending…</span></span>', plates: plates, board: board, picks: picks, kd: kd, bk: bk, fitK: fitK, fitN: fitN, seat: seat, seats: seats, bar: bar, ring: ring, pet: pet, petName: petName, face: face, deal: deal, ic: ic, mark: mark, noEmoji: noEmoji, role: role, on: on, ink: ink, fly: fly, hit: hit, heal: heal, banner: banner, clean: function(){ if(layer) layer.innerHTML = ""; }, pop: pop, fan: fan, fx: fx, sgs: sgs, BG: BG, SFX: SFX };
})();
