@AGENTS.md

# Gym Log

- Auth: `APP_PASSWORD`, typed once in the app and sent with every `/api/gym` call (checked in `src/lib/secrets.ts`). `/api/export` takes its own read-only `EXPORT_TOKEN` instead.
- Public demo: a second Vercel project (`gym-log-demo`) builds this same repo with `DEMO_MODE=1` and its own Turso db. `IS_DEMO` (`src/lib/demo.ts`) skips the password (the layout passes it to `AuthProvider`) and shows a banner; `/api/demo/reset` (Vercel Cron in `vercel.json`, `CRON_SECRET`) reseeds it nightly from `src/lib/demo-seed.ts`. Apply schema changes to the demo db too. Deploy with `npm run deploy`, which ships both projects (the repo isn't connected to Vercel's GitHub integration).
