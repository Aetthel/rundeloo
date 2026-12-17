<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/brand/logo-on-dark.svg">
    <img src="public/brand/logo-on-light.svg" alt="Rundeloo" width="280">
  </picture>
</p>

<p align="center">
  The job search of a junior or mid developer, organized in one place.
</p>

![Dashboard: today's tasks, next interviews and conversion rates](docs/images/dashboard.png)

Looking for a first or second developer job means dozens of applications, each with its own people, dates and interviews. Rundeloo keeps them together, reminds you what comes next and helps you prepare.

> **Status:** in active development, not launched yet. The organization features below work. The AI features and payments come next.

## What it does

- **Applications:** a board from saved to offer, a table view, and a page per application with its interviews, notes and activity.
- **Interview prep:** a checklist for each interview, practice questions on the topics that application needs, and a log to write down how it went.
- **Question bank:** 64 questions with answer hints, in folders from Frontend to System design.
- **Calendar and alerts:** interviews, deadlines and follow-ups, with an automatic reminder when nobody answers.
- **Companies and contacts:** who you talked to, and everything you have with each company.
- **Notes:** a rich text editor, with notes linked to applications, companies and interviews.
- **Dashboard:** what to do today, and how many applications turn into answers, interviews and offers.

Everything is available in English and Spanish, in light and dark themes.

![Applications board with a column per status](docs/images/applications.png)

![Question bank with one question open](docs/images/question-bank.png)

_The screenshots use sample data._

### Coming next

Organizing your search will be free and unlimited. A Pro plan will add the AI: a mock interview simulator, a study path for each application, contact reminders and a weekly summary.

## Built with

- **Next.js 16** (App Router, Server Components, Server Actions) and **React 19**, in strict **TypeScript**
- **Tailwind CSS v4** and **shadcn/ui**, with **TipTap** for the notes editor
- **Supabase**: Postgres with row level security, and authentication
- **next-intl** for the two languages, **Zod** for validation, **Vitest** for tests

How it fits together is in [docs/architecture.md](docs/architecture.md), and the reasons behind it in [docs/decisions.md](docs/decisions.md).

## Try it locally

You need Node.js 22.12 or later. This runs the app with sample data, without an account or a database:

```bash
git clone https://github.com/Aetthel/rundeloo.git
cd rundeloo
npm install
```

Copy `.env.example` to `.env.local` and set these three values:

```bash
NEXT_PUBLIC_SUPABASE_URL=http://localhost:54321
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=placeholder
DEV_PREVIEW_NO_AUTH=1
```

Then run `npm run dev` and open [localhost:3000/dashboard](http://localhost:3000/dashboard). In this mode nothing is saved.

To use real accounts and data:

1. Create a Supabase project and put its URL and publishable key in `.env.local`. Leave `DEV_PREVIEW_NO_AUTH` empty.
2. Apply the files in `supabase/migrations/` in order, then `supabase/seeds/question_bank.sql`.
3. Add `http://localhost:3000/auth/callback` to the redirect URLs in the Supabase authentication settings.

### Commands

| Command          | What it does            |
| ---------------- | ----------------------- |
| `npm run dev`    | Development server      |
| `npm run build`  | Production build        |
| `npm test`       | Unit tests              |
| `npm run lint`   | ESLint                  |
| `npm run format` | Format with Prettier    |

## License

[MIT](LICENSE). Designed and built by Alex Cortell (Alxstudio).
