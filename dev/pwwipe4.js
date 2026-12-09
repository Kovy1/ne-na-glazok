/* v104: очистка общей базы пакетами: прогресс, обрыв связи посреди очистки (ответ пакета потерян, а запись на сервере прошла),
   перезагрузка страницы, «Продолжить очистку» без повторного удаления; пользователи, журнал и настройки на месте. SHOT=<папка> */
const { chromium } = require(process.env.PW_MODULE || 'playwright');
const path = require('path'), assert = require('assert'), vm = require('vm');
const { startGas } = require('./sync/gasserver');
const SRC = process.argv[2] || 'kbzhu.html', errs = [], sleep = ms => new Promise(r => setTimeout(r, ms)), SHOT = process.env.SHOT;
const N = 60, seed = () => { const ings = { i1: { name: 'Говядина', p: 18, f: 12, c: 0, kind: 'table', source: '', price: 500 }, i2: { name: 'Картофель', p: 2, f: 0.4, c: 16, kind: 'table', source: '', price: 30 } }, recipes = {};
  for (let i = 0; i < N; i++) recipes['r' + i] = { name: 'Блюдо ' + String(i).padStart(2, '0'), output: 200, rows: [{ rid: 'a' + i, ing: i % 2 ? 'i1' : 'i2', net: 100, share: 100 }], ttk: { num: String(100 + i) }, sell: { main: 100 } };
  return { ings, recipes, cfg: { menu: { cats: [{ id: 'c0', name: 'Супы' }] } } }; };
(async () => {
  const gs = await startGas(); vm.runInContext('setup()', gs.gas.ctx);
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 }, acceptDownloads: true }), T = await ctx.newPage(); T.on('pageerror', e => errs.push(e.message));
  await T.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort()); await T.goto('file://' + path.resolve(SRC));
  await T.evaluate(d => { localStorage.clear(); localStorage.setItem('kbzhu:v1', JSON.stringify(d)); localStorage.setItem('kbzhu:tab', 'sync'); localStorage.setItem('kbzhu:whatsnew', '999'); }, seed()); await T.reload();
  await T.waitForSelector('#syConn'); await T.fill('#sy-url', gs.url); await T.fill('#sy-name', 'Технолог'); await T.fill('#sy-code', 'adm-5678'); await T.click('[data-act="syConnect"]');
  await T.waitForFunction(() => kbzhuSpec.S.sy.loaded, null, { timeout: 30000 }); await T.evaluate(() => kbzhuSpec.pub()); await T.waitForFunction(n => Object.values(kbzhuSpec.S.sy.map.rec).filter(m => m.rev > 0).length === n, N, { timeout: 60000 });
  const usr0 = gs.gas.rows('Пользователи').length, log0 = gs.gas.rows('Журнал').length, live = () => gs.gas.rows('Общая база').filter(r => r[1] === 'rec' && String(r[6]) !== '{"_del":1}').length;
  assert.strictEqual(live(), N);
  await T.click('[data-act="cabSeg"][data-s="sys"]'); await T.waitForSelector('#wipeCard'); await T.click('[data-act="wpOpen"]'); await T.click('[data-act="wpSel"][data-k="fc"]');
  const [dl] = await Promise.all([T.waitForEvent('download'), T.click('[data-act="wpSave"]')]); await T.setInputFiles('#wpChk', await dl.path()); await T.waitForSelector('#wpChkRes.ok');
  await T.fill('[data-act="wpWord"]', 'ОЧИСТИТЬ');
  // второй пакет: сервер запись делает, ответ до страницы не доходит
  let pubs = 0; const host = new URL(gs.url).origin;
  await T.route(u => u.href.startsWith(host), async r => { const b = r.request().postData() || ''; if (r.request().method() === 'POST' && /"op":"publish"/.test(b) && ++pubs === 2) { await r.fetch(); await sleep(300); return r.abort(); } return r.continue(); });
  await T.click('[data-act="wpGo"]'); await T.waitForSelector('#wpErr', { timeout: 60000 });
  let j = await T.evaluate(() => kbzhuWipe.job()); assert.deepStrictEqual([j.done, j.total, j.items.length], [25, N, N - 25]); assert.strictEqual(live(), N - 50, 'на сервере прошли два пакета');
  assert.strictEqual(await T.$eval('#wpProg', e => e.value), 25); if (SHOT) { await T.evaluate(() => document.querySelector('#wipeCard').scrollIntoView()); await T.screenshot({ path: SHOT + '/wipe-break.png' }); }
  console.log('1 OK: пакеты по 25, прогресс 25 из', N, '; обрыв на втором пакете, ошибка с кнопкой «Продолжить очистку»');
  await T.unroute(u => u.href.startsWith(host)); await T.reload(); await T.waitForSelector('[data-act="wpResume"]'); assert.ok(/Удалено в общей базе 25 из 60/.test(await T.innerText('#wipeCard')));
  await T.click('[data-act="wpResume"]'); await T.waitForFunction(() => !kbzhuWipe.job(), null, { timeout: 60000 }); await sleep(500);
  const txt = await T.innerText('#wipeCard'); assert.ok(/В общей базе удалено позиций: 35 \(ещё 25 уже были удалены до обрыва связи\)/.test(txt), txt);
  if (SHOT) await T.screenshot({ path: SHOT + '/wipe-resume.png' });
  const dels = gs.gas.rows('Журнал').filter(r => r[2] === 'удалено' && r[3] === 'rec').map(r => String(r[4])), once = new Set(dels);
  assert.deepStrictEqual([live(), dels.length, once.size], [0, N, N], 'каждая карта удалена один раз');
  assert.ok(gs.gas.rows('Общая база').filter(r => r[1] === 'ing' && String(r[6]) !== '{"_del":1}').every(r => !/"price"/.test(String(r[6]))), 'цены сырья сняты');
  assert.strictEqual(gs.gas.rows('Пользователи').length, usr0); assert.ok(gs.gas.rows('Журнал').length >= log0 + N);
  assert.deepStrictEqual(await T.evaluate(() => [kbzhuWipe.cats().length, Object.keys(kbzhuWipe.S.ings).length, kbzhuWipe.S.sy.cfg.role]), [1, 2, 'admin']);
  console.log('2 OK: продолжение после перезагрузки: 25 пропущено как уже удалённые, удалено 35; в журнале каждая карта ровно один раз; пользователи, журнал, папки и сырьё на месте');
  assert.deepStrictEqual(errs, []); console.log('PWWIPE4 OK'); await browser.close(); process.exit(0);
})().catch(e => { console.error('FAIL', e); process.exit(1); });
