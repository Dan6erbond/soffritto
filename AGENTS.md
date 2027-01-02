# Soffritto

Read [SOUL.md](SOUL.md) before planning, reviewing, delegating, or implementing work. It explains how we make technical decisions and write GitHub issues. The technical conventions below describe decisions already made.

## Libraries first

If a library covers roughly 80% or more of what you need, prefer it to writing your own. Look at the installed packages first, such as TanStack, Convex components, `convex-helpers`, Zod, shadcn/ui and Dice UI, then at well-known ones, such as `usehooks-ts`. Discuss new library choices with the maintainer as described in [SOUL.md](SOUL.md).

## Before editing

Use [the stack conventions](docs/conventions.md) when changing a feature. They cover schemas, forms, rich text, lists, routes, shared UI, access and jobs. Read the relevant section and its code examples before editing in that area. [Product direction](docs/product.md) links to the backlog.

Keep dependencies pointing from Convex entry points to `convex/lib/` to `src/lib/`. Define Convex entry points with the builders in `convex/lib/functions.ts` and declare Zod arguments and returns. The owning service alone reads and writes its tables and takes a loaded record when operating on an existing record. Keep runtime environment declarations in `src/lib/env.ts` and `convex/convex.config.ts`. Convex uses `#/lib/`, and the app imports generated Convex code through `#convex/`. Keep Paraglide out of Convex dependencies. Convex rejects hyphens in its file names and packages that require `global`.

## Access and data

- Workspace functions use `workspaceQuery`, `workspaceMutation` or `workspaceAction` and the same permission in `allow` and the UI's `can`. Instance admin access grants no workspace access. Instance-only pages live below `/admin`. Scope builders allow access without a workspace only to admins. Use `unauthenticatedQuery` for public functions and return only data anyone can see. Every function that returns or changes private data needs a `seedWorkspace` test that refuses outsiders.
- Use bounded, indexed reads and pagination. Register a `TableAggregate` for counts that would require reading records. Let Convex errors propagate unless recovery requires catching them.
- Keep referenced records archivable. Expose file URLs only to people who can read the record and keep storage IDs server-side. Keep imported reference foods independent from workspace ingredients, and reuse `addFood` to preserve existing ingredient data.
- Keep Better Auth writes to users in `convex/lib/instance.ts` and its user lists in `authTablesQuery` in `convex/betterAuth/`. Keep Better Auth's admin endpoints closed.

## External content

- Load an address that someone typed only with `fetchPublic` in `convex/lib/fetch_page.ts`, which refuses the local network. Keep what it returns as text, and copy files into our storage, never link to them.

## Generated and registry files

- Commit the generated files in `convex/_generated/` and `convex/betterAuth/_generated/`. Never edit them by hand. After a merge conflict take either side and regenerate with `npx convex dev`.
- Change Better Auth options in `convex/lib/auth.ts`, then run `npm run auth:schema` to generate `convex/betterAuth/generatedSchema.ts`. Put app indexes in the adjacent `schema.ts`.
- Keep shadcn/ui and Dice UI registry files updatable. Follow the [registry exceptions](docs/conventions.md#shared-ui-behavior). Keep Lexical and all `@lexical/*` packages on the same exact version.

## App guardrails

Use English for code and comments. Comments explain surprising reasons. Put visible text in both message catalogs. Use theme colors and container queries. Name icon-only controls with `IconTooltip`. Confirm irreversible actions with `ConfirmDialog`. Extract reusable behavior at its first use. Keep feature data, labels and wiring in the feature. Follow the decision workflow in SOUL.md before introducing a new shared API.

## Changes to stored data

- The app has real data, so a new version has to work with what is stored. Never ask anyone to delete data or to run a command after a deployment.
- What has to change in stored records, or be added for them, is a migration in `convex/migrations.ts`, at the end of `all`. `npm run deploy` runs each one once per Convex, and `npm run dev` does the same for the local one. The migration goes in the pull request that needs it, with a test.
- Convex refuses a schema that stored records don't fit. A new field in an existing table is optional. To make it required, or to remove a field, first deploy a migration that fills or clears it while the schema still allows both, and change the schema in the next pull request.
- A migration may run again after a failure, and the new functions are live before it's done, so both have to cope with records that it has changed and with those it hasn't. Never rename one or change what it does once it's on `main`: add a new one.

## Tests

- Access rules and edge cases of Convex functions go in `convex/*.access.test.ts` and similar, with the helpers in `convex/test.setup.ts`. What someone does in the app goes in `e2e/`.
- Test files in `convex/` have two dots in the name, or Convex deploys them.
- Create data by calling our own functions, never by writing to tables. In end-to-end tests, `convexAs` calls them.
- The first account of an instance is its admin. In the function tests that's the first `signUp`, and in the end-to-end tests the `admin` that `e2e/instance.setup.ts` creates before all others.
- In end-to-end tests, find elements by their role or label, as a person would. Retry a click that opens something until it's open.



- To see how something looks, call `screenshot(page, "name")` from `e2e/screenshot.ts` in the end-to-end test and run that file with `E2E_SCREENSHOTS=on`. Without it, the call does nothing, so it stays in the test. `E2E_VIDEO=on` records a video, and `E2E_SLOWMO=100` slows each step down. Open the app by hand only for what doesn't belong in a test.

## Before you finish

Run `npm run check`, `npm run typecheck`, `npm run duplicates` and `npm run test`, and `npm run test:e2e` when the change can be seen in the app. All visible text goes in `messages/`, in English and German.

<!-- intent-skills:start -->
## Skill Loading

Use the repository’s installed Intent. If it is unavailable, report the missing dependency instead of downloading a replacement.
Before editing files for a substantial task:
- Run `npm exec --no -- intent list` from the workspace root to see available local skills.
- If a listed skill matches the task, run `npm exec --no -- intent load <package>#<skill>` before changing files.
- Use the loaded `SKILL.md` guidance while making the change.
- Monorepos: when working across packages, run the skill check from the workspace root and prefer the local skill for the package being changed.
- Multiple matches: prefer the most specific local skill for the package or concern you are changing; load additional skills only when the task spans multiple packages or concerns.
<!-- intent-skills:end -->

<!-- BEGIN:convex-agent-rules -->

## This is NOT the Convex you know

<!-- prettier-ignore -->
This version of Convex may differ from your training data: APIs, conventions and
recommended components may all have changed. Before writing any Convex code,
read `node_modules/convex/docs/what-to-use-when.md` first, then the relevant
guide in `node_modules/convex/docs/`. They match the installed version.

<!-- prettier-ignore -->
If your user has no Convex account, `npx convex dev` runs a backend on this
machine only. To put the app online without an account, follow
`node_modules/convex/docs/auth.md`.

`npx convex dev` adds this block back if it's removed, so commit it with your
work.

<!-- To turn this off, run npx convex ai-files disable. -->
<!-- END:convex-agent-rules -->
