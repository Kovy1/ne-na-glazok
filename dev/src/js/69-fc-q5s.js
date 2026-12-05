/* ---------- v102.1: решения Этапов 4–5 в общей базе ----------
   При подключённой общей базе (скрипт версии 32) решения карантина, откаты загрузок, предложения отката, пороги и решения по связям с 1С —
   записи на листе «Решения по ценам» (только дополняется). Запись: ключ (st:<строка>, rb:<загрузка>, pr:<загрузка>, cfg:<регион>, nm:<название 1С>,
   j — только журнал), значение (новое состояние ключа или null), «основано на» — последние записи по ключу, которые видел автор.
   Состояние ключа — последняя запись, на которую никто не ссылается. Две такие записи с разными решениями — конфликт: строка не в расчёте,
   оба решения видны с автором, временем и устройством, разрешение — отдельная запись.
   Своё решение, ещё не сохранённое в общей базе, лежит в очереди устройства (kbzhu:q5s:<база>) и в расчёт не входит: «ожидает отправки».
   Без подключения или со старым скриптом — прежний режим (kbzhu:q5, kbzhu:nmlk): решения только на этом устройстве, «не синхронизировано».
   Прежние решения устройства (v101–v102) в общую базу сами не переносятся: перенос — одним пакетом после предпросмотра. */
var Q5S_LS='kbzhu:q5s',Q5_DEV_LS='kbzhu:dev';
function q5Dev(){
  var d=null;try{d=JSON.parse(lsGet(Q5_DEV_LS)||'null');}catch(e){}
  if(!d||!d.id){
    var ua=(typeof navigator!=='undefined'&&navigator.userAgent)||'';
    var br=/YaBrowser/.test(ua)?'Яндекс Браузер':/Edg\//.test(ua)?'Edge':/Firefox/.test(ua)?'Firefox':/Chrome/.test(ua)?'Chrome':/Safari/.test(ua)?'Safari':'браузер';
    var os=/Android/.test(ua)?'Android':/iPhone|iPad/.test(ua)?'iOS':/Windows/.test(ua)?'Windows':/Mac OS/.test(ua)?'macOS':/Linux/.test(ua)?'Linux':'';
    d={id:Math.random().toString(36).slice(2,8),nm:br+(os?', '+os:'')};lsSet(Q5_DEV_LS,JSON.stringify(d));
  }
  return d;
}
function q5DevName(){var d=q5Dev();return d.nm+' · '+d.id;}
function q5sDb(){
  var k=Q5S_LS+':'+fcH(String(S.sy&&S.sy.cfg&&S.sy.cfg.url||''));
  if(q5sDb.v&&q5sDb.k===k)return q5sDb.v;
  var d;try{d=JSON.parse(lsGet(k)||'{}')||{};}catch(e){d={};}
  ['ev','out','rej'].forEach(function(x){if(!Array.isArray(d[x]))d[x]=[];});
  if(!d.mig||typeof d.mig!=='object')d.mig={};
  d.seq=+d.seq||0;
  q5sDb.k=k;q5sDb.v=d;q5sDb.ver=(q5sDb.ver||0)+1;return d;
}
function q5sSave(){var d=q5sDb();if(!lsSet(q5sDb.k,JSON.stringify(d)))flash('Решения не сохранились на устройстве: память браузера заполнена');q5sDb.ver++;q5Inval();}
function q5Inval(){q5Db.sk='';nmDb.sk='';q5Db.ver=(q5Db.ver||0)+1;q5Map.c=null;q5Fold.c=null;}
/* общая база для решений: подключена и скрипт не старый (пока ответа не было — считаем общей, решения ждут отправки) */
function q5Sh(){try{return S.mode==='local'&&syLinked()&&q5sDb().srv!=='old';}catch(e){return false;}}

