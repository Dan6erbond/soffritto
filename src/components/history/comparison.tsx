import { isEqual } from "es-toolkit";
import { ArrowUpDown, Minus, Pencil, Plus } from "lucide-react";
import type { ReactNode } from "react";
import { AmountText } from "#/components/foods/amount-text";
import { Section } from "#/components/section";
import { listChanges } from "#/lib/list-changes";
import type { Amount } from "#/lib/schemas/common/amount";
import type { Localized } from "#/lib/schemas/common/localized";
import { typedKeys } from "#/lib/typed-keys";
import { m } from "#/paraglide/messages";
import type { Changes, Compared, FieldChange, ItemComponent } from "./changes";
import { BeforeAfter } from "./marks";
import { WordChanges } from "./word-changes";

type Item = { id: string };

const listChangeLabels = {
	added: { label: m.change_added, icon: Plus },
	removed: { label: m.change_removed, icon: Minus },
	moved: { label: m.change_moved, icon: ArrowUpDown },
	edited: { label: m.change_edited, icon: Pencil },
};

function ListComparison<Shown>({
	before,
	after,
	item: Entry,
	fields,
	versions,
}: {
	before: Item[];
	after: Item[];
	item: ItemComponent<Item, Shown>;
	fields?: Changes<Item, Shown>;
	versions: Compared<Shown>;
}) {
	return (
		<ul className="flex flex-col divide-y">
			{listChanges(before, after).map((change) => {
				const { label, icon: Icon } = listChangeLabels[change.kind];
				const then = "before" in change && (
					<Entry value={change.before} version={versions.before} />
				);
				const now = "after" in change && (
					<Entry
						value={change.after}
						version={versions.after}
						isHeading={change.kind === "edited" && fields !== undefined}
					/>
				);
				const id = "after" in change ? change.after.id : change.before.id;
				return (
					<li key={id} className="flex gap-2 py-2 first:pt-0 last:pb-0">
						<Icon
							aria-hidden
							className="mt-0.5 size-4 shrink-0 text-muted-foreground"
						/>
						<span className="sr-only">{label()}</span>
						<div className="flex min-w-0 flex-1 flex-col gap-2 wrap-anywhere">
							{change.kind !== "edited" ? (
								<div>{now || then}</div>
							) : fields ? (
								<>
									<div className="font-medium">{now}</div>
									<Comparison
										fields={fields}
										before={change.before}
										after={change.after}
										versions={versions}
									/>
								</>
							) : (
								<BeforeAfter before={then} after={now} />
							)}
						</div>
					</li>
				);
			})}
		</ul>
	);
}

function compare<Shown>(
	field: FieldChange<unknown, Shown>,
	before: unknown,
	after: unknown,
	versions: Compared<Shown>,
): ReactNode {
	if ("component" in field) {
		const { component: Component } = field;
		return <Component before={before} after={after} versions={versions} />;
	}
	const each = (show: (value: never) => ReactNode) => (
		<BeforeAfter
			before={before !== undefined && show(before as never)}
			after={after !== undefined && show(after as never)}
		/>
	);
	// `Changes` has made sure that the values fit.
	const shown = field as FieldChange<
		Localized<string> & Amount & Item[],
		Shown
	>;
	if (!("as" in shown)) return null;
	switch (shown.as) {
		case "value":
			return each(shown.format);
		case "amount":
			return each((amount: Amount) => <AmountText amount={amount} />);
		case "list":
			return (
				<ListComparison
					before={(before as Item[] | undefined) ?? []}
					after={(after as Item[] | undefined) ?? []}
					item={shown.item}
					fields={shown.fields}
					versions={versions}
				/>
			);
		default:
			return (
				<WordChanges
					before={before as Localized<string> | undefined}
					after={after as Localized<string> | undefined}
					isRich={shown.as === "richText"}
				/>
			);
	}
}

/** What differs between two values, field by field. */
export function Comparison<Stored extends object, Shown>({
	fields,
	before,
	after,
	versions,
}: {
	fields: Changes<Stored, Shown>;
	before: Stored;
	after: Stored;
	versions: Compared<Shown>;
}) {
	return typedKeys(fields).map((name) => {
		const field = fields[name] as FieldChange<unknown, Shown> | "ignore";
		if (field === "ignore") return null;
		const isSame =
			("component" in field && field.isEqual) || (isEqual as typeof Object.is);
		if (isSame(before[name], after[name])) return null;
		return (
			<Section key={String(name)} title={field.label()}>
				<div className="flex flex-col gap-2 text-sm">
					{compare(field, before[name], after[name], versions)}
				</div>
			</Section>
		);
	});
}
