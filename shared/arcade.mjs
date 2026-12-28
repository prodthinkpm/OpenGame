import lunar from './lunar-reactor.json' with { type: 'json' }

// Only these bundled Studio games can run inside the instant-play window.
// The community associations identify related genres, never executable paths.
export const arcade = [
  {
    id: 'wind',
    title: '风屿行者',
    subtitle: 'WINDWALKER',
    tags: ['冒险', '平台跳跃', '探索'],
    color: '#8fffe5',
    summary: '穿越浮空群岛，收集散落的风之碎片，唤醒沉睡的古老遗迹。',
    description:
      '用 A / D 或左右键移动，空格跳跃，空中再按一次可二段跳。集齐每片空域的 4 枚风晶，跃入金色星门。小心会升降的浮岛。',
  },
  {
    id: 'neon',
    title: '霓虹疾驰',
    subtitle: 'NEON DRIVE',
    tags: ['竞速', '街机', '赛博朋克'],
    color: '#66f8ff',
    summary: '在午夜环线上穿梭，收集电芯，冲过城市尽头的霓虹终点线。',
    description:
      '用 A / D、左右键或点击道路两侧变道。收集青色电芯，按空格或点击加速表冲刺，冲刺时可穿过车辆。在车身耐久耗尽前跑完 2 公里。',
  },
  {
    id: 'farm',
    title: '麦田小筑',
    subtitle: 'MEADOW DAYS',
    tags: ['模拟经营', '种田', '休闲'],
    color: '#ffe38d',
    summary: '打理一片小农场，在季节结束以前攒够修缮小屋的费用。',
    description:
      '选择种子，点击田地播种和收获。每天可给两块地浇水，让作物提前一天成熟。按当天集市订单收获可赚取额外金币，12 天内攒够 240 金修好小屋。',
  },
  {
    id: 'blade',
    title: '墨影江湖',
    subtitle: 'INK & STEEL',
    tags: ['动作', '武侠', '反应'],
    color: '#ffdb9e',
    summary: '看清敌人的来势，在水墨山巅用一把剑守住最后的关口。',
    description:
      '剑尖进入金圈时，按对应的 A / D、左右键或点击来剑一侧。越靠近剑客得分越高，过早出剑会失衡。守住三轮共 15 次进攻。',
  },
  {
    id: 'orbit',
    title: '孤星远航',
    subtitle: 'LONE ORBIT',
    tags: ['太空', '射击', '生存'],
    color: '#86e7ff',
    summary: '穿越行星环，收集陨石中的能源，击毁封锁航线的母舰。',
    description:
      '用 WASD 或方向键移动，按住空格射击。也可以拖动飞船自动开火。拾取青色能源升级武器、修复护盾，击碎 24 颗陨石后挑战母舰。',
  },
  { ...lunar[0], color: '#80f6ff' },
  {
    id: 'ember',
    title: '余烬密窟',
    subtitle: 'EMBER VAULT',
    tags: ['地牢', '回合制', '探索'],
    color: '#78f4c6',
    related: { art: 'crawl', repo: 'crawl/crawl' },
    summary: '在烛光中穿过三层随机地宫，寻找钥匙和藏在深处的宝藏。',
    description:
      '用方向键、WASD 或点击相邻格移动，撞击敌人即可攻击。行动后敌人才会靠近。拾取钥匙开启每层的绿门，善用药水和能击中周围敌人的焰环。',
  },
  {
    id: 'isles',
    title: '方屿工坊',
    subtitle: 'BLOCK ISLES',
    tags: ['沙盒', '建造', '探索'],
    color: '#ffe485',
    related: { art: 'luanti', repo: 'luanti-org/luanti' },
    summary: '采集方块，架起跨河栈桥，让商旅重新穿过山谷。',
    description:
      '选择工具后点击方块。挖取木头或石头，填平河道，让两面旗帜之间有一条相邻高度差不超过一层的陆路。可旋转视角、撤销操作，或进入自由建造。',
  },
  {
    id: 'forge',
    title: '熔流防线',
    subtitle: 'MOLTEN LINE',
    tags: ['自动化', '塔防', '策略'],
    color: '#ffc363',
    related: { art: 'mindustry', repo: 'Anuken/Mindustry' },
    summary: '接通矿脉与熔炉，用流水线的产出建立火力网，守住六波突袭。',
    description:
      '选择传送带，点击空地将黄矿接到右下方熔炉。线路可转弯，接通后自动产矿。在道路旁部署炮塔，点击已有炮塔升级。准备好后手动开启每一波。',
  },
  {
    id: 'tides',
    title: '潮汐城邦',
    subtitle: 'TIDAL REALMS',
    tags: ['策略', '回合制', '经营'],
    color: '#ffdc83',
    related: { art: 'unciv', repo: 'yairm210/Unciv' },
    summary: '在群岛上拓展疆域，与邻邦竞逐，为海上商旅建起大灯塔。',
    description:
      '每回合选择一块相邻陆地扩张，或在领土上兴建农庄、商港、书院。平衡粮食、金币和学识，抢在红方之前发展，在 20 回合内建成大灯塔。',
  },
].map((game) => ({
  ...game,
  art: game.related?.art ?? game.id,
  version: game.version ?? (game.related ? '1.0.0' : '1.1.0'),
}))

export function arcadeFor(game) {
  return arcade.find((a) =>
    a.related
      ? game.source === 'community' &&
        a.related.art === game.id &&
        a.related.repo.toLowerCase() === game.repo.toLowerCase()
      : game.source === 'studio' && a.id === game.id,
  )
}
