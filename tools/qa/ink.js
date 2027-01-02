// 量真正的筆畫（不是文字框）有沒有被切掉：上、下、左、右四邊。自動玩的時候每隔一下量一次。
// W=390 H=664 SEC=14 OUT=資料夾 node ink.js love roach:ver=vocab,phon=both ｜ HOST=1 看老師的投影畫面（3 個學生一起玩）
const L = require('./lib.js'), E = L.E, W = +(E.W || 390), H = +(E.H || 664), SEC = +(E.SEC || 14), MIN = +(E.MIN || .9);
const look = MIN => {
  const c = window.__ctx || (window.__ctx = document.createElement('canvas').getContext('2d')), out = [], w = document.createTreeWalker(document.querySelector('#app') || document.body, NodeFilter.SHOW_TEXT);
  const root = document.querySelector('.tg-host,.tg-c,.tut') || document.body;
  while (w.nextNode()) {
    const n = w.currentNode, t = n.nodeValue.replace(/[\u2060\s]+/g, ' ').trim(), p = n.parentElement; if (!t || !p || !root.contains(p) || p.closest('[hidden]')) continue;
    const s = getComputedStyle(p); if (s.visibility === 'hidden' || +s.opacity === 0 || s.writingMode.startsWith('vertical')) continue;
    const g = document.createRange(); g.selectNodeContents(n); const rs = [...g.getClientRects()].filter(r => r.width > 1 && r.height > 1); if (!rs.length) continue;
    const fs = parseFloat(s.fontSize); c.font = s.fontWeight + ' ' + fs + 'px ' + s.fontFamily; const m = c.measureText(rs.length === 1 ? t : '國ㄅgÁ'); if (!m.fontBoundingBoxAscent) continue;
    let clips = [], e = p, hide = 0; while (e && e !== document.documentElement) { const q = getComputedStyle(e); if (+q.opacity < .5 || q.display === 'none') hide = 1; if (/hidden|clip/.test(q.overflowX + q.overflowY)) clips.push(e.getBoundingClientRect()); if (q.position === 'fixed') break; e = e.parentElement; } if (hide) continue;
    if (p.closest('.gm-fx,.gm-ban,.mg-toast,dialog')) continue;
    for (const r of rs) {
      const k = r.height / (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent), base = r.top + m.fontBoundingBoxAscent * k, top = base - m.actualBoundingBoxAscent * k, bot = base + m.actualBoundingBoxDescent * k; let d = {};
      for (const q of clips) { if (q.width < 2 || q.height < 2) continue; if (r.right < q.left || r.left > q.right || bot < q.top || top > q.bottom) { d = null; break; } const a = { 上: q.top - top, 下: bot - q.bottom, 左: q.left - r.left, 右: r.right - q.right }; for (const x in a) if (a[x] > (x === '左' || x === '右' ? 2.5 : MIN)) d[x] = Math.max(d[x] || 0, a[x]); }
      if (d && Object.keys(d).length) out.push(t.slice(0, 22) + '｜' + (p.className ? p.tagName.toLowerCase() + '.' + String(p.className).split(' ')[0] : (p.parentElement.className || '').split(' ')[0] + '>' + p.tagName.toLowerCase()) + '｜' + Object.keys(d).join('') + '｜' + Math.max(...Object.values(d)).toFixed(1));
    }
  }
  return out;
};
(async () => {
  const b = await L.launch();
  for (const a of process.argv.slice(2)) {
    const { game, set } = L.parse(a), F = new Map(); let pg, S = [], n = 0;
    try {
      if (E.HOST) {
        const D = L.newDb(); pg = await L.page(b, 'teacher', D, { w: W, h: H, warp: 4 }); await L.setup(pg, game, set); await pg.click('#go-live'); await pg.waitForSelector('.lv-code .code'); const code = (await pg.textContent('.lv-code .code')).trim();
        await Promise.all([0, 1, 2].map(async i => { const p = await L.page(b, 'u' + i, D, { w: 390, h: 664, warp: 4 }); S[i] = p; await p.goto('https://mm.test/games/index.html?code=' + code + '&name=' + encodeURIComponent(L.NAMES[i])); await p.click('#go', { timeout: 15000 }); })); await L.sleep(400); await pg.click('#lv-start');
      } else { pg = await L.solo(b, game, { set, w: W, h: H, warp: 3, touch: W < 1000 }); S = [pg]; }
      const t0 = Date.now(); while (Date.now() - t0 < SEC * 1000) { await Promise.all(S.map(p => p.evaluate(L.auto).catch(() => ''))); for (const v of await pg.evaluate(look, MIN).catch(e => ['壞 ' + e.message.slice(0, 120)])) { const k = v.replace(/｜[\d.]+$/, ''), q = +(v.match(/[\d.]+$/) || [0])[0]; F.set(k, [Math.max((F.get(k) || [0])[0], q), ((F.get(k) || [0, 0])[1]) + 1]); if (!n && E.OUT && F.size) { n = 1; await pg.screenshot({ path: L.out('ink-' + game + '.png') }); } } await L.sleep(150); }
      const r = [...F].filter(([, v]) => v[1] > 1).sort((a, b) => b[1][0] - a[1][0]); console.log(a + (E.HOST ? '（老師）' : '') + '：' + (r.length ? r.length + ' 個' : '沒問題') + (pg.__errs.length ? ' 錯誤 ' + pg.__errs[0].slice(0, 160) : '')); r.slice(0, +(E.MAX || 12)).forEach(([k, v]) => console.log('  ' + k + ' ' + v[0] + 'px｜' + v[1] + ' 次'));
    } catch (e) { console.log('壞 ' + a, e.message.slice(0, 200)); }
    await Promise.all([...new Set([pg, ...S])].filter(Boolean).map(p => p.close()));
  }
  await b.close();
})();
