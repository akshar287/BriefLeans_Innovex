"use client";

import { useState } from "react";
import {
  Check,
  Pencil,
  Quote,
  Trash2,
  UserCheck,
  X,
} from "lucide-react";
import {
  ITEM_STATUSES,
  PRIORITIES,
  type Item,
  type ItemStatus,
  type Priority,
} from "@/lib/shared/types";
import {
  PriorityBadge,
  STATUS_META,
  StatusBadge,
} from "./StatusBadges";

interface BriefItemCardProps {
  item: Item;
  isActive: boolean;
  onSelect: (itemId: string) => void;
  onUpdate: (updated: Item) => void;
  onDelete: (itemId: string) => void;
}

export function BriefItemCard({
  item,
  isActive,
  onSelect,
  onUpdate,
  onDelete,
}: BriefItemCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [title, setTitle] = useState(item.title);
  const [value, setValue] = useState(item.value);
  const [status, setStatus] = useState<ItemStatus>(item.status);
  const [priority, setPriority] = useState<Priority>(item.priority);
  const [question, setQuestion] = useState(item.question ?? "");

  const meta = STATUS_META[item.status];
  const isConfirmedWithoutQuote =
    item.status === "confirmed" && item.quotes.length === 0;

  function openEditor() {
    setTitle(item.title);
    setValue(item.value);
    setStatus(item.status);
    setPriority(item.priority);
    setQuestion(item.question ?? "");
    setIsEditing(true);
  }

  function handleSave(event: React.FormEvent) {
    event.preventDefault();
    const trimmedTitle = title.trim() || item.title;
    const isNowUserConfirmed =
      status === "confirmed" && item.quotes.length === 0;

    onUpdate({
      ...item,
      title: trimmedTitle,
      value: value.trim(),
      status,
      priority,
      question: status === "confirmed" ? null : question.trim() || null,
      confirmedByUser: isNowUserConfirmed ? true : false,
    });
    setIsEditing(false);
  }

  if (isEditing) {
    return (
      <form
        onSubmit={handleSave}
        className={`rounded-xl border border-teal-300 border-l-4 ${meta.borderClass} bg-teal-50/40 p-4`}
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-teal-900">
            Edit item
          </span>
          <button
            type="button"
            onClick={() => setIsEditing(false)}
            className="rounded-lg p-1 text-slate-600 hover:bg-white hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
            aria-label="Cancel editing"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid gap-3">
          <label className="grid gap-1">
            <span className="text-xs font-medium text-slate-700">Title</span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:border-teal-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600/30"
            />
          </label>

          <label className="grid gap-1">
            <span className="text-xs font-medium text-slate-700">
              Value / details
            </span>
            <textarea
              value={value}
              onChange={(e) => setValue(e.target.value)}
              rows={2}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:border-teal-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600/30"
            />
          </label>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="grid gap-1">
              <span className="text-xs font-medium text-slate-700">Status</span>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ItemStatus)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:border-teal-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600/30"
              >
                {ITEM_STATUSES.map((opt) => (
                  <option key={opt} value={opt}>
                    {STATUS_META[opt].label}
                  </option>
                ))}
              </select>
            </label>

            <label className="grid gap-1">
              <span className="text-xs font-medium text-slate-700">
                Priority
              </span>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as Priority)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:border-teal-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600/30"
              >
                {PRIORITIES.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt.charAt(0).toUpperCase() + opt.slice(1)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {status === "confirmed" && item.quotes.length === 0 && (
            <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
              No client quote is attached. Saving as Confirmed will label this{" "}
              <strong>Confirmed by user</strong>.
            </p>
          )}

          {status !== "confirmed" && (
            <label className="grid gap-1">
              <span className="text-xs font-medium text-slate-700">
                Question for the client
              </span>
              <textarea
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                rows={2}
                placeholder="Ask one clear decision in plain, polite English..."
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:border-teal-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600/30"
              />
            </label>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onDelete(item.id)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Delete item
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-1"
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              Save changes
            </button>
          </div>
        </div>
      </form>
    );
  }

  return (
    <article
      className={`min-w-0 rounded-xl border border-l-4 ${meta.borderClass} bg-white p-3.5 transition sm:p-4 ${
        isActive
          ? "border-amber-400 ring-2 ring-amber-200"
          : "border-slate-200 hover:border-slate-300"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <StatusBadge status={item.status} />
          <PriorityBadge priority={item.priority} />
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={openEditor}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
            aria-label={`Edit ${item.title}`}
          >
            <Pencil className="h-3 w-3" aria-hidden="true" />
            Edit
          </button>
          <button
            type="button"
            onClick={() => onDelete(item.id)}
            className="inline-flex items-center rounded-lg border border-transparent p-1.5 text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
            aria-label={`Delete ${item.title}`}
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <button
        type="button"
        onClick={() => onSelect(item.id)}
        className="mt-2.5 block w-full min-w-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 rounded-lg"
      >
        <h4 className="break-words text-sm font-semibold text-slate-900">
          {item.title}
        </h4>
        <p className="mt-1 break-words text-sm text-slate-700">
          {item.value.trim() || "No details added yet."}
        </p>

        {isConfirmedWithoutQuote ? (
          <p className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-900">
            <UserCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Confirmed by user
          </p>
        ) : item.quotes.length > 0 ? (
          <div className="mt-2.5 space-y-1.5">
            {item.quotes.map((quote, idx) => (
              <p
                key={idx}
                className="flex items-start gap-1.5 break-words rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700 ring-1 ring-inset ring-slate-200"
              >
                <Quote
                  className="mt-0.5 h-3 w-3 shrink-0 text-amber-600"
                  aria-hidden="true"
                />
                <span className="min-w-0 italic">&ldquo;{quote}&rdquo;</span>
              </p>
            ))}
          </div>
        ) : (
          <p className="mt-2 text-xs text-slate-500">No client quote attached.</p>
        )}

        {item.status !== "confirmed" && item.question?.trim() && (
          <p className="mt-2.5 break-words rounded-lg border border-slate-200 bg-slate-50/80 px-2.5 py-1.5 text-xs text-slate-800">
            <span className="font-semibold text-slate-900">Ask client:</span>{" "}
            {item.question}
          </p>
        )}
      </button>
    </article>
  );
}
