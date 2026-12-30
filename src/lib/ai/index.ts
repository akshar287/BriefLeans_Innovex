import {
  BriefSchema,
  type Brief,
  type ProjectType,
} from "../shared/types";
import { buildSystemPrompt, buildUserPrompt } from "./prompt";
import { buildManualChecklistBrief, enforceAnalysisRules } from "./rules";

export const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";
export const DEFAULT_GROQ_MODEL = "llama-3.3-70b-versatile";
export const ANALYZE_TIMEOUT_MS = 30_000;

export interface GenerateJsonParams {
  model: string;
  systemInstruction: string;
  userPrompt: string;
  abortSignal: AbortSignal;
  timeoutMs: number;
}

export type GenerateJsonFn = (
  params: GenerateJsonParams
) => Promise<string | undefined>;

export interface AnalyzeOptions {
  apiKey?: string;
  model?: string;
  timeoutMs?: number;
  generateJson?: GenerateJsonFn;
  fetchImpl?: typeof fetch;
}

interface GroqChatCompletionResponse {
  choices?: Array<{
    message?: {
      content?: string | null;
    };
  }>;
}

function createTimeoutError(timeoutMs: number): Error {
  const seconds = Math.round(timeoutMs / 1000);
  const error = new Error(`Analysis timeout after ${seconds} seconds.`);
  error.name = "AbortError";
  return error;
}

function createRateLimitError(): Error {
  const error = new Error(
    "The AI service rate limit or quota was exceeded."
  ) as Error & { status?: number };
  error.status = 429;
  return error;
}

function createConfigError(message: string): Error {
  return new Error(message);
}

function extractStatusCode(error: unknown): number | undefined {
  if (!error || typeof error !== "object") return undefined;
  const record = error as { status?: unknown; code?: unknown };
  if (typeof record.status === "number") return record.status;
  if (typeof record.code === "number") return record.code;
  return undefined;
}

function mapProviderError(
  error: unknown,
  abortedByTimeout: boolean,
  timeoutMs: number
): Error {
  if (abortedByTimeout) {
    return createTimeoutError(timeoutMs);
  }

  if (error instanceof Error) {
    const name = error.name.toLowerCase();
    const msg = error.message.toLowerCase();
    const status = extractStatusCode(error);

    if (
      name.includes("abort") ||
      name.includes("timeout") ||
      msg.includes("timeout") ||
      msg.includes("timed out") ||
      msg.includes("aborted")
    ) {
      return createTimeoutError(timeoutMs);
    }

    if (
      status === 429 ||
      msg.includes("429") ||
      msg.includes("resource_exhausted") ||
      msg.includes("rate limit") ||
      msg.includes("quota")
    ) {
      return createRateLimitError();
    }

    if (
      status === 401 ||
      status === 403 ||
      msg.includes("groq_api_key") ||
      msg.includes("api_key") ||
      msg.includes("api key")
    ) {
      return createConfigError(
        "Missing or invalid GROQ_API_KEY configuration."
      );
    }
  }

  return new Error(
    "The AI provider could not complete the analysis. Please try again."
  );
}

function sanitizeCandidate(
  parsedJson: unknown,
  request: string,
  projectType: ProjectType
): unknown {
  if (!parsedJson || typeof parsedJson !== "object" || Array.isArray(parsedJson)) {
    return null;
  }

  const record = parsedJson as Record<string, unknown>;
  const rawItems = record.items;
  const sanitizedItems = Array.isArray(rawItems)
    ? rawItems.map((item) => {
        if (!item || typeof item !== "object" || Array.isArray(item)) {
          return item;
        }
        const copy = { ...(item as Record<string, unknown>) };
        // Never allow the model to spoof user confirmation.
        delete copy.confirmedByUser;
        return copy;
      })
    : rawItems;

  return {
    ...record,
    projectType,
    // Always copy originalRequest directly from user input; never from the model.
    originalRequest: request,
    items: sanitizedItems,
  };
}

