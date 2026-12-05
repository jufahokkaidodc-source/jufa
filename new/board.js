/* ライブ配信：試合進行テロップ（KICK OFF・HALF TIME・SECOND HALF・FULL TIME）と、ハーフタイム・試合終了のグラフィック（追加指示書 26〜35）
 *  TYPE 01 にそろえる（#151719・白・チームカラー）。1u ＝ 映像の幅 ÷ 1920（入れ物の --u）
 *  ・進行テロップ：画面の下の中央（横1320）。公式記録の入力の「前半を開始」などの時計のボタンで出す（規定の時間がきても自動では出さない）
 *  ・ハーフタイム：前半スタッツ → 試合経過 → 出場選手 → 待機画面 を順にくり返す（後半を開始したら、すぐ消す）
 *  ・試合終了：最終スタッツ → 試合経過 → 最終結果 をくり返す（配信担当が隠すまで）
 *  ・出すものの優先：緊急停止 ＞ 進行テロップ ＞ ハーフタイム・試合終了のグラフィック ＞ イベントテロップ ＞ スコアバグ
 *  使い方：const bd = JUFA_BD.player(入れ物, { onPhase(フェーズ) }); 250ms ごとに bd.tick(速報の試合, ctx) → { board:出ているか, bug:スコアバグを隠すか }
 *   ctx = { comp, home:{name,short,color}, away:{...}, cfg:ダッシュボードの設定 }
 */
