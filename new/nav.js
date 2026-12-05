/* サイトのメニュー（2026-12。公式Web Phase 1 の残り）
 *  パソコン（1101px〜）：ヘッダーの右に MATCHES・STANDINGS・PLAYERS・NEWS・ABOUT。押す（マウスをのせる）と下に一覧
 *  スマホ・タブレット（〜1100px）：画面の下に HOME・MATCHES・TABLE・PLAYERS・MENU。MENU で全部のページ
 *  各ページの </header> のすぐあとで読む。動かなかったときは、もとのメニュー（.nav・☰）がそのまま使える
 *  英語のページ（window.JUFA_LANG==='en'）：英語の名前で出す（リンクは en.js が英語のページへ向ける）
 *  サイト内検索（search.html。2026-12）：パソコンはメニューの右の虫めがね、スマホはヘッダーの右の虫めがねと、MENU のいちばん上の入れる欄
 *  ホーム画面に追加（2026-12）：sw.js の登録（https のときだけ）・MENU のいちばん下に「ホーム画面に追加」・電波がないときは上に一言 */
(function(){
  var head=document.querySelector('.header .head');if(!head||document.querySelector('.nav2'))return;
  var EN=window.JUFA_LANG==='en';
  var R='./results.html';
  // [日本語, 英語, URL, 大会記録のタブ（トップでは選んでいる大会のページへ）]
  var G=[
    {k:'MATCHES',ja:'試合',items:[['日程・結果','Fixtures & Results',R,''],['トーナメント','Bracket',R+'?tab=tournament','tournament'],['年間日程表','Season calendar','./schedule.html'],['試合の映像','Match videos','./videos.html'],['写真ギャラリー','Photo gallery','./gallery.html'],['観戦ガイド','Matchday guide','./guide.html']]},
    {k:'STANDINGS',ja:'順位',items:[['順位表','League table',R+'?tab=standings','standings'],['星取表','Results grid',R+'?tab=grid','grid'],['得点ランキング','Top scorers',R+'?tab=scorers','scorers'],['アシスト','Assists',R+'?tab=assists','assists'],['警告・退場','Discipline',R+'?tab=cards','cards'],['表彰','Awards',R+'?tab=awards','awards'],['順位シミュレーター','Table predictor','./simulator.html']]},
    {k:'PLAYERS',ja:'選手',items:[['選手名鑑','Player directory','./players.html'],['データセンター','Stats Centre','./stats.html'],['歴代成績','History','./history.html'],['学生選抜','Hokkaido selection','./selection.html'],['★ お気に入り','★ My favourites','./favorites.html']]},
    {k:'NEWS',ja:'お知らせ',href:'./news.html',items:[['お知らせ','News','./news.html']]},
    {k:'ABOUT',ja:'連盟',items:[['連盟について','About us','./about.html'],['加盟大学','Member clubs','./#clubs'],['大会情報','Competitions','./info.html'],['会場案内','Venues','./venues.html'],['パートナー','Partners','./partners.html']]}
  ];
  var esc=function(s){return String(s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});};
  var css=
  '.nav2{display:flex;margin-left:auto;align-self:stretch;gap:2px}'+
  '.nav2>.g{position:relative;display:flex}'+
  '.nav2>.g>a,.nav2>.g>button{display:flex;flex-direction:column;justify-content:center;align-items:flex-start;padding:0 14px;background:none;border:0;border-bottom:3px solid transparent;font:inherit;color:#111;cursor:pointer;text-decoration:none;min-height:56px}'+
  '.nav2>.g>*>b{font-family:"Barlow Condensed",sans-serif;font-size:17px;font-weight:700;letter-spacing:.06em;line-height:1}'+
  '.nav2>.g>*>small{font-size:11px;color:#777;font-weight:700;margin-top:2px}'+
  '.nav2>.g:hover>*:first-child,.nav2>.g.on>*:first-child,.nav2>.g.open>*:first-child{border-bottom-color:#D80019}'+
  '.nav2>.g>*:first-child:focus-visible{outline:3px solid #D80019;outline-offset:-3px}'+
  '.nav2 .dd{display:none;position:absolute;top:100%;left:0;min-width:220px;background:#111;padding:8px 0;box-shadow:0 10px 24px #0006;z-index:80}'+
  '.nav2>.g.r .dd{left:auto;right:0}'+
  '@media(hover:hover){.nav2>.g:hover .dd{display:block}}.nav2>.g.open .dd{display:block}'+
  '.nav2 .dd a{display:block;padding:11px 18px;color:#fff;font-size:14px;font-weight:700;text-decoration:none}'+
  '.nav2 .dd a:hover,.nav2 .dd a:focus-visible{background:#D80019;outline:0}.nav2 .dd a[aria-current]{box-shadow:inset 3px 0 0 #D80019}'+
  '.nav2>.g.sr>a{align-items:center;padding:0 12px}.nav2>.g.sr svg{width:22px;height:22px}'+
  '.hsr{display:none}'+
  '.sheet .ssr{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;margin:10px 0 4px}'+
  '.sheet .ssr input{min-width:0;min-height:48px;font:inherit;font-size:16px;padding:8px 12px;background:#1c1c1c;color:#fff;border:1px solid #555;border-radius:2px}'+
  '.sheet .ssr input:focus{outline:3px solid #D80019;outline-offset:0}'+
  '.sheet .ssr button{min-height:48px;padding:8px 16px;font:inherit;font-weight:700;background:#D80019;color:#fff;border:0;border-radius:2px}'+
  '.header .nav{display:none!important}.bnav,.sheet{display:none}'+
  '@media(min-width:1101px){.header .menubtn{display:none!important}}'+
  '@media(max-width:1100px){'+
  ' .nav2,.header .menubtn{display:none!important}'+
  ' .hsr{display:flex;align-items:center;justify-content:center;width:44px;height:44px;margin-left:auto;flex:none;color:#111;border-radius:50%}'+
  ' .hsr svg{width:24px;height:24px}.hsr:focus-visible{outline:3px solid #D80019}.hsr[aria-current]{color:#D80019}'+
  ' .head>.hsr~.langbtn{margin-left:4px!important}'+
  ' body{padding-bottom:calc(62px + env(safe-area-inset-bottom))}'+
  ' .bnav{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));position:fixed;left:0;right:0;bottom:0;z-index:90;background:#fff;border-top:1px solid #e0e0e0;padding-bottom:env(safe-area-inset-bottom)}'+
  ' .bnav a,.bnav button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;min-height:60px;min-width:0;font:inherit;color:#222;background:none;border:0;text-decoration:none;cursor:pointer;-webkit-tap-highlight-color:transparent}'+
  ' .bnav b{font-family:"Barlow Condensed",sans-serif;font-size:13px;font-weight:700;letter-spacing:.05em;color:#111}'+
  ' .bnav .on,.bnav .on b{color:#D80019}.bnav .on{box-shadow:inset 0 3px 0 #D80019}'+
  ' .bnav svg{width:22px;height:22px}'+
  ' .sheet{position:fixed;left:0;right:0;top:0;bottom:calc(61px + env(safe-area-inset-bottom));z-index:89;background:#0b0b0b;color:#fff;overflow:auto;overscroll-behavior:contain;padding:8px 16px 24px}'+
  ' .sheet.open{display:block}'+
  ' .sheet h3{font-family:"Barlow Condensed",sans-serif;font-size:20px;letter-spacing:.08em;margin:18px 0 8px;color:#fff}'+
  ' .sheet h3 small{font-family:"Noto Sans JP",sans-serif;font-size:12px;color:#aaa;margin-left:8px;letter-spacing:0}'+
  ' .sheet .lk{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px}'+
  ' .sheet .lk a{display:flex;align-items:center;min-height:48px;padding:8px 12px;background:#1c1c1c;border-left:3px solid #D80019;color:#fff;font-weight:700;font-size:14px;text-decoration:none;overflow-wrap:anywhere}'+
  ' .sheet .lk a[aria-current]{background:#3a0a10}'+
  ' .sheet .app{margin:22px 0 4px;padding:12px;border:1px solid #333;background:#141414;font-size:13px;line-height:1.8;color:#ddd}'+
  ' .sheet .app b{display:block;color:#fff;font-size:14px}'+
  ' .sheet .app button{display:block;width:100%;min-height:48px;margin-top:8px;font:inherit;font-weight:700;background:#fff;color:#111;border:0;border-radius:2px}'+
  '}'+
  '.offbar{position:sticky;top:0;z-index:95;background:#D80019;color:#fff;font:700 13px/1.6 "Noto Sans JP",sans-serif;text-align:center;padding:6px 12px}'+
  '@media print{.nav2,.bnav,.sheet,.hsr,.offbar{display:none!important}body{padding-bottom:0}}';
  var st=document.createElement('style');st.id='nav2-css';st.textContent=css;document.head.appendChild(st);

  // 今のページ（大会記録はタブで分ける）
  var P=location.pathname.split('/').pop()||'index.html',Q=new URLSearchParams(location.search),TAB=Q.get('tab')||'';
  var isCur=function(h){var u=new URL(h,location.href),p=u.pathname.split('/').pop()||'index.html';if(p!==P||u.hash)return false;
    if(P==='results.html')return (u.searchParams.get('tab')||'')===(TAB==='schedule'?'':TAB);return true;};
  var grpOn=function(g){if(g.items.some(function(x){return isCur(x[2]);}))return true;
    return (g.k==='PLAYERS'&&P==='player.html')||(g.k==='ABOUT'&&/^(team|career|privacy)\.html$/.test(P))||(g.k==='MATCHES'&&P==='results.html'&&/^(schedule|)$/.test(TAB));};
  // 大会記録を見ているときは、同じ大会のまま
  var COMP=P==='results.html'?Q.get('comp'):'';
  var href=function(x){var h=x[2];if(COMP&&/results\.html/.test(h))h+=(h.indexOf('?')<0?'?':'&')+'comp='+encodeURIComponent(COMP);return h;};
  var lab=function(x){return EN?x[1]:x[0];};
  var link=function(x,cls){var c=isCur(x[2]);return '<a href="'+esc(href(x))+'"'+(x[3]!=null?' class="js-detail" data-tab="'+x[3]+'"':'')+(c?' aria-current="page"':'')+'>'+esc(lab(x))+'</a>';};

  var QI='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/></svg>';
  // パソコン
  var nav=document.createElement('nav');nav.className='nav2 nolang';nav.setAttribute('aria-label',EN?'Main menu':'メニュー');
  nav.innerHTML=G.map(function(g,i){var t='<b>'+g.k+'</b>'+(EN?'':'<small>'+g.ja+'</small>'),cls='g'+(grpOn(g)?' on':'')+(i>=G.length-2?' r':'');
    if(g.href)return '<div class="'+cls+'"><a href="'+g.href+'"'+(isCur(g.href)?' aria-current="page"':'')+'>'+t+'</a></div>';
    return '<div class="'+cls+'"><button type="button" aria-expanded="false" aria-haspopup="true">'+t+'</button><div class="dd">'+g.items.map(function(x){return link(x);}).join('')+'</div></div>';}).join('')+
    '<div class="g sr"><a href="./search.html"'+(P==='search.html'?' aria-current="page"':'')+' aria-label="'+(EN?'Search':'サイト内検索')+'" title="'+(EN?'Search':'サイト内検索')+'">'+QI+'</a></div>';
  var mb=document.getElementById('menu');head.insertBefore(nav,mb&&mb.parentNode===head?mb:null);
  // スマホ：ヘッダーの右の虫めがね
  var hs=document.createElement('a');hs.className='hsr nolang';hs.href='./search.html';hs.setAttribute('aria-label',EN?'Search':'サイト内検索');if(P==='search.html')hs.setAttribute('aria-current','page');hs.innerHTML=QI;
  head.insertBefore(hs,mb&&mb.parentNode===head?mb:null);
  var closeAll=function(){nav.querySelectorAll('.g.open').forEach(function(g){g.classList.remove('open');g.querySelector('button').setAttribute('aria-expanded','false');});};
  nav.querySelectorAll('button').forEach(function(b){b.onclick=function(e){e.stopPropagation();var g=b.parentNode,o=!g.classList.contains('open');closeAll();if(o){g.classList.add('open');b.setAttribute('aria-expanded','true');}};});
  document.addEventListener('click',function(e){if(!nav.contains(e.target))closeAll();});

  // スマホ：下のメニュー
  var I0={home:'<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',m:'<circle cx="12" cy="12" r="9"/><path d="M12 7l4 3-1.5 5h-5L8 10z"/>',s:'<path d="M5 20V10M12 20V4M19 20v-7"/>',p:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-7 8-7s8 3 8 7"/>',menu:'<path d="M4 6h16M4 12h16M4 18h16"/>'};
  var I=I0;
  var sv=function(k){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+I[k]+'</svg>';};
  var on={home:P==='index.html',m:grpOn(G[0]),s:grpOn(G[1]),p:grpOn(G[2])};
  var bn=document.createElement('nav');bn.className='bnav nolang';bn.setAttribute('aria-label',EN?'Quick menu':'よく使うページ');
  bn.innerHTML=[['home','./','HOME',''],['m',R,'MATCHES',''],['s',R+'?tab=standings','TABLE','standings'],['p','./players.html','PLAYERS',null]].map(function(x){
    var h=x[1];if(COMP&&/results\.html/.test(h))h+=(h.indexOf('?')<0?'?':'&')+'comp='+encodeURIComponent(COMP);
    return '<a href="'+esc(h)+'"'+(x[3]!=null&&x[0]!=='home'?' data-tab="'+x[3]+'"':'')+' class="'+(x[3]!=null&&x[0]!=='home'?'js-detail':'')+(on[x[0]]?' on':'')+'"'+(on[x[0]]?' aria-current="page"':'')+'>'+sv(x[0])+'<b>'+x[2]+'</b></a>';}).join('')+
    '<button type="button" id="bmenu" aria-expanded="false" aria-controls="sheet">'+sv('menu')+'<b>MENU</b></button>';
  var sh=document.createElement('div');sh.className='sheet nolang';sh.id='sheet';sh.setAttribute('role','dialog');sh.setAttribute('aria-label',EN?'Menu':'メニュー');
  // MENU のいちばん上：サイト内検索（英語のページは英語の検索のページへ）
  sh.innerHTML='<form class="ssr" role="search" action="'+(EN?'en/search.html':'./search.html')+'"><input type="search" name="q" enterkeyhint="search" autocomplete="off" aria-label="'+(EN?'Search':'サイト内検索')+'" placeholder="'+(EN?'Search players, clubs, news':'選手・大学・お知らせをさがす')+'"><button type="submit">'+(EN?'Search':'さがす')+'</button></form>'+G.map(function(g){return '<h3>'+g.k+(EN?'':'<small>'+g.ja+'</small>')+'</h3><div class="lk">'+g.items.map(function(x){return link(x);}).join('')+'</div>';}).join('');
  var add=function(){document.body.appendChild(sh);document.body.appendChild(bn);
    var b=document.getElementById('bmenu');
    var set=function(o){sh.classList.toggle('open',o);b.setAttribute('aria-expanded',String(o));b.classList.toggle('on',o);};
    b.onclick=function(){set(!sh.classList.contains('open'));};
    sh.addEventListener('click',function(e){if(e.target.closest('a'))set(false);});
    document.addEventListener('keydown',function(e){if(e.key==='Escape'){set(false);closeAll();}});};
  if(document.body)add();else document.addEventListener('DOMContentLoaded',add);

  // ---- ホーム画面に追加（PWA） ----
  var standalone=function(){try{return matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;}catch(e){return false;}};
  var ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  var app=document.createElement('div');app.className='app';app.hidden=true;sh.appendChild(app);
  var bip=null;
  var drawApp=function(){
    if(standalone()){app.hidden=true;return;}
    if(bip){app.innerHTML='<b>'+(EN?'Add to Home Screen':'ホーム画面に追加')+'</b>'+(EN?'Open fixtures and results in one tap, like an app.':'アプリのように、1回押すだけで日程・結果を開けます。')+'<button type="button" id="appAdd">'+(EN?'Add to Home Screen':'ホーム画面に追加する')+'</button>';app.hidden=false;
      document.getElementById('appAdd').onclick=function(){var e=bip;bip=null;e.prompt();(e.userChoice||Promise.resolve()).then(function(){drawApp();});};return;}
    if(ios){app.innerHTML='<b>'+(EN?'Add to Home Screen':'ホーム画面に追加')+'</b>'+(EN?'In Safari, tap the Share button, then “Add to Home Screen”.':'Safari の下の「共有」ボタン（□に↑）を押して、「ホーム画面に追加」を選びます。');app.hidden=false;return;}
    app.hidden=true;
  };
  window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();bip=e;drawApp();});
  window.addEventListener('appinstalled',function(){bip=null;drawApp();});
  drawApp();
  // 電波がないとき：上に一言（前に読んだ内容を出している）
  var off=null;
  var net=function(){var o=navigator.onLine===false;
    if(o&&!off){off=document.createElement('div');off.className='offbar nolang';off.setAttribute('role','status');off.textContent=EN?'You are offline. Showing what you opened before.':'インターネットにつながっていません。前に読んだ内容を出しています。';document.body.insertBefore(off,document.body.firstChild);}
    if(!o&&off){off.remove();off=null;}};
  window.addEventListener('online',net);window.addEventListener('offline',net);
  if(document.body)net();else document.addEventListener('DOMContentLoaded',net);
  // sw.js（/new/ のページ全部）。公開しているサイト（https）だけ。このパソコンで試すときは ?sw=1 を付けて開く（ほかのテストのじゃまをしない）。?nosw で読みこまない
  var swTry=/^(localhost|127\.0\.0\.1)$/.test(location.hostname)&&(function(){try{if(/[?&]sw=1\b/.test(location.search))sessionStorage.setItem('jufa_sw','1');return sessionStorage.getItem('jufa_sw')==='1';}catch(e){return false;}})();
  if('serviceWorker' in navigator&&(location.protocol==='https:'||swTry)&&!/[?&]nosw\b/.test(location.search)){
    window.addEventListener('load',function(){try{navigator.serviceWorker.register(new URL('sw.js',document.baseURI).href).catch(function(){});}catch(e){}});
  }
})();
