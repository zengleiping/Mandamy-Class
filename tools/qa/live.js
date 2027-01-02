// 全班一起玩：一台老師＋幾台學生（都是假的），自動亂玩到結束。看有沒有錯誤、越權寫入、老師畫面要不要捲。
// N=4 BOTS=0 W=1366 H=650 SW=390 SH=740 WARP=8 SEC=45 TAG=cc SHOT=3 node live.js 遊戲[:設定=值,…]
// RELOAD=秒 老師中途重新整理；LONG=1 用很長的名字；SIZES=1920x950,390x664 結束前換老師的螢幕大小各拍一張
const L = require('./lib.js'), E = L.E, { game, set } = L.parse(process.argv[2]);
const N = +(E.N || 4), WP = +(E.WARP || 8), tag = E.TAG || game, W = +(E.W || 1366), H = +(E.H || 650);
const any = () => {   // 阿瓦隆、小丑牌：沒有共用的牌桌，隨便按看得到的按鈕
  const vis = e => { const r = e.getBoundingClientRect(); return r.width > 6 && r.height > 6 && getComputedStyle(e).visibility !== 'hidden'; };
  const d = document.querySelector('dialog[open]'), q = [...(d || document.querySelector('#app')).querySelectorAll('button:not([disabled]),.jk-c,[data-jc],[data-u]')].filter(e => vis(e) && !/離開|Quit|規則|Rules|教學|換名字/.test(e.textContent)); if (!q.length) return '';
  const pr = q.filter(e => /primary/.test(e.className)), t = pr.length && Math.random() < .5 ? pr[0] : q[q.length * Math.random() | 0]; t.click(); return 'tap';
};
(async () => {
  const b = await L.launch(), D = L.newDb(), T = await L.page(b, 'teacher', D, { w: W, h: H, warp: WP, touch: W < 1100 });
  await L.setup(T, game, set); await T.click('#go-live'); await T.waitForSelector('.lv-code .code', { timeout: 15000 }); const code = (await T.textContent('.lv-code .code')).trim();
  const S = [], names = E.LONG ? L.LONG : L.NAMES;
  await Promise.all([...Array(N)].map(async (_, i) => { const p = await L.page(b, 'u' + i, D, { w: +(E.SW || 390), h: +(E.SH || 740), warp: WP, touch: !!E.TOUCH }); S[i] = p; await L.sleep(i * 60); await p.goto('https://mm.test/games/index.html?code=' + code + '&name=' + encodeURIComponent(names[i % names.length])); await p.click('#go', { timeout: 15000 }); }));
  for (let i = 0; i < +(E.BOTS || 0); i++) D.put('liveGames/' + code + '/players/f' + i, { name: names[(N + i) % names.length], at: Date.now(), base: 0 }, 'teacher');   // 有進房間但都不動的學生
  await L.sleep(500); await T.screenshot({ path: L.out('lv-' + tag + '-lobby.png') }); await S[0].screenshot({ path: L.out('lv-' + tag + '-slobby.png') });
  await T.click('#lv-start'); const t0 = Date.now(); let n = 0, over = 0, sh = 0, re = E.RELOAD ? t0 + E.RELOAD * 1000 : 0, end = 0, sover = 0, swept = 0; const siz = [], odd = new Set();
  while (Date.now() - t0 < +(E.SEC || 45) * 1000) {
    const r = await Promise.all(S.map(p => p.evaluate(/avalon|joker|quiz|blast|whack|match|order|cards|find/.test(game) ? any : L.auto).catch(() => ''))); n += r.filter(x => x === 'tap' || x === 'hint').length;
    const m = await T.evaluate(() => { const D = document.documentElement, b = document.querySelector('.tg-host,.av-host,.jk-mg'); return { y: b ? Math.round(b.getBoundingClientRect().bottom + scrollY - innerHeight) : 0, x: D.scrollWidth - innerWidth, e: document.querySelectorAll('.tg-host .av-tb').length && document.querySelectorAll('.tg-host .av-tb').length === document.querySelectorAll('.tg-host .tg-res').length, f: !!document.querySelector('[data-av=fin]') }; }).catch(() => ({}));
    (await T.evaluate(L.words, true).catch(() => [])).forEach(v => odd.add(v)); (await S[n % N].evaluate(L.words, false).catch(() => [])).forEach(v => odd.add('學生 ' + v));
    if (m.y > over && !m.e) over = m.y; const sx = await S[0].evaluate(() => document.documentElement.scrollWidth - innerWidth).catch(() => 0); sover = Math.max(sover, sx);
    const el = (Date.now() - t0) / 1000; if (sh < +(E.SHOT || 3) && el > 3 + sh * 7) { sh++; await T.screenshot({ path: L.out('lv-' + tag + '-t' + sh + '.png') }); await S[sh % N].screenshot({ path: L.out('lv-' + tag + '-s' + sh + '.png') }); }
    if (re && Date.now() > re) { re = 0; await T.reload(); await L.sleep(300); await T.evaluate(({ game, W }) => window.dispatchEvent(new MessageEvent('message', { source: window, data: { mmGame: 'init', ctx: { t: 'T', game, lessons: [{ key: '1', title: '第一課', short: '1', words: W }], sel: ['1'], selExplicit: true } } })), { game, W: L.WORDS }); await T.waitForSelector('[data-resume]', { timeout: 8000 }); await T.click('[data-resume]'); console.log('老師重新整理後接著玩'); }
    if (E.SIZES && !swept && el > +(E.AT || 6)) {   // 玩到一半，把老師的螢幕換成各種大小
      swept = 1; for (const z of E.SIZES.split(',')) { const [w, h] = z.split('x').map(Number); await T.setViewportSize({ width: w, height: h }); await L.sleep(650); await T.screenshot({ path: L.out('lv-' + tag + '-' + z + '.png') }); const q = await T.evaluate(() => { const b = document.querySelector('.tg-host,.av-host,.jk-mg'), w = document.querySelector('.mg-wrap'); return [Math.round(b.getBoundingClientRect().bottom + scrollY - innerHeight), document.documentElement.scrollWidth - innerWidth, w.style.zoom || '-']; }).catch(() => ['?']); siz.push(z + ':' + q.join('/')); }
      await T.setViewportSize({ width: W, height: H }); await L.sleep(300);
    }
    if (m.e || m.f || (r.length && r.every(x => x === 'end'))) { end = 1; break; }
    await L.sleep(+(E.GAP || 60));
  }
  await L.sleep(500); await T.screenshot({ path: L.out('lv-' + tag + '-end.png') }); await S[0].screenshot({ path: L.out('lv-' + tag + '-send.png') });
  const btn = await T.$('#lv-end'); if (btn && await btn.isVisible()) { await btn.click(); await L.sleep(300); await T.evaluate(() => { const d = document.querySelector('dialog[open]'); if (d) { const q = [...d.querySelectorAll('button')].filter(x => /primary/.test(x.className))[0]; if (q) q.click(); } }); await L.sleep(1200); await T.screenshot({ path: L.out('lv-' + tag + '-rank.png') }); await S[0].screenshot({ path: L.out('lv-' + tag + '-srank.png') }); }
  const er = [['老師', T]].concat(S.map((p, i) => ['學生' + i, p])).flatMap(([k, p]) => [...new Set(p.__errs)].map(e => k + ': ' + e.slice(0, 220)));
  console.log((end ? '玩完 ' : '時間到 ') + process.argv[2], N + '人', ((Date.now() - t0) / 1000 | 0) + '秒', n + '步', '老師畫面多出 ' + over + 'px', '學生橫捲 ' + sover, '越權 ' + JSON.stringify([...new Set(D.bad)].slice(0, 3)), '錯誤 ' + JSON.stringify([...new Set(er)].slice(0, 4)), '流量 ' + Math.round(D.bytes / 1024) + 'KB', odd.size ? '\n   怪字 ' + JSON.stringify([...odd].slice(0, 8)) : '', siz.length ? '\n   各種大小（多出/橫捲/縮放） ' + siz.join('  ') : '');
  await b.close();
})().catch(e => { console.log('壞 ' + process.argv[2], String(e.message).slice(0, 300)); process.exit(1); });
