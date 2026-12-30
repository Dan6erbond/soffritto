import { describe, expect, test } from "vitest";
import { toListQuery } from "#/lib/lists/query";
import { userList } from "#/lib/lists/users";
import { api } from "./_generated/api";
import { createAuth } from "./lib/auth";
import { setupConvex, signUp } from "./test.setup";

type Person = Awaited<ReturnType<typeof signUp>>;

async function seedInstance() {
	const t = setupConvex();
	const admin = await signUp(t, "ada");
	const ben = await signUp(t, "Ben");
	const cleo = await signUp(t, "cleo");
	return { t, admin, ben, cleo };
}

const idOf = async (person: Person) => (await person.query(api.users.me)).id;

const list = async (person: Pick<Person, "query">, address = "") =>
	person.query(api.admin.listUsers, {
		...toListQuery(userList, userList.parse(address)),
		paginationOpts: { numItems: 25, cursor: null },
	});

const names = async (person: Person, address: string) =>
	(await list(person, address)).page.map(({ username }) => username);

test("everyone else is refused, also a member who is signed in", async () => {
	const { t, ben, cleo } = await seedInstance();
	const userId = await idOf(cleo);

	for (const [person, error] of [
		[ben, "not_admin"],
		[t, "not_signed_in"],
	] as const) {
		await expect(list(person)).rejects.toThrow(error);
		await expect(person.query(api.admin.isLastAdmin)).rejects.toThrow(error);
		await expect(
			person.mutation(api.admin.setRole, { userId, role: "admin" }),
		).rejects.toThrow(error);
		await expect(
			person.mutation(api.admin.suspend, { userId, reason: "" }),
		).rejects.toThrow(error);
		await expect(
			person.mutation(api.admin.restore, { userId }),
		).rejects.toThrow(error);
	}
});

test("Better Auth's own addresses for admins are closed", async () => {
	const { t } = await seedInstance();
	const response = await t.action((ctx) =>
		createAuth(ctx)
			.handler(
				new Request("http://localhost:3000/api/auth/admin/set-role", {
					method: "POST",
				}),
			)
			.then(({ status }) => status),
	);
	expect(response).toBe(404);
});

describe("the list", () => {
	test("shows what admins need, and nothing else", async () => {
		const { admin } = await seedInstance();
		const { page } = await list(admin, "?sort=username.asc");
		expect(page[1]).toEqual({
			_id: expect.any(String),
			username: "Ben",
			email: "ben@example.com",
			role: "user",
			joinedAt: expect.any(Number),
			isSuspended: false,
		});
	});

	test("sorts, filters and searches", async () => {
		const { admin, ben } = await seedInstance();
		const userId = await idOf(ben);
		await admin.mutation(api.admin.suspend, { userId, reason: "" });

		expect(await names(admin, "")).toEqual(["cleo", "Ben", "ada"]);
		expect(await names(admin, "?sort=email.asc")).toEqual([
			"ada",
			"Ben",
			"cleo",
		]);
		expect(await names(admin, "?role=admin")).toEqual(["ada"]);
		expect(await names(admin, "?isSuspended=true")).toEqual(["Ben"]);
		expect(await names(admin, "?search=BEN")).toEqual(["Ben"]);
		expect(await names(admin, "?search=cleo@")).toEqual(["cleo"]);
	});
});

describe("roles", () => {
	test("a role applies at once", async () => {
		const { admin, ben } = await seedInstance();
		const userId = await idOf(ben);
		await admin.mutation(api.admin.setRole, { userId, role: "admin" });
		expect((await list(ben)).page).toHaveLength(3);

		await admin.mutation(api.admin.setRole, { userId, role: "user" });
		await expect(list(ben)).rejects.toThrow("not_admin");
	});

	test("the last admin keeps the role until there is another one", async () => {
		const { admin, ben } = await seedInstance();
		const [adminId, benId] = [await idOf(admin), await idOf(ben)];
		const leave = () =>
			admin.mutation(api.admin.setRole, { userId: adminId, role: "user" });

		expect(await admin.query(api.admin.isLastAdmin)).toBe(true);
		await expect(leave()).rejects.toThrow("last_admin");

		await admin.mutation(api.admin.setRole, { userId: benId, role: "admin" });
		expect(await admin.query(api.admin.isLastAdmin)).toBe(false);

		await admin.mutation(api.admin.suspend, { userId: benId, reason: "" });
		await expect(leave()).rejects.toThrow("last_admin");

		await admin.mutation(api.admin.restore, { userId: benId });
		await leave();
		await expect(list(admin)).rejects.toThrow("not_admin");
	});

	test("an unknown person can't be changed", async () => {
		const { admin } = await seedInstance();
		await expect(
			admin.mutation(api.admin.setRole, { userId: "nobody", role: "admin" }),
		).rejects.toThrow("user_not_found");
	});
});

describe("suspending", () => {
	const signIn = (t: Awaited<ReturnType<typeof seedInstance>>["t"]) =>
		t.action(async (ctx) => {
			const { user } = await createAuth(ctx).api.signInUsername({
				body: { username: "ben", password: "correct-horse-battery" },
			});
			return user.id;
		});

	test("ends every session, and refuses new ones until it's over", async () => {
		const { t, admin, ben } = await seedInstance();
		const userId = await idOf(ben);

		await admin.mutation(api.admin.suspend, { userId, reason: " Spam " });
		await expect(ben.query(api.users.me)).rejects.toThrow("not_signed_in");
		await expect(
			ben.mutation(api.workspaces.create, { name: "Mine" }),
		).rejects.toThrow("not_signed_in");
		await expect(signIn(t)).rejects.toThrow("banned");
		expect((await list(admin, "?isSuspended=true")).page).toMatchObject([
			{ username: "Ben", suspendedReason: "Spam" },
		]);

		await admin.mutation(api.admin.restore, { userId });
		// The old session doesn't come back.
		await expect(ben.query(api.users.me)).rejects.toThrow("not_signed_in");
		expect(await signIn(t)).toBe(userId);
	});

	test("nobody suspends themselves", async () => {
		const { admin } = await seedInstance();
		const userId = await idOf(admin);
		await expect(
			admin.mutation(api.admin.suspend, { userId, reason: "" }),
		).rejects.toThrow("suspend_self");
	});
});
