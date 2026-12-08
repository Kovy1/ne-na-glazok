/* 103.8: меню на 240 блюд: высота строки, липкая строка с поиском, фильтром, числом найденного и папкой, порции по 50, возврат из карты на то же место,
   поиск по названию и № ТТК без сброса фильтра, 360–844 px без прокрутки вбок. SHOT=<папка> — скриншоты. */
const { chromium } = require(process.env.PW_MODULE || 'playwright');
const path = require('path'), assert = require('assert');
const SRC = process.argv[2] || 'kbzhu.html', errs = [], sleep = ms => new Promise(r => setTimeout(r, ms)), SHOT = process.env.SHOT;
const DATA = () => {
  const ings = { i1: { name: 'Филе', p: 20, f: 2, c: 0, kind: 'table', source: '', price: 400, priceUnit: 'kg', prices: { main: { price: 400, unit: 'kg', packG: 1000 } } } }, recipes = {}, cats = ['Супы', 'Вторые блюда', 'Гарниры', 'Салаты', 'Выпечка', 'Напитки'].map((n, i) => ({ id: 'c' + i, name: n }));
  for (let i = 0; i < 240; i++) { const r = recipes['r' + i] = { name: cats[i % 6].name + ' блюдо ' + String(i).padStart(3, '0'), output: 100, rows: [{ ing: 'i1', net: 50 + i % 40, share: 100, gross: 50 + i % 40 }], ttk: { num: String(1000 + i) }, cat: 'c' + i % 6 }; if (i % 12) r.sell = { main: 60 + i % 50 }; if (i % 40 === 0) r.spec = { f: 'x.xlsx' }; else { r.ttk.subs = '[]'; r.rows[0].tname = 'Филе'; } }
  return { ings, recipes, cfg: { menu: { cats } } };
};
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, args: ['--no-sandbox'] });
  const mk = async (w, h, touch) => { const P = await (await browser.newContext({ viewport: { width: w, height: h }, hasTouch: !!touch, isMobile: !!touch })).newPage(); P.on('pageerror', e => errs.push(e.message)); await P.route(/^https?:/, r => r.abort()); await P.goto('file://' + path.resolve(SRC)); await P.evaluate(d => { localStorage.clear(); localStorage.setItem('kbzhu:v1', JSON.stringify(d)); localStorage.setItem('kbzhu:tab', 'menu'); localStorage.setItem('kbzhu:whatsnew', '999'); }, DATA()); await P.reload(); await P.waitForSelector('#mList .mrow[data-rid]'); await sleep(300); return P; };
  const st = P => P.evaluate(() => { const s = document.querySelector('#mStick').getBoundingClientRect(), h = document.querySelector('header.top').getBoundingClientRect(), r = [...document.querySelectorAll('#mList .mrow[data-rid]')].filter(e => e.getClientRects().length); return { rows: r.length, heads: [...document.querySelectorAll('#mList .mfold>summary')].filter(e => e.getClientRects().length).length, found: document.querySelector('#mFound').textContent, now: document.querySelector('#mNow').textContent, top: s.top, hb: h.bottom, sh: s.height, y: scrollY, over: document.documentElement.scrollWidth - innerWidth, step: r[1] ? Math.round(r[1].getBoundingClientRect().top - r[0].getBoundingClientRect().top) : 0, see: r.filter(e => { const b = e.getBoundingClientRect(); return b.top >= s.bottom - 1 && b.bottom <= innerHeight; }).length }; });
  const P = await mk(1440, 900); let a = await st(P);
  assert.deepStrictEqual([a.rows, a.heads, a.found, a.over], [50, 6, 'Блюд: 240', 0]);
  const avg = await P.$$eval('#mList .mfold>summary [data-avg="price"]', e => e.map(x => x.textContent)); assert.ok(avg.length === 6 && avg.every(x => x !== '—'), 'средние по всем блюдам папки: ' + avg);
  console.log('1 OK: 240 блюд, показано 50, папок 6, средние посчитаны');
  // порции, строка на месте
  await P.evaluate(() => document.querySelector('#mf-c1 [data-act="mMorePg"]').scrollIntoView({ block: 'center' })); await P.click('#mf-c1 [data-act="mMorePg"]'); await sleep(200); a = await st(P); assert.ok(a.rows > 50);
  assert.deepStrictEqual(await P.$$eval('#mList .mfold>summary [data-avg="price"]', e => e.map(x => x.textContent)), avg, 'средние не зависят от порции');
  await P.evaluate(() => document.querySelector('#mList .mrow[data-rid="r31"]').scrollIntoView({ block: 'center' })); await sleep(250); a = await st(P);
  assert.ok(Math.abs(a.top - a.hb) <= 12 && a.now === 'Вторые блюда', JSON.stringify(a)); if (SHOT) await P.screenshot({ path: SHOT + '/menu-sticky.png' });
  console.log('2 OK: «Показать ещё», липкая строка под шапкой, папка «' + a.now + '», высота строки', a.sh);
  // в карту и обратно
  const y0 = a.y, t0 = await P.evaluate(() => document.querySelector('#mList .mrow[data-rid="r31"]').getBoundingClientRect().top), open = async (p, id) => { const s = '#mList .mrow[data-rid="' + id + '"] '; await p.evaluate(x => document.querySelector(x + '[data-act="mOpen"]').click(), s); await p.waitForSelector('#ttkBack'); };
  const back = async p => { await p.evaluate(() => document.querySelector('#tabs [data-tab="menu"]').click()); await sleep(300); };
  await P.evaluate(() => { document.querySelector('#mf-c4').open = false; }); await sleep(100); await open(P, 'r31'); assert.ok(await P.evaluate(() => scrollY) < 50); await back(P); a = await st(P);
  const t1 = await P.evaluate(() => document.querySelector('#mList .mrow[data-rid="r31"]').getBoundingClientRect().top); assert.ok(Math.abs(t1 - t0) <= 3 && Math.abs(a.y - y0) <= 3, t0 + ' → ' + t1); assert.strictEqual(await P.evaluate(() => document.querySelector('#mf-c4').open), false);
  await open(P, 'r31'); await P.reload(); await P.waitForSelector('#ttkBack'); await back(P); await sleep(200); assert.ok(Math.abs(await P.evaluate(() => document.querySelector('#mList .mrow[data-rid="r31"]').getBoundingClientRect().top) - t0) <= 3, 'и после перезагрузки страницы'); assert.strictEqual(await P.evaluate(() => document.querySelector('#mf-c4').open), false);
  await P.evaluate(() => document.querySelector('#mf-c4>summary').click()); await sleep(250); assert.strictEqual(await P.locator('#mf-c4 .mrow[data-rid]').count(), 40, 'открытая папка показывает блюда сразу');
  console.log('3 OK: возврат на то же место, в том числе после перезагрузки; закрытая папка закрыта');
  // поиск и фильтр из глубины списка
  await P.selectOption('#mFsel', 'noprice'); await sleep(250); a = await st(P); assert.deepStrictEqual([a.rows, a.found], [20, 'Найдено: 20 из 240']); await P.fill('#msearch', '1024'); await sleep(200); a = await st(P); assert.deepStrictEqual([a.rows, a.found], [1, 'Найдено: 1 из 240']);
  assert.ok(await P.evaluate(() => { const r = document.querySelector('#mList .mrow[data-rid]').getBoundingClientRect(); return r.top >= document.querySelector('#mStick').getBoundingClientRect().bottom - 1 && r.bottom <= innerHeight; }), 'найденное блюдо на экране'); if (SHOT) await P.screenshot({ path: SHOT + '/menu-search.png' });
  await open(P, 'r24'); await back(P); assert.deepStrictEqual(await P.evaluate(() => [document.querySelector('#msearch').value, document.querySelector('#mFsel').value, document.querySelector('#mFound').textContent]), ['1024', 'noprice', 'Найдено: 1 из 240']);
  await P.fill('#msearch', 'нет такого'); await sleep(150); if (SHOT) await P.screenshot({ path: SHOT + '/menu-empty.png' }); assert.strictEqual((await st(P)).found, 'Найдено: 0 из 240');
  await P.fill('#msearch', ''); await P.selectOption('#mFsel', 'nottk'); await sleep(200); assert.strictEqual((await st(P)).found, 'Найдено: 6 из 240');
  console.log('4 OK: поиск по № ТТК, счётчик, карта открывается без сброса поиска и фильтра');
  for (const [w, h, t] of [[360, 780, 1], [390, 844, 1], [430, 932, 1], [844, 390, 1], [1440, 900, 0]]) {
    const M = w === 1440 ? await mk(w, h) : await mk(w, h, t); await M.evaluate(() => { const e = document.querySelector('#mList .mrow[data-rid="r60"]'), s = document.querySelector('#mStick'); scrollBy(0, e.getBoundingClientRect().top - 200); }); await sleep(250); await M.evaluate(() => scrollBy(0, document.querySelector('#mList .mrow[data-rid="r60"]').getBoundingClientRect().top - document.querySelector('#mStick').getBoundingClientRect().bottom - 2)); await sleep(250); a = await st(M);
    const f = await M.evaluate(() => ({ inp: Math.min(...[...document.querySelectorAll('#mList .mrow[data-rid] input.num, #mStick input, #mStick select')].filter(e => e.getClientRects().length).map(e => e.offsetHeight)), cut: [...document.querySelectorAll('#mStick .mctx span,#mList .mn b,#mList .mn small,#mList summary span')].filter(e => e.getClientRects().length && e.getBoundingClientRect().right > innerWidth + 1).length, fs: getComputedStyle(document.querySelector('#mList .mrow .mn b')).fontSize }));
    console.log('   ' + w + 'x' + h, JSON.stringify({ шаг: a.step, целиком: a.see, строка: Math.round(a.sh), папка: a.now, поле: f.inp, шрифт: f.fs })); if (SHOT && w < 1000) await M.screenshot({ path: SHOT + '/menu-' + w + '.png' });
    assert.ok(a.over === 0 && f.cut === 0 && Math.abs(a.top - a.hb) <= 12 && a.now === 'Супы' && f.inp >= (t ? 40 : 32), w + ' ' + JSON.stringify([a, f])); assert.ok(a.sh <= 90, 'липкая строка не занимает экран');
  }
  console.log('5 OK: 360, 390, 430, 844x390, 1440: без прокрутки вбок, поля не ниже 40 px (мышь 32)');
  assert.deepStrictEqual(errs, []); console.log('PWMENU OK'); await browser.close(); process.exit(0);
})().catch(e => { console.error('FAIL', e); process.exit(1); });
