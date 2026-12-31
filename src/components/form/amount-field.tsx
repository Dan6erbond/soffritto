import type { z } from "zod";
import { parseNumber } from "#/lib/amounts";
import type { amountInput } from "#/lib/schemas/common/amount";
import { m } from "#/paraglide/messages";
import type { UnitFieldProps } from "./unit-field";
import { withFieldGroup } from "./use-app-form";

/** What `amountInput` needs in a new form. */
export const emptyAmount: z.input<typeof amountInput> = {
	value: "",
	unit: "g",
};

/** A number and its unit, for a field of the form whose schema is `amountInput`. */
export const AmountField = withFieldGroup({
	defaultValues: emptyAmount,
	props: { label: "" } as { label: string } & Pick<
		UnitFieldProps,
		"measures" | "except"
	>,
	render: ({ group, label, ...units }) => (
		<div className="grid grid-cols-2 items-start gap-2">
			<group.AppField name="value">
				{(field) => (
					<field.TextField
						inputMode="decimal"
						autoComplete="off"
						label={label}
					/>
				)}
			</group.AppField>
			{/* The values are missing for a moment when the amount is removed from a list. */}
			<group.Subscribe
				selector={(state) =>
					(state.values as typeof state.values | undefined)?.value
				}
			>
				{(value) => (
					<group.AppField name="unit">
						{(field) => (
							<field.UnitField
								label={m.amount_unit()}
								count={parseNumber(value ?? "") || 1}
								{...units}
							/>
						)}
					</group.AppField>
				)}
			</group.Subscribe>
		</div>
	),
});
