// 字と背景の濃さの差（コントラスト）のテスト（2026-12。小さい字は 4.5 以上・大きい字は 3 以上）
//   リポジトリの一番上で：python3 -m http.server 8778 を動かしてから  node tools/test-contrast.mjs
//   スマホ（390px）とパソコン（1440px）で主なページを開き、動き（ふわっと出る）を止めて、全部の字を測る
//   白い帯の上の小さい字は #666、黒地の上の赤い小さい字は明るい赤（theme.css の --blue）にする
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); }
const B = process.env.BASE || 'http://localhost:8778/new/';
const PAGES = (process.env.PAGES || 'index.html,results.html,results.html?tab=standings,results.html?tab=scorers,players.html,team.html,news.html,about.html,search.html?q=大学,favorites.html,stats.html,history.html,venues.html,guide.html,schedule.html,info.html,videos.html,gallery.html,selection.html,partners.html,career.html,privacy.html,simulator.html,offline.html,en/index.html,en/results.html').split(',');
const AUDIT = () => {
  const lum = (c) => { const a = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]; };
  const parse = (s) => { const m = String(s).match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const bgOf = (el) => {
    let layers = [];
    for (let e = el; e; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.backgroundImage && cs.backgroundImage !== 'none' && !/gradient/.test(cs.backgroundImage)) return null; // 画像の上は見ない
      const c = parse(cs.backgroundColor);
      if (c && c.a > 0) { layers.push(c); if (c.a >= 1) break; }
    }
    let out = { r: 255, g: 255, b: 255 };
    for (let i = layers.length - 1; i >= 0; i--) { const c = layers[i]; out = { r: c.r * c.a + out.r * (1 - c.a), g: c.g * c.a + out.g * (1 - c.a), b: c.b * c.a + out.b * (1 - c.a) }; }
    return out;
  };
  const bad = {};
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = w.nextNode())) {
    const t = n.nodeValue.trim(); if (!t) continue;
    const el = n.parentElement; if (!el || el.closest('script,style,svg,[hidden],.crest')) continue; // .crest：大学のエンブレムの代わり（チームの色の印）は見ない
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
    const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || +cs.opacity === 0) continue;
    if (el.closest('button:disabled,[aria-disabled=true],input:disabled')) continue; // 押せないボタンは基準の外
    const fg = parse(cs.color), bg = bgOf(el); if (!fg || !bg) continue;
    let op = 1; for (let e = el; e; e = e.parentElement) op *= +getComputedStyle(e).opacity; if (op < 0.05) continue;
    const f = { r: fg.r * fg.a * op + bg.r * (1 - fg.a * op), g: fg.g * fg.a * op + bg.g * (1 - fg.a * op), b: fg.b * fg.a * op + bg.b * (1 - fg.a * op) };
    const L1 = lum([f.r, f.g, f.b]), L2 = lum([bg.r, bg.g, bg.b]), ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    const px = parseFloat(cs.fontSize), bold = +cs.fontWeight >= 700, large = px >= 24 || (bold && px >= 18.66);
    const need = large ? 3 : 4.5;
    if (ratio < need) {
      const hex = (o) => '#' + [o.r, o.g, o.b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
      const k = hex(fg) + (op < 1 ? '@' + op.toFixed(2) : '') + ' on ' + hex(bg);
      const sel = el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '');
      bad[k] = bad[k] || { ratio: Math.round(ratio * 100) / 100, n: 0, ex: [] };
      bad[k].n++; if (bad[k].ex.length < 3) bad[k].ex.push(sel + '「' + t.slice(0, 18) + '」' + Math.round(px) + 'px');
    }
  }
  return bad;
};



const b = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
let ok = 0, ng = 0;
for (const w of [390, 1440]) for (const pg of PAGES) {
  const ctx = await b.newContext({ viewport: { width: w, height: 900 }, reducedMotion: 'reduce' });
  await ctx.route(/fonts\.(googleapis|gstatic)|app\.jufahokkaido|drive\.google|youtube|instagram/, (r) => r.abort());
  const p = await ctx.newPage();
  try { await p.goto(B + pg, { waitUntil: 'load', timeout: 20000 }); } catch (e) {}
  await p.waitForTimeout(1000);
  await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 600) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); } window.scrollTo(0, 0); });
  await p.waitForTimeout(1000);
  const r = await p.evaluate(AUDIT).catch((e) => ({ ['調べられない ' + e.message]: { ratio: 0, n: 1, ex: [] } }));
  const e = Object.entries(r).sort((a, b) => b[1].n - a[1].n);
  if (!e.length) { ok++; } else {
    ng++; console.log(`  NG ${w}px ${pg}：${e.reduce((a, x) => a + x[1].n, 0)}か所`);
    for (const [c, o] of e.slice(0, 8)) console.log(`     ${c}（差 ${o.ratio}）×${o.n}  ${o.ex.join(' / ')}`);
  }
  await ctx.close();
}
await b.close();
console.log(ng ? `NG ${ng}件（OK ${ok}件）` : `すべてOK（${ok}）`);
process.exit(ng ? 1 : 0);
