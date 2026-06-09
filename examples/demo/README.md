# Demo: Checkout Assistant Dispatch

Use the included checkout brief to generate agent-ready task packets:

```bash
npm run build
node dist/cli.js examples/checkout-brief.md --out-dir demo-output --max-parallelism 2
```

Expected output files:

- `demo-output/packets.json`
- `demo-output/packets.md`
- `demo-output/task-board.json`
- `demo-output/dispatch-plan.json`

The dispatch plan groups high-risk backend and security work into the first wave so agents can reduce launch risk before lower-risk follow-up tasks.
