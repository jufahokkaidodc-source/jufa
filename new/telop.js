/* ライブ配信のイベントテロップ（指示書 8〜14）：スコアバグの真下に、横600・上段40（種類と時間）＋下段96（背番号・チーム・名前）
 *  スコアバグはずっと出し、出来事があったときだけ出す。下の段（アディショナルタイム・退場者）があるときは、その下に自動でずらす
 *   ゴール：STEP1 約3秒（スコアバグの時計の右を得点したチームの色の帯で覆い、エンブレムと GOAL!!・点数は前のまま。scorebug.js の .jgb）
 *          → STEP2 7秒（帯をしまって点数を更新・その下に得点者）
 *   警告・一発退場・2枚目の警告による退場・選手交代：5秒。入り・出は300ms
 *  使い方：
 *   const tl = JUFA_TL.player(入れ物 または 入れ物を返す関数, { teams })
 *   tl.push(出来事) / tl.hide()（いま出ているものを消す）/ tl.clear()（待っているものも消す）/ tl.apply(スコアバグの状態)
 *   出来事 = { id, type:'goal'|'scorer'|'yellow'|'red'|'second'|'sub', side, no, name, minute, pk, og, inNo, in, outNo, out, before:{home,away} }
 *   JUFA_TL.fromLive(前の印, 速報の試合) → { mark, events }（最初の1回は出さない）
 *   JUFA_TL.fromRecord(試合詳細, 秒を返す関数) → アーカイブの出来事（t つき）
 *   JUFA_TL.ms … 表示する時間（ミリ秒）。変えるときはここ、または ?ms= で
 */
