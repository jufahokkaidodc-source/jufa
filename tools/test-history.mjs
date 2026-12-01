// 歴代成績（new/history.html）の「年度をまたいだ記録」のテスト（公式Webプラットフォーム Phase 6 の一部）
//   リポジトリの一番上で：python3 -m http.server 8778 を動かしてから  node tools/test-history.mjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); }
const B = process.env.BASE || 'http://localhost:8778/new/';
let ok = 0, ng = 0;
const t = async (name, fn) => { try { await fn(); ok++; console.log('  OK', name); } catch (e) { ng++; console.log('  NG', name, '—', e.message); } };
const eq = (a, b, m) => { if (String(a) !== String(b)) throw new Error(`${m}：${a} ≠ ${b}`); };
const b = await chromium.launch();
const page = async (url, w = 1280) => { const p = await b.newPage({ viewport: { width: w, height: 900 } }); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.route(/fonts\.(googleapis|gstatic)|app\.jufahokkaido/, (r) => r.abort()); await p.goto(B + url); await p.waitForSelector('#xs .xs-card'); p.errs = errs; return p; };
// 記録（history/〈年〉.json）を、テストの側でも読む
const H = await (async () => { const p = await b.newPage(); await p.goto(B + 'history.html');
  const r = await p.evaluate(async () => { const idx = await (await fetch('../results/data/history/index.json')).json(); const ys = [...new Set([...(idx.years || []), 2026])];
    const out = {}; for (const y of ys) { const x = await fetch('../results/data/history/' + y + '.json'); if (x.ok) out[y] = await x.json(); } return out; }); await p.close(); return r; })();
const L1 = Object.entries(H).map(([y, d]) => [y, d.competitions.find((c) => /-L1$/.test(c.id))]).filter(([, c]) => c);

await t('X01 優勝回数：1部の回数の合計が、優勝の決まった年の数と同じ', async () => {
  const p = await page('history.html?x=wins'); const card = p.locator('.xs-card').first(); eq(await card.locator('h3').evaluate((x) => x.firstChild.textContent.trim()), '1部', '最初は1部');
  const sum = (await card.locator('.xs-bar b').allTextContents()).reduce((a, x) => a + Number(x), 0);
  eq(sum, L1.filter(([, c]) => c.champion || c.finished).length, '回数の合計'); if (p.errs.length) throw new Error(p.errs[0]); await p.close();
});
await t('X02 1部の順位の移り変わり：優勝の年は1位（赤）・名前の変わった大学は1行', async () => {
  const p = await page('history.html?x=move'); const rows = await p.$$eval('table.xs-mv tbody tr', (rs) => rs.map((r) => r.children[0].textContent));
  if (rows.some((x) => /^道都大学/.test(x))) throw new Error('旧名が別の行'); if (!rows.some((x) => /星槎道都大学.*旧 道都大学/.test(x))) throw new Error('旧名の注がない');
  const c1 = await p.$$eval('table.xs-mv td.c1', (a) => a.length); eq(c1, L1.filter(([, c]) => c.champion).length, '赤（優勝）の数'); await p.close();
});
await t('X03 1部の通算成績：勝点＝勝×3＋分・試合＝勝＋分＋敗', async () => {
  const p = await page('history.html?x=all'); const rows = await p.$$eval('#xs table tbody tr', (rs) => rs.map((r) => [...r.children].map((c) => c.textContent)));
  if (rows.length < 8) throw new Error('行 ' + rows.length);
  for (const r of rows) { const [pts, pl, w, d, l] = [r[4], r[5], r[6], r[7], r[8]].map(Number); eq(pts, w * 3 + d, r[1] + ' の勝点'); eq(pl, w + d + l, r[1] + ' の試合'); }
  const pts = rows.map((r) => Number(r[4])); if (pts.some((v, i) => i && v > pts[i - 1])) throw new Error('勝点の順でない'); await p.close();
});
await t('X04 タブを押すと切りかわり、URL に残る', async () => {
  const p = await page('history.html'); await p.click('#xsTabs [data-x="all"]'); if (!/x=all/.test(p.url())) throw new Error(p.url()); if (!(await p.$('#xs table'))) throw new Error('表がない'); await p.close();
});
await t('X05 英語のページ・320〜1440 で横にはみ出さない（表は表の中で横に動く）', async () => {
  for (const w of [320, 390, 768, 1440]) for (const u of ['history.html?x=move', 'history.html?x=wins', 'en/history.html?x=all']) { const q = await page(u, w); const s = await q.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]); if (s[0] > s[1]) throw new Error(`${u} ${w}px：${s[0]}`); await q.close(); }
});
await b.close();
console.log(`歴代成績のテスト：OK ${ok} / NG ${ng}`); process.exit(ng ? 1 : 0);
