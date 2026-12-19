# Decision log

Binding decisions. This file is the single source of truth (the Notion Decision Log is no longer kept in sync). Newest phase last. If a task needs to change one of these, stop and ask Alex first.

## Product

- Two entities, **Company 1:N Application**.
- Freemium: free = organization, Pro = active AI. Pro features are **visible but locked** for free users and open a paywall; the real gate is on the server.
- App is **bilingual (English and Spanish)** with i18n from day one.
- **Landing in v1**, in the same repo as the app.
- **No global contacts screen**: contacts live inside each company.
- **Calendar has no events of its own**: only derived from interviews, deadlines, alerts and (Pro) contact reminders. No Google Calendar sync in v1.
- **Alerts are a bell dropdown**, not a page. Snooze updates `due_at`; dismiss sets `status = dismissed`.
- **Pinned notes in the sidebar**, ordered by `notes.pinned_at`. **No limit on how many notes can be pinned** (2026-12-08, replaces "max 3"): Alex chose not to cap it.
- **Onboarding:** completion flag in `profiles.onboarding_completed`; step progress in `localStorage` (v1). Login with onboarding incomplete → back to onboarding. **A written spec is mandatory before coding it.**
- Responsive web only (basic). No native app in v1.
- Figma work ended 2026-11-04: the design system and high fidelity are built in code.

## Database

- Supabase in **Europe** (`eu-central-1`).
- "Automatically expose new tables" **off**; manual `GRANT`s; `anon` has no table access.
- Date-times are **`timestamptz`**.
- Only `companies`, `notes` and user-level Pro tables carry `user_id`; others resolve ownership through foreign keys.
- `subscriptions`, `weekly_summaries`, `question_bank` are **read-only for the client**.
- Free/Pro limits enforced in the **server layer**, not the database.
- `embedding` is **`vector(1024)`**. The embedding model must output 1024 dimensions (candidate: Ollama `mxbai-embed-large`; Voyage AI was the earlier choice). Changing the model means re-embedding everything.
- `on delete cascade` in the business chain, `set null` for note anchors and simulations.
- **Pipeline order needs an explicit priority map** (offer, interview, applied, saved, on_hold, rejected). Never `ORDER BY status`: it silently sorts by enum creation order.
- New columns: `notes.pinned_at timestamptz` and `applications.deadline date` (both nullable). `application_status_history` added in task 7 (see "Schema migration").

## Stack and code

- **Next.js 16.4** (App Router, TypeScript, `src/`, Turbopack). Session and route protection in **`src/proxy.ts`** (not `middleware.ts`).
- Tailwind CSS v4 with tokens in `globals.css` (`@theme`); shadcn/ui; TipTap.
- **Reads in Server Components, writes in Server Actions, Route Handlers only for webhooks, cron, AI streaming and the auth callback. No tRPC.** (Narrows the earlier "API Routes or tRPC".)
- Server-only code in `src/server/` with `import "server-only"`. Three Supabase clients; the admin client only for the Stripe webhook, cron and `question_bank`.
- Zod validation shared by client and server.
- Schema changes as versioned migrations in `supabase/migrations/`.
- In Vercel, pin the function region to Europe.

## Git

- `main` (production) and `develop` (integration, **default branch** on GitHub). Branches `feat/`, `fix/`, `chore/` from `develop`.
- **Rebase and merge into `develop`** (2026-11-19, replaces squash merge): every small commit reaches the default branch and counts in GitHub's activity graph. **Merge commit from `develop` into `main`** (never squash or rebase into `main`). Releases on Fridays.
- Rulesets on both branches: PR required with 0 approvals, no force push, no deletion. Bypass list empty.
- Conventional Commits in English.
- **In Vercel (Phase 7), set `main` as Production Branch explicitly**, or it would deploy `develop`.

## Claude Code tooling (2026-11-09)

- Claude Code has **read-only access to Supabase and Figma** in this repo; write tools are denied in `.claude/settings.json`. It cannot run SQL against the remote project, so it sees the schema but not row data.
- **Only Alex runs migrations and remote changes.** Claude prepares the file in `supabase/migrations/`.
- All Claude Code configuration lives in `.claude/`, with `CLAUDE.md` at the repo root.

## Companies (2026-11-19)

