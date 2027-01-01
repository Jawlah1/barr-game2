/* ===== جهاز اللاعب أو شاشة العرض ===== */
function ClientApp(root,code,isScreen){
  var net=makeNet(),R='rooms/'+code+'/',v=null,me=null,team={},D=null,host=true,on=false,started=false,gone=false,menu=false,join=Store.get('join.'+code+LU,null),offTeam=null,sndT=null,inMsg={},err='',wait=0,inBad=0,nameV=Store.get('name'+LU,'');
  net.app=(isScreen?'screen':'player')+LU;
  if(isScreen) join=JSON.parse(sessionStorage.getItem('barr.scr.'+code+LU)||'null'); if(IS_LOCAL&&!isScreen) join=JSON.parse(sessionStorage.getItem('barr.join'+LU)||'null');
  Snd.defaults(isScreen,true); Clock.now=function(){ return net.now(); };
  function draw(){
    var h;
    if(err) h=wrap(''+LOGO+'<p class="lead">'+esc(err)+'</p><button class="btn main" data-a="reload">حاول مرة ثانية</button>');
    else if(!started||(!v&&!gone)) h=wrap(''+LOGO+'<p class="lead">نشبك باللعبة…</p>');
    else if(gone) h=wrap(''+LOGO+'<p class="lead">ما لقينا هذي الغرفة. تأكد من الرمز أو صوّر الباركود من جديد.</p><a class="btn main" href="'+esc(appUrl({join:1}))+'">اكتب رمز ثاني</a>');
    else if(!me||(!me.pid&&me.scr==null)) h=isScreen?pickScreen():pickName();
    else h=main();
    var bar=started&&!err&&!gone?(!on&&late('on')?'<div class="net bad">انقطع اتصالك، نحاول نرجعك…</div>':!host&&late('host')?'<div class="net">المقدم انقطع، انتظروا لحظة…</div>':''):'';
    patch(root,'<div class="app '+(isScreen?'screen':'phone')+(me&&me.scr==='all'?' big':'')+'">'+bar+h+(menu?menuH():'')+'</div>'); after(root);
  }
  /* انقطاع أقل من ثانيتين ونص ما نعرضه: يرجع لحاله */
  var since={},pkT=0;
  function late(k){ return !!since[k]&&Date.now()-since[k]>2400; }
  function mark(k,ok){ if(ok) since[k]=0; else if(!since[k]){ since[k]=Date.now(); setTimeout(draw,2500); } }
  function wrap(x){ return '<main class="center gate">'+x+'</main>'; }
  function pickName(){
    var off=v.pl.filter(function(p){return !p.on&&!p.out;});
    return '<main class="gate names">'+LOGO+'<form class="enter" data-f="name"><p class="lead">الغرفة <b class="px">'+esc(v.code)+'</b>. وش اسمك؟</p>'+(me&&me.err&&!wait?'<p class="errp" role="alert">'+esc(me.err)+'</p>':'')+'<input class="inp namei" id="nm" value="'+esc(nameV)+'" maxlength="18" placeholder="اكتب اسمك" autocomplete="off" aria-label="اسمك"><button class="btn main lg"'+(wait?' disabled':'')+'>'+(wait?'ندخلك…':'ادخل الغرفة')+'</button></form>'+
      (off.length?'<div class="back"><p class="note">كنت داخل وانقطعت؟ اضغط اسمك</p><div class="chips">'+off.map(function(p){ return '<button class="btn" data-a="iam" data-v="'+p.id+'"'+(wait?' disabled':'')+'>'+esc(p.n)+'</button>'; }).join('')+'</div></div>':'')+'</main>';
  }
  function pickScreen(){ return '<main class="center gate">'+LOGO+'<p class="lead">وش بتعرض هذي الشاشة؟</p><div class="picks"><button class="opt" data-a="scr" data-v="all">شاشة عامة للكل</button><button class="opt tb0" data-a="scr" data-v="0">شاشة '+esc(v.teams[0].n)+'</button><button class="opt tb1" data-a="scr" data-v="1">شاشة '+esc(v.teams[1].n)+'</button></div></main>'; }
  function side(){ if(me.scr!=null) return me.scr==='all'?null:+me.scr; var p=v.pl.find(function(p){return p.id===me.pid;}); return p?p.t:null; }
  function main(){
    var act=''; if(me.pid&&v.s&&me.role){ if(!D||D.k!==me.k) D=loadDraft()||draftFor(me,team); if(me.role==='dist'&&!D.v&&team.k===v.s.k) D.v=team.d.slice(); act=player(v,me,D,team); }
    var sd=side(), who=me.pid?'<span class="me">'+esc(V_nm(v,me.pid))+(sd!=null&&v.teams[sd].ld===me.pid?' <i class="crown" title="القائد"></i>':'')+'</span>':'';
    var star=v.s&&v.s.type==='azh'&&v.s.star===me.pid;  /* صاحب السؤال ما يشوف توزيع فريقه */
    return topBar(v,sd)+'<main class="stage" data-ph="'+v.phase+'">'+(act||(star&&v.phase==='play'&&v.s.sub==='dist'?'<div class="act sent"><h2>فريقك يتوقع اختيارك</h2><p>لا تلمّح لهم!</p></div>':stage(v,star?null:team,sd)))+'</main><div class="foot">'+progress(v)+'<div class="mebar">'+who+'<button class="btn ghost ic" data-a="menu" aria-label="الإعدادات">⚙</button></div></div>';
  }
  function menuH(){ return '<div class="modal" data-a="menu-bg"><div class="box"><h2>الإعدادات</h2>'+soundPanel()+(isScreen?'<button class="btn ghost" data-a="full">ملء الشاشة</button><button class="btn ghost" data-a="leave">تغيير نوع الشاشة</button>':'<button class="btn ghost" data-a="leave">مو أنا، غيّر الاسم</button>')+'<button class="btn main" data-a="menu">تم</button></div></div>'; }
  function loadDraft(){ try{ var d=JSON.parse(sessionStorage.getItem('barr.draft'+LU)); return d&&d.c===code&&d.k===me.k&&!(d.lock&&!me.lock&&false)?d:null; }catch(e){ return null; } }
  function sendIn(){ var s=JSON.stringify(inMsg); Promise.resolve(net.set(R+'in/'+net.uid,s)).then(function(){ inBad=0; },function(e){ console.error('in',e); if(inBad++<6) setTimeout(function(){ if(JSON.stringify(inMsg)===s) sendIn(); },700*inBad); }); }
  /* ننتظر رد المقدم على الدخول. إذا تأخر: اتصال جديد مرتين، ثم نحدّث الصفحة مرة وحدة، وبعدها نقول للاعب */
  function inRoom(){ return !!me&&(!!me.pid||me.scr!=null); }
  function waitIn(){
    clearTimeout(wait); var steps=[3500,4500,5000,8000],i=0;
    (function next(){ wait=setTimeout(function(){
      i++; if(i<3) net.again();
      if(i===3&&host&&!IS_LOCAL){ var k='barr.re.'+code,l=+sessionStorage.getItem(k)||0; if(Date.now()-l>90000){ sessionStorage.setItem(k,Date.now()); return location.reload(); } }
      if(i<steps.length) return next();
      wait=0; if(!inRoom()) me={err:host?'ما وصلنا رد من المقدم. تأكد إن الغرفة مفتوحة وحاول مرة ثانية.':'المقدم مو متصل الحين. خلك هنا، وبندخلك أول ما يرجع.'}; draw();
    },steps[i]); })();
  }
  function send(now){
    D.c=code; sessionStorage.setItem('barr.draft'+LU,JSON.stringify(D)); inMsg.m={k:D.k,v:D.v,lock:D.lock,m:me.role==='mark'?D.m:undefined};
    clearTimeout(sndT); if(now) sendIn(); else sndT=setTimeout(sendIn,140);
  }
  function doJoin(j){ j.n=uid(); join=j; inBad=0; clearTimeout(wait); wait=0; if(!j.leave) waitIn(); if(isScreen) sessionStorage.setItem('barr.scr.'+code+LU,JSON.stringify(j)); else if(IS_LOCAL) sessionStorage.setItem('barr.join'+LU,JSON.stringify(j)); else Store.set('join.'+code+LU,j); inMsg={j:j}; sendIn(); }
  function locks(s){ return !s?0:(s.ok?s.ok.length:0)+(s.lk?s.lk.filter(Boolean).length:0); }
  function sounds(o,n){
    if(!o) return; var a=o.phase,b=n.phase,os=o.s,ns=n.s;
    if(a!==b){ if(a==='play'&&o.T&&o.T.end&&o.T.end-net.now()<500) Snd.play('timeup'); if(b==='intro') Snd.play('intro'); if(b==='play'&&a==='count') Snd.play('go'); if(b==='reveal') Snd.play('drum'); if(b==='gameEnd') Snd.play('win'); if(b==='final') Snd.play('final'); }
    else if(b==='reveal'&&os&&ns&&os.rv!==ns.rv) Snd.play(ns.snd,ns.pr);
    if(ns&&os&&os.k===ns.k&&a==='play'&&b!=='reveal'&&(locks(ns)>locks(os)||(ns.type==='num'&&os.act&&ns.act&&ns.turn===os.turn&&ns.act.length<os.act.length))) Snd.play('in');
  }
  root.addEventListener('click',function(e){
    var b=e.target.closest('[data-a]'); if(!b||b.disabled) return; var a=b.dataset.a,val=b.dataset.v;
    if(a==='menu-bg'){ if(e.target===b){ menu=false; draw(); } return; }
    if(a==='reload') return location.reload();
    if(a==='iam'){ doJoin({pid:val}); return draw(); } if(a==='scr'){ doJoin({scr:val}); return; }
    if(a==='menu'){ menu=!menu; return draw(); }
    if(a==='peek'&&D){ var pd=D; pd.pk=!pd.pk; clearTimeout(pkT); if(pd.pk) pkT=setTimeout(function(){ pd.pk=false; draw(); },4000); return draw(); }   /* جواب التخاطر مخفي بعد التأكيد، ويطلع 4 ثواني */
    if(a==='full'){ var r=document.documentElement; (r.requestFullscreen||r.webkitRequestFullscreen||function(){}).call(r); return; }
    if(a==='leave'){ menu=false; doJoin({leave:1}); return draw(); }
    if(a.slice(0,2)==='p-'&&D&&playAct(a,val,v,me,D,team)){ send(true); draw(); }
  });
  root.addEventListener('submit',function(e){ e.preventDefault(); if(e.target.dataset.f!=='name'||wait) return; var n=nameV.replace(/\s+/g,' ').trim(); if(!n){ me={err:'اكتب اسمك أول'}; return draw(); } Store.set('name'+LU,n); document.activeElement&&document.activeElement.blur(); doJoin({name:n}); draw(); });
  root.addEventListener('input',function(e){ if(e.target.id==='nm') nameV=e.target.value; if(e.target.dataset.p&&D&&!D.lock){ D.v=e.target.value; send(false); draw(); } });
  root.addEventListener('keydown',function(e){ if(e.key==='Enter'&&e.target.dataset.p){ e.preventDefault(); e.target.blur(); } });
  Wake.req(); draw();
  net.start().then(function(){
    started=true;
    var ld=setTimeout(function(){ if(!v&&!on){ err='ما قدرنا نشبك. تأكد من الإنترنت.'; draw(); } },20000);
    net.on(R+'pub',function(s){ if(!s){ gone=!!on||IS_LOCAL; if(v) { v=null; gone=true; } return draw(); } gone=false; err=''; clearTimeout(ld); var n=JSON.parse(s); sounds(v,n); v=n; draw(); });
    net.on(R+'host',function(s){ host=s!==false; mark('host',host); draw(); });
    net.on(R+'to/'+net.uid,function(s){ var n=s?JSON.parse(s):null; if(n&&n.role&&n.role!=='mark'&&(!me||me.k!==n.k||me.role!==n.role)&&v&&v.phase!=='count'){ Snd.play('turn'); if(navigator.vibrate&&navigator.userActivation&&navigator.userActivation.hasBeenActive) navigator.vibrate(120); } me=n; if(n){ clearTimeout(wait); wait=0; } draw(); });
    net.on(R+'seat/'+net.uid+'/t',function(t){ if(offTeam){ offTeam(); offTeam=null; } team={}; if(t) offTeam=net.on(R+'team/'+t,function(s){ var n=s?JSON.parse(s):{}; if(isScreen&&n.d&&team.d&&n.k===team.k){ var x=sum(n.d)-sum(team.d); if(x) Snd.play(x<0?'uncoin':v&&v.s&&v.s.type==='azh'?'block':'coin',v&&v.s&&v.s.tot?sum(n.d)/v.s.tot:0); } team=n; draw(); },function(){}); else draw(); });
    net.beat(R+'pres/'+net.uid,true,8000);   /* يثبت إننا موجودين، ويكشف الاتصال الميت */
    net.connected(function(c){ on=c; mark('on',c); if(c){ net.bye(R+'pres/'+net.uid,false); Promise.resolve(net.set(R+'pres/'+net.uid,true)).catch(function(){}); if(join&&!inMsg.j){ inMsg.j=join; sendIn(); if(!join.leave&&!inRoom()) waitIn(); } } draw(); });
  }).catch(function(e){ console.error(e); err='ما قدرنا نشبك. تأكد من الإنترنت.'; draw(); });
}