(function(){
  var C={y:'#F4D331',r:'#E42335',inn:'#50CF79',out:'#F04F55',sub:'#BFC1C4',base:'#151719'};
  var CSS=''+
  '.jtl{position:absolute;left:calc(var(--u)*48);top:calc(var(--u)*(120 + 40 * var(--bugr,0)));width:calc(var(--u)*600);color:#fff;font-family:"Noto Sans JP",sans-serif;font-weight:700;pointer-events:none;z-index:1;'+
    'animation:jtlIn .3s cubic-bezier(.2,.8,.2,1) both;transition:top .3s}'+
  '.jtl.out{animation:jtlOut .3s ease-in both}'+
  '@keyframes jtlIn{from{clip-path:inset(0 0 100% 0);transform:translateY(calc(var(--u)*-24))}to{clip-path:inset(0 0 0 0);transform:none}}'+
  '@keyframes jtlOut{from{clip-path:inset(0 0 0 0)}to{clip-path:inset(0 0 100% 0);transform:translateY(calc(var(--u)*-24))}}'+
  '.jtl *{box-sizing:border-box}'+
  '.jtl .tp{position:relative;height:calc(var(--u)*40);display:flex;align-items:center;justify-content:space-between;padding:0 calc(var(--u)*18);font-family:"Barlow Semi Condensed","Barlow Condensed",sans-serif;font-size:calc(var(--u)*25);letter-spacing:.06em}'+
  '.jtl .tp .t{display:flex;align-items:center;gap:calc(var(--u)*12);white-space:nowrap;overflow:hidden}'+
  '.jtl .tp .t small{font-family:"Noto Sans JP",sans-serif;font-size:calc(var(--u)*19);letter-spacing:0;opacity:.9}'+
  '.jtl .tp .m{font-variant-numeric:tabular-nums}'+
  '.jtl .tp .acc{position:absolute;left:0;top:0;bottom:0;width:calc(var(--u)*10);background:'+C.y+'}'+
  '.jtl .bt{position:relative;background:'+C.base+';min-height:calc(var(--u)*96);display:flex;align-items:center;padding-left:calc(var(--u)*8)}'+
  '.jtl .bt .ln{position:absolute;left:0;top:0;bottom:0;width:calc(var(--u)*8);box-shadow:inset 0 0 0 1px rgba(128,128,128,.7)}'+
  '.jtl .ic{width:calc(var(--u)*70);flex:none;display:flex;align-items:center;justify-content:center}'+
  '.jtl .no{width:calc(var(--u)*96);flex:none;text-align:center;font-family:"Barlow Semi Condensed","Barlow Condensed",sans-serif;font-size:calc(var(--u)*60);line-height:1;font-variant-numeric:tabular-nums}'+
  '.jtl .who{flex:1;min-width:0;padding:0 calc(var(--u)*20) 0 calc(var(--u)*4)}'+
  '.jtl .who .tn{font-size:calc(var(--u)*20);color:'+C.sub+';line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'+
  '.jtl .who .nm{line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'+
  '.jtl .card{position:relative;width:calc(var(--u)*34);height:calc(var(--u)*44)}'+
  '.jtl .card i{position:absolute;left:calc(var(--u)*4);top:calc(var(--u)*2);width:calc(var(--u)*28);height:calc(var(--u)*40);border-radius:calc(var(--u)*3)}'+
  '.jtl .card.yr i.y{left:0;top:0;transform:rotate(-8deg)}.jtl .card.yr i.r{left:calc(var(--u)*10);top:calc(var(--u)*5);transform:rotate(8deg);box-shadow:0 0 0 calc(var(--u)*2) '+C.base+'}'+
  '.jtl .ball{font-size:calc(var(--u)*38);line-height:1}'+
  '.jtl .rows{flex:1;min-width:0;display:flex;flex-direction:column}'+
  '.jtl .row{display:flex;align-items:center;height:calc(var(--u)*50)}'+
  '.jtl .row+.row{border-top:calc(var(--u)*1) solid #34383c}'+
  '.jtl .row .ar{width:calc(var(--u)*86);flex:none;display:flex;align-items:center;gap:calc(var(--u)*8);padding-left:calc(var(--u)*18);font-family:"Barlow Semi Condensed","Barlow Condensed",sans-serif;font-size:calc(var(--u)*20);letter-spacing:.06em}'+
  '.jtl .row .ar b{font-size:calc(var(--u)*28)}'+
  '.jtl .row.in .ar{color:'+C.inn+'}.jtl .row.out .ar{color:'+C.out+'}'+
  '.jtl .row .rn{width:calc(var(--u)*64);flex:none;text-align:center;font-family:"Barlow Semi Condensed","Barlow Condensed",sans-serif;font-size:calc(var(--u)*38);font-variant-numeric:tabular-nums}'+
  '.jtl .row .rm{flex:1;min-width:0;padding-right:calc(var(--u)*20);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'+
  '@media (prefers-reduced-motion:reduce){.jtl,.jtl.out{animation:none}}';
  var st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);
  var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
  var SB=function(){return window.JUFA_SB||{col:function(c){return c||'#6b6f74';},ink:function(){return '#fff';}};};
  var mn=function(m){m=String(m||'');return m?(m==='HT'?'HT':m+"'"):'';};
  // 名前の長さで字の大きさを決める（はみ出さない）
  var nfs=function(s,w,max){var n=Array.from(String(s||'')).length;return Math.max(20,Math.min(max,Math.floor(w/Math.max(n,1))));};
  var TL={C:C};
  TL.html=function(e,teams){
    var t=(teams&&teams[e.side])||{},tc=SB().col(t.color),tk=SB().ink(tc);
    var top=function(bg,fg,label,extra,acc){return '<div class="tp" style="background:'+bg+';color:'+fg+'">'+(acc?'<i class="acc"></i>':'')+'<span class="t"'+(acc?' style="padding-left:calc(var(--u)*8)"':'')+'>'+label+(extra||'')+'</span><span class="m">'+esc(mn(e.minute))+'</span></div>';};
    var who=function(name,w){return '<div class="who"><div class="tn">'+esc(t.short||'')+'</div><div class="nm" style="font-size:calc(var(--u)*'+nfs(name,w,36)+')">'+esc(name||'')+'</div></div>';};
    var bot=function(icon,no,name){return '<div class="bt"><i class="ln" style="background:'+tc+'"></i><div class="ic">'+icon+'</div><div class="no">'+esc(no||'')+'</div>'+who(name,330)+'</div>';};
    if(e.type==='goal'||e.type==='scorer'){
      var lab=e.og?'OWN GOAL':'GOAL';
      return '<div class="jtl goal">'+top(tc,tk,lab,e.pk?'<small>PK</small>':'')+bot('<span class="ball">⚽</span>',e.og?'':e.no,e.name)+'</div>';
    }
    if(e.type==='sub'){
      var row=function(k,arrow,lab,no,name){return '<div class="row '+k+'"><span class="ar"><b>'+arrow+'</b>'+lab+'</span><span class="rn">'+esc(no||'')+'</span><span class="rm" style="font-size:calc(var(--u)*'+nfs(name,300,32)+')">'+esc(name||'')+'</span></div>';};
      return '<div class="jtl sub">'+top(tc,tk,'SUBSTITUTION','<small>'+esc(t.short||'')+'</small>')+
        '<div class="bt" style="padding-left:calc(var(--u)*8)"><i class="ln" style="background:'+tc+'"></i><div class="rows">'+row('in','↑','IN',e.inNo,e.in)+row('out','↓','OUT',e.outNo,e.out)+'</div></div></div>';
    }
    if(e.type==='yellow')return '<div class="jtl yellow">'+top(C.y,C.base,'YELLOW CARD')+bot('<span class="card"><i style="background:'+C.y+'"></i></span>',e.no,e.name)+'</div>';
    if(e.type==='red')return '<div class="jtl red">'+top(C.r,'#fff','RED CARD')+bot('<span class="card"><i style="background:'+C.r+'"></i></span>',e.no,e.name)+'</div>';
    return '<div class="jtl second">'+top(C.r,'#fff','SECOND YELLOW CARD','',true)+bot('<span class="card yr"><i class="y" style="background:'+C.y+'"></i><i class="r" style="background:'+C.r+'"></i></span>',e.no,e.name)+'</div>';
  };
  // 表示する時間（ミリ秒）。?ms=goal:2000,scorer:7000,yellow:5000 のように変えられる
  TL.ms={goal:3000,scorer:7000,yellow:5000,red:5000,second:5000,sub:5000,anim:300};
  try{var q=new URLSearchParams(location.search).get('ms');if(q)q.split(',').forEach(function(x){var p=x.split(':');if(TL.ms[p[0]]!=null&&+p[1]>=0)TL.ms[p[0]]=+p[1];});}catch(e){}
  TL.player=function(box,opt){
    var q=[],busy=false,flash=null,cur=null,timer=null,P={teams:(opt&&opt.teams)||{},queue:q,current:null},B=typeof box==='function'?box:function(){return box;};
    function hideCur(done){
      clearTimeout(timer);var el=cur;cur=null;P.current=null;
      if(!el){if(done)done();return;}
      el.classList.add('out');setTimeout(function(){el.remove();if(done)done();},TL.ms.anim);
    }
    function show(e,ms,done){
      var b=B();if(!b){done();return;}
      var w=document.createElement('div');w.innerHTML=TL.html(e,P.teams);var el=w.firstChild;b.appendChild(el);cur=el;P.current=e;
      timer=setTimeout(function(){hideCur(done);},ms);
    }
    function next(){busy=false;setTimeout(run,150);}
    function run(){
      if(busy||!q.length)return;busy=true;var e=q.shift();
      if(e.type==='goal'){
        // STEP 1：スコアバグの得点したチームがチームカラーで GOAL!（点数は前のまま。時計は進む）
        // 帯の演出は3秒で作ってあるので、それより短くしない
        var gms=Math.max(TL.ms.goal,(window.JUFA_SB&&JUFA_SB.GOAL_MS)||3000),at=Date.now();
        flash={side:e.side,before:e.before||null,at:at,until:at+gms};P.current=e;
        timer=setTimeout(function(){flash=null;
          // STEP 2：点数を更新して得点者（わからないときは出さず、あとで「scorer」で出す）
          if(e.name)show(e,TL.ms.scorer,next);else{P.current=null;next();}
        },gms);
      }else show(e,TL.ms[e.type]||5000,next);
    }
    P.push=function(e){q.push(e);run();};
    P.hide=function(){if(flash){flash=null;}hideCur(function(){next();});};          // いま出ているものを消す（待っているものは続けて出す）
    P.clear=function(){q.length=0;flash=null;clearTimeout(timer);if(cur){cur.remove();cur=null;}P.current=null;busy=false;}; // 全部やめる
    P.apply=function(s){if(flash&&Date.now()<flash.until){s.flash=flash.side;s.flashAt=flash.at;if(flash.before)s.score=flash.before;}return s;};
    return P;
  };
  // 速報から出来事を作る。prev＝前に見た印。最初（prev が null）は印だけ作って出さない（再読み込みで、終わったテロップを出し直さない）
  TL.fromLive=function(prev,lv){
    var keys={},names={},ev=[],first=!prev;prev=prev||{keys:{},names:{}};
    var sc={home:0,away:0};
    (lv.goals||[]).forEach(function(g,i){
      var k='g|'+(g.id||i+'|'+g.side+'|'+g.minute);keys[k]=1;names[k]=g.og?'OG':(g.name||'');
      var before={home:sc.home,away:sc.away};if(sc[g.side]!=null)sc[g.side]++;
      if(first)return;
      var o={id:k,side:g.side,no:g.no,name:g.og?'':g.name,minute:g.minute,pk:g.pk,og:g.og};
      if(!prev.keys[k])ev.push(Object.assign({type:'goal',before:before},o,g.og?{name:'オウンゴール'}:{}));
      else if(!prev.names[k]&&names[k]&&!g.og)ev.push(Object.assign({type:'scorer'},o)); // 得点者が後から入った（点数は足さない）
    });
    var cs=lv.cards||[];
    cs.forEach(function(c,i){
      var k='c|'+(c.id||i+'|'+c.side+'|'+c.minute+'|'+c.name+'|'+c.mark);keys[k]=1;
      if(first||prev.keys[k])return;
      var o={id:k,side:c.side,no:c.no,name:c.name,minute:c.minute};
      if(c.kind==='S'&&c.mark==='S7')ev.push(Object.assign({type:'second'},o));
      else if(c.kind==='S')ev.push(Object.assign({type:'red'},o));
      else if(!cs.some(function(x){return x.kind==='S'&&x.mark==='S7'&&x.name===c.name&&x.minute===c.minute;}))ev.push(Object.assign({type:'yellow'},o)); // 2枚目は「2枚目の警告」だけ
    });
    (lv.subs||[]).forEach(function(x,i){
      var k='s|'+(x.id||i+'|'+x.side+'|'+x.minute+'|'+x.in);keys[k]=1;
      if(!first&&!prev.keys[k])ev.push({id:k,type:'sub',side:x.side,in:x.in,out:x.out,inNo:x.inNo,outNo:x.outNo,minute:x.minute});
    });
    return {mark:{keys:keys,names:names},events:ev};
  };
  // スコアバグの退場者：ピッチの上の選手だけ（控え・交代して下がった選手は数えない）。一発退場は R、2枚目の警告は YR
  TL.reds=function(cards){var r={home:[],away:[]};(cards||[]).forEach(function(c){if(c.kind==='S'&&c.field!==false&&r[c.side])r[c.side].push(c.mark==='S7'?'YR':'R');});return r;};
  // 分の文字（'45+2'・'HT'・'63'）を、並べるための数に
  var mnum=function(m){m=String(m||'');if(m==='HT')return 45.5;var x=m.match(/^(\d+)(?:\+(\d+))?/);return x?Number(x[1])+(x[2]?Number(x[2])/100:0):null;};
  // アーカイブ：確定した公式記録（試合詳細の goals・cards・subs・lineups）から、時間 t（動画の秒）つきの出来事に
  TL.fromRecord=function(d,tOf){
    var ev=[],noOf={},pl={};
    ['home','away'].forEach(function(sd){var L=d.lineups&&d.lineups[sd];if(L){L.starters.forEach(function(p){pl[sd+'|'+key(p.name)]={st:true,in:p.in,out:p.out};});L.bench.forEach(function(p){pl[sd+'|'+key(p.name)]={st:false,in:p.in,out:p.out};});L.starters.concat(L.bench).forEach(function(p){noOf[sd+'|'+key(p.name)]=p.no;});}});
    function key(n){return String(n||'').replace(/\s/g,'');}
    var no=function(sd,n){return noOf[sd+'|'+key(n)]||'';};
    // その時間にピッチの上にいたか（記録に先発・控えがなければ、いたことにする）
    var onField=function(sd,n,m){var p=pl[sd+'|'+key(n)],t=mnum(m);if(!p||t==null)return true;var i=mnum(p.in),o=mnum(p.out);if(p.st)return !(o!=null&&o<=t);return i!=null&&i<=t&&!(o!=null&&o<=t);};
    (d.goals||[]).forEach(function(g){var t=tOf(g);if(t!=null)ev.push({t:t,type:'goal',side:g.side,no:g.og?'':(g.scorerNo||no(g.side,g.scorer)),name:g.og?'オウンゴール':g.scorer,minute:g.minute,pk:g.type==='PK',og:g.og});});
    var cs=d.cards||[];
    cs.forEach(function(c){var t=tOf(c);if(t==null)return;
      var o={t:t,side:c.side,no:no(c.side,c.name),name:c.name,minute:c.minute};
      if(c.kind==='S'&&(c.mark==='S7'||c.second))o.type='second';else if(c.kind==='S')o.type='red';
      else if(cs.some(function(x){return x.kind==='S'&&(x.mark==='S7'||x.second)&&x.name===c.name&&x.minute===c.minute;}))return;else o.type='yellow';
      o.red=(o.type==='red'||o.type==='second')&&onField(c.side,c.name,c.minute)?(o.type==='red'?'R':'YR'):null;ev.push(o);});
    (d.subs||[]).forEach(function(x){var t=tOf(x);if(t!=null)ev.push({t:t,type:'sub',side:x.side,in:x.in,out:x.out,inNo:no(x.side,x.in),outNo:no(x.side,x.out),minute:x.minute});});
    ev.sort(function(a,b){return a.t-b.t;});
    return ev;
  };
  // 配信の操作（公式記録の入力の画面から。速報の bc）：テロップを消す・全部やめる・出し直す・スコアバグを隠す・緊急停止
  //  時刻（ミリ秒）が前より新しいときだけ動かす。最初に見たものは動かさない（再読み込みで、前の操作をくり返さない）
  TL.control=function(P,lv){
    var b=(lv&&lv.bc)||{},s=P._bc;
    if(!s){P._bc={hide:b.hide||0,clear:b.clear||0,replay:(b.replay&&b.replay.at)||0};}
    else{
      if(b.hide&&b.hide>s.hide){s.hide=b.hide;P.hide();}
      if(b.clear&&b.clear>s.clear){s.clear=b.clear;P.clear();}
      if(b.replay&&b.replay.at>s.replay){s.replay=b.replay.at;
        var all=TL.fromLive({keys:{},names:{}},lv).events,e=all.filter(function(x){return x.id===b.replay.id;})[0]||all.filter(function(x){return x.id===b.replay.id+'-S7';})[0]; // 2枚目の警告は、退場のほうを出す
        if(e){if(e.type==='goal')e.type='scorer';P.push(e);} } // 出し直しでは点数を足さない
    }
    if(b.stop)P.clear();
    return {hidden:!!(b.bugOff||b.stop)};
  };
  // 表示時間（ミリ秒。ダッシュボード「発信 → 試合の映像」で変えたもの。速報の ms）。URL の ?ms= があればそちらが先
  var URLMS=false;try{URLMS=!!new URLSearchParams(location.search).get('ms');}catch(e){}
  TL.setMs=function(ms){if(!ms||URLMS)return;Object.keys(ms).forEach(function(k){if(TL.ms[k]!=null&&+ms[k]>=0)TL.ms[k]=+ms[k];});};
  window.JUFA_TL=TL;
})();
