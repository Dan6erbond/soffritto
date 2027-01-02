import { keyBy } from "es-toolkit";
import { Carrot } from "lucide-react";
import {
	createContext,
	type PropsWithChildren,
	useContext,
	useMemo,
} from "react";
import { EntityBadge, EntityChip } from "#/components/entities/entity-badge";
import {
	type LocalMentions,
	LocalMentionsContext,
} from "#/components/rich-text/local-mentions";
import { Badge } from "#/components/ui/badge";
import { useWorkspace } from "#/hooks/use-workspace";
import { recipeAsFood } from "#/lib/recipes/as-food";
import { type Balance, shareLines } from "#/lib/recipes/uses";
import type { EntityRef } from "#/lib/schemas/entity";
import type { FoodFields } from "#/lib/schemas/food";
import type { PreviewedIngredient } from "#/lib/schemas/ingredient";
import type { RecipeLine, ShownRecipe, StepUse } from "#/lib/schemas/recipe";
import { LineText, lineBadge } from "./line-text";

/** The kind of a mention that points to what a step uses. */
export const USE_MENTION = "use";

/** A line together with its food, as the recipe or the form knows them. */
export interface RecipePart extends Pick<RecipeLine, "id" | "amount"> {
	/** Missing for an ingredient that isn't saved yet. */
	entity?: EntityRef;
	food: Pick<FoodFields, "name" | "pluralName" | "gramsPerMl" | "measures"> &
		Partial<Pick<PreviewedIngredient, "category" | "scaling" | "isWholeOnly">>;
}

/** The lines of a recipe that's shown. Leaves out what doesn't exist anymore. */
export function partsOf({
	lines,
	ingredients,
	recipes,
}: Pick<ShownRecipe, "lines" | "ingredients" | "recipes">) {
	const foods = keyBy(ingredients, ({ _id }) => _id);
	const found = keyBy(recipes, ({ _id }) => _id);
	return lines.flatMap(({ id, amount, item }): RecipePart[] => {
		if ("recipeId" in item) {
			const recipe = found[item.recipeId];
			const entity = { kind: "recipe", id: item.recipeId } as const;
			return recipe ? [{ id, amount, entity, food: recipeAsFood(recipe) }] : [];
		}
		const food = foods[item.ingredientId];
		const entity = { kind: "ingredient", id: item.ingredientId } as const;
		return food ? [{ id, amount, entity, food }] : [];
	});
}

interface RecipeParts {
	/** Missing for a recipe that isn't saved yet. */
	recipeId: string | undefined;
	parts: RecipePart[];
	/** What a step takes, with the amount that it gets. Undefined if it's gone. */
	partOfUse: (useId: string) => RecipePart | undefined;
	isUsed: (lineId: string) => boolean;
	/** Undefined if the amounts can't be compared. */
	balanceOf: (lineId: string) => Balance | undefined;
}

const RecipePartsContext = createContext<RecipeParts | undefined>(undefined);

export function useRecipeParts() {
	const parts = useContext(RecipePartsContext);
	if (!parts) throw new Error("This needs a RecipePartsProvider.");
	return parts;
}

/** Knows what the steps of a recipe take from its lines. Its texts can mention that. */
export function RecipePartsProvider({
	recipeId,
	parts,
	steps,
	children,
}: PropsWithChildren<
	Pick<RecipeParts, "recipeId" | "parts"> & { steps: { uses?: StepUse[] }[] }
>) {
	const { measureRegion } = useWorkspace();
	const value = useMemo((): RecipeParts => {
		const byLine = keyBy(parts, ({ id }) => id);
		const uses = keyBy(
			steps.flatMap(({ uses = [] }) => uses),
			({ id }) => id,
		);
		const { amounts, balances, usedLines } = shareLines(
			parts,
			steps,
			(id) => byLine[id]?.food,
			measureRegion,
		);
		return {
			recipeId,
			parts,
			partOfUse: (id) => {
				const part = byLine[uses[id]?.lineId];
				return part && { ...part, amount: amounts.get(id) };
			},
			isUsed: (id) => usedLines.has(id),
			balanceOf: (id) => balances.get(id),
		};
	}, [recipeId, parts, steps, measureRegion]);

	const mentions = useMemo(
		(): LocalMentions => ({
			icon: Carrot,
			show: ({ kind, id }, isEdited) => {
				const part = kind === USE_MENTION ? value.partOfUse(id) : undefined;
				return part && <PartText part={part} isEdited={isEdited} />;
			},
		}),
		[value],
	);

	return (
		<RecipePartsContext value={value}>
			<LocalMentionsContext value={mentions}>{children}</LocalMentionsContext>
		</RecipePartsContext>
	);
}

/** An ingredient with its amount in a sentence, such as "1 onion". */
function PartText({
	part: { entity, food, amount },
	isEdited,
}: {
	part: RecipePart;
	isEdited?: boolean;
}) {
	const Name = isEdited ? EntityChip : EntityBadge;
	return (
		<LineText amount={amount} food={food}>
			{(name) =>
				entity ? (
					<Name {...entity} text={name} className={lineBadge} />
				) : (
					<Badge variant="secondary" className={lineBadge} lang={name.language}>
						{name.value}
					</Badge>
				)
			}
		</LineText>
	);
}
