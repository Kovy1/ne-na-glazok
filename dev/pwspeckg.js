/* v104: строки сырья в «г» и «кг»: масса — из «Количества», а не из столбца «в кг» (в выгрузках 1С он у части строк в граммах: 0,3 г → 0,3 кг);
   расхождение видно в замечаниях; штуки по-прежнему по «в кг». */
const { chromium } = require(process.env.PW_MODULE || 'playwright');
const path = require('path'), assert = require('assert');
const SRC = process.argv[2] || 'kbzhu.html', errs = [];
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, args: ['--no-sandbox'] });
  const P = await browser.newPage(); P.on('pageerror', e => errs.push(e.message)); await P.route(/^https?:/, r => r.abort()); await P.goto('file://' + path.resolve(SRC));
  const row = (a, n, u, q, kg) => { const r = []; r[0] = a; r[2] = n; r[15] = u; r[17] = q; r[21] = kg; return r; };
  const rows = [row('Список сырья по Спецификации'), row('№ п/п', 'Выходные изделия', 'Ед. изм', 'Количество', 'Количество в кг.'), row('1', 'СО Компот из свежих плодов 200г ТТК №53', 'шт', 1, 0.2), row('Сырье:'),
    row('№ п/п', 'Наименование товара', 'Ед. изм', 'Количество', 'Количество в кг.'), row('1', 'Вишня с/м вес', 'г', 40, 0.04), row('2', 'Кислота лимонная фас 50 г -', 'г', 2, 2), row('3', 'Сахар белый вес', 'кг', 0.01, 0.01), row('4', 'Пакет фасовочный', 'шт', 0.032, 0.00048), row('5', 'Стакан картонный', 'шт', 1, null)];
  const d = await P.evaluate(r => { const o = kbzhuSpec.parse([{ name: 'Лист_1', rows: r }]); return { g: o.dishes[0].rows.map(x => [x.name, x.g]), sk: o.dishes[0].sk.map(x => x.name), fix: o.kgFix, iss: o.issues }; }, rows);
  assert.deepStrictEqual(d.g, [['Вишня с/м вес', 40], ['Кислота лимонная фас 50 г', 2], ['Сахар белый вес', 10], ['Пакет фасовочный', 0.48]], JSON.stringify(d.g));
  assert.deepStrictEqual([d.fix, d.sk.length], [1, 1]); assert.ok(/Кислота лимонная.*2 г, а в столбце «в кг» 2 — взято количество/.test(d.iss.join('|')), d.iss.join('|'));
  console.log('1 OK: лимонная кислота 2 г, а не 2000 г; пакет по «в кг» 0,48 г; стакан без массы — в списке без массы; замечание про столбец');
  assert.deepStrictEqual(errs, []); console.log('PWSPECKG OK'); await browser.close(); process.exit(0);
})().catch(e => { console.error('FAIL', e); process.exit(1); });
