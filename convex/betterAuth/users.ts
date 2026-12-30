import { stream } from "convex-helpers/server/stream";
import { z } from "zod";
import { listArgsOf, pageOf } from "#/lib/lists/query";
import { userList } from "#/lib/lists/users";
import { listedUserSchema } from "#/lib/schemas/user";
import { paginateList } from "../lib/lists";
import { listedUser } from "../lib/users";
import type { Doc } from "./_generated/dataModel";
import type { QueryCtx } from "./_generated/server";
import { authTablesQuery } from "./functions";
import schema from "./schema";

/** One index can't cover two fields, so this reads the matches of both in turn. */
async function* searchUsers({ db }: QueryCtx, text: string) {
	const found = new Set<Doc<"user">["_id"]>();
	const matches = [
		db
			.query("user")
			.withSearchIndex("search_username", (q) => q.search("username", text)),
		db
			.query("user")
			.withSearchIndex("search_email", (q) => q.search("email", text)),
	];
	for (const docs of matches) {
		for await (const doc of docs) {
			if (!found.has(doc._id)) yield doc;
			found.add(doc._id);
		}
	}
}

export const list = authTablesQuery({
	args: listArgsOf(userList),
	returns: pageOf(listedUserSchema),
	handler: (ctx, args) => {
		const users = stream(ctx.db, schema).query("user");
		return paginateList(userList, args, {
			sources: {
				username: (order) => users.withIndex("username").order(order),
				email: (order) => users.withIndex("email_name").order(order),
				joinedAt: (order) => users.order(order),
			},
			searchSource: (text) => searchUsers(ctx, text),
			toRow: listedUser,
		});
	},
});

/** Whether someone else could look after the instance. */
export const hasOtherAdmin = authTablesQuery({
	args: { userId: z.string() },
	returns: z.boolean(),
	handler: async (ctx, { userId }) => {
		const admins = ctx.db
			.query("user")
			.withIndex("role", (q) => q.eq("role", "admin"));
		for await (const admin of admins) {
			if (admin._id !== userId && !admin.banned) return true;
		}
		return false;
	},
});
