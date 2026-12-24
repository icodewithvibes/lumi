// Serves made/... on this page by asking the open Lumi tab, which gets the file from the laptop. Nothing is stored.
self.addEventListener('install', () => self.skipWaiting())
// A forced refresh leaves the page without this helper, so the page asks for it back.
self.addEventListener('message', event => event.data === 'claim' && event.waitUntil(self.clients.claim()))
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()))
const HOME = new URL('./', self.location).pathname
const MADE = `${HOME}made/`
// Her creations share this page's address, so only their own scripts and the usual libraries may run.
const SAFE = "script-src 'self' 'unsafe-inline' 'unsafe-eval' blob: data: https://cdn.jsdelivr.net https://unpkg.com https://cdnjs.cloudflare.com https://esm.sh https://www.gstatic.com https://www.youtube.com https://s.ytimg.com; object-src 'none'; base-uri 'self'"
const page = (status, words) => new Response(`<body style="margin:0;height:100vh;display:grid;place-items:center;background:#150b24;color:#e9dcff;font:18px sans-serif">${words}</body>`, { status, headers: { 'content-type': 'text/html; charset=utf-8' } })
const ask = (client, note) => new Promise(done => {
  const { port1, port2 } = new MessageChannel()
  const timer = setTimeout(() => done({ status: 504 }), 60_000)
  port1.onmessage = event => {
    clearTimeout(timer)
    done(event.data)
  }
  client.postMessage(note, [port2])
})
async function fetchMade(request) {
  const url = new URL(request.url)
  const tabs = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).filter(one => [HOME, `${HOME}index.html`].includes(new URL(one.url).pathname))
  let got = { status: 503 }
  for (const tab of tabs) {
    got = await ask(tab, { path: url.pathname.slice(MADE.length), range: request.headers.get('range') ?? undefined })
    if (got.status !== 503) break
  }
  if ([503, 504].includes(got.status)) return page(503, 'Open Lumi and come in first.')
  if (got.status === 302) return Response.redirect(MADE + got.headers.location.replace(/^\/+/, '') + url.search, 302)
  if (got.status >= 400) return page(got.status, "I can't find that one.")
  return new Response(got.bytes, { status: got.status, headers: { ...got.headers, 'content-security-policy': SAFE, 'cache-control': 'no-store', 'content-length': String(got.bytes.length) } })
}
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url)
  if (event.request.method === 'GET' && url.origin === self.location.origin && url.pathname.startsWith(MADE)) event.respondWith(fetchMade(event.request))
})
