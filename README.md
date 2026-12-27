# OpenGame

OpenGame 是一套面向免费独立 PC 游戏和 AI 创作的社区目录与桌面客户端。开发者在自己的公开 GitHub Releases 上发布游戏。社区维护版本清单和收录规则，玩家从作者仓库直接下载。

**[打开游戏目录](https://prodthinkpm.github.io/OpenGame/)**　·　[客户端与 SHA-256 校验值](https://github.com/prodthinkpm/OpenGame/releases/tag/v0.1.0)　·　[反馈问题](https://github.com/prodthinkpm/OpenGame/issues/new/choose)

![OpenGame 客户端截图](docs/client.png)

## 下载公开测试版 v0.1.0

| 系统 | 安装包 | 启动方式 |
| --- | --- | --- |
| Windows x64 | [下载 ZIP](https://github.com/prodthinkpm/OpenGame/releases/download/v0.1.0/OpenGame-0.1.0-win-x64.zip) | 完整解压后运行 `OpenGame.exe` |
| macOS Apple Silicon | [下载 DMG](https://github.com/prodthinkpm/OpenGame/releases/download/v0.1.0/OpenGame-0.1.0-mac-arm64.dmg) | 打开磁盘映像，将 OpenGame 拖到应用程序文件夹 |
| Linux x64 | [下载 tar.gz](https://github.com/prodthinkpm/OpenGame/releases/download/v0.1.0/OpenGame-0.1.0-linux-x64.tar.gz) | 解压后运行 `./opengame` |

当前版本已在 Apple Silicon Mac 测试。macOS 版使用本地临时签名，未经 Apple 公证。Windows 版未签名。Windows 和 Linux 版尚未在对应系统实机验证。遇到系统拦截请保留安全保护，可选择从源码运行或使用网页目录。

## 第一次试玩

1. 在「发现游戏」点击《风屿行者》的「免费安装」，确认后进入下载管理。点击「开始游戏」，按空格跳跃，A、D 移动，Esc 暂停。这个流程不需要网络。
2. 在「开源精选」选择适配本机的作品，核对仓库、运行环境和附件，确认后观察下载进度。可暂停、继续、取消或重试。Luanti 是可扩展的体素引擎，启动后需要选择玩法包。Mindustry 和 Unciv 的通用 JAR 需要另装兼容的 Java 运行环境。
3. 在「下载管理」点击「检查更新」。有更新时会列出当前版本和新版本。确认下载、校验和解压成功后才会切换版本。在游戏详情页可以切回上一个版本。
4. 「开发者中心」支持从公开仓库读取正式版本，导出投稿文件或只加入本机的个人目录。「社区订阅」用于添加另一个社区的 JSON 地址。取消订阅不会删除已经安装的游戏。
5. 关注的作品可在「设置」中导出和导入。浏览器和客户端各自使用本地存储，无需注册。备份只含心愿单，不含游戏文件或存档。

**注意存档。** 只保留当前和前一个安装目录，第三次安装会清理更早的版本。卸载删除游戏安装目录和其中的文件。请先备份放在这些目录中的存档。平台不迁移游戏自己的存档。

## 从源码运行

使用 Node.js 24 或 26，最低 22.14，首次安装和下载 Electron 需要网络。只浏览网页也要用本地 HTTP 服务。请在项目根目录执行。

```sh
npm ci
npm start
```

| 命令 | 用途 |
| --- | --- |
| `npm run dev` | 生成目录和试玩包，启动仅本机可访问的网页开发服务 |
| `npm run check` | 单元与集成测试、目录生成、类型检查、构建静态站到 `dist` |
| `npm run web` | 构建后用 Chrome 检查桌面和移动布局 |
| `npm run smoke` | 构建后用独立临时资料打开 Electron，安装并操作 5 款试玩 |
| `npm run live` | 从 GitHub 拉取 Luanti 两个已知的 macOS ARM64 版本，校验、安装、回滚并清理，不启动第三方程序 |
| `LIVE=1 npm run smoke` | macOS ARM64 上额外通过界面执行 Luanti 导入、暂停、续传、更新、回滚和卸载 |
| `npm run package -- --mac --arm64` | 生成本机 Apple Silicon ZIP、DMG 和应用 |
| `npm run package -- --win --x64` | 生成 Windows 便携版 ZIP |
| `npm run package -- --linux --x64` | 生成 Linux tar.gz |
| `node tests/packaged.mjs` | 在 Mac 上用打包后的应用验证安装与启动，可传应用内可执行文件路径 |

`npm run web` 默认使用已安装的 Chrome。持续集成使用 Playwright Chromium。联网测试依赖上游保留相应附件，测试目录在结束时自动清理。

## 目录和发行

- [开发者中心](https://prodthinkpm.github.io/OpenGame/#/developer) 生成清单后，把 JSON 全文粘贴到[游戏投稿表单](https://github.com/prodthinkpm/OpenGame/issues/new?template=game.yml)。请勿上传凭证或隐私数据。
- [投稿审核后台](https://prodthinkpm.github.io/OpenGame/admin/) 仅限仓库所有者，批准后由 GitHub Actions 发布到 Pages。维护者也可在可信源码目录运行 `npm run admin`，使用本机 GitHub CLI 身份。
- [开发者投稿、版本约定、社区审核和部署](docs/发行与运营.md)
- [客户端实现、数据位置和安全边界](docs/技术说明.md)
- [封面生成提示词和文件对应关系](docs/art.md)
- [创作者 GitHub Actions 草稿发布示例](docs/publish-example.yml)

随项目提供的游戏分成两组。OpenGame Studio 的五款原创离线试玩用于验证本机安装和启动。首批四个开源项目来自 [Luanti](https://github.com/luanti-org/luanti/releases)、[Dungeon Crawl Stone Soup](https://github.com/crawl/crawl/releases)、[Mindustry](https://github.com/Anuken/Mindustry/releases) 和 [Unciv](https://github.com/yairm210/Unciv/releases)。以公开发布记录收录，不代表项目方入驻或为本平台背书。仓库没有重新分发这些第三方游戏的程序或音乐。所有卡片封面为概念配图。

## 边界

这一版服务免费公开发行，支持直接整包更新，不提供私有仓库访问、付费授权、支付退款、云存档、好友联机服务、自动更新客户端自身或差分补丁。应用中没有 GitHub 访问令牌和自建账号。下载会受所在网络的 GitHub 可达性影响。运行前请确认你信任游戏作者及版本。哈希校验不代表安全审计。

## 许可证

OpenGame 平台源代码及随附示例代码按 [GNU GPL 第 3 版](LICENSE)（`GPL-3.0-only`）发布，版权归 OpenGame 贡献者所有，按现状提供，不附带担保。发布包包含许可原文与第三方组件声明。各收录游戏、依赖库及字体保留各自授权。项目名称及标识不代表对任何衍生项目的官方认可。
