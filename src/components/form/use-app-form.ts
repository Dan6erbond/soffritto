import { createFormHook } from "@tanstack/react-form";
import { IngredientField } from "#/components/ingredients/ingredient-field";
import { TagNamesField } from "#/components/tags/tag-names-field";
import { ChoiceField } from "./choice-field";
import { ChoicesField } from "./choices-field";
import { FilesField } from "./files-field";
import { fieldContext, formContext } from "./form-context";
import { LocalizedField } from "./localized-field";
import { PhotoField } from "./photo-field";
import { RichTextField } from "./rich-text-field";
import { SortedListField } from "./sorted-list-field";
import { SubmitButton } from "./submit-button";
import { SwitchField } from "./switch-field";
import { TagsField } from "./tags-field";
import { TextField } from "./text-field";
import { UnitField } from "./unit-field";
import { UnsavedChangesBar } from "./unsaved-changes-bar";

export const { useAppForm, withForm, withFieldGroup } = createFormHook({
	fieldContext,
	formContext,
	fieldComponents: {
		ChoiceField,
		ChoicesField,
		FilesField,
		IngredientField,
		LocalizedField,
		PhotoField,
		RichTextField,
		SortedListField,
		SwitchField,
		TagNamesField,
		TagsField,
		TextField,
		UnitField,
	},
	formComponents: { SubmitButton, UnsavedChangesBar },
});
