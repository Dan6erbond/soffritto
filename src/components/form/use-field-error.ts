import { useStore } from "@tanstack/react-form";
import { useFieldContext } from "./form-context";
import { validationText } from "./validation-text";

/** The field's mistake, once the person has left the field or tried to submit. */
export function useFieldError() {
	const { form, state } = useFieldContext();
	const hasSubmitted = useStore(
		form.store,
		({ submissionAttempts }) => submissionAttempts > 0,
	);
	const { isBlurred, errors } = state.meta;
	const message: string | undefined = errors[0]?.message;
	return message && (isBlurred || hasSubmitted)
		? validationText(message)
		: undefined;
}
