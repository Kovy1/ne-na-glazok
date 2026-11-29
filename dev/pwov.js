/* P2: нет горизонтальной прокрутки страницы на 1083, 800 и 390 px на всех вкладках, включая длинные названия и «−25 581,4 %» */
const { chromium } = require(process.env.PW_MODULE || 'playwright');const path=require('path'),fs=require('fs');
(async()=>{const br=await chromium.launch({executablePath:process.env.PW_CHROMIUM||undefined,args:['--no-sandbox']});
let fail=0;const errs=[];
const D=JSON.parse(fs.readFileSync('fixtures/steel/demo.json','utf8'));
const base=Object.keys(D.recipes).find(k=>!D.recipes[k].arch&&!D.recipes[k].reg&&D.recipes[k].sell);
const r=JSON.parse(JSON.stringify(D.recipes[base]));
r.name='Котлета рубленая из филе цыплёнка-бройлера с сыром «Российский» и соусом сливочно-грибным по-домашнему (полуфабрикат охлаждённый)';
r.sell={main:0.05};r.ttk=Object.assign({},r.ttk,{num:'99999'});D.recipes.zzlong=r;
for(const W of [1083,800,390]){
  const p=await (await br.newContext({viewport:{width:W,height:900}})).newPage();p.on('pageerror',e=>errs.push(W+': '+e.message));
  await p.goto('file://'+path.resolve('kbzhu.html'));
  await p.evaluate(D=>{localStorage.clear();localStorage.setItem('kbzhu:v1',D);localStorage.setItem('kbzhu:tab','home');},JSON.stringify(D));
  await p.reload();await p.waitForSelector('#view > *');
  const neg=await p.evaluate(()=>/[-−]\d[\d\s ]*\d,\d\s?%/.test(document.querySelector('#view').textContent));
  if(W===1083)console.log('на обзоре есть отрицательная маржа вида «−25 581,4 %»:',neg,await p.evaluate(()=>((document.querySelector('.hlow')||{}).textContent||'нет таблицы').slice(0,300)));
  const res=[];
  for(const t of ['home','menu','fc','abc','px','calc','calcc','rev','base','dir','sync']){
    await p.evaluate(t=>{const S=window.kbzhuC1&&kbzhuC1.S;const m={home:'home',menu:'menu',fc:'fc',abc:'abc',px:'base',calc:'calc',calcc:'calc',rev:'rev',base:'base',dir:'dir',sync:'sync'};S.tab=m[t];if(t==='px')S.bsub='price';if(t==='base')S.bsub='kbzhu';if(t==='calcc'){S.cur=Object.keys(S.recipes).find(k=>!S.recipes[k].arch);S.cardTab='calc';S.ttkHome=false;}kbzhuC1.render();},t);
    await p.waitForTimeout(250);
    const o=await p.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth);
    res.push(t+':'+o);if(o>0)fail++;
  }
  console.log(W,res.join(' '));
  if(process.env.SHOT){await p.evaluate(()=>{kbzhuC1.S.tab='home';kbzhuC1.render();});await p.waitForTimeout(300);const s=await p.$('.hlow');if(s)await s.evaluate(e=>e.scrollIntoView());await p.screenshot({path:'/tmp/ov-'+W+'.png'});}
  await p.context().close();
}
if(errs.length){console.log(errs.join('\n'));fail++;}
console.log(fail?'ИТОГ: FAIL '+fail:'ИТОГ: OK');await br.close();process.exit(fail?1:0);})();
