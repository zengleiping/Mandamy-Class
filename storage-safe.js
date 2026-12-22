/* 有些瀏覽器（隱私模式、App 內建瀏覽器、封鎖 Cookie）不給網頁用 localStorage，一碰就出錯，整頁會停住變空白。
   放在每一頁的最前面：不能用的話換成只存在記憶體裡的替身，頁面照樣能開，只是關掉後不記得設定。 */
(function(){
  ["localStorage", "sessionStorage"].forEach(function(k){
    try{ var s = window[k]; s.setItem("__mm_t", "1"); s.removeItem("__mm_t"); return; }catch(e){ try{ if(window[k] && window[k].length) return; }catch(e2){} }   // 空間滿了但讀得到：維持原樣
    var m = {}, api = { getItem: function(n){ n = String(n); return Object.prototype.hasOwnProperty.call(m, n) ? m[n] : null; }, setItem: function(n, v){ m[String(n)] = String(v); }, removeItem: function(n){ delete m[String(n)]; }, clear: function(){ m = {}; }, key: function(i){ return Object.keys(m)[i] || null; } };
    Object.defineProperty(api, "length", { get: function(){ return Object.keys(m).length; } });
    try{ Object.defineProperty(window, k, { value: api, configurable: true }); }catch(e3){}
  });
})();
