/* ---------- Этап 5 (v102): карантин аномалий цен, журнал, откат ----------
   Аномалия — строка закупки (из загрузки цен 1С или отчёта «Поступления») с причиной: нулевая цена, цена за 1 г/мл выше порога,
   отклонение от медианы позиции, скачок к прежней цене, нет единицы, несовпадение единицы, другая позиция (фасовка, жирность, сорт, вес/фас).
   Статусы: активна (причин нет), карантин (по умолчанию для аномалии), подтверждена, отклонена, исправлена; строки отменённой загрузки — «загрузка отменена».
   111.13: карантин и отклонение убирают закупку из цены, но не из суммы закупок фудкоста (отменённая загрузка — из обоих).
   Карантин, отклонение и отмена не входят в цену сырья: цена сырья в расчёте — по остальным строкам той же версии цены,
   иначе прежняя активная версия (цена до загрузки). Исходные строки, загрузки и цены в базе не меняются и не удаляются.
   Решения, откаты, предложения отката и журнал — без общей базы localStorage kbzhu:q5, только на этом устройстве; журнал только дополняется.
   v102.1: с общей базой — записи листа «Решения по ценам» (69-fc-q5s.js); q5Db() — их свёртка, изменения в ней уходят записями в очередь. */
var Q5_LS='kbzhu:q5',Q5_DEF={gram:20,med:2.5,jump:1.4,drop:1.4};      /* 111.13: jump 1.4 — рост проверяется так же, как падение (было 2.5) */      /* v108: drop — порог падения к прежней цене; 1 — выключен */
var Q5_ST={act:'активна',q:'карантин',ok:'подтверждена',rej:'отклонена',fix:'исправлена',cancel:'загрузка отменена',cf:'конфликт'};
var Q5_R={zero:'нулевая или отрицательная цена',gram:'цена за 1 г / 1 мл выше порога',med:'отклонение от медианы позиции',jump:'резкий скачок к прежней цене',nounit:'нет единицы или упаковки',umis:'несовпадение единицы',pos:'другая позиция (фасовка, жирность, сорт, вес/фас)'};
var Q5_T={load:'загрузка',price:'изменение цены',quar:'карантин',ok:'подтверждение',rej:'отклонение',fix:'исправление',keep:'оставлено в карантине',undo:'отмена решения',rb:'откат загрузки',rbUndo:'отмена отката',rbProp:'предложен откат',cfg:'пороги карантина',link0:'связь создана загрузкой',link:'привязка',unlink:'отвязка',nm:'решение по номенклатуре',row:'сверка строки',res:'разрешение конфликта',mig:'перенос с устройства',cm:'обсуждение'};
function q5Db(){
  if(q5Sh()){      /* v102.1: общая база */
    q5sDb();var sk=q5sDb.k+'|'+q5sDb.ver+'|'+fcReg();
    if(q5Db.v&&q5Db.sk===sk)return q5Db.v;
    var V=q5ShView();q5Db.v=V.d;q5Db.base=V.base;q5Db.sk=sk;q5Db.raw=null;q5Db.ver=(q5Db.ver||0)+1;return q5Db.v;
  }
  q5Db.sk='';q5Db.base=null;
  var raw=lsGet(Q5_LS)||'';
  if(q5Db.v&&q5Db.raw===raw)return q5Db.v;
  var d;try{d=JSON.parse(raw||'{}')||{};}catch(e){d={};}
  ['st','rb','prop','cfg'].forEach(function(k){if(!d[k]||typeof d[k]!=='object')d[k]={};});
  if(!Array.isArray(d.log))d.log=[];
  q5Db.raw=raw;q5Db.v=d;q5Db.ver=(q5Db.ver||0)+1;return d;
}
function q5Save(){if(q5Sh()){q5Dirty();return;}var s=JSON.stringify(q5Db());if(lsSet(Q5_LS,s))q5Db.raw=s;else flash('Не сохранилось: память браузера заполнена');q5Db.ver=(q5Db.ver||0)+1;}
function q5Who(){var w='';try{w=fcWho();}catch(e){}return w||'пользователь этого устройства';}
function q5Cfg(){var c=q5Db().cfg;return{gram:c.gram>0?+c.gram:Q5_DEF.gram,med:c.med>1?+c.med:Q5_DEF.med,jump:c.jump>1?+c.jump:Q5_DEF.jump,drop:c.drop>=1?+c.drop:Q5_DEF.drop};}
function q5CfgSig(){var c=q5Cfg();return c.gram+'/'+c.med+'/'+c.jump+'/'+c.drop;}
/* журнал только дополняется */
function q5Log(e){if(q5Sh()){e.at=e.at||Date.now();e.by=e.by||q5Who();q5Flush(e);return e;}var d=q5Db();e.id='e'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);e.at=e.at||Date.now();e.by=e.by||q5Who();d.log.push(e);q5Save();return e;}
function q5CanDecide(){try{return fcCanEdit()&&!(syLinked()&&S.sy.cfg.role==='finance');}catch(e){return false;}}      /* v103: тер. управляющий смотрит «Цены и динамику» без решений */
function q5CanRb(){return S.mode==='local'&&!NOPRICE&&(!syLinked()||syAdmin());}      /* технолог (admin) или без подключения */
function q5CanProp(){return S.mode==='local'&&syLinked()&&S.sy.cfg.role==='editor';}

/* ---- 111.13: решения не теряются, когда сырьё заводят заново или объединяют двойников ----
   Ид строки включает ид сырья, поэтому после замены сырья прежнее решение остаётся под старым ид. Такое решение находится по объекту,
   позиции 1С и дате; если строк в этот день несколько — ещё по цене. Неоднозначное не применяется. v.sk — под каким ид лежит решение. */
function q5Key(v){return v.sk||v.id;}
function q5Alias(rows,obj){
  var d=q5Db(),own={},R={},E={},pre='ph_'+curRegion()+'_',LP=null;
  var kk=function(nm,dt){return normKey(nm)+'|'+dt;};
  rows.forEach(function(v){own[v.id]=1;});
  Object.keys(d.st).forEach(function(id){
    if(own[id])return;var e=d.st[id],x=e&&e.s==='cf'?((e.cf||[]).map(function(a){return a.v;}).filter(Boolean)[0]||null):e;
    if(!x||x.obj!==obj||!x.nm||!x.d||String(x.bid||'').indexOf(pre)!==0)return;
    (E[kk(x.nm,x.d)]||(E[kk(x.nm,x.d)]=[])).push({id:id,e:e,pk:x.pk>0?x.pk:null});
  });
  if(!Object.keys(E).length)return;
  rows.forEach(function(v){if(!d.st[v.id]){var k=kk(v.nm,v.d);if(E[k])(R[k]||(R[k]=[])).push(v);}});
  var logPk=function(id){      /* цена строки из журнала: «карантин · 274,40 ₽/кг» */
    if(!LP){LP={};d.log.forEach(function(l){if(!l.row)return;var m=/· ([\d\s\u00a0\u202f]+(?:,\d+)?)\s*₽\/кг/.exec(String(l.from||''));if(m)LP[l.row]=parseFloat(m[1].replace(/[^\d,]/g,'').replace(',','.'));});}
    return LP[id]||null;};
  Object.keys(R).forEach(function(k){
    var rs=R[k],es=E[k].sort(function(a,b){return(b.e.at||0)-(a.e.at||0);});      /* одно решение могли принять повторно под новым ид: действует последнее */
    var put=function(v,x){v.sk=x.id;FC_PH_BYID[x.id]=v;es=es.filter(function(y){return y!==x;});};
    if(rs.length>1||es.length>1)rs.slice().forEach(function(v){
      var x=es.filter(function(y){var p=y.pk||logPk(y.id);return p&&Math.abs(p-v.pk)<0.011;})[0];if(x){put(v,x);rs=rs.filter(function(w){return w!==v;});}});
    if(!rs.length||!es.length)return;
    if(rs.length===1&&R[k].length===1){put(rs[0],es[0]);return;}
    var sg=es.map(function(x){return x.e.s+'|'+(x.e.p||'');});
    if(sg.every(function(t){return t===sg[0];})&&es.length>=rs.length)rs.forEach(function(v){put(v,es[0]);});
  });
}
/* ---- 111.13: с чем сравнивать цену закупки: прошлая закупка того же объекта; если её нет — его прежняя загрузка,
   затем более ранняя закупка соседнего объекта, затем цена в базе до первой загрузки этого периода.
   Закупка со скачком сама образцом не становится, пока её не подтвердят; отклонённая — никогда. ---- */
