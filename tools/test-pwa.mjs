// ホーム画面に追加（PWA）のテスト（new/manifest.webmanifest・sw.js・offline.html・nav.js。2026-12）
//   リポジトリの一番上で：python3 -m http.server 8778 を動かしてから  node tools/test-pwa.mjs
//   ※ このパソコン（localhost）では、?sw=1 を付けたときだけ sw.js を登録する（ほかのテストのじゃまをしない）
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); }
const B = process.env.BASE || 'http://localhost:8778/new/';
const SHOT = process.env.SHOT_DIR || '';
let ok = 0, ng = 0;
const t = async (name, fn) => { try { await fn(); ok++; console.log('  OK', name); } catch (e) { ng++; console.log('  NG', name, '—', e.message); } };
const eq = (a, b, m) => { if (a !== b) throw new Error(`${m}：${a} ≠ ${b}`); };
const b = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const ctxOf = async (w = 390) => { const c = await b.newContext({ viewport: { width: w, height: 844 } }); await c.route(/fonts\.(googleapis|gstatic)|app\.jufahokkaido|drive\.google/, (r) => r.abort()); return c; };

await t('W01 manifest：名前・アイコン（192・512・maskable）・ページの <link>', async () => {
  const c = await ctxOf(); const p = await c.newPage(); await p.goto(B + 'index.html');
  const href = await p.getAttribute('link[rel=manifest]', 'href'); eq(href, './manifest.webmanifest', 'link');
  const m = await p.evaluate(async (u) => (await fetch(u)).json(), new URL(href, B).href);
  eq(m.display, 'standalone', 'display'); eq(m.start_url, './', 'start_url');
  const sizes = m.icons.map((i) => i.sizes + ':' + i.purpose).sort().join(','); eq(sizes, '192x192:any,192x192:maskable,512x512:any,512x512:maskable', 'アイコン');
  for (const i of m.icons) { const r = await p.evaluate(async (u) => { const x = await fetch(u); return x.ok && x.headers.get('content-type'); }, new URL(i.src, B).href); if (!/image\/png/.test(r || '')) throw new Error('アイコンが読めない ' + i.src); }
  eq(await p.getAttribute('meta[name=theme-color]', 'content'), '#ffffff', 'theme-color');
  await c.close();
});
await t('W02 sw.js は ?sw=1 のときだけ登録（ふだんの試しでは登録しない）', async () => {
  const c = await ctxOf(); const p = await c.newPage(); await p.goto(B + 'index.html'); await p.waitForLoadState('load'); await p.waitForTimeout(800);
  eq(await p.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length), 0, '?sw=1 なし');
  await c.close();
});
await t('W03 一度見た結果のページは、電波がなくても出る（データも）／見ていないページは offline.html（残っているページの一覧）', async () => {
  const c = await ctxOf(); const p = await c.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(B + 'index.html?sw=1'); await p.waitForLoadState('load');
  await p.waitForFunction(async () => !!(await navigator.serviceWorker.ready).active, null, { timeout: 15000 });
  await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 15000 });
  await p.goto(B + 'results.html?tab=standings'); await p.waitForLoadState('networkidle');
  const rows = await p.$$eval('table tr', (a) => a.length); if (rows < 3) throw new Error('順位表が出ていない（オンライン）');
  await p.waitForTimeout(800); // 残す（cache.put）のを待つ
  await c.setOffline(true);
  await p.reload(); await p.waitForTimeout(1500);
  const rows2 = await p.$$eval('table tr', (a) => a.length); if (rows2 < 3) throw new Error('電波がないと順位表が出ない：' + rows2);
  if (!(await p.$('.offbar'))) throw new Error('「つながっていません」の一言がない');
  if (SHOT) await p.screenshot({ path: SHOT + '/pwa-offline-results.png' });
  await p.goto(B + 'venues.html').catch(() => null); await p.waitForTimeout(800);
  if (!/インターネットにつながっていません/.test(await p.textContent('h1'))) throw new Error('offline.html でない');
  const items = await p.$$eval('#list a', (a) => a.map((x) => x.textContent)); if (!items.some((x) => /順位表/.test(x))) throw new Error('残っているページに順位表がない：' + items.join('、'));
  if (SHOT) await p.screenshot({ path: SHOT + '/pwa-offline-page.png' });
  await c.setOffline(false);
  await p.goto(B + 'results.html?tab=standings'); await p.waitForTimeout(800);
  if (await p.$('.offbar')) throw new Error('つながったのに一言が残る');
  if (errs.length) throw new Error(errs[0]);
  await c.close();
});
await t('W04 iPhone：MENU のいちばん下に「ホーム画面に追加」の方法', async () => {
  const c = await b.newContext({ ...require('playwright').devices['iPhone 13'] }); await c.route(/fonts\.(googleapis|gstatic)|app\.jufahokkaido|drive\.google/, (r) => r.abort());
  const p = await c.newPage(); await p.goto(B + 'index.html'); await p.click('#bmenu');
  const app = await p.$('.sheet .app'); if (!app || !(await app.isVisible())) throw new Error('案内がない');
  if (!/ホーム画面に追加/.test(await app.textContent())) throw new Error(await app.textContent());
  await c.close();
});

await b.close();
console.log(ng ? `NG ${ng}件（OK ${ok}件）` : `すべてOK（${ok}）`);
process.exit(ng ? 1 : 0);
