/* CW Trainer service worker: once the page has loaded over https (GitHub Pages), it keeps working offline,
   which is what makes "Add to Home Screen" on iPhone/Android behave like an app.
   Every release: bump VERSION, and add any new file to FILES, or visitors keep the old cached copy. */
const VERSION='cwt-0.10.1';
const FILES=[
"./",
"index.html",
"manifest.webmanifest",
"css/app.css",
"js/app.js",
"js/audio.js",
"js/core.js",
"js/data.js",
"js/decoder.js",
"js/drills.js",
"js/keyer.js",
"js/qso.js",
"js/report.js",
"js/stats.js",
"js/usage.js",
"js/views/games.js",
"js/views/lessons.js",
"js/views/next.js",
"js/views/practice.js",
"js/views/send.js",
"js/views/settings.js",
"js/views/timing.js",
"js/views/warmups.js",
"fonts/ibm-plex-mono-latin-400-normal.woff2",
"fonts/ibm-plex-mono-latin-600-normal.woff2",
"fonts/ibm-plex-sans-latin-400-normal.woff2",
"fonts/ibm-plex-sans-latin-600-normal.woff2",
"fonts/ibm-plex-sans-latin-700-normal.woff2",
"icons/icon-192.png",
"icons/icon-512.png",
"icons/apple-touch-icon.png",
"icons/favicon-32.png"
];
self.addEventListener('install',e=>{e.waitUntil(caches.open(VERSION).then(c=>c.addAll(FILES)))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==VERSION).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
/* cache first (works offline); anything not precached is fetched and cached for next time */
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
  e.respondWith(caches.match(r,{ignoreSearch:true}).then(hit=>hit||fetch(r).then(res=>{if(res.ok){const cp=res.clone();caches.open(VERSION).then(c=>c.put(r,cp))}return res})))});
/* the page asks the waiting worker to take over when the user taps "reload" on the update notice */
self.addEventListener('message',e=>{if(e.data==='skip')self.skipWaiting()});