function q5Jump(v,f,C){
  if(!f||!(f.ref>0)||!(v.pk>0))return null;
  var k=v.pk/f.ref;      /* падение: свой порог; drop=1 — выключен (падение в 2,5 раза внутри загрузки ловит медиана) */
  if(k<C.jump&&!(C.drop>1&&k<=1/C.drop))return null;
  return{k:'jump',ref:f.ref,kk:k,how:f.how,t:'цена '+money(v.pk)+' ₽/кг — '+(k>=1?'×'+dnum(k,1):'в '+dnum(1/k,1)+' раза ниже')+' к '+f.how+' ('+money(f.ref)+' ₽/кг)'};
}
/* цены разных позиций 1С сравниваются, только если признаки (фасовка, жирность, сорт, состояние) не различаются */
function q5SameNm(a,b){
  var x=normKey(a),y=normKey(b);if(x===y)return true;
  var c=q5SameNm.c||(q5SameNm.c={}),k=x<y?x+'|'+y:y+'|'+x;
  if(c[k]===undefined)c[k]=!nmDiff(nmAttrs(a,''),nmAttrs(b,'')).diff.some(function(t){return!/^единица/.test(t);});
  return c[k];
}
function q5Lines(){      /* закупки региона по сырью и цена до первой загрузки периода */
  var g=curRegion(),L=phList(S.cfg,g),sig=g+'|'+L.map(function(b){return phId(b.region,b.from,b.to,b.obj)+':'+b.at+':'+b.it.length;}).join(','),c=q5Lines.c;
  if(c&&c.sig===sig)return c;
  c=q5Lines.c={sig:sig,by:{},pv:{}};
  L.slice().sort(function(a,b){return(a.at||0)-(b.at||0);}).forEach(function(b){var o=phSlug(phObjOf(b)),pk=phKey(b);b.it.forEach(function(x){
    var k=pk+'|'+x.ing;if(c.pv[k]===undefined)c.pv[k]=x.pv>0?x.pv:0;
    var a=c.by[x.ing]||(c.by[x.ing]=[]);x.ln.forEach(function(l){if(l[2]>0)a.push({nm:fcPhNm(x,l),d:l[0],pk:l[2],kg:l[3],o:o,on:phObjOf(b)});});});});
  return c;
}
function q5Refs(rows,prevNm,bs){
  var C=q5Cfg(),d=q5Db(),LN=q5Lines(),by={},out={};
  rows.forEach(function(v){(by[v.ing]||(by[v.ing]=[])).push(v);});
  var wavg=function(a){var s=0,w=0;a.forEach(function(x){var p=x.p||x.pk,q=x.kg!==undefined?x.kg:x.q;s+=p*q;w+=q;});return w>0?s/w:0;};
  var lastOf=function(a){var ld='';a.forEach(function(x){if(x.d>ld)ld=x.d;});return a.filter(function(x){return x.d===ld;});};
  var pass=function(list,dec){
    var good=[],f={};
    for(var i=0;i<list.length;){
      var day=[];while(i<list.length&&(!day.length||list[i].d===day[0].d))day.push(list[i++]);
      var add=[];
      day.forEach(function(v){
        var e=dec?d.st[q5Key(v)]:null,s=e?e.s:'',nk=normKey(v.nm),own=good.filter(function(x){return x.nk===nk;}),r=null;
        if(!own.length)own=good.filter(function(x){return q5SameNm(x.nm,v.nm);});
        if(own.length){own=lastOf(own);var od=own[0].d,sk=list.some(function(x){return x.d>od&&x.d<v.d;});r={ref:wavg(own),how:(sk?'последней закупке объекта без вопросов ':'прошлой закупке объекта ')+fcIsoRu(od)};}
        else{
          var pv=prevNm[v.bid+'|'+v.ing],nb;
          if(pv&&pv.pr>0)r={ref:pv.pr,how:'цене прежней загрузки ('+phLabel(pv.b)+')'};
          else{
            nb=lastOf((LN.by[v.ing]||[]).filter(function(x){return x.o!==v.obj&&x.d<v.d&&q5SameNm(x.nm,v.nm);}));
            var p0=LN.pv[phId(curRegion(),v.bfrom,v.bto)+'|'+v.ing];
            if(nb.length)r={ref:wavg(nb),how:'закупке соседнего объекта ('+(nb[0].on||'без объекта')+') '+fcIsoRu(nb[0].d)};
            else if(p0>0)r={ref:p0,how:'цене в базе до загрузки'};
          }
        }
        f[v.id]=r;
        if(s==='rej'||s==='cf'||(dec&&q5Bids(v).every(function(b){return d.rb[b];})))return;
        if(s==='ok'||s==='fix'||!q5Jump(v,r,C))add.push({d:v.d,pk:v.pk,q:v.q,nk:nk,nm:v.nm,p:s==='fix'&&e.p>0?e.p:0});
      });
      good=good.concat(add);
    }
    return f;
  };
  Object.keys(by).forEach(function(id){
    var L=by[id].filter(function(v){return v.pk>0;}).sort(function(a,b){return a.d<b.d?-1:(a.d>b.d?1:0);}),f0=pass(L,false),f1=L.some(function(v){return d.st[q5Key(v)]||q5Bids(v).some(function(b){return d.rb[b];});})?pass(L,true):f0;
    L.forEach(function(v){out[v.id]=q5Jump(v,f0[v.id],C)?f1[v.id]:f0[v.id];});      /* решение может снять вопрос с других закупок, но не создать новый */
  });
  return out;
}
/* ---- причины по строке загрузки цен (вызывается из fcPhAll: строки одного объекта) ---- */
function q5PhReasons(rows,bs){
  var C=q5Cfg(),grp={},prevNm={};
  rows.forEach(function(v){var gk=normKey(v.nm)+'|'+v.bfrom+'|'+v.bto;(grp[gk]||(grp[gk]=[])).push(v);});      /* медиана — среди строк той же позиции в том же периоде загрузки */
  /* прежняя позиция 1С того же сырья в предыдущей загрузке объекта */
  bs.forEach(function(b,i){
    var bid=phId(b.region,b.from,b.to,b.obj);
    b.it.forEach(function(it){
      for(var j=i-1;j>=0;j--){var p=bs[j].it.filter(function(x){return x.ing===it.ing;})[0];if(p){prevNm[bid+'|'+it.ing]={nm:(p.pn&&p.pn.length?p.pn:[String(p.nm||'').replace(/\s\(\+\d+\)$/,'')]),b:bs[j],pr:p.pr};break;}}
    });
  });
  var REF=q5Refs(rows,prevNm,bs);
  rows.forEach(function(v){
    var r=[],k;
    if(!(v.pk>0))r.push({k:'zero',t:Q5_R.zero+': '+money(v.pk)+' ₽/кг'});
    else{
      if(v.pk/1000>C.gram)r.push({k:'gram',t:'цена за 1 г '+money(v.pk/1000)+' ₽ выше порога '+fmt(C.gram,2)+' ₽'});
      /* v108: медиана — только по более ранним закупкам той же позиции в той же загрузке; ставится, если не сработал скачок к прежней цене */
      var G=grp[normKey(v.nm)+'|'+v.bfrom+'|'+v.bto],oth=[];G.forEach(function(w){if(w!==v&&w.pk>0&&String(w.d)<String(v.d)){var we=q5Db().st[q5Key(w)];if(!we||we.s!=='rej')oth.push(w.pk);}});
      var med=oth.length?fcMedian(oth):0,medR=null;
      if(med>0){k=v.pk/med;if(k>=C.med||k<=1/C.med)medR={k:'med',ref:med,kk:k,how:'медиана более ранних закупок этой загрузки',t:'цена '+money(v.pk)+' ₽/кг — '+(k>=1?'×'+dnum(k,1)+' к более ранним закупкам':'в '+dnum(1/k,1)+' раза ниже более ранних закупок')+' этой позиции в этой загрузке (медиана '+money(med)+' ₽/кг)'};}
      var pv=prevNm[v.bid+'|'+v.ing],cur=normKey(v.nm);
      if(pv&&pv.nm.every(function(n){return normKey(n)!==cur;})){
        var df=nmDiff(nmAttrs(v.nm,''),nmAttrs(pv.nm[0],'')).diff.filter(function(x){return!/^единица/.test(x);});
        if(df.length)r.push({k:'pos',t:'другая позиция 1С, чем в прежней загрузке («'+pv.nm[0]+'», '+phLabel(pv.b)+'): '+df.join('; ')+' — не скачок цены, цены не сравниваются и не усредняются'});
      }
      var jumpR=q5Jump(v,REF[v.id],C);if(r.some(function(x){return x.k==='pos';}))jumpR=null;
      if(jumpR)r.push(jumpR);else if(medR)r.splice(r.length-(r.length&&r[r.length-1].k==='pos'?1:0),0,medR);      /* одна строка — одна из причин med/jump; порядок как раньше: med, pos, jump */
    }
    if(v.pu&&v.pu.length>1){var us={};v.pu.forEach(function(u){if(u)us[u]=1;});var uk=Object.keys(us);
      if(uk.length>1&&!(v.pn||[]).every(function(n){var e=nmGet(n);return e&&e.s==='same';}))r.push({k:'umis',t:'несовпадение единицы: у позиций одного сырья '+uk.map(nmUnit).join(' и ')});}
    r.forEach(function(x){if(x.kk&&(x.kk>=FC_ANOM_UNIT||x.kk<=1/FC_ANOM_UNIT))x.t+='; похоже на неверную единицу (цена за грамм или штуку)';});
    v.qr=r;
    /* v108: «цена до роста» — не зависит от причин: в той же загрузке есть более поздняя закупка этой позиции дороже в drop раз и более */
    var sk=C.drop>1?C.drop:Q5_DEF.drop;
    v.stale=v.pk>0&&grp[normKey(v.nm)+'|'+v.bfrom+'|'+v.bto].some(function(w){return w!==v&&String(w.d)>String(v.d)&&w.pk/v.pk>=sk;})?1:0;
    var pr=r.filter(function(x){return x.k==='med'||x.k==='jump';})[0];
    v.an=pr?{k:pr.kk,ref:pr.ref,how:pr.how,unit:pr.kk>=FC_ANOM_UNIT||pr.kk<=1/FC_ANOM_UNIT,txt:pr.t}:(r.length?{k:1,ref:0,how:'',unit:false,txt:r[0].t}:null);      /* отметка «аномалия» этапа 3 — из той же модели */
  });
}
/* ---- причины по строкам отчёта «Поступления» объекта ---- */
function q5RepReasons(obj){
  var c=q5RepReasons.c||(q5RepReasons.c={}),ops=fcOps('receipts',obj,'0000-01-01','9999-12-31'),sig=ops.length+'|'+(ops.length?ops[ops.length-1].id:'')+'|'+q5CfgSig()+'|'+Object.keys(S.ings).length;
  if(c[obj]&&c[obj].sig===sig)return c[obj].v;
  var C=q5Cfg(),g=curRegion(),out={},grp={},KG={},PK={};
  ops.forEach(function(o){
    var l=fcRowAutoL(o)||(fcRowLink(o)||''),kg=null;
    if(o.u==='кг')kg=o.q;else if(o.u==='г')kg=o.q/1000;else if(l){var x=fcKg(l,o.u,o.q,g);kg=x?x.kg:null;}
    KG[o.id]=kg;PK[o.id]=(kg>0&&o.s!=null)?o.s/kg:null;
    if(PK[o.id]>0)(grp[normKey(o.nm)]||(grp[normKey(o.nm)]=[])).push(o);
  });
  var UN={};ops.forEach(function(o){if(!o.u)return;var u=UN[normKey(o.nm)]||(UN[normKey(o.nm)]={c:{},list:[]});if(!u.c[o.u]){u.c[o.u]=0;u.list.push(o.u);}u.c[o.u]++;});
  Object.keys(UN).forEach(function(k){var u=UN[k];u.main=u.list.slice().sort(function(a,b){return u.c[b]-u.c[a];})[0];});
  ops.forEach(function(o){
    var r=[];
    if((o.s!=null&&o.s<0)||(o.q!=null&&o.q<0)||(o.s===0&&o.q>0&&!/перемещ/i.test(o.doc||'')))r.push({k:'zero',t:Q5_R.zero+': '+(o.s!=null?money(o.s)+' ₽':'—')+' за '+(o.q!=null?fmt(o.q,3):'—')+' '+(o.u||'')});
    if(!o.u)r.push({k:'nounit',t:'в отчёте нет единицы измерения'});
    if((o.u==='г'||o.u==='мл')&&o.q>0&&o.s>0&&o.s/o.q>C.gram)r.push({k:'gram',t:'цена '+money(o.s/o.q)+' ₽ за 1 '+o.u+' выше порога '+fmt(C.gram,2)+' ₽: похоже на неверную единицу'});
    if((o.u==='кг'||o.u==='л')&&o.q>0&&o.s>0&&o.s/o.q/1000>C.gram)r.push({k:'gram',t:'цена за 1 г '+money(o.s/o.q/1000)+' ₽ выше порога '+fmt(C.gram,2)+' ₽'});
    var uu=UN[normKey(o.nm)];
    if(o.u&&uu&&uu.list.length>1&&o.u!==uu.main)r.push({k:'umis',t:'несовпадение единицы: у позиции «'+o.nm+'» в других строках «'+uu.main+'», здесь «'+o.u+'»'});
    if(PK[o.id]>0){var oth=grp[normKey(o.nm)].filter(function(w){return w!==o;}).map(function(w){return PK[w.id];}),med=fcMedian(oth);
      if(med>0){var k=PK[o.id]/med;if(k>=C.med||k<=1/C.med)r.push({k:'med',ref:med,kk:k,how:'медиана закупок в «Поступлениях» объекта',t:'цена '+money(PK[o.id])+' ₽/кг — '+(k>=1?'×'+dnum(k,1)+' к остальным закупкам':'в '+dnum(1/k,1)+' раза ниже остальных закупок')+' этой позиции в отчётах «Поступления» объекта (медиана '+money(med)+' ₽/кг)'});}}
    if(r.length)out[o.id]=r;
  });
  c[obj]={sig:sig,v:{r:out,pk:PK}};return c[obj].v;
}
/* статус строки: решение человека, отменённая загрузка, иначе карантин при причинах */
function q5Bids(v){return v.ph?[v.bid].concat(v.also||[]):[];}
function q5St(v,qr){
  var d=q5Db(),e=d.st[q5Key(v)],pd=q5Sh()?q5PendOf('st:'+q5Key(v)):null,o;
  if(v.ph&&q5Bids(v).every(function(b){return d.rb[b];}))o={s:'cancel',rb:d.rb[v.bid]};
  else if(!v.ph&&v.b&&d.rb['fc:'+v.b])o={s:'cancel',rb:d.rb['fc:'+v.b]};      /* v102.1: откат отчёта «Поступления» */
  else if(e)o={s:e.s,e:e};
  else{qr=qr||(v.ph?v.qr:q5RepReasons(v.obj).r[v.id]);o={s:(qr&&qr.length)?'q':'act'};if(o.s==='q'&&v.ph&&!pd&&q5Old(v))o={s:'act',old:1};}
  if(pd)o.pend=pd;
  return o;
}
/* 111.13: правило «последняя закупка»: если после этой закупки того же сырья есть более поздняя без вопросов, на цену она не влияет —
   решения не требует; так же — если она по той же цене. Отклонят более позднюю — вопрос появится. */
function q5Old(v){
  var c=q5Map(),k=v.ing+'|'+v.bfrom+'|'+v.bto,o=c.last||(c.last={});
  if(o[k]===undefined){
    var L=(c.by[v.ing]||[]).filter(function(w){return w.bfrom===v.bfrom&&w.bto===v.bto;}),ld='',gp=[],d=q5Db();
    if(L.every(function(w){return w.rule==='last';}))L.forEach(function(w){
      var e=d.st[q5Key(w)];if(q5Bids(w).every(function(b){return d.rb[b];}))return;
      if(e?(e.s==='ok'||e.s==='fix'):!(w.qr&&w.qr.length)){var wp=e&&e.s==='fix'&&e.p>0?e.p:w.pk;if(w.d>ld){ld=w.d;gp=[];}if(w.d===ld)gp.push(wp);}});
    o[k]={d:ld,p:gp};
  }
  var z=o[k];return v.d<z.d||(z.p.some(function(p){return Math.abs(p-v.pk)<=v.pk*0.002;}));      /* или повторяет цену последней закупки без вопросов */
}
function q5Out(s){return s==='q'||s==='rej'||s==='cancel'||s==='cf';}      /* не в расчёте */
/* исправленная строка для расчёта */
function q5Fix(o,e){var c={};Object.keys(o).forEach(function(k){c[k]=o[k];});if(e.u)c.u=e.u;if(e.p>0&&c.q>0){c.s=e.p*c.q;}if(o.ph&&e.p>0){c.pk=e.p;c.s=e.p*c.q;}c.q5fix=1;return c;}

/* ---- цена сырья для себестоимости: без строк в карантине; иначе прежняя активная версия ---- */
function q5Tick(){if(!q5Tick.live){q5Tick.live=1;q5Tick.n=(q5Tick.n||0)+1;Promise.resolve().then(function(){q5Tick.live=0;});}return q5Tick.n;}
function q5Map(){
  var g=curRegion(),t=q5Tick(),c=q5Map.c;q5Db();
  if(c&&c.g===g&&c.t===t&&c.ver===q5Db.ver)return c;
  c=q5Map.c={g:g,t:t,ver:q5Db.ver,by:{},ix:null,eff:{},wm:null};
  var objs={};phList(S.cfg,g).forEach(function(b){objs[phSlug(phObjOf(b))]=1;});
  Object.keys(objs).forEach(function(o){fcPhAll(o).rows.forEach(function(v){(c.by[v.ing]||(c.by[v.ing]=[])).push(v);});});
  return c;
}
/* одна цена по нескольким объектам — везде как в базе (phMerge → phPickObj): последняя закупка среди всех объектов, при других правилах — средняя по объёму */
function q5Line(v,pk){return{d:v.d,pk:pk,kg:v.q,bid:v.bid,obj:v.obj,rule:PH_RULES[v.rule]?v.rule:'avg'};}
function q5Parts(lines){
  var by={},ord=[];
  lines.forEach(function(l){var k=l.obj||'';if(!by[k]){by[k]={bid:l.bid,rule:l.rule,ln:[]};ord.push(k);}by[k].ln.push(l);});
  return ord.map(function(k){var g=by[k];return{bid:g.bid,rule:g.rule,ln:g.ln,pr:c1Pick(g.ln,g.rule),kg:g.ln.reduce(function(a,l){return a+(l.kg||0);},0)};});
}
function q5Pick(lines){return phPickObj(q5Parts(lines));}
function q5Info(id){
  if(NOPRICE||!S.ings[id])return null;
  var g=curRegion(),c=q5Map();
  if(c.eff.hasOwnProperty(id))return c.eff[id];
  c.eff[id]=null;
  var ing=S.ings[id],raw=pricePerKgRaw(ing,g),rows=c.by[id];
  if(raw===null||!rows||!rows.length)return null;
  if(!c.ix){c.ix={};var bs;try{bs=phMerge(phList(S.cfg,g));}catch(e){bs=[];}bs.forEach(function(b){b.it.forEach(function(x){c.ix[x.ing]={b:b,it:x};});});}
  var m=c.ix[id];if(!m)return null;
  var near=function(p){return p>0&&Math.abs(p-raw)<=Math.max(0.02,p*0.002);},mv=near(m.it.prAvg)&&Math.abs(m.it.prAvg-raw)+0.006<Math.abs(m.it.pr-raw)&&!(regRec(ing,g)||{}).pin;      /* 111.13: в базе ещё средняя по объектам — в расчёт идёт последняя закупка */
  if(!near(m.it.pr)&&!mv)return null;      /* цена в базе не из последней загрузки (ручная) — карантин её не касается */
  var ver=rows.filter(function(v){return v.bfrom===m.b.from&&v.bto===m.b.to;});
  if(!ver.length)return null;
  var st=ver.map(function(v){return{v:v,s:q5St(v)};}),bad=st.filter(function(x){return q5Out(x.s.s);}),fix=st.filter(function(x){return x.s.s==='fix';});
  if(!bad.length&&!fix.length&&!mv)return null;
  var act=st.filter(function(x){return!q5Out(x.s.s);}),eff,how;
  if(act.length){eff=q5Pick(act.map(function(x){return q5Line(x.v,x.s.s==='fix'&&x.s.e.p>0?x.s.e.p:x.v.pk);}));how=bad.length?'по строкам вне карантина ('+act.length+' из '+ver.length+')':(fix.length?'с исправленной ценой':'последняя закупка среди объектов');}
  else{var p0=q5Lines().pv[phKey(m.b)+'|'+id],pv=p0>0?p0:null,ph='цена до загрузки '+phLabel(m.b);
    if(pv===null){      /* 111.13: цена до загрузки не записана — последняя закупка без вопросов из прежних загрузок */
      var pr=rows.filter(function(v){var x=q5St(v);return v.bfrom<m.b.from&&v.pk>0&&!q5Out(x.s)&&!x.old;}),lp=pr.length?c1Pick(pr.map(function(v){return q5Line(v,v.pk);}),'last'):null;
      if(lp>0){pv=lp;ph='закупка '+fcIsoRu(pr.reduce(function(a,v){return v.d>a?v.d:a;},''))+' из прежней загрузки';}
    }
    eff=pv;how=pv!==null?'прежняя активная версия ('+ph+')':'прежней версии нет — цены в расчёте нет';}
  var o={mv:mv?1:0,raw:mv?Math.round(m.it.pr*100)/100:raw,base:raw,eff:eff===null?null:Math.round(eff*100)/100,how:how,nq:bad.filter(function(x){return x.s.s==='q';}).length,nrej:bad.filter(function(x){return x.s.s==='rej';}).length,ncan:bad.filter(function(x){return x.s.s==='cancel';}).length,nfix:fix.length,b:m.b,rows:ver};
  c.eff[id]=o;return o;
}
/* подмена в pricePerKg (10-calc.js): undefined — без изменений */
function q5Eff(ing,region){
  if(region!==curRegion()||!ing)return undefined;
  var c=q5Map();if(!c.wm){c.wm=new Map();Object.keys(S.ings).forEach(function(k){c.wm.set(S.ings[k],k);});}
  var id=c.wm.get(ing);if(!id)return undefined;
  var o=q5Info(id);if(!o)return undefined;
  return o.eff;
}

