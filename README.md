# Alpha-ducation

Monorepo containing the .NET 8 Web API backend and Next.js (TypeScript, ESLint, App Router) frontend and admin applications.

## Repository Structure

```text
Alpha-ducation/
├── backend/    # .NET 8 Web API (EF Core, ASP.NET Core Identity, JWT, Cloudflare D1/R2/Queues, Upstash Redis)
├── frontend/   # Next.js (TypeScript, ESLint, Tailwind CSS, App Router) — port 3000
└── admin/      # Next.js (TypeScript, ESLint, Tailwind CSS, App Router) — port 3001
```

## Getting Started

### 1. Backend (`backend/`)

Copy `.env.example` to `.env` (already created locally, gitignored) and fill in your credentials:

- **Cloudflare D1**: `CloudflareD1__AccountId`, `CloudflareD1__DatabaseId`, `CloudflareD1__ApiToken`
  - EF Core + ASP.NET Core Identity uses `Microsoft.EntityFrameworkCore.Sqlite` (matching Cloudflare D1's SQLite dialect) for local development and generating D1-compatible SQL migrations (`dotnet ef migrations script`), while `ICloudflareD1Service` queries remote Cloudflare D1 via Cloudflare's REST API.
- **Cloudflare R2**: `CloudflareR2__AccountId`, `CloudflareR2__AccessKeyId`, `CloudflareR2__SecretAccessKey`, `CloudflareR2__BucketName`, `CloudflareR2__PublicUrl`
- **Cloudflare Queues**: `CloudflareQueue__AccountId`, `CloudflareQueue__QueueId`, `CloudflareQueue__ApiToken` (or `CloudflareQueue__ProducerWorkerUrl` + `CloudflareQueue__ProducerSecret`)
- **Upstash Redis**: `UpstashRedis__ConnectionString` (falls back to in-memory distributed cache locally if unset)

Run the API:

```bash
cd backend
dotnet run
```

API runs on `http://localhost:5050` with Swagger UI at `http://localhost:5050/swagger` and health check at `http://localhost:5050/api/health`.

### 2. Frontend (`frontend/`)

```bash
cd frontend
npm run dev
```

Runs on `http://localhost:3000`. Environment template: `frontend/.env.example`.

### 3. Admin (`admin/`)

```bash
cd admin
npm run dev
```

Runs on `http://localhost:3001`. Environment template: `admin/.env.example`.
