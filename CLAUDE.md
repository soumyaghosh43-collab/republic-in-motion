# Republic in Motion: CLAUDE.md

An animated, static timeline of important events in Indian politics from 2025 onward, hosted on **GitHub Pages**. There is no build step and no framework.

## Structure
- `index.html`: the single page (hero, stats, timeline, shifts, headlines, about, footer)
- `assets/css/style.css`: all styles. Design tokens live on `:root`. Dark theme only.
- `assets/js/main.js`: loads `data/*.json`, renders the DOM and runs the GSAP / ScrollTrigger / Flip animations
- `assets/js/particles.js`: canvas background for the hero
- `data/events.json`: **curated** events, edited by hand or by Claude after research
- `data/headlines.json`: **generated**. Never hand-edit it; it is overwritten daily.
- `scripts/fetch-headlines.mjs`: zero-dependency RSS fetcher that writes `headlines.json`
- `scripts/serve.mjs`: local static server
- `.github/workflows/refresh-headlines.yml`: daily cron (08:00 IST) that runs the fetcher and commits the result

## Commands
- Preview: `node scripts/serve.mjs` → http://localhost:8000. `fetch()` does not work over `file://`.
- Refresh headlines: `node scripts/fetch-headlines.mjs`
- Validate data: `node -e "JSON.parse(require('fs').readFileSync('data/events.json','utf8'))"`

## Conventions
- **No build tooling.** Plain ES2020+ in IIFEs. Third-party JS comes only from cdnjs (GSAP 3.12.5). Do not add npm dependencies.
- **Relative paths only** (`assets/...`, `data/...`). The site is served from `/<repo>/` on Pages.
- **Progressive enhancement.** Content must render without GSAP. Animate with `gsap.from` so the default state stays visible. Respect `prefers-reduced-motion`.
- **Untrusted data.** Headlines come from third-party feeds. Build DOM with `textContent` and pass links through `safeUrl()`. Never use `innerHTML` with feed data.
- Layout must work at 375px wide with no horizontal scroll.
- Category colours are defined in CSS (`--c-*`) and mapped in `CATEGORY_VARS` in `main.js`. A new category needs an entry in both places.

## Adding or updating events (political content rules)
1. Research with WebSearch and verify each fact against **at least one reputable source**. Prefer official sources (PIB, ECI, sci.gov.in, PRS) or established outlets.
2. Add an object to `data/events.json` → `events` with `date` (YYYY-MM-DD), `title`, `category`, `summary`, `significance` and `sources[{name,url}]`. Update the top-level `updated` field.
3. Write neutrally. Report facts, vote counts and outcomes, and attribute claims ("X alleged…"). Do not use partisan adjectives.
4. Do not invent numbers or dates. If a detail can't be verified, leave it out.

## Safety
- `.claude/` here is also a Claude Code config home that contains **credentials and history**. Only `.claude/settings.json` is tracked (see `.gitignore`). Never `git add -f` anything else under `.claude/`.
- Ask before `git commit` / `git push`. Never force-push.
