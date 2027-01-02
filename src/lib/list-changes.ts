import { diffArrays } from "diff";
import { isEqual, keyBy } from "es-toolkit";

type Change<Item> =
	| { kind: "added"; after: Item }
	| { kind: "removed"; before: Item }
	| { kind: "moved" | "edited"; before: Item; after: Item };

/**
 * What happened to the entries of a list, in their new order. Entries that only made room
 * for others didn't move, and one that was moved and edited is edited.
 */
export function listChanges<Item extends { id: string }>(
	before: Item[],
	after: Item[],
): Change<Item>[] {
	const [then, now] = [before, after].map((items) =>
		keyBy(items, ({ id }) => id),
	);
	const idsOf = (items: Item[]) => items.map(({ id }) => id);
	return diffArrays(idsOf(before), idsOf(after)).flatMap((part) =>
		part.value.flatMap((id): Change<Item>[] => {
			if (part.removed) {
				return id in now ? [] : [{ kind: "removed", before: then[id] }];
			}
			const sides = { before: then[id], after: now[id] };
			if (!sides.before) return [{ kind: "added", after: sides.after }];
			if (!isEqual(sides.before, sides.after)) {
				return [{ kind: "edited", ...sides }];
			}
			return part.added ? [{ kind: "moved", ...sides }] : [];
		}),
	);
}
