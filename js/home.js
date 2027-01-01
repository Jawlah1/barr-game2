/* ===== الصفحة الرئيسية: لاعب أو مقدم، ودخول الغرفة بالباركود أو الرمز ===== */
function EntryApp(root,join){
  var scr=join?'join':'home',code='',err='',stream=null,scan=false;
  var JSQR='https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js',JSQR_H='sha384-b5Ya4Bq3qCyz39m2ISh+4DxjAIljdeFwK/BsXLuj9gugaNwAcj/ia15fxNZL9Nlx';
  function draw(){
    var h=scr==='home'?'<main class="center gate">'+LOGO+'<div class="doors"><button class="door main" data-a="join"><b>دخول اللاعبين</b><small>صوّر باركود الغرفة أو اكتب رمزها</small></button><a class="door" href="'+esc(appUrl({host:1}))+'"><b>دخول المقدم</b><small>افتح غرفة، أو جهّز ألعابك</small></a></div></main>'
      :'<main class="center gate">'+LOGO+'<form class="enter" data-f="code"><button type="button" class="btn main lg" data-a="scan">صوّر باركود الغرفة</button><p class="or">أو اكتب رمز الغرفة</p>'+(err?'<p class="errp" role="alert">'+esc(err)+'</p>':'')+'<input class="inp codei" id="code" value="'+code+'" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="0000" aria-label="رمز الغرفة"><button class="btn lg">ادخل</button><button type="button" class="btn ghost" data-a="screen">افتحها كشاشة عرض</button><button type="button" class="btn ghost" data-a="home">الرجوع</button></form></main>';
    patch(root,'<div class="app entry">'+h+(scan?'<div class="scan" data-k="scan"><video data-raw playsinline muted autoplay></video><i></i><div><p>وجّه الكاميرا على الباركود</p><button class="btn lg" data-a="stop">إلغاء</button></div></div>':'')+'</div>');
  }
  function enter(c,s){ var o={r:c}; if(s) o.s=1; location.href=appUrl(o); }
  function typed(s){ if(!/^\d{4}$/.test(code)){ err='الرمز أربعة أرقام، وتلقاه تحت الباركود عند المقدم'; return draw(); } enter(code,s); }
  function stop(){ scan=false; if(stream) stream.getTracks().forEach(function(t){t.stop();}); stream=null; draw(); }
  /* نأخذ الرمز فقط من الباركود، وما نفتح أي رابط ثاني */
  function read(t){ var m; try{ m=new URL(t).searchParams; }catch(e){ return false; } var c=m.get('r'); if(!/^\d{4}$/.test(c||'')) return false; stop(); enter(c,m.get('s')==='1'); return true; }
  function reader(){
    if(window.BarcodeDetector) return BarcodeDetector.getSupportedFormats().then(function(f){ if(f.indexOf('qr_code')<0) throw 0; var d=new BarcodeDetector({formats:['qr_code']}); return function(v){ return d.detect(v).then(function(r){ return r[0]&&r[0].rawValue; }); }; }).catch(lib);
    return lib();
  }
  function lib(){
    return (window.jsQR?Promise.resolve():new Promise(function(ok,no){ var s=document.createElement('script'); s.src=JSQR; s.integrity=JSQR_H; s.crossOrigin='anonymous'; s.onload=ok; s.onerror=no; document.head.appendChild(s); })).then(function(){
      var cv=document.createElement('canvas'),x=cv.getContext('2d',{willReadFrequently:true});
      return function(v){ var k=Math.min(1,640/Math.max(v.videoWidth,v.videoHeight)),w=cv.width=Math.round(v.videoWidth*k),h=cv.height=Math.round(v.videoHeight*k); x.drawImage(v,0,0,w,h); var r=jsQR(x.getImageData(0,0,w,h).data,w,h); return Promise.resolve(r&&r.data); };
    });
  }
  function start(){
    err=''; if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){ err='الكاميرا ما تشتغل من هنا. اكتب الرمز، أو صوّر الباركود بكاميرا الجوال.'; return draw(); }
    scan=true; draw(); var bad=0;
    navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'},audio:false}).then(function(s){
      if(!scan){ s.getTracks().forEach(function(t){t.stop();}); return; }
      stream=s; var v=root.querySelector('.scan video'); v.srcObject=s; v.play().catch(function(){});
      return reader().then(function(f){ (function loop(){ if(!scan) return; if(v.readyState<2||!v.videoWidth) return setTimeout(loop,150); f(v).then(function(t){ if(t&&scan&&!read(t)&&!bad++) toast('هذا مو باركود لعبة البر'); },function(){}).then(function(){ setTimeout(loop,180); }); })(); });
    }).catch(function(e){ stop(); err=e&&e.name==='NotAllowedError'?'الكاميرا مو مسموحة. اسمح لها من إعدادات المتصفح، أو اكتب الرمز.':'ما قدرنا نشغّل الكاميرا. اكتب الرمز، أو صوّر الباركود بكاميرا الجوال.'; draw(); });
  }
  root.addEventListener('click',function(e){ var b=e.target.closest('[data-a]'); if(!b) return; var a=b.dataset.a;
    if(a==='join'||a==='home'){ scr=a; err=''; draw(); } if(a==='scan') start(); if(a==='stop') stop(); if(a==='screen') typed(true); });
  root.addEventListener('input',function(e){ if(e.target.id==='code'){ code=latinDigits(e.target.value).replace(/\D/g,'').slice(0,4); if(e.target.value!==code) e.target.value=code; } });
  root.addEventListener('submit',function(e){ e.preventDefault(); typed(false); });
  draw();
}
