// 桌遊測試工具共用的部分：開瀏覽器、假的資料庫、時間加速、自動亂玩。
// 全部在自己的電腦裡跑，網址是假的（mm.test），不會連到正式的資料庫，也不會碰到學生資料。
const fs = require('fs'), path = require('path'), zlib = require('zlib'), R = path.resolve(process.env.REPO || path.join(__dirname, '..', '..'));
const PW = require('playwright'), E = process.env;
const MT = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.json': 'application/json', '.mp3': 'audio/mpeg' };
const WORDS = [['咖啡', 'kāfēi', 'coffee', '☕'], ['漢堡', 'hànbǎo', 'hamburger', '🍔'], ['圖書館', 'túshūguǎn', 'library', '📚'], ['便利商店', 'biànlì shāngdiàn', 'convenience store', '🏪'], ['雨傘', 'yǔsǎn', 'umbrella', '☂️'], ['覺得', 'juéde', 'to think; to feel', ''], ['認識', 'rènshi', 'to know (a person)', ''], ['生日', 'shēngrì', 'birthday', '🎂'], ['便宜', 'piányí', 'cheap, inexpensive', ''], ['腳踏車', 'jiǎotàchē', 'bicycle', '🚲'], ['游泳', 'yóuyǒng', 'to swim', '🏊'], ['醫院', 'yīyuàn', 'hospital', '🏥'], ['電影', 'diànyǐng', 'movie', '🎬'], ['高興', 'gāoxìng', 'happy', '😊']].map(([w, p, t, e]) => ({ w, p, tr: { en: t }, e }));
const NAMES = ['小明', '安娜', '大衛', '美玲', '阿德', 'Somchai', 'Maria', '健太', 'Nguyen', 'Kevin', '怡君', 'Budi', 'Linh', 'Hana', 'Joshua', 'Siti', 'Anna', '小龍', 'Juan', 'Pim'];
const LONG = ['Nguyen Thi Thanh Huong', 'Somchai Prasertkul', '歐陽陳美玲', 'Maria Fernanda Santos', 'Alexander Johnson', 'ปรียานุช สุขใจ', 'Trần Văn Nam', 'さくらももこ', 'Kevin', '王大明', 'Siti Nurhaliza', 'Joshua Lee'];
const sleep = ms => new Promise(r => setTimeout(r, ms));

