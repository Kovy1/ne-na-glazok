/* приёмка B: бланк ОП-1 при цене ниже себестоимости (отрицательная наценка), без цены продажи, с ручной наценкой, при нулевой себестоимости; .docx скачивается */
const { chromium } = require(process.env.PW_MODULE || 'playwright');
const path = require('path'), assert = require('assert'), fs = require('fs');
const SRC = process.argv[2] || 'kbzhu.html';
const ing = (name, price) => ({ name, p: 10, f: 5, c: 3, kind: 'table', source: 'справочник', price });
const D = { ings: { i1: ing('Курица филе', 400), i2: ing('Сливки 20%', 300), i3: ing('Вода', 0) },
  recipes: {
    r748: { name: 'Блинчики с курицей и сливками 1/187 г (ТТК №748)', output: 187000, ttk: { num: '748' }, sell: { main: 150 }, rows: [{ rid: 'a', ing: 'i1', net: 80000, gross: 80000, share: 100 }, { rid: 'b', ing: 'i2', net: 18000, gross: 18000, share: 100 }] },
    rNo: { name: 'Суп без цены', output: 250, rows: [{ rid: 'a', ing: 'i1', net: 50, gross: 50, share: 100 }] },
    rMan: { name: 'Суп с ручной наценкой', output: 250, sell: { main: 90 }, op: { markup: '150' }, rows: [{ rid: 'a', ing: 'i1', net: 50, gross: 50, share: 100 }] },
    rZero: { name: 'Вода питьевая', output: 200, sell: { main: 20 }, rows: [{ rid: 'a', ing: 'i3', net: 200, gross: 200, share: 100 }] } }, cfg: {} };
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, args: ['--no-sandbox'] });
  const errs = [];
  const page = await (await browser.newContext({ viewport: { width: 1083, height: 1000 }, acceptDownloads: true })).newPage();
  page.on('pageerror', e => errs.push(e.message));
  await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.goto('file://' + path.resolve(SRC));
  await page.evaluate(D => { localStorage.clear(); localStorage.setItem('kbzhu:v1', JSON.stringify(D)); localStorage.setItem('kbzhu:tab', 'menu'); }, D);
  await page.reload(); await page.waitForSelector('.mrow[data-rid]');
  const open = async rid => {
    for (let k = 0; k < 3; k++) { const o = await page.$('[data-rel="ok"]'); if (o) { await o.click(); await page.waitForTimeout(200); } }
    await page.click('#tabMenu'); await page.waitForSelector('.mrow[data-rid="' + rid + '"]');
    await page.click('.mrow[data-rid="' + rid + '"] .mmore summary'); await page.click('.mrow[data-rid="' + rid + '"] [data-act="mCalc"]');
    await page.waitForSelector('#opTot');
    return { tot: (await page.textContent('#opTot')).replace(/\s+/g, ' '), iss: (await page.textContent('#opIssues')).replace(/\s+/g, ' ') };
  };
  const dl = async () => { const [d] = await Promise.all([page.waitForEvent('download', { timeout: 15000 }), page.click('[data-act="dlOp1"]')]); return fs.statSync(await d.path()).size; };
  // 1. №748: цена 150 ₽ ниже себестоимости — наценка отрицательная, цена в бланке 150,00
  let r = await open('r748');
  console.log('748:', r.tot, '|', r.iss.slice(0, 200));
  assert.ok(/Наценка −99,6 %/.test(r.tot), 'отрицательная наценка: ' + r.tot);
  assert.ok(/Цена продажи блюда ?150,00 ₽/.test(r.tot), 'цена как в меню');
  assert.ok(!/\?/.test(r.tot) && !/введена с ошибкой/.test(r.iss), 'нет «?» и ложной ошибки ввода');
  assert.ok(/Блюдо убыточно/.test(r.iss) && await page.$('#opIssues .w-loss'), 'отдельная плашка об убыточности');
  assert.ok(/Карточку можно скачивать/.test(r.iss));
  assert.ok(await dl() > 3000, '.docx скачан');
  // 2. без цены продажи
  r = await open('rNo');
  assert.ok(/Цена продажи в меню не задана/.test(r.iss) && /Наценка 0 %/.test(r.tot), 'без цены: ' + r.iss);
  assert.ok(await dl() > 3000);
  // 3. ручная наценка 150 %: цена из наценки, не из меню
  r = await open('rMan');
  assert.ok(/Наценка 150 %/.test(r.tot) && /Цена продажи блюда ?50,00 ₽/.test(r.tot), 'ручная наценка: ' + r.tot);
  assert.ok(!/убыточно|ошибкой/.test(r.iss));
  // ручная отрицательная наценка принимается, ниже −100 — ошибка ввода
  await page.fill('[data-act="opf"][data-k="markup"]', '−20'); await page.waitForTimeout(300);
  assert.ok(/Наценка −20 %/.test((await page.textContent('#opTot')).replace(/\s+/g, ' ')));
  await page.fill('[data-act="opf"][data-k="markup"]', '-150'); await page.waitForTimeout(300);
  assert.ok(/введена с ошибкой/.test(await page.textContent('#opIssues')));
  await page.fill('[data-act="opf"][data-k="markup"]', '150'); await page.waitForTimeout(300);
  assert.ok(await dl() > 3000);
  // 4. нулевая себестоимость: наценка «—», цена из меню
  r = await open('rZero');
  assert.ok(/Наценка — %/.test(r.tot) && /Цена продажи блюда ?20,00 ₽/.test(r.tot) && /Себестоимость сырья равна нулю/.test(r.iss), 'нулевая себестоимость: ' + r.tot + ' | ' + r.iss);
  assert.ok(await dl() > 3000);
  console.log('OK op1neg');
  if (errs.length) { console.log(errs); process.exit(1); }
  await browser.close();
})();
