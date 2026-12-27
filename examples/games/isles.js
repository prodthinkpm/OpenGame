function configureMenu() {
  const free = $('#extra')
  free.hidden = false
  free.textContent = '自由建造'
  free.onclick = () => start('free')
}
function createGame(option) {
  const free = option === 'free'
  const storage = 'isles-creative-1'
  const colors = [
    ['#65e6f6', '#359cc6', '#297ab0'],
    ['#aada57', '#739638', '#4d762f'],
    ['#ffcb7b', '#be8044', '#955735'],
    ['#c6cedf', '#8596b1', '#5b6989'],
    ['#fb9984', '#bf5f4e', '#944452'],
  ]
  const flags = [37, 43],
    names = ['挖取', '草地', '木材', '岩石', '砖瓦']
  const cells = Array.from({ length: 81 }, (_, i) => i),
    cx = (i) => i % 9,
    cy = (i) => Math.floor(i / 9)
  function terrain(i) {
    const x = cx(i),
      y = cy(i)
    if (x >= 3 && x <= 5) return []
    if (y === 4 || y === 5) return [1]
    if ((x === 1 || x === 7) && [1, 2, 7, 8].includes(y)) return [1, 2, 2]
    if ((i * 37) % 11 < 4) return [1, 3]
    return [1]
  }
  const saved = free ? load(storage, null) : null
  let land =
    Array.isArray(saved) &&
    saved.length === 81 &&
    saved.every((a) => Array.isArray(a) && a.length <= 5 && a.every((t) => [1, 2, 3, 4].includes(t)))
      ? saved
      : cells.map(terrain)
  let stock = [0, 0, 0, 0, 0],
    tool = 0,
    rotation = 0,
    edits = 0
  const history = []
  const rotate = (i) => cy(i) + (8 - cx(i)) * 9
  const neighbours = (i) =>
    [i - 1, i + 1, i - 9, i + 9].filter(
      (j) => land[j] && Math.abs(cx(i) - cx(j)) + Math.abs(cy(i) - cy(j)) === 1,
    )
  function connected() {
    const reached = new Set([flags[0]])
    for (const i of reached)
      for (const j of neighbours(i)) {
        if (land[j].length && Math.abs(land[j].length - land[i].length) <= 1) reached.add(j)
      }
    return reached.has(flags[1])
  }
  function edit(i) {
    const here = land[i],
      h = here.length
    if (!free && flags.includes(i)) return note('保留旗帜所在的方块')
    if (!tool && !h) return note('水面下没有可挖的方块')
    if (tool && h >= 5) return note('已达到高度上限')
    if (!free && tool && !stock[tool]) return note('先挖取' + names[tool] + '方块')
    history.push({ i, before: [...here], stock: [...stock] })
    if (history.length > 100) history.shift()
    if (tool) {
      here.push(tool)
      stock[tool]--
      fx(210, 315)
    } else {
      stock[here.pop()]++
      fx(144, 62)
    }
    edits++
    if (free) save(storage, land)
    else if (connected()) {
      score = Math.max(100, 1400 - edits * 30)
      finish(true, '两岸已连通，共操作 ' + edits + ' 次')
      configureMenu()
    }
  }
  function block(x, y, t, selected) {
    const [top, left, right] = colors[t]
    const h = t ? 29 : 12
    at(x, y, () => {
      poly(left, -46, 0, 0, 22, 0, 23 + h, -46, h)
      poly(right, 46, 0, 0, 22, 0, 23 + h, 46, h)
      poly(selected ? '#fffac5' : top, -46, 0, 0, -22, 46, 0, 0, 22)
      line('#ffffff55', 2, -45, 0, 0, 21, 45, 0)
      if (t === 0) {
        const a = Math.sin(elapsed * 2 + x) * 6
        line('#f5fffecc', 2, a - 14, -5, a, 1)
        line('#f5fffe88', 3, 2, 4, 14, 9)
      } else if (t === 1) {
        poly('#a6703d', -46, 8, 0, 30, 0, 51, -46, 29)
        poly('#834e2d', 0, 30, 46, 8, 46, 29, 0, 51)
        for (let j = 0; j < 3; j++) line('#d0eb69', 3, -19 + j * 10, 0, -12 + j * 10, 3)
      } else if (t === 2) {
        for (let a = 1; a <= 3; a++) {
          line('#9a5b30', 2, -46 + a * 11, a * 5.5, -46 + a * 11, a * 5.5 + 26)
          line('#e89a49', 1, -a * 10, 0, 0, -a * 5, a * 10, 0, 0, a * 5, -a * 10, 0)
        }
      } else {
        line('#00000029', 2, 0, 22, 0, 51)
        line('#00000020', 2, 12, 0, 28, 7)
      }
      if (selected) line('#fffbc3', 4, -45, 0, 0, -21, 45, 0, 0, 21, -45, 0)
    })
  }
  return () => {
    backdrop('#24172580')
    rect(0, 0, 1280, 720, gradient('#ffbb8d52', '#122a50de'))
    const view = cells
      .map((k) => {
        let i = k
        for (let n = 0; n < rotation; n++) i = rotate(i)
        const a = cx(k),
          b = cy(k)
        return { i, x: 457 + (a - b) * 46, y: 247 + (a + b) * 22, z: a + b }
      })
      .sort((a, b) => a.z - b.z)
    const target = (p) =>
      p &&
      view.findLast(({ i, x, y }) => {
        const dx = Math.abs(p.x - x),
          dy = p.y - y + land[i].length * 29
        return (
          dx <= 46 && dy >= -22 + (dx * 22) / 46 && dy <= 22 - (dx * 22) / 46 + (land[i].length ? 29 : 0)
        )
      })
    const sel = target(hover)
    for (const cell of view) {
      const { i, x, y } = cell,
        a = land[i]
      block(x, y, 0, sel === cell && !a.length)
      a.forEach((t, j) => block(x, y - (j + 1) * 29, t, sel === cell && j === a.length - 1))
      if (flags.includes(i) && !free) {
        const top = y - 29
        line('#493432', 5, x, top, x, top - 77)
        poly(
          flags[0] === i ? '#ff5438' : '#3547ec',
          x,
          top - 77,
          x + 49,
          top - 65,
          x + 26,
          top - 47,
          x,
          top - 51,
        )
        circle(x, top - 78, 5, '#fff8c0')
      }
    }
    if (sel) canvas.style.cursor = 'pointer'
    panel(906, 104, 347, 590)
    text(free ? '创作工具' : '搭建栈桥', 938, 148, 26, accent, 'left')
    const options = free ? 5 : 4
    for (let i = 0; i < options; i++) {
      const yy = 183 + i * 66
      if (
        button(
          929,
          yy,
          300,
          54,
          i + 1 + '   ' + names[i] + (i && !free ? '     × ' + stock[i] : ''),
          i === tool,
        ) ||
        tap('Digit' + (i + 1))
      )
        tool = i
    }
    if (!free) {
      text('先挖两岸的方块，再点水面填河', 1079, 477, 18, '#fff4cb')
      text('连接两旗，台阶相差最多一层', 1079, 510, 18, '#c5d5e9')
    }
    if (button(929, 553, 144, 57, '旋转  R') || tap('KeyR')) rotation = (rotation + 1) % 4
    if (
      (button(1085, 553, 144, 57, '撤销  Z', false, history.length > 0) || tap('KeyZ')) &&
      history.length
    ) {
      const last = history.pop()
      stock = last.stock
      land[last.i] = last.before
      edits--
      if (free) save(storage, land)
    }
    if (button(929, 626, 300, 45, free ? '回到挑战' : '切换自由建造')) return start(free ? 'reset' : 'free')
    hud(free ? '自由建造     本机自动保存' : '山谷渡口    /    连通两面旗帜', '操作  ' + edits + ' 次')
    const picked = target(click)
    if (picked && click.x < 906 && click.y > 84) edit(picked.i)
  }
}
