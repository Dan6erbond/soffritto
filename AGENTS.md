# Soffritto

## Layers

Imports go in one direction. Biome reports an import that goes the other way.

1. `src/lib/` is the source of truth for the data model: Zod schemas, types and shared logic. It imports from no other layer. Derive a schema from another one with `extend`, `omit`, `pick` or `partial`, and never spread its fields.
2. `convex/lib/` holds the logic, as functions that take the Convex `ctx`. It may import from `src/lib/`.
3. `convex/*.ts` holds the queries, mutations and actions, which are thin wrappers around `convex/lib/`. Define them with the helpers in `convex/lib/functions.ts`, such as `authedQuery`, never with Convex's own `query`, `mutation` or `action`. If no helper fits, add one there. Declare `args` and `returns` with Zod schemas.

Convex code imports from `src/lib/` through the `#/lib/` alias.
App code imports the files Convex generates through `#convex/`, such as `#convex/api`.

Environment variables are declared in one place: `src/lib/env.ts` for the app, `convex/convex.config.ts` for Convex functions, which read them with `env` from `convex/_generated/server`. Never read `process.env` elsewhere in them.

## Libraries first

If a library covers about 90% of what you need, use it instead of writing your own. Look at the installed packages first, such as TanStack, Convex components, `convex-helpers`, shadcn/ui and Dice UI, then at well-known ones, such as `usehooks-ts`.

## Code

- Write code and comments in English. A comment explains a surprising reason, never what the code does.
- Use the theme's colours only, such as `bg-primary`, never fixed ones. Size a component by its container (`@container`), not by the screen.
- Files in `src/components/ui/` stay as the registry delivers them, so they can be updated. Labels for screen readers are the exception. The same goes for Dice UI's data table in `src/lib/data-table-*.ts` and `src/hooks/use-data-table*.ts`. Its controls in `src/components/data-table/` are changed only to translate their texts and to name their icon buttons, and the table itself has no page buttons, because lists load more while scrolling.
- A button that shows only an icon goes into an `IconTooltip`, which names it for the eye and for screen readers.
- In Convex functions, let errors through: no `try`/`catch` without a reason. Never `.collect()` without a limit; use an index, `.take()` or pagination. Never read records only to count them: add a `TableAggregate` in `convex/lib/counts.ts` and register it in `convex/lib/triggers.ts`.
- Never edit the files in `convex/_generated/` and `convex/betterAuth/_generated/`, and commit them, because type checks need them. After a merge conflict, take either side and let `npx convex dev` write them again.

## Workspaces and entities

