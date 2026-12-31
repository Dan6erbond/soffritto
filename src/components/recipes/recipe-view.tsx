import { keyBy } from "es-toolkit";
import { useMemo } from "react";
import { AuthorSections } from "#/components/authors";
import { ChoiceToggle } from "#/components/choices/choice-toggle";
import { MappedBadge } from "#/components/choices/mapped-badge";
import { EntityBadge } from "#/components/entities/entity-badge";
import { FileThumbnail } from "#/components/file-thumbnail";
import { AmountText } from "#/components/foods/amount-text";
import { Photo } from "#/components/photo";
import { RichText } from "#/components/rich-text/rich-text";
import { Section } from "#/components/section";
import { Badge } from "#/components/ui/badge";
import { ValueList } from "#/components/value-list";
import { useCookieState } from "#/hooks/use-cookie-state";
import { useLocalized } from "#/hooks/use-localized";
import { formatMinutes } from "#/lib/format-minutes";
import { formatNumber } from "#/lib/format-number";
import { isWaiting, minutesByKind } from "#/lib/recipes/minutes";
import { scaleAmount, scaleRecipe } from "#/lib/recipes/scale";
import { stepKindIcons, stepKindLabels } from "#/lib/recipes/step-kinds";
import type { RecipeLine, RecipeStep, ShownRecipe } from "#/lib/schemas/recipe";
import { m } from "#/paraglide/messages";
import { LineText, lineBadge } from "./line-text";
import { RecipeFacts } from "./recipe-facts";
import { RecipeNutrition } from "./recipe-nutrition";
import {
	partsOf,
	type RecipePart,
	RecipePartsProvider,
	useRecipeParts,
} from "./recipe-parts";
import { ServingsStepper } from "./servings-stepper";

/**
 * Everything about a recipe except its title. Loads nothing itself. With other `servings`
 * than its own, it shows the amounts for those.
 */
export function RecipeView({
	recipe: written,
	servings = written.servings,
	onServingsChange,
}: {
	recipe: ShownRecipe;
	servings?: number;
	/** Lets the reader pick the number of portions. */
	onServingsChange?: (servings: number) => void;
}) {
	const recipe = useMemo(() => {
		const foods = keyBy(written.ingredients, ({ _id }) => _id);
		const factor = servings / written.servings;
		return {
			...written,
			...scaleRecipe(written, factor, ({ item }) =>
				"ingredientId" in item ? foods[item.ingredientId] : undefined,
			),
			yield: written.yield && scaleAmount(written.yield, factor),
		};
	}, [written, servings]);
	const description = useLocalized()(recipe.description);
	const parts = useMemo(() => partsOf(recipe), [recipe]);

	return (
		<RecipePartsProvider
			recipeId={recipe._id}
			parts={parts}
			steps={recipe.steps}
		>
			<div className="@container flex flex-col gap-6">
				<Photo
					url={recipe.photoUrl}
					className="aspect-video w-full @3xl:max-h-96"
				/>
				<RecipeFacts recipe={recipe} />
				{description && (
					<RichText text={description.value} lang={description.language} />
				)}
				<Parts
					recipe={recipe}
					servings={servings}
					onServingsChange={onServingsChange}
				/>
				<RecipeNutrition nutrition={recipe.nutrition} />
				<Times recipe={recipe} />
				<Source recipe={recipe} />
				<AuthorSections record={recipe} />
			</div>
		</RecipePartsProvider>
	);
}

const heading = "text-xl font-semibold tracking-tight";

const placeLabels = {
	list: m.recipe_ingredients_view_list,
	steps: m.recipe_ingredients_view_steps,
};

/** The ingredients next to the steps, or in the steps that use them. */
function Parts({
	recipe,
	servings,
	onServingsChange,
}: {
	recipe: ShownRecipe;
	servings: number;
	onServingsChange: ((servings: number) => void) | undefined;
}) {
	const factor = servings / recipe.servings;
	const { isUsed } = useRecipeParts();
	const [preferred, setPlace] = useCookieState("recipeIngredients");
	const canChoose = recipe.lines.some(({ id }) => isUsed(id));
	const inSteps = canChoose && preferred === "steps";
	const listed = inSteps
		? recipe.lines.filter(({ id }) => !isUsed(id))
		: recipe.lines;

	return (
		<>
			<div className="flex flex-wrap items-center justify-between gap-2">
				<div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
					{onServingsChange ? (
						<ServingsStepper
							servings={servings}
							own={recipe.servings}
							onChange={onServingsChange}
						/>
					) : (
						m.recipe_for_servings({ count: servings })
					)}
					{recipe.yield && (
						<span>
							{m.recipe_yield()} <AmountText amount={recipe.yield} />
						</span>
					)}
				</div>
				{canChoose && (
					<ChoiceToggle
						label={m.recipe_ingredients_view()}
						choices={["list", "steps"] as const}
						value={preferred}
						onValueChange={setPlace}
					>
						{(place) => placeLabels[place]()}
					</ChoiceToggle>
				)}
			</div>
			{(factor >= 2 || factor <= 0.5) && (
				<p className="rounded-lg bg-muted px-3 py-2 text-sm">
					{m.recipe_scaling_hint()}
				</p>
			)}
			<div className="grid gap-8 @3xl:grid-cols-[2fr_3fr]">
				{(!inSteps || listed.length > 0) && (
					<Ingredients
						lines={listed}
						title={
							inSteps ? m.recipe_ingredients_other() : m.recipe_ingredients()
						}
					/>
				)}
				<Steps steps={recipe.steps} showsUses={inSteps} />
			</div>
		</>
	);
}

