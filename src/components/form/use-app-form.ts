import { createFormHook } from "@tanstack/react-form";
import { fieldContext, formContext } from "./form-context";
import { LocalizedField } from "./localized-field";
import { RichTextField } from "./rich-text-field";
import { SubmitButton } from "./submit-button";
import { TagsField } from "./tags-field";
import { TextField } from "./text-field";

export const { useAppForm, withForm, withFieldGroup } = createFormHook({
	fieldContext,
	formContext,
	fieldComponents: { LocalizedField, RichTextField, TagsField, TextField },
	formComponents: { SubmitButton },
});