- **Create and edit forms open in a centered popup** (`FormDialog`), the pattern M1 reuses. Side sheets were dropped on 2026-12-02. Delete asks in an `AlertDialog` that names what goes with it (cascade).
- **Company logos are favicons fetched by our server** from DuckDuckGo's icon service, cached for weeks per host (`"use cache"`) and inlined as data URIs. The user's browser never contacts a third party; only the host is sent. Initials when there is none. No Route Handler needed.
- **Websites are normalized** to `https://` and only http(s) URLs are stored; LinkedIn fields must point to linkedin.com.
- **Derived columns** (best stage, counts, last activity) are computed in `listCompanies()`; best stage follows `PIPELINE_PRIORITY` in `src/lib/constants.ts`.
- Contact reminders stay a locked Pro teaser until the Pro features (task 11). The Activity card waits for applications (part 3).

## App shell (2026-11-19)

- **shadcn `Sidebar`** is the base of the shell; the design is iterated on it.
- **One background tone** for sidebar, top bar and content (`bg-sidebar`). Only the Pro upgrade card stands out: `bg-steel` with a fixed light button, in both themes.
- **Containers inside screens use the `surface` token** (white in light, steel in dark, never black), with lighter inner borders in dark. Applies to every future screen.
- **Theme and language switchers live in the account menu.** The theme is saved in `profiles.theme` (`system` = null).
- **Mobile:** bottom bar (Dashboard, Applications, Calendar, Notes, More); "More" opens the sidebar sheet.
- **`DEV_PREVIEW_NO_AUTH`** allows browsing the app without signing in, only under `next dev`.
- **`accessibility` subagent** (`.claude/agents/accessibility.md`) reviews UI branches before the PR.

## Authentication (2026-11-18)

- **Email confirmation on.** Supabase's built-in SMTP is enough for development; a free production SMTP is chosen in Phase 7.
- **Sign-up data travels as user metadata** and `handle_new_user()` stores it after validating it. The metadata is client-controlled: never trust it without that check.
- **No user enumeration** in sign-up or password reset, and auth errors are mapped to i18n keys.
- **Email links come from `NEXT_PUBLIC_SITE_URL`**, never from request headers.
- **Social sign-in (Google or LinkedIn) is pending** (2026-11-18): the login shows both buttons disabled with "Coming soon". Pick one and wire it up in a later task; until then, email + password only.
- **Login and sign-up use the shadcn `login-04` / `signup-04` layout** (form + brand panel, shared in `AuthSplitCard`). Sign-up asks to confirm the password. The panel shows the theme-aware logo on the muted background until the brand PNG is added.
- **`security` subagent** (`.claude/agents/security.md`) reviews branches that touch auth, migrations, billing, Route Handlers or AI before the PR.

## Schema migration (2026-11-17)

- **`application_status_history` is written by a database trigger** (`SECURITY DEFINER`), not by Server Actions: no code path can skip it. Users have `SELECT` only, so history can't be forged or edited. No `updated_at`: rows are immutable.
- **Backfilled** with one row per existing application (current status, `changed_at = coalesce(status_changed_at, created_at)`).
- **Baseline from `db dump`, not `db pull`:** `db pull` writes the remote migration history. Remote writes (`migration repair`, `db push`) are always run by Alex, with `--remote`.

## Design system (2026-11-11)

- The Pro **locked** color is **Slate in light and Mist in dark** (was Mist in both). Mist on white is 2.6:1 and fails WCAG AA for text.
- `cn()` uses **`clsx` + `tailwind-merge`**, not the `cn` package that `shadcn init` installs (0.x, released days before). Check imports after every `shadcn add`.

## i18n base (2026-11-16)

- **`next-intl`** (without its locale routing) for translations, ICU plurals and date/number formatting. Message keys are typed from `en.json`, the source of truth.
- **`src/proxy.ts` mirrors `profiles.language` into the `NEXT_LOCALE` cookie**, using the profile query it already makes. `src/i18n/request.ts` reads only cookie → `Accept-Language`, never the database. Any code that changes `profiles.language` must also set the cookie (see `setLocale`).
- **The root layout renders `<html>` inside `<Suspense>`**, because the locale comes from cookies and Cache Components forbids that outside a boundary. Consequence of option B: pages that were static are now dynamic, the landing included. Revisit before launch if landing performance or SEO suffers.

