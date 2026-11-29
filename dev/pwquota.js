/* G1: предупреждение о заполнении памяти браузера и сообщение при QuotaExceededError */
const { chromium } = require(process.env.PW_MODULE || 'playwright');const path=require('path'),fs=require('fs');
(async()=>{const br=await chromium.launch({executablePath:process.env.PW_CHROMIUM||undefined,args:['--no-sandbox']});
const p=await (await br.newContext({viewport:{width:1440,height:900}})).newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
let fail=0;const ok=(c,m)=>{console.log((c?'ok  ':'FAIL')+' '+m);if(!c)fail++;};
await p.goto('file://'+path.resolve('kbzhu.html'));
await p.evaluate(D=>{localStorage.clear();localStorage.setItem('kbzhu:v1',D);localStorage.setItem('kbzhu:tab','base');localStorage.setItem('zz:junk','x'.repeat(4200000));},fs.readFileSync('fixtures/steel/demo.json','utf8'));
await p.reload();await p.waitForSelector('#view > *');await p.waitForTimeout(500);
const bar=()=>p.evaluate(()=>{const b=document.querySelector('#bkBar');return b&&!b.hidden?b.textContent:'';});
let t=await bar();ok(/Память браузера заполнена на 8\d %/.test(t),'предупреждение >80 %: '+t.slice(0,60));
await p.click('[data-act="lsLater"]');await p.waitForTimeout(100);
ok(!/Память браузера/.test(await bar()),'«Позже» скрывает предупреждение');
/* переполнение: запись основной базы падает с QuotaExceededError */
await p.evaluate(()=>{const o=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='kbzhu:v1'){const e=new DOMException('full','QuotaExceededError');throw e;}return o.call(this,k,v);};});
await p.fill('.irow input.nm >> nth=0','Тест переполнения');await p.waitForTimeout(900);
t=await bar();ok(/Память браузера заполнена — последние правки не сохранены/.test(t)&&/Скачать данные одним файлом/.test(t),'сообщение о переполнении с предложением копии');
const st=await p.evaluate(()=>document.querySelector('#status').textContent);ok(/Память браузера заполнена/.test(st),'строка состояния: '+st);
const [dl]=await Promise.all([p.waitForEvent('download',{timeout:5000}).catch(()=>null),p.click('#bkBar [data-act="dfOut"]')]);
ok(!!dl,'копия данных скачивается');
ok(!errs.length,'ошибок JS нет '+errs.join('|'));
console.log(fail?'ИТОГ: FAIL '+fail:'ИТОГ: OK');await br.close();process.exit(fail?1:0);})();
