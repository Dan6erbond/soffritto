import { convexQuery } from "@convex-dev/react-query";
import { useQuery } from "@tanstack/react-query";
import { formatISO } from "date-fns";
import { Plus, X } from "lucide-react";
import { useDebounceValue } from "usehooks-ts";
import { FormRoot } from "#/components/form/form-root";
import { parsedSubmit } from "#/components/form/submit";
import { useAppForm } from "#/components/form/use-app-form";
import { IconTooltip } from "#/components/icon-tooltip";
import { Photo } from "#/components/photo";
import { Button } from "#/components/ui/button";
import { FieldLegend, FieldSet } from "#/components/ui/field";
import { useSave } from "#/hooks/use-save";
import { usePlaces } from "#/hooks/use-stock";
import { useWorkspace } from "#/hooks/use-workspace";
import {
	preparationMethodSchema,
	type ShownProduct,
} from "#/lib/schemas/product";
import type { ShownPlace } from "#/lib/schemas/stock";
import {
	newPreparation,
	type PutAwayInput,
	putAwayFormSchema,
	putAwayOf,
} from "#/lib/schemas/stock-form";
import { conditionOf } from "#/lib/stock";
import {
	conditionIcons,
	placeName,
	preparationMethodIcons,
	preparationMethodLabels,
} from "#/lib/stock-labels";
import { temperatureUnitOf } from "#/lib/temperature";
import { m } from "#/paraglide/messages";
import { api } from "#convex/api";
import { Preparations } from "./preparations";

/** One form for a pack and, if nobody has had it before, its product. */
export function PutAway({
	places,
	onSaved,
}: {
	places: [ShownPlace, ...ShownPlace[]];
	onSaved: () => unknown;
}) {
	const { _id: workspaceId, measureRegion } = useWorkspace();
	const unit = temperatureUnitOf(measureRegion);
	const save = useSave(api.stock.putAway, { saved: m.stock_added });
	const defaultValues: PutAwayInput = {
		name: "",
		brand: "",
		preparations: [newPreparation()],
		placeId: places[0]._id,
		containerNote: "",
		packs: "1",
		storedOn: formatISO(new Date(), { representation: "date" }),
		openedOn: "",
		bestBefore: "",
	};
	const form = useAppForm({
		defaultValues,
		validators: { onChange: putAwayFormSchema },
		onSubmit: parsedSubmit(putAwayFormSchema, async (values) => {
			await save.mutateAsync({ workspaceId, ...putAwayOf(values, unit) });
			await onSaved();
		}),
	});
	const placeIds = places.map(({ _id }) => _id);

	return (
		<FormRoot form={form}>
			<form.AppField
				name="name"
				listeners={{
					onChange: () => form.setFieldValue("productId", undefined),
				}}
			>
				{(field) => <field.TextField label={m.name()} autoComplete="off" />}
			</form.AppField>
			<form.Subscribe
				selector={({ values }) => ({
					name: values.name,
					productId: values.productId,
				})}
			>
				{({ name, productId }) => (
					<KnownProducts
						name={name}
						productId={productId}
						onPick={(product) => {
							form.setFieldValue("name", product.name);
							form.setFieldValue("productId", product._id);
						}}
					/>
				)}
			</form.Subscribe>
			<form.Subscribe selector={({ values }) => !values.productId}>
				{(isNew) =>
					isNew && (
						<>
							<form.AppField name="photo">
								{(field) => <field.PhotoField label={m.photo()} />}
							</form.AppField>
							<form.AppField name="brand">
								{(field) => (
									<field.TextField
										label={m.product_brand()}
										autoComplete="off"
									/>
								)}
							</form.AppField>
							<form.AppField name="preparations" mode="array">
								{(list) => (
									<FieldSet>
										<FieldLegend variant="label">
											{m.preparation_title()}
										</FieldLegend>
										{list.state.value.map(({ id }, index) => (
											<div
												key={id}
												className="grid grid-cols-2 gap-3 rounded-lg border p-3"
											>
												<form.AppField name={`preparations[${index}].method`}>
													{(field) => (
														<field.ChoiceField
															label={m.preparation_method()}
															choices={preparationMethodSchema.options}
															labels={preparationMethodLabels}
															icons={preparationMethodIcons}
														/>
													)}
												</form.AppField>
												<form.AppField
													name={`preparations[${index}].temperature`}
												>
													{(field) => (
														<field.TextField
															label={
																unit === "celsius"
																	? m.temperature_celsius()
																	: m.temperature_fahrenheit()
															}
															inputMode="decimal"
														/>
													)}
												</form.AppField>
												<form.AppField name={`preparations[${index}].from`}>
													{(field) => (
														<field.TextField
															label={m.preparation_from()}
															inputMode="decimal"
														/>
													)}
												</form.AppField>
												<form.AppField name={`preparations[${index}].to`}>
													{(field) => (
														<field.TextField
															label={m.preparation_to()}
															inputMode="decimal"
														/>
													)}
												</form.AppField>
												<form.AppField name={`preparations[${index}].note`}>
													{(field) => (
														<field.TextField label={m.preparation_note()} />
													)}
												</form.AppField>
												<IconTooltip label={m.remove()}>
													<Button
														type="button"
														variant="ghost"
														size="icon"
														className="self-end justify-self-end"
														onClick={() => list.removeValue(index)}
													>
														<X />
													</Button>
												</IconTooltip>
											</div>
										))}
										<Button
											type="button"
											variant="outline"
											onClick={() => list.pushValue(newPreparation())}
										>
											<Plus />
											{m.preparation_add()}
										</Button>
									</FieldSet>
								)}
							</form.AppField>
						</>
					)
				}
			</form.Subscribe>
			<form.AppField name="placeId">
				{(field) => (
					<field.ChoiceField
						label={m.stock_place()}
						choices={placeIds}
						labels={Object.fromEntries(
							places.map((place) => [place._id, () => placeName(place)]),
						)}
						icons={Object.fromEntries(
							places.map(({ _id, temperature }) => [
								_id,
								conditionIcons[conditionOf(temperature)],
							]),
						)}
					/>
				)}
			</form.AppField>
			<form.AppField name="containerNote">
				{(field) => (
					<field.TextField
						label={m.stock_container()}
						description={m.stock_container_hint()}
					/>
				)}
			</form.AppField>
			<form.AppField name="packs">
				{(field) => (
					<field.TextField label={m.stock_packs()} inputMode="numeric" />
				)}
			</form.AppField>
			<form.AppField name="storedOn">
				{(field) => <field.TextField type="date" label={m.stock_stored_on()} />}
			</form.AppField>
			<details className="flex flex-col gap-4">
				<summary className="cursor-pointer text-sm font-medium">
					{m.stock_more_dates()}
				</summary>
				<div className="flex flex-col gap-4 pt-4">
					<form.AppField name="bestBefore">
						{(field) => (
							<field.TextField type="date" label={m.stock_best_before()} />
						)}
					</form.AppField>
					<form.AppField name="openedOn">
						{(field) => (
							<field.TextField type="date" label={m.stock_opened_on()} />
						)}
					</form.AppField>
				</div>
			</details>
			<form.SubmitButton>{m.stock_add()}</form.SubmitButton>
		</FormRoot>
	);
}

