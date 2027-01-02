import { mapValues, omit } from "es-toolkit";
import { z } from "zod";
import { listArgsOf, PAGE_SIZE, toListQuery } from "#/lib/lists/query";
import { recipeList } from "#/lib/lists/recipes";
import { idField } from "#/lib/schemas/common/id";
import {
	type Localized,
	languageSchema,
	localized,
	perLanguage,
} from "#/lib/schemas/common/localized";
import { updateSchemaOf } from "#/lib/schemas/common/update";
import {
	createRecipeSchema,
	recipeLineSchema,
	recipeStepSchema,
	writtenLineSchema,
} from "#/lib/schemas/recipe";
import {
	markdownRichTextCodec,
	richTextToMarkdown,
} from "#/lib/schemas/rich-text-markdown";
import { api } from "../../../_generated/api";
import { type ConvexTool, convexTool } from "../convex_tool";

const recipeId = idField("recipes", "The _id of the recipe, from another tool");

/** Keeps tool schemas compact by omitting form-only `newMeasure` creation. */
const aiLineSchema = recipeLineSchema.extend({
	item: writtenLineSchema.shape.item,
});

const aiStepSchema = recipeStepSchema.extend({
	text: localized(markdownRichTextCodec).describe(
		`Step text in Markdown. ${perLanguage}`,
	),
});

const aiCreateRecipeSchema = createRecipeSchema
	.omit({ photo: true, sourceFiles: true, importId: true })
	.extend({
		description: localized(markdownRichTextCodec)
			.optional()
			.describe(`Description in Markdown. ${perLanguage}`),
		lines: z
			.array(aiLineSchema)
			.max(200)
			.describe("Ingredient lines; keep existing ids when editing"),
		steps: z
			.array(aiStepSchema)
			.max(100)
			.describe("Ordered steps; keep existing ids when editing"),
	});

const aiUpdateRecipeSchema = updateSchemaOf(aiCreateRecipeSchema).extend({
	recipeId,
});

const toMarkdown = (text: Localized<string>) =>
	mapValues(text, (value) =>
		value === undefined ? undefined : richTextToMarkdown(value),
	);

const listArgs = listArgsOf(recipeList);

// Typed by hand, because `api` holds the types of this file, too.
export const recipeTools: ConvexTool[] = [
	convexTool({
		name: "list_recipes",
		description: `Search, filter and sort the workspace's recipes. Returns up to ${PAGE_SIZE}, and whether there are more.`,
		kind: "read",
		fn: api.recipes.list,
		input: listArgs
			.omit({ paginationOpts: true })
			.partial()
			.extend({
				filters: listArgs.shape.filters
					.optional()
					.describe(
						'Conditions. "tags" and "ingredients" take inArray of _ids. "totalMinutes" and "activeMinutes" compare numbers. "archived" takes eq "true" or "false".',
					),
				language: languageSchema
					.default("en")
					.describe("The language whose titles to sort by"),
			}),
		toArgs: (query) => ({
			...toListQuery(recipeList, recipeList.parse("")),
			...query,
			paginationOpts: { numItems: PAGE_SIZE, cursor: null },
		}),
		toResult: ({ page, isDone }) => ({
			recipes: page.map((row) => ({
				...omit(row, ["photoUrl", "_creationTime", "updatedAt", "tagIds"]),
				tags: row.tags.map(({ name }) => name),
			})),
			hasMore: !isDone,
		}),
	}),
	convexTool({
		name: "get_recipe",
		description:
			"Read a recipe in full, including its lines, steps, ids, tags and source. Call this before editing a recipe.",
		kind: "read",
		fn: api.recipes.get,
		input: z.object({ id: recipeId }),
		toResult: (recipe) =>
			recipe && {
				...omit(recipe, [
					"photoUrl",
					"photoId",
					"sourceFileIds",
					"sourceFiles",
					"tagIds",
					"created",
					"updated",
				]),
				tags: recipe.tags.map(({ name }) => name),
				description: recipe.description && toMarkdown(recipe.description),
				steps: recipe.steps.map((step) => ({
					...step,
					text: toMarkdown(step.text),
				})),
				ingredients: recipe.ingredients.map(({ _id, name, measures }) => ({
					_id,
					name,
					measures,
				})),
				recipes: recipe.recipes.map(({ _id, name, servings, yield: y }) => ({
					_id,
					name,
					servings,
					yield: y,
				})),
			},
	}),
	convexTool({
		name: "create_recipe",
		description:
			"Create a new recipe. Check find_ingredients and list_tags first so you reuse existing records.",
		kind: "create",
		fn: api.recipes.create,
		input: aiCreateRecipeSchema,
		toResult: (_id) => ({ _id }),
	}),
	convexTool({
		name: "update_recipe",
		description:
			"Change an existing recipe. Send only changed fields, and keep existing ids on unchanged lines, steps and uses.",
		kind: "write",
		fn: api.recipes.update,
		input: aiUpdateRecipeSchema,
		toResult: () => "Changed",
	}),
	convexTool({
		name: "archive_recipe",
		description:
			"Archive a recipe so it no longer appears in the list. The app asks people for a yes first.",
		kind: "destroy",
		fn: api.recipes.archive,
		input: z.object({ recipeId }),
		toResult: () => "Archived",
	}),
];
