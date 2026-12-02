/* «Мои изменения»: у позиции есть «Исправить» — ТТК открывается в карте, сырьё — в базе сырья; после правки позиция остаётся в списке */
const { chromium } = require(process.env.PW_MODULE || 'playwright');
const path = require('path'), assert = require('assert'), vm = require('vm');
const { startGas } = require('./sync/gasserver');
const SRC = process.argv[2] || 'kbzhu.html';
const errs = [];
(async () => {
  const gs = await startGas();
  vm.runInContext('setup()', gs.gas.ctx);
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 } }); const P = await ctx.newPage();
  P.on('pageerror', e => errs.push(e.message));
  await P.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await P.goto('file://' + path.resolve(SRC));
  await P.evaluate(() => {
    localStorage.clear(); localStorage.setItem('kbzhu:tab', 'sync');
    localStorage.setItem('kbzhu:v1', JSON.stringify({ ings: { i1: { name: 'Морковь тестовая', p: 1, f: 0, c: 7, kind: 'table', source: '' } },
      recipes: { t1: { name: 'Новое блюдо', output: 100, rows: [{ ing: '', net: 0, rid: 'q0' }], ref: {} } }, cfg: {} }));
  });
  await P.reload(); await P.waitForSelector('#syConn');
  await P.fill('#sy-url', gs.url); await P.fill('#sy-name', 'Повар'); await P.fill('#sy-code', 'ed-1234');
  await P.click('[data-act="syConnect"]');
  await P.waitForFunction(() => { const e = document.querySelector('#sym-conn'); return e && !e.hidden && /Подключено/.test(e.textContent); }, null, { timeout: 30000 });
  await P.waitForSelector('#syMine .syrow');
  const row = n => '#syMine .syrow:has(b:text-is("' + n + '"))';
  assert.strictEqual(await P.locator(row('Новое блюдо') + ' [data-act="dqOpen"]').textContent(), 'Исправить');
  assert.strictEqual(await P.locator(row('Морковь тестовая') + ' [data-act="dqIng"]').textContent(), 'Исправить');
  // ТТК: открывается карта этого блюда
  await P.click(row('Новое блюдо') + ' [data-act="dqOpen"]');
  await P.waitForFunction(() => window.kbzhuLay.S.tab === 'calc' && window.kbzhuLay.S.active === 't1', null, { timeout: 10000 });
  console.log('1 OK: «Исправить» у ТТК открывает её карту');
  // сырьё: база сырья с поиском по названию
  await P.click('#tabSync'); await P.waitForSelector('#syMine .syrow');
  await P.click(row('Морковь тестовая') + ' [data-act="dqIng"]');
  await P.waitForFunction(() => window.kbzhuLay.S.tab === 'base' && window.kbzhuLay.S.q === 'Морковь тестовая', null, { timeout: 10000 });
  assert.ok(await P.evaluate(() => [...document.querySelectorAll('#view input, #view td, #view b, #view span')].some(e => /Морковь тестовая/.test(e.value || e.textContent))), 'сырьё на экране');
  console.log('2 OK: «Исправить» у сырья открывает базу сырья');
  // правка не отправляет и не убирает позицию из «Мои изменения»
  await P.evaluate(() => { window.kbzhuLay.S.recipes.t1.output = 120; });
  await P.click('#tabSync'); await P.waitForSelector('#syMine .syrow');
  assert.ok(/выход 120 г/.test(await P.textContent(row('Новое блюдо'))), 'в списке уже новая версия');
  console.log('3 OK: исправленная позиция осталась в «Мои изменения»');
  assert.deepStrictEqual(errs, []);
  console.log('PWMINEEDIT OK'); await browser.close(); process.exit(0);
})().catch(e => { console.error('FAIL', e); process.exit(1); });
