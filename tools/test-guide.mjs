// 観戦ガイド（new/guide.html）のテスト（公式Webプラットフォーム Phase 3）
//   リポジトリの一番上で：python3 -m http.server 8778 を動かしてから  node tools/test-guide.mjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); }
const B = process.env.BASE || 'http://localhost:8778/new/';
let ok = 0, ng = 0;
const t = async (name, fn) => { try { await fn(); ok++; console.log('  OK', name); } catch (e) { ng++; console.log('  NG', name, '—', e.message); } };
const eq = (a, b, m) => { if (a !== b) throw new Error(`${m}：${a} ≠ ${b}`); };
const b = await chromium.launch();
const jst = (n) => new Date(Date.now() + 9 * 3600e3 + n * 864e5).toISOString().slice(0, 10);
// opt.up：2026-L1-101 を「n日後・結果なし」に書きかえる。opt.guide：data/guide.json の中身
const page = async (url, opt = {}, w = 1280) => { const p = await b.newPage({ viewport: { width: w, height: 900 } }); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.route(/fonts\.(googleapis|gstatic)|app\.jufahokkaido/, (r) => r.abort());
  if (opt.up != null) await p.route(/results\/data\/2026-L1\.json/, async (r) => { const res = await r.fetch(); const j = await res.json(); const m = j.matches.find((x) => x.matchId === '2026-L1-101'); delete m.score; m.status = 'scheduled'; m.date = jst(opt.up); r.fulfill({ response: res, json: j }); });
  if (opt.guide) await p.route(/new\/data\/guide\.json/, (r) => r.fulfill({ json: opt.guide }));
  await p.goto(B + url); await p.waitForFunction(() => !/読み込み中|Loading/.test(document.getElementById('up').textContent)); p.errs = errs; return p; };

await t('U01 決まりがまだないとき：「準備しています」と出る（決まりを作って出さない）', async () => {
  const p = await page('guide.html', { guide: { common: [], venues: {} } }); if (!/準備しています/.test(await p.textContent('#rules'))) throw new Error(await p.textContent('#rules'));
  eq(await p.$$eval('.gd-rule', (x) => x.length), 0, '決まりの数'); if (p.errs.length) throw new Error(p.errs[0]); await p.close();
});
await t('U02 これから2週間の試合が出て、会場の行き方・駐車場と、試合・会場案内へのリンク', async () => {
  const p = await page('guide.html', { up: 3 }); const n = await p.$$eval('.gd-m', (x) => x.length); if (n < 1) throw new Error('試合がない');
  const h = await p.getAttribute('.gd-m .mt a', 'href'); if (!/match=2026-L1-101/.test(h)) throw new Error(h);
  const v = await p.textContent('.gd-m .gd-v'); if (!/行き方|この会場の案内は/.test(v)) throw new Error(v.slice(0, 80)); await p.close();
  const q = await page('guide.html', { up: 30 }); if (await q.$('.gd-m .mt a[href*="2026-L1-101"]')) throw new Error('2週間より先の試合が出る'); await q.close();
});
await t('U03 事務局が決まりを入れると、全体と会場ごとの決まりが出る', async () => {
  const p0 = await page('guide.html', { up: 2 }); const vn = await p0.$eval('.gd-m .gd-v b', (x) => x.textContent); await p0.close();
  const p = await page('guide.html', { up: 2, guide: { updatedAt: '2027-04-01', common: [{ title: 'テストの決まり', text: '説明' }], venues: { [vn]: [{ title: '会場のテストの決まり' }] } } });
  eq(await p.$$eval('.gd-rule', (x) => x.length), 1, '全体の決まり'); if (!/会場のテストの決まり/.test(await p.textContent('#up'))) throw new Error('会場ごとの決まりが出ない'); await p.close();
});
await t('U06 今の data/guide.json の決まりが全部出る', async () => {
  const g = await (await fetch(B + 'data/guide.json')).json(); const p = await page('guide.html'); eq(await p.$$eval('.gd-rule', (x) => x.length), g.common.length, '決まりの数'); await p.close();
});
await t('U04 試合がないときは、年間日程表へ案内', async () => {
  const p = await page('guide.html'); const x = await p.textContent('#up'); if (!/予定されている試合はありません|\.gd-m/.test(x) && !(await p.$('.gd-m'))) throw new Error(x); await p.close();
});
await t('U05 英語のページ・320〜1440 で横にはみ出さない', async () => {
  const p = await page('en/guide.html', { up: 3 }); const h = await p.$$eval('.gd-h', (a) => a.map((x) => x.textContent).join('|')); if (/[぀-ヿ一-鿿]/.test(h)) throw new Error(h); await p.close();
  for (const w of [320, 390, 768, 1440]) for (const u of ['guide.html', 'en/guide.html']) { const q = await page(u, { up: 3 }, w); const s = await q.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]); if (s[0] > s[1]) throw new Error(`${u} ${w}px：${s[0]}`); await q.close(); }
});
await b.close();
console.log(`観戦ガイドのテスト：OK ${ok} / NG ${ng}`); process.exit(ng ? 1 : 0);
