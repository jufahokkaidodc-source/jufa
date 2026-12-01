/* スポンサー（パートナー）の共通の部品と、データの読み込み・掲載の決め方・表示回数の計測
 *
 *  データ：../results/data/sponsors.json（2027年のシステムの「スポンサー管理」が、公開してよい項目だけを書き出す。ロゴは ../results/sponsors/）
 *          ?sample=1 のときだけ ./data/sponsors-sample.json（架空の企業の見本。SAMPLE の帯を出す）
 *  使い方：JUFA_SP.load().then(function(D){ ... JUFA_SP.topPartners(el) ... })
 *          読み込めなかったとき・スポンサーがいないときは、どの部品も何も出さない（試合の情報はそのまま動く）
 *
 *  部品（名前は指示書の名前に対応）
 *   logo(s,opt)            SponsorLogo         ロゴ1つ（縦横の比はそのまま。リンク・計測つき）
 *   grid(list,tier)        SponsorLogoGrid     ロゴの並び
 *   tierGroups(el,opt)     SponsorTierGroup    ランクごとの見出し＋ロゴ（登録のないランクは見出しごと出さない）
 *   topPartners(el)        OFFICIAL TOP PARTNERS（メインビジュアルの下）
 *   presentedBy(h,id,ctx)  PresentedBy         見出しの右に「Presented by ＋ロゴ」
 *   matchDay(el,ctx)       MatchDayPartner     試合の詳細の上
 *   stories(el,opt)        PartnerStoriesSection / storyCard
 *   footer(el)             SponsorFooter       フッターの上の OFFICIAL PARTNERS
 *   become(el)             BecomePartnerCTA
 *   card(s)                SponsorCard / CareerCompanyCard
 *   pick(id,ctx)           SponsorPlacementRenderer の中身：掲載枠に出す企業を決める
 *   track(root)            SponsorImpressionTracker：ロゴの50％以上が1秒以上見えたら1回だけ数える
 */
