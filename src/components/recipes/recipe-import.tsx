import { convexQuery } from "@convex-dev/react-query";
import { useSelector } from "@tanstack/react-form";
import { useQueryClient } from "@tanstack/react-query";
import {
	ChevronDown,
	FilePlus2,
	FileText,
	Link2,
	Paperclip,
	RotateCcw,
	Sparkles,
	Square,
	TriangleAlert,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { ModelGroups } from "#/components/ai/model-groups";
import { Attachments } from "#/components/chat/attachments";
import { ConfirmDialog } from "#/components/confirm-dialog";
import { EntityBadge } from "#/components/entities/entity-badge";
import { errorText } from "#/components/error-text";
import { useFormLanguage } from "#/components/form/form-language";
import { FormRoot } from "#/components/form/form-root";
import { parsedSubmit } from "#/components/form/submit";
import { useAppForm, withForm } from "#/components/form/use-app-form";
import { Button } from "#/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu";
import { FieldError, FieldLabel } from "#/components/ui/field";
import {
	FileUpload,
	FileUploadDropzone,
	FileUploadTrigger,
} from "#/components/ui/file-upload";
import { Spinner } from "#/components/ui/spinner";
import { useAttachments } from "#/hooks/use-attachments";
import { useFoodMatches, useItemMatches } from "#/hooks/use-item-matches";
import {
	useRecipeImport,
	useRecipeImportModels,
} from "#/hooks/use-recipe-import";
import { useReadRecipePage, useRecipeFrom } from "#/hooks/use-recipe-page";
import { useWorkspace } from "#/hooks/use-workspace";
import { isSameModel } from "#/lib/ai/features";
import { runState } from "#/lib/chats";
import { errorCodeOf } from "#/lib/errors";
import {
	type ImportedRecipe,
	namesInLines,
	readDraftLines,
	recipeFromDraft,
} from "#/lib/recipes/from-draft";
import { sortImportedTags } from "#/lib/recipes/import-tags";
import { parsePartialDraft } from "#/lib/recipes/partial-draft";
import type { ModelChoice, OfferedModel } from "#/lib/schemas/ai-provider";
import {
	type AttachmentType,
	attachmentTypeSchema,
	filesInputOf,
	isPhotoType,
	MAX_ATTACHMENTS,
	MAX_FILE_BYTES,
	MAX_ORIGINAL_PHOTO_BYTES,
} from "#/lib/schemas/file";
import {
	MAX_IMPORT_TEXT,
	type RecipeDraft,
	recipeUrlInput,
} from "#/lib/schemas/recipe-draft";
import { emptyRichText } from "#/lib/schemas/rich-text";
import { richTextToMarkdown } from "#/lib/schemas/rich-text-markdown";
import { typedKeys } from "#/lib/typed-keys";
import { m } from "#/paraglide/messages";
import { getLocale } from "#/paraglide/runtime";
import { api } from "#convex/api";
import type { Id } from "#convex/dataModel";
import { recipeInput } from "./empty-recipe";
import { ImportedTags } from "./imported-tags";
import { ImportedUnits } from "./imported-units";

const importSchema = z.object({ url: recipeUrlInput });
type ImportMode = "link" | "text" | "files";
type PendingAction =
	| { kind: "link"; url: string }
	| { kind: "pageAi"; url: string }
	| { kind: "text"; text: string }
	| { kind: "files" };

const modelKey = ({ providerId, model }: ModelChoice) =>
	`${providerId} ${model}`;

const canModelReadAll = (
	model: OfferedModel,
	types: readonly AttachmentType[],
) => types.every((type) => model.readable.includes(type));

function ImportModelMenu({
	models,
	value,
	requiredTypes,
	onChange,
}: {
	models: OfferedModel[];
	value: OfferedModel | undefined;
	requiredTypes: readonly AttachmentType[];
	onChange: (model: OfferedModel) => void;
}) {
	if (models.length <= 1) return null;
	return (
		<DropdownMenu>
			<DropdownMenuTrigger
				render={
					<Button
						type="button"
						variant="outline"
						size="sm"
						aria-label={m.recipe_import_model({
							model: value?.model ?? "",
						})}
					/>
				}
			>
				<span className="max-w-44 truncate">{value?.model ?? "—"}</span>
				<ChevronDown />
			</DropdownMenuTrigger>
			<DropdownMenuContent align="start" className="w-auto max-w-80">
				<DropdownMenuRadioGroup
					value={value ? modelKey(value) : ""}
					onValueChange={(key) => {
						const picked = models.find((entry) => modelKey(entry) === key);
						if (picked && canModelReadAll(picked, requiredTypes)) {
							onChange(picked);
						}
					}}
				>
					<ModelGroups models={models}>
						{(entry) => (
							<DropdownMenuRadioItem
								key={modelKey(entry)}
								value={modelKey(entry)}
								disabled={!canModelReadAll(entry, requiredTypes)}
								closeOnClick
							>
								<span className="wrap-anywhere">{entry.model}</span>
							</DropdownMenuRadioItem>
						)}
					</ModelGroups>
				</DropdownMenuRadioGroup>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

/** Fills the form for a new recipe from a web page, or with AI from text, photos or PDFs. */
export const RecipeImport = withForm({
	defaultValues: recipeInput,
	props: {
		importId: undefined as Id<"chats"> | undefined,
		onImportIdChange: (() => {}) as (id: Id<"chats"> | undefined) => void,
		onStreamingChange: (() => {}) as (isStreaming: boolean) => void,
	},
	render: function Render({
		form,
		importId,
		onImportIdChange,
		onStreamingChange,
	}) {
		const workspace = useWorkspace();
		const queryClient = useQueryClient();
		const chosen = useFormLanguage();
		const findItems = useItemMatches(undefined);
		const findFoods = useFoodMatches();
		const importModels = useRecipeImportModels();
		const hasAi = importModels.length > 0;

		const [mode, setMode] = useState<ImportMode>("link");
		const [defaultImportText] = useState(() => ({ text: emptyRichText() }));
		const [selectedModel, setSelectedModel] = useState<OfferedModel>();
		const [imported, setImported] = useState<ImportedRecipe>();
		const [suggestedTags, setSuggestedTags] = useState<string[]>([]);
		const [pending, setPending] = useState<PendingAction>();
		const lineIdsRef = useRef<string[]>([]);
		const stepIdsRef = useRef<string[]>([]);
		const finalizedRunRef = useRef<string | undefined>(undefined);

		const files = useAttachments();
		const aiImport = useRecipeImport(importId);

		// Notify parent whether the AI is currently streaming so the form can be locked.
		useEffect(() => {
			onStreamingChange(aiImport.isRunning);
			return () => onStreamingChange(false);
		}, [aiImport.isRunning, onStreamingChange]);

		async function applyDraft(
			draft: RecipeDraft,
			options: {
				fromAi: boolean;
				byId?: Map<
					string,
					NonNullable<typeof aiImport.importDoc>["ingredients"][number]
				>;
				sourceFiles?: NonNullable<typeof aiImport.importDoc>["files"];
			},
		) {
			const language = draft.language ?? chosen?.language ?? getLocale();
			const lines = readDraftLines(draft, lineIdsRef.current);
			lineIdsRef.current = lines.map(({ id }) => id);
			const unmatchedLines = lines.filter(
				({ ingredientId }) => !ingredientId || !options.byId?.has(ingredientId),
			);
			const names = namesInLines(unmatchedLines);
			const items = await findItems(names);
			const unknown = names.filter((name) => !items.get(name));
			const foods = await findFoods(unknown, language);
			const recipe = recipeFromDraft(
				draft,
				lines,
				{ items, foods, byId: options.byId },
				{
					language,
					measureRegion: workspace.measureRegion,
					format: options.fromAi ? "markdown" : "plain",
					existingStepIds: stepIdsRef.current,
				},
			);
			stepIdsRef.current = recipe.values.steps.map(({ id }) => id);

			for (const field of typedKeys(recipe.values)) {
				form.setFieldValue(field, recipe.values[field]);
			}
			if (options.fromAi) {
				form.setFieldValue("tags", draft.tags ?? []);
				setSuggestedTags([]);
			} else {
				const known = await queryClient.ensureQueryData(
					convexQuery(api.tags.list, { workspaceId: workspace._id }),
				);
				const tags = sortImportedTags(
					draft.tags ?? [],
					known.map(({ name }) => name),
					workspace.importTags,
				);
				form.setFieldValue("tags", tags.applied);
				setSuggestedTags(tags.suggested);
			}
			if (options.sourceFiles && options.sourceFiles.length > 0) {
				form.setFieldValue("sourceFiles", filesInputOf(options.sourceFiles));
			}
			chosen?.setLanguage(language);
			setImported(recipe);
			if (draft.source?.url) link.setFieldValue("url", draft.source.url);
		}

		// Live partial streaming into the form while the AI is reading.
		useEffect(() => {
			if (!aiImport.isRunning || !aiImport.streamedText) return;
			const partial = parsePartialDraft(aiImport.streamedText);
			if (!partial) return;
			const language = partial.language ?? chosen?.language ?? getLocale();
			const lines = readDraftLines(partial, lineIdsRef.current);
			lineIdsRef.current = lines.map(({ id }) => id);
			const recipe = recipeFromDraft(
				partial,
				lines,
				{ items: new Map(), foods: new Map() },
				{
					language,
					measureRegion: workspace.measureRegion,
					format: "markdown",
					existingStepIds: stepIdsRef.current,
				},
			);
			stepIdsRef.current = recipe.values.steps.map(({ id }) => id);
			for (const field of typedKeys(recipe.values)) {
				form.setFieldValue(field, recipe.values[field]);
			}
			if (partial.tags) form.setFieldValue("tags", partial.tags);
			chosen?.setLanguage(language);
		}, [
			aiImport.isRunning,
			aiImport.streamedText,
			chosen,
			form,
			workspace.measureRegion,
		]);

		// Finalize once the run finishes (either validated draft or partial recovery).
		useEffect(() => {
			const doc = aiImport.importDoc;
			const run = doc?.lastRun;
			if (!doc || !run || run.finishedAt === undefined) return;
			if (finalizedRunRef.current === run._id) return;
			finalizedRunRef.current = run._id;

			if (doc.draft) {
				const byId = new Map(
					doc.ingredients.map((ingredient) => [ingredient._id, ingredient]),
				);
				void applyDraft(doc.draft, {
					fromAi: true,
					byId,
					sourceFiles: doc.files,
				});
			} else if (doc.partialText) {
				const partial = parsePartialDraft(doc.partialText);
				if (partial) {
					void applyDraft(partial, {
						fromAi: true,
						sourceFiles: doc.files,
					});
				} else if (doc.files.length > 0) {
					form.setFieldValue("sourceFiles", filesInputOf(doc.files));
				}
			}
		});

		const page = useReadRecipePage((draft) => {
			lineIdsRef.current = [];
			stepIdsRef.current = [];
			onImportIdChange(undefined);
			return applyDraft(draft, { fromAi: false });
		});

		const link = useAppForm({
			defaultValues: { url: "" },
			validators: { onSubmit: importSchema },
			onSubmit: parsedSubmit(importSchema, async ({ url }) => {
				if (form.state.isDefaultValue) await page.mutateAsync(url);
				else setPending({ kind: "link", url });
			}),
			onSubmitInvalid: () => page.reset(),
		});
		const typed = useSelector(link.store, ({ values }) => values.url);
		const existing = useRecipeFrom(typed);

		const textForm = useAppForm({
			defaultValues: defaultImportText,
			onSubmit: async ({ value }) => {
				const markdown = richTextToMarkdown(JSON.stringify(value.text))
					.trim()
					.slice(0, MAX_IMPORT_TEXT);
				if (!markdown) return;
				confirmOrRun({ kind: "text", text: markdown });
			},
		});
		const pastedMarkdown = useSelector(textForm.store, ({ values }) =>
			richTextToMarkdown(JSON.stringify(values.text)).trim(),
		);

		const attachedTypes = files.attachments.map(({ type }) => type);
		const importFileTypes = (aiImport.importDoc?.files ?? []).map(
			({ contentType }) => contentType,
		);
		const requiredFileTypes =
			mode === "files" ? attachedTypes : importFileTypes;

		const compatibleFileModel =
			(selectedModel && canModelReadAll(selectedModel, attachedTypes)
				? selectedModel
				: undefined) ??
			importModels.find((entry) => canModelReadAll(entry, attachedTypes));

		const retryModel =
			(selectedModel && canModelReadAll(selectedModel, importFileTypes)
				? selectedModel
				: undefined) ??
			importModels.find(
				(entry) =>
					aiImport.importDoc &&
					isSameModel(entry, aiImport.importDoc.model) &&
					canModelReadAll(entry, importFileTypes),
			) ??
			importModels.find((entry) => canModelReadAll(entry, importFileTypes));

		async function runAction(action: PendingAction) {
			lineIdsRef.current = [];
			stepIdsRef.current = [];
			finalizedRunRef.current = undefined;
			if (action.kind === "link") {
				onImportIdChange(undefined);
				await page.mutateAsync(action.url);
				return;
			}
			if (action.kind === "pageAi") {
				const id = await aiImport.startFromUrl.mutateAsync({
					url: action.url,
					model: selectedModel && {
						providerId: selectedModel.providerId,
						model: selectedModel.model,
					},
				});
				onImportIdChange(id);
				return;
			}
			if (action.kind === "text") {
				const id = await aiImport.start({
					text: action.text,
					model: selectedModel && {
						providerId: selectedModel.providerId,
						model: selectedModel.model,
					},
				});
				onImportIdChange(id);
				return;
			}
			if (!compatibleFileModel) return;
			const id = await aiImport.start({
				files: files.uploaded,
				model: {
					providerId: compatibleFileModel.providerId,
					model: compatibleFileModel.model,
				},
			});
			files.clear();
			onImportIdChange(id);
		}

		function confirmOrRun(action: PendingAction) {
			if (form.state.isDefaultValue) void runAction(action);
			else setPending(action);
		}

		const lastRun = aiImport.importDoc?.lastRun;
		const status = lastRun ? runState(lastRun) : undefined;
		const showPageAiFallback =
			hasAi &&
			page.isError &&
			errorCodeOf(page.error) === "page_without_recipe" &&
			Boolean(recipeUrlInput.safeParse(typed).data);

		return (
			<section
				aria-label={m.recipe_import()}
				className="@container flex flex-col gap-4 rounded-lg border bg-muted/30 p-4"
			>
				{hasAi && (
					<div role="tablist" className="flex flex-wrap gap-1">
						{(
							[
								["link", Link2, m.recipe_import_tab_link()],
								["text", FileText, m.recipe_import_tab_text()],
								["files", Paperclip, m.recipe_import_tab_files()],
							] as const
						).map(([tab, Icon, label]) => (
							<Button
								key={tab}
								type="button"
								role="tab"
								aria-selected={mode === tab}
								variant={mode === tab ? "secondary" : "ghost"}
								size="sm"
								disabled={aiImport.isRunning}
								onClick={() => setMode(tab)}
							>
								<Icon />
								{label}
							</Button>
						))}
					</div>
				)}

				{mode === "link" && (
					<>
						<FormRoot form={link}>
							<div className="flex flex-col gap-2 @md:flex-row @md:items-start">
								<div className="min-w-0 flex-1">
									<link.AppField name="url">
										{(field) => (
											<field.TextField
												label={m.recipe_import()}
												// Not `url`, which refuses an address without "https://".
												inputMode="url"
												placeholder="https://"
												autoComplete="off"
												autoCapitalize="none"
												enterKeyHint="go"
											/>
										)}
									</link.AppField>
								</div>
								<link.SubmitButton
									variant="secondary"
									disabled={page.isPending || aiImport.isRunning}
									className="@md:mt-7"
								>
									{page.isPending ? <Spinner /> : <Link2 />}
									{m.recipe_import_start()}
								</link.SubmitButton>
							</div>
						</FormRoot>
						{page.isError && !showPageAiFallback && (
							<FieldError>{errorText(page.error)}</FieldError>
						)}
						{showPageAiFallback && (
							<div className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-background p-3 text-sm">
								<p className="text-muted-foreground">
									{m.recipe_import_page_with_ai()}
								</p>
								<Button
									type="button"
									variant="secondary"
									size="sm"
									disabled={aiImport.isStarting || aiImport.isRunning}
									onClick={() => {
										const parsed = recipeUrlInput.safeParse(typed).data;
										if (parsed) confirmOrRun({ kind: "pageAi", url: parsed });
									}}
								>
									{aiImport.isStarting ? <Spinner /> : <Sparkles />}
									{m.recipe_import_ai_start()}
								</Button>
							</div>
						)}
						{existing && (
							<p className="text-sm">
								{m.recipe_import_exists()}{" "}
								<EntityBadge kind="recipe" id={existing._id} />
							</p>
						)}
					</>
				)}

				{hasAi && mode === "text" && (
					<FormRoot form={textForm}>
						<textForm.AppField name="text">
							{(field) => (
								<field.RichTextField label={m.recipe_import_text_label()} />
							)}
						</textForm.AppField>
						<div className="flex flex-wrap items-center gap-2">
							<textForm.SubmitButton
								variant="secondary"
								disabled={
									!pastedMarkdown || aiImport.isStarting || aiImport.isRunning
								}
							>
								{aiImport.isStarting ? <Spinner /> : <Sparkles />}
								{m.recipe_import_ai_start()}
							</textForm.SubmitButton>
							<ImportModelMenu
								models={importModels}
								value={selectedModel ?? importModels[0]}
								requiredTypes={[]}
								onChange={setSelectedModel}
							/>
						</div>
					</FormRoot>
				)}

				{hasAi && mode === "files" && (
					<div className="flex flex-col gap-3">
						<FieldLabel>{m.recipe_import_files_label()}</FieldLabel>
						{files.attachments.length > 0 && (
							<Attachments
								attachments={files.attachments}
								readable={compatibleFileModel?.readable ?? []}
								onRemove={files.remove}
							/>
						)}
						<FileUpload
							multiple
							disabled={aiImport.isRunning}
							aria-label={m.recipe_import_files_label()}
							accept={attachmentTypeSchema.options.join()}
							maxFiles={MAX_ATTACHMENTS}
							onFileValidate={({ name, type, size }) => {
								if (!attachmentTypeSchema.safeParse(type).success) {
									return m.files_wrong_type();
								}
								const limit = isPhotoType(type)
									? MAX_ORIGINAL_PHOTO_BYTES
									: MAX_FILE_BYTES;
								return size > limit ? m.files_too_large({ name }) : null;
							}}
							onFileReject={(_, message) => toast.error(message)}
							onUpload={async (picked) => {
								files.add(picked);
							}}
						>
							<FileUploadDropzone
								tabIndex={-1}
								className="min-h-24 cursor-pointer gap-2 p-3"
							>
								<p className="hidden text-sm text-muted-foreground pointer-fine:block">
									{m.files_drop()}
								</p>
								<FileUploadTrigger
									render={
										<Button
											type="button"
											variant="outline"
											size="sm"
											disabled={aiImport.isRunning}
										/>
									}
								>
									<FilePlus2 />
									{m.recipe_import_files_add()}
								</FileUploadTrigger>
							</FileUploadDropzone>
						</FileUpload>
						{files.attachments.length > 0 && !compatibleFileModel && (
							<p className="flex items-center gap-1.5 text-sm text-destructive">
								<TriangleAlert aria-hidden className="size-4 shrink-0" />
								{m.recipe_import_no_file_model()}
							</p>
						)}
						<div className="flex flex-wrap items-center gap-2">
							<Button
								type="button"
								variant="secondary"
								disabled={
									files.uploaded.length === 0 ||
									files.isUploading ||
									!compatibleFileModel ||
									aiImport.isStarting ||
									aiImport.isRunning
								}
								onClick={() => confirmOrRun({ kind: "files" })}
							>
								{aiImport.isStarting ? <Spinner /> : <Sparkles />}
								{m.recipe_import_ai_start()}
							</Button>
							<ImportModelMenu
								models={importModels}
								value={compatibleFileModel}
								requiredTypes={attachedTypes}
								onChange={setSelectedModel}
							/>
						</div>
					</div>
				)}

				{aiImport.isRunning && lastRun && (
					<div className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-background p-3 text-sm">
						<span className="flex items-center gap-2">
							<Spinner />
							{m.recipe_import_reading()}
						</span>
						<Button
							type="button"
							variant="outline"
							size="sm"
							disabled={aiImport.isStopping}
							onClick={() => void aiImport.stop(lastRun._id)}
						>
							<Square />
							{m.recipe_import_stop()}
						</Button>
					</div>
				)}

				{!aiImport.isRunning &&
					aiImport.importDoc &&
					(status === "failed" || status === "stopped") && (
						<div className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-background p-3 text-sm">
							<span
								className={
									status === "failed"
										? "text-destructive"
										: "text-muted-foreground"
								}
							>
								{status === "failed" && lastRun?.error
									? errorText({ data: { code: lastRun.error } })
									: m.recipe_import_stopped()}
							</span>
							<div className="flex flex-wrap items-center gap-2">
								<ImportModelMenu
									models={importModels}
									value={retryModel}
									requiredTypes={requiredFileTypes}
									onChange={setSelectedModel}
								/>
								<Button
									type="button"
									variant="outline"
									size="sm"
									disabled={!retryModel || aiImport.isStarting}
									onClick={() => {
										if (!aiImport.importDoc || !retryModel) return;
										lineIdsRef.current = [];
										stepIdsRef.current = [];
										finalizedRunRef.current = undefined;
										void aiImport.retry(aiImport.importDoc._id, {
											providerId: retryModel.providerId,
											model: retryModel.model,
										});
									}}
								>
									<RotateCcw />
									{m.recipe_import_retry()}
								</Button>
							</div>
						</div>
					)}

				<ImportedTags form={form} suggested={suggestedTags} />
				{imported?.versions && (
					<ImportedUnits
						// Starts over with the next recipe.
						key={imported.versions.original.lines[0]?.id}
						form={form}
						versions={imported.versions}
						temperatures={imported.temperatures}
					/>
				)}
				<ConfirmDialog
					isOpen={pending !== undefined}
					title={m.recipe_import_replace_title()}
					description={m.recipe_import_replace_description()}
					confirm={m.recipe_import_replace()}
					onCancel={() => setPending(undefined)}
					onConfirm={() => {
						if (pending) void runAction(pending);
						setPending(undefined);
					}}
				/>
			</section>
		);
	},
});
