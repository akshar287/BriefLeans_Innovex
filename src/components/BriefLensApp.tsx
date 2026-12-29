"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  FileText,
  Loader2,
  RotateCcw,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import {
  formatDefaultQuestionsMessage,
  getBriefSummary,
  recalculateBriefAfterEdit,
  selectClientQuestions,
} from "@/lib/brief-helpers";
import { formatBriefForCopy } from "@/lib/copy-format";
import { SAVED_EXAMPLES, type SavedExample } from "@/lib/examples";
import {
  AnalyzeResponseSchema,
  PROJECT_TYPES,
  REQUEST_MAX_LENGTH,
  REQUEST_MIN_LENGTH,
  type AnalyzeSource,
  type Brief,
  type Item,
  type ItemStatus,
  type ProjectType,
} from "@/lib/shared/types";
import { clearDraft, loadDraft, saveDraft } from "@/lib/storage";
import { AddItemForm } from "./AddItemForm";
import { BriefItemCard } from "./BriefItemCard";
import { ClientQuestionsCard } from "./ClientQuestionsCard";
import { CopyModalFallback } from "./CopyModalFallback";
import { DeliverablesCard } from "./DeliverablesCard";
import { OriginalRequestCard } from "./OriginalRequestCard";
import { STATUS_META } from "./StatusBadges";

const SECTION_ORDER: ItemStatus[] = [
  "confirmed",
  "unclear",
  "missing",
  "conflicting",
];

