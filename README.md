# Portfolio

Parth Aggarwal's portfolio - **https://parth8.github.io/portfolio/**

Three ways to read one career, all from one file (`data/career.json`):

| Mode | URL | What it is |
| --- | --- | --- |
| 01 Portfolio | `/` | Every visit opens on **the door**: "How do you want to meet me?" with three tilted cards (portfolio, tailored to you, ask your AI). Picking the portfolio lifts the door like a shutter and the hero animates in. Keys 1/2/3, Escape or a scroll also work; any link with a `#hash` (and the mode switch on the other pages) skips it. Then the portfolio as eight pages that turn: patch cables, four case studies, a career timeline, an ask-anything page, a Built stage and a proof-of-work receipt. |
| 02 For you | `/for/` | A fit machine. Pick who's asking (recruiter, hiring manager, engineer, founder) or paste a job description, and a scoreboard answers: split-flap fit score, a rubber-stamp verdict, the 300-850 dial, and folder tabs for the evidence (each requirement a 10-block meter you open to see the quoted lines and the maths), the gaps, questions to ask him, and how it's scored. Runs in the browser; a pasted JD never leaves it. Share links carry requirement ids, not JD text. |
| 03 MCP | `/mcp/` | The career as a Model Context Protocol server, so a recruiter's AI can interview it (`fit_for`, `prove_claim`, `search_evidence`, ...). The page is one interview room: a real session replays until you ask something, then plain words are routed to the right tool (a claim goes to `prove_claim`, a job post to `fit_for`, a topic to `search_evidence`) and the answer your AI would read comes back on paper with a stamp, plus the raw JSON-RPC behind a `</>` toggle. Below it: plug it in (copy the URL, pick your app, ask away) and the seven tools as cartridges you can try. Deploy notes: [server/README.md](server/README.md). |

Plain HTML, CSS and native ES modules. No framework and no build step for the site: GitHub Pages serves the files as they are.

## Evidence and confidence

Every answer the site or the MCP server gives rests on Parth's own record in `data/career.json` (resume, profile,
portfolio). Much of that work is internal to employers, so nothing is checked against the web; instead every output
quotes the exact lines it rests on and shows how it got from those lines to the number.

For each requirement (from a job description or a reader persona), `js/career-engine.js` scores a **confidence** from 0 to 1:

- Each quoted line is weighed on what you can see in it: relevance (uses your words 1.0, linked by his record 0.7) ×
  ownership (owned or led 1.0, else 0.85) × specificity (carries a number 1.0, else 0.85) × recency (a year 1.0,
  three 0.9, older 0.75) × setting (day job 1.0, side project 0.85).
- Lines from the same product (a case study, or the role that ran it) or side project count once; a role that ran
  two products counts as two places. Places combine like independent examples:
  `confidence = 1 - Π(1 - 0.75 × place)`, so one strong place reaches 0.75 and "Strong" (0.85+) needs two.
- Parth's self-assessment in `competencies[].strength` can only cap a score (gap 0.15, adjacent 0.45, working 0.70).
- Fit = sum(weight × confidence) ÷ (sum of weights + zero-evidence weight) × 100. The extra weight is 0.6 for each
  unmapped line and each line that names something his record never mentions, 1 for a failed hard check (0.4 for a
  preferred check or a years shortfall under a year). Whenever that puts the score below the plain weighted average, a
  `Score arithmetic:` note says so with the numbers, and `score_math` lists every term. A must-have with no evidence
  caps the fit at 44; every cap is named in `notes`, and the lowest one wins.
- Every requirement line of a job description gets a row: mapped to a competency with its confidence, or **unmapped**
  (nothing on record), which counts as zero, so a description that is mostly unmapped scores low. Hard requirements
  (years, degrees, licences, managing PMs, work authorisation) are explicit pass/fail checks that cap the score, and a
  role outside product, program and client-facing technical work is capped at 35 with a plain `family` note.
- Years: tenure is counted in whole months from the first role's start (Feb 2021) to the record's `updated` month
  (5 years 9 months). An ask for fintech, payments, cards or banking is compared with fintech tenure (Zeta and
  Backbase, from May 2022: 4 years 6 months); any other ask with total tenure. The check says which one it used, and
  there is no tolerance: 4 years 6 months does not meet 5+.
- `prove_claim` splits a claim into names, numbers with units, dates and absolute words (never, every, all) and calls it
  supported only when one line or typed fact states all of them (paraphrases count: stems, a small synonym list, number words, "from A to B" order and direction words are normalised, and a reworded line passes only when every name, figure and date is present together and the remaining words overlap); a name the record never mentions is `not_found`, a
  different name, number, place or date is `differs`. `search_evidence` indexes every line and typed fact (education,
  location, visa, awards, certifications, employers with dates) and returns nothing when a distinctive word is absent.
- `node tests/golden-report.mjs` scores the engine on `tests/golden/` (claims with near-miss twins, 80 true paraphrases,
  search, jobs), 60 held-out claims, and a seeded mutation fuzz (about 5,000 false variants of every supported claim,
  none may be confirmed), and writes `data/accuracy.json`. Employment claims are decided from the typed employment
  facts only, and wants, needs and plans are never evidenced by a line that merely shares words.

The For-you page shows each requirement's confidence, its reasons, every quoted line with its weights, and the maths;
`fit_for` returns the same to an AI. Tests check that every quoted line really is on the record.

