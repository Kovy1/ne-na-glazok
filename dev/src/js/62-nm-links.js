/* ---------- Этап 4: номенклатуры 1С — связь с сырьём только точная или решённая человеком ----------
   Автоматически позиция 1С связывается с сырьём только по точному полному названию, сохранённому синониму или ранее подтверждённой связи.
   Похожесть названия, общее слово, цена, поставщик или номер строки связи не создают: такие позиции идут в «Требуют решения».
   Несколько разных позиций 1С (название или единица) на одно сырьё без решения не загружаются и не усредняются.
   Решения («Это одно и то же», «Это разные позиции», «Создать отдельное сырьё», «Отвязать», подтверждение) и их журнал
   хранятся в localStorage kbzhu:nmlk, только на этом устройстве. Сохранённые загрузки цен и общая база решениями не переписываются:
   история не пересчитывается задним числом, цены не усредняются. */
var NM_LS='kbzhu:nmlk';
var NM_ST={same:'«Это одно и то же»',link:'связь подтверждена',own:'отдельное сырьё',sep:'«Это разные позиции»: без связи',off:'отвязано: без связи'};
var NM_ACT={same:'Это одно и то же',link:'Связь подтверждена',own:'Создано отдельное сырьё',sep:'Это разные позиции',off:'Отвязано',later:'Не сейчас',massNew:'Массово: новое сырьё',relink:'Перепривязано',undo:'Решение снято'};
function nmDb(){
  if(typeof q5Sh==='function'&&q5Sh()){      /* v102.1: общая база — решения из записей листа «Решения по ценам» */
    q5sDb();var sk=q5sDb.k+'|'+q5sDb.ver;
    if(nmDb.v&&nmDb.sk===sk)return nmDb.v;
    var V=nmShView();nmDb.v=V.d;nmDb.base=V.base;nmDb.sk=sk;nmDb.raw=null;return nmDb.v;
  }
  nmDb.sk='';nmDb.base=null;
  var raw=lsGet(NM_LS)||'';
  if(nmDb.v&&nmDb.raw===raw)return nmDb.v;
  var d;try{d=JSON.parse(raw||'{}')||{};}catch(e){d={};}
  if(!d.l||typeof d.l!=='object')d.l={};
  if(!Array.isArray(d.log))d.log=[];
  nmDb.raw=raw;nmDb.v=d;return d;
}
function nmSave(){if(typeof q5Sh==='function'&&q5Sh()){q5Flush(null);return;}var d=nmDb();if(d.log.length>2000)d.log.length=2000;var s=JSON.stringify(d);if(lsSet(NM_LS,s)){nmDb.raw=s;}else flash('Решение не сохранилось: память браузера заполнена');}
function nmWho(){var w='';try{w=fcWho();}catch(e){}return w||'пользователь этого устройства';}
function nmUnit(u){return C1_UNIT_NAME[u]||(u||'');}
function nmUnitOk(e,u){return!e.u||!u||e.u.split(',').indexOf(u)>-1;}
function nmGet(nm){return nmDb().l[normKey(nm)]||null;}
/* решение по названию 1С: {ing, how:'conf'|'unit'|'off', e} или null — решения нет */
function nmResolve(nm,u){
  var e=nmGet(nm);if(!e)return null;
  if(e.s==='off'||e.s==='sep')return{ing:'',how:'off',e:e};
  if(!e.ing||!S.ings[e.ing])return null;
  if(!nmUnitOk(e,u))return{ing:e.ing,how:'unit',e:e};      /* решение принято для другой единицы: связь не переносится */
  return{ing:e.ing,how:'conf',e:e};
}
/* записать решение для списка позиций [{nm,u}] и строку журнала; s='' — снять решение */
function nmSet(list,s,ing,why,act,extra){
  var d=nmDb(),at=Date.now(),by=nmWho(),names=list.map(function(x){return String(x.nm||'').slice(0,200);});
  var seen={},prev={};
  list.forEach(function(x){
    var k=normKey(x.nm);if(!k)return;
    if(!prev.hasOwnProperty(k))prev[k]=d.l[k]?JSON.parse(JSON.stringify(d.l[k])):null;      /* v102: прежнее решение — для «Отменить решение» */
    if(!s){delete d.l[k];return;}
    if(seen[k]){var e0=d.l[k];if(e0.u&&x.u&&e0.u.split(',').indexOf(x.u)<0)e0.u+=','+x.u;else if(!x.u)e0.u='';return;}      /* одно название в разных единицах: решение на все эти единицы */
    seen[k]=1;
    d.l[k]={s:s,ing:ing||'',nm:String(x.nm).slice(0,200),u:x.u||'',by:by,at:at,why:String(why||'').slice(0,300),grp:names.slice(0,12)};
  });
  var lg={at:at,by:by,act:act||s,names:names.slice(0,40),n:list.length,ing:ing||'',ingNm:(ing&&S.ings[ing])?S.ings[ing].name:'',why:String(why||'').slice(0,300)};
  if(extra)Object.keys(extra).forEach(function(k){lg[k]=extra[k];});
  if(list.length)lg.prev=prev;
  d.log.unshift(lg);
  nmSave();
}
function nmLog(act,extra){nmSet([],'',null,extra&&extra.why,act,extra);}

