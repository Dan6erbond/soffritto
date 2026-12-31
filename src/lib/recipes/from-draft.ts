import { compact, isEqual, keyBy, sumBy, uniq } from "es-toolkit";
import { generateId } from "#/lib/id";
import type { MeasureRegion } from "#/lib/schemas/common/amount";
import {
	type Amount,
	type AmountInput,
	amountInput,
} from "#/lib/schemas/common/amount";
import type { Language, Localized } from "#/lib/schemas/common/localized";
import type { MatchedFood } from "#/lib/schemas/ingredient";
import type { StepKind } from "#/lib/schemas/recipe";
import type { RecipeDraft } from "#/lib/schemas/recipe-draft";
import type {
	LineInput,
	RecipeInput,
	StepInput,
} from "#/lib/schemas/recipe-form";
import { plainToRichText } from "#/lib/schemas/rich-text";
import { stepTexts, suggestedAmount } from "./assign-uses";
import { guessNames } from "./guess-names";
import { type ReadLine, readLine } from "./read-line";
import { stepTime } from "./step-time";
import { type SuggestedUse, suggestUses } from "./suggest-uses";
import { printedMetric, toMetric, withCelsius } from "./to-metric";
import { type MatchedItem, typedLine } from "./typed-line";

/** A line of the draft, and how to read it: as it is first, then as a guess. */
interface DraftLine {
	id: string;
	text: string;
	readings: ReadLine[];
}

export function readDraftLines({ lines }: RecipeDraft): DraftLine[] {
	return lines.map(({ text, group }) => {
		const read = readLine(text);
		const note = compact([read.note, group?.replace(/:$/, "")]).join(", ");
		const line = { ...read, note: note || undefined };
		return { id: generateId(), text, readings: [line, ...guessNames(line)] };
	});
}

const namesOf = ({ name, split }: ReadLine) =>
	split ? [name, split.name] : [name];

/** Every name that the lines can mean, to look them up at once. */
export const namesInLines = (lines: DraftLine[]) =>
	uniq(lines.flatMap(({ readings }) => readings.flatMap(namesOf)));

/** What the workspace and the starter foods have under a name. */
export interface KnownNames {
	items: Map<string, MatchedItem | undefined>;
	foods: Map<string, MatchedFood | undefined>;
}

type FoodOfLine = Partial<MatchedItem>;

/** The line for the form, and what is known about its food. */
function lineOf(
	{ id, text, readings }: DraftLine,
	{ items, foods }: KnownNames,
	language: Language,
) {
	const fromFoods = (name: string): MatchedItem | undefined => {
		const food = foods.get(name);
		return food && { kind: "ingredient", ...food, measures: undefined };
	};
	const find = (name: string) => items.get(name) ?? fromFoods(name);
	const isKnown = (reading: ReadLine) => namesOf(reading).some(find);
	const reading = readings.find(isKnown) ?? readings[0];
	const whole = find(reading.name);
	const split = reading.split && find(reading.split.name);
	const line = typedLine(reading, {
		id,
		language,
		matches: { whole, split },
	});
	const food = whole ?? split;
	const category = foods.get((whole ? reading : reading.split)?.name ?? "");
	return {
		food: (food ?? {}) as FoodOfLine,
		names: uniq(compact([...Object.values(line.item.name), reading.name])),
		line: {
			...line,
			item: {
				...line.item,
				category: category?.category ?? line.item.category,
			},
			check: reading === readings[0] ? undefined : text,
		} satisfies LineInput,
	};
}

/** The time that the page names, without what the steps say of it, so that nothing counts twice. */
function extraMinutesOf(
	{ prep = 0, cook = 0, total }: RecipeDraft["minutes"],
	steps: { minutes: number; kind?: StepKind }[],
): RecipeInput["extraMinutes"] {
	const spentOn = (...kinds: (StepKind | undefined)[]) =>
		sumBy(
			steps.filter(({ kind }) => kinds.includes(kind)),
			({ minutes }) => minutes,
		);
	const inSteps = sumBy(steps, ({ minutes }) => minutes);
	let left =
		total === undefined
			? Number.POSITIVE_INFINITY
			: Math.max(0, total - inSteps);
	const take = (minutes: number) => {
		const taken = Math.min(left, Math.max(0, minutes));
		left -= taken;
		return taken;
	};
	const extra = {
		prep: take(prep - spentOn("prep", undefined)),
		cook: take(cook - spentOn("cook", "bake")),
		rest: 0,
	};
	// Most of what no step mentions is cutting and stirring, unless the page counted that.
	if (Number.isFinite(left)) extra[prep || cook ? "rest" : "prep"] += left;
	if (extra.prep + extra.cook + extra.rest === 0) return undefined;
	const typed = (minutes: number) => (minutes ? String(minutes) : "");
	return {
		prep: typed(extra.prep),
		cook: typed(extra.cook),
		rest: typed(extra.rest),
	};
}

/** The part of a recipe that depends on the units. */
export type UnitVersion = Pick<RecipeInput, "lines" | "steps">;

export interface ImportedRecipe {
	values: Omit<RecipeInput, "tags" | "yield" | "sourceFiles">;
	/** As the page has it, and with grams, ml and °C. Missing if nothing is different. */
	versions?: Record<"original" | "converted", UnitVersion>;
	/** What the two versions write differently in the steps. */
	temperatures: { before: string; after: string }[];
}

