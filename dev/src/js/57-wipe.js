/* ---------- «Начать заново»: удалить ТТК, цены с историей, отчёты фудкоста и (v104) базу сырья, чтобы загрузить всё заново ----------
   Порядок: выбор → скачать копию .json → проверить её (файл читается, числа совпадают с текущими) → слово → удаление.
   В общей базе удаление идёт пакетами по WP_CH позиций с прогрессом; задание хранится на устройстве (kbzhu:wipeJob),
   при обрыве — «Продолжить очистку»: сначала читаем общую базу и пропускаем уже удалённое, повторно ничего не удаляется. */
var WIPE_WORD='ОЧИСТИТЬ',WP_JOB='kbzhu:wipeJob',WP_CH=25;
function wpS(){return S.wipe||(S.wipe={open:false,rec:true,price:true,fc:true,ing:false,dl:false,saved:false,chk:null,word:'',busy:false});}
/* очищать может технолог; без общей базы — владелец этого браузера */
function wpOn(){return S.mode==='local'&&!S.readOnly&&!guestOn()&&(!syLinked()||syAdmin());}
function wpNm(){try{return nmDb().l||{};}catch(e){return{};}}
function wpCounts(){
  var n={rec:Object.keys(S.recipes).length,price:0,ph:Object.keys(S.cfg).filter(isPhId).length,fc:S.fc&&S.fc.batches?Object.keys(S.fc.batches).length:0,
    ing:Object.keys(S.ings).length,loss:0,al:0,alIng:0,nm:Object.keys(wpNm()).length};
  Object.keys(S.ings).forEach(function(id){
    var g=S.ings[id];
    if(g.price!=null||g.px)n.price++;
    if(g.loss&&Object.keys(g.loss).some(function(k){return g.loss[k]!=null;}))n.loss++;
    if(g.aliases&&g.aliases.length){n.al+=g.aliases.length;n.alIng++;}
  });
  return n;
}
function wpAny(w){return w.rec||w.price||w.fc||w.ing;}
function wpReady(w){return wpAny(w)&&w.saved&&w.word.trim().toUpperCase()===WIPE_WORD&&!w.busy&&!wpJob();}
/* что остаётся после очистки (2.3) */
function wpKeepHtml(w){
  var L=[],pts=S.dr&&S.dr.ld?S.dr.pts.length:null,c=null;
  try{c=syLinked()?cmCounts().all:null;}catch(e){}
  if(!w.ing)L.push('база сырья: '+Object.keys(S.ings).length+' поз. с КБЖУ, нормами потерь и названиями из 1С');
  L.push(syLinked()?'пользователи и коды доступа':'настройки доступа этого браузера');
  L.push('регионы: '+regionList().length+(pts!==null?', объекты: '+pts:', объекты'));
  L.push('папки меню: '+menuCats().length);
  if(!w.fc)L.push('отчёты фудкоста');else L.push('планы мероприятий фудкоста');
  L.push('настройки (цены, пороги, ABC, фудкост)');
  L.push('журнал изменений'+(syLinked()?' общей базы':''));
  L.push('обсуждения'+(c!==null?': '+c:''));
  return'<div class="wkeep"><b>Останется:</b><ul>'+L.map(function(t){return'<li>'+esc(t)+'</li>';}).join('')+'</ul></div>';
}
function wipeHtml(){
  if(!wpOn())return'';
  var j=wpJob();
  if(j)return wpJobHtml(j);
  var w=wpS(),n=wpCounts(),shared=syLinked();
  if(!w.open)return'<section class="card wipe" id="wipeCard"><h3 class="h3">Начать заново</h3><p class="hint">Удалить ТТК, цены с историей, отчёты фудкоста и, если нужно, базу сырья, чтобы загрузить всё заново. Перед удалением скачивается и проверяется копия.</p><div class="btns"><button class="btn" data-act="wpOpen" data-edit>Очистить данные…</button></div>'+(S.wipe&&S.wipe.last?'<p class="hint">'+esc(S.wipe.last)+'</p>':'')+'</section>';
  if(S.fc&&!S.fc.ld&&!S.fc.loading)fcLoad().then(function(){if(S.wipe&&S.wipe.open)wpPaint();});
  function ck(k,t,dis){return'<label class="chk"><input type="checkbox" data-act="wpSel" data-edit data-k="'+k+'"'+(w[k]?' checked':'')+(dis?' disabled':'')+'> '+t+'</label>';}
  var chk=w.chk?'<span class="tstat '+(w.chk.ok?'ok':'bad')+'" id="wpChkRes">'+esc(w.chk.t)+'</span>':'';
  return'<section class="card wipe" id="wipeCard"><h3 class="h3">Начать заново</h3>'
    +'<p class="w-bad" style="margin:0 0 8px">'+(shared?'Данные удалятся из общей базы у всех пользователей, а не только у вас. Вернуть их можно только из копии, которую вы скачаете и проверите ниже.':'Данные удалятся из этого браузера. Вернуть их можно только из копии, которую вы скачаете и проверите ниже.')+'</p>'
    +ck('rec','ТТК и блюда меню: '+n.rec+' (вместе с ценами продажи и отметками деклараций)',w.ing)
    +ck('price','Закупочные цены сырья: '+n.price+' поз., история цен: '+n.ph+' загр.',w.ing)
    +ck('fc','Отчёты фудкоста: '+(S.fc&&S.fc.ld?n.fc+' загр.':'загружаю…')+' (планы мероприятий остаются)')
    +ck('ing','База сырья и КБЖУ: '+n.ing+' поз. (вместе с ней удаляются ТТК и цены)')
    +(w.ing?'<p class="w-bad" id="wpIngWarn" style="margin:4px 0 8px">Вместе с базой сырья пропадут нормы потерь ('+n.loss+' поз.), запомненные названия из 1С ('+n.al+' у '+n.alIng+' поз.) и привязки позиций 1С к сырью ('+n.nm+'). Всё это есть в копии .json.</p>':'')
    +wpKeepHtml(w)
    +'<ol class="wsteps"><li><button class="btn'+(w.dl?'':' primary')+'" data-act="wpSave">Скачать копию данных (.json)</button>'+(w.dl?' <span class="tstat ok">скачана</span>':'')+'</li>'
    +'<li><label class="btn'+(w.dl&&!w.saved?' primary':'')+(w.dl?'':' disabled')+'" for="wpChk">Проверить копию: выбрать скачанный файл</label><input type="file" id="wpChk" data-act="wpChk" accept=".json,application/json" hidden'+(w.dl?'':' disabled')+'> '+chk+'</li>'
    +'<li><label class="field w280"><span class="lbl">Введите слово '+WIPE_WORD+'</span><input data-act="wpWord" data-edit data-fk="wpword" autocomplete="off" value="'+esc(w.word)+'"'+(w.saved?'':' disabled')+'></label></li></ol>'
    +'<div class="btns"><button class="btn danger" data-act="wpGo" data-edit'+(wpReady(w)?'':' disabled')+'>'+(w.busy?'Удаляю…':'Удалить выбранное')+'</button><button class="btn" data-act="wpClose">Отмена</button></div></section>';
}
function wpPaint(){var el=$('#wipeCard');if(el)el.outerHTML=wipeHtml();}
/* копия: всё, что удаляется, и то, что хранится только на устройстве (привязки 1С, массы штук, склады) */
function wpBackupObj(){
  var d={kind:'ne-na-glazok-backup',v:104,at:new Date().toISOString(),ings:S.ings,recipes:S.recipes,cfg:S.cfg,nm:wpNm(),ls:{}};
  ['kbzhu:c1mass','kbzhu:c1obj','kbzhu:c1rule'].forEach(function(k){var v=lsGet(k);if(v)d.ls[k]=v;});
  if(S.fc&&S.fc.ld)d.fc={batches:S.fc.batches,ops:S.fc.ops};
  d.n=wpCounts();
  return d;
}
function wpBackup(){
  exportFile(JSON.stringify(wpBackupObj()),'Не на глазок — копия перед очисткой '+new Date().toISOString().slice(0,10)+'.json');
}
/* 2.4: проверка копии — файл читается, числа совпадают с текущими */
function wpVerifyText(t){
  var d,n=wpCounts(),bad=[],w=wpS();
  try{d=JSON.parse(t);}catch(e){return{ok:false,t:'Файл не читается: это не копия .json'};}
  if(!d||d.kind!=='ne-na-glazok-backup'||!d.recipes||!d.ings)return{ok:false,t:'Это не копия данных «Не на глазок»'};
  function cmp(nm,a,b){if(a!==b)bad.push(nm+': в копии '+a+', сейчас '+b);}
  cmp('карт',Object.keys(d.recipes).length,n.rec);
  cmp('позиций сырья',Object.keys(d.ings).length,n.ing);
  cmp('загрузок истории цен',Object.keys(d.cfg||{}).filter(isPhId).length,n.ph);
  if(w.fc&&S.fc&&S.fc.ld)cmp('отчётов фудкоста',d.fc&&d.fc.batches?Object.keys(d.fc.batches).length:0,n.fc);
  if(w.ing){
    var lo=0,al=0;
    Object.keys(d.ings).forEach(function(id){var g=d.ings[id];if(g.loss&&Object.keys(g.loss).some(function(k){return g.loss[k]!=null;}))lo++;if(g.aliases)al+=g.aliases.length;});
    cmp('норм потерь',lo,n.loss);cmp('названий из 1С',al,n.al);cmp('привязок 1С',Object.keys(d.nm||{}).length,n.nm);
  }
  if(bad.length)return{ok:false,t:'Копия не совпадает с текущими данными: '+bad.join('; ')+'. Скачайте копию заново.'};
  return{ok:true,t:'копия проверена: карт '+n.rec+', сырья '+n.ing+', история цен '+n.ph+(w.ing?', нормы потерь '+n.loss+', названия 1С '+n.al+', привязки 1С '+n.nm:'')};
}
function wpVerifyFile(f){
  var w=wpS();
  if(!f)return;
  var rd=new FileReader();
  rd.onload=function(){w.chk=wpVerifyText(String(rd.result||''));w.saved=w.chk.ok;if(!w.saved)w.word='';wpPaint();};
  rd.onerror=function(){w.chk={ok:false,t:'Файл не читается'};w.saved=false;wpPaint();};
  rd.readAsText(f);
}
/* вы удалили позицию: она не возвращается из общей базы; в общую базу уходит метка «удалено» (задание очистки) */
function wpForget(kind,id){
  if(kind==='rec'){syForgetRec(id);return;}
  var e=S.sy.map.ing[id];
  syMarkDel('ing',id);
  if(e&&e.sid){S.sy.gone['ing|'+e.sid]=1;}
  delete S.sy.map.ing[id];
}
function wpJob(){var t=lsGet(WP_JOB);if(!t)return null;try{return JSON.parse(t);}catch(e){return null;}}
function wpJobSave(j){lsSet(WP_JOB,j?JSON.stringify(j):'');}
function wpRun(){
  var w=wpS(),n={rec:0,price:0,ph:0,fc:0,ing:0},jobs=[],shared=syLinked(),ph=[];
  if(!wpReady(w))return Promise.resolve(null);
  if(w.ing){w.rec=true;w.price=true;}
  w.busy=true;wpPaint();
  if(w.rec)Object.keys(S.recipes).forEach(function(id){wpForget('rec',id);removeDoc('recipes',id);n.rec++;});
  if(w.rec){setActive(null);S.spec=null;S.ttk=null;}
  if(w.price&&!w.ing){
    Object.keys(S.ings).forEach(function(id){
      var g=S.ings[id],had=g.price!=null||!!g.px;
      ['price','priceUnit','packG','priceSrc','px'].forEach(function(k){delete g[k];});
      if(had){queueSave('ingredients',id);n.price++;}
    });
  }
  if(w.ing){
    Object.keys(S.ings).forEach(function(id){if(S.ings[id].price!=null||S.ings[id].px)n.price++;wpForget('ing',id);removeDoc('ingredients',id);n.ing++;});
    try{if(!(typeof q5Sh==='function'&&q5Sh())){var nd=nmDb();nd.l={};nmSave();}}catch(e){}      /* в общей базе решения по ценам — история проверок на листе, их не трогаем */
    ['kbzhu:c1mass','kbzhu:c1obj'].forEach(function(k){lsSet(k,'');});
  }
  if(w.price){Object.keys(S.cfg).filter(isPhId).forEach(function(id){ph.push(id);});S.c1=null;}
  if(w.fc)jobs.push(function(){return fcLoad().then(function(){Object.keys(S.fc.batches).forEach(function(id){fcRemoveBatch(id);n.fc++;});});});
  syPersist();
  return jobs.reduce(function(p,f){return p.then(f);},Promise.resolve()).then(function(){
    /* что уйдёт в общую базу: метки «удалено» (сначала карты, потом сырьё — сырьё из карт общей базы сервер не удаляет) и история цен */
    var items=[];
    Object.keys(S.sy.del).forEach(function(k){var x=S.sy.del[k];if((x.kind==='rec'&&w.rec)||(x.kind==='ing'&&w.ing))items.push({kind:x.kind,sid:x.sid,name:x.name,rev:x.rev});});
    items.sort(function(a,b){return(a.kind==='rec'?0:1)-(b.kind==='rec'?0:1);});
    var j={at:Date.now(),n:n,shared:shared,items:items,ph:ph,pr:shared&&w.price&&!w.ing&&n.price>0,total:items.length+ph.length,done:0,skip:0,err:'',sel:{rec:w.rec,price:w.price,fc:w.fc,ing:w.ing}};
    S.wipe=null;
    wpJobSave(j);renderAll();
    return wpPush();
  });
}
/* задание очистки: пакетами, с прогрессом; после обрыва — продолжение без повторного удаления */
var WP_BUSY=false;
function wpPush(resume){
  var j=wpJob();
  if(!j||WP_BUSY)return Promise.resolve(null);
  WP_BUSY=true;j.err='';wpJobSave(j);wpPaint();
  function save(){wpJobSave(j);wpPaint();}
  function step(){
    if(j.items.length&&j.shared){
      var ch=j.items.slice(0,WP_CH);
      return syPost('publish',{items:ch.map(function(it){return{kind:it.kind,sid:it.sid,name:it.name,baseRev:it.rev,json:{_del:1}};}),note:'начать заново'}).then(function(){
        ch.forEach(function(it){delete S.sy.del[it.kind+'|'+it.sid];});
        j.items=j.items.slice(ch.length);j.done+=ch.length;syPersist();save();return step();
      });
    }
    if(j.items.length){j.done+=j.items.length;j.items=[];save();}      /* без общей базы удалять там нечего */
    if(j.pr){      /* снятые закупочные цены сырья: обычная публикация теми же пакетами; отправленное не отправляется второй раз */
      var sel=function(){return syDirtyUi().filter(function(d){return d.kind==='ing'&&!syIsSent(d);});};
      if(!sel().length){j.pr=false;save();return step();}
      return Promise.resolve(sySend(true,sel(),'send',{chunk:WP_CH,noDoc:true,light:true})).then(function(){
        if(sel().length)throw{code:'pr'};
        j.pr=false;save();return step();
      });
    }
    if(j.ph.length){
      var id=j.ph[0];
      if(!S.cfg[id]){j.ph.shift();j.done++;save();return step();}
      return phDelete(id).then(function(ok){if(!ok)throw{code:'ph'};j.ph.shift();j.done++;j.n.ph++;save();return step();});
    }
    return null;
  }
  var p=Promise.resolve();
  if(resume&&j.shared&&j.items.length)p=syGet({a:'pull',since:0}).then(function(d){      /* полное чтение общей базы: что уже удалено (ответ потерялся при обрыве) — не отправляем второй раз */
    var live={};
    (d.items||[]).forEach(function(it){if(!(it.json&&it.json._del))live[it.kind+'|'+it.sid]=1;});
    j.items=j.items.filter(function(it){var k=it.kind+'|'+it.sid;if(!live[k]){delete S.sy.del[k];j.done++;j.skip++;return false;}return true;});
    syPersist();save();
  });
  return p.then(step).then(function(){
    WP_BUSY=false;
    var t='Удалено: ТТК '+j.n.rec+(j.n.ing?', сырья '+j.n.ing:'')+', цен сырья '+j.n.price+', записей истории цен '+j.n.ph+', загрузок фудкоста '+j.n.fc+(j.shared?'. В общей базе удалено позиций: '+(j.done-j.skip-j.ph.length)+(j.skip?' (ещё '+j.skip+' уже были удалены до обрыва связи)':''):'');
    wpJobSave(null);wpS().last=t;wpS().open=false;migReset();
    renderAll();flash(t);
    return j.n;
  },function(e){
    WP_BUSY=false;
    j.err=e&&e.code==='ph'?'не удалось удалить историю цен в общей базе':(e&&e.code==='pr'?'цены сырья опубликованы не все':syErrText(e));
    save();syStripUpdate();
    return null;
  });
}
function wpJobHtml(j){
  var pct=j.total?Math.round(100*j.done/j.total):100;
  return'<section class="card wipe" id="wipeCard"><h3 class="h3">Начать заново: очистка '+(j.shared?'общей базы':'')+'</h3>'
    +'<p class="hint">Удалено '+(j.shared?'в общей базе ':'')+'<b id="wpDone">'+j.done+'</b> из <b>'+j.total+'</b>'+(j.items.length?' · осталось позиций: '+j.items.length:'')+(j.pr?' · цены сырья ещё не опубликованы':'')+(j.ph.length?' · записей истории цен: '+j.ph.length:'')+'</p>'
    +'<progress id="wpProg" max="'+j.total+'" value="'+j.done+'" style="width:100%">'+pct+'%</progress>'
    +(j.err?'<p class="w-bad" id="wpErr">Очистка остановилась: '+esc(String(j.err).replace(/[.\s]+$/,''))+'. Уже удалённое не потеряется и повторно удаляться не будет: нажмите «Продолжить очистку», когда связь появится.</p>':'')
    +(WP_BUSY?'<p class="hint">Удаляю пакетами по '+WP_CH+'…</p>':'<div class="btns"><button class="btn primary" data-act="wpResume" data-edit>Продолжить очистку</button></div>')
    +'</section>';
}
function wpClick(act,b){
  var w;
  switch(act){
    case'wpOpen':w=wpS();w.open=true;wpPaint();return true;
    case'wpClose':S.wipe=null;wpPaint();return true;
    case'wpSave':wpBackup();w=wpS();w.dl=true;w.saved=false;w.chk=null;wpPaint();return true;
    case'wpGo':if(wpReady(wpS()))wpRun();return true;
    case'wpResume':wpPush(true);return true;
  }
  return false;
}
function wpChange(act,t){
  if(act==='wpChk'){wpVerifyFile(t.files&&t.files[0]);t.value='';return true;}
  if(act==='wpSel'){var w=wpS(),k=t.getAttribute('data-k');w[k]=t.checked;if(k==='ing'&&t.checked){w.rec=true;w.price=true;}w.saved=false;w.chk=w.dl?{ok:false,t:'выбор изменился: проверьте копию ещё раз'}:null;wpPaint();return true;}
  return false;
}
function wpInput(act,t){
  if(act!=='wpWord')return false;
  var w=wpS();w.word=t.value;
  var b=$('#wipeCard [data-act="wpGo"]');if(b)b.disabled=!wpReady(w);
  return true;
}
try{window.kbzhuWipe={run:wpRun,S:S,counts:wpCounts,job:wpJob,push:wpPush,verify:wpVerifyText,backup:wpBackupObj,nm:wpNm,cats:menuCats,regs:regionList};}catch(e){}      /* для проверок */
