import { createFormHook } from "@tanstack/react-form";
import { IngredientField } from "#/components/ingredients/ingredient-field";
import { ChoiceField } from "./choice-field";
import { ChoicesField } from "./choices-field";
import { fieldContext, formContext } from "./form-context";
import { LocalizedField } from "./localized-field";
import { PhotoField } from "./photo-field";
import { RichTextField } from "./rich-text-field";
import { SubmitButton } from "./submit-button";
import { TagsField } from "./tags-field";
import { TextField } from "./text-field";
import { UnitField } from "./unit-field";

export const { useAppForm, withForm, withFieldGroup } = createFormHook({
	fieldContext,
	formContext,
	fieldComponents: {
		ChoiceField,
		ChoicesField,
		IngredientField,
		LocalizedField,
		PhotoField,
		RichTextField,
		TagsField,
		TextField,
		UnitField,
	},
	formComponents: { SubmitButton },
});