/* ---- свёртка записей в состояние ---- */
function q5Sig(k,v){
  if(v==null)return'-';
  if(k.indexOf('st:')===0)return v.s+'|'+(v.p||'')+'|'+(v.u||'');
  if(k.indexOf('nm:')===0)return v.s+'|'+(v.ing||'')+'|'+(v.u||'');
  if(k.indexOf('rb:')===0||k.indexOf('pr:')===0)return'+';
  return JSON.stringify(v);
}
function q5Heads(L){var ref={};L.forEach(function(e){(e.prev||[]).forEach(function(p){ref[p]=1;});});return L.filter(function(e){return!ref[e.id];});}
function q5Fold(){
  var D=q5sDb();if(q5Fold.c&&q5Fold.c.ver===q5sDb.ver&&q5Fold.c.k===q5sDb.k)return q5Fold.c;
  var K={},P={},st={},cf=[];
  D.ev.forEach(function(e){if(e.k&&e.k!=='j')(K[e.k]||(K[e.k]=[])).push(e);});
  D.out.forEach(function(e){if(e.k&&e.k!=='j')(P[e.k]||(P[e.k]=[])).push(e);});
  Object.keys(K).forEach(function(k){
    var H=q5Heads(K[k]),sig={};H.forEach(function(e){sig[q5Sig(k,e.v)]=1;});
    var last=H.length?H[H.length-1]:K[k][K[k].length-1],o={k:k,v:last.v,e:last,heads:H,cf:Object.keys(sig).length>1};
    st[k]=o;if(o.cf)cf.push(o);
  });
  return q5Fold.c={ver:q5sDb.ver,k:q5sDb.k,st:st,cf:cf,K:K,P:P};
}
function q5PrevOf(k){var F=q5Fold();return q5Heads((F.K[k]||[]).concat(F.P[k]||[])).map(function(e){return e.id;});}
function q5Alt(e){return{id:e.id,v:e.v,by:e.by,at:e.at,sa:e.sa||0,dev:e.dev||''};}
function q5Clone(o){return JSON.parse(JSON.stringify(o));}
function q5LogOf(e,m,i,pend){var x=q5Clone(m);x.id=i==null?e.id:e.id+'.'+i;x.eid=e.id;if(!x.by||(i==null&&!m.mig))x.by=e.by||x.by;x.at=x.at||e.at;x.dev=e.dev||'';x.role=e.role||'';x.sa=e.sa||0;if(pend)x.pend=1;if(e.t==='mig'||m.mig){x.migBy=e.by;x.migAt=e.sa||e.at;}return x;}
/* состояние для экрана карантина: как прежнее хранилище {st,rb,prop,cfg,log}; снимок base — чтобы найти, что изменили */
function q5ShView(){
  var F=q5Fold(),D=q5sDb(),g=fcReg(),d={st:{},rb:{},prop:{},cfg:{},log:[]};
  Object.keys(F.st).forEach(function(k){
    var o=F.st[k],i=k.indexOf(':'),p=k.slice(0,i),id=k.slice(i+1),v=o.v;
    var cv=function(){var c=q5Clone(v);if(o.e.t!=='mig')c.by=o.e.by||c.by;c.dev=o.e.dev||'';c.sa=o.e.sa||0;return c;};
    if(p==='st'){if(o.cf)d.st[id]={s:'cf',cf:o.heads.map(q5Alt),at:o.e.at||0,by:'конфликт'};else if(v)d.st[id]=cv();}
    else if(p==='rb'){if(v)d.rb[id]=cv();}
    else if(p==='pr'){if(v)d.prop[id]=cv();}
    else if(p==='cfg'){if(id===g&&v)d.cfg=q5Clone(v);}
  });
  var add=function(e,pend){if(!e.m)return;if(Array.isArray(e.m.list))e.m.list.forEach(function(m,i){d.log.push(q5LogOf(e,m,i,pend));});else d.log.push(q5LogOf(e,e.m,null,pend));};
  D.ev.forEach(function(e){add(e,0);});D.out.forEach(function(e){add(e,1);});
  var base={st:{},rb:{},prop:{},cfg:JSON.stringify(d.cfg)};
  ['st','rb','prop'].forEach(function(t){Object.keys(d[t]).forEach(function(k){base[t][k]=JSON.stringify(d[t][k]);});});
  return{d:d,base:base};
}
function nmShView(){
  var F=q5Fold(),D=q5sDb(),d={l:{},log:[]};
  Object.keys(F.st).forEach(function(k){if(k.indexOf('nm:')!==0)return;var v=F.st[k].v;if(v)d.l[k.slice(3)]=q5Clone(v);});
  var add=function(e,pend){if(!e.nl)return;var x=q5Clone(e.nl);if(!x.mig||!x.by)x.by=e.by||x.by;if(x.mig){x.migBy=e.by;x.migAt=e.sa||e.at;}x.dev=e.dev||'';x.eid=e.id;if(pend)x.pend=1;d.log.unshift(x);};
  D.ev.forEach(function(e){add(e,0);});D.out.forEach(function(e){add(e,1);});
  var base={l:{},logN:d.log.length};Object.keys(d.l).forEach(function(k){base.l[k]=JSON.stringify(d.l[k]);});
  return{d:d,base:base};
}

