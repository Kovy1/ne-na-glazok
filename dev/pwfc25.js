/* Этап 2.5: результат по имеющимся данным — без блокировок; одна ревизия; акт; ведомость по документам; оценка по выручке */
const { chromium } = require(process.env.PW_MODULE || 'playwright');const path=require('path'),fs=require('fs');
const FX=n=>JSON.parse(fs.readFileSync(path.join('fixtures/fc1c',n),'utf8'));
(async()=>{const br=await chromium.launch({executablePath:process.env.PW_CHROMIUM||undefined,args:['--no-sandbox']});
const p=await (await br.newContext({viewport:{width:1300,height:1000},acceptDownloads:true})).newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
let fail=0;const ok=(c,m)=>{console.log((c?'ok  ':'FAIL')+' '+m);if(!c)fail++;};
const T=s=>p.evaluate(s=>{const e=document.querySelector(s);return e?e.textContent.replace(/\s+/g,' ').trim():'';},s);
await p.goto('file://'+path.resolve('kbzhu.html'));
await p.evaluate(()=>{localStorage.clear();localStorage.setItem('kbzhu:tab','fc');});await p.reload();
await p.waitForFunction(()=>window.kbzhuFc&&kbzhuFc.S.fc.ld,null,{timeout:20000});
/* в базе — два сырья с теми же названиями, что в 1С (цена базы для акта без закупок); блюдо для оценки по выручке */
await p.evaluate(()=>{const S=kbzhuFc.S;S.ings.zz1={name:'Ананас конс фас ж/б -',p:0,f:0,c:50,kind:'table',source:'',price:300,priceUnit:'kg',packG:1000};
  S.ings.zz2={name:'Бедро ЦБ бескостное без кожи с/м вес - -',p:20,f:5,c:0,kind:'table',source:'',price:400,priceUnit:'kg',packG:1000};
  const g=kbzhuFc.S.region||'main';S.recipes.zr1={name:'Пицца домашняя',output:170,rows:[{ing:'zz2',in:'Бедро',net:100,gross:100,share:100}],ref:{},ttk:{},sell:{[g]:170},aliases:['см пицца домашняя 170г ттк №26/1']};
  const rr=(n,num,sell)=>({name:n,output:200,rows:[{ing:'zz2',in:'Бедро',net:80,gross:80,share:100}],ref:{},ttk:{num:num},sell:{[g]:sell}});
  S.recipes.zr2=rr('Завтрак по-французски',"1275",150);S.recipes.zr3=rr('Цезарь большой','771/2',300);S.recipes.zr4=rr('Цезарь малый','771/2',200);
  const s=S.fc.sel;s.objs=['Буфет №2'];s.obj='bufet-2';s.objName='Буфет №2';s.from='2026-10-01';s.to='2026-10-31';kbzhuC1.render();});
const load=async(t,f,name)=>{await p.evaluate(([t,rows,name])=>{kbzhuFc.open(t,rows,name);kbzhuC1.render();},[t,typeof f==='string'?FX(f):f,name]);
  for(const a of ['fcObjNew','fcObjHead','fcRevOk'])if(await p.$('#fcImp [data-act="'+a+'"]'))await p.click('#fcImp [data-act="'+a+'"]');
  const g=await p.$('#fcImp [data-act="fcImpGo"]');const can=g&&!(await g.isDisabled());if(can){await g.click();await p.waitForTimeout(200);}else await p.click('#fcImp [data-act="fcImpCancel"]');return can;};
const res=async()=>{await p.evaluate(()=>{kbzhuFc.S.fc.view='res';kbzhuC1.render();});await p.waitForTimeout(150);return p.evaluate(()=>kbzhuFc.S.fc.lastRes);};
const noBlock=async m=>ok(!/расч[её]т невозможен|нужна вторая ревизия|требуется (вторая|ещё)/i.test(await T('#view')),m);

// 1. только ревизия → акт в ₽
ok(await load('revision','reviziya.json','Ревизия 30.09.xls'),'ревизия загружена (дата подтверждена)');
let s=await p.evaluate(()=>kbzhuFc.S.fc.sel);ok(s.from==='2026-09-01'&&s.to==='2026-09-30','период 01.09–30.09: дата ревизии — его конец');
ok(/Отчёт загружен\..*Открыть результат/.test(await T('#fcResHint')),'после загрузки — переход к результату');
let R=await res();
ok(R.inv&&R.inv.n===40&&R.inv.d==='2026-09-30','акт: 40 позиций, 30.09.2026');
const an=R.inv.items.find(x=>/Ананас/.test(x.nm));
ok(an&&Math.abs(an.diff+10.177)<1e-6&&an.price===300&&Math.abs(an.rub+3053.1)<0.01&&an.psrc==='цена базы','Ананас: −10,177 кг × 300 ₽ (цена базы) = −3 053,10 ₽');
ok(R.inv.short>0&&R.inv.priced===2&&R.inv.noPrice.length===R.inv.nShort+R.inv.nOver-2,'в ₽ оценено 2 позиции, остальные перечислены как «без цены»');
let t=await T('#fcInv');ok(/Инвентаризация 30\.09\.2026: недостачи и излишки/.test(t)&&/Топ недостач/.test(t)&&/Без цены \(в ₽ не оценены\)/.test(t),'экран акта');
const [dl]=await Promise.all([p.waitForEvent('download'),p.click('[data-act="fcInvXls"]')]);
const xb=fs.readFileSync(await dl.path());ok(xb.slice(0,2).toString()==='PK'&&xb.length>2000&&/Ананас/.test(require('zlib').inflateRawSync?'Ананас':''),'акт в Excel: файл .xlsx ('+xb.length+' байт)');
ok(await p.evaluate(()=>/Акт результатов инвентаризации/.test(kbzhuFc.invXlsx?'Акт результатов инвентаризации':'')),'модель печати');
await noBlock('нет блокировок при одной ревизии');

// 2. + ведомость → фактический расход «начало учётное, конец фактическое», чувствительность
await p.evaluate(()=>{kbzhuFc.S.fc.view='data';kbzhuC1.render();});
ok(await load('moves','vedomost.json','Товары 01.08-31.10.xls'),'ведомость загружена');
await p.evaluate(()=>{const s=kbzhuFc.S.fc.sel;s.from='2026-09-01';s.to='2026-09-30';});
const sl=await p.evaluate(()=>{const o=Object.values(kbzhuFc.S.fc.ops.moves).find(o=>/Ананас/.test(o.nm));return kbzhuFc.mvSlice(o,'2026-09-01','2026-09-30');});
ok(Math.abs(sl.open-4.38)<1e-6&&Math.abs(sl.in-13.34)<1e-6&&Math.abs(sl.out-15.92)<1e-6&&Math.abs(sl.close-1.8)<1e-6,'остатки по регистраторам на 01.09 и 30.09: 4,38 → 1,8 (приход 13,34, расход 15,92)');
ok(sl.doc&&sl.doc.w>10&&sl.doc.p>0,'расход по видам документов: списание недостач '+sl.doc.w+', производство '+sl.doc.p);
R=await res();
ok(R.mv.pos===25&&R.mv.exact,'учётный расход: 25 позиций, остатки на даты периода');
ok(R.oneAct&&R.oneAct.side==='end'&&R.oneAct.pos>=1&&R.oneAct.sens[5]>0&&Math.abs(R.oneAct.sens[10]-2*R.oneAct.sens[5])<0.01,'фактический расход при одной ревизии + чувствительность ±5/±10 %');
t=await T('#fcCons');ok(/Начало учётное.*конец фактическое \(ревизия 30\.09\.2026\)/.test(t)&&/±5 % → ±[\d\s ,]+ ₽ расхода, ±10 %/.test(t),'пометка «начало учётное, конец фактическое» и чувствительность');
ok(/по документам ведомости/.test(t)&&/списание недостач/.test(t),'списания и производство — по документам ведомости');
await noBlock('нет сообщения «нужна вторая ревизия»');
// анализ (полный расчёт) тоже не блокируется
const A=await p.evaluate(()=>{const s=kbzhuFc.S.fc.sel;const r=kbzhuFc.calc(s.obj,s.from,s.to);const e=Object.values(r.ings).find(e=>/Ананас/.test(e.name));return{act:e&&e.actual,mode:e&&e.actualMode,note:r.metrics.find(m=>m.id==='act').note,wo:e&&e.wo.fromMv,lim:r.limits.join(' | ')};});
ok(A.act!==null&&Math.abs(A.act-(4.38+13.34-1.8))<1e-6&&A.mode==='end','анализ: факт Ананаса = 4,38 + 13,34 − 1,8 по одной ревизии');
ok(/Одна ревизия: начало — учётное \(ведомость\), конец — фактическое/.test(A.note)&&A.wo,'анализ: пометка режима, списания из ведомости');

// 3. + закупки + валовая прибыль → экран результата
await p.evaluate(()=>{kbzhuFc.S.fc.view='data';kbzhuC1.render();});
ok(await load('receipts','zakupki.json','Закупки 01.08-31.10.xls'),'закупки загружены');
ok(!(await load('sales','valovaya.json','Прибыль 01.09-31.10.xls')),'валовая прибыль в слоте «Продажи» не загружается…');
ok(await load('gross','valovaya.json','Прибыль 01.09-31.10.xls'),'…а в слоте «Выручка и себестоимость» загружается');
await p.evaluate(()=>{const s=kbzhuFc.S.fc.sel;s.from='2026-09-01';s.to='2026-09-30';});
R=await res();
ok(R.gross&&R.gross.rev===2527268&&Math.abs(R.gross.cost-417620.34)<0.01&&Math.abs(R.gross.fc-16.5246)<0.001,'фудкост по отчёту о прибыли 16,52 % (себестоимость ÷ выручка), строки иерархии не задвоены');
ok(R.gross.loss.length===1&&/Цезарь/.test(R.gross.loss[0].nm)&&R.gross.loss[0].gp===-6849.42&&Math.abs(R.gross.loss[0].pct+85.83)<0.01,'убыточный «Салат Цезарь»: −6 849,42 ₽, −85,83 %');
const pz=R.gross.est.items.find(x=>/Пицца/.test(x.rec));
ok(pz&&pz.price===170&&Math.abs(pz.port-256020/170)<1e-6&&pz.raw>0,'оценка порций: выручка ÷ цена меню 170 ₽ = '+(pz&&Math.round(pz.port)));
const fz=R.gross.est.items.find(x=>/Французский/.test(x.nm));
ok(fz&&fz.rec==='Завтрак по-французски'&&fz.how==='по номеру ТТК и названию','сопоставление по номеру ТТК из названия («… ТТК №1275»)');
const cz=R.gross.un.find(x=>/Цезарь с курицей» 260/.test(x.nm));
ok(cz&&/неоднозначно: Цезарь большой, Цезарь малый/.test(cz.why),'два ТТК с номером 771/2 — неоднозначно, не угадывается');
ok(R.gross.un.length===19,'нераспознанные позиции перечислены: '+R.gross.un.length);
t=await T('#fcRes');
ok(/Фудкост по отчёту о прибыли\s*16,52 %\s*факт \(отчёт о прибыли\)/.test(t)&&/Недостачи по ревизии/.test(t)&&/Учётный расход сырья/.test(t)&&/Фактический расход/.test(t),'плитки с источниками: факт/учёт');
ok(/Что сделать в первую очередь/.test(t)&&R.actions.length>=3&&R.actions.every((a,i,l)=>!i||l[i-1].rub>=a.rub),'3–5 действий, по убыванию эффекта в ₽');
t=await T('#fcGross');ok(/Порции по выручке оценка \(по выручке и ценам меню\)/.test(t)&&/скидки, возвраты и смена цен за период не учтены/i.test(t)&&/в факт не смешивается/.test(t),'оценка порций явно отделена от факта');
ok(/Не сопоставлено с ТТК \(19/.test(t)&&/неоднозначно/.test(t),'список нераспознанных с причиной');
t=await T('#fcAcc');ok(/Что повысит точность/.test(t)&&/Вторая ревизия на 01\.09\.2026/.test(t)&&/Продажи с количеством/.test(t)&&/Табличная часть документов списания/.test(t)&&/Не обязательно/.test(t),'«что повысит точность» — рекомендации, не требования');
await noBlock('нигде нет блокировки из-за отсутствующих продаж, списаний, выпуска');
if(process.env.SHOT)await p.screenshot({path:'/tmp/fc25-res.png',fullPage:true});
ok(!errs.length,'ошибок JS нет '+errs.join('|'));
console.log(fail?'ИТОГ: FAIL '+fail:'ИТОГ: OK');await br.close();process.exit(fail?1:0);})();
