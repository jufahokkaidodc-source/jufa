// 試合の映像の一覧（new/videos.html）のテスト（公式Webプラットフォーム Phase 3）
//   リポジトリの一番上で：python3 -m http.server 8778 を動かしてから  node tools/test-videos.mjs
//   映像のURL（システムの /api/videos）は、テストの中で用意したもので答える（本物のシステムにはつながない）
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); }
const B = process.env.BASE || 'http://localhost:8778/new/';
let ok = 0, ng = 0;
const t = async (name, fn) => { try { await fn(); ok++; console.log('  OK', name); } catch (e) { ng++; console.log('  NG', name, '—', e.message); } };
const eq = (a, b, m) => { if (a !== b) throw new Error(`${m}：${a} ≠ ${b}`); };
const YT = (id) => ({ kind: 'youtube', url: 'https://www.youtube.com/watch?v=' + id, embed: 'https://www.youtube.com/embed/' + id + '?rel=0' });
// 2026-L1：終わった2試合にアーカイブ、2026-L2：1試合に hudl
const FIX = { '2026-L1': { '2026-L1-101': { archive: YT('aaaaaaaaaaa') }, '2026-L1-102': { archive: YT('bbbbbbbbbbb') } }, '2026-L2': { '2026-L2-201': { archive: { kind: 'hudl', url: 'https://www.hudl.com/x', embed: '' } } } };
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');
const b = await chromium.launch();
const page = async (url, w = 1280, fix = FIX) => { const p = await b.newPage({ viewport: { width: w, height: 900 } }); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.route(/fonts\.(googleapis|gstatic)|app\.jufahokkaido\.com\/api\/(live|sp)/, (r) => r.abort());
  await p.route(/i\.ytimg/, (r) => r.fulfill({ contentType: 'image/png', body: PNG }));
  await p.route(/app\.jufahokkaido\.com\/api\/videos/, (r) => { const u = new URL(r.request().url()), c = u.searchParams.get('comp');
    r.fulfill({ contentType: 'application/javascript', body: `${u.searchParams.get('callback')}(${JSON.stringify({ ok: true, comp: c, videos: fix[c] || {} })});` }); });
  await p.goto(B + url); await p.waitForFunction(() => !/読み込み中|Loading/.test(document.getElementById('out').textContent)); p.errs = errs; return p; };
const cards = (p) => p.$$eval('.vd-card', (a) => a.map((x) => ({ h: x.getAttribute('href'), t: x.textContent })));

