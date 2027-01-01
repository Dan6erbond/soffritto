import { z } from "zod";
import type { Localized } from "./common/localized";

/** The kinds of records that badges show, that text can mention and that forms can pick. */
export const entityKindSchema = z.enum(["recipe", "ingredient"]);
export type EntityKind = z.infer<typeof entityKindSchema>;

/** Which record someone means. */
export interface EntityRef {
	kind: EntityKind;
	id: string;
}

/** What every kind has in common. */
export type Entity = {
	_id: string;
	name: Localized<string>;
};
