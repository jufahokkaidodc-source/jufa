// 順位シミュレーター（new/simulator.html）のテスト（公式Webプラットフォーム Phase 6 の一部）
//   リポジトリの一番上で：python3 -m http.server 8778 を動かしてから  node tools/test-simulator.mjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); }
const B = process.env.BASE || 'http://localhost:8778/new/';
let ok = 0, ng = 0;
const t = async (name, fn) => { try { await fn(); ok++; console.log('  OK', name); } catch (e) { ng++; console.log('  NG', name, '—', e.message); } };
const eq = (a, b, m) => { if (String(a) !== String(b)) throw new Error(`${m}：${a} ≠ ${b}`); };
const JP = /[぀-ヿ一-鿿]/;
const b = await chromium.launch();
const page = async (url, w = 1280) => { const p = await b.newPage({ viewport: { width: w, height: 900 } }); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.route(/fonts\.(googleapis|gstatic)|app\.jufahokkaido/, (r) => r.abort()); await p.goto(B + url); await p.waitForSelector('.sm-t, .empty:not(:empty)'); await p.waitForTimeout(200); p.errs = errs; return p; };
const table = (p) => p.$$eval('.sm-t tbody tr', (rs) => rs.map((r) => ({ team: r.children[1].firstChild.textContent, pts: +r.children[2].textContent, rank: parseInt(r.children[0].textContent, 10) })));

for (const comp of ['2026-L1', '2026-L2', '2026-IL']) {
  await t(`M01 ${comp}：残りの試合に本当の結果を入れると、公式の順位表と同じになる`, async () => {
    const p = await page('simulator.html?comp=' + comp + '&from=5'); const D = await p.evaluate((c) => fetch('../results/data/' + c + '.json').then((r) => r.json()), comp);
    // 1試合ごとに描き直すので、毎回 試合ID で行をさがす
    for (const id of await p.$$eval('.sm-m', (a) => a.map((x) => x.dataset.m))) { const m = D.matches.find((x) => x.matchId === id); if (!m.score) continue;
      const row = p.locator(`.sm-m[data-m="${id}"]`); await row.locator('input').nth(0).fill(String(m.score.home)); await row.locator('input').nth(1).fill(String(m.score.away)); await row.locator('input').nth(1).dispatchEvent('change'); }
    const tb = await table(p), off = D.groups[0].table;
    eq(tb.map((x) => x.pts).join(','), off.map((x) => x.points).join(','), '勝点の並び');
    eq(tb.map((x) => x.team).join(','), off.map((x) => x.team.short).join(','), 'チームの並び'); if (p.errs.length) throw new Error(p.errs[0]); await p.close();
  });
}
await t('M02 「勝」を押すと勝点が3ふえ、もう一度押すと消える・URL に大会と節が残る', async () => {
  const p = await page('simulator.html?comp=2026-L1&from=10'); const t0 = await table(p);
  const row = (await p.$$('.sm-m'))[0]; const home = (await row.$eval('.h', (x) => x.textContent)); await (await row.$('[data-k="H"]')).click();
  const t1 = await table(p); eq(t1.find((x) => x.team === home).pts, t0.find((x) => x.team === home).pts + 3, '勝点');
  if (!/comp=2026-L1/.test(p.url()) || !/from=10/.test(p.url())) throw new Error(p.url());
  await (await (await p.$$('.sm-m'))[0].$('[data-k="H"]')).click(); eq((await table(p)).find((x) => x.team === home).pts, t0.find((x) => x.team === home).pts, '消したあと'); await p.close();
});
await t('M03 「選んだ結果を消す」で全部もとにもどる', async () => {
  const p = await page('simulator.html?comp=2026-L1&from=10'); const t0 = await table(p);
  for (const id of (await p.$$eval('.sm-m', (a) => a.map((x) => x.dataset.m))).slice(0, 5)) await p.click(`.sm-m[data-m="${id}"] [data-k="A"]`);
  await p.click('#clr'); eq(JSON.stringify(await table(p)), JSON.stringify(t0), 'もとの順位表'); await p.close();
});
await t('M04 リーグの大会だけ選べる（トーナメント・入替戦は出さない）', async () => {
  const p = await page('simulator.html'); const o = await p.$$eval('#comp option', (a) => a.map((x) => x.value)); if (o.some((x) => /ROOKIE|PM|PO/.test(x))) throw new Error(o.join(',')); await p.close();
});
await t('M05 英語のページ・320〜1440 で横にはみ出さない', async () => {
  const p = await page('en/simulator.html?comp=2026-L1&from=10'); const h = await p.$$eval('.sm-box h2, .sm-t th', (a) => a.map((x) => x.textContent).join('|')); if (JP.test(h)) throw new Error(h); await p.close();
  for (const w of [320, 390, 768, 1440]) for (const u of ['simulator.html?comp=2026-L1&from=10', 'en/simulator.html?comp=2026-L1&from=10']) { const q = await page(u, w); const s = await q.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]); if (s[0] > s[1]) throw new Error(`${u} ${w}px：${s[0]}`); await q.close(); }
});
await b.close();
console.log(`順位シミュレーターのテスト：OK ${ok} / NG ${ng}`); process.exit(ng ? 1 : 0);
