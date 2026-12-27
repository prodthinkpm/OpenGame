function createGame() {
  const cols = 13,
    rows = 9,
    dirs = [-cols, cols, -1, 1],
    exit = cols * (rows - 1) - 2,
    startPos = cols + 1
  let depth = 1,
    turns = 0,
    hp = 14,
    potions = 2,
    energy = 3,
    attack = 3,
    room,
    pos,
    mobs,
    items,
    key,
    log
  const x = (i) => i % cols,
    y = (i) => Math.floor(i / cols)
  const dist = (i, j) => Math.abs(x(i) - x(j)) + Math.abs(y(i) - y(j))
  const px = (i) => 65 + x(i) * 65,
    py = (i) => 134 + y(i) * 65
  function build() {
    room = Array(cols * rows).fill(false)
    const stack = [startPos]
    room[startPos] = true
    while (stack.length) {
      const i = stack.at(-1)
      const choices = dirs.filter(
        (d) =>
          room[i + d * 2] === false &&
          dist(i, i + d * 2) === 2 &&
          x(i + d * 2) > 0 &&
          x(i + d * 2) < cols - 1,
      )
      if (!choices.length) {
        stack.pop()
        continue
      }
      const d = choices[rand(choices.length)]
      room[i + d] = room[i + d * 2] = true
      stack.push(i + d * 2)
    }
    for (let i = 0; i < room.length; i++)
      if (
        x(i) > 0 &&
        x(i) < cols - 1 &&
        y(i) > 0 &&
        y(i) < rows - 1 &&
        dirs.some((d) => room[i + d]) &&
        rand(3) === 0
      )
        room[i] = true
    const open = room.flatMap((v, i) => (v && i !== exit && dist(i, startPos) > 2 ? [i] : []))
    // The locked exit can be a cut vertex in a maze. Choose a key reachable without it.
    const accessible = new Set([startPos])
    for (const i of accessible)
      for (const d of dirs) if (room[i + d] && i + d !== exit) accessible.add(i + d)
    const candidates = open.filter((i) => accessible.has(i))
    const keyPos = candidates[rand(candidates.length)]
    open.splice(open.indexOf(keyPos), 1)
    const take = () => open.splice(rand(open.length), 1)[0]
    items = new Map(['药水', '利刃', '金币', '金币', '药水'].map((t) => [take(), t]))
    items.set(keyPos, '钥匙')
    mobs = Array.from({ length: depth + 3 }, (_, i) => ({ i: take(), hp: i === 0 ? 8 : 5, elite: i === 0 }))
    pos = startPos
    key = false
    log = '寻找金钥匙，再去绿色出口'
  }
  build()
  function harm(m, n) {
    m.hp -= n
    burst(px(m.i), py(m.i), '#ffbf59')
    if (m.hp <= 0) {
      score += 65
      energy = Math.min(3, energy + 1)
      log = '击败守卫，焰环能量 +1'
    } else log = '命中守卫　−' + n
    fx(220, 66)
  }
  // A single breadth-first pass gives every guard a route around walls.
  function endTurn() {
    turns++
    mobs = mobs.filter((m) => m.hp > 0)
    const distance = { [pos]: 0 },
      queue = [pos]
    for (const i of queue)
      for (const d of dirs) {
        if (room[i + d] && distance[i + d] === undefined) {
          distance[i + d] = distance[i] + 1
          queue.push(i + d)
        }
      }
    let damage = 0
    for (const m of mobs) {
      if (distance[m.i] === 1) {
        damage += m.elite ? 2 : 1
        continue
      }
      if (distance[m.i] > 5 || (!m.elite && turns % 2)) continue
      const move = dirs
        .map((d) => m.i + d)
        .find((i) => distance[i] < distance[m.i] && !mobs.some((a) => a.i === i))
      if (move !== undefined) m.i = move
    }
    if (damage) {
      hp -= damage
      log = '受到攻击　生命 −' + damage
      burst(px(pos), py(pos), '#f25e66')
      fx(112, 32)
    }
    if (hp <= 0) finish(false, '倒在第 ' + depth + ' 层，行动 ' + turns + ' 次')
  }
  function act(target) {
    if (!room[target]) return note('这里是石墙', 0.6)
    if (target === exit && !key) return note('需要金钥匙')
    const enemy = mobs.find((m) => m.i === target)
    if (enemy) harm(enemy, attack)
    else {
      pos = target
      const item = items.get(pos)
      if (item) {
        items.delete(pos)
        score += item === '金币' ? 150 : 40
        fx()
        if (item === '钥匙') key = true
        if (item === '药水') potions++
        if (item === '利刃') attack++
        log = '获得' + item + (item === '利刃' ? '，攻击 +1' : '')
        burst(px(pos), py(pos), accent)
      }
      if (pos === exit) {
        score += 250
        if (depth === 3) return finish(true, '逃离三层密窟，行动 ' + turns + ' 次')
        depth++
        hp = Math.min(14, hp + 4)
        energy = 3
        build()
        fx(260, 970, 0.4)
        return
      }
    }
    endTurn()
  }
  function pawn(i, player, elite) {
    const coat = player ? '#db4330' : elite ? '#a852d7' : '#4e9c6e'
    at(px(i), py(i), () => {
      oval(0, 22, 24, 7, '#061013cc')
      rect(-15, 4, 30, 18, coat, 4)
      rect(-18, -20, 36, 32, coat, 7)
      rect(-14, -13, 28, 18, '#0d1820', 5)
      for (const s of [-1, 1]) {
        rect(s * 7 - 2, -8, 4, 6, player ? '#ffcd53' : '#a2ff8d')
        rect(s * 11 - 5, 18, 10, 7, '#15222e')
        if (!player) poly('#fff4c1', s * 14, -10, s * 22, -26, s * 5, -17)
      }
      if (player) {
        poly('#f6eac5', 18, 16, 26, -14, 29, -8, 21, 17)
        rect(13, 10, 15, 4, '#ffa32c')
        circle(-20, 5, 6, '#ffad26')
        glow(-20, 5, 44, '#ffb02fb3')
      }
    })
  }
  return () => {
    backdrop('#030e11bf')
    panel(24, 100, 862, 598, '#071518fa')
    const cell = (p) => Math.floor((p.x - 32.5) / 65) + cols * Math.floor((p.y - 101.5) / 65)
    for (let i = 0; i < room.length; i++) {
      const a = px(i),
        b = py(i)
      if (!room[i]) {
        rect(a - 31, b - 30, 62, 61, '#152733', 5)
        rect(a - 31, b - 32, 62, 50, '#365056', 5)
        rect(a - 28, b - 31, 56, 4, '#63817c', 2)
        rect(a - 24, b + 6, 20 + (i % 4) * 6, 4, '#2b4447')
        if (i % 7 === 1) line('#1c3c34', 5, a - 15, b - 31, a - 7, b - 4, a - 15, b + 22)
        continue
      }
      const nearby = dist(i, pos) === 1
      rect(
        a - 31,
        b - 31,
        62,
        62,
        nearby ? (hover && cell(hover) === i ? '#62a78f' : '#365e55') : i % 3 ? '#202e38' : '#23373c',
        5,
      )
      if (i === exit) {
        rect(a - 22, b - 26, 44, 51, key ? accent : '#449687', 10)
        rect(a - 17, b - 20, 34, 45, '#0e342e', 8)
        text('↑', a, b, 28, accent)
        glow(a, b, 50, '#58fbb968')
      }
      const t = items.get(i)
      if (t)
        at(a, b, () => {
          if (t === '钥匙') {
            glow(0, 0, 40, '#ffc54f79')
            circle(-10, -6, 12, '#ffd13a')
            circle(-10, -6, 6, '#763f1b')
            line('#ffd13a', 6, -3, 0, 15, 18, 19, 12)
          } else if (t === '金币') {
            circle(0, 0, 15, '#c7800f')
            circle(0, -3, 13, '#ffdd65')
            rect(-2, -10, 4, 14, '#d89625')
          } else if (t === '药水') {
            rect(-6, -19, 12, 17, '#fac88a')
            circle(0, 5, 15, '#f35474')
            circle(-4, 0, 5, '#ffd8cf')
          } else {
            poly('#c6f7ff', -13, 6, 10, -19, 18, -21, 15, -11, -6, 11)
            line('#efab2f', 5, -18, 1, -3, 17)
          }
        })
    }
    for (const m of mobs) {
      pawn(m.i, false, m.elite)
      rect(px(m.i) - 20, py(m.i) - 31, (40 * m.hp) / (m.elite ? 8 : 5), 4, '#ff7889')
    }
    glow(px(pos), py(pos), 93, '#faba4855')
    pawn(pos, true)
    panel(910, 103, 343, 594)
    text('探险手记', 940, 146, 25, accent, 'left')
    text('生命   ' + hp + ' / 14', 940, 200, 22, 'white', 'left')
    rect(940, 230, 280, 11, '#533a46', 5)
    rect(940, 230, (280 * hp) / 14, 11, '#fb6980', 5)
    text('攻击  ' + attack + '         钥匙  ' + (key ? '已获得' : '未获得'), 940, 285, 21, 'white', 'left')
    text(log, 1082, 354, 20, '#ffda85')
    const potion = button(935, 407, 291, 66, 'Q  药水 × ' + potions + '　恢复 7')
    const ring = button(935, 486, 291, 66, 'E  焰环　' + energy + ' / 3', energy === 3)
    text('WASD 或点击相邻格', 1082, 603, 19, '#b8cdda')
    text('靠近攻击 · 焰环范围 2 格', 1082, 642, 19, '#b8cdda')
    hud('地宫  ' + depth + ' / 3        回合  ' + turns, score + ' 分')
    const dir = dirs.find((d, j) =>
      tap(['KeyW', 'KeyS', 'KeyA', 'KeyD'][j], ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'][j]),
    )
    if (potion || tap('KeyQ')) {
      if (!potions || hp === 14) return note(potions ? '生命已满' : '没有药水了')
      potions--
      hp = Math.min(14, hp + 7)
      log = '饮下药水'
      fx()
      endTurn()
    } else if (ring || tap('KeyE')) {
      if (energy < 3) return note('击败守卫可恢复能量')
      const targets = mobs.filter((m) => dist(m.i, pos) <= 2)
      if (!targets.length) return note('两格内没有敌人')
      energy = 0
      targets.forEach((m) => harm(m, 8))
      burst(px(pos), py(pos), '#ff8542', 60, 380)
      endTurn()
    } else if (dir) act(pos + dir)
    else if (hit(33, 102, 845, 585)) {
      if (dist(cell(click), pos) === 1) act(cell(click))
      else note('每回合移动一格', 0.7)
    }
  }
}
