/* スコアバグ（TYPE 01 STANDARD）：ライブ配信グラフィックの指示書（5〜7）どおり
 *  1920×1080 で 横600×高さ64・左上の余白48。並びは「時計 130｜ホーム 155｜スコア 130｜アウェイ 185」
 *  1u ＝ 映像の幅 ÷ 1920（入れ物の --u）。下の段（アディショナルタイム・退場者・PK戦）は、あるときだけ高さ40で出す
 *  使い方：JUFA_SB.html(状態) → HTML。JUFA_SB.put(入れ物, 状態) は描き直し（同じなら何もしない）と、テロップの位置（--bugh）の更新
 *   状態 = { home:{short,color}, away:{short,color}, score:{home,away}, reds:{home:['R','YR'],away:[]}, pk:{home,away}|null,
 *            phase:'pre'|'1H'|'HT'|'2H'|'ETB'|'ET1'|'ETHT'|'ET2'|'PKB'|'PK'|'FT'|'txt', clock:'23:45', add:'+02:16'|'', ko:'13:00', text:'', flash:'home'|'away'|null, flashAt:始めた時刻(ms), hidden:false }
 *   home・away に emblem（透過画像のURL）があれば、ゴールの帯にエンブレムを出す
 *  ゴールの演出（約3秒。SB.GOAL_MS）：時計を残して、ホーム〜アウェイの470を得点したチームの色の帯で覆う → エンブレムと GOAL!! → 帯をしまう
 *   帯は .jsb とは別の層（.jgb）。時計が進んで .jsb を描き直しても、演出は最初からやり直さない
 */
