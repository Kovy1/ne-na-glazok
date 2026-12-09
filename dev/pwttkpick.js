/* v104.1/v105: ТТК из облака вручную. Файл с чужим номером и другим названием сам не привязывается («ТТК без блюда»); технолог выбирает его
   из карточки блюда — состав из файла, название и номер из 1С прежние, номер документа виден отдельно; повторная загрузка из облака
   считает файл привязанным. Второй файл — из списка «ТТК без блюда» → «Привязать к блюду…». Привязка уходит в общую базу. */
const { chromium } = require(process.env.PW_MODULE || 'playwright');
const path = require('path'), assert = require('assert'), vm = require('vm');
const { startGas } = require('./sync/gasserver'), { docx } = require('./fixtures/spec/mkdocx');
const SRC = process.argv[2] || 'kbzhu.html', errs = [], sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const gs = await startGas(); vm.runInContext('setup()', gs.gas.ctx); let q = 0;
  const post = b => JSON.parse(gs.gas.post(Object.assign({ rid: 'rid-tp-' + (++q) + '-abcdef', code: 'adm-5678', by: 'Технолог' }, b)).text);
  const up = (num, dish, out) => { const r = post({ op: 'upload', name: 'ТТК №' + num + ' ' + dish + '.docx', b64: docx(num, dish + '» 1/' + out + 'гр', [['Говядина', 80], ['Лук', 10], ['Морковь', 15]], ['Выход', String(out)]).toString('base64'), dir: '', reg: '' }); assert.ok(r.ok, JSON.stringify(r)); };
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, args: ['--no-sandbox'] });
  const mk = async (code, name) => { const T = await (await browser.newContext({ viewport: { width: 1280, height: 950 } })).newPage(); T.on('pageerror', e => errs.push(e.message)); await T.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    await T.goto('file://' + path.resolve(SRC)); await T.evaluate(() => { localStorage.clear(); localStorage.setItem('kbzhu:tab', 'sync'); localStorage.setItem('kbzhu:whatsnew', '999'); }); await T.reload();
    await T.waitForSelector('#syConn'); await T.fill('#sy-url', gs.url); await T.fill('#sy-name', name); await T.fill('#sy-code', code); await T.click('[data-act="syConnect"]');
    await T.waitForFunction(() => kbzhuSpec.S.sy.loaded && kbzhuSpec.S.sy.files && kbzhuSpec.S.sy.files.ready, null, { timeout: 30000 }); return T; };
  const T = await mk('adm-5678', 'Технолог');
  await T.setInputFiles('#specFile', 'fixtures/spec/spec_test.xlsx'); await T.waitForSelector('#specCard'); if (await T.$('[data-act="specReg"]')) await T.selectOption('[data-act="specReg"]', '');
  while (await T.$('#specCard [data-act="specTake"]')) await T.click('#specCard [data-act="specTake"]'); if (await T.$('[data-act="specNewAll"]')) await T.click('[data-act="specNewAll"]'); await T.click('[data-act="specApply"]'); await sleep(400);
  await T.evaluate(() => kbzhuSpec.pub()); await T.waitForFunction(() => Object.values(kbzhuSpec.S.sy.map.rec).filter(m => m.rev > 0).length === Object.keys(kbzhuSpec.S.recipes).length, null, { timeout: 30000 });
  const R = await T.evaluate(() => Object.keys(kbzhuSpec.S.recipes).map(i => ({ i, n: kbzhuSpec.S.recipes[i].name, num: kbzhuSpec.S.recipes[i].ttk.num || '' })));
  const A = R.find(x => x.num), Bd = R.find(x => x !== A && kbzhuSpec_no(x)); function kbzhuSpec_no(x) { return true; }
  up('9', 'Солянка сборная мясная', 250); up('10', 'Каша особая', 200);
  const bulkPlan = async () => { await T.evaluate(() => kbzhuSpec.files()); for (let k = 0; k < 20 && !(await T.evaluate(() => !!kbzhuSpec.S.sy.bulk)); k++) { await T.waitForFunction(() => { const b = kbzhuSpec.S.sy.busy; return !b.send && !b.refresh && !b.pull && !kbzhuSpec.S.sy.bulkPre; }, null, { timeout: 30000 }); await T.evaluate(() => kbzhuSpec.bulk()); await sleep(500); } await T.waitForFunction(() => kbzhuSpec.S.sy.bulk && kbzhuSpec.S.sy.bulk.st === 'ready', null, { timeout: 60000 }); const p = await T.evaluate(() => { const P = kbzhuSpec.S.sy.bulk.plan; return { into: P.cards.filter(c => c.into).length, free: P.cards.filter(c => !c.into).length, skips: P.skips.length }; }); await T.evaluate(() => { kbzhuSpec.S.sy.bulk = null; }); return p; };
  assert.deepStrictEqual(await bulkPlan(), { into: 0, free: 2, skips: 0 });
  console.log('1 OK: файлы №9 и №10 сами не привязываются: «ТТК без блюда» 2');
  // из карточки блюда
  await T.evaluate(i => kbzhuSpec.open(i), A.i); await T.waitForSelector('#tpCard [data-act="tpOpen"]'); await T.click('#tpCard [data-act="tpOpen"]'); await T.waitForSelector('#tpRows .trow');
  await T.fill('#tpQ', 'солянка'); await sleep(300); assert.strictEqual(await T.$$eval('#tpRows .trow', e => e.length), 1);
  await T.click('#tpRows [data-act="tpUse"]'); await T.waitForSelector('#ttkCard', { timeout: 30000 }); await T.waitForSelector('#tpCmp'); assert.ok(/Привязать/.test(await T.innerText('#ttkCard')), await T.innerText('#ttkCard'));
  const n0 = R.length; await T.click('#tpGo'); await sleep(500);
  let c = await T.evaluate(i => { const r = kbzhuSpec.S.recipes[i]; return [Object.keys(kbzhuSpec.S.recipes).length, r.name, r.ttk.num, r.ttk.docnum, !!r.ttk.file, kbzhuSpec.st(i), r.rows.length, document.querySelector('.cmeta') ? document.querySelector('.cmeta').textContent : '']; }, A.i);
  assert.deepStrictEqual(c.slice(0, 7), [n0, A.n, A.num, '9', true, 'ok', 3]); assert.ok(/в документе ТТК №9/.test(c[7]), c[7]);
  console.log('2 OK: из карточки выбран файл №9: карт по-прежнему', n0, ', название и номер из 1С (' + A.num + ') прежние, «в документе ТТК №9», «ТТК загружена»');
  assert.deepStrictEqual(await bulkPlan(), { into: 0, free: 1, skips: 1 });
  // из «ТТК без блюда»
  const Bi = await T.evaluate(a => Object.keys(kbzhuSpec.S.recipes).find(i => i !== a && kbzhuSpec.st(i) === 'no'), A.i); assert.ok(Bi);
  await T.evaluate(() => { const y = kbzhuSpec.S.sy; y.creg = ''; y.cin = true; y.cdir = 'all'; y.noDish = true; }); await T.evaluate(() => document.querySelector('#tabs [data-tab="calc"]').click()); await sleep(300); await T.click('[data-act="segTab"][data-tab="cloud"]');
  await T.waitForSelector('#syFNoDish [data-act="tpBind"]', { timeout: 15000 }); assert.ok(/Каша особая/.test(await T.textContent('#syFNoDish')) && !/Солянка/.test(await T.textContent('#syFNoDish')), await T.textContent('#syFNoDish'));
  await T.click('#syFNoDish [data-act="tpBind"]'); await T.waitForSelector('#tpDish'); await T.selectOption('#tpDish', Bi); await T.click('[data-act="tpBindGo"]'); await T.waitForSelector('#tpCmp', { timeout: 30000 });
  await T.click('#tpGo'); await sleep(500);
  assert.deepStrictEqual(await T.evaluate(i => [Object.keys(kbzhuSpec.S.recipes).length, kbzhuSpec.st(i), kbzhuSpec.S.recipes[i].ttk.docnum], Bi), [n0, 'ok', '10']);
  assert.deepStrictEqual(await bulkPlan(), { into: 0, free: 0, skips: 2 });
  console.log('3 OK: из «ТТК без блюда» файл №10 привязан к выбранному блюду; повторная загрузка: 2 «уже есть», без блюда 0');
  await T.evaluate(() => kbzhuSpec.pub()); await T.waitForFunction(() => !Object.keys(kbzhuSpec.S.sy.map.rec).some(k => { const m = kbzhuSpec.S.sy.map.rec[k]; return !(m.rev > 0) || m.dirty; }), null, { timeout: 30000 }).catch(() => {}); await sleep(1500);
  const E = await mk('ed-1234', 'Редактор'); await sleep(800);
  const e = await E.evaluate(() => Object.values(kbzhuSpec.S.recipes).filter(r => r.ttk.file).map(r => r.ttk.docnum).sort()); assert.deepStrictEqual(e, ['10', '9']);
  console.log('4 OK: привязки ушли в общую базу: редактор видит обе');
  assert.deepStrictEqual(errs, []); console.log('PWTTKPICK OK'); await browser.close(); process.exit(0);
})().catch(e => { console.error('FAIL', e); process.exit(1); });
