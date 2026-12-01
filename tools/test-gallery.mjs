// 写真ギャラリー（new/gallery.html）のテスト（公式Webプラットフォーム Phase 3）
//   リポジトリの一番上で：python3 -m http.server 8778 を動かしてから  node tools/test-gallery.mjs
//   写真（https://app.jufahokkaido.com/img/drive/…）は、テストの中で用意した小さい画像で答える
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); }
const B = process.env.BASE || 'http://localhost:8778/new/';
let ok = 0, ng = 0;
const t = async (name, fn) => { try { await fn(); ok++; console.log('  OK', name); } catch (e) { ng++; console.log('  NG', name, '—', e.message); } };
const eq = (a, b, m) => { if (a !== b) throw new Error(`${m}：${a} ≠ ${b}`); };
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR42mNgYGAAAAAEAAHI6uv5AAAAAElFTkSuQmCC', 'base64');
const MPH = 'https://drive.google.com/file/d/MATCHPHOTO0000000000000000/view';
const b = await chromium.launch();
// matchPhoto：2026-L1-101 に試合の写真を1枚足す
const page = async (url, w = 1280, matchPhoto = true) => { const p = await b.newPage({ viewport: { width: w, height: 900 } }); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.route(/fonts\.(googleapis|gstatic)|app\.jufahokkaido\.com\/api\//, (r) => r.abort());
  await p.route(/app\.jufahokkaido\.com\/img\//, (r) => r.fulfill({ contentType: 'image/png', body: PNG }));
  if (matchPhoto) await p.route(/results\/data\/2026-L1-matches\.json/, async (r) => { const res = await r.fetch(); const j = await res.json(); j.details['2026-L1-101'].photos = [{ url: MPH, caption: 'テストの写真', credit: '連盟' }]; r.fulfill({ response: res, json: j }); });
  await p.goto(B + url); await p.waitForFunction(() => !/読み込み中|Loading/.test(document.getElementById('out').textContent)); await p.waitForTimeout(300); p.errs = errs; return p; };
const n = (p) => p.$$eval('.gl-item', (a) => a.length);

await t('G01 公開している写真（試合・大学・連盟）が出る・同じ写真は1枚', async () => {
  const p = await page('gallery.html'); const c = await n(p); if (c < 5) throw new Error('枚数 ' + c);
  const src = await p.$$eval('.gl-item img', (a) => a.map((x) => x.getAttribute('src'))); if (new Set(src).size !== src.length) throw new Error('同じ写真が2枚');
  if (!src.some((s) => s.includes('MATCHPHOTO'))) throw new Error('試合の写真がない'); if (p.errs.length) throw new Error(p.errs[0]); await p.close();
});
await t('G02 種類・大学でしぼれて、URL に残る', async () => {
  const p = await page('gallery.html'); await p.selectOption('#kind', 'match'); eq(await n(p), 1, '試合の写真'); if (!/kind=match/.test(p.url())) throw new Error(p.url());
  await p.selectOption('#kind', ''); const u = await p.$$eval('#club option', (o) => o[1].value); await p.selectOption('#club', u); const c = await n(p); if (!c) throw new Error('大学でしぼると0枚'); await p.close();
  const q = await page('gallery.html?kind=club'); if (await q.$('.gl-item img[src*="MATCHPHOTO"]')) throw new Error('URL の条件が効かない'); await q.close();
});
await t('G03 押すと大きく・←→で移る・Esc で閉じる・試合の写真は試合のページへのリンク', async () => {
  const p = await page('gallery.html?kind=match'); await p.click('.gl-item'); if (!(await p.$('.lb img'))) throw new Error('開かない');
  const h = await p.getAttribute('.lb p a', 'href'); if (!/results\.html\?comp=2026-L1&match=2026-L1-101/.test(h)) throw new Error(h);
  if (!/撮影：連盟/.test(await p.textContent('.lb p'))) throw new Error('撮影した人がない');
  await p.keyboard.press('Escape'); if (await p.$('.lb')) throw new Error('閉じない'); await p.close();
  const q = await page('gallery.html'); await q.click('.gl-item'); const s0 = await q.getAttribute('.lb img', 'src'); await q.keyboard.press('ArrowRight'); const s1 = await q.getAttribute('.lb img', 'src');
  if (s0 === s1) throw new Error('→ で次へ移らない'); await q.close();
});
await t('G04 写真がない年度・読めない写真は出さない（エラーにしない）', async () => {
  const p = await b.newPage(); await p.route(/fonts\.|app\.jufahokkaido/, (r) => r.abort()); await p.goto(B + 'gallery.html'); await p.waitForTimeout(1500);
  eq(await n(p), 0, '読めない写真は消える'); await p.close();
});
await t('G05 英語のページ・320〜1440 で横にはみ出さない', async () => {
  const p = await page('en/gallery.html'); if (!/photos/.test(await p.textContent('#cnt'))) throw new Error('英語でない'); await p.click('.gl-item'); await p.keyboard.press('Escape'); await p.close();
  for (const w of [320, 390, 768, 1440]) for (const u of ['gallery.html', 'en/gallery.html']) { const q = await page(u, w); const s = await q.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]); if (s[0] > s[1]) throw new Error(`${u} ${w}px：${s[0]}`); await q.close(); }
});
await b.close();
console.log(`写真ギャラリーのテスト：OK ${ok} / NG ${ng}`); process.exit(ng ? 1 : 0);
