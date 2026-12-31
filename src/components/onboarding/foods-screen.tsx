import { Button } from "#/components/ui/button";
import { useAddAllFoods } from "#/hooks/use-add-all-foods";
import { formatNumber } from "#/lib/format-number";
import { m } from "#/paraglide/messages";
import type { OnboardingScreenProps } from "./screens";

export function FoodsScreen({ onDone }: OnboardingScreenProps) {
	const { count, addAll, isPending } = useAddAllFoods();

	return (
		<div className="flex flex-col items-start gap-4">
			<p className="text-muted-foreground">
				{count === null
					? m.foods_still_importing()
					: m.onboarding_foods_text({ count: formatNumber(count) })}
			</p>
			<Button
				disabled={isPending || count == null}
				onClick={async () => {
					await addAll();
					await onDone();
				}}
			>
				{m.food_import()}
			</Button>
		</div>
	);
}
