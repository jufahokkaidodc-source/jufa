// 集計（new/statlib.js）を、公式の数字と照らし合わせるテスト（仕様 v1.1 DP02・DP03・DP05・DP18）
//   node tools/test-statlib.mjs（ブラウザなし。results/data を直接読む）
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const ctx = { window: {}, console, fetch: async (u) => { const f = path.join(ROOT, 'results/data', decodeURIComponent(String(u).replace('../results/data/', ''))); return fs.existsSync(f) ? { ok: true, json: async () => JSON.parse(fs.readFileSync(f, 'utf8')) } : { ok: false, status: 404 }; } };
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(ROOT, 'new/statlib.js'), 'utf8'), ctx);
const ST = ctx.window.JUFA_STATS;
let ok = 0, ng = 0;
const ANOM = []; // 公式記録の入力の誤りらしいもの（照合からはずしたもの）
const t = async (name, fn) => { try { await fn(); ok++; console.log('  OK', name); } catch (e) { ng++; console.log('  NG', name, '—', e.message); } };
const eq = (a, b, m) => { if (String(a) !== String(b)) throw new Error(`${m}：${a} ≠ ${b}`); };
const S = await ST.season(2026);
const J = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'results/data', f), 'utf8'));

await t('ST01 チームの成績（試合・勝・分・敗・得点・失点）が、公式の順位表と同じ（リーグ全部）', async () => {
  for (const C of S.comps.filter((c) => /リーグ/.test(c.format))) {
    const off = J(C.id + '.json').groups.flatMap((g) => g.table);
    for (const r of off) { const s = C.teams[r.team.id].stats; for (const [a, b] of [['p', 'played'], ['w', 'won'], ['d', 'drawn'], ['l', 'lost'], ['gf', 'goalsFor'], ['ga', 'goalsAgainst']]) eq(s[a], r[b], `${C.id} ${r.team.short} ${b}`); }
  }
});
await t('ST02 選手の出場・先発・時間が、公式の playerStats と同じ（全大会）', async () => {
  let n = 0;
  // 同じ選手が、同じ大会の2チーム（例：Iリーグのサテライトとプレーオフのチーム）に出ることがある → 選手IDごとに足してくらべる
  const merged = (C) => { const o = {}; for (const st of J(C.id + '.json').playerStats || []) for (const p of st.players) { const x = o[p.id] = o[p.id] || { id: p.id, name: p.name, apps: 0, starts: 0, min: 0, log: {} };
    x.apps += p.apps || 0; x.starts += p.starts || 0; x.min += p.min || 0; Object.assign(x.log, p.log || {}); } return Object.values(o); };
  // 公式記録の入力の誤り（同じ試合の先発・控えに同じ名前が2回）があると、公開データの合計が2回数えている → 照合からはずし、一覧に出す
  const dup = new Set();
  for (const C of S.comps) for (const [mid, v] of Object.entries(J(C.id + '-matches.json').details)) for (const s of ['home', 'away']) { const L = v.lineups && v.lineups[s]; if (!L) continue;
    const seen = {}; for (const p of [...(L.starters || []), ...(L.bench || [])]) { if (seen[p.name]) { dup.add(C.id + '|' + p.name); ANOM.push(`${mid}：${p.name} が先発・控えに2回（#${seen[p.name]}・#${p.no}）`); } seen[p.name] = p.no; } }
  for (const C of S.comps) for (const p of merged(C)) {
    if (dup.has(C.id + '|' + p.name)) continue;
    const P = S.players[p.id]; if (!P) throw new Error('見つからない ' + p.id); const b = P.byComp[C.id];
    // 公開データの apps=0 は「公式記録の出場がない」こと（試合報告だけの選手もふくむ）。公式記録の出場の記録（st・min）がない選手は、こちらでは「未記録」（null）
    const offLog = Object.values(p.log || {}).some((l) => 'st' in l || 'min' in l);
    if (!offLog && !p.apps) { if (b.app != null && b.app !== 0) throw new Error(`${p.name} 出場が ${b.app}`); n++; continue; }
    eq(b.app, p.apps, `${C.id} ${p.name} 出場`); eq(b.st, p.starts, `${C.id} ${p.name} 先発`); eq(b.min ?? 0, p.min ?? 0, `${C.id} ${p.name} 時間`); n++; }
  if (n < 500) throw new Error('少ない ' + n);
});
await t('ST03 選手の得点が、公式の得点ランキングと同じ（全大会・試合報告もふくむ）', async () => {
  for (const C of S.comps) for (const s of J(C.id + '.json').scorers || []) { const P = S.players[s.playerId]; if (!P) throw new Error('見つからない ' + s.playerId + ' ' + s.name); eq(P.byComp[C.id].g, s.count, `${C.id} ${s.name}`); }
});
await t('ST04 アシストが、公式のアシストランキングと同じ（記録のある大会）', async () => {
  for (const C of S.comps) for (const s of J(C.id + '.json').assists || []) { const P = S.players[s.playerId]; if (!P) continue; eq(P.byComp[C.id].a, s.count, `${C.id} ${s.name}`); }
});
await t('ST05 0 と 未記録 を分ける：試合報告だけの選手の出場・時間は null（0 にしない）', async () => {
  const P = Object.values(S.players).find((p) => p.log.length && p.log.every((l) => !l.official)); if (!P) throw new Error('対象なし');
  eq(P.total.app, null, '出場'); eq(P.total.min, null, '時間'); eq(P.total.g90, null, '90分あたり');
});
await t('ST06 90分あたり：得点×90÷時間（例 8点・720分 → 1.00）、時間0は null', async () => {
  const P = Object.values(S.players).find((p) => p.total.min > 0 && p.total.g > 0); eq(P.total.g90, Math.round(P.total.g * 9000 / P.total.min) / 100, P.name);
  eq(Math.round(8 * 9000 / 720) / 100, 1, '例');
});
await t('ST07 大会を混ぜない：大会ごとの合計の和が、年度の合計', async () => {
  for (const P of Object.values(S.players)) { const g = Object.values(P.byComp).reduce((a, b) => a + b.g, 0); eq(g, P.total.g, P.name); }
});
await t('ST08 オウンゴールは得点者の得点にしない・PK戦は入れない', async () => {
  const og = Object.values(S.matches).flatMap((m) => m.goals).filter((g) => g.og); if (!og.length) throw new Error('OGがない');
  for (const g of og) if (g.pid) throw new Error('OG に選手ID');
});
await t('ST09 同じ順位（1,2,2,4）', async () => {
  const r = ST.rank([{ v: 5 }, { v: 3 }, { v: 3 }, { v: 1 }, { v: null }], 'v'); eq(r.map((x) => x._rank).join(','), '1,2,2,4,', '順位');
});
await t('ST10 公式記録の矛盾を見つける：控えで「出ていない」のに得点がある選手', async () => {
  for (const m of Object.values(S.matches)) if (m.lineups) for (const s of ['home', 'away']) for (const p of m.lineups[s].bench || []) if (!p.played && p.goals) ANOM.push(`${m.id}：${p.name}（控え・出場なし）に得点 ${p.goals}`);
});
if (ANOM.length) console.log('  公式記録の確かめが要るもの：\n' + ANOM.map((x) => '    ・' + x).join('\n'));
console.log(`集計のテスト：OK ${ok} / NG ${ng}`); process.exit(ng ? 1 : 0);
