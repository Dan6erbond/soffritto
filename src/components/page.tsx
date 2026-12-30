import type { ReactNode } from "react";

/** The content of a page inside a workspace. */
export function Page({
	title,
	actions,
	children,
}: {
	title: string;
	/** The main buttons of the page, next to its title. */
	actions?: ReactNode;
	children: ReactNode;
}) {
	return (
		<main className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-6">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<h1 className="text-3xl font-semibold tracking-tight wrap-anywhere">
					{title}
				</h1>
				{actions}
			</div>
			{children}
		</main>
	);
}
