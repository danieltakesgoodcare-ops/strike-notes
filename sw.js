"use strict";   // the app itself opens without internet; the notes are kept by app.js
const BOX = "strike-3.13", EYES = "strike-read-1", FILES = ["./", "core.js", "app.js", "quiz.js", "open.js", "solve.js", "circuit.js", "multisim.js", "compress.js", "sim.js", "lib/nerdamer.min.js", "lib/heic-to.mjs", "manifest.webmanifest", "icon-192.png", "lib/pdf.min.mjs", "lib/pdf.worker.min.mjs", "lib/wasm/jbig2.wasm", "lib/wasm/openjpeg.wasm", "lib/wasm/qcms_bg.wasm"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(BOX).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((L) => Promise.all(L.filter((k) => k !== BOX && k !== EYES && k.startsWith("strike-")).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => { const u = new URL(e.request.url); if (e.request.method !== "GET" || u.origin !== location.origin || u.pathname.includes("/api/")) return;
  if (u.pathname.includes("/lib/read/")) return e.respondWith((async () => { const c = await caches.open(EYES), have = await c.match(e.request, { ignoreSearch: true }); if (have) return have; const r = await fetch(e.request); if (r.ok) c.put(e.request, r.clone()); return r; })());      // the reader, 23 MB: fetched once, not again with every update
  e.respondWith((async () => { const c = await caches.open(BOX), have = await c.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request).then((r) => { if (r.ok) c.put(e.request, r.clone()); return r; }); if (!have) return net;
    net.catch(() => {}); return Promise.race([net.catch(() => have), new Promise((r) => setTimeout(() => r(have), 2500))]); })()); });
