import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

// Replay real input at 50 Hz with a repeatable random stream. No browser or renderer is needed.
function play(id, random = () => 0.5) {
  const elements = new Map(),
    memory = new Map()
  const element = (s) => {
    if (!elements.has(s))
      elements.set(s, {
        style: {},
        setAttribute() {},
        getContext: () => ({ save() {}, restore() {}, beginPath() {}, ellipse() {}, stroke() {} }),
      })
    return elements.get(s)
  }
  const env = {
    document: { querySelector: element, body: { dataset: { game: id } } },
    location: { protocol: 'file:' },
    getComputedStyle: () => ({ getPropertyValue: () => '#ddffef' }),
    localStorage: { getItem: (k) => memory.get(k), setItem: (k, v) => memory.set(k, v) },
    Image: class {},
    window: {},
    performance: { now: () => 0 },
    requestAnimationFrame() {},
    random,
  }
  const game = readFileSync('examples/games/' + id + '.js', 'utf8')
  const runtime = readFileSync('examples/play.js', 'utf8')
  const tick = runInNewContext(
    game +
      '\n' +
      runtime +
      `
    Math.random=random
    const labels=[]
    text=(s,x,y,size,color)=>labels.push([String(s),color])
    at=(x,y,draw)=>draw()
    gradient=poly=rect=circle=oval=glow=line=()=>{}
    start()
    ;(keys,pointer)=>{
      if(!playing)return []
      labels.length=0
      for(const key of keys)pressed.add(key)
      click=pointer??null
      animate(last+20)
      return labels
    }
  `,
    env,
  )
  let labels = []
  const frame = (keys = [], point) => {
    labels = tick(keys, point)
  }
  const click = (x, y) => frame([], { x, y })
  const key = (...keys) => frame(keys)
  const check = () =>
    assert.equal(element('h1').textContent, '挑战成功', element('p').textContent || labels.join(' '))
  const shows = (s, color) => labels.some(([t, c]) => t.includes(s) && (!color || color === c))
  return {
    frame,
    click,
    key,
    check,
    shows,
    done: () => !element('section').hidden,
    result: () => element('h1').textContent,
    memory,
  }
}

test('风屿行者 · double jumps over all three stages including moving platforms', () => {
  const g = play('wind')
  for (let stage = 0; stage < 3; stage++) {
    for (let i = 0; i < 5; i++) {
      for (let f = 0; f < 86; f++) {
        const move = f < 30 + (i === 0 ? 1 : 0)
        g.key(...(move ? ['KeyD'] : []), ...(f === 0 || f === 18 ? ['Space'] : []))
      }
    }
  }
  g.check()
})
test('霓虹疾驰 · dodging wins, persistent collisions lose', () => {
  const g = play('neon', () => 0.1)
  g.key('ArrowLeft')
  for (let i = 0; i < 2200 && !g.done(); i++) g.frame()
  g.check()
  const crash = play('neon', () => 0.1)
  for (let i = 0; i < 700 && !crash.done(); i++) crash.frame()
  assert.equal(crash.result(), '挑战结束')
})
test('麦田小筑 · crop income funds the cottage before day twelve', () => {
  const g = play('farm')
  const field = (n) => {
    for (let i = 0; i < n && !g.done(); i++) g.click(140 + (i % 4) * 196, 240 + Math.floor(i / 4) * 166)
  }
  for (let cycle = 0; cycle < 5; cycle++) {
    field(cycle === 0 ? 7 : 12)
    g.key('Space')
    g.key('Space')
    field(cycle === 0 ? 7 : 12)
  }
  g.check()
})
test('墨影江湖 · wait for the gold window and parry fifteen times', () => {
  const g = play('blade')
  for (let i = 0; i < 2000 && !g.done(); i++) {
    if (g.shows('右 侧 来 剑', '#ffe980')) g.key('KeyD')
    else g.frame()
  }
  g.check()
})
test('孤星远航 · survive the asteroid belt and track the moving flagship', () => {
  const g = play('orbit')
  let bossFrames = 0
  for (let i = 0; i < 2500 && !g.done(); i++) {
    if (g.shows('母舰  ')) bossFrames++
    const move = bossFrames ? (Math.cos((bossFrames + 30) * 0.025) > 0 ? 'KeyD' : 'KeyA') : ''
    g.key('Space', move)
  }
  g.check()
})
test('余烬密窟 · retrieve the key and escape three floors', () => {
  const g = play('ember', () => 0)
  for (let i = 0; i < 3; i++) {
    g.key('KeyD')
    g.key('KeyD')
    g.key('KeyE')
    g.key('KeyD')
    for (let a = 0; a < 6; a++) g.key('KeyS')
    for (let a = 0; a < 7; a++) g.key('KeyD')
    if (i < 2) assert.ok(g.shows('钥匙') && !g.done())
  }
  g.check()
})
test('方屿工坊 · mine, undo and build a walkable bridge', () => {
  const g = play('isles')
  const block = (x, y, h) => g.click(457 + (x - y) * 46, 247 + (x + y) * 22 - h * 29 - 11)
  block(1, 8, 3)
  g.key('KeyZ')
  block(1, 8, 3)
  block(1, 7, 3)
  block(1, 7, 2)
  g.key('Digit3')
  for (let x = 3; x <= 5; x++) block(x, 4, 0)
  g.check()
})
test('方屿工坊 · free builds save independently from the challenge and undo persists', () => {
  const g = play('isles')
  const saved = () => JSON.parse(g.memory.get('isles-creative-1'))
  g.click(1100, 640)
  g.key('Digit5')
  g.click(457, 412)
  assert.deepEqual(saved()[40], [4])
  g.key('KeyZ')
  assert.deepEqual(saved()[40], [])
})

test('熔流防线 · route production, place and upgrade towers for six waves', () => {
  const g = play('forge')
  const tile = (x, y) => g.click(62 + x * 72, 141 + y * 72)
  for (let i = 1; i <= 10; i++) tile(i, 7)
  g.key('Digit2')
  tile(2, 4)
  tile(5, 4)
  for (let wave = 1; wave <= 6; wave++) {
    g.key('Space')
    for (let j = 0; j < 1300 && !g.done(); j++) {
      g.frame()
      if (g.shows('开始第 ' + (wave + 1) + ' 波')) break
    }
    for (const column of [5, 8, 2, 6, 9, 4]) tile(column, 4)
  }
  g.check()
})
test('潮汐城邦 · expand to six tiles, invest in research and finish the lighthouse', () => {
  const g = play('tides')
  for (const [q, r] of [
    [-1, 0],
    [-2, -1],
    [-3, 0],
    [-3, 1],
    [-2, 1],
  ]) {
    g.click(452 + Math.sqrt(3) * 40.6667 * (q + r / 2), 374 + 61 * r)
    if (r === 1 && q === -2) g.key('Space')
    g.click(1000, 380)
    g.key('Space')
    if (q === -1) {
      g.click(1170, 380)
      g.key('Space')
    }
  }
  for (let i = 0; i < 6; i++) g.key('Space')
  g.click(980, 520)
  g.check()
})

test('熔流防线 · both deposits have a route to the furnace without crossing roads', () => {
  const g = play('forge')
  for (let i = 1; i <= 10; i++) g.click(62 + i * 72, 645)
  for (let i = 3; i <= 6; i++) g.click(710, 141 + i * 72)
  g.frame()
  assert.ok(g.shows('已接通 2 条产线'))
})
