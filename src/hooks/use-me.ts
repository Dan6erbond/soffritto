import { convexQuery } from "@convex-dev/react-query";
import { useSuspenseQuery } from "@tanstack/react-query";
import { api } from "../../convex/_generated/api";

export const meQuery = convexQuery(api.users.me, {});

/** The signed-in user. The `/$workspace` route has loaded them already. */
export function useMe() {
	return useSuspenseQuery(meQuery).data;
}
