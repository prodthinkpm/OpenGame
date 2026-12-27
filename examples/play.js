// Standalone runtime. Each archive loads just its own createGame() implementation.
const $ = (s) => document.querySelector(s),
  canvas = $('canvas'),
  c = canvas.getContext('2d'),
  mode = document.body.dataset.game,
  accent = getComputedStyle(document.body).getPropertyValue('--accent').trim(),
  guide = $('p').textContent,
  cover = new Image()
cover.src = 'cover.webp'
const input = new Set(),
  pressed = new Set(),
  pointers = new Map()
let playing = false,
  paused = false,
  step,
  score = 0,
  elapsed = 0,
  last = 0,
  click,
  hover,
  particles = [],
  message = '',
  until = 0
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
const rand = (n) => Math.floor(Math.random() * n)
const down = (...keys) => keys.some((k) => input.has(k) || pressed.has(k))
const tap = (...keys) => keys.some((k) => pressed.has(k))
function inside(p, x, y, w, h) {
  return !!p && p.x >= x && p.y >= y && p.x < x + w && p.y < y + h
}
const hit = (...box) => inside(click, ...box)
const held = (...box) => hit(...box) || [...pointers.values()].some((p) => inside(p, ...box))
function load(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') ?? fallback
  } catch {
    return fallback
  }
}
function save(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify(data))
  } catch {
    /* Private browsing can disable storage. */
  }
}
let audio,
  sound = load('arcade-audio', true)
function enableAudio() {
  if (!sound || !window.AudioContext) return
  audio ??= new AudioContext()
  if (audio.state === 'suspended') audio.resume()
}
function fx(freq = 530, to = 920, time = 0.12, type = 'sine') {
  if (!sound || !audio) return
  const t = audio.currentTime,
    osc = audio.createOscillator(),
    amp = audio.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, t)
  osc.frequency.exponentialRampToValueAtTime(to, t + time)
  amp.gain.setValueAtTime(0.055, t)
  amp.gain.exponentialRampToValueAtTime(0.0001, t + time)
  osc.connect(amp).connect(audio.destination)
  osc.start(t)
  osc.stop(t + time)
}
function showSound() {
  $('#sound').textContent = sound ? '♪' : '×♪'
  $('#sound').setAttribute('aria-pressed', String(sound))
}
showSound()
$('#sound').onclick = () => {
  sound = !sound
  save('arcade-audio', sound)
  showSound()
  enableAudio()
  fx()
}
$('#full').hidden = !document.fullscreenEnabled
$('#full').onclick = () =>
  document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
const collection = location.search === '?collection'
$('#back').hidden = !collection && !location.protocol.startsWith('http')
$('#back').onclick = () => {
  if (collection) location.href = '../index.html'
  else if (location.search === '?catalog' && document.referrer.startsWith(location.origin + '/'))
    history.back()
  else location.href = '../../../#/arcade'
}
const record = () => Number(load('best-' + mode, 0))
function menu(title, label, summary = guide) {
  playing = false
  $('section').hidden = false
  $('h1').textContent = title
  $('p').textContent = summary
  $('#start').textContent = label
  $('#best').textContent = '最佳成绩  ' + record() + '　 /　 Esc 暂停'
  $('#pause').hidden = true
  $('#restart').hidden = !paused
  $('#extra').hidden = true
  input.clear()
  pressed.clear()
  pointers.clear()
  hover = click = null
}
function start(option) {
  document.activeElement?.blur()
  enableAudio()
  if (!paused || option) {
    elapsed = score = until = 0
    particles = []
    step = createGame(option)
  }
  paused = false
  playing = true
  click = null
  last = performance.now()
  $('section').hidden = true
  $('#pause').hidden = false
  fx(300, 600)
}
function finish(win, detail = '') {
  const best = record()
  score = Math.round(score)
  save('best-' + mode, Math.max(best, score))
  fx(win ? 360 : 230, win ? 1450 : 55, 0.5, 'triangle')
  menu(
    win ? '挑战成功' : '挑战结束',
    '再玩一次',
    (detail || document.title) + '　·　' + score + ' 分' + (score > best ? '　新纪录！' : ''),
  )
}
function pause() {
  if (!playing) return
  paused = true
  menu('暂停中', '继续游戏')
}
$('#start').onclick = () => start()
$('#restart').onclick = () => start('reset')
$('#pause').onclick = pause
window.onblur = pause
document.onvisibilitychange = () => {
  if (document.hidden) pause()
}
window.onkeydown = (e) => {
  if (
    e.ctrlKey ||
    e.altKey ||
    e.metaKey ||
    e.repeat ||
    e.code === 'Tab' ||
    (e.code.startsWith('F') && e.code.length > 1)
  )
    return
  if (e.code === 'Escape') {
    if (playing) pause()
    else if (paused) start()
    return
  }
  if (
    (e.code === 'Space' || e.code === 'Enter') &&
    e.target.tagName === 'BUTTON' &&
    e.target.matches(':focus-visible')
  )
    return
  e.preventDefault()
  if (!playing) {
    if (e.code === 'Enter' || e.code === 'Space') start()
    return
  }
  input.add(e.code)
  pressed.add(e.code)
}
window.onkeyup = (e) => input.delete(e.code)
function coords(e) {
  const r = canvas.getBoundingClientRect()
  const u = (e.clientX - r.left) / r.width,
    v = (e.clientY - r.top) / r.height
  return r.width > r.height ? { x: u * 1280, y: v * 720 } : { x: v * 1280, y: (1 - u) * 720 }
}
canvas.onpointerdown = (e) => {
  if (!playing || e.button !== 0) return
  canvas.setPointerCapture(e.pointerId)
  click = hover = coords(e)
  pointers.set(e.pointerId, click)
}
canvas.onpointermove = (e) => {
  hover = coords(e)
  if (pointers.has(e.pointerId)) pointers.set(e.pointerId, hover)
}
canvas.onpointerleave = () => (hover = null)
canvas.onlostpointercapture =
  canvas.onpointercancel =
  canvas.onpointerup =
    (e) => pointers.delete(e.pointerId)
