const CACHE = "kids-programming-v34";
const newMonsterIds = [
  "anaconda", "cavebear", "megalodon", "utahraptor", "mammoth", "mistwyrm",
  "reefdrake", "orchidwyrm",
  "acornmole", "lamplotter", "clouddormouse", "buttonbadger", "jellyjelly", "flowerpuff",
  "kettlecapy", "bubbleaxolotl", "cometjerboa", "sugaralpaca", "moonmanta",
  "starbookbat", "snowermine", "honeybear",
  "tarasque", "quetzalcoatl", "troll", "slime", "centaur", "minotaur", "basilisk", "roc",
  "golem", "manticore", "griffin", "thunderbird", "typhon", "chimera", "kraken",
  "watanabe", "kotaro", "orion", "benkei", "sasuke", "perseus", "lubu", "lancelot",
  "seimei", "guanyu", "achilles", "arthur", "heracles", "wukong", "zeus",
];
const CORE = [
  "./", "./index.html", "./legacy.css?v=10", "./game-screen.css?v=31",
  "./game.js?v=33", "./game-header.js?v=12", "./main-wallet.js?v=33", "./game-assets.js", "./extra-monsters.js", "./roster-migration.js", "./game-catalog.js", "./game-catalog.js?v=31", "./record-code.js?v=31", "./monster-categories.js?v=25", "./save-file.js?v=31", "./monster-portraits.js",
  "./temple-stages.js", "./trial-chapters.js", "./stage-mechanics.js?v=33",
  "./temple-board.webp", "./glacier.webp", "./wind-ruins.webp", "./ravine.webp", "./moon-fort.webp", "./title-wordmark.webp", "./manifest.webmanifest", "./icon-192.svg", "./icon-512.svg",
  "./stage-workshop/", "./stage-workshop/index.html", "./stage-workshop/workshop.css?v=34",
  "./stage-workshop/workshop.js?v=34", "./stage-workshop/course.js?v=33", "./stage-workshop/stage-code.js?v=33",
  "./stage-workshop/goal.js?v=11", "./stage-workshop/goal.css?v=11", "./stage-workshop/monster-rules.js?v=11", "./stage-workshop/monster-rules.js?v=31",
  "./stage-workshop/play-mode.js?v=33", "./stage-workshop/rewards.js?v=33",
  ...["up", "right", "left", "down", "erase", "tab", "enabled"].map(name => "./audio/" + name + ".wav"),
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
    await Promise.all(keys.filter(key => key.startsWith("kids-programming-v") && key !== CACHE)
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
