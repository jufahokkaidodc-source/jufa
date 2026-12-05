/* データセンター・選手名鑑の集計（2026-12。データセンター・選手名鑑 仕様書 v1.1）
 *  公開データ（../results/data/〈大会〉.json・〈大会〉-matches.json・〈大会〉-roster.json）だけから、同じ計算で
 *  選手（試合ごとの記録 → 大会ごと・年度の合計）・チーム・リーグの数字を作る。推測で数字を作らない。
 *  ・0 は「記録があって0」、null は「記録がない（未記録）」。率は分母が0なら null
 *  ・出場・時間・アシスト・シュート・得点の時刻・GK完封は「公式記録のある試合」だけ（試合報告には入っていない）。cov で収録率を出す
 *  ・得点・警告・退場は試合報告もふくむ全試合。PK戦の得点は入れない。オウンゴールは得点者の得点にしない
 *  ・2026-12 連盟決定：GK完封＝GKとしてフル出場して失点0／フル出場＝その試合の試合時間をすべて出場／90分あたりの最低出場時間 270分／同じ順位 1,2,2,4／出身校の集計は5人以上
 *  使い方：const S = await JUFA_STATS.season(2026); S.players / S.teams / S.comps / S.league(compId) … */
(function(){
  var BASE='../results/data/',MEMO={};
  var nm=function(s){return String(s||'').normalize('NFKC').replace(/[\s　]/g,'');};
  var get=function(f){return MEMO[f]||(MEMO[f]=fetch(BASE+f,{cache:'no-cache'}).then(function(r){if(!r.ok)throw new Error(r.status);return r.json();}));};
  var num=function(v){var x=parseInt(String(v==null?'':v).replace(/[^\d]/g,''),10);return isNaN(x)?null:x;};
  // 得点の時刻：'45+2' → 45（前半）、'90+3' → 90（後半）、'HT'・空 → null
  var minuteOf=function(v){var m=String(v||'').match(/^(\d+)/);return m?+m[1]:null;};
  var DEF={minMinutes:270,gkFull:true};
  // 15分ごとの帯（45+は前半の最後、90+は後半の最後、延長は別）
  var BANDS=[[1,15],[16,30],[31,45],[46,60],[61,75],[76,90]];
  var bandOf=function(min,half){if(min==null)return 'unknown';if(half==='extra'||min>90&&half!=='second')return 'extra';
    if(min>45&&half==='first')return '31-45';for(var i=0;i<BANDS.length;i++)if(min>=BANDS[i][0]&&min<=BANDS[i][1])return BANDS[i][0]+'-'+BANDS[i][1];return min>90?'76-90':'unknown';};

  async function season(year){
    year=String(year);
    var cl=await get('competitions.json');
    var comps=(cl.competitions||[]).filter(function(c){return c&&c.id&&String(c.year||c.id.slice(0,4))===year&&!/-PRE$/.test(c.id);});
    var loaded=await Promise.all(comps.map(function(c){return Promise.all([get(encodeURIComponent(c.id)+'.json').catch(function(){return null;}),get(encodeURIComponent(c.id)+'-matches.json').catch(function(){return null;}),get(encodeURIComponent(c.id)+'-roster.json').catch(function(){return null;})]).then(function(a){return {c:c,d:a[0],md:a[1],ro:a[2]};});}));
    var S={year:year,comps:[],players:{},teams:{},matches:{},def:DEF};
    loaded.forEach(function(x){if(x.d)build(S,x);});
    finish(S);
    return S;
  }

  function build(S,x){
    var c=x.c,d=x.d,det=(x.md&&x.md.details)||{};
    var C={id:c.id,name:(d.competition&&d.competition.name)||c.name,format:c.format||'',year:S.year,matches:[],finished:0,official:0,report:0,teams:{},groups:d.groups||[],scorers:d.scorers||[],awards:d.awards||[]};
    S.comps.push(C);
    // 名簿：チームID → 色・大学、選手ID・名前
    var nameToId={};
    ((x.ro&&x.ro.teams)||[]).forEach(function(t){if(!t.team)return;var col=(t.profile&&t.profile.color)||'';
      C.teams[t.team.id]={id:t.team.id,name:t.team.name,short:t.team.short,univ:t.team.univ||t.team.name,color:col,hidden:t.hidden===true};
      (t.players||[]).forEach(function(p){if(!p||!p.name)return;var pid=p.id||(t.team.id+'|'+nm(p.name));nameToId[t.team.id+'|'+nm(p.name)]=pid;
        var P=player(S,pid,p.name);P.kana=P.kana||p.kana||'';P.photo=P.photo||p.photo||'';P.school=P.school||p.school||'';
        P.reg.push({comp:c.id,team:t.team.id,univ:t.team.univ||t.team.name,no:p.no||'',pos:p.pos||'',grade:p.grade||'',color:col});});});
    (d.playerStats||[]).forEach(function(st){(st.players||[]).forEach(function(p){if(p.id)nameToId[st.team.id+'|'+nm(p.name)]=p.id;});
      if(!C.teams[st.team.id])C.teams[st.team.id]={id:st.team.id,name:st.team.name,short:st.team.short,univ:st.team.univ||st.team.name,color:''};});
    var pidOf=function(teamId,name){return nameToId[teamId+'|'+nm(name)]||null;};
    // 出場の記録（公式記録）：playerStats.log
    var logOf={};(d.playerStats||[]).forEach(function(st){(st.players||[]).forEach(function(p){var id=p.id||pidOf(st.team.id,p.name);if(!id)return;
      Object.keys(p.log||{}).forEach(function(mid){var L=p.log[mid];if(!('st' in L)&&!('min' in L))return; // 得点・警告だけの記録（試合報告など）は出場にしない
        (logOf[mid]=logOf[mid]||{})[id]={st:!!L.st,min:L.min==null?null:+L.min,team:st.team.id,pos:p.pos||'',no:p.no||''};});});});
    (d.matches||[]).forEach(function(m){
      if(!m.home||!m.away)return;
      [m.home,m.away].forEach(function(t){if(!C.teams[t.id])C.teams[t.id]={id:t.id,name:t.name,short:t.short,univ:t.univ||t.name,color:''};});
      var done=!!(m.score&&m.status==='finished'),dt=det[m.matchId]||null,src=done&&dt?dt.source:null;
      var M={id:m.matchId,comp:c.id,date:m.date||'',ko:m.kickoff||'',round:m.round||'',venue:m.venue||'',home:m.home.id,away:m.away.id,done:done,
        hs:done?+m.score.home:null,as:done?+m.score.away:null,pk:m.score&&m.score.pk||null,et:!!(m.score&&m.score.extraTime),source:src,duration:90,goals:[],cards:[],lineups:null,stats:null};
      if(dt){var du=num(dt.info&&dt.info.duration);if(du)M.duration=du;
        M.goals=(dt.goals||[]).map(function(g){var team=g.side==='home'?M.home:M.away;return {team:team,min:minuteOf(g.minute),raw:g.minute||'',sort:g.sort,scorer:g.scorer||'',assist:g.assist||'',type:g.type||'',og:!!g.og||g.type==='オウンゴール',pk:g.type==='PK',
          pid:g.og?null:pidOf(team,g.scorer),aid:g.assist?pidOf(team,g.assist):null};});
        M.cards=(dt.cards||[]).map(function(k){var team=k.side==='home'?M.home:M.away;return {team:team,min:minuteOf(k.minute),pid:k.playerId||pidOf(team,k.name),name:k.name,kind:k.kind,second:!!k.second};});
        if(dt.source==='official'){M.lineups=dt.lineups||null;M.stats=dt.stats||null;M.halves=dt.halves||null;}}
      // 前後半：前半の得点数から、時刻のない得点も前半・後半に分ける（時刻があれば時刻）
      if(M.halves&&M.halves.first){var h1={};h1[M.home]=M.halves.first[0];h1[M.away]=M.halves.first[1];var cnt={};
        M.goals.slice().sort(function(a,b){return (a.sort||0)-(b.sort||0);}).forEach(function(g){cnt[g.team]=(cnt[g.team]||0)+1;g.half=cnt[g.team]<=(h1[g.team]||0)?'first':(M.et&&g.min!=null&&g.min>90?'extra':'second');});}
      C.matches.push(M);S.matches[M.id]=M;
      if(!done)return;
      C.finished++;if(src==='official')C.official++;else C.report++;
      // 試合ごとの選手の記録
      var rows={};var row=function(pid,team){if(!pid)return null;return rows[pid]=rows[pid]||{pid:pid,team:team,app:null,st:null,min:null,g:0,pkg:0,a:null,sh:null,yc:0,rc:0,cs:null,gk:false};};
      var lg=logOf[M.id]||{};
      if(src==='official'){
        Object.keys(lg).forEach(function(pid){var l=lg[pid],r=row(pid,l.team);r.app=1;r.st=l.st?1:0;r.min=l.min;r.a=0;r.sh=0;r.gk=l.pos==='GK';});
        // シュート（前後半）・GK：先発のGKが最後まで出て、相手の得点0 → 完封（2026-12 連盟決定）
        ['home','away'].forEach(function(sd){var L=M.lineups&&M.lineups[sd];if(!L)return;var team=sd==='home'?M.home:M.away,ga=sd==='home'?M.as:M.hs;
          (L.starters||[]).concat(L.bench||[]).forEach(function(p){var pid=pidOf(team,p.name);if(!pid)return;
            // 控えに入って出なかった選手：出場0（記録で確かめられる0）。メンバー外の選手は作らない（推測しない）
            if(!rows[pid]){var rb=row(pid,team);rb.app=0;rb.st=0;rb.min=0;rb.a=0;rb.sh=0;rb.bench=true;}
            var r=rows[pid];
            r.sh=(p.sh||[]).reduce(function(a,b){return a+(+b||0);},0);
            if(p.pos==='GK'&&(L.starters||[]).indexOf(p)>=0){r.gk=true;r.cs=(!p.out&&r.min!=null&&r.min>=M.duration)?(ga===0?1:0):null;}});});
      }
      M.goals.forEach(function(g){if(g.og)return;var r=row(g.pid,g.team);if(r){r.g++;if(g.pk)r.pkg++;}if(src==='official'&&g.aid){var ra=row(g.aid,g.team);if(ra)ra.a=(ra.a||0)+1;}});
      M.cards.forEach(function(k){var r=row(k.pid,k.team);if(!r)return;if(k.kind==='C')r.yc++;else r.rc++;});
      Object.keys(rows).forEach(function(pid){var r=rows[pid],P=S.players[pid]||player(S,pid,nameById(d,pid));
        var opp=r.team===M.home?M.away:M.home,gf=r.team===M.home?M.hs:M.as,ga=r.team===M.home?M.as:M.hs;
        P.log.push({comp:c.id,mid:M.id,date:M.date,round:M.round,team:r.team,opp:opp,gf:gf,ga:ga,pk:M.pk,res:gf>ga?'W':gf<ga?'L':'D',official:src==='official',bench:!!r.bench,app:r.app,st:r.st,min:r.min,full:r.min!=null?(r.min>=M.duration?1:0):null,
          g:r.g,pkg:r.pkg,a:r.a,sh:r.sh,yc:r.yc,rc:r.rc,cs:r.cs,gk:r.gk});});
    });
  }
  function nameById(d,pid){var n='';(d.playerStats||[]).forEach(function(st){(st.players||[]).forEach(function(p){if(p.id===pid)n=p.name;});});
    (d.scorers||[]).forEach(function(s){if(s.playerId===pid)n=n||s.name;});return n;}
  function player(S,pid,name){return S.players[pid]=S.players[pid]||{id:pid,name:name||'',kana:'',photo:'',school:'',reg:[],log:[]};}

  // 合計：大会ごと（byComp）と年度（total）。null（未記録）は合計に入れず、記録のある試合の数（n）を持つ
  var KEYS=['app','st','min','full','g','pkg','a','sh','yc','rc','cs'];
  function sum(logs){var o={games:logs.length,off:0};KEYS.forEach(function(k){o[k]=null;});
    logs.forEach(function(l){if(l.official)o.off++;KEYS.forEach(function(k){if(l[k]!=null)o[k]=(o[k]||0)+l[k];});});
    o.sub=o.app!=null&&o.st!=null?o.app-o.st:null;
    o.g=o.g||0;o.yc=o.yc||0;o.rc=o.rc||0;
    var gl=logs.map(function(l){return l.g;});o.scoring=gl.filter(function(x){return x>0;}).length;o.braces=gl.filter(function(x){return x===2;}).length;o.hat=gl.filter(function(x){return x>=3;}).length;
    o.g90=o.min>0?Math.round(o.g*9000/o.min)/100:null;
    o.ga=o.a!=null?o.g+o.a:null;
    return o;}
  function finish(S){
    Object.keys(S.players).forEach(function(pid){var P=S.players[pid];P.log.sort(function(a,b){return (a.date+a.mid).localeCompare(b.date+b.mid);});
      P.byComp={};var cs={};P.log.forEach(function(l){(cs[l.comp]=cs[l.comp]||[]).push(l);});Object.keys(cs).forEach(function(k){P.byComp[k]=sum(cs[k]);});
      P.total=sum(P.log);
      var r=P.reg[0]||{};P.univ=r.univ||'';P.pos=r.pos||'';P.grade=r.grade||'';P.no=r.no||'';P.color=r.color||'';P.team=r.team||(P.log[0]&&P.log[0].team)||'';
      if(!P.univ&&P.log[0]){var t=teamOf(S,P.log[0].comp,P.log[0].team);if(t){P.univ=t.univ;P.color=t.color;}}
      // 連続得点（その選手が出た試合の列）。出場の記録がない試合（試合報告）は列に入れない
      var best=0,cur=0;P.log.filter(function(l){return l.app===1;}).forEach(function(l){if(l.g>0){cur++;best=Math.max(best,cur);}else cur=0;});P.total.streak=best;});
    S.comps.forEach(function(C){Object.keys(C.teams).forEach(function(tid){C.teams[tid].stats=teamStats(S,C,tid);});C.league=leagueStats(S,C);});
  }
  function teamOf(S,comp,tid){var C=S.comps.filter(function(c){return c.id===comp;})[0];return C&&C.teams[tid];}

  // チーム：全試合の結果から（基本・連続）／公式記録の試合から（時間帯・先制・シュート）
  function teamStats(S,C,tid){
    var ms=C.matches.filter(function(m){return m.done&&(m.home===tid||m.away===tid);}).sort(function(a,b){return (a.date+a.id).localeCompare(b.date+b.id);});
    var o={p:0,w:0,d:0,l:0,gf:0,ga:0,cs:0,fts:0,multi:0,form:[],off:0,
      bandsFor:{},bandsAgainst:{},timed:0,first:0,firstWon:0,conceded1st:0,conceded1stWon:0,comeback:0,sh:null,shA:null,ck:null,pk:null,setGoals:null,players:0,starters:0,
      streak:{win:0,unbeaten:0,lose:0,scoring:0,clean:0},cur:{win:0,unbeaten:0,lose:0,scoring:0,clean:0}};
    var used={},starters={};
    ms.forEach(function(m){var h=m.home===tid,gf=h?m.hs:m.as,ga=h?m.as:m.hs;o.p++;o.gf+=gf;o.ga+=ga;
      var r=gf>ga?'W':gf<ga?'L':(m.pk?((h?m.pk.home>m.pk.away:m.pk.away>m.pk.home)?'W':'L'):'D');
      if(gf>ga)o.w++;else if(gf<ga)o.l++;else o.d++;
      if(ga===0)o.cs++;if(gf===0)o.fts++;if(gf>=2)o.multi++;o.form.push({mid:m.id,res:gf>ga?'W':gf<ga?'L':'D',gf:gf,ga:ga,opp:h?m.away:m.home,date:m.date});
      var st=o.cur;st.win=gf>ga?st.win+1:0;st.unbeaten=gf>=ga?st.unbeaten+1:0;st.lose=gf<ga?st.lose+1:0;st.scoring=gf>0?st.scoring+1:0;st.clean=ga===0?st.clean+1:0;
      Object.keys(st).forEach(function(k){o.streak[k]=Math.max(o.streak[k],st[k]);});
      if(m.source!=='official')return;o.off++;
      // 時刻がそろった試合だけ：時間帯・先制・逆転
      var gs=m.goals.slice();var allTimed=gs.length===(gf+ga)&&gs.every(function(g){return g.min!=null||g.half;});
      gs.forEach(function(g){var b=bandOf(g.min,g.half);var map=g.team===tid?o.bandsFor:o.bandsAgainst;map[b]=(map[b]||0)+1;});
      if(allTimed&&gs.length===gf+ga){o.timed++;var ord=gs.slice().sort(function(a,b){return (a.sort||0)-(b.sort||0);});
        if(ord.length){var f=ord[0].team===tid;if(f){o.first++;if(gf>ga)o.firstWon++;}else{o.conceded1st++;if(gf>ga)o.conceded1stWon++;}
          var a=0,b=0,behind=false;ord.forEach(function(g){if(g.team===tid)a++;else b++;if(a<b)behind=true;});if(behind&&gf>ga)o.comeback++;}}
      if(m.stats){var me=m.stats[h?'home':'away'],op=m.stats[h?'away':'home'];var v=function(x,k){return x&&x[k]?(+x[k][3]||0):0;};
        o.sh=(o.sh||0)+v(me,'shots');o.shA=(o.shA||0)+v(op,'shots');o.ck=(o.ck||0)+v(me,'ck');}
      if(m.lineups){var L=m.lineups[h?'home':'away'];(L.starters||[]).forEach(function(p){starters[nm(p.name)]=1;used[nm(p.name)]=1;});(L.bench||[]).forEach(function(p){if(p.played)used[nm(p.name)]=1;});}
    });
    o.pts=o.w*3+o.d;o.gd=o.gf-o.ga;o.winRate=o.p?Math.round(o.w*1000/o.p)/10:null;o.ppg=o.p?Math.round(o.pts*100/o.p)/100:null;
    o.gfpg=o.p?Math.round(o.gf*100/o.p)/100:null;o.gapg=o.p?Math.round(o.ga*100/o.p)/100:null;o.csRate=o.p?Math.round(o.cs*1000/o.p)/10:null;
    o.firstWinRate=o.first?Math.round(o.firstWon*1000/o.first)/10:null;o.players=o.off?Object.keys(used).length:null;o.starters=o.off?Object.keys(starters).length:null;
    o.form=o.form.slice(-5);o.cur=Object.assign({},o.cur);
    return o;}

  function leagueStats(S,C){
    var ms=C.matches.filter(function(m){return m.done;}),o={matches:C.matches.length,done:ms.length,left:C.matches.length-ms.length,goals:0,draws:0,homeWins:0,awayWins:0,nil:0,csTeam:0,oneSideCs:0,maxGoals:null,diff:{},
      rounds:{},bands:{},off:C.official,cards:{yc:0,rc:0},venues:{},players:0};
    ms.forEach(function(m){var t=m.hs+m.as;o.goals+=t;if(m.hs===m.as)o.draws++;if(m.hs===0&&m.as===0)o.nil++;o.csTeam+=(m.hs===0?1:0)+(m.as===0?1:0);if(m.hs===0||m.as===0)o.oneSideCs++;
      if(!o.maxGoals||t>o.maxGoals.t)o.maxGoals={t:t,mid:m.id};var df=Math.abs(m.hs-m.as);o.diff[df]=(o.diff[df]||0)+1;
      var r=o.rounds[m.round]=o.rounds[m.round]||{m:0,g:0};r.m++;r.g+=t;if(m.venue)o.venues[m.venue]=(o.venues[m.venue]||0)+1;
      m.cards.forEach(function(k){if(k.kind==='C')o.cards.yc++;else o.cards.rc++;});
      if(m.source==='official')m.goals.forEach(function(g){var b=bandOf(g.min,g.half);o.bands[b]=(o.bands[b]||0)+1;});});
    o.gpm=o.done?Math.round(o.goals*100/o.done)/100:null;
    var reg={};Object.keys(S.players).forEach(function(pid){if(S.players[pid].reg.some(function(r){return r.comp===C.id;}))reg[pid]=1;});o.players=Object.keys(reg).length;
    return o;}

  // 並べかえ・順位（1,2,2,4。null は順位外・末尾）
  function rank(list,key,dir){var a=list.slice().sort(function(x,y){var u=x[key],v=y[key];if(u==null&&v==null)return 0;if(u==null)return 1;if(v==null)return -1;return dir==='asc'?u-v:v-u;});
    var prev=null,r=0;a.forEach(function(x,i){if(x[key]==null){x._rank=null;return;}if(prev===null||x[key]!==prev){r=i+1;prev=x[key];}x._rank=r;});return a;}

  // V：計算のしかたの版。計算を変えたら V を変える。連盟のシステム（server/app/src/site/statlib.js）にも同じファイルを入れると、
  //    選手名鑑の軽いまとめ（data/players-年度.json。v が同じときだけ使う）も新しい計算になる
  window.JUFA_STATS={V:'2026-12a',season:season,rank:rank,nm:nm,DEF:DEF,BANDS:['1-15','16-30','31-45','46-60','61-75','76-90','extra','unknown']};
})();
