import { cn } from "cn";
import type { ReactNode } from "react";

/** The content of a page inside a workspace. */
export function Page({
	title,
	lang,
	actions,
	wide = false,
	children,
}: {
	title: string;
	/** The language of the title, if it's content. */
	lang?: string;
	/** The main buttons of the page, next to its title. */
	actions?: ReactNode;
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
			<div className="flex flex-wrap items-center justify-between gap-2">
				<h1
					lang={lang}
					className="text-3xl font-semibold tracking-tight wrap-anywhere"
				>
					{title}
				</h1>
				{actions}
			</div>
			{children}
		</main>
	);
}