function parseAndValidateBrief(
  rawText: string | undefined,
  request: string,
  projectType: ProjectType
): Brief | null {
  if (!rawText || !rawText.trim()) {
    return null;
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawText);
  } catch {
    return null;
  }

  const candidate = sanitizeCandidate(parsedJson, request, projectType);
  const validation = BriefSchema.safeParse(candidate);
  if (!validation.success) {
    return null;
  }

  return enforceAnalysisRules({
    ...validation.data,
    projectType,
    originalRequest: request,
  });
}

function createGroqGenerator(
  apiKey: string,
  fetchImpl: typeof fetch
): GenerateJsonFn {
  return async ({ model, systemInstruction, userPrompt, abortSignal }) => {
    const response = await fetchImpl(GROQ_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        temperature: 0.1,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemInstruction },
          { role: "user", content: userPrompt },
        ],
      }),
      signal: abortSignal,
    });

    if (!response.ok) {
      if (response.status === 429) {
        throw createRateLimitError();
      }
      if (response.status === 401 || response.status === 403) {
        throw createConfigError(
          "Missing or invalid GROQ_API_KEY configuration."
        );
      }
      const err = new Error(
        "The AI provider returned an unexpected error status."
      ) as Error & { status?: number };
      err.status = response.status;
      throw err;
    }

    const payload = (await response.json()) as GroqChatCompletionResponse;
    const content = payload.choices?.[0]?.message?.content;
    return typeof content === "string" ? content : undefined;
  };
}

/**
 * Analyzes an untrusted client request using Groq's Chat Completions API
 * with JSON object output. Exposed with optional `options` for unit testing;
 * callers such as `POST /api/analyze` call `analyzeRequest(request, projectType)`.
 *
 * Security notes:
 * - Server-only (reads `GROQ_API_KEY` from `process.env`).
 * - Never logs client request text or credentials.
 * - Always copies `originalRequest` directly from user input.
 */
export async function analyzeRequest(
  request: string,
  projectType: ProjectType,
  options: AnalyzeOptions = {}
): Promise<Brief> {
  const apiKey = (options.apiKey ?? process.env.GROQ_API_KEY ?? "").trim();
  const fetchImpl = options.fetchImpl ?? fetch;

  const generateJson =
    options.generateJson ??
    (() => {
      if (!apiKey) {
        throw createConfigError(
          "GROQ_API_KEY is not configured. Please set it in your environment."
        );
      }
      return createGroqGenerator(apiKey, fetchImpl);
    })();

  const model =
    (options.model ?? process.env.GROQ_MODEL ?? "").trim() ||
    DEFAULT_GROQ_MODEL;
  const timeoutMs = options.timeoutMs ?? ANALYZE_TIMEOUT_MS;
  const deadline = Date.now() + timeoutMs;

  const systemInstruction = buildSystemPrompt(projectType);
  const userPrompt = buildUserPrompt(request, projectType);

  // Retry once on invalid JSON or schema validation failure before manual fallback.
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    const remainingMs = deadline - Date.now();
    if (remainingMs <= 0) {
      throw createTimeoutError(timeoutMs);
    }

    const controller = new AbortController();
    let abortedByTimeout = false;
    const timer = setTimeout(() => {
      abortedByTimeout = true;
      controller.abort(createTimeoutError(timeoutMs));
    }, remainingMs);

    let rawText: string | undefined;
    try {
      rawText = await generateJson({
        model,
        systemInstruction,
        userPrompt,
        abortSignal: controller.signal,
        timeoutMs: remainingMs,
      });
    } catch (error) {
      throw mapProviderError(error, abortedByTimeout, timeoutMs);
    } finally {
      clearTimeout(timer);
    }

    const validBrief = parseAndValidateBrief(rawText, request, projectType);
    if (validBrief) {
      return validBrief;
    }

    if (attempt < 2) {
      continue;
    }
  }

  // Fallback to a manual checklist built from configured slots if both attempts fail validation.
  return buildManualChecklistBrief(projectType, request);
}
