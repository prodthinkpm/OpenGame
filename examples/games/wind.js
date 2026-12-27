function createGame() {
  const stages = [
    [555, 470, 358, 437, 312, 226],
    [555, 405, 288, 455, 380, 240],
    [555, 390, 515, 375, 236, 368],
  ]
  let stage = 0,
    lives = 3,
    islands,
    x,
    y,
    vx,
    vy,
    jumps,
    facing = 1,
    standing,
    grace,
    buffer
  function spawn() {
    x = 94
    y = 555
    vx = vy = jumps = buffer = 0
    standing = islands[0]
    grace = 0.1
  }
  function setup() {
    islands = stages[stage].map((base, i) => ({
      x: 24 + i * 211,
      y: base,
      base,
      w: 174 - stage * 10,
      move: stage > 0 && (i === 3 || (stage === 2 && i === 2)),
      gem: i > 0 && i < 5,
    }))
    spawn()
  }
  setup()
  function drawIsland({ x, y, w, move, gem }, i) {
    at(x, y, () => {
      poly('#204450', 0, 0, w, 0, w - 12, 40, w - 43, 52, w * 0.54, 100, 35, 65, 12, 28)
      poly('#36717a', 1, 0, 72, 0, 47, 65, 30, 54)
      poly('#142d40', 65, 25, w - 22, 18, w - 46, 52, w * 0.54, 100)
      for (let j = 0; j < 9; j++) {
        const xx = 9 + (j * (w - 16)) / 9,
          l = 25 + (((j + 3 * i) * 41) % 62)
        if (j % 3 === 0) {
          line('#325a37', 3, xx, 9, xx + Math.sin(elapsed * 2 + j) * 3, l)
          for (let k = 19; k < l; k += 11) oval(xx + 2, k, 6, 3, '#628a36')
        }
      }
      rect(0, 0, w, 16, '#386540', 8)
      rect(-2, -5, w + 4, 12, move ? '#66f9e9' : '#b7de52', 6)
      for (let j = 0; j < 38; j++) {
        const xx = 7 + ((j * 67) % (w - 12)),
          hh = (i * 41 + j * 29) % 13
        poly(j % 2 ? '#89b831' : '#b9de49', xx - 4, 0, xx, -hh - 3, xx + 2, 0)
        if (j % 9 === 0) circle(xx, -hh - 3, 3, '#fff6b3')
      }
      if (move) text('↕', w / 2, 25, 27, '#92faff')
      if (i === 0) {
        rect(21, -92, 5, 89, '#493930')
        poly('#f54f2f', 24, -88, 62, -74, 24, -60)
      }
      if (gem) {
        const gy = -54 + 7 * Math.sin(elapsed * 3 + i)
        glow(w / 2, gy, 50, '#ffe252cc')
        at(w / 2, gy, () => {
          poly('#a1581d', 0, -23, 16, 0, 0, 23, -16, 0)
          poly('#fffdd3', 0, -20, 13, 0, 0, 20, -13, 0)
          poly('#ffb920', 0, -15, 9, 0, 0, 15, -9, 0)
          poly('#fff7b3', 0, -15, 9, 0, 0, 0)
        })
      }
    })
  }
  function traveller() {
    const stride = standing ? (Math.sin(elapsed * 19) * Math.abs(vx)) / 45 : 6
    at(
      x,
      y,
      () => {
        for (const s of [-1, 1]) {
          line('#1b2237', 9, 5 * s, -23, 6 * s + stride * s, -5, 12 * s + stride * s, -3)
          line('#a35b38', 4, 6 * s + stride * s, -9, 6 * s + stride * s, -5)
        }
        poly('#202131', -11, -49, 8, -48, 18, -16, -20, -18)
        line('#d8ab54', 3, -15, -22, 14, -20)
        circle(0, -55, 14, '#172034')
        oval(6, -53, 8, 8, '#ffd5a2')
        circle(10, -55, 2, '#1b2134')
        poly('#21253a', -15, -50, -20, -68, -9, -64, 2, -73, 17, -60, 1, -57, -3, -46)
        const sway = 9 * Math.sin(elapsed * 10)
        poly('#ab262f', -8, -46, -22, -21, -38, -12, -27, -36, -48, -25, -35, -44)
        poly(
          '#ed3826',
          13,
          -48,
          8,
          -39,
          -13,
          -40,
          -39,
          -35 + sway,
          -79,
          -44 + sway,
          -45,
          -45 + sway,
          -12,
          -50,
        )
        line('#ff8153', 3, -12, -48, 12, -46)
      },
      facing,
      1,
    )
  }
  return (d) => {
    // Crop the distant ruins from the artwork to keep the player silhouette distinct.
    if (cover.naturalWidth)
      c.drawImage(cover, cover.width * 0.24, 0, cover.width * 0.405, cover.height, 0, 0, 1280, 720)
    rect(
      0,
      0,
      1280,
      720,
      [
        gradient('#bbfff32b', '#1c94af72'),
        gradient('#ff977942', '#5a356484'),
        gradient('#1d2a6a9e', '#171a49c9'),
      ][stage],
    )
    for (let i = 0; i < 30; i++) {
      const xx = 1440 - ((elapsed * 22 + i * 61) % 1600)
      oval(xx, 150 + ((i * 83) % 590), 50 + (i % 5) * 22, 2, '#ffffff5c')
    }
    const dir =
      Number(down('ArrowRight', 'KeyD') || held(135, 604, 128, 116)) -
      Number(down('ArrowLeft', 'KeyA') || held(0, 604, 135, 116))
    if (dir) facing = dir
    vx += (dir * 348 - vx) * Math.min(1, d * 20)
    x = clamp(x + vx * d, 12, 1268)
    for (const [i, l] of islands.entries()) {
      const old = l.y
      if (l.move) l.y = l.base + Math.sin(elapsed * 1.7 + i) * 36
      if (standing === l) y += l.y - old
      drawIsland(l, i)
    }
    buffer = tap('Space', 'KeyW', 'ArrowUp') || hit(700, 400, 580, 320) ? 0.13 : buffer - d
    grace = standing ? 0.1 : grace - d
    if (grace < 0 && jumps === 0) jumps = 1
    if (buffer > 0 && jumps < 2) {
      vy = -625
      jumps++
      buffer = 0
      grace = 0
      fx(220, 540)
      burst(x, y, '#fffbd8')
    }
    const prev = y
    vy += 1470 * d
    y += vy * d
    standing = null
    for (const l of islands) {
      if (x >= l.x - 7 && x <= l.x + l.w + 7 && vy >= 0 && prev <= l.y + 3 && y >= l.y) {
        y = l.y
        vy = jumps = 0
        standing = l
      }
      if (l.gem && Math.abs(x - (l.x + l.w / 2)) < 34 && Math.abs(y - 30 - (l.y - 54)) < 46) {
        l.gem = false
        score += 100
        fx(600, 1300)
        burst(x, y - 45, '#ffef65', 28)
      }
    }
    if (y > 780) {
      fx(220, 40, 0.3)
      if (--lives === 0) return finish(false, '风晶已收集 ' + score / 100 + ' / 12')
      spawn()
    }
    const door = islands[5],
      cx = door.x + door.w / 2,
      cy = door.y - 54
    const count = 4 - islands.filter((l) => l.gem).length,
      open = count === 4
    glow(cx, cy, 108, open ? '#ffdf87ee' : '#05244388')
    oval(cx, cy, 39, 57, '#142f40')
    oval(cx, cy, 35, 54, open ? '#ffd267' : '#93c4c5')
    oval(cx, cy, 29, 49, open ? '#fff9c4' : '#15384a')
    text(open ? '✧' : count + ' / 4', cx, cy, open ? 36 : 18, open ? '#d89418' : '#e3fffb')
    traveller()
    hud(
      ['晨曦群岛', '暮光遗迹', '繁星之巅'][stage] +
        '     ' +
        (stage + 1) +
        ' / 3        ◆  风晶  ' +
        count +
        ' / 4',
      '♥  ' + lives,
    )
    rect(21, 625, 100, 74, '#112233c9', 12)
    rect(140, 625, 100, 74, '#112233c9', 12)
    button(21, 625, 100, 74, '◀')
    button(140, 625, 100, 74, '▶')
    button(1070, 625, 186, 74, jumps === 1 ? '二段跳 ↑' : '跳跃 ↑', true)
    hint(open ? '星门已开启，跃入金色光圈' : 'A / D  移动       空格  二段跳       ◆  收集风晶')
    if (open && Math.abs(x - cx) < 39 && Math.abs(y - door.y) < 45) {
      if (++stage === 3) {
        score += lives * 100
        return finish(true, '三片空域已唤醒，收集全部 12 枚风晶')
      }
      fx(310, 990, 0.4)
      setup()
    }
  }
}
