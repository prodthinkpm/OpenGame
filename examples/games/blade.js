function createGame() {
  let side = 1,
    distance = 595,
    life = 3,
    lock = 0,
    parries = 0,
    combo = 0,
    flash = 0,
    tip = '',
    swing = 1,
    wait = 0
  function reset() {
    side = rand(2) ? 1 : -1
    distance = 610
    if (parries && parries % 5 === 0 && combo > 0) wait = 0.65
  }
  function knight() {
    at(
      640,
      522,
      () => {
        const t = elapsed * 7,
          wind = Math.sin(t) * 10
        for (const s of [-1, 1]) {
          line('#1e1d1c', 16, 5 * s, -58, 25 * s, -15, 39 * s, -4)
          line('#181818', 6, 25 * s, -4, 47 * s, -3)
        }
        poly('#24211f', -17, -125, 17, -115, 43, -45, 75, -24, 12, -29, -25, -21, -82, -50, -50, -57)
        poly('#35302c', -21, -111, 8, -82, -37, -32, -102, -47, -58, -52, -83, -83)
        poly('#100f11', -4, -113, 24, -97, 37, -57, 10, -38, -27, -36, -4, -71)
        circle(0, -128, 20, '#1a1717')
        poly('#121114', -46, -132, -3, -160, 50, -135, 14, -127)
        line('#a57a4e', 3, -44, -131, 46, -135)
        poly(
          '#b42318',
          16,
          -120,
          -20,
          -118,
          -68,
          -104 + wind,
          -138,
          -125 + wind,
          -74,
          -93 + wind,
          -33,
          -100,
          10,
          -109,
        )
        poly('#981508', -10, -112, -45, -107, -120, -64 + wind, -53, -86)
        line('#bd3923', 7, -24, -66, 24, -72)
        const angle = -0.38 - Math.max(0, flash) * 5
        at(
          29,
          -77,
          () => {
            line('#1a1314', 9, -19, 0, 13, 0)
            line('#a77d41', 6, 11, -13, 11, 11)
            poly('#403836', 13, -4, 133, -4, 149, -11, 137, 2, 13, 3)
            line('#ffffff', 2, 16, 3, 134, 2)
          },
          1,
          1,
          angle,
        )
      },
      flash > 0 ? swing : side,
      1,
    )
  }
  return (d) => {
    const center = 420
    rect(0, 0, 1280, 720, gradient('#ebd6b5', '#fff7e4'))
    circle(639, 239, 130, '#bd3625')
    for (let i = 0; i < 95; i++)
      rect((i * 73) % 1280, 130 + ((i * 39) % 320), 30 + (i % 9) * 20, 1 + (i % 4), '#fff6da4d')
    for (let j = 0; j < 3; j++) {
      const base = 330 + j * 86
      for (let i = 0; i < 24; i++) {
        const x = i * 66 - 45
        const h = ((90 + 50 * Math.sin(i * 3 + j) + 72 * Math.cos(i * 13.4 + j)) * Math.abs(x - 640)) / 650
        poly(
          ['#63554b31', '#4a453c4b', '#39373189'][j],
          x - 130,
          base + 80,
          x - 43,
          base - h * 0.49,
          x - 17,
          base - h * 0.52,
          x,
          base - h,
          x + 29,
          base - h * 0.7,
          x + 100,
          base + 80,
        )
      }
      rect(0, base, 1280, 100, gradient('#fff6da00', '#f5e4cb', base, 100))
    }
    poly(
      '#191a1c',
      0,
      529,
      227,
      520,
      311,
      535,
      442,
      524,
      813,
      520,
      958,
      534,
      1138,
      516,
      1280,
      520,
      1280,
      720,
      0,
      720,
    )
    for (let i = 0; i < 36; i++) {
      const xx = ((elapsed * (34 + (i % 7) * 9) + i * 181) % 1360) - 40,
        yy = 130 + ((elapsed * 44 + i * 59) % 480)
      at(xx, yy, () => oval(0, 0, 7, 2.5, '#a9261dba'), 1, 1, elapsed + i)
    }
    wait -= d
    lock -= d
    flash -= d
    if (wait < 0) distance -= (355 + parries * 16) * d
    const valid = distance > 0 && distance <= 134 && lock <= 0
    const left = tap('KeyA', 'ArrowLeft') || hit(0, 0, 640, 720)
    const right = tap('KeyD', 'ArrowRight') || hit(640, 0, 640, 720)
    if ((left || right) && lock <= 0 && wait <= 0) {
      if (valid && left !== right && (side === 1 ? right : left)) {
        const perfect = distance < 66
        combo++
        parries++
        score += (perfect ? 150 : 80) + combo * 5
        tip = perfect ? '完美 · ' + combo + ' 连击' : '格挡 · ' + combo + ' 连击'
        flash = 0.32
        swing = side
        burst(640 + 80 * side, center, '#e39120', 30, 270)
        fx(1100, 310, 0.23, 'triangle')
        reset()
      } else {
        lock = 0.4
        combo = 0
        fx(180, 60)
      }
    }
    if (distance <= 0) {
      life--
      combo = 0
      flash = 0
      reset()
      fx(125, 40, 0.24, 'sawtooth')
      note('受击　−1', 0.5)
    }
    circle(640, center, 134, valid ? '#ffeea3bd' : '#fff6e646')
    c.strokeStyle = valid ? '#e38508' : '#ab7621'
    c.lineWidth = valid ? 6 : 3
    c.stroke()
    knight()
    at(
      640 + distance * side,
      center,
      () => {
        poly('#921911', 0, 0, 77, -10, 132, 0, 80, 7)
        line('#f84a10', 4, 6, 0, 180, -1)
        line('#fee787', 2, 15, 0, 91, -4)
        line('#b52417', 2, 68, 15, 240, 9)
      },
      side,
      1,
    )
    if (flash > 0) text(tip, 640, 246, 31, '#fff4ce')
    text(
      lock > 0
        ? '失 衡'
        : wait > 0
          ? '第 ' + (1 + Math.floor(parries / 5)) + ' 阵'
          : side > 0
            ? '右 侧 来 剑   →'
            : '←   左 侧 来 剑',
      640,
      610,
      32,
      valid ? '#ffe980' : '#fff6e2',
    )
    for (const s of [-1, 1]) {
      const x = 640 + s * 403
      rect(x - 90, 569, 180, 76, valid && side === s ? '#efce78' : '#ffffff13', 12)
      text(s < 0 ? '←   A' : 'D   →', x, 607, 28, valid && side === s ? '#492817' : '#e4d3ae')
    }
    text('剑尖入圈时格挡', 640, 669, 19, '#c4b9a8')
    hud('格挡  ' + parries + ' / 15        得分  ' + score, '♥  ' + life)
    if (life === 0 || parries === 15) finish(life > 0, '守住 ' + parries + ' 剑')
  }
}
