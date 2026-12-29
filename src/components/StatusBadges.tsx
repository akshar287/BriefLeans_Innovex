"use client";

import {
  AlertTriangle,
  CheckCircle2,
  CircleDashed,
  HelpCircle,
} from "lucide-react";
import type { ItemStatus, Priority } from "@/lib/shared/types";

export const STATUS_META: Record<
  ItemStatus,
  {
    label: string;
    sectionTitle: string;
    sectionDescription: string;
    badgeClass: string;
    borderClass: string;
    Icon: typeof CheckCircle2;
  }
> = {
  confirmed: {
    label: "Confirmed",
    sectionTitle: "Confirmed",
    sectionDescription: "Clearly stated requirements backed by a quote or confirmed by you.",
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
    borderClass: "border-l-emerald-500",
    Icon: CheckCircle2,
  },
  unclear: {
    label: "Unclear",
    sectionTitle: "Unclear",
    sectionDescription: "Vague wording or assumptions that need a specific decision.",
    badgeClass: "bg-amber-50 text-amber-900 border-amber-300",
    borderClass: "border-l-amber-500",
    Icon: HelpCircle,
  },
  missing: {
    label: "Missing",
    sectionTitle: "Missing",
    sectionDescription: "Important checklist decisions not mentioned in the request.",
    badgeClass: "bg-slate-100 text-slate-800 border-slate-300",
    borderClass: "border-l-slate-400",
    Icon: CircleDashed,
  },
  conflicting: {
    label: "Conflicting",
    sectionTitle: "Conflicting",
    sectionDescription: "Two statements in the request that cannot both be true.",
    badgeClass: "bg-rose-50 text-rose-800 border-rose-200",
    borderClass: "border-l-rose-500",
    Icon: AlertTriangle,
  },
};

export const PRIORITY_META: Record<
  Priority,
  { label: string; badgeClass: string }
> = {
  blocking: {
    label: "Blocking",
    badgeClass: "bg-rose-100/80 text-rose-900 border-rose-200",
  },
  important: {
    label: "Important",
    badgeClass: "bg-sky-50 text-sky-900 border-sky-200",
  },
  optional: {
    label: "Optional",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
  },
};

export function StatusBadge({ status }: { status: ItemStatus }) {
  const meta = STATUS_META[status];
  const Icon = meta.Icon;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.badgeClass}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {meta.label}
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: Priority }) {
  const meta = PRIORITY_META[priority];
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${meta.badgeClass}`}
    >
      Priority: {meta.label}
    </span>
  );
}
