/* JUFA HOKKAIDO Visual Identity System（v2.0）：色・大学カラー・グラフィック（G01〜G04）を1か所で作る
 *  ホームページ・ガイドライン・Graphic Lab・SNS画像・配信グラフィックで同じものを使う（SVG の文字列を返すので、どこにでも貼れる）
 *
 *  JUFA_BRAND.svg({
 *    variant:'signature'|'edge'|'stripe'|'flow',   // G01 NORTH SIGNATURE / G02 NORTH EDGE / G03 NORTH STRIPE / G04 NORTH FLOW
 *    theme:'black'|'white'|'club'|'versus',
 *    team:{name,primary,secondary,shade} または チームの名前, opponent:（VERSUS の相手。team と同じ形）,
 *    texture:'flat'|'gradient'|'grunge', intensity:0〜100（装飾の大きさ・濃さ。50 が標準）,
 *    width:1920, height:1080, position:'right'|'left'（装飾を置く側）, text:null|{kicker,title,sub}|'sample', parts:false（true で背景なし）, only:'br'（左上の形を置かない）
 *  }) → SVG の文字列
 *  JUFA_BRAND.teams() → Promise<[チーム]>（ホームページのチーム紹介の色。なければ下の暫定色。濃色は計算）
 *  JUFA_BRAND.layout(width,height) → { k, ax, safe }（その大きさでの装飾の縮尺と、文字を置ける場所）
 *  色の考え方：大学の色はチーム紹介（チームマスター）の「チームカラー」「サブカラー」を先に使う。大学名やチームIDはここに書かない
 */
