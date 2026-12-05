// 公式記録（用紙の形）のページ new/record.html のテスト（2026-12 の新しい見た目：2027年のシステムの公式記録PDFと同じ 白・黒・赤）
//   リポジトリの一番上で：python3 -m http.server 8778 を動かしてから  node tools/test-record.mjs
//   データは results/data の本物の書き出し（2026年度）。ページに出すのは、もう公開している公式記録だけ
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); }
const B = process.env.BASE || 'http://localhost:8778/new/';
const SHOT = process.env.SHOT_DIR || '';
let ok = 0, ng = 0;
const t = async (name, fn) => { try { await fn(); ok++; console.log('  OK', name); } catch (e) { ng++; console.log('  NG', name, '—', e.message); } };
const eq = (a, b, m) => { if (a !== b) throw new Error(`${m}：${a} ≠ ${b}`); };
const b = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const open = async (url, w = 1000) => {
  const c = await b.newContext({ viewport: { width: w, height: 1400 } });
  await c.route(/app\.jufahokkaido|drive\.google/, (r) => r.abort());
  const p = await c.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(B + url, { waitUntil: 'load' }); p.errs = errs; p.ctx = c;
  // 字を読み終えて、印刷の倍率（--pz）が決まるまで待つ
  await p.waitForFunction(() => { const x = document.querySelector('.paper'); return !x || x.style.getPropertyValue('--pz'); }, null, { timeout: 20000 }).catch(() => null);
  return p;
};
const pages = (buf) => (buf.toString('latin1').match(/\/Type\s*\/Page(?!s)/g) || []).length;

await t('R01 新しい見た目：上の黒い帯（白いロゴ・公式記録・大会・節・マッチNo.）・大きな得点・前の青い色がない', async () => {
  const p = await open('record.html?comp=2026-L1&match=2026-L1-117');
  const hd = await p.$eval('.paper .hd', (e) => getComputedStyle(e).backgroundColor); eq(hd, 'rgb(14, 14, 14)', '帯の色');
  const logo = await p.getAttribute('.paper .hd img', 'src'); if (!/jufa-hokkaido-white\.png$/.test(logo)) throw new Error('白い版のロゴでない：' + logo);
  if (!(await p.$eval('.paper .hd img', (e) => e.complete && e.naturalWidth > 0))) throw new Error('ロゴが読めない');
  eq((await p.textContent('.paper .rttl b')).trim(), '公式記録', '題');
  eq((await p.textContent('.paper .hn2 b')).trim(), '117', 'マッチNo.');
  eq(await p.$eval('.paper .hc .rnd', (e) => getComputedStyle(e).backgroundColor), 'rgb(216, 0, 25)', '節の赤');
  const big = await p.$$eval('.paper .big', (a) => a.map((e) => e.textContent.trim())); eq(big.join('-'), '13-0', '得点');
  const goals = await p.$$eval('.paper .goals tbody tr', (a) => a.filter((r) => r.textContent.trim()).length); eq(goals, 13, '得点経過の行');
  const blue = await p.evaluate(() => [...document.querySelectorAll('.paper *')].some((e) => { const s = getComputedStyle(e); return /rgb\(25, 118, 210\)|rgb\(232, 244, 251\)/.test(s.backgroundColor + s.color); }));
  if (blue) throw new Error('前の青い色（#1976D2・#E8F4FB）が残っている');
  // 承認した人の名前は出さない（「承認済み」だけ）
  const sign = await p.$$eval('.paper .sign td.ok', (a) => a.map((e) => e.textContent.trim())); eq(sign.join('|'), '✓ 承認済み|✓ 承認済み', '承認');
  if (SHOT) await (await p.$('.paper')).screenshot({ path: SHOT + '/record-1000.png' });
  if (p.errs.length) throw new Error(p.errs[0]); await p.ctx.close();
});
await t('R02 印刷：得点が多い試合も A4 1枚に入る（入らないときは全体を少し小さく）', async () => {
  for (const [c, m] of [['2026-L1', '2026-L1-101'], ['2026-L1', '2026-L1-117'], ['2026-PM', '2026-PM-10']]) {
    const p = await open(`record.html?comp=${c}&match=${m}`);
    const n = pages(await p.pdf({ preferCSSPageSize: true, printBackground: true }));
    if (n !== 1) throw new Error(`${m} が ${n} 枚`);
    await p.ctx.close();
  }
});
await t('R03 PK戦が 0-0（PK戦がなかった試合）なら、PK戦の行を出さない', async () => {
  const p = await open('record.html?comp=2026-PM&match=2026-PM-16');
  if (await p.$('.paper .pkr')) throw new Error('PK戦の行が出ている');
  await p.ctx.close();
});
await t('R04 英語のページ：英語の題・承認、長い名前も欄に入る', async () => {
  const p = await open('en/record.html?comp=2026-PM&match=2026-PM-16');
  await p.waitForFunction(() => /Official/.test(document.querySelector('.paper .rttl b').textContent), null, { timeout: 10000 });
  if (!/Approved/.test(await p.textContent('.paper .sign'))) throw new Error('承認が英語でない');
  const over = await p.$$eval('.paper td.nm,.paper .goals td,.paper th.coach,.paper .tmn', (a) => a.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent.trim()));
  if (over.length) throw new Error('欄からはみ出す：' + over.slice(0, 3).join('、'));
  if (p.errs.length) throw new Error(p.errs[0]); await p.ctx.close();
});
await t('R05 スマホ（360px）：横にはみ出さない・用紙が全部見える・「印刷・PDF」', async () => {
  const p = await open('record.html?comp=2026-L1&match=2026-L1-117', 360);
  const sw = await p.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]); if (sw[0] > sw[1]) throw new Error('横にはみ出す ' + sw);
  const r = await p.$eval('.paper', (e) => e.getBoundingClientRect().right); if (r > 361) throw new Error('用紙が画面からはみ出す ' + r);
  if (!(await p.isVisible('#print'))) throw new Error('印刷のボタンがない');
  if (SHOT) await p.screenshot({ path: SHOT + '/record-360.png' });
  await p.ctx.close();
});
await t('R06 公式記録がない試合は、やさしい案内', async () => {
  const p = await open('record.html?comp=2026-L1&match=2026-L1-999');
  if (!/まだありません|見つかりません|ありません/.test(await p.textContent('#main'))) throw new Error(await p.textContent('#main'));
  await p.ctx.close();
});

await b.close();
console.log(ng ? `NG ${ng}件（OK ${ok}件）` : `すべてOK（${ok}）`);
process.exit(ng ? 1 : 0);