- Only the service of an entity, such as `convex/lib/workspaces.ts`, reads or writes its tables. It takes a loaded record rather than an id.
- A function about a workspace uses `workspaceQuery` or `workspaceMutation`. If not every member may call it, add a permission to `src/lib/permissions.ts` and pass it as `allow`. The interface asks `can` for the same permission.
- Work that talks to another server is a `workspaceAction`. It reads and saves through `internalWorkspaceQuery` and `internalWorkspaceMutation`, which check the same person again. The page calls it with `useSaveAction`.
- A function for the admins of the whole instance uses `adminQuery` or `adminMutation`, and its page goes below `/admin`, which refuses everyone else. An admin gets no access to workspaces: those only ask for the role in the workspace.
- Every function that returns or changes private data has a test that refuses outsiders, with `seedWorkspace`.
- Pages below `/$workspace` get the workspace from `context.workspace` in loaders and `useWorkspace()` in components. They never load it.
- A loader loads what the page can't do without, and throws `notFound()` if that is missing. It returns a `crumb`, which names the page in the breadcrumbs and the browser tab.
- Link to a record with its function in `src/lib/links.ts`. A new route at the root also goes into `reservedSlugs`.
- A preference that the server needs for the first page is a cookie in `src/lib/cookies.ts`. Components read and change it with `useCookieState`.
- A new place in the navigation is one entry in `src/components/navigation/items.ts`, in the list for a workspace or in the one for admins.
- A question for the owner of a new workspace is a step in `onboardingStepSchema`, with a label and icon in `src/lib/onboarding.ts`, a screen in `src/components/onboarding/` that calls `onDone`, and an entry in `convex/lib/onboarding.ts` that says whether the instance offers it.
- A drawer with its own address is a child route of the page behind it, with a `RouteDrawer`, or a `Sheet` and `useRouteDrawer`. The page renders an `<Outlet />`. Links between a page and its drawers add `behindDrawer`, so that the page keeps its filters and its place.
- Pages of a record follow the ingredients: the list, with drawers to create, show and edit. One form serves creating and editing. One view shows a record it's given and loads nothing itself.
- A record that is long to write, such as a recipe, has pages instead of drawers.
- A record that others point to is archived, never deleted. Its schema takes in `archivableSchema`, `ctx.archive` and `ctx.restore` write those fields, and its indexes have `archivedAt` after `workspaceId`. A list with an `archived` column reads what `archivedScope` says, so it never reads what it won't show.
- A function that works without an account uses `unauthenticatedQuery`, and returns only what the whole internet may see.
- A table with a history is one `createHistory` in `convex/lib/`, registered in `triggers.ts`, with the fields to ignore, how to show a version and how to restore one through the entity's own service. What changed is shown by a `Changes` of its stored fields, such as `recipeChanges`, with `as` or an own `component` per field. `VersionList` and `VersionView` in `src/components/history/` do the rest, in a `HistorySheet`.
- What follows from other fields, such as whether an invite is still open, is worked out by one function in `src/lib/`, never stored.
- Names of people come from `getUser` when a record is read. Never copy them into a record.
- The view of a record ends with `AuthorSections`, which show who created and last changed it. Its schema takes in `authorsSchema`, and the query for its page adds the people with `withAuthors`. Elsewhere, such as in a history, one person with a time is an `AuthorLine`.
- What people sort by hand is a `SortableList`. It hands over all items in their new order, which is saved as a whole.
- Food categories always come from `useFoodCategories`, in the order of the workspace, never straight from the schema.
- What people can do with a record is one list of actions, such as `useIngredientActions`, with label, icon and handler. `ActionButtons` shows them, and asks first if an action has a `confirm`.
- Show the parts of a record with `Section`, and short values with `ValueList`.
- Name a record with an `EntityBadge`, which links to it and shows a preview. A kind of record is one entry in `src/components/entities/entity-types.ts`, with two queries: `search` for pickers and mentions, and `preview` for the badge. Its drawer for a new record goes into the `CreateEntityContext` of the `$workspace` route.
- A field that points to a record is an `EntityField` for its kind, such as `field.IngredientField`. Store only the id: names and previews are read when they're shown.
- A name that someone types can become a new record when the form around it is saved, in the same mutation, with `findOrCreateByName`. The form shows what will be new, and a discarded one leaves nothing behind.
- Tags are the same for every kind of record: `tagIds` in its table, `tagNamesSchema` and `field.TagNamesField` in its form, `saveTags` and `getTags` in Convex.
- The lines of a recipe hold the totals, and `steps.uses` says what each step takes of them. Only `src/lib/recipes/uses.ts` works out the amounts of the steps and what is left. Components read them with `useRecipeParts()`.
- How long a recipe takes comes from `timeOf` in `src/lib/recipes/minutes.ts`, which also says how much of it is active and whether it has to start ahead. A new kind of step says there whether someone is busy meanwhile. A step can also be `isHandsOff`, such as a simmering stew.
- Which step uses which ingredient can be guessed: `suggestUses` finds the names and amounts in the texts of the steps, and `assignUses` adds what it found, or what anything else suggests in the same form. It only takes lines that no step uses yet, so nothing that someone assigned changes. A guess is only made when someone presses its button, which can also undo it. An import takes over only what its source assigns, in `uses` of the draft.
- A recipe in a recipe is a food too: `recipeAsFood` gives it a measure for its portions, so amounts, balances and pickers treat it as an ingredient. `resolveLines` in `convex/lib/recipe_contents.ts` follows recipes down to their ingredients.
- Amounts for another number of portions come only from `scaleRecipe` in `src/lib/recipes/scale.ts`, which rounds to what people can measure and keeps the steps adding up. They're never stored. The nutrition of a recipe comes from `addUpNutrition`, which returns what is missing next to the total, and never guesses.
- What a recipe is made of is an `Item`. Convex can't index the inside of a list, so a trigger copies the items of all lines into `recipeUses`. Ask that table who uses what.
- Ask before something that can't be undone with `ConfirmDialog`. Copy with `CopyButton`.
- Calculate with dates and parse them with `date-fns`. Show dates, numbers and names of languages with `Intl`, which knows the reader's language and time zone, through `useFormatDate`, `formatNumber` and `languageName`. How long ago something happened is a `RelativeTime`.