/* ---- запись решений: что изменили в q5Db()/nmDb() — в очередь устройства ---- */
function q5Dirty(){if(q5Dirty.p)return;q5Dirty.p=1;Promise.resolve().then(function(){q5Dirty.p=0;q5Flush(null);});}
function q5NewId(){return'q'+Date.now().toString(36)+'-'+q5Dev().id+'-'+Math.random().toString(36).slice(2,7);}
function q5Ev(k,t,v,x){var e={id:q5NewId(),k:k,t:t,v:v==null?null:v,prev:k==='j'?[]:q5PrevOf(k),reg:fcReg(),dev:q5DevName(),by:q5Who(),at:Date.now()};if(x)Object.keys(x).forEach(function(n){e[n]=x[n];});return e;}
function q5Changes(){
  var ch=[],nl=[],d=q5Db.v,b=q5Db.base,n=nmDb.v,nb=nmDb.base;
  if(d&&b&&q5Db.sk){
    [['st','st:'],['rb','rb:'],['prop','pr:']].forEach(function(T){var t=T[0],m=d[t]||{},bm=b[t],ks={};Object.keys(m).forEach(function(k){ks[k]=1;});Object.keys(bm).forEach(function(k){ks[k]=1;});
      Object.keys(ks).forEach(function(k){var s=m[k]?JSON.stringify(m[k]):'null';if(s===(bm[k]||'null'))return;if(t==='st'&&m[k]&&m[k].s==='cf')return;ch.push({k:T[1]+k,v:m[k]?JSON.parse(s):null,t:t==='st'?'st':(t==='rb'?(m[k]?'rb':'rbU'):'prop')});});});
    var cs=JSON.stringify(d.cfg||{});if(cs!==b.cfg)ch.push({k:'cfg:'+fcReg(),v:JSON.parse(cs),t:'cfg'});
  }
  if(n&&nb&&nmDb.sk){
    var ks={};Object.keys(n.l).forEach(function(k){ks[k]=1;});Object.keys(nb.l).forEach(function(k){ks[k]=1;});
    Object.keys(ks).forEach(function(k){var s=n.l[k]?JSON.stringify(n.l[k]):'null';if(s!==(nb.l[k]||'null'))ch.push({k:'nm:'+k,v:n.l[k]?JSON.parse(s):null,t:'nm'});});
    var add=n.log.length-nb.logN;if(add>0)nl=n.log.slice(0,add).reverse();
  }
  return{ch:ch,nl:nl};
}
function q5Flush(meta){
  if(!q5Sh())return 0;
  var C=q5Changes(),ch=C.ch,nl=C.nl,F=q5Fold(),out=[],g='g'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
  if(!ch.length&&!meta&&!nl.length)return 0;
  var undo=meta&&meta.type==='undo',nmUndo=nl.some(function(x){return x.act==='undo';});
  ch.forEach(function(c){
    var pv=F.st[c.k];
    if(c.t==='st'&&undo)c.t='undo';else if(c.t==='st'&&pv&&pv.cf)c.t='res';
    if(c.t==='nm'&&nmUndo)c.t='nmUndo';
    out.push(q5Ev(c.k,c.t,c.v,{g:g}));
  });
  var i=0;
  if(meta){if(!out.length)out.push(q5Ev('j','j',null,{g:g}));out[0].m=meta;}
  nl.forEach(function(x){while(out[i]&&out[i].nl)i++;if(!out[i])out.push(q5Ev('j','j',null,{g:g}));out[i].nl=x;});
  var D=q5sDb();out.forEach(function(e){D.out.push(e);});q5sSave();
  setTimeout(function(){q5Sync();},0);
  return out.length;
}
/* запись в журнал без изменения состояния (и разрешение конфликта) */
function q5Emit(list,meta){var D=q5sDb(),g='g'+Date.now().toString(36),out=list.map(function(c){return q5Ev(c.k,c.t,c.v,{g:g});});if(meta){if(!out.length)out.push(q5Ev('j','j',null,{g:g}));out[0].m=meta;}out.forEach(function(e){D.out.push(e);});q5sSave();setTimeout(function(){q5Sync();},0);return out;}

/* ---- обмен с общей базой ---- */
function q5Wire(e){var o={};['id','k','t','v','prev','reg','dev','at','m','nl','g'].forEach(function(n){if(e[n]!==undefined)o[n]=e[n];});return o;}
function q5Pull(k){
  return syGet({a:'q5pull',since:q5sDb().seq},25000).then(function(r){
    if(q5sDb.k!==k)return 0;
    var D=q5sDb(),have={},n=0,got={};D.ev.forEach(function(e){have[e.id]=1;});
    (r.ev||[]).forEach(function(e){got[e.id]=1;if(have[e.id])return;have[e.id]=1;D.ev.push(e);n++;});
    var o0=D.out.length;D.out=D.out.filter(function(e){return!have[e.id];});
    var was=D.srv;D.seq=Math.max(D.seq,+r.seq||0);D.srv='ok';D.sv=r.v||32;
    if(n||o0!==D.out.length||was!=='ok')q5sSave();
    if(r.more)return q5Pull(k).then(function(m){return n+m+(was!=='ok'?1:0);});
    return n+(was!=='ok'?1:0);
  },function(e){
    if(e&&e.code==='gas'&&(e.err==='a'||e.err==='op')&&q5sDb.k===k){var D=q5sDb();if(D.srv!=='old'){D.srv='old';q5sSave();q5Redraw();}}
    throw e;
  });
}
/* 102.2: пакет ждёт подтверждения не дольше ~13 секунд; итог по ид события: accepted/dup — отправлено (из очереди уходит после q5pull),
   rej — не принято с причиной; нет итога — «не отправлено» с причиной и номером запроса, повтор отправит те же ид (без дублей) */
