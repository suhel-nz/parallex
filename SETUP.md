# Setup Guide

This project is a self-hosted starter.

That means this repo gives you the app code, database migrations, and seed data, but **you must bring your own services**:

- your own Supabase project
- your own LLM API keys
- your own local development machine

If you are new to Supabase, that is okay. This guide walks through both the easy hosted route and the local Supabase route.

## What Is Supabase?

Supabase is the backend used by this starter. It provides:

- a Postgres database
- user authentication
- API keys
- a dashboard for managing your project

This app uses Supabase for:

- login
- database storage
- row-level security
- server-side data access

## Choose a Setup Path

Pick one:

1. **Hosted Supabase project**
   Best for most people. Easiest path.

2. **Local Supabase**
   Best if you want everything running on your own machine with Docker.

---

# Prerequisites

Install these first:

1. **Node.js**
   Recommended: Node.js 20 or later

2. **npm**
   Usually comes with Node.js

3. **Git**
   Needed to clone the repo

4. **A code editor**
   VS Code is a good default

If you want to run Supabase locally, also install:

5. **Docker Desktop** or another Docker-compatible runtime

---

# 1. Get the Repo Running Locally

From your terminal:

```bash
git clone <your-repo-url>
cd <your-repo-folder>
npm install
```

Next, create your local environment file:

```bash
cp .env.example .env.local
```

Do not put real secrets into `.env.example`.
Use `.env.local` for your own keys.

---

# 2. Required Environment Variables

Open `.env.local` and fill in these values:

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
OPENAI_API_KEY=
ANTHROPIC_API_KEY=
GOOGLE_GENERATIVE_AI_API_KEY=
```

What they mean:

- `NEXT_PUBLIC_SUPABASE_URL`
  Your Supabase project URL

- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
  Your Supabase client-safe key
  On hosted Supabase, use the **Publishable key** or the legacy `anon` key

- `SUPABASE_SERVICE_ROLE_KEY`
  Your server-only Supabase admin key
  On hosted Supabase, use the **Secret key** or the legacy `service_role` key

- `OPENAI_API_KEY`
  Your OpenAI API key

- `ANTHROPIC_API_KEY`
  Your Anthropic API key

- `GOOGLE_GENERATIVE_AI_API_KEY`
  Your Google AI / Gemini API key

Important:

- `SUPABASE_SERVICE_ROLE_KEY` is sensitive
- never expose it in the browser
- never commit `.env.local`

## Provider note

The default seeded council in this starter uses **OpenAI, Anthropic, and Google**.

So you have two choices:

1. add all 3 provider keys
2. add only the providers you want, then create/edit the default council so it only uses configured providers

## Adding other providers

If you want to support other providers like **Groq, Grok, DeepSeek, Qwen, or Mistral**, you can ask your agent to inspect the codebase and wire them in.

Example prompt:

```text
Please inspect this repo and add support for <PROVIDER_NAME>. Figure out where model providers are defined, what env vars need to be added, how the provider should be exposed in the UI and server code, and update the setup docs too.
```

That usually works best if you also tell the agent:

- which provider you want to add
- which models you want available by default
- whether you want it added only for server-side use or also selectable in the app UI

In most repos like this, adding a provider usually means:

- adding a new API key env var
- updating the server-side provider wiring
- updating any provider/model enums or config
- making the provider selectable in the council setup flow
- updating seed data or defaults if needed
- documenting the new setup steps in `SETUP.md`

---

# Option A: Hosted Supabase Project (Recommended)

This is the easiest setup for most people.

## A1. Create a Supabase Account

Go to [Supabase](https://supabase.com/) and create an account.

## A2. Create a New Project

Create a new Supabase project in the dashboard.

You will choose:

- organization
- project name
- database password
- region

Save your database password somewhere safe.

Wait for the project to finish provisioning.

## A3. Find Your Project URL and Keys

In Supabase, get:

- Project URL
- Publishable key or legacy `anon` key
- Secret key or legacy `service_role` key

You can usually find these in:

- the project’s **Connect** dialog
- or **Settings > API Keys**

Put them into `.env.local` like this:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_publishable_or_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_secret_or_service_role_key
```

