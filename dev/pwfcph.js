/* Этап 3: закупки из «Цен» в фудкосте — связка без повторной загрузки, идемпотентность, строки прихода, сверка, статусы, источник цены.
   Модельные данные повторяют аномалии из задания: «Соус Сырный» 9,37 → 373,94 ₽/кг, перец 85 → 270, кабачок 130 → 330; смешанный лук. */
const { chromium } = require(process.env.PW_MODULE || 'playwright');const path=require('path');
(async()=>{const br=await chromium.launch({executablePath:process.env.PW_CHROMIUM||undefined,args:['--no-sandbox']});
const p=await (await br.newContext({viewport:{width:1300,height:1000}})).newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
let fail=0;const ok=(c,m)=>{console.log((c?'ok  ':'FAIL')+' '+m);if(!c)fail++;};
const T=s=>p.evaluate(s=>{const e=document.querySelector(s);return e?e.textContent.replace(/[\u00a0\u202f\u2009]/g,' ').replace(/\s+/g,' ').trim():'';},s);
await p.goto('file://'+path.resolve(process.argv[2]||'kbzhu.html'));
await p.evaluate(()=>{localStorage.clear();localStorage.setItem('kbzhu:tab','fc');});await p.reload();
await p.waitForFunction(()=>window.kbzhuFc&&kbzhuFc.S.fc.ld,null,{timeout:20000});
const OBJ='Столовая при Областной больнице № 1';
/* загрузки цен: октябрь и ноябрь; поставщики 0..2; строка [дата, поставщик, ₽/кг, кг, № позиции 1С] */
const NOV={region:'main',from:'2026-11-01',to:'2026-11-30',at:Date.UTC(2026,11,1),file:'Закупки 11.2026.xls',wh:OBJ,obj:OBJ,rule:'avg',sup:['ООО Соусы','ИП Овощи','Молзавод'],it:[
  {ing:'i_sauce',nm:'Соус Сырный',pr:373.94,pn:['Соус Сырный'],ln:[['2026-11-05',0,373.94,2,0]],pv:9.37},
  {ing:'i_pep',nm:'Перец болгарский',pr:270,pn:['Перец болгарский'],ln:[['2026-11-06',1,270,3,0]]},
  {ing:'i_zuc',nm:'Кабачок',pr:330,pn:['Кабачок'],ln:[['2026-11-07',1,330,4,0]]},
  {ing:'i_onion',nm:'Лук репчатый очищенный (+1)',pr:43.33,pn:['Лук репчатый очищенный','Лук репчатый свежий'],ln:[['2026-11-03',1,60,10,0],['2026-11-10',1,35,20,1]]},
  {ing:'i_milk',nm:'Молоко 3,2%',pr:80,pn:['Молоко 3,2%'],ln:[['2026-11-04',2,80,10,0],['2026-11-18',2,80,10,0]]}]};
const OCT={region:'main',from:'2026-10-01',to:'2026-10-31',at:Date.UTC(2026,10,1),file:'Закупки 10.2026.xls',wh:OBJ,obj:OBJ,rule:'avg',sup:['ООО Соусы','ИП Овощи'],it:[
  {ing:'i_sauce',nm:'Соус Сырный',pr:9.37,pn:['Соус Сырный'],ln:[['2026-10-05',0,9.37,2,0],['2026-10-20',0,9.37,2,0]]},
  {ing:'i_pep',nm:'Перец болгарский',pr:85,pn:['Перец болгарский'],ln:[['2026-10-06',1,85,3,0],['2026-10-21',1,85,3,0]]},
  {ing:'i_zuc',nm:'Кабачок',pr:130,pn:['Кабачок'],ln:[['2026-10-07',1,130,4,0],['2026-10-22',1,130,4,0]]}]};
const sumNov=NOV.it.reduce((a,x)=>a+x.ln.reduce((b,l)=>b+l[2]*l[3],0),0);      // 747,88+810+1320+1300+1600 = 5777,88
const setup=await p.evaluate(([NOV,OCT,OBJ])=>{const S=kbzhuFc.S,g='main';
  const I=(n,pr)=>({name:n,p:1,f:1,c:1,kind:'table',source:'',price:pr,priceSrc:'1С 01.11.2026 – 30.11.2026: '+n});
  S.ings.i_sauce=I('Соус сырный',373.94);S.ings.i_pep=I('Перец болгарский',270);S.ings.i_zuc=I('Кабачок',330);S.ings.i_onion=I('Лук репчатый',43.33);S.ings.i_milk=I('Молоко 3,2%',80);
  S.ings.i_oil={name:'Масло подсолнечное',p:0,f:99,c:0,kind:'table',source:'',price:150};      /* ручная цена */
  const sl=kbzhuFc.slug(OBJ);S.cfg['ph_main_20261101_20261130_'+sl]=JSON.parse(JSON.stringify(NOV));S.cfg['ph_main_20261001_20261031_'+sl]=JSON.parse(JSON.stringify(OCT));
  const s=S.fc.sel;s.objs=[OBJ];s.obj=sl;s.objName=OBJ;s.from='2026-11-01';s.to='2026-11-30';S.fc.view='data';kbzhuC1.render();return sl;},[NOV,OCT,OBJ]);
const ops=()=>p.evaluate(sl=>{const R=kbzhuFcPh.ops(sl,'2026-11-01','2026-11-30');const sm=kbzhuFcPh.sum(R.ops);return{n:sm.n,pos:sm.pos,sup:sm.sup,rub:sm.rub,ph:R.ph.length,merged:R.merged.length,rej:R.rej.length,dup:R.dup.length,qn:R.quar.length,q:R.quar.reduce((a,x)=>a+x.o.s,0)};},setup);
const QZ=747.88+810+1320;      // v102: соус, перец, кабачок — в карантине, не в расчёте (сумма загрузки не меняется)

// 3.0: слот «Поступления» без загрузки файла
let t=await T('.fctrow[data-t="receipts"]');
ok(/из загрузки цен 1С/.test(t)&&/строк: 7/.test(t)&&/позиций: 5/.test(t)&&/поставщиков: 3/.test(t),'слот «Поступления»: из загрузки цен 1С, 7 строк, 5 позиций, 3 поставщика');
let O=await ops();ok(Math.abs(O.rub+O.q-sumNov)<0.005&&O.qn===3&&Math.abs(O.q-QZ)<0.005,'сумма в расчёте '+O.rub.toFixed(2)+' + в карантине '+O.q.toFixed(2)+' = сумма загрузки цен '+sumNov.toFixed(2));
/* то же, что плитка «Закупки за период» в «Ценах и динамике» */
const priceTile=await p.evaluate(()=>{const S=kbzhuFc.S;S.tab='base';S.bsub='price';S.pview='an';kbzhuC1.render();const e=[...document.querySelectorAll('.ptile')].find(x=>/Закупки за период/.test(x.textContent));const r=e?e.textContent.replace(/\s+/g,' '):'';S.tab='fc';kbzhuC1.render();return r;});
ok(/5 778 ₽/.test(priceTile.replace(/ /g,' '))&&/5 позиций/.test(priceTile)&&/поставщиков: 3/.test(priceTile),'«Цены и динамика» показывает то же: '+priceTile.trim());
// результат по имеющимся данным — без повторной загрузки
await p.evaluate(()=>{kbzhuFc.S.fc.view='res';kbzhuC1.render();});await p.waitForTimeout(150);
let R=await p.evaluate(()=>kbzhuFc.S.fc.lastRes&&kbzhuFc.S.fc.lastRes.rec);
ok(R&&Math.abs(R.rub-(sumNov-QZ))<0.005&&R.n===4&&R.pos===2&&/загрузка цен 1С/.test(R.src)&&/Закупки в карантине/.test(await T('#view')),'«Результат»: закупки вне карантина '+(R&&R.rub)+' ₽ (4 строки), карантин — отдельной плиткой, источник — загрузка цен');
ok(/Закупки за период/.test(await T('#view'))&&/источник: загрузка цен 1С/.test(await T('#view')),'плитка «Закупки за период» с источником');
// анализ (fcCalc) берёт строки загрузки цен как поступления
let C=await p.evaluate(sl=>{const r=kbzhuFc.calc(sl,'2026-11-01','2026-11-30');return{src:r.recSource,milk:r.ings.i_milk&&r.ings.i_milk.rec.kg,onion:!!r.ings.i_onion,unm:Object.values(r.unmatched).map(u=>u.nm+': '+u.why)};},setup);
ok(/загрузка цен 1С/.test(C.src)&&C.milk===20,'анализ: источник «загрузка цен 1С», молоко 20 кг');
ok(!C.onion&&C.unm.some(u=>/Лук репчатый очищенный: смешанная/.test(u))&&C.unm.some(u=>/Лук репчатый свежий: смешанная/.test(u)),'лук: две позиции 1С не склеены и не усреднены, ждут решения');

// идемпотентность: повторная загрузка того же файла в «Цены» (та же запись), пересекающаяся загрузка, тот же отчёт в слот «Поступления»
await p.evaluate(([NOV,sl])=>{const S=kbzhuFc.S;S.cfg['ph_main_20261101_20261130_'+sl]=JSON.parse(JSON.stringify(Object.assign({},NOV,{at:NOV.at+1000})));
  S.cfg['ph_main_20261101_20261115_'+sl]=JSON.parse(JSON.stringify(Object.assign({},NOV,{to:'2026-11-15',at:NOV.at+2000,file:'Закупки 01-15.11.xls',it:[NOV.it[4]].map(x=>Object.assign({},x,{ln:[x.ln[0]]}))})));},[NOV,setup]);
O=await ops();ok(O.n===4&&Math.abs(O.rub+O.q-sumNov)<0.005&&O.dup===1,'повторная и пересекающаяся загрузка цен: итог не изменился, объединено строк: 1');
const rows=[['Дата','Документ','Поставщик','Склад','Номенклатура','Единица','Количество','Сумма'],['04.11.2026','ПТ-15','Молзавод',OBJ,'Молоко 3,2%','кг','10','800'],['Итого','','','','','','10','800']];
const done=await p.evaluate(([rows,OBJ,sl])=>{const S=kbzhuFc.S;S.fc.view='data';kbzhuFc.open('receipts',rows,'Закупки 11.2026 (Поступления).xls');kbzhuC1.render();return true;},[rows,OBJ,setup]);
for(const a of ['fcObjNew','fcObjHead'])if(await p.$('#fcImp [data-act="'+a+'"]'))await p.click('#fcImp [data-act="'+a+'"]');
const go=await p.$('#fcImp [data-act="fcImpGo"]');if(go&&!(await go.isDisabled()))await go.click();await p.waitForTimeout(200);
O=await ops();ok(O.n===4&&Math.abs(O.rub+O.q-sumNov)<0.005&&O.merged===1,'тот же отчёт в слоте «Поступления»: итог '+(O.rub+O.q).toFixed(2)+' не изменился, объединено с отчётом: '+O.merged);
await p.evaluate(()=>{kbzhuFc.S.fc.view='rows';kbzhuC1.render();});await p.waitForSelector('#fcRows');
t=await T('#fcRows');ok(/Объединено с отчётом «Поступления»: 1 строка/.test(t)&&/ПТ-15/.test(t),'показано, что объединено (с документом из отчёта)');
ok(/Пересекающиеся загрузки цен: одинаковых строк объединено 1/.test(t),'показано объединение пересекающихся загрузок цен');

// 3.1: строки прихода, источник, «нет в файле», аномалии
const row=nm=>p.evaluate(nm=>{const tr=[...document.querySelectorAll('#fcRows tr.fcrrow')].filter(r=>r.children[3].textContent.indexOf(nm)===0);return tr.map(r=>r.textContent.replace(/\s+/g,' '));},nm);
let sauce=await row('Соус Сырный');
ok(sauce.length===1&&/аномалия: цена 373,94 ₽\/кг — ×39,9/.test(sauce[0])&&/неверную единицу/.test(sauce[0])&&/не сверено/.test(sauce[0])&&/нет в файле/.test(sauce[0])&&/загрузка цен 1С: ноя 2026/.test(sauce[0]),'соус 9,37 → 373,94: аномалия (×39,9, похоже на неверную единицу), не сверено, документ «нет в файле», источник — загрузка');
ok(/373,94/.test(sauce[0])&&/747,88/.test(sauce[0]),'сумма не подменена: 2 кг × 373,94 = 747,88');
ok((await row('Перец болгарский'))[0].match(/аномалия: цена 270,00 ₽\/кг — ×3,2/)&&(await row('Кабачок'))[0].match(/аномалия: цена 330,00 ₽\/кг — ×2,5/),'перец ×3,2 и кабачок ×2,5 помечены');
t=await T('#fcRows');
ok(/Требуют решения\s*4/.test(t)&&/аномалий цены: 3/.test(t)&&/смешанных номенклатур: 1/.test(t),'требуют решения: 3 аномалии + 1 смешанная номенклатура');
ok(/Закупки\s*5 778 ₽\s*7 строк · 5 позиций · поставщиков: 3/.test(t.replace(/[\u00a0\u202f\u2009]/g,' ')),'сводка: 7 строк, 5 позиций, 3 поставщика');
ok(/Без связи с сырьём\s*1 300 ₽\s*2 строки · 22,5 % суммы/.test(t),'без связи: 2 строки лука, 1 300 ₽, 22,5 % суммы');
const mix=await p.evaluate(()=>[...document.querySelectorAll('.fcmix tbody tr')].map(r=>[...r.children].map(c=>c.textContent.replace(/[\u00a0\u202f\u2009]/g,' ')).join('|')));
ok(mix.length===2&&mix[0]==='Лук репчатый|Лук репчатый очищенный|1|10,000|600,00|60,00|без связи|1'&&mix[1]==='Лук репчатый|Лук репчатый свежий|1|20,000|700,00|35,00|без связи|1','смешанные номенклатуры раздельно: 60 и 35 ₽/кг, без средней '+JSON.stringify(mix));
ok(/Сверка с итогами загрузок цен/.test(t)&&(t.match(/сходится/g)||[]).length===3&&!/не сходится/.test(t),'сверка с итогами загрузок: все три сходятся');
// фильтры
await p.check('[data-act="fcRfF"][data-k="an"]');await p.waitForTimeout(100);
ok((await p.$$('#fcRows tr.fcrrow')).length===3,'фильтр «только аномалии»: 3 строки');
await p.uncheck('[data-act="fcRfF"][data-k="an"]');await p.selectOption('[data-act="fcRfSup"]',{label:'Молзавод'});await p.waitForTimeout(100);
ok((await p.$$('#fcRows tr.fcrrow')).length===2,'фильтр по поставщику: 2 строки молока (одна из отчёта)');
await p.selectOption('[data-act="fcRfSup"]','');await p.check('[data-act="fcRfF"][data-k="all"]');await p.waitForTimeout(100);
ok((await p.$$('#fcRows tr.fcrrow')).length===13,'все даты загрузок: 7 + 6 октябрьских строк');
await p.uncheck('[data-act="fcRfF"][data-k="all"]');await p.waitForTimeout(100);

// 3.2 / 3.4: решения по строкам
const act=async(nm,a)=>{await p.click('#fcRows tr.fcrrow:has(td:nth-child(4):text-matches("^'+nm+'")) [data-act="'+a+'"]');await p.waitForTimeout(120);};
await act('Перец болгарский','fcRcRej');
O=await ops();ok(O.rej===1&&O.n===4&&O.qn===2&&Math.abs(O.rub+O.q-(sumNov-810))<0.005,'отклонённая строка перца не входит в расчёт (−810 ₽)');
await act('Соус Сырный','fcRcOk');
let st=await p.evaluate(()=>Object.values(kbzhuFcPh.rc().st).find(x=>x.nm==='Соус Сырный'));
ok(st&&st.s==='ok'&&st.ing==='i_sauce'&&st.by&&st.at>0,'соус подтверждён: автор «'+(st&&st.by)+'» и время');
// лук: другое сырьё + синоним; свежий — «похоже на другую номенклатуру»
await act('Лук репчатый очищенный','fcRcEd');await p.selectOption('#fcRcIng','i_onion');await p.check('#fcRcSyn');await p.click('[data-act="fcRcPick"]');await p.waitForTimeout(120);
await act('Лук репчатый свежий','fcRcEd');await p.click('[data-act="fcRcOther"]');await p.waitForTimeout(120);
C=await p.evaluate(sl=>{const r=kbzhuFc.calc(sl,'2026-11-01','2026-11-30');return{onion:r.ings.i_onion&&r.ings.i_onion.rec.kg,pep:!!r.ings.i_pep,map:kbzhuFc.S.fc.map['i:n:'+'лук репчатый очищенный']};},setup);
ok(C.onion===10&&!C.pep&&C.map==='i_onion','лук очищенный связан (10 кг, синоним запомнен), свежий — без связи; перец (отклонён) вне расчёта');
t=await T('#fcRows');ok(/Журнал решений по строкам: 4/.test(t)&&/не сверено\s*отклонено/.test(t)&&/не сверено\s*похоже на другую номенклатуру/.test(t)&&/Требуют решения\s*1/.test(t),'журнал решений: 4 записи с «было → стало»');
ok(/Без связи с сырьём\s*700 ₽/.test(t),'без связи после решений: 700 ₽ (лук свежий)');
// массовое действие — только точные совпадения, с предпросмотром
await p.click('[data-act="fcRcBulk"]');await p.waitForTimeout(100);t=await T('.fcbulk');
ok(/Предпросмотр/.test(t)&&/Молоко 3,2%\s*Молоко 3,2%\s*2\s*1 600,00/.test(t)&&!/Кабачок/.test(t),'предпросмотр: только молоко — 2 строки (из загрузки цен и из отчёта), точное совпадение; кабачок (аномалия) не входит');
await p.click('[data-act="fcRcBulkGo"]');await p.waitForTimeout(120);
ok(await p.evaluate(()=>Object.values(kbzhuFcPh.rc().st).filter(x=>x.s==='ok').length)===4,'подтверждено: соус, лук очищенный, 2 строки молока');

// 3.3: источник цены — себестоимость (карта), ОП-1, база
const src=await p.evaluate(()=>{const a=kbzhuFcPh.src('i_sauce','main'),b=kbzhuFcPh.src('i_oil','main');return[a.kind,a.b.from,a.sups.join(','),a.last.d,a.conf&&a.conf.by,b.kind];});
ok(src[0]==='1c'&&src[1]==='2026-11-01'&&src[2]==='ООО Соусы'&&src[3]==='2026-11-05'&&src[4]&&src[5]==='man','источник: соус — 1С, ноябрь, ООО Соусы, строка 05.11, подтверждено; масло — ручная');
await p.evaluate(()=>{const S=kbzhuFc.S;S.recipes.rr1={name:'Паста с соусом',output:250,rows:[{rid:'q1',ing:'i_sauce',in:'Соус',net:30,gross:30,share:50},{rid:'q2',ing:'i_oil',in:'Масло',net:10,gross:10,share:50}],ref:{},ttk:{}};S.tab='calc';S.cardTab='calc';kbzhuC1.setActive?kbzhuC1.setActive('rr1'):(S.active='rr1');kbzhuC1.render();});
await p.waitForTimeout(200);
const card=await p.evaluate(()=>{const ds=[...document.querySelectorAll('#view details.psrc')];return ds.map(d=>d.querySelector('summary').textContent+'|'+d.textContent.replace(/\s+/g,' '));});
ok(card.length>=2&&/^1С/.test(card[0])&&/Документ: документ не указан в отчёте/.test(card[0])&&/Подтверждение: /.test(card[0])&&/Дата строки: последняя закупка 05\.11\.2026: ООО Соусы/.test(card[0])&&/^вручную/.test(card[1])&&/В расчёте: 150,00 ₽\/кг — ручная цена/.test(card[1]),'себестоимость: у соуса «1С» с источником, у масла «вручную»');
await p.evaluate(()=>{kbzhuFc.S.tab='op1';kbzhuC1.render();});await p.waitForTimeout(150);
ok((await p.$$('#view details.psrc')).length>=2,'ОП-1: источник цены у строк');
await p.evaluate(()=>{const S=kbzhuFc.S;S.tab='base';S.bsub='price';S.pview='';kbzhuC1.render();});await p.waitForTimeout(150);
ok(await p.evaluate(()=>!!document.querySelector('.prow[data-iid="i_sauce"] details.psrc .psb1c')&&!!document.querySelector('.prow[data-iid="i_oil"] details.psrc .psbman')),'база сырья: 1С и ручная цена различаются');
ok(!errs.length,'без ошибок страницы '+errs.join('; '));
console.log(fail?'PWFCPH FAIL '+fail:'PWFCPH OK');await br.close();process.exit(fail?1:0);})().catch(e=>{console.error('FAIL',e);process.exit(1);});
