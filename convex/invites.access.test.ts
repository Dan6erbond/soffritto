import { subDays } from "date-fns";
import { expect, test, vi } from "vitest";
import { api } from "./_generated/api";
import { seedWorkspace, setupConvex, signUp } from "./test.setup";

const { accept, create, joinedSlug, list, preview, revoke } = api.invites;

async function seedInvite() {
	const t = setupConvex();
	const seed = await seedWorkspace(t);
	const workspaceId = seed.workspace._id;
	const token = await seed.owner.mutation(create, { workspaceId });
	const [invite] = await seed.owner.query(list, { workspaceId });
	return { t, ...seed, workspaceId, token, invite };
}

test("the link shows only who invites to what, also without an account", async () => {
	const { t, token, invite } = await seedInvite();

	expect(await t.query(preview, { token })).toEqual({
		workspaceName: "Our Kitchen",
		invitedBy: "olga",
		expiresAt: invite.expiresAt,
	});
	expect(await t.query(preview, { token: "guessed" })).toBeNull();
});

test("someone joins as a member, and the invite says who and when", async () => {
	const { t, outsider, owner, token, invite, workspaceId } = await seedInvite();
	const { id } = await outsider.query(api.users.me);

	expect(await outsider.query(joinedSlug, { token })).toBeNull();
	expect(await outsider.mutation(accept, { token })).toBe("our-kitchen");
	expect(await outsider.query(joinedSlug, { token })).toBe("our-kitchen");

	const members = await owner.query(api.members.list, { workspaceId });
	expect(members.map(({ username, role }) => [username, role])).toEqual([
		["olga", "owner"],
		["milo", "member"],
		["otto", "member"],
	]);
	const record = await t.run((ctx) => ctx.db.get(invite._id));
	expect(record).toMatchObject({
		acceptedBy: id,
		acceptedAt: expect.any(Number),
	});
});

test("an invite works once, even for two people at the same moment", async () => {
	const { t, outsider, owner, token, workspaceId } = await seedInvite();
	const paula = await signUp(t, "paula");

	const results = await Promise.allSettled(
		[outsider, paula].map((user) => user.mutation(accept, { token })),
	);

	expect(results.map(({ status }) => status).sort()).toEqual([
		"fulfilled",
		"rejected",
	]);
	expect(results.find(({ status }) => status === "rejected")).toMatchObject({
		reason: { message: expect.stringContaining("invite_used") },
	});
	expect(await owner.query(api.members.list, { workspaceId })).toHaveLength(3);
});

test("a member opens the workspace, and the invite stays open", async () => {
	const { t, member, token } = await seedInvite();

	expect(await member.query(joinedSlug, { token })).toBe("our-kitchen");
	expect(await member.mutation(accept, { token })).toBe("our-kitchen");
	expect(await t.query(preview, { token })).not.toHaveProperty("acceptedAt");
});

test("nobody joins with a withdrawn or unknown invite", async () => {
	const { outsider, owner, token, invite, workspaceId } = await seedInvite();

	await expect(outsider.mutation(accept, { token: "guessed" })).rejects.toThrow(
		"invite_not_found",
	);
	await owner.mutation(revoke, { workspaceId, inviteId: invite._id });
	await expect(outsider.mutation(accept, { token })).rejects.toThrow(
		"invite_revoked",
	);
});

test("the list leaves out invites that were used or withdrawn", async () => {
	const { outsider, owner, token, invite, workspaceId } = await seedInvite();
	const used = await owner.mutation(create, { workspaceId });
	await outsider.mutation(accept, { token: used });
	expect(await owner.query(list, { workspaceId })).toMatchObject([{ token }]);

	await owner.mutation(revoke, { workspaceId, inviteId: invite._id });
	expect(await owner.query(list, { workspaceId })).toEqual([]);
});

test("nobody joins with an invite from eight days ago", async () => {
	vi.useFakeTimers({
		now: subDays(Date.now(), 8),
		toFake: ["Date"],
	});
	const { t, token } = await seedInvite().finally(() => vi.useRealTimers());
	// Someone new, because the session of the outsider has expired as well.
	const paula = await signUp(t, "paula");

	await expect(paula.mutation(accept, { token })).rejects.toThrow(
		"invite_expired",
	);
});

test("a used invite can't be withdrawn", async () => {
	const { outsider, owner, token, invite, workspaceId } = await seedInvite();
	await outsider.mutation(accept, { token });

	await expect(
		owner.mutation(revoke, { workspaceId, inviteId: invite._id }),
	).rejects.toThrow("invite_used");
});

test("only owners see, create and withdraw invites", async () => {
	const { t, member, outsider, invite, workspaceId } = await seedInvite();
	const inviteId = invite._id;

	for (const [user, code] of [
		[member, "not_allowed"],
		[outsider, "workspace_not_found"],
		[t, "not_signed_in"],
	] as const) {
		for (const call of [
			() => user.query(list, { workspaceId }),
			() => user.mutation(create, { workspaceId }),
			() => user.mutation(revoke, { workspaceId, inviteId }),
		]) {
			await expect(call()).rejects.toThrow(code);
		}
	}
});

test("an owner can't withdraw an invite of another workspace", async () => {
	const { outsider, invite } = await seedInvite();
	await outsider.mutation(api.workspaces.create, { name: "Elsewhere" });
	const [elsewhere] = await outsider.query(api.workspaces.list);

	await expect(
		outsider.mutation(revoke, {
			workspaceId: elsewhere._id,
			inviteId: invite._id,
		}),
	).rejects.toThrow("invite_not_found");
});

test("joining needs an account", async () => {
	const { t, token } = await seedInvite();

	await expect(t.query(joinedSlug, { token })).rejects.toThrow("not_signed_in");
	await expect(t.mutation(accept, { token })).rejects.toThrow("not_signed_in");
});
