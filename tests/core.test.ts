import { describe, expect, test } from "vitest";
import {
  createTaskBoard,
  createDispatchPlan,
  createTaskPackets,
  parseBrief,
  renderPromptMarkdown,
  serializePackets,
} from "../src/index.js";

const brief = `# Checkout Assistant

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
- Keep payment errors below 1%
`;

describe("parseBrief", () => {
  test("extracts title, summary, deliverables, constraints, and success metrics", () => {
    const parsed = parseBrief(brief);

    expect(parsed.title).toBe("Checkout Assistant");
    expect(parsed.summary).toContain("guided checkout assistant");
    expect(parsed.deliverables).toEqual([
      "Frontend checkout drawer with payment step validation",
      "Orders API endpoint that creates draft orders",
      "Risk review for PCI scope and fraud signals",
      "QA regression plan for checkout happy path and abandoned cart recovery",
    ]);
    expect(parsed.constraints).toEqual([
      "Launch behind a feature flag",
      "No new payment processor",
    ]);
    expect(parsed.successMetrics).toEqual([
      "Reduce checkout abandonment by 8%",
      "Keep payment errors below 1%",
    ]);
  });

  test("uses fallback deliverables when a brief has no explicit deliverables section", () => {
    const parsed = parseBrief(`# Search Refresh

Improve search relevance and instrument the ranking changes.`);

    expect(parsed.deliverables).toEqual([
      "Clarify product requirements for Search Refresh",
      "Implement core workflow for Search Refresh",
      "Verify launch readiness for Search Refresh",
    ]);
  });
});

describe("createTaskPackets", () => {
  test("splits deliverables into deterministic packets by owner and risk", () => {
    const packets = createTaskPackets(brief);

    expect(packets).toHaveLength(4);
    expect(packets.map((packet) => packet.id)).toEqual([
      "checkout-assistant-frontend-checkout-drawer",
      "checkout-assistant-orders-api-endpoint",
      "checkout-assistant-risk-review",
      "checkout-assistant-qa-regression-plan",
    ]);
    expect(packets.map((packet) => [packet.owner, packet.risk])).toEqual([
      ["frontend", "medium"],
      ["backend", "high"],
      ["security", "high"],
      ["qa", "low"],
    ]);
    expect(packets[0]).toMatchObject({
      briefTitle: "Checkout Assistant",
      deliverables: ["Frontend checkout drawer with payment step validation"],
      acceptanceCriteria: [
        "Implements: Frontend checkout drawer with payment step validation",
        "Respects constraint: Launch behind a feature flag",
        "Respects constraint: No new payment processor",
        "Supports metric: Reduce checkout abandonment by 8%",
        "Supports metric: Keep payment errors below 1%",
      ],
    });
  });

  test("groups related deliverables when maxParallelism limits packet count", () => {
    const packets = createTaskPackets(brief, { maxParallelism: 2 });

    expect(packets).toHaveLength(2);
    expect(packets[0].deliverables).toEqual([
      "Orders API endpoint that creates draft orders",
      "Risk review for PCI scope and fraud signals",
    ]);
    expect(packets[0].owner).toBe("backend");
    expect(packets[0].risk).toBe("high");
    expect(packets[1].deliverables).toEqual([
      "Frontend checkout drawer with payment step validation",
      "QA regression plan for checkout happy path and abandoned cart recovery",
    ]);
  });
});

describe("renderPromptMarkdown", () => {
  test("renders a concise agent prompt for a packet", () => {
    const [packet] = createTaskPackets(brief);
    const markdown = renderPromptMarkdown(packet);

    expect(markdown).toContain("# Agent Task: Frontend checkout drawer");
    expect(markdown).toContain("Owner: frontend");
    expect(markdown).toContain("- Frontend checkout drawer with payment step validation");
    expect(markdown).toContain("## Acceptance Criteria");
    expect(markdown).toContain("Respects constraint: No new payment processor");
  });
});

describe("serializePackets", () => {
  test("serializes packet JSON and Markdown prompt output", () => {
    const packets = createTaskPackets(brief, { maxParallelism: 2 });
    const serialized = serializePackets(packets);

    expect(JSON.parse(serialized.json)).toHaveLength(2);
    expect(serialized.markdown).toContain("# Agent Task Packets");
    expect(serialized.markdown).toContain("checkout-assistant-orders-api-endpoint");
    expect(serialized.markdown).toContain("## Packet 2");
  });
});

describe("createTaskBoard", () => {
  test("creates a simple task board with todo tasks from packets", () => {
    const packets = createTaskPackets(brief, { maxParallelism: 2 });
    const board = createTaskBoard(packets, {
      now: new Date("2026-06-08T12:00:00.000Z"),
    });

    expect(board).toEqual({
      version: 1,
      updatedAt: "2026-06-08T12:00:00.000Z",
      tasks: [
        {
          id: "checkout-assistant-orders-api-endpoint",
          title: "Orders API endpoint",
          owner: "backend",
          risk: "high",
          status: "todo",
        },
        {
          id: "checkout-assistant-frontend-checkout-drawer",
          title: "Frontend checkout drawer",
          owner: "frontend",
          risk: "medium",
          status: "todo",
        },
      ],
    });
  });
});

describe("createDispatchPlan", () => {
  test("groups packets into risk-first waves within the parallelism limit", () => {
    const packets = createTaskPackets(brief);
    const plan = createDispatchPlan(packets, { maxParallelism: 2 });

    expect(plan).toEqual({
      version: 1,
      maxParallelism: 2,
      waves: [
        {
          wave: 1,
          focus: "risk-reduction",
          packetIds: [
            "checkout-assistant-orders-api-endpoint",
            "checkout-assistant-risk-review",
          ],
        },
        {
          wave: 2,
          focus: "verification",
          packetIds: [
            "checkout-assistant-frontend-checkout-drawer",
            "checkout-assistant-qa-regression-plan",
          ],
        },
      ],
    });
  });
});
