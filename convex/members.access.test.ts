import { expect, test } from "vitest";
import { api } from "./_generated/api";
import { seedWorkspace, setupConvex } from "./test.setup";

const { leave, list, remove, setRole } = api.members;

async function seedMembers() {
	const t = setupConvex();
	const seed = await seedWorkspace(t);
	const workspaceId = seed.workspace._id;
	const [olga, milo] = await seed.owner.query(list, { workspaceId });
	return { t, ...seed, workspaceId, olga, milo };
}

test("members see everyone in the workspace", async () => {
	const { member, workspaceId } = await seedMembers();

	expect(await member.query(list, { workspaceId })).toEqual([
		expect.objectContaining({ username: "olga", role: "owner" }),
		expect.objectContaining({ username: "milo", role: "member" }),
	]);
});

test("only owners change roles and remove people", async () => {
	const { t, member, outsider, workspaceId, olga } = await seedMembers();
	const memberId = olga._id;

	for (const [user, code] of [
		[member, "not_allowed"],
		[outsider, "workspace_not_found"],
		[t, "not_signed_in"],
	] as const) {
		for (const call of [
			() => user.mutation(setRole, { workspaceId, memberId, role: "member" }),
			() => user.mutation(remove, { workspaceId, memberId }),
		]) {
			await expect(call()).rejects.toThrow(code);
		}
	}
});

test("outsiders can neither see the members nor leave", async () => {
	const { t, outsider, workspaceId } = await seedMembers();

	for (const [user, code] of [
		[outsider, "workspace_not_found"],
		[t, "not_signed_in"],
	] as const) {
		await expect(user.query(list, { workspaceId })).rejects.toThrow(code);
		await expect(user.mutation(leave, { workspaceId })).rejects.toThrow(code);
	}
});

test("a removed member loses access, and returns only with a new invite", async () => {
	const { member, owner, workspaceId, milo } = await seedMembers();
	const token = await owner.mutation(api.invites.create, { workspaceId });

	await owner.mutation(remove, { workspaceId, memberId: milo._id });
	expect(await member.query(api.workspaces.list)).toEqual([]);
	await expect(member.query(list, { workspaceId })).rejects.toThrow(
		"workspace_not_found",
	);

	await member.mutation(api.invites.accept, { token });
	expect(await member.query(list, { workspaceId })).toHaveLength(2);
});

test("a member leaves", async () => {
	const { member, owner, workspaceId } = await seedMembers();

	await member.mutation(leave, { workspaceId });
	expect(await owner.query(list, { workspaceId })).toHaveLength(1);
});

test("the last owner stays an owner, until there is another one", async () => {
	const { member, owner, workspaceId, olga, milo } = await seedMembers();
	const stepDown = { workspaceId, memberId: olga._id, role: "member" } as const;

	for (const call of [
		() => owner.mutation(leave, { workspaceId }),
		() => owner.mutation(remove, { workspaceId, memberId: olga._id }),
		() => owner.mutation(setRole, stepDown),
	]) {
		await expect(call()).rejects.toThrow("last_owner");
	}

	const promote = { workspaceId, memberId: milo._id, role: "owner" } as const;
	await owner.mutation(setRole, promote);
	await owner.mutation(setRole, stepDown);
	await expect(owner.mutation(setRole, promote)).rejects.toThrow("not_allowed");
	await owner.mutation(leave, { workspaceId });
	expect(await member.query(list, { workspaceId })).toEqual([
		expect.objectContaining({ username: "milo", role: "owner" }),
	]);
});

test("two owners who leave at the same moment don't both get away", async () => {
	const { member, owner, workspaceId, milo } = await seedMembers();
	await owner.mutation(setRole, {
		workspaceId,
		memberId: milo._id,
		role: "owner",
	});

	const results = await Promise.allSettled(
		[owner, member].map((user) => user.mutation(leave, { workspaceId })),
	);
	expect(results.map(({ status }) => status).sort()).toEqual([
		"fulfilled",
		"rejected",
	]);
});

test("an owner can't touch the members of another workspace", async () => {
	const { outsider, milo } = await seedMembers();
	await outsider.mutation(api.workspaces.create, { name: "Elsewhere" });
	const [{ _id: workspaceId }] = await outsider.query(api.workspaces.list);
	const memberId = milo._id;

	for (const call of [
		() => outsider.mutation(remove, { workspaceId, memberId }),
		() => outsider.mutation(setRole, { workspaceId, memberId, role: "owner" }),
	]) {
		await expect(call()).rejects.toThrow("member_not_found");
	}
});
