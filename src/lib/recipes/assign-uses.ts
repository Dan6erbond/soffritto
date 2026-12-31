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
	{ amount, isHalf }: Omit<SuggestedUse, "lineId">,
	{ amount: total, measures = [] }: Omit<AssignedLine, "id">,
): AmountInput {
	const rest = { value: "", unit: total.unit };
	const value = numberInput.safeParse(total.value).data;
	if (isHalf && value) return { ...rest, value: String(round(value / 2, 3)) };
	if (!amount) return rest;
	const isCounted =
		total.unit === "piece" || pickedMeasure(total.unit) !== undefined;
	// "2 eggs" says nothing about a line with 120 g of them.
	if (!amount.unit && !amount.measure && !isCounted) return rest;
	const taken = typedUseAmount({ amount }, { amount: total }, measures);
	return isEqual(taken, { ...total, value: String(value) }) ? rest : taken;
}

/**
 * Adds suggested uses to the steps, for the lines that no step uses yet, so that nothing
 * that someone assigned changes. `suggested` has one list for each step, whoever made it.
 */
export function assignUses(
	steps: StepInput[],
	suggested: SuggestedUse[][],
	lines: AssignedLine[],
) {
	const used = new Set(
		steps.flatMap(({ uses = [] }) => uses.map(({ lineId }) => lineId)),
	);
	const added = suggested.map((uses) =>
		uses.flatMap(({ lineId, ...use }) => {
			const line = lines.find(({ id }) => id === lineId);
			if (!line || used.has(lineId)) return [];
			const amount = suggestedAmount(use, line);
			return [{ id: generateId(), lineId, note: undefined, amount }];
		}),
	);
	return {
		steps: steps.map((step, index) =>
			added[index]?.length
				? { ...step, uses: [...(step.uses ?? []), ...added[index]] }
				: step,
		),
		added: added.flat(),
	};
}
