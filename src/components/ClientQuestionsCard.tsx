"use client";

import { Check, Copy, MessageSquareText, RotateCcw } from "lucide-react";
import type { ClientQuestionsSplit } from "@/lib/shared/types";
import { PriorityBadge } from "./StatusBadges";

interface ClientQuestionsCardProps {
  questionsSplit: ClientQuestionsSplit;
  message: string;
  includeAll: boolean;
  isEditedManually: boolean;
  copiedQuestions: boolean;
  onMessageChange: (value: string) => void;
  onToggleIncludeAll: () => void;
  onResetMessage: () => void;
  onCopyQuestions: () => void;
}

export function ClientQuestionsCard({
  questionsSplit,
  message,
  includeAll,
  isEditedManually,
  copiedQuestions,
  onMessageChange,
  onToggleIncludeAll,
  onResetMessage,
  onCopyQuestions,
}: ClientQuestionsCardProps) {
  const additionalCount = questionsSplit.additional.length;

  return (
    <section
      aria-labelledby="client-questions-heading"
      className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
    >
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2
            id="client-questions-heading"
            className="flex items-center gap-2 text-base font-semibold text-slate-900"
          >
            <MessageSquareText
              className="h-4.5 w-4.5 shrink-0 text-teal-700"
              aria-hidden="true"
            />
            Questions for the client
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Up to 5 highest-priority questions are included below. Edit freely before copying.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isEditedManually && (
            <button
              type="button"
              onClick={onResetMessage}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Rebuild from brief
            </button>
          )}
          <button
            type="button"
            onClick={onCopyQuestions}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-1"
          >
            {copiedQuestions ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Copy questions
              </>
            )}
          </button>
        </div>
      </div>

      <label className="sr-only" htmlFor="client-questions-textarea">
        Editable client questions message
      </label>
      <textarea
        id="client-questions-textarea"
        value={message}
        onChange={(e) => onMessageChange(e.target.value)}
        rows={8}
        className="w-full rounded-xl border border-slate-300 bg-slate-50/50 p-3 text-sm leading-relaxed text-slate-900 focus-visible:border-teal-600 focus-visible:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600/30"
      />

      {additionalCount > 0 && (
        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-800">
              Other open questions ({additionalCount})
            </span>

            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-teal-800">
              <input
                type="checkbox"
                checked={includeAll}
                onChange={onToggleIncludeAll}
                className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
              />
              Include these in the message box
            </label>
          </div>

          <ul className="mt-3 space-y-2">
            {questionsSplit.additional.map((item) => (
              <li
                key={item.id}
                className="flex flex-col gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <span className="font-semibold text-slate-900">
                    {item.title}:
                  </span>{" "}
                  <span className="break-words">{item.question}</span>
                </div>
                <div className="shrink-0">
                  <PriorityBadge priority={item.priority} />
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
