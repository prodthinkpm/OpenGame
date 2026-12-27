const $ = (s) => document.querySelector(s),
  canvas = $('canvas'),
  c = canvas.getContext('2d'),
  mode = document.body.dataset.game
const input = new Set(),
  pressed = new Set(),
  cover = new Image()
cover.src = 'cover.webp'
let playing = false,
  paused = false,
  step,
  score = 0,
  elapsed = 0,
  last = 0,
  click
const record = () => Number(localStorage.getItem('best-' + mode) || 0)
function menu(title, label) {
  playing = false
  $('section').hidden = false
  $('h1').textContent = title
  $('button').textContent = label + '　↵'
  $('footer').textContent = '最高记录  ' + record() + '　　·　　Esc 暂停'
  input.clear()
  pressed.clear()
}
function start() {
  if (!paused) {
    elapsed = 0
    score = 0
    step = games[mode]()
  }
  paused = false
  playing = true
  click = null
  last = performance.now()
  $('section').hidden = true
}
function finish(ok) {
  localStorage.setItem('best-' + mode, String(Math.max(score, record())))
  menu((ok ? '挑战成功' : '挑战结束') + ' · ' + score, '再玩一次')
}
function pause() {
  if (playing) {
    paused = true
    menu('暂停中', '继续游戏')
  }
}
$('button').onclick = start
window.onblur = pause
window.onkeydown = (e) => {
  if (e.repeat) return
  if (e.code === 'Escape') {
    if (playing) pause()
    else if (paused) start()
    return
  }
  if (!playing) {
    if (e.code === 'Enter' || e.code === 'Space') {
      e.preventDefault()
      start()
    }
    return
  }
  input.add(e.code)
  pressed.add(e.code)
}
window.onkeyup = (e) => input.delete(e.code)
canvas.onpointerdown = (e) => {
  click = { x: (e.offsetX * 1280) / canvas.clientWidth, y: (e.offsetY * 720) / canvas.clientHeight }
}
const left = (s = input) => s.has('ArrowLeft') || s.has('KeyA'),
  right = (s = input) => s.has('ArrowRight') || s.has('KeyD')
