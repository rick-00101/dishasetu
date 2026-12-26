# DishaSetu

Voice-first education guide for rural and semi-urban Indian families. Next.js App Router, TypeScript, Tailwind v4. No database, no login.

@AGENTS.md

## Commands

- `npm run dev`, `npm run build`, `npm run lint`, `npm run typecheck`
- `npm test` runs the matcher, dataset, grounding and document tests (Node's built-in runner)
- `SARVAM_API_KEY` goes in `.env.local`. Without it, typed questions and presets still work from local data; voice, audio, scanning and translation show a plain message.

## Rules that must hold

- **The model never supplies facts.** Fees, exams, dates, scholarships and links render from `data/*.json`. The model only words the explanation, and `src/lib/grounding.ts` rejects any figure or exam code that is not in the matched records. Each path is written separately and checked against its own record, so one path's fee cannot be given to another. After one corrected attempt the reply comes from `src/lib/script.ts`.
- A fee that belongs to one campus needs `fee_only_at`, so it is always told with the place.
- **Every record needs an official source**, a `verified_on` date and an `academic_year`. If a figure cannot be confirmed on an official site, leave it out and point to the portal. No cutoffs, salaries or private coaching.
- A scholarship with a rule we cannot test (board percentile, age, approved course list) must have `needs_check: true`.
- **Ask before advising.** `src/lib/intake.ts` decides what is missing; until then the counsel route returns `ask: true` and no paths. What a child enjoys (`LIKES`) is tapped, never filled in by a model. Do not pad results with paths unrelated to it, and never let file order choose the first path.
- Things a family must hear (a goal their subjects rule out, a class not passed) go in `notes`, in fixed words, on screen and aloud.
- The counsellor page (`src/lib/handoff.ts`) is built on the phone without a model and lists what was not said as missing.
- Every pathway has a `tier` (`ambitious` or `steady`) and an `entry_rule`. Use `age: "none"` or `"limit"` only when an official page says so; otherwise `"unknown"`. `max_gap` is the most years allowed between passing school and the next intake.
- `pass_year` changes the advice. Someone who left school years ago must never be shown school-leaver paths or merit-list scholarships.
- Facts read from a family's document are labelled as unverified and never get the "checked" badge.
- **Safety before advice.** `src/lib/care.ts` runs on the phone and again on the server before the rate limit. In a crisis no paths, prices or model text may appear. Only people edit the `CARE` words and numbers; check numbers on an official site. When changing the word lists, add unseen messages to the tests, including ordinary ones that must not trigger.
- The voice is a kind teacher's: answer the person first, never claim feelings or to be human, never encourage reliance on the app.
- Money plan figures stay in the browser. All arithmetic is in `src/lib/money.ts` with tests; a model must never compute or state a loan figure. Loan schemes are in `data/loans.json`.
- `SARVAM_API_KEY` is used only in `src/lib/sarvam.ts`. All Sarvam calls live in `src/app/api/sarvam/`.
- Never log questions, transcripts, documents or model replies.

## Sarvam API (sarvamai 1.1.25)

| Use | Model | Notes |
|---|---|---|
| Speech to text | `saaras:v4`, `codemix` | 30 s limit; recorder stops at 28 s; max 50 keyterms |
| Reply | `sarvam-105b` through `chat.completionsV2` | reasoning off, strict JSON schema |
| Reading the question | `sarvam-105b-conversations` | falls back to `parseProfileLocally` |
| Audio | `bulbul:v4-flash` | persona speaker IDs only; native script, no markdown or links; 2,500 chars |
| Scan | `sarvam-vision-v1` through `docAi.extract` | start, then poll; job id is positional |
| Translate | `sarvam-translate:v1` | formal mode; source language must be set; 2,000 chars |

Check the `sarvam-docs` MCP server or the installed skills before changing any of these.

## Interface

- Tokens are in `src/app/globals.css`. Fonts: Mukta for text, Newsreader and Tiro Devanagari Hindi for headings, JetBrains Mono for figures (`num`).
- All text comes in Hinglish, Hindi and English (`Tri`). The three must agree on every figure; a test checks this.
- Devanagari needs line-height around 1.8, left-aligned, about 60-68 characters wide. No all-caps labels.
- Spoken Hindi is always written in Devanagari, even when the page is in Hinglish.
- Motion under 250 ms and off under `prefers-reduced-motion`. One level of card nesting at most.

## Current work (saved 26 December 2026)

Remove this section once the work is submitted. Submission is due within 3 days of 26 December; the exact time is not known, so ask.

**State**

- Last commit on GitHub `main` is `b5878dd`. Everything under "Built today" is **uncommitted** in the working tree. The user has not yet approved committing or pushing it, so ask first.
- 83/83 tests, typecheck, lint, production build and browser suites passed.

**Built today**

- Asking before advising: `src/lib/intake.ts`, `IntakeCard.tsx`, `ask`/`general`/`notes` in the counsel route.
- Ranking by what the child enjoys and what matters to the family, with unrelated paths removed: `matcher.ts`.
- NCS help and the one-page counsellor sheet: `CounsellorHelp.tsx`, `src/lib/handoff.ts`.
- Replies naming another path's scholarship or institute are rejected; the badge covers only fees and rules; cards say what changes every year.
- Counsel limit raised from 15 to 30 a minute per IP, because judges may share one Wi-Fi.

**Next, in order**

1. Ask to commit and push.
2. Go live: the user logs in to a host such as Vercel and adds `SARVAM_API_KEY` there.
3. Test the microphone on a real phone.
4. Polish: small screens, slow internet, clumsy Hindi in model replies, how often the template answer appears.
5. Update the README screenshots, then the demo video and the form.

**Known gaps**

- No sports path, though students may mention sports. The user dropped it with the discovery flow, life pictures and JIPMAT; do not build these unless asked.
- Exact scholarship and exam form names were requested but not added.
- Translations and the crisis screen have not been read by a native speaker or a counsellor.
- The care check misses some messages, and the offline word list is much weaker than the online check.

**Decisions**

- Human help goes through NCS (1514), not Samvaad call transfer, which works only on phone calls with someone answering.
- Never say NCS is free at every stage: its FAQs mention a counselling fee. Its registration and job services are free.
- Cutoffs are described as changing every year, with the official link and no number.

Older plan and official facts found for the dropped parts: `~/.claude/plans/pasted-content-id-a5ec-dishas-temporal-stearns-of-73275347-1f26-4baf-b982-b2d69acc7913.md`. Browser test scripts are in `/tmp/claude-1000/s/763155845338/scratchpad/pw/` and may be gone after a restart; `run.sh <suite>` runs them against a fake Sarvam API. Run at most two suites together, or they hit the rate limit.
