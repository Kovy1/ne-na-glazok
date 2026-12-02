/* Карточка ТТК: полуфабрикаты в поиске сырья, округление авто-брутто/нетто, горячее/холодное и температура подачи, одно название блюда */
const { chromium } = require(process.env.PW_MODULE || 'playwright');
const path = require('path');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fail = 0; const ok = (c, m) => { console.log((c ? '  ✓ ' : 'FAIL ') + m); if (!c) fail++; };
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, args: ['--no-sandbox'] });
  const page = await (await browser.newContext({ viewport: { width: 1300, height: 1000 } })).newPage();
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  let dlg = []; page.on('dialog', d => { dlg.push(d.message()); d.accept(); });
  await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.goto('file://' + path.resolve('kbzhu.html'));
  const REF = { label: '', p: null, f: null, c: null, kcal: null, tol: 10, basis: '100' };
  await page.evaluate(ref => {
    localStorage.clear();
    const R = (name, rows, extra) => Object.assign({ name, output: 150, rows, ref, ttk: {} }, extra || {});
    localStorage.setItem('kbzhu:v1', JSON.stringify({
      ings: { i1: { name: 'Говядина лопатка', p: 20, f: 10, c: 0, kind: 'table', source: '', loss: { cold: 23 } },
              i2: { name: 'Сыр плавленый', p: 10, f: 20, c: 3, kind: 'table', source: '' },
              i3: { name: 'Огурцы свежие', p: 1, f: 0, c: 3, kind: 'table', source: '', loss: { cold: 30 } },
              i4: { name: 'Лук репчатый', p: 1.4, f: 0, c: 8, kind: 'table', source: '', loss: { cold: 16 } } },
      recipes: {
        r1: R('Салат Летний 150г', [{ rid: 'a', ing: 'i1', net: 50, share: 100 }, { rid: 'b', ing: 'i3', net: 100, share: 100 }, { rid: 'c', ing: '', net: 0, share: 100 }, { rid: 'd', ing: 'i4', net: 0, share: 100 }]),
        r2: R('Соус сырный', [{ rid: 'a', ing: 'i2', net: 100, share: 100 }], { output: 100, pf: true }),
        r3: R('Котлета домашняя', [{ rid: 'a', ing: 'i1', net: 120, share: 100 }], { output: 100 }),
        r4: R('Плов с курицей', [{ rid: 'a', ing: 'i1', net: 120, share: 100 }], { ttk: { dish: 'Плов узбекский (по документу)' } }),
      }, cfg: {},
    }));
    localStorage.setItem('kbzhu:tab', 'calc'); localStorage.setItem('kbzhu:active', 'r1');
  }, REF);
  await page.reload(); await page.waitForSelector('#rname');
  const opts = async (fk, q) => {
    const i = page.locator('input[data-pick="rowIng"][data-fk="' + fk + '"]');
    await i.click(); await i.fill(q); await sleep(250);
    const t = await page.$$eval('.ipl:not([hidden]) .ipo', e => e.map(x => x.textContent)); await page.keyboard.press('Escape'); return t;
  };
  /* 5. полуфабрикаты */
  let o = await opts('r:c:ing', 'Котлета');
  ok(!o.some(x => /Котлета домашняя/.test(x)), 'обычный поиск сырья: блюдо без отметки «Полуфабрикат» не предлагается');
  o = await opts('r:c:ing', 'Соус');
  ok(o.some(x => /Соус сырный/.test(x)), 'обычный поиск: ТТК с отметкой «Полуфабрикат» предлагается');
  await page.click('[data-act="addPfRow"]'); await sleep(250);
  const pfFk = await page.evaluate(() => 'r:' + kbzhuEd.S.pfOnly + ':ing');
  o = await opts(pfFk, 'Салат');
  ok(!o.some(x => /Салат Летний/.test(x)), 'кнопка «Добавить полуфабрикат»: карту нельзя добавить в саму себя');
  const i = page.locator('input[data-pick="rowIng"][data-fk="' + pfFk + '"]');
  await i.click(); await i.fill('Котлета'); await sleep(250);
  ok(await page.isVisible('.ipl:not([hidden]) .ipo:has-text("Котлета домашняя")'), 'через кнопку — доступна любая карта');
  dlg = []; await page.click('.ipl:not([hidden]) .ipo:has-text("Котлета домашняя")'); await sleep(300);
  ok(dlg.length === 1 && /Это блюдо будет добавлено как полуфабрикат; его состав раскроется в рецептуре/.test(dlg[0]), 'подтверждение для карты без отметки');
  ok(/уже есть сырьё из «Котлета домашняя»: Говядина лопатка.*учтено дважды/s.test(dlg[0] || ''), 'предупреждение о двойном учёте, если сырьё блюда уже в рецептуре');
  ok(await page.evaluate(() => kbzhuEd.S.recipes.r1.rows.some(x => x.pf === 'r3')), 'после подтверждения строка — полуфабрикат «Котлета домашняя»');
  /* 6. округление авто-брутто/нетто */
  const g = page.locator('.trw[data-rid="a"] input[data-act="tGross"]'), n = page.locator('.trw[data-rid="a"] input[data-act="rowNet"]');
  await n.fill(''); await sleep(100); await g.click(); await g.fill('123,45'); await sleep(300);
  ok(await n.inputValue() === '95,1', 'авто-нетто 123,45 × 0,77 = 95,0565 → 95,1: ' + await n.inputValue());
  ok(await g.inputValue() === '123,45', 'введённое брутто 123,45 — без изменений');
  const ph = await page.getAttribute('.trw[data-rid="b"] input[data-act="tGross"]', 'placeholder');
  ok(ph === '142,9', 'авто-брутто огурцов 100 ÷ 0,7 = 142,857 → подсказка 142,9: ' + ph);
  const it = await page.evaluate(() => kbzhuTt.ttkItems(kbzhuEd.S.recipes.r1).filter(x => x.t === 'row').map(x => [x.gross, x.net]));
  ok(it.every(([a, b]) => (a === null || Math.abs(a * 10 - Math.round(a * 10)) < 1e-9 || a === 123.45) && (b === null || Math.abs(b * 10 - Math.round(b * 10)) < 1e-9)), 'строки карты: авто-значения не больше 1 знака после запятой ' + JSON.stringify(it));
  /* брутто → авто-нетто, затем ручное нетто → пропорциональное авто-брутто */
  const lg = page.locator('.trw[data-rid="d"] input[data-act="tGross"]'), ln = page.locator('.trw[data-rid="d"] input[data-act="rowNet"]');
  await lg.click(); await lg.fill('100,04'); await sleep(300);
  ok(await ln.inputValue() === '84', 'лук: брутто 100,04 → авто-нетто 84: ' + await ln.inputValue());
  await ln.click(); await ln.fill('12,3456'); await sleep(300);
  const lr = await page.evaluate(() => kbzhuEd.S.recipes.r1.rows.find(x => x.rid === 'd'));
  ok(lr.gross === 14.7 && await lg.inputValue() === '14,7', 'ручное нетто 12,3456 → авто-брутто 14,7 (не 14,703): ' + lr.gross);
  ok(lr.net === 12.3456 && await ln.inputValue() === '12,3456', 'ручное нетто остаётся 12,3456');
  await lg.click(); await lg.fill('15,123'); await sleep(200);
  ok(await page.evaluate(() => kbzhuEd.S.recipes.r1.rows.find(x => x.rid === 'd').gross) === 15.123, 'брутто, введённое вручную, не округляется: ' + await lg.inputValue());
  ok(await ln.inputValue() === '12,3456', 'ручное нетто при вводе брутто не пересчитано: ' + await ln.inputValue());
  /* 7. горячее / холодное */
  const s52 = () => page.inputValue('textarea[data-act="ttf"][data-k="s52"]');
  ok(await s52() === '', 'новое блюдо без отметки: «+55-65°С» не подставляется');
  await page.click('[data-act="ttServe"][data-v="cold"]'); await sleep(200);
  ok(await s52() === '' && !/\+55/.test(await page.textContent('#view')), 'холодное блюдо: температуры горячего нет');
  let pr = await page.evaluate(() => kbzhuTt.aiPrompt('tech').user);
  ok(/Подача: холодное блюдо/.test(pr), 'в запрос ИИ передано «холодное блюдо»');
  await page.click('[data-act="ttServe"][data-v="hot"]'); await sleep(200);
  ok(/Температура подачи блюда \{блюдо\} \+55-65°С/.test(await s52()), 'горячее блюдо: предложено +55-65°С');
  pr = await page.evaluate(() => kbzhuTt.aiPrompt('tech').user);
  ok(/Подача: горячее блюдо/.test(pr), 'в запрос ИИ передано «горячее блюдо»');
  await page.fill('textarea[data-act="ttf"][data-k="s52"]', 'Температура подачи +70°С.'); await sleep(150);
  ok(await page.evaluate(() => kbzhuEd.S.recipes.r1.ttk.s52) === 'Температура подачи +70°С.', 'предложенную температуру можно изменить');
  /* 8. одно название */
  ok(!(await page.$('input[data-act="ttf"][data-k="dish"]')), 'в реквизитах нет отдельного поля «Наименование блюда»');
  await page.fill('#rname', 'Салат Весенний 150г'); await sleep(200);
  ok(/«Салат Весенний»/.test(await page.textContent('#ttDishRo')), 'переименование сразу видно в реквизитах');
  const d = await page.evaluate(() => kbzhuTt.ttkVal(kbzhuEd.S.recipes.r1, 'dish'));
  ok(d === 'Салат Весенний', 'наименование для документа и текстов ({блюдо}) — из названия: ' + d);
  await page.evaluate(() => { localStorage.setItem('kbzhu:active', 'r4'); }); await page.reload(); await page.waitForSelector('#rname');
  ok(await page.inputValue('input[data-act="ttf"][data-k="dish"]') === 'Плов узбекский (по документу)', 'загруженная карта с другим наименованием в документе: ручное поле осталось');
  await page.click('[data-act="ttDishReset"]'); await sleep(200);
  ok(/«Плов с курицей»/.test(await page.textContent('#ttDishRo')), '«Брать из названия» возвращает общее название');
  ok(!errs.length, 'ошибок страницы нет ' + errs.join('; '));
  console.log('ИТОГ: ' + (fail ? 'FAIL ' + fail : 'OK')); await browser.close(); process.exit(fail ? 1 : 0);
})();
