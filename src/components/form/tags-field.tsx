import {
	TagsInput,
	TagsInputInput,
	TagsInputItem,
	TagsInputList,
} from "#/components/ui/tags-input";
import { m } from "#/paraglide/messages";
import { useFieldContext } from "./form-context";
import { FormField, type FormFieldProps } from "./form-field";

/** A list of short texts, such as other names. Enter or a comma adds one. */
export function TagsField({
	description = m.tags_hint(),
	...props
}: FormFieldProps) {
	const field = useFieldContext<string[] | undefined>();
	const tags = field.state.value ?? [];

	return (
		<FormField description={description} {...props}>
			{(control) => (
				<TagsInput
					className="w-full"
					value={tags}
					onValueChange={field.handleChange}
					onValidate={(tag) => tag !== ""}
					addOnPaste
					blurBehavior="add"
				>
					<TagsInputList>
						{tags.map((tag) => (
							<TagsInputItem key={tag} value={tag}>
								{tag}
							</TagsInputItem>
						))}
						<TagsInputInput {...control} onBlur={field.handleBlur} />
					</TagsInputList>
				</TagsInput>
			)}
		</FormField>
	);
}
