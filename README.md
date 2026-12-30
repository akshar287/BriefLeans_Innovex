# BriefLens

Turn a vague client message into a clear, actionable project brief with exact quotes, gaps, conflicts, deliverables, and ready-to-send client questions.

**Live Demo:** https://brief-leans-innovex.vercel.app/

Built by **Team Innovex** for **CodeOfDuty Round 2**.

---

## Features

- **Structured Brief Analysis:** Converts raw emails, WhatsApp messages, or rough notes (20–5,000 characters) into four status sections: **Confirmed**, **Unclear**, **Missing**, and **Conflicting**.
- **Project-Type Checklists:** Tailored analysis for **Website**, **App**, and **Design** requests.
- **Exact Quote Highlighting:** Click any brief item to highlight its supporting verbatim quotes inside the original client request.
- **Editable Workspace:** Update item values/statuses/priorities, add custom items, delete items, edit the project title, and track deliverable readiness.
- **Client Questions Generator:** Builds a copy-ready message prioritizing blocking/important questions, with an option to include all open questions or edit manually.
- **Copy with Fallback:** One-click copy for the full brief and client questions, plus a modal fallback if clipboard access is blocked.
- **Try an Example (Live API):** Includes three preset requests (*Bakery website*, *Hostel split app*, and *Coffee logo*) that run live through `POST /api/analyze` using your configured Groq API key.
- **Local Draft Persistence:** Automatically saves your current draft in browser `localStorage` with no login or database required.
- **Safety & Reliability:**
  - Server-side Zod validation and deterministic post-processing rules
  - Retries once on invalid model output before falling back to a manual checklist with the original request preserved
  - Never trusts model-generated `originalRequest` or user-confirmation flags
  - Per-IP in-memory rate limiting (10 requests per minute) and a 30-second timeout

---

## Tech Stack

- **Framework:** [Next.js](https://nextjs.org/) 16 (App Router)
- **UI:** React 19, TypeScript, Tailwind CSS v4, Lucide Icons
- **Validation:** Zod v4
- **AI Provider:** [Groq API](https://console.groq.com/) (OpenAI-compatible chat completions, default model: `openai/gpt-oss-120b`)
- **Testing:** Vitest

---

## Getting Started

### 1. Clone and install dependencies

```bash
git clone https://github.com/akshar287/BriefLeans_Innovex.git
cd BriefLeans_Innovex
npm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env.local` and add your server-side Groq API key:

```bash
cp .env.example .env.local
```

```env
# Server-only Groq API key (never expose to browser)
GROQ_API_KEY=your_groq_api_key_here

# Groq model identifier (optional; defaults to openai/gpt-oss-120b)
GROQ_MODEL=openai/gpt-oss-120b
```

> **Note:** Do not paste passwords or private data into the app. Request text is sent to Groq's API for analysis.

### 3. Run the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Next.js development server |
| `npm run build` | Build the production application |
| `npm run start` | Start the production server |
| `npm run typecheck` | Run TypeScript type checking (`tsc --noEmit`) |
| `npm test` | Run unit tests with Vitest |
| `npm run test:watch` | Run Vitest in watch mode |
| `npm run samples:run` | Run the evaluation script across the 15 sample requests in `samples/requests.json` |

---

## API Reference

### `POST /api/analyze`

Analyzes a client request and returns a validated `Brief`.

**Request body:**

```json
{
  "request": "We need a website for our bakery with menu and online cake orders...",
  "projectType": "Website"
}
```

- `request`: string, `20` to `5000` characters (trimmed length must be at least `20`).
- `projectType`: `"Website" | "App" | "Design"`.

**Success response (`200 OK`):**

```json
{
  "brief": {
    "projectTitle": "...",
    "projectType": "Website",
    "originalRequest": "...",
    "items": [],
    "deliverables": []
  },
  "source": "ai"
}
```

`source` may be `"ai"` or `"manual-fallback"` (accompanied by a `warning` message if invalid AI output triggered the manual checklist fallback).

**Error responses:**

- `400` — Invalid JSON or validation error
- `413` — Payload too large
- `429` — Rate limit exceeded (client IP or AI provider)
- `502` — AI provider error
- `503` — Missing or invalid `GROQ_API_KEY`
- `504` — Request timed out after 30 seconds

---

## Project Structure

```text
├── samples/
│   └── requests.json            # 15 evaluation sample requests
├── scripts/
│   └── run-samples.ts           # Script to evaluate sample requests against Groq
└── src/
    ├── app/
    │   ├── api/analyze/route.ts # Server-side analyze API route
    │   ├── globals.css
    │   ├── layout.tsx
    │   └── page.tsx
    ├── components/
    │   ├── BriefLensApp.tsx     # Main single-page workspace UI
    │   ├── BriefItemCard.tsx    # Editable brief item cards
    │   ├── OriginalRequestCard.tsx # Original text with quote highlights
    │   ├── DeliverablesCard.tsx # Deliverable checklist
    │   ├── ClientQuestionsCard.tsx # Editable client questions composer
    │   ├── AddItemForm.tsx
    │   ├── CopyModalFallback.tsx
    │   └── StatusBadges.tsx
    └── lib/
        ├── ai/                  # Groq client, checklists, prompts, schema, rules & tests
        ├── shared/types.ts      # Shared Zod schemas and TypeScript types
        ├── brief-helpers.ts     # Summaries, quote ranges, recalculation helpers
        ├── copy-format.ts       # Plain-text brief formatter
        ├── examples.ts          # Example request presets
        ├── rate-limit.ts        # In-memory sliding-window rate limiter
        └── storage.ts           # localStorage draft persistence
```

---

## Deployment

Deployed on **Vercel**: https://brief-leans-innovex.vercel.app/

When deploying your own instance, configure these environment variables in your Vercel project settings:

- `GROQ_API_KEY` (required)
- `GROQ_MODEL` (optional; defaults to `openai/gpt-oss-120b`)
