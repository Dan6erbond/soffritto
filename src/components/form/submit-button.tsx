import { useHydrated } from "@tanstack/react-router";
import type { ComponentProps } from "react";
import { Button } from "#/components/ui/button";
import { useFormContext } from "./form-context";

export function SubmitButton(props: ComponentProps<typeof Button>) {
	const form = useFormContext();
	const hydrated = useHydrated();
	return (
		<form.Subscribe selector={(state) => state.isSubmitting}>
			{(isSubmitting) => (
				<Button
					{...props}
					type="submit"
					disabled={!hydrated || isSubmitting || props.disabled}
				/>
			)}
		</form.Subscribe>
	);
}
