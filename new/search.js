/* サイト内検索（search.html。2026-12）
 *  さがすもの：選手（名前・フリガナ・英語名・出身校）・大学（大学名・部の名前）・お知らせ（題名・本文）・ページ（名前・よく使う言葉）
 *  読むもの：results/data の competitions.json・players-年度.json（選手名鑑の軽いまとめ。大会運営システムが書き出す）・clubs.json・news.json
 *  ・ひらがな／カタカナ、全角／半角、大文字／小文字、空白・「・」は同じとみる（例：「さとう」で「サトウ」「佐藤（サトウ）」が出る）
 *  ・空白で区切ると、全部をふくむものだけ（例：「さとう 札幌」）
 *  ・?q=… で開くと、その言葉でさがす（ヘッダー・メニューの検索から来る） */
(function () {
  'use strict';
  var EN = window.JUFA_LANG === 'en';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var T = function (ja, en) { return EN ? en : ja; };
  // くらべるための形：NFKC（全角英数→半角・半角カナ→全角）・小文字・カタカナ→ひらがな・空白と記号を消す
  var norm = function (s) {
    return String(s == null ? '' : s).normalize('NFKC').toLowerCase()
      .replace(/[ァ-ヶ]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0x60); })
      .replace(/[\s・･.\-_'’‐－（）()]/g, '');
  };
  var D = '../results/data/';
  var get = function (f) { return fetch(D + f, { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); };

  // ページ（名前・英語名・URL・よく使う言葉）
  var PAGES = [
    ['日程・結果', 'Fixtures & Results', './results.html', '試合 日程 結果 スコア 大会記録 fixtures results'],
    ['順位表', 'League table', './results.html?tab=standings', '順位 勝点 standings table'],
    ['星取表', 'Results grid', './results.html?tab=grid', '星取 対戦表 grid'],
    ['得点ランキング', 'Top scorers', './results.html?tab=scorers', '得点王 ゴール ランキング scorers goals'],
    ['アシスト', 'Assists', './results.html?tab=assists', 'アシスト assists'],
    ['警告・退場', 'Discipline', './results.html?tab=cards', 'イエローカード レッドカード 出場停止 警告 退場 cards'],
    ['表彰', 'Awards', './results.html?tab=awards', '表彰 MVP ベストイレブン 得点王 awards'],
    ['トーナメント', 'Bracket', './results.html?tab=tournament', 'トーナメント 組み合わせ 総理大臣杯 新人戦 bracket cup'],
    ['年間日程表', 'Season calendar', './schedule.html', '年間日程 カレンダー PDF calendar schedule'],
    ['試合の映像', 'Match videos', './videos.html', '映像 動画 ハイライト YouTube videos'],
    ['写真ギャラリー', 'Photo gallery', './gallery.html', '写真 フォト gallery photos'],
    ['観戦ガイド', 'Matchday guide', './guide.html', '観戦 応援 アクセス 入場 guide'],
    ['選手名鑑', 'Player directory', './players.html', '選手 名鑑 players'],
    ['データセンター', 'Stats Centre', './stats.html', 'データ 記録 出場時間 stats'],
    ['歴代成績', 'History', './history.html', '歴代 優勝 過去 history champions'],
    ['学生選抜', 'Hokkaido selection', './selection.html', '選抜 selection'],
    ['お気に入り', 'My favourites', './favorites.html', 'お気に入り ★ favourites'],
    ['順位シミュレーター', 'Table predictor', './simulator.html', 'シミュレーター 予想 predictor'],
    ['お知らせ', 'News', './news.html', 'お知らせ ニュース news'],
    ['連盟について', 'About us', './about.html', '連盟 役員 規約 連絡先 問い合わせ about contact'],
    ['加盟大学', 'Member clubs', './#clubs', '加盟 大学 クラブ clubs'],
    ['大会情報', 'Competitions', './info.html', '大会 要項 規程 ルール competitions rules'],
    ['会場案内', 'Venues', './venues.html', '会場 グラウンド 地図 アクセス venues map'],
    ['パートナー', 'Partners', './partners.html', 'パートナー スポンサー 協賛 partners sponsors'],
    ['キャリア', 'Careers', './career.html', 'キャリア 就職 採用 求人 career'],
    ['プライバシーポリシー', 'Privacy policy', './privacy.html', '個人情報 プライバシー privacy']
  ];
  var QUICK = ['./results.html', './results.html?tab=standings', './players.html', './news.html', './venues.html', './schedule.html'];

  // ---- データ ----
  var DATA = null;
  var short = function (n) { return String(n || '').replace(/^\d{4}年度\s*/, '').replace(/第\d+回\s*/, '').replace(/^北海道学生サッカー/, '').replace(/^北海道/, '').trim() || n; };
  function load() {
    if (DATA) return DATA;
    DATA = Promise.all([get('competitions.json'), get('clubs.json'), get('news.json'), EN && window.jufaEN ? jufaEN.ready : null]).then(function (r) {
      var comps = ((r[0] && r[0].competitions) || []).filter(function (c) { return c && c.id && !/-PRE$/.test(c.id); });
      var cname = {}; comps.forEach(function (c) { cname[c.id] = EN && window.jufaEN ? jufaEN.short(c.name) : short(c.name); });
      var years = Array.from(new Set(comps.map(function (c) { return String(c.year || c.id.slice(0, 4)); }))).sort().reverse();
      return Promise.all(years.map(function (y) { return get('players-' + encodeURIComponent(y) + '.json'); })).then(function (ps) {
        // 選手：同じ選手IDは新しい年度のものを使い、出た年度を集める
        var byId = {}, univs = {};
        ps.forEach(function (d, i) {
          if (!d || !d.ok) return;
          var y = years[i];
          (d.players || []).forEach(function (p) {
            if (!p || !p.name) return;
            var o = byId[p.id];
            if (!o) {
              var league = (p.comps || []).filter(function (c) { return /-L\d$/.test(c); })[0];
              o = byId[p.id] = { id: p.id, name: p.name, kana: p.kana || '', en: EN && window.jufaEN ? jufaEN.player(p.name, p.univ) : '', univ: p.univ || '', school: p.school || '', pos: p.pos || '', grade: p.grade || '', col: p.col || '', teamId: p.teamId, comp: league || (p.comps || [])[0] || '', year: y, years: [] };
            }
            if (o.years.indexOf(y) < 0) o.years.push(y);
            // 大学（チームは大会ごとに分かれる。リーグのチームを先に）
            var u = univs[p.univ] = univs[p.univ] || { univ: p.univ, col: p.col || '', club: '', teams: {}, years: {}, n: {} };
            (p.comps || []).forEach(function (c) { if (!u.teams[c]) u.teams[c] = p.teamId; });
            u.years[y] = 1; u.n[y] = (u.n[y] || 0) + 1;
            if (!u.col && p.col) u.col = p.col;
          });
        });
        ((r[1] && r[1].clubs) || []).forEach(function (c) { if (c && c.univ && univs[c.univ]) univs[c.univ].club = c.name || ''; });
        var players = Object.keys(byId).map(function (k) { var o = byId[k]; o.f = [norm(o.name), norm(o.kana), norm(o.en)]; o.g = [norm(o.univ), norm(o.school)]; return o; });
        var clubs = Object.keys(univs).map(function (k) {
          var u = univs[k], cs = Object.keys(u.teams).sort(function (a, b) { return b.slice(0, 4).localeCompare(a.slice(0, 4)) || (/-L\d$/.test(b) ? 1 : 0) - (/-L\d$/.test(a) ? 1 : 0); });
          u.main = cs[0] || ''; u.comps = cs; u.cname = cname; u.latest = Object.keys(u.years).sort().reverse()[0] || '';
          u.f = [norm(u.univ), norm(u.club), norm(u.univ.replace(/大学$/, '大'))]; u.g = [];
          return u;
        });
        var news = ((r[2] && r[2].news) || []).filter(function (n) { return n && n.title; }).map(function (n) {
          var body = String(n.body || '').replace(/<[^>]+>/g, ' ');
          return { id: n.id, title: n.title, date: n.date || '', cat: n.catName || n.cat || '', imp: !!n.important, body: body, f: [norm(n.title)], g: [norm(body)] };
        });
        var pages = PAGES.map(function (p) { return { ja: p[0], en: p[1], href: p[2], f: [norm(p[0]), norm(p[1])], g: [norm(p[3])] }; });
        return { players: players, clubs: clubs, news: news, pages: pages, years: years, havePlayers: ps.some(function (d) { return d && d.ok; }) };
      });
    });
    return DATA;
  }

  // ---- くらべる：言葉ごとに、名前（f）にあれば高く、ほか（g）にあれば低く。全部の言葉が見つかったものだけ ----
  function score(o, words) {
    var s = 0;
    for (var i = 0; i < words.length; i++) {
      var w = words[i], best = 0;
      for (var j = 0; j < o.f.length; j++) { var v = o.f[j]; if (!v) continue; var x = v === w ? 100 : v.indexOf(w) === 0 ? 60 : v.indexOf(w) >= 0 ? 30 : 0; if (x > best) best = x; }
      if (!best) for (var k = 0; k < o.g.length; k++) { if (o.g[k] && o.g[k].indexOf(w) >= 0) { best = 10; break; } }
      if (!best) return 0;
      s += best;
    }
    return s;
  }
  function find(list, words, tie) {
    return list.map(function (o) { return [score(o, words), o]; }).filter(function (x) { return x[0] > 0; })
      .sort(function (a, b) { return b[0] - a[0] || (tie ? tie(a[1], b[1]) : 0); }).map(function (x) { return x[1]; });
  }
  // 見せる文の中で、入れた言葉と同じところに印（ひらがな／カタカナ・全角／半角のちがいも同じとみる）
  function nmap(text) {
    var chars = Array.from(String(text == null ? '' : text)), ns = '', map = [];
    chars.forEach(function (c, i) { var n = norm(c); for (var k = 0; k < n.length; k++) map.push(i); ns += n; });
    return { chars: chars, ns: ns, map: map };
  }
  function hitsOf(m, words) {
    var hit = [];
    words.forEach(function (w) { var from = 0, k; while (w && (k = m.ns.indexOf(w, from)) >= 0) { for (var j = k; j < k + w.length; j++) hit[m.map[j]] = true; from = k + 1; } });
    return hit;
  }
  function mark(text, words) {
    var m = nmap(text), hit = hitsOf(m, words), out = '', on = false;
    m.chars.forEach(function (c, i) { if (hit[i] && !on) { out += '<mark>'; on = true; } else if (!hit[i] && on) { out += '</mark>'; on = false; } out += esc(c); });
    return out + (on ? '</mark>' : '');
  }
  // お知らせの本文：言葉が最初に出るところのまわりだけ
  function snippet(body, words) {
    var b = String(body || '').replace(/\s+/g, ' ').trim(), m = nmap(b), hit = hitsOf(m, words), at = hit.indexOf(true), ch = m.chars;
    if (at < 0) return ch.slice(0, 80).join('') + (ch.length > 80 ? '…' : '');
    var st = Math.max(0, at - 30);
    return (st ? '…' : '') + ch.slice(st, st + 90).join('') + (st + 90 < ch.length ? '…' : '');
  }

  // ---- 見せる ----
  var shown = {};
  var PER = { players: 24, clubs: 12, news: 10, pages: 12 };
  function sec(key, ja, en, items, row) {
    if (!items.length) return '';
    var n = shown[key] || PER[key];
    return '<section class="sr-sec" id="sr-' + key + '"><h2>' + T(ja, en) + '<small>' + en.toUpperCase() + '</small><span class="n">' + items.length + T('件', '') + '</span></h2>' +
      '<div class="sr-list">' + items.slice(0, n).map(row).join('') + '</div>' +
      (items.length > n ? '<button type="button" class="sr-more" data-more="' + key + '">' + T('もっと見る（あと' + (items.length - n) + '件）', 'Show more (' + (items.length - n) + ')') + '</button>' : '') + '</section>';
  }
  var colOf = function (c) { return /^#[0-9a-f]{3,8}$/i.test(c || '') ? c : '#555'; };
  function draw(q) {
    var out = $('out'), raw = String(q || '').trim().split(/[\s　]+/).filter(Boolean), words = raw.map(norm).filter(Boolean);
    if (!words.length) {
      out.innerHTML = '<div class="sr-sec"><h2>' + T('よく見られているページ', 'Popular pages') + '<small>QUICK LINKS</small></h2><div class="sr-quick">' +
        QUICK.map(function (h) { var p = PAGES.filter(function (x) { return x[2] === h; })[0]; return '<a href="' + esc(h) + '">' + esc(T(p[0], p[1])) + '</a>'; }).join('') + '</div></div>';
      return;
    }
    out.innerHTML = '<p class="sr-sum">' + T('さがしています…', 'Searching…') + '</p>';
    load().then(function (d) {
      if (q !== cur) return;
      var P = find(d.players, words, function (a, b) { return b.year.localeCompare(a.year) || String(a.kana || a.name).localeCompare(String(b.kana || b.name), 'ja'); });
      var C = find(d.clubs, words, function (a, b) { return a.univ.localeCompare(b.univ, 'ja'); });
      var N = find(d.news, words, function (a, b) { return String(b.date).localeCompare(String(a.date)); });
      var G = find(d.pages, words);
      var total = P.length + C.length + N.length + G.length;
      var html = '<p class="sr-sum">' + T('「' + esc(raw.join(' ')) + '」の検索結果：' + total + '件', esc(total) + ' result' + (total === 1 ? '' : 's') + ' for “' + esc(raw.join(' ')) + '”') + '</p>';
      if (!total) {
        html += '<div class="sr-none">' + T('見つかりませんでした。<br>・ひらがな・カタカナで入れてみてください（例：「さとう」）<br>・名字だけ、名前の一部だけでもさがせます<br>・選手は、名鑑に出ている年度の選手だけです',
          'No results.<br>• Try part of a name, or the club name<br>• Players are listed for the seasons in the directory') + '</div>';
      }
      html += sec('players', '選手', 'Players', P, function (p) {
        var nm = EN && p.en && p.en !== p.name ? p.en : p.name;
        var href = './player.html?id=' + encodeURIComponent(p.id) + '&comp=' + encodeURIComponent(p.comp) + '&team=' + encodeURIComponent(p.teamId) + '&name=' + encodeURIComponent(p.name);
        return '<a class="sr-row" style="--c:' + esc(colOf(p.col)) + '" href="' + esc(href) + '"><span class="k">' + mark(p.kana, words) + '</span><b>' + mark(nm, words) + '</b>' +
          '<span class="m"><span>' + mark(p.univ, words) + '</span>' + (p.pos ? '<span>' + esc(p.pos) + '</span>' : '') + (p.grade ? '<span>' + (EN ? 'Year ' + esc(p.grade) : esc(p.grade) + '年') + '</span>' : '') +
          (d.years.length > 1 ? '<span class="yr">' + esc(p.year) + '</span>' : '') + '</span>' +
          (p.school && words.some(function (w) { return norm(p.school).indexOf(w) >= 0; }) ? '<span class="m">' + T('出身：', 'From: ') + mark(p.school, words) + '</span>' : '') + '</a>';
      });
      html += sec('clubs', '大学', 'Clubs', C, function (u) {
        var href = './team.html?comp=' + encodeURIComponent(u.main) + '&team=' + encodeURIComponent(u.teams[u.main] || '');
        var cs = u.comps.filter(function (c) { return c.slice(0, 4) === u.latest; }).map(function (c) { return u.cname[c] || c; });
        return '<a class="sr-row" style="--c:' + esc(colOf(u.col)) + '" href="' + esc(href) + '"><b>' + mark(u.univ, words) + '</b>' + (u.club ? '<span class="k">' + mark(u.club, words) + '</span>' : '') +
          '<span class="m">' + (cs.length ? '<span>' + esc(cs.join(EN ? ' / ' : '・')) + '</span>' : '') + (u.n[u.latest] ? '<span>' + T(esc(u.latest) + '年度 ' + u.n[u.latest] + '人', esc(u.latest) + ': ' + u.n[u.latest] + ' players') + '</span>' : '') + '</span></a>';
      });
      html += sec('news', 'お知らせ', 'News', N, function (n) {
        return '<a class="sr-row" href="./news.html?id=' + encodeURIComponent(n.id) + '"><span class="m">' + (n.date ? '<time>' + esc(String(n.date).slice(0, 10)) + '</time>' : '') + (n.cat ? '<span>' + esc(n.cat) + '</span>' : '') + (n.imp ? '<span class="yr" style="background:#D80019">' + T('重要', 'Important') + '</span>' : '') + '</span>' +
          '<b>' + mark(n.title, words) + '</b>' + (n.body ? '<span class="sn">' + mark(snippet(n.body, words), words) + '</span>' : '') + '</a>';
      });
      html += sec('pages', 'ページ', 'Pages', G, function (p) { return '<a class="sr-row" href="' + esc(p.href) + '"><b>' + mark(T(p.ja, p.en), words) + '</b></a>'; });
      if (!d.havePlayers) html += '<p class="sr-hint">' + T('選手のデータを読めませんでした。選手は<a href="./players.html" style="color:#ff6b73;text-decoration:underline">選手名鑑</a>からさがしてください。', 'Player data could not be loaded. Try the <a href="./players.html" style="color:#ff6b73;text-decoration:underline">player directory</a>.') + '</p>';
      out.innerHTML = html;
    }).catch(function () { out.innerHTML = '<div class="sr-none">' + T('読み込めませんでした。少し待ってから、もう一度ためしてください。', 'Could not load data. Please try again later.') + '</div>'; });
  }

  // ---- 入力 ----
  var cur = null, tm = 0;
  function run(q, push) {
    q = String(q || '').slice(0, 60);
    if (q === cur) return;
    cur = q; shown = {};
    try { var u = new URL(location.href); if (q.trim()) u.searchParams.set('q', q.trim()); else u.searchParams.delete('q'); history.replaceState(null, '', u.pathname + u.search); } catch (e) { /* なくてもよい */ }
    document.title = (q.trim() ? q.trim() + ' - ' : '') + T('サイト内検索 | 北海道学生サッカー連盟', 'Search | JUFA Hokkaido');
    draw(q);
  }
  var input = $('q'), q0 = new URLSearchParams(location.search).get('q') || '';
  input.value = q0;
  $('f').addEventListener('submit', function (e) { e.preventDefault(); clearTimeout(tm); run(input.value); input.blur(); });
  input.addEventListener('input', function () { clearTimeout(tm); tm = setTimeout(function () { run(input.value); }, 220); });
  $('out').addEventListener('click', function (e) {
    var b = e.target.closest('[data-more]'); if (!b) return;
    var k = b.getAttribute('data-more'); shown[k] = (shown[k] || PER[k]) + PER[k];
    draw(cur);
  });
  run(q0);
  if (!q0) { try { input.focus({ preventScroll: true }); } catch (e) { input.focus(); } }
  load(); // 先に読みはじめる（入れはじめたら、すぐ出せるように）
})();
