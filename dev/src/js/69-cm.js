/* ---------- v103: обсуждения (контекстные комментарии) ----------
   Ветка — вопрос, замечание или «проверено» у объекта: карточка блюда (rec:<ид в общей базе>), черновик на проверке (pend:<пакет>:<ид>),
   строка цены или прихода (row:<ид строки>), событие журнала (jr:<ид>), ревизия (rv:<ид>). Сообщения не правятся и не удаляются, данные не меняют.
   Хранятся на листе «Обсуждения» общей базы (скрипт версии 33); у устройства — копия и очередь (kbzhu:cm:<база>): своё неотправленное
   видно только автору с пометкой «ожидает отправки». Видимость — по объекту: черновик — технологу, редактору, аудиту; цены — без шеф-повара. */
var CM_LS='kbzhu:cm',CM_T={q:'Вопрос',n:'Замечание',ok:'Проверено',r:'Ответ',close:'Закрыто: решено',wd:'Вопрос снят автором'};
var CM_ST={open:'открыто',need:'нужен ответ',done:'решено',chk:'проверено',wd:'снят'},CM_STC={open:'open',need:'need',done:'done',chk:'chk',wd:'wd'};
var CM_RN={admin:'Технолог',editor:'Редактор',finance:'Тер. управляющий',viewer:'Шеф-повар',audit:'Аудит'};
var CM_MEN={admin:'технолог',editor:'редактор',finance:'управляющий',viewer:'шеф',audit:'аудит'};
var CM={open:false,obj:null,list:'',reply:'',type:'q',txt:'',need:false,files:[],busy:false},CM_REG={},CM_BLOB={};
var CM_VISR={pub:{admin:1,editor:1,finance:1,viewer:1,audit:1},draft:{admin:1,editor:1,audit:1},price:{admin:1,editor:1,finance:1,audit:1},rev:{admin:1,editor:1,finance:1,audit:1}};
function cmVisOk(vis){var r=S.sy.cfg.role;return!!(CM_VISR[vis]&&CM_VISR[vis][r]);}
var CM_TIP='Комментарии не меняют данные';
function cmOn(){try{return S.mode==='local'&&syLinked()&&cmDb().srv!=='old';}catch(e){return false;}}
function cmMe(){var c=S.sy.cfg;return{uid:String(c.uid||('s:'+c.role)),name:String(c.name||'').trim(),role:c.role};}
function cmDb(){
  var k=CM_LS+':'+fcH(String(S.sy&&S.sy.cfg&&S.sy.cfg.url||''));
  if(cmDb.v&&cmDb.k===k)return cmDb.v;
  var d;try{d=JSON.parse(lsGet(k)||'{}')||{};}catch(e){d={};}
  ['ev','out','rej'].forEach(function(x){if(!Array.isArray(d[x]))d[x]=[];});
  ['read','att'].forEach(function(x){if(!d[x]||typeof d[x]!=='object')d[x]={};});
  d.seq=+d.seq||0;cmDb.k=k;cmDb.v=d;cmDb.ver=(cmDb.ver||0)+1;return d;
}
function cmSave(){if(!lsSet(cmDb.k,JSON.stringify(cmDb())))flash('Обсуждения не сохранились на устройстве: память браузера заполнена');cmDb.ver++;cmThreads.c=null;}

/* ---- ветки и статусы ---- */
function cmIsAdminLike(role){return role==='admin'||role==='editor';}
function cmThreads(){
  var D=cmDb();if(cmThreads.c&&cmThreads.c.ver===cmDb.ver&&cmThreads.c.k===cmDb.k)return cmThreads.c;
  var T={},list=[],me=cmMe();
  var add=function(e,pend){
    var tid=e.th||e.id,t=T[tid];
    if(!t){if(e.th&&e.th!==e.id){t=T[tid]={id:tid,orphan:1,msgs:[]};}else{t=T[tid]={id:tid,obj:e.obj,vis:e.vis,reg:e.reg||'',d:e.d||{},msgs:[],by:e.by,uid:e.uid,role:e.role};list.push(t);}}
    if(!t.obj&&e.obj){t.obj=e.obj;t.vis=e.vis;t.reg=e.reg;t.d=e.d||{};t.by=e.by;t.uid=e.uid;t.role=e.role;if(t.orphan){delete t.orphan;list.push(t);}}
    t.msgs.push({id:e.id,t:e.t,by:e.by,uid:e.uid,role:e.role,dev:e.dev||'',sa:e.sa||0,at:(e.d&&e.d.at)||e.at||0,d:e.d||{},prev:e.prev||[],pend:pend?1:0,n:e.n||0});
  };
  D.ev.forEach(function(e){add(e,0);});D.out.forEach(function(e){add(e,1);});
  list.forEach(function(t){
    var st=t.d.need?'need':'open',pv={},sim={};
    t.msgs.forEach(function(m){var k=(m.prev||[]).join(',');if(k){if(pv[k])sim[m.id]=sim[pv[k]]=1;else pv[k]=m.id;}});
    t.msgs.forEach(function(m,i){
      m.sim=!!sim[m.id];
      if(m.pend)return;
      if(i===0){st=m.t==='ok'?'chk':(m.d.need?'need':'open');return;}
      if(m.t==='close')st='done';else if(m.t==='ok')st='chk';else if(m.t==='wd')st='wd';
      else if(m.t==='r'){if(m.d.need)st='need';else if(st==='need'&&m.uid!==t.uid)st='open';else if((st==='done'||st==='chk')&&m.d.need)st='need';}
    });
    t.st=st;t.last=t.msgs.filter(function(m){return!m.pend;}).slice(-1)[0]||t.msgs[t.msgs.length-1];
    t.ans=t.msgs.some(function(m,i){return i>0&&!m.pend&&m.t==='r'&&m.uid!==t.uid;});
    t.mine=t.uid===me.uid&&(t.uid.indexOf('s:')!==0||t.by===me.name);
    var rd=D.read[t.id]||0,lastN=0;t.msgs.forEach(function(m){if(m.n>lastN)lastN=m.n;});
    t.unread=!t.mine&&!rd&&!t.msgs[0].pend;                /* значок: только за новое обращение, не за каждый ответ */
    t.men=t.msgs.some(function(m){return!m.pend&&m.n>rd&&m.uid!==me.uid&&cmMenMe(m.d.men);});
    t.pend=t.msgs.some(function(m){return m.pend;});
    t.conf=t.msgs.some(function(m){return m.sim;});
  });
  var by={};list.forEach(function(t){(by[t.obj]||(by[t.obj]=[])).push(t);});
  return cmThreads.c={ver:cmDb.ver,k:cmDb.k,list:list,by:by};
}
function cmMenMe(men){
  if(!Array.isArray(men)||!men.length)return false;
  var me=cmMe(),r=CM_MEN[me.role]||'',nm=me.name.toLowerCase();
  return men.some(function(x){x=String(x||'').toLowerCase();return x===r||(nm&&(x===nm||nm.indexOf(x)===0&&x.length>3));});
}
function cmMens(txt){
  var out=[],m,re=/@([А-ЯЁA-Zа-яёa-z][А-ЯЁA-Zа-яёa-z-]+(?:\s[А-ЯЁ]\.\s?[А-ЯЁ]\.)?)/g;
  while((m=re.exec(String(txt||''))))out.push(m[1].toLowerCase().replace(/-повар$/,''));
  return out.filter(function(x,i,a){return a.indexOf(x)===i;}).slice(0,20);
}
var CM_RANK={need:4,open:3,chk:1,done:1,wd:0};
function cmInfo(key){
  var T=cmThreads().by[key]||[],n=0,st='',u=0,p=0;
  T.forEach(function(t){n+=t.msgs.length;if(!st||CM_RANK[t.st]>CM_RANK[st])st=t.st;if(t.unread||t.men)u++;if(t.pend)p++;});
  return{n:n,th:T.length,st:st,unread:u,pend:p};
}

