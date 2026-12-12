/* v111: «Доставка в объект» на странице «Меню и цены» — по листу «Доставка» таблицы «Матрица,сс».
   Ставка = сумма статей за период / вес блюд за период; несырьевые = выход ТТК, кг × ставка; отпускная = (себестоимость + несырьевые) × 1,15;
   «Факт» — снимок отпускной; наценка и маржа точки — к факту (до него — к текущей). Числа — из листа: 14 300 ₽ / 128,6 кг = 111,20 ₽/кг,
   «Борщ с курицей 250/10г» 24,01 → 28,91 → 60,86; «Борщ постный 250г» 13,99 → 27,80 → 48,06. Без подключения к общей базе — свой объект. */
const { chromium } = require(process.env.PW_MODULE || 'playwright'); const path = require('path'), vm = require('vm');
const { startGas } = require('./sync/gasserver');
const SRC = process.argv[2] || 'kbzhu.html';
const I = (name, price) => ({ name, p: 1, f: 1, c: 1, kind: 'table', source: '', price, priceUnit: 'kg', prices: { main: { price, unit: 'kg', packG: 1000 } } });
const R = (name, out, ing, extra) => Object.assign({ name, output: out, rows: [{ ing, net: 100, share: 100, gross: 100 }], ref: { label: '', p: null, f: null, c: null, kcal: null }, ttk: {} }, extra || {});
const DATA = {
  ings: { i_b1: I('Набор для борща с курицей', 240.1), i_b2: I('Набор для борща постного', 139.9), i_g: I('Гречка с овощами набор', 59), i_s: I('Салат набор', 100), i_a: I('Архивное сырьё', 100) },
  recipes: {
    r_b1: R('Борщ с курицей 250/10г', 260, 'i_b1', { ttk: { num: '381' } }),
    r_b2: R('Борщ постный 250г', 250, 'i_b2', { ttk: { num: '28' } }),
    r_g: R('Гречка отварная с овощами 150г', 150, 'i_g', { ds: { main: { g: 'ООО Кредо', n: 'ЕАЭС N RU Д-RU.1', v: '2030-12-31' } } }),
    r_s: R('Салат витаминный', 150, 'i_s', { ds: { main: { g: 'ООО Кредо', n: 'ЕАЭС N RU Д-RU.2', v: '2025-01-01' } } }),
    r_a: R('Каша архивная', 200, 'i_a', { arch: true, ds: { main: { g: 'ООО Кредо', n: 'ЕАЭС N RU Д-RU.3', v: '2030-12-31' } } })
  }, cfg: {}
};
(async () => {
  const br = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, args: ['--no-sandbox'] });
  const errs = []; let fail = 0; const ok = (c, m) => { console.log((c ? 'ok  ' : 'FAIL') + ' ' + m); if (!c) fail++; };
  const ctx = await br.newContext({ viewport: { width: 1400, height: 1000 } });
  const P = await ctx.newPage(); P.on('pageerror', e => errs.push(e.message)); await P.route(/^https?:/, r => r.abort());
  await P.goto('file://' + path.resolve(SRC)); await P.evaluate(d => { localStorage.clear(); localStorage.setItem('kbzhu:v1', JSON.stringify(d)); localStorage.setItem('kbzhu:tab', 'menu'); localStorage.setItem('kbzhu:whatsnew', '999'); }, DATA);
  await P.reload(); await P.waitForSelector('#dlvBox');
  const T = s => P.evaluate(s => { const e = document.querySelector(s); return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; }, s);
  const set = async (sel, v) => { await P.fill(sel, String(v)); await P.dispatchEvent(sel, 'change'); await P.waitForTimeout(60); };
  const row = id => P.evaluate(id => { const tr = document.querySelector('#dlvBox tr[data-rid="' + id + '"]'); return tr ? [...tr.children].map(td => (td.querySelector('input') ? td.querySelector('input').value : td.textContent).replace(/\s+/g, ' ').trim()) : null; }, id);
  // 1. блок есть, свёрнут; раскрытие — настройка
  ok(!(await P.$eval('#dlvBox', e => e.open)) && /Доставка в объект/.test(await T('#dlvBox summary')), 'на странице меню — свёрнутый блок «Доставка в объект»');
  await P.evaluate(() => { document.querySelector('#dlvBox').open = true; }); await P.waitForSelector('#dlvBox [data-act="dlvNew"]');
  ok(/Для этого объекта доставка ещё не настроена/.test(await T('#dlvBox')), 'раскрыт: доставка не настроена, кнопка «Настроить доставку»');
  await set('#dlvBox input[data-k="name"]', 'ВОКБ'); await P.waitForSelector('#dlvBox .dlvcost');      /* название объекта создаёт настройку */
  // 2. статьи, вес → ставка 111,20 ₽/кг
  const costIn = i => '#dlvBox input[data-act="dlvC"][data-i="' + i + '"][data-k="v"]';
  ok((await P.$$('#dlvBox input[data-act="dlvC"][data-k="n"]')).length === 7, 'статьи по умолчанию — 7, как в листе');
  await set(costIn(0), '10300'); await set(costIn(1), '3000'); await set(costIn(4), '1000'); await set('#dlvBox input[data-act="dlvF"][data-k="kg"]', '128,6');
  ok(/Итого несырьевые расходы за период\s*14 300,00 ₽/.test(await T('#dlvBox .dlvcost')) && /Ставка «несырьевые затраты», ₽\/кг: 111,20 = 14 300,00 ₽ \/ 128,6 кг/.test(await T('#dlvSet')), 'итого 14 300,00 ₽, ставка 111,20 ₽/кг');
  // 3. добавление по названию; расчёт строк как в листе
  await set('#dlvBox input[data-act="dlvAddQ"]', 'Борщ с курицей 250/10г · ТТК №381');
  await set('#dlvBox input[data-act="dlvAddQ"]', 'Борщ постный 250г');
  let a = await row('r_b1'), b = await row('r_b2');
  ok(a && a[1] === '24,01' && a[2] === '0,26' && a[3] === '28,91' && /^60,86/.test(a[4]), '«Борщ с курицей 250/10г»: 24,01 · 0,26 кг · 28,91 · отпускная 60,86 — ' + JSON.stringify(a && a.slice(0, 5)));
  ok(b && b[1] === '13,99' && b[2] === '0,25' && b[3] === '27,80' && /^48,06/.test(b[4]), '«Борщ постный 250г»: 13,99 · 0,25 кг · 27,80 · отпускная 48,06');
  // 4. цена в точке → наценка и маржа к текущей (факта нет)
  await set('#dlvBox tr[data-rid="r_b1"] input[data-act="dlvP"]', '95');
  a = await row('r_b1');
  ok(a[6] === '95' && a[7] === '56,1 %' && /^34,14 ₽/.test(a[8]) && /35,9 %/.test(a[8]), 'цена в точке 95 → наценка 56,1 %, маржа 34,14 ₽ (35,9 %) к текущей — ' + a.slice(6, 9).join(' | '));
  ok(/Факт ещё не зафиксирован/.test(await T('#dlvBox')), 'подсказка: факт не зафиксирован — считаем к текущей');
  // 5. зафиксировать факт; потом себестоимость растёт — факт не меняется, видно отклонение, наценка к факту
  await P.click('#dlvBox [data-act="dlvFact"]'); await P.click('#dlvBox [data-act="dlvFact"]'); await P.waitForTimeout(80);
  a = await row('r_b1');
  ok(a[5] === '60,86' && /Факт зафиксирован/.test(await T('#dlvBox')), 'факт зафиксирован: 60,86');
  await P.evaluate(() => { const S = kbzhuSpec.S; S.ings.i_b1.price = 260; }); await P.evaluate(() => { const d = document.querySelector('#dlvBox'); d.open = false; }); await P.evaluate(() => { document.querySelector('#dlvBox').open = true; }); await P.waitForTimeout(100);
  a = await row('r_b1');
  ok(a[5] === '60,86' && /^63,15/.test(a[4]) && /к факту \+3,8 %/.test(a[4]) && a[7] === '56,1 %', 'себестоимость выросла: текущая 63,15 (к факту +3,8 %), факт 60,86, наценка по-прежнему к факту 56,1 % — ' + a.slice(4, 8).join(' | '));
  // 6. «Добавить задекларированные»: только с действующей декларацией и не в архиве
  ok(/Добавить задекларированные \(1\)/.test(await T('#dlvBox [data-act="dlvAddDs"]')), 'задекларированных к добавлению — 1 (истёкшая и архивная не считаются)');
  await P.click('#dlvBox [data-act="dlvAddDs"]'); await P.waitForTimeout(80);
  ok(!!(await row('r_g')) && !(await row('r_s')) && !(await row('r_a')), 'добавлена только «Гречка отварная с овощами 150г»');
  // 7. убрать блюдо; сохранение после перезагрузки
  await P.click('#dlvBox tr[data-rid="r_b2"] [data-act="dlvDel"]'); await P.waitForTimeout(60);
  ok(!(await row('r_b2')), 'блюдо убрано из доставки');
  await P.waitForTimeout(1200); await P.reload(); await P.waitForSelector('#dlvBox');
  await P.evaluate(() => { document.querySelector('#dlvBox').open = true; }); await P.waitForSelector('#dlvBox .dlvtab');
  a = await row('r_b1');
  ok(a && a[5] === '60,86' && a[6] === '95' && !!(await row('r_g')) && /ставка 111,20 ₽\/кг/.test(await T('#dlvSet summary')) && (await P.$eval('#dlvBox input[data-k="name"]', e => e.value)) === 'ВОКБ', 'после перезагрузки: объект, ставка, список, факт и цена в точке на месте');
  ok(await P.evaluate(() => { const d = JSON.parse(localStorage.getItem('kbzhu:v1')); return !!(d.cfg && d.cfg.dlv && d.cfg.dlv.pts['main|own'] && d.cfg.dlv.pts['main|own'].items.length === 2); }), 'хранится в настройках устройства (cfg.dlv)');
  // 8. телефон: таблица прокручивается внутри блока, страница вбок не едет
  await P.setViewportSize({ width: 390, height: 800 }); await P.waitForTimeout(150);
  ok(await P.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0, 'телефон 390 px: страница вбок не прокручивается');
  // 9. подключение к общей базе: объекты — из справочника, цена в точке — цена продажи блюда для объекта
  const gs = await startGas(); vm.runInContext('setup()', gs.gas.ctx);
  const post = b => JSON.parse(gs.gas.post(Object.assign({ rid: 'rid-' + Math.random().toString(36).slice(2) + '-abcdef', by: 'Технолог' }, b)).text);
  const pt = {}; for (const n of ['ВОКБ', 'МедАк']) { const r = post({ op: 'dirput', code: 'adm-5678', kind: 'pt', j: { name: n, region: 'main', active: true } }); pt[n] = r.item.id; }
  const L = await (await br.newContext({ viewport: { width: 1400, height: 1000 } })).newPage(); L.on('pageerror', e => errs.push('L: ' + e.message)); await L.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await L.goto('file://' + path.resolve(SRC)); await L.evaluate(() => { localStorage.clear(); localStorage.setItem('kbzhu:tab', 'sync'); localStorage.setItem('kbzhu:whatsnew', '999'); }); await L.reload(); await L.waitForSelector('#syConn');
  await L.fill('#sy-url', gs.url); await L.fill('#sy-name', 'Технолог'); await L.fill('#sy-code', 'adm-5678'); await L.click('[data-act="syConnect"]');
  await L.waitForFunction(() => { const e = document.querySelector('#sym-conn'); return e && !e.hidden && /Подключено/.test(e.textContent); }, null, { timeout: 30000 });
  await L.evaluate(d => { const S = kbzhuSpec.S; S.dr.ld = false; Object.assign(S.ings, { i_b1: d.ings.i_b1 }); S.recipes.r_b1 = Object.assign({}, d.recipes.r_b1, { rows: d.recipes.r_b1.rows.map(x => Object.assign({ rid: 'x1' }, x)) }); S.tab = 'menu'; kbzhuC1.render(); }, DATA);
  await L.waitForSelector('#dlvBox'); await L.evaluate(() => { document.querySelector('#dlvBox').open = true; });
  await L.waitForSelector('#dlvBox select[data-act="dlvObj"]', { timeout: 20000 });
  const opts = await L.$$eval('#dlvBox select[data-act="dlvObj"] option', o => o.map(x => x.textContent));
  ok(JSON.stringify(opts.sort()) === JSON.stringify(['ВОКБ', 'МедАк']) && !(await L.$('#dlvBox input[data-k="name"]')), 'общая база: справочник подгрузился сам, объекты региона — ВОКБ и МедАк, «своего» объекта нет — ' + opts.join(', '));
  await L.selectOption('#dlvBox select[data-act="dlvObj"]', pt['ВОКБ']); await L.waitForTimeout(80);
  if (await L.$('#dlvBox [data-act="dlvNew"]')) { await L.click('#dlvBox [data-act="dlvNew"]'); await L.waitForTimeout(80); }
  await L.fill('#dlvBox input[data-act="dlvAddQ"]', 'Борщ с курицей 250/10г · ТТК №381'); await L.dispatchEvent('#dlvBox input[data-act="dlvAddQ"]', 'change'); await L.waitForTimeout(80);
  await L.fill('#dlvBox tr[data-rid="r_b1"] input[data-act="dlvP"]', '99'); await L.dispatchEvent('#dlvBox tr[data-rid="r_b1"] input[data-act="dlvP"]', 'change'); await L.waitForTimeout(80);
  const sell = await L.evaluate(id => (kbzhuSpec.S.recipes.r_b1.sell || {})['main:' + id], pt['ВОКБ']);
  ok(sell === 99 && await L.evaluate(id => kbzhuDlv.key() === 'main|' + id, pt['ВОКБ']), 'цена в точке записана как цена продажи блюда для объекта ВОКБ (sell main:<ВОКБ>) = 99');
  await L.selectOption('#dlvBox select[data-act="dlvObj"]', pt['МедАк']); await L.waitForTimeout(100);
  ok(/Для этого объекта доставка ещё не настроена/.test(await L.evaluate(() => document.querySelector('#dlvBox').textContent)), 'у МедАк своя настройка: пока не настроена');
  gs.close();
  ok(errs.length === 0, 'ошибок на странице нет' + (errs.length ? ': ' + errs.join('; ') : ''));
  console.log(fail ? 'PWDLV FAIL ' + fail : 'PWDLV OK'); await br.close(); process.exit(fail ? 1 : 0);
})();
