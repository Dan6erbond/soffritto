import { defineSchema, defineTable } from "convex/server";
import { zodOutputToConvex } from "convex-helpers/server/zod4";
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
});
