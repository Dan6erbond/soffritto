import { z } from "zod";
import { idField } from "./id";

/** What everything that people buy says about buying it. */
export const shoppingFieldsSchema = z.object({
	/** Usually at home, such as salt. */
	isStaple: z.boolean().optional(),
	/** The list it normally goes on. Missing, or archived by now, means the first list. */
	usualListId: idField("groceryLists").optional(),
});
