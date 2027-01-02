// 老師切到別的分頁：裁判在老師的網頁上，計時器會被瀏覽器放慢（五分鐘後一分鐘才跑一次）。看學生那邊還順不順。
// 把老師的網頁假裝成藏起來的樣子（計時器一分鐘一次、不畫動畫），比較看得到、藏起來各 12 秒裡學生走了幾步。
// N=4 node hide.js love roach …；OLD=1：不給用背景執行緒（＝以前的情況）
const L = require('./lib.js'), E = L.E;
const fake = () => {
  window.__hid = false; if (window.__old) window.Worker = undefined;
  Object.defineProperty(document, 'hidden', { get: () => window.__hid }); Object.defineProperty(document, 'visibilityState', { get: () => (window.__hid ? 'hidden' : 'visible') });
  const si = window.setInterval, ra = window.requestAnimationFrame; window.setInterval = (f, ms, ...a) => { let last = 0; return si(() => { if (window.__hid && Date.now() - last < 60000) return; last = Date.now(); f(...a); }, ms); };
  window.requestAnimationFrame = f => ra(t => { const go = () => (window.__hid ? setTimeout(go, 500) : f(t)); go(); });
};
// 阿瓦隆、小丑牌沒有共用的牌桌：隨便按看得到的按鈕，數老師那邊寫出去幾次不同的狀態
const any = () => { const vis = e => { const r = e.getBoundingClientRect(); return r.width > 6 && r.height > 6 && getComputedStyle(e).visibility !== 'hidden'; }; const d = document.querySelector('dialog[open]'), q = [...(d || document.querySelector('#app')).querySelectorAll('button:not([disabled]),.jk-c,[data-jc],[data-u]')].filter(e => vis(e) && !/離開|Quit|規則|Rules|教學|換名字|登出/.test(e.textContent)); if (q.length) q[q.length * Math.random() | 0].click(); };
const host = r => { const o = Object.assign({}, r); delete o.players; delete o.scores; return JSON.stringify(o); };
(async () => {
  const b = await L.launch();
  await Promise.all(process.argv.slice(2).map(async a => {
    const { game, set } = L.parse(a), own = /joker|avalon/.test(game), D = L.newDb(), N = +(E.N || 4), T = await L.page(b, 'teacher', D, { w: 1366, h: 650, warp: 4 });
    if (E.OLD) await T.addInitScript(() => { window.__old = 1; }); await T.addInitScript(fake);
    await L.setup(T, game, set); await T.click('#go-live'); await T.waitForSelector('.lv-code .code'); const code = (await T.textContent('.lv-code .code')).trim(), S = [];
    for (let i = 0; i < N; i++) { const p = await L.page(b, 'u' + i, D, { w: 390, h: 664, warp: 4 }); S.push(p); await p.goto('https://mm.test/games/index.html?code=' + code + '&name=' + encodeURIComponent(L.NAMES[i])); await p.click('#go'); }
    await L.sleep(400); await T.click('#lv-start'); await L.sleep(2200); const r = [];
    for (const h of [false, true]) { await T.evaluate(h => { window.__hid = h; document.dispatchEvent(new Event('visibilitychange')); }, h); const t0 = Date.now(); let k = '', n = 0, end = 0; while (Date.now() - t0 < 12000 && !end) { const q = await Promise.all(S.map(p => p.evaluate(own ? any : L.auto).catch(() => ''))); end = q.every(x => x === 'end'); const s = own ? host(D.get('liveGames/' + code)) : await S[0].evaluate(() => { const x = window.__x; return x && x.t ? x.t.k + x.t.ph : ''; }).catch(() => ''); if (s !== k) { k = s; n++; } await L.sleep(60); } r.push((h ? '藏起來 ' : '看得到 ') + n + ' 步' + (end ? '（玩完了）' : '')); }
    console.log((E.OLD ? '以前 ' : '現在 ') + a, r.join('，'), '錯誤', JSON.stringify([T, ...S].flatMap(p => p.__errs).slice(0, 2)));
  })); await b.close();
})().catch(e => { console.log('壞', e.message.slice(0, 300)); process.exit(1); });
