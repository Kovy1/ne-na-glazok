/* v105: привязанный файл не попадает в «ТТК без блюда» ни сразу, ни после перезагрузки страницы и списка облака;
   «Загрузить все карты из облака» считает его уже загруженным. */
const { setup, run } = require('./pwbindlib');
run(async () => {
  const X = await setup('b2'), { T, assert } = X;
  await X.spec(['bread', 'vin'], 'main'); await X.pubAll();
  X.up('1017', 'Хлеб (нарезка)', 50, [['Мука пшеничная', 30], ['Дрожжи', 1], ['Соль', 0.5]]); X.up('595', 'Винегрет с сельдью', 150, [['Свекла', 60]]); await X.files();
  assert.deepStrictEqual(await X.noDish(), ['ТТК №1017 Хлеб (нарезка).docx', 'ТТК №595 Винегрет с сельдью.docx']);
  const id = await X.find('Хлеб'); await X.bindFromCard(id, 'нарезка');
  assert.deepStrictEqual(await X.noDish(), ['ТТК №595 Винегрет с сельдью.docx']);
  console.log('1 OK: после привязки «Хлеб (нарезка)» ушёл из «ТТК без блюда»');
  await X.sleep(1500); await T.reload(); await T.waitForFunction(() => kbzhuSpec.S.sy.loaded && kbzhuSpec.S.sy.files && kbzhuSpec.S.sy.files.ready, null, { timeout: 30000 }); await X.files();
  assert.deepStrictEqual([(await X.rec(id)).ttk.file === await X.fid('№1017'), await X.st(id)], [true, 'ok']);
  assert.deepStrictEqual(await X.noDish(), ['ТТК №595 Винегрет с сельдью.docx']);
  const p = await X.bulkPlan(); assert.deepStrictEqual([p.free, p.skips], [['ТТК №595 Винегрет с сельдью.docx'], 1]);
  console.log('2 OK: после перезагрузки страницы и списка облака привязка на месте; «Загрузить все»: 1 уже есть, без блюда — только №595');
  await X.done('PWBIND2');
});
