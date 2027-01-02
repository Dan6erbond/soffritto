import { mapValues, omit } from "es-toolkit";
import { z } from "zod";
import { ingredientList } from "#/lib/lists/ingredients";
import { listArgsOf, PAGE_SIZE, toListQuery } from "#/lib/lists/query";
import { idField } from "#/lib/schemas/common/id";
import {
	languageSchema,
	localized,
	perLanguage,
} from "#/lib/schemas/common/localized";
import { foodCategorySchema } from "#/lib/schemas/food";
import {
	archiveIngredientsSchema,
	createIngredientSchema,
	findIngredientsSchema,
	updateIngredientSchema,
	updateIngredientsSchema,
} from "#/lib/schemas/ingredient";
import {
	markdownRichTextCodec,
	richTextToMarkdown,
} from "#/lib/schemas/rich-text-markdown";
import { api } from "../../../_generated/api";
import { type ConvexTool, convexTool } from "../convex_tool";

const ingredientId = idField(
	"ingredients",
	"The _id of the ingredient, from another tool",
);

const aiNotes = localized(markdownRichTextCodec)
	.optional()
	.describe(`Notes in Markdown. ${perLanguage}`);
const aiUpdateNotes = localized(markdownRichTextCodec)
	.nullable()
	.optional()
	.describe(`Notes in Markdown; null clears. ${perLanguage}`);

const listArgs = listArgsOf(ingredientList);

// Typed by hand, because `api` holds the types of this file, too.
export const ingredientTools: ConvexTool[] = [
	convexTool({
		name: "list_ingredients",
		description: `Search, filter and sort the ingredients of the workspace. Returns up to ${PAGE_SIZE}, and whether there are more. Use find_ingredients to look up names that you know.`,
		kind: "read",
		fn: api.ingredients.list,
		input: listArgs
			.omit({ paginationOpts: true })
			.partial()
			.extend({
				filters: listArgs.shape.filters
					.optional()
					.describe(
						`Conditions. "category" takes inArray with a list of ${foodCategorySchema.options.join(", ")}. "withoutNutrition" and "archived" take eq with "true" or "false". Archived ones are left out unless a condition asks for them.`,
					),
				language: languageSchema
					.default("en")
					.describe("The language whose names to sort by"),
			}),
		toArgs: (query) => ({
			...toListQuery(ingredientList, ingredientList.parse("")),
			...query,
			paginationOpts: { numItems: PAGE_SIZE, cursor: null },
		}),
		toResult: ({ page, isDone }) => ({
			ingredients: page.map((row) =>
				omit(row, ["photoUrl", "_creationTime", "updatedAt"]),
			),
			hasMore: !isDone,
		}),
	}),
	convexTool({
		name: "find_ingredients",
		description:
			"Look up many ingredients by name at once, with up to 3 matches for each name. Use it for all ingredients of a recipe together.",
		kind: "read",
		fn: api.ingredients.findMany,
		input: findIngredientsSchema,
	}),
	convexTool({
		name: "get_ingredient",
		description:
			"Read everything about one ingredient. That includes its measures, its notes and what it's a part of.",
		kind: "read",
		fn: api.ingredients.get,
		input: z.object({ id: ingredientId }),
		toResult: (ingredient) =>
			ingredient && {
				...omit(ingredient, ["photoUrl", "foodIds", "created", "updated"]),
				notes:
					ingredient.notes && mapValues(ingredient.notes, richTextToMarkdown),
			},
	}),
	convexTool({
		name: "create_ingredient",
		description:
			"Add a new ingredient to the workspace. Look for an existing one first, also under other names.",
		kind: "create",
		fn: api.ingredients.create,
		input: createIngredientSchema
			.omit({ photo: true, foodId: true })
			.extend({ notes: aiNotes }),
		toResult: (_id) => ({ _id }),
	}),
	convexTool({
		name: "update_ingredient",
		description:
			"Change one ingredient. Send only the fields that change. null clears a field.",
		kind: "write",
		fn: api.ingredients.update,
		input: updateIngredientSchema
			.omit({ photo: true })
			.extend({ ingredientId, notes: aiUpdateNotes }),
		toResult: () => "Changed",
	}),
	convexTool({
		name: "update_ingredients",
		description:
			"Change several ingredients together. Use it for more than 5. The app asks people for a yes first.",
		kind: "bulkWrite",
		fn: api.ingredients.updateMany,
		input: updateIngredientsSchema.extend({
			changes: updateIngredientsSchema.shape.changes.element
				.extend({ notes: aiUpdateNotes })
				.array()
				.min(1)
				.max(50)
				.describe(
					"One entry for each ingredient, with only the fields that change",
				),
		}),
		toResult: () => "Changed",
	}),
	convexTool({
		name: "archive_ingredients",
		description:
			"Archive ingredients, so that they're no longer offered. The app asks people for a yes first. Recipes keep them, and people can restore them.",
		kind: "destroy",
		fn: api.ingredients.archiveMany,
		input: archiveIngredientsSchema,
		toResult: () => "Archived",
	}),
];
