/* v105: привязка файла к карте из карточки: до «Привязать» — только сравнение, ничего не пишется; после — ttk.file, «ТТК загружена»,
   номер из 1С (ttk.num) прежний, номер документа — ttk.docnum и подпись в карточке; запись в журнал общей базы. */
const { setup, run } = require('./pwbindlib');
run(async () => {
  const X = await setup('b1'), { T, assert } = X;
  await X.spec(['bread', 'vin'], 'main'); await X.pubAll();
  X.up('595', 'Винегрет с сельдью', 150, [['Свекла', 60], ['Сельдь', 40], ['Масло подсолнечное', 10], ['Лук репчатый', 5]]); await X.files();
  const id = await X.find('Винегрет'), r0 = await X.rec(id), n0 = await X.count(), fid = await X.fid('№595');
  assert.deepStrictEqual([r0.ttk.num, await X.st(id), !!fid], ['594', 'no', true]);
  await X.bindFromCard(id, 'винегрет', false);
  const cmp = await T.innerText('#tpCmp'); assert.ok(/594/.test(cmp) && /595/.test(cmp) && /Добавится из ТТК/.test(cmp) && /Уйдёт из карты/.test(cmp), cmp);
  assert.ok(!(await X.rec(id)).ttk.file, 'до «Привязать» ничего не записано');
  assert.ok(!(await T.$('#ttkCard [data-act="ttkCreateNew"]')), 'при привязке нет «Создать как новый»');
  console.log('1 OK: сравнение состава до записи: выход, строки, номера 594 и 595; в карте ещё ничего не изменилось');
  await T.click('#tpGo'); await X.sleep(600);
  const r = await X.rec(id);
  assert.deepStrictEqual([r.ttk.file, r.ttk.num, r.ttk.docnum, r.name, r.reg, await X.st(id), await X.count(), r.rows.length], [fid, '594', '595', r0.name, 'main', 'ok', n0, 4]);
  assert.strictEqual(await T.textContent('#cDocNum'), 'в документе ТТК №595');
  console.log('2 OK: ttk.file записан, «ТТК загружена», номер 594 из 1С прежний, «в документе ТТК №595», карт по-прежнему', n0);
  const lg = await X.waitLog(/ТТК привязана вручную/); assert.ok(/№595/.test(lg[0].note) && /Винегрет/.test(lg[0].note) && lg[0].by === 'Технолог', JSON.stringify(lg[0]));
  console.log('3 OK: журнал общей базы: «' + lg[0].note + '»');
  await X.done('PWBIND1');
});
