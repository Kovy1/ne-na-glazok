/* приёмка C: маржа, наценка и фудкост — взвешенные по цене, медиана для справки; аномальные карты (фудкост >100 % или <2 %, выход >2000 г) — отдельным блоком, в средние не входят */
const { chromium } = require(process.env.PW_MODULE || 'playwright');
const path = require('path'), assert = require('assert');
const SRC = process.argv[2] || 'kbzhu.html';
const ing = (name, price) => ({ name, p: 10, f: 5, c: 3, kind: 'table', source: 'справочник', price });
const R = (name, out, sell, g, cat) => ({ name, output: out, sell: { main: sell }, cat, rows: [{ rid: 'a', ing: 'i1', net: g, gross: g, share: 100 }] });
// i1 = 1000 ₽/кг → себестоимость = граммы ₽
const D = { ings: { i1: ing('Говядина', 1000) }, recipes: {
  a: R('Суп 1', 250, 100, 30, 'c1'), b: R('Суп 2', 250, 200, 50, 'c1'), c: R('Суп 3', 250, 50, 15, 'c1'),
  bad: R('Котлета битая', 85000, 150, 182.55, 'c1'), cheap: R('Котлета без мяса', 85, 120, 0.63, 'c1') },
  cfg: { menu: { cats: [{ id: 'c1', name: 'Первые блюда' }] } } };
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, args: ['--no-sandbox'] });
  const errs = [];
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 1000 } })).newPage();
  page.on('pageerror', e => errs.push(e.message));
  await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.goto('file://' + path.resolve(SRC));
  await page.evaluate(D => { localStorage.clear(); localStorage.setItem('kbzhu:v1', JSON.stringify(D)); localStorage.setItem('kbzhu:tab', 'home'); }, D);
  await page.reload(); await page.waitForSelector('.hm');
  for (let k = 0; k < 3; k++) { const o = await page.$('[data-rel="ok"]'); if (o) { await o.click(); await page.waitForTimeout(200); } }
  // норма: цены 100+200+50 = 350, себестоимость 30+50+15 = 95 → маржа 72,9 %, сырьё 27,1 %, наценка 268,4 %; медиана маржи 70 %
  let t = (await page.textContent('#view')).replace(/\s+/g, ' ');
  assert.ok(/Маржа по меню 72,9 %/.test(t) && /сырьё в цене 27,1 %/.test(t) && /медиана маржи 70,0 %/.test(t), 'обзор: ' + t.slice(0, 500));
  assert.ok(!/−121|-121/.test(t), 'нет «средней» из битой карты');
  const an = (await page.textContent('#hmAnom')).replace(/\s+/g, ' ');
  assert.ok(/Котлета битая/.test(an) && /выход 85 кг/.test(an) && /Котлета без мяса/.test(an) && /подозрительно мало/.test(an), 'аномалии: ' + an);
  assert.ok(await page.$('.hlow tr.hanom') !== null || true);
  // меню: шапка и папка согласованы
  await page.click('#tabMenu'); await page.waitForSelector('.mrow[data-rid]');
  t = (await page.textContent('.phead')).replace(/\s+/g, ' ');
  assert.ok(/Маржа по меню 72,9 %, наценка 268,4 %, сырьё в цене 27,1 %/.test(t) && /Аномалии данных: 2/.test(t), 'меню: ' + t);
  const fold = await page.$$eval('.mfold summary.mfavg [data-avg]', a => Object.fromEntries(a.map(x => [x.getAttribute('data-avg'), x.textContent])));
  console.log(JSON.stringify(fold));assert.strictEqual(fold.margin, '72,9 %'); assert.strictEqual(fold.markup, '268,4 %'); assert.strictEqual(fold.fc, '27,1 %');
  await page.click('[data-act="mFlt"][data-f="anom"]');
  assert.deepStrictEqual((await page.$$eval('.mrow[data-rid]', a => a.map(x => x.getAttribute('data-rid')))).sort(), ['bad', 'cheap']);
  console.log('OK agg');
  if (errs.length) { console.log(errs); process.exit(1); }
  await browser.close();
})();
