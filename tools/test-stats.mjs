// データセンター（new/stats.html・stats-app.js）のテスト（仕様 v1.1 DP02・DP05・DP06・DP10・DP14・DP17）
//   リポジトリの一番上で：python3 -m http.server 8778 を動かしてから  node tools/test-stats.mjs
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
  await p.route(/fonts\.(googleapis|gstatic)|app\.jufahokkaido/, (r) => r.abort()); await p.goto(B + url);
  await p.waitForFunction(() => { const o = document.getElementById('out'); return o && !/読み込み中|Loading/.test(o.textContent); }, null, { timeout: 30000 }); p.errs = errs; return p; };
const col = (p, i) => p.$$eval('.dc-t tbody tr', (rs, i) => rs.map((r) => r.children[i].textContent), i);
const TABS = ['overview', 'league', 'teams', 'players', 'team-compare', 'player-compare', 'records', 'development', 'methodology'];

await t('S01 9つのタブが全部開ける・エラーなし・収録率（公式記録 n/m）が出る', async () => {
  for (const tab of TABS) { const p = await page('stats.html?tab=' + tab); if (p.errs.length) throw new Error(tab + '：' + p.errs[0]); if (!/公式記録 \d+\/\d+/.test(await p.textContent('.dc-cov'))) throw new Error(tab + '：収録率がない'); await p.close(); }
});
await t('S02 選手ランキング：得点の順・1,2,2,4 の順位・URL に残る', async () => {
  const p = await page('stats.html?tab=players'); const v = (await col(p, 4)).map(Number), r = (await col(p, 0)).map(Number);
  if (v.some((x, i) => i && x > v[i - 1])) throw new Error('得点の順でない');
  for (let i = 1; i < v.length; i++) { if (v[i] === v[i - 1] && r[i] !== r[i - 1]) throw new Error('同じ値で順位がちがう'); if (v[i] !== v[i - 1] && r[i] !== i + 1) throw new Error('順位のとび方'); }
  await p.selectOption('#fMetric', 'min'); if (!/metric=min/.test(p.url())) throw new Error(p.url()); await p.close();
});
await t('S03 90分あたり：最低出場時間（270分）未満の選手は出さない・2桁', async () => {
  const p = await page('stats.html?tab=players&metric=g90'); const min = (await col(p, 6)).map(Number); if (!min.length || min.some((x) => x < 270)) throw new Error('270分未満がいる');
  const v = await col(p, 4); if (!v.every((x) => /^\d+\.\d\d$/.test(x))) throw new Error(v.slice(0, 3).join(',')); await p.close();
});
await t('S04 公式記録が少ない大会：未記録は「—」（0 にしない）', async () => {
  const p = await page('stats.html?tab=players&comp=2026-L2'); const apps = await col(p, 5); if (!apps.includes('—')) throw new Error('— がない'); await p.close();
});
await t('S05 大会を変えると、大学のしぼりこみ・比較の選択はリセット（知らせを出す）', async () => {
  const p = await page('stats.html?tab=players&club=%E6%9C%AD%E5%A4%A7'); await p.selectOption('#fComp', '2026-PM'); await p.waitForTimeout(300);
  if (/club=/.test(p.url())) throw new Error('大学が残る ' + p.url()); if (!(await p.$('.dc-note'))) throw new Error('知らせがない'); await p.close();
});
await t('S06 チーム比較：同じ物差し・この大会の対戦・URL に残る', async () => {
  const p = await page('stats.html?tab=team-compare'); if ((await p.$$('.dc-cmp .r')).length < 10) throw new Error('行が少ない'); if (!(await p.$('.dc-h2h li'))) throw new Error('対戦がない');
  if (!/t1=/.test(p.url())) throw new Error(p.url()); await p.close();
});
await t('S07 選手比較：GK以外の GK完封は N/A・90分あたりに切りかえ', async () => {
  const p = await page('stats.html?tab=player-compare'); const x = await p.textContent('.dc-cmp'); if (!/N\/A/.test(x)) throw new Error('N/A がない');
  await p.check('#fPer90'); if (!/per90=1/.test(p.url())) throw new Error(p.url()); await p.close();
});
await t('S08 前のURL（?v=teams）も開ける', async () => {
  const p = await page('stats.html?v=teams'); eq(await p.getAttribute('#tabs [aria-selected="true"]', 'data-t'), 'team-compare', 'タブ'); await p.close();
});
await t('S09 日英：同じ数字・同じ並び、英語のページは見出しが英語', async () => {
  const a = await page('stats.html?tab=players'), e = await page('en/stats.html?tab=players');
  eq((await col(a, 4)).slice(0, 20).join(','), (await col(e, 4)).slice(0, 20).join(','), '得点の並び');
  const h = await e.$$eval('#tabs button, .dc-sec h2, .dc-t th', (x) => x.map((y) => y.textContent).join('|')); if (JP.test(h)) throw new Error('日本語が残る ' + h.match(/[^|]*[぀-ヿ一-鿿][^|]*/)[0]);
  await a.close(); await e.close();
});
await t('S10 320・390・768・1440 で横にはみ出さない（表は表の中で横に動く）', async () => {
  for (const w of [320, 390, 768, 1440]) for (const tab of ['overview', 'players', 'team-compare', 'player-compare', 'league']) { const p = await page('stats.html?tab=' + tab, w);
    const s = await p.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]); if (s[0] > s[1]) throw new Error(`${tab} ${w}px：${s[0]}`); await p.close(); }
});
await b.close();
console.log(`データセンターのテスト：OK ${ok} / NG ${ng}`); process.exit(ng ? 1 : 0);