/* ---- объекты: что обсуждается ---- */
function cmReg(o){CM_REG[o.key]=o;return o;}
function cmRecSid(id){try{var m=syMap(syCtx(),'rec')[id];return m&&m.sid?m.sid:'';}catch(e){return'';}}
function cmObjRec(id){
  var r=S.recipes[id];if(!r)return null;
  var sid=cmRecSid(id);
  return cmReg({key:sid?'rec:'+sid:'rn:'+normKey(r.name),vis:'pub',reg:r.reg||'',lbl:recLabel(r),per:'',ver:sid?'опубликовано':'не в общей базе'});
}
function cmObjDraft(dr,r){return cmReg({key:'pend:'+dr.batch+':'+dr.sid,vis:'draft',reg:(r&&r.reg)||'',lbl:(dr.name||(r&&recBase(r))||'ТТК')+' · на проверке',per:'',ver:'не утверждено · предложение '+(dr.by||'')});}
function cmObjRow(id,nm,objName,per,ver){return cmReg({key:'row:'+id,vis:'price',reg:fcReg(),lbl:(nm||'строка')+(objName?' · '+objName:''),per:per||'',ver:ver||''});}
function cmObjJr(e){var id=e.eid||(e.type+':'+(e.ref||e.row||e.bid||'')+':'+(e.at||0));return cmReg({key:'jr:'+id,vis:'price',reg:fcReg(),lbl:(Q5_T[e.type]||e.type)+(e.nm?' · '+e.nm:'')+(e.obj?' · '+e.obj:''),per:e.period||'',ver:e.file||''});}
function cmObjGen(){var g=fcReg();return cmReg({key:'gen:'+g,vis:'price',reg:g,lbl:'Общие замечания · '+regionName(curRegion()),per:'',ver:'не к одному объекту'});}
function cmObjRev(id,lbl,per){return cmReg({key:'rv:'+id,vis:'rev',reg:fcReg(),lbl:lbl||'Ревизия',per:per||'',ver:''});}
var CM_SVG='<svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true"><path d="M3 4.5A2.5 2.5 0 0 1 5.5 2h9A2.5 2.5 0 0 1 17 4.5v6a2.5 2.5 0 0 1-2.5 2.5H9l-4 3.5V13h0.5A2.5 2.5 0 0 1 3 10.5z" fill="currentColor"/></svg>';
function cmIcoHtml(o,mode){
  if(!o||!cmOn()||!cmVisOk(o.vis))return'';
  var I=cmInfo(o.key),row=mode==='ico',lbl=I.n?'Обсуждения · '+I.n:'Обсудить';
  var tip=(I.n?'Обсуждения: '+I.n+' сообщ., '+(CM_ST[I.st]||''):'Обсудить: вопрос или замечание')+'. '+CM_TIP;
  return'<button type="button" class="cmico'+(row?' row':' lbl')+(I.n?' has st-'+(CM_STC[I.st]||'open'):'')+(I.unread?' unread':'')+'" data-cm="open" data-cmk="'+esc(o.key)+'" title="'+esc(tip)+'" aria-label="'+esc(lbl+(I.n?', '+(CM_ST[I.st]||''):''))+'">'+CM_SVG
    +(row?'<span>'+(I.n||'')+'</span>':'<span>'+esc(lbl)+'</span>')+(I.n?'<em>'+esc(CM_ST[I.st]||'')+'</em>':'')+'</button>';
}
/* постоянный пункт «Обсуждения» в меню: виден и при нуле */
function cmNavHtml(){var c=cmCounts();return'<span class="cmnavt">Обсуж&shy;дения<span class="cmnavn"> · '+c.all+'</span></span>'+(c.unread?'<b class="cmbadge" title="Новые обращения и упоминания">'+c.unread+'</b>':'')
  +'<i class="cmnavc'+(c.unread?' u':'')+'" aria-hidden="true">'+(c.unread||c.all)+'</i>';}     /* на телефоне подпись короче, число — кружком у значка */