## Context review (2026-11-11)

- **Zero running cost.** The only expense is the domain. Every service (hosting, AI, email, database) must fit a free tier that allows a commercial product. Stripe's per-payment fee is accepted.
- **AI behind a provider layer** in `src/server/ai/`: features never call a vendor SDK directly. **Ollama in development**; the production provider is chosen in Phase 7 and must be free. Replaces "Claude API for all AI features".
- **Free plan has no quantity limits.** Free = unlimited organization; Pro = AI features.
- **Notifications are in-app only in v1** (alerts bell and dashboard). Reminder `sent` means shown in the app. Email is reserved for future product-wide announcements, which will need explicit opt-in and an unsubscribe link.
- **`profiles.timezone`** (IANA name, e.g. `America/New_York`), detected from the browser on sign-up and editable in Settings. The server uses it for "today", weeks, the calendar and the weekly summary schedule.
- **`profiles.theme` has no default:** null means "follow the device", set only when the user picks light or dark.
- **Mobile navigation:** bottom bar with Dashboard, Applications, Calendar, Notes and "More" (Companies, Question bank, Weekly summary, Settings). Revisit as the product grows.
- **Legal pages** `/privacy` and `/terms` in `(marketing)`, drafted by Claude and reviewed by Alex before real payments (Stripe and GDPR need them).
- **All code, comments, error messages and prompts in English.** Existing Spanish code is translated in task 5.
- **Tooling:** Prettier and Vitest from task 5, Playwright end-to-end tests in task 12, Supabase CLI as a dev dependency (task 7).

## Structure and routing (2026-11-09)

- Three route groups: `(marketing)` landing, `(auth)` login/register/forgot/reset/onboarding (no sidebar), `(app)` authenticated app.
- New screen **`/reset-password`**, required by the Supabase recovery flow.
- Detail tabs are **nested routes**, header in `layout.tsx`. Exception: notes editor uses `?tab=` to keep TipTap mounted.
- View toggles are query params (`?view=board|table`, `?view=month|week`).
- Components organized by feature.
- **i18n without locale in the URL (option B).** Priority: `profiles.language` → cookie → `Accept-Language` → English. Changed in Settings. Drives UI, AI responses, date formats and first day of the week. User content is never translated.

## Calendar (2026-12-07)

- **At least one hour between two interviews** of the same user, across all applications. Cancelled interviews don't count; exactly one hour apart is allowed. Checked on the server when an interview is created or rescheduled (`clashingInterview` in `src/lib/interviews.ts`), so interviews booked before the rule stay editable. Anything that creates interviews later (imports, AI, screen 16) must go through the same check.
- **A follow-up added by hand replaces the automatic one** (7 days after applying) for good, even once it is done or dismissed. Hand-added follow-ups are `alerts` of type `follow_up`, due at noon in the user's time zone so they land on the day picked.

## Dashboard (2026-12-08)

- **The dashboard shows today, not the week.** Today's to-dos, at most 3 next interviews and conversion metrics. Weekly views belong to Calendar and Applications; the week board, the "today + this week" counters, recent moves and the weekly summary card left the dashboard.
- **Conversion rates come from `application_status_history`**, so each rate can be computed as of any moment and compared with 30 days earlier (`conversion` and `metricTrends` in `src/lib/dashboard.ts`). "Sent" means an applied date or having gone through applied, interview or offer. An interview counts as passed when the application had a later round or an offer, failed when it was rejected afterwards, and stays out of the rate while neither happened. If interviews get an explicit result column later, the rate should use it instead.

## Alerts (2026-12-14)

- **The bell shows the automatic follow-up too.** Besides the `alerts` rows, each application applied a week ago with no news has its automatic follow-up in the bell, derived like in the calendar. Acting on it (done, snooze, dismiss) stores a `follow_up` row with that result, which from then on replaces the automatic follow-up everywhere (bell, calendar, dashboard). An empty `message` means "Follow up with <company>".
- **Snooze moves an alert to noon of the chosen day** (tomorrow, 3 days, a week) in the user's time zone. "Mark all as done" only touches what is due (overdue and today), never upcoming alerts. Done alerts can be moved back to pending; dismissed ones leave the bell for good.


## Question bank (2026-12-16)