## Schemas, saving and forms

- The tables of Better Auth are in `convex/betterAuth/generatedSchema.ts`. Never edit that file: change the options in `convex/lib/auth.ts`, such as the plugins, then run `npm run auth:schema`. Our own indexes go in `schema.ts` next to it.
- Changes to users go through `convex/lib/instance.ts`, and lists of them through an `authTablesQuery` in `convex/betterAuth/`. The addresses of Better Auth's admin plugin are closed, because they don't know our rules.
- Every record schema extends `auditableSchema`. In our mutations, `ctx.db` is not Convex's own: its `insert` and `patch` fill in `createdBy`, `updatedAt` and `updatedBy`.
- An id of ours is `idField("table")`. The schema for changes comes from `updateSchemaOf(…)`: a missing field stays, `null` clears it.
- A message in a schema is a `validationKey`, and a Convex function fails with a code from `src/lib/errors.ts`, and the names of the records that the text mentions. Both become text in one place in `src/components/`.
- A choice list is a `z.enum` in `src/lib/schemas/`, which Convex loads too. Its labels and icons are complete `Record`s next to it in `src/lib/`, such as `roleLabels`, shown with `MappedBadge` and `MappedIcon`, and picked with `field.ChoiceField` in a form, or in a `Select` with `choiceItems` elsewhere. Call a label only while rendering, so that it's in the right language.
- Content that people translate is `localized(schema)`, whatever the schema is. Components read it with `useLocalized` and pass the language on as `lang`, everything else uses `pickLanguage`. It's edited with `field.LocalizedField`, which takes a function for the input of one language.
- In a form's schema, a localized field is `localizedInput(typed, stored)`, and another group of optional fields is `filledInput(typed, stored)`. Both drop what was left empty. A number is typed into a `TextField` and read by `numberInput`, which also takes "1,5" and "1½". Fill the form with `z.encode`.
- An amount is `amountSchema` in tables, `amountInput` in a form's schema, and an `AmountField` in the form, which offers the food's own `measures`. Show it as it was entered, with `AmountText`.
- Convert amounts with `src/lib/units.ts` when they're shown, and never store the result. Cups and spoons differ by region: pass the `measureRegion` from `useWorkspace()`, or `measureRegionOf(workspace)` in Convex. It returns undefined for what can't be known, such as the weight of a pinch: then show the amount as it is, without an error.
- A field group in a list gets its path as `key`, because it never follows a changed path. A list whose entries depend on each other leaves out `mode="array"`, which renders only when the length changes.
- A list of field groups that people sort is a `field.SortedListField`, in an `AppField` with `mode="array"`.
- A long form keeps what someone types on their device: spread the `options` of `useDraft` into `useAppForm`, and end the form with `form.UnsavedChangesBar`, which saves, discards and offers the draft.
- A long form shows one language at a time: put it in a `FormLanguageProvider`, with a `FormLanguageSwitch` at the top and `AddTranslationItems` in its menu. Every `LocalizedField` in it follows.
- Save through `useSave`. It shows what was saved and what failed. What someone drags or ticks has to stay where they put it, so give it an `optimistic` update.
- A form uses `useAppForm` inside `FormRoot`, and submits with `parsedSubmit`, or `changedSubmit` if it edits a record. Inputs are `fieldComponents`, buttons that need the form are `formComponents`, fields that belong together are a `withFieldGroup`, and a form with several uses is a `withForm`.

