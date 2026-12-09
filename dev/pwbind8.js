/* v105: отдельная карта региона, созданная из спецификации по общей карте, не наследует привязку и сверку (file, docnum, dupsame),
   хотя остальные поля ТТК переносятся, как раньше. */
const { setup, run, D } = require('./pwbindlib');
run(async () => {
  const X = await setup('b8'), { T, assert } = X;
  await X.spec(['vin'], ''); await X.pubAll();
  X.up('595', 'Винегрет с сельдью', 150, [['Свекла', 60], ['Сельдь', 40]]); await X.files();
  const base = await X.find('Винегрет', ''); await X.bindFromCard(base, 'винегрет');
  await T.evaluate(i => { const r = kbzhuSpec.S.recipes[i]; r.ttk.dupsame = 'салат пестрый'; r.ttk.portion = '1 порция'; }, base);
  const b0 = await X.rec(base); assert.deepStrictEqual([!!b0.ttk.file, b0.ttk.docnum], [true, '595']);
  D.vin[3][0][1] = 70;      /* в регионе другой состав — будет отдельная карта */
  const sc = await X.specScope(['vin'], 'main'); assert.deepStrictEqual(sc.map(x => x.st), ['own'], JSON.stringify(sc));
  await T.evaluate(() => kbzhuSpec.S.spec.ds.forEach(x => { x.sel = true; })); await T.click('[data-act="specApply"]'); await X.sleep(500);
  const id = await X.find('Винегрет', 'main'); assert.ok(id && id !== base);
  const r = await X.rec(id);
  assert.deepStrictEqual([r.ttk.file, r.ttk.docnum, r.ttk.dupsame, r.ttk.portion, r.ttk.num, await X.st(id)], [undefined, undefined, undefined, '1 порция', '594', 'no']);
  const b1 = await X.rec(base); assert.deepStrictEqual([b1.ttk.file, b1.ttk.docnum, b1.ttk.dupsame], [b0.ttk.file, '595', 'салат пестрый']);
  console.log('1 OK: отдельная карта Волгограда: file, docnum, dupsame не перенесены, прочие поля ТТК (порция) — как у общей; общая карта не изменилась');
  await X.done('PWBIND8');
});
