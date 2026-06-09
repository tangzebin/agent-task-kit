import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, test, vi } from "vitest";
import { runCli } from "../src/cli.js";

const brief = `# Checkout Assistant

Build a guided checkout assistant that helps shoppers complete payment.

## Deliverables
- Frontend checkout drawer with payment step validation
- Orders API endpoint that creates draft orders
- Risk review for PCI scope and fraud signals
- QA regression plan for checkout happy path and abandoned cart recovery
`;

describe("runCli", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("prints the package version", async () => {
    let output = "";
    vi.spyOn(process.stdout, "write").mockImplementation((chunk: string | Uint8Array) => {
      output += String(chunk);
      return true;
    });

    const exitCode = await runCli(["--version"]);

    expect(exitCode).toBe(0);
    expect(output).toBe("0.1.0\n");
  });

  test("writes packets and a task board when options follow the brief path", async () => {
    const tempDir = await mkdtemp(join(tmpdir(), "agent-task-kit-"));

    try {
      const briefPath = join(tempDir, "brief.md");
      const outDir = join(tempDir, "agent-tasks");
      await writeFile(briefPath, brief, "utf8");

      const exitCode = await runCli([
        briefPath,
        "--out-dir",
        outDir,
        "--max-parallelism",
        "2",
      ]);

      const packets = JSON.parse(
        await readFile(join(outDir, "packets.json"), "utf8"),
      ) as unknown[];
      const markdown = await readFile(join(outDir, "packets.md"), "utf8");
      const board = JSON.parse(
        await readFile(join(outDir, "task-board.json"), "utf8"),
      ) as { tasks: unknown[] };
      const dispatchPlan = JSON.parse(
        await readFile(join(outDir, "dispatch-plan.json"), "utf8"),
      ) as { maxParallelism: number; waves: Array<{ packetIds: string[] }> };

      expect(exitCode).toBe(0);
      expect(packets).toHaveLength(2);
      expect(markdown).toContain("# Agent Task Packets");
      expect(board.tasks).toHaveLength(2);
      expect(dispatchPlan.maxParallelism).toBe(2);
      expect(dispatchPlan.waves).toEqual([
        {
          wave: 1,
          focus: "risk-reduction",
          packetIds: [
            "checkout-assistant-orders-api-endpoint",
            "checkout-assistant-frontend-checkout-drawer",
          ],
        },
      ]);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });
});
