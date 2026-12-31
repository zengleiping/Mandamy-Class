/* 曼米中文 · 遊戲舞台：開始玩的時候把整個畫面換成牌桌場景（stage.css），加上飛牌、受傷、回合橫幅和音效。
   背景圖：放 games/{遊戲}/bg.jpg 再把代號加進 BG；音效：放 games/sfx/{名稱}.mp3 再把名稱加進 SFX，沒有檔案就用合成的聲音。 */
(function(){
  var MG = window.MG, root = document.documentElement, layer = null, stack = [], BG = { sgs: 1, mj: 1, rummi: 1, avalon: 1, love: 1, roach: 1 }, SFX = { card: 1, deal: 1, slash: 1, hurt: 1, heal: 1, drum: 1, gong: 1, magic: 1, thunder: 1, tile: 1, dead: 1, war: 1 };
  function on(id){
    stack.push(id); paint(); Object.keys(SFX).forEach(load); return function(){ var i = stack.lastIndexOf(id); if(i >= 0) stack.splice(i, 1); paint(); };
  }
  function paint(){
    ["avalon"].concat(Object.keys(MG.TG || {})).forEach(function(g){ root.classList.toggle("gm-" + g, stack[stack.length - 1] === g); }); root.classList.toggle("gm", stack.length > 0);
    var id = stack[stack.length - 1]; root.style.setProperty("--gm-bg", id && BG[id] ? "url(" + id + "/bg.jpg)" : "none");
    if(stack.length && !layer){ layer = document.createElement("div"); layer.className = "gm-fx"; layer.setAttribute("aria-hidden", "true"); document.body.appendChild(layer); }
    if(!stack.length && layer){ layer.parentNode.removeChild(layer); layer = null; }
  }
  var calm = false; try{ calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches; }catch(e){}
  function put(cls, html, ms, css){ if(!layer) return null; var d = document.createElement("div"); d.className = cls; d.innerHTML = html || ""; if(css) for(var k in css) d.style[k] = css[k]; layer.appendChild(d); setTimeout(function(){ if(d.parentNode) d.parentNode.removeChild(d); }, ms); return d; }
  function vis(e){ if(!e) return null; var r = e.getBoundingClientRect(); return r.width && r.bottom > 0 && r.top < window.innerHeight ? r : null; }
  // 從 a 飛到 b（b 先藏起來，飛到了才出現）
  function fly(a, b, delay){
    var p = a && (a.getBoundingClientRect ? vis(a) : a), q = vis(b); if(!p || !q || calm || !layer) return; var c = b.cloneNode(true); c.removeAttribute("data-c"); c.className += " gm-fly"; c.style.cssText = "left:" + q.left + "px;top:" + q.top + "px;width:" + q.width + "px;height:" + q.height + "px;margin:0;";
    var dx = p.left + p.width / 2 - q.left - q.width / 2, dy = p.top + p.height / 2 - q.top - q.height / 2; c.style.transform = c.style.webkitTransform = "translate(" + dx + "px," + dy + "px) scale(.5) rotate(-14deg)"; c.style.opacity = .3; b.style.visibility = "hidden"; layer.appendChild(c);
    setTimeout(function(){ c.style.transform = c.style.webkitTransform = "none"; c.style.opacity = 1; }, 20 + (delay || 0)); setTimeout(function(){ if(c.parentNode) c.parentNode.removeChild(c); b.style.visibility = ""; }, 380 + (delay || 0));
  }
  function anim(e, cls, ms){ if(!e || calm) return; e.classList.add(cls); setTimeout(function(){ e.classList.remove(cls); }, ms || 600); }
  function pop(e, txt, cls){ var r = vis(e); if(r) put("gm-pop " + (cls || ""), txt, 1100, { left: r.left + r.width / 2 + "px", top: r.top + Math.min(r.height, 150) / 2 + "px" }); }
  function hit(e, n){ anim(e, "gm-hit", 550); var r = vis(e); if(r && !calm) put("gm-slash", "", 420, { left: r.left + "px", top: r.top + "px", width: r.width + "px", height: Math.min(r.height, 170) + "px" }); pop(e, "−" + n, "bad"); }
  function heal(e, n){ anim(e, "gm-heal", 800); pop(e, "＋" + n, "good"); }
  // 發牌：蓋著從牌堆飛到位子上，翻開、落下；many＝一次發很多張（快一點），gone＝發給別人（不翻開）
  function deal(from, to, delay, many, gone, done){
    var p = vis(from), q = vis(to); if(!p || !q || calm || !layer){ if(!gone) fx("tile"); if(done) done(); return; } var w = gone ? 34 : q.width, h = gone ? 45 : q.height, c = gone ? document.createElement("div") : to.cloneNode(true), x = gone ? q.left + q.width / 2 - w / 2 : q.left, y = gone ? q.top + q.height / 2 - h / 2 : q.top, ms = many ? 260 : 460;
    c.removeAttribute("data-i"); c.className += " gm-dl dn" + (gone ? " rm-t" : ""); c.style.cssText = "left:" + x + "px;top:" + y + "px;width:" + w + "px;height:" + h + "px;margin:0;"; if(!gone) c.style.setProperty("--o", to.style.getPropertyValue("--o")); function tf(v, t){ c.style.webkitTransition = "-webkit-transform " + t + "ms cubic-bezier(.25,.75,.35,1)"; c.style.transition = "transform " + t + "ms cubic-bezier(.25,.75,.35,1), opacity .15s"; c.style.webkitTransform = c.style.transform = v; }
    var dx = p.left + p.width / 2 - x - w / 2, dy = p.top + p.height / 2 - y - h / 2, up = "translate(0,-" + (many ? 10 : 34) + "px) rotate(0deg) scale(" + (many ? 1.05 : 1.35) + ")"; if(!gone) to.style.visibility = "hidden"; c.style.opacity = 0; c.style.webkitTransform = c.style.transform = "translate(" + dx + "px," + dy + "px) rotate(-10deg) scale(.8)"; layer.appendChild(c);
    function at(t, f){ setTimeout(function(){ if(c.parentNode) f(); }, delay + t); }
    at(20, function(){ c.style.opacity = 1; if(!many || delay % 190 < 95) fx("deal"); tf(gone ? "translate(0,0) rotate(6deg) scale(.7)" : up, ms); });
    if(gone){ at(ms + 40, function(){ c.style.opacity = 0; }); at(ms + 220, end); return; }
    at(ms + 30, function(){ tf(up + " scaleX(.04)", 90); }); at(ms + 125, function(){ c.classList.remove("dn"); tf(up, 100); }); at(ms + (many ? 230 : 420), function(){ tf("none", 130); }); at(ms + (many ? 360 : 550), function(){ if(!many) fx("tile"); end(); });
    function end(){ if(c.parentNode) c.parentNode.removeChild(c); if(!gone) to.style.visibility = ""; if(done) done(); }
  }
  function banner(zh, en, cls){ put("gm-ban " + (cls || ""), '<div><b>' + zh + '</b><i>' + (en || "") + '</i></div>', 1500); }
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
      var c = ctx(); if(!c) return MG.beep("pop"); if(c.state === "suspended" && c.resume) c.resume();
      if(SFX[k]){ if(buf[k] && buf[k] !== 1){ var s = c.createBufferSource(); s.buffer = buf[k]; s.connect(c.destination); s.start(); return; } load(k); }
      if(SY[k]) SY[k](c, c.currentTime + .005); else MG.beep(k);
    }catch(e){}
  }
  // ---------- 三國殺：比較前後兩個畫面，決定要演什麼（原版、簡化版、老師投影共用） ----------
  function sgs(el, t, my){
    var S = el.__gm, seat = function(j){ return el.querySelector('[data-seat="' + j + '"]'); }, n = { k: t.k, hp: (t.hp || []).slice(), al: (t.al || []).slice(), cur: t.cur, ph: t.ph, lg: t.lg.length ? t.lg[t.lg.length - 1].n : 0, tb: Array.isArray(t.tb) ? t.tb.slice() : [], h: null }, cards = el.querySelectorAll(".sg-mt .sg-c, .sg-mc .sg-c"), l0 = S ? S.lg : 0, news, i, s;
    var hand = el.querySelector(".sg-h:not(.show)"); fan(hand); if(my >= 0 && hand) n.h = Array.prototype.map.call(hand.querySelectorAll("[data-c]"), function(x){ return x.getAttribute("data-c"); }); el.__gm = n; if(!S || t.ph === "pick") return;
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
  MG.Stage = { deal: deal, ic: ic, mark: mark, noEmoji: noEmoji, role: role, on: on, fly: fly, hit: hit, heal: heal, banner: banner, pop: pop, fan: fan, fx: fx, sgs: sgs, BG: BG, SFX: SFX };
})();
