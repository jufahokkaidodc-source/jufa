// 英語のページ（/new/en/〈同じ名前〉.html）を、日本語のページから作る（2026-12。公式Webプラットフォーム Phase 1）
//   node tools/build-en.mjs          … new/en/*.html・new/i18n/en.js・new/sitemap.xml を作り直す。日本語のページにも canonical・hreflang・切りかえを入れる
//   node tools/build-en.mjs --check  … 作り直さずに、辞書にない日本語の文がないか・英語のページが古くないかだけ確かめる（あれば失敗）
//
// ・日本語のページが正本。英語のページは手で直さない（日本語のページか辞書 new/i18n/en.json を直して、これを動かす）
// ・ページに直接書いてある文・title・説明・画像の説明などは、ここで英語にする（検索エンジンにも英語で見える）
// ・データから出る文（チーム名・試合など）は、ページを開いたときに en.js が英語にする（data/en.json の英語名と辞書）
// ・英語のページは <base href="../"> で、データ・画像・スクリプトを日本語のページと同じものから読む。リンクは en.js が英語のページへ向ける
// ・辞書にない日本語の文が残ったら、作らずに止める（中途半端な英語のページを出さない）
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const NEW = path.join(ROOT, 'new');
const SITE = 'https://www.jufahokkaido.com/new/';
// 英語のページを作るページ（en.js の PAGES と同じ）
export const PAGES = ['index', 'results', 'team', 'player', 'news', 'about', 'venues', 'info', 'history', 'schedule', 'partners', 'career', 'privacy', 'record', 'players', 'stats', 'videos', 'gallery', 'favorites', 'guide', 'simulator', 'selection', 'search'];
// 中身（記事・紹介文など）が日本語だけのことがあるページ：上に一言出す
const JA_CONTENT = { news: 'News articles are published in Japanese. Some articles may not be available in English.', team: 'Club profiles and news are provided by each university and may be in Japanese only.',
  about: 'Some content on this page is available in Japanese only.', info: 'Competition regulations are in Japanese. The Japanese version is the official text.',
  partners: 'Company information is provided by each partner and may be in Japanese only.', career: 'Company and recruitment information may be in Japanese only.',
  privacy: 'This is a reference translation. The Japanese version is the official text.', venues: 'Venue notes may be in Japanese only.', selection: 'Tournament and player information is in Japanese only.' };
const JP = /[぀-ヿ一-鿿]/;
const norm = (s) => s.replace(/\s+/g, ' ').trim();

const DICT = JSON.parse(fs.readFileSync(path.join(NEW, 'i18n', 'en.json'), 'utf8'));
const t = (s) => { const k = norm(s); return DICT[k] != null ? DICT[k] : null; };

// 文の部分（タグの外）と、タグ（属性）を分けて英語にする。<script>・<style>・コメントの中は変えない
function translateHtml(html, missing) {
  const parts = html.split(/(<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->|<[^>]+>)/i);
  return parts.map((p) => {
    if (!p) return p;
    if (p[0] === '<') {
      if (/^<(script|style|!--)/i.test(p)) return p;
      return p.replace(/\s(alt|title|placeholder|aria-label|content)="([^"]*)"/g, (m, a, v) => {
        if (!JP.test(v)) return m;
        const e = t(v.replace(/&amp;/g, '&')); if (e == null) { missing.add(v); return m; }
        return ` ${a}="${e.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"`;
      });
    }
    if (!JP.test(p)) return p;
    const e = t(p); if (e == null) { missing.add(norm(p)); return p; }
    const lead = p.match(/^\s*/)[0], tail = p.match(/\s*$/)[0];
    return lead + e.replace(/&/g, '&amp;').replace(/</g, '&lt;') + tail;
  }).join('');
}
const alt = (page) => {
  const f = page === 'index' ? '' : page + '.html', fe = page + '.html';
  return [`<link rel="alternate" hreflang="ja" href="${SITE}${f}">`, `<link rel="alternate" hreflang="en" href="${SITE}en/${fe}">`, `<link rel="alternate" hreflang="x-default" href="${SITE}${f}">`];
};
const MARK = ['<!-- i18n:head -->', '<!-- /i18n:head -->'];
const setBlock = (html, where, block) => {
  const re = new RegExp(`${MARK[0]}[\\s\\S]*?${MARK[1]}\\n?`);
  html = html.replace(re, '');
  return html.replace(where, (m) => `${m}\n${MARK[0]}\n${block}\n${MARK[1]}`);
};

