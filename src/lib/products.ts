import type { ShownProduct } from "./schemas/product";

type Named = Pick<ShownProduct, "name" | "brand">;

/** What people find a product by, which also tells two products apart. */
export const productSearchText = ({ name, brand }: Named) =>
	[name, brand].filter(Boolean).join(" ");
