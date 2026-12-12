/* v111.1: «Доставка в буфеты» (кухня — объект из справочника, буфеты — текст, цены одни на все буфеты) — отчёт «откуда цена» (ТЗ_доставка_111_1, §11). Числа — из листа «Доставка» таблицы «Матрица,сс»:
   ставка 111,20 ₽/кг (14 300 / 128,6), наценка кухни 15 %.
   Борщ постный 13,99 + 27,80 = 41,79 → 48,06, установленная 44,98, запас +3,19, розница 75 → маржа буфета 30,02 (40,0 %);
   Тыква запечённая 48,57 + 16,68 = 65,25, установленная 107,49, запас +42,24, розница 85 → маржа буфета −22,49 (−26,5 %), наценка −20,92 %;
   ниже полной: Бургер −4,03, Отбивная −0,05, Сосиска −1,96, Яичница −1,22 — всего 4, недобор −7,26. */
const { chromium } = require(process.env.PW_MODULE || 'playwright'); const path = require('path'), vm = require('vm'), fs = require('fs'), os = require('os'), cp = require('child_process');
const { startGas } = require('./sync/gasserver');
const SRC = process.argv[2] || 'kbzhu.html';
const I = (name, price) => ({ name, p: 1, f: 1, c: 1, kind: 'table', source: '', price, priceUnit: 'kg', prices: { main: { price, unit: 'kg', packG: 1000 } } });
const R = (name, out, ing, extra) => Object.assign({ name, output: out, rows: [{ ing, net: 100, share: 100, gross: 100 }], ref: { label: '', p: null, f: null, c: null, kcal: null }, ttk: {} }, extra || {});
const DS_OK = { main: { g: 'ООО Кредо', n: 'ЕАЭС N RU Д-RU.1', v: '2030-12-31' } }, dsOk = () => JSON.parse(JSON.stringify(DS_OK)), DS_OLD = { main: { g: 'ООО Кредо', n: 'ЕАЭС N RU Д-RU.2', v: '2025-01-01' } };
const DATA = {
  ings: { i_b: I('Набор борщ постный', 139.9), i_t: I('Тыква', 485.7), i_bg: I('Набор бургер', 1056.7), i_o: I('Свинина отбивная', 709.9), i_s: I('Сосиска', 291.6), i_e: I('Яйцо', 188.8), i_g: I('Гречка', 59), i_v: I('Салат набор', 100) },
  recipes: {
    r_b: R('Борщ постный 250 г', 250, 'i_b', { ttk: { num: '28' }, ds: dsOk() }),
    r_t: R('Тыква запечённая', 150, 'i_t', { ds: dsOk() }),
    r_bg: R('Бургер', 300, 'i_bg', { ds: dsOk() }),
    r_o: R('Отбивная №13', 100, 'i_o', { ds: dsOk() }),
    r_s: R('Сосиска', 100, 'i_s', { ds: dsOk() }),
    r_e: R('Яичница', 90, 'i_e', { ds: dsOk() }),
    r_n: R('Котлета без ДС', 100, 'i_g'),
    r_g: R('Гречка отварная 150 г', 150, 'i_g', { ds: dsOk() }),
    r_v: R('Салат витаминный', 150, 'i_v', { ds: DS_OLD })
  }, cfg: {}
};
const SETP = { r_b: '44,98', r_t: '107,49', r_bg: '135', r_o: '82,06', r_s: '38,32', r_e: '27,67' };
(async () => {
  const br = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, args: ['--no-sandbox'] });
  const errs = []; let fail = 0; const ok = (c, m) => { console.log((c ? 'ok  ' : 'FAIL') + ' ' + m); if (!c) fail++; };
  const ctx = await br.newContext({ viewport: { width: 1400, height: 1000 } });
  const P = await ctx.newPage(); P.on('pageerror', e => errs.push(e.message)); await P.route(/^https?:/, r => r.abort());
  await P.goto('file://' + path.resolve(SRC)); await P.evaluate(d => { localStorage.clear(); localStorage.setItem('kbzhu:v1', JSON.stringify(d)); localStorage.setItem('kbzhu:tab', 'menu'); localStorage.setItem('kbzhu:whatsnew', '999'); }, DATA);
  await P.reload(); await P.waitForSelector('#dlvBox');
  const T = s => P.evaluate(s => { const e = document.querySelector(s); return e ? e.innerText.replace(/\s+/g, ' ').trim() : ''; }, s);
  const set = async (sel, v) => { if (await P.$eval(sel, e => e.tagName) === 'SELECT') await P.selectOption(sel, String(v)); else await P.fill(sel, String(v)); await P.dispatchEvent(sel, 'change'); await P.waitForTimeout(70); };
  const click = async sel => { await P.click(sel); await P.waitForTimeout(70); };
  const rowT = id => P.evaluate(id => { const r = document.querySelector('#dlvBox .dlvr[data-rid="' + id + '"]'); if (!r) return null; const c = r.cloneNode(true); c.querySelectorAll('input').forEach((x, i) => { x.replaceWith('[' + r.querySelectorAll('input')[i].value + ']'); }); c.querySelectorAll('button').forEach(b => b.remove()); return c.textContent.replace(/\s+/g, ' ').trim(); }, id);
  const repaint = () => P.evaluate(() => { const d = document.querySelector('#dlvBox'); d.open = false; }).then(() => P.evaluate(() => { document.querySelector('#dlvBox').open = true; })).then(() => P.waitForTimeout(120));
  // 0. миграция настройки 111: коэффициент 1,15 → наценка 15 %, факт → установленная, статьи и вес → ставка
  const mig = await P.evaluate(() => kbzhuDlv.norm({ pts: { 'main|own': { name: 'ВОКБ', k: 1.15, kg: 128.6, costs: [{ n: 'Труд', v: 14300 }], items: ['r_b'], fact: { r_b: 48.06 }, factAt: 1 } } }).pts['main|own']);
  ok(mig.mk === 15 && mig.setp.r_b === 48.06 && mig.rate === 111.2 && mig.chk.kg === 128.6 && mig.items.length === 1, 'настройка из 111 переносится: наценка 15 %, «факт» → установленная, ставка 111,20 из статей');
  // 1. настройка объекта, ставка не задана
  await P.evaluate(() => { document.querySelector('#dlvBox').open = true; }); await P.waitForSelector('#dlvBox [data-act="dlvNew"]');
  await set('#dlvBox input[data-k="name"]', 'ВОКБ'); await P.waitForSelector('#dlvBox input[data-k="rate"]');
  await set('#dlvBox input[data-k="sp"]', 'буфет главного корпуса, буфет поликлиники');
  ok(/Ставка не задана/.test(await T('#dlvBox .dlvrate')), 'ставка не задана — так и написано');
  ok(await P.$eval('#dlvBox select[data-act="dlvMode"]', e => e.value) === 'ds', 'ДС 1. новая кухня — по умолчанию «Только с ДС»');
  for (const q of ['Борщ постный 250 г · ТТК №28', 'Тыква запечённая', 'Бургер', 'Отбивная №13', 'Сосиска', 'Яичница']) await set('#dlvBox input[data-act="dlvAddQ"]', q);
  ok(/несырьевые не считаются: не задана ставка/.test(await rowT('r_b')) && /установленная \[\]/.test(await rowT('r_b')), 'без ставки: в строке «не задана ставка», установленная пустая');
  // 7. ставка с датой
  await set('#dlvBox input[data-k="rate"]', '111,2');
  const today = await P.evaluate(() => { const d = new Date(); return ('0' + d.getDate()).slice(-2) + '.' + ('0' + (d.getMonth() + 1)).slice(-2) + '.' + d.getFullYear(); });
  ok(new RegExp('Ставка 111,20 ₽/кг поставлена ' + today.replace(/\./g, '\\.')).test(await T('#dlvBox .dlvrate')) && !/не менялась/.test(await T('#dlvBox .dlvrate')), 'ставка 111,20 с датой ' + today + ', напоминания нет');
  // 1. борщ: полная 41,79 → предлагаемая 48,06; установленная 44,98 → запас +3,19; розница 75 → маржа буфета 30,02 (40,0 %)
  let b = await rowT('r_b');
  ok(/^Борщ постный 250 г · ТТК 28/.test(b) && /сс 13,99 \+ несырьевые 27,80 \(111,20 × 0,25\) = полная 41,79 → предлагаемая 48,06 \(\+15 %\)/.test(b), 'Борщ: сс 13,99 + несырьевые 27,80 (111,20 × 0,25) = полная 41,79 → предлагаемая 48,06 (+15 %)');
  for (const id in SETP) await set('#dlvBox .dlvr[data-rid="' + id + '"] input[data-act="dlvSet"]', SETP[id]);
  await set('#dlvBox .dlvr[data-rid="r_b"] input[data-act="dlvRet"]', '75'); await set('#dlvBox .dlvr[data-rid="r_t"] input[data-act="dlvRet"]', '85');
  b = await rowT('r_b');
  ok(/установленная \[44,98\] · запас \+3,19 · розница \[75\] · маржа буфета \+30,02 \(40,0 %\), наценка буфета 66,74 %/.test(b), 'Борщ: установленная 44,98, запас +3,19, маржа буфета 30,02 (40,0 %), наценка буфета 66,74 % (в листе 66,75 — там установленная не округлена) — ' + b.slice(b.indexOf('установленная')));
  // 2. тыква: минус маржи буфета виден
  const t = await rowT('r_t');
  ok(/полная 65,25/.test(t) && /установленная \[107,49\] · запас \+42,24/.test(t) && /маржа буфета −22,49 \(−26,5 %\), наценка буфета −20,92 %/.test(t), 'Тыква: полная 65,25, установленная 107,49, запас +42,24, маржа буфета −22,49 (−26,5 %), наценка −20,92 %');
  // 3. бургер: запас −4,03, красная пометка
  const bg = await rowT('r_bg');
  ok(/полная 139,03/.test(bg) && /запас −4,03/.test(bg) && /Отдаём ниже полной себестоимости на 4,03 ₽/.test(bg) && await P.$eval('#dlvBox .dlvr[data-rid="r_bg"]', e => e.classList.contains('neg') && getComputedStyle(e.querySelector('.dlvwarn')).color === 'rgb(204, 34, 34)'), 'Бургер: полная 139,03, установленная 135,00 → запас −4,03, красная пометка');
  // 4. итоги: 4 блюда, −7,26
  const tot = await T('#dlvBox .dlvtot');
  ok(/Ниже полной себестоимости 4 блюда, недобор −7,26 ₽/.test(tot) && /Бургер −4,03/.test(tot) && /Отбивная №13 −0,05/.test(tot) && /Сосиска −1,96/.test(tot) && /Яичница −1,22/.test(tot), 'итоги: ниже полной — 4 блюда, недобор −7,26 ₽ — ' + tot);
  ok(/Полная себестоимость, сумма по порции 397,35 ₽ \(6 блюд\)/.test(tot) && /Выручка по установленным ценам, сумма по порции 435,52 ₽ \(6 блюд\)/.test(tot) && /Без установленной цены нет/.test(tot) && /Маржа буфета \(где заданы розница и установленная\) в среднем 6,8 %, сумма по порции \+7,53 ₽ \(2 блюда\)/.test(tot), 'итоги: полная 397,35, выручка 435,52, без установленной — нет, маржа буфета только по 2 блюдам с розницей — '+tot);
  // 5. установленная — из предлагаемой кнопкой и не пересчитывается при смене наценки
  await set('#dlvBox .dlvr[data-rid="r_e"] input[data-act="dlvSet"]', '');
  ok(/Без установленной цены 1 блюдо/.test(await T('#dlvBox .dlvtot')), 'установленная стёрта у «Яичница» — в итогах «без установленной цены: 1»');
  await click('#dlvBox .dlvr[data-rid="r_e"] [data-act="dlvSetOffer"]');
  ok(/установленная \[33,22\] · запас \+4,33/.test(await rowT('r_e')), 'кнопка «← предлагаемая»: установленная = 33,22 (28,89 × 1,15), запас +4,33');
  await set('#dlvBox .dlvr[data-rid="r_s"] input[data-act="dlvSet"]', ''); await click('#dlvBox [data-act="dlvFillSet"]');
  ok(/установленная \[46,32\]/.test(await rowT('r_s')) && /установленная \[44,98\]/.test(await rowT('r_b')), '«Заполнить пустые»: заполнена только пустая (Сосиска 46,32), Борщ 44,98 не тронут');
  await set('#dlvBox input[data-k="mk"]', '20');
  b = await rowT('r_b'); const e2 = await rowT('r_e');
  ok(/предлагаемая 50,15 \(\+20 %\)/.test(b) && /установленная \[44,98\]/.test(b) && /предлагаемая 34,67/.test(e2) && /установленная \[33,22\]/.test(e2), 'наценка 20 %: предлагаемая пересчиталась (Борщ 50,15, Яичница 34,67), установленные остались 44,98 и 33,22');
  // 6. ставка 120 → несырьевые, полная, предлагаемая пересчитаны; установленная — нет
  await set('#dlvBox input[data-k="rate"]', '120');
  b = await rowT('r_b');
  ok(/несырьевые 30,00 \(120,00 × 0,25\) = полная 43,99 → предлагаемая 52,79 \(\+20 %\)/.test(b) && /установленная \[44,98\] · запас \+0,99/.test(b), 'ставка 120: несырьевые 30,00, полная 43,99, предлагаемая 52,79; установленная 44,98, запас +0,99');
  await set('#dlvBox input[data-k="rate"]', '111,2'); await set('#dlvBox input[data-k="mk"]', '15');
  // 7. через 45 дней — напоминание
  await P.evaluate(() => { const p = kbzhuDlv.pt(false); p.rateAt = Date.now() - 46 * 864e5; }); await repaint();
  ok(/Ставка не менялась с \d\d\.\d\d\.\d{4} — 46 дней/.test(await T('#dlvBox .dlvrate')), 'ставка поставлена 46 дней назад — напоминание «не менялась с …»');
  await P.evaluate(() => { const p = kbzhuDlv.pt(false); p.rateAt = Date.now() - 44 * 864e5; }); await repaint();
  ok(!/не менялась/.test(await T('#dlvBox .dlvrate')), '44 дня — напоминания нет');
  // 8. проверка ставки по статьям
  await P.evaluate(() => { document.querySelector('#dlvSet').open = true; }); await P.waitForTimeout(60);
  ok((await P.$$('#dlvBox input[data-act="dlvC"][data-k="n"]')).length === 7, 'в проверке — 7 статей, как в листе');
  const cIn = i => '#dlvBox input[data-act="dlvC"][data-i="' + i + '"][data-k="v"]';
  await set(cIn(0), '10300'); await set(cIn(1), '3000'); await set(cIn(4), '1000'); await set('#dlvBox input[data-k="kg"]', '128,6');
  ok(/По статьям: 14 300,00 ₽ ÷ 128,6 кг = 111,20 ₽\/кг — совпадает с вашей ставкой 111,20/.test(await T('#dlvBox .dlvchk')), 'статьи 14 300, вес 128,6 → «совпадает, 111,20»');
  await set(cIn(6), '2400');
  ok(/По статьям вышло бы 129,86 ₽\/кг, ваша ставка 111,20 — расходится/.test(await T('#dlvBox .dlvchk')), 'статьи 16 700 → «по статьям вышло бы 129,86, ваша ставка 111,20 — расходится» — ' + await T('#dlvBox .dlvchk'));
  ok(/полная 41,79/.test(await rowT('r_b')), 'проверка ставку не меняет: Борщ по-прежнему полная 41,79');
  await click('#dlvBox [data-act="dlvUseChk"]');
  ok(/Ставка 129,86 ₽\/кг поставлена/.test(await T('#dlvBox .dlvrate')) && /совпадает/.test(await T('#dlvBox .dlvchk')), 'кнопка «Поставить 129,86» — ставка принята, теперь совпадает');
  await set('#dlvBox input[data-k="rate"]', '111,2');
  // 9. «только с ДС»: без отметки и с истёкшей — нет
  ok(/Добавить по ДС \(1\)/.test(await T('#dlvBox [data-act="dlvAddDs"]')), 'кнопка «Добавить по ДС (1)»: истёкшая декларация и блюда без ДС не считаются');
  await click('#dlvBox [data-act="dlvAddDs"]');
  ok(!!(await rowT('r_g')) && !(await rowT('r_v')) && /· ДС/.test(await rowT('r_g')), 'добавлена только «Гречка отварная 150 г» с пометкой ДС');
  // «Из чего сс»
  await click('#dlvBox .dlvr[data-rid="r_b"] [data-act="dlvWhy"]');
  ok(/Набор борщ постный 100 139,90 13,99 Итого сырьё 13,99/.test(await T('#dlvBox .dlvr[data-rid="r_b"] .dlvcomp')), '«Из чего сс»: строки сырья карты — 100 г × 139,90 = 13,99 — '+await T('#dlvBox .dlvr[data-rid="r_b"] .dlvcomp'));

  // --- 111.2: режим ДС ---
  const tot2 = () => T('#dlvBox .dlvtot'), excl = () => T('#dlvBox .dlvexcl summary');
  const exp = async (id, v) => { await P.evaluate(([id, v]) => { kbzhuSpec.S.recipes[id].ds.main.v = v; }, [id, v]); await repaint(); };
  // 2. блюдо без отметки ДС — не в списке и не в итогах
  await set('#dlvBox input[data-act="dlvAddQ"]', 'Котлета без ДС');
  await P.evaluate(() => { document.querySelector('#dlvExcl').open = true; }); await P.waitForTimeout(60);
  ok(!(await rowT('r_n')) && /^Блюд в отчёте 7/.test(await tot2()) && /Полная себестоимость, сумма по порции 419,93 ₽ \(7 блюд\)/.test(await tot2()) && (await excl()) === 'Исключены по ДС: 1' && /Котлета без ДС — нет отметки ДС/.test(await T('#dlvBox .dlvexcl')), 'ДС 2. «Только с ДС»: «Котлета без ДС» не в списке и не в итогах (7 блюд, 419,93), строка «Исключены по ДС: 1 — нет отметки ДС»');
  await click('#dlvBox .dlvexcl li[data-rid="r_n"] [data-act="dlvDel"]');
  ok(!(await P.$('#dlvBox .dlvexcl')), 'исключённое блюдо убрано из списка кнопкой ×, строки «Исключены» нет');
  // 3. декларация истекла → при открытии блюдо исчезло, итоги пересчитаны
  await exp('r_o', '2026-11-30');
  let t3 = await tot2();
  ok(!(await rowT('r_o')) && (await excl()) === 'Исключены по ДС: 1' && /Отбивная №13 — ДС действовала до 30\.11\.2026/.test(await T('#dlvBox .dlvexcl')), 'ДС 3. срок ДС «Отбивная №13» в прошлом: при открытии исключена, «Исключены по ДС: 1 — ДС действовала до 30.11.2026»');
  ok(/^Блюд в отчёте 6/.test(t3) && /сумма по порции 337,82 ₽ \(6 блюд\)/.test(t3) && /установленным ценам, сумма по порции 367,01 ₽ \(5 блюд\)/.test(t3) && /Ниже полной себестоимости 1 блюдо, недобор −4,03 ₽/.test(t3) && !/Без действующей ДС/.test(t3), 'ДС 8. итоги без неё: 6 блюд, полная 337,82, выручка 367,01 (5 с установленной), недобор 1 блюдо −4,03 — ' + t3);
  // 4. вернули дату
  await exp('r_o', '2030-12-31');
  ok(!!(await rowT('r_o')) && !(await P.$('#dlvBox .dlvexcl')) && /^Блюд в отчёте 7/.test(await tot2()) && /2 блюда, недобор −4,08 ₽/.test(await tot2()), 'ДС 4. дату вернули: блюдо вернулось, строки «Исключены» нет, итоги снова 7 блюд, недобор −4,08');
  // 5. «Все блюда»: истёкшая видна с пометкой
  await exp('r_o', '2026-11-30');
  await set('#dlvBox select[data-act="dlvMode"]', 'all');
  const o5 = await rowT('r_o'); t3 = await tot2();
  ok(/^Отбивная №13 · ДС истекла 30\.11\.2026/.test(o5) && await P.$eval('#dlvBox .dlvr[data-rid="r_o"] .dlvnods', e => getComputedStyle(e).color === 'rgb(204, 34, 34)') && !(await P.$('#dlvBox .dlvexcl')) && /Без действующей ДС 1 из 7/.test(t3), 'ДС 5. «Все блюда»: «Отбивная №13 · ДС истекла 30.11.2026» красным, в итогах «Без действующей ДС: 1 из 7»');
  ok(/^Блюд в отчёте 7/.test(t3) && /сумма по порции 419,93 ₽ \(7 блюд\)/.test(t3) && /449,07 ₽ \(6 блюд\)/.test(t3) && /2 блюда, недобор −4,08 ₽/.test(t3), 'ДС 8. итоги после смены режима: 7 блюд, полная 419,93, выручка 449,07, недобор −4,08');
  ok(/Добавить все \(2\)/.test(await T('#dlvBox [data-act="dlvAddDs"]')), '«Все блюда»: кнопка «Добавить все (2)» без фильтра по ДС — Котлета без ДС и Салат с истёкшей ДС — ' + await T('#dlvBox [data-act="dlvAddDs"]') + ')');
  await P.evaluate(() => { kbzhuSpec.S.recipes.r_bg.ds = null; }); await repaint();
  ok(/^Бургер · без ДС/.test(await rowT('r_bg')) && /Без действующей ДС 2 из 7/.test(await tot2()), '«Все блюда»: блюдо без отметки — «без ДС», в итогах 2 из 7');
  await P.evaluate(() => { kbzhuSpec.S.recipes.r_bg.ds = { main: { g: 'ООО Кредо', n: 'ЕАЭС N RU Д-RU.1', v: '2030-12-31' } }; }); await repaint();
  // 6. обратно «Только с ДС»
  await set('#dlvBox select[data-act="dlvMode"]', 'ds');
  ok(!(await rowT('r_o')) && (await excl()) === 'Исключены по ДС: 1' && /^Блюд в отчёте 6/.test(await tot2()), 'ДС 6. снова «Только с ДС»: «Отбивная №13» исключена');
  // 9. печать: режим в шапке, исключённых нет
  let ph = await P.evaluate(() => kbzhuDlv.printHtml());
  ok(/Режим: только с ДС/.test(ph) && !/Отбивная №13/.test(ph) && /Борщ постный 250 г/.test(ph), 'ДС 9. печать: «Режим: только с ДС» в шапке, «Отбивная №13» в печати нет');
  await set('#dlvBox select[data-act="dlvMode"]', 'all'); ph = await P.evaluate(() => kbzhuDlv.printHtml());
  ok(/Режим: все блюда/.test(ph) && /Отбивная №13<\/b> · <span[^>]*>ДС истекла 30\.11\.2026/.test(ph) && /Без действующей ДС/.test(ph), 'печать в режиме «Все блюда»: «Режим: все блюда», пометка «ДС истекла», строка в итогах');
  await set('#dlvBox select[data-act="dlvMode"]', 'ds'); await exp('r_o', '2030-12-31');
  // 10. контроль расчёта
  ok(/полная 41,79 → предлагаемая 48,06/.test(await rowT('r_b')) && /запас \+3,19/.test(await rowT('r_b')) && /запас −4,03/.test(await rowT('r_bg')), 'ДС 10. контроль: Борщ 41,79 / 48,06 / +3,19, Бургер −4,03 — расчёт не изменился');
  // группировка и сохранение после перезагрузки
  await P.waitForTimeout(1200); await P.reload(); await P.waitForSelector('#dlvBox');
  await P.evaluate(() => { document.querySelector('#dlvBox').open = true; }); await P.waitForSelector('#dlvBox .dlvr');
  ok(/установленная \[44,98\] · запас \+3,19 · розница \[75\]/.test(await rowT('r_b')) && /Ставка 111,20/.test(await T('#dlvBox .dlvrate')) && (await P.$$('#dlvBox .dlvr')).length === 7, 'после перезагрузки: ставка, 7 блюд, установленные и розница на месте');
  ok(await P.evaluate(() => { const d = JSON.parse(localStorage.getItem('kbzhu:v1')); const p = d.cfg && d.cfg.dlv && d.cfg.dlv.pts['main|own']; return !!(p && p.setp.r_b === 44.98 && p.pp.r_b === 75 && p.rate === 111.2) && !Object.keys(localStorage).some(k => /deliv|dlv/i.test(k)); }), 'хранится в существующей конфигурации (cfg.dlv), отдельного ключа нет');
  if (process.env.DLV_SHOT) { await (await P.$('#dlvBox')).screenshot({ path: process.env.DLV_SHOT + '-1400.png' }); await P.setViewportSize({ width: 390, height: 800 }); await P.waitForTimeout(150); await (await P.$('#dlvBox')).screenshot({ path: process.env.DLV_SHOT + '-390.png' }); await P.setViewportSize({ width: 1400, height: 1000 }); }
  // 10. удалённая карта — в конце, «карта не найдена»
  await P.evaluate(() => { delete kbzhuSpec.S.recipes.r_s; }); await repaint();
  const last = await P.$$eval('#dlvBox .dlvr', a => a[a.length - 1].getAttribute('data-rid'));
  ok(last === 'r_s' && /Сосиска · карта не найдена/.test(await rowT('r_s')) && /Блюд в отчёте 6 \(и 1 без карты\)/.test(await T('#dlvBox .dlvtot')), 'удалённая карта «Сосиска» — в конце списка с пометкой «карта не найдена», в итогах учтена отдельно');
  // телефон 390 px
  await P.setViewportSize({ width: 390, height: 800 }); await P.waitForTimeout(150);
  ok(await P.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0, 'телефон 390 px: страница вбок не прокручивается — '+await P.evaluate(() => [...document.querySelectorAll('#dlvBox *')].filter(e => e.getBoundingClientRect().right > innerWidth + 1).slice(0, 4).map(e => e.tagName + '.' + e.className + ':' + Math.round(e.getBoundingClientRect().right)).join(' ')));
  await P.setViewportSize({ width: 1400, height: 1000 });
  // 11. печать А4: три блока, шапка на каждой странице
  await P.evaluate(() => { for (let i = 0; i < 40; i++) { const id = 'r_x' + i; kbzhuSpec.S.recipes[id] = Object.assign(JSON.parse(JSON.stringify(kbzhuSpec.S.recipes.r_t)), { name: 'Блюдо для печати ' + i }); kbzhuDlv.pt(false).items.push(id); } window.print = () => { window.__printed = 1; }; });
  await repaint(); await click('#dlvBox [data-act="dlvPrint"]');
  const pr = await P.evaluate(() => { const r = document.querySelector('#dlvPrintRoot'); return { printed: window.__printed, cls: document.body.classList.contains('dlv-printing'), h2: [...r.querySelectorAll('h2')].map(x => x.textContent), head: r.querySelector('thead .dlvp-head').textContent, inputs: r.querySelectorAll('input,button').length }; });
  ok(pr.printed === 1 && pr.cls && JSON.stringify(pr.h2) === JSON.stringify(['1. Ставка несырьевых затрат', '2. Блюда — откуда цена', '3. Итоги']) && pr.inputs === 0 && /Доставка из кухни «ВОКБ» в буфеты: буфет главного корпуса, буфет поликлиники/.test(pr.head), 'печать: три блока по порядку, шапка: кухня и буфеты, без полей ввода — ' + pr.head);
  await P.emulateMedia({ media: 'print' });
  const vis = await P.evaluate(() => ({ root: getComputedStyle(document.querySelector('#dlvPrintRoot')).display, app: [...document.body.children].filter(e => e.id !== 'dlvPrintRoot' && !/SCRIPT|STYLE/.test(e.tagName)).every(e => getComputedStyle(e).display === 'none') }));
  ok(vis.root === 'block' && vis.app, 'при печати виден только отчёт');
  const pdfPath = path.join(os.tmpdir(), 'pwdeliv-' + process.pid + '.pdf'); await P.pdf({ path: pdfPath, format: 'A4', preferCSSPageSize: true });
  await P.emulateMedia({ media: 'screen' });
  let pages = [], w = 0, h = 0;
  try { pages = cp.execFileSync('pdftotext', ['-layout', pdfPath, '-'], { encoding: 'utf8' }).split('\f').filter(s => s.trim()); const inf = cp.execFileSync('pdfinfo', [pdfPath], { encoding: 'utf8' }); const m = inf.match(/Page size:\s+([\d.]+) x ([\d.]+)/); if (m) { w = +m[1]; h = +m[2]; } } catch (e) { errs.push('pdf: ' + e.message); }
  ok(pages.length >= 2 && pages.every(s => /Доставка из кухни «ВОКБ» в буфеты/.test(s)) && Math.abs(w - 595) < 3 && Math.abs(h - 842) < 3, 'PDF: А4 книжная (' + w + '×' + h + ' pt), страниц ' + pages.length + ', шапка с кухней на каждой');
  ok(pages.length && /Отдаём ниже полной себестоимости на 4,03/.test(pages.join('\n')) && /2 блюда, недобор −4,08 ₽/.test(pages.join('\n').replace(/\s+/g, ' ')), 'PDF: пометка «отдаём ниже полной…» и итог недобора есть в печати (после правок выше ниже полной остались Бургер и Отбивная: −4,08)');
  if (process.env.DLV_PDFDUMP) fs.copyFileSync(pdfPath, process.env.DLV_PDFDUMP); try { fs.unlinkSync(pdfPath); } catch (e) {}
  await P.evaluate(() => { window.dispatchEvent(new Event('afterprint')); });
  ok(!(await P.evaluate(() => document.body.classList.contains('dlv-printing'))), 'после печати экран возвращается');
  // подключение к общей базе: точки — существующие объекты; розница — цена продажи блюда для объекта; удалённый объект — с пометкой
  const gs = await startGas(); vm.runInContext('setup()', gs.gas.ctx);
  const post = b => JSON.parse(gs.gas.post(Object.assign({ rid: 'rid-' + Math.random().toString(36).slice(2) + '-abcdef', by: 'Технолог' }, b)).text);
  const pt = {}; for (const n of ['ВОКБ', 'МедАк']) { const r = post({ op: 'dirput', code: 'adm-5678', kind: 'pt', j: { name: n, region: 'main', active: true } }); pt[n] = r.item.id; }
  const L = await (await br.newContext({ viewport: { width: 1400, height: 1000 } })).newPage(); L.on('pageerror', e => errs.push('L: ' + e.message)); await L.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await L.goto('file://' + path.resolve(SRC)); await L.evaluate(() => { localStorage.clear(); localStorage.setItem('kbzhu:tab', 'sync'); localStorage.setItem('kbzhu:whatsnew', '999'); }); await L.reload(); await L.waitForSelector('#syConn');
  await L.fill('#sy-url', gs.url); await L.fill('#sy-name', 'Технолог'); await L.fill('#sy-code', 'adm-5678'); await L.click('[data-act="syConnect"]');
  await L.waitForFunction(() => { const e = document.querySelector('#sym-conn'); return e && !e.hidden && /Подключено/.test(e.textContent); }, null, { timeout: 30000 });
  await L.evaluate(d => { const S = kbzhuSpec.S; S.dr.ld = false; Object.assign(S.ings, { i_b: d.ings.i_b, i_bv: Object.assign({}, d.ings.i_b, { name: 'Набор борщ постный ВОКБ', price: 159.9, prices: { main: { price: 159.9, unit: 'kg', packG: 1000 } } }) }); S.recipes.r_b = Object.assign({}, d.recipes.r_b, { rows: d.recipes.r_b.rows.map(x => Object.assign({ rid: 'x1' }, x)) }); S.tab = 'menu'; kbzhuC1.render(); }, DATA);
  await L.waitForSelector('#dlvBox'); await L.evaluate(() => { document.querySelector('#dlvBox').open = true; });
  await L.waitForSelector('#dlvBox select[data-act="dlvObj"]', { timeout: 20000 });
  const opts = await L.$$eval('#dlvBox select[data-act="dlvObj"] option', o => o.map(x => x.textContent));
  ok(JSON.stringify(opts.sort()) === JSON.stringify(['ВОКБ', 'МедАк']) && !(await L.$('#dlvBox input[data-k="name"]')) && /Кухня \(точка изготовления\)/.test(await L.evaluate(() => document.querySelector('#dlvBox').innerText)), 'общая база: кухня — объект из справочника (ВОКБ, МедАк), нового справочника нет');
  await L.selectOption('#dlvBox select[data-act="dlvObj"]', pt['ВОКБ']); await L.waitForTimeout(80);
  if (await L.$('#dlvBox [data-act="dlvNew"]')) { await L.click('#dlvBox [data-act="dlvNew"]'); await L.waitForTimeout(80); }
  const lset = async (sel, v) => { if (await L.$eval(sel, e => e.tagName) === 'SELECT') await L.selectOption(sel, v); else await L.fill(sel, v); await L.dispatchEvent(sel, 'change'); await L.waitForTimeout(80); };
  await lset('#dlvBox input[data-act="dlvAddQ"]', 'Борщ постный 250 г · ТТК №28');
  await lset('#dlvBox .dlvr[data-rid="r_b"] input[data-act="dlvRet"]', '75'); await lset('#dlvBox .dlvr[data-rid="r_b"] input[data-act="dlvSet"]', '44,98');
  const sell = await L.evaluate(id => (kbzhuSpec.S.recipes.r_b.sell || {})['main:' + id], pt['ВОКБ']);
  ok(sell === undefined && await L.evaluate(id => kbzhuDlv.key() === 'main|' + id && kbzhuDlv.pt(false).setp.r_b === 44.98 && kbzhuDlv.pt(false).pp.r_b === 75, pt['ВОКБ']), 'розница 75 и установленная 44,98 — в настройке доставки кухни ВОКБ; цена продажи столовой в меню не тронута');
  ok(/сс 13,99 /.test(await L.evaluate(() => document.querySelector('#dlvBox .dlvr[data-rid="r_b"]').innerText)), 'у ВОКБ своей карты нет — себестоимость по общей карте 13,99 — ' + await L.evaluate(() => document.querySelector('#dlvBox .dlvr[data-rid="r_b"]').innerText.replace(/\s+/g, ' ')));
  await L.evaluate(id => { const S = kbzhuSpec.S; S.recipes.r_bv = Object.assign(JSON.parse(JSON.stringify(S.recipes.r_b)), { name: 'Борщ постный 250 г · объект ВОКБ', reg: 'main', pt: id, rows: [{ rid: 'x2', ing: 'i_bv', net: 100, share: 100, gross: 100 }] }); delete S.recipes.r_bv.sell; }, pt['ВОКБ']);
  await L.evaluate(() => { const d = document.querySelector('#dlvBox'); d.open = false; }); await L.evaluate(() => { document.querySelector('#dlvBox').open = true; }); await L.waitForTimeout(150);
  const bv = await L.evaluate(() => document.querySelector('#dlvBox .dlvr[data-rid="r_b"]').innerText.replace(/\s+/g, ' '));
  ok(/считается по карте кухни/.test(bv) && /сс 15,99 /.test(bv) && /установленная/.test(bv) && await L.evaluate(() => kbzhuDlv.pt(false).setp.r_b === 44.98), 'появилась карта объекта ВОКБ — себестоимость по ней (15,99), пометка «считается по карте кухни», установленная не потерялась — ' + bv);
  await lset('#dlvBox select[data-act="dlvMode"]', 'all');
  await L.selectOption('#dlvBox select[data-act="dlvObj"]', pt['МедАк']); await L.waitForTimeout(100);
  ok(/Для этой кухни доставка ещё не настроена/.test(await L.evaluate(() => document.querySelector('#dlvBox').textContent)), 'у кухни МедАк своя настройка: пока не настроена');
  await L.click('#dlvBox [data-act="dlvNew"]'); await L.waitForTimeout(100);
  const mMed = await L.$eval('#dlvBox select[data-act="dlvMode"]', e => e.value);
  await L.selectOption('#dlvBox select[data-act="dlvObj"]', pt['ВОКБ']); await L.waitForTimeout(100);
  const mV = await L.$eval('#dlvBox select[data-act="dlvMode"]', e => e.value);
  ok(mMed === 'ds' && mV === 'all' && await L.evaluate(([a, b]) => { const d = kbzhuDlv.db().pts; return d['main|' + a].ds === 'all' && d['main|' + b].ds === 'ds'; }, [pt['ВОКБ'], pt['МедАк']]), 'ДС 7. режим по кухне: у ВОКБ «Все блюда», у МедАка «Только с ДС»');
  await L.selectOption('#dlvBox select[data-act="dlvObj"]', pt['МедАк']); await L.waitForTimeout(100);
  await L.evaluate(id => { const S = kbzhuSpec.S; S.dr.pts = S.dr.pts.filter(p => p.id !== id); S.dlvSel = {}; }, pt['ВОКБ']);
  await L.evaluate(() => { const d = document.querySelector('#dlvBox'); d.open = false; }); await L.evaluate(() => { document.querySelector('#dlvBox').open = true; }); await L.waitForTimeout(150);
  const opts2 = await L.$$eval('#dlvBox select[data-act="dlvObj"] option', o => o.map(x => x.textContent));
  await L.selectOption('#dlvBox select[data-act="dlvObj"]', pt['ВОКБ']); await L.waitForTimeout(100);
  ok(opts2.indexOf('ВОКБ (нет в справочнике)') >= 0 && await L.evaluate(() => kbzhuDlv.pt(false).setp.r_b === 44.98) && /установленная/.test(await L.evaluate(() => document.querySelector('#dlvBox .dlvr[data-rid="r_b"]').textContent)), 'объект удалён из справочника — показан «ВОКБ (нет в справочнике)», цены не потерялись');
  gs.close();
  ok(errs.length === 0, 'ошибок на странице нет' + (errs.length ? ': ' + errs.join('; ') : ''));
  console.log(fail ? 'PWDELIV FAIL ' + fail : 'PWDELIV OK'); await br.close(); process.exit(fail ? 1 : 0);
})();
