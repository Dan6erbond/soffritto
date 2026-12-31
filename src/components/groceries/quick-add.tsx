import { Plus } from "lucide-react";
import { z } from "zod";
import { FormRoot } from "#/components/form/form-root";
import { parsedSubmit } from "#/components/form/submit";
import { useAppForm } from "#/components/form/use-app-form";
import { useGroceryActions } from "#/hooks/use-groceries";
import type { ListedGroceryList } from "#/lib/schemas/grocery";
import { shortText } from "#/lib/schemas/recipe";
import { m } from "#/paraglide/messages";

const quickAddSchema = z.object({ name: shortText });

/** Adds something by its name, one after the other. */
export function QuickAdd({ list }: { list: ListedGroceryList }) {
	const { addNamed } = useGroceryActions();
	const form = useAppForm({
		defaultValues: { name: "" },
		validators: { onSubmit: quickAddSchema },
		onSubmit: parsedSubmit(quickAddSchema, async ({ name }) => {
			await addNamed(name, list._id);
			form.reset();
		}),
	});

	return (
		<FormRoot form={form}>
			<div className="flex items-end gap-2">
				<form.AppField name="name">
					{(field) => (
						<field.TextField
							label={m.groceries_quick_add()}
							autoComplete="off"
							enterKeyHint="done"
						/>
					)}
				</form.AppField>
				<form.SubmitButton>
					<Plus />
					{m.groceries_add()}
				</form.SubmitButton>
			</div>
		</FormRoot>
	);
}
