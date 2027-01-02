import type { ComponentType, ReactNode } from "react";
import type { Amount } from "#/lib/schemas/common/amount";
import type { Localized } from "#/lib/schemas/common/localized";

/** The two versions that are compared. The first one of a record has none before it. */
export interface Compared<Shown> {
	before: Shown;
	after: Shown;
}

/** Shows one entry of a list, with what the version around it knows about it. */
export type ItemComponent<Item, Shown> = ComponentType<{
	value: Item;
	version: Shown;
	/** Above what changed in the entry, so it only has to say which one it is. */
	isHeading?: boolean;
}>;

type Comparison<Value, Shown> =
	/** Shows words that came and went. */
	| (Value extends Localized<string> ? { as: "text" | "richText" } : never)
	| (Value extends Amount ? { as: "amount" } : never)
	/** For values that a few words say, such as "20 min". */
	| { as: "value"; format: (value: Value) => ReactNode }
	/** Entries are the same one if they have the same `id`, wherever they are. */
	| (Value extends (infer Item extends { id: string })[]
			? {
					as: "list";
					item: ItemComponent<Item, Shown>;
					/** What to compare within an entry. Otherwise it's shown before and after. */
					fields?: Changes<Item, Shown>;
				}
			: never)
	| {
			component: ComponentType<{
				before: Value | undefined;
				after: Value | undefined;
				versions: Compared<Shown>;
			}>;
			/** For values that can differ without a difference for people. */
			isEqual?: (
				before: Value | undefined,
				after: Value | undefined,
			) => boolean;
	  };

export type FieldChange<Value, Shown> = {
	label: () => string;
} & Comparison<Value, Shown>;

/**
 * How to show what changed in each field of a stored record. `Shown` is the record as its
 * page gets it. A new field is a type error until it's here, or left out with "ignore".
 */
export type Changes<Stored, Shown> = {
	[Field in keyof Stored]-?:
		| FieldChange<NonNullable<Stored[Field]>, Shown>
		| "ignore";
};
