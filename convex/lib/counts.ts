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

/** Counts and adds up the stars of a recipe. The key says whether a comment has any. */
export const starCount = new TableAggregate<{
	Namespace: Id<"recipes">;
	Key: boolean;
	DataModel: DataModel;
	TableName: "comments";
}>(components.aggregate, {
	name: "stars",
	namespace: ({ recipeId }) => recipeId,
	sortKey: ({ stars }) => stars !== undefined,
	sumValue: ({ stars = 0 }) => stars,
});

/** Counts the answers to a comment. What isn't an answer counts for its recipe. */
export const answerCount = new TableAggregate<{
	Namespace: Id<"comments"> | Id<"recipes">;
	Key: null;
	DataModel: DataModel;
	TableName: "comments";
}>(components.aggregate, {
	name: "answers",
	namespace: ({ parentId, recipeId }) => parentId ?? recipeId,
	sortKey: () => null,
});
