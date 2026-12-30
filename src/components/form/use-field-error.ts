import { useFieldContext } from "./form-context";
import { validationText } from "./validation-text";

/** The field's mistake, once the person has left the field or tried to submit. */
export function useFieldError() {
	const { form, state } = useFieldContext();
	const { isBlurred, errors } = state.meta;
	const message: string | undefined = errors[0]?.message;
	return message && (isBlurred || form.state.submissionAttempts > 0)
		? validationText(message)
		: undefined;
}
