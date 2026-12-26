# QuickOps Queue

Simple request triage and assignment app built with Next.js, TypeScript, Tailwind CSS, Zod, and a local JSON file store.

![QuickOps Queue](./public/Before_Dashboard.png)
- After Run assignment
![QuickOps Queue](./public/After_Dashboard.png)

## Setup & Run

Requires Node.js 20+.

```bash
npm install
npm run dev
```

Open <http://localhost:3000>.
- On first run, `data/store.json` is created automatically from `data/seed.json`.
- Delete `data/store.json` and refresh to reset.

## Commands

```bash
npm test
npm run typecheck
npm run build
npm start
```

## API Routes

- `GET /api/agents` — List agents and their remaining capacity.
- `GET /api/requests` — List sorted requests (supports `?priority=1|2|3` and `?status=assigned|unassigned`).
- `POST /api/requests` — Create a request (`title`, `priority`, `skill`, `effortPoints`). Returns `201` or `400`.
- `POST /api/assign` — Assign unassigned requests using the rules below. Never changes existing assignments.

## Design Notes

- **Data:** Saved in a local file (`data/store.json`) with `agents` and `requests`. Remaining capacity is calculated from assigned requests so it stays accurate.
- **Rules:** Subtract assigned effort first, sort unassigned requests by priority → created time → ID, record `no_matching_skill` or `no_capacity` when needed, and pick the agent with the most points left (tie-break by lowest ID). Existing assignments never change.
- **Assumptions:** New request IDs continue sequentially (`R110`, `R111`, ...). Tests use a separate temp file via `QUICKOPS_STORE_PATH`.
- **With more time:** Switch from a JSON file to SQLite or Postgres for transactions and concurrent writes.

## Notes

- **Time spent:** ~4.5 hours
- **Incomplete items:** None
