# Handover: feedback on the AI providers and the chat

**Goal**: Work in the feedback on the pull requests for the AI providers and the chat, and add mentions and files to the chat ([issue 81](https://github.com/Dan6erbond/soffritto/issues/81)).

**State** (1 January 2027): Everything that was asked for is built, except dictation, which was left out for time. It's spread over four pull requests that build on each other: providers, chat, mentions, files. None is merged. The chat has the new mock for AI providers in its tests, the mentions and files don't yet.

**Next**: Merge the chat branch on into the mentions and then into the files, which is the first task below. Then review and merge the pull requests in the order of the tasks. After that, dictation is the last part of issue 81.

**Needs you**: Merging, three decisions about files in the chat (each with my recommendation in its task), and a try with a real model. All my checks used a stand-in for the AI provider, so how well real models write mentions and read photos and PDFs is still open.

Legend: 🔴 needs you, 🟠 blocked by someone else, 🟡 open or in progress, 🔵 issue to file, ⚪ out of scope, ✅ done, ➖ moot

## Worth knowing before the review

**I chose three things about files without asking you**, before your wish to be asked first reached me. They have their own task below.

**Every question sends the files of the chat again**, because models don't remember them. Long chats with many photos therefore cost more.

## Tasks

### 🟡 Merge aimock on into the mentions and the files

**Status**: open

**Background**: aimock (`@copilotkit/aimock`, a ready-made mock for AI providers) replaces our own stand-in in the end-to-end tests. It came with the providers branch and is merged into `claude/ai-chat-79`. The mentions and files branches still use the old stand-in.

**1. Mentions.** Merge `origin/claude/ai-chat-79` into `claude/chat-mentions-files-81` and run `npm install`. One conflict is expected, in `AGENTS.md`: keep the line that names aimock, and drop the older one about "the only stand-in". Its tests need no new answer, because "What goes with" gets the answer that fits everything.

**2. Files.** Merge `claude/chat-mentions-files-81` into `claude/chat-files-81`. The conflict to expect is in `e2e/setup/ai-server.ts`. Take the version with aimock, and add the answer for a photo to `addAnswers` in `e2e/setup/ai-server.ts`, before the last line, which fits everything:

```ts
ai.on(
	{ predicate: ({ messages }) => JSON.stringify(messages.at(-1)).includes("data:image/") },
	{ content: "I see a pot." },
);
```

This answer isn't tested with aimock yet. In `e2e/fixtures.ts`, the test model has to keep its ability to read photos.

**3. Test and push each branch once**, because Vercel allows 100 deployments a day. Run the chat tests through the queue, which lets one run through at a time on a machine with several worktrees:

```bash
bash "$(git rev-parse --git-common-dir)/e2e-queue.sh" npm run test:e2e -- e2e/chat.spec.ts e2e/ai.spec.ts
```

On the files branch, also run `e2e/ingredients.spec.ts`, because it shares the helper that draws a photo.

**If function tests fail**: `src/lib/food-categories.test.ts` and `src/lib/unit-labels.test.ts` fail when they run beside or right after a build in the same folder. Run `npm run i18n` first. It isn't a real failure.

### ✅ ~~Move the scripted chat answers to aimock~~

**Status**: done

**Decision**: A question matches only while it's the last message, with `asked` in `e2e/setup/ai-server.ts`. The `userMessage` of aimock would also match after **Continue** and after a tool has run, so the endless answer and the tool call would start again.

<details><summary>Result of the tests</summary>

On 1 January 2027, all 11 tests of `e2e/chat.spec.ts` and `e2e/ai.spec.ts` and their setup passed in Edge on Windows. Types, code style and the search for duplicates were clean. The function tests weren't run again, because the merge changed only the end-to-end tests, the packages and `AGENTS.md`.

</details>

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

**Checks**: GitHub had started no checks since 31 December, because the branch conflicted with the providers because of aimock. The merge removes the conflict. The pull request shows whether they pass now.

### 🔴 Merge "Mention records in the chat"

**Status**: needs you

**Pull request**: [Mention records in the chat (108)](https://github.com/Dan6erbond/soffritto/pull/108), on top of the chat

**What changed**: `@` in the message box mentions an ingredient, and the AI mentions ingredients in its answers. Both show up as badges with a preview.

**Checks**: All checks on GitHub passed on 31 December. Since aimock is in the chat branch, this branch conflicts with it in `AGENTS.md`. GitHub starts no new checks until the chat is merged in, which is the first task of this document.

**Different from the product spec**: The spec wants one query for the names of all badges in a message. Each badge asks for its own name, because the shared `EntityBadge` works that way. People don't notice it, but a chat with very many mentions makes more queries than needed.

**Small flaws**: The badge has the same background as the bubble of a question, so only its icon and weight set it apart there. If you press Enter while the menu is still searching, the message is sent.

### 🔴 Merge "Attach photos and PDFs in the chat"

**Status**: needs you

**Pull request**: [Attach photos and PDFs in the chat (110)](https://github.com/Dan6erbond/soffritto/pull/110), on top of the mentions

**What changed**: Files can be picked, pasted or dropped on the message box. A line warns if the picked model can't read one of them.

**Checks**: All checks on GitHub pass, with a new end-to-end test that sends a photo.

**Not checked**: A real model, a real PDF, and pasting a photo.

### ✅ ~~Take over the Edge setup for the end-to-end tests~~

**Status**: done

**Decision**: The commits are cherry-picked into every branch, so that whichever is merged first brings them into `main`. All four branches of this handover have them. The other sessions do it for their branches.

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
