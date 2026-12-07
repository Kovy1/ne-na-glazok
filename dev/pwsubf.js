/* 103.4: подпапки меню. Технолог создаёт, переносит, переименовывает, двигает и удаляет подпапки; число блюд и средние папки — вместе с подпапками;
   скрипт общей базы прежний (подпапка — папка «Папка › Подпапка»); редактор, шеф и гость видят вложенность, менять не могут; телефон 360 px — без горизонтального скролла.
   OLD=<страница прежней версии> — дополнительно: прежняя версия у другого технолога подпапки не теряет. */
const { chromium } = require(process.env.PW_MODULE || 'playwright');
const path = require('path'), assert = require('assert'), vm = require('vm');
const { startGas } = require('./sync/gasserver');
const SRC = process.argv[2] || 'kbzhu.html';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const errs = [], SHOT = process.env.SHOT;
(async () => {
  const gs = await startGas();
  vm.runInContext('setup()', gs.gas.ctx);
  const E = 'ed-1234', A = 'adm-5678', V = 'view-3456';
  const post = b => JSON.parse(gs.gas.post(Object.assign({ rid: 'rid-' + Math.random().toString(36).slice(2) + '-abcdef', by: 'Технолог' }, b)).text);
  const dishes = [['r-1', 'Борщ', 'Первые блюда'], ['r-2', 'Плов', 'Вторые блюда'], ['r-3', 'Котлета мясная', 'Вторые блюда'], ['r-4', 'Гуляш', 'Вторые блюда'], ['r-5', 'Треска запечённая', 'Рыбные']];
  assert.ok(post({ op: 'publish', code: A, items: [{ kind: 'ing', sid: 'i-aaa', name: 'Сырьё', baseRev: 0, json: { name: 'Сырьё', p: 10, f: 5, c: 8, kind: 'table', source: '', price: 150, priceUnit: 'kg', packG: 1000 } }].concat(dishes.map(d => ({ kind: 'rec', sid: d[0], name: d[1], baseRev: 0, json: { name: d[1], output: 200, rows: [{ ing: 'i-aaa', in: 'Сырьё', net: 200, gross: 220, share: 100 }], ref: {}, ttk: {}, sell: { main: 100 } } }))) }).ok);
  assert.ok(post({ op: 'layPut', code: A, cats: ['Первые блюда', 'Вторые блюда', 'Рыбные'].map(n => ({ n, r: dishes.filter(d => d[2] === n).map(d => d[0]) })) }).ok);
  const srv = () => gs.gas.parseOut(gs.gas.get({ a: 'lay', code: A, by: 'x' })).data.cats.map(c => c.n + ':' + c.r.length).join(', ');
  const srvIs = async (w, m) => { for (let i = 0; i < 40 && srv() !== w; i++) await sleep(250); assert.strictEqual(srv(), w, m); };
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, args: ['--no-sandbox'] });
  const mk = async (name, src, w) => {
    const ctx = await browser.newContext({ viewport: { width: w || 1280, height: 1000 } }), page = await ctx.newPage();
    page.on('pageerror', e => errs.push(name + ': ' + e.message));
    await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    await page.goto('file://' + path.resolve(src || SRC));
    await page.evaluate(() => { localStorage.clear(); localStorage.setItem('kbzhu:tab', 'sync'); });
    await page.reload(); await page.waitForSelector('#view > *'); return page;
  };
  const connect = async (page, name, code) => {
    await page.fill('#sy-url', gs.url); await page.fill('#sy-name', name); await page.fill('#sy-code', code); await page.click('[data-act="syConnect"]');
    await page.waitForFunction(() => { const e = document.querySelector('#sym-conn'); return e && !e.hidden && /Подключено/.test(e.textContent); }, null, { timeout: 30000 });
  };
  const toMenu = async p => { await p.evaluate(() => document.querySelector('#tabs [data-tab="menu"]').click()); await p.waitForSelector('.mfold', { state: 'attached' }); };
  const folders = p => p.evaluate(() => { document.querySelectorAll('#mExtra,#mFolders').forEach(d => d.open = true); });
  const tree = p => p.evaluate(() => [...document.querySelectorAll('#mList .mfold')].map(d => (d.parentElement.closest('.mfold') ? '>' : '') + d.querySelector('.mft').textContent + ':' + d.querySelector('summary .sysub').textContent.split(' ')[0]).join(', '));
  const cid = (p, n) => p.evaluate(n => (kbzhuLay.cats().find(c => c.name === n) || {}).id, n);
  const flash = p => p.evaluate(() => document.body.innerText);
  const add = async (p, n) => { await folders(p); await p.fill('#mNewCat', n); await p.click('[data-act="mCatAdd"]'); await sleep(200); await folders(p); };

  const T = await mk('admin'); await connect(T, 'Технолог', A);
  await T.waitForFunction(() => kbzhuLay.cats().length === 3 && Object.values(kbzhuLay.S.recipes).filter(r => r.cat).length === 5, null, { timeout: 20000 });
  await toMenu(T); await folders(T);
  // 1. «+ Подпапка»
  const v2 = await cid(T, 'Вторые блюда');
  await T.click(`[data-act="mCatSub"][data-cat="${v2}"]`);
  assert.strictEqual(await T.$eval('#mNewPar', e => e.value), v2);
  await add(T, 'Мясные');
  assert.strictEqual(await tree(T), 'Первые блюда:1, Вторые блюда:3, >Мясные:0, Рыбные:1');
  // то же название в той же папке — нельзя, в другой — можно; пустое и длинное — нельзя
  await add(T, 'мясные'); assert.ok(/уже есть подпапка/.test(await flash(T)));
  await add(T, 'Очень длинное название подпапки меню, которое не поместится'); assert.ok(/Слишком длинно/.test(await flash(T)));
  assert.strictEqual((await T.evaluate(() => kbzhuLay.cats().length)), 4);
  await T.selectOption('#mNewPar', await cid(T, 'Первые блюда')); await add(T, 'Мясные');
  assert.strictEqual(await tree(T), 'Первые блюда:1, >Мясные:0, Вторые блюда:3, >Мясные:0, Рыбные:1');
  console.log('1 OK: создание подпапок');
  // 2. перенос блюд: выбором папки у блюда и «Перенести показанные»
  const mv = async (dish, cat) => { await T.evaluate(([d, c]) => { const id = Object.keys(kbzhuLay.S.recipes).find(k => kbzhuLay.S.recipes[k].name === d), s = document.querySelector('#mList .mrow[data-rid="' + id + '"] .mcat'); s.value = c; s.dispatchEvent(new Event('change', { bubbles: true })); }, [dish, cat]); await sleep(200); };
  const meat = await cid(T, 'Вторые блюда › Мясные');
  await mv('Гуляш', meat);
  await T.fill('#msearch', 'котлета'); await sleep(400);
  assert.strictEqual(await tree(T), 'Вторые блюда:1', 'поиск: пустые подпапки скрыты');
  await T.selectOption('#mMoveSel', meat); await T.click('#mMoveBtn'); await T.click('#mMoveBtn'); await sleep(300);
  assert.strictEqual(await tree(T), 'Вторые блюда:1, >Мясные:1');
  await T.fill('#msearch', ''); await sleep(400);
  assert.strictEqual(await tree(T), 'Первые блюда:1, >Мясные:0, Вторые блюда:3, >Мясные:2, Рыбные:1', 'папка считает и подпапки');
  console.log('2 OK: блюда в подпапке');
  // 3. готовая папка — внутрь другой; папку с подпапками внутрь другой не перенести (поля нет)
  await folders(T);
  assert.strictEqual(await T.$(`[data-act="mCatPar"][data-cat="${v2}"]`), null);
  await T.selectOption(`[data-act="mCatPar"][data-cat="${await cid(T, 'Рыбные')}"]`, v2); await sleep(300);
  assert.strictEqual(await tree(T), 'Первые блюда:1, >Мясные:0, Вторые блюда:4, >Мясные:2, >Рыбные:1');
  // порядок: подпапка — среди своих, папка — вместе с подпапками
  await folders(T); await T.click(`[data-act="mCatUp"][data-cat="${await cid(T, 'Вторые блюда › Рыбные')}"]`); await sleep(200);
  await folders(T); await T.click(`[data-act="mCatUp"][data-cat="${v2}"]`); await sleep(200);
  assert.strictEqual(await tree(T), 'Вторые блюда:4, >Рыбные:1, >Мясные:2, Первые блюда:1, >Мясные:0');
  // переименование папки: подпапки идут за ней
  await folders(T); await T.fill(`[data-act="mCatName"][data-cat="${v2}"]`, 'Горячее'); await T.press(`[data-act="mCatName"][data-cat="${v2}"]`, 'Tab'); await sleep(300);
  await srvIs('Горячее:1, Горячее › Рыбные:1, Горячее › Мясные:2, Первые блюда:1, Первые блюда › Мясные:0');
  console.log('3 OK: перенос, порядок, переименование; общая база —', srv());
  if (SHOT) { await T.evaluate(() => { document.querySelector('#mExtra').open = false; scrollTo(0, 0); }); await T.setViewportSize({ width: 1600, height: 1000 }); await sleep(3500); await T.screenshot({ path: SHOT + '/menu-1600.png', fullPage: true }); await folders(T); await T.locator('#mFolders').screenshot({ path: SHOT + '/folders-1280.png' }); }
  // 4. папку с подпапками удалить и объединить нельзя; блюда удалённой подпапки — в папку
  await T.click(`[data-act="mCatDel"][data-cat="${v2}"]`); assert.ok(/есть подпапки/.test(await flash(T)));
  await folders(T); await T.selectOption('[data-act="mMergeFrom"]', v2); await folders(T); await T.selectOption('[data-act="mMergeTo"]', await cid(T, 'Первые блюда')); await T.click('[data-act="mMergeGo"]'); await sleep(200);
  assert.ok(/«Горячее» есть подпапки/.test(await flash(T))); assert.strictEqual(await T.evaluate(() => kbzhuLay.cats().length), 5);
  const fish = await cid(T, 'Горячее › Рыбные'); await folders(T);
  await T.click(`[data-act="mCatDel"][data-cat="${fish}"]`); await T.click(`[data-act="mCatDel"][data-cat="${fish}"]`); await sleep(300);
  assert.strictEqual(await tree(T), 'Горячее:4, >Мясные:2, Первые блюда:1, >Мясные:0');
  const want = 'Горячее:2, Горячее › Мясные:2, Первые блюда:1, Первые блюда › Мясные:0';
  await srvIs(want);
  // перезагрузка страницы: подпапки на месте
  await T.reload(); await toMenu(T); await sleep(1500); assert.strictEqual(await tree(T), 'Горячее:4, >Мясные:2, Первые блюда:1, >Мясные:0'); assert.strictEqual(srv(), want);
  console.log('4 OK: удаление, объединение, перезагрузка');
  // 5. редактор и шеф: вложенность видна, правки папок нет; телефон без горизонтального скролла
  for (const [n, c, w] of [['Редактор', E, 1280], ['Шеф', V, 360], ['Технолог', A, 360]]) {
    const P = await mk(n, null, w); await connect(P, n, c);
    await P.waitForFunction(() => kbzhuLay.cats().length === 4 && Object.values(kbzhuLay.S.recipes).filter(r => r.cat).length === 5, null, { timeout: 25000 });
    await toMenu(P).catch(async e => { console.log(n, w, await P.evaluate(() => kbzhuLay.S.tab + ' | ' + document.querySelector('#view').innerText.slice(0, 500))); throw e; }); await sleep(400);
    assert.strictEqual(await tree(P), c === A ? 'Горячее:4, >Мясные:2, Первые блюда:1, >Мясные:0' : 'Горячее:4, >Мясные:2, Первые блюда:1', n);
    assert.strictEqual(!!(await P.$('#mFolders')), c === A, n + ': блок «Папки меню»');
    if (c === A) await folders(P);
    const over = await P.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert.ok(over <= 0, n + ': скролл ' + over);
    if (SHOT && c === A) { await P.locator('#mFolders').screenshot({ path: SHOT + '/folders-360.png' }); await P.evaluate(() => { document.querySelector('#mExtra').open = false; document.querySelector('.mfold').scrollIntoView(); scrollBy(0, -120); }); await sleep(300); await P.screenshot({ path: SHOT + '/menu-360.png' }); }
    await P.context().close();
  }
  assert.strictEqual(srv(), want);
  console.log('5 OK: редактор, шеф, технолог на телефоне');
  // 6. гость: заголовок папки с общим числом, под ним подпапка
  const gm = gs.gas.parseOut(gs.gas.get({ a: 'menu' })); console.log('гость, ответ скрипта:', JSON.stringify((gm.data || gm).cats.map(c => c.n)));
  const G = await mk('guest');
  await G.evaluate(u => { localStorage.setItem('kbzhu:gmenu', u); }, JSON.stringify({ d: gm.data || gm, at: Date.now() }));
  const gh = await G.evaluate(() => window.kbzhuGm.list ? window.kbzhuGm.list(JSON.parse(localStorage.getItem('kbzhu:gmenu')).d) : '');
  assert.deepStrictEqual([...gh.matchAll(/<h([34])[^>]*>([^<]*)/g)].map(m => m[1] + m[2]), ['3Горячее · 4', '4Мясные · 2', '3Первые блюда · 1']);
  console.log('6 OK: меню гостя');
  // 7. папки Диска: блюдо подпапки не уводит «Разложить как в облаке», «Взять папки с Диска» не создаёт дубль; новый файл — в папку подпапки, а если её нет — в папку раздела
  const dr = await T.evaluate(() => {
    const S = kbzhuLay.S, keep = S.sy.files, rec = n => Object.values(S.recipes).find(r => r.name === n), out = {};
    const set = dirs => { S.sy.files = { ready: true, regs: [{ id: 'main', name: 'Волгоград' }], dirs: dirs.map((n, i) => ({ id: 'd' + i, name: n, reg: 'main' })), files: [{ id: 'f1', kind: 'main', name: 'Гуляш.docx', dir: 'd0', reg: 'main' }, { id: 'f2', kind: 'main', name: 'Борщ.docx', dir: 'd0', reg: 'main' }] }; };
    const moved = () => kbzhuLay.plan().items.filter(x => x.title).map(x => S.recipes[x.id].name + '→' + x.title);
    set(['2.Горячее']); out.a = [kbzhuLay.target(rec('Гуляш')).dir, moved()];
    set(['2.Горячее', '3.Мясные']); out.b = [kbzhuLay.target(rec('Гуляш')).dir, kbzhuLay.target(rec('Плов')).dir, kbzhuLay.known('Мясные'), kbzhuLay.known('Салаты')];
    S.sy.files = keep; return out;
  });
  assert.deepStrictEqual(dr, { a: ['d0', ['Борщ→Горячее']], b: ['d1', 'd0', true, false] }, JSON.stringify(dr));
  console.log('7 OK: папки Диска');
  if (process.env.OLD) {
    const O = await mk('old', process.env.OLD); await connect(O, 'Технолог 2', A);
    await O.waitForFunction(() => kbzhuLay.cats().length === 4, null, { timeout: 25000 }); await O.evaluate(() => kbzhuLay.refresh()); await sleep(2500);
    assert.strictEqual(srv(), want); await toMenu(O); console.log('8 OK: прежняя версия —', await tree(O));
  }
  assert.deepStrictEqual(errs, []);
  console.log('PWSUBF OK'); await browser.close(); process.exit(0);
})().catch(e => { console.error('FAIL', e); process.exit(1); });
