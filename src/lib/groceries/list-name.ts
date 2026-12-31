import type { ListedGroceryList } from "#/lib/schemas/grocery";
import { m } from "#/paraglide/messages";

/** The first list has no name until someone gives it one. */
export const groceryListName = ({ name }: Pick<ListedGroceryList, "name">) =>
	name ?? m.groceries_title();
