// Shows a creation when the browser won't run sw.js: every file it asks for comes straight from the open Lumi page.
(() => {
  const home = window.top !== window ? window.top : window.opener
  const wanted = decodeURIComponent(location.hash.slice(1))
  const HOME = new URL('./', location.href).pathname
  const MADE = `${HOME}made/`
  if (!home?.lumiFile || !wanted) return document.write('Open Lumi and come in first.')
  history.replaceState(null, '', MADE + wanted.replace(/^\/+/, ''))
  if (!location.pathname.startsWith(MADE)) return
  window.isLumiFrame = true

  const local = (url, from = document.baseURI) => {
    try {
      const full = new URL(url, from)
      return full.origin === location.origin && full.pathname.startsWith(MADE) ? full.href : null
    } catch {
      return null
    }
  }
  async function get(href) {
    for (let i = 0; i < 5; i++) {
      const got = await home.lumiFile(new URL(href).pathname.slice(MADE.length))
      if (got.status !== 302) return got
      href = new URL(MADE + got.headers.location.replace(/^\/+/, ''), href).href
    }
    return { status: 508, headers: {}, bytes: new Uint8Array(0) }
  }
  const words = got => new TextDecoder().decode(got.bytes)
  const kept = new Map()
  // A file as a blob address. Styles and modules get the addresses inside them swapped too.
  function blob(href, isModule = false, above = []) {
    const plain = href.replace(/[?#].*$/, '')
    const name = (isModule ? 'module ' : '') + plain
    if (above.includes(name)) return Promise.reject(new Error('loop'))
    if (!kept.has(name)) kept.set(name, make(plain, isModule, [...above, name]).catch(error => {
      kept.delete(name)
      throw error
    }))
    return kept.get(name)
  }
  async function make(href, isModule, above) {
    const got = await get(href)
    if (got.status >= 400) throw new Error(`${got.status} ${href}`)
    let type = got.headers['content-type'] ?? ''
    let body = got.bytes
    if (isModule) [body, type] = [await modules(words(got), href, above), 'text/javascript']
    else if (type.includes('css') || href.endsWith('.css')) [body, type] = [await styles(words(got), href, above), 'text/css']
    return URL.createObjectURL(new Blob([body], { type }))
  }
  async function swap(text, find, change) {
    const hits = [...text.matchAll(find)]
    const news = await Promise.all(hits.map(hit => change(hit).catch(() => hit[0])))
    let at = 0
    return hits.map((hit, i) => text.slice(at, (at = hit.index + hit[0].length) - hit[0].length) + news[i]).join('') + text.slice(at)
  }
  const styles = (text, from, above) => swap(text, /url\(\s*(['"]?)([^'")]+)\1\s*\)|@import\s+(['"])([^'"]+)\3/g, async hit => {
    const href = local(hit[2] ?? hit[4], from)
    if (!href) return hit[0]
    return hit[2] ? `url("${await blob(href, false, above)}")` : `@import "${await blob(href, false, above)}"`
  })
  let names = {}
  const find = (name, from) => {
    if (/^(\.{0,2}\/|https?:)/.test(name)) return local(name, from)
    const key = Object.keys(names).filter(one => one === name || (one.endsWith('/') && name.startsWith(one))).sort((a, b) => b.length - a.length)[0]
    return key ? local(names[key] + name.slice(key.length)) : null
  }
  const modules = (text, from, above) => swap(text, /(\bfrom\s*|\bimport\s*\(?\s*)(['"])([^'"\n]+)\2/g, async hit => {
    const href = find(hit[3], from)
    return href ? `${hit[1]}"${await blob(href, true, above)}"` : hit[0]
  })

  // ---------- files asked for while it runs ----------
  const setLater = (node, native, value) => {
    const href = local(value)
    node.lumiWant = href ? value : undefined
    if (!href) return native(value)
    node.lumiReady = blob(href).then(url => node.lumiWant === value && native(url), () => node.lumiWant === value && native(value))
  }
  const setAttribute = Element.prototype.setAttribute
  const spots = [[HTMLImageElement, 'src'], [HTMLMediaElement, 'src'], [HTMLSourceElement, 'src'], [HTMLScriptElement, 'src'], [HTMLLinkElement, 'href'], [HTMLVideoElement, 'poster']]
  for (const [kind, name] of spots) {
    const old = Object.getOwnPropertyDescriptor(kind.prototype, name)
    Object.defineProperty(kind.prototype, name, {
      configurable: true, enumerable: true,
      get() {
        return this.lumiWant ? new URL(this.lumiWant, document.baseURI).href : old.get.call(this)
      },
      set(value) {
        setLater(this, url => old.set.call(this, url), String(value))
      },
    })
  }
  const isSpot = (node, name) => spots.some(([kind, one]) => one === name && node instanceof kind)
  Element.prototype.setAttribute = function (name, value) {
    if (!isSpot(this, String(name).toLowerCase())) return setAttribute.call(this, name, value)
    setLater(this, url => setAttribute.call(this, name, url), String(value))
  }
  for (const [kind, name] of [[HTMLImageElement, 'decode'], [HTMLMediaElement, 'play']]) {
    const old = kind.prototype[name]
    kind.prototype[name] = function () {
      return this.lumiReady ? this.lumiReady.then(() => old.call(this)) : old.call(this)
    }
  }
  const OldAudio = window.Audio
  window.Audio = function (url) {
    const sound = new OldAudio()
    sound.preload = 'auto'
    if (url !== undefined) sound.src = url
    return sound
  }
  window.Audio.prototype = OldAudio.prototype
  const oldFetch = window.fetch.bind(window)
  window.fetch = async (what, how) => {
    const href = local(what instanceof Request ? what.url : what)
    if (!href || (how?.method ?? what.method ?? 'GET').toUpperCase() !== 'GET') return oldFetch(what, how)
    const got = await get(href)
    return new Response(got.bytes, { status: got.status, headers: got.headers })
  }
  const { open, send } = XMLHttpRequest.prototype
  XMLHttpRequest.prototype.open = function (how, url, ...rest) {
    this.lumiFile = how.toUpperCase() === 'GET' ? local(url) : null
    return open.call(this, how, this.lumiFile ? 'data:,' : url, ...(this.lumiFile ? [true] : rest))
  }
  XMLHttpRequest.prototype.send = function (body) {
    if (!this.lumiFile) return send.call(this, body)
    const go = url => {
      open.call(this, 'GET', url, true)
      send.call(this)
    }
    blob(this.lumiFile).then(go, () => go(this.lumiFile))
  }
  // Pictures and styles that arrive as plain HTML.
  function fix(node) {
    if (node.nodeType !== 1) return
    for (const [kind, name] of spots) {
      const value = node instanceof kind && node.getAttribute(name)
      if (value && !node.lumiWant && local(value)) {
        if (node instanceof HTMLScriptElement) continue
        node.removeAttribute(name)
        setLater(node, url => {
          setAttribute.call(node, name, url)
          if (node instanceof HTMLSourceElement) node.parentElement?.load?.()
        }, value)
      }
    }
    if (node.hasAttribute('srcset') && local(node.getAttribute('srcset').trim().split(/\s/)[0])) node.removeAttribute('srcset')
    const style = node.getAttribute('style')
    if (style?.includes('url(')) styles(style, document.baseURI, []).then(now => now !== style && node.getAttribute('style') === style && setAttribute.call(node, 'style', now))
    if (node instanceof HTMLStyleElement && node.textContent.includes('url(')) styles(node.textContent, document.baseURI, []).then(now => now !== node.textContent && (node.textContent = now))
  }
  const watch = () => new MutationObserver(all => {
    for (const { type, target, addedNodes } of all) {
      if (type === 'attributes') fix(target)
      for (const node of addedNodes) {
        fix(node)
        if (node.nodeType === 1) for (const one of node.querySelectorAll('[src],[href],[poster],[srcset],[style],style')) fix(one)
      }
    }
  }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['style'] })

  // ---------- the page itself ----------
  async function show() {
    const got = await get(location.href)
    if (got.status >= 400) return document.write("I can't find that one.")
    const type = got.headers['content-type'] ?? ''
    if (!type.includes('html')) {
      const url = await blob(location.href)
      const kind = type.startsWith('image/') ? 'img' : type.startsWith('video/') ? 'video controls' : type.startsWith('audio/') ? 'audio controls' : 'iframe'
      return document.write(`<body style="margin:0;height:100vh;display:grid;place-items:center;background:#150b24"><${kind} src="${url}" style="${kind === 'iframe' ? 'width:100%;height:100%;border:0;background:#fff' : 'max-width:100%;max-height:100vh'}"></${kind.split(' ')[0]}>`)
    }
    const page = new DOMParser().parseFromString(words(got), 'text/html')
    const from = new URL(page.querySelector('base[href]')?.getAttribute('href') ?? '', location.href).href
    const jobs = []
    const map = page.querySelector('script[type=importmap]')
    try {
      names = JSON.parse(map.textContent).imports ?? {}
      map.textContent = JSON.stringify({ imports: Object.fromEntries(await Promise.all(Object.entries(names).filter(([, to]) => !to.endsWith('/') || !local(to, from)).map(async ([name, to]) => [name, local(to, from) ? await blob(local(to, from), true) : to]))) })
    } catch {}
    for (const node of page.querySelectorAll('link[rel~=preload],link[rel~=modulepreload],link[rel~=prefetch]')) if (local(node.getAttribute('href'), from)) node.remove()
    const put = (node, name, isModule) => {
      const href = node.hasAttribute(name) && local(node.getAttribute(name), from)
      if (href) jobs.push(blob(href, isModule).then(url => node.setAttribute(name, url), () => {}))
    }
    for (const node of page.querySelectorAll('script')) {
      put(node, 'src', node.type === 'module')
      if (node.type === 'module' && !node.src) jobs.push(modules(node.textContent, from, []).then(now => (node.textContent = now)))
    }
    for (const node of page.querySelectorAll('link[rel~=stylesheet],link[rel~=icon]')) put(node, 'href')
    for (const node of page.querySelectorAll('style')) jobs.push(styles(node.textContent, from, []).then(now => (node.textContent = now)))
    for (const node of page.querySelectorAll('[style*="url("]')) jobs.push(styles(node.getAttribute('style'), from, []).then(now => node.setAttribute('style', now)))
    for (const node of page.querySelectorAll('img')) put(node, 'src')
    for (const node of page.querySelectorAll('video')) put(node, 'poster')
    for (const node of page.querySelectorAll('video,audio,source')) if (node.closest('video,audio')) put(node, 'src')
    await Promise.all(jobs)
    document.open()
    watch()
    document.write(`${page.doctype ? '<!doctype html>' : ''}${page.documentElement.outerHTML}`)
    document.close()
  }
  show().catch(() => document.write('Lumi lost the laptop for a second. Press the reload arrow above.'))
})()
