import { sum, uniq } from "es-toolkit";
import type { RecipeStep, StepKind } from "#/lib/schemas/recipe";
import { typedKeys } from "#/lib/typed-keys";

interface Timed {
	steps: Pick<RecipeStep, "kind" | "minutes">[];
	extraMinutes?: Partial<Record<StepKind, number>>;
}

/** The minutes of each kind that a recipe has, from its steps and the time besides them. */
export function minutesByKind({ steps, extraMinutes = {} }: Timed) {
	const spent = [
		...steps,
		...typedKeys(extraMinutes).map((kind) => ({
			kind,
			minutes: extraMinutes[kind],
		})),
	];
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

/** Undefined if a recipe says nothing about time, because 0 minutes would be wrong. */
export function totalMinutes(recipe: Timed) {
	return sum(minutesByKind(recipe).map(({ minutes }) => minutes)) || undefined;
}
