# Finaltake

**A production workspace for YouTube creators and editors.**

Finaltake replaces the scattered mess of Drive links, Telegram uploads, and timestamped WhatsApp feedback with one focused workspace for creators and their editors — from raw footage delivery to a published YouTube video.

Built for teams that ship on a schedule. Creators get a five-day trial, then buy Creator access in one-month increments with Solana payments.

[![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)](https://nextjs.org)
[![React](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Prisma](https://img.shields.io/badge/Prisma-6-2D3748?logo=prisma&logoColor=white)](https://www.prisma.io)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![Docker](https://img.shields.io/badge/Docker-ready-2496ED?logo=docker&logoColor=white)](https://www.docker.com)

---

## The problem

A typical YouTube video moves through at least five tools before it goes live:

1. The creator drops raw footage in Google Drive.
2. The editor downloads it, edits it, and uploads a draft somewhere else.
3. Feedback arrives as a wall of messages with no timestamps.
4. Revisions get lost between versions.
5. The final file is manually uploaded to YouTube.

Every handoff leaks time, context, and files.

Finaltake collapses that workflow into a single project with a clear owner, a clear editor, a visible status, and an auditable path to publishing.

---

## What it does

### For creators

- Create projects with a brief, deadline, and delivery status.
- Upload raw footage directly to private object storage.
- Create a shareable, single-use link for an editor to sign up or sign in and join a project.
- Review the edited cut, leave timestamped comments, and request revisions.
- Approve a project and publish it to YouTube without leaving the workspace.
- Track every project from `DRAFT` to `PUBLISHED`.
- Manage Creator access with a manual $5 Solana payment on devnet or mainnet.

### For editors

- See only the projects assigned to you.
- Upload edited cuts and thumbnails against the right project.
- Work through revision requests with the last 12 hours of chat context.
- Hand off a review-ready cut in one step.

### Under the hood

- Role-based access control for creators (`YOUTUBER`) and editors (`EDITOR`).
- Server-authoritative upload sessions with idempotent confirmation.
- Direct-to-storage uploads — video bytes never pass through the app server.
- Private buckets with short-lived presigned downloads.
- Redis-backed sessions, caching, and rate limiting.
- Google OAuth for sign-in and YouTube upload authorization; email and password sign-in is disabled.

---

## Architecture

```mermaid
flowchart LR
    subgraph Client
        B[Browser]
    end

    subgraph App["Next.js 16 (App Router)"]
        UI[Marketing + Project UI]
        API[Route Handlers]
        AUTH[Better Auth]
    end

    subgraph Data
        PG[(PostgreSQL)]
        RD[(Redis)]
    end

    subgraph Cloud
        NS[(Neon Object Storage)]
        YT[YouTube Data API]
        CG[CoinGecko API]
        JP[Jupiter API]
        SOL[Solana RPC]
    end

    B -->|HTTPS| UI
    UI -->|TanStack Query| API
    B -->|Presigned PUT| NS
    API --> AUTH
    AUTH --> PG
    AUTH --> RD
    API --> PG
    API --> RD
    API -->|Presign / verify| NS
    API -->|Upload video| YT
    API -->|SOL price and token markets| CG
    API -->|Token discovery and swap build| JP
    API -->|Verify finalized payments| SOL
    B -->|Wallet-signed payment| SOL
```

### Upload pipeline

Video traffic is deliberately kept off the application server.

```text
Browser                    Finaltake API                 Neon Storage
   │                            │                             │
   ├─ POST /api/upload/request ─▶                             │
   │                            ├─ authorize project + role   │
   │                            ├─ create UploadSession in Postgres
   │                            ├─ generate object key        │
   │◀─ presigned PUT (15 min) ──┤                             │
   │                            │                             │
   ├─ PUT video bytes ───────────────────────────────────────▶│
   │                            │                             │
   ├─ POST /api/upload/confirm ▶                             │
   │                            ├─ verify object metadata ───▶│
   │                            ├─ create Video in Postgres   │
   │                            ├─ advance project status     │
   │◀──────────── Video JSON ───┤                             │
```

Key guarantees:

- Object keys are generated server-side and bound to the project and upload type.
- Confirmation re-checks ownership, session expiry, file size, content type, and object metadata.
- Confirmation is idempotent; duplicate requests return the existing record.
- Upload sessions expire after 24 hours and can be cancelled.
- Orphaned or untrusted objects are deleted on failed verification.

---

## Creator billing and payments

Creator access starts with a **five-day trial**. After that, each confirmed **$5 payment adds one calendar month**. Payments are started by the creator; there is no automatic charge or recurring subscription. A creator can renew during the final seven days of paid access. Editors work in projects whose creator still has access.

The checkout at `/billing` offers three paths:

| Network        | Payment asset      | What happens                                                                                                    |
| -------------- | ------------------ | --------------------------------------------------------------------------------------------------------------- |
| Solana devnet  | Native SOL         | The connected wallet sends the quoted SOL amount. This is a test-network payment; devnet SOL has no cash value. |
| Solana mainnet | Native SOL         | The wallet reviews and signs a simulated SOL transfer to the configured recipient.                              |
| Solana mainnet | Eligible SPL token | Jupiter swaps the token to SOL and the same transaction transfers the quoted SOL amount to the recipient.       |

All three paths settle in **SOL**. The server creates a `PaymentIntent` for the configured recipient with the network, exact lamport amount, a unique Solana Pay reference, and a 15-minute expiry. Access changes only after the server finds and verifies a **finalized** transaction on the intended network. A signature or wallet success message alone does not grant access.

```mermaid
sequenceDiagram
    actor Creator
    participant App as Finaltake
    participant CG as CoinGecko
    participant JP as Jupiter
    participant Wallet
    participant Chain as Solana
    Creator->>App: Choose network and payment asset
    App->>CG: Fetch fresh SOL/USD quote
    CG-->>App: Price
    App-->>Creator: $5 amount in SOL, recipient, expiry
    opt Mainnet wallet token
        App->>CG: Read token price and pool data
        App->>JP: Read token metadata and build token-to-SOL swap
        JP-->>App: Swap instructions
        App->>Chain: Simulate swap plus SOL transfer
    end
    Creator->>Wallet: Review and sign payment
    alt Native SOL
        Wallet->>Chain: Submit transaction
    else Mainnet wallet token
        Wallet-->>App: Signed transaction
        App->>Chain: Submit checked transaction
    end
    App->>Chain: Verify finalized transfer and reference
    Chain-->>App: Finalized transaction details
    App-->>Creator: Extend Creator access by one month
```

### What each service does

**CoinGecko sets the dollar value and helps assess tokens.** The server calls CoinGecko's SOL/USD price endpoint when creating an intent. It rejects missing, invalid, or more than five-minute-old prices, calculates `$5 / SOL price`, rounds **up** to whole lamports, and holds that amount in the intent for 15 minutes. For mainnet token checkout, CoinGecko also supplies token prices, liquidity, trading volume, recent trades, and pool price movement. The API key stays on the server.

**Solana carries and proves the payment.** The browser connects through Solana Wallet Adapter. Native SOL checkout uses Solana Pay's transfer builder; each payment includes a unique reference account so the server can find the right transaction. Mainnet native checkout simulates the transfer and checks the estimated fee and balance before the wallet signs. The server checks finality, network, recipient, payer where required, exact lamports, reference, transaction time, and recipient balance increase before recording payment. The `PaymentIntent` stores the signature and access end date; unique database constraints and a transaction keep confirmation idempotent.

**Jupiter makes wallet-token checkout possible.** On mainnet, Finaltake reads the wallet's SPL Token and Token-2022 balances, combines CoinGecko market data with Jupiter token metadata, and shows why a token is or is not eligible. Eligibility checks include liquidity, 24-hour volume and movement, recent trading, Jupiter organic score, authority and holder concentration for unverified tokens, sufficient token value, and SOL for fees. For an eligible token, Jupiter Swap V2 builds a token-to-wrapped-SOL route. Finaltake checks the quoted input, output, slippage, price impact, expected SOL output, and signers, then appends the SOL payment transfer to a **single versioned transaction**. The server simulates it, stores a hash of the message, and gives the unsigned transaction to the wallet. After signing, the server checks the message hash and fee payer, simulates the signed transaction, and submits it. The resulting SOL transfer still needs finalized on-chain verification before access is granted.

The current token screen requires at least **$25,000 liquidity**, **$5,000 volume in 24 hours**, a trade within the past hour, a **Jupiter organic score of at least 40**, and token balance worth at least **$5.15**. It also requires **0.003 SOL** for network fees and account rent. A built route is rejected if its price impact exceeds **2%** or slippage exceeds **1%**.

The token swap quote lasts about **45 seconds**; the parent payment intent lasts **15 minutes**. If a submission is uncertain, the checkout checks payment status before asking the creator to try again. Previously issued devnet USDC and dUSDT intents can still be confirmed until their original expiry; new devnet intents use native SOL.

---

## Tech stack

| Layer          | Technology                               | Purpose                                           |
| -------------- | ---------------------------------------- | ------------------------------------------------- |
| Framework      | Next.js 16 (App Router, React Compiler)  | Server rendering and route handlers               |
| UI             | React 19, Tailwind CSS 4, ui-sdk, Lucide | Responsive product interface                      |
| Language       | TypeScript 5.9                           | End-to-end type safety                            |
| Database       | PostgreSQL 16 + Prisma 6                 | Relational source of truth                        |
| Auth           | Better Auth                              | Google OAuth and session management               |
| Cache & limits | Upstash Redis + Ratelimit                | Session storage, project cache, throttling        |
| Storage        | Neon S3-compatible Object Storage        | Private `assets` bucket for videos and thumbnails |
| Publishing     | YouTube Data API v3                      | Direct upload of the approved cut                 |
| Billing        | Solana Pay, Solana Wallet Adapter        | Wallet checkout and payment references            |
| Pricing        | CoinGecko                                | SOL/USD quotes and token market data              |
| Token swaps    | Jupiter Swap V2                          | Mainnet token-to-SOL transaction instructions     |
| Client state   | TanStack Query + Zustand                 | Server cache and local UI state                   |
| Validation     | Zod                                      | API input contracts                               |
| Tooling        | pnpm 9, Docker                           | Builds and container deployment                   |

---

## Repository layout

```text
finaltake/
├── app/                            # Next.js App Router pages and API routes
├── components/                     # Landing, projects, chat, video, UI
├── hooks/                          # Projects, chat, uploads
├── lib/                            # Auth, billing, database, storage, YouTube
├── prisma/                         # Schema and migrations
├── public/                         # Static assets
├── test/                           # Node and Vitest suites
├── docker/entrypoint.sh            # Wait for DB, migrate, start server
├── docker-compose.yml              # Local full-stack environment
└── Dockerfile                      # Multi-stage production image
```

---

## Getting started

### Prerequisites

- **Node.js 20+** (Next.js 16 requirement; the Docker image uses Node 20)
- **pnpm 9** (`corepack enable && corepack prepare pnpm@9.0.0 --activate`)
- **PostgreSQL 16** (or Docker)
- **Redis** with a connection URL for WebSocket pub/sub (or Docker)
- A **Neon** project with object storage enabled
- A **Google Cloud OAuth client** with the YouTube Data API v3 enabled
- A **CoinGecko Demo API key** for SOL quotes and token market data
- A **Solana devnet RPC endpoint** from Alchemy and a payment recipient wallet
- A **Solana mainnet RPC endpoint** and **Jupiter API key** for mainnet token checkout

### 1. Clone and install

```bash
git clone https://github.com/0xsushanta/finaltake-superteam.git
cd finaltake-superteam
pnpm install
```

### 2. Start local infrastructure

The fastest path is Docker for Postgres, Redis, and the Upstash-compatible REST proxy:

```bash
docker compose up -d postgres redis srh
```

Published ports:

| Service               | Port   |
| --------------------- | ------ |
| Next.js               | `3000` |
| PostgreSQL            | `5432` |
| Redis                 | `6379` |
| Serverless Redis HTTP | `8079` |

### 3. Configure environment variables

Create `.env` using `.env.example` as a reference. Prisma CLI reads `.env` through
`prisma.config.ts`, and the app server reads it as well:

```dotenv
# Database
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/publisher

# Better Auth and site URL
BETTER_AUTH_SECRET=replace-with-openssl-rand-base64-32
BETTER_AUTH_URL=http://localhost:3000
NEXT_PUBLIC_BETTER_AUTH_URL=http://localhost:3000
NEXT_PUBLIC_SITE_URL=http://localhost:3000

# Google OAuth
GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-client-secret

# Neon S3-compatible Object Storage (private assets bucket)
AWS_ENDPOINT_URL_S3=https://your-branch.storage.region.aws.neon.tech
AWS_ACCESS_KEY_ID=your-storage-access-key-id
AWS_SECRET_ACCESS_KEY=your-storage-secret-access-key
AWS_REGION=us-east-2

# Redis REST (sessions and rate limiting)
UPSTASH_REDIS_REST_URL=http://localhost:8079
UPSTASH_REDIS_REST_TOKEN=local-token

# Redis pub/sub (chat WebSockets, using the redis Node client)
REDIS_URL=redis://localhost:6379

# Solana payments (server-side RPC and recipient)
SOLANA_DEVNET_RPC_URL=https://solana-devnet.g.alchemy.com/v2/your-api-key
SOLANA_MAINNET_RPC_URL=https://solana-mainnet.g.alchemy.com/v2/your-api-key
SOLANA_PAYMENT_RECIPIENT=your-public-solana-wallet-address

# Pricing and mainnet token swaps (server-side keys)
COINGECKO_API_KEY=your-coingecko-demo-api-key
JUPITER_API_KEY=your-jupiter-api-key
```

Register this authorized redirect URI in Google Cloud:

```text
http://localhost:3000/api/auth/callback/google
```

Create one **private** `assets` bucket in the Neon branch. For browser uploads,
allow your app origin, PUT and GET, and the Content-Type header in its CORS
configuration.

### 4. Prepare the database

```bash
pnpm exec prisma migrate deploy
pnpm exec prisma generate
```

For schema changes during development, use `prisma migrate dev` instead of `deploy`.

### 5. Run the app

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Environment reference

| Variable                      | Required           | Scope           | Description                                                                                            |
| ----------------------------- | ------------------ | --------------- | ------------------------------------------------------------------------------------------------------ |
| `DATABASE_URL`                | Yes                | Server / Prisma | PostgreSQL connection string                                                                           |
| `BETTER_AUTH_SECRET`          | Yes                | Server          | Session signing secret, at least 32 characters                                                         |
| `BETTER_AUTH_URL`             | Yes                | Server          | Canonical app URL                                                                                      |
| `NEXT_PUBLIC_BETTER_AUTH_URL` | Yes                | Client          | Public auth base URL                                                                                   |
| `NEXT_PUBLIC_SITE_URL`        | Yes                | Client          | Public site URL                                                                                        |
| `GOOGLE_CLIENT_ID`            | Yes                | Server          | Google OAuth client ID                                                                                 |
| `GOOGLE_CLIENT_SECRET`        | Yes                | Server          | Google OAuth client secret                                                                             |
| `AWS_ENDPOINT_URL_S3`         | Yes                | Server          | Neon branch S3-compatible endpoint                                                                     |
| `AWS_ACCESS_KEY_ID`           | Yes                | Server          | Branch storage access key ID                                                                           |
| `AWS_SECRET_ACCESS_KEY`       | Yes                | Server          | Branch storage secret access key                                                                       |
| `AWS_REGION`                  | Yes                | Server          | Neon storage region                                                                                    |
| `REDIS_URL`                   | No                 | Server          | Direct Redis URL for chat pub/sub; derived from Upstash settings if omitted                            |
| `UPSTASH_REDIS_REST_URL`      | Yes                | Server          | Redis REST endpoint for sessions/rate limits                                                           |
| `UPSTASH_REDIS_REST_TOKEN`    | Yes                | Server          | Redis REST token                                                                                       |
| `SOLANA_DEVNET_RPC_URL`       | For devnet billing | Server          | Alchemy devnet RPC endpoint used to verify finalized payments                                          |
| `SOLANA_MAINNET_RPC_URL`      | Recommended        | Server          | Mainnet RPC for token discovery, submission, and verification; otherwise uses Solana's public endpoint |
| `SOLANA_PAYMENT_RECIPIENT`    | For billing        | Server          | Public wallet address that receives Creator payments                                                   |
| `COINGECKO_API_KEY`           | For billing        | Server          | Demo API key for fresh SOL/USD quotes and token market data                                            |
| `JUPITER_API_KEY`             | For token checkout | Server          | Jupiter token information and Swap V2 API key                                                          |
| `SOLANA_DEVNET_USDT_MINT`     | No                 | Server          | Optional legacy dUSDT mint setting; must match the app's supported devnet mint                         |

`NEXT_PUBLIC_*` values are inlined at build time. Rebuild the image when they change. Keep RPC URLs with API keys, `COINGECKO_API_KEY`, and `JUPITER_API_KEY` server-side. The devnet RPC URL must be an Alchemy devnet endpoint; the mainnet RPC falls back to Solana's public endpoint if omitted, but a dedicated endpoint is recommended. Apply the `PaymentIntent` migrations before using billing.

Project chat uses Redis pub/sub for live delivery across server instances. Messages
are visible for 12 hours; the running Node server removes expired database rows
every five minutes. Redis pub/sub is separate from the Redis REST connection used
for sessions and rate limits.

---

## Docker

The production image is a multi-stage build that runs the custom Next.js server as a non-root user. The server handles chat WebSocket upgrades. The entrypoint applies migrations before starting the app.

```bash
cp .env.docker.example .env.docker
# Fill in Better Auth, Google OAuth, Neon, Solana, and market API credentials

docker compose up --build
```

Compose provides:

- `postgres` with a persistent volume and health check
- `redis` with a persistent volume
- `srh` as an Upstash-compatible REST bridge
- `app`, which waits for Postgres, runs `prisma migrate deploy`, and starts the server

The app is available at [http://localhost:3000](http://localhost:3000).

> **Note:** Neon object storage is a cloud service and cannot be containerized. Video and thumbnail uploads require real Neon credentials even in Docker.

For a production host, put the app behind TLS, remove public database/Redis port mappings, and supply secrets through your platform's secret manager rather than a committed `.env` file.

---

## Available scripts

Run from the repository root:

| Command                   | Description                                        |
| ------------------------- | -------------------------------------------------- |
| `pnpm dev`                | Start Next.js with the native `ws` chat server     |
| `pnpm build`              | Build the Next.js app                              |
| `pnpm start`              | Start the production app with chat WebSockets      |
| `pnpm check-types`        | Type-check the app                                 |
| `pnpm format`             | Format TypeScript, TSX, and Markdown with Prettier |
| `pnpm test`               | Run Node and Vitest test suites                    |
| `pnpm test:ui`            | Run the Vitest suite                               |
| `pnpm exec prisma studio` | Open Prisma Studio                                 |

---

## API overview

All application routes require an authenticated session unless noted.

| Method         | Route                              | Purpose                                                                                  |
| -------------- | ---------------------------------- | ---------------------------------------------------------------------------------------- |
| `*`            | `/api/auth/[...all]`               | Better Auth handler (public)                                                             |
| `GET`          | `/api/projects`                    | List projects visible to the current role                                                |
| `POST`         | `/api/projects`                    | Create a project (creator only)                                                          |
| `GET`          | `/api/projects/:id`                | Get a project with videos, reviews, comments                                             |
| `POST`         | `/api/projects/:id/invite`         | Create a shareable editor invitation link                                                |
| `POST`         | `/api/projects/:id/review`         | Approve or request revision                                                              |
| `GET`          | `/api/projects/:id/comments`       | Page through project chat messages                                                       |
| `POST`         | `/api/projects/:id/comments`       | Add a timestamped comment                                                                |
| `POST`         | `/api/projects/:id/publish`        | Publish the approved cut to YouTube                                                      |
| `POST`         | `/api/upload/request`              | Authorize a video upload                                                                 |
| `POST`         | `/api/upload/confirm`              | Confirm and register an uploaded video                                                   |
| `POST`         | `/api/upload/cancel`               | Cancel a pending upload session                                                          |
| `POST`         | `/api/upload/thumbnail`            | Authorize a thumbnail upload                                                             |
| `POST`         | `/api/upload/thumbnail/confirm`    | Attach a confirmed thumbnail                                                             |
| `GET`          | `/api/videos/:id/download`         | Issue a short-lived download URL                                                         |
| `POST`         | `/api/invitations/:token/accept`   | Accept an editor invitation (editor only)                                                |
| `GET` / `POST` | `/api/billing/intents`             | Load or create a 15-minute SOL payment intent (creator only)                             |
| `GET`          | `/api/billing/wallet-tokens`       | Discover and assess mainnet wallet tokens (creator only)                                 |
| `POST`         | `/api/billing/intents/:id/build`   | Build a Jupiter swap plus SOL payment (creator only)                                     |
| `POST`         | `/api/billing/intents/:id/submit`  | Submit a signed mainnet token transaction (creator only)                                 |
| `POST`         | `/api/billing/intents/:id/confirm` | Verify finalized payment and extend access (creator only)                                |
| `GET`          | `/api/billing/recipient-accounts`  | Inspect legacy devnet token receiving accounts (public)                                  |
| `GET` / `POST` | `/api/billing/recipient-setup`     | Solana Pay transaction request for legacy receiving account setup (public, rate limited) |
| `WS`           | `/api/ws?projectId=:id`            | Live project chat and reconnection sync                                                  |

### Project lifecycle

```text
DRAFT ──▶ IN_PROGRESS ──▶ IN_REVIEW ──▶ APPROVED ──▶ PUBLISHING ──▶ PUBLISHED
                                  │                        │
                                  └──▶ REVISION_REQUESTED   └──▶ FAILED
```

- Creating a project starts in `DRAFT`.
- Confirming the first source video moves a draft project to `IN_PROGRESS`.
- Assigning an existing editor or accepting a new editor's invitation moves a draft to `IN_PROGRESS`.
- Confirming an `EDITED` upload moves `IN_PROGRESS` or `REVISION_REQUESTED` to `IN_REVIEW`.
- Review approval moves to `APPROVED`; a revision request moves back to `REVISION_REQUESTED`.
- Publishing is only allowed from `APPROVED` and is restricted to the project owner.

---

## Security model

- **Authentication:** Google OAuth through Better Auth with database-backed sessions, Redis secondary storage, and a five-minute signed cookie cache. Email and password sign-in is disabled.
- **Authorization:** Every project route checks that the caller is the owner or assigned editor. Creator-only actions are role-gated.
- **Billing:** Quotes and provider keys stay server-side. Mainnet token payments require eligible market data, a simulated transaction, the expected wallet signature, and finalized on-chain verification before access is extended.
- **Uploads:** Presigned URLs are scoped to short-lived sessions, generated keys, and validated content types. The client cannot choose where an object lands.
- **Downloads:** Buckets are private; downloads use five-minute presigned URLs issued after an access check.
- **Rate limits:** Sliding-window limits of 60 req/min (general), 10 req/min (uploads), 5 req/min (strict), and 5 invitations per hour per owner. Auth also has its own 20 req/min limit.
- **Input validation:** Zod schemas at every write boundary.
- **Headers:** HSTS, `X-Frame-Options: DENY`, `nosniff`, strict referrer policy, and a restrictive permissions policy.
- **Images and secrets:** Presigned URLs are never logged; storage errors are logged as coarse codes only.
- **File limits:** 5 GiB per video (single-PUT ceiling) and 10 MiB per thumbnail. Supported video types are MP4, MOV, WebM, and MKV.

### Production readiness notes

- Editor invitation links have no time limit and can be accepted once. Existing email invitations keep their original restrictions.
- Creator access is enforced after a five-day trial through manual Solana payments; recurring billing is not implemented.
- Uploads are single-request PUTs; resumable and multipart uploads are not implemented.
- Creators choose `public`, `unlisted`, or `private` visibility when publishing to YouTube; `public` is selected by default.

---

## Testing

```bash
pnpm test
pnpm check-types
pnpm build
```

The Node and Vitest suites cover uploads, storage, access rules, invitations, chat, and UI flows.

---

## Deployment

### Node host + managed services

Chat WebSockets require the custom Node server (`server.ts`). Deploy the full app
on a Node host that runs `pnpm start`; a standard Vercel deployment does not run
this server and will not provide live chat.

1. Install dependencies and provide all required environment variables.
2. Generate the Prisma client and build the app:
   ```bash
   pnpm exec prisma generate
   pnpm build
   ```
3. Run migrations as a separate release step:
   ```bash
   pnpm exec prisma migrate deploy
   ```
4. Start the custom server with `pnpm start`. Use managed PostgreSQL, Redis, and Neon object storage.
5. Set `BETTER_AUTH_URL`, `NEXT_PUBLIC_BETTER_AUTH_URL`, and `NEXT_PUBLIC_SITE_URL` to the production origin. Rebuild after changing the `NEXT_PUBLIC_*` values.
6. Add the production callback URL to Google Cloud:
   ```text
   https://your-domain.com/api/auth/callback/google
   ```

### Self-hosted Docker

Use `docker compose up --build` with `.env.docker` for the local full stack. For a
production container, provide PostgreSQL, Redis, and the other production
environment variables, then terminate TLS at your proxy or load balancer. The
entrypoint waits for PostgreSQL at the hostname `postgres` on port 5432 before
applying migrations and starting the server. Ensure that hostname resolves from
the app container, for example through a Compose service name or container
network alias.

### Production checklist

- [ ] Strong, unique `BETTER_AUTH_SECRET`
- [ ] Managed PostgreSQL with backups and point-in-time recovery
- [ ] Redis with eviction policy suitable for sessions
- [ ] Private `assets` bucket and browser upload CORS configuration
- [ ] HTTPS enforced end to end
- [ ] Database and Redis not publicly exposed
- [ ] Google OAuth consent screen verified for YouTube scopes
- [ ] Error monitoring and centralized logs connected
- [ ] Rate-limit and upload failure alerts configured
- [ ] Migration step wired into CI/CD

---

## Roadmap

- Automatic recurring billing (Creator payments are currently manual)
- Resumable uploads for large files
- Version history and side-by-side cut comparison
- Multi-channel YouTube support
- Webhook events and public API keys
- Team workspaces and granular permissions

---

## Contributing

1. Fork the repository and create a feature branch.
2. Follow the existing App Router, Zod, and access-control patterns.
3. Add tests for changes to upload, storage, and authorization logic.
4. Run `pnpm check-types`, `pnpm test`, and `pnpm build` before opening a pull request.
5. Keep pull requests focused and describe the production impact.

---

## License

No license has been published for this repository. All rights reserved by the author unless a license is added.