/* ---- запись: в очередь устройства, потом в общую базу ---- */
function cmNewId(){return'c'+Date.now().toString(36)+'-'+q5Dev().id+'-'+Math.random().toString(36).slice(2,7);}
function cmCan(t,th){
  var me=cmMe();
  if(!cmOn())return false;
  if(th&&!cmVisOk(th.vis))return false;
  if(t==='ok')return me.role==='audit';
  if(t==='close'){if(!th||th.st==='done'||th.st==='wd'||th.st==='chk')return false;return me.role==='admin'||(me.role==='editor'&&th.mine&&th.ans);}
  if(t==='wd')return th&&th.mine&&!th.ans&&th.st!=='wd'&&th.st!=='done';
  return true;
}
function cmPost(t,o,th,txt,need,files){
  var me=cmMe(),D=cmDb(),txt2=String(txt||'').trim(),att=[];
  if(!cmCan(t,th)||(!th&&(!o||!cmVisOk(o.vis))))return null;
  (files||[]).forEach(function(f){var aid=cmNewId();CM_BLOB[aid]=f;att.push({aid:aid,name:f.name,type:f.type,size:f.size});D.att[aid]={st:'wait'};
    if(f.data.length<1500000)lsSet('kbzhu:cmatt:'+aid,JSON.stringify(f));});
  if((t==='q'||t==='n'||t==='r')&&!txt2&&!att.length)return null;
  var e={id:cmNewId(),t:t,dev:q5DevName(),by:me.name,uid:me.uid,role:me.role,at:Date.now(),d:{txt:txt2,att:att,men:cmMens(txt2),need:need?1:0,at:Date.now()}};
  if(th){e.th=th.id;e.prev=[th.msgs.filter(function(m){return!m.pend;}).slice(-1)[0].id];e.obj=th.obj;e.vis=th.vis;e.reg=th.reg;e.d.from=th.st;}
  else{e.obj=o.key;e.vis=o.vis;e.reg=o.reg||'';e.d.lbl=o.lbl||'';e.d.per=o.per||'';e.d.ver=o.ver||'';}
  D.out.push(e);if(th)D.read[th.id]=Math.max(D.read[th.id]||0,1);else D.read[e.id]=1;
  cmSave();setTimeout(cmSync,0);
  return e;
}
function cmWire(e){var o={};['id','t','th','obj','vis','reg','prev','dev','d'].forEach(function(n){if(e[n]!==undefined)o[n]=e[n];});return o;}
function cmPull(k){
  return syGet({a:'cmpull',since:cmDb().seq},25000).then(function(r){
    if(cmDb.k!==k)return 0;
    var D=cmDb(),have={},n=0;D.ev.forEach(function(e){have[e.id]=1;});
    (r.ev||[]).forEach(function(e){if(have[e.id])return;have[e.id]=1;D.ev.push(e);n++;});
    var o0=D.out.length;D.out=D.out.filter(function(e){return!have[e.id];});
    var was=D.srv;D.seq=Math.max(D.seq,+r.seq||0);D.srv='ok';
    if(n||o0!==D.out.length||was!=='ok')cmSave();
    if(r.more)return cmPull(k).then(function(m){return n+m;});
    return n+(was!=='ok'?1:0);
  },function(e){
    if(e&&e.code==='gas'&&(e.err==='a'||e.err==='op')&&cmDb.k===k){var D=cmDb();if(D.srv!=='old'){D.srv='old';cmSave();}}
    throw e;
  });
}
function cmPush(k){
  var D=cmDb();if(!D.out.length||D.srv==='old')return Promise.resolve(0);
  var all=D.out.slice(),ch=[],sent=0;for(var i=0;i<all.length;i+=40)ch.push(all.slice(i,i+40));
  var step=function(j){
    if(j>=ch.length||cmDb.k!==k)return Promise.resolve(sent);
    return syPost('cmput',{ev:ch[j].map(cmWire)},syCode(),Q5_WAIT).then(function(r){
      if(cmDb.k!==k)return sent;
      var D=cmDb(),rj={};(r.rej||[]).forEach(function(x){rj[x.id]=x.msg;});
      if(Object.keys(rj).length){D.out=D.out.filter(function(e){if(rj[e.id]){D.rej.push({e:e,msg:rj[e.id],at:Date.now()});return false;}return true;});cmSave();}
      D.perr=null;sent+=(r.acc||[]).length+(r.dup||[]).length;return step(j+1);
    },function(e){if(cmDb.k===k){var D=cmDb();D.perr={msg:q5Why(e),rid:e&&e.rid||'',at:Date.now()};cmSave();}throw e;});
  };
  return step(0);
}
/* вложения догружаются после сообщения: сообщение уже в общей базе, файл — отдельным запросом */
function cmUploads(k){
  var D=cmDb(),me=cmMe(),todo=[];
  D.ev.forEach(function(e){if(e.uid!==me.uid)return;((e.d&&e.d.att)||[]).forEach(function(a){var s=D.att[a.aid];if(s&&(s.st==='wait'||s.st==='err'))todo.push({e:e,a:a});});});
  var step=function(i){
    if(i>=todo.length||cmDb.k!==k)return Promise.resolve();
    var x=todo[i],D=cmDb(),f=CM_BLOB[x.a.aid];
    if(!f){try{f=JSON.parse(lsGet('kbzhu:cmatt:'+x.a.aid)||'null');}catch(er){f=null;}}
    if(!f){D.att[x.a.aid]={st:'err',msg:'файл не сохранился на устройстве: прикрепите его заново'};cmSave();return step(i+1);}
    D.att[x.a.aid]={st:'up'};cmSave();
    return syPost('cmfile',{aid:x.a.aid,cid:x.e.id,data:f.data},syCode(),60).then(function(){var D=cmDb();D.att[x.a.aid]={st:'ok'};delete CM_BLOB[x.a.aid];try{localStorage.removeItem('kbzhu:cmatt:'+x.a.aid);}catch(er){}cmSave();},
      function(er){var D=cmDb();D.att[x.a.aid]={st:'err',msg:syErrText(er)};cmSave();}).then(function(){return step(i+1);});
  };
  return step(0);
}
function cmSync(){
  try{if(!(S.mode==='local'&&syLinked()))return Promise.resolve(0);}catch(e){return Promise.resolve(0);}
  if(cmSync.p){cmSync.again=1;return cmSync.p;}
  var k=(cmDb(),cmDb.k),got=0,e0=cmDb().err||'';cmSync.t=Date.now();
  cmSync.p=cmPull(k).then(function(n){got+=n;return cmPush(k);}).then(function(n){return n?cmPull(k).then(function(m){got+=m;}):0;}).then(function(){return cmUploads(k);})
    .then(function(){if(cmDb.k!==k)return;var D=cmDb();D.err='';D.at=Date.now();cmSave();},function(e){if(cmDb.k!==k)return;var D=cmDb();D.err=q5ErrCode(e);cmSave();})
    .then(function(){cmSync.p=null;if(got||e0!==(cmDb().err||'')||cmDb().out.length)cmRedraw();else cmPanelRender();if(cmSync.again){cmSync.again=0;setTimeout(cmSync,50);}return got;});
  return cmSync.p;
}
function cmRedraw(){
  cmThreads.c=null;cmPanelRender();
  var a=document.activeElement;
  if(a&&/^(INPUT|TEXTAREA)$/.test(a.tagName)&&a.type!=='checkbox'){if(!cmRedraw.t)cmRedraw.t=setTimeout(function(){cmRedraw.t=0;cmRedraw();},3000);return;}
  try{renderAll();}catch(e){}
  try{if(TV.id&&document.getElementById('ttkView')){var h=document.querySelector('#tvTitle .cmico'),o=CM_REG[h&&h.getAttribute('data-cmk')];if(h&&o)h.outerHTML=cmIcoHtml(o);}}catch(e){}
}
function cmPollMs(){var v=Number(lsGet('kbzhu:cmpoll'))||0;return v>=1000?v:30000;}
(function cmTick(){setTimeout(function(){try{if(!document.hidden&&S.mode==='local'&&syLinked())cmSync();}catch(e){}cmTick();},cmPollMs());})();

