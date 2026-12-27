function createGame() {
  const crops = [
    { name: '小麦', cost: 2, time: 2, sale: 6, color: '#ffda57' },
    { name: '南瓜', cost: 6, time: 3, sale: 16, color: '#ff9337' },
    { name: '蓝莓', cost: 9, time: 4, sale: 26, color: '#91beff' },
  ]
  let day = 1,
    money = 15,
    selected = 0,
    water = 2
  const plots = Array(12).fill(null)
  function sprout(type, age) {
    const col = crops[type].color
    oval(0, 26, 39, 9, '#3a160c77')
    for (let i = -1; i <= 1; i++) {
      at(
        i * 20,
        22,
        () => {
          line('#326436', 5, 0, 0, 0, -39)
          poly('#67ac37', 0, -3, -17, -11, -22, -26, -6, -22, 3, -14)
          poly('#acd940', 0, -4, 8, -23, 24, -25, 18, -10)
          if (age < 1) return
          if (type === 0) {
            line('#e5a933', 4, 0, -12, 0, -55)
            for (let h = 0; h < 3; h++) {
              oval(-4, -31 - h * 9, 5, 7, '#edaa29')
              oval(4, -35 - h * 9, 5, 7, col)
            }
            oval(0, -60, 4, 9, '#fff394')
          }
          if (type === 1 && !i) {
            rect(-3, -54, 8, 23, '#89bf43', 3)
            for (const side of [-1, 1]) {
              oval(side * 18, -20, 19, 22, '#de5e1c')
              oval(side * 13, -22, 16, 22, col)
            }
            oval(0, -22, 14, 23, '#f67a20')
            oval(-3, -32, 6, 7, '#ffbe4c')
          }
          if (type === 2) {
            for (const [a, b] of [
              [-7, -38],
              [6, -40],
              [0, -27],
            ]) {
              circle(a, b, 10, '#4252a7')
              circle(a, b - 4, 8, '#6874e4')
              circle(a - 3, b - 7, 3, col)
            }
          }
        },
        age,
        age,
        i * 0.16,
      )
    }
  }
  function tend(i, x, y) {
    const p = plots[i],
      seed = crops[selected]
    if (!p) {
      if (money < seed.cost) return note('金币不足，先收获成熟的作物')
      if (day + seed.time - 1 > 12) return note('来不及成熟了，试试别的种子')
      plots[i] = { type: selected, due: day + seed.time }
      money -= seed.cost
      fx(200, 270)
    } else if (day >= p.due) {
      const gain = crops[p.type].sale + (p.type === (day - 1) % 3 ? 4 : 0)
      money += gain
      plots[i] = null
      burst(x, y, '#ffe15e', 24)
      note('收获' + crops[p.type].name + '　+' + gain + ' 金', 0.8)
      fx(540, 1130)
    } else if (p.watered) return note('这块地已经浇过水了')
    else if (!water) return note('今天的水用完了，明天再来吧')
    else {
      p.due--
      p.watered = true
      water--
      burst(x, y, '#83ddff')
      fx(440, 630)
    }
  }
  return () => {
    backdrop('#1a271737')
    rect(0, 215, 1280, 505, gradient('#18230f00', '#111e10ca', 215, 505))
    panel(40, 151, 826, 536, '#3f281be6', 24)
    rect(48, 155, 810, 520, '#98b744', 21)
    for (let i = 0; i < 12; i++) {
      const x = 64 + (i % 4) * 196,
        y = 171 + Math.floor(i / 4) * 166
      if (hit(x, y, 182, 152)) tend(i, x + 90, y + 70)
      const p = plots[i],
        ready = p && p.due <= day,
        over = inside(hover, x, y, 182, 152)
      if (over) canvas.style.cursor = 'pointer'
      rect(x, y, 182, 152, over ? '#fffbe7' : ready ? '#ffe067' : '#648132', 18)
      rect(x + 4, y + 4, 174, 141, '#502d19', 15)
      rect(x + 4, y + 4, 174, 133, gradient('#be7746', '#96512f', y, 155), 13)
      for (let j = 0; j < 5; j++) {
        const yy = y + 17 + j * 22
        rect(x + 15, yy, 150, 11, '#4819084d', 7)
        rect(x + 15, yy + 10, 150, 3, '#ffc37e47', 2)
        circle(x + 25 + ((j * 51 + i * 13) % 132), yy + 3, 4, '#db955a')
      }
      if (!p) {
        circle(x + 91, y + 71, 25, '#49281877')
        text('+', x + 91, y + 68, 37, '#ffe9bf')
      } else {
        const seed = crops[p.type]
        at(x + 91, y + 66, () => sprout(p.type, ready ? 1 : 0.45 + 0.43 * (1 - (p.due - day) / seed.time)))
        rect(x + 18, y + 100, 146, 34, ready ? '#ffe997' : '#432212de', 12)
        text(
          ready
            ? '收获  +' + (seed.sale + ((day - 1) % 3 === p.type ? 4 : 0))
            : p.watered
              ? '已浇水 · ' + (p.due - day) + ' 天'
              : '浇水 · ' + (p.due - day) + ' 天',
          x + 91,
          y + 117,
          18,
          ready ? '#5d331c' : '#fff3d7',
        )
      }
    }
    panel(893, 111, 353, 576, '#202719f5', 22)
    text('种子铺', 926, 151, 27, '#fff4ca', 'left')
    text('浇水  ' + water + ' / 2', 1212, 151, 20, '#99e3ff', 'right')
    crops.forEach((seed, i) => {
      const y = 190 + i * 107
      if (hit(914, y, 311, 94)) {
        selected = i
        fx(320, 415)
      }
      const active = selected === i
      rect(914, y, 311, 94, active ? '#fbe4ab' : inside(hover, 914, y, 311, 94) ? '#565b40' : '#383e2b', 12)
      at(965, y + 50, () => sprout(i, 1), 0.77)
      text(seed.name + '    ' + seed.cost + ' 金', 1020, y + 31, 23, active ? '#55341b' : '#fff3d6', 'left')
      text(
        seed.time + ' 天成熟　售价 ' + seed.sale,
        1020,
        y + 66,
        18,
        active ? '#855e30' : '#d7dbb8',
        'left',
      )
    })
    text('今日集市　' + crops[(day - 1) % 3].name + ' 每份 +4 金', 1069, 540, 21, accent)
    hud('第 ' + day + ' / 12 天        金币  ' + money + ' / 240', '修缮小屋')
    score = money
    if (money >= 240) return finish(true, '第 ' + day + ' 天修好了小屋')
    if (button(914, 585, 311, 74, day === 12 ? '结束本季' : '结束当天   →', true) || tap('Space')) {
      if (day === 12) return finish(false, '收获季已结束，修缮费还差 ' + (240 - money) + ' 金')
      day++
      water = 2
      fx(290, 510)
    }
  }
}
