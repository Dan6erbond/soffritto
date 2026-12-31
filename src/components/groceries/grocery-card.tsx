import { cn } from "cn";
import { MappedIcon } from "#/components/choices/mapped-icon";
import { AmountText } from "#/components/foods/amount-text";
import { Photo } from "#/components/photo";
import { Badge } from "#/components/ui/badge";
import { UserAvatar } from "#/components/user-avatar";
import { useLocalized } from "#/hooks/use-localized";
import { useMe } from "#/hooks/use-me";
import { useWorkspace } from "#/hooks/use-workspace";
import { totalOf } from "#/lib/groceries/total";
import { groceryCategoryIcons } from "#/lib/grocery-categories";
import type { ShownGrocery } from "#/lib/schemas/grocery";

/** A big card to tap: ticks something off, or puts it back on the list. */
export function GroceryCard({
	card,
	onTap,
}: {
	card: ShownGrocery;
	onTap: () => void;
}) {
	const { measureRegion } = useWorkspace();
	const me = useMe();
	const localize = useLocalized();
	const name = localize(card.name);
	const { needs, parts, recipes, details, category, photoUrl, updated } = card;
	const isBought = card.boughtAt !== undefined;
	const total = totalOf(needs, card, parts, measureRegion);

	return (
		<button
			type="button"
			aria-pressed={isBought}
			onClick={onTap}
			className={cn(
				"relative flex h-full min-h-28 w-full flex-col items-center justify-center gap-1 rounded-xl border bg-card p-3 text-center text-card-foreground outline-hidden hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring",
				isBought && "opacity-60",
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
			<span className="font-medium wrap-anywhere" lang={name?.language}>
				{name?.value}
			</span>
			{total.length > 0 && !isBought && (
				<span className="text-sm">
					{total.map((amount, index) => (
						<span key={"unit" in amount ? amount.unit : amount.measureId}>
							{index > 0 && " + "}
							<AmountText
								amount={amount}
								measures={card.measures}
								withoutPiece
							/>
						</span>
					))}
				</span>
			)}
			{details.length > 0 && (
				<span className="flex flex-wrap justify-center gap-1">
					{details.map((detail) => (
						<Badge key={detail} variant="secondary">
							{detail}
						</Badge>
					))}
				</span>
			)}
			{recipes.length > 0 && !isBought && (
				<span className="line-clamp-2 text-xs text-muted-foreground">
					{recipes.map(({ title }) => localize(title)?.value).join(", ")}
				</span>
			)}
			{isBought && updated.by.id !== me.id && (
				<span className="absolute top-2 left-2">
					<UserAvatar username={updated.by.username} size="sm" />
					<span className="sr-only">{updated.by.username}</span>
				</span>
			)}
		</button>
	);
}