// 哪一種瀏覽器：cr＝Chrome 核心；wk26＝Safari 核心（執行檔路徑放在環境變數 WK26）
async function launch(eng) {
  eng = eng || E.ENG || 'cr';
  if (eng === 'cr') return PW.chromium.launch({ args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
  const p = E[eng.toUpperCase()]; if (!p) throw Error('沒有設定 ' + eng.toUpperCase() + '（瀏覽器執行檔的路徑）');
  return PW.webkit.launch({ executablePath: p });
}

// 假的 Firebase：資料放在這個程式的記憶體，誰寫了不該寫的地方會記下來
function newDb() {
  const D = { root: {}, subs: [], bad: [], bytes: 0 };
  D.get = p => p.split('/').filter(Boolean).reduce((o, k) => o == null ? null : o[k], D.root) ?? null;
  // JIT=毫秒：網路忽快忽慢，每一筆慢一點才到。同一個地方的照順序，不同地方的會一先一後
  const J = +(E.JIT || 0), fire = (l, j) => { const go = () => (l.fr || l.pg).evaluate(([i, j]) => window.__fire && window.__fire(i, j), [l.i, j]).catch(() => {}); if (!J) return go(); l.q = (l.q || Promise.resolve()).then(() => sleep(Math.random() * J)).then(go); };
  const clean = v => { if (v === undefined) throw Error('undefined in write'); if (v === null || typeof v !== 'object') return v; if (Array.isArray(v)) { v = v.map(clean); return v.length ? v : null; } const o = {}; for (const k in v) { if (/[.#$\/\[\]]/.test(k)) throw Error('bad key ' + k); const c = clean(v[k]); if (c !== null) o[k] = c; } return Object.keys(o).length ? o : null; };
  D.put = (p, v, who) => {
    const ks = p.split('/').filter(Boolean);
    if (who !== 'teacher' && !(ks[0] === 'liveGames' && (ks[2] === 'players' || ks[2] === 'scores') && ks[3] === who)) D.bad.push(who + ' 寫了 ' + p);
    v = clean(v); let o = D.root; ks.slice(0, -1).forEach(k => o = o[k] = (o[k] && typeof o[k] === 'object') ? o[k] : {}); if (v === null) delete o[ks.at(-1)]; else o[ks.at(-1)] = v;
    for (const l of D.subs) if ((l.p + '/').startsWith(p + '/') || (p + '/').startsWith(l.p + '/')) { const j = JSON.stringify(D.get(l.p)); if (j !== l.last) { l.last = j; if (l.pg.__off) { l.late = 1; continue; } D.bytes += j.length; fire(l, j); } }
  };
  // 斷網：drop 之後收不到也送不出去；back 之後送出積著的、收到最新的
  D.drop = pg => { pg.__off = true; return pg.context().setOffline(true); };
  D.back = async pg => { await pg.context().setOffline(false); pg.__off = false; (pg.__hold || []).splice(0).forEach(f => f()); for (const l of D.subs) if (l.pg === pg && l.late) { l.late = 0; fire(l, l.last); } };
  D.call = pg => async (src, op, p, v) => {
    if (pg.__off && op !== 'off') await new Promise(r => (pg.__hold = pg.__hold || []).push(r));
    const who = pg.__uid; if (J && op !== 'off') await (pg.__ch = (pg.__ch || Promise.resolve()).then(() => sleep(Math.random() * J)));   // 同一台送出去的照順序到
    if (op === 'get') return JSON.stringify(D.get(p));
    if (op === 'set') return D.put(p, JSON.parse(v), who);
    if (op === 'update') { v = JSON.parse(v); for (const k in v) D.put(p + '/' + k, v[k], who); return; }
    if (op === 'od') { const k = src.frame; (k.__od = k.__od || {})[p] = JSON.parse(v); if (!k.__odw) { k.__odw = 1; const go = () => { const o = k.__od; k.__od = {}; for (const q in o) if (o[q] !== undefined && o[q] !== null) D.put(q, o[q], who); }; pg.on('framedetached', f => { if (f === k) go(); }); pg.on('framenavigated', f => { if (f === k && k.__od && Object.keys(k.__od).length) go(); }); pg.on('close', go); } return; }
    if (op === 'on') { const j = JSON.stringify(p === '.info/serverTimeOffset' ? 0 : p === '.info/connected' ? true : D.get(p)); D.subs.push({ p, i: v, pg, fr: src.frame, last: j }); return j; }
    if (op === 'off') { const i = D.subs.findIndex(l => l.pg === pg && l.fr === src.frame && l.i === p); if (i >= 0) D.subs.splice(i, 1); }
  };
  return D;
}
const stub = uid => `(function(){var cbs={},n=0;window.__fire=function(i,j){var v=JSON.parse(j);cbs[i]&&cbs[i](s(v))};function s(v){return{exists:function(){return v!=null},val:function(){return v==null?null:JSON.parse(JSON.stringify(v))}}}
window.db={};window.auth={currentUser:{uid:'${uid}'}};window.ref=function(d,p){return{p:p}};window.get=function(r){return __db('get',r.p).then(function(j){return s(JSON.parse(j))})};var W=function(k){return function(r,v){return __db(k,r.p,JSON.stringify(v,function(a,b){if(b===undefined)throw Error('undef '+a);return b}))}};window.set=W('set');window.onDisconnect=function(r){return{set:function(v){return __db('od',r.p,JSON.stringify(v))},remove:function(){return __db('od',r.p,'null')},cancel:function(){return __db('od',r.p,'null')}}};window.update=W('update');window.onValue=function(r,cb){var i=++n;cbs[i]=cb;__db('on',r.p,i).then(function(j){cb(s(JSON.parse(j)))});return function(){delete cbs[i];__db('off',i)}};window.__firebaseReady=true;window.mmFBConnect=function(){return new Promise(function(){})}})();`;
// 時間加速：每一頁用同一個起點，大家的時間才會一樣
const warp = (k, t0) => `(function(K,T0){if(K<=1)return;var D=Date,dn=D.now.bind(D),pn=performance.now.bind(performance),p0=pn(),st=window.setTimeout,si=window.setInterval;function now(){return Math.round(T0+(dn()-T0)*K)}function N(a){return arguments.length?(arguments.length===1?new D(a):new (Function.prototype.bind.apply(D,[null].concat([].slice.call(arguments))))):new D(now())}N.prototype=D.prototype;N.now=now;N.parse=D.parse;N.UTC=D.UTC;window.Date=N;performance.now=function(){return p0+(pn()-p0)*K};window.setTimeout=function(f,ms){var a=[].slice.call(arguments,2);return st(function(){typeof f==='function'?f.apply(window,a):eval(f)},(ms||0)/K)};window.setInterval=function(f,ms){var a=[].slice.call(arguments,2);return si(function(){f.apply(window,a)},Math.max(8,(ms||0)/K))}})(${k},${t0});`;
const T0 = Date.now();

// 開一頁：o = { w, h, dpr, touch, warp, lang }
async function page(b, uid, D, o) {
  o = o || {}; const errs = [];
  const c = await b.newContext({ viewport: { width: o.w || 390, height: o.h || 740 }, deviceScaleFactor: o.dpr || 1, hasTouch: !!o.touch, isMobile: !!o.touch && (E.ENG || 'cr') === 'cr', reducedMotion: o.calm ? 'reduce' : 'no-preference', locale: o.locale || 'zh-TW' });
  const pg = await c.newPage(), net = { link: 0, seen: {}, log: [] }; pg.__uid = uid; pg.__errs = errs; pg.__net = net;
  pg.on('pageerror', e => errs.push(String(e.message) + ((e.stack || '').split('\n')[1] || '')));
  pg.on('console', m => { if (/error|warning/.test(m.type()) && /TypeError|ReferenceError|undefined|null/.test(m.text())) errs.push('[' + m.type() + '] ' + m.text().slice(0, 200)); });
  await pg.addInitScript(warp(o.warp || 1, T0));
  await pg.exposeBinding('__db', D.call(pg));
  await c.route('**/*', r => {
    const u = new URL(r.request().url()); if (u.host !== 'mm.test') return r.abort();
    if (u.pathname === '/parent.html') return r.fulfill({ contentType: 'text/html', body: '' });
    if (/fb-boot|vendor\/firebase/.test(u.pathname)) return r.fulfill({ contentType: 'text/javascript', body: /fb-boot/.test(u.pathname) ? stub(uid) : '' });
    const f = path.join(R, decodeURIComponent(u.pathname)); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
    let body = fs.readFileSync(f);
    if (/\/games\/table\.js$/.test(u.pathname)) body = String(body).replace('var x = { P: P, C: C,', 'var x = window.__x = { P: P, C: C,');   // 測試要看得到遊戲狀態
    const done = () => r.fulfill({ contentType: MT[path.extname(f)] || 'application/octet-stream', body }).catch(() => {});
    if (!o.kbps) return done();
    // 慢網路：o.kbps = 每秒幾 KB、o.rtt = 來回幾毫秒。同一個檔案第二次要就是瀏覽器存著的，馬上給
    if (net.seen[u.pathname]) return net.seen[u.pathname].then(done);
    const size = /\.(js|css|html|json|svg)$/.test(f) ? zlib.gzipSync(body).length : body.length, t = Math.max(Date.now() + (o.rtt || 100), net.link) + size / o.kbps / 1.024; net.link = t;
    net.log.push({ f: u.pathname.replace('/games/', ''), kb: Math.round(size / 1024), at: Date.now(), ok: t }); net.seen[u.pathname] = sleep(t - Date.now()); net.seen[u.pathname].then(done);
  });
  return pg;
}
// 老師：打開設定頁、選好設定（set：{ 'mine.map': 'std' }）
async function setup(pg, game, set, lessons) {
  await pg.goto('https://mm.test/games/index.html'); await sleep(250);
  await pg.evaluate(({ game, L }) => window.dispatchEvent(new MessageEvent('message', { source: window, data: { mmGame: 'init', ctx: { t: 'T', game, lessons: L, sel: ['1'], selExplicit: true } } })), { game, L: lessons || [{ key: '1', title: '第一課', short: '1', words: WORDS }] });
  await pg.waitForSelector('#go-live', { timeout: 15000 });
  for (const k in set || {}) { const ok = await pg.evaluate(([k, v]) => { const b = document.querySelector('[data-seg="' + k + '"] [data-v="' + v + '"]'); if (b) b.click(); return !!b; }, [k, String(set[k])]); if (!ok) throw Error('沒有設定 ' + k + '=' + set[k]); await sleep(40); }
}
// 一個人玩：直接進到牌桌（教學選「直接玩」）
async function solo(b, game, o) {
  o = o || {}; const pg = await page(b, 'me', newDb(), o); await setup(pg, game, o.set, o.lessons); await pg.click('#go-solo'); await pg.waitForFunction(() => window.__x || document.querySelector('dialog[open]'), { timeout: 8000 }).catch(() => {}); await sleep(120);
  await pg.evaluate(() => { const d = document.querySelector('dialog[open]'); if (d) { const q = [...d.querySelectorAll('button')].filter(x => x.offsetParent && !x.disabled), g = q.find(x => /直接|不用|跳過/.test(x.textContent)) || q[q.length - 1]; if (g) g.click(); } });
  return pg;
}
// 在頁面裡亂玩一步：輪到自己就先試著按主要按鈕，不然隨便點一個可以點的東西。回傳 end＝這一局結束了
const auto = () => {
  const vis = e => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); return r.width > 6 && r.height > 6 && c.visibility !== 'hidden' && c.pointerEvents !== 'none' && +c.opacity > .3; };
  const d = document.querySelector('dialog[open]'); if (d) { const q = [...d.querySelectorAll('button')].filter(b => vis(b) && !b.disabled); if (q.length) q[Math.random() < .7 ? q.length - 1 : 0].click(); return 'dlg'; }
  const x = window.__x; if (!x || !x.t) return ''; if (x.t.res) return 'end'; if (!x.my || !x.my()) return '';
  const el = document.querySelector('.tg-c'), q = [...el.querySelectorAll('button:not([disabled]),[data-c],[data-i],[data-k],[data-h],[data-t],[data-p],[data-s],[data-g],[data-x]')].filter(e => vis(e) && !/規則|Rules|教學|紀錄/.test(e.textContent.slice(0, 20)));
  const pr = q.filter(e => /primary/.test(e.className)), h = document.querySelector('[data-tg="hint"]');
  if (window.__h1 && Date.now() - window.__h1 < 9000 && pr.length && Math.random() < .8) { window.__h1 = 0; pr[0].click(); return 'tap'; }   // 剛剛按過「幫我想」：照它選的按確定
  if (h && h.offsetParent && Math.random() < .35) { h.click(); window.__h1 = Date.now(); return 'hint'; }
  const t = pr.length && Math.random() < .6 ? pr[pr.length * Math.random() | 0] : q[q.length * Math.random() | 0]; if (!t) return '';
  const r = t.getBoundingClientRect(), ev = (n, C) => t.dispatchEvent(new C(n, { bubbles: true, cancelable: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, pointerId: 1, pointerType: 'touch', button: 0 }));
  ev('pointerdown', PointerEvent); ev('mousedown', MouseEvent); ev('pointerup', PointerEvent); ev('mouseup', MouseEvent); t.click(); return 'tap';
};
// 畫面上的怪字：undefined、NaN、沒有填到的空白引號；老師的畫面不應該有「你」（老師不是玩家）
const words = host => {
  const o = [], w = document.createTreeWalker(document.querySelector('#app') || document.body, 4); let t;
  while ((t = w.nextNode())) { const v = t.data, e = t.parentElement; if (!v.trim() || !e || /^(SCRIPT|STYLE)$/.test(e.tagName)) continue; if (/undefined|NaN|\[object|\bnull\b|「」|（）/.test(v)) o.push('怪字：' + e.parentElement.textContent.slice(0, 60)); else if (host && /你|\byou(r)?\b/i.test(v) && e.closest('.tg-host,.av-host,.jk-host')) o.push('老師看到「你」：' + e.parentElement.textContent.slice(0, 60)); }
  return o;
};
// 「遊戲:設定=值,設定=值」→ { game, set }
function parse(a) { const [game, s] = a.split(':'), set = {}; (s || '').split(',').filter(Boolean).forEach(q => { const [k, v] = q.split('='); set[/^(phon|cap|sample)$/.test(k) ? k : game + '.' + k] = v; }); return { game, set }; }
module.exports = { E, R, WORDS, NAMES, LONG, sleep, launch, newDb, page, setup, solo, auto, words, parse, out: n => path.join(E.OUT || process.cwd(), n) };
