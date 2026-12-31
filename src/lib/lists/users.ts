import type { ListedUser } from "#/lib/schemas/user";
import { createListConfig } from "./list-config";

/** Everyone on the instance, for its admins. */
export const userList = createListConfig<ListedUser>()({
	columns: {
		joinedAt: {},
		username: { variant: "text" },
		email: { variant: "text" },
		role: { variant: "select", enableSorting: false },
		isSuspended: { variant: "boolean", enableSorting: false },
	},
	defaultSorting: [{ id: "joinedAt", desc: true }],
	searchable: true,
});
