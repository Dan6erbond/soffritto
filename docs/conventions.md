# Stack conventions

These are decisions from building Soffritto with TanStack Start, Convex, Zod, and Lexical. Use this reference when configuring another project with the same stack. Each convention records what we chose, why, and where to see it in use. Soffritto's repository instructions live in [AGENTS.md](../AGENTS.md), with backend rules in [convex/AGENTS.md](../convex/AGENTS.md). [SOUL.md](../SOUL.md) describes how we make decisions.

## Convex functions and domain services

Keep the dependency direction `convex/*.ts` → `convex/lib/` → `src/lib/`. Share schemas and pure logic in `src/lib/`. Keep registered queries and mutations thin. They declare their contracts, enforce access through shared builders, and call domain services. The owning domain service reads and writes its tables through plain TypeScript functions that take the existing Convex context.

Calling the service directly avoids an extra Convex function invocation for code reuse. The same service can serve a screen, a job, or a tool. Use a registered function call when the runtime boundary matters, such as an action calling a mutation to persist a batch.

See the [function builders](../convex/lib/functions.ts), [ingredient entry points](../convex/ingredients.ts), and [ingredient service](../convex/lib/ingredients.ts).

## Choosing libraries and keeping boundaries

Prefer established libraries when they cover roughly 80% or more of the need. Check what is installed first, introduce a dependency when its first use needs it, and review new shared API shapes with the maintainer. Keep a small app adapter where the library leaves a gap. Generated bindings give each layer a stable entry point. Keep environment declarations centralized so deployments and runtime code agree on the configuration contract.

See the [dependencies](../package.json), [Biome rules](../biome.json), [app environment](../src/lib/env.ts), and [Convex configuration](../convex/convex.config.ts).

## Workspace access and ownership

Resolve membership in a builder before calling a domain service. Use the same named permission in the API and the interface so a displayed action matches what the member can execute. An instance administrator has no implicit workspace role. Public queries have a deliberately public return shape. Centralize auth-library interactions and return small user views so private account fields stay out of member lists.

See the [function builders](../convex/lib/functions.ts), [permissions](../src/lib/permissions.ts), [Better Auth integration](../convex/lib/auth.ts), and [ingredient access tests](../convex/ingredients.access.test.ts).

## Shared schemas and updates

Define each data model in Zod under `src/lib/schemas/`. Derive related table, mutation, and form schemas with `.extend(other.shape)`, `.pick()`, `.omit()`, or `.partial()`. Avoid `{ ...schema.shape }` when constructing schemas. Derivation keeps shared validation and types in sync, and reading an individual field from `.shape` lets a form adapt that field without duplicating it.

An omitted update field leaves the stored value alone. `null` clears an optional field. Derive this contract with `updateSchemaOf`. Audit fields are also shared and filled by the database wrapper in the mutation context.

See the [ingredient schemas](../src/lib/schemas/ingredient.ts), [update schema helper](../src/lib/schemas/common/update.ts), and [audit writes](../convex/lib/audit.ts).

## Form values and Zod codecs

Use `z.codec()` when the form uses one representation and storage uses another, with conversion in both directions. For example, someone can type a fraction or decimal comma while Convex stores a number. Keep the stored schema in terms of the persisted representation. Decode on submit and use `z.encode(formSchema, values)` to fill the edit controls. Reserve one-way transforms for paths that only parse input. The same conversion then applies wherever a form uses that field.

See [number input](../src/lib/schemas/common/number.ts), [localized input](../src/lib/schemas/common/localized.ts), and [form submission](../src/components/form/submit.ts).

## Audit fields and errors

Record the actor and last content change in the mutation context. Use Convex's creation time for creation ordering. Trigger writes to derived indexes should avoid changing the user-visible edit timestamp. Keep the IDs of actors and resolve current names at read time. Audit fields support attribution and ordering. Full version history is a separate feature, tracked for recipes. Recipe history uses a shared history service, associates versions with their authors, excludes derived fields and restores through the normal write path so checks and triggers run. A field registry drives comparisons. [History service](../convex/lib/history.ts) · [Version comparison](../src/components/history/changes.ts).

Make machine-readable errors part of the shared contract. Map validation keys to form messages and Convex error codes to application messages at the display boundary. This keeps server functions independent of the translated UI and lets every caller show the same error consistently.