function jaPage(page, html) {
  // 日本語のページ：canonical・hreflang と、言葉の切りかえ（en.js）
  const f = page === 'index' ? '' : page + '.html';
  html = setBlock(html, /<meta name="viewport"[^>]*>/, [`<link rel="canonical" href="${SITE}${f}">`, ...alt(page)].join('\n'));
  if (!/src="\.\/en\.js/.test(html)) html = html.replace(/<\/body>/i, '<script src="./en.js?v=20261205"></script>\n</body>');
  return html;
}
function enPage(page, ja, missing) {
  let html = translateHtml(ja, missing);
  html = html.replace(/<html lang="ja"/i, '<html lang="en"');
  html = html.replace(MARK[0], '').replace(/<!-- \/i18n:head -->/, '');
  html = html.replace(/\n?<link rel="canonical"[^>]*>|\n?<link rel="alternate" hreflang[^>]*>/g, '');
  html = html.replace(/<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${SITE}en/${page}.html">`).replace(/<meta property="og:locale" content="ja_JP">/, '<meta property="og:locale" content="en_US">');
  // 先頭：英語のしるし・<base>・相対の URL を変える history のつつみ（?tab=… が /new/ にずれないように）
  const head = [`<base href="../">`, `<script>window.JUFA_LANG='en';(function(){var H=history,f=function(o){return function(s,t,u){if(typeof u==='string'&&/^[?#]/.test(u))u=location.pathname+u;return o.call(H,s,t,u);};};H.pushState=f(H.pushState);H.replaceState=f(H.replaceState);})();</script>`,
    `<link rel="canonical" href="${SITE}en/${page}.html">`, ...alt(page),
    // ヘッダーの連盟名：英語では大きい字が英語名になるので、下の小さい英語名（同じ）は出さない
    `<style>.brandname small{display:none!important}</style>`].join('\n');
  html = html.replace(/<head>/i, `<head>\n<!-- 自動で作ったページ（tools/build-en.mjs）。手で直さない。日本語のページ new/${page}.html と辞書 new/i18n/en.json を直して作り直す -->\n${head}`);
  // 辞書（ページを開いたあとに出る文にも使う）と en.js
  //  en.js がもう読みこまれているページ（大会記録など。データを読む前に要る）は、その場所の前に辞書を入れる
  if (/<script src="\.\/en\.js[^"]*"><\/script>/.test(html)) html = html.replace(/<script src="\.\/en\.js/, '<script src="./i18n/en.js?v=20261205"></script>\n<script src="./en.js');
  else html = html.replace(/<\/body>/i, `<script src="./i18n/en.js?v=20261205"></script>\n<script src="./en.js?v=20261205"></script>\n</body>`);
  // 日本語だけの中身があるページ：上に一言
  if (JA_CONTENT[page]) html = html.replace(/(<body[^>]*>)/i, `$1\n<div class="jaonly nolang" role="note" style="background:#222;color:#ddd;font:500 13px/1.6 'Noto Sans JP',sans-serif;text-align:center;padding:6px 12px">${JA_CONTENT[page]} <a href="${page === 'index' ? './' : page + '.html'}" lang="ja" hreflang="ja" style="color:#ff4d57;font-weight:700" data-ja="1">日本語のページ</a></div>`);
  return html;
}

const check = process.argv.includes('--check');
const missing = new Set(), stale = [];
fs.mkdirSync(path.join(NEW, 'en'), { recursive: true });
for (const page of PAGES) {
  const fp = path.join(NEW, page + '.html');
  const ja0 = fs.readFileSync(fp, 'utf8'), ja = jaPage(page, ja0);
  const before = missing.size;
  const en = enPage(page, ja, missing);
  if (missing.size > before) continue;
  const out = path.join(NEW, 'en', page + '.html');
  if (check) { if (ja !== ja0 || !fs.existsSync(out) || fs.readFileSync(out, 'utf8') !== en) stale.push(page); continue; }
  if (ja !== ja0) fs.writeFileSync(fp, ja);
  fs.writeFileSync(out, en);
}
// 辞書を、ページで使う形（i18n/en.js）にも
const dictJs = `/* 自動で作ったファイル（tools/build-en.mjs）。直すのは new/i18n/en.json */\nwindow.JUFA_I18N_EN={words:${JSON.stringify(DICT)}};\n`;
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n` +
  PAGES.filter((p) => p !== 'record' && p !== 'player' && p !== 'search').flatMap((p) => {
    const ja = SITE + (p === 'index' ? '' : p + '.html'), en = `${SITE}en/${p}.html`;
    const links = `<xhtml:link rel="alternate" hreflang="ja" href="${ja}"/><xhtml:link rel="alternate" hreflang="en" href="${en}"/><xhtml:link rel="alternate" hreflang="x-default" href="${ja}"/>`;
    return [`<url><loc>${ja}</loc>${links}</url>`, `<url><loc>${en}</loc>${links}</url>`];
  }).join('\n') + '\n</urlset>\n';
if (check) {
  if (fs.readFileSync(path.join(NEW, 'i18n', 'en.js'), 'utf8') !== dictJs) stale.push('i18n/en.js');
  if (!fs.existsSync(path.join(NEW, 'sitemap.xml')) || fs.readFileSync(path.join(NEW, 'sitemap.xml'), 'utf8') !== sitemap) stale.push('sitemap.xml');
} else {
  fs.writeFileSync(path.join(NEW, 'i18n', 'en.js'), dictJs);
  fs.writeFileSync(path.join(NEW, 'sitemap.xml'), sitemap);
}
if (missing.size) { console.error(`辞書（new/i18n/en.json）にない日本語の文が ${missing.size} あります。辞書に足してから、もう一度動かしてください：\n` + [...missing].map((x) => '  ' + x).join('\n')); process.exit(1); }
if (stale.length) { console.error('英語のページが古くなっています（node tools/build-en.mjs で作り直す）：' + stale.join('、')); process.exit(1); }
console.log(check ? `英語のページ ${PAGES.length} ページは新しいです` : `英語のページを ${PAGES.length} ページ作りました（new/en/）。sitemap.xml・i18n/en.js も作りました`);
