# DishaSetu

**A voice-first guide to what comes after Class 10 and 12, for rural and semi-urban Indian families.**

Many families hear only two options: medical or non-medical. DishaSetu (दिशासेतु, "bridge of direction") lets a parent ask in their own words, or show a marksheet or an English college brochure, and hear which low-cost government paths are open.

Built for the Sarvam AI Year-End Hackathon, Open Initiative track.

![The details the app understood on the left, and the ambitious level of paths on the right with one path opened step by step](docs/answer.png)

## What it does

- **Ask by voice or text.** Hindi, Hinglish and English mix freely. Four example families work in one tap.
- **Get two levels of paths.** "Ambitious" paths have national exams and strong competition; "Easier to enter" paths have no entrance exam or lighter competition. Every answer keeps one beside the other. JEE and NEET cards state the official odds in plain words.
- **Get four answers for every path:** what to do, what it costs and which scholarship to check, what work it leads to, and whether coaching is needed.
- **Listen.** Answers and path cards can be played aloud, always with the text beside them.
- **New-age jobs, honestly.** Animation, gaming, cyber security, AI, drones and solar sit beside older careers. A child who wants to be a YouTuber gets a real plan: build it alongside studies, know that only about 1 in 10 creators earn, and keep a second path.
- **Ask before advising.** A vague question such as "I passed 12th with 90%" gets questions back, not a list. The app asks for the subjects, what the child enjoys and what matters to the family, then ranks paths on those answers. Plain code decides this, not a model.
- **Reach a real person.** One-tap call to the government's National Career Service (1514), its official counsellor list, a fraud warning, and a one-page summary for the counsellor with three questions for the parent to ask. The page is made on the phone and shared only by the family.
- **Care comes first.** If a message suggests someone may be in danger, career advice stops. A fixed screen, written by hand and never by the model, offers one-tap calls to Tele-MANAS (14416), 112 and Child Helpline (1098), and tells parents how to stay with their child. A word list runs on the phone, so it works offline; a model check looks for indirect signs and can only raise concern, never lower it.
- **Plan the money.** For any path, a family can work out the full cost, fee waivers, scholarships, monthly saving, the gap and a likely EMI, and see government loan schemes that fit. It warns when an EMI is too heavy, and that taking a government scholarship ends the loan interest subsidy. The sums run on the phone and are not sent anywhere.
- **Return to study later in life.** A marksheet from 2004 does not get advice for an 18-year-old. Paths and scholarships with age or passing-year limits are left out, and courses open to adults come first.
- **Scan a page.** Photograph a marksheet or brochure, or use one of the two sample documents.
- **Share a family roadmap card** in the 22 scheduled languages or English: print it, copy it or send it on WhatsApp.

![On a phone: a path card in Hindi, a scanned marksheet, and the roadmap card in Tamil](docs/mobile.png)

## How it avoids made-up facts

A wrong fee or exam name can cost a family a year, so the model is not trusted with facts.

1. **Facts come from a dataset.** Fees, exams, dates, scholarships and links are shown directly from `data/pathways.json` (58 paths) and `data/scholarships.json` (19 schemes). Each record has source links and the date it was checked.
2. **Matching is plain code.** `src/lib/matcher.ts` filters and ranks by class, stream, marks, age, year of passing, state, income and interest. The model does not choose which paths appear.
3. **The model only explains, and is checked.** It writes about each path separately. A reply is rejected if a path mentions a figure or exam code that is not in that path's own record, quotes one campus's fee without naming the place, or promises a job.
4. **There is a safe fallback.** After one corrected attempt, the app uses an answer built directly from the data.
5. **Unknowns stay unknown.** If a fee could not be confirmed, the card says to check the official portal. If a scholarship has a condition we cannot test, it says "Check if you qualify".
6. **Translated figures are compared.** If a number changes in translation, that line stays in English.

Facts read from a family's own document are labelled as unverified.

## Sarvam products used

| Product | Model | Used for |
|---|---|---|
| Saaras | `saaras:v4`, codemix | Spoken question to text, with exam names as key terms |
| Sarvam 105B | `sarvam-105b-conversations` | Reading class, stream, marks and state from the question |
| Sarvam 105B | `sarvam-105b` | Writing the explanation |
| Bulbul | `bulbul:v4-flash` | Reading answers, cards and the roadmap aloud |
| Document AI | `sarvam-vision-v1`, Extract | Reading marksheets and brochures |
| Sarvam Translate | `sarvam-translate:v1` | The roadmap card in Indian languages |

```mermaid
flowchart LR
  V[Voice] --> S[Saaras] --> Q[Question]
  T[Text] --> Q
  Q --> P[Sarvam 105B reads the profile]
  D[Marksheet or brochure] --> A[Document AI] --> M
  P --> M[Matcher]
  J[(Checked dataset)] --> M
  M --> C[Path cards]
  M --> E[Sarvam 105B explains] --> G{Matches the records?}
  G -- yes --> O[Answer] --> B[Bulbul]
  G -- no --> F[Answer built from data] --> B
  C --> R[Roadmap card] --> X[Sarvam Translate]
```

## Run it

You need Node.js 22.18 or later and a [Sarvam API key](https://dashboard.sarvam.ai).

```bash
git clone https://github.com/rick-00101/dishasetu.git
cd dishasetu
npm install
cp .env.example .env.local   # then put your key in .env.local
npm run dev
```

Open http://localhost:3000. Without a key, the examples and typed questions still work from the dataset; voice, audio, scanning and translation need one. The microphone needs HTTPS or `localhost`.

```bash
npm test            # matching, data, grounding and document tests
npm run typecheck
npm run lint
npm run build
```

## Where things are

| Path | What |
|---|---|
| `data/` | Pathways, scholarships and the two fictional sample documents |
| `src/lib/matcher.ts` | Filtering and ranking |
| `src/lib/grounding.ts` | Checks on the model's wording |
| `src/app/api/sarvam/` | All Sarvam calls; the API key stays on the server |
| `src/components/` | Interface |
| `tests/` | Tests, run with Node's built-in runner |

Built with Next.js, React, TypeScript, Tailwind CSS and Radix UI. There is no database and no login.

## Privacy

- The app saves no questions, recordings or documents. The language choice, finished translations and money plan figures are kept in the browser, and the figures can be deleted with one tap.
- Audio, questions and scanned pages are sent to Sarvam AI for processing. Sarvam's documentation gives an 8-day retention window for Document AI.
- The scanner does not ask for the student's name, roll number or date of birth, though the page image itself may show them.

## Current limits

- State scholarships cover Haryana, Punjab, Himachal Pradesh, Delhi, Uttar Pradesh, Rajasthan, Bihar and Madhya Pradesh.
- Data was checked on 25 December 2026. Some state portals could not be opened, so those records rely on search extracts of official pages, and the college lists, career notes and some age rules still need a source check. Where an age rule could not be confirmed, the card says so. Always confirm on the official portal before paying or applying.
- The care check is not a medical tool and will miss some messages. In our small test of 12 indirect messages it caught 11, almost all through the online check.
- It does not yet use distance from home when ranking.
- Audio covers 11 languages. Translations have not been reviewed by native speakers.
