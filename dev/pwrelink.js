/* 111.9: карта, которая уже есть в общей базе, а на устройстве потеряла связь с ней, не висит «новой»:
   связь восстанавливается полной сверкой; лишняя копия убирается; своя цена и отличающаяся копия не теряются; недостающая карта приходит снова */
const { chromium } = require(process.env.PW_MODULE || 'playwright');
const path = require('path');
const { startGas } = require('./sync/gasserver');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const SRC = process.argv[2] || 'kbzhu.html';
let fails = 0, n = 0; const errs = [];
const ok = (c, m) => { n++; if (c) console.log('ok   ' + m); else { fails++; console.log('FAIL ' + m); } };
const T_ = (name, price) => ({ name, p: 1, f: 1, c: 1, kind: 'table', source: '', price });
const ref = { label: '', p: null, f: null, c: null, kcal: null, tol: 10, basis: '100' };
const R = (name, ing, net, sell) => { const r = { name, output: 100, reg: 'main', rows: [{ rid: 'a', ing, net, share: 100, tname: 'x' }], ref }; if (sell) r.sell = { main: sell }; return r; };
const seed = { ings: { a1: T_('Мука', 50), a2: T_('Соль', 20) },
  recipes: { r1: R('Блинчики 168г', 'a1', 100, 145), r2: R('Борщ 250г', 'a2', 10), r3: R('Каша 200г', 'a1', 30, 60), r4: R('Плов 150г', 'a1', 70, 90), r5: R('Омлет 90г', 'a2', 5, 80) }, cfg: {} };
