import { numericQuantity } from "numeric-quantity";

/** As in "1,500" and "12,000,000", but not "0,125". */
const thousands = /^[1-9]\d{0,2}(,\d{3})+(\.\d*)?$/;

/**
 * Reads a number the way people write it: "1.5", "1,5", "1 1/2" or "1½". Works the same
 * in every language, because many write in another way than their app's language does.
 * Returns `NaN` if it isn't one.
 */
export function parseNumber(text: string) {
	const written = text.trim();
	return numericQuantity(written, {
		decimalSeparator:
			written.includes(",") && !thousands.test(written) ? "," : ".",
	});
}