await t('V01 映像がある試合だけ、新しい順に並ぶ・カードは試合のページへ', async () => {
  const p = await page('videos.html'); const c = await cards(p); eq(c.length, 3, '数');
  if (!c.every((x) => /results\.html\?comp=2026-L[12]&match=2026-L[12]-\d+$/.test(x.h))) throw new Error(c.map((x) => x.h).join(' '));
  if (p.errs.length) throw new Error(p.errs[0]);
  if (!(await p.$('.vd-th img[src*="aaaaaaaaaaa"]'))) throw new Error('YouTube のサムネイルがない'); if (!(await p.$('.vd-th .hudl'))) throw new Error('hudl の印がない'); await p.close();
});
await t('V02 大会・大学でしぼれて、URL に残る', async () => {
  const p = await page('videos.html'); await p.selectOption('#comp', '2026-L2'); eq((await cards(p)).length, 1, '2部'); if (!/comp=2026-L2/.test(p.url())) throw new Error(p.url()); await p.close();
  const q = await page('videos.html?comp=2026-L1'); eq((await cards(q)).length, 2, 'URL から'); await q.close();
});
await t('V03 まだ結果がない試合のライブ配信は、上の「ライブ配信」に出る', async () => {
  // 2026-L1-101 を「まだ結果がない試合」に書きかえて確かめる
  const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
  await p.route(/fonts\.|i\.ytimg|app\.jufahokkaido\.com\/api\/(live|sp)/, (r) => r.abort());
  await p.route(/results\/data\/2026-L1\.json/, async (r) => { const res = await r.fetch(); const j = await res.json(); const x = j.matches.find((y) => y.matchId === '2026-L1-101'); delete x.score; x.status = 'scheduled'; r.fulfill({ response: res, json: j }); });
  await p.route(/app\.jufahokkaido\.com\/api\/videos/, (r) => { const u = new URL(r.request().url()), c = u.searchParams.get('comp');
    r.fulfill({ contentType: 'application/javascript', body: `${u.searchParams.get('callback')}(${JSON.stringify({ ok: true, comp: c, videos: c === '2026-L1' ? { '2026-L1-101': { live: YT('ccccccccccc') } } : {} })});` }); });
  await p.goto(B + 'videos.html'); await p.waitForSelector('.vd-card');
  const h = await p.$$eval('.vd-h', (a) => a.map((x) => x.textContent)); if (!/ライブ配信/.test(h[0] || '')) throw new Error(h.join(','));
  if (!(await p.$('.vd-tag.live'))) throw new Error('赤い印がない'); await p.close();
});
await t('V04 映像がないときは、そう書く（エラーにしない）', async () => {
  const p = await page('videos.html', 1280, {}); if (!/まだありません/.test(await p.textContent('#out'))) throw new Error(await p.textContent('#out')); if (p.errs.length) throw new Error(p.errs[0]); await p.close();
});
await t('V05 英語のページ・320〜1440 で横にはみ出さない', async () => {
  const p = await page('en/videos.html'); const h = await p.getAttribute('.vd-card', 'href'); if (!/^en\/results\.html\?/.test(h)) throw new Error(h);
  if (!/Replay/.test(await p.textContent('.vd-card'))) throw new Error('英語でない'); await p.close();
  for (const w of [320, 390, 768, 1440]) for (const u of ['videos.html', 'en/videos.html']) { const q = await page(u, w); const s = await q.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]); if (s[0] > s[1]) throw new Error(`${u} ${w}px：${s[0]}`); await q.close(); }
});
// 試合の詳細のアーカイブ：YouTube の代わりに、再生位置を答えるだけのにせものを使う
const vpage = async (vid, opt = {}) => {
  const p = await b.newPage(opt.dev || { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.route(/fonts\.(googleapis|gstatic)|i\.ytimg|app\.jufahokkaido\.com\/api\/(live|sp)/, (r) => r.abort());
  await p.route(/youtube\.com\/embed/, (r) => r.fulfill({ contentType: 'text/html', body: '<body style="background:#123"></body>' }));
  await p.route(/youtube\.com\/iframe_api/, (r) => r.fulfill({ contentType: 'application/javascript', body: 'window.YT={Player:function(){this.getCurrentTime=function(){return 900}}};setTimeout(function(){window.onYouTubeIframeAPIReady&&window.onYouTubeIframeAPIReady()},0);' }));
  await p.route(/app\.jufahokkaido\.com\/api\/videos/, (r) => { const u = new URL(r.request().url()), c = u.searchParams.get('comp');
    r.fulfill({ contentType: 'application/javascript', body: `${u.searchParams.get('callback')}(${JSON.stringify({ ok: true, comp: c, videos: c === '2026-L1' ? { '2026-L1-101': vid } : {} })});` }); });
  if (opt.noFs) await p.addInitScript(() => { Element.prototype.requestFullscreen = undefined; }); // iPhone のように全画面にできない機種
  await p.goto(B + 'results.html?comp=2026-L1&match=2026-L1-101'); await p.waitForSelector('#mvid .vframe'); p.errs = errs; return p;
};
const arch = (o) => Object.assign({ archive: YT('aaaaaaaaaaa'), sync: { k: [300, 3600, null, null], len: [2760, 2820, null, null] } }, o || {});
await t('V06 スマホ縦の全画面（iPhone）：点数の表示が、映像のところ（まん中）に出る', async () => {
  const p = await vpage(arch(), { noFs: true }); await p.waitForSelector('#mvid .jsb', { state: 'attached', timeout: 8000 });
  await p.click('#mvid .vfs'); await p.waitForTimeout(400);
  const r = await p.evaluate(() => { const q = (s) => document.querySelector(s).getBoundingClientRect(); return { f: q('#mvid iframe'), o: q('#mvid .vov'), s: q('#mvid .jsb'), H: innerHeight, W: innerWidth }; });
  const vh = r.W * 9 / 16, top = (r.H - vh) / 2;
  if (Math.abs(r.f.top - top) > 2 || Math.abs(r.f.height - vh) > 2) throw new Error('映像 ' + JSON.stringify(r.f));
  if (Math.abs(r.o.top - r.f.top) > 1 || Math.abs(r.o.height - r.f.height) > 1) throw new Error('重ねる所 ' + JSON.stringify(r.o));
  if (r.s.top < r.f.top || r.s.bottom > r.f.bottom) throw new Error('点数が映像の外 ' + JSON.stringify(r.s));
  if (p.errs.length) throw new Error(p.errs[0]); await p.close();
});
await t('V07 横長の全画面（パソコン・Android）：左右が黒いときも、映像の幅に合わせる', async () => {
  const p = await vpage(arch(), { dev: { viewport: { width: 1000, height: 400 } } }); await p.waitForSelector('#mvid .jsb', { state: 'attached', timeout: 8000 });
  await p.click('#mvid .vfs'); await p.waitForTimeout(400);
  const r = await p.evaluate(() => { const q = (s) => document.querySelector(s).getBoundingClientRect(); return { fs: !!document.fullscreenElement, o: q('#mvid .vov'), W: innerWidth, H: innerHeight }; });
  const vw = r.H * 16 / 9; if (Math.abs(r.o.width - vw) > 2 || Math.abs(r.o.left - (r.W - vw) / 2) > 2) throw new Error(JSON.stringify(r)); await p.close();
});
await t('V08 「配信に点数が入っている」試合は、こちらの点数を重ねない', async () => {
  const p = await vpage(arch({ nobug: true })); await p.waitForTimeout(2500);
  const v = await p.evaluate(() => { const s = document.querySelector('#mvid .jsb'); return s ? getComputedStyle(s).display : 'none'; });
  if (v !== 'none') throw new Error('点数が出ている'); await p.close();
  const q = await vpage(arch()); await q.waitForSelector('#mvid .jsb', { state: 'visible', timeout: 8000 }); await q.close();
});
await b.close();
console.log(`試合の映像のテスト：OK ${ok} / NG ${ng}`); process.exit(ng ? 1 : 0);
