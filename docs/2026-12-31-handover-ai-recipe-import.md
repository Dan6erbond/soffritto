# Handover: import recipes from text, photos and PDFs

**Goal**: get [Import recipes from text, photos and PDFs (#83)](https://github.com/Dan6erbond/soffritto/issues/83) ready to build.

**State**: the issue is updated with Ravi's decisions of 31 December 2026. The web search for links that can't be opened is an issue of its own, [Import a recipe with web search when its link can't be opened (#112)](https://github.com/Dan6erbond/soffritto/issues/112). Nothing is built.

**Next**: once the pull requests of the chat and of the recipes are merged into `main`, build #83 on `main`, then #112.

**Needs Ravi**: merge the two stacks, and settle the two open tasks below.

Badges: 🔴 needs Ravi, 🟠 blocked, 🟡 open.

## Decisions

- **An import is a background job.** Ravi suggested it, so that closing the page doesn't stop an import. A new table, `recipeImports`, points to the job and holds the input and the recipe read so far. It's deleted after a day, and only the person who started the import sees it.
- **The AI looks up ingredients itself**, although the import from a link already matches names without AI. That code still reads the amounts, and matches what the AI leaves open.
- **The AI chooses the tags.** It gets a tool that lists the tags of the workspace, and may add new ones.
- **The import box switches between link, text and files**, with an explicit "Import with AI" button.
- **Owners pick several models.** If the first one fails, people choose another one from a menu.
- **The files stay as the source of the recipe, "Stop" keeps what was read, and unsure lines get the existing "Check" badge.**
- **It's built after the merges**, not on a branch that combines both stacks. A trial merge of the chat (`claude/ai-chat-79`) with the recipes (`claude/project-thread-x4thv6-step-kinds`) had conflicts in 18 files.

## Tasks

### 🔴 Confirm that the tag setting doesn't limit the AI

**Status**: needs decision

[Choose which tags an imported recipe brings (#109)](https://github.com/Dan6erbond/soffritto/pull/109) adds a setting for the workspace, which by default fills in only tags that exist. Ravi said that the AI should choose for itself which tags to add, so #83 lets it add new ones whatever the setting says. The setting then counts only for links. The alternative is that the AI follows the setting too, and its new tags are only offered.

### 🔴 Update the order of work in the epic

**Status**: needs decision

The epic [AI chat (#77)](https://github.com/Dan6erbond/soffritto/issues/77) says that the import can run in parallel to the chat, because it doesn't need it. That's no longer true: it uses the chat's `saveStream`, tools and files. The epic also doesn't mention #112 yet. It wasn't changed, because this session was only asked to update #83.

### 🟠 Build the import from text, photos and PDFs

**Status**: blocked

It waits for the merges. These parts of the code need a change, which the issue describes:

- `startJob` in `convex/lib/jobs.ts` allows one running job per kind and workspace, and `listJobs` shows only the latest of each kind to every member
- `serverTool` in `convex/lib/ai/convex_tool.ts` needs the run of a chat
- `recipeFromDraft` in `src/lib/recipes/from-draft.ts` makes new ids on every call, so filling in live needs stable ones
- `hasModelMenu` in `src/lib/ai/features.ts` is off for recipe import

### 🟠 Build the web search for links that can't be opened

**Status**: blocked

It waits for #83, and for the web search in [Let the chat ask first, ask questions, suggest replies and search the web (#106)](https://github.com/Dan6erbond/soffritto/pull/106).
