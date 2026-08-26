# Christmas App

A household gift-tracking app: gift ideas, purchases, budgets, and wishlists across family members, replacing an unwieldy Notion setup.

See [`BRIEF.md`](./BRIEF.md) for the product model and roadmap.

## Stack

- Vue 3 + Vite
- Tailwind CSS v4
- Supabase (Postgres + Auth + Row-Level Security)

## Setup

Requires Node 24.12.0 (see `.nvmrc` — run `nvm use` if using nvm).

```
npm install
cp .env.example .env   # fill in your Supabase project URL + publishable key
npm run dev
```