/* ---- счётчики ---- */
function cmSec(t){var k=t.obj||'';if(S.tab==='calc'||S.tab==='menu'||S.tab==='cloud')return/^(rec|rn|pend):/.test(k);if(S.tab==='base'||S.tab==='fc')return/^(row|jr):/.test(k);if(S.tab==='rev')return/^rv:/.test(k);return true;}
function cmOpenSt(t){return t.st==='need'||t.st==='open';}
/* «требуют ответа»: технологу — всё открытое, где последним писал не технолог (вопросы редакторов тоже) */
function cmNeedT(t,me){return cmOpenSt(t)&&(me.role==='admin'?t.last.role!=='admin':!cmIsAdminLike(t.last.role));}
function cmCounts(){
  var L=cmThreads().list,me=cmMe(),c={sec:0,all:0,men:0,need:0,mine:0,unread:0};
  L.forEach(function(t){
    if(cmOpenSt(t)){c.all++;if(cmSec(t))c.sec++;}
    if(t.men)c.men++;if(t.unread||t.men)c.unread++;
    if(cmIsAdminLike(me.role)&&cmNeedT(t,me))c.need++;
    if(t.mine&&cmOpenSt(t))c.mine++;
  });
  return c;
}
function cmBarHtml(){
  if(!cmOn())return'';
  var c=cmCounts(),me=cmMe(),D=cmDb();
  return'<span class="cmbar">'
    +'<button type="button" class="cmchip" data-cm="list" data-cml="sec" id="cmSecBtn">Обсуждения · '+c.sec+(c.unread?' <b class="cmbadge" title="Новые обращения и упоминания">'+c.unread+'</b>':'')+'</button>'
    +(c.men?'<button type="button" class="cmchip" data-cm="list" data-cml="men">Мои упоминания · '+c.men+'</button>':'')
    +(cmIsAdminLike(me.role)&&c.need?'<button type="button" class="cmchip warnc" data-cm="list" data-cml="need">Требуют ответа · '+c.need+'</button>':'')
    +(me.role==='audit'?'<button type="button" class="cmchip" data-cm="list" data-cml="mine">Мои замечания · '+c.mine+'</button>':'')
    +(D.out.length?'<span class="cmq">'+(D.perr?'не отправлено: '+D.out.length+' — '+esc(D.perr.msg)+(D.perr.rid?' (запрос '+esc(D.perr.rid)+')':'')+' <button type="button" class="cmchip" data-cm="retry-send">Повторить</button>':'ожидает отправки: '+D.out.length+(D.err==='net'?' (нет связи)':''))+'</span>':'')
    +'</span>';
}
/* плашка вверху экрана: «Только просмотр» (аудит, шеф), «изменения уйдут технологу» (редактор), обсуждения */
function roleBarHtml(){
  if(S.mode!=='local'||!syLinked())return'';
  var r=S.sy.cfg.role,h='',ed={calc:1,base:1,menu:1,dir:1,rev:1,fc:1,cloud:1};
  if(r==='audit')h='<span class="rbt"><b>Только просмотр</b> · аудит: видит всё, оставляет замечания и выгружает; менять данные нельзя</span>';
  else if(r==='viewer')h='<span class="rbt"><b>Только просмотр</b> · шеф-повар: утверждённое меню и ТТК</span>';
  else if(r==='editor'&&ed[S.tab])h='<span class="rbt"><b>Изменения уйдут технологу</b> · в общей базе появятся после его проверки</span>';
  var b=cmBarHtml();
  if(cmOn()&&!lsGet('kbzhu:cmhint'))b='<span class="cmhint1" id="cmHint">'+(r==='admin'?'<b>Обсуждения</b> — вопросы и замечания к вам от сотрудников и аудита.':'<b>Обсуждения</b> — здесь можно задать вопрос технологу.')+' '+CM_TIP+'. <button type="button" class="cmchip" data-cm="hint-ok">Понятно</button></span>'+b;
  if(!h&&!b)return'';
  return'<div class="rolebar'+(r==='audit'||r==='viewer'?' ro':(r==='editor'&&ed[S.tab]?' ed':''))+'" id="roleBar" role="status">'+h+b+'</div>';
}

