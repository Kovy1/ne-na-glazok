/* ---------- v104: «Загрузка с нуля» — порядок шагов после «Начать заново», строка результата каждого шага, сверка с исходными файлами,
   «Итог миграции» с отчётом CSV и записью «миграция завершена» в журнал общей базы.
   Хранится на устройстве (kbzhu:mig): исходные списки спецификаций (что должно было загрузиться), результаты шагов, отметка о записи в журнал.
   Данные карт и сырья здесь не меняются: шаги выполняют те же загрузчики, что и без мастера. ---------- */
var MIG_LS='kbzhu:mig';
function migDb(){
  if(migDb.v)return migDb.v;
  var d=null;try{d=JSON.parse(lsGet(MIG_LS)||'null');}catch(e){}
  if(!d||typeof d!=='object')d={};
  if(!d.src)d.src={};if(!d.res)d.res={};
  return(migDb.v=d);
}
function migSave(){lsSet(MIG_LS,JSON.stringify(migDb()));}
function migReset(){migDb.v={src:{},res:{},from:Date.now()};migSave();}
/* результат шага: создано, обновлено, пропущено (с причинами) */
function migRes(step,o){o.at=Date.now();migDb().res[step]=o;migSave();}
/* что было в файле спецификации: запоминается при загрузке, чтобы потом сверить полноту */
function migSrcSpec(t){
  var P=t.P,seen={},ings={};
  P.dishes.forEach(function(d){d.rows.forEach(function(x){if(!ings[x.k]){var e=t.ing[x.k],st=e?specIngSt(e):'';ings[x.k]={raw:x.raw,name:x.name,id:(st==='ok'||st==='new')?e.ing:'',st:st};}});});
  migDb().src[t.file+'|'+(t.reg||'')+'|'+(t.pt||'')]={file:t.file,reg:t.reg||'',pt:t.pt||'',at:Date.now(),
    dishes:P.dishes.map(function(d){var k=normKey(d.name);var dup=!!seen[k];seen[k]=1;var o={name:d.name,dish:d.dish,num:d.num||'',out:d.out||0,dup:dup};if(d.bad)o.bad=String(d.bad);return o;}),
    ings:Object.keys(ings).map(function(k){return ings[k];})};
  migSave();
}
function migSpecDone(t,nC,nU,nNew){
  var why={};
  t.ds.forEach(function(x){
    var bd=t.P.dishes[x.i]&&t.P.dishes[x.i].bad,r=!x.sel?(bd?'ошибка в спецификации':'снята отметка'):(x.st==='has'?'уже есть в базе с тем же составом':(x.st==='same'?'повтор названия в файле':''));
    if(r)why[r]=(why[r]||0)+1;
  });
  migSrcSpec(t);
  migRes('spec',{made:nC,upd:nU,skip:Object.keys(why).reduce(function(s,k){return s+why[k];},0),why:why,extra:nNew?'новое сырьё: '+nNew:''});
}
function migMine(){return S.mode==='local'&&!S.readOnly&&!guestOn()&&(!syLinked()||syAdmin());}

