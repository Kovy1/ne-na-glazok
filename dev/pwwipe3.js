/* v104: «Начать заново» с базой сырья (без общей базы): пункт «База сырья и КБЖУ» тянет за собой ТТК и цены, предупреждение о нормах потерь,
   названиях и привязках 1С; копия проверяется по файлу (чужая или устаревшая не принимается) и содержит всё это; что остаётся — списком и на деле. SHOT=<папка> */
const { chromium } = require(process.env.PW_MODULE || 'playwright');
const path = require('path'), assert = require('assert'), fs = require('fs');
const SRC = process.argv[2] || 'kbzhu.html', errs = [], sleep = ms => new Promise(r => setTimeout(r, ms)), SHOT = process.env.SHOT;
const seed = () => ({
  ings: { i1: { name: 'Лук репчатый', p: 1.4, f: 0, c: 10, kind: 'table', source: '', price: 40, loss: { cold: 16 }, aliases: ['лук репчатый свеж', 'лук реп'] },
    i2: { name: 'Морковь', p: 1.3, f: 0.1, c: 7, kind: 'table', source: '', loss: { cold: 20 } }, i3: { name: 'Соль', p: 0, f: 0, c: 0, kind: 'table', source: '' } },
  recipes: { r1: { name: 'Суп луковый', output: 250, rows: [{ rid: 'a', ing: 'i1', net: 80, share: 100 }], ttk: { num: '5' }, sell: { main: 90 }, cat: 'c0' } },
  cfg: { menu: { cats: [{ id: 'c0', name: 'Супы' }, { id: 'c1', name: 'Салаты' }] }, regions: { list: [{ id: 'main', name: 'Волгоград' }, { id: 'msk', name: 'Москва' }] } }
});
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, args: ['--no-sandbox'] });
  const P = await (await browser.newContext({ viewport: { width: 1280, height: 1000 }, acceptDownloads: true })).newPage(); P.on('pageerror', e => errs.push(e.message));
  await P.route(/^https?:/, r => r.abort()); await P.goto('file://' + path.resolve(SRC));
  await P.evaluate(d => { localStorage.clear(); localStorage.setItem('kbzhu:v1', JSON.stringify(d)); localStorage.setItem('kbzhu:tab', 'sync'); localStorage.setItem('kbzhu:whatsnew', '999'); localStorage.setItem('kbzhu:c1mass', '{"яйцо":55}'); localStorage.setItem('kbzhu:nmlk', JSON.stringify({ l: { 'лук репчатый свеж кг': { ing: 'i1', how: 'conf', e: 1 } }, log: [] })); }, seed());
  await P.reload(); await P.waitForSelector('#wipeCard');
  await P.click('[data-act="wpOpen"]'); await P.click('[data-act="wpSel"][data-k="ing"]');
  const t = await P.innerText('#wipeCard');
  assert.ok(await P.$eval('[data-act="wpSel"][data-k="rec"]', b => b.checked && b.disabled) && await P.$eval('[data-act="wpSel"][data-k="price"]', b => b.checked && b.disabled), 'база сырья тянет ТТК и цены');
  assert.ok(/нормы потерь \(2 поз\.\), запомненные названия из 1С \(2 у 1 поз\.\) и привязки позиций 1С к сырью \(1\)/.test(t), t);
  assert.ok(/Останется:/.test(t) && /регионы: 2/.test(t) && /папки меню: 2/.test(t) && /журнал изменений/.test(t) && /обсуждения/.test(t) && !/база сырья: \d/.test(t), t);
  console.log('1 OK: пункт «База сырья и КБЖУ», предупреждение и список «Останется»');
  assert.ok(await P.$eval('[data-act="wpWord"]', b => b.disabled));
  const [dl] = await Promise.all([P.waitForEvent('download'), P.click('[data-act="wpSave"]')]); const f = await dl.path();
  const bk = JSON.parse(fs.readFileSync(f, 'utf8'));
  assert.deepStrictEqual([bk.ings.i1.loss.cold, bk.ings.i2.loss.cold, bk.ings.i1.aliases.length, Object.keys(bk.nm), bk.ls['kbzhu:c1mass'], bk.recipes.r1.name], [16, 20, 2, ['лук репчатый свеж кг'], '{"яйцо":55}', 'Суп луковый']);
  fs.writeFileSync('/tmp/wp3-bad.json', '{"kind":"ne-na-glazok-backup","recipes":{},"ings":{}}'); fs.writeFileSync('/tmp/wp3-txt.json', 'не json');
  const chk = async (file, re, why) => { await P.setInputFiles('#wpChk', file); await P.waitForFunction(s => { const e = document.querySelector('#wpChkRes.bad'); return !!e && new RegExp(s).test(e.textContent); }, re, { timeout: 15000 }).catch(() => {}); assert.ok(new RegExp(re).test(await P.textContent('#wpChkRes')), why); };      /* ждём текст новой проверки, а не класс от прошлой */
  await chk('/tmp/wp3-txt.json', 'не читается', 'нечитаемая копия');
  await chk('/tmp/wp3-bad.json', 'карт: в копии 0, сейчас 1', 'чужая копия');
  await P.evaluate(() => { kbzhuWipe.S.ings.i4 = { name: 'Перец', p: 1, f: 0, c: 5, kind: 'table', source: '' }; });
  await chk(f, 'позиций сырья: в копии 3, сейчас 4', 'устаревшая копия');
  assert.ok(await P.$eval('[data-act="wpWord"]', b => b.disabled));
  await P.evaluate(() => { delete kbzhuWipe.S.ings.i4; });
  await P.setInputFiles('#wpChk', f); await P.waitForSelector('#wpChkRes.ok'); assert.ok(/нормы потерь 2, названия 1С 2, привязки 1С 1/.test(await P.textContent('#wpChkRes')));
  if (SHOT) await P.screenshot({ path: SHOT + '/wipe-ing.png', fullPage: false, clip: await P.$eval('#wipeCard', e => { e.scrollIntoView(); const r = e.getBoundingClientRect(); return { x: 0, y: Math.max(0, r.top - 10), width: 1280, height: Math.min(990, r.height + 20) }; }) });
  console.log('2 OK: копия проверена по файлу; нечитаемая, чужая и устаревшая не принимаются; в копии нормы потерь, названия и привязки 1С');
  await P.fill('[data-act="wpWord"]', 'очистить'); await P.click('[data-act="wpGo"]'); await P.waitForFunction(() => !kbzhuWipe.job() && !document.querySelector('#wipeCard .wsteps')); await sleep(700);
  await P.reload(); await P.waitForSelector('#wipeCard');
  const r = await P.evaluate(() => { const S = kbzhuWipe.S, d = JSON.parse(localStorage.getItem('kbzhu:v1')); return [Object.keys(S.ings).length, Object.keys(S.recipes).length, kbzhuWipe.cats().length, kbzhuWipe.regs().length, Object.keys(kbzhuWipe.nm()).length, localStorage.getItem('kbzhu:c1mass') || '', Object.keys(d.ings || {}).length]; });
  assert.deepStrictEqual(r, [0, 0, 2, 2, 0, '', 0]);
  console.log('3 OK: база сырья, ТТК, цены и привязки 1С удалены; папки меню и регионы на месте');
  assert.deepStrictEqual(errs, []); console.log('PWWIPE3 OK'); await browser.close(); process.exit(0);
})().catch(e => { console.error('FAIL', e); process.exit(1); });
