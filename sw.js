/* Не на глазок: кеш приложения. Страница берётся из сети, без связи или при медленной сети (дольше 3,5 с) — из кеша. Новая версия включается сама, страница перезагружается сама. */
'use strict';
var BUILD='202612090715-99bc3cbc9a',CACHE='nng-'+BUILD,FONTS='nng-fonts';
var FILES=['./','index.html','manifest.webmanifest','icon-192.png','icon-512.png','icon-maskable-512.png'];
self.addEventListener('install',function(e){
  e.waitUntil(caches.open(CACHE).then(function(c){
    return Promise.all(FILES.map(function(u){
      return fetch(new Request(u,{cache:'reload'})).then(function(r){if(!r.ok)throw new Error(u+' '+r.status);return c.put(u,r);});
    }));
  }).then(function(){return self.skipWaiting();}));
});
self.addEventListener('activate',function(e){
  e.waitUntil(caches.keys().then(function(ks){
    return Promise.all(ks.filter(function(k){return k.indexOf('nng-')===0&&k!==CACHE&&k!==FONTS;}).map(function(k){return caches.delete(k);}));
  }).then(function(){return self.clients.claim();}));
});
self.addEventListener('message',function(e){if(e.data==='skip')self.skipWaiting();});
/* открытие страницы: сеть, не дольше WAIT; иначе кеш, а ответ сети, когда дойдёт, всё равно обновит кеш. Ответ ждём целиком: оборванная загрузка не оставит полстраницы */
var WAIT=3500;
function page(e,r,u){
  var root=new URL('./',location.href).pathname,app=u.pathname===root||u.pathname===root+'index.html';
  if(!app)return fetch(r).catch(function(){return caches.open(CACHE).then(function(c){return c.match('./');});});
  return caches.open(CACHE).then(function(c){
    return c.match('./').then(function(hit){
      var net=fetch(u.href,{cache:'no-cache',credentials:'same-origin'}).then(function(x){
        if(!x.ok||x.redirected||!/html/.test(x.headers.get('content-type')||''))throw new Error('ответ '+x.status);
        var a=x.clone(),b=x.clone();
        return x.clone().arrayBuffer().then(function(){
          return Promise.all([c.put('./',a),c.put('index.html',b)]).catch(function(){}).then(function(){return x;});
        });
      });
      e.waitUntil(net.catch(function(){}));
      if(!hit)return net.catch(function(){return fetch(r);});
      return Promise.race([net,new Promise(function(ok){setTimeout(function(){ok(hit);},WAIT);})]).catch(function(){return hit;});
    });
  });
}
/* остальные файлы сайта: из кеша сразу, обновление в фоне */
function asset(e,r){
  return caches.open(CACHE).then(function(c){
    return c.match(r,{ignoreSearch:true}).then(function(hit){
      var net=fetch(r).then(function(x){return x.status===200?c.put(r,x.clone()).catch(function(){}).then(function(){return x;}):x;});
      if(!hit)return net;
      e.waitUntil(net.catch(function(){}));
      return hit;
    });
  });
}
self.addEventListener('fetch',function(e){
  var r=e.request,u;
  if(r.method!=='GET')return;
  u=new URL(r.url);
  if(u.origin===location.origin){
    e.respondWith(r.mode==='navigate'?page(e,r,u):asset(e,r));
    return;
  }
  /* шрифты Google: из кеша сразу, обновление в фоне; всё остальное (скрипт общей базы, Таблицы, Диск) идёт напрямую в сеть */
  if(u.hostname==='fonts.googleapis.com'||u.hostname==='fonts.gstatic.com'){
    e.respondWith(caches.open(FONTS).then(function(c){
      return c.match(r).then(function(hit){
        var net=fetch(r).then(function(x){if(x&&(x.ok||x.type==='opaque'))c.put(r,x.clone());return x;},function(){return hit;});
        return hit||net;
      });
    }));
  }
});
