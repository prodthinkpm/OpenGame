function createGame() {
  const size = 72,
    cols = 12,
    core = 95,
    mines = [84, 33]
  const x = (i) => 62 + (i % cols) * size,
    y = (i) => 141 + Math.floor(i / cols) * size
  const tiles = Array.from({ length: 96 }, (_, i) => i)
  const road = [
    24, 25, 26, 27, 39, 51, 63, 64, 65, 66, 67, 55, 43, 31, 19, 20, 21, 22, 34, 46, 58, 70, 71, 83, 95,
  ]
  const belts = new Set(),
    towers = new Map(),
    shots = []
  let routes = [],
    tool = 0,
    wave = 0,
    ore = 68,
    hp = 12,
    active = false,
    waveTime = 0,
    left = 0,
    next = 0,
    production = 0,
    units = []
  function connect() {
    const queue = [core],
      to = new Map()
    for (const i of queue) {
      for (const j of [i + 12, i - 12, i + 1, i - 1]) {
        if (
          (belts.has(j) || mines.includes(j)) &&
          !to.has(j) &&
          Math.hypot(x(j) - x(i), y(j) - y(i)) === size
        ) {
          to.set(j, i)
          if (belts.has(j)) queue.push(j)
        }
      }
    }
    routes = mines
      .filter((i) => to.has(i))
      .map((i) => {
        const path = [i]
        while (i !== core) {
          i = to.get(i)
          path.push(i)
        }
        return path
      })
  }
  function build(i) {
    if (road.includes(i) || mines.includes(i)) return note('矿脉与公路上不能建造')
    const t = towers.get(i)
    if (tool === 3) {
      if (t) {
        ore += active ? Math.floor(t.cost * 0.75) : t.cost
        towers.delete(i)
      }
      if (belts.delete(i)) ore++
    } else if (t) {
      const upgrade = 14 * t.level
      if (t.level >= 3) return note('炮塔已升到满级')
      if (ore < upgrade) return note('升级需要 ' + upgrade + ' 矿')
      ore -= upgrade
      t.cost += upgrade
      t.level++
      note('升级至 ' + t.level + ' 级')
    } else {
      if (belts.has(i)) return
      const cost = [1, 20, 28][tool]
      if (ore < cost) return note('矿石不足，可回收已有设施')
      ore -= cost
      if (!tool) belts.add(i)
      else towers.set(i, { type: tool, cost, level: 1, angle: -1.6, cd: 0 })
    }
    const before = routes.length
    connect()
    if (routes.length > before) note('线路接通！战斗中自动产矿')
    fx(185, 290, 0.09)
  }
  function advance(d) {
    production += d * routes.length * 2.4
    ore += Math.floor(production)
    production %= 1
    waveTime += d
    if (left > 0 && waveTime >= next) {
      const heavy = left % 5 === 0
      const max = (13 + wave * 6) * (heavy ? 2 : 1)
      units.push({ at: 0, x: x(24), y: y(24), hp: max, max, heavy, slow: 0 })
      next = waveTime + 0.81 - wave * 0.035
      left--
    }
    for (const u of units) {
      u.slow -= d
      u.at += d * (1.45 + 0.13 * wave) * (u.heavy ? 0.76 : 1) * (u.slow > 0 ? 0.48 : 1)
      if (u.at >= road.length - 1) {
        hp -= u.heavy ? 3 : 1
        u.hp = 0
        fx(110, 36)
        continue
      }
      const k = Math.floor(u.at),
        t = u.at - k
      u.x = x(road[k]) * (1 - t) + x(road[k + 1]) * t
      u.y = y(road[k]) * (1 - t) + y(road[k + 1]) * t
    }
    for (const [i, t] of towers) {
      t.cd -= d
      const target = units
        .filter((u) => u.hp > 0 && Math.hypot(u.x - x(i), u.y - y(i)) < 140 + 16 * t.level)
        .sort((a, b) => b.at - a.at)[0]
      if (!target) continue
      t.angle = Math.atan2(target.y - y(i), target.x - x(i))
      if (t.cd > 0) continue
      t.cd = t.type === 1 ? 0.41 : 0.63
      shots.push({ i, x: target.x, y: target.y, life: 0.125, type: t.type })
      if (t.type === 2) target.slow = 1.25
      target.hp -= (t.type === 1 ? 6 : 4) * t.level
      fx(t.type === 1 ? 160 : 310, 57, 0.07, 'triangle')
      if (target.hp <= 0) {
        ore++
        score += 10
        burst(target.x, target.y, '#ff925a')
      }
    }
    units = units.filter((u) => u.hp > 0)
    if (hp <= 0) return finish(false, '熔炉失守，坚持至第 ' + wave + ' 波')
    if (!left && !units.length) {
      active = false
      score += 100
      ore += 10
      if (wave === 6) return finish(true, '工厂守住了全部六波突袭')
      note('防线稳固　奖励 10 矿')
    }
  }
  return (d) => {
    backdrop('#180e0be3')
    if (active) advance(d)
    if (!playing) return
    panel(17, 97, 884, 586, '#22202afa')
    let pointed
    for (const i of tiles) {
      const a = x(i),
        b = y(i),
        path = road.includes(i),
        selected = inside(hover, a - 36, b - 36, size, size)
      if (selected) pointed = i
      rect(a - 35, b - 35, 70, 70, path ? '#665040' : selected ? '#565667' : '#32323f', 6)
      if (path) {
        rect(a - 27, b - 27, 54, 54, '#4f4039', 8)
        const j = road[road.indexOf(i) + 1] ?? i
        at(a, b, () => line('#c69750', 4, -5, -9, 5, 0, -5, 9), 1, 1, Math.atan2(y(j) - b, x(j) - a))
      } else for (const s of [-1, 1]) circle(a + s * 27, b - 27, 2, '#676575')
      if (belts.has(i)) {
        rect(a - 18, b - 18, 36, 36, '#101722', 4)
        for (const j of [i - 12, i + 12, i - 1, i + 1])
          if ((belts.has(j) || mines.includes(j) || j === core) && Math.abs(x(j) - a) <= size) {
            line('#131620', 36, a, b, x(j), y(j))
          }
      }
      if (mines.includes(i)) {
        glow(a, b, 45, '#ffbb3388')
        poly('#f58c23', a - 24, b + 10, a - 13, b - 23, a + 10, b - 17, a + 25, b + 14, a, b + 22)
        poly('#ffde69', a - 24, b + 10, a - 13, b - 23, a + 10, b - 17, a, b + 4)
        text('矿', a, b + 2, 21, '#582718')
      }
      if (i === core) {
        rect(a - 29, b - 29, 58, 58, '#ce5622', 9)
        glow(a, b, 42, '#ffb624')
        text('炉', a, b, 28)
      }
      if (towers.has(i)) {
        const t = towers.get(i),
          col = t.type === 1 ? accent : '#6adfff'
        if (selected) circle(a, b, 140 + 16 * t.level, '#ffffff13')
        rect(a - 25, b - 24, 50, 49, '#111423', 9)
        circle(a, b, 20, col)
        at(
          a,
          b,
          () => {
            rect(-11, -10, 48, 20, '#212a39', 6)
            rect(16, -5, 23, 10, col)
          },
          1,
          1,
          t.angle,
        )
        text(t.level, a, b, 16)
      }
    }
    for (const route of routes) {
      for (let j = 1; j < route.length; j++) {
        const a = route[j - 1],
          b = route[j],
          t = (elapsed * 2) % 1
        line('#7c5b28', 12, x(a), y(a), x(b), y(b))
        rect(x(a) + (x(b) - x(a)) * t - 7, y(a) + (y(b) - y(a)) * t - 7, 14, 14, accent, 3)
      }
    }
    for (const u of units) {
      at(
        u.x,
        u.y,
        () => {
          circle(0, 0, 19, '#261321')
          poly(u.slow > 0 ? '#74c8ff' : '#e3435d', -17, 0, -8, -15, 9, -15, 17, 0, 8, 15, -8, 15)
          rect(-10, -4, 20, 7, '#270e21')
          rect(-6, -3, 12, 4, '#fff2c2')
          rect(-20, -26, (40 * u.hp) / u.max, 4, '#ff6479')
        },
        u.heavy ? 1.23 : 0.95,
      )
    }
    for (const s of shots) line(s.type === 1 ? '#ffce86' : '#7afafa', 4, x(s.i), y(s.i), s.x, s.y)
    for (let j = shots.length - 1; j >= 0; j--) if ((shots[j].life -= d) <= 0) shots.splice(j, 1)
    panel(920, 99, 337, 584, '#191c29f7')
    text('工程台', 948, 139, 25, accent, 'left')
    for (const [j, label] of [
      '1   传送带　   1 矿',
      '2   速射炮　 20 矿',
      '3   冰冻塔　 28 矿',
      '4   回收设施',
    ].entries()) {
      if (button(941, 176 + j * 69, 295, 57, label, j === tool) || tap('Digit' + (j + 1))) tool = j
    }
    const target = towers.get(pointed)
    text(
      target
        ? target.level === 3
          ? '炮塔已满级'
          : '点击升级，消耗 ' + target.level * 14 + ' 矿'
        : routes.length
          ? '已接通 ' + routes.length + ' 条产线'
          : '沿底行铺设传送带',
      1088,
      478,
      20,
      accent,
    )
    text(routes.length ? '开战产矿，点炮塔升级' : '连接左下黄矿与熔炉', 1088, 514, 18, '#d2d3dc')
    if (
      (button(
        941,
        565,
        295,
        83,
        active ? '抵御中  ·  余 ' + (left + units.length) : '开始第 ' + (wave + 1) + ' 波',
        !active,
        !active,
      ) ||
        tap('Space')) &&
      !active
    ) {
      if (!routes.length) return note('先接通一条产线')
      if (!towers.size) return note('先在公路旁建造炮塔')
      active = true
      wave++
      waveTime = next = 0
      left = 6 + wave * 2
      fx()
    }
    hud(
      '波次  ' + wave + ' / 6        矿石  ' + ore + '        熔炉  ' + Math.max(0, hp) + ' / 12',
      score + ' 分',
    )
    if (hit(26, 105, size * 12, size * 8)) {
      const i = Math.floor((click.x - 26) / size) + Math.floor((click.y - 105) / size) * 12
      build(i)
    }
  }
}
