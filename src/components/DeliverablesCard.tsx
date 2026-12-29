"use client";

import { CheckCircle2, ClipboardCheck, Clock } from "lucide-react";
import { getDeliverableStatus } from "@/lib/brief-helpers";
import type { Deliverable, Item } from "@/lib/shared/types";

interface DeliverablesCardProps {
  deliverables: Deliverable[];
  items: Item[];
  onToggleDone: (deliverableId: string) => void;
}

export function DeliverablesCard({
  deliverables,
  items,
  onToggleDone,
}: DeliverablesCardProps) {
  const itemById = new Map(items.map((item) => [item.id, item]));

  return (
    <section
      aria-labelledby="deliverables-heading"
      className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2
            id="deliverables-heading"
            className="flex items-center gap-2 text-base font-semibold text-slate-900"
          >
            <ClipboardCheck
              className="h-4.5 w-4.5 shrink-0 text-teal-700"
              aria-hidden="true"
            />
            Deliverables checklist
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Marked &ldquo;Ready&rdquo; only when all linked items are confirmed.
          </p>
        </div>
      </div>

      {deliverables.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
          No deliverables listed yet.
        </p>
      ) : (
        <ul className="space-y-2.5">
          {deliverables.map((del) => {
            const status = getDeliverableStatus(del, items);
            const isReady = status === "Ready";
            const linkedItems = del.itemIds
              .map((id) => itemById.get(id))
              .filter((entry): entry is Item => entry !== undefined);
            const confirmedCount = linkedItems.filter(
              (entry) => entry.status === "confirmed"
            ).length;

            return (
              <li
                key={del.id}
                className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3 sm:flex-nowrap"
              >
                <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3">
                  <input
                    type="checkbox"
                    checked={del.done}
                    onChange={() => onToggleDone(del.id)}
                    className="mt-1 h-4 w-4 shrink-0 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                  />
                  <div className="min-w-0">
                    <span
                      className={`block break-words text-sm font-medium ${
                        del.done
                          ? "text-slate-500 line-through"
                          : "text-slate-900"
                      }`}
                    >
                      {del.title}
                    </span>
                    <span className="mt-0.5 block text-xs text-slate-600">
                      {linkedItems.length > 0
                        ? `${confirmedCount} of ${linkedItems.length} linked ${
                            linkedItems.length === 1 ? "item" : "items"
                          } confirmed`
                        : "No linked items"}
                    </span>
                  </div>
                </label>

                <span
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                    isReady
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-amber-300 bg-amber-50 text-amber-900"
                  }`}
                >
                  {isReady ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  ) : (
                    <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  )}
                  {status}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
