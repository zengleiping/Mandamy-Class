/* 表情符號 → 老師生成的圖示（icons/e/*.png）
   畫面上出現對照表裡的表情符號就換成圖；老師、學生打字的地方（輸入框、可編輯區、投影片文字框）不動。
   要加新圖示：把 128×128 去背 png 放進 icons/e/，在 M 加一行就好。
   要指定沒有表情符號可代表的圖：直接寫 <img class="mm-emo" src="icons/e/xxx.png" alt="">。 */
(function(){
  if(window.MMEmo) return;
  var me = document.currentScript, base = me && me.src ? me.src.replace(/emo\.js.*$/, "") : "";
  var M = {}, T = {}, S = "";
  function add(name, list){ list.split(" ").forEach(function(e){ M[e] = name; }); }
  "baozi 🥟|mantou 🥯|hotdog 🌭|riceball 🍙|danbing 🥞|cheesedanbing 🧀|sandwich 🥪|radishcake 🍘|toast 🍞|burger 🍔|ramen 🍜|rice 🍚|chocomilk 🍫|orangejuice 🧃|cola 🥤|milk 🥛|coffee ☕|tea 🍵|bubbletea 🧋|wallet 💵 💰|menu 🍽|wheel 🎡|shop 🏪|apple 🍎|banana 🍌|grapes 🍇|watermelon 🍉|strawberry 🍓|orange 🍊|pineapple 🍍|mango 🥭|peach 🍑|cherry 🍒|lemon 🍋|kiwi 🥝|pear 🍐|coconut 🥥|melon 🍈|greenapple 🍏|tomato 🍅|avocado 🥑|dog 🐶 🐕|cat 🐱 🐈|rabbit 🐰 🐇|bear 🐻|panda 🐼|fox 🦊|tiger 🐯 🐅|lion 🦁|cow 🐮 🐄|pig 🐷 🐖|frog 🐸|monkey 🐵 🐒|chicken 🐔 🐓|penguin 🐧|elephant 🐘|giraffe 🦒|horse 🐴|sheep 🐑|turtle 🐢|fish 🐟 🐠|dolphin 🐬|butterfly 🦋|bee 🐝|duck 🦆 🐥|mouse 🐭|hamster 🐹|owl 🦉|snake 🐍|zebra 🦓|crocodile 🐊|bell 🔔|belloff 🔕 🔇|trash 🗑|alarm ⏰ ⏱ ⏲ 🕒 🕘|warn ⚠|books 📚|link 🔗|mic 🎙 🎤|sparkle ✨ 🌟 🪄|party 🎉 🎊|help 🛟|play ▶️|gear ⚙ 🔧|eye 👁 👀|key 🔑|globe 🌐 🌏 🌍 🌎|note 📝 🗒 📄 📃|book 📖 📔 📒 📕 📗 📘 📙|school 🏫|chart 📊 📈|lock 🔒 🔐|unlock 🔓|check ✅|cross ❌|person 👤 🧑 👧 🧒 👩‍🏫 👨‍🏫 🧑‍🏫|people 👥 🧑‍🤝‍🧑 🤝 👯|picture 🖼|camera 📷 📸|screen 🖥 💻|save 💾|folder 📁 📂 🗂 🗄|broom 🧹|home 🏠|list 📋 🗳|clip 📎|cloud ☁|shuffle 🔀|refresh 🔄 🔁|thumb 👍|hand ✋ 🙋 👋 🖐|heart ❤ 💖|trophy 🏆 🏅 🥇|fire 🔥|pin 📌 📍|palette 🎨 🖌 🖍|scissors ✂|box 📦|bulb 💡|../act-capsule ⏳ ⌛|../act-pencil ✏ ✍ 🖊 🖋|../act-find 🔍 🔎|../act-sound 🔊 📢 📣 🔈|../act-quiz 🎯|../act-qa 💬 🗣|../act-cards 🃏|../act-flashcard 🎴 📇|../act-listenorder 👂|../act-phone 📱|../act-dtq 📅 🗓 📆|../act-petpark 🏡|../act-petgame 🐾|../act-order 🍳"
    .split("|").forEach(function(s){ var i = s.indexOf(" "); add(s.slice(0, i), s.slice(i + 1)); });
  // 可以直接用文字代替的
  var tx = { "➕": "＋", "➖": "－", "⏹": "■", "⏸": "❚❚", "⏭": "»", "⏮": "«", "⏵": "▶", "❗": "！", "❓": "？", "🟰": "＝" }; for(var k0 in tx) T[k0] = tx[k0];
  // 還沒有圖的：後面接著文字時只留文字
  S = "🔤 📴 🎛 📐 🧪 🎬 🎲 🙈 📤 📥 🧭 🚀 🧰 ⚡ 🎮 🎵 🗃 🌿 🌙 🎓 🔘 🔷 🎞 🧽 👆 👇 🏁 🙂 💪 📛 🔼 🌱 ⏪ 🔖 🎺 🌡 🔌 📮 📑 🖱 🎭 🪟 🚦 🪙 🎥 🀄 🔴 🟢 🌧 🌊 🌲 📻 🔢 🥧 🎁 👑 ⭐ ✊ 💥 🛋 ⚔ 🛡 🌪 🔳 🪜 🏷";
  var strip = {}; S.split(" ").forEach(function(e){ strip[e] = 1; });
  function rx(ks){ return ks.sort(function(a, b){ return b.length - a.length; }).join("|"); }
  var RE = new RegExp("(" + rx(Object.keys(M).concat(Object.keys(T))) + ")(?:\uFE0F|\uD83C[\uDFFB-\uDFFF])*(?!\u200D)", "g"), RS = new RegExp("(?:" + rx(Object.keys(strip)) + ")\uFE0F?[ \u00A0\u3000]*(?=[^\\s])", "g");
  var ALL = new RegExp("(?:" + rx(Object.keys(M).concat(Object.keys(T), Object.keys(strip))) + ")\uFE0F?[ \u00A0]*", "g");
  var Q = /[\u2300-\u27BF\u2B50\u2601\u25B6\uD83C-\uD83E]/;
  var SKIP = "script,style,textarea,input,svg,noscript,.no-emo,.movable-text,.mmn-view,.mmn-edit,[contenteditable]:not([contenteditable='false'])";
  function plain(s){ return s == null || !Q.test(s) ? s : String(s).replace(/👎\uFE0F?/g, "").replace(ALL, function(m){ for(var k in T) if(m.indexOf(k) === 0) return T[k]; return ""; }); }
  function img(name, flip){ var i = document.createElement("img"); i.className = "mm-emo" + (flip ? " mm-emo-x" : ""); i.alt = ""; i.draggable = false; i.src = base + "icons/e/" + name + ".png"; return i; }
  function text(n){
    var s = n.nodeValue; if(!s || !Q.test(s)) return;
    var p = n.parentNode; if(!p || p.nodeType !== 1 || !p.closest || p.closest(SKIP)) return;
    if(p.tagName === "OPTION" || p.tagName === "TITLE"){ if(p.tagName === "OPTION" && p.hasAttribute("value")){ var t = plain(s); if(t !== s && t.trim()) n.nodeValue = t; } return; }
    var s1 = s.replace(RS, ""), f = null, last = 0, m; if(!s1.trim()) s1 = s;
    s1 = s1.replace(/👎/g, "👍\u2060"); RE.lastIndex = 0;
    while((m = RE.exec(s1))){
      if(m.index && s1.charAt(m.index - 1) === "\u200D") continue;
      f = f || document.createDocumentFragment();
      if(m.index > last) f.appendChild(document.createTextNode(s1.slice(last, m.index)));
      last = m.index + m[0].length;
      if(T[m[1]]) f.appendChild(document.createTextNode(T[m[1]]));
      else { var x = s1.charAt(last) === "\u2060"; if(x) last++; f.appendChild(img(M[m[1]], x)); }
    }
    if(!f){ if(s1 !== s) n.nodeValue = s1; return; }
    if(last < s1.length) f.appendChild(document.createTextNode(s1.slice(last)));
    p.replaceChild(f, n);
  }
  function run(root){
    if(root.nodeType === 3) return text(root);
    if(root.nodeType !== 1 || !Q.test(root.textContent)) return;
    var w = document.createTreeWalker(root, 4, null, false), l = [], n; while((n = w.nextNode())) if(Q.test(n.nodeValue)) l.push(n);
    l.forEach(text);
  }
  var st = document.createElement("style");
  st.textContent = "img.mm-emo{display:inline-block !important;width:1.2em !important;height:1.2em !important;min-width:0 !important;max-width:none !important;max-height:none !important;margin:0 .06em !important;padding:0 !important;border:0 !important;border-radius:0 !important;box-shadow:none !important;background:none !important;object-fit:contain;vertical-align:-.24em;pointer-events:none;flex:none;} img.mm-emo-x{-webkit-transform:rotate(180deg);transform:rotate(180deg);}";
  (document.head || document.documentElement).appendChild(st);
  ["alert", "confirm", "prompt"].forEach(function(k){ var o = window[k]; if(typeof o !== "function") return; window[k] = function(m, d){ return k === "prompt" ? o.call(window, plain(m), d === undefined ? "" : d) : o.call(window, plain(m)); }; });
  window.MMEmo = { run: run, plain: plain, img: function(name){ return '<img class="mm-emo" src="' + base + 'icons/e/' + name + '.png" alt="">'; } };
  new MutationObserver(function(ms){ for(var i = 0; i < ms.length; i++){ var m = ms[i]; if(m.type === "characterData") text(m.target); else for(var j = 0; j < m.addedNodes.length; j++) if(m.addedNodes[j].parentNode) run(m.addedNodes[j]); } })
    .observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  if(document.body) run(document.body);
})();