/* ---- все строки с причинами или решениями в регионе ---- */
function q5Rows(){
  var g=curRegion(),objs={},out=[],d=q5Db();
  phList(S.cfg,g).forEach(function(b){var sl=phSlug(phObjOf(b));objs[sl]=phObjOf(b)||'без объекта';});
  Object.keys(objs).forEach(function(sl){
    fcPhAll(sl).rows.forEach(function(v){var s=q5St(v);if(v.qr.length||s.e||s.s==='cancel'||s.pend)out.push({v:v,ph:1,obj:sl,objName:objs[sl],qr:v.qr,s:s});});
    if(S.fc&&S.fc.ld){var RR=q5RepReasons(sl);fcOps('receipts',sl,'0000-01-01','9999-12-31').forEach(function(o){var qr=RR.r[o.id]||[],s=q5St(o,qr);if(qr.length||s.e||s.s==='cancel'||s.pend)out.push({v:o,ph:0,obj:sl,objName:objs[sl],qr:qr,s:s,pk:RR.pk[o.id]});});}
  });
  if(S.fc&&S.fc.ld){var seen={};out.forEach(function(x){seen[x.obj]=1;});
    Object.keys(S.fc.ops.receipts||{}).forEach(function(k){var o=S.fc.ops.receipts[k];if(seen[o.obj]||!o.obj)return;seen[o.obj]=1;var RR=q5RepReasons(o.obj),nm=(S.fc.sel.objs||[]).filter(function(n){return phSlug(n)===o.obj;})[0]||o.obj;
      fcOps('receipts',o.obj,'0000-01-01','9999-12-31').forEach(function(x){var qr=RR.r[x.id]||[],s=q5St(x,qr);if(qr.length||s.e||s.s==='cancel'||s.pend)out.push({v:x,ph:0,obj:o.obj,objName:nm,qr:qr,s:s,pk:RR.pk[x.id]});});});}
  out.forEach(function(x){
    var v=x.v,b=x.ph?S.cfg[v.bid]:S.fc.batches[v.b];
    x.pfrom=x.ph?(b?b.from:v.bfrom):(b?b.from:'');x.pto=x.ph?(b?b.to:v.bto):(b?b.to:'');x.file=b?b.file||'':'';x.period=x.ph?phLabel(b||{from:v.bfrom,to:v.bto}):(b?fcIsoRu(b.from)+' – '+fcIsoRu(b.to):'');x.bat=b?b.at||0:0;
    x.pk=x.ph?v.pk:(x.pk!=null?x.pk:null);
    var ref=x.qr.filter(function(r){return r.ref;})[0];x.ref=ref?ref.ref:null;x.kk=ref?ref.kk:null;x.refHow=ref?ref.how||'медиане позиции':'';
    x.link=fcRowLink(v);x.ing=x.ph?v.ing:x.link;
  });
  return out;
}
function q5Rub(v){return v.s!=null?v.s:0;}
function q5Sum(list){var o={n:0,pos:0,rub:0},k={};list.forEach(function(x){o.n++;o.rub+=q5Rub(x.v);var kk=x.obj+'|'+normKey(x.v.nm);if(!k[kk]){k[kk]=1;o.pos++;}});return o;}

/* ---- решения по строке ---- */
function q5RowMeta(x){return{row:q5Key(x.v),nm:x.v.nm,d:x.v.d,obj:x.obj,objName:x.objName,file:x.file,period:x.period,bid:x.ph?x.v.bid:x.v.b,ing:x.ing||''};}
function q5Decide(x,s,why,extra){
  if(!q5CanDecide()){roFlash();return null;}      /* v103: без права — ни изменения, ни запроса */
  var d=q5Db(),sk=q5Key(x.v),prev=d.st[sk]||null,ps=q5St(x.v,x.qr).s,now=null;
  if(s){now={s:s,by:q5Who(),at:Date.now(),why:String(why||'').slice(0,300),nm:String(x.v.nm).slice(0,200),obj:x.obj,bid:x.ph?x.v.bid:x.v.b,d:x.v.d};if(x.pk>0)now.pk=q5Cent(x.pk);if(extra)Object.keys(extra).forEach(function(k){now[k]=extra[k];});d.st[sk]=now;}
  else delete d.st[sk];
  var m=q5RowMeta(x);m.type=s||'undo';m.from=Q5_ST[ps]+(x.pk!=null?' · '+money(x.pk)+' ₽/кг':'');m.to=s?Q5_ST[s]+(s==='fix'?' · '+(extra.p>0?money(extra.p)+' ₽'+(x.ph?'/кг':' за ед.'):'')+(extra.u?' · единица '+extra.u:''):''):Q5_ST[x.qr.length?'q':'act'];
  m.at=now?now.at:Date.now();m.why=String(why||'');m.st=s?Q5_ST[s]:'возвращено: '+(x.qr.length?Q5_ST.q:Q5_ST.act);m.prev=prev;m.reasons=x.qr.map(function(r){return r.t;}).join('; ');
  q5Log(m);
}
function q5S(){return S.q5||(S.q5={st:'q',obj:'',per:null,rsn:'',ing:'',row:'',ed:'',edk:'',why:'',p:'',u:'',mass:'',mWhy:'',pv:null,pvOk:false,jf:{obj:'',from:'',to:'',type:'',user:''}});}

