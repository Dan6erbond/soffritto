import type { ReactNode } from "react";

/** A few short values with what they are, such as nutrition, side by side. */
export function ValueList({
	values,
}: {
	values: { label: string; value: ReactNode }[];
}) {
	return (
		<dl className="grid grid-cols-2 gap-2">
			{values.map(({ label, value }) => (
				<div key={label} className="rounded-lg bg-muted px-3 py-2">
					<dt className="text-xs text-muted-foreground">{label}</dt>
					<dd className="text-base font-medium">{value}</dd>
				</div>
			))}
		</dl>
	);
}
