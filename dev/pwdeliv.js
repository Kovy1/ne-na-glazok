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
  await P.goto('file://' + path.resolve(SRC)); await P.evaluate(d => { localStorage.clear(); localStorage.setItem('kbzhu:v1', JSON.stringify(d)); localStorage.setItem('kbzhu:tab', 'dlv'); localStorage.setItem('kbzhu:whatsnew', '999'); }, DATA);
  await P.reload(); await P.waitForSelector('#dlvBox');
  const T = s => P.evaluate(s => { const e = document.querySelector(s); return e ? e.innerText.replace(/\s+/g, ' ').trim() : ''; }, s);
  const set = async (sel, v) => { if (await P.$eval(sel, e => e.tagName) === 'SELECT') await P.selectOption(sel, String(v)); else await P.fill(sel, String(v)); await P.dispatchEvent(sel, 'change'); await P.waitForTimeout(70); };
  const click = async sel => { await P.click(sel); await P.waitForTimeout(70); };
  const ROWT = (pg, id) => pg.evaluate(id => { const r = document.querySelector('#dlvBox .dlvr[data-rid="' + id + '"]'); if (!r) return null;
    const tx = e => { const c = e.cloneNode(true); c.querySelectorAll('button').forEach(b => b.remove()); c.querySelectorAll('small.dlvsub').forEach(x => { x.textContent = ' (' + x.textContent + ')'; }); return c.textContent.replace(/\s+/g, ' ').trim(); };
    const mn = r.querySelector('.mn'), sm = mn.querySelector('small'); let s = mn.querySelector('b').textContent.trim(); const st = sm ? tx(sm).replace(/·\s*$/, '').trim() : ''; if (st) s += ' · ' + st;
    r.querySelectorAll(':scope > [data-c]').forEach(e => { const inp = e.querySelector('input'); s += ' · ' + e.dataset.c + ' ' + (inp ? '[' + inp.value + ']' : tx(e)); if (e.dataset.t) s += ' · ' + e.dataset.t; });
    return s.replace(/\s+/g, ' ').trim(); }, id);
  const rowT = id => ROWT(P, id);
  const repaint = () => P.evaluate(() => kbzhuDlv.paint()).then(() => P.waitForTimeout(120));
  // 0. миграция настройки 111: коэффициент 1,15 → наценка 15 %, факт → установленная, статьи и вес → ставка
  const mig = await P.evaluate(() => kbzhuDlv.norm({ pts: { 'main|own': { name: 'ВОКБ', k: 1.15, kg: 128.6, costs: [{ n: 'Труд', v: 14300 }], items: ['r_b'], fact: { r_b: 48.06 }, factAt: 1 } } }).pts['main|own']);
  ok(mig.mk === 15 && mig.setp.r_b === 48.06 && mig.rate === 111.2 && Object.keys(mig.per).length === 1 && Object.values(mig.per)[0].days.length === 1 && Object.values(mig.per)[0].days[0].w === 128.6 && mig.items.length === 1, 'настройка из 111 переносится: наценка 15 %, «факт» → установленная, ставка 111,20 из статей');
  // 1. настройка объекта, ставка не задана
  await P.waitForSelector('#dlvBox [data-act="dlvNew"]');
  ok(await P.evaluate(() => { const t = document.querySelector('#tabDlv'); return !!t && !t.hidden && t.getAttribute('aria-selected') === 'true' && /Доставка/.test(t.textContent); }), '111.3: отдельный раздел «Доставка» в навигации, открыт');
  await P.evaluate(() => document.querySelector('#tabMenu').click()); await P.waitForTimeout(150);
  ok(await P.evaluate(() => !!document.querySelector('#mList') && !document.querySelector('#dlvBox')), 'на странице «Меню и цены» блока доставки больше нет');
  await P.evaluate(() => document.querySelector('#tabDlv').click()); await P.waitForSelector('#dlvBox [data-act="dlvNew"]');
  await set('#dlvBox input[data-k="name"]', 'ВОКБ'); await P.waitForSelector('#dlvBox input[data-k="rate"]');
  await set('#dlvBox input[data-k="sp"]', 'буфет главного корпуса, буфет поликлиники');
  ok(/Ставка не задана/.test(await T('#dlvBox .dlvrate')), 'ставка не задана — так и написано');
  ok(await P.$eval('#dlvBox select[data-act="dlvMode"]', e => e.value) === 'ds', 'ДС 1. новая кухня — по умолчанию «Только с ДС»');
  for (const q of ['Борщ постный 250 г · ТТК №28', 'Тыква запечённая', 'Бургер', 'Отбивная №13', 'Сосиска', 'Яичница']) await set('#dlvBox input[data-act="dlvAddQ"]', q);
  ok(/несырьевые не считаются: не задана ставка/.test(await rowT('r_b')) && /установленная \[\]/.test(await rowT('r_b')), 'без ставки: в строке «не задана ставка», установленная пустая');
  // 7. ставка с датой
  await set('#dlvBox input[data-k="rate"]', '111,2');
  const today = await P.evaluate(() => { const d = new Date(); return ('0' + d.getDate()).slice(-2) + '.' + ('0' + (d.getMonth() + 1)).slice(-2) + '.' + d.getFullYear(); });
  ok(new RegExp('Ставка 111,20 ₽/кг — введена вручную\\. Поставлена ' + today.replace(/\./g, '\\.')).test(await T('#dlvBox .dlvrate')) && !/не менялась/.test(await T('#dlvBox .dlvrate')), 'ставка 111,20 вписана вручную — так и подписано, с датой ' + today + ', напоминания нет');
  // 1. борщ: полная 41,79 · предлагаемая 48,06; установленная 44,98 → запас +3,19; розница 75 → маржа буфета 30,02 (40,0 %)
  let b = await rowT('r_b');
  ok(/^Борщ постный 250 г · ТТК 28/.test(b) && /сс 13,99 · несырьевые 27,80 \(111,20 × 0,25\) · полная 41,79 · предлагаемая 48,06/.test(b), 'Борщ: сс 13,99 + несырьевые 27,80 (111,20 × 0,25) · полная 41,79 · предлагаемая 48,06 (+15 %)');
  for (const id in SETP) await set('#dlvBox .dlvr[data-rid="' + id + '"] input[data-act="dlvSet"]', SETP[id]);
  await set('#dlvBox .dlvr[data-rid="r_b"] input[data-act="dlvRet"]', '75'); await set('#dlvBox .dlvr[data-rid="r_t"] input[data-act="dlvRet"]', '85');
  b = await rowT('r_b');
  ok(/установленная \[44,98\] · запас \+3,19 · розница \[75\] · маржа буфета \+30,02 \(40,0 %\) · наценка буфета 66,74 %/.test(b), 'Борщ: установленная 44,98, запас +3,19, маржа буфета 30,02 (40,0 %), наценка буфета 66,74 % (в листе 66,75 — там установленная не округлена) — ' + b.slice(b.indexOf('установленная')));
  // 2. тыква: минус маржи буфета виден
  const t = await rowT('r_t');
  ok(/полная 65,25/.test(t) && /установленная \[107,49\] · запас \+42,24/.test(t) && /маржа буфета −22,49 \(−26,5 %\) · наценка буфета −20,92 %/.test(t), 'Тыква: полная 65,25, установленная 107,49, запас +42,24, маржа буфета −22,49 (−26,5 %), наценка −20,92 %');
  // 3. бургер: запас −4,03, красная пометка
  const bg = await rowT('r_bg');
  ok(/полная 139,03/.test(bg) && /запас −4,03/.test(bg) && await P.$eval('#dlvBox .dlvr[data-rid="r_bg"]', e => { const c = e.querySelector('[data-c="запас"]'); return e.classList.contains('mrow') && c.classList.contains('t-r') && c.title === 'Отдаём ниже полной себестоимости на 4,03 ₽'; }) && await P.$eval('#dlvBox .dlvr[data-rid="r_b"] [data-c="запас"]', c => c.classList.contains('t-g') && getComputedStyle(c).color !== getComputedStyle(document.querySelector('#dlvBox .dlvr[data-rid="r_bg"] [data-c="запас"]')).color), 'Бургер: полная 139,03, установленная 135,00 → запас −4,03 красным (t-r) с подсказкой «Отдаём ниже…»; у Борща +3,19 зелёным (t-g)');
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
  ok(/предлагаемая 50,15/.test(b) && /установленная \[44,98\]/.test(b) && /предлагаемая 34,67/.test(e2) && /установленная \[33,22\]/.test(e2), 'наценка 20 %: предлагаемая пересчиталась (Борщ 50,15, Яичница 34,67), установленные остались 44,98 и 33,22');
  // 6. ставка 120 → несырьевые, полная, предлагаемая пересчитаны; установленная — нет
  await set('#dlvBox input[data-k="rate"]', '120');
  b = await rowT('r_b');
  ok(/несырьевые 30,00 \(120,00 × 0,25\) · полная 43,99 · предлагаемая 52,79/.test(b) && /установленная \[44,98\] · запас \+0,99/.test(b), 'ставка 120: несырьевые 30,00, полная 43,99, предлагаемая 52,79; установленная 44,98, запас +0,99');
  await set('#dlvBox input[data-k="rate"]', '111,2'); await set('#dlvBox input[data-k="mk"]', '15');
  // 7. через 45 дней — напоминание
  await P.evaluate(() => { const p = kbzhuDlv.pt(false); p.rateAt = Date.now() - 46 * 864e5; }); await repaint();
  ok(/Ставка не менялась с \d\d\.\d\d\.\d{4} — 46 дней/.test(await T('#dlvBox .dlvrate')), 'ставка поставлена 46 дней назад — напоминание «не менялась с …»');
  await P.evaluate(() => { const p = kbzhuDlv.pt(false); p.rateAt = Date.now() - 44 * 864e5; }); await repaint();
  ok(!/не менялась/.test(await T('#dlvBox .dlvrate')), '44 дня — напоминания нет');
  // --- 111.3: ставка по фактическим дням и периоды ---
  const L60 = [];
  for (let d = 1; d <= 9; d++) L60.push(('0' + d).slice(-2) + '.09.2026;110');
  for (let d = 1; d <= 8; d++) L60.push('2026-10-0' + d + '\t120');
  const NW = []; for (let d = 0; d < 19; d++) NW.push('128,6'); NW.push('124,0', '131,2', '130,6');
  NW.forEach((w, k) => L60.push(('0' + (k + 2)).slice(-2) + '.11.2026, ' + w));
  for (let d = 1; d <= 21; d++) L60.push('2026-12-' + ('0' + d).slice(-2) + ';130');
  await P.evaluate(() => { document.querySelector('#dlvSet').open = true; }); await P.waitForTimeout(60);
  const pasteT = '#dlvBox textarea[data-act="dlvPasteT"]', prev = () => T('#dlvBox .dlvprev');
  await P.fill(pasteT, L60.join('\n')); await click('#dlvBox [data-act="dlvParse"]');
  ok(L60.length === 60 && /^Распознано 60 дней · вес 7 509,2 кг: сентябрь 2026 — 9, октябрь 2026 — 8, ноябрь 2026 — 22, декабрь 2026 — 21\./.test(await prev()) && !/Не распознано/.test(await prev()), 'П1. вставка 60 строк (; , табуляция, ДД.ММ.ГГГГ и ГГГГ-ММ-ДД) → распознано 60, вес 7 509,2 кг, по месяцам — ' + (await prev()).slice(0, 120));
  await click('#dlvBox [data-act="dlvPasteX"]');
  await P.fill(pasteT, L60.slice(0, 30).join('\n') + '\n31.11.2026;120\n' + L60.slice(30).join('\n')); await click('#dlvBox [data-act="dlvParse"]');
  ok(/^Распознано 60 дней/.test(await prev()) && /Не распознано: 1/.test(await prev()) && /31\.11\.2026;120/.test(await T('#dlvBox .dlvbad')), 'П2. строка с несуществующей датой 31.11.2026 → «Не распознано: 1», показана; остальные 60 приняты');
  await click('#dlvBox [data-act="dlvPasteGo"]');
  ok(await P.evaluate(() => { const p = kbzhuDlv.pt(false); return Object.keys(p.per).sort().join() === '2026-09,2026-10,2026-11,2026-12' && Object.values(p.per).reduce((a, x) => a + x.days.length, 0) === 60; }), 'дни разложены по 4 периодам, всего 60');
  const cv = i => '#dlvBox .dlvperbox input[data-act="dlvC"][data-i="' + i + '"][data-k="v"]', per = pid => P.evaluate(pid => { const p = kbzhuDlv.pt(false); return kbzhuDlv.perCalc(p.per[pid], pid); }, pid);
  const openPer = async pid => { await click('#dlvBox tr[data-pid="' + pid + '"] [data-act="dlvPerOpen"]'); };
  ok(await P.$eval('#dlvBox .dlvperbox', e => e.getAttribute('data-pid')) === '2026-12', 'после вставки открыт последний период — декабрь');
  const basis = v => set('#dlvBox select[data-act="dlvBasis"]', v);
  ok(await P.$eval('#dlvBox select[data-act="dlvBasis"]', e => e.value) === 'day', '111.6: статьи периода по умолчанию — в день');
  await basis('month'); await set(cv(0), '315000');
  await openPer('2026-11'); await basis('month');
  for (const [i, v] of [[0, '220000'], [1, '50000'], [2, '20000'], [3, '10000'], [4, '8000'], [5, '6600']]) await set(cv(i), v);
  const res = () => T('#dlvBox .dlvperres');
  ok(/Ставка периода: 314 600 ₽ ÷ 2 829,2 кг = 111,20 ₽\/кг/.test(await res()), 'П4. ноябрь: 314 600 ÷ 2 829,2 = 111,20 — ' + await res());
  ok((await T('#dlvBox .dlvdaysum')) === 'дней 22 · вес от 124,0 до 131,2 кг · средний 128,6 кг' && await P.$eval('#dlvBox .dlvdaysum', e => !e.closest('.warnt') && !e.classList.contains('warnt')), 'П8. сводка: «дней 22 · вес от 124,0 до 131,2 кг · средний 128,6 кг» — справка, без предупреждения');
  const ptab = await T('#dlvBox table.dlvper');
  ok(/декабрь 2026 21 2 730,0 315 000 115,38/.test(ptab) && /ноябрь 2026 22 2 829,2 314 600 111,20/.test(ptab) && ptab.indexOf('декабрь') < ptab.indexOf('ноябрь') && ptab.indexOf('ноябрь') < ptab.indexOf('октябрь'), 'П6. история: последний сверху; декабрь 21 / 2 730,0 / 315 000 / 115,38; ноябрь 22 / 2 829,2 / 314 600 / 111,20');
  // П6. отчёт берёт выбранный период
  await openPer('2026-12'); await click('#dlvBox [data-act="dlvPerSet"]');
  ok(/Ставка 115,38 ₽\/кг — по факту 21 дня декабря 2026: 315 000 ₽ ÷ 2 730,0 кг\./.test(await T('#dlvBox .dlvrate')) && /\(115,38 × 0,25\)/.test(await rowT('r_b')) && /действует/.test(await T('#dlvBox tr[data-pid="2026-12"]')), 'П6. поставили декабрь: подпись «по факту 21 дня декабря 2026: 315 000 ₽ ÷ 2 730,0 кг», Борщ по 115,38');
  await openPer('2026-11'); await click('#dlvBox [data-act="dlvPerSet"]');
  ok(/Ставка 111,20 ₽\/кг — по факту 22 дней ноября 2026: 314 600 ₽ ÷ 2 829,2 кг\. Поставлена \d\d\.\d\d\.\d{4}/.test(await T('#dlvBox .dlvrate')) && !/неполный/.test(await T('#dlvBox .dlvrate')), 'П6. поставили ноябрь: «Ставка 111,20 ₽/кг — по факту 22 дней ноября 2026: 314 600 ₽ ÷ 2 829,2 кг», период полный');
  b = await rowT('r_b');
  ok(/сс 13,99 · несырьевые 27,80 \(111,20 × 0,25\) · полная 41,79 · предлагаемая 48,06/.test(b) && /запас \+3,19/.test(b) && /запас −4,03/.test(await rowT('r_bg')), 'П11. контроль по ставке 111,20: Борщ 41,79 / 48,06 / +3,19, Бургер −4,03');
  // П7. несырьевые за день — только в этом дне
  await set('#dlvBox tr[data-day="2026-11-03"] input[data-act="dlvDayC"]', '20000');
  ok(/Ставка периода: 320 300 ₽ ÷ 2 829,2 кг = 113,21 ₽\/кг \(своя сумма у 1 дня, остальные — равная доля статей\)/.test(await res()) && (await per('2026-12')).rate.toFixed(2) === '115.38' && /По текущим данным периода выходит 113,21/.test(await T('#dlvBox .dlvrate')) && /полная 41,79/.test(await rowT('r_b')), 'П7. 3 ноября своя сумма 20 000: ноябрь 20 000 + 314 600 × 21/22 = 320 300 → 113,21; декабрь не изменился; отчёт сам не пересчитался, есть подсказка');
  await set('#dlvBox tr[data-day="2026-11-03"] input[data-act="dlvDayC"]', '');
  ok(/= 111,20 ₽\/кг/.test(await res()) && !/выходит/.test(await T('#dlvBox .dlvrate')), 'своя сумма дня стёрта — снова 111,20');
  // П3. дубль даты
  await set('#dlvBox input[data-act="dlvDayD"]', '2026-11-03'); await set('#dlvBox input[data-act="dlvDayNw"]', '200'); await click('#dlvBox [data-act="dlvDayAdd"]');
  let pn = await per('2026-11');
  ok(pn.N === 22 && Math.abs(pn.W - 2900.6) < 1e-6 && /200/.test(await P.$eval('#dlvBox tr[data-day="2026-11-03"] input[data-act="dlvDayW"]', e => e.value)), 'П3. дубль 03.11.2026 с весом 200: дней по-прежнему 22, вес заменён (2 900,6 кг)');
  await set('#dlvBox input[data-act="dlvDayD"]', '2026-11-03'); await set('#dlvBox input[data-act="dlvDayNw"]', '128,6'); await click('#dlvBox [data-act="dlvDayAdd"]');
  pn = await per('2026-11'); ok(pn.N === 22 && Math.abs(pn.W - 2829.2) < 1e-6, 'вес 03.11 возвращён: 2 829,2 кг');
  // П5. взвешенное, а не простое среднее
  await set('#dlvBox input[data-act="dlvPerNewM"]', '2027-01'); await click('#dlvBox [data-act="dlvPerNew"]');
  for (const [d, w] of [['2027-01-11', '100'], ['2027-01-12', '300']]) { await set('#dlvBox input[data-act="dlvDayD"]', d); await set('#dlvBox input[data-act="dlvDayNw"]', w); await set('#dlvBox input[data-act="dlvDayNc"]', '14300'); await click('#dlvBox [data-act="dlvDayAdd"]'); }
  ok(/Ставка периода: 28 600 ₽ ÷ 400,0 кг = 71,50 ₽\/кг/.test(await res()) && !/95,33/.test(await T('#dlvBox .dlvset')), 'П5. дни 14 300/100 кг и 14 300/300 кг → 28 600 ÷ 400 = 71,50, не 95,33');
  await click('#dlvBox [data-act="dlvPerDel"]'); await click('#dlvBox [data-act="dlvPerDel"]');
  ok(await P.evaluate(() => !kbzhuDlv.pt(false).per['2027-01']), 'период январь 2027 удалён (подтверждение вторым нажатием)');
  // П9. неполный период
  await openPer('2026-10'); await basis('month'); await set(cv(0), '100000'); await click('#dlvBox [data-act="dlvPerSet"]');
  ok(/период неполный: 8 дней из 22 рабочих/.test(await T('#dlvBox .dlvrate')) && /по факту 8 дней октября 2026: 100 000 ₽ ÷ 960,0 кг/.test(await T('#dlvBox .dlvrate')), 'П9. октябрь, 8 дней из 22 рабочих → «период неполный: 8 дней из 22 рабочих» — ' + await T('#dlvBox .dlvrateinfo'));
  await openPer('2026-11'); await click('#dlvBox [data-act="dlvPerSet"]');
  // 111.6: статьи в день — ставка = статьи ÷ средний вес дня (как в листе: 14 300 ÷ 128,6)
  const L24 = []; for (let d = 1; d <= 23; d++) L24.push('2027-02-' + ('0' + d).slice(-2) + ';72,8'); L24.push('2027-02-24;72,6');
  await P.fill(pasteT, L24.join('\n')); await click('#dlvBox [data-act="dlvParse"]'); await click('#dlvBox [data-act="dlvPasteGo"]');
  ok(await P.$eval('#dlvBox .dlvperbox', e => e.getAttribute('data-pid')) === '2027-02' && await P.$eval('#dlvBox select[data-act="dlvBasis"]', e => e.value) === 'day', 'новый период февраль 2027 — статьи в день');
  await set(cv(0), '4000');
  ok(/Ставка периода: 4 000 ₽ в день ÷ средний вес дня 72,8 кг = 54,95 ₽\/кг \(за 24 дня: 96 000 ₽ ÷ 1 747,0 кг\)/.test(await res()) && /дней 24 · вес от 72,6 до 72,8 кг · средний 72,8 кг/.test(await T('#dlvBox .dlvdaysum')), 'Д-ставка: 24 дня, 1 747 кг, статьи 4 000 ₽ в день → 4 000 ÷ 72,8 = 54,95 ₽/кг (а не 4 000 ÷ 1 747 = 2,29) — ' + await res());
  await basis('month');
  ok(/Ставка периода: 4 000 ₽ ÷ 1 747,0 кг = 2,29 ₽\/кг/.test(await res()), 'переключили «за весь месяц» — 4 000 ÷ 1 747 = 2,29');
  await P.waitForTimeout(400);        /* перерисовка после смены «Статьи указаны» сбрасывает подтверждение удаления: ждём её */
  await click('#dlvBox [data-act="dlvPerDel"]'); await click('#dlvBox [data-act="dlvPerDel"]');
  ok(await P.evaluate(() => !kbzhuDlv.pt(false).per['2027-02']), 'период февраль 2027 удалён'); await openPer('2026-11');
  // П10. перенос из 111.1
  const m11 = await P.evaluate(() => { const q = kbzhuDlv.norm({ pts: { 'main|own': { name: 'ВОКБ', rate: 111.2, rateAt: Date.now() - 864e5, rateBy: 'Технолог', mk: 15, chk: { costs: [{ n: 'Труд', v: 10300 }, { n: 'Логистика', v: 4000 }], kg: 128.6 }, items: [], setp: {}, pp: {} } } }).pts['main|own']; const ids = Object.keys(q.per); return { rate: q.rate, ratePer: q.ratePer, ids, days: ids.length ? q.per[ids[0]].days : [], cost: ids.length ? kbzhuDlv.perCalc(q.per[ids[0]], ids[0]) : null, cur: new Date().toISOString().slice(0, 7) }; });
  ok(m11.rate === 111.2 && m11.ids.length === 1 && m11.ids[0] === m11.cur && m11.ratePer === m11.cur && m11.days.length === 1 && m11.days[0].w === 128.6 && m11.cost.cost === 14300, 'П10. перенос из 111.1: проверка (14 300 ₽, 128,6 кг) стала одним днём текущего периода ' + m11.cur + ', ставка 111,20 сохранена и привязана к нему');
  await P.waitForFunction(() => { const d = JSON.parse(localStorage.getItem('kbzhu:v1')); return !d.cfg.dlv.pts['main|own'].per['2027-02']; }, null, { timeout: 5000 }).catch(() => {});   /* сохранение идёт с задержкой */
  const sz = await P.evaluate(() => { const d = JSON.parse(localStorage.getItem('kbzhu:v1')); return { dlv: JSON.stringify(d.cfg.dlv).length, days: Object.values(d.cfg.dlv.pts['main|own'].per).reduce((a, x) => a + x.days.length, 0), all: localStorage.getItem('kbzhu:v1').length }; });
  console.log('size: cfg.dlv ' + sz.dlv + ' байт, дней ' + sz.days + ', весь kbzhu:v1 ' + sz.all + ' байт');
  ok(sz.days === 60 && sz.dlv < 20000, 'размер: 60 дней в cfg.dlv — ' + sz.dlv + ' байт; хранится в kbzhu:v1 и резервной копии (S.cfg целиком)');
  // --- 111.5: дни из документов «Заказ на цех» ---
  const FX = f => path.resolve(__dirname, 'fixtures/dlv', f);
  const pickDocs = async files => { const [fc] = await Promise.all([P.waitForEvent('filechooser'), P.click('#dlvBox [data-act="dlvDocPick"]')]); await fc.setFiles(files.map(FX)); await P.waitForFunction(() => kbzhuSpec.S.dlvDocs && !kbzhuSpec.S.dlvDocs.busy, null, { timeout: 15000 }); await P.waitForTimeout(120); };
  await pickDocs(['zc_0210_r1.xls', 'zc_0210_r2.xls', 'zc_0510_r1.xls', 'zc_0610_itog.xls', 'zc_0710_notrip.xls', 'zc_bad_nokg.xls', 'zc_medak.xls']);
  const dp = await T('#dlvBox .dlvdocs .dlvprev');
  ok(/^Документов 7, распознано 6 · дней 5 · вес 33,29 кг: октябрь 2026 — 5\./.test(dp), 'Д1. 7 документов: распознано 6, дней 5, вес 33,29 кг — ' + dp.slice(0, 90));
  ok(/02\.10\.2026 1-й рейс 6,19 \+ 2-й рейс 3,5 9,69/.test(dp) && /05\.10\.2026 1-й рейс 16,6 16,6/.test(dp), 'Д2. рейсы одного дня складываются: 02.10 — 6,19 + 3,5 = 9,69 кг');
  ok(/zc_bad_nokg\.xls — не найдена колонка «Кол-во в кг»/.test(dp) && /zc_0610_itog\.xls: «Итого» 2,5 кг, а сумма строк 2 кг/.test(dp) && /zc_0710_notrip\.xls: рейс не указан — считаю 1-м/.test(dp), 'Д3. ошибки и расхождения названы по файлам: нет колонки кг, «Итого» ≠ сумма строк, нет рейса');
  ok(/Кухня в документах: «столовая при Областной больнице № 1», «столовая МедАк»; выбрана «ВОКБ» — проверьте/.test(dp), 'Д4. кухня из документов показана и сверена с выбранной');
  await click('#dlvBox [data-act="dlvDocGo"]');
  let oc = await per('2026-10');
  const d02 = await P.evaluate(() => kbzhuDlv.pt(false).per['2026-10'].days.find(x => x.d === '2026-10-02'));
  ok(oc.N === 9 && d02.w === 9.69 && JSON.stringify(d02.src) === JSON.stringify({ 1: 6.19, 2: 3.5 }) && Math.abs(oc.W - (120 * 4 + 9.69 + 16.6 + 2.5 + 3 + 1.5)) < 1e-6, 'Д5. добавлено: в октябре 9 дней (4 даты заменены, 09.10 новый), 02.10 = 9,69 кг из двух рейсов');
  await openPer('2026-10');
  ok(/по документам: 1-й рейс 6,19 \+ 2-й рейс 3,5/.test(await T('#dlvBox tr[data-day="2026-10-02"]')), 'в таблице дней у 02.10 видно, из каких рейсов вес');
  await pickDocs(['zc_0210_r1.xls']); await click('#dlvBox [data-act="dlvDocGo"]');
  const d02b = await P.evaluate(() => kbzhuDlv.pt(false).per['2026-10'].days.find(x => x.d === '2026-10-02'));
  ok(d02b.w === 9.69 && (await per('2026-10')).N === 9, 'Д6. тот же рейс загружен ещё раз — заменён, вес дня по-прежнему 9,69, не удвоен');
  await set('#dlvBox tr[data-day="2026-10-02"] input[data-act="dlvDayW"]', '10');
  const d02c = await P.evaluate(() => kbzhuDlv.pt(false).per['2026-10'].days.find(x => x.d === '2026-10-02'));
  ok(d02c.w === 10 && !d02c.src && !/по документам/.test(await T('#dlvBox tr[data-day="2026-10-02"]')), 'Д7. вес дня поправлен руками — пометка «по документам» снята');
  await openPer('2026-11');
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
  ok(/полная 41,79 · предлагаемая 48,06/.test(await rowT('r_b')) && /запас \+3,19/.test(await rowT('r_b')) && /запас −4,03/.test(await rowT('r_bg')), 'ДС 10. контроль: Борщ 41,79 / 48,06 / +3,19, Бургер −4,03 — расчёт не изменился');
  // --- 111.4: вид как в меню ---
  ok(await P.$eval('#dlvBox .dlvr[data-rid="r_b"]', e => e.classList.contains('mrow') && e.classList.contains('dlvrow') && getComputedStyle(e).display === 'grid') && await P.$eval('#dlvBox .dlvrows > .mrow.mhead.mcols', e => getComputedStyle(e).position === 'sticky' && /Установленная/.test(e.textContent.replace(/\u00ad/g, '')) && /Маржа буфета/.test(e.textContent)), '111.4-1. строка — .mrow.dlvrow (сетка), шапка-полка .mrow.mhead.mcols с position: sticky');
  await P.evaluate(() => { const S = kbzhuSpec.S, base = S.recipes.r_t;
    S.ings.i_np = { name: 'Соус без цены', p: 1, f: 1, c: 1, kind: 'table', source: '', price: null, priceUnit: 'kg' };
    const mk = (id, name, num, np) => { S.recipes[id] = Object.assign(JSON.parse(JSON.stringify(base)), { name, ttk: { num } }); if (np) S.recipes[id].rows.push({ ing: 'i_np', net: 50, share: 100, gross: 50 }); kbzhuDlv.pt(false).items.push(id); };
    mk('r_q1', 'Бантики с грибным соусом 180г (ТТК №752)', '752'); mk('r_q2', 'Котлета 100 г', '100'); mk('r_q3', 'Спагетти с грибным соусом 300г ТТК №1339', '1339');
    mk('r_q4', 'Отбивная из куриного филе №13 100 гр', '13'); mk('r_q5', 'Куриные шашлычки 100г ТТК №1126', '1126'); mk('r_q6', 'Картофель, запеченный в горчичном соусе №262', '262'); mk('r_q7', 'Салат с соусом без цены', '501', true); });
  await repaint();
  const head = async id => (await rowT(id) || '').split(' · сс ')[0];
  const q1 = await head('r_q1');
  ok(q1 === 'Бантики с грибным соусом 180г (ТТК №752) · ДС' && (q1.match(/752/g) || []).length === 1, '111.4-3. «Бантики с грибным соусом 180г (ТТК №752)»: номер один раз — «' + q1 + '»');
  const qs = []; for (const id of ['r_q3', 'r_q4', 'r_q5', 'r_q6']) qs.push(await head(id));
  ok(qs.every(x => !/· ТТК \d/.test(x)), 'реальные названия с «№» — без повтора: ' + qs.join(' | '));
  ok((await head('r_q2')) === 'Котлета 100 г · ТТК 100 · ДС', '111.4-4. «Котлета 100 г» с номером 100: «ТТК 100» на месте — «' + await head('r_q2') + '»');
  const q7 = await P.$eval('#dlvBox .dlvr[data-rid="r_q7"]', e => { const m = e.querySelector('[data-c="сс"] .inc-mark'); return { inc: e.classList.contains('inc'), mark: m ? m.textContent : '', title: m ? m.title : '' }; });
  ok(q7.inc && q7.mark === '⚠' && /неполная/.test(q7.title), '111.4-7. неполная сс помечена ⚠ с подсказкой «' + q7.title + '»');
  await P.evaluate(() => { const S = kbzhuSpec.S, p = kbzhuDlv.pt(false); p.items = p.items.filter(x => !/^r_q/.test(x)); ['r_q1', 'r_q2', 'r_q3', 'r_q4', 'r_q5', 'r_q6', 'r_q7'].forEach(x => delete S.recipes[x]); delete S.ings.i_np; });
  await repaint(); await set('#dlvBox input[data-k="mk"]', '15'); await P.waitForTimeout(900);      /* сохранить уже очищенный список: отложенное сохранение могло захватить временные блюда */
  // папки — как на странице меню
  ok(!(await P.$('#dlvBox .dlvfold')) && (await P.$$('#dlvBox .dlvrows > .dlvr')).length === 7, 'папок в меню нет — список плоский, как в меню');
  await P.evaluate(() => { const S = kbzhuSpec.S; S.cfg.menu = Object.assign({}, S.cfg.menu, { cats: [{ id: 'c1', name: 'Первые блюда' }, { id: 'c2', name: 'Вторые блюда' }, { id: 'c3', name: 'Вторые блюда › Мясо' }, { id: 'c4', name: 'Напитки' }] }); S.recipes.r_b.cat = 'c1'; S.recipes.r_t.cat = 'c2'; S.recipes.r_bg.cat = 'c3'; S.recipes.r_o.cat = 'c3'; });
  await repaint();
  const fl = await P.evaluate(() => { const top = [...document.querySelectorAll('#dlvBox .dlvrows > details.mfold')].map(d => d.id + ':' + [...d.querySelector(':scope > summary').querySelectorAll('.mft,.sysub')].map(t => t.textContent).join(' ')); const sub = [...document.querySelectorAll('#dlvBox #dlvf-c2 > details.mfold')].map(d => d.id + ':' + [...d.querySelector(':scope > summary').querySelectorAll('.mft,.sysub')].map(t => t.textContent).join(' ')); const inS = [...document.querySelectorAll('#dlvBox #dlvf-c3 > .dlvr')].map(r => r.dataset.rid).join(','); const inN = [...document.querySelectorAll('#dlvBox #dlvf-_none > .dlvr')].map(r => r.dataset.rid).join(','); const ownC2 = [...document.querySelectorAll('#dlvBox #dlvf-c2 > .dlvr')].map(r => r.dataset.rid).join(','); return { top, sub, inS, inN, ownC2, head: !!document.querySelector('#dlvBox .dlvrows > .mcols') }; });
  ok(JSON.stringify(fl.top) === JSON.stringify(['dlvf-c1:Первые блюда 1 блюдо', 'dlvf-c2:Вторые блюда 3 блюда', 'dlvf-_none:Без папки 3 блюда']) && JSON.stringify(fl.sub) === JSON.stringify(['dlvf-c3:Мясо 2 блюда']) && fl.inS === 'r_bg,r_o' && fl.ownC2 === 'r_t' && fl.inN === 'r_g,r_s,r_e' && fl.head, 'папки как в меню: порядок папок меню, подпапка «Мясо» внутри «Вторые блюда» (сначала блюда папки, потом подпапка), пустая «Напитки» не показана, «Без папки» в конце — ' + JSON.stringify(fl));
  if (process.env.DLV_SHOT) { for (const w of [1200, 390]) { await P.setViewportSize({ width: w, height: 1000 }); await repaint(); await P.evaluate(() => { const e = document.querySelector('#dlvBox .dlvtable'); scrollTo(0, e.getBoundingClientRect().top + scrollY - 130); }); await P.waitForTimeout(150); await P.screenshot({ path: process.env.DLV_SHOT + '-fold-' + w + '.png' }); } await P.setViewportSize({ width: 1400, height: 1000 }); await repaint(); }
  await P.evaluate(() => { document.querySelector('#dlvf-c2').open = false; }); await P.waitForTimeout(80); await repaint();
  ok(await P.evaluate(() => !document.querySelector('#dlvf-c2').open && !document.querySelector('#dlvBox .dlvr[data-rid="r_bg"]').checkVisibility() && document.querySelector('#dlvBox .dlvr[data-rid="r_b"]').checkVisibility() && document.querySelector('#dlvf-c1').open), 'папку можно свернуть, после перерисовки остаётся свёрнутой — ' + await P.evaluate(() => JSON.stringify({ c2: document.querySelector('#dlvf-c2').open, h: document.querySelector('#dlvBox .dlvr[data-rid="r_bg"]').getBoundingClientRect().height, c1: document.querySelector('#dlvf-c1').open })));
  ok(/^Блюд в отчёте 7/.test(await tot2()) && /2 блюда, недобор −4,08 ₽/.test(await tot2()), 'с папками итоги те же: 7 блюд, недобор −4,08');
  await P.evaluate(() => { const S = kbzhuSpec.S; delete S.cfg.menu.cats; ['r_b', 'r_t', 'r_bg', 'r_o'].forEach(id => { delete S.recipes[id].cat; }); });
  await repaint(); await set('#dlvBox input[data-k="mk"]', '15'); await P.waitForTimeout(900);
  if (!(await P.$('#dlvBox .dlvr[data-rid="r_b"] .dlvcompw'))) await click('#dlvBox .dlvr[data-rid="r_b"] [data-act="dlvWhy"]');
  ok(await P.$eval('#dlvBox .dlvr[data-rid="r_b"]', e => { const w = e.querySelector('.dlvcompw'), c = e.querySelector('[data-c="сс"]'); return !!w && /Набор борщ постный/.test(w.textContent) && w.getBoundingClientRect().top >= c.getBoundingClientRect().bottom && w.getBoundingClientRect().width > e.getBoundingClientRect().width * 0.8; }), '111.4-9. «Из чего сс» раскрывается под строкой на всю ширину, строки сырья на месте');
  await click('#dlvBox .dlvr[data-rid="r_b"] [data-act="dlvWhy"]');
  // группировка и сохранение после перезагрузки
  await P.waitForTimeout(1200); await P.reload(); await P.waitForSelector('#dlvBox');
  await P.waitForSelector('#dlvBox .dlvr');
  ok(/установленная \[44,98\] · запас \+3,19 · розница \[75\]/.test(await rowT('r_b')) && /Ставка 111,20 ₽\/кг — по факту 22 дней ноября 2026/.test(await T('#dlvBox .dlvrate')) && await P.evaluate(() => Object.keys(kbzhuDlv.pt(false).per).length === 4) && (await P.$$('#dlvBox .dlvr')).length === 7, 'после перезагрузки: ставка по ноябрю, 4 периода, 7 блюд, установленные и розница на месте' + ' — строк ' + (await P.$$('#dlvBox .dlvr')).length + ': ' + await P.$$eval('#dlvBox .dlvr', a => a.map(x => x.getAttribute('data-rid')).join(',')));
  ok(await P.evaluate(() => { const d = JSON.parse(localStorage.getItem('kbzhu:v1')); const p = d.cfg && d.cfg.dlv && d.cfg.dlv.pts['main|own']; return !!(p && p.setp.r_b === 44.98 && p.pp.r_b === 75 && p.rate === 111.2) && !Object.keys(localStorage).some(k => /deliv|dlv/i.test(k)); }), 'хранится в существующей конфигурации (cfg.dlv), отдельного ключа нет');
  if (process.env.DLV_SHOT) { for (const w of [1200, 390]) { await P.setViewportSize({ width: w, height: 900 }); await repaint(); const el = await P.$('#dlvBox .dlvtable'); await el.scrollIntoViewIfNeeded(); await P.evaluate(() => { const e = document.querySelector('#dlvBox .dlvtable'); scrollTo(0, e.getBoundingClientRect().top + scrollY - 140); }); await P.waitForTimeout(150); await P.screenshot({ path: process.env.DLV_SHOT + '-' + w + '.png', fullPage: false }); console.log('shot', w, 'card', await P.$eval('#dlvBox', e => Math.round(e.getBoundingClientRect().width))); } await P.setViewportSize({ width: 1400, height: 1000 }); await repaint(); }
  // 10. удалённая карта — в конце, «карта не найдена»
  await P.evaluate(() => { delete kbzhuSpec.S.recipes.r_s; }); await repaint();
  const last = await P.$$eval('#dlvBox .dlvr', a => a[a.length - 1].getAttribute('data-rid'));
  ok(last === 'r_s' && /Сосиска · карта не найдена/.test(await rowT('r_s')) && /Блюд в отчёте 6 \(и 1 без карты\)/.test(await T('#dlvBox .dlvtot')), 'удалённая карта «Сосиска» — в конце списка с пометкой «карта не найдена», в итогах учтена отдельно');
  // телефон 390 px
  await P.evaluate(() => { document.querySelector('#dlvSet').open = true; }); await repaint();
  await P.setViewportSize({ width: 390, height: 800 }); await P.waitForTimeout(150);
  ok(await P.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0, 'телефон 390 px: страница вбок не прокручивается — '+await P.evaluate(() => [...document.querySelectorAll('#dlvBox *')].filter(e => e.getBoundingClientRect().right > innerWidth + 1).slice(0, 4).map(e => e.tagName + '.' + e.className + ':' + Math.round(e.getBoundingClientRect().right)).join(' ')));
  const phn = await P.$eval('#dlvBox .dlvr[data-rid="r_b"]', e => { const inp = e.querySelector('input[data-act="dlvSet"]').getBoundingClientRect(), ip2 = e.querySelector('input[data-act="dlvRet"]').getBoundingClientRect(); return { cs: getComputedStyle(e).gridTemplateColumns.split(' ').length, lb: getComputedStyle(e.querySelector('[data-c="запас"]'), '::before').content, lb2: getComputedStyle(e.querySelector('[data-c="установленная"]'), '::before').content, w: inp.width, w2: ip2.width, hid: getComputedStyle(document.querySelector('#dlvBox .mcols')).display }; });
  ok(phn.cs === 2 && /Запас/.test(phn.lb) && /Установленная/.test(phn.lb2) && phn.w > 60 && phn.w2 > 60 && phn.hid === 'none', '111.4-8. телефон: две колонки с подписями над значениями (' + phn.lb + ', ' + phn.lb2 + '), поля ввода ' + Math.round(phn.w) + '/' + Math.round(phn.w2) + ' px, шапка-полка скрыта');
  await P.setViewportSize({ width: 1400, height: 1000 });
  // 11. печать А4: три блока, шапка на каждой странице
  await P.evaluate(() => { for (let i = 0; i < 40; i++) { const id = 'r_x' + i; kbzhuSpec.S.recipes[id] = Object.assign(JSON.parse(JSON.stringify(kbzhuSpec.S.recipes.r_t)), { name: 'Блюдо для печати ' + i }); kbzhuDlv.pt(false).items.push(id); } window.print = () => { window.__printed = 1; }; });
  await repaint();
  const stk = await P.evaluate(() => { const rows = document.querySelectorAll('#dlvBox .dlvr'); rows[30].scrollIntoView({ block: 'center' }); const h = document.querySelector('#dlvBox .dlvrows > .mcols').getBoundingClientRect(), f = rows[0].getBoundingClientRect(); return { top: h.top, first: f.top, vis: h.bottom > 0 && h.top < innerHeight }; });
  ok(stk.vis && stk.first < 0 && stk.top >= 0 && stk.top < 200, '111.4-2. шапка-полка липкая: прокрутили к 31-й строке, первая строка ушла вверх (' + Math.round(stk.first) + ' px), шапка видна (' + Math.round(stk.top) + ' px от верха)');
  await P.evaluate(() => scrollTo(0, 0));
  await click('#dlvBox [data-act="dlvPrint"]');
  const pr = await P.evaluate(() => { const r = document.querySelector('#dlvPrintRoot'); return { printed: window.__printed, cls: document.body.classList.contains('dlv-printing'), h2: [...r.querySelectorAll('h2')].map(x => x.textContent), head: r.querySelector('thead .dlvp-head').textContent, inputs: r.querySelectorAll('input,button').length }; });
  ok(pr.printed === 1 && pr.cls && JSON.stringify(pr.h2) === JSON.stringify(['1. Ставка несырьевых затрат', '2. Блюда — откуда цена', '3. Итоги']) && pr.inputs === 0 && /Доставка из кухни «ВОКБ» в буфеты: буфет главного корпуса, буфет поликлиники/.test(pr.head), 'печать: три блока по порядку, шапка: кухня и буфеты, без полей ввода — ' + pr.head);
  await P.emulateMedia({ media: 'print' });
  const vis = await P.evaluate(() => ({ root: getComputedStyle(document.querySelector('#dlvPrintRoot')).display, app: [...document.body.children].filter(e => e.id !== 'dlvPrintRoot' && !/SCRIPT|STYLE/.test(e.tagName)).every(e => getComputedStyle(e).display === 'none') }));
  ok(vis.root === 'block' && vis.app, 'при печати виден только отчёт');
  const pdfPath = path.join(os.tmpdir(), 'pwdeliv-' + process.pid + '.pdf'); await P.pdf({ path: pdfPath, format: 'A4', preferCSSPageSize: true });
  await P.emulateMedia({ media: 'screen' });
  let pages = [], w = 0, h = 0;
  try { pages = cp.execFileSync('pdftotext', ['-layout', pdfPath, '-'], { encoding: 'utf8' }).split('\f').filter(s => s.trim()); const inf = cp.execFileSync('pdfinfo', [pdfPath], { encoding: 'utf8' }); const m = inf.match(/Page size:\s+([\d.]+) x ([\d.]+)/); if (m) { w = +m[1]; h = +m[2]; } } catch (e) { errs.push('pdf: ' + e.message); }
  ok(pages.length === 4 && pages.every(s => /Доставка из кухни «ВОКБ» в буфеты/.test(s)) && Math.abs(w - 595) < 3 && Math.abs(h - 842) < 3, 'PDF: А4 книжная (' + w + '×' + h + ' pt), страниц ' + pages.length + ', шапка с кухней на каждой');
  ok(pages.length && /Отдаём ниже полной себестоимости на 4,03/.test(pages.join('\n')) && /2 блюда, недобор −4,08 ₽/.test(pages.join('\n').replace(/\s+/g, ' ')), 'PDF: пометка «отдаём ниже полной…» и итог недобора есть в печати (после правок выше ниже полной остались Бургер и Отбивная: −4,08)');
  if (process.env.DLV_PDFDUMP) fs.copyFileSync(pdfPath, process.env.DLV_PDFDUMP); try { fs.unlinkSync(pdfPath); } catch (e) {}
  await P.evaluate(() => { window.dispatchEvent(new Event('afterprint')); });
  ok(!(await P.evaluate(() => document.body.classList.contains('dlv-printing'))), 'после печати экран возвращается');
  // --- 111.6: загрузка цен из файла (на устройстве, без подключения) ---
  const pickPrc = async f => { const [fc] = await Promise.all([P.waitForEvent('filechooser'), P.click('#dlvBox [data-act="dlvPrcPick"]')]); await fc.setFiles([FX(f)]); await P.waitForFunction(() => kbzhuSpec.S.dlvPrc && !kbzhuSpec.S.dlvPrc.busy, null, { timeout: 15000 }); await P.waitForTimeout(150); };
  await P.evaluate(d => { kbzhuSpec.S.recipes.r_s = JSON.parse(JSON.stringify(d.recipes.r_s)); const p = kbzhuDlv.pt(false); delete p.pp.r_g; p.items = p.items.filter(x => x !== 'r_g'); }, DATA); await repaint();      /* карту «Сосиска» удаляли выше — вернуть */
  await pickPrc('pr_buffet.xlsx');
  let pv = await T('#dlvBox .dlvprc');
  ok(await P.$eval('#dlvBox select[data-act="dlvPrcTo"]', e => e.value) === 'pp' && /Строк с ценой 7: сопоставлено 5 \(по № ТТК 0, по названию 5\), не найдено 2/.test(pv), 'Ц1. прейскурант буфета: 7 строк, сопоставлено 5 по названию (вес и «г» не мешают), не найдено 2; по умолчанию — в «Розницу» — ' + pv.slice(0, 160));
  ok(/Сосиска отварная 100г 60,00\s*название похоже не полностью/.test(pv) && /Компот 200мл 40,00/.test(pv) && /добавится в список/.test(await P.$eval('#dlvBox .dlvprc', e => e.textContent)) && /Добавить в список доставки блюда, которых в нём нет \(1\)/.test(pv), 'Ц2. «Сосиска отварная» — спросить (похоже не полностью), «Компот» — нет карты; «Гречка» добавится в список — ' + JSON.stringify(pv));
  await P.fill('#dlvBox .dlvprc tr.dlvmiss input[data-act="dlvPrcSel"]', 'Сосиска'); await P.dispatchEvent('#dlvBox .dlvprc tr.dlvmiss input[data-act="dlvPrcSel"]', 'change'); await P.waitForTimeout(120);
  ok(/сопоставлено 6 \(по № ТТК 0, по названию 6\), не найдено 1/.test(await T('#dlvBox .dlvprc')), 'Ц3. «Сосиска» выбрана вручную — сопоставлено 6 — ' + (await T('#dlvBox .dlvprc')).slice(0, 300));
  await click('#dlvBox [data-act="dlvPrcGo"]');
  const pp6 = await P.evaluate(() => { const p = kbzhuDlv.pt(false); return { b: p.pp.r_b, t: p.pp.r_t, bg: p.pp.r_bg, s: p.pp.r_s, e: p.pp.r_e, g: p.pp.r_g, inG: p.items.indexOf('r_g') > -1 }; });
  ok(pp6.b === 75 && pp6.t === 85 && pp6.bg === 160 && pp6.s === 60 && pp6.e === 55 && pp6.g === 50 && pp6.inG && !(await P.$('#dlvBox .dlvprc')), 'Ц4. розница проставлена: Борщ 75, Тыква 85, Бургер 160, Сосиска 60, Яичница 55, Гречка 50 (Гречка добавлена в список)');
  await pickPrc('pr_1c.xlsx'); pv = await T('#dlvBox .dlvprc');
  ok(await P.$eval('#dlvBox select[data-act="dlvPrcTo"]', e => e.value) === 'setp' && /Строк с ценой 4: сопоставлено 3 \(по № ТТК 1, по названию 2\), не найдено 1/.test(pv) && /карты с № 99 нет, но название совпало/.test(pv), 'Ц5. цены из 1С («СО … ТТК № N»): по умолчанию в «Установленную», Борщ по № 28, Бургер и Тыква по названию; «Отбивная … ТТК №99» — спросить: карты с № 99 нет — ' + pv.slice(0, 160));
  await P.selectOption('#dlvBox select[data-act="dlvPrcTo"]', 'pp'); await P.dispatchEvent('#dlvBox select[data-act="dlvPrcTo"]', 'change'); await P.waitForTimeout(80);
  ok(/сейчас/i.test(await T('#dlvBox .dlvprc')) && await P.$eval('#dlvBox select[data-act="dlvPrcTo"]', e => e.value) === 'pp', 'куда записать — можно сменить');
  await click('#dlvBox [data-act="dlvPrcX"]');
  ok(!(await P.$('#dlvBox .dlvprc')) && await P.evaluate(() => kbzhuDlv.pt(false).setp.r_b === 44.98 && kbzhuDlv.pt(false).pp.r_b === 75), '«Отмена» — ничего не записано');
  // подключение к общей базе: точки — существующие объекты; розница — цена продажи блюда для объекта; удалённый объект — с пометкой
  const gs = await startGas({ rs: { editor: ['main'], finance: ['main'], viewer: ['main'], audit: [] } }); vm.runInContext('setup()', gs.gas.ctx);
  const post = b => JSON.parse(gs.gas.post(Object.assign({ rid: 'rid-' + Math.random().toString(36).slice(2) + '-abcdef', by: 'Технолог' }, b)).text);
  const pt = {}; for (const n of ['ВОКБ', 'МедАк']) { const r = post({ op: 'dirput', code: 'adm-5678', kind: 'pt', j: { name: n, region: 'main', active: true } }); pt[n] = r.item.id; }
  const L = await (await br.newContext({ viewport: { width: 1400, height: 1000 } })).newPage(); L.on('pageerror', e => errs.push('L: ' + e.message)); await L.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await L.goto('file://' + path.resolve(SRC)); await L.evaluate(() => { localStorage.clear(); localStorage.setItem('kbzhu:tab', 'sync'); localStorage.setItem('kbzhu:whatsnew', '999'); }); await L.reload(); await L.waitForSelector('#syConn');
  await L.fill('#sy-url', gs.url); await L.fill('#sy-name', 'Технолог'); await L.fill('#sy-code', 'adm-5678'); await L.click('[data-act="syConnect"]');
  await L.waitForFunction(() => { const e = document.querySelector('#sym-conn'); return e && !e.hidden && /Подключено/.test(e.textContent); }, null, { timeout: 30000 });
  await L.evaluate(d => { const S = kbzhuSpec.S; S.dr.ld = false; Object.assign(S.ings, { i_b: d.ings.i_b, i_bv: Object.assign({}, d.ings.i_b, { name: 'Набор борщ постный ВОКБ', price: 159.9, prices: { main: { price: 159.9, unit: 'kg', packG: 1000 } } }) }); S.recipes.r_b = Object.assign({}, d.recipes.r_b, { rows: d.recipes.r_b.rows.map(x => Object.assign({ rid: 'x1' }, x)) }); S.tab = 'dlv'; kbzhuC1.render(); }, DATA);
  await L.waitForSelector('#dlvBox');
  await L.waitForSelector('#dlvBox select[data-act="dlvObj"]', { timeout: 20000 });
  const opts = await L.$$eval('#dlvBox select[data-act="dlvObj"] option', o => o.map(x => x.textContent));
  ok(JSON.stringify(opts.sort()) === JSON.stringify(['ВОКБ', 'МедАк']) && !(await L.$('#dlvBox input[data-k="name"]')) && /Кухня \(точка изготовления\)/.test(await L.evaluate(() => document.querySelector('#dlvBox').innerText)), 'общая база: кухня — объект из справочника (ВОКБ, МедАк), нового справочника нет');
  const lwait = pg => pg.waitForFunction(() => { const x = kbzhuDlv.srv(); return x.ld && !x.push && !x.busy && !kbzhuDlv.dirty().length; }, null, { timeout: 30000 }).then(() => pg.waitForTimeout(100));
  const srvRows = code => gs.gas.parseOut(gs.gas.get({ a: 'dlv', code, who: 'Тест' })).data;
  ok(await L.evaluate(() => kbzhuDlv.shared()) && /Расчёт хранится в общей базе/.test(await L.evaluate(() => document.querySelector('#dlvBox').innerText)), '111.6-1. подключено к скрипту версии 34 — доставка хранится в общей базе');
  await L.evaluate(() => { const S = kbzhuSpec.S; S.cfg.dlv = kbzhuDlv.norm({ pts: { 'main|own': { name: 'ВОКБ', rate: 111.2, rateAt: Date.now(), rateBy: 'Технолог', mk: 15, ds: 'ds', items: ['r_b'], setp: { r_b: 44.98 }, pp: { r_b: 75 }, nm: { r_b: 'Борщ постный 250 г' }, per: { '2026-11': { costs: [{ n: 'ФОТ', v: 314600 }], days: [{ d: '2026-11-02', w: 2829.2 }], plan: 22 } } } } }); });
  await L.selectOption('#dlvBox select[data-act="dlvObj"]', pt['ВОКБ']); await L.waitForTimeout(150);
  ok(/На этом устройстве есть «Доставка» для этой кухни: 1 блюдо, 1 период, ставка 111,20 ₽\/кг\. В общей базе её пока нет\./.test(await L.evaluate(() => document.querySelector('#dlvBox').innerText)), '111.6-2. на устройстве есть доставка, в общей базе нет — предложено перенести');
  await L.click('#dlvBox [data-act="dlvMig"]'); await lwait(L);
  let sr = srvRows('adm-5678').rows.filter(x => x.k === 'main|' + pt['ВОКБ']);
  ok(sr.map(x => x.s).sort().join() === 'cfg,per:2026-11,pr' && sr.find(x => x.s === 'cfg').j.rate === 111.2 && sr.find(x => x.s === 'pr').j.setp.r_b === 44.98 && sr.find(x => x.s === 'per:2026-11').j.days[0].w === 2829.2 && !(await L.$('#dlvBox .dlvmig')), '111.6-3. «Перенести в общую базу»: в листе «Доставка» строки cfg, pr, per:2026-11 — ставка 111,20, установленная 44,98, день 2 829,2 кг');
  if (await L.$('#dlvBox [data-act="dlvNew"]')) { await L.click('#dlvBox [data-act="dlvNew"]'); await L.waitForTimeout(80); }
  const lset = async (sel, v) => { if (await L.$eval(sel, e => e.tagName) === 'SELECT') await L.selectOption(sel, v); else await L.fill(sel, v); await L.dispatchEvent(sel, 'change'); await L.waitForTimeout(80); };
  await lset('#dlvBox input[data-act="dlvAddQ"]', 'Борщ постный 250 г · ТТК №28');
  await lset('#dlvBox .dlvr[data-rid="r_b"] input[data-act="dlvRet"]', '75'); await lset('#dlvBox .dlvr[data-rid="r_b"] input[data-act="dlvSet"]', '44,98');
  await lwait(L);
  // второй пользователь — редактор: видит те же цены, меняет розницу; ставку — нет
  const mkUser = async (code, name) => { const X = await (await br.newContext({ viewport: { width: 1400, height: 1000 } })).newPage(); X.on('pageerror', e => errs.push(name + ': ' + e.message)); await X.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    await X.goto('file://' + path.resolve(SRC)); await X.evaluate(() => { localStorage.clear(); localStorage.setItem('kbzhu:tab', 'sync'); localStorage.setItem('kbzhu:whatsnew', '999'); }); await X.reload(); await X.waitForSelector('#syConn');
    await X.fill('#sy-url', gs.url); await X.fill('#sy-name', name); await X.fill('#sy-code', code); await X.click('[data-act="syConnect"]');
    await X.waitForFunction(() => { const e = document.querySelector('#sym-conn'); return e && !e.hidden && /Подключено/.test(e.textContent); }, null, { timeout: 30000 });
    await X.evaluate(d => { const S = kbzhuSpec.S; Object.assign(S.ings, { i_b: d.ings.i_b }); S.recipes.r_b = Object.assign({}, d.recipes.r_b, { rows: d.recipes.r_b.rows.map(x => Object.assign({ rid: 'x1' }, x)) }); }, DATA);
    await X.evaluate(() => document.querySelector('#tabDlv').click()); await X.waitForSelector('#dlvBox .dlvr[data-rid="r_b"]', { timeout: 30000 }); return X; };
  const E2 = await mkUser('ed-1234', 'Редактор');
  ok(/установленная \[44,98\] · запас/.test(await ROWT(E2, 'r_b')) && /розница \[75\]/.test(await ROWT(E2, 'r_b')) && await E2.$eval('#dlvBox input[data-k="rate"]', e => e.disabled) && !(await E2.$eval('#dlvBox .dlvr[data-rid="r_b"] input[data-act="dlvRet"]', e => e.disabled)), '111.6-4. редактор на другом устройстве видит те же цены (44,98 / 75); ставка для него закрыта, цены — открыты');
  await E2.fill('#dlvBox .dlvr[data-rid="r_b"] input[data-act="dlvRet"]', '80'); await E2.dispatchEvent('#dlvBox .dlvr[data-rid="r_b"] input[data-act="dlvRet"]', 'change'); await lwait(E2);
  ok(srvRows('adm-5678').rows.find(x => x.k === 'main|' + pt['ВОКБ'] && x.s === 'pr').j.pp.r_b === 80, '111.6-5. розница 80 от редактора записана в общую базу');
  ok(post({ op: 'dlvput', code: 'ed-1234', by: 'Редактор', k: 'main|' + pt['ВОКБ'], s: 'cfg', base: 1, j: { rate: 1 } }).err === 'admin', 'ставку редактор не изменит и в обход приложения');
  // технолог правит поверх устаревшей копии — конфликт, показывается свежее
  await lset('#dlvBox .dlvr[data-rid="r_b"] input[data-act="dlvSet"]', '45'); await lwait(L);
  ok(/розница \[80\]/.test(await ROWT(L, 'r_b')) && /установленная \[44,98\]/.test(await ROWT(L, 'r_b')) && await L.evaluate(() => kbzhuDlv.srv().ver['main|' + Object.keys(kbzhuDlv.srv().db.pts)[0].split('|')[1] + '\tpr'] >= 2), '111.6-6. технолог правил устаревшую копию — правка не затёрла розницу редактора, показана свежая версия (розница 80)');
  // шеф-повар: видит, но не меняет
  const V2 = await mkUser('view-3456', 'Шеф');
  ok(/розница \[80\]/.test(await ROWT(V2, 'r_b')) && await V2.$eval('#dlvBox .dlvr[data-rid="r_b"] input[data-act="dlvRet"]', e => e.disabled) && await V2.$eval('#dlvBox input[data-k="rate"]', e => e.disabled), '111.6-7. шеф-повар видит раздел «Доставка» и цены, поля закрыты');
  await E2.context().close(); await V2.context().close();
  // старый скрипт — доставка остаётся на устройстве с предупреждением
  await L.evaluate(() => { kbzhuSpec.S.sy.info.v = 33; kbzhuDlv.paint(); }); await L.waitForTimeout(150);
  ok(!(await L.evaluate(() => kbzhuDlv.shared())) && /Общая «Доставка» включится после обновления скрипта общей базы до версии 34 \(сейчас 33\)/.test(await L.evaluate(() => document.querySelector('#dlvBox').innerText)), '111.6-8. скрипт старее 34 — предупреждение, расчёт на устройстве');
  await L.evaluate(() => { kbzhuSpec.S.sy.info.v = 34; kbzhuDlv.paint(); }); await L.waitForTimeout(150); await lwait(L);
  await lset('#dlvBox .dlvr[data-rid="r_b"] input[data-act="dlvRet"]', '75'); await lwait(L);
  const sell = await L.evaluate(id => (kbzhuSpec.S.recipes.r_b.sell || {})['main:' + id], pt['ВОКБ']);
  ok(sell === undefined && await L.evaluate(id => kbzhuDlv.key() === 'main|' + id && kbzhuDlv.pt(false).setp.r_b === 44.98 && kbzhuDlv.pt(false).pp.r_b === 75, pt['ВОКБ']), 'розница 75 и установленная 44,98 — в настройке доставки кухни ВОКБ; цена продажи столовой в меню не тронута');
  ok(/сс 13,99 /.test(await ROWT(L, 'r_b')), 'у ВОКБ своей карты нет — себестоимость по общей карте 13,99 — ' + await ROWT(L, 'r_b'));
  await L.evaluate(id => { const S = kbzhuSpec.S; S.recipes.r_bv = Object.assign(JSON.parse(JSON.stringify(S.recipes.r_b)), { name: 'Борщ постный 250 г · объект ВОКБ', reg: 'main', pt: id, rows: [{ rid: 'x2', ing: 'i_bv', net: 100, share: 100, gross: 100 }] }); delete S.recipes.r_bv.sell; }, pt['ВОКБ']);
  await L.evaluate(() => kbzhuDlv.paint()); await L.waitForTimeout(150);
  const bv = await ROWT(L, 'r_b');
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
  await L.evaluate(() => kbzhuDlv.paint()); await L.waitForTimeout(150);
  const opts2 = await L.$$eval('#dlvBox select[data-act="dlvObj"] option', o => o.map(x => x.textContent));
  await L.selectOption('#dlvBox select[data-act="dlvObj"]', pt['ВОКБ']); await L.waitForTimeout(100);
  ok(opts2.indexOf('ВОКБ (нет в справочнике)') >= 0 && await L.evaluate(() => kbzhuDlv.pt(false).setp.r_b === 44.98) && /установленная \[44,98\]/.test(await ROWT(L, 'r_b')), 'объект удалён из справочника — показан «ВОКБ (нет в справочнике)», цены не потерялись');
  gs.close();
  ok(errs.length === 0, 'ошибок на странице нет' + (errs.length ? ': ' + errs.join('; ') : ''));
  console.log(fail ? 'PWDELIV FAIL ' + fail : 'PWDELIV OK'); await br.close(); process.exit(fail ? 1 : 0);
})();
