/* v105: «Снять привязку»: ttk.file и ttk.docnum удалены, состав не откатывается, отметка — «ТТК нет», файл снова в «ТТК без блюда»;
   повторная привязка того же файла работает как первая. Снятие — в журнале. */
const { setup, run } = require('./pwbindlib');
run(async () => {
  const X = await setup('b4'), { T, assert } = X;
  await X.spec(['vin'], 'main'); await X.pubAll();
  X.up('595', 'Винегрет с сельдью', 150, [['Свекла', 60], ['Сельдь', 40], ['Масло подсолнечное', 10], ['Лук репчатый', 5]]); await X.files();
  const id = await X.find('Винегрет'), fid = await X.fid('№595'); await X.bindFromCard(id, 'винегрет');
  assert.deepStrictEqual([(await X.rec(id)).ttk.file, await X.noDish()], [fid, []]);
  await T.waitForSelector('#tpCard [data-act="tpUnbind"]'); await T.click('#tpCard [data-act="tpUnbind"]'); await X.sleep(500);
  const r = await X.rec(id);
  assert.deepStrictEqual([r.ttk.file, r.ttk.docnum, r.ttk.num, r.rows.length, await X.st(id)], [undefined, undefined, '594', 4, 'no']);
  assert.deepStrictEqual(await X.noDish(), ['ТТК №595 Винегрет с сельдью.docx']);
  const p = await X.bulkPlan(); assert.deepStrictEqual(p.free, ['ТТК №595 Винегрет с сельдью.docx']);
  const lg = await X.waitLog(/Привязка ТТК снята/); assert.ok(/№595/.test(lg[0].note), lg[0].note);
  console.log('1 OK: привязка снята: состав (4 строки) остался, «ТТК нет», файл снова в «ТТК без блюда», запись в журнале');
  await X.bindFromCard(id, 'винегрет');
  assert.deepStrictEqual([(await X.rec(id)).ttk.file, (await X.rec(id)).ttk.docnum, await X.st(id), await X.noDish()], [fid, '595', 'ok', []]);
  console.log('2 OK: повторная привязка того же файла — как первая');
  await X.done('PWBIND4');
});
