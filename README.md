# OpenGame

OpenGame 是一套面向免费独立 PC 游戏和 AI 创作的社区目录与桌面客户端。开发者在自己的公开 GitHub Releases 上发布游戏。社区维护版本清单和收录规则，玩家从作者仓库直接下载。

**[十款小游戏在线玩](https://prodthinkpm.github.io/OpenGame/#/arcade)　·　[下载离线合集](https://github.com/prodthinkpm/OpenGame/releases/download/v0.3.0/OpenGame-Arcade.zip)　·　[打开游戏目录](https://prodthinkpm.github.io/OpenGame/)**　·　[客户端与 SHA-256 校验值](https://github.com/prodthinkpm/OpenGame/releases/tag/v0.3.0)　·　[反馈问题](https://github.com/prodthinkpm/OpenGame/issues/new/choose)

![OpenGame 客户端截图](docs/client.png)

## 下载公开测试版 v0.3.0

| 系统 | 安装包 | 启动方式 |
| --- | --- | --- |
| Windows x64 | [下载 ZIP](https://github.com/prodthinkpm/OpenGame/releases/download/v0.3.0/OpenGame-0.3.0-win-x64.zip) | 完整解压后运行 `OpenGame.exe` |
| macOS Apple Silicon | [下载 DMG](https://github.com/prodthinkpm/OpenGame/releases/download/v0.3.0/OpenGame-0.3.0-mac-arm64.dmg) | 打开磁盘映像，将 OpenGame 拖到应用程序文件夹 |
| Linux x64 | [下载 tar.gz](https://github.com/prodthinkpm/OpenGame/releases/download/v0.3.0/OpenGame-0.3.0-linux-x64.tar.gz) | 解压后运行 `./opengame` |

macOS 版使用本地临时签名，未经 Apple 公证。Windows 版未签名。遇到系统拦截请保留安全保护，可选择从源码运行或使用网页目录。

## 即点即玩

网页版和 v0.3.0 桌面客户端都提供十款单人游戏。打开「即点即玩 → 月轨反应堆」即可离线游玩 Lunar Reactor 1.2.0。游戏首次启动时跟随系统语言，按 Esc 或点右上角暂停按钮可切换简体中文和英文，选择随游戏进度保存在本机。

其他游戏也支持键鼠或触屏操作，按 Esc 可查看说明、继续或重玩。网页端可下载单款 ZIP 或整个合集，完整解压后打开最外层的 `index.html` 即可离线游玩。构建后也可以直接打开 `dist/samples/play/index.html`。

![九款游戏实机画面](docs/arcade.png)

| 点击游戏名试玩 | 本局目标 | 单独下载 |
| --- | --- | --- |
| [风屿行者](https://prodthinkpm.github.io/OpenGame/samples/play/wind/index.html) | 在三片空域二段跳，收集十二枚风晶并开启星门 | [ZIP](https://github.com/prodthinkpm/OpenGame/releases/download/v0.3.0/wind-1.1.0.zip) |
| [霓虹疾驰](https://prodthinkpm.github.io/OpenGame/samples/play/neon/index.html) | 变道、收集电芯、冲刺，通过两公里夜间赛道 | [ZIP](https://github.com/prodthinkpm/OpenGame/releases/download/v0.3.0/neon-1.1.0.zip) |
| [麦田小筑](https://prodthinkpm.github.io/OpenGame/samples/play/farm/index.html) | 依据集市价格安排播种与浇水，在十二天内攒够 240 金 | [ZIP](https://github.com/prodthinkpm/OpenGame/releases/download/v0.3.0/farm-1.1.0.zip) |
| [墨影江湖](https://prodthinkpm.github.io/OpenGame/samples/play/blade/index.html) | 把握格挡时机，挡住十五次进攻 | [ZIP](https://github.com/prodthinkpm/OpenGame/releases/download/v0.3.0/blade-1.1.0.zip) |
| [孤星远航](https://prodthinkpm.github.io/OpenGame/samples/play/orbit/index.html) | 收集武器升级，穿越陨石带后击败母舰 | [ZIP](https://github.com/prodthinkpm/OpenGame/releases/download/v0.3.0/orbit-1.1.0.zip) |
| [月轨反应堆 · Lunar Reactor](https://prodthinkpm.github.io/OpenGame/samples/play/lunar-reactor/index.html) | 按住空格蓄力，松开齐射，暂停菜单可切换简体中文和英文 | [ZIP](https://github.com/prodthinkpm/OpenGame/releases/download/v0.3.0/lunar-reactor-1.2.0.zip) |
| [余烬密窟](https://prodthinkpm.github.io/OpenGame/samples/play/ember/index.html) | 穿过三层随机地宫，寻找钥匙并击退守卫 | [ZIP](https://github.com/prodthinkpm/OpenGame/releases/download/v0.3.0/ember-1.0.0.zip) |
| [方屿工坊](https://prodthinkpm.github.io/OpenGame/samples/play/isles/index.html) | 采集方块连通两岸，或自由建造并在本机保存 | [ZIP](https://github.com/prodthinkpm/OpenGame/releases/download/v0.3.0/isles-1.0.0.zip) |
| [熔流防线](https://prodthinkpm.github.io/OpenGame/samples/play/forge/index.html) | 连接矿脉、升级炮塔，保卫熔炉六波 | [ZIP](https://github.com/prodthinkpm/OpenGame/releases/download/v0.3.0/forge-1.0.0.zip) |
| [潮汐城邦](https://prodthinkpm.github.io/OpenGame/samples/play/tides/index.html) | 经营领地并抢先建造大灯塔 | [ZIP](https://github.com/prodthinkpm/OpenGame/releases/download/v0.3.0/tides-1.0.0.zip) |

[《月轨反应堆》](https://github.com/prodthinkpm/lunar-reactor) 由 prodthinkpm 制作，按 T 可试射最多 120 颗弹珠。其他九款由 OpenGame Studio 提供。后四款可从对应题材的「开源精选」详情页进入，和各开源项目的下载、版本及存档相互独立。

## 第一次试玩

1. 在「发现游戏」点击《风屿行者》的「免费安装」，确认后进入下载管理。点击「开始游戏」，按空格跳跃，A、D 移动，Esc 暂停。这个流程不需要网络。
2. 在「开源精选」选择适配本机的作品，核对仓库、运行环境和附件，确认后观察下载进度。可暂停、继续、取消或重试。Luanti 是可扩展的体素引擎，启动后需要选择玩法包。Mindustry 和 Unciv 的通用 JAR 需要另装兼容的 Java 运行环境。
3. 在「下载管理」点击「检查更新」。有更新时会列出当前版本和新版本。确认下载、校验和解压成功后才会切换版本。在游戏详情页可以切回上一个版本。
4. 「开发者中心」支持从公开仓库读取正式版本，导出投稿文件或只加入本机的个人目录。「社区订阅」用于添加另一个社区的 JSON 地址。取消订阅不会删除已经安装的游戏。
5. 关注的作品可在「设置」中导出和导入。浏览器和客户端各自使用本地存储，无需注册。备份只含心愿单，不含游戏文件或存档。

**注意存档。** 只保留当前和前一个安装目录，第三次安装会清理更早的版本。卸载删除游戏安装目录和其中的文件。请先备份放在这些目录中的存档。平台不迁移游戏自己的存档。

## 从源码运行

使用 Node.js 24 或 26，最低 22.14，首次安装和下载 Electron 需要网络。使用完整网页目录需要本地 HTTP 服务。请在项目根目录执行。

```sh
npm ci
npm start
```

| 命令 | 用途 |
| --- | --- |
| `npm run dev` | 生成目录和试玩包，启动仅本机可访问的网页开发服务 |
| `npm run check` | 单元与集成测试、目录生成、类型检查、构建静态站到 `dist` |
| `npm run web` | 构建后用 Chrome 检查桌面和移动布局 |
| `npm run smoke` | 构建后用独立临时资料打开 Electron，安装并操作 5 款试玩，检查全部即玩入口 |
| `npm run live` | 从 GitHub 拉取 Luanti 两个已知的 macOS ARM64 版本，校验、安装、回滚并清理，不启动第三方程序 |
| `LIVE=1 npm run smoke` | macOS ARM64 上额外通过界面执行 Luanti 导入、暂停、续传、更新、回滚和卸载 |
| `npm run package -- --mac --arm64` | 生成本机 Apple Silicon ZIP、DMG 和应用 |
| `npm run package -- --win --x64` | 生成 Windows 便携版 ZIP |
| `npm run package -- --linux --x64` | 生成 Linux tar.gz |
| `node tests/packaged.mjs` | 在独立临时目录验证打包后的客户端、游戏安装、试玩和语言选择，参数为客户端可执行文件路径，默认使用 macOS 构建 |

`npm run web` 默认使用已安装的 Chrome。持续集成使用 Playwright Chromium。联网测试依赖上游保留相应附件，测试目录在结束时自动清理。

## 目录和发行

- [开发者中心](https://prodthinkpm.github.io/OpenGame/#/developer) 生成清单后，把 JSON 全文粘贴到[游戏投稿表单](https://github.com/prodthinkpm/OpenGame/issues/new?template=game.yml)。请勿上传凭证或隐私数据。
- [投稿审核后台](https://prodthinkpm.github.io/OpenGame/admin/) 仅限仓库所有者，批准后由 GitHub Actions 发布到 Pages。维护者也可在可信源码目录运行 `npm run admin`，使用本机 GitHub CLI 身份。
- [开发者投稿、版本约定、社区审核和部署](docs/发行与运营.md)
- [客户端实现、数据位置和安全边界](docs/技术说明.md)
- [封面生成提示词和文件对应关系](docs/art.md)
- [创作者 GitHub Actions 草稿发布示例](docs/publish-example.yml)

随项目提供的游戏分成两组。内置十款离线小游戏，其中六款支持客户端安装及版本管理。首批四个开源项目来自 [Luanti](https://github.com/luanti-org/luanti/releases)、[Dungeon Crawl Stone Soup](https://github.com/crawl/crawl/releases)、[Mindustry](https://github.com/Anuken/Mindustry/releases) 和 [Unciv](https://github.com/yairm210/Unciv/releases)。以公开发布记录收录，不代表项目方入驻或为本平台背书。仓库没有重新分发这些第三方游戏的程序或音乐。《月轨反应堆》封面为实机截图，其他卡片封面为概念配图。

## 边界

这一版服务免费公开发行，支持直接整包更新，不提供私有仓库访问、付费授权、支付退款、云存档、好友联机服务、自动更新客户端自身或差分补丁。应用中没有 GitHub 访问令牌和自建账号。下载会受所在网络的 GitHub 可达性影响。运行前请确认你信任游戏作者及版本。哈希校验不代表安全审计。

## 许可证

OpenGame 平台源代码及随附示例代码按 [GNU GPL 第 3 版](LICENSE)（`GPL-3.0-only`）发布，版权归 OpenGame 贡献者所有，按现状提供，不附带担保。发布包包含许可原文与第三方组件声明。各收录游戏、依赖库及字体保留各自授权。项目名称及标识不代表对任何衍生项目的官方认可。
