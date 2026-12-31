import type { FunctionReference } from "convex/server";
import { expect, test } from "vitest";
import { z } from "zod";
import { signUpRequestSchema } from "#/lib/schemas/user";
import { api, components } from "./_generated/api";
import { createAuth } from "./lib/auth";
import { adminMutation, adminQuery } from "./lib/functions";
import { setupConvex, signUp } from "./test.setup";

const roleOf = async (person: Awaited<ReturnType<typeof signUp>>) =>
	(await person.query(api.users.me)).role;

test("an instance is set up once it has a user", async () => {
	const t = setupConvex();
	expect(await t.query(api.instance.isSetUp)).toBe(false);
	await signUp(t, "anna");
	expect(await t.query(api.instance.isSetUp)).toBe(true);
});

test("only the first account is an admin", async () => {
	const t = setupConvex();
	const anna = await signUp(t, "anna");
	const ben = await signUp(t, "ben");
	expect(await roleOf(anna)).toBe("admin");
	expect(await roleOf(ben)).toBe("user");
});

test("of several first accounts at the same moment, one is an admin", async () => {
	const t = setupConvex();
	const people = await Promise.all(
		["anna", "ben", "cleo"].map((username) => signUp(t, username)),
	);
	const roles = await Promise.all(people.map(roleOf));
	expect(roles.sort()).toEqual(["admin", "user", "user"]);
});

test("nobody signs up with a role of their choice", async () => {
	const t = setupConvex();
	await signUp(t, "anna");
	const account = signUpRequestSchema.parse({
		username: "eve",
		email: "eve@example.com",
		password: "correct-horse-battery",
	});
	await t.action(async (ctx) => {
		const body = { ...account, role: "admin" };
		await expect(createAuth(ctx).api.signUpEmail({ body })).rejects.toThrow(
			"role is not allowed to be set",
		);
	});
	const eve = await t.query(components.betterAuth.adapter.findOne, {
		model: "user",
		where: [{ field: "username", value: "eve" }],
	});
	expect(eve).toBeNull();
});

test("functions for admins refuse everyone else", async () => {
	const t = setupConvex();
	const anna = await signUp(t, "anna");
	const ben = await signUp(t, "ben");
	const definition = {
		args: {},
		returns: z.string(),
		handler: async () => "secret",
	};
	// convex-test also runs functions that aren't in a file, but its types don't say so.
	const read = adminQuery(definition) as unknown as FunctionReference<"query">;
	const write = adminMutation(
		definition,
	) as unknown as FunctionReference<"mutation">;

	expect(await anna.query(read)).toBe("secret");
	expect(await anna.mutation(write)).toBe("secret");
	await expect(ben.query(read)).rejects.toThrow("not_admin");
	await expect(ben.mutation(write)).rejects.toThrow("not_admin");
	await expect(t.query(read)).rejects.toThrow("not_signed_in");
	await expect(t.mutation(write)).rejects.toThrow("not_signed_in");
});
