// 教室裡的意外：三個學生一起玩，中途一個斷網再連上、一個關掉網頁再進來、老師重新整理。看遊戲會不會停住、回來能不能接著玩。
// OUT=資料夾 node away.js love mine:map=std …
const L = require('./lib.js'), E = L.E, WP = +(E.WARP || 5);
const init = (T, game) => T.evaluate(({ game, W }) => window.dispatchEvent(new MessageEvent('message', { source: window, data: { mmGame: 'init', ctx: { t: 'T', game, lessons: [{ key: '1', title: '第一課', short: '1', words: W }], sel: ['1'], selExplicit: true } } })), { game, W: L.WORDS });
(async () => {
  const b = await L.launch();
  for (const a of process.argv.slice(2)) {
    const { game, set } = L.parse(a), D = L.newDb(), T = await L.page(b, 'teacher', D, { w: 1366, h: 650, warp: WP }), S = [], tag = a.replace(/[:=,]/g, '_'), note = [];
    try {
      await L.setup(T, game, set); await T.click('#go-live'); await T.waitForSelector('.lv-code .code'); const code = (await T.textContent('.lv-code .code')).trim(), url = i => 'https://mm.test/games/index.html?code=' + code + '&name=' + encodeURIComponent(L.NAMES[i]);
      await Promise.all([0, 1, 2].map(async i => { const p = await L.page(b, 'u' + i, D, { w: 390, h: 664, warp: WP, touch: true }); S[i] = p; await p.goto(url(i)); await p.click('#go', { timeout: 15000 }); })); await L.sleep(400); await T.click('#lv-start');
      const cnt = [0, 0, 0], st = async () => { const t = await T.evaluate(() => { const r = document.querySelector('.tg-host'); return r ? r.textContent.length : 0; }).catch(() => 0); return t; };
      const keys = () => Object.entries(D.get('liveGames/' + code + '/tg/t') || {}).map(([k, v]) => { const o = JSON.parse(v); return k + o.k + (o.res ? '(完)' : ''); }).join('+');
      const play = async (sec, who) => { cnt.fill(0); const t0 = Date.now(), k0 = keys(); while (Date.now() - t0 < sec * 1000) { const r = await Promise.all(S.map((p, i) => who.includes(i) ? p.evaluate(L.auto).catch(() => '') : '')); r.forEach((x, i) => { if (x === 'tap') cnt[i]++; }); await L.sleep(90); } return (keys() !== k0 || /完/.test(k0) ? '有前進' : '停住了！' + k0) + ' 各按 ' + cnt.join('/'); };
      note.push('開始 ' + await play(5, [0, 1, 2]));
      await D.drop(S[1]); const r1 = await play(8, [0, 1, 2]); note.push('1 號斷網 ' + r1); await S[1].screenshot({ path: L.out('aw-' + tag + '-off.png') });
      await D.back(S[1]); await L.sleep(500); const r2 = await play(7, [0, 1, 2]); note.push('1 號連回來 ' + r2); await S[1].screenshot({ path: L.out('aw-' + tag + '-back.png') });
      await S[2].goto('about:blank'); const r3 = await play(5, [0, 1]); note.push('2 號關掉網頁 ' + r3); await S[2].goto(url(2)); await L.sleep(300); const go = await S[2].$('#go'); if (go && await go.isVisible()) await go.click(); await L.sleep(400); note.push('2 號再進來 ' + await play(6, [0, 1, 2])); await S[2].screenshot({ path: L.out('aw-' + tag + '-re.png') });
      await T.reload(); await L.sleep(300); await init(T, game); await T.waitForSelector('[data-resume]', { timeout: 8000 }); await T.click('[data-resume]'); await L.sleep(500); note.push('老師重新整理 ' + await play(6, [0, 1, 2])); await T.screenshot({ path: L.out('aw-' + tag + '-host.png') });
      const g = JSON.parse(Object.values(D.get('liveGames/' + code + '/tg/t') || { a: '{}' })[0]), same = await Promise.all(S.map(p => p.evaluate(() => window.__x && __x.t ? __x.t.k : '?').catch(() => '?'))); note.push('最後大家都在同一步：' + (same.every(k => k === g.k) ? '對' : '不對 ' + g.k + ' / ' + same.join(' ')));
    } catch (e) { note.push('壞 ' + e.message.slice(0, 200)); }
    const er = [['老師', T]].concat(S.map((p, i) => ['學生' + i, p])).flatMap(([k, p]) => [...new Set(p.__errs)].map(e => k + ': ' + e.slice(0, 200))).filter(e => !/ERR_INTERNET|net::/.test(e));
    console.log(a + '\n  ' + note.join('\n  ') + '\n  越權 ' + JSON.stringify([...new Set(D.bad)].slice(0, 3)) + ' 錯誤 ' + JSON.stringify([...new Set(er)].slice(0, 4))); await Promise.all([T, ...S].map(p => p.close()));
  }
  await b.close();
})();
