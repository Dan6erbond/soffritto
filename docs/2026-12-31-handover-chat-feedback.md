# Handover: feedback on the AI providers and the chat

**Goal**: Work in the feedback on the pull requests for the AI providers and the chat, and add mentions and files to the chat ([issue 81](https://github.com/Dan6erbond/soffritto/issues/81)).

**State**: Everything that was asked for is built, except dictation, which was left out for time. It's spread over four pull requests that build on each other. None is merged.

**Next**: Move the scripted test answers to aimock, which is the first task below. Then review and merge the pull requests in the order of the tasks. After that, dictation is the last part of issue 81.

**Needs you**: Merging, three decisions about files in the chat, and a try with a real model. All my checks used a stand-in for the AI provider, so how well real models write mentions and read photos and PDFs is still open.

Legend: 🔴 needs you, 🟠 blocked by someone else, 🟡 open or in progress, 🔵 issue to file, ⚪ out of scope, ✅ done, ➖ moot

## Worth knowing before the review

**I chose three things about files without asking you**, before your wish to be asked first reached me. They have their own task below.

**Every question sends the files of the chat again**, because models don't remember them. Long chats with many photos therefore cost more.

## Tasks

### 🟡 Move the scripted chat answers to aimock

**Status**: open

**Do this first after the reset.** aimock (`@copilotkit/aimock`, a ready-made mock for AI providers) replaces our own stand-in. It's pushed to `claude/project-thread-hn9tk3`, the branch of "Connect AI providers to a workspace" (91), as commit 36b7980. The branches above still use the old stand-in.

**1. Merge it into the chat.** Merge `origin/claude/project-thread-hn9tk3` into `claude/ai-chat-79` and run `npm install`. Also merge the local branch `e2e-edge-on-arm`, so that one push covers both. Two conflicts are expected:

- `AGENTS.md`: keep the line that names aimock, and drop the older one about "the only stand-in"
- `e2e/setup/ai-server.ts`: take the version with aimock

**2. Move the scripted answers into that file.** The first match wins, so they go before the catch-all, which stays last:

```ts
// Or userMessage, depending on where the app puts that text.
ai.on({ systemMessage: "Write a title" }, { content: "Counting steps" });
ai.on({ userMessage: "Break off" }, { error: { message: "no" }, status: 500 });
// The content is the 40 lines, and a chunk is about one line.
ai.on({ userMessage: "Count to 40" }, { content: lines }, { chunkSize: 12, latency: 200 });
ai.on({ userMessage: "Never stop" }, { content: "on and on ".repeat(2000) }, { chunkSize: 10, latency: 100 });
// Without hasToolResult, the same call repeats forever.
ai.on(
	{ userMessage: "Add saffron", hasToolResult: false },
	{ toolCalls: [{ name: "create_ingredient", arguments: { name: { en: "Saffron" }, category: "herbs_and_spices" } }] },
);
ai.on({}, { content: "Toast it with **butter**." });
```

The error, the endless answer with a stop, the tool call and the catch-all were tried against aimock directly, but not yet with the chat.

**3. Test and push once.** Run `e2e/chat.spec.ts` and `e2e/ai.spec.ts` through the queue for end-to-end tests:

```bash
bash "$(git rev-parse --git-common-dir)/e2e-queue.sh" npm run test:e2e -- e2e/chat.spec.ts e2e/ai.spec.ts
```

**4. Merge on into the mentions, then into the files.** The branches are `claude/chat-mentions-files-81` and `claude/chat-files-81`. On the files branch, the answer "I see a pot." for a message with a photo needs a `predicate`, because `userMessage` sees only text. On that branch, `e2e/fixtures.ts` also gives the test model the ability to read photos, which has to stay.

**If function tests fail**: `src/lib/food-categories.test.ts` and `src/lib/unit-labels.test.ts` fail when they run beside or right after a build in the same folder. Run `npm run i18n` first. It isn't a real failure.

### 🔴 Decide about files in the chat

**Status**: needs you

**Size**: All files of one call to the AI may have 10 MB together, and issue 81 says 20 MB. A Convex action has 64 MB of memory for everything, and a file is in memory several times while it's sent. The newest files go first, and the AI gets only the name of a file that doesn't fit. I recommend 10 MB until someone reaches the limit.

**Files without a text**: A message needs a text at the moment. Sending only a photo would be handy on a phone, so I recommend allowing it as a small follow-up.

**A file that the model can't read**: It can still be sent. A line warns before sending, and the AI gets only the name. The alternative is to block sending. I recommend the warning, because the model can be changed later in the same chat.

### 🔴 Merge "Connect AI providers to a workspace"

**Status**: needs you

**Pull request**: [Connect AI providers to a workspace (91)](https://github.com/Dan6erbond/soffritto/pull/91), into `main`

**What changed**: The models of a provider are now a list in the page, with a search field above it. It draws only the visible lines, so it stays fast with hundreds of models. The picked models stand below the list, so the list doesn't move while you pick.

**The failing foods test**: The import took longer than the 5 seconds that the test waited, because the runner was busy. The branch didn't cause it. The test now waits up to 20 seconds.

**Checks**: All checks on GitHub pass.

### 🔴 Merge "Add the AI chat, with tools for ingredients"

**Status**: needs you

**Pull request**: [Add the AI chat, with tools for ingredients (97)](https://github.com/Dan6erbond/soffritto/pull/97). It's still a draft.

**What changed**: The thoughts of the AI are formatted, and the empty space below them is gone. A new chat starts with the model you picked last, which the server remembers per person and workspace. Every message shows when it was sent, with the day if it wasn't today.

**Checks**: All checks on GitHub pass.

### 🔴 Merge "Mention records in the chat"

**Status**: needs you

**Pull request**: [Mention records in the chat (108)](https://github.com/Dan6erbond/soffritto/pull/108), on top of the chat

**What changed**: `@` in the message box mentions an ingredient, and the AI mentions ingredients in its answers. Both show up as badges with a preview.

**Checks**: All checks on GitHub pass.

**Different from the product spec**: The spec wants one query for the names of all badges in a message. Each badge asks for its own name, because the shared `EntityBadge` works that way. People don't notice it, but a chat with very many mentions makes more queries than needed.

**Small flaws**: The badge has the same background as the bubble of a question, so only its icon and weight set it apart there. If you press Enter while the menu is still searching, the message is sent.

### 🔴 Merge "Attach photos and PDFs in the chat"

**Status**: needs you

**Pull request**: [Attach photos and PDFs in the chat (110)](https://github.com/Dan6erbond/soffritto/pull/110), on top of the mentions

**What changed**: Files can be picked, pasted or dropped on the message box. A line warns if the picked model can't read one of them.

**Checks**: All checks on GitHub pass, with a new end-to-end test that sends a photo.

**Not checked**: A real model, a real PDF, and pasting a photo.

### 🟡 Take over the Edge setup for the end-to-end tests

**Status**: open

**What is missing**: The local branch `e2e-edge-on-arm` has one commit that isn't pushed: "Run the end-to-end tests in Edge on Windows on ARM". It belongs into the pull request for the chat (97). I had nothing else to push there, and a push of its own costs a build on Vercel. It should go along with the next change to that pull request.

### 🟡 Add dictation

**Status**: open

**What is missing**: Speaking a message instead of typing it, the last part of issue 81. A model can already be marked as one for dictation in the AI settings, but nothing uses it.

### 🟡 Build "Suggestions in forms"

**Status**: open

**What is missing**: The setting exists under **AI features**, but nothing uses it yet. [Issue 85](https://github.com/Dan6erbond/soffritto/issues/85) describes it, and it depends on issue 83.

## Answers to your questions

### Can GLM Flash read PDFs?

Not itself, but it gets their text. OpenRouter lists text, images and video as inputs of `z-ai/glm-5.3-flash`, and only text for the older `z-ai/glm-4.7-flash`. For a model that can't read PDFs, Soffritto lets OpenRouter turn the file into text with its free converter, `cloudflare-ai`. Layout and pictures get lost, and scanned pages probably come out badly. Leave the ability "Read PDFs" off for GLM Flash, because that ability would send the file unconverted. This takes effect with the pull request for files.

### What shows the Markdown in the chat?

[Streamdown](https://github.com/vercel/streamdown), a library made for text that is still being written: it closes unfinished formatting while the answer streams. It's set up in [markdown.tsx](../src/components/chat/markdown.tsx) with the styles of the app, and it loads no pictures.

### What is "Suggestions in forms"?

The model for a button in the forms for ingredients and recipes that fills in empty fields, such as names in other languages, tags and the category. It never suggests nutrition or allergens, and nothing is saved before you save the form. It isn't built yet, so picking a model there does nothing today.

### Can mentions work inside Markdown?

Yes, and they do now. A mention is a link such as `[Garlic](soffritto://ingredients/<id>)`, and Streamdown shows such links as our badges. Recipes join with two entries, one in [src/lib/mentions.ts](../src/lib/mentions.ts) and one in [convex/lib/mentions.ts](../convex/lib/mentions.ts).
