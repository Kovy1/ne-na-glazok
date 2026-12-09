/* v104: спецификация загружена для региона, файл ТТК в облаке общий (без региона): «Загрузить все карты из облака» привязывает файл к карте региона,
   второй раз файл — «уже есть», а не «ТТК без блюда»; карта одна, регион у неё прежний. */
const { chromium } = require(process.env.PW_MODULE || 'playwright');
const path = require('path'), assert = require('assert'), vm = require('vm'), fs = require('fs');
const { startGas } = require('./sync/gasserver');
const SRC = process.argv[2] || 'kbzhu.html', errs = [], sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const gs = await startGas(); vm.runInContext('setup()', gs.gas.ctx); let q = 0;
  const post = b => JSON.parse(gs.gas.post(Object.assign({ rid: 'rid-ttkreg-' + (++q) + '-abcdef', code: 'adm-5678', by: 'Технолог' }, b)).text);
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, args: ['--no-sandbox'] });
  const T = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage(); T.on('pageerror', e => errs.push(e.message)); await T.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await T.goto('file://' + path.resolve(SRC));
  await T.evaluate(() => { localStorage.clear(); localStorage.setItem('kbzhu:v1', JSON.stringify({ ings: {}, recipes: {}, cfg: { regions: { list: [{ id: 'main', name: 'Волгоград' }, { id: 'msk', name: 'Москва' }] } } })); localStorage.setItem('kbzhu:tab', 'sync'); localStorage.setItem('kbzhu:whatsnew', '999'); }); await T.reload();
  await T.waitForSelector('#syConn'); await T.fill('#sy-url', gs.url); await T.fill('#sy-name', 'Технолог'); await T.fill('#sy-code', 'adm-5678'); await T.click('[data-act="syConnect"]');
  await T.waitForFunction(() => kbzhuSpec.S.sy.loaded && kbzhuSpec.S.sy.files && kbzhuSpec.S.sy.files.ready, null, { timeout: 30000 });
  await T.setInputFiles('#specFile', 'fixtures/spec/spec_test.xlsx'); await T.waitForSelector('#specCard'); await T.selectOption('[data-act="specReg"]', 'main');
  while (await T.$('#specCard [data-act="specTake"]')) await T.click('#specCard [data-act="specTake"]'); if (await T.$('[data-act="specNewAll"]')) await T.click('[data-act="specNewAll"]'); await T.click('[data-act="specApply"]'); await sleep(400);
  const id = await T.evaluate(() => Object.keys(kbzhuSpec.S.recipes).find(i => /381/.test(kbzhuSpec.S.recipes[i].ttk.num || ''))); assert.ok(id);
  assert.deepStrictEqual(await T.evaluate(i => [kbzhuSpec.S.recipes[i].reg, kbzhuSpec.st(i)], id), ['main', 'no']);
  await T.evaluate(() => kbzhuSpec.pub()); await T.waitForFunction(() => Object.values(kbzhuSpec.S.sy.map.rec).filter(m => m.rev > 0).length === Object.keys(kbzhuSpec.S.recipes).length, null, { timeout: 30000 });
  const r = post({ op: 'upload', name: 'ТТК №381 Борщ.docx', b64: fs.readFileSync('fixtures/spec/ttk381.docx').toString('base64'), dir: '', reg: '' }); assert.ok(r.ok, JSON.stringify(r));
  const bulk = async () => { await T.evaluate(() => kbzhuSpec.files()); await T.evaluate(() => kbzhuSpec.bulk()); await T.waitForFunction(() => kbzhuSpec.S.sy.bulk && kbzhuSpec.S.sy.bulk.st === 'ready', null, { timeout: 60000 }); return T.evaluate(() => { const P = kbzhuSpec.S.sy.bulk.plan; return { into: P.cards.filter(c => c.into).map(c => c.into), free: P.cards.filter(c => !c.into).length, skips: P.skips.length }; }); };
  let p = await bulk(); assert.deepStrictEqual(p, { into: [id], free: 0, skips: 0 });
  const n0 = await T.evaluate(() => Object.keys(kbzhuSpec.S.recipes).length);
  await T.evaluate(() => kbzhuSpec.bulkGo()); await T.waitForFunction(() => kbzhuSpec.S.sy.bulk && kbzhuSpec.S.sy.bulk.st === 'done', null, { timeout: 60000 });
  assert.deepStrictEqual(await T.evaluate(i => [Object.keys(kbzhuSpec.S.recipes).length, kbzhuSpec.S.recipes[i].reg, kbzhuSpec.st(i), kbzhuSpec.S.sy.bulk.tied], id), [n0, 'main', 'ok', 1]);
  console.log('1 OK: общий файл ТТК привязан к карте Волгограда, карт по-прежнему', n0);
  p = await bulk(); assert.deepStrictEqual(p, { into: [], free: 0, skips: 1 });
  console.log('2 OK: второй раз файл — «уже есть», «ТТК без блюда» нет');
  assert.deepStrictEqual(errs, []); console.log('PWTTKREG OK'); await browser.close(); process.exit(0);
})().catch(e => { console.error('FAIL', e); process.exit(1); });
