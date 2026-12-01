/* ホームページの構成（テンプレート5つ・載せるもの）
 *  ダッシュボードの「発信」→「ホームページの構成」で決める → 全体システムが ../results/data/site.json に書き出す
 *  { layout: 1〜5, hide: ['photos', 'p:history', 't:analysis', …] }
 *    ブロック（トップページ）… clubbar・photos（注目の試合）・ticker・gallery（写真）・news・results・schedule・standings・scorers・spstories（PARTNER STORIES）・clubs・spcareer（キャリア）・partner
 *    スポンサーのブロックは、データがないときは出さない（sponsor.js）
 *    ページ（p:）… news・history・about        大会記録のタブ（t:）… grid・tournament・scorers・assists・cards・awards・analysis
 *  ・<head> で読む。前に開いたときの構成（localStorage）をすぐ当てるので、ちらつかない。site.json を読んだら当て直す
 *  ・?layout=1〜5（＆hide=…）で、保存する前の見え方を試せる（ダッシュボードの「プレビュー」）
 *  ・テンプレートの中身（並び・はじめから外すもの）は、ダッシュボード（Admin.html の HP_LAYOUTS）と同じにする
 */
(function () {
  var LAYOUTS = {
    1: { name: 'スタンダード', order: ['photos', 'sptop', 'ticker', 'news', 'results', 'scorers', 'spstories', 'gallery', 'clubs', 'spcareer', 'partner'] },
    2: { name: '試合中心', order: ['ticker', 'results', 'scorers', 'spstories', 'news', 'photos', 'sptop', 'gallery', 'clubs', 'spcareer', 'partner'] },
    3: { name: 'ニュース中心', order: ['photos', 'sptop', 'news', 'ticker', 'results', 'scorers', 'spstories', 'gallery', 'clubs', 'spcareer', 'partner'] },
    4: { name: 'ビジュアル', order: ['photos', 'sptop', 'gallery', 'clubs', 'spcareer', 'ticker', 'news', 'results', 'scorers', 'spstories', 'partner'] },
    5: { name: 'シンプル', order: ['ticker', 'results', 'news', 'scorers', 'spstories', 'photos', 'sptop', 'gallery', 'clubs', 'spcareer', 'partner'] }
  };
  var PAGES = { news: 'news.html', history: 'history.html', about: 'about.html' };
  var KEY = 'jufa-site-v1', html = document.documentElement;
  var qs = new URLSearchParams(location.search), pv = Number(qs.get('layout'));
  var S = { layout: 1, hide: [] };
  try { var c = JSON.parse(localStorage.getItem(KEY) || 'null'); if (c && LAYOUTS[c.layout]) S = c; } catch (e) {}

  function norm(s) {
    s = s || {};
    var o = { layout: LAYOUTS[Number(s.layout)] ? Number(s.layout) : 1, hide: Array.isArray(s.hide) ? s.hide.map(String) : [] };
    if (LAYOUTS[pv]) { o.layout = pv; if (qs.has('hide')) o.hide = qs.get('hide').split(',').filter(Boolean); } // プレビュー
    return o;
  }
  function apply(s) {
    S = norm(s);
    html.setAttribute('data-layout', S.layout);
    // 前に当てた印を外してから付け直す
    html.className = html.className.split(/\s+/).filter(function (c) { return c && c.indexOf('hide-') !== 0; }).join(' ');
    S.hide.forEach(function (h) { html.classList.add('hide-' + h.replace(':', '-')); });
    if (document.readyState !== 'loading') arrange();
  }
  /* トップページのブロックを、テンプレートの順に並べる */
  function arrange() {
    var box = document.querySelector('.parts-main');
    if (box) LAYOUTS[S.layout].order.forEach(function (k) { var el = document.querySelector('[data-part="' + k + '"]'); if (el) box.appendChild(el); });
    // 出さないページへのリンクを消す（メニュー・フッター・お知らせの「一覧」など）
    Object.keys(PAGES).forEach(function (k) {
      var off = S.hide.indexOf('p:' + k) >= 0;
      document.querySelectorAll('a[href]').forEach(function (a) {
        var h = a.getAttribute('href') || '';
        if (h.replace(/^\.\//, '').split(/[?#]/)[0] === PAGES[k]) a.classList.toggle('site-off', off);
      });
    });
  }
  window.JUFA_SITE = {
    LAYOUTS: LAYOUTS,
    get: function () { return S; },
    hidden: function (k) { return S.hide.indexOf(k) >= 0; },
    tabOn: function (k) { return S.hide.indexOf('t:' + k) < 0; }
  };
  apply(S);
  document.addEventListener('DOMContentLoaded', arrange);
  fetch('../results/data/site.json', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
    if (!d) return;
    var s = { layout: d.layout, hide: d.hide };
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {}
    var before = JSON.stringify(S); apply(s);
    if (JSON.stringify(S) !== before) document.dispatchEvent(new CustomEvent('jufa-site'));
  }).catch(function () {});
})();

/* プレーオフ用に別に登録したチーム（例：Iリーグのプレーオフの「札幌大学サテライト」）を、リーグの同じチームにまとめる
 *  システムでは、プレーオフに出るチームを別のチーム（ID が …-PO-… など）として登録している。
 *  ホームページでは別のチーム（Cチーム）に見えないよう、同じ名前のリーグのチームに置きかえ、名簿・チーム紹介にも出さない。
 *  まとめる条件：同じ大会に同じ名前のチームがほかにあり、そのチームが「プレーオフの試合にだけ出ている」か「ID に -PO- がある」 */
(function () {
  var PO = /プレーオフ|プレイオフ|play\s*off/i;
  function nm(t) { return t && typeof t === 'object' ? String(t.name || '') : ''; }
  function aliasMap(matches, teams) {
    var seen = {}, inLeague = {}, byName = {};
    (matches || []).forEach(function (m) {
      [m.home, m.away].forEach(function (t) {
        if (!t || typeof t !== 'object' || !t.id) return;
        seen[t.id] = t;
        if (!PO.test(String(m.round || '') + ' ' + String(m.kind || ''))) inLeague[t.id] = true;
      });
    });
    (teams || []).forEach(function (t) { if (t && t.id && !seen[t.id]) seen[t.id] = t; });
    Object.keys(seen).forEach(function (id) { var n = nm(seen[id]); if (n) (byName[n] = byName[n] || []).push(id); });
    var map = {};
    Object.keys(byName).forEach(function (n) {
      var ids = byName[n]; if (ids.length < 2) return;
      var main = ids.filter(function (id) { return inLeague[id] && !/-PO-/i.test(id); })[0] || ids.filter(function (id) { return !/-PO-/i.test(id); })[0];
      if (!main) return;
      ids.forEach(function (id) {
        if (id === main) return;
        if (/-PO-/i.test(id) || (matches && matches.length && !inLeague[id])) map[id] = seen[main];
      });
    });
    return map;
  }
  /* 大会のタブ：年度ごとに分ける（2026-11）。新しい年度の大会ができると、前の年度の大会も一覧に残るので、
   *  「リーグ 1部」が2つ並ばないように、タブには1つの年度の大会だけを出し、ほかの年度は「2026年度の大会」のボタンで切りかえる
   *  year(c)：大会の年度（season・year・大会IDの頭の4けた）。わからない大会は、いちばん新しい年度に入れる */
  window.jufaCompYears = function (cs, curId) {
    cs = cs || [];
    const yr = (c) => Number(c.season || c.year || (/^(\d{4})-/.exec(String(c.id || '')) || [])[1]) || 0;
    const top = Math.max(0, ...cs.map(yr));
    const y = (c) => yr(c) || top;
    const cur = cs.find((c) => c.id === curId);
    const sel = cur ? y(cur) : top;
    const years = [...new Set(cs.map(y))].sort((a, b) => b - a);
    return { year: sel, list: cs.filter((c) => y(c) === sel), others: years.filter((v) => v !== sel).map((v) => ({ year: v, first: cs.find((c) => y(c) === v) })) };
  };
  /* 大会のデータ（試合）と名簿をまとめて直す。読みこんだ JSON をそのまま渡す */
  window.jufaMergePO = function (d) {
    if (!d || typeof d !== 'object') return d;
    if (Array.isArray(d.matches)) {
      var map = aliasMap(d.matches);
      if (Object.keys(map).length) d.matches.forEach(function (m) {
        if (m.home && map[m.home.id]) m.home = map[m.home.id];
        if (m.away && map[m.away.id]) m.away = map[m.away.id];
        if (m.winner && map[m.winner]) m.winner = map[m.winner].id;
      });
    }
    if (Array.isArray(d.teams)) {
      var tm = d.teams.map(function (x) { return x && x.team; }).filter(Boolean);
      var map2 = aliasMap(null, tm);
      if (Object.keys(map2).length) d.teams = d.teams.filter(function (x) { return !(x && x.team && map2[x.team.id]); });
    }
    return d;
  };
})();
