import { defineSchema, defineTable } from "convex/server";
import { zodOutputToConvex } from "convex-helpers/server/zod4";
import { aiProviderSchema } from "#/lib/schemas/ai-provider";
import {
	chatActionSchema,
	chatMessageSchema,
	chatMetadataSchema,
	chatPieceSchema,
	chatRunSchema,
	chatSchema,
} from "#/lib/schemas/chat";
import { fileSchema } from "#/lib/schemas/file";
import { foodSchema } from "#/lib/schemas/food-data";
import { ingredientSchema } from "#/lib/schemas/ingredient";
import { workspaceInviteSchema } from "#/lib/schemas/invite";
import { jobSchema } from "#/lib/schemas/job";
import { recipeSchema, recipeUseSchema } from "#/lib/schemas/recipe";
import { tagSchema } from "#/lib/schemas/tag";
import {
	workspaceMemberSchema,
	workspaceSchema,
} from "#/lib/schemas/workspace";

export default defineSchema({
	aiProviders: defineTable(zodOutputToConvex(aiProviderSchema)).index(
		"by_workspaceId",
		["workspaceId"],
	),
	chats: defineTable(zodOutputToConvex(chatSchema))
		.index("by_workspaceId_and_purpose_and_updatedAt", [
			"workspaceId",
			"purpose",
			"updatedAt",
		])
		.index("by_workspaceId_and_purpose_and_createdBy", [
			"workspaceId",
			"purpose",
			"createdBy",
		])
		.index("by_purpose", ["purpose"]),
	chatMessages: defineTable(zodOutputToConvex(chatMessageSchema))
		.index("by_chatId_and_position", ["chatId", "position"])
		.index("by_runId", ["runId"]),
	chatRuns: defineTable(zodOutputToConvex(chatRunSchema))
		.index("by_chatId", ["chatId"])
		.index("by_continues", ["continues"]),
	chatPieces: defineTable(zodOutputToConvex(chatPieceSchema)).index(
		"by_runId_and_number",
		["runId", "number"],
	),
	chatActions: defineTable(zodOutputToConvex(chatActionSchema)).index(
		"by_runId_and_toolCallId",
		["runId", "toolCallId"],
	),
	chatMetadata: defineTable(zodOutputToConvex(chatMetadataSchema)).index(
		"by_chatId_and_namespace_and_key",
		["chatId", "namespace", "key"],
	),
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
		.index("by_partOf", ["partOf.ingredientId"])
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
	tags: defineTable(zodOutputToConvex(tagSchema))
		.index("by_workspaceId_and_searchText", ["workspaceId", "searchText"])
		.searchIndex("search_text", {
			searchField: "searchText",
			filterFields: ["workspaceId"],
		}),
});