/* ---- панель: справа на компьютере, шторка на телефоне ---- */
function cmWhen(ms){return ms?syWhen(ms):'';}
function cmMsgHtml(t,m,i){
  var D=cmDb(),me=cmMe(),att=(m.d.att||[]).map(function(a){var s=D.att[a.aid]||{},bad=s.st==='err';
    return'<span class="cmatt'+(bad?' bad':'')+'">'+(m.pend||s.st==='wait'||s.st==='up'?'':'<button type="button" class="btn mini" data-cm="att" data-aid="'+esc(a.aid)+'">')+esc(a.type==='application/pdf'?'PDF':'фото')+': '+esc(a.name)+(m.pend||s.st==='wait'||s.st==='up'?'':'</button>')
      +(bad?' <b>не отправлено</b>'+(s.msg?' ('+esc(s.msg)+')':'')+(m.uid===me.uid?' <button type="button" class="btn mini" data-cm="retry">Повторить</button>':''):(s.st==='up'?' · загружается…':(s.st==='wait'&&!m.pend?' · догружается…':'')))+'</span>';}).join('');
  var txt=esc(m.d.txt||'').replace(/@([А-ЯЁA-Zа-яёa-z][\wА-ЯЁа-яё-]*)/g,'<b class="cmmen">@$1</b>').replace(/\n/g,'<br>');
  return'<div class="cmmsg cmt-'+m.t+(m.pend?' pend':'')+(m.sim?' sim':'')+'" data-mid="'+esc(m.id)+'"><div class="cmmh"><b>'+esc(CM_RN[m.role]||m.role||'')+'</b> · '+esc(m.by||'')+' · '+esc(cmWhen(m.sa||m.at))+(m.dev?' <small>'+esc(m.dev)+'</small>':'')
    +(i===0||m.t!=='r'?' <span class="cmtype">'+esc(CM_T[m.t]||m.t)+(m.d.need?' · нужен ответ':'')+'</span>':(m.d.need?' <span class="cmtype">нужен ответ</span>':''))+'</div>'
    +(txt?'<div class="cmtx">'+txt+'</div>':'')+att
    +(m.pend?'<div class="cmpend">ожидает отправки — другие пока не видят'+(D.err==='net'?' (нет связи)':'')+'</div>':'')
    +(m.sim?'<div class="cmsim">написано одновременно с другим ответом — сохранены оба</div>':'')+'</div>';
}
function cmThreadHtml(t){
  var me=cmMe(),h='<div class="cmth st-'+CM_STC[t.st]+'" data-th="'+esc(t.id)+'"><div class="cmthh"><span class="cmst st-'+CM_STC[t.st]+'">'+esc(CM_ST[t.st])+'</span> · '+t.msgs.length+' сообщ. · последнее: '+esc(t.last.by||'')+(t.conf?' · <b class="warnt">одновременные ответы</b>':'')+'</div>';
  t.msgs.forEach(function(m,i){h+=cmMsgHtml(t,m,i);});
  var b='';
  if(t.st!=='wd')b+='<button type="button" class="btn mini" data-cm="reply" data-th="'+esc(t.id)+'">Ответить</button>';
  if(cmCan('close',t))b+='<button type="button" class="btn mini primary" data-cm="close" data-th="'+esc(t.id)+'">Закрыть замечание</button>';
  if(cmCan('ok')&&t.st!=='chk'&&t.st!=='wd')b+='<button type="button" class="btn mini" data-cm="chk" data-th="'+esc(t.id)+'">Проверено</button>';
  if(cmCan('wd',t))b+='<button type="button" class="btn mini" data-cm="wd" data-th="'+esc(t.id)+'">Снять вопрос</button>';
  return h+(b?'<div class="btns cmbtns">'+b+'</div>':'')+'</div>';
}
function cmComposerHtml(){
  var me=cmMe(),th=CM.reply?cmThreads().list.filter(function(t){return t.id===CM.reply;})[0]:null;
  var types=[['q','Вопрос'],['n','Замечание']];if(me.role==='audit')types.push(['ok','Проверено']);
  var men=['технолог','редактор','аудит'].filter(function(x){return x!==CM_MEN[me.role];});
  return'<div class="cmcomp" id="cmComp">'+(th?'<div class="cmrep">Ответ в обсуждении: '+esc(CM_T[th.msgs[0].t]||'')+' от '+esc(th.by||'')+' <button type="button" class="btn mini" data-cm="noreply">× новое</button></div>'
      :'<div class="cmtypes" role="radiogroup" aria-label="Тип">'+types.map(function(x){return'<button type="button" class="seg" role="radio" data-cm="type" data-k="'+x[0]+'" aria-checked="'+(CM.type===x[0])+'">'+x[1]+'</button>';}).join('')+'</div>')
    +'<textarea id="cmTxt" rows="2" placeholder="Написать комментарий…" aria-label="Текст комментария">'+esc(CM.txt)+'</textarea>'
    +(CM.files.length?'<div class="cmfiles">'+CM.files.map(function(f,i){return'<span class="cmatt">'+esc(f.name)+' · '+fileSizeText(f.size)+' <button type="button" class="btn mini" data-cm="unfile" data-i="'+i+'" aria-label="Убрать">×</button></span>';}).join('')+'</div>':'')
    +'<div class="cmtools"><label class="chkl"><input type="checkbox" id="cmNeed"'+(CM.need?' checked':'')+'> нужен ответ</label>'
    +men.map(function(x){return'<button type="button" class="btn mini" data-cm="men" data-k="'+x+'">@'+x+'</button>';}).join('')
    +'<button type="button" class="btn mini" data-cm="attach">Фото / PDF</button>'
    +'<button type="button" class="btn primary" data-cm="send"'+(CM.busy?' disabled':'')+'>Отправить</button></div>'
    +'<p class="hint cmhint">Отправленное не редактируется и не удаляется: исправление — ответом. Комментарий не меняет данные.</p></div>';
}
function cmListMode(L){
  var me=cmMe();
  if(CM.list==='men')return L.filter(function(t){return t.men;});
  if(CM.list==='need')return L.filter(function(t){return cmNeedT(t,me);});
  if(CM.list==='mine')return L.filter(function(t){return t.mine;});
  if(CM.list==='sec')return L.filter(cmSec);
  if(CM.list==='audit')return L.filter(function(t){return t.role==='audit'||t.msgs.some(function(m){return m.role==='audit';});});
  return L;
}
function cmPanelHtml(){
  var D=cmDb(),h='<div class="cmhead"><div class="cmht">';
  if(CM.obj){
    var o=CM.obj,I=cmInfo(o.key),T=(cmThreads().by[o.key]||[]),last=T.length?T[T.length-1].last:null;
    h+='<b id="cmTitle">'+esc(o.lbl)+'</b><span class="cmsub">'+esc([o.per,o.ver].filter(Boolean).join(' · '))+'</span>'
      +'<span class="cmsub">'+(I.n?I.n+' сообщ. · <span class="cmst st-'+CM_STC[I.st]+'">'+esc(CM_ST[I.st])+'</span>'+(last?' · последнее: '+esc(CM_RN[last.role]||'')+' '+esc(last.by):''):'обсуждений пока нет')+'</span>';
  }else h+='<b id="cmTitle">Обсуждения</b><span class="cmsub">'+esc({sec:'в этом разделе',men:'мои упоминания',need:'требуют ответа',mine:'мои',audit:'замечания и вопросы аудита',all:'все'}[CM.list]||'')+' · '+CM_TIP+'</span>';
  h+='</div><button type="button" class="btn mini cmx" data-cm="close-panel" aria-label="Закрыть">✕</button></div>';
  if(D.srv==='old')return h+'<div class="cmbody"><p class="hint">Обсуждения появятся после обновления скрипта общей базы до версии 33.</p></div>';
  h+='<div class="cmbody" id="cmBody">';
  if(CM.obj){
    var T2=cmThreads().by[CM.obj.key]||[];
    if(!T2.length)h+='<div class="cmempty" id="cmEmpty"><p><b>Здесь пока нет обсуждений</b></p><p class="hint">Можно задать вопрос технологу, оставить замечание'+(cmMe().role==='audit'?' или отметить «Проверено»':'')+'. Видят все, кому виден этот объект. '+CM_TIP+'.</p><button type="button" class="btn primary" data-cm="write">Написать</button></div>';
    T2.forEach(function(t){h+=cmThreadHtml(t);});
    D.rej.filter(function(r){return r.e.obj===CM.obj.key||(T2.some(function(t){return t.id===r.e.th;}));}).forEach(function(r){h+='<p class="cmrej">Не принято общей базой: «'+esc((r.e.d&&r.e.d.txt)||CM_T[r.e.t])+'» — '+esc(r.msg)+'</p>';});
    h+='</div>'+cmComposerHtml();
  }else{
    var F=[['all','Все'],['mine','Мои'],['need','Требуют ответа'],['audit','Аудит'],['men','Упоминания']],OT=[['','любой объект'],['rec','блюда и карты'],['pend','черновики'],['row','цены и приходы'],['rv','ревизии'],['jr','журнал'],['gen','общие']];
    h+='<div class="cmflt" role="group" aria-label="Фильтр">'+F.map(function(x){return'<button type="button" class="cmchip'+(CM.list===x[0]?' on':'')+'" data-cm="list" data-cml="'+x[0]+'" aria-pressed="'+(CM.list===x[0])+'">'+x[1]+'</button>';}).join('')
      +'<select id="cmOt" aria-label="По объекту">'+OT.map(function(x){return'<option value="'+x[0]+'"'+((CM.ot||'')===x[0]?' selected':'')+'>'+x[1]+'</option>';}).join('')+'</select></div>';
    var L=cmListMode(cmThreads().list).filter(function(t){return!CM.ot||String(t.obj).indexOf(CM.ot+':')===0||(CM.ot==='rec'&&String(t.obj).indexOf('rn:')===0);}).slice().reverse();
    if(!L.length)h+='<div class="cmempty"><p><b>Здесь пока нет обсуждений</b></p><p class="hint">Обсуждение начинается с кнопки «Обсудить» у блюда, строки цены, прихода, карантина, ревизии или события журнала. '+CM_TIP+'.</p>'+(cmMe().role==='audit'?'<button type="button" class="btn primary" data-cm="gen">Оставить замечание</button>':'')+'</div>';
    L.slice(0,80).forEach(function(t){h+='<button type="button" class="cmrow st-'+CM_STC[t.st]+'" data-cm="go" data-cmk="'+esc(t.obj)+'"><b>'+esc(t.d.lbl||t.obj)+'</b><span>'+esc(CM_ST[t.st])+' · '+esc(CM_T[t.msgs[0].t]||'')+' от '+esc(t.by||'')+' · '+esc(cmWhen(t.last.sa||t.last.at))+'</span><span class="cmexc">'+esc(String(t.last.d.txt||'').slice(0,120))+'</span></button>';});
    h+='</div>';
  }
  return h;
}
function cmPanelRender(){
  var p=document.getElementById('cmPanel');
  if(!CM.open){if(p)p.parentNode.removeChild(p);document.body.classList.remove('cmopen');return;}
  var keep=null,a=document.activeElement;if(a&&a.id==='cmTxt'){keep={s:a.selectionStart,e:a.selectionEnd};}
  if(!p){p=document.createElement('aside');p.id='cmPanel';p.className='cmpanel';p.setAttribute('role','dialog');p.setAttribute('aria-label','Обсуждение');document.body.appendChild(p);
    p.addEventListener('input',function(e){if(e.target.id==='cmTxt')CM.txt=e.target.value;});
    p.addEventListener('change',function(e){if(e.target.id==='cmNeed')CM.need=e.target.checked;if(e.target.id==='cmOt'){CM.ot=e.target.value;cmPanelRender();}});}
  var body=p.querySelector('#cmBody'),top=body?body.scrollTop:0;
  p.innerHTML=cmPanelHtml();document.body.classList.add('cmopen');
  body=p.querySelector('#cmBody');if(body)body.scrollTop=top||body.scrollHeight;
  if(keep){var t=p.querySelector('#cmTxt');if(t){t.focus();try{t.setSelectionRange(keep.s,keep.e);}catch(e){}}}
  if(CM.obj){var D=cmDb(),ch=0;(cmThreads().by[CM.obj.key]||[]).forEach(function(t){var mx=1;t.msgs.forEach(function(m){if(m.n>mx)mx=m.n;});if((D.read[t.id]||0)<mx){D.read[t.id]=mx;ch=1;}});if(ch){lsSet(cmDb.k,JSON.stringify(D));cmDb.ver++;cmThreads.c=null;}}
}
function cmOpenObj(o){if(!o)return;CM.open=true;CM.obj=o;CM.list='';CM.reply='';CM.txt='';CM.files=[];CM.need=false;CM.type='q';cmPanelRender();setTimeout(cmSync,0);var t=document.getElementById('cmTxt');if(t)try{t.focus({preventScroll:true});}catch(e){}}
/* после отправки: «Отправлено», когда общая база приняла; иначе — «Ожидает отправки» с причиной */
function cmSentFlash(id,okText){
  var tries=0,chk=function(){
    var D=cmDb(),pend=D.out.some(function(e){return e.id===id;});
    if(!pend){flash(okText||'Отправлено');return;}
    if(D.perr||(D.err&&D.err!=='')||tries>=8){flash('Ожидает отправки'+(D.perr?': '+D.perr.msg:(D.err==='net'?': нет связи':''))+'. Уйдёт само, когда связь появится.');return;}
    tries++;setTimeout(chk,1500);
  };
  setTimeout(chk,1200);
}
function cmReadFile(f){
  return new Promise(function(res,rej){
    if(!/^image\/(jpeg|png|webp|gif)$|^application\/pdf$/.test(f.type)){rej('Можно приложить фото (JPEG, PNG) или PDF');return;}
    var rd=new FileReader();
    rd.onload=function(){
      var url=String(rd.result);
      if(f.type.indexOf('image/')!==0||f.size<600000){var d=url.split(',')[1]||'';if(d.length>8*1024*1024*1.37){rej('Файл больше 8 МБ');return;}res({name:f.name,type:f.type,size:f.size,data:d});return;}
      var img=new Image();img.onload=function(){var k=Math.min(1,1600/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);c.getContext('2d').drawImage(img,0,0,c.width,c.height);var u=c.toDataURL('image/jpeg',0.82),d=u.split(',')[1];res({name:f.name.replace(/\.\w+$/,'')+'.jpg',type:'image/jpeg',size:Math.round(d.length*0.75),data:d});};
      img.onerror=function(){rej('Фото не читается');};img.src=url;
    };
    rd.onerror=function(){rej('Файл не читается');};rd.readAsDataURL(f);
  });
}
function cmAct(b){
  var k=b.getAttribute('data-cm'),th=function(){var id=b.getAttribute('data-th');return cmThreads().list.filter(function(t){return t.id===id;})[0];};
  switch(k){
    case'open':cmOpenObj(CM_REG[b.getAttribute('data-cmk')]);return;
    case'go':var o=CM_REG[b.getAttribute('data-cmk')];if(!o){var t0=(cmThreads().by[b.getAttribute('data-cmk')]||[])[0];if(t0)o=cmReg({key:t0.obj,vis:t0.vis,reg:t0.reg,lbl:t0.d.lbl||t0.obj,per:t0.d.per||'',ver:t0.d.ver||''});}cmOpenObj(o);return;
    case'list':CM.open=true;CM.obj=null;CM.list=b.getAttribute('data-cml')||'all';cmPanelRender();setTimeout(cmSync,0);return;
    case'close-panel':CM.open=false;cmPanelRender();return;
    case'type':CM.type=b.getAttribute('data-k');cmPanelRender();return;
    case'reply':CM.reply=b.getAttribute('data-th');cmPanelRender();var tx=document.getElementById('cmTxt');if(tx)tx.focus();return;
    case'noreply':CM.reply='';cmPanelRender();return;
    case'men':CM.txt=(CM.txt?CM.txt.replace(/\s*$/,' '):'')+'@'+b.getAttribute('data-k')+' ';cmPanelRender();var t2=document.getElementById('cmTxt');if(t2){t2.focus();t2.setSelectionRange(t2.value.length,t2.value.length);}return;
    case'attach':var fi=document.createElement('input');fi.type='file';fi.accept='image/*,application/pdf';fi.multiple=true;fi.addEventListener('change',function(){var fl=[].slice.call(fi.files||[]).slice(0,5-CM.files.length);Promise.all(fl.map(function(f){return cmReadFile(f).then(function(x){CM.files.push(x);},function(m){flash(String(m));});})).then(cmPanelRender);});fi.click();return;
    case'unfile':CM.files.splice(Number(b.getAttribute('data-i')),1);cmPanelRender();return;
    case'send':
      var t3=CM.reply?cmThreads().list.filter(function(t){return t.id===CM.reply;})[0]:null,tp=t3?'r':CM.type;
      if(!String(CM.txt).trim()&&!CM.files.length&&tp!=='ok'){flash('Пустой комментарий не отправляется: напишите текст или приложите файл');return;}
      var sentE=cmPost(tp,CM.obj,t3,CM.txt,CM.need,CM.files);
      if(!sentE){flash('Это действие вам недоступно');return;}
      CM.txt='';CM.files=[];CM.need=false;CM.reply='';cmRedraw();flash('Отправляется…');cmSentFlash(sentE.id);return;
    case'close':var t4=th();if(t4){var c4=cmPost('close',null,t4,'',false,[]);if(c4){cmRedraw();flash('Закрывается: «решено» (запись в журнале)');cmSentFlash(c4.id,'Замечание закрыто: «решено»');}}return;
    case'chk':var t5=th();if(t5&&cmPost('ok',null,t5,'',false,[])){cmRedraw();flash('Отмечено «Проверено»: данные не менялись');}return;
    case'wd':var t6=th();if(t6&&cmPost('wd',null,t6,'',false,[])){cmRedraw();flash('Вопрос снят (запись в журнале)');}return;
    case'retry-send':cmSync();return;
    case'write':var tw=document.getElementById('cmTxt');if(tw){tw.focus();tw.scrollIntoView&&tw.scrollIntoView({block:'nearest'});}return;
    case'gen':cmOpenObj(cmObjGen());CM.type=cmMe().role==='audit'?'n':'q';cmPanelRender();var tg=document.getElementById('cmTxt');if(tg)tg.focus();return;
    case'hint-ok':lsSet('kbzhu:cmhint','1');var hb=document.getElementById('cmHint');if(hb)hb.parentNode.removeChild(hb);return;
    case'retry':var D=cmDb();Object.keys(D.att).forEach(function(a){if(D.att[a].st==='err')D.att[a]={st:'wait'};});cmSave();cmSync();return;
    case'att':var aid=b.getAttribute('data-aid');b.disabled=true;
      syGet({a:'cmatt',id:aid},60000).then(function(r){var bin=atob(r.data),u8=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++)u8[i]=bin.charCodeAt(i);var url=URL.createObjectURL(new Blob([u8],{type:r.type}));var w=window.open(url,'_blank');if(!w){var a=document.createElement('a');a.href=url;a.download=r.name;document.body.appendChild(a);a.click();a.remove();}b.disabled=false;},
        function(e){b.disabled=false;flash('Вложение не открылось: '+syErrText(e));});return;
  }
}
document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('[data-cm]');if(!b)return;e.preventDefault();e.stopPropagation();cmAct(b);},true);
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&CM.open&&!document.getElementById('ttkView')){CM.open=false;cmPanelRender();}});