## Layout

```
index.html            mode 01: the door, then every section in reading order
for/index.html        mode 02: "Tailored to you"
mcp/index.html        mode 03: "Parth, as an MCP server"
data/career.json      the single source of truth: profile, cases, roles, projects, 27 competencies with
                      evidence refs and honest notes (gaps included). Edit this, then run the build below.
llms.txt              a plain summary for AI readers (generated)

css/base.css          tokens, reset, grain, cursor, top nav + mode switch, focus, footer, reduced motion
css/sections.css      portfolio pages: hello, impact, work, journey, recognition, thinking, say hi
css/projects.css      each project's type and looping SVG animation
css/built.css         the Built page: the names, the stage, the phone reel
css/ask.css           the Ask page: the question, its cable, the quoted answers, the toolkit lines
css/patch.css         the patch cables
css/receipt.css       the proof-of-work receipt (portfolio only)
css/door.css          the door: the choice every visit opens on
css/flip.css          the portfolio as pages that turn like Flipboard, the fold line and the pager
css/games.css         the four case-study games ("Run it yourself")
css/arcade.css        the language modes 02 and 03 share: ink-bordered panels with hard shadows, buttons that press
                      in, chips, stickers, stamps, split-flap digits, block meters, folder tabs, confetti (light + dark)
css/for.css           mode 02: who's asking, the JD sheet, the scoreboard and dial, the evidence tabs
css/mcp.css           mode 03: the interview room, plug-it-in steps, tool cartridges, stamps

js/main.js            portfolio: starts each part; case tabs, numbers, journey, marquee
js/ask.js             portfolio: Ask. Searches the record and quotes it; a pasted job is scored, then handed to /for/
js/built.js           portfolio: Built. Tabs, reel, stories, #p-name addresses
js/patch.js           portfolio: the patch cables (js/cord.js is the rope physics)
js/receipt.js         portfolio: the receipt
js/door.js            portfolio: the door (choose, lift, keys, scroll, back-button restore)
js/flip.js            portfolio: groups the sections into pages; wheel, swipe or keys at the end of a page turn it.
                      Add ?scroll to the address for the old single long page.
js/games.js           portfolio: one short game per case study, loaded when someone presses "Run it yourself"
js/cursor.js          the custom cursor, shared by all three pages (mouse/trackpad only)
js/career-engine.js   pure functions over career.json: profile, search, claim checking, fit scoring
js/mcp-core.js        the MCP protocol (both eras), tools, resources and prompts; used by the console and the Worker
js/for.js             mode 02 page logic
js/mcp-page.js        mode 03 page logic
js/config.js          MCP_ENDPOINT: empty until the Worker is deployed

server/worker.js      the Cloudflare Worker (generated; see server/README.md)
tools/build-worker.mjs   builds server/worker.js and llms.txt from the sources
tools/worker-shell.js    the Worker's HTTP wrapper: routing, CORS, Origin, rate limit, data loading
tests/                node --test tests/*.test.mjs (protocol, engine, and a stale-build check)
assets/               favicon, share image (og.png), the polaroid
```

## Updating the record

1. Edit `data/career.json`. Every competency's `evidence` must point at a real `case:`, `role:` or `project:`
   id, and a weak area should say so in `note` (the tests check the refs).
2. `node tools/build-worker.mjs` to regenerate `server/worker.js` and `llms.txt`.
3. `node --test tests/*.test.mjs`.
4. Push. The live Worker picks up the new record within 10 minutes; redeploy it only if engine or protocol code changed.

## Portfolio pages

Hello → Impact → Work (case tabs) → Journey (+ recognition) → Ask → Built → Thinking (essays + beliefs) → Say hi.
Their names and order live in `PAGES` in `js/flip.js`.

## Two ideas that keep people from missing things

- **Pages that turn.** Push past the end of a page (wheel, swipe or keys) and it folds over to the next; the nav,
  the pager and every `#address` go straight to one. `?scroll` gives the single long page.
- **Proof-of-work receipt.** Any element with an `id` and `data-r="GROUP|label|value"` is a receipt line. It prints
  as the visitor gets there; open it from the nav (the page foot on a phone) to read, jump, print the rest or tear
  it off as a PNG. Progress is remembered per browser (localStorage). Groups: IMPACT, CASES, BUILT, JOURNEY, EXTRAS.

## Adding a project to Built

1. Add a tab to `#builtList` in `index.html`: `<button type="button" role="tab" data-p="NAME" aria-controls="p-NAME">`.
2. Copy an `<article class="project" id="p-NAME" data-project="NAME">` block inside `#builtStage`, in the same order.
   Keep `.project-line`, two `.pr-stat`s, `.project-more` wrapping the story and stack, and the `.project-toggle`
   button with `aria-controls="more-NAME"`.
3. Draw its art as an inline SVG in `.pr-art` (viewBox `0 0 320 150`, ~7 s loop) and add its keyframes to
   `css/projects.css`, plus a still frame in the `prefers-reduced-motion` block.
4. Give it a receipt line: `data-r="BUILT|Name|short value"` on the article.
5. Update the project count on the door if it changed.

## Run locally

```
python3 -m http.server 8765    # then open http://localhost:8765, /for/ and /mcp/
node --test tests/*.test.mjs
```