## From elsewhere

- Load an address that someone typed only with `fetchPublic` in `convex/lib/fetch_page.ts`, which refuses the local network. Keep what it returns as text, and copy files into our storage, never link to them.
- A Node action, with `"use node"`, only does what needs Node. It hands over its result, and another function stores it, because Node actions reach the storage only through the public address of Convex.
- A recipe from elsewhere is a `recipeDraftSchema`, whatever it was read from. `recipeFromDraft` turns it into the values of the form, where someone checks it before anything is saved. A line that the app isn't sure about has a `check`, which the form shows and drops when saving. Which of its `tags` the form takes over is up to the workspace, and `sortImportedTags` decides it. The others are only suggested.

## Photos

- A record holds a `photoId`, which points to `files`. Its schema for creating takes a `photo` of `uploadedPhotoSchema`, which `savePhoto` in `convex/lib/files.ts` turns into the `photoId`, and queries add `photoUrl` with `withPhotoUrl`. In a list, do that for the finished page, not in `toRow`.
- Other files of a record, such as the pages a recipe is from, are a list of ids. Its schema for creating takes `attachedFilesSchema`, `saveFiles` turns that into the ids, `showFiles` adds what people see, and `restoreFiles` brings back those of an old version. In a form, that's `filesInput` with `field.FilesField`, filled by `filesInputOf`. Show them with `FileList`. With `opensHere`, a file opens in the app, and the route has `fileId` in its search.
- In a form, the schema is `photoInput` and the field is `field.PhotoField`. It uploads at once and hands over the upload when the form is saved. Show a photo with `Photo`.
- Convex storage serves a file to everyone who has its address. Give the address only to people who may see the record, and never return a storage id.
- Daily jobs in `convex/crons.ts` delete uploads that nobody saved, and files that their record let go of.

## Lists

- Show cards with `ListView` by default, and a table with `ListTable` only where people compare columns. A table also needs `cells` for `useList`, and opens a row through a `StretchedLink` in one of them.
- A list config in `src/lib/lists/<entity>.ts`, made with `createListConfig`, declares the columns once: their accessors, and whether they can be filtered and sorted. The table in the browser and the filters in Convex both read it. Give computed values an `accessorFn`.
- The page adds the names and choices of the columns, as `texts` for `useList`. Never import `src/paraglide` in code that Convex uses, because Convex can't load it after a build.
- The query returns the row type of the list config. Its arguments come from `listArgsOf`, its result from `pageOf` and its page from `paginateList`, whose `toRow` turns a stored document into a row. `toRow` runs for every document that's read, so keep it cheap. Sorting needs an index, so a computed column can only be filtered. A search and the archived records come in a fixed order, which `listOrder` names and the toolbar shows.
- The page loads `loadFirstPage` in its loader with `shouldReload: false`, and passes the result to `useList`. Filters and sorting live in the address and belong to the list config, so leave them out of the route's `validateSearch`.
- `matchesFilter` in `src/lib/lists/filters.ts` runs TanStack Table's filter functions on each row in Convex. Filters compare stored values, never formatted text. Store a field that people filter by date as a day (`2026-12-30`), because the server can't know in which time zone a moment counts as a day.
- To let people search a list, set `searchable: true` in its config and extend the record's schema from `searchableSchema` instead of `auditableSchema`. Write a function in `src/lib/` that makes the text of a record, and add it to `createSearch` in `convex/lib/search.ts`: a trigger then fills `searchText` on every write. That function can also read other records, such as the ingredients of a recipe. When one of those gets another name, a job has to refresh the text, as in `convex/lib/recipe_search.ts`. The same goes for `sortName` from `namedSchema`, which sorts a localized name: make it with a function such as `foodSortName`, and index it once per language. Give the table a `searchIndex` on it, with `workspaceId` in its `filterFields`, and pass a query of that index to `paginateList` as `searchSource`.
- After changing what `searchText`, `sortName` or a count holds, add a migration with `runTriggers` for the table.
- A card opens through one real link: `LinkCard` with a `StretchedLink` as its title. Other buttons, links and badges in it get `relative z-10`.

