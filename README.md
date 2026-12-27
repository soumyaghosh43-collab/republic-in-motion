# Republic in Motion

An animated, sourced timeline of the most important events in Indian politics from 2025 to 2026, with political headlines refreshed every morning.

- Scroll-driven timeline built with GSAP, ScrollTrigger and Flip, with category filters and search
- Canvas hero background inspired by the Ashoka Chakra
- Headlines refreshed daily by a GitHub Action from public RSS feeds (no API keys)
- Static site with no build step, ready for GitHub Pages

## Run locally
```bash
node scripts/serve.mjs        # http://localhost:8000
node scripts/fetch-headlines.mjs   # refresh data/headlines.json
```

## Deploy to GitHub Pages
1. Create a GitHub repository and push this folder to `main`.
2. Open **Settings → Pages**, set **Source** to "Deploy from a branch", then choose `main` and `/ (root)`.
3. Open **Settings → Actions → General**, find **Workflow permissions** and select "Read and write permissions". The headline job needs this to commit.
4. Optionally run **Actions → Refresh headlines → Run workflow** once.

## Customise
- Put your name, bio and links in the `#about` section of `index.html`.
- Add events in `data/events.json`. See `CLAUDE.md` for the sourcing rules.

## Disclaimer
Events are compiled from public reporting, and each one links to its sources. Headlines belong to their publishers. This project is non-partisan.
