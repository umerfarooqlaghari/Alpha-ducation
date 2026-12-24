# Edlumio

Monorepo containing the .NET 10 Web API backend and Next.js (TypeScript, ESLint, App Router) student, instructor and admin applications.

## Repository Structure

```text
Alpha-ducation/
├── backend/    # .NET 10 Web API (EF Core on Postgres, ASP.NET Core Identity, JWT, Cloudflare D1/R2/Queues, Upstash Redis)
├── library/    # Script that turns open courses into the files in backend/Library
├── backend.Tests/  # API tests (xUnit, needs a Postgres server)
├── frontend/   # Next.js (TypeScript, ESLint, Tailwind CSS, App Router) — port 3000
├── instructor/ # Next.js (TypeScript, ESLint, Tailwind CSS, App Router) — port 3002
└── admin/      # Next.js (TypeScript, ESLint, Tailwind CSS, App Router) — port 3001
```

## Getting Started

### 1. Backend (`backend/`)

Start a local Postgres (any Postgres server works):

```bash
docker run -d --name alphaducation-db -e POSTGRES_PASSWORD=postgres -p 5432:5432 postgres:17
```

Copy `.env.example` to `.env` (gitignored) and fill in your credentials. The `appsettings` files hold no credentials; values in `.env` override them. Only the first two are needed for sign-up and login:

