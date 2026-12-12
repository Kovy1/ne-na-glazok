/* v110: поиск по сырью на странице «Меню». Переключатель «Искать: по названию или № ТТК / по сырью»; по сырью — блюда, в составе которых
   есть сырьё со всеми словами запроса (ё = е), включая полуфабрикаты и варианты «+ или»; у найденного блюда видно, какое сырьё совпало. */
const { chromium } = require(process.env.PW_MODULE || 'playwright'); const path = require('path');
const SRC = process.argv[2] || 'kbzhu.html';
const I = (name, extra) => Object.assign({ name, p: 1, f: 1, c: 1, kind: 'table', source: '', price: 100 }, extra || {});
const R = (name, rows, extra) => Object.assign({ name, output: 100, rows, ref: { label: '', p: null, f: null, c: null, kcal: null }, ttk: {} }, extra || {});
const DATA = {
  ings: { i_pep: I('Перец болгарский зеленый'), i_bpep: I('Перец черный молотый'), i_cuc: I('Огурец свежий'), i_tom: I('Томатная паста'), i_meat: I('Фарш говяжий'), i_chk: I('Курица филе'), i_salt: I('Соль поваренная'), i_rice: I('Рис круглозерный'), i_beet: I('Свёкла отварная') },
  recipes: {
    r_a: R('Салат овощной', [{ ing: 'i_pep', net: 40, share: 100 }, { ing: 'i_cuc', net: 60, share: 100 }]),
    r_s: R('Соус томатный', [{ ing: 'i_tom', net: 80, share: 100 }, { ing: 'i_bpep', net: 1, share: 100 }]),
    r_b: R('Тефтели в соусе', [{ ing: 'i_meat', net: 80, share: 100 }, { pf: 'r_s', net: 50, share: 100 }]),
    r_c: R('Суп куриный', [{ ing: 'i_chk', net: 60, share: 100 }, { ing: 'i_salt', net: 2, share: 100, alts: [{ name: 'Перец красный молотый', net: 1 }] }]),
    r_d: R('Перец фаршированный', [{ ing: 'i_rice', net: 50, share: 100 }, { ing: 'i_meat', net: 50, share: 100 }], { ttk: { num: '12' } }),
    r_e: R('Винегрет', [{ ing: 'i_beet', net: 70, share: 100 }]),
    r_f: R('Рагу овощное', [{ ing: 'i_pep', net: 30, share: 100 }], { arch: true })
  }, cfg: {}
};
(async () => {
  const br = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, args: ['--no-sandbox'] });
  const errs = []; let fail = 0; const ok = (c, m) => { console.log((c ? 'ok  ' : 'FAIL') + ' ' + m); if (!c) fail++; };
  async function page(w, h) {
    const p = await (await br.newContext({ viewport: { width: w, height: h } })).newPage(); p.on('pageerror', e => errs.push(e.message)); await p.route(/^https?:/, r => r.abort());
    await p.goto('file://' + path.resolve(SRC)); await p.evaluate(d => { localStorage.clear(); localStorage.setItem('kbzhu:v1', JSON.stringify(d)); localStorage.setItem('kbzhu:tab', 'menu'); localStorage.setItem('kbzhu:whatsnew', '999'); }, DATA);
    await p.reload(); await p.waitForSelector('#msearch'); return p;
  }
  const names = p => p.evaluate(() => [...document.querySelectorAll('#mList .mtable .mrow[data-rid]')].filter(e => e.getClientRects().length).map(e => e.querySelector('.mn b').textContent.trim()).sort());
  const hits = (p, id) => p.evaluate(id => { const e = document.querySelector('#mList [data-rid="' + id + '"] .mhits'); return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; }, id);
  const q = async (p, t) => { await p.fill('#msearch', t); await p.waitForTimeout(120); };
  const P = await page(1360, 900);
  // 1. по умолчанию — по названию; «перец» находит блюдо по названию
  ok(await P.$eval('#mQm', e => e.value) === 'name', 'переключатель есть, по умолчанию — «по названию или № ТТК»');
  await q(P, 'перец');
  ok(JSON.stringify(await names(P)) === JSON.stringify(['Перец фаршированный']), 'по названию «перец» — только «Перец фаршированный» — ' + (await names(P)).join(', '));
  // 2. по сырью: прямое сырьё, полуфабрикат (и сам ПФ), вариант «+ или»; блюда без перца в составе — нет
  await P.selectOption('#mQm', 'ing'); await P.waitForTimeout(150);
  let N = await names(P);
  ok(JSON.stringify(N) === JSON.stringify(['Салат овощной', 'Соус томатный', 'Суп куриный', 'Тефтели в соусе']), 'по сырью «перец»: салат, соус, суп (вариант «+ или»), тефтели (через ПФ); «Перец фаршированный» без перца в составе — нет — ' + N.join(', '));
  ok(/Найдено: 4 из 6/.test(await P.$eval('#mFound', e => e.textContent)), 'счётчик: «Найдено: 4 из 6»');
  ok(/Перец болгарский зеленый/.test(await hits(P, 'r_a')), 'салат: видно совпавшее сырьё «Перец болгарский зеленый»');
  ok(/Перец черный молотый — через ПФ «Соус томатный»/.test(await hits(P, 'r_b')), 'тефтели: «Перец черный молотый — через ПФ «Соус томатный»» — ' + (await hits(P, 'r_b')));
  ok(/Перец красный молотый \(вариант «\+ или»\)/.test(await hits(P, 'r_c')), 'суп: «Перец красный молотый (вариант «+ или»)»');
  ok(/Сырьё в составе блюда/.test(await P.$eval('#mStick', e => e.textContent)) && /Сырьё, например/.test(await P.$eval('#msearch', e => e.placeholder)), 'подпись и подсказка поля — про сырьё');
  // 3. все слова запроса; ё = е
  await q(P, 'перец болг');
  ok(JSON.stringify(await names(P)) === JSON.stringify(['Салат овощной']), '«перец болг» — только салат');
  await q(P, 'свекла');
  ok(JSON.stringify(await names(P)) === JSON.stringify(['Винегрет']), '«свекла» находит «Свёкла отварная» — винегрет');
  // 4. номер ТТК в режиме сырья не ищется; в режиме названия — ищется
  await q(P, '12');
  ok((await names(P)).length === 0, 'по сырью «12» — ничего (номер ТТК в этом режиме не ищется)');
  await P.selectOption('#mQm', 'name'); await P.waitForTimeout(150);
  ok(JSON.stringify(await names(P)) === JSON.stringify(['Перец фаршированный']) && !(await P.$('#mList .mhits')), 'по названию «12» — ТТК №12; строки «Сырьё: …» нет');
  // 5. архив: тот же режим
  await P.selectOption('#mQm', 'ing'); await q(P, 'перец'); await P.evaluate(() => { const d = document.querySelector('#mArch'); if (d) d.open = true; });
  const arch = await P.evaluate(() => [...document.querySelectorAll('#mArch .arow')].map(e => e.textContent.replace(/\s+/g, ' ').trim()));
  ok(arch.length === 1 && /Рагу овощное/.test(arch[0]) && /Сырьё: Перец болгарский зеленый/.test(arch[0]), 'архив по сырью «перец»: «Рагу овощное» с совпавшим сырьём');
  // 6. телефон: поля помещаются, прокрутки вбок нет
  const M = await page(390, 800);
  await M.selectOption('#mQm', 'ing'); await q(M, 'перец');
  const lay = await M.evaluate(() => { const a = document.querySelector('#mQm').getBoundingClientRect(), b = document.querySelector('#msearch').getBoundingClientRect(); return { over: document.documentElement.scrollWidth - innerWidth, a: [a.left, a.right], b: [b.left, b.right], w: innerWidth }; });
  ok(lay.over <= 0 && lay.a[0] >= 0 && lay.a[1] <= lay.w && lay.b[0] >= 0 && lay.b[1] <= lay.w && (await names(M)).length === 4, 'телефон 390 px: переключатель и поле в экране, вбок не прокручивается, найдено 4 — ' + JSON.stringify(lay));
  ok(errs.length === 0, 'ошибок на странице нет' + (errs.length ? ': ' + errs.join('; ') : ''));
  console.log(fail ? 'PWMSRCH FAIL ' + fail : 'PWMSRCH OK'); await br.close(); process.exit(fail ? 1 : 0);
})();
