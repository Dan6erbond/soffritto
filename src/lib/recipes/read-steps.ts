const number = /^\s*(?:(?:step|schritt)\s*)?\d+\s*[.):]\s+/i;
const onlyNumber = /^\s*(?:step|schritt)?\s*\d+\s*[.):]?\s*$/i;

/**
 * The steps in a pasted text: its paragraphs, or its lines if no line is empty. Without
 * the numbers in front of them, because the recipe counts by itself.
 */
export function readSteps(text: string) {
	const separator = /\n\s*\n/.test(text.trim()) ? /\n\s*\n/ : /\n/;
	return text
		.replaceAll("\r\n", "\n")
		.split(separator)
		.map((paragraph) =>
			paragraph
				.split("\n")
				.filter((line) => line.trim() && !onlyNumber.test(line))
				.join("\n")
				.replace(number, "")
				.trim(),
		)
		.filter(Boolean);
}
