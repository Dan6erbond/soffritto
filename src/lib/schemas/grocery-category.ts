import { z } from "zod";
import { foodCategorySchema } from "./food";

/** The aisles of a shop: those of food, and then the others. */
export const groceryCategorySchema = z.enum([
	...foodCategorySchema.options,
	"cleaning",
	"personal_care",
	"household",
	"pets",
]);
export type GroceryCategory = z.infer<typeof groceryCategorySchema>;
