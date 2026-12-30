# AI Work 插件市场

本仓库是 AI Work 的官方开源插件名单，与 [GitHub](https://github.com/ai-work-app/ai-work-plugins) / [腾讯 CNB](https://cnb.cool/gingerman_test/ai-work-plugins) 对应仓库同步。用户在「设置 → 插件市场」选择名单来源；只有通过审核的版本才会出现在 `catalog.json`。

## 一、开发插件

AI Work 的本地插件使用 JavaScript ES 模块，插件入口导出 `activate(ctx, api)`。插件在本地主进程运行，拥有 Node.js 能力；请仅实现所声明的功能，不把机器审核理解成运行时沙箱。作者应明确插件访问的文件、网络地址、子进程、凭据和应用数据，说明访问的用途与范围。

一个无需编译的最小源码仓库：

```text
my-plugin/
  LICENSE
  README.md
  ai-work.build.json
  plugin/
    LICENSE
    manifest.json
    main.mjs
```

`plugin/manifest.json`：

```json
{
  "id": "my-plugin",
  "name": "示例插件",
  "version": "1.0.0",
  "description": "将选中文本转换为大写",
  "main": "main.mjs"
}
```

- `id` 必须稳定且唯一，只能包含英文字母、数字、下划线和连字符；与登记文件名完全一致，升级时不改 ID。
- `name` 是显示名称，`version` 是非空版本字符串；建议采用语义化版本（SemVer），每次发布不同的安装内容时增加版本号。
- `main` 为安装目录内相对路径的 `.mjs` 文件，默认 `main.mjs`。其余运行资源应放在同一个安装目录内，不能依赖作者绝对路径、未随包发布的本地文件或 Git 子模块。
- 安装内容必须是普通文件和目录；不支持符号链接。原生可执行文件也可包含在包内，但需有对应公开源码、可复现构建与平台适用范围。最终安装目录同时应包含依许可证要求必须随包分发的许可声明。

`plugin/main.mjs`：

```js
export function activate(ctx, api) {
  api.editor.transform("uppercase", "选区转大写", text => text.toUpperCase());
  api.menu("editor", "uppercase");
}
```

可用的扩展入口包括 `api.command`、`api.view`、`api.menu`、`api.editor.transform` / `decorate`、`api.markdown.codeBlock`、`api.document`、`api.theme.register`、`api.settings` 和 `api.data`。以下为数据及生命周期约定：

- `api.root` 表示当前项目，`api.data.read()` / `api.data.write(value)` 默认保存项目数据；使用 `"application"` 范围保存应用级数据。全应用偏好用 `api.settings.get()` / `set(patch)`，不混用两类数据。
- 在 `activate` 中注册功能；定时器、监听器、子进程等插件自己创建的资源，应在停用或重载时清理，例如 `ctx.effect(() => () => clearInterval(timer))`。
- 对于确实需要凭据的功能，使用应用提供的密钥或密码设置接口；不要把令牌、密码、用户文档或个人配置写入源码、安装包、日志及市场登记文件。
- 在应用设置的插件管理中选择「链接插件开发目录」，链接包含清单和入口的目录进行热重载；如使用 TypeScript 等源码，由作者自己的构建工具产出入口及其运行依赖。至少实测安装、启用、实际功能、停用及重载。不同项目单独保存启停状态，插件不应擅自写入无关项目。

## 二、构建声明与构建环境

每个插件源码仓库根目录必须提供 `ai-work.build.json`。它描述从已提交源码到最终安装包的完整构建方法。无需编译或安装依赖时，可以采用：

```json
{
  "os": "linux",
  "arch": "x64",
  "commands": [],
  "output": "plugin"
}
```

有构建步骤的示例：

```json
{
  "os": "linux",
  "arch": "x64",
  "node": "24.11.0",
  "image": "node:24.11.0-bookworm",
  "commands": ["node build.mjs"],
  "output": "out"
}
```

| 字段 | 要求 |
| --- | --- |
| `os` | 必填：`linux`、`darwin` 或 `win32`。 |
| `arch` | 必填：`x64` 或 `arm64`。 |
| `node` | 如需指定，使用完整精确版本（例如 `24.11.0`），本地发布及独立重建均须满足；不填时 GitHub 构建使用其工作流的 Node 24 设置。 |
| `image` | CNB 的 Linux 容器构建需要公开可拉取的镜像；建议用镜像摘要固定。其他构建环境由市场选取，不通过本字段选 Xcode 或 Windows runner。 |
| `commands` | 必填字符串数组，按顺序在源码根目录执行；无构建步骤填 `[]`。所有必要的编译、复制资源和依赖准备均应由这些命令完成。 |
| `output` | 必填，源码目录内的相对路径，指向包含 `manifest.json`、入口和完整运行资源的目录；不要指向源码树之外。 |
| `lockfile` | 可选，指定源码中的锁文件相对路径；锁文件应纳入版本控制。它不会自动替作者安装依赖。 |

以上 Linux x64 为示例：发布工具会在本地校验实际系统及 CPU 架构，作者需按实际发布环境填写，而不是机械照抄。无编译步骤时独立审核可直接读取指定目录，不必启动构建 runner。

机器审核不在作者电脑上运行，也不把作者代码加载到持有市场发布权限的协调器。需要执行构建命令时，目前的独立构建环境如下：

| 声明 | CNB 源码来源 | GitHub 源码来源 |
| --- | --- | --- |
| Linux x64 | CNB 独立容器（作者声明镜像） | GitHub Actions `ubuntu-latest` |
| Linux arm64 | CNB 独立容器（作者声明镜像） | GitHub Actions `ubuntu-24.04-arm` |
| macOS x64 | GitHub Actions `macos-15-intel` | 同左 |
| macOS arm64 | GitHub Actions `macos-15` | 同左 |
| Windows x64 | GitHub Actions `windows-2025` | 同左 |
| Windows arm64 | GitHub Actions `windows-11-arm` | 同左 |

CNB 隔离 Linux 容器的构建阶段断网，所需工具、依赖须预置于镜像或源码。GitHub 使用隔离的托管运行器，不提供市场发布凭据或作者的私有机密依赖。不要依赖作者电脑上的全局工具、缓存、未固定版本的依赖或需登录的私有资源。

### macOS、Swift 和其他原生工具链

支持声明 `darwin/arm64` 与 `darwin/x64`；但支持平台不等于自动选择作者所用的 Swift、SDK、Xcode 版本。市场工作流目前会选择 runner 和 Node 版本，原生工具链由插件构建命令明确选择和验证。查阅 [GitHub runner 镜像软件清单](https://github.com/actions/runner-images/tree/main/images/macos) 后选择该 runner 可用的版本。

例如，2026-12-30 的 `macos-15-arm64` 镜像 `20261215.0602.1` 默认 Xcode 16.4，同时包含 Xcode 26.2。需要 Xcode 26.2 的插件可以在自己的构建命令中选择它：

```json
{
  "os": "darwin",
  "arch": "arm64",
  "node": "24.18.0",
  "commands": [
    "DEVELOPER_DIR=/Applications/Xcode_26.2.app/Contents/Developer node build.mjs"
  ],
  "output": "out"
}
```

这是特定工具链的例子，不是所有插件的要求。发布机和审核机均需拥有所指定工具链。构建脚本应在编译前检查有效 Xcode、Swift、SDK 及目标架构，输出实际版本，不能只检查本地编译是否成功。runner 镜像会随平台更新，以上版本不是永久保证；若要求的工具链不在 runner 上，应选用可获得且可复现的版本或与维护者说明，不应删除版本校验来通过审核。

### 可复现安装内容

作者本地和独立环境从同一固定 Git 源码提交构建，最终安装目录的**每个文件、相对路径、字节数和 SHA-256 必须一致**，包括 JavaScript、资源、原生可执行文件、依赖、许可证。工具按 UTF-8 相对路径字节排序，使用正斜线，形成 `[path, size, sha256]` 的紧凑 JSON 数组，再对其 UTF-8 字节计算 SHA-256；不忽略换行、编译产物或资源文件（仅排除 Git 管理目录）。

原生编译和打包应避免时间戳、随机 UUID、构建机绝对路径、未固定编译器和签名差异等不可复现输入。只验证文件名、能安装或功能能运行，不等于通过市场重建。重建不一致会拒绝该安装包，不能通过人工审核跳过。

## 三、发布插件

1. 将插件源码、构建声明、根目录许可文件、必要的锁文件及说明提交并推送到自己的公开 GitHub 或 CNB 源码仓库。许可证使用 OSI 批准的 SPDX 标识（如 MIT），并保留依赖或第三方素材所需的许可声明。
2. 将本市场名单仓库单独克隆到本机，例如 `git clone https://github.com/ai-work-app/ai-work-plugins.git`。进入**自己的插件源码仓库**，确保 HEAD 是需要发布且已推送的完整提交。在声明的系统及架构上运行：

```sh
node /path/to/ai-work-plugins/tools/publish.mjs origin
```

`origin` 是自己的插件源码仓库的 Git remote 名，不是市场登记仓库。工具从 HEAD 的 Git 对象提取干净源码，按声明构建，将安装内容作为 `ai-work` 分支根目录发布，在提交尾注中写入 `Source-Commit: <完整源码提交ID>` 并返回版本、源码提交、安装提交和安装哈希。未提交的本地改动不会进入构建。双源发布请分别指定两个 remote，确保双方实际发布的版本和安装文件一致。保留已审核提交，避免强推或删除历史导致旧版无法安装。

## 四、首次提交市场登记

在 [GitHub 名单仓库](https://github.com/ai-work-app/ai-work-plugins) 或 [CNB 名单仓库](https://cnb.cool/gingerman_test/ai-work-plugins) fork 后，向原仓库 `main` 提交一个 PR。PR **只添加或修改一个 `plugins/<id>.json`**，不得夹带插件源码、可执行文件、README 修改、生成的 `catalog.json` 或自填审核状态。文件名、登记 ID、安装包 `manifest.json` 的 ID 必须完全相同。示例：

```json
{
  "id": "my-plugin",
  "name": "示例插件",
  "description": "说明具体功能、使用的文件、网络、进程和应用数据访问范围。",
  "license": "MIT",
  "github": "https://github.com/owner/repo",
  "cnb": "https://cnb.cool/owner/repo"
}
```

字段 `id`、`name`、`description`、`license` 必填；`github` 与 `cnb` 至少填写一项，只填作者公开源码仓库的地址，不填分支、提交页面、下载地址或带凭据的 URL。两端地址都填时应指向同一插件的公开来源。PR 提交前确保源码和 `ai-work` 分支均已公开；投稿说明应如实写明依赖、原生程序及权限范围。普通投稿需机器审核和维护者人工审核。

## 五、审核及结果查询

市场每 15 分钟核对两端首次登记投稿和审核进度，每 6 小时巡检已登记插件的发布分支。独立重建从 `Source-Commit` 锁定的源码开始，逐文件比对安装内容并对源码和包进行规则扫描；检查许可证、依赖/安装脚本、原生程序、文件、网络、进程、凭据、动态执行等。扫描提示是审核证据，不是安全性本身的保证。审核编号对应插件 ID、版本与安装哈希。

- 构建或机器检查未完成（`failed`）：尚未通过机器审核，不进入批准发布。首次登记 PR 会收到包含失败摘要、审核编号和安装哈希的自动评论；当前通知是 PR 评论，不是独立私信或邮件。请到原 PR 查看，不要只等平台通知。
- 构建产物不一致（`rejected`）：该安装包不能发布；作者应修正源码/可复现构建后重新发布新版本。
- 机器审核通过（`pending`）：普通投稿进入人工审核。官方审核员本人发布的版本还需平台核实实际发布账号及准确提交；符合条件可自动发布。
- 批准（`approved`）：市场服务将审核通过的条目及版本写入两端目录；两端同步成功后关闭仍指向原提交的首次登记 PR。不需要手工合并登记 PR。

如果构建失败：检查原 PR 中的审核编号，先确认构建环境、声明、完整源码和 `ai-work` 分支。需要日志时联系市场维护者提供该审核编号对应的失败步骤及脱敏日志。GitHub Actions 完整日志位于独立的审核构建仓库，具有该仓库读取权限的管理员可通过对应 Actions 任务查看；登记为市场审核员本身不等于获得私有仓库权限。未授权作者不必申请全量私有日志。维护者可按故障类型重试机器审核失败的同一候选，不能用重试绕过重建不一致。作者更改源码/工具链或安装内容后应重新发布；首次登记仍未完成时，更新原登记 PR 的头提交，让协调器识别新候选（仍只修改该插件的一个登记 JSON）。

### 官方审核员自行发布

首次投稿时，使用本人账号推送发布分支，并用同一平台的同一账号提交登记 PR。市场核实实际推送账号与当前发布提交后，机器检查通过即可自动发布，无需另行人审。已登记插件后续发布时，每个新版本都会重新核对推送身份。普通投稿及无法核实推送身份的版本仍需人审。提交作者名、邮箱或显示昵称不能替代平台验证的实际发布账号。

### 官方审核员审核其他插件

用已登记的账号打开 [CNB 审核单](https://cnb.cool/gingerman_test/ai-work-plugins/-/issues) 或 [GitHub 审核单](https://github.com/ai-work-app/ai-work-plugins/issues)。两端共用审核结果，登记其中一个平台的用户名即可处理两边的投稿，无需仓库成员权限。

核对工单里的固定源码、安装内容、许可与机器检查结果。通过时复制该工单的 `/approve 完整审核编号`，拒绝时复制 `/reject 完整审核编号`，单独发一条新评论，不添加其他说明或引用。编辑过的评论不生效，同轮出现相反决定时拒绝优先。请在市场生成的审核单上操作，不要在作者登记 PR 中批准或直接合并。市场服务核实账号和提交后负责更新目录、关闭工单和首次登记 PR。

## 六、后续更新、下架与直装

只改源码不会触发重审。更改安装内容后重新发布 `ai-work` 分支，已登记插件无需为每个新版本再提交登记 PR；名单巡检会发现它。每个不同的包都需先通过重建比对和机器检查，同一份包在两个平台共用结论。待审期间继续分发旧版。请勿手动编辑生成的索引和审核记录。

维护者下架时保留原条目并添加 `"delisted":{"reason":"说明","at":"2026-12-26T00:00:00Z"}`，已安装的版本仍可使用。

市场以外的 Git 直装只要求 `ai-work` 分支根目录符合安装格式，允许闭源且没有市场审核；安装后在当前项目自动启用。直装不是正式上架，不会出现在市场审核后的公开目录中。

## 提交前自查

- [ ] 公开完整源码、OSI 许可及第三方许可证；权限和用途说明真实。
- [ ] 稳定 ID，正确版本，入口及所有运行资源可用。
- [ ] 提交并推送源码；明确支持的系统、架构、Node/原生工具链和锁定依赖。
- [ ] 同一固定源码能够从干净目录独立构建出字节一致的安装包。
- [ ] 通过发布工具推送 `ai-work` 分支，保留 `Source-Commit` 尾注及历史。
- [ ] 首次登记 PR 只有一个 `plugins/<id>.json`，检查审核结果；不手动改生成目录或自称通过。
