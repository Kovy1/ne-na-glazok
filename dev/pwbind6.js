/* v105: ttk.file, ttk.docnum и ttk.dupsame переживают сохранение и чтение (normRecipe), перезапуск страницы и общую базу:
   второе устройство получает их при синхронизации. Скрипт общей базы не менялся. */
const { setup, run } = require('./pwbindlib');
run(async () => {
  const X = await setup('b6'), { T, assert } = X;
  await X.spec(['vin', 'pot', 'pork'], 'main'); await X.pubAll();
  X.up('595', 'Винегрет с сельдью', 150, [['Свекла', 60], ['Сельдь', 40]]); await X.files();
  const v = await X.find('Винегрет'), fid = await X.fid('№595'); await X.bindFromCard(v, 'винегрет');
  await T.evaluate(() => { const s = kbzhuSpec.S; s.migOpen = true; s.tab = 'sync'; }); await T.evaluate(() => document.querySelector('#tabs [data-tab="sync"]').click()); await X.sleep(300);
  await T.waitForSelector('#migDupNums summary');
  /* вкладка «Синхронизация» дорисовывается асинхронно: поздняя перерисовка рисует список «Повтор номера ТТК» закрытым, и кнопка
     внутри скрыта (так тест падал по таймауту клика). Открываем список, пока он не откроется, и повторяем клик, если его снова закрыли. */
  const dupOpen = () => T.evaluate(() => { const d = document.querySelector('#migDupNums'); return !!(d && d.open); });
  for (let k = 0; ; k++) {
    for (let j = 0; j < 10 && !(await dupOpen()); j++) { await T.click('#migDupNums summary'); await X.sleep(300); }
    try { await T.click('#migDupNums [data-act="dupSet"]', { timeout: 3000 }); break; } catch (e) { if (k >= 4) throw e; }
  }
  await X.sleep(500);
  const p = await X.find('Картофель'), q = await X.find('Свинина');
  const want = async P => P.evaluate(([a, b, c]) => { const R = kbzhuSpec.S.recipes, f = n => Object.keys(R).find(i => R[i].name === n); const ra = R[f(a)], rb = R[f(b)], rc = R[f(c)]; return [ra.ttk.file, ra.ttk.docnum, ra.ttk.num, !!rb.ttk.dupsame, !!rc.ttk.dupsame]; },
    [(await X.rec(v)).name, (await X.rec(p)).name, (await X.rec(q)).name]);
  assert.deepStrictEqual(await want(T), [fid, '595', '594', true, true]);
  await X.sleep(1500); await T.reload(); await T.waitForFunction(() => kbzhuSpec.S.sy.loaded, null, { timeout: 30000 });
  assert.deepStrictEqual(await want(T), [fid, '595', '594', true, true]);
  console.log('1 OK: после перезапуска страницы file, docnum и dupsame на месте');
  await X.pubAll(); await X.sleep(1000);
  const E2 = await X.page('ed-1234', 'Редактор'); await X.sleep(1000);
  assert.deepStrictEqual(await want(E2), [fid, '595', '594', true, true]);
  assert.strictEqual(await E2.evaluate(() => kbzhuSpec.dupNums().length), 0);
  console.log('2 OK: второе устройство получило привязку и решение «разные блюда» через общую базу');
  await X.done('PWBIND6');
});
