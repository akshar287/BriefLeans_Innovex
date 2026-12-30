import { NextResponse } from "next/server";
import { analyzeRequest } from "@/lib/ai";
import { applyRules } from "@/lib/ai/rules";
import { buildFallbackManualBrief } from "@/lib/brief-helpers";
import { analyzeRateLimiter, getClientIp } from "@/lib/rate-limit";
import {
  AnalyzeRequestSchema,
  BriefSchema,
  REQUEST_MAX_LENGTH,
  type AnalyzeResponse,
} from "@/lib/shared/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ANALYZE_TIMEOUT_MS = 30_000;
const MAX_BODY_BYTES = REQUEST_MAX_LENGTH * 4 + 4_096;

class RouteTimeoutError extends Error {
  constructor() {
    super("Analysis timed out after 30 seconds. Please try again.");
    this.name = "RouteTimeoutError";
  }
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new RouteTimeoutError()), timeoutMs);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}

function isRateLimitError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const status = (error as { status?: number }).status;
  const msg = error.message.toLowerCase();
  return (
    status === 429 ||
    msg.includes("429") ||
    msg.includes("resource_exhausted") ||
    msg.includes("rate limit") ||
    msg.includes("quota")
  );
}

function isConfigError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const msg = error.message.toLowerCase();
  return msg.includes("api_key") || msg.includes("api key") || msg.includes("gemini_api_key");
}

function isTimeoutError(error: unknown): boolean {
  if (error instanceof RouteTimeoutError) return true;
  if (!(error instanceof Error)) return false;
  const name = error.name.toLowerCase();
  const msg = error.message.toLowerCase();
  return (
    name.includes("abort") ||
    name.includes("timeout") ||
    msg.includes("timeout") ||
    msg.includes("aborted")
  );
}

export async function POST(request: Request): Promise<Response> {
  const ip = getClientIp(request);
  const limit = analyzeRateLimiter.check(ip);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: "Too many requests. Please wait a minute before trying again.",
        code: "RATE_LIMITED",
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(limit.retryAfterSeconds),
          "Cache-Control": "no-store",
        },
      }
    );
  }

  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return NextResponse.json(
      {
        error: `Request payload is too large. Please keep text under ${REQUEST_MAX_LENGTH} characters.`,
        code: "PAYLOAD_TOO_LARGE",
      },
      { status: 413, headers: { "Cache-Control": "no-store" } }
    );
  }

  let body: unknown;
  try {
    const rawBody = await request.text();
    if (Buffer.byteLength(rawBody, "utf8") > MAX_BODY_BYTES) {
      return NextResponse.json(
        {
          error: `Request payload is too large. Please keep text under ${REQUEST_MAX_LENGTH} characters.`,
          code: "PAYLOAD_TOO_LARGE",
        },
        { status: 413, headers: { "Cache-Control": "no-store" } }
      );
    }
    body = JSON.parse(rawBody);
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body.", code: "INVALID_JSON" },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const parsed = AnalyzeRequestSchema.safeParse(body);
  if (!parsed.success) {
    const message =
      parsed.error.issues[0]?.message ??
      "Please check your request text and project type.";
    return NextResponse.json(
      { error: message, code: "VALIDATION_ERROR" },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const { request: userRequest, projectType } = parsed.data;
  const deadline = Date.now() + ANALYZE_TIMEOUT_MS;

  // Never log request text. Retry once on invalid output before manual fallback.
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    const remainingMs = deadline - Date.now();
    if (remainingMs <= 0) {
      return NextResponse.json(
        {
          error: "Analysis timed out after 30 seconds. Please try again.",
          code: "TIMEOUT",
        },
        { status: 504, headers: { "Cache-Control": "no-store" } }
      );
    }

    try {
      const candidate = await withTimeout(
        analyzeRequest(userRequest, projectType),
        remainingMs
      );

      // Always copy originalRequest directly from user input; never trust model output.
      const normalizedCandidate = {
        ...candidate,
        projectType,
        originalRequest: userRequest,
      };

      const validBrief = BriefSchema.safeParse(normalizedCandidate);
      if (!validBrief.success) {
        if (attempt < 2) continue;
        const fallback: AnalyzeResponse = {
          brief: buildFallbackManualBrief(projectType, userRequest),
          source: "manual-fallback",
          warning:
            "The analysis returned invalid data twice, so BriefLens built a manual checklist with your original request kept intact.",
        };
        return NextResponse.json(fallback, {
          status: 200,
          headers: { "Cache-Control": "no-store" },
        });
      }

      const finalBrief = applyRules({
        ...validBrief.data,
        originalRequest: userRequest,
      });

      const responseBody: AnalyzeResponse = {
        brief: finalBrief,
        source: "ai",
      };

      return NextResponse.json(responseBody, {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      });
    } catch (error) {
      if (isTimeoutError(error)) {
        return NextResponse.json(
          {
            error: "Analysis timed out after 30 seconds. Please try again.",
            code: "TIMEOUT",
          },
          { status: 504, headers: { "Cache-Control": "no-store" } }
        );
      }

      if (isRateLimitError(error)) {
        return NextResponse.json(
          {
            error:
              "The AI service is temporarily rate-limited. Please wait a moment and try again.",
            code: "PROVIDER_RATE_LIMITED",
          },
          { status: 429, headers: { "Cache-Control": "no-store" } }
        );
      }

      if (isConfigError(error)) {
        return NextResponse.json(
          {
            error:
              "The AI service is not configured yet. Please set GROQ_API_KEY and try again.",
            code: "CONFIG_ERROR",
          },
          { status: 503, headers: { "Cache-Control": "no-store" } }
        );
      }

      return NextResponse.json(
        {
          error:
            "Unable to analyse the request right now. Please try again in a moment.",
          code: "PROVIDER_ERROR",
        },
        { status: 502, headers: { "Cache-Control": "no-store" } }
      );
    }
  }

  return NextResponse.json(
    {
      error: "Unable to analyse the request right now. Please try again.",
      code: "INTERNAL_ERROR",
    },
    { status: 500, headers: { "Cache-Control": "no-store" } }
  );
}
