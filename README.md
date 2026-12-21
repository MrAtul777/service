# DomusBrief (MVP)

Private household & estate operations: Next.js (App Router) · Tailwind · PostgreSQL · Prisma.

## Setup
```bash
npm install
cp .env.example .env        # set DATABASE_URL (and LLM_API_KEY for real AI parsing)
npx prisma migrate dev --name init
npx prisma db seed          # prints the staff magic links
npm run dev
```
- Owner dashboard: http://localhost:3000/dashboard
- Staff view: `/s/<token>` (tokens printed by the seed, or use "Copy full link" on the dashboard)

## Notes
- `POST /api/onboarding/parse` `{ householdId, rawText }`: OpenAI-compatible JSON-mode extraction, zod-validated, saved in one `prisma.$transaction`. Without `LLM_API_KEY` a simple line-per-task fallback is used.
- Staff page and complete API select only that staff's own tasks, and reject unknown or `isActive=false` tokens.
- MVP gaps: the owner dashboard has no login (add auth before production); `householdId` is passed by the client.
