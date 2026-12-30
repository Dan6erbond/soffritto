import { FormApi } from "@tanstack/react-form";
import { expect, test, vi } from "vitest";
import { z } from "zod";
import { localized, localizedInput } from "#/lib/schemas/common/localized";
import { changedSubmit } from "./submit";

const schema = z.object({
	title: z.string().trim().min(1),
	note: z
		.string()
		.transform((text) => text || undefined)
		.optional(),
	lines: z.array(z.object({ name: z.string() })),
});

function editForm(save: (changes: object) => unknown) {
	const defaultValues: z.input<typeof schema> = {
		title: "Soup",
		note: "Hot",
		lines: [{ name: "Leek" }],
	};
	const form = new FormApi({
		defaultValues,
		onSubmit: changedSubmit(schema, save),
	});
	form.mount();
	return form;
}

test("sends only the edited fields, and an emptied one as null", async () => {
	const save = vi.fn();
	const form = editForm(save);
	form.setFieldValue("note", "");
	form.setFieldValue("lines[0].name", "Onion");
	await form.handleSubmit();
	expect(save).toHaveBeenCalledExactlyOnceWith({
		note: null,
		lines: [{ name: "Onion" }],
	});
});

test("after saving, nothing counts as edited", async () => {
	const save = vi.fn();
	const form = editForm(save);
	form.setFieldValue("title", " Stew ");
	await form.handleSubmit();
	form.setFieldValue("note", "Cold");
	await form.handleSubmit();
	expect(save).toHaveBeenLastCalledWith({ note: "Cold" });
});

test("after a failure, the edits stay", async () => {
	const save = vi.fn().mockRejectedValueOnce(new Error("offline"));
	const form = editForm(save);
	form.setFieldValue("title", "Stew");
	await expect(form.handleSubmit()).rejects.toThrow("offline");
	await form.handleSubmit();
	expect(save).toHaveBeenLastCalledWith({ title: "Stew" });
});

test("a change in one language sends the whole field, and nothing else", async () => {
	const text = localized(z.string());
	const schema = z.object({
		name: localizedInput(z.string(), text),
		plural: localizedInput(z.string(), text.optional()),
	});
	const save = vi.fn();
	const form = new FormApi({
		defaultValues: z.encode(schema, {
			name: { en: "Leek" },
			plural: { en: "Leeks" },
		}),
		onSubmit: changedSubmit(schema, save),
	});
	form.mount();
	form.setFieldValue("name.de", "Lauch");
	await form.handleSubmit();
	expect(save).toHaveBeenLastCalledWith({ name: { en: "Leek", de: "Lauch" } });
	form.setFieldValue("plural.en", "");
	await form.handleSubmit();
	expect(save).toHaveBeenLastCalledWith({ plural: null });
});
