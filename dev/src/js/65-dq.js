/* ---------- качество данных: проверки по всем картам региона и по базе сырья; отчёт без автоматических правок ----------
   Ничего не исправляется само: для каждой находки — карта, поле, текущее значение, что предлагается и почему. */
var DQ_NET_TOL=0.6;
var DQ_TYPES=[
  ['out0','Выход порции не указан'],
  ['outBig','Выход порции больше 2000 г'],
  ['netMis','Сумма нетто не совпадает с выходом больше чем на 60 %'],
  ['few','В составе 2 строки сырья или меньше'],
  ['unlinked','Строки состава без сырья из базы'],
  ['dupNum','Один номер ТТК у разных блюд'],
  ['dupIng','Одно сырьё повторяется в карте'],
  ['nearIng','Почти одинаковые позиции в базе сырья'],
  ['phOrphan','История цен 1С ссылается на сырьё, которого нет в базе']
];
/* P3: технолог проверяет карты текущего региона или все карты (все регионы) */
function dqAllOk(){return!syLinked()||syAdmin();}
function dqAll(){return!!S.dqAll&&dqAllOk();}
function dqIds(){return dqAll()?Object.keys(S.recipes).sort(byName(S.recipes)):visIds();}
function dqRegName(r){return r&&r.reg&&regKnown(r.reg)?regionName(r.reg):'все регионы';}
function dqNetSum(r){return(r.rows||[]).reduce(function(a,x){return a+(x.skip?0:(Number(x.net)||0));},0);}
/* делитель для выхода «на 100/1000 порций»: тот, после которого выход становится правдоподобным */
function dqDivisor(g){
  var c=[1000,100,10];
  for(var i=0;i<c.length;i++){var v=g/c[i];if(v>=20&&v<=2000)return c[i];}
  return 0;
}
function dqCore(s){return normKey(String(s||'').replace(/\(.*?\)/g,' ')).replace(/\b(пищевая|пищевой|пищевое|йодированная|вес|фас|охл|с м|зам)\b/g,' ').replace(/\s+/g,' ').trim();}
function dqScan(){
  var ids=dqIds(),T={},byNum={};
  DQ_TYPES.forEach(function(t){T[t[0]]=[];});
  function add(k,id,field,cur,prop,why){T[k].push({id:id,name:S.recipes[id]?recLabel(S.recipes[id]):String(id),field:field,cur:cur,prop:prop,why:why});}
  ids.forEach(function(id){
    var r=S.recipes[id];if(!r||r.arch)return;
    var rows=(r.rows||[]).filter(function(x){return!x.skip;}),out=Number(r.output)||0,ns=dqNetSum(r);
    if(!(out>0))add('out0',id,'Выход порции','не указан','указать выход порции по ТТК','без выхода нельзя проверить нетто и посчитать КБЖУ на порцию');
    else if(out>ANOM_OUT){var dv=dqDivisor(out);add('outBig',id,'Выход порции',fmtOut(out),dv?'÷ '+dv+' = '+fmtOut(out/dv)+' (и состав ÷ '+dv+')':'сверить с ТТК',dv?'похоже, рецептура на '+dv+' порций принята за одну':'выход больше 2 кг на порцию');}
    if(out>0&&rows.length&&Math.abs(ns-out)/out>DQ_NET_TOL)add('netMis',id,'Сумма нетто',fmtOut(ns)+' при выходе '+fmtOut(out),'сверить выход и нетто с ТТК','расхождение '+fmt(Math.abs(ns-out)/out*100,0)+' %: ошибка в выходе или в количестве сырья');
    if(out>0&&rows.length<=2)add('few',id,'Состав',rows.length?rows.length+' стр.: '+rows.map(function(x){var g=x.ing&&S.ings[x.ing];return(g?g.name:(x.tname||'—'))+' '+fmt(Number(x.net)||0,1)+' г';}).join('; '):'пусто','дополнить состав по ТТК','карта с таким составом считается полной, и её себестоимость занижена');
    var un=rows.filter(function(x){return!x.ing||!S.ings[x.ing];});
    if(un.length)add('unlinked',id,'Строки состава',un.length+': '+un.slice(0,4).map(function(x){return x.tname||'без названия';}).join('; ')+(un.length>4?'…':''),'выбрать сырьё из базы','без сырья из базы у строки нет цены и КБЖУ');
    var seen={},dup=[];
    rows.forEach(function(x){if(!x.ing)return;if(seen[x.ing]===1)dup.push(x.ing);seen[x.ing]=(seen[x.ing]||0)+1;});
    if(dup.length)add('dupIng',id,'Состав',dup.map(function(i){return(S.ings[i]?S.ings[i].name:'—')+' ×'+seen[i];}).join('; '),'объединить строки или проверить, не ошибка ли','одно сырьё дважды в одной карте');
    var num=String(ttkVal(r,'num')||'').trim();
    if(num)(byNum[num]||(byNum[num]=[])).push(id);
  });
  Object.keys(byNum).forEach(function(num){
    var l=byNum[num],names={};l.forEach(function(id){names[normKey(ttkCore(recBase(S.recipes[id])))]=1;});
    if(Object.keys(names).length<2||dupDone(l))return;      /* v105: «Это разные блюда» — сверено технологом */
    l.forEach(function(id){add('dupNum',id,'Номер ТТК','№'+num+' — у '+l.length+' блюд','присвоить уникальный номер','номер ТТК должен однозначно указывать на карту');});
  });
  /* почти одинаковые позиции сырья: одно название — начало другого в том же разделе («Соль поваренная» / «Соль поваренная пищевая») */
  var ings=Object.keys(S.ings).map(function(id){return{id:id,k:dqCore(S.ings[id].name),cat:ingCat(S.ings[id]),n:S.ings[id].name};}).filter(function(x){return x.k.length>=4;});
  ings.sort(function(a,b){return a.k<b.k?-1:a.k>b.k?1:0;});
  for(var i=0;i<ings.length;i++)for(var j=i+1;j<ings.length&&ings[j].k.indexOf(ings[i].k)===0;j++){
    var a=ings[i],b=ings[j],rest=b.k.slice(a.k.length);
    if(a.cat!==b.cat||(rest&&rest.charAt(0)!==' '))continue;
    if(rest.trim().split(' ').length>2)continue;
    T.nearIng.push({ing:a.id,ing2:b.id,name:a.n,field:'Сырьё',cur:'«'+a.n+'» и «'+b.n+'»','prop':'объединить в «Сырьё и КБЖУ» → «Объединить сырьё», если это одно и то же',why:'дубли делят историю цен и сопоставление с 1С'});
  }
  /* строки истории цен без сырья в базе (по позициям 1С) */
  if(!NOPRICE)phOrphans().forEach(function(e){
    var c=e.cand.ex.length===1?S.ings[e.cand.ex[0]].name:(e.cand.ex.length>1?'выбрать из '+e.cand.ex.length+' похожих':(e.cand.fz?'похоже: '+S.ings[e.cand.fz].name:'выбрать сырьё вручную'));
    T.phOrphan.push({ph:e.key,name:e.nm||'без названия',field:'История цен 1С',cur:'строк: '+e.rows+', прежний id '+(e.sid||e.ing),prop:'связать с «'+c+'» (Восстановить связь)',why:'цены этих загрузок не попадают в себестоимость'});
  });
  return T;
}
function dqCount(T){return DQ_TYPES.reduce(function(a,t){return a+T[t[0]].length;},0);}
function dqHtml(){
  var T=dqScan(),n=dqCount(T);
  var tg=dqAllOk()?'<div class="seg" role="group" aria-label="Какие карты проверять"><button type="button" class="btn mini'+(dqAll()?'':' on')+'" data-act="dqScope" data-v="0" aria-pressed="'+!dqAll()+'">Текущий регион</button><button type="button" class="btn mini'+(dqAll()?' on':'')+'" data-act="dqScope" data-v="1" aria-pressed="'+dqAll()+'">Все регионы</button></div>':'';
  var chk='Проверено карт: <b class="dqn0">'+dqIds().filter(function(id){return!S.recipes[id].arch;}).length+'</b>'+(dqAll()?' (все регионы)':' (регион «'+esc(regionName(curRegion()))+'»)')+'.';
  if(!n)return'<div class="dq">'+tg+'<p class="hmok">'+chk+' Проверки карт и базы сырья замечаний не нашли.</p></div>';
  return'<div class="dq">'+tg+'<p class="hint">'+chk+' Ничего не исправляется автоматически: откройте карту и поправьте по ТТК. Полный список с предложениями — в отчёте.</p>'
    +DQ_TYPES.filter(function(t){return T[t[0]].length;}).map(function(t){
      var l=T[t[0]];
      return'<details class="dqg" data-k="'+t[0]+'"><summary><span>'+esc(t[1])+'</span><b class="num">'+l.length+'</b></summary><ul class="dql">'
        +l.slice(0,40).map(function(x){
          var b=x.ph?(uiRO()?'':'<button class="btn mini" data-act="phlOpen">Восстановить связь</button>'):x.ing?'<button class="btn mini" data-act="dqIng" data-q="'+esc(S.ings[x.ing].name)+'">Открыть сырьё</button>':'<button class="btn mini" data-act="dqOpen" data-rid="'+esc(x.id)+'">Открыть карту</button>';
          var rg=dqAll()&&x.id&&S.recipes[x.id]?' · '+esc(dqRegName(S.recipes[x.id])):'';
          return'<li><span class="dqn"><b>'+esc(x.ing?x.cur:x.name)+'</b><small>'+(x.ing?'':esc(x.field+': '+x.cur)+rg+' · ')+'предложение: '+esc(x.prop)+'</small></span>'+b+'</li>';
        }).join('')+(l.length>40?'<li class="muted">и ещё '+(l.length-40)+' — в отчёте</li>':'')+'</ul></details>';
    }).join('')
    +'<div class="btns"><button class="btn" data-act="dqCsv">'+IC.dl+'Скачать отчёт (CSV)</button></div></div>';
}
function dqCsv(){
  var T=dqScan(),q=function(v){v=String(v==null?'':v);return/[;"\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v;},L=[['Проверка','Карта / сырьё','Номер ТТК','Регион','Поле','Текущее значение','Предлагаемое значение','Причина'].join(';')];
  DQ_TYPES.forEach(function(t){T[t[0]].forEach(function(x){
    var r=x.id&&S.recipes[x.id];
    L.push([t[1],x.ing?x.cur:x.name,r?ttkVal(r,'num'):'',r?dqRegName(r):'',x.field,x.cur,x.prop,x.why].map(q).join(';'));
  });});
  exportFile('﻿'+L.join('\r\n'),'Не на глазок — отчёт по данным'+(dqAll()?' (все регионы)':'')+' '+new Date().toISOString().slice(0,10)+'.csv');
}
function dqClick(act,b){
  switch(act){
    case'dqOpen':var id=b.getAttribute('data-rid');if(S.recipes[id]){S.cardTab='card';mOpenCard(id);}return true;
    case'dqIng':S.tab='base';S.bsub='kbzhu';S.q=b.getAttribute('data-q')||'';renderAll();window.scrollTo(0,0);return true;
    case'dqCsv':dqCsv();return true;
    case'dqScope':S.dqAll=b.getAttribute('data-v')==='1';renderAll();return true;
  }
  return false;
}
try{window.kbzhuDq={scan:dqScan,count:dqCount};}catch(e){}      /* для проверок */
