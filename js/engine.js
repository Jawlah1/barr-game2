/* ===== محرك اللعبة: كل القوانين والنقاط هنا، ويشتغل على جهاز المقدم فقط ===== */
var TYPES={
  tele:{name:'التخاطر',ic:'🧠',lines:['يطلع سؤال، وكل لاعب يكتب جوابه من جواله بالسر','مرة لازم تكتبون نفس الجواب، ومرة لازم ما تكررون بعض','إذا وصلتوا النسبة المطلوبة تاخذون نقطة، و100% بنقطتين'],opts:{time:40,pct:80}},
  money:{name:'وزع فلوسك',ic:'🪙',lines:['سؤال واحد للفريقين، ومع كل فريق 10 قروش','تناقشوا، والقائد يوزع القروش على الأجوبة','القروش اللي على الجواب الصحيح لكم، والباقي يضيع'],opts:{time:60}},
  num:{name:'انت عون او فرعون؟',ic:'🔢',lines:['سؤال جوابه رقم، ويجاوب عليه لاعب عشوائي من كل فريق','بعدها يروح الرقم لزميله: يثبته أو يزيده أو ينقصه','الفريق الأقرب للجواب الصحيح ياخذ النقطة'],opts:{time:30,n:2}},
  azh:{name:'ازهلني',ic:'🎯',lines:['سؤال شخصي للاعب عشوائي، ويختار جوابه بالسر','فريقه يوزع 100% على الأجوبة، كل ضغطة 25%','النسبة اللي على جوابه تصير نقاط لكم'],opts:{time:20,time2:40}},
  who:{name:'مين فينا؟',ic:'👀',lines:['يطلع سؤال، وكل لاعب يصوّت بالسر لواحد من فريقه','تقدر تصوّت لنفسك','إذا اتفقتوا بالنسبة المطلوبة تاخذون نقطة، و100% بنقطتين'],opts:{time:25,pct:60}}
};
var TYPE_ORDER=['tele','money','num','azh','who'];
var COINS=10;
function newQ(type){ var q={id:uid(),q:''}; if(type==='tele') q.mode='same'; if(type==='money'){ q.opts=['','','','','','','']; q.ans=-1; } if(type==='num'){ q.ans=''; q.unit=''; } if(type==='azh') q.opts=['','','','','']; return q; }
function newRound(type){ return {id:uid(),type:type,opts:clone(TYPES[type].opts),qs:[newQ(type)]}; }
function qProblem(type,q){
  if(!String(q.q||'').trim()) return 'السؤال فاضي';
  if(type==='money'){ var n=q.opts.filter(function(o){return o.trim();}).length; if(n<2) return 'يحتاج خيارين على الأقل'; if(!(q.ans>=0)||!q.opts[q.ans].trim()) return 'حدد الجواب الصحيح'; }
  if(type==='num'&&toNum(q.ans)===null) return 'الجواب لازم يكون رقم';
  if(type==='azh'&&q.opts.some(function(o){return !o.trim();})) return 'اكتب الخيارات الخمسة';
  return '';
}
/* الأسئلة اللي بتنلعب فعلًا من ملف التجهيز */
var SQ=170;   /* بين كل مربع ومربع في كشف ازهلني، ونفسه في CSS (--sq) */
function playable(pack,skipPlayed){
  return pack.rounds.map(function(r){
    var qs=r.qs.filter(function(q){ return !qProblem(r.type,q)&&!(skipPlayed&&q.pl); }).map(function(q){
      q=clone(q); if(r.type==='money'){ var a=q.opts[q.ans]; q.opts=q.opts.filter(function(o){return o.trim();}); q.ans=q.opts.indexOf(a); } if(r.type==='num') q.ans=toNum(q.ans); return q; });
    if(r.type==='azh'&&qs.length%2) qs.pop();   /* سؤال لكل فريق بالتناوب، فلازم العدد زوجي */
    return {id:r.id,type:r.type,opts:clone(r.opts),qs:qs};
  }).filter(function(r){ return r.qs.length; });
}
function makeGame(o){ return {code:o.code||'',packId:o.packId,packName:o.packName,single:!!o.single,rounds:o.rounds,players:o.players,teams:o.teams,phase:'lobby',v:3,ri:-1,qi:-1,stars:[0,0],score:[0,0],S:null,T:null,A:null,paused:false,log:[],used:{},seen:{},screens:{},at:Date.now()}; }

