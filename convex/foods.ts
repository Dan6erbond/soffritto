import { foodList } from "#/lib/lists/foods";
import { listArgsOf, pageOf } from "#/lib/lists/query";
import { idField } from "#/lib/schemas/common/id";
import { languageSchema } from "#/lib/schemas/common/localized";
import { foodDetailsSchema, listedFoodSchema } from "#/lib/schemas/food-data";
import { getFood, listFoods } from "./lib/foods";
import { adminQuery } from "./lib/functions";

export const list = adminQuery({
	args: listArgsOf(foodList).extend({ language: languageSchema }),
	returns: pageOf(listedFoodSchema),
	handler: (ctx, args) => listFoods(ctx, args),
});

export const get = adminQuery({
	args: { foodId: idField("foods") },
	returns: foodDetailsSchema.nullable(),
	handler: (ctx, { foodId }) => getFood(ctx, foodId),
});
