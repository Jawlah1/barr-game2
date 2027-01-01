(function(){
  var q=new URLSearchParams(location.search),root=document.getElementById('app'),code=(q.get('r')||'').replace(/\D/g,'');
  Scene(document.getElementById('scene'),!code||q.get('s')==='1');
  document.documentElement.classList.toggle('isp',!!code&&q.get('s')!=='1');
  if(code&&!IS_LOCAL&&!fireReady()) root.innerHTML='<main class="center gate">'+LOGO+'<p class="lead">اللعبة ما انربطت بـ Firebase للحين.</p></main>';
  else if(code) ClientApp(root,code,q.get('s')==='1'); else if(q.has('host')) HostApp(root); else EntryApp(root,q.has('join'));
  if('serviceWorker' in navigator&&(location.protocol==='https:'||q.has('sw'))) navigator.serviceWorker.register('sw.js').catch(function(){});
})();
