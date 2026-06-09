export type TaskOwner = "frontend" | "backend" | "security" | "qa" | "product";
export type TaskRisk = "low" | "medium" | "high";
export type TaskStatus = "todo" | "doing" | "done" | "blocked";

export interface ParsedBrief {
  title: string;
  summary: string;
  deliverables: string[];
  constraints: string[];
  successMetrics: string[];
}

export interface TaskPacket {
  id: string;
  briefTitle: string;
  title: string;
  owner: TaskOwner;
  risk: TaskRisk;
  deliverables: string[];
  acceptanceCriteria: string[];
}

export interface CreateTaskPacketsOptions {
  maxParallelism?: number;
}

export interface SerializedPackets {
  json: string;
  markdown: string;
}

export interface TaskBoard {
  version: 1;
  updatedAt: string;
  tasks: Array<{
    id: string;
    title: string;
    owner: TaskOwner;
    risk: TaskRisk;
    status: TaskStatus;
  }>;
}

export interface CreateTaskBoardOptions {
  now?: Date;
}

export type DispatchFocus = "risk-reduction" | "implementation" | "verification";

export interface DispatchPlan {
  version: 1;
  maxParallelism: number;
  waves: Array<{
    wave: number;
    focus: DispatchFocus;
    packetIds: string[];
  }>;
}

export interface CreateDispatchPlanOptions {
  maxParallelism?: number;
}

export function parseBrief(markdown: string): ParsedBrief {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const title = readTitle(lines);
  const sections = readSections(lines);
  const summary = readSummary(lines);
  const deliverables = readBulletSection(sections, "deliverables");
  const constraints = readBulletSection(sections, "constraints");
  const successMetrics = readBulletSection(sections, "success metrics");

  return {
    title,
    summary,
    deliverables:
      deliverables.length > 0
        ? deliverables
        : [
            `Clarify product requirements for ${title}`,
            `Implement core workflow for ${title}`,
            `Verify launch readiness for ${title}`,
          ],
    constraints,
    successMetrics,
  };
}

export function createTaskPackets(markdown: string, options: CreateTaskPacketsOptions = {}): TaskPacket[] {
  const brief = parseBrief(markdown);
  const packets = brief.deliverables.map((deliverable) => createPacket(brief, [deliverable]));
  const maxParallelism = options.maxParallelism ?? packets.length;

  if (maxParallelism >= packets.length) {
    return packets;
  }

  return groupPackets(brief, packets, Math.max(1, maxParallelism));
}

export function renderPromptMarkdown(packet: TaskPacket): string {
  return [
    `# Agent Task: ${packet.title}`,
    "",
    `Owner: ${packet.owner}`,
    `Risk: ${packet.risk}`,
    `Brief: ${packet.briefTitle}`,
    "",
    "## Deliverables",
    ...packet.deliverables.map((deliverable) => `- ${deliverable}`),
    "",
    "## Acceptance Criteria",
    ...packet.acceptanceCriteria.map((criterion) => `- ${criterion}`),
    "",
    "## Output",
    "Return changed files, verification commands, and any unresolved risks.",
  ].join("\n");
}

export function serializePackets(packets: TaskPacket[]): SerializedPackets {
  const markdown = [
    "# Agent Task Packets",
    "",
    ...packets.flatMap((packet, index) => [
      `## Packet ${index + 1}`,
      "",
      `ID: ${packet.id}`,
      "",
      renderPromptMarkdown(packet),
      "",
    ]),
  ].join("\n");

  return {
    json: JSON.stringify(packets, null, 2),
    markdown,
  };
}

export function createTaskBoard(packets: TaskPacket[], options: CreateTaskBoardOptions = {}): TaskBoard {
  return {
    version: 1,
    updatedAt: (options.now ?? new Date()).toISOString(),
    tasks: packets.map((packet) => ({
      id: packet.id,
      title: packet.title,
      owner: packet.owner,
      risk: packet.risk,
      status: "todo",
    })),
  };
}

export function createDispatchPlan(
  packets: TaskPacket[],
  options: CreateDispatchPlanOptions = {},
): DispatchPlan {
  const maxParallelism = Math.max(1, options.maxParallelism ?? packets.length);
  const sorted = packets
    .map((packet, index) => ({ packet, index }))
    .sort((left, right) => riskRank(right.packet.risk) - riskRank(left.packet.risk) || left.index - right.index)
    .map(({ packet }) => packet);
  const waves: DispatchPlan["waves"] = [];

  for (let index = 0; index < sorted.length; index += maxParallelism) {
    const wavePackets = sorted.slice(index, index + maxParallelism);
    waves.push({
      wave: waves.length + 1,
      focus: dispatchFocus(wavePackets),
      packetIds: wavePackets.map((packet) => packet.id),
    });
  }

  return {
    version: 1,
    maxParallelism,
    waves,
  };
}

