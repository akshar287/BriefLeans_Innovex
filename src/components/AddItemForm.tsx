"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { createItemId } from "@/lib/brief-helpers";
import {
  ITEM_STATUSES,
  PRIORITIES,
  type Item,
  type ItemStatus,
  type Priority,
} from "@/lib/shared/types";
import { STATUS_META } from "./StatusBadges";

interface AddItemFormProps {
  onAdd: (item: Item) => void;
}

export function AddItemForm({ onAdd }: AddItemFormProps) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [value, setValue] = useState("");
  const [slot, setSlot] = useState("custom");
  const [status, setStatus] = useState<ItemStatus>("unclear");
  const [priority, setPriority] = useState<Priority>("important");
  const [question, setQuestion] = useState("");

  function reset() {
    setTitle("");
    setValue("");
    setSlot("custom");
    setStatus("unclear");
    setPriority("important");
    setQuestion("");
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) return;

    const item: Item = {
      id: createItemId(),
      slot: slot.trim() || "custom",
      title: cleanTitle,
      value: value.trim(),
      status,
      quotes: [],
      question:
        status === "confirmed"
          ? null
          : question.trim() ||
            `Could you clarify details about ${cleanTitle.toLowerCase()}?`,
      priority,
      ...(status === "confirmed" ? { confirmedByUser: true } : {}),
    };

    onAdd(item);
    reset();
    setOpen(false);
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:border-teal-500 hover:bg-teal-50/40 hover:text-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 sm:w-auto"
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
        Add item
      </button>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-slate-300 bg-white p-4 shadow-sm"
    >
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-900">Add a brief item</h3>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
          aria-label="Close add item form"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="grid gap-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="grid gap-1">
            <span className="text-xs font-medium text-slate-700">Title *</span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              placeholder="e.g. Accessibility requirement"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus-visible:border-teal-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600/30"
            />
          </label>

          <label className="grid gap-1">
            <span className="text-xs font-medium text-slate-700">
              Checklist slot
            </span>
            <input
              type="text"
              value={slot}
              onChange={(e) => setSlot(e.target.value)}
              placeholder="custom"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus-visible:border-teal-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600/30"
            />
          </label>
        </div>

        <label className="grid gap-1">
          <span className="text-xs font-medium text-slate-700">
            Value / details
          </span>
          <textarea
            value={value}
            onChange={(e) => setValue(e.target.value)}
            rows={2}
            placeholder="Describe what is confirmed or what needs clarification..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus-visible:border-teal-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600/30"
          />
        </label>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="grid gap-1">
            <span className="text-xs font-medium text-slate-700">Status</span>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as ItemStatus)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus-visible:border-teal-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600/30"
            >
              {ITEM_STATUSES.map((opt) => (
                <option key={opt} value={opt}>
                  {STATUS_META[opt].label}
                </option>
              ))}
            </select>
          </label>

          <label className="grid gap-1">
            <span className="text-xs font-medium text-slate-700">Priority</span>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as Priority)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus-visible:border-teal-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600/30"
            >
              {PRIORITIES.map((opt) => (
                <option key={opt} value={opt}>
                  {opt.charAt(0).toUpperCase() + opt.slice(1)}
                </option>
              ))}
            </select>
          </label>
        </div>

        {status === "confirmed" && (
          <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
            Added items with Confirmed status will display{" "}
            <strong>Confirmed by user</strong> (never a fabricated client quote).
          </p>
        )}

        {status !== "confirmed" && (
          <label className="grid gap-1">
            <span className="text-xs font-medium text-slate-700">
              Question for the client
            </span>
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Optional — a default polite question will be generated if left blank."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus-visible:border-teal-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600/30"
            />
          </label>
        )}
      </div>

      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <button
          type="button"
          onClick={() => {
            reset();
            setOpen(false);
          }}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Add to brief
        </button>
      </div>
    </form>
  );
}
