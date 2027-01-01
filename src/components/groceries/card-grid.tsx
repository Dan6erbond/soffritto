import type { ReactNode } from "react";

/** Cards below a heading, as many next to each other as fit. */
export function CardGrid({
	title,
	children,
}: {
	title: ReactNode;
	/** One `<li>` for each card. */
	children: ReactNode;
}) {
	return (
		<section className="@container flex flex-col gap-2">
			<h2 className="flex items-center gap-2 font-medium">{title}</h2>
			<ul className="grid grid-cols-2 gap-2 @xs:grid-cols-3 @lg:grid-cols-4 @2xl:grid-cols-5">
				{children}
			</ul>
		</section>
	);
}
