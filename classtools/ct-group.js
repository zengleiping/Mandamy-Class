/* 課堂工具箱：把同類的小工具合併成一個視窗（上面有分頁可以切換），少用的收到「少用的工具」。要放在其他 ct-*.js 之後載入。
   合併後沿用第一個工具的 id，所以以前釘選的工具、視窗位置、各工具存的資料都還在。 */
(function(){
  "use strict"; var CT = window.CT; if(!CT) return; var h = CT.h;
  function take(id){ var t = CT.tools.filter(function(x){ return x.id === id; })[0]; if(t) CT.tools.splice(CT.tools.indexOf(t), 1); return t; }

  // parts：[工具 id, 分頁名稱]；第一個工具的 id 就是合併後的 id
  function group(cat, icon, name, parts){
    var subs = parts.map(function(p){ return { id: p[0], label: p[1], t: take(p[0]) }; }).filter(function(s){ return s.t; }); if(!subs.length) return;
    var id = subs[0].id; subs.slice(1).forEach(function(s){ CT.alias[s.id] = id; });
    CT.add({ id: id, cat: cat, icon: icon, name: name, has: subs.map(function(s){ return s.label; }),
      w: Math.max.apply(null, subs.map(function(s){ return s.t.w || 420; })), h: Math.max.apply(null, subs.map(function(s){ return s.t.h || 360; })) + 46,
      build: function(bd, win){
        bd.style.cssText += "display:flex;flex-direction:column;";
        var bar = h("div", { class: "ct-tabs" }), cur = null; bd.appendChild(bar);
        subs.forEach(function(s){ s.btn = h("button", { type: "button", class: "ct-tab", text: s.label, onclick: function(){ show(s.id); } }); s.pane = null; bar.appendChild(s.btn); });
        // 換分頁時原本的繼續跑（例如計時器不會停）；沒打開過的分頁先不建立
        function show(sid){
          var s = subs.filter(function(x){ return x.id === sid; })[0] || subs[0]; cur = s; CT.save("tab_" + id, s.id);
          if(!s.pane){
            s.mini = ""; s.pane = h("div", { class: "ct-pane" }); bd.appendChild(s.pane);
            s.win = { id: s.id, el: win.el, body: s.pane, title: s.t.name, close: function(){ win.close(); }, setTitle: function(x){ win.setTitle(x); }, onClose: function(f){ win.onClose(f); }, setMini: function(x){ s.mini = x || ""; if(cur === s) win.setMini(s.mini); } };
            try{ s.t.build(s.pane, s.win); }catch(e){ s.pane.textContent = "這個工具發生錯誤：" + e.message; console.error(e); }
          }
          subs.forEach(function(x){ x.btn.classList.toggle("on", x === s); if(x.pane) x.pane.classList.toggle("on", x === s); });
          win.setMini(s.mini); if(s.win.onResize) s.win.onResize();
        }
        win.showTab = show; win.onResize = function(){ if(cur && cur.win.onResize) cur.win.onResize(); };
        show(CT.wantTab || CT.load("tab_" + id, id));
      } });
  }
  function set(id, o){ var t = CT.find(id); if(t) Object.keys(o).forEach(function(k){ t[k] = o[k]; }); }

  CT.cats = [{ id: "play", name: "🎯 上課互動" }, { id: "time", name: "⏰ 時間和秩序" }, { id: "show", name: "🖥 展示和書寫" }, { id: "rare", name: "少用的工具", fold: true }];
  group("play", "🏆", "記分板", [["teamscore", "小組"], ["honor", "個人"]]);
  group("play", "🪙", "骰子硬幣", [["dice", "骰子"], ["coin", "硬幣"], ["rps", "猜拳"]]);
  group("time", "⏱️", "計時器", [["timer", "倒數"], ["stopwatch", "碼錶"]]);
  group("time", "🚦", "指令牌", [["light", "紅綠燈"], ["symbols", "活動指令"]]);
  group("time", "📢", "教室聲音", [["db", "音量偵測"], ["noise", "背景音"]]);
  group("show", "🖼️", "播放教材", [["gallery", "圖片"], ["pdf", "PDF"], ["video", "影片"], ["web", "網頁"]]);
  group("show", "📱", "實物投影", [["doccam", "用手機拍"], ["camera", "用電腦鏡頭"]]);
  group("show", "🗒️", "便利貼和貼紙", [["notes", "便利貼"], ["stamp", "貼紙"]]);
  set("draw", { cat: "play", name: "籤筒", img: "icons/draw-wheel.png" }); set("groups", { cat: "play", name: "分組" }); set("buzz", { cat: "play", name: "手機搶答", live: true }); set("poll", { cat: "play", name: "投票", live: true });
  set("flow", { name: "今天的流程" }); set("days", { name: "倒數日" });
  set("paint", { cat: "show", name: "白板" }); set("qr", { cat: "show", name: "QR Code" }); set("links", { cat: "show", name: "網站捷徑" }); set("rec", { cat: "show", name: "錄影錄音" });
  set("clock", { cat: "rare", name: "時鐘" }); set("calendar", { cat: "rare" }); set("timetable", { cat: "rare" }); set("contact", { cat: "rare", name: "聯絡簿草稿" }); set("marquee", { cat: "rare", name: "跑馬燈" });
  CT.alias.exam = "days";
  var ORDER = ["draw", "groups", "teamscore", "buzz", "poll", "dice", "timer", "flow", "days", "light", "db", "paint", "gallery", "doccam", "notes", "links", "qr", "rec"];
  function rank(t){ var i = ORDER.indexOf(t.id); return i < 0 ? 99 : i; }
  CT.tools.sort(function(a, b){ return rank(a) - rank(b); });
})();
