import { convexQuery } from "@convex-dev/react-query";
import { useSelector } from "@tanstack/react-form";
import { useQueryClient } from "@tanstack/react-query";
import { Link2 } from "lucide-react";
import { useState } from "react";
import { z } from "zod";
import { ConfirmDialog } from "#/components/confirm-dialog";
import { EntityBadge } from "#/components/entities/entity-badge";
import { errorText } from "#/components/error-text";
import { useFormLanguage } from "#/components/form/form-language";
import { FormRoot } from "#/components/form/form-root";
import { parsedSubmit } from "#/components/form/submit";
import { useAppForm, withForm } from "#/components/form/use-app-form";
import { FieldError } from "#/components/ui/field";
import { Spinner } from "#/components/ui/spinner";
import { useFoodMatches, useItemMatches } from "#/hooks/use-item-matches";
import { useReadRecipePage, useRecipeFrom } from "#/hooks/use-recipe-page";
import { useWorkspace } from "#/hooks/use-workspace";
import {
	type ImportedRecipe,
	namesInLines,
	readDraftLines,
	recipeFromDraft,
} from "#/lib/recipes/from-draft";
import { sortImportedTags } from "#/lib/recipes/import-tags";
import { type RecipeDraft, recipeUrlInput } from "#/lib/schemas/recipe-draft";
import { typedKeys } from "#/lib/typed-keys";
import { m } from "#/paraglide/messages";
import { getLocale } from "#/paraglide/runtime";
import { api } from "#convex/api";
import { recipeInput } from "./empty-recipe";
import { ImportedTags } from "./imported-tags";
import { ImportedUnits } from "./imported-units";

const importSchema = z.object({ url: recipeUrlInput });

/** Fills the form for a new recipe with the one on a web page. */
export const RecipeImport = withForm({
	defaultValues: recipeInput,
	render: function Render({ form }) {
		const workspace = useWorkspace();
		const queryClient = useQueryClient();
		const chosen = useFormLanguage();
		const findItems = useItemMatches(undefined);
		const findFoods = useFoodMatches();
		const [imported, setImported] = useState<ImportedRecipe>();
		const [suggestedTags, setSuggestedTags] = useState<string[]>([]);
		const [toConfirm, setToConfirm] = useState<string>();

		async function fill(draft: RecipeDraft) {
			const language = draft.language ?? chosen?.language ?? getLocale();
			const lines = readDraftLines(draft);
			const names = namesInLines(lines);
			const items = await findItems(names);
			const unknown = names.filter((name) => !items.get(name));
			const foods = await findFoods(unknown, language);
			const recipe = recipeFromDraft(
				draft,
				lines,
				{ items, foods },
				{ language, measureRegion: workspace.measureRegion },
			);
			for (const field of typedKeys(recipe.values)) {
				form.setFieldValue(field, recipe.values[field]);
			}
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
			chosen?.setLanguage(language);
			setImported(recipe);
			// Where the page really is, to find the recipe again.
			if (draft.source?.url) link.setFieldValue("url", draft.source.url);
		}
		const page = useReadRecipePage(fill);

		const link = useAppForm({
			defaultValues: { url: "" },
			validators: { onSubmit: importSchema },
			onSubmit: parsedSubmit(importSchema, async ({ url }) => {
				if (form.state.isDefaultValue) await page.mutateAsync(url);
				else setToConfirm(url);
			}),
			onSubmitInvalid: () => page.reset(),
		});
		const typed = useSelector(link.store, ({ values }) => values.url);
		const existing = useRecipeFrom(typed);

		return (
			<section
				aria-label={m.recipe_import()}
				className="@container flex flex-col gap-4 rounded-lg border bg-muted/30 p-4"
			>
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
							disabled={page.isPending}
							className="@md:mt-7"
						>
							{page.isPending ? <Spinner /> : <Link2 />}
							{m.recipe_import_start()}
						</link.SubmitButton>
					</div>
				</FormRoot>
				{page.isError && <FieldError>{errorText(page.error)}</FieldError>}
				{existing && (
					<p className="text-sm">
						{m.recipe_import_exists()}{" "}
						<EntityBadge kind="recipe" id={existing._id} />
					</p>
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
					isOpen={toConfirm !== undefined}
					title={m.recipe_import_replace_title()}
					description={m.recipe_import_replace_description()}
					confirm={m.recipe_import_replace()}
					onCancel={() => setToConfirm(undefined)}
					onConfirm={() => {
						if (toConfirm) page.mutate(toConfirm);
						setToConfirm(undefined);
					}}
				/>
			</section>
		);
	},
});
