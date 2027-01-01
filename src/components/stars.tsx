import { cn } from "cn";
import { range } from "es-toolkit";
import { Star } from "lucide-react";
import { formatNumber } from "#/lib/format-number";
import { m } from "#/paraglide/messages";
import { Button } from "./ui/button";

const all = range(1, 6);

const starClass = (isFull: boolean) =>
	cn("size-4", isFull ? "fill-primary text-primary" : "text-muted-foreground");

/** Shows stars that someone gave, or an average. */
export function Stars({ value }: { value: number }) {
	return (
		<span
			role="img"
			aria-label={m.stars_of_five({ stars: formatNumber(value) })}
			className="inline-flex"
		>
			{all.map((star) => (
				<Star key={star} className={starClass(star <= Math.round(value))} />
			))}
		</span>
	);
}

/** Lets someone give stars. The same star again takes them back. */
export function StarsInput({
	value,
	onChange,
}: {
	value: number | undefined;
	onChange: (value: number | undefined) => void;
}) {
	return (
		<fieldset className="flex" aria-label={m.stars_give()}>
			{all.map((star) => (
				<Button
					key={star}
					type="button"
					variant="ghost"
					size="icon"
					aria-label={m.stars_of_five({ stars: formatNumber(star) })}
					aria-pressed={value === star}
					onClick={() => onChange(value === star ? undefined : star)}
				>
					<Star className={starClass(star <= (value ?? 0))} />
				</Button>
			))}
		</fieldset>
	);
}
