import { applyRules } from "./ai/rules";
import type {
  Brief,
  BriefSummary,
  ClientQuestionsSplit,
  Deliverable,
  DeliverableStatus,
  Item,
  ItemStatus,
  Priority,
  ProjectType,
} from "./shared/types";

const PRIORITY_ORDER: Record<Priority, number> = {
  blocking: 0,
  important: 1,
  optional: 2,
};

const OPEN_STATUS_ORDER: Record<ItemStatus, number> = {
  conflicting: 0,
  missing: 1,
  unclear: 2,
  confirmed: 3,
};

const FALLBACK_SLOTS: Record<
  ProjectType,
  Array<{ slot: string; title: string; question: string; priority: Priority }>
> = {
  Website: [
    { slot: "goal", title: "Project goal", question: "What is the main outcome you want this website to achieve?", priority: "blocking" },
    { slot: "audience", title: "Target audience", question: "Who are the main people who will visit this website?", priority: "important" },
    { slot: "pages", title: "Pages needed", question: "Which exact pages should be included in the website?", priority: "blocking" },
    { slot: "features", title: "Features and functionality", question: "Which interactive features do you need, such as forms, booking, or payments?", priority: "blocking" },
    { slot: "content", title: "Content and media", question: "Will you provide the written copy, photos, and logo, or should we create them?", priority: "important" },
    { slot: "design_style", title: "Design style", question: "Could you share 2 or 3 example websites or describe the exact look and colours you want?", priority: "important" },
    { slot: "deadline", title: "Deadline", question: "What exact date do you need the website launched by?", priority: "blocking" },
    { slot: "budget", title: "Budget", question: "What budget range have you set aside for this website?", priority: "blocking" },
    { slot: "hosting", title: "Domain and hosting", question: "Do you already own a domain name and hosting plan?", priority: "optional" },
    { slot: "done_definition", title: "Definition of done", question: "What checks must be met before you consider the website finished?", priority: "important" },
  ],
  App: [
    { slot: "goal", title: "Project goal", question: "What main problem should this app solve for users?", priority: "blocking" },
    { slot: "audience", title: "Target audience", question: "Who are the primary users of this app?", priority: "important" },
    { slot: "platforms", title: "Platforms", question: "Which platforms should the app launch on first (iOS, Android, or web)?", priority: "blocking" },
    { slot: "screens", title: "Key screens", question: "Which main screens or user flows must be in version 1?", priority: "blocking" },
    { slot: "features", title: "Core features", question: "Which features are essential for the first release?", priority: "blocking" },
    { slot: "login_accounts", title: "Login and user accounts", question: "Do users need to sign up and log in, and with which method?", priority: "blocking" },
    { slot: "content_data", title: "Content and data", question: "What data or content will the app display and where will it come from?", priority: "important" },
    { slot: "design_style", title: "Design style", question: "Do you have brand guidelines or reference apps whose style you prefer?", priority: "important" },
    { slot: "deadline", title: "Deadline", question: "What exact date do you need the first version ready?", priority: "blocking" },
    { slot: "budget", title: "Budget", question: "What budget range is available for building this app?", priority: "blocking" },
    { slot: "done_definition", title: "Definition of done", question: "What must be working before you consider version 1 complete?", priority: "important" },
  ],
  Design: [
    { slot: "goal", title: "Project goal", question: "What do you want this design work to communicate or achieve?", priority: "blocking" },
    { slot: "audience", title: "Target audience", question: "Who should this design appeal to?", priority: "important" },
    { slot: "deliverable_types", title: "Deliverable types", question: "Which exact design pieces do you need?", priority: "blocking" },
    { slot: "sizes_formats", title: "Sizes and file formats", question: "What exact dimensions and file formats do you need (SVG, PNG, PDF)?", priority: "blocking" },
    { slot: "brand_assets", title: "Existing brand assets", question: "Do you already have a logo, colour palette, fonts, or photos we must use?", priority: "important" },
    { slot: "content_text", title: "Final text and copy", question: "Will you provide the exact text to include on each design?", priority: "important" },
    { slot: "design_style", title: "Design style", question: "Could you share 2 or 3 visual references showing the mood and style you prefer?", priority: "important" },
    { slot: "revisions", title: "Revision rounds", question: "How many rounds of revisions should be included?", priority: "optional" },
    { slot: "deadline", title: "Deadline", question: "What exact date do you need the final design files delivered by?", priority: "blocking" },
    { slot: "budget", title: "Budget", question: "What budget range have you allocated for this design project?", priority: "blocking" },
    { slot: "done_definition", title: "Definition of done", question: "What approval steps or final files will mark this project complete?", priority: "important" },
  ],
};