## Changes to stored data

- The app has real data, so a new version has to work with what is stored. Never ask anyone to delete data or to run a command after a deployment.
- What has to change in stored records, or be added for them, is a migration in `convex/migrations.ts`, at the end of `all`. `npm run deploy` runs each one once per Convex, and `npm run dev` does the same for the local one. The migration goes in the pull request that needs it, with a test.
- Convex refuses a schema that stored records don't fit. A new field in an existing table is optional. To make it required, or to remove a field, first deploy a migration that fills or clears it while the schema still allows both, and change the schema in the next pull request.
- A migration may run again after a failure, and the new functions are live before it's done, so both have to cope with records that it has changed and with those it hasn't. Never rename one or change what it does once it's on `main`: add a new one.

## Foods and long jobs

- `foods` are templates that all workspaces share. Only the import writes them, and it never touches an ingredient.
- An ingredient made from a food is a copy that belongs to the workspace, and `foodIds` links the two. Pickers offer foods through `useTemplates` in `entityTypes`. Every way to use a food goes through `addFood` in `convex/lib/ingredients.ts`, so that a workspace has one ingredient per food, and linking never changes a value that's there. A new source needs its index on `ingredients`.
- A source of foods is an entry in `foodSourceSchema` and `src/lib/food-sources.ts`, and an adapter in `convex/lib/food_sources/` that turns its data into `sourceFoodSchema`. A value that can't be true counts as unknown.
- Work that is too long for one function is a job. Its kind goes in `jobKindSchema`, `workflowOf` in `convex/lib/jobs.ts` and `src/lib/job-labels.ts`. Its steps are a `jobWorkflow`, which saves in batches through a `jobMutation` with the job in `ctx.job`. `startJob` starts it, and `advanceJob` counts what's done. Steps pass on ids and cursors, never much data, and a step that runs again must not save anything twice.
- People see jobs in the `JobsButton` of the header, and a `JobBanner` shows one kind on the page it's about. Never store the state of a job in the records it changes.
- A function for a workspace or for the whole instance, such as those for jobs, uses `scopeQuery` or `scopeMutation`: without a `workspaceId`, only admins may call it.
- Where data of a source is shown, name the source and its licence with `SourceLicences`.
- Convex refuses file names with hyphens in `convex/`, and packages that need `global`.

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

## Rich text

- A field for formatted text uses `richTextCodec` in the form's schema and `richTextSchema` in tables and arguments, and is edited with `field.RichTextField`. Fill the form with `z.encode`.
- Show it with `RichText`, which works on the server. Never import `components/rich-text/editor` directly, so its code loads only where someone edits. `richTextToPlain` gives the text for search and previews.
- A mention stores the kind and the id of a record. `MentionMenu` offers every kind in `entityKindSchema`.
- A text can also mention a part of the record around it, such as what a step uses. That record provides a `LocalMentionsContext`. Elsewhere, only the name shows.
- What the editor can write, `src/lib/schemas/rich-text.ts` has to accept and `RichText` has to show. Change all three together.
- `lexical` and all `@lexical/*` packages have the same exact version.

## Tests

- Access rules and edge cases of Convex functions go in `convex/*.access.test.ts` and similar, with the helpers in `convex/test.setup.ts`. What someone does in the app goes in `e2e/`.
- Test files in `convex/` have two dots in the name, or Convex deploys them.
- Create data by calling our own functions, never by writing to tables. In end-to-end tests, `convexAs` calls them.
- The first account of an instance is its admin. In the function tests that's the first `signUp`, and in the end-to-end tests the `admin` that `e2e/instance.setup.ts` creates before all others.
- In end-to-end tests, find elements by their role or label, as a person would. Retry a click that opens something until it's open.
- To see how something looks, call `screenshot(page, "name")` from `e2e/screenshot.ts` in the end-to-end test and run that file with `E2E_SCREENSHOTS=on`. Without it, the call does nothing, so it stays in the test. `E2E_VIDEO=on` records a video, and `E2E_SLOWMO=100` slows each step down. Open the app by hand only for what doesn't belong in a test.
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
