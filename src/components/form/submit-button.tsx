import { useHydrated } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Button } from "#/components/ui/button";
import { useFormContext } from "./form-context";

export function SubmitButton({ children }: { children: ReactNode }) {
	const form = useFormContext();
	const hydrated = useHydrated();
	return (
		<form.Subscribe selector={(state) => state.isSubmitting}>
			{(isSubmitting) => (
				<Button type="submit" disabled={!hydrated || isSubmitting}>
					{children}
				</Button>
			)}
		</form.Subscribe>
	);
}