/**
 * Builds a manual checklist brief if the AI output fails validation twice.
 */
export function buildFallbackManualBrief(
  projectType: ProjectType,
  originalRequest: string
): Brief {
  const items: Item[] = FALLBACK_SLOTS[projectType].map((entry) => ({
    id: `manual-${entry.slot}`,
    slot: entry.slot,
    title: entry.title,
    value: "Please review the request and fill this in manually.",
    status: "missing",
    quotes: [],
    question: entry.question,
    priority: entry.priority,
  }));

  return {
    projectTitle: `${projectType} Project Brief (Manual Checklist)`,
    projectType,
    originalRequest,
    items,
    deliverables: [
      {
        id: "del-manual-scope",
        title: "Confirmed project scope",
        itemIds: items
          .filter((item) => item.priority === "blocking")
          .map((item) => item.id),
        done: false,
      },
      {
        id: "del-manual-details",
        title: "Supporting details and handover",
        itemIds: items
          .filter((item) => item.priority !== "blocking")
          .map((item) => item.id),
        done: false,
      },
    ],
  };
}

/**
 * Runs the shared browser-safe `applyRules` hook from `src/lib/ai/rules.ts`
 * and keeps deliverable links, questions, and user-confirmed state consistent
 * after every edit.
 */
export function recalculateBriefAfterEdit(brief: Brief): Brief {
  const originalConfirmedByUser = new Map<string, boolean>();
  for (const item of brief.items) {
    if (item.status === "confirmed" && item.quotes.length === 0) {
      originalConfirmedByUser.set(item.id, true);
    } else if (item.confirmedByUser) {
      originalConfirmedByUser.set(item.id, true);
    }
  }

  const ruled = applyRules(brief);

  const items: Item[] = ruled.items.map((item) => {
    const wasUserConfirmed = originalConfirmedByUser.get(item.id) === true;

    // Preserve user confirmation without fabricating a client quote.
    if (wasUserConfirmed && item.quotes.length === 0 && item.status !== "confirmed") {
      return {
        ...item,
        status: "confirmed",
        question: null,
        confirmedByUser: true,
      };
    }

    if (item.status === "confirmed") {
      return {
        ...item,
        question: null,
        confirmedByUser: item.quotes.length === 0 ? true : false,
      };
    }

    const cleanQuestion = item.question?.trim()
      ? item.question.trim()
      : `Could you clarify details about ${item.title.toLowerCase()}?`;

    return {
      ...item,
      question: cleanQuestion,
      confirmedByUser: false,
    };
  });

  const validIds = new Set(items.map((item) => item.id));
  const deliverables: Deliverable[] = ruled.deliverables.map((del) => ({
    ...del,
    itemIds: Array.from(new Set(del.itemIds.filter((id) => validIds.has(id)))),
  }));

  return {
    ...ruled,
    items,
    deliverables,
  };
}

export function getDeliverableStatus(
  deliverable: Deliverable,
  items: Item[]
): DeliverableStatus {
  if (deliverable.itemIds.length === 0) {
    return "Needs confirmation";
  }
  const byId = new Map(items.map((item) => [item.id, item]));
  const allConfirmed = deliverable.itemIds.every((id) => {
    const item = byId.get(id);
    return item !== undefined && item.status === "confirmed";
  });
  return allConfirmed ? "Ready" : "Needs confirmation";
}

export function getBriefSummary(brief: Brief): BriefSummary {
  const counts: Record<ItemStatus, number> = {
    confirmed: 0,
    unclear: 0,
    missing: 0,
    conflicting: 0,
  };

  let openBlockingCount = 0;

  for (const item of brief.items) {
    counts[item.status] += 1;
    if (item.priority === "blocking" && item.status !== "confirmed") {
      openBlockingCount += 1;
    }
  }

  let readyDeliverablesCount = 0;
  for (const deliverable of brief.deliverables) {
    if (getDeliverableStatus(deliverable, brief.items) === "Ready") {
      readyDeliverablesCount += 1;
    }
  }

  return {
    openBlockingCount,
    status: openBlockingCount === 0 ? "Ready to start" : "Needs clarification",
    counts,
    readyDeliverablesCount,
    totalDeliverablesCount: brief.deliverables.length,
  };
}