/* ---- экран «Карантин цен» ---- */
function q5ViewHtml(){
  var A=q5S(),C=q5Cfg(),edit=q5CanDecide()&&!uiRO(),rowsMode=A.mode==='rows'||!!A.ing||!!A.row;      /* v107: по умолчанию — позиции */
  if(S.fc&&!S.fc.ld&&!S.fc.loading){try{fcLoad().then(function(){if(S.pview==='q5')renderAll();});}catch(e){}}
  var sh=q5Sh();if(S.mode==='local'&&syLinked())q5SyncSoon();
  var all=q5Rows(),objs={},pers={};all.forEach(function(x){objs[x.obj]=x.objName;if(x.period)pers[x.period]=1;});
  var cur=q5CurPer(),per=A.per==null?(sh&&cur?'@cur':''):A.per;if(per==='@cur'&&!cur)per='';
  var perOk=function(x){if(!per)return true;if(per==='@cur')return!!(x.pfrom&&x.pto&&fcOverlap(x.pfrom,x.pto,cur.from,cur.to));return x.period===per;};
  var F=all.filter(function(x){
    if(A.obj&&x.obj!==A.obj)return false;
    if(!perOk(x))return false;
    if(A.rsn&&!x.qr.some(function(r){return r.k===A.rsn;}))return false;
    if(A.ing&&x.ing!==A.ing)return false;
    if(A.row&&x.v.id!==A.row)return false;
    if(A.st&&!(A.st==='q'?x.s.s==='q':x.s.s===A.st))return false;
    return true;
  });
  var by=function(s){return q5Sum(all.filter(function(x){return(!A.obj||x.obj===A.obj)&&perOk(x)&&x.s.s===s;}));};
  var Q=by('q'),OK=by('ok'),RJ=by('rej'),FX=by('fix'),CN=by('cancel'),CF=by('cf');
  var h='<section class="card q5head" id="q5View"><h2>Карантин цен</h2><p class="hint">Подозрительная цена не попадает в себестоимость, пока вы её не подтвердите. Деньги за такую закупку остаются в сумме закупок фудкоста: они потрачены. Строки, загрузки и цены в базе не удаляются и не переписываются: меняется только статус. '+(sh?'Решения хранятся в общей базе и видны всем; «Журнал» общий.':'Решения хранятся на этом устройстве и записываются в «Журнал».')+'</p>'+'<p class="hint q5repnote">'+Q5_REPNOTE+'</p>'+q5StatusHtml()+q5MigHtml()+q5CfHtml()
    +'<div class="ptiles q5t">'+pTileHtml('В карантине',fmt(Q.rub,0)+' ₽',Q.n+' '+plural(Q.n,['строка','строки','строк'])+' · '+Q.pos+' поз. · не в расчёте',Q.n?'warnt':'')
    +pTileHtml('Подтверждено',fmt(OK.rub,0)+' ₽',OK.n+' строк · '+OK.pos+' поз. · в расчёте')+pTileHtml('Отклонено',fmt(RJ.rub,0)+' ₽',RJ.n+' строк · '+RJ.pos+' поз. · не в расчёте')
    +pTileHtml('Исправлено',fmt(FX.rub,0)+' ₽',FX.n+' строк · '+FX.pos+' поз. · в расчёте по исправленной цене')+(CN.n?pTileHtml('Загрузка отменена',fmt(CN.rub,0)+' ₽',CN.n+' строк · не в расчёте'):'')+(CF.n?pTileHtml('Конфликт',fmt(CF.rub,0)+' ₽',CF.n+' строк · не в расчёте до разрешения','warnt'):'')+'</div>'
    +q5CoverHtml(A.obj,per,cur)+q5CalcWarnHtml()
    +'<details class="pgroup q5cfg"'+(A.cfgOpen?' open':'')+'><summary>Пороги карантина</summary><div class="fgrid">'
    +'<label class="field w220"><span class="lbl">Цена за 1 г / 1 мл выше, ₽ <small>по умолчанию '+fmt(Q5_DEF.gram,0)+'</small></span><input type="number" min="0.1" step="0.1" data-act="q5Cfg" data-k="gram" value="'+C.gram+'"'+(edit?'':' disabled')+'></label>'
    +'<label class="field w220"><span class="lbl">Отклонение от медианы позиции, раз <small>по умолчанию '+fmt(Q5_DEF.med,1)+'</small></span><input type="number" min="1.1" step="0.1" data-act="q5Cfg" data-k="med" value="'+C.med+'"'+(edit?'':' disabled')+'></label>'
    +'<label class="field w220"><span class="lbl">Рост к прошлой закупке, раз <small>по умолчанию '+fmt(Q5_DEF.jump,1)+'</small></span><input type="number" min="1.1" step="0.1" data-act="q5Cfg" data-k="jump" value="'+C.jump+'"'+(edit?'':' disabled')+'></label>'
    +'<label class="field w220"><span class="lbl">Падение к прошлой закупке, раз <small>по умолчанию '+fmt(Q5_DEF.drop,1)+'; 1 — выключено</small></span><input type="number" min="1" step="0.1" data-act="q5Cfg" data-k="drop" value="'+C.drop+'"'+(edit?'':' disabled')+'></label>'
    +(edit?'<div class="field" style="align-self:flex-end"><button class="btn mini" data-act="q5CfgDef">По умолчанию</button></div>':'')+'</div>'
    +'<p class="hint">Также в карантин: нулевая или отрицательная цена, нет единицы, несовпадение единицы, другая позиция 1С (фасовка, жирность, сорт, вес/фас) — со своей причиной, без усреднения. Цена сравнивается с прошлой закупкой того же объекта. Если после закупки есть более поздняя без вопросов, решение не нужно: на цену она не влияет.</p></details>';
  if(!rowsMode)return h+q5PosListHtml(edit)+'</section>';
  h+='<div class="btns q5mode"><button class="btn mini" data-act="q5PosMode">← К позициям, ждущим решения</button></div>'
    +'<div class="fgrid q5f"><label class="field w220"><span class="lbl">Объект</span><select data-act="q5F" data-k="obj"><option value="">все</option>'+Object.keys(objs).map(function(k){return'<option value="'+esc(k)+'"'+(A.obj===k?' selected':'')+'>'+esc(objs[k])+'</option>';}).join('')+'</select></label>'
    +'<label class="field w180"><span class="lbl">Период</span><select data-act="q5F" data-k="per">'+(cur?'<option value="@cur"'+(per==='@cur'?' selected':'')+'>текущий: '+esc(cur.label)+'</option>':'')+'<option value=""'+(!per?' selected':'')+'>вся история</option>'+Object.keys(pers).sort().map(function(k){return'<option'+(per===k?' selected':'')+'>'+esc(k)+'</option>';}).join('')+'</select></label>'
    +'<label class="field w180"><span class="lbl">Статус</span><select data-act="q5F" data-k="st">'+[['q','в карантине'],['','все'],['ok','подтверждённые'],['rej','отклонённые'],['fix','исправленные'],['cancel','отменённая загрузка'],['cf','конфликт']].map(function(o){return'<option value="'+o[0]+'"'+(A.st===o[0]?' selected':'')+'>'+o[1]+'</option>';}).join('')+'</select></label>'
    +'<label class="field w220"><span class="lbl">Причина</span><select data-act="q5F" data-k="rsn"><option value="">любая</option>'+Object.keys(Q5_R).map(function(k){return'<option value="'+k+'"'+(A.rsn===k?' selected':'')+'>'+esc(Q5_R[k])+'</option>';}).join('')+'</select></label>'
    +((A.ing||A.row)?'<div class="field" style="align-self:flex-end"><button class="btn mini" data-act="q5FClr">Показать все строки'+(A.ing&&S.ings[A.ing]?' (сейчас: «'+esc(S.ings[A.ing].name)+'»)':'')+'</button></div>':'')+'</div>';
  if(edit)h+=q5MassHtml(F);
  h+='<p class="rgnote">Строк: <b>'+F.length+'</b> · '+money(F.reduce(function(a,x){return a+q5Rub(x.v);},0))+' ₽</p>';
  if(!F.length)return h+'<p class="muted">Строк нет.</p></section>';
  h+='<div class="scroll"><table class="fctab fcwrap q5tab"><thead><tr><th>Объект · период · загрузка</th><th>Поставщик · дата</th><th>Позиция 1С</th><th class="r">Кол-во</th><th class="r">Цена</th><th>С чем сравнивали</th><th class="r">Цена сравнения</th><th class="r">Отклонение</th><th class="r">Сумма, ₽</th><th>Причина</th><th>Статус</th><th>Влияние на себестоимость</th><th></th></tr></thead><tbody>';
  F.slice(0,A.n||150).forEach(function(x){h+=q5RowHtml(x,edit);});
  h+='</tbody></table></div>'+(F.length>(A.n||150)?'<div class="btns"><button class="btn mini" data-act="q5More">Показать ещё ('+(F.length-(A.n||150))+')</button></div>':'');
  return h+'</section>';
}
function q5Impact(x){
  if(x.s.old)return'на цену не влияет: есть более поздняя закупка или та же цена у другого объекта';
  if(!x.ph)return q5Out(x.s.s)?(x.s.s==='cancel'?'не в фудкосте: ':'в сумме закупок, но не в цене: ')+money(q5Rub(x.v))+' ₽':(x.s.s==='fix'?'в фудкосте по исправленным данным':'в фудкосте');
  var o=x.ing?q5Info(x.ing):null,nm=x.ing&&S.ings[x.ing]?S.ings[x.ing].name:'';
  if(!x.ing||!S.ings[x.ing])return'сырьё не связано';
  if(!o){var pk=pricePerKgRaw(S.ings[x.ing],curRegion());return q5Out(x.s.s)?'цена «'+nm+'» не из этой версии — себестоимость не меняется':'«'+nm+'»: '+(pk!==null?money(pk)+' ₽/кг':'нет цены')+' в расчёте';}
  return'в базе '+money(o.base)+' ₽/кг → в расчёте '+(o.eff!==null?money(o.eff)+' ₽/кг':'нет цены');
}
/* v106: метка «в расчёт / прежняя версия / не в расчёте / вне цены» у цены строки */
function q5PrevRoute(o){return!!o&&o.nq>0&&o.eff!==null&&/^прежняя активная версия/.test(o.how);}
function q5Route(x){
  if(!x.ph)return{k:'na',t:'вне цены'};
  if(x.s.s==='rej'||x.s.s==='cancel'||x.s.s==='cf')return{k:'out',t:'не в расчёте'};
  if(q5PrevRoute(x.ing?q5Info(x.ing):null))return{k:'prev',t:'прежняя версия'};
  if(x.s.s==='q')return{k:'out',t:'не в расчёте'};      /* v108: цена позиции идёт по другим строкам — сама строка в карантине не в расчёте */
  if(x.s.old)return{k:'out',t:'на цену не влияет'};
  return{k:'calc',t:'в расчёт'};
}
function q5RouteHtml(x){var r=q5Route(x);return'<small class="c1sub q5r q5r-'+r.k+'">'+r.t+'</small>';}
/* v106: предупреждение над таблицей — позиции, где в расчёте не последняя цена */
var Q5_REPNOTE='«Поступления» проверяют только явные ошибки строки: нулевую или отрицательную сумму, единицу измерения, цену за 1 г и разброс цены внутри отчётов объекта. Скачки и падения цены ищутся только в загрузках цен.';
var Q5_WARN='Пока строки не разобраны, себестоимость считается по прежней цене.';
/* 111.12: разница словами — «на 24% ниже», «в 2,9 раза выше»; '' — если разницы нет */
function q5Diff(now,next){
  if(!(now>0)||!(next>0)||q5Cent(now)===q5Cent(next))return'';
  var k=next/now,pc=Math.round(Math.abs(k-1)*100);
  if(k>=2)return'в '+dnum(k,1)+' раза выше';
  return(pc<1?'меньше чем на 1%':'на '+pc+'%')+(k>1?' выше':' ниже');
}
function q5WarnNums(o){var d=q5Diff(o.eff,o.raw);return'сейчас в расчёте '+money(o.eff)+' ₽/кг, если принять все закупки — '+money(o.raw)+' ₽/кг'+(d?' ('+d+')':'');}
function q5CalcWarnHtml(){
  var c=q5Map(),L=[];
  Object.keys(c.by).forEach(function(id){var o=q5Info(id);if(q5PrevRoute(o)&&o.eff>0)L.push({id:id,o:o,r:o.raw/o.eff});});
  if(!L.length)return'';
  L.sort(function(a,b){return b.r-a.r;});
  var nm=function(id){return S.ings[id]?S.ings[id].name:'';},t=L[0];
  var h='<div class="flag q5warn"><p><b>В расчёте не последняя цена: '+L.length+' поз.</b> '+Q5_WARN+' Самое большое расхождение: «'+esc(nm(t.id))+'» — '+q5WarnNums(t.o)+'. <button class="btn mini" data-act="q5Pos" data-g="'+esc(t.id)+'">Показать строки</button></p>';
  if(L.length>1)h+='<ul class="fcsrc">'+L.slice(1,3).map(function(x){return'<li>«'+esc(nm(x.id))+'» — '+q5WarnNums(x.o)+' · <button class="btn mini" data-act="q5Pos" data-g="'+esc(x.id)+'">Показать строки</button></li>';}).join('')+'</ul>';
  if(L.length>3)h+='<p class="hint">и ещё '+(L.length-3)+' '+plural(L.length-3,['позиция','позиции','позиций'])+'</p>';
  return h+'</div>';
}
/* ---- v107, этап 2: решение по позиции. Хранение — по строкам (st[<id строки>]), как у q5Decide; журнал — одна запись типа nm ---- */
function q5Dm(iso){var m=/^\d{4}-(\d{2})-(\d{2})$/.exec(String(iso||''));return m?m[2]+'.'+m[1]:String(iso||'');}
function q5Cent(v){return v==null?null:Math.round(v*100)/100;}
function q5RowSlug(v){var b=S.cfg[v.bid];return b?phSlug(phObjOf(b)):'';}
function q5RowObj(v){var b=S.cfg[v.bid];return b?(phObjOf(b)||'без объекта'):'';}
/* позиции, ждущие решения: сырьё, у которого в последней загрузке есть строки в карантине */
function q5PosList(){
  var c=q5Map(),out=[],other=0,otherRub=0,seen={};
  Object.keys(c.by).forEach(function(id){
    var o=q5Info(id);
    if(o&&o.nq>0){
      var ver=o.rows.filter(function(v){return q5St(v).s!=='cancel';}),q=ver.filter(function(v){return q5St(v).s==='q';});
      ver.forEach(function(v){seen[v.id]=1;});
      out.push({id:id,o:o,ver:ver,nq:q.length,rub:q.reduce(function(a,v){return a+q5Rub(v);},0)});
    }
  });
  q5Rows().forEach(function(x){if(x.s.s==='q'&&!seen[x.v.id]){other++;otherRub+=q5Rub(x.v);}});
  out.sort(function(a,b){return b.rub-a.rub;});
  return{list:out,other:other,otherRub:otherRub};
}
/* варианты: цены — тем же c1Pick с правилом загрузки; строки — что запишется */
/* v109: основание цены варианта — по правилу загрузки (тот же c1Pick): дата последней закупки, вес или число закупок */
function q5Basis(lines,rule){
  var PT=q5Parts(lines);
  if(PT.length>1&&PT.every(function(x){return x.rule==='last';})){var bl='';lines.forEach(function(l){if(l.d>bl)bl=l.d;});
    return'последняя закупка '+fcIsoRu(bl)+'. По объектам: '+PT.map(function(x){var od='';x.ln.forEach(function(l){if(l.d>od)od=l.d;});return(phObjOf(S.cfg[x.bid])||'без объекта')+' — '+(x.pr!==null?money(x.pr)+' ₽/кг':'нет цены')+', '+q5Dm(od);}).join('; ');}
  if(PT.length>1)return'средняя по объектам с учётом объёма: '+PT.map(function(x){return(phObjOf(S.cfg[x.bid])||'без объекта')+' — '+(x.pr!==null?money(x.pr)+' ₽/кг':'нет цены')+', '+dnum(x.kg,3)+' кг';}).join('; ');
  var n=lines.length,kg=lines.reduce(function(a,l){return a+(l.kg||0);},0);
  if(rule==='last'){var ld='';lines.forEach(function(l){if(l.d>ld)ld=l.d;});var ls=lines.filter(function(l){return l.d===ld;}),pr=c1Pick(ls,'last');
    return'взята закупка '+fcIsoRu(ld)+(ls.length>1?' ('+ls.length+' в этот день)':'')+' — '+(pr!==null?money(pr)+' ₽/кг':'нет цены')+'; закупок в расчёте '+n;}
  if(rule==='min')return'самая низкая из '+n+' '+plural(n,['закупки','закупок','закупок'])+' в расчёте';
  return n+' '+plural(n,['закупка','закупки','закупок'])+' в расчёте, '+dnum(kg,3)+' кг';
}
function q5PosVars(P){
  var o=P.o,rule=PH_RULES[o.b.rule]?o.b.rule:'avg',RN=PH_RULES[rule],ver=P.ver,lastR=ver.every(function(v){return v.rule==='last';}),stale=lastR?[]:ver.filter(function(v){return!!v.stale;}),rest=ver.filter(function(v){return stale.indexOf(v)<0;});
  var L=function(list,pk){return list.map(function(v){return q5Line(v,pk&&stale.indexOf(v)>-1?pk:v.pk);});};
  var dates=function(list){return list.map(function(v){return q5Dm(v.d);}).join(', ');};
  var V=[],many=q5Parts(L(ver)).length>1;
  if(many)RN+=lastR?' среди всех объектов':' по каждому объекту';
  if(rest.length){
    V.push({k:'rest',t:RN+(stale.length?', старые исключить':''),p:q5Cent(q5Pick(L(rest))),
      plan:rest.map(function(v){return{v:v,s:'ok'};}).concat(stale.map(function(v){return{v:v,s:'rej'};})),
      note:q5Basis(L(rest),rule)+(stale.length?', '+(stale.length>1?'закупки ':'закупка ')+dates(stale)+' не '+(stale.length>1?'входят':'входит'):'')});
    if(stale.length){
      var last=rest.slice().sort(function(a,b){return a.d<b.d?-1:(a.d>b.d?1:0);})[rest.length-1],lp=last.pk;
      V.push({k:'fixOld',t:RN+', старые по последней цене',p:q5Cent(q5Pick(L(ver,lp))),
        plan:rest.map(function(v){return{v:v,s:'ok'};}).concat(stale.map(function(v){return{v:v,s:'fix',p:q5Cent(lp)};})),
        note:q5Basis(L(ver,lp),rule)+', у '+(stale.length>1?'закупок ':'закупки ')+dates(stale)+' цена исправлена на '+money(lp)+' ₽/кг (последняя закупка '+q5Dm(last.d)+')'});
    }
  }
  V.push({k:'all',t:'Принять всё как есть',p:q5Cent(q5Pick(L(ver))),plan:ver.map(function(v){return{v:v,s:'ok'};}),
    note:q5Basis(L(ver),rule)+(stale.length?', включая '+dates(stale)+' по '+stale.map(function(v){return money(v.pk);}).join(', ')+' ₽/кг':'')});
  /* одинаковая цена — один вариант с пометкой; почему совпали — по правилу загрузки */
  var W=[];V.forEach(function(x){var same=W.filter(function(y){return y.p===x.p;})[0];if(same)same.same=(same.same||[]).concat(x.t);else W.push(x);});
  W.forEach(function(x){if(x.same)x.why=many?'других вариантов цены по этим закупкам нет':rule==='last'?'цену задаёт последняя закупка периода, более ранние на неё не влияют':(rule==='min'?'цену задаёт самая низкая закупка, остальные на неё не влияют':'цены совпали');});
  /* 111.12: отложенная закупка — ошибка в отчёте или другой товар: убрать её из расчёта одним решением (строки отклоняются, исходные данные остаются) */
  var qr=ver.filter(function(v){return q5St(v).s==='q';}),left=ver.filter(function(v){return!q5Out(q5St(v).s);});
  if(qr.length&&left.length)W.push({k:'drop',t:'Убрать отложенные закупки',p:o.eff,plan:qr.map(function(v){return{v:v,s:'rej'};}),
    note:'Если это ошибка в отчёте или другой товар. В цену не войдут: '+qr.map(function(v){return q5Dm(v.d)+', '+(v.sup||'без поставщика')+(many?', '+q5RowObj(v):'')+' — '+money(v.pk)+' ₽/кг, '+fmt(v.q,3)+' кг';}).join('; ')+'. Из расходов фудкоста закупки не пропадут: деньги потрачены'});
  W.push({k:'keep',t:'Решить позже',p:o.eff,plan:[],note:'Ничего не записывается: строки остаются в карантине, в расчёт продолжит идти '+(o.eff!==null?money(o.eff)+' ₽/кг':'прежняя версия (цены нет)')+'; раздел будет напоминать'});
  return W;
}
/* строки, которые действительно изменятся (активная строка без причин уже в расчёте — «подтверждать» её не нужно) */
function q5PosChanges(plan){
  return plan.filter(function(c){var st=q5St(c.v),s=st.s;
    if(c.s==='ok')return s!=='ok'&&s!=='act';
    if(c.s==='fix')return!(s==='fix'&&st.e&&st.e.p===c.p);
    return s!==c.s;});
}
function q5PosWrite(id,V,why,sim){
  var d=q5Db(),now=Date.now(),by=q5Who(),ch=q5PosChanges(V.plan),prevs={},rows=[];
  ch.forEach(function(c){var v=c.v,sk=q5Key(v),prev=d.st[sk]||null,e={pk:q5Cent(v.pk),s:c.s,by:by,at:now,why:String(why||'').slice(0,300),nm:String(v.nm).slice(0,200),obj:q5RowSlug(v),bid:v.bid,d:v.d};
    if(c.s==='fix')e.p=c.p;
    d.st[sk]=e;rows.push(sk);if(prev)prevs[sk]=prev;});
  q5Db.ver++;q5Map.c=null;
  return{at:now,rows:rows,prevs:prevs,ch:ch};
}
/* предпросмотр: цена в расчёте после решения (через тот же q5Info) и число карт с этим сырьём (тот же обход, что в q5Measure) */
function q5PosPv(P,V){
  var A=q5S(),key=P.id+'|'+V.k+'|'+q5Db.ver;
  if(A.posPv&&(A.posPv.key===key||A.posPv.key2===key))return A.posPv;
  var g=curRegion(),ing=S.ings[P.id],before=ing?pricePerKg(ing,g):null,after=before,sn=q5Snap();
  try{q5PosWrite(P.id,V,'',true);q5Map.c=null;after=ing?pricePerKg(ing,g):null;}finally{q5Restore(sn);q5Map.c=null;}
  var n=0;Object.keys(S.recipes||{}).forEach(function(rid){var r=S.recipes[rid];if(!r||!r.rows||r.arch)return;var c;try{c=costOf(r,S.ings,1,g);}catch(e){return;}if(c.rows.some(function(x){return x.ing===P.id;}))n++;});
  A.posPv={key:key,key2:P.id+'|'+V.k+'|'+q5Db.ver,before:before,after:after,n:n,ch:q5PosChanges(V.plan).length};      /* key2 — версия после отката симуляции */
  return A.posPv;
}
function q5PosListHtml(edit){
  var A=q5S(),R=q5PosList(),L=R.list,nq=0,rub=0;
  L.forEach(function(P){nq+=P.nq;rub+=P.rub;});
  var h='<div class="q5possum" id="q5PosSum"><p><b>Требуют решения: '+L.length+' '+plural(L.length,['позиция','позиции','позиций'])+'</b> · '+nq+' '+plural(nq,['закупка','закупки','закупок'])+' · '+money(rub)+' ₽ '
    +'<button class="btn mini" data-act="q5Rows">Показать все строки</button></p>'
    +(R.other?'<p class="hint">Ещё '+R.other+' '+plural(R.other,['строка','строки','строк'])+' в карантине на '+money(R.otherRub)+' ₽ — не из последней загрузки цен (строки «Поступлений», прежние загрузки, сырьё с ручной ценой): они в построчной таблице.</p>':'')+'</div>';
  if(!L.length)return h+'<p class="muted">Позиций, ждущих решения, нет.</p>';
  L.forEach(function(P){h+=q5PosHtml(P,edit);});
  return h;
}
function q5PosHtml(P,edit){
  var A=q5S(),o=P.o,id=P.id,nm=S.ings[id]?S.ings[id].name:id,V=q5PosVars(P),pick=(A.posPick||{})[id]||'',Vp=V.filter(function(x){return x.k===pick;})[0]||null;
  var stale=P.ver.filter(function(v){return!!v.stale;}),fresh=P.ver.filter(function(v){return stale.indexOf(v)<0;}),fr=fresh.length?fresh:P.ver;
  var mn=Math.min.apply(null,fr.map(function(v){return v.pk;})),mx=Math.max.apply(null,fr.map(function(v){return v.pk;}));
  var c1=[],objs=[];P.ver.forEach(function(v){if(c1.indexOf(v.nm)<0)c1.push(v.nm);var on=q5RowObj(v);if(objs.indexOf(on)<0)objs.push(on);});
  var bad=P.ver.filter(function(v){var st=q5St(v);return st.s==='cf'||st.pend;}).length;
  var h='<div class="q5pos" data-ing="'+esc(id)+'"><div class="q5posh"><div><b class="q5pn">'+esc(nm)+'</b><small class="c1sub">Позиция 1С: «'+c1.map(esc).join('», «')+'» · '+esc(objs.join(', '))+' · '+esc(phLabel(o.b))+'<br>Правило загрузки: '+esc(PH_RULES[o.b.rule]||PH_RULES.avg)+'</small></div><span class="tstat bad">Нужно решение</span></div>'
    +'<div class="ptiles q5nums">'+pTileHtml('В расчёте сейчас',o.eff!==null?money(o.eff)+' ₽/кг':'нет цены',o.how,'q5now')+pTileHtml('Если принять все закупки',money(o.raw)+' ₽/кг',q5Diff(o.eff,o.raw))
    +pTileHtml('Последние закупки',(mn===mx?money(mn):money(mn)+'–'+money(mx))+' ₽/кг',stale.length&&fresh.length?'без закупок по цене до роста ('+stale.map(function(v){return q5Dm(v.d);}).join(', ')+')':P.ver.length+' '+plural(P.ver.length,['закупка','закупки','закупок']))+'</div>';
  if(o.eff!==null&&q5Cent(o.eff)!==q5Cent(o.raw)){var wn=q5WarnNums(o);h+='<p class="flag q5warn">'+(q5PrevRoute(o)?Q5_WARN+' '+wn.charAt(0).toUpperCase()+wn.slice(1):'Часть закупок отложена на проверку: '+wn)+'.</p>';}
  h+='<p class="q5ask"><b>Какую цену «'+esc(nm)+'» взять в расчёт за '+esc(phLabel(o.b))+'?</b></p><div class="q5opts" role="radiogroup">';
  V.forEach(function(x){h+='<label class="q5opt'+(pick===x.k?' sel':'')+'"><input type="radio" name="q5pp-'+esc(id)+'" data-act="q5PosPick" data-g="'+esc(id)+'" value="'+x.k+'"'+(pick===x.k?' checked':'')+(edit?'':' disabled')+'><span><b>'+(x.p!==null?money(x.p)+' ₽/кг':'нет цены')+' — '+esc(x.t)+'</b>'+(x.same?' <small class="c1sub">(то же даёт: '+esc(x.same.join('; '))+(x.why?' — '+esc(x.why):'')+')</small>':'')+'<small class="c1sub">'+esc(x.note)+'</small></span></label>';});
  h+='</div>';
  if(Vp){
    if(Vp.k==='keep')h+='<p class="q5conseq">Ничего не меняется: в расчёте остаётся '+(o.eff!==null?money(o.eff)+' ₽/кг':'прежняя версия')+'.</p>';
    else{var pv=q5PosPv(P,Vp);h+='<p class="q5conseq"><b>После решения:</b> цена в расчёте станет <b>'+(pv.after!==null?money(pv.after)+' ₽/кг':'—')+'</b> вместо '+(pv.before!==null?money(pv.before):'—')+'. Затрагиваются карты блюд: <b>'+pv.n+'</b>. Решение запишется по '+pv.ch+' '+plural(pv.ch,['строке','строкам','строкам'])+'.</p>';}
  }
  if(edit){
    if(bad)h+='<p class="hint warnt">По '+bad+' '+plural(bad,['строке','строкам','строкам'])+' есть конфликт или решение ждёт отправки — решите их в построчной таблице.</p>';
    else if(Vp&&Vp.k!=='keep')h+='<label class="field"><span class="lbl">Причина (обязательно)</span><textarea rows="2" maxlength="300" data-act="q5PosWhy" data-g="'+esc(id)+'">'+esc((A.posWhy||{})[id]||'')+'</textarea></label>';
    h+='<div class="btns"><button class="btn mini primary" data-act="q5PosGo" data-g="'+esc(id)+'"'+(Vp&&Vp.k!=='keep'&&!bad?'':' disabled')+'>Применить</button><button class="btn mini" data-act="q5PosKeep" data-g="'+esc(id)+'">Оставить как есть</button></div>';
  }
  /* раскрытие строк: даты, цены, количество, метки, как учтено */
  var plan={};if(Vp)Vp.plan.forEach(function(c){plan[c.v.id]=c.s;});
  var op=!!(A.posOpen||{})[id];
  h+='<div class="q5posrows"><button class="btn mini" data-act="q5PosOpen" data-g="'+esc(id)+'" aria-expanded="'+op+'">'+(op?'Скрыть поставки':'Поставки по объектам')+' ('+P.ver.length+')</button>';
  if(!op)return h+'</div></div>';
  h+='<div class="scroll"><table class="fctab"><thead><tr><th>Дата</th><th>Поставщик</th><th class="r">Кол-во</th><th class="r">Цена</th><th class="r">Сумма</th><th>Что заметно</th><th>Статус</th><th>Как учтено'+(Vp&&Vp.k!=='keep'?' <small>(в выбранном варианте)</small>':'')+'</th></tr></thead><tbody>';
  /* 111.12: поставки сгруппированы по объектам: видно, у кого, когда и почём куплено — ошибку в отчёте легче найти */
  var byObj={},ordObj=[];P.ver.forEach(function(v){var on=q5RowObj(v);if(!byObj[on]){byObj[on]=[];ordObj.push(on);}byObj[on].push(v);});
  ordObj.forEach(function(on){
  var gl=byObj[on],gk=0,gs=0;gl.forEach(function(v){gk+=v.q||0;gs+=q5Rub(v);});
  h+='<tr class="q5obj"><th colspan="8" scope="rowgroup">'+esc(on)+' <small class="c1sub">'+gl.length+' '+plural(gl.length,['закупка','закупки','закупок'])+' · '+fmt(gk,3)+' кг · '+money(gs)+' ₽</small></th></tr>';
  gl.slice().sort(function(a,b){return a.d<b.d?-1:(a.d>b.d?1:0);}).forEach(function(v){
    var st=q5St(v),isOld=stale.indexOf(v)>-1,inc;
    if(Vp&&Vp.k!=='keep'){var ns=plan[v.id];inc=ns==='rej'?'не входит':(ns==='fix'?'входит по исправленной цене':'входит');}
    else inc=st.old?'на цену не влияет':q5Out(st.s)||q5PrevRoute(o)?'не входит':(st.s==='fix'?'входит по исправленной цене':'входит');
    h+='<tr data-q5r="'+esc(v.id)+'"><td>'+fcIsoRu(v.d)+'</td><td>'+esc(v.sup||'без поставщика')+'</td><td class="r">'+fmt(v.q,3)+' кг</td><td class="r">'+(st.s==='q'?'<b class="warnt">'+money(v.pk)+' ₽/кг</b>':money(v.pk)+' ₽/кг')+'</td><td class="r">'+money(q5Rub(v))+' ₽</td><td>'+(isOld?'<span class="c1sub warnt"><b>цена до роста</b></span>':(v.qr&&v.qr.length?'<small class="warnt">'+v.qr.map(function(x){return esc(x.t);}).join('; ')+'</small>':'—'))+'</td><td><span class="tstat '+({q:'bad',ok:'ok',rej:'neutral',fix:'ok',act:'muted',cf:'bad'}[st.s]||'muted')+'">'+esc(Q5_ST[st.s])+'</span></td><td><small>'+inc+'</small></td></tr>';
  });
  });
  return h+'</tbody></table></div></div></div>';
}
function q5PosApply(id,why){
  var R=q5PosList(),P=R.list.filter(function(x){return x.id===id;})[0];if(!P)return null;
  var A=q5S(),V=q5PosVars(P).filter(function(x){return x.k===(A.posPick||{})[id];})[0];if(!V||V.k==='keep')return null;
  if(q5PosChanges(V.plan).length>150){flash('Строк слишком много для одного решения: решите построчно');return null;}
  var o=P.o,nm=S.ings[id]?S.ings[id].name:id,p0=o.eff,W=q5PosWrite(id,V,why,false);
  var cnt={};W.ch.forEach(function(c){cnt[c.s]=(cnt[c.s]||0)+1;});
  var sum=['ok','rej','fix'].filter(function(k){return cnt[k];}).map(function(k){return{ok:'подтверждено',rej:'отклонено',fix:'исправлено'}[k]+' '+cnt[k];}).join(', ');
  var objs=[];P.ver.forEach(function(v){var on=q5RowObj(v);if(objs.indexOf(on)<0)objs.push(on);});
  q5Log({type:'nm',at:W.at,pos:1,ing:id,nm:nm,objName:objs.join(', '),period:phLabel(o.b),row:'',rows:W.rows,n:W.rows.length,p:V.p,p0:p0,prevs:W.prevs,var:V.k,
    from:'в расчёте '+(p0!==null?money(p0)+' ₽/кг':'нет цены'),to:(V.p!==null?money(V.p)+' ₽/кг':'—')+' · '+V.t,why:String(why||''),st:'решение по позиции: '+(sum||'изменений нет')+' ('+W.rows.length+' '+plural(W.rows.length,['строка','строки','строк'])+')'});
  return W;
}
/* запись журнала для отмены по строке: своя запись строки или запись решения по позиции (ид «запись|строка») */
function q5LgRow(ref){
  var d=q5Db(),i=String(ref).indexOf('|');
  if(i<0)return d.log.filter(function(x){return x.id===ref;})[0]||null;
  var lid=ref.slice(0,i),row=ref.slice(i+1),lg=d.log.filter(function(x){return x.id===lid;})[0];
  if(!lg||!lg.rows||lg.rows.indexOf(row)<0)return null;
  var v=FC_PH_BYID[row]||{},cur=d.st[row]||{};
  return{id:ref,type:'nm',row:row,nm:v.nm||cur.nm||lg.nm,d:v.d||cur.d||'',at:lg.at,by:lg.by,prev:(lg.prevs&&lg.prevs[row])||null,ing:lg.ing,objName:lg.objName,period:lg.period,file:'',bid:v.bid||'',from:lg.from,to:lg.to};
}
function q5RowHtml(x,edit){
  var v=x.v,A=q5S(),stc={q:'bad',ok:'ok',rej:'neutral',fix:'ok',cancel:'neutral',act:'muted',cf:'bad'}[x.s.s],e=x.s.s==='cf'?null:x.s.e,pd=x.s.pend;
  var unit=x.ph?'кг':(v.u||'нет единицы');
  var h='<tr class="q5row'+(x.s.s==='q'?' q5q':'')+'" data-q5="'+esc(v.id)+'"><td>'+esc(x.objName)+'<small class="c1sub">'+esc(x.period)+' · '+esc(x.ph?'загрузка цен':'отчёт «Поступления»')+(x.file?' «'+esc(x.file)+'»':'')+'</small>'+(x.ph?'':'<small class="c1sub" title="'+esc(Q5_REPNOTE)+'">только явные ошибки; скачки цены — по загрузкам цен</small>')+'</td>'
    +'<td>'+esc(v.sup||'без поставщика')+'<small class="c1sub">'+fcIsoRu(v.d)+'</small></td><td><b>'+esc(v.nm)+'</b>'+(x.link?'<small class="c1sub">сырьё: '+esc(S.ings[x.link].name)+'</small>':'<small class="c1sub warnt">без связи с сырьём</small>')+'</td>'
    +'<td class="r">'+(v.q!=null?fmt(v.q,3):'—')+' '+esc(unit)+'</td><td class="r">'+(x.pk!=null?money(x.pk)+' ₽/кг':'—')+q5RouteHtml(x)+'</td>'
    +'<td>'+(x.ref&&x.refHow?esc(x.refHow):'—')+'</td><td class="r">'+(x.ref?money(x.ref)+' ₽/кг':'—')+'</td><td class="r">'+(x.kk?(x.kk>=1?'×'+dnum(x.kk,2):'в '+dnum(1/x.kk,2)+' раза ниже'):'—')+'</td>'
    +'<td class="r">'+(v.s!=null?money(v.s):'—')+'</td><td>'+(x.ph&&x.v.stale?'<small class="c1sub warnt"><b>цена до роста</b></small><br>':'')+'<small>'+esc(x.qr.map(function(r){return r.t;}).join('; ')||'причин нет')+'</small></td>'
    +'<td><span class="tstat '+stc+'">'+esc(Q5_ST[x.s.s])+'</span> '+cmIcoHtml(cmObjRow(v.id,v.nm,x.objName,x.period,x.file),'ico')+(x.s.s==='cf'?'<small class="c1sub warnt">'+x.s.e.cf.map(function(a){return esc(q5AltLabel('st:',a.v))+' — '+esc(a.by)+', '+esc(q5Ago(a.sa||a.at))+(a.dev?' · '+esc(a.dev):'')+(edit&&!pd?' <button class="btn mini" data-act="q5CfPick" data-k="st:'+esc(v.id)+'" data-g="'+esc(a.id)+'">Оставить это</button>':'');}).join('<br>')+'</small>':'')+(pd?'<small class="c1sub q5pend"><b>ожидает отправки:</b> '+esc(q5AltLabel('st:',pd.v))+' ('+esc(pd.by)+', '+esc(pfDate(pd.at))+') — в расчёт войдёт после сохранения в общей базе</small>':'')+(e?'<small class="c1sub">'+esc(e.by)+', '+esc(pfDate(e.at))+(e.dev?' · '+esc(e.dev):'')+(e.why?' · '+esc(e.why):'')+(e.s==='fix'?' · '+(e.p>0?money(e.p)+' ₽':'')+(e.u?' '+esc(e.u):''):'')+'</small>':'')+(x.s.rb?'<small class="c1sub">'+esc(x.s.rb.by)+', '+esc(pfDate(x.s.rb.at))+'</small>':'')+'</td>'
    +'<td><small>'+esc(q5Impact(x))+'</small></td><td class="fcra">';
  if(edit&&x.s.s!=='cancel'&&x.s.s!=='cf'&&!pd){
    h+=(x.s.s!=='ok'?'<button class="btn mini" data-act="q5Ed" data-k="ok" data-q5="'+esc(v.id)+'">Подтвердить</button>':'')
      +(x.s.s!=='rej'?'<button class="btn mini" data-act="q5Ed" data-k="rej" data-q5="'+esc(v.id)+'">Отклонить</button>':'')
      +'<button class="btn mini" data-act="q5Ed" data-k="fix" data-q5="'+esc(v.id)+'">Исправить цену/единицу</button>'
      +(x.s.s==='q'?'<button class="btn mini" data-act="q5Keep" data-q5="'+esc(v.id)+'">Оставить в карантине</button>':'')
      +'<button class="btn mini" data-act="q5Ed" data-k="link" data-q5="'+esc(v.id)+'">Связать с сырьём</button>'
      +(e?'<button class="btn mini" data-act="q5Undo" data-q5="'+esc(v.id)+'">Отменить решение…</button>':'');
  }
  h+='</td></tr>';
  if(A.ed===v.id)h+='<tr class="fcred"><td colspan="13">'+q5EdHtml(x)+'</td></tr>';
  if(A.pv&&A.pv.kind==='undoRow'&&A.pv.id===v.id)h+='<tr class="fcred"><td colspan="13">'+q5PvHtml()+'</td></tr>';
  return h;
}
function q5EdHtml(x){
  var A=q5S(),k=A.edk,v=x.v;
  if(k==='link'){(nmRelink.names||(nmRelink.names={}))[normKey(v.nm)]=v.nm;
    return'<div class="nmask"><p><b>Связать «'+esc(v.nm)+'» с сырьём</b> — по правилам этапа 4: решение действует для всех строк этой позиции 1С и пишется в журнал.</p><div class="fgrid">'+pickerHtml('nmIng','nmq:'+normKey(v.nm),x.link||'','Сырьё для «'+v.nm+'»','Поиск по базе…','')+'</div><div class="btns"><button class="btn mini" data-act="q5EdX">Закрыть</button></div></div>';}
  var t={ok:'Подтвердить цену: строка войдёт в себестоимость и фудкост',rej:'Отклонить цену: в цену сырья закупка не войдёт, в сумме закупок фудкоста останется',fix:'Исправить цену или единицу: в расчёт войдёт исправленное значение, исходная строка сохранится'}[k];
  return'<div class="nmask" id="q5Ed"><p><b>'+esc(t)+'.</b> '+esc(v.nm)+', '+fcIsoRu(v.d)+', '+(v.s!=null?money(v.s)+' ₽':'')+'</p>'
    +(x.qr.length?'<p class="warnt">Причины: '+esc(x.qr.map(function(r){return r.t;}).join('; '))+'</p>':'')
    +(k==='fix'?'<div class="fgrid"><label class="field w180"><span class="lbl">'+(x.ph?'Цена, ₽/кг':'Цена за единицу, ₽')+'</span><input type="number" min="0" step="0.01" data-act="q5EdIn" data-k="p" data-fk="q5p" value="'+esc(A.p)+'"></label>'
      +(x.ph?'':'<label class="field w140"><span class="lbl">Единица</span><select data-act="q5EdIn" data-k="u"><option value="">как в отчёте ('+esc(v.u||'нет')+')</option>'+['кг','г','л','мл','шт','уп'].map(function(u){return'<option'+(A.u===u?' selected':'')+'>'+u+'</option>';}).join('')+'</select></label>')+'</div>':'')
    +'<label class="field"><span class="lbl">Причина'+(k==='ok'?' (обязательно)':'')+'</span><textarea rows="2" maxlength="300" data-act="q5EdIn" data-k="why" data-fk="q5why">'+esc(A.why||'')+'</textarea></label>'
    +'<div class="btns" style="margin-top:6px"><button class="btn mini primary" data-act="q5Go" data-q5="'+esc(v.id)+'">'+({ok:'Подтвердить',rej:'Отклонить',fix:'Сохранить исправление'}[k])+'</button><button class="btn mini" data-act="q5EdX">Отмена</button></div></div>';
}
/* массовое подтверждение: одна причина, предпросмотр, причина решения */
function q5MassHtml(F){
  var A=q5S(),q=F.filter(function(x){return x.s.s==='q';}),rs={};
  q.forEach(function(x){x.qr.forEach(function(r){rs[r.k]=(rs[r.k]||0)+1;});});
  var ks=Object.keys(rs);if(!ks.length)return'';
  var h='<div class="btns q5m"><span class="muted">Массово подтвердить строки с одной причиной:</span>'+ks.map(function(k){return'<button class="btn mini" data-act="q5Mass" data-k="'+k+'">'+esc(Q5_R[k])+' · '+rs[k]+'…</button>';}).join('')+'</div>';
  if(A.mass){
    var L=q.filter(function(x){return x.qr.length===1&&x.qr[0].k===A.mass;}),other=q.filter(function(x){return x.qr.some(function(r){return r.k===A.mass;})&&x.qr.length>1;}).length,S2=q5Sum(L);
    h+='<div class="nmask" id="q5MassPv"><p><b>Предпросмотр:</b> подтвердить '+S2.n+' '+plural(S2.n,['строку','строки','строк'])+' ('+S2.pos+' поз.) на '+money(S2.rub)+' ₽ с причиной «'+esc(Q5_R[A.mass])+'».'+(other?' Строки, где есть и другие причины ('+other+'), не входят.':'')+'</p>'
      +'<ul class="fcsrc">'+L.slice(0,30).map(function(x){return'<li>'+esc(x.objName)+' · '+fcIsoRu(x.v.d)+' · '+esc(x.v.nm)+' · '+(x.pk!=null?money(x.pk)+' ₽/кг':'')+' · '+money(q5Rub(x.v))+' ₽</li>';}).join('')+(L.length>30?'<li>и ещё '+(L.length-30)+'</li>':'')+'</ul>'
      +'<label class="field"><span class="lbl">Причина (обязательно)</span><textarea rows="2" maxlength="300" data-act="q5MWhy" data-fk="q5mwhy">'+esc(A.mWhy||'')+'</textarea></label>'
      +'<div class="btns"><button class="btn mini primary" data-act="q5MassGo"'+(L.length?'':' disabled')+'>Подтвердить '+L.length+'</button><button class="btn mini" data-act="q5MassX">Отмена</button></div></div>';
  }
  return h;
}
/* покрытие: сумма вне карантина и в карантине */
function q5CoverHtml(obj,per,cur){
  var g=curRegion(),act=0,q=0,rj=0;
  var objs={};phList(S.cfg,g).forEach(function(b){objs[phSlug(phObjOf(b))]=1;});
  Object.keys(objs).forEach(function(sl){if(obj&&sl!==obj)return;fcPhAll(sl).rows.forEach(function(v){if(per&&!(per==='@cur'?(cur&&fcOverlap(v.bfrom,v.bto,cur.from,cur.to)):phLabel({from:v.bfrom,to:v.bto})===per))return;var st=q5St(v),s=st.s;if(s==='q')q+=v.s;else if(q5Out(s))rj+=v.s;else act+=(s==='fix'&&st.e.p>0)?st.e.p*v.q:v.s;});});
  var all=act+q+rj;if(!all)return'';
  var pc=function(x){return' · '+fmt(x/all*100,1)+' %';};
  return'<dl class="kv q5cov" id="q5Cov"><div><dt>Загрузки цен: в расчёте</dt><dd><b>'+money(act)+'</b> ₽'+pc(act)+'</dd></div><div><dt>В карантине</dt><dd><b>'+money(q)+'</b> ₽'+pc(q)+'</dd></div><div><dt>Отклонено и отменено</dt><dd><b>'+money(rj)+'</b> ₽'+pc(rj)+'</dd></div></dl>';
}
function q5Find(id){var L=q5Rows();for(var i=0;i<L.length;i++)if(L[i].v.id===id)return L[i];return null;}

