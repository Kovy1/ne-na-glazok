/* v105: бланк ТТК печатает номер из документа (ttk.docnum), а если его нет — ttk.num, как раньше; правка номера в карте без привязки
   попадает в бланк. */
const { setup, run } = require('./pwbindlib');
run(async () => {
  const X = await setup('b9'), { T, assert } = X;
  await X.spec(['vin', 'olad'], 'main'); await X.pubAll();
  X.up('595', 'Винегрет с сельдью', 150, [['Свекла', 60], ['Сельдь', 40]]); await X.files();
  const v = await X.find('Винегрет'), o = await X.find('Оладьи'); await X.bindFromCard(v, 'винегрет');
  const m = await T.evaluate(([a, b]) => [kbzhuSpec.model(a).num, kbzhuSpec.model(b).num], [v, o]); assert.deepStrictEqual(m, ['595', '33']);
  const h = await T.evaluate(i => kbzhuSpec.prn(i), v); assert.ok(/ТТК №595 · порция/.test(h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')), 'в бланке №595');
  await T.evaluate(i => { kbzhuSpec.S.recipes[i].ttk.num = '34'; }, o); assert.strictEqual(await T.evaluate(i => kbzhuSpec.model(i).num, o), '34');
  console.log('1 OK: бланк: привязанная карта — №595 из документа (в 1С 594); карта без docnum — ttk.num, правка номера видна');
  await X.done('PWBIND9');
});
