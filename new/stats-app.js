/* データセンター（Stats Centre）の画面（2026-12。データセンター・選手名鑑 仕様書 v1.1 第3章）
 *  数字はすべて statlib.js（公開データから同じ計算）。推測で数字を作らない。未記録は「—」、公式記録だけの指標は収録率を出す
 *  URL：?tab=overview|league|teams|players|team-compare|player-compare|records|development|methodology&season=2026&comp=2026-L1 …（前の ?v=teams なども使える） */
(function(){
'use strict';
const $=id=>document.getElementById(id),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const EN=!!(window.jufaEN&&jufaEN.on),T=(ja,en)=>EN?en:ja,ST=window.JUFA_STATS;
const QS=new URLSearchParams(location.search);
// 前のURL（?v=teams・?v=players・?sort=…）もそのまま開けるように
const TABS=[['overview','概要','Overview'],['league','リーグ','League'],['teams','チーム','Teams'],['players','選手','Players'],['team-compare','チーム比較','Team comparison'],['player-compare','選手比較','Player comparison'],['records','記録','Records'],['development','育成','Development'],['methodology','集計方法','Methodology']];
const S={tab:QS.get('tab')||(QS.get('v')==='teams'?'team-compare':QS.get('v')==='players'?'players':'overview'),season:QS.get('season')||'',comp:QS.get('comp')||QS.get('competitionId')||'',
  metric:QS.get('metric')||QS.get('sort')||'g',dir:QS.get('dir')==='asc'?'asc':'desc',q:QS.get('q')||'',club:QS.get('club')||'',pos:QS.get('pos')||'',grade:QS.get('grade')||'',min:QS.get('min')||'',
  page:+QS.get('page')||1,t1:QS.get('t1')||'',t2:QS.get('t2')||'',p1:QS.get('p1')||'',p2:QS.get('p2')||'',per90:QS.get('per90')==='1',group:QS.get('group')||'basic'};
let DATA=null,C=null,YEARS=[];
const DEF=['tab','season','comp','metric','dir','q','club','pos','grade','min','page','t1','t2','p1','p2','per90','group'];
function save(){const q=new URLSearchParams();DEF.forEach(k=>{let v=S[k];if(k==='per90')v=v?'1':'';if(k==='page'&&v===1)v='';if(k==='tab'&&v==='overview')v='';if(k==='metric'&&v==='g')v='';if(k==='dir'&&v==='desc')v='';if(k==='group'&&v==='basic')v='';if(v!==''&&v!=null)q.set(k,v);});
  history.replaceState(null,'',location.pathname+(q.toString()?'?'+q:''));}
const pct=(a,b)=>b?Math.round(a*1000/b)/10:null;
const fmt=(v,d)=>v==null?'—':(d!=null?Number(v).toFixed(d):v);
const teamName=t=>t?(EN&&jufaEN.short?jufaEN.short(t.short||t.name):t.short||t.name):'';
const teamFull=t=>t?(t.name||t.short):'';
const pName=P=>EN&&jufaEN.player?jufaEN.player(P.name,P.univ):P.name;
const color=t=>(t&&/^#[0-9a-f]{3,8}$/i.test(t.color||''))?t.color:'#666';
const pLink=(P,txt)=>'<a href="./player.html?id='+encodeURIComponent(P.id)+'&comp='+encodeURIComponent(C.id)+'&team='+encodeURIComponent(P.team)+'&name='+encodeURIComponent(P.name)+'">'+esc(txt||pName(P))+'</a>';
const tLink=(t,txt)=>'<a href="./team.html?comp='+encodeURIComponent(C.id)+'&team='+encodeURIComponent(t.id)+'">'+esc(txt||teamName(t))+'</a>';

/* ---------- 指標の辞書（仕様 3.4 の表。src：all＝全試合／off＝公式記録の試合だけ。draft＝連盟の承認待ちの定義（案）） ---------- */
const M=[
  {k:'g',ja:'得点',en:'Goals',src:'all',def:T('得点者として記録された得点。オウンゴール・PK戦は入れない','Goals credited to the scorer. Excludes own goals and penalty shoot-outs')},
  {k:'a',ja:'アシスト',en:'Assists',src:'off',def:T('公式記録にアシストとして記録されたもの','Assists recorded in the official match record')},
  {k:'ga',ja:'得点+アシスト',en:'Goals + Assists',src:'off',def:T('得点とアシストの合計（アシストは公式記録の試合だけ）','Goals plus assists (assists from official records only)')},
  {k:'app',ja:'出場',en:'Appearances',src:'off',def:T('実際にピッチに立った試合（控えで出なかった試合は入れない）','Matches actually played (unused substitutes excluded)')},
  {k:'st',ja:'先発',en:'Starts',src:'off',def:T('先発として記録された試合','Matches started')},
  {k:'sub',ja:'途中出場',en:'Sub appearances',src:'off',def:T('出場のうち先発でない試合','Appearances off the bench')},
  {k:'min',ja:'出場時間',en:'Minutes played',src:'off',def:T('公式記録の出場時間（分）。アディショナルタイムはふくまない','Official minutes played, excluding added time')},
  {k:'full',ja:'フル出場',en:'Full matches',src:'off',draft:1,def:T('その試合の試合時間をすべて出場（案）','Played the full match duration (draft)')},
  {k:'g90',ja:'90分あたり得点',en:'Goals per 90',src:'off',per90:1,def:T('得点×90÷出場時間。出場時間が最低ライン（案 270分）未満は順位外','Goals × 90 ÷ minutes. Below the minimum minutes (draft: 270) not ranked')},
  {k:'scoring',ja:'得点した試合',en:'Matches scored in',src:'all',def:T('1点以上とった試合の数','Matches with at least one goal')},
  {k:'braces',ja:'2得点試合',en:'Braces',src:'all',def:T('1試合でちょうど2点','Exactly two goals in a match')},
  {k:'hat',ja:'ハットトリック',en:'Hat-tricks',src:'all',def:T('1試合で3点以上','Three or more goals in a match')},
  {k:'streak',ja:'連続得点（出場試合）',en:'Consecutive scoring appearances',src:'off',def:T('その選手が出場した試合の列で、続けて得点した最多の数','Longest run of consecutive appearances with a goal')},
  {k:'pkg',ja:'PK得点',en:'Penalty goals',src:'all',def:T('試合中のPKの得点（PK戦は入れない）','Penalty goals in play (excl. shoot-outs)')},
  {k:'sh',ja:'シュート',en:'Shots',src:'off',def:T('公式記録の選手ごとのシュート数（前後半の合計）','Shots per player in the official record')},
  {k:'yc',ja:'警告',en:'Yellow cards',src:'all',def:T('警告の数（2枚目の警告もふくむ）','Cautions (incl. second cautions)')},
  {k:'rc',ja:'退場',en:'Red cards',src:'all',def:T('退場の数（警告2枚による退場もふくむ）','Dismissals (incl. two cautions)')},
  {k:'cs',ja:'GK完封',en:'GK clean sheets',src:'off',draft:1,gk:1,def:T('先発のGKが最後まで出て、相手の得点0（案）','Starting GK played the full match and conceded no goals (draft)')}
];
const MK=Object.fromEntries(M.map(m=>[m.k,m]));
const mLabel=m=>T(m.ja,m.en);

/* ---------- 読みこみ ---------- */
async function boot(){
  const cl=await fetch('../results/data/competitions.json',{cache:'no-cache'}).then(r=>r.json());
  YEARS=[...new Set((cl.competitions||[]).filter(c=>c&&c.id&&!/-PRE$/.test(c.id)).map(c=>String(c.year||c.id.slice(0,4))))].sort().reverse();
  if(!YEARS.includes(S.season)){if(S.season)note(T('指定の年度はありません。最新の年度を出しています。','That season does not exist. Showing the latest season.'));S.season=YEARS[0]||'';}
  await loadSeason();
}
let NOTE='';function note(s){NOTE=s;}
async function loadSeason(){
  $('out').innerHTML='<p class="empty">'+T('読み込み中…','Loading…')+'</p>';
  DATA=await ST.season(S.season);
  if(EN&&jufaEN.ready)await jufaEN.ready;
  const cs=DATA.comps;
  if(!cs.some(c=>c.id===S.comp)){if(S.comp)note(T('指定の大会は、この年度にありません。','That competition is not in this season.'));S.comp=(cs.find(c=>/-L1$/.test(c.id))||cs[0]||{}).id||'';}
  C=cs.find(c=>c.id===S.comp);
  drawBar();draw();
}
function drawBar(){
  const cn=c=>EN&&jufaEN.data?(DATA._cn=DATA._cn||{},c.name):c.name;
  $('bar').innerHTML='<label>'+T('年度','Season')+'<select id="fSeason">'+YEARS.map(y=>'<option value="'+y+'"'+(y===S.season?' selected':'')+'>'+y+T('年度',' season')+'</option>').join('')+'</select></label>'+
    '<label class="w2">'+T('大会','Competition')+'<select id="fComp">'+DATA.comps.map(c=>'<option value="'+esc(c.id)+'"'+(c.id===S.comp?' selected':'')+'>'+esc(cn(c))+'</option>').join('')+'</select></label>';
  $('fSeason').onchange=e=>{S.season=e.target.value;S.comp='';reset();loadSeason();};
  $('fComp').onchange=e=>{S.comp=e.target.value;C=DATA.comps.find(c=>c.id===S.comp);reset();note(T('大会を変えたので、大学・比較の選び直しをしました。','Filters were reset for the new competition.'));draw();};
  $('tabs').innerHTML=TABS.map(([k,ja,en])=>'<button type="button" role="tab" data-t="'+k+'" aria-selected="'+(S.tab===k)+'">'+esc(T(ja,en))+'</button>').join('');
}
function reset(){S.club='';S.t1='';S.t2='';S.p1='';S.p2='';S.page=1;}
document.addEventListener('click',e=>{const b=e.target.closest('#tabs [data-t]');if(b){S.tab=b.dataset.t;S.page=1;document.querySelectorAll('#tabs [data-t]').forEach(x=>x.setAttribute('aria-selected',String(x===b)));draw();window.scrollTo({top:$('tabs').offsetTop-70});}});

/* ---------- 共通の部品 ---------- */
function cover(){const L=C.league,n=C.finished,o=C.official;
  return '<div class="dc-cov"><b>'+esc(C.name)+'</b>　'+T('終わった試合','Finished')+' '+n+'/'+L.matches+'　'+T('公式記録','Official records')+' <b>'+o+'</b>/'+n+(n?'（'+pct(o,n)+'%）':'')+
    (o<n?'<br><small>'+T('出場・時間・アシスト・シュート・得点の時刻・GK完封は、公式記録のある '+o+' 試合だけの数字です（試合報告の試合には入っていません）。得点・警告・退場は全試合です。','Appearances, minutes, assists, shots, goal times and GK clean sheets come only from the '+o+' matches with an official record. Goals and cards include all matches.')+'</small>':'')+'</div>'+(NOTE?'<p class="dc-note">'+esc(NOTE)+'</p>':'');}
function bars(rows,opt){opt=opt||{};const mx=Math.max(1,...rows.map(r=>r[1]||0));
  return '<table class="dc-bars"><caption class="sr">'+esc(opt.cap||'')+'</caption><tbody>'+rows.map(r=>'<tr><th scope="row">'+esc(r[0])+'</th><td><span class="bar"><i style="width:'+Math.round((r[1]||0)*100/mx)+'%"></i></span></td><td class="v">'+fmt(r[1])+(r[2]?'<small>'+esc(r[2])+'</small>':'')+'</td></tr>').join('')+'</tbody></table>';}
const sec=(en,ja,body,more)=>'<section class="dc-sec"><h2><small>'+esc(en)+'</small>'+esc(T(ja,en))+'</h2>'+(more||'')+body+'</section>';
const players=()=>Object.values(DATA.players).filter(P=>P.byComp[C.id]).map(P=>Object.assign({},P,{s:P.byComp[C.id],t:teamOfP(P)}));
function teamOfP(P){const l=P.log.find(x=>x.comp===C.id);const r=P.reg.find(x=>x.comp===C.id);const tid=(r&&r.team)||(l&&l.team);return C.teams[tid]||{id:tid,short:P.univ,name:P.univ,color:P.color};}
const teams=()=>Object.values(C.teams).filter(t=>t.stats&&t.stats.p>0);

/* ---------- タブごと ---------- */
function draw(){
  save();
  if(!C){$('out').innerHTML='<p class="empty">'+T('この年度の大会がありません。','No competitions this season.')+'</p>';return;}
  const f={overview,league,teamsTab,playersTab,'team-compare':teamCompare,'player-compare':playerCompare,records,development,methodology}[S.tab==='teams'?'teamsTab':S.tab==='players'?'playersTab':S.tab]||overview;
  $('out').innerHTML=cover()+f();NOTE='';
  wire();
}
function overview(){
  const L=C.league,ps=players(),ts=teams();
  const kpi=[[T('試合','Matches'),L.done+'<small>/'+L.matches+'</small>'],[T('総得点','Goals'),L.goals],[T('1試合あたり得点','Goals per match'),fmt(L.gpm,2)],[T('引き分け','Draws'),L.draws],[T('0-0の試合','Goalless'),L.nil],[T('登録選手','Registered players'),L.players],[T('警告','Cautions'),L.cards.yc],[T('退場','Dismissals'),L.cards.rc]];
  let h='<div class="dc-kpi">'+kpi.map(k=>'<div><small>'+esc(k[0])+'</small><b>'+k[1]+'</b></div>').join('')+'</div>';
  const top=(k,n)=>{const m=MK[k],min=m.per90?ST.DEF.minMinutes:0;const L2=ST.rank(ps.map(p=>Object.assign(p,{v:p.s[k]})).filter(p=>p.v!=null&&p.v>0&&(!min||(p.s.min||0)>=min)),'v').slice(0,n||5);
    return '<div class="dc-lead"><h3>'+esc(mLabel(m))+(m.src==='off'&&C.official<C.finished?' <small>'+T('公式記録の試合','official records')+'</small>':'')+'</h3>'+(L2.length?'<ol>'+L2.map(p=>'<li style="--c:'+color(p.t)+'"><span class="r">'+p._rank+'</span><span class="n">'+pLink(p)+'<small>'+esc(teamName(p.t))+'</small></span><b>'+fmt(p.v,m.per90?2:null)+'</b></li>').join('')+'</ol>':'<p class="empty">'+T('記録がありません','No records')+'</p>')+
      '<a class="more" href="?'+new URLSearchParams({tab:'players',season:S.season,comp:C.id,metric:k})+'">'+T('すべて見る ›','View all ›')+'</a></div>';};
  h+=sec('LEADERS','指標別のトップ','<div class="dc-leads">'+['g','a','min','g90','cs','sh'].filter(k=>MK[k].src==='all'||C.official>0).map(k=>top(k)).join('')+'</div>');
  const gv=(t,k)=>k.split('.').reduce((o,x)=>o==null?null:o[x],t.stats);
  const tl=(lab,k,asc)=>{const r=ST.rank(ts.map(t=>Object.assign({},t,{v:gv(t,k)})),'v',asc?'asc':'desc').slice(0,3);return '<div class="dc-lead"><h3>'+esc(lab)+'</h3><ol>'+r.map(t=>'<li style="--c:'+color(t)+'"><span class="r">'+t._rank+'</span><span class="n">'+tLink(t)+'</span><b>'+fmt(t.v)+'</b></li>').join('')+'</ol></div>';};
  h+=sec('TEAMS','チーム','<div class="dc-leads">'+tl(T('最多得点','Most goals'),'gf')+tl(T('最少失点','Fewest conceded'),'ga',1)+tl(T('完封試合','Clean sheets'),'cs')+tl(T('最長の無敗','Longest unbeaten run'),'streak.unbeaten')+'</div>');
  return h;
}
function league(){
  const L=C.league;
  const rounds=Object.entries(L.rounds).sort((a,b)=>(+(a[0].match(/\d+/)||[999])[0])-(+(b[0].match(/\d+/)||[999])[0]));
  let h=sec('BY ROUND','節ごとの得点',bars(rounds.map(([r,v])=>[EN&&jufaEN.round?jufaEN.round(r):r,v.g,T(v.m+'試合',v.m+' matches')]),{cap:T('節ごとの得点','Goals by round')}));
  const B=ST.BANDS,lab={extra:T('延長','Extra time'),unknown:T('時刻なし','No time')};
  h+=sec('GOAL TIMES','時間帯別の得点',(C.official?bars(B.filter(b=>b!=='extra'||L.bands.extra).map(b=>[lab[b]||b.replace('-','〜')+T('分',"'"),L.bands[b]||0]),{cap:T('時間帯別の得点','Goals by time')})+'<p class="note">'+T('公式記録のある試合だけ。45分台の追加時間は前半、90分台は後半に入れています。','Official records only. First-half added time counts in 31-45, second-half in 76-90.')+'</p>':'<p class="empty">'+T('公式記録の試合がないので出せません。','Not available: no official records.')+'</p>'));
  const diff=Object.entries(L.diff).sort((a,b)=>a[0]-b[0]);
  h+=sec('MARGINS','得点差の分布',bars(diff.map(([d,n])=>[d==='0'?T('引き分け','Draw'):T(d+'点差',d+'-goal margin'),n])));
  h+=sec('SUMMARY','まとめ','<table class="dc-t"><tbody>'+[[T('少なくとも片方が無失点の試合','Matches with at least one clean sheet'),L.oneSideCs],[T('チームの完封（のべ）','Team clean sheets (total)'),L.csTeam],[T('0-0の試合','Goalless draws'),L.nil],[T('最多得点の試合','Highest-scoring match'),L.maxGoals?L.maxGoals.t+T('点',' goals')+' <a href="./results.html?comp='+encodeURIComponent(C.id)+'&match='+encodeURIComponent(L.maxGoals.mid)+'">'+T('試合 ›','Match ›')+'</a>':'—'],[T('残りの試合','Remaining matches'),L.left]].map(r=>'<tr><th scope="row" class="l">'+esc(r[0])+'</th><td>'+r[1]+'</td></tr>').join('')+'</tbody></table>');
  h+=sec('VENUES','会場ごとの試合',bars(Object.entries(L.venues).sort((a,b)=>b[1]-a[1]).slice(0,15).map(([v,n])=>[EN&&jufaEN.venue?jufaEN.venue(v):v,n])));
  return h;
}
const TG={basic:[T('基本','Basic'),[['p',T('試合','P')],['w',T('勝','W')],['d',T('分','D')],['l',T('敗','L')],['pts',T('勝点','Pts')],['gf',T('得点','GF')],['ga',T('失点','GA')],['gd',T('得失点差','GD')],['winRate',T('勝率%','Win%')],['ppg',T('勝点/試合','Pts/M')]]],
  attack:[T('攻撃','Attack'),[['gf',T('得点','GF')],['gfpg',T('1試合あたり','Per match')],['fts',T('無得点の試合','Failed to score')],['multi',T('2点以上の試合','2+ goals')],['sh',T('シュート*','Shots*')],['ck',T('CK*','Corners*')]]],
  defence:[T('守備','Defence'),[['ga',T('失点','GA')],['gapg',T('1試合あたり','Per match')],['cs',T('完封','Clean sheets')],['csRate',T('完封率%','CS%')],['shA',T('被シュート*','Shots against*')]]],
  flow:[T('試合展開','Game state'),[['timed',T('時刻のそろった試合*','Timed matches*')],['first',T('先制*','Scored first*')],['firstWinRate',T('先制後の勝率%*','Win% after scoring first*')],['conceded1st',T('先制された*','Conceded first*')],['conceded1stWon',T('先制されて勝ち*','Won after conceding first*')],['comeback',T('逆転勝ち*','Comebacks*')]]],
  streak:[T('連続','Streaks'),[['s.win',T('最長連勝','Longest win run')],['s.unbeaten',T('最長無敗','Unbeaten')],['s.lose',T('最長連敗','Losing run')],['s.scoring',T('連続得点','Scoring run')],['s.clean',T('連続無失点','Clean-sheet run')],['form',T('直近5試合','Last 5')]]],
  squad:[T('選手起用','Squad'),[['players',T('出場した選手*','Players used*')],['starters',T('先発した選手*','Starters used*')]]]};
function teamsTab(){
  const g=TG[S.group]?S.group:'basic',[lab,cols]=TG[g];const ts=teams().sort((a,b)=>b.stats.pts-a.stats.pts||b.stats.gd-a.stats.gd||b.stats.gf-a.stats.gf);
  const val=(t,k)=>k==='form'?(t.stats.form||[]).map(f=>'<i class="fm '+f.res+'" title="'+esc(f.gf+'-'+f.ga)+'">'+esc(T({W:'○',D:'△',L:'●'}[f.res],f.res))+'</i>').join(''):k.startsWith('s.')?t.stats.streak[k.slice(2)]:fmt(t.stats[k]);
  let h='<div class="dc-chips" role="tablist">'+Object.entries(TG).map(([k,v])=>'<button type="button" data-g="'+k+'" aria-pressed="'+(k===g)+'">'+esc(v[0])+'</button>').join('')+'</div>';
  h+='<div class="dc-tw"><table class="dc-t"><caption class="sr">'+esc(lab)+'</caption><thead><tr><th class="l nm">'+T('チーム','Team')+'</th>'+cols.map(c=>'<th scope="col">'+esc(c[1])+'</th>').join('')+'</tr></thead><tbody>'+
    ts.map(t=>'<tr style="--c:'+color(t)+'"><td class="l nm cc">'+tLink(t)+'</td>'+cols.map(c=>'<td>'+val(t,c[0])+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
  if(cols.some(c=>/\*/.test(c[1])))h+='<p class="note">'+T('* は公式記録のある試合だけの数字です（その大会の公式記録 '+C.official+'/'+C.finished+' 試合）。','* Official-record matches only ('+C.official+'/'+C.finished+' matches).')+'</p>';
  return sec('TEAM STATS','チームスタッツ',h);
}
function playersTab(){
  const m=MK[S.metric]||MK.g,min=S.min!==''?+S.min:(m.per90?ST.DEF.minMinutes:0),q=ST.nm(S.q).toLowerCase();
  const ps=players();const unis=[...new Set(ps.map(p=>teamName(p.t)))].sort((a,b)=>a.localeCompare(b,'ja'));
  let L=ps.filter(p=>(!S.club||teamName(p.t)===S.club)&&(!S.pos||pos(p)===S.pos)&&(!S.grade||grade(p)===S.grade)&&(!min||(p.s.min||0)>=min)&&(!q||ST.nm(p.name).includes(q)||ST.nm(p.kana).includes(q)||ST.nm(pName(p)).toLowerCase().includes(q))&&(!m.gk||p.log.some(l=>l.gk&&l.comp===C.id)))
    .map(p=>Object.assign(p,{v:p.s[m.k]}));
  L=ST.rank(L,'v',S.dir);
  const per=50,pages=Math.max(1,Math.ceil(L.length/per));if(S.page>pages)S.page=pages;const pg=L.slice((S.page-1)*per,S.page*per);
  const opt=(id,lab,vals,cur)=>'<label>'+esc(lab)+'<select id="'+id+'"><option value="">'+T('すべて','All')+'</option>'+vals.map(v=>'<option'+(v===cur?' selected':'')+'>'+esc(v)+'</option>').join('')+'</select></label>';
  let h='<div class="dc-filter"><label class="w2">'+T('指標','Metric')+'<select id="fMetric">'+M.map(x=>'<option value="'+x.k+'"'+(x.k===m.k?' selected':'')+'>'+esc(mLabel(x))+(x.src==='off'?' *':'')+'</option>').join('')+'</select></label>'+
    '<label class="w2">'+T('名前','Name')+'<input type="search" id="fQ" value="'+esc(S.q)+'" autocomplete="off"></label>'+opt('fClub',T('大学','Club'),unis,S.club)+opt('fPos',T('ポジション','Position'),['GK','DF','MF','FW'],S.pos)+
    opt('fGrade',T('学年','Year'),['1','2','3','4'].filter(g=>ps.some(p=>grade(p)===g)),S.grade)+
    '<label>'+T('出場時間','Minutes')+'<select id="fMin">'+[['',T('指標の決まり','Metric default')],['0',T('しぼらない','Any')],['90','90+'],['270','270+'],['450','450+'],['900','900+']].map(([v,l])=>'<option value="'+v+'"'+(v===S.min?' selected':'')+'>'+esc(l)+'</option>').join('')+'</select></label></div>';
  h+='<p class="dc-def"><b>'+esc(mLabel(m))+'</b>：'+esc(m.def)+(m.draft?' <span class="draft">'+T('定義は案（連盟の承認待ち）','Draft definition')+'</span>':'')+(min?'　'+T('出場 '+min+' 分以上の選手だけ','Players with '+min+'+ minutes'):'')+'</p>';
  h+='<p class="dc-n">'+T(L.length+'人','('+L.length+' players)')+'</p>';
  const cols=[['app',T('出場','Apps')],['min',T('時間','Min')],['g',T('得点','G')],['a',T('アシスト','A')]];
  h+=L.length?'<div class="dc-tw"><table class="dc-t"><caption class="sr">'+esc(mLabel(m))+'</caption><thead><tr><th>#</th><th class="l nm">'+T('選手','Player')+'</th><th class="l">'+T('大学','Club')+'</th><th>Pos</th><th><button type="button" data-sort="'+m.k+'" aria-sort="'+(S.dir==='asc'?'ascending':'descending')+'">'+esc(mLabel(m))+'</button></th>'+cols.filter(c=>c[0]!==m.k).map(c=>'<th>'+esc(c[1])+'</th>').join('')+'<th>'+T('記録のある試合','Recorded')+'</th><th>'+T('比較','Compare')+'</th></tr></thead><tbody>'+
    pg.map(p=>'<tr style="--c:'+color(p.t)+'"><td class="rk">'+fmt(p._rank)+'</td><td class="l nm cc">'+pLink(p)+'</td><td class="l">'+esc(teamName(p.t))+'</td><td>'+esc(pos(p))+'</td><td class="hl">'+fmt(p.v,m.per90?2:null)+'</td>'+cols.filter(c=>c[0]!==m.k).map(c=>'<td>'+fmt(p.s[c[0]])+'</td>').join('')+'<td>'+(p.s.off)+'/'+p.s.games+'</td><td><button type="button" class="cmp" data-p="'+esc(p.id)+'" aria-label="'+esc(pName(p))+T('をくらべる',' compare')+'">＋</button></td></tr>').join('')+'</tbody></table></div>':
    '<p class="empty">'+T('条件に合う選手がいません。','No players match.')+'</p>';
  if(pages>1)h+='<div class="dc-pg">'+Array.from({length:pages},(_,i)=>'<button type="button" data-page="'+(i+1)+'" aria-current="'+(i+1===S.page?'page':'false')+'">'+(i+1)+'</button>').join('')+'</div>';
  h+='<p class="note">'+T('* の指標と「出場・時間・アシスト」は、公式記録のある試合だけの数字です。「—」は記録がないこと（0ではありません）。「記録のある試合」は、その選手の試合のうち公式記録のある試合の数です。','Metrics with * and apps/minutes/assists are from official records only. "—" means not recorded (not zero).')+'</p>';
  return sec('PLAYER STATS','選手スタッツ・ランキング',h);
}
const pos=p=>{const r=p.reg.find(x=>x.comp===C.id);const l=p.log.find(x=>x.comp===C.id&&x.gk);return (r&&r.pos)||(l?'GK':'');};
const grade=p=>{const r=p.reg.find(x=>x.comp===C.id);return r&&r.grade?String(r.grade):'';};

function teamCompare(){
  const ts=teams().sort((a,b)=>teamName(a).localeCompare(teamName(b),'ja'));if(ts.length<2)return '<p class="empty">'+T('くらべるチームがありません。','No teams to compare.')+'</p>';
  if(!ts.some(t=>t.id===S.t1))S.t1=ts[0].id;if(!ts.some(t=>t.id===S.t2)||S.t2===S.t1)S.t2=(ts.find(t=>t.id!==S.t1)).id;save();
  const A=C.teams[S.t1],B=C.teams[S.t2],sel=(id,v)=>'<select id="'+id+'">'+ts.map(t=>'<option value="'+esc(t.id)+'"'+(t.id===v?' selected':'')+'>'+esc(teamFull(t))+'</option>').join('')+'</select>';
  let ca=color(A),cb=color(B);if(ca===cb||ca==='#666'&&cb==='#666'){ca='#D80019';cb='#1976D2';}
  const rows=[[T('勝点','Points'),'pts'],[T('試合','Played'),'p'],[T('勝','Won'),'w'],[T('分','Drawn'),'d'],[T('敗','Lost'),'l'],[T('得点','Goals for'),'gf'],[T('失点','Goals against'),'ga'],[T('勝率%','Win %'),'winRate'],[T('完封','Clean sheets'),'cs'],[T('無得点の試合','Failed to score'),'fts'],[T('最長の無敗','Longest unbeaten'),'s.unbeaten'],[T('先制*','Scored first*'),'first'],[T('先制後の勝率%*','Win% after scoring first*'),'firstWinRate'],[T('シュート*','Shots*'),'sh']];
  const v=(t,k)=>k.startsWith('s.')?t.stats.streak[k.slice(2)]:t.stats[k];
  const line=([l,k])=>{const a=v(A,k),b=v(B,k),mx=Math.max(Math.abs(a||0),Math.abs(b||0),1);
    return '<div class="r"><b>'+fmt(a)+'</b><div><div class="lb">'+esc(l)+'</div><div class="bars"><span><i style="width:'+Math.round(Math.abs(a||0)/mx*100)+'%;background:'+ca+'"></i></span><span><i style="width:'+Math.round(Math.abs(b||0)/mx*100)+'%;background:'+cb+'"></i></span></div></div><b>'+fmt(b)+'</b></div>';};
  const h2h=C.matches.filter(m=>m.done&&((m.home===A.id&&m.away===B.id)||(m.home===B.id&&m.away===A.id)));
  let h='<div class="dc-filter"><label class="w2">'+T('チーム1','Team 1')+sel('fT1',S.t1)+'</label><label class="w2">'+T('チーム2','Team 2')+sel('fT2',S.t2)+'</label></div>';
  h+='<div class="dc-cmp"><div class="key"><span><i style="background:'+ca+'"></i>'+tLink(A,teamFull(A))+'</span><span><i style="background:'+cb+'"></i>'+tLink(B,teamFull(B))+'</span></div>'+rows.map(line).join('')+'</div>';
  h+='<p class="note">'+T('棒の長さは、2チームの同じ物差し（0から）。失点・敗戦の多い少ないで色は変えません。* は公式記録のある試合だけ。','Bars share one zero-based scale. * official records only.')+'</p>';
  h+=sec('HEAD TO HEAD','この大会での対戦',h2h.length?'<ul class="dc-h2h">'+h2h.map(m=>'<li><a href="./results.html?comp='+encodeURIComponent(C.id)+'&match='+encodeURIComponent(m.id)+'">'+esc(m.date)+'　'+esc(teamName(C.teams[m.home]))+' '+m.hs+' - '+m.as+' '+esc(teamName(C.teams[m.away]))+'</a></li>').join('')+'</ul>':'<p class="empty">'+T('この大会では対戦がありません。','No meetings in this competition.')+'</p>');
  return sec('TEAM COMPARISON','チーム比較',h);
}
function playerCompare(){
  const ps=players().sort((a,b)=>(b.s.g-a.s.g)||((b.s.min||0)-(a.s.min||0)));if(ps.length<2)return '<p class="empty">'+T('くらべる選手がいません。','No players.')+'</p>';
  const cmpList=getCmp().filter(id=>ps.some(p=>p.id===id));
  if(!ps.some(p=>p.id===S.p1))S.p1=cmpList[0]||ps[0].id;if(!ps.some(p=>p.id===S.p2)||S.p2===S.p1)S.p2=cmpList.find(x=>x!==S.p1)||ps.find(p=>p.id!==S.p1).id;save();
  const A=ps.find(p=>p.id===S.p1),B=ps.find(p=>p.id===S.p2);
  const dl='<datalist id="dlP">'+ps.map(p=>'<option value="'+esc(pName(p)+'（'+teamName(p.t)+'）')+'" data-id="'+esc(p.id)+'">').join('')+'</datalist>';
  const pick=(id,P)=>'<input id="'+id+'" list="dlP" value="'+esc(pName(P)+'（'+teamName(P.t)+'）')+'" autocomplete="off">';
  const ks=['app','st','min','full','g','a','g90','sh','scoring','yc','rc','cs'];
  const val=(P,k)=>{const m=MK[k];if(m.gk&&!P.log.some(l=>l.gk&&l.comp===C.id))return 'N/A';let v=P.s[k];if(S.per90&&!m.per90&&['g','a','sh','yc','rc','st'].includes(k))v=P.s.min>0&&v!=null?Math.round(v*9000/P.s.min)/100:null;return v;};
  let ca=color(A.t),cb=color(B.t);if(ca===cb){ca='#D80019';cb='#1976D2';}
  const line=k=>{const m=MK[k],a=val(A,k),b=val(B,k),na=typeof a==='number'?a:0,nb=typeof b==='number'?b:0,mx=Math.max(na,nb,1);
    const dp=(m.per90||S.per90)&&typeof a==='number'?2:null,dq=(m.per90||S.per90)&&typeof b==='number'?2:null;
    return '<div class="r"><b>'+fmt(a,dp)+'</b><div><div class="lb">'+esc(mLabel(m))+(m.src==='off'?' *':'')+'</div><div class="bars"><span><i style="width:'+Math.round(na/mx*100)+'%;background:'+ca+'"></i></span><span><i style="width:'+Math.round(nb/mx*100)+'%;background:'+cb+'"></i></span></div></div><b>'+fmt(b,dq)+'</b></div>';};
  const last5=P=>P.log.filter(l=>l.comp===C.id&&l.app===1).slice(-5).map(l=>'<i class="fm '+l.res+'" title="'+esc(l.date)+'">'+(l.g?'⚽'+l.g:esc(T({W:'○',D:'△',L:'●'}[l.res],l.res)))+'</i>').join('')||'—';
  let h=dl+'<div class="dc-filter"><label class="w2">'+T('選手1','Player 1')+pick('fP1',A)+'</label><label class="w2">'+T('選手2','Player 2')+pick('fP2',B)+'</label><label><span><input type="checkbox" id="fPer90"'+(S.per90?' checked':'')+'> '+T('90分あたり','Per 90')+'</span></label></div>';
  h+='<div class="dc-cmp"><div class="key"><span><i style="background:'+ca+'"></i>'+pLink(A)+'<small>'+esc(teamName(A.t))+'・'+esc(pos(A))+'</small></span><span><i style="background:'+cb+'"></i>'+pLink(B)+'<small>'+esc(teamName(B.t))+'・'+esc(pos(B))+'</small></span></div>'+ks.map(line).join('')+
    '<div class="r"><span>'+last5(A)+'</span><div class="lb">'+T('直近5出場','Last 5 appearances')+'</div><span style="text-align:right">'+last5(B)+'</span></div></div>';
  h+='<p class="note">'+T('同じ大会（'+esc(C.name)+'）の数字です。* は公式記録のある試合だけ（'+A.s.off+'/'+A.s.games+' 試合・'+B.s.off+'/'+B.s.games+' 試合）。GK完封は GK として出た選手だけ（それ以外は N/A）。90分あたりは、出場時間がある選手だけ。','Same competition. * official records only. GK clean sheets N/A for outfield players.')+'</p>';
  return sec('PLAYER COMPARISON','選手比較',h);
}
function records(){
  const ps=players(),L=[];
  ps.forEach(p=>p.log.filter(l=>l.comp===C.id&&l.g>=3).forEach(l=>L.push({p,l})));
  const ms=C.matches.filter(m=>m.done).sort((a,b)=>(b.hs+b.as)-(a.hs+a.as)).slice(0,5);
  const ts=teams();const st=(lab,k)=>{const r=ST.rank(ts.map(t=>Object.assign({},t,{v:t.stats.streak[k]})),'v').slice(0,3);return '<div class="dc-lead"><h3>'+esc(lab)+'</h3><ol>'+r.map(t=>'<li style="--c:'+color(t)+'"><span class="r">'+t._rank+'</span><span class="n">'+tLink(t)+'</span><b>'+t.v+'</b></li>').join('')+'</ol></div>';};
  let h=sec('HAT-TRICKS','ハットトリック',L.length?'<ul class="dc-h2h">'+L.map(({p,l})=>'<li>'+pLink(p)+'（'+esc(teamName(p.t))+'）　'+l.g+T('点','')+'　vs '+esc(teamName(C.teams[l.opp]))+'　<a href="./results.html?comp='+encodeURIComponent(C.id)+'&match='+encodeURIComponent(l.mid)+'">'+esc(l.date)+'</a></li>').join('')+'</ul>':'<p class="empty">'+T('この大会ではありません。','None in this competition.')+'</p>');
  h+=sec('HIGH SCORING','得点の多かった試合','<ul class="dc-h2h">'+ms.map(m=>'<li><a href="./results.html?comp='+encodeURIComponent(C.id)+'&match='+encodeURIComponent(m.id)+'">'+esc(teamName(C.teams[m.home]))+' '+m.hs+' - '+m.as+' '+esc(teamName(C.teams[m.away]))+'</a>　'+esc(m.date)+'</li>').join('')+'</ul>');
  h+=sec('STREAKS','連続記録（この大会）','<div class="dc-leads">'+st(T('最長連勝','Longest winning run'),'win')+st(T('最長無敗','Longest unbeaten run'),'unbeaten')+st(T('連続得点','Scoring run'),'scoring')+st(T('連続無失点','Clean-sheet run'),'clean')+'</div>');
  h+=sec('ALL-TIME','歴代・通算','<p>'+T('年度をまたいだ優勝回数・1部の順位の移り変わり・1部の通算成績は、歴代成績のページにあります。','Titles across seasons and the all-time Division 1 table are on the History page.')+' <a href="./history.html?x=all#xsSec">'+T('歴代成績へ ›','History ›')+'</a></p><p class="note">'+T('2025年度以前の記録には選手IDがないため、選手の通算記録は2026年度からです（同姓同名を自動でまとめないため）。','Player career totals start in 2026: earlier records have no player IDs.')+'</p>');
  return h;
}
function development(){
  const ps=players();const reg=ps.filter(p=>p.reg.some(r=>r.comp===C.id));
  const cnt=f=>{const o={};reg.forEach(p=>{const k=f(p)||T('未登録','Not recorded');o[k]=(o[k]||0)+1;});return Object.entries(o).sort((a,b)=>b[1]-a[1]);};
  let h=sec('BY YEAR','学年ごとの登録選手',bars(cnt(p=>grade(p)?T(grade(p)+'年','Year '+grade(p)):'').map(r=>r)),'');
  const by=(f)=>{const o={};ps.forEach(p=>{const k=f(p);if(!k)return;const x=o[k]=o[k]||{n:0,min:0,g:0,app:0};x.n++;x.min+=p.s.min||0;x.g+=p.s.g||0;x.app+=p.s.app||0;});return o;};
  const gy=by(p=>grade(p));h+=Object.keys(gy).length?sec('YEAR SPLIT','学年ごとの出場時間・得点','<table class="dc-t"><thead><tr><th class="l">'+T('学年','Year')+'</th><th>'+T('選手','Players')+'</th><th>'+T('出場時間*','Min*')+'</th><th>'+T('得点','Goals')+'</th></tr></thead><tbody>'+Object.entries(gy).sort().map(([k,v])=>'<tr><td class="l">'+esc(T(k+'年','Year '+k))+'</td><td>'+v.n+'</td><td>'+v.min+'</td><td>'+v.g+'</td></tr>').join('')+'</tbody></table>'):'';
  h+=sec('BY POSITION','ポジションごとの登録選手',bars(cnt(p=>pos(p))));
  // 出身校：最低人数（案 5人）未満は「その他」にまとめる。空は「未登録」
  const sc={};let other=0,unknown=0;reg.forEach(p=>{if(!p.school){unknown++;return;}sc[p.school]=(sc[p.school]||0)+1;});
  const rows=Object.entries(sc).filter(([,n])=>n>=5).sort((a,b)=>b[1]-a[1]);Object.entries(sc).forEach(([,n])=>{if(n<5)other+=n;});
  h+=sec('ALMA MATER','出身校',(rows.length?bars(rows):'<p class="empty">'+T('5人以上の出身校はまだありません。','No school with 5+ players yet.')+'</p>')+
    '<p class="note">'+T('出身校が分かっている選手 '+(reg.length-unknown)+' 人／登録 '+reg.length+' 人（未登録 '+unknown+' 人）。5人未満の学校は「その他」（'+other+' 人）。出身校は高校まで。出身校は2027年度の年度登録から入ります。','School known for '+(reg.length-unknown)+' of '+reg.length+' players. Schools with fewer than 5 players are grouped as Other ('+other+').')+'</p>');
  return h;
}
function methodology(){
  let h=sec('DEFINITIONS','指標の定義','<div class="dc-tw"><table class="dc-t"><thead><tr><th class="l">'+T('指標','Metric')+'</th><th class="l">'+T('定義','Definition')+'</th><th class="l">'+T('対象の試合','Matches')+'</th></tr></thead><tbody>'+
    M.map(m=>'<tr><td class="l"><b>'+esc(mLabel(m))+'</b>'+(m.draft?' <span class="draft">'+T('案','Draft')+'</span>':'')+'</td><td class="l wrap">'+esc(m.def)+'</td><td class="l">'+(m.src==='off'?T('公式記録のある試合','Official records'):T('全試合','All matches'))+'</td></tr>').join('')+'</tbody></table></div>');
  h+=sec('COVERAGE','大会ごとの収録率（'+S.season+'年度）','<div class="dc-tw"><table class="dc-t"><thead><tr><th class="l">'+T('大会','Competition')+'</th><th>'+T('終わった試合','Finished')+'</th><th>'+T('公式記録','Official')+'</th><th>'+T('収録率','Coverage')+'</th></tr></thead><tbody>'+
    DATA.comps.map(c=>'<tr><td class="l">'+esc(c.name)+'</td><td>'+c.finished+'</td><td>'+c.official+'</td><td>'+(c.finished?pct(c.official,c.finished)+'%':'—')+'</td></tr>').join('')+'</tbody></table></div>');
  h+=sec('RULES','集計のきまり','<ul class="dc-rules">'+[
    T('数字は、連盟の大会運営システムが公開している記録（公式記録・試合報告）から自動で出しています。手で直していません。','All figures are calculated automatically from published official records and match reports.'),
    T('「—」は記録がないこと（0ではありません）。率は、分母が0のとき出しません。','"—" means not recorded (not zero). Rates are not shown when the denominator is zero.'),
    T('大会・部・年度を混ぜて合計しません。','Competitions and seasons are never mixed.'),
    T('同じ順位は 1,2,2,4 の形（案）。公式の順位表・得点王は、それぞれの大会の規程による公式の発表が正しいものです。','Ties ranked 1,2,2,4 (draft). Official tables and top scorers follow competition rules.'),
    T('90分あたりの指標は、出場時間 '+ST.DEF.minMinutes+' 分以上（案）の選手だけ順位をつけます。','Per-90 rankings require '+ST.DEF.minMinutes+'+ minutes (draft).'),
    T('枠内シュート・セーブ・パス・xG などは、記録していないので出していません。','Shots on target, saves, passes and xG are not recorded and are not shown.')].map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>');
  return h;
}

/* ---------- 比較のリスト（この端末にだけ覚える） ---------- */
function getCmp(){try{return JSON.parse(localStorage.getItem('jufa:cmp')||'[]').slice(-4);}catch(_){return [];}}
function addCmp(id){const a=getCmp().filter(x=>x!==id);a.push(id);try{localStorage.setItem('jufa:cmp',JSON.stringify(a.slice(-4)));}catch(_){}}

/* ---------- 入力 ---------- */
function wire(){
  const on=(id,ev,f)=>{const e=$(id);if(e)e[ev]=f;};
  on('fMetric','onchange',e=>{S.metric=e.target.value;S.dir=(MK[S.metric]||{}).asc?'asc':'desc';S.page=1;draw();});
  let qt=0;on('fQ','oninput',e=>{clearTimeout(qt);qt=setTimeout(()=>{S.q=e.target.value.trim();S.page=1;draw();const x=$('fQ');if(x){x.focus();x.setSelectionRange(x.value.length,x.value.length);}},250);});
  [['fClub','club'],['fPos','pos'],['fGrade','grade'],['fMin','min'],['fT1','t1'],['fT2','t2']].forEach(([id,k])=>on(id,'onchange',e=>{S[k]=e.target.value;S.page=1;draw();}));
  on('fPer90','onchange',e=>{S.per90=e.target.checked;draw();});
  ['fP1','fP2'].forEach((id,i)=>on(id,'onchange',e=>{const o=[...document.querySelectorAll('#dlP option')].find(x=>x.value===e.target.value);if(o){S[i?'p2':'p1']=o.dataset.id;draw();}}));
  document.querySelectorAll('[data-g]').forEach(b=>b.onclick=()=>{S.group=b.dataset.g;draw();});
  document.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>{S.page=+b.dataset.page;draw();});
  document.querySelectorAll('[data-sort]').forEach(b=>b.onclick=()=>{S.dir=S.dir==='asc'?'desc':'asc';draw();});
  document.querySelectorAll('.cmp[data-p]').forEach(b=>b.onclick=()=>{addCmp(b.dataset.p);const l=getCmp();S.p1=l[l.length-2]||S.p1;S.p2=l[l.length-1];if(l.length>=2){S.tab='player-compare';drawBar();draw();}else{b.textContent='✓';b.disabled=true;}});
}
boot().catch(e=>{console.error(e);$('out').innerHTML='<p class="empty">'+T('読み込めませんでした。時間をおいて、もう一度開いてください。','Could not load the data. Please try again later.')+'</p>';});
})();
