import { afterEach, expect, test, vi } from "vitest";
import type { AiAbility } from "#/lib/schemas/ai-provider";
import { PDF } from "#/lib/schemas/file";
import { api } from "./_generated/api";
import { seedAi, serveAi, setupConvex } from "./test.setup";

afterEach(() => vi.unstubAllGlobals());

async function seedFiles(abilities: AiAbility[]) {
	const t = setupConvex();
	const { member, workspaceId, model } = await seedAi(t, undefined, abilities);
	const upload = (type: string, text: string) =>
		t.run((ctx) => ctx.storage.store(new Blob([text], { type })));
	const send = (
		files: { storageId: Awaited<ReturnType<typeof upload>>; name: string }[],
		text = "What is this?",
	) =>
		member.mutation(api.chats.send, {
			workspaceId,
			text,
			files,
			model,
			timeZone: "Europe/Zurich",
		});
	return { member, workspaceId, upload, send };
}

test("the AI sees an attached photo, and people get its name and address", async () => {
	const { member, workspaceId, upload, send } = await seedFiles(["photos"]);
	const calls = serveAi(["Soup."], ["Soup"]);
	const storageId = await upload("image/png", "soup");
	const { chatId, runId } = await send([{ storageId, name: "soup.png" }]);
	await member.action(api.chatAnswers.write, { workspaceId, runId });

	const read = JSON.stringify(calls[0].messages.at(-1));
	expect(read).toContain("What is this?");
	expect(read).toContain(`data:image/png;base64,${btoa("soup")}`);

	const { page } = await member.query(api.chats.messages, {
		workspaceId,
		chatId,
		paginationOpts: { numItems: 10, cursor: null },
	});
	const files = page.flatMap(({ files = [] }) => files);
	expect(files).toMatchObject([{ name: "soup.png", contentType: "image/png" }]);
	expect(files[0].url).toBeTruthy();
	expect(files[0]).not.toHaveProperty("storageId");
});

test("a model that can't read a file only gets its name", async () => {
	const { member, workspaceId, upload, send } = await seedFiles([]);
	const calls = serveAi(["No."], ["Bill"]);
	const storageId = await upload(PDF, "secret");
	const { runId } = await send([{ storageId, name: "bill.pdf" }]);
	await member.action(api.chatAnswers.write, { workspaceId, runId });

	const read = JSON.stringify(calls[0].messages.at(-1));
	expect(read).toContain("bill.pdf");
	expect(read).not.toContain(btoa("secret"));
});

test("an upload goes with one message, and only if it's a photo or a PDF", async () => {
	const { upload, send } = await seedFiles(["photos"]);
	serveAi();
	const storageId = await upload(PDF, "bill");
	await send([{ storageId, name: "bill.pdf" }]);
	await expect(send([{ storageId, name: "again.pdf" }])).rejects.toThrow(
		"photo_invalid",
	);
	const page = await upload("text/html", "<p>");
	await expect(send([{ storageId: page, name: "a.html" }])).rejects.toThrow(
		"photo_invalid",
	);
});