const clamp = (a, min, max) => Math.max(min, Math.min(max, a))
const rect = (x, y, w, h, color, r = 0) => {
  c.fillStyle = color
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  c.fill()
}
const circle = (x, y, r, color) => {
  c.fillStyle = color
  c.beginPath()
  c.arc(x, y, r, 0, Math.PI * 2)
  c.fill()
}
const shape = (color, ...pts) => {
  c.beginPath()
  c.moveTo(...pts[0])
  for (const p of pts.slice(1)) c.lineTo(...p)
  c.closePath()
  c.fillStyle = color
  c.fill()
}
function text(t, x, y, size = 22, color = 'white', align = 'center') {
  c.font = 'bold ' + size + 'px system-ui'
  c.textAlign = align
  c.fillStyle = color
  c.fillText(t, x, y)
}
function backdrop(shade) {
  c.drawImage(cover, 0, 0, 1280, 720)
  rect(0, 0, 1280, 720, shade)
}
function hud(info) {
  rect(20, 18, 1240, 56, '#08101ddb', 14)
  text(document.title, 44, 55, 24, '#79ffd2', 'left')
  text(info, 640, 54, 22)
  text('Esc   暂停', 1230, 53, 19, '#dce4eb', 'right')
}
function wind() {
  let x,
    y,
    vy,
    jumps,
    level = 0,
    lives = 3,
    ledges
  function spawn() {
    x = 78
    y = 530
    vy = 0
    jumps = 0
  }
  function setup() {
    spawn()
    ledges = [
      600,
      ...[
        [510, 410, 480, 365, 265],
        [445, 300, 430, 320, 190],
        [430, 560, 405, 250, 390],
      ][level],
    ].map((h, i) => ({ x: 28 + i * 212, y: h, w: 166 - level * 10, star: i > 0 && i < 5 }))
  }
  setup()
  return (d) => {
    backdrop('#073c5838')
    for (const l of ledges) {
      shape('#203d48', [l.x, l.y], [l.x + l.w, l.y], [l.x + l.w * 0.64, l.y + 80], [l.x + 30, l.y + 48])
      rect(l.x, l.y, l.w, 13, '#203a28', 5)
      rect(l.x, l.y - 6, l.w, 12, '#aeda55', 5)
      if (l.star) {
        const a = l.x + l.w / 2,
          b = l.y - 53 + Math.sin(elapsed * 4) * 7
        circle(a, b, 22, '#ffdf5c55')
        shape('#fff694', [a, b - 19], [a + 12, b], [a, b + 19], [a - 12, b])
        if (Math.hypot(x - a, y - 21 - b) < 39) {
          l.star = false
          score += 100
        }
      }
    }
    const door = ledges.at(-1),
      open = !ledges.some((l) => l.star)
    rect(door.x + 43, door.y - 104, 58, 101, open ? '#fff29a' : '#06132eaa', 24)
    x = clamp(x + (Number(right()) - Number(left())) * 325 * d, 16, 1265)
    if ((pressed.has('Space') || pressed.has('ArrowUp')) && jumps < 2) {
      vy = -610
      jumps++
    }
    const prev = y
    vy += 1490 * d
    y += vy * d
    for (const l of ledges)
      if (x >= l.x - 8 && x <= l.x + l.w + 8 && vy >= 0 && prev <= l.y && y >= l.y) {
        y = l.y
        vy = 0
        jumps = 0
      }
    if (y > 760) {
      if (--lives === 0) return finish(false)
      spawn()
    }
    if (open && Math.abs(x - (door.x + 72)) < 34 && Math.abs(y - door.y) < 45) {
      if (++level === 3) return finish(true)
      setup()
    }
    const dir = left() ? 1 : -1
    rect(x - 12, y - 23, 9, 23, '#211b2d', 3)
    rect(x + 4, y - 23, 9, 23, '#211b2d', 3)
    shape('#c02b20', [x, y - 52], [x + 23, y - 7], [x - 23, y - 7])
    circle(x, y - 48, 14, '#261e2c')
    shape('#f54125', [x, y - 41], [x + 60 * dir, y - 36 + Math.sin(elapsed * 12) * 11], [x, y - 31])
    hud('空域  ' + (level + 1) + ' / 3　　　碎片  ' + score / 100 + ' / 12　　　生命  ' + lives)
  }
}
function neon() {
  let lane = 1,
    x = 640,
    cars = [],
    next = 0
  const center = (i) => 640 + (i - 1) * 236
  return (d) => {
    backdrop('#10072f99')
    rect(278, 0, 724, 720, '#121329f5')
    for (let i = 0; i < 4; i++) {
      const a = 286 + i * 236
      if (i === 0 || i === 3) rect(a, 0, 6, 720, '#ff3a95')
      else for (let j = -1; j < 8; j++) rect(a, j * 100 + ((elapsed * 700) % 100), 4, 55, '#766ba6')
    }
    function car(x, y, col) {
      rect(x - 62, y - 85, 124, 176, '#050518', 20)
      rect(x - 55, y - 88, 110, 172, col, 22)
      rect(x - 47, y - 52, 94, 98, '#151630', 23)
      rect(x - 41, y - 26, 82, 46, col, 12)
      rect(x - 46, y + 58, 92, 9, '#ff336a', 4)
      for (const s of [-1, 1]) rect(x + 36 * s - 12, y - 84, 24, 8, 'white', 2)
    }
    lane = clamp(lane + Number(right(pressed)) - Number(left(pressed)), 0, 2)
    x += (center(lane) - x) * Math.min(d * 20, 1)
    if (elapsed >= next) {
      const a = Math.floor(Math.random() * 3)
      cars.push({ lane: a, y: -100 })
      if (elapsed > 9) cars.push({ lane: (a + 1) % 3, y: -100 })
      next = elapsed + Math.max(0.73, 1.22 - elapsed * 0.015)
    }
    car(x, 593, '#5afafa')
    for (const v of cars) {
      v.y += d * (380 + elapsed * 12)
      car(center(v.lane), v.y, '#eb58ae')
      if (Math.abs(x - center(v.lane)) < 106 && Math.abs(593 - v.y) < 153) return finish(false)
    }
    cars = cars.filter((v) => v.y < 850)
    score = Math.floor(elapsed * 45 + elapsed ** 2 * 0.7)
    hud(score + ' / 2000 米　　·　　' + Math.floor((45 + elapsed * 1.4) * 3.6) + ' km/h')
    if (score >= 2000) finish(true)
  }
}
function farm() {
  let day = 1,
    money = 15,
    selected = 0,
    plot = Array(12).fill(null)
  const crops = [
    ['小麦', 2, 2, 6, '#ffd166'],
    ['南瓜', 6, 3, 16, '#fb883b'],
    ['蓝莓', 9, 4, 26, '#8ba7ff'],
  ]
  const hit = (x, y, w, h) => click && click.x > x && click.x < x + w && click.y > y && click.y < y + h
  return () => {
    backdrop('#201c15a1')
    for (let i = 0; i < 12; i++) {
      const x = 130 + (i % 4) * 190,
        y = 128 + Math.floor(i / 4) * 164
      if (hit(x, y, 178, 150)) {
        if (plot[i] && plot[i].ready <= day) {
          money += crops[plot[i].k][3]
          plot[i] = null
        } else if (!plot[i] && money >= crops[selected][1]) {
          money -= crops[selected][1]
          plot[i] = { k: selected, ready: day + crops[selected][2] }
        }
      }
      const p = plot[i],
        ready = p && p.ready <= day
      rect(x, y, 178, 150, ready ? '#f8db76' : '#b18351', 14)
      rect(x + 5, y + 5, 168, 140, '#573528', 12)
      if (p) {
        const [label, , , value, col] = crops[p.k]
        rect(x + 86, y + 45, 6, 40, '#82bd55')
        circle(x + 76, y + 56, 13, '#82bd55')
        circle(x + 105, y + 45, 17, '#add855')
        if (ready) circle(x + 88, y + 74, 26, col)
        text(label + '  ' + (ready ? '+' + value : p.ready - day + ' 天'), x + 89, y + 126, 19)
      } else text('＋', x + 89, y + 88, 30, '#bb977b')
    }
    crops.forEach(([label, cost, t, gain], i) => {
      const y = 128 + i * 118
      if (hit(935, y, 240, 100)) selected = i
      rect(935, y, 240, 100, i === selected ? '#326e4a' : '#17242d', 12)
      text(label + ' · ' + cost + ' 金', 1055, y + 40)
      text(t + ' 天后收获 ' + gain + ' 金', 1055, y + 72, 17, '#ceead8')
    })
    rect(935, 510, 240, 94, '#68edaf', 16)
    text('结束当天 →', 1055, 566, 21, '#15252d')
    if (hit(935, 510, 240, 94)) day++
    score = money
    hud('第 ' + Math.min(day, 12) + ' / 12 天　　　 金币  ' + money + ' / 180')
    if (money >= 180 || day > 12) finish(money >= 180)
  }
}
function blade() {
  let side = 1,
    dist = 550,
    hp = 3,
    lock = 0,
    flash = 0
  function next() {
    side = Math.random() < 0.5 ? -1 : 1
    dist = 570
  }
  return (d) => {
    backdrop('#fffff077')
    dist -= d * (370 + score * 20)
    lock -= d
    flash -= d
    rect(0, 527, 1280, 200, '#191720')
    circle(640, 440, 110, '#fbbf3799')
    circle(640, 440, 99, '#fff0ca8c')
    circle(640, 406, 26, '#15121b')
    shape('#191720', [640, 410], [695, 530], [580, 530])
    shape('#0c0911', [591, 400], [640, 370], [689, 400])
    const tip = 640 + side * dist
    shape('#c52217', [tip, 440], [tip + side * 109, 432], [tip + side * 127, 451])
    if (dist > 0 && dist < 112 && lock <= 0) text(side > 0 ? '→' : '←', 640, 326, 68, '#cd2018')
    if ((left(pressed) || right(pressed)) && lock <= 0) {
      if (dist > 0 && dist <= 112 && (side > 0 ? right(pressed) : left(pressed))) {
        score++
        flash = 0.15
        next()
      } else lock = 0.35
    }
    if (dist <= 0) {
      hp--
      next()
    }
    if (flash > 0) rect(0, 0, 1280, 720, '#fffadb99')
    text(lock > 0 ? '失衡' : side < 0 ? '←   左侧来剑' : '右侧来剑   →', 640, 622, 28)
    hud('格挡  ' + score + ' / 15　　　生命  ' + hp)
    if (hp === 0 || score >= 15) finish(hp > 0)
  }
}
function orbit() {
  let x = 640,
    y = 600,
    rocks = [],
    rays = [],
    shot = 0,
    spawn = 0,
    hp = 3
  return (d) => {
    backdrop('#010817de')
    for (let i = 0; i < 118; i++)
      circle((i * 173) % 1280, (i * 211 + elapsed * (50 + (i % 7) * 20)) % 720, 1 + (i % 2), '#8fb3d3')
    const held = (a, b) => Number(input.has(a) || input.has(b))
    x = clamp(x + (Number(right()) - Number(left())) * 490 * d, 30, 1250)
    y = clamp(y + (held('ArrowDown', 'KeyS') - held('ArrowUp', 'KeyW')) * 490 * d, 114, 684)
    if (elapsed > shot && input.has('Space')) {
      rays.push({ x, y })
      shot = elapsed + 0.13
    }
    if (elapsed > spawn) {
      rocks.push({ x: 50 + Math.random() * 1180, y: -50, v: 115 + Math.random() * 120 + score * 4 })
      spawn = elapsed + 0.53
    }
    shape('#a7ecfa', [x, y - 35], [x + 30, y + 29], [x, y + 17], [x - 30, y + 29])
    circle(x, y + 20, 8, '#5aefff')
    for (const r of rocks) {
      r.y += d * r.v
      circle(r.x, r.y, 34, '#777790')
      circle(r.x - 8, r.y - 8, 19, '#414154')
      if (Math.hypot(x - r.x, y - r.y) < 52) {
        r.dead = true
        hp--
      }
    }
    for (const p of rays) {
      p.y -= d * 820
      rect(p.x - 3, p.y, 6, 27, '#afffff', 4)
      const rock = rocks.find((r) => !r.dead && Math.hypot(p.x - r.x, p.y - r.y) < 39)
      if (rock) {
        rock.dead = true
        p.y = -1
        score++
      }
    }
    rays = rays.filter((p) => p.y > 0)
    rocks = rocks.filter((r) => !r.dead && r.y < 780)
    hud('击碎  ' + score + ' / 30　　　护盾  ' + hp)
    if (hp <= 0 || score >= 30) finish(hp > 0)
  }
}
const games = { wind, neon, orbit, farm, blade }
function animate(now) {
  if (playing) {
    const dt = Math.min((now - last) / 1000, 0.035)
    last = now
    elapsed += dt
    step(dt)
    click = null
    pressed.clear()
  }
  requestAnimationFrame(animate)
}
menu(document.title, '开始游戏')
requestAnimationFrame(animate)
