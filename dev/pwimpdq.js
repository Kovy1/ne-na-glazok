/* приёмка D2: при загрузке ТТК — предупреждения до записи (выход >2000 г, нетто ≠ выход, номер у другого блюда, повтор сырья) и явный пересчёт на 1 порцию */
const { chromium } = require(process.env.PW_MODULE || 'playwright');
const path = require('path'), assert = require('assert');
const SRC = process.argv[2] || 'kbzhu.html';
const ing = (name, price) => ({ name, p: 10, f: 5, c: 3, kind: 'table', source: 'справочник', price });
const D = { ings: { i1: ing('Курица филе', 400), i5: ing('Мука пшеничная', 50) },
  recipes: { o: { name: 'Оладьи (ТТК №748)', output: 150, ttk: { num: '748' }, rows: [{ rid: 'a', ing: 'i5', net: 150, gross: 150, share: 100 }] } }, cfg: {} };
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, args: ['--no-sandbox'] });
  const errs = [];
  const page = await (await browser.newContext({ viewport: { width: 1300, height: 1000 } })).newPage();
  page.on('pageerror', e => errs.push(e.message));
  await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.goto('file://' + path.resolve(SRC));
  await page.evaluate(D => { localStorage.clear(); localStorage.setItem('kbzhu:v1', JSON.stringify(D)); localStorage.setItem('kbzhu:tab', 'calc'); }, D);
  await page.reload(); await page.waitForTimeout(600);
  for (let k = 0; k < 3; k++) { const o = await page.$('[data-rel="ok"]'); if (o) { await o.click(); await page.waitForTimeout(200); } }
  await page.setInputFiles('#ttkFile', 'fixtures/spec/ttk748_1000.docx');
  await page.waitForSelector('#ttkCard');
  let t = (await page.textContent('#ttkCard')).replace(/\s+/g, ' ');
  assert.ok(/Выход 187 кг на порцию — похоже, рецептура на 1000 порций/.test(t), 'выход: ' + t.slice(0, 900));
  assert.ok(/№748 уже есть у других блюд: «Оладьи/.test(t), 'номер у другого блюда');
  assert.ok(/Одно сырьё выбрано в нескольких строках: Курица филе ×2/.test(t), 'повтор сырья');
  assert.strictEqual(await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('kbzhu:v1')).recipes).length), 1, 'до записи ничего не сохранено');
  await page.click('[data-act="ttkDiv"]'); await page.waitForTimeout(300);
  t = (await page.textContent('#ttkCard')).replace(/\s+/g, ' ');
  assert.ok(!/рецептура на 1000 порций/.test(t), 'после пересчёта предупреждения о выходе нет');
  assert.strictEqual(await page.inputValue('[data-act="ttkOut"]'), '187');
  console.log('OK impdq');
  if (errs.length) { console.log(errs); process.exit(1); }
  await browser.close();
})();
