import { cn } from "cn";
import type { ReactNode } from "react";
import { MappedIcon } from "#/components/choices/mapped-icon";
import { Photo } from "#/components/photo";
import { Badge } from "#/components/ui/badge";
import { useLocalized } from "#/hooks/use-localized";
import { groceryCategoryIcons } from "#/lib/grocery-categories";
import type { PickedGrocery } from "#/lib/schemas/grocery";

/** A big card for something to buy, which people tap. */
export function TapCard({
	thing: { name, category, photoUrl },
	details,
	isPressed,
	onTap,
	className,
	children,
}: {
	thing: Pick<PickedGrocery, "name" | "category" | "photoUrl">;
	details: string[];
	isPressed: boolean;
	onTap: () => void;
	className?: string;
	children?: ReactNode;
}) {
	const shownName = useLocalized()(name);
	return (
		<button
			type="button"
			aria-pressed={isPressed}
			onClick={onTap}
			className={cn(
				"relative flex h-full min-h-28 w-full flex-col items-center justify-center gap-1 rounded-xl border bg-card px-2 py-3 text-center text-card-foreground outline-hidden hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring",
				className,
			)}
		>
			{photoUrl ? (
				<Photo url={photoUrl} className="size-12" />
			) : (
				<MappedIcon
					icons={groceryCategoryIcons}
					value={category}
					className="size-8 text-primary"
				/>
			)}
			<span
				className="text-sm font-medium hyphens-auto wrap-anywhere"
				lang={shownName?.language}
			>
				{shownName?.value}
			</span>
			{details.length > 0 && (
				<span className="flex max-w-full flex-wrap justify-center gap-1">
					{details.map((detail) => (
						<Badge key={detail} variant="secondary" className="max-w-full">
							<span className="truncate">{detail}</span>
						</Badge>
					))}
				</span>
			)}
			{children}
		</button>
	);
}
