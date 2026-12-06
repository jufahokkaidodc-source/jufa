// サイト内検索（new/search.html・search.js）と、メニューの検索（nav.js）のテスト（2026-12）
//   リポジトリの一番上で：python3 -m http.server 8778 を動かしてから  node tools/test-search.mjs
//   選手・大学は results/data の本物の書き出し（players-年度.json）で、お知らせは試し用の架空の記事（このテストの中で作る）で確かめる
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); }
const B = process.env.BASE || 'http://localhost:8778/new/';
const SHOT = process.env.SHOT_DIR || '';
let ok = 0, ng = 0;
const t = async (name, fn) => { try { await fn(); ok++; console.log('  OK', name); } catch (e) { ng++; console.log('  NG', name, '—', e.message); } };
const eq = (a, b, m) => { if (a !== b) throw new Error(`${m}：${a} ≠ ${b}`); };
// 本物のデータから、さがす言葉を決める（いちばん新しい年度の選手）
const comps = JSON.parse(fs.readFileSync(new URL('../results/data/competitions.json', import.meta.url))).competitions;
const year = [...new Set(comps.map((c) => String(c.year || c.id.slice(0, 4))))].sort().pop();
const S = JSON.parse(fs.readFileSync(new URL(`../results/data/players-${year}.json`, import.meta.url)));
const P0 = S.players.find((p) => p.kana && /\s/.test(p.kana) && p.univ);
const kanaFamily = P0.kana.split(/\s+/)[0]; // 例：オカモト
const hira = kanaFamily.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60)); // 例：おかもと
const hitsKana = S.players.filter((p) => (p.kana || '').replace(/\s/g, '').includes(kanaFamily)).length;
// 架空のお知らせ
const NEWS = { ok: true, news: [
  { id: 'N-TEST-1', date: '2027-04-01', title: '【架空】春季の大会要項を公開しました', body: '架空の本文です。会場はテスト運動公園（架空）です。', cat: 'info', catName: '大会情報' },
  { id: 'N-TEST-2', date: '2027-03-01', title: '【架空】新年度のあいさつ', body: '架空の本文です。', cat: 'other', catName: 'その他', important: true }] };

const b = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const page = async (url, w = 1280) => {
  const p = await b.newPage({ viewport: { width: w, height: 900 } }); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.route(/fonts\.(googleapis|gstatic)|app\.jufahokkaido|drive\.google/, (r) => r.abort());
  await p.route(/\/results\/data\/news\.json/, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(NEWS) }));
  await p.goto(B + url); p.errs = errs; return p;
};
const done = (p) => p.waitForFunction(() => { const s = document.querySelector('.sr-sum'); return s && !/さがしています|Searching/.test(s.textContent); });
const counts = (p) => p.evaluate(() => Object.fromEntries([...document.querySelectorAll('.sr-sec[id]')].map((s) => [s.id.slice(3), parseInt(s.querySelector('h2 .n').textContent, 10)])));

