// 英語のページのテスト（公式Webプラットフォーム Phase 1。仕様書 T01・T09・T10・T21・T23）
//   リポジトリの一番上で：python3 -m http.server 8778 を動かしてから  node tools/test-en.mjs
//   （Playwright を使う。npm i -g playwright か、Playwright のある環境で）
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); }
const B = process.env.BASE || 'http://localhost:8778/new/';
let ok = 0, ng = 0;
const t = async (name, fn) => { try { await fn(); ok++; console.log('  OK', name); } catch (e) { ng++; console.log('  NG', name, '—', e.message); } };
const eq = (a, b, m) => { if (a !== b) throw new Error(`${m}：${a} ≠ ${b}`); };
const b = await chromium.launch();
const page = async (url, w = 1280) => { const p = await b.newPage({ viewport: { width: w, height: 900 } }); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.route(/fonts\.(googleapis|gstatic)|app\.jufahokkaido|youtube/, (r) => r.abort()); await p.goto(B + url); await p.waitForTimeout(2000); p.errs = errs; return p; };
const PAGES = ['index', 'results', 'team', 'player', 'news', 'about', 'venues', 'info', 'history', 'schedule', 'partners', 'career', 'privacy', 'record', 'players', 'stats', 'videos', 'gallery', 'favorites', 'guide', 'simulator', 'selection'];

await t('T01 今の日本語のページ・URL はそのまま開ける（日本語のまま）', async () => {
  for (const pg of ['', 'results.html', 'results.html?tab=standings', 'team.html', 'news.html']) { const p = await page(pg); eq(await p.evaluate(() => document.documentElement.lang), 'ja', pg); if (p.errs.length) throw new Error(pg + '：' + p.errs[0]); await p.close(); }
});
await t('T09 日本語 → 英語 → 日本語 で、同じ大会・タブのまま', async () => {
  const p = await page('results.html?comp=2026-L1&tab=standings');
  await p.click('.langbtn'); await p.waitForTimeout(2000);
  const u = new URL(p.url()); eq(u.pathname, '/new/en/results.html', '英語のURL'); eq(u.searchParams.get('comp'), '2026-L1', '大会'); eq(u.searchParams.get('tab'), 'standings', 'タブ');
  eq(await p.evaluate(() => document.documentElement.lang), 'en', 'lang');
  await p.click('.langbtn'); await p.waitForTimeout(1500);
  const v = new URL(p.url()); eq(v.pathname, '/new/results.html', '日本語のURL'); eq(v.searchParams.get('tab'), 'standings', 'タブ'); await p.close();
});
await t('T09 英語のページの中のリンク・タブの切りかえは英語のページのまま（URLの書きかえも /new/en/ のまま）', async () => {
  const p = await page('en/results.html?comp=2026-L1');
  const bad = await p.evaluate(() => [...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href')).filter((h) => /^(\.\/)?(results|index|team|news|about|player)\.html/.test(h)));
  if (bad.length) throw new Error('日本語のページへのリンク：' + bad.slice(0, 3).join(' '));
  // 見えているタブ（メニューの中の、閉じている一覧のリンクではなく）
  const tab = p.locator('#subtabs a[href*="tab=standings"]').first(); if (!(await tab.count())) throw new Error('順位表のタブがない'); await tab.click(); await p.waitForTimeout(1200);
  if (!/tab=standings/.test(p.url())) throw new Error('タブが切りかわらない：' + p.url());
  if (!new URL(p.url()).pathname.startsWith('/new/en/')) throw new Error('URL が日本語のページにずれた：' + p.url()); await p.close();
});
await t('T09 前のリンク ?lang=en は英語のページへ（同じ大会のまま）', async () => {
  const p = await page('results.html?comp=2026-L1&lang=en'); const u = new URL(p.url());
  eq(u.pathname, '/new/en/results.html', 'URL'); eq(u.searchParams.get('comp'), '2026-L1', '大会'); eq(u.searchParams.get('lang'), null, 'lang は消す'); await p.close();
});
await t('T10・T23 英語のページ：lang・title・説明・canonical・hreflang・エラーなし', async () => {
  for (const pg of PAGES) {
    const p = await page(`en/${pg}.html`);
    const r = await p.evaluate(() => ({ lang: document.documentElement.lang, title: document.title, desc: (document.querySelector('meta[name=description]') || {}).content || '',
      can: (document.querySelector('link[rel=canonical]') || {}).href, hl: [...document.querySelectorAll('link[rel=alternate][hreflang]')].map((l) => l.hreflang + '=' + l.href) }));
    eq(r.lang, 'en', pg + ' lang');
    if (/[぀-ヿ一-鿿]/.test(r.title) && !['team', 'player'].includes(pg)) throw new Error(pg + ' の title が日本語：' + r.title);
    if (/[぀-ヿ一-鿿]/.test(r.desc)) throw new Error(pg + ' の説明が日本語');
    eq(r.can, `https://www.jufahokkaido.com/new/en/${pg}.html`, pg + ' canonical');
    if (r.hl.length !== 3) throw new Error(pg + ' hreflang が3つでない');
    if (p.errs.length) throw new Error(pg + '：' + p.errs[0]); await p.close();
  }
});
await t('T23 日本語のページにも canonical・hreflang（自分のURL）', async () => {
  const p = await page('results.html'); const r = await p.evaluate(() => ({ can: document.querySelector('link[rel=canonical]').href, en: document.querySelector('link[hreflang=en]').href }));
  eq(r.can, 'https://www.jufahokkaido.com/new/results.html', 'canonical'); eq(r.en, 'https://www.jufahokkaido.com/new/en/results.html', 'hreflang en'); await p.close();
});
await t('T21 英語のページ 320・375・768・1024・1440 で横にはみ出さない', async () => {
  for (const w of [320, 375, 768, 1024, 1440]) for (const pg of ['index', 'results', 'team', 'partners', 'career']) {
    const p = await page(`en/${pg}.html`, w); const ov = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (ov > 1) throw new Error(`${pg} ${w}px：${ov}px`); await p.close();
  }
});
await b.close();
console.log(`英語のページのテスト：OK ${ok} / NG ${ng}`);
process.exit(ng ? 1 : 0);
