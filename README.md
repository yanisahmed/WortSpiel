# WortSpiel

**German speaking flashcards for Bangla speakers.**

WortSpiel shows you a Bangla word — **পানি** — and asks you to *say* the German
translation: **das Wasser**. It listens through your microphone, checks what you
said, and moves on automatically when you get it right.

It is built for people whose first language is Bangla and who are learning
German (A1 → B1, including Goethe-Zertifikat B1 preparation).

---

## Table of contents

- [What it does](#what-it-does)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [Seeding the vocabulary](#seeding-the-vocabulary)
- [Running the tests](#running-the-tests)
- [Project structure](#project-structure)
- [Speech recognition: how it works and its limits](#speech-recognition-how-it-works-and-its-limits)
- [Privacy](#privacy)
- [Design decisions](#design-decisions)
- [Deployment](#deployment)
- [Roadmap](#roadmap)

---

## What it does

The core loop is one word at a time:

1. A Bangla word appears on the card, with the level (A1/A2/B1), the topic and
   the lesson progress (`7 of 20`).
2. The instruction reads **"জার্মান শব্দটি বলুন"** — *say the German word*.
3. The microphone opens by itself when the lesson starts, so you can just
   speak. It stays open between cards — tap the microphone to pause it, and tap
   again to resume. The browser only asks for permission the first time.
4. The transcript is validated against the accepted German answers.
5. **Correct** → a short chime and a brief green confirmation. The word itself
   is never shown, and the app advances by itself after about 1.4 seconds. You
   never press "Next" after a right answer.
6. **Wrong** → the result **takes over the card**: the correct German word, a
   pronunciation guide, a button to hear it spoken, and an example sentence with
   its Bangla translation. There is no separate panel below the card. The
   result stays on screen for about 2.6 seconds and the lesson moves on by
   itself.
7. A word you got wrong is queued to come back later. When the section's cards
   are done, the remaining wrong words repeat until you say each one correctly —
   only then does the section end.
8. **Nothing was heard** → the card stays where it is and the microphone starts
   again. A silent microphone is not a mistake: the word is not queued, it is
   not counted in the accuracy and it does not come back later.
9. The last card ends with a **Section complete** message and a link to your
   results, instead of dropping you on a blank practice panel.

Two learning modes ship in the MVP:

- **Speak German** — a fresh lesson drawn from the level and topic you pick.
- **Review Mistakes** — re-practice the words you got wrong until you recall
  them. A word leaves the list as soon as you say it correctly. The standalone
  **Review** page lists every word you still owe the app, across all lessons.

Text practice is always available, so the app is fully usable when speech
recognition is unavailable or the microphone is blocked.

### Accounts and the profile

The app works for everybody, signed in or not:

- **A new learner** can practise straight away. Their progress is stored under
  a random id in the browser, so nothing has to be set up before the first
  word.
- **A registered learner** signs in on the [sign-in screen](/login) or
  [creates an account](/signup) with an email address and a password, or with
  Google or Facebook. A successful sign-in goes straight to the dashboard.
- **Signing in claims the progress of an anonymous learner.** Every word
  already practised, and every lesson already started, moves to the account —
  so registering late never loses anything.
- **The profile page** at `/profile` holds the learner's name, their level,
  their favourite topic, how many words a lesson holds, the theme and whether
  the microphone and the Bangla hint are wanted. Everything is stored in
  MongoDB, so it follows the learner to every device they sign in from.

The password is only ever kept as a bcrypt hash, and it is never selected by
 default — a query that forgets to ask for it cannot leak it. The session is a
 signed token in an `httpOnly` cookie, so a script on the page cannot read it.

### The visual system

The app uses a single indigo-on-navy palette. The brand colour lives in the
design tokens of `src/app/globals.css`, and every screen reads from the same
tokens, so the theme toggle switches light and dark without any screen-specific
work. `AppShell` and `AppHeader` wrap every page, which keeps the navigation,
the theme toggle and the footer in the same place on every screen.

The dashboard is built around three parts: a hero that greets the learner and
shows the next action, a row of stat tiles, and a lesson card with the level
pills and the topic chips. Every topic chip shows how many words it holds, so
a learner can see at a glance whether a topic is worth picking. The word count
follows the chosen topic — a topic with fewer words than a full lesson simply
offers fewer words.

---

## Tech stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 15 (App Router, React 19, TypeScript strict) |
| Styling | Tailwind CSS with CSS-variable design tokens |
| Components | shadcn/ui primitives, restyled for WortSpiel |
| Animation | Motion for React (`motion`) |
| Icons | Lucide React |
| Database | MongoDB Atlas via Mongoose 8 |
| Speech input | Web Speech API (`de-DE`), behind a provider interface |
| Speech output | Browser SpeechSynthesis with a German voice |
| Tests | Vitest + React Testing Library, Playwright for the smoke test |

There is no separate backend, no Redis, no paid AI API. The Next.js API routes
are the backend.

---

## Getting started

**Requirements:** Node.js 20.19+ or 22.13+ and npm. A MongoDB instance —
either [MongoDB Atlas](https://www.mongodb.com/atlas) (the free M0 tier is
enough) or a local install.

```bash
# 1. Install the dependencies
npm install

# 2. Configure the environment
cp .env.example .env.local
# then edit .env.local and set MONGODB_URI

# 3. Validate and load the vocabulary (1200 words)
npm run seed:validate
npm run seed

# 4. Start the development server
npm run dev
```

Open **http://localhost:3000**.

> **PowerShell note:** on Windows, `npm` may be blocked by the execution
> policy. Use `npm.cmd` instead (`npm.cmd run dev`).

---

## Environment variables

| Variable | Required | Description |
| --- | --- | --- |
| `MONGODB_URI` | Yes | MongoDB connection string. A local `mongodb://127.0.0.1:27017/wortspiel` works for development; an Atlas SRV string for production. Server-only — never exposed to the browser. |
| `AUTH_SECRET` | Yes in production | Secret used to sign the session cookie. Generate one with `openssl rand -base64 32`. The server refuses to run in production without it; development falls back to a built-in value so the app runs without setup. |

There are no API keys because there is no paid API.

---

## Seeding the vocabulary

The dataset lives in `src/data/vocabulary/` as typed TypeScript files —
`a1.ts`, `a1-extra.ts`, `a1-extra-2.ts`, `a1-extra-3.ts`, `a2.ts`,
`a2-extra.ts`, `a2-extra-2.ts`, `a2-extra-3.ts`, `b1.ts`, `b1-extra.ts`,
`b1-extra-2.ts`, `b1-extra-3.ts` — with a
shared topic taxonomy in `topics.ts`. It
contains **1200 words: 400 per level**, spread across 13 topics. Every item has
a Bangla meaning, the German word, an article for nouns, a part of speech, a
pronunciation guide, a German example sentence and its Bangla translation.

```bash
npm run seed:validate   # structural checks — no database needed
npm run seed            # upsert into MongoDB (idempotent)
npm run seed:verify     # report the live counts and check for duplicates
```

`seed:validate` checks the level counts (400/400/400), required fields, article
and part-of-speech consistency, duplicate Bangla words within a level, and
example-sentence coverage. It exits with code 1 when it finds a problem, so it
can gate a deployment.

The third and fourth sets of 100 words per level are generated from the word-pair
tables in `scripts/vocabulary-pairs-a1.ts`, `scripts/vocabulary-pairs-a2.ts`,
`scripts/vocabulary-pairs-b1.ts`, `scripts/vocabulary-pairs-4.ts`,
`scripts/vocabulary-pairs-4-a2.ts` and `scripts/vocabulary-pairs-4-b1.ts`:

```bash
npm run vocab:check     # report every collision against the dataset
npm run vocab:generate  # regenerate the three *-extra-3.ts data files
```

`vocab:check` compares the fourth-set tables with the words that are already in
the dataset and reports any German word, Bangla meaning or (Bangla, German)
pair that would collide. `vocab:generate` picks 100 entries per level with all
13 topics covered and writes `a1-extra-3.ts`, `a2-extra-3.ts` and
`b1-extra-3.ts`.

Seeding is an **upsert** keyed by `level + topic + bangla`, so it is safe to run
repeatedly and the dataset can be extended over time. A second run reports
`0 document(s) inserted or updated`, and the collection stays at exactly 1200
active documents.

The `seed` script runs under Node's `react-server` condition and loads
`.env.local`, because the repository layer is guarded by `import 'server-only'`:

```bash
tsx --env-file=.env.local --conditions=react-server scripts/seed.ts
```

`.env.local` points at the local development database. To seed the **production
Atlas cluster** instead, pull the production environment first — the app reads
`MONGODB_URI` only, so the same script reaches a different database purely by
the connection string it is given:

```bash
npx vercel env pull .env.production.local --environment=production --yes
npx tsx --env-file=.env.production.local --conditions=react-server scripts/seed.ts
npx tsx --env-file=.env.production.local scripts/verify-vocabulary.ts
```

`seed:verify` prints the live counts per level and per topic and reports the
duplicate German words, Bangla meanings and (Bangla, German) pairs. Run it
after every production seed.

### Adding a word

Add an entry to the relevant level file, run `npm run seed:validate`, then
`npm run seed`. The validator will tell you if the article, the part of speech
or the example sentence is missing.

---

## Running the tests

```bash
npm test              # the single canonical test command (Vitest)
npm run test:coverage # with the coverage thresholds
npm run typecheck     # tsc --noEmit, strict
npm run lint          # ESLint (flat config)
npm run build         # production build
npm run test:e2e      # Playwright browser journeys (boots the app)
```

The suite covers the answer validator (umlauts, `ß`, Unicode NFC, articles,
multiple accepted forms), the microphone state machine, the Web Speech
provider (including every error code), the `useSpeechRecognition` hook, the
lesson engine, progress recording and the database layer.

The database tests need a **running MongoDB instance**. They use the
`wortspiel_test` database by default and never touch the development data:

```bash
# point the integration tests at a different instance (optional)
TEST_MONGODB_URI=mongodb://127.0.0.1:27017/wortspiel_test npm test
```

The Playwright suite runs in a real browser against the dev server. It covers
the onboarding flow, the level and topic selection, a graded text answer with
a retry, the microphone and text fallback being offered, the session summary,
the review page, and the layout at 375 px, 768 px and 1440 px. Point it at a
deployed instance with `E2E_BASE_URL` to skip starting a local server:

```bash
E2E_BASE_URL=https://wortspiel-black.vercel.app npm run test:e2e
```

The browser journeys talk to the same database the dev server uses. A local
MongoDB is much faster than a remote cluster — every answer request would
otherwise wait for a round trip across the internet:

```bash
# .env.local
MONGODB_URI=mongodb://127.0.0.1:27017/wortspiel
```

Two checks only run against the live deployment, because they assert on the
seeded data there. They are skipped when `E2E_BASE_URL` is not set:

```bash
E2E_BASE_URL=https://wortspiel-black.vercel.app npx playwright test tests/e2e/production-badge.spec.ts tests/e2e/production-dashboard.spec.ts
```

`production-badge.spec.ts` asserts that the sign-in badge reads
"1200 words, A1 to B1". `production-dashboard.spec.ts` signs a learner in and
asserts that the per-topic counts on the dashboard add up to the 400 words of
the level.

Seeding uses the database in `MONGODB_URI`, so the production cluster is
seeded with its own environment file rather than the local one:

```bash
npx vercel env pull .env.production --environment=production --yes
npx tsx --env-file=.env.production --conditions=react-server scripts/seed.ts
```

Seed that database once with `npm run seed` before the first run.

---

## Project structure

```
src/
  app/
    page.tsx                       # welcome / onboarding
    dashboard/page.tsx             # level + topic selection, stats
    learn/[sessionId]/page.tsx     # the speaking flashcard session
    review/page.tsx                # mistake review mode
    summary/[sessionId]/page.tsx   # session summary
    api/
      session/route.ts             # POST create a session
      session/[id]/card/route.ts   # GET the current card
      session/[id]/answer/route.ts # POST an answer (server grades it)
      session/[id]/complete/route.ts
      session/[id]/summary/route.ts
      session/[id]/mistakes/route.ts
      progress/route.ts            # GET dashboard statistics
      review/route.ts              # GET the words the learner still owes
      vocabulary/counts/route.ts   # GET the word count per topic
  components/
    ui/                            # shadcn/ui primitives
    layout/                        # app shell, header, footer
    learning/                      # the learning screens
  lib/
    validation/                    # pure German answer validator
    speech/                        # provider interface, Web Speech, mic state machine, TTS, sounds
    session/                       # engine, queue, stats, review queue, session service
    progress/                      # recorder, mastery rules, SRS box
    db/                            # Mongoose connection and models
    data/                          # vocabulary repository
  data/vocabulary/                 # the seed dataset
scripts/                           # seed and validation scripts
tests/                             # Vitest suites
```

The core logic — the validator, the state machine and the engine — is pure
TypeScript with no React or database imports, which is what makes it directly
testable.

---

## Speech recognition: how it works and its limits

WortSpiel uses the **Web Speech API** with the `de-DE` locale. The browser
does the recognition; nothing is sent to a server by our code.

All recognition **alternatives** are checked, because the correct word often
arrives as alternative two or three. A close-but-not-exact transcript is
reported as *low confidence* — the app asks "Did you mean…?" and lets you
retry, instead of telling you that you were wrong.

### Support matrix

| Browser | Support |
| --- | --- |
| Chrome / Edge (desktop, Android) | Full support. |
| Safari (desktop) | Partial and inconsistent. |
| Safari (iOS) | Often returns nothing — the app falls back to text practice. |
| Firefox (desktop) | No `SpeechRecognition` — the app shows a banner and text practice becomes the primary interaction. |

### Known limitations

- **Chrome's implementation is cloud-backed.** Chrome may send your audio to
  Google's servers to perform recognition. Your browser vendor, not WortSpiel,
  makes that decision — but it is worth knowing.
- **Regional outages.** Where the recognition service is unavailable, you get a
  `network` error. The app offers text practice instead.
- **Accents.** German recognition accuracy varies with accent and microphone
  quality. The low-confidence band exists for exactly this reason.
- **Silence.** If nothing is heard within six seconds, the attempt is
  abandoned and the app asks you to try again or type the word.

### Swapping in a cloud provider

`SpeechRecognitionProvider` is an interface. `WebSpeechProvider` is the only
implementation today. A cloud speech-to-text provider only has to implement
`start` / `stop` / `abort` / `on` — the UI does not change.

---

## Privacy

- The microphone is **requested when the lesson starts**, and the app explains
  why before the browser prompt appears. You can pause it at any time with the
  microphone button, and text practice always remains available.
- **No audio is recorded or stored.** WortSpiel has no recording feature and
  uploads nothing. As noted above, your browser vendor may process the audio
  itself. The short confirmation chime is synthesized in the browser with the
  Web Audio API — there is no sound file to download and no audio is sent
  anywhere.
- The database stores **only** the vocabulary and your progress: which word you
  practised, how often, and whether you got it right. No raw transcripts are
  persisted.
- The learner identity is a **signed session cookie** for a registered account,
  and a random UUID in `localStorage` for a learner who has not signed up. The
  UUID is a device-local identifier, **not authentication** — it is unguessable
  but provides no account protection. A password is only ever stored as a
  bcrypt hash, never in the clear.
- You can clear everything by clearing your browser's site data. A registered
  account keeps its progress in the database, so signing in again on another
  device brings the learner back to the same place.
- Speech practice is entirely optional; text practice is equivalent.

See [`docs/privacy.md`](docs/privacy.md) for the full statement.

---

## Design decisions

**The article is required on nouns.** You say "das Wasser", not just "Wasser".
The rule is per-word (`requireArticle`), so the same dataset can serve strict
B1 lessons and relaxed A1 lessons. If you omit the article, the app treats it
as a near miss and offers a retry rather than marking you wrong.

**Grading happens on the server.** The client sends the raw transcript to
`POST /api/session/[id]/answer`; the server validates it and returns the
verdict. The client never decides whether an answer was correct, and the
expected answer is not in the initial card payload — it is only revealed after
you have answered.

**Advancement is guarded.** A speech provider can fire its final result more
than once. The session tracks which card is current, and an answer for a card
that has already advanced is rejected with `409 stale_card`. Each card can
therefore only ever be counted once.

**Wrong words repeat until they are said correctly.** A wrong answer puts the
card on the session's pending list (`pendingCardIds`). The lesson queue is the
original cards followed by that pending list, so a word comes back later in the
same section. The section only ends when the pending list is empty — a word
that is answered correctly leaves the list and is never counted as learned
until then.

**Umlauts are never stripped.** Normalization is trim → NFC → collapse
whitespace → strip surrounding punctuation → lowercase. "Schüler" and
"Schuler" stay different words, and "Straße" never matches "strasse".

**The text fallback is first-class.** It is always rendered, and it becomes the
primary interaction whenever the microphone is unavailable. The app is never
blocked on speech.

---

## Deployment

### Vercel + MongoDB Atlas

1. Create a free Atlas cluster and a database user.
2. Add the connection string to `MONGODB_URI` in the Vercel project settings.
3. Deploy — Vercel detects the Next.js project automatically.
4. Seed the database locally or from a CI job:
   `MONGODB_URI=<your-uri> npm run seed`.
5. If you use Atlas network access lists, allow Vercel's outbound addresses or
   switch to `0.0.0.0/0` for the demo.

```bash
npm run build   # verify the production build
npm start       # serve it locally
```

---

## Roadmap

Shipped in the MVP: Speak German, Review Mistakes, 1200 words, progress
tracking, light and dark themes, German text-to-speech.

Planned next:

- **Listen and Repeat** — play the German word, the learner repeats it.
- **Typing Practice** and **Timed Challenge** modes.
- **Auth.js sign-in** so progress follows the learner across devices. The
  schema already carries an optional `userId`, so this needs no migration.
- **Full spaced repetition** — the `nextReviewAt` field and the interval box
  already exist; the scheduler is what is missing.
- **A larger dataset** and a vocabulary authoring UI.

---

## Licence

Private project. The vocabulary data was authored for this project.
