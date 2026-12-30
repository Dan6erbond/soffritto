import type { ListedMember } from "./schemas/workspace";

/**
 * A workspace always keeps an owner, so this one can't leave or become a member.
 * Convex enforces it, and the interface explains it.
 */
export function isLastOwner(
	members: Pick<ListedMember, "_id" | "role">[],
	{ _id }: Pick<ListedMember, "_id">,
) {
	const owners = members.filter(({ role }) => role === "owner");
	return owners.length === 1 && owners[0]?._id === _id;
}
