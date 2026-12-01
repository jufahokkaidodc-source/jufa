// データセンター（new/stats.html）のテスト（公式Webプラットフォーム Phase 2）
//   リポジトリの一番上で：python3 -m http.server 8778 を動かしてから  node tools/test-stats.mjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); }
const B = process.env.BASE || 'http://localhost:8778/new/';
let ok = 0, ng = 0;
const t = async (name, fn) => { try { await fn(); ok++; console.log('  OK', name); } catch (e) { ng++; console.log('  NG', name, '—', e.message); } };
const eq = (a, b, m) => { if (a !== b) throw new Error(`${m}：${a} ≠ ${b}`); };
const b = await chromium.launch();
const page = async (url, w = 1280) => { const p = await b.newPage({ viewport: { width: w, height: 900 } }); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.route(/fonts\.(googleapis|gstatic)|app\.jufahokkaido/, (r) => r.abort()); await p.goto(B + url); await p.waitForFunction(() => !/読み込み中|Loading/.test(document.getElementById('out').textContent)); p.errs = errs; return p; };
const col = (p, i) => p.$$eval('.dc-t tbody tr', (rs, i) => rs.map((r) => Number(r.children[i].textContent)), i);

await t('S01 選手の成績：はじめは得点の多い順・見出しを押すと並びかわる・URL に残る', async () => {
  const p = await page('stats.html'); const g = await col(p, 7); if (!g.length) throw new Error('行がない');
  if (g.some((v, i) => i && v > g[i - 1])) throw new Error('得点の順でない'); if (p.errs.length) throw new Error(p.errs[0]);
  await p.click('[data-sort="min"]'); const m = await col(p, 6); if (m.some((v, i) => i && v > m[i - 1])) throw new Error('時間の順でない');
  if (!/sort=min/.test(p.url())) throw new Error('URL ' + p.url());
  await p.click('[data-sort="min"]'); const m2 = await col(p, 6); if (m2.some((v, i) => i && v < m2[i - 1])) throw new Error('少ない順にならない'); await p.close();
});
await t('S02 しぼりこみ（ポジション・出場時間）と URL から開く', async () => {
  const p = await page('stats.html?pos=FW&min=450'); eq(await p.inputValue('#pos'), 'FW', 'ポジション');
  const pos = await p.$$eval('.dc-t tbody tr', (rs) => rs.map((r) => r.children[3].textContent)); if (!pos.length || pos.some((x) => x !== 'FW')) throw new Error('FW 以外');
  if ((await col(p, 6)).some((v) => v < 450)) throw new Error('450分未満'); await p.close();
});
await t('S03 何試合から集計したかを出す（速報は入れない）', async () => {
  const p = await page('stats.html'); const c = await p.textContent('#cov'); if (!/公式記録が確定した \d+ 試合/.test(c)) throw new Error(c); await p.close();
});
await t('S04 チームをくらべる：2チームの順位表の数字が順位表と同じ', async () => {
  const p = await page('stats.html?v=teams'); const r = await p.$$eval('.dc-cmp .r', (rs) => rs.map((x) => [x.querySelector('.lb').textContent, x.children[0].textContent, x.children[2].textContent]));
  const pts = r.find((x) => x[0] === '勝点'); if (!pts) throw new Error('勝点の行がない');
  const t1 = await p.inputValue('#t1'); const comp = await p.inputValue('#comp');
  const D = await p.evaluate((c) => fetch('../results/data/' + c + '.json').then((x) => x.json()), comp);
  const row = [].concat(...D.groups.map((g) => g.table)).find((x) => x.team.id === t1); eq(Number(pts[1]), row.points, '勝点'); await p.close();
});
await t('S05 英語のページ：見出し・数字・リンク', async () => {
  const p = await page('en/stats.html'); const h = await p.$$eval('.dc-t th', (a) => a.map((x) => x.textContent).join('|')); if (/[぀-ヿ一-鿿]/.test(h)) throw new Error('日本語が残る ' + h);
  const a = await p.getAttribute('.dc-t td.nm a', 'href'); if (!/^en\/player\.html\?/.test(a)) throw new Error(a); await p.close();
});
await t('S06 320・390・768・1440 で横にはみ出さない（表は表の中で横に動く）', async () => {
  for (const w of [320, 390, 768, 1440]) for (const u of ['stats.html', 'stats.html?v=teams', 'en/stats.html']) { const p = await page(u, w);
    const s = await p.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]); if (s[0] > s[1]) throw new Error(`${u} ${w}px：${s[0]}`); await p.close(); }
});
await b.close();
console.log(`データセンターのテスト：OK ${ok} / NG ${ng}`); process.exit(ng ? 1 : 0);