/* текущий период: период самой поздней загрузки цен или отчёта «Поступления» в регионе */
function q5CurPer(){
  var g=curRegion(),best=null;
  try{phList(S.cfg,g).forEach(function(b){if(!b.from||!b.to)return;if(!best||b.to>best.to||(b.to===best.to&&(b.at||0)>best.at))best={from:b.from,to:b.to,at:b.at||0,label:phLabel(b)};});}catch(e){}
  if(S.fc&&S.fc.ld)Object.keys(S.fc.batches).forEach(function(k){var b=S.fc.batches[k];if(b.type!=='receipts'||!b.from||!b.to||(b.reg&&b.reg!==fcReg()))return;if(!best||b.to>best.to)best={from:b.from,to:b.to,at:b.at||0,label:fcIsoRu(b.from)+' – '+fcIsoRu(b.to)};});
  return best;
}
/* ---- журнал ---- */
function q5Events(){
  var g=curRegion(),ev=[],d=q5Db(),bs=phList(S.cfg,g);
  bs.forEach(function(b){
    var bid=phId(b.region,b.from,b.to,b.obj),n=0,rub=0,rb=d.rb[bid];b.it.forEach(function(x){n+=x.ln.length;rub+=phSpend(x);});
    ev.push({at:b.at||0,by:b.by||'не записано (загрузка до v102)',type:'load',obj:phObjOf(b)||'без объекта',period:phLabel(b),file:b.file||'',bid:bid,row:'',nm:'',from:'',to:n+' строк · '+b.it.length+' поз. · '+money(rub)+' ₽',why:'',st:rb?'отменена: '+rb.by+', '+pfDate(rb.at):(d.prop[bid]?'предложен откат: '+d.prop[bid].by:'активна'),act:'rb',ref:bid});
    b.it.forEach(function(x){if(x.pv>0&&Math.abs(x.pv-x.pr)>=0.01)ev.push({at:b.at||0,by:b.by||'не записано',type:'price',obj:phObjOf(b)||'без объекта',period:phLabel(b),file:b.file||'',bid:bid,row:'',nm:(S.ings[x.ing]?S.ings[x.ing].name:x.ing),from:money(x.pv)+' ₽/кг',to:money(x.pr)+' ₽/кг',why:'',st:(function(){var o=q5Info(x.ing);return o&&o.b&&o.b.from===b.from?'в расчёте '+(o.eff!==null?money(o.eff)+' ₽/кг':'нет цены')+' ('+o.how+')':(rb?'загрузка отменена':'в расчёте');})()});});
    fcPhAll(phSlug(phObjOf(b))).rows.forEach(function(v){if(v.bid!==bid||!v.qr.length)return;var s=q5St(v);ev.push({at:b.at||0,by:'автоматически',type:'quar',obj:phObjOf(b)||'без объекта',period:phLabel(b),file:b.file||'',bid:bid,row:v.id,nm:v.nm,from:'',to:money(v.pk)+' ₽/кг · '+money(v.s)+' ₽',why:v.qr.map(function(r){return r.t;}).join('; '),st:Q5_ST[s.s]});});
  });
  /* v102.1: отчёты «Поступления» — загрузки, их можно откатить */
  if(S.fc&&S.fc.ld)Object.keys(S.fc.batches).forEach(function(k){var b=S.fc.batches[k];if(b.type!=='receipts'||(b.reg&&b.reg!==fcReg()))return;
    var ref='fc:'+b.id,rb=d.rb[ref],rub=0,n=0;fcOps('receipts',b.obj,'0000-01-01','9999-12-31').forEach(function(o){if(o.b===b.id){n++;rub+=o.s||0;}});
    ev.push({at:b.at||0,by:b.by||'не записано',type:'load',obj:b.objName||b.obj||'без объекта',period:fcIsoRu(b.from)+' – '+fcIsoRu(b.to),file:'отчёт «Поступления» '+(b.file||''),bid:ref,row:'',nm:'',from:'',to:n+' строк · '+money(rub)+' ₽',why:'',st:rb?'отменена: '+rb.by+', '+pfDate(rb.at):(d.prop[ref]?'предложен откат: '+d.prop[ref].by:'активна'),act:'rb',ref:ref});});
  /* ранее созданные связи и их судьба */
  try{nmPos(g).forEach(function(p){var lk=nmPosLink(p);if(lk.how!=='hist'&&lk.how!=='alias'&&!(lk.how==='conf'||lk.how==='off'))return;var ing=S.ings[p.ing];if(!ing||p.k===normKey(ing.name))return;
    var fate=lk.how==='off'?'отвязана: '+lk.e.by+', '+pfDate(lk.e.at):(lk.how==='conf'?(NM_ST[lk.e.s]||'подтверждена')+': '+lk.e.by+', '+pfDate(lk.e.at):(lk.cf?'«Признаки различаются»: не в расчёте до подтверждения ('+lk.cf.join('; ')+')':(lk.how==='alias'?'действует по синониму, не подтверждена':'действует, не подтверждена')));
    ev.push({at:p.at0||0,by:'загрузка цен',type:'link0',obj:Object.keys(p.objs||{}).join(', '),period:p.bl,file:p.file,bid:'',row:'',nm:p.nm,from:'',to:'→ «'+ing.name+'»',why:'',st:fate});});}catch(e){}
  /* решения этапа 4 */
  nmDb().log.forEach(function(x,i){ev.push({nmUndo:!x.pend&&['link','relink','same','sep','own','off'].indexOf(x.act)>-1,at:x.at,by:x.by,dev:x.dev||'',pend:x.pend,mig:x.mig?q5MigNote(x):'',type:x.act==='off'||x.act==='sep'?'unlink':(x.act==='link'||x.act==='relink'||x.act==='own'||x.act==='same'?'link':'nm'),obj:'',period:'',file:'',bid:'',row:'',nm:(x.names||[]).join('; '),from:'',to:(NM_ACT[x.act]||x.act)+(x.ingNm?' → «'+x.ingNm+'»':''),why:x.why||'',st:'',act:'undoNm',ref:String(i)});});
  /* сверка строк этапа 3 */
  try{fcRc().log.forEach(function(x){ev.push({at:x.at,by:x.by,type:'row',obj:'',period:'',file:'',bid:x.bid||'',row:x.id,nm:x.nm,from:FC_RC_ST[x.from]||x.from||'не сверено',to:FC_RC_ST[x.to]||x.to||'не сверено',why:'',st:''});});}catch(e){}
  /* решения этапа 5 */
  d.log.forEach(function(x){ev.push({role:x.role||'',dev:x.dev||'',pend:x.pend,mig:x.mig?q5MigNote(x):'',at:x.at,by:x.by,type:x.type,obj:x.objName||x.obj||'',period:x.period||'',file:x.file||'',bid:x.bid||'',row:x.row||'',nm:x.nm||'',from:x.from||'',to:x.to||'',why:x.why||'',st:x.st||'',act:x.pend?'':((x.type==='ok'||x.type==='rej'||x.type==='fix'||x.type==='keep')?'undoRow':(x.type==='rb'?'rbUndo':(x.type==='rbProp'?'rbProp':''))),ref:x.row||x.bid||'',eid:x.id});});
  if(typeof cmJournal==='function'&&cmOn())cmJournal().forEach(function(e){ev.push(e);});      /* v103: обсуждения — тоже события журнала */
  ev.sort(function(a,b){return b.at-a.at;});
  return ev;
}
function q5MigNote(x){return'перенесено с устройства'+(x.migBy?': '+x.migBy+(x.migAt?', '+pfDate(x.migAt):''):'');}
function q5JFilter(ev){
  var f=q5S().jf;
  return ev.filter(function(e){
    if(f.obj&&e.obj.indexOf(f.obj)<0)return false;
    if(f.type&&e.type!==f.type)return false;
    if(f.user&&e.by!==f.user)return false;
    var dd=e.at?new Date(e.at).toISOString().slice(0,10):'';
    if(f.from&&(!dd||dd<f.from))return false;
    if(f.to&&(!dd||dd>f.to))return false;
    return true;
  });
}
function q5JournalHtml(){
  if(S.mode==='local'&&syLinked())q5SyncSoon();
  var A=q5S(),f=A.jf,ev=q5Events(),L=q5JFilter(ev),objs={},users={},types={};
  ev.forEach(function(e){if(e.obj)e.obj.split(', ').forEach(function(o){objs[o]=1;});users[e.by]=1;types[e.type]=1;});
  var h='<section class="card q5j" id="q5Jr"><h2>Журнал</h2><p class="hint">Загрузки, изменения цен, карантин, подтверждения, отклонения, исправления, привязки и отвязки, откаты — в одном списке. Записи только добавляются: редактировать и удалять их нельзя. Обсуждения (вопросы, замечания, ответы, закрытие) — тоже здесь. Ранее созданные связи показаны с их судьбой.'+(q5Sh()?' Журнал общий: решения всех пользователей из общей базы; своё неотправленное решение помечено «ожидает отправки».':'')+'</p>'+q5StatusHtml()+q5MigBanner()
    +'<div class="fgrid"><label class="field w220"><span class="lbl">Объект</span><select data-act="q5JF" data-k="obj"><option value="">все</option>'+Object.keys(objs).sort().map(function(k){return'<option'+(f.obj===k?' selected':'')+'>'+esc(k)+'</option>';}).join('')+'</select></label>'
    +'<label class="field w140"><span class="lbl">С</span><input type="date" data-act="q5JF" data-k="from" value="'+esc(f.from)+'"></label><label class="field w140"><span class="lbl">По</span><input type="date" data-act="q5JF" data-k="to" value="'+esc(f.to)+'"></label>'
    +'<label class="field w180"><span class="lbl">Тип</span><select data-act="q5JF" data-k="type"><option value="">все</option>'+Object.keys(types).map(function(k){return'<option value="'+k+'"'+(f.type===k?' selected':'')+'>'+esc(Q5_T[k]||k)+'</option>';}).join('')+'</select></label>'
    +'<label class="field w220"><span class="lbl">Пользователь</span><select data-act="q5JF" data-k="user"><option value="">все</option>'+Object.keys(users).sort().map(function(k){return'<option'+(f.user===k?' selected':'')+'>'+esc(k)+'</option>';}).join('')+'</select></label>'
    +(canDl()?'<div class="field" style="align-self:flex-end"><button class="btn" data-act="q5Csv">Скачать CSV · '+L.length+'</button></div>':'')+'</div>';
  if(A.pv&&!(A.pv.kind==='undoRow'&&A.pv.id))h+=q5PvHtml();
  h+='<p class="rgnote">Записей: <b>'+L.length+'</b> из '+ev.length+'</p><div class="scroll"><table class="fctab fcwrap q5jt"><thead><tr><th>Когда</th><th>Кто</th><th>Тип</th><th>Объект · период · загрузка</th><th>Строка / позиция</th><th>Было</th><th>Стало</th><th>Причина</th><th>Статус</th><th></th></tr></thead><tbody>';
  L.slice(0,A.jn||200).forEach(function(e){
    var btn='';
    if(e.act==='rb'&&!q5Db().rb[e.ref]&&!(q5Sh()&&(q5PendOf('rb:'+e.ref)||q5PendOf('pr:'+e.ref)))){if(q5CanRb())btn='<button class="btn mini" data-act="q5PvRb" data-k="'+esc(e.ref)+'">Откатить загрузку…</button>';else if(q5CanProp()&&!q5Db().prop[e.ref])btn='<button class="btn mini" data-act="q5PvRb" data-k="'+esc(e.ref)+'">Предложить откат…</button>';}
    if(e.act==='rbUndo'&&q5Db().rb[e.ref]&&q5CanRb()&&!(q5Sh()&&q5PendOf('rb:'+e.ref)))btn='<button class="btn mini" data-act="q5PvRbU" data-k="'+esc(e.ref)+'">Отменить откат…</button>';
    if(e.act==='rbProp'&&!q5Db().rb[e.ref]&&q5Db().prop[e.ref]&&q5CanRb())btn='<button class="btn mini" data-act="q5PvRb" data-k="'+esc(e.ref)+'">Рассмотреть предложение…</button>';
    if(e.act==='undoRow'&&q5CanRb()){var cur=q5Db().st[e.ref];if(cur&&cur.at===e.at)btn='<button class="btn mini" data-act="q5PvUndo" data-k="'+esc(e.eid)+'">Отменить решение…</button>';}
    if(e.act==='undoNm'&&q5CanRb()&&e.nmUndo)btn='<button class="btn mini" data-act="q5PvNm" data-k="'+esc(e.ref)+'">Отменить решение…</button>';
    h+='<tr'+(e.pend?' class="q5pendr"':'')+'><td>'+(e.at?esc(pfDate(e.at)):'—')+'</td><td>'+esc(e.by)+(e.role?'<small class="c1sub">'+esc(CM_RN[e.role]||e.role)+'</small>':'')+(e.dev?'<small class="c1sub">'+esc(e.dev)+'</small>':'')+'</td><td>'+esc(Q5_T[e.type]||e.type)+'</td><td>'+esc(e.obj)+'<small class="c1sub">'+esc(e.period)+(e.file?' · «'+esc(e.file)+'»':'')+'</small></td><td>'+esc(e.nm)+'</td><td>'+esc(e.from)+'</td><td>'+esc(e.to)+'</td><td><small>'+esc(e.why)+'</small>'+(e.type==='cm'?' <button type="button" class="cmico has" data-cm="go" data-cmk="'+esc(e.cmk)+'" aria-label="Открыть обсуждение">'+CM_SVG+'</button>':(e.eid||e.ref?' '+cmIcoHtml(cmObjJr(e),'ico'):''))+'</td><td><small>'+(e.pend?'<b class="warnt">ожидает отправки в общую базу</b> ':'')+esc(e.st)+(e.mig?' · '+esc(e.mig):'')+'</small></td><td class="fcra">'+btn+'</td></tr>';
  });
  h+='</tbody></table></div>'+(L.length>(A.jn||200)?'<div class="btns"><button class="btn mini" data-act="q5JMore">Показать ещё ('+(L.length-(A.jn||200))+')</button></div>':'');
  return h+'</section>';
}
function q5Csv(){
  var L=q5JFilter(q5Events()),rows=[['Когда','Кто','Роль','Устройство','Тип','Объект','Период','Файл/загрузка','Строка/позиция','Было','Стало','Причина','Статус']];
  L.forEach(function(e){rows.push([e.at?pfDate(e.at):'',e.by,e.role?(CM_RN[e.role]||e.role):'',e.dev||'',Q5_T[e.type]||e.type,e.obj,e.period,e.file,e.nm,e.from,e.to,e.why,(e.pend?'ожидает отправки в общую базу; ':'')+e.st+(e.mig?' · '+e.mig:'')]);});
  return toCsv(rows);
}

