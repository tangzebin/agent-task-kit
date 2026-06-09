import { readFile } from "node:fs/promises";
import { describe, expect, test } from "vitest";
import { createTaskBoard, createTaskPackets, serializePackets } from "../src/index.js";

describe("examples", () => {
  test("ships a runnable product brief example", async () => {
    const brief = await readFile("examples/checkout-brief.md", "utf8");
    const packets = createTaskPackets(brief, { maxParallelism: 2 });
    const board = createTaskBoard(packets, { now: new Date("2026-06-09T00:00:00.000Z") });
    const serialized = serializePackets(packets);

    expect(packets).toHaveLength(2);
    expect(serialized.markdown).toContain("# Agent Task Packets");
    expect(board.tasks.map((task) => task.status)).toEqual(["todo", "todo"]);
  });
});
