# Test report — v1.1

- Node 24: node --test test-v11.mjs — 4/4 PASS: legacy metadata, scoring, safe links, progress, history.
- TypeScript --noEmit and Vite production build — PASS on temporary copy using locally available fallback dependencies (TypeScript 5.8.3, Vite 6.4.5, React 19.3.1, Tailwind plugin 4.3.3, Supabase 2.118.0). Project dependency versions were not changed.
- Browser smoke test in DEMO preview: four templates and scores 92.5/18; open project; create note; start and end focus; record result, blocker and next action; rest timer; refresh retains note and last-session data; desktop workspace visually inspected.
- Exact npm ci blocked by missing cached packages and network permission. The exact locked-version build, full acceptance.py desktop/mobile, original PGlite suite and hosted Supabase Auth/RLS still require verification. The original database schema and policies are unchanged.
- User must explicitly save notes. Marketing data is manual; recurring-task automation, Calendar and Windows tracker remain future phases.
- No commit, push, production deployment, billing or production-data changes performed.
