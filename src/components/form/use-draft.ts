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
 * the form is opened again. Call `markSaved` once the save succeeds and the form
 * is about to close.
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

	const { options, markSaved } = useMemo(() => {
		let saved = false;

		function keep(form: AnyFormApi) {
			// A queued field listener can run during navigation with a new values object.
			if (saved) return;
			const { store, remove, except } = latest.current;
			const values = editedValues(form, except);
			setOver(true);
			if (Object.keys(values).length === 0) remove();
			else store({ values, savedAt: Date.now() });
		}

		return {
			options: {
				listeners: {
					onChange: ({ formApi }: { formApi: AnyFormApi }) => keep(formApi),
					onChangeDebounceMs: SAVE_AFTER_MS,
				},
			},
			markSaved: () => {
				saved = true;
				setOver(true);
				latest.current.remove();
			},
		};
	}, []);

	return {
		options,
		markSaved,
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
function editedValues(form: AnyFormApi, except: string[]) {
	const values: Record<string, unknown> = form.state.values;
	const before: Record<string, unknown> = form.options.defaultValues ?? {};
	const fields = Object.keys(values).filter(
		(field) => !isEqual(values[field], before[field]),
	);
	return omit(pick(values, fields), except);
}
