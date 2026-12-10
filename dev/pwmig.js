/* v104: «Загрузка с нуля» и «Итог миграции»: строка результата после спецификации и .docx, повторная загрузка тех же файлов без дублей,
   сверка с исходным файлом (списки с названиями), отчёт CSV совпадает с экраном, одна запись «миграция завершена» в журнале общей базы. SHOT=<папка> */
const { chromium } = require(process.env.PW_MODULE || 'playwright');
const path = require('path'), assert = require('assert'), vm = require('vm'), fs = require('fs');
const { startGas } = require('./sync/gasserver');
const SRC = process.argv[2] || 'kbzhu.html', errs = [], sleep = ms => new Promise(r => setTimeout(r, ms)), SHOT = process.env.SHOT;
(async () => {
  const gs = await startGas(); vm.runInContext('setup()', gs.gas.ctx);
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, args: ['--no-sandbox'] });
  const T = await (await browser.newContext({ viewport: { width: 1280, height: 1000 }, acceptDownloads: true })).newPage(); T.on('pageerror', e => errs.push(e.message));
  await T.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort()); await T.goto('file://' + path.resolve(SRC));
  await T.evaluate(() => { localStorage.clear(); localStorage.setItem('kbzhu:tab', 'sync'); localStorage.setItem('kbzhu:whatsnew', '999'); }); await T.reload();
  await T.waitForSelector('#syConn'); await T.fill('#sy-url', gs.url); await T.fill('#sy-name', 'Технолог'); await T.fill('#sy-code', 'adm-5678'); await T.click('[data-act="syConnect"]');
  await T.waitForFunction(() => kbzhuSpec.S.sy.loaded && kbzhuSpec.S.sy.files && kbzhuSpec.S.sy.files.ready, null, { timeout: 30000 });
  const cab = async () => { await T.evaluate(() => document.querySelector('#tabs [data-tab="sync"]').click()); await sleep(300); await T.click('[data-act="cabSeg"][data-s="sys"]'); await T.waitForSelector('#migCard'); if (await T.$('[data-act="migOpen"]')) { await T.click('[data-act="migOpen"]'); await sleep(400); } };
  const spec = async () => {
    await T.setInputFiles('#specFile', 'fixtures/spec/spec_test.xlsx'); await T.waitForSelector('#specCard'); if (await T.$('[data-act="specReg"]')) await T.selectOption('[data-act="specReg"]', '');
    while (await T.$('#specCard [data-act="specTake"]')) await T.click('#specCard [data-act="specTake"]'); if (await T.$('[data-act="specNewAll"]')) await T.click('[data-act="specNewAll"]');
    if (await T.$eval('[data-act="specApply"]', b => b.disabled)) { await T.click('#specCard [data-act="specCancel"]'); return false; } await T.click('[data-act="specApply"]'); await sleep(400); return true;
  };
  const res = async k => (await T.textContent('#migRes-' + k)).trim(), recs = () => T.evaluate(() => Object.keys(kbzhuSpec.S.recipes).length);
  await cab(); assert.ok(/ещё не загружено/.test(await res('spec')));
  assert.deepStrictEqual(await T.$$eval('.migsteps>li>b', e => e.map(x => x.textContent)), ['База сырья и КБЖУ', 'Блюда из спецификации 1С', 'Дубли и блюда без номера ТТК', 'ТТК .docx на карточки', 'Цены и закупки 1С', 'Карантин и подтверждение', 'Сверка']);
  await spec(); await cab(); assert.ok(/^создано 3, обновлено 0, пропущено 1 \(ошибка в спецификации: 1\)\. новое сырьё: \d+/.test(await res('spec')), await res('spec'));
  assert.ok(/без номера ТТК: 1/.test(await res('dups')), await res('dups'));
  await T.setInputFiles('#ttkFile', 'fixtures/spec/ttk381.docx'); await T.waitForSelector('#ttkCard'); await T.click('#ttkCard [data-act="ttkCreate"]'); await sleep(400);
  await cab(); assert.ok(/^создано 0, обновлено 1, пропущено 0/.test(await res('docx')), await res('docx'));
  assert.deepStrictEqual(await T.evaluate(() => [document.querySelector('#migNoTtk').textContent, document.querySelector('#migNoPrice').textContent]), ['2', '3']);
  console.log('1 OK: шаги по порядку; спецификация: «' + await res('spec') + '»; .docx: «' + await res('docx') + '»; без ТТК 2, без цены 3');
  // повторный прогон тех же файлов
  const again = await spec(); await T.setInputFiles('#ttkFile', 'fixtures/spec/ttk381.docx'); await T.waitForSelector('#ttkCard'); await T.click('#ttkCard [data-act="ttkCreate"]'); await sleep(400);
  assert.strictEqual(await recs(), 3, 'дублей нет'); await cab(); if (again) assert.ok(/^создано 0/.test(await res('spec')), await res('spec'));
  console.log('2 OK: повторная загрузка спецификации и .docx: карт по-прежнему 3' + (again ? ' («' + await res('spec') + '»)' : ' (спецификация: загружать нечего)'));
  const C = await T.evaluate(() => kbzhuMig.check()); assert.deepStrictEqual([C.dishUniq, C.dishFound, C.dishMiss.length], [4, 3, 1]); assert.ok(/^Запеканка тест 100г \(ТТК №151\) — ошибка в спецификации: сырья 20082 г на выход 100 г$/.test(C.dishMiss[0]), C.dishMiss[0]); assert.strictEqual(C.ingFound + C.ingMiss.length, C.ingSrc);
  assert.ok(/^блюд в файлах 4 \(строк 4\), найдено 3; сырья в файлах \d+, найдено \d+/.test(await res('check')), await res('check'));
  // удалённая карта видна в сверке по названию
  await T.evaluate(() => { const S = kbzhuSpec.S, id = Object.keys(S.recipes).find(i => /Булочка/.test(S.recipes[i].name)); S.recipes[id].arch = true; }); await cab();
  assert.ok(/Булочка без номера/.test(await T.textContent('#migMissDish')), 'расхождение — списком с названием');
  await T.evaluate(() => { const S = kbzhuSpec.S, id = Object.keys(S.recipes).find(i => /Булочка/.test(S.recipes[i].name)); delete S.recipes[id].arch; }); await cab();
  console.log('3 OK: сверка: блюд в файле', C.dishUniq, 'найдено', C.dishFound, '; сырья', C.ingSrc, 'сопоставлено', C.ingFound, '; пропавшее блюдо показано по названию');
  // отчёт совпадает с экраном
  const scr = await T.$$eval('#migSum tbody tr', e => e.map(r => [r.cells[0].textContent, r.cells[1].textContent]));
  const [dl] = await Promise.all([T.waitForEvent('download'), T.click('[data-act="migCsv"]')]); const csv = fs.readFileSync(await dl.path(), 'utf8').replace(/^﻿/, '').split('\r\n');
  scr.forEach(([k, v], i) => assert.strictEqual(csv[2 + i], k + ';' + v));
  assert.ok(csv.includes('Без ТТК (2)') && csv.includes('Без номера ТТК (1)'), csv.join('|'));
  fs.mkdirSync('/tmp/shots4', { recursive: true }); fs.copyFileSync(await dl.path(), '/tmp/shots4/Итог миграции.csv');      /* каталог создаёт сам тест */
  console.log('4 OK: отчёт CSV: ' + scr.length + ' строк совпадают с экраном, списки проблемных позиций на месте');
  const log0 = gs.gas.rows('Журнал').filter(r => r[2] === 'миграция завершена').length; assert.strictEqual(log0, 0);
  await T.click('[data-act="migLog"]'); await T.waitForSelector('#migDone', { timeout: 30000 }).catch(async e => { console.log('MSG', await T.evaluate(() => [document.querySelector('#migMsg') && document.querySelector('#migMsg').textContent, JSON.stringify(kbzhuSpec.S.sy.info)])); throw e; });
  const L = gs.gas.rows('Журнал').filter(r => r[2] === 'миграция завершена'); assert.strictEqual(L.length, 1); assert.ok(/^устройство: Linux, Chrome$/.test(L[0][4]) && /^блюд 3, карт 3, .*без ТТК 2, без цены 3/.test(L[0][5]) && L[0][1] === 'Технолог', JSON.stringify(L[0]));
  assert.strictEqual(await T.$('[data-act="migLog"]'), null, 'вторая запись не делается');
  if (SHOT) { await T.evaluate(() => document.querySelectorAll('#migCard details').forEach(d => { if (/migL0|migNoNum/.test(d.id)) d.open = true; })); const c = await T.$('#migCard'); await c.screenshot({ path: SHOT + '/mig-steps.png' }); }
  console.log('5 OK: «миграция завершена» — одна запись в журнале: ' + L[0][4] + ' · ' + L[0][5].slice(0, 80) + '…');
  assert.deepStrictEqual(errs, []); console.log('PWMIG OK'); await browser.close(); process.exit(0);
})().catch(e => { console.error('FAIL', e); process.exit(1); });