(function(){
  'use strict';
  var B={version:'2.0'};

  // ── 1. 連盟の色（tokens.css と同じ値） ──
  B.colors={
    black:'#000000',white:'#FFFFFF',red:'#D80019',          // 基本：JUFA BLACK / JUFA WHITE / NORTH RED
    carbon:'#171717',graphite:'#333333',silver:'#BFC3C8',snow:'#F4F5F7', // 補助
    redShade:'#58000B'
  };
  B.JUFA={id:'JUFA',name:'JUFA HOKKAIDO',short:'JUFA',primary:B.colors.red,secondary:B.colors.white,shade:B.colors.redShade};

  // ── 2. 色の計算 ──
  var hex=function(c){c=String(c||'').trim();if(!/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(c))return null;if(c.length===4)c='#'+c[1]+c[1]+c[2]+c[2]+c[3]+c[3];return c.toUpperCase();};
  var rgb=function(c){c=hex(c)||'#000000';return [1,3,5].map(function(i){return parseInt(c.slice(i,i+2),16);});};
  var toHex=function(a){return '#'+a.map(function(v){v=Math.max(0,Math.min(255,Math.round(v)));return ('0'+v.toString(16)).slice(-2);}).join('').toUpperCase();};
  B.hex=hex;
  B.mix=function(a,b,t){var x=rgb(a),y=rgb(b);return toHex([0,1,2].map(function(i){return x[i]+(y[i]-x[i])*t;}));};
  // 明るさ（WCAG の相対輝度）とコントラスト比
  B.lum=function(c){return rgb(c).map(function(v){v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4);}).reduce(function(s,v,i){return s+v*[.2126,.7152,.0722][i];},0);};
  B.contrast=function(a,b){var x=B.lum(a),y=B.lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
  // その色の上に置く文字の色（白か黒の、読みやすいほう）
  B.ink=function(c){return B.contrast(c,'#FFFFFF')>=B.contrast(c,'#000000')?'#FFFFFF':'#000000';};
  // 濃色（Shade）：同じ色相のまま暗く。明るい色ほど強く暗くする
  B.shade=function(c){var L=B.lum(c);return B.mix(c,'#000000',L>.5?.62:L>.2?.6:.55);};
  var nearWhite=function(c){return !hex(c)||B.lum(c)>.88;};

  // ── 3. 大学カラー ──
  // 暫定色（指示書の表）。チーム紹介に色が入っている大学は、そちらを使う。濃色（Shade）は、ここにあればこれを使う
  B.PROVISIONAL={
    '札幌大学':['#7839B5','#FFFFFF','#29103F'],'星槎道都大学':['#42BDEB','#FFFFFF','#084B70'],'札幌大谷大学':['#D71932','#FFD500','#780B16'],
    '東海大学札幌':['#175DC9','#FFFFFF','#071F50'],'北翔大学':['#16904E','#C92132','#053C22'],'北海道教育大学札幌校':['#90949B','#FFFFFF','#34363C'],
    '北海道教育大学旭川校':['#EC2939','#FFFFFF','#770811'],'北海道文教大学':['#2457AC','#80243C','#142643'],'北星学園大学':['#E9BC00','#FFFFFF','#705800'],
    '北海道医療大学':['#9CA3AC','#FFFFFF','#363B42']
  };
  var norm=function(s){return String(s||'').replace(/[\s　]/g,'').replace(/(体育会|校舎)$/,'');};
  var provFor=function(){for(var i=0;i<arguments.length;i++){var n=norm(arguments[i]);if(!n)continue;for(var k in B.PROVISIONAL)if(norm(k)===n||n.indexOf(norm(k))===0||norm(k).indexOf(n)===0)return B.PROVISIONAL[k];}return null;};
  // チーム（ホームページのデータの形）→ ブランドのチーム
  B.team=function(t){
    if(!t)return B.JUFA;
    if(typeof t==='string'){var c=B._cache&&B._cache.filter(function(x){return x.name===t||x.short===t||x.id===t;})[0];if(c)return c;if(t===B.JUFA.name||t==='JUFA')return B.JUFA;var pv=provFor(t);return pv?{id:t,name:t,short:t,primary:pv[0],secondary:pv[1],shade:pv[2]}:B.JUFA;}
    if(t.primary)return {id:t.id||t.name,name:t.name||'',short:t.short||t.name||'',univ:t.univ||'',primary:hex(t.primary)||B.colors.red,secondary:hex(t.secondary)||'#FFFFFF',shade:hex(t.shade)||B.shade(t.primary),emblem:t.emblem||'',emblemDark:t.emblemDark||''};
    var tm=t.team||t,p=t.profile||{},pv=provFor(tm.univ,tm.name);
    // チームカラーが白に近い大学（白が主の色）は、サブカラー → 暫定色 → グラファイトの順に、帯や地に使える色を選ぶ
    var mc=hex(p.color),c2=hex(p.color2)&&!nearWhite(p.color2)?hex(p.color2):null,pri,sec;
    if(mc&&!nearWhite(mc)){pri=mc;sec=c2||'#FFFFFF';}
    else if(mc&&c2){pri=c2;sec='#FFFFFF';}
    else if(pv){pri=pv[0];sec=pv[1];}
    else{pri=B.colors.graphite;sec='#FFFFFF';}
    var sh=pv&&pri===pv[0]?pv[2]:B.shade(pri);
    return {id:tm.id||tm.name,name:tm.name||tm.univ||'',short:tm.short||tm.name||'',univ:tm.univ||tm.name||'',primary:pri,secondary:sec,shade:sh,emblem:p.emblem||'',emblemDark:p.emblemDark||'',fromMaster:!!mc&&pri===mc};
  };
  // 今年のリーグ戦（1部〜3部）のチーム紹介から、大学ごとに1つ（data の場所は、置くページから見た results/data/）
  B.teams=function(base){
    base=base||B.dataBase||'../../results/data/';
    if(B._cachePromise)return B._cachePromise;
    var y=new Date().getFullYear(),years=[y+1,y,y-1],comps=['L1','L2','L3'];
    var get=function(f){return fetch(base+f,{cache:'no-cache'}).then(function(r){return r.ok?r.json():null;}).catch(function(){return null;});};
    B._cachePromise=(function tryYear(i){
      if(i>=years.length)return Promise.resolve([]);
      return Promise.all(comps.map(function(c){return get(years[i]+'-'+c+'-roster.json');})).then(function(rs){
        var ts=[];rs.forEach(function(r){((r&&r.teams)||[]).forEach(function(t){if(t.hidden!==true)ts.push(t);});});
        if(!ts.length)return tryYear(i+1);
        var seen={},out=[];ts.forEach(function(t){var bt=B.team(t),k=norm(bt.univ||bt.name);if(seen[k])return;seen[k]=1;out.push(bt);});
        return out;
      });
    })(0).then(function(list){B._cache=list;return list;});
    return B._cachePromise;
  };

  // ── 4. 大きさに合わせた置き方 ──
  // 装飾は 1920×1080 で作った形を、四隅に寄せて縮尺 k で置く（引き伸ばさない）。縦長・正方形では k を小さくして、文字の場所を空ける
  B.layout=function(W,H,intensity){
    var s=.8+(intensity==null?50:intensity)/250; // 0→0.8倍・50→1倍・100→1.2倍
    var k=Math.min(W/1920*1.32,H/1080)*s;
    if(W/H>=1.5)k=Math.min(W/1920,H/1080)*s;
    var portrait=H>W*1.15,pad=Math.round(Math.min(W,H)*.075),r=W/H;
    // 文字を置ける場所（装飾の反対側）。横長・正方形は左下、縦長は真ん中より上（左上・右下の装飾の間）
    var safe=portrait?{x:pad,y:H*.24,w:W-pad*2,h:H*.34,v:'top'}:r<1.25?{x:pad,y:H*.42,w:W*.6,h:H*.5,v:'bottom'}:{x:pad,y:H*.45,w:W*.56,h:H*.5,v:'bottom'};
    return {k:k,portrait:portrait,pad:pad,safe:safe};
  };

  // ── 5. グラフィックの形（1920×1080 の座標。tl＝左上に寄せる・br＝右下に寄せる） ──
  //  色の名前：S＝サブ（白・黒など）・P＝メイン・D＝濃色・A＝アクセント（濃色→メインのグラデーション）
  //  斜めの線はすべて約60°（tan60°≒1.732）。ロゴの J・U の曲線、A の斜辺、右下の斜線から作った形
  var SH={
    signature:{label:'G01 NORTH SIGNATURE',use:'連盟公式ページ・公式発表・メインビジュアル',
      tl:[['M0 0H230V135Q230 300 65 300H0V210H65Q140 210 140 135V0Z','S']],
      br:[['M1050 1080L1673.5 0H1920V1080Z','D',.48],['M1390 1080L1920 162V1080Z','A'],
          ['M1530 1080L1920 404.5V454.5L1559 1080Z','S'],['M1630 1080L1920 577.7V627.7L1659 1080Z','S'],['M1730 1080L1920 750.9V800.9L1759 1080Z','S']]},
    edge:{label:'G02 NORTH EDGE',use:'試合告知・対戦カード・トップページ・大会紹介',
      tl:[['M0 0H510L0 883.3Z','D',.48],['M0 0H205L0 355Z','P']],
      br:[['M1220 1080L1843.5 0H1920V330L1487 1080Z','S'],['M1480 1080L1920 318V700L1700 1080Z','A'],['M1740 1080L1920 768V835L1778 1080Z','S']]},
    stripe:{label:'G03 NORTH STRIPE',use:'試合結果・順位表・ランキング・スコア表示',
      tl:[['M0 0H350L0 606.2Z','D',.45],['M0 0H112L0 194Z','P']],
      br:[['M1040 1080L1920 -444.2V-305.6L1120 1080Z','A'],['M1190 1080L1920 -184.4V-45.8L1270 1080Z','A'],['M1340 1080L1920 75.4V214L1420 1080Z','A'],
          ['M1490 1080L1920 335.2V473.8L1570 1080Z','A'],['M1640 1080L1920 595V733.6L1720 1080Z','A'],['M1790 1080L1920 854.8V993.4L1870 1080Z','S',.9]]},
    flow:{label:'G04 NORTH FLOW',use:'大学紹介・選手紹介・連盟活動・インタビュー',
      tl:[['M0 0H160V260Q160 410 310 410H440V500H310Q70 500 70 260V0Z','P'],['M0 0H40V250Q40 540 330 540H440V550H330Q30 550 30 250V0Z','S',.65]],
      br:[['M1920 0H1810V540Q1810 850 1500 850H1120V960H1500Q1920 960 1920 540Z','A'],['M1920 540V620Q1920 1020 1520 1020H1170V1080H1520Q1920 1080 1920 680Z','S']]}
  };
  B.SHAPES=SH;
  B.VARIANTS=['signature','edge','stripe','flow'];
  B.THEMES=['black','white','club','versus'];
  B.TEXTURES=['flat','gradient','grunge'];

  // ── 6. 背景モードごとの色の役割 ──
  B.palette=function(theme,t){
    t=B.team(t);var P=t.primary,S=t.secondary,D=t.shade;
    if(theme==='white'){
      // 白地：サブが白のときは黒に。メインが明るすぎる色（黄など）は、濃色を主に使う
      var s2=nearWhite(S)?B.colors.black:S;
      return {bg:B.colors.white,bg2:B.colors.snow,ink:B.colors.black,sub:'#555555',S:s2,P:B.lum(P)>.55?D:P,D:B.mix(P,'#FFFFFF',.55),A1:D,A2:P,dOp:.55};
    }
    if(theme==='club'){
      return {bg:P,bg2:D,ink:B.ink(P),sub:B.ink(P)==='#FFFFFF'?'rgba(255,255,255,.75)':'rgba(0,0,0,.7)',S:B.ink(P)==='#FFFFFF'?(nearWhite(S)?'#FFFFFF':S):'#000000',P:B.mix(P,'#FFFFFF',.22),D:'#000000',A1:D,A2:B.mix(P,'#FFFFFF',.3),dOp:.28};
    }
    // black（標準）
    var s1=B.lum(S)<.08?B.colors.white:S;
    return {bg:B.colors.black,bg2:B.colors.carbon,ink:B.colors.white,sub:'rgba(255,255,255,.7)',S:s1,P:B.lum(P)<.03?B.colors.silver:P,D:D,A1:D,A2:P,dOp:.48};
  };

  // ── 7. SVG を作る ──
  var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});};
  var uid=0;
  B.svg=function(o){
    o=o||{};
    var W=+o.width||1920,H=+o.height||1080,v=SH[o.variant]?o.variant:'signature',th=B.THEMES.indexOf(o.theme)>=0?o.theme:'black',tx=B.TEXTURES.indexOf(o.texture)>=0?o.texture:'flat';
    var t=B.team(o.team),op=o.opponent?B.team(o.opponent):null,I=o.intensity==null?50:+o.intensity,L=B.layout(W,H,I),k=L.k,id='jb'+(++uid);
    var mirror=o.position==='left';
    var defs=[],body=[];
    // 色の役割
    var C=th==='versus'?B.palette('black',t):B.palette(th,t);
    var fillOf=function(role,pc,alpha){
      var c=role==='S'?pc.S:role==='P'?pc.P:role==='D'?pc.D:null;
      if(role==='A')return tx==='flat'?'fill="'+pc.A2+'"':'fill="url(#'+pc.id+'a)"';
      return 'fill="'+c+'"'+(alpha!=null?' fill-opacity="'+(role==='D'?pc.dOp:alpha)+'"':'');
    };
    // 装飾の濃さ：intensity が低いと、メイン以外を少し薄く
    var fade=I<35?.75:1;
    var group=function(list,anchor,pc,flipX){
      // 右下の形は、右下の角に合わせる。左右反転（position:left・VERSUS の相手側）にも対応
      var gx=anchor==='br'?W-1920*k:0,gy=anchor==='br'?H-1080*k:0,tr='translate('+gx.toFixed(1)+' '+gy.toFixed(1)+') scale('+k.toFixed(4)+')';
      if(flipX)tr='translate('+W+' 0) scale(-1 1) '+tr;
      return '<g transform="'+tr+'"'+(tx==='grunge'?' filter="url(#'+id+'r)"':'')+'>'+list.map(function(s){var a=s[2]!=null?s[2]:null;var f=fillOf(s[1],pc,a);if(s[1]!=='P'&&s[1]!=='A'&&fade<1)f+=' opacity="'+fade+'"';return '<path d="'+s[0]+'" '+f+'/>';}).join('')+'</g>';
    };
    var grad=function(pc){defs.push('<linearGradient id="'+pc.id+'a" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="'+pc.A1+'"/><stop offset=".75" stop-color="'+pc.A2+'"/></linearGradient>');};
    C.id=id+'h';grad(C);
    // 質感：グランジ（端を荒らす＋細かいかすれ）。画像を使わず SVG のフィルターだけで作る
    if(tx==='grunge'){
      defs.push('<filter id="'+id+'r" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="3" seed="7" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="'+(14*k).toFixed(1)+'" xChannelSelector="R" yChannelSelector="G" result="d"/>'+
        '<feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="3" result="g"/><feColorMatrix in="g" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.6 1.95" result="m"/><feComposite in="d" in2="m" operator="in"/></filter>');
      defs.push('<filter id="'+id+'n"><feTurbulence type="fractalNoise" baseFrequency=".75" numOctaves="2" seed="11"/><feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .9 -.48"/></filter>');
    }
    // 背景
    if(!o.parts){
      if(th==='versus'){
        // VERSUS：左がホーム・右がアウェイ。中央を60°の線で分ける（真ん中にスコア・VS を置く場所）
        var a=t,b=op||B.JUFA,cx=W/2,dx=H/(2*Math.tan(Math.PI/3));
        var ga=B.palette('club',a),gb=B.palette('club',b);
        if(tx==='flat'){body.push('<rect width="'+W+'" height="'+H+'" fill="'+a.primary+'"/>');}
        else{defs.push('<linearGradient id="'+id+'va" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="'+a.primary+'"/><stop offset="1" stop-color="'+a.shade+'"/></linearGradient><linearGradient id="'+id+'vb" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="'+b.primary+'"/><stop offset="1" stop-color="'+b.shade+'"/></linearGradient>');
          body.push('<rect width="'+W+'" height="'+H+'" fill="url(#'+id+'va)"/>');}
        body.push('<path d="M'+(cx+dx).toFixed(1)+' 0H'+W+'V'+H+'H'+(cx-dx).toFixed(1)+'Z" fill="'+(tx==='flat'?b.primary:'url(#'+id+'vb)')+'"/>');
        // 境目の白い線（細）と、両側の斜線
        var lw=Math.max(4,10*k);
        body.push('<path d="M'+(cx+dx).toFixed(1)+' 0L'+(cx-dx).toFixed(1)+' '+H+'" stroke="#FFFFFF" stroke-width="'+lw.toFixed(1)+'"/>');
        ga.id=id+'va2';grad(ga);gb.id=id+'vb2';grad(gb);
        var stripes=function(pc,flip){return group(SH.signature.br.slice(2),'br',pc,flip);};
        body.push(stripes({S:ga.S,P:ga.P,D:ga.D,A1:ga.A1,A2:ga.A2,dOp:.3,id:ga.id},true));
        body.push(stripes({S:gb.S,P:gb.P,D:gb.D,A1:gb.A1,A2:gb.A2,dOp:.3,id:gb.id},false));
        if(tx==='gradient')body.push('<rect width="'+W+'" height="'+H+'" fill="url(#'+id+'vg)"/>'),defs.push('<radialGradient id="'+id+'vg" cx=".5" cy=".5" r=".6"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></radialGradient>');
      }else{
        if(th==='club'&&tx!=='flat'){defs.push('<linearGradient id="'+id+'bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="'+t.primary+'"/><stop offset="1" stop-color="'+t.shade+'"/></linearGradient>');body.push('<rect width="'+W+'" height="'+H+'" fill="url(#'+id+'bg)"/>');}
        else body.push('<rect width="'+W+'" height="'+H+'" fill="'+C.bg+'"/>');
        // グラデーション：装飾の側に、メインの色のほのかな光（黒地）・紙の陰影（白地）
        if(tx==='gradient'&&th!=='club'){defs.push('<radialGradient id="'+id+'gl" cx="'+(mirror?.15:.85)+'" cy=".85" r=".75"><stop offset="0" stop-color="'+(th==='white'?t.primary:t.primary)+'" stop-opacity="'+(th==='white'?.10:.32)+'"/><stop offset="1" stop-color="'+C.bg+'" stop-opacity="0"/></radialGradient>');body.push('<rect width="'+W+'" height="'+H+'" fill="url(#'+id+'gl)"/>');}
      }
    }
    if(th!=='versus'){
      var sh=SH[v];
      if(o.only!=='br')body.push(group(sh.tl,'tl',C,mirror)); // only:'br' … 左上の形を置かない（左上に見出しがある箱）
      body.push(group(sh.br,'br',C,mirror));
    }
    if(tx==='grunge'&&!o.parts)body.push('<rect width="'+W+'" height="'+H+'" filter="url(#'+id+'n)" opacity="'+(th==='white'?.35:.22)+'"'+(th==='white'?' style="mix-blend-mode:multiply"':'')+'/>');
    // 見本の文字
    if(o.text)body.push(B.textSvg(o.text,{W:W,H:H,L:L,C:C,theme:th,team:t,opponent:op,mirror:mirror}));
    return '<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(SH[v].label+' / '+th.toUpperCase()+' / '+t.name)+'">'+(defs.length?'<defs>'+defs.join('')+'</defs>':'')+body.join('')+'</svg>';
  };

  // 見本の文字（大型の英字見出し＋日本語）。VERSUS は大学名と VS
  B.FONT={en:"'Barlow Condensed','Arial Narrow',sans-serif",enBody:"'Barlow',sans-serif",ja:"'Noto Sans JP',sans-serif"};
  B.textSvg=function(tx,g){
    if(tx==='sample')tx={kicker:'JUFA HOKKAIDO',title:'RISE FROM NORTH.',sub:'北から、未来を切り拓く。'};
    var W=g.W,H=g.H,L=g.L,s=L.safe,F=B.FONT;
    if(g.theme==='versus'){
      var a=g.team,b=g.opponent||B.JUFA,fs=Math.min(W,H)*.075,vs=Math.min(W,H)*.16;
      // 縦長は上（ホーム）・下（アウェイ）に、横長・正方形は左右に
      var vert=H>W*1.15;
      var name=function(t,x,y){return '<text x="'+x+'" y="'+(y+fs*.35)+'" text-anchor="middle" font-family="'+esc(F.ja)+'" font-weight="900" font-size="'+fs.toFixed(1)+'" fill="'+B.ink(t.primary)+'">'+esc(t.short||t.name)+'</text>';};
      return '<g>'+(vert?name(a,W/2,H*.3)+name(b,W/2,H*.7):name(a,W*.25,H/2)+name(b,W*.75,H/2))+'<text x="'+(W/2)+'" y="'+(H/2+vs*.34)+'" text-anchor="middle" font-family="'+esc(F.en)+'" font-weight="800" font-style="italic" font-size="'+vs.toFixed(1)+'" fill="#FFFFFF" stroke="rgba(0,0,0,.25)" stroke-width="'+(vs*.02).toFixed(1)+'">'+esc(tx.title&&tx.title!=='RISE FROM NORTH.'?tx.title:'VS')+'</text></g>';
    }
    var ink=g.C.ink,red=g.theme==='club'?ink:B.colors.red;
    var tsz=Math.min(s.w/((tx.title||'').length*.42+.3),s.h*.4),ksz=Math.max(tsz*.24,13),ssz=tsz*.3;
    var x=g.mirror?W-s.x:s.x,anc=g.mirror?'end':'start',block=ksz*1.4+tsz*.98+ssz*1.7;
    // 下にそろえるときは、文字のかたまりの下を、余白の位置に
    var y=(s.v==='bottom'?H-L.pad*1.1-block:s.y)+ksz*1.4,out=[];
    out.push('<text x="'+x+'" y="'+y.toFixed(1)+'" text-anchor="'+anc+'" font-family="'+esc(F.en)+'" font-weight="700" font-size="'+ksz.toFixed(1)+'" letter-spacing="'+(ksz*.18).toFixed(1)+'" fill="'+red+'">'+esc(tx.kicker||'')+'</text>');
    y+=tsz*.98;
    out.push('<text x="'+x+'" y="'+y.toFixed(1)+'" text-anchor="'+anc+'" font-family="'+esc(F.en)+'" font-weight="800" font-size="'+tsz.toFixed(1)+'" letter-spacing="'+(-tsz*.01).toFixed(1)+'" fill="'+ink+'">'+esc(tx.title||'')+'</text>');
    y+=ssz*1.7;
    out.push('<text x="'+x+'" y="'+y.toFixed(1)+'" text-anchor="'+anc+'" font-family="'+esc(F.ja)+'" font-weight="900" font-size="'+ssz.toFixed(1)+'" fill="'+ink+'">'+esc(tx.sub||'')+'</text>');
    return '<g>'+out.join('')+'</g>';
  };

  // ── 8. 書き出し（SVG・PNG）。PNG は文字を canvas で描く（SVG を画像にすると、ページの文字の形が使われないため） ──
  B.download=function(blob,name){var u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(u);},2000);};
  B.png=function(o){
    var W=+o.width||1920,H=+o.height||1080,noText=Object.assign({},o,{text:null});
    var u=URL.createObjectURL(new Blob([B.svg(noText)],{type:'image/svg+xml'}));
    return (document.fonts?document.fonts.ready:Promise.resolve()).then(function(){return new Promise(function(res,rej){
      var im=new Image();im.onload=function(){
        var c=document.createElement('canvas');c.width=W;c.height=H;var x=c.getContext('2d');x.drawImage(im,0,0,W,H);URL.revokeObjectURL(u);
        if(o.text){
          // 文字だけの SVG を作り、要素から canvas に描く（読み込み済みの字で）
          var t=B.svg(Object.assign({},o,{parts:true,texture:'flat'}));var d=document.createElement('div');d.innerHTML=t;
          d.querySelectorAll('svg>g').forEach(function(g){
            g.querySelectorAll('text').forEach(function(el){
              var fs=+el.getAttribute('font-size');x.font=(el.getAttribute('font-style')||'')+' '+(el.getAttribute('font-weight')||'400')+' '+fs+'px '+el.getAttribute('font-family');
              x.fillStyle=el.getAttribute('fill');x.textAlign={start:'left',end:'right',middle:'center'}[el.getAttribute('text-anchor')||'start'];
              var ls=+el.getAttribute('letter-spacing')||0;if('letterSpacing' in x)x.letterSpacing=ls+'px';
              x.fillText(el.textContent,+el.getAttribute('x'),+el.getAttribute('y'));
            });
          });
        }
        c.toBlob(res,'image/png');
      };im.onerror=rej;im.src=u;
    });});
  };

  window.JUFA_BRAND=B;
})();
