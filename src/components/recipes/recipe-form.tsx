import { EllipsisVertical } from "lucide-react";
import { useState } from "react";
import { AmountField } from "#/components/form/amount-field";
import {
	AddTranslationItems,
	FormLanguageProvider,
	FormLanguageSwitch,
} from "#/components/form/form-language";
import { FormRoot } from "#/components/form/form-root";
import { withForm } from "#/components/form/use-app-form";
import type { Draft } from "#/components/form/use-draft";
import { IconTooltip } from "#/components/icon-tooltip";
import { Page } from "#/components/page";
import { Button } from "#/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu";
import { FieldLegend, FieldSet } from "#/components/ui/field";
import { stepKindLabels } from "#/lib/recipes/step-kinds";
import type { Localized } from "#/lib/schemas/common/localized";
import { stepKindSchema } from "#/lib/schemas/recipe";
import { m } from "#/paraglide/messages";
import type { Id } from "#convex/dataModel";
import { recipeInput } from "./empty-recipe";
import { FormParts } from "./form-parts";
import { IngredientLines } from "./ingredient-lines";
import { RecipeImport } from "./recipe-import";
import { StepList } from "./step-list";

/** The page for writing a recipe, a new one or one that's there already. */
export const RecipeForm = withForm({
	defaultValues: recipeInput,
	props: {
		recipeId: undefined as string | undefined,
		importId: undefined as Id<"chats"> | undefined,
		onImportIdChange: undefined as
			| ((id: Id<"chats"> | undefined) => void)
			| undefined,
		title: "",
		draft: {} as Draft,
	},
	render: function Render({
		form,
		recipeId,
		importId,
		onImportIdChange,
		title,
		draft,
	}) {
		const [isStreaming, setIsStreaming] = useState(false);
		return (
			<form.Subscribe selector={({ values }) => values.title}>
				{(titles) => (
					<FormLanguageProvider title={titles as Localized<string> | undefined}>
						<Page
							title={title}
							actions={
								<div className="flex items-center gap-2">
									<FormLanguageSwitch />
									<FormMenu />
								</div>
							}
						>
							{!recipeId && (
								<RecipeImport
									form={form}
									importId={importId}
									onImportIdChange={onImportIdChange ?? (() => {})}
									onStreamingChange={setIsStreaming}
								/>
							)}
							<FormRoot form={form}>
								<fieldset
									disabled={isStreaming}
									className="flex min-w-0 flex-col gap-6"
								>
									<FormParts form={form} recipeId={recipeId}>
										<form.AppField name="title">
											{(field) => (
												<field.LocalizedField label={m.recipe_title()}>
													{({
														placeholder = m.recipe_title_hint(),
														...input
													}) => (
														<field.TextField
															{...input}
															placeholder={placeholder}
															autoComplete="off"
														/>
													)}
												</field.LocalizedField>
											)}
										</form.AppField>
										<FieldSet>
											<FieldLegend>{m.recipe_ingredients()}</FieldLegend>
											<div className="w-24">
												<form.AppField name="servings">
													{(field) => (
														<field.TextField
															label={m.recipe_servings()}
															inputMode="decimal"
															autoComplete="off"
														/>
													)}
												</form.AppField>
											</div>
											<IngredientLines form={form} />
										</FieldSet>
										<FieldSet>
											<FieldLegend>{m.recipe_steps()}</FieldLegend>
											<StepList form={form} />
										</FieldSet>
									</FormParts>
									<RecipeDetails form={form} />
									<form.UnsavedChangesBar draft={draft} />
								</fieldset>
							</FormRoot>
						</Page>
					</FormLanguageProvider>
				)}
			</form.Subscribe>
		);
	},
});

function FormMenu() {
	return (
		<DropdownMenu>
			<IconTooltip label={m.recipe_menu()}>
				<DropdownMenuTrigger render={<Button variant="ghost" size="icon" />}>
					<EllipsisVertical />
				</DropdownMenuTrigger>
			</IconTooltip>
			<DropdownMenuContent align="end" className="w-auto">
				<AddTranslationItems />
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

/** What a recipe can do without. */
const RecipeDetails = withForm({
	defaultValues: recipeInput,
	render: ({ form }) => (
		<FieldSet>
			<FieldLegend>{m.recipe_more()}</FieldLegend>
			<form.AppField name="photo">
				{(field) => <field.PhotoField label={m.photo()} />}
			</form.AppField>
			<form.AppField name="description">
				{(field) => (
					<field.LocalizedField label={m.recipe_description()}>
						{(input) => <field.RichTextField {...input} size="small" />}
					</field.LocalizedField>
				)}
			</form.AppField>
			<form.AppField name="tags">
				{(field) => <field.TagNamesField label={m.recipe_tags()} />}
			</form.AppField>
			<AmountField form={form} fields="yield" label={m.recipe_yield()} />
			<FieldSet>
				<FieldLegend variant="label">{m.recipe_extra_time()}</FieldLegend>
				<p className="text-sm text-muted-foreground">
					{m.recipe_extra_time_hint()}
				</p>
				<div className="@container">
					<div className="grid grid-cols-2 gap-2 @md:grid-cols-3 @2xl:grid-cols-5">
						{stepKindSchema.options.map((kind) => (
							<form.AppField key={kind} name={`extraMinutes.${kind}`}>
								{(field) => (
									<field.TextField
										label={stepKindLabels[kind]()}
										inputMode="numeric"
										autoComplete="off"
									/>
								)}
							</form.AppField>
						))}
					</div>
				</div>
			</FieldSet>
			<FieldSet>
				<FieldLegend variant="label">{m.recipe_source()}</FieldLegend>
				<form.AppField name="source.url">
					{(field) => (
						<field.TextField
							type="url"
							label={m.recipe_source_url()}
							autoComplete="off"
						/>
					)}
				</form.AppField>
				<form.AppField name="source.author">
					{(field) => (
						<field.TextField
							label={m.recipe_source_author()}
							autoComplete="off"
						/>
					)}
				</form.AppField>
				<form.AppField name="sourceFiles">
					{(field) => (
						<field.FilesField
							label={m.recipe_source_files()}
							description={m.recipe_source_files_hint()}
						/>
					)}
				</form.AppField>
			</FieldSet>
		</FieldSet>
	),
});