- **Postgres**: `ConnectionStrings__DefaultConnection`. The value in `.env.example` matches the container above, and a commented line shows the format for PlanetScale. The API creates or updates its tables in this database each time it starts.
- **JWT key**: `Jwt__Key`, at least 32 characters. The API does not start without it. Generate one with `openssl rand -base64 48`.
- **Google sign-in**: `OAuth__Google__ClientId`, `OAuth__Google__ClientSecret`. Optional; the button is hidden until both are set. See [Google sign-in](#google-sign-in).
- **Apple sign-in**: `OAuth__Apple__TeamID`, `OAuth__Apple__ClientId`, `OAuth__Apple__KeyId`, `OAuth__Apple__PrivateKey`. Optional; the button is hidden until all four are set. See [Apple sign-in](#apple-sign-in).
- **Cloudflare (shared)**: `Cloudflare__AccountId`, `Cloudflare__ApiToken`
- **Cloudflare D1**: `Cloudflare__D1__DatabaseId`
  - Optional. `ICloudflareD1Service` queries D1 via Cloudflare's REST API; user accounts do not use it.
- **Cloudflare R2**: `Cloudflare__R2__AccessKeyId`, `Cloudflare__R2__SecretAccessKey`, `Cloudflare__R2__BucketName`, `Cloudflare__R2__PublicUrl`
- **Cloudflare Queues**: `Cloudflare__Queue__QueueId` (or `Cloudflare__Queue__ProducerWorkerUrl` + `Cloudflare__Queue__ProducerSecret`)
- **Upstash Redis**: `UpstashRedis__ConnectionString`. Paste the `rediss://` address from the database's page on Upstash. Without it the API caches in its own memory. `/api/health` says `connected` when it works.

Run the API:

```bash
cd backend
dotnet run
```

API runs on `http://localhost:5050` with a health check at `http://localhost:5050/api/health`.

Run the tests. Each test creates its own temporary database and drops it afterwards. They use the local container above unless you set `TEST_POSTGRES` to another server, for example `Host=localhost;Port=5433;Username=postgres;Password=postgres`:

```bash
dotnet test backend.Tests
```

### 2. Frontend (`frontend/`)

```bash
cd frontend
npm install
npm run dev
```

Set `NEXT_PUBLIC_API_URL` to the API address, for example in `frontend/.env`. It defaults to `http://localhost:5050/api` and is fixed at build time, so rebuild after changing it. Only the Next.js server calls the API: it keeps the login token in an HTTP-only cookie that page scripts cannot read.

Runs on `http://localhost:3000`. Environment template: `frontend/.env.example`.

### 3. Admin (`admin/`)

```bash
cd admin
npm run dev
```

Runs on `http://localhost:3001`. Environment template: `admin/.env.example`.

### 4. Instructor site (`instructor/`)

```bash
cd instructor
npm install
npm run dev
```

Runs on `http://localhost:3002`. It uses `NEXT_PUBLIC_API_URL` the same way as the student site. Environment template: `instructor/.env.example`.

One account works on both sites. Someone who learns on the student site logs in here with the same details and fills in an instructor profile, which gives the account the Instructor role. They also accept the terms on `/terms`. When that text changes, change `TERMS_VERSION` in `instructor/src/lib/terms.ts` and `InstructorTerms.Version` in the API together.

An instructor sets a price and sends the course for review. The public sees the approved copy (`CourseRelease`), and later changes need another review. Reviewers work on `/review` of the instructor site. They are the addresses in `ReviewerEmails` in `backend/appsettings.json`, and must log in with Google or Apple, because anyone can sign up with any address and a password.

 The sites link to each other through `src/lib/sites.ts` in each app.

## Deploying the web apps to Cloudflare

The apps run as Cloudflare Workers through [OpenNext](https://opennext.js.org/cloudflare). Connect the repository once for each app under Workers & Pages, with these build settings:

| Setting | Frontend | Instructor | Admin |
| --- | --- | --- | --- |
| Worker name | `alpha-ducation-frontend` | `alpha-ducation-instructor` | `alpha-ducation-admin` |
| Root directory | `frontend` | `instructor` | `admin` |
| Build command | `npx opennextjs-cloudflare build` | `npx opennextjs-cloudflare build` | `npx opennextjs-cloudflare build` |
| Deploy command | `npx opennextjs-cloudflare deploy` | `npx opennextjs-cloudflare deploy` | `npx opennextjs-cloudflare deploy` |
| Build variable `NEXT_PUBLIC_API_URL` | `https://api.edlumio.com/api` | `https://api.edlumio.com/api` | `https://api.edlumio.com/api` |

`NEXT_PUBLIC_API_URL` must be a build variable, not a runtime one, because Next.js fixes it at build time. Each push to `main` then deploys all of them.

To try an app in Cloudflare's runtime on your computer, run `npm run preview` in its folder. This needs Node.js 22.19 or later.

## Addresses

| Address | Worker |
| --- | --- |
| `https://edlumio.com` | `alpha-ducation-frontend` |
| `https://teach.edlumio.com` | `alpha-ducation-instructor` |
| `https://admin.edlumio.com` | `alpha-ducation-admin` |
| `https://api.edlumio.com` | `alpha-ducation` |

`https://cdn.edlumio.com` is also `alpha-ducation`. Its two addresses are in `backend/wrangler.jsonc`, and `workers_dev` is off so that nobody can go around the domain's firewall. The other addresses are set in Cloudflare under each Worker's Domains settings. `www.edlumio.com` redirects to `edlumio.com` through a redirect rule on the domain.

## Course library

`backend/Library` holds 50 open courses that anyone can read at `/courses/<id>` on the student site. The API copies new and changed files into the database each time it starts.

`library/courses.mjs` lists the courses, their licences and where their text comes from. To bring in newer text, clone each course's repository as `owner_name` into one folder, then:

```bash
cd library
npm install
node build.mjs <that folder>
```

Pictures come from `cdn.edlumio.com`, which the Worker in `backend/src` answers. It fetches a picture from its source once, shrinks it, and keeps it in the `course-outlines` R2 bucket. The same Worker keeps the catalogue's answers at Cloudflare, so readers don't wait while the API wakes up. A changed course can take five minutes to show.

## Selling courses

Students buy a course once, on Stripe's payment page. Edlumio gets the money, and the instructor's 70% of what is left after the card fee shows on their Sales page. Paying it out is done by hand for now.

Nothing is for sale until both of these are set as secrets on the API's Worker, `alpha-ducation`. Use Stripe's **test mode** first:

1. `Stripe__SecretKey`: a key that starts with `sk_test_`, or a restricted `rk_test_` key that can write Checkout Sessions and Refunds, and read PaymentIntents, Charges and Balance transactions.
2. `Stripe__WebhookSecret`: in Stripe, add a webhook to `https://api.edlumio.com/api/payments/webhook` with the events `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `charge.refunded`, `charge.updated`, `charge.dispute.funds_withdrawn` and `charge.dispute.funds_reinstated`. The secret starts with `whsec_`.

Test cards are in [Stripe's documentation](https://docs.stripe.com/testing). A full refund in Stripe closes the course for that student. What someone owns only follows from what Stripe's API answers, never from the browser or the content of a webhook.

## AI and videos on paid courses

Quizzes, course plans, lecture drafts and video scripts come from [Workers AI](https://developers.cloudflare.com/workers-ai/) (`backend/src/ai.ts`). A student can ask for 15 quizzes a day, an instructor for 60 drafts, and everyone together for 600. The limits are in `QuizzesController`, `DesignController` and `AiService`.

Instructors record in the browser or upload a file, and the video goes to [Cloudflare Stream](https://developers.cloudflare.com/stream/) (`backend/src/video.ts`). Uploads work once Stream is bought in the Cloudflare dashboard. A video plays only with a token that the API gives to people who have the course, and it is deleted when no lecture uses it any more.

## Emails

Password resets, email confirmations and class invites go through [Cloudflare Email Service](https://developers.cloudflare.com/email-service/), from `no-reply@edlumio.com`. The API asks its own Worker to send them (`backend/src/email.ts`), so there is no key to set. On your computer nothing is sent, and the API's log shows each email with its link.

The Workers plan includes 3,000 emails a month, then $0.35 per 1,000. Cloudflare raises an account's daily limit over time. The domain, its limits and what happened to each email are in the Cloudflare dashboard, under Email Service.

Each instructor can send 100 invite emails a day, after confirming their own address. Links lead to `StudentSiteUrl` and `InstructorSiteUrl` in `backend/appsettings.Production.json`. Change them when a site moves.

## Google sign-in

In [Google Auth Platform > Clients](https://console.developers.google.com/auth/clients), create a client of type "Web application" with these authorised redirect URIs:

- `https://edlumio.com/auth/google/callback`
- `https://teach.edlumio.com/auth/google/callback`
- `https://alpha-ducation-frontend.mumerfarooqlaghari.workers.dev/auth/google/callback`
- `http://localhost:3000/auth/google/callback`
- `https://alpha-ducation-instructor.mumerfarooqlaghari.workers.dev/auth/google/callback`
- `http://localhost:3002/auth/google/callback`

Add one for each other address either site runs on. Then set `OAuth__Google__ClientId` and `OAuth__Google__ClientSecret` as secrets on the API's Worker, `alpha-ducation`, and in `backend/.env` for local use.

An account with the same email is linked. If that email was never confirmed, linking removes the account's password, because whoever chose it did not prove they own the email.

## Apple sign-in

This needs a paid Apple Developer account. Under [Certificates, Identifiers & Profiles](https://developer.apple.com/account/resources/identifiers/list):

1. Create an App ID with Sign in with Apple enabled.
2. Create a Services ID, enable Sign in with Apple on it, and configure it with these domains and return URLs:
   - `edlumio.com`, `https://edlumio.com/auth/apple/callback`
   - `teach.edlumio.com`, `https://teach.edlumio.com/auth/apple/callback`
   - `alpha-ducation-frontend.mumerfarooqlaghari.workers.dev`, `https://alpha-ducation-frontend.mumerfarooqlaghari.workers.dev/auth/apple/callback`
   - `alpha-ducation-instructor.mumerfarooqlaghari.workers.dev`, `https://alpha-ducation-instructor.mumerfarooqlaghari.workers.dev/auth/apple/callback`
3. Create a key with Sign in with Apple enabled, and download its `.p8` file. Apple allows one download.

Then set the four secrets on the API's Worker. `ClientId` is the Services ID, and `PrivateKey` is the contents of the `.p8` file. Apple does not accept `localhost`, so a real sign-in only works on the deployed site.

Accounts link by email as with Google. People who hide their email get an `@privaterelay.appleid.com` address, which cannot match an account they already have. To email those addresses, first register the sending domain with Apple.

## Security

- **Rate limits:** 60 logins or sign-ups and 120 other requests a minute for each visitor. The API's Worker counts people who call it directly (`backend/src/limit.ts`), and each site counts its own visitors (`src/lib/limit.ts`). An account locks for 5 minutes after 5 wrong passwords.
- **Browser rules:** each site sends a Content-Security-Policy with a new nonce for every page (`src/middleware.ts`) and other security headers (`next.config.ts`). A page that needs something from another domain needs that domain added there.
- **CSRF:** the login cookie is `HttpOnly` and `SameSite=Lax`, and Next.js refuses server actions from other sites. The API only accepts a token in the `Authorization` header, never a cookie.
- **Logins:** changing or removing a password ends every earlier login of that account.
- **Dependencies:** Dependabot opens update pull requests, and the backend check fails on packages with known security problems.
- **Blocking an address:** in Cloudflare, open edlumio.com, then Security and Security rules, and add a rule for the IP address, network or country.
