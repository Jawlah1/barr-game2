/* ===== أدوات عامة ===== */
function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); }
function uid(){ return Math.random().toString(36).slice(2,8)+Date.now().toString(36).slice(-4); }
function clone(o){ return JSON.parse(JSON.stringify(o)); }
function shuffle(a){ a=a.slice(); for(var i=a.length-1;i>0;i--){ var j=Math.floor(Math.random()*(i+1)),t=a[i]; a[i]=a[j]; a[j]=t; } return a; }
function sum(a){ return (a||[]).reduce(function(x,y){return x+y;},0); }
function latinDigits(s){ return String(s==null?'':s).replace(/[٠-٩]/g,function(c){return c.charCodeAt(0)-1632;}).replace(/[۰-۹]/g,function(c){return c.charCodeAt(0)-1776;}).replace(/٫/g,'.').replace(/[٬,]/g,''); }
function toNum(s){ s=latinDigits(s).trim(); return /^-?\d+(\.\d+)?$/.test(s)?parseFloat(s):null; }
function fmtNum(n){ return n==null?'—':String(Math.round(n*1000)/1000); }
/* توحيد الكتابة: "السكر" و"سكر" و"سُكّر" نفس الجواب */
function normWord(s){
  s=latinDigits(s).toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/ؤ/g,'و').replace(/ئ/g,'ي').replace(/[^\u0621-\u064Aa-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();
  return s.split(' ').map(function(w){ return w.length>4&&w.slice(0,2)==='ال'?w.slice(2):w; }).join(' ');
}
/* رابط لنفس اللعبة، مع الحفاظ على خيارات التجربة */
function appUrl(o){ var q=new URLSearchParams(location.search),p=new URLSearchParams(); Object.keys(o||{}).forEach(function(k){ p.set(k,o[k]); }); ['local','cloud','u','sw'].forEach(function(k){ if(q.has(k)&&!p.has(k)) p.set(k,q.get(k)); }); var s=p.toString(); return location.origin+location.pathname+(s?'?'+s:''); }
function copyText(t){
  function old(){ var a=document.createElement('textarea'); a.value=t; a.style.cssText='position:fixed;opacity:0'; document.body.appendChild(a); a.select(); var ok=false; try{ ok=document.execCommand('copy'); }catch(e){} a.remove(); toast(ok?'انتسخ الرابط':'ما قدرنا ننسخ. انسخ الرابط بيدك'); }
  if(navigator.clipboard&&navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function(){ toast('انتسخ الرابط'); },old); else old();
}
function shareUrl(t,url){ if(navigator.share) navigator.share({title:t,url:url}).catch(function(e){ if(e&&e.name!=='AbortError') copyText(url); }); else copyText(url); }
/* ===== تخزين على نفس الجهاز ===== */
var Store={
  get:function(k,d){ try{ var v=localStorage.getItem('barr.'+k); return v==null?d:JSON.parse(v); }catch(e){ return d; } },
  set:function(k,v){ try{ localStorage.setItem('barr.'+k,JSON.stringify(v)); return true; }catch(e){ return false; } },
  del:function(k){ try{ localStorage.removeItem('barr.'+k); }catch(e){} }
};
/* ===== تحديث الصفحة بدون ما يضيع التركيز أو الحركة ===== */
function patch(el,html){
  if(el.__h===html) return; el.__h=html;
  var t=document.createElement(el.tagName); t.innerHTML=html; patchKids(el,t);
}
function patchKids(a,b){
  var i=0,x=a.firstChild,y=b.firstChild;
  while(y){
    var ny=y.nextSibling;
    if(!x){ a.appendChild(y); y=ny; continue; }
    var k=y.nodeType===1&&y.getAttribute('data-k');
    if(x.nodeType===1&&x.getAttribute('data-k')!==(k||null)||(k&&x.nodeType!==1)){
      var f=null; if(k){ for(var z=x.nextSibling;z;z=z.nextSibling) if(z.nodeType===1&&z.getAttribute('data-k')===k){ f=z; break; } }
      if(f){ a.insertBefore(f,x); x=f; } else { a.insertBefore(y,x); y=ny; continue; }
    }
    var nx=x.nextSibling;
    if(x.nodeType!==y.nodeType||x.nodeName!==y.nodeName) a.replaceChild(y,x);
    else if(x.nodeType===3){ if(x.data!==y.data) x.data=y.data; }
    else if(x.nodeType===1){ patchAttrs(x,y); if(!x.hasAttribute('data-raw')) patchKids(x,y); }
    x=nx; y=ny;
  }
  while(x){ var n=x.nextSibling; a.removeChild(x); x=n; }
}
function patchAttrs(x,y){
  var i,at;
  for(i=x.attributes.length-1;i>=0;i--){ at=x.attributes[i]; if(!y.hasAttribute(at.name)&&!(at.name==='style'&&x.hasAttribute('data-fit'))) x.removeAttribute(at.name); }
  for(i=0;i<y.attributes.length;i++){ at=y.attributes[i]; if(x.getAttribute(at.name)!==at.value) x.setAttribute(at.name,at.value); }
  if(x===document.activeElement) return;
  if(x.nodeName==='INPUT'){ if(x.type==='checkbox'||x.type==='radio') x.checked=y.hasAttribute('checked'); else if(x.type!=='file'&&x.value!==(y.getAttribute('value')||'')) x.value=y.getAttribute('value')||''; }
  else if(x.nodeName==='TEXTAREA'){ if(x.value!==y.value) x.value=y.value; }
}
/* ===== الأصوات: نوعان، "show" أصوات التقديم و"fx" أصوات اللعب ===== */
var Snd={
  ctx:null, on:Store.get('snd',null)||{show:true,fx:true},
  defaults:function(show,fx){ if(!Store.get('snd',null)) this.on={show:show,fx:fx}; },
  set:function(k,v){ this.on[k]=v; Store.set('snd',this.on); this.load(); },
  res:null, at:0, wait:{}, bad:{},
  unlock:function(){ var s=this; try{ if(!s.ctx) s.ctx=new (window.AudioContext||window.webkitAudioContext)(); if(s.ctx.state!=='running'){ var p=s.ctx.resume(); s.res=p; if(p&&p.then) p.then(function(){ s.res=null; },function(){ s.res=null; }); } s.load(); }catch(e){} },
  tone:function(f,at,d,type,v,f2){
    var c=this.ctx,o=c.createOscillator(),g=c.createGain(),t=c.currentTime+at;
    o.type=type||'square'; o.frequency.setValueAtTime(f,t); if(f2) o.frequency.exponentialRampToValueAtTime(f2,t+d);
    g.gain.setValueAtTime(0.0001,t); g.gain.linearRampToValueAtTime(v||.06,t+.008); g.gain.exponentialRampToValueAtTime(0.0001,t+d);
    o.connect(g); g.connect(c.destination); o.start(t); o.stop(t+d+.02);
  },
  noise:function(at,d,v,fr){
    var c=this.ctx,n=Math.floor(c.sampleRate*d),b=c.createBuffer(1,n,c.sampleRate),a=b.getChannelData(0); for(var i=0;i<n;i++) a[i]=(Math.random()*2-1)*(1-i/n);
    var s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain(); s.buffer=b; f.type='lowpass'; f.frequency.value=fr||1200; g.gain.value=v||.15; s.connect(f); f.connect(g); g.connect(c.destination); s.start(c.currentTime+at);
  },
  /* أصوات مسجلة في مجلد snd: مستوى كل صوت. وإذا ما تحمّل الملف نرجع للصوت المولّد تحت */
  files:{count:.5,go:1,intro:1,drum:1,roll:.5,card:1,strike:1,match:1,join:1,tally:1,crown:1,out:1,answer:1,reveal:1,good:.5,bad:.5,win:1,final:1,timeup:.5,warn:1,tick:1,coin:1,uncoin:1,block:1,tap:1,turn:1,lock:1},
  buf:{}, out:null,
  load:function(){
    var s=this; if(!s.ctx) return;
    Object.keys(s.files).forEach(function(n){ if(s.buf[n]!==undefined||!(s.on[(s.map[n]||['show'])[0]]||(/^(lock|block)$/.test(n)&&s.on.show))) return; s.buf[n]=null;
      fetch('snd/'+n+'.mp3').then(function(r){ if(!r.ok) throw 0; return r.arrayBuffer(); }).then(function(b){ return new Promise(function(ok,no){ s.ctx.decodeAudioData(b,ok,no); }); }).then(function(b){ s.buf[n]=b; var w=s.wait[n]; delete s.wait[n]; if(w&&Date.now()-w.t<700) s.play(w.n,w.x); }).catch(function(){ s.bad[n]=1; setTimeout(function(){ delete s.buf[n]; },15000); }); });
  },
  /* x من 0 إلى 1: كل ما قرب الكشف من نهايته ارتفعت النغمة. و"strike+bad" يعني الأول ثم الثاني مع حركته */
  last:{},
  play:function(n,x){
    var s=this,i=n?n.indexOf('+'):-1; if(i>0){ this.play(n.slice(0,i),x); setTimeout(function(){ s.play(n.slice(i+1),x); },420); return; }
    if(n&&(i=n.indexOf('*'))>0){ var z=+n.slice(i+1),h=n.slice(0,i); for(var q=0;q<z;q++) setTimeout(function(q){ s.play(h,z>1?q/(z-1):0); },q*170+230,q); return; }   /* "sq*4" = أربع مربعات تنزل ورا بعض */
    var m=this.map[n],c=this.ctx,f=n==='in'?'lock':n==='sq'?'block':n; if(!m||!this.on[m[0]]||!c) return;
    this.at=Date.now();
    if(c.state!=='running'){ var t0=this.at; if(this.res&&this.res.then) this.res.then(function(){ if(c.state==='running'&&Date.now()-t0<700) s.play(n,x); },function(){}); return; }   /* أول ضغطة: الصوت لسه يفتح */
    try{
      if(c.currentTime-(this.last[f]||-9)<.09) return; this.last[f]=c.currentTime;   /* نفس الصوت مرتين بنفس اللحظة */
      if(!this.buf[f]){ if(this.bad[f]) m[1].call(this); else { this.last[f]=-9; this.wait[f]={t:this.at,n:n,x:x}; } return; }   /* الملف لسه يتحمّل: ننتظره، وما نشغّل الصوت المولّد إلا إذا فشل */
      if(!this.out){ this.out=c.createDynamicsCompressor(); this.out.connect(c.destination); }
      var b=c.createBufferSource(),g=c.createGain(); b.buffer=this.buf[f]; g.gain.value=this.files[f];
      if(x&&/^(card|coin|block|sq|count|out)$/.test(n)) b.playbackRate.value=[1,1.122,1.335,1.498][Math.min(3,Math.round(x*3))];   /* نغمات من نفس السلّم */
      b.connect(g); g.connect(this.out);
      /* الطويل يخفت إذا بدأ صوت كبير بعده. الضغطات والقروش والأصوات القصيرة ما تقطعه، والطبول يقطعها أي كشف */
      var big=/^(roll|drum|intro|win|final|good|bad|tally|answer|reveal|count|go|timeup)$/.test(n);
      if(this.long&&(big||(this.longN==='roll'&&/^(out|card|strike|match|crown)$/.test(n)))){ try{ this.long.gain.setTargetAtTime(0,c.currentTime,.12); }catch(e){} this.long=null; }
      if(/^(roll|intro|win|final|good|bad|tally)$/.test(n)){ this.long=g; this.longN=n; }
      b.start();
    }catch(e){}
  },
  map:{
    count:['show',function(){ this.tone(440,0,.14,'square',.07); this.noise(0,.08,.12,500); }],
    go:['show',function(){ this.tone(660,0,.12,'square',.07); this.tone(990,.1,.28,'square',.07); }],
    intro:['show',function(){ var s=this; [294,370,440,587].forEach(function(f,i){ s.tone(f,i*.11,.2,'square',.05); s.noise(i*.11,.09,.16,260); }); }],
    warn:['show',function(){ this.tone(880,0,.06,'square',.05); }],
    timeup:['show',function(){ this.tone(330,0,.18,'sawtooth',.06); this.tone(220,.18,.4,'sawtooth',.06); }],
    drum:['show',function(){ for(var i=0;i<9;i++) this.noise(i*.07,.07,.08+i*.014,320); }],
    reveal:['show',function(){ this.tone(523,0,.1,'triangle',.12); this.tone(784,.09,.22,'triangle',.12); }],
    roll:['show',function(){ for(var i=0;i<26;i++) this.noise(i*.075,.07,.04+i*.006,320); }],
    card:['show',function(){ this.noise(0,.06,.16,1800); this.tone(392,.02,.08,'triangle',.1); }],
    answer:['show',function(){ this.noise(0,.5,.3,200); this.tone(523,0,.5,'triangle',.12); this.tone(1047,.05,.5,'triangle',.08); }],
    strike:['show',function(){ this.noise(0,.3,.1,3000); this.noise(.34,.12,.25,300); }],
    match:['show',function(){ this.tone(523,.1,.2,'triangle',.1); this.tone(784,.25,.3,'triangle',.1); }],
    sq:['show',function(){ this.map.block[1].call(this); }],
    tally:['show',function(){ var s=this; for(var i=0;i<14;i++) s.tone(400+i*45,1.6*(1-Math.pow(1-i/14,1/3)),.05,'triangle',.08); setTimeout(function(){ s.map.answer[1].call(s); },1600); }],
    crown:['show',function(){ this.tone(1568,0,.12,'triangle',.06); this.tone(1175,.14,.12,'triangle',.06); this.tone(1047,.4,.4,'triangle',.1); }],
    join:['show',function(){ this.noise(0,.25,.1,2500); this.tone(196,.2,.2,'triangle',.12); }],
    tick:['show',function(){ this.tone(1047,0,.04,'triangle',.012); }],
    in:['show',function(){ this.map.lock[1].call(this); }],
    out:['show',function(){ this.tone(300,0,.22,'square',.05,120); }],
    good:['show',function(){ var s=this; [523,659,784,1047].forEach(function(f,i){ s.tone(f,i*.08,.2,'square',.06); }); }],
    bad:['show',function(){ this.tone(233,0,.2,'square',.06); this.tone(175,.2,.4,'square',.06); }],
    win:['show',function(){ var s=this; [392,523,659,784,659,784,1047].forEach(function(f,i){ s.tone(f,i*.13,.26,'square',.06); s.tone(f/2,i*.13,.26,'triangle',.08); s.noise(i*.13,.08,.12,300); }); }],
    final:['show',function(){ this.map.win[1].call(this); }],
    block:['fx',function(){ this.tone(700,0,.06,'triangle',.1); }],
    coin:['fx',function(){ this.tone(988,0,.06,'square',.04); this.tone(1319,.05,.16,'square',.04); }],
    uncoin:['fx',function(){ this.tone(660,0,.12,'square',.035,330); }],
    tap:['fx',function(){ this.tone(520,0,.05,'triangle',.08); }],
    lock:['fx',function(){ this.noise(0,.05,.2,2000); this.tone(392,.03,.08,'square',.05); this.tone(587,.1,.16,'square',.05); }],
    turn:['fx',function(){ this.tone(587,0,.1,'triangle',.12); this.tone(880,.12,.2,'triangle',.12); }]
  }
};
/* ===== رقم يعدّ من قيمته القديمة للجديدة. القيمة في data-up والبداية في data-from ===== */
var CALM=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
function animNums(root){
  root.querySelectorAll('[data-up]').forEach(function(e){
    var to=+e.dataset.up,suf=e.dataset.suf||'',old=e.__up; if(old===to&&e.textContent) return;
    var a=old!=null?old:(e.dataset.from!=null?+e.dataset.from:to); e.__up=to; cancelAnimationFrame(e.__r); clearTimeout(e.__s);
    function put(n){ e.textContent=fmtNum(n)+suf; }
    if(CALM||a===to||document.hidden) return put(to);
    if(old!=null){ e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); }
    var wait=old==null?+(e.dataset.wait||0):0,t0=null,dur=+(e.dataset.dur||650),whole=a%1===0&&to%1===0; put(a);
    e.__s=setTimeout(function(){ cancelAnimationFrame(e.__r); put(to); },wait+dur+120);   /* جهاز بطيء: الرقم الصحيح يطلع بكل الأحوال */
    e.__r=requestAnimationFrame(function f(t){ if(t0===null) t0=t+wait; var k=Math.min(1,Math.max(0,(t-t0)/dur)),z=1-Math.pow(1-k,3),n=a+(to-a)*z; put(k===1?to:whole?Math.round(n):Math.round(n*10)/10); if(k<1) e.__r=requestAnimationFrame(f); });
  });
}
/* ===== مربعات ازهلني: أكبر مربع يدخل في الشاشة ===== */
var Fit={k:'',c:0};
function fitCols(root){
  var el=root.querySelector('.cols'),app=root.firstElementChild; if(!el||!app) return;
  var k=el.dataset.fit+'|'+innerWidth+'|'+innerHeight+'|'+el.clientWidth, max=Math.floor((el.clientWidth-4*parseFloat(getComputedStyle(el).columnGap||8))/5), lo=16, hi=Math.min(max,Fit.k===k?Fit.c:max);
  function ok(c){ el.style.setProperty('--c',c+'px'); return app.offsetHeight<=innerHeight; }
  if(ok(hi)) lo=hi; else while(hi-lo>1){ var m=(lo+hi)>>1; if(ok(m)) lo=m; else hi=m; }
  el.style.setProperty('--c',lo+'px'); Fit={k:k,c:lo};
}
function after(root){ animNums(root); fitCols(root); }
addEventListener('resize',function(){ var a=document.getElementById('app'); if(a) fitCols(a); });
if(document.fonts&&document.fonts.ready) document.fonts.ready.then(function(){ Fit.k=''; var a=document.getElementById('app'); if(a) fitCols(a); });
/* ===== منع قفل الشاشة ===== */
var Wake={ l:null, want:false, req:function(){ var s=this; s.want=true; if(s.l||!navigator.wakeLock) return; navigator.wakeLock.request('screen').then(function(l){ s.l=l; l.addEventListener('release',function(){ s.l=null; }); }).catch(function(){}); } };
document.addEventListener('pointerdown',function(){ Snd.unlock(); if(Wake.want) Wake.req(); },true);
/* الآيباد والآيفون ما يفتحون الصوت إلا مع رفع الإصبع أو الضغطة الكاملة */
['touchend','click'].forEach(function(k){ document.addEventListener(k,function(){ if(!Snd.ctx||Snd.ctx.state!=='running') Snd.unlock(); },true); });
document.addEventListener('visibilitychange',function(){ if(!document.hidden&&Snd.ctx&&Snd.ctx.state!=='running') Snd.unlock(); });
document.addEventListener('visibilitychange',function(){ if(!document.hidden&&Wake.want) Wake.req(); });
function qrSVG(text){
  var q=qrcode(0,'M'); q.addData(text); q.make(); var n=q.getModuleCount(),p='';
  for(var r=0;r<n;r++) for(var c=0;c<n;c++) if(q.isDark(r,c)) p+='M'+(c+3)+' '+(r+3)+'h1v1h-1z';
  return '<svg class="qr" viewBox="0 0 '+(n+6)+' '+(n+6)+'" shape-rendering="crispEdges" role="img" aria-label="باركود الدخول"><rect width="100%" height="100%" fill="#fff"/><path d="'+p+'" fill="#160d26"/></svg>';
}
