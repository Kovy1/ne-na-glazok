/* v105: №1017 «Хлеб пшеничный» в 1С и «Хлеб (нарезка)» в архиве. После привязки повторный импорт спецификации находит карту
   (статус «есть», состав не трогается) и второй карты не создаёт. */
const { setup, run } = require('./pwbindlib');
run(async () => {
  const X = await setup('b3'), { T, assert } = X;
  await X.spec(['bread', 'vin'], 'main'); await X.pubAll();
  X.up('1017', 'Хлеб (нарезка)', 50, [['Мука пшеничная', 30], ['Дрожжи', 1], ['Соль', 0.5], ['Вода', 20]]); await X.files();
  const id = await X.find('Хлеб'); await X.bindFromCard(id, 'нарезка');
  const r1 = await X.rec(id), n0 = await X.count(); assert.deepStrictEqual([r1.rows.length, r1.ttk.num, await X.st(id)], [4, '1017', 'ok']);
  const sc = await X.specScope(['bread', 'vin'], 'main');
  assert.deepStrictEqual(sc.map(x => x.st), ['has', 'upd'], JSON.stringify(sc)); assert.strictEqual(sc[0].ex, id);
  console.log('1 OK: повторный импорт: «Хлеб пшеничный» №1017 — «есть» (карта с привязкой), не «новое»; винегрет без ТТК — «обновится», как раньше');
  await T.click('[data-act="specApply"]'); await X.sleep(500);
  const r2 = await X.rec(id);
  assert.deepStrictEqual([await X.count(), r2.rows.length, r2.ttk.file, await X.st(id)], [n0, 4, r1.ttk.file, 'ok']);
  console.log('2 OK: после записи спецификации карт по-прежнему', n0, ', состав из ТТК (4 строки) и привязка не изменились');
  await X.done('PWBIND3');
});
