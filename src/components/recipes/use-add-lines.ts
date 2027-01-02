import { useFormLanguage } from "#/components/form/form-language";
import { useItemMatches } from "#/hooks/use-item-matches";
import { generateId } from "#/lib/id";
import { readLine } from "#/lib/recipes/read-line";
import { typedLine } from "#/lib/recipes/typed-line";
import type { LineInput } from "#/lib/schemas/recipe-form";
import { getLocale } from "#/paraglide/runtime";
import { useRecipeParts } from "./recipe-parts";

/** Turns typed texts into lines of the form, and returns the ids of those. */
export function useAddLines(
	setLines: (change: (lines: LineInput[]) => LineInput[]) => void,
) {
	const language = useFormLanguage()?.language ?? getLocale();
	const findItems = useItemMatches(useRecipeParts().recipeId);

	return (texts: string[]) => {
		const read = texts.map((text) => ({
			id: generateId(),
			line: readLine(text),
		}));
		const added = read.map(({ id, line }) => typedLine(line, { id, language }));

		async function findKnown() {
			const matches = await findItems(
				read.flatMap(({ line: { name, split } }) =>
					split ? [name, split.name] : [name],
				),
			);
			setLines((lines) =>
				lines.map((current) => {
					// Not there if someone has changed the line in the meantime.
					const index = added.indexOf(current);
					if (index === -1) return current;
					const { id, line } = read[index];
					return typedLine(line, {
						id,
						language,
						matches: {
							whole: matches.get(line.name),
							split: line.split && matches.get(line.split.name),
						},
					});
				}),
			);
		}

		// At once, so that nobody has to wait before typing the next one.
		setLines((lines) => [...lines, ...added]);
		void findKnown();
		return read.map(({ id }) => id);
	};
}
