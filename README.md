## iameric.me

A Next.js application serving the main website and API at **iameric.me**. Part of a monorepo that also includes [iam-games](../iam-games), reverse-proxied at `iameric.me/games`.

### Tech Stack

- **Next.js 15** (App Router)
- **React 19**
- **MongoDB** with Mongoose ODM
- **Socket.IO** for real-time communication
- **NextAuth.js v5** — JWE cookie-based auth shared with iam-games
- **Hono** REST API for mobile clients
- **Tailwind CSS v4**
- **Custom Node.js server** — Next.js + Hono + Socket.IO in one process

---

## Monorepo Packages

This app owns the shared packages used by both apps:

| Package | Path | Purpose |
|---------|------|---------|
| `@iam/ui` | `packages/ui/` | Shared React components and hooks |
| `@iam/db` | `packages/db/` | Mongoose models and DB connection |
| `@iam/shared-types` | `packages/shared-types/` | Wire-format TypeScript types, rate limiter |

iam-games links to these packages via `npm link` symlinks in its `node_modules/@iam/`.

---

## API Architecture

This app has **two distinct API layers**. Understanding the routing is critical — confusing them leads to unreachable code.

### Request routing (`server.ts`)

```
Incoming request
  ├── /api/mobile/**  → Hono app (api/app.ts)        ← mobile clients
  ├── /api/socket/io  → Socket.IO server              ← WebSocket clients
  └── everything else → Next.js                       ← web browser
```

The routing decision happens in `server.ts` before Next.js processes anything:

```ts
if (req.url?.startsWith('/api/mobile/')) {
  return await honoHandler(req, res)  // Hono intercepts first
}
await handle(req, res, parsedUrl)     // Next.js handles the rest
```

**The `app/api/mobile/` directory contains dead code.** Those Next.js route handlers were superseded by the Hono API (`api/routes/mobile/`) but were never deleted. They compile and look functional but are never reached in production because Hono intercepts `/api/mobile/` first. Do not add logic there.

### API layers

| Layer | Location | Serves | Auth |
|-------|----------|--------|------|
| Hono mobile API | `api/routes/mobile/` | Mobile app | JWT (Bearer token) |
| Next.js API routes | `app/api/` | Web browser | NextAuth session cookie |
| Server actions | `app/lib/actions/` | Web browser (RSC) | NextAuth session |

### Shared code

Both API layers import from `app/lib/`:
- `app/lib/models/` — Mongoose schemas (single source of truth for DB)
- `app/lib/definitions/` — TypeScript types and Zod schemas
- `app/lib/utils/` — Shared utilities
- `app/lib/mobile/` — Serializers and helpers for mobile API responses

---

## Custom Server

`server.ts` runs Next.js, Hono, and Socket.IO on the same port (default 3000).

```bash
# Development
pnpm dev

# Production
pnpm build && pnpm start

# Next.js dev server only (no Socket.IO)
pnpm next:dev
```

---

## Configuration

Copy `.env.example` to `.env` and fill in each variable:

```bash
cp .env.example .env
```

Key variables:

| Variable | Description |
|----------|-------------|
| `MONGO_URI` | MongoDB connection string (Atlas or local) |
| `AUTH_SECRET` | 32+ char random string (also set as `NEXTAUTH_SECRET`) |
| `NEXT_PUBLIC_APP_URL` | Full public URL — used for Socket.IO CORS |

---

## Deployment

**Cannot be deployed to Vercel** — requires a custom server. Runs on a DigitalOcean droplet via PM2.

| Branch | URL |
|--------|-----|
| `main` | https://iameric.me |
| `staging` | https://staging.iameric.me |

```bash
# Production deploy
./deploy.sh

# Staging deploy
./deploy.sh --branch staging --env staging

# Force clean build
./deploy.sh --clean
```
