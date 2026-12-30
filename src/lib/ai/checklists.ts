import type { Priority, ProjectType } from "../shared/types";

export interface ChecklistSlot {
  readonly slot: string;
  readonly title: string;
  readonly defaultQuestion: string;
  readonly defaultPriority: Priority;
}

/**
 * Browser-safe checklist configuration for each project type.
 * Defines exact slot keys, plain-English default questions, and default priorities.
 */
export const CHECKLISTS: Record<ProjectType, readonly ChecklistSlot[]> = {
  Website: [
    {
      slot: "goal",
      title: "Project goal",
      defaultQuestion: "What is the main outcome you want this website to achieve?",
      defaultPriority: "blocking",
    },
    {
      slot: "audience",
      title: "Target audience",
      defaultQuestion: "Who are the main people who will visit this website?",
      defaultPriority: "important",
    },
    {
      slot: "pages",
      title: "Pages needed",
      defaultQuestion: "Which exact pages should be included in the website?",
      defaultPriority: "blocking",
    },
    {
      slot: "features",
      title: "Features and functionality",
      defaultQuestion:
        "Which interactive features do you need, such as forms, booking, or payments?",
      defaultPriority: "blocking",
    },
    {
      slot: "content",
      title: "Content and media",
      defaultQuestion:
        "Will you provide the written copy, photos, and logo, or should we create them?",
      defaultPriority: "important",
    },
    {
      slot: "design_style",
      title: "Design style",
      defaultQuestion:
        "Could you share 2 or 3 example websites or describe the exact look and colours you want?",
      defaultPriority: "important",
    },
    {
      slot: "deadline",
      title: "Deadline",
      defaultQuestion: "What exact date do you need the website launched by?",
      defaultPriority: "blocking",
    },
    {
      slot: "budget",
      title: "Budget",
      defaultQuestion: "What budget range have you set aside for this website?",
      defaultPriority: "blocking",
    },
    {
      slot: "hosting",
      title: "Domain and hosting",
      defaultQuestion: "Do you already own a domain name and hosting plan?",
      defaultPriority: "optional",
    },
    {
      slot: "done_definition",
      title: "Definition of done",
      defaultQuestion:
        "What checks must be met before you consider the website finished?",
      defaultPriority: "important",
    },
  ],
  App: [
    {
      slot: "goal",
      title: "Project goal",
      defaultQuestion: "What main problem should this app solve for users?",
      defaultPriority: "blocking",
    },
    {
      slot: "audience",
      title: "Target audience",
      defaultQuestion: "Who are the primary users of this app?",
      defaultPriority: "important",
    },
    {
      slot: "platforms",
      title: "Platforms",
      defaultQuestion:
        "Which platforms should the app launch on first (iOS, Android, or web)?",
      defaultPriority: "blocking",
    },
    {
      slot: "screens",
      title: "Key screens",
      defaultQuestion: "Which main screens or user flows must be in version 1?",
      defaultPriority: "blocking",
    },
    {
      slot: "features",
      title: "Core features",
      defaultQuestion: "Which features are essential for the first release?",
      defaultPriority: "blocking",
    },
    {
      slot: "login_accounts",
      title: "Login and user accounts",
      defaultQuestion:
        "Do users need to sign up and log in, and with which method?",
      defaultPriority: "blocking",
    },
    {
      slot: "content_data",
      title: "Content and data",
      defaultQuestion:
        "What data or content will the app display and where will it come from?",
      defaultPriority: "important",
    },
    {
      slot: "design_style",
      title: "Design style",
      defaultQuestion:
        "Do you have brand guidelines or reference apps whose style you prefer?",
      defaultPriority: "important",
    },
    {
      slot: "deadline",
      title: "Deadline",
      defaultQuestion: "What exact date do you need the first version ready?",
      defaultPriority: "blocking",
    },
    {
      slot: "budget",
      title: "Budget",
      defaultQuestion: "What budget range is available for building this app?",
      defaultPriority: "blocking",
    },
    {
      slot: "done_definition",
      title: "Definition of done",
      defaultQuestion:
        "What must be working before you consider version 1 complete?",
      defaultPriority: "important",
    },
  ],
  Design: [
    {
      slot: "goal",
      title: "Project goal",
      defaultQuestion:
        "What do you want this design work to communicate or achieve?",
      defaultPriority: "blocking",
    },
    {
      slot: "audience",
      title: "Target audience",
      defaultQuestion: "Who should this design appeal to?",
      defaultPriority: "important",
    },
    {
      slot: "deliverable_types",
      title: "Deliverable types",
      defaultQuestion: "Which exact design pieces do you need?",
      defaultPriority: "blocking",
    },
    {
      slot: "sizes_formats",
      title: "Sizes and file formats",
      defaultQuestion:
        "What exact dimensions and file formats do you need (SVG, PNG, PDF)?",
      defaultPriority: "blocking",
    },
    {
      slot: "brand_assets",
      title: "Existing brand assets",
      defaultQuestion:
        "Do you already have a logo, colour palette, fonts, or photos we must use?",
      defaultPriority: "important",
    },
    {
      slot: "content_text",
      title: "Final text and copy",
      defaultQuestion:
        "Will you provide the exact text to include on each design?",
      defaultPriority: "important",
    },
    {
      slot: "design_style",
      title: "Design style",
      defaultQuestion:
        "Could you share 2 or 3 visual references showing the mood and style you prefer?",
      defaultPriority: "important",
    },
    {
      slot: "revisions",
      title: "Revision rounds",
      defaultQuestion: "How many rounds of revisions should be included?",
      defaultPriority: "optional",
    },
    {
      slot: "deadline",
      title: "Deadline",
      defaultQuestion:
        "What exact date do you need the final design files delivered by?",
      defaultPriority: "blocking",
    },
    {
      slot: "budget",
      title: "Budget",
      defaultQuestion:
        "What budget range have you allocated for this design project?",
      defaultPriority: "blocking",
    },
    {
      slot: "done_definition",
      title: "Definition of done",
      defaultQuestion:
        "What approval steps or final files will mark this project complete?",
      defaultPriority: "important",
    },
  ],
};

export function getChecklist(projectType: ProjectType): readonly ChecklistSlot[] {
  return CHECKLISTS[projectType];
}

export function getChecklistSlotMap(
  projectType: ProjectType
): Map<string, ChecklistSlot> {
  return new Map(CHECKLISTS[projectType].map((entry) => [entry.slot, entry]));
}
