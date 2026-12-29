import { z } from "zod";

export const PROJECT_TYPES = ["Website", "App", "Design"] as const;
export const ITEM_STATUSES = [
  "confirmed",
  "unclear",
  "missing",
  "conflicting",
] as const;
export const PRIORITIES = ["blocking", "important", "optional"] as const;

export const ProjectTypeSchema = z.enum(PROJECT_TYPES);
export const ItemStatusSchema = z.enum(ITEM_STATUSES);
export const PrioritySchema = z.enum(PRIORITIES);

export const ItemSchema = z.object({
  id: z.string().min(1),
  slot: z.string().min(1),
  title: z.string().min(1),
  value: z.string(),
  status: ItemStatusSchema,
  quotes: z.array(z.string()),
  question: z.string().nullable(),
  priority: PrioritySchema,
  /** Set when a user marks an item confirmed without a verified client quote. */
  confirmedByUser: z.boolean().optional(),
});

export const DeliverableSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  itemIds: z.array(z.string()),
  done: z.boolean(),
});

export const BriefSchema = z.object({
  projectTitle: z.string().min(1),
  projectType: ProjectTypeSchema,
  originalRequest: z.string(),
  items: z.array(ItemSchema),
  deliverables: z.array(DeliverableSchema),
});

export const REQUEST_MIN_LENGTH = 20;
export const REQUEST_MAX_LENGTH = 5000;

export const AnalyzeRequestSchema = z.object({
  request: z
    .string()
    .max(
      REQUEST_MAX_LENGTH,
      `Please keep the request under ${REQUEST_MAX_LENGTH} characters.`
    )
    .refine(
      (value) => value.trim().length >= REQUEST_MIN_LENGTH,
      `Please enter at least ${REQUEST_MIN_LENGTH} characters.`
    ),
  projectType: ProjectTypeSchema,
});

export const AnalyzeSourceSchema = z.enum([
  "ai",
  "manual-fallback",
  "sample-stub",
  "saved-example",
]);

export const AnalyzeResponseSchema = z.object({
  brief: BriefSchema,
  source: AnalyzeSourceSchema,
  warning: z.string().optional(),
});

export type ProjectType = z.infer<typeof ProjectTypeSchema>;
export type ItemStatus = z.infer<typeof ItemStatusSchema>;
export type Priority = z.infer<typeof PrioritySchema>;
export type Item = z.infer<typeof ItemSchema>;
export type Deliverable = z.infer<typeof DeliverableSchema>;
export type Brief = z.infer<typeof BriefSchema>;
export type AnalyzeRequest = z.infer<typeof AnalyzeRequestSchema>;
export type AnalyzeSource = z.infer<typeof AnalyzeSourceSchema>;
export type AnalyzeResponse = z.infer<typeof AnalyzeResponseSchema>;

export type DeliverableStatus = "Ready" | "Needs confirmation";
export type BriefStatus = "Ready to start" | "Needs clarification";

export interface BriefSummary {
  openBlockingCount: number;
  status: BriefStatus;
  counts: Record<ItemStatus, number>;
  readyDeliverablesCount: number;
  totalDeliverablesCount: number;
}

export interface ClientQuestionsSplit {
  primary: Item[];
  additional: Item[];
}
