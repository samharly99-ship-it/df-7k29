const CACHE = "provider-directory-v6";
const FILES = ["./", "manifest.webmanifest", "icon-192.png", "icon-512.png"];

// A redirected response cannot be served for a page navigation, so rebuild it as a plain one.
function clean(res) {
  if (!res.redirected) return res;
  return res.blob().then(b => new Response(b, { status: res.status, statusText: res.statusText, headers: res.headers }));
}

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c =>
    Promise.all(FILES.map(f => fetch(new Request(f, { cache: "reload" })).then(clean).then(r => c.put(f, r))))
  ).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  if (req.mode === "navigate") {
    // pages: network first (gets updates), cached copy when offline
    e.respondWith(fetch(req).then(clean).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put("./", copy));
      return res;
    }).catch(() => caches.match("./")));
    return;
  }
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(clean).then(res => {
    const copy = res.clone();
    caches.open(CACHE).then(c => c.put(req, copy));
    return res;
  })));
});
