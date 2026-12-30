import { z } from "zod";
import { listArgsOf, pageOf } from "#/lib/lists/query";
import { userList } from "#/lib/lists/users";
import {
	currentUserSchema,
	listedUserSchema,
	suspendSchema,
} from "#/lib/schemas/user";
import { components } from "./_generated/api";
import { adminMutation, adminQuery } from "./lib/functions";
import * as instance from "./lib/instance";

const userId = z.string();

export const listUsers = adminQuery({
	args: listArgsOf(userList),
	returns: pageOf(listedUserSchema),
	handler: (ctx, args) => ctx.runQuery(components.betterAuth.users.list, args),
});

export const isLastAdmin = adminQuery({
	args: {},
	returns: z.boolean(),
	handler: (ctx) => instance.isLastAdmin(ctx),
});

export const setRole = adminMutation({
	args: currentUserSchema.pick({ role: true }).extend({ userId }),
	returns: z.null(),
	handler: async (ctx, { userId, role }) => {
		await instance.setRole(ctx, userId, role);
		return null;
	},
});

export const suspend = adminMutation({
	args: suspendSchema.extend({ userId }),
	returns: z.null(),
	handler: async (ctx, { userId, reason }) => {
		await instance.suspend(ctx, userId, reason);
		return null;
	},
});

export const restore = adminMutation({
	args: { userId },
	returns: z.null(),
	handler: async (ctx, { userId }) => {
		await instance.restore(ctx, userId);
		return null;
	},
});