function createPacket(brief: ParsedBrief, deliverables: string[]): TaskPacket {
  const firstDeliverable = deliverables[0] ?? brief.title;
  const owner = detectOwner(deliverables);
  const risk = detectRisk(deliverables, owner);
  const title = titleFromDeliverable(firstDeliverable);

  return {
    id: `${slugify(brief.title)}-${slugify(title)}`,
    briefTitle: brief.title,
    title,
    owner,
    risk,
    deliverables,
    acceptanceCriteria: [
      ...deliverables.map((deliverable) => `Implements: ${deliverable}`),
      ...brief.constraints.map((constraint) => `Respects constraint: ${constraint}`),
      ...brief.successMetrics.map((metric) => `Supports metric: ${metric}`),
    ],
  };
}

function groupPackets(brief: ParsedBrief, packets: TaskPacket[], maxParallelism: number): TaskPacket[] {
  const sorted = [...packets].sort((left, right) => riskRank(right.risk) - riskRank(left.risk));
  const groupSize = Math.ceil(sorted.length / maxParallelism);
  const groups: TaskPacket[] = [];

  for (let index = 0; index < sorted.length; index += groupSize) {
    const group = sorted.slice(index, index + groupSize);
    groups.push(createPacket(brief, group.flatMap((packet) => packet.deliverables)));
  }

  return groups;
}

function readTitle(lines: string[]): string {
  const heading = lines.find((line) => line.trim().startsWith("# "));
  return heading ? heading.replace(/^#\s+/, "").trim() : "Untitled Brief";
}

function readSummary(lines: string[]): string {
  const content: string[] = [];
  let seenTitle = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith("# ")) {
      seenTitle = true;
      continue;
    }
    if (seenTitle && trimmed.startsWith("## ")) {
      break;
    }
    if (seenTitle && trimmed) {
      content.push(trimmed);
    }
  }

  return content.join(" ");
}

function readSections(lines: string[]): Map<string, string[]> {
  const sections = new Map<string, string[]>();
  let current: string | undefined;

  for (const line of lines) {
    const heading = line.match(/^##\s+(.+)$/);
    if (heading) {
      current = heading[1]?.trim().toLowerCase();
      sections.set(current, []);
      continue;
    }

    if (current) {
      sections.get(current)?.push(line);
    }
  }

  return sections;
}

function readBulletSection(sections: Map<string, string[]>, name: string): string[] {
  return (sections.get(name) ?? [])
    .map((line) => line.trim())
    .filter((line) => /^[-*]\s+/.test(line))
    .map((line) => line.replace(/^[-*]\s+/, "").trim());
}

function detectOwner(deliverables: string[]): TaskOwner {
  const text = deliverables.join(" ").toLowerCase();
  if (/\b(frontend|ui|drawer|component|client)\b/.test(text)) return "frontend";
  if (/\b(api|endpoint|database|server|backend|orders?)\b/.test(text)) return "backend";
  if (/\b(security|risk|pci|fraud|auth|permission)\b/.test(text)) return "security";
  if (/\b(qa|test|regression|verification)\b/.test(text)) return "qa";
  return "product";
}

function detectRisk(deliverables: string[], owner: TaskOwner): TaskRisk {
  const text = deliverables.join(" ").toLowerCase();
  if (owner === "qa") {
    return "low";
  }
  if (owner === "frontend") {
    return "medium";
  }
  if (owner === "backend" || owner === "security" || /\b(pci|fraud|auth|migration)\b/.test(text)) {
    return "high";
  }
  if (/\b(payment|feature flag|launch|integration)\b/.test(text)) {
    return "medium";
  }
  return "low";
}

function titleFromDeliverable(deliverable: string): string {
  const words = deliverable
    .replace(/[^\w\s-]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  const selected: string[] = [];

  for (const word of words) {
    if (selected.length > 0 && STOP_WORDS.has(word.toLowerCase())) {
      break;
    }
    selected.push(word);
    if (selected.length === 3) break;
  }

  return selected.join(" ");
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function riskRank(risk: TaskRisk): number {
  return { low: 1, medium: 2, high: 3 }[risk];
}

function dispatchFocus(packets: TaskPacket[]): DispatchFocus {
  if (packets.some((packet) => packet.risk === "high")) {
    return "risk-reduction";
  }

  if (packets.some((packet) => packet.owner === "qa")) {
    return "verification";
  }

  return "implementation";
}

const STOP_WORDS = new Set(["for", "with", "and", "or", "to", "of", "in"]);