## A4. Set Up the Database Schema

This repo ships with SQL migration files in `supabase/migrations/`.

You need to apply them to your Supabase project.

### Easiest method for beginners: SQL Editor

1. Open Supabase Dashboard
2. Go to **SQL Editor**
3. Open each file in `supabase/migrations/`
4. Run them **in filename order**, oldest to newest

Example:

- `20260430000000_initial_schema.sql`
- then the next timestamped file
- continue until all migrations have been run

Why order matters:
Each migration builds on earlier ones.

### CLI method

If you prefer using the Supabase CLI, you can link this repo to your hosted Supabase project and push the migrations that way.

From the repo root, run:

```bash
npx supabase login
npx supabase link --project-ref <YOUR_PROD_PROJECT_REF>
npx supabase migration list --linked
npx supabase db push
```

What these do:

- `npx supabase login`
  Authenticates the CLI with your Supabase account

- `npx supabase link --project-ref <YOUR_PROD_PROJECT_REF>`
  Connects this local repo to your hosted Supabase project

- `npx supabase migration list --linked`
  Shows which migrations exist locally and which have been applied to the linked project

- `npx supabase db push`
  Applies any unapplied local migrations to the linked project

Before running `npx supabase db push`, double-check that the linked project is the correct one.

## A5. Optional: Seed Starter Data

If you want a ready-made default council:

1. Open `supabase/seed.sql`
2. Paste it into Supabase SQL Editor
3. Run it

This adds generic starter data only.

## A6. Create Your First Login User

This starter currently includes a login flow, but not a public signup flow.
So you need to create at least one user before you can log in.

### Recommended method: create a user with a one-off script

After `.env.local` is filled in, run this from the repo root:

```bash
node --env-file=.env.local -e "const { createClient } = require('@supabase/supabase-js'); const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY); supabase.auth.admin.createUser({ email: 'you@example.com', password: 'change-this-password', email_confirm: true }).then(({ data, error }) => { console.log(error || data.user); process.exit(error ? 1 : 0); });"
```

Replace:

- `you@example.com`
- `change-this-password`

If it succeeds, you can use that email and password in the app.

### Click-ops method: create a user in the production console

If you prefer, you can create the first user directly in the hosted Supabase dashboard.

1. Log in to your production Supabase project
2. Open **Authentication**
3. Go to **Users**
4. Click **Add user**
5. Enter the email and password you want to use
6. Mark the user as confirmed if the dashboard shows an email confirmation option
7. Create the user

After that, you can log into the app with that email and password.

## A7. Start the App

```bash
npm run dev
```

Then open:

[http://localhost:3000](http://localhost:3000)

Log in with the user you created.

---

# Option B: Local Supabase

Use this if you want Supabase running entirely on your machine.

## B1. Install Docker

Install Docker Desktop or another Docker-compatible runtime.

Make sure Docker is running before you continue.

## B2. Initialize Supabase in the Repo

From the repo root:

```bash
npx supabase init
```

This creates `supabase/config.toml`.

Note:
This starter already includes `supabase/migrations/` and `supabase/seed.sql`.
`supabase init` adds the missing local Supabase config.

## B3. Start Local Supabase

```bash
npx supabase start
```

The first run may take a while because Docker images need to download.

When it starts, Supabase prints values like:

- Project URL
- Studio URL
- Publishable key
- Secret key
- Database URL

## B4. Copy Local Supabase Values into `.env.local`

Use the values printed by `npx supabase start`.

Example shape:

```env
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_local_publishable_key
SUPABASE_SERVICE_ROLE_KEY=your_local_secret_key
```

Then add your LLM provider keys too:

```env
OPENAI_API_KEY=
ANTHROPIC_API_KEY=
GOOGLE_GENERATIVE_AI_API_KEY=
```

## B5. Apply Migrations and Seed Data

Run:

```bash
npx supabase db reset
```

This resets the local database, applies the migrations, and loads seed data.

## B6. Create a Local Auth User

Run this from the repo root:

```bash
node --env-file=.env.local -e "const { createClient } = require('@supabase/supabase-js'); const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY); supabase.auth.admin.createUser({ email: 'you@example.com', password: 'change-this-password', email_confirm: true }).then(({ data, error }) => { console.log(error || data.user); process.exit(error ? 1 : 0); });"
```

## B7. Start the App

```bash
npm run dev
```

Open:

[http://localhost:3000](http://localhost:3000)

---

# 3. Get LLM Provider API Keys

This starter can call:

- OpenAI
- Anthropic
- Google Gemini

Create accounts with the providers you want and add their keys to `.env.local`.

If you only configure one provider, make sure your councils only use that provider.

---

# 4. First-Time Checklist

Before launching, make sure all of these are true:

- `npm install` completed successfully
- `.env.local` exists
- Supabase URL is filled in
- Supabase anon/publishable key is filled in
- Supabase secret/service-role key is filled in
- at least one LLM provider key is filled in
- database migrations were applied
- optional seed was applied if you want starter data
- at least one auth user exists
- `npm run dev` is running

---

# 5. Common Problems

## “Supabase environment variables are not configured.”

Usually means:

- `.env.local` is missing
- a required env var is blank
- you started the dev server before editing `.env.local`

Fix:

1. check `.env.local`
2. save the file
3. restart the dev server

## “Invalid login credentials.”

Usually means:

- you have not created a user yet
- the password is wrong
- the email was not confirmed

Fix:
Create a user with the one-off script above using `email_confirm: true`.

## Local Supabase will not start

Usually means:

- Docker is not running
- a required port is already in use
- your machine is low on RAM

Fix:

1. start Docker
2. retry `npx supabase start`
3. check Docker logs if needed

## Model calls fail

Usually means:

- a provider API key is missing
- the selected council uses a provider you did not configure
- your provider account has no billing or no quota

Fix:

- check `.env.local`
- use only configured providers
- update the default council if needed

## The app starts but there is no default council

That usually means the seed file was not run.

Fix:
Run `supabase/seed.sql` on hosted Supabase, or run `npx supabase db reset` locally.

---

# 6. Recommended Beginner Path

If you are brand new to Supabase, do this:

1. create a hosted Supabase project
2. fill in `.env.local`
3. run all SQL migration files in Supabase SQL Editor
4. run `supabase/seed.sql`
5. create your first user with the one-off script
6. run `npm run dev`

That is the simplest path.

---

# 7. Security Notes

- Never commit `.env.local`
- Never expose `SUPABASE_SERVICE_ROLE_KEY` in client-side code
- The publishable/anon key is safe for browser use
- The secret/service-role key is server-only
- Rotate keys immediately if you accidentally leak them

---

# Official Docs

- Supabase CLI getting started: [supabase.com/docs/guides/local-development/cli/getting-started](https://supabase.com/docs/guides/local-development/cli/getting-started)
- Supabase local development overview: [supabase.com/docs/guides/local-development/overview](https://supabase.com/docs/guides/local-development/overview)
- Supabase API keys: [supabase.com/docs/guides/getting-started/api-keys](https://supabase.com/docs/guides/getting-started/api-keys)
- Supabase Auth users: [supabase.com/docs/guides/auth/users](https://supabase.com/docs/guides/auth/users)
- Supabase admin create user: [supabase.com/docs/reference/javascript/auth-admin-createuser](https://supabase.com/docs/reference/javascript/auth-admin-createuser)

---

If you want, I can turn this into a cleaner `README.md` version next, with shorter sections and better formatting for GitHub.
