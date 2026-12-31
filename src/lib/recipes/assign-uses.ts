import { isEqual, round } from "es-toolkit";
import { generateId } from "#/lib/id";
import { type AmountInput, pickedMeasure } from "#/lib/schemas/common/amount";
import { numberInput } from "#/lib/schemas/common/number";
import type { Measure } from "#/lib/schemas/food";
import type { LineInput, StepInput } from "#/lib/schemas/recipe-form";
import { richTextToPlain } from "#/lib/schemas/rich-text";
import type { SuggestedUse } from "./suggest-uses";
import { typedUseAmount } from "./typed-line";

/** What people read of a step in each language. The editor adds more to its texts. */
export const stepTexts = ({ text }: Pick<StepInput, "text">) =>
	Object.values(text ?? {}).map((state) =>
		richTextToPlain(JSON.stringify(state)),
	);

interface AssignedLine extends Pick<LineInput, "id" | "amount"> {
	measures?: Measure[];
}

/** What a step takes of a line. Empty for whatever the other steps leave. */
export function suggestedAmount(
	{ amount, share }: Omit<SuggestedUse, "lineId">,
	{ amount: total, measures = [] }: Omit<AssignedLine, "id">,
): AmountInput {
	const rest = { value: "", unit: total.unit };
	const value = numberInput.safeParse(total.value).data;
	if (share && value) {
		return { ...rest, value: String(round(value * share, 3)) };
	}
	if (!amount) return rest;
	const isCounted =
		total.unit === "piece" || pickedMeasure(total.unit) !== undefined;
	// "2 eggs" says nothing about a line with 120 g of them.
	if (!amount.unit && !amount.measure && !isCounted) return rest;
	const taken = typedUseAmount({ amount }, { amount: total }, measures);
	return isEqual(taken, { ...total, value: String(value) }) ? rest : taken;
}

/** What was added to the steps at once, to take it out and put it back. */
export type AssignedUses = {
	stepId: string;
	use: NonNullable<StepInput["uses"]>[number];
}[];

const usedLines = (steps: StepInput[]) =>
	new Set(steps.flatMap(({ uses = [] }) => uses.map(({ lineId }) => lineId)));

/** Only for lines that no step uses yet, so that nothing that someone assigned changes. */
export function addUses(
	steps: StepInput[],
	assigned: AssignedUses,
	lines: Pick<LineInput, "id">[],
) {
	const used = usedLines(steps);
	const free = new Set(lines.flatMap(({ id }) => (used.has(id) ? [] : [id])));
	return steps.map((step) => {
		const added = assigned.flatMap(({ stepId, use }) =>
			stepId === step.id && free.has(use.lineId) ? [use] : [],
		);
		return added.length
			? { ...step, uses: [...(step.uses ?? []), ...added] }
			: step;
	});
}

/** Takes assigned uses out again, as they are by now. Everything else stays. */
export function takeUses(steps: StepInput[], assigned: AssignedUses) {
	const ids = new Set(assigned.map(({ use }) => use.id));
	const taken: AssignedUses = steps.flatMap(({ id: stepId, uses = [] }) =>
		uses.filter(({ id }) => ids.has(id)).map((use) => ({ stepId, use })),
	);
	return {
		steps: steps.map((step) => ({
			...step,
			uses: step.uses?.filter(({ id }) => !ids.has(id)),
		})),
		taken,
	};
}

/** Suggestions for the lines that are left. There's one list per step, whoever made it. */
export function assignUses(
	steps: StepInput[],
	suggested: SuggestedUse[][],
	lines: AssignedLine[],
) {
	const used = usedLines(steps);
	const added: AssignedUses = steps.flatMap(({ id: stepId }, index) =>
		(suggested[index] ?? []).flatMap(({ lineId, ...use }) => {
			const line = lines.find(({ id }) => id === lineId);
			if (!line || used.has(lineId)) return [];
			const amount = suggestedAmount(use, line);
			return [
				{ stepId, use: { id: generateId(), lineId, note: undefined, amount } },
			];
		}),
	);
	return { steps: addUses(steps, added, lines), added };
}
