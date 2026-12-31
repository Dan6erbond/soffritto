import { Plus, X } from "lucide-react";
import { AmountField, emptyAmount } from "#/components/form/amount-field";
import { withFieldGroup } from "#/components/form/use-app-form";
import { IconTooltip } from "#/components/icon-tooltip";
import { Button } from "#/components/ui/button";
import { FieldDescription, FieldLegend, FieldSet } from "#/components/ui/field";
import { generateId } from "#/lib/id";
import type { MeasureInput } from "#/lib/schemas/food";
import { PIECE, pieceName } from "#/lib/units";
import { m } from "#/paraglide/messages";

/** What one clove, one bunch or one piece of a food is. */
export const MeasureFields = withFieldGroup({
	defaultValues: {} as { measures?: MeasureInput[] },
	render: ({ group }) => (
		<FieldSet>
			<FieldLegend variant="label">{m.food_measures()}</FieldLegend>
			<FieldDescription>{m.food_measures_hint()}</FieldDescription>
			{/* Without `mode="array"`, which would keep showing the old names as units. */}
			<group.AppField name="measures">
				{(field) => {
					const measures = field.state.value ?? [];
					// The list is missing until it has something in it.
					const add = (measure: Pick<MeasureInput, "id" | "name">) =>
						field.handleChange((current) => [
							...(current ?? []),
							{ ...measure, amount: emptyAmount },
						]);
					return (
						<>
							{measures.map(({ id }, index) => {
								const path = `measures[${index}].amount` as const;
								return (
									<div
										key={id}
										className="relative flex flex-col gap-4 rounded-lg border p-3"
									>
										<group.AppField name={`measures[${index}].name`}>
											{(name) => (
												<name.LocalizedField label={m.food_measure_name()}>
													{(input) => (
														<name.TextField {...input} autoComplete="off" />
													)}
												</name.LocalizedField>
											)}
										</group.AppField>
										<AmountField
											// A field group keeps its first path, also when the list moves up.
											key={path}
											form={group}
											fields={path}
											label={m.food_measure_amount()}
											measures={measures}
											except={id}
										/>
										<IconTooltip label={m.food_measure_remove()}>
											<Button
												variant="ghost"
												size="icon-sm"
												className="absolute top-1 right-1"
												onClick={() => field.removeValue(index)}
											>
												<X />
											</Button>
										</IconTooltip>
									</div>
								);
							})}
							<div className="flex flex-wrap gap-2">
								<Button
									variant="outline"
									size="sm"
									onClick={() => add({ id: generateId(), name: undefined })}
								>
									<Plus />
									{m.food_measure_add()}
								</Button>
								{!measures.some(({ id }) => id === PIECE) && (
									<Button
										variant="outline"
										size="sm"
										onClick={() => add({ id: PIECE, name: pieceName })}
									>
										<Plus />
										{m.food_measure_add_piece()}
									</Button>
								)}
							</div>
						</>
					);
				}}
			</group.AppField>
		</FieldSet>
	),
});
