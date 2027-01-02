# Soffritto

Read [SOUL.md](SOUL.md) before planning, reviewing, delegating, or implementing work. It explains how we make technical decisions and write GitHub issues. The technical conventions below describe decisions already made.

## Libraries first

If a library covers roughly 80% or more of what you need, prefer it to writing your own. Look at the installed packages first, such as TanStack, Convex components, `convex-helpers`, Zod, shadcn/ui and Dice UI, then at well-known ones, such as `usehooks-ts`. Discuss new library choices with the maintainer as described in [SOUL.md](SOUL.md).

## Before editing

Use [the stack conventions](docs/conventions.md) when changing a feature. They cover schemas, forms, rich text, lists, routes, shared UI, access and jobs. Read the relevant section and its code examples before editing in that area. [Product direction](docs/product.md) links to the backlog.

Before working on the backend, read [convex/AGENTS.md](convex/AGENTS.md). Declare app runtime environment variables in `src/lib/env.ts` and import generated Convex bindings through `#convex/`.

## Registry files

Keep shadcn/ui and Dice UI registry files updatable. Follow the [registry exceptions](docs/conventions.md#shared-ui-behavior). Keep Lexical and all `@lexical/*` packages on the same exact version.

## App guardrails

Use English for code and comments. Comments explain surprising reasons. Put visible text in both message catalogs. Use theme colors and container queries. Name icon-only controls with `IconTooltip`. Confirm irreversible actions with `ConfirmDialog`. Extract reusable behavior at its first use. Keep feature data, labels and wiring in the feature. Follow the decision workflow in SOUL.md before introducing a new shared API.

## AI

- A type of AI provider is an entry in `aiProviderTypeSchema` and `src/lib/ai/providers.ts`, an adapter in `convex/lib/ai/adapters.ts` and a model list in `convex/lib/ai/models.ts`. What its list doesn't report stays missing, and an owner fills it in.
- `adapterFor` turns a picked model into an adapter for `chat()`.
- An AI feature is an entry in `aiFeatureSchema` and `src/lib/ai/features.ts`, with a label and icon. It's off until an owner picks its models, which are in `workspace.aiFeatures`. Never fall back to the model of another feature, because every call costs money.
- A key of someone else's service is stored with `encryptSecret`, for one use that `usedFor` names, and only an action opens it. No query returns it, not even encrypted.
- Before calling an address that people typed in, use `requireAllowedAddress`, and never follow a redirect.

## End-to-end tests

- Test user workflows in `e2e/`. Seed through application functions with `convexAs`. The first account is the instance admin, created by `e2e/instance.setup.ts`.
- Find elements by role or label. Retry a click that opens something until it is open.
- Use `screenshot(page, "name")` from `e2e/screenshot.ts` with `E2E_SCREENSHOTS=on`. The call stays in the test and does nothing with screenshots off. `E2E_VIDEO=on` records a video, and `E2E_SLOWMO=100` slows each step. Open the app by hand for checks that do not belong in a test.
- An AI provider in end-to-end tests is `serveAi` in `e2e/setup/ai-server.ts`, made with aimock (`@copilotkit/aimock`). Add answers to it instead of writing another stand-in.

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
