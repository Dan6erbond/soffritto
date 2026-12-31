import { cn } from "cn";

/** The photo of a record, next to its name. Nothing if it has none. */
export function Photo({
	url,
	className,
}: {
	url: string | undefined;
	className?: string;
}) {
	if (!url) return null;
	return (
		<img
			src={url}
			// The name next to it says what it shows.
			alt=""
			loading="lazy"
			className={cn("rounded-lg bg-muted object-cover", className)}
		/>
	);
}
