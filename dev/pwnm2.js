/* Этап 4 (4.2, 4.3, 4.5): экран «Смешанные номенклатуры» по сохранённой истории цен, решения и их влияние.
   История — как после прежних загрузок: к «Лук репчатый» отнесены «Лук репчатый очищенный» и «Лук репчатый свежий» (цена усреднена 43,33),
   «Перец болгарский зеленый» связан с «Перец болгарский красный» по похожести, «Соус сырный» связан точно.
   Проверяется: группа и причина, «Не сейчас», «Это одно и то же» с причиной, «Отвязать», «Создать отдельное сырьё», ранее созданные связи
   (признаки, отвязка, перепривязка), «Связи с 1С» в карточке сырья, строки прихода фудкоста, источник цены, покрытие; история цен не переписывается. */
const { chromium } = require(process.env.PW_MODULE || 'playwright'); const path = require('path');
(async () => {
  const br = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, args: ['--no-sandbox'] });
  const p = await (await br.newContext({ viewport: { width: 1300, height: 1000 } })).newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  let fail = 0; const ok = (c, m) => { console.log((c ? 'ok  ' : 'FAIL') + ' ' + m); if (!c) fail++; };
  const T = s => p.evaluate(s => { const e = document.querySelector(s); return e ? e.textContent.replace(/[\u00a0\u202f\u2009]/g, ' ').replace(/\s+/g, ' ').trim() : ''; }, s);
  const openAll = () => p.evaluate(() => document.querySelectorAll('details.pgroup').forEach(d => d.open = true));
  await p.goto('file://' + path.resolve(process.argv[2] || 'kbzhu.html'));
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('kbzhu:tab', 'fc'); }); await p.reload();
  await p.waitForFunction(() => window.kbzhuFc && kbzhuFc.S.fc.ld && window.kbzhuNm, null, { timeout: 20000 });
  const OBJ = 'Столовая при Областной больнице № 1';
  const NOV = { region: 'main', from: '2026-11-01', to: '2026-11-30', at: Date.UTC(2026, 10, 30, 9), file: 'Закупки 11.2026.xls', wh: OBJ, obj: OBJ, rule: 'avg', sup: ['ИП Овощи', 'ООО Соусы'], it: [
    { ing: 'i_onion', nm: 'Лук репчатый очищенный (+1)', pr: 43.33, pn: ['Лук репчатый очищенный', 'Лук репчатый свежий'], ln: [['2026-11-03', 0, 60, 10, 0], ['2026-11-10', 0, 35, 20, 1]] },
    { ing: 'i_pepR', nm: 'Перец болгарский зеленый свеж', pr: 270, ln: [['2026-11-06', 0, 270, 3]] },
    { ing: 'i_sauce', nm: 'Соус сырный', pr: 373.94, ln: [['2026-11-05', 1, 373.94, 2]] }] };
  const sl = await p.evaluate(([NOV, OBJ]) => {
    const S = kbzhuFc.S, I = (n, pr) => ({ name: n, p: 1, f: 1, c: 1, kind: 'table', source: '', price: pr, priceSrc: '1С 01.11.2026 – 30.11.2026: ' + n });
    S.ings.i_onion = I('Лук репчатый', 43.33); S.ings.i_pepR = I('Перец болгарский красный свеж.', 270); S.ings.i_sauce = I('Соус сырный', 373.94);
    const sl = kbzhuFc.slug(OBJ); S.cfg['ph_main_20261101_20261130_' + sl] = JSON.parse(JSON.stringify(NOV));
    const s = S.fc.sel; s.objs = [OBJ]; s.obj = sl; s.objName = OBJ; s.from = '2026-11-01'; s.to = '2026-11-30';
    S.tab = 'base'; S.bsub = 'price'; S.pview = 'tbl'; kbzhuC1.render(); return sl;
  }, [NOV, OBJ]);
  const histJ = () => p.evaluate(sl => JSON.stringify(kbzhuFc.S.cfg['ph_main_20261101_20261130_' + sl]), sl);
  const H0 = await histJ();
  const links = () => p.evaluate(sl => { const R = kbzhuFcPh.ops(sl, '2026-11-01', '2026-11-30'); const o = {}; R.ph.forEach(v => { o[v.nm] = v.ingL; }); return o; }, sl);
  // вкладка и группа
  ok(/Смешанные номенклатуры · 1/.test(await T('.pbar')), 'в «Ценах» вкладка «Смешанные номенклатуры · 1»');
  await p.click('.pbar [data-act="pview"][data-k="nm"]'); await p.waitForSelector('#nmView');
  let t = await T('.nmgrp[data-g="i_onion"]');
  ok(/«Лук репчатый» ← 2 поз\. 1С/.test(t) && /Требует решения/.test(t) && /Почему смешанная: разные названия; обработка \(очищенный \/ неочищенный\): очищенный \/ не указано; состояние \(свежий \/ замороженный\): не указано \/ свежий/.test(t), 'группа лука: «Требует решения», почему смешанная');
  ok(/Лук репчатый очищенный.*строк: 1.*03\.11\.2026.*10,00 кг.*60,00 ₽\/кг.*600,00 ₽.*ИП Овощи/.test(t) && /Лук репчатый свежий.*строк: 1.*10\.11\.2026.*20,00 кг.*35,00 ₽\/кг.*700,00 ₽/.test(t), 'по каждой позиции: строки, дата, количество, цена, сумма, поставщик');
  ok(/связь создана загрузкой цен «Закупки 11\.2026\.xls»/.test(t) && /кто загрузил — в загрузке не записано/.test(t), 'видно, чем и когда создана текущая связь (автор в старой загрузке не записан — так и сказано)');
  let L = await links(); ok(L['Лук репчатый очищенный'] === '' && L['Лук репчатый свежий'] === '', 'до решения строки лука в фудкосте без связи');
  t = await T('#nmView #nmCov');
  ok(/Связано\s*1 поз\. · 747,88 ₽/.test(t) && /Требует решения\s*2 поз\. · 1 300,00 ₽/.test(t) && /Признаки различаются — не в расчёте до подтверждения\s*1 поз\. · 810,00 ₽/.test(t) && /Без связи\s*0 поз\./.test(t), 'покрытие: связано 1 (соус), требует решения 2 (лук), признаки различаются отдельно 1 (перец зелёный → красный, 810 ₽)');
  // «Не сейчас»
  await p.click('.nmgrp[data-g="i_onion"] [data-act="nmLater"]'); await p.waitForTimeout(60);
  ok((await p.evaluate(() => kbzhuNm.groups()[0].st)) === 'open' && (await p.evaluate(() => kbzhuNm.db().log[0].act)) === 'later', '«Не сейчас»: группа осталась в списке, запись в журнале');
  // «Это одно и то же»: без причины нельзя, с причиной — отметка; история не переписана
  await p.click('.nmgrp[data-g="i_onion"] [data-act="nmSame"]'); await p.waitForSelector('#nmAsk');
  await p.click('#nmAsk [data-act="nmSameGo"]'); await p.waitForTimeout(60);
  ok((await p.evaluate(() => kbzhuNm.groups()[0].st)) === 'open', 'без причины не подтверждается');
  await p.fill('#nmAsk textarea', 'проверка на складе: один и тот же лук');
  await p.click('#nmAsk [data-act="nmSameGo"]'); await p.waitForTimeout(60); await openAll();
  t = await T('.nmgrp[data-g="i_onion"]');
  ok(/Подтверждено: одно и то же/.test(t) && /решение: пользователь этого устройства, \d\d\.\d\d\.\d{4} \d\d:\d\d · причина: проверка на складе/.test(t), 'после подтверждения видно: автор, время, причина');
  ok((await histJ()) === H0 && (await p.evaluate(() => kbzhuC1.ppk('i_onion'))) === 43.33, 'история и цена в базе не пересчитаны, не усреднены заново');
  L = await links(); ok(L['Лук репчатый очищенный'] === 'i_onion' && L['Лук репчатый свежий'] === 'i_onion', 'строки прихода лука связаны с «Лук репчатый» по решению');
  t = await p.evaluate(() => kbzhuFcPh.src('i_onion') && [...document.querySelectorAll('.prow')].length);
  // источник цены: какие позиции дали цену
  await p.evaluate(() => { kbzhuC1.S.pview = 'tbl'; kbzhuC1.render(); });
  t = await p.evaluate(() => { const d = document.querySelector('.prow[data-iid="i_onion"] details.psrc'); d.open = true; return d.textContent.replace(/\s+/g, ' '); });
  ok(/Позиция 1С: Лук репчатый очищенный; Лук репчатый свежий · подтверждено «Это одно и то же»: пользователь этого устройства/.test(t), 'источник цены: обе позиции 1С и отметка решения');
  // «Отвязать» — обратно раздельно, строки без связи
  await p.evaluate(() => { kbzhuC1.S.pview = 'nm'; kbzhuC1.render(); }); await openAll();
  await p.click('.nmgrp[data-g="i_onion"] [data-act="nmOffAll"]'); await p.waitForTimeout(60); await openAll();
  L = await links(); ok(L['Лук репчатый очищенный'] === '' && L['Лук репчатый свежий'] === '' && (await p.evaluate(() => kbzhuNm.groups()[0].st)) === 'split', '«Отвязать»: обе позиции без связи, раздельно');
  t = await p.evaluate(() => { kbzhuC1.S.pview = 'tbl'; kbzhuC1.render(); const d = document.querySelector('.prow[data-iid="i_onion"] details.psrc'); d.open = true; return d.textContent.replace(/\s+/g, ' '); });
  ok(/несколько разных позиций 1С: цена посчитана по ним вместе при прежней загрузке; нужно решение/.test(t), 'источник цены предупреждает: цена в базе — от прежней смешанной загрузки');
  await p.evaluate(() => { kbzhuC1.S.pview = 'nm'; kbzhuC1.render(); }); await openAll();
  // «Создать отдельное сырьё»: свежий лук — своё сырьё с ценой своих строк; очищенный — вернуть связь вручную
  await p.click('.nmgrp[data-g="i_onion"] .nmpos[data-k="лук репчатый свежий"] [data-act="nmOwn"]');
  await p.click('.nmgrp[data-g="i_onion"] .nmpos[data-k="лук репчатый свежий"] [data-act="nmOwn"]'); await p.waitForTimeout(100); await openAll();
  const own = await p.evaluate(() => { const e = kbzhuNm.db().l['лук репчатый свежий'], S = kbzhuC1.S; return { s: e.s, nm: S.ings[e.ing].name, pk: kbzhuC1.ppk(e.ing), id: e.ing }; });
  ok(own.s === 'own' && own.nm === 'Лук репчатый свежий' && own.pk === 35, 'отдельное сырьё «Лук репчатый свежий» с ценой своих строк 35 ₽/кг');
  await p.fill('.nmgrp[data-g="i_onion"] .nmpos[data-k="лук репчатый очищенный"] .ipi', 'Лук репчатый'); await p.waitForSelector('.nmgrp[data-g="i_onion"] .nmpos[data-k="лук репчатый очищенный"] .ipo[data-v="i_onion"]');
  await p.click('.nmgrp[data-g="i_onion"] .nmpos[data-k="лук репчатый очищенный"] .ipo[data-v="i_onion"]'); await p.waitForTimeout(60);
  L = await links(); ok(L['Лук репчатый очищенный'] === 'i_onion' && L['Лук репчатый свежий'] === own.id, 'фудкост: очищенный → «Лук репчатый», свежий → своё сырьё; цены не смешаны');
  const C = await p.evaluate(sl => { const r = kbzhuFc.calc(sl, '2026-11-01', '2026-11-30'); const a = r.ings.i_onion, b = Object.values(r.ings).find(x => x.name === 'Лук репчатый свежий'); return { a: a && [a.rec.kg, a.rec.sum], b: b && [b.rec.kg, b.rec.sum] }; }, sl);
  ok(C.a && C.a[0] === 10 && C.a[1] === 600 && C.b && C.b[0] === 20 && C.b[1] === 700, 'анализ фудкоста: «Лук репчатый» 10 кг / 600 ₽ (60 ₽/кг), «Лук репчатый свежий» 20 кг / 700 ₽ (35 ₽/кг)');
  // карточка сырья: «Связи с 1С»
  await p.evaluate(() => { const S = kbzhuC1.S; S.pview = 'tbl'; S.pbuy = 'i_onion'; kbzhuC1.render(); });
  t = await T('#nmLinks');
  ok(/Связи с 1С · 2/.test(t) && /Лук репчатый очищенный.*единица: нет в файле.*статус: связь подтверждена.*пользователь этого устройства.*ноя 2026: 60,00 ₽\/кг, 10,00 кг/.test(t) && /Лук репчатый свежий.*статус: отдельное сырьё → «Лук репчатый свежий»/.test(t), 'карточка «Закупки» сырья: «Связи с 1С» — названия, единица, история цен, статус, автор');
  // 4.3 ранее созданные связи: отдельно, признаки, отвязать и перепривязать вручную
  await p.evaluate(() => { const S = kbzhuC1.S; S.pbuy = ''; S.pview = 'nm'; kbzhuC1.render(); });
  t = await T('#nmAuto');
  ok(/Ранее созданные связи без подтверждения · 1/.test(t) && /Перец болгарский зеленый свеж → Перец болгарский красный свеж\./.test(t) && /синоним не сохранён, связь из загрузки, но признаки различаются: сорт \/ сортность: зеленый ≠ красный — не в расчёте до подтверждения · создана 30\.11\.2026/.test(t), 'ранее созданная связь показана отдельно: что связано и когда создано');
  ok(/Совпадает: состояние \(свежий \/ замороженный\): свежий/.test(t) && /Различается: сорт \/ сортность: зеленый ≠ красный/.test(t), 'совпавшие и различающиеся признаки');
  ok((await histJ()) === H0, 'ничего не удалено автоматически: история цен прежняя');
  L = await links(); ok(L['Перец болгарский зеленый свеж'] === '', 'v101.1: связь зелёный → красный до подтверждения не в расчёте (и не удалена: видна в списке)');
  await p.click('#nmAuto [data-act="nmOffOne"]'); await p.waitForTimeout(60);
  L = await links(); ok(L['Перец болгарский зеленый свеж'] === '' && /Таких связей нет/.test(await T('#nmAuto')), 'отвязано вручную: строки перца без связи');
  t = await T('#nmView #nmCov');
  ok(/Связано\s*3 поз\. · 2 047,88 ₽/.test(t) && /Требует решения\s*0 поз\./.test(t) && /Признаки различаются — не в расчёте до подтверждения\s*0 поз\./.test(t) && /Без связи\s*1 поз\. · 810,00 ₽/.test(t), 'покрытие после решений: связано 3, без связи 1 (перец, 810 ₽)');
  await p.evaluate(() => kbzhuNm.set([{ nm: 'Перец болгарский зеленый свеж', u: '' }], '', '', '', 'undo')); await p.evaluate(() => kbzhuC1.render());
  await p.fill('#nmAuto .ipi', 'Перец'); await p.waitForSelector('#nmAuto .ipo[data-v="i_pepR"]');
  await p.evaluate(() => { kbzhuC1.S.ings.i_pepG = { name: 'Перец болгарский зеленый', p: 1, f: 1, c: 1, kind: 'table', source: '' }; });
  await p.fill('#nmAuto .ipi', 'зеленый'); await p.waitForSelector('#nmAuto .ipo[data-v="i_pepG"]'); await p.click('#nmAuto .ipo[data-v="i_pepG"]'); await p.waitForTimeout(60);
  L = await links(); ok(L['Перец болгарский зеленый свеж'] === 'i_pepG' && (await p.evaluate(() => kbzhuNm.db().l['перец болгарский зеленый свеж'].s)) === 'link', 'перепривязано вручную к «Перец болгарский зеленый»');
  // журнал решений
  await openAll(); t = await T('#nmLog');
  ok(/Журнал решений · \d+/.test(t) && /Не сейчас/.test(t) && /Это одно и то же.*причина: проверка на складе/.test(t) && /Отвязано/.test(t) && /Создано отдельное сырьё/.test(t) && /Перепривязано/.test(t), 'журнал: кто, когда, что решено');
  ok((await histJ()) === H0, 'сохранённая загрузка цен за всё время не изменилась');
  ok(errs.length === 0, 'ошибок на странице нет' + (errs.length ? ': ' + errs.join('; ') : ''));
  console.log(fail ? 'PWNM2 FAIL ' + fail : 'PWNM2 OK'); await br.close(); process.exit(fail ? 1 : 0);
})();
