import { describe, expect, it } from "vitest";
import { formatBriefForCopy } from "./copy-format";
import type { Brief } from "./shared/types";

describe("formatBriefForCopy", () => {
  it("formats edited brief fields, Confirmed by user, deliverables, and questions", () => {
    const brief: Brief = {
      projectTitle: "Edited Bakery Website",
      projectType: "Website",
      originalRequest: "Build a website for my bakery.",
      items: [
        {
          id: "i1",
          slot: "goal",
          title: "Goal",
          value: "Online cake orders",
          status: "confirmed",
          quotes: ["website for my bakery"],
          question: null,
          priority: "blocking",
        },
        {
          id: "i2",
          slot: "budget",
          title: "Budget",
          value: "INR 40,000",
          status: "confirmed",
          quotes: [],
          question: null,
          priority: "blocking",
          confirmedByUser: true,
        },
        {
          id: "i3",
          slot: "deadline",
          title: "Deadline",
          value: "Not specified",
          status: "missing",
          quotes: [],
          question: "When should we launch?",
          priority: "blocking",
        },
      ],
      deliverables: [
        { id: "d1", title: "Ordering site", itemIds: ["i1", "i2"], done: true },
        { id: "d2", title: "Launch plan", itemIds: ["i3"], done: false },
      ],
    };

    const output = formatBriefForCopy(brief, "1. When should we launch?");
    expect(output).toContain("Edited Bakery Website");
    expect(output).toContain("> Build a website for my bakery.");
    expect(output).toContain("Source: Confirmed by user");
    expect(output).toContain('Quote: "website for my bakery"');
    expect(output).toContain("- [x] Ordering site (Ready)");
    expect(output).toContain("- [ ] Launch plan (Needs confirmation)");
    expect(output).toContain("1. When should we launch?");
  });
});
