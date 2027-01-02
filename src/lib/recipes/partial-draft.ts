import { parsePartialJSON } from "@tanstack/ai";
import { isPlainObject } from "es-toolkit";
import { measureRegionSchema } from "#/lib/schemas/common/amount";
import { languageSchema } from "#/lib/schemas/common/localized";
import type { RecipeDraft } from "#/lib/schemas/recipe-draft";

const nonEmptyString = (value: unknown) =>
	typeof value === "string" && value.trim().length > 0
		? value.trim()
		: undefined;

const positiveNumber = (value: unknown) =>
	typeof value === "number" && Number.isFinite(value) && value > 0
		? value
		: undefined;

const nonNegativeInt = (value: unknown) =>
	typeof value === "number" && Number.isInteger(value) && value >= 0
		? value
		: undefined;

/**
 * Extracts whatever complete fields have arrived so far from a streaming or interrupted
 * recipe JSON string. Returns `undefined` until at least a title, line, or step is usable.
 */
export function parsePartialDraft(rawText: string): RecipeDraft | undefined {
	const trimmed = rawText.trim();
	if (!trimmed.startsWith("{")) return undefined;

	let parsed: unknown;
	try {
		parsed = parsePartialJSON(trimmed);
	} catch {
		return undefined;
	}
	if (!isPlainObject(parsed)) return undefined;

	const title = nonEmptyString(parsed.title);
	const description = nonEmptyString(parsed.description);
	const servings = positiveNumber(parsed.servings);
	const language = languageSchema.safeParse(parsed.language).data;
	const measureRegion = measureRegionSchema.safeParse(
		parsed.measureRegion,
	).data;

	const lines: RecipeDraft["lines"] = [];
	if (Array.isArray(parsed.lines)) {
		for (const entry of parsed.lines) {
			if (!isPlainObject(entry)) continue;
			const text = nonEmptyString(entry.text);
			if (!text) continue;
			const group = nonEmptyString(entry.group);
			const unclear =
				typeof entry.unclear === "boolean" ? entry.unclear : undefined;
			lines.push({
				text,
				...(group && { group }),
				...(unclear && { unclear }),
			});
		}
	}

	const steps: RecipeDraft["steps"] = [];
	if (Array.isArray(parsed.steps)) {
		for (const entry of parsed.steps) {
			if (!isPlainObject(entry)) continue;
			const text = nonEmptyString(entry.text);
			if (!text) continue;
			const stepTitle = nonEmptyString(entry.title);
			steps.push({
				text,
				...(stepTitle && { title: stepTitle }),
			});
		}
	}

	const tags: string[] = [];
	if (Array.isArray(parsed.tags)) {
		for (const entry of parsed.tags) {
			const name = nonEmptyString(entry);
			if (name) tags.push(name);
		}
	}

	const rawMinutes = isPlainObject(parsed.minutes) ? parsed.minutes : {};
	const minutes = {
		prep: nonNegativeInt(rawMinutes.prep),
		cook: nonNegativeInt(rawMinutes.cook),
		total: nonNegativeInt(rawMinutes.total),
	};

	if (!title && lines.length === 0 && steps.length === 0) return undefined;

	return {
		language,
		measureRegion,
		title: title ?? "",
		description,
		servings,
		lines,
		steps,
		...(tags.length > 0 && { tags }),
		minutes,
	};
}