/* ---- журнал: обсуждения — события с автором, ролью, временем, устройством, объектом и «было/стало» ---- */
function cmJournal(){
  var out=[];
  cmThreads().list.forEach(function(t){
    var st='';
    t.msgs.forEach(function(m,i){
      if(m.pend)return;
      var from=st;
      if(i===0)st=m.t==='ok'?'chk':(m.d.need?'need':'open');
      else if(m.t==='close')st='done';else if(m.t==='ok')st='chk';else if(m.t==='wd')st='wd';else if(m.t==='r'&&m.d.need)st='need';
      out.push({type:'cm',at:m.sa||m.at,by:m.by,role:m.role,dev:m.dev,obj:t.d.lbl||t.obj,period:t.d.per||'',file:t.d.ver||'',nm:CM_T[m.t]||m.t,from:from?CM_ST[from]:'',to:CM_ST[st]||'',why:String(m.d.txt||'').slice(0,200),st:'',eid:m.id,cmk:t.obj});
    });
  });
  return out;
}
try{window.kbzhuCm={db:cmDb,sync:cmSync,threads:cmThreads,post:cmPost,info:cmInfo,open:cmOpenObj,counts:cmCounts,reg:function(){return CM_REG;},objRec:cmObjRec,objRow:cmObjRow,journal:cmJournal,state:function(){return CM;}};}catch(e){}