var Q5_WAIT=14;
function q5Push(k){
  var D=q5sDb();if(!D.out.length||D.srv==='old')return Promise.resolve(0);
  var all=D.out.filter(function(e){return!e.ack;}),chunks=[],sent=0;for(var i=0;i<all.length;i+=50)chunks.push(all.slice(i,i+50));
  if(!all.length)return Promise.resolve(0);
  var step=function(j){
    if(j>=chunks.length||q5sDb.k!==k)return Promise.resolve(sent);
    var t0=Date.now();
    return syPost('q5put',{ev:chunks[j].map(q5Wire)},syCode(),Q5_WAIT).then(function(r){
      if(q5sDb.k!==k)return sent;
      var D=q5sDb(),rj={},ok={};(r.rej||[]).forEach(function(x){rj[x.id]=x.msg;});(r.acc||[]).concat(r.dup||[]).forEach(function(id){ok[id]=1;});
      D.out=D.out.filter(function(e){if(rj[e.id]){D.rej.push({e:e,msg:rj[e.id],at:Date.now()});return false;}if(ok[e.id])e.ack=Date.now();return true;});
      D.perr=null;D.plog=(D.plog||[]).concat([{at:Date.now(),rid:r.rid||'',ok:1,acc:(r.acc||[]).length,dup:(r.dup||[]).length,rej:(r.rej||[]).length,ms:Date.now()-t0}]).slice(-10);q5sSave();
      sent+=(r.acc||[]).length+(r.dup||[]).length;
      return step(j+1);
    },function(e){
      if(q5sDb.k!==k)throw e;
      var D=q5sDb(),why=q5Why(e);
      D.perr={code:e&&e.code||'',err:e&&e.err||'',msg:why,rid:e&&e.rid||'',at:Date.now(),n:chunks[j].length};
      D.plog=(D.plog||[]).concat([{at:Date.now(),rid:D.perr.rid,ok:0,msg:why,ms:Date.now()-t0}]).slice(-10);q5sSave();
      try{console.warn('Не на глазок: запись решений не подтверждена — запрос '+D.perr.rid+': '+why);}catch(x){}
      throw e;
    });
  };
  return step(0);
}
/* причина по-человечески: что именно не вышло */
function q5Why(e){
  e=e||{};var s=Q5_WAIT;
  if(e.code==='blocked')return'запрос не ушёл из браузера: нет связи или его закрывает браузер (расширение, режим экономии трафика)';
  if(e.code==='wait')return e.seen?'скрипт общей базы получил запрос, но не подтвердил запись за '+s+' с (таблица могла быть занята другим сохранением)':'скрипт общей базы не ответил за '+s+' с: запрос до него не дошёл или он не успел начать';
  if(e.code==='gas')return(e.err==='busy'?'таблица общей базы занята другим сохранением':(e.err==='json'?'запрос дошёл до скрипта повреждённым':String(e.msg||e.err||'ошибка скрипта')))+(e.err?' ['+e.err+']':'');
  if(e.code==='testprod')return'тестовая версия не пишет в рабочую базу';
  return'нет ответа от общей базы'+(e.code?' ['+e.code+']':'');
}
function q5ErrCode(e){if(e&&e.code==='gas')return e.err==='a'||e.err==='op'?'old':'gas:'+(e.msg||e.err||'');if(e&&e.code==='testprod')return'testprod';return'net';}
function q5Sync(){
  try{if(!(S.mode==='local'&&syLinked()))return Promise.resolve(0);}catch(e){return Promise.resolve(0);}
  if(q5Sync.p){q5Sync.again=1;return q5Sync.p;}
  var k=(q5sDb(),q5sDb.k),got=0,e0=q5sDb().err||'',pe=null,ple=null;
  q5Sync.t=Date.now();q5Redraw.soft();
  /* 102.2: получение и отправка независимы: сбой получения не останавливает отправку; после отправки (и после сбоя отправки) —
     сразу q5pull: записанное, но не подтверждённое находится по ид и уходит из очереди */
  q5Sync.p=q5Pull(k).then(function(n){got+=n;},function(e){ple=e;})
    .then(function(){return q5Push(k).then(null,function(e){pe=e;return 1;});})
    .then(function(n){return(n||pe)?q5Pull(k).then(function(m){got+=m;ple=null;},function(e){ple=ple||e;}):0;})
    .then(function(){
      if(q5sDb.k!==k)return;var D=q5sDb();
      if(pe&&!D.out.filter(function(e){return!e.ack;}).length)D.perr=null;      /* итог не пришёл, но запись нашлась в общей базе */
      D.err=ple?q5ErrCode(ple):(pe&&D.perr?'push':'');if(!ple)D.at=Date.now();D.pull=ple?q5Why(ple):'';q5sSave();
    })
    .then(function(){q5Sync.p=null;var e1=q5sDb().err||'';if(got||e0!==e1||q5sDb().out.length||pe)q5Redraw();else q5Redraw.soft();if(q5Sync.again){q5Sync.again=0;setTimeout(q5Sync,50);}return got;});
  return q5Sync.p;
}
function q5SyncSoon(){if(!q5Sync.t||Date.now()-q5Sync.t>8000)setTimeout(q5Sync,0);}
/* строка состояния обновляется на месте (без перерисовки экрана): «отправляется…» не висит */
function q5RedrawSoft(){try{var el=document.getElementById('q5Sy');if(el)el.outerHTML=q5StatusHtml();}catch(e){}}
function q5Redraw(){
  q5Inval();
  if(typeof document==='undefined'||typeof renderAll!=='function')return;
  var a=document.activeElement;
  if(a&&/^(INPUT|TEXTAREA)$/.test(a.tagName)&&a.type!=='checkbox'){if(!q5Redraw.t)q5Redraw.t=setTimeout(function(){q5Redraw.t=0;q5Redraw();},3000);return;}
  try{renderAll();}catch(e){}
}
q5Redraw.soft=function(){setTimeout(q5RedrawSoft,0);};
function q5Need(){try{return phList(S.cfg,curRegion()).length>0||!!(S.fc&&S.fc.ld&&Object.keys(S.fc.batches).length);}catch(e){return false;}}
setInterval(function(){try{if(document.hidden||!(S.mode==='local'&&syLinked()))return;if(q5sDb().out.length||q5Need())q5Sync();}catch(e){}},30000);
setTimeout(function(){try{if(S.mode==='local'&&syLinked()&&(q5Need()||q5sDb().out.length))q5Sync();}catch(e){}},2500);

