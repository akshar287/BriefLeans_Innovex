import type {
  Brief,
  BriefStatus,
  Deliverable,
  DeliverableStatus,
  Item,
  ProjectType,
} from "../shared/types";
import { getChecklist, getChecklistSlotMap } from "./checklists";

export interface ApplyRulesOptions {
  /**
   * When true, inserts missing checklist slots from config (Rule 4).
   * Keep false (default) for browser edits so deleting an item does not
   * unexpectedly re-insert it.
   */
  backfillMissingSlots?: boolean;
  /**
   * When true (default), preserves `confirmedByUser === true` on confirmed
   * items with no verified quote during user edits. Set to false during
   * initial AI analysis so the model can never bypass Rule 2.
   */
  respectUserConfirmation?: boolean;
}

/**
 * Normalises text for quote comparison:
 * - Curly single/double quotes -> straight ASCII quotes
 * - Lowercase
 * - Collapse all whitespace runs to a single space and trim
 */
export function normalizeText(text: string): string {
  return text
    .replace(/[\u2018\u2019\u201A\u201B]/g, "'")
    .replace(/[\u201C\u201D\u201E\u201F]/g, '"')
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Rule 1: Keeps only quotes found in `originalRequest` after normalisation,
 * and deduplicates quotes that match each other after normalisation.
 */
export function verifyAndDedupeQuotes(
  quotes: string[],
  originalRequest: string
): string[] {
  const normalizedOriginal = normalizeText(originalRequest);
  if (!normalizedOriginal || quotes.length === 0) {
    return [];
  }

  const seen = new Set<string>();
  const verified: string[] = [];

  for (const rawQuote of quotes) {
    const trimmed = rawQuote.trim();
    if (!trimmed) continue;

    const normalizedQuote = normalizeText(trimmed);
    if (!normalizedQuote) continue;

    if (!normalizedOriginal.includes(normalizedQuote)) continue;
    if (seen.has(normalizedQuote)) continue;

    seen.add(normalizedQuote);
    verified.push(trimmed);
  }

  return verified;
}

function makeUniqueId(base: string, usedIds: Set<string>): string {
  let candidate = base;
  let counter = 2;
  while (usedIds.has(candidate)) {
    candidate = `${base}-${counter}`;
    counter += 1;
  }
  usedIds.add(candidate);
  return candidate;
}

/**
 * Rule 6: A deliverable is "Ready" only if it links to at least one item
 * and every linked item is "confirmed".
 */
export function getDeliverableReadiness(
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

/**
 * Rule 7: A brief is "Ready to start" only if no "blocking" item is
 * "unclear", "missing", or "conflicting".
 */
export function getBriefReadiness(brief: Brief): BriefStatus {
  const hasOpenBlocking = brief.items.some(
    (item) => item.priority === "blocking" && item.status !== "confirmed"
  );
  return hasOpenBlocking ? "Needs clarification" : "Ready to start";
}

/**
 * Builds a manual checklist brief from the configured slots while keeping
 * the user's exact `originalRequest`.
 */
export function buildManualChecklistBrief(
  projectType: ProjectType,
  originalRequest: string
): Brief {
  const items: Item[] = getChecklist(projectType).map((entry) => ({
    id: `manual-${entry.slot}`,
    slot: entry.slot,
    title: entry.title,
    value: "Please review the request and fill this in manually.",
    status: "missing",
    quotes: [],
    question: entry.defaultQuestion,
    priority: entry.defaultPriority,
  }));

  const blockingIds = items
    .filter((item) => item.priority === "blocking")
    .map((item) => item.id);
  const otherIds = items
    .filter((item) => item.priority !== "blocking")
    .map((item) => item.id);

  return {
    projectTitle: `${projectType} Project Brief (Manual Checklist)`,
    projectType,
    originalRequest,
    items,
    deliverables: [
      {
        id: "del-manual-scope",
        title: "Confirmed project scope",
        itemIds: blockingIds,
        done: false,
      },
      {
        id: "del-manual-details",
        title: "Supporting details and handover",
        itemIds: otherIds,
        done: false,
      },
    ],
  };
}

/**
 * Browser-safe rule enforcement hook (no Node modules, no process.env, no AI SDK).
 *
 * Enforces:
 * - Rule 1: Quote verification & deduplication after normalisation
 * - Rule 2: "confirmed" with no verified quote -> "unclear" (unless confirmedByUser === true)
 * - Rule 3: "conflicting" with fewer than 2 distinct verified quotes -> "unclear"
 * - Rule 4 (optional via `backfillMissingSlots`): backfill missing checklist slots
 * - Rule 5: Non-empty question on every "unclear", "missing", or "conflicting" item
 */
export function applyRules(brief: Brief, options: ApplyRulesOptions = {}): Brief {
  const backfillMissingSlots = options.backfillMissingSlots ?? false;
  const respectUserConfirmation = options.respectUserConfirmation ?? true;

  const slotMap = getChecklistSlotMap(brief.projectType);
  const originalRequest = brief.originalRequest;
  const usedIds = new Set<string>();
  const presentSlots = new Set<string>();

  const normalizedItems: Item[] = brief.items.map((rawItem) => {
    const itemId = makeUniqueId(rawItem.id, usedIds);
    presentSlots.add(rawItem.slot);

    const slotConfig = slotMap.get(rawItem.slot);
    // Rule 1: verify & deduplicate quotes against originalRequest
    const verifiedQuotes = verifyAndDedupeQuotes(rawItem.quotes, originalRequest);

    let status = rawItem.status;
    let confirmedByUser: boolean | undefined = undefined;

    // Rule 2: confirmed without verified quote -> unclear (unless confirmedByUser)
    if (status === "confirmed" && verifiedQuotes.length === 0) {
      if (respectUserConfirmation && rawItem.confirmedByUser === true) {
        confirmedByUser = true;
      } else {
        status = "unclear";
      }
    } else if (status === "confirmed") {
      confirmedByUser = respectUserConfirmation && rawItem.confirmedByUser === true ? false : undefined;
    }

    // Rule 3: conflicting with fewer than 2 distinct verified quotes -> unclear
    if (status === "conflicting" && verifiedQuotes.length < 2) {
      status = "unclear";
    }

    // Rule 5: every open item must have a non-empty question
    let question: string | null = null;
    if (status === "confirmed") {
      question = null;
    } else {
      const trimmedQuestion = rawItem.question?.trim() ?? "";
      question =
        trimmedQuestion.length > 0
          ? trimmedQuestion
          : slotConfig?.defaultQuestion ??
            `Could you clarify details about ${rawItem.title.toLowerCase()}?`;
    }

    const result: Item = {
      id: itemId,
      slot: rawItem.slot,
      title: rawItem.title,
      value: rawItem.value,
      status,
      quotes: verifiedQuotes,
      question,
      priority: rawItem.priority,
    };

    if (confirmedByUser !== undefined) {
      result.confirmedByUser = confirmedByUser;
    }

    return result;
  });

  // Rule 4: backfill every missing checklist slot during initial analysis
  if (backfillMissingSlots) {
    for (const slotConfig of getChecklist(brief.projectType)) {
      if (presentSlots.has(slotConfig.slot)) continue;

      const missingId = makeUniqueId(`missing-${slotConfig.slot}`, usedIds);
      normalizedItems.push({
        id: missingId,
        slot: slotConfig.slot,
        title: slotConfig.title,
        value: "Not specified in the request.",
        status: "missing",
        quotes: [],
        question: slotConfig.defaultQuestion,
        priority: slotConfig.defaultPriority,
      });
      presentSlots.add(slotConfig.slot);
    }
  }

  const validItemIds = new Set(normalizedItems.map((item) => item.id));
  const normalizedDeliverables: Deliverable[] = brief.deliverables.map(
    (deliverable) => ({
      ...deliverable,
      itemIds: Array.from(
        new Set(deliverable.itemIds.filter((id) => validItemIds.has(id)))
      ),
    })
  );

  return {
    ...brief,
    originalRequest,
    items: normalizedItems,
    deliverables: normalizedDeliverables,
  };
}

/**
 * Full rule enforcement for initial AI analysis (enables Rule 4 slot backfill
 * and ignores any model-supplied `confirmedByUser` flag).
 */
export function enforceAnalysisRules(brief: Brief): Brief {
  return applyRules(brief, {
    backfillMissingSlots: true,
    respectUserConfirmation: false,
  });
}
