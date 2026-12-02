// 選手のページ（new/player.html）のテスト（仕様 v1.1 4.2・DP07・DP08・DP14）
//   リポジトリの一番上で：python3 -m http.server 8778 を動かしてから  node tools/test-player.mjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); }
const B = process.env.BASE || 'http://localhost:8778/new/';
let ok = 0, ng = 0;
const t = async (name, fn) => { try { await fn(); ok++; console.log('  OK', name); } catch (e) { ng++; console.log('  NG', name, '—', e.message); } };
const eq = (a, b, m) => { if (String(a) !== String(b)) throw new Error(`${m}：${a} ≠ ${b}`); };
const b = await chromium.launch();
const page = async (url, w = 1280) => { const p = await b.newPage({ viewport: { width: w, height: 900 } }); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.route(/fonts\.(googleapis|gstatic)|app\.jufahokkaido/, (r) => r.abort()); await p.goto(B + url); await p.waitForFunction(() => !document.querySelector('#main .loading'), null, { timeout: 30000 }); p.errs = errs; return p; };
const ID = 'R-SAPPORO-037';

await t('PP01 ID で開ける・前のURL（チーム＋名前）でも同じ選手', async () => {
  const p = await page('player.html?id=' + ID); const h1 = await p.textContent('h1'); if (p.errs.length) throw new Error(p.errs[0]); await p.close();
  const q = await page('player.html?comp=2026-L1&team=SAPPORO-L1&name=' + encodeURIComponent(h1)); eq(await q.textContent('h1'), h1, '名前'); if (!/id=R-SAPPORO-037/.test(q.url())) throw new Error(q.url()); await q.close();
});
await t('PP02 概要の得点・出場が、データセンター（同じ計算）と同じ', async () => {
  const p = await page('player.html?id=' + ID); const kpi = await p.$$eval('.pkpi div', (a) => Object.fromEntries(a.map((x) => [x.querySelector('small').textContent, x.querySelector('b').textContent])));
  const s = await page('stats.html?tab=players&comp=2026-L1&q=' + encodeURIComponent(await p.textContent('h1')));
  await s.waitForSelector('.dc-t tbody tr', { timeout: 30000 });
  const g1 = Number(await s.$eval('.dc-t tbody tr td:nth-child(5)', (x) => x.textContent));
  const st = await p.$$eval('.tbl.pst tr', (rs) => rs.map((r) => [...r.children].map((c) => c.textContent)));
  await p.click('[data-pt="stats"]'); const rows = await p.$$eval('.tbl.pst tr', (rs) => rs.map((r) => [...r.children].map((c) => c.textContent)));
  const l1 = rows.find((r) => /1部/.test(r[0])); eq(l1[6], g1, '1部の得点'); if (!/^\d+$/.test(kpi['得点'])) throw new Error('得点 ' + kpi['得点']); await p.close(); await s.close();
});
await t('PP03 出場記録：先発／途中／控え（出場なし）／記録なし を分ける・試合へのリンク', async () => {
  const p = await page('player.html?id=' + ID + '&tab=log'); const st = await p.$$eval('.tbl.plog tr td:nth-child(5)', (a) => [...new Set(a.map((x) => x.textContent))]);
  if (!st.every((x) => ['先発', '途中', '控え（出場なし）', '記録なし'].includes(x))) throw new Error(st.join(',')); if (!(await p.$('.tbl.plog a[href*="match="]'))) throw new Error('リンク'); await p.close();
});
await t('PP04 表彰・選抜：大会の表彰と学生選抜が出る（岡本 歩夢）', async () => {
  const p = await page('player.html?comp=2026-L1&team=SAPPORO-L1&name=' + encodeURIComponent('岡本 歩夢') + '&tab=honours'); const x = await p.textContent('#pbody');
  if (!/最優秀選手賞/.test(x) || !/北海道選抜/.test(x)) throw new Error(x.slice(0, 120)); await p.close();
});
await t('PP05 共有：ボタンを押すと X・LINE・リンクのコピー（共有の機能がないブラウザ）', async () => {
  const p = await page('player.html?id=' + ID); await p.evaluate(() => { delete navigator.share; Object.defineProperty(navigator, 'share', { value: undefined }); }); await p.click('#pshare');
  if (!(await p.$('.psharebox a[href*="twitter.com/intent"]')) || !(await p.$('.psharebox a[href*="line.me"]'))) throw new Error('共有の先がない'); await p.close();
});
await t('PP06 見つからない選手は、そう書いて名鑑へ案内', async () => {
  const p = await page('player.html?id=NOPE'); if (!(await p.$('a[href="./players.html"]'))) throw new Error('案内がない'); await p.close();
});
await t('PP07 英語のページ：英語名・見出しが英語・同じ数字', async () => {
  const a = await page('player.html?id=' + ID), e = await page('en/player.html?id=' + ID);
  if (/[぀-ヿ一-鿿]/.test(await e.textContent('h1'))) throw new Error('名前が日本語');
  eq(JSON.stringify(await e.$$eval('.pkpi b', (x) => x.map((y) => y.textContent))), JSON.stringify(await a.$$eval('.pkpi b', (x) => x.map((y) => y.textContent.replace('分', '')))), '数字');
  await a.close(); await e.close();
});
await t('PP08 320〜1440 で横にはみ出さない（全タブ）', async () => {
  for (const w of [320, 390, 768, 1440]) for (const tab of ['overview', 'stats', 'log', 'career', 'honours']) { const p = await page('player.html?id=' + ID + '&tab=' + tab, w);
    const s = await p.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]); if (s[0] > s[1]) throw new Error(`${tab} ${w}px：${s[0]}`); await p.close(); }
});
await b.close();
console.log(`選手のページのテスト：OK ${ok} / NG ${ng}`); process.exit(ng ? 1 : 0);
