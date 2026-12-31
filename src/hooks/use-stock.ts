import { convexQuery } from "@convex-dev/react-query";
import { useSuspenseQuery } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";
import type { MemberWorkspace } from "#/lib/schemas/workspace";
import { api } from "#convex/api";
import { useWorkspace } from "./use-workspace";

type Workspace = Pick<MemberWorkspace, "_id">;

export const placesQuery = ({ _id }: Workspace) =>
	convexQuery(api.stock.listPlaces, { workspaceId: _id });

export const usePlaces = () =>
	useSuspenseQuery(placesQuery(useWorkspace())).data;

export const stockItemQuery = ({ _id }: Workspace, id: string) =>
	convexQuery(api.stock.get, { workspaceId: _id, id });

/** A pack of the open workspace, live. The route has loaded it already. */
export function useStockItem(id: string) {
	const { data } = useSuspenseQuery(stockItemQuery(useWorkspace(), id));
	if (!data) throw notFound();
	return data;
}
