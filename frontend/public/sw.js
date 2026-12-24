/* openGym service worker.
   Page: network, but the saved copy if the network takes over 3s — gym wifi that is connected and
   dead used to mean staring at a blank screen. Hashed build files and exercise pictures never
   change under one name, so they come from the cache first. */
const SHELL = 'opengym-shell-v2'
const MEDIA = 'opengym-media-v1'
const HOME = new URL('./', self.location).href
const FILES = ['./', 'manifest.json', 'icon-180.png', 'icon-512.png']
// a file is the file: Vary on Origin (module scripts send one, our own fetches don't) hid the copies
const ANY = { ignoreVary: true }
const MAX_ASSETS = 150     // builds pile up; the oldest files go first

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES)).catch(() => {}).then(() => self.skipWaiting()))
})
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(k => k !== SHELL && k !== MEDIA).map(k => caches.delete(k)))
  ).then(() => self.clients.claim()))
})
self.addEventListener('push', e => {
  const data = e.data ? e.data.json() : {}
  e.waitUntil(self.registration.showNotification(data.title || 'openGym', {
    body: data.body || '',
    icon: 'icon-512.png',
    badge: 'icon-180.png',
    tag: data.tag || 'opengym',
    renotify: true
  }))
})
self.addEventListener('notificationclick', e => {
  e.notification.close()
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(clients => {
    const c = clients.find(c => 'focus' in c)
    return c ? c.focus() : self.clients.openWindow('./')
  }))
})
// the page's own build files, loaded before this worker existed (main.jsx)
self.addEventListener('message', e => {
  const urls = e.data && e.data.cache
  if (Array.isArray(urls)) e.waitUntil(Promise.all(urls.map(u => cacheFirst(SHELL, new Request(u)).catch(() => {}))))
})

const keep = async (name, req, res) => {
  const c = await caches.open(name)
  await c.put(req, res)
  if (name !== SHELL) return
  const built = (await c.keys()).filter(r => r.url.includes('/assets/'))
  await Promise.all(built.slice(0, Math.max(0, built.length - MAX_ASSETS)).map(r => c.delete(r)))
}
// a host that answers a missing file with its index page must not have that kept as the file
const usable = res => res.ok && !(res.headers.get('content-type') || '').includes('text/html')

async function cacheFirst(name, req) {
  const hit = await (await caches.open(name)).match(req, ANY)
  if (hit) return hit
  const res = await fetch(req)
  if (usable(res)) keep(name, req, res.clone()).catch(() => {})
  return res
}
async function page(req) {
  // hash routes never reach here, so a page is './' or a file such as device.html
  const saved = async () => (await caches.match(req, ANY)) || caches.match(HOME, ANY)
  const live = fetch(req).then(res => {
    if (res.ok) keep(SHELL, req, res.clone()).catch(() => {})
    return res
  })
  const slow = new Promise(r => setTimeout(r, 3000)).then(saved)
  try { return (await Promise.race([live, slow])) || await live } catch { return (await saved()) || Response.error() }
}
async function networkFirst(req) {
  try {
    const res = await fetch(req)
    if (usable(res)) keep(SHELL, req, res.clone()).catch(() => {})
    return res
  } catch { return (await caches.match(req, ANY)) || Response.error() }
}

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin) return
  if (url.pathname.includes('/api/')) return    // never cache auth/data
  if (e.request.mode === 'navigate') e.respondWith(page(e.request))
  else if (/\/(img|gif|pose|thumb)\//.test(url.pathname)) e.respondWith(cacheFirst(MEDIA, e.request))
  else if (url.pathname.includes('/assets/')) e.respondWith(cacheFirst(SHELL, e.request))
  else e.respondWith(networkFirst(e.request))
})