/** Fills the form with a draft. `language` is the one for its texts. */
export function recipeFromDraft(
	draft: RecipeDraft,
	lines: DraftLine[],
	known: KnownNames,
	{
		language,
		measureRegion,
	}: { language: Language; measureRegion: MeasureRegion },
): ImportedRecipe {
	const regions = { from: draft.measureRegion ?? "metric", to: measureRegion };
	const inLanguage = <Value>(value: Value): Localized<Value> => ({
		[language]: value,
	});
	const read = lines.map((line) => lineOf(line, known, language));

	const texts = draft.steps.map(({ text }) => text);
	const times = texts.map(stepTime);
	const uses = suggestUses(
		texts,
		read.map(({ line, names }) => ({ id: line.id, names })),
	);
	const suggested = uses.map((uses) =>
		uses.map((use) => ({ ...use, id: generateId() })),
	);
	const stepIds = texts.map(() => generateId());

	const stepsWith = (
		texts: string[],
		amountOf: (use: SuggestedUse) => AmountInput,
	): StepInput[] =>
		draft.steps.map(({ title }, index) => ({
			id: stepIds[index],
			title: title ? inLanguage(title) : undefined,
			text: inLanguage(plainToRichText(texts[index])),
			kind: times[index]?.kind,
			minutes: String(times[index]?.minutes ?? ""),
			uses: suggested[index].map(({ id, ...use }) => ({
				id,
				lineId: use.lineId,
				note: undefined,
				amount: amountOf(use),
			})),
		}));

	const byLine = keyBy(read, ({ line }) => line.id);
	const originalAmount = ({ lineId, ...use }: SuggestedUse) => {
		const { line, food } = byLine[lineId];
		return suggestedAmount(use, {
			amount: line.amount,
			measures: food.measures,
		});
	};
	const originalLines = read.map(({ line }) => line);
	const original = {
		lines: originalLines,
		steps: stepsWith(texts, originalAmount),
	};

	const inMetric = (typed: AmountInput, food: FoodOfLine) => {
		const amount = amountInput.safeParse(typed).data as Amount | undefined;
		const metric = amount && toMetric(amount, food, regions);
		return metric && amountInput.encode(metric);
	};
	const convertedLines = read.map(({ line, food }) => {
		const amount = inMetric(line.amount, food);
		if (!amount) return line;
		const converted = { ...line, amount };
		const printed = printedMetric(line.note?.[language] ?? "");
		if (!printed) return converted;
		return {
			...converted,
			amount: amountInput.encode(printed.amount),
			note: printed.note ? inLanguage(printed.note) : undefined,
		};
	});
	const convertedAmounts = new Map(
		convertedLines.map(({ id, amount }) => [id, amount]),
	);
	const convertedAmount = (use: SuggestedUse) => {
		const { line, food } = byLine[use.lineId];
		const amount = convertedAmounts.get(use.lineId) ?? line.amount;
		if (use.isHalf) return suggestedAmount(use, { amount });
		const taken = originalAmount(use);
		if (!taken.value) return { ...taken, unit: amount.unit };
		return inMetric(taken, food) ?? taken;
	};
	const inCelsius = texts.map((text) => withCelsius(text, regions));
	const temperatures = inCelsius.flatMap(({ changes }) => changes);
	const converted = {
		lines: convertedLines,
		steps: stepsWith(
			inCelsius.map(({ text }) => text),
			convertedAmount,
		),
	};
	const isDifferent =
		temperatures.length > 0 ||
		convertedLines.some((line, index) => line !== originalLines[index]);

	return {
		values: {
			title: inLanguage(draft.title),
			description: draft.description
				? inLanguage(plainToRichText(draft.description))
				: undefined,
			photo: draft.photo,
			servings: String(draft.servings ?? ""),
			...(isDifferent ? converted : original),
			extraMinutes: extraMinutesOf(draft.minutes, compact(times)),
			source: draft.source,
		},
		versions: isDifferent ? { original, converted } : undefined,
		temperatures,
	};
}

/**
 * Shows the other version of an imported recipe. What someone has changed since the
 * import stays, because only what is still as in `from` becomes what it is in `to`.
 */
export function switchVersion(
	{ lines, steps }: UnitVersion,
	from: UnitVersion,
	to: UnitVersion,
): UnitVersion {
	type Part = Pick<LineInput, "id" | "amount" | "note">;
	/** The amounts of a list, which both versions have under the same ids. */
	const withAmounts = <Counted extends Part>(
		counted: Counted[],
		before: Part[] = [],
		after: Part[] = [],
	) =>
		counted.map((entry) => {
			const index = before.findIndex(({ id }) => id === entry.id);
			if (index < 0) return entry;
			const [was, becomes] = [before[index], after[index]];
			return {
				...entry,
				amount: isEqual(entry.amount, was.amount)
					? becomes.amount
					: entry.amount,
				note: isEqual(entry.note, was.note) ? becomes.note : entry.note,
			};
		});
	return {
		lines: withAmounts(lines, from.lines, to.lines),
		steps: steps.map((step) => {
			const index = from.steps.findIndex(({ id }) => id === step.id);
			if (index < 0) return step;
			const [before, after] = [from.steps[index], to.steps[index]];
			return {
				...step,
				text: isEqual(stepTexts(step), stepTexts(before))
					? after.text
					: step.text,
				uses: step.uses && withAmounts(step.uses, before.uses, after.uses),
			};
		}),
	};
}
