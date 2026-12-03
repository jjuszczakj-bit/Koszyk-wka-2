// Pozwala używać licznika całkowicie offline (bez Wi-Fi na sali) po jednym
// otwarciu z internetem przez https (GitHub Pages).
// PO KAŻDEJ ZMIANIE PLIKÓW: podbij numer wersji poniżej.
const CACHE = "licznik-punktow-v4";
const PAGE = "./licznik-punktow.html";
const ASSETS = [PAGE, "./", "./index.html", "./manifest.json", "./icon-192.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) =>
      // każdy plik osobno — brak jednego nie psuje całej instalacji
      Promise.all(ASSETS.map((u) =>
        fetch(u, { cache: "reload" }).then((r) => {
          if (!r.ok) return;
          // Safari nie przyjmuje z cache odpowiedzi po przekierowaniu — kopiujemy "czystą"
          return (r.redirected ? r.blob().then((b) => new Response(b, { headers: r.headers })) : Promise.resolve(r))
            .then((clean) => c.put(u, clean));
        }).catch(() => {})
      ))
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  if (new URL(req.url).origin !== location.origin) return;
  const isPage = req.mode === "navigate" || (req.headers.get("accept") || "").includes("text/html");

  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    let cached = await cache.match(req, { ignoreSearch: true });
    if (!cached && isPage) cached = await cache.match(PAGE);

    const network = fetch(req).then(async (res) => {
      if (res && res.ok && !res.redirected) await cache.put(req, res.clone());
      return res;
    }).catch(() => null);

    if (cached) { e.waitUntil(network); return cached; }   // offline-first, aktualizacja w tle
    const res = await network;
    if (res) return res;
    return new Response("Brak internetu i brak zapisanej kopii licznika. Otwórz raz z internetem.",
      { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  })());
});
