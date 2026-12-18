const CACHE = "kids-programming-v21";
const newMonsterIds = [
  "anaconda", "cavebear", "megalodon", "utahraptor", "mammoth", "mistwyrm",
  "reefdrake", "orchidwyrm",
  "acornmole", "lamplotter", "clouddormouse", "buttonbadger", "jellyjelly", "flowerpuff",
  "kettlecapy", "bubbleaxolotl", "cometjerboa", "sugaralpaca", "moonmanta",
  "starbookbat", "snowermine", "honeybear",
  "tarasque", "quetzalcoatl", "troll", "slime", "centaur", "minotaur", "basilisk", "roc",
  "golem", "manticore", "griffin", "thunderbird", "typhon", "chimera", "kraken",
];
const CORE = [
  "./", "./index.html", "./legacy.css?v=10", "./game-screen.css?v=16", "./game-screen.css?v=20",
  "./game.js?v=21", "./game-header.js?v=12", "./main-wallet.js?v=16", "./game-assets.js", "./extra-monsters.js", "./roster-migration.js", "./game-catalog.js", "./record-code.js?v=16", "./monster-categories.js?v=16", "./save-file.js", "./monster-portraits.js",
  "./title-wordmark.webp", "./manifest.webmanifest", "./icon-192.svg", "./icon-512.svg",
  "./stage-workshop/", "./stage-workshop/index.html", "./stage-workshop/workshop.css?v=17",
  "./stage-workshop/workshop.js?v=17", "./stage-workshop/course.js?v=11", "./stage-workshop/stage-code.js?v=16",
  "./stage-workshop/goal.js?v=11", "./stage-workshop/goal.css?v=11", "./stage-workshop/monster-rules.js?v=11",
  "./stage-workshop/play-mode.js?v=21", "./stage-workshop/rewards.js?v=16",
  ...newMonsterIds.flatMap(id => ["card", "portrait", "sprite"].map(kind => "./monster-art/" + id + "-" + kind + ".webp"))
];
const appUrls = new Set(CORE.map(path => new URL(path, self.registration.scope).href));

self.addEventListener("install", event => {
  const requests = [...appUrls].map(url => new Request(url, { cache: "reload" }));
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(requests)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith("kids-programming-") && !key.startsWith("kids-programming-monster-expansion-") && key !== CACHE)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const isNavigation = event.request.mode === "navigate";
  const url = new URL(event.request.url);
  if (isNavigation) {
    url.search = "";
    url.hash = "";
  }
  if (event.request.method !== "GET" || !appUrls.has(url.href)) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const response = await fetch(event.request, isNavigation ? { cache: "reload" } : undefined);
      if (response.ok) await cache.put(url.href, response.clone()).catch(() => {});
      return response;
    } catch (error) {
      const fallback = await cache.match(url.href);
      if (fallback) return fallback;
      throw error;
    }
  })());
});
