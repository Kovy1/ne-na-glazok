/* Этап 4 (4.1, 4.4, 4.5): загрузка цен 1С не склеивает разные номенклатуры.
   Автоматически — только точное название, сохранённый синоним (без противоречащих признаков) и подтверждённая связь; похожесть — «Требует решения».
   Разные позиции 1С (название или единица) на одно сырьё — группа «Требует решения»: не загружается, не усредняется.
   «Это одно и то же» — только с причиной; «Это разные позиции» — раздельно; массовое «новое сырьё» — предпросмотр, подтверждение, журнал.
   Повторная загрузка того же файла новых связей не создаёт. Покрытие видно, загрузка остального не блокируется. Модельные данные в форме отчёта «Закупки» 1С. */
const { chromium } = require(process.env.PW_MODULE || 'playwright'); const path = require('path');
(async () => {
  const br = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, args: ['--no-sandbox'] });
  const p = await (await br.newContext({ viewport: { width: 1300, height: 1000 } })).newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  let fail = 0; const ok = (c, m) => { console.log((c ? 'ok  ' : 'FAIL') + ' ' + m); if (!c) fail++; };
  const T = s => p.evaluate(s => { const e = document.querySelector(s); return e ? e.textContent.replace(/[   ]/g, ' ').replace(/\s+/g, ' ').trim() : ''; }, s);
  await p.goto('file://' + path.resolve(process.argv[2] || 'kbzhu.html'));
  await p.evaluate(() => { localStorage.clear(); }); await p.reload();
  await p.waitForFunction(() => window.kbzhuC1 && window.kbzhuNm);
  const W = 'столовая при Областной больнице № 1';
  /* позиция: [название, единица, [[дата, поставщик, цена, количество], …]] */
  const POS = [
    ['Лук репчатый очищенный', 'кг', [['03.11.2026', 'ИП Овощи', 60, 10]]],
    ['Лук репчатый свежий', 'кг', [['10.11.2026', 'ИП Овощи', 35, 20]]],
    ['Перец болгарский зеленый свеж', 'кг', [['06.11.2026', 'ИП Овощи', 270, 3]]],
    ['Перец черный молотый', 'кг', [['06.11.2026', 'ООО Специи', 900, 1]]],
    ['Соус сырный', 'кг', [['05.11.2026', 'ООО Соусы', 373.94, 2]]],
    ['Соус сырный Хайнц фас пач', 'кг', [['05.11.2026', 'ООО Соусы', 410, 1]]],
    ['Молоко 3,2%', 'кг', [['04.11.2026', 'Молзавод', 80, 10]]],
    ['Молоко 2,5%', 'кг', [['04.11.2026', 'Молзавод', 76, 10]]],
    ['Ветчина вес', 'кг', [['12.11.2026', 'Мясокомбинат', 247.13, 6.5]]],
    ['Ветчина фас 0,4 кг', 'кг', [['12.11.2026', 'Мясокомбинат', 260, 4]]],
    ['Сок томатный', 'л', [['14.11.2026', 'ООО Соки', 95, 12]]],
    ['Сок томатный', 'кг', [['15.11.2026', 'ООО Соки', 90, 5]]],
    ['Огурец соленый', 'кг', [['16.11.2026', 'ИП Овощи', 113.14, 4]]],
    ['Ананасы кусочки конс фас ж/б', 'кг', [['12.11.2026', 'ООО Консервы', 275.56, 8.5]]],
    ['Гранат свеж', 'кг', [['12.11.2026', 'ИП Овощи', 320, 2]]]
  ];
  const rows = [[], ['Параметры:', 'Период: 01.11.2026 - 30.11.2026'], ['Отбор:', 'Склад Равно "' + W + '"'], [], ['Номенклатура', '', '', 'Единица измерения', '', '', '', 'Количество'], ['Период', '', '', 'Склад', '', 'Партнер', 'Цена', '']];
  POS.forEach(x => { rows.push([x[0], '', '', x[1], '', '', '', x[2].reduce((a, l) => a + l[3], 0)]); x[2].forEach(l => rows.push([l[0] + ' 7:00:00', '', '', W, '', l[1], l[2], l[3]])); });
  const setup = () => p.evaluate(() => {
    const S = kbzhuC1.S, I = (n, al) => ({ name: n, p: 1, f: 1, c: 1, kind: 'table', source: '', aliases: al || [] });
    Object.keys(S.ings).forEach(k => delete S.ings[k]);
    S.ings.i_onion = I('Лук репчатый', ['лук репчатый очищенный', 'лук репчатый свежий']);      /* синонимы, сохранённые прежними загрузками по похожести */
    S.ings.i_pepR = I('Перец болгарский красный свеж.'); S.ings.i_pepB = I('Перец черный молотый');
    S.ings.i_sauce = I('Соус сырный'); S.ings.i_milk = I('Молоко 3,2%'); S.ings.i_ham = I('Ветчина', ['ветчина вес']);
    S.ings.i_juice = I('Сок томатный'); S.ings.i_juice.dens = 1.05; S.ings.i_cuc = I('Огурец свежий', ['огурец соленый']);
    S.ings.i_onion.price = 50; S.ings.i_onion.priceSrc = 'вручную';
  });
  await setup();
  const start = () => p.evaluate(rows => { const S = kbzhuC1.S; kbzhuC1.start(kbzhuC1.parse(rows), 'Закупки 11.2026.xlsx'); return S.c1.items.map((x, i) => ({ nm: S.c1.parsed.items[i].name, u: S.c1.parsed.items[i].unit, how: x.how, st: kbzhuC1.row(x).st, ing: x.ing })); }, rows);
  const by = (L, nm, u) => L.find(o => o.nm === nm && (!u || o.u === u)) || {};
  let L = await start();
  // 4.1 автоматически — только точное и синоним
  ok(by(L, 'Перец черный молотый').st === 'ok' && by(L, 'Перец черный молотый').how === 'exact', 'точное название связано автоматически');
  ok(by(L, 'Ветчина вес').st === 'ok' && by(L, 'Ветчина вес').how === 'alias', 'сохранённый синоним связан автоматически');
  ok(!L.some(o => o.st === 'ok' && o.how === 'fuzzy'), 'по похожести не принято ни одной позиции');
  ok(by(L, 'Перец болгарский зеленый свеж').st === 'check' && by(L, 'Соус сырный Хайнц фас пач').st === 'check' && by(L, 'Ветчина фас 0,4 кг').st === 'check', 'перец зелёный (база — красный), соус «Хайнц фас», ветчина «фас 0,4 кг»: «Требует решения»');
  ok(by(L, 'Молоко 2,5%').st !== 'ok' && by(L, 'Молоко 3,2%').st === 'ok', 'жирность: молоко 2,5 % не связано с «Молоко 3,2%»; 3,2 % — точное');
  ok(by(L, 'Огурец соленый').st === 'check' && /свежий/.test(await T('#c1Card .c1row[data-i="12"]')) && /синоним сохранён, но различается/.test(await T('#c1Card .c1row[data-i="12"]')), 'синоним «огурец соленый» → «Огурец свежий» сам не связывает: состояние солёный ≠ свежий');
  ok(by(L, 'Лук репчатый очищенный').st === 'mix' && by(L, 'Лук репчатый свежий').st === 'mix', 'лук очищенный и свежий — оба по синониму на одно сырьё: «Требует решения», не загружаются');
  ok(by(L, 'Сок томатный', 'l').st === 'mix' && by(L, 'Сок томатный', 'kg').st === 'mix', 'разные единицы (л и кг) на одно сырьё: автоматически не связываются вместе');
  let t = await T('#c1g-mix');
  ok(/Почему смешанная: разные названия; обработка \(очищенный \/ неочищенный\): очищенный \/ не указано; состояние \(свежий \/ замороженный\): не указано \/ свежий/.test(t), 'группа лука: почему смешанная — названия, обработка, состояние');
  ok(/разные единицы: л, кг/.test(t), 'группа сока: разные единицы');
  // 4.5 покрытие
  const cov = await p.evaluate(() => { const C = kbzhuNm.c1cover(); return { ok: C.ok, need: C.need, cf: C.cf, none: C.none }; });
  const all = POS.reduce((a, x) => a + x[2].reduce((b, l) => b + l[2] * l[3], 0), 0);
  ok(Math.abs(cov.ok.rub + cov.need.rub + cov.cf.rub + cov.none.rub - all) < 0.01 && cov.none.pos === 2 && cov.need.pos === 8 && cov.cf.pos === 1 && cov.ok.pos === 4, 'покрытие: связано ' + cov.ok.pos + ' поз. / требует решения ' + cov.need.pos + ' / признаки различаются ' + cov.cf.pos + ' / без связи ' + cov.none.pos + '; сумма ' + all.toFixed(2) + ' ₽ сходится');
  t = await T('#c1Card #nmCov'); ok(/Связано/.test(t) && /Требует решения/.test(t) && /Без связи/.test(t) && /не блокируется/.test(t), 'покрытие показано в карточке загрузки');
  ok(!(await p.$eval('#c1Card [data-act="c1Review"]', b => b.disabled)), 'загрузка остального не заблокирована');
  // 4.2 «Это одно и то же» (сок) — без причины не подтверждается
  await p.click('.c1mix[data-g="i_juice"] [data-act="c1MixSame"]'); await p.waitForSelector('#nmAsk');
  await p.click('#nmAsk [data-act="c1MixSameGo"]'); await p.waitForTimeout(80);
  ok(/Укажите причину/.test(await T('#toast')) && !(await p.evaluate(() => kbzhuNm.db().l['сок томатный'])), 'без причины «Это одно и то же» не подтверждается');
  await p.fill('#nmAsk textarea', 'Один сок, поставщик пишет то в литрах, то в кг');
  await p.click('#nmAsk [data-act="c1MixSameGo"]'); await p.waitForTimeout(80);
  let E = await p.evaluate(() => kbzhuNm.db().l['сок томатный']);
  ok(E && E.s === 'same' && E.ing === 'i_juice' && E.by && E.at > 0 && /в литрах/.test(E.why) && E.grp.length === 2, 'подтверждено: отметка, автор, время, причина, исходные названия');
  L = await p.evaluate(() => kbzhuC1.S.c1.items.map((x, i) => ({ nm: kbzhuC1.S.c1.parsed.items[i].name, u: kbzhuC1.S.c1.parsed.items[i].unit, st: kbzhuC1.row(x).st })));
  ok(by(L, 'Сок томатный', 'l').st === 'ok' && by(L, 'Сок томатный', 'kg').st === 'ok', 'после решения обе позиции сока готовы к загрузке');
  // лук: «Это разные позиции» → раздельно, затем каждой — отдельное сырьё
  await p.click('.c1mix[data-g="i_onion"] [data-act="c1MixSep"]'); await p.waitForTimeout(80);
  L = await p.evaluate(() => kbzhuC1.S.c1.items.map((x, i) => ({ nm: kbzhuC1.S.c1.parsed.items[i].name, st: kbzhuC1.row(x).st, ing: x.ing })));
  ok(by(L, 'Лук репчатый очищенный').st === 'none' && by(L, 'Лук репчатый свежий').st === 'none' && (await p.evaluate(() => kbzhuNm.db().l['лук репчатый свежий'].s)) === 'sep', '«Это разные позиции»: связь с «Лук репчатый» снята у обеих');
  // 4.4 массовое действие: предпросмотр, подтверждение, журнал
  await p.click('#c1Card [data-act="c1NewAll"]'); await p.waitForSelector('#c1NewAllPv');
  t = await T('#c1NewAllPv');
  ok(/новое сырьё для 4 позиций 1С \(строк закупки: 4, на 4 282,26 ₽\) — будет создано сырья: 4/.test(t) && /полностью совпадающими названием, единицей и упаковкой/.test(t), 'массовое «новое сырьё»: предпросмотр — позиций 4, строк 4, 4 282,26 ₽');
  ok(await p.evaluate(() => kbzhuC1.S.c1.items.every(x => !x.add)), 'до подтверждения ничего не изменилось');
  await p.click('#c1NewAllPv [data-act="c1NewAllGo"]'); await p.waitForTimeout(80);
  const lg = await p.evaluate(() => kbzhuNm.db().log[0]);
  ok(lg.act === 'massNew' && lg.n === 4 && lg.n2 === 4 && Math.abs(lg.rub - 4282.26) < 0.01 && lg.by, 'массовое действие записано в журнал: позиций 4, строк 4, 4 282,26 ₽, автор');
  // загрузка: лук — два разных сырья, цены не усреднены; молоко 2,5 % — отдельно; цена «Лук репчатый» не тронута
  await p.evaluate(() => { const S = kbzhuC1.S; S.c1.items.forEach(x => { const r = kbzhuC1.row(x); if (r.st === 'check') { x.skip = true; } }); kbzhuC1.render(); });
  await p.click('#c1Card [data-act="c1Review"]'); await p.click('[data-act="c1Apply"]'); await p.waitForTimeout(300);
  const H = await p.evaluate(() => { const S = kbzhuC1.S, b = S.cfg[Object.keys(S.cfg).filter(k => /^ph_/.test(k))[0]]; return { it: b.it.map(x => ({ nm: S.ings[x.ing].name, pr: x.pr, pn: x.pn || null, pu: x.pu || null })), onion: kbzhuC1.ppk('i_onion') }; });
  const ho = n => H.it.find(x => x.nm === n) || {};
  ok(ho('Лук репчатый очищенный').pr === 60 && ho('Лук репчатый свежий').pr === 35 && !H.it.some(x => x.nm === 'Лук репчатый'), 'лук очищенный 60 ₽/кг и свежий 35 ₽/кг — две позиции, цены не усреднены (раньше было бы 43,33)');
  ok(H.onion === 50, 'цена «Лук репчатый» в базе не тронута');
  ok(ho('Сок томатный').pn && ho('Сок томатный').pn.length === 2 && JSON.stringify(ho('Сок томатный').pu) === '["l","kg"]', 'сок: две позиции под решением «одно и то же», у каждой строки своя позиция и единица (поле pu)');
  // повторная загрузка того же файла: новых связей и синонимов нет
  const cnt = () => p.evaluate(() => ({ nm: Object.keys(kbzhuNm.db().l).length, al: Object.values(kbzhuC1.S.ings).reduce((a, i) => a + (i.aliases || []).length, 0), log: kbzhuNm.db().log.length }));
  const c0 = await cnt(); L = await start(); const c1 = await cnt();
  ok(JSON.stringify(c0) === JSON.stringify(c1), 'повторная загрузка того же файла: решений ' + c1.nm + ', синонимов ' + c1.al + ', журнал ' + c1.log + ' — без изменений');
  ok(!L.some(o => o.st === 'mix') && by(L, 'Лук репчатый очищенный').how === 'conf' && by(L, 'Лук репчатый очищенный').ing !== 'i_onion' && by(L, 'Лук репчатый свежий').ing !== by(L, 'Лук репчатый очищенный').ing, 'повторно: лук очищенный и свежий — каждый к своему сырью, не к «Лук репчатый»');
  ok(by(L, 'Сок томатный', 'l').how === 'conf' && by(L, 'Сок томатный', 'kg').how === 'conf', 'повторно: решение «одно и то же» применяется само');
  // ручное подтверждение записывается как подтверждённая связь (одна запись), повторное — ничего не добавляет
  await p.evaluate(() => { const S = kbzhuC1.S, i = S.c1.items.findIndex((x, k) => S.c1.parsed.items[k].name === 'Соус сырный Хайнц фас пач'), x = S.c1.items[i]; x.skip = false; x.ing = 'i_sauce'; x.how = 'manual'; x.remember = false; kbzhuC1.render(); });
  L = await p.evaluate(() => kbzhuC1.S.c1.items.map((x, i) => ({ nm: kbzhuC1.S.c1.parsed.items[i].name, st: kbzhuC1.row(x).st })));
  ok(by(L, 'Соус сырный Хайнц фас пач').st === 'mix' && by(L, 'Соус сырный').st === 'mix', 'ручной выбор того же сырья для второй позиции: снова группа «Требует решения»');
  ok(errs.length === 0, 'ошибок на странице нет' + (errs.length ? ': ' + errs.join('; ') : ''));
  console.log(fail ? 'PWNM1 FAIL ' + fail : 'PWNM1 OK'); await br.close(); process.exit(fail ? 1 : 0);
})();
