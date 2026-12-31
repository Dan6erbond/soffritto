import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "#/components/ui/select";
import { useLocalized } from "#/hooks/use-localized";
import {
	measureChoice,
	NEW_MEASURE,
	unitSchema,
} from "#/lib/schemas/common/amount";
import type { Localized } from "#/lib/schemas/common/localized";
import { unitLabels } from "#/lib/unit-labels";
import { PIECE } from "#/lib/units";
import { useFieldContext } from "./form-context";
import { FormField, type FormFieldProps } from "./form-field";

export interface UnitFieldProps extends FormFieldProps {
	/** The food's own measures, if the food is known. */
	measures?: { id: string; name?: Localized<string> }[];
	/** The measure that is being defined, which can't be counted in itself. */
	except?: string;
	/** Offers `NEW_MEASURE` under this name. */
	newMeasure?: string;
	/** Picks between "cup" and "cups". */
	count: number;
}

/** The common units, and the measures of the food after them. */
export function UnitField({
	measures = [],
	except,
	newMeasure,
	count,
	...props
}: UnitFieldProps) {
	const field = useFieldContext<string>();
	const localize = useLocalized();
	const units = unitSchema.options
		.filter((unit) => unit !== except)
		.map((unit) => ({
			value: unit as string,
			label: unitLabels[unit]({ count }),
			lang: undefined as string | undefined,
		}));
	const own = measures
		// The common unit `piece` stands for this one.
		.filter(({ id }) => id !== except && id !== PIECE)
		.flatMap(({ id, name }) => {
			const text = localize(name);
			return text?.value
				? [
						{
							value: measureChoice(id),
							label: text.value,
							lang: text.language as string,
						},
					]
				: [];
		});
	const created = newMeasure
		? [
				{
					value: measureChoice(NEW_MEASURE),
					label: newMeasure,
					lang: undefined,
				},
			]
		: [];
	const items = [...own, ...units, ...created];
	// Missing if the measure was removed. The field says so when it's saved.
	const picked = items.find(({ value }) => value === field.state.value);

	return (
		<FormField {...props}>
			{(control) => (
				<Select
					items={items}
					value={picked?.value ?? null}
					onValueChange={(next) => next && field.handleChange(next)}
				>
					<SelectTrigger {...control} onBlur={field.handleBlur}>
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						{items.map(({ value, label, lang }) => (
							<SelectItem key={value} value={value} lang={lang}>
								{label}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
			)}
		</FormField>
	);
}
