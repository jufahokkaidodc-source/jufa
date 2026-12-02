// 学生選抜（new/selection.html）のテスト
//   リポジトリの一番上で：python3 -m http.server 8778 を動かしてから  node tools/test-selection.mjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); }
const B = process.env.BASE || 'http://localhost:8778/new/';
let ok = 0, ng = 0;
const t = async (name, fn) => { try { await fn(); ok++; console.log('  OK', name); } catch (e) { ng++; console.log('  NG', name, '—', e.message); } };
const eq = (a, b, m) => { if (String(a) !== String(b)) throw new Error(`${m}：${a} ≠ ${b}`); };
const b = await chromium.launch();
const page = async (url, w = 1280, sel) => { const p = await b.newPage({ viewport: { width: w, height: 900 } }); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.route(/fonts\.(googleapis|gstatic)|app\.jufahokkaido/, (r) => r.abort());
  if (sel) await p.route(/results\/data\/selection\.json/, (r) => r.fulfill({ json: sel }));
  await p.goto(B + url); await p.waitForFunction(() => !/読み込み中|Loading/.test(document.getElementById('out').textContent)); p.errs = errs; return p; };
const D = await (await fetch(B + 'data/selection.json')).json();
const E = D.editions[0];

await t('E01 大会・試合結果・順位・メンバー・スタッフ・出典が出る', async () => {
  const p = await page('selection.html');
  eq(await p.$$eval('.se-m', (x) => x.length), E.matches.length, '試合'); eq(await p.$$eval('.se-p', (x) => x.length), E.players.length, 'メンバー');
  eq(await p.$$eval('.se-staff > div', (x) => x.length), E.staff.length, 'スタッフ'); if (!(await p.$('tr.me'))) throw new Error('自分のチームの行が赤くない');
  if (!/8位/.test(await p.textContent('.se-pl'))) throw new Error('順位'); eq(await p.$$eval('.se-src a', (x) => x.length), E.sources.length, '出典'); if (p.errs.length) throw new Error(p.errs[0]); await p.close();
});
await t('E02 選手の生年月日・身長・体重は、データにもページにもない', async () => {
  for (const pl of E.players) for (const k of Object.keys(pl)) if (!['no', 'pos', 'name', 'kana', 'univ', 'grade', 'photo'].includes(k)) throw new Error('余計な項目 ' + k);
  const p = await page('selection.html'); const x = await p.textContent('#out'); if (/\d{4}\/\d{1,2}\/\d{1,2}|cm|kg/.test(x)) throw new Error('生年月日・身長・体重が出ている'); await p.close();
});
await t('E03 管理画面から書き出したもの（results/data/selection.json）があれば、そちらを使う・大会が2つ以上なら切りかえ', async () => {
  const two = { editions: [E, Object.assign({}, E, { id: '2026-denso41', fy: 2026, name: 'テスト大会', place: 3, players: [], staff: [], matches: [], sources: [] })] };
  const p = await page('selection.html', 1280, two); if (await p.isHidden('#pick')) throw new Error('切りかえが出ない'); if (!/テスト大会/.test(await p.textContent('.se-hero'))) throw new Error('新しい大会が先に出ない');
  await p.click('#pick [data-id="' + E.id + '"]'); if (!/デンソー/.test(await p.textContent('.se-hero'))) throw new Error('切りかわらない'); await p.close();
});
await t('E04 メンバーから選手名鑑へ', async () => {
  const p = await page('selection.html'); const h = await p.getAttribute('.se-p', 'href'); if (!/^\.\/players\.html\?q=/.test(h)) throw new Error(h); await p.close();
});
await t('E05 英語のページ・320〜1440 で横にはみ出さない', async () => {
  const p = await page('en/selection.html'); const h = await p.$$eval('.se-h', (a) => a.map((x) => x.textContent).join('|')); if (/[぀-ヿ一-鿿]/.test(h.replace(/グループB/g, ''))) throw new Error(h); await p.close();
  for (const w of [320, 390, 768, 1440]) for (const u of ['selection.html', 'en/selection.html']) { const q = await page(u, w); const s = await q.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]); if (s[0] > s[1]) throw new Error(`${u} ${w}px：${s[0]}`); await q.close(); }
});
await b.close();
console.log(`学生選抜のテスト：OK ${ok} / NG ${ng}`); process.exit(ng ? 1 : 0);
