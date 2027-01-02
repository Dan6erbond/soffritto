import { z } from "zod";
import { api } from "../../../_generated/api";
import { type ConvexTool, convexTool } from "../convex_tool";

export const tagTools: ConvexTool[] = [
	convexTool({
		name: "list_tags",
		description:
			"List the tags that the workspace already uses. Reuse existing tags before adding new ones.",
		kind: "read",
		fn: api.tags.list,
		input: z.object({}),
		toResult: (tags) => tags.map(({ _id, name }) => ({ _id, name })),
	}),
];
