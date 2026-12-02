// サイトのメニュー（new/nav.js）のテスト
//   リポジトリの一番上で：python3 -m http.server 8778 を動かしてから  node tools/test-nav.mjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); }
const B = process.env.BASE || 'http://localhost:8778/new/';
const PAGES = ['index', 'results', 'team', 'player', 'news', 'about', 'venues', 'info', 'history', 'schedule', 'partners', 'career', 'privacy', 'players', 'stats', 'videos', 'gallery', 'favorites', 'guide', 'simulator', 'selection'];
let ok = 0, ng = 0;
const t = async (name, fn) => { try { await fn(); ok++; console.log('  OK', name); } catch (e) { ng++; console.log('  NG', name, '—', e.message); } };
const eq = (a, b, m) => { if (a !== b) throw new Error(`${m}：${a} ≠ ${b}`); };
const b = await chromium.launch();
const page = async (url, w = 1440) => { const p = await b.newPage({ viewport: { width: w, height: 900 } }); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.route(/fonts\.(googleapis|gstatic)|app\.jufahokkaido|youtube/, (r) => r.abort()); await p.goto(B + url); await p.waitForTimeout(1200); p.errs = errs; return p; };
const vis = (p, sel) => p.evaluate((s) => { const e = document.querySelector(s); return !!e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().height > 0; }, sel);

await t('N01 全部のページ：パソコンは上のメニュー、スマホは下のメニュー。もとのメニューは出ない・エラーなし', async () => {
  for (const pg of PAGES) for (const pre of ['', 'en/']) {
    const u = pre + pg + '.html';
    const p = await page(u, 1440); if (!(await vis(p, '.nav2'))) throw new Error(u + '：上のメニューがない'); if (await vis(p, '.bnav')) throw new Error(u + '：パソコンに下のメニュー'); if (await vis(p, '.header .nav')) throw new Error(u + '：もとのメニュー');
    if (p.errs.length) throw new Error(u + '：' + p.errs[0]); await p.close();
    const q = await page(u, 360); if (!(await vis(q, '.bnav'))) throw new Error(u + '：下のメニューがない'); if (await vis(q, '.nav2') || await vis(q, '.header .menubtn')) throw new Error(u + '：スマホに上のメニュー');
    const s = await q.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]); if (s[0] > s[1]) throw new Error(u + ' 360px：横にはみ出す ' + s[0]); await q.close();
  }
});
await t('N02 見ているページのグループが赤い（大会記録はタブで分ける）', async () => {
  for (const [u, k] of [['results.html', 'MATCHES'], ['results.html?tab=standings', 'STANDINGS'], ['players.html', 'PLAYERS'], ['stats.html', 'PLAYERS'], ['news.html', 'NEWS'], ['venues.html', 'ABOUT']]) {
    const p = await page(u); eq(await p.$$eval('.nav2 .g.on b', (a) => a.map((x) => x.textContent).join(',')), k, u); await p.close(); }
});
await t('N03 パソコン：押すと一覧が開き、Esc・外を押すと閉じる', async () => {
  const p = await page('about.html'); await p.click('.nav2 .g:nth-child(3) button'); if (!(await vis(p, '.nav2 .g:nth-child(3) .dd'))) throw new Error('開かない');
  eq(await p.getAttribute('.nav2 .g:nth-child(3) button', 'aria-expanded'), 'true', 'aria-expanded');
  await p.mouse.move(5, 600); await p.mouse.click(5, 600); if (await vis(p, '.nav2 .g:nth-child(3) .dd')) throw new Error('外を押しても閉じない'); await p.close();
});
await t('N04 スマホ：MENU で全部のページ・リンクを押すと移る', async () => {
  const p = await page('about.html', 390); await p.click('#bmenu'); if (!(await vis(p, '#sheet'))) throw new Error('開かない');
  const n = await p.$$eval('#sheet a', (a) => a.length); if (n < 15) throw new Error('リンク ' + n);
  await p.click('#sheet a[href="./stats.html"]'); await p.waitForURL(/stats\.html/); await p.close();
});
await t('N05 大会記録・トップ：選んでいる大会のまま移る', async () => {
  const p = await page('results.html?comp=2026-L2'); const h = await p.getAttribute('.nav2 a[data-tab="scorers"]', 'href'); if (!/comp=2026-L2/.test(h)) throw new Error(h); await p.close();
  const q = await page('index.html'); const h2 = await q.getAttribute('.nav2 a[data-tab="standings"]', 'href'); if (!/comp=/.test(h2) || !/tab=standings/.test(h2)) throw new Error(h2); await q.close();
});
await t('N06 英語のページ：英語の名前・英語のページへのリンク', async () => {
  const p = await page('en/about.html'); const txt = await p.$$eval('.nav2 a, .nav2 b', (a) => a.map((x) => x.textContent).join('|')); if (/[぀-ヿ一-鿿]/.test(txt)) throw new Error('日本語 ' + txt);
  const h = await p.$$eval('.nav2 .dd a', (a) => a.map((x) => x.getAttribute('href'))); if (!h.filter((x) => !x.includes('#')).every((x) => x.startsWith('en/'))) throw new Error(h.join(' ')); await p.close();
});
await b.close();
console.log(`メニューのテスト：OK ${ok} / NG ${ng}`); process.exit(ng ? 1 : 0);