/* ---- строка состояния, очередь, конфликты ---- */
function q5PendOf(k){var F=q5Fold(),L=F.P[k];return L&&L.length?L[L.length-1]:null;}
function q5Waiting(){return q5sDb().out.filter(function(e){return!e.ack;}).length;}
function q5Ago(ms){return ms?pfDate(ms):'—';}
function q5StatusHtml(){
  if(S.mode!=='local')return'';
  var D=q5sDb(),lk=false;try{lk=syLinked();}catch(e){}
  if(!lk)return'<p class="q5sy q5loc" id="q5Sy"><b>Не синхронизировано:</b> общая база не подключена — решения хранятся только на этом устройстве.</p>';
  if(D.srv==='old')return'<p class="q5sy q5warn" id="q5Sy"><b>Не синхронизировано:</b> скрипт общей базы старой версии (нужна версия 32) — решения хранятся только на этом устройстве. Технологу: «Личный кабинет» → «Настройка скрипта», вставьте новый скрипт и разверните новой версией.'+(D.out.length?' Ожидают отправки: '+D.out.length+'.':'')+'</p>';
  var F=q5Fold(),p=q5Waiting(),pa=D.out.length-p,cf=F.cf.length,rj=D.rej.length,busy=!!q5Sync.p,pe=D.perr,h='<div class="q5sy'+(p||cf||rj||pe||D.pull?' q5warn':'')+'" id="q5Sy"'+(pe?' data-err="1"':'')+'><span>';
  /* 102.2: три состояния очереди — отправляется (идёт запрос), не отправлено (с причиной и номером запроса), ожидает отправки */
  if(p&&busy)h+='<b>Отправляется: '+p+'</b> '+plural(p,['решение','решения','решений'])+'… В расчёт не входит, пока не сохранено в общей базе.';
  else if(p&&pe)h+='<b class="warnt">Не отправлено: '+p+'</b> '+plural(p,['решение','решения','решений'])+' — '+esc(pe.msg)+(pe.rid?' (запрос '+esc(pe.rid)+', '+esc(q5Ago(pe.at))+')':'')+'. В расчёт не входит; повтор отправит те же решения без дублей.';
  else if(p)h+='<b>Ожидает отправки: '+p+'</b> '+plural(p,['решение','решения','решений'])+(D.err==='net'?' — нет связи с общей базой, отправится само, когда связь появится':'')+'. В расчёт не входит, пока не сохранено в общей базе.';
  else if(pa)h+='Записано в общую базу: '+pa+', обновляется…';
  else h+=D.srv==='ok'?'Все решения в общей базе'+(D.at?' · проверено '+q5Ago(D.at):''):'Связь с общей базой проверяется…';
  if(D.pull&&!(p&&pe))h+=' · <span class="warnt">Получить решения из общей базы не удалось: '+esc(D.pull)+'</span>';
  if(cf)h+=' · <b class="warnt">Конфликт: '+cf+'</b>';
  if(rj)h+=' · <b class="warnt">Не принято общей базой: '+rj+'</b>';
  h+='</span> <button class="btn mini'+(pe?' primary':'')+'" data-act="q5Sync"'+(busy?' disabled':'')+'>'+(pe?'Повторить':'Синхронизировать')+'</button> <button class="btn mini" data-act="q5Diag" title="Проверить, принимает ли общая база решения: лист, записи, занятость таблицы (ничего не записывает)">Проверить связь</button>';
  if(D.diag)h+='<span class="q5diag">'+esc(D.diag)+'</span>';
  if(D.plog&&D.plog.length)h+='<details class="pgroup"><summary>Последние отправки</summary><ul class="fcsrc">'+D.plog.slice().reverse().map(function(x){return'<li>'+esc(q5Ago(x.at))+' · запрос '+esc(x.rid||'—')+' · '+(x.ok?'принято '+x.acc+(x.dup?', уже было '+x.dup:'')+(x.rej?', не принято '+x.rej:''):'не отправлено: '+esc(x.msg))+' · '+Math.round((x.ms||0)/100)/10+' с</li>';}).join('')+'</ul></details>';
  if(rj)h+='<details class="pgroup"><summary>Не принято общей базой</summary><ul class="fcsrc">'+D.rej.slice(-30).map(function(r){return'<li>'+esc(q5KeyLabel(r.e.k,r.e))+': '+esc(r.msg)+' ('+esc(pfDate(r.at))+')</li>';}).join('')+'</ul></details>';
  return h+'</div>';
}
function q5KeyLabel(k,e){
  var v=(e&&e.v)||(e&&e.heads&&e.heads[0]&&e.heads[0].v)||{},m=(e&&e.m)||{};
  if(k.indexOf('st:')===0)return'строка «'+(v.nm||m.nm||k.slice(3))+'»'+(v.d?' '+fcIsoRu(v.d):'');
  if(k.indexOf('nm:')===0)return'позиция 1С «'+(v.nm||k.slice(3))+'»';
  if(k.indexOf('rb:')===0)return'откат загрузки '+q5BatchName(k.slice(3));
  if(k.indexOf('pr:')===0)return'предложение отката '+q5BatchName(k.slice(3));
  if(k.indexOf('cfg:')===0)return'пороги карантина';
  return'запись журнала';
}
function q5BatchName(ref){var I=q5BatchInfo(ref);return I?'«'+I.file+'» · '+I.period+' · '+I.objName:ref;}
/* загрузка цен (ph_…) или отчёт «Поступления» (fc:<ид>) */
function q5BatchInfo(ref){
  ref=String(ref||'');
  if(ref.indexOf('fc:')===0){var b=S.fc&&S.fc.batches&&S.fc.batches[ref.slice(3)];if(!b)return null;return{fc:1,b:b,at:b.at||0,file:b.file||'файл не указан',period:fcIsoRu(b.from)+' – '+fcIsoRu(b.to),objName:b.objName||b.obj||'без объекта',obj:b.obj,from:b.from,to:b.to,kind:'отчёт «Поступления»'};}
  var p=S.cfg[ref];if(!p)return null;return{fc:0,b:p,at:p.at||0,file:p.file||'файл не указан',period:phLabel(p),objName:phObjOf(p)||'без объекта',obj:phSlug(phObjOf(p)),from:p.from,to:p.to,kind:'загрузка цен'};
}
function q5AltLabel(k,v){
  if(v==null)return k.indexOf('rb:')===0?'откат снят':(k.indexOf('nm:')===0?'решение снято':'решение снято (карантин по причинам)');
  if(k.indexOf('st:')===0)return(Q5_ST[v.s]||v.s)+(v.s==='fix'?' · '+(v.p>0?money(v.p)+' ₽':'')+(v.u?' '+v.u:''):'')+(v.why?' · «'+v.why+'»':'');
  if(k.indexOf('nm:')===0)return(NM_ST[v.s]||v.s)+(v.ing&&S.ings[v.ing]?' → «'+S.ings[v.ing].name+'»':'');
  if(k.indexOf('rb:')===0)return'загрузка отменена'+(v.why?' · «'+v.why+'»':'');
  if(k.indexOf('pr:')===0)return'предложен откат'+(v.why?' · «'+v.why+'»':'');
  if(k.indexOf('cfg:')===0)return'пороги: '+(v.gram||Q5_DEF.gram)+' / '+(v.med||Q5_DEF.med)+' / '+(v.jump||Q5_DEF.jump);
  return'';
}
function q5CanRes(k){return k.indexOf('rb:')===0?q5CanRb():(k.indexOf('pr:')===0?(q5CanRb()||q5CanProp()):q5CanDecide());}
function q5CfHtml(){
  if(!q5Sh())return'';
  var F=q5Fold();if(!F.cf.length)return'';
  var h='<div class="w-warn q5cf" id="q5Cf"><b>Конфликт решений: '+F.cf.length+'.</b> Одну и ту же запись изменили на разных устройствах, не видя решения друг друга. Ничего не перезаписано: строка не входит в расчёт, пока конфликт не разрешён. Выберите, какое решение оставить — выбор запишется в журнал.<ul class="fcsrc">';
  F.cf.slice(0,40).forEach(function(o){
    var pend=q5PendOf(o.k);
    h+='<li><b>'+esc(q5KeyLabel(o.k,o))+'</b><ul>';
    o.heads.forEach(function(e){h+='<li>'+esc(q5AltLabel(o.k,e.v))+' — '+esc(e.by||'')+', '+esc(q5Ago(e.sa||e.at))+(e.dev?' · '+esc(e.dev):'')+(q5CanRes(o.k)&&!pend?' <button class="btn mini" data-act="q5CfPick" data-k="'+esc(o.k)+'" data-g="'+esc(e.id)+'">Оставить это</button>':'')+'</li>';});
    h+='</ul>'+(pend?'<small class="c1sub">ожидает отправки: '+esc(q5AltLabel(o.k,pend.v))+' ('+esc(pend.by)+')</small>':'')+'</li>';
  });
  return h+'</ul></div>';
}
function q5CfPick(k,id){
  var F=q5Fold(),o=F.st[k];if(!o||!o.cf)return;
  var e=o.heads.filter(function(x){return x.id===id;})[0];if(!e)return;
  if(!q5CanRes(k)){roFlash();return;}
  var v=e.v,meta={type:'res',nm:q5KeyLabel(k,o),from:'конфликт: '+o.heads.map(function(x){return q5AltLabel(k,x.v)+' ('+x.by+', '+q5Ago(x.sa||x.at)+')';}).join(' / '),to:'оставлено: '+q5AltLabel(k,v)+' ('+e.by+')',why:'разрешение конфликта',st:'конфликт разрешён',alts:o.heads.map(q5Alt)};
  if(k.indexOf('st:')===0){meta.row=k.slice(3);if(v){meta.nm=v.nm||meta.nm;meta.d=v.d;meta.obj=v.obj;meta.bid=v.bid;}}
  q5Emit([{k:k,t:'res',v:v}],meta);
  flash('Конфликт разрешён: решение отправляется в общую базу');renderAll();
}

