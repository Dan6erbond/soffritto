import type { ComponentProps } from "react";
import type {
	Changes,
	Compared,
	ItemComponent,
} from "#/components/history/changes";
import { Added, BeforeAfter, Removed } from "#/components/history/marks";
import { Photo } from "#/components/photo";
import { Badge } from "#/components/ui/badge";
import { useLocalized } from "#/hooks/use-localized";
import { formatMinutes } from "#/lib/format-minutes";
import { formatNumber } from "#/lib/format-number";
import { stepKindLabels } from "#/lib/recipes/step-kinds";
import { scalingLabels } from "#/lib/scalings";
import type {
	RecipeContent,
	RecipeLine,
	RecipeStep,
	ShownRecipe,
	StepUse,
} from "#/lib/schemas/recipe";
import { richTextToPlain } from "#/lib/schemas/rich-text";
import { typedKeys } from "#/lib/typed-keys";
import { m } from "#/paraglide/messages";
import { LineText } from "./line-text";
import { partsOf } from "./recipe-parts";

function LineEntry({
	value: { id, scaling, ...line },
	version,
}: {
	value: Pick<RecipeLine, "id"> & Partial<RecipeLine>;
	version: ShownRecipe;
}) {
	const part = partsOf(version).find((part) => part.id === id);
	if (!part) return null;
	return (
		<>
			<LineText {...line} food={part.food} />
			{scaling && ` (${scalingLabels[scaling]()})`}
		</>
	);
}

const UseEntry = ({
	value: { lineId, amount, note },
	version,
}: {
	value: StepUse;
	version: ShownRecipe;
}) => <LineEntry value={{ id: lineId, amount, note }} version={version} />;

function StepEntry({
	value: { id, title, text },
	version,
	isHeading,
}: ComponentProps<ItemComponent<RecipeStep, ShownRecipe>>) {
	const localize = useLocalized();
	const number = version.steps.findIndex((step) => step.id === id) + 1;
	const heading = localize(title);
	const content = localize(text);
	return (
		<>
			{m.recipe_step({ number: formatNumber(number) })}
			{heading && <span lang={heading.language}>: {heading.value}</span>}
			{!heading && !isHeading && (
				<span lang={content?.language} className="line-clamp-2 font-normal">
					{richTextToPlain(content?.value)}
				</span>
			)}
		</>
	);
}

function TagChanges({
	versions: { before, after },
}: {
	versions: Compared<ShownRecipe>;
}) {
	const missingIn = (other: ShownRecipe) => (tag: { _id: string }) =>
		!other.tags.some(({ _id }) => _id === tag._id);
	return (
		<div className="flex flex-wrap gap-2">
			{before.tags.filter(missingIn(after)).map(({ _id, name }) => (
				<Badge key={_id} variant="outline">
					<Removed>{name}</Removed>
				</Badge>
			))}
			{after.tags.filter(missingIn(before)).map(({ _id, name }) => (
				<Badge key={_id} variant="outline">
					<Added>{name}</Added>
				</Badge>
			))}
		</div>
	);
}

function PhotoChange({
	versions: { before, after },
}: {
	versions: Compared<ShownRecipe>;
}) {
	const show = (url: string | undefined) =>
		url && <Photo url={url} className="h-24 w-32" />;
	return (
		<BeforeAfter before={show(before.photoUrl)} after={show(after.photoUrl)} />
	);
}

const stepChanges: Changes<RecipeStep, ShownRecipe> = {
	id: "ignore",
	title: { label: m.recipe_step_title, as: "text" },
	text: { label: m.recipe_step_text, as: "richText" },
	kind: {
		label: m.recipe_step_kind,
		as: "value",
		format: (kind) => stepKindLabels[kind](),
	},
	minutes: { label: m.recipe_time, as: "value", format: formatMinutes },
	uses: { label: m.recipe_step_uses, as: "list", item: UseEntry },
};

/** How the history of a recipe shows what changed. */
export const recipeChanges: Changes<RecipeContent, ShownRecipe> = {
	photoId: { label: m.photo, component: PhotoChange },
	title: { label: m.recipe_title, as: "text" },
	description: { label: m.recipe_description, as: "richText" },
	servings: { label: m.recipe_servings, as: "value", format: formatNumber },
	yield: { label: m.recipe_yield, as: "amount" },
	tagIds: { label: m.recipe_tags, component: TagChanges },
	lines: { label: m.recipe_ingredients, as: "list", item: LineEntry },
	steps: {
		label: m.recipe_steps,
		as: "list",
		item: StepEntry,
		fields: stepChanges,
	},
	extraMinutes: {
		label: m.recipe_extra_time,
		as: "value",
		format: (minutes) =>
			typedKeys(minutes)
				.map(
					(kind) =>
						`${stepKindLabels[kind]()}: ${formatMinutes(minutes[kind] ?? 0)}`,
				)
				.join(", "),
	},
	source: {
		label: m.recipe_source,
		as: "value",
		format: ({ author, url }) => [author, url].filter(Boolean).join(", "),
	},
};
