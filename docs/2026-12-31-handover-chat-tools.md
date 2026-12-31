# Handover: tools in the chat

**Goal**: The AI in the chat can work with the workspace, but asks before big changes, and everything it changed can be undone. This is the issue [Let the chat use tools, with approval and undo](https://github.com/Dan6erbond/soffritto/issues/80), plus the search part of [issue 82](https://github.com/Dan6erbond/soffritto/issues/82).

**State**: Approvals, questions with choices, suggested messages and web search are built, in the draft pull request [Let the chat ask first, ask questions, suggest replies and search the web](https://github.com/Dan6erbond/soffritto/pull/106). It builds on [pull request 97](https://github.com/Dan6erbond/soffritto/pull/97), the chat itself. Lint, types, the check for duplicates and the function tests pass. No real AI provider has been tried yet.

**Next**: Try it with a real model, then fix what that shows.

**Needs you**: Try the steps in the pull request with your own key, and merge pull request 97 first.

Badges: 🔴 needs you, 🟡 open, ⚪ out of scope, ✅ done.

## Tasks

### 🔴 Try the tools with a real model

**Status**: needs you

**Why**: All tests use scripted answers. They can't show whether a model picks the right tool, suggests messages worth sending, or whether each provider accepts its search tool.

**How**: Follow "Try it" in the pull request. `AI_KEY=… AI_MODEL=anthropic/claude-sonnet-5.6 npm run test:model` also asks a real model six questions through OpenRouter, including one with an instruction hidden in an ingredient. It costs a little and has never run.

### 🟡 Move the scripted answers to aimock

**Status**: open

**Why**: The user decided that aimock (`@copilotkit/aimock`), a ready-made mock for AI providers, replaces `e2e/setup/ai-server.ts`. It's in commit 36b7980 of [Connect AI providers to a workspace](https://github.com/Dan6erbond/soffritto/pull/91), the lowest branch. It isn't merged here, because there was no time left to test it.

**How**:

1. Wait until the chat feedback session has merged it into `claude/ai-chat-79` and moved the shared answers. Then merge that branch into this one and run `npm install`.
2. Move this branch's answers, and put them before the catch-all, because the first match wins:
   - `Which leek`: `ai.on({ userMessage: "Which leek", hasToolResult: false }, { toolCalls: [{ name: "ask_user", arguments: { … } }] })`. Without `hasToolResult: false`, the same call repeats forever.
   - `Suggest something`: a response with `content` and `toolCalls` together.
   - `Archive <id>`: the id comes from the question, so the response is a function, `(request) => ({ toolCalls: [ … ] })`. Nobody has tried a function as a response yet.
3. Run the chat's tests through the shared queue, then push once: `bash "$(git rev-parse --git-common-dir)/e2e-queue.sh" npm run test:e2e -- e2e/chat.spec.ts`

### 🟡 Test the list of sources in the browser

**Status**: open

**Why**: The function tests cover what each provider reports, but no browser test shows the list. The stand-in for AI providers has no web search.

**How**: Once aimock is in, give a text response web citations (`FixtureUrlCitation` in its types), which nobody has tried yet. Then check **Sources** below the answer.

### 🟡 Look at the cards and the faded suggestion

**Status**: open

**Why**: Nobody has seen them on a screen yet. The end-to-end tests passed on GitHub, but no local run got as far as the pictures. The last one, in Edge, stopped while creating the first account, which took longer than the 5 seconds allowed.

**How**: With Docker running, `E2E_SCREENSHOTS=on npm run test:e2e -- chat.spec.ts` saves pictures named `approval`, `question` and `suggestion` in `e2e/.output`.

### 🟡 Show the model next to the person in `UserAvatar`

**Status**: open

**Why**: The issue asks for it. Records already store which model changed them, but no page on this branch shows who changed a record, so there's no place for it yet.

### ⚪ Load tools only when they're needed

**Status**: out of scope

**Why**: The issue leaves this off until there are many tools.

### ⚪ Tools for recipes

**Status**: out of scope

**Why**: Recipes don't exist on this branch. A new tool is a file in [`convex/lib/ai/tools/`](../convex/lib/ai/tools/), and `AGENTS.md` lists what else it needs.

### ✅ ~~Ask before archiving, or changing more than five things~~

**Status**: done

<details>
<summary>How it works</summary>

[`convex/lib/chat_questions.ts`](../convex/lib/chat_questions.ts) is the only place that answers an open tool call. After a yes it starts a new run, with the rights of the person who said yes. The names on the card come from [`src/lib/ai/tool-subjects.ts`](../src/lib/ai/tool-subjects.ts).

</details>

### ✅ ~~Ask questions with choices~~

**Status**: done

<details>
<summary>How it works</summary>

The tool is `ask_user`. A tapped choice becomes the result of the tool call, and a typed answer works too. The buttons are in [`src/components/chat/tool-question.tsx`](../src/components/chat/tool-question.tsx).

</details>

### ✅ ~~Suggest the next message~~

**Status**: done

<details>
<summary>How it works</summary>

The tool is `suggest_reply`, and the answer ends with it, so it needs no further call to the model. [`src/components/chat/suggestion-plugin.tsx`](../src/components/chat/suggestion-plugin.tsx) shows it as faded text in the message box. Tab or the right arrow takes it.

</details>

### ✅ ~~Search the web, with sources~~

**Status**: done

<details>
<summary>How it works</summary>

[`convex/lib/ai/search.ts`](../convex/lib/ai/search.ts) turns on the provider's own search for models with the ability `search`. The same file rewrites old searches for providers that can't read them. [`answer-sources.tsx`](../src/components/chat/answer-sources.tsx) lists the pages below the answer, with the `Sources` component of AI Elements.

</details>

## Decided by the user

- **Suggestions** are faded text in the message box, and only when there's an obvious next step.
- **Web search** is ticked by an owner for each model. There's no switch in the chat.
- **Sources** are listed below the answer, with the component of AI Elements and only a small mapper of our own.

## Files shared with the chat feedback work

Pull request 97 is still changing, and this branch touches three files it owns, so conflicts are most likely there:

- [`message-editor.tsx`](../src/components/chat/message-editor.tsx) mounts the suggestion and uses it as the placeholder
- [`message-box.tsx`](../src/components/chat/message-box.tsx) passes the suggestion on
- [`models-form.tsx`](../src/components/ai/models-form.tsx) offers the ability to search only for providers that have it

The reasons for the decisions are in the pull request, under "Decisions".
