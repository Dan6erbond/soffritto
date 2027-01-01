import type { AnyFormApi } from "@tanstack/react-form";
import { isEqual, omit, pick } from "es-toolkit";
import { useMemo, useRef, useState } from "react";
import { useLocalStorage } from "usehooks-ts";

type StoredDraft = {
	/** Only the fields that were edited, so that the others can change meanwhile. */
	values: Record<string, unknown>;
	savedAt: number;
};

export type Draft = ReturnType<typeof useDraft>;

const SAVE_AFTER_MS = 300;

/**
 * Keeps what someone types on their device until it's saved. Spread `options` into
 * `useAppForm`, and give the draft to the form's `UnsavedChangesBar`, which offers it when
 * the form is opened again.
 */
export function useDraft(
	/** Tells the forms and records apart, also those of different people. */
	key: string,
	{ except = [] }: { except?: string[] } = {},
) {
	const [stored, store, remove] = useLocalStorage<StoredDraft | null>(
		`draft:${key}`,
		null,
		{ initializeWithValue: false },
	);
	/** What was typed since the form opened is no offer. */
	const [isOver, setOver] = useState(false);
	const latest = useRef({ store, remove, except });
	latest.current = { store, remove, except };

	const options = useMemo(() => {
		/** The values that were just saved. A late listener must not store them again. */
		let saved: unknown;

		function keep(form: AnyFormApi) {
			const { store, remove, except } = latest.current;
			if (form.state.values === saved) return;
			const { values, fields } = editedValues(form);
			setOver(true);
			if (fields.length === 0) remove();
			else store({ values: omit(values, except), savedAt: Date.now() });
		}

		return {
			listeners: {
				onChange: ({ formApi }: { formApi: AnyFormApi }) => keep(formApi),
				onChangeDebounceMs: SAVE_AFTER_MS,
				// Runs before the form is saved.
				onSubmit: ({ formApi }: { formApi: AnyFormApi }) => {
					const { values } = formApi.state;
					const { unsubscribe } = formApi.store.subscribe(() => {
						if (formApi.state.isSubmitting) return;
						unsubscribe();
						if (!formApi.state.isSubmitSuccessful) return;
						saved = values;
						latest.current.remove();
					});
				},
			},
		};
	}, []);

	return {
		options,
		/** From an earlier visit, until someone decides what happens with it. */
		offered: isOver ? null : stored,
		restore: (form: AnyFormApi) => {
			for (const [field, value] of Object.entries(stored?.values ?? {})) {
				form.setFieldValue(field, value);
			}
			setOver(true);
		},
		discard: () => {
			setOver(true);
			remove();
		},
	};
}

/** The fields that differ from what the form started with. */
function editedValues(form: AnyFormApi) {
	const values: Record<string, unknown> = form.state.values;
	const before: Record<string, unknown> = form.options.defaultValues ?? {};
	const fields = Object.keys(values).filter(
		(field) => !isEqual(values[field], before[field]),
	);
	return { fields, values: pick(values, fields) };
}
