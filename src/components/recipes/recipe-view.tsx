import { keyBy } from "es-toolkit";
import { MappedBadge } from "#/components/choices/mapped-badge";
import { EntityBadge } from "#/components/entities/entity-badge";
import { AmountText } from "#/components/foods/amount-text";
import { Photo } from "#/components/photo";
import { RichText } from "#/components/rich-text/rich-text";
import { Section } from "#/components/section";
import { ValueList } from "#/components/value-list";
import { useLocalized } from "#/hooks/use-localized";
import { formatMinutes } from "#/lib/format-minutes";
import { formatNumber } from "#/lib/format-number";
import { minutesByKind } from "#/lib/recipes/minutes";
import { stepKindIcons, stepKindLabels } from "#/lib/recipes/step-kinds";
import type { RecipeStep, ShownRecipe } from "#/lib/schemas/recipe";
import { m } from "#/paraglide/messages";
import { LineText } from "./line-text";
import { RecipeFacts } from "./recipe-facts";

/** Everything about a recipe except its title. Loads nothing itself. */
export function RecipeView({ recipe }: { recipe: ShownRecipe }) {
	const description = useLocalized()(recipe.description);

	return (
		<div className="@container flex flex-col gap-6">
			<Photo
				url={recipe.photoUrl}
				className="aspect-video w-full @3xl:max-h-96"
			/>
			<RecipeFacts recipe={recipe} />
			{description && (
				<RichText text={description.value} lang={description.language} />
			)}
			<div className="grid gap-8 @3xl:grid-cols-[2fr_3fr]">
				<Ingredients recipe={recipe} />
				<Steps steps={recipe.steps} />
			</div>
			<Times recipe={recipe} />
			<Source source={recipe.source} />
		</div>
	);
}

const heading = "text-xl font-semibold tracking-tight";

function Ingredients({ recipe }: { recipe: ShownRecipe }) {
	const foods = keyBy(recipe.ingredients, ({ _id }) => _id);

	return (
		<section className="flex flex-col gap-3 self-start @3xl:sticky @3xl:top-4">
			<h2 className={heading}>{m.recipe_ingredients()}</h2>
			<p className="text-sm text-muted-foreground">
				{m.recipe_for_servings({
					count: recipe.servings,
				})}
				{recipe.yield && (
					<>
						{" · "}
						{m.recipe_yield()} <AmountText amount={recipe.yield} />
					</>
				)}
			</p>
			{recipe.lines.length === 0 && (
				<p className="text-sm text-muted-foreground">
					{m.recipe_ingredients_none()}
				</p>
			)}
			<ul className="flex flex-col divide-y">
				{recipe.lines.map(({ id, item, ...line }) => {
					const food = foods[item.ingredientId];
					return (
						food && (
							<li key={id} className="py-2 wrap-anywhere">
								<LineText {...line} food={food}>
									{(name) => (
										<EntityBadge
											kind="ingredient"
											id={item.ingredientId}
											text={name}
										/>
									)}
								</LineText>
							</li>
						)
					);
				})}
			</ul>
		</section>
	);
}

function Steps({ steps }: { steps: RecipeStep[] }) {
	const localize = useLocalized();
	return (
		<section className="flex flex-col gap-3">
			<h2 className={heading}>{m.recipe_steps()}</h2>
			{steps.length === 0 && (
				<p className="text-sm text-muted-foreground">{m.recipe_steps_none()}</p>
			)}
			<ol className="flex flex-col gap-6">
				{steps.map(
					({ id, title: titles, text: texts, kind, minutes }, index) => {
						const title = localize(titles);
						const text = localize(texts);
						return (
							<li key={id} className="flex gap-3">
								<span
									aria-hidden
									className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-medium text-primary-foreground"
								>
									{formatNumber(index + 1)}
								</span>
								<div className="flex min-w-0 flex-1 flex-col gap-2 pt-0.5">
									{title && (
										<h3 className="font-medium" lang={title.language}>
											{title.value}
										</h3>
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
									</div>
								</div>
							</li>
						);
					},
				)}
			</ol>
		</section>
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

function Source({ source }: Pick<ShownRecipe, "source">) {
	if (!source) return null;
	const { url, author } = source;
	return (
		<Section title={m.recipe_source()}>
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
		</Section>
	);
}
