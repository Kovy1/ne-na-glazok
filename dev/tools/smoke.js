/* Проверка запуска релизной страницы: 1200 и 390 px, сеть кроме file:// заблокирована, ошибок быть не должно */
const { chromium } = require(process.env.PW_MODULE);const path=require('path');
(async()=>{const br=await chromium.launch({executablePath:process.env.PW_CHROMIUM,args:['--no-sandbox']});let bad=0;
for(const w of [1200,390]){const ctx=await br.newContext({viewport:{width:w,height:900}});const net=[];await ctx.route('**/*',r=>{const u=r.request().url();if(u.startsWith('file://'))return r.continue();net.push(r.request().method());return r.abort();});
const p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto('file://'+path.resolve(process.argv[2]));await p.waitForTimeout(2500);
const t=await p.evaluate(()=>({title:document.title,foot:(document.body.textContent.match(/верси[яи]\s*\d+/i)||[''])[0]}));
console.log(w,'errors',JSON.stringify(errors),t.title,'|',t.foot,'| запросов (заблокированы):',net.length,'POST:',net.filter(m=>m==='POST').length);if(errors.length)bad++;await ctx.close();}
await br.close();process.exit(bad?1:0);})();
