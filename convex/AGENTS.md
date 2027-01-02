# Convex

Read the [root instructions](../AGENTS.md) and [stack conventions](../docs/conventions.md) for shared rules.

## Before editing

Before writing Convex code, read `node_modules/convex/docs/what-to-use-when.md` from the repository root, then the relevant guide in `node_modules/convex/docs/`. These guides match the installed version. For local and hosted auth setup, see `node_modules/convex/docs/auth.md`.

Keep dependencies pointing from Convex entry points to `convex/lib/` to `src/lib/`. Define entry points with the builders in `convex/lib/functions.ts` and declare Zod arguments and returns. The owning service alone reads and writes its tables and takes a loaded record when operating on an existing record. Declare backend runtime environment variables in `convex/convex.config.ts`. Use `#/lib/` to import shared code. Keep Paraglide out of Convex dependencies. Convex rejects hyphens in its file names and packages that require `global`.

## Access and data

- Workspace functions use `workspaceQuery`, `workspaceMutation` or `workspaceAction` and the same permission in `allow` and the UI's `can`. Instance admin access grants no workspace access. Instance-only pages live below `/admin`. Scope builders allow access without a workspace only to admins. Use `unauthenticatedQuery` for public functions and return only data anyone can see. Every function that returns or changes private data needs a `seedWorkspace` test that refuses outsiders.
- Use bounded, indexed reads and pagination. Register a `TableAggregate` for counts that would require reading records. Let Convex errors propagate unless recovery requires catching them.
- Keep referenced records archivable. Expose file URLs only to people who can read the record and keep storage IDs server-side. Keep imported reference foods independent from workspace ingredients, and reuse `addFood` to preserve existing ingredient data.
- Keep Better Auth writes to users in `convex/lib/instance.ts` and its user lists in `authTablesQuery` in `convex/betterAuth/`. Keep Better Auth's admin endpoints closed.

## External content

- Load an address that someone typed only with `fetchPublic` in `convex/lib/fetch_page.ts`, which refuses the local network. Keep what it returns as text, and copy files into our storage, never link to them.

## Generated files

- Commit the generated files in `convex/_generated/` and `convex/betterAuth/_generated/`. Never edit them by hand. After a merge conflict take either side and regenerate with `npx convex dev`.
- Change Better Auth options in `convex/lib/auth.ts`, then run `npm run auth:schema` to generate `convex/betterAuth/generatedSchema.ts`. Put app indexes in the adjacent `schema.ts`.

## Changes to stored data

- The app has real data, so a new version has to work with what is stored. Never ask anyone to delete data or to run a command after a deployment.
- What has to change in stored records, or be added for them, is a migration in `convex/migrations.ts`, at the end of `all`. `npm run deploy` runs each one once per Convex, and `npm run dev` does the same for the local one. The migration goes in the pull request that needs it, with a test.
- Convex refuses a schema that stored records don't fit. A new field in an existing table is optional. To make it required, or to remove a field, first deploy a migration that fills or clears it while the schema still allows both, and change the schema in the next pull request.
- A migration may run again after a failure, and the new functions are live before it's done, so both have to cope with records that it has changed and with those it hasn't. Never rename one or change what it does once it's on `main`: add a new one.

## Tests

- Access rules and edge cases of Convex functions go in `convex/*.access.test.ts` and similar, with the helpers in `convex/test.setup.ts`.
- Test files in `convex/` have two dots in the name, or Convex deploys them.
- Seed tests through application functions. The first `signUp` creates the instance admin.
