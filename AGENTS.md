# AGENTS.md

## Learned User Preferences

- Prefers concise fixes followed by a brief "why it happened" explanation; avoid long preambles.
- Verify every non-trivial fix with a typecheck (e.g. `bunx tsc --noEmit -p <tsconfig>`) before claiming it's done.
- Do not fix pre-existing lint errors unless explicitly asked (e.g. untyped `FeatureCard` / `PricingCard` props on the landing page).
- Uses Bun for install and run (`bun install`, `bun run index.ts`); do not switch to npm / pnpm.
- On Windows (Git Bash), kill ports with `netstat -ano | findstr :<port>` then `taskkill //PID <pid> //F` (double-slash for flags).
- When user says "control z" / "revert" after an edit, fully undo the last change rather than patching on top.
- For the Ask AI button, user settled on a professional dark-slate pill with the gradient `AskIcon`; avoid pink / playful variants.
- When diagnosing "nothing happening" / runtime errors, inspect the terminals folder logs (`C:\Users\anand\.cursor\projects\c-Users-anand-A-dev-dpin-uptime-app\terminals\*.txt`) before guessing.

## Learned Workspace Facts

- Turborepo monorepo with Bun workspaces at `c:\Users\anand\A\dev\dpin-uptime-app`. Apps: `api`, `hub`, `validator`, `frontend`. Packages: `db`, `common`.
- Internal workspace deps must use `"workspace:*"` (not `"*"`) — e.g. `"db": "workspace:*"` in `apps/api/package.json`. Using `"*"` pulls the public npm `db` package and breaks `import { prismaClient } from "db/client"`.
- Each app loads its own `.env`; `DATABASE_URL` must be set in `apps/api/.env`, `apps/hub/.env`, etc. — `packages/db/.env` is not auto-loaded by consumers.
- Ports: API Express on `8080`, Hub WebSocket on `8081`. Frontend reads the API via `apps/frontend/config.ts` with `NEXT_PUBLIC_API_BACKEND_URL` override and a dynamic browser-host fallback.
- API auth middleware must accept both `Authorization: Bearer <jwt>` and a raw JWT; wrap `jwt.verify` in try/catch and return 401 on failure.
- Clerk requires `apps/frontend/middleware.ts` exporting `clerkMiddleware` + `createRouteMatcher`. Protected routes: `/dashboard(.*)`, `/ask(.*)`, `/api/ai/(.*)`. Middleware changes need a dev-server restart (HMR does not pick them up).
- AI chat uses Groq via `@ai-sdk/groq` (default model `llama-3.3-70b-versatile`, override with `GROQ_MODEL`). AI SDK v6 specifics: `convertToModelMessages` is async (must `await`), tools use `inputSchema`, the client uses `useChat` with `transport: new DefaultChatTransport({ api: "/api/ai/chat" })`.
- Validator `PRIVATE_KEY` in `apps/validator/.env` is a JSON byte array; it must be quoted with single quotes, not backticks.
- Validator signup must send `publicKey` as a base58 string (`keypair.publicKey.toBase58()`) and sign the same string — hub verifies the signature against that exact string.
- Hub validation cycle runs every 60 seconds. Shorter intervals (e.g. 10s) cause red/green UI flicker that the user dislikes.
- Branding is intentionally inconsistent and not yet reconciled: `Appbar.tsx` shows "DPin Uptime", landing `page.tsx` uses "UptimeGuard", dashboard header uses "Uptime Monitor".
- Frontend stack: Next.js 15 + React 19 + Tailwind v4 + Clerk, layout forces dark mode. Custom `AskIcon` SVG lives at `apps/frontend/components/AskIcon.tsx`.
