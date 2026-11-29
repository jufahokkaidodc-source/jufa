/* 速報（公式記録の入力中の内容から。スコアと得点者だけ）
 *  システム（Google Cloud の新しいしくみ）の /api/live を読み、試合中だけ30秒ごとに読み直す（試合がないときは5分ごと）。
 *  使い方：JUFA_LIVE.on(関数) で、読み込むたびに呼ばれる。JUFA_LIVE.of(試合ID) でその試合の速報（なければ null）
 */
(function(){
  var API='https://app.jufahokkaido.com/api/live?v=1';
  var L={data:null,map:{},subs:[],timer:null,active:false};
  function next(){clearTimeout(L.timer);L.timer=setTimeout(load,L.active?30000:300000);}
  function load(){
    if(document.visibilityState==='hidden'){next();return;}
    var cb='__jufaLive'+Date.now(),s=document.createElement('script'),done=false;
    window[cb]=function(d){done=true;try{delete window[cb];}catch(e){window[cb]=undefined;}s.remove();
      if(d&&d.ok){var keep=ESID&&L.map[ESID],ms=L.data&&L.data.ms,bo=L.data&&L.data.board;L.data=d;if(!d.ms&&ms)d.ms=ms;if(!d.board&&bo)d.board=bo;L.active=!!d.active;L.map={};(d.matches||[]).forEach(function(m){L.map[m.matchId]=m;});if(keep)L.map[ESID]=keep; /* 流し込みで受けている試合は、そちらを使う（古い中身で上書きしない） */L.subs.forEach(function(f){try{f(L);}catch(e){}});}
      next();};
    s.onerror=function(){s.remove();next();};
    setTimeout(function(){if(!done){s.remove();next();}},20000);
    s.src=API+'&callback='+cb;
    document.head.appendChild(s);
  }
  L.of=function(id){var m=L.map[id];return m&&m.state!=='final'?m:null;};
  /* 速報の見出し：入力中は「速報 後半」、提出済みは「試合終了（確定前）」 */
  L.label=function(m){return m.state==='live'?'速報'+(m.period?' '+m.period:''):'試合終了（確定前）';};
  L.on=function(f){L.subs.push(f);if(L.data)try{f(L);}catch(e){}};
  /* 1つの試合を、変わったらすぐ受け取る（Server-Sent Events。試合の映像があるときに使う）。つながらないときは、今までどおり読み直す */
  var ES=null,ESID='';
  L.watch=function(id){
    if(!id||ESID===id||!window.EventSource)return;
    if(ES)ES.close();ESID=id;
    ES=new EventSource(API.replace(/\/api\/live\?v=1$/,'/api/live/stream')+'?match='+encodeURIComponent(id));
    ES.onmessage=function(ev){try{var d=JSON.parse(ev.data);if(!d||!d.ok)return;
      if(d.ms){L.data=L.data||{};L.data.ms=d.ms;}if(d.board){L.data=L.data||{};L.data.board=d.board;}
      if(d.match)L.map[d.match.matchId]=d.match;else delete L.map[id];
      if(d.match&&d.match.state==='live')L.active=true;
      L.subs.forEach(function(f){try{f(L);}catch(e){}});}catch(e){}};
  };
  L.unwatch=function(){if(ES)ES.close();ES=null;ESID='';};
  document.addEventListener('visibilitychange',function(){if(document.visibilityState==='visible'&&L.active)load();});
  window.JUFA_LIVE=L;
  load();
})();
