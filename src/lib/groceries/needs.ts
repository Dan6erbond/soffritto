import { partition } from "es-toolkit";
import { generateId } from "#/lib/id";
import type { Amount } from "#/lib/schemas/common/amount";
import type { GroceryNeed } from "#/lib/schemas/grocery";

export const newNeed = (amount?: Amount): GroceryNeed => ({
	id: generateId(),
	...(amount && { amount }),
});

/** What people asked for themselves, apart from what a recipe asks for. */
export const splitNeeds = (needs: GroceryNeed[]) =>
	partition(needs, ({ recipeId, partId }) => !recipeId && !partId);

/** Changes what people asked for themselves, and keeps what recipes ask for. */
export function withOwnAmounts(needs: GroceryNeed[], amounts: Amount[]) {
	const [, fromRecipes] = splitNeeds(needs);
	const own = amounts.map(newNeed);
	const all = [...own, ...fromRecipes];
	return all.length > 0 ? all : [newNeed()];
}
