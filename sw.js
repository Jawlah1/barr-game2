/* يحفظ اللعبة على الجهاز عشان تفتح بدون نت. غيّر الرقم مع كل نشر */
var V='barr4-1',FILES=['./','index.html','css/style.css','manifest.webmanifest','icon.svg','icon-512.png'].concat(['util','qr','firebase-config','art','net','engine','bank','views','scene','client','host','home','main'].map(function(f){return 'js/'+f+'.js';}),['count','go','intro','drum','roll','card','strike','match','join','tally','crown','tick','uncoin','tap','turn','out','answer','reveal','good','bad','win','final','timeup','warn','coin','block','lock'].map(function(f){return 'snd/'+f+'.mp3';}));
self.addEventListener('install',function(e){ e.waitUntil(caches.open(V).then(function(c){return c.addAll(FILES);}).then(function(){return self.skipWaiting();})); });
self.addEventListener('activate',function(e){ e.waitUntil(caches.keys().then(function(k){return Promise.all(k.filter(function(x){return x!==V&&x.indexOf('barr4-')===0;}).map(function(x){return caches.delete(x);}));}).then(function(){return self.clients.claim();})); });
self.addEventListener('fetch',function(e){
  var u=new URL(e.request.url),own=u.origin===location.origin,lib=/gstatic\.com|googleapis\.com$/.test(u.hostname)&&(/firebasejs/.test(u.pathname)||/^fonts\./.test(u.hostname));
  if(e.request.method!=='GET'||(!own&&!lib)) return;
  e.respondWith(caches.open(V).then(function(c){
    return c.match(e.request,{ignoreSearch:own}).then(function(hit){
      var net=fetch(e.request).then(function(r){ if(r.ok||r.type==='opaque') c.put(own&&u.search?u.origin+u.pathname:e.request,r.clone()); return r; });
      if(lib&&hit) return hit; if(!hit) return net;
      return Promise.race([net,new Promise(function(ok){setTimeout(function(){ok(hit);},2500);})]).catch(function(){return hit;});
    });
  }));
});
