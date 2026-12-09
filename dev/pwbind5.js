/* v105: один файл — к картам разных регионов можно; к двум картам одного региона и объекта — отказ (и в списке выбора, и при записи). */
const { setup, run } = require('./pwbindlib');
run(async () => {
  const X = await setup('b5'), { T, assert } = X;
  await X.spec(['bread', 'olad'], 'main'); await X.spec(['bread'], 'msk'); await X.pubAll();
  X.up('1017', 'Хлеб (нарезка)', 50, [['Мука пшеничная', 30], ['Дрожжи', 1], ['Соль', 0.5]]); await X.files();
  const fid = await X.fid('№1017'), a = await X.find('Хлеб', 'main'), b = await X.find('Хлеб', 'msk'), c = await X.find('Оладьи', 'main'); assert.ok(a && b && c && a !== b);
  await X.bindFromCard(a, 'нарезка');
  await X.bindFromCard(b, 'нарезка');
  assert.deepStrictEqual([(await X.rec(a)).ttk.file, (await X.rec(b)).ttk.file, await X.st(a), await X.st(b)], [fid, fid, 'ok', 'ok']);
  console.log('1 OK: файл привязан к картам Волгограда и Москвы');
  await X.open(c); await T.waitForSelector('#tpCard [data-act="tpOpen"]'); await T.click('#tpCard [data-act="tpOpen"]'); await T.waitForSelector('#tpRows .trow');
  await T.fill('#tpQ', 'нарезка'); await X.sleep(300); await T.click('#tpRows [data-act="tpUse"]'); await X.sleep(800);
  assert.ok(!(await T.$('#ttkCard')), 'карточка загрузки не открылась'); assert.ok(/того же региона/.test(await T.evaluate(() => document.body.innerText)));
  await T.evaluate(([f, i]) => kbzhuSpec.fopen(f, i), [fid, c]); await T.waitForSelector('#tpConf', { timeout: 30000 });
  assert.ok(await T.$eval('#tpGo', e => e.disabled)); await T.evaluate(() => document.querySelector('#tpGo').removeAttribute('disabled')); await T.click('#tpGo'); await X.sleep(500);
  assert.deepStrictEqual([(await X.rec(c)).ttk.file, await X.st(c)], [undefined, 'no']);
  console.log('2 OK: вторая карта Волгограда к тому же файлу — отказ в списке и при записи, карта не изменилась');
  await X.done('PWBIND5');
});
