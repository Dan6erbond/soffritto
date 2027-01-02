import { sum, sumBy, uniq } from "es-toolkit";
import type { RecipeStep, StepKind } from "#/lib/schemas/recipe";
import { typedKeys } from "#/lib/typed-keys";

interface Timed {
	steps: Pick<RecipeStep, "kind" | "minutes" | "isHandsOff">[];
	extraMinutes?: Partial<Record<StepKind, number>>;
}

/** The steps, and the time besides them as if it was one step for each kind. */
const timesOf = ({ steps, extraMinutes = {} }: Timed): Timed["steps"] => [
	...steps,
	...typedKeys(extraMinutes).map((kind) => ({
		kind,
		minutes: extraMinutes[kind],
	})),
];

/** The minutes of each kind that a recipe has, from its steps and the time besides them. */
export function minutesByKind(recipe: Timed) {
	const spent = timesOf(recipe);
	const kinds = uniq(spent.map(({ kind }) => kind));
	return kinds.flatMap((kind) => {
		const minutes = sum(
			spent
				.filter((part) => part.kind === kind)
				.map((part) => part.minutes ?? 0),
		);
		return minutes > 0 ? [{ kind, minutes }] : [];
	});
}

/** Whether someone is busy, or free until the time is over. */
const attention: Record<StepKind, "active" | "waiting"> = {
	prep: "active",
	cook: "active",
	bake: "waiting",
	marinate: "waiting",
	rest: "waiting",
};

/** Whether the kind of a step says already that nobody has to stay with it. */
export const isWaiting = (kind: StepKind | undefined) =>
	kind !== undefined && attention[kind] === "waiting";

/** From here on, people have to think of it before they start to cook. */
const AHEAD_MINUTES = 2 * 60;

/**
 * How long a recipe takes. The minutes are undefined if it says nothing about time,
 * because 0 would be wrong.
 */
export function timeOf(recipe: Timed) {
	const spent = timesOf(recipe);
	const add = (parts: typeof spent) =>
		sumBy(parts, ({ minutes = 0 }) => minutes);
	const totalMinutes = add(spent) || undefined;
	return {
		totalMinutes,
		// A time without a kind counts as active, so that nobody leaves too early.
		activeMinutes:
			totalMinutes &&
			add(
				spent.filter(({ kind, isHandsOff }) => !isHandsOff && !isWaiting(kind)),
			),
		startsAhead: spent.some(
			({ kind, minutes = 0 }) =>
				(kind === "rest" || kind === "marinate") && minutes >= AHEAD_MINUTES,
		),
	};
}
