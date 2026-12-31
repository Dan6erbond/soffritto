import { defineSchema, defineTable } from "convex/server";
import { zodOutputToConvex } from "convex-helpers/server/zod4";
import { fileSchema } from "#/lib/schemas/file";
import { foodSchema } from "#/lib/schemas/food-data";
import { ingredientSchema } from "#/lib/schemas/ingredient";
import { workspaceInviteSchema } from "#/lib/schemas/invite";
import { jobSchema } from "#/lib/schemas/job";
import { productSchema } from "#/lib/schemas/product";
import { recipeSchema, recipeUseSchema } from "#/lib/schemas/recipe";
import { stockItemSchema, storagePlaceSchema } from "#/lib/schemas/stock";
import { tagSchema } from "#/lib/schemas/tag";
import {
	workspaceMemberSchema,
	workspaceSchema,
} from "#/lib/schemas/workspace";

export default defineSchema({
	files: defineTable(zodOutputToConvex(fileSchema))
		.index("by_storageId", ["storageId"])
		.index("by_removedAt", ["removedAt"]),
	foods: defineTable(zodOutputToConvex(foodSchema))
		.index("by_source_and_sourceId", ["source", "sourceId"])
		.index("by_sortName_en", ["sortName.en"])
		.index("by_sortName_de", ["sortName.de"])
		.index("by_updatedAt", ["updatedAt"])
		.searchIndex("search_text", { searchField: "searchText" }),
	jobs: defineTable(zodOutputToConvex(jobSchema))
		.index("by_workspaceId", ["workspaceId"])
		.index("by_workspaceId_and_kind_and_source", [
			"workspaceId",
			"kind",
			"source",
		])
		.index("by_workspaceId_and_kind_and_source_and_finishedAt", [
			"workspaceId",
			"kind",
			"source",
			"finishedAt",
		]),
	workspaces: defineTable(zodOutputToConvex(workspaceSchema)).index("by_slug", [
		"slug",
	]),
	workspaceMembers: defineTable(zodOutputToConvex(workspaceMemberSchema))
		.index("by_workspaceId_and_userId", ["workspaceId", "userId"])
		.index("by_userId", ["userId"]),
	workspaceInvites: defineTable(zodOutputToConvex(workspaceInviteSchema))
		.index("by_token", ["token"])
		.index("by_workspaceId_and_acceptedAt_and_revokedAt", [
			"workspaceId",
			"acceptedAt",
			"revokedAt",
		]),
	ingredients: defineTable(zodOutputToConvex(ingredientSchema))
		.index("by_workspaceId_and_archivedAt", ["workspaceId", "archivedAt"])
		.index("by_workspaceId_and_archivedAt_and_updatedAt", [
			"workspaceId",
			"archivedAt",
			"updatedAt",
		])
		// One per language of `languageSchema`.
		.index("by_workspaceId_and_archivedAt_and_sortName_en", [
			"workspaceId",
			"archivedAt",
			"sortName.en",
		])
		.index("by_workspaceId_and_archivedAt_and_sortName_de", [
			"workspaceId",
			"archivedAt",
			"sortName.de",
		])
		// One per source of `foodSourceSchema`.
		.index("by_workspaceId_and_foodIds_tandoor", [
			"workspaceId",
			"foodIds.tandoor",
		])
		.searchIndex("search_text", {
			searchField: "searchText",
			filterFields: ["workspaceId", "archivedAt"],
		}),
	recipes: defineTable(zodOutputToConvex(recipeSchema))
		.index("by_workspaceId_and_archivedAt", ["workspaceId", "archivedAt"])
		.index("by_workspaceId_and_archivedAt_and_updatedAt", [
			"workspaceId",
			"archivedAt",
			"updatedAt",
		])
		.index("by_workspaceId_and_archivedAt_and_sortName_en", [
			"workspaceId",
			"archivedAt",
			"sortName.en",
		])
		.index("by_workspaceId_and_archivedAt_and_sortName_de", [
			"workspaceId",
			"archivedAt",
			"sortName.de",
		])
		.index("by_workspaceId_and_source_url", ["workspaceId", "source.url"])
		.searchIndex("search_text", {
			searchField: "searchText",
			filterFields: ["workspaceId", "archivedAt"],
		}),
	recipeUses: defineTable(zodOutputToConvex(recipeUseSchema))
		.index("by_recipeId_and_recipe", ["recipeId", "item.recipeId"])
		.index("by_workspaceId_and_ingredient", [
			"workspaceId",
			"item.ingredientId",
		])
		.index("by_workspaceId_and_recipe", ["workspaceId", "item.recipeId"]),
	products: defineTable(zodOutputToConvex(productSchema))
		.index("by_workspaceId_and_archivedAt", ["workspaceId", "archivedAt"])
		.index("by_workspaceId_and_archivedAt_and_searchText", [
			"workspaceId",
			"archivedAt",
			"searchText",
		])
		.searchIndex("search_text", {
			searchField: "searchText",
			filterFields: ["workspaceId", "archivedAt"],
		}),
	storagePlaces: defineTable(zodOutputToConvex(storagePlaceSchema)).index(
		"by_workspaceId_and_archivedAt_and_position",
		["workspaceId", "archivedAt", "position"],
	),
	stockItems: defineTable(zodOutputToConvex(stockItemSchema))
		.index("by_workspaceId_and_finishedAt_and_storedOn", [
			"workspaceId",
			"finishedAt",
			"storedOn",
		])
		.index("by_productId_and_finishedAt", ["item.productId", "finishedAt"])
		.index("by_placeId_and_finishedAt", ["placeId", "finishedAt"])
		.index("by_placeId_and_finishedAt_and_storedOn", [
			"placeId",
			"finishedAt",
			"storedOn",
		])
		.searchIndex("search_text", {
			searchField: "searchText",
			filterFields: ["workspaceId", "finishedAt", "placeId"],
		}),
	tags: defineTable(zodOutputToConvex(tagSchema)).index(
		"by_workspaceId_and_searchText",
		["workspaceId", "searchText"],
	),
});
