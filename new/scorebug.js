/* スコアバグ（TYPE 01）：試合の映像の左上に出す点数・時計
 *  フルHD（1920×1080）で 横600×高さ64・左上の余白48。映像の幅に合わせて大きさを変える（1u ＝ 映像の幅 ÷ 1920）
 *  ふだんは1段だけ。アディショナルタイム・退場者・PK戦があるときだけ、下に足す
 *  使い方：JUFA_SB.html(状態) → HTML。状態は JUFA_SB.fromClock(...) などで作る
 *   状態 = { home:{short,color}, away:{short,color}, score:{home,away}, reds:{home,away}, pk:{home,away}|null,
 *            phase:'pre'|'1H'|'HT'|'2H'|'ETB'|'ET1'|'ETHT'|'ET2'|'PKB'|'PK'|'FT', clock:'23:45', add:'+1:12'|'', ko:'13:00' }
 */
(function(){
  var CSS='.jsb{position:absolute;left:calc(var(--u)*48);top:calc(var(--u)*48);width:calc(var(--u)*600);font-family:"Noto Sans JP",sans-serif;font-weight:700;color:#fff;pointer-events:none;z-index:2;filter:drop-shadow(0 calc(var(--u)*3) calc(var(--u)*10) rgba(0,0,0,.35))}'+
    '.jsb *{box-sizing:border-box}'+
    '.jsb .r1{display:flex;height:calc(var(--u)*64);background:#151719;border-radius:calc(var(--u)*6);overflow:hidden}'+
    '.jsb .bar{width:calc(var(--u)*8);flex:none}'+
    '.jsb .nm{width:calc(var(--u)*170);flex:none;display:flex;align-items:center;justify-content:center;font-size:calc(var(--u)*27);letter-spacing:.02em;white-space:nowrap;overflow:hidden;padding:0 calc(var(--u)*10)}'+
    '.jsb .sc{width:calc(var(--u)*132);flex:none;background:#fff;color:#151719;display:flex;align-items:center;justify-content:center;gap:calc(var(--u)*10);font-family:"Barlow Semi Condensed","Barlow Condensed",sans-serif;font-size:calc(var(--u)*42);line-height:1}'+
    '.jsb .sc i{font-style:normal;font-size:calc(var(--u)*30);color:#888}'+
    '.jsb .ck{width:calc(var(--u)*112);flex:none;background:#F4F4F4;color:#151719;display:flex;align-items:center;justify-content:center;font-family:"Barlow Semi Condensed","Barlow Condensed",sans-serif;font-size:calc(var(--u)*34);font-variant-numeric:tabular-nums;letter-spacing:.02em}'+
    '.jsb .ck.tx{font-family:"Noto Sans JP",sans-serif;font-size:calc(var(--u)*24)}'+
    '.jsb .ck.ft{background:#151719;color:#fff;border-left:calc(var(--u)*2) solid #333}'+
    '.jsb .r2{display:flex;height:calc(var(--u)*30)}'+
    '.jsb .r2>div{flex:none}'+
    '.jsb .cell{background:#151719;display:flex;align-items:center;justify-content:center;gap:calc(var(--u)*6);border-radius:0 0 calc(var(--u)*5) calc(var(--u)*5)}'+
    '.jsb .rc{display:inline-block;width:calc(var(--u)*13);height:calc(var(--u)*18);background:#E42335;border-radius:calc(var(--u)*2)}'+
    '.jsb .rc.yr{background:linear-gradient(135deg,#F5C400 0 50%,#E42335 50% 100%)}'+
    '.jsb .nm.gl{font-family:"Barlow Semi Condensed","Barlow Condensed",sans-serif;font-size:calc(var(--u)*36);letter-spacing:.06em;animation:jsbGl .5s ease-out}'+
    '@keyframes jsbGl{from{transform:scale(1.25);opacity:.4}to{transform:none;opacity:1}}'+
    '.jsb .add{color:#fff;font-family:"Barlow Semi Condensed","Barlow Condensed",sans-serif;font-size:calc(var(--u)*24)}'+
    '.jsb .pk{font-family:"Barlow Semi Condensed","Barlow Condensed",sans-serif;font-size:calc(var(--u)*22)}'+
    '.jsb .pk small{font-family:"Noto Sans JP",sans-serif;font-size:calc(var(--u)*15);margin-right:calc(var(--u)*6);color:#cfcfcf}';
  var st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);
  var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
  var col=function(c){return /^#[0-9a-f]{3,8}$/i.test(c||'')?c:'#888'};
  var ink=function(c){c=col(c).slice(1);if(c.length===3)c=c.replace(/(.)/g,'$1$1');var r=parseInt(c.slice(0,2),16),g=parseInt(c.slice(2,4),16),b=parseInt(c.slice(4,6),16);return (r*299+g*587+b*114)/1000>160?'#151719':'#fff';};
  var mmss=function(sec){sec=Math.max(0,Math.floor(sec));return String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0')};
  var addTx=function(sec){sec=Math.max(0,Math.floor(sec));return '+'+Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')};
  var SB={};
  /* 時間帯の始まり（分）と長さ（分） */
  SB.P=[{k:'前半',ph:'1H',base:0,len:45,end:'HT'},{k:'後半',ph:'2H',base:45,len:45,end:'FT'},{k:'延長前半',ph:'ET1',base:90,len:15,end:'ETHT'},{k:'延長後半',ph:'ET2',base:105,len:15,end:'FT'}];
  /* 時計の表示：i＝時間帯（0〜3）、el＝その時間帯が始まってからの秒 */
  SB.tick=function(i,el,half,et){
    var P=SB.P[i],len=(i<2?(half||45):(et||15))*60,base=(i===0?0:i===1?(half||45):i===2?2*(half||45):2*(half||45)+(et||15))*60;
    return {phase:P.ph,clock:mmss(base+Math.min(el,len)),add:el>len?addTx(el-len):''};
  };
  /* 公式記録の入力の時計（{前半:{s,e},…} のミリ秒）と今の時刻（ミリ秒）から：ライブ配信 */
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
    return SB.tick(last,(now-Number(P.s))/1000,half,et);
  };
  /* アーカイブ：動画の秒 t、各時間帯の始まり k[]（動画の秒）と長さ len[]（秒・わからなければ null） */
  SB.fromVideo=function(t,k,len,half,et){
    if(!k||k[0]==null||t<k[0]-1)return {phase:'pre'};
    var i=0;for(var j=0;j<4;j++)if(k[j]!=null&&t>=k[j])i=j;
    var el=t-k[i],L=len&&len[i]!=null?len[i]:null,full=(i<2?(half||45):(et||15))*60;
    // 終わりの時刻がわからないとき：つぎの時間帯の始まり、なければ 規定＋8分 で区切る
    var end=L!=null?L:(k[i+1]!=null?Math.min(k[i+1]-k[i],full+8*60):full+8*60);
    if(el>=end)return {phase:i===0?'HT':i===2?'ETHT':(k[i+1]!=null?'ETB':'FT')};
    return SB.tick(i,el,half,et);
  };
  SB.html=function(s){
    var ph=s.phase,ck;
    if(ph==='pre')ck='<div class="ck tx">'+(s.ko?esc(s.ko):'KO')+'</div>';
    else if(ph==='HT'||ph==='ETHT')ck='<div class="ck tx">HT</div>';
    else if(ph==='FT')ck='<div class="ck ft">FT</div>';
    else if(ph==='ETB')ck='<div class="ck tx">延長</div>';
    else if(ph==='PKB'||ph==='PK')ck='<div class="ck tx">PK</div>';
    else if(ph==='txt')ck='<div class="ck tx">'+esc(s.text||'')+'</div>';
    else ck='<div class="ck">'+esc(s.clock||'00:00')+'</div>';
    var h=s.home||{},a=s.away||{},sc=s.score||{home:0,away:0},rd=s.reds||{home:0,away:0};
    // 退場者：数（赤）か、['R','YR'] の並び（YR＝2枚目の警告による退場）
    var rl=function(v){if(Array.isArray(v))return v;var o=[];for(var i=0;i<(v|0);i++)o.push('R');return o;};
    var RH=rl(rd.home),RA=rl(rd.away);
    // ゴール直後（2秒）：得点したチームの名前の所がチームカラーになり GOAL!
    var nm=function(t,side){return s.flash===side?'<div class="nm gl" style="background:'+col(t.color)+';color:'+ink(t.color)+'">GOAL!</div>':'<div class="nm">'+esc(t.short)+'</div>';};
    var r1='<div class="r1"><div class="bar" style="background:'+col(h.color)+'"></div>'+nm(h,'home')+
      '<div class="sc"><span>'+(sc.home|0)+'</span><i>-</i><span>'+(sc.away|0)+'</span></div>'+
      nm(a,'away')+'<div class="bar" style="background:'+col(a.color)+'"></div>'+ck+'</div>';
    // 下に足す段：退場者（チーム名の下）・PK戦（点数の下）・アディショナルタイム（時計の下）
    var reds=function(L){return L.slice(0,5).map(function(k){return '<span class="rc'+(k==='YR'?' yr':'')+'"></span>';}).join('');};
    var any=RH.length||RA.length||s.add||(s.pk&&(ph==='PK'||ph==='FT'));
    var r2='';
    if(any){
      var u='calc(var(--u)*';
      r2='<div class="r2"><div style="width:'+u+'8)"></div>'+
        '<div class="'+(RH.length?'cell':'')+'" style="width:'+u+'170)">'+reds(RH)+'</div>'+
        '<div class="'+(s.pk&&(ph==='PK'||ph==='FT')?'cell pk':'')+'" style="width:'+u+'132)">'+(s.pk&&(ph==='PK'||ph==='FT')?'<small>PK</small>'+(s.pk.home|0)+' - '+(s.pk.away|0):'')+'</div>'+
        '<div class="'+(RA.length?'cell':'')+'" style="width:'+u+'170)">'+reds(RA)+'</div>'+
        '<div style="width:'+u+'8)"></div>'+
        '<div class="'+(s.add?'cell add':'')+'" style="width:'+u+'112)">'+esc(s.add||'')+'</div></div>';
    }
    return '<div class="jsb" aria-label="スコア">'+r1+r2+'</div>';
  };
  window.JUFA_SB=SB;
})();
