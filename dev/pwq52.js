/* Этап 5 (5.3, 5.4): журнал и откат.
   Журнал: загрузки, изменения цен, карантин, решения этапов 3–5, ранее созданные связи и их судьба; фильтры по объекту, периоду, типу, пользователю;
   CSV; записи только добавляются (нет правки и удаления). Откат: «Откатить загрузку» и «Отменить решение» с предпросмотром строк, позиций, сумм, цен
   и рецептур; конфликт с более новой загрузкой или решением — только с явным подтверждением; история не теряется; отмена отката; редактор только предлагает. */
const { chromium } = require(process.env.PW_MODULE || 'playwright'); const path = require('path');
(async () => {
  const br = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctx = await br.newContext({ viewport: { width: 1360, height: 1000 }, acceptDownloads: true });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  let fail = 0; const ok = (c, m) => { console.log((c ? 'ok  ' : 'FAIL') + ' ' + m); if (!c) fail++; };
  const T = s => p.evaluate(s => { const e = document.querySelector(s); return e ? e.textContent.replace(/[   ]/g, ' ').replace(/\s+/g, ' ').trim() : ''; }, s);
  await p.goto('file://' + path.resolve(process.argv[2] || 'kbzhu.html'));
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('kbzhu:tab', 'fc'); }); await p.reload();
  await p.waitForFunction(() => window.kbzhuFc && kbzhuFc.S.fc.ld && window.kbzhuQ5, null, { timeout: 20000 });
  const OBJ = 'Столовая при Областной больнице № 1', OBJ2 = 'Буфет корпус 2';
  const OCT = { region: 'main', from: '2026-10-01', to: '2026-10-31', at: Date.UTC(2026, 10, 1, 9), file: 'Закупки 10.2026.xls', wh: OBJ, obj: OBJ, rule: 'avg', sup: ['ООО Соусы', 'ИП Овощи'], it: [
    { ing: 'i_sauce', nm: 'Соус Сырный', pr: 9.37, ln: [['2026-10-05', 0, 9.37, 2]] }, { ing: 'i_zuc', nm: 'Кабачок', pr: 130, ln: [['2026-10-07', 1, 130, 4]] }] };
  const NOV = { region: 'main', from: '2026-11-01', to: '2026-11-30', at: Date.UTC(2026, 11, 1, 9), by: 'Иванова А.А.', file: 'Закупки 11.2026.xls', wh: OBJ, obj: OBJ, rule: 'avg', sup: ['ООО Соусы', 'ИП Овощи'], it: [
    { ing: 'i_sauce', nm: 'Соус Сырный', pr: 373.94, pv: 9.37, ln: [['2026-11-27', 0, 373.94, 5]] }, { ing: 'i_zuc', nm: 'Кабачок', pr: 140, pv: 130, ln: [['2026-11-03', 1, 140, 6]] }] };
  const sl = await p.evaluate(([OCT, NOV, OBJ]) => {
    const S = kbzhuFc.S, I = (n, pr) => ({ name: n, p: 1, f: 1, c: 1, kind: 'table', source: '', price: pr, priceSrc: '1С: ' + n });
    S.ings.i_sauce = I('Соус Сырный', 373.94); S.ings.i_zuc = I('Кабачок', 140); S.ings.i_pepR = I('Перец болгарский красный', 270);
    const sl = kbzhuFc.slug(OBJ); S.cfg['ph_main_20261001_20261031_' + sl] = JSON.parse(JSON.stringify(OCT)); S.cfg['ph_main_20261101_20261130_' + sl] = JSON.parse(JSON.stringify(NOV));
    S.cfg['ph_main_20261101_20261130_' + sl].it.push({ ing: 'i_pepR', nm: 'Перец болгарский зеленый', pr: 270, pv: 270, ln: [['2026-11-11', 1, 270, 3]] });
    S.recipes.r_t = { name: 'Проверка: соус к блюду', output: 100, rows: [{ rid: 'a1', ing: 'i_sauce', net: 50, share: 100 }, { rid: 'a2', ing: 'i_zuc', net: 100, share: 100 }], ref: { label: '', p: null, f: null, c: null, kcal: null, tol: 10 } };
    const s = S.fc.sel; s.objs = [OBJ]; s.obj = sl; s.objName = OBJ; s.from = '2026-11-01'; s.to = '2026-11-30'; S.tab = 'base'; S.bsub = 'price'; S.pview = 'jr'; kbzhuC1.render(); return sl;
  }, [OCT, NOV, OBJ]);
  const NID = 'ph_main_20261101_20261130_' + sl;
  const H = () => p.evaluate(id => JSON.stringify(kbzhuFc.S.cfg[id]), NID); const H0 = await H();
  const ppk = id => p.evaluate(id => kbzhuC1.ppk(id), id);
  await p.waitForSelector('#q5Jr');
  // журнал
  let ev = await p.evaluate(() => kbzhuQ5.events().map(e => [e.type, e.by, e.nm, e.from, e.to, e.st, e.file].join(' | ')));
  ok(ev.some(e => /^load \| Иванова А\.А\. \|.*Закупки 11\.2026\.xls/.test(e)) && ev.some(e => /^load \| не записано \(загрузка до v102\)/.test(e)), 'загрузки в журнале: кто (или «не записано» у старых), файл');
  ok(ev.some(e => /^price \|.*Соус Сырный \| 9,37 ₽\/кг \| 373,94 ₽\/кг \| в расчёте 9,37 ₽\/кг/.test(e)), 'изменение цены: было 9,37 → стало 373,94, статус «в расчёте 9,37 (прежняя версия)»');
  ok(ev.some(e => /^quar \| автоматически \| Соус Сырный/.test(e) && /карантин/.test(e)), 'карантин в журнале');
  ok(ev.some(e => /^link0 \| загрузка цен \| Перец болгарский зеленый \|  \| → «Перец болгарский красный» \| «Признаки различаются»: не в расчёте до подтверждения/.test(e)), 'ранее созданная связь «зелёный → красный» и её судьба (признаки различаются)');
  // решение → в журнале; фильтр; CSV
  await p.evaluate(() => { const x = kbzhuQ5.rows().find(r => r.v.nm === 'Соус Сырный' && r.s.s === 'q'); kbzhuQ5.decide(x, 'ok', 'накладная №123'); kbzhuC1.render(); });
  ok(await ppk('i_sauce') === 373.94, 'подтверждение соуса: 373,94 в расчёте');
  const nLog = await p.evaluate(() => kbzhuQ5.db().log.length);
  await p.selectOption('[data-act="q5JF"][data-k="type"]', 'ok'); await p.waitForTimeout(60);
  let t = await T('#q5Jr tbody'); ok(/подтверждение/.test(t) && /накладная №123/.test(t) && /карантин · 373,94 ₽\/кг/.test(t) && /подтверждена/.test(t) && !/загрузка/.test(t), 'фильтр по типу: только подтверждения; было/стало, причина, статус');
  await p.selectOption('[data-act="q5JF"][data-k="type"]', ''); await p.selectOption('[data-act="q5JF"][data-k="user"]', 'Иванова А.А.'); await p.waitForTimeout(60);
  ok(/Записей: 3 из/.test(await T('#q5Jr')), 'фильтр по пользователю «Иванова А.А.»: загрузка и 2 изменения цены');
  await p.selectOption('[data-act="q5JF"][data-k="user"]', ''); await p.fill('[data-act="q5JF"][data-k="from"]', '2026-12-01'); await p.dispatchEvent('[data-act="q5JF"][data-k="from"]', 'change'); await p.waitForTimeout(60);
  t = await T('#q5Jr'); ok(!/Закупки 10\.2026/.test(t) && /Закупки 11\.2026/.test(t), 'фильтр по периоду (с 01.12.2026): октябрьской загрузки нет');
  await p.fill('[data-act="q5JF"][data-k="from"]', ''); await p.dispatchEvent('[data-act="q5JF"][data-k="from"]', 'change');
  await p.selectOption('[data-act="q5JF"][data-k="obj"]', OBJ); await p.waitForTimeout(60);
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-act="q5Csv"]')]);
  const csv = require('fs').readFileSync(await dl.path(), 'utf8');
  ok(/^﻿Когда;Кто;Роль;Устройство;Тип;Объект;Период;Файл\/загрузка;Строка\/позиция;Было;Стало;Причина;Статус/.test(csv) && /;подтверждение;/.test(csv) && /накладная №123/.test(csv) && csv.split('\r\n').length > 5, 'CSV по фильтру объекта: заголовок, строки, разделитель «;», UTF-8 с BOM');
  ok(!(await p.$('#q5Jr [data-act*="Del"], #q5Jr [data-act*="Edit"], #q5Jr [contenteditable]')), 'в журнале нет правки и удаления записей');
  // отмена решения: предпросмотр, затем отмена, история сохранена
  await p.selectOption('[data-act="q5JF"][data-k="obj"]', ''); await p.selectOption('[data-act="q5JF"][data-k="type"]', 'ok'); await p.waitForTimeout(60);
  await p.click('#q5Jr [data-act="q5PvUndo"]'); await p.waitForSelector('#q5Pv'); t = await T('#q5Pv');
  ok(/Отменить решение «подтверждение» по строке «Соус Сырный» 27\.11\.2026/.test(t) && /Строк меняет статус: 1 на 1 869,70 ₽/.test(t) && /«Соус Сырный»: 373,94 ₽\/кг → 9,37 ₽\/кг/.test(t) && /Проверка: соус к блюду: 32,7\d ₽ → 14,4\d ₽/.test(t), 'предпросмотр отмены: строка, сумма, цена 373,94 → 9,37, себестоимость рецептуры');
  ok(await ppk('i_sauce') === 373.94, 'предпросмотр ничего не меняет');
  await p.click('#q5Pv [data-act="q5PvGo"]'); await p.waitForTimeout(80);
  ok(await ppk('i_sauce') === 9.37 && (await p.evaluate(() => kbzhuQ5.db().log.length)) === nLog + 1 && (await p.evaluate(() => kbzhuQ5.db().log.some(e => e.type === 'ok'))), 'отмена решения: прежнее состояние (карантин, 9,37), запись добавлена, прежняя запись осталась');
  // откат загрузки: предпросмотр без конфликта, выполнение, отмена отката
  await p.selectOption('[data-act="q5JF"][data-k="type"]', 'load'); await p.waitForTimeout(60);
  await p.click('#q5Jr tr:has-text("Закупки 11.2026.xls") [data-act="q5PvRb"]'); await p.waitForSelector('#q5Pv'); t = await T('#q5Pv');
  ok(/Откатить загрузку «Закупки 11\.2026\.xls» · ноя 2026/.test(t) && /Строк меняет статус: 3 на 3 519,70 ₽/.test(t) && /«Кабачок»: 140,00 ₽\/кг → 130,00 ₽\/кг/.test(t) && !/Конфликт/.test(t), 'предпросмотр отката: 3 строки, 3 519,70 ₽, кабачок 140 → 130 (прежняя версия), конфликта нет');
  await p.fill('#q5Pv textarea', 'файл выгружен не за тот склад'); await p.click('#q5Pv [data-act="q5PvGo"]'); await p.waitForTimeout(80);
  ok(await ppk('i_zuc') === 130 && (await H()) === H0 && (await p.evaluate(id => !!kbzhuQ5.db().rb[id], NID)), 'откат: кабачок в расчёте 130 (указатель на прежнюю версию), загрузка на месте и помечена отменённой');
  const st = await p.evaluate(() => kbzhuFcPh.rows().list.filter(v => v.bto === '2026-11-30').map(v => v.q5).join(','));
  ok(st === 'cancel,cancel,cancel', 'строки отменённой загрузки видны в «Строках прихода» со статусом «загрузка отменена»');
  await p.selectOption('[data-act="q5JF"][data-k="type"]', 'rb'); await p.waitForTimeout(60);
  t = await T('#q5Jr tbody'); ok(/откат загрузки/.test(t) && /файл выгружен не за тот склад/.test(t) && /отменена; строк: 3/.test(t), 'запись об откате: причина, итог');
  await p.click('#q5Jr [data-act="q5PvRbU"]'); await p.waitForSelector('#q5Pv'); await p.click('#q5Pv [data-act="q5PvGo"]'); await p.waitForTimeout(80);
  ok(await ppk('i_zuc') === 140 && (await p.evaluate(id => !kbzhuQ5.db().rb[id], NID)), 'отмена отката: загрузка снова активна');
  // конфликт: более новая загрузка с теми же позициями
  await p.evaluate(([sl, OBJ]) => { const S = kbzhuFc.S; S.cfg['ph_main_20261201_20261231_' + sl] = { region: 'main', from: '2026-12-01', to: '2026-12-31', at: Date.UTC(2026, 11, 20), file: 'Закупки 12.2026.xls', wh: OBJ, obj: OBJ, rule: 'avg', sup: ['ИП Овощи'], it: [{ ing: 'i_zuc', nm: 'Кабачок', pr: 145, pv: 140, ln: [['2026-12-03', 0, 145, 5]] }] }; S.ings.i_zuc.price = 145; kbzhuC1.render(); }, [sl, OBJ]);
  await p.selectOption('[data-act="q5JF"][data-k="type"]', 'load'); await p.waitForTimeout(60);
  await p.click('#q5Jr tr:has-text("Закупки 11.2026.xls") [data-act="q5PvRb"]'); await p.waitForSelector('#q5Pv'); t = await T('#q5Pv');
  ok(/Конфликт: после этого есть более новые загрузки или решения/.test(t) && /более новая загрузка «Закупки 12\.2026\.xls»/.test(t) && await p.$eval('#q5Pv [data-act="q5PvGo"]', b => b.disabled), 'конфликт с более новой загрузкой показан, кнопка отката недоступна');
  await p.check('#q5Pv [data-act="q5PvOk"]'); await p.waitForTimeout(60);
  ok(!(await p.$eval('#q5Pv [data-act="q5PvGo"]', b => b.disabled)), 'после явного подтверждения откат доступен');
  await p.click('#q5Pv [data-act="q5PvX"]');
  // отмена решения этапа 4 (связь) из журнала
  await p.evaluate(() => { kbzhuNm.set([{ nm: 'Перец болгарский зеленый', u: '' }], 'link', 'i_pepR', 'проверено', 'link'); kbzhuC1.render(); });
  await p.selectOption('[data-act="q5JF"][data-k="type"]', 'link'); await p.waitForTimeout(60);
  await p.click('#q5Jr [data-act="q5PvNm"]'); await p.waitForSelector('#q5Pv'); await p.click('#q5Pv [data-act="q5PvGo"]'); await p.waitForTimeout(80);
  ok(await p.evaluate(() => !kbzhuNm.db().l['перец болгарский зеленый'] && kbzhuNm.db().log[0].act === 'undo'), 'отмена решения «связь подтверждена»: связь снова не подтверждена, в журнале этапа 4 запись «Решение снято»');
  // права: откат — технолог (admin) или без подключения; редактор только предлагает; остальные — нет
  t = await p.evaluate(() => { const S = kbzhuC1.S, keep = JSON.stringify(S.sy.cfg), o = {};
    o.local = [kbzhuQ5.canRb(), kbzhuQ5.canProp()].join();
    ['admin', 'editor', 'finance', 'viewer'].forEach(r => { Object.assign(S.sy.cfg, { url: 'http://127.0.0.1:9/', name: 'Проверка', code: '00000', role: r }); o[r] = [kbzhuQ5.canRb(), kbzhuQ5.canProp()].join(); });
    S.sy.cfg = JSON.parse(keep); return JSON.stringify(o); });
  ok(t === '{"local":"true,false","admin":"true,false","editor":"false,true","finance":"false,false","viewer":"false,false"}', 'права: откат — технолог (и без подключения), редактор — только предложить, остальные — нет: ' + t);
  ok((await H()) === H0, 'исходная загрузка за всё время не изменилась');
  ok((await p.evaluate(() => kbzhuQ5.db().log.length)) > nLog + 2, 'журнал только рос: ' + (await p.evaluate(() => kbzhuQ5.db().log.length)) + ' записей');
  ok(errs.length === 0, 'ошибок на странице нет' + (errs.length ? ': ' + errs.join('; ') : ''));
  console.log(fail ? 'PWQ52 FAIL ' + fail : 'PWQ52 OK'); await br.close(); process.exit(fail ? 1 : 0);
})();
