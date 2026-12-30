/// <reference types="vite/client" />
import { register as registerBetterAuth } from "@convex-dev/better-auth/test";
import { convexTest } from "convex-test";
import { signUpRequestSchema } from "#/lib/schemas/user";
import { api, components } from "./_generated/api";
import { withAudit } from "./lib/audit";
import { createAuth } from "./lib/auth";
import { addMember } from "./lib/workspaces";
import schema from "./schema";

const modules = import.meta.glob("./**/*.ts");

/** A new, empty Convex with our tables and components. */
export function setupConvex() {
	const t = convexTest(schema, modules);
	registerBetterAuth(t);
	return t;
}

type TestConvex = ReturnType<typeof setupConvex>;

/**
 * Signs a new user up through our auth, as the app does, and returns a client that
 * acts as them. Tests create their data this way: by calling our functions, never by
 * writing to tables.
 */
export async function signUp(t: TestConvex, username: string) {
	const body = signUpRequestSchema.parse({
		username,
		email: `${username}@example.com`,
		password: "correct-horse-battery",
	});
	const identity = await t.action(async (ctx) => {
		const { user, token } = await createAuth(ctx).api.signUpEmail({ body });
		const session = await ctx.runQuery(components.betterAuth.adapter.findOne, {
			model: "session",
			where: [{ field: "token", value: token }],
		});
		// The two claims of the token that Better Auth gives the browser.
		return { subject: user.id, sessionId: session._id };
	});
	return t.withIdentity(identity);
}

/** A workspace with an owner and a member, and someone who doesn't belong to it. */
export async function seedWorkspace(t: TestConvex) {
	const [owner, member, outsider] = await Promise.all(
		["olga", "milo", "otto"].map((username) => signUp(t, username)),
	);
	await owner.mutation(api.workspaces.create, { name: "Our Kitchen" });
	const [workspace] = await owner.query(api.workspaces.list);
	const [ownerUser, memberUser] = await Promise.all(
		[owner, member].map((user) => user.query(api.users.me)),
	);
	await t.run(({ db }) =>
		addMember(
			{ db: withAudit(db, ownerUser.id) },
			workspace._id,
			memberUser.id,
			"member",
		),
	);
	return { workspace, owner, member, outsider };
}
