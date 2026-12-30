import { ITEM_STATUSES, PRIORITIES, PROJECT_TYPES } from "../shared/types";

/**
 * Standard JSON Schema describing the Brief output shape expected from Groq.
 * Note: `originalRequest` and `confirmedByUser` are intentionally omitted
 * because the server always copies `originalRequest` from user input and
 * never trusts model-supplied confirmation flags.
 */
export const BRIEF_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["projectTitle", "projectType", "items", "deliverables"],
  properties: {
    projectTitle: {
      type: "string",
      description: "Short plain-English title summarizing the project.",
    },
    projectType: {
      type: "string",
      enum: [...PROJECT_TYPES],
      description: "Project category matching the requested type.",
    },
    items: {
      type: "array",
      description: "Extracted checklist items, one per checklist slot.",
      items: {
        type: "object",
        additionalProperties: false,
        required: [
          "id",
          "slot",
          "title",
          "value",
          "status",
          "quotes",
          "question",
          "priority",
        ],
        properties: {
          id: {
            type: "string",
            description: "Unique stable identifier for this item (e.g. goal-1).",
          },
          slot: {
            type: "string",
            description: "Exact checklist slot key.",
          },
          title: {
            type: "string",
            description: "Plain-English item title.",
          },
          value: {
            type: "string",
            description: "Plain-English summary of what the request says.",
          },
          status: {
            type: "string",
            enum: [...ITEM_STATUSES],
            description:
              "confirmed (clear + quote), unclear (vague/inferred), missing (not addressed), or conflicting (two contradicting quotes).",
          },
          quotes: {
            type: "array",
            items: { type: "string" },
            description:
              "Exact verbatim substrings copied character for character from the client request.",
          },
          question: {
            type: ["string", "null"],
            description:
              "One plain, polite English question if status is unclear/missing/conflicting; null if confirmed.",
          },
          priority: {
            type: "string",
            enum: [...PRIORITIES],
            description: "blocking, important, or optional.",
          },
        },
      },
    },
    deliverables: {
      type: "array",
      description: "Client-facing deliverables grouped by linked item IDs.",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "title", "itemIds", "done"],
        properties: {
          id: {
            type: "string",
            description: "Unique identifier for this deliverable (e.g. del-1).",
          },
          title: {
            type: "string",
            description: "Plain-English deliverable title.",
          },
          itemIds: {
            type: "array",
            items: { type: "string" },
            description: "List of item IDs required for this deliverable.",
          },
          done: {
            type: "boolean",
            description: "Always false for initial analysis.",
          },
        },
      },
    },
  },
} as const;
