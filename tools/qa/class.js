// 一整堂課：同一個房間連續玩好幾個遊戲。有兩個同名的學生、一個遲到的學生；每一局玩幾秒就結束，看排行、再玩一局、換遊戲。
// 檢查：每個人都進得了牌桌、畫面沒有疊到上一個遊戲的東西、換到一般活動時牌桌的樣子有收掉、不鎖屏有沒有要求和放手。
// OUT=資料夾 PLAY=5 node class.js love mine quiz joker …（每個名字一局；同一個名字連續寫兩次＝按「再玩一局」）
const L = require('./lib.js'), E = L.E, games = process.argv.slice(2);
const wl = () => { const w = window.__wl = { ask: 0, on: 0 }; Object.defineProperty(navigator, 'wakeLock', { value: { request: () => { w.ask++; const t = new EventTarget(); w.on++; t.release = () => { if (!t.d) { t.d = 1; w.on--; t.dispatchEvent(new Event('release')); } return Promise.resolve(); }; w.last = t; return Promise.resolve(t); } } }); };
const any = () => { const vis = e => { const r = e.getBoundingClientRect(); return r.width > 6 && r.height > 6 && getComputedStyle(e).visibility !== 'hidden'; }; const d = document.querySelector('dialog[open]'), q = [...(d || document.querySelector('#app')).querySelectorAll('button:not([disabled]),.jk-c,[data-jc],[data-u]')].filter(e => vis(e) && !/離開|Quit|規則|Rules|教學|換名字|登出/.test(e.textContent)); if (q.length) q[q.length * Math.random() | 0].click(); };
const look = () => { const q = s => document.querySelectorAll(s).length, h = document.documentElement, gm = [...h.classList].filter(c => /^gm/.test(c)).join('.'), x = window.__x; return { gm, stu: q('.tg-stu'), host: q('.tg-host,.av-host,.jk-mg'), fx: q('.gm-fx'), fxn: q('.gm-fx > *'), dlg: q('dialog[open]'), seat: x && x.t && x.me ? x.me.p : null, hand: q('.tg-c [data-c],.tg-c [data-i],.jk-c'), txt: (document.querySelector('#app').innerText || '').replace(/\s+/g, ' ').slice(0, 60), ox: h.scrollWidth - innerWidth }; };
(async () => {
  const b = await L.launch(), D = L.newDb(), T = await L.page(b, 'teacher', D, { w: 1366, h: 650, warp: 3 }), S = []; await T.addInitScript(wl);
  const join = async (n, w, h) => { const p = await L.page(b, 'u' + S.length, D, { w, h, warp: 3 }); await p.addInitScript(wl); S.push(p); await p.goto('https://mm.test/games/index.html?code=' + code + '&name=' + encodeURIComponent(n)); await p.click('#go', { timeout: 15000 }); };
  await L.setup(T, L.parse(games[0]).game, L.parse(games[0]).set); await T.click('#go-live'); await T.waitForSelector('.lv-code .code'); const code = (await T.textContent('.lv-code .code')).trim();
  await join('小明', 390, 664); await join('小明', 844, 340); await join('安娜', 375, 553); await L.sleep(300); const bad = [], t0 = Date.now();
  for (let g = 0; g < games.length; g++) {
    const { game, set } = L.parse(games[g]);
    if (g) {
      if (games[g] === games[g - 1]) await T.click('#lv-again');
      else { await T.click('#lv-mode'); await T.waitForSelector('[data-game="' + game + '"]', { state: 'attached', timeout: 8000 }); await T.evaluate(x => document.querySelector('[data-game="' + x + '"]').click(), game); await L.sleep(150); for (const k in set) await T.evaluate(([k, v]) => { const q = document.querySelector('[data-seg="' + k + '"] [data-v="' + v + '"]'); if (q) q.click(); }, [k, String(set[k])]); await T.evaluate(() => (document.querySelector('#lv-apply') || document.querySelector('#go-apply')).click()); }
      await T.waitForSelector('#lv-start', { timeout: 8000 });
    }
    await L.sleep(250); const lob = await Promise.all([T, ...S].map(p => p.evaluate(look))); await T.click('#lv-start'); await L.sleep(1900); if (!g) await join('大衛', 390, 740);   // 遲到的
    const t1 = Date.now(); while (Date.now() - t1 < +(E.PLAY || 5) * 1000) { await Promise.all(S.map(p => p.evaluate(() => 0).then(() => p.evaluate(/^(quiz|order|whack|blast|match|cards|find|joker|avalon)$/.test(game) ? any : L.auto)).catch(() => 0))); await L.sleep(80); }
    const pl = await Promise.all([T, ...S].map(p => p.evaluate(look))); if (E.OUT) { await T.screenshot({ path: L.out('cl-' + g + game + '-t.png') }); await S[3].screenshot({ path: L.out('cl-' + g + game + '-s3.png') }); await S[1].screenshot({ path: L.out('cl-' + g + game + '-s1.png') }); }
    const board = !/^(quiz|order|whack|blast|match|cards|find)$/.test(game), want = board ? 'gm.gm-' + game : '', nm = (a, i) => (i ? '學生' + (i - 1) : '老師') + a;
    lob.forEach((v, i) => { const s = v.gm.split('.').sort().join('.'); if (s !== want) bad.push(games[g] + ' ' + nm('等候室', i) + '的樣子是「' + v.gm + '」'); });
    pl.forEach((v, i) => { const s = v.gm.split('.').sort().join('.'); if (s !== want) bad.push(games[g] + ' ' + nm('遊戲中', i) + '的樣子是「' + v.gm + '」'); if (v.stu > 1 || v.host > 1 || v.fx > 1) bad.push(games[g] + ' ' + nm('', i) + '疊了兩層 ' + JSON.stringify(v)); if (v.ox > 0) bad.push(games[g] + ' ' + nm('', i) + '橫捲 ' + v.ox); if (i && board && !/avalon|joker/.test(game) && v.seat == null) bad.push(games[g] + ' ' + nm('', i) + '沒有位子：' + v.txt); });
    await T.click('#lv-end'); await L.sleep(150); await T.evaluate(() => { const d = document.querySelector('dialog[open]'); if (d) [...d.querySelectorAll('button')].filter(x => /primary/.test(x.className))[0].click(); }); await T.waitForSelector('#lv-again', { timeout: 9000 }); await L.sleep(700);
    const en = await Promise.all([T, ...S].map(p => p.evaluate(look))); en.forEach((v, i) => { if (v.stu || v.dlg) bad.push(games[g] + ' ' + nm('', i) + '結束後還留著牌桌 ' + JSON.stringify(v)); }); if (E.OUT) { await S[3].screenshot({ path: L.out('cl-' + g + game + '-e3.png') }); }
    console.log(games[g], ((Date.now() - t0) / 1000 | 0) + '秒', '位子', pl.slice(1).map(v => v.seat).join(' '), '手牌', pl.slice(1).map(v => v.hand).join(' '));
  }
  const w1 = await Promise.all([T, ...S].map(p => p.evaluate(() => [__wl.ask, __wl.on]))); await S[0].evaluate(() => { __wl.last.release(); }); const off = await S[0].evaluate(() => __wl.on); await S[0].mouse.click(5, 5); await L.sleep(100); const back = await S[0].evaluate(() => __wl.on);
  await T.click('#lv-close'); await L.sleep(150); await T.evaluate(() => { const d = document.querySelector('dialog[open]'); if (d) [...d.querySelectorAll('button')].filter(x => /primary/.test(x.className))[0].click(); }); await L.sleep(900); const w2 = await Promise.all([T, ...S].map(p => p.evaluate(() => __wl.on)));
  console.log('不鎖屏：玩的時候', JSON.stringify(w1), '鎖過再點一下', off + '→' + back, '關房間以後', JSON.stringify(w2), '學生看到：' + (await S[0].evaluate(look)).txt);
  console.log('錯誤', JSON.stringify([...new Set([T, ...S].flatMap((p, i) => p.__errs.map(e => i + ':' + e.slice(0, 160))))].slice(0, 6)), '越權', JSON.stringify([...new Set(D.bad)].slice(0, 3)), '\n問題', bad.length ? '\n  ' + bad.slice(0, 14).join('\n  ') : '沒有'); await b.close();
})().catch(e => { console.log('壞', e.message.slice(0, 400)); process.exit(1); });
