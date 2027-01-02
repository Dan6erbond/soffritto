import { foldText } from "#/lib/fold-text";

/**
 * Gives every value its record: the one that has its name already, or a new one. Names
 * that differ only in case or accents are the same.
 */
export async function findOrCreateByName<Value, Id>(
	values: Value[],
	{
		nameOf,
		find,
		create,
	}: {
		nameOf: (value: Value) => string;
		find: (name: string) => Promise<Id | undefined>;
		create: (value: Value) => Promise<Id>;
	},
) {
	const known = new Map<string, Id>();
	const ids: Id[] = [];
	// One after the other, so that the same new name twice becomes one record.
	for (const value of values) {
		const name = nameOf(value).trim();
		const key = foldText(name);
		const id = known.get(key) ?? (await find(name)) ?? (await create(value));
		known.set(key, id);
		ids.push(id);
	}
	return ids;
}