(function(){
  'use strict';
  var Q=new URLSearchParams(location.search),SAMPLE=Q.get('sample')==='1';
  // 本物：2027年のシステムが results/data/ に書き出す（ほかの大会記録のデータと同じところ）
  var SRC=SAMPLE?'./data/sponsors-sample.json':'../results/data/sponsors.json';
  // 計測の送り先（全体システム。アクセス数 hit.js と同じところ）。見本のときは送らない
  var BEACON='https://app.jufahokkaido.com/api/sp';
  var D=null,BYID={},P=null;
  var esc=function(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});};
  // 外へのリンクは http(s) だけ（javascript: などは使わない）
  var safeUrl=function(u){u=String(u||'').trim();if(/^https?:\/\//i.test(u))return u;if(/^\.{0,2}\/[^\/]/.test(u)||/^[\w-]+\.html/.test(u))return u;return '';};
  // 日本時間の今日（YYYY-MM-DD）
  // ブラウザの日付と、データを書き出した日（data.today）の新しいほう（テスト用のシステムは日付を進めて動いているため。本番では同じ）
  var today=function(){var t=new Date(Date.now()+9*3600e3).toISOString().slice(0,10),d=D&&D.today;return d&&d>t?d:t;};

  var SP={sample:SAMPLE,esc:esc,safeUrl:safeUrl};
  SP.load=function(){
    if(P)return P;
    P=fetch(SRC+(SAMPLE?'':'?_='+Math.floor(Date.now()/300000)),{cache:'no-cache'}).then(function(r){return r.ok?r.json():null;}).catch(function(){return null;}).then(function(d){
      D=d&&Array.isArray(d.sponsors)?d:{sponsors:[],placements:{},tiers:[],stories:[],recruit:[],events:[],become:{}};
      BYID={};D.sponsors.forEach(function(s){BYID[s.id]=s;});
      if(SAMPLE&&!document.querySelector('.sp-band')){var b=document.createElement('div');b.className='sp-band';b.textContent='見本（テストデータ）です。表示されている企業はすべて架空で、実在しません。';document.body.insertBefore(b,document.body.firstChild);}
      return D;
    });
    return P;
  };
  SP.data=function(){return D;};
  SP.get=function(id){return BYID[id]||null;};
  SP.tier=function(id){return ((D&&D.tiers)||[]).filter(function(t){return t.id===id;})[0]||null;};

  /* ---- 掲載枠に出す企業を決める（解決ルール） ----
   *  書き出しの時点で、契約が有効・公開の承認ずみ・掲載権利があるものだけが placements に入っている（サーバー側で判定）
   *  ここでは日本時間で掲載期間（from〜to）をもう一度確かめ、試合 → 節 → 大会 → 年度 → 指定なし の順に、いちばん合うものを選ぶ
   *  同じ合い方なら order（小さいほど先）。max を超えた分は出さない */
  SP.pick=function(id,ctx,max){
    var list=((D&&D.placements)||{})[id]||[],t=today();ctx=ctx||{};
    var lv=function(a){var s=a.scope||{};
      if(s.match)return String(s.match)===String(ctx.match||'')?5:-1;
      if(s.round)return String(s.round)===String(ctx.round||'')&&(!s.comp||String(s.comp)===String(ctx.comp||''))?4:-1;
      if(s.comp)return String(s.comp)===String(ctx.comp||'')?3:-1;
      if(s.season)return String(s.season)===String(ctx.season||t.slice(0,4))?2:-1;
      return 1;};
    var ok=list.filter(function(a){return BYID[a.sponsor]&&(!a.from||a.from<=t)&&(!a.to||t<=a.to);}).map(function(a){return {a:a,l:lv(a)};}).filter(function(x){return x.l>0;});
    if(!ok.length)return [];
    var best=Math.max.apply(null,ok.map(function(x){return x.l;}));
    // 試合だけのスポンサーがあれば、それを出す（年間の企業への自動の切りかえはしない）
    ok=ok.filter(function(x){return x.l===best;}).sort(function(x,y){return (x.a.order||0)-(y.a.order||0);});
    return ok.slice(0,max||99).map(function(x){return Object.assign({s:BYID[x.a.sponsor],placement:id},x.a);});
  };

  /* ---- ロゴ1つ ----
   *  opt: { w:幅px, h:高さpx, placement, link:'profile'|'site'|false, label }
   *  見た目の大きさをそろえる：横長は幅いっぱい、縦長・正方形は高さいっぱい（比はそのまま） */
  SP.href=function(s){if(!s)return '';if(s.detail)return './partners.html?id='+encodeURIComponent(s.slug||s.id)+(SAMPLE?'&sample=1':'');return safeUrl(s.links&&s.links.site);};
  SP.logo=function(s,opt){
    opt=opt||{};if(!s||!s.logo||!s.logo.src)return '';
    var src=safeUrl(s.logo.src);if(!src)return '';
    var ar=s.logo.w&&s.logo.h?s.logo.w/s.logo.h:2.5;
    // 縦長・正方形のロゴは、横長より小さく見えるので、高さの中で少し大きく（幅は狭く）
    var bw=opt.w||160,bh=opt.h||60,iw='100%';
    var img='<img src="'+esc(src)+'" alt="'+esc(s.name)+'" loading="lazy" decoding="async" width="'+(s.logo.w||'')+'" height="'+(s.logo.h||'')+'" style="max-width:'+iw+'">';
    var href=opt.link===false?'':(opt.link==='site'?safeUrl(s.links&&s.links.site):SP.href(s));
    var ext=/^https?:/i.test(href);
    var attrs=' class="sp-logo" style="--w:'+bw+'px;--h:'+bh+'px" data-sp="'+esc(s.id)+'" data-spp="'+esc(opt.placement||'')+'"';
    return href?'<a href="'+esc(href)+'"'+attrs+(ext?' target="_blank" rel="noopener sponsored"':'')+' aria-label="'+esc(s.name)+(ext?'（新しいタブで開きます）':'')+'">'+img+'</a>':'<span'+attrs+'>'+img+'</span>';
  };
  SP.grid=function(list,t,placement){
    t=t||{max:140};var w=t.max||140,h=Math.round(w*.5);
    return '<div class="sp-grid" style="--w:'+w+'px;--h:'+h+'px">'+list.map(function(x){return SP.logo(x.s||x,{w:w,h:h,placement:placement});}).join('')+'</div>';
  };
  var ORDER=['top','gold','silver','support','supplier'];
  SP.tierGroups=function(el,opt){
    opt=opt||{};if(!el||!D)return false;
    var html=ORDER.map(function(tid){var t=SP.tier(tid)||{id:tid,label:tid.toUpperCase(),max:140};var pid=(opt.prefix||'footer_')+tid,L=SP.pick(pid,opt.ctx);
      if(!L.length)return '';
      return '<section class="sp-tier"><h3><span class="sp-lbl">'+esc(t.label)+'</span><small>'+esc(t.ja||'')+'</small></h3>'+SP.grid(L,t,pid)+'</section>';}).join('');
    el.innerHTML=html;return !!html;
  };

  /* ---- OFFICIAL TOP PARTNERS（いないときは、まるごと出さない） ---- */
  SP.topPartners=function(el){
    if(!el)return;var L=SP.pick('home_top_partners');
    if(!L.length){el.innerHTML='';el.hidden=true;return;}
    el.hidden=false;
    el.innerHTML='<div class="sp-top"><div class="wrap"><div class="hd"><span class="sp-lbl">OFFICIAL TOP PARTNERS</span><b>オフィシャルトップパートナー</b></div><div class="lg" style="--n:'+Math.min(L.length,3)+'">'+
      L.map(function(x){return SP.logo(x.s,{w:220,h:72,placement:'home_top_partners'});}).join('')+'</div></div></div>';
    SP.track(el);
  };
  /* ---- Presented by（見出しの右）。h：.sechead などの見出しの要素 ---- */
  SP.presentedBy=function(h,id,ctx){
    if(!h)return;var old=h.querySelector(':scope>.sp-pb');if(old)old.remove();h.classList.remove('has-sp');
    var L=SP.pick(id,ctx,1);if(!L.length)return;
    var x=L[0],lab=x.label||'PARTNER';
    var d=document.createElement('div');d.className='sp-pb';
    d.innerHTML='<span class="sp-lbl">Presented by<em>'+esc(lab)+'</em></span><span class="sp-pbbox">'+SP.logo(x.s,{w:96,h:30,placement:id})+'</span>';
    h.classList.add('has-sp');
    // 「もっと見る」のリンクがあれば、その前に置く
    var a=h.querySelector(':scope>a');if(a)h.insertBefore(d,a);else h.appendChild(d);
    SP.track(d);
  };
  /* ---- MATCH DAY PARTNER（試合のスポンサーがいないときは出さない） ---- */
  SP.matchDay=function(el,ctx){
    if(!el)return;var L=SP.pick('match_day_partner',ctx,1);
    if(!L.length){el.innerHTML='';el.hidden=true;return;}
    var x=L[0];el.hidden=false;
    el.innerHTML='<div class="sp-md"><div class="t"><span class="sp-lbl">MATCH DAY PARTNER</span><small>本日の試合を応援するパートナー</small></div>'+(x.message?'<p>'+esc(x.message)+'</p>':'')+SP.logo(x.s,{w:140,h:44,placement:'match_day_partner'})+'</div>';
    SP.track(el);
  };
  /* ---- PARTNER STORIES ---- */
  SP.storyHref=function(st){return './partners.html?story='+encodeURIComponent(st.slug)+(SAMPLE?'&sample=1':'');};
  SP.storyCard=function(st){
    var s=BYID[st.sponsor]||{},im=safeUrl(st.image);
    return '<a class="sp-story'+(s.sample?' sp-sample':'')+'" href="'+esc(SP.storyHref(st))+'" data-sps="'+esc(st.slug)+'"><div class="im">'+(im?'<img src="'+esc(im)+'" alt="" loading="lazy">':SP.logo(s,{link:false,w:200,h:80}))+'</div>'+
      '<div class="tx"><span class="sp-cat sp-lbl">'+esc(st.category||'PARTNER NEWS')+'</span><h3>'+esc(st.title)+'</h3><div class="meta">'+esc(s.name||'')+'　'+esc(String(st.date||'').replace(/-/g,'.'))+'</div></div></a>';
  };
  SP.stories=function(el,opt){
    opt=opt||{};if(!el)return;var L=((D&&D.stories)||[]).filter(function(st){return BYID[st.sponsor]&&(!st.date||st.date<=today());});
    if(opt.sponsor)L=L.filter(function(st){return st.sponsor===opt.sponsor;});
    L=L.sort(function(a,b){return a.date<b.date?1:-1;}).slice(0,opt.max||3);
    if(!L.length){el.innerHTML='';el.hidden=true;return;}
    el.hidden=false;
    el.innerHTML=(opt.head===false?'':'<div class="sp-head"><h2><span class="sp-lbl">PARTNER STORIES</span>北海道の大学サッカーを支える企業</h2><a href="./partners.html?view=stories'+(SAMPLE?'&sample=1':'')+'">すべて見る ›</a></div>')+
      '<div class="sp-stories">'+L.map(SP.storyCard).join('')+'</div>';
  };
  /* ---- OFFICIAL PARTNERS（フッターの上）。1社もいないときは出さない ---- */
  SP.footer=function(el){
    if(!el)return;var box=document.createElement('div');
    if(!SP.tierGroups(box)){el.innerHTML='';el.hidden=true;return;}
    el.hidden=false;
    el.innerHTML='<div class="sp-foot"><div class="wrap"><h2 class="ttl"><span class="sp-lbl">OFFICIAL PARTNERS</span><small>北海道学生サッカー連盟を支えるパートナー</small></h2><div class="sp-tiers">'+box.innerHTML+'</div><a class="all" href="./partners.html'+(SAMPLE?'?sample=1':'')+'">パートナー一覧 ›</a></div></div>';
    SP.track(el);
  };
  /* ---- BECOME A PARTNER（資料がないときは、資料のボタンを出さない） ---- */
  SP.become=function(el){
    if(!el)return;var b=(D&&D.become)||{},doc=safeUrl(b.doc),ct=safeUrl(b.contact)||'./about.html';
    el.hidden=false;
    el.innerHTML='<div class="sp-become"><div class="wrap"><div><span class="sp-lbl">BECOME A PARTNER</span><h2>北海道の大学サッカーを、共に。</h2><p>学生たちの挑戦を支え、北海道の未来をつくるパートナーを募集しています。</p></div>'+
      '<div class="cta"><a class="sp-btn p" href="./partners.html?view=become'+(SAMPLE?'&sample=1':'')+'">スポンサー・パートナー募集について<span aria-hidden="true">›</span></a>'+
      (doc?'<a class="sp-btn" href="'+esc(doc)+'" data-spdoc="1" target="_blank" rel="noopener">協賛資料を見る<span aria-hidden="true">↓</span></a>':'')+
      '<a class="sp-btn" href="'+esc(ct)+'">お問い合わせ<span aria-hidden="true">›</span></a></div></div></div>';
  };
  /* ---- 企業カード ---- */
  SP.card=function(s,opt){
    opt=opt||{};var t=SP.tier(s.tier)||{},href=SP.href(s),rec=safeUrl(s.links&&s.links.recruit);
    var kinds=opt.kinds||[];
    return '<article class="sp-card'+(s.sample?' sp-sample':'')+'"><div class="lg">'+SP.logo(s,{w:200,h:80,placement:opt.placement||'career_list'})+'</div><div class="bd">'+
      '<span class="sp-lbl" style="font-size:11px;color:#ff4d57">'+esc((t.label||'').replace(/S$/,''))+'</span><h3>'+esc(s.name)+'</h3>'+(s.catch?'<p class="cp">'+esc(s.catch)+'</p>':'')+
      '<div class="meta">'+(s.industry?'<span class="sp-chip">'+esc(s.industry)+'</span>':'')+(s.areas||[]).map(function(a){return '<span class="sp-chip">'+esc(a)+'</span>';}).join('')+kinds.map(function(k){return '<span class="sp-chip r">'+esc(k)+'</span>';}).join('')+'</div>'+
      '<div class="go">'+(href?'<a href="'+esc(href)+'" data-sp="'+esc(s.id)+'" data-spp="'+esc(opt.placement||'career_list')+'">企業を見る ›</a>':'')+(rec?'<a href="'+esc(rec)+'" target="_blank" rel="noopener sponsored" data-sprec="'+esc(s.id)+'">採用情報 ↗</a>':'')+'</div></div></article>';
  };

  /* ---- 計測（スポンサーの表示・クリック） ----
   *  表示：ロゴの面積の50％以上が、続けて1秒以上画面に出たら1回（同じページを開いているあいだ、同じ枠・同じ企業は1回だけ）
   *  送るもの：企業ID・掲載枠・ページの種類・試合ID（あれば）だけ。名前・IPアドレス・クッキー・契約の金額は送らない
   *  「トラッキング拒否」のブラウザ・見本（?sample=1）では送らない */
  var SEEN={},DNT=navigator.doNotTrack==='1'||window.doNotTrack==='1';
  var page=(location.pathname.split('/').pop()||'index.html').replace(/\.html$/,'')||'index';
  SP.ctx={};
  SP.send=function(ev,o){
    if(SAMPLE||DNT)return;
    try{var q=new URLSearchParams(Object.assign({e:ev,pg:page,m:SP.ctx.match||'',c:SP.ctx.comp||''},o)).toString();
      if(navigator.sendBeacon)navigator.sendBeacon(BEACON+'?'+q);else new Image().src=BEACON+'?'+q+'&_='+Date.now();}catch(e){}
  };
  var IO=null,timers=new WeakMap();
  SP.track=function(root){
    if(!root||!('IntersectionObserver' in window))return;
    if(!IO)IO=new IntersectionObserver(function(es){es.forEach(function(e){
      var el=e.target,k=el.dataset.sp+'|'+(el.dataset.spp||'');
      if(SEEN[k]){IO.unobserve(el);return;}
      if(e.isIntersecting&&e.intersectionRatio>=.5){if(!timers.get(el))timers.set(el,setTimeout(function(){SEEN[k]=1;IO.unobserve(el);SP.send('imp',{s:el.dataset.sp,p:el.dataset.spp||''});},1000));}
      else{clearTimeout(timers.get(el));timers.delete(el);}
    });},{threshold:[0,.5,1]});
    root.querySelectorAll('[data-sp]').forEach(function(el){if(el.classList.contains('sp-logo'))IO.observe(el);});
  };
  document.addEventListener('click',function(e){
    var a=e.target.closest&&e.target.closest('a');if(!a)return;
    if(a.dataset.sprec)SP.send('recruit',{s:a.dataset.sprec});
    else if(a.dataset.sp)SP.send(/^https?:/i.test(a.getAttribute('href')||'')?'out':'click',{s:a.dataset.sp,p:a.dataset.spp||''});
    else if(a.dataset.spdoc)SP.send('doc',{});
  },true);

  window.JUFA_SP=SP;
})();
