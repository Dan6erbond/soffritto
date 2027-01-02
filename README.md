# Soffritto

A shared kitchen app for recipes, groceries and planning meals together. The current code includes workspaces, ingredients, reference food imports and recipes.

Built with [TanStack Start](https://tanstack.com/start), [Convex](https://www.convex.dev), [shadcn/ui](https://ui.shadcn.com) and [Paraglide](https://inlang.com/m/gerre34r/library-inlang-paraglideJs) for English and German.

## Project documentation

- [Product direction](docs/product.md) describes the kitchen workflows and links to the backlog.
- [Stack conventions](docs/conventions.md) explains adopted patterns and links to code examples.
- [SOUL.md](SOUL.md) describes how maintainers and contributors make technical decisions.
- [AGENTS.md](AGENTS.md) gives repository instructions and verification requirements.

## Getting started

You need Node.js 22 or later.

```bash
npm install
npm run dev
```

You need no Convex account: the first run downloads Convex and sets it up on your machine, without asking anything. The command then:

1. writes the Convex URLs to `.env.local`
2. starts the app on http://localhost:3000, or the next free port
3. sets the app's address as `SITE_URL` in Convex, and creates the secrets there that it doesn't have yet, `BETTER_AUTH_SECRET` and `AI_KEYS_SECRET`

For parallel worktrees, run `npm run dev` in each and open the localhost URL Vite prints. Each worktree's local Convex uses its own data and free ports. Sign-in cookies are scoped by the app port, so you can stay signed in to both worktrees in the same browser.

The first person who opens a new instance creates the first account, which becomes its admin. Everyone after that signs up as usual.

To use another Convex, choose it before the first `npm run dev`, or clear the Convex values in `.env.local` first:

- With a Convex account, run `npx convex dev --configure`, and stop it once it says that the functions are ready.
- With a Convex you host yourself, set the two `CONVEX_SELF_HOSTED_` values from `.env.example` and the two `VITE_CONVEX_` values in `.env.local`.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts Convex and the app, and reloads on changes. Sets up a local Convex if none is chosen yet. |
| `npm run build` | Builds the app. `VITE_CONVEX_URL` and `VITE_CONVEX_SITE_URL` must be set, in `.env.local` or the environment. |
| `npm run deploy` | Builds the app and deploys the Convex functions. See [Deploying](#deploying). |
| `npm run auth:schema` | Writes the tables that sign-in needs to `convex/betterAuth/generatedSchema.ts`, after a change to the options of Better Auth |
| `npm run generate` | Writes the texts and the list of routes, `src/paraglide` and `src/routeTree.gen.ts`, which Git ignores. The other commands run it when they need it. |
| `npm run check` | Checks formatting, lint rules and import order. Add `-- --write` to fix what it can. |
| `npm run duplicates` | Lists copied code, and fails if there is more than 3% |
| `npm run typecheck` | Checks the types of the app and the Convex functions |
| `npm run test` | Runs the fast tests of the Convex functions and shared logic |
| `npm run test:e2e` | Runs the end-to-end tests. See below. |

## Function tests

Tests such as `convex/users.access.test.ts` run Convex functions without a browser or a server. Use them for access rules and edge cases. `convex/test.setup.ts` has the helpers: `setupConvex` gives you an empty Convex, and `signUp` a client that acts as a new user.

## End-to-end tests

The tests use the built app in a real browser. Each run starts its own Convex in a container on free ports and removes it afterwards, so your development data stays untouched. You need [Docker](https://docs.docker.com/get-started/get-docker/) running, and the browser once:

```bash
npx playwright install chromium
npm run test:e2e
```

On Windows on ARM, the tests use installed Microsoft Edge by default, so you can skip the Chromium install. Set `E2E_BROWSER_CHANNEL` to choose another installed browser channel.

Add `-- --ui` to watch the tests, or a file name to run only that file. After a failure, `npx playwright show-report e2e/.output/report` shows what happened.

In a test, use `test` from `e2e/fixtures.ts`. Its `user` is a new account for that test, already signed in.

CI splits the suite into three shards with one worker and one Convex instance per shard. GitHub Actions merges the reports and produces an `e2e-timings` artifact after a successful run. To refresh the durations used for balancing, replace `e2e/timings.json` with the artifact's `timings.json` and commit it.

## Deploying

`npm run deploy` works with any Convex: set `CONVEX_DEPLOY_KEY`, or the two `CONVEX_SELF_HOSTED_` values, and `SITE_URL` to the address of the app. It builds the app for that Convex, deploys the functions, and sets `SITE_URL`, `BETTER_AUTH_SECRET` and `AI_KEYS_SECRET` in Convex, and runs the migrations in `convex/migrations.ts` that haven't run there yet. An existing secret is kept.

`AI_KEYS_SECRET` encrypts the keys of the AI providers that people connect. If it's lost or changed, they have to enter their keys again.

AI providers must have a public `https` address. If you run one at home, such as Ollama, allow private addresses in your Convex: `npx convex env set AI_ALLOW_PRIVATE_ADDRESSES true`. Then every owner of a workspace can make Convex call addresses in your network.

If the stored data doesn't fit the new schema, the deployment fails. With `npm run deploy -- --reset-on-schema-mismatch`, it **deletes all data in that Convex**, accounts included, and tries again.

On Vercel, `vercel.json` runs this for you, with the reset turned on for previews only. If a production deployment doesn't fit the stored data, it fails and the data stays. The project needs:

- the [Convex integration](https://vercel.com/marketplace/convex), which gives builds access to Convex. Production has one Convex, and each other branch gets its own. Without the integration, add `CONVEX_DEPLOY_KEY` yourself: a production key for the Production environment, and a preview key for the Preview environment.
- **Enable access to System Environment Variables**, in the project's environment variables. The addresses come from there, so you don't need `SITE_URL`.

## Where things are

- `convex/`: database schema and server functions, with their logic in `convex/lib/`
- `src/lib/`: data model and shared logic
- `src/routes/`: pages, one file per route
- `src/components/ui/`: shadcn/ui components
- `e2e/`: end-to-end tests
- `messages/`: all visible text, in English and German
