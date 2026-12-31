import { z } from "zod";
import { parseNumber } from "#/lib/amounts";
import { validationKey } from "./validation";

/** For the schema of a form only: a number that someone types into a text field, or nothing. */
export const numberInput = z.codec(
	z.string(),
	z.number(validationKey("number_invalid")).optional(),
	{
		decode: (text) => (text.trim() ? parseNumber(text) : undefined),
		encode: (number) => (number === undefined ? "" : String(number)),
	},
);
