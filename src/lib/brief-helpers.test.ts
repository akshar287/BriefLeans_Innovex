import { describe, expect, it } from "vitest";
import {
  buildFallbackManualBrief,
  findHighlightRanges,
  formatDefaultQuestionsMessage,
  getBriefSummary,
  getDeliverableStatus,
  recalculateBriefAfterEdit,
  selectClientQuestions,
} from "./brief-helpers";
import type { Brief, Item } from "./shared/types";

describe("brief-helpers", () => {
  it("finds highlight ranges even with curly quotes, case, and whitespace differences", () => {
    const original = "We need a \u201Cmodern,\n  simple\u201D website for Bob\u2019s Bakery.";
    const ranges = findHighlightRanges(original, [
      '"modern, simple" website',
      "bob's bakery",
    ]);

    expect(ranges).toHaveLength(2);
    expect(original.slice(ranges[0]!.start, ranges[0]!.end)).toBe(
      "\u201Cmodern,\n  simple\u201D website"
    );
    expect(original.slice(ranges[1]!.start, ranges[1]!.end)).toBe(
      "Bob\u2019s Bakery"
    );
  });

  it("returns Ready only when all linked deliverable items are confirmed", () => {
    const items: Item[] = [
      {
        id: "i1",
        slot: "goal",
        title: "Goal",
        value: "Sell cakes",
        status: "confirmed",
        quotes: ["sell cakes"],
        question: null,
        priority: "blocking",
      },
      {
        id: "i2",
        slot: "budget",
        title: "Budget",
        value: "Unknown",
        status: "missing",
        quotes: [],
        question: "What is your budget?",
        priority: "blocking",
      },
    ];

    expect(
      getDeliverableStatus(
        { id: "d1", title: "Scope", itemIds: ["i1"], done: false },
        items
      )
    ).toBe("Ready");

    expect(
      getDeliverableStatus(
        { id: "d2", title: "Build", itemIds: ["i1", "i2"], done: false },
        items
      )
    ).toBe("Needs confirmation");

    expect(
      getDeliverableStatus(
        { id: "d3", title: "Empty", itemIds: [], done: false },
        items
      )
    ).toBe("Needs confirmation");
  });

  it("marks brief Ready to start only when no blocking items are open", () => {
    const brief: Brief = {
      projectTitle: "Test",
      projectType: "Website",
      originalRequest: "Sell cakes online.",
      items: [
        {
          id: "i1",
          slot: "goal",
          title: "Goal",
          value: "Sell cakes",
          status: "confirmed",
          quotes: ["Sell cakes"],
          question: null,
          priority: "blocking",
        },
        {
          id: "i2",
          slot: "hosting",
          title: "Hosting",
          value: "TBD",
          status: "missing",
          quotes: [],
          question: "Do you have hosting?",
          priority: "optional",
        },
      ],
      deliverables: [{ id: "d1", title: "Goal", itemIds: ["i1"], done: false }],
    };

    expect(getBriefSummary(brief).status).toBe("Ready to start");
    expect(getBriefSummary(brief).openBlockingCount).toBe(0);
  });

  it("recalculates user-confirmed items, cleans dangling deliverable links, and fills blank questions", () => {
    const brief: Brief = {
      projectTitle: "Cafe Site",
      projectType: "Website",
      originalRequest: "Need a cafe website.",
      items: [
        {
          id: "i1",
          slot: "budget",
          title: "Budget",
          value: "INR 30,000",
          status: "confirmed",
          quotes: [],
          question: "What budget?",
          priority: "blocking",
          confirmedByUser: true,
        },
        {
          id: "i2",
          slot: "pages",
          title: "Pages",
          value: "Unclear",
          status: "unclear",
          quotes: [],
          question: "  ",
          priority: "blocking",
        },
      ],
      deliverables: [
        { id: "d1", title: "Scope", itemIds: ["i1", "deleted-id"], done: false },
      ],
    };

    const updated = recalculateBriefAfterEdit(brief);
    expect(updated.items[0]?.confirmedByUser).toBe(true);
    expect(updated.items[0]?.question).toBeNull();
    expect(updated.items[1]?.question).toBeTruthy();
    expect(updated.deliverables[0]?.itemIds).toEqual(["i1"]);
    expect(getDeliverableStatus(updated.deliverables[0]!, updated.items)).toBe(
      "Ready"
    );
  });

  it("splits questions into at most 5 primary ordered by priority and status", () => {
    const items: Item[] = [
      { id: "1", slot: "a", title: "A", value: "", status: "unclear", quotes: [], question: "Q1?", priority: "optional" },
      { id: "2", slot: "b", title: "B", value: "", status: "missing", quotes: [], question: "Q2?", priority: "blocking" },
      { id: "3", slot: "c", title: "C", value: "", status: "conflicting", quotes: [], question: "Q3?", priority: "blocking" },
      { id: "4", slot: "d", title: "D", value: "", status: "unclear", quotes: [], question: "Q4?", priority: "important" },
      { id: "5", slot: "e", title: "E", value: "", status: "missing", quotes: [], question: "Q5?", priority: "important" },
      { id: "6", slot: "f", title: "F", value: "", status: "unclear", quotes: [], question: "Q6?", priority: "blocking" },
    ];

    const split = selectClientQuestions(items, 5);
    expect(split.primary).toHaveLength(5);
    expect(split.additional).toHaveLength(1);
    expect(split.primary[0]?.id).toBe("3");

    const message = formatDefaultQuestionsMessage("Bakery", split.primary);
    expect(message).toContain("1. Q3?");
  });

  it("builds a manual fallback brief preserving the original request", () => {
    const original = "Need a quick logo for my shop.";
    const manual = buildFallbackManualBrief("Design", original);
    expect(manual.originalRequest).toBe(original);
    expect(manual.items.length).toBeGreaterThanOrEqual(10);
  });
});
