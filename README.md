# LLM Council Starter

Open-source starter for running a prompt through a configurable group of LLMs, comparing the results, and synthesizing a stronger final answer.

## What This Repo Includes

- Next.js app code
- Supabase schema migrations
- Optional generic seed data for a default council
- Example environment variable template

## What This Repo Does Not Include

- Any hosted Supabase project
- Any API keys
- Any user accounts
- Any prompt/run history or private data

Every user is expected to create and manage their own Supabase project and provider API keys.

## Stack

- Next.js App Router
- Vercel AI SDK
- Supabase Auth and Postgres
- Tailwind CSS

## Setup

1. Install dependencies.

```bash
npm install
```

2. Create your own Supabase project.

3. Run the SQL files in `supabase/migrations/` against your Supabase database.

4. Copy `.env.example` to `.env.local` and fill in your own values.

5. Optionally run `supabase/seed.sql` if you want a generic starter council.

6. Create a user in Supabase Authentication.

7. Start the app.

```bash
npm run dev
```

## Required Environment Variables

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
OPENAI_API_KEY=
ANTHROPIC_API_KEY=
GOOGLE_GENERATIVE_AI_API_KEY=
```

Provider keys are used server-side only.

## Publishing Notes

Before publishing, review the copied repo for any branding, copy, or defaults you want to customize further.

## Full Setup Guide

See [SETUP.md](./SETUP.md) for the complete setup guide.
