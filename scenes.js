// Eight little moving scenes of what she could make. app.js supplies el, berry, line and sticker.
const FLOWER = color => `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 22v16" stroke="#58c08a" stroke-width="3" stroke-linecap="round"/><g fill="${color}" stroke="#2a0f3d" stroke-width="1.5">${[0, 72, 144, 216, 288].map(turn => `<ellipse cx="20" cy="9" rx="5.5" ry="7" transform="rotate(${turn} 20 16)"/>`).join('')}</g><circle cx="20" cy="16" r="4.5" fill="#ffd970" stroke="#2a0f3d" stroke-width="1.5"/></svg>`
const drawn = (name, html) => {
  const box = el('div', { class: name })
  box.innerHTML = html
  return box
}
const actor = (mood, name) => el('div', { class: `actor ${name}` }, FRAMES[mood] ? berry(mood) : el('img', { src: `art/${mood}.png`, alt: '' }))
const ticks = items => el('ul', {}, items.map((item, i) => el('li', { style: `--i:${i}` }, el('span', { class: 'tick' }, line('check')), item)))

const SCENES = [
  { bg: 'track', text: 'Make a race day countdown with a good luck note', play: () => [
    el('div', { class: 'speed' }, el('i'), el('i'), el('i')), actor('run', 'runs'),
    el('div', { class: 'glass count' }, el('small', {}, 'Race day in'), drawn('digits', ['12', '08', '45'].map((n, i) => `<b><span>${n}</span><em>${['days', 'hours', 'mins'][i]}</em></b>`).join('')), el('p', {}, sticker('heart'), 'You were made for this!')),
  ] },
  { bg: 'shop', text: 'Make a cute website for a little flower shop', play: () => [
    actor('hello', 'stands'),
    el('div', { class: 'glass site' }, el('div', { class: 'chrome' }, el('i'), el('i'), el('i'), el('span', {}, 'moonpetal flowers')), el('h4', {}, 'Fresh blooms, every day'), el('div', { class: 'blooms' }, ['#c58bff', '#ff8fd0', '#9aa2ff'].map((color, i) => el('div', { style: `--i:${i}` }, drawn('bloom', FLOWER(color)), el('u')))), el('div', { class: 'tap' }, line('finger')), el('div', { class: 'love' }, sticker('heart'))),
  ] },
  { bg: 'gym', text: 'Make a planner for my gymnastics routines', play: () => [
    actor('gym', 'flips'), actor('medal', 'lands'),
    el('div', { class: 'glass list plan-card' }, el('h4', {}, 'Beam routine'), ticks(['Mount', 'Cartwheel', 'Split leap', 'Dismount'])),
  ] },
  { bg: 'game', text: 'Make a game where a bunny catches strawberries', play: () => [
    [12, 34, 55, 76].map((x, i) => el('div', { class: 'drop', style: `left:${x}%;--i:${i}` }, sticker('berry'))), actor('run', 'catches'),
    drawn('glass score', '<small>Score</small><b></b>'), [0, 1, 2, 3].map(i => el('div', { class: 'plus', style: `--i:${i};left:${[14, 36, 57, 78][i]}%` }, '+10')),
  ] },
  { bg: 'trail', text: 'Make a running log for my cross country runs', play: () => [
    el('div', { class: 'speed' }, el('i'), el('i'), el('i')), actor('run', 'runs far'),
    drawn('glass map', '<h4>Forest loop</h4><svg viewBox="0 0 200 80"><path class="way" d="M8 66C30 20 48 70 70 44S96 6 122 26s22 48 44 30 10-34 26-40"/><path class="ran" pathLength="100" d="M8 66C30 20 48 70 70 44S96 6 122 26s22 48 44 30 10-34 26-40"/></svg><div class="facts"><b class="miles"></b><span>miles</span></div>'),
  ] },
  { bg: 'party', text: 'Make a pop-up birthday card with confetti', play: () => [
    drawn('popup', '<div class="inside"><img src="art/i-surprise.png" alt=""><b>Happy birthday!</b></div><div class="cover"><img src="art/i-bow.png" alt=""></div>'), actor('done', 'cheers'),
    Array.from({ length: 22 }, (_, i) => el('i', { class: 'bit', style: `--x:${((i * 47) % 100) - 50}cqw;--y:${-14 - ((i * 29) % 34)}cqh;--h:${[285, 320, 45, 265][i % 4]};--i:${i % 5}` })),
  ] },
  { bg: 'room', text: 'Make an app that tracks my daily habits', play: () => [
    actor('working', 'types'), el('div', { class: 'phone' }, el('h4', {}, 'Today'), ticks(['Drink water', 'Stretch', 'Read a page', 'Sleep early']), el('div', { class: 'full' }, el('i'))),
  ] },
  { bg: 'room', text: 'Make a dreamy painting of a moonlit lake', play: () => [
    el('div', { class: 'canvas' }, el('img', { src: 'art/bg-dream.jpg', alt: '' })), actor('painting', 'paints'), [0, 1, 2].map(i => el('div', { class: 'glint', style: `--i:${i}` }, line('plus'))),
  ] },
]
const SCENE_MS = 6000

function scene(show) {
  return el('div', { class: `scene in-${show.bg}` }, el('img', { class: 'bg', src: `art/bg-${show.bg}.jpg`, alt: '' }), show.play())
}

function reel(onPick) {
  const dots = SCENES.map((show, i) => el('button', { type: 'button', 'aria-label': `See: ${show.text}`, onclick: () => go(i) }, el('i')))
  const words = el('span')
  const stage = el('div', { class: 'show', 'aria-hidden': 'true' })
  const box = el('div', { class: 'reel' }, stage, el('div', { class: 'cap' },
    el('button', { type: 'button', class: 'ask', title: 'Use this idea', onclick: () => onPick(SCENES[at].text) }, el('span', {}, words, el('span', { class: 'caret' })), el('b', {}, 'Try it'))), el('div', { class: 'dots' }, dots))
  let at = -1
  let typing
  let timer
  function go(to) {
    at = to % SCENES.length
    const old = [...stage.children]
    stage.append(scene(SCENES[at]))
    setTimeout(() => old.forEach(one => one.remove()), 700)
    dots.forEach((dot, i) => dot.classList.toggle('on', i === at))
    clearInterval(typing)
    clearInterval(timer)
    let shown = 0
    words.textContent = ''
    typing = setInterval(() => {
      words.textContent = SCENES[at].text.slice(0, ++shown)
      if (shown >= SCENES[at].text.length) clearInterval(typing)
    }, 26)
    timer = setInterval(() => {
      if (!box.isConnected) {
        clearInterval(timer)
        clearInterval(typing)
      } else if (!document.hidden) go(at + 1)
    }, SCENE_MS)
  }
  requestAnimationFrame(() => go(0))
  return box
}