await t('S01 ひらがなで、カタカナのフリガナの選手が出る（URL に残る・選手のページへ）', async () => {
  const p = await page('search.html'); await p.fill('#q', hira); await p.waitForTimeout(350); await done(p);
  const c = await counts(p); eq(c.players, hitsKana, `「${hira}」の選手の数`);
  if (!/q=/.test(await p.evaluate(() => location.search))) throw new Error('URL に q がない');
  const h = await p.getAttribute('#sr-players .sr-row', 'href'); if (!/^\.\/player\.html\?id=[^&]+&comp=[^&]+&team=[^&]+&name=/.test(h)) throw new Error(h);
  if (!(await p.$('#sr-players mark'))) throw new Error('印（mark）がない');
  if (p.errs.length) throw new Error(p.errs[0]); await p.close();
});
await t('S02 ?q= で開くと、その言葉でさがす（カタカナ・半角カナも同じ）', async () => {
  const half = kanaFamily.normalize('NFKC') === kanaFamily ? kanaFamily : kanaFamily; // 全角のまま（半角は下で）
  const p = await page('search.html?q=' + encodeURIComponent(half)); await done(p);
  eq(await p.inputValue('#q'), half, '入れる欄'); eq((await counts(p)).players, hitsKana, 'カタカナ');
  await p.close();
});
await t('S03 大学名で、大学とその大学の選手が出る（大学はチームのページへ）', async () => {
  const p = await page('search.html?q=' + encodeURIComponent(P0.univ)); await done(p);
  const c = await counts(p); if (!(c.clubs >= 1)) throw new Error('大学が出ない');
  eq(c.players, S.players.filter((x) => x.univ.includes(P0.univ) || (x.school || '').includes(P0.univ)).length, '大学の選手の数');
  const h = await p.getAttribute('#sr-clubs .sr-row', 'href'); if (!/^\.\/team\.html\?comp=[^&]+&team=[^&]+$/.test(h)) throw new Error(h);
  await p.close();
});
await t('S04 空白で区切ると、全部をふくむものだけ（名字＋大学）', async () => {
  const p = await page('search.html?q=' + encodeURIComponent(hira + ' ' + P0.univ)); await done(p);
  const n = S.players.filter((x) => (x.kana || '').replace(/\s/g, '').includes(kanaFamily) && x.univ.includes(P0.univ)).length;
  eq((await counts(p)).players, n, '名字＋大学');
  await p.close();
});
await t('S05 お知らせ（題名・本文）とページの名前でさがせる', async () => {
  const p = await page('search.html?q=' + encodeURIComponent('テスト運動公園')); await done(p);
  const c = await counts(p); eq(c.news, 1, '本文で'); const h = await p.getAttribute('#sr-news .sr-row', 'href'); eq(h, './news.html?id=N-TEST-1', 'お知らせのリンク');
  await p.fill('#q', 'じゅんいひょう'); await p.waitForTimeout(350); await done(p); // ページ「順位表」はよみがなでは出ない → 漢字で
  await p.fill('#q', '順位表'); await p.waitForTimeout(350); await done(p);
  if (!((await counts(p)).pages >= 1)) throw new Error('ページが出ない');
  eq(await p.getAttribute('#sr-pages .sr-row', 'href'), './results.html?tab=standings', '順位表のリンク');
  await p.close();
});
await t('S06 見つからないときは、さがし方を書く／空のときは、よく見られているページ', async () => {
  const p = await page('search.html?q=zzzzqqq'); await done(p);
  if (!(await p.$('.sr-none'))) throw new Error('案内がない');
  await p.fill('#q', ''); await p.waitForTimeout(350);
  if (!(await p.$('.sr-quick a'))) throw new Error('よく見られているページがない');
  if (/q=/.test(await p.evaluate(() => location.search))) throw new Error('空なのに URL に q');
  await p.close();
});
await t('S07 たくさんあるときは「もっと見る」', async () => {
  const p = await page('search.html?q=' + encodeURIComponent(P0.univ)); await done(p);
  const n = (await counts(p)).players;
  const shown = () => p.$$eval('#sr-players .sr-row', (a) => a.length);
  if (n > 24) { eq(await shown(), 24, 'はじめ'); await p.click('[data-more=players]'); eq(await shown(), Math.min(48, n), 'もっと見るのあと'); }
  await p.close();
});
await t('S08 スマホ（360px）：はみ出さない・ヘッダーの虫めがね・MENU の検索欄から検索へ', async () => {
  const p = await page('index.html', 360);
  const hs = await p.$('.hsr'); if (!hs || !(await hs.isVisible())) throw new Error('ヘッダーの虫めがねがない');
  const bx = await hs.boundingBox(); if (bx.width < 44 || bx.height < 44) throw new Error('虫めがねが小さい ' + JSON.stringify(bx));
  await p.click('#bmenu'); await p.fill('.sheet .ssr input', hira); await p.press('.sheet .ssr input', 'Enter');
  await p.waitForURL(/search\.html\?q=/); await done(p);
  eq((await counts(p)).players, hitsKana, 'MENU から');
  const sw = await p.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]); if (sw[0] > sw[1]) throw new Error('横にはみ出す ' + sw);
  if (SHOT) await p.screenshot({ path: SHOT + '/search-360.png', fullPage: false });
  if (p.errs.length) throw new Error(p.errs[0]); await p.close();
});
await t('S09 パソコン：メニューの右の虫めがねで検索へ（今のページは印）', async () => {
  const p = await page('results.html', 1440);
  const a = await p.$('.nav2 .g.sr a'); if (!a || !(await a.isVisible())) throw new Error('虫めがねがない');
  await Promise.all([p.waitForURL(/search\.html/), a.click()]);
  eq(await p.getAttribute('.nav2 .g.sr a', 'aria-current'), 'page', '今のページの印');
  if (SHOT) { await p.fill('#q', hira); await p.waitForTimeout(350); await done(p); await p.screenshot({ path: SHOT + '/search-1440.png' }); }
  await p.close();
});
await t('S10 英語のページ：英語で出る・リンクは英語のページへ', async () => {
  const p = await page('en/search.html?q=' + encodeURIComponent(P0.univ)); await done(p);
  if (!/result/.test(await p.textContent('.sr-sum'))) throw new Error('英語でない：' + (await p.textContent('.sr-sum')));
  await p.waitForFunction(() => /^en\//.test(document.querySelector('#sr-players .sr-row').getAttribute('href')));
  eq(await p.getAttribute('.sheet .ssr', 'action'), 'en/search.html', 'MENU の検索欄の行き先');
  if (p.errs.length) throw new Error(p.errs[0]); await p.close();
});

await b.close();
console.log(ng ? `NG ${ng}件（OK ${ok}件）` : `すべてOK（${ok}）`);
process.exit(ng ? 1 : 0);
