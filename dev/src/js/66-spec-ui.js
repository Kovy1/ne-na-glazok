/* ---------- блюда из ресурсной спецификации 1С: состав без ТТК, ТТК привязывается позже ---------- */
/* все листы книги .xlsx: имена из workbook.xml, файлы листов из связей */
function xlsxSheetsAll(buf){
  var dec=new TextDecoder('utf-8');
  return Promise.all([unzipEntry(buf,'xl/workbook.xml'),unzipEntry(buf,'xl/_rels/workbook.xml.rels'),unzipEntry(buf,'xl/sharedStrings.xml'),unzipEntry(buf,'xl/styles.xml')]).then(function(r){
    if(!r[0])throw new Error('nowb');
    var wb=dec.decode(r[0]),rel=r[1]?dec.decode(r[1]):'',tgt={},m,re=/<Relationship\b[^>]*>/g;
    while((m=re.exec(rel))){var id=/\bId="([^"]+)"/.exec(m[0]),t=/\bTarget="([^"]+)"/.exec(m[0]);if(id&&t)tgt[id[1]]=t[1];}
    var sh=[],rs=/<sheet\b[^>]*>/g;
    while((m=rs.exec(wb))){
      if(/\bstate="(hidden|veryHidden)"/.test(m[0]))continue;
      var nm=/\bname="([^"]*)"/.exec(m[0]),rid=/\br:id="([^"]+)"/.exec(m[0])||/\bid="([^"]+)"/.exec(m[0]),p=rid&&tgt[rid[1]];
      if(!p)continue;
      p=p.replace(/^\/?xl\//,'').replace(/^\//,'');
      sh.push({name:xmlUnesc(nm?nm[1]:''),path:'xl/'+p});
    }
    if(!sh.length)sh=[{name:'',path:'xl/worksheets/sheet1.xml'}];
    var shared=xlShared(r[2]?dec.decode(r[2]):''),ds=xlDateStyles(r[3]?dec.decode(r[3]):'');
    return sh.reduce(function(pr,s){return pr.then(function(acc){return unzipEntry(buf,s.path).then(function(u){if(u)acc.push({name:s.name,rows:xlRows(dec.decode(u),shared,ds)});return acc;});});},Promise.resolve([]));
  });
}
function xmlUnesc(s){return String(s||'').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&');}
function specOnFile(file){
  if(!file)return;
  var ext=((/\.([a-z0-9]+)$/i.exec(file.name)||[])[1]||'').toLowerCase();
  function bad(m){flash(m||'Не удалось разобрать файл. Сохраните спецификацию из 1С как «Лист Excel 2007 (.xlsx)».');}
  function done(sheets){
    var P=specParse(sheets||[]);
    if(!P.dishes.length){bad('В файле не нашлось блюд. Нужен отчёт 1С «Список сырья по Спецификации»: блюдо в строке «Выходные изделия», под ним «Сырьё» с количеством.');return;}
    specStart(P,file.name);
  }
  if(ext==='xlsx'||ext==='xlsm'){
    if(typeof DecompressionStream==='undefined'){bad('Этот браузер не открывает .xlsx. Нужен современный Chrome, Edge, Firefox или Safari.');return;}
    readBuf(file).then(xlsxSheetsAll).then(done)['catch'](function(){bad();});
  }else if(ext==='xls')xlsReadFile(file,done,bad,true);
  else bad('Нужен файл .xlsx или .xls со спецификацией из 1С.');
}
/* та же карта в базе: по названию или номеру ТТК с похожим названием блюда */
function specT(d){return{dish:d.dish,number:d.num,output:d.out,lax:true};}
function specFind(d,reg,pt){return findSameRecipe(specT(d),reg,false,pt);}
/* для кого состав (103.5): t.reg — null не выбрано, '' все регионы, иначе регион; t.pt — объект региона или '' */
function specAsk(){return regionList().length>1||acRegs()!==null||(S.dr.ld&&S.dr.pts.length>0);}
function specWho(t){return t.reg?'«'+regionName(t.reg)+(t.pt&&drPt(t.pt)?' · '+drPt(t.pt).name:'')+'»':'всех регионов';}
function ptOpts(reg,cur){
  var l=drPtsOf(reg),p=cur&&drPt(cur);
  if(cur&&!l.some(function(x){return x.id===cur;}))l=l.concat([{id:cur,name:p?p.name:'объект не найден в справочнике'}]);
  return'<option value="">Все объекты региона</option>'+l.map(function(x){return'<option value="'+esc(x.id)+'"'+(x.id===cur?' selected':'')+'>'+esc(x.name)+'</option>';}).join('');
}
/* тот же выход и то же сырьё с тем же брутто, что в карте r */
function specSame(d,r){
  var m={},n=0;
  if(Math.abs((r.output||0)-(d.out||0))>0.05||r.rows.length!==d.rows.length)return false;
  r.rows.forEach(function(x){m[normKey(x.tname||'')]=x.gross;});
  d.rows.forEach(function(x){var g=m[normKey(x.name)];if(g!==undefined&&Math.abs(g-x.g)<=0.05)n++;});
  return n===d.rows.length;
}
/* new — новая карта; upd — обновится; has — есть ТТК для этого же региона и объекта; own — действует более общая карта, будет отдельная; same — состав как в более общей карте */
function specScope(t){
  if(t.reg===null&&!specAsk())t.reg='';
  var asg=sameAssign(t.P.dishes.map(specT),function(){return t.reg||'';},function(){return t.pt;});      /* два блюда файла не попадают в одну карту */
  specBoundFirst(t,asg);
  t.ds=t.P.dishes.map(function(d,i){
    var ex=asg[i],er=ex?S.recipes[ex]:null,base='',st;
    if(!ex&&t.pt)base=specFind(d,t.reg,'');
    if(!ex&&!base&&t.reg)base=specFind(d,'','');
    st=ex?(specNoTtk(er)?'upd':'has'):(!base?'new':(specSame(d,S.recipes[base])?'same':'own'));
    return{i:i,ex:ex,base:base,st:st,sel:!d.bad&&(st==='new'||st==='upd'||(st==='own'&&specNoTtk(S.recipes[base])))};
  });
}
function specWhoHtml(t){
  var pts=t.reg?drPtsOf(t.reg):[],h;
  if(!specAsk())return'';
  h='<h3 class="h3">Для кого этот состав</h3><div class="fgrid" id="specWho"><label class="field w180"><span class="lbl">Регион</span><select data-act="specReg" data-edit data-fk="specreg">'+(t.reg===null?'<option value="-" selected>— выберите —</option>':'')
    +'<option value=""'+(t.reg===''?' selected':'')+'>Для всех регионов</option>'+regionList().map(function(g){return'<option value="'+esc(g.id)+'"'+(t.reg===g.id?' selected':'')+'>'+esc(g.name||g.id)+'</option>';}).join('')+'</select></label>'
    +(pts.length?'<label class="field w180"><span class="lbl">Объект</span><select data-act="specPt" data-edit data-fk="specpt">'+ptOpts(t.reg,t.pt)+'</select></label>':'')+'</div>';
  if(t.reg===null)return h+'<p class="hint cmsg warn">Выберите регион: состав одного блюда в регионах и на объектах может различаться.</p>';
  if(t.reg&&!pts.length)h+='<p class="hint">'+(drOk()?(S.dr.ld?'В регионе нет объектов. Добавьте точку в «Справочниках», чтобы загрузить состав для одного объекта.':'Загружаю список объектов…'):'Выбор объекта появится, когда подключена общая база и в «Справочниках» есть точки.')+'</p>';
  return h+'<p class="hint">'+(t.reg===''?'Карты, заведённые отдельно для региона или объекта, не изменятся.':'Карты других регионов и объектов, а также общие карты не изменятся. '+(t.pt?'Карта объекта показывается, когда он выбран вверху в поле «Точка».':'В этом регионе вместо общей карты будет своя.'))+'</p>';
}
/* v105: карта, к которой технолог вручную привязал файл ТТК (ttk.file), находится по своему названию и номеру из 1С раньше эвристики:
   повторный импорт спецификации даёт «есть», а не новую карту */
function specBoundFirst(t,asg){
  var reg=t.reg||'',pt=t.pt||'',L=Object.keys(S.recipes).filter(function(id){var r=S.recipes[id];return tpFid(r)&&!r.arch&&(r.reg||'')===reg&&(r.pt||'')===pt;});
  if(!L.length)return;
  t.P.dishes.forEach(function(d,i){
    var n=ttkNumN(d.num||''),k=[normKey(d.name),normKey(d.dish)],id=n?L.filter(function(x){var r=S.recipes[x];return lyFullNum(r)===n&&(k.indexOf(normKey(r.name))>-1||k.indexOf(normKey(recBase(r)))>-1);})[0]:'';
    if(!id)return;
    var j=asg.indexOf(id);if(j>-1&&j!==i)asg[j]='';
    asg[i]=id;
  });
}
function specNoTtk(r){return!!(r&&r.spec);}
/* состояние ТТК блюда: 'no' — документа нет, 'pend' — документ у технолога на проверке, 'ok' — загружен.
   Признак — документ, а не заполненные поля: карта создана или обновлена из .docx (итоговые строки и названия сырья из файла) либо принята в общую базу без отметки «ТТК нет» */
function ttkDocIn(r){return!!(r&&r.ttk&&r.ttk.subs!==undefined&&r.rows.some(function(x){return x.tname;}));}
var TTK_PX=null;
function ttkPendIdx(){
  var ctx=syCtx(),m=syMap(ctx,'rec'),sid={},ids={},fs=[],k;
  if(S.mode!=='local'||!syLinked())return{ids:ids,fs:fs};
  [S.sy.pend,S.sy.rework,S.sy.inbox,S.sy.inboxR].forEach(function(l){(l||[]).forEach(function(b){(b.items||[]).forEach(function(x){if(x.kind==='rec'&&x.json&&!x.json._del&&!x.json.nt)sid[x.sid]=1;});});});
  for(k in m)if(sid[m[k].sid])ids[k]=1;
  syFiles().forEach(function(f){if(f.kind==='pend')fs.push({f:f,k:syMatchKey(f.name),n:lyFileNum(f.name)});});
  return{ids:ids,fs:fs};
}
function ttkState(id,r){
  var m,px=TTK_PX||ttkPendIdx(),e;
  r=r||S.recipes[id];
  if(!r)return'ok';
  if(px.ids[id])return'pend';
  m=S.sy&&S.sy.map&&S.sy.map.rec[id];
  if(!specNoTtk(r)){
    if(m&&m.sent&&!(m.rev>0))return'pend';
    if((m&&m.rev>0)||ttkDocIn(r))return'ok';
  }
  if(px.fs.length){
    e={rk:syMatchKey(r.name),rf:lyFullNum(r),r:r};
    if(px.fs.some(function(x){return(!x.f.reg||!r.reg||x.f.reg===r.reg)&&(x.k===e.rk&&(!x.n||!e.rf||x.n===e.rf)||lyStrong(e,x.k,x.n));}))return'pend';
  }
  return'no';
}
var TTK_ST={no:['ttkno','ТТК нет'],pend:['ttkno ttkpd','ТТК на проверке'],ok:['ttkok','ТТК загружена']};
function ttkStTip(st,r){return st==='no'?(specNoTtk(r)?'Карта загружена из ресурсной спецификации 1С: документа ТТК нет':'Карта заполнена вручную: документа ТТК нет'):(st==='pend'?'Документ ТТК отправлен, технолог ещё не принял':'Документ ТТК загружен');}
function ttkBadge(id,r){var st=ttkState(id,r);return'<span class="'+TTK_ST[st][0]+'" title="'+ttkStTip(st,r)+'">'+TTK_ST[st][1]+'</span>';}
/* блюда меню без ТТК: одно число для фильтра, «Обзора» и списка */
function ttkNoIds(){
  TTK_PX=ttkPendIdx();
  var l=visIds().filter(function(id){return!S.recipes[id].arch&&ttkState(id)==='no';});
  TTK_PX=null;return l;
}
function specStart(P,file){
  var ing={};
  P.dishes.forEach(function(d){d.rows.forEach(function(x){
    var e=ing[x.k];
    if(!e){
      var mt=c1Match(x.raw,S.ings),pick=mt.id;
      if(mt.how==='fuzzy'&&mt.score<0.6)pick='';
      var sure=!!pick&&(mt.how==='alias'||mt.how==='exact'||(mt.how==='fuzzy'&&mt.score>=0.8&&!mt.pct&&!mt.extra));
      e=ing[x.k]={k:x.k,raw:x.raw,name:x.name,n:0,ds:[],ing:pick,guess:mt.id,how:pick?mt.how:'none',sure:sure,add:false,skip:false,edit:false};
    }
    e.n++;if(e.ds.indexOf(d.name)<0)e.ds.push(d.name);
  });});
  S.spec={file:file,P:P,ing:ing,ds:[],cat:false,open:{},reg:null,pt:''};
  specScope(S.spec);
  if(drOk()&&!S.dr.ld)drLoad(true).then(function(){if(S.spec){if(S.spec.reg===null)specScope(S.spec);scheduleRender();}});
  S.tab='calc';S.ttkHome=false;
  renderAll();
  var c=$('#specCard');if(c&&c.scrollIntoView)c.scrollIntoView({block:'start'});
}
function specIngSt(e){
  if(e.skip)return'skip';
  if(e.add&&!e.ing)return'new';
  if(e.ing&&S.ings[e.ing])return(e.sure||e.how==='manual')?'ok':'check';
  return'none';
}
var SPEC_ST={none:['bad','Не найдено'],check:['warn','Подтвердите'],'new':['warn','Новое сырьё'],ok:['ok','Совпало'],skip:['neutral','Не переносить']};
function specIngRow(e){
  var st=specIngSt(e),k=esc(e.k),sel;
  function btns(){return'<span class="c1btns"><button class="btn mini" data-act="specNew" data-edit data-k="'+k+'">＋ Новое сырьё</button><button class="btn mini" data-act="specSkip" data-edit data-k="'+k+'" title="Строка останется в карте без сырья и не войдёт в расчёт">Не переносить</button></span>';}
  if(st==='skip')sel='<span class="c1cur muted">Не переносить в состав</span><button class="btn mini" data-act="specEdit" data-k="'+k+'">Вернуть</button>';
  else if(st==='new'&&!e.edit)sel='<span class="c1cur">＋ Новое сырьё</span><button class="btn mini" data-act="specEdit" data-k="'+k+'">Изменить</button>';
  else if(st==='ok'&&!e.edit)sel='<span class="c1cur">'+esc(S.ings[e.ing].name)+'</span><button class="btn mini" data-act="specEdit" data-k="'+k+'">Другое сырьё</button>';
  else sel=((st==='check'||st==='none')&&e.guess&&S.ings[e.guess]?'<span class="tsub">'+(e.ing?'Предложено: ':'Похоже: ')+'<b>'+esc(S.ings[e.guess].name)+'</b> <button class="btn mini" data-act="specTake" data-edit data-k="'+k+'">Подтвердить</button></span>':'')
    +pickerHtml('specIng','sp:'+e.k,e.ing||'','Сырьё из базы для «'+e.name+'»','Поиск по базе…','new|c1')+btns();
  return'<div class="trow sprow" data-k="'+k+'"><span class="tn">'+esc(e.name)+''+specInDishes(e)+'</span><span class="tsel">'+sel+'</span><span class="tst"><span class="tstat '+SPEC_ST[st][0]+'">'+SPEC_ST[st][1]+'</span></span></div>';
}
/* в каких блюдах сырьё: до трёх — сразу, больше — раскрывающимся списком */
function specInDishes(e){
  var l=(e.ds||[]).slice().sort(function(a,b){return a.localeCompare(b,'ru');});
  if(l.length<=3)return'<small class="c1sub">'+(l.length===1?'в блюде: ':'в блюдах: ')+l.map(esc).join('; ')+'</small>';
  return'<details class="spin"><summary>в блюдах: '+l.length+'</summary><ul>'+l.map(function(n){return'<li>'+esc(n)+'</li>';}).join('')+'</ul></details>';
}
function specDishRow(x){
  var d=S.spec.P.dishes[x.i],st={'new':['ok','Новая карта'],upd:['warn','Обновится (карта без ТТК)'],has:['neutral','Есть ТТК: не меняется'],own:['warn','Отдельная карта'],same:['neutral','Состав совпадает']}[x.st],bs=x.base&&S.recipes[x.base];
  var info=(d.out?fmt(d.out,0)+' г':'выход не указан')+' · сырья: '+d.rows.length+(d.sk.length?' · без массы: '+d.sk.map(function(s){return esc(s.name)+' '+fmt(s.q||0,0)+' '+esc(s.u);}).join(', '):'');
  var dw=specDishWarn(d,x);
  return'<label class="trow spd'+(d.bad?' c1warn':'')+'" data-i="'+x.i+'"><span class="tn"><input type="checkbox" data-act="specSel" data-edit data-i="'+x.i+'"'+(x.sel?' checked':'')+(x.st==='has'||x.st==='same'?' disabled':'')+'> '+esc(d.name)
    +'<small class="c1sub">'+info+'</small>'+(bs?'<small class="c1sub">'+(x.st==='same'?'Как в карте «'+esc(recLabel(bs))+'»: отдельная не нужна':'Сейчас действует «'+esc(recLabel(bs))+'»'+(specNoTtk(bs)?'':' с ТТК: отметьте, если состав здесь другой'))+'</small>':'')+(d.bad?'<small class="warnt">⚠ Проверьте спецификацию: '+esc(d.bad)+'</small>':'')+dw+'</span><span class="tst"><span class="tstat '+st[0]+'">'+st[1]+'</span></span></label>';
}
/* проверки до записи: выход больше 2 кг (рецептура на N порций — явный пересчёт), нетто и выход, номер ТТК у другого блюда, повтор сырья */
function specDishWarn(d,x){
  var w=[];
  if(d.out>ANOM_OUT){var dv=dqDivisor(d.out)||1000;w.push('выход '+fmtOut(d.out)+' на порцию — похоже, на '+dv+' порций <button type="button" class="btn mini" data-act="specDiv" data-edit data-i="'+x.i+'" data-n="'+dv+'">Пересчитать на 1 порцию (÷ '+dv+')</button>');}
  else if(d.out>0&&d.sum>0&&Math.abs(d.sum-d.out)/d.out>DQ_NET_TOL&&!d.bad)w.push('сырья '+fmtOut(d.sum)+' при выходе '+fmtOut(d.out)+': проверьте (вода и бульон в спецификации часто не указаны)');
  var dup=d.rows.filter(function(r){return r.dup>1;});
  if(dup.length)w.push('сырьё повторяется: '+dup.map(function(r){return esc(r.name)+' ×'+r.dup;}).join(', ')+' — строки сложены');
  if(d.num&&!x.ex){
    var core=normKey(ttkCore(d.dish)),other=visIds().filter(function(id){var r=S.recipes[id];return!r.arch&&String(ttkVal(r,'num')||'').trim()===d.num&&normKey(ttkCore(recBase(r)))!==core;});
    if(other.length)w.push('№'+esc(d.num)+' уже у «'+esc(recLabel(S.recipes[other[0]]))+'»'+(other.length>1?' и ещё '+(other.length-1):''));
  }
  return w.length?'<small class="warnt">⚠ '+w.join('; ')+'</small>':'';
}
function specHtml(){
  var t=S.spec;if(!t)return'';
  var P=t.P,es=Object.keys(t.ing).map(function(k){return t.ing[k];}).sort(function(a,b){return a.name.localeCompare(b.name,'ru');});
  var G={none:[],check:[],'new':[],ok:[],skip:[]};es.forEach(function(e){G[specIngSt(e)].push(e);});
  var sheets=[],bySh={};
  t.ds.forEach(function(x){var s=P.dishes[x.i].sheet||'Без листа';if(!bySh[s]){bySh[s]=[];sheets.push(s);}bySh[s].push(x);});
  var nSel=t.ds.filter(function(x){return x.sel;}).length,nBad=P.dishes.filter(function(d){return d.bad;}).length,nLit=P.dishes.filter(function(d){return d.rows.some(function(r){return r.lit;});}).length;
  function iblock(key,title,list,open){
    if(!list.length)return'';
    return'<details class="pgroup"'+(open?' open':'')+'><summary>'+title+' · '+list.length+'</summary><div class="trows">'+list.map(specIngRow).join('')+'</div></details>';
  }
  var h='<section class="card ttk" id="specCard"><h2>Блюда из ресурсной спецификации</h2>'
    +'<p class="hint" style="margin-top:2px">Файл «'+esc(t.file)+'». Из спецификации переносятся выход и сырьё на одну порцию: количество сырья идёт в брутто (по нему считается себестоимость), нетто считается по нормам холодной обработки из базы сырья. Технологии и документа ТТК в спецификации нет: такие карты помечаются «Нет ТТК», файл ТТК можно привязать позже.</p>'
    +'<dl class="kv"><div><dt>Блюд</dt><dd>'+P.dishes.length+'</dd></div><div><dt>Листов</dt><dd>'+sheets.length+'</dd></div><div><dt>Сырья (разного)</dt><dd>'+es.length+'</dd></div>'+(P.d?'<div><dt>Спецификация на дату</dt><dd>'+esc(c1DateRu(P.d))+'</dd></div>':'')+'</dl>';
  var notes=[];
  if(G.none.length)notes.push(['warn','Не найдено в базе сырья: '+G.none.length+'. Выберите сырьё, добавьте как новое или «Не переносить»: иначе строка будет в карте без сырья и без цены.']);
  if(G.check.length)notes.push(['warn','Подтвердите сопоставление: '+G.check.length+'. Пока не подтверждено, строка будет в карте без сырья.']);
  if(nBad)notes.push(['bad','В '+nBad+' блюдах сырья намного больше выхода: похоже на ошибку в самой спецификации (например, килограммы вместо граммов). Эти блюда не отмечены к загрузке: проверьте их в 1С.']);
  if(nLit)notes.push(['warn','В '+nLit+' блюдах есть сырьё в литрах без массы: принято 1 л = 1 кг.']);
  var nHas=t.ds.filter(function(x){return x.st==='has';}).length,nUpd=t.ds.filter(function(x){return x.st==='upd';}).length;
  var nOwn=t.ds.filter(function(x){return x.st==='own';}).length,nSame=t.ds.filter(function(x){return x.st==='same';}).length;
  if(nOwn)notes.push(['warn','Состав отличается от действующей карты: '+nOwn+'. Для '+esc(specWho(t))+' будут отдельные карты с ценой продажи и текстами действующей карты. Блюда с готовой ТТК не отмечены: отметьте нужные сами.']);
  if(nSame)notes.push(['good','Состав совпадает с действующей картой: '+nSame+'. Отдельные карты не нужны.']);
  if(nHas)notes.push(['good','Уже есть с ТТК: '+nHas+'. Их состав не меняется.']);
  if(nUpd)notes.push(['warn','Уже загружены из спецификации раньше (без ТТК): '+nUpd+'. Их состав обновится.']);
  h+=specWhoHtml(t);
  if(t.reg===null)return h+'<div class="btns" style="margin-top:12px"><button class="btn primary" data-act="specApply" data-edit disabled>Загрузить</button><button class="btn" data-act="specCancel">Отмена</button></div></section>';
  if(notes.length)h+='<ul class="warns">'+notes.map(function(n){return'<li class="w-'+n[0]+'">'+n[1]+'</li>';}).join('')+'</ul>';
  h+='<h3 class="h3">Сырьё</h3>'
    +(G.none.length?'<div class="btns" style="margin:6px 0"><button class="btn" data-act="specNewAll" data-edit>＋ Добавить все ненайденные как новое сырьё · '+G.none.length+'</button></div>':'')
    +iblock('none','Не найдено в базе',G.none,true)+iblock('check','Подтвердите соответствие',G.check,true)+iblock('new','Будут добавлены как новое сырьё',G['new'],false)+iblock('ok','Совпали с базой',G.ok,false)+iblock('skip','Не переносить',G.skip,false);
  h+='<h3 class="h3">Блюда</h3>'
    +sheets.map(function(s){
      var l=bySh[s],n=l.filter(function(x){return x.sel;}).length;
      return'<details class="pgroup"'+(t.open[s]?' open':'')+' data-sh="'+esc(s)+'"><summary>'+esc(s)+' · отмечено '+n+' из '+l.length+'</summary><div class="btns" style="margin:4px 0"><button class="btn mini" data-act="specSelAll" data-edit data-sh="'+esc(s)+'" data-on="1">Отметить все</button><button class="btn mini" data-act="specSelAll" data-edit data-sh="'+esc(s)+'" data-on="0">Снять все</button></div><div class="trows">'+l.map(specDishRow).join('')+'</div></details>';
    }).join('')
    +'<label class="chk" style="margin-top:10px"><input type="checkbox" data-act="specCat" data-edit'+(t.cat?' checked':'')+'> Разложить блюда по папкам меню с названиями листов ('+sheets.map(esc).join(', ')+')</label>'
    +'<div class="btns" style="margin-top:12px"><button class="btn primary" data-act="specApply" data-edit'+(nSel?'':' disabled')+'>Загрузить блюд: '+nSel+(specAsk()?' для '+esc(specWho(t)):'')+'</button><button class="btn" data-act="specCancel">Отмена</button></div></section>';
  return h;
}
function specNet(id,g){
  var ig=id?S.ings[id]:null,c=ig&&ig.loss&&ig.loss.cold;
  return(c>0&&c<100)?r1g(g*(1-c/100)):g;
}
function specApply(){
  var t=S.spec;if(!t||t.reg===null)return;
  var P=t.P,made={},nNew=0,nRem=0,nC=0,nU=0,firstId='';
  Object.keys(t.ing).forEach(function(k){
    var e=t.ing[k],st=specIngSt(e);
    if(st==='new'){e.ing=addNewIng(e.name,'Добавлено из ресурсной спецификации 1С: значения КБЖУ не заполнены');made[k]=e.ing;nNew++;}
    else if(st==='ok'&&e.how==='manual'){addAlias(e.ing,e.raw);nRem++;}
  });
  t.ds.forEach(function(x){
    if(!x.sel||x.st==='has'||x.st==='same')return;
    var d=P.dishes[x.i];
    var rows=d.rows.map(function(r){
      var e=t.ing[r.k],st=specIngSt(e),id=(st==='ok'||st==='new')?e.ing:'';
      var o={rid:newId(),ing:id,net:specNet(id,r.g),gross:r.g,share:100,tname:r.name};
      if(st==='skip')o.skip=true;
      return o;
    });
    var old=x.ex?S.recipes[x.ex]:null,rid=old?x.ex:newId(),bs=!old&&x.base?S.recipes[x.base]:null,nm=old?old.name:(bs?(bs.reg?recBase(bs):bs.name):d.name);
    if(!old&&t.pt)nm+=ptTag(t.pt);else if(!old&&t.reg&&nameTaken(nm))nm+=' · '+regionName(t.reg);
    var sp={f:t.file,d:d.from||P.from||'',sh:d.sheet||'',at:Date.now()};
    if(d.sk.length)sp.sk=d.sk.map(function(s){return s.name+' '+fmt(s.q||0,0)+' '+s.u;}).join('; ');
    var nrd={name:nm,output:d.out||0,rows:rows,ref:old?old.ref:{label:'',p:null,f:null,c:null,kcal:null,tol:10},ttk:old&&old.ttk?old.ttk:{},spec:sp};
    if(d.num)nrd.ttk.num=d.num;
    if(old)['sell','qty','aliases','op','cat','arch','reg','pt','pf','ds'].forEach(function(k){if(old[k]!==undefined)nrd[k]=old[k];});
    else{
      if(t.reg)nrd.reg=t.reg;
      if(t.pt)nrd.pt=t.pt;
      if(bs){                                              /* отдельная карта: цена продажи, папка, декларации и тексты — как у действующей; строки-итоги рецептуры относятся к старому составу */
        ['sell','aliases','op','cat','ds','pf'].concat(t.pt?[]:['qty']).forEach(function(k){if(bs[k]!==undefined)nrd[k]=JSON.parse(JSON.stringify(bs[k]));});
        Object.keys(bs.ttk||{}).forEach(function(k){if(nrd.ttk[k]===undefined&&!/^(subs|semi)/.test(k)&&!/^(file|docnum|dupsame)$/.test(k))nrd.ttk[k]=bs.ttk[k];});
      }
    }
    if(t.cat&&d.sheet){var cid=lyCatFor(d.sheet,true);if(cid)nrd.cat=cid;}
    S.recipes[rid]=normRecipe(nrd);queueSave('recipes',rid);
    if(old)nU++;else nC++;
    if(!firstId)firstId=rid;
  });
  if(t.cat)saveMenu();
  migSpecDone(t,nC,nU,nNew);
  var who=specAsk()?' для '+specWho(t):'';
  if(t.reg){if(t.reg!==curRegion())setRegion(t.reg);drSetCurPt(t.pt);}      /* сразу показать загруженное */
  S.spec=null;S.ttkHome='home';S.tab='calc';
  renderAll();
  flash('Загружено блюд: '+(nC+nU)+who+(nU?' (обновлено '+nU+')':'')+(nNew?'. Новое сырьё: '+nNew:'')+(nRem?'. Запомнено названий: '+nRem:'')+'. У этих карт нет ТТК: привяжите файл ТТК, когда он будет');
}
/* плашка в карте: состав из спецификации, документа ТТК нет */
function specStripHtml(r){
  if(!specNoTtk(r))return'';
  var s=r.spec;
  return'<section class="card sendstrip specstrip"><div class="ssl"><span class="tstat warn">Нет ТТК</span><span class="grow">Состав загружен из ресурсной спецификации 1С'+(s.f?' («'+esc(s.f)+'»'+(s.d?', действует с '+esc(c1DateRu(s.d)):'')+')':'')+'. '+(r.ttk&&r.ttk.tech?'Тексты взяты из прежней карты, документа ТТК с этим составом нет.':'Технологии и документа ТТК нет.')+' Брутто взято из спецификации, нетто посчитано по нормам холодной обработки: сверьте с ТТК.'
    +(s.sk?' Без массы, в состав не перенесено: '+esc(s.sk)+'.':'')
    +' Загрузите файл ТТК (.docx), когда он будет готов, в том числе из «ТТК в облаке»: карта найдётся по номеру и названию и обновится.</span>'
    +'<button class="btn" data-act="specTtk" data-edit>Привязать ТТК (.docx)</button></div></section>';
}
function specHomeHtml(){
  var ids=ttkNoIds(),sp=ids.every(function(id){return specNoTtk(S.recipes[id]);});
  if(!ids.length)return'';
  ids.sort(function(a,b){return recLabel(S.recipes[a]).localeCompare(recLabel(S.recipes[b]),'ru');});
  return'<details class="pgroup spnottk" id="specNoTtk"><summary>Нет ТТК: '+ids.length+' '+plural(ids.length,['блюдо','блюда','блюд'])+(sp?' загружено из спецификации':'')+'</summary><p class="hint">Загрузите файл ТТК в карту блюда кнопкой «Привязать ТТК» или откройте ТТК из облака: карта найдётся по номеру.</p><div class="trows">'
    +ids.map(function(id){return'<div class="trow" data-rid="'+esc(id)+'"><span class="tn">'+esc(recLabel(S.recipes[id]))+' '+ttkBadge(id,S.recipes[id])+'</span><button class="btn mini" data-act="specOpen" data-rid="'+esc(id)+'">Открыть</button></div>';}).join('')+'</div></details>';
}
function specClick(act,b){
  var t=S.spec,e,k=b.getAttribute('data-k');
  e=t&&k!=null?t.ing[k]:null;
  switch(act){
    case'pickSpec':$('#specFile').click();return true;
    case'specCancel':S.spec=null;S.ttkHome='home';renderAll();return true;
    case'specApply':specApply();return true;
    case'specNew':if(e){e.ing='';e.add=true;e.skip=false;e.how='new';e.edit=false;renderAll();}return true;
    case'specSkip':if(e){e.ing='';e.add=false;e.skip=true;e.how='skip';e.edit=false;renderAll();}return true;
    case'specEdit':if(e){e.edit=true;e.skip=false;S.focusFk='sp:'+k;renderAll();}return true;
    case'specTake':if(e&&e.guess){e.ing=e.guess;e.how='manual';e.add=false;e.skip=false;e.edit=false;renderAll();}return true;
    case'specNewAll':if(t)Object.keys(t.ing).forEach(function(kk){var x=t.ing[kk];if(specIngSt(x)==='none'){x.add=true;x.how='new';x.edit=false;}});renderAll();return true;
    case'specSelAll':if(t){var sh=b.getAttribute('data-sh'),on=b.getAttribute('data-on')==='1';t.open[sh]=true;t.ds.forEach(function(x){if((t.P.dishes[x.i].sheet||'Без листа')===sh&&x.st!=='has'&&x.st!=='same')x.sel=on;});renderAll();}return true;
    case'specDiv':if(t){var di=Number(b.getAttribute('data-i')),nn=Number(b.getAttribute('data-n'))||1000,dd=t.P.dishes[di];if(dd){dd.out=Math.round(dd.out/nn*10)/10;dd.rows.forEach(function(r){r.g=Math.round(r.g/nn*1000)/1000;});dd.sum=Math.round(dd.rows.reduce(function(a,r){return a+r.g;},0)*10)/10;dd.div=nn;renderAll();flash('Выход и сырьё «'+dd.dish+'» разделены на '+nn+'.');}}return true;
    case'specTtk':S.ttkFor=S.active;$('#ttkFile').click();return true;
    case'specOpen':var id=b.getAttribute('data-rid');if(S.recipes[id]){setActive(id);S.ttkHome=false;S.tab='calc';renderAll();window.scrollTo(0,0);}return true;
  }
  return false;
}
function specChange(act,el){
  var t=S.spec;
  if(act==='specSel'&&t){var x=t.ds[Number(el.getAttribute('data-i'))];if(x){x.sel=el.checked;var dt=el.closest('details');if(dt)t.open[dt.getAttribute('data-sh')]=true;renderAll();}return true;}
  if(act==='specReg'&&t){if(el.value!=='-'){t.reg=el.value&&regKnown(el.value)?el.value:'';t.pt='';specScope(t);renderAll();}return true;}
  if(act==='specPt'&&t){t.pt=el.value&&drPt(el.value)?el.value:'';specScope(t);renderAll();return true;}
  if(act==='specCat'&&t){t.cat=el.checked;return true;}
  return false;
}
/* выбор сырья в поле с поиском */
function specPick(inp,v){
  var t=S.spec,k=String(inp.getAttribute('data-fk')||'').slice(3),e=t&&t.ing[k];
  if(!e)return false;
  if(v==='__skip__'){e.ing='';e.add=false;e.skip=true;e.how='skip';}
  else if(v==='__new__'){e.ing='';e.add=true;e.skip=false;e.how='new';}
  else{e.ing=v;e.add=false;e.skip=false;e.how=v?'manual':'none';}
  e.edit=false;S.focusFk='sp:'+k;renderAll();
  return true;
}
try{window.kbzhuSpec={parse:specParse,start:specStart,S:S,apply:specApply,ingSt:specIngSt,vis:function(){return visIds();},bulk:bulkScan,bulkGo:function(){bulkApply(bulkInto(S.sy.bulk.plan).length>0);},bulkNew:function(){bulkApply();},st:function(id){return ttkState(id);},xls:function(){return menuXlsxTable();},prn:function(id){TV.id=id;TV.rec=null;return tvPrintHtml(S.recipes[id],1);},files:function(){return syFilesLoad(true,true);},pull:function(){return upPoll(true);},pub:function(){return sySend(true);},open:function(id){setActive(id);S.ttkHome=false;S.tab='calc';renderAll();},fstate:function(f){SY_MX=null;return syFMenuState(f);},fsum:function(){SY_MX=null;var d=document.createElement('div');d.innerHTML=syFMenuSum(syFiles());SY_MX=null;return d.textContent;},flist:function(){return syFiles();},dq:function(){return dqScan();},dirty:function(id){var d=syDirtyFor('rec',id);return d?{st:d.state,sent:syIsSent(d)}:null;},msgs:function(){return S.sy.msg;},fopen:function(fid,rid){S.ttkFor=rid;syFileOpen(fid);},reg:function(g){setRegion(g);},dupKey:function(id){return dupKey(S.recipes[id]);},dup:function(ids,on){dupSet(ids,on);},dupNums:function(){return migDupNums();},dupDone:function(){return migDupDone();},model:function(id){return ttkModel(S.recipes[id]);}};}catch(e){}      /* для проверок */
