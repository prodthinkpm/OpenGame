function createGame() {
  let lane = 1,
    x = 1,
    dist = 0,
    hp = 3,
    energy = 1,
    boost = 0,
    safe = 0,
    next = 30,
    traffic = [],
    wave = 0
  const buildings = Array.from({ length: 67 }, (_, i) => ({
    x: i * 20,
    w: 18 + rand(58),
    h: 40 + rand(150) + Math.abs(i - 32) * 2,
  }))
  function car(cx, y, s, col, player = false) {
    at(
      cx,
      y,
      () => {
        oval(0, 0, 110, 16, '#05051ae6')
        for (const side of [-1, 1]) rect(side * 71 - 16, -40, 32, 44, '#060817', 6)
        poly('#090d24', -91, -52, -64, -61, -45, -94, 45, -94, 64, -61, 91, -52, 92, -5, -92, -5)
        poly(col, -94, -56, -64, -66, -46, -94, 46, -94, 64, -66, 94, -56, 89, -17, -89, -17)
        poly('#221d46', -54, -64, -40, -87, 40, -87, 54, -64)
        poly('#45336d', -51, -69, -40, -87, 32, -87, 1, -69)
        poly('#ffffff9e', -90, -55, -58, -64, 58, -64, 90, -55)
        rect(-86, -51, 172, 24, '#101227', 4)
        for (const side of [-1, 1]) {
          glow(side * 57, -39, 52, '#ff1242ad')
          rect(side * 55 - 29, -47, 58, 12, '#ff144e', 2)
          rect(side * 55 - 29, -44, 58, 4, '#ffc3cf')
          if (player) {
            glow(side * 56, 3, boost > 0 ? 68 : 27, '#42ffffcc')
            poly('#87ffff', side * 56 - 9, -12, side * 56 + 9, -12, side * 56, boost > 0 ? 70 : 10)
          }
        }
        rect(-22, -35, 44, 13, '#e2e9ff', 2)
        text(player ? 'DRIVE' : 'CITY', 0, -28, 10, '#171a39')
        if (player) {
          rect(-76, -74, 152, 7, '#161636')
          rect(-72, -76, 144, 3, col)
        }
      },
      s,
    )
  }
  return (d) => {
    const use = hit(1024, 594, 256, 126)
    if ((use || tap('Space')) && energy > 0 && boost <= 0) {
      boost = 2
      energy--
      fx(95, 790, 0.6, 'triangle')
    } else if (!use) {
      const move =
        Number(tap('KeyD', 'ArrowRight') || hit(640, 0, 640, 720)) -
        Number(tap('KeyA', 'ArrowLeft') || hit(0, 0, 640, 720))
      lane = clamp(lane + move, 0, 2)
    }
    x += clamp(lane - x, -d * 6, d * 6)
    boost -= d
    safe -= d
    const speed = boost > 0 ? 104 : 48 + dist * 0.012
    dist += speed * d
    if (dist >= next) {
      const gap = rand(3)
      for (let i = 0; i < 3; i++) {
        if (i === gap) {
          if (wave % 3 === 1) traffic.push({ lane: i, z: 0, cell: true })
        } else if (wave > 4 || i === (gap + 1) % 3)
          traffic.push({ lane: i, z: 0, color: ['#ff5c92', '#ffac4e', '#9876ff'][rand(3)] })
      }
      wave++
      next = dist + Math.max(60, 83 - wave)
    }
    rect(0, 0, 1280, 320, gradient('#110d38', '#e7328f', 0, 300))
    glow(640, 197, 202, '#ff346dc9')
    circle(640, 200, 91, gradient('#ffcd96', '#ff248d', 119, 150))
    for (let i = 0; i < 8; i++) rect(548, 192 + i * 11, 184, 2 + i * 0.6, '#ad267e')
    for (const { x: xx, w, h } of buildings) {
      if (Math.abs(xx - 620) < 94) continue
      const light = xx % 60 ? '#21c9ec' : '#ff3fb4'
      rect(xx, 301 - h, w, h, '#191436')
      rect(xx, 301 - h, w, 3, light)
      rect(xx + 4, 301 - h, 3, h, light)
      for (let i = 0; i < h - 7; i += 12) rect(xx + 10, 309 - h + i, w * 0.5, 4, i % 36 ? '#6249a6' : light)
    }
    const horizon = 288
    rect(0, horizon, 1280, 445, gradient('#551a61', '#08091b', horizon, 432))
    const road = (dir, z) => 640 + dir * (65 + z * 525)
    for (const sign of [-1, 1]) {
      poly(
        '#14102c',
        road(sign, 0),
        horizon,
        road(sign, 1),
        720,
        640 + 640 * sign,
        720,
        640 + 640 * sign,
        horizon,
      )
      line('#ff2997', 10, road(sign, 0), horizon, road(sign, 1), 720)
      line('#fff0ff', 2, road(sign, 0), horizon, road(sign, 1), 720)
      for (let i = 0; i < 14; i++) {
        const z = (((i + dist * 0.06) % 14) / 14) ** 2
        const yy = horizon + z * 432
        line(
          boost > 0 ? '#67fff9' : '#7364bd',
          2 + z * 7,
          road(sign / 3, z),
          yy,
          road(sign / 3, z * 1.1),
          yy + z * 43,
        )
        line(
          '#42d2ff',
          1 + 5 * z,
          road(sign, z) - sign * 20 * z,
          yy,
          road(sign, z) - sign * 21 * z,
          yy + 20 * z,
        )
        const a = road(sign * 1.09, z)
        rect(a, yy - 189 * z, 1 + 6 * z, z * 170, '#7060b0')
        glow(a, yy - 189 * z, 1 + 56 * z, '#56edffbd')
        rect(a - 25 * z, yy - 192 * z, 50 * z, 8 * z, '#baffff')
      }
    }
    for (const v of [...traffic].reverse()) {
      v.z += (d * speed) / 99
      const depth = v.z ** 2,
        px = road(((v.lane - 1) * 2) / 3, depth),
        py = horizon + depth * 432,
        scale = 0.12 + depth * 1.12
      if (!v.taken && v.z >= 0.78 && v.z < 0.91 && Math.abs(v.lane - x) < 0.56) {
        v.taken = true
        if (v.cell) {
          energy = Math.min(3, energy + 1)
          fx()
          burst(px, py, '#66fff8')
        } else if (safe <= 0 && boost <= 0) {
          hp--
          safe = 1.4
          fx(110, 30, 0.2, 'sawtooth')
          burst(px, py, '#ff6858', 25)
        } else burst(px, py, accent)
      }
      if (v.taken) continue
      if (v.cell) {
        glow(px, py, 73 * scale, '#42faffcc')
        at(
          px,
          py - 30 * scale,
          () => {
            poly('#6effff', 6, -34, -20, 3, -3, 3, -10, 32, 22, -7, 5, -7)
          },
          scale,
        )
      } else car(px, py, scale, v.color)
    }
    traffic = traffic.filter((v) => v.z < 1.15 && !v.taken)
    if (safe <= 0 || Math.floor(elapsed * 12) % 2 === 0)
      car(road(((x - 1) * 2) / 3, 0.73), 602, 1, accent, true)
    score = Math.min(2000, Math.floor(dist))
    hud(score + ' / 2000 m        ' + Math.round(speed * 3.6) + ' km/h', '耐久   ' + '◆ '.repeat(hp))
    rect(26, 90, 1040, 5, '#100f32')
    rect(26, 90, (1040 * score) / 2000, 5, accent)
    hint('←   A / D  变道    →        空格  冲刺', 640, 671, 428)
    button(1044, 617, 204, 78, boost > 0 ? '极速穿行' : '⚡  冲刺  × ' + energy, energy > 0)
    if (!hp) return finish(false, '车身受损，行驶了 ' + score + ' 米')
    if (dist >= 2000) {
      score += hp * 100 + Math.max(0, Math.floor(1000 - elapsed * 25))
      finish(true, '完成夜赛，用时 ' + elapsed.toFixed(2) + ' 秒')
    }
  }
}
