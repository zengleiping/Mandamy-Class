// 教學一步一步點到完：看要點的地方有沒有在畫面裡、有沒有被蓋住、會不會卡住，並拍下每一步
// 用法：OUT=資料夾 W=375 H=553 node tut.js love mine:map=big …
const L = require('./lib.js'), W = +(process.env.W || 375), H = +(process.env.H || 553);
(async () => { const b = await L.launch(); let bad = 0;
  for (const a of process.argv.slice(2)) { const { game, set } = L.parse(a), nm = a.replace(/[:=,]/g, '_'), pg = await L.page(b, 'me', L.newDb(), { w: W, h: H, warp: 3, touch: true }), out = [];
    await L.setup(pg, game, set); await pg.click('#go-solo'); await pg.waitForSelector('[data-tt]', { timeout: 8000 }).catch(() => {}); await pg.evaluate(() => { const q = document.querySelector('[data-tt]'); if (q) q.click(); });
    await pg.waitForSelector('.tut', { timeout: 8000 }); let last = -1, n = 0, tries = 0;
    for (let g = 0; g < 260; g++) { await L.sleep(170);
      const s = await pg.evaluate(() => { const d = document.querySelector('.tut'); if (!d) return null; const nx = d.querySelector('[data-x=next]'), vis = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }, se = d.querySelector('.tut-s').getBoundingClientRect(), hi = [...d.querySelectorAll('.tut-hi')].filter(vis), r0 = [];
        const pts = hi.map(e => { const r = e.getBoundingClientRect(), x = (Math.max(r.left, 0) + Math.min(r.right, innerWidth)) / 2, y = (Math.max(r.top, se.top) + Math.min(r.bottom, innerHeight)) / 2, t = document.elementFromPoint(x, y); return { x, y, ok: !!t && (e.contains(t) || t.contains(e)), inn: r.bottom > se.top + 6 && r.top < innerHeight - 6 && r.right > 6 && r.left < innerWidth - 6, cut: Math.round(Math.max(0, r.bottom - innerHeight, r.right - innerWidth, -r.left)), c: e.className.toString().slice(0, 40) }; });
        const cu = [...d.querySelectorAll('.tut-b p, .tut-b b, .tut-b button')].filter(e => vis(e) && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline').map(e => e.textContent.slice(0, 20));
        return { k: d.querySelector('.tut-n span').textContent, next: nx.style.display !== 'none', go: d.querySelector('.go').textContent, pts, cu, b: Math.round(d.querySelector('.tut-b').getBoundingClientRect().height), sc: d.querySelector('.tut-s').scrollHeight - d.querySelector('.tut-s').clientHeight, x: document.documentElement.scrollWidth - innerWidth }; });
      if (!s) { out.push('看完'); break; }
      if (s.k !== last) { last = s.k; tries = 0; n++; await L.sleep(450); await pg.screenshot({ path: L.out('tu-' + nm + '-' + W + '-' + n + '.png') }); const t = s.pts.filter(p => !p.inn); if (t.length && t.length === s.pts.length) { out.push(s.k + ' 要點的地方不在畫面裡 ' + t[0].c); bad++; } if (s.pts.length && !s.pts.some(p => p.ok)) { out.push(s.k + ' 被蓋住 ' + s.pts[0].c); bad++; } if (s.cu.length) out.push(s.k + ' 字被切 ' + s.cu.join('|')); if (s.x > 0) out.push(s.k + ' 可橫捲 ' + s.x); if (s.b > H * .45) out.push(s.k + ' 說明占 ' + s.b + 'px'); continue; }
      if (s.next) { await pg.evaluate(() => document.querySelector('.tut [data-x=next]').click()); continue; }
      if (s.pts.length && !s.pts.some(p => p.ok && p.inn)) { const w = s.k + ' ' + s.go + ' 看不到要點的地方 ' + s.pts[0].c; if (!out.includes(w)) { out.push(w); bad++; await pg.screenshot({ path: L.out('tu-' + nm + '-' + W + '-bad' + bad + '.png') }); } }
      tries++; if (tries > 26) { out.push(s.k + ' 卡住 ' + s.go); bad++; break; }
      const p = s.pts.filter(q => q.inn && q.ok), q = p.length ? p[(tries - 1) % p.length] : s.pts[0]; if (q) await pg.touchscreen.tap(q.x, q.y).catch(() => {}); }
    console.log(a, W + 'x' + H, n + ' 步', out.join('；'), '錯誤', JSON.stringify(pg.__errs.slice(0, 3))); await pg.close(); }
  await b.close(); process.exit(bad ? 1 : 0); })();
