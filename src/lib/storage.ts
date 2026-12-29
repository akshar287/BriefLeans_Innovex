import { z } from "zod";
import {
  AnalyzeSourceSchema,
  BriefSchema,
  ProjectTypeSchema,
} from "./shared/types";

const STORAGE_KEY = "brieflens:draft:v1";

export const StoredDraftSchema = z.object({
  requestText: z.string(),
  projectType: ProjectTypeSchema,
  brief: BriefSchema.nullable(),
  source: AnalyzeSourceSchema.nullable(),
  warning: z.string().nullable(),
  questionsMessage: z.string(),
  questionsEditedManually: z.boolean(),
  includeAllQuestions: z.boolean(),
  savedAt: z.string(),
});

export type StoredDraft = z.infer<typeof StoredDraftSchema>;

export function saveDraft(draft: Omit<StoredDraft, "savedAt">): void {
  try {
    if (typeof window === "undefined" || !window.localStorage) return;
    const payload: StoredDraft = {
      ...draft,
      savedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or private-browsing errors cleanly.
  }
}

export function loadDraft(): StoredDraft | null {
  try {
    if (typeof window === "undefined" || !window.localStorage) return null;
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const json: unknown = JSON.parse(raw);
    const parsed = StoredDraftSchema.safeParse(json);
    if (!parsed.success) {
      window.localStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return parsed.data;
  } catch {
    return null;
  }
}

export function clearDraft(): void {
  try {
    if (typeof window === "undefined" || !window.localStorage) return;
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage access errors cleanly.
  }
}