/** Products that the workspace had before, so that nobody types their box again. */
function KnownProducts({
	name,
	productId,
	onPick,
}: {
	name: string;
	productId: ShownProduct["_id"] | undefined;
	onPick: (product: ShownProduct) => void;
}) {
	const { _id: workspaceId } = useWorkspace();
	const [text] = useDebounceValue(name.trim().slice(0, 100), 300);
	const { data: products = [] } = useQuery(
		convexQuery(api.products.search, text ? { workspaceId, text } : "skip"),
	);
	const picked = products.find(({ _id }) => _id === productId);
	if (picked) return <Preparations preparations={picked.preparations} />;
	if (!name.trim() || products.length === 0) return null;

	return (
		<FieldSet>
			<FieldLegend variant="label">{m.product_known()}</FieldLegend>
			<div className="flex flex-wrap gap-2">
				{products.slice(0, 5).map((product) => (
					<Button
						key={product._id}
						type="button"
						variant="outline"
						onClick={() => onPick(product)}
					>
						<Photo url={product.photoUrl} className="size-6" />
						{[product.name, product.brand].filter(Boolean).join(" · ")}
					</Button>
				))}
			</div>
		</FieldSet>
	);
}

/** A workspace from before there were places gets the usual ones first. */
export function PutAwayOrSetUp({ onSaved }: { onSaved: () => unknown }) {
	const { _id: workspaceId } = useWorkspace();
	const [first, ...others] = usePlaces();
	const setUp = useSave(api.stock.addStartingPlaces, { saved: m.saved });
	if (first) return <PutAway places={[first, ...others]} onSaved={onSaved} />;
	return (
		<Button onClick={() => setUp.mutate({ workspaceId })}>
			{m.places_set_up()}
		</Button>
	);
}
