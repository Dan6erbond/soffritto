# Soffritto

A shared kitchen app for recipes, groceries and planning meals together. It is at an early stage: the technical base is being built, and there are no features yet.

Built with [TanStack Start](https://tanstack.com/start), [Convex](https://www.convex.dev), [shadcn/ui](https://ui.shadcn.com) and [Paraglide](https://inlang.com/m/gerre34r/library-inlang-paraglideJs) for English and German.

## Getting started

You need Node.js 22 or later.

```bash
npm install
npm run dev
```

You need no Convex account: the first run downloads Convex and sets it up on your machine, without asking anything. The command then:

1. writes the Convex URLs to `.env.local`
2. starts the app on http://localhost:3000, or the next free port
3. sets the app's address as `SITE_URL` in Convex, and creates a `BETTER_AUTH_SECRET` there if it has none

To use another Convex, choose it before the first `npm run dev`, or clear the Convex values in `.env.local` first:

- With a Convex account, run `npx convex dev --configure`, and stop it once it says that the functions are ready.
- With a Convex you host yourself, set the two `CONVEX_SELF_HOSTED_` values from `.env.example` and the two `VITE_CONVEX_` values in `.env.local`.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts Convex and the app, and reloads on changes. Sets up a local Convex if none is chosen yet. |
| `npm run build` | Builds the app. `VITE_CONVEX_URL` and `VITE_CONVEX_SITE_URL` must be set, in `.env.local` or the environment. |
| `npm run check` | Checks formatting, lint rules and import order. Add `-- --write` to fix what it can. |
| `npm run typecheck` | Checks the types of the app and the Convex functions |

## Where things are

- `convex/`: database schema and server functions, with their logic in `convex/lib/`
- `src/lib/`: data model and shared logic
- `src/routes/`: pages, one file per route
- `src/components/ui/`: shadcn/ui components
- `messages/`: all visible text, in English and German
