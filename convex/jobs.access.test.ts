import { afterEach, beforeEach, expect, test, vi } from "vitest";
import de from "../e2e/open-tandoor-data/de.json";
import en from "../e2e/open-tandoor-data/en.json";
import { api } from "./_generated/api";
import {
	finishJob,
	seedWorkspace,
	serveFoods,
	setupConvex,
	signUp,
} from "./test.setup";

const { dismiss, list, retry } = api.jobs;
const FOODS = Object.keys(en.food).length;

beforeEach(() => {
	vi.useFakeTimers();
	vi.spyOn(console, "error").mockImplementation(() => {});
	serveFoods({ en, de });
});
afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

async function setup() {
	const t = setupConvex();
	const admin = await signUp(t, "anna");
	const importFoods = async () => {
		await admin.mutation(api.foodImports.start, { source: "tandoor" });
		await finishJob(t);
	};
	const adminJobs = () => admin.query(list, {});
	return { t, admin, importFoods, adminJobs };
}

test("a job says how far it is, and only one of a kind runs at a time", async () => {
	const { t, importFoods } = await setup();
	await importFoods();
	const { member, workspace } = await seedWorkspace(t);
	const workspaceId = workspace._id;
	const jobs = () => member.query(list, { workspaceId });
	const start = () =>
		member.mutation(api.ingredients.addAllFoods, { workspaceId });

	await start();
	expect(await jobs()).toMatchObject([
		{ kind: "addFoods", done: 0, total: FOODS },
	]);
	await expect(start()).rejects.toThrow("job_running");
	await finishJob(t);
	const [job, ...others] = await jobs();
	expect(others).toEqual([]);
	expect(job).toMatchObject({ done: FOODS, finishedAt: expect.any(Number) });
	expect(job).not.toHaveProperty("failedAt");

	// Its result stands, and starting again makes a new one.
	await member.mutation(retry, { workspaceId, jobId: job._id });
	await member.mutation(dismiss, { workspaceId, jobId: job._id });
	expect(await jobs()).toEqual([job]);
	await start();
	expect((await jobs())[0]?._id).not.toBe(job._id);
	await finishJob(t);
});

test("a failed job can be hidden, and tried again", async () => {
	const { t, admin, importFoods, adminJobs } = await setup();
	serveFoods("error");
	await importFoods();
	const [failed] = await adminJobs();
	expect(failed).toMatchObject({ failedAt: expect.any(Number), done: 0 });
	await admin.mutation(dismiss, { jobId: failed._id });
	expect((await adminJobs())[0]).toHaveProperty("dismissedAt");

	serveFoods({ en, de });
	await admin.mutation(retry, { jobId: failed._id });
	await finishJob(t);
	expect(await adminJobs()).toMatchObject([
		{ kind: "importFoods", source: "tandoor", done: FOODS, total: FOODS },
	]);
});

test("jobs are only for members of the workspace, and those of the instance for admins", async () => {
	const { t, admin, importFoods, adminJobs } = await setup();
	await importFoods();
	const { member, outsider, workspace } = await seedWorkspace(t);
	const workspaceId = workspace._id;
	await member.mutation(api.ingredients.addAllFoods, { workspaceId });
	await finishJob(t);
	const [adminJob] = await adminJobs();
	const [job] = await member.query(list, { workspaceId });

	for (const [user, scope, jobId, code] of [
		[outsider, { workspaceId }, job._id, "workspace_not_found"],
		[admin, { workspaceId }, job._id, "workspace_not_found"],
		[t, { workspaceId }, job._id, "not_signed_in"],
		[member, {}, adminJob._id, "not_admin"],
		[t, {}, adminJob._id, "not_signed_in"],
	] as const) {
		for (const call of [
			() => user.query(list, scope),
			() => user.mutation(retry, { ...scope, jobId }),
			() => user.mutation(dismiss, { ...scope, jobId }),
		]) {
			await expect(call()).rejects.toThrow(code);
		}
	}
	// A job of another scope looks as if it didn't exist.
	for (const change of [retry, dismiss]) {
		await expect(
			member.mutation(change, { workspaceId, jobId: adminJob._id }),
		).rejects.toThrow("job_not_found");
		await expect(admin.mutation(change, { jobId: job._id })).rejects.toThrow(
			"job_not_found",
		);
	}
});
