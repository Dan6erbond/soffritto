import { formatQuantity } from "format-quantity";
import { numericQuantity } from "numeric-quantity";

/** As in "1,500" and "12,000,000", but not "0,125". */
const thousands = /^[1-9]\d{0,2}(,\d{3})+(\.\d*)?$/;

export const usesDecimalComma = (number: string) =>
	number.includes(",") && !thousands.test(number);

/**
 * Reads a number the way people write it: "1.5", "1,5", "1 1/2" or "1½". Works the same
 * in every language, because many write in another way than their app's language does.
 * Returns `NaN` if it isn't one.
 */
export function parseNumber(text: string) {
	const written = text.trim();
	return numericQuantity(written, {
		decimalSeparator: usesDecimalComma(written) ? "," : ".",
	});
}

/**
 * A number the way recipes write it, such as "1½". Undefined if it isn't close to a
 * common fraction, or too close to 0.
 */
export function formatFraction(value: number) {
	const text = formatQuantity(value, { vulgarFractions: true });
	return text && !text.includes(".") ? text : undefined;
}
