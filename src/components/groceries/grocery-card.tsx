import { UserAvatar } from "#/components/user-avatar";
import { useLocalized } from "#/hooks/use-localized";
import { useMe } from "#/hooks/use-me";
import { useWorkspace } from "#/hooks/use-workspace";
import { totalOf } from "#/lib/groceries/total";
import type { ShownGrocery } from "#/lib/schemas/grocery";
import { AmountsText } from "./amounts-text";
import { TapCard } from "./tap-card";

/** A card on its list. A tap ticks it off, or puts it back. */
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
	const { needs, parts, recipes, details, updated } = card;
	const isBought = card.addedAt === undefined;
	const total = totalOf(needs, card, parts, measureRegion);

	return (
		<TapCard
			thing={card}
			details={details}
			isPressed={isBought}
			onTap={onTap}
			className={isBought ? "opacity-60" : undefined}
		>
			{total.length > 0 && !isBought && (
				<span className="text-sm">
					<AmountsText amounts={total} measures={card.measures} />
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
		</TapCard>
	);
}
