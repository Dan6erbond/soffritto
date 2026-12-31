import { zodOutputToConvex } from "convex-helpers/server/zod4";
import { expect, test } from "vitest";
import { z } from "zod";
import {
	emptyRichText,
	parseRichText,
	richTextCodec,
	richTextSchema,
} from "../rich-text";
import { localized, localizedInput, pickLanguage } from "./localized";

const name = localized(z.string().trim().min(1));
const form = z.object({
	name: localizedInput(z.string(), name),
	plural: localizedInput(z.string(), name.optional()),
	aliases: localizedInput(
		z.array(z.string()),
		localized(z.array(z.string())).optional(),
	),
	notes: localizedInput(richTextCodec, localized(richTextSchema).optional()),
});

test("picks the reader's language, or else one that exists", () => {
	const garlic = { en: "Garlic", de: "Knoblauch" };
	expect(pickLanguage(garlic, "de")).toEqual({
		language: "de",
		value: "Knoblauch",
	});
	expect(pickLanguage({ en: "Garlic" }, "de")?.language).toBe("en");
	expect(pickLanguage({ de: "Knoblauch" }, "en")?.value).toBe("Knoblauch");
	expect(pickLanguage(undefined, "en")).toBeUndefined();
});

test("needs at least one language, and knows no others", () => {
	expect(name.safeParse({}).success).toBe(false);
	expect(name.safeParse({ fr: "Ail" }).success).toBe(false);
	expect(name.parse({ de: " Knoblauch " })).toEqual({ de: "Knoblauch" });
});

test("becomes an object with optional languages in Convex", () => {
	const { kind, fields } = zodOutputToConvex(name);
	expect(kind).toBe("object");
	expect(fields.de).toMatchObject({ kind: "string", isOptional: "optional" });
});

test("a form drops languages left empty, and fields without any", () => {
	const typed = {
		name: { en: " ", de: "Lauch" },
		plural: { en: "" },
		aliases: { en: [], de: ["Porree"] },
	};
	expect(form.parse(typed)).toEqual({
		name: { de: "Lauch" },
		plural: undefined,
		aliases: { de: ["Porree"] },
		notes: undefined,
	});
	expect(form.safeParse({}).error?.issues).toMatchObject([
		{ path: ["name"], message: "required" },
	]);
});

test("formatted text goes from the record into the form and back", () => {
	const notes = {
		de: JSON.stringify({
			root: {
				type: "root",
				children: [
					{
						type: "paragraph",
						children: [{ type: "text", text: "Kühl lagern", format: 0 }],
					},
				],
			},
		}),
	};
	const typed = z.encode(form, { name: { en: "Leek" }, notes });
	expect(typed.notes?.de).toEqual(parseRichText(notes.de));

	const saved = form.parse({
		...typed,
		notes: { ...typed.notes, en: emptyRichText() },
	});
	expect(saved.notes).toEqual(notes);
});