/* ---- предпросмотр отката и отмены решения: моделирование на копии решений, затем возврат ---- */
function q5Snap(){return{q:JSON.stringify(q5Db()),n:JSON.stringify(nmDb())};}
function q5Restore(sn){q5Db.v=JSON.parse(sn.q);q5Db.ver++;nmDb.v=JSON.parse(sn.n);if(nmPos.c)nmPos.c=null;q5Map.c=null;}
function q5Measure(ings,rowIds){
  q5Map.c=null;var g=curRegion(),o={pr:{},rows:{},rc:{}};
  ings.forEach(function(id){var ing=S.ings[id];o.pr[id]=ing?pricePerKg(ing,g):null;});
  var objs={};phList(S.cfg,g).forEach(function(b){objs[phSlug(phObjOf(b))]=1;});
  Object.keys(objs).forEach(function(sl){fcPhAll(sl).rows.forEach(function(v){if(rowIds[v.id])o.rows[v.id]=q5St(v).s;});});
  var R=(S.fc&&S.fc.ops&&S.fc.ops.receipts)||{},RRc={};Object.keys(rowIds).forEach(function(id){var x=R[id];if(!x||o.rows[id])return;var RR=RRc[x.obj]||(RRc[x.obj]=q5RepReasons(x.obj));o.rows[id]=q5St(x,RR.r[id]||[]).s;});
  Object.keys(S.recipes||{}).forEach(function(rid){var r=S.recipes[rid];if(!r||!r.rows)return;var c;try{c=costOf(r,S.ings,1,g);}catch(e){return;}
    if(c.rows.some(function(x){return ings.indexOf(x.ing)>-1;}))o.rc[rid]=c.sum;});
  return o;
}
function q5Preview(kind,ref){
  var g=curRegion(),d=q5Db(),ings={},rowIds={},rows=[],conf=[],title='',b=null;
  if(kind==='rb'||kind==='rbU'){
    var I=q5BatchInfo(ref);if(!I)return null;b=I.b;
    if(I.fc)fcOps('receipts',b.obj,'0000-01-01','9999-12-31').forEach(function(o){if(o.b!==b.id)return;rowIds[o.id]=1;var l=fcRowLink(o);if(l)ings[l]=1;rows.push(o);});      /* v102.1: отчёт «Поступления» */
    else fcPhAll(phSlug(phObjOf(b))).rows.forEach(function(v){if(v.bid===ref||(v.also||[]).indexOf(ref)>-1){rowIds[v.id]=1;ings[v.ing]=1;rows.push(v);}});
    title=(kind==='rb'?(I.fc?'Откатить отчёт «Поступления»':'Откатить загрузку'):(I.fc?'Отменить откат отчёта «Поступления»':'Отменить откат загрузки'))+' «'+I.file+'» · '+I.period+' · '+I.objName;
    if(kind==='rb'){
      if(I.fc)Object.keys(S.fc.batches).forEach(function(k){var x=S.fc.batches[k];if(x===b||x.type!=='receipts'||x.obj!==b.obj||!(x.at>(b.at||0))||!fcOverlap(x.from,x.to,b.from,b.to))return;conf.push('более новый отчёт «Поступления» «'+(x.file||'')+'» · '+fcIsoRu(x.from)+' – '+fcIsoRu(x.to)+' ('+pfDate(x.at)+')');});
      else phList(S.cfg,g).forEach(function(x){if(x===b||!(x.at>(b.at||0)))return;var hit=x.it.filter(function(it){return ings[it.ing];});if(hit.length)conf.push('более новая загрузка «'+(x.file||'')+'» · '+phLabel(x)+' · '+(phObjOf(x)||'')+' ('+pfDate(x.at)+'): общих позиций '+hit.length);});
      rows.forEach(function(v){var e=d.st[q5Key(v)];if(e&&e.at>(b.at||0))conf.push('решение по строке «'+v.nm+'» '+fcIsoRu(v.d)+': '+Q5_ST[e.s]+' ('+e.by+', '+pfDate(e.at)+')');var r=fcRc().st[v.id];if(r&&r.at>(b.at||0))conf.push('сверка строки «'+v.nm+'» '+fcIsoRu(v.d)+': '+(FC_RC_ST[r.s]||r.s)+' ('+r.by+', '+pfDate(r.at)+')');});
      var nmL=nmDb().l;rows.forEach(function(v){var e=nmL[normKey(v.nm)];if(e&&e.at>(b.at||0)&&conf.indexOf('n'+v.nm)<0){conf.push('решение по позиции «'+v.nm+'»: '+(NM_ST[e.s]||e.s)+' ('+e.by+', '+pfDate(e.at)+')');}});
    }
  }else if(kind==='undoRow'){
    var lg=q5LgRow(ref);if(!lg)return null;
    var v=FC_PH_BYID[lg.row]||(S.fc&&S.fc.ops&&S.fc.ops.receipts&&S.fc.ops.receipts[lg.row]);
    rowIds[lg.row]=1;if(v)rowIds[v.id]=1;if(lg.ing)ings[lg.ing]=1;if(v&&v.ing)ings[v.ing]=1;rows=v?[v]:[];
    title='Отменить решение «'+(Q5_T[lg.type]||lg.type)+'» по строке «'+lg.nm+'» '+fcIsoRu(lg.d)+' ('+lg.by+', '+pfDate(lg.at)+')';
    var cur=d.st[lg.row];if(!cur||cur.at!==lg.at)conf.push('после этого решения по строке принято более новое: '+(cur?Q5_ST[cur.s]+' ('+cur.by+', '+pfDate(cur.at)+')':'решение уже снято'));
  }else if(kind==='undoNm'){
    var nl=nmDb().log[+ref];if(!nl)return null;
    (nl.names||[]).forEach(function(n){var p=nmPos(g).filter(function(x){return x.k===normKey(n);});p.forEach(function(x){ings[x.ing]=1;});var e=nmDb().l[normKey(n)];if(e&&e.at>nl.at)conf.push('по позиции «'+n+'» есть более новое решение: '+(NM_ST[e.s]||e.s)+' ('+e.by+', '+pfDate(e.at)+')');});
    if(nl.ing)ings[nl.ing]=1;
    title='Отменить решение по номенклатуре «'+(NM_ACT[nl.act]||nl.act)+'»: '+(nl.names||[]).join('; ')+' ('+nl.by+', '+pfDate(nl.at)+')';
  }
  var il=Object.keys(ings).filter(function(id){return S.ings[id];});
  var sn=q5Snap(),before=q5Measure(il,rowIds),after;
  try{q5Apply(kind,ref,true);after=q5Measure(il,rowIds);}finally{q5Restore(sn);}
  var ch={rows:[],pr:[],rc:[]},rub=0;
  rows.forEach(function(v){if(before.rows[v.id]!==after.rows[v.id]){ch.rows.push({v:v,a:before.rows[v.id],b:after.rows[v.id]});rub+=v.s||0;}});
  il.forEach(function(id){var a=before.pr[id],z=after.pr[id];if(a!==z)ch.pr.push({id:id,a:a,b:z});});
  Object.keys(before.rc).forEach(function(rid){var a=before.rc[rid],z=after.rc[rid];if(Math.abs((a||0)-(z||0))>=0.005)ch.rc.push({id:rid,a:a,b:z});});
  return{kind:kind,ref:ref,title:title,ch:ch,rub:rub,conf:conf,pos:il.length};
}
/* применить действие; sim — без записи в хранилище и журнал (для предпросмотра) */
function q5Apply(kind,ref,sim,why){
  var d=q5Db(),now=Date.now(),by=q5Who(),b;
  if(kind==='rb'){b=S.cfg[ref];d.rb[ref]={by:by,at:now,why:String(why||'').slice(0,300)};delete d.prop[ref];}
  else if(kind==='rbU'){delete d.rb[ref];}
  else if(kind==='undoRow'){var lg=q5LgRow(ref);if(lg){if(lg.prev)d.st[lg.row]=lg.prev;else delete d.st[lg.row];}}
  else if(kind==='undoNm'){var nl=nmDb().log[+ref],L=nmDb().l;if(nl)(nl.names||[]).forEach(function(n){var k=normKey(n);if(nl.prev&&nl.prev.hasOwnProperty(k)){if(nl.prev[k])L[k]=nl.prev[k];else delete L[k];}else delete L[k];});}
  q5Db.ver++;if(nmPos.c)nmPos.c=null;q5Map.c=null;
  if(sim)return;
  if(kind==='undoNm'){var nl2=nmDb().log[+ref];nmLog('undo',{names:nl2?nl2.names:[],why:why||'',ing:nl2?nl2.ing:'',ingNm:nl2?nl2.ingNm:''});}
  q5Save();
}
function q5PvHtml(){
  var A=q5S(),P=A.pv&&A.pv.data;if(!P)return'';
  var can=P.kind==='rb'?(q5CanRb()||q5CanProp()):q5CanRb(),prop=P.kind==='rb'&&!q5CanRb()&&q5CanProp();
  var h='<div class="nmask q5pv" id="q5Pv"><p><b>Предпросмотр: '+esc(P.title)+'</b></p>'
    +'<p>Строк меняет статус: <b>'+P.ch.rows.length+'</b> на '+money(P.rub)+' ₽ · позиций сырья: '+P.pos+' · цен меняется: '+P.ch.pr.length+' · рецептур: '+P.ch.rc.length+'</p>';
  if(P.ch.rows.length)h+='<details class="pgroup" open><summary>Строки</summary><ul class="fcsrc">'+P.ch.rows.slice(0,30).map(function(x){return'<li>'+fcIsoRu(x.v.d)+' · '+esc(x.v.nm)+' · '+money(x.v.s)+' ₽: '+esc(Q5_ST[x.a]||x.a)+' → '+esc(Q5_ST[x.b]||x.b)+'</li>';}).join('')+(P.ch.rows.length>30?'<li>и ещё '+(P.ch.rows.length-30)+'</li>':'')+'</ul></details>';
  if(P.ch.pr.length)h+='<details class="pgroup" open><summary>Цены в расчёте</summary><ul class="fcsrc">'+P.ch.pr.slice(0,40).map(function(x){return'<li>«'+esc(S.ings[x.id].name)+'»: '+(x.a!==null?money(x.a)+' ₽/кг':'нет цены')+' → '+(x.b!==null?money(x.b)+' ₽/кг':'нет цены')+'</li>';}).join('')+'</ul></details>';
  if(P.ch.rc.length)h+='<details class="pgroup" open><summary>Себестоимость рецептур (на порцию)</summary><ul class="fcsrc">'+P.ch.rc.slice(0,40).map(function(x){var r=S.recipes[x.id];return'<li>'+esc(r&&r.name||x.id)+': '+money(x.a)+' ₽ → '+money(x.b)+' ₽</li>';}).join('')+'</ul></details>';
  h+='<p class="hint">История не удаляется: '+(P.kind==='rb'?'загрузка помечается отменённой, её строки остаются в журнале и «Строках прихода»; цены в базе не пересчитываются — в расчёт возвращается прежняя активная версия.':'решение снимается записью в журнале; исходные строки и прежние записи остаются.')+'</p>';
  if(P.conf.length)h+='<div class="w-warn"><b>Конфликт: после этого есть более новые загрузки или решения.</b><ul class="fcsrc">'+P.conf.slice(0,20).map(function(c){return'<li>'+esc(c)+'</li>';}).join('')+'</ul><label class="chk"><input type="checkbox" data-act="q5PvOk"'+(A.pvOk?' checked':'')+'> понимаю конфликт, выполнить всё равно</label></div>';
  h+='<label class="field"><span class="lbl">Причина</span><textarea rows="2" maxlength="300" data-act="q5EdIn" data-k="why" data-fk="q5pvwhy">'+esc(A.why||'')+'</textarea></label>';
  h+='<div class="btns">'+(can?'<button class="btn mini primary" data-act="q5PvGo"'+(P.conf.length&&!A.pvOk?' disabled':'')+'>'+(prop?'Предложить откат технологу':({rb:'Откатить загрузку',rbU:'Отменить откат',undoRow:'Отменить решение',undoNm:'Отменить решение'}[P.kind]))+'</button>':'<span class="muted">Откат и отмену решений выполняет технолог.</span>')+'<button class="btn mini" data-act="q5PvX">Закрыть</button></div></div>';
  return h;
}