/* ---- перенос прежних решений устройства (v101–v102) в общую базу ---- */
function q5Legacy(){
  var q={},n={};
  try{q=JSON.parse(lsGet(Q5_LS)||'{}')||{};}catch(e){}
  try{n=JSON.parse(lsGet(NM_LS)||'{}')||{};}catch(e){}
  return{q:q,n:n,h:fcH((lsGet(Q5_LS)||'')+'|'+(lsGet(NM_LS)||''))};
}
function q5MigId(s){return'qm'+fcH(s).slice(0,24);}
function q5MigItems(){
  var L=q5Legacy(),F=q5Fold(),it=[],jr=[],g=fcReg(),q=L.q,n=L.n,admin=q5CanRb();
  var push=function(k,v,lbl,who){
    var cur=F.st[k],same=cur&&!cur.cf&&q5Sig(k,cur.v)===q5Sig(k,v),how=!cur||(!cur.cf&&cur.v==null)?'new':(same?'same':'cf');
    var deny=(k.indexOf('rb:')===0&&!admin)?'откат переносит технолог':'';
    it.push({k:k,v:v,lbl:lbl,by:who.by||'',at:who.at||0,how:how,deny:deny});
  };
  Object.keys(q.st||{}).forEach(function(id){var e=q.st[id];if(e&&e.s)push('st:'+id,e,'строка «'+(e.nm||id)+'»'+(e.d?' '+fcIsoRu(e.d):'')+': '+(Q5_ST[e.s]||e.s),e);});
  Object.keys(q.rb||{}).forEach(function(id){var e=q.rb[id];if(e)push('rb:'+id,e,'откат загрузки '+q5BatchName(id),e);});
  Object.keys(q.prop||{}).forEach(function(id){var e=q.prop[id];if(e)push('pr:'+id,e,'предложение отката '+q5BatchName(id),e);});
  if(q.cfg&&Object.keys(q.cfg).length)push('cfg:'+g,q.cfg,'пороги карантина: '+q5AltLabel('cfg:',q.cfg).replace(/^пороги: /,''),{});
  Object.keys(n.l||{}).forEach(function(k){var e=n.l[k];if(e&&e.s)push('nm:'+k,e,'позиция 1С «'+(e.nm||k)+'»: '+(NM_ST[e.s]||e.s)+(e.ing&&S.ings[e.ing]?' → «'+S.ings[e.ing].name+'»':''),e);});
  (q.log||[]).forEach(function(x){jr.push({m:x,id:q5MigId('q|'+JSON.stringify(x))});});
  (n.log||[]).slice().reverse().forEach(function(x){jr.push({nl:x,id:q5MigId('n|'+JSON.stringify(x))});});
  var have={};q5sDb().ev.concat(q5sDb().out).forEach(function(e){have[e.id]=1;});
  jr=jr.filter(function(x){return!have[x.id];});
  return{it:it,jr:jr,h:L.h,go:it.filter(function(x){return x.how!=='same'&&!x.deny;})};
}
function q5MigNeed(){
  if(!q5Sh()||q5sDb().srv!=='ok')return null;
  var L=q5Legacy(),D=q5sDb();if(D.mig.done===L.h||D.mig.skip===L.h)return null;
  var M=q5MigItems();if(!M.go.length&&!M.jr.length){return null;}
  return M;
}
function q5MigBanner(){
  var M=q5MigNeed();if(!M)return'';
  return'<div class="w-warn q5migb" id="q5MigB"><b>На этом устройстве есть решения v101–v102, которых нет в общей базе:</b> '+M.go.length+' '+plural(M.go.length,['решение','решения','решений'])+', записей журнала: '+M.jr.length+'. В общей базе они не действуют, пока вы их не перенесёте. <button class="btn mini" data-act="q5MigOpen">Посмотреть и перенести…</button></div>';
}
function q5MigHtml(){
  var A=q5S();if(!A.mig)return q5MigBanner();
  var M=q5MigNeed();if(!M){A.mig=0;return'';}
  var who=q5Who(),cnt={new:0,cf:0,same:0,deny:0};M.it.forEach(function(x){if(x.deny)cnt.deny++;else cnt[x.how]++;});
  var h='<div class="nmask q5mig" id="q5Mig"><p><b>Перенос решений с этого устройства в общую базу — предпросмотр</b></p>'
    +'<p>Перенесётся одним пакетом: решений <b>'+M.go.length+'</b> (новых '+cnt.new+', с конфликтом '+cnt.cf+'), записей журнала <b>'+M.jr.length+'</b>. Уже есть в общей базе (пропускаются): '+cnt.same+(cnt.deny?'. Не перенесутся по правам: '+cnt.deny:'')+'.</p>'
    +'<p>Автор переноса: <b>'+esc(who)+'</b> · устройство '+esc(q5DevName())+'. У каждого решения сохраняются прежний автор и время. Если в общей базе по той же записи уже есть другое решение, оно не перезаписывается: оба будут видны как конфликт.</p>'
    +'<div class="scroll"><table class="fctab fcwrap"><thead><tr><th>Решение</th><th>Кто и когда принял</th><th>В общей базе</th></tr></thead><tbody>'
    +M.it.slice(0,80).map(function(x){return'<tr><td>'+esc(x.lbl)+'</td><td>'+esc(x.by||'—')+(x.at?', '+esc(pfDate(x.at)):'')+'</td><td>'+esc(x.deny?'не перенесётся: '+x.deny:{new:'нет — перенесётся',same:'то же решение — пропускается',cf:'другое решение — будет конфликт'}[x.how])+'</td></tr>';}).join('')
    +(M.it.length>80?'<tr><td colspan="3">и ещё '+(M.it.length-80)+'</td></tr>':'')+'</tbody></table></div>'
    +'<p class="hint">Ничего не удаляется: прежние решения остаются на устройстве. Записи журнала переносятся как есть (с прежним автором и временем).</p>'
    +'<div class="btns"><button class="btn mini primary" data-act="q5MigGo"'+(q5CanDecide()?'':' disabled')+'>Перенести в общую базу ('+(M.go.length+M.jr.length)+')</button><button class="btn mini" data-act="q5MigSkip">Не переносить</button><button class="btn mini" data-act="q5MigX">Закрыть</button></div></div>';
  return h;
}
function q5MigGo(){
  var M=q5MigNeed();if(!M)return 0;
  if(!q5CanDecide()){roFlash();return 0;}
  var D=q5sDb(),g='mig'+Date.now().toString(36),dev=q5DevName(),by=q5Who(),now=Date.now(),out=[];
  M.go.forEach(function(x){out.push({id:q5MigId('s|'+x.k+'|'+JSON.stringify(x.v)),k:x.k,t:'mig',v:x.v,prev:x.how==='cf'?[]:q5PrevOf(x.k),reg:fcReg(),dev:dev,by:by,at:now,g:g});});
  M.jr.forEach(function(x){var e={id:x.id,k:'j',t:'mig',v:null,prev:[],reg:fcReg(),dev:dev,by:by,at:now,g:g};if(x.m){e.m=q5Clone(x.m);e.m.mig=1;}if(x.nl){e.nl=q5Clone(x.nl);e.nl.mig=1;}out.push(e);});
  out.push({id:q5NewId(),k:'j',t:'mig',v:null,prev:[],reg:fcReg(),dev:dev,by:by,at:now,g:g,m:{type:'mig',nm:'решения с устройства '+dev,to:'перенесено решений: '+M.go.length+', записей журнала: '+M.jr.length,why:'перенос решений v101–v102 в общую базу',st:M.it.filter(function(x){return x.how==='cf'&&!x.deny;}).length?'есть конфликты: разрешите в «Карантине цен»':''}});
  out.forEach(function(e){D.out.push(e);});D.mig.done=M.h;D.mig.at=now;D.mig.n=out.length;q5sSave();
  setTimeout(q5Sync,0);
  return out.length;
}