(async () => {
  const gs = await startGas();
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, args: ['--no-sandbox'] });
  const mk = async (data) => {
    const P = await (await browser.newContext({ viewport: { width: 1200, height: 1100 } })).newPage();
    P.on('pageerror', e => errs.push(e.message));
    await P.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    await P.addInitScript(() => { window.KBZHU_PUB_WAIT = 1500; });
    await P.goto('file://' + path.resolve(SRC));
    await P.evaluate(d => { localStorage.clear(); localStorage.setItem('kbzhu:tab', 'sync'); localStorage.setItem('kbzhu:whatsnew', '999'); localStorage.setItem('kbzhu:sync', JSON.stringify({ cfg: { pubDocs: false } })); localStorage.setItem('kbzhu:v1', JSON.stringify(d)); }, data);
    await P.reload(); await P.waitForSelector('#syConn');
    await P.fill('#sy-url', gs.url); await P.fill('#sy-name', 'Технолог'); await P.fill('#sy-code', 'adm-5678'); await P.click('[data-act="syConnect"]');
    await P.waitForFunction(() => { const e = document.querySelector('#sym-conn'); return e && !e.hidden && !/Проверяю|Читаю/.test(e.textContent); }, null, { timeout: 30000 }); await sleep(2000);
    return P;
  };
  const until = async (fn, t, what) => { const t0 = Date.now(); while (Date.now() - t0 < (t || 30000)) { if (await fn()) return true; await sleep(200); } console.log('не дождались: ' + what); return false; };
  const txt = (P, s) => P.evaluate(q => { const e = document.querySelector(q); return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; }, s);
  const list = P => P.evaluate(() => [...document.querySelectorAll('#syMine .syrow')].map(r => r.querySelector('b').textContent + ':' + r.querySelector('.syst .tstat').textContent).join(' | '));
  const ls = P => P.evaluate(() => ({ v: JSON.parse(localStorage.getItem('kbzhu:v1')), y: JSON.parse(localStorage.getItem('kbzhu:sync')) }));
  /* правка данных закрытой страницы; f получает {v,y} */
  const hack = async (P, f) => { const u = P.url(); await P.goto('about:blank'); await P.goto(u); await P.evaluate(src => { const v = JSON.parse(localStorage.getItem('kbzhu:v1')), y = JSON.parse(localStorage.getItem('kbzhu:sync')); (0, eval)('(' + src + ')')(v, y); window.addEventListener('pagehide', () => {}); localStorage.setItem('kbzhu:v1', JSON.stringify(v)); localStorage.setItem('kbzhu:sync', JSON.stringify(y)); }, f.toString()); await P.reload(); await P.waitForSelector('#cab'); await sleep(3000); };
  const rows = () => gs.gas.rows('Общая база').length;

  const P = await mk(seed);
  await P.click('#sy-pub'); await until(async () => /Опубликовано: /.test(await txt(P, '#sym-send')), 40000, 'публикация'); await sleep(2000);
  ok(/Мои изменения · 0/.test(await txt(P, '#syMine h2')), 'исходно всё в общей базе');
  const base0 = rows(), names = Object.keys((await ls(P)).v.recipes).length;

  // 1. связь потеряна у трёх карт, четвёртой карты на устройстве нет, номер последней версии уже «получен»; первая сверка новой версии
  await hack(P, (v, y) => {
    const id = s => Object.keys(v.recipes).find(k => v.recipes[k].name.indexOf(s) === 0);
    const b = id('Блинчики'), o = id('Борщ'), k = id('Каша'), p = id('Плов');
    delete y.map.rec[b]; delete y.map.rec[o]; v.recipes[o].sell = { main: 222 };              // цена есть только у вас
    v.recipes.twin1 = JSON.parse(JSON.stringify(v.recipes[k])); v.recipes.twin1.cat = '';       // такая же лишняя копия
    v.recipes.twin2 = JSON.parse(JSON.stringify(v.recipes[id('Омлет')])); v.recipes.twin2.output = 95; // копия с отличием
    delete v.recipes[p]; delete y.map.rec[p]; delete y.fx;
  });
  await until(async () => (await ls(P)).y.fx === 1, 15000, 'полная сверка'); await sleep(1500);
  let L = await list(P), D = await ls(P), byName = s => Object.values(D.v.recipes).filter(r => r.name.indexOf(s) === 0);
  console.log('список:', L);
  ok(!/Блинчики/.test(L), 'такая же карта связалась и не «новая»');
  ok(byName('Блинчики').length === 1, 'карта не удвоилась');
  ok(byName('Каша').length === 1 && !/Каша/.test(L), 'одинаковая лишняя копия убрана');
  ok(byName('Плов').length === 1, 'недостающая карта пришла снова');
  ok(/Борщ 250г:Изменено/.test(L) && byName('Борщ')[0].sell.main === 222, 'своя цена продажи осталась и ждёт публикации');
  ok(byName('Омлет').length === 2 && /Омлет 90г:Новое/.test(L), 'копия с отличием не тронута');
  ok(rows() === base0, 'в общую базу ничего само не ушло');

  // 2. публикация карты, которая уже лежит в общей базе такой же: раньше оставалась «новой» навсегда
  await hack(P, (v, y) => { delete v.recipes.twin2; const b = Object.keys(v.recipes).find(k => v.recipes[k].name.indexOf('Блинчики') === 0); y.map.rec[b] = { sid: 'rmyownsid123', rev: 0, h: '' }; });
  ok(/Блинчики 168г:Новое/.test(await list(P)), 'связь потеряна снова (обычное получение её не чинит)');
  await P.click('#syMine .syrow:has-text("Блинчики") [data-act="syOne"]');
  await until(async () => !/Блинчики/.test(await list(P)) && !/Публикую/.test(await txt(P, '#sym-send')), 20000, 'после публикации связана');
  ok(!/Блинчики/.test(await list(P)), 'после публикации карта связана и ушла из списка');
  ok(rows() === base0, 'дубля в общей базе нет');

  // 3. кнопка «Получить обновления»; карта с запретом «не возвращать» заведена заново
  await hack(P, (v, y) => { const b = Object.keys(v.recipes).find(k => v.recipes[k].name.indexOf('Блинчики') === 0); y.gone['rec|' + y.map.rec[b].sid] = 1; delete y.map.rec[b]; });
  ok(/Блинчики 168г:Новое/.test(await list(P)), 'перед кнопкой — «Новое»');
  await P.click('[data-act="syPull"]'); await until(async () => !/Блинчики/.test(await list(P)), 15000, 'кнопка');
  ok(!/Блинчики/.test(await list(P)), 'кнопка «Получить обновления» восстановила связь');

  // 4. правка сделана, страница закрыта раньше минуты: при следующем открытии уходит сама
  await hack(P, (v, y) => { const k = Object.keys(v.recipes).find(q => v.recipes[q].name.indexOf('Каша') === 0); v.recipes[k].rows[0].net = 33; y.cfg.pubAuto = true; y.pt = { ['rec|' + k]: 1 }; });
  ok(await until(() => gs.gas.rows('Общая база').some(r => /Каша/.test(r.join('|')) && /"net":33/.test(r.join('|'))), 20000, 'автопубликация'), 'отложенная автопубликация продолжилась после открытия');

  // 4б. мелкие отличия видны в сравнении (111.10), а «Вернуть общее» их убирает
  await until(async () => /· [01]$/.test(await txt(P, '#syMine h2')) && !/Каша/.test(await list(P)), 15000, 'Каша ушла');
  await hack(P, (v, y) => { const k = Object.keys(v.recipes).find(q => v.recipes[q].name.indexOf('Каша') === 0), r = v.recipes[k]; r.rows[0].tname = 'Мука просеянная'; r.rows[0].hl = true; r.ref.label = 'Новая подпись'; y.cfg.pubAuto = false; y.pt = {};
    const o = Object.keys(v.recipes).find(q => v.recipes[q].name.indexOf('Плов') === 0); v.recipes[o].ttk = { texture: '' }; });
  const row = s => P.evaluate(q => { const e = [...document.querySelectorAll('#syMine .syrow')].find(r => r.querySelector('b').textContent.indexOf(q) === 0); return e ? e.textContent.replace(/\s+/g, ' ') : ''; }, s);
  const k1 = await row('Каша'), k2 = await row('Плов'); console.log('Каша:', k1); console.log('Плов:', k2);
  ok(/подпись строки «Мука»: «x» → «Мука просеянная»/.test(k1), 'видна подпись строки');
  ok(/выделение жирным, строка «Мука»: нет → есть/.test(k1), 'видно выделение жирным');
  ok(/эталон КБЖУ, подпись: нет → «Новая подпись»/.test(k1), 'видна подпись эталона');
  ok(/служебное отличие.*пустые поля/.test(k2) && !/без видимых изменений/.test(k1 + k2), 'пустое служебное поле названо, а не «без видимых изменений»');
  for (const s of ['Каша', 'Плов']) {      // второе нажатие — подтверждение; список может перерисоваться между нажатиями, тогда нажимаем ещё раз
    const b = '#syMine .syrow:has-text("' + s + '") [data-act="syTake"]';
    await until(async () => { if (!(await row(s))) return true; await P.click(b, { timeout: 3000 }).catch(() => {}); return false; }, 10000, 'возврат: ' + s);
  }
  console.log('после возврата:', await list(P), '|', await txt(P, '#sym-send'));
  ok(!/Каша|Плов/.test(await list(P)), '«Вернуть общее» убирает карту из списка');

  // 5. второе устройство получает то же самое
  const Q = await mk({ ings: {}, recipes: {}, cfg: {} });
  await until(async () => Object.keys((await ls(Q)).v.recipes).length >= names, 15000, 'второе устройство');
  D = await ls(P); const E = await ls(Q), nm = x => Object.values(x.v.recipes).map(r => r.name).sort().join();
  ok(nm(D) === nm(E), 'на обоих устройствах одни и те же карты: ' + nm(E));
  ok(/Мои изменения · 0/.test(await txt(Q, '#syMine h2')), 'на втором устройстве «Мои изменения · 0»');
  ok(!errs.length, 'ошибок на странице нет ' + errs.join('; '));
  console.log(fails ? 'PWRELINK FAIL ' + fails + ' из ' + n : 'PWRELINK OK ' + n + '/' + n);
  await browser.close(); process.exit(fails ? 1 : 0);
})().catch(e => { console.log('FAIL', e); process.exit(1); });
