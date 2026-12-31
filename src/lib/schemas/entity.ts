import { z } from "zod";
import type { Localized } from "./common/localized";

/** The kinds of records that badges show, that text can mention and that forms can pick. */
export const entityKindSchema = z.enum(["ingredient"]);
export type EntityKind = z.infer<typeof entityKindSchema>;

/** What every kind has in common. */
export type Entity = {
	_id: string;
	name: Localized<string>;
};
