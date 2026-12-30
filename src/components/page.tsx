import { cn } from "cn";
import type { ReactNode } from "react";

/** The content of a page inside a workspace. */
export function Page({
	title,
	wide = false,
	children,
}: {
	title: string;
	/** For a table. Text is easier to read in short lines. */
	wide?: boolean;
	children: ReactNode;
}) {
	return (
		<main
			className={cn(
				"mx-auto flex w-full flex-col gap-6 p-6",
				wide ? "max-w-6xl" : "max-w-3xl",
			)}
		>
			<h1 className="text-3xl font-semibold tracking-tight wrap-anywhere">
				{title}
			</h1>
			{children}
		</main>
	);
}
