import type { ReactNode } from "react";

/** The content of a page inside a workspace. */
export function Page({
	title,
	children,
}: {
	title: string;
	children: ReactNode;
}) {
	return (
		<main className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-6">
			<h1 className="text-3xl font-semibold tracking-tight wrap-anywhere">
				{title}
			</h1>
			{children}
		</main>
	);
}
