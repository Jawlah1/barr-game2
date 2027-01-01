/* ===== خلفية البر: ليل ونجوم وكثبان وخيمة وشبة نار، مرسومة بالبكسل ===== */
function Scene(cv,alive){
  var x=cv.getContext('2d'),W,H,st=[],f=0,quiet=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  function size(){ var a=innerWidth/innerHeight; H=a>1?180:260; W=Math.max(90,Math.round(H*a)); cv.width=W; cv.height=H; st=[]; var r=7; for(var i=0;i<W*H/420;i++){ r=(r*16807)%2147483647; var sx=r%W; r=(r*16807)%2147483647; st.push([sx,r%Math.round(H*.62),r%5]); } draw(); }
  function R(c,a,b,w,h){ x.fillStyle=c; x.fillRect(Math.round(a),Math.round(b),w,h); }
  function dune(c,base,am,ph,len){ x.fillStyle=c; for(var i=0;i<W;i+=2){ var u=((i/len+ph)%1+1)%1, k=u<.68?u/.68:(1-u)/.32; k=k*k*(3-2*k); var y=Math.round((base-am*k)/2)*2; x.fillRect(i,y,2,H-y); } }
  function draw(){
    var sky=['#120b26','#170e30','#1d123b','#261746','#331d4f','#452553'],b=Math.ceil(H*.74/sky.length); sky.forEach(function(c,i){R(c,0,i*b,W,i===5?H:b+1);});
    st.forEach(function(s){ if(s[2]===0&&(f>>3)%4===(s[0]%4)) return; R(s[2]===1?'#ffe9b8':s[2]===2?'#9d8fd0':'#5d4f8f',s[0],s[1],1,1); });
    var mx=Math.round(W*.14),my=Math.round(H*.16); x.fillStyle='#ffe3a3'; for(var i=-8;i<=8;i++){ var w=Math.round(Math.sqrt(64-i*i)); if(w>0) x.fillRect(mx-w,my+i,w*2,1); } x.fillStyle=sky[1]; for(i=-7;i<=7;i++){ w=Math.round(Math.sqrt(49-i*i)); x.fillRect(mx-w+5,my+i-2,w*2,1); }
    dune('#3a2050',H*.80,H*.14,.15,W*.9); dune('#2c1844',H*.88,H*.13,.55,W*.7);
    var tx=Math.round(W*.80),ty=Math.round(H*.875);
    for(i=0;i<22;i++){ R(i%6<3?'#120a1f':'#21122f',tx-i*1.5,ty-22+i,Math.round(i*3),1); } R('#ff9a45',tx-3,ty-9,6,9); R('#ffd06a',tx-1,ty-6,3,6);
    dune('#1c1032',H*.96,H*.09,.3,W*1.1);
    var fx=Math.round(W*.66),fy=Math.round(H*.925); R('#5a3420',fx-6,fy,13,2); R('#3b2116',fx-4,fy-1,9,1);
    var n=(f>>1); [[-4,4],[-2,8],[0,11],[2,7],[4,4]].forEach(function(p,i){ var h=p[1]+((n*7+i*5)%4)-1; R('#e8562a',fx+p[0]-1,fy-h,3,h); R('#ff9a35',fx+p[0]-1,fy-Math.round(h*.65),3,Math.round(h*.65)); R('#ffe08a',fx+p[0],fy-Math.round(h*.35),1,Math.round(h*.35)); });
    for(i=0;i<4;i++) R('#ff9a35',fx+((n*3+i*11)%13)-6,fy-14-((n*2+i*9)%22),1,1);
  }
  addEventListener('resize',size); size();
  if(alive&&!quiet) setInterval(function(){ if(document.hidden) return; f++; draw(); },140);
}
