# Intelligence & OSINT Platform (React)

React 19 + TypeScript + Material UI 7 + MUI X Charts, built with Vite 6 (runs on Node 18).
All data is fictional sample data; crawls are simulated and saved in the browser's localStorage.

```bash
npm install
npm run dev        # http://localhost:5173 with hot reload
npm run build      # type-check + production build into dist/
npm run preview    # serve dist/ at http://localhost:4173
npm test           # unit + UI flow tests (vitest)
```



Open the app through `npm run dev` or `npm run preview`. Opening `dist/index.html` directly from the file
system does not work: browsers block module scripts on `file://`.

The sign-in screen is skipped during development: set `SKIP_LOGIN` to `false` in `src/state/reducer.ts`
to show it again (demo MFA code `123456`).

## Where things live

- `src/state/` – app state (`useReducer` + context), the shared 1-second clock for live crawl progress
- `src/lib/osint.ts` – search matching, crawl progress, storage, CSV export (pure functions, tested)
- `src/pages/` – one lazily loaded file per page; `src/dialogs/` – all dialogs
- `src/theme.tsx` – Blueprint-based dark/light palette, IBM Plex type, Carbon motion timings
- `src/lib/results.ts` – simulated crawl results (profile, posts, comments, activity), generated from the job ID so they never change
- `src/data/caseResults.ts` – results for the completed seed investigations (findings, entities, links, identity matching, evidence)

## Results pages

- **Crawl results** (`/archive/:platform/:jobId`): open a completed Facebook, Instagram, X or TikTok job in Entity Archive and
  choose *View crawl results*. Three views: profile analysis (group analysis for Facebook groups), post/video/tweet analysis,
  and individual item details with comments. One shared page; per-platform wording and metrics live in `SPECS`.
- **Investigation results** (`/hub/case/:caseId`): click a *Completed* case in the Intelligence Hub. Overview (assessment,
  graded findings, collection volume, timeline, gaps), link analysis chart, cross-platform identity resolution and an
  evidence log. Cases that are still open keep the case information dialog.