export function BriefLensApp() {
  const [hydrated, setHydrated] = useState(false);
  const [requestText, setRequestText] = useState("");
  const [projectType, setProjectType] = useState<ProjectType>("Website");
  const [brief, setBrief] = useState<Brief | null>(null);
  const [source, setSource] = useState<AnalyzeSource | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const [activeItemId, setActiveItemId] = useState<string | null>(null);
  const [includeAllQuestions, setIncludeAllQuestions] = useState(false);
  const [questionsMessage, setQuestionsMessage] = useState("");
  const [questionsEditedManually, setQuestionsEditedManually] = useState(false);

  const [copiedBrief, setCopiedBrief] = useState(false);
  const [copiedQuestions, setCopiedQuestions] = useState(false);
  const [fallbackCopy, setFallbackCopy] = useState<{
    title: string;
    text: string;
  } | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const resultHeadingRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const saved = loadDraft();
    if (saved) {
      setRequestText(saved.requestText);
      setProjectType(saved.projectType);
      setBrief(saved.brief);
      setSource(saved.source);
      setWarning(saved.warning);
      setQuestionsMessage(saved.questionsMessage);
      setQuestionsEditedManually(saved.questionsEditedManually);
      setIncludeAllQuestions(saved.includeAllQuestions);
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveDraft({
      requestText,
      projectType,
      brief,
      source,
      warning,
      questionsMessage,
      questionsEditedManually,
      includeAllQuestions,
    });
  }, [
    hydrated,
    requestText,
    projectType,
    brief,
    source,
    warning,
    questionsMessage,
    questionsEditedManually,
    includeAllQuestions,
  ]);

  const summary = useMemo(() => (brief ? getBriefSummary(brief) : null), [brief]);
  const questionsSplit = useMemo(
    () => (brief ? selectClientQuestions(brief.items, 5) : { primary: [], additional: [] }),
    [brief]
  );

  const activeItem = useMemo(() => {
    if (!brief || !activeItemId) return null;
    return brief.items.find((item) => item.id === activeItemId) ?? null;
  }, [brief, activeItemId]);

  const trimmedLength = requestText.trim().length;
  const rawLength = requestText.length;
  const isTooShort = trimmedLength < REQUEST_MIN_LENGTH;
  const isTooLong = rawLength > REQUEST_MAX_LENGTH;
  const canSubmit = !isTooShort && !isTooLong && !isLoading;

  function regenerateQuestions(
    targetBrief: Brief,
    shouldIncludeAll: boolean
  ): string {
    const split = selectClientQuestions(targetBrief.items, 5);
    const chosen = shouldIncludeAll
      ? [...split.primary, ...split.additional]
      : split.primary;
    return formatDefaultQuestionsMessage(targetBrief.projectTitle, chosen);
  }

  function applyBriefUpdate(nextBrief: Brief) {
    const recalculated = recalculateBriefAfterEdit(nextBrief);
    setBrief(recalculated);
    if (!questionsEditedManually) {
      setQuestionsMessage(
        regenerateQuestions(recalculated, includeAllQuestions)
      );
    }
  }

  async function handleAnalyze() {
    if (!canSubmit) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    setError(null);
    setWarning(null);
    setActiveItemId(null);

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ request: requestText, projectType }),
        signal: controller.signal,
      });

      const payload: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        const errorMessage =
          payload &&
          typeof payload === "object" &&
          "error" in payload &&
          typeof payload.error === "string"
            ? payload.error
            : response.status === 429
            ? "Too many requests. Please wait a minute and try again."
            : response.status === 504
            ? "Analysis timed out after 30 seconds. Please retry."
            : "Something went wrong while analysing your request. Please retry.";
        setError(errorMessage);
        return;
      }

      const parsed = AnalyzeResponseSchema.safeParse(payload);
      if (!parsed.success) {
        setError("Received an unexpected response format. Please retry.");
        return;
      }

      const cleaned = recalculateBriefAfterEdit({
        ...parsed.data.brief,
        originalRequest: requestText,
      });

      setBrief(cleaned);
      setSource(parsed.data.source);
      setWarning(parsed.data.warning ?? null);
      setIncludeAllQuestions(false);
      setQuestionsEditedManually(false);
      setQuestionsMessage(regenerateQuestions(cleaned, false));

      setTimeout(() => {
        resultHeadingRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }, 60);
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      setError(
        "Could not reach the server. Please check your connection and try again."
      );
    } finally {
      setIsLoading(false);
    }
  }

  function handleLoadExample(example: SavedExample) {
    abortRef.current?.abort();
    setIsLoading(false);
    setError(null);
    setWarning(null);
    setActiveItemId(null);

    const cloned: Brief = {
      ...example.brief,
      items: example.brief.items.map((item) => ({
        ...item,
        quotes: [...item.quotes],
      })),
      deliverables: example.brief.deliverables.map((del) => ({
        ...del,
        itemIds: [...del.itemIds],
      })),
    };

    setRequestText(cloned.originalRequest);
    setProjectType(cloned.projectType);
    setBrief(cloned);
    setSource("saved-example");
    setIncludeAllQuestions(false);
    setQuestionsEditedManually(false);
    setQuestionsMessage(regenerateQuestions(cloned, false));

    setTimeout(() => {
      resultHeadingRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 60);
  }

  function handleUpdateItem(updated: Item) {
    if (!brief) return;
    applyBriefUpdate({
      ...brief,
      items: brief.items.map((item) =>
        item.id === updated.id ? updated : item
      ),
    });
  }

  function handleDeleteItem(itemId: string) {
    if (!brief) return;
    if (activeItemId === itemId) setActiveItemId(null);
    applyBriefUpdate({
      ...brief,
      items: brief.items.filter((item) => item.id !== itemId),
    });
  }

  function handleAddItem(newItem: Item) {
    if (!brief) return;
    applyBriefUpdate({
      ...brief,
      items: [...brief.items, newItem],
    });
  }

  function handleToggleDeliverable(deliverableId: string) {
    if (!brief) return;
    setBrief({
      ...brief,
      deliverables: brief.deliverables.map((del) =>
        del.id === deliverableId ? { ...del, done: !del.done } : del
      ),
    });
  }

  function handleProjectTitleChange(nextTitle: string) {
    if (!brief) return;
    const updated = { ...brief, projectTitle: nextTitle };
    setBrief(updated);
    if (!questionsEditedManually) {
      setQuestionsMessage(regenerateQuestions(updated, includeAllQuestions));
    }
  }

  function handleToggleIncludeAll() {
    if (!brief) return;
    const next = !includeAllQuestions;
    setIncludeAllQuestions(next);
    setQuestionsEditedManually(false);
    setQuestionsMessage(regenerateQuestions(brief, next));
  }

  function handleResetQuestions() {
    if (!brief) return;
    setQuestionsEditedManually(false);
    setQuestionsMessage(regenerateQuestions(brief, includeAllQuestions));
  }

  async function copyText(
    text: string,
    title: string,
    onSuccess: () => void
  ) {
    try {
      if (!navigator.clipboard || typeof navigator.clipboard.writeText !== "function") {
        throw new Error("Clipboard API unavailable");
      }
      await navigator.clipboard.writeText(text);
      onSuccess();
    } catch {
      setFallbackCopy({ title, text });
    }
  }

  function handleCopyBrief() {
    if (!brief) return;
    const text = formatBriefForCopy(brief, questionsMessage);
    void copyText(text, "Copy full brief", () => {
      setCopiedBrief(true);
      setTimeout(() => setCopiedBrief(false), 2000);
    });
  }

  function handleCopyQuestions() {
    void copyText(questionsMessage, "Copy client questions", () => {
      setCopiedQuestions(true);
      setTimeout(() => setCopiedQuestions(false), 2000);
    });
  }

  function handleStartOver() {
    abortRef.current?.abort();
    setIsLoading(false);
    setRequestText("");
    setProjectType("Website");
    setBrief(null);
    setSource(null);
    setWarning(null);
    setError(null);
    setActiveItemId(null);
    setIncludeAllQuestions(false);
    setQuestionsMessage("");
    setQuestionsEditedManually(false);
    clearDraft();
  }

  return (
    <div className="min-h-screen bg-[#f6f7f8] text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white">
                <FileText className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
              <h1 className="text-xl font-bold tracking-tight text-slate-900">
                BriefLens
              </h1>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              Turn a vague client message into a clear brief with exact quotes, gaps, conflicts, and client questions.
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600">
            Team Innovex · CodeOfDuty Round 2
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        {/* Input panel */}
        <section
          aria-labelledby="input-heading"
          className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2
              id="input-heading"
              className="text-base font-semibold text-slate-900"
            >
              Paste the client request
            </h2>
            <span
              className={`text-xs font-medium ${
                isTooLong
                  ? "text-rose-700"
                  : rawLength > 0 && isTooShort
                  ? "text-amber-800"
                  : "text-slate-500"
              }`}
              aria-live="polite"
            >
              {rawLength.toLocaleString()} / {REQUEST_MAX_LENGTH.toLocaleString()} characters
            </span>
          </div>

          <label className="sr-only" htmlFor="project-request-textarea">
            Client project request
          </label>
          <textarea
            id="project-request-textarea"
            value={requestText}
            onChange={(e) => {
              setRequestText(e.target.value);
              if (error) setError(null);
            }}
            rows={6}
            placeholder="Paste an email, WhatsApp message, or rough project note (20 to 5,000 characters)..."
            className="w-full rounded-xl border border-slate-300 bg-slate-50/40 p-3.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus-visible:border-teal-600 focus-visible:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600/30"
          />

          <p className="mt-2 flex items-start gap-1.5 text-xs text-slate-600">
            <ShieldAlert
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500"
              aria-hidden="true"
            />
            <span>
              Do not paste passwords or private data. Text is sent to Google&apos;s Gemini API.
            </span>
          </p>

          <div className="mt-5 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-slate-700">
                Project type
              </span>
              <div
                role="radiogroup"
                aria-label="Project type"
                className="inline-flex w-full flex-wrap gap-1.5 sm:w-auto"
              >
                {PROJECT_TYPES.map((type) => {
                  const selected = projectType === type;
                  return (
                    <button
                      key={type}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setProjectType(type)}
                      className={`flex-1 rounded-xl border px-3.5 py-2 text-sm font-medium transition sm:flex-none ${
                        selected
                          ? "border-teal-700 bg-teal-700 text-white shadow-sm"
                          : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                      } focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-1`}
                    >
                      {type}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <button
                type="button"
                onClick={handleAnalyze}
                disabled={!canSubmit}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2"
              >
                {isLoading ? (
                  <>
                    <Loader2
                      className="h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
                    Analysing...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                    Analyse request
                  </>
                )}
              </button>
            </div>
          </div>

          {rawLength > 0 && isTooShort && (
            <p className="mt-2 text-xs font-medium text-amber-800">
              Please enter at least {REQUEST_MIN_LENGTH} characters (currently{" "}
              {trimmedLength} non-whitespace).
            </p>
          )}
          {isTooLong && (
            <p className="mt-2 text-xs font-medium text-rose-700">
              Please shorten the text to {REQUEST_MAX_LENGTH.toLocaleString()}{" "}
              characters or fewer.
            </p>
          )}

          {/* Try an example */}
          <div className="mt-5 border-t border-slate-100 pt-4">
            <p className="mb-2 text-xs font-semibold text-slate-600">
              Try an example (works instantly without the API)
            </p>
            <div className="flex flex-wrap gap-2">
              {SAVED_EXAMPLES.map((example) => (
                <button
                  key={example.id}
                  type="button"
                  onClick={() => handleLoadExample(example)}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-left text-xs font-medium text-slate-800 transition hover:border-teal-400 hover:bg-teal-50/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                >
                  <span className="font-semibold text-slate-900">
                    {example.label}
                  </span>
                  <span className="hidden text-slate-500 sm:inline">
                    · {example.shortDescription}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Error alert */}
          {error && (
            <div
              role="alert"
              className="mt-4 flex flex-col gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-900 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-2">
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-rose-700"
                  aria-hidden="true"
                />
                <span>{error}</span>
              </div>
              <button
                type="button"
                onClick={handleAnalyze}
                disabled={!canSubmit}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-100 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Retry
              </button>
            </div>
          )}
        </section>

        {/* Result area */}
        {brief && summary && (
          <div ref={resultHeadingRef} className="space-y-5">
            {source === "saved-example" && (
              <div
                role="status"
                className="flex items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-xs font-semibold text-sky-900"
              >
                <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
                Saved example, not a live AI response.
              </div>
            )}

            {source === "manual-fallback" && warning && (
              <div
                role="status"
                className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-950"
              >
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
                <span>{warning}</span>
              </div>
            )}

            {/* Summary & actions bar */}
            <section
              aria-labelledby="brief-summary-heading"
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
            >
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                        summary.status === "Ready to start"
                          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                          : "border-amber-300 bg-amber-50 text-amber-900"
                      }`}
                    >
                      {summary.status === "Ready to start" ? (
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      {summary.status}
                    </span>

                    <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700">
                      {summary.openBlockingCount} open blocking{" "}
                      {summary.openBlockingCount === 1 ? "item" : "items"}
                    </span>

                    <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700">
                      {summary.readyDeliverablesCount} /{" "}
                      {summary.totalDeliverablesCount} deliverables ready
                    </span>
                  </div>

                  <div>
                    <label
                      htmlFor="project-title-input"
                      id="brief-summary-heading"
                      className="sr-only"
                    >
                      Project title
                    </label>
                    <input
                      id="project-title-input"
                      type="text"
                      value={brief.projectTitle}
                      onChange={(e) => handleProjectTitleChange(e.target.value)}
                      className="w-full rounded-lg border border-transparent px-1 py-0.5 text-lg font-bold text-slate-900 hover:border-slate-200 focus-visible:border-teal-600 focus-visible:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600/30 sm:text-xl"
                    />
                  </div>

                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                    <span>
                      Confirmed: <strong>{summary.counts.confirmed}</strong>
                    </span>
                    <span>
                      Unclear: <strong>{summary.counts.unclear}</strong>
                    </span>
                    <span>
                      Missing: <strong>{summary.counts.missing}</strong>
                    </span>
                    <span>
                      Conflicting: <strong>{summary.counts.conflicting}</strong>
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleCopyBrief}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-1"
                  >
                    {copiedBrief ? (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        Copy brief
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleCopyQuestions}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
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

                  <button
                    type="button"
                    onClick={handleStartOver}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    Start over
                  </button>
                </div>
              </div>
            </section>

            {/* Split workspace */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
              <div className="min-w-0 lg:col-span-5">
                <OriginalRequestCard
                  originalRequest={brief.originalRequest}
                  activeItem={activeItem}
                  onClearHighlight={() => setActiveItemId(null)}
                />
              </div>

              <div className="min-w-0 space-y-5 lg:col-span-7">
                {SECTION_ORDER.map((status) => {
                  const meta = STATUS_META[status];
                  const itemsInSection = brief.items.filter(
                    (item) => item.status === status
                  );
                  const Icon = meta.Icon;

                  return (
                    <section
                      key={status}
                      aria-labelledby={`section-${status}`}
                      className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
                    >
                      <div className="mb-3 flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3
                            id={`section-${status}`}
                            className="flex items-center gap-2 text-base font-semibold text-slate-900"
                          >
                            <Icon
                              className="h-4.5 w-4.5 shrink-0 text-slate-700"
                              aria-hidden="true"
                            />
                            {meta.sectionTitle}
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                              {itemsInSection.length}
                            </span>
                          </h3>
                          <p className="mt-0.5 text-xs text-slate-600">
                            {meta.sectionDescription}
                          </p>
                        </div>
                      </div>

                      {itemsInSection.length === 0 ? (
                        <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-500">
                          No {meta.label.toLowerCase()} items.
                        </p>
                      ) : (
                        <div className="space-y-3">
                          {itemsInSection.map((item) => (
                            <BriefItemCard
                              key={item.id}
                              item={item}
                              isActive={activeItemId === item.id}
                              onSelect={(id) =>
                                setActiveItemId((prev) =>
                                  prev === id ? null : id
                                )
                              }
                              onUpdate={handleUpdateItem}
                              onDelete={handleDeleteItem}
                            />
                          ))}
                        </div>
                      )}
                    </section>
                  );
                })}

                <AddItemForm onAdd={handleAddItem} />

                <DeliverablesCard
                  deliverables={brief.deliverables}
                  items={brief.items}
                  onToggleDone={handleToggleDeliverable}
                />

                <ClientQuestionsCard
                  questionsSplit={questionsSplit}
                  message={questionsMessage}
                  includeAll={includeAllQuestions}
                  isEditedManually={questionsEditedManually}
                  copiedQuestions={copiedQuestions}
                  onMessageChange={(val) => {
                    setQuestionsMessage(val);
                    setQuestionsEditedManually(true);
                  }}
                  onToggleIncludeAll={handleToggleIncludeAll}
                  onResetMessage={handleResetQuestions}
                  onCopyQuestions={handleCopyQuestions}
                />
              </div>
            </div>
          </div>
        )}
      </main>

      <footer className="mx-auto max-w-6xl px-4 pb-8 pt-2 text-center text-xs text-slate-500 sm:px-6">
        Drafts are saved locally in your browser. No login or database required.
      </footer>

      {fallbackCopy && (
        <CopyModalFallback
          title={fallbackCopy.title}
          text={fallbackCopy.text}
          onClose={() => setFallbackCopy(null)}
        />
      )}
    </div>
  );
}
