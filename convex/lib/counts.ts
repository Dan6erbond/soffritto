import { TableAggregate } from "@convex-dev/aggregate";
import { components } from "../_generated/api";
import type { DataModel, Id } from "../_generated/dataModel";
import type { QueryCtx } from "../_generated/server";

/** For functions that read a count, which is kept by a trigger. */
export type Counter = Pick<QueryCtx, "runQuery" | "meta">;

export const foodCount = new TableAggregate<{
	Key: null;
	DataModel: DataModel;
	TableName: "foods";
}>(components.aggregate, { name: "foods", sortKey: () => null });

/** Sums up how many foods the ingredients of a workspace are linked to. */
export const linkedFoodCount = new TableAggregate<{
	Namespace: Id<"workspaces">;
	Key: null;
	DataModel: DataModel;
	TableName: "ingredients";
}>(components.aggregate, {
	name: "linkedFoods",
	namespace: (ingredient) => ingredient.workspaceId,
	sortKey: () => null,
	sumValue: (ingredient) => Object.keys(ingredient.foodIds ?? {}).length,
});