/* ---------- счётчики ---------- */
function migDupNames(){
  var g={},out=[];
  Object.keys(S.recipes).forEach(function(id){var r=S.recipes[id];if(r.arch)return;var k=(r.reg||'')+'|'+(r.pt||'')+'|'+normKey(r.name);(g[k]=g[k]||[]).push(id);});
  Object.keys(g).forEach(function(k){if(g[k].length>1)out.push(g[k]);});
  return out;
}
function migDupAll(){
  var g={},out=[];
  Object.keys(S.recipes).forEach(function(id){var r=S.recipes[id],n=lyFullNum(r);if(r.arch||!n)return;var k=(r.reg||'')+'|'+(r.pt||'')+'|'+n;(g[k]=g[k]||[]).push(id);});
  Object.keys(g).forEach(function(k){if(g[k].length>1)out.push(g[k]);});
  return out;
}
/* v105: повторы номера, которые технолог отметил «Это разные блюда», — не проблема, а отдельный список «Сверено вручную» */
function migDupNums(){return migDupAll().filter(function(g){return!dupDone(g);});}
function migDupDone(){return migDupAll().filter(function(g){return dupDone(g);});}
function migNoNum(){return Object.keys(S.recipes).filter(function(id){var r=S.recipes[id];return!r.arch&&!r.pf&&!lyFullNum(r);});}
function migNoPrice(){return Object.keys(S.recipes).filter(function(id){var r=S.recipes[id];return!r.arch&&!r.pf&&!(r.sell&&Object.keys(r.sell).some(function(k){return r.sell[k]>0;}));});}
function migNoTtk(){TTK_PX=ttkPendIdx();var l=Object.keys(S.recipes).filter(function(id){return!S.recipes[id].arch&&ttkState(id)==='no';});TTK_PX=null;return l;}
function migQuar(){try{return q5Rows().filter(function(x){return!x.s.s||x.s.s==='q';});}catch(e){return[];}}
function migOrph(){
  var r=migDb().res.docx;
  if(r&&r.orph)return r.orph;      /* последняя загрузка из облака: файлы, для которых блюда не нашлось */
  SY_MX=null;
  if(!(S.sy&&S.sy.files&&S.sy.files.ready))return null;
  try{return syFiles().filter(function(x){return x.kind==='main'&&syFMenuState(x)==='none';}).map(function(x){return x.name;});}catch(e){return null;}
}
function migNoKbzhu(){return Object.keys(S.ings).filter(function(id){var g=S.ings[id];return!(g.p>0||g.f>0||g.c>0)&&g.kind==='estimate';});}
/* полнота: всё ли из исходных файлов есть в базе */
function migCheck(){
  var used={};
  Object.keys(S.recipes).forEach(function(id){(S.recipes[id].rows||[]).forEach(function(r){if(r.ing&&!r.skip&&S.ings[r.ing]&&r.tname)used[normKey(r.tname)]=1;});});
  var D=migDb(),out={files:[],dishSrc:0,dishUniq:0,dishFound:0,dishMiss:[],ingSrc:0,ingFound:0,ingMiss:[]},ingSeen={};
  Object.keys(D.src).forEach(function(k){
    var s=D.src[k],f={file:s.file,reg:s.reg,pt:s.pt,n:s.dishes.length,u:0,found:0};
    s.dishes.forEach(function(d){
      out.dishSrc++;if(d.dup)return;
      f.u++;out.dishUniq++;
      var id=specFind(d,s.reg,s.pt);
      if(id&&S.recipes[id]&&!S.recipes[id].arch){f.found++;out.dishFound++;}
      else out.dishMiss.push(d.name+(d.num&&d.name.indexOf(d.num)<0?' (ТТК №'+d.num+')':'')+(s.reg?' · '+regionName(s.reg):'')+(d.bad?' — ошибка в спецификации: '+d.bad:''));
    });
    s.ings.forEach(function(x){
      var raw=typeof x==='string'?x:x.raw,nm=typeof x==='string'?x:x.name,k=normKey(raw);if(ingSeen[k])return;ingSeen[k]=1;out.ingSrc++;
      if(x.id&&S.ings[x.id]){out.ingFound++;return;}      /* при загрузке связано с сырьём или создано, и это сырьё есть */
      if(x.st==='skip'){out.ingMiss.push(raw+' — пропущено при загрузке');return;}
      if(used[normKey(nm)]){out.ingFound++;return;}
      var m=c1Match(raw,S.ings);
      if(m.id&&(m.how==='alias'||m.how==='exact'))out.ingFound++;else out.ingMiss.push(raw);
    });
    out.files.push(f);
  });
  return out;
}
function migSum(){
  var rec=Object.keys(S.recipes).filter(function(id){return!S.recipes[id].arch;}),base={},orph=migOrph(),q=migQuar(),C=migCheck();
  rec.forEach(function(id){base[normKey(recBase(S.recipes[id]))]=1;});
  return{
    at:Date.now(),dishes:Object.keys(base).length,cards:rec.length,ings:Object.keys(S.ings).length,
    prices:Object.keys(S.ings).filter(function(id){return S.ings[id].price!=null;}).length,ph:Object.keys(S.cfg).filter(isPhId).length,
    noTtk:migNoTtk(),noPrice:migNoPrice(),quar:q,orph:orph,dupNums:migDupNums(),dupDone:migDupDone(),dupNames:migDupNames(),noNum:migNoNum(),noKbzhu:migNoKbzhu(),check:C
  };
}
function migNames(ids){return ids.map(function(id){return recLabel(S.recipes[id]);});}