function Engine(G,hooks){
  var E={G:G}, now=hooks.now, sfx=hooks.sfx||function(){};
  function changed(){ hooks.change(); }
  function P(id){ return G.players.find(function(p){return p.id===id;}); }
  function round(){ return G.rounds[G.ri]; }
  function Q(){ return round()&&round().qs[G.qi]; }
  function members(t){ return G.players.filter(function(p){return p.t===t&&!p.out;}).map(function(p){return p.id;}); }
  E.P=P; E.round=round; E.Q=Q; E.members=members;
  /* --- الوقت --- */
  function timer(sec){ G.T=G.single?null:{end:now()+sec*1000,dur:sec*1000}; if(G.T&&G.paused){ G.T.left=G.T.dur; } }
  function auto(ms){ G.A={end:now()+ms}; if(G.paused) G.A.left=ms; }
  E.left=function(){ return !G.T?null:Math.max(0,G.paused?G.T.left:G.T.end-now()); };
  E.pause=function(on){
    if(on===G.paused) return; G.paused=on;
    [G.T,G.A].forEach(function(x){ if(!x) return; if(on) x.left=Math.max(0,x.end-now()); else { x.end=now()+x.left; delete x.left; } }); changed();
  };
  E.addTime=function(s){ if(!G.T) return; if(G.paused) G.T.left+=s*1000; else G.T.end=Math.max(G.T.end,now())+s*1000; changed(); };
  E.tick=function(){
    if(G.paused) return;
    if(G.A&&now()>=G.A.end){ G.A=null; onAuto(); changed(); }
    else if(G.T&&now()>=G.T.end){ G.T=null; onTime(); changed(); }
  };
  /* --- بداية --- */
  E.start=function(){ if(!G.rounds.length) return; startRound(0); changed(); };
  function startRound(i){ G.ri=i; G.qi=-1; G.score=[0,0]; G.phase='intro'; G.S=null; G.T=G.A=null; sfx('intro'); }
  function pickFair(t,n,not){
    var c=shuffle(members(t).filter(function(x){return x!==not;})), key=round().type;
    c.sort(function(a,b){ return ((G.used[key+a])||0)-((G.used[key+b])||0); });
    c=c.slice(0,n); c.forEach(function(x){ G.used[key+x]=(G.used[key+x]||0)+1; }); return shuffle(c);
  }
  function lead(t){ var m=members(t); return m.indexOf(G.teams[t].ld)>=0?G.teams[t].ld:m[0]; }
  E.lead=lead;
  function emptyDist(){ return Q().opts.map(function(){return 0;}); }
  function nextQ(old){
    G.qi++; var r=round(),S={k:r.id+'.'+G.qi+'.'+uid().slice(0,4),type:r.type,r:[members(0),members(1)],teams:[0,1],rv:0};
    G.S=S; G.T=null;
    if(S.type==='tele'||S.type==='who'){ S.a={}; S.r[0].concat(S.r[1]).forEach(function(p){ S.a[p]={v:'',lock:false,re:0}; }); }
    if(S.type==='money'){ S.tot=COINS; S.d=[0,1].map(function(t){ return {by:lead(t),d:emptyDist(),lock:false,m:{}}; }); }
    if(S.type==='num'){ var n=Math.max(1,Math.min(r.opts.n||2,S.r[0].length,S.r[1].length)); S.n=n; S.turn=0; S.ord=old&&old.n===n&&old.ord.every(function(o,t){return o.every(function(p){return S.r[t].indexOf(p)>=0;});})?old.ord:[pickFair(0,n),pickFair(1,n)]; S.v=[[],[]]; S.fx={}; S.over=false; newTurn(); }
    if(S.type==='azh'){
      var t=G.qi%2; S.teams=[t]; S.tot=4; S.star=old&&S.r[t].indexOf(old.star)>=0?old.star:pickFair(t,1)[0]; S.pick={v:-1,lock:false}; S.sub='pick';
      var by=lead(t); if(by===S.star) by=shuffle(members(t).filter(function(x){return x!==S.star;}))[0];
      S.d=[null,null]; S.d[t]={by:by,d:emptyDist(),lock:false,m:{}};
    }
    G.phase='count'; auto(3400); sfx('count');
  }
  function newTurn(){ var S=G.S; S.cur=[0,1].map(function(t){ var pv=S.turn?S.v[t][S.turn-1].n:null; return {n:pv==null?'':String(pv),prev:pv,lock:false}; }); }
  function onAuto(){
    if(G.phase==='count'){ G.phase='play'; timer(round().opts.time); sfx('go'); if(G.S.type==='num'||G.S.type==='azh') sfx('turn'); }
    else if(G.phase==='reveal') stepReveal();
  }
  /* --- مين المطلوب منه يلعب الحين --- */
  E.acting=function(){
    var S=G.S; if(!S) return [];
    if((S.type==='tele'||S.type==='who')&&(G.phase==='play'||G.phase==='judge')) return Object.keys(S.a).filter(function(p){ return !S.a[p].lock&&!S.a[p].void&&(G.phase==='play'||S.a[p].re); });
    if(G.phase!=='play') return [];
    if(S.type==='num') return (S.over?[]:[0,1].filter(function(t){return !S.cur[t].lock;}).map(function(t){return S.ord[t][S.turn];})).concat(Object.keys(S.fx).filter(function(p){return !S.fx[p].lock;}));
    if(S.type==='azh'&&S.sub==='pick') return S.pick.lock?[]:[S.star];
    return S.teams.filter(function(t){return !S.d[t].lock;}).map(function(t){return S.d[t].by;});
  };
  E.role=function(pid){
    var S=G.S,p=P(pid); if(!S||!p) return null; var t=p.t, inR=S.r[t].indexOf(pid)>=0;
    if(S.type==='tele'||S.type==='who') return S.a[pid]?S.type:null;
    if(S.type==='num') return S.fx[pid]||(!S.over&&S.ord[t][S.turn]===pid)?'num':null;
    if(S.teams.indexOf(t)<0||!inR) return null;
    if(S.type==='azh'){ if(pid===S.star) return S.sub==='pick'?'pick':null; if(S.sub==='pick') return null; }
    return S.d[t].by===pid?'dist':'mark';
  };
  /* مفتاح الخطوة: أي جواب بمفتاح قديم ينرفض */
  E.key=function(pid){
    var S=G.S; if(!S) return ''; var p=P(pid),t=p&&p.t;
    if(S.a) return S.k+'#'+(S.a[pid]?S.a[pid].re:0);
    if(S.type==='num') return S.fx[pid]?S.k+'#f'+S.fx[pid].re:S.k+'#'+S.turn+(S.cur[t].re?'r'+S.cur[t].re:'');
    if(S.type==='azh'&&S.sub==='pick') return S.k+'#pick'+(S.pick.re||0);
    return S.k+'#d'+((S.d[t]&&S.d[t].re)||0);
  };
  /* --- استقبال أجوبة اللاعبين --- */
  E.input=function(pid,m){
    var S=G.S,role=E.role(pid); if(!S||!m||!role||m.k!==E.key(pid)) return;
    var t=P(pid).t;
    if(role==='mark'){ if(G.phase!=='play'||!Array.isArray(m.m)) return; S.d[t].m[pid]=m.m.filter(function(i){return i>=0&&i<Q().opts.length;}); return changed(); }
    if(G.phase!=='play'&&!(role==='tele'&&G.phase==='judge'&&S.a[pid].re)) return;
    if(role==='tele'){ var a=S.a[pid]; if(a.lock||a.void) return; a.v=String(m.v||'').slice(0,40); if(m.lock&&a.v.trim()) a.lock=true; }
    if(role==='who'){ var b=S.a[pid]; if(b.lock) return; if(S.r[t].indexOf(m.v)>=0){ b.v=m.v; if(m.lock) b.lock=true; } }
    if(role==='num'){ var c=S.fx[pid]||S.cur[t]; if(c.lock) return; c.n=latinDigits(m.v).slice(0,14); if(m.lock&&toNum(c.n)!==null) c.lock=true; }
    if(role==='pick'){ if(S.pick.lock) return; if(m.v>=0&&m.v<Q().opts.length){ S.pick.v=m.v; if(m.lock) S.pick.lock=true; } }
    if(role==='dist'){
      var D=S.d[t]; if(D.lock||!Array.isArray(m.v)||m.v.length!==D.d.length) return;
      var v=m.v.map(function(x){return Math.max(0,Math.floor(+x||0));}); if(sum(v)>S.tot) return;
      if(sum(v)>sum(D.d)) sfx('coin'); D.d=v; if(m.lock&&sum(v)===S.tot) D.lock=true;
    }
    if(m.lock) sfx('lock');
    if(!E.acting().length) advance();
    changed();
  };
  /* الكل خلص: ننتقل للخطوة التالية */
  function advance(){
    var S=G.S; if(G.phase==='judge') return; G.T=null;
    if(S.type==='tele') G.phase='judge';
    else if(S.type==='num'){
      endFix(); if(S.over){ G.phase='locked'; return; }
      [0,1].forEach(function(t){ var c=S.cur[t],n=toNum(c.n); S.v[t].push({p:S.ord[t][S.turn],n:n===null?c.prev:n}); });
      if(S.turn+1<S.n){ S.turn++; newTurn(); timer(round().opts.time); sfx('turn'); } else { S.over=true; G.phase='locked'; }
    }
    else if(S.type==='azh'&&S.sub==='pick'){ S.sub='dist'; if(!E.acting().length){ G.phase='locked'; return; } timer(round().opts.time2||40); sfx('turn'); }
    else G.phase='locked';
  }
  function endFix(){ var S=G.S; Object.keys(S.fx).forEach(function(p){ var f=S.fx[p],n=toNum(f.n); if(f.lock&&n!==null){ S.v[f.t][f.i].n=n; if(!S.over&&S.turn-1===f.i) S.cur[f.t].prev=n; } }); S.fx={}; }
  /* المقدم يرجّع السؤال للاعب. الباقين يبقون على أجوبتهم */
  function open1(pid){
    var S=G.S,t=P(pid).t;
    if(S.a){ var a=S.a[pid]; if(!a) return false; a.re++; a.lock=false; a.void=false; delete a.g; if(S.type==='tele') a.v=''; return true; }
    if(S.type==='num'){ if(!S.over&&S.ord[t][S.turn]===pid){ S.cur[t].lock=false; S.cur[t].re=(S.cur[t].re||0)+1; return true; } var i=S.ord[t].indexOf(pid); if(i<0||!S.v[t][i]) return false; S.re=(S.re||0)+1; S.fx[pid]={t:t,i:i,re:S.re,n:S.v[t][i].n==null?'':String(S.v[t][i].n),prev:i?S.v[t][i-1].n:null,lock:false}; return true; }
    if(S.type==='azh'&&pid===S.star){ S.pick.lock=false; S.pick.re=(S.pick.re||0)+1; S.sub='pick'; return true; }
    if(S.d&&S.d[t]&&S.d[t].by===pid){ S.d[t].lock=false; S.d[t].re=(S.d[t].re||0)+1; if(S.type==='azh') S.sub='dist'; return true; }
    return false;
  }
  E.canBack=function(){ return !!G.S&&['play','judge','locked','decide'].indexOf(G.phase)>=0; };
  E.reopen=function(pids){
    var S=G.S; if(!E.canBack()) return; var ok=pids.filter(open1).length; if(!ok) return;
    if(S.type==='tele'&&G.phase==='judge') return changed();
    if(G.phase!=='play'){ G.phase='play'; timer(30); } else if(G.T&&E.left()<20000){ if(G.paused) G.T.left=20000; else G.T.end=now()+20000; }
    sfx('turn'); changed();
  };
  /* اللي ينفع نرجّع لهم السؤال. وقت اللعب: اللي جاوبوا. بعده: الكل، حتى اللي ما لحق */
  E.backable=function(t){
    var S=G.S,live=G.phase==='play',o=[]; if(!S||!E.canBack()||S.teams.indexOf(t)<0) return o;
    if(S.a) return S.r[t].filter(function(p){ return S.a[p]&&(!live||S.a[p].lock||S.a[p].void); });
    if(S.type==='num'){ S.v[t].forEach(function(y){ if(!S.fx[y.p]&&S.r[t].indexOf(y.p)>=0) o.push(y.p); }); if(!S.over&&S.cur[t].lock&&S.r[t].indexOf(S.ord[t][S.turn])>=0) o.push(S.ord[t][S.turn]); return o; }
    if(S.type==='azh'&&S.pick.lock&&S.r[t].indexOf(S.star)>=0) o.push(S.star);
    if(S.d[t].lock) o.push(S.d[t].by);
    return o;
  };
  E.reopenTeam=function(t){ var S=G.S,l=E.backable(t); if(S.type==='azh'&&S.d[t].lock) l=[S.d[t].by]; E.reopen(l); };
  function undo(){ var S=G.S; if(S.done) [0,1].forEach(function(t){ if(S.res[t]) G.score[t]=Math.max(0,G.score[t]-S.res[t].pts); }); S.done=false; G.T=G.A=null; }
  /* من الكشف نرجع لمراجعة الأجوبة، والنقاط اللي انحسبت تنشال */
  E.review=function(){ var S=G.S; if(G.phase!=='reveal') return; undo(); S.rv=0; S.st=S.res=null; G.phase=S.type==='tele'?'judge':'locked'; changed(); };
  /* نفس السؤال من البداية، بنفس اللاعبين */
  E.redo=function(){ var S=G.S; if(!S||['intro','gameEnd','final','lobby'].indexOf(G.phase)>=0) return; undo(); G.qi--; nextQ(S); changed(); };
  function onTime(){
    var S=G.S; if(G.phase!=='play') return; G.T=null; sfx('timeup');
    if(S.type==='azh'&&S.sub==='pick'){ if(S.pick.v>=0){ S.pick.lock=true; advance(); return; } G.phase='decide'; return; }
    if(S.d){ var w=false; S.teams.forEach(function(t){ var D=S.d[t]; if(!D.lock&&sum(D.d)===S.tot) D.lock=true; if(!D.lock) w=true; }); if(w){ G.phase='decide'; return; } }
    if(S.type==='tele') Object.keys(S.a).forEach(function(p){ if(S.a[p].v.trim()) S.a[p].lock=true; });
    if(S.type==='who') Object.keys(S.a).forEach(function(p){ if(S.a[p].v) S.a[p].lock=true; });
    if(S.type==='num') Object.keys(S.fx).forEach(function(p){ if(toNum(S.fx[p].n)!==null) S.fx[p].lock=true; });
    advance();
  }
  E.stopTime=function(){ if(G.phase==='play'){ onTime(); changed(); } };
  /* انتهى الوقت والتوزيع ناقص: المقدم يقرر */
  E.extend=function(s){ if(G.phase!=='decide') return; G.phase='play'; timer(s); changed(); };
  E.accept=function(){ if(G.phase!=='decide') return; var S=G.S; if(S.type==='azh'&&S.sub==='pick') return; S.teams.forEach(function(t){S.d[t].lock=true;}); G.phase='locked'; changed(); };
  /* --- تحكيم التخاطر --- */
  E.voidAns=function(pid){ var a=G.S.a[pid]; a.void=!a.void; if(!a.void&&G.phase==='judge') a.lock=!!a.v.trim(); if(G.phase==='play'&&!E.acting().length) advance(); changed(); };
  E.rewrite=function(pid){ var a=G.S.a[pid]; a.re++; a.v=''; a.lock=false; a.void=false; delete a.g; changed(); };
  E.merge=function(ids){ var g='g'+uid(); ids.forEach(function(p){ G.S.a[p].g=g; }); changed(); };
  E.split=function(ids){ ids.forEach(function(p){ G.S.a[p].g='s'+p; }); changed(); };
  function grp(p){ var a=G.S.a[p]; if(G.S.type==='who') return a.v||null; if(a.void||!a.v.trim()) return null; return a.g||('w'+(normWord(a.v)||a.v.trim())); }
  E.calc=function(t){
    var S=G.S,ids=S.r[t],n=ids.length,by={},same=S.type==='who'||Q().mode!=='diff'; ids.forEach(function(p){ var g=grp(p); if(g) (by[g]=by[g]||[]).push(p); });
    var hit=[]; Object.keys(by).forEach(function(g){ if(same){ if(by[g].length>hit.length) hit=by[g]; } else if(by[g].length===1) hit=hit.concat(by[g]); });
    if(same&&hit.length<2&&n>1) hit=[];
    var pct=n?Math.round(hit.length/n*100):0, need=round().opts.pct, ok=n>0&&pct>=need&&hit.length>0;   /* نحكم بنفس النسبة اللي تطلع على الشاشة */
    return {hit:hit,by:by,pct:pct,ok:ok,pts:ok?(hit.length===n?2:1):0};
  };
  /* --- الكشف --- */
  E.reveal=function(){
    var S=G.S; if(G.phase!=='judge'&&G.phase!=='locked') return;
    S.res=[null,null]; var st=S.st=[],add=function(k,g,o){ o=o||{}; o.k=k; o.g=g; st.push(o); };
    function outs(w){ S.out=w; w.forEach(function(i,n){ if(n===w.length-1&&n) add('roll',2000); add('out',n>=w.length-2?1500:1000,{i:i}); }); }
    function low(w,f){ return shuffle(w).sort(function(a,b){return f(a)-f(b);}); }
    if(S.a){   /* أجوبة الفريق واحد واحد، والمختلف يطلع آخر شي، وبعدها نتيجته */
      S.res=[E.calc(0),E.calc(1)];
      [0,1].forEach(function(t){ var h=S.res[t].hit,l=S.r[t],g=Math.max(550,Math.min(1200,7000/Math.max(1,l.length))); l=shuffle(l.filter(function(p){return h.indexOf(p)>=0;})).concat(shuffle(l.filter(function(p){return h.indexOf(p)<0;}))); l.forEach(function(p,i){ add('a',i===l.length-1?1500:g,{t:t,p:p}); }); add('r',1900,{t:t}); });
    }
    if(S.type==='money'){ var q=Q(); outs(low(q.opts.map(function(_,i){return i;}).filter(function(i){return i!==q.ans;}),function(i){return S.d[0].d[i]+S.d[1].d[i];})); S.res=[0,1].map(function(t){ return {pts:S.d[t].d[q.ans]}; }); add('end',0); }
    if(S.type==='num'){
      var ans=Q().ans,f=[0,1].map(function(t){ var l=S.v[t][S.v[t].length-1]; return l&&l.n!=null?Math.abs(l.n-ans):null; });
      S.res=[0,1].map(function(t){ var me=f[t],ot=f[1-t]; return {off:me,pts:me!==null&&(ot===null||me<=ot+1e-9)?1:0}; });
      for(var n=0;n<S.n;n++) [0,1].forEach(function(t){ add('a',1500,{t:t,i:n}); }); add('ans',3100); add('end',0);   /* العداد يطلع 1.6 ثانية ثم يوقف على الجواب */
    }
    if(S.type==='azh'){ var tt=S.teams[0]; S.res[tt]={pts:S.pick.v>=0?S.d[tt].d[S.pick.v]*25:0}; var sq=S.d[tt].d.reduce(function(a,b){return a+b;},0);
      /* مربعات اللي وزّع، ثم طبول، ثم جواب صاحب السؤال، ثم يدخلون في بعض، ثم المتوافق يتغير لونه */
      if(sq) add('drop',900+sq*SQ,{n:sq}); if(S.pick.v>=0){ if(sq) add('roll',2000); add('pick',1900,{n:4}); } add('join',900); add('end',0); }
    G.phase='reveal'; S.rv=0; auto(1200); sfx('drum'); changed();
  };
  function stepReveal(){
    var S=G.S; S.rv++; var x=S.st[S.rv-1];
    var miss=x.k==='r'&&S.type==='tele'&&E.calc(x.t).hit.length<S.r[x.t].length, hit=x.k==='r'&&S.res[x.t].hit.length, won=x.k==='end'&&S.res.some(function(r){return r&&r.pts;});
    S.snd=x.k==='a'?'card':x.k==='r'?(miss?'strike+':!hit?'':S.type==='who'?'crown+':'match+')+(S.res[x.t].pts?'good':'bad'):x.k==='ans'?'tally':x.k==='pick'||x.k==='drop'?'sq*'+x.n:x.k==='end'?(won?(S.type==='azh'?'match+good':'good'):'bad'):x.k;
    if(S.rv>=S.st.length){
      [0,1].forEach(function(t){ if(S.res[t]) G.score[t]+=S.res[t].pts; }); S.done=true; hooks.played(G.packId,round().id,Q().id);
    } else auto(x.g);
    sfx(S.snd,S.rv/S.st.length);
  }
  /* المقدم يستعجل: نروح لآخر خطوة */
  E.fast=function(){ var S=G.S; if(G.phase!=='reveal'||S.done) return; S.rv=S.st.length-1; G.A=null; stepReveal(); changed(); };
  E.next=function(){
    var S=G.S;
    if(G.phase==='intro') nextQ();
    else if(G.phase==='reveal'&&S.done){ if(G.qi+1<round().qs.length) nextQ(); else endRound(); }
    else if(G.phase==='gameEnd'){ if(G.ri+1<G.rounds.length) startRound(G.ri+1); else final(); }
    changed();
  };
  E.skip=function(){ if(G.phase==='intro'){ if(G.ri+1<G.rounds.length) startRound(G.ri+1); else final(); } else if(['count','play','judge','decide','locked','reveal'].indexOf(G.phase)>=0){ G.T=G.A=null; if(G.qi+1<round().qs.length) nextQ(); else endRound(); } changed(); };
  function endRound(){ G.phase='gameEnd'; G.T=G.A=null; var a=G.score[0],b=G.score[1]; G.win=a===b?2:(a>b?0:1); if(a>=b) G.stars[0]++; if(b>=a) G.stars[1]++; G.log.push({type:round().type,score:[a,b],win:G.win}); sfx('win'); }
  function final(){ G.phase='final'; G.S=null; G.T=G.A=null; sfx('final'); }
  E.finish=function(){ final(); changed(); };
  E.adjScore=function(t,d){ G.score[t]=Math.max(0,G.score[t]+d); changed(); };
  E.adjStar=function(t,d){ G.stars[t]=Math.max(0,G.stars[t]+d); changed(); };
  /* --- اللاعبون --- */
  E.setLead=function(pid){ var p=P(pid),t=p.t,S=G.S; G.teams[t].ld=pid; if(S&&S.d&&S.d[t]&&!S.d[t].lock&&S.type==='money') S.d[t].by=pid; changed(); };
  E.setOut=function(pid,out){
    var p=P(pid),S=G.S; p.out=out; var t=p.t;
    /* لاعب طلع وسط السؤال: نكمل بدونه */
    if(out&&S&&['count','play','decide','judge'].indexOf(G.phase)>=0){
      S.r[t]=S.r[t].filter(function(x){return x!==pid;}); if(S.a) delete S.a[pid];
      if(S.d&&S.d[t]&&S.d[t].by===pid){ var c=S.r[t].filter(function(x){return x!==S.star;}); S.d[t].by=members(t).indexOf(G.teams[t].ld)>=0&&G.teams[t].ld!==S.star?G.teams[t].ld:c[0]; }
      if(S.type==='num'){ delete S.fx[pid]; if(S.ord[t][S.turn]===pid) S.cur[t].lock=true; }
      if(G.phase==='play'&&!E.acting().length) advance();
    }
    changed();
  };
  E.move=function(pid){ var p=P(pid),t=p.t; p.t=1-t; if(G.teams[t].ld===pid){ var m=members(t); G.teams[t].ld=m[0]||null; } if(!G.teams[p.t].ld) G.teams[p.t].ld=pid; changed(); };
  E.addPlayer=function(name){ var a=G.players.filter(function(p){return p.t===0&&!p.out;}).length,b=G.players.filter(function(p){return p.t===1&&!p.out;}).length,p={id:'p'+uid(),name:name,t:a<=b?0:1}; G.players.push(p); fixLeads(); return p; };
  E.removePlayer=function(pid){ G.players=G.players.filter(function(p){return p.id!==pid;}); fixLeads(); changed(); };
  E.shuffle=function(){ shuffle(G.players).forEach(function(p,i){ p.t=i%2; }); fixLeads(); changed(); };
  function fixLeads(){ [0,1].forEach(function(t){ var m=members(t); if(m.indexOf(G.teams[t].ld)<0) G.teams[t].ld=m[0]||null; }); }
  E.setPack=function(id,name,rounds){ if(G.phase!=='lobby') return; G.packId=id; G.packName=name; G.rounds=rounds; changed(); };
  E.ready=function(){ return G.rounds.length>0&&members(0).length>=2&&members(1).length>=2; };
  /* لعبة ثانية بنفس الغرفة ونفس اللاعبين */
  E.again=function(){ G.phase='lobby'; G.ri=G.qi=-1; G.stars=[0,0]; G.score=[0,0]; G.S=G.T=G.A=null; G.paused=false; G.log=[]; G.used={}; G.packId=null; G.packName=''; G.rounds=[]; G.players=G.players.filter(function(p){return !p.out;}); fixLeads(); changed(); };
  E.touch=changed;
  /* --- وش يشوف كل جهاز --- */
  E.pub=function(){
    var S=G.S,r=round(),q=Q(),o={code:G.code,phase:G.phase,paused:G.paused,single:G.single,name:G.packName,
      teams:G.teams.map(function(x,i){return {n:x.n,ld:lead(i)};}),stars:G.stars,score:G.score,ri:G.ri,qi:G.qi,
      rounds:G.rounds.map(function(x){return {t:x.type,n:x.qs.length};}),
      pl:G.players.map(function(p){return {id:p.id,n:p.name,t:p.t,on:p.on?1:0,b:p.uid?1:0,out:p.out?1:0};}),
      T:G.T&&(G.paused?{left:G.T.left}:{end:G.T.end}),A:G.phase==='count'&&G.A?(G.paused?{left:G.A.left}:{end:G.A.end}):null};
    if(G.phase==='gameEnd') o.win=G.win; if(G.phase==='final') o.log=G.log;
    if(r) o.g={t:r.type,o:r.opts};
    if(!S||!q) return o;
    var act=E.acting(), s=o.s={k:S.k,type:S.type,r:S.r,teams:S.teams,act:act,rv:S.rv,done:!!S.done};
    if(G.phase!=='count') s.q={q:q.q,mode:q.mode,opts:q.opts,unit:q.unit};
    if(S.type==='tele'||S.type==='who') s.ok=Object.keys(S.a).filter(function(p){return S.a[p].lock||S.a[p].void;});
    if(S.type==='num'){ s.n=S.n; s.turn=S.turn; s.ord=[S.ord[0].slice(0,S.turn+1),S.ord[1].slice(0,S.turn+1)]; if(G.phase!=='play'&&G.phase!=='count') s.ord=S.ord; }
    if(S.d){ s.tot=S.tot; s.by=S.d.map(function(x){return x&&x.by;}); s.lk=S.d.map(function(x){return x?x.lock:null;}); }
    if(S.type==='azh'){ s.star=S.star; s.sub=S.sub; }
    if(G.phase==='reveal'){
      var sh=S.st.slice(0,S.rv),has=function(k,t){ return sh.some(function(x){return x.k===k&&(t==null||x.t===t);}); };
      s.snd=S.snd; s.pr=S.st.length?S.rv/S.st.length:0; s.ls=sh.length?sh[sh.length-1]:null;
      if(S.a) s.a=[0,1].map(function(t){ var R=has('r',t),on=function(p){ return sh.some(function(x){return x.k==='a'&&x.p===p;}); }; return {l:S.r[t].map(function(p){ var a=S.a[p]; return on(p)?{p:p,o:1,v:S.type==='who'?(a.v&&P(a.v)?P(a.v).name:''):a.v,x:a.void?1:0,c:S.type==='who'?a.v:undefined,h:R&&S.res[t].hit.indexOf(p)>=0?1:0}:{p:p}; }),r:R?1:0,pct:R?S.res[t].pct:null,ok:R&&S.res[t].ok,pts:R?S.res[t].pts:null}; });
      if(S.out) s.out=S.out.slice(0,sh.filter(function(x){return x.k==='out';}).length);
      if(S.type==='money'){ s.d=S.d.map(function(x){return x.d;}); if(S.done) s.ans=q.ans; s.pts=S.done?S.res.map(function(x){return x.pts;}):null; }
      if(S.type==='num'){ s.v=[0,1].map(function(t){ return S.v[t].map(function(x,i){ return sh.some(function(y){return y.k==='a'&&y.t===t&&y.i===i;})?{p:x.p,n:x.n,o:1}:{p:x.p}; }); }); if(has('ans')) s.ans=q.ans; if(S.done) s.res=S.res; }
      if(S.type==='azh'){ if(has('drop')||S.done) s.d=S.d.map(function(x){return x&&x.d;}); if(has('pick')) s.pick=S.pick.v; s.mix=S.done?2:has('join')?1:0; if(S.done) s.pts=S.res.map(function(x){return x&&x.pts;}); }
    }
    return o;
  };
  E.team=function(t){ var S=G.S; if(!S||!S.d||!S.d[t]||(S.type==='azh'&&S.sub==='pick')) return {}; return {k:S.k,d:S.d[t].d,m:S.d[t].m}; };
  E.me=function(pid){
    var S=G.S,r=E.role(pid),p=P(pid); if(!p) return {}; var o={pid:pid,k:E.key(pid),role:r}; if(!S||!r) return o; var t=p.t;
    if(r==='tele'||r==='who'){ var a=S.a[pid]; o.lock=a.lock; o.x=!!a.void; if(a.re) o.re=a.re; if(a.lock||(a.re&&r==='who')) o.v=a.v; }
    if(r==='num'){ var f=S.fx[pid],c=f||S.cur[t],i=f?f.i:S.turn; o.lock=c.lock; o.prev=c.prev; o.first=i===0; o.from=i?P(S.ord[t][i-1]).name:''; if(c.re) o.re=c.re; if(o.lock||f||c.re) o.v=c.n; }
    if(r==='pick'){ o.lock=S.pick.lock; if(S.pick.re) o.re=S.pick.re; if(o.lock||S.pick.re) o.v=S.pick.v; }
    if(r==='dist'){ o.lock=S.d[t].lock; if(S.d[t].re) o.re=S.d[t].re; }
    return o;
  };
  return E;
}
if(typeof module!=='undefined') module.exports={Engine:Engine,makeGame:makeGame,TYPES:TYPES,newQ:newQ,newRound:newRound,qProblem:qProblem,playable:playable};