function rect(x, y, w, h, color, r = 0) {
  c.fillStyle = color
  if (!r) {
    c.fillRect(x, y, w, h)
    return
  }
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  c.fill()
}
function oval(x, y, rx, ry, color) {
  c.fillStyle = color
  c.beginPath()
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
  c.fill()
}
function circle(x, y, r, color) {
  oval(x, y, r, r, color)
}
function path(pts) {
  c.beginPath()
  c.moveTo(pts[0], pts[1])
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1])
}
function poly(color, ...pts) {
  path(pts)
  c.closePath()
  c.fillStyle = color
  c.fill()
}
function line(color, width, ...pts) {
  path(pts)
  c.strokeStyle = color
  c.lineWidth = width
  c.stroke()
}
function gradient(top, bottom, y = 0, h = 720) {
  const g = c.createLinearGradient(0, y, 0, y + h)
  g.addColorStop(0, top)
  g.addColorStop(1, bottom)
  return g
}
function glow(x, y, r, color) {
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(1, color.slice(0, 7) + '00')
  rect(x - r, y - r, 2 * r, 2 * r, g)
}
function at(x, y, draw, sx = 1, sy = sx, angle = 0) {
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.scale(sx, sy)
  draw()
  c.restore()
}
function text(t, x, y, size = 22, color = 'white', align = 'center', weight = 650) {
  c.font = weight + ' ' + size + 'px system-ui,sans-serif'
  c.textAlign = align
  c.textBaseline = 'middle'
  c.fillStyle = color
  c.fillText(t, x, y)
}
function backdrop(shade) {
  if (cover.naturalWidth) {
    const scale = Math.max(1280 / cover.width, 720 / cover.height)
    c.drawImage(
      cover,
      (1280 - cover.width * scale) / 2,
      (720 - cover.height * scale) / 2,
      cover.width * scale,
      cover.height * scale,
    )
  }
  rect(0, 0, 1280, 720, shade)
}
function panel(x, y, w, h, bg = '#101927ec', r = 18) {
  rect(x, y, w, h, '#03081250', r)
  rect(x, y - 4, w, h, bg, r)
  rect(x + 12, y - 4, w - 24, 1, '#ffffff36')
}
function button(x, y, w, h, label, active = false, enabled = true, size = 21) {
  const over = inside(hover, x, y, w, h)
  rect(x, y, w, h, active ? accent : over && enabled ? '#466079' : '#ffffff19', 12)
  text(label, x + w / 2, y + h / 2, size, !enabled ? '#a0a9b8' : active ? '#142032' : '#f6f8ff')
  if (over && enabled) canvas.style.cursor = 'pointer'
  return enabled && hit(x, y, w, h)
}
function hud(info, right = '') {
  panel(24, 24, 1044, 60, '#091625e8', 16)
  rect(46, 39, 5, 22, accent, 2)
  text(document.title, 66, 51, 23, accent, 'left', 800)
  text(info, 225, 51, 21, 'white', 'left')
  text(right, 1043, 51, 21, accent, 'right')
}
function hint(t, x = 640, y = 674, width = 520) {
  rect(x - width / 2, y - 22, width, 44, '#0a1724db', 22)
  text(t, x, y, 19, '#f5f6f8')
}
function note(t, duration = 1.45) {
  message = t
  until = elapsed + duration
}
function burst(x, y, col, count = 12, speed = 170) {
  for (let i = 0; i < count; i++) {
    const ang = Math.random() * Math.PI * 2,
      v = (0.3 + Math.random()) * speed
    particles.push({
      x,
      y,
      vx: Math.cos(ang) * v,
      vy: Math.sin(ang) * v,
      life: 0.32 + Math.random() * 0.32,
      col,
    })
  }
}
function animate(now) {
  if (playing) {
    const d = clamp((now - last) / 1000, 0, 0.04)
    last = now
    elapsed += d
    canvas.style.cursor = 'default'
    c.save()
    step(d)
    c.restore()
    particles = particles.filter((p) => (p.life -= d) > 0)
    for (const p of particles) {
      p.x += p.vx * d
      p.y += p.vy * d
      p.vy += 280 * d
      circle(p.x, p.y, 6 * p.life, p.col)
    }
    if (until > elapsed) hint(message, 640, 120, Math.max(260, message.length * 21 + 65))
    click = null
    pressed.clear()
  }
  requestAnimationFrame(animate)
}
if (typeof createGame === 'function') {
  menu(document.title, '开始游戏')
  $('#start').disabled = false
} else {
  $('#start').textContent = '载入失败，请重新打开游戏'
}
if (typeof configureMenu === 'function') configureMenu()
requestAnimationFrame(animate)
