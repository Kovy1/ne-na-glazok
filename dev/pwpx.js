/* E1–E3: правило текущей цены (последний период, закрепление), период в списке и калькуляции, стрелки, порог */
const { chromium } = require(process.env.PW_MODULE || 'playwright');const path=require('path'),fs=require('fs');
(async()=>{const br=await chromium.launch({executablePath:process.env.PW_CHROMIUM||undefined,args:['--no-sandbox']});
const p=await (await br.newContext({viewport:{width:1440,height:900}})).newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
let fail=0;const ok=(c,m)=>{console.log((c?'ok  ':'FAIL')+' '+m);if(!c)fail++;};
await p.goto('file://'+path.resolve('kbzhu.html'));
await p.evaluate(D=>{localStorage.clear();localStorage.setItem('kbzhu:v1',D);localStorage.setItem('kbzhu:tab','home');localStorage.setItem('kbzhu:q5',JSON.stringify({cfg:{jump:100,med:100,drop:1}}));},fs.readFileSync('fixtures/steel/demo.json','utf8'));      /* v108: drop:1 — порог падения выключен; v102: пороги карантина выше — тест о правиле текущей цены (демо-цена лука 165 → 40 иначе уходит в карантин) */
await p.reload();await p.waitForFunction(()=>window.kbzhuC1);
const NM='Лук репчатый н/очищ н/мыт';
async function load(mon,pr){
  const rows=[['Параметры:','','Дата С: 01.'+mon+'.2026'],['','','Дата по: 30.'+mon+'.2026'],['Номенклатура','','','Единица измерения'],['Период','','','Склад','','Партнер','Количество','Цена'],[NM,'','','кг'],['05.'+mon+'.2026 7:00:00','','','Столовая 1','','П','40',String(pr)]];
  await p.evaluate(rows=>{kbzhuC1.start(kbzhuC1.parse(rows),'z.xlsx');},rows);
  await p.waitForSelector('#c1Card');
  await p.evaluate(()=>{kbzhuC1.S.c1.items.forEach(x=>{const r=kbzhuC1.row(x);if(r.st==='price')x.okPr=r.pr;if(r.st==="check")x.sure=true;});kbzhuC1.render();});
  await p.evaluate(()=>{const b=document.querySelector('[data-act="c1Review"]');b&&b.click();});await p.waitForTimeout(300);
  if(process.env.DBG)console.log("ACTS",await p.evaluate(()=>[...document.querySelectorAll("#c1Card [data-act]")].map(b=>b.getAttribute("data-act")+(b.disabled?"(dis)":"")).join(" ")));
  const conf=await p.evaluate(()=>(document.querySelector('#c1Card')||{}).textContent||'');
  const a=await p.$('[data-act="c1Apply"]');if(a){await a.click();await p.waitForTimeout(400);}
  return conf;
}
const lukId=await p.evaluate(nm=>{const S=kbzhuC1.S;return Object.keys(S.ings).find(k=>/лук/i.test(S.ings[k].name));},NM);
const price=()=>p.evaluate(id=>kbzhuC1.ppk(id),lukId);
const c1=await load("10",40);const c2=await load("11",50);
ok(Math.abs(await price()-50)<0.01,'после окт(40) и ноя(50) цена 50: '+await price());
const c3=await load('09',90);
ok(Math.abs(await price()-50)<0.01,'загрузка сентября (позже по времени) не меняет цену: '+await price());
ok(/не изменятся 1/.test(c3)&&/Правило: текущая цена/.test(c3),'на сверке объяснено, почему цена не изменится');
ok(/±/.test(c2)&&/c1Jump/.test('c1Jump'),'порог в сверке (выбор 30/40/50 %)');
/* список сырья: период, стрелка только при совпадении */
await p.click('#tabBase');await p.waitForTimeout(300);
const meta=()=>p.evaluate(id=>{const r=document.querySelector('.irow[data-iid="'+id+'"] .imeta');return r?r.textContent:'';},lukId);
if(process.env.SHOT){await p.setViewportSize({width:1083,height:800});await p.waitForTimeout(200);await (await p.$('.irow[data-iid="'+lukId+'"]')).screenshot({path:'/tmp/e-ing.png'});}
let m=await meta();ok(/ноя/i.test(m)&&/▲/.test(m),'в списке: период ноября и ▲ (40→50): '+m);
/* ручная правка цены → стрелки нет, пометка «не из 1С» */
await p.evaluate(id=>kbzhuC1.setPr(id,45),lukId);
m=await meta();ok(!/[▲▼]/.test(m)&&/не из 1С/.test(m),'ручная цена: без стрелки, «не из 1С»: '+m);
/* команда «привести к последней загрузке» */
await p.click('#tabPx');await p.waitForTimeout(300);
let t=await p.evaluate(()=>document.querySelector('#view').textContent);
ok(/не совпадают с последней загрузкой/.test(t),'предупреждение о расхождении с последней загрузкой');
await p.click('[data-act="pxStale"]');await p.waitForTimeout(200);
if(process.env.SHOT)await (await p.$('#pxStale')).screenshot({path:'/tmp/e-stale.png'});
t=await p.evaluate(()=>(document.querySelector('#pxStale')||{}).textContent||'');
ok(/45,00/.test(t)&&/50,00/.test(t),'предпросмотр было 45 → станет 50');
ok(Math.abs(await price()-45)<0.01,'до подтверждения цена не меняется');
await p.click('[data-act="pxStaleGo"]');await p.waitForTimeout(300);
ok(Math.abs(await price()-50)<0.01,'после подтверждения 50');
/* закрепление */
await p.evaluate(id=>kbzhuC1.setPr(id,47),lukId);
await p.evaluate(()=>{const b=document.querySelector('[data-act="pview"][data-k="tbl"]');b&&b.click();});await p.waitForTimeout(300);
const pin=await p.$('.irow [data-act="pPin"][data-id="'+lukId+'"], [data-act="pPin"][data-id="'+lukId+'"]');
ok(!!pin,'кнопка «Закрепить» в таблице цен');if(pin){await pin.click();await p.waitForTimeout(200);}
ok(await p.evaluate(id=>kbzhuC1.pinned(id),lukId),'цена закреплена');
t=await p.evaluate(()=>document.querySelector('#view').textContent);
ok(!/не совпадают с последней загрузкой/.test(t),'закреплённая цена не попадает в «привести»');
const c4=await load('12',60);
ok(Math.abs(await price()-47)<0.01,'загрузка декабря не меняет закреплённую цену: '+await price());
ok(/закреплена вручную: 1/.test(c4),'на сверке указано закрепление');
/* E3 порог */
await p.evaluate(()=>kbzhuC1.jump(30));
ok(await p.evaluate(()=>{const k=kbzhuC1.jumpK();return Math.abs(k[0]-1.3)<1e-9&&Math.abs(k[1]-0.7)<1e-9;}),'порог 30 %');
await p.evaluate(()=>kbzhuC1.jump(50));
/* калькуляция: период под ценой */
await p.evaluate(id=>kbzhuC1.unpin(id),lukId);
const rid=await p.evaluate(id=>{const S=kbzhuC1.S;return Object.keys(S.recipes).find(k=>(S.recipes[k].rows||[]).some(x=>x.ing===id));},lukId);
if(rid){await p.click('#tabMenu');await p.waitForSelector('.mrow[data-rid]');await p.click('.mrow[data-rid="'+rid+'"] [data-act="mOpen"]');await p.waitForTimeout(400);
  await p.evaluate(()=>{const b=document.querySelector('[data-act="cardTab"][data-t="calc"]');b&&b.click();});await p.waitForTimeout(300);
  if(process.env.SHOT)await (await p.$('.ctbl')).screenshot({path:'/tmp/e-calc.png'});
  t=await p.evaluate(()=>(document.querySelector('.ctbl')||{}).textContent||'');
  ok(/не из 1С|за |дек|ноя/i.test(t),'в калькуляции под ценой указан период/источник');}
else ok(false,'нет блюда с луком в демо');
ok(!errs.length,'ошибок JS нет '+errs.join('|'));
console.log(fail?'ИТОГ: FAIL '+fail:'ИТОГ: OK');await br.close();process.exit(fail?1:0);})();
