# CLADcore build spec

Goal: one static site where the owner learns and practises for the CLAD exam (40 questions, 60 min, pass 70%,
blueprint fundamentals 50 / environment 25 / best-practices 15 / hardware 10) without opening any PDF or LabVIEW.

## Data (schema: src/types.ts, checker: node scripts/validate.mjs [prefix])
- content/lessons/<id>.json   one `Lesson`; ids core1-L01..L14, core2-L01..L08, daqmx-L01..L10
- content/exams/<id>.json     one `Exam` (exam-01..05 are converted classics; new ones are exam-06+)
- content/visuals.json        `Visual[]`; png/gif paths relative to content/files/ (lv/<id>.png). The file may be
                               missing or partial: the app must render cards fine without the visual.
- `Question.visual` / `Card.visual` take an id from content/visual-ids.txt. `image` is a path under content/files/.

## Content rules
- Lesson = 4-9 cards, one idea per card, the picture or a tiny table first, body at most ~3 short lines or bullets
  (markdown). Plain words. Thai text is natural Thai with English LabVIEW terms kept in English.
- The cards together must be enough to answer every exam question on that topic without the PDF. Cover every
  objective in the course guide that the CLAD can test; skip classroom logistics and exercise steps.
- Cards are in our own words. Course slides and notes live only in content/ and never leave it unencrypted.
- Questions: at least 10 per lesson. At least 6 require reasoning: predict an output, find the bug, choose the
  design that meets a requirement, order the steps. Give the diagram as text when no visual exists
  (a short numbered description or a code block). 4 plausible options, spread the correct position,
  one-to-three sentence `why` that says why the right one is right and why the tempting one is wrong.
  Never ask about the course itself. Every answer must be certain LabVIEW behaviour; if unsure, check the guide
  or leave the question out.

## App
- Vite + React + TypeScript, no server, `base: './'`, hash routing. content/ is private and git-ignored;
  `npm run lock` encrypts it into public/vault/ and src/vault.ts opens it after the login.
  Progress in localStorage (export/import as JSON). No Tailwind, one hand-written CSS file with tokens.
  Deploys to GitHub Pages from dist/. Images and PDFs are loaded with `useFile(path)`.
- No LabVIEW launching, no PDF viewer, nothing that needs the local machine.
- Screens: Home (one clear next action, today's plan up to the exam, exam-ready check, readiness per domain);
  Learn (lesson list by priority; lesson view = one card at a time with next/back and swipe, one recall question
  after every third card, then traps, then a 10-question quiz: 80% passes, missed questions return until right); Review (spaced-repetition flashcards, wrong-answer queue that a
  question leaves after 2 correct answers in a row, drill by domain); Exam (exam list; OnVUE-like runner with
  timer, flag, strike-through, question grid, review screen, confirm submit, survives reload; result with domain
  scores and wrong-answer review showing explanation, visual and the lesson card, plus a drill on the lessons that lost the most marks).
- Language toggle EN / TH for teaching text and explanations. Question stems and options stay English.
- Mobile first: 360px wide without horizontal scroll, bottom tab bar, 44px touch targets, diagrams tap to zoom.
- Look: a quiet engineering notebook. Off-white paper, near-black ink, 1px rules instead of boxes and shadows,
  IBM Plex Sans / IBM Plex Sans Thai / IBM Plex Mono via @fontsource. Colour only carries meaning, borrowed from
  LabVIEW wires: fundamentals blue, environment orange, best-practices green, hardware purple; red/green for
  wrong/right. No gradients, no glassmorphism, no emoji, no icon-in-a-circle card grids, no hero slogans,
  no marketing sentences, no badges that restate other text. Numbers and labels over paragraphs.