export function selectClientQuestions(
  items: Item[],
  maxPrimary = 5
): ClientQuestionsSplit {
  const openWithQuestions = items
    .filter(
      (item) =>
        item.status !== "confirmed" &&
        typeof item.question === "string" &&
        item.question.trim().length > 0
    )
    .sort((a, b) => {
      const priorityDiff =
        PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
      if (priorityDiff !== 0) return priorityDiff;
      return OPEN_STATUS_ORDER[a.status] - OPEN_STATUS_ORDER[b.status];
    });

  return {
    primary: openWithQuestions.slice(0, maxPrimary),
    additional: openWithQuestions.slice(maxPrimary),
  };
}

export function formatDefaultQuestionsMessage(
  projectTitle: string,
  items: Item[]
): string {
  const questions = items
    .map((item) => item.question?.trim() ?? "")
    .filter(Boolean);

  if (questions.length === 0) {
    return `Hi! Everything needed to start "${projectTitle}" is confirmed. Let us know when you would like us to begin.`;
  }

  const lines = [
    `Hi! Thanks for sharing the details for "${projectTitle}". Before we get started, could you quickly confirm these points?`,
    "",
    ...questions.map((q, idx) => `${idx + 1}. ${q}`),
    "",
    "Once confirmed, we will lock the scope and share the timeline.",
  ];

  return lines.join("\n");
}

export interface TextRange {
  start: number;
  end: number;
}

function normalizeChar(ch: string): string {
  if (/[\u2018\u2019\u201A\u201B]/.test(ch)) return "'";
  if (/[\u201C\u201D\u201E\u201F]/.test(ch)) return '"';
  return ch.toLowerCase();
}

/**
 * Builds a normalised string plus an index map back to original character positions
 * so quotes match even with case, curly-quote, or whitespace differences.
 */
function buildNormalizedIndexMap(text: string): {
  normalized: string;
  indices: number[];
} {
  let normalized = "";
  const indices: number[] = [];
  let pendingSpace = false;
  let pendingSpaceIdx = -1;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i] ?? "";
    if (/\s/.test(ch)) {
      if (normalized.length > 0 && !pendingSpace) {
        pendingSpace = true;
        pendingSpaceIdx = i;
      }
      continue;
    }

    if (pendingSpace) {
      normalized += " ";
      indices.push(pendingSpaceIdx);
      pendingSpace = false;
    }

    normalized += normalizeChar(ch);
    indices.push(i);
  }

  return { normalized, indices };
}

function normalizeQuoteString(quote: string): string {
  return buildNormalizedIndexMap(quote).normalized;
}

/**
 * Finds merged character highlight ranges inside `originalRequest` for a list of quotes.
 */
export function findHighlightRanges(
  originalRequest: string,
  quotes: string[]
): TextRange[] {
  if (!originalRequest || quotes.length === 0) return [];

  const { normalized, indices } = buildNormalizedIndexMap(originalRequest);
  if (!normalized) return [];

  const rawRanges: TextRange[] = [];

  for (const quote of quotes) {
    const needle = normalizeQuoteString(quote);
    if (!needle) continue;

    let searchFrom = 0;
    const matchIndex = normalized.indexOf(needle, searchFrom);
    if (matchIndex === -1) continue;

    const start = indices[matchIndex];
    const lastNormIdx = matchIndex + needle.length - 1;
    const endStart = indices[lastNormIdx];
    if (start === undefined || endStart === undefined) continue;

    rawRanges.push({ start, end: endStart + 1 });
    searchFrom = matchIndex + needle.length;
    void searchFrom;
  }

  if (rawRanges.length === 0) return [];

  rawRanges.sort((a, b) => a.start - b.start || a.end - b.end);

  const merged: TextRange[] = [];
  for (const range of rawRanges) {
    const prev = merged[merged.length - 1];
    if (!prev || range.start > prev.end) {
      merged.push({ ...range });
    } else if (range.end > prev.end) {
      prev.end = range.end;
    }
  }

  return merged;
}

export function createItemId(): string {
  return `item-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}