(function(){
  var W={ck:130,home:155,sc:130,away:185};
  var CSS='.jsb{position:absolute;left:calc(var(--u)*48);top:calc(var(--u)*48);width:calc(var(--u)*600);font-family:"Noto Sans JP",sans-serif;font-weight:700;color:#fff;pointer-events:none;z-index:2}'+
    '.jsb *{box-sizing:border-box}'+
    '.jsb .r1{display:flex;height:calc(var(--u)*64)}'+
    '.jsb .r1>div{flex:none;display:flex;align-items:center;justify-content:center;white-space:nowrap;overflow:hidden;position:relative}'+
    '.jsb .ck{width:calc(var(--u)*'+W.ck+');background:#F4F4F4;color:#151719;font-family:"Barlow Semi Condensed","Barlow Condensed",sans-serif;font-size:calc(var(--u)*30);font-variant-numeric:tabular-nums;letter-spacing:.02em}'+
    '.jsb .ck.tx{font-family:"Noto Sans JP",sans-serif;font-size:calc(var(--u)*22)}'+
    '.jsb .ck.en{font-size:calc(var(--u)*30)}'+
    '.jsb .tm{background:#151719;padding:0 calc(var(--u)*14)}'+
    '.jsb .tm.h{width:calc(var(--u)*'+W.home+');padding-left:calc(var(--u)*20)}.jsb .tm.a{width:calc(var(--u)*'+W.away+');padding-right:calc(var(--u)*20)}'+
    '.jsb .tm .ln{position:absolute;top:0;bottom:0;width:calc(var(--u)*8);box-shadow:inset 0 0 0 1px rgba(128,128,128,.7)}.jsb .tm.h .ln{left:0}.jsb .tm.a .ln{right:0}'+
    '.jsb .tm span{overflow:hidden;text-overflow:ellipsis}'+
    // ゴールの帯（時計の右の470）：展開350ms → エンブレム・文字400ms → 1.6秒 → 消す300ms → しまう350ms（合わせて3秒）
    //  参考の中継に合わせて、帯も文字も「端をぼかしたふき取り」で横に出入りする。エンブレムは帯より少し大きく、上下にはみ出す
    '.jgb{position:absolute;left:calc(var(--u)*'+(48+W.ck)+');top:calc(var(--u)*48 - .5px);width:calc(var(--u)*'+(W.home+W.sc+W.away)+' + .5px);height:calc(var(--u)*64 + 1px);pointer-events:none;z-index:3;color:var(--gk)}'+
    '.jgb .bd,.jgb .in{-webkit-mask-image:linear-gradient(var(--gd),#000 40%,transparent 60%);mask-image:linear-gradient(var(--gd),#000 40%,transparent 60%);-webkit-mask-size:250% 100%;mask-size:250% 100%;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat}'+
    '.jgb .bd{position:absolute;inset:0;overflow:hidden;background:linear-gradient(var(--gd),var(--gc) 0,var(--gc) 50%,var(--gs) 100%);animation:jgbB 3s linear both}'+
    '.jgb .bd::before{content:"";position:absolute;inset:0;background:repeating-linear-gradient(120deg,transparent 0 calc(var(--u)*22),rgba(255,255,255,.06) calc(var(--u)*22) calc(var(--u)*26))}'+
    '.jgb .bd::after{content:"";position:absolute;top:0;bottom:0;left:0;width:40%;background:linear-gradient(105deg,transparent 0,rgba(255,255,255,.3) 50%,transparent 100%);transform:translateX(-120%) skewX(-20deg);animation:jgbSw 3s linear both}'+
    '.jgb .in{position:absolute;left:0;right:0;top:calc(var(--u)*-8);bottom:calc(var(--u)*-8);display:flex;align-items:center;justify-content:center;gap:calc(var(--u)*20);padding-right:calc(var(--u)*24);animation:jgbIn 3s linear both}'+
    '.jgb img{height:calc(var(--u)*80);width:calc(var(--u)*80);object-fit:contain;flex:none;filter:drop-shadow(0 calc(var(--u)*2) calc(var(--u)*4) rgba(0,0,0,.35))}'+
    '.jgb b{font-family:"Barlow Semi Condensed","Barlow Condensed",sans-serif;font-weight:700;font-size:calc(var(--u)*56);line-height:1;letter-spacing:.02em;transform:skewX(-8deg);display:inline-block;white-space:nowrap;text-shadow:0 calc(var(--u)*2) calc(var(--u)*6) rgba(0,0,0,.25)}'+
    // 帯：0→350ms でふき取って出る → 2650→3000ms で、出てきた側へふき取ってしまう
    '@keyframes jgbB{0%{-webkit-mask-position:var(--g0) 0;mask-position:var(--g0) 0;animation-timing-function:cubic-bezier(.25,.8,.25,1)}11.67%,88.33%{-webkit-mask-position:var(--g1) 0;mask-position:var(--g1) 0;animation-timing-function:cubic-bezier(.6,0,.8,.3)}100%{-webkit-mask-position:var(--g0) 0;mask-position:var(--g0) 0}}'+
    // エンブレム・文字：350→750ms でふき取りながら少しスライド → 2350→2650ms で反対側へふき取って消える
    '@keyframes jgbIn{0%,11.67%{-webkit-mask-position:var(--g0) 0;mask-position:var(--g0) 0;transform:translateX(calc(var(--u)*var(--gx)*-28));animation-timing-function:cubic-bezier(.2,.8,.2,1)}25%,78.33%{-webkit-mask-position:var(--g1) 0;mask-position:var(--g1) 0;transform:none;animation-timing-function:cubic-bezier(.5,0,.75,.3)}88.33%,100%{-webkit-mask-position:var(--g0) 0;mask-position:var(--g0) 0;transform:translateX(calc(var(--u)*var(--gx)*16))}}'+
    // 光：文字が出たあと1回だけ通る（750〜1400ms）
    '@keyframes jgbSw{0%,25%{transform:translateX(-120%) skewX(-20deg);animation-timing-function:cubic-bezier(.4,0,.2,1)}46.67%,100%{transform:translateX(320%) skewX(-20deg)}}'+
    '.jsb .sc{width:calc(var(--u)*'+W.sc+');background:#fff;color:#151719;gap:calc(var(--u)*12);font-family:"Barlow Semi Condensed","Barlow Condensed",sans-serif;font-size:calc(var(--u)*40);font-variant-numeric:tabular-nums}'+
    '.jsb .sc span{min-width:calc(var(--u)*24);text-align:center}.jsb .sc i{font-style:normal;font-size:calc(var(--u)*28);color:#9a9da1}'+
    '.jsb .r2{display:flex;height:calc(var(--u)*40)}'+
    '.jsb .r2>div{flex:none;display:flex;align-items:center;justify-content:center;gap:calc(var(--u)*6)}'+
    '.jsb .r2 .on{background:#151719}'+
    '.jsb .add{font-family:"Barlow Semi Condensed","Barlow Condensed",sans-serif;font-size:calc(var(--u)*24);font-variant-numeric:tabular-nums}'+
    '.jsb .pk{font-family:"Barlow Semi Condensed","Barlow Condensed",sans-serif;font-size:calc(var(--u)*24)}.jsb .pk small{font-size:calc(var(--u)*16);color:#BFC1C4;margin-right:calc(var(--u)*6)}'+
    '.jsb .rc{display:inline-block;width:calc(var(--u)*18);height:calc(var(--u)*28);background:#E42335;border-radius:calc(var(--u)*2)}'+
    // 退場者：チーム名の下の端から、赤いカードを下げる（下に黒い帯は付けない。一発退場も2枚目の警告も同じ赤）
    '.jsb .r2>div.rd{align-items:flex-start;gap:calc(var(--u)*6)}'+
    '.jsb .r2>div.rd.h{justify-content:flex-start;padding-left:calc(var(--u)*16)}.jsb .r2>div.rd.a{justify-content:flex-end;padding-right:calc(var(--u)*16)}'+
    '.jsb .r2>div.rd .rc{box-shadow:0 calc(var(--u)*2) calc(var(--u)*6) rgba(0,0,0,.35)}'+
    '@media (prefers-reduced-motion:reduce){.jgb .in{transform:none!important}.jgb .bd::after{display:none}}';
  var st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);
  var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
  var col=function(c){return /^#[0-9a-f]{3,8}$/i.test(c||'')?c:'#6b6f74'};
  // 背景の色に合わせて、文字を白か黒に（明るい色は黒文字）
  // 濃い色（帯の奥）：同じ色を6割ほどの明るさに
  var shade=function(c){c=col(c).slice(1);if(c.length===3)c=c.replace(/(.)/g,'$1$1');return '#'+[0,2,4].map(function(i){return ('0'+Math.round(parseInt(c.slice(i,i+2),16)*.6).toString(16)).slice(-2);}).join('');};
  var ink=function(c){c=col(c).slice(1);if(c.length===3)c=c.replace(/(.)/g,'$1$1');var r=parseInt(c.slice(0,2),16),g=parseInt(c.slice(2,4),16),b=parseInt(c.slice(4,6),16);return (r*299+g*587+b*114)/1000>150?'#151719':'#fff';};
  var pad=function(n){return String(n).padStart(2,'0');};
  var mmss=function(sec){sec=Math.max(0,Math.floor(sec));return pad(Math.floor(sec/60))+':'+pad(sec%60)};
  var SB={ink:ink,col:col};
  // 長い略称は字を小さく（はみ出さない）
  var fs=function(s,w){var n=[].concat(Array.from(String(s||''))).length,px=Math.min(28,Math.floor((w-34)/Math.max(n,1)));return Math.max(16,px);};
  SB.P=[{k:'前半',ph:'1H',end:'HT'},{k:'後半',ph:'2H',end:'FT'},{k:'延長前半',ph:'ET1',end:'ETHT'},{k:'延長後半',ph:'ET2',end:'FT'}];
  /* 時計の表示：i＝時間帯（0〜3）、el＝その時間帯が始まってからの秒。half・et は前後半・延長の各半分の分（大会の規定） */
  SB.tick=function(i,el,half,et){
    half=half||45;et=et||15;
    var len=(i<2?half:et)*60,base=[0,half,2*half,2*half+et][i]*60;
    return {phase:SB.P[i].ph,clock:mmss(base+Math.min(el,len)),add:el>len?'+'+mmss(el-len):''};
  };
  /* その時間帯の経過秒（一時停止 p・ずらし adj に対応） */
  SB.elapsed=function(P,now){return ((P.p?Number(P.p):now)-Number(P.s))/1000;};
  /* 公式記録の入力の時計（{前半:{s,e,p},…} のミリ秒）と今の時刻：ライブ配信 */
  SB.fromClock=function(c,now,label,half,et){
    c=c||{};var last=-1;
    for(var i=0;i<4;i++)if(c[SB.P[i].k]&&c[SB.P[i].k].s)last=i;
    if(last<0)return {phase:'pre'};
    var P=c[SB.P[last].k];
    if(P.e){
      if(/PK/.test(label||''))return {phase:label==='PK戦の前'?'PKB':'PK'};
      if(label==='延長戦の前')return {phase:'ETB'};
      return {phase:last===0?'HT':last===2?'ETHT':'FT'};
    }
    return SB.tick(last,SB.elapsed(P,now),half,et);
  };
  /* アーカイブ：動画の秒 t、各時間帯の始まり k[]（動画の秒）と長さ len[]（秒・わからなければ null） */
  SB.fromVideo=function(t,k,len,half,et){
    half=half||45;et=et||15;
    if(!k||k[0]==null||t<k[0]-1)return {phase:'pre'};
    var i=0;for(var j=0;j<4;j++)if(k[j]!=null&&t>=k[j])i=j;
    var el=t-k[i],L=len&&len[i]!=null?len[i]:null,full=(i<2?half:et)*60;
    var end=L!=null?L:(k[i+1]!=null?Math.min(k[i+1]-k[i],full+8*60):full+8*60);
    if(el>=end)return {phase:i===0?'HT':i===2?'ETHT':(k[i+1]!=null?'ETB':'FT')};
    return SB.tick(i,el,half,et);
  };
  SB.html=function(s){
    if(s.hidden)return '<div class="jsb" style="display:none"></div>';
    var ph=s.phase,ck;
    if(ph==='pre')ck='<div class="ck">'+(s.ko?esc(s.ko):'00:00')+'</div>';
    else if(ph==='HT'||ph==='ETHT')ck='<div class="ck en">HT</div>';
    else if(ph==='FT')ck='<div class="ck en">FT</div>';
    else if(ph==='ETB')ck='<div class="ck tx">延長へ</div>';
    else if(ph==='PKB'||ph==='PK')ck='<div class="ck en">PK</div>';
    else if(ph==='txt')ck='<div class="ck tx">'+esc(s.text||'')+'</div>';
    else ck='<div class="ck">'+esc(s.clock||'00:00')+'</div>';
    var h=s.home||{},a=s.away||{},sc=s.score||{home:0,away:0},rd=s.reds||{};
    var rl=function(v){if(Array.isArray(v))return v;var o=[];for(var i=0;i<(v|0);i++)o.push('R');return o;};
    var RH=rl(rd.home),RA=rl(rd.away);
    var tm=function(t,side,w){
      var c=col(t.color);
      return '<div class="tm '+side[0]+'"><i class="ln" style="background:'+c+'"></i><span style="font-size:calc(var(--u)*'+fs(t.short,w)+')">'+esc(t.short)+'</span></div>';
    };
    var r1='<div class="r1">'+ck+tm(h,'home',W.home)+'<div class="sc"><span>'+(sc.home|0)+'</span><i>-</i><span>'+(sc.away|0)+'</span></div>'+tm(a,'away',W.away)+'</div>';
    // 下の段：アディショナルタイム（時計の真下）・退場者（チーム名の真下）・PK戦（スコアの真下）
    var reds=function(L){return L.slice(0,6).map(function(){return '<span class="rc"></span>';}).join('');};
    var showPk=s.pk&&(ph==='PK'||ph==='FT'),showAdd=!!s.add&&!/HT|FT|ETB|PK/.test(ph);
    var r2='';
    if(RH.length||RA.length||showAdd||showPk){
      var cell=function(w,on,html,cls){return '<div class="'+(on?'on ':'')+(cls||'')+'" style="width:calc(var(--u)*'+w+')">'+(on?html:'')+'</div>';};
      var rcell=function(w,L,k){return '<div class="rd '+k+'" style="width:calc(var(--u)*'+w+')">'+reds(L)+'</div>';};
      r2='<div class="r2">'+cell(W.ck,showAdd,esc(s.add),'add')+rcell(W.home,RH,'h')+cell(W.sc,showPk,showPk?'<small>PK</small>'+(s.pk.home|0)+' - '+(s.pk.away|0):'','pk')+rcell(W.away,RA,'a')+'</div>';
    }
    return '<div class="jsb" aria-label="スコア">'+r1+r2+'</div>';
  };
  /* 入れ物に描く（前と同じなら何もしない）。テロップがスコアバグの真下に来るよう、高さを --bugh に入れる */
  SB.put=function(box,s){
    if(!box)return;var html=SB.html(s);
    if(box._sb!==html){box._sb=html;var old=box.querySelector(':scope>.jsb');var t=document.createElement('div');t.innerHTML=html;if(old)old.replaceWith(t.firstChild);else box.insertBefore(t.firstChild,box.firstChild);}
    SB.band(box,s);
    var el=box.querySelector(':scope>.jsb'),host=box.closest('[data-tl-host]')||box;
    host.style.setProperty('--bugr',el&&el.querySelector('.r2')?'1':'0');
  };
  /* ゴールの帯（.jsb とは別の層）。同じゴール（側＋始めた時刻）のあいだは、そのまま動かし続ける
   *  途中から描くとき（ページを開き直した・遅らせて出す など）は、始めた時刻からの経過ぶん進めた所から */
  SB.GOAL_MS=3000;
  SB.band=function(box,s){
    var on=!s.hidden&&(s.flash==='home'||s.flash==='away'),key=on?s.flash+'|'+(s.flashAt||0):'',old=box.querySelector(':scope>.jgb');
    if(old&&old._k===key)return old;
    if(old)old.remove();
    if(!on)return null;
    var t=s.flash==='home'?(s.home||{}):(s.away||{}),c=col(t.color),k=ink(c);
    var el=document.createElement('div');el.className='jgb '+s.flash[0];el._k=key;
    // ホームは左から、アウェイは右から（--gd：ふき取りの向き・--gx：スライドの向き）。--gs：帯の奥の濃い色
    el.style.setProperty('--gc',c);el.style.setProperty('--gk',k);el.style.setProperty('--gs',shade(c));
    el.style.setProperty('--gd',s.flash==='home'?'90deg':'270deg');el.style.setProperty('--g0',s.flash==='home'?'100%':'0%');el.style.setProperty('--g1',s.flash==='home'?'0%':'100%');el.style.setProperty('--gx',s.flash==='home'?'1':'-1');
    var em=/^(https?:\/\/|\.?\.?\/|data:image\/)/.test(t.emblem||'')?'<img alt="" src="'+esc(t.emblem)+'" onerror="this.remove()">':'';
    el.innerHTML='<div class="bd"></div><div class="in">'+em+'<b>GOAL!!</b></div>';
    var past=s.flashAt?Math.max(0,Date.now()-s.flashAt):0;
    box.appendChild(el);
    if(past){past=Math.min(past,SB.GOAL_MS);
      if(el.getAnimations)el.getAnimations({subtree:true}).forEach(function(a){a.currentTime=past;});
      else{el.querySelector('.bd').style.animationDelay=el.querySelector('.in').style.animationDelay='-'+past+'ms';}}
    return el;
  };
  window.JUFA_SB=SB;
})();
