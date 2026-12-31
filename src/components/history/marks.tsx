import { ArrowRight } from "lucide-react";
import type { PropsWithChildren, ReactNode } from "react";
import { m } from "#/paraglide/messages";

/** What a version has and the one before it hadn't. */
export const Added = ({ children }: PropsWithChildren) => (
	<ins className="rounded-sm bg-primary/15 box-decoration-clone px-0.5 no-underline">
		{children}
	</ins>
);

export const Removed = ({ children }: PropsWithChildren) => (
	<del className="rounded-sm bg-muted box-decoration-clone px-0.5 text-muted-foreground line-through">
		{children}
	</del>
);

/** A value that was replaced as a whole. Either side can be empty. */
export function BeforeAfter({
	before,
	after,
}: {
	before: ReactNode;
	after: ReactNode;
}) {
	const nothing = (
		<span className="text-muted-foreground">{m.change_none()}</span>
	);
	return (
		<div className="flex flex-wrap items-center gap-x-2 gap-y-1 wrap-anywhere">
			{before ? <Removed>{before}</Removed> : nothing}
			<ArrowRight aria-hidden className="size-4 shrink-0" />
			<span className="sr-only">{m.change_to()}</span>
			{after ? <Added>{after}</Added> : nothing}
		</div>
	);
}
