'use strict'
const $ = id => document.getElementById(id)
const call = window.desk.call
let NAME = ''
let NUDGE = ''

function el(tag, props = {}, ...kids) {
  const node = document.createElement(tag)
  for (const [key, value] of Object.entries(props)) {
    if (key === 'class') node.className = value
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value)
    else if (key in node && key !== 'list') node[key] = value
    else node.setAttribute(key, value)
  }
  node.append(...kids.flat().filter(kid => kid !== null && kid !== undefined && kid !== false))
  return node
}

// Small control icons, drawn here; the sticker icons are Codex's (art/i-*.png).
const LINES = {
  plus: '<path d="M12 3c1 5 3 7 8 8-5 1-7 3-8 8-1-5-3-7-8-8 5-1 7-3 8-8z" fill="currentColor"/>',
  send: '<path d="M12 19V6M6 11.5l6-6 6 6"/>', clip: '<path d="M19 11l-7.5 7.5a4.6 4.6 0 0 1-6.5-6.5L13 4a3 3 0 0 1 4.3 4.3l-8 8a1.4 1.4 0 0 1-2-2l7-7"/>',
  mic: '<rect x="8.5" y="2.5" width="7" height="12" rx="3.5"/><path d="M5 11.5a7 7 0 0 0 14 0M12 18.5V22"/>',
  back: '<path d="M15 5l-7 7 7 7"/>', reload: '<path d="M19.5 12a7.5 7.5 0 1 1-2.3-5.4M19.5 3.5v4h-4"/>',
  phone: '<rect x="7" y="2.5" width="10" height="19" rx="3"/><path d="M11 18.5h2"/>', wide: '<path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/>',
  world: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18z"/>', sound: '<path d="M4 9.5v5h3.5l5 4v-13l-5 4z"/><path d="M16 9a4.2 4.2 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>', quiet: '<path d="M4 9.5v5h3.5l5 4v-13l-5 4zM16.5 9.5l5 5M21.5 9.5l-5 5"/>',
  pencil: '<path d="M4.5 19.5l1-4.2L16 4.8a2.1 2.1 0 0 1 3 3L8.6 18.4z"/><path d="M14 7l3 3"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  min: '<path d="M6 13h12"/>', max: '<rect x="6" y="6" width="12" height="12" rx="3.5"/>', check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  heart: '<path d="M12 20C5 15 3 11.5 3 8.5 3 4 9 2.5 12 7c3-4.5 9-3 9 1.5 0 3-2 6.5-9 11.5z" fill="currentColor" stroke="none"/>',
  star: '<path d="M12 2.5l2.8 6 6.7.8-5 4.5 1.4 6.6L12 17l-5.9 3.4 1.4-6.6-5-4.5 6.7-.8z" fill="currentColor" stroke="none"/>',
  finger: '<path d="M9 13V4.5a1.8 1.8 0 0 1 3.6 0V11l5 1.2a2.6 2.6 0 0 1 2 2.9l-.7 4.4a2 2 0 0 1-2 1.7h-5.5a3 3 0 0 1-2.4-1.2L5 15.5c-1-1.5 1-3 2.3-1.9z" fill="#fff"/>',
}
function line(name) {
  const box = document.createElement('span')
  box.className = 'ln'
  box.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${LINES[name]}</svg>`
  return box
}
const sticker = name => el('img', { class: 'st', src: `art/i-${name}.png`, alt: '' })
for (const spot of document.querySelectorAll('[data-line]')) spot.prepend(line(spot.dataset.line))
for (const spot of document.querySelectorAll('[data-sticker]')) spot.prepend(sticker(spot.dataset.sticker))

const FRAMES = { hello: ['hello', 'hello-blink', 'hello-wave'], working: ['working', 'working-2'], done: ['done', 'done-2'], painting: ['painting'], run: ['run', 'run-2'] }
const berry = mood => el('span', { class: `berry ${mood}`, role: 'img', 'aria-label': 'Lumi the bunny' }, FRAMES[mood].map(name => el('img', { src: `art/${name}.png`, alt: '' })))

const nudge = () => el('div', { class: 'nudge' }, sticker('letter'), NUDGE, sticker('heart'))

const IDEAS = [
  ['website', 'A website', 'Make me a cute website about '],
  ['game', 'A little game', 'Make me a cute little game where '],
  ['track', 'Track', 'Make me something for track that '],
  ['gym', 'Gymnastics', 'Make me something for gymnastics that '],
  ['trail', 'Cross country', 'Make me something for cross country that '],
  ['picture', 'A picture', 'Make me a picture of '],
  ['surprise', 'Surprise me', 'Surprise me! Make something small, cute and fun that I can play with right away.'],
]
const QUICK = [
  ['bow', 'Make it cuter', 'Make it cuter.'],
  ['fix', 'Something broke', "Something isn't working. Please find it and fix it. What I see is: "],
  ['blank', 'Go back', 'I liked it better before. Go back to the last version.'],
  ['explain', 'Explain it', 'Explain what you just did in really simple words.'],
]
const CHEERS = [
  [0, "I'm on it!"], [20, 'Off to a great start!'], [60, 'Building your idea. It takes a couple of minutes, kind of like a good warm-up.'],
  [150, "Finding my pace. The good stuff's coming!"], [300, "This one's a distance run! Grab some water, I've got it."], [600, 'Still running, not stuck. You can press Stop any time.'],
]

// ---------- state ----------
let chats = []
let current = null
let hasClaude = true
let base = ''
let files = []
const live = new Map()
const state = id => {
  if (!live.has(id)) live.set(id, { isBusy: false, steps: [], did: [], asks: new Map(), now: '', typing: '' })
  return live.get(id)
}

const KINDS = [['game', /game|play|quiz/i], ['track', /track|race|sprint|relay/i], ['gym', /gym|beam|vault|tumbl|routine/i], ['trail', /cross.?country|trail|\brun/i], ['picture', /picture|paint|draw|photo|art\b/i], ['website', /website|page|shop|blog/i], ['surprise', /surprise|birthday|gift|card/i]]
const iconFor = title => KINDS.find(([, words]) => words.test(title))?.[0] ?? 'berry'

let naming
function nameChat(chat) {
  naming = chat.id
  const box = el('input', { class: 'namer', maxLength: 60, 'aria-label': 'New name for this chat' })
  box.value = chat.title
  const finish = async isKept => {
    if (naming !== chat.id) return
    naming = undefined
    const name = box.value.trim()
    if (isKept && name && name !== chat.title) chats = await call('rename-chat', chat.id, name).catch(() => chats)
    drawChats()
  }
  box.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.isComposing) finish(true)
    if (event.key === 'Escape') finish(false)
  })
  box.addEventListener('blur', () => finish(true))
  $('chats').querySelector(`[data-chat="${chat.id}"]`)?.replaceChildren(box)
  box.focus()
  box.select()
}
function drawChats() {
  // Don't redraw the list under a name she is typing.
  if (naming) return
  $('chats').replaceChildren(...(chats.length ? chats.map(chat => el('div', { 'data-chat': chat.id,  class: `chat${chat.id === current ? ' on' : ''}` },
    el('button', { onclick: () => openChat(chat.id), title: chat.title }, chat.isBusy ? el('img', { class: 'st jogging', src: 'art/run.png', alt: 'Working' }) : sticker(iconFor(chat.title)), chat.title),
    el('button', { class: 'pen', title: 'Rename', 'aria-label': `Rename ${chat.title}`, onclick: () => nameChat(chat) }, line('pencil')),
    el('button', {
      class: 'bye', title: 'Remove from this list', 'aria-label': `Remove ${chat.title} from this list`,
      onclick: async () => {
        if (!confirm(`Remove "${chat.title}" from the list? Anything we made stays in All my files.`)) return
        chats = await call('forget-chat', chat.id)
        live.delete(chat.id)
        if (chat.id === current) goHome()
        drawChats()
      },
    }, line('close')))) : [el('div', { class: 'none' }, 'Nothing yet. Your first one is going to be so cute!')]))
}

const markdown = text => {
  const box = el('div', { class: 'bub' })
  // The upgraded idea gets a card of its own.
  const plan = text.match(/^\W*Here's my plan:\s*([\s\S]+?)(?:\n\n([\s\S]*))?$/)
  if (plan) {
    const card = markdown(plan[1])
    card.className = 'plan'
    card.prepend(el('h3', {}, sticker('explain'), "Here's my plan"))
    box.append(card)
    if (plan[2]?.trim()) box.append(...markdown(plan[2]).childNodes)
    return box
  }
  box.innerHTML = DOMPurify.sanitize(marked.parse(text, { breaks: true }), { FORBID_TAGS: ['img', 'style', 'form', 'input', 'iframe'], FORBID_ATTR: ['style'] })
  for (const link of box.querySelectorAll('a')) {
    link.addEventListener('click', event => {
      event.preventDefault()
      if (/^https?:/.test(link.href)) showPreview(link.href)
    })
  }
  return box
}
const face = () => el('img', { class: 'face', src: 'art/face.png', alt: 'Lumi' })
const localUrl = path => base + path.split(/[\\/]/).map(encodeURIComponent).join('/')
async function openPage(path) {
  try {
    showPreview((await call('open-page', path)).url)
  } catch {
    addRow({ who: 'oops', text: "I can't find that one any more. It may have been moved or renamed." })
  }
}

// Which side this window is: the web page or the laptop.
const SIDE = document.querySelector('meta[name=lumi-version]') ? 'web' : 'laptop'
const FROM = { web: 'the web page', laptop: 'the laptop' }
function rowNode(row) {
  if (row.who === 'her') return el('div', { class: 'row her' }, el('div', { class: 'bub' }, row.from && row.from !== SIDE && el('small', { class: 'from' }, `From ${FROM[row.from]}`), row.text))
  if (row.who === 'berry') return el('div', { class: 'row' }, face(), markdown(row.text))
  if (row.who === 'picture') {
    return el('div', { class: 'row' }, face(), el('button', { class: 'pic', title: 'See it bigger', onclick: () => openPage(row.path) }, el('img', { src: localUrl(row.path), alt: 'A picture Lumi made', onload: stick })))
  }
  if (row.who === 'open') {
    return el('div', { class: 'row' }, face(), el('button', { class: 'openit', onclick: () => openPage(row.path) }, sticker('surprise'), el('div', {}, el('b', {}, 'Open it!'), el('small', {}, 'Tap to see and play with what we made'))))
  }
  return el('div', { class: 'row oops' }, face(), el('div', { class: 'bub' }, row.text, row.detail && el('details', {}, el('summary', {}, 'Details for a helper'), row.detail)))
}

let isStuck = true
$('scroll').addEventListener('scroll', () => {
  const { scrollTop, scrollHeight, clientHeight } = $('scroll')
  isStuck = scrollHeight - scrollTop - clientHeight < 90
})
function stick() {
  if (isStuck && current) $('scroll').scrollTop = $('scroll').scrollHeight
}
function addRow(row) {
  if (row.who === 'berry') $('typing')?.remove()
  $('rows').append(rowNode(row))
  stick()
}

let isDrawing = false
function drawTyping() {
  if (isDrawing) return
  isDrawing = true
  requestAnimationFrame(() => {
    isDrawing = false
    const { typing } = state(current)
    if (!typing) return
    let node = $('typing')
    if (!node) $('rows').append((node = el('div', { class: 'row', id: 'typing' }, face(), el('div'))))
    node.lastChild.replaceWith(markdown(typing))
    stick()
  })
}

// ---------- progress ----------
const clock = seconds => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
const elapsed = now => Math.max(0, Math.floor((Date.now() - (now.startedAt ?? Date.now())) / 1000))
const cheer = seconds => CHEERS.filter(([from]) => seconds >= from).pop()[1]

function drawDock() {
  const now = current ? state(current) : null
  const parts = []
  if (now) for (const ask of now.asks.values()) parts.push(ask)
  if (now?.isBusy) {
    const done = now.steps.filter(step => step.status === 'completed').length
    const known = now.steps.length > 0
    const share = known ? Math.max(6, Math.round(((done + (done < now.steps.length ? 0.4 : 0)) / now.steps.length) * 100)) : 0
    const mood = now.isPainting ? 'painting' : 'working'
    // Kept between updates, so the running and typing never jump.
    let card = $('work')
    if (!card || card.dataset.mood !== mood || card.dataset.known !== String(known)) {
      card = el('div', { class: 'work', id: 'work' }, berry(mood), el('div', { class: 'info' },
        el('div', { class: 'top' }, el('b', { id: 'now', role: 'status' }), el('span', { class: 'time', id: 'time' })),
        el('div', { class: 'cheer', id: 'cheer' }),
        el('div', { class: `runner${known ? '' : ' guess'}` }, berry('run')),
        el('div', { class: `track${known ? '' : ' guess'}`, role: 'progressbar', 'aria-label': 'How far along' }, el('i')),
        el('ul', { class: 'steps', id: 'steps' }), el('div', { class: 'did', id: 'did' })),
      el('button', { id: 'stop', onclick: () => call('stop', current) }, 'Stop'))
      card.dataset.mood = mood
      card.dataset.known = String(known)
    }
    parts.push(card)
    if (parts.length !== $('dock').children.length || parts.some((part, i) => $('dock').children[i] !== part)) $('dock').replaceChildren(...parts)
    if (known) {
      card.querySelector('.track i').style.width = `${share}%`
      card.querySelector('.runner .berry').style.left = `${share}%`
    }
    $('now').textContent = now.asks.size ? 'Waiting for your answer' : (now.isPainting ? now.now : now.line || now.now) || 'Thinking about your idea'
    const thought = now.asks.size ? 'Take your time!' : now.thought || cheer(elapsed(now))
    if ($('cheer').textContent !== thought) {
      $('cheer').textContent = thought
      $('cheer').classList.toggle('thought', Boolean(now.thought))
      $('cheer').getAnimations().forEach(one => (one.cancel(), one.play()))
    }
    const list = JSON.stringify(now.steps)
    if ($('steps').dataset.list !== list) {
      $('steps').dataset.list = list
      $('steps').replaceChildren(...now.steps.map(step => el('li', { class: step.status }, sticker({ completed: 'heart', in_progress: 'star', pending: 'blank' }[step.status]), step.text)))
      $('steps').querySelector('.in_progress')?.scrollIntoView({ block: 'nearest' })
    }
    const did = now.did.join('|')
    if ($('did').dataset.did !== did) {
      $('did').dataset.did = did
      $('did').replaceChildren(...now.did.map(words => el('span', {}, line('check'), words)))
    }
    tick()
  } else {
    $('dock').replaceChildren(...parts)
  }
  const canQuick = now && !now.isBusy && $('rows').children.length > 1
  const page = chats.find(chat => chat.id === current)?.page
  $('quick').replaceChildren(...(canQuick ? [
    page && el('button', { type: 'button', class: 'tint0', onclick: () => openPage(page) }, sticker('website'), 'Show me'),
    ...QUICK.map(([icon, label, text], i) => el('button', { type: 'button', class: `tint${(i + 1) % 6}`, onclick: () => fill(text) }, sticker(icon), label)),
  ].filter(Boolean) : []))
  $('send').disabled = Boolean(now?.asks.size)
  stick()
}
function tick() {
  if (!current || !$('time')) return
  const seconds = elapsed(state(current))
  $('time').textContent = clock(seconds)
  if (!state(current).thought && !state(current).asks.size && $('cheer').textContent !== cheer(seconds)) $('cheer').textContent = cheer(seconds)
}
setInterval(tick, 1000)

// ---------- questions ----------
function askCard(id, ask) {
  const reply = data => call('answer', ask.ask, data)
  if (!ask.questions) {
    return el('div', { class: 'ask' }, el('h3', {}, ask.title), el('div', {}, ask.about),
      ask.detail && el('details', {}, el('summary', {}, 'Show me exactly'), el('pre', {}, ask.detail)),
      el('div', { class: 'do' }, el('button', { class: 'big', onclick: () => reply({ yes: true }) }, 'Yes, go ahead'), el('button', { class: 'soft', onclick: () => reply({ yes: false }) }, 'No thanks')))
  }
  const answers = {}
  const isOne = ask.questions.length === 1 && !ask.questions[0].multiSelect
  const finish = () => reply({ answers })
  const card = el('div', { class: 'ask' })
  for (const one of ask.questions) {
    const chosen = new Set()
    const other = el('input', { placeholder: 'Or type your own answer...', 'aria-label': `Your own answer to: ${one.question}` })
    const note = () => (answers[one.question] = [...chosen, other.value.trim()].filter(Boolean).join(', '))
    const picks = one.options.map(option => el('button', {
      class: 'pick', onclick: () => {
        if (!one.multiSelect) chosen.clear()
        if (!chosen.delete(option.label)) chosen.add(option.label)
        picks.forEach((pick, i) => pick.classList.toggle('on', chosen.has(one.options[i].label)))
        note()
        if (isOne) finish()
      },
    }, option.label, option.description && el('small', {}, option.description)))
    other.addEventListener('input', note)
    other.addEventListener('keydown', event => event.key === 'Enter' && other.value.trim() && isOne && finish())
    card.append(el('h3', {}, one.question), ...picks, other)
  }
  card.append(el('div', { class: 'do' }, el('button', { class: 'big', onclick: finish }, 'Done!'), el('button', { class: 'soft', onclick: () => reply({}) }, 'You choose for me')))
  return card
}

// ---------- confetti ----------
function party() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const bits = ['heart', 'star', 'berry', 'bow']
  for (let i = 0; i < 34; i++) {
    const bit = el('i', { onanimationend: event => event.target.remove() }, sticker(bits[i % bits.length]))
    bit.style.left = `${Math.random() * 100}%`
    bit.style.animationDelay = `${Math.random() * 0.9}s`
    bit.style.setProperty('--x', `${Math.random() * 160 - 80}px`)
    bit.style.setProperty('--r', `${Math.random() * 720 - 360}deg`)
    $('party').append(bit)
  }
}

// ---------- getting around ----------
function goHome() {
  current = null
  $('rows').replaceChildren()
  $('home').hidden = false
  $('home').replaceChildren(
    el('div', { class: 'hero' }, el('div', { class: 'hey' }, berry('hello'), el('h1', {}, `Hi ${NAME}!`), el('p', {}, "I'm Lumi. Tell me an idea and I'll make it for you."), nudge()), reel(fill)),
    el('h2', { class: 'starts' }, 'Start with something'),
    el('div', { class: 'ideas' }, IDEAS.map(([icon, label, text], i) => el('button', { type: 'button', class: `tint${i % 6}`, style: `--i:${i}`, onclick: () => fill(text) }, sticker(icon), label))),
  )
  if (!hasClaude) addRow({ who: 'oops', text: "I can't find Claude Code on this computer. It needs to be installed before I can make things." })
  $('scroll').scrollTop = 0
  drawChats()
  drawDock()
  $('text').focus()
}

async function openChat(id, isBack = false) {
  const chat = await call('open-chat', id)
  if (!chat) return goHome()
  current = id
  const now = state(id)
  Object.assign(now, { isBusy: chat.isBusy, steps: chat.steps, startedAt: chat.startedAt ?? now.startedAt })
  now.asks = new Map((chat.asks ?? []).map(ask => [ask.ask, now.asks.get(ask.ask) ?? askCard(id, ask)]))
  $('home').hidden = true
  $('home').replaceChildren()
  $('rows').replaceChildren(...chat.rows.map(rowNode))
  isStuck = true
  drawChats()
  drawDock()
  if (now.typing) drawTyping()
  const page = chats.find(one => one.id === id)?.page
  // Coming back after a lost connection keeps the preview as it was.
  if (page && !(isBack && $('preview').classList.contains('open'))) openPage(page)
  $('text').focus()
}

function fill(text) {
  const box = $('text')
  box.value = box.value.trim() ? `${box.value.trimEnd()} ${text}` : text
  grow()
  box.focus()
  box.setSelectionRange(box.value.length, box.value.length)
}
function grow() {
  $('text').style.height = 'auto'
  $('text').style.height = `${$('text').scrollHeight}px`
}
$('text').addEventListener('input', grow)
$('text').addEventListener('keydown', event => {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault()
    $('box').requestSubmit()
  }
})
$('box').addEventListener('submit', async event => {
  event.preventDefault()
  const typed = $('text').value.trim()
  if ((!typed && !files.length) || $('send').disabled) return
  const text = files.length ? `${typed || 'Here are some files.'}\n\n(I added: ${files.join(', ')})` : typed
  play('send')
  $('text').value = ''
  files = []
  drawFiles()
  grow()
  isStuck = true
  const wasHome = !current
  const id = await call('say', current, text)
  if (wasHome) await openChat(id)
})
const drawFiles = () => $('files').replaceChildren(...files.map(file => el('button', { type: 'button', title: 'Take it off', onclick: () => {
  files = files.filter(one => one !== file)
  drawFiles()
} }, file.split('/').pop(), line('close'))))
$('add').addEventListener('click', async () => {
  files = [...files, ...(await call('add-files'))]
  drawFiles()
})
// ---------- sounds, made and checked by ear by Codex ----------
const VOLUME = { tap: 0.35, send: 0.5, step: 0.45, ask: 0.55, done: 0.6, page: 0.4 }
let isQuiet = localStorage.getItem('quiet') === 'yes'
function play(name) {
  if (isQuiet) return
  const sound = new Audio(`sounds/${name}.wav`)
  sound.volume = VOLUME[name]
  sound.play().catch(() => {})
}
function drawQuiet() {
  $('quiet').replaceChildren(line(isQuiet ? 'quiet' : 'sound'))
  $('quiet').title = isQuiet ? 'Turn sounds on' : 'Turn sounds off'
  $('quiet').setAttribute('aria-label', $('quiet').title)
}
$('quiet').addEventListener('click', () => {
  isQuiet = !isQuiet
  localStorage.setItem('quiet', isQuiet ? 'yes' : 'no')
  drawQuiet()
})
drawQuiet()
document.addEventListener('click', event => {
  const button = event.target.closest('button')
  if (button && !button.closest('.foot, #bar') && button.id !== 'send') play('tap')
})

// ---------- talking ----------
let recorder
const HINT = $('text').placeholder
function hush(words) {
  $('text').placeholder = words
  setTimeout(() => ($('text').placeholder = HINT), 5000)
}
// The speech engine wants plain 16 kHz mono sound.
async function toSpeech(blob) {
  const bytes = await blob.arrayBuffer()
  const sound = await new OfflineAudioContext(1, 1, 16000).decodeAudioData(bytes)
  const mix = new OfflineAudioContext(1, Math.max(1, sound.length), 16000)
  const source = mix.createBufferSource()
  source.buffer = sound
  source.connect(mix.destination)
  source.start()
  return new Uint8Array((await mix.startRendering()).getChannelData(0).buffer)
}
$('mic').addEventListener('click', async () => {
  if (recorder) return recorder.state === 'recording' && recorder.stop()
  call('warm-ear')
  let sound
  try {
    sound = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
  } catch {
    return hush("I can't hear a microphone. Is one plugged in?")
  }
  const parts = []
  recorder = new MediaRecorder(sound, { mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: 96000 })
  recorder.ondataavailable = event => parts.push(event.data)
  const ears = new AudioContext()
  const meter = ears.createAnalyser()
  meter.fftSize = 512
  ears.createMediaStreamSource(sound).connect(meter)
  const wave = new Uint8Array(meter.fftSize)
  const pulse = () => {
    if (recorder?.state !== 'recording') return
    meter.getByteTimeDomainData(wave)
    $('mic').style.setProperty('--loud', Math.min(1, Math.max(...wave.map(v => Math.abs(v - 128))) / 50).toFixed(2))
    requestAnimationFrame(pulse)
  }
  recorder.onstop = async () => {
    sound.getTracks().forEach(track => track.stop())
    ears.close()
    $('box').className = 'writing'
    $('text').placeholder = 'Writing down what you said...'
    const said = await toSpeech(new Blob(parts)).then(bytes => call('hear', bytes)).catch(() => ({ error: 'off' }))
    recorder = undefined
    $('box').className = ''
    $('text').placeholder = HINT
    if (said.text?.trim()) fill(`${$('text').value.trim()} ${said.text.trim()}`.trim())
    else hush(said.error ? "My ears aren't working right now. You can still type!" : "I didn't catch that. Try once more?")
  }
  recorder.start()
  $('box').className = 'hearing'
  $('text').placeholder = "I'm listening! Tap the mic when you're done."
  pulse()
})

$('new').addEventListener('click', goHome)
$('how').addEventListener('click', () => tour())
$('folder').addEventListener('click', () => call('open-folder'))
for (const button of document.querySelectorAll('[data-window]')) button.addEventListener('click', () => call('window', button.dataset.window))

// ---------- preview ----------
const view = $('view')
let isReady = false
let wanted
view.addEventListener('dom-ready', () => {
  isReady = true
  if (wanted) {
    const url = wanted
    wanted = undefined
    view.loadURL(url).catch(() => {})
  }
})
view.addEventListener('page-title-updated', event => ($('where').textContent = event.title || 'Preview'))
function showPreview(url) {
  $('preview').classList.add('open')
  if (!isReady) wanted = url
  else if (view.getURL() === url) view.reload()
  else view.loadURL(url).catch(() => {})
}
const VIEW = {
  back: () => view.canGoBack() && view.goBack(),
  reload: () => view.reload(),
  phone: button => button.classList.toggle('on', $('stage').classList.toggle('phone')),
  wide: button => button.classList.toggle('on', $('preview').classList.toggle('wide')),
  outside: () => call('open-outside', view.getURL()),
  close: () => $('preview').classList.remove('open', 'wide'),
}
for (const button of document.querySelectorAll('[data-view]')) button.addEventListener('click', () => VIEW[button.dataset.view](button))
window.desk.on('preview', ({ url, isReload, isClosed }) => {
  if (isClosed) {
    if (isReady) view.loadURL('about:blank').catch(() => {})
    $('preview').classList.remove('open', 'wide')
  } else if (url) showPreview(url)
  else if (isReload && isReady && view.getURL() !== 'about:blank') view.reload()
})

window.desk.on('only', isOnly => document.body.classList.toggle('only', isOnly))

// ---------- news from Claude ----------
window.desk.on('chats', news => {
  chats = news
  drawChats()
  if (current && !state(current).isBusy) drawDock()
})
window.desk.on('chat', ({ id, kind, ...news }) => {
  const now = state(id)
  const isHere = id === current
  if (kind === 'row') {
    if (news.row.who === 'berry') now.typing = ''
    if (isHere) addRow(news.row)
    return
  }
  if (kind === 'typing') {
    now.typing = news.isNew ? '' : now.typing + news.text
    if (isHere) drawTyping()
    return
  }
  if (kind === 'busy') Object.assign(now, { isBusy: true, startedAt: news.startedAt, steps: [], did: [], now: '', line: '', thought: '', isPainting: false })
  if (kind === 'steps') {
    const count = steps => steps.filter(step => step.status === 'completed').length
    if (isHere && count(news.steps) > count(now.steps) && news.isMine !== false) play('step')
    now.steps = news.steps
  }
  if (kind === 'now') Object.assign(now, { now: news.words, isPainting: Boolean(news.isPainting) })
  if (kind === 'line') Object.assign(now, { line: news.words, thought: news.thought ?? now.thought })
  if (kind === 'did') {
    if (now.did[now.did.length - 1] !== news.words) now.did = [...now.did, news.words].slice(-3)
    if (now.now === news.words) Object.assign(now, { now: 'Thinking about what comes next', isPainting: false })
  }
  if (kind === 'ask' && news.isMine !== false) play('ask')
  if (kind === 'ask') now.asks.set(news.ask, askCard(id, news))
  if (kind === 'asked') now.asks.delete(news.ask)
  if (kind === 'done') {
    Object.assign(now, { isBusy: false, typing: '' })
    now.asks.clear()
    if (news.mood === 'done' && news.isMine !== false) play('done')
    if (isHere) {
      $('typing')?.remove()
      if (news.mood === 'done' && $('rows').lastChild?.querySelector('.openit')) party()
      if (news.mood === 'stopped') addRow({ who: 'berry', text: news.by && news.by !== SIDE ? `Someone pressed Stop on ${FROM[news.by]}, so I stopped. What should we do instead?` : 'Okay, I stopped. What should we do instead?' })
    }
  }
  if (isHere) drawDock()
})

// ---------- first-time tour ----------
function film() {
  const box = el('div', { class: 'film', 'aria-label': 'A little film: press New creation, type your idea, press the arrow, then see it appear' })
  box.innerHTML = '<div class="side"><b>New creation</b></div><div class="words"><span>make a race countdown</span><u></u></div><div class="prog"><span>Lumi is making it</span><div class="track"><i></i></div></div><div class="show"></div><div class="dot"></div>'
  box.querySelector('u').append(line('send'))
  box.querySelector('.dot').append(line('finger'))
  box.querySelector('.prog').prepend(berry('working'))
  box.querySelector('.show').append(el('b', {}, el('small', {}, 'Race day in'), '12 days'), berry('run'))
  return box
}
function tour() {
  const close = async text => {
    $('tour').hidden = true
    $('tour').replaceChildren()
    call('seen-tutorial')
    goHome()
    if (text) fill(text)
  }
  const pages = [
    () => [berry('hello'), el('h1', {}, `Hi ${NAME}! I'm Lumi.`), el('p', {}, "You tell me an idea. I make it for real, and you don't need to know any code."), el('small', {}, "I'm Claude Opus 5.6 in a bunny suit.")],
    () => [el('h1', {}, 'What can we make?'), el('p', {}, 'Pretty much anything. Tap Try it to use an idea, or dream up your own.'), reel(close)],
    () => [el('h1', {}, 'How to start'), el('p', {}, 'Press ', el('b', {}, 'New creation'), ', say your idea, then press the purple arrow. It shows up right beside our chat.'), film()],
    () => [el('img', { class: 'stick', src: 'art/medal.png', alt: '' }), el('h1', {}, "You're ready!"),
      el('div', { class: 'tips' },
        el('div', {}, sticker('letter'), "Messy words are fine. I'll figure out what you mean."), el('div', {}, sticker('track'), 'Making things takes a few minutes. You can watch every step.'),
        el('div', {}, sticker('bow'), "Don't love it? Just say \"make it cuter\" or \"make it blue\"."), el('div', {}, sticker('heart'), "You can always go back, so you can't mess it up."))],
  ]
  let at = 0
  let isBack = false
  const draw = () => {
    const isLast = at === pages.length - 1
    $('tour').replaceChildren(el('div', { class: 'card' }, el('div', { class: `page${at ? '' : ' hi'}${isBack ? ' back' : ''}` }, pages[at]()), el('div', { class: 'foot' },
      at ? el('button', { class: 'soft', onclick: () => go(-1) }, 'Back') : el('button', { class: 'soft', onclick: () => close() }, 'Skip'),
      el('div', { class: 'dots' }, pages.map((_, i) => el('i', { class: i === at ? 'on' : '' }))),
      el('button', { class: 'big', id: 'next', onclick: () => (isLast ? (close(), party()) : go(1)) }, isLast ? "Let's go!" : 'Next'))))
    $('next').focus()
  }
  const go = by => {
    at += by
    isBack = by < 0
    play('page')
    draw()
  }
  $('tour').hidden = false
  draw()
}

// ---------- begin ----------
for (let i = 0; i < 16; i++) {
  const bit = el('i', {}, line(['heart', 'plus', 'star'][i % 3]))
  bit.style.cssText = `left:${(i * 37) % 100}%;top:${(i * 53) % 100}%;font-size:${16 + (i % 5) * 8}px;animation-duration:${9 + (i % 6) * 2}s`
  $('sky').append(bit)
}
call('start').then(first => {
  ;({ chats, hasClaude, base, name: NAME, nudge: NUDGE } = first)
  goHome()
  if (!first.seenTutorial) tour()
  comeBack(window.desk.place?.())
})
// Around an update of the web page: remember the open chat and what she was typing, then put it all back.
window.keepPlace = () => ({ chat: current, draft: $('text').value, files })
async function comeBack(place) {
  if (!place) return
  if (chats.some(one => one.id === place.chat)) await openChat(place.chat)
  if (place.files?.length) files = place.files
  drawFiles()
  if (place.draft) fill(place.draft)
}
// After the web page finds the laptop again: catch up on what was missed.
window.catchUp = async () => {
  ;({ chats } = await call('start'))
  drawChats()
  if (current) {
    live.delete(current)
    openChat(current, true)
  }
}
