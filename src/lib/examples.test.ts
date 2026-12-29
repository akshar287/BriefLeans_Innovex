import { describe, expect, it } from "vitest";
import { findHighlightRanges } from "./brief-helpers";
import { SAVED_EXAMPLES } from "./examples";
import { BriefSchema } from "./shared/types";

describe("SAVED_EXAMPLES", () => {
  it("provides bakery, app, and logo examples matching BriefSchema with verbatim quotes", () => {
    expect(SAVED_EXAMPLES.map((e) => e.id)).toEqual(["bakery", "app", "logo"]);

    for (const example of SAVED_EXAMPLES) {
      const parsed = BriefSchema.safeParse(example.brief);
      expect(parsed.success).toBe(true);

      for (const item of example.brief.items) {
        for (const quote of item.quotes) {
          const ranges = findHighlightRanges(example.brief.originalRequest, [
            quote,
          ]);
          expect(ranges.length).toBeGreaterThan(0);
        }
      }
    }
  });
});
