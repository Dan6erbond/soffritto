import type { ComponentProps } from "react";
import { EntityField } from "#/components/entities/entity-field";

/** Picks an ingredient of the workspace. The field holds its id. */
export function IngredientField(
	props: Omit<ComponentProps<typeof EntityField>, "kind">,
) {
	return <EntityField kind="ingredient" {...props} />;
}
