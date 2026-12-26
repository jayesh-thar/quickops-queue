# QuickOps Queue

Simple request triage and assignment app built with Next.js, TypeScript, Tailwind CSS, Zod, and a local JSON file store.

## Setup & Run

Requires Node.js 20+.

```bash
npm install
npm run dev
```

Open <http://localhost:3000>. On first run, `data/store.json` is created automatically from `data/seed.json`. Delete `data/store.json` and refresh to reset.

## Commands

```bash
npm test           # Run Vitest tests
npm run typecheck  # TypeScript check
npm run build      # Production build
npm start          # Run production build
```

## API Routes

- `GET /api/agents` — List agents with `usedPoints` and `remainingPoints`.
- `GET /api/requests` — List sorted requests (optional `?priority=1|2|3&status=assigned|unassigned`).
- `POST /api/requests` — Validate and add a new unassigned request (`title` 3–120 chars, `priority` 1–3, `skill` `api|ui|data|security`, `effortPoints` 1–5). Generates `id` and UTC `createdAt` on the server. Returns `201` or `400`.
- `POST /api/assign` — Assign unassigned requests deterministically and return `{ summary, agents, requests }`. Existing assignments are never changed.

## Design Notes

- **Data model:** Stored in `data/store.json` (`agents` and `requests`). Agent remaining capacity is calculated from assigned requests so it stays in sync. Saves write to a `.tmp` file first, then rename over `store.json`.
- **Algorithm:** Subtract already-assigned effort from each agent's capacity. Sort unassigned requests by `priority` ASC, `createdAt` ASC, then `id` ASC. Set `no_matching_skill` if no agent has the skill, or `no_capacity` if none have enough remaining capacity. Otherwise pick the eligible agent with the most capacity left after assignment (tie-break by lowest agent `id`).
- **Assumptions:** New IDs continue sequentially (`R110`, `R111`, ...). Re-running assignment without new requests leaves state unchanged (`assignedCount: 0`). Tests override the file path via `QUICKOPS_STORE_PATH`.
- **Improvement with more time:** Replace the JSON file with SQLite or Postgres for proper transactions, constraints, and concurrent writes.

## Notes

- **Time spent:** ~3.5 hours *(update if different)*
- **Incomplete items:** None
- **Screenshot:** `screenshot.png` *(update filename)*