/* ---------- экран ---------- */
var MIG_STEPS=[
  ['base','База сырья и КБЖУ','Загрузите таблицу сырья с КБЖУ и нормами потерь: «Сырьё и КБЖУ» → «Импорт из таблицы». Позже позиции из 1С будут находить сырьё по названию.'],
  ['spec','Блюда из спецификации 1С','Загрузите ресурсную спецификацию: выберите регион и объект. Каждое блюдо станет карточкой с отметкой «ТТК нет».'],
  ['dups','Дубли и блюда без номера ТТК','Проверьте списки ниже: одинаковые названия, повторы номеров ТТК и блюда без номера. Исправьте название или номер в карточке.'],
  ['docx','ТТК .docx на карточки','«ТТК в облаке» → «Загрузить все карты из облака» → «Привязать ТТК к блюдам». Файл находит карточку по номеру и названию, дубль не создаётся. «ТТК без блюда» создаются только своей кнопкой.'],
  ['c1','Цены и закупки 1С','«Сырьё и КБЖУ» → «Цены» → загрузить файл закупок 1С. Новые позиции 1С свяжите с сырьём.'],
  ['quar','Карантин и подтверждение','Разберите цены в карантине: подтвердите или исправьте. Пока цена в карантине, она не входит в расчёт.'],
  ['check','Сверка','Сравните с исходными файлами: блюд и позиций сырья должно быть столько же. Расхождения — списком ниже.']
];
function migResTxt(o){
  if(!o)return'';
  var b=[];
  if(o.made!=null)b.push('создано '+o.made);if(o.upd!=null)b.push('обновлено '+o.upd);if(o.tied)b.push('привязано '+o.tied);if(o.skip!=null)b.push('пропущено '+o.skip);
  var why=o.why?Object.keys(o.why).map(function(k){return k+': '+o.why[k];}).join(', '):'';
  return b.join(', ')+(why?' ('+why+')':'')+(o.extra?'. '+o.extra:'');
}
function migList(id,title,L,max){
  if(!L||!L.length)return'';
  max=max||30;
  return'<details class="pgroup" id="'+id+'"><summary>'+esc(title)+' · '+L.length+'</summary><ul class="miglist">'+L.slice(0,max).map(function(t){return'<li>'+esc(t)+'</li>';}).join('')+(L.length>max?'<li>… ещё '+(L.length-max)+' (полный список — в отчёте)</li>':'')+'</ul></details>';
}
function migStepNow(M,C,S0){
  return{
    base:'В базе '+S0.ings+' поз. сырья'+(S0.noKbzhu.length?', без КБЖУ: '+S0.noKbzhu.length:''),
    spec:M.res.spec?migResTxt(M.res.spec):(Object.keys(M.src).length?'':'ещё не загружено'),
    dups:'одинаковых названий: '+S0.dupNames.length+', повторов номеров ТТК: '+S0.dupNums.length+(S0.dupDone.length?' (сверено вручную: '+S0.dupDone.length+')':'')+', без номера ТТК: '+S0.noNum.length,
    docx:M.res.docx?migResTxt(M.res.docx):'',
    c1:M.res.c1?migResTxt(M.res.c1):(S0.ph?'загрузок цен: '+S0.ph:'ещё не загружено'),
    quar:'в карантине: '+S0.quar.length,
    check:C.dishSrc?'блюд в файлах '+C.dishUniq+' (строк '+C.dishSrc+'), найдено '+C.dishFound+'; сырья в файлах '+C.ingSrc+', найдено '+C.ingFound:'нет исходных файлов: загрузите спецификацию через шаг 2'
  };
}
function migHtml(){
  if(!migMine())return'';
  var M=migDb(),S0=migSum(),C=S0.check,now=migStepNow(M,C,S0),open=!!S.migOpen;
  var head='<p class="hint">Порядок загрузки после «Начать заново». Строка под шагом — результат последнего действия. <b>Без ТТК: <span id="migNoTtk">'+S0.noTtk.length+'</span></b> · <b>без цены: <span id="migNoPrice">'+S0.noPrice.length+'</span></b></p>';
  if(!open)return'<section class="card mig" id="migCard"><h3 class="h3">Загрузка с нуля</h3>'+head+'<div class="btns"><button class="btn" data-act="migOpen">Открыть шаги и итог миграции</button></div></section>';
  var btn={base:'<button class="btn mini" data-act="migGo" data-k="base">Открыть базу сырья</button>',spec:'<button class="btn mini" data-act="migGo" data-k="spec" data-edit>Загрузить спецификацию</button>',
    docx:(ttkCloudOn()?'<button class="btn mini" data-act="migGo" data-k="cloud">ТТК в облаке</button> ':'')+'<button class="btn mini" data-act="migGo" data-k="ttk" data-edit>Загрузить .docx</button>',
    c1:'<button class="btn mini" data-act="migGo" data-k="c1" data-edit>Загрузить закупки 1С</button>',quar:'<button class="btn mini" data-act="migGo" data-k="quar">Открыть карантин</button>'};
  var h='<section class="card mig" id="migCard"><h3 class="h3">Загрузка с нуля</h3>'+head+'<ol class="migsteps">';
  MIG_STEPS.forEach(function(s){
    h+='<li data-step="'+s[0]+'"><b>'+s[1]+'</b><p class="hint">'+s[2]+'</p>'+(btn[s[0]]?'<div class="btns">'+btn[s[0]]+'</div>':'')+'<p class="migres" id="migRes-'+s[0]+'">'+esc(now[s[0]]||'')+'</p>';
    if(s[0]==='dups')h+=migList('migDupNames','Одинаковые названия',S0.dupNames.map(function(g){return migNames(g).join(' / ');}))+dupListHtml('migDupNums','Повтор номера ТТК',S0.dupNums,false)+dupListHtml('migDupDone','Сверено вручную: разные блюда',S0.dupDone,true)+migList('migNoNum','Без номера ТТК',migNames(S0.noNum));
    if(s[0]==='check')h+=migList('migMissDish','Блюда из файла, которых нет в базе',C.dishMiss)+migList('migMissIng','Сырьё из файла, которое не сопоставлено',C.ingMiss);
    h+='</li>';
  });
  h+='</ol>'+migTotalHtml(S0)+'<div class="btns"><button class="btn" data-act="migClose">Свернуть</button></div></section>';
  return h;
}
function migRows(S0){
  return[
    ['Блюд (уникальных названий)',S0.dishes],['Карт (с регионами и объектами)',S0.cards],['Позиций сырья',S0.ings],['Сырьё с закупочной ценой',S0.prices],['Загрузок истории цен',S0.ph],
    ['Без ТТК',S0.noTtk.length],['Без цены продажи',S0.noPrice.length],['В карантине',S0.quar.length],['ТТК без блюда',S0.orph===null?'не проверено (откройте «ТТК в облаке»)':S0.orph.length],
    ['Дубли номеров ТТК',S0.dupNums.length],['Сверено вручную: разные блюда',S0.dupDone.length],['Одинаковые названия',S0.dupNames.length],['Без номера ТТК',S0.noNum.length],
    ['Блюд в исходных файлах',S0.check.dishUniq],['Из них найдено в базе',S0.check.dishFound],['Сырья в исходных файлах',S0.check.ingSrc],['Из него сопоставлено',S0.check.ingFound]
  ];
}
function migLists(S0){
  return[
    ['Без ТТК',migNames(S0.noTtk)],['Без цены продажи',migNames(S0.noPrice)],['В карантине',S0.quar.map(function(x){return(x.v.nm||'')+' · '+(x.objName||'')+' · '+(x.period||'');})],
    ['ТТК без блюда',S0.orph||[]],['Дубли номеров ТТК',S0.dupNums.map(function(g){return migNames(g).join(' / ');})],['Сверено вручную: разные блюда',S0.dupDone.map(function(g){return migNames(g).join(' / ');})],['Без номера ТТК',migNames(S0.noNum)],
    ['Блюда из файла, которых нет в базе',S0.check.dishMiss],['Сырьё из файла, не сопоставлено',S0.check.ingMiss]
  ];
}
function migTotalHtml(S0){
  var M=migDb();
  return'<div class="migsum" id="migSum"><h4 class="h4">Итог миграции</h4><table class="migtab"><tbody>'+migRows(S0).map(function(r,i){return'<tr data-i="'+i+'"><td>'+esc(r[0])+'</td><td class="num">'+esc(String(r[1]))+'</td></tr>';}).join('')+'</tbody></table>'
    +migLists(S0).map(function(l,i){return migList('migL'+i,l[0],l[1],15);}).join('')
    +'<div class="btns"><button class="btn" data-act="migCsv">Скачать отчёт (CSV)</button>'
    +(M.done?'<span class="tstat ok" id="migDone">Записано в журнал: '+esc(new Date(M.done.at).toLocaleString('ru-RU'))+'</span>':'<button class="btn primary" data-act="migLog" data-edit'+(S.migBusy?' disabled':'')+'>Миграция завершена: записать в журнал</button>')+'</div>'
    +(S.migMsg?'<p class="hint" id="migMsg">'+esc(S.migMsg)+'</p>':'')+'</div>';
}
function migCsvText(S0){
  function c(v){v=String(v==null?'':v);return/[;"\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v;}
  var L=['Итог миграции «Не на глазок»;'+c(new Date(S0.at).toLocaleString('ru-RU')),'Показатель;Значение'];
  migRows(S0).forEach(function(r){L.push(c(r[0])+';'+c(r[1]));});
  migLists(S0).forEach(function(l){L.push('');L.push(c(l[0])+' ('+l[1].length+')');l[1].forEach(function(t){L.push(';'+c(t));});});
  return'﻿'+L.join('\r\n');
}
function migDev(){
  var u=navigator.userAgent||'',os=/Windows/.test(u)?'Windows':/Android/.test(u)?'Android':/iPhone|iPad/.test(u)?'iOS':/Mac OS/.test(u)?'macOS':/Linux/.test(u)?'Linux':'устройство';
  var br=/Edg\//.test(u)?'Edge':/YaBrowser/.test(u)?'Яндекс':/Firefox/.test(u)?'Firefox':/Chrome/.test(u)?'Chrome':/Safari/.test(u)?'Safari':'браузер';
  return os+', '+br;
}
function migSumText(S0){
  return'блюд '+S0.dishes+', карт '+S0.cards+', сырья '+S0.ings+', с ценой '+S0.prices+', без ТТК '+S0.noTtk.length+', без цены '+S0.noPrice.length+', в карантине '+S0.quar.length
    +', ТТК без блюда '+(S0.orph===null?'не проверено':S0.orph.length)+', дублей номеров ТТК '+S0.dupNums.length+', сверено вручную '+S0.dupDone.length+'; из файлов: блюд '+S0.check.dishFound+' из '+S0.check.dishUniq+', сырья '+S0.check.ingFound+' из '+S0.check.ingSrc;
}
function migLog(){
  var S0=migSum(),M=migDb(),txt=migSumText(S0),dev=migDev();
  function ok(where){M.done={at:Date.now(),sum:txt,dev:dev,where:where};migSave();S.migBusy=false;S.migMsg='Записано '+where+': '+txt;migPaint();}
  if(!syLinked()){ok('на этом устройстве (общая база не подключена)');return Promise.resolve(true);}
  if(!(S.sy.info&&Number(S.sy.info.v)>=33&&Number(S.sy.info.fix)>=3)){S.migMsg='Для записи в журнал общей базы нужен скрипт правки 33.3: вставьте новый (Личный кабинет → Настройка скрипта).';migPaint();return Promise.resolve(false);}
  S.migBusy=true;S.migMsg='';migPaint();
  return syPost('migdone',{sum:txt,dev:dev}).then(function(){ok('в журнал общей базы');return true;},function(e){S.migBusy=false;S.migMsg=syErrText(e);migPaint();return false;});
}
function migPaint(){var el=$('#migCard');if(el)el.outerHTML=migHtml();}
function migClick(act,b){
  switch(act){
    case'migOpen':S.migOpen=true;migPaint();if(ttkCloudOn()&&S.sy.files&&!S.sy.files.ready)syFilesLoad(false,true).then(migPaint,migPaint);return true;
    case'migClose':S.migOpen=false;migPaint();return true;
    case'migCsv':exportFile(migCsvText(migSum()),'Итог миграции '+new Date().toISOString().slice(0,10)+'.csv');return true;
    case'migLog':if(!migDb().done&&!S.migBusy)migLog();return true;
    case'migGo':
      var k=b.getAttribute('data-k');
      if(k==='spec'){$('#specFile').click();return true;}
      if(k==='ttk'){$('#ttkFile').click();return true;}
      if(k==='c1'){$('#c1File').click();return true;}
      if(k==='cloud'){S.tab='cloud';}
      else if(k==='base'){S.tab='base';S.bsub='kbzhu';}
      else if(k==='quar'){S.tab='base';S.bsub='price';}
      renderAll();window.scrollTo(0,0);return true;
  }
  return false;
}
try{window.kbzhuMig={sum:migSum,csv:function(){return migCsvText(migSum());},db:migDb,check:migCheck,log:migLog,reset:migReset};}catch(e){}      /* для проверок */