(function(){
  var C={base:'#151719',sub:'#BFC1C4',line:'#2a2d30',y:'#F4D331',r:'#E42335',inn:'#50CF79',out:'#F04F55'};
  var CSS=''+
  '.jbx{position:absolute;inset:0;pointer-events:none;font-family:"Noto Sans JP",sans-serif;font-weight:700;color:#fff;z-index:4}'+
  '.jbx *{box-sizing:border-box}'+
  '.jbx .dim{position:absolute;inset:0;background:rgba(0,0,0,.55);animation:jbF .4s both}'+
  '@keyframes jbF{from{opacity:0}to{opacity:1}}'+
  // 進行テロップ
  '.jpg{position:absolute;left:50%;bottom:calc(var(--u)*54);width:calc(var(--u)*1320);transform:translateX(-50%);animation:jbUp .4s cubic-bezier(.2,.8,.2,1) both}'+
  '.jpg.out{animation:jbDn .4s ease-in both}'+
  '@keyframes jbUp{from{transform:translate(-50%,calc(var(--u)*80));opacity:0}to{transform:translate(-50%,0);opacity:1}}'+
  '@keyframes jbDn{to{transform:translate(-50%,calc(var(--u)*80));opacity:0}}'+
  '.jpg .hd{display:flex;align-items:center;justify-content:center;position:relative;height:calc(var(--u)*50);background:#fff;color:'+C.base+'}'+
  '.jpg .hd b{font-family:"Barlow Semi Condensed","Barlow Condensed",sans-serif;font-size:calc(var(--u)*34);letter-spacing:.14em;font-style:italic}'+
  '.jpg .hd small{position:absolute;left:calc(var(--u)*22);font-size:calc(var(--u)*18);color:#555;max-width:calc(var(--u)*420);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'+
  '.jpg .mn{display:flex;align-items:stretch;height:calc(var(--u)*100);background:'+C.base+'}'+
  '.jpg .bar{width:calc(var(--u)*14);flex:none;box-shadow:inset 0 0 0 1px rgba(128,128,128,.7)}'+
  '.jpg .nm{flex:1;min-width:0;display:flex;align-items:center;padding:0 calc(var(--u)*30);white-space:nowrap;overflow:hidden}'+
  '.jpg .nm span{overflow:hidden;text-overflow:ellipsis}'+
  '.jpg .nm.h{justify-content:flex-end}.jpg .nm.a{justify-content:flex-start}'+
  '.jpg .sc{width:calc(var(--u)*250);flex:none;background:#fff;color:'+C.base+';display:flex;align-items:center;justify-content:center;gap:calc(var(--u)*18);font-family:"Barlow Semi Condensed","Barlow Condensed",sans-serif;font-size:calc(var(--u)*66);font-variant-numeric:tabular-nums}'+
  '.jpg .sc i{font-style:normal;color:#9a9da1;font-size:calc(var(--u)*44)}'+
  '.jpg .gl{display:flex;background:'+C.base+';border-top:calc(var(--u)*1) solid '+C.line+';padding:calc(var(--u)*10) calc(var(--u)*30) calc(var(--u)*14)}'+
  '.jpg .gl>div{flex:1;min-width:0;font-size:calc(var(--u)*21);color:'+C.sub+';line-height:1.55}'+
  '.jpg .gl>div.h{text-align:right;padding-right:calc(var(--u)*140)}.jpg .gl>div.a{padding-left:calc(var(--u)*140)}'+
  '.jpg .gl p{margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'+
  // ハーフタイム・試合終了のボード
  '.jbd{position:absolute;left:50%;top:50%;width:calc(var(--u)*1290);max-height:calc(var(--u)*960);transform:translate(-50%,-50%);background:'+C.base+';overflow:hidden;animation:jbIn .4s cubic-bezier(.2,.8,.2,1) both}'+
  '.jbd.out{animation:jbOut .3s ease-in both}'+
  '@keyframes jbIn{from{opacity:0;transform:translate(-50%,-46%)}to{opacity:1;transform:translate(-50%,-50%)}}'+
  '@keyframes jbOut{to{opacity:0;transform:translate(-50%,-52%)}}'+
  '.jbd .tt{height:calc(var(--u)*66);display:flex;align-items:center;justify-content:center;position:relative;background:#fff;color:'+C.base+';font-family:"Barlow Semi Condensed","Barlow Condensed",sans-serif;font-size:calc(var(--u)*36);letter-spacing:.16em;font-style:italic}'+
  '.jbd .tt small{position:absolute;left:calc(var(--u)*26);font-family:"Noto Sans JP",sans-serif;font-style:normal;font-size:calc(var(--u)*18);letter-spacing:0;color:#555;max-width:calc(var(--u)*380);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'+
  '.jbd .tt em{position:absolute;right:calc(var(--u)*26);font-family:"Noto Sans JP",sans-serif;font-style:normal;font-size:calc(var(--u)*18);letter-spacing:0;color:#555}'+
  '.jbd .tm{display:flex;align-items:stretch;height:calc(var(--u)*92);border-bottom:calc(var(--u)*1) solid '+C.line+'}'+
  '.jbd .tm .bar{width:calc(var(--u)*12);flex:none;box-shadow:inset 0 0 0 1px rgba(128,128,128,.7)}'+
  '.jbd .tm .nm{flex:1;min-width:0;display:flex;align-items:center;padding:0 calc(var(--u)*28);font-size:calc(var(--u)*32);white-space:nowrap;overflow:hidden}'+
  '.jbd .tm .nm span{overflow:hidden;text-overflow:ellipsis}.jbd .tm .nm.h{justify-content:flex-end}'+
  '.jbd .tm .sc{width:calc(var(--u)*220);flex:none;background:#fff;color:'+C.base+';display:flex;align-items:center;justify-content:center;gap:calc(var(--u)*16);font-family:"Barlow Semi Condensed","Barlow Condensed",sans-serif;font-size:calc(var(--u)*56);font-variant-numeric:tabular-nums}'+
  '.jbd .tm .sc i{font-style:normal;color:#9a9da1;font-size:calc(var(--u)*38)}'+
  '.jbd .bd{padding:calc(var(--u)*18) calc(var(--u)*40) calc(var(--u)*26)}'+
  // スタッツ
  '.jbd .sr{display:grid;grid-template-columns:calc(var(--u)*150) 1fr calc(var(--u)*150);align-items:center;height:calc(var(--u)*66)}'+
  '.jbd .sr+.sr{border-top:calc(var(--u)*1) solid '+C.line+'}'+
  '.jbd .sr .v{font-family:"Barlow Semi Condensed","Barlow Condensed",sans-serif;font-size:calc(var(--u)*40);font-variant-numeric:tabular-nums}.jbd .sr .v.h{text-align:left}.jbd .sr .v.a{text-align:right}'+
  '.jbd .sr .v.lo{color:'+C.sub+'}'+
  '.jbd .sr .c{display:flex;flex-direction:column;align-items:center;gap:calc(var(--u)*8)}'+
  '.jbd .sr .lb{font-size:calc(var(--u)*22);color:'+C.sub+'}'+
  '.jbd .sr .bars{display:flex;width:100%;gap:calc(var(--u)*6);height:calc(var(--u)*10)}'+
  '.jbd .sr .bars span{flex:1;background:#2f3236;position:relative;overflow:hidden;border-radius:calc(var(--u)*2)}'+
  '.jbd .sr .bars span i{position:absolute;top:0;bottom:0}.jbd .sr .bars span.h i{right:0}.jbd .sr .bars span.a i{left:0}'+
  '.jbd .sr .bars.zero span{background:#55595e}'+
  // 試合経過
  '.jbd .er{display:grid;grid-template-columns:1fr calc(var(--u)*110) 1fr;align-items:center;min-height:calc(var(--u)*58)}'+
  '.jbd .er+.er{border-top:calc(var(--u)*1) solid '+C.line+'}'+
  '.jbd .er .m{justify-self:center;background:#fff;color:'+C.base+';border-radius:calc(var(--u)*4);padding:calc(var(--u)*4) calc(var(--u)*12);font-family:"Barlow Semi Condensed","Barlow Condensed",sans-serif;font-size:calc(var(--u)*26)}'+
  '.jbd .er .s{display:flex;align-items:center;gap:calc(var(--u)*12);font-size:calc(var(--u)*26);min-width:0}.jbd .er .s.h{justify-content:flex-end;text-align:right}'+
  '.jbd .er .s .no{font-family:"Barlow Semi Condensed","Barlow Condensed",sans-serif;color:'+C.sub+';font-size:calc(var(--u)*26)}'+
  '.jbd .er .s .t{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'+
  '.jbd .er .s small{color:'+C.sub+';font-size:calc(var(--u)*20)}'+
  '.jbd .ic{display:inline-block;flex:none;width:calc(var(--u)*18);height:calc(var(--u)*26);border-radius:calc(var(--u)*2)}'+
  '.jbd .ic.y{background:'+C.y+'}.jbd .ic.r{background:'+C.r+'}.jbd .ic.yr{background:linear-gradient(135deg,'+C.y+' 0 48%,'+C.r+' 52% 100%)}'+
  '.jbd .ball{font-size:calc(var(--u)*26)}.jbd .in{color:'+C.inn+'}.jbd .ot{color:'+C.out+'}'+
  '.jbd .pg{text-align:center;color:'+C.sub+';font-size:calc(var(--u)*18);margin-top:calc(var(--u)*8)}'+
  // 出場選手
  '.jbd .lu{display:grid;grid-template-columns:1fr 1fr;gap:calc(var(--u)*40)}'+
  '.jbd .lu h4{margin:0 0 calc(var(--u)*8);font-size:calc(var(--u)*18);color:'+C.sub+';letter-spacing:.1em;font-family:"Barlow Semi Condensed","Barlow Condensed",sans-serif}'+
  '.jbd .lu .p{display:flex;align-items:center;gap:calc(var(--u)*10);height:calc(var(--u)*40);font-size:calc(var(--u)*23)}'+
  '.jbd .lu .p .ps{width:calc(var(--u)*44);color:'+C.sub+';font-family:"Barlow Semi Condensed","Barlow Condensed",sans-serif;font-size:calc(var(--u)*20)}'+
  '.jbd .lu .p .no{width:calc(var(--u)*40);text-align:right;font-family:"Barlow Semi Condensed","Barlow Condensed",sans-serif;font-size:calc(var(--u)*26)}'+
  '.jbd .lu .p .t{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}'+
  '.jbd .lu .p .ev{display:flex;align-items:center;gap:calc(var(--u)*6);margin-left:auto;flex:none;font-size:calc(var(--u)*18);color:'+C.sub+'}'+
  '.jbd .lu .p .ev .ic{width:calc(var(--u)*13);height:calc(var(--u)*19)}'+
  '.jbd .lu .tn{display:flex;align-items:center;gap:calc(var(--u)*12);font-size:calc(var(--u)*26);margin-bottom:calc(var(--u)*10)}.jbd .lu .tn i{width:calc(var(--u)*10);height:calc(var(--u)*30);box-shadow:inset 0 0 0 1px rgba(128,128,128,.7)}'+
  // 待機・最終結果
  '.jbd .big{text-align:center;padding:calc(var(--u)*40) calc(var(--u)*40) calc(var(--u)*46)}'+
  '.jbd .big .ws{font-family:"Barlow Semi Condensed","Barlow Condensed",sans-serif;font-size:calc(var(--u)*46);letter-spacing:.16em;font-style:italic}'+
  '.jbd .big .wt{margin-top:calc(var(--u)*14);font-size:calc(var(--u)*26);color:'+C.sub+'}'+
  '.jbd .gls{display:flex;padding:calc(var(--u)*14) calc(var(--u)*40) calc(var(--u)*26)}'+
  '.jbd .gls>div{flex:1;min-width:0;font-size:calc(var(--u)*24);color:'+C.sub+';line-height:1.6}.jbd .gls>div.h{text-align:right;padding-right:calc(var(--u)*130)}.jbd .gls>div.a{padding-left:calc(var(--u)*130)}'+
  '.jbd .gls p{margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'+
  // スポンサー（ハーフタイム・試合終了のボードの下。ctx.partners があるときだけ。白い帯にロゴ）
  '.jbd .ptn{display:flex;align-items:center;justify-content:center;gap:calc(var(--u)*34);background:#fff;color:'+C.base+';padding:calc(var(--u)*12) calc(var(--u)*30);border-top:calc(var(--u)*4) solid #D80019}'+
  '.jbd .ptn small{font-family:"Barlow Semi Condensed","Barlow Condensed",sans-serif;font-size:calc(var(--u)*18);letter-spacing:.14em;color:#555}'+
  '.jbd .ptn img{height:calc(var(--u)*56);max-width:calc(var(--u)*260);width:auto;object-fit:contain;display:block}'+
  '@media (prefers-reduced-motion:reduce){.jpg,.jpg.out,.jbd,.jbd.out,.jbx .dim{animation:none}}';
  var st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);
  var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
  var col=function(c){return /^#[0-9a-f]{3,8}$/i.test(c||'')?c:'#6b6f74'};
  var BD={C:C};
  // 表示時間（秒）。ダッシュボード「発信 → 試合の映像」で変える（速報の board）
  BD.DEF={sec:{ko:5,ht:8,sh:5,ft:10,stats:20,events:15,lineups:20,wait:10,ftstats:20,result:15,prematch:10,htmax:780},
    order:{ht:['stats','events','lineups','wait'],ft:['ftstats','events','result']},
    on:{stats:true,events:true,lineups:true,wait:true,ftstats:true,result:true}};
  BD.cfg=function(c){c=c||{};return {sec:Object.assign({},BD.DEF.sec,c.sec||{}),order:{ht:(c.order&&c.order.ht)||BD.DEF.order.ht,ft:(c.order&&c.order.ft)||BD.DEF.order.ft},on:Object.assign({},BD.DEF.on,c.on||{})};};
  BD.NAME={stats:'前半スタッツ',events:'試合経過',lineups:'出場選手',wait:'ハーフタイム待機',ftstats:'最終スタッツ',result:'最終結果',prematch:'試合前情報'};
  // アーカイブのキックオフ前（ctx.pre のときだけ）：試合前情報 → スタメン をくり返す。結果・スタッツは出さない
  BD.PRE=['prematch','lineups'];

  // ---- 速報から、試合の進み（フェーズ）・スコア・前半のスコア・得点者 ----
  var half=function(m){m=String(m||'');var x=m.match(/^(\d+)/);return x&&Number(x[1])<=45?1:2;}; // '45+2' は前半
  BD.phase=function(lv){
    if(!lv)return 'pre';
    var c=lv.clock||{},has=function(p,k){return c[p]&&c[p][k];};
    if(lv.state==='end'||lv.state==='final')return 'FT';
    if(!lv.clock)return lv.period==='ハーフタイム'?'HT':lv.period==='試合終了'?'FT':'live';
    if(has('後半','e')&&!has('延長前半','s'))return 'FT';
    if(has('延長後半','e'))return 'FT';
    if(has('前半','e')&&!has('後半','s'))return 'HT';
    if(has('前半','s'))return 'live';
    return 'pre';
  };
  var scorers=function(lv,side,upto){
    return (lv.goals||[]).filter(function(g){return g.side===side&&(!upto||half(g.minute)<=upto);}).map(function(g){return '⚽ '+esc(g.minute||'')+"' "+esc(g.og?'オウンゴール':g.name)+(g.pk?' (PK)':'');});
  };
  var scoreAt=function(lv,upto){var s={home:0,away:0};(lv.goals||[]).forEach(function(g){if(!upto||half(g.minute)<=upto)s[g.side]++;});return s;};
  var teamRow=function(ctx,sc,cls){var h=ctx.home||{},a=ctx.away||{};return '<div class="'+(cls||'tm')+'"><i class="bar" style="background:'+col(h.color)+'"></i><div class="nm h"><span>'+esc(h.name||h.short)+'</span></div><div class="sc">'+(sc?'<span>'+(sc.home|0)+'</span><i>-</i><span>'+(sc.away|0)+'</span>':'<i>VS</i>')+'</div><div class="nm a"><span>'+esc(a.name||a.short)+'</span></div><i class="bar" style="background:'+col(a.color)+'"></i></div>';};
  var glist=function(L,max){if(L.length<=max)return L.map(function(x){return '<p>'+x+'</p>';}).join('');return L.slice(0,max-1).map(function(x){return '<p>'+x+'</p>';}).join('')+'<p>ほか '+(L.length-max+1)+'</p>';};

  // ---- 進行テロップ ----
  BD.LABEL={ko:'KICK OFF',ht:'HALF TIME',sh:'SECOND HALF',ft:'FULL TIME'};
  BD.progress=function(type,lv,ctx){
    var upto=type==='ht'?1:0,sc=type==='ko'?{home:0,away:0}:scoreAt(lv,upto);
    var g=(type==='ht'||type==='ft')?[scorers(lv,'home',upto),scorers(lv,'away',upto)]:null;
    var h=ctx.home||{},a=ctx.away||{};
    return '<div class="jpg"><div class="hd"><small>'+esc(ctx.comp||'')+'</small><b>'+BD.LABEL[type]+'</b></div>'+
      '<div class="mn"><i class="bar" style="background:'+col(h.color)+'"></i><div class="nm h" style="font-size:calc(var(--u)*'+(Array.from(h.name||'').length>12?28:34)+')"><span>'+esc(h.name||h.short)+'</span></div>'+
      '<div class="sc"><span>'+sc.home+'</span><i>-</i><span>'+sc.away+'</span></div>'+
      '<div class="nm a" style="font-size:calc(var(--u)*'+(Array.from(a.name||'').length>12?28:34)+')"><span>'+esc(a.name||a.short)+'</span></div><i class="bar" style="background:'+col(a.color)+'"></i></div>'+
      (g&&(g[0].length||g[1].length)?'<div class="gl"><div class="h">'+glist(g[0],4)+'</div><div class="a">'+glist(g[1],4)+'</div></div>':'')+'</div>';
  };

  // ---- スタッツ（未計測は出さない。0 は出す）----
  //  公式記録の入力にあるもの：得点・警告・退場（出来事から）、シュート・CK・オフサイド（試合中のスタッツ）
  //  配信担当が入れるもの（bcs）：枠内シュート・ファウル・セーブ・支配率・パス成功率（入れていなければ出さない）
  BD.stats=function(lv,upto){
    var rows=[],S=lv.stats||null,B=lv.bcs||{},show=B.show||{};
    var hk=upto===1?['h1']:['h1','h2'];
    var sum=function(side,k){var t=0,any=false;hk.forEach(function(h){var v=B[h]&&B[h][side]&&B[h][side][k];if(v!=null&&v!==''){any=true;t+=Number(v)||0;}});return any?t:null;};
    var fromS=function(k,side){if(!S||!S[side]||!S[side][k])return null;var a=S[side][k];return upto===1?(a[0]||0):(a[3]||0);};
    var cards=function(side,kind){var n=0;(lv.cards||[]).forEach(function(c){if(c.side!==side)return;if(upto===1&&half(c.minute)>1)return;if(kind==='C'?c.kind==='C':c.kind==='S')n++;});return n;};
    var sc=scoreAt(lv,upto===1?1:0);
    var add=function(k,label,h,a,pct){
      if(h==null&&a==null)return;               // 未計測
      if(show[k]===false)return;                   // 出さないにした
      rows.push({k:k,label:label,h:h==null?0:h,a:a==null?0:a,pct:pct});
    };
    add('goals','得点',sc.home,sc.away);
    var shH=fromS('shots','home'),shA=fromS('shots','away');
    // シュートは「計測した」とき（どちらかが1以上・または出すにした）だけ
    var measured=function(k,h,a){return show[k]===true||(Number(h)||0)+(Number(a)||0)>0;};
    if(measured('shots',shH,shA))add('shots','シュート',shH,shA);
    var onH=sum('home','on'),onA=sum('away','on');
    if(onH!=null||onA!=null){add('on','枠内シュート',onH,onA);if(measured('shots',shH,shA))add('off','枠外シュート',Math.max(0,(shH||0)-(onH||0)),Math.max(0,(shA||0)-(onA||0)));}
    var ckH=fromS('ck','home'),ckA=fromS('ck','away');if(measured('ck',ckH,ckA))add('ck','コーナーキック',ckH,ckA);
    var fH=sum('home','foul'),fA=sum('away','foul');if(fH!=null||fA!=null)add('foul','ファウル',fH,fA);
    var oH=fromS('off','home'),oA=fromS('off','away');if(measured('offside',oH,oA))add('offside','オフサイド',oH,oA);
    add('yellow','警告',cards('home','C'),cards('away','C'));
    add('red','退場',cards('home','S'),cards('away','S'));
    var svH=sum('home','save'),svA=sum('away','save');if(svH!=null||svA!=null)add('save','セーブ',svH,svA);
    var key=upto===1?'ht':'ft',ps=B.poss&&B.poss[key];if(ps!=null&&ps!=='')add('poss','ボール支配率',Number(ps),100-Number(ps),true);
    var pa=B.pass&&B.pass[key];if(pa&&(pa.home!=null&&pa.home!==''||pa.away!=null&&pa.away!==''))add('pass','パス成功率',pa.home===''?null:Number(pa.home),pa.away===''?null:Number(pa.away),true);
    return rows;
  };
  var statsHtml=function(lv,ctx,upto){
    var rows=BD.stats(lv,upto),h=ctx.home||{},a=ctx.away||{};
    return '<div class="bd">'+rows.map(function(r){
      var t=r.h+r.a,zero=t===0,ph=zero?0:r.h/t*100,pa=zero?0:r.a/t*100,u=r.pct?'%':'';
      return '<div class="sr"><span class="v h'+(r.h<r.a?' lo':'')+'">'+r.h+u+'</span><div class="c"><span class="lb">'+esc(r.label)+'</span><div class="bars'+(zero?' zero':'')+'"><span class="h">'+(zero?'':'<i style="width:'+ph.toFixed(1)+'%;background:'+col(h.color)+'"></i>')+'</span><span class="a">'+(zero?'':'<i style="width:'+pa.toFixed(1)+'%;background:'+col(a.color)+'"></i>')+'</span></div></div><span class="v a'+(r.a<r.h?' lo':'')+'">'+r.a+u+'</span></div>';
    }).join('')+'</div>';
  };
  // ---- 試合経過（時系列。ホームは左・アウェイは右・時間は中央）----
  var mnum=function(m){m=String(m||'');if(m==='HT')return 45.5;var x=m.match(/^(\d+)(?:\+(\d+))?/);return x?Number(x[1])+(x[2]?Number(x[2])/100:0):999;};
  BD.events=function(lv){
    var ev=[],cs=lv.cards||[];
    (lv.goals||[]).forEach(function(g){ev.push({side:g.side,m:g.minute,html:'<span class="ball">⚽</span>'+(g.og?'':'<span class="no">'+esc(g.no||'')+'</span>')+'<span class="t">'+esc(g.og?'オウンゴール':g.name)+(g.pk?' <small>PK</small>':'')+'</span>'});});
    cs.forEach(function(c){
      if(c.kind==='C'&&cs.some(function(x){return x.kind==='S'&&x.mark==='S7'&&x.name===c.name&&x.minute===c.minute;}))return;
      var ic=c.kind==='C'?'y':c.mark==='S7'?'yr':'r';
      ev.push({side:c.side,m:c.minute,html:'<i class="ic '+ic+'"></i><span class="no">'+esc(c.no||'')+'</span><span class="t">'+esc(c.name)+'</span>'});
    });
    (lv.subs||[]).forEach(function(x){ev.push({side:x.side,m:x.minute,html:'<span class="in">↑</span><span class="no">'+esc(x.inNo||'')+'</span><span class="t">'+esc(x.in)+'</span><span class="ot">↓</span><span class="no">'+esc(x.outNo||'')+'</span><span class="t">'+esc(x.out)+'</span>'});});
    ev.sort(function(a,b){return mnum(a.m)-mnum(b.m);});
    return ev;
  };
  var PER=10;
  var eventsHtml=function(ev,page){
    var L=ev.slice(page*PER,page*PER+PER),pages=Math.ceil(ev.length/PER);
    return '<div class="bd">'+L.map(function(e){return '<div class="er"><div class="s h">'+(e.side==='home'?e.html:'')+'</div><span class="m">'+esc(e.m==='HT'?'HT':e.m+"'")+'</span><div class="s a">'+(e.side==='away'?e.html:'')+'</div></div>';}).join('')+(pages>1?'<div class="pg">'+(page+1)+' / '+pages+'</div>':'')+'</div>';
  };
  // ---- 出場選手（フォーメーションの登録はないので、位置ごとの一覧。推測しない）----
  var luHtml=function(lv,ctx){
    var L=lv.lineups;if(!L)return '';
    var side=function(sd){
      var T=(sd==='home'?ctx.home:ctx.away)||{},X=L[sd]||{starters:[],bench:[]};
      var row=function(p){var ev='';for(var i=0;i<(p.goals|0);i++)ev+='<span class="ball" style="font-size:calc(var(--u)*18)">⚽</span>';(p.cards||[]).forEach(function(c){ev+='<i class="ic '+(c==='C'?'y':'r')+'"></i>';});if(p.out)ev+='<span class="ot">↓'+esc(p.out)+(p.out==='HT'?'':"'")+'</span>';if(p.in)ev+='<span class="in">↑'+esc(p.in)+(p.in==='HT'?'':"'")+'</span>';
        return '<div class="p"><span class="ps">'+esc(p.pos||'')+'</span><span class="no">'+esc(p.no||'')+'</span><span class="t">'+esc(p.name)+'</span><span class="ev">'+ev+'</span></div>';};
      var played=X.bench.filter(function(p){return p.in;});
      return '<div><div class="tn"><i style="background:'+col(T.color)+'"></i>'+esc(T.name||T.short)+'</div><h4>STARTING XI</h4>'+X.starters.map(row).join('')+(played.length?'<h4 style="margin-top:calc(var(--u)*12)">SUBSTITUTES</h4>'+played.map(row).join(''):'')+'</div>';
    };
    return '<div class="bd"><div class="lu">'+side('home')+side('away')+'</div></div>';
  };
  // ---- ボード（ハーフタイム・試合終了）----
  BD.TITLE={stats:'HALF TIME STATS',events:'MATCH EVENTS',lineups:'LINE-UPS',wait:'HALF TIME',ftstats:'FULL TIME STATS',result:'FULL TIME',prematch:'MATCH INFO'};
  // 出せるか（データがない画面は飛ばす）
  BD.ready=function(key,lv){
    if(key==='stats'||key==='ftstats')return BD.stats(lv,key==='stats'?1:0).length>1; // 得点のほかに1つ以上
    if(key==='events')return BD.events(lv).length>0;
    if(key==='lineups')return !!(lv.lineups&&(lv.lineups.home.starters.length||lv.lineups.away.starters.length));
    return true;
  };
  BD.board=function(key,lv,ctx,page){
    var pre=BD.phase(lv)==='pre';
    var ht=key==='stats'||key==='wait'||(key==='events'||key==='lineups')&&BD.phase(lv)==='HT';
    var sc=pre?null:ht?scoreAt(lv,1):scoreAt(lv,0),bc=lv.bc||{},bo=bc.board||{};
    var head='<div class="tt"><small>'+esc(ctx.comp||'')+'</small>'+(pre&&key==='lineups'?'STARTING XI':BD.TITLE[key])+'</div>'+teamRow(ctx,sc);
    var body='';
    if(key==='stats'||key==='ftstats')body=statsHtml(lv,ctx,key==='stats'?1:0);
    else if(key==='events')body=eventsHtml(BD.events(lv),page||0);
    else if(key==='lineups')body=luHtml(lv,ctx);
    else if(key==='wait')body='<div class="big"><div class="ws">SECOND HALF COMING UP</div>'+(/^\d{1,2}:\d{2}$/.test(bo.restart||'')?'<div class="wt">後半開始予定 '+esc(bo.restart)+'</div>':'')+'</div>';
    else if(key==='prematch'){var f=ctx.info||{};body='<div class="big"><div class="ws">'+(f.kickoff?'KICK OFF '+esc(f.kickoff):'KICK OFF')+'</div>'+
      [[f.date,f.round].filter(Boolean).join('　'),f.venue].filter(Boolean).map(function(x){return '<div class="wt">'+esc(x)+'</div>';}).join('')+'</div>';}
    else if(key==='result'){var g=[scorers(lv,'home'),scorers(lv,'away')];body=(g[0].length||g[1].length)?'<div class="gls"><div class="h">'+glist(g[0],6)+'</div><div class="a">'+glist(g[1],6)+'</div></div>':'<div class="big"><div class="wt">'+esc(ctx.comp||'')+'</div></div>';}
    // スポンサーの帯（配信の重ね overlay.html が ctx.partners を渡したときだけ。ないときは何も足さない）
    var ptn='';
    try{var PS=(ctx.partners&&ctx.partners[BD.phase(lv)==='HT'?'ht':'ft'])||[];if(PS.length)ptn='<div class="ptn"><small>PRESENTED BY</small>'+PS.slice(0,3).map(function(x){return '<img src="'+esc(x.src)+'" alt="'+esc(x.name||'')+'">';}).join('')+'</div>';}catch(e){ptn='';}
    return '<div class="jbd">'+head+body+ptn+'</div>';
  };

  /* ---- 動かす係 ----
   *  bc.board（公式記録の入力の「📺 配信」）：{ auto:true/false, pin:'stats'… , step:{d:1|-1, at}, hide:true/false, dim:true/false, restart:'15:10' }
   */
  BD.player=function(box,opt){
    opt=opt||{};
    var P={},phase=null,pg=null,pgT=0,cur=null,curKey='',idx=0,slotEnd=0,page=0,pages=1,lastStep=0,lastCtx=null,lastLv=null;
    var B=typeof box==='function'?box:function(){return box;};
    var root=function(){var b=B();if(!b)return null;var r=b.querySelector(':scope>.jbx');if(!r){r=document.createElement('div');r.className='jbx';b.appendChild(r);}return r;};
    var clearPg=function(){if(pg){var el=pg;pg=null;el.classList.add('out');setTimeout(function(){el.remove();},400);}};
    var clearBoard=function(){if(cur){var el=cur;cur=null;curKey='';el.classList.add('out');setTimeout(function(){el.remove();},300);}var r=root();if(r){var d=r.querySelector('.dim');if(d)d.remove();}};
    P.showProgress=function(type,lv,ctx){
      var r=root();if(!r)return;clearBoard();if(pg)pg.remove();
      var w=document.createElement('div');w.innerHTML=BD.progress(type,lv,ctx);pg=w.firstChild;r.appendChild(pg);
      pgT=Date.now()+BD.cfg(ctx.cfg).sec[type]*1000;
    };
    var list=function(ph,lv,cfg){return (cfg.order[ph==='HT'?'ht':'ft']||[]).filter(function(k){return cfg.on[k]!==false&&BD.ready(k,lv);});};
    var showBoard=function(key,lv,ctx,pageNo){
      var r=root();if(!r)return;
      var html=BD.board(key,lv,ctx,pageNo);
      if(cur&&curKey===key&&cur._p===pageNo){if(cur._h!==html){var w0=document.createElement('div');w0.innerHTML=html;var n=w0.firstChild;n.style.animation='none';cur.replaceWith(n);cur=n;cur._h=html;cur._p=pageNo;}return;}
      if(cur)cur.remove();
      var bo=(lv.bc&&lv.bc.board)||{};
      var d=r.querySelector('.dim');if(bo.dim&&!d){d=document.createElement('div');d.className='dim';r.insertBefore(d,r.firstChild);}else if(!bo.dim&&d)d.remove();
      var w=document.createElement('div');w.innerHTML=html;cur=w.firstChild;cur._h=html;cur._p=pageNo;r.appendChild(cur);curKey=key;
    };
    // 250ms ごと。戻り値 { board:出ているか, hideBug:スコアバグを隠すか }
    P.tick=function(lv,ctx){
      lastLv=lv;lastCtx=ctx;
      if(ctx&&ctx.off){clearPg();clearBoard();phase=null;return {board:false,hideBug:true};} // 何も出さない（録画を見ている など）
      var cfg=BD.cfg(ctx.cfg),now=Date.now(),bc=(lv&&lv.bc)||{},bo=bc.board||{};
      if(bc.stop){clearPg();clearBoard();return {board:false,hideBug:true};}       // 緊急停止
      var ph=BD.phase(lv),tnow=ctx.now||now;
      // 最初に見たのが、前半・後半を開始した直後（90秒以内）なら、KICK OFF・SECOND HALF を出す（キックオフのあとに開いた人にも）
      if(phase===null&&ph==='live'&&lv&&lv.clock){
        var c0=lv.clock,just=function(p){return c0[p]&&Number(c0[p].s)>1e12&&!c0[p].e&&tnow-Number(c0[p].s)<90000;};
        if(just('後半'))P.showProgress('sh',lv,ctx);else if(just('前半')&&!c0['後半'])P.showProgress('ko',lv,ctx);
      }
      if(phase!==null&&ph!==phase){
        // フェーズが変わった：進行テロップ。ハーフタイム・試合終了に入ったら、待っているイベントテロップを捨てる（記録は消さない）
        var t=ph==='live'?(phase==='HT'?'sh':'ko'):ph==='HT'?'ht':ph==='FT'?'ft':null;
        if(ph==='HT'||ph==='FT'){if(opt.onBreak)opt.onBreak(ph);}
        if(t){P.showProgress(t,lv,ctx);idx=0;slotEnd=0;page=0;}
        if(ph==='live'){clearBoard();}
      }
      phase=ph;
      if(lv&&pg&&now>pgT)clearPg();
      if(pg)return {board:false,hideBug:false};                                    // 進行テロップが出ているあいだは、ボードは出さない
      // ハーフタイムのグラフィックは、前半終了から13分（sec.htmax）で消す（後半が始まらなくても。あとはスコアバグの HT だけ）
      if(ph==='HT'&&lv){var e1=lv.clock&&lv.clock['前半']&&Number(lv.clock['前半'].e),since=ctx.htMs!=null?ctx.htMs:(e1>1e12?tnow-e1:null);
        if(since!=null&&since>cfg.sec.htmax*1000){clearBoard();return {board:false,hideBug:false};}}
      var pre=ph==='pre'&&lv&&ctx.pre; // アーカイブのキックオフ前
      if((ph!=='HT'&&ph!=='FT'&&!pre)||!lv||bo.hide){clearBoard();return {board:false,hideBug:false};}
      var L=pre?BD.PRE.filter(function(k){return BD.ready(k,lv);}):list(ph,lv,cfg);if(!L.length){clearBoard();return {board:false,hideBug:false};}
      // 固定（pin）
      if(bo.pin&&L.indexOf(bo.pin)>=0){idx=L.indexOf(bo.pin);}
      // 前へ・次へ
      if(bo.step&&bo.step.at>lastStep){if(lastStep){idx=(idx+(bo.step.d<0?-1:1)+L.length)%L.length;slotEnd=0;page=0;}lastStep=bo.step.at;}
      if(idx>=L.length)idx=0;
      var key=L[idx];
      if(key==='events'){pages=Math.max(1,Math.ceil(BD.events(lv).length/PER));}else pages=1;
      if(!slotEnd)slotEnd=now+cfg.sec[key]*1000/pages;
      var auto=bo.auto!==false&&!bo.pin;
      if(now>slotEnd){
        if(pages>1&&page<pages-1){page++;slotEnd=now+cfg.sec[key]*1000/pages;}
        else if(auto){idx=(idx+1)%L.length;page=0;slotEnd=0;key=L[idx];}
        else slotEnd=now+cfg.sec[key]*1000;
      }
      if(key!=='events')page=0;
      showBoard(key,lv,ctx,page);
      return {board:true,hideBug:true};
    };
    P.current=function(){return curKey;};
    return P;
  };
  window.JUFA_BD=BD;
})();
