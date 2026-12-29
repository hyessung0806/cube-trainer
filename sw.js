/* 착착큐브 — 인터넷 없이도 열리게 저장해 두고, 고치면 자동으로 새 버전을 받는다.
   화면(HTML)은 인터넷 우선이라 index.html만 고쳤을 때는 아래 버전을 안 올려도 된다.
   아이콘·manifest·이 파일의 목록을 바꿨을 때만 CACHE의 숫자를 올리고,
   index.html의 manifest.json?v= 숫자도 똑같이 맞춘다(안 맞으면 배포가 멈춘다). */
const CACHE = 'cube-trainer-v4';
const ASSETS = ['./index.html', './manifest.json', './icon2-180.png', './icon2-192.png', './icon2-512.png', './icon2-maskable-512.png'];

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
// 같은 주소(github.io)를 쓰는 다른 앱의 저장분은 건드리지 않는다
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('cube-trainer-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.endsWith('/version.json')) return;
  if (req.mode === 'navigate') {
    // 인터넷이 느리면 4초만 기다리고 저장해 둔 화면을 연다. 늦게 온 새 화면은 다음에 쓰도록 저장한다
    const net = fetch(new Request(url.href, { cache: 'no-cache' })).then(async r => { if (r.ok) await (await caches.open(CACHE)).put('./index.html', r.clone()); return r; });
    e.waitUntil(net.catch(() => {}));
    e.respondWith((async () => {
      const saved = await caches.match('./index.html');
      if (!saved) return net;
      const late = new Promise(ok => setTimeout(() => ok(null), 4000));
      const r = await Promise.race([net.catch(() => null), late]);
      return r && r.ok ? r : saved;
    })());
    return;
  }
  // 설치 정보(이름·아이콘)는 늘 새것을 쓴다. 저장해 둔 것을 먼저 주면 다시 설치해도 옛 아이콘이 붙는다
  if (url.pathname.endsWith('/manifest.json')) { e.respondWith(fetch(new Request(url.href, { cache: 'no-cache' })).catch(() => caches.match('./manifest.json'))); return; }
  e.respondWith(caches.match(req).then(hit => hit || fetch(req)));
});
