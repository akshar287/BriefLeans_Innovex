import type { Brief, ProjectType } from "../shared/types";

/**
 * Placeholder implementation for team handoff.
 * Returns a sample brief while keeping the user's exact `originalRequest`.
 * Replace this file on the AI branch with the live Gemini integration.
 */
export async function analyzeRequest(
  request: string,
  projectType: ProjectType
): Promise<Brief> {
  const firstSnippet = request.trim().slice(0, 60);

  return {
    projectTitle: `Sample ${projectType} Brief`,
    projectType,
    originalRequest: request,
    items: [
      {
        id: "goal-1",
        slot: "goal",
        title: "Project goal",
        value: `Placeholder goal extracted from the ${projectType.toLowerCase()} request.`,
        status: "confirmed",
        quotes: firstSnippet ? [firstSnippet] : [],
        question: null,
        priority: "blocking",
      },
      {
        id: "design-style-1",
        slot: "design_style",
        title: "Design style",
        value: "Tone and visual style need more specific direction.",
        status: "unclear",
        quotes: [],
        question:
          "Could you share 2 or 3 examples that show the exact visual style you want?",
        priority: "important",
      },
      {
        id: "budget-1",
        slot: "budget",
        title: "Budget",
        value: "Not specified in the request.",
        status: "missing",
        quotes: [],
        question: "What budget range have you set aside for this project?",
        priority: "blocking",
      },
      {
        id: "deadline-1",
        slot: "deadline",
        title: "Deadline",
        value: "Timeline needs to be confirmed before starting.",
        status: "missing",
        quotes: [],
        question: "What exact date do you need the project delivered by?",
        priority: "blocking",
      },
    ],
    deliverables: [
      {
        id: "del-1",
        title: `Approved ${projectType.toLowerCase()} scope`,
        itemIds: ["goal-1", "budget-1", "deadline-1"],
        done: false,
      },
      {
        id: "del-2",
        title: "Visual direction and layout",
        itemIds: ["design-style-1"],
        done: false,
      },
    ],
  };
}
