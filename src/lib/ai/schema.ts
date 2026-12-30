import { Type, type Schema } from "@google/genai";
import { ITEM_STATUSES, PRIORITIES, PROJECT_TYPES } from "../shared/types";

/**
 * Gemini structured JSON output schema matching BriefSchema.
 * Note: `originalRequest` and `confirmedByUser` are intentionally omitted
 * because the server always copies `originalRequest` from user input and
 * never trusts model-supplied confirmation flags.
 */
export const BRIEF_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    projectTitle: {
      type: Type.STRING,
      description: "Short plain-English title summarizing the project.",
    },
    projectType: {
      type: Type.STRING,
      format: "enum",
      enum: [...PROJECT_TYPES],
      description: "Project category matching the requested type.",
    },
    items: {
      type: Type.ARRAY,
      description: "Extracted checklist items, one per checklist slot.",
      items: {
        type: Type.OBJECT,
        properties: {
          id: {
            type: Type.STRING,
            description: "Unique stable identifier for this item (e.g. goal-1).",
          },
          slot: {
            type: Type.STRING,
            description: "Exact checklist slot key.",
          },
          title: {
            type: Type.STRING,
            description: "Plain-English item title.",
          },
          value: {
            type: Type.STRING,
            description: "Plain-English summary of what the request says.",
          },
          status: {
            type: Type.STRING,
            format: "enum",
            enum: [...ITEM_STATUSES],
            description:
              "confirmed (clear + quote), unclear (vague/inferred), missing (not addressed), or conflicting (two contradicting quotes).",
          },
          quotes: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description:
              "Exact verbatim substrings copied character for character from the client request.",
          },
          question: {
            type: Type.STRING,
            nullable: true,
            description:
              "One plain, polite English question if status is unclear/missing/conflicting; null if confirmed.",
          },
          priority: {
            type: Type.STRING,
            format: "enum",
            enum: [...PRIORITIES],
            description: "blocking, important, or optional.",
          },
        },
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
      },
    },
    deliverables: {
      type: Type.ARRAY,
      description: "Client-facing deliverables grouped by linked item IDs.",
      items: {
        type: Type.OBJECT,
        properties: {
          id: {
            type: Type.STRING,
            description: "Unique identifier for this deliverable (e.g. del-1).",
          },
          title: {
            type: Type.STRING,
            description: "Plain-English deliverable title.",
          },
          itemIds: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "List of item IDs required for this deliverable.",
          },
          done: {
            type: Type.BOOLEAN,
            description: "Always false for initial analysis.",
          },
        },
        required: ["id", "title", "itemIds", "done"],
      },
    },
  },
  required: ["projectTitle", "projectType", "items", "deliverables"],
};
