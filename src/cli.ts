#!/usr/bin/env node
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { createDispatchPlan, createTaskBoard, createTaskPackets, serializePackets } from "./index.js";

const VERSION = "0.1.0";

const usage = `agent-task-kit <brief.md> [options]

Options:
  --out-dir <dir>          Directory for generated packets (default: agent-tasks)
  --board <file>           Task board JSON path (default: <out-dir>/task-board.json)
  --format <format>        json, markdown, or both (default: both)
  --max-parallelism <n>    Maximum task packets to emit
  --stdout                 Print generated packets instead of writing packet files
  --version                Show package version
  --help                   Show this help
`;

export async function runCli(argv = process.argv.slice(2)): Promise<number> {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      board: { type: "string" },
      format: { type: "string", default: "both" },
      help: { type: "boolean", short: "h" },
      "max-parallelism": { type: "string" },
      "out-dir": { type: "string", default: "agent-tasks" },
      stdout: { type: "boolean" },
      version: { type: "boolean", short: "v" },
    },
  });

  if (values.version) {
    process.stdout.write(`${VERSION}\n`);
    return 0;
  }

  if (values.help) {
    process.stdout.write(usage);
    return 0;
  }

  const briefPath = positionals[0];

  if (!briefPath) {
    process.stderr.write(`${usage}\nMissing required brief path.\n`);
    return 2;
  }

  const format = String(values.format);

  if (!["both", "json", "markdown"].includes(format)) {
    process.stderr.write("--format must be json, markdown, or both.\n");
    return 2;
  }

  const maxParallelism = parseMaxParallelism(values["max-parallelism"]);
  const brief = await readFile(briefPath, "utf8");
  const packets = createTaskPackets(brief, { maxParallelism });
  const serialized = serializePackets(packets);
  const outDir = String(values["out-dir"]);
  const boardPath = values.board ? String(values.board) : join(outDir, "task-board.json");

  if (values.stdout) {
    writeFormattedOutput(format, serialized);
  } else {
    await mkdir(outDir, { recursive: true });

    if (format === "json" || format === "both") {
      await writeFile(join(outDir, "packets.json"), ensureTrailingNewline(serialized.json), "utf8");
    }

    if (format === "markdown" || format === "both") {
      await writeFile(join(outDir, "packets.md"), ensureTrailingNewline(serialized.markdown), "utf8");
    }
  }

  const board = createTaskBoard(packets);
  await mkdir(dirname(boardPath), { recursive: true });
  await writeFile(boardPath, `${JSON.stringify(board, null, 2)}\n`, "utf8");

  const dispatchPlan = createDispatchPlan(packets, { maxParallelism: maxParallelism ?? packets.length });
  await mkdir(outDir, { recursive: true });
  await writeFile(join(outDir, "dispatch-plan.json"), `${JSON.stringify(dispatchPlan, null, 2)}\n`, "utf8");

  if (!values.stdout) {
    process.stdout.write(`Created ${packets.length} task packet(s) in ${outDir}\n`);
    process.stdout.write(`Updated task board at ${boardPath}\n`);
    process.stdout.write(`Created dispatch plan at ${join(outDir, "dispatch-plan.json")}\n`);
  }

  return 0;
}

function parseMaxParallelism(value: string | undefined): number | undefined {
  if (value === undefined) {
    return undefined;
  }

  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new Error("--max-parallelism must be a positive integer.");
  }

  return parsed;
}

function writeFormattedOutput(format: string, serialized: { json: string; markdown: string }): void {
  if (format === "json") {
    process.stdout.write(ensureTrailingNewline(serialized.json));
    return;
  }

  if (format === "markdown") {
    process.stdout.write(ensureTrailingNewline(serialized.markdown));
    return;
  }

  process.stdout.write(ensureTrailingNewline(serialized.markdown));
  process.stdout.write(ensureTrailingNewline(serialized.json));
}

function ensureTrailingNewline(value: string): string {
  return value.endsWith("\n") ? value : `${value}\n`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runCli()
    .then((code) => {
      process.exitCode = code;
    })
    .catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      process.stderr.write(`agent-task-kit: ${message}\n`);
      process.exitCode = 2;
    });
}
