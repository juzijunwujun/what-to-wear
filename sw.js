// 离线脚本，只管 /what-to-wear/。文件清单在构建时填进来，每个文件按内容的摘要存，新旧两版可以同时在。
const FILES = {"icon-180.png":["90f62d0a64ada54622ed",21388,0],"icon-192.png":["cc9b8aa6f2bdd62e6157",24553,0],"icon-512.png":["0c004db58cf8f801fcc7",129495,0],"index.html":["487f4c8f588d59dfbc23",1441,0],"licenses.txt":["06feeb5df9e439f90b3f",22982,0],"manifest.webmanifest":["f8f187c1a3325adcede1",411,0],"assets/best.worker-CsV3Dl4S.js":["55ac7e4e078036e4aa48",35976,0],"assets/index-013VPhsx.css":["78a85d2a9e805b6aee0c",14329,0],"assets/index-Z_5IaXvm.js":["2aaf915c9b8a710959d5",142378,0],"assets/matte.worker-QdvNSdgu.js":["842adeb310f8fde9d609",87915,0],"assets/ort-wasm-simd-threaded-qh98TCA_.wasm":["4b884c203b0fa48d057b",14848852,1],"demo/01-camel-coat.webp":["9bc0eb800d6787432f06",48852,0],"demo/02-grey-pleated-trousers.webp":["e5309c0d6d3be74b5751",48996,0],"demo/03-stripe-tee.webp":["0bcc70f94e63c573eb0a",127300,0],"demo/04-grey-cardigan.webp":["b1ba3cd648f6062d388a",211480,0],"demo/05-stone-wide-trousers.webp":["51679d3e795d142c4713",42652,0],"demo/06-charcoal-knit-polo.webp":["22cc6be2859775fa9e2d",64374,0],"demo/07-white-sneakers.webp":["08660dd8c8c6ca69caf2",62052,0],"demo/08-brown-suede-loafers.webp":["b2d188e2802031b104fa",69260,0],"demo/09-grey-crewneck.webp":["07fc621ad9031250e171",115890,0],"demo/10-oatmeal-sweater.webp":["24062d80c32e7563b94e",140214,0],"demo/11-black-derby.webp":["af99f7b7d6a5a1db7a39",67346,0],"demo/12-indigo-jeans.webp":["63c55b56a71ffe849a21",40276,0],"demo/13-navy-jacket.webp":["a69e6c0aba0adb1e97e2",40498,0],"demo/14-white-tee.webp":["2fbc805a76830c2bf6cd",40780,0],"demo/15-blue-oxford.webp":["0c993ac3ef6384ab8c51",55836,0],"demo/16-ecru-trousers.webp":["46d819312854458f56c0",31052,0],"demo/17-navy-duffle.webp":["6e897da81fe48d4bb1a9",29746,0],"demo/18-grey-blazer.webp":["9895a0d61db05a750b7d",56602,0],"demo/19-black-turtleneck.webp":["be7b6800f0fca98abcad",39726,0],"demo/20-brown-corduroy.webp":["2cd933aeb3313bdb41a5",52362,0],"demo/21-sage-linen-shirt.webp":["a74ad5b9adc301e4cbcd",76984,0],"demo/22-navy-linen-trousers.webp":["dd9d709d118f24aad7ba",27940,0],"demo/23-grey-scarf.webp":["8e924f692cd9943df2bd",45264,0],"demo/24-black-bag.webp":["224ab40f6274aa8ce48c",70292,0],"fonts/zhuque-fangsong.woff2":["e82cd4f91be2bca08c6b",1366692,0],"models/kind-2.onnx":["ec8ca06c037bfdf912c8",5985371,1],"models/u2netp.onnx":["309c8469258dda742793",4574861,1]}; // 路径: [摘要, 字节数, 是不是大文件]
const CACHE = 'what-to-wear-files', BASE = new URL('./', location.href).pathname;
const key = (p) => `${BASE}${p}?h=${FILES[p][0]}`;

async function grab(p) {
  const [hash, size] = FILES[p];
  // 先用浏览器手上的，对不上说明是上一版的，再去网上要
  for (const cache of ['default', 'reload']) {
    const r = await fetch(cache === 'default' ? BASE + p : key(p), { cache, signal: AbortSignal.timeout(size > 2e6 ? 300_000 : 60_000) });
    if (!r.ok) continue;
    const body = await r.arrayBuffer(), sum = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', body)), (b) => b.toString(16).padStart(2, '0')).join('');
    if (sum.startsWith(hash)) return new Response(body, { headers: { 'content-type': r.headers.get('content-type') ?? 'application/octet-stream' } });
  }
  throw new Error(p);
}
addEventListener('install', (e) => e.waitUntil((async () => {
  // 第一次只装打开网页要用的，大文件由页面接着下。更新时整套下完才算装好，旧版在那之前一直能用
  const box = await caches.open(CACHE), update = !!registration.active;
  for (const p in FILES) if ((update || !FILES[p][2]) && !(await box.match(key(p)))) await box.put(key(p), await grab(p));
})()));
addEventListener('activate', (e) => e.waitUntil(clients.claim()));

addEventListener('message', (e) => {
  if (e.data === 'go') skipWaiting();
  if (e.data === 'list') e.ports[0].postMessage(Object.entries(FILES).map(([path, [hash, size]]) => ({ path, hash, size })));
  if (e.data === 'tidy') e.waitUntil((async () => {
    // 还有旧页面开着，或者新版正在装，就先不清。只清自己缓存里的
    const open = (await clients.matchAll({ type: 'window', includeUncontrolled: true })).filter((c) => new URL(c.url).pathname.startsWith(BASE));
    if (open.length > 1 || registration.installing || registration.waiting) return;
    const box = await caches.open(CACHE), mine = new Set(Object.keys(FILES).map((p) => new URL(key(p), location.href).href));
    for (const r of await box.keys()) if (!mine.has(r.url)) await box.delete(r);
  })());
});

addEventListener('fetch', (e) => {
  const u = new URL(e.request.url), p = u.pathname.slice(BASE.length) || 'index.html';
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(BASE) || u.searchParams.has('h')) return;
  if (!FILES[p] && !p.startsWith('assets/')) return;
  e.respondWith((async () => {
    const box = await caches.open(CACHE);
    // 换版的一瞬间，旧页面还会要旧版的文件
    return (await (FILES[p] ? box.match(key(p)) : box.match(BASE + p, { ignoreSearch: true }))) ?? fetch(e.request);
  })());
});
