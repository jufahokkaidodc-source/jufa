/* 配信のテロップ（TYPE 01 にそろえる：白・黒 #151719・チームカラー）
 *  スコアバグ（scorebug.js）はずっと出し、出来事があったときだけ左下にテロップを出す
 *   ゴール：①2秒 得点したチームのスコアバグがチームカラーになり「GOAL!」（点数はまだ前のまま）→ ②7秒 点数を更新して得点者を紹介
 *   警告・一発退場・2枚目の警告による退場・選手交代：5秒
 *  1u ＝ 映像の幅 ÷ 1920（親の --u を使う）
 *  使い方：
 *   const tl = JUFA_TL.player(入れ物の要素, { teams })   teams = { home:{short,color}, away:{short,color} }
 *   tl.push(出来事)                                    出来事 = { type:'goal'|'scorer'|'yellow'|'red'|'second'|'sub', side, no, name, minute, pk, og, inNo, in, outNo, out, before:{home,away} }
 *   tl.apply(スコアバグの状態)                         ゴール直後の2秒は、点数を前のままにして「GOAL!」を出す
 *   JUFA_TL.fromLive(前の印, 速報の試合) → { keys, events }   速報（/api/live）の差から出来事を作る（最初の1回は出さない）
 */
(function(){
  var CSS=''+
  '.jtl{position:absolute;left:calc(var(--u)*48);bottom:calc(var(--u)*64);display:flex;align-items:stretch;min-height:calc(var(--u)*96);background:#151719;color:#fff;font-family:"Noto Sans JP",sans-serif;font-weight:700;border-radius:calc(var(--u)*6);overflow:hidden;pointer-events:none;z-index:3;'+
    'filter:drop-shadow(0 calc(var(--u)*4) calc(var(--u)*14) rgba(0,0,0,.4));animation:jtlIn .45s cubic-bezier(.2,.8,.2,1) both}'+
  '.jtl.out{animation:jtlOut .4s ease-in both}'+
  '@keyframes jtlIn{from{opacity:0;transform:translateX(calc(var(--u)*-60))}to{opacity:1;transform:none}}'+
  '@keyframes jtlOut{to{opacity:0;transform:translateX(calc(var(--u)*-30))}}'+
  '.jtl .band{width:calc(var(--u)*12);flex:none}'+
  '.jtl .lab{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:calc(var(--u)*6);padding:0 calc(var(--u)*20);font-size:calc(var(--u)*20);letter-spacing:.06em;min-width:calc(var(--u)*120)}'+
  '.jtl .lab b{font-family:"Barlow Semi Condensed","Barlow Condensed",sans-serif;font-size:calc(var(--u)*34);letter-spacing:.08em;line-height:1}'+
  '.jtl .no{width:calc(var(--u)*96);flex:none;background:#fff;color:#151719;display:flex;align-items:center;justify-content:center;font-family:"Barlow Semi Condensed","Barlow Condensed",sans-serif;font-size:calc(var(--u)*48)}'+
  '.jtl .who{display:flex;flex-direction:column;justify-content:center;padding:0 calc(var(--u)*28);min-width:calc(var(--u)*300)}'+
  '.jtl .nm{font-size:calc(var(--u)*38);line-height:1.2;white-space:nowrap}'+
  '.jtl .tm{display:flex;align-items:center;gap:calc(var(--u)*10);font-size:calc(var(--u)*22);color:#cfcfcf;margin-top:calc(var(--u)*4)}'+
  '.jtl .tm i{display:inline-block;width:calc(var(--u)*14);height:calc(var(--u)*14);border-radius:50%}'+
  '.jtl .min{width:calc(var(--u)*110);flex:none;background:#F4F4F4;color:#151719;display:flex;align-items:center;justify-content:center;font-family:"Barlow Semi Condensed","Barlow Condensed",sans-serif;font-size:calc(var(--u)*38)}'+
  '.jtl .card{position:relative;width:calc(var(--u)*30);height:calc(var(--u)*42)}'+
  '.jtl .card i{position:absolute;width:calc(var(--u)*26);height:calc(var(--u)*36);border-radius:calc(var(--u)*3);box-shadow:0 0 0 calc(var(--u)*2) #151719}'+
  '.jtl .card i.y{background:#F5C400;left:0;top:0}.jtl .card i.r{background:#E42335;left:0;top:0}'+
  '.jtl .card.yr i.y{left:calc(var(--u)*-6);top:calc(var(--u)*-3);transform:rotate(-10deg)}.jtl .card.yr i.r{left:calc(var(--u)*8);top:calc(var(--u)*4);transform:rotate(8deg)}'+
  '.jtl .rows{display:flex;flex-direction:column;justify-content:center}'+
  '.jtl .row{display:flex;align-items:center;height:calc(var(--u)*56)}'+
  '.jtl .row+.row{border-top:calc(var(--u)*2) solid #2a2d30}'+
  '.jtl .row .ar{width:calc(var(--u)*44);text-align:center;font-size:calc(var(--u)*26)}'+
  '.jtl .row .rn{width:calc(var(--u)*64);text-align:center;font-family:"Barlow Semi Condensed","Barlow Condensed",sans-serif;font-size:calc(var(--u)*34)}'+
  '.jtl .row .rm{font-size:calc(var(--u)*30);padding-right:calc(var(--u)*28);white-space:nowrap}'+
  '.jtl .row.in .ar{color:#2DB34A}.jtl .row.out .ar,.jtl .row.out .rm,.jtl .row.out .rn{color:#a9adb2}'+
  '.jtl.goal .lab{color:#fff}.jtl.goal .lab b{font-size:calc(var(--u)*40)}'+
  '@media (prefers-reduced-motion:reduce){.jtl,.jtl.out{animation:none}}';
  var st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);
  var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
  var col=function(c){return /^#[0-9a-f]{3,8}$/i.test(c||'')?c:'#888'};
  var mn=function(m){m=String(m||'');return m?(m==='HT'?'HT':m+"'"):'';};
  // 背景の色に合わせて、文字を白か黒に
  var ink=function(c){c=col(c).slice(1);if(c.length===3)c=c.replace(/(.)/g,'$1$1');var r=parseInt(c.slice(0,2),16),g=parseInt(c.slice(2,4),16),b=parseInt(c.slice(4,6),16);return (r*299+g*587+b*114)/1000>160?'#151719':'#fff';};
  var TL={};
  TL.html=function(e,teams){
    var t=(teams&&teams[e.side])||{},tc=col(t.color),team='<div class="tm"><i style="background:'+tc+'"></i>'+esc(t.short||'')+'</div>';
    var who='<div class="who"><div class="nm">'+esc(e.name||'')+'</div>'+team+'</div>';
    var no=e.no?'<div class="no">'+esc(e.no)+'</div>':'';
    var tail=e.minute?'<div class="min">'+esc(mn(e.minute))+'</div>':'';
    if(e.type==='goal'||e.type==='scorer')
      return '<div class="jtl goal"><div class="band" style="background:'+tc+'"></div><div class="lab" style="background:'+tc+';color:'+ink(tc)+'"><b>GOAL</b>'+(e.pk?'PK':e.og?'OG':'')+'</div>'+no+who+tail+'</div>';
    if(e.type==='sub')
      return '<div class="jtl sub"><div class="band" style="background:'+tc+'"></div><div class="lab"><b>SUB</b>選手交代</div>'+
        '<div class="rows"><div class="row in"><span class="ar">▲</span><span class="rn">'+esc(e.inNo||'')+'</span><span class="rm">'+esc(e.in||'')+'</span></div>'+
        '<div class="row out"><span class="ar">▼</span><span class="rn">'+esc(e.outNo||'')+'</span><span class="rm">'+esc(e.out||'')+'</span></div></div>'+
        '<div class="who" style="min-width:0;padding-left:0">'+team+'</div>'+tail+'</div>';
    var y=e.type==='yellow',r=e.type==='red';
    var band=y?'#F5C400':'#E42335',icon=y?'<span class="card"><i class="y"></i></span>':r?'<span class="card"><i class="r"></i></span>':'<span class="card yr"><i class="y"></i><i class="r"></i></span>';
    var lab=y?'警告':r?'退場':'警告2枚目・退場';
    return '<div class="jtl '+e.type+'"><div class="band" style="background:'+band+'"></div><div class="lab">'+icon+'<span>'+lab+'</span></div>'+no+who+tail+'</div>';
  };
  // 表示する時間（ミリ秒）
  TL.ms={goal:2000+7000,scorer:7000,yellow:5000,red:5000,second:5000,sub:5000};
  TL.player=function(box,opt){
    var q=[],busy=false,flash=null,cur=null,P={teams:(opt&&opt.teams)||{}},B=typeof box==='function'?box:function(){return box;};
    function show(e,ms,done){
      var b=B();if(!b){done();return;}
      var w=document.createElement('div');w.innerHTML=TL.html(e,P.teams);var el=w.firstChild;b.appendChild(el);cur=el;
      setTimeout(function(){el.classList.add('out');setTimeout(function(){el.remove();if(cur===el)cur=null;done();},420);},ms);
    }
    function run(){
      if(busy||!q.length)return;busy=true;var e=q.shift(),end=function(){busy=false;setTimeout(run,250);};
      if(e.type==='goal'){
        // STEP 1：2秒。スコアバグの得点したチームがチームカラーになり GOAL!（点数は前のまま）
        flash={side:e.side,before:e.before||null,until:Date.now()+2000};
        setTimeout(function(){flash=null;
          // STEP 2：7秒。点数を更新して、得点者（わからないときは出さず、あとで「scorer」で出す）
          if(e.name)show(e,7000,end);else end();
        },2000);
      }else show(e,TL.ms[e.type]||5000,end);
    }
    P.push=function(e){q.push(e);run();};
    P.clear=function(){q=[];flash=null;if(cur){cur.remove();cur=null;}busy=false;};
    P.apply=function(s){if(flash&&Date.now()<flash.until){s.flash=flash.side;if(flash.before)s.score=flash.before;}return s;};
    return P;
  };
  // 速報から出来事を作る。prev＝前に見た印（{keys:{}, names:{}}）。最初（prev が null）は印だけ作って出さない
  TL.fromLive=function(prev,lv){
    var keys={},names={},ev=[],first=!prev;prev=prev||{keys:{},names:{}};
    var sc={home:0,away:0};
    (lv.goals||[]).forEach(function(g,i){
      var k='g|'+(g.id||i+'|'+g.side+'|'+g.minute);keys[k]=1;names[k]=g.name||'';
      var before={home:sc.home,away:sc.away};if(sc[g.side]!=null)sc[g.side]++;
      if(first)return;
      if(!prev.keys[k])ev.push({type:'goal',side:g.side,no:g.no,name:g.og?'オウンゴール':g.name,minute:g.minute,pk:g.pk,og:g.og,before:before});
      else if(!prev.names[k]&&g.name)ev.push({type:'scorer',side:g.side,no:g.no,name:g.name,minute:g.minute,pk:g.pk,og:g.og}); // 得点者が後から入った
    });
    var cs=lv.cards||[];
    cs.forEach(function(c,i){
      var k='c|'+(c.id||i+'|'+c.side+'|'+c.minute+'|'+c.name+'|'+c.mark);keys[k]=1;
      if(first||prev.keys[k])return;
      if(c.kind==='S'&&c.mark==='S7')ev.push({type:'second',side:c.side,no:c.no,name:c.name,minute:c.minute});
      else if(c.kind==='S')ev.push({type:'red',side:c.side,no:c.no,name:c.name,minute:c.minute});
      else if(!cs.some(function(x){return x.kind==='S'&&x.mark==='S7'&&x.name===c.name&&x.minute===c.minute;}))ev.push({type:'yellow',side:c.side,no:c.no,name:c.name,minute:c.minute}); // 2枚目は「2枚目の警告」だけ出す
    });
    (lv.subs||[]).forEach(function(x,i){
      var k='s|'+(x.id||i+'|'+x.side+'|'+x.minute+'|'+x.in);keys[k]=1;
      if(!first&&!prev.keys[k])ev.push({type:'sub',side:x.side,in:x.in,out:x.out,inNo:x.inNo,outNo:x.outNo,minute:x.minute});
    });
    return {mark:{keys:keys,names:names},events:ev};
  };
  // スコアバグの退場者：一発退場は赤、2枚目の警告は黄と赤
  TL.reds=function(cards){var r={home:[],away:[]};(cards||[]).forEach(function(c){if(c.kind==='S'&&r[c.side])r[c.side].push(c.mark==='S7'?'YR':'R');});return r;};
  // アーカイブ：確定した公式記録（試合詳細の goals・cards・subs）から、時間 t（動画の秒）つきの出来事に。tOf(出来事)→秒
  TL.fromRecord=function(d,tOf){
    var ev=[],noOf={};
    ['home','away'].forEach(function(sd){var L=d.lineups&&d.lineups[sd];if(L)L.starters.concat(L.bench).forEach(function(p){noOf[sd+'|'+String(p.name).replace(/\s/g,'')]=p.no;});});
    var no=function(sd,n){return noOf[sd+'|'+String(n||'').replace(/\s/g,'')]||'';};
    (d.goals||[]).forEach(function(g){var t=tOf(g);if(t!=null)ev.push({t:t,type:'goal',side:g.side,no:g.og?'':(g.scorerNo||no(g.side,g.scorer)),name:g.og?'オウンゴール':g.scorer,minute:g.minute,pk:g.type==='PK',og:g.og});});
    var cs=d.cards||[];
    cs.forEach(function(c){var t=tOf(c);if(t==null)return;
      var o={t:t,side:c.side,no:no(c.side,c.name),name:c.name,minute:c.minute};
      if(c.kind==='S'&&(c.mark==='S7'||c.second))o.type='second';else if(c.kind==='S')o.type='red';
      else if(cs.some(function(x){return x.kind==='S'&&(x.mark==='S7'||x.second)&&x.name===c.name&&x.minute===c.minute;}))return;else o.type='yellow';
      o.red=o.type==='red'?'R':o.type==='second'?'YR':null;ev.push(o);});
    (d.subs||[]).forEach(function(x){var t=tOf(x);if(t!=null)ev.push({t:t,type:'sub',side:x.side,in:x.in,out:x.out,inNo:no(x.side,x.in),outNo:no(x.side,x.out),minute:x.minute});});
    ev.sort(function(a,b){return a.t-b.t;});
    return ev;
  };
  window.JUFA_TL=TL;
})();
