import { isEqual, uniq } from "es-toolkit";
import { foldText } from "#/lib/fold-text";

const keyOf = (details: string[]) =>
	uniq(details.map((detail) => foldText(detail.trim()))).sort();

/** Whether two cards for the same thing are one: "UHT" and "uht", in any order. */
export const hasSameDetails = (some: string[], others: string[]) =>
	isEqual(keyOf(some), keyOf(others));
