import type { AnyFormApi } from "@tanstack/react-form";
import type { ComponentType, PropsWithChildren } from "react";
import { FieldGroup } from "#/components/ui/field";

type FormRootProps = PropsWithChildren<{
	form: Pick<AnyFormApi, "handleSubmit" | "state"> & {
		AppForm: ComponentType<PropsWithChildren>;
	};
}>;

/** An input with a mistake, or the first input of a group that has one as a whole. */
const firstMistake =
	'[aria-invalid="true"], fieldset[data-invalid="true"] :is(input, [contenteditable="true"])';

/** The `<form>` of every form. After a submit with mistakes, it moves to the first one. */
export function FormRoot({ form, children }: FormRootProps) {
	async function submit(element: HTMLFormElement) {
		try {
			await form.handleSubmit();
		} catch (error) {
			// `useSave` has told the person already, and the form keeps what they typed.
			console.error(error);
		}
		if (!form.state.isValid) {
			element.querySelector<HTMLElement>(firstMistake)?.focus();
		}
	}

	return (
		<form
			// Keeps what was typed out of the address if someone submits before React runs.
			method="post"
			noValidate
			onSubmit={(event) => {
				event.preventDefault();
				// A field can open a drawer with a form of its own. React hands its events on.
				event.stopPropagation();
				void submit(event.currentTarget);
			}}
		>
			<form.AppForm>
				<FieldGroup>{children}</FieldGroup>
			</form.AppForm>
		</form>
	);
}