See [audit writes](../convex/lib/audit.ts), [validation messages](../src/components/form/validation-text.ts), [error messages](../src/components/error-text.ts), and the [recipe history issue](https://github.com/Dan6erbond/soffritto/issues/67).

## Calendar days and moments

Store a calendar day as `yyyy-MM-dd` text in Convex, validate it with `z.iso.date()`, and use a name such as `storedOn`. A best-before date or date filter keeps the same day across time zones. Store a moment as epoch milliseconds, use a name such as `updatedAt`, and format it for the reader with `Intl`. Derive defaults such as today in the browser's time zone.

If the control already uses `yyyy-MM-dd`, keep it as text. If the control uses another representation, put the conversion in a Zod codec. Decode to the calendar string for storage and encode the string to fill the control. Converting a local date selection through `toISOString()` first can shift the day.

See the [stock schema on the stock branch](https://github.com/Dan6erbond/soffritto/blob/085c197/src/lib/schemas/stock.ts) for days and the [audit schema](../src/lib/schemas/common/auditable.ts) for timestamps.

## Rich text storage and rendering

Store Lexical editor state as a JSON string in Convex. Convex limits nested values to 16 levels, which nested rich text lists can exceed. Validate the decoded structure with `richTextSchema`. Use `richTextCodec` to move between editor state and storage. The codec treats empty text as absent and can open an empty editor if older stored text is damaged.

Render saved text with the shared server-renderable `RichText` component. Load the editor when someone edits. Keep supported nodes in sync across the editor, schema, and renderer. Use `richTextToPlain` for search and previews so both use the same extraction rules.

See the [rich text schema and codec](../src/lib/schemas/rich-text.ts), [round-trip tests](../src/lib/schemas/rich-text.test.ts), and [renderer](../src/components/rich-text/rich-text.tsx).

## List filtering and counts

Define list columns and accessors once in a shared list config. Apply TanStack Table filter functions to row values in Convex streams so the server and table share filtering semantics. Filter stored values before display formatting. Read through indexes and paginate. Use a `TableAggregate` when counting would otherwise require reading rows.

See [list filtering](../src/lib/lists/filters.ts), [pagination](../convex/lib/lists.ts), and [counts](../convex/lib/counts.ts).

## Search and sort order

Build a search field and per-language sort keys from the stored record using shared pure functions. Use triggers for derived values and supporting indexes. Keep cross-entity business writes explicit in the owning service. Triggers update derived fields on writes, and a migration brings existing rows up to date when the derivation changes. Use a workspace-filtered text index, then apply the other table filters to the candidate rows. Search result order and archive order are fixed and shown in the toolbar. Keep fuzzy, cross-record and semantic retrieval in their own designs.

See [search triggers](../convex/lib/search.ts), [list order](../src/lib/lists/list-order.ts), [the ingredient service](../convex/lib/ingredients.ts), and [workspace-wide search](https://github.com/Dan6erbond/soffritto/issues/49).

## Shared UI behavior

Files in `src/components/ui/` stay as the registry delivers them, so they can be updated. Labels for screen readers are the exception. The same goes for Dice UI's data table in `src/lib/data-table-*.ts` and `src/hooks/use-data-table*.ts`. Its controls in `src/components/data-table/` are changed only to translate their texts, name their icon buttons and hand record choices to `RecordFilterValue`, and the table itself has no page buttons, because lists load more while scrolling.

Extract behavior at its first use and leave feature data, labels, and wiring at the call site. Route drawers pair a shareable address with the list behind it. Entity badges centralize record previews and links. Shared mutation feedback centralizes success notifications, translated errors, pending state, and optional optimistic updates.

See [route drawers](../src/hooks/use-route-drawer.ts), [entity badges](../src/components/entities/entity-badge.tsx), and [mutation feedback](../src/hooks/use-save.ts).

## Routes, records and localization

Use the workspace route's existing context for child pages. Load prerequisites in the loader and throw `notFound()` when they are missing. Pass a breadcrumb label with the loader data. A shareable drawer is a nested route with an outlet on its parent. Links take the list's location along so closing the drawer returns people to their filters and scroll position.

Keep one create/edit form and one read-only view that receives its record. An entity picker and a mention both store the ID. The badge queries a safe preview and builds the record link in one place. This keeps a renamed record current wherever it appears. Derive translated labels during rendering and format values with the reader's locale. Keep calendar arithmetic in date-fns and presentation in Intl.

Use real links with route preloading so people can use Back and open a new tab. Keep the locale in a cookie so shared URLs open in the recipient's language. Use one navigation definition for the desktop sidebar and phone bar. Put actions that someone takes on their own membership in settings, where they do not have to find their own row in a directory.

See the [router](../src/router.tsx), [navigation items](../src/components/navigation/items.ts), [ingredient routes](../src/routes/_authed/%24workspace/ingredients.tsx), [link helpers](../src/lib/links.ts), [entity types](../src/components/entities/entity-types.ts), [formatting](../src/lib/format.ts), and [localized values](../src/lib/schemas/common/localized.ts).

## Files, workflow jobs and migrations

Give uploaded files their own lifecycle. A form hands over an upload when the record saves. During reads, add URLs only after checking access and only to the finished page of a list. Scheduled cleanup handles abandoned uploads and detached files.

Use the workflow component for work that needs multiple function calls. Keep progress on a separate job record, derive status from timestamps, carry IDs and cursors between steps, and make each batch safe to retry. Reference imports write shared templates. Workspaces get their own ingredient copies, so an import cannot overwrite a workspace edit.

Ship data changes as ordered migrations tested alongside the feature. Deploy compatible readers before tightening schemas. Run trigger-backed rebuilds in migrations so existing rows receive the same derived values as new writes. A failed migration can resume and a running deployment can read both migrated and unmigrated rows.

See [files](../convex/lib/files.ts), [cleanup schedules](../convex/crons.ts), [jobs](../convex/lib/jobs.ts), [reference imports](../convex/lib/food_imports.ts), [triggers](../convex/lib/triggers.ts), and [migrations](../convex/migrations.ts).

## Testing and tooling

Test permission boundaries through Convex functions. Use browser tests for user workflows, finding controls by their accessible names. Seed through the same entry points used by the application. Use an isolated local backend per worktree and keep generated source in version control when type checks depend on it.

See [test helpers](../convex/test.setup.ts), [browser fixtures](../e2e/fixtures.ts), [CI](../.github/workflows/ci.yml), and [local development](../README.md#getting-started).

## Record pickers and suggestions

Paginate record offers so every eligible record can be found. Load selected IDs separately so the current selection remains visible across filters and archive states. Create typed names as part of the enclosing save, so canceling a draft leaves no unused records. Show imported values and suggested changes separately, and preserve choices a person has already made.

See [record filters](../src/components/data-table), [ingredient offers](../convex/ingredients.ts), and [recipe assignment](../src/lib/recipes/assign-uses.ts).

## Soffritto implementation recipes

The following instructions show how the reusable patterns are applied to Soffritto's current entry points.

### Workspaces and entities

- Only the service of an entity, such as `convex/lib/workspaces.ts`, reads or writes its tables. It takes a loaded record rather than an id.
- A function about a workspace uses `workspaceQuery` or `workspaceMutation`. If not every member may call it, add a permission to `src/lib/permissions.ts` and pass it as `allow`. The interface asks `can` for the same permission.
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
- A record that others point to is archived, never deleted. Its schema takes in `archivableSchema`, `ctx.archive` and `ctx.restore` write those fields, and its indexes have `archivedAt` after `workspaceId`. A list with an `archived` column reads what `archivedScope` says, so it never reads what it won't show.
- A function that works without an account uses `unauthenticatedQuery`, and returns only what the whole internet may see.
- What follows from other fields, such as whether an invite is still open, is worked out by one function in `src/lib/`, never stored.
- Names of people come from `getUser` when a record is read. Never copy them into a record.
- What people sort by hand is a `SortableList`. It hands over all items in their new order, which is saved as a whole.
- Food categories always come from `useFoodCategories`, in the order of the workspace, never straight from the schema.
- What people can do with a record is one list of actions, such as `useIngredientActions`, with label, icon and handler. `ActionButtons` shows them, and asks first if an action has a `confirm`.
- Show the parts of a record with `Section`, and short values with `ValueList`.
- Name a record with an `EntityBadge`, which links to it and shows a preview. A kind of record is one entry in `src/components/entities/entity-types.ts`, with two queries: `search` for pickers and mentions, and `preview` for the badge. Its drawer for a new record goes into the `CreateEntityContext` of the `$workspace` route.
- A field that points to a record is an `EntityField` for its kind, such as `field.IngredientField`. Store only the id: names and previews are read when they're shown.
- Ask before something that can't be undone with `ConfirmDialog`. Copy with `CopyButton`.
- Calculate with dates and parse them with `date-fns`. Show dates, numbers and names of languages with `Intl`, which knows the reader's language and time zone, through `useFormatDate`, `formatNumber` and `languageName`. How long ago something happened is a `RelativeTime`.

- A record that is long to write, such as a recipe, has pages instead of drawers.
- A table with a history is one `createHistory` in `convex/lib/`, registered in `triggers.ts`, with the fields to ignore, how to show a version and how to restore one through the entity's own service. What changed is shown by a `Changes` of its stored fields, such as `recipeChanges`, with `as` or an own `component` per field. `VersionList` and `VersionView` in `src/components/history/` do the rest, in a `HistorySheet`.
- The view of a record ends with `AuthorSections`, which show who created and last changed it. Its schema takes in `authorsSchema`, and the query for its page adds the people with `withAuthors`. Elsewhere, such as in a history, one person with a time is an `AuthorLine`.
- Whatever offers records to pick, such as a combobox, a menu or a filter, searches with `useRecordSearch` and ends with `LoadMore`, so it never loads a fixed number. Its query takes `offerArgsSchema`, returns a `pageOf` and gets its page from `pageOfOffers`, or from `offerFromWorkspace` for ingredients and recipes. Load what is picked by its id, because it can be archived or on a page that isn't loaded.
- A name that someone types can become a new record when the form around it is saved, in the same mutation, with `findOrCreateByName`. The form shows what will be new, and a discarded one leaves nothing behind.
- Tags are the same for every kind of record: `tagIds` in its table, `tagNamesSchema` and `field.TagNamesField` in its form, `saveTags` and `getTags` in Convex.
- The lines of a recipe hold the totals, and `steps.uses` says what each step takes of them. Only `src/lib/recipes/uses.ts` works out the amounts of the steps and what is left. Components read them with `useRecipeParts()`.
- How long a recipe takes comes from `timeOf` in `src/lib/recipes/minutes.ts`, which also says how much of it is active and whether it has to start ahead. A new kind of step says there whether someone is busy meanwhile. A step can also be `isHandsOff`, such as a simmering stew.
- Which step uses which ingredient can be guessed: `suggestUses` finds the names and amounts in the texts of the steps, and `assignUses` adds what it found, or what anything else suggests in the same form. It only takes lines that no step uses yet, so nothing that someone assigned changes. A guess is only made when someone presses its button, which can also undo it. An import takes over only what its source assigns, in `uses` of the draft.
- A recipe in a recipe is a food too: `recipeAsFood` gives it a measure for its portions, so amounts, balances and pickers treat it as an ingredient. `resolveLines` in `convex/lib/recipe_contents.ts` follows recipes down to their ingredients.
- Amounts for another number of portions come only from `scaleRecipe` in `src/lib/recipes/scale.ts`, which rounds to what people can measure and keeps the steps adding up. They're never stored. The nutrition of a recipe comes from `addUpNutrition`, which returns what is missing next to the total, and never guesses.
- What a recipe is made of is an `Item`. Convex can't index the inside of a list, so a trigger copies the items of all lines into `recipeUses`. Ask that table who uses what.

### Schemas, saving and forms

- The tables of Better Auth are in `convex/betterAuth/generatedSchema.ts`. Never edit that file: change the options in `convex/lib/auth.ts`, such as the plugins, then run `npm run auth:schema`. Our own indexes go in `schema.ts` next to it.
- Changes to users go through `convex/lib/instance.ts`, and lists of them through an `authTablesQuery` in `convex/betterAuth/`. The addresses of Better Auth's admin plugin are closed, because they don't know our rules.
- Every record schema extends `auditableSchema`. In our mutations, `ctx.db` is not Convex's own: its `insert` and `patch` fill in `createdBy`, `updatedAt` and `updatedBy`.
- An id of ours is `idField("table")`. The schema for changes comes from `updateSchemaOf(…)`: a missing field stays, `null` clears it.
- A message in a schema is a `validationKey`, and a Convex function fails with a code from `src/lib/errors.ts`. Keep record names needed to render the error in its structured payload. Translate both at the display boundary in `src/components/`.
- A choice list is a `z.enum` in `src/lib/schemas/`, which Convex loads too. Its labels and icons are complete `Record`s next to it in `src/lib/`, such as `roleLabels`, shown with `MappedBadge` and `MappedIcon`, and picked with `field.ChoiceField` in a form, or in a `Select` with `choiceItems` elsewhere. Call a label only while rendering, so that it's in the right language.
- Content that people translate is `localized(schema)`, whatever the schema is. Components read it with `useLocalized` and pass the language on as `lang`, everything else uses `pickLanguage`. It's edited with `field.LocalizedField`, which takes a function for the input of one language.
- In a form's schema, a localized field is `localizedInput(typed, stored)`, and another group of optional fields is `filledInput(typed, stored)`. Both drop what was left empty. A number is typed into a `TextField` and read by `numberInput`, which also takes "1,5" and "1½". Fill the form with `z.encode`.
- An amount is `amountSchema` in tables, `amountInput` in a form's schema, and an `AmountField` in the form, which offers the food's own `measures`. Show it as it was entered, with `AmountText`.
- Convert amounts with `src/lib/units.ts` when they're shown, and never store the result. Cups and spoons differ by region: pass the `measureRegion` from `useWorkspace()`, or `measureRegionOf(workspace)` in Convex. It returns undefined for what can't be known, such as the weight of a pinch: then show the amount as it is, without an error.
- A field group in a list gets its path as `key`, because it never follows a changed path. A list whose entries depend on each other leaves out `mode="array"`, which renders only when the length changes.
- Save through `useSave`. It shows what was saved and what failed. What someone drags or ticks has to stay where they put it, so give it an `optimistic` update.
- A form uses `useAppForm` inside `FormRoot`, and submits with `parsedSubmit`, or `changedSubmit` if it edits a record. Inputs are `fieldComponents`, buttons that need the form are `formComponents`, fields that belong together are a `withFieldGroup`, and a form with several uses is a `withForm`.

- A list of field groups that people sort is a `field.SortedListField`, in an `AppField` with `mode="array"`.
- A long form keeps what someone types on their device: spread the `options` of `useDraft` into `useAppForm`, and end the form with `form.UnsavedChangesBar`, which saves, discards and offers the draft.
- A long form shows one language at a time: put it in a `FormLanguageProvider`, with a `FormLanguageSwitch` at the top and `AddTranslationItems` in its menu. Every `LocalizedField` in it follows.

### From elsewhere

- Load an address that someone typed only with `fetchPublic` in `convex/lib/fetch_page.ts`, which refuses the local network. Keep what it returns as text, and copy files into our storage, never link to them.
- A Node action, with `"use node"`, only does what needs Node. It hands over its result, and another function stores it, because Node actions reach the storage only through the public address of Convex.
- A recipe from elsewhere is a `recipeDraftSchema`, whatever it was read from. `recipeFromDraft` turns it into the values of the form, where someone checks it before anything is saved. A line that the app isn't sure about has a `check`, which the form shows and drops when saving. Which of its `tags` the form takes over is up to the workspace, and `sortImportedTags` decides it. The others are only suggested.

### Photos

- A record holds a `photoId`, which points to `files`. Its schema for creating takes a `photo` of `uploadedPhotoSchema`, which `savePhoto` in `convex/lib/files.ts` turns into the `photoId`, and queries add `photoUrl` with `withPhotoUrl`. In a list, do that for the finished page, not in `toRow`.
- In a form, the schema is `photoInput` and the field is `field.PhotoField`. It uploads at once and hands over the upload when the form is saved. Show a photo with `Photo`.
- Convex storage serves a file to everyone who has its address. Give the address only to people who may see the record, and never return a storage id.
- Daily jobs in `convex/crons.ts` delete uploads that nobody saved, and files that their record let go of.

### Lists

- The page adds the names and choices of the columns, as `texts` for `useList`. Choices that are records are a hook, `useOptions`, such as `useTagOptions`. Never import `src/paraglide` in code that Convex uses, because Convex can't load it after a build.
- To let people search a list, set `searchable: true` in its config and extend the record's schema from `searchableSchema` instead of `auditableSchema`. Write a function in `src/lib/` that makes the text of a record, and add it to `createSearch` in `convex/lib/search.ts`: a trigger then fills `searchText` on every write. That function can also read other records, such as the ingredients of a recipe. When one of those gets another name, a job has to refresh the text, as in `convex/lib/recipe_search.ts`. The same goes for `sortName` from `namedSchema`, which sorts a localized name: make it with a function such as `foodSortName`, and index it once per language. Give the table a `searchIndex` on it, with `workspaceId` in its `filterFields`, and pass a query of that index to `paginateList` as `searchSource`.
- Show cards with `ListView` by default, and a table with `ListTable` only where people compare columns. A table also needs `cells` for `useList`, and opens a row through a `StretchedLink` in one of them.
- A list config in `src/lib/lists/<entity>.ts`, made with `createListConfig`, declares the columns once: their accessors, and whether they can be filtered and sorted. The table in the browser and the filters in Convex both read it. Give computed values an `accessorFn`.
- The query returns the row type of the list config. Its arguments come from `listArgsOf`, its result from `pageOf` and its page from `paginateList`, whose `toRow` turns a stored document into a row. `toRow` runs for every document that's read, so keep it cheap. Sorting needs an index, so a computed column can only be filtered. A search and the archived records come in a fixed order, which `listOrder` names and the toolbar shows.
- The page loads `loadFirstPage` in its loader with `shouldReload: false`, and passes the result to `useList`. Filters and sorting live in the address and belong to the list config, so leave them out of the route's `validateSearch`.
- `matchesFilter` in `src/lib/lists/filters.ts` runs TanStack Table's filter functions on each row in Convex. Filters compare stored values, never formatted text. Store a field that people filter by date as a day (`2026-12-30`), because the server can't know in which time zone a moment counts as a day.
- After changing what `searchText`, `sortName` or a count holds, add a migration with `runTriggers` for the table.
- A card opens through one real link: `LinkCard` with a `StretchedLink` as its title. Other buttons, links and badges in it get `relative z-10`.

- Other files of a record, such as the pages a recipe is from, are a list of ids. Its schema for creating takes `attachedFilesSchema`, `saveFiles` turns that into the ids, `showFiles` adds what people see, and `restoreFiles` brings back those of an old version. In a form, that's `filesInput` with `field.FilesField`, filled by `filesInputOf`. Show them with `FileList`. With `opensHere`, a file opens in the app, and the route has `fileId` in its search.

### Foods and long jobs

- `foods` are templates that all workspaces share. Only the import writes them, and it never touches an ingredient.
- An ingredient made from a food is a copy that belongs to the workspace, and `foodIds` links the two. Pickers offer foods through `useTemplates` in `entityTypes`. Every way to use a food goes through `addFood` in `convex/lib/ingredients.ts`, so that a workspace has one ingredient per food, and linking never changes a value that's there. A new source needs its index on `ingredients`.
- A source of foods is an entry in `foodSourceSchema` and `src/lib/food-sources.ts`, and an adapter in `convex/lib/food_sources/` that turns its data into `sourceFoodSchema`. A value that can't be true counts as unknown.
- Work that is too long for one function is a job. Its kind goes in `jobKindSchema`, `workflowOf` in `convex/lib/jobs.ts` and `src/lib/job-labels.ts`. Its steps are a `jobWorkflow`, which saves in batches through a `jobMutation` with the job in `ctx.job`. `startJob` starts it, and `advanceJob` counts what's done. Steps pass on ids and cursors, never much data, and a step that runs again must not save anything twice.
- People see jobs in the `JobsButton` of the header, and a `JobBanner` shows one kind on the page it's about. Never store the state of a job in the records it changes.
- A function for a workspace or for the whole instance, such as those for jobs, uses `scopeQuery` or `scopeMutation`: without a `workspaceId`, only admins may call it.
- Where data of a source is shown, name the source and its licence with `SourceLicences`.
- Convex refuses file names with hyphens in `convex/`, and packages that need `global`.

### Rich text

- A text can also mention a part of the record around it, such as what a step uses. That record provides a `LocalMentionsContext`. Elsewhere, only the name shows.
- A field for formatted text uses `richTextCodec` in the form's schema and `richTextSchema` in tables and arguments, and is edited with `field.RichTextField`. Fill the form with `z.encode`.
- Show it with `RichText`, which works on the server. Never import `components/rich-text/editor` directly, so its code loads only where someone edits. `richTextToPlain` gives the text for search and previews.
- A mention stores the kind and the id of a record. `MentionMenu` offers every kind in `entityKindSchema`.
- What the editor can write, `src/lib/schemas/rich-text.ts` has to accept and `RichText` has to show. Change all three together.
- `lexical` and all `@lexical/*` packages have the same exact version.

## Maintenance

Record a convention when the maintainer adopts it. Include the decision, rationale, and a code or test reference. If the example is on a feature branch, link the PR or commit and record that status. Update the entry when the convention changes. Keep undecided proposals in their issue or handover.
