/* v105: решение «разные блюда» симметрично: отметки на одной из двух карт достаточно, чтобы пара ушла из списка целиком
   (вторая карта не показывается отдельно). Снятие отметки с этой карты возвращает пару. */
const { setup, run } = require('./pwbindlib');
run(async () => {
  const X = await setup('b11'), { T, assert } = X;
  await X.spec(['pot', 'pork'], 'main');
  const p = await X.find('Картофель'), q = await X.find('Свинина');
  assert.deepStrictEqual(await T.evaluate(() => kbzhuSpec.dupNums().length), 1);
  await T.evaluate(([a, b]) => { const R = kbzhuSpec.S.recipes; R[a].ttk.dupsame = kbzhuSpec.dupKey(b); }, [p, q]);
  assert.deepStrictEqual(await T.evaluate(() => [kbzhuSpec.dupNums().length, kbzhuSpec.dupDone().length, kbzhuSpec.dq().dupNum.length]), [0, 1, 0]);
  console.log('1 OK: отметка только на карте «Картофель…» убирает пару целиком (и «Свинина…» в списке не остаётся)');
  await T.evaluate(([a, b]) => { const R = kbzhuSpec.S.recipes; delete R[a].ttk.dupsame; R[b].ttk.dupsame = kbzhuSpec.dupKey(a); }, [p, q]);
  assert.deepStrictEqual(await T.evaluate(() => [kbzhuSpec.dupNums().length, kbzhuSpec.dupDone().length]), [0, 1]);
  await T.evaluate(b => { delete kbzhuSpec.S.recipes[b].ttk.dupsame; }, q);
  assert.deepStrictEqual(await T.evaluate(() => [kbzhuSpec.dupNums().length, kbzhuSpec.dupDone().length, kbzhuSpec.dq().dupNum.length]), [1, 0, 2]);
  console.log('2 OK: отметка на второй карте действует так же; без отметок пара снова в списке');
  await X.done('PWBIND11');
});
