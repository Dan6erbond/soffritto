/** The options of a `Select`, in the order of `choices`, such as the `options` of the schema. Call it while rendering. */
export function choiceItems<Key extends string>(
	choices: readonly Key[],
	labels: Record<Key, () => string>,
) {
	return choices.map((value) => ({ value, label: labels[value]() }));
}
