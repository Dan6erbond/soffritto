# Handover: import recipes from text, photos and PDFs

**Goal**: get [Import recipes from text, photos and PDFs (#83)](https://github.com/Dan6erbond/soffritto/issues/83) ready to build.

**State**: the issue is updated with Ravi's decisions of 31 December 2026. The web search for links that can't be opened is an issue of its own, [Import a recipe with web search when its link can't be opened (#112)](https://github.com/Dan6erbond/soffritto/issues/112). Nothing is built.

**Next**: once the pull requests of the chat and of the recipes are merged into `main`, build #83 on a new branch from `main`, then #112. The branch with this handover holds no code.

**Needs Ravi**: merge the two stacks, and answer the two small questions about the jobs button below. Neither holds up the start, because each has a recommendation.

Badges: 🔴 needs Ravi, 🟠 blocked, ✅ done.

## Decisions

- **An import is a hidden chat.** Ravi suggested it: `chats` gets a `purpose`, and an import uses the chat's messages, runs and pieces. It goes on after the page is closed, only the person who started it sees it, and it's deleted after a day. This replaces the earlier plan of a table `recipeImports` with a Workflow job, which would have needed its own way to stop, notice failures and try again.
- **The AI looks up ingredients itself.** Ravi chose this over leaving it to the import from a link, which matches names without AI, because the AI may find unusual names better. It costs more calls and needs a limit of turns. That code still reads the amounts, and matches what the AI leaves open.
- **The AI chooses the tags.** It gets a tool that lists the tags of the workspace, and may add new ones. The setting from [Choose which tags an imported recipe brings (#109)](https://github.com/Dan6erbond/soffritto/pull/109) counts only for links.
- **The import box switches between link, text and files**, with an explicit "Import with AI" button, because Ravi wants people to control when the AI is used. A link is still read without AI first.
- **Owners pick several models.** If the first one fails, people choose another one from a menu. So nobody has to pick a model for an import that works.
- **The web search for links that can't be opened is an issue of its own.** The import works without it, and doesn't have to wait for the web search of the chat.
- **The files stay as the source of the recipe, "Stop" keeps what was read, and unsure lines get the existing "Check" badge.**
- **It's built after the merges**, not on a branch that combines both stacks. A trial merge of the chat (`claude/ai-chat-79`) with the recipes (`claude/project-thread-x4thv6-step-kinds`) had conflicts in 18 files. This way they are solved once, and the pull request shows only the import.

## Tasks

### 🔴 Decide how long a finished import stays in the jobs button

**Status**: needs decision

The button in the header disappears once a job has finished. Someone who closed the page would then not find their import again. #83 plans that a finished import stays in the button until its recipe is saved, or until it's deleted after a day. Ravi hasn't confirmed this.

**Recommendation**: keep it as planned.

### 🔴 Decide what hiding a failed import does

**Status**: needs decision

People can hide a failed job, which sets `dismissedAt` on it. A chat has no such field, and #83 doesn't say what happens with a failed import.

**Recommendation**: hiding a failed import deletes it. It needs no new field, and the import would be gone after a day anyway.

### ✅ ~~Confirm that the tag setting doesn't limit the AI~~

**Status**: done

**Reason**: Ravi confirmed on 31 December 2026 that the AI chooses the tags, whatever the workspace's setting says. #83 says so.

### ✅ ~~Update the order of work in the epic~~

**Status**: done

**Reason**: the epic [AI chat (#77)](https://github.com/Dan6erbond/soffritto/issues/77) now says that #83 comes after the chat's files, and that #112 follows #83. #112 is also one of its sub-issues.

### 🟠 Build the import from text, photos and PDFs

**Status**: blocked

It waits for the merges. First steps:

1. Start a new branch from `main`
2. Make sure it has the commits `6ecc46b` (screenshots, videos and slow motion in the end-to-end tests) and `cced594` (run those tests in Edge on Windows on ARM). `git cherry-pick` whichever is missing. The second is on the branch `claude/chat-tools-80-e8763f`.
3. Check the sketch with `mergedStream` in #83 against the installed version of `convex-helpers`. It comes from reading the package and was never run.

These parts of the code need a change, which the issue describes:

- `requireChat` in `convex/lib/chats.ts` and `requireRun` in `convex/lib/chat_runs.ts` let every member in, but an import belongs to one person
- the query for the chat list in `convex/lib/chats.ts` needs an index with the purpose
- `saveFiles` in `convex/lib/files.ts` accepts only fresh uploads or files that the recipe has, not those of an import
- `listJobs` in `convex/lib/jobs.ts` reads only `jobs`. Ravi decided to merge it with the imports through `mergedStream` of `convex-helpers`.
- `needsAttention` in `src/lib/jobs.ts` hides what has finished, but a finished import has to stay until its recipe is saved
- `recipeFromDraft` in `src/lib/recipes/from-draft.ts` makes new ids on every call, so filling in live needs stable ones
- `hasModelMenu` in `src/lib/ai/features.ts` is off for recipe import

### 🟠 Build the web search for links that can't be opened

**Status**: blocked

It waits for #83, and for the web search in [Let the chat ask first, ask questions, suggest replies and search the web (#106)](https://github.com/Dan6erbond/soffritto/pull/106).
