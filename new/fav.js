/* お気に入り（2026-12。公式Web Phase 3）：このスマホ・パソコンにだけ覚える（localStorage。連盟には送らない）
 *  ・お気に入りのチーム（1つ）：jufa:fav    … チームページの「☆ お気に入りにする」。トップページの上に次の試合・前の結果・順位（今まで通り）
 *  ・お気に入りの選手（30人まで）：jufa:favp … 選手のページの「☆ お気に入りの選手にする」。お気に入りのページ（favorites.html）に成績
 *  JUFA_FAV.team() / isTeam(t) / players() / hasPlayer(team,name) / togglePlayer({team,name,univ,comp}) / on(fn) */
(function(){
  var KT='jufa:fav',KP='jufa:favp',MAX=30,subs=[];
  var rd=function(k,d){try{var v=JSON.parse(localStorage.getItem(k)||'null');return v==null?d:v;}catch(e){return d;}};
  var nm=function(s){return String(s||'').replace(/[\s　]/g,'');};
  var F={
    team:function(){var t=rd(KT,null);return t&&t.id?t:null;},
    isTeam:function(x){var t=F.team();if(!t||!x)return false;var id=typeof x==='string'?x:x.id;if(id===t.id)return true;
      // 年度・大会がかわってIDがちがうとき：同じ大学の同じ名前のチーム（セカンドなどほかのチームは入れない）
      return typeof x==='object'&&!!t.univ&&x.univ===t.univ&&!!t.name&&x.name===t.name;},
    players:function(){var a=rd(KP,[]);return Array.isArray(a)?a.filter(function(p){return p&&p.team&&p.name;}):[];},
    hasPlayer:function(team,name){return F.players().some(function(p){return p.team===team&&nm(p.name)===nm(name);});},
    togglePlayer:function(p){var a=F.players(),i=a.findIndex(function(x){return x.team===p.team&&nm(x.name)===nm(p.name);});
      if(i>=0)a.splice(i,1);else{if(a.length>=MAX)return {ok:false,full:true};a.push({team:p.team,name:p.name,univ:p.univ||'',comp:p.comp||'',at:Date.now()});}
      try{localStorage.setItem(KP,JSON.stringify(a));}catch(e){return {ok:false};}
      subs.forEach(function(f){try{f();}catch(e){}});return {ok:true,on:i<0};},
    removePlayer:function(team,name){var a=F.players().filter(function(x){return !(x.team===team&&nm(x.name)===nm(name));});try{localStorage.setItem(KP,JSON.stringify(a));}catch(e){}subs.forEach(function(f){try{f();}catch(e){}});},
    on:function(f){subs.push(f);},
    MAX:MAX
  };
  // ほかのタブで変えたときも
  window.addEventListener('storage',function(e){if(e.key===KT||e.key===KP)subs.forEach(function(f){try{f();}catch(x){}});});
  window.JUFA_FAV=F;
})();
