/* v105: привязка к файлу, которого в облаке нет (удалён, архив, битый id): приложение не падает, карточка пишет «файл привязки не найден»,
   списки облака и «Загрузить все» работают. */
const { setup, run } = require('./pwbindlib');
run(async () => {
  const X = await setup('b7'), { T, assert } = X;
  await X.spec(['vin', 'bread'], 'main'); await X.pubAll();
  X.up('1017', 'Хлеб (нарезка)', 50, [['Мука пшеничная', 30]]); await X.files();
  const v = await X.find('Винегрет');
  await T.evaluate(i => { const r = kbzhuSpec.S.recipes[i]; r.ttk.file = 'нет-такого-файла-123'; r.ttk.docnum = '595'; kbzhuSpec.open(i); }, v);
  await T.waitForSelector('#tpLost'); assert.ok(/не найден/.test(await T.textContent('#tpLost')));
  assert.ok(await T.$('#tpCard [data-act="tpUnbind"]'), 'битую привязку можно снять');
  assert.deepStrictEqual(await X.noDish(), ['ТТК №1017 Хлеб (нарезка).docx']);
  const p = await X.bulkPlan(); assert.deepStrictEqual(p.free, ['ТТК №1017 Хлеб (нарезка).docx']);
  await T.click('#tpCard [data-act="tpUnbind"]'); await X.sleep(400); assert.strictEqual((await X.rec(v)).ttk.file, undefined);
  console.log('1 OK: «файл привязки не найден», ошибок нет, списки облака работают, битую привязку можно снять');
  await X.done('PWBIND7');
});
