function createGame() {
  const map = [],
    resources = ['粮食', '金币', '学识'],
    buildings = ['农庄', '商港', '书院']
  const wealth = [12, 14, 0]
  let turn = 1,
    selected,
    acted = false,
    peace = 0,
    rival = 0
  for (let q = -4; q <= 4; q++)
    for (let r = -4; r <= 4; r++) {
      if (Math.abs(q + r) > 4) continue
      const sea =
        ((q === -4 || q === 4 || Math.abs(r) === 4 || Math.abs(q + r) === 4) && (q + r * 5) % 3 !== 0) ||
        (q === 0 && Math.abs(r) === 1)
      const owner = r === 0 && Math.abs(q) === 2 ? Math.sign(q) : 0
      const t = {
        q,
        r,
        x: 452 + Math.sqrt(3) * 40.6667 * (q + r / 2),
        y: 374 + 61 * r,
        owner,
        sea,
        terrain: rand(3),
        building: owner ? 3 : -1,
      }
      if (owner === -1) selected = t
      map.push(t)
    }
  function adjacent(t, u) {
    return Math.abs(t.q - u.q) + Math.abs(t.r - u.r) + Math.abs(t.q + t.r - u.q - u.r) === 2
  }
  const coast = (t) => map.some((u) => adjacent(t, u) && u.sea)
  const border = (t, side) => !t.owner && !t.sea && map.some((u) => u.owner === side && adjacent(t, u))
  const owned = () => map.filter((t) => t.owner === -1)
  function income() {
    const gain = [3, 3, 1]
    for (const t of owned()) {
      if (t.building !== 3) gain[t.terrain]++
      if (t.building >= 0 && t.building !== 3) gain[t.building] += t.building === 1 ? 5 : 3
    }
    return gain
  }
  function spend(cost) {
    if (cost.some((v, i) => wealth[i] < v)) {
      note('资源不足，下一回合将获得产出')
      return false
    }
    cost.forEach((v, i) => (wealth[i] -= v))
    acted = true
    fx(245, 690)
    burst(selected.x, selected.y, '#ffdb7c')
    return true
  }
  function next() {
    income().forEach((v, i) => (wealth[i] += v))
    if (!peace) {
      if (turn % 2 === 0) {
        const choices = map.filter((t) => border(t, 1)).sort((a, b) => a.q - b.q)
        if (choices.length) choices[0].owner = 1
      }
      rival += map.filter((t) => t.owner === 1).length
    } else peace--
    if (turn === 20 || rival >= 90)
      return finish(false, rival >= 90 ? '红方率先建起灯塔' : '航海季结束，灯塔尚未完工')
    turn++
    acted = false
    fx(300, 420)
  }
  function hex(x, y, size, col, edge) {
    const pts = []
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * (i + 0.5)
      pts.push(x + size * Math.cos(a), y + size * Math.sin(a))
    }
    poly(col, ...pts)
    if (edge) line(edge, 3, ...pts, pts[0], pts[1])
  }
  function house(x, y, side, s) {
    at(
      x,
      y,
      () => {
        rect(-12, -7, 24, 20, '#ffe4b4')
        poly(side < 0 ? '#2478b3' : '#b94032', -17, -6, 0, -22, 17, -6)
        rect(-4, 1, 8, 12, '#70452b')
        rect(0, -34, 2, 15, '#5c3923')
        poly(side < 0 ? '#0b7ada' : '#ed3221', 2, -34, 17, -29, 2, -23)
      },
      s,
    )
  }
  function scenery(t) {
    const { x, y, building: b, owner: o } = t
    const outline =
      t === selected
        ? '#fffad3'
        : o === 1
          ? '#c54a3b'
          : o === -1
            ? '#1474ce'
            : border(t, -1)
              ? '#86fbea'
              : null
    hex(x, y + 5, 40, t.sea ? '#286a9c' : '#815e3c')
    hex(
      x,
      y,
      40,
      t.sea
        ? '#3c9dc7'
        : o === 1
          ? '#e79d7c'
          : o === -1
            ? '#96dace'
            : ['#bec969', '#efd188', '#b6c6bc'][t.terrain],
      outline,
    )
    if (t.sea) {
      for (let i = -1; i <= 1; i++) {
        const k = x + Math.sin(elapsed * 2 + t.q + i) * 4
        line('#91d3dc', 2, k - 10, y + i * 8, k - 3, y + i * 8 + 2, k + 10, y + i * 8 - 2)
      }
    } else if (b === 3) {
      house(x - 12, y + 5, o, 0.79)
      house(x + 12, y + 5, o, 0.79)
      house(x, y - 4, o, 1)
    } else if (b >= 0) {
      house(x, y - 6, o, 0.8)
      text(buildings[b], x, y + 18, 16, '#133b4c')
    } else if (t.terrain === 0) {
      for (const j of [-1, 0, 1]) {
        const a = x + j * 12
        rect(a - 2, y, 4, 14, '#90532b')
        poly(j ? '#488045' : '#1e6448', a - 12, y + 5, a, y - 17 - (j ? 0 : 9), a + 12, y + 5)
      }
    } else if (t.terrain === 1) {
      for (let j = -1; j <= 1; j++) {
        const a = x + j * 12
        line('#aa7525', 3, a, y + 16, a, y - 11)
        oval(a, y - 8, 5, 10, '#e9942a')
      }
    } else {
      poly('#66768a', x - 23, y + 14, x - 2, y - 23, x + 22, y + 14)
      poly('#f3f3e7', x - 11, y - 7, x - 2, y - 23, x + 8, y - 7)
    }
  }
  return () => {
    rect(0, 0, 1280, 720, gradient('#194f77', '#0b344c'))
    for (let j = 0; j < 160; j++) {
      const x = (j * 33 + elapsed * 5) % 938,
        y = (j * 97) % 720
      line('#87c8d733', 2, x, y, x + 17, y + 2, x + 39, y)
    }
    for (const t of map) scenery(t)
    const nearest = (p) =>
      p &&
      map.find((t) => {
        const dx = Math.abs(t.x - p.x),
          dy = Math.abs(t.y - p.y)
        return dx <= 35.2 && dy + dx / Math.sqrt(3) <= 40.6667
      })
    if (nearest(hover)) canvas.style.cursor = 'pointer'
    if (nearest(click)) selected = nearest(click)
    const t = selected,
      land = owned().length,
      canExpand = border(t, -1)
    const farm = t.owner === -1 && t.building === -1
    const gain = income()
    score = land * 100 + wealth[2] * 10
    panel(857, 104, 399, 583, '#112437f7')
    text('大灯塔', 885, 143, 27, accent, 'left')
    text('红方进度  ' + rival + ' / 90', 1228, 143, 18, '#ff9982', 'right')
    text('需要 6 块领土、35 金币和 32 学识', 885, 185, 19, '#cce9ef', 'left')
    for (let i = 0; i < 3; i++) {
      const a = 931 + i * 125
      text(resources[i], a, 234, 18, '#a4c4cf')
      text(wealth[i] + '  +' + gain[i], a, 265, 22, 'white')
    }
    line('#3f5463', 1, 885, 296, 1228, 296)
    const status = t.sea
      ? '近海'
      : t.owner === 1
        ? '红方领地'
        : t.building === 3
          ? '蓝方首都'
          : t.building >= 0
            ? buildings[t.building]
            : t.owner === -1
              ? '蓝方空地'
              : canExpand
                ? '可以扩张'
                : '距离过远'
    const type = t.sea ? '不可占领' : (coast(t) ? '沿海 · ' : '') + resources[t.terrain] + ' +1'
    text(status + '    ' + (t.building === 3 ? '点击青色边界扩张' : type), 1055, 329, 20, '#fff0c6')
    if (farm) {
      buildings.forEach((name, i) => {
        const ok = i !== 1 || coast(t)
        if (
          button(881 + i * 119, 360, 112, 63, name + (ok ? ' 6金' : ' 限海'), false, !acted && ok, 17) &&
          spend([0, 6, 0])
        )
          t.building = i
      })
    } else if (
      button(883, 360, 346, 63, '扩张领土　 6 粮', canExpand && !acted, !acted && canExpand) &&
      spend([6, 0, 0])
    )
      t.owner = -1
    if (
      button(
        883,
        435,
        346,
        50,
        peace ? '停战中　' + peace + ' 回合' : '缔约停战 3 回合　 9 金',
        false,
        !acted && !peace,
        19,
      ) &&
      spend([0, 9, 0])
    )
      peace = 3
    if (button(883, 498, 346, 55, '建成大灯塔', false, !acted) && !acted) {
      if (land < 6) return note('至少需要 6 块领土')
      if (spend([0, 35, 32])) {
        score += 1000 + (20 - turn) * 100
        return finish(true, '第 ' + turn + ' 回合，灯塔照亮了海峡')
      }
    }
    if (button(883, 575, 346, 79, acted ? '行动完成 · 下一回合' : '结束回合   →', true) || tap('Space'))
      next()
    hud(
      '回合  ' + turn + ' / 20      蓝方领土  ' + land + ' / 6',
      acted ? '本回合已行动' : '每回合可行动一次',
    )
    hint('青边可扩张  ·  蓝边可建设  ·  空格结束回合', 441, 684, 535)
  }
}
