import { Suspense, useContext, useState } from "react";
import { useFieldContext } from "#/components/form/form-context";
import { FormField, type FormFieldProps } from "#/components/form/form-field";
import { useLocalized } from "#/hooks/use-localized";
import type { EntityKind } from "#/lib/schemas/entity";
import { CreateEntityContext } from "./create-entity";
import { EntityPicker, type EntityPickerProps } from "./entity-picker";
import { entityTypes } from "./entity-types";

type EntityFieldProps = FormFieldProps &
	Pick<EntityPickerProps, "except"> & { kind: EntityKind };

/**
 * Picks a record by searching for its name, and stores its id. What isn't there yet can
 * be created on the way, while the form keeps what was entered.
 */
export function EntityField({ kind, except, ...props }: EntityFieldProps) {
	const field = useFieldContext<string | undefined>();
	const picked = entityTypes[kind].useEntity(field.state.value);
	const name = useLocalized()(picked?.name);
	const Create = useContext(CreateEntityContext)[kind];
	const [newName, setNewName] = useState<string>();

	return (
		<>
			<FormField {...props}>
				{(control) => (
					<EntityPicker
						kinds={[kind]}
						except={except}
						value={
							field.state.value ? { kind, id: field.state.value } : undefined
						}
						name={name?.value ?? ""}
						onPick={(next) => field.handleChange(next?._id)}
						onPickTemplate={async ({ _id }, add) =>
							field.handleChange(await add(_id))
						}
						onCreate={Create && setNewName}
						control={{ ...control, onBlur: field.handleBlur }}
					/>
				)}
			</FormField>
			{Create && newName !== undefined && (
				<Suspense>
					<Create
						name={newName}
						onCreated={(id) => {
							field.handleChange(id);
							setNewName(undefined);
						}}
						leave={() => setNewName(undefined)}
					/>
				</Suspense>
			)}
		</>
	);
}
