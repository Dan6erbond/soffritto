# Soffritto

A shared kitchen app for recipes, groceries and planning meals together. It is at an early stage: the technical base is being built, and there are no features yet.

Built with [TanStack Start](https://tanstack.com/start), [Convex](https://www.convex.dev), [shadcn/ui](https://ui.shadcn.com) and [Paraglide](https://inlang.com/m/gerre34r/library-inlang-paraglideJs) for English and German.

## Getting started

You need Node.js 22 or later.

```bash
npm install
npm run dev
```

The first run asks how you want to run Convex. Choose to develop locally without an account, and it runs on your machine. The command then:

1. writes the Convex URL to `.env.local`
2. starts the app on http://localhost:3000, or the next free port
3. sets the app's address as `SITE_URL` in Convex

To use another deployment, such as a self-hosted one, copy the names you need from `.env.example` into `.env.local`.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts Convex and the app, and reloads on changes |
| `npm run build` | Builds the app. `VITE_CONVEX_URL` must be set, in `.env.local` or the environment. |
| `npm run check` | Checks formatting, lint rules and import order. Add `-- --write` to fix what it can. |
| `npm run typecheck` | Checks the types of the app and the Convex functions |

## Where things are

- `convex/`: database schema and server functions
- `src/routes/`: pages, one file per route
- `src/components/ui/`: shadcn/ui components
- `messages/`: all visible text, in English and German
