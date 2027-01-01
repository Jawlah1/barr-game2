/* ===== جهاز المقدم: التجهيزات، اللاعبون، وإدارة اللعبة ===== */
function HostApp(root){
  var U={scr:'home',modal:null,open:{},sel:[],pass:null}, packs=Store.get('packs',null), G=null,E=null,net=null,online=false,wasOn=false,offAt=0,offShown=false,netStop=false,cache={},pres={},lastM={},pushT=null,saveT=null,D=null,pack=null,wasPhase='';
  if(!packs){ packs=[samplePack()]; Store.set('packs',packs); }
  if(navigator.storage&&navigator.storage.persist) navigator.storage.persist().catch(function(){});
  Snd.defaults(true,true); Clock.now=function(){ return net?net.now():Date.now(); };
  function savePacks(){ if(!Store.set('packs',packs)) toast('ما انحفظ! مساحة التخزين في الجهاز ممتلئة'); }
  function saveSoon(){ clearTimeout(saveT); if(pack) pack.at=Date.now(); saveT=setTimeout(savePacks,250); }
  window.addEventListener('pagehide',function(){ savePacks(); if(G) Store.set('game4',G); });
  function link(scr){ return appUrl(scr?{r:G.code,s:1}:{r:G.code}); }

  /* ---------- التشغيل والاتصال ---------- */
  function mkEngine(g){
    G=g; E=Engine(G,{now:function(){return Clock.now();},change:push,sfx:function(n,x){ if(n==='coin'&&G.S&&G.S.type==='azh') n='block'; if(n==='lock') n='in'; if(n!=='count') Snd.play(n,x); },played:function(pid,rid,qid){ packs.forEach(function(p){ if(p.id===pid) p.rounds.forEach(function(r){ r.qs.forEach(function(q){ if(q.id===qid) q.pl=Date.now(); }); }); }); savePacks(); }});
  }
  function put(p,v){ if(cache[p]===v) return; cache[p]=v; net.set('rooms/'+G.code+'/'+p,v).catch(function(e){ console.error(p,e); if(cache[p]===v){ delete cache[p]; setTimeout(push,2000); } }); }
  function push(){ if(pushT) return; pushT=setTimeout(function(){ pushT=null; flush(); },40); }
  function flush(){
    if(!G) return;
    if(G.phase!==wasPhase||(U.passK&&U.passK!==(G.S&&G.S.k))){ wasPhase=G.phase; U.sel=[]; if(G.phase==='play') setTimeout(reapply,0); }
    if(G.single) passFlow();
    if(net&&!G.single){
      put('pub',JSON.stringify(E.pub())); put('team/t0',JSON.stringify(E.team(0))); put('team/t1',JSON.stringify(E.team(1)));
      G.players.forEach(function(p){ if(p.uid){ put('seat/'+p.uid+'/t','t'+p.t); put('to/'+p.uid,JSON.stringify(E.me(p.id))); } });
      Object.keys(G.screens).forEach(function(u){ var s=G.screens[u]; put('seat/'+u+'/t',s==='all'?'all':'t'+s); put('to/'+u,JSON.stringify({scr:s})); });
    }
    Store.set('game4',G); draw();
  }
  function reapply(){ Object.keys(lastM).forEach(function(u){ var p=G&&G.players.find(function(p){return p.uid===u;}); if(p) E.input(p.id,lastM[u]); }); }
  function drop(u,err){ put('seat/'+u+'/t','x'); put('to/'+u,JSON.stringify(err?{err:err,n:uid()}:{})); }
  function nameKey(n){ return normWord(n.replace(/(^|\s)(?=\S)/g,'$1z'))||n; }   /* «سارة» و«ساره» نفس الاسم، و«السعد» غير «سعد» */
  function byName(n){ var k=nameKey(n); return G.players.find(function(p){ return nameKey(p.name)===k; }); }
  function onIn(u,str){
    if(!str||!G) return; var m; try{ m=JSON.parse(str); }catch(e){ return; }
    var j=m.j; if(j&&j.n&&G.seen[u]!==j.n){
      G.seen[u]=j.n; var old=G.players.find(function(p){return p.uid===u;}),p=j.pid&&E.P(j.pid),lob=G.phase==='lobby';
      if(j.name!=null){
        var nm=String(j.name).replace(/\s+/g,' ').trim().slice(0,18); if(!nm){ drop(u,'اكتب اسمك أول'); return; }
        p=byName(nm); if(!p&&old&&lob){ old.name=nm; p=old; }
        if(!p){ if(G.players.length>=40){ drop(u,'الغرفة مليانة'); return; } p=E.addPlayer(nm); }
      }
      if(p&&p.uid&&p.uid!==u&&p.on){ drop(u,'فيه لاعب داخل باسم «'+p.name+'». اكتب اسم غيره.'); return; }
      if(old&&old!==p){ old.uid=null; old.on=false; if(lob) E.removePlayer(old.id); } delete G.screens[u]; delete lastM[u];
      if(p){ if(p.uid&&p.uid!==u) drop(p.uid); p.uid=u; p.on=pres[u]!==false; toast(p.name+' دخل'); }
      else if(j.scr!=null){ G.screens[u]=j.scr==='all'?'all':+j.scr; toast('شاشة عرض اتصلت'); } else drop(u);
      push();
    }
    if(m.m){ lastM[u]=m.m; var pl=G.players.find(function(p){return p.uid===u;}); if(pl) E.input(pl.id,m.m); }
  }
  function onPres(u,v){ pres[u]=v===true; if(!G) return; var p=G.players.find(function(p){return p.uid===u;}); if(p&&p.on!==pres[u]){ p.on=pres[u]; if(!p.on&&!G.single) toast(p.name+' انقطع'); push(); } }
  function attach(){
    var R='rooms/'+G.code+'/'; cache={};
    net.child(R+'in',onIn); net.child(R+'pres',onPres);
    net.connected(function(c){ online=c; if(c){ wasOn=true; offAt=0; net.bye(R+'host',false); net.set(R+'host',true).catch(function(){}); if(netStop){ netStop=false; if(G&&G.paused) E.pause(false); } push(); } else if(wasOn&&!offAt) offAt=Date.now(); draw(); });
    /* الخادم أحيانًا ينتبه للاتصال القديم متأخر ويكتب إننا انقطعنا وإحنا موجودين */
    net.on(R+'host',function(s){ if(s===false&&online) net.set(R+'host',true).catch(function(){}); });
    net.beat(R+'host',true,6000);
    flush();
  }
  function openRoom(g,resume){
    U.busy='نجهز الغرفة…'; draw();
    if(!IS_LOCAL&&!fireReady()){ U.busy=null; U.modal={t:'fire'}; draw(); return; }
    var n=makeNet(), tries=0, dead=setTimeout(function(){ if(U.busy){ U.busy=null; U.modal={t:'msg',h:'ما قدرنا نشبك',p:'تأكد من الإنترنت وحاول مرة ثانية، أو العب بوضع الجهاز الواحد.'}; draw(); } },20000);
    n.start().then(function(){ net=n;
      function fresh(){ g.code=String(1000+Math.floor(Math.random()*9000)); return net.set('rooms/'+g.code,{hostUid:net.uid,at:net.now()}).catch(function(e){ if(++tries<6) return fresh(); throw e; }); }
      if(!resume){ var od=Store.get('game4',null); if(od&&!od.single&&od.code) net.set('rooms/'+od.code,null).catch(function(){}); return fresh(); }
      return net.set('rooms/'+g.code+'/hostUid',net.uid).then(function(){ return net.set('rooms/'+g.code+'/at',net.now()); }).catch(function(){ g.players.forEach(function(p){p.uid=null;p.on=false;}); g.screens={}; g.seen={}; toast('انفتحت غرفة برمز جديد'); return fresh(); });
    }).then(function(){ clearTimeout(dead); U.busy=null; mkEngine(g); U.scr='game'; wasPhase=g.phase; if(g.phase==='lobby'&&g.packId) setPack(g.packId); Wake.req(); window.scrollTo(0,0); attach(); })
    .catch(function(e){ console.error(e); clearTimeout(dead); U.busy=null; net=null; U.modal={t:'msg',h:'ما قدرنا نفتح الغرفة',p:'تأكد من الإنترنت، ومن خطوات Firebase (تفعيل الدخول المجهول وقواعد الحماية).'}; draw(); });
  }
  function closeGame(){ if(net&&G&&!G.single){ var c=G.code; Promise.resolve(net.set('rooms/'+c,null)).catch(function(){}).then(function(){ setTimeout(function(){ location.reload(); },150); }); } Store.del('game4'); var had=!!net; G=E=null; U={scr:'home',modal:null,open:{},sel:[],pass:null}; if(!had) draw(); }
  document.addEventListener('visibilitychange',function(){ if(document.hidden&&E&&(G.T||G.A)) { E.pause(true); Store.set('game4',G); } });
  /* انقطاع قصير ما يوقف شي. إذا طوّل: وقت الإجابة يوقف لحاله ويكمل لحاله، والكشف ما يتأثر */
  function offLong(){ return !!offAt&&Date.now()-offAt>2500; }
  setInterval(function(){ if(!E) return; if(offLong()&&!G.single){ if(!offShown){ offShown=true; draw(); } if(G.T&&!G.paused){ netStop=true; E.pause(true); } } else offShown=false; E.tick(); },100);

  /* ---------- وضع الجهاز الواحد: الايباد يدور ---------- */
  function passFlow(){
    var a=E.acting(), k=G.S&&G.S.k;
    if(G.phase==='play'||(G.phase==='judge'&&a.length)){ if(U.pass&&U.pass.pid&&a.indexOf(U.pass.pid)>=0) return; if(U.passOff===k+G.phase) return; D=null; U.pass={pid:a[0],open:false}; U.passK=k; }
    else if(U.pass&&U.pass.pid) U.pass={back:true};
  }

  /* ---------- الرئيسية ---------- */
  function when(t){ try{ return new Date(t).toLocaleDateString('ar-SA-u-ca-gregory-nu-latn',{day:'numeric',month:'long'}); }catch(e){ return ''; } }
  function cntQ(p){ return p.rounds.reduce(function(a,r){return a+r.qs.length;},0); }
  function bad(p){ return p.rounds.reduce(function(a,r){return a+r.qs.filter(function(q){return qProblem(r.type,q);}).length;},0); }
  function saved(){ var g=Store.get('game4',null); return g&&(g.phase!=='lobby'||g.players.length)?g:null; }
  function home(){
    var sv=saved();
    return '<div class="hero">'+LOGO+'</div>'+
      (sv?'<section class="resume"><div><b>'+(sv.packName?'عندك لعبة ما خلصت: '+esc(sv.packName):'عندك غرفة مفتوحة')+'</b><span>'+esc(sv.teams[0].n)+' <b class="px">'+sv.stars[0]+'</b> ضد <b class="px">'+sv.stars[1]+'</b> '+esc(sv.teams[1].n)+'</span></div><button class="btn main" data-a="resume">'+(sv.single?'كمّل اللعبة':'ارجع للغرفة')+'</button><button class="btn ghost" data-a="drop-game">احذفها</button></section>':'')+
      '<div class="doors"><button class="door main" data-a="room"><b>إنشاء غرفة جديدة</b><small>اللاعبين يدخلون بجوالاتهم، وتختار اللعبة من داخل الغرفة</small></button><button class="door" data-a="packs"><b>إعداد الألعاب</b><small>سوّ لعبة جديدة أو عدّل على ألعابك الجاهزة</small></button><button class="door" data-a="single"><b>اللعب بجهاز واحد</b><small>بدون نت وبدون جوالات، والايباد يدور بينكم</small></button><button class="btn ghost" data-a="settings">الإعدادات</button><a class="btn ghost" href="'+esc(appUrl())+'">الرجوع للبداية</a></div>';
  }
  function packsPage(){
    return '<div class="bar"><button class="btn ghost" data-a="home">الرجوع</button><h2>إعداد الألعاب</h2><button class="btn main" data-a="new-pack">لعبة جديدة</button><label class="btn ghost">استيراد ملف<input type="file" id="imp" accept=".json,application/json" hidden></label></div>'+
      (packs.length?'<ul class="packs">'+packs.slice().sort(function(a,b){return b.at-a.at;}).map(function(p){ var b=bad(p); return '<li class="pack" data-k="'+p.id+'"><div class="pi"><h3>'+esc(p.name||'بدون اسم')+'</h3><p>'+(p.rounds.length?p.rounds.map(function(r){return '<span class="tchip">'+esc(TYPES[r.type].name)+' <b class="px">'+r.qs.length+'</b></span>';}).join(''):'ما فيه ألعاب للحين')+'</p><small>آخر تعديل '+when(p.at)+(b?' · <em>'+b+' أسئلة ناقصة</em>':'')+'</small></div><div class="pb"><button class="btn main" data-a="play" data-v="'+p.id+'"'+(p.rounds.length?'':' disabled')+'>افتح غرفة</button><button class="btn" data-a="edit" data-v="'+p.id+'">تعديل</button><button class="btn ghost" data-a="copy" data-v="'+p.id+'">نسخ</button><button class="btn ghost" data-a="export" data-v="'+p.id+'">تصدير</button><button class="btn ghost" data-a="del-pack" data-v="'+p.id+'">حذف</button></div></li>'; }).join('')+'</ul>':'<div class="empty"><p>ما عندك ألعاب. سوّ لعبة جديدة، أو ابدأ بالجاهز وعدّل عليه.</p><button class="btn" data-a="sample">أضف اللعبة التجريبية</button></div>');
  }

  /* ---------- صفحة التجهيز ---------- */
  function fld(path,val,ph,cls,extra){ return '<input class="inp '+(cls||'')+'" data-b="'+path+'" value="'+esc(val)+'" placeholder="'+esc(ph)+'" aria-label="'+esc(ph)+'" '+(extra||'')+'>'; }
  function num(path,val,label,min,max,step,suf){ return '<div class="stepper"><span>'+label+'</span><button class="btn sq" data-a="st" data-v="'+[path,-step,min,max].join('|')+'" aria-label="نقص '+label+'">−</button><b><span class="px">'+val+'</span>'+(suf||'')+'</b><button class="btn sq" data-a="st" data-v="'+[path,step,min,max].join('|')+'" aria-label="زد '+label+'">+</button></div>'; }
  /* نفس العداد بس الرقم ينكتب باليد */
  function numT(path,val,label,min,max,step,suf){ return num(path,val,label,min,max,step,suf).replace('<span class="px">'+val+'</span>','<input class="inp px" inputmode="numeric" maxlength="4" data-n="'+[path,min,max].join('|')+'" value="'+val+'" aria-label="'+label+'">'); }
  function edit(){
    var p=pack;
    return '<div class="bar sticky"><button class="btn ghost" data-a="packs">الرجوع</button>'+fld('name',p.name,'اسم اللعبة','name')+'<span class="saved">ينحفظ تلقائي</span><button class="btn main" data-a="play" data-v="'+p.id+'"'+(p.rounds.length?'':' disabled')+'>افتح غرفة</button></div>'+
      p.rounds.map(function(r,i){
        var o=!!U.open[r.id],b=r.qs.filter(function(q){return qProblem(r.type,q);}).length,R='rounds.'+i+'.';
        return '<section class="rnd" data-k="'+r.id+'"><header><button class="rh" data-a="tog" data-v="'+r.id+'" aria-expanded="'+o+'"><b class="px">'+(i+1)+'</b><span>'+esc(TYPES[r.type].name)+'</span><small>'+r.qs.length+' أسئلة'+(b?' · <em>'+b+' ناقصة</em>':'')+'</small></button><div class="ra"><button class="btn sq" data-a="r-up" data-v="'+i+'" aria-label="قدّم اللعبة"'+(i?'':' disabled')+'>▲</button><button class="btn sq" data-a="r-dn" data-v="'+i+'" aria-label="أخّر اللعبة"'+(i<p.rounds.length-1?'':' disabled')+'>▼</button><button class="btn ghost" data-a="r-copy" data-v="'+i+'">نسخ</button><button class="btn ghost" data-a="r-del" data-v="'+i+'">حذف</button></div></header>'+
        (o?'<div class="rb"><div class="opts">'+num(R+'opts.time',r.opts.time,r.type==='azh'?'وقت الاختيار':'الوقت',10,180,5,' ث')+(r.type==='azh'?num(R+'opts.time2',r.opts.time2,'وقت التوزيع',10,180,5,' ث'):'')+(r.opts.pct?numT(R+'opts.pct',r.opts.pct,'النسبة المطلوبة',1,100,10,'%'):'')+(r.type==='num'?num(R+'opts.n',r.opts.n,'عدد المجاوبين من كل فريق',1,10,1):'')+'</div>'+
          (r.type==='azh'&&r.qs.length%2?'<p class="warnp">الأسئلة بالتناوب بين الفريقين، فخل عددها زوجي. السؤال الأخير ما بينلعب.</p>':'')+
          '<ol class="qs">'+r.qs.map(function(q,j){ var Q=R+'qs.'+j+'.',pr=qProblem(r.type,q); return '<li class="qe" data-k="'+q.id+'"><div class="qt"><b class="px">'+(j+1)+'</b><textarea class="inp" rows="1" data-b="'+Q+'q" placeholder="اكتب السؤال" aria-label="السؤال">'+esc(q.q)+'</textarea></div>'+
            (r.type==='tele'?'<div class="seg"><button class="'+(q.mode!=='diff'?'on':'')+'" data-a="mode" data-v="'+i+'|'+j+'|same">نفس الجواب</button><button class="'+(q.mode==='diff'?'on':'')+'" data-a="mode" data-v="'+i+'|'+j+'|diff">أجوبة مختلفة</button></div>':'')+
            (r.type==='money'?'<div class="ops">'+q.opts.map(function(x,n){return '<div class="op'+(q.ans===n?' right':'')+'"><button class="btn sq" data-a="ans" data-v="'+i+'|'+j+'|'+n+'" aria-label="هذا الجواب الصحيح" aria-pressed="'+(q.ans===n)+'">✓</button>'+fld(Q+'opts.'+n,x,'خيار '+(n+1))+'</div>';}).join('')+'</div>':'')+
            (r.type==='azh'?'<div class="ops">'+q.opts.map(function(x,n){return '<div class="op">'+fld(Q+'opts.'+n,x,'خيار '+(n+1))+'</div>';}).join('')+'</div>':'')+
            (r.type==='num'?'<div class="ops"><div class="op">'+fld(Q+'ans',q.ans,'الجواب الصحيح (رقم)','px','inputmode="decimal"')+'</div><div class="op">'+fld(Q+'unit',q.unit,'الوحدة، مثل: متر (اختياري)')+'</div></div>':'')+
            '<div class="qa">'+(pr?'<em>'+pr+'</em>':'')+(q.pl?'<button class="played" data-a="unpl" data-v="'+i+'|'+j+'" title="اضغط لإزالة العلامة">انلعب '+when(q.pl)+' ✕</button>':'')+'<span class="sp"></span><button class="btn sq" data-a="q-up" data-v="'+i+'|'+j+'" aria-label="قدّم السؤال"'+(j?'':' disabled')+'>▲</button><button class="btn sq" data-a="q-dn" data-v="'+i+'|'+j+'" aria-label="أخّر السؤال"'+(j<r.qs.length-1?'':' disabled')+'>▼</button><button class="btn ghost" data-a="q-del" data-v="'+i+'|'+j+'">حذف</button></div></li>'; }).join('')+'</ol><div class="bar"><button class="btn" data-a="q-add" data-v="'+i+'">سؤال جديد</button><button class="btn" data-a="bank" data-v="'+i+'">من الأسئلة الجاهزة</button></div></div>':'')+'</section>'; }).join('')+
      '<section class="addg"><h3>أضف لعبة</h3><div class="picks">'+TYPE_ORDER.map(function(t){return '<button class="opt" data-a="r-add" data-v="'+t+'">'+esc(TYPES[t].name)+'</button>';}).join('')+'</div><p class="note">تقدر تكرر نفس اللعبة أكثر من مرة وترتبها على كيفك.</p></section>';
  }

  /* ---------- اللاعبون والفريقين ---------- */
  function pRow(p,t,inGame){
    var led=(inGame?G:U.setup).teams[t].ld===p.id, lob=inGame&&!G.single&&G.phase==='lobby';
    return '<li class="pl'+(p.out?' out':'')+'" data-k="'+p.id+'">'+(inGame&&!G.single?'<i class="con'+(p.on?' on':'')+'" title="'+(p.on?'متصل':'غير متصل')+'"></i>':'')+'<span>'+esc(p.name)+'</span><button class="btn sq'+(led?' on':'')+'" data-a="lead" data-v="'+p.id+'" aria-label="خل '+esc(p.name)+' قائد" aria-pressed="'+led+'"><i class="crown"></i></button><button class="btn ghost" data-a="mv" data-v="'+p.id+'">انقل</button>'+(inGame&&!lob?(p.uid?'<button class="btn ghost" data-a="kick" data-v="'+p.id+'">فك الجوال</button>':'')+'<button class="btn ghost" data-a="out" data-v="'+p.id+'">'+(p.out?'رجّعه':'طلّعه')+'</button>':'<button class="btn sq" data-a="p-del" data-v="'+p.id+'" aria-label="حذف '+esc(p.name)+'">✕</button>')+'</li>';
  }
  function pickBtn(p,rs){ var q=rs.reduce(function(a,r){return a+r.qs.length;},0); return '<button class="gsel'+(p?' has':'')+'" data-a="pick"><span>'+(p?'<b>'+esc(p.name||'بدون اسم')+'</b><small>'+rs.length+' ألعاب و'+q+' سؤال</small>':'<b>اختر اللعبة</b><small>من الألعاب اللي جهزتها</small>')+'</span><em>'+(p?'غيّرها':'اختر')+'</em></button>'; }
  function played(p){ return !!p&&p.rounds.some(function(r){return r.qs.some(function(q){return q.pl;});}); }
  function skipSw(on){ return '<label class="sw"><span><b>تخطَّ الأسئلة اللي انلعبت قبل</b></span><input type="checkbox" data-c="skip"'+(on?' checked':'')+'><i></i></label>'; }
  function setPack(id){ var p=packs.find(function(x){return x.id===id;}); if(p) E.setPack(p.id,p.name||'بدون اسم',playable(p,G.skip)); }
  function setup(){
    var s=U.setup,p=packs.find(function(x){return x.id===s.pack;})||{rounds:[]},n=s.players.length,c=[0,1].map(function(t){return s.players.filter(function(x){return x.t===t;}).length;}),ok=c[0]>=2&&c[1]>=2,pl=playable(p,s.skip),q=pl.reduce(function(a,r){return a+r.qs.length;},0),was=played(p);
    return '<div class="bar"><button class="btn ghost" data-a="home">الرجوع</button><h2>اللعب بجهاز واحد</h2></div>'+pickBtn(p.id&&p,pl)+
      '<form class="addp" data-f="addp"><input class="inp" id="pname" placeholder="اسم لاعب، أو عدة أسماء بينها فاصلة" autocomplete="off" aria-label="أسماء اللاعبين"><button class="btn main">أضف</button><button type="button" class="btn" data-a="shuf"'+(n<2?' disabled':'')+'>وزّعهم عشوائي</button></form>'+
      two(function(t){ return '<input class="inp tname" data-t="'+t+'" value="'+esc(s.teams[t].n)+'" maxlength="16" aria-label="اسم الفريق"><ul class="pls">'+s.players.filter(function(x){return x.t===t;}).map(function(x){return pRow(x,t,false);}).join('')+'</ul>'+(c[t]?'':'<p class="note">ما فيه لاعبين</p>'); })+
      '<p class="note"><i class="crown"></i> التاج هو القائد: يوزع القروش والنسب ويعتمدها عن فريقه.</p>'+
      (was?skipSw(s.skip):'')+
      '<div class="go"><p>'+(!p.id?'اختر اللعبة أول.':q?'بتلعبون '+pl.length+' ألعاب و'+q+' سؤال.':'ما فيه أسئلة جاهزة للعب في هذي اللعبة.')+(bad(p)?' الأسئلة الناقصة ما تدخل.':'')+(ok?'':' كل فريق يحتاج لاعبين على الأقل.')+(n>20?' العدد فوق 20، وما جربنا أكثر من كذا.':'')+'</p><button class="btn main lg" data-a="open1"'+(ok&&q?'':' disabled')+'>ابدأ</button></div>';
  }
  function addNames(str){ var s=U.setup; str.split(/[,،\n]/).map(function(x){return x.trim().slice(0,18);}).filter(Boolean).forEach(function(n){ var b=n,k=2; while(s.players.some(function(p){return p.name===n;})) n=b+' '+(k++); var c=s.players.filter(function(p){return p.t===0;}).length; s.players.push({id:'p'+uid(),name:n,t:c<=s.players.length-c?0:1}); }); fixLead(); }
  function fixLead(){ var s=U.setup; [0,1].forEach(function(t){ var m=s.players.filter(function(p){return p.t===t;}); if(!m.some(function(p){return p.id===s.teams[t].ld;})) s.teams[t].ld=m[0]?m[0].id:null; }); Store.set('roster',{players:s.players,teams:s.teams}); }

  /* ---------- إدارة اللعبة ---------- */
  function hostPlay(v){
    var S=G.S,q=E.Q(),ph=G.phase;
    if(!S||['play','judge','locked','decide'].indexOf(ph)<0) return ph==='lobby'?lobby():'<main class="stage" data-ph="'+ph+'">'+stage(v,null,null)+'</main>';
    var h='<main class="stage hostS">'+(S.type==='tele'?modeChip(q):'')+'<h2 class="q sm">'+esc(q.q)+'</h2>';
    if(S.type==='tele'||S.type==='who') h+=two(function(t){ var c=E.calc(t); return '<h3>'+esc(G.teams[t].n)+' <b class="px">'+c.pct+'%</b>'+(c.ok?' <span class="okp">+'+c.pts+'</span>':'')+'</h3><ul class="hl">'+S.r[t].map(function(p){ var a=S.a[p],pl=E.P(p),tx=S.type==='who'?(a.v?E.P(a.v).name:''):a.v,sel=U.sel.indexOf(p)>=0; return '<li class="ha'+(a.void?' x':'')+(a.lock?' lk':'')+(c.hit.indexOf(p)>=0?' hit':'')+(sel?' sel':'')+'" data-k="'+p+'"><button class="hm" data-a="'+(S.type==='tele'&&tx?'sel':'noop')+'" data-v="'+p+'"><span>'+(a.lock?'✓ ':'')+esc(pl.name)+'</span><b>'+(esc(tx)||(ph==='play'?'…':'—'))+'</b></button>'+(S.type==='tele'?'<button class="btn ghost" data-a="void" data-v="'+p+'">'+(a.void?'رجّعه':'إلغاء')+'</button>'+(a.lock||a.void||ph==='judge'?'<button class="btn ghost" data-a="rew" data-v="'+p+'">رجّعه له</button>':''):bk(p,t))+(!a.lock&&!a.void&&!G.single&&ph==='play'?'<button class="btn ghost" data-a="behalf" data-v="'+p+'">جاوب عنه</button>':'')+'</li>'; }).join('')+'</ul>'; })+
      (S.type==='tele'?'<div class="bar judge"><button class="btn" data-a="merge"'+(U.sel.length>1?'':' disabled')+'>خلهم نفس الجواب</button><button class="btn" data-a="split"'+(U.sel.length?'':' disabled')+'>افصل الجواب</button><span class="note">اضغط على الأجوبة لتحديدها</span></div>':'');
    if(S.type==='money') h+=two(function(t){ var x=S.d[t]; return dHead(t,x,S)+moneyRows(v,{d:x.d,m:x.m,ans:q.ans}); });
    if(S.type==='num') h+='<p class="lead">الجواب الصحيح: <b class="px">'+fmtNum(q.ans)+'</b> '+esc(q.unit||'')+'</p>'+two(function(t){ return '<h3>'+esc(G.teams[t].n)+'</h3><ul class="hl">'+S.ord[t].map(function(p,i){ var fx=S.fx[p],past=!fx&&S.v[t][i],cur=!!fx||(!past&&!S.over&&i===S.turn&&ph==='play'),val=fx?(fx.n||'…'):past?fmtNum(past.n):cur?(S.cur[t].n||'…'):'—'; return '<li class="ha'+(past||(cur&&(fx||S.cur[t]).lock)?' lk':'')+(cur?' cur':'')+'"><div class="hm"><span>'+esc(E.P(p).name)+'</span><b class="px">'+esc(val)+'</b></div>'+(cur&&!(fx||S.cur[t]).lock&&!G.single?'<button class="btn ghost" data-a="behalf" data-v="'+p+'">جاوب عنه</button>':bk(p,t))+'</li>'; }).join('')+'</ul>'; });
    if(S.type==='azh'){ var t=S.teams[0],x=S.d[t]; h+='<div class="t'+t+'"><p class="lead"><b>'+esc(E.P(S.star).name)+'</b> '+(S.pick.lock?'اختار <b class="hl1">'+esc(q.opts[S.pick.v])+'</b>':S.pick.v>=0?'محتار على '+esc(q.opts[S.pick.v])+'…':'يختار…')+(S.pick.lock?' '+bk(S.star,t):'')+(S.sub==='pick'&&!G.single?' <button class="btn ghost" data-a="behalf" data-v="'+S.star+'">جاوب عنه</button>':'')+'</p>'+(S.sub==='dist'?dHead(t,x,S):'')+columns(v,{d:x.d,m:x.m,pick:S.pick.v>=0?S.pick.v:null})+'</div>'; }
    return h+'</main>';
  }
  /* زر إرجاع السؤال للاعب، بنفس الشكل في كل الألعاب */
  function bk(p,t){ return !G.single&&E.backable(t).indexOf(p)>=0?'<button class="btn ghost" data-a="back1" data-v="'+p+'">رجّعه له</button>':''; }
  function dHead(t,x,S){ return '<h3>'+esc(G.teams[t].n)+'</h3><p class="dh">'+esc(E.P(x.by).name)+(x.lock?' ✓ قفّل':' يوزع، باقي <b class="px">'+(S.type==='money'?S.tot-sum(x.d):(S.tot-sum(x.d))*25+'%')+'</b>')+(!x.lock&&!G.single&&G.phase==='play'?' <button class="btn ghost" data-a="behalf" data-v="'+x.by+'">وزّع عنه</button>':'')+(x.lock?' '+bk(x.by,t):'')+'</p>'; }
  function lobby(){
    if(G.single) return '<main class="stage lob"><div class="center"><h1 class="title">وضع الجهاز الواحد</h1><p class="lead">الايباد يدور بين اللاعبين. كل ما جاء دور لاعب يطلع اسمه، وما فيه وقت محدد.</p></div>'+two(function(t){ return '<h3>'+esc(G.teams[t].n)+'</h3><ul class="pls">'+G.players.filter(function(p){return p.t===t;}).map(function(p){return pRow(p,t,true);}).join('')+'</ul>'; })+'</main>';
    var pk=packs.find(function(x){return x.id===G.packId;}),n=G.players.length,c=[E.members(0).length,E.members(1).length],on=G.players.filter(function(p){return p.on;}).length,
      no=!G.rounds.length?(G.packId?'هذي اللعبة ما فيها أسئلة جاهزة. اختر غيرها.':'اختر اللعبة عشان تبدأ.'):c[0]<2||c[1]<2?'كل فريق يحتاج لاعبين على الأقل.':'';
    return '<main class="stage lob"><div class="join"><div>'+qrSVG(link())+'<p>صوّروا الباركود، أو اكتبوا الرمز من «دخول اللاعبين»</p><p class="code"><b class="px">'+G.code+'</b></p></div><div class="shares"><button class="btn ghost" data-a="share">شارك رابط الغرفة</button><button class="btn ghost" data-a="screens">شاشات العرض</button></div></div><div class="lobr">'+
      pickBtn(G.packId&&{name:G.packName},G.rounds)+(played(pk)?skipSw(G.skip):'')+
      two(function(t){ return '<input class="inp tname" data-t="'+t+'" value="'+esc(G.teams[t].n)+'" maxlength="16" aria-label="اسم الفريق"><ul class="pls">'+G.players.filter(function(p){return p.t===t;}).map(function(p){return pRow(p,t,true);}).join('')+'</ul>'+(c[t]?'':'<p class="note">ننتظر اللاعبين…</p>'); })+
      '<form class="addp" data-f="addg"><button type="button" class="btn" data-a="shuf"'+(n<2?' disabled':'')+'>وزّعهم عشوائي</button><input class="inp" id="gname" placeholder="أضف لاعب بدون جوال" autocomplete="off" aria-label="لاعب بدون جوال"><button class="btn">أضف</button></form>'+
      '<p class="note">'+(no?'<b>'+no+'</b> ':'')+(n?'متصل <b class="px">'+on+'</b> من <b class="px">'+n+'</b>. ':'')+'<i class="crown"></i> التاج هو القائد: يوزع القروش والنسب عن فريقه.</p></div></main>';
  }
  function mainBtn(){
    var ph=G.phase,S=G.S,b=function(a,t,c,off){return '<button class="btn '+(c||'main')+' lg" data-a="'+a+'"'+(off?' disabled':'')+'>'+t+'</button>';};
    if(G.paused) return b('pause','كمّل اللعب');
    if(ph==='lobby') return b('start','ابدأ اللعبة','main',!E.ready()); if(ph==='intro') return b('next','السؤال الأول');
    if(ph==='play') return b('stop','أنهِ الوقت','');
    if(ph==='judge') return b('reveal','اعتمد واكشف'); if(ph==='locked') return b('reveal','اكشف');
    if(ph==='decide') return b('ext','زدهم 20 ثانية')+(S.sub==='pick'?b('behalfstar','جاوب عنه',''):b('acc','اعتمد التوزيع الحالي',''));
    if(ph==='reveal') return S.done?b('next',G.qi+1<E.round().qs.length?'السؤال التالي':'نتيجة اللعبة'):(S.rv?b('fast','اكشف الكل','ghost'):'<span class="note">الكشف…</span>');
    if(ph==='gameEnd') return b('next',G.ri+1<G.rounds.length?'اللعبة التالية':'النتيجة النهائية'); if(ph==='final') return G.single?b('close','الرجوع للرئيسية'):b('again','لعبة ثانية بنفس الغرفة')+b('close','إنهاء الغرفة','x');
    return '';
  }
  function game(){
    var v=E.pub(),mid=['count','play','judge','decide','locked','reveal'].indexOf(G.phase)>=0;
    if(U.pass&&G.phase!=='lobby') return passH(v);
    return (!G.single&&!online&&(!wasOn||offLong())?'<div class="net bad">'+(netStop?'انقطع اتصالك. الوقت موقف وبيكمل لحاله إذا رجع.':'انقطع اتصالك، نحاول نرجعه…')+'</div>':'')+topBar(v)+hostPlay(v)+'<div class="foot">'+progress(v)+'<div class="ctl"><div class="cm">'+mainBtn()+'</div>'+(mid?'<button class="btn ghost" data-a="pause">'+(G.paused?'تشغيل':'إيقاف')+'</button>'+(G.T?'<button class="btn ghost" data-a="plus">+15 ث</button>':'')+(G.phase!=='count'?'<button class="btn ghost" data-a="m-back">رجّع السؤال</button>':''):'')+(G.phase!=='lobby'&&G.phase!=='final'&&G.phase!=='gameEnd'?'<button class="btn ghost" data-a="skip">تخطي</button>':'')+(G.phase!=='lobby'&&G.phase!=='final'?'<button class="btn ghost" data-a="m-players">اللاعبون</button>':'')+'<button class="btn ghost" data-a="m-tools">أدوات</button></div></div>';
  }
  function passH(v){
    var p=U.pass;
    if(p.back) return '<main class="center gate"><h1 class="title">رجّع الايباد للمقدم</h1><button class="btn main lg" data-a="pass-back">أنا المقدم</button></main>';
    var pl=E.P(p.pid); if(!p.open) return '<main class="center gate"><p class="lead">عطِ الايباد لـ</p><h1 class="title huge tc'+pl.t+'">'+esc(pl.name)+'</h1><button class="btn main lg" data-a="pass-open">أنا '+esc(pl.name)+'</button><button class="btn ghost" data-a="pass-host">أنا المقدم، ورّني اللعبة</button></main>';
    return '<main class="stage solo">'+actFor(p.pid,v)+'</main>';
  }
  function actFor(pid,v){ var me=E.me(pid),tm=E.team(E.P(pid).t); if(!D||D.k!==me.k||D.pid!==pid){ D=draftFor(me,tm); D.pid=pid; } return player(v,me,D,tm); }

  /* ---------- النوافذ ---------- */
  function modal(){
    var m=U.modal; if(!m) return ''; var x='',done='<button class="btn main" data-a="x">تم</button>';
    if(m.t==='ask') x='<h2>'+esc(m.h)+'</h2><p>'+esc(m.p||'')+'</p><div class="bar"><button class="btn main" data-a="yes">'+esc(m.y)+'</button><button class="btn ghost" data-a="x">إلغاء</button></div>';
    if(m.t==='msg') x='<h2>'+esc(m.h)+'</h2><p>'+esc(m.p)+'</p>'+done;
    if(m.t==='fire') x='<h2>باقي ربط Firebase</h2><p>اللعب من الجوالات يحتاج حساب Firebase مجاني يتجهز مرة وحدة. الخطوات في ملف «خطوات Firebase».</p><p>تقدر تلعب الحين بوضع الجهاز الواحد.</p>'+done;
    if(m.t==='settings') x='<h2>الإعدادات</h2>'+soundPanel()+'<button class="btn" data-a="m-snd">اسمع الأصوات</button>'+(IS_LOCAL||fireReady()?'<button class="btn" data-a="test">افحص الاتصال</button>'+(m.r?'<p class="note">'+esc(m.r)+'</p>':''):'<p class="note">Firebase ما انربط للحين، والمتاح وضع الجهاز الواحد.</p>')+'<p class="note">عشان ما تضيع تجهيزاتك: أضف اللعبة للشاشة الرئيسية وافتحها منها دايم، وصدّر نسخة من التجهيزات المهمة.</p>'+done;
    if(m.t==='bank'){ var r=pack.rounds[m.i]; x='<h2>أسئلة جاهزة: '+esc(TYPES[r.type].name)+'</h2><div class="blist">'+bankOrder(r.type).map(function(i,n,all){ var b=BANK[r.type][i],hd=bankHead(r.type,i),t=r.type==='who'?b:b[0],has=r.qs.some(function(q){return q.q===t;}); return (hd&&(!n||hd!==bankHead(r.type,all[n-1]))?'<h3>'+hd+'</h3>':'')+'<button class="row'+(has?' sel':'')+'" data-a="bk" data-v="'+i+'" aria-pressed="'+has+'"><span class="rt">'+esc(t)+'</span>'+(r.type==='tele'?'<small>'+(b[1]==='same'?'نفس الجواب':'مختلف')+'</small>':'')+'<b>'+(has?'✓':'+')+'</b></button>'; }).join('')+'</div>'+done; }
    if(m.t==='players') x='<h2>اللاعبون</h2>'+(G.single?'':'<div class="join sm">'+qrSVG(link())+'<p>الرمز <b class="px">'+G.code+'</b></p></div>')+two(function(t){return '<h3>'+esc(G.teams[t].n)+'</h3><ul class="pls">'+G.players.filter(function(p){return p.t===t;}).map(function(p){return pRow(p,t,true);}).join('')+'</ul>';})+'<form class="addp" data-f="addg"><input class="inp" id="gname" placeholder="لاعب جديد" autocomplete="off" aria-label="لاعب جديد"><button class="btn">أضف</button></form><p class="note">نقل اللاعبين والإضافة تأثيرها من السؤال الجاي.</p>'+done;
    if(m.t==='tools') x='<h2>أدوات المقدم</h2>'+two(function(t){ return '<h3>'+esc(G.teams[t].n)+'</h3><div class="stepper"><span>النقاط</span><button class="btn sq" data-a="sc" data-v="'+t+'|-1">−</button><b class="px">'+G.score[t]+'</b><button class="btn sq" data-a="sc" data-v="'+t+'|1">+</button></div><div class="stepper"><span>النجوم</span><button class="btn sq" data-a="ss" data-v="'+t+'|-1">−</button><b class="px">'+G.stars[t]+'</b><button class="btn sq" data-a="ss" data-v="'+t+'|1">+</button></div>'; })+soundPanel()+'<button class="btn" data-a="m-snd">اسمع الأصوات</button>'+(G.single?'':'<button class="btn" data-a="screens">باركود شاشات العرض</button>')+(G.phase!=='final'&&G.phase!=='lobby'?'<button class="btn ghost" data-a="fin">روح للنتيجة النهائية</button>':'')+'<button class="btn ghost" data-a="leave">اطلع وكمّل بعدين</button><button class="btn ghost" data-a="close">إنهاء اللعبة وحذفها</button>'+done;
    if(m.t==='screens') x='<h2>شاشات العرض</h2><p>صوّر الباركود من الجهاز اللي بتعرض عليه، أو أرسل له الرابط. بعدها اختر: شاشة عامة أو شاشة فريق.</p><div class="join sm">'+qrSVG(link(1))+'</div><p class="lk" dir="ltr">'+esc(link(1))+'</p><div class="shares">'+(navigator.share?'<button class="btn main" data-a="share" data-v="1">شارك الرابط</button>':'')+'<button class="btn'+(navigator.share?'':' main')+'" data-a="copyl" data-v="1">انسخ الرابط</button></div><p class="note">للابتوب أو التلفزيون: افتح اللعبة، ثم «دخول اللاعبين»، واكتب الرمز <b class="px">'+G.code+'</b> واضغط «افتحها كشاشة عرض».</p><p class="note">متصل الحين: '+Object.keys(G.screens).filter(function(u){return pres[u];}).length+' شاشات</p><button class="btn ghost" data-a="x">تم</button>';
    if(m.t==='pick'){ var cur=G?G.packId:U.setup.pack,sk=G?G.skip:U.setup.skip; x='<h2>اختر اللعبة</h2>'+(packs.length?'<div class="plist">'+packs.slice().sort(function(a,b){return b.at-a.at;}).map(function(p){ var rs=playable(p,sk),q=rs.reduce(function(a,r){return a+r.qs.length;},0); return '<button class="opt'+(p.id===cur?' sel':'')+'" data-a="setpack" data-v="'+p.id+'"'+(q?'':' disabled')+'>'+esc(p.name||'بدون اسم')+'<small>'+(q?rs.map(function(r){return esc(TYPES[r.type].name)+' '+r.qs.length;}).join('، '):'ما فيها أسئلة جاهزة للعب')+'</small></button>'; }).join('')+'</div>':'<p>ما عندك ألعاب جاهزة. سوّ لعبة من «إعداد الألعاب».</p>')+(G?'<p class="note">تبي تعدّل على لعبة؟ من أدوات اختر «اطلع وكمّل بعدين»، والغرفة تبقى واللاعبين ينتظرونك.</p>':'')+'<button class="btn ghost" data-a="x">إغلاق</button>'; }
    if(m.t==='sounds') x='<h2>أصوات اللعبة</h2><p class="note">اضغط على أي صوت عشان تسمعه.</p>'+soundList()+done;
    if(m.t==='back'){
      if(!G.S||['play','judge','locked','decide','reveal'].indexOf(G.phase)<0){ U.modal=null; return ''; }
      var L=E.canBack()?[E.backable(0),E.backable(1)]:[[],[]],all=L[0].concat(L[1]);
      x='<h2>رجّع السؤال</h2>'+(G.phase==='reveal'?'<p>'+(G.S.done?'نقاط هذا السؤال تنشال، وتنحسب من جديد بعد الكشف.':'الكشف يوقف وترجع لمراجعة الأجوبة.')+'</p><button class="btn main" data-a="review">ارجع لمراجعة الأجوبة</button>'
        :all.length?'<p class="note">اختر مين يعدّل جوابه. الباقين تبقى أجوبتهم.</p>'+two(function(t){ return '<h3>'+esc(G.teams[t].n)+'</h3>'+(L[t].length?L[t].map(function(p){ return '<button class="btn" data-a="back1" data-v="'+p+'">'+esc(E.P(p).name)+'</button>'; }).join('')+(L[t].length>1?'<button class="btn ghost" data-a="backt" data-v="'+t+'">الفريق كله</button>':''):'<p class="note">ما فيه أجوبة ترجع</p>'); })
        :'<p>للحين ما أحد أكّد جوابه.</p>')+(G.T?'<button class="btn" data-a="plus">زد 15 ثانية</button>':'')+'<button class="btn ghost" data-a="redo">أعد السؤال من البداية للكل</button><button class="btn ghost" data-a="x">إغلاق</button>';
    }
    if(m.t==='behalf'){ var a=actFor(m.pid,E.pub()); if(!a||E.me(m.pid).lock){ U.modal=null; return ''; } x='<p class="kick">تجاوب عن '+esc(E.P(m.pid).name)+'</p>'+a+'<button class="btn ghost" data-a="x">إغلاق</button>'; }
    return '<div class="modal" data-a="bg"><div class="box'+(m.t==='players'||m.t==='bank'||m.t==='tools'?' wideb':'')+'" role="dialog" aria-modal="true">'+x+'</div></div>';
  }
  function ask(h,p,y,f){ U.modal={t:'ask',h:h,p:p,y:y,f:f}; draw(); }
  function draw(){
    var h=U.busy?'<main class="center gate">'+LOGO+'<p class="lead">'+U.busy+'</p></main>':U.scr==='home'?'<main class="page">'+home()+'</main>':U.scr==='packs'?'<main class="page">'+packsPage()+'</main>':U.scr==='edit'?'<main class="page">'+edit()+'</main>':U.scr==='setup'?'<main class="page">'+setup()+'</main>':game();
    patch(root,'<div class="app host '+U.scr+'">'+h+modal()+'</div>'); after(root); root.querySelectorAll('textarea').forEach(grow);
  }
  function grow(t){ t.style.height='auto'; t.style.height=t.scrollHeight+4+'px'; }
  function pub(){ return E.pub(); }

  /* ---------- الأزرار ---------- */
  function swap(a,i,j){ var t=a[i]; a[i]=a[j]; a[j]=t; }
  function ij(v){ return v.split('|').map(function(x){return isNaN(x)?x:+x;}); }
  function setPath(o,p,v){ p=p.split('.'); for(var i=0;i<p.length-1;i++) o=o[p[i]]; o[p[p.length-1]]=v; }
  function getPath(o,p){ return p.split('.').reduce(function(x,k){return x[k];},o); }
  function go(s){ U.scr=s; window.scrollTo(0,0); }
  function roster(){ return Store.get('roster',{players:[],teams:[{n:'الذيابة'},{n:'الصقور'}]}); }
  function newRoom(v){ var p=v&&packs.find(function(x){return x.id===v;}); return makeGame({single:false,packId:p?p.id:null,packName:p?p.name||'بدون اسم':'',rounds:p?playable(p):[],players:[],teams:roster().teams.map(function(t){return {n:t.n,ld:null};})}); }
  function fresh1(f){ var g=saved(); if(g) ask('عندك '+(g.packName?'لعبة ما خلصت':'غرفة مفتوحة')+'، نحذفها؟','عشان نفتح غرفة جديدة لازم ننهي القديمة.','احذفها وافتح جديدة',function(){ f(); }); else f(); }
  var A={
    noop:function(){}, home:function(){ clearTimeout(saveT); savePacks(); go('home'); }, packs:function(){ clearTimeout(saveT); savePacks(); go('packs'); },
    x:function(){ U.modal=null; }, yes:function(){ var f=U.modal.f; U.modal=null; f(); },
    settings:function(){ U.modal={t:'settings'}; },
    test:function(){ var m=U.modal; m.r='نفحص…'; var n=makeNet(),t0; n.app='host'; n.start().then(function(){ t0=Date.now(); var c='rooms/test'+uid(); return n.set(c,{hostUid:n.uid,at:n.now()}).then(function(){ return n.set(c+'/pub','x'); }).then(function(){ return n.set(c,null); }); }).then(function(){ m.r='الاتصال شغال (سرعة الرد '+Math.round((Date.now()-t0)/3)+' ملي ثانية)'; draw(); }).catch(function(e){ m.r='فيه مشكلة: '+(e.code||e.message); draw(); }); setTimeout(function(){ if(m.r==='نفحص…'){ m.r='ما وصل رد. تأكد من الإنترنت ومن databaseURL.'; draw(); } },12000); },
    'new-pack':function(){ pack={id:uid(),name:'',at:Date.now(),rounds:[]}; packs.push(pack); savePacks(); go('edit'); },
    sample:function(){ packs.push(samplePack()); savePacks(); },
    edit:function(v){ pack=packs.find(function(p){return p.id===v;}); if(pack.rounds.length===1) U.open[pack.rounds[0].id]=true; go('edit'); },
    copy:function(v){ var p=clone(packs.find(function(p){return p.id===v;})); p.id=uid(); p.name+=' (نسخة)'; p.at=Date.now(); p.rounds.forEach(function(r){ r.id=uid(); r.qs.forEach(function(q){ q.id=uid(); delete q.pl; }); }); packs.push(p); savePacks(); },
    'del-pack':function(v){ var p=packs.find(function(p){return p.id===v;}); ask('حذف «'+(p.name||'بدون اسم')+'»؟','بيروح مع كل أسئلته وما يرجع.','احذف',function(){ packs=packs.filter(function(x){return x!==p;}); savePacks(); draw(); }); },
    'export':function(v){ var p=packs.find(function(p){return p.id===v;}),nm=(p.name||'تجهيز').replace(/[\\/:*?"<>|]/g,'-')+'.json',s=JSON.stringify({barr:1,pack:p}),f; try{ f=new File([s],nm,{type:'application/json'}); }catch(e){} if(f&&navigator.canShare&&navigator.canShare({files:[f]})&&/iPad|iPhone|Android/.test(navigator.userAgent)||f&&navigator.canShare&&navigator.maxTouchPoints>1&&/Mac/.test(navigator.platform)) navigator.share({files:[f]}).catch(function(){}); else { var a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([s],{type:'application/json'})); a.download=nm; a.click(); } },
    room:function(){ fresh1(function(){ openRoom(newRoom(null)); }); }, play:function(v){ clearTimeout(saveT); savePacks(); fresh1(function(){ openRoom(newRoom(v)); }); },
    single:function(){ var r=roster(); U.setup={pack:null,players:r.players.map(function(p){return {id:p.id,name:p.name,t:p.t};}),teams:r.teams,skip:false}; fixLead(); go('setup'); },
    pick:function(){ U.modal={t:'pick'}; }, setpack:function(v){ if(G) setPack(v); else U.setup.pack=v; U.modal=null; },
    share:function(v){ shareUrl('لعبة البر',link(v)); }, copyl:function(v){ copyText(link(v)); }, again:function(){ E.again(); U.modal={t:'pick'}; },
    tog:function(v){ U.open[v]=!U.open[v]; },
    'r-add':function(v){ var r=newRound(v); pack.rounds.push(r); U.open[r.id]=true; saveSoon(); },
    'r-up':function(v){ swap(pack.rounds,+v,+v-1); saveSoon(); }, 'r-dn':function(v){ swap(pack.rounds,+v,+v+1); saveSoon(); },
    'r-copy':function(v){ var r=clone(pack.rounds[+v]); r.id=uid(); r.qs.forEach(function(q){q.id=uid(); delete q.pl;}); pack.rounds.splice(+v+1,0,r); saveSoon(); },
    'r-del':function(v){ var r=pack.rounds[+v]; ask('حذف '+TYPES[r.type].name+'؟','بتنحذف معها '+r.qs.length+' أسئلة.','احذف',function(){ pack.rounds.splice(+v,1); saveSoon(); draw(); }); },
    'q-add':function(v){ var r=pack.rounds[+v],q=newQ(r.type); r.qs.push(q); saveSoon(); setTimeout(function(){ var e=root.querySelector('[data-k="'+q.id+'"] textarea'); if(e) e.focus(); },30); },
    'q-up':function(v){ v=ij(v); swap(pack.rounds[v[0]].qs,v[1],v[1]-1); saveSoon(); }, 'q-dn':function(v){ v=ij(v); swap(pack.rounds[v[0]].qs,v[1],v[1]+1); saveSoon(); },
    'q-del':function(v){ v=ij(v); var qs=pack.rounds[v[0]].qs,f=function(){ qs.splice(v[1],1); saveSoon(); draw(); }; if(qs[v[1]].q.trim()) ask('حذف السؤال؟',qs[v[1]].q,'احذف',f); else f(); },
    mode:function(v){ v=ij(v); pack.rounds[v[0]].qs[v[1]].mode=v[2]; saveSoon(); }, ans:function(v){ v=ij(v); pack.rounds[v[0]].qs[v[1]].ans=v[2]; saveSoon(); }, unpl:function(v){ v=ij(v); delete pack.rounds[v[0]].qs[v[1]].pl; saveSoon(); },
    st:function(v){ v=v.split('|'); var k=+v[1],o=getPath(pack,v[0]),q=Math.abs(k); setPath(pack,v[0],Math.min(+v[3],Math.max(+v[2],k>0?Math.floor(o/q)*q+q:Math.ceil(o/q)*q-q))); var f=root.querySelector('[data-n^="'+v[0]+'|"]'); if(f) f.value=getPath(pack,v[0]); saveSoon(); },
    bank:function(v){ U.modal={t:'bank',i:+v}; },
    bk:function(v){ var r=pack.rounds[U.modal.i],q=bankQ(r.type,+v),k=r.qs.findIndex(function(x){return x.q===q.q;}); if(k>=0) r.qs.splice(k,1); else { if(r.qs.length&&!r.qs[r.qs.length-1].q.trim()&&!(r.qs[r.qs.length-1].opts||[]).some(Boolean)) r.qs.pop(); r.qs.push(q); } saveSoon(); },
    shuf:function(){ if(G) return E.shuffle(); var s=U.setup; shuffle(s.players).forEach(function(p,i){ p.t=i%2; }); fixLead(); Snd.play('tap'); },
    'p-del':function(v){ if(G){ var p=E.P(v); if(p&&p.uid) drop(p.uid,'المقدم طلّعك من الغرفة'); return E.removePlayer(v); } U.setup.players=U.setup.players.filter(function(p){return p.id!==v;}); fixLead(); },
    mv:function(v){ if(G) E.move(v); else { var p=U.setup.players.find(function(p){return p.id===v;}); p.t=1-p.t; fixLead(); } },
    lead:function(v){ if(G) E.setLead(v); else { var p=U.setup.players.find(function(p){return p.id===v;}); U.setup.teams[p.t].ld=v; fixLead(); } },
    open1:function(){ mkEngine(build(true)); wasPhase='lobby'; go('game'); Wake.req(); flush(); },
    resume:function(){ var g=Store.get('game4',null); if(!g) return; if(g.T||g.A){ if(!g.paused){ [g.T,g.A].forEach(function(x){ if(x) x.left=Math.max(5000,Math.min(x.dur||5000,x.end-Date.now())); }); g.paused=true; } } if(g.single){ mkEngine(g); go('game'); Wake.req(); flush(); } else openRoom(g,true); },
    'drop-game':function(){ ask('حذف اللعبة اللي ما خلصت؟','أسئلتها تبقى محفوظة في إعداد الألعاب.','احذف',function(){ Store.del('game4'); draw(); }); },
    start:function(){ setPack(G.packId); if(E.ready()) E.start(); }, next:function(){ E.next(); }, stop:function(){ E.stopTime(); }, reveal:function(){ E.reveal(); }, ext:function(){ E.extend(20); if(G.single) U.passOff=null; }, acc:function(){ E.accept(); },
    behalfstar:function(){ E.extend(60); U.modal={t:'behalf',pid:G.S.star}; }, behalf:function(v){ D=null; U.modal={t:'behalf',pid:v}; },
    pause:function(){ netStop=false; E.pause(!G.paused); }, plus:function(){ E.addTime(15); }, skip:function(){ var intro=G.phase==='intro'; if(G.phase==='reveal') return E.skip(); ask(intro?'تخطي هذي اللعبة كاملة؟':'تخطي السؤال؟',intro?'بننتقل للعبة اللي بعدها بدون نجمة.':'ما أحد بياخذ عليه نقاط.','تخطي',function(){ E.skip(); draw(); }); },
    'm-players':function(){ U.modal={t:'players'}; }, 'm-tools':function(){ U.modal={t:'tools'}; }, screens:function(){ U.modal={t:'screens'}; },
    'm-back':function(){ U.modal={t:'back'}; }, 'm-snd':function(){ U.modal={t:'sounds'}; }, fast:function(){ E.fast(); },
    back1:function(v){ U.modal=null; U.passOff=null; D=null; E.reopen([v]); }, backt:function(v){ U.modal=null; U.passOff=null; D=null; E.reopenTeam(+v); },
    review:function(){ U.modal=null; E.review(); }, redo:function(){ ask('نعيد السؤال من البداية؟','كل الأجوبة تنمسح، ونفس اللاعبين يجاوبون من جديد.','أعد السؤال',function(){ U.passOff=null; D=null; E.redo(); draw(); }); },
    sc:function(v){ v=ij(v); E.adjScore(v[0],v[1]); }, ss:function(v){ v=ij(v); E.adjStar(v[0],v[1]); },
    kick:function(v){ var p=E.P(v); if(p.uid) drop(p.uid); p.uid=null; p.on=false; E.touch(); }, out:function(v){ E.setOut(v,!E.P(v).out); },
    'void':function(v){ E.voidAns(v); }, rew:function(v){ if(G.single) U.passOff=null; E.rewrite(v); }, sel:function(v){ var i=U.sel.indexOf(v); if(i>=0) U.sel.splice(i,1); else U.sel.push(v); }, merge:function(){ E.merge(U.sel); U.sel=[]; }, split:function(){ E.split(U.sel); U.sel=[]; },
    fin:function(){ ask('ننهي اللعبة الحين؟','بتطلع النتيجة النهائية بالنجوم الحالية.','أنهِ',function(){ E.finish(); draw(); }); },
    leave:function(){ if(G.phase!=='lobby') E.pause(true); Store.set('game4',G); location.reload(); }, close:function(){ if(G.phase==='final') return closeGame(); ask('إنهاء اللعبة وحذفها؟','ما تقدر تكملها بعدين. أسئلتها تبقى محفوظة في إعداد الألعاب.','أنهِ اللعبة',closeGame); },
    'pass-open':function(){ U.pass.open=true; D=null; }, 'pass-back':function(){ U.pass=null; }, 'pass-host':function(){ U.passOff=G.S.k+G.phase; U.pass=null; }
  };
  function build(single){ var s=U.setup,p=packs.find(function(x){return x.id===s.pack;}); return makeGame({single:single,packId:p.id,packName:p.name||'بدون اسم',rounds:playable(p,s.skip),players:clone(s.players),teams:clone(s.teams)}); }
  function curPid(){ return U.modal&&U.modal.t==='behalf'?U.modal.pid:U.pass&&U.pass.pid; }
  function sendP(pid){ E.input(pid,{k:D.k,v:D.v,lock:D.lock}); if(!D||!D.lock) return; if(U.modal&&U.modal.t==='behalf') U.modal=null; }
  root.addEventListener('click',function(e){
    var b=e.target.closest('[data-a]'); if(!b||b.disabled) return; var a=b.dataset.a,v=b.dataset.v;
    if(a==='bg'){ if(e.target===b){ U.modal=null; draw(); } return; }
    if(D&&E&&curPid()&&/^p-(lock|set|add|inc|dec|mark)$/.test(a)){ var pid=curPid(); if(playAct(a,v,pub(),E.me(pid),D,E.team(E.P(pid).t))) sendP(pid); draw(); return; }
    if(A[a]){ var t0=Date.now(); Snd.at=0; A[a](v); if(!/^(noop|sel|p-)/.test(a)&&Snd.at<t0) Snd.play('tap'); draw(); }   /* إذا الزر شغّل صوته الخاص ما نزيد فوقه صوت الضغطة */
  });
  /* رقم مكتوب: ينحفظ إذا كان صحيح، وعند الخروج من الخانة ينضبط بين أقل وأكثر قيمة */
  function typed(t,end){ var a=t.dataset.n.split('|'),n=toNum(t.value.replace(/[%٪]/g,'')); if(n===null) return; n=Math.round(n); if(end) n=Math.min(+a[2],Math.max(+a[1],n)); if(n>=+a[1]&&n<=+a[2]){ setPath(pack,a[0],n); saveSoon(); } }
  root.addEventListener('focusin',function(e){ if(e.target.dataset.n) e.target.select(); });
  root.addEventListener('keydown',function(e){ if(e.key==='Enter'&&e.target.dataset.n) e.target.blur(); });
  root.addEventListener('input',function(e){
    var t=e.target,d=t.dataset;
    if(d.n&&pack) typed(t);
    if(d.b&&pack){ setPath(pack,d.b,t.value); saveSoon(); if(t.nodeName==='TEXTAREA') grow(t); }
    if(d.t!=null&&G){ G.teams[+d.t].n=t.value.trim()||('فريق '+(+d.t+1)); var ro=roster(); ro.teams[+d.t].n=G.teams[+d.t].n; Store.set('roster',ro); push(); }
    else if(d.t!=null&&U.setup){ U.setup.teams[+d.t].n=t.value||('فريق '+(+d.t+1)); fixLead(); }
    if(d.p&&D&&curPid()){ D.v=t.value; sendP(curPid()); draw(); }
  });
  root.addEventListener('change',function(e){
    var t=e.target; if(t.dataset.b) draw(); if(t.dataset.n&&pack){ typed(t,true); draw(); t.value=getPath(pack,t.dataset.n.split('|')[0]); } if(t.dataset.c==='skip'){ if(G){ G.skip=t.checked; setPack(G.packId); } else U.setup.skip=t.checked; draw(); }
    if(t.id==='imp'&&t.files[0]){ var r=new FileReader(); r.onload=function(){ try{ var p=JSON.parse(r.result).pack; if(!p||!Array.isArray(p.rounds)) throw 0; p=cleanPack(p); packs.push(p); savePacks(); toast('انضاف «'+p.name+'»'); }catch(x){ toast('هذا الملف مو من لعبة البر'); } t.value=''; draw(); }; r.readAsText(t.files[0]); }
  });
  function cleanPack(p){ var o={id:uid(),name:String(p.name||'مستورد').slice(0,60),at:Date.now(),rounds:[]}; p.rounds.forEach(function(r){ if(!TYPES[r.type]) return; var n=newRound(r.type); Object.keys(n.opts).forEach(function(k){ if(+r.opts[k]>0) n.opts[k]=+r.opts[k]; }); if(n.opts.pct) n.opts.pct=Math.min(100,Math.max(1,Math.round(n.opts.pct))); n.qs=(r.qs||[]).map(function(q){ var x=newQ(r.type); x.q=String(q.q||''); if(x.mode&&q.mode==='diff') x.mode='diff'; if(x.opts) x.opts=x.opts.map(function(_,i){return String((q.opts||[])[i]||'');}); if('ans' in x) x.ans=r.type==='money'?+q.ans:String(q.ans==null?'':q.ans); if('unit' in x) x.unit=String(q.unit||''); return x; }); o.rounds.push(n); }); return o; }
  root.addEventListener('submit',function(e){ e.preventDefault(); var f=e.target.dataset.f; if(f==='addp'){ var i=document.getElementById('pname'); addNames(i.value); i.value=''; draw(); i.focus(); } if(f==='addg'){ var g=document.getElementById('gname'),n=g.value.trim().slice(0,18); if(n){ if(byName(n)) toast('فيه لاعب بهذا الاسم'); else { E.addPlayer(n); g.value=''; E.touch(); } } } });
  root.addEventListener('keydown',function(e){ if(e.key==='Enter'&&(e.target.dataset.p||e.target.nodeName==='TEXTAREA')){ e.preventDefault(); e.target.blur(); } if(e.key==='Escape'&&U.modal){ U.modal=null; draw(); } });
  draw();
}
