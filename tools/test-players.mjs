// 選手名鑑（new/players.html）のテスト（公式Webプラットフォーム Phase 2）
//   リポジトリの一番上で：python3 -m http.server 8778 を動かしてから  node tools/test-players.mjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); }
const B = process.env.BASE || 'http://localhost:8778/new/';
let ok = 0, ng = 0;
const t = async (name, fn) => { try { await fn(); ok++; console.log('  OK', name); } catch (e) { ng++; console.log('  NG', name, '—', e.message); } };
const eq = (a, b, m) => { if (a !== b) throw new Error(`${m}：${a} ≠ ${b}`); };
const b = await chromium.launch();
const page = async (url, w = 1280) => { const p = await b.newPage({ viewport: { width: w, height: 900 } }); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.route(/fonts\.(googleapis|gstatic)|app\.jufahokkaido/, (r) => r.abort()); await p.goto(B + url); await p.waitForFunction(() => /\d/.test(document.getElementById('cnt').textContent)); p.errs = errs; return p; };
const st = (p) => p.evaluate(() => ({ n: parseInt(document.getElementById('cnt').textContent, 10), cards: document.querySelectorAll('.pl-card').length, q: location.search,
  more: !document.getElementById('more').hidden, sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));

await t('P01 公開している名簿の選手が出る（60人ずつ・もっと見る）', async () => {
  const p = await page('players.html'); const s = await st(p);
  if (!(s.n > 60)) throw new Error('人数 ' + s.n); eq(s.cards, 60, 'はじめのカード'); eq(s.more, true, 'もっと見る');
  await p.click('#more'); eq((await st(p)).cards, Math.min(120, s.n), 'もっと見るのあと'); if (p.errs.length) throw new Error(p.errs[0]); await p.close();
});
await t('P02 名前（カタカナ・ひらがな）で探せて、条件が URL に残る', async () => {
  const p = await page('players.html'); const all = (await st(p)).n;
  await p.fill('#q', 'た'); await p.waitForTimeout(400); const s = await st(p);
  if (!(s.n > 0 && s.n < all)) throw new Error('た：' + s.n); if (!/q=%E3%81%9F/.test(s.q)) throw new Error('URL ' + s.q);
  await p.selectOption('#pos', 'GK'); const g = await st(p); if (!(g.n > 0 && g.n < s.n) || !/pos=GK/.test(g.q)) throw new Error('GK ' + JSON.stringify(g));
  const pos = await p.$$eval('.pl-card', (a) => a.map((x) => x.querySelectorAll('.m:not(.st)')[0].textContent)); if (!pos.every((x) => /GK/.test(x))) throw new Error('GK でない選手');
  await p.close();
});
await t('P03 URL の条件で開くと、同じ結果になる（共有できる）', async () => {
  const p = await page('players.html?q=%E3%81%9F&pos=GK'); const s = await st(p); eq(await p.inputValue('#pos'), 'GK', 'ポジション'); eq(await p.inputValue('#q'), 'た', '名前');
  if (!(s.n > 0)) throw new Error('0人'); await p.close();
});
await t('P04 大学でしぼる・カードは選手のページ（大会・チーム・名前つき）へ', async () => {
  const p = await page('players.html'); const u = await p.$$eval('#club option', (o) => o[1].value); await p.selectOption('#club', u);
  const us = await p.$$eval('.pl-card', (a) => a.map((x) => x.querySelectorAll('.m:not(.st)')[1].textContent)); if (!us.every((x) => x === u)) throw new Error('ほかの大学がまじる');
  const h = await p.getAttribute('.pl-card', 'href'); if (!/^\.\/player\.html\?id=[^&]+&comp=[^&]+&team=[^&]+&name=/.test(h)) throw new Error(h); await p.close();
});
await t('P05 条件に合わないときは、そう書く', async () => {
  const p = await page('players.html?q=zzzzzz'); eq((await st(p)).n, 0, '人数'); if (!(await p.$('.empty'))) throw new Error('案内なし'); await p.close();
});
await t('P06 英語のページ：英語名で出る・英語名で探せる・リンクは英語の選手ページ', async () => {
  const p = await page('en/players.html'); const nm = await p.textContent('.pl-card b'); if (/[぀-ヿ一-鿿]/.test(nm)) throw new Error('日本語のまま ' + nm);
  await p.fill('#q', nm.split(' ')[0].toLowerCase()); await p.waitForTimeout(400); if (!((await st(p)).n > 0)) throw new Error('英語名で見つからない');
  const h = await p.getAttribute('.pl-card', 'href'); if (!/^en\/player\.html\?/.test(h)) throw new Error(h); await p.close();
});
await t('P07 320・390・768・1440 で横にはみ出さない', async () => {
  for (const w of [320, 390, 768, 1440]) for (const u of ['players.html', 'en/players.html']) { const p = await page(u, w); const s = await st(p); if (s.sw > s.cw) throw new Error(`${u} ${w}px：${s.sw}`); await p.close(); }
});
await b.close();
console.log(`選手名鑑のテスト：OK ${ok} / NG ${ng}`); process.exit(ng ? 1 : 0);
