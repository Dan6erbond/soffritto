import { defineSchema, defineTable } from "convex/server";
import { zodOutputToConvex } from "convex-helpers/server/zod4";
import { ingredientSchema } from "#/lib/schemas/ingredient";
import { workspaceInviteSchema } from "#/lib/schemas/invite";
import {
	workspaceMemberSchema,
	workspaceSchema,
} from "#/lib/schemas/workspace";

export default defineSchema({
	workspaces: defineTable(zodOutputToConvex(workspaceSchema)).index("by_slug", [
		"slug",
	]),
	workspaceMembers: defineTable(zodOutputToConvex(workspaceMemberSchema))
		.index("by_workspaceId_and_userId", ["workspaceId", "userId"])
		.index("by_userId", ["userId"]),
	workspaceInvites: defineTable(zodOutputToConvex(workspaceInviteSchema))
		.index("by_token", ["token"])
		.index("by_workspaceId", ["workspaceId"]),
	ingredients: defineTable(zodOutputToConvex(ingredientSchema))
		.index("by_workspaceId", ["workspaceId"])
		.index("by_workspaceId_and_updatedAt", ["workspaceId", "updatedAt"])
		// One per language of `languageSchema`.
		.index("by_workspaceId_and_sortName_en", ["workspaceId", "sortName.en"])
		.index("by_workspaceId_and_sortName_de", ["workspaceId", "sortName.de"])
		.searchIndex("search_text", {
			searchField: "searchText",
			filterFields: ["workspaceId"],
		}),
});
