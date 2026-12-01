// お気に入り（new/fav.js・favorites.html）のテスト（公式Webプラットフォーム Phase 3）
//   リポジトリの一番上で：python3 -m http.server 8778 を動かしてから  node tools/test-fav.mjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); }
const B = process.env.BASE || 'http://localhost:8778/new/';
let ok = 0, ng = 0;
const t = async (name, fn) => { try { await fn(); ok++; console.log('  OK', name); } catch (e) { ng++; console.log('  NG', name, '—', e.message); } };
const eq = (a, b, m) => { if (a !== b) throw new Error(`${m}：${a} ≠ ${b}`); };
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
await ctx.route(/fonts\.(googleapis|gstatic)|app\.jufahokkaido|youtube/, (r) => r.abort());
const page = async (url, w) => { const p = await ctx.newPage(); if (w) await p.setViewportSize({ width: w, height: 900 }); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.goto(B + url); await p.waitForTimeout(1500); p.errs = errs; return p; };
// 選手名鑑の最初の選手（実データ）
const first = await (async () => { const p = await page('players.html'); const h = await p.getAttribute('.pl-card', 'href'); await p.close(); return new URL(h, B); })();
const PT = first.searchParams.get('team'), PN = first.searchParams.get('name');

await t('F01 何もないとき：お気に入りのページに、えらび方が出る', async () => {
  const p = await page('favorites.html'); const x = await p.textContent('#out'); if (!/チームのページ/.test(x) || !/選手のページ/.test(x)) throw new Error(x.slice(0, 80)); if (p.errs.length) throw new Error(p.errs[0]); await p.close();
});
await t('F02 選手のページで ☆ を押すと覚える・もう一度開いても ★ のまま', async () => {
  const p = await page('player.html' + first.search); await p.click('#pfav'); eq(await p.getAttribute('#pfav', 'aria-pressed'), 'true', '押したあと');
  const v = await p.evaluate(() => JSON.parse(localStorage.getItem('jufa:favp'))); eq(v.length, 1, '覚えた数'); eq(v[0].team, PT, 'チーム'); await p.close();
  const q = await page('player.html' + first.search); eq(await q.getAttribute('#pfav', 'aria-pressed'), 'true', '開き直し'); await q.close();
});
await t('F03 お気に入りのページ：選手が出て、選手のページへ・外すと消える', async () => {
  const p = await page('favorites.html'); const a = await p.getAttribute('.fv-p a', 'href'); if (!a.includes('name=' + encodeURIComponent(PN))) throw new Error(a);
  if (!/得点|記録はまだ/.test(await p.textContent('.fv-p'))) throw new Error('成績の欄がない'); await p.click('.fv-x'); await p.waitForTimeout(200);
  eq(await p.$$eval('.fv-p', (x) => x.length), 0, '外したあと'); await p.close();
});
await t('F04 選手名鑑：「お気に入りの選手だけ」と ★', async () => {
  const p = await page('player.html' + first.search); await p.click('#pfav'); await p.close();
  const q = await page('players.html'); await q.waitForFunction(() => /\d/.test(document.getElementById('cnt').textContent)); if (await q.isHidden('#favBox')) throw new Error('しぼりこみが出ない'); await q.check('#favOnly'); await q.waitForTimeout(200);
  eq(await q.$$eval('.pl-card', (x) => x.length), 1, 'お気に入りだけ'); if (!(await q.$('.pl-card .fv'))) throw new Error('★ がない'); if (!/fav=1/.test(q.url())) throw new Error(q.url()); await q.close();
});
await t('F05 お気に入りのチーム：お気に入りのページに次の試合・前の試合・順位、大会記録で金色', async () => {
  const p = await page('results.html?comp=2026-L1&tab=standings'); const id = await p.evaluate(() => JSON.parse(localStorage.getItem('jufa:fav') || 'null'));
  await p.evaluate(() => localStorage.setItem('jufa:fav', JSON.stringify({ comp: '2026-L1', id: 'SAPPORO-L1', name: '札幌大学', short: '札大', univ: '札幌大学' }))); await p.reload(); await p.waitForTimeout(1500);
  eq(await p.$$eval('tr.stand.isfav', (x) => x.length), 1, '順位表の金色'); await p.goto(B + 'results.html?comp=2026-L1'); await p.waitForTimeout(1500);
  const n = await p.$$eval('.mrow.isfav', (x) => x.length); if (n < 5) throw new Error('日程の金色 ' + n); await p.close();
  const q = await page('favorites.html'); const x = await q.textContent('.fv-team'); if (!/前の試合/.test(x) || !/位/.test(x)) throw new Error(x.slice(0, 120)); await q.close();
});
await t('F06 英語のページ・320〜1440 で横にはみ出さない', async () => {
  const p = await page('en/favorites.html'); const h = await p.textContent('main h2, .fv-h'); if (/[぀-ヿ一-鿿]/.test(h)) throw new Error('日本語 ' + h); await p.close();
  for (const w of [320, 390, 768, 1440]) for (const u of ['favorites.html', 'en/favorites.html', 'player.html' + first.search]) { const q = await page(u, w); const s = await q.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]); if (s[0] > s[1]) throw new Error(`${u} ${w}px：${s[0]}`); await q.close(); }
});
await b.close();
console.log(`お気に入りのテスト：OK ${ok} / NG ${ng}`); process.exit(ng ? 1 : 0);
