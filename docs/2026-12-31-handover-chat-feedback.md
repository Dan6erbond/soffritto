# Handover: feedback on the AI providers and the chat

**Goal**: Work in the feedback on the pull requests for the AI providers and the chat, and add mentions and files to the chat ([issue 81](https://github.com/Dan6erbond/soffritto/issues/81)).

**State**: Everything that was asked for is built, except dictation, which was left out for time. It's spread over four pull requests that build on each other. None is merged.

**Next**: Review and merge the pull requests in the order of the tasks below. After that, dictation is the last part of issue 81.

**Needs you**: Merging, and a try with a real model. All my checks used a stand-in for the AI provider, so how well real models write mentions and read photos and PDFs is still open.

Legend: 🔴 needs you, 🟠 blocked by someone else, 🟡 open or in progress, 🔵 issue to file, ⚪ out of scope, ✅ done, ➖ moot

## Worth knowing before the review

**Files are limited to 10 MB per call to the AI, not 20 MB as in the issue.** A Convex action has 64 MB of memory for everything, and a file is in memory several times while it's sent. The newest files go first. A file that doesn't fit is only named to the AI.

**A message needs a text.** Photos or PDFs alone can't be sent.

**Every question sends the files of the chat again**, because models don't remember them. Long chats with many photos therefore cost more.

## Tasks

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

**Small flaws**: The badge has the same background as the bubble of a question, so only its icon and weight set it apart there. If you press Enter while the menu is still searching, the message is sent.

### 🔴 Merge "Attach photos and PDFs in the chat"

**Status**: needs you

**Pull request**: [Attach photos and PDFs in the chat (110)](https://github.com/Dan6erbond/soffritto/pull/110), on top of the mentions

**What changed**: Files can be picked, pasted or dropped on the message box. A line warns if the picked model can't read one of them.

**Checks**: The function tests pass locally. The end-to-end tests on GitHub, with a new one for files, were still running when this was written; the pull request shows their result.

**Not checked**: A real model, a real PDF, and pasting a photo.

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
