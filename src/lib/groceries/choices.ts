import { isEqual, partition, sortBy } from "es-toolkit";
import { foldText } from "#/lib/fold-text";
import type {
	FoundGroceries,
	PickedGrocery,
	ShownGrocery,
} from "#/lib/schemas/grocery";
import { hasSameDetails } from "./details";
import type { ReadGrocery, Specification } from "./typed";

type NameOf = (thing: Pick<PickedGrocery, "name">) => string;

/** Something to tap: a card that the list has or had, or a thing that gets a new one. */
export interface GroceryChoice {
	thing: PickedGrocery;
	card?: ShownGrocery;
	/** What a new card says. */
	wanted: Specification;
}

/** 0 for the same name, 1 for one that starts like it, 2 for any other. */
function rankOf(name: string, wanted: string) {
	const [folded, start] = [foldText(name), foldText(wanted)];
	return folded === start ? 0 : folded.startsWith(start) ? 1 : 2;
}

const byRank = <Thing extends Pick<PickedGrocery, "name">>(
	things: Thing[],
	wanted: string,
	nameOf: NameOf,
) => sortBy(things, [(thing) => rankOf(nameOf(thing), wanted)]);

/** What Enter takes for a name that someone typed. Undefined if it means something new. */
export function bestThing<Thing extends Pick<PickedGrocery, "name">>(
	things: Thing[],
	wanted: string,
	nameOf: NameOf,
	{ onlyExact = false } = {},
) {
	const [best] = byRank(things, wanted, nameOf);
	if (!best) return undefined;
	return rankOf(nameOf(best), wanted) <= (onlyExact ? 0 : 1) ? best : undefined;
}

/**
 * What to offer for what someone types. A thing comes with every card that the list had
 * for it, such as milk "jug" and milk "UHT", and without details or with those typed.
 */
export function choicesFor(
	{ name, specifyFor }: ReadGrocery,
	{ things, cards }: FoundGroceries,
	nameOf: NameOf,
): GroceryChoice[] {
	return byRank(things, name, nameOf).flatMap((thing) => {
		const wanted = specifyFor(thing);
		// What Enter would add comes first.
		const [same, others] = partition(
			cards.filter(({ item }) => isEqual(item, thing.item)),
			({ details }) => hasSameDetails(details, wanted.details),
		);
		const own = [...same, ...others];
		const isThere = !wanted.amount && same.length > 0;
		return [
			...(isThere ? [] : [{ thing, wanted }]),
			...own.map((card) => ({ thing: card, card, wanted })),
		];
	});
}
