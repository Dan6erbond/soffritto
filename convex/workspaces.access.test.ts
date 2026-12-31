import type { FunctionArgs } from "convex/server";
import { expect, test, vi } from "vitest";
import { api } from "./_generated/api";
import { seedWorkspace, setupConvex, signUp } from "./test.setup";

test("the creator becomes the owner", async () => {
	const t = setupConvex();
	const anna = await signUp(t, "anna");

	const slug = await anna.mutation(api.workspaces.create, {
		name: " Unsere Küche ",
	});

	expect(await anna.query(api.workspaces.list)).toEqual([
		{
			_id: expect.any(String),
			name: "Unsere Küche",
			slug: "unsere-kueche",
			measureRegion: "metric",
			importTags: "existing",
			role: "owner",
			completedOnboardingAt: expect.any(Number),
		},
	]);
	expect(slug).toBe("unsere-kueche");
});

test("a taken address gets a number", async () => {
	const t = setupConvex();
	const { outsider } = await seedWorkspace(t);

	const name = "Our Kitchen";
	expect(await outsider.mutation(api.workspaces.create, { name })).toBe(
		"our-kitchen-2",
	);
	expect(await outsider.mutation(api.workspaces.create, { name })).toBe(
		"our-kitchen-3",
	);
});

test("outsiders can't tell a workspace from one that doesn't exist", async () => {
	const t = setupConvex();
	const { workspace, outsider } = await seedWorkspace(t);
	const { getBySlug, list, update } = api.workspaces;

	expect(await outsider.query(list)).toEqual([]);
	expect(await outsider.query(getBySlug, { slug: workspace.slug })).toBeNull();
	expect(await outsider.query(getBySlug, { slug: "nowhere" })).toBeNull();
	await expect(
		outsider.mutation(update, { workspaceId: workspace._id, name: "Mine" }),
	).rejects.toThrow("workspace_not_found");
});

test("nobody gets in without signing in", async () => {
	const t = setupConvex();
	const { workspace } = await seedWorkspace(t);
	const { create, getBySlug, list, update } = api.workspaces;

	for (const call of [
		() => t.query(list),
		() => t.query(getBySlug, { slug: workspace.slug }),
		() => t.mutation(create, { name: "Mine" }),
		() => t.mutation(update, { workspaceId: workspace._id, name: "Mine" }),
	]) {
		await expect(call()).rejects.toThrow("not_signed_in");
	}
});

test("owners can rename it, members can't, and the address stays", async () => {
	const t = setupConvex();
	const { workspace, owner, member } = await seedWorkspace(t);
	const { getBySlug, update } = api.workspaces;
	const { slug, _id: workspaceId } = workspace;

	await expect(
		member.mutation(update, { workspaceId, name: "Milo's" }),
	).rejects.toThrow("not_allowed");

	await owner.mutation(update, { workspaceId, name: "Casa Olga" });
	expect(await member.query(getBySlug, { slug })).toEqual({
		_id: workspaceId,
		name: "Casa Olga",
		slug,
		measureRegion: "metric",
		importTags: "existing",
		role: "member",
		completedOnboardingAt: expect.any(Number),
	});
});

test("the audit fields say who created it, and when it last changed", async () => {
	const t = setupConvex();
	const { workspace, owner } = await seedWorkspace(t);
	const { id } = await owner.query(api.users.me);
	const later = Date.now() + 60_000;

	vi.useFakeTimers({ now: later, toFake: ["Date"] });
	try {
		await owner.mutation(api.workspaces.update, {
			workspaceId: workspace._id,
			name: "Casa Olga",
		});
	} finally {
		vi.useRealTimers();
	}

	const record = await t.run((ctx) => ctx.db.get(workspace._id));
	expect(record).toMatchObject({
		createdBy: id,
		updatedAt: later,
		updatedBy: id,
	});
});

test("every member orders the categories and resets them, outsiders can't", async () => {
	const t = setupConvex();
	const { workspace, owner, member, outsider } = await seedWorkspace(t);
	const { getBySlug, updateCategoryOrder } = api.workspaces;
	const { slug, _id: workspaceId } = workspace;
	const saved = async () =>
		(await owner.query(getBySlug, { slug }))?.categoryOrder;
	expect(await saved()).toBeUndefined();

	const args: FunctionArgs<typeof updateCategoryOrder> = {
		workspaceId,
		categoryOrder: ["dairy", "produce"],
	};
	await member.mutation(updateCategoryOrder, args);
	expect(await saved()).toEqual(["dairy", "produce"]);

	await expect(outsider.mutation(updateCategoryOrder, args)).rejects.toThrow(
		"workspace_not_found",
	);
	await expect(t.mutation(updateCategoryOrder, args)).rejects.toThrow(
		"not_signed_in",
	);

	await member.mutation(updateCategoryOrder, {
		workspaceId,
		categoryOrder: null,
	});
	expect(await saved()).toBeUndefined();
});

test("every member sets the region of cups and spoons, outsiders can't", async () => {
	const t = setupConvex();
	const { workspace, member, outsider } = await seedWorkspace(t);
	const { create, getBySlug, updateMeasureRegion } = api.workspaces;
	const change = { workspaceId: workspace._id, measureRegion: "uk" as const };

	for (const someone of [outsider, t]) {
		await expect(
			someone.mutation(updateMeasureRegion, change),
		).rejects.toThrow();
	}
	await member.mutation(updateMeasureRegion, change);
	const changed = await member.query(getBySlug, { slug: workspace.slug });
	expect(changed?.measureRegion).toBe("uk");

	const name = "Diner";
	const slug = await outsider.mutation(create, { name, measureRegion: "us" });
	const created = await outsider.query(getBySlug, { slug });
	expect(created?.measureRegion).toBe("us");
});

test("only owners choose which tags an import brings", async () => {
	const t = setupConvex();
	const { workspace, owner, member, outsider } = await seedWorkspace(t);
	const { getBySlug, updateImportTags } = api.workspaces;
	const change = { workspaceId: workspace._id, importTags: "all" as const };

	await expect(member.mutation(updateImportTags, change)).rejects.toThrow(
		"not_allowed",
	);
	for (const someone of [outsider, t]) {
		await expect(someone.mutation(updateImportTags, change)).rejects.toThrow();
	}
	await owner.mutation(updateImportTags, change);
	const changed = await member.query(getBySlug, { slug: workspace.slug });
	expect(changed?.importTags).toBe("all");
});
