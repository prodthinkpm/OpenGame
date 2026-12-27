function createGame() {
  let x = 640,
    y = 579,
    hp = 4,
    safe = 0,
    shot = 0,
    spawn = 0.35,
    weapon = 1,
    kills = 0,
    boss = null,
    rocks = [],
    bolts = [],
    loot = [],
    fire = []
  function damage() {
    if (safe > 0) return
    hp--
    safe = 1.45
    weapon = Math.max(1, weapon - 1)
    burst(x, y, '#ff7868', 22)
    fx(95, 27, 0.23, 'sawtooth')
  }
  function fighter() {
    at(x, y, () => {
      if (safe > 0) {
        circle(0, 0, 49, '#73dfff44')
        c.strokeStyle = accent
        c.lineWidth = 2
        c.stroke()
      }
      for (const s of [-1, 1]) {
        glow(s * 12, 30, 40, '#31b4ffcb')
        poly('#70ecff', s * 5, 17, s * 13, 48 + Math.sin(elapsed * 36) * 10, s * 19, 16)
        poly('#456999', 0, -23, s * 43, 24, s * 6, 12)
        poly('#cce9ff', s * 9, -12, s * 32, 6, s * 43, 24, s * 13, 7)
        rect(s * 27 - 3, -3, 6, 18, '#ffa85a', 2)
      }
      poly('#e9f1fa', 0, -45, 18, 21, 0, 13, -18, 21)
      poly('#36578e', 0, -24, 9, 8, 0, 13, -9, 8)
      poly('#50f7ff', 0, -19, 6, 3, -6, 3)
    })
  }
  function motherShip() {
    at(boss.x, boss.y, () => {
      for (const s of [-1, 1])
        at(
          0,
          0,
          () => {
            poly('#665079', 0, -38, 120, -20, 138, 50, 75, 29, 0, 46)
            poly('#322346', 0, -29, 104, -12, 126, 39, 84, 15, 0, 27)
            for (let i = 0; i < 3; i++) rect(47 + i * 19, -2, 12, 13, '#ff587b', 3)
            rect(73, 20, 7, 15, '#e5aeff')
          },
          s,
          1,
        )
      circle(0, 0, 42, '#140c29')
      glow(0, 0, 54, '#ff366b')
      circle(0, 0, 18, '#ff8694')
      rect(-128, -60, 256, 8, '#352042')
      rect(-128, -60, (256 * boss.hp) / 62, 8, '#ff486f')
    })
  }
  return (d) => {
    rect(0, 0, 1280, 720, gradient('#070e25', '#181538'))
    glow(255, 385, 500, '#184681c7')
    glow(1080, 450, 490, '#74305c92')
    at(
      235,
      355,
      () => {
        oval(0, 0, 417, 66, '#6ea4da41')
        oval(0, 0, 400, 57, '#0f2145')
        circle(0, 0, 192, gradient('#95c8f8', '#17234e', -192, 198))
        circle(3, 8, 188, gradient('#386495', '#101634', -180, 170))
        c.beginPath()
        c.ellipse(0, 0, 393, 52, 0, 0, Math.PI)
        c.strokeStyle = '#a4dcff60'
        c.lineWidth = 12
        c.stroke()
      },
      1,
      1,
      -0.48,
    )
    for (let i = 0; i < 175; i++)
      circle(
        (i * 173) % 1280,
        (i * 211 + elapsed * (30 + (i % 7) * 26)) % 720,
        1 + (i % 3) * 0.4,
        i % 3 ? '#6395c8' : '#ebfbff',
      )
    safe -= d
    spawn -= d
    shot -= d
    const finger = pointers.values().next().value
    const dx = finger
      ? finger.x - x
      : Number(down('KeyD', 'ArrowRight')) - Number(down('ArrowLeft', 'KeyA'))
    const dy = finger
      ? finger.y - y - 36
      : Number(down('KeyS', 'ArrowDown')) - Number(down('ArrowUp', 'KeyW'))
    const speed = Math.min(finger ? 1 : Infinity, (545 * d) / Math.max(1, Math.hypot(dx, dy)))
    x = clamp(x + dx * speed, 40, 1240)
    y = clamp(y + dy * speed, boss ? 268 : 106, 662)
    if ((down('Space') || finger || click) && shot <= 0) {
      shot = weapon === 3 ? 0.11 : 0.15
      for (let j = 0; j < weapon; j++) bolts.push({ x: x + (j - (weapon - 1) / 2) * 22, y: y - 30 })
      fx(455, 132, 0.07, 'triangle')
    }
    if (spawn <= 0 && !boss) {
      const r = 24 + rand(20)
      rocks.push({
        x: 48 + rand(1184),
        y: -48,
        r,
        v: 113 + rand(98) + kills * 3,
        a: rand(30),
        hp: r > 36 ? 2 : 1,
      })
      spawn = 0.49 - kills * 0.007
    }
    if (boss) {
      boss.x = 640 + Math.sin((elapsed - boss.begin) * 1.25) * 440
      boss.y = 168 + Math.sin(elapsed * 2) * 17
      if (elapsed > boss.attack) {
        boss.attack = elapsed + 0.95
        const angle = Math.atan2(y - boss.y, x - boss.x)
        for (let i = -2; i <= 2; i++)
          fire.push({
            x: boss.x,
            y: boss.y,
            vx: Math.cos(angle + i * 0.29) * 234,
            vy: Math.sin(angle + i * 0.29) * 234,
          })
        fx(180, 52, 0.17)
      }
      motherShip()
    }
    for (const r of rocks) {
      r.y += d * r.v
      at(
        r.x,
        r.y,
        () => {
          poly('#9a8ca3', -33, -19, -8, -38, 25, -25, 38, 4, 20, 36, -22, 29, -39, 5)
          poly('#514f6e', -33, -12, -7, -26, 22, -21, 38, 4, 20, 36, -22, 29, -39, 5)
          circle(-8, 2, 13, '#33334f')
          circle(14, 12, 7, '#33334f')
          if (r.hp === 2) line('#f99049', 3, -21, 28, 0, 12, 3, -9, 21, -23)
        },
        r.r / 38,
        r.r / 38,
        elapsed + r.a,
      )
      if (Math.hypot(r.x - x, r.y - y) < r.r + 16) {
        r.hp = 0
        damage()
      }
    }
    for (const bolt of bolts) {
      bolt.y -= 875 * d
      rect(bolt.x - 3, bolt.y, 6, 25, '#86feff', 3)
      glow(bolt.x, bolt.y, 17, '#4aeaffb3')
      const r = rocks.find((a) => a.hp > 0 && Math.hypot(a.x - bolt.x, a.y - bolt.y) < a.r + 5)
      if (r) {
        bolt.y = -100
        if (--r.hp === 0) {
          kills++
          score += 100
          burst(r.x, r.y, '#ffbb74')
          fx(124, 36, 0.12)
          if (kills % 4 === 0) loot.push({ x: r.x, y: r.y })
        }
      } else if (boss && Math.abs(bolt.x - boss.x) < 125 && Math.abs(bolt.y - boss.y) < 42) {
        bolt.y = -100
        boss.hp--
        score += 10
        burst(bolt.x, boss.y, accent, 3)
        if (!boss.hp) {
          score += hp * 250
          return finish(true, '击毁母舰，航线已恢复')
        }
      }
    }
    for (const p of loot) {
      p.y += 133 * d
      glow(p.x, p.y, 49, '#23fcfd')
      circle(p.x, p.y, 17, '#c7ffff')
      text('+', p.x, p.y - 2, 30, '#14366c')
      if (Math.hypot(p.x - x, p.y - y) < 54) {
        p.y = 800
        hp = Math.min(4, hp + 1)
        weapon = Math.min(3, weapon + 1)
        score += 50
        fx()
      }
    }
    for (const p of fire) {
      p.x += p.vx * d
      p.y += p.vy * d
      glow(p.x, p.y, 30, '#ff2e68')
      circle(p.x, p.y, 9, '#ffb28a')
      if (Math.hypot(p.x - x, p.y - y) < 27) {
        p.y = 800
        damage()
      }
    }
    loot = loot.filter((p) => p.y < 755)
    rocks = rocks.filter((p) => p.y < 770 && p.hp > 0)
    bolts = bolts.filter((p) => p.y > 0)
    fire = fire.filter((p) => p.y < 760 && p.x > 0 && p.x < 1280)
    if (kills >= 24 && !boss) {
      rocks = []
      boss = { x: 640, y: 150, hp: 62, attack: elapsed + 1, begin: elapsed }
      note('警报 · 母舰进入航道')
      safe = 2
    }
    fighter()
    hud(
      (boss ? '母舰  ' + boss.hp + ' / 62' : '陨石  ' + kills + ' / 24') +
        '        武器  LV.' +
        weapon +
        '        ' +
        score +
        ' 分',
      '护盾  ' + hp + ' / 4',
    )
    if (elapsed < 5) hint('WASD  移动      按住空格射击，或拖动飞船', 640, 685)
    if (hp <= 0) finish(false, '护盾耗尽，击碎 ' + kills + ' 颗陨石')
  }
}
