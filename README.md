# agent-task-kit

[中文说明](README.zh-CN.md)

Turn a product brief into parallel agent task packets. `agent-task-kit` is a dependency-light TypeScript CLI and SDK for AI agent orchestration: it parses a Markdown brief, identifies deliverables, assigns ownership and risk, emits JSON plus Markdown prompts, and keeps a simple task board file.

## Install

```bash
npm install -g agent-task-kit
```

For local development:

```bash
npm install
npm run build
npm test
```

## CLI Usage

```bash
agent-task-kit brief.md --out-dir agent-tasks --max-parallelism 4
agent-task-kit --version
```

Generated files:

- `agent-tasks/packets.json` for SDKs, dashboards, and automation.
- `agent-tasks/packets.md` for human-readable agent prompts.
- `agent-tasks/task-board.json` for task status tracking.
- `agent-tasks/dispatch-plan.json` for risk-first agent dispatch waves.

Print packets instead of writing packet files:

```bash
agent-task-kit brief.md --stdout --format markdown
```

Limit dispatch width and keep a board in a custom location:

```bash
atk brief.md --max-parallelism 2 --board .agent-task-board.json
```

Run the included example:

```bash
agent-task-kit examples/checkout-brief.md --out-dir agent-tasks --max-parallelism 2
```

More examples:

- [Real-world demo](examples/demo/README.md)
- [GitHub Action workflow](examples/github-actions/ci.yml)

## SDK Usage

```ts
import {
  createDispatchPlan,
  createTaskBoard,
  createTaskPackets,
  parseBrief,
  serializePackets,
} from "agent-task-kit";

const brief = await fs.readFile("brief.md", "utf8");
const parsed = parseBrief(brief);
const packets = createTaskPackets(brief, { maxParallelism: 3 });
const dispatchPlan = createDispatchPlan(packets, { maxParallelism: 3 });
const output = serializePackets(packets);
const board = createTaskBoard(packets);
```

## Example Brief

```md
# Checkout Assistant

Build a guided checkout assistant that helps shoppers complete payment.

## Deliverables
- Frontend checkout drawer with payment step validation
- Orders API endpoint that creates draft orders
- Risk review for PCI scope and fraud signals
- QA regression plan for checkout happy path and abandoned cart recovery

## Constraints
- Launch behind a feature flag
- No new payment processor

## Success metrics
- Reduce checkout abandonment by 8%
```

The generated packets are split by ownership (`frontend`, `backend`, `security`, `qa`, or `product`) and prioritized by risk. The dispatch plan groups packet IDs into waves, putting high-risk backend/security work before lower-risk implementation and QA follow-up.

## GitHub Repo Description

CLI and SDK for turning Markdown product briefs into parallel AI agent task packets, prompts, and a lightweight task board.

## Resume Bullet

- Built `agent-task-kit`, a Node 22 TypeScript CLI/SDK that converts Markdown product briefs into ownership-aware AI agent task packets with JSON output, Markdown prompts, risk scoring, and persistent task board state.

## Roadmap

- Add dependency detection between packets.
- Support richer board updates from CLI commands.
- Export prompt templates for common agent coding surfaces.
- Add optional schema validation for generated packet JSON.
- Provide GitHub Actions examples for automated dispatch.

## License

MIT
