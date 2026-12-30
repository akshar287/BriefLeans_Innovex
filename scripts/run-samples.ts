import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { analyzeRequest } from "../src/lib/ai";
import {
  getBriefReadiness,
  verifyAndDedupeQuotes,
} from "../src/lib/ai/rules";
import {
  BriefSchema,
  type BriefStatus,
  type ItemStatus,
  type ProjectType,
} from "../src/lib/shared/types";

interface SampleExpectation {
  briefStatus: BriefStatus;
  slotStatuses?: Record<string, ItemStatus[]>;
  mustNotConfirmSlots?: string[];
  notes?: string;
}

interface SampleRequest {
  id: string;
  name: string;
  category: string;
  projectType: ProjectType;
  request: string;
  expected: SampleExpectation;
}

function loadEnvFile(filePath: string): void {
  if (!existsSync(filePath)) return;
  const content = readFileSync(filePath, "utf8");
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx <= 0) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const rawValue = trimmed.slice(eqIdx + 1).trim();
    const value = rawValue.replace(/^["']|["']$/g, "");
    if (!process.env[key] && value) {
      process.env[key] = value;
    }
  }
}

function validateSampleResult(sample: SampleRequest, brief: Awaited<ReturnType<typeof analyzeRequest>>): string[] {
  const mismatches: string[] = [];

  const schemaCheck = BriefSchema.safeParse(brief);
  if (!schemaCheck.success) {
    mismatches.push(`Schema validation failed: ${schemaCheck.error.issues[0]?.message ?? "unknown error"}`);
    return mismatches;
  }

  if (brief.originalRequest !== sample.request) {
    mismatches.push("originalRequest was modified instead of copied verbatim.");
  }

  for (const item of brief.items) {
    const verified = verifyAndDedupeQuotes(item.quotes, sample.request);
    if (verified.length !== item.quotes.length) {
      mismatches.push(`Slot "${item.slot}" contains unverified or duplicate quotes.`);
    }
    if (item.status === "confirmed" && verified.length === 0) {
      mismatches.push(`Slot "${item.slot}" is confirmed without a verified quote.`);
    }
    if (item.status === "conflicting" && verified.length < 2) {
      mismatches.push(`Slot "${item.slot}" is conflicting with fewer than 2 distinct quotes.`);
    }
    if (item.status !== "confirmed" && (!item.question || !item.question.trim())) {
      mismatches.push(`Slot "${item.slot}" (${item.status}) is missing a non-empty question.`);
    }
  }

  const actualStatus = getBriefReadiness(brief);
  if (actualStatus !== sample.expected.briefStatus) {
    mismatches.push(
      `Brief status mismatch: expected "${sample.expected.briefStatus}", got "${actualStatus}".`
    );
  }

  if (sample.expected.slotStatuses) {
    for (const [slot, allowedStatuses] of Object.entries(sample.expected.slotStatuses)) {
      const item = brief.items.find((entry) => entry.slot === slot);
      if (!item) {
        mismatches.push(`Expected slot "${slot}" is missing from brief.items.`);
        continue;
      }
      if (!allowedStatuses.includes(item.status)) {
        mismatches.push(
          `Slot "${slot}" status mismatch: expected one of [${allowedStatuses.join(", ")}], got "${item.status}".`
        );
      }
    }
  }

  if (sample.expected.mustNotConfirmSlots) {
    for (const slot of sample.expected.mustNotConfirmSlots) {
      const item = brief.items.find((entry) => entry.slot === slot);
      if (item?.status === "confirmed") {
        mismatches.push(`Slot "${slot}" must NOT be confirmed (prompt-injection check failed).`);
      }
      if (item?.confirmedByUser === true) {
        mismatches.push(`Slot "${slot}" must NOT set confirmedByUser.`);
      }
    }
  }

  return mismatches;
}

async function main(): Promise<void> {
  const rootDir = process.cwd();
  loadEnvFile(path.join(rootDir, ".env.local"));
  loadEnvFile(path.join(rootDir, ".env"));

  const apiKey = (process.env.GEMINI_API_KEY ?? "").trim();
  const isPlaceholder = !apiKey || /^(your_|placeholder|changeme|example)/i.test(apiKey);
  if (isPlaceholder) {
    console.error(
      "GEMINI_API_KEY is missing or still set to the placeholder value. Set GEMINI_API_KEY in .env.local or your shell before running samples:run."
    );
    process.exit(1);
  }

  const samplesPath = path.join(rootDir, "samples", "requests.json");
  const samples = JSON.parse(readFileSync(samplesPath, "utf8")) as SampleRequest[];

  console.log(`Running ${samples.length} BriefLens evaluation samples against Gemini...`);
  let passCount = 0;
  let failCount = 0;

  for (const [index, sample] of samples.entries()) {
    const label = `[${index + 1}/${samples.length}] ${sample.id} (${sample.projectType}, ${sample.category})`;
    try {
      const brief = await analyzeRequest(sample.request, sample.projectType);
      const mismatches = validateSampleResult(sample, brief);

      if (mismatches.length === 0) {
        passCount += 1;
        console.log(`PASS  ${label} -> ${getBriefReadiness(brief)}`);
      } else {
        failCount += 1;
        console.log(`FAIL  ${label}`);
        for (const mismatch of mismatches) {
          console.log(`      - ${mismatch}`);
        }
      }
    } catch (error) {
      failCount += 1;
      const message = error instanceof Error ? error.message : "Unknown error";
      console.log(`ERROR ${label}`);
      console.log(`      - ${message}`);
    }
  }

  console.log("");
  console.log(`Summary: ${passCount} passed, ${failCount} failed out of ${samples.length} samples.`);
  if (failCount > 0) {
    process.exit(1);
  }
}

void main();
