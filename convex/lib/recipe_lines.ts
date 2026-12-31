import { groupBy, uniq } from "es-toolkit";
import type { RecipeLine, WrittenLine } from "#/lib/schemas/recipe";
import type { Doc, Id } from "../_generated/dataModel";
import type { Writer } from "./context";
import {
	addMeasures,
	createNamedIngredient,
	matchIngredient,
	requireIngredient,
} from "./ingredients";
import { findOrCreateByName } from "./named";

const nameOf = (line: WrittenLine) =>
	"newIngredient" in line.item
		? Object.values(line.item.newIngredient.name)[0]
		: "";

/** The ingredient of each line that has one. Creates those that the workspace doesn't have yet. */
async function saveIngredients(
	ctx: Writer,
	workspace: Doc<"workspaces">,
	lines: WrittenLine[],
) {
	const newLines = lines.filter(({ item }) => "newIngredient" in item);
	const newIds = await findOrCreateByName(newLines, {
		nameOf,
		find: async (name) => (await matchIngredient(ctx, workspace, name))?._id,
		create: ({ item }) => {
			if (!("newIngredient" in item)) throw new Error("Not a new ingredient");
			return createNamedIngredient(ctx, workspace, item.newIngredient);
		},
	});
	const newIdOf = new Map(newLines.map(({ id }, index) => [id, newIds[index]]));
	return new Map(
		lines.flatMap(({ id, item }): [string, Id<"ingredients">][] => {
			if ("recipeId" in item) return [];
			const ingredientId =
				"ingredientId" in item ? item.ingredientId : newIdOf.get(id);
			return ingredientId ? [[id, ingredientId]] : [];
		}),
	);
}

/**
 * Turns the lines that someone hands in into the ones to store. Ingredients and measures
 * that don't exist yet are created, and refused if they belong to another workspace.
 */
export async function saveLines(
	ctx: Writer,
	workspace: Doc<"workspaces">,
	lines: WrittenLine[],
): Promise<RecipeLine[]> {
	const ingredientOf = await saveIngredients(ctx, workspace, lines);
	const measureOf = new Map<string, string>();
	const byIngredient = groupBy(
		lines.filter(({ id }) => ingredientOf.has(id)),
		({ id }) => ingredientOf.get(id) as Id<"ingredients">,
	);
	for (const ingredientId of uniq([...ingredientOf.values()])) {
		const ingredient = await requireIngredient(ctx, workspace, ingredientId);
		const measured = byIngredient[ingredientId].flatMap(({ id, amount }) =>
			amount && "newMeasure" in amount
				? [{ id, measure: amount.newMeasure }]
				: [],
		);
		const measureIds = await addMeasures(
			ctx,
			ingredient,
			measured.map(({ measure }) => measure),
		);
		for (const [index, { id }] of measured.entries()) {
			measureOf.set(id, measureIds[index]);
		}
	}

	return lines.map(({ item, amount, ...line }) => ({
		...line,
		item:
			"recipeId" in item
				? item
				: { ingredientId: ingredientOf.get(line.id) as Id<"ingredients"> },
		amount:
			amount && "newMeasure" in amount
				? {
						value: amount.value,
						measureId: measureOf.get(line.id) as string,
					}
				: amount,
	}));
}
