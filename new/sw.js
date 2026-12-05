/* ホームページの Service Worker（2026-12。ホーム画面に追加したとき・電波が弱いとき）
 *  ・いつも、まずインターネットから読む（新しい結果・新しいページを出す）。読めたものは、このスマホにも残す
 *  ・電波がないときだけ、前に読んだもの（ページ・試合のデータ）を出す。ページも残っていなければ offline.html
 *  ・画像・フォントは、残っているものをすぐに出して、うしろで新しくする
 *  ・ほかのサイト（大会運営システムの速報・Google ドライブの写真など）と、送る（POST）ものには、さわらない
 *  ・中身の作りを変えたら V を変える（古い残りは消える）
 *  ・止めるとき：このファイルを、下の「止める」の中身だけにして公開する（登録は nav.js） */
'use strict';
const V = 'jufa-sw-1';
const C = { page: V + '-page', data: V + '-data', asset: V + '-asset', img: V + '-img' };
const MAX = { page: 60, data: 200, asset: 150, img: 300 };
const OFFLINE = new URL('offline.html', self.registration.scope).href;
const BASE = self.registration.scope; // 例：https://www.jufahokkaido.com/new/

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(C.page).then((c) => c.addAll([OFFLINE])).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => /^jufa-sw-/.test(k) && !Object.values(C).includes(k)).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// 残す数をこえたら、古く入れたものから消す
async function trim(name) {
  const c = await caches.open(name), ks = await c.keys(), over = ks.length - MAX[Object.keys(C).find((k) => C[k] === name)];
  for (let i = 0; i < over; i++) await c.delete(ks[i]);
}
const okToKeep = (res) => res && res.ok && (res.type === 'basic' || res.type === 'cors');
async function keep(name, key, res) { const c = await caches.open(name); await c.put(key, res); await trim(name); }

// まずインターネット。だめなら残っているもの（同じ URL → ? のちがいは見ない）
async function netFirst(e, name, nav) {
  const r = e.request;
  try {
    const res = await fetch(r);
    if (okToKeep(res)) e.waitUntil(keep(name, r.url, res.clone()));
    return res;
  } catch (err) {
    const c = await caches.open(name);
    const hit = (await c.match(r.url)) || (await c.match(r.url, { ignoreSearch: true }));
    if (hit) return hit;
    if (nav) { const off = await caches.match(OFFLINE); if (off) return off; }
    throw err;
  }
}
// 残っているものをすぐ出して、うしろで新しくする
async function staleWhile(e, name) {
  const r = e.request, c = await caches.open(name), hit = await c.match(r.url);
  const net = fetch(r).then((res) => { if (okToKeep(res)) return keep(name, r.url, res.clone()).then(() => res); return res; });
  if (hit) { e.waitUntil(net.catch(() => null)); return hit; }
  return net;
}

self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET' || r.headers.has('range')) return;
  const u = new URL(r.url);
  if (u.searchParams.has('nosw')) return;
  if (u.origin === self.location.origin) {
    if (r.mode === 'navigate') { if (r.url.startsWith(BASE)) e.respondWith(netFirst(e, C.page, true)); return; }
    if (/\/results\/data\/.+\.json$/.test(u.pathname)) { e.respondWith(netFirst(e, C.data)); return; }
    if (/\.(?:js|css|json|webmanifest)$/.test(u.pathname)) { e.respondWith(netFirst(e, C.asset)); return; }
    if (/\.(?:png|jpe?g|webp|gif|svg|ico|woff2?)$/.test(u.pathname)) { e.respondWith(staleWhile(e, C.img)); return; }
    return; // PDF・Excel など：そのまま
  }
  if (u.hostname === 'fonts.gstatic.com') { e.respondWith(staleWhile(e, C.asset)); return; }
  if (u.hostname === 'fonts.googleapis.com') { e.respondWith(netFirst(e, C.asset)); return; }
});

/* 止める（すべての残りを消して、登録を外す）ときは、このファイルの中身をこれだけにする：
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.map((k) => caches.delete(k)))).then(() => self.registration.unregister())));
*/
