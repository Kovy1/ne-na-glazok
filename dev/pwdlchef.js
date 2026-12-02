/* Шеф-повар скачивает ТТК из меню так же, как технолог: кнопка в строке блюда → выбор юридического лица → файл с его реквизитами; кнопка «ТТК» (файл в облаке) осталась */
const { chromium } = require(process.env.PW_MODULE || 'playwright');
const path = require('path'), assert = require('assert'), vm = require('vm'), cp = require('child_process');
const { startGas } = require('./sync/gasserver');
const SRC = process.argv[2] || 'kbzhu.html';
const errs = [];
(async () => {
  const gs = await startGas();
  vm.runInContext('setup()', gs.gas.ctx);
  const A = 'adm-5678';
  const post = b => JSON.parse(gs.gas.post(Object.assign({ rid: 'rid-' + Math.random().toString(36).slice(2) + '-abcdef', by: 'Технолог' }, b)).text);
  assert.ok(post({ op: 'publish', code: A, items: [
    { kind: 'ing', sid: 'i-aaa', name: 'Свёкла', baseRev: 0, json: { name: 'Свёкла', p: 1.5, f: 0.1, c: 8.8, kind: 'table', source: '' } },
    { kind: 'rec', sid: 'r-111', name: 'Борщ', baseRev: 0, json: { name: 'Борщ', output: 250, rows: [{ ing: 'i-aaa', in: 'Свёкла', net: 100, share: 100 }], ref: {}, ttk: { num: '15' }, sell: { main: 150 } } },
  ] }).ok);
  const le = post({ op: 'dirput', code: A, kind: 'le', j: { name: 'Василёк', org: 'ООО «Василёк»', head: 'Директор', headName: 'Козлов К.К.', regs: [], active: true } });
  assert.ok(le.ok, JSON.stringify(le));
  const u = { code: 'view-3456' };      /* общий код шеф-повара */

  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 }, acceptDownloads: true }); const P = await ctx.newPage();
  P.on('pageerror', e => errs.push(e.message));
  await P.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await P.goto('file://' + path.resolve(SRC));
  await P.evaluate(() => { localStorage.clear(); localStorage.setItem('kbzhu:tab', 'sync'); });
  await P.reload(); await P.waitForSelector('#syConn');
  await P.fill('#sy-url', gs.url); await P.fill('#sy-name', 'Шеф Иванов'); await P.fill('#sy-code', u.code);
  await P.click('[data-act="syConnect"]');
  await P.waitForFunction(() => { const e = document.querySelector('#sym-conn'); return e && !e.hidden && /Подключено/.test(e.textContent); }, null, { timeout: 30000 });
  await P.click('#tabMenu');
  await P.waitForSelector('.mrow .mmore', { timeout: 20000 });
  await P.click('.mrow .mmore summary');
  assert.ok(/ТТК в облаке/.test(await P.textContent('.mrow .mpop [data-act="mOpen"]')), 'пункт «ТТК в облаке» остался');
  assert.ok(/Скачать \.docx/.test(await P.textContent('.mrow .mpop [data-act="mDl"]')), 'пункт «Скачать .docx» в меню «⋯»');
  await P.click('.mrow .mpop [data-act="mDl"]'); await P.waitForSelector('dialog.dg[open]');
  await P.waitForFunction(() => /Василёк/.test(document.querySelector('dialog.dg [data-act="dgLe"]')?.textContent || ''), null, { timeout: 15000 });
  assert.strictEqual(await P.locator('dialog.dg [data-act="dgMkOpen"]').count(), 0, 'шеф юрлица не создаёт');
  await P.selectOption('dialog.dg [data-act="dgLe"]', { label: 'Василёк — ООО «Василёк»' });
  const [dl] = await Promise.all([P.waitForEvent('download'), P.click('dialog.dg [data-act="dgGo"]')]);
  const doc = cp.execFileSync('python3', ['-I', '-c', 'import zipfile,sys;print(zipfile.ZipFile(sys.argv[1]).read("word/document.xml").decode("utf-8"))', await dl.path()], { maxBuffer: 1 << 26 }).toString();
  assert.ok(/Василёк/.test(doc) && /Козлов/.test(doc) && /Борщ/.test(doc), 'в файле ТТК «Борщ» с реквизитами выбранного юрлица');
  console.log('1 OK: шеф-повар скачал ТТК из меню под юрлицо «Василёк»');
  // просмотр: «Скачать .docx» и «Файл в облаке»
  await P.click('.mrow .mmore summary'); await P.click('.mrow .mpop [data-act="mView"]'); await P.waitForSelector('[data-tv="dl"]');
  assert.strictEqual(await P.locator('[data-tv="cloud"]').count(), 1, 'в просмотре осталась кнопка «Файл в облаке»');
  console.log('2 OK: в просмотре есть скачивание и файл в облаке');
  assert.deepStrictEqual(errs, []);
  console.log('PWDLCHEF OK'); await browser.close(); process.exit(0);
})().catch(e => { console.error('FAIL', e); process.exit(1); });