- **Every question exists in English and Spanish**, as the app supports both. English stays in the original columns and Spanish goes in `_es` columns; a missing translation shows the English text. A third language would need a translations table instead of more columns.
- **The questions are written in the repo** (`src/server/questions/bank.json`), not in the database: a script turns them into an idempotent SQL seed. Edit the file and run the seed again, never the rows. The seed only adds and updates: a question removed from the file has to be deleted in the database by hand. Checklists keep the text they were given, so after rewording a question the bank no longer sees it as added there. Each question takes 120 characters at most per language, so it fits in a prep checklist.
- **The bank is split into fixed folders** (enum `question_folder`): Frontend, JavaScript and TypeScript, Backend and APIs, Databases, Testing and Git, System design, and About you. Users can't add folders. Their own questions will come later in a separate section, with a maximum per topic.
- **The folders are also the topics of an application, not of a company** (`applications.question_folders`): two applications to the same company can need different ones. Topics are optional; without them every folder shows. They filter the bank (`/questions?application=<id>`) and choose the practice questions of a technical interview, except System design, which has its own interview type.
- **About you holds the behavioral questions and belongs to everyone:** it always shows and can't be chosen as a topic (a database check enforces it).

## Legal pages (2026-12-19)

- **`/privacy` and `/terms`** name Alex Cortell (trading as Alxstudio, Spain) as controller and provider, with `Alexcbstudio@gmail.com` as the contact for privacy, rights and support. Spanish law; the AEPD is the supervisory authority.
- **Providers are named:** Supabase, Stripe, Vercel and DuckDuckGo (company logos). The AI provider is added to the privacy policy before the AI features launch.
- **Refunds:** EU consumers can withdraw within 14 days of their first payment and get a full refund; after that, no refunds except a removed Pro feature or an account closed for a reason that isn't the user's. Price changes are announced 30 days before.
- **Minimum age 16.** Only necessary cookies (session, language, sidebar state) and the theme in local storage, so no consent banner. Adding analytics would need one.
- The texts live in `src/messages/*.json` under `legal`, with the version date in `src/components/legal/legal-document.tsx`. A change that matters updates that date and is announced in the app.

## Billing (2026-12-19)

- **Two plans only: Free and Pro.** Pro costs **6,99 € a month or 59 € a year** (about 30 % less), taxes included. The product targets the US market: revisit a dollar price before launch.
- **7-day free trial, only on the first subscription of an email.** Checked in Stripe, so deleting the account and signing up again with the same email gives no second trial.
- **One Stripe customer per user**, created before the first Checkout with `metadata.user_id`. Every subscription lands on it, so the portal shows them all, and Checkout, the portal and account deletion ask Stripe with list calls (never Search, which can miss the last minute). Only subscriptions of the product tagged `metadata.app = rundeloo-pro` grant Pro.
- **Prices live in Stripe**, read by lookup key; changing one is a Stripe change (`scripts/stripe-setup.mjs`), not a deploy.
- **Plan changes, card, invoices and cancellation go through Stripe's customer portal.** Canceling keeps Pro until the end of the paid period.
- **Don't take real payments until the Pro AI features work** (task 11) and `/privacy` and `/terms` exist. VAT for EU customers: decide on Stripe Tax before going live.

## Settings (2026-12-17)

- **Users delete their own account with a database function**, `delete_own_account()`, not with the admin client: `admin.ts` stays out of user requests. The function takes no arguments, so it can only delete the account of the session, and every table goes with it by cascade. There is no grace period and no backup copy to restore from.
- **An account with a live Stripe subscription can't be deleted** until the plan is canceled; otherwise Stripe would keep charging it. The database checks its row, and since 2026-12-19 the action also asks Stripe for the user's customers, in case a new subscription has not reached the database yet. If Stripe doesn't answer (or has no key in production), nothing is deleted. Only a plan that will renew blocks it: a plan canceled at period end doesn't (right to erasure), and right after deleting, the app ends it in Stripe with no refund (open payment pages are closed first, and the webhook ends any subscription that still shows up for a deleted account), so nothing runs for an account that is gone (2026-12-19).
- **Changing the password and deleting the account ask for the current password again.** For the deletion the database checks it too: the session must have signed in with the password in the last 5 minutes, so a stolen session is not enough. Accounts created with Google or LinkedIn won't have one: when social login arrives, both need another way to confirm.