function Ingredients({ lines, title }: { lines: RecipeLine[]; title: string }) {
	const { parts } = useRecipeParts();
	return (
		<section className="flex flex-col gap-3 self-start @3xl:sticky @3xl:top-4">
			<h2 className={heading}>{title}</h2>
			{lines.length === 0 && (
				<p className="text-sm text-muted-foreground">
					{m.recipe_ingredients_none()}
				</p>
			)}
			<ul aria-label={title} className="flex flex-col divide-y">
				{lines.map(({ id: lineId, note, isOptional }) => (
					<li key={lineId} className="py-2 wrap-anywhere empty:hidden">
						<PartLine
							part={parts.find(({ id }) => id === lineId)}
							note={note}
							isOptional={isOptional}
						/>
					</li>
				))}
			</ul>
		</section>
	);
}

/** An ingredient with its amount, which links to it. */
function PartLine({
	part,
	...line
}: { part: RecipePart | undefined } & Partial<
	Pick<RecipeLine, "note" | "isOptional">
>) {
	const entity = part?.entity;
	if (!entity) return null;
	return (
		<LineText {...line} amount={part.amount} food={part.food}>
			{(name) => <EntityBadge {...entity} text={name} className={lineBadge} />}
		</LineText>
	);
}

function Steps({
	steps,
	showsUses,
}: {
	steps: RecipeStep[];
	showsUses: boolean;
}) {
	return (
		<section className="flex flex-col gap-3 only:col-span-full">
			<h2 className={heading}>{m.recipe_steps()}</h2>
			{steps.length === 0 && (
				<p className="text-sm text-muted-foreground">{m.recipe_steps_none()}</p>
			)}
			<ol className="flex flex-col gap-6">
				{steps.map((step, index) => (
					<li key={step.id} className="flex gap-3">
						<span
							aria-hidden
							className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-medium text-primary-foreground"
						>
							{formatNumber(index + 1)}
						</span>
						<Step step={step} showsUses={showsUses} />
					</li>
				))}
			</ol>
		</section>
	);
}

function Step({
	step: { title: titles, text: texts, kind, minutes, isHandsOff, uses = [] },
	showsUses,
}: {
	step: RecipeStep;
	showsUses: boolean;
}) {
	const localize = useLocalized();
	const { partOfUse } = useRecipeParts();
	const title = localize(titles);
	const text = localize(texts);

	return (
		<div className="flex min-w-0 flex-1 flex-col gap-2 pt-0.5">
			{title && (
				<h3 className="font-medium" lang={title.language}>
					{title.value}
				</h3>
			)}
			{showsUses && uses.length > 0 && (
				<ul
					aria-label={m.recipe_step_uses()}
					className="flex flex-col gap-1 rounded-lg bg-muted px-3 py-2"
				>
					{uses.map(({ id, note }) => (
						<li key={id} className="wrap-anywhere empty:hidden">
							<PartLine part={partOfUse(id)} note={note} />
						</li>
					))}
				</ul>
			)}
			<RichText
				text={text?.value}
				lang={text?.language}
				className="text-base"
			/>
			<div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground empty:hidden">
				{kind && (
					<MappedBadge
						labels={stepKindLabels}
						icons={stepKindIcons}
						value={kind}
					/>
				)}
				{minutes !== undefined && formatMinutes(minutes)}
				{isHandsOff && !isWaiting(kind) && (
					<Badge variant="outline">{m.recipe_step_hands_off()}</Badge>
				)}
			</div>
		</div>
	);
}

/** Only for a recipe that takes several kinds of time. The total is at the top. */
function Times({ recipe }: { recipe: ShownRecipe }) {
	const times = minutesByKind(recipe);
	if (times.length < 2) return null;
	return (
		<Section title={m.recipe_time()}>
			<ValueList
				values={times.map(({ kind, minutes }) => ({
					label: kind ? stepKindLabels[kind]() : m.recipe_other_time(),
					value: formatMinutes(minutes),
				}))}
			/>
		</Section>
	);
}

function Source({
	recipe: { source, sourceFiles },
}: {
	recipe: Pick<ShownRecipe, "source" | "sourceFiles">;
}) {
	if (!source && sourceFiles.length === 0) return null;
	const { url, author } = source ?? {};
	return (
		<Section title={m.recipe_source()}>
			{(url || author) && (
				<p className="text-sm wrap-anywhere">
					{url ? (
						<a
							href={url}
							target="_blank"
							rel="noopener noreferrer"
							className="font-medium text-primary underline underline-offset-4"
						>
							{author ?? new URL(url).hostname}
						</a>
					) : (
						author
					)}
				</p>
			)}
			{sourceFiles.length > 0 && (
				<ul className="flex flex-wrap gap-2">
					{sourceFiles.map((file) => (
						<li key={file._id} className="max-w-full">
							<a
								href={file.url}
								target="_blank"
								rel="noopener noreferrer"
								className="flex items-center gap-3 rounded-lg border p-2 pr-3 text-sm hover:bg-accent"
							>
								<FileThumbnail file={file} />
								<span className="min-w-0 wrap-anywhere">{file.name}</span>
							</a>
						</li>
					))}
				</ul>
			)}
		</Section>
	);
}
