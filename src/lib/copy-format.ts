import { getBriefSummary, getDeliverableStatus } from "./brief-helpers";
import type { Brief, Item, ItemStatus } from "./shared/types";

const STATUS_HEADINGS: Array<{ status: ItemStatus; heading: string }> = [
  { status: "confirmed", heading: "CONFIRMED" },
  { status: "unclear", heading: "UNCLEAR" },
  { status: "missing", heading: "MISSING" },
  { status: "conflicting", heading: "CONFLICTING" },
];

function formatItemLine(item: Item): string {
  const valueText = item.value.trim() || "(no details yet)";
  const lines = [`- [${item.priority.toUpperCase()}] ${item.title}: ${valueText}`];

  if (item.status === "confirmed" && item.quotes.length === 0) {
    lines.push("  Source: Confirmed by user");
  } else if (item.quotes.length > 0) {
    for (const quote of item.quotes) {
      lines.push(`  Quote: "${quote}"`);
    }
  }

  if (item.status !== "confirmed" && item.question?.trim()) {
    lines.push(`  Question: ${item.question.trim()}`);
  }

  return lines.join("\n");
}

/**
 * Formats the current (possibly edited) brief into clean, readable plain text
 * suitable for pasting into email, WhatsApp, Slack, or a document.
 */
export function formatBriefForCopy(
  brief: Brief,
  questionsMessage: string
): string {
  const summary = getBriefSummary(brief);
  const quotedRequest = brief.originalRequest
    .split(/\r?\n/)
    .map((line) => `> ${line}`)
    .join("\n");

  const sections: string[] = [
    brief.projectTitle,
    `Project type: ${brief.projectType}`,
    `Status: ${summary.status} (${summary.openBlockingCount} open blocking ${
      summary.openBlockingCount === 1 ? "item" : "items"
    })`,
    "",
    "ORIGINAL REQUEST",
    quotedRequest,
  ];

  for (const { status, heading } of STATUS_HEADINGS) {
    const group = brief.items.filter((item) => item.status === status);
    sections.push("", heading);
    if (group.length === 0) {
      sections.push("- None");
    } else {
      sections.push(...group.map(formatItemLine));
    }
  }

  sections.push("", "DELIVERABLES CHECKLIST");
  if (brief.deliverables.length === 0) {
    sections.push("- None");
  } else {
    for (const del of brief.deliverables) {
      const check = del.done ? "[x]" : "[ ]";
      const delStatus = getDeliverableStatus(del, brief.items);
      sections.push(`- ${check} ${del.title} (${delStatus})`);
    }
  }

  sections.push("", "QUESTIONS FOR THE CLIENT");
  sections.push(questionsMessage.trim() || "None — ready to start.");

  return sections.join("\n");
}
