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

## Chat

- The AI answers in a Convex action, `convex/chatAnswers.ts`, with `chat()` of TanStack AI. A mutation saves the message and starts a run first, so that people see it at once. Closing the page doesn't stop an answer.
- An action that uses an adapter gets a file of its own in `convex/`. Each function loads its whole file, and the SDKs of the providers would slow down every query next to it.
- A run (`chatRuns`) is one answer. While it's written, `saveStream` keeps it in pieces (`chatPieces`), and everyone reads those with a query. `settleRun` ends every run: it saves the text, sets the outcome and removes the pieces in one mutation. `checkRun` ends a run whose action broke off.
- Messages are stored as the `ModelMessage` of TanStack AI, through `convexPersistence`.
- What the AI reads has layers, from what stays the same to what changes, because providers charge less for a beginning they have read before. First the rules in `convex/lib/ai/prompts/`, one file per prompt, then the workspace in `contextBlock`, then the messages. Nothing that changes with the time or the person goes into the first two.
- Who sent a message and when stands in a line before it, from `sentLine`. It's made from what is stored with the message, only for the call, and always comes out the same.
- A tool is a `convexTool` in `convex/lib/ai/tools/`, one file per feature: a description around one of our public functions, with the same schemas. Its name goes into `chatToolSchema`, with a label. `kind` says whether it runs at once: `bulkWrite` and `destroy` ask first, and `write` counts towards the 5 changes that an answer may make without asking. `toResult` leaves out what the AI doesn't need, such as addresses of photos.
- A tool that asks first also needs an entry in `toolSubjects` in `src/lib/ai/tool-subjects.ts`, which names the records on its card.
- An answer that asks something ends there, and its tool call has no result yet. `convex/lib/chat_questions.ts` is the only place that gives such a call a result, or starts the run that goes on after a yes. That run points to the one that asked with `continues`.
- A tool without a function of ours, such as `ask_user`, goes into `talkingTools`.
- Search is the provider's own, in `convex/lib/ai/search.ts`, and only for models with the ability `search`. `withEarlierSearches` turns old searches into plain tool calls for providers that can't read them. `sourcesOf` reads what a search found, and `AnswerSources` lists it below the answer.
- Every field of a schema that a tool uses has a `.describe()`. An id takes its description as the second argument of `idField`.
- A mutation of a tool gets a `toolCall`. Then `withUndo` keeps the old version of every record it changes in `chatActions`, and the audit fields name the model. A table whose records can be undone has an entry in `undoable` in `convex/lib/undo.ts`, which says when one is still used.
- An error of a provider becomes one of our codes in `convex/lib/ai/failures.ts`, which the chat shows with a button to go on.
- `MessageParts` shows what the AI wrote, with one component per type of part. A new type is one more case in it.
- A mention in a message is a Markdown link such as `[Garlic](soffritto://ingredients/<id>)`, which only `src/lib/mentions.ts` writes and reads. A new kind of record adds its path there, and to `factsOf` in `convex/lib/mentions.ts` what the AI should know of it.
- A message holds the ids of its files in `fileIds`. `readFiles` in `convex/lib/ai/files.ts` adds them for the call only, the newest first up to a limit, and names those that the model can't read. `readableTypes` in `src/lib/ai/features.ts` is the only place that says what a model can read.
- Text of the AI is shown with `Markdown`, which loads no pictures, because their address could carry what was said to another server.
- A page that fills the screen has `data-fills-screen` on its `main`.
- Tests never call a real model: `serveAi` in `convex/test.setup.ts` writes scripted answers, and in end-to-end tests the question decides about the answer, in `e2e/setup/ai-server.ts`.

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
