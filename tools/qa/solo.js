// 一個人從頭玩到結束（自動亂玩＋時間加速），看有沒有錯誤、卡住、畫面超出去。
// WARP=12 SEC=45 W=390 H=740 ENG=cr SHOT=1（每個階段拍一張）AT=5（玩到第 5 秒拍一張）node solo.js 遊戲[:設定=值,…] 遊戲…
const L = require('./lib.js'), E = L.E;
(async () => {
  const b = await L.launch();
  await Promise.all(process.argv.slice(2).map(async a => {
    const { game, set } = L.parse(a); let pg;
    try {
      pg = await L.solo(b, game, { set, w: +(E.W || 390), h: +(E.H || 740), warp: +(E.WARP || 12), touch: !!E.TOUCH, dpr: +(E.DPR || 1) });
      const t0 = Date.now(), seen = {}; let n = 0, end = 0, last = Date.now(), k = '', over = 0, stuck = 0, why = ''; const odd = new Set();
      while (Date.now() - t0 < +(E.SEC || 45) * 1000) {
        const r = await pg.evaluate(L.auto).catch(e => 'ERR ' + e.message.slice(0, 90)); if (r === 'tap' || r === 'hint') n++; if (/^ERR/.test(r)) pg.__errs.push(r);
        const s = await pg.evaluate(() => { const x = window.__x; return { k: x && x.t ? x.t.k : '', ph: x && x.t ? x.t.ph : '', ox: document.documentElement.scrollWidth - innerWidth }; }).catch(() => ({}));
        if (s.k !== k) { k = s.k; last = Date.now(); } else if (Date.now() - last > 9000) { stuck++; last = Date.now(); }
        (await pg.evaluate(L.words, false).catch(() => [])).forEach(v => odd.add(v));
        if (s.ox > 1) { over = Math.max(over, s.ox); if (!why) why = await pg.evaluate(() => [...document.body.querySelectorAll('*')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > innerWidth + 1; }).slice(0, 4).map(e => e.tagName + '.' + String(e.className.baseVal ?? e.className).slice(0, 40) + '@' + Math.round(e.getBoundingClientRect().right)).join(' ')).catch(() => ''); }
        if (E.SHOT && s.ph && !seen[s.ph]) { seen[s.ph] = 1; await pg.screenshot({ path: L.out('so-' + game + '-' + s.ph + '.png') }); }
        if (E.AT && !seen.at && Date.now() - t0 > E.AT * 1000) { seen.at = 1; await pg.screenshot({ path: L.out('so-' + a.replace(/[:=,]/g, '_') + '-at' + (E.W || 390) + '.png') }); }
        if (r === 'end') { end = 1; break; }
        await L.sleep(+(E.GAP || 45));
      }
      await L.sleep(350); await pg.screenshot({ path: L.out('so-' + game + '-end.png'), fullPage: !!E.FULL });
      const tx = await pg.evaluate(() => (document.querySelector('.tg-res') || { innerText: '' }).innerText.replace(/\s+/g, ' ').slice(0, 70));
      console.log((end ? '玩完 ' : '沒玩完 ') + a, ((Date.now() - t0) / 1000 | 0) + '秒', n + '步', '卡住' + stuck, '橫捲' + over + (why ? '（' + why + '）' : ''), '錯誤 ' + JSON.stringify([...new Set(pg.__errs)].slice(0, 3)), odd.size ? '怪字 ' + JSON.stringify([...odd].slice(0, 6)) : '', tx);
    } catch (e) { console.log('壞 ' + a, String(e.message).slice(0, 200), JSON.stringify((pg && pg.__errs || []).slice(0, 2))); }
  }));
  await b.close();
})();
