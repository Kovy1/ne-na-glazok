/* v105: «Это разные блюда»: пара с одним номером уходит из «Повтор номера ТТК» («Итог миграции») и из «Сверки» в «Сверено вручную»;
   «Вернуть в список» возвращает. Ничего не переименовывается и не перенумеровывается; решение — в журнале. */
const { setup, run } = require('./pwbindlib');
run(async () => {
  const X = await setup('b10'), { T, assert } = X;
  await X.spec(['pot', 'pork', 'vin'], 'main'); await X.pubAll();
  const p = await X.find('Картофель'), q = await X.find('Свинина'), n0 = [(await X.rec(p)).name, (await X.rec(q)).name];
  assert.deepStrictEqual(await T.evaluate(() => [kbzhuSpec.dupNums().length, kbzhuSpec.dupDone().length, kbzhuSpec.dq().dupNum.length]), [1, 0, 2]);
  await T.evaluate(() => { kbzhuSpec.S.migOpen = true; }); await T.evaluate(() => document.querySelector('#tabs [data-tab="sync"]').click()); await X.sleep(300);
  await T.waitForSelector('#migDupNums'); await T.click('#migDupNums summary'); await T.click('#migDupNums [data-act="dupSet"]'); await X.sleep(500);
  assert.deepStrictEqual(await T.evaluate(() => [kbzhuSpec.dupNums().length, kbzhuSpec.dupDone().length, kbzhuSpec.dq().dupNum.length]), [0, 1, 0]);
  assert.ok(!(await T.$('#migDupNums')) && /Сверено вручную/.test(await T.textContent('#migDupDone summary')));
  const csv = await T.evaluate(() => { const r = []; document.querySelectorAll('#migSum tr').forEach(t => r.push(t.innerText.replace(/\t/g, ' '))); return r.join('\n'); });
  assert.ok(/Дубли номеров ТТК 0/.test(csv) && /Сверено вручную: разные блюда 1/.test(csv), csv);
  assert.deepStrictEqual([(await X.rec(p)).name, (await X.rec(q)).name, (await X.rec(p)).ttk.num, (await X.rec(q)).ttk.num], [n0[0], n0[1], '17', '17']);
  const lg = await X.waitLog(/Сверено вручную/); assert.ok(/№17/.test(lg[0].note), lg[0].note);
  console.log('1 OK: «Это разные блюда»: «Повтор номера» 0, «Сверено вручную» 1, «Сверка» без пары; названия и номера прежние; запись в журнале');
  await T.click('#migDupDone summary'); await T.click('#migDupDone [data-act="dupBack"]'); await X.sleep(500);
  assert.deepStrictEqual(await T.evaluate(() => [kbzhuSpec.dupNums().length, kbzhuSpec.dupDone().length, kbzhuSpec.dq().dupNum.length]), [1, 0, 2]);
  assert.deepStrictEqual([(await X.rec(p)).ttk.dupsame, (await X.rec(q)).ttk.dupsame], [undefined, undefined]);
  console.log('2 OK: «Вернуть в список»: пара снова в «Повтор номера» и в «Сверке», отметки сняты на обеих картах');
  await X.done('PWBIND10');
});
