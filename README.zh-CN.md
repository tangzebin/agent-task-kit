# agent-task-kit 中文说明

[English README](README.md)

`agent-task-kit` 是一个面向 AI Agent 协作开发的 TypeScript CLI/SDK。它可以把 Markdown 产品需求文档拆成多个可并行执行的任务包，并生成任务看板和风险优先的派发计划，方便把工作分配给多个编码代理或团队成员。

## 安装

```bash
npm install -g agent-task-kit
```

本地开发：

```bash
npm install
npm run build
npm test
```

## 使用方式

```bash
agent-task-kit examples/checkout-brief.md --out-dir agent-tasks --max-parallelism 2
```

输出文件：

- `agent-tasks/packets.json`：给脚本、SDK 或仪表盘使用的结构化任务包。
- `agent-tasks/packets.md`：给人或代理阅读的 Markdown Prompt。
- `agent-tasks/task-board.json`：任务状态看板。
- `agent-tasks/dispatch-plan.json`：按风险优先级生成的代理派发波次。

## 适合展示的能力点

- Markdown 需求解析。
- 任务所有权识别：frontend、backend、security、qa、product。
- 风险分级和并行度控制。
- CLI 与 SDK 分层，核心逻辑可测试。

更多示例：

- [真实 Demo](examples/demo/README.md)
- [GitHub Action 示例](examples/github-actions/ci.yml)