/* ---- признаки, которые делают товар другим ---- */
function nmLow(s){return String(s||'').toLowerCase().replace(/ё/g,'е');}
var NM_B='(?:^|[\\s(,.;"«-])';
function nmRe(src){return new RegExp(NM_B+'(?:'+src+')');}
var NM_A=[
  ['proc','обработка (очищенный / неочищенный)',function(s){return nmRe('н\\/очищ|неочищ|не очищ').test(s)?'неочищенный':(nmRe('очищ').test(s)?'очищенный':'');}],
  ['state','состояние (свежий / замороженный)',function(s){
    if(nmRe('с\\/м(?![а-я])|зам(?![а-я])|заморож|свежеморож|мороже').test(s))return'замороженный';
    if(nmRe('охл(?![а-я])|охлажд').test(s))return'охлаждённый';
    if(nmRe('сол(?![а-я])|солен|слабосол|сл\\/с(?![а-я])|марин|кваш').test(s))return'солёный / маринованный';
    if(nmRe('конс(?![а-я])|консерв').test(s))return'консервированный';
    if(nmRe('копч|в\\/к(?![а-я])|с\\/к(?![а-я])').test(s))return'копчёный';
    if(nmRe('сух(?![а-я])|сушен|вялен').test(s))return'сушёный';
    if(nmRe('свеж').test(s))return'свежий';
    return'';}],
  ['pack','вес / фасовка',function(s){return nmRe('вес(?![а-я])|весов').test(s)?'вес':(nmRe('фас(?![а-я])|фасов').test(s)?'фасовка':'');}],
  ['fat','жирность',function(s){var p=c1Pcts(s);return p.length?p.map(function(x){return fmt(x,x%1?1:0);}).join(' / ')+' %':'';}],
  ['grade','сорт / сортность',function(s){
    var r=[],m;
    if(nmRe('в\\/с(?![а-я])|высш[а-я]*\\s+сорт').test(s))r.push('высший сорт');
    m=new RegExp(NM_B+'([1-3])\\s*(?:-?й\\s*)?сорт').exec(s);if(m)r.push(m[1]+' сорт');
    m=new RegExp(NM_B+'(красн|зелен|желт|оранжев|фиолетов|бел|черн|розов)(?:ый|ая|ое|ые|ой|ий)?(?![а-я])').exec(s);if(m)r.push(m[1]+'ый');
    return r.join(', ');}],
  ['tare','упаковка',function(s){
    var re=/(?:^|[\s(,.;"«-])(ж\/б|ст\/б|ст\/бан|пл\/бут|пл\/ведро|пл\/бан|пл\/ст|пл\/уп|в\/у|пэт|пач|пак|кор|дой-?пак|ведро|бут|бан|туба|лоток|п\/п|ящ)(?![а-я])/g,m,o={};
    while((m=re.exec(s)))o[m[1]]=1;
    return Object.keys(o).sort().join(', ');}],
  ['mass','масса упаковки',function(s){var g=c1Mass(s);return g>0?fmt(g,g%1?1:0)+' г':'';}]
];
function nmAttrs(nm,u){var s=nmLow(nm),o={};NM_A.forEach(function(a){o[a[0]]=a[2](s);});o.unit=u?nmUnit(u):'';return o;}
function nmLabel(k){if(k==='unit')return'единица измерения';for(var i=0;i<NM_A.length;i++)if(NM_A[i][0]===k)return NM_A[i][1];return k;}
/* совпавшие и различающиеся признаки двух названий */
function nmDiff(a,b){
  var same=[],diff=[];
  NM_A.map(function(x){return x[0];}).concat(['unit']).forEach(function(k){
    var va=a[k]||'',vb=b[k]||'';
    if(!va&&!vb)return;
    if(va===vb)same.push(nmLabel(k)+': '+va);
    else diff.push(nmLabel(k)+': '+(va||'не указано')+' ≠ '+(vb||'не указано'));
  });
  return{same:same,diff:diff};
}
/* v101.1: признаки, по которым позиция 1С (a) не подходит к сырью (b): сорт, состояние, жирность, обработка, вес/фасовка, упаковка.
   Различие — если признак указан в названии сырья, а у позиции 1С он другой или не указан (сыр вес → сыр 50 %; зелёный → красный).
   Не указан у сырья — сырьё общее, различия нет. Обычные значения «свежий», «неочищенный», «вес» у сырья не требуют пометки в 1С.
   Связь по синониму или похожести с различием сама не действует: в расчёт — только после подтверждения человеком. */
var NM_CF=['grade','state','fat','proc','pack','tare'],NM_DEF={state:'свежий',proc:'неочищенный',pack:'вес'};
function nmConflict(a,b){
  var c=nmConflict.c||(nmConflict.c={n:0,v:{}}),key=a+'\u0001'+b;
  if(c.v[key])return c.v[key];
  var A=nmAttrs(a,''),B=nmAttrs(b,''),out=[];
  NM_A.forEach(function(x){
    var k=x[0];if(NM_CF.indexOf(k)<0||!B[k]||A[k]===B[k])return;
    if(!A[k]&&NM_DEF[k]===B[k])return;
    out.push(x[1]+': '+(A[k]||'не указано')+' ≠ '+B[k]);
  });
  if(++c.n>4000){c.n=0;c.v={};}
  return c.v[key]=out;
}
/* почему группа смешанная: разные названия, единицы, фасовка, жирность, сорта и т. д. */
function nmWhyMix(ps){
  var out=[],nk={},uk={};
  ps.forEach(function(p){nk[normKey(p.nm)]=1;if(p.u)uk[p.u]=1;});
  if(Object.keys(nk).length>1)out.push('разные названия');
  if(Object.keys(uk).length>1)out.push('разные единицы: '+Object.keys(uk).map(nmUnit).join(', '));
  NM_A.forEach(function(a){
    var v={};ps.forEach(function(p){v[(p.attrs||nmAttrs(p.nm,p.u))[a[0]]||'не указано']=1;});
    var ks=Object.keys(v);if(ks.length>1)out.push(a[1]+': '+ks.join(' / '));
  });
  return out;
}

/* ---- позиции 1С в сохранённой истории цен региона ---- */
function nmPosName(it,l){
  var pn=it.pn||[];
  if(pn.length>1)return(l[4]!==undefined&&pn[l[4]]!==undefined)?pn[l[4]]:null;
  return pn.length===1?pn[0]:String(it.nm||'').replace(/\s\(\+\d+\)$/,'');
}
function nmPosUnit(it,l){var pu=it.pu||[];if(pu.length>1)return(l[4]!==undefined&&pu[l[4]])?pu[l[4]]:'';return pu.length===1?pu[0]:'';}
function nmPos(g){
  var bs=phList(S.cfg,g),sig=g+'|'+bs.map(function(b){return phId(b.region,b.from,b.to,b.obj)+':'+(b.at||0)+':'+b.it.length;}).join(',');
  if(nmPos.c&&nmPos.c.sig===sig)return nmPos.c.v;
  var by={},order=[];
  bs.forEach(function(b){
    b.it.forEach(function(it){
      it.ln.forEach(function(l){
        var nm=nmPosName(it,l),unk=nm===null;
        if(unk)nm=String(it.nm||'').replace(/\s\(\+\d+\)$/,'');
        var u=nmPosUnit(it,l),k=it.ing+'\u0001'+normKey(nm)+(unk?'\u0001?':'');
        var p=by[k];
        if(!p){p=by[k]={ing:it.ing,nm:nm,k:normKey(nm),unk:unk,u:u,ln:[],sup:{},objs:{},at:b.at||0,file:b.file||'',bl:phLabel(b),kg:0,rub:0,d1:'',d2:'',pmin:null,pmax:null};order.push(k);}
        if(u&&!p.u)p.u=u;
        var sup=(l[1]>=0&&b.sup[l[1]])||'без поставщика',s=l[2]*l[3];
        p.ln.push({d:l[0],sup:sup,pk:l[2],kg:l[3],s:s,obj:phObjOf(b),bl:phLabel(b),bid:phId(b.region,b.from,b.to,b.obj)});
        p.sup[sup]=1;p.objs[phObjOf(b)||'без объекта']=1;p.kg+=l[3];p.rub+=s;
        if(!p.d1||l[0]<p.d1)p.d1=l[0];if(!p.d2||l[0]>p.d2)p.d2=l[0];
        if(p.pmin===null||l[2]<p.pmin)p.pmin=l[2];if(p.pmax===null||l[2]>p.pmax)p.pmax=l[2];
        if((b.at||0)&&(b.at<p.at||!p.at)){p.at=b.at;p.file=b.file||'';p.bl=phLabel(b);}
      });
    });
  });
  var v=order.map(function(k){var p=by[k];p.at0=p.at;p.attrs=nmAttrs(p.nm,p.u);return p;});
  nmPos.c={sig:sig,v:v};
  return v;
}
/* текущая связь позиции истории: решение человека, точное название или синоним, иначе связь из загрузки без подтверждения */
function nmPosLink(p){
  var r=nmResolve(p.nm,p.u),ing=S.ings[p.ing];
  if(r&&r.how==='off')return{ing:'',how:'off',e:r.e};
  if(r)return{ing:r.ing,how:'conf',e:r.e};
  if(ing&&normKey(ing.name)===p.k)return{ing:p.ing,how:'exact'};
  if(ing&&((ing.aliases||[]).indexOf(p.k)>-1||(ing.aliases||[]).indexOf(normKey(c1Clean(p.nm)))>-1))return nmConflict(p.nm,ing.name).length?{ing:p.ing,how:'hist',cf:nmConflict(p.nm,ing.name),al:true}:{ing:p.ing,how:'alias'};
  var cf=ing?nmConflict(p.nm,ing.name):[];
  return cf.length?{ing:p.ing,how:'hist',cf:cf}:{ing:p.ing,how:'hist'};
}
/* группы: сырьё, к которому в истории отнесено несколько разных позиций 1С */
function nmGroups(g){
  var P=nmPos(g||curRegion()),by={},ord=[];
  P.forEach(function(p){if(!S.ings[p.ing])return;if(!by[p.ing]){by[p.ing]=[];ord.push(p.ing);}by[p.ing].push(p);});
  return ord.filter(function(id){
    var ks={};by[id].forEach(function(p){ks[p.k+'|'+(p.u||'')]=1;});return Object.keys(ks).length>1;
  }).map(function(id){
    var ps=by[id];ps.forEach(function(p){p.lk=nmPosLink(p);});
    var still=ps.filter(function(p){return p.lk.ing===id;});
    var same=still.length>1&&still.every(function(p){return p.lk.how==='conf'&&p.lk.e.s==='same';});
    var st=still.length<=1?'split':(same?'same':'open');
    var rub=0,n=0;ps.forEach(function(p){rub+=p.rub;n+=p.ln.length;});
    return{ing:id,ps:ps,st:st,why:nmWhyMix(ps),rub:rub,n:n};
  }).sort(function(a,b){return(a.st==='open'?0:1)-(b.st==='open'?0:1)||b.rub-a.rub;});
}
/* ранее созданные связи без подтверждения: название 1С не совпадает с названием сырья (по похожести при прежних загрузках) */
function nmAutoLinks(g){
  var mixed={};nmGroups(g).forEach(function(gr){if(gr.st==='open')mixed[gr.ing]=1;});
  return nmPos(g||curRegion()).filter(function(p){
    if(!S.ings[p.ing]||mixed[p.ing])return false;
    var lk=nmPosLink(p);p.lk=lk;
    return lk.how==='hist'||lk.how==='alias';
  });
}
/* покрытие: связано / требует решения / без связи — по позициям и рублям */
function nmCoverAdd(C,cat,key,rub){var c=C[cat];if(!c.k[key]){c.k[key]=1;c.pos++;}c.rub+=rub;}
function nmCoverNew(){return{ok:{pos:0,rub:0,k:{}},need:{pos:0,rub:0,k:{}},cf:{pos:0,rub:0,k:{}},none:{pos:0,rub:0,k:{}}};}
function nmCoverHtml(C,title,note){
  var all=C.ok.rub+C.need.rub+C.cf.rub+C.none.rub,pc=function(v){return all>0?' · '+fmt(v/all*100,1)+' %':'';};
  return'<div class="nmcov" id="nmCov"><h3 class="h3">'+esc(title)+'</h3><dl class="kv">'
    +'<div><dt>Связано</dt><dd><b>'+C.ok.pos+'</b> поз. · <b>'+money(C.ok.rub)+'</b> ₽'+pc(C.ok.rub)+'</dd></div>'
    +'<div><dt>Требует решения</dt><dd><b>'+C.need.pos+'</b> поз. · <b>'+money(C.need.rub)+'</b> ₽'+pc(C.need.rub)+'</dd></div>'
    +'<div><dt>Признаки различаются — не в расчёте до подтверждения</dt><dd><b>'+C.cf.pos+'</b> поз. · <b>'+money(C.cf.rub)+'</b> ₽'+pc(C.cf.rub)+'</dd></div>'
    +'<div><dt>Без связи</dt><dd><b>'+C.none.pos+'</b> поз. · <b>'+money(C.none.rub)+'</b> ₽'+pc(C.none.rub)+'</dd></div></dl>'
    +'<p class="hint">'+note+'</p></div>';
}
/* покрытие загружаемой выгрузки 1С по статусам строк */
function nmC1Cover(t,rows){
  var C=nmCoverNew();
  rows.forEach(function(r,i){
    var it=t.parsed.items[i],rub=0;it.lines.forEach(function(l){rub+=(l.p||0)*(l.q||0);});
    if(!it.lines.length)return;
    var x=t.items[i],cat=(r.st==='check'&&x.cf&&x.cf.length)?'cf':(r.st==='check'||r.st==='mix')?'need':((r.st==='none'||r.st==='skip'||r.st==='empty')?'none':'ok');
    nmCoverAdd(C,cat,i,rub);
  });
  return C;
}
/* покрытие истории за последний период региона */
function nmHistCover(g){
  var bs=phList(S.cfg,g),C=nmCoverNew();if(!bs.length)return null;
  var last=bs[bs.length-1],key=phKey(last),mixed={};
  nmGroups(g).forEach(function(gr){if(gr.st==='open')mixed[gr.ing]=1;});
  bs.filter(function(b){return phKey(b)===key;}).forEach(function(b){
    b.it.forEach(function(it){
      it.ln.forEach(function(l){
        var nm=nmPosName(it,l);if(nm===null)nm=it.nm;
        var lk=nmPosLink({ing:it.ing,nm:nm,k:normKey(nm),u:nmPosUnit(it,l)}),cat;
        if(!lk.ing)cat='none';else if(mixed[it.ing]&&lk.ing===it.ing&&!(lk.how==='conf'&&lk.e.s==='same'))cat='need';else if(lk.how==='hist')cat=lk.cf?'cf':'need';else cat='ok';
        nmCoverAdd(C,cat,it.ing+'|'+normKey(nm),l[2]*l[3]);
      });
    });
  });
  C.label=phLabel(last);
  return C;
}

/* ---- экран «Смешанные номенклатуры» (Цены → вид «Смешанные номенклатуры») ---- */
function nmS(){return S.nm||(S.nm={ask:'',why:'',alias:false,log:false});}
function nmCountOpen(){try{return nmGroups(curRegion()).filter(function(g){return g.st==='open';}).length;}catch(e){return 0;}}
function nmPosRowHtml(p,gid,canAct){
  var lk=p.lk||nmPosLink(p),st;
  if(lk.how==='off')st='<span class="tstat neutral">'+esc(NM_ST[lk.e.s])+'</span>';
  else if(lk.how==='conf')st='<span class="tstat ok">'+esc(NM_ST[lk.e.s]||'подтверждено')+(lk.ing!==p.ing&&S.ings[lk.ing]?': «'+esc(S.ings[lk.ing].name)+'»':'')+'</span>';
  else if(lk.how==='exact')st='<span class="tstat ok">точное название</span>';
  else if(lk.how==='alias')st='<span class="tstat warn">сохранённый синоним</span>';
  else if(lk.cf)st='<span class="tstat bad">признаки различаются: не в расчёте до подтверждения</span><small class="warnt">'+esc(lk.cf.join('; '))+'</small>';
  else st='<span class="tstat warn">из загрузки, не подтверждено</span>';
  var who=lk.e?'решение: '+lk.e.by+', '+pfDate(lk.e.at)+(lk.e.why?' · причина: '+lk.e.why:''):'связь создана загрузкой цен «'+(p.file||'файл не указан')+'» '+(p.at0?pfDate(p.at0):'')+' ('+p.bl+'); кто загрузил — в загрузке не записано';
  var sups=Object.keys(p.sup);
  return'<div class="nmpos" data-k="'+esc(p.k)+'">'
    +'<div class="nmpn"><b>'+esc(p.nm)+'</b>'+(p.unk?' <small class="warnt">какая из позиций дала строки, в старой загрузке не сохранено</small>':'')
    +'<small>'+(p.u?'единица в 1С: '+esc(nmUnit(p.u)):'единица в 1С: нет в файле (в загрузке цен хранится пересчёт в кг)')+'</small></div>'
    +'<div class="nmpd"><span>строк: <b>'+p.ln.length+'</b></span><span>'+esc(fcIsoRu(p.d1))+(p.d2!==p.d1?' – '+esc(fcIsoRu(p.d2)):'')+'</span><span>'+fmt(p.kg,2)+' кг</span><span>'+money(p.pmin)+(p.pmax!==p.pmin?'–'+money(p.pmax):'')+' ₽/кг</span><span><b>'+money(p.rub)+'</b> ₽</span></div>'
    +'<div class="nmps"><small>Поставщики: '+esc(sups.slice(0,4).join(', '))+(sups.length>4?' и ещё '+(sups.length-4):'')+'</small></div>'
    +'<div class="nmpst">'+st+'<small class="muted">'+esc(who)+'</small></div>'
    +(canAct?'<div class="btns nmpb"><button class="btn mini" data-act="nmOwn" data-edit data-g="'+esc(gid)+'" data-k="'+esc(p.k)+'" title="Добавить в базу сырьё с названием из 1С и связать позицию с ним">Создать отдельное сырьё</button>'
      +(lk.ing?'<button class="btn mini" data-act="nmOffOne" data-edit data-g="'+esc(gid)+'" data-k="'+esc(p.k)+'">Отвязать</button>':'<button class="btn mini" data-act="nmUndo" data-edit data-k="'+esc(p.k)+'">Вернуть связь из загрузки</button>')
      +'<span class="nmre"><small>Связать с:</small>'+pickerHtml('nmIng','nmg:'+p.k,'','Сырьё для «'+p.nm+'»','Поиск по базе…','')+'</span></div>':'')
    +'</div>';
}
function nmAskHtml(gr){
  var A=nmS(),ing=S.ings[gr.ing],act=gr.ps.filter(function(p){return p.lk.ing===gr.ing||!p.lk.ing;});
  return'<div class="nmask" id="nmAsk" role="group" aria-label="Подтверждение"><p><b>Подтвердите:</b> позиции 1С '+act.map(function(p){return'«'+esc(p.nm)+'»';}).join(', ')+' — одно и то же сырьё «'+esc(ing.name)+'».</p>'
    +(gr.why.length?'<p class="warnt">Различия: '+esc(gr.why.join('; '))+'.</p>':'')
    +'<p class="hint">Цены и история не пересчитываются и не усредняются задним числом: связь получит отметку «Это одно и то же» с вашим именем, временем и причиной. В следующих загрузках эти позиции будут относиться к «'+esc(ing.name)+'».</p>'
    +'<label class="field"><span class="lbl">Причина (обязательно)</span><textarea rows="2" maxlength="300" data-act="nmWhy" data-fk="nmwhy" aria-label="Причина решения">'+esc(A.why||'')+'</textarea></label>'
    +'<div class="btns" style="margin-top:8px"><button class="btn primary" data-act="nmSameGo" data-edit data-g="'+esc(gr.ing)+'">Подтвердить: это одно и то же</button><button class="btn" data-act="nmAskX">Отмена</button></div></div>';
}
function nmGroupHtml(gr){
  var A=nmS(),ing=S.ings[gr.ing],edit=!uiRO(),stt={open:['bad','Требует решения'],same:['ok','Подтверждено: одно и то же'],split:['neutral','Разделено']}[gr.st];
  var h='<section class="card nmgrp'+(gr.st==='open'?' open':'')+'" data-g="'+esc(gr.ing)+'"><div class="nmgh"><h3 class="h3">«'+esc(ing.name)+'» ← '+gr.ps.length+' поз. 1С</h3><span class="tstat '+stt[0]+'">'+stt[1]+'</span></div>'
    +'<p class="nmwhy"><b>Почему смешанная:</b> '+esc(gr.why.join('; ')||'разные позиции 1С')+'.</p>'
    +'<p class="hint">Строк: '+gr.n+' · '+money(gr.rub)+' ₽. '+(gr.st==='open'?'Текущая связь с сырьём «'+esc(ing.name)+'» создана загрузкой цен; пока решения нет, эти строки не попадают в расчёт фудкоста по сырью, а в новых загрузках позиции не склеиваются.':'Решение принято (статус и автор — у каждой позиции). Сохранённые загрузки и цены в базе задним числом не пересчитываются.')+'</p>'
    +gr.ps.map(function(p){return nmPosRowHtml(p,gr.ing,edit);}).join('');
  if(A.ask===gr.ing)h+=nmAskHtml(gr);
  else if(edit)h+='<div class="btns nmgb"><button class="btn" data-act="nmSame" data-edit data-g="'+esc(gr.ing)+'">Это одно и то же…</button><button class="btn" data-act="nmSep" data-edit data-g="'+esc(gr.ing)+'">Это разные позиции</button><button class="btn" data-act="nmOffAll" data-edit data-g="'+esc(gr.ing)+'">Отвязать</button>'
    +(gr.st==='open'?'<button class="btn" data-act="nmLater" data-edit data-g="'+esc(gr.ing)+'">Не сейчас</button>':'')+'<button class="btn mini" data-act="pBuy" data-id="'+esc(gr.ing)+'">Связи с 1С</button></div>';
  return h+'</section>';
}
function nmAutoHtml(g){
  var A=nmS(),L=nmAutoLinks(g),sim=L.filter(function(p){return p.lk.how==='hist';}),al=L.filter(function(p){return p.lk.how==='alias';}),show=A.alias?L:sim,edit=!uiRO();
  var h='<section class="card nmauto" id="nmAuto"><h2>Ранее созданные связи без подтверждения · '+sim.length+'</h2>'
    +'<p class="hint">Связи из прежних загрузок, где название 1С не совпадает с названием сырья: их могли создать автоматически по похожести. Ничего не удаляется само: проверьте и подтвердите, отвяжите или перепривяжите вручную.</p>'
    +(al.length?'<label class="trem"><input type="checkbox" data-act="nmAlias"'+(A.alias?' checked':'')+'> показать и связи по сохранённым синонимам · '+al.length+' (синоним мог быть сохранён при загрузке автоматически)</label>':'');
  if(!show.length)return h+'<p class="muted">Таких связей нет.</p></section>';
  h+=show.map(function(p){
    var ing=S.ings[p.ing],df=nmDiff(p.attrs,nmAttrs(ing.name,''));
    return'<div class="nmpos nmal" data-k="'+esc(p.k)+'"><div class="nmpn"><b>'+esc(p.nm)+'</b> → <b>'+esc(ing.name)+'</b><small>'+(p.lk.how==='alias'?'по сохранённому синониму':(p.lk.cf?(p.lk.al?'синоним сохранён':'синоним не сохранён, связь из загрузки')+', но признаки различаются: '+esc(p.lk.cf.join('; '))+' — <b class="warnt">не в расчёте до подтверждения</b>':'синоним не сохранён: связь создана при загрузке'))+' · создана '+(p.at0?esc(pfDate(p.at0)):'—')+', загрузка «'+esc(p.file||'файл не указан')+'» ('+esc(p.bl)+') · строк: '+p.ln.length+' · '+money(p.rub)+' ₽</small></div>'
      +'<div class="nmdf"><small><b>Совпадает:</b> '+esc(df.same.join('; ')||'—')+'</small><small><b>Различается:</b> '+esc(df.diff.join('; ')||'по признакам различий нет, отличаются слова названия')+'</small></div>'
      +(edit?'<div class="btns nmpb"><button class="btn mini" data-act="nmOk" data-edit data-k="'+esc(p.k)+'" data-g="'+esc(p.ing)+'">Подтвердить связь</button><button class="btn mini" data-act="nmOffOne" data-edit data-g="'+esc(p.ing)+'" data-k="'+esc(p.k)+'">Отвязать</button>'
        +'<span class="nmre"><small>Перепривязать:</small>'+pickerHtml('nmIng','nmr:'+p.k,'','Другое сырьё для «'+p.nm+'»','Поиск по базе…','')+'</span></div>':'')+'</div>';
  }).join('');
  return h+'</section>';
}
function nmLogHtml(){
  var d=nmDb(),L=d.log.slice(0,60);
  if(!d.log.length)return'';
  return'<details class="pgroup nmlog" id="nmLog"'+(nmS().log?' open':'')+'><summary>Журнал решений · '+d.log.length+'</summary><ul class="fcsrc">'
    +L.map(function(x){return'<li>'+esc(pfDate(x.at))+' · '+esc(x.by)+' · <b>'+esc(NM_ACT[x.act]||x.act)+'</b>'+(x.names&&x.names.length?': '+esc(x.names.slice(0,6).join('; '))+(x.names.length>6?' и др.':''):'')+(x.ingNm?' → «'+esc(x.ingNm)+'»':'')+(x.n2?' · строк: '+x.n2:'')+(x.rub?' · '+esc(money(x.rub))+' ₽':'')+(x.why?' · причина: '+esc(x.why):'')+'</li>';}).join('')+'</ul></details>';
}
function nmViewHtml(){
  var g=curRegion(),G=nmGroups(g),open=G.filter(function(x){return x.st==='open';}),done=G.filter(function(x){return x.st!=='open';}),C=nmHistCover(g);
  var h='<section class="card nmhead" id="nmView"><h2>Смешанные номенклатуры</h2><p class="hint">Сырьё, к которому в загрузках цен 1С отнесено несколько разных позиций (название, единица, фасовка, жирность, сорт). Без вашего решения такие позиции не склеиваются и их цены не усредняются. Решения хранятся на этом устройстве; общая база и сохранённые загрузки не меняются.</p>';
  h+=C?nmCoverHtml(C,'Покрытие закупок за '+C.label,'Позиция без связи в себестоимость и фудкост не попадает; расчёт не блокируется — остальное считается, покрытие показано здесь.'):'<p class="muted">Загрузок цен 1С в регионе «'+esc(regionName(g))+'» пока нет.</p>';
  h+=(typeof q5StatusHtml==='function'?q5StatusHtml()+q5MigBanner():'')+'</section>';
  h+=open.length?'<h3 class="h3 nmsub">Требуют решения · '+open.length+'</h3>'+open.map(nmGroupHtml).join(''):'<p class="muted nmsub">Смешанных номенклатур, требующих решения, нет.</p>';
  if(done.length)h+='<details class="pgroup"><summary>Решённые · '+done.length+'</summary>'+done.map(nmGroupHtml).join('')+'</details>';
  return h+nmAutoHtml(g)+nmLogHtml();
}
/* «Связи с 1С» в карточке сырья (карточка «Закупки» в «Ценах»): все названия, единицы, история цен, статус, автор решения */
function nmIngLinksHtml(id){
  var g=curRegion(),ps=nmPos(g).filter(function(p){return p.ing===id;}),d=nmDb(),own=[];
  Object.keys(d.l).forEach(function(k){var e=d.l[k];if(e.ing===id&&!ps.some(function(p){return p.k===k;}))own.push(e);});
  if(!ps.length&&!own.length)return'';
  var unc=ps.filter(function(p){var l=nmPosLink(p);return l.how==='hist'||l.how==='alias';}),ucf=unc.filter(function(p){return nmPosLink(p).cf;});
  var h='<details class="pgroup nmlinks" id="nmLinks" open><summary>Связи с 1С · '+(ps.length+own.length)+'</summary><div class="nmlist">'
    +(unc.length?'<p class="hint nmunc"><b>Ранее созданные связи без подтверждения: '+unc.length+'</b>'+(ucf.length?' · признаки различаются, не в расчёте: '+ucf.length:'')+'. Подтвердите, отвяжите или перепривяжите вручную.</p>':'');
  h+=ps.map(function(p){
    p.lk=nmPosLink(p);var lk=p.lk,stt=lk.how==='off'?NM_ST[lk.e.s]:(lk.how==='conf'?NM_ST[lk.e.s]+(lk.ing!==id&&S.ings[lk.ing]?' → «'+S.ings[lk.ing].name+'»':''):(lk.how==='exact'?'точное название':(lk.how==='alias'?'сохранённый синоним, не подтверждён':(lk.cf?'признаки различаются ('+lk.cf.join('; ')+'): не в расчёте до подтверждения':'из загрузки, не подтверждено'))));
    var bl={},un=(lk.how==='hist'||lk.how==='alias')&&!uiRO();p.ln.forEach(function(l){var e=bl[l.bl]||(bl[l.bl]={kg:0,s:0});e.kg+=l.kg;e.s+=l.s;});
    return'<div class="nmpos"><div class="nmpn"><b>'+esc(p.nm)+'</b><small>единица: '+(p.u?esc(nmUnit(p.u)):'нет в файле')+' · статус: '+esc(stt)+(lk.e?' · '+esc(lk.e.by)+', '+esc(pfDate(lk.e.at))+(lk.e.why?' · причина: '+esc(lk.e.why):''):' · автор: в загрузке не записан')+'</small></div>'
      +'<div class="nmpd">'+Object.keys(bl).map(function(k){var e=bl[k];return'<span>'+esc(k)+': <b>'+money(e.kg>0?e.s/e.kg:0)+'</b> ₽/кг, '+fmt(e.kg,2)+' кг</span>';}).join('')+'</div>'
      +(un?nmCfBtns(p.nm,id,'nmc:'):'')+'</div>';
  }).join('');
  h+=own.map(function(e){return'<div class="nmpos"><div class="nmpn"><b>'+esc(e.nm)+'</b><small>единица: '+(e.u?esc(nmUnit(e.u)):'—')+' · статус: '+esc(NM_ST[e.s]||e.s)+' · '+esc(e.by)+', '+esc(pfDate(e.at))+(e.why?' · причина: '+esc(e.why):'')+' · закупок в истории нет</small></div></div>';}).join('');
  return h+'</div></details>';
}
/* кнопки решения по названию 1С (работают и для строк отчёта «Поступления», которых нет в загрузках цен) */
function nmCfBtns(nm,ing,fk){
  var k=normKey(nm);(nmRelink.names||(nmRelink.names={}))[k]=nm;
  return'<div class="btns nmpb"><button class="btn mini" data-act="nmCfOk" data-edit data-nm="'+esc(nm)+'" data-g="'+esc(ing)+'">Подтвердить связь</button><button class="btn mini" data-act="nmCfOff" data-edit data-nm="'+esc(nm)+'">Отвязать</button>'
    +'<span class="nmre"><small>Перепривязать:</small>'+pickerHtml('nmIng',fk+k,'','Другое сырьё для «'+nm+'»','Поиск по базе…','')+'</span></div>';
}
function nmGroupOf(id){var G=nmGroups(curRegion());for(var i=0;i<G.length;i++)if(G[i].ing===id)return G[i];return null;}
function nmPosOf(k,ing){var P=nmPos(curRegion());for(var i=0;i<P.length;i++)if(P[i].k===k&&(!ing||P[i].ing===ing))return P[i];return null;}
function nmOwnCreate(p){
  var id=addNewIng(p.nm,'Добавлено из выгрузки 1С (решение «Создать отдельное сырьё»): значения КБЖУ не заполнены');
  /* цена — по строкам этой позиции из последней загрузки, где она есть (правило загрузки), остальное сырьё не меняется */
  var lastBl=null;p.ln.forEach(function(l){if(!lastBl||l.bid>lastBl)lastBl=l.bid;});
  var ls=p.ln.filter(function(l){return l.bid===lastBl;}),b=S.cfg[lastBl],pr=c1Pick(ls.map(function(l){return{d:l.d,pk:l.pk,kg:l.kg};}),(b&&b.rule)||'avg');
  if(pr>0){var rec=recFor(S.ings[id],curRegion(),true);phSetPrice(rec,pr,0,false);rec.priceSrc=('1С '+(b?phLabel(b):'')+': '+p.nm).slice(0,200);}
  queueSave('ingredients',id);
  return id;
}
function nmClick(act,b){
  if(/^nm(Same|SameGo|Sep|OffAll|Later|OffOne|Undo|Ok|Own|CfOk|CfOff|Relink)$/.test(act)&&typeof q5CanDecide==='function'&&!q5CanDecide()){roFlash();return true;}      /* v103: аудит, шеф и тер. управляющий решений по связям не принимают */
  if(c1MixClick(act,b))return true;
  var A=nmS(),gid=b.getAttribute('data-g'),k=b.getAttribute('data-k'),gr,p,list;
  switch(act){
    case'nmSame':A.ask=gid;A.why='';renderAll();setTimeout(function(){var t=$('#nmAsk textarea');if(t)t.focus();},0);return true;
    case'nmAskX':A.ask='';A.why='';renderAll();return true;
    case'nmSameGo':
      gr=nmGroupOf(gid);if(!gr)return true;
      if(!String(A.why||'').trim()){flash('Укажите причину: без неё связь не подтверждается');var tx=$('#nmAsk textarea');if(tx)tx.focus();return true;}
      list=gr.ps.filter(function(p){return p.lk.ing===gr.ing||!p.lk.ing;});
      nmSet(list.map(function(p){return{nm:p.nm,u:p.u};}),'same',gr.ing,A.why.trim(),'same',{n2:list.reduce(function(a,p){return a+p.ln.length;},0),rub:list.reduce(function(a,p){return a+p.rub;},0)});
      A.ask='';A.why='';renderAll();flash('Подтверждено: одно и то же — «'+S.ings[gr.ing].name+'». Цены и история не пересчитаны');return true;
    case'nmSep':
      gr=nmGroupOf(gid);if(!gr)return true;
      list=gr.ps.filter(function(p){return p.lk.ing===gr.ing;});
      nmSet(list.map(function(p){return{nm:p.nm,u:p.u};}),'sep','', 'разные позиции','sep',{ing:gr.ing,ingNm:S.ings[gr.ing].name});
      renderAll();flash('Позиции оставлены раздельно: связь с «'+S.ings[gr.ing].name+'» снята, их цены в расчёт не попадают, пока вы не свяжете каждую со своим сырьём');return true;
    case'nmOffAll':
      gr=nmGroupOf(gid);if(!gr)return true;
      list=gr.ps.filter(function(p){return p.lk.ing;});
      nmSet(list.map(function(p){return{nm:p.nm,u:p.u};}),'off','','','off',{ing:gr.ing,ingNm:S.ings[gr.ing].name});
      renderAll();flash('Отвязано позиций: '+list.length+'. Строки без связи');return true;
    case'nmLater':gr=nmGroupOf(gid);if(gr)nmLog('later',{names:gr.ps.map(function(p){return p.nm;}),ing:gr.ing,ingNm:S.ings[gr.ing].name});renderAll();flash('Группа осталась в списке «Требуют решения»');return true;
    case'nmOffOne':
      p=nmPosOf(k,gid);if(!p)return true;
      nmSet([{nm:p.nm,u:p.u}],'off','','','off',{ing:p.ing,ingNm:S.ings[p.ing]?S.ings[p.ing].name:''});renderAll();flash('Отвязано: «'+p.nm+'»');return true;
    case'nmUndo':p=nmPosOf(k);if(!p)return true;nmSet([{nm:p.nm,u:p.u}],'','','','undo');renderAll();flash('Решение снято: «'+p.nm+'»');return true;
    case'nmOk':p=nmPosOf(k,gid);if(!p)return true;nmSet([{nm:p.nm,u:p.u}],'link',p.ing,'подтверждено в списке ранее созданных связей','link');renderAll();flash('Связь подтверждена: «'+p.nm+'» → «'+S.ings[p.ing].name+'»');return true;
    case'nmOwn':
      p=nmPosOf(k,gid);if(!p)return true;
      arm(b,'Создать «'+p.nm.slice(0,30)+'»?',function(){
        var id=nmOwnCreate(p);
        nmSet([{nm:p.nm,u:p.u}],'own',id,'отдельное сырьё с названием из 1С','own');
        renderAll();flash('Создано сырьё «'+p.nm+'»: позиция 1С связана с ним. Заполните КБЖУ');
      });return true;
    case'nmLogT':A.log=!A.log;return true;
    case'nmCfOk':
      var cn=b.getAttribute('data-nm');if(!cn||!S.ings[gid])return true;
      nmSet([{nm:cn,u:''}],'link',gid,'подтверждено вручную','link');renderAll();flash('Связь подтверждена: «'+cn+'» → «'+S.ings[gid].name+'». Входит в расчёт');return true;
    case'nmCfOff':
      var co=b.getAttribute('data-nm');if(!co)return true;
      nmSet([{nm:co,u:''}],'off','','','off');renderAll();flash('Отвязано: «'+co+'»');return true;
  }
  return false;
}
function nmChange(act,t){
  if(act==='nmAlias'){nmS().alias=t.checked;renderAll();return true;}
  return false;
}
function nmInput(act,t){
  if(act==='nmWhy'){nmS().why=t.value;return true;}
  return false;
}

/* ---- загрузка выгрузки 1С: группы «несколько позиций на одно сырьё» и массовое «новое сырьё» ---- */
function c1MixHtml(rows,optsHtml){
  var t=S.c1,M=c1MixMap(),ids=Object.keys(M),A=nmS(),n=0;if(!t||!ids.length)return'';
  ids.forEach(function(id){n+=M[id].length;});
  var head='<div class="trow thead c1row"><span>В выгрузке 1С</span><span class="r">Цена за кг</span><span>Сырьё в базе</span><span>Статус</span></div>';
  var h='<details class="pgroup" id="c1g-mix" open><summary>Требуют решения: несколько разных позиций 1С на одно сырьё — без решения не загружаются и не усредняются · '+n+'</summary>';
  ids.forEach(function(id){
    var L=M[id],ps=L.map(function(i){var it=t.parsed.items[i];return{nm:it.name,u:it.unit,attrs:nmAttrs(it.name,it.unit)};}),why=nmWhyMix(ps),rub=0;
    L.forEach(function(i){t.parsed.items[i].lines.forEach(function(l){rub+=(l.p||0)*(l.q||0);});});
    h+='<div class="nmgrp c1mix open" data-g="'+esc(id)+'"><div class="nmgh"><b>«'+esc(S.ings[id].name)+'» ← '+L.length+' поз. 1С · '+money(rub)+' ₽</b><span class="tstat bad">Требует решения</span></div>'
      +'<p class="nmwhy"><b>Почему смешанная:</b> '+esc(why.join('; ')||'разные позиции 1С')+'.</p><div class="trows">'+head+L.map(function(i){return c1RowHtml(i,rows[i],optsHtml);}).join('')+'</div>';
    if(A.c1ask===id){
      h+='<div class="nmask" id="nmAsk"><p><b>Подтвердите:</b> '+ps.map(function(p){return'«'+esc(p.nm)+'» ('+esc(nmUnit(p.u))+')';}).join(', ')+' — одно и то же сырьё «'+esc(S.ings[id].name)+'».</p>'
        +(why.length?'<p class="warnt">Различия: '+esc(why.join('; '))+'.</p>':'')
        +'<p class="hint">Связь получит отметку «Это одно и то же» с вашим именем, временем и причиной; каждая строка закупки сохранит своё название 1С. Прежние загрузки и цены не пересчитываются.</p>'
        +'<label class="field"><span class="lbl">Причина (обязательно)</span><textarea rows="2" maxlength="300" data-act="nmWhy" data-fk="nmwhy" aria-label="Причина решения">'+esc(A.why||'')+'</textarea></label>'
        +'<div class="btns" style="margin-top:8px"><button class="btn primary" data-act="c1MixSameGo" data-edit data-g="'+esc(id)+'">Подтвердить: это одно и то же</button><button class="btn" data-act="nmAskX">Отмена</button></div></div>';
    }else h+='<div class="btns nmgb"><button class="btn" data-act="c1MixSame" data-edit data-g="'+esc(id)+'">Это одно и то же…</button><button class="btn" data-act="c1MixSep" data-edit data-g="'+esc(id)+'" title="Связь с этим сырьём снимается у всех позиций группы: выберите каждой своё сырьё или создайте новое">Это разные позиции</button><button class="btn" data-act="c1MixOff" data-edit data-g="'+esc(id)+'">Отвязать</button><button class="btn" data-act="c1MixLater" data-edit data-g="'+esc(id)+'">Не сейчас</button></div>'
      +'<p class="hint">«Создать отдельное сырьё» — кнопка «＋ Новое сырьё» у нужной позиции: сырьё получит название из 1С.</p>';
    h+='</div>';
  });
  return h+'</details>';
}
/* массовое действие: только позиции без связи; одинаковые название и единица — одно новое сырьё, разные — разные. Предпросмотр, подтверждение, журнал */
function c1NewAllList(){
  var t=S.c1,L=[];if(!t)return L;
  t.items.forEach(function(x,i){if(!x.ing&&!x.skip&&!x.add&&t.parsed.items[i].lines.length)L.push(i);});
  return L;
}
function c1NewAllPvHtml(){
  var t=S.c1;if(!t||!t.newAllPv)return'';
  var L=c1NewAllList(),ks={},nl=0,rub=0;
  L.forEach(function(i){var it=t.parsed.items[i];ks[normKey(it.name)+'|'+it.unit]=1;nl+=it.lines.length;it.lines.forEach(function(l){rub+=(l.p||0)*(l.q||0);});});
  return'<div class="nmask" id="c1NewAllPv"><p><b>Предпросмотр:</b> новое сырьё для <b>'+L.length+'</b> позиций 1С (строк закупки: <b>'+nl+'</b>, на <b>'+money(rub)+'</b> ₽) — будет создано сырья: <b>'+Object.keys(ks).length+'</b>.</p>'
    +'<p class="hint">Каждая позиция получает своё сырьё с названием из 1С; одним сырьём становятся только позиции с полностью совпадающими названием, единицей и упаковкой. Ничего не связывается с имеющимся сырьём. Действие запишется в журнал решений.</p>'
    +'<div class="btns"><button class="btn primary" data-act="c1NewAllGo" data-edit>Подтвердить: добавить '+L.length+'</button><button class="btn" data-act="c1NewAllX">Отмена</button></div></div>';
}
function c1MixItems(id){var M=c1MixMap();return(M[id]||[]).map(function(i){return S.c1.items[i];});}
function c1MixPos(id){var M=c1MixMap();return(M[id]||[]).map(function(i){var it=S.c1.parsed.items[i];return{nm:it.name,u:it.unit};});}
function c1MixRub(id){var rub=0,n=0,M=c1MixMap();(M[id]||[]).forEach(function(i){S.c1.parsed.items[i].lines.forEach(function(l){rub+=(l.p||0)*(l.q||0);n++;});});return{rub:rub,n2:n};}
function c1MixClick(act,b){
  var A=nmS(),id=b.getAttribute('data-g'),L,P,x;
  if(!S.c1)return false;
  switch(act){
    case'c1MixSame':A.c1ask=id;A.why='';renderAll();setTimeout(function(){var t=$('#nmAsk textarea');if(t)t.focus();},0);return true;
    case'c1MixSameGo':
      if(!String(A.why||'').trim()){flash('Укажите причину: без неё связь не подтверждается');var tx=$('#nmAsk textarea');if(tx)tx.focus();return true;}
      P=c1MixPos(id);if(!P.length)return true;
      nmSet(P,'same',id,A.why.trim(),'same',c1MixRub(id));
      A.c1ask='';A.why='';renderAll();flash('Подтверждено: одно и то же — «'+S.ings[id].name+'»');return true;
    case'c1MixSep':case'c1MixOff':
      P=c1MixPos(id);L=c1MixItems(id);if(!P.length)return true;
      nmSet(P,act==='c1MixSep'?'sep':'off','',act==='c1MixSep'?'разные позиции':'','',Object.assign({ing:id,ingNm:S.ings[id].name},c1MixRub(id)));
      L.forEach(function(x){x.ing='';x.how='none';x.sure=false;x.remember=false;x.done=false;x.nmE=nmGet(S.c1.parsed.items[x.i].name);});
      renderAll();flash(act==='c1MixSep'?'Оставлены раздельно: выберите каждой позиции своё сырьё или «＋ Новое сырьё»':'Отвязано позиций: '+P.length);return true;
    case'c1MixLater':P=c1MixPos(id);nmLog('later',Object.assign({names:P.map(function(p){return p.nm;}),ing:id,ingNm:S.ings[id].name},c1MixRub(id)));flash('Группа осталась в «Требуют решения»: её цены не загрузятся');renderAll();return true;
    case'c1NewAll':S.c1.newAllPv=true;renderAll();(function(){var c=$('#c1NewAllPv');if(c&&c.scrollIntoView)c.scrollIntoView({block:'center'});})();return true;
    case'c1NewAllX':S.c1.newAllPv=false;renderAll();return true;
    case'c1NewAllGo':
      L=c1NewAllList();var nl=0,rub=0,nm=[];
      L.forEach(function(i){x=S.c1.items[i];var it=S.c1.parsed.items[i];x.add=true;x.how='new';x.remember=false;x.edit=false;x.done=false;nl+=it.lines.length;nm.push(it.name);it.lines.forEach(function(l){rub+=(l.p||0)*(l.q||0);});});
      nmLog('massNew',{names:nm.slice(0,40),n:L.length,n2:nl,rub:rub});
      S.c1.newAllPv=false;renderAll();flash('Отмечено как новое сырьё: '+L.length+' поз. Записано в журнал');return true;
  }
  return false;
}
function nmRelink(k,v){
  var p=nmPosOf(k),nm=p?p.nm:(nmRelink.names||{})[k];if(!nm||!v||!S.ings[v])return;
  nmSet([{nm:nm,u:p?p.u:''}],'link',v,'перепривязано вручную','relink');
  renderAll();flash('«'+nm+'» → «'+S.ings[v].name+'»');
}
try{window.kbzhuNm={db:nmDb,groups:nmGroups,pos:nmPos,auto:nmAutoLinks,resolve:nmResolve,set:nmSet,attrs:nmAttrs,diff:nmDiff,cover:nmHistCover,why:nmWhyMix,c1cover:function(){return nmC1Cover(S.c1,S.c1.items.map(c1Row));},c1mix:c1MixMap};}catch(e){}      /* для проверок */