/* ---- события ---- */
function q5Click(act,b){
  var A=q5S(),id=b.getAttribute('data-q5'),k=b.getAttribute('data-k'),x;
  switch(act){
    case'q5Ed':A.ed=id;A.edk=k;A.why='';A.p='';A.u='';A.pv=null;renderAll();return true;
    case'q5EdX':A.ed='';A.edk='';renderAll();return true;
    case'q5Open':q5Open({row:id||'',ing:b.getAttribute('data-g')||''});return true;
    case'q5Go':
      if(!q5CanDecide()){roFlash();return true;}
      x=q5Find(id);if(!x)return true;
      var why=String(A.why||'').trim();
      if(A.edk==='ok'&&!why){flash('Укажите причину: без неё цена не подтверждается');var tx=$('#q5Ed textarea');if(tx)tx.focus();return true;}
      if(A.edk==='fix'){var p=parseFloat(String(A.p).replace(',','.'));if(!(p>0)&&!A.u){flash('Укажите цену или единицу');return true;}q5Decide(x,'fix',why,{p:p>0?Math.round(p*100)/100:0,u:A.u||''});}
      else q5Decide(x,A.edk,why);
      var dk=A.edk;A.ed='';A.edk='';A.why='';flash(q5Sh()?'Решение отправляется в общую базу: в расчёт войдёт после сохранения там':{ok:'Подтверждено: цена входит в расчёт',rej:'Отклонено: закупка не входит в цену, в сумме закупок осталась',fix:'Исправлено: в расчёт идёт исправленное значение'}[dk]);renderAll();return true;
    case'q5Keep':if(!q5CanDecide()){roFlash();return true;}x=q5Find(id);if(!x)return true;var mk=q5RowMeta(x);mk.type='keep';mk.from=Q5_ST.q;mk.to=Q5_ST.q;mk.why=String(A.why||'').trim()||'оставлено в карантине';mk.st=Q5_ST.q;mk.reasons=x.qr.map(function(r){return r.t;}).join('; ');q5Log(mk);flash('Оставлено в карантине (запись в журнале)');renderAll();return true;
    case'q5Undo':x=q5Find(id);if(!x)return true;var uk=q5Key(x.v),lgs=q5Db().log.filter(function(l){return(l.row===uk&&l.type!=='keep'&&l.type!=='undo')||(l.pos&&l.rows&&l.rows.indexOf(uk)>-1);});var last=lgs[lgs.length-1];if(!last)return true;A.pv={kind:'undoRow',id:id,data:q5Preview('undoRow',last.pos?last.id+'|'+uk:last.id)};A.pvOk=false;A.why='';renderAll();return true;
    case'q5Pos':A.ing=b.getAttribute('data-g')||'';A.n=150;A.mass='';renderAll();return true;
    case'q5Rows':A.mode='rows';A.n=150;renderAll();return true;
    case'q5PosMode':A.mode='';A.ing='';A.row='';A.mass='';renderAll();return true;
    case'q5PosOpen':var og=b.getAttribute('data-g');(A.posOpen||(A.posOpen={}))[og]=!A.posOpen[og];renderAll();return true;
    case'q5PosKeep':(A.posPick||(A.posPick={}))[b.getAttribute('data-g')]='keep';flash('Ничего не изменено: позиция остаётся в списке, в расчёте прежняя цена');renderAll();return true;
    case'q5PosGo':
      if(!q5CanDecide()){roFlash();return true;}
      var pid=b.getAttribute('data-g'),pw=String((A.posWhy||{})[pid]||'').trim();
      if(!pw){flash('Укажите причину: без неё решение не записывается');var ta=document.querySelector('.q5pos[data-ing="'+pid+'"] textarea');if(ta)ta.focus();return true;}
      var PW=q5PosApply(pid,pw);if(!PW)return true;
      if(A.posPick)delete A.posPick[pid];if(A.posWhy)delete A.posWhy[pid];A.posPv=null;
      flash(q5Sh()?'Решение по позиции отправляется в общую базу: в расчёт войдёт после сохранения там':'Решение записано по '+PW.rows.length+' '+plural(PW.rows.length,['строке','строкам','строкам']));renderAll();return true;
    case'q5Mass':A.mass=k;A.mWhy='';renderAll();return true;
    case'q5MassX':A.mass='';renderAll();return true;
    case'q5MassGo':
      if(!q5CanDecide()){roFlash();return true;}
      var mw=String(A.mWhy||'').trim();if(!mw){flash('Укажите причину');return true;}
      var L=q5Rows().filter(function(y){return y.s.s==='q'&&y.qr.length===1&&y.qr[0].k===A.mass&&(!A.obj||y.obj===A.obj)&&(!A.per||y.period===A.per);});
      L.forEach(function(y){q5Decide(y,'ok',mw+' (массово: «'+Q5_R[A.mass]+'»)');});
      flash('Подтверждено строк: '+L.length);A.mass='';A.mWhy='';renderAll();return true;
    case'q5More':A.n=(A.n||150)+150;renderAll();return true;
    case'q5JMore':A.jn=(A.jn||200)+200;renderAll();return true;
    case'q5FClr':A.ing='';A.row='';A.st='q';A.mode='rows';renderAll();return true;
    case'q5CfgDef':if(!q5CanDecide()){roFlash();return true;}var c0=q5Cfg();q5Db().cfg={};q5Save();q5Log({type:'cfg',from:c0.gram+' / '+c0.med+' / '+c0.jump,to:Q5_DEF.gram+' / '+Q5_DEF.med+' / '+Q5_DEF.jump,why:'по умолчанию',st:''});fcPhAll.c={};renderAll();return true;
    case'q5Csv':exportFile(q5Csv(),'Журнал '+safeName(regionName(curRegion()))+' '+(new Date().toISOString().slice(0,10))+'.csv');return true;
    case'q5PvRb':A.pv={kind:'rb',id:k,data:q5Preview('rb',k)};A.pvOk=false;A.why='';renderAll();return true;
    case'q5PvRbU':A.pv={kind:'rbU',id:k,data:q5Preview('rbU',k)};A.pvOk=false;A.why='';renderAll();return true;
    case'q5PvUndo':A.pv={kind:'undoRow',id:'',data:q5Preview('undoRow',k)};A.pvOk=false;A.why='';renderAll();return true;
    case'q5PvNm':A.pv={kind:'undoNm',id:'',data:q5Preview('undoNm',k)};A.pvOk=false;A.why='';renderAll();return true;
    case'q5PvX':A.pv=null;renderAll();return true;
    case'q5PvGo':
      var P=A.pv&&A.pv.data;if(!P)return true;
      if(P.conf.length&&!A.pvOk){flash('Есть конфликт: отметьте «выполнить всё равно»');return true;}
      var w2=String(A.why||'').trim(),bi=q5BatchInfo(P.ref)||{objName:'',period:'',file:''};
      if(P.kind==='rb'&&!q5CanRb()){if(!q5CanProp()){roFlash();return true;}q5Db().prop[P.ref]={by:q5Who(),at:Date.now(),why:w2};q5Save();q5Log({type:'rbProp',bid:P.ref,objName:bi.objName,period:bi.period,file:bi.file,to:'предложен откат '+(bi.fc?'отчёта «Поступления»':'загрузки'),why:w2,st:'ждёт технолога'});A.pv=null;flash(q5Sh()?'Предложение отката отправляется в общую базу':'Предложение отката отправлено технологу (в журнале)');renderAll();return true;}
      if(!q5CanRb()){roFlash();return true;}
      var meta={bid:P.ref,why:w2};
      if(P.kind==='rb'||P.kind==='rbU'){meta.objName=bi.objName;meta.period=bi.period;meta.file=(bi.fc?'отчёт «Поступления» ':'')+bi.file;}
      if(P.kind==='undoNm'){var nlx=nmDb().log[+P.ref];meta.nm=nlx?(nlx.names||[]).join('; '):'';meta.from=nlx?(NM_ACT[nlx.act]||nlx.act):'';}
      if(P.kind==='undoRow'){var lg0=q5LgRow(P.ref);if(lg0){meta.row=lg0.row;meta.nm=lg0.nm;meta.d=lg0.d;meta.objName=lg0.objName;meta.period=lg0.period;meta.file=lg0.file;meta.bid=lg0.bid;meta.from=lg0.to;meta.to=lg0.from;}}
      q5Apply(P.kind,P.ref,false,w2);
      meta.type={rb:'rb',rbU:'rbUndo',undoRow:'undo',undoNm:'undo'}[P.kind];
      if(P.kind==='rb'){meta.to='загрузка отменена';meta.from='активна';meta.st='отменена; строк: '+P.ch.rows.length+', '+money(P.rub)+' ₽'+(P.conf.length?' · выполнено при конфликте':'');}
      if(P.kind==='rbU'){meta.from='отменена';meta.to='активна';meta.st='откат снят';}
      if(P.kind==='undoNm'){meta.to='решение снято';meta.st=P.conf.length?'выполнено при конфликте':'';}
      if(P.kind==='undoRow')meta.st='решение снято'+(P.conf.length?' (при конфликте)':'');
      q5Log(meta);A.pv=null;flash(q5Sh()?'Отправляется в общую базу: в силу вступит после сохранения там (видно в журнале)':'Готово: история сохранена, запись в журнале');renderAll();return true;
    case'q5Sync':q5Sync().then(function(){var D=q5sDb(),w=q5Waiting();flash(w&&D.perr?'Не отправлено: '+D.perr.msg:(w?'Ожидает отправки: '+w:(D.pull?'Отправлено; получить решения не удалось: '+D.pull:'Синхронизировано: все решения в общей базе')));});return true;
    case'q5Diag':var Dd=q5sDb();Dd.diag='проверяю…';q5RedrawSoft();
      syGet({a:'q5diag'},20000).then(function(d){var D=q5sDb();D.diag='Общая база: скрипт '+d.v+(d.fix?'.'+d.fix:'')+' · лист «Решения по ценам» '+(d.sheet?'есть, записей '+d.rows+' (последний № '+d.lastSeq+')':'ещё не создан')+' · таблица '+(d.lockFree?'свободна':'занята другим сохранением')+' · '+(d.canWrite?'ваш код может записывать решения':'ваш код не записывает решения')+(d.cache?'':' · кэш скрипта не работает: итог записи не забрать')+'.';q5sSave();q5RedrawSoft();},
        function(e){var D=q5sDb();D.diag=e&&e.code==='gas'&&(e.err==='a'||e.err==='op')?'В общей базе скрипт без проверки записи (до правки 32.2): вставьте новый скрипт и разверните новой версией.':'Проверка не удалась: '+q5Why(e)+'.';q5sSave();q5RedrawSoft();});return true;
    case'q5CfPick':q5CfPick(k,b.getAttribute('data-g'));return true;
    case'q5MigOpen':A.mig=1;if(S.pview!=='q5'){S.tab='base';S.bsub='price';S.pview='q5';try{lsSet('kbzhu:pview','q5');}catch(e){}}renderAll();setTimeout(function(){var e=$('#q5Mig');if(e&&e.scrollIntoView)e.scrollIntoView({block:'start'});},0);return true;
    case'q5MigX':A.mig=0;renderAll();return true;
    case'q5MigSkip':var Ls=q5Legacy(),Ds=q5sDb();Ds.mig.skip=Ls.h;q5sSave();q5Emit([],{type:'mig',nm:'решения с устройства '+q5DevName(),to:'не перенесены (отказ)',why:'',st:'прежние решения остаются только на этом устройстве'});A.mig=0;flash('Решения устройства не перенесены: они остаются только на этом устройстве');renderAll();return true;
    case'q5MigGo':var nM=q5MigGo();A.mig=0;flash(nM?'Перенос: '+nM+' записей отправляются в общую базу':'Переносить нечего');renderAll();return true;
  }
  return false;
}
function q5Change(act,t){
  var A=q5S(),k=t.getAttribute('data-k');
  if(act==='q5F'){A[k]=t.value;A.n=150;A.mass='';renderAll();return true;}
  if(act==='q5JF'){A.jf[k]=t.value;A.jn=200;renderAll();return true;}
  if(act==='q5PvOk'){A.pvOk=t.checked;renderAll();return true;}
  if(act==='q5Cfg'){
    if(!q5CanDecide()){roFlash();return true;}
    var v=parseFloat(String(t.value).replace(',','.')),c0=q5Cfg();
    if(!(v>0)||(k==='drop'?!(v>=1):(k!=='gram'&&!(v>1)))){flash(k==='drop'?'Порог падения: число не меньше 1 (1 — выключен)':'Порог: число больше '+(k==='gram'?'0':'1'));renderAll();return true;}
    q5Db().cfg[k]=v;q5Save();q5Log({type:'cfg',from:nmLabelQ5(k)+': '+c0[k],to:nmLabelQ5(k)+': '+v,why:'',st:''});A.cfgOpen=true;fcPhAll.c={};renderAll();return true;
  }
  if(act==='q5EdIn'&&t.tagName==='SELECT'){A[k]=t.value;return true;}
  if(act==='q5PosPick'){(A.posPick||(A.posPick={}))[t.getAttribute('data-g')]=t.value;A.posPv=null;renderAll();return true;}
  return false;
}
function nmLabelQ5(k){return{gram:'цена за 1 г/мл, ₽',med:'отклонение от медианы, раз',jump:'скачок к прежней цене, раз',drop:'падение к прежней цене, раз'}[k]||k;}
function q5Input(act,t){
  var A=q5S(),k=t.getAttribute('data-k');
  if(act==='q5EdIn'){A[k]=t.value;return true;}
  if(act==='q5MWhy'){A.mWhy=t.value;return true;}
  if(act==='q5PosWhy'){(A.posWhy||(A.posWhy={}))[t.getAttribute('data-g')]=t.value;return true;}
  return false;
}
function q5CountQ(){try{var n=0,g=curRegion(),objs={},cur=q5Sh()?q5CurPer():null;phList(S.cfg,g).forEach(function(b){objs[phSlug(phObjOf(b))]=1;});Object.keys(objs).forEach(function(sl){fcPhAll(sl).rows.forEach(function(v){if(cur&&!fcOverlap(v.bfrom,v.bto,cur.from,cur.to))return;if(q5St(v).s==='q')n++;});});return n;}catch(e){return 0;}}
/* строки загрузок цен периода в карантине — для «Анализа» */
function q5PerSum(cur){
  var o={n:0,pos:0,rub:0},k={};if(!cur)return o;
  var objs={};phList(S.cfg,curRegion()).forEach(function(b){if(b.from===cur.from&&b.to===cur.to)objs[phSlug(phObjOf(b))]=1;});
  Object.keys(objs).forEach(function(sl){fcPhAll(sl).rows.forEach(function(v){if(v.bfrom!==cur.from||v.bto!==cur.to)return;if(q5St(v).s!=='q')return;o.n++;o.rub+=v.s;if(!k[v.ing]){k[v.ing]=1;o.pos++;}});});
  return o;
}
/* переход к карантину из карточки сырья и «Строк прихода» */
function q5Open(o){var A=q5S();A.ing=o.ing||'';A.row=o.row||'';A.st='';A.obj='';A.per='';S.tab='base';S.bsub='price';S.pview='q5';try{lsSet('kbzhu:pview','q5');}catch(e){}renderAll();setTimeout(function(){var e=$('#q5View');if(e&&e.scrollIntoView)e.scrollIntoView({block:'start'});},0);}
try{window.kbzhuQ5={view:function(v){S.tab='base';S.bsub='price';S.pview=v;renderAll();},sh:q5Sh,sync:q5Sync,store:q5sDb,fold:q5Fold,status:q5StatusHtml,mig:q5MigItems,migGo:q5MigGo,cur:q5CurPer,dev:q5DevName,canRb:q5CanRb,canProp:q5CanProp,db:q5Db,rows:q5Rows,info:q5Info,cfg:q5Cfg,events:q5Events,csv:q5Csv,preview:q5Preview,apply:q5Apply,decide:q5Decide,find:q5Find,st:q5St,rep:q5RepReasons,rules:PH_RULES};}catch(e){}      /* для проверок */
