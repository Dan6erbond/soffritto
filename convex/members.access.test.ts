import { expect, test } from "vitest";
import { api } from "./_generated/api";
import { seedWorkspace, setupConvex } from "./test.setup";

test("members see everyone in the workspace, outsiders nobody", async () => {
	const t = setupConvex();
	const { workspace, member, outsider } = await seedWorkspace(t);
	const args = { workspaceId: workspace._id };

	expect(await member.query(api.members.list, args)).toEqual([
		expect.objectContaining({ username: "olga", role: "owner" }),
		expect.objectContaining({ username: "milo", role: "member" }),
	]);
	await expect(outsider.query(api.members.list, args)).rejects.toThrow(
		"workspace_not_found",
	);
	await expect(t.query(api.members.list, args)).rejects.toThrow(
		"not_signed_in",
	);
});
