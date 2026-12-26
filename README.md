# AI Work 插件市场

这是 AI Work 的公开插件名单。客户端在「设置 → 插件市场」选择名单来源。目录初始为空，审核通过的版本才会收录到 `catalog.json`。

## 提交插件

在 GitHub 或腾讯 CNB 名单仓库向 `main` 提交一个 PR。只添加或修改 `plugins/<id>.json`，文件名和插件清单中的 ID 必须相同。示例中的地址请替换为你的公开仓库，GitHub 和 CNB 至少填写一项。

```json
{
  "id": "my-plugin",
  "name": "示例插件",
  "description": "简述功能和访问范围",
  "license": "MIT",
  "github": "https://github.com/owner/repo",
  "cnb": "https://cnb.cool/owner/repo"
}
```

官方名单只收录开源插件。请提供 OSI 批准的 SPDX 许可证标识和对应的许可文件。提交即表示同意对公开源码和安装内容进行自动化与 AI 辅助审核。请说明所需的文件、网络、进程及应用数据访问。维护者需检查许可证、实际行为、可复现构建和审核报告。

## 发布

源码根目录提供 `ai-work.build.json`，例如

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

支持 linux、darwin、win32 及 x64、arm64。请固定工具和依赖版本，可用 `lockfile` 指定锁文件。Linux 自定义镜像应公开可拉取，建议用摘要固定，离线构建所需工具和依赖需预置到镜像或源码中。无需编译时填空命令数组，output 指向源码中的可运行子目录。

输出根目录必须包含 `manifest.json`、包内的 `.mjs` 入口及全部运行资源，使用普通文件。示例如下。

```json
{"id":"my-plugin","name":"示例插件","version":"1.0.0","main":"main.mjs"}
```

入口导出 `activate(ctx, api)`。将这个名单仓库单独克隆到本机，进入你自己的插件源码仓库，先提交并推送源码，再在声明的环境中执行

```sh
node /path/to/ai-work-plugins/tools/publish.mjs origin
```

工具从 HEAD 提取源码，按声明构建，将产物作为 `ai-work` 分支根目录发布，保留历史并用 Git 尾注 `Source-Commit` 关联源码。双源发布请分别给出两个 remote。保留已审核提交，避免强推或删除历史导致旧版无法安装。

## 更新与下架

只改源码不会触发重审。更改安装内容后重新发布，名单巡检会发现它。每个不同的包都需先通过重建比对、机器检查与维护者批准。同一份包在两个平台共用结论。待审期间继续分发旧版。请勿手动编辑生成的索引和审核记录。

维护者下架时保留原条目并添加 `"delisted":{"reason":"说明","at":"2026-12-26T00:00:00Z"}`。已经安装的版本仍可使用。

市场以外的 Git 直装只要求 `ai-work` 分支根目录符合安装格式，允许闭源且没有市场审核。插件安装后会在当前项目自动启用。
