/* приёмка D1/D3: проверки качества данных по всем картам, переход к карте, отчёт CSV без правок данных */
const { chromium } = require(process.env.PW_MODULE || 'playwright');
const path = require('path'), assert = require('assert'), fs = require('fs');
const SRC = process.argv[2] || 'kbzhu.html';
const ing = (name, price) => ({ name, p: 10, f: 5, c: 3, kind: 'table', source: 'справочник', price });
const row = (rid, ing, g) => ({ rid, ing, net: g, gross: g, share: 100 });
const D = { ings: { i1: ing('Курица филе', 400), i2: ing('Масло подсолнечное', 140), i3: ing('Соль поваренная', 20), i4: ing('Соль поваренная пищевая', 22), i5: ing('Мука пшеничная', 50) },
  recipes: {
    r748: { name: 'Блинчики с курицей и сливками 1/187 г (ТТК №748)', output: 187000, ttk: { num: '748' }, sell: { main: 150 }, rows: [row('a', 'i1', 80000), row('b', 'i5', 90000), row('c', 'i2', 17000)] },
    r14: { name: 'Котлета мясная 1/85 г (ТТК №14)', output: 85, ttk: { num: '14' }, sell: { main: 120 }, rows: [row('a', 'i2', 4), row('b', 'i2', 0.5)] },
    n1a: { name: 'Суп гороховый', output: 250, ttk: { num: '1' }, rows: [row('a', 'i1', 50), row('b', 'i5', 100), row('c', 'i3', 2), { rid: 'd', ing: '', tname: 'Горох колотый', net: 98, gross: 98, share: 100 }] },
    n1b: { name: 'Каша гречневая', output: 200, ttk: { num: '1' }, rows: [row('a', 'i5', 100), row('b', 'i3', 2), row('c', 'i2', 98)] },
    z: { name: 'Без выхода', output: 0, rows: [row('a', 'i1', 50), row('b', 'i5', 50), row('c', 'i3', 1)] } }, cfg: {} };
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, args: ['--no-sandbox'] });
  const errs = [];
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true })).newPage();
  page.on('pageerror', e => errs.push(e.message));
  await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.goto('file://' + path.resolve(SRC));
  await page.evaluate(D => { localStorage.clear(); localStorage.setItem('kbzhu:v1', JSON.stringify(D)); localStorage.setItem('kbzhu:tab', 'home'); }, D);
  await page.reload(); await page.waitForSelector('#hmDq');
  for (let k = 0; k < 3; k++) { const o = await page.$('[data-rel="ok"]'); if (o) { await o.click(); await page.waitForTimeout(200); } }
  const cnt = await page.$$eval('#hmDq .dqg', a => Object.fromEntries(a.map(x => [x.getAttribute('data-k'), +x.querySelector('summary b').textContent])));
  console.log(JSON.stringify(cnt));
  assert.deepStrictEqual(cnt, { out0: 1, outBig: 1, netMis: 1, few: 1, unlinked: 1, dupNum: 2, dupIng: 1, nearIng: 1 });
  const all = (await page.textContent('#hmDq')).replace(/\s+/g, ' ');
  assert.ok(/÷ 1000 = 187 г/.test(all), 'предложение для выхода 187 000 г: ' + all.slice(0, 600));
  // переход к карте
  await page.click('#hmDq .dqg[data-k="few"] summary'); await page.click('#hmDq .dqg[data-k="few"] [data-act="dqOpen"]');
  await page.waitForSelector('#cpCard:not([hidden])');
  assert.ok(/Котлета мясная/.test(await page.textContent('.ctitle')));
  // отчёт: строки с полями, данные не изменились
  await page.click('#tabHome'); await page.waitForSelector('#hmDq');
  const before = await page.evaluate(() => localStorage.getItem('kbzhu:v1'));
  const [d] = await Promise.all([page.waitForEvent('download'), page.click('[data-act="dqCsv"]')]);
  const csv = fs.readFileSync(await d.path(), 'utf8');
  assert.ok(/^﻿Проверка;Карта \/ сырьё;Номер ТТК;Регион;Поле;Текущее значение;Предлагаемое значение;Причина/.test(csv));
  assert.strictEqual(csv.trim().split(/\r\n/).length, 1 + 9, 'строк в отчёте: ' + csv.split(/\r\n/).length);
  assert.ok(/Блинчики.*;748;[^;]*;Выход порции;187 кг;÷ 1000 = 187 г/.test(csv));
  assert.strictEqual(await page.evaluate(() => localStorage.getItem('kbzhu:v1')), before, 'данные не тронуты');
  console.log('OK dq');
  if (errs.length) { console.log(errs); process.exit(1); }
  await browser.close();
})();
