"use client";

import { useEffect, useMemo, useRef } from "react";
import { Quote, X } from "lucide-react";
import { findHighlightRanges } from "@/lib/brief-helpers";
import type { Item } from "@/lib/shared/types";

interface OriginalRequestCardProps {
  originalRequest: string;
  activeItem: Item | null;
  onClearHighlight: () => void;
}

export function OriginalRequestCard({
  originalRequest,
  activeItem,
  onClearHighlight,
}: OriginalRequestCardProps) {
  const markRef = useRef<HTMLElement | null>(null);

  const activeQuotes = activeItem?.quotes ?? [];
  const ranges = useMemo(
    () => findHighlightRanges(originalRequest, activeQuotes),
    [originalRequest, activeQuotes]
  );

  useEffect(() => {
    if (ranges.length > 0 && markRef.current) {
      markRef.current.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [activeItem?.id, ranges.length]);

  const segments = useMemo(() => {
    if (ranges.length === 0) {
      return [{ text: originalRequest, highlighted: false }];
    }

    const parts: Array<{ text: string; highlighted: boolean }> = [];
    let cursor = 0;

    for (const range of ranges) {
      if (range.start > cursor) {
        parts.push({
          text: originalRequest.slice(cursor, range.start),
          highlighted: false,
        });
      }
      parts.push({
        text: originalRequest.slice(range.start, range.end),
        highlighted: true,
      });
      cursor = range.end;
    }

    if (cursor < originalRequest.length) {
      parts.push({
        text: originalRequest.slice(cursor),
        highlighted: false,
      });
    }

    return parts;
  }, [originalRequest, ranges]);

  let firstMarkAssigned = false;

  return (
    <section
      aria-labelledby="original-request-heading"
      className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 lg:sticky lg:top-6"
    >
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2
            id="original-request-heading"
            className="flex items-center gap-2 text-sm font-semibold text-slate-900"
          >
            <Quote className="h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />
            Original request
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Exact text as pasted. Click any item to highlight its quote.
          </p>
        </div>

        {activeItem && (
          <button
            type="button"
            onClick={onClearHighlight}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
          >
            <X className="h-3 w-3" aria-hidden="true" />
            Clear highlight
          </button>
        )}
      </div>

      {activeItem && (
        <div className="mb-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950">
          {ranges.length > 0 ? (
            <span>
              Highlighting quote{ranges.length > 1 ? "s" : ""} for{" "}
              <strong className="font-semibold">{activeItem.title}</strong>.
            </span>
          ) : activeItem.status === "confirmed" &&
            activeItem.quotes.length === 0 ? (
            <span>
              <strong className="font-semibold">{activeItem.title}</strong> was
              confirmed by you (no client quote in the request).
            </span>
          ) : (
            <span>
              No matching client quote in the original request for{" "}
              <strong className="font-semibold">{activeItem.title}</strong>.
            </span>
          )}
        </div>
      )}

      <div className="max-h-[380px] overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm leading-relaxed whitespace-pre-wrap break-words text-slate-800 sm:p-4 lg:max-h-[calc(100vh-14rem)]">
        {segments.map((segment, idx) => {
          if (!segment.highlighted) {
            return <span key={idx}>{segment.text}</span>;
          }
          const isFirst = !firstMarkAssigned;
          firstMarkAssigned = true;
          return (
            <mark
              key={idx}
              ref={isFirst ? markRef : undefined}
              className="quote-highlight"
            >
              {segment.text}
            </mark>
          );
        })}
      </div>
    </section>
  );
}
