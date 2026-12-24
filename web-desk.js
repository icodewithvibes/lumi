'use strict'
// On the web page this stands in for the desktop app's own wiring: the same calls, carried to the laptop.
;(() => {
  const listeners = {}
  const asked = new Map()
  const waiting = []
  let send
  let next = 1
  let secret
  // Set after an update, so this page comes back without the password.
  let pass
  const version = document.querySelector('meta[name=lumi-version]')?.content
  let place
  try {
    place = JSON.parse(sessionStorage.getItem('lumi.back'))
  } catch {}
  sessionStorage.removeItem('lumi.back')
  let beat
  let peer
  let isDone = false
  const byId = id => document.getElementById(id)
  const hex = bytes => [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, '0')).join('')
  const text = words => new TextEncoder().encode(words)
  const sha = words => crypto.subtle.digest('SHA-256', text(words))
  const hmac = async (raw, ...parts) => hex(await crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', raw, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), text(parts.join('|'))))

  // The private link's key: kept on this computer, and taken out of the address bar and history.
  const fromLink = location.hash.slice(1)
  if (/^[\w-]{32}$/.test(fromLink)) {
    localStorage.setItem('lumi.key', fromLink)
    history.replaceState(null, '', location.pathname)
  }
  const key = localStorage.getItem('lumi.key')

  function raw(name, args, bytes) {
    return new Promise((done, fail) => {
      const id = next++
      asked.set(id, { done, fail })
      send({ is: 'call', id, name, args }, bytes).catch(() => {
        asked.delete(id)
        fail(new Error('gone'))
      })
    })
  }
  const call = (name, ...args) => new Promise((done, fail) => {
    const go = () => {
      const bytes = args.at(-1) instanceof Uint8Array ? args.pop() : undefined
      raw(name, args, bytes).then(({ value }) => done(value), fail)
    }
    send ? go() : waiting.push(go)
  })

  // ---------- coming in ----------
  // check: the password, already scrambled. wants: 'look' only asks if a password was picked yet, 'pick' sets it.
  function connect(check, wants = 'open') {
    return new Promise((done, fail) => {
      const stop = (why, more = {}) => {
        clearTimeout(timer)
        fail(Object.assign(new Error(why), { why, ...more }))
      }
      const timer = setTimeout(() => stop('slow'), 14_000)
      peer?.destroy()
      const mine = (peer = new Peer({ debug: 0 }))
      mine.on('error', error => stop(error.type === 'peer-unavailable' ? 'asleep' : 'net'))
      mine.on('open', async () => {
        const host = `lumi-${hex(await sha(`id${key}`)).slice(0, 32)}`
        const link = mine.connect(host, { serialization: 'raw', reliable: true })
        link.on('error', () => stop('net'))
        link.on('close', () => (stop('net'), lost(mine)))
        link.on('open', () => {
          const pc = link.peerConnection
          const nonce = hex(crypto.getRandomValues(new Uint8Array(16)))
          let said
          let isIn = false
          const out = makePipe(link.dataChannel, async (note, bytes) => {
            if (isIn) return hear(note, bytes)
            if (note.is === 'hi') {
              said = ['lumi1', nonce, note.nonce, fingerprint(pc.localDescription?.sdp), fingerprint(pc.remoteDescription?.sdp)].join('|')
              // Never answer a computer that doesn't know this link's key.
              if (note.proof !== (await hmac(text(key), 'host', note.kind, said))) return stop('stranger')
              if (wants === 'look') {
                clearTimeout(timer)
                done(note.kind)
                return mine.destroy()
              }
              if (note.kind === 'fresh' && wants !== 'pick') return stop('fresh')
              if (note.kind === 'known' && wants === 'pick') return stop('taken')
              if (wants === 'pick') return out({ is: 'pick', v: version, check: hex(check), key: await hmac(text(key), 'page', 'pick', hex(check), said) })
              return out({ is: 'open', v: version, ...(check === pass?.key && { pass: pass.id }), key: await hmac(text(key), 'page', said), proof: await hmac(check, 'page', said) })
            }
            if (note.is === 'no') return stop(note.why, { wait: note.wait, left: note.left })
            if (note.is === 'in') {
              isIn = true
              if (note.proof !== (await hmac(check, 'host', said))) return stop('stranger')
              clearTimeout(timer)
              send = out
              pc.addEventListener('connectionstatechange', () => ['failed', 'closed'].includes(pc.connectionState) && lost(mine))
              done()
            }
          })
          out({ is: 'hi', nonce })
        })
      })
    })
  }
  // The first knock sometimes gets lost on the way, so try a few times before saying anything.
  async function knock(check, wants) {
    for (let i = 1; ; i++) {
      try {
        return await connect(check, wants)
      } catch (error) {
        if (i === 3 || !['net', 'slow', 'asleep'].includes(error.why)) throw error
        await new Promise(go => setTimeout(go, 1200 * i))
      }
    }
  }
  function hear(note, bytes) {
    if (note.is === 'did') {
      const one = asked.get(note.id)
      asked.delete(note.id)
      return note.error ? one?.fail(new Error(note.error)) : one?.done({ value: note.value, bytes })
    }
    if (note.is === 'news') return listeners[note.channel]?.(note.channel === 'preview' ? { ...note.value, url: here(note.value.url) } : note.value)
    if (note.is === 'refresh') {
      sessionStorage.setItem('lumi.back', JSON.stringify({ ...window.keepPlace(), ...note.back }))
      return location.reload()
    }
    if (note.is === 'bye') {
      isDone = true
      secret = pass = undefined
      send = undefined
      gate('Lumi closed because nobody was here for a while. Type the password to come back in.')
    }
  }
  function lost(which) {
    if (which !== peer || !send) return
    send = undefined
    clearInterval(beat)
    for (const one of asked.values()) one.fail(new Error('gone'))
    asked.clear()
    if (!isDone) again()
  }
  async function again() {
    gate('Finding Lumi again...', true)
    for (let i = 0; i < 10 && (secret ?? pass); i++) {
      try {
        await connect(secret ?? pass.key)
        return come()
      } catch (error) {
        if (['wrong', 'wait', 'off', 'stranger', 'fresh', 'stale'].includes(error.why)) {
          secret = pass = undefined
          setPicking(error.why === 'fresh')
          return gate(WHY[error.why](error))
        }
        await new Promise(go => setTimeout(go, Math.min(2000 + i * 1000, 6000)))
      }
    }
    gate("I lost the laptop. It might be off, asleep or offline. Type the password to try again.")
  }
  function come() {
    isDone = false
    byId('gate').hidden = true
    clearInterval(beat)
    beat = setInterval(() => {
      const mine = peer
      const late = setTimeout(() => lost(mine), 15_000)
      raw('still-here', []).then(() => clearTimeout(late), () => clearTimeout(late))
    }, 20_000)
    for (const go of waiting.splice(0)) go()
    if (window.hasStarted) window.catchUp()
    window.hasStarted = true
  }

  const WHY = {
    wrong: ({ left }) => `That's not it. ${left === 1 ? 'One more try' : `${left} more tries`} before a short break.`,
    wait: ({ wait }) => `Too many tries. You can try again in ${Math.max(1, Math.ceil(wait / 60_000))} minutes.`,
    off: () => 'Too many wrong passwords, so the link turned itself off. It has to be turned back on at the laptop.',
    asleep: () => "Lumi isn't awake. The laptop might be off, asleep or offline.",
    stale: () => 'Type your password to come in.',
    fresh: () => 'This link is brand new. Pick the password you want to use from now on.',
    taken: () => 'A password was already picked for this link. Type that one.',
    stranger: () => "This doesn't look like the right computer, so I didn't send your password.",
    net: () => "I couldn't get through. Check the Wi-Fi and try again. Some school or work networks block this.",
    slow: () => 'That took too long. Some school or work networks block this. Try again, or try another Wi-Fi.',
  }
  function gate(words, isBusy = false) {
    byId('gate').hidden = false
    byId('gate').classList.toggle('busy', isBusy)
    byId('why').textContent = words
    byId('secret').disabled = byId('again').disabled = byId('come').disabled = isBusy
    if (!isBusy) byId('secret').focus()
  }
  let isPicking = false
  function setPicking(on) {
    isPicking = on
    byId('again').hidden = !on
    byId('secret').placeholder = on ? 'Pick a password' : 'Password'
    byId('come').textContent = on ? 'Save and come in' : 'Come in'
  }
  byId('door').addEventListener('submit', async event => {
    event.preventDefault()
    const typed = byId('secret').value
    if (!typed) return
    if (isPicking && typed.length < 8) return gate('Make it at least 8 letters or numbers.')
    if (isPicking && typed !== byId('again').value) return gate("Those two don't match. Try again.")
    gate('Knocking on the door...', true)
    try {
      const base = await crypto.subtle.importKey('raw', text(typed.normalize('NFKC')), 'PBKDF2', false, ['deriveBits'])
      secret = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: await sha(`salt${key}`), iterations: 600_000 }, base, 256)
      await knock(secret, isPicking ? 'pick' : 'open')
      byId('secret').value = byId('again').value = ''
      setPicking(false)
      come()
    } catch (error) {
      secret = undefined
      byId('secret').value = byId('again').value = ''
      if (['fresh', 'taken'].includes(error.why)) setPicking(error.why === 'fresh')
      gate((WHY[error.why] ?? WHY.net)(error))
    }
  })
  if (!key) {
    byId('door').hidden = true
    byId('why').textContent = 'This page only opens with its private link.'
  } else if (place?.key) {
    gate('Getting the new version ready...', true)
    pass = { id: place.id, key: Uint8Array.from(place.key.match(/../g), pair => parseInt(pair, 16)) }
    knock(pass.key, 'open').then(come, error => {
      pass = undefined
      gate((WHY[error.why] ?? WHY.net)(error))
    })
  } else {
    gate('Finding Lumi...', true)
    knock(undefined, 'look').then(kind => {
      setPicking(kind === 'fresh')
      gate(kind === 'fresh' ? 'Hi! Pick your password. You will type it each time you come back.' : 'Type your password to come in.')
    }, error => gate((WHY[error.why] ?? WHY.net)(error)))
  }

  // ---------- things she made, fetched from the laptop ----------
  const here = url => (typeof url === 'string' && url.startsWith('made/') ? new URL(url, location.href).href : url)
  const MADE = new URL('made/', location.href).href
  const helper = Promise.race([
    (async () => {
      await navigator.serviceWorker.register('sw.js')
      const { active } = await navigator.serviceWorker.ready
      if (!navigator.serviceWorker.controller) active.postMessage('claim')
      return true
    })().catch(() => false),
    new Promise(done => setTimeout(done, 6000, false)),
  ])
  // Some browsers won't run the helper. Then files come over the connection without it.
  let isAlone = false
  window.lumiFile = async path => {
    const { value, bytes } = await raw('file', [path])
    return { ...value, bytes }
  }
  // Pictures in the chat.
  document.addEventListener('error', async event => {
    const node = event.target
    if (!(node instanceof HTMLImageElement) || !node.src.startsWith(MADE)) return
    try {
      const got = await window.lumiFile(node.src.slice(MADE.length))
      if (got.status === 200) node.src = URL.createObjectURL(new Blob([got.bytes], { type: got.headers['content-type'] ?? '' }))
    } catch {}
  }, true)
  navigator.serviceWorker?.addEventListener('message', async event => {
    const { path, range } = event.data
    const port = event.ports[0]
    if (!send) return port.postMessage({ status: 503 })
    try {
      const { value, bytes } = await raw('file', [path, range])
      port.postMessage({ ...value, bytes }, [bytes.buffer])
    } catch {
      port.postMessage({ status: 503 })
    }
  })

  // The desktop's preview browser, played by a frame.
  const view = byId('view')
  let shown = 'about:blank'
  Object.assign(view, {
    getURL: () => {
      try {
        return view.contentWindow.location.href
      } catch {
        return shown
      }
    },
    loadURL: async url => {
      shown = url
      if (/^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])/.test(url) && !url.startsWith(location.origin)) {
        view.srcdoc = '<body style="margin:0;height:100vh;display:grid;place-items:center;background:#150b24;color:#e9dcff;font:18px sans-serif;text-align:center;padding:24px;box-sizing:border-box">This one only runs on the laptop. Ask Lumi to turn it into plain files so you can see it here.</body>'
        return
      }
      view.removeAttribute('srcdoc')
      if (!url.startsWith(MADE)) return void (view.src = url)
      if (!(await helper)) isAlone = true
      if (shown === url) view.src = isAlone ? alone(url) : url
    },
    reload: () => {
      try {
        if (view.contentWindow.isLumiFrame) return void (view.src = alone(view.contentWindow.location.href))
        view.contentWindow.location.reload()
      } catch {
        view.src = shown
      }
    },
    canGoBack: () => view.contentWindow.history.length > 1,
    goBack: () => view.contentWindow.history.back(),
  })
  let turn = 0
  const alone = url => `frame.html?${version}.${++turn}#${encodeURIComponent(url.slice(MADE.length))}`
  view.addEventListener('load', () => {
    // A creation that opened without the helper is really the website's "not found" page.
    try {
      const { location: at, navigator: its, isLumiFrame } = view.contentWindow
      if (at.href.startsWith(MADE) && !isLumiFrame && !its.serviceWorker?.controller) {
        isAlone = true
        view.src = alone(at.href)
        return
      }
    } catch {}
    let title = ''
    try {
      title = view.contentDocument.title
    } catch {}
    view.dispatchEvent(Object.assign(new Event('page-title-updated'), { title }))
  })
  // app.js loads after this file, so wait until it is listening.
  document.addEventListener('DOMContentLoaded', () => view.dispatchEvent(new Event('dom-ready')))

  // ---------- calls the browser handles by itself ----------
  function pickFiles() {
    return new Promise(done => {
      const pick = Object.assign(document.createElement('input'), { type: 'file', multiple: true })
      pick.addEventListener('cancel', () => done([]))
      pick.addEventListener('change', async () => {
        const names = []
        for (const file of pick.files) {
          try {
            if (file.size > 50e6) throw new Error('That file is too big. 50 MB is the most I can take.')
            names.push(await call('give-file', file.name, new Uint8Array(await file.arrayBuffer())))
          } catch (error) {
            alert(`${file.name}: ${error.message}`)
          }
        }
        done(names)
      })
      pick.click()
    })
  }
  window.desk = {
    isWeb: true,
    place: () => place,
    on: (name, run) => (listeners[name] = run),
    call: (name, ...args) => {
      if (name === 'add-files') return pickFiles()
      if (name === 'open-outside' && isAlone && args[0]?.startsWith(MADE)) return Promise.resolve(void window.open(new URL(alone(args[0]), location.href), '_blank'))
      if (name === 'open-outside') return Promise.resolve(void (/^https?:/.test(args[0]) && window.open(args[0], '_blank', 'noopener')))
      if (name === 'open-page') return call(name, ...args).then(page => ({ url: here(page.url) }))
      if (['window', 'open-folder'].includes(name)) return Promise.resolve()
      return call(name, ...args)
    },
  }
})()
