/* 連上雲端（Firebase）的共用程式，每一頁都用這一份。這個檔案要用最舊的寫法（ES5），舊手機才讀得懂。
   - Firebase 程式放在自己網站的 vendor/firebase.js（轉成舊手機也能跑的寫法；官方網址的版本 Chrome 79 以前、舊 iPhone 讀不懂）。
     要升級時：用 esbuild 把 firebase/app、database、auth、storage 打包成 iife（--target=chrome60,safari11），掛在 window.mmFB，並把 slides/sw.js 的 CACHE_VERSION 加一號。
   - 載不到、登入失敗會自動重試；瀏覽器的資料庫（IndexedDB）卡住沒回應時，改用別的方式記住登入。
   用法：mmFBConnect().then(function(c){ c.app, c.db, c.mods = [app, database, auth, storage] }) */
(function(){
  var base = (function(){ var s = document.currentScript; return s && s.src ? s.src.replace(/fb-boot\.js.*$/, "") : ""; })();
  function wait(ms){ return new Promise(function(r){ setTimeout(r, ms); }); }
  function loadScript(url){ return new Promise(function(ok, no){ var s = document.createElement("script"), t = setTimeout(function(){ no(new Error("timeout " + url)); }, 20000); s.src = url; s.onload = function(){ clearTimeout(t); ok(); }; s.onerror = function(){ clearTimeout(t); no(new Error("load " + url)); }; document.head.appendChild(s); }); }
  function sdk(n){
    if(window.mmFB) return Promise.resolve(window.mmFB);
    return loadScript(base + "vendor/firebase.js?v=12.18.0" + (n ? "&r=" + n : "")).then(function(){ if(!window.mmFB) throw new Error("firebase"); return window.mmFB; }).catch(function(e){ if(n >= 5) throw e; return wait(700 * Math.pow(1.8, n)).then(function(){ return sdk(n + 1); }); });
  }
  function firstUser(m, auth, probe){ return new Promise(function(ok, no){ var un = null, t = setTimeout(function(){ no(new Error("auth-timeout")); }, 65000); if(probe) idbStuck().then(function(b){ if(b){ clearTimeout(t); no(new Error("idb-stuck")); } }); un = m.onAuthStateChanged(auth, function(u){ clearTimeout(t); setTimeout(function(){ try{ if(un) un(); }catch(e){} }, 0); ok(u); }); }); }
  // IndexedDB 真的卡住了嗎？（只有真的卡住才換方式；單純網路慢要繼續等，不然老師會被當成沒登入）
  function idbStuck(){ return new Promise(function(r){ var t = setTimeout(function(){ r(true); }, 6000); function no(){ clearTimeout(t); r(false); } try{ var q = window.indexedDB.open("mm-probe", 1); q.onsuccess = function(){ try{ q.result.close(); }catch(e){} no(); }; q.onerror = q.onblocked = no; }catch(e){ no(); } }); }
  function anon(m, auth, n){
    if(auth.currentUser) return Promise.resolve(auth.currentUser);
    return Promise.race([m.signInAnonymously(auth), wait(15000).then(function(){ throw { code: "auth/network-request-failed" }; })]).then(function(r){ return (r && r.user) || auth.currentUser; }).catch(function(e){
      var c = (e && e.code) || ""; if(n >= 6 || /operation-not-allowed|admin-restricted|invalid-api-key/.test(c)) throw e;
      return wait(Math.min(8000, 800 * Math.pow(1.8, n))).then(function(){ return anon(m, auth, n + 1); });
    });
  }
  window.mmFBConnect = function(){
    return sdk(0).then(function(F){
      var app = F.app.initializeApp(window.FIREBASE_CONFIG), auth = F.auth.getAuth(app);
      return firstUser(F.auth, auth, true).catch(function(e){
        if(!e || e.message !== "idb-stuck") throw e;
        // 有些手機的 IndexedDB 會一直沒回應：換一個不用 IndexedDB 的連線
        app = F.app.initializeApp(window.FIREBASE_CONFIG, "mm2");
        auth = F.auth.initializeAuth(app, { persistence: [F.auth.browserLocalPersistence, F.auth.inMemoryPersistence], popupRedirectResolver: F.auth.browserPopupRedirectResolver });
        return firstUser(F.auth, auth, false);
      }).then(function(u){ return u || anon(F.auth, auth, 0); }).then(function(){ return { app: app, auth: auth, db: F.db.getDatabase(app), mods: [F.app, F.db, F.auth, F.storage] }; });
    });
  };
})();
